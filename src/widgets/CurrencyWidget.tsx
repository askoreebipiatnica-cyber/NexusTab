import React, { useEffect, useState, useCallback, useRef } from 'react';
import { RefreshCw } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { convertCurrencyAmount, resolveCurrencyCrossRate } from '../state/domain';
import { loadLocalCache, saveLocalCache } from '../platform/storage';
import { formatText, getIntlLocaleForLanguage } from '../i18n';
import { isCurrencyCacheFresh } from '../utils/cacheTtl';

interface CachedRatesPayload {
  base: string;
  rates: Record<string, number>;
  updatedAt: string;
  timestamp?: number;
}

const CURRENCY_FETCH_TIMEOUT_MS = 8000;

const FALLBACK_USD_RATES: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  RUB: 96.4,
  CNY: 7.24,
  BTC: 0.000011,
  ETH: 0.00032,
};

export const CurrencyWidget: React.FC = () => {
  const { state, t, updateCurrencyConfig } = useApp();
  const { currency } = state.widgets;
  const { refreshIntervalMinutes, language, strictOfflineMode } = state.settings;

  const [amount, setAmount] = useState<string>(String(currency.defaultAmount || 100));
  const [payload, setPayload] = useState<CachedRatesPayload>(
    () =>
      loadLocalCache<CachedRatesPayload>('currency_v1') || {
        base: 'USD',
        rates: FALLBACK_USD_RATES,
        updatedAt: '12:00',
      }
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [isCached, setIsCached] = useState<boolean>(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchRates = useCallback(async () => {
    abortControllerRef.current?.abort();

    if (strictOfflineMode) {
      setLoading(false);
      setIsCached(true);
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    const timeoutId = window.setTimeout(
      () => controller.abort(),
      CURRENCY_FETCH_TIMEOUT_MS
    );

    setLoading(true);
    setIsCached(false);
    try {
      const fiatRes = await fetch(
        `https://open.er-api.com/v6/latest/${encodeURIComponent(currency.baseCurrency)}`,
        {
          signal: controller.signal,
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
        }
      );
      if (!fiatRes.ok) throw new Error('Fiat API error');
      const fiatJson = (await fiatRes.json()) as {
        rates?: Record<string, number>;
      };

      const liveFiatRates = fiatJson.rates || {};
      const usdPerBase =
        typeof liveFiatRates.USD === 'number' &&
        Number.isFinite(liveFiatRates.USD) &&
        liveFiatRates.USD > 0
          ? liveFiatRates.USD
          : resolveCurrencyCrossRate(
              'USD',
              FALLBACK_USD_RATES,
              currency.baseCurrency,
              'USD'
            ) || 1;

      const scaledFallbacks: Record<string, number> = {};
      for (const [sym, usdRate] of Object.entries(FALLBACK_USD_RATES)) {
        scaledFallbacks[sym] =
          sym === currency.baseCurrency ? 1 : usdRate * usdPerBase;
      }

      const mergedRates: Record<string, number> = {
        ...scaledFallbacks,
        ...liveFiatRates,
        [currency.baseCurrency]: 1,
      };

      try {
        const cryptoRes = await fetch(
          `https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=${encodeURIComponent(
            currency.baseCurrency.toLowerCase()
          )}`,
          {
            signal: controller.signal,
            credentials: 'omit',
            referrerPolicy: 'no-referrer',
          }
        );
        if (cryptoRes.ok) {
          const cryptoJson = (await cryptoRes.json()) as {
            bitcoin?: Record<string, number>;
            ethereum?: Record<string, number>;
          };
          const btcPrice =
            cryptoJson.bitcoin?.[currency.baseCurrency.toLowerCase()];
          const ethPrice =
            cryptoJson.ethereum?.[currency.baseCurrency.toLowerCase()];
          if (btcPrice && btcPrice > 0) mergedRates.BTC = 1 / btcPrice;
          if (ethPrice && ethPrice > 0) mergedRates.ETH = 1 / ethPrice;
        }
      } catch {
        // Keep base-scaled fallback crypto ratios if CoinGecko rate-limits
      }

      if (controller.signal.aborted) return;

      const nowStr = new Date().toLocaleTimeString(
        getIntlLocaleForLanguage(language),
        { hour: '2-digit', minute: '2-digit' }
      );
      const nextPayload: CachedRatesPayload = {
        base: currency.baseCurrency,
        rates: mergedRates,
        updatedAt: nowStr,
        timestamp: Date.now(),
      };
      setPayload(nextPayload);
      saveLocalCache('currency_v1', nextPayload);
    } catch {
      if (!controller.signal.aborted) {
        setIsCached(true);
      }
    } finally {
      window.clearTimeout(timeoutId);
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [currency.baseCurrency, language, strictOfflineMode]);

  useEffect(() => {
    const ttlMs = Math.max(5, refreshIntervalMinutes) * 60 * 1000;
    const cached = loadLocalCache<CachedRatesPayload>('currency_v1');
    const freshness = isCurrencyCacheFresh(cached, {
      baseCurrency: currency.baseCurrency,
      ttlMs,
    });

    let initialTimer: number | null = null;
    let recurringTimer: number | null = null;

    if (freshness.fresh && cached) {
      setPayload(cached);
      setIsCached(strictOfflineMode);
      setLoading(false);
      initialTimer = window.setTimeout(() => {
        void fetchRates();
        recurringTimer = window.setInterval(() => {
          void fetchRates();
        }, ttlMs);
      }, freshness.remainingMs);
    } else {
      void fetchRates();
      recurringTimer = window.setInterval(() => {
        void fetchRates();
      }, ttlMs);
    }

    return () => {
      if (initialTimer !== null) window.clearTimeout(initialTimer);
      if (recurringTimer !== null) window.clearInterval(recurringTimer);
      abortControllerRef.current?.abort();
    };
  }, [currency.baseCurrency, fetchRates, refreshIntervalMinutes, strictOfflineMode]);

  const parsedAmount = parseFloat(amount);
  const numericAmount = Number.isFinite(parsedAmount) && parsedAmount >= 0 ? parsedAmount : 0;
  const displaySymbols = currency.trackedSymbols.filter(
    (sym) => sym !== currency.baseCurrency
  );

  return (
    <div className="rounded-3xl p-4 h-full flex flex-col justify-between space-y-2.5">
      {/* Header & Base Currency Selector */}
      <div className="flex items-center justify-between gap-2 pr-7">
        <span className="text-xs font-semibold macos-text-primary">
          {t.widgets.currency.name}
        </span>

        <div className="flex items-center gap-1">
          <select
            value={currency.baseCurrency}
            onChange={(e) =>
              updateCurrencyConfig({
                baseCurrency: e.target.value as 'USD' | 'EUR' | 'RUB' | 'CNY',
              })
            }
            aria-label={t.widgets.currency.baseCurrency}
            className="macos-input-surface px-2 py-1 rounded-lg text-xs font-semibold font-mono outline-none cursor-pointer"
          >
            {(['USD', 'EUR', 'RUB', 'CNY'] as const).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={fetchRates}
            aria-label={t.widgets.currency.refresh}
            className="macos-input-surface macos-row-hover p-1.5 rounded-lg cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Quick Converter Input */}
      <div className="macos-input-surface flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl">
        <span className="text-xs font-mono font-semibold macos-text-secondary">
          {currency.baseCurrency}
        </span>
        <input
          type="number"
          min="0"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          aria-label={t.widgets.currency.converterAmount}
          className="w-full text-right bg-transparent text-sm font-bold font-mono tabular-nums outline-none macos-text-primary"
        />
      </div>

      {/* Converted Pairs Grid */}
      <div className="grid grid-cols-2 gap-1.5">
        {displaySymbols.slice(0, 4).map((sym) => {
          const rate = resolveCurrencyCrossRate(
            payload.base,
            payload.rates,
            currency.baseCurrency,
            sym
          );
          return (
            <div
              key={sym}
              className="macos-card-surface flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs"
            >
              <span className="font-semibold macos-text-secondary">{sym}</span>
              <span className="font-mono font-semibold tabular-nums truncate ml-1 macos-text-primary">
                {convertCurrencyAmount(numericAmount, rate)}
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[11px] macos-text-muted pt-1 border-t macos-border-subtle">
        <span>
          {formatText(t.widgets.currency.updatedAt, { time: payload.updatedAt })}
        </span>
        {isCached && <span>{t.widgets.currency.cachedBadge}</span>}
      </div>
    </div>
  );
};

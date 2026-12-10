import React, { useEffect, useState } from 'react';
import {
  Check,
  MapPin,
  Navigation,
  Search,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import {
  countryCodeToFlag,
  formatCoordinatesShort,
} from '../../state/domain';
import { SavedWeatherLocation } from '../../state/types';
import {
  detectCurrentBrowserLocation,
  formatGeocodingEntryLabel,
  GEOCODING_DEFAULT_COUNT,
  GEOCODING_SEARCH_DEBOUNCE_MS,
  GeocodingApiResultItem,
  searchWorldwideLocations,
} from '../../services/geocoding';

export const WeatherLocationSettings: React.FC = () => {
  const { state, t, updateWeatherConfig } = useApp();
  const { weather } = state.widgets;
  const { language, strictOfflineMode } = state.settings;

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<GeocodingApiResultItem[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [autoError, setAutoError] = useState<boolean>(false);

  const isAutoMode = Boolean(weather.useGeolocation);

  // Debounced Open-Meteo Geocoding worldwide search (350ms, count=10, zero API keys)
  useEffect(() => {
    const q = searchQuery.trim();
    if (isAutoMode || strictOfflineMode || q.length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    setIsSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await searchWorldwideLocations({
          query: q,
          language,
          count: GEOCODING_DEFAULT_COUNT,
          signal: controller.signal,
          offlineMode: strictOfflineMode,
        });
        if (!controller.signal.aborted) {
          setSearchResults(res.results);
        }
      } catch {
        if (!controller.signal.aborted) {
          setSearchResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, GEOCODING_SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, isAutoMode, language, strictOfflineMode]);

  const handleSelectMode = (nextAuto: boolean) => {
    setAutoError(false);
    updateWeatherConfig({ useGeolocation: nextAuto });
  };

  const handleRefreshAutoLocation = async () => {
    if (strictOfflineMode || isLocating) return;
    setAutoError(false);
    setIsLocating(true);
    const detected = await detectCurrentBrowserLocation({
      language,
      fallbackCityLabel: t.widgets.weather.currentLocationFallback,
      offlineMode: strictOfflineMode,
    });
    setIsLocating(false);

    if (
      detected.ok &&
      detected.latitude !== undefined &&
      detected.longitude !== undefined
    ) {
      updateWeatherConfig({
        city: detected.city || t.widgets.weather.currentLocationFallback,
        admin1: detected.admin1,
        country: detected.country || '',
        countryCode: detected.countryCode,
        latitude: detected.latitude,
        longitude: detected.longitude,
        useGeolocation: true,
      });
    } else {
      setAutoError(true);
    }
  };

  const handlePickManualCity = (item: GeocodingApiResultItem) => {
    const currentSaved = Array.isArray(weather.savedLocations)
      ? weather.savedLocations
      : [];
    const exists = currentSaved.some(
      (s) =>
        Math.abs(s.latitude - item.latitude) < 0.05 &&
        Math.abs(s.longitude - item.longitude) < 0.05
    );

    const updatedSaved: SavedWeatherLocation[] = !exists
      ? [
          {
            id: `loc-${item.id || Date.now()}`,
            city: item.name,
            admin1: item.admin1,
            country: item.country || '',
            countryCode: item.country_code,
            latitude: Number(item.latitude.toFixed(4)),
            longitude: Number(item.longitude.toFixed(4)),
          },
          ...currentSaved,
        ]
      : currentSaved;

    updateWeatherConfig({
      city: item.name,
      admin1: item.admin1,
      country: item.country || '',
      countryCode: item.country_code,
      latitude: Number(item.latitude.toFixed(4)),
      longitude: Number(item.longitude.toFixed(4)),
      useGeolocation: false,
      savedLocations: updatedSaved,
    });
    setSearchQuery('');
    setSearchResults([]);
  };

  const activeLabel = formatGeocodingEntryLabel(
    weather.city,
    weather.admin1,
    weather.country
  );

  return (
    <div
      data-testid="settings-weather-location"
      className="pt-2.5 border-t macos-border-subtle space-y-2.5"
    >
      {/* Selected Location Summary */}
      <div className="macos-input-surface px-3 py-2 rounded-xl flex items-center justify-between gap-3">
        <div className="min-w-0 flex items-center gap-2">
          <MapPin className="w-3.5 h-3.5 macos-accent-text shrink-0" />
          <div className="min-w-0">
            <div className="text-[11px] macos-text-muted leading-tight">
              {t.settings.widgets.weatherCurrentLocationLabel}
            </div>
            <div
              data-testid="settings-weather-active-city"
              className="text-xs font-semibold macos-text-primary truncate flex items-center gap-1"
            >
              <span>{countryCodeToFlag(weather.countryCode)}</span>
              <span className="truncate">{activeLabel}</span>
            </div>
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-[10px] font-semibold macos-accent-text">
            {isAutoMode
              ? t.settings.widgets.weatherAutoModeBadge
              : t.settings.widgets.weatherManualPinnedBadge}
          </div>
          <div className="text-[10px] macos-text-muted [font-variant-numeric:tabular-nums]">
            {formatCoordinatesShort(weather.latitude, weather.longitude)}
          </div>
        </div>
      </div>

      {/* 2-Option Location Mode Switcher */}
      <div className="space-y-1.5">
        <div className="text-xs macos-text-secondary">
          {t.settings.widgets.weatherLocationModeLabel}:
        </div>
        <div
          role="radiogroup"
          aria-label={t.settings.widgets.weatherLocationModeLabel}
          className="grid grid-cols-1 sm:grid-cols-2 gap-2"
        >
          <button
            type="button"
            role="radio"
            aria-checked={isAutoMode}
            data-testid="weather-location-mode-auto"
            onClick={() => handleSelectMode(true)}
            className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-2 ${
              isAutoMode
                ? 'macos-accent-soft-bg border-[var(--accent)]'
                : 'macos-input-surface macos-border-subtle macos-row-hover'
            }`}
          >
            <Navigation className="w-3.5 h-3.5 macos-accent-text shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-xs font-semibold macos-text-primary flex items-center gap-1.5">
                <span>{t.settings.widgets.weatherLocationAuto}</span>
                {isAutoMode && <Check className="w-3 h-3 macos-accent-text shrink-0" />}
              </div>
              <div className="text-[11px] macos-text-muted leading-snug mt-0.5">
                {t.settings.widgets.weatherLocationAutoHint}
              </div>
            </div>
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={!isAutoMode}
            data-testid="weather-location-mode-manual"
            onClick={() => handleSelectMode(false)}
            className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-start gap-2 ${
              !isAutoMode
                ? 'macos-accent-soft-bg border-[var(--accent)]'
                : 'macos-input-surface macos-border-subtle macos-row-hover'
            }`}
          >
            <Search className="w-3.5 h-3.5 macos-accent-text shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-xs font-semibold macos-text-primary flex items-center gap-1.5">
                <span>{t.settings.widgets.weatherLocationManual}</span>
                {!isAutoMode && <Check className="w-3 h-3 macos-accent-text shrink-0" />}
              </div>
              <div className="text-[11px] macos-text-muted leading-snug mt-0.5">
                {t.settings.widgets.weatherLocationManualHint}
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Mode-Specific Actions */}
      {isAutoMode ? (
        <div className="space-y-2">
          {strictOfflineMode && (
            <div
              data-testid="weather-settings-offline-notice"
              className="flex items-start gap-2 rounded-xl macos-input-surface px-3 py-2 text-[11px] text-amber-600 dark:text-amber-400 leading-snug"
            >
              <WifiOff className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{t.widgets.weather.offlineSearchDisabled}</span>
            </div>
          )}

          {autoError && (
            <div
              data-testid="weather-settings-auto-error"
              className="text-[11px] text-rose-600 dark:text-rose-400 leading-snug"
            >
              {t.settings.widgets.weatherLocationAutoError}
            </div>
          )}

          <button
            type="button"
            data-testid="weather-settings-refresh-location"
            disabled={isLocating || strictOfflineMode}
            onClick={() => void handleRefreshAutoLocation()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl macos-accent-bg text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Navigation className={`w-3.5 h-3.5 ${isLocating ? 'animate-pulse' : ''}`} />
            <span>
              {isLocating
                ? t.widgets.weather.locating
                : t.settings.widgets.weatherRefreshLocation}
            </span>
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <label className="block space-y-1">
            <span className="text-[11px] font-medium macos-text-secondary">
              {t.settings.widgets.weatherSearchLabel}
            </span>
            <div className="relative">
              <Search className="w-3.5 h-3.5 macos-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                data-testid="weather-settings-city-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.widgets.weather.cityPlaceholder}
                aria-label={t.settings.widgets.weatherSearchLabel}
                className="macos-input-surface w-full pl-8 pr-8 py-2 rounded-xl text-xs font-medium outline-none macos-accent-ring"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchResults([]);
                  }}
                  aria-label={t.search.clearSearch}
                  className="p-1 rounded-lg macos-row-hover absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5 macos-text-muted" />
                </button>
              )}
            </div>
          </label>

          {strictOfflineMode ? (
            <div
              data-testid="weather-settings-offline-notice"
              className="flex items-start gap-2 rounded-xl macos-input-surface px-3 py-2 text-[11px] text-amber-600 dark:text-amber-400 leading-snug"
            >
              <WifiOff className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{t.widgets.weather.offlineSearchDisabled}</span>
            </div>
          ) : (
            searchQuery.trim().length >= 2 && (
              <div
                data-testid="weather-settings-search-results"
                className="macos-input-surface rounded-xl p-2 space-y-1 max-h-48 overflow-y-auto border macos-border-subtle"
              >
                {isSearching ? (
                  <div className="py-2.5 text-center text-xs macos-text-secondary">
                    {t.widgets.weather.searching}
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="py-2.5 text-center text-xs macos-text-secondary">
                    {t.widgets.weather.noResults}
                  </div>
                ) : (
                  searchResults.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-testid="weather-settings-city-option"
                      onClick={() => handlePickManualCity(item)}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg macos-row-hover text-left transition-colors cursor-pointer"
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span className="shrink-0">
                          {countryCodeToFlag(item.country_code)}
                        </span>
                        <span className="text-xs font-semibold macos-text-primary truncate">
                          {formatGeocodingEntryLabel(
                            item.name,
                            item.admin1,
                            item.country
                          )}
                        </span>
                      </div>
                      <span className="text-[11px] macos-text-muted shrink-0 [font-variant-numeric:tabular-nums]">
                        {formatCoordinatesShort(item.latitude, item.longitude)}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
};

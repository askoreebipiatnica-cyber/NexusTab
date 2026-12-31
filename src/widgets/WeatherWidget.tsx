import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  MapPin,
  RefreshCw,
  Wind,
  Droplets,
  Navigation,
  Search,
  Star,
  Trash2,
  ChevronDown,
  X,
  Minimize2,
  Maximize2,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../state/AppContext';
import {
  convertCelsius,
  countryCodeToFlag,
  formatCoordinatesShort,
  formatGeocodingRegionCountry,
  mapWmoCodeToCategory,
} from '../state/domain';
import { SavedWeatherLocation } from '../state/types';
import { loadLocalCache, saveLocalCache } from '../platform/storage';
import { WeatherSceneIcon } from './WeatherSceneIcon';
import {
  buildRp5Url,
  fetchWeatherWithFallback,
  isLocalNightTime,
  WeatherData,
} from '../services/weatherProviders';
import {
  detectCurrentBrowserLocation,
  formatGeocodingEntryLabel,
  GEOCODING_DEFAULT_COUNT,
  GEOCODING_SEARCH_DEBOUNCE_MS,
  GeocodingApiResultItem,
  searchWorldwideLocations,
} from '../services/geocoding';
import { DesktopDraggable } from '../components/layout/DesktopDraggable';
import { openExternalUrl } from '../utils/navigation';
import { getIntlLocaleForLanguage } from '../i18n';
import { isWeatherCacheFresh, WEATHER_CACHE_TTL_MS } from '../utils/cacheTtl';

const AUTO_REFRESH_INTERVAL_MS = WEATHER_CACHE_TTL_MS; // 20 minutes

const DEFAULT_WEATHER_FALLBACK: WeatherData = {
  city: 'Москва',
  country: 'Россия',
  countryCode: 'RU',
  tempC: 18,
  feelsLikeC: 17,
  windSpeedMs: 3.4,
  precipitationMm: 0.0,
  category: mapWmoCodeToCategory(2, isLocalNightTime()),
  provider: 'MET.no',
  updatedAt: '12:00',
  timestamp: Date.now(),
};

const TEXT_SHADOW_STYLE: React.CSSProperties = {
  textShadow: 'var(--desktop-text-shadow)',
};

const ICON_DROP_SHADOW_STYLE: React.CSSProperties = {
  filter: 'drop-shadow(0 1px 3px rgba(0, 0, 0, 0.35))',
};

export const WeatherWidget: React.FC = () => {
  const { state, t, updateWeatherConfig, toggleWidget } = useApp();
  const { weather } = state.widgets;
  const { animationsEnabled, language, strictOfflineMode } = state.settings;

  const displayMode = weather.displayMode || 'full';
  const isMini = displayMode === 'mini';

  const [data, setData] = useState<WeatherData>(() => {
    const cached = loadLocalCache<WeatherData>('weather_v4');
    if (cached && typeof cached.tempC === 'number' && cached.category) {
      return cached;
    }
    return {
      ...DEFAULT_WEATHER_FALLBACK,
      city: weather.city,
      country: weather.country || 'Россия',
      countryCode: weather.countryCode || 'RU',
    };
  });

  const [loading, setLoading] = useState<boolean>(false);
  const [isOffline, setIsOffline] = useState<boolean>(false);

  // Location Popover state
  const [isPopoverOpen, setIsPopoverOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<GeocodingApiResultItem[]>([]);
  const [isSearchingGeo, setIsSearchingGeo] = useState<boolean>(false);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [popoverAlign, setPopoverAlign] = useState<{
    openUpward: boolean;
    alignRight: boolean;
  }>({
    openUpward: false,
    alignRight: false,
  });

  const contentRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const weatherAbortRef = useRef<AbortController | null>(null);
  const lastAutoDetectRef = useRef<boolean>(false);

  const loadWeatherFromCascade = useCallback(
    async (
      lat: number,
      lon: number,
      cityName: string,
      countryName: string,
      countryCode?: string
    ) => {
      // Cancel any previous in-flight request to prevent race condition on rapid city switch
      weatherAbortRef.current?.abort();

      if (strictOfflineMode) {
        setLoading(false);
        setIsOffline(true);
        setData((prev) => ({
          ...prev,
          city: cityName,
          country: countryName,
          countryCode,
        }));
        return;
      }

      const controller = new AbortController();
      weatherAbortRef.current = controller;

      setLoading(true);
      setIsOffline(false);
      try {
        const nextData = await fetchWeatherWithFallback({
          lat,
          lon,
          city: cityName,
          country: countryName,
          countryCode,
          language,
          signal: controller.signal,
          offlineMode: strictOfflineMode,
        });
        if (controller.signal.aborted) return;
        setData(nextData);
        saveLocalCache('weather_v4', nextData);
      } catch {
        if (controller.signal.aborted) return;
        setIsOffline(true);
        setData((prev) => ({
          ...prev,
          city: cityName,
          country: countryName,
          countryCode,
        }));
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [language, strictOfflineMode]
  );

  // Resolve browser geolocation automatically when `useGeolocation` is active
  useEffect(() => {
    if (!weather.useGeolocation) {
      lastAutoDetectRef.current = false;
      return;
    }
    if (strictOfflineMode || lastAutoDetectRef.current) {
      return;
    }

    lastAutoDetectRef.current = true;
    let cancelled = false;
    void detectCurrentBrowserLocation({
      language,
      fallbackCityLabel: t.widgets.weather.currentLocationFallback,
      offlineMode: strictOfflineMode,
    }).then((detected) => {
      if (cancelled || !detected.ok || detected.latitude === undefined || detected.longitude === undefined) {
        return;
      }
      updateWeatherConfig({
        city: detected.city || t.widgets.weather.currentLocationFallback,
        admin1: detected.admin1,
        country: detected.country || '',
        countryCode: detected.countryCode,
        latitude: detected.latitude,
        longitude: detected.longitude,
        useGeolocation: true,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [
    weather.useGeolocation,
    strictOfflineMode,
    language,
    t.widgets.weather.currentLocationFallback,
    updateWeatherConfig,
  ]);

  // Close popover when clicking outside
  useEffect(() => {
    if (!isPopoverOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node) &&
        !contentRef.current?.contains(e.target as Node)
      ) {
        setIsPopoverOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsPopoverOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isPopoverOpen]);

  // 350ms Debounced Open-Meteo Geocoding Search (count=10, zero API key)
  useEffect(() => {
    const q = searchQuery.trim();
    if (strictOfflineMode || q.length < 2) {
      setSearchResults([]);
      setIsSearchingGeo(false);
      return;
    }

    const controller = new AbortController();
    setIsSearchingGeo(true);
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
          setIsSearchingGeo(false);
        }
      }
    }, GEOCODING_SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, language, strictOfflineMode]);

  // Auto-refresh weather data every 20 minutes via multi-provider cascade,
  // reusing fresh cached weather on mount to avoid redundant network requests on every new tab.
  useEffect(() => {
    const cached = loadLocalCache<WeatherData>('weather_v4');
    const freshness = isWeatherCacheFresh(cached, {
      city: weather.city,
      latitude: weather.latitude,
      longitude: weather.longitude,
      ttlMs: AUTO_REFRESH_INTERVAL_MS,
    });

    let initialTimer: number | null = null;
    let recurringTimer: number | null = null;

    const triggerRefresh = () => {
      void loadWeatherFromCascade(
        weather.latitude,
        weather.longitude,
        weather.city,
        weather.country || '',
        weather.countryCode
      );
    };

    if (freshness.fresh && cached) {
      setData(cached);
      setIsOffline(strictOfflineMode);
      setLoading(false);
      initialTimer = window.setTimeout(() => {
        triggerRefresh();
        recurringTimer = window.setInterval(
          triggerRefresh,
          AUTO_REFRESH_INTERVAL_MS
        );
      }, freshness.remainingMs);
    } else {
      triggerRefresh();
      recurringTimer = window.setInterval(
        triggerRefresh,
        AUTO_REFRESH_INTERVAL_MS
      );
    }

    return () => {
      if (initialTimer !== null) window.clearTimeout(initialTimer);
      if (recurringTimer !== null) window.clearInterval(recurringTimer);
      weatherAbortRef.current?.abort();
    };
  }, [
    weather.latitude,
    weather.longitude,
    weather.city,
    weather.country,
    weather.countryCode,
    strictOfflineMode,
    loadWeatherFromCascade,
  ]);

  const selectLocation = (loc: {
    city: string;
    admin1?: string;
    country: string;
    countryCode?: string;
    latitude: number;
    longitude: number;
    saveToFavorites?: boolean;
    useGeolocation?: boolean;
  }) => {
    const currentSaved = Array.isArray(weather.savedLocations)
      ? weather.savedLocations
      : [];
    const exists = currentSaved.some(
      (s) =>
        Math.abs(s.latitude - loc.latitude) < 0.05 &&
        Math.abs(s.longitude - loc.longitude) < 0.05
    );

    const updatedSaved: SavedWeatherLocation[] =
      loc.saveToFavorites && !exists
        ? [
            {
              id: `loc-${Date.now()}`,
              city: loc.city,
              admin1: loc.admin1,
              country: loc.country,
              countryCode: loc.countryCode,
              latitude: Number(loc.latitude.toFixed(4)),
              longitude: Number(loc.longitude.toFixed(4)),
            },
            ...currentSaved,
          ]
        : currentSaved;

    updateWeatherConfig({
      city: loc.city,
      admin1: loc.admin1,
      country: loc.country,
      countryCode: loc.countryCode,
      latitude: Number(loc.latitude.toFixed(4)),
      longitude: Number(loc.longitude.toFixed(4)),
      useGeolocation: Boolean(loc.useGeolocation),
      savedLocations: updatedSaved,
    });

    setIsPopoverOpen(false);
    setSearchQuery('');
  };

  const toggleFavoriteFromSuggestion = (item: GeocodingApiResultItem) => {
    const currentSaved = Array.isArray(weather.savedLocations)
      ? weather.savedLocations
      : [];
    const existing = currentSaved.find(
      (s) =>
        Math.abs(s.latitude - item.latitude) < 0.05 &&
        Math.abs(s.longitude - item.longitude) < 0.05
    );

    if (existing) {
      updateWeatherConfig({
        savedLocations: currentSaved.filter((s) => s.id !== existing.id),
      });
    } else {
      const newFav: SavedWeatherLocation = {
        id: `loc-${item.id || Date.now()}`,
        city: item.name,
        admin1: item.admin1,
        country: item.country || '',
        countryCode: item.country_code,
        latitude: Number(item.latitude.toFixed(4)),
        longitude: Number(item.longitude.toFixed(4)),
      };
      updateWeatherConfig({
        savedLocations: [newFav, ...currentSaved],
      });
    }
  };

  const removeSavedLocation = (id: string) => {
    const currentSaved = Array.isArray(weather.savedLocations)
      ? weather.savedLocations
      : [];
    updateWeatherConfig({
      savedLocations: currentSaved.filter((s) => s.id !== id),
    });
  };

  const handleLocateMe = async () => {
    if (strictOfflineMode || isLocating) return;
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
      selectLocation({
        city: detected.city || t.widgets.weather.currentLocationFallback,
        admin1: detected.admin1,
        country: detected.country || '',
        countryCode: detected.countryCode,
        latitude: detected.latitude,
        longitude: detected.longitude,
        saveToFavorites: true,
        useGeolocation: true,
      });
    }
  };

  const visualCategory = data.category;

  const formattedDate = new Intl.DateTimeFormat(
    getIntlLocaleForLanguage(language),
    {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }
  ).format(new Date());

  const savedLocations = Array.isArray(weather.savedLocations)
    ? weather.savedLocations
    : [];

  const rp5Url = buildRp5Url(weather.city);

  return (
    <DesktopDraggable
      id="weather"
      testId="widget-card-weather"
      dataAttributes={{ 'data-display-mode': displayMode }}
      estimatedWidth={isMini ? 248 : 280}
      estimatedHeight={isMini ? 60 : 194}
      elevated={isPopoverOpen}
      onClose={() => toggleWidget('weather', false)}
      hideCloseButton={!isMini}
      closeButtonPositionClass={
        isMini ? 'top-1/2 -translate-y-1/2 right-2.5' : 'top-2.5 right-2.5'
      }
      onPositionResolved={(pos, vp) => {
        const nextUp = pos.y > vp.height * 0.45;
        const nextRight = pos.x > vp.width * 0.55;
        setPopoverAlign((prev) =>
          prev.openUpward !== nextUp || prev.alignRight !== nextRight
            ? { openUpward: nextUp, alignRight: nextRight }
            : prev
        );
      }}
      style={{
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", sans-serif',
        background: 'transparent',
      }}
      className={`macos-desktop-text ${
        isMini
          ? 'px-3 py-2 w-auto min-w-[244px] max-w-[340px]'
          : 'p-3.5 w-[280px]'
      }`}
    >
      {({ triggerClose }) => (
        <>
          {/* Full Mode Hover-Only Floating Frosted-Glass Control Capsule (top-2.5 right-2.5) */}
          {!isMini && (
            <div
              data-testid="weather-header-controls"
              style={{
                backgroundColor:
                  'color-mix(in srgb, var(--surface-modal) 84%, transparent)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
                boxShadow: 'var(--tile-shadow)',
                WebkitBackdropFilter: 'blur(12px) saturate(160%)',
                textShadow: 'none',
              }}
              className="absolute top-2.5 right-2.5 z-30 flex items-center gap-0.5 rounded-xl border p-1 backdrop-blur-md opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto focus-within:opacity-100 focus-within:pointer-events-auto transition-opacity duration-150"
            >
              <button
                type="button"
                data-no-drag="true"
                data-testid="weather-refresh-btn"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  void loadWeatherFromCascade(
                    weather.latitude,
                    weather.longitude,
                    weather.city,
                    weather.country || '',
                    weather.countryCode
                  );
                }}
                aria-label={t.widgets.weather.refresh}
                className="p-1.5 rounded-lg macos-row-hover cursor-pointer transition-colors"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                />
              </button>
              <button
                type="button"
                data-no-drag="true"
                data-testid="weather-collapse-btn"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  updateWeatherConfig({ displayMode: 'mini' });
                }}
                aria-label={t.widgets.weather.switchToMini}
                className="p-1.5 rounded-lg macos-row-hover cursor-pointer transition-colors"
              >
                <Minimize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                data-no-drag="true"
                data-testid="close-widget-weather"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  triggerClose();
                }}
                aria-label={t.app.closeWidgetAria}
                className="p-1.5 rounded-lg hover:bg-[rgba(255,69,58,0.85)] hover:text-white cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <div ref={contentRef} className="relative tabular-nums tabular-figures">
            {isMini ? (
              /* =========================================================
               * MINI MODE: 100% Transparent Horizontal Weather Strip
               * (44x44 live SVG scene + large temperature + city name)
               * ========================================================= */
              <div className="relative z-10 flex items-center gap-3">
                <WeatherSceneIcon
                  category={visualCategory}
                  size={44}
                  animationsEnabled={animationsEnabled}
                />

                <div
                  data-testid="weather-mini-temp"
                  style={TEXT_SHADOW_STYLE}
                  className="text-2xl font-semibold tracking-tight tabular-nums tabular-figures shrink-0"
                >
                  {convertCelsius(data.tempC, weather.unit)}°{weather.unit}
                </div>

                <div className="min-w-0 flex-1 pr-1">
                  <button
                    type="button"
                    onClick={() => setIsPopoverOpen((prev) => !prev)}
                    aria-label={t.widgets.weather.changeLocation}
                    aria-expanded={isPopoverOpen}
                    style={TEXT_SHADOW_STYLE}
                    className="flex items-center gap-1 max-w-full text-left cursor-pointer focus:outline-none"
                  >
                    <MapPin
                      style={ICON_DROP_SHADOW_STYLE}
                      className="w-3 h-3 macos-accent-text shrink-0"
                    />
                    <span className="text-xs font-semibold tracking-tight truncate min-w-0">
                      {weather.city}
                    </span>
                    <ChevronDown
                      style={ICON_DROP_SHADOW_STYLE}
                      className="w-3 h-3 opacity-0 group-hover:opacity-80 transition-opacity shrink-0"
                    />
                  </button>
                  <div
                    style={TEXT_SHADOW_STYLE}
                    className="text-[11px] font-medium macos-desktop-text-muted truncate pl-4"
                  >
                    {t.widgets.weather.conditions[visualCategory]}
                  </div>
                </div>

                {/* Hover-Revealed Expand Control (pr-7 leaves clean inline slot for × close button) */}
                <div className="flex items-center gap-1 pr-7 shrink-0 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto focus-within:opacity-100 focus-within:pointer-events-auto transition-opacity duration-200">
                  <button
                    type="button"
                    data-testid="weather-expand-btn"
                    onClick={() => updateWeatherConfig({ displayMode: 'full' })}
                    aria-label={t.widgets.weather.switchToFull}
                    className="p-1.5 rounded-lg macos-desktop-control cursor-pointer transition-colors"
                  >
                    <Maximize2
                      style={ICON_DROP_SHADOW_STYLE}
                      className="w-3 h-3"
                    />
                  </button>
                </div>
              </div>
            ) : (
              /* =========================================================
               * FULL MODE: 100% Transparent Detailed Weather Widget
               * Full-width city/country title (up to 2 lines, zero right reserve)
               * ========================================================= */
              <div className="relative z-10 space-y-2.5">
                {/* Header Row: Full width available to city name */}
                <div className="w-full min-w-0">
                  <button
                    type="button"
                    data-testid="weather-city-trigger"
                    onClick={() => setIsPopoverOpen((prev) => !prev)}
                    aria-label={t.widgets.weather.changeLocation}
                    aria-expanded={isPopoverOpen}
                    style={TEXT_SHADOW_STYLE}
                    className="group/city flex flex-col items-start text-left cursor-pointer focus:outline-none w-full min-w-0"
                  >
                    <div className="flex items-start gap-1.5 w-full min-w-0">
                      <MapPin
                        style={ICON_DROP_SHADOW_STYLE}
                        className="w-3.5 h-3.5 macos-accent-text shrink-0 mt-[3px]"
                      />
                      <span
                        data-testid="weather-city-title"
                        className="text-[16px] font-semibold leading-snug tracking-tight line-clamp-2 break-words min-w-0 flex-1"
                      >
                        {weather.city}
                      </span>
                    </div>
                    {weather.country && (
                      <div className="flex items-center gap-1 text-[11px] font-medium macos-desktop-text-muted w-full pl-5 mt-0.5 min-w-0">
                        <span className="line-clamp-2 break-words min-w-0">
                          {countryCodeToFlag(weather.countryCode)}{' '}
                          {weather.country}
                        </span>
                        <ChevronDown
                          style={ICON_DROP_SHADOW_STYLE}
                          className="w-3 h-3 opacity-0 group-hover/city:opacity-80 transition-opacity shrink-0"
                        />
                      </div>
                    )}
                  </button>

                  <div
                    data-testid="weather-date-condition"
                    style={TEXT_SHADOW_STYLE}
                    className="text-[11px] font-medium macos-desktop-text-muted capitalize tabular-nums tabular-figures mt-0.5 pl-5 truncate"
                  >
                    {formattedDate} · {t.widgets.weather.conditions[visualCategory]}
                  </div>
                </div>

                {/* Center Row: Live Weather SVG Scene Icon + Main Temperature & Feels Like */}
                <div className="flex items-center justify-between gap-3 pt-0.5 pl-1">
                  <div className="flex items-center gap-3">
                    <WeatherSceneIcon
                      category={visualCategory}
                      size={80}
                      animationsEnabled={animationsEnabled}
                    />
                    <div style={TEXT_SHADOW_STYLE}>
                      <div
                        data-testid="weather-full-temp"
                        className="text-4xl font-semibold tracking-tight tabular-nums tabular-figures leading-none"
                      >
                        {convertCelsius(data.tempC, weather.unit)}°{weather.unit}
                      </div>
                      <div
                        data-testid="weather-feels-like"
                        className="text-xs font-medium macos-desktop-text-muted tabular-nums tabular-figures mt-1.5 whitespace-nowrap"
                      >
                        {t.widgets.weather.feelsLike}:{' '}
                        {convertCelsius(data.feelsLikeC, weather.unit)}°
                      </div>
                    </div>
                  </div>
                </div>

                {/* Metrics Row: Wind & Precipitation */}
                <div
                  style={TEXT_SHADOW_STYLE}
                  className="grid grid-cols-2 gap-3 pt-1 text-xs pl-1"
                >
                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                    <Wind
                      style={ICON_DROP_SHADOW_STYLE}
                      className="w-3.5 h-3.5 macos-accent-text shrink-0"
                    />
                    <span className="macos-desktop-text-muted">
                      {t.widgets.weather.wind}:
                    </span>
                    <span
                      data-testid="weather-wind-value"
                      className="font-semibold tabular-nums tabular-figures"
                    >
                      {data.windSpeedMs} {t.widgets.weather.windUnit}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                    <Droplets
                      style={ICON_DROP_SHADOW_STYLE}
                      className="w-3.5 h-3.5 macos-accent-text shrink-0"
                    />
                    <span className="macos-desktop-text-muted">
                      {t.widgets.weather.precipitation}:
                    </span>
                    <span
                      data-testid="weather-precip-value"
                      className="font-semibold tabular-nums tabular-figures"
                    >
                      {data.precipitationMm} {t.widgets.weather.precipUnit}
                    </span>
                  </div>
                </div>

                {/* Subtle Provider Attribution & rp5.ru Forecast Link */}
                <div
                  style={TEXT_SHADOW_STYLE}
                  className="flex items-center justify-between pt-1 pl-1 text-[11px] macos-desktop-text-muted"
                >
                  <span
                    data-testid="weather-provider-status"
                    className="tabular-nums tabular-figures truncate"
                  >
                    {data.provider}
                    {isOffline ? ` ${t.widgets.weather.cacheTag}` : ''} ·{' '}
                    {data.updatedAt}
                  </span>

                  <a
                    href={rp5Url}
                    target={state.settings.openInNewTab ? '_blank' : '_self'}
                    rel="noopener noreferrer"
                    data-testid="weather-rp5-link"
                    onClick={(e) => {
                      e.preventDefault();
                      openExternalUrl(rp5Url, state.settings.openInNewTab);
                    }}
                    className="macos-desktop-text-muted hover:macos-desktop-text underline-offset-2 hover:underline font-medium transition-colors cursor-pointer shrink-0 ml-2"
                  >
                    rp5.ru ↗
                  </a>
                </div>
              </div>
            )}

        {/* Popover for Worldwide City Search + Geolocation + Saved Cities */}
        {isPopoverOpen && (
          <div
            ref={popoverRef}
            data-no-drag="true"
            role="dialog"
            aria-label={t.widgets.weather.changeLocation}
            className={`absolute ${
              popoverAlign.openUpward ? 'bottom-full mb-2' : 'top-full mt-2'
            } ${
              popoverAlign.alignRight ? 'right-0' : 'left-0'
            } w-80 sm:w-88 macos-modal-surface rounded-2xl p-3.5 shadow-2xl z-50 space-y-3 cursor-default`}
            style={{ textShadow: 'none' }}
          >
            {/* Popover Header */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-tight macos-text-primary">
                {t.widgets.weather.changeLocation}
              </span>
              <button
                type="button"
                onClick={() => setIsPopoverOpen(false)}
                aria-label={t.widgets.weather.closeCityPopoverAria}
                className="p-1 rounded-lg macos-row-hover cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Search Input (Open-Meteo Geocoding with 350ms debounce) */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 macos-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                data-testid="weather-popover-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.widgets.weather.cityPlaceholder}
                aria-label={t.widgets.weather.cityPlaceholder}
                autoFocus
                className="macos-input-surface w-full pl-8 pr-3 py-2 rounded-xl text-xs font-medium outline-none macos-accent-ring"
              />
            </div>

            {/* Offline Warning Notice */}
            {strictOfflineMode && (
              <div
                data-testid="weather-popover-offline-notice"
                className="flex items-start gap-2 rounded-xl macos-input-surface px-3 py-2 text-[11px] text-amber-600 dark:text-amber-400 leading-snug"
              >
                <WifiOff className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{t.widgets.weather.offlineSearchDisabled}</span>
              </div>
            )}

            {/* Use My Location Button */}
            <button
              type="button"
              onClick={() => void handleLocateMe()}
              disabled={isLocating || strictOfflineMode}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl macos-accent-soft-bg hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>
                {isLocating
                  ? t.widgets.weather.locating
                  : t.widgets.weather.locateMe}
              </span>
            </button>

            {/* Search Results from Open-Meteo Geocoding API */}
            {!strictOfflineMode && searchQuery.trim().length >= 2 && (
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1 border-t macos-border-subtle pt-2">
                <div className="text-[11px] font-semibold macos-text-muted px-1">
                  {t.widgets.weather.searchResultsTitle}
                </div>

                {isSearchingGeo ? (
                  <div className="py-3 text-center text-xs macos-text-secondary">
                    {t.widgets.weather.searching}
                  </div>
                ) : searchResults.length === 0 ? (
                  <div className="py-3 text-center text-xs macos-text-secondary">
                    {t.widgets.weather.noResults}
                  </div>
                ) : (
                  searchResults.map((item) => {
                    const isFav = savedLocations.some(
                      (s) =>
                        Math.abs(s.latitude - item.latitude) < 0.05 &&
                        Math.abs(s.longitude - item.longitude) < 0.05
                    );

                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 p-2 rounded-xl macos-row-hover transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            selectLocation({
                              city: item.name,
                              admin1: item.admin1,
                              country: item.country || '',
                              countryCode: item.country_code,
                              latitude: item.latitude,
                              longitude: item.longitude,
                              saveToFavorites: true,
                              useGeolocation: false,
                            })
                          }
                          className="flex-1 min-w-0 text-left cursor-pointer"
                        >
                          <div className="text-xs font-semibold truncate flex items-center gap-1.5 macos-text-primary">
                            <span>{countryCodeToFlag(item.country_code)}</span>
                            <span className="truncate">
                              {formatGeocodingEntryLabel(
                                item.name,
                                item.admin1,
                                item.country
                              )}
                            </span>
                          </div>
                          <div className="text-[11px] macos-text-muted tabular-nums tabular-figures">
                            {item.country_code ? `${item.country_code} · ` : ''}
                            {formatCoordinatesShort(
                              item.latitude,
                              item.longitude
                            )}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => toggleFavoriteFromSuggestion(item)}
                          aria-label={
                            isFav
                              ? t.widgets.weather.removeFromFavorites
                              : t.widgets.weather.addToFavorites
                          }
                          className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                            isFav
                              ? 'text-amber-600 dark:text-amber-400 bg-amber-500/15'
                              : 'opacity-50 hover:opacity-100 macos-row-hover'
                          }`}
                        >
                          <Star className="w-3.5 h-3.5 fill-current" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Saved / Favorite Locations List */}
            {savedLocations.length > 0 && (
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1 border-t macos-border-subtle pt-2">
                <div className="text-[11px] font-semibold macos-text-muted px-1">
                  {t.widgets.weather.savedCitiesTitle}
                </div>

                {savedLocations.map((saved) => {
                  const isCurrent =
                    Math.abs(saved.latitude - weather.latitude) < 0.05 &&
                    Math.abs(saved.longitude - weather.longitude) < 0.05;
                  const regionCountry = formatGeocodingRegionCountry(
                    saved.city,
                    saved.admin1,
                    saved.country
                  );

                  return (
                    <div
                      key={saved.id}
                      style={
                        isCurrent
                          ? {
                              backgroundColor: 'var(--accent-soft)',
                              borderColor: 'var(--accent)',
                            }
                          : undefined
                      }
                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl transition-colors ${
                        isCurrent
                          ? 'border'
                          : 'macos-row-hover'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          selectLocation({
                            city: saved.city,
                            admin1: saved.admin1,
                            country: saved.country,
                            countryCode: saved.countryCode,
                            latitude: saved.latitude,
                            longitude: saved.longitude,
                            saveToFavorites: false,
                            useGeolocation: false,
                          })
                        }
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="text-xs font-semibold truncate flex items-center gap-1.5 macos-text-primary">
                          <span>{countryCodeToFlag(saved.countryCode)}</span>
                          <span className="truncate">
                            {saved.city}
                            {regionCountry ? ` · ${regionCountry}` : ''}
                          </span>
                        </div>
                        <div className="text-[11px] macos-text-muted tabular-nums tabular-figures">
                          {formatCoordinatesShort(
                            saved.latitude,
                            saved.longitude
                          )}
                        </div>
                      </button>

                      {savedLocations.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSavedLocation(saved.id)}
                          aria-label={`${t.widgets.weather.removeFromFavorites}: ${saved.city}`}
                          className="p-1 rounded-lg opacity-55 hover:opacity-100 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
          </div>
        </>
      )}
    </DesktopDraggable>
  );
};

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ChevronDown,
  Heart,
  Loader2,
  Pause,
  Play,
  Radio as RadioIcon,
  RefreshCw,
  Search,
  Settings,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { useSlidingPill } from '../../hooks/useSlidingPill';
import { createDefaultRadioConfig } from '../../state/defaultState';
import { RadioFavoriteStation } from '../../state/types';
import { formatText, getIntlLocaleForLanguage } from '../../i18n';
import { useStaticObstacleZone } from '../layout/DesktopDraggable';
import { countryCodeToFlag } from '../../state/domain';
import {
  createEmptyRadioCatalogCache,
  createEmptyRadioExclusionStore,
  ensureLogoCacheLoaded,
  extractTopGenreTags,
  fetchRadioCountries,
  fetchStationsByCountry,
  filterAndSortStations,
  filterAvailableStations,
  getLocalizedCountryName,
  getPrimaryGenreLabel,
  isCatalogStale,
  isConfirmedNetworkPlaybackError,
  loadRadioCatalogCache,
  loadRadioExclusionStore,
  probeUnconfirmedStations,
  RADIO_PAGE_SIZE,
  RadioCatalogCache,
  RadioCountry,
  RadioExclusionStore,
  RadioSortMode,
  RadioStation,
  reconcileExcludedStationsOnRefresh,
  registerStationClick,
  saveRadioCatalogCache,
  saveRadioExclusionStore,
  subscribeRadioExclusions,
} from '../../services/radioBrowser';
import {
  cancelLowPriorityLogoRequests,
  markLogoUrlRenderFailed,
  RadioLogoPriority,
  RadioLogoResolveResult,
  RadioLogoStationInput,
  releaseLogoObjectUrl,
  resolveStationLogo,
} from '../../services/radioLogoEngine';
import {
  getRadioPlaybackState,
  pauseRadioPlayback,
  playRadioStation,
  setRadioVolumeLevel,
  subscribeRadioPlaybackState,
} from '../../platform/radioAudioClient';
import {
  createIdleRadioSnapshot,
  RadioPlaybackSnapshot,
} from '../../background/radioController';

type InnerPanelMode = 'none' | 'countries' | 'stations' | 'settings';
type StationListTab = 'stations' | 'favorites';

function favoriteToStation(fav: RadioFavoriteStation): RadioStation {
  return {
    stationuuid: fav.stationuuid,
    name: fav.name,
    countrycode: fav.countrycode,
    country: fav.country,
    state: '',
    language: '',
    tags: fav.tags,
    favicon: fav.favicon,
    url: fav.url,
    url_resolved: fav.url_resolved,
    homepage: fav.homepage,
    codec: fav.codec,
    bitrate: fav.bitrate,
    lastcheckok: 1,
    votes: 0,
    clickcount: 0,
  };
}

function stationToFavorite(station: RadioStation): RadioFavoriteStation {
  return {
    stationuuid: station.stationuuid,
    name: station.name,
    countrycode: station.countrycode,
    country: station.country,
    tags: station.tags,
    favicon: station.favicon,
    url: station.url,
    url_resolved: station.url_resolved,
    homepage: station.homepage,
    codec: station.codec,
    bitrate: station.bitrate,
    addedAt: Date.now(),
  };
}

const StationLogo: React.FC<{
  station: RadioLogoStationInput;
  priority?: RadioLogoPriority;
  strictOfflineMode?: boolean;
  lazy?: boolean;
  sizeClass?: string;
  iconClass?: string;
  paddingClass?: string;
  testId?: string;
}> = ({
  station,
  priority = 'visible',
  strictOfflineMode = false,
  lazy = false,
  sizeClass = 'w-20 h-20 rounded-2xl',
  iconClass = 'w-8 h-8',
  paddingClass = 'p-1.5',
  testId,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState<boolean>(!lazy);
  const [resolved, setResolved] = useState<RadioLogoResolveResult | null>(null);
  const [imgReady, setImgReady] = useState<boolean>(false);
  const [renderFailed, setRenderFailed] = useState<boolean>(false);

  const stationuuid = station.stationuuid;
  const favicon = station.favicon || '';
  const homepage = station.homepage || '';
  const name = station.name || '';

  // Lazy visibility detection for list & favorites thumbnails
  useEffect(() => {
    if (!lazy) {
      setInView(true);
      return;
    }
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin: '80px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [lazy, stationuuid]);

  useEffect(() => {
    if (!inView || !stationuuid) {
      setResolved(null);
      setImgReady(false);
      setRenderFailed(false);
      return;
    }

    let cancelled = false;
    let acquiredObjectUrlFor: string | null = null;
    setImgReady(false);
    setRenderFailed(false);

    void resolveStationLogo(
      { stationuuid, name, favicon, homepage },
      { priority, strictOfflineMode }
    ).then((res) => {
      if (res.isObjectUrl) {
        acquiredObjectUrlFor = res.stationuuid;
      }
      if (cancelled) {
        if (acquiredObjectUrlFor) {
          releaseLogoObjectUrl(acquiredObjectUrlFor);
          acquiredObjectUrlFor = null;
        }
        return;
      }
      setResolved(res);
    });

    return () => {
      cancelled = true;
      if (acquiredObjectUrlFor) {
        releaseLogoObjectUrl(acquiredObjectUrlFor);
        acquiredObjectUrlFor = null;
      }
    };
  }, [favicon, homepage, inView, name, priority, stationuuid, strictOfflineMode]);

  const showImg = Boolean(resolved?.url) && !renderFailed;

  return (
    <div
      ref={containerRef}
      data-testid={testId}
      data-logo-source={resolved?.source ?? 'pending'}
      data-logo-status={resolved?.status ?? 'pending'}
      className={`relative ${sizeClass} ${paddingClass} shrink-0 overflow-hidden flex items-center justify-center border`}
      style={{
        backgroundColor: 'color-mix(in srgb, var(--surface-input) 88%, rgba(255,255,255,0.12))',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Branded placeholder stays visible beneath image while loading or on failure (zero layout shift) */}
      <RadioIcon
        className={`${iconClass} transition-opacity duration-200 ${
          showImg && imgReady ? 'opacity-0' : 'opacity-90'
        }`}
        style={{ color: 'var(--accent)' }}
        aria-hidden="true"
      />
      {showImg && (
        <img
          src={resolved!.url}
          alt={name}
          decoding="async"
          referrerPolicy="no-referrer"
          className={`absolute inset-0 w-full h-full ${paddingClass} object-contain transition-opacity duration-200 ${
            imgReady ? 'opacity-100' : 'opacity-0'
          }`}
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth > 0 && e.currentTarget.naturalHeight > 0) {
              setImgReady(true);
            } else {
              void markLogoUrlRenderFailed(stationuuid, resolved!.url);
              setRenderFailed(true);
            }
          }}
          onError={() => {
            void markLogoUrlRenderFailed(stationuuid, resolved!.url);
            setRenderFailed(true);
          }}
        />
      )}
    </div>
  );
};

export const NexusRadio: React.FC = () => {
  const { state, t, updateRadioConfig, toggleRadioFavorite } = useApp();
  const { settings } = state;
  const radioConfig = state.radio ?? createDefaultRadioConfig();

  const isEnabled = radioConfig.enabled !== false;
  const strictOffline = settings.strictOfflineMode;

  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [innerPanel, setInnerPanel] = useState<InnerPanelMode>('none');
  const [stationTab, setStationTab] = useState<StationListTab>('stations');
  const radioTabPill = useSlidingPill<HTMLDivElement>({
    activeKey: innerPanel === 'stations' ? stationTab : null,
    deps: [
      innerPanel,
      radioConfig.showFavorites,
      radioConfig.favorites.length,
      t.radio.stationsTab,
      t.radio.favoritesTab,
    ],
  });
  const [rightOffsetPx, setRightOffsetPx] = useState<number>(16);

  const [playback, setPlayback] = useState<RadioPlaybackSnapshot>(() =>
    createIdleRadioSnapshot(radioConfig.defaultVolume)
  );
  const [catalog, setCatalog] = useState<RadioCatalogCache>(
    createEmptyRadioCatalogCache
  );
  const [cacheLoaded, setCacheLoaded] = useState<boolean>(false);
  const [selectedCountryCode, setSelectedCountryCode] = useState<string>('');
  const [countrySearch, setCountrySearch] = useState<string>('');
  const [stationSearch, setStationSearch] = useState<string>('');
  const [genreFilter, setGenreFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<RadioSortMode>('popularity');
  const [visibleCount, setVisibleCount] = useState<number>(RADIO_PAGE_SIZE);

  const [loadingCountries, setLoadingCountries] = useState<boolean>(false);
  const [loadingStations, setLoadingStations] = useState<boolean>(false);
  const [apiNotice, setApiNotice] = useState<'none' | 'offline' | 'error'>('none');
  const [exclusionStore, setExclusionStore] = useState<RadioExclusionStore>(
    createEmptyRadioExclusionStore
  );
  const probeAbortRef = useRef<AbortController | null>(null);
  const lastExcludedErrorRef = useRef<string>('');

  // Measure existing DPI button without modifying DpiToggleButton.tsx
  useEffect(() => {
    const updateAnchor = () => {
      if (settings.showDpiButton === false) {
        setRightOffsetPx(16);
        return;
      }
      const dpiEl = document.querySelector<HTMLElement>(
        '[data-testid="dpi-toggle-button"]'
      );
      if (!dpiEl) {
        setRightOffsetPx(16);
        return;
      }
      const rect = dpiEl.getBoundingClientRect();
      if (rect.width <= 0) {
        setRightOffsetPx(16);
        return;
      }
      const distanceFromRight = Math.max(16, Math.round(window.innerWidth - rect.left + 10));
      setRightOffsetPx(distanceFromRight);
    };

    updateAnchor();
    const dpiEl = document.querySelector<HTMLElement>(
      '[data-testid="dpi-toggle-button"]'
    );
    let ro: ResizeObserver | null = null;
    if (dpiEl && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateAnchor);
      ro.observe(dpiEl);
    }
    window.addEventListener('resize', updateAnchor);
    const settleTimer = setTimeout(updateAnchor, 180);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateAnchor);
      clearTimeout(settleTimer);
    };
  }, [settings.showDpiButton, settings.language, isEnabled]);

  useStaticObstacleZone('static-radio-button', buttonRef, isEnabled);
  useStaticObstacleZone('static-radio-panel', panelRef, isEnabled && isOpen);

  // Sync singleton radio playback state across NexusTab tabs (never auto-plays)
  useEffect(() => {
    let mounted = true;
    void ensureLogoCacheLoaded();
    void getRadioPlaybackState(radioConfig.defaultVolume).then((snap) => {
      if (!mounted) return;
      setPlayback(snap);
    });
    const unsubscribe = subscribeRadioPlaybackState((snap) => {
      if (!mounted) return;
      setPlayback(snap);
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  // Load persisted 96h catalog cache & cross-tab station exclusions on mount
  useEffect(() => {
    let mounted = true;
    void loadRadioExclusionStore().then((loadedExcl) => {
      if (mounted) setExclusionStore(loadedExcl);
    });
    const unsubExcl = subscribeRadioExclusions((updatedStore) => {
      if (mounted) setExclusionStore(updatedStore);
    });
    void loadRadioCatalogCache().then((loaded) => {
      if (!mounted) return;
      setCatalog(loaded);
      const initialCountry =
        radioConfig.rememberLastCountry && radioConfig.lastCountryCode
          ? radioConfig.lastCountryCode
          : '';
      if (initialCountry) {
        setSelectedCountryCode(initialCountry);
      }
      setCacheLoaded(true);
    });
    return () => {
      mounted = false;
      unsubExcl();
      probeAbortRef.current?.abort();
    };
  }, []);

  const persistCatalog = useCallback(async (next: RadioCatalogCache) => {
    setCatalog(next);
    await saveRadioCatalogCache(next);
  }, []);

  const refreshCountries = useCallback(
    async (force: boolean = false) => {
      if (strictOffline) {
        setApiNotice('offline');
        return;
      }
      if (
        !force &&
        catalog.countries.length > 0 &&
        !isCatalogStale(catalog.updatedAt, radioConfig.refreshIntervalHours)
      ) {
        setApiNotice('none');
        return;
      }
      setLoadingCountries(true);
      try {
        const res = await fetchRadioCountries({
          strictOfflineMode: strictOffline,
          preferredServers: catalog.servers,
        });
        const next: RadioCatalogCache = {
          ...catalog,
          updatedAt: Date.now(),
          servers: res.servers,
          countries: res.countries,
        };
        await persistCatalog(next);
        setApiNotice('none');
        try {
          sessionStorage.removeItem('nexus_radio_last_country_fail_at');
        } catch {
          // Ignore storage errors
        }

        setSelectedCountryCode((prev) => {
          if (prev) return prev;
          if (radioConfig.rememberLastCountry && radioConfig.lastCountryCode) {
            return radioConfig.lastCountryCode;
          }
          return res.countries[0]?.code ?? '';
        });
      } catch {
        try {
          sessionStorage.setItem('nexus_radio_last_country_fail_at', String(Date.now()));
        } catch {
          // Ignore storage errors
        }
        setApiNotice(strictOffline ? 'offline' : 'error');
      } finally {
        setLoadingCountries(false);
      }
    },
    [
      catalog,
      persistCatalog,
      radioConfig.lastCountryCode,
      radioConfig.refreshIntervalHours,
      radioConfig.rememberLastCountry,
      strictOffline,
    ]
  );

  const loadStationsForCountry = useCallback(
    async (countryCode: string, force: boolean = false) => {
      const code = countryCode.trim().toUpperCase();
      if (!/^[A-Z]{2}$/.test(code)) return;

      const cachedEntry = catalog.stationsByCountry[code];
      const stale = isCatalogStale(
        cachedEntry?.updatedAt,
        radioConfig.refreshIntervalHours
      );

      if (!force && cachedEntry && cachedEntry.stations.length > 0 && !stale) {
        setApiNotice('none');
        return;
      }
      if (strictOffline) {
        setApiNotice('offline');
        return;
      }

      setLoadingStations(true);
      try {
        const res = await fetchStationsByCountry(
          {
            countryCode: code,
            limit: 160,
            sortBy: 'popularity',
          },
          {
            strictOfflineMode: strictOffline,
            preferredServers: catalog.servers,
          }
        );
        // Reconcile temporary exclusions on fresh/96h catalog update (restores recovered stations)
        setExclusionStore((prevStore) => {
          const reconciled = reconcileExcludedStationsOnRefresh(
            prevStore,
            res.stations,
            code
          );
          void saveRadioExclusionStore(reconciled);
          return reconciled;
        });
        const next: RadioCatalogCache = {
          ...catalog,
          updatedAt: catalog.updatedAt || Date.now(),
          stationsByCountry: {
            ...catalog.stationsByCountry,
            [code]: {
              updatedAt: Date.now(),
              stations: res.stations,
            },
          },
        };
        await persistCatalog(next);
        setApiNotice('none');

        // Lightweight non-blocking probe only for unconfirmed stations (never blocks list rendering)
        if (!strictOffline) {
          probeAbortRef.current?.abort();
          const controller = new AbortController();
          probeAbortRef.current = controller;
          void probeUnconfirmedStations(res.stations, {
            strictOfflineMode: strictOffline,
            signal: controller.signal,
          }).then((deadIds) => {
            if (controller.signal.aborted || deadIds.length === 0) return;
            setExclusionStore((prevStore) => {
              const nextExcluded = { ...prevStore.excluded };
              const now = Date.now();
              for (const id of deadIds) {
                nextExcluded[id] = {
                  stationuuid: id,
                  countryCode: code,
                  reason: 'probe-dead',
                  excludedAt: now,
                };
              }
              const updated = { ...prevStore, excluded: nextExcluded };
              void saveRadioExclusionStore(updated);
              return updated;
            });
          });
        }
      } catch {
        // Keep stale cached stations intact on API failure
        setApiNotice(strictOffline ? 'offline' : 'error');
      } finally {
        setLoadingStations(false);
      }
    },
    [catalog, persistCatalog, radioConfig.refreshIntervalHours, strictOffline]
  );

  // Silent non-blocking 96-hour background refresh after cache loads
  const didAutoCheckRef = useRef<boolean>(false);
  useEffect(() => {
    if (!cacheLoaded || !isEnabled || didAutoCheckRef.current) return;
    didAutoCheckRef.current = true;
    if (!radioConfig.autoRefresh || strictOffline) return;

    const shouldRefresh =
      catalog.countries.length === 0 ||
      isCatalogStale(catalog.updatedAt, radioConfig.refreshIntervalHours);

    if (!shouldRefresh) return;

    // Avoid retrying on every new tab open if Radio Browser mirrors recently failed
    try {
      const lastFail = Number(sessionStorage.getItem('nexus_radio_last_country_fail_at') || 0);
      if (lastFail > 0 && Date.now() - lastFail < 15 * 60 * 1000) {
        return;
      }
    } catch {
      // Ignore storage errors
    }

    const timer = setTimeout(() => {
      void refreshCountries(true);
    }, 1200);
    return () => clearTimeout(timer);
  }, [
    cacheLoaded,
    catalog.countries.length,
    catalog.updatedAt,
    isEnabled,
    radioConfig.autoRefresh,
    radioConfig.refreshIntervalHours,
    refreshCountries,
    strictOffline,
  ]);

  // Ensure countries load when player opens for the first time
  useEffect(() => {
    if (!isOpen || !cacheLoaded) return;
    if (catalog.countries.length === 0) {
      void refreshCountries(false);
    }
  }, [cacheLoaded, catalog.countries.length, isOpen, refreshCountries]);

  // Load stations whenever selected country changes while open
  useEffect(() => {
    if (!isOpen || !cacheLoaded || !selectedCountryCode) return;
    void loadStationsForCountry(selectedCountryCode, false);
  }, [cacheLoaded, isOpen, loadStationsForCountry, selectedCountryCode]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (innerPanel !== 'none') {
          setInnerPanel('none');
        } else {
          setIsOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [innerPanel, isOpen]);

  const localizedCountries = useMemo(() => {
    return catalog.countries
      .map((c) => ({
        ...c,
        displayName: getLocalizedCountryName(c.code, c.name, settings.language),
      }))
      .sort(
        (a, b) =>
          b.stationCount - a.stationCount ||
          a.displayName.localeCompare(b.displayName)
      );
  }, [catalog.countries, settings.language]);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return localizedCountries;
    return localizedCountries.filter(
      (c) =>
        c.displayName.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [countrySearch, localizedCountries]);

  const excludedIds = useMemo(
    () => new Set(Object.keys(exclusionStore.excluded)),
    [exclusionStore.excluded]
  );

  const currentCountryStations = useMemo(
    () =>
      selectedCountryCode
        ? filterAvailableStations(
            catalog.stationsByCountry[selectedCountryCode]?.stations ?? [],
            excludedIds
          )
        : [],
    [catalog.stationsByCountry, excludedIds, selectedCountryCode]
  );

  const topGenres = useMemo(
    () => extractTopGenreTags(currentCountryStations, 12),
    [currentCountryStations]
  );

  const filteredStations = useMemo(
    () =>
      filterAndSortStations(currentCountryStations, {
        search: stationSearch,
        tag: genreFilter,
        sortBy,
      }),
    [currentCountryStations, genreFilter, sortBy, stationSearch]
  );

  const paginatedStations = useMemo(
    () => filteredStations.slice(0, visibleCount),
    [filteredStations, visibleCount]
  );

  const favoriteStations = useMemo(
    () => radioConfig.favorites.map(favoriteToStation),
    [radioConfig.favorites]
  );

  const favoriteIds = useMemo(
    () => new Set(radioConfig.favorites.map((f) => f.stationuuid)),
    [radioConfig.favorites]
  );

  const filteredFavorites = useMemo(() => {
    const q = stationSearch.trim().toLowerCase();
    if (!q) return favoriteStations;
    return favoriteStations.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.country.toLowerCase().includes(q) ||
        s.tags.toLowerCase().includes(q)
    );
  }, [favoriteStations, stationSearch]);

  const activeStation = useMemo<RadioStation | null>(() => {
    const targetId = playback.stationuuid || radioConfig.lastStationUuid;
    if (targetId) {
      const inCountry = currentCountryStations.find(
        (s) => s.stationuuid === targetId
      );
      if (inCountry) return inCountry;
      const inFavs = favoriteStations.find((s) => s.stationuuid === targetId);
      if (inFavs) return inFavs;
      for (const entry of Object.values(catalog.stationsByCountry)) {
        const match = entry.stations.find((s) => s.stationuuid === targetId);
        if (match) return match;
      }
    }
    return currentCountryStations[0] ?? favoriteStations[0] ?? null;
  }, [
    catalog.stationsByCountry,
    currentCountryStations,
    favoriteStations,
    playback.stationuuid,
    radioConfig.lastStationUuid,
  ]);

  const activeCountryObj = useMemo<RadioCountry | null>(() => {
    const code = selectedCountryCode || activeStation?.countrycode || '';
    if (!code) return null;
    return catalog.countries.find((c) => c.code === code) ?? null;
  }, [activeStation?.countrycode, catalog.countries, selectedCountryCode]);

  const activeCountryDisplayName = useMemo(() => {
    const code = selectedCountryCode || activeStation?.countrycode || playback.countryCode;
    if (!code) return t.radio.chooseCountry;
    return getLocalizedCountryName(
      code,
      activeCountryObj?.name || activeStation?.country || playback.countryName || code,
      settings.language
    );
  }, [
    activeCountryObj?.name,
    activeStation?.country,
    activeStation?.countrycode,
    playback.countryCode,
    playback.countryName,
    selectedCountryCode,
    settings.language,
    t.radio.chooseCountry,
  ]);

  const isFavoriteUnavailable = useMemo(() => {
    if (!activeStation || !favoriteIds.has(activeStation.stationuuid)) return false;
    const entry = catalog.stationsByCountry[activeStation.countrycode];
    if (!entry || entry.stations.length === 0) return false;
    return !entry.stations.some((s) => s.stationuuid === activeStation.stationuuid);
  }, [activeStation, catalog.stationsByCountry, favoriteIds]);

  // Exclude a station temporarily when actual playback fails with a confirmed network error
  useEffect(() => {
    if (!isConfirmedNetworkPlaybackError(playback.status, playback.errorCode)) {
      return;
    }
    const id = playback.stationuuid;
    if (!id) return;
    const errorKey = `${id}:${playback.updatedAt}`;
    if (lastExcludedErrorRef.current === errorKey) return;
    lastExcludedErrorRef.current = errorKey;

    setExclusionStore((prevStore) => {
      if (prevStore.excluded[id]) return prevStore;
      const updated: RadioExclusionStore = {
        ...prevStore,
        excluded: {
          ...prevStore.excluded,
          [id]: {
            stationuuid: id,
            countryCode: playback.countryCode || selectedCountryCode,
            reason: 'playback-network-error',
            excludedAt: Date.now(),
          },
        },
      };
      void saveRadioExclusionStore(updated);
      return updated;
    });
  }, [
    playback.countryCode,
    playback.errorCode,
    playback.stationuuid,
    playback.status,
    playback.updatedAt,
    selectedCountryCode,
  ]);

  const handleSelectCountry = (code: string) => {
    // Cancel pending visible logo jobs & unconfirmed stream probes for the previous country
    // while strictly preserving the playing/selected station's logo
    cancelLowPriorityLogoRequests([
      playback.stationuuid ?? '',
      activeStation?.stationuuid ?? '',
    ]);
    probeAbortRef.current?.abort();
    setSelectedCountryCode(code);
    setGenreFilter('');
    setStationSearch('');
    setVisibleCount(RADIO_PAGE_SIZE);
    setInnerPanel('none');
    if (radioConfig.rememberLastCountry) {
      updateRadioConfig({ lastCountryCode: code });
    }
    void loadStationsForCountry(code, false);
  };

  const handlePlayStation = async (station: RadioStation) => {
    const countryLabel = getLocalizedCountryName(
      station.countrycode,
      station.country,
      settings.language
    );
    const genreLabel = getPrimaryGenreLabel(station.tags);
    updateRadioConfig({ lastStationUuid: station.stationuuid });
    if (station.countrycode && radioConfig.rememberLastCountry) {
      updateRadioConfig({ lastCountryCode: station.countrycode });
    }
    void playRadioStation(
      station,
      countryLabel,
      genreLabel,
      playback.volume ?? radioConfig.defaultVolume,
      playback.muted
    );
    if (!strictOffline) {
      void registerStationClick(station.stationuuid, {
        strictOfflineMode: strictOffline,
        preferredServers: catalog.servers,
      });
    }
  };

  const handleTogglePlayPause = () => {
    if (playback.status === 'playing' || playback.status === 'loading') {
      void pauseRadioPlayback();
      return;
    }
    if (activeStation) {
      void handlePlayStation(activeStation);
    } else {
      setInnerPanel('stations');
    }
  };

  const handleStepStation = (delta: -1 | 1) => {
    const list =
      stationTab === 'favorites' && favoriteStations.length > 0
        ? favoriteStations
        : filteredStations.length > 0
          ? filteredStations
          : favoriteStations;
    if (list.length === 0) return;
    const currentId = playback.stationuuid || activeStation?.stationuuid;
    const idx = list.findIndex((s) => s.stationuuid === currentId);
    const nextIdx =
      idx < 0 ? 0 : (idx + delta + list.length) % list.length;
    void handlePlayStation(list[nextIdx]);
  };

  const handleVolumeChange = (nextVol: number) => {
    const clamped = Math.min(1, Math.max(0, nextVol));
    void setRadioVolumeLevel(clamped, clamped === 0);
  };

  const handleToggleMute = () => {
    void setRadioVolumeLevel(playback.volume || radioConfig.defaultVolume || 0.7, !playback.muted);
  };

  const statusText = useMemo(() => {
    if (playback.status === 'playing') return t.radio.statusPlaying;
    if (playback.status === 'loading') return t.radio.statusLoading;
    if (playback.status === 'paused') return t.radio.statusPaused;
    if (playback.status === 'unavailable') return t.radio.statusUnavailable;
    if (playback.status === 'error') {
      return playback.errorCode === 'mixed-content'
        ? t.radio.statusMixedContent
        : t.radio.statusError;
    }
    return t.radio.statusReady;
  }, [playback.errorCode, playback.status, t.radio]);

  const isPlaying = playback.status === 'playing';
  const isLoadingAudio = playback.status === 'loading';
  const displayStationName =
    activeStation?.name || playback.stationName || t.radio.selectStationHint;
  const displayGenre =
    getPrimaryGenreLabel(activeStation?.tags) || playback.genre || '';
  const displayLogoStation: RadioLogoStationInput = activeStation ?? {
    stationuuid: playback.stationuuid ?? '',
    name: displayStationName,
    favicon: playback.favicon || '',
    homepage: '',
  };
  const displayFlag = countryCodeToFlag(
    selectedCountryCode || activeStation?.countrycode || playback.countryCode
  );
  const formattedUpdatedDate = useMemo(() => {
    if (!catalog.updatedAt) return '—';
    try {
      return new Intl.DateTimeFormat(getIntlLocaleForLanguage(settings.language), {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(catalog.updatedAt));
    } catch {
      return new Date(catalog.updatedAt).toLocaleDateString();
    }
  }, [catalog.updatedAt, settings.language]);

  if (!isEnabled) {
    return null;
  }

  return (
    <div
      className="fixed z-30 select-none"
      style={{ bottom: '16px', right: `${rightOffsetPx}px` }}
    >
      {/* Compact Square Floating Player Window (~290x334px) */}
      {isOpen && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={t.radio.title}
          data-testid="nexus-radio-panel"
          style={{
            backgroundColor: 'var(--surface-modal)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
            boxShadow: 'var(--panel-shadow)',
            backdropFilter: 'blur(26px) saturate(185%)',
            WebkitBackdropFilter: 'blur(26px) saturate(185%)',
            right: 0,
            bottom: '54px',
            width: 'min(290px, calc(100vw - 32px))',
            height: 'min(334px, calc(100vh - 88px))',
            transition: settings.animationsEnabled
              ? 'opacity 160ms ease, transform 180ms cubic-bezier(0.16, 1, 0.3, 1)'
              : 'none',
          }}
          className="absolute rounded-2xl border flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div
            className="px-3 py-2 border-b flex items-center justify-between gap-2 shrink-0"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <RadioIcon
                className="w-4 h-4 shrink-0"
                style={{ color: 'var(--accent)' }}
              />
              <span className="text-xs font-semibold tracking-tight truncate">
                {t.radio.title}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="radio-settings-btn"
                aria-label={t.radio.settingsAria}
                aria-pressed={innerPanel === 'settings'}
                onClick={() =>
                  setInnerPanel((prev) =>
                    prev === 'settings' ? 'none' : 'settings'
                  )
                }
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  innerPanel === 'settings' ? 'macos-accent-bg' : 'macos-row-hover'
                }`}
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                data-testid="radio-close-btn"
                aria-label={t.radio.closeAria}
                onClick={() => {
                  setInnerPanel('none');
                  setIsOpen(false);
                }}
                className="p-1.5 rounded-lg macos-row-hover transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Content body hosting main player or active internal view (no overlay bleed-through) */}
          <div className="relative flex-1 min-h-0 flex flex-col p-3 gap-2">
            {innerPanel === 'none' && (
              <>
            {/* Compact Country Selector Pill */}
            <button
              type="button"
              data-testid="radio-country-trigger"
              onClick={() =>
                setInnerPanel((prev) =>
                  prev === 'countries' ? 'none' : 'countries'
                )
              }
              style={{
                backgroundColor: 'var(--surface-input)',
                borderColor: 'var(--border-subtle)',
              }}
              className="w-full h-8 px-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs font-medium macos-row-hover transition-colors cursor-pointer shrink-0"
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <span aria-hidden="true" className="text-sm leading-none shrink-0">
                  {displayFlag || '🌍'}
                </span>
                <span className="truncate">{activeCountryDisplayName}</span>
              </span>
              <ChevronDown className="w-3.5 h-3.5 opacity-70 shrink-0" />
            </button>

            {/* Center Logo + Station Meta */}
            <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center gap-1.5">
              <div className="relative">
                <StationLogo
                  station={displayLogoStation}
                  priority={isPlaying ? 'playing' : 'selected'}
                  strictOfflineMode={strictOffline}
                  lazy={false}
                  sizeClass="w-20 h-20 rounded-2xl"
                  iconClass="w-8 h-8"
                  paddingClass="p-1.5"
                  testId="radio-station-logo"
                />
                {activeStation && (
                  <button
                    type="button"
                    data-testid="radio-favorite-btn"
                    aria-label={
                      favoriteIds.has(activeStation.stationuuid)
                        ? t.radio.favoriteRemove
                        : t.radio.favoriteAdd
                    }
                    aria-pressed={favoriteIds.has(activeStation.stationuuid)}
                    onClick={() =>
                      toggleRadioFavorite(stationToFavorite(activeStation))
                    }
                    style={{
                      backgroundColor: 'var(--surface-modal)',
                      borderColor: 'var(--border-subtle)',
                    }}
                    className="absolute -right-2 -top-2 w-7 h-7 rounded-full border flex items-center justify-center shadow-sm macos-row-hover cursor-pointer"
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        favoriteIds.has(activeStation.stationuuid)
                          ? 'fill-rose-500 text-rose-500'
                          : 'opacity-70'
                      }`}
                    />
                  </button>
                )}
              </div>

              <div className="w-full px-1 space-y-0.5 min-w-0">
                <div
                  data-testid="radio-station-name"
                  title={displayStationName}
                  className="text-sm font-semibold leading-tight truncate"
                >
                  {displayStationName}
                </div>
                <div className="text-[11px] macos-text-secondary truncate">
                  {[displayGenre, activeCountryDisplayName]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
                <div
                  data-testid="radio-status-text"
                  className={`text-[10px] font-medium truncate ${
                    playback.status === 'error' ||
                    playback.status === 'unavailable'
                      ? 'text-rose-500 dark:text-rose-400'
                      : isPlaying
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'macos-text-muted'
                  }`}
                >
                  {isFavoriteUnavailable
                    ? t.radio.favoriteUnavailable
                    : statusText}
                </div>
              </div>
            </div>

            {/* Subtle API notice with retry when offline/unreachable */}
            {apiNotice !== 'none' && (
              <div
                data-testid="radio-api-notice"
                className="px-2 py-1 rounded-lg text-[10px] flex items-center justify-between gap-2 bg-amber-500/15 text-amber-700 dark:text-amber-300 shrink-0"
              >
                <span className="truncate">
                  {apiNotice === 'offline'
                    ? t.radio.offlineNotice
                    : t.radio.apiErrorCached}
                </span>
                {apiNotice === 'error' && (
                  <button
                    type="button"
                    onClick={() => {
                      void refreshCountries(true);
                      if (selectedCountryCode) {
                        void loadStationsForCountry(selectedCountryCode, true);
                      }
                    }}
                    className="font-semibold underline shrink-0 cursor-pointer"
                  >
                    {t.radio.apiErrorRetry}
                  </button>
                )}
              </div>
            )}

            {/* Compact Station Selector Pill */}
            <button
              type="button"
              data-testid="radio-station-trigger"
              onClick={() =>
                setInnerPanel((prev) =>
                  prev === 'stations' ? 'none' : 'stations'
                )
              }
              style={{
                backgroundColor: 'var(--surface-input)',
                borderColor: 'var(--border-subtle)',
              }}
              className="w-full h-8 px-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs font-medium macos-row-hover transition-colors cursor-pointer shrink-0"
            >
              <span className="truncate">
                {t.radio.chooseStation}
                {currentCountryStations.length > 0
                  ? ` (${currentCountryStations.length})`
                  : ''}
              </span>
              <ChevronDown className="w-3.5 h-3.5 opacity-70 shrink-0" />
            </button>

            {/* Transport Controls + Volume */}
            <div className="flex items-center justify-between gap-2 pt-0.5 shrink-0">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  data-testid="radio-prev-btn"
                  aria-label={t.radio.prevStation}
                  onClick={() => handleStepStation(-1)}
                  className="p-1.5 rounded-xl macos-row-hover cursor-pointer"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  data-testid="radio-play-btn"
                  aria-label={
                    isPlaying || isLoadingAudio ? t.radio.pause : t.radio.play
                  }
                  onClick={handleTogglePlayPause}
                  className="w-9 h-9 rounded-full macos-accent-bg flex items-center justify-center shadow-sm hover:brightness-110 active:scale-95 transition-all cursor-pointer"
                >
                  {isLoadingAudio ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  data-testid="radio-next-btn"
                  aria-label={t.radio.nextStation}
                  onClick={() => handleStepStation(1)}
                  className="p-1.5 rounded-xl macos-row-hover cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-1 min-w-0 justify-end">
                <button
                  type="button"
                  data-testid="radio-mute-btn"
                  aria-label={playback.muted ? t.radio.unmute : t.radio.mute}
                  onClick={handleToggleMute}
                  className="p-1 rounded-lg macos-row-hover cursor-pointer shrink-0"
                >
                  {playback.muted || playback.volume === 0 ? (
                    <VolumeX className="w-3.5 h-3.5 opacity-70" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5 opacity-80" />
                  )}
                </button>
                <input
                  type="range"
                  data-testid="radio-volume-slider"
                  aria-label={t.radio.volumeAria}
                  min={0}
                  max={1}
                  step={0.05}
                  value={playback.muted ? 0 : playback.volume}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  className="w-20 macos-accent-control cursor-pointer"
                />
              </div>
            </div>
              </>
            )}

            {/* Internal Scrollable View: Countries */}
            {innerPanel === 'countries' && (
              <div
                data-testid="radio-country-panel"
                className="flex-1 min-h-0 flex flex-col gap-2"
              >
                <div className="flex items-center gap-1.5 shrink-0">
                  <div
                    style={{
                      backgroundColor: 'var(--surface-input)',
                      borderColor: 'var(--border-subtle)',
                    }}
                    className="flex-1 flex items-center gap-1.5 px-2 h-8 rounded-xl border"
                  >
                    <Search className="w-3.5 h-3.5 opacity-60 shrink-0" />
                    <input
                      type="text"
                      data-testid="radio-country-search"
                      autoFocus
                      value={countrySearch}
                      onChange={(e) => setCountrySearch(e.target.value)}
                      placeholder={t.radio.searchCountryPlaceholder}
                      className="w-full bg-transparent text-xs outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    aria-label={t.radio.closeAria}
                    onClick={() => setInnerPanel('none')}
                    className="p-1.5 rounded-lg macos-row-hover cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto space-y-0.5 pr-0.5">
                  {loadingCountries && catalog.countries.length === 0 ? (
                    <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs macos-text-muted">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{t.radio.loadingCountries}</span>
                    </div>
                  ) : filteredCountries.length === 0 ? (
                    <div className="py-8 text-center text-xs macos-text-muted">
                      {t.radio.noCountries}
                    </div>
                  ) : (
                    filteredCountries.map((country) => {
                      const active = country.code === selectedCountryCode;
                      return (
                        <button
                          key={country.code}
                          type="button"
                          data-testid={`radio-country-option-${country.code}`}
                          onClick={() => handleSelectCountry(country.code)}
                          className={`w-full px-2.5 py-1.5 rounded-xl flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                            active ? 'macos-accent-bg font-semibold' : 'macos-row-hover'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="text-sm leading-none shrink-0">
                              {country.flag}
                            </span>
                            <span className="truncate">{country.displayName}</span>
                          </span>
                          <span className="text-[10px] opacity-70 tabular-nums shrink-0">
                            {country.stationCount}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* Internal Scrollable View: Stations & Favorites */}
            {innerPanel === 'stations' && (
              <div
                data-testid="radio-station-panel"
                className="flex-1 min-h-0 flex flex-col gap-1.5"
              >
                <div className="flex items-center gap-1.5 shrink-0">
                  <div
                    style={{
                      backgroundColor: 'var(--surface-input)',
                      borderColor: 'var(--border-subtle)',
                    }}
                    className="flex-1 flex items-center gap-1.5 px-2 h-8 rounded-xl border"
                  >
                    <Search className="w-3.5 h-3.5 opacity-60 shrink-0" />
                    <input
                      type="text"
                      data-testid="radio-station-search"
                      autoFocus
                      value={stationSearch}
                      onChange={(e) => {
                        setStationSearch(e.target.value);
                        setVisibleCount(RADIO_PAGE_SIZE);
                      }}
                      placeholder={t.radio.searchStationPlaceholder}
                      className="w-full bg-transparent text-xs outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    aria-label={t.radio.closeAria}
                    onClick={() => setInnerPanel('none')}
                    className="p-1.5 rounded-lg macos-row-hover cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Tabs + Sort */}
                <div className="flex items-center justify-between gap-1 shrink-0">
                  <div
                    ref={radioTabPill.containerRef}
                    className="sliding-pill-track macos-input-surface inline-flex items-center p-0.5 rounded-xl gap-0.5"
                  >
                    <span
                      aria-hidden="true"
                      data-testid="radio-tabs-sliding-pill"
                      data-pill-ready={radioTabPill.hasAnimated ? 'true' : 'false'}
                      style={radioTabPill.pillStyle}
                      className="sliding-pill-indicator rounded-lg"
                    />
                    <button
                      ref={radioTabPill.registerItem('stations')}
                      type="button"
                      data-testid="radio-tab-stations"
                      onClick={() => setStationTab('stations')}
                      className={`sliding-pill-tab px-2.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer ${
                        stationTab === 'stations'
                          ? radioTabPill.isIndicatorActive
                            ? 'sliding-pill-tab-active'
                            : 'macos-accent-bg'
                          : 'macos-row-hover macos-text-secondary'
                      }`}
                    >
                      {t.radio.stationsTab}
                    </button>
                    {radioConfig.showFavorites && (
                      <button
                        ref={radioTabPill.registerItem('favorites')}
                        type="button"
                        data-testid="radio-tab-favorites"
                        onClick={() => setStationTab('favorites')}
                        className={`sliding-pill-tab px-2.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer ${
                          stationTab === 'favorites'
                            ? radioTabPill.isIndicatorActive
                              ? 'sliding-pill-tab-active'
                              : 'macos-accent-bg'
                            : 'macos-row-hover macos-text-secondary'
                        }`}
                      >
                        {t.radio.favoritesTab} ({favoriteStations.length})
                      </button>
                    )}
                  </div>
                  {stationTab === 'stations' && (
                    <button
                      type="button"
                      data-testid="radio-sort-toggle"
                      onClick={() =>
                        setSortBy((prev) =>
                          prev === 'popularity' ? 'name' : 'popularity'
                        )
                      }
                      className="px-1.5 py-1 rounded-lg text-[10px] font-medium macos-row-hover macos-text-secondary cursor-pointer"
                    >
                      {sortBy === 'popularity'
                        ? t.radio.sortPopularity
                        : t.radio.sortName}
                    </button>
                  )}
                </div>

                {/* Compact horizontal genre pills */}
                {stationTab === 'stations' && topGenres.length > 0 && (
                  <div className="flex items-center gap-1 overflow-x-auto pb-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setGenreFilter('')}
                      className={`px-2 py-0.5 rounded-full text-[10px] whitespace-nowrap cursor-pointer shrink-0 ${
                        !genreFilter
                          ? 'macos-accent-bg'
                          : 'macos-row-hover macos-text-secondary'
                      }`}
                    >
                      {t.radio.allGenres}
                    </button>
                    {topGenres.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setGenreFilter((prev) => (prev === tag ? '' : tag))
                        }
                        className={`px-2 py-0.5 rounded-full text-[10px] whitespace-nowrap cursor-pointer shrink-0 ${
                          genreFilter === tag
                            ? 'macos-accent-bg'
                            : 'macos-row-hover macos-text-secondary'
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                )}

                {/* Station List */}
                <div className="flex-1 min-h-0 overflow-y-auto space-y-0.5 pr-0.5">
                  {stationTab === 'favorites' ? (
                    filteredFavorites.length === 0 ? (
                      <div className="py-8 text-center text-xs macos-text-muted">
                        {t.radio.noFavorites}
                      </div>
                    ) : (
                      filteredFavorites.map((station) => {
                        const isActive =
                          playback.stationuuid === station.stationuuid;
                        return (
                          <div
                            key={station.stationuuid}
                            className={`w-full px-2 py-1.5 rounded-xl flex items-center gap-2 text-xs transition-colors ${
                              isActive ? 'macos-accent-bg' : 'macos-row-hover'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                void handlePlayStation(station);
                                setInnerPanel('none');
                              }}
                              className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                            >
                              <StationLogo
                                station={station}
                                priority={isActive && isPlaying ? 'playing' : 'visible'}
                                strictOfflineMode={strictOffline}
                                lazy
                                sizeClass="w-7 h-7 rounded-lg"
                                iconClass="w-3.5 h-3.5"
                                paddingClass="p-0.5"
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-medium">
                                  {station.name}
                                </span>
                                <span className="block truncate text-[10px] opacity-70">
                                  {getLocalizedCountryName(
                                    station.countrycode,
                                    station.country,
                                    settings.language
                                  )}
                                </span>
                              </span>
                            </button>
                            <button
                              type="button"
                              aria-label={t.radio.favoriteRemove}
                              onClick={() =>
                                toggleRadioFavorite(stationToFavorite(station))
                              }
                              className="p-1 rounded-lg hover:bg-black/10 cursor-pointer shrink-0"
                            >
                              <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                            </button>
                          </div>
                        );
                      })
                    )
                  ) : loadingStations && currentCountryStations.length === 0 ? (
                    <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs macos-text-muted">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{t.radio.loadingStations}</span>
                    </div>
                  ) : paginatedStations.length === 0 ? (
                    <div className="py-8 text-center text-xs macos-text-muted">
                      {t.radio.noStations}
                    </div>
                  ) : (
                    <>
                      {paginatedStations.map((station) => {
                        const isActive =
                          playback.stationuuid === station.stationuuid;
                        const isFav = favoriteIds.has(station.stationuuid);
                        return (
                          <div
                            key={station.stationuuid}
                            className={`w-full px-2 py-1.5 rounded-xl flex items-center gap-2 text-xs transition-colors ${
                              isActive ? 'macos-accent-bg' : 'macos-row-hover'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                void handlePlayStation(station);
                                setInnerPanel('none');
                              }}
                              className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                            >
                              <StationLogo
                                station={station}
                                priority={isActive && isPlaying ? 'playing' : 'visible'}
                                strictOfflineMode={strictOffline}
                                lazy
                                sizeClass="w-7 h-7 rounded-lg"
                                iconClass="w-3.5 h-3.5"
                                paddingClass="p-0.5"
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-medium">
                                  {station.name}
                                </span>
                                <span className="block truncate text-[10px] opacity-70">
                                  {[
                                    getPrimaryGenreLabel(station.tags),
                                    station.codec && station.bitrate > 0
                                      ? `${station.codec} ${station.bitrate}k`
                                      : station.codec,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </span>
                              </span>
                            </button>
                            <button
                              type="button"
                              aria-label={
                                isFav
                                  ? t.radio.favoriteRemove
                                  : t.radio.favoriteAdd
                              }
                              onClick={() =>
                                toggleRadioFavorite(stationToFavorite(station))
                              }
                              className="p-1 rounded-lg hover:bg-black/10 cursor-pointer shrink-0"
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${
                                  isFav
                                    ? 'fill-rose-500 text-rose-500'
                                    : 'opacity-50'
                                }`}
                              />
                            </button>
                          </div>
                        );
                      })}
                      {filteredStations.length > visibleCount && (
                        <button
                          type="button"
                          onClick={() =>
                            setVisibleCount((prev) => prev + RADIO_PAGE_SIZE)
                          }
                          className="w-full py-1.5 rounded-xl text-[11px] font-medium macos-row-hover cursor-pointer"
                        >
                          {t.radio.loadMore}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {/* Internal Compact Settings View */}
            {innerPanel === 'settings' && (
              <div
                data-testid="radio-settings-panel"
                className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-y-auto text-xs pr-0.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{t.radio.settingsAria}</span>
                  <button
                    type="button"
                    aria-label={t.radio.closeAria}
                    onClick={() => setInnerPanel('none')}
                    className="p-1 rounded-lg macos-row-hover cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span>{t.radio.settingsDefaultVolume}</span>
                    <span className="font-mono tabular-nums">
                      {Math.round(radioConfig.defaultVolume * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={radioConfig.defaultVolume}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateRadioConfig({ defaultVolume: val });
                    }}
                    className="w-full macos-accent-control cursor-pointer"
                  />
                </div>

                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span>{t.radio.settingsAutoRefresh}</span>
                  <input
                    type="checkbox"
                    checked={radioConfig.autoRefresh}
                    onChange={(e) =>
                      updateRadioConfig({ autoRefresh: e.target.checked })
                    }
                    className="accent-[var(--accent)] cursor-pointer"
                  />
                </label>

                <div className="flex items-center justify-between gap-2">
                  <span>{t.radio.settingsRefreshInterval}</span>
                  <select
                    value={radioConfig.refreshIntervalHours}
                    onChange={(e) =>
                      updateRadioConfig({
                        refreshIntervalHours: Number(e.target.value),
                      })
                    }
                    style={{
                      backgroundColor: 'var(--surface-input)',
                      borderColor: 'var(--border-subtle)',
                    }}
                    className="px-2 py-1 rounded-lg border text-[11px] outline-none cursor-pointer"
                  >
                    {[24, 48, 72, 96, 168].map((h) => (
                      <option key={h} value={h}>
                        {formatText(t.radio.settingsHoursLabel, { hours: h })}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span>{t.radio.settingsRememberCountry}</span>
                  <input
                    type="checkbox"
                    checked={radioConfig.rememberLastCountry}
                    onChange={(e) =>
                      updateRadioConfig({
                        rememberLastCountry: e.target.checked,
                      })
                    }
                    className="accent-[var(--accent)] cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span>{t.radio.settingsShowFavorites}</span>
                  <input
                    type="checkbox"
                    checked={radioConfig.showFavorites}
                    onChange={(e) =>
                      updateRadioConfig({ showFavorites: e.target.checked })
                    }
                    className="accent-[var(--accent)] cursor-pointer"
                  />
                </label>

                <div className="pt-1 border-t space-y-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="text-[10px] macos-text-muted">
                    {formatText(t.radio.catalogUpdatedAt, {
                      date: formattedUpdatedDate,
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={loadingCountries || strictOffline}
                      onClick={() => {
                        void refreshCountries(true);
                        if (selectedCountryCode) {
                          void loadStationsForCountry(selectedCountryCode, true);
                        }
                      }}
                      className="flex-1 px-2.5 py-1.5 rounded-xl macos-input-surface macos-row-hover inline-flex items-center justify-center gap-1 text-[11px] font-medium cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-3 h-3 ${
                          loadingCountries || loadingStations
                            ? 'animate-spin'
                            : ''
                        }`}
                      />
                      <span>{t.radio.refreshCatalogBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        setInnerPanel('none');
                        updateRadioConfig({ enabled: false });
                      }}
                      className="px-2.5 py-1.5 rounded-xl text-[11px] font-medium text-rose-500 macos-row-hover cursor-pointer"
                    >
                      {t.radio.settingsDisableModule}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Compact RADIO Toggle Capsule directly left of DPI button */}
      <button
        ref={buttonRef}
        type="button"
        data-testid="radio-toggle-button"
        data-radio-open={isOpen ? 'true' : 'false'}
        data-radio-playing={isPlaying ? 'true' : 'false'}
        data-capsule-active={isOpen || isPlaying ? 'true' : 'false'}
        aria-expanded={isOpen}
        aria-label={t.radio.buttonAria}
        onClick={() => {
          setIsOpen((prev) => !prev);
          setInnerPanel('none');
        }}
        className="glass-noise-capsule h-11 px-4 rounded-full inline-flex items-center gap-2 text-xs font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-[var(--accent)] cursor-pointer whitespace-nowrap"
      >
        {isPlaying && (
          <span
            aria-hidden="true"
            className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 shadow-[0_0_8px_rgba(16,185,129,0.7)]"
          />
        )}
        <RadioIcon
          className="w-3.5 h-3.5 shrink-0"
          style={{ color: isOpen || isPlaying ? 'var(--accent)' : undefined }}
        />
        <span>{t.radio.buttonLabel}</span>
      </button>
    </div>
  );
};

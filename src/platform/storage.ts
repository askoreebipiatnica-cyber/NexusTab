import {
  AppSettings,
  BookmarkTile,
  CurrencyWidgetConfig,
  CustomWallpaperFit,
  DpiProxyProtocol,
  EncryptedWorkspacePayload,
  FolderTile,
  IconBackdropMode,
  MessengerBgMode,
  MessengerBuiltInIconId,
  MessengerDockConfig,
  MessengerDockItem,
  MessengerDockSize,
  MessengerIconMode,
  MessengerPresetKey,
  MessengerSymbolColorMode,
  NexusAppState,
  NoteItem,
  RadioConfig,
  RadioFavoriteStation,
  SavedWeatherLocation,
  SearchEngineId,
  SpeedDialItem,
  ThemeTextureIntensity,
  TileSize,
  VideoLoaderConfig,
  WallpaperType,
  WeatherDisplayMode,
  WeatherFloatingPosition,
  WeatherWidgetConfig,
  WidgetId,
  Workspace,
} from '../state/types';
import {
  ACCENT_PRESET_IDS,
  AccentPresetId,
  DESKTOP_TEXT_COLOR_MODES,
  DesktopTextColorMode,
  normalizeThemeId,
  resolveConcreteTheme,
} from '../themes/themes';
import { resolveBootBackgroundInfo } from '../themes/applyTheme';
import { FloatingElementId } from '../state/layoutCollision';
import {
  createDefaultAppState,
  createDefaultRadioConfig,
  createDefaultVideoLoaderConfig,
} from '../state/defaultState';
import {
  ensureTrashWorkspace,
  sanitizeHttpUrl,
  TRASH_WORKSPACE_ID,
} from '../state/domain';
import { isSafeRasterDataUrl } from './imageUtils';
import { normalizeDpiProtocol, sanitizeDpiPort } from './proxyAdapter';
import { normalizeLanguageCode } from '../i18n';
import { isValidEncryptedPayload } from '../utils/workspaceCrypto';
import { sanitizeRadioUrl } from '../utils/radioUrl';
import { sanitizeDownloadSubfolder } from '../utils/videoLoaderParser';

export const STORAGE_KEY = 'nexus_tab_state_v1';
export const FAST_CACHE_KEY = 'nexus_tab_fast_cache';
export const HAS_INITIALIZED_KEY = 'nexus_tab_has_initialized';
export const BOOT_BG_KEY = 'nexus_tab_boot_bg';
export const BOOT_BG_CSS_KEY = 'nexus_tab_boot_bg_css';
export const BOOT_CONTRAST_KEY = 'nexus_tab_boot_contrast';

const FORBIDDEN_PROTO_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

interface ChromeStorageArea {
  get: (keys: string[], callback: (result: Record<string, unknown>) => void) => void;
  set: (items: Record<string, unknown>, callback?: () => void) => void;
}

function getChromeLocalStorage(): ChromeStorageArea | null {
  const g = globalThis as unknown as {
    chrome?: {
      storage?: {
        local?: ChromeStorageArea;
      };
    };
  };
  if (g.chrome && g.chrome.storage && g.chrome.storage.local) {
    return g.chrome.storage.local;
  }
  return null;
}

function hasChromeRuntimeLastError(): boolean {
  const g = globalThis as unknown as {
    chrome?: {
      runtime?: {
        lastError?: { message?: string };
      };
    };
  };
  return Boolean(g.chrome?.runtime?.lastError);
}

export function isChromeExtensionEnv(): boolean {
  return getChromeLocalStorage() !== null;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === null || proto === Object.prototype;
}

/**
 * Strip `__proto__`, `constructor`, and `prototype` keys during `JSON.parse`
 * to prevent prototype pollution from untrusted JSON backup files.
 */
export function safeJsonParse(jsonString: string): unknown {
  return JSON.parse(jsonString, (key, value) => {
    if (FORBIDDEN_PROTO_KEYS.has(key)) {
      return undefined;
    }
    return value;
  });
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

function sanitizeBookmarkTile(
  raw: unknown,
  idx: number
): BookmarkTile | null {
  if (!isPlainRecord(raw)) return null;
  if (raw.type !== 'bookmark') return null;

  const rawUrl = typeof raw.url === 'string' ? raw.url : '';
  const safeUrl = sanitizeHttpUrl(rawUrl);
  if (!safeUrl) return null;

  const id =
    typeof raw.id === 'string' && raw.id.trim().length > 0
      ? raw.id.trim().slice(0, 80)
      : `bm-sanitized-${idx}`;
  const title =
    typeof raw.title === 'string' && raw.title.trim().length > 0
      ? raw.title.trim().slice(0, 120)
      : safeUrl;

  const customIcon = isSafeRasterDataUrl(raw.customIcon)
    ? raw.customIcon
    : undefined;
  const brandColor =
    typeof raw.brandColor === 'string' &&
    /^#[0-9a-fA-F]{3,8}$/.test(raw.brandColor.trim())
      ? raw.brandColor.trim()
      : undefined;

  return {
    id,
    type: 'bookmark',
    title,
    url: safeUrl,
    customIcon,
    iconMode: customIcon ? 'custom' : 'auto',
    brandColor,
  };
}

function sanitizeSpeedDialItems(rawItems: unknown): SpeedDialItem[] {
  if (!Array.isArray(rawItems)) return [];
  const result: SpeedDialItem[] = [];

  rawItems.forEach((raw, idx) => {
    if (!isPlainRecord(raw)) return;
    if (raw.type === 'bookmark') {
      const bm = sanitizeBookmarkTile(raw, idx);
      if (bm) result.push(bm);
    } else if (raw.type === 'folder') {
      const childrenRaw = Array.isArray(raw.children) ? raw.children : [];
      const children: BookmarkTile[] = [];
      childrenRaw.forEach((child, cIdx) => {
        const bm = sanitizeBookmarkTile(child, cIdx);
        if (bm) children.push(bm);
      });
      if (children.length > 0) {
        const folder: FolderTile = {
          id:
            typeof raw.id === 'string' && raw.id.trim().length > 0
              ? raw.id.trim().slice(0, 80)
              : `folder-sanitized-${idx}`,
          type: 'folder',
          title:
            typeof raw.title === 'string' && raw.title.trim().length > 0
              ? raw.title.trim().slice(0, 80)
              : 'Папка',
          children,
        };
        result.push(folder);
      }
    }
  });

  return result;
}

function sanitizePosition(raw: unknown): WeatherFloatingPosition | null {
  if (!isPlainRecord(raw)) return null;
  if (
    typeof raw.xPct === 'number' &&
    Number.isFinite(raw.xPct) &&
    typeof raw.yPct === 'number' &&
    Number.isFinite(raw.yPct)
  ) {
    const anchorX =
      raw.anchorX === 'left' || raw.anchorX === 'right' ? raw.anchorX : undefined;
    const anchorY =
      raw.anchorY === 'top' || raw.anchorY === 'bottom' ? raw.anchorY : undefined;
    const offsetX =
      typeof raw.offsetX === 'number' && Number.isFinite(raw.offsetX)
        ? clampNum(raw.offsetX, 0, 10000, 16)
        : undefined;
    const offsetY =
      typeof raw.offsetY === 'number' && Number.isFinite(raw.offsetY)
        ? clampNum(raw.offsetY, 0, 10000, 16)
        : undefined;
    return {
      xPct: clampNum(raw.xPct, 0, 98, 2),
      yPct: clampNum(raw.yPct, 0, 98, 8),
      ...(typeof raw.isManualPosition === 'boolean'
        ? { isManualPosition: raw.isManualPosition }
        : {}),
      ...(anchorX && offsetX !== undefined ? { anchorX, offsetX } : {}),
      ...(anchorY && offsetY !== undefined ? { anchorY, offsetY } : {}),
    };
  }
  return null;
}

/**
 * Deeply validate and sanitize an untrusted object into a safe `NexusAppState`.
 * Returns `null` if the root object is not a valid record or has no valid workspaces array.
 */
export function sanitizeAppStateObject(
  raw: unknown,
  defaults: NexusAppState = createDefaultAppState()
): NexusAppState | null {
  if (!isPlainRecord(raw)) return null;
  if (!Array.isArray(raw.workspaces)) return null;

  const rawSchemaVersion =
    typeof raw.version === 'number' && Number.isFinite(raw.version)
      ? raw.version
      : 1;

  // 1. Sanitize Workspaces
  const workspaces: Workspace[] = [];
  raw.workspaces.forEach((wsRaw, wsIdx) => {
    if (!isPlainRecord(wsRaw)) return;
    const id =
      typeof wsRaw.id === 'string' && wsRaw.id.trim().length > 0
        ? wsRaw.id.trim().slice(0, 64)
        : `ws-${wsIdx + 1}`;
    const name =
      typeof wsRaw.name === 'string' && wsRaw.name.trim().length > 0
        ? wsRaw.name.trim().slice(0, 48)
        : `Пространство ${wsIdx + 1}`;
    const icon =
      typeof wsRaw.icon === 'string' && wsRaw.icon.trim().length > 0
        ? wsRaw.icon.trim().slice(0, 32)
        : 'folder';
    const hasEncryptedPayload =
      id !== TRASH_WORKSPACE_ID &&
      wsRaw.isProtected === true &&
      isValidEncryptedPayload(wsRaw.encryptedPayload);

    if (hasEncryptedPayload) {
      const rawPayload = wsRaw.encryptedPayload as EncryptedWorkspacePayload;
      workspaces.push({
        id,
        name,
        icon,
        items: [],
        isProtected: true,
        encryptedPayload: {
          salt: rawPayload.salt.trim(),
          iv: rawPayload.iv.trim(),
          ciphertext: rawPayload.ciphertext.trim(),
        },
      });
    } else {
      const items = sanitizeSpeedDialItems(wsRaw.items);
      workspaces.push({ id, name, icon, items });
    }
  });

  if (workspaces.length === 0) {
    return null;
  }

  const activeWorkspaceId =
    typeof raw.activeWorkspaceId === 'string' &&
    workspaces.some((w) => w.id === raw.activeWorkspaceId)
      ? raw.activeWorkspaceId
      : workspaces[0].id;

  // 2. Sanitize Settings
  const sRaw = isPlainRecord(raw.settings) ? raw.settings : {};
  const defS = defaults.settings;

  const validWpTypes: ReadonlyArray<WallpaperType> = ['gradient', 'solid', 'custom'];
  const validWpFits: ReadonlyArray<CustomWallpaperFit> = [
    'contain-blur',
    'contain',
    'cover',
  ];
  const validTileSizes: ReadonlyArray<TileSize> = ['small', 'medium', 'large'];
  const validIconBackdropModes: ReadonlyArray<IconBackdropMode> = [
    'borderless',
    'glass',
  ];
  const validEngines: ReadonlyArray<SearchEngineId> = [
    'google',
    'yandex',
    'duckduckgo',
    'bing',
    'perplexity',
  ];

  const customWallpaperDataUrl = isSafeRasterDataUrl(sRaw.customWallpaperDataUrl)
    ? sRaw.customWallpaperDataUrl
    : undefined;

  const requestedWpType = validWpTypes.includes(sRaw.wallpaperType as WallpaperType)
    ? (sRaw.wallpaperType as WallpaperType)
    : defS.wallpaperType;

  const settings: AppSettings = {
    theme: normalizeThemeId(sRaw.theme, defS.theme),
    accentColor: ACCENT_PRESET_IDS.includes(sRaw.accentColor as AccentPresetId)
      ? (sRaw.accentColor as AccentPresetId)
      : defS.accentColor,
    customAccentColor:
      typeof sRaw.customAccentColor === 'string' &&
      /^#[0-9a-fA-F]{3,8}$/.test(sRaw.customAccentColor.trim())
        ? sRaw.customAccentColor.trim()
        : defS.customAccentColor,
    syncWallpaperWithTheme:
      typeof sRaw.syncWallpaperWithTheme === 'boolean'
        ? sRaw.syncWallpaperWithTheme
        : defS.syncWallpaperWithTheme,
    themeTextureIntensity: (['off', 'soft', 'vivid'] as ReadonlyArray<ThemeTextureIntensity>).includes(
      sRaw.themeTextureIntensity as ThemeTextureIntensity
    )
      ? (sRaw.themeTextureIntensity as ThemeTextureIntensity)
      : defS.themeTextureIntensity,
    desktopTextColorMode: DESKTOP_TEXT_COLOR_MODES.includes(
      sRaw.desktopTextColorMode as DesktopTextColorMode
    )
      ? (sRaw.desktopTextColorMode as DesktopTextColorMode)
      : defS.desktopTextColorMode,
    wallpaperType:
      requestedWpType === 'custom' && !customWallpaperDataUrl
        ? 'gradient'
        : requestedWpType,
    wallpaperId:
      typeof sRaw.wallpaperId === 'string' && sRaw.wallpaperId.trim()
        ? sRaw.wallpaperId.trim().slice(0, 64)
        : defS.wallpaperId,
    solidColor:
      typeof sRaw.solidColor === 'string' &&
      /^#[0-9a-fA-F]{3,8}$/.test(sRaw.solidColor.trim())
        ? sRaw.solidColor.trim()
        : defS.solidColor,
    customWallpaperDataUrl,
    wallpaperFit: validWpFits.includes(sRaw.wallpaperFit as CustomWallpaperFit)
      ? (sRaw.wallpaperFit as CustomWallpaperFit)
      : defS.wallpaperFit,
    wallpaperPositionX: Math.round(
      clampNum(sRaw.wallpaperPositionX, 0, 100, defS.wallpaperPositionX)
    ),
    wallpaperPositionY: Math.round(
      clampNum(sRaw.wallpaperPositionY, 0, 100, defS.wallpaperPositionY)
    ),
    wallpaperBlur: clampNum(sRaw.wallpaperBlur, 0, 24, defS.wallpaperBlur),
    wallpaperDim: clampNum(sRaw.wallpaperDim, 0, 70, defS.wallpaperDim),
    tileSize: validTileSizes.includes(sRaw.tileSize as TileSize)
      ? (sRaw.tileSize as TileSize)
      : defS.tileSize,
    iconBackdropMode: validIconBackdropModes.includes(
      sRaw.iconBackdropMode as IconBackdropMode
    )
      ? (sRaw.iconBackdropMode as IconBackdropMode)
      : defS.iconBackdropMode,
    columns: Math.round(clampNum(sRaw.columns, 4, 8, defS.columns)),
    gridGap: Math.round(clampNum(sRaw.gridGap, 16, 40, defS.gridGap)),
    panelOpacity: clampNum(sRaw.panelOpacity, 0.5, 0.95, defS.panelOpacity),
    animationsEnabled:
      typeof sRaw.animationsEnabled === 'boolean'
        ? sRaw.animationsEnabled
        : defS.animationsEnabled,
    showLogo:
      typeof sRaw.showLogo === 'boolean' ? sRaw.showLogo : defS.showLogo ?? true,
    showClock:
      typeof sRaw.showClock === 'boolean'
        ? sRaw.showClock
        : defS.showClock ?? true,
    showTileDomain:
      typeof sRaw.showTileDomain === 'boolean'
        ? sRaw.showTileDomain
        : defS.showTileDomain ?? true,
    showSearchBar:
      typeof sRaw.showSearchBar === 'boolean'
        ? sRaw.showSearchBar
        : defS.showSearchBar,
    defaultSearchEngine: validEngines.includes(
      sRaw.defaultSearchEngine as SearchEngineId
    )
      ? (sRaw.defaultSearchEngine as SearchEngineId)
      : defS.defaultSearchEngine,
    openInNewTab:
      rawSchemaVersion < 3
        ? true
        : typeof sRaw.openInNewTab === 'boolean'
          ? sRaw.openInNewTab
          : defS.openInNewTab,
    switchToExistingTabForMessengers:
      typeof sRaw.switchToExistingTabForMessengers === 'boolean'
        ? sRaw.switchToExistingTabForMessengers
        : defS.switchToExistingTabForMessengers,
    switchToExistingTabForBookmarks:
      typeof sRaw.switchToExistingTabForBookmarks === 'boolean'
        ? sRaw.switchToExistingTabForBookmarks
        : defS.switchToExistingTabForBookmarks,
    autoFocusSearch:
      typeof sRaw.autoFocusSearch === 'boolean'
        ? sRaw.autoFocusSearch
        : defS.autoFocusSearch,
    showTabManagerButton:
      typeof sRaw.showTabManagerButton === 'boolean'
        ? sRaw.showTabManagerButton
        : defS.showTabManagerButton,
    refreshIntervalMinutes: [5, 15, 30, 60].includes(
      Number(sRaw.refreshIntervalMinutes)
    )
      ? Number(sRaw.refreshIntervalMinutes)
      : defS.refreshIntervalMinutes,
    strictOfflineMode:
      typeof sRaw.strictOfflineMode === 'boolean'
        ? sRaw.strictOfflineMode
        : defS.strictOfflineMode,
    showDpiButton:
      typeof sRaw.showDpiButton === 'boolean'
        ? sRaw.showDpiButton
        : defS.showDpiButton,
    dpiProxyProtocol: normalizeDpiProtocol(
      sRaw.dpiProxyProtocol as DpiProxyProtocol,
      defS.dpiProxyProtocol
    ),
    dpiProxyPort: sanitizeDpiPort(sRaw.dpiProxyPort, defS.dpiProxyPort),
    openOnStartup:
      typeof sRaw.openOnStartup === 'boolean'
        ? sRaw.openOnStartup
        : defS.openOnStartup,
    rememberOpenTabs:
      typeof sRaw.rememberOpenTabs === 'boolean'
        ? sRaw.rememberOpenTabs
        : defS.rememberOpenTabs,
    language: normalizeLanguageCode(sRaw.language, defS.language),
  };

  // 3. Sanitize Widgets
  const wRaw = isPlainRecord(raw.widgets) ? raw.widgets : {};
  const enRaw = isPlainRecord(wRaw.enabled) ? wRaw.enabled : {};
  const defW = defaults.widgets;

  const enabled: Record<WidgetId, boolean> = {
    weather:
      typeof enRaw.weather === 'boolean' ? enRaw.weather : defW.enabled.weather,
    calculator:
      typeof enRaw.calculator === 'boolean'
        ? enRaw.calculator
        : defW.enabled.calculator,
    notes: typeof enRaw.notes === 'boolean' ? enRaw.notes : defW.enabled.notes,
    currency:
      typeof enRaw.currency === 'boolean' ? enRaw.currency : defW.enabled.currency,
  };

  const weatherRaw = isPlainRecord(wRaw.weather) ? wRaw.weather : {};
  const savedLocsRaw = Array.isArray(weatherRaw.savedLocations)
    ? weatherRaw.savedLocations
    : [];
  const savedLocations: SavedWeatherLocation[] = [];
  savedLocsRaw.forEach((loc, idx) => {
    if (!isPlainRecord(loc)) return;
    if (
      typeof loc.city === 'string' &&
      loc.city.trim() &&
      typeof loc.latitude === 'number' &&
      Number.isFinite(loc.latitude) &&
      typeof loc.longitude === 'number' &&
      Number.isFinite(loc.longitude)
    ) {
      savedLocations.push({
        id:
          typeof loc.id === 'string' && loc.id.trim()
            ? loc.id.trim().slice(0, 64)
            : `loc-${idx}`,
        city: loc.city.trim().slice(0, 80),
        admin1:
          typeof loc.admin1 === 'string' ? loc.admin1.trim().slice(0, 80) : undefined,
        country:
          typeof loc.country === 'string' ? loc.country.trim().slice(0, 80) : '',
        countryCode:
          typeof loc.countryCode === 'string'
            ? loc.countryCode.trim().slice(0, 4).toUpperCase()
            : undefined,
        latitude: clampNum(loc.latitude, -90, 90, 55.7558),
        longitude: clampNum(loc.longitude, -180, 180, 37.6173),
      });
    }
  });

  const displayMode: WeatherDisplayMode =
    weatherRaw.displayMode === 'mini' || weatherRaw.displayMode === 'full'
      ? weatherRaw.displayMode
      : defW.weather.displayMode;

  const weather: WeatherWidgetConfig = {
    city:
      typeof weatherRaw.city === 'string' && weatherRaw.city.trim()
        ? weatherRaw.city.trim().slice(0, 80)
        : defW.weather.city,
    country:
      typeof weatherRaw.country === 'string'
        ? weatherRaw.country.trim().slice(0, 80)
        : defW.weather.country,
    countryCode:
      typeof weatherRaw.countryCode === 'string'
        ? weatherRaw.countryCode.trim().slice(0, 4).toUpperCase()
        : defW.weather.countryCode,
    admin1:
      typeof weatherRaw.admin1 === 'string'
        ? weatherRaw.admin1.trim().slice(0, 80)
        : defW.weather.admin1,
    latitude: clampNum(weatherRaw.latitude, -90, 90, defW.weather.latitude),
    longitude: clampNum(weatherRaw.longitude, -180, 180, defW.weather.longitude),
    unit: weatherRaw.unit === 'F' || weatherRaw.unit === 'C' ? weatherRaw.unit : 'C',
    useGeolocation: Boolean(weatherRaw.useGeolocation),
    savedLocations:
      savedLocations.length > 0 ? savedLocations : defW.weather.savedLocations,
    displayMode,
    position: sanitizePosition(weatherRaw.position),
  };

  const notesRaw = Array.isArray(wRaw.notes) ? wRaw.notes : defW.notes;
  const notes: NoteItem[] = [];
  notesRaw.slice(0, 100).forEach((n, idx) => {
    if (!isPlainRecord(n)) return;
    if (typeof n.content === 'string') {
      notes.push({
        id:
          typeof n.id === 'string' && n.id.trim()
            ? n.id.trim().slice(0, 64)
            : `note-${idx}`,
        title:
          typeof n.title === 'string' && n.title.trim()
            ? n.title.trim().slice(0, 80)
            : 'Заметка',
        content: n.content.slice(0, 20000),
        updatedAt:
          typeof n.updatedAt === 'number' && Number.isFinite(n.updatedAt)
            ? n.updatedAt
            : Date.now(),
      });
    }
  });

  const calcHistoryRaw = Array.isArray(wRaw.calculatorHistory)
    ? wRaw.calculatorHistory
    : [];
  const calculatorHistory = calcHistoryRaw
    .filter((entry): entry is string => typeof entry === 'string')
    .slice(0, 20)
    .map((s) => s.slice(0, 120));

  const currRaw = isPlainRecord(wRaw.currency) ? wRaw.currency : {};
  const validBases: ReadonlyArray<'USD' | 'EUR' | 'RUB' | 'CNY'> = [
    'USD',
    'EUR',
    'RUB',
    'CNY',
  ];
  const currency: CurrencyWidgetConfig = {
    baseCurrency: validBases.includes(
      currRaw.baseCurrency as 'USD' | 'EUR' | 'RUB' | 'CNY'
    )
      ? (currRaw.baseCurrency as 'USD' | 'EUR' | 'RUB' | 'CNY')
      : defW.currency.baseCurrency,
    trackedSymbols: defW.currency.trackedSymbols,
    defaultAmount: clampNum(
      currRaw.defaultAmount,
      0,
      1000000000,
      defW.currency.defaultAmount
    ),
  };

  const posRaw = isPlainRecord(wRaw.positions) ? wRaw.positions : {};
  const floatingIds: ReadonlyArray<FloatingElementId> = [
    'search',
    'weather',
    'calculator',
    'notes',
    'currency',
  ];
  const positions: Partial<Record<FloatingElementId, WeatherFloatingPosition | null>> =
    {};
  for (const fid of floatingIds) {
    if (fid in posRaw) {
      const candidatePos = sanitizePosition(posRaw[fid]);
      if (fid === 'search') {
        // Layout schema v2 migration: discard legacy pre-v2 or non-manual search positions
        // so the widened SearchBar immediately snaps to strict horizontal center.
        positions.search =
          rawSchemaVersion >= 2 && candidatePos?.isManualPosition === true
            ? candidatePos
            : null;
      } else {
        positions[fid] = candidatePos;
      }
    }
  }

  // 4. Sanitize Messenger Dock
  const dockRaw = isPlainRecord(raw.messengerDock) ? raw.messengerDock : {};
  const defDock = defaults.messengerDock;

  const validDockSizes: ReadonlyArray<MessengerDockSize> = [
    'compact',
    'normal',
    'large',
  ];
  const validIconModes: ReadonlyArray<MessengerIconMode> = [
    'svg',
    'custom',
    'favicon',
  ];
  const validBuiltInIcons: ReadonlyArray<MessengerBuiltInIconId> = [
    'whatsapp',
    'wechat',
    'telegram',
    'max',
    'chat',
    'phone',
    'mail',
    'community',
    'globe',
  ];
  const validBgModes: ReadonlyArray<MessengerBgMode> = ['solid', 'glass'];
  const validSymbolModes: ReadonlyArray<MessengerSymbolColorMode> = [
    'white',
    'dark',
    'accent',
    'custom',
  ];
  const validPresetKeys: ReadonlyArray<MessengerPresetKey> = [
    'whatsapp',
    'wechat',
    'telegram',
    'max',
  ];

  const dockItems: MessengerDockItem[] = [];
  if (Array.isArray(dockRaw.items)) {
    dockRaw.items.slice(0, 16).forEach((itemRaw, idx) => {
      if (!isPlainRecord(itemRaw)) return;
      const rawUrl = typeof itemRaw.url === 'string' ? itemRaw.url : '';
      const safeUrl = sanitizeHttpUrl(rawUrl);
      if (!safeUrl) return;

      const customIconDataUrl = isSafeRasterDataUrl(itemRaw.customIconDataUrl)
        ? itemRaw.customIconDataUrl
        : undefined;

      const requestedIconMode = validIconModes.includes(
        itemRaw.iconMode as MessengerIconMode
      )
        ? (itemRaw.iconMode as MessengerIconMode)
        : 'svg';

      const iconMode: MessengerIconMode =
        requestedIconMode === 'custom' && !customIconDataUrl
          ? 'svg'
          : requestedIconMode;

      const svgIconId: MessengerBuiltInIconId = validBuiltInIcons.includes(
        itemRaw.svgIconId as MessengerBuiltInIconId
      )
        ? (itemRaw.svgIconId as MessengerBuiltInIconId)
        : 'chat';

      const bgMode: MessengerBgMode = validBgModes.includes(
        itemRaw.bgMode as MessengerBgMode
      )
        ? (itemRaw.bgMode as MessengerBgMode)
        : 'solid';

      const bgColor =
        typeof itemRaw.bgColor === 'string' &&
        /^#[0-9a-fA-F]{3,8}$/.test(itemRaw.bgColor.trim())
          ? itemRaw.bgColor.trim()
          : '#2AABEE';

      const symbolColorMode: MessengerSymbolColorMode = validSymbolModes.includes(
        itemRaw.symbolColorMode as MessengerSymbolColorMode
      )
        ? (itemRaw.symbolColorMode as MessengerSymbolColorMode)
        : 'white';

      const symbolColor =
        typeof itemRaw.symbolColor === 'string' &&
        /^#[0-9a-fA-F]{3,8}$/.test(itemRaw.symbolColor.trim())
          ? itemRaw.symbolColor.trim()
          : '#FFFFFF';

      const presetKey = validPresetKeys.includes(
        itemRaw.presetKey as MessengerPresetKey
      )
        ? (itemRaw.presetKey as MessengerPresetKey)
        : undefined;

      dockItems.push({
        id:
          typeof itemRaw.id === 'string' && itemRaw.id.trim().length > 0
            ? itemRaw.id.trim().slice(0, 64)
            : `msg-${idx + 1}`,
        title:
          typeof itemRaw.title === 'string' && itemRaw.title.trim().length > 0
            ? itemRaw.title.trim().slice(0, 48)
            : 'Messenger',
        url: safeUrl,
        enabled:
          typeof itemRaw.enabled === 'boolean' ? itemRaw.enabled : true,
        iconMode,
        svgIconId,
        customIconDataUrl,
        bgMode,
        bgColor,
        symbolColorMode,
        symbolColor,
        isPreset: Boolean(itemRaw.isPreset),
        presetKey,
      });
    });
  }

  const messengerDock: MessengerDockConfig = {
    showDock:
      typeof dockRaw.showDock === 'boolean'
        ? dockRaw.showDock
        : defDock.showDock,
    dockSize: validDockSizes.includes(dockRaw.dockSize as MessengerDockSize)
      ? (dockRaw.dockSize as MessengerDockSize)
      : defDock.dockSize,
    items: dockItems.length > 0 ? dockItems : defDock.items,
  };

  const updatedAt =
    typeof raw.updatedAt === 'number' &&
    Number.isFinite(raw.updatedAt) &&
    raw.updatedAt >= 0
      ? raw.updatedAt
      : defaults.updatedAt ?? 0;

  const radioRaw = isPlainRecord(raw.radio) ? raw.radio : {};
  const defRadio: RadioConfig = defaults.radio ?? createDefaultRadioConfig();
  const safeRadioHttp = (v: unknown): string => sanitizeRadioUrl(v);
  const validRefreshHours = [24, 48, 72, 96, 168];
  const rawRefreshHours = Number(radioRaw.refreshIntervalHours);
  const radioFavorites: RadioFavoriteStation[] = [];
  if (Array.isArray(radioRaw.favorites)) {
    const seenFavs = new Set<string>();
    for (const item of radioRaw.favorites) {
      if (!isPlainRecord(item)) continue;
      const uuid =
        typeof item.stationuuid === 'string'
          ? item.stationuuid.trim().slice(0, 80)
          : '';
      if (!uuid || seenFavs.has(uuid)) continue;
      const url = safeRadioHttp(item.url);
      const urlResolved = safeRadioHttp(item.url_resolved);
      if (!url && !urlResolved) continue;
      seenFavs.add(uuid);
      radioFavorites.push({
        stationuuid: uuid,
        name:
          typeof item.name === 'string' && item.name.trim()
            ? item.name.trim().slice(0, 120)
            : 'Radio',
        countrycode:
          typeof item.countrycode === 'string'
            ? item.countrycode.trim().toUpperCase().slice(0, 2)
            : '',
        country:
          typeof item.country === 'string' ? item.country.trim().slice(0, 80) : '',
        tags: typeof item.tags === 'string' ? item.tags.trim().slice(0, 160) : '',
        favicon: safeRadioHttp(item.favicon),
        url: url || urlResolved,
        url_resolved: urlResolved || url,
        homepage: safeRadioHttp(item.homepage),
        codec:
          typeof item.codec === 'string'
            ? item.codec.trim().toUpperCase().slice(0, 16)
            : '',
        bitrate:
          typeof item.bitrate === 'number' && Number.isFinite(item.bitrate)
            ? Math.max(0, Math.round(item.bitrate))
            : 0,
        addedAt:
          typeof item.addedAt === 'number' && Number.isFinite(item.addedAt)
            ? item.addedAt
            : Date.now(),
      });
      if (radioFavorites.length >= 120) break;
    }
  }
  const radio: RadioConfig = {
    enabled:
      typeof radioRaw.enabled === 'boolean' ? radioRaw.enabled : defRadio.enabled,
    defaultVolume: clampNum(
      radioRaw.defaultVolume,
      0,
      1,
      defRadio.defaultVolume
    ),
    autoRefresh:
      typeof radioRaw.autoRefresh === 'boolean'
        ? radioRaw.autoRefresh
        : defRadio.autoRefresh,
    refreshIntervalHours: validRefreshHours.includes(rawRefreshHours)
      ? rawRefreshHours
      : defRadio.refreshIntervalHours,
    rememberLastCountry:
      typeof radioRaw.rememberLastCountry === 'boolean'
        ? radioRaw.rememberLastCountry
        : defRadio.rememberLastCountry,
    showFavorites:
      typeof radioRaw.showFavorites === 'boolean'
        ? radioRaw.showFavorites
        : defRadio.showFavorites,
    lastCountryCode:
      typeof radioRaw.lastCountryCode === 'string' &&
      /^[A-Za-z]{2}$/.test(radioRaw.lastCountryCode.trim())
        ? radioRaw.lastCountryCode.trim().toUpperCase()
        : defRadio.lastCountryCode,
    lastStationUuid:
      typeof radioRaw.lastStationUuid === 'string' &&
      radioRaw.lastStationUuid.trim().length > 0
        ? radioRaw.lastStationUuid.trim().slice(0, 80)
        : null,
    favorites: radioFavorites,
  };

  const vlRaw = isPlainRecord(raw.videoLoader) ? raw.videoLoader : {};
  const defVl: VideoLoaderConfig =
    defaults.videoLoader ?? createDefaultVideoLoaderConfig();
  let vlPos: { x: number; y: number } | null = null;
  if (
    isPlainRecord(vlRaw.position) &&
    typeof vlRaw.position.x === 'number' &&
    Number.isFinite(vlRaw.position.x) &&
    typeof vlRaw.position.y === 'number' &&
    Number.isFinite(vlRaw.position.y)
  ) {
    vlPos = {
      x: Math.max(0, Math.min(8000, Math.round(vlRaw.position.x))),
      y: Math.max(0, Math.min(8000, Math.round(vlRaw.position.y))),
    };
  }
  const videoLoader: VideoLoaderConfig = {
    enabled:
      typeof vlRaw.enabled === 'boolean' ? vlRaw.enabled : defVl.enabled,
    theme: vlRaw.theme === 'light' || vlRaw.theme === 'dark' ? vlRaw.theme : defVl.theme,
    pinned:
      typeof vlRaw.pinned === 'boolean' ? vlRaw.pinned : defVl.pinned,
    position: vlPos,
    downloadFolder:
      typeof vlRaw.downloadFolder === 'string'
        ? sanitizeDownloadSubfolder(vlRaw.downloadFolder)
        : defVl.downloadFolder,
    saveAs:
      typeof vlRaw.saveAs === 'boolean' ? vlRaw.saveAs : defVl.saveAs,
  };

  return {
    version: defaults.version,
    updatedAt,
    settings,
    workspaces,
    activeWorkspaceId,
    widgets: {
      enabled,
      opacity: clampNum(wRaw.opacity, 0.45, 0.95, defW.opacity),
      weather,
      notes,
      calculatorHistory,
      currency,
      positions,
    },
    messengerDock,
    radio,
    videoLoader,
  };
}

/**
 * Parse an untrusted JSON string (protected against prototype pollution) and sanitize its schema.
 */
export function parseAndSanitizeAppState(
  jsonString: string,
  defaults: NexusAppState = createDefaultAppState()
): NexusAppState | null {
  try {
    const parsed = safeJsonParse(jsonString);
    return sanitizeAppStateObject(parsed, defaults);
  } catch {
    return null;
  }
}

function getSystemPrefersDark(): boolean {
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
  } catch {
    // Ignore matchMedia errors
  }
  return true;
}

/**
 * Valid structural state with empty workspaces (`items: []`) and zero demo bookmarks.
 * Used prior to async hydration when `nexus_tab_fast_cache` is absent, and whenever
 * `hasInitialized === true` so demo presets are never accidentally injected again.
 */
export function createEmptySkeletonAppState(): NexusAppState {
  const base = createDefaultAppState();
  return {
    ...base,
    updatedAt: 0,
    activeWorkspaceId: 'ws-main',
    workspaces: [
      {
        id: 'ws-main',
        name: 'Главная',
        icon: 'compass',
        items: [],
      },
      {
        id: TRASH_WORKSPACE_ID,
        name: 'Корзина',
        icon: 'trash',
        items: [],
      },
    ],
  };
}

function stripHeavyCustomWallpaper(state: NexusAppState): NexusAppState {
  if (!state.settings.customWallpaperDataUrl) {
    return state;
  }
  return {
    ...state,
    settings: {
      ...state.settings,
      wallpaperType:
        state.settings.wallpaperType === 'custom'
          ? 'gradient'
          : state.settings.wallpaperType,
      customWallpaperDataUrl: undefined,
    },
  };
}

/**
 * Guarantee that every protected workspace (`isProtected: true`) is serialized
 * with an empty plaintext `items: []` array, preserving only `encryptedPayload`.
 */
export function stripProtectedWorkspaceItemsForStorage(
  state: NexusAppState
): NexusAppState {
  let changed = false;
  const sanitizedWorkspaces = state.workspaces.map((ws) => {
    if (ws.id !== TRASH_WORKSPACE_ID && ws.isProtected && isValidEncryptedPayload(ws.encryptedPayload)) {
      if (ws.items.length > 0) {
        changed = true;
        return {
          ...ws,
          items: [],
          isProtected: true,
          encryptedPayload: ws.encryptedPayload,
        };
      }
      return ws;
    }
    if (ws.isProtected || ws.encryptedPayload) {
      changed = true;
      const { isProtected: _p, encryptedPayload: _e, ...rest } = ws;
      return rest;
    }
    return ws;
  });

  if (!changed) return state;
  return {
    ...state,
    workspaces: sanitizedWorkspaces,
  };
}

/**
 * Synchronously mirror lightweight snapshot & boot theme background tokens to `localStorage`
 * so the next New Tab opens in 0ms with exact user bookmarks and zero theme flicker.
 */
export function syncFastBootCaches(
  state: NexusAppState,
  prefersDark: boolean = getSystemPrefersDark()
): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;

    const storageSafeState = stripProtectedWorkspaceItemsForStorage(state);
    const concreteTheme = resolveConcreteTheme(
      storageSafeState.settings.theme,
      prefersDark
    );
    const bootInfo = resolveBootBackgroundInfo(
      concreteTheme,
      storageSafeState.settings
    );

    window.localStorage.setItem(
      BOOT_BG_KEY,
      JSON.stringify({
        backgroundColor: bootInfo.bgColor,
        backgroundImage: bootInfo.backgroundImage,
        contrast: concreteTheme.contrast,
      })
    );
    window.localStorage.setItem(BOOT_BG_CSS_KEY, bootInfo.bgCss);
    window.localStorage.setItem(BOOT_CONTRAST_KEY, concreteTheme.contrast);
    window.localStorage.setItem(HAS_INITIALIZED_KEY, 'true');

    try {
      window.localStorage.setItem(
        FAST_CACHE_KEY,
        JSON.stringify(storageSafeState)
      );
    } catch {
      // Retry without heavy custom wallpaper data URL so bookmarks/workspaces always fast-boot
      try {
        window.localStorage.setItem(
          FAST_CACHE_KEY,
          JSON.stringify(stripHeavyCustomWallpaper(storageSafeState))
        );
      } catch {
        // Ignore secondary quota errors
      }
    }
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Synchronously read and validate `nexus_tab_fast_cache` from `localStorage` for Frame-1 0ms render.
 * Returns `null` if missing or invalid so the caller can withhold rendering tiles until async load finishes.
 */
export function readFastCacheState(): NexusAppState | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(FAST_CACHE_KEY);
    if (!raw) return null;
    const sanitized = parseAndSanitizeAppState(raw, createEmptySkeletonAppState());
    if (!sanitized) return null;
    return {
      ...sanitized,
      workspaces: ensureTrashWorkspace(sanitized.workspaces),
    };
  } catch {
    return null;
  }
}

export async function loadAppState(): Promise<NexusAppState> {
  const skeletonFallback = createEmptySkeletonAppState();
  const chromeStore = getChromeLocalStorage();

  if (chromeStore) {
    return new Promise((resolve) => {
      try {
        chromeStore.get([STORAGE_KEY, HAS_INITIALIZED_KEY], (res) => {
          const saved = res?.[STORAGE_KEY];
          const sanitized = sanitizeAppStateObject(saved, skeletonFallback);
          if (sanitized) {
            const normalized: NexusAppState = {
              ...sanitized,
              workspaces: ensureTrashWorkspace(sanitized.workspaces),
            };
            if (res?.[HAS_INITIALIZED_KEY] !== true) {
              try {
                chromeStore.set({ [HAS_INITIALIZED_KEY]: true });
              } catch {
                // Ignore backfill write error
              }
            }
            syncFastBootCaches(normalized);
            resolve(normalized);
            return;
          }

          let alreadyInitialized = res?.[HAS_INITIALIZED_KEY] === true;
          if (!alreadyInitialized) {
            try {
              if (
                typeof window !== 'undefined' &&
                window.localStorage?.getItem(HAS_INITIALIZED_KEY) === 'true'
              ) {
                alreadyInitialized = true;
              }
            } catch {
              // Ignore localStorage read failure
            }
          }

          if (alreadyInitialized) {
            syncFastBootCaches(skeletonFallback);
            resolve(skeletonFallback);
            return;
          }

          // True first launch: load demo presets once and immediately mark hasInitialized=true
          const initialDefaults = createDefaultAppState();
          try {
            chromeStore.set({
              [STORAGE_KEY]: initialDefaults,
              [HAS_INITIALIZED_KEY]: true,
            });
          } catch {
            // Ignore initial seed write failure
          }
          syncFastBootCaches(initialDefaults);
          resolve(initialDefaults);
        });
      } catch {
        resolve(skeletonFallback);
      }
    });
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const sanitized = parseAndSanitizeAppState(raw, skeletonFallback);
      if (sanitized) {
        const normalized: NexusAppState = {
          ...sanitized,
          workspaces: ensureTrashWorkspace(sanitized.workspaces),
        };
        syncFastBootCaches(normalized);
        return normalized;
      }
    }

    const alreadyInitialized =
      window.localStorage.getItem(HAS_INITIALIZED_KEY) === 'true';
    if (alreadyInitialized) {
      syncFastBootCaches(skeletonFallback);
      return skeletonFallback;
    }

    const initialDefaults = createDefaultAppState();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initialDefaults));
      window.localStorage.setItem(HAS_INITIALIZED_KEY, 'true');
    } catch {
      // Ignore storage quota errors on initial seed
    }
    syncFastBootCaches(initialDefaults);
    return initialDefaults;
  } catch {
    return skeletonFallback;
  }
}

export interface SaveStateResult {
  ok: boolean;
  quotaExceeded: boolean;
}

export async function saveAppState(
  state: NexusAppState
): Promise<SaveStateResult> {
  const storageSafeState = stripProtectedWorkspaceItemsForStorage(state);
  syncFastBootCaches(storageSafeState);

  const chromeStore = getChromeLocalStorage();
  if (chromeStore) {
    return new Promise((resolve) => {
      try {
        chromeStore.set(
          { [STORAGE_KEY]: storageSafeState, [HAS_INITIALIZED_KEY]: true },
          () => {
            if (hasChromeRuntimeLastError()) {
              // Retry without heavy custom wallpaper so bookmarks/settings are never lost
              const lighterState = stripHeavyCustomWallpaper(storageSafeState);
              chromeStore.set(
                { [STORAGE_KEY]: lighterState, [HAS_INITIALIZED_KEY]: true },
                () => {
                  resolve({ ok: false, quotaExceeded: true });
                }
              );
              return;
            }
            resolve({ ok: true, quotaExceeded: false });
          }
        );
      } catch {
        resolve({ ok: false, quotaExceeded: true });
      }
    });
  }

  try {
    window.localStorage.setItem(HAS_INITIALIZED_KEY, 'true');
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(storageSafeState));
    return { ok: true, quotaExceeded: false };
  } catch {
    // QuotaExceededError fallback: strip heavy custom wallpaper data URL so bookmarks & notes still save
    try {
      const lighterState = stripHeavyCustomWallpaper(storageSafeState);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lighterState));
    } catch {
      // Ignore secondary failure
    }
    return { ok: false, quotaExceeded: true };
  }
}

export function loadLocalCache<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(`nexus_cache_${key}`);
    if (!raw) return null;
    return safeJsonParse(raw) as T;
  } catch {
    return null;
  }
}

export function saveLocalCache<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(`nexus_cache_${key}`, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors on transient cache
  }
}

import { LanguageCode } from '../i18n';
import { FloatingElementId } from './layoutCollision';
import {
  AccentPresetId,
  DesktopTextColorMode,
  ThemeId,
} from '../themes/themes';

export type SearchEngineId = 'google' | 'yandex' | 'duckduckgo' | 'bing' | 'perplexity';

export interface SearchEngineConfig {
  id: SearchEngineId;
  name: string;
  searchUrl: string;
  accentColor: string;
}

export interface BookmarkTile {
  id: string;
  type: 'bookmark';
  title: string;
  url: string;
  customIcon?: string; // base64/dataURL or SVG key
  iconMode?: 'auto' | 'custom';
  brandColor?: string;
}

export interface FolderTile {
  id: string;
  type: 'folder';
  title: string;
  children: BookmarkTile[];
}

export type SpeedDialItem = BookmarkTile | FolderTile;

export interface EncryptedWorkspacePayload {
  salt: string;
  iv: string;
  ciphertext: string;
}

export interface Workspace {
  id: string;
  name: string;
  icon: string;
  items: SpeedDialItem[];
  isProtected?: boolean;
  encryptedPayload?: EncryptedWorkspacePayload;
}

export interface BrowserTabItem {
  id: number;
  title: string;
  url: string;
  favIconUrl?: string;
  active?: boolean;
  windowId?: number;
}

export interface ClosedTabItem {
  sessionId: string;
  title: string;
  url: string;
  closedAt: number;
}

export type ThemeMode = ThemeId;
export type ThemeTextureIntensity = 'off' | 'soft' | 'vivid';
export type TileSize = 'small' | 'medium' | 'large';
export type IconBackdropMode = 'borderless' | 'glass';
export type WallpaperType = 'gradient' | 'solid' | 'custom';
export type CustomWallpaperFit = 'contain-blur' | 'contain' | 'cover';

export type WidgetId = 'weather' | 'calculator' | 'notes' | 'currency';

export interface SavedWeatherLocation {
  id: string;
  city: string;
  admin1?: string;
  country: string;
  countryCode?: string;
  latitude: number;
  longitude: number;
}

export type WeatherDisplayMode = 'full' | 'mini';

export interface WeatherFloatingPosition {
  xPct: number;
  yPct: number;
  isManualPosition?: boolean;
  anchorX?: 'left' | 'right';
  anchorY?: 'top' | 'bottom';
  offsetX?: number;
  offsetY?: number;
}

export interface WeatherWidgetConfig {
  city: string;
  country: string;
  countryCode?: string;
  admin1?: string;
  latitude: number;
  longitude: number;
  unit: 'C' | 'F';
  useGeolocation: boolean;
  savedLocations: SavedWeatherLocation[];
  displayMode: WeatherDisplayMode;
  position: WeatherFloatingPosition | null;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  updatedAt: number;
}

export interface CurrencyWidgetConfig {
  baseCurrency: 'USD' | 'EUR' | 'RUB' | 'CNY';
  trackedSymbols: Array<'USD' | 'EUR' | 'RUB' | 'CNY' | 'BTC' | 'ETH'>;
  defaultAmount: number;
}

export interface WidgetStateMap {
  enabled: Record<WidgetId, boolean>;
  opacity: number; // 0.45 to 0.95
  weather: WeatherWidgetConfig;
  notes: NoteItem[];
  calculatorHistory: string[];
  currency: CurrencyWidgetConfig;
  positions?: Partial<Record<FloatingElementId, WeatherFloatingPosition | null>>;
}

export type MessengerBuiltInIconId =
  | 'whatsapp'
  | 'wechat'
  | 'telegram'
  | 'max'
  | 'chat'
  | 'phone'
  | 'mail'
  | 'community'
  | 'globe';

export type MessengerIconMode = 'svg' | 'custom' | 'favicon';
export type MessengerBgMode = 'solid' | 'glass';
export type MessengerSymbolColorMode = 'white' | 'dark' | 'accent' | 'custom';
export type MessengerDockSize = 'compact' | 'normal' | 'large';
export type MessengerPresetKey = 'whatsapp' | 'wechat' | 'telegram' | 'max';

export interface MessengerDockItem {
  id: string;
  title: string;
  url: string;
  enabled: boolean;
  iconMode: MessengerIconMode;
  svgIconId: MessengerBuiltInIconId;
  customIconDataUrl?: string;
  bgMode: MessengerBgMode;
  bgColor: string;
  symbolColorMode: MessengerSymbolColorMode;
  symbolColor: string;
  isPreset?: boolean;
  presetKey?: MessengerPresetKey;
}

export interface MessengerDockConfig {
  showDock: boolean;
  dockSize: MessengerDockSize;
  items: MessengerDockItem[];
}

export interface RadioFavoriteStation {
  stationuuid: string;
  name: string;
  countrycode: string;
  country: string;
  tags: string;
  favicon: string;
  url: string;
  url_resolved: string;
  homepage: string;
  codec: string;
  bitrate: number;
  addedAt: number;
}

export interface RadioConfig {
  enabled: boolean;
  defaultVolume: number; // 0 to 1
  autoRefresh: boolean;
  refreshIntervalHours: number; // default 96
  rememberLastCountry: boolean;
  showFavorites: boolean;
  lastCountryCode: string;
  lastStationUuid: string | null;
  favorites: RadioFavoriteStation[];
}

export type DpiProxyProtocol = 'SOCKS5' | 'HTTP';

export type VideoLoaderTheme = 'dark' | 'light';

export interface VideoLoaderConfig {
  enabled: boolean;
  theme: VideoLoaderTheme;
  pinned: boolean;
  position: { x: number; y: number } | null;
  downloadFolder: string;
  saveAs: boolean;
}

export interface AppSettings {
  theme: ThemeMode;
  accentColor: AccentPresetId;
  customAccentColor: string;
  syncWallpaperWithTheme: boolean;
  themeTextureIntensity: ThemeTextureIntensity;
  desktopTextColorMode: DesktopTextColorMode;
  wallpaperType: WallpaperType;
  wallpaperId: string;
  solidColor: string;
  customWallpaperDataUrl?: string;
  wallpaperFit: CustomWallpaperFit;
  wallpaperPositionX: number; // 0 to 100 %
  wallpaperPositionY: number; // 0 to 100 %
  wallpaperBlur: number; // 0 to 24 px
  wallpaperDim: number; // 0 to 70 %
  tileSize: TileSize;
  iconBackdropMode: IconBackdropMode;
  columns: number; // 4 to 8
  gridGap: number; // 16 to 40 px
  panelOpacity: number; // 0.50 to 0.95
  animationsEnabled: boolean;
  showLogo?: boolean;
  showClock: boolean;
  showTileDomain: boolean;
  showSearchBar: boolean;
  defaultSearchEngine: SearchEngineId;
  openInNewTab: boolean;
  switchToExistingTabForMessengers: boolean;
  switchToExistingTabForBookmarks: boolean;
  autoFocusSearch: boolean;
  showTabManagerButton: boolean;
  refreshIntervalMinutes: number; // 5, 15, 30, 60
  strictOfflineMode: boolean;
  showDpiButton: boolean;
  dpiProxyProtocol: DpiProxyProtocol;
  dpiProxyPort: number;
  openOnStartup: boolean;
  rememberOpenTabs: boolean;
  language: LanguageCode;
}

export interface NexusAppState {
  version: number;
  updatedAt?: number;
  settings: AppSettings;
  workspaces: Workspace[];
  activeWorkspaceId: string;
  widgets: WidgetStateMap;
  messengerDock: MessengerDockConfig;
  radio?: RadioConfig;
  videoLoader?: VideoLoaderConfig;
}

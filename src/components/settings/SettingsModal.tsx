import React, { useEffect, useState } from 'react';
import {
  X,
  Palette,
  Search,
  LayoutGrid,
  Database,
  Upload,
  Download,
  RotateCcw,
  CloudSun,
  Calculator,
  StickyNote,
  Coins,
  Terminal,
  Check,
  AlertCircle,
  MessageCircle,
  Pencil,
  Plus,
  Trash2,
  ChevronLeft,
  ChevronRight,
  HardDrive,
  RefreshCw,
  FolderInput,
  ShieldCheck,
  Compass,
  Shield,
  WifiOff,
  Globe,
  Keyboard,
  Info,
  Radio,
  FolderOpen,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { useSlidingPill } from '../../hooks/useSlidingPill';
import { SlidingSegmentedControl } from '../common/SlidingSegmentedControl';
import {
  createDefaultRadioConfig,
  createDefaultVideoLoaderConfig,
} from '../../state/defaultState';
import { WALLPAPER_PRESETS, SEARCH_ENGINES } from '../../state/domain';
import {
  CustomWallpaperFit,
  DpiProxyProtocol,
  IconBackdropMode,
  MessengerDockSize,
  SearchEngineId,
  ThemeTextureIntensity,
  TileSize,
  WidgetId,
} from '../../state/types';
import {
  ACCENT_PRESETS,
  DesktopTextColorMode,
  THEME_GALLERY_CARDS,
} from '../../themes/themes';
import {
  composeWallpaperBackgroundImage,
  resolveAbstractThemeId,
} from '../../themes/abstractPatterns';
import {
  formatText,
  getIntlLocaleForLanguage,
  SUPPORTED_LANGUAGES,
} from '../../i18n';
import { compressImageFile, isSafeRasterDataUrl } from '../../platform/imageUtils';
import {
  hasOptionalPermission,
  LOCAL_PROXY_HOST,
  requestOptionalPermission,
  sanitizeDpiPort,
} from '../../platform/proxyAdapter';
import { openExtensionShortcutsPage } from '../../platform/tabs';
import { BrandLogo } from '../BrandLogo';
import { WeatherLocationSettings } from './WeatherLocationSettings';
import { AboutUpdatesSection } from './AboutUpdatesSection';
import { MessengerTileIcon } from '../dock/MessengerIcons';
import {
  MAX_IMPORT_FILE_BYTES,
  ParsedImportBundle,
  parseImportFileContent,
} from '../../import/importers';
import {
  isChromeExtensionEnv,
  stripProtectedWorkspaceItemsForStorage,
} from '../../platform/storage';
import {
  clearSavedDownloadDirectory,
  loadSavedDownloadDirectory,
  pickDownloadDirectory,
} from '../../utils/folderPicker';

export type SettingsTabId =
  | 'appearance'
  | 'messengers'
  | 'bookmarks'
  | 'widgets'
  | 'data'
  | 'about';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: SettingsTabId;
  onOpenMessengerEditor?: (itemId: string) => void;
  onOpenAddMessenger?: () => void;
  onOpenMigrationCenter?: (initialBundle?: ParsedImportBundle | null) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'appearance',
  onOpenMessengerEditor,
  onOpenAddMessenger,
  onOpenMigrationCenter,
}) => {
  const {
    state,
    persistedState,
    t,
    activeTheme,
    updateSettings,
    toggleWidget,
    updateWidgetOpacity,
    updateWeatherConfig,
    updateCurrencyConfig,
    updateElementPosition,
    resetAllElementPositions,
    updateMessengerDock,
    updateMessengerItem,
    deleteMessengerItem,
    moveMessengerItem,
    resetMessengerItemToDefault,
    resetMessengerDockToDefaults,
    updateRadioConfig,
    updateVideoLoaderConfig,
    importFullState,
    resetToFactoryDefaults,
    autoBackupInfo,
    pickAutoBackupFile,
    resumeAutoBackup,
    disconnectAutoBackupFile,
    chromeSyncInfo,
    updateStatus,
    importBrowserBookmarksToDesktop,
  } = useApp();

  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);
  const sidebarPill = useSlidingPill<HTMLElement>({
    activeKey: isOpen ? activeTab : null,
    deps: [isOpen, state.settings.language, Boolean(updateStatus?.hasUpdate)],
  });
  const [confirmReset, setConfirmReset] = useState(false);
  const [importStatus, setImportStatus] = useState<'idle' | 'ok' | 'err'>('idle');
  const [importErrorText, setImportErrorText] = useState<string | null>(null);
  const [wallpaperError, setWallpaperError] = useState<string | null>(null);
  const [browserImportMessage, setBrowserImportMessage] = useState<string | null>(null);
  const [isReadingBrowser, setIsReadingBrowser] = useState<boolean>(false);
  const [dpiPortDraft, setDpiPortDraft] = useState<string>(() =>
    String(state.settings.dpiProxyPort ?? 1080)
  );
  const [shortcutsPreviewNotice, setShortcutsPreviewNotice] = useState(false);
  const [scriptingPermGranted, setScriptingPermGranted] = useState<boolean>(false);
  const [vlSavedDirName, setVlSavedDirName] = useState<string | null>(null);
  const [vlFolderNotice, setVlFolderNotice] = useState<string>('');
  const [vlFolderIframeBlocked, setVlFolderIframeBlocked] = useState<boolean>(false);

  useEffect(() => {
    setDpiPortDraft(String(state.settings.dpiProxyPort ?? 1080));
  }, [state.settings.dpiProxyPort]);

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    void loadSavedDownloadDirectory().then((handle) => {
      if (active && handle?.name) setVlSavedDirName(handle.name);
    });
    if (isChromeExtensionEnv()) {
      void hasOptionalPermission('scripting').then((ok) => {
        if (active) setScriptingPermGranted(ok);
      });
    }
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const { settings, widgets, messengerDock } = state;

  const handleDirectBrowserImport = async () => {
    setBrowserImportMessage(null);
    setIsReadingBrowser(true);
    try {
      const result = await importBrowserBookmarksToDesktop();
      if (result.status === 'ok') {
        if (result.bookmarksAdded > 0 || result.foldersAdded > 0) {
          setBrowserImportMessage(
            formatText(t.migration.directBrowserSuccessToast, {
              bookmarks: result.bookmarksAdded,
              folders: result.foldersAdded,
            })
          );
        } else {
          setBrowserImportMessage(t.migration.directBrowserNoNewToast);
        }
      } else if (result.status === 'permission_denied') {
        setBrowserImportMessage(t.migration.sourceBrowserDenied);
      } else if (result.status === 'unsupported_env') {
        setBrowserImportMessage(t.migration.sourceBrowserWebPreview);
      } else {
        setBrowserImportMessage(result.message || t.migration.parseError);
      }
    } finally {
      setIsReadingBrowser(false);
    }
  };

  const handleWallpaperUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setWallpaperError(null);
    try {
      const compressedDataUrl = await compressImageFile(file, {
        maxWidth: 2560,
        maxHeight: 2560,
        outputMime: 'image/jpeg',
        quality: 0.82,
      });
      updateSettings({
        syncWallpaperWithTheme: false,
        wallpaperType: 'custom',
        customWallpaperDataUrl: compressedDataUrl,
        wallpaperFit: 'contain-blur',
        wallpaperPositionX: 50,
        wallpaperPositionY: 50,
      });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'decode_failed';
      if (code === 'invalid_mime') {
        setWallpaperError(t.settings.appearance.wallpaperInvalidMime);
      } else if (code === 'file_too_large') {
        setWallpaperError(t.settings.appearance.wallpaperTooLarge);
      } else {
        setWallpaperError(t.settings.appearance.wallpaperLoadFailed);
      }
    } finally {
      e.target.value = '';
    }
  };

  const handleExportJson = () => {
    const safeBackupState = stripProtectedWorkspaceItemsForStorage(persistedState);
    const dataStr = JSON.stringify(safeBackupState, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus-tab-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (
    e: React.ChangeEvent<HTMLInputElement>,
    source: 'migration' | 'portable' = 'portable'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportErrorText(null);
    if (source === 'migration') {
      setBrowserImportMessage(null);
    }
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      if (source === 'migration') {
        setBrowserImportMessage(t.migration.fileTooLargeError);
      } else {
        setImportErrorText(t.migration.fileTooLargeError);
        setImportStatus('err');
      }
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        if (source === 'migration') {
          setBrowserImportMessage(t.migration.parseError);
        } else {
          setImportErrorText(t.settings.data.importErrorStatus);
          setImportStatus('err');
        }
        return;
      }
      try {
        const parsed = parseImportFileContent(reader.result, file.name);
        if (parsed) {
          if (parsed.format === 'nexus-backup' && !onOpenMigrationCenter) {
            const ok = importFullState(reader.result);
            setImportErrorText(ok ? null : t.settings.data.importErrorStatus);
            setImportStatus(ok ? 'ok' : 'err');
            setTimeout(() => setImportStatus('idle'), 3000);
            return;
          }
          if (onOpenMigrationCenter) {
            onClose();
            onOpenMigrationCenter(parsed);
            return;
          }
        }

        const ok = importFullState(reader.result);
        setImportErrorText(ok ? null : t.settings.data.importErrorStatus);
        setImportStatus(ok ? 'ok' : 'err');
        setTimeout(() => setImportStatus('idle'), 3000);
      } catch {
        if (source === 'migration') {
          setBrowserImportMessage(t.migration.parseError);
        } else {
          setImportErrorText(t.settings.data.importErrorStatus);
          setImportStatus('err');
        }
      }
    };
    reader.onerror = () => {
      if (source === 'migration') {
        setBrowserImportMessage(t.migration.parseError);
      } else {
        setImportErrorText(t.settings.data.importErrorStatus);
        setImportStatus('err');
      }
    };
    reader.readAsText(file);
  };

  const WIDGET_META: Array<{
    id: WidgetId;
    title: string;
    description: string;
    icon: React.ReactNode;
    accent: string;
  }> = [
    {
      id: 'weather',
      title: t.widgets.weather.name,
      description: t.widgets.weather.description,
      icon: <CloudSun className="w-5 h-5 text-sky-600 dark:text-sky-400" />,
      accent: 'bg-sky-500/15',
    },
    {
      id: 'calculator',
      title: t.widgets.calculator.name,
      description: t.widgets.calculator.description,
      icon: <Calculator className="w-5 h-5 text-amber-600 dark:text-amber-400" />,
      accent: 'bg-amber-500/15',
    },
    {
      id: 'notes',
      title: t.widgets.notes.name,
      description: t.widgets.notes.description,
      icon: <StickyNote className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />,
      accent: 'bg-yellow-500/15',
    },
    {
      id: 'currency',
      title: t.widgets.currency.name,
      description: t.widgets.currency.description,
      icon: <Coins className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />,
      accent: 'bg-emerald-500/15',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 spring-modal-backdrop"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.settings.title}
        data-testid="settings-modal-dialog"
        className="macos-modal-surface spring-modal-pop w-full max-w-4xl h-[650px] max-h-[90vh] rounded-3xl overflow-hidden flex flex-col md:flex-row shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* System Settings Sidebar */}
        <aside
          data-testid="settings-modal-sidebar"
          className="macos-sidebar-surface w-full md:w-64 border-b md:border-b-0 md:border-r p-4 flex flex-col justify-between shrink-0"
        >
          <div>
            {/* Window traffic lights + title */}
            <div className="flex items-center gap-2 px-2 pb-4 mb-2 border-b macos-border-subtle">
              <button
                type="button"
                onClick={onClose}
                aria-label={t.settings.closeSettings}
                className="w-3.5 h-3.5 rounded-full bg-rose-500 hover:bg-rose-600 flex items-center justify-center cursor-pointer shrink-0"
              />
              <span className="w-3.5 h-3.5 rounded-full bg-amber-400/80 shrink-0" />
              <span className="w-3.5 h-3.5 rounded-full bg-emerald-500/80 shrink-0" />
              <span className="ml-2 text-xs font-semibold tracking-tight macos-text-secondary truncate">
                {t.settings.title}
              </span>
            </div>

            <nav
              ref={sidebarPill.containerRef}
              className="sliding-pill-track flex md:flex-col gap-1 overflow-x-auto"
            >
              <span
                aria-hidden="true"
                data-testid="settings-sidebar-sliding-pill"
                data-pill-ready={sidebarPill.hasAnimated ? 'true' : 'false'}
                style={sidebarPill.pillStyle}
                className="sliding-pill-indicator rounded-xl"
              />
              <button
                ref={sidebarPill.registerItem('appearance')}
                type="button"
                onClick={() => setActiveTab('appearance')}
                className={`sliding-pill-tab flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap md:whitespace-normal md:text-left ${
                  activeTab === 'appearance'
                    ? sidebarPill.isIndicatorActive
                      ? 'sliding-pill-tab-active'
                      : 'macos-accent-bg shadow-sm'
                    : 'macos-row-hover macos-text-secondary'
                }`}
              >
                <Palette className="w-4 h-4 shrink-0" />
                <span>{t.settings.tabs.appearance}</span>
              </button>

              <button
                ref={sidebarPill.registerItem('messengers')}
                type="button"
                onClick={() => setActiveTab('messengers')}
                data-testid="settings-tab-messengers"
                className={`sliding-pill-tab flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap md:whitespace-normal md:text-left ${
                  activeTab === 'messengers'
                    ? sidebarPill.isIndicatorActive
                      ? 'sliding-pill-tab-active'
                      : 'macos-accent-bg shadow-sm'
                    : 'macos-row-hover macos-text-secondary'
                }`}
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>{t.settings.tabs.messengers}</span>
              </button>

              <button
                ref={sidebarPill.registerItem('bookmarks')}
                type="button"
                onClick={() => setActiveTab('bookmarks')}
                className={`sliding-pill-tab flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap md:whitespace-normal md:text-left ${
                  activeTab === 'bookmarks'
                    ? sidebarPill.isIndicatorActive
                      ? 'sliding-pill-tab-active'
                      : 'macos-accent-bg shadow-sm'
                    : 'macos-row-hover macos-text-secondary'
                }`}
              >
                <Search className="w-4 h-4 shrink-0" />
                <span>{t.settings.tabs.bookmarks}</span>
              </button>

              <button
                ref={sidebarPill.registerItem('widgets')}
                type="button"
                onClick={() => setActiveTab('widgets')}
                className={`sliding-pill-tab flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap md:whitespace-normal md:text-left ${
                  activeTab === 'widgets'
                    ? sidebarPill.isIndicatorActive
                      ? 'sliding-pill-tab-active'
                      : 'macos-accent-bg shadow-sm'
                    : 'macos-row-hover macos-text-secondary'
                }`}
              >
                <LayoutGrid className="w-4 h-4 shrink-0" />
                <span>{t.settings.tabs.widgets}</span>
              </button>

              <button
                ref={sidebarPill.registerItem('data')}
                type="button"
                onClick={() => setActiveTab('data')}
                data-testid="settings-tab-data"
                className={`sliding-pill-tab flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap md:whitespace-normal md:text-left ${
                  activeTab === 'data'
                    ? sidebarPill.isIndicatorActive
                      ? 'sliding-pill-tab-active'
                      : 'macos-accent-bg shadow-sm'
                    : 'macos-row-hover macos-text-secondary'
                }`}
              >
                <Database className="w-4 h-4 shrink-0" />
                <span>{t.settings.tabs.data}</span>
              </button>

              <button
                ref={sidebarPill.registerItem('about')}
                type="button"
                onClick={() => setActiveTab('about')}
                data-testid="settings-tab-about"
                className={`sliding-pill-tab flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap md:whitespace-normal md:text-left ${
                  activeTab === 'about'
                    ? sidebarPill.isIndicatorActive
                      ? 'sliding-pill-tab-active'
                      : 'macos-accent-bg shadow-sm'
                    : 'macos-row-hover macos-text-secondary'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Info className="w-4 h-4 shrink-0" />
                  <span>{t.settings.tabs.about}</span>
                </span>
                {updateStatus?.hasUpdate && (
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"
                  />
                )}
              </button>
            </nav>
          </div>

          <div className="hidden md:flex items-center gap-2 px-2 pt-3 border-t macos-border-subtle text-[11px] macos-text-muted">
            <BrandLogo size={20} />
            <span>Nexus Tab · Manifest V3</span>
          </div>
        </aside>

        {/* Settings Main Content Area */}
        <div className="flex-1 flex flex-col min-h-0 min-w-0">
          <div className="flex items-center justify-between px-6 py-4 border-b macos-border-subtle">
            <h3 className="text-base font-semibold macos-text-primary truncate">
              {t.settings.tabs[activeTab]}
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.settings.closeSettings}
              className="p-1.5 rounded-xl macos-row-hover cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div
            key={activeTab}
            className="flex-1 overflow-y-auto p-6 space-y-6 stagger-panel-enter"
          >
            {/* TAB 1: APPEARANCE */}
            {activeTab === 'appearance' && (
              <>
                {/* Interface Language Selector Card (7 Languages, Native Names) */}
                <div
                  data-testid="settings-appearance-language-card"
                  className="macos-card-surface p-4 rounded-2xl space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-semibold macos-text-primary">
                      <Globe className="w-4 h-4 macos-accent-text shrink-0" />
                      <span>{t.settings.data.language}</span>
                    </span>
                    <span className="text-[11px] macos-text-muted font-medium">
                      {SUPPORTED_LANGUAGES.find((l) => l.code === settings.language)
                        ?.nativeLabel ?? settings.language}
                    </span>
                  </div>
                  <div
                    role="group"
                    aria-label={t.settings.data.language}
                    className="grid grid-cols-2 sm:grid-cols-4 gap-1.5"
                  >
                    {SUPPORTED_LANGUAGES.map((lang) => {
                      const isSelected = settings.language === lang.code;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => updateSettings({ language: lang.code })}
                          aria-pressed={isSelected}
                          data-testid={`settings-lang-btn-${lang.code}`}
                          className={`px-2.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap truncate ${
                            isSelected
                              ? 'macos-accent-bg border-transparent shadow-xs'
                              : 'macos-input-surface macos-row-hover macos-text-secondary'
                          }`}
                        >
                          {lang.nativeLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 10-Theme Visual Preview Card Gallery (2–3 per row) */}
                <div
                  data-testid="settings-theme-gallery-section"
                  className="macos-card-surface p-4 rounded-2xl space-y-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold macos-text-primary">
                      {t.settings.appearance.theme}
                    </span>
                    <span className="text-[11px] macos-text-muted font-medium">
                      {t.settings.appearance.themes[settings.theme]}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {THEME_GALLERY_CARDS.map((card) => {
                      const isSelected = settings.theme === card.id;
                      const label = t.settings.appearance.themes[card.id];
                      return (
                        <button
                          key={card.id}
                          type="button"
                          onClick={() => updateSettings({ theme: card.id })}
                          aria-pressed={isSelected}
                          data-testid={`theme-card-${card.id}`}
                          style={
                            isSelected
                              ? {
                                  borderColor: 'var(--accent)',
                                  backgroundColor: 'var(--surface-active)',
                                  boxShadow: '0 0 0 2px var(--accent-soft)',
                                }
                              : {
                                  borderColor: 'var(--border-subtle)',
                                  backgroundColor: 'var(--surface-input)',
                                }
                          }
                          className="group relative rounded-2xl p-2 text-left border-2 transition-transform duration-150 cursor-pointer flex flex-col gap-2 macos-row-hover"
                        >
                          {/* Theme Miniature Preview Thumbnail (with Signature Abstract SVG Texture) */}
                          <div
                            className="relative w-full h-14 rounded-xl overflow-hidden p-2 flex flex-col justify-between border"
                            style={{
                              backgroundImage: card.previewBackgroundImage,
                              backgroundSize: 'cover',
                              backgroundPosition: 'center',
                              borderColor: card.previewGlassBorder,
                            }}
                          >
                            {/* Top Mini Glass Bar + Accent Circle */}
                            <div className="flex items-center justify-between gap-1.5">
                              <div
                                className="h-2.5 flex-1 rounded-full border"
                                style={{
                                  background: card.previewGlassBg,
                                  borderColor: card.previewGlassBorder,
                                }}
                              />
                              <span
                                className="w-3 h-3 rounded-full shrink-0 border border-white/40 shadow-xs"
                                style={{ backgroundColor: card.previewAccent }}
                              />
                            </div>

                            {/* Bottom Mini Tile Dots */}
                            <div className="flex items-center justify-center gap-1.5 pb-0.5">
                              {[0, 1, 2, 3].map((dotIdx) => (
                                <span
                                  key={dotIdx}
                                  className="w-3 h-3 rounded-[4px] border"
                                  style={{
                                    background: card.previewTileBg,
                                    borderColor: card.previewGlassBorder,
                                  }}
                                />
                              ))}
                            </div>

                            {/* Active Checkmark Badge */}
                            {isSelected && (
                              <span className="absolute top-1.5 left-1.5 w-4 h-4 rounded-full macos-accent-bg flex items-center justify-center shadow-sm">
                                <Check className="w-2.5 h-2.5 stroke-[2.8]" />
                              </span>
                            )}
                          </div>

                          {/* Localized Theme Name */}
                          <div className="flex items-center justify-between gap-1 px-0.5">
                            <span className="text-[11px] font-semibold tracking-tight truncate macos-text-primary">
                              {label}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Theme Abstract Texture Intensity Control (Off / Soft / Expressive) */}
                  <div className="pt-3 border-t macos-border-subtle space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold macos-text-primary">
                        {t.settings.appearance.themeTextureIntensity}
                      </span>
                      <SlidingSegmentedControl<ThemeTextureIntensity>
                        ariaLabel={t.settings.appearance.themeTextureIntensity}
                        groupTestId="theme-texture-intensity-group"
                        indicatorTestId="texture-intensity-sliding-pill"
                        disabled={
                          settings.wallpaperType === 'solid' ||
                          settings.wallpaperType === 'custom'
                        }
                        className={
                          settings.wallpaperType === 'solid' ||
                          settings.wallpaperType === 'custom'
                            ? 'opacity-50'
                            : ''
                        }
                        value={settings.themeTextureIntensity || 'soft'}
                        onChange={(mode) =>
                          updateSettings({ themeTextureIntensity: mode })
                        }
                        options={[
                          {
                            value: 'off',
                            label: t.settings.appearance.textureOff,
                            testId: 'texture-intensity-off',
                          },
                          {
                            value: 'soft',
                            label: t.settings.appearance.textureSoft,
                            testId: 'texture-intensity-soft',
                          },
                          {
                            value: 'vivid',
                            label: t.settings.appearance.textureVivid,
                            testId: 'texture-intensity-vivid',
                          },
                        ]}
                      />
                    </div>
                    {settings.wallpaperType === 'solid' && (
                      <p
                        data-testid="texture-disabled-solid-hint"
                        className="text-[11px] macos-text-muted"
                      >
                        {t.settings.appearance.textureDisabledInSolidHint}
                      </p>
                    )}
                  </div>
                </div>

                {/* macOS System Settings Accent Color Selector + Desktop Text Contrast */}
                <div className="macos-card-surface p-4 rounded-2xl space-y-4">
                  {/* Accent Color Swatches Row */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold macos-text-primary">
                        {t.settings.appearance.accentColor}
                      </span>
                      <span className="text-[11px] macos-text-muted font-medium">
                        {t.settings.appearance.accents[settings.accentColor]}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {/* 1. Default from active theme */}
                      <button
                        type="button"
                        onClick={() => updateSettings({ accentColor: 'theme' })}
                        aria-label={t.settings.appearance.accents.theme}
                        aria-pressed={settings.accentColor === 'theme'}
                        data-testid="accent-swatch-theme"
                        style={
                          settings.accentColor === 'theme'
                            ? {
                                borderColor: 'var(--accent)',
                                backgroundColor: 'var(--surface-active)',
                              }
                            : {
                                borderColor: 'var(--border-subtle)',
                                backgroundColor: 'var(--surface-input)',
                              }
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-medium border transition-all cursor-pointer macos-row-hover"
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/40 shrink-0"
                          style={{ backgroundColor: activeTheme.tokens.accent }}
                        />
                        <span>{t.settings.appearance.accents.theme}</span>
                      </button>

                      {/* 2. Named macOS System Settings Color Circles */}
                      {ACCENT_PRESETS.map((preset) => {
                        const isSelected = settings.accentColor === preset.id;
                        const label = t.settings.appearance.accents[preset.id];
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => updateSettings({ accentColor: preset.id })}
                            aria-label={label}
                            aria-pressed={isSelected}
                            data-testid={`accent-swatch-${preset.id}`}
                            style={{ backgroundColor: preset.color }}
                            className={`w-6 h-6 rounded-full flex items-center justify-center border transition-transform cursor-pointer ${
                              isSelected
                                ? 'scale-110 border-white ring-2 ring-[var(--border-strong)] shadow-sm'
                                : 'border-white/30 hover:scale-105'
                            }`}
                          >
                            {isSelected && (
                              <Check
                                className="w-3.5 h-3.5 stroke-[2.8]"
                                style={{ color: preset.contrastText }}
                              />
                            )}
                          </button>
                        );
                      })}

                      {/* 3. Custom Native Color Picker (<input type="color">) */}
                      <label
                        data-testid="accent-swatch-custom"
                        style={
                          settings.accentColor === 'custom'
                            ? {
                                borderColor: 'var(--accent)',
                                backgroundColor: 'var(--surface-active)',
                              }
                            : {
                                borderColor: 'var(--border-subtle)',
                                backgroundColor: 'var(--surface-input)',
                              }
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-all cursor-pointer macos-row-hover"
                      >
                        <input
                          type="color"
                          aria-label={t.settings.appearance.accents.custom}
                          value={settings.customAccentColor}
                          onChange={(e) =>
                            updateSettings({
                              accentColor: 'custom',
                              customAccentColor: e.target.value,
                            })
                          }
                          className="w-4 h-4 rounded-full border-0 p-0 bg-transparent cursor-pointer"
                        />
                        <span>{t.settings.appearance.accents.custom}</span>
                      </label>
                    </div>
                  </div>

                  {/* Desktop Text Contrast Quick Switcher (Auto / Light / Dark) */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t macos-border-subtle">
                    <span className="text-xs font-semibold macos-text-primary">
                      {t.settings.appearance.desktopTextColor}
                    </span>
                    <SlidingSegmentedControl<DesktopTextColorMode>
                      ariaLabel={t.settings.appearance.desktopTextColor}
                      indicatorTestId="desktop-text-sliding-pill"
                      value={settings.desktopTextColorMode}
                      onChange={(mode) =>
                        updateSettings({ desktopTextColorMode: mode })
                      }
                      options={[
                        {
                          value: 'auto',
                          label: t.settings.appearance.desktopTextAuto,
                          testId: 'desktop-text-mode-auto',
                        },
                        {
                          value: 'light',
                          label: t.settings.appearance.desktopTextLight,
                          testId: 'desktop-text-mode-light',
                        },
                        {
                          value: 'dark',
                          label: t.settings.appearance.desktopTextDark,
                          testId: 'desktop-text-mode-dark',
                        },
                      ]}
                    />
                  </div>
                </div>

                {/* Icon Backdrop & Tile Size */}
                <div className="macos-card-surface p-4 rounded-2xl space-y-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold macos-text-primary">
                        {t.settings.appearance.iconBackdrop}
                      </span>
                      <SlidingSegmentedControl<IconBackdropMode>
                        ariaLabel={t.settings.appearance.iconBackdrop}
                        indicatorTestId="icon-backdrop-sliding-pill"
                        value={settings.iconBackdropMode}
                        onChange={(mode) =>
                          updateSettings({ iconBackdropMode: mode })
                        }
                        options={[
                          {
                            value: 'borderless',
                            label: t.settings.appearance.iconBackdropBorderless,
                            testId: 'icon-backdrop-borderless',
                          },
                          {
                            value: 'glass',
                            label: t.settings.appearance.iconBackdropGlass,
                            testId: 'icon-backdrop-glass',
                          },
                        ]}
                      />
                    </div>
                    <p className="text-[11px] macos-text-muted leading-relaxed">
                      {t.settings.appearance.iconBackdropHint}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t macos-border-subtle">
                    <span className="text-xs font-semibold macos-text-primary">
                      {t.settings.appearance.tileSize}
                    </span>
                    <SlidingSegmentedControl<TileSize>
                      ariaLabel={t.settings.appearance.tileSize}
                      indicatorTestId="tile-size-sliding-pill"
                      value={settings.tileSize}
                      onChange={(sz) => updateSettings({ tileSize: sz })}
                      options={[
                        {
                          value: 'small',
                          label: t.settings.appearance.sizeSmall,
                        },
                        {
                          value: 'medium',
                          label: t.settings.appearance.sizeMedium,
                        },
                        {
                          value: 'large',
                          label: t.settings.appearance.sizeLarge,
                        },
                      ]}
                    />
                  </div>

                  {/* Columns & Spacing Sliders */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t macos-border-subtle">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium">{t.settings.appearance.columns}</span>
                        <span className="font-mono tabular-nums macos-text-muted">
                          {settings.columns}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={4}
                        max={8}
                        step={1}
                        value={settings.columns}
                        onChange={(e) => updateSettings({ columns: Number(e.target.value) })}
                        className="w-full macos-accent-control cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium">{t.settings.appearance.gap}</span>
                        <span className="font-mono tabular-nums macos-text-muted">
                          {settings.gridGap}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={16}
                        max={40}
                        step={2}
                        value={settings.gridGap}
                        onChange={(e) => updateSettings({ gridGap: Number(e.target.value) })}
                        className="w-full macos-accent-control cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {/* Wallpapers */}
                <div className="macos-card-surface p-4 rounded-2xl space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold macos-text-primary">
                      {t.settings.appearance.wallpaper}
                    </span>
                    <div className="flex items-center gap-2">
                      <label className="macos-input-surface macos-row-hover inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{t.settings.appearance.customWallpaper}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleWallpaperUpload}
                          className="hidden"
                        />
                      </label>
                      <div
                        className={`macos-input-surface inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium border transition-colors ${
                          settings.wallpaperType === 'solid' &&
                          !settings.syncWallpaperWithTheme
                            ? 'border-[var(--accent)] bg-[var(--surface-active)]'
                            : 'border-transparent macos-row-hover'
                        }`}
                      >
                        <button
                          type="button"
                          data-testid="wallpaper-solid-btn"
                          onClick={() =>
                            updateSettings({
                              syncWallpaperWithTheme: false,
                              wallpaperType: 'solid',
                            })
                          }
                          className="cursor-pointer whitespace-nowrap"
                        >
                          {t.settings.appearance.solidColor}
                        </button>
                        <input
                          type="color"
                          aria-label={t.settings.appearance.solidColor}
                          data-testid="wallpaper-solid-color-input"
                          value={settings.solidColor}
                          onChange={(e) =>
                            updateSettings({
                              syncWallpaperWithTheme: false,
                              wallpaperType: 'solid',
                              solidColor: e.target.value,
                            })
                          }
                          className="w-5 h-5 rounded border-0 cursor-pointer bg-transparent"
                        />
                      </div>
                    </div>
                  </div>

                  {wallpaperError && (
                    <div
                      role="alert"
                      className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-medium"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{wallpaperError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {WALLPAPER_PRESETS.map((wp) => {
                      const isSelected =
                        settings.wallpaperType === 'gradient' &&
                        (settings.syncWallpaperWithTheme
                          ? activeTheme.defaultWallpaperId === wp.id
                          : settings.wallpaperId === wp.id);
                      const wpAbstractId = resolveAbstractThemeId({
                        themeId: settings.theme,
                        wallpaperId: wp.id,
                        syncWallpaperWithTheme: false,
                      });
                      const wpContrast =
                        wp.id === 'sequoia-day' || wp.id === 'warm-paper'
                          ? 'light'
                          : 'dark';
                      const wpPreviewBg = composeWallpaperBackgroundImage({
                        baseGradient: wp.previewGradient,
                        abstractId: wpAbstractId,
                        contrast: wpContrast,
                        intensity:
                          settings.themeTextureIntensity === 'off' ? 'off' : 'vivid',
                      });
                      return (
                        <button
                          key={wp.id}
                          type="button"
                          onClick={() =>
                            updateSettings({
                              syncWallpaperWithTheme: false,
                              wallpaperType: 'gradient',
                              wallpaperId: wp.id,
                            })
                          }
                          style={{
                            backgroundImage: wpPreviewBg,
                            backgroundSize: 'cover',
                            backgroundPosition: 'center',
                            borderColor: isSelected
                              ? 'var(--accent)'
                              : 'var(--border-subtle)',
                          }}
                          className={`group relative h-16 rounded-xl overflow-hidden border-2 transition-all cursor-pointer text-left p-2 flex items-end ${
                            isSelected ? 'shadow-sm' : 'hover:opacity-95'
                          }`}
                        >
                          <span
                            style={{
                              textShadow: '0 1px 4px rgba(0, 0, 0, 0.75)',
                            }}
                            className="text-[11px] font-semibold text-white truncate"
                          >
                            {wp.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom Wallpaper Fit Mode & Position Controls (only visible when custom wallpaper is active) */}
                  {settings.wallpaperType === 'custom' &&
                    isSafeRasterDataUrl(settings.customWallpaperDataUrl) && (
                      <div
                        data-testid="custom-wallpaper-fit-controls"
                        className="pt-3 border-t macos-border-subtle space-y-3"
                      >
                        <div className="flex flex-col gap-2">
                          <span className="text-xs font-semibold macos-text-primary">
                            {t.settings.appearance.wallpaperFit}
                          </span>
                          <div
                            role="group"
                            aria-label={t.settings.appearance.wallpaperFit}
                            className="macos-input-surface grid grid-cols-1 sm:grid-cols-3 p-1 rounded-xl gap-1"
                          >
                            {(
                              [
                                [
                                  'contain-blur',
                                  t.settings.appearance.wallpaperFitContainBlur,
                                ],
                                [
                                  'contain',
                                  t.settings.appearance.wallpaperFitContain,
                                ],
                                [
                                  'cover',
                                  t.settings.appearance.wallpaperFitCover,
                                ],
                              ] as Array<[CustomWallpaperFit, string]>
                            ).map(([fitMode, label]) => {
                              const isActiveFit = settings.wallpaperFit === fitMode;
                              return (
                                <button
                                  key={fitMode}
                                  type="button"
                                  onClick={() =>
                                    updateSettings({ wallpaperFit: fitMode })
                                  }
                                  aria-pressed={isActiveFit}
                                  data-testid={`wallpaper-fit-${fitMode}`}
                                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap truncate ${
                                    isActiveFit
                                      ? 'macos-accent-bg shadow-xs'
                                      : 'macos-text-secondary macos-row-hover'
                                  }`}
                                >
                                  {label}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {settings.wallpaperFit === 'cover' && (
                          <div
                            data-testid="custom-wallpaper-position-controls"
                            className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1"
                          >
                            <div>
                              <div className="flex justify-between text-xs mb-1">
                                <span className="font-medium">
                                  {t.settings.appearance.wallpaperPosX}
                                </span>
                                <span className="font-mono tabular-nums macos-text-muted">
                                  {settings.wallpaperPositionX}%
                                </span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                step={1}
                                value={settings.wallpaperPositionX}
                                aria-label={t.settings.appearance.wallpaperPosX}
                                data-testid="wallpaper-pos-x"
                                onChange={(e) =>
                                  updateSettings({
                                    wallpaperPositionX: Number(e.target.value),
                                  })
                                }
                                className="w-full macos-accent-control cursor-pointer"
                              />
                            </div>

                            <div>
                              <div className="flex justify-between text-xs mb-1">
                                <span className="font-medium">
                                  {t.settings.appearance.wallpaperPosY}
                                </span>
                                <span className="font-mono tabular-nums macos-text-muted">
                                  {settings.wallpaperPositionY}%
                                </span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                step={1}
                                value={settings.wallpaperPositionY}
                                aria-label={t.settings.appearance.wallpaperPosY}
                                data-testid="wallpaper-pos-y"
                                onChange={(e) =>
                                  updateSettings({
                                    wallpaperPositionY: Number(e.target.value),
                                  })
                                }
                                className="w-full macos-accent-control cursor-pointer"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                  {/* Blur, Dimming & Panel Opacity Sliders */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t macos-border-subtle">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium">{t.settings.appearance.blur}</span>
                        <span className="font-mono tabular-nums macos-text-muted">
                          {settings.wallpaperBlur}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={24}
                        step={1}
                        value={settings.wallpaperBlur}
                        onChange={(e) =>
                          updateSettings({ wallpaperBlur: Number(e.target.value) })
                        }
                        className="w-full macos-accent-control cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium">{t.settings.appearance.dim}</span>
                        <span className="font-mono tabular-nums macos-text-muted">
                          {settings.wallpaperDim}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={70}
                        step={5}
                        value={settings.wallpaperDim}
                        onChange={(e) =>
                          updateSettings({ wallpaperDim: Number(e.target.value) })
                        }
                        className="w-full macos-accent-control cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium">
                          {t.settings.appearance.panelOpacity}
                        </span>
                        <span className="font-mono tabular-nums macos-text-muted">
                          {Math.round(settings.panelOpacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={0.95}
                        step={0.05}
                        value={settings.panelOpacity}
                        onChange={(e) =>
                          updateSettings({ panelOpacity: Number(e.target.value) })
                        }
                        className="w-full macos-accent-control cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Animations Toggle */}
                  <div className="flex items-center justify-between pt-3 border-t macos-border-subtle">
                    <span className="text-xs font-medium">
                      {t.settings.appearance.animations}
                    </span>
                    <input
                      type="checkbox"
                      checked={settings.animationsEnabled}
                      onChange={(e) =>
                        updateSettings({ animationsEnabled: e.target.checked })
                      }
                      className="w-4 h-4 macos-accent-control rounded cursor-pointer"
                    />
                  </div>

                  {/* Show Nexus Tab Logo Toggle */}
                  <div className="flex items-center justify-between pt-3 border-t macos-border-subtle">
                    <span className="text-xs font-medium">
                      {t.settings.appearance.showLogo}
                    </span>
                    <input
                      type="checkbox"
                      checked={settings.showLogo !== false}
                      onChange={(e) =>
                        updateSettings({ showLogo: e.target.checked })
                      }
                      aria-label={t.settings.appearance.showLogo}
                      className="w-4 h-4 macos-accent-control rounded cursor-pointer"
                    />
                  </div>

                  {/* Show Clock & Date Toggle */}
                  <div className="flex items-center justify-between pt-3 border-t macos-border-subtle">
                    <span className="text-xs font-medium">
                      {t.settings.appearance.showClock}
                    </span>
                    <input
                      type="checkbox"
                      checked={settings.showClock !== false}
                      onChange={(e) =>
                        updateSettings({ showClock: e.target.checked })
                      }
                      aria-label={t.settings.appearance.showClock}
                      data-testid="settings-toggle-show-clock"
                      className="w-4 h-4 macos-accent-control rounded cursor-pointer"
                    />
                  </div>

                  {/* Show Website Domain Under Tile Title Toggle */}
                  <div className="flex items-center justify-between pt-3 border-t macos-border-subtle">
                    <span className="text-xs font-medium">
                      {t.settings.appearance.showTileDomain}
                    </span>
                    <input
                      type="checkbox"
                      checked={settings.showTileDomain !== false}
                      onChange={(e) =>
                        updateSettings({ showTileDomain: e.target.checked })
                      }
                      aria-label={t.settings.appearance.showTileDomain}
                      data-testid="settings-toggle-show-tile-domain"
                      className="w-4 h-4 macos-accent-control rounded cursor-pointer"
                    />
                  </div>

                  {/* Show Bottom Messenger Dock Toggle */}
                  <div className="flex items-center justify-between pt-3 border-t macos-border-subtle">
                    <span className="text-xs font-medium">
                      {t.settings.appearance.showMessengerDock}
                    </span>
                    <input
                      type="checkbox"
                      checked={messengerDock.showDock}
                      onChange={(e) =>
                        updateMessengerDock({ showDock: e.target.checked })
                      }
                      aria-label={t.settings.appearance.showMessengerDock}
                      className="w-4 h-4 macos-accent-control rounded cursor-pointer"
                    />
                  </div>

                  {/* Reset All Floating Element Positions */}
                  <div className="flex items-center justify-between pt-3 border-t macos-border-subtle">
                    <span className="text-xs macos-text-secondary">
                      {t.settings.appearance.resetAllPositions}
                    </span>
                    <button
                      type="button"
                      onClick={resetAllElementPositions}
                      className="macos-input-surface macos-row-hover inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t.settings.appearance.resetAllPositions}</span>
                    </button>
                  </div>
                </div>

                {/* Keyboard Shortcuts Reference Card */}
                <div
                  data-testid="settings-shortcuts-card"
                  className="macos-card-surface p-4 rounded-2xl space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <Keyboard className="w-4 h-4 macos-accent-text shrink-0" />
                    <span className="text-xs font-semibold macos-text-primary">
                      {t.settings.shortcuts.title}
                    </span>
                  </div>

                  <div className="divide-y divide-[var(--border-subtle)]">
                    <div className="py-2.5 flex items-center justify-between gap-3">
                      <span className="text-xs font-medium macos-text-primary">
                        {t.settings.shortcuts.quickSwitcher}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] macos-text-muted shrink-0">
                        <kbd className="macos-input-surface inline-flex items-center justify-center px-1.5 py-0.5 rounded-md border macos-border-subtle text-[11px] font-mono font-semibold macos-text-primary">
                          Alt
                        </kbd>
                        <span>+</span>
                        <kbd className="macos-input-surface inline-flex items-center justify-center px-1.5 py-0.5 rounded-md border macos-border-subtle text-[11px] font-mono font-semibold macos-text-primary">
                          Q
                        </kbd>
                        <span className="px-0.5">/</span>
                        <kbd className="macos-input-surface inline-flex items-center justify-center px-1.5 py-0.5 rounded-md border macos-border-subtle text-[11px] font-mono font-semibold macos-text-primary">
                          Alt
                        </kbd>
                        <span>+</span>
                        <kbd className="macos-input-surface inline-flex items-center justify-center px-1.5 py-0.5 rounded-md border macos-border-subtle text-[11px] font-mono font-semibold macos-text-primary">
                          W
                        </kbd>
                      </span>
                    </div>

                    <div className="py-2.5 flex items-center justify-between gap-3">
                      <span className="text-xs font-medium macos-text-primary">
                        {t.settings.shortcuts.searchEverywhere}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] macos-text-muted shrink-0">
                        <kbd className="macos-input-surface inline-flex items-center justify-center px-1.5 py-0.5 rounded-md border macos-border-subtle text-[11px] font-mono font-semibold macos-text-primary">
                          Ctrl
                        </kbd>
                        <span>+</span>
                        <kbd className="macos-input-surface inline-flex items-center justify-center px-1.5 py-0.5 rounded-md border macos-border-subtle text-[11px] font-mono font-semibold macos-text-primary">
                          K
                        </kbd>
                      </span>
                    </div>

                    <div className="py-2.5 flex items-center justify-between gap-3">
                      <span className="text-xs font-medium macos-text-primary">
                        {t.settings.shortcuts.newTab}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] macos-text-muted shrink-0">
                        <kbd className="macos-input-surface inline-flex items-center justify-center px-1.5 py-0.5 rounded-md border macos-border-subtle text-[11px] font-mono font-semibold macos-text-primary">
                          Ctrl
                        </kbd>
                        <span>+</span>
                        <kbd className="macos-input-surface inline-flex items-center justify-center px-1.5 py-0.5 rounded-md border macos-border-subtle text-[11px] font-mono font-semibold macos-text-primary">
                          T
                        </kbd>
                      </span>
                    </div>

                    <div className="pt-2.5 pb-1 flex items-center justify-between gap-3">
                      <span className="text-xs font-medium macos-text-primary">
                        {t.settings.shortcuts.closeOrCancel}
                      </span>
                      <kbd className="macos-input-surface inline-flex items-center justify-center px-1.5 py-0.5 rounded-md border macos-border-subtle text-[11px] font-mono font-semibold macos-text-primary shrink-0">
                        Esc
                      </kbd>
                    </div>
                  </div>

                  <div className="pt-2 border-t macos-border-subtle space-y-1.5">
                    <button
                      type="button"
                      data-testid="shortcuts-customize-browser-btn"
                      onClick={() => {
                        const opened = openExtensionShortcutsPage();
                        if (!opened) {
                          setShortcutsPreviewNotice(true);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold macos-accent-text hover:underline cursor-pointer"
                    >
                      <Keyboard className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.settings.shortcuts.customizeInBrowserBtn}</span>
                    </button>
                    {shortcutsPreviewNotice && (
                      <p className="text-[11px] macos-text-muted leading-relaxed">
                        {t.settings.bookmarks.quickSwitcherWebPreviewHint}
                      </p>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* TAB 2: MESSENGER DOCK (macOS Dock) */}
            {activeTab === 'messengers' && (
              <div className="space-y-4">
                {/* Dock Visibility & Icon Size Card */}
                <div className="macos-card-surface p-4 rounded-2xl space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold macos-text-primary">
                      {t.settings.messengers.showDock}
                    </span>
                    <input
                      type="checkbox"
                      checked={messengerDock.showDock}
                      onChange={(e) =>
                        updateMessengerDock({ showDock: e.target.checked })
                      }
                      aria-label={t.settings.messengers.showDock}
                      data-testid="settings-toggle-messenger-dock"
                      className="w-4 h-4 macos-accent-control rounded cursor-pointer"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-3 border-t macos-border-subtle">
                    <span className="text-xs font-medium macos-text-secondary">
                      {t.settings.messengers.dockSize}
                    </span>
                    <SlidingSegmentedControl<MessengerDockSize>
                      ariaLabel={t.settings.messengers.dockSize}
                      indicatorTestId="dock-size-sliding-pill"
                      value={messengerDock.dockSize}
                      onChange={(size) => updateMessengerDock({ dockSize: size })}
                      options={[
                        {
                          value: 'compact',
                          label: t.settings.messengers.sizeCompact,
                          testId: 'settings-dock-size-compact',
                        },
                        {
                          value: 'normal',
                          label: t.settings.messengers.sizeNormal,
                          testId: 'settings-dock-size-normal',
                        },
                        {
                          value: 'large',
                          label: t.settings.messengers.sizeLarge,
                          testId: 'settings-dock-size-large',
                        },
                      ]}
                    />
                  </div>
                </div>

                {/* Messengers List & Actions */}
                <div className="macos-card-surface p-4 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold macos-text-primary">
                      {t.settings.messengers.listTitle}
                    </span>
                    {onOpenAddMessenger && (
                      <button
                        type="button"
                        onClick={onOpenAddMessenger}
                        data-testid="settings-add-messenger-btn"
                        className="macos-accent-bg inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold shadow-sm cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t.settings.messengers.addMessenger}</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {messengerDock.items.map((item, idx) => (
                      <div
                        key={item.id}
                        data-testid={`settings-messenger-row-${item.id}`}
                        className="macos-input-surface p-3 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <MessengerTileIcon
                            item={item}
                            size="compact"
                            offlineMode={settings.strictOfflineMode}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold macos-text-primary truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] macos-text-muted truncate max-w-[240px]">
                              {item.url}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveMessengerItem(item.id, 'left')}
                            aria-label={`${t.settings.messengers.moveLeft} ${item.title}`}
                            className="macos-card-surface macos-row-hover p-1.5 rounded-xl disabled:opacity-35 cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === messengerDock.items.length - 1}
                            onClick={() => moveMessengerItem(item.id, 'right')}
                            aria-label={`${t.settings.messengers.moveRight} ${item.title}`}
                            className="macos-card-surface macos-row-hover p-1.5 rounded-xl disabled:opacity-35 cursor-pointer"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>

                          {onOpenMessengerEditor && (
                            <button
                              type="button"
                              onClick={() => onOpenMessengerEditor(item.id)}
                              data-testid={`settings-customize-messenger-${item.id}`}
                              className="macos-card-surface macos-row-hover inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                            >
                              <Pencil className="w-3 h-3 macos-accent-text" />
                              <span>{t.settings.messengers.customizeIcon}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => resetMessengerItemToDefault(item.id)}
                            aria-label={`${t.settings.messengers.resetItemDefault} ${item.title}`}
                            className="macos-card-surface macos-row-hover p-1.5 rounded-xl cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>

                          {!item.isPreset && messengerDock.items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => deleteMessengerItem(item.id)}
                              aria-label={formatText(
                                t.settings.messengers.deleteItemAria,
                                { name: item.title }
                              )}
                              className="p-1.5 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <input
                            type="checkbox"
                            checked={item.enabled}
                            onChange={(e) =>
                              updateMessengerItem(item.id, {
                                enabled: e.target.checked,
                              })
                            }
                            aria-label={formatText(
                              t.settings.messengers.enableItemAria,
                              { name: item.title }
                            )}
                            className="ml-1 w-4 h-4 macos-accent-control rounded cursor-pointer"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t macos-border-subtle flex justify-end">
                    <button
                      type="button"
                      onClick={resetMessengerDockToDefaults}
                      data-testid="settings-reset-all-dock-btn"
                      className="macos-input-surface macos-row-hover inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{t.settings.messengers.resetAllDock}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: BOOKMARKS & SEARCH */}
            {activeTab === 'bookmarks' && (
              <div className="macos-card-surface p-4 rounded-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium">{t.settings.bookmarks.showSearch}</span>
                  <input
                    type="checkbox"
                    checked={settings.showSearchBar}
                    onChange={(e) => updateSettings({ showSearchBar: e.target.checked })}
                    className="w-4 h-4 macos-accent-control rounded cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between pt-3 border-t macos-border-subtle">
                  <span className="text-xs font-medium">
                    {t.settings.bookmarks.defaultEngine}
                  </span>
                  <select
                    value={settings.defaultSearchEngine}
                    onChange={(e) =>
                      updateSettings({
                        defaultSearchEngine: e.target.value as SearchEngineId,
                      })
                    }
                    className="macos-input-surface px-3 py-1.5 rounded-xl text-xs font-semibold outline-none cursor-pointer"
                  >
                    {Object.values(SEARCH_ENGINES).map((eng) => (
                      <option key={eng.id} value={eng.id}>
                        {eng.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between pt-3 border-t macos-border-subtle">
                  <span className="text-xs font-medium">
                    {t.settings.bookmarks.openInNewTab}
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.openInNewTab}
                    onChange={(e) => updateSettings({ openInNewTab: e.target.checked })}
                    className="w-4 h-4 macos-accent-control rounded cursor-pointer"
                  />
                </div>

                <div className="pt-3 border-t macos-border-subtle space-y-1.5">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-xs font-medium">
                      {t.settings.bookmarks.openOnStartup}
                    </span>
                    <input
                      type="checkbox"
                      data-testid="toggle-open-on-startup"
                      aria-label={t.settings.bookmarks.openOnStartup}
                      checked={settings.openOnStartup !== false}
                      onChange={(e) =>
                        updateSettings({ openOnStartup: e.target.checked })
                      }
                      className="w-4 h-4 macos-accent-control rounded cursor-pointer shrink-0"
                    />
                  </label>
                  <p className="text-[11px] macos-text-muted leading-relaxed">
                    {t.settings.bookmarks.openOnStartupHint}
                  </p>
                </div>

                <div className="pt-3 border-t macos-border-subtle space-y-1.5">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-xs font-medium">
                      {t.settings.bookmarks.rememberOpenTabs}
                    </span>
                    <input
                      type="checkbox"
                      data-testid="toggle-remember-open-tabs"
                      aria-label={t.settings.bookmarks.rememberOpenTabs}
                      checked={settings.rememberOpenTabs !== false}
                      onChange={(e) =>
                        updateSettings({ rememberOpenTabs: e.target.checked })
                      }
                      className="w-4 h-4 macos-accent-control rounded cursor-pointer shrink-0"
                    />
                  </label>
                  <p className="text-[11px] macos-text-muted leading-relaxed">
                    {t.settings.bookmarks.rememberOpenTabsHint}
                  </p>
                </div>

                <label className="flex items-center justify-between gap-3 pt-3 border-t macos-border-subtle cursor-pointer">
                  <span className="text-xs font-medium">
                    {t.settings.bookmarks.switchToExistingTabForMessengers}
                  </span>
                  <input
                    type="checkbox"
                    data-testid="toggle-switch-existing-messengers"
                    aria-label={t.settings.bookmarks.switchToExistingTabForMessengers}
                    checked={settings.switchToExistingTabForMessengers}
                    onChange={(e) =>
                      updateSettings({
                        switchToExistingTabForMessengers: e.target.checked,
                      })
                    }
                    className="w-4 h-4 macos-accent-control rounded cursor-pointer shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 pt-3 border-t macos-border-subtle cursor-pointer">
                  <span className="text-xs font-medium">
                    {t.settings.bookmarks.switchToExistingTabForBookmarks}
                  </span>
                  <input
                    type="checkbox"
                    data-testid="toggle-switch-existing-bookmarks"
                    aria-label={t.settings.bookmarks.switchToExistingTabForBookmarks}
                    checked={settings.switchToExistingTabForBookmarks}
                    onChange={(e) =>
                      updateSettings({
                        switchToExistingTabForBookmarks: e.target.checked,
                      })
                    }
                    className="w-4 h-4 macos-accent-control rounded cursor-pointer shrink-0"
                  />
                </label>

                <div className="flex items-center justify-between pt-3 border-t macos-border-subtle">
                  <span className="text-xs font-medium">
                    {t.settings.bookmarks.autoFocusSearch}
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.autoFocusSearch}
                    onChange={(e) => updateSettings({ autoFocusSearch: e.target.checked })}
                    className="w-4 h-4 macos-accent-control rounded cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between pt-3 border-t macos-border-subtle">
                  <span className="text-xs font-medium">
                    {t.settings.bookmarks.showTabManagerButton}
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.showTabManagerButton}
                    onChange={(e) =>
                      updateSettings({ showTabManagerButton: e.target.checked })
                    }
                    className="w-4 h-4 macos-accent-control rounded cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between pt-3 border-t macos-border-subtle">
                  <span className="text-xs font-medium">
                    {t.settings.bookmarks.refreshInterval}
                  </span>
                  <select
                    value={settings.refreshIntervalMinutes}
                    onChange={(e) =>
                      updateSettings({
                        refreshIntervalMinutes: Number(e.target.value),
                      })
                    }
                    className="macos-input-surface px-3 py-1.5 rounded-xl text-xs font-semibold outline-none cursor-pointer"
                  >
                    {[5, 15, 30, 60].map((min) => (
                      <option key={min} value={min}>
                        {formatText(t.settings.bookmarks.minutes, { min })}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Global Quick Tab Switcher (Alt+Q / Alt+W) */}
                <div
                  data-testid="settings-quick-switcher-card"
                  className="pt-4 border-t macos-border-subtle space-y-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Keyboard className="w-4 h-4 macos-accent-text shrink-0" />
                      <span className="text-xs font-semibold macos-text-primary">
                        {t.settings.bookmarks.quickSwitcherTitle}
                      </span>
                    </div>
                    <p className="text-[11px] macos-text-muted leading-relaxed">
                      {t.settings.bookmarks.quickSwitcherDesc}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="macos-input-surface px-3 py-2.5 rounded-xl flex items-center justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-medium macos-text-primary">
                          {t.settings.bookmarks.quickSwitcherToggleLabel}
                        </div>
                        <div className="text-[11px] macos-text-muted leading-snug">
                          {t.settings.bookmarks.quickSwitcherToggleDesc}
                        </div>
                      </div>
                      <kbd className="macos-card px-2 py-1 rounded-lg border macos-border-subtle text-[11px] font-mono font-semibold macos-text-primary shrink-0">
                        Alt + Q
                      </kbd>
                    </div>

                    <div className="macos-input-surface px-3 py-2.5 rounded-xl flex items-center justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-medium macos-text-primary">
                          {t.settings.bookmarks.quickSwitcherOverlayLabel}
                        </div>
                        <div className="text-[11px] macos-text-muted leading-snug">
                          {t.settings.bookmarks.quickSwitcherOverlayDesc}
                        </div>
                      </div>
                      <kbd className="macos-card px-2 py-1 rounded-lg border macos-border-subtle text-[11px] font-mono font-semibold macos-text-primary shrink-0">
                        Alt + W
                      </kbd>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid="customize-shortcuts-btn"
                        onClick={() => {
                          const opened = openExtensionShortcutsPage();
                          if (!opened) {
                            setShortcutsPreviewNotice(true);
                          }
                        }}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold macos-input-surface macos-row-hover border macos-border-subtle cursor-pointer"
                      >
                        <Keyboard className="w-3.5 h-3.5 macos-accent-text" />
                        <span>{t.settings.bookmarks.quickSwitcherCustomizeBtn}</span>
                      </button>

                      {isChromeExtensionEnv() && (
                        scriptingPermGranted ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-medium macos-input-surface macos-text-secondary">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            <span>{t.settings.bookmarks.quickSwitcherOverlayPermGranted}</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            data-testid="grant-scripting-permission-btn"
                            onClick={() => {
                              void requestOptionalPermission('scripting').then((granted) => {
                                setScriptingPermGranted(granted);
                              });
                            }}
                            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold macos-input-surface macos-row-hover border macos-border-subtle cursor-pointer"
                          >
                            <Shield className="w-3.5 h-3.5 macos-accent-text" />
                            <span>{t.settings.bookmarks.quickSwitcherEnableOverlayBtn}</span>
                          </button>
                        )
                      )}
                    </div>
                    {shortcutsPreviewNotice && (
                      <p className="text-[11px] macos-text-muted leading-relaxed">
                        {t.settings.bookmarks.quickSwitcherWebPreviewHint}
                      </p>
                    )}
                  </div>
                </div>

                {/* Local DPI / Proxy Block */}
                <div
                  data-testid="settings-dpi-card"
                  className="pt-4 border-t macos-border-subtle space-y-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Shield className="w-4 h-4 macos-accent-text shrink-0" />
                      <span className="text-xs font-semibold macos-text-primary">
                        {t.settings.bookmarks.dpiTitle}
                      </span>
                    </div>
                    <p className="text-[11px] macos-text-muted leading-relaxed">
                      {t.settings.bookmarks.dpiDescription}
                    </p>
                  </div>

                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-xs font-medium">
                      {t.settings.bookmarks.showDpiButton}
                    </span>
                    <input
                      type="checkbox"
                      data-testid="toggle-show-dpi-button"
                      aria-label={t.settings.bookmarks.showDpiButton}
                      checked={settings.showDpiButton !== false}
                      onChange={(e) =>
                        updateSettings({ showDpiButton: e.target.checked })
                      }
                      className="w-4 h-4 macos-accent-control rounded cursor-pointer shrink-0"
                    />
                  </label>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="macos-input-surface px-3 py-2 rounded-xl flex flex-col justify-between gap-1">
                      <span className="text-[11px] macos-text-muted">
                        {t.settings.bookmarks.dpiHostLabel}
                      </span>
                      <span
                        data-testid="dpi-locked-host"
                        className="text-xs font-mono font-semibold macos-text-primary"
                      >
                        {LOCAL_PROXY_HOST}
                      </span>
                    </div>

                    <div className="macos-input-surface px-3 py-2 rounded-xl flex flex-col justify-between gap-1.5">
                      <span className="text-[11px] macos-text-muted">
                        {t.settings.bookmarks.dpiProtocol}
                      </span>
                      <div className="inline-flex gap-1">
                        {(['SOCKS5', 'HTTP'] as const).map((proto: DpiProxyProtocol) => (
                          <button
                            key={proto}
                            type="button"
                            data-testid={`dpi-protocol-${proto}`}
                            onClick={() => updateSettings({ dpiProxyProtocol: proto })}
                            className={`flex-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                              (settings.dpiProxyProtocol || 'SOCKS5') === proto
                                ? 'macos-accent-bg'
                                : 'macos-text-secondary macos-row-hover'
                            }`}
                          >
                            {proto}
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="macos-input-surface px-3 py-2 rounded-xl flex flex-col justify-between gap-1">
                      <span className="text-[11px] macos-text-muted">
                        {t.settings.bookmarks.dpiPort}
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={65535}
                        step={1}
                        data-testid="dpi-port-input"
                        value={dpiPortDraft}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setDpiPortDraft(nextVal);
                          if (nextVal.trim() === '') return;
                          const parsed = Number(nextVal);
                          if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535) {
                            updateSettings({ dpiProxyPort: parsed });
                          }
                        }}
                        onBlur={() => {
                          const sanitized = sanitizeDpiPort(
                            dpiPortDraft.trim() === '' ? 1080 : Number(dpiPortDraft),
                            1080
                          );
                          setDpiPortDraft(String(sanitized));
                          updateSettings({ dpiProxyPort: sanitized });
                        }}
                        className="w-full bg-transparent text-xs font-mono font-semibold macos-text-primary outline-none"
                      />
                    </label>
                  </div>

                  <p className="text-[11px] macos-text-muted leading-relaxed">
                    {t.settings.bookmarks.dpiHint}
                  </p>
                </div>
              </div>
            )}

            {/* TAB 3: WIDGETS (ALL OFF BY DEFAULT) */}
            {activeTab === 'widgets' && (
              <div className="space-y-4">
                <p className="text-xs macos-text-secondary leading-relaxed">
                  {t.settings.widgets.subtitle}
                </p>

                <div className="space-y-3">
                  {WIDGET_META.map((w) => {
                    const isEnabled = widgets.enabled[w.id];
                    return (
                      <div
                        key={w.id}
                        className="macos-card-surface p-4 rounded-2xl space-y-3"
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${w.accent}`}
                            >
                              {w.icon}
                            </div>
                            <div>
                              <div className="text-xs font-semibold macos-text-primary">
                                {w.title}
                              </div>
                              <div className="text-[11px] macos-text-muted">
                                {w.description}
                              </div>
                            </div>
                          </div>

                          <label className="relative inline-flex items-center cursor-pointer shrink-0">
                            <input
                              type="checkbox"
                              data-testid={`settings-widget-toggle-${w.id}`}
                              checked={isEnabled}
                              onChange={() => toggleWidget(w.id)}
                              aria-label={formatText(
                                t.settings.widgets.toggleWidgetAria,
                                { name: w.title }
                              )}
                              className="sr-only peer macos-switch-input"
                            />
                            <div
                              style={
                                !isEnabled
                                  ? { backgroundColor: 'var(--surface-input)' }
                                  : undefined
                              }
                              className="macos-switch-track pointer-events-none w-10 h-6 border macos-border-strong peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:shadow-sm after:rounded-full after:h-5 after:w-5 after:transition-all"
                            />
                          </label>
                        </div>

                        {/* Individual Widget Quick Settings when enabled */}
                        {isEnabled && w.id === 'weather' && (
                          <div className="pt-3 border-t macos-border-subtle space-y-2.5 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <span className="macos-text-secondary">
                                {t.settings.widgets.weatherTempUnitLabel}:
                              </span>
                              <div className="macos-input-surface inline-flex p-0.5 rounded-lg">
                                {(['C', 'F'] as const).map((u) => (
                                  <button
                                    key={u}
                                    type="button"
                                    onClick={() => updateWeatherConfig({ unit: u })}
                                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                                      widgets.weather.unit === u
                                        ? 'macos-accent-bg'
                                        : 'macos-text-secondary macos-row-hover'
                                    }`}
                                  >
                                    °{u}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <span className="macos-text-secondary">
                                {t.widgets.weather.displayModeLabel}:
                              </span>
                              <div className="macos-input-surface inline-flex p-0.5 rounded-lg">
                                {(['full', 'mini'] as const).map((mode) => (
                                  <button
                                    key={mode}
                                    type="button"
                                    onClick={() =>
                                      updateWeatherConfig({ displayMode: mode })
                                    }
                                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                                      (widgets.weather.displayMode || 'full') === mode
                                        ? 'macos-accent-bg'
                                        : 'macos-text-secondary macos-row-hover'
                                    }`}
                                  >
                                    {mode === 'full'
                                      ? t.widgets.weather.modeFull
                                      : t.widgets.weather.modeMini}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <WeatherLocationSettings />

                            <div className="flex items-center justify-end pt-0.5">
                              <button
                                type="button"
                                onClick={resetAllElementPositions}
                                className="macos-input-surface macos-row-hover inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>{t.settings.widgets.resetAllPositions}</span>
                              </button>
                            </div>
                          </div>
                        )}

                        {isEnabled && w.id === 'currency' && (
                          <div className="pt-3 border-t macos-border-subtle flex flex-wrap items-center justify-between gap-3 text-xs">
                            <span className="macos-text-secondary">
                              {t.widgets.currency.baseCurrency}:
                            </span>
                            <div className="macos-input-surface inline-flex p-0.5 rounded-lg">
                              {(['USD', 'EUR', 'RUB', 'CNY'] as const).map((cur) => (
                                <button
                                  key={cur}
                                  type="button"
                                  onClick={() =>
                                    updateCurrencyConfig({ baseCurrency: cur })
                                  }
                                  className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                                    widgets.currency.baseCurrency === cur
                                      ? 'macos-accent-bg'
                                      : 'macos-text-secondary macos-row-hover'
                                  }`}
                                >
                                  {cur}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Global Widget Opacity */}
                <div className="macos-card-surface p-4 rounded-2xl">
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="font-medium">{t.settings.widgets.opacityLabel}</span>
                    <span className="font-mono tabular-nums macos-text-muted">
                      {Math.round(widgets.opacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.45}
                    max={0.95}
                    step={0.05}
                    value={widgets.opacity}
                    onChange={(e) => updateWidgetOpacity(Number(e.target.value))}
                    className="w-full macos-accent-control cursor-pointer"
                  />
                </div>

                {/* Nexus Radio Module Settings */}
                {(() => {
                  const radioCfg = state.radio ?? createDefaultRadioConfig();
                  return (
                    <div
                      data-testid="settings-radio-card"
                      className="macos-card-surface p-4 rounded-2xl space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="p-2 rounded-xl macos-input-surface shrink-0">
                            <Radio className="w-4 h-4 macos-accent-text" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold">
                              {t.radio.settingsSectionTitle}
                            </div>
                            <p className="text-[11px] macos-text-secondary">
                              {t.radio.settingsSectionDesc}
                            </p>
                          </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            data-testid="settings-radio-toggle"
                            checked={radioCfg.enabled}
                            onChange={(e) =>
                              updateRadioConfig({ enabled: e.target.checked })
                            }
                            aria-label={t.radio.settingsEnabled}
                            className="sr-only peer macos-switch-input"
                          />
                          <div className="w-10 h-6 macos-switch-track rounded-full peer-checked:bg-[var(--accent)] transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:shadow-sm after:transition-all peer-checked:after:translate-x-4" />
                        </label>
                      </div>

                      {radioCfg.enabled && (
                        <div className="space-y-2.5 pt-2 border-t text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                          <div>
                            <div className="flex justify-between mb-1">
                              <span className="font-medium">
                                {t.radio.settingsDefaultVolume}
                              </span>
                              <span className="font-mono tabular-nums macos-text-muted">
                                {Math.round(radioCfg.defaultVolume * 100)}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={1}
                              step={0.05}
                              value={radioCfg.defaultVolume}
                              onChange={(e) =>
                                updateRadioConfig({
                                  defaultVolume: Number(e.target.value),
                                })
                              }
                              className="w-full macos-accent-control cursor-pointer"
                            />
                          </div>

                          <label className="flex items-center justify-between gap-2 cursor-pointer">
                            <span>{t.radio.settingsAutoRefresh}</span>
                            <input
                              type="checkbox"
                              checked={radioCfg.autoRefresh}
                              onChange={(e) =>
                                updateRadioConfig({
                                  autoRefresh: e.target.checked,
                                })
                              }
                              className="accent-[var(--accent)] cursor-pointer"
                            />
                          </label>

                          <div className="flex items-center justify-between gap-2">
                            <span>{t.radio.settingsRefreshInterval}</span>
                            <select
                              value={radioCfg.refreshIntervalHours}
                              onChange={(e) =>
                                updateRadioConfig({
                                  refreshIntervalHours: Number(e.target.value),
                                })
                              }
                              style={{
                                backgroundColor: 'var(--surface-input)',
                                borderColor: 'var(--border-subtle)',
                              }}
                              className="px-2.5 py-1 rounded-lg border text-xs outline-none cursor-pointer"
                            >
                              {[24, 48, 72, 96, 168].map((h) => (
                                <option key={h} value={h}>
                                  {formatText(t.radio.settingsHoursLabel, {
                                    hours: h,
                                  })}
                                </option>
                              ))}
                            </select>
                          </div>

                          <label className="flex items-center justify-between gap-2 cursor-pointer">
                            <span>{t.radio.settingsRememberCountry}</span>
                            <input
                              type="checkbox"
                              checked={radioCfg.rememberLastCountry}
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
                              checked={radioCfg.showFavorites}
                              onChange={(e) =>
                                updateRadioConfig({
                                  showFavorites: e.target.checked,
                                })
                              }
                              className="accent-[var(--accent)] cursor-pointer"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* VideoLoader Module Settings */}
                {(() => {
                  const vlCfg = state.videoLoader ?? createDefaultVideoLoaderConfig();
                  return (
                    <div
                      data-testid="settings-videoloader-card"
                      className="macos-card-surface p-4 rounded-2xl space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className="p-2 rounded-xl macos-input-surface shrink-0">
                            <Download className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold">
                              {t.videoLoader.settingsSectionTitle}
                            </div>
                            <p className="text-[11px] macos-text-secondary">
                              {t.videoLoader.settingsSectionDesc}
                            </p>
                          </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            data-testid="settings-videoloader-toggle"
                            checked={vlCfg.enabled}
                            onChange={(e) =>
                              updateVideoLoaderConfig({ enabled: e.target.checked })
                            }
                            aria-label={t.videoLoader.settingsEnabled}
                            className="sr-only peer macos-switch-input"
                          />
                          <div className="w-10 h-6 macos-switch-track rounded-full peer-checked:bg-[var(--accent)] transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:shadow-sm after:transition-all peer-checked:after:translate-x-4" />
                        </label>
                      </div>

                      {vlCfg.enabled && (
                        <div
                          className="space-y-3 pt-2.5 border-t text-xs"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          {/* Dedicated standalone row: Pin button position */}
                          <label className="flex items-center justify-between gap-3 cursor-pointer">
                            <span>
                              <span className="block font-medium">
                                {t.videoLoader.settingsPinned}
                              </span>
                              <span className="block text-[10.5px] macos-text-muted">
                                {t.videoLoader.settingsPinnedHint}
                              </span>
                            </span>
                            <input
                              type="checkbox"
                              data-testid="settings-videoloader-pin-toggle"
                              checked={vlCfg.pinned}
                              onChange={(e) =>
                                updateVideoLoaderConfig({ pinned: e.target.checked })
                              }
                              className="accent-[var(--accent)] cursor-pointer shrink-0"
                            />
                          </label>

                          {/* Real OS folder picker (Explorer / Finder / Linux) — 100% independent of browser Downloads settings */}
                          {(() => {
                            const hasCustomFolder =
                              Boolean(vlSavedDirName) ||
                              vlCfg.saveAs === true ||
                              vlCfg.downloadFolder !== 'NexusTab';
                            const activeFolderLabel =
                              vlSavedDirName ||
                              (vlCfg.saveAs === true || vlCfg.downloadFolder === ''
                                ? t.videoLoader.saveAsLabel
                                : vlCfg.downloadFolder || 'NexusTab');
                            return (
                              <>
                                <div className="flex items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                                  <span className="shrink-0">{t.videoLoader.folderLabel}</span>
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <button
                                      type="button"
                                      data-testid="settings-videoloader-pick-folder"
                                      aria-pressed={hasCustomFolder}
                                      title={t.videoLoader.pickFolderAria}
                                      aria-label={t.videoLoader.pickFolderAria}
                                      onClick={() => {
                                        setVlFolderNotice('');
                                        setVlFolderIframeBlocked(false);
                                        void pickDownloadDirectory().then((result) => {
                                          if (result.status === 'picked') {
                                            setVlSavedDirName(result.folderName);
                                            updateVideoLoaderConfig({
                                              downloadFolder: result.folderName,
                                              saveAs: false,
                                            });
                                          } else if (result.status === 'iframe-blocked') {
                                            setVlFolderIframeBlocked(true);
                                            setVlFolderNotice(t.videoLoader.folderPickerIframeHint);
                                          } else if (result.status === 'unsupported') {
                                            updateVideoLoaderConfig({
                                              downloadFolder: '',
                                              saveAs: true,
                                            });
                                            setVlFolderNotice(t.videoLoader.saveAsHint);
                                          } else if (result.status === 'error') {
                                            setVlFolderNotice(t.videoLoader.errFailed);
                                          }
                                        });
                                      }}
                                      style={{
                                        backgroundColor: 'var(--surface-input)',
                                        borderColor: hasCustomFolder
                                          ? 'var(--accent)'
                                          : 'var(--border-subtle)',
                                        color: 'var(--text-primary)',
                                      }}
                                      className="h-9 px-2.5 rounded-lg border flex items-center gap-2 min-w-0 max-w-[300px] cursor-pointer hover:brightness-110 transition-all"
                                    >
                                      <FolderOpen
                                        className="w-3.5 h-3.5 shrink-0"
                                        style={{ color: 'var(--accent)' }}
                                      />
                                      <span
                                        className="truncate text-xs font-medium"
                                        data-testid="settings-videoloader-folder-label"
                                      >
                                        {activeFolderLabel}
                                      </span>
                                      <span
                                        style={{
                                          backgroundColor: 'var(--accent-soft)',
                                          color: 'var(--accent)',
                                        }}
                                        className="px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0"
                                      >
                                        {t.videoLoader.pickFolderBtn}
                                      </span>
                                    </button>
                                    {hasCustomFolder && (
                                      <button
                                        type="button"
                                        data-testid="settings-videoloader-reset-folder"
                                        title={t.videoLoader.resetFolderAria}
                                        aria-label={t.videoLoader.resetFolderAria}
                                        onClick={() => {
                                          setVlFolderNotice('');
                                          setVlFolderIframeBlocked(false);
                                          setVlSavedDirName(null);
                                          void clearSavedDownloadDirectory();
                                          updateVideoLoaderConfig({
                                            downloadFolder: 'NexusTab',
                                            saveAs: false,
                                          });
                                        }}
                                        style={{
                                          backgroundColor: 'var(--surface-input)',
                                          borderColor: 'var(--border-subtle)',
                                          color: 'var(--text-muted)',
                                        }}
                                        className="h-9 w-9 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer hover:brightness-110 transition-all"
                                      >
                                        <RotateCcw className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                {vlFolderNotice && (
                                  <div className="text-right space-y-1">
                                    <p
                                      className={`text-[10.5px] leading-snug ${
                                        vlFolderIframeBlocked ? 'macos-text-muted' : 'text-rose-400'
                                      }`}
                                      data-testid="settings-videoloader-folder-notice"
                                    >
                                      {vlFolderNotice}
                                    </p>
                                    {vlFolderIframeBlocked && typeof window !== 'undefined' && (
                                      <a
                                        href={window.location.href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-block text-[10.5px] font-medium macos-accent-text hover:underline"
                                      >
                                        {t.videoLoader.openInNewTabBtn}
                                      </a>
                                    )}
                                  </div>
                                )}
                              </>
                            );
                          })()}

                          {vlCfg.position && (
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => updateVideoLoaderConfig({ position: null })}
                                className="px-2.5 py-1 rounded-lg macos-input-surface macos-row-hover inline-flex items-center gap-1.5 text-[11px] font-medium cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" />
                                <span>{t.videoLoader.resetPositionBtn}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Reset All Floating Elements & Widgets Layout */}
                <div className="macos-card-surface p-4 rounded-2xl flex items-center justify-between gap-3">
                  <span className="text-xs font-medium macos-text-secondary">
                    {t.settings.widgets.resetAllPositions}
                  </span>
                  <button
                    type="button"
                    onClick={resetAllElementPositions}
                    className="macos-input-surface macos-row-hover inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t.settings.widgets.resetAllPositions}</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 4: DATA, MIGRATION, AUTO-BACKUP & LANGUAGE */}
            {activeTab === 'data' && (
              <div className="space-y-4">
                {/* Language Switcher (7 Languages) */}
                <div
                  data-testid="settings-data-language-card"
                  className="macos-card-surface p-4 rounded-2xl space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-semibold macos-text-primary">
                      <Globe className="w-4 h-4 macos-accent-text shrink-0" />
                      <span>{t.settings.data.language}</span>
                    </span>
                    <span className="text-[11px] macos-text-muted font-medium">
                      {SUPPORTED_LANGUAGES.find((l) => l.code === settings.language)
                        ?.nativeLabel ?? settings.language}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {SUPPORTED_LANGUAGES.map((lang) => {
                      const isSelected = settings.language === lang.code;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => updateSettings({ language: lang.code })}
                          aria-pressed={isSelected}
                          data-testid={`settings-data-lang-btn-${lang.code}`}
                          className={`px-2.5 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap truncate ${
                            isSelected
                              ? 'macos-accent-bg border-transparent shadow-xs'
                              : 'macos-input-surface macos-row-hover macos-text-secondary'
                          }`}
                        >
                          {lang.nativeLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Strict Offline Mode (100% Local Privacy Switch) */}
                <div
                  data-testid="settings-strict-offline-card"
                  className="macos-card-surface p-4 rounded-2xl space-y-1.5"
                >
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-xl macos-input-surface flex items-center justify-center shrink-0">
                        <WifiOff className="w-4 h-4 macos-accent-text" />
                      </div>
                      <span className="text-xs font-semibold macos-text-primary">
                        {t.settings.data.strictOfflineMode}
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      data-testid="toggle-strict-offline-mode"
                      aria-label={t.settings.data.strictOfflineMode}
                      checked={Boolean(settings.strictOfflineMode)}
                      onChange={(e) =>
                        updateSettings({ strictOfflineMode: e.target.checked })
                      }
                      className="w-4 h-4 macos-accent-control rounded cursor-pointer shrink-0"
                    />
                  </label>
                  <p className="text-[11px] macos-text-muted leading-relaxed pl-10">
                    {t.settings.data.strictOfflineHint}
                  </p>
                </div>

                {/* Universal Bookmark Migration & Backup Block */}
                <div
                  data-testid="settings-migration-card"
                  className="macos-card-surface p-4 rounded-2xl space-y-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl macos-input-surface flex items-center justify-center shrink-0">
                      <FolderInput className="w-4 h-4 macos-accent-text" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold macos-text-primary">
                        {t.settings.data.migrationCenterTitle}
                      </div>
                      <div className="text-[11px] macos-text-muted mt-0.5 leading-relaxed">
                        {t.settings.data.migrationCenterDesc}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="macos-input-surface p-3.5 rounded-xl flex flex-col justify-between gap-2.5">
                      <button
                        type="button"
                        data-testid="settings-browser-import-btn"
                        disabled={isReadingBrowser}
                        onClick={() => void handleDirectBrowserImport()}
                        className="macos-accent-bg w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-center shadow-sm cursor-pointer disabled:opacity-60"
                      >
                        <Compass className="w-4 h-4 shrink-0" />
                        <span>{t.migration.sourceBrowserBtn}</span>
                      </button>
                      <p className="text-[11px] macos-text-muted leading-relaxed">
                        {t.migration.sourceBrowserDesc}
                      </p>
                    </div>

                    <div className="macos-input-surface p-3.5 rounded-xl flex flex-col justify-between gap-2.5">
                      <label className="macos-card-surface macos-row-hover w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-center transition-colors cursor-pointer">
                        <Upload className="w-4 h-4 macos-accent-text shrink-0" />
                        <span>{t.migration.sourceFileBtn}</span>
                        <input
                          type="file"
                          data-testid="settings-migration-file-input"
                          accept=".json,.html,.htm,application/json,text/html"
                          onChange={(e) => handleImportFile(e, 'migration')}
                          className="hidden"
                        />
                      </label>
                      <p className="text-[11px] macos-text-muted leading-relaxed">
                        {t.migration.sourceFileDesc}
                      </p>
                    </div>
                  </div>

                  {browserImportMessage && (
                    <div
                      data-testid="settings-browser-import-notice"
                      className="flex items-start gap-2 text-xs text-amber-600 dark:text-amber-400 pt-0.5"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{browserImportMessage}</span>
                    </div>
                  )}
                </div>

                {/* Tier 1: File System Access API Auto-Backup to Disk */}
                <div
                  data-testid="settings-autobackup-card"
                  className="macos-card-surface p-4 rounded-2xl space-y-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl macos-input-surface flex items-center justify-center shrink-0">
                      <HardDrive className="w-4 h-4 macos-accent-text" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold macos-text-primary">
                          {t.settings.data.autoBackupTitle}
                        </span>
                        {autoBackupInfo.status === 'active' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            <Check className="w-3.5 h-3.5" />
                            <span>
                              {t.settings.data.autoBackupActive}
                              {autoBackupInfo.fileName ? ` · ${autoBackupInfo.fileName}` : ''}
                            </span>
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] macos-text-muted mt-1 leading-relaxed">
                        {t.settings.data.autoBackupHint}
                      </p>
                    </div>
                  </div>

                  {autoBackupInfo.status === 'unsupported' ? (
                    <p className="text-[11px] macos-text-muted">
                      {t.settings.data.autoBackupUnsupported}
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {autoBackupInfo.status === 'needs-permission' ? (
                          <button
                            type="button"
                            data-testid="autobackup-resume-btn"
                            onClick={() => void resumeAutoBackup()}
                            className="macos-accent-bg inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>{t.settings.data.autoBackupResume}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            data-testid="autobackup-choose-btn"
                            onClick={() => void pickAutoBackupFile()}
                            className="macos-input-surface macos-row-hover inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                          >
                            <HardDrive className="w-3.5 h-3.5 macos-accent-text" />
                            <span>
                              {autoBackupInfo.status === 'active'
                                ? t.settings.data.autoBackupChangeFile
                                : t.settings.data.autoBackupChoose}
                            </span>
                          </button>
                        )}

                        {(autoBackupInfo.status === 'active' ||
                          autoBackupInfo.status === 'needs-permission') && (
                          <button
                            type="button"
                            onClick={() => void disconnectAutoBackupFile()}
                            className="px-3 py-2 rounded-xl text-xs font-medium macos-text-muted hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          >
                            {t.settings.data.autoBackupDisconnect}
                          </button>
                        )}
                      </div>

                      {autoBackupInfo.status === 'needs-permission' && (
                        <span className="text-[11px] text-amber-600 dark:text-amber-400 font-medium">
                          {t.settings.data.autoBackupNeedsPermission}
                          {autoBackupInfo.fileName ? ` (${autoBackupInfo.fileName})` : ''}
                        </span>
                      )}

                      {autoBackupInfo.status === 'active' &&
                        autoBackupInfo.lastSavedAt && (
                          <span className="text-[11px] font-mono tabular-nums macos-text-muted">
                            {formatText(t.settings.data.autoBackupLastSaved, {
                              time: new Date(
                                autoBackupInfo.lastSavedAt
                              ).toLocaleTimeString(
                                getIntlLocaleForLanguage(settings.language),
                                {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  second: '2-digit',
                                }
                              ),
                            })}
                          </span>
                        )}
                    </div>
                  )}
                </div>

                {/* Tier 2: Browser Profile Sync (chrome.storage.sync) */}
                <div
                  data-testid="settings-browsersync-card"
                  className="macos-card-surface p-4 rounded-2xl flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl macos-input-surface flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-4 h-4 macos-accent-text" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold macos-text-primary">
                          {t.settings.data.browserSyncTitle}
                        </span>
                        {chromeSyncInfo.supported &&
                          chromeSyncInfo.status === 'synced' && (
                            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                              · {t.settings.data.browserSyncSynced}
                            </span>
                          )}
                      </div>
                      <p className="text-[11px] macos-text-muted mt-0.5 leading-relaxed">
                        {t.settings.data.browserSyncDesc}
                      </p>
                      {!chromeSyncInfo.supported && (
                        <p className="text-[11px] macos-text-muted mt-1">
                          {t.settings.data.browserSyncUnavailable}
                        </p>
                      )}
                      {chromeSyncInfo.status === 'quota-exceeded' && (
                        <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                          {t.settings.data.browserSyncQuota}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Tier 3: Portable All-in-One Export / Import / Reset */}
                <div className="macos-card-surface p-4 rounded-2xl space-y-3">
                  <div>
                    <div className="text-xs font-semibold macos-text-primary">
                      {t.settings.data.portableTitle}
                    </div>
                    <div className="text-[11px] macos-text-muted mt-0.5">
                      {t.settings.data.portableDesc}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl macos-accent-bg text-xs font-semibold shadow-sm transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t.settings.data.exportJson}</span>
                    </button>

                    <label className="macos-input-surface macos-row-hover inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{t.settings.data.importJson}</span>
                      <input
                        type="file"
                        data-testid="settings-portable-file-input"
                        accept=".json,.html,.htm,application/json,text/html"
                        onChange={(e) => handleImportFile(e, 'portable')}
                        className="hidden"
                      />
                    </label>

                    {importStatus === 'ok' && (
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                        <Check className="w-3.5 h-3.5" />{' '}
                        {t.settings.data.importedStatus}
                      </span>
                    )}
                    {importStatus === 'err' && (
                      <span
                        data-testid="settings-import-error"
                        className="inline-flex items-center gap-1 text-xs text-rose-600 dark:text-rose-400 font-medium"
                      >
                        <AlertCircle className="w-3.5 h-3.5" />{' '}
                        {importErrorText || t.settings.data.importErrorStatus}
                      </span>
                    )}
                  </div>

                  <div className="pt-3 border-t macos-border-subtle flex items-center justify-between">
                    {!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{t.settings.data.resetDefaults}</span>
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                          {t.settings.data.resetConfirm}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            resetToFactoryDefaults();
                            setConfirmReset(false);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          {t.settings.data.confirmYes}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="macos-input-surface macos-row-hover px-3 py-1.5 rounded-lg text-xs cursor-pointer"
                        >
                          {t.speedDial.cancel}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Chrome Extension Unpacked Build & Load Instructions */}
                <div className="macos-card-surface p-4 rounded-2xl space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <BrandLogo size={18} />
                    <span>{t.settings.data.extensionGuideTitle}</span>
                  </div>
                  <div className="space-y-1.5 text-xs macos-text-secondary leading-relaxed">
                    <p className="macos-input-surface font-mono text-[11px] px-2.5 py-1.5 rounded-lg">
                      {t.settings.data.extensionStep1}
                    </p>
                    <p>{t.settings.data.extensionStep2}</p>
                    <p>{t.settings.data.extensionStep3}</p>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 6: ABOUT & OTA UPDATES */}
            {activeTab === 'about' && <AboutUpdatesSection />}
          </div>
        </div>
      </div>
    </div>
  );
};

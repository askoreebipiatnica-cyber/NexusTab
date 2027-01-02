/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  Settings,
  Layers,
  FolderPlus,
  AlertTriangle,
  X,
  CheckCircle2,
  Globe,
  FolderInput,
  Trash2,
  Check,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import { AppProvider, useApp } from './state/AppContext';
import { formatText, SUPPORTED_LANGUAGES } from './i18n';
import { TRASH_WORKSPACE_ID } from './state/domain';
import { BookmarkTile, FolderTile, SpeedDialItem, Workspace } from './state/types';
import { SearchBar } from './components/speeddial/SearchBar';
import { WorkspaceBar } from './components/speeddial/WorkspaceBar';
import { SpeedDialGrid } from './components/speeddial/SpeedDialGrid';
import { WorkspaceLockScreen } from './components/workspaces/WorkspaceLockScreen';
import {
  WorkspacePinModal,
  WorkspacePinModalMode,
} from './components/workspaces/WorkspacePinModal';
import { BookmarkModal } from './components/speeddial/BookmarkModal';
import { FolderModal } from './components/speeddial/FolderModal';
import { ContextMenu, ContextMenuState } from './components/speeddial/ContextMenu';
import type { SettingsTabId } from './components/settings/SettingsModal';
import { UpdateBanner } from './components/UpdateBanner';
import { SessionRestoreBanner } from './components/SessionRestoreBanner';
import { ParsedImportBundle } from './import/importers';
import { ActiveWidgetsLayer } from './widgets/WidgetRegistry';
import { NexusLogo } from './components/brand/NexusLogo';
import { useStaticObstacleZone } from './components/layout/DesktopDraggable';
import { isSafeRasterDataUrl } from './platform/imageUtils';
import './content/tabSwitcher';
import { resolveCustomWallpaperLayers } from './utils/wallpaper';
import { MessengerDock } from './components/dock/MessengerDock';
import { MessengerEditorModal } from './components/dock/MessengerEditorModal';
import { DpiToggleButton } from './components/layout/DpiToggleButton';

const TabManagerDrawer = lazy(() =>
  import('./components/tabs/TabManagerDrawer').then((m) => ({
    default: m.TabManagerDrawer,
  }))
);
const SettingsModal = lazy(() =>
  import('./components/settings/SettingsModal').then((m) => ({
    default: m.SettingsModal,
  }))
);
const MigrationModal = lazy(() =>
  import('./components/import/MigrationModal').then((m) => ({
    default: m.MigrationModal,
  }))
);
const NexusRadio = lazy(() =>
  import('./components/radio/NexusRadio').then((m) => ({
    default: m.NexusRadio,
  }))
);
const VideoLoaderWidget = lazy(() =>
  import('./components/videoLoader/VideoLoaderWidget').then((m) => ({
    default: m.VideoLoaderWidget,
  }))
);

const NexusTabDesktop: React.FC = () => {
  const {
    state,
    t,
    isHydrated,
    hasFastCache,
    activeWorkspace,
    activeTheme,
    isWorkspaceCurrentlyLocked,
    updateSettings,
    deleteSpeedDialItem,
    emptyTrash,
    importBrowserBookmarksToDesktop,
    storageQuotaWarning,
    clearStorageQuotaWarning,
    syncRestoredNotice,
    dismissSyncRestoredNotice,
    workspaceMoveNotice,
    dismissWorkspaceMoveNotice,
    workspaceSecurityNotice,
    dismissWorkspaceSecurityNotice,
    directImportNotice,
    dismissDirectImportNotice,
  } = useApp();
  const { settings, messengerDock } = state;
  const isActiveWorkspaceLocked = isWorkspaceCurrentlyLocked(activeWorkspace.id);
  const isTrashWorkspace = activeWorkspace.id === TRASH_WORKSPACE_ID;

  const [bookmarkModalState, setBookmarkModalState] = useState<{
    isOpen: boolean;
    mode: 'add' | 'edit' | 'folder';
    initialBookmark?: BookmarkTile;
    folderId?: string;
  }>({
    isOpen: false,
    mode: 'add',
  });
  const [activeFolder, setActiveFolder] = useState<FolderTile | null>(null);
  const [isTabDrawerOpen, setIsTabDrawerOpen] = useState<boolean>(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [settingsInitialTab, setSettingsInitialTab] =
    useState<SettingsTabId>('appearance');
  const [migrationModalState, setMigrationModalState] = useState<{
    isOpen: boolean;
    initialBundle?: ParsedImportBundle | null;
  }>({
    isOpen: false,
    initialBundle: null,
  });
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [messengerEditorState, setMessengerEditorState] = useState<{
    isOpen: boolean;
    initialItemId?: string | null;
    initialCreateMode?: boolean;
  }>({
    isOpen: false,
    initialItemId: null,
    initialCreateMode: false,
  });

  const [isLangMenuOpen, setIsLangMenuOpen] = useState<boolean>(false);
  const [isImportingBrowser, setIsImportingBrowser] = useState<boolean>(false);
  const [pinModalState, setPinModalState] = useState<{
    isOpen: boolean;
    mode: WorkspacePinModalMode;
    workspace: Workspace | null;
  }>({
    isOpen: false,
    mode: 'protect',
    workspace: null,
  });

  useEffect(() => {
    if (isActiveWorkspaceLocked) {
      setActiveFolder(null);
      setBookmarkModalState((prev) =>
        prev.isOpen ? { ...prev, isOpen: false } : prev
      );
      setContextMenu(null);
    }
  }, [isActiveWorkspaceLocked, activeWorkspace.id]);

  // Register protected static top-corner zones for the anti-overlap collision engine
  const headerRef = useRef<HTMLElement | null>(null);
  const logoZoneRef = useRef<HTMLDivElement | null>(null);
  const actionsZoneRef = useRef<HTMLDivElement | null>(null);
  const langMenuRef = useRef<HTMLDivElement | null>(null);
  const showLogo = settings.showLogo !== false;

  useEffect(() => {
    if (!isLangMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setIsLangMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsLangMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isLangMenuOpen]);

  useStaticObstacleZone('static-brand-logo', logoZoneRef, showLogo);
  useStaticObstacleZone('static-top-actions', actionsZoneRef, true);

  const isMessengerDockVisible =
    messengerDock.showDock && messengerDock.items.some((i) => i.enabled);

  const hasValidCustomWallpaper =
    settings.wallpaperType === 'custom' &&
    isSafeRasterDataUrl(settings.customWallpaperDataUrl);

  const customWallpaperLayers = hasValidCustomWallpaper
    ? resolveCustomWallpaperLayers({
        fit: settings.wallpaperFit,
        blurPx: settings.wallpaperBlur,
        positionX: settings.wallpaperPositionX,
        positionY: settings.wallpaperPositionY,
        themeBackground: activeTheme.tokens.bgWallpaper,
      })
    : null;

  const isLightWallpaper =
    !hasValidCustomWallpaper &&
    ((settings.syncWallpaperWithTheme && activeTheme.contrast === 'light') ||
      (!settings.syncWallpaperWithTheme &&
        settings.wallpaperType === 'gradient' &&
        (settings.wallpaperId === 'sequoia-day' ||
          settings.wallpaperId === 'warm-paper')));

  const canRenderDesktop = isHydrated || hasFastCache;

  const handleDesktopContextMenu = (e: React.MouseEvent) => {
    if (!canRenderDesktop) return;
    e.preventDefault();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
    });
  };

  const handleItemContextMenu = useCallback(
    (e: React.MouseEvent, item: SpeedDialItem) => {
      e.preventDefault();
      setContextMenu({
        x: e.clientX,
        y: e.clientY,
        targetItem: item,
      });
    },
    []
  );

  const handleOpenAddBookmarkModal = useCallback(() => {
    setBookmarkModalState({
      isOpen: true,
      mode: 'add',
    });
  }, []);

  const handleEditBookmark = useCallback((bm: BookmarkTile) => {
    setBookmarkModalState({
      isOpen: true,
      mode: 'edit',
      initialBookmark: bm,
    });
  }, []);

  const handleOpenFolder = useCallback((folder: FolderTile) => {
    setActiveFolder(folder);
  }, []);

  return (
    <div
      onContextMenu={handleDesktopContextMenu}
      className={`relative min-h-screen w-full overflow-x-hidden flex flex-col justify-between ${
        !settings.animationsEnabled ? 'no-animations' : ''
      }`}
    >
      {/* Dynamic macOS Wallpaper Layer */}
      {hasValidCustomWallpaper && customWallpaperLayers ? (
        <div
          aria-hidden="true"
          data-testid="desktop-wallpaper-layer"
          data-wallpaper-fit={customWallpaperLayers.mode}
          className="fixed inset-0 -z-20 overflow-hidden select-none pointer-events-none"
          style={
            customWallpaperLayers.themeBackdropBackground
              ? { background: customWallpaperLayers.themeBackdropBackground }
              : undefined
          }
        >
          {customWallpaperLayers.showAmbientLayer &&
            customWallpaperLayers.ambientStyle && (
              <img
                src={settings.customWallpaperDataUrl}
                alt=""
                aria-hidden="true"
                draggable={false}
                data-testid="custom-wallpaper-ambient"
                className="absolute inset-0 w-full h-full pointer-events-none"
                style={customWallpaperLayers.ambientStyle}
              />
            )}
          <img
            src={settings.customWallpaperDataUrl}
            alt=""
            aria-hidden="true"
            draggable={false}
            data-testid="custom-wallpaper-foreground"
            className="relative w-full h-full pointer-events-none"
            style={customWallpaperLayers.foregroundStyle}
          />
        </div>
      ) : (
        <div
          aria-hidden="true"
          data-testid="desktop-wallpaper-layer"
          className="fixed inset-0 -z-20 overflow-hidden"
          style={{
            backgroundColor: 'var(--bg-wallpaper-color, #0f172a)',
            backgroundImage: 'var(--bg-wallpaper-image, var(--bg-wallpaper))',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
            filter:
              settings.wallpaperBlur > 0
                ? `blur(${settings.wallpaperBlur}px) scale(1.04)`
                : undefined,
          }}
        >
          {!(settings.wallpaperType === 'solid' && !settings.syncWallpaperWithTheme) && (
            <div
              aria-hidden="true"
              data-testid="desktop-aurora-layer"
              className={`aurora-mesh-veil${settings.animationsEnabled ? '' : ' aurora-mesh-veil--static'}`}
            />
          )}
        </div>
      )}

      {/* Adjustable Wallpaper Dimming Scrim */}
      <div
        aria-hidden="true"
        data-testid="desktop-wallpaper-dim"
        className="fixed inset-0 -z-10 pointer-events-none transition-opacity duration-200"
        style={{
          backgroundColor: isLightWallpaper
            ? `rgba(15, 23, 42, ${(settings.wallpaperDim * 0.25) / 100})`
            : `rgba(2, 6, 23, ${settings.wallpaperDim / 100})`,
        }}
      />

      {canRenderDesktop && (
        <>
          {/* Top Desktop Header Bar: Left Brand Emblem + Pinned Center Search & Clock + Right Quick Actions */}
          <header
            ref={headerRef}
            style={{ '--stagger-delay': '0ms' } as React.CSSProperties}
            className="stagger-section-enter w-full px-6 pt-4 pb-2 grid grid-cols-[1fr_auto] lg:grid-cols-[1fr_minmax(340px,660px)_1fr] items-start gap-x-4 gap-y-3 z-30 pointer-events-none"
          >
            <div className="pointer-events-auto justify-self-start order-1 pt-1">
              {showLogo && <NexusLogo containerRef={logoZoneRef} />}
            </div>

            <div className="w-full justify-self-center order-3 col-span-2 lg:order-2 lg:col-span-1">
              {(settings.showSearchBar || settings.showClock !== false) && (
                <SearchBar />
              )}
            </div>

            <div
              ref={actionsZoneRef}
              className="flex items-center gap-1.5 pointer-events-auto justify-self-end order-2 lg:order-3 pt-0.5"
            >
              {/* Quick Language Switcher */}
              <div ref={langMenuRef} className="relative shrink-0">
                <button
                  type="button"
                  data-testid="header-language-btn"
                  onClick={() => setIsLangMenuOpen((prev) => !prev)}
                  aria-label={t.settings.data.language}
                  aria-expanded={isLangMenuOpen}
                  className="macos-glass macos-row-hover h-9 inline-flex items-center gap-1.5 px-3 rounded-full text-xs font-medium tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Globe className="w-3.5 h-3.5 opacity-75 shrink-0" />
                  <span>{settings.language.toUpperCase()}</span>
                </button>

                {isLangMenuOpen && (
                  <div
                    data-testid="header-language-menu"
                    className="absolute right-0 top-full mt-2 w-44 macos-modal-surface rounded-xl p-1.5 shadow-2xl z-50"
                  >
                    {SUPPORTED_LANGUAGES.map((lang) => {
                      const isCurrent = settings.language === lang.code;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          data-testid={`header-lang-option-${lang.code}`}
                          onClick={() => {
                            updateSettings({ language: lang.code });
                            setIsLangMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            isCurrent ? 'macos-accent-bg' : 'macos-row-hover'
                          }`}
                        >
                          <span className="truncate">{lang.nativeLabel}</span>
                          {isCurrent && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {!isActiveWorkspaceLocked && !isTrashWorkspace && (
                <button
                  type="button"
                  onClick={() =>
                    setBookmarkModalState({
                      isOpen: true,
                      mode: 'folder',
                    })
                  }
                  aria-label={t.speedDial.createFolder}
                  title={t.speedDial.createFolder}
                  className="macos-glass macos-row-hover h-9 w-9 inline-flex items-center justify-center rounded-full transition-colors cursor-pointer shrink-0"
                >
                  <FolderPlus className="w-4 h-4 opacity-80" />
                </button>
              )}

              {settings.showTabManagerButton && (
                <button
                  type="button"
                  onClick={() => setIsTabDrawerOpen(true)}
                  aria-label={t.tabs.buttonLabel}
                  title={t.tabs.buttonLabel}
                  className="macos-glass macos-row-hover h-9 inline-flex items-center justify-center gap-1.5 px-3 rounded-full text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Layers className="w-4 h-4 opacity-80" />
                  <span className="hidden 2xl:inline">{t.tabs.buttonLabel}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setSettingsInitialTab('appearance');
                  setIsSettingsOpen(true);
                }}
                aria-label={t.settings.title}
                title={t.settings.title}
                className="macos-glass macos-row-hover h-9 w-9 inline-flex items-center justify-center rounded-full transition-colors cursor-pointer shrink-0"
              >
                <Settings className="w-4 h-4 opacity-80" />
              </button>
            </div>
          </header>

          {/* Main Speed Dial Content Area */}
          <main className="flex-1 flex flex-col items-center justify-start space-y-6 pt-4 pb-0">
        {/* Session Crash / Accidental Close Restore Prompt */}
        <SessionRestoreBanner />

        {/* Workspaces / Bookmark Groups Switcher */}
        <div
          style={{ '--stagger-delay': '45ms' } as React.CSSProperties}
          className="stagger-section-enter w-full px-4"
        >
          <WorkspaceBar
            onOpenPinModal={(mode, workspace) =>
              setPinModalState({
                isOpen: true,
                mode,
                workspace,
              })
            }
          />
        </div>

        {/* Active Workspace Subheader Bar Above Grid */}
        <div
          data-testid="workspace-subheader"
          style={{ '--stagger-delay': '85ms' } as React.CSSProperties}
          className="stagger-section-enter w-full max-w-5xl mx-auto px-4 pt-1 pb-2.5 border-b border-[var(--border-subtle)] flex flex-wrap items-end justify-between gap-4"
        >
          <div className="flex flex-col gap-1 min-w-0">
            <h2
              data-testid="workspace-subheader-title"
              className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] leading-none macos-desktop-text macos-label-shadow truncate inline-flex items-center gap-2"
            >
              {isActiveWorkspaceLocked && (
                <Lock className="w-4 h-4 shrink-0 opacity-85" aria-hidden="true" />
              )}
              <span>
                {isTrashWorkspace ? t.workspaces.trashName : activeWorkspace.name}
              </span>
            </h2>
            {!isActiveWorkspaceLocked && (
              <span className="text-[11px] font-normal macos-desktop-text-muted opacity-65 hidden sm:inline">
                {t.speedDial.workspaceSubheaderHint}
              </span>
            )}
          </div>

          {!isActiveWorkspaceLocked && (
            <div className="flex items-center gap-2 shrink-0">
              {isTrashWorkspace && activeWorkspace.items.length > 0 && (
                <button
                  type="button"
                  data-testid="empty-trash-btn"
                  onClick={emptyTrash}
                  className="macos-row-hover border border-rose-500/35 inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-medium text-rose-400 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t.workspaces.emptyTrashBtn}</span>
                </button>
              )}

              <button
                type="button"
                data-testid="subheader-import-browser-btn"
                disabled={isImportingBrowser}
                onClick={async () => {
                  setIsImportingBrowser(true);
                  try {
                    await importBrowserBookmarksToDesktop();
                  } finally {
                    setIsImportingBrowser(false);
                  }
                }}
                className="spatial-glass-pill inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <FolderInput className="w-3.5 h-3.5 opacity-80" />
                <span>{t.speedDial.importFromBrowserBtn}</span>
              </button>

              <button
                type="button"
                data-testid="subheader-add-bookmark-btn"
                onClick={() =>
                  setBookmarkModalState({
                    isOpen: true,
                    mode: 'add',
                  })
                }
                className="macos-accent-bg inline-flex items-center gap-1 h-8 px-4 rounded-full text-xs font-semibold shadow-sm hover:brightness-110 transition-all cursor-pointer whitespace-nowrap"
              >
                <span>{t.speedDial.addBtn}</span>
              </button>
            </div>
          )}
        </div>

        {/* Locked Workspace Screen OR Visual Bookmarks Grid (Speed Dial) */}
        {isActiveWorkspaceLocked ? (
          <WorkspaceLockScreen workspace={activeWorkspace} />
        ) : (
          <SpeedDialGrid
            onAddClick={handleOpenAddBookmarkModal}
            onEditBookmark={handleEditBookmark}
            onOpenFolder={handleOpenFolder}
            onItemContextMenu={handleItemContextMenu}
          />
        )}
      </main>

      {/* Optional Draggable Desktop Widgets Layer (ALL OFF BY DEFAULT) */}
      <ActiveWidgetsLayer />

      {/* Animated macOS Messenger Dock at Bottom-Center */}
      <MessengerDock
        onEditMessenger={(itemId) =>
          setMessengerEditorState({
            isOpen: true,
            initialItemId: itemId,
            initialCreateMode: false,
          })
        }
        onAddMessenger={() =>
          setMessengerEditorState({
            isOpen: true,
            initialItemId: null,
            initialCreateMode: true,
          })
        }
      />

      {/* Opposite Bottom-Left Quick Video & Suno Downloader (pinnable / movable) */}
      <Suspense fallback={null}>
        <VideoLoaderWidget />
      </Suspense>

      {/* Pinned Bottom-Right Local DPI Proxy Switch (127.0.0.1) & Nexus Radio */}
      <Suspense fallback={null}>
        <NexusRadio />
      </Suspense>
      <DpiToggleButton />

      {/* Storage Quota Exceeded Notification Toast */}
      {storageQuotaWarning && (
        <div
          role="alert"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 macos-glass-elevated px-4 py-2.5 rounded-2xl shadow-2xl border border-amber-500/40 dark:border-amber-400/40 flex items-center gap-2.5 text-xs font-medium"
        >
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>{t.app.storageQuotaWarning}</span>
          <button
            type="button"
            onClick={clearStorageQuotaWarning}
            aria-label={t.app.closeNotification}
            className="p-1 rounded-lg macos-row-hover cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Quiet Browser Sync Auto-Restore Notification */}
      {syncRestoredNotice && (
        <div
          role="status"
          data-testid="sync-restored-toast"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 macos-glass-elevated px-4 py-2.5 rounded-2xl shadow-2xl border border-emerald-500/35 dark:border-emerald-400/35 flex items-center gap-2.5 text-xs font-medium"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{t.settings.data.syncRestoredToast}</span>
          <button
            type="button"
            onClick={dismissSyncRestoredNotice}
            aria-label={t.speedDial.cancel}
            className="p-1 rounded-lg macos-row-hover cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Brief Workspace Item Move Toast */}
      {workspaceMoveNotice && (
        <div
          key={workspaceMoveNotice.id}
          role="status"
          data-testid="workspace-move-toast"
          className={`fixed left-1/2 -translate-x-1/2 z-50 macos-glass-elevated px-4 py-2.5 rounded-2xl shadow-2xl border border-[var(--accent)] flex items-center gap-2.5 text-xs font-medium ${
            isMessengerDockVisible ? 'bottom-[164px]' : 'bottom-12'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 macos-accent-text shrink-0" />
          <span>
            {formatText(t.workspaces.movedItemToast, {
              name: workspaceMoveNotice.targetWorkspaceName,
            })}
          </span>
          <button
            type="button"
            onClick={dismissWorkspaceMoveNotice}
            aria-label={t.app.closeNotification}
            className="p-1 rounded-lg macos-row-hover cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Brief Direct Tab / Bookmark Export Toast */}
      {directImportNotice && (
        <div
          key={directImportNotice.id}
          role="status"
          data-testid="direct-import-toast"
          className={`fixed left-1/2 -translate-x-1/2 z-50 macos-glass-elevated px-4 py-2.5 rounded-2xl shadow-2xl border border-[var(--accent)] flex items-center gap-2.5 text-xs font-medium ${
            isMessengerDockVisible ? 'bottom-[164px]' : 'bottom-12'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 macos-accent-text shrink-0" />
          <span>{directImportNotice.message}</span>
          <button
            type="button"
            onClick={dismissDirectImportNotice}
            aria-label={t.app.closeNotification}
            className="p-1 rounded-lg macos-row-hover cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Workspace Security / Lock Guard Notification Toast */}
      {workspaceSecurityNotice && (
        <div
          key={workspaceSecurityNotice.id}
          role="alert"
          data-testid="workspace-security-toast"
          className={`fixed left-1/2 -translate-x-1/2 z-50 macos-glass-elevated px-4 py-2.5 rounded-2xl shadow-2xl border border-amber-500/45 flex items-center gap-2.5 text-xs font-medium ${
            isMessengerDockVisible ? 'bottom-[164px]' : 'bottom-12'
          }`}
        >
          <ShieldAlert className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
          <span>{workspaceSecurityNotice.message}</span>
          <button
            type="button"
            onClick={dismissWorkspaceSecurityNotice}
            aria-label={t.app.closeNotification}
            className="p-1 rounded-lg macos-row-hover cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Quiet OTA GitHub Update Notification Banner */}
      <UpdateBanner
        onOpenDetails={() => {
          setSettingsInitialTab('about');
          setIsSettingsOpen(true);
        }}
      />

      {/* Quiet Drag-and-Drop Folder Hint Footer */}
      {!isActiveWorkspaceLocked && (
        <footer
          className={`w-full px-6 text-center text-[11px] macos-desktop-text-muted select-none ${
            isMessengerDockVisible ? 'pb-40 pt-1' : 'py-3'
          }`}
        >
          {t.speedDial.dropToFolderHint}
        </footer>
      )}

      {/* Modals & Drawers */}
      <WorkspacePinModal
        isOpen={pinModalState.isOpen}
        mode={pinModalState.mode}
        workspace={pinModalState.workspace}
        onClose={() =>
          setPinModalState((prev) => ({ ...prev, isOpen: false }))
        }
      />
      <BookmarkModal
        isOpen={bookmarkModalState.isOpen}
        mode={bookmarkModalState.mode}
        initialBookmark={bookmarkModalState.initialBookmark}
        folderId={bookmarkModalState.folderId}
        onClose={() =>
          setBookmarkModalState((prev) => ({ ...prev, isOpen: false }))
        }
      />

      <FolderModal
        folder={activeFolder}
        onClose={() => setActiveFolder(null)}
        onEditBookmark={(bm, folderId) =>
          setBookmarkModalState({
            isOpen: true,
            mode: 'edit',
            initialBookmark: bm,
            folderId,
          })
        }
      />

      {isTabDrawerOpen && (
        <Suspense fallback={null}>
          <TabManagerDrawer
            isOpen={isTabDrawerOpen}
            onClose={() => setIsTabDrawerOpen(false)}
          />
        </Suspense>
      )}

      {isSettingsOpen && (
        <Suspense fallback={null}>
          <SettingsModal
            isOpen={isSettingsOpen}
            initialTab={settingsInitialTab}
            onClose={() => setIsSettingsOpen(false)}
            onOpenMigrationCenter={(initialBundle) =>
              setMigrationModalState({
                isOpen: true,
                initialBundle: initialBundle ?? null,
              })
            }
            onOpenMessengerEditor={(itemId) => {
              setMessengerEditorState({
                isOpen: true,
                initialItemId: itemId,
                initialCreateMode: false,
              });
            }}
            onOpenAddMessenger={() => {
              setMessengerEditorState({
                isOpen: true,
                initialItemId: null,
                initialCreateMode: true,
              });
            }}
          />
        </Suspense>
      )}

      {migrationModalState.isOpen && (
        <Suspense fallback={null}>
          <MigrationModal
            isOpen={migrationModalState.isOpen}
            initialBundle={migrationModalState.initialBundle}
            onClose={() =>
              setMigrationModalState({ isOpen: false, initialBundle: null })
            }
          />
        </Suspense>
      )}

      <MessengerEditorModal
        isOpen={messengerEditorState.isOpen}
        initialItemId={messengerEditorState.initialItemId}
        initialCreateMode={messengerEditorState.initialCreateMode}
        onClose={() =>
          setMessengerEditorState((prev) => ({ ...prev, isOpen: false }))
        }
      />

      <ContextMenu
        menu={contextMenu}
        onClose={() => setContextMenu(null)}
        onAddBookmark={() =>
          setBookmarkModalState({ isOpen: true, mode: 'add' })
        }
        onAddFolder={() =>
          setBookmarkModalState({ isOpen: true, mode: 'folder' })
        }
        onEditItem={(item) => {
          if (item.type === 'bookmark') {
            setBookmarkModalState({
              isOpen: true,
              mode: 'edit',
              initialBookmark: item,
            });
          } else {
            setActiveFolder(item);
          }
        }}
        onDeleteItem={(item) => deleteSpeedDialItem(item.id)}
        onOpenTabsDrawer={() => setIsTabDrawerOpen(true)}
        onOpenSettings={() => {
          setSettingsInitialTab('appearance');
          setIsSettingsOpen(true);
        }}
      />
        </>
      )}
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <NexusTabDesktop />
    </AppProvider>
  );
}

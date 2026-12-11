/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from 'react';
import {
  Settings,
  Layers,
  FolderPlus,
  AlertTriangle,
  X,
  CheckCircle2,
} from 'lucide-react';
import { AppProvider, useApp } from './state/AppContext';
import { formatText } from './i18n';
import { BookmarkTile, FolderTile, SpeedDialItem } from './state/types';
import { SearchBar } from './components/speeddial/SearchBar';
import { WorkspaceBar } from './components/speeddial/WorkspaceBar';
import { SpeedDialGrid } from './components/speeddial/SpeedDialGrid';
import { BookmarkModal } from './components/speeddial/BookmarkModal';
import { FolderModal } from './components/speeddial/FolderModal';
import { ContextMenu, ContextMenuState } from './components/speeddial/ContextMenu';
import { TabManagerDrawer } from './components/tabs/TabManagerDrawer';
import { SettingsModal, SettingsTabId } from './components/settings/SettingsModal';
import { MigrationModal } from './components/import/MigrationModal';
import { UpdateBanner } from './components/UpdateBanner';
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

const NexusTabDesktop: React.FC = () => {
  const {
    state,
    t,
    activeTheme,
    deleteSpeedDialItem,
    storageQuotaWarning,
    clearStorageQuotaWarning,
    syncRestoredNotice,
    dismissSyncRestoredNotice,
    workspaceMoveNotice,
    dismissWorkspaceMoveNotice,
    directImportNotice,
    dismissDirectImportNotice,
  } = useApp();
  const { settings, messengerDock } = state;

  const [searchQuery, setSearchQuery] = useState<string>('');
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

  // Register protected static top-corner zones for the anti-overlap collision engine
  const logoZoneRef = useRef<HTMLDivElement | null>(null);
  const actionsZoneRef = useRef<HTMLDivElement | null>(null);
  const showLogo = settings.showLogo !== false;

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

  const handleDesktopContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
    });
  };

  const handleItemContextMenu = (e: React.MouseEvent, item: SpeedDialItem) => {
    e.preventDefault();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      targetItem: item,
    });
  };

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
            background: 'var(--bg-wallpaper)',
            filter:
              settings.wallpaperBlur > 0
                ? `blur(${settings.wallpaperBlur}px) scale(1.04)`
                : undefined,
          }}
        />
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

      {/* Top Desktop Header Bar: Left Brand Emblem + Right Quick Actions */}
      <header className="w-full px-6 pt-4 pb-2 flex items-center justify-between gap-4 z-20 pointer-events-none">
        <div className="pointer-events-auto">
          {showLogo && <NexusLogo containerRef={logoZoneRef} />}
        </div>

        <div
          ref={actionsZoneRef}
          className="flex items-center gap-2 pointer-events-auto"
        >
          <button
            type="button"
            onClick={() =>
              setBookmarkModalState({
                isOpen: true,
                mode: 'folder',
              })
            }
            aria-label={t.speedDial.createFolder}
            className="macos-glass macos-row-hover inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">{t.speedDial.createFolder}</span>
          </button>

          {settings.showTabManagerButton && (
            <button
              type="button"
              onClick={() => setIsTabDrawerOpen(true)}
              aria-label={t.tabs.buttonLabel}
              className="macos-glass macos-row-hover inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Layers className="w-3.5 h-3.5 macos-accent-text" />
              <span>{t.tabs.buttonLabel}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setSettingsInitialTab('appearance');
              setIsSettingsOpen(true);
            }}
            aria-label={t.settings.title}
            className="macos-glass macos-row-hover p-2.5 rounded-2xl transition-colors cursor-pointer shrink-0"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Freely Draggable Spotlight Search Bar (Default: Top-Center at top: 16px) */}
      {settings.showSearchBar && (
        <SearchBar
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
        />
      )}

      {/* Main Speed Dial Content Area (automatically reserves bottom padding for Messenger Dock) */}
      <main
        className={`flex-1 flex flex-col items-center justify-center pt-4 space-y-5 ${
          isMessengerDockVisible ? 'pb-24' : 'pb-4'
        }`}
      >
        {/* Workspaces / Bookmark Groups Switcher */}
        <div className="w-full px-4">
          <WorkspaceBar />
        </div>

        {/* Visual Bookmarks Grid (Speed Dial) */}
        <SpeedDialGrid
          searchQuery={searchQuery}
          onAddClick={() =>
            setBookmarkModalState({
              isOpen: true,
              mode: 'add',
            })
          }
          onEditBookmark={(bm) =>
            setBookmarkModalState({
              isOpen: true,
              mode: 'edit',
              initialBookmark: bm,
            })
          }
          onOpenFolder={(folder) => setActiveFolder(folder)}
          onItemContextMenu={handleItemContextMenu}
        />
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

      {/* Pinned Bottom-Right Local DPI Proxy Switch (127.0.0.1) */}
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

      {/* Quiet OTA GitHub Update Notification Banner */}
      <UpdateBanner
        onOpenDetails={() => {
          setSettingsInitialTab('about');
          setIsSettingsOpen(true);
        }}
      />

      {/* Quiet Drag-and-Drop Folder Hint Footer */}
      <footer
        className={`w-full px-6 text-center text-[11px] macos-desktop-text-muted select-none ${
          isMessengerDockVisible ? 'pb-32 pt-1' : 'py-3'
        }`}
      >
        {t.speedDial.dropToFolderHint}
      </footer>

      {/* Modals & Drawers */}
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

      <TabManagerDrawer
        isOpen={isTabDrawerOpen}
        onClose={() => setIsTabDrawerOpen(false)}
      />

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

      <MigrationModal
        isOpen={migrationModalState.isOpen}
        initialBundle={migrationModalState.initialBundle}
        onClose={() =>
          setMigrationModalState({ isOpen: false, initialBundle: null })
        }
      />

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

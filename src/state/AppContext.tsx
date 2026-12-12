import React, {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useCallback,
} from 'react';
import {
  AppSettings,
  BookmarkTile,
  CurrencyWidgetConfig,
  FolderTile,
  MessengerDockConfig,
  MessengerDockItem,
  NexusAppState,
  NoteItem,
  SpeedDialItem,
  WeatherFloatingPosition,
  WeatherWidgetConfig,
  WidgetId,
  Workspace,
} from './types';
import { FloatingElementId } from './layoutCollision';
import {
  createDefaultAppState,
  createDefaultMessengerDockConfig,
  getDefaultPresetMessenger,
} from './defaultState';
import {
  createEmptySkeletonAppState,
  loadAppState,
  parseAndSanitizeAppState,
  readFastCacheState,
  saveAppState,
} from '../platform/storage';
import { getDictionary, TranslationDict } from '../i18n';
import {
  applySpeedDialItemsOrder,
  deleteOrTrashSpeedDialItem,
  emptyTrashWorkspace,
  ensureTrashWorkspace,
  extractBookmarkFromFolder,
  WALLPAPER_PRESETS,
  mergeItemsIntoFolder,
  moveSpeedDialItemToWorkspace,
  reorderSpeedDialItems,
  restoreItemFromTrash,
  sanitizeHttpUrl,
  TRASH_WORKSPACE_ID,
} from './domain';
import {
  applyAtomicThemeSettings,
  resolveConcreteTheme,
  ThemeDefinition,
} from '../themes/themes';
import { applyThemeCssVariablesToDocument } from '../themes/applyTheme';
import {
  AUTO_BACKUP_DEBOUNCE_MS,
  AutoBackupStateInfo,
  disconnectAutoBackup,
  getAutoBackupInfo,
  isFileSystemBackupSupported,
  pickAutoBackupFileAndWrite,
  resumeAutoBackupPermissionAndWrite,
  writeAutoBackupSilent,
} from '../storage/autoBackup';
import {
  hasChromeSyncStorage,
  pullFresherStateFromChromeSync,
  pushStateToChromeSync,
} from '../storage/chromeSync';
import {
  checkForUpdates,
  dismissUpdateVersion,
  getCurrentExtensionVersion,
  loadUpdateCache,
  UpdateCheckResult,
} from '../services/updateChecker';
import {
  importOpenTabsToActiveWorkspace,
  importParsedBookmarksDirectToActiveWorkspace,
  requestAndReadBrowserBookmarks,
} from '../import/importers';
import { formatText } from '../i18n';
import { generateUniqueId } from '../utils/id';

export const computeUpdatedSettings = applyAtomicThemeSettings;

export interface ChromeSyncStatusInfo {
  supported: boolean;
  status: 'idle' | 'synced' | 'quota-exceeded';
  lastSyncedAt: number | null;
}

interface AppContextValue {
  state: NexusAppState;
  t: TranslationDict;
  isHydrated: boolean;
  hasFastCache: boolean;
  storageQuotaWarning: boolean;
  clearStorageQuotaWarning: () => void;
  activeWorkspace: Workspace;
  activeTheme: ThemeDefinition;
  updateSettings: (partial: Partial<AppSettings>) => void;
  setActiveWorkspace: (workspaceId: string) => void;
  addWorkspace: (name: string) => void;
  renameWorkspace: (workspaceId: string, name: string) => void;
  deleteWorkspace: (workspaceId: string) => void;
  addBookmark: (title: string, url: string, customIcon?: string, workspaceId?: string) => void;
  updateBookmark: (
    bookmarkId: string,
    updates: { title: string; url: string; customIcon?: string },
    folderId?: string
  ) => void;
  deleteSpeedDialItem: (itemId: string, folderId?: string) => void;
  restoreFromTrash: (itemId: string, targetWorkspaceId?: string) => void;
  emptyTrash: () => void;
  createFolder: (title: string, initialBookmarks?: BookmarkTile[]) => void;
  renameFolder: (folderId: string, newTitle: string) => void;
  reorderItems: (sourceId: string, targetId: string) => void;
  commitWorkspaceItemsOrder: (orderedIds: ReadonlyArray<string>) => void;
  groupItemsIntoFolder: (sourceId: string, targetId: string) => void;
  removeBookmarkFromFolder: (folderId: string, bookmarkId: string) => void;
  draggingSpeedDialItemId: string | null;
  getDraggingSpeedDialItemId: () => string | null;
  setDraggingSpeedDialItemId: (itemId: string | null) => void;
  hoveredWorkspaceDropId: string | null;
  setHoveredWorkspaceDropId: (workspaceId: string | null) => void;
  moveItemToWorkspace: (itemId: string, targetWorkspaceId: string) => boolean;
  workspaceMoveNotice: { targetWorkspaceName: string; id: number } | null;
  dismissWorkspaceMoveNotice: () => void;
  toggleWidget: (widgetId: WidgetId, forceState?: boolean) => void;
  updateWidgetOpacity: (opacity: number) => void;
  updateWeatherConfig: (partial: Partial<WeatherWidgetConfig>) => void;
  updateNotes: (notes: NoteItem[]) => void;
  updateCalculatorHistory: (history: string[]) => void;
  updateCurrencyConfig: (partial: Partial<CurrencyWidgetConfig>) => void;
  updateElementPosition: (
    id: FloatingElementId,
    pos: WeatherFloatingPosition | null
  ) => void;
  resetAllElementPositions: () => void;
  updateMessengerDock: (
    partial: Partial<Pick<MessengerDockConfig, 'showDock' | 'dockSize'>>
  ) => void;
  updateMessengerItem: (id: string, updates: Partial<MessengerDockItem>) => void;
  addMessengerItem: (item: Omit<MessengerDockItem, 'id'>) => string;
  deleteMessengerItem: (id: string) => void;
  moveMessengerItem: (id: string, direction: 'left' | 'right') => void;
  reorderMessengerItems: (sourceId: string, targetId: string) => void;
  resetMessengerItemToDefault: (id: string) => void;
  resetMessengerDockToDefaults: () => void;
  importFullState: (jsonString: string) => boolean;
  applyImportedState: (nextState: NexusAppState) => void;
  resetToFactoryDefaults: () => void;
  autoBackupInfo: AutoBackupStateInfo;
  pickAutoBackupFile: () => Promise<void>;
  resumeAutoBackup: () => Promise<void>;
  disconnectAutoBackupFile: () => Promise<void>;
  chromeSyncInfo: ChromeSyncStatusInfo;
  syncRestoredNotice: boolean;
  dismissSyncRestoredNotice: () => void;
  updateStatus: UpdateCheckResult | null;
  isCheckingUpdates: boolean;
  checkUpdatesNow: () => Promise<UpdateCheckResult>;
  dismissAvailableUpdate: (version: string) => Promise<void>;
  directImportNotice: { message: string; id: number } | null;
  dismissDirectImportNotice: () => void;
  exportOpenTabsToDesktop: (
    tabs: ReadonlyArray<{ title: string; url: string }>
  ) => {
    addedCount: number;
    skippedDuplicatesCount: number;
    skippedSystemCount: number;
  };
  importBrowserBookmarksToDesktop: () => Promise<{
    status: 'ok' | 'permission_denied' | 'unsupported_env' | 'error';
    bookmarksAdded: number;
    foldersAdded: number;
    duplicatesSkipped: number;
    message?: string;
  }>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [initialBoot] = useState<{ fastState: NexusAppState | null }>(() => ({
    fastState: readFastCacheState(),
  }));
  const hasFastCache = initialBoot.fastState !== null;
  const [state, setState] = useState<NexusAppState>(
    () => initialBoot.fastState ?? createEmptySkeletonAppState()
  );
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const [storageQuotaWarning, setStorageQuotaWarning] = useState<boolean>(false);
  const [syncRestoredNotice, setSyncRestoredNotice] = useState<boolean>(false);
  const [draggingSpeedDialItemId, setDraggingSpeedDialItemIdState] = useState<string | null>(null);
  const draggingSpeedDialItemIdRef = useRef<string | null>(null);
  const setDraggingSpeedDialItemId = useCallback((itemId: string | null) => {
    draggingSpeedDialItemIdRef.current = itemId;
    setDraggingSpeedDialItemIdState(itemId);
  }, []);
  const getDraggingSpeedDialItemId = useCallback(
    () => draggingSpeedDialItemIdRef.current,
    []
  );
  const [hoveredWorkspaceDropId, setHoveredWorkspaceDropId] = useState<string | null>(null);
  const [workspaceMoveNotice, setWorkspaceMoveNotice] = useState<{
    targetWorkspaceName: string;
    id: number;
  } | null>(null);
  const workspaceMoveTimerRef = useRef<number | null>(null);
  const [directImportNotice, setDirectImportNotice] = useState<{
    message: string;
    id: number;
  } | null>(null);
  const directImportTimerRef = useRef<number | null>(null);
  const stateRef = useRef<NexusAppState>(state);
  stateRef.current = state;

  useEffect(() => {
    return () => {
      if (workspaceMoveTimerRef.current !== null) {
        window.clearTimeout(workspaceMoveTimerRef.current);
      }
      if (directImportTimerRef.current !== null) {
        window.clearTimeout(directImportTimerRef.current);
      }
    };
  }, []);
  const [autoBackupInfo, setAutoBackupInfo] = useState<AutoBackupStateInfo>(() => ({
    status: isFileSystemBackupSupported() ? 'unconfigured' : 'unsupported',
    fileName: null,
    lastSavedAt: null,
  }));
  const [chromeSyncInfo, setChromeSyncInfo] = useState<ChromeSyncStatusInfo>(() => ({
    supported: hasChromeSyncStorage(),
    status: 'idle',
    lastSyncedAt: null,
  }));
  const [updateStatus, setUpdateStatus] = useState<UpdateCheckResult | null>(null);
  const [isCheckingUpdates, setIsCheckingUpdates] = useState<boolean>(false);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return true;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemPrefersDark(media.matches);
    const listener = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const loaded = await loadAppState();
      if (!mounted) return;

      const loadedUpdatedAt = loaded.updatedAt ?? 0;
      const currentUpdatedAt = hasFastCache ? stateRef.current.updatedAt ?? 0 : 0;
      const effectiveLocalUpdatedAt = Math.max(loadedUpdatedAt, currentUpdatedAt);

      const syncResult = await pullFresherStateFromChromeSync(effectiveLocalUpdatedAt);
      if (!mounted) return;

      if (syncResult.restored && syncResult.state) {
        const baseLocal =
          currentUpdatedAt > loadedUpdatedAt ? stateRef.current : loaded;
        const mergedState: NexusAppState = {
          ...syncResult.state,
          workspaces: ensureTrashWorkspace(syncResult.state.workspaces),
          settings: {
            ...syncResult.state.settings,
            // Preserve local custom wallpaper if one exists locally
            ...(baseLocal.settings.wallpaperType === 'custom' &&
            baseLocal.settings.customWallpaperDataUrl
              ? {
                  wallpaperType: 'custom' as const,
                  customWallpaperDataUrl: baseLocal.settings.customWallpaperDataUrl,
                }
              : {}),
          },
        };
        setState(mergedState);
        setSyncRestoredNotice(true);
        void saveAppState(mergedState);
      } else if (currentUpdatedAt <= loadedUpdatedAt) {
        setState({
          ...loaded,
          workspaces: ensureTrashWorkspace(loaded.workspaces),
        });
      }

      const backupStatus = await getAutoBackupInfo();
      if (mounted) {
        setAutoBackupInfo(backupStatus);
        setIsHydrated(true);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    let mounted = true;
    if (state.settings.strictOfflineMode) {
      void loadUpdateCache().then((cache) => {
        if (!mounted) return;
        setUpdateStatus({
          status: 'offline-blocked',
          currentVersion: getCurrentExtensionVersion(),
          hasUpdate: false,
          latestRelease: cache.latestRelease,
          lastCheckedAt: cache.lastCheckedAt,
          dismissedVersion: cache.dismissedVersion,
        });
      });
      return () => {
        mounted = false;
      };
    }

    void checkForUpdates(false, { strictOfflineMode: false }).then((result) => {
      if (mounted) {
        setUpdateStatus(result);
      }
    });

    return () => {
      mounted = false;
    };
  }, [isHydrated, state.settings.strictOfflineMode]);

  useEffect(() => {
    if (!isHydrated) return;

    saveAppState(state).then((res) => {
      if (res.quotaExceeded) {
        setStorageQuotaWarning(true);
      }
    });

    if (!state.updatedAt || state.updatedAt <= 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      void writeAutoBackupSilent(state).then((info) => {
        setAutoBackupInfo((prev) => {
          if (info.status === 'active') return info;
          if (info.status === 'needs-permission' || info.status === 'error') {
            return { ...info, lastSavedAt: prev.lastSavedAt };
          }
          return prev.status === info.status ? prev : info;
        });
      });

      if (hasChromeSyncStorage()) {
        void pushStateToChromeSync(state, state.updatedAt).then((res) => {
          if (res.ok) {
            setChromeSyncInfo({
              supported: true,
              status: 'synced',
              lastSyncedAt: Date.now(),
            });
          } else if (res.quotaExceeded) {
            setChromeSyncInfo((prev) => ({
              ...prev,
              supported: true,
              status: 'quota-exceeded',
            }));
          }
        });
      }
    }, AUTO_BACKUP_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
    };
  }, [state, isHydrated]);

  const mutateState = useCallback(
    (updater: (prev: NexusAppState) => NexusAppState) => {
      setState((prev) => ({
        ...updater(prev),
        updatedAt: Date.now(),
      }));
    },
    []
  );

  const clearStorageQuotaWarning = useCallback(() => {
    setStorageQuotaWarning(false);
  }, []);

  const dismissSyncRestoredNotice = useCallback(() => {
    setSyncRestoredNotice(false);
  }, []);

  const activeTheme = resolveConcreteTheme(state.settings.theme, systemPrefersDark);

  // Synchronously apply theme CSS tokens and <html lang> before browser paint
  useLayoutEffect(() => {
    if (!isHydrated && !hasFastCache) return;
    applyThemeCssVariablesToDocument(activeTheme, state.settings);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = state.settings.language;
    }
  }, [activeTheme, state.settings, isHydrated, hasFastCache]);

  const activeWorkspace =
    state.workspaces.find((w) => w.id === state.activeWorkspaceId) || state.workspaces[0];

  const updateActiveWorkspaceItems = useCallback(
    (updater: (items: SpeedDialItem[]) => SpeedDialItem[], targetWsId?: string) => {
      mutateState((prev) => {
        const wsId = targetWsId || prev.activeWorkspaceId;
        return {
          ...prev,
          workspaces: prev.workspaces.map((ws) =>
            ws.id === wsId ? { ...ws, items: updater(ws.items) } : ws
          ),
        };
      });
    },
    [mutateState]
  );

  const updateSettings = useCallback(
    (partial: Partial<AppSettings>) => {
      mutateState((prev) => {
        const nextSettings = computeUpdatedSettings(
          prev.settings,
          partial,
          systemPrefersDark
        );
        const nextTheme = resolveConcreteTheme(nextSettings.theme, systemPrefersDark);
        applyThemeCssVariablesToDocument(nextTheme, nextSettings);
        return {
          ...prev,
          settings: nextSettings,
        };
      });
    },
    [mutateState, systemPrefersDark]
  );

  const setActiveWorkspace = useCallback(
    (workspaceId: string) => {
      mutateState((prev) => ({
        ...prev,
        activeWorkspaceId: workspaceId,
      }));
    },
    [mutateState]
  );

  const addWorkspace = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (!clean) return;
      const newWs: Workspace = {
        id: generateUniqueId('ws'),
        name: clean,
        icon: 'folder',
        items: [],
      };
      mutateState((prev) => ({
        ...prev,
        workspaces: [...prev.workspaces, newWs],
        activeWorkspaceId: newWs.id,
      }));
    },
    [mutateState]
  );

  const renameWorkspace = useCallback(
    (workspaceId: string, name: string) => {
      if (workspaceId === TRASH_WORKSPACE_ID) return;
      const clean = name.trim();
      if (!clean) return;
      mutateState((prev) => ({
        ...prev,
        workspaces: prev.workspaces.map((ws) =>
          ws.id === workspaceId ? { ...ws, name: clean } : ws
        ),
      }));
    },
    [mutateState]
  );

  const deleteWorkspace = useCallback(
    (workspaceId: string) => {
      if (workspaceId === TRASH_WORKSPACE_ID) return;
      mutateState((prev) => {
        const nonTrash = prev.workspaces.filter((ws) => ws.id !== TRASH_WORKSPACE_ID);
        if (nonTrash.length <= 1) return prev;
        const filtered = prev.workspaces.filter((ws) => ws.id !== workspaceId);
        const nextActive =
          prev.activeWorkspaceId === workspaceId ? filtered[0].id : prev.activeWorkspaceId;
        return {
          ...prev,
          workspaces: filtered,
          activeWorkspaceId: nextActive,
        };
      });
    },
    [mutateState]
  );

  const addBookmark = useCallback(
    (title: string, url: string, customIcon?: string, workspaceId?: string) => {
      const safeUrl = sanitizeHttpUrl(url);
      if (!safeUrl) return;
      const newBookmark: BookmarkTile = {
        id: generateUniqueId('bm'),
        type: 'bookmark',
        title: title.trim() || safeUrl,
        url: safeUrl,
        customIcon: customIcon || undefined,
        iconMode: customIcon ? 'custom' : 'auto',
      };
      updateActiveWorkspaceItems((items) => [...items, newBookmark], workspaceId);
    },
    [updateActiveWorkspaceItems]
  );

  const updateBookmark = useCallback(
    (
      bookmarkId: string,
      updates: { title: string; url: string; customIcon?: string },
      folderId?: string
    ) => {
      const safeUrl = sanitizeHttpUrl(updates.url);
      if (!safeUrl) return;
      updateActiveWorkspaceItems((items) =>
        items.map((item) => {
          if (folderId && item.id === folderId && item.type === 'folder') {
            return {
              ...item,
              children: item.children.map((child) =>
                child.id === bookmarkId
                  ? {
                      ...child,
                      title: updates.title.trim() || safeUrl,
                      url: safeUrl,
                      customIcon: updates.customIcon,
                      iconMode: updates.customIcon ? 'custom' : 'auto',
                    }
                  : child
              ),
            };
          }
          if (!folderId && item.id === bookmarkId && item.type === 'bookmark') {
            return {
              ...item,
              title: updates.title.trim() || safeUrl,
              url: safeUrl,
              customIcon: updates.customIcon,
              iconMode: updates.customIcon ? 'custom' : 'auto',
            };
          }
          return item;
        })
      );
    },
    [updateActiveWorkspaceItems]
  );

  const deleteSpeedDialItem = useCallback(
    (itemId: string, folderId?: string) => {
      mutateState((prev) => ({
        ...prev,
        workspaces: deleteOrTrashSpeedDialItem(
          prev.workspaces,
          prev.activeWorkspaceId,
          itemId,
          folderId
        ),
      }));
    },
    [mutateState]
  );

  const restoreFromTrash = useCallback(
    (itemId: string, targetWorkspaceId?: string) => {
      mutateState((prev) => ({
        ...prev,
        workspaces: restoreItemFromTrash(prev.workspaces, itemId, targetWorkspaceId),
      }));
    },
    [mutateState]
  );

  const emptyTrash = useCallback(() => {
    mutateState((prev) => ({
      ...prev,
      workspaces: emptyTrashWorkspace(prev.workspaces),
    }));
  }, [mutateState]);

  const createFolder = useCallback(
    (title: string, initialBookmarks: BookmarkTile[] = []) => {
      const folder: FolderTile = {
        id: generateUniqueId('folder'),
        type: 'folder',
        title: title.trim() || getDictionary(state.settings.language).speedDial.createFolderTitle,
        children: initialBookmarks,
      };
      updateActiveWorkspaceItems((items) => [...items, folder]);
    },
    [updateActiveWorkspaceItems, state.settings.language]
  );

  const renameFolder = useCallback(
    (folderId: string, newTitle: string) => {
      const clean = newTitle.trim();
      if (!clean) return;
      updateActiveWorkspaceItems((items) =>
        items.map((item) =>
          item.id === folderId && item.type === 'folder' ? { ...item, title: clean } : item
        )
      );
    },
    [updateActiveWorkspaceItems]
  );

  const reorderItems = useCallback(
    (sourceId: string, targetId: string) => {
      updateActiveWorkspaceItems((items) => reorderSpeedDialItems(items, sourceId, targetId));
    },
    [updateActiveWorkspaceItems]
  );

  const commitWorkspaceItemsOrder = useCallback(
    (orderedIds: ReadonlyArray<string>) => {
      mutateState((prev) => {
        const wsId = prev.activeWorkspaceId;
        const currentWs = prev.workspaces.find((ws) => ws.id === wsId);
        if (!currentWs) return prev;
        const nextItems = applySpeedDialItemsOrder(currentWs.items, orderedIds);
        if (nextItems === currentWs.items) return prev;
        return {
          ...prev,
          workspaces: prev.workspaces.map((ws) =>
            ws.id === wsId ? { ...ws, items: nextItems } : ws
          ),
        };
      });
    },
    [mutateState]
  );

  const groupItemsIntoFolder = useCallback(
    (sourceId: string, targetId: string) => {
      const defaultName = getDictionary(state.settings.language).speedDial.createFolderTitle;
      updateActiveWorkspaceItems((items) =>
        mergeItemsIntoFolder(items, sourceId, targetId, defaultName)
      );
    },
    [updateActiveWorkspaceItems, state.settings.language]
  );

  const removeBookmarkFromFolder = useCallback(
    (folderId: string, bookmarkId: string) => {
      updateActiveWorkspaceItems((items) =>
        extractBookmarkFromFolder(items, folderId, bookmarkId)
      );
    },
    [updateActiveWorkspaceItems]
  );

  const dismissWorkspaceMoveNotice = useCallback(() => {
    if (workspaceMoveTimerRef.current !== null) {
      window.clearTimeout(workspaceMoveTimerRef.current);
      workspaceMoveTimerRef.current = null;
    }
    setWorkspaceMoveNotice(null);
  }, []);

  const moveItemToWorkspace = useCallback(
    (itemId: string, targetWorkspaceId: string): boolean => {
      const preview = moveSpeedDialItemToWorkspace(
        state.workspaces,
        state.activeWorkspaceId,
        targetWorkspaceId,
        itemId
      );
      if (!preview.moved || !preview.targetWorkspace) {
        return false;
      }

      mutateState((prev) => {
        const result = moveSpeedDialItemToWorkspace(
          prev.workspaces,
          prev.activeWorkspaceId,
          targetWorkspaceId,
          itemId
        );
        if (!result.moved) return prev;
        return {
          ...prev,
          workspaces: result.workspaces,
        };
      });

      if (workspaceMoveTimerRef.current !== null) {
        window.clearTimeout(workspaceMoveTimerRef.current);
      }
      const dict = getDictionary(state.settings.language);
      setWorkspaceMoveNotice({
        targetWorkspaceName:
          preview.targetWorkspace.id === TRASH_WORKSPACE_ID
            ? dict.workspaces.trashName
            : preview.targetWorkspace.name,
        id: Date.now(),
      });
      workspaceMoveTimerRef.current = window.setTimeout(() => {
        setWorkspaceMoveNotice(null);
        workspaceMoveTimerRef.current = null;
      }, 2800);

      return true;
    },
    [state.workspaces, state.activeWorkspaceId, mutateState]
  );

  const toggleWidget = useCallback(
    (widgetId: WidgetId, forceState?: boolean) => {
      mutateState((prev) => ({
        ...prev,
        widgets: {
          ...prev.widgets,
          enabled: {
            ...prev.widgets.enabled,
            [widgetId]:
              typeof forceState === 'boolean' ? forceState : !prev.widgets.enabled[widgetId],
          },
        },
      }));
    },
    [mutateState]
  );

  const updateWidgetOpacity = useCallback(
    (opacity: number) => {
      mutateState((prev) => ({
        ...prev,
        widgets: {
          ...prev.widgets,
          opacity,
        },
      }));
    },
    [mutateState]
  );

  const updateWeatherConfig = useCallback(
    (partial: Partial<WeatherWidgetConfig>) => {
      mutateState((prev) => ({
        ...prev,
        widgets: {
          ...prev.widgets,
          weather: {
            ...prev.widgets.weather,
            ...partial,
          },
        },
      }));
    },
    [mutateState]
  );

  const updateNotes = useCallback(
    (notes: NoteItem[]) => {
      mutateState((prev) => ({
        ...prev,
        widgets: {
          ...prev.widgets,
          notes,
        },
      }));
    },
    [mutateState]
  );

  const updateCalculatorHistory = useCallback(
    (history: string[]) => {
      mutateState((prev) => ({
        ...prev,
        widgets: {
          ...prev.widgets,
          calculatorHistory: history,
        },
      }));
    },
    [mutateState]
  );

  const updateCurrencyConfig = useCallback(
    (partial: Partial<CurrencyWidgetConfig>) => {
      mutateState((prev) => ({
        ...prev,
        widgets: {
          ...prev.widgets,
          currency: {
            ...prev.widgets.currency,
            ...partial,
          },
        },
      }));
    },
    [mutateState]
  );

  const updateElementPosition = useCallback(
    (id: FloatingElementId, pos: WeatherFloatingPosition | null) => {
      mutateState((prev) => ({
        ...prev,
        widgets: {
          ...prev.widgets,
          weather:
            id === 'weather'
              ? { ...prev.widgets.weather, position: pos }
              : prev.widgets.weather,
          positions: {
            ...(prev.widgets.positions || {}),
            [id]: pos,
          },
        },
      }));
    },
    [mutateState]
  );

  const resetAllElementPositions = useCallback(() => {
    mutateState((prev) => ({
      ...prev,
      widgets: {
        ...prev.widgets,
        weather: {
          ...prev.widgets.weather,
          position: null,
        },
        positions: {},
      },
    }));
  }, [mutateState]);

  const updateMessengerDock = useCallback(
    (partial: Partial<Pick<MessengerDockConfig, 'showDock' | 'dockSize'>>) => {
      mutateState((prev) => ({
        ...prev,
        messengerDock: {
          ...prev.messengerDock,
          ...partial,
        },
      }));
    },
    [mutateState]
  );

  const updateMessengerItem = useCallback(
    (id: string, updates: Partial<MessengerDockItem>) => {
      mutateState((prev) => ({
        ...prev,
        messengerDock: {
          ...prev.messengerDock,
          items: prev.messengerDock.items.map((item) => {
            if (item.id !== id) return item;
            const nextUrl =
              updates.url !== undefined
                ? sanitizeHttpUrl(updates.url) || item.url
                : item.url;
            const nextTitle =
              updates.title !== undefined
                ? updates.title.trim() || item.title
                : item.title;
            return {
              ...item,
              ...updates,
              url: nextUrl,
              title: nextTitle,
            };
          }),
        },
      }));
    },
    [mutateState]
  );

  const addMessengerItem = useCallback(
    (item: Omit<MessengerDockItem, 'id'>): string => {
      const safeUrl = sanitizeHttpUrl(item.url);
      if (!safeUrl) return '';
      const newId = generateUniqueId('msg');
      const newItem: MessengerDockItem = {
        ...item,
        id: newId,
        title: item.title.trim() || safeUrl,
        url: safeUrl,
      };
      mutateState((prev) => ({
        ...prev,
        messengerDock: {
          ...prev.messengerDock,
          items: [...prev.messengerDock.items, newItem],
        },
      }));
      return newId;
    },
    [mutateState]
  );

  const deleteMessengerItem = useCallback(
    (id: string) => {
      mutateState((prev) => ({
        ...prev,
        messengerDock: {
          ...prev.messengerDock,
          items: prev.messengerDock.items.filter((item) => item.id !== id),
        },
      }));
    },
    [mutateState]
  );

  const moveMessengerItem = useCallback(
    (id: string, direction: 'left' | 'right') => {
      mutateState((prev) => {
        const items = [...prev.messengerDock.items];
        const idx = items.findIndex((i) => i.id === id);
        if (idx === -1) return prev;
        const targetIdx = direction === 'left' ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= items.length) return prev;
        const [removed] = items.splice(idx, 1);
        items.splice(targetIdx, 0, removed);
        return {
          ...prev,
          messengerDock: {
            ...prev.messengerDock,
            items,
          },
        };
      });
    },
    [mutateState]
  );

  const reorderMessengerItems = useCallback(
    (sourceId: string, targetId: string) => {
      if (sourceId === targetId) return;
      mutateState((prev) => {
        const items = [...prev.messengerDock.items];
        const srcIdx = items.findIndex((i) => i.id === sourceId);
        const tgtIdx = items.findIndex((i) => i.id === targetId);
        if (srcIdx === -1 || tgtIdx === -1) return prev;
        const [removed] = items.splice(srcIdx, 1);
        items.splice(tgtIdx, 0, removed);
        return {
          ...prev,
          messengerDock: {
            ...prev.messengerDock,
            items,
          },
        };
      });
    },
    [mutateState]
  );

  const resetMessengerItemToDefault = useCallback(
    (id: string) => {
      mutateState((prev) => ({
        ...prev,
        messengerDock: {
          ...prev.messengerDock,
          items: prev.messengerDock.items.map((item) => {
            if (item.id !== id) return item;
            const def = getDefaultPresetMessenger(item.presetKey);
            return {
              ...item,
              title: item.presetKey ? def.title : item.title,
              url: item.presetKey ? def.url : item.url,
              iconMode: 'svg',
              svgIconId: item.presetKey ? def.svgIconId : item.svgIconId,
              customIconDataUrl: undefined,
              bgMode: 'solid',
              bgColor: item.presetKey ? def.bgColor : '#007AFF',
              symbolColorMode: 'white',
              symbolColor: '#FFFFFF',
            };
          }),
        },
      }));
    },
    [mutateState]
  );

  const resetMessengerDockToDefaults = useCallback(() => {
    mutateState((prev) => ({
      ...prev,
      messengerDock: createDefaultMessengerDockConfig(),
    }));
  }, [mutateState]);

  const applyImportedState = useCallback((nextState: NexusAppState) => {
    setState({
      ...nextState,
      updatedAt: Date.now(),
    });
  }, []);

  const importFullState = useCallback((jsonString: string): boolean => {
    const sanitized = parseAndSanitizeAppState(jsonString);
    if (!sanitized) {
      return false;
    }
    setState({
      ...sanitized,
      updatedAt: Date.now(),
    });
    return true;
  }, []);

  const resetToFactoryDefaults = useCallback(() => {
    const fresh = createDefaultAppState();
    setState({
      ...fresh,
      updatedAt: Date.now(),
    });
  }, []);

  const pickAutoBackupFile = useCallback(async () => {
    const result = await pickAutoBackupFileAndWrite(state);
    if (result) {
      setAutoBackupInfo(result);
    }
  }, [state]);

  const resumeAutoBackup = useCallback(async () => {
    const result = await resumeAutoBackupPermissionAndWrite(state);
    setAutoBackupInfo(result);
  }, [state]);

  const disconnectAutoBackupFile = useCallback(async () => {
    const result = await disconnectAutoBackup();
    setAutoBackupInfo(result);
  }, []);

  const checkUpdatesNow = useCallback(async (): Promise<UpdateCheckResult> => {
    setIsCheckingUpdates(true);
    try {
      const result = await checkForUpdates(true, {
        strictOfflineMode: Boolean(state.settings.strictOfflineMode),
      });
      setUpdateStatus(result);
      return result;
    } finally {
      setIsCheckingUpdates(false);
    }
  }, [state.settings.strictOfflineMode]);

  const dismissAvailableUpdate = useCallback(async (version: string) => {
    const nextCache = await dismissUpdateVersion(version);
    setUpdateStatus((prev) =>
      prev
        ? {
            ...prev,
            dismissedVersion: nextCache.dismissedVersion,
          }
        : prev
    );
  }, []);

  const dismissDirectImportNotice = useCallback(() => {
    if (directImportTimerRef.current !== null) {
      window.clearTimeout(directImportTimerRef.current);
      directImportTimerRef.current = null;
    }
    setDirectImportNotice(null);
  }, []);

  const showDirectImportNotice = useCallback((message: string) => {
    if (directImportTimerRef.current !== null) {
      window.clearTimeout(directImportTimerRef.current);
    }
    setDirectImportNotice({ message, id: Date.now() });
    directImportTimerRef.current = window.setTimeout(() => {
      setDirectImportNotice(null);
      directImportTimerRef.current = null;
    }, 3400);
  }, []);

  const exportOpenTabsToDesktop = useCallback(
    (tabs: ReadonlyArray<{ title: string; url: string }>) => {
      const current = stateRef.current;
      const extOrigin =
        typeof window !== 'undefined' &&
        (window.location.protocol === 'chrome-extension:' ||
          window.location.protocol === 'moz-extension:')
          ? window.location.origin
          : undefined;
      const result = importOpenTabsToActiveWorkspace(tabs, current, extOrigin);
      if (result.addedCount > 0) {
        stateRef.current = result.nextState;
        setState(result.nextState);
      }
      const dict = getDictionary(current.settings.language);
      showDirectImportNotice(
        result.addedCount > 0
          ? formatText(dict.tabs.exportAllResultNotice, { count: result.addedCount })
          : dict.tabs.exportAllAlreadySavedNotice
      );
      return {
        addedCount: result.addedCount,
        skippedDuplicatesCount: result.skippedDuplicatesCount,
        skippedSystemCount: result.skippedSystemCount,
      };
    },
    [showDirectImportNotice]
  );

  const importBrowserBookmarksToDesktop = useCallback(async () => {
    const currentBefore = stateRef.current;
    const dictBefore = getDictionary(currentBefore.settings.language);
    const readResult = await requestAndReadBrowserBookmarks();
    if (readResult.status !== 'ok') {
      const noticeMsg =
        readResult.status === 'permission_denied'
          ? dictBefore.migration.sourceBrowserDenied
          : readResult.status === 'unsupported_env'
            ? dictBefore.migration.sourceBrowserWebPreview
            : readResult.message || dictBefore.migration.parseError;
      showDirectImportNotice(noticeMsg);
      return {
        status: readResult.status,
        bookmarksAdded: 0,
        foldersAdded: 0,
        duplicatesSkipped: 0,
        message: readResult.status === 'error' ? readResult.message : undefined,
      };
    }

    const current = stateRef.current;
    const applied = importParsedBookmarksDirectToActiveWorkspace(
      readResult.bundle,
      current
    );
    if (applied.bookmarksAdded > 0 || applied.foldersAdded > 0) {
      stateRef.current = applied.nextState;
      setState(applied.nextState);
    }
    const dict = getDictionary(current.settings.language);
    showDirectImportNotice(
      applied.bookmarksAdded > 0 || applied.foldersAdded > 0
        ? formatText(dict.migration.directBrowserSuccessToast, {
            bookmarks: applied.bookmarksAdded,
            folders: applied.foldersAdded,
          })
        : dict.migration.directBrowserNoNewToast
    );
    return {
      status: 'ok' as const,
      bookmarksAdded: applied.bookmarksAdded,
      foldersAdded: applied.foldersAdded,
      duplicatesSkipped: applied.duplicatesSkipped,
    };
  }, [showDirectImportNotice]);

  const t = getDictionary(state.settings.language);

  return (
    <AppContext.Provider
      value={{
        state,
        t,
        isHydrated,
        hasFastCache,
        storageQuotaWarning,
        clearStorageQuotaWarning,
        activeWorkspace,
        activeTheme,
        updateSettings,
        setActiveWorkspace,
        addWorkspace,
        renameWorkspace,
        deleteWorkspace,
        addBookmark,
        updateBookmark,
        deleteSpeedDialItem,
        restoreFromTrash,
        emptyTrash,
        createFolder,
        renameFolder,
        reorderItems,
        commitWorkspaceItemsOrder,
        groupItemsIntoFolder,
        removeBookmarkFromFolder,
        draggingSpeedDialItemId,
        getDraggingSpeedDialItemId,
        setDraggingSpeedDialItemId,
        hoveredWorkspaceDropId,
        setHoveredWorkspaceDropId,
        moveItemToWorkspace,
        workspaceMoveNotice,
        dismissWorkspaceMoveNotice,
        toggleWidget,
        updateWidgetOpacity,
        updateWeatherConfig,
        updateNotes,
        updateCalculatorHistory,
        updateCurrencyConfig,
        updateElementPosition,
        resetAllElementPositions,
        updateMessengerDock,
        updateMessengerItem,
        addMessengerItem,
        deleteMessengerItem,
        moveMessengerItem,
        reorderMessengerItems,
        resetMessengerItemToDefault,
        resetMessengerDockToDefaults,
        importFullState,
        applyImportedState,
        resetToFactoryDefaults,
        autoBackupInfo,
        pickAutoBackupFile,
        resumeAutoBackup,
        disconnectAutoBackupFile,
        chromeSyncInfo,
        syncRestoredNotice,
        dismissSyncRestoredNotice,
        updateStatus,
        isCheckingUpdates,
        checkUpdatesNow,
        dismissAvailableUpdate,
        directImportNotice,
        dismissDirectImportNotice,
        exportOpenTabsToDesktop,
        importBrowserBookmarksToDesktop,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}

import React, {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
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
  RadioConfig,
  RadioFavoriteStation,
  SpeedDialItem,
  VideoLoaderConfig,
  WeatherFloatingPosition,
  WeatherWidgetConfig,
  WidgetId,
  Workspace,
} from './types';
import { FloatingElementId } from './layoutCollision';
import {
  createDefaultAppState,
  createDefaultMessengerDockConfig,
  createDefaultRadioConfig,
  createDefaultVideoLoaderConfig,
  getDefaultPresetMessenger,
} from './defaultState';
import {
  createEmptySkeletonAppState,
  loadAppState,
  parseAndSanitizeAppState,
  readFastCacheState,
  saveAppState,
  stripProtectedWorkspaceItemsForStorage,
} from '../platform/storage';
import { formatText, getDictionary, TranslationDict } from '../i18n';
import {
  applySpeedDialItemsOrder,
  applyWorkspacesOrder,
  deleteOrTrashSpeedDialItem,
  emptyTrashWorkspace,
  ensureTrashWorkspace,
  extractBookmarkFromFolder,
  isWorkspaceLocked,
  mergeItemsIntoFolder,
  moveSpeedDialItemToWorkspace,
  reorderSpeedDialItems,
  reorderWorkspaces as reorderWorkspacesDomain,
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
import { generateUniqueId } from '../utils/id';
import {
  AUTO_LOCK_IDLE_MS,
  decryptWorkspaceItems,
  encryptWorkspaceItems,
  MIN_PIN_LENGTH,
} from '../utils/workspaceCrypto';

export const computeUpdatedSettings = applyAtomicThemeSettings;

export interface ChromeSyncStatusInfo {
  supported: boolean;
  status: 'idle' | 'synced' | 'quota-exceeded';
  lastSyncedAt: number | null;
}

interface AppContextValue {
  state: NexusAppState;
  persistedState: NexusAppState;
  t: TranslationDict;
  isHydrated: boolean;
  hasFastCache: boolean;
  storageQuotaWarning: boolean;
  clearStorageQuotaWarning: () => void;
  activeWorkspace: Workspace;
  activeTheme: ThemeDefinition;
  unlockedWorkspaceIds: ReadonlySet<string>;
  isWorkspaceCurrentlyLocked: (workspaceId: string) => boolean;
  unlockWorkspace: (workspaceId: string, pin: string) => Promise<boolean>;
  lockWorkspace: (workspaceId: string) => void;
  lockAllProtectedWorkspaces: () => void;
  protectWorkspace: (workspaceId: string, pin: string) => Promise<boolean>;
  changeWorkspacePin: (
    workspaceId: string,
    currentPin: string,
    newPin: string
  ) => Promise<boolean>;
  removeWorkspaceProtection: (
    workspaceId: string,
    currentPin: string
  ) => Promise<boolean>;
  workspaceSecurityNotice: { message: string; id: number } | null;
  dismissWorkspaceSecurityNotice: () => void;
  showWorkspaceSecurityNotice: (message: string) => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  setActiveWorkspace: (workspaceId: string) => void;
  addWorkspace: (name: string) => void;
  renameWorkspace: (workspaceId: string, name: string) => void;
  reorderWorkspaces: (sourceId: string, targetId: string) => void;
  commitWorkspacesOrder: (orderedIds: ReadonlyArray<string>) => void;
  deleteWorkspace: (workspaceId: string) => boolean;
  addBookmark: (
    title: string,
    url: string,
    customIcon?: string,
    workspaceId?: string
  ) => void;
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
  updateRadioConfig: (partial: Partial<RadioConfig>) => void;
  toggleRadioFavorite: (station: RadioFavoriteStation) => void;
  updateVideoLoaderConfig: (partial: Partial<VideoLoaderConfig>) => void;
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

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [initialBoot] = useState<{ fastState: NexusAppState | null }>(() => ({
    fastState: readFastCacheState(),
  }));
  const hasFastCache = initialBoot.fastState !== null;

  // Disk-safe state: protected workspaces ALWAYS keep items: [] and encryptedPayload here
  const [rawState, setRawState] = useState<NexusAppState>(() =>
    stripProtectedWorkspaceItemsForStorage(
      initialBoot.fastState ?? createEmptySkeletonAppState()
    )
  );
  const rawStateRef = useRef<NexusAppState>(rawState);
  rawStateRef.current = rawState;

  // Volatile RAM-only unlocked data and PINs (cleared on close/reload/lock/10-min idle)
  const [sessionUnlockedItems, setSessionUnlockedItems] = useState<
    Record<string, SpeedDialItem[]>
  >({});
  const sessionUnlockedItemsRef = useRef<Record<string, SpeedDialItem[]>>({});
  const sessionPinsRef = useRef<Map<string, string>>(new Map());
  const encryptSeqRef = useRef<Record<string, number>>({});
  const lastActivityAtRef = useRef<number>(Date.now());

  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const [storageQuotaWarning, setStorageQuotaWarning] = useState<boolean>(false);
  const [syncRestoredNotice, setSyncRestoredNotice] = useState<boolean>(false);
  const [draggingSpeedDialItemId, setDraggingSpeedDialItemIdState] = useState<
    string | null
  >(null);
  const draggingSpeedDialItemIdRef = useRef<string | null>(null);
  const setDraggingSpeedDialItemId = useCallback((itemId: string | null) => {
    draggingSpeedDialItemIdRef.current = itemId;
    setDraggingSpeedDialItemIdState(itemId);
  }, []);
  const getDraggingSpeedDialItemId = useCallback(
    () => draggingSpeedDialItemIdRef.current,
    []
  );
  const [hoveredWorkspaceDropId, setHoveredWorkspaceDropId] = useState<
    string | null
  >(null);
  const [workspaceMoveNotice, setWorkspaceMoveNotice] = useState<{
    targetWorkspaceName: string;
    id: number;
  } | null>(null);
  const workspaceMoveTimerRef = useRef<number | null>(null);
  const [workspaceSecurityNotice, setWorkspaceSecurityNotice] = useState<{
    message: string;
    id: number;
  } | null>(null);
  const workspaceSecurityTimerRef = useRef<number | null>(null);
  const [directImportNotice, setDirectImportNotice] = useState<{
    message: string;
    id: number;
  } | null>(null);
  const directImportTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (workspaceMoveTimerRef.current !== null) {
        window.clearTimeout(workspaceMoveTimerRef.current);
      }
      if (workspaceSecurityTimerRef.current !== null) {
        window.clearTimeout(workspaceSecurityTimerRef.current);
      }
      if (directImportTimerRef.current !== null) {
        window.clearTimeout(directImportTimerRef.current);
      }
      sessionPinsRef.current.clear();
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
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function'
    ) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return true;
  });

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemPrefersDark(media.matches);
    const listener = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, []);

  // Derive volatile unlocked IDs + UI merged state cleanly
  const unlockedWorkspaceIds = useMemo(() => {
    const ids = new Set<string>();
    for (const key of Object.keys(sessionUnlockedItems)) {
      if (sessionPinsRef.current.has(key)) {
        ids.add(key);
      }
    }
    return ids;
  }, [sessionUnlockedItems]);

  const viewState = useMemo<NexusAppState>(() => {
    const hasAnyUnlocked = unlockedWorkspaceIds.size > 0;
    const mergedWorkspaces = rawState.workspaces.map((ws) => {
      if (!ws.isProtected || ws.id === TRASH_WORKSPACE_ID) return ws;
      if (
        hasAnyUnlocked &&
        unlockedWorkspaceIds.has(ws.id) &&
        Object.prototype.hasOwnProperty.call(sessionUnlockedItems, ws.id)
      ) {
        return {
          ...ws,
          items: sessionUnlockedItems[ws.id],
        };
      }
      return ws.items.length === 0 ? ws : { ...ws, items: [] };
    });
    return {
      ...rawState,
      workspaces: mergedWorkspaces,
    };
  }, [rawState, sessionUnlockedItems, unlockedWorkspaceIds]);

  const viewStateRef = useRef<NexusAppState>(viewState);
  viewStateRef.current = viewState;

  const touchSessionActivity = useCallback(() => {
    lastActivityAtRef.current = Date.now();
  }, []);

  const lockWorkspace = useCallback((workspaceId: string) => {
    sessionPinsRef.current.delete(workspaceId);
    if (
      Object.prototype.hasOwnProperty.call(
        sessionUnlockedItemsRef.current,
        workspaceId
      )
    ) {
      const next = { ...sessionUnlockedItemsRef.current };
      delete next[workspaceId];
      sessionUnlockedItemsRef.current = next;
      setSessionUnlockedItems(next);
    }
  }, []);

  const lockAllProtectedWorkspaces = useCallback(() => {
    sessionPinsRef.current.clear();
    if (Object.keys(sessionUnlockedItemsRef.current).length > 0) {
      sessionUnlockedItemsRef.current = {};
      setSessionUnlockedItems({});
    }
  }, []);

  // 10-minute inactivity auto-lock watchdog
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let lastMouseTouch = 0;

    const handleUserActivity = () => {
      lastActivityAtRef.current = Date.now();
    };

    const handleMouseActivity = () => {
      const now = Date.now();
      if (now - lastMouseTouch > 5000) {
        lastMouseTouch = now;
        lastActivityAtRef.current = now;
      }
    };

    const checkIdleExpiry = () => {
      if (sessionPinsRef.current.size === 0) return;
      if (Date.now() - lastActivityAtRef.current >= AUTO_LOCK_IDLE_MS) {
        lockAllProtectedWorkspaces();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkIdleExpiry();
      }
    };

    window.addEventListener('pointerdown', handleUserActivity, { passive: true });
    window.addEventListener('keydown', handleUserActivity, { passive: true });
    window.addEventListener('wheel', handleUserActivity, { passive: true });
    window.addEventListener('mousemove', handleMouseActivity, { passive: true });
    window.addEventListener('focus', checkIdleExpiry);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const intervalId = window.setInterval(checkIdleExpiry, 15000);
    return () => {
      window.removeEventListener('pointerdown', handleUserActivity);
      window.removeEventListener('keydown', handleUserActivity);
      window.removeEventListener('wheel', handleUserActivity);
      window.removeEventListener('mousemove', handleMouseActivity);
      window.removeEventListener('focus', checkIdleExpiry);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.clearInterval(intervalId);
    };
  }, [lockAllProtectedWorkspaces]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const loaded = stripProtectedWorkspaceItemsForStorage(await loadAppState());
      if (!mounted) return;

      const loadedUpdatedAt = loaded.updatedAt ?? 0;
      const currentUpdatedAt = hasFastCache
        ? rawStateRef.current.updatedAt ?? 0
        : 0;
      const effectiveLocalUpdatedAt = Math.max(loadedUpdatedAt, currentUpdatedAt);

      const syncResult = await pullFresherStateFromChromeSync(
        effectiveLocalUpdatedAt
      );
      if (!mounted) return;

      if (syncResult.restored && syncResult.state) {
        const baseLocal =
          currentUpdatedAt > loadedUpdatedAt ? rawStateRef.current : loaded;
        const mergedState = stripProtectedWorkspaceItemsForStorage({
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
        });
        setRawState(mergedState);
        setSyncRestoredNotice(true);
        void saveAppState(mergedState);
      } else if (currentUpdatedAt <= loadedUpdatedAt) {
        setRawState(
          stripProtectedWorkspaceItemsForStorage({
            ...loaded,
            workspaces: ensureTrashWorkspace(loaded.workspaces),
          })
        );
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
    if (rawState.settings.strictOfflineMode) {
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
  }, [isHydrated, rawState.settings.strictOfflineMode]);

  useEffect(() => {
    if (!isHydrated) return;

    const safeState = stripProtectedWorkspaceItemsForStorage(rawState);
    saveAppState(safeState).then((res) => {
      if (res.quotaExceeded) {
        setStorageQuotaWarning(true);
      }
    });

    if (!safeState.updatedAt || safeState.updatedAt <= 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      void writeAutoBackupSilent(safeState).then((info) => {
        setAutoBackupInfo((prev) => {
          if (info.status === 'active') return info;
          if (info.status === 'needs-permission' || info.status === 'error') {
            return { ...info, lastSavedAt: prev.lastSavedAt };
          }
          return prev.status === info.status ? prev : info;
        });
      });

      if (hasChromeSyncStorage()) {
        void pushStateToChromeSync(safeState, safeState.updatedAt).then((res) => {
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
  }, [rawState, isHydrated]);

  const mutateRawState = useCallback(
    (updater: (prev: NexusAppState) => NexusAppState) => {
      touchSessionActivity();
      setRawState((prev) =>
        stripProtectedWorkspaceItemsForStorage({
          ...updater(prev),
          updatedAt: Date.now(),
        })
      );
    },
    [touchSessionActivity]
  );

  const scheduleReencryptWorkspace = useCallback(
    (workspaceId: string, items: SpeedDialItem[], pinOverride?: string) => {
      const activePin = pinOverride ?? sessionPinsRef.current.get(workspaceId);
      if (!activePin) return;

      const seq = (encryptSeqRef.current[workspaceId] || 0) + 1;
      encryptSeqRef.current[workspaceId] = seq;

      void encryptWorkspaceItems(items, activePin)
        .then((encryptedPayload) => {
          if (encryptSeqRef.current[workspaceId] !== seq) {
            return;
          }
          mutateRawState((prev) => ({
            ...prev,
            workspaces: prev.workspaces.map((ws) =>
              ws.id === workspaceId && ws.isProtected
                ? {
                    ...ws,
                    items: [],
                    isProtected: true,
                    encryptedPayload,
                  }
                : ws
            ),
          }));
        })
        .catch(() => {
          // Encryption error should never write plaintext to disk
        });
    },
    [mutateRawState]
  );

  const clearStorageQuotaWarning = useCallback(() => {
    setStorageQuotaWarning(false);
  }, []);

  const dismissSyncRestoredNotice = useCallback(() => {
    setSyncRestoredNotice(false);
  }, []);

  const dismissWorkspaceSecurityNotice = useCallback(() => {
    if (workspaceSecurityTimerRef.current !== null) {
      window.clearTimeout(workspaceSecurityTimerRef.current);
      workspaceSecurityTimerRef.current = null;
    }
    setWorkspaceSecurityNotice(null);
  }, []);

  const showWorkspaceSecurityNotice = useCallback((message: string) => {
    if (workspaceSecurityTimerRef.current !== null) {
      window.clearTimeout(workspaceSecurityTimerRef.current);
    }
    setWorkspaceSecurityNotice({ message, id: Date.now() });
    workspaceSecurityTimerRef.current = window.setTimeout(() => {
      setWorkspaceSecurityNotice(null);
      workspaceSecurityTimerRef.current = null;
    }, 3200);
  }, []);

  const isWorkspaceCurrentlyLocked = useCallback(
    (workspaceId: string): boolean => {
      const ws = rawStateRef.current.workspaces.find((w) => w.id === workspaceId);
      return isWorkspaceLocked(ws, unlockedWorkspaceIds);
    },
    [unlockedWorkspaceIds]
  );

  const unlockWorkspace = useCallback(
    async (workspaceId: string, pin: string): Promise<boolean> => {
      const ws = rawStateRef.current.workspaces.find((w) => w.id === workspaceId);
      if (!ws) return false;
      if (!ws.isProtected || ws.id === TRASH_WORKSPACE_ID) return true;
      if (!ws.encryptedPayload) {
        return false;
      }

      let decryptedItems: SpeedDialItem[];
      try {
        decryptedItems = await decryptWorkspaceItems(ws.encryptedPayload, pin);
      } catch {
        return false;
      }

      touchSessionActivity();
      sessionPinsRef.current.set(workspaceId, pin);
      const nextMap = {
        ...sessionUnlockedItemsRef.current,
        [workspaceId]: decryptedItems,
      };
      sessionUnlockedItemsRef.current = nextMap;
      setSessionUnlockedItems(nextMap);
      return true;
    },
    [touchSessionActivity]
  );

  const protectWorkspace = useCallback(
    async (workspaceId: string, pin: string): Promise<boolean> => {
      if (workspaceId === TRASH_WORKSPACE_ID || pin.length < MIN_PIN_LENGTH) {
        return false;
      }
      const ws = viewStateRef.current.workspaces.find((w) => w.id === workspaceId);
      if (!ws) return false;

      const itemsToProtect = [...ws.items];
      const encryptedPayload = await encryptWorkspaceItems(itemsToProtect, pin);

      touchSessionActivity();
      sessionPinsRef.current.set(workspaceId, pin);
      const nextMap = {
        ...sessionUnlockedItemsRef.current,
        [workspaceId]: itemsToProtect,
      };
      sessionUnlockedItemsRef.current = nextMap;
      setSessionUnlockedItems(nextMap);

      mutateRawState((prev) => ({
        ...prev,
        workspaces: prev.workspaces.map((w) =>
          w.id === workspaceId
            ? {
                ...w,
                items: [],
                isProtected: true,
                encryptedPayload,
              }
            : w
        ),
      }));
      return true;
    },
    [mutateRawState, touchSessionActivity]
  );

  const changeWorkspacePin = useCallback(
    async (
      workspaceId: string,
      currentPin: string,
      newPin: string
    ): Promise<boolean> => {
      if (workspaceId === TRASH_WORKSPACE_ID || newPin.length < MIN_PIN_LENGTH) {
        return false;
      }
      const ws = rawStateRef.current.workspaces.find((w) => w.id === workspaceId);
      if (!ws || !ws.isProtected || !ws.encryptedPayload) return false;

      const memoryPin = sessionPinsRef.current.get(workspaceId);
      let latestItems: SpeedDialItem[];
      if (
        memoryPin !== undefined &&
        Object.prototype.hasOwnProperty.call(
          sessionUnlockedItemsRef.current,
          workspaceId
        )
      ) {
        if (memoryPin !== currentPin) {
          return false;
        }
        latestItems = sessionUnlockedItemsRef.current[workspaceId];
      } else {
        try {
          latestItems = await decryptWorkspaceItems(ws.encryptedPayload, currentPin);
        } catch {
          return false;
        }
      }

      const encryptedPayload = await encryptWorkspaceItems(latestItems, newPin);
      touchSessionActivity();
      sessionPinsRef.current.set(workspaceId, newPin);
      const nextMap = {
        ...sessionUnlockedItemsRef.current,
        [workspaceId]: latestItems,
      };
      sessionUnlockedItemsRef.current = nextMap;
      setSessionUnlockedItems(nextMap);

      mutateRawState((prev) => ({
        ...prev,
        workspaces: prev.workspaces.map((w) =>
          w.id === workspaceId
            ? {
                ...w,
                items: [],
                isProtected: true,
                encryptedPayload,
              }
            : w
        ),
      }));
      return true;
    },
    [mutateRawState, touchSessionActivity]
  );

  const removeWorkspaceProtection = useCallback(
    async (workspaceId: string, currentPin: string): Promise<boolean> => {
      if (workspaceId === TRASH_WORKSPACE_ID) return false;
      const ws = rawStateRef.current.workspaces.find((w) => w.id === workspaceId);
      if (!ws || !ws.isProtected || !ws.encryptedPayload) return false;

      const memoryPin = sessionPinsRef.current.get(workspaceId);
      let restoredItems: SpeedDialItem[];
      if (
        memoryPin !== undefined &&
        Object.prototype.hasOwnProperty.call(
          sessionUnlockedItemsRef.current,
          workspaceId
        )
      ) {
        if (memoryPin !== currentPin) {
          return false;
        }
        restoredItems = sessionUnlockedItemsRef.current[workspaceId];
      } else {
        try {
          restoredItems = await decryptWorkspaceItems(ws.encryptedPayload, currentPin);
        } catch {
          return false;
        }
      }

      lockWorkspace(workspaceId);
      mutateRawState((prev) => ({
        ...prev,
        workspaces: prev.workspaces.map((w) => {
          if (w.id !== workspaceId) return w;
          const { isProtected: _p, encryptedPayload: _e, ...rest } = w;
          return {
            ...rest,
            items: restoredItems,
          };
        }),
      }));
      return true;
    },
    [lockWorkspace, mutateRawState]
  );

  const activeTheme = resolveConcreteTheme(
    rawState.settings.theme,
    systemPrefersDark
  );

  // Synchronously apply theme CSS tokens and <html lang> before browser paint
  useLayoutEffect(() => {
    if (!isHydrated && !hasFastCache) return;
    applyThemeCssVariablesToDocument(activeTheme, rawState.settings);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = rawState.settings.language;
    }
  }, [activeTheme, rawState.settings, isHydrated, hasFastCache]);

  const activeWorkspace =
    viewState.workspaces.find((w) => w.id === viewState.activeWorkspaceId) ||
    viewState.workspaces[0];

  const updateActiveWorkspaceItems = useCallback(
    (updater: (items: SpeedDialItem[]) => SpeedDialItem[], targetWsId?: string) => {
      const wsId = targetWsId || rawStateRef.current.activeWorkspaceId;
      const ws = rawStateRef.current.workspaces.find((w) => w.id === wsId);
      if (!ws) return;

      if (ws.isProtected && ws.id !== TRASH_WORKSPACE_ID) {
        const pin = sessionPinsRef.current.get(wsId);
        if (
          !pin ||
          !Object.prototype.hasOwnProperty.call(
            sessionUnlockedItemsRef.current,
            wsId
          )
        ) {
          const dict = getDictionary(rawStateRef.current.settings.language);
          showWorkspaceSecurityNotice(dict.workspaceLock.unlockRequiredNotice);
          return;
        }
        const currentItems = sessionUnlockedItemsRef.current[wsId] || [];
        const nextItems = updater(currentItems);
        touchSessionActivity();
        const nextMap = {
          ...sessionUnlockedItemsRef.current,
          [wsId]: nextItems,
        };
        sessionUnlockedItemsRef.current = nextMap;
        setSessionUnlockedItems(nextMap);
        scheduleReencryptWorkspace(wsId, nextItems, pin);
        return;
      }

      mutateRawState((prev) => ({
        ...prev,
        workspaces: prev.workspaces.map((itemWs) =>
          itemWs.id === wsId ? { ...itemWs, items: updater(itemWs.items) } : itemWs
        ),
      }));
    },
    [
      mutateRawState,
      scheduleReencryptWorkspace,
      showWorkspaceSecurityNotice,
      touchSessionActivity,
    ]
  );

  const updateSettings = useCallback(
    (partial: Partial<AppSettings>) => {
      mutateRawState((prev) => {
        const nextSettings = computeUpdatedSettings(
          prev.settings,
          partial,
          systemPrefersDark
        );
        const nextTheme = resolveConcreteTheme(
          nextSettings.theme,
          systemPrefersDark
        );
        applyThemeCssVariablesToDocument(nextTheme, nextSettings);
        return {
          ...prev,
          settings: nextSettings,
        };
      });
    },
    [mutateRawState, systemPrefersDark]
  );

  const setActiveWorkspace = useCallback(
    (workspaceId: string) => {
      mutateRawState((prev) => ({
        ...prev,
        activeWorkspaceId: workspaceId,
      }));
    },
    [mutateRawState]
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
      mutateRawState((prev) => {
        const nonTrash = prev.workspaces.filter((ws) => ws.id !== TRASH_WORKSPACE_ID);
        const trash = prev.workspaces.filter((ws) => ws.id === TRASH_WORKSPACE_ID);
        return {
          ...prev,
          workspaces: [...nonTrash, newWs, ...trash],
          activeWorkspaceId: newWs.id,
        };
      });
    },
    [mutateRawState]
  );

  const renameWorkspace = useCallback(
    (workspaceId: string, name: string) => {
      if (workspaceId === TRASH_WORKSPACE_ID) return;
      const clean = name.trim();
      if (!clean) return;
      mutateRawState((prev) => ({
        ...prev,
        workspaces: prev.workspaces.map((ws) =>
          ws.id === workspaceId ? { ...ws, name: clean } : ws
        ),
      }));
    },
    [mutateRawState]
  );

  const reorderWorkspaces = useCallback(
    (sourceId: string, targetId: string) => {
      mutateRawState((prev) => ({
        ...prev,
        workspaces: reorderWorkspacesDomain(prev.workspaces, sourceId, targetId),
      }));
    },
    [mutateRawState]
  );

  const commitWorkspacesOrder = useCallback(
    (orderedIds: ReadonlyArray<string>) => {
      mutateRawState((prev) => {
        const nextWorkspaces = applyWorkspacesOrder(prev.workspaces, orderedIds);
        if (nextWorkspaces === prev.workspaces) return prev;
        return {
          ...prev,
          workspaces: nextWorkspaces,
        };
      });
    },
    [mutateRawState]
  );

  const deleteWorkspace = useCallback(
    (workspaceId: string): boolean => {
      if (workspaceId === TRASH_WORKSPACE_ID) return false;
      const target = rawStateRef.current.workspaces.find(
        (ws) => ws.id === workspaceId
      );
      if (!target) return false;

      if (
        target.isProtected &&
        (!sessionPinsRef.current.has(workspaceId) ||
          !Object.prototype.hasOwnProperty.call(
            sessionUnlockedItemsRef.current,
            workspaceId
          ))
      ) {
        const dict = getDictionary(rawStateRef.current.settings.language);
        showWorkspaceSecurityNotice(dict.workspaceLock.unlockBeforeDeleteNotice);
        return false;
      }

      const nonTrash = rawStateRef.current.workspaces.filter(
        (ws) => ws.id !== TRASH_WORKSPACE_ID
      );
      if (nonTrash.length <= 1) return false;

      lockWorkspace(workspaceId);
      mutateRawState((prev) => {
        const prevNonTrash = prev.workspaces.filter(
          (ws) => ws.id !== TRASH_WORKSPACE_ID
        );
        if (prevNonTrash.length <= 1) return prev;
        const filtered = prev.workspaces.filter((ws) => ws.id !== workspaceId);
        const nextActive =
          prev.activeWorkspaceId === workspaceId
            ? filtered[0].id
            : prev.activeWorkspaceId;
        return {
          ...prev,
          workspaces: filtered,
          activeWorkspaceId: nextActive,
        };
      });
      return true;
    },
    [lockWorkspace, mutateRawState, showWorkspaceSecurityNotice]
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
      const activeWs = rawStateRef.current.workspaces.find(
        (w) => w.id === rawStateRef.current.activeWorkspaceId
      );
      if (!activeWs) return;

      if (activeWs.isProtected && activeWs.id !== TRASH_WORKSPACE_ID) {
        const pin = sessionPinsRef.current.get(activeWs.id);
        if (
          !pin ||
          !Object.prototype.hasOwnProperty.call(
            sessionUnlockedItemsRef.current,
            activeWs.id
          )
        ) {
          return;
        }
        const currentViewWorkspaces = viewStateRef.current.workspaces;
        const nextViewWorkspaces = deleteOrTrashSpeedDialItem(
          currentViewWorkspaces,
          activeWs.id,
          itemId,
          folderId
        );
        const updatedActiveItems =
          nextViewWorkspaces.find((w) => w.id === activeWs.id)?.items || [];
        const updatedTrashItems =
          nextViewWorkspaces.find((w) => w.id === TRASH_WORKSPACE_ID)?.items || [];

        touchSessionActivity();
        const nextMap = {
          ...sessionUnlockedItemsRef.current,
          [activeWs.id]: updatedActiveItems,
        };
        sessionUnlockedItemsRef.current = nextMap;
        setSessionUnlockedItems(nextMap);

        mutateRawState((prev) => ({
          ...prev,
          workspaces: prev.workspaces.map((ws) =>
            ws.id === TRASH_WORKSPACE_ID ? { ...ws, items: updatedTrashItems } : ws
          ),
        }));
        scheduleReencryptWorkspace(activeWs.id, updatedActiveItems, pin);
        return;
      }

      mutateRawState((prev) => ({
        ...prev,
        workspaces: deleteOrTrashSpeedDialItem(
          prev.workspaces,
          prev.activeWorkspaceId,
          itemId,
          folderId
        ),
      }));
    },
    [mutateRawState, scheduleReencryptWorkspace, touchSessionActivity]
  );

  const restoreFromTrash = useCallback(
    (itemId: string, targetWorkspaceId?: string) => {
      const fallbackTarget = rawStateRef.current.workspaces.find(
        (ws) => ws.id !== TRASH_WORKSPACE_ID
      );
      const resolvedTargetId =
        targetWorkspaceId &&
        targetWorkspaceId !== TRASH_WORKSPACE_ID &&
        rawStateRef.current.workspaces.some((ws) => ws.id === targetWorkspaceId)
          ? targetWorkspaceId
          : fallbackTarget?.id;
      if (!resolvedTargetId) return;

      const targetWs = rawStateRef.current.workspaces.find(
        (ws) => ws.id === resolvedTargetId
      );
      if (targetWs?.isProtected) {
        const pin = sessionPinsRef.current.get(targetWs.id);
        if (
          !pin ||
          !Object.prototype.hasOwnProperty.call(
            sessionUnlockedItemsRef.current,
            targetWs.id
          )
        ) {
          const dict = getDictionary(rawStateRef.current.settings.language);
          showWorkspaceSecurityNotice(dict.workspaceLock.unlockRequiredNotice);
          return;
        }
        const nextViewWorkspaces = restoreItemFromTrash(
          viewStateRef.current.workspaces,
          itemId,
          targetWs.id
        );
        const nextTargetItems =
          nextViewWorkspaces.find((w) => w.id === targetWs.id)?.items || [];
        const nextTrashItems =
          nextViewWorkspaces.find((w) => w.id === TRASH_WORKSPACE_ID)?.items || [];

        touchSessionActivity();
        const nextMap = {
          ...sessionUnlockedItemsRef.current,
          [targetWs.id]: nextTargetItems,
        };
        sessionUnlockedItemsRef.current = nextMap;
        setSessionUnlockedItems(nextMap);

        mutateRawState((prev) => ({
          ...prev,
          workspaces: prev.workspaces.map((ws) =>
            ws.id === TRASH_WORKSPACE_ID ? { ...ws, items: nextTrashItems } : ws
          ),
        }));
        scheduleReencryptWorkspace(targetWs.id, nextTargetItems, pin);
        return;
      }

      mutateRawState((prev) => ({
        ...prev,
        workspaces: restoreItemFromTrash(
          prev.workspaces,
          itemId,
          targetWorkspaceId
        ),
      }));
    },
    [
      mutateRawState,
      scheduleReencryptWorkspace,
      showWorkspaceSecurityNotice,
      touchSessionActivity,
    ]
  );

  const emptyTrash = useCallback(() => {
    mutateRawState((prev) => ({
      ...prev,
      workspaces: emptyTrashWorkspace(prev.workspaces),
    }));
  }, [mutateRawState]);

  const createFolder = useCallback(
    (title: string, initialBookmarks: BookmarkTile[] = []) => {
      const folder: FolderTile = {
        id: generateUniqueId('folder'),
        type: 'folder',
        title:
          title.trim() ||
          getDictionary(rawStateRef.current.settings.language).speedDial
            .createFolderTitle,
        children: initialBookmarks,
      };
      updateActiveWorkspaceItems((items) => [...items, folder]);
    },
    [updateActiveWorkspaceItems]
  );

  const renameFolder = useCallback(
    (folderId: string, newTitle: string) => {
      const clean = newTitle.trim();
      if (!clean) return;
      updateActiveWorkspaceItems((items) =>
        items.map((item) =>
          item.id === folderId && item.type === 'folder'
            ? { ...item, title: clean }
            : item
        )
      );
    },
    [updateActiveWorkspaceItems]
  );

  const reorderItems = useCallback(
    (sourceId: string, targetId: string) => {
      updateActiveWorkspaceItems((items) =>
        reorderSpeedDialItems(items, sourceId, targetId)
      );
    },
    [updateActiveWorkspaceItems]
  );

  const commitWorkspaceItemsOrder = useCallback(
    (orderedIds: ReadonlyArray<string>) => {
      const wsId = rawStateRef.current.activeWorkspaceId;
      const currentWs = viewStateRef.current.workspaces.find(
        (ws) => ws.id === wsId
      );
      if (!currentWs) return;
      const nextItems = applySpeedDialItemsOrder(currentWs.items, orderedIds);
      if (nextItems === currentWs.items) return;

      updateActiveWorkspaceItems(() => nextItems, wsId);
    },
    [updateActiveWorkspaceItems]
  );

  const groupItemsIntoFolder = useCallback(
    (sourceId: string, targetId: string) => {
      const defaultName = getDictionary(
        rawStateRef.current.settings.language
      ).speedDial.createFolderTitle;
      updateActiveWorkspaceItems((items) =>
        mergeItemsIntoFolder(items, sourceId, targetId, defaultName)
      );
    },
    [updateActiveWorkspaceItems]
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
      const currentView = viewStateRef.current;
      const unlockedSet = new Set<string>(
        Array.from(sessionPinsRef.current.keys()).filter((k) =>
          Object.prototype.hasOwnProperty.call(sessionUnlockedItemsRef.current, k)
        )
      );
      const preview = moveSpeedDialItemToWorkspace(
        currentView.workspaces,
        currentView.activeWorkspaceId,
        targetWorkspaceId,
        itemId,
        unlockedSet
      );

      if (preview.blockedReason === 'locked-target') {
        const dict = getDictionary(currentView.settings.language);
        showWorkspaceSecurityNotice(dict.workspaceLock.dropBlockedToast);
        return false;
      }

      if (!preview.moved || !preview.targetWorkspace) {
        return false;
      }

      const sourceWsId = currentView.activeWorkspaceId;
      const sourceWs = currentView.workspaces.find((w) => w.id === sourceWsId);
      const targetWs = currentView.workspaces.find((w) => w.id === targetWorkspaceId);
      if (!sourceWs || !targetWs) return false;

      const updatedSourceItems =
        preview.workspaces.find((w) => w.id === sourceWsId)?.items || [];
      const updatedTargetItems =
        preview.workspaces.find((w) => w.id === targetWorkspaceId)?.items || [];

      touchSessionActivity();

      // Synchronously update volatile RAM for any protected unlocked side
      const nextSessionMap = { ...sessionUnlockedItemsRef.current };
      let ramChanged = false;
      if (sourceWs.isProtected) {
        nextSessionMap[sourceWsId] = updatedSourceItems;
        ramChanged = true;
      }
      if (targetWs.isProtected) {
        nextSessionMap[targetWorkspaceId] = updatedTargetItems;
        ramChanged = true;
      }
      if (ramChanged) {
        sessionUnlockedItemsRef.current = nextSessionMap;
        setSessionUnlockedItems(nextSessionMap);
      }

      // Persist unprotected workspaces cleanly & re-encrypt any protected side
      if (!sourceWs.isProtected || !targetWs.isProtected) {
        mutateRawState((prev) => ({
          ...prev,
          workspaces: prev.workspaces.map((ws) => {
            if (ws.id === sourceWsId && !ws.isProtected) {
              return { ...ws, items: updatedSourceItems };
            }
            if (ws.id === targetWorkspaceId && !ws.isProtected) {
              return { ...ws, items: updatedTargetItems };
            }
            return ws;
          }),
        }));
      }
      if (sourceWs.isProtected) {
        scheduleReencryptWorkspace(sourceWsId, updatedSourceItems);
      }
      if (targetWs.isProtected) {
        scheduleReencryptWorkspace(targetWorkspaceId, updatedTargetItems);
      }

      if (workspaceMoveTimerRef.current !== null) {
        window.clearTimeout(workspaceMoveTimerRef.current);
      }
      const dict = getDictionary(currentView.settings.language);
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
    [
      mutateRawState,
      scheduleReencryptWorkspace,
      showWorkspaceSecurityNotice,
      touchSessionActivity,
    ]
  );

  const toggleWidget = useCallback(
    (widgetId: WidgetId, forceState?: boolean) => {
      mutateRawState((prev) => ({
        ...prev,
        widgets: {
          ...prev.widgets,
          enabled: {
            ...prev.widgets.enabled,
            [widgetId]:
              typeof forceState === 'boolean'
                ? forceState
                : !prev.widgets.enabled[widgetId],
          },
        },
      }));
    },
    [mutateRawState]
  );

  const updateWidgetOpacity = useCallback(
    (opacity: number) => {
      mutateRawState((prev) => ({
        ...prev,
        widgets: {
          ...prev.widgets,
          opacity,
        },
      }));
    },
    [mutateRawState]
  );

  const updateWeatherConfig = useCallback(
    (partial: Partial<WeatherWidgetConfig>) => {
      mutateRawState((prev) => ({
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
    [mutateRawState]
  );

  const updateNotes = useCallback(
    (notes: NoteItem[]) => {
      mutateRawState((prev) => ({
        ...prev,
        widgets: {
          ...prev.widgets,
          notes,
        },
      }));
    },
    [mutateRawState]
  );

  const updateCalculatorHistory = useCallback(
    (history: string[]) => {
      mutateRawState((prev) => ({
        ...prev,
        widgets: {
          ...prev.widgets,
          calculatorHistory: history,
        },
      }));
    },
    [mutateRawState]
  );

  const updateCurrencyConfig = useCallback(
    (partial: Partial<CurrencyWidgetConfig>) => {
      mutateRawState((prev) => ({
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
    [mutateRawState]
  );

  const updateElementPosition = useCallback(
    (id: FloatingElementId, pos: WeatherFloatingPosition | null) => {
      mutateRawState((prev) => ({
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
    [mutateRawState]
  );

  const resetAllElementPositions = useCallback(() => {
    mutateRawState((prev) => {
      const currentVl = prev.videoLoader ?? createDefaultVideoLoaderConfig();
      return {
        ...prev,
        widgets: {
          ...prev.widgets,
          weather: {
            ...prev.widgets.weather,
            position: null,
          },
          positions: {},
        },
        videoLoader: {
          ...currentVl,
          position: null,
        },
      };
    });
  }, [mutateRawState]);

  const updateMessengerDock = useCallback(
    (partial: Partial<Pick<MessengerDockConfig, 'showDock' | 'dockSize'>>) => {
      mutateRawState((prev) => ({
        ...prev,
        messengerDock: {
          ...prev.messengerDock,
          ...partial,
        },
      }));
    },
    [mutateRawState]
  );

  const updateRadioConfig = useCallback(
    (partial: Partial<RadioConfig>) => {
      mutateRawState((prev) => {
        const current = prev.radio ?? createDefaultRadioConfig();
        return {
          ...prev,
          radio: {
            ...current,
            ...partial,
          },
        };
      });
    },
    [mutateRawState]
  );

  const updateVideoLoaderConfig = useCallback(
    (partial: Partial<VideoLoaderConfig>) => {
      mutateRawState((prev) => {
        const current = prev.videoLoader ?? createDefaultVideoLoaderConfig();
        return {
          ...prev,
          videoLoader: {
            ...current,
            ...partial,
          },
        };
      });
    },
    [mutateRawState]
  );

  const toggleRadioFavorite = useCallback(
    (station: RadioFavoriteStation) => {
      mutateRawState((prev) => {
        const current = prev.radio ?? createDefaultRadioConfig();
        const exists = current.favorites.some(
          (f) => f.stationuuid === station.stationuuid
        );
        const nextFavorites = exists
          ? current.favorites.filter((f) => f.stationuuid !== station.stationuuid)
          : [station, ...current.favorites].slice(0, 120);
        return {
          ...prev,
          radio: {
            ...current,
            favorites: nextFavorites,
          },
        };
      });
    },
    [mutateRawState]
  );

  const updateMessengerItem = useCallback(
    (id: string, updates: Partial<MessengerDockItem>) => {
      mutateRawState((prev) => ({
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
    [mutateRawState]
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
      mutateRawState((prev) => ({
        ...prev,
        messengerDock: {
          ...prev.messengerDock,
          items: [...prev.messengerDock.items, newItem],
        },
      }));
      return newId;
    },
    [mutateRawState]
  );

  const deleteMessengerItem = useCallback(
    (id: string) => {
      mutateRawState((prev) => ({
        ...prev,
        messengerDock: {
          ...prev.messengerDock,
          items: prev.messengerDock.items.filter((item) => item.id !== id),
        },
      }));
    },
    [mutateRawState]
  );

  const moveMessengerItem = useCallback(
    (id: string, direction: 'left' | 'right') => {
      mutateRawState((prev) => {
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
    [mutateRawState]
  );

  const reorderMessengerItems = useCallback(
    (sourceId: string, targetId: string) => {
      if (sourceId === targetId) return;
      mutateRawState((prev) => {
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
    [mutateRawState]
  );

  const resetMessengerItemToDefault = useCallback(
    (id: string) => {
      mutateRawState((prev) => ({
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
    [mutateRawState]
  );

  const resetMessengerDockToDefaults = useCallback(() => {
    mutateRawState((prev) => ({
      ...prev,
      messengerDock: createDefaultMessengerDockConfig(),
    }));
  }, [mutateRawState]);

  const applyImportedState = useCallback(
    (nextState: NexusAppState) => {
      lockAllProtectedWorkspaces();
      setRawState(
        stripProtectedWorkspaceItemsForStorage({
          ...nextState,
          updatedAt: Date.now(),
        })
      );
    },
    [lockAllProtectedWorkspaces]
  );

  const importFullState = useCallback(
    (jsonString: string): boolean => {
      const sanitized = parseAndSanitizeAppState(jsonString);
      if (!sanitized) {
        return false;
      }
      lockAllProtectedWorkspaces();
      setRawState(
        stripProtectedWorkspaceItemsForStorage({
          ...sanitized,
          updatedAt: Date.now(),
        })
      );
      return true;
    },
    [lockAllProtectedWorkspaces]
  );

  const resetToFactoryDefaults = useCallback(() => {
    lockAllProtectedWorkspaces();
    const fresh = createDefaultAppState();
    setRawState({
      ...fresh,
      updatedAt: Date.now(),
    });
  }, [lockAllProtectedWorkspaces]);

  const pickAutoBackupFile = useCallback(async () => {
    const result = await pickAutoBackupFileAndWrite(
      stripProtectedWorkspaceItemsForStorage(rawStateRef.current)
    );
    if (result) {
      setAutoBackupInfo(result);
    }
  }, []);

  const resumeAutoBackup = useCallback(async () => {
    const result = await resumeAutoBackupPermissionAndWrite(
      stripProtectedWorkspaceItemsForStorage(rawStateRef.current)
    );
    setAutoBackupInfo(result);
  }, []);

  const disconnectAutoBackupFile = useCallback(async () => {
    const result = await disconnectAutoBackup();
    setAutoBackupInfo(result);
  }, []);

  const checkUpdatesNow = useCallback(async (): Promise<UpdateCheckResult> => {
    setIsCheckingUpdates(true);
    try {
      const result = await checkForUpdates(true, {
        strictOfflineMode: Boolean(rawStateRef.current.settings.strictOfflineMode),
      });
      setUpdateStatus(result);
      return result;
    } finally {
      setIsCheckingUpdates(false);
    }
  }, []);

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
      const currentView = viewStateRef.current;
      const activeWs =
        currentView.workspaces.find(
          (w) => w.id === currentView.activeWorkspaceId
        ) || currentView.workspaces[0];
      const unlockedSet = new Set<string>(
        Array.from(sessionPinsRef.current.keys()).filter((k) =>
          Object.prototype.hasOwnProperty.call(sessionUnlockedItemsRef.current, k)
        )
      );

      if (activeWs && isWorkspaceLocked(activeWs, unlockedSet)) {
        const dict = getDictionary(currentView.settings.language);
        showWorkspaceSecurityNotice(dict.workspaceLock.unlockRequiredNotice);
        return {
          addedCount: 0,
          skippedDuplicatesCount: 0,
          skippedSystemCount: 0,
        };
      }

      const extOrigin =
        typeof window !== 'undefined' &&
        (window.location.protocol === 'chrome-extension:' ||
          window.location.protocol === 'moz-extension:')
          ? window.location.origin
          : undefined;

      const result = importOpenTabsToActiveWorkspace(
        tabs,
        currentView,
        extOrigin,
        unlockedSet
      );

      if (result.addedCount > 0 && activeWs) {
        const updatedWs = result.nextState.workspaces.find(
          (w) => w.id === activeWs.id
        );
        const nextItems = updatedWs ? updatedWs.items : [];
        if (activeWs.isProtected) {
          touchSessionActivity();
          const nextMap = {
            ...sessionUnlockedItemsRef.current,
            [activeWs.id]: nextItems,
          };
          sessionUnlockedItemsRef.current = nextMap;
          setSessionUnlockedItems(nextMap);
          scheduleReencryptWorkspace(activeWs.id, nextItems);
        } else {
          setRawState(stripProtectedWorkspaceItemsForStorage(result.nextState));
        }
      }

      const dict = getDictionary(currentView.settings.language);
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
    [
      scheduleReencryptWorkspace,
      showDirectImportNotice,
      showWorkspaceSecurityNotice,
      touchSessionActivity,
    ]
  );

  const importBrowserBookmarksToDesktop = useCallback(async () => {
    const currentBefore = viewStateRef.current;
    const dictBefore = getDictionary(currentBefore.settings.language);
    const activeWsBefore =
      currentBefore.workspaces.find(
        (w) => w.id === currentBefore.activeWorkspaceId
      ) || currentBefore.workspaces[0];
    const unlockedSetBefore = new Set<string>(
      Array.from(sessionPinsRef.current.keys()).filter((k) =>
        Object.prototype.hasOwnProperty.call(sessionUnlockedItemsRef.current, k)
      )
    );

    if (activeWsBefore && isWorkspaceLocked(activeWsBefore, unlockedSetBefore)) {
      showWorkspaceSecurityNotice(dictBefore.workspaceLock.unlockRequiredNotice);
      return {
        status: 'error' as const,
        bookmarksAdded: 0,
        foldersAdded: 0,
        duplicatesSkipped: 0,
      };
    }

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

    const current = viewStateRef.current;
    const activeWs =
      current.workspaces.find((w) => w.id === current.activeWorkspaceId) ||
      current.workspaces[0];
    const unlockedSet = new Set<string>(
      Array.from(sessionPinsRef.current.keys()).filter((k) =>
        Object.prototype.hasOwnProperty.call(sessionUnlockedItemsRef.current, k)
      )
    );
    const applied = importParsedBookmarksDirectToActiveWorkspace(
      readResult.bundle,
      current,
      unlockedSet
    );
    if (
      (applied.bookmarksAdded > 0 || applied.foldersAdded > 0) &&
      activeWs
    ) {
      const updatedWs = applied.nextState.workspaces.find(
        (w) => w.id === activeWs.id
      );
      const nextItems = updatedWs ? updatedWs.items : [];
      if (activeWs.isProtected) {
        touchSessionActivity();
        const nextMap = {
          ...sessionUnlockedItemsRef.current,
          [activeWs.id]: nextItems,
        };
        sessionUnlockedItemsRef.current = nextMap;
        setSessionUnlockedItems(nextMap);
        scheduleReencryptWorkspace(activeWs.id, nextItems);
      } else {
        setRawState(stripProtectedWorkspaceItemsForStorage(applied.nextState));
      }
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
  }, [
    scheduleReencryptWorkspace,
    showDirectImportNotice,
    showWorkspaceSecurityNotice,
    touchSessionActivity,
  ]);

  const t = getDictionary(rawState.settings.language);

  return (
    <AppContext.Provider
      value={{
        state: viewState,
        persistedState: rawState,
        t,
        isHydrated,
        hasFastCache,
        storageQuotaWarning,
        clearStorageQuotaWarning,
        activeWorkspace,
        activeTheme,
        unlockedWorkspaceIds,
        isWorkspaceCurrentlyLocked,
        unlockWorkspace,
        lockWorkspace,
        lockAllProtectedWorkspaces,
        protectWorkspace,
        changeWorkspacePin,
        removeWorkspaceProtection,
        workspaceSecurityNotice,
        dismissWorkspaceSecurityNotice,
        showWorkspaceSecurityNotice,
        updateSettings,
        setActiveWorkspace,
        addWorkspace,
        renameWorkspace,
        reorderWorkspaces,
        commitWorkspacesOrder,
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
        updateRadioConfig,
        toggleRadioFavorite,
        updateVideoLoaderConfig,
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

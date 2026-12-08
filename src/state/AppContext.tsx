import React, {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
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
  loadAppState,
  parseAndSanitizeAppState,
  saveAppState,
} from '../platform/storage';
import { getDictionary, TranslationDict } from '../i18n';
import {
  extractBookmarkFromFolder,
  MACOS_WALLPAPERS,
  mergeItemsIntoFolder,
  reorderSpeedDialItems,
  sanitizeHttpUrl,
} from './domain';
import {
  applyAtomicThemeSettings,
  resolveAccentTokens,
  resolveConcreteTheme,
  resolveDesktopTextTokens,
  ThemeDefinition,
} from '../themes/themes';

export const computeUpdatedSettings = applyAtomicThemeSettings;

function applyThemeCssVariablesToDocument(
  activeTheme: ThemeDefinition,
  settings: AppSettings
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const { tokens } = activeTheme;

  const accentTokens = resolveAccentTokens(
    activeTheme,
    settings.accentColor,
    settings.customAccentColor
  );

  const desktopTokens = resolveDesktopTextTokens({
    theme: activeTheme,
    desktopTextColorMode: settings.desktopTextColorMode,
    wallpaperType: settings.wallpaperType,
    wallpaperId: settings.wallpaperId,
    solidColor: settings.solidColor,
    syncWallpaperWithTheme: settings.syncWallpaperWithTheme,
  });

  const selectedWallpaperPreset =
    MACOS_WALLPAPERS.find((w) => w.id === settings.wallpaperId) || MACOS_WALLPAPERS[0];

  const resolvedBgWallpaper =
    settings.syncWallpaperWithTheme && settings.wallpaperType !== 'custom'
      ? activeTheme.wallpaperGradient
      : settings.wallpaperType === 'solid'
        ? settings.solidColor
        : selectedWallpaperPreset.cssGradient;

  root.lang = settings.language;
  root.dataset.theme = activeTheme.id;
  root.dataset.themeMode = settings.theme;
  root.dataset.contrast = activeTheme.contrast;

  if (activeTheme.contrast === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  root.style.setProperty('--bg-wallpaper', resolvedBgWallpaper);
  root.style.setProperty('--surface-modal', tokens.surfaceModal);
  root.style.setProperty('--surface-sidebar', tokens.surfaceSidebar);
  root.style.setProperty('--surface-card', tokens.surfaceCard);
  root.style.setProperty('--surface-input', tokens.surfaceInput);
  root.style.setProperty('--surface-hover', tokens.surfaceHover);
  root.style.setProperty('--surface-active', tokens.surfaceActive);

  root.style.setProperty('--text-primary', tokens.textPrimary);
  root.style.setProperty('--text-secondary', tokens.textSecondary);
  root.style.setProperty('--text-muted', tokens.textMuted);

  root.style.setProperty('--border-subtle', tokens.borderSubtle);
  root.style.setProperty('--border-strong', tokens.borderStrong);

  root.style.setProperty('--glass-opacity', String(settings.panelOpacity));
  root.style.setProperty('--glass-rgb', tokens.glassRgb);
  root.style.setProperty('--glass-bg-elevated', tokens.glassBgElevated);
  root.style.setProperty('--glass-border', tokens.glassBorder);
  root.style.setProperty('--glass-border-subtle', tokens.glassBorderSubtle);
  root.style.setProperty('--glass-text', tokens.glassText);
  root.style.setProperty('--glass-text-muted', tokens.glassTextMuted);
  root.style.setProperty('--tile-bg', tokens.tileBg);
  root.style.setProperty('--tile-border', tokens.tileBorder);
  root.style.setProperty('--tile-shadow', tokens.tileShadow);
  root.style.setProperty('--panel-shadow', tokens.panelShadow);

  root.style.setProperty('--accent', accentTokens.accent);
  root.style.setProperty('--accent-color', accentTokens.accent);
  root.style.setProperty('--accent-hover', accentTokens.accentHover);
  root.style.setProperty('--accent-soft', accentTokens.accentSoft);
  root.style.setProperty('--accent-contrast', accentTokens.accentContrast);
  root.style.setProperty('--accent-text', accentTokens.accentText);

  root.style.setProperty('--desktop-text', desktopTokens.desktopText);
  root.style.setProperty('--desktop-text-muted', desktopTokens.desktopTextMuted);
  root.style.setProperty('--desktop-text-shadow', desktopTokens.desktopTextShadow);
  root.style.setProperty('--desktop-control-bg', desktopTokens.desktopControlBg);
  root.style.setProperty(
    '--desktop-control-hover-bg',
    desktopTokens.desktopControlHoverBg
  );

  root.style.setProperty('--calc-btn-bg', tokens.calcBtnBg);
  root.style.setProperty('--calc-btn-fn-bg', tokens.calcBtnFnBg);
  root.style.setProperty('--calc-btn-op-bg', accentTokens.accent);
  root.style.setProperty('--scrollbar-thumb', tokens.scrollbarThumb);
}

interface AppContextValue {
  state: NexusAppState;
  t: TranslationDict;
  isHydrated: boolean;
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
  createFolder: (title: string, initialBookmarks?: BookmarkTile[]) => void;
  renameFolder: (folderId: string, newTitle: string) => void;
  reorderItems: (sourceId: string, targetId: string) => void;
  groupItemsIntoFolder: (sourceId: string, targetId: string) => void;
  removeBookmarkFromFolder: (folderId: string, bookmarkId: string) => void;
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
  resetToFactoryDefaults: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<NexusAppState>(() => createDefaultAppState());
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const [storageQuotaWarning, setStorageQuotaWarning] = useState<boolean>(false);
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
    loadAppState().then((loaded) => {
      if (mounted) {
        setState(loaded);
        setIsHydrated(true);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (isHydrated) {
      saveAppState(state).then((res) => {
        if (res.quotaExceeded) {
          setStorageQuotaWarning(true);
        }
      });
    }
  }, [state, isHydrated]);

  const clearStorageQuotaWarning = useCallback(() => {
    setStorageQuotaWarning(false);
  }, []);

  const activeTheme = resolveConcreteTheme(state.settings.theme, systemPrefersDark);

  // Synchronously apply theme CSS tokens before browser paint
  useLayoutEffect(() => {
    applyThemeCssVariablesToDocument(activeTheme, state.settings);
  }, [activeTheme, state.settings]);

  const activeWorkspace =
    state.workspaces.find((w) => w.id === state.activeWorkspaceId) || state.workspaces[0];

  const updateActiveWorkspaceItems = useCallback(
    (updater: (items: SpeedDialItem[]) => SpeedDialItem[], targetWsId?: string) => {
      setState((prev) => {
        const wsId = targetWsId || prev.activeWorkspaceId;
        return {
          ...prev,
          workspaces: prev.workspaces.map((ws) =>
            ws.id === wsId ? { ...ws, items: updater(ws.items) } : ws
          ),
        };
      });
    },
    []
  );

  const updateSettings = useCallback(
    (partial: Partial<AppSettings>) => {
      setState((prev) => {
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
    [systemPrefersDark]
  );

  const setActiveWorkspace = useCallback((workspaceId: string) => {
    setState((prev) => ({
      ...prev,
      activeWorkspaceId: workspaceId,
    }));
  }, []);

  const addWorkspace = useCallback((name: string) => {
    const clean = name.trim();
    if (!clean) return;
    const newWs: Workspace = {
      id: `ws-${Date.now()}`,
      name: clean,
      icon: 'folder',
      items: [],
    };
    setState((prev) => ({
      ...prev,
      workspaces: [...prev.workspaces, newWs],
      activeWorkspaceId: newWs.id,
    }));
  }, []);

  const renameWorkspace = useCallback((workspaceId: string, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setState((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((ws) =>
        ws.id === workspaceId ? { ...ws, name: clean } : ws
      ),
    }));
  }, []);

  const deleteWorkspace = useCallback((workspaceId: string) => {
    setState((prev) => {
      if (prev.workspaces.length <= 1) return prev;
      const filtered = prev.workspaces.filter((ws) => ws.id !== workspaceId);
      const nextActive =
        prev.activeWorkspaceId === workspaceId ? filtered[0].id : prev.activeWorkspaceId;
      return {
        ...prev,
        workspaces: filtered,
        activeWorkspaceId: nextActive,
      };
    });
  }, []);

  const addBookmark = useCallback(
    (title: string, url: string, customIcon?: string, workspaceId?: string) => {
      const safeUrl = sanitizeHttpUrl(url);
      if (!safeUrl) return;
      const newBookmark: BookmarkTile = {
        id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
      updateActiveWorkspaceItems((items) => {
        if (folderId) {
          return items
            .map((item) => {
              if (item.id === folderId && item.type === 'folder') {
                return {
                  ...item,
                  children: item.children.filter((c) => c.id !== itemId),
                };
              }
              return item;
            })
            .filter((item) => !(item.type === 'folder' && item.children.length === 0));
        }
        return items.filter((item) => item.id !== itemId);
      });
    },
    [updateActiveWorkspaceItems]
  );

  const createFolder = useCallback(
    (title: string, initialBookmarks: BookmarkTile[] = []) => {
      const folder: FolderTile = {
        id: `folder-${Date.now()}`,
        type: 'folder',
        title: title.trim() || 'Новая папка',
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

  const groupItemsIntoFolder = useCallback(
    (sourceId: string, targetId: string) => {
      const defaultName = state.settings.language === 'ru' ? 'Новая папка' : 'New Folder';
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

  const toggleWidget = useCallback((widgetId: WidgetId, forceState?: boolean) => {
    setState((prev) => ({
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
  }, []);

  const updateWidgetOpacity = useCallback((opacity: number) => {
    setState((prev) => ({
      ...prev,
      widgets: {
        ...prev.widgets,
        opacity,
      },
    }));
  }, []);

  const updateWeatherConfig = useCallback((partial: Partial<WeatherWidgetConfig>) => {
    setState((prev) => ({
      ...prev,
      widgets: {
        ...prev.widgets,
        weather: {
          ...prev.widgets.weather,
          ...partial,
        },
      },
    }));
  }, []);

  const updateNotes = useCallback((notes: NoteItem[]) => {
    setState((prev) => ({
      ...prev,
      widgets: {
        ...prev.widgets,
        notes,
      },
    }));
  }, []);

  const updateCalculatorHistory = useCallback((history: string[]) => {
    setState((prev) => ({
      ...prev,
      widgets: {
        ...prev.widgets,
        calculatorHistory: history,
      },
    }));
  }, []);

  const updateCurrencyConfig = useCallback((partial: Partial<CurrencyWidgetConfig>) => {
    setState((prev) => ({
      ...prev,
      widgets: {
        ...prev.widgets,
        currency: {
          ...prev.widgets.currency,
          ...partial,
        },
      },
    }));
  }, []);

  const updateElementPosition = useCallback(
    (id: FloatingElementId, pos: WeatherFloatingPosition | null) => {
      setState((prev) => ({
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
    []
  );

  const resetAllElementPositions = useCallback(() => {
    setState((prev) => ({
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
  }, []);

  const updateMessengerDock = useCallback(
    (partial: Partial<Pick<MessengerDockConfig, 'showDock' | 'dockSize'>>) => {
      setState((prev) => ({
        ...prev,
        messengerDock: {
          ...prev.messengerDock,
          ...partial,
        },
      }));
    },
    []
  );

  const updateMessengerItem = useCallback(
    (id: string, updates: Partial<MessengerDockItem>) => {
      setState((prev) => ({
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
    []
  );

  const addMessengerItem = useCallback(
    (item: Omit<MessengerDockItem, 'id'>): string => {
      const safeUrl = sanitizeHttpUrl(item.url);
      if (!safeUrl) return '';
      const newId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const newItem: MessengerDockItem = {
        ...item,
        id: newId,
        title: item.title.trim() || safeUrl,
        url: safeUrl,
      };
      setState((prev) => ({
        ...prev,
        messengerDock: {
          ...prev.messengerDock,
          items: [...prev.messengerDock.items, newItem],
        },
      }));
      return newId;
    },
    []
  );

  const deleteMessengerItem = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      messengerDock: {
        ...prev.messengerDock,
        items: prev.messengerDock.items.filter((item) => item.id !== id),
      },
    }));
  }, []);

  const moveMessengerItem = useCallback(
    (id: string, direction: 'left' | 'right') => {
      setState((prev) => {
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
    []
  );

  const reorderMessengerItems = useCallback(
    (sourceId: string, targetId: string) => {
      if (sourceId === targetId) return;
      setState((prev) => {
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
    []
  );

  const resetMessengerItemToDefault = useCallback((id: string) => {
    setState((prev) => ({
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
  }, []);

  const resetMessengerDockToDefaults = useCallback(() => {
    setState((prev) => ({
      ...prev,
      messengerDock: createDefaultMessengerDockConfig(),
    }));
  }, []);

  const importFullState = useCallback((jsonString: string): boolean => {
    const sanitized = parseAndSanitizeAppState(jsonString);
    if (!sanitized) {
      return false;
    }
    setState(sanitized);
    return true;
  }, []);

  const resetToFactoryDefaults = useCallback(() => {
    const fresh = createDefaultAppState();
    setState(fresh);
  }, []);

  const t = getDictionary(state.settings.language);

  return (
    <AppContext.Provider
      value={{
        state,
        t,
        isHydrated,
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
        createFolder,
        renameFolder,
        reorderItems,
        groupItemsIntoFolder,
        removeBookmarkFromFolder,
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
        resetToFactoryDefaults,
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

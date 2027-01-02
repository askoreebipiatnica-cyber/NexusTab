/**
 * Manifest V3 Background Service Worker for Nexus Tab.
 * Tracks global Most-Recently-Used (MRU) tab activation order across windows and
 * executes Alt+Q (instant last-tab toggle) & Alt+W (floating Shadow DOM tab switcher).
 */

import { getDictionary, normalizeLanguageCode } from '../i18n';
import {
  AccentPresetId,
  normalizeThemeId,
  resolveAccentTokens,
  resolveConcreteTheme,
  ThemeId,
} from '../themes/themes';
import { syncExtensionToolbarIconFromSettings } from '../platform/toolbarIcon';
import {
  isValidTabId,
  pickToggleTargetTab,
  prioritizeWindowActiveTab,
  RawChromeTab,
  reconcileMruOrder,
  recordActivatedTab,
  removeClosedTabFromMru,
  sortTabsByMruOrder,
  SwitcherTabEntry,
} from './mru';
import {
  executeStartupTabLogic,
  handleExtensionInstalled,
  parseOpenOnStartupSetting,
  StartupTabPort,
} from './startup';
import {
  captureSessionSnapshot,
  handleSessionMemoryStartupCheck,
  parseRememberTabsSetting,
  sanitizePendingRestorePrompt,
  sanitizeSessionSnapshotRecord,
  SESSION_ACTIVE_MARKER_KEY,
  SESSION_PENDING_RESTORE_KEY,
  SESSION_SNAPSHOT_STORAGE_KEY,
  SessionMemoryPort,
  SessionMemoryTabLike,
  shouldSkipSnapshotOnTabRemove,
} from './sessionMemory';
import {
  createIdleRadioSnapshot,
  enforceRadioTabModeLifecycle,
  ensureSingleRadioOffscreenDocument,
  normalizeSnapshotForColdOpen,
  RADIO_OFFSCREEN_PATH,
  RADIO_STATE_STORAGE_KEY,
  RadioOffscreenPort,
  RadioPlaybackSnapshot,
  sanitizeRadioPlaybackSnapshot,
} from './radioController';
import { VideoLoaderController } from './videoLoaderController';
import {
  isAuthorizedExtensionPageSender,
  isAuthorizedOffscreenSender,
  isAuthorizedTabSwitcherSender,
} from './senderAuth';

const MRU_SESSION_KEY = 'nexus_mru_tab_ids_v1';
const APP_STORAGE_KEY = 'nexus_tab_state_v1';
const SESSION_SNAPSHOT_DEBOUNCE_MS = 450;

interface ChromeSessionArea {
  get: (
    keys: string[],
    callback?: (result: Record<string, unknown>) => void
  ) => Promise<Record<string, unknown>> | void;
  set: (
    items: Record<string, unknown>,
    callback?: () => void
  ) => Promise<void> | void;
  remove?: (keys: string | string[], callback?: () => void) => Promise<void> | void;
}

interface ChromeRuntimePortApi {
  tabs?: {
    query: (
      queryInfo: Record<string, unknown>,
      callback?: (tabs: RawChromeTab[]) => void
    ) => Promise<RawChromeTab[]> | void;
    update: (
      tabId: number,
      updateProperties: Record<string, unknown>,
      callback?: () => void
    ) => Promise<unknown> | void;
    create: (
      createProperties: { url?: string; active?: boolean; index?: number },
      callback?: (tab?: RawChromeTab) => void
    ) => Promise<RawChromeTab | undefined> | void;
    remove: (tabIds: number | number[], callback?: () => void) => Promise<void> | void;
    sendMessage: (
      tabId: number,
      message: unknown,
      callback?: (response?: unknown) => void
    ) => Promise<unknown> | void;
    onActivated?: {
      addListener: (
        listener: (activeInfo: { tabId: number; windowId: number }) => void
      ) => void;
    };
    onCreated?: {
      addListener: (listener: (tab: RawChromeTab) => void) => void;
    };
    onUpdated?: {
      addListener: (
        listener: (
          tabId: number,
          changeInfo: { url?: string; title?: string; pinned?: boolean; status?: string },
          tab: RawChromeTab
        ) => void
      ) => void;
    };
    onMoved?: {
      addListener: (listener: (tabId: number) => void) => void;
    };
    onAttached?: {
      addListener: (listener: (tabId: number) => void) => void;
    };
    onDetached?: {
      addListener: (listener: (tabId: number) => void) => void;
    };
    onRemoved?: {
      addListener: (
        listener: (tabId: number, removeInfo?: { isWindowClosing?: boolean }) => void
      ) => void;
    };
  };
  windows?: {
    WINDOW_ID_NONE?: number;
    update: (
      windowId: number,
      updateInfo: Record<string, unknown>,
      callback?: () => void
    ) => Promise<unknown> | void;
    onFocusChanged?: {
      addListener: (listener: (windowId: number) => void) => void;
    };
  };
  scripting?: {
    executeScript: (injection: {
      target: { tabId: number };
      files: string[];
    }) => Promise<unknown>;
  };
  commands?: {
    onCommand?: {
      addListener: (listener: (command: string) => void) => void;
    };
  };
  runtime?: {
    id?: string;
    lastError?: { message?: string };
    getURL?: (path: string) => string;
    getManifest?: () => {
      background?: { service_worker?: string };
      chrome_url_overrides?: { newtab?: string };
    };
    sendMessage?: (
      message: unknown,
      callback?: (response?: unknown) => void
    ) => Promise<unknown> | void;
    onInstalled?: {
      addListener: (listener: (details: { reason?: string }) => void) => void;
    };
    onStartup?: { addListener: (listener: () => void) => void };
    onMessage?: {
      addListener: (
        listener: (
          message: unknown,
          sender: unknown,
          sendResponse: (response?: unknown) => void
        ) => boolean | void
      ) => void;
    };
  };
  permissions?: {
    contains?: (
      query: { permissions?: string[]; origins?: string[] },
      callback?: (granted: boolean) => void
    ) => Promise<boolean> | void;
  };
  offscreen?: {
    hasDocument?: () => Promise<boolean>;
    createDocument?: (params: {
      url: string;
      reasons: string[];
      justification: string;
    }) => Promise<void>;
    closeDocument?: () => Promise<void>;
  };
  downloads?: {
    download?: (
      options: {
        url: string;
        filename?: string;
        saveAs?: boolean;
        conflictAction?: 'uniquify' | 'overwrite' | 'prompt';
      },
      callback?: (downloadId?: number) => void
    ) => Promise<number> | void;
    search?: (
      query: { id: number },
      callback?: (results: Array<{
        id: number;
        filename?: string;
        state?: 'in_progress' | 'interrupted' | 'complete';
        paused?: boolean;
        bytesReceived?: number;
        totalBytes?: number;
        fileSize?: number;
        error?: string;
      }>) => void
    ) => Promise<Array<{
      id: number;
      filename?: string;
      state?: 'in_progress' | 'interrupted' | 'complete';
      paused?: boolean;
      bytesReceived?: number;
      totalBytes?: number;
      fileSize?: number;
      error?: string;
    }>> | void;
    pause?: (downloadId: number, callback?: () => void) => Promise<void> | void;
    resume?: (downloadId: number, callback?: () => void) => Promise<void> | void;
    cancel?: (downloadId: number, callback?: () => void) => Promise<void> | void;
    erase?: (query: { id: number }, callback?: () => void) => Promise<number[]> | void;
    show?: (downloadId: number) => void;
    removeFile?: (downloadId: number, callback?: () => void) => Promise<void> | void;
    onChanged?: {
      addListener: (listener: (delta: {
        id: number;
        state?: { current?: string };
        paused?: { current?: boolean };
        error?: { current?: string };
      }) => void) => void;
    };
  };
  storage?: {
    session?: ChromeSessionArea;
    local?: ChromeSessionArea;
    onChanged?: {
      addListener: (
        listener: (
          changes: Record<string, { newValue?: unknown }>,
          areaName: string
        ) => void
      ) => void;
    };
  };
}

export interface SwitcherThemePalette {
  contrast: 'light' | 'dark';
  surfaceModal: string;
  surfaceInput: string;
  surfaceHover: string;
  surfaceActive: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  borderSubtle: string;
  borderStrong: string;
  panelShadow: string;
  accent: string;
  accentSoft: string;
  accentContrast: string;
}

export interface SwitcherPayload {
  tabs: SwitcherTabEntry[];
  themeMode: ThemeId;
  darkPalette: SwitcherThemePalette;
  lightPalette: SwitcherThemePalette;
  labels: {
    searchPlaceholder: string;
    footerHint: string;
    emptySearch: string;
    currentBadge: string;
    otherWindowBadge: string;
    closeTabAria: string;
    tabsCount: string;
  };
}

function getChrome(): ChromeRuntimePortApi | null {
  const g = globalThis as unknown as { chrome?: ChromeRuntimePortApi };
  return g.chrome ?? null;
}

function readStorageArea(
  area: ChromeSessionArea | undefined,
  keys: string[]
): Promise<Record<string, unknown>> {
  if (!area || typeof area.get !== 'function') {
    return Promise.resolve({});
  }
  return new Promise((resolve) => {
    try {
      const maybePromise = area.get(keys, (res) => {
        resolve(res && typeof res === 'object' ? res : {});
      });
      if (maybePromise && typeof (maybePromise as Promise<Record<string, unknown>>).then === 'function') {
        (maybePromise as Promise<Record<string, unknown>>)
          .then((res) => resolve(res && typeof res === 'object' ? res : {}))
          .catch(() => resolve({}));
      }
    } catch {
      resolve({});
    }
  });
}

function writeStorageArea(
  area: ChromeSessionArea | undefined,
  items: Record<string, unknown>
): Promise<void> {
  if (!area || typeof area.set !== 'function') {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    try {
      const maybePromise = area.set(items, () => resolve());
      if (maybePromise && typeof (maybePromise as Promise<void>).then === 'function') {
        (maybePromise as Promise<void>).then(() => resolve()).catch(() => resolve());
      }
    } catch {
      resolve();
    }
  });
}

function queryTabs(queryInfo: Record<string, unknown>): Promise<RawChromeTab[]> {
  const chromeApi = getChrome();
  if (!chromeApi?.tabs?.query) return Promise.resolve([]);
  return new Promise((resolve) => {
    try {
      const maybePromise = chromeApi.tabs!.query(queryInfo, (tabs) => {
        resolve(Array.isArray(tabs) ? tabs : []);
      });
      if (maybePromise && typeof (maybePromise as Promise<RawChromeTab[]>).then === 'function') {
        (maybePromise as Promise<RawChromeTab[]>)
          .then((tabs) => resolve(Array.isArray(tabs) ? tabs : []))
          .catch(() => resolve([]));
      }
    } catch {
      resolve([]);
    }
  });
}

function updateTabProps(
  tabId: number,
  props: Record<string, unknown>
): Promise<boolean> {
  const chromeApi = getChrome();
  if (!chromeApi?.tabs?.update) return Promise.resolve(false);
  return new Promise((resolve) => {
    try {
      const maybePromise = chromeApi.tabs!.update(tabId, props, () => {
        resolve(!chromeApi.runtime?.lastError);
      });
      if (maybePromise && typeof (maybePromise as Promise<unknown>).then === 'function') {
        (maybePromise as Promise<unknown>).then(() => resolve(true)).catch(() => resolve(false));
      }
    } catch {
      resolve(false);
    }
  });
}

function updateTabActive(tabId: number): Promise<boolean> {
  return updateTabProps(tabId, { active: true });
}

function createBrowserTab(createProps: {
  url?: string;
  active?: boolean;
  index?: number;
}): Promise<boolean> {
  const chromeApi = getChrome();
  if (!chromeApi?.tabs?.create) return Promise.resolve(false);
  return new Promise((resolve) => {
    try {
      const maybePromise = chromeApi.tabs!.create(createProps, () => {
        resolve(!chromeApi.runtime?.lastError);
      });
      if (maybePromise && typeof (maybePromise as Promise<unknown>).then === 'function') {
        (maybePromise as Promise<unknown>).then(() => resolve(true)).catch(() => resolve(false));
      }
    } catch {
      resolve(false);
    }
  });
}

function createStartupTabPort(): StartupTabPort {
  return {
    getOpenOnStartupSetting: async () => {
      const chromeApi = getChrome();
      const res = await readStorageArea(chromeApi?.storage?.local, [APP_STORAGE_KEY]);
      return parseOpenOnStartupSetting(res[APP_STORAGE_KEY]);
    },
    getNewTabUrl: () => {
      const chromeApi = getChrome();
      try {
        const newtabPath =
          chromeApi?.runtime?.getManifest?.()?.chrome_url_overrides?.newtab ||
          'index.html';
        return chromeApi?.runtime?.getURL?.(newtabPath) ?? '';
      } catch {
        return '';
      }
    },
    queryAllTabs: () => queryTabs({}),
    updateTab: async (tabId, props) => {
      await updateTabProps(tabId, props);
    },
    createTab: async (props) => {
      await createBrowserTab(props);
    },
    waitMs: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  };
}

function removeStorageArea(
  area: ChromeSessionArea | undefined,
  keys: string | string[]
): Promise<void> {
  if (!area || typeof area.remove !== 'function') {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    try {
      const maybePromise = area.remove!(keys, () => resolve());
      if (maybePromise && typeof (maybePromise as Promise<void>).then === 'function') {
        (maybePromise as Promise<void>).then(() => resolve()).catch(() => resolve());
      }
    } catch {
      resolve();
    }
  });
}

function getExtensionNewTabUrl(): string {
  const chromeApi = getChrome();
  try {
    const newtabPath =
      chromeApi?.runtime?.getManifest?.()?.chrome_url_overrides?.newtab ||
      'index.html';
    return chromeApi?.runtime?.getURL?.(newtabPath) ?? '';
  } catch {
    return '';
  }
}

let inMemorySessionActive = false;
let sessionCheckPromise: Promise<void> | null = null;
let sessionSnapshotTimer: ReturnType<typeof setTimeout> | null = null;

function createSessionMemoryPort(): SessionMemoryPort {
  const chromeApi = getChrome();
  const newTabUrl = getExtensionNewTabUrl();
  return {
    getRememberTabsSetting: async () => {
      const res = await readStorageArea(chromeApi?.storage?.local, [APP_STORAGE_KEY]);
      return parseRememberTabsSetting(res[APP_STORAGE_KEY]);
    },
    getNewTabUrl: () => newTabUrl,
    queryAllTabs: () => queryTabs({}) as Promise<SessionMemoryTabLike[]>,
    isSessionActive: async () => {
      if (inMemorySessionActive) return true;
      const res = await readStorageArea(chromeApi?.storage?.session, [
        SESSION_ACTIVE_MARKER_KEY,
      ]);
      const active = res[SESSION_ACTIVE_MARKER_KEY] === true;
      if (active) inMemorySessionActive = true;
      return active;
    },
    markSessionActive: async () => {
      inMemorySessionActive = true;
      await writeStorageArea(chromeApi?.storage?.session, {
        [SESSION_ACTIVE_MARKER_KEY]: true,
      });
    },
    readSavedSnapshot: async () => {
      const res = await readStorageArea(chromeApi?.storage?.local, [
        SESSION_SNAPSHOT_STORAGE_KEY,
      ]);
      return sanitizeSessionSnapshotRecord(res[SESSION_SNAPSHOT_STORAGE_KEY], newTabUrl);
    },
    writeSavedSnapshot: async (record) => {
      await writeStorageArea(chromeApi?.storage?.local, {
        [SESSION_SNAPSHOT_STORAGE_KEY]: record,
      });
    },
    readPendingPrompt: async () => {
      const res = await readStorageArea(chromeApi?.storage?.local, [
        SESSION_PENDING_RESTORE_KEY,
      ]);
      return sanitizePendingRestorePrompt(res[SESSION_PENDING_RESTORE_KEY], newTabUrl);
    },
    writePendingPrompt: async (prompt) => {
      if (!prompt) {
        await removeStorageArea(chromeApi?.storage?.local, SESSION_PENDING_RESTORE_KEY);
        return;
      }
      await writeStorageArea(chromeApi?.storage?.local, {
        [SESSION_PENDING_RESTORE_KEY]: prompt,
      });
    },
  };
}

function ensureSessionMemoryInitialized(): Promise<void> {
  if (!sessionCheckPromise) {
    sessionCheckPromise = handleSessionMemoryStartupCheck(createSessionMemoryPort())
      .then(() => undefined)
      .catch(() => {
        sessionCheckPromise = null;
      });
  }
  return sessionCheckPromise;
}

function cancelScheduledSessionSnapshot(): void {
  if (sessionSnapshotTimer !== null) {
    clearTimeout(sessionSnapshotTimer);
    sessionSnapshotTimer = null;
  }
}

async function saveLiveSessionSnapshotNow(forceAfterDecision: boolean = false): Promise<void> {
  await ensureSessionMemoryInitialized();
  const port = createSessionMemoryPort();
  const rememberEnabled = await port.getRememberTabsSetting();
  if (!rememberEnabled) return;

  if (!forceAfterDecision) {
    const pendingPrompt = await port.readPendingPrompt();
    if (pendingPrompt && pendingPrompt.tabs.length > 0) {
      // Do not clobber pre-crash tabs while user has not answered Yes/No yet
      return;
    }
  }

  const openTabs = await port.queryAllTabs();
  const snapshot = captureSessionSnapshot(openTabs, port.getNewTabUrl());
  await port.writeSavedSnapshot(snapshot);
}

function scheduleLiveSessionSnapshot(): void {
  cancelScheduledSessionSnapshot();
  sessionSnapshotTimer = setTimeout(() => {
    sessionSnapshotTimer = null;
    void saveLiveSessionSnapshotNow();
  }, SESSION_SNAPSHOT_DEBOUNCE_MS);
}

let radioLifecycleChain: Promise<unknown> = Promise.resolve();
function serializeRadioWork<T>(task: () => Promise<T>): Promise<T> {
  const next = radioLifecycleChain.then(task, task);
  radioLifecycleChain = next.catch(() => undefined);
  return next;
}

function sendRuntimeMessageSafe<T = unknown>(
  message: Record<string, unknown>
): Promise<T | null> {
  const chromeApi = getChrome();
  if (!chromeApi?.runtime?.sendMessage) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const maybePromise = chromeApi.runtime!.sendMessage!(message, (res) => {
        if (chromeApi.runtime?.lastError) {
          resolve(null);
          return;
        }
        resolve((res ?? null) as T | null);
      });
      if (maybePromise && typeof (maybePromise as Promise<unknown>).then === 'function') {
        (maybePromise as Promise<unknown>)
          .then((res) => resolve((res ?? null) as T | null))
          .catch(() => resolve(null));
      }
    } catch {
      resolve(null);
    }
  });
}

function createRadioOffscreenPort(): RadioOffscreenPort {
  const chromeApi = getChrome();
  const newTabUrl = getExtensionNewTabUrl();
  return {
    getNewTabUrl: () => newTabUrl,
    queryAllTabs: () => queryTabs({}),
    hasOffscreenDocument: async () => {
      if (typeof chromeApi?.offscreen?.hasDocument === 'function') {
        try {
          return await chromeApi.offscreen.hasDocument();
        } catch {
          return false;
        }
      }
      return false;
    },
    createOffscreenDocument: async () => {
      if (typeof chromeApi?.offscreen?.createDocument !== 'function') {
        return false;
      }
      try {
        await chromeApi.offscreen.createDocument({
          url: RADIO_OFFSCREEN_PATH,
          reasons: ['AUDIO_PLAYBACK'],
          justification:
            'Play user-selected Nexus Radio internet audio stream across open NexusTab tabs.',
        });
        return true;
      } catch {
        // Might already exist due to race
        return typeof chromeApi.offscreen.hasDocument === 'function'
          ? await chromeApi.offscreen.hasDocument().catch(() => false)
          : false;
      }
    },
    closeOffscreenDocument: async () => {
      if (typeof chromeApi?.offscreen?.closeDocument !== 'function') return;
      try {
        await chromeApi.offscreen.closeDocument();
      } catch {
        // Ignore if already closed
      }
    },
    sendToOffscreen: async (message) => {
      const res = await sendRuntimeMessageSafe<RadioPlaybackSnapshot>(message);
      return res ? sanitizeRadioPlaybackSnapshot(res) : null;
    },
    broadcastState: (snapshot) => {
      void sendRuntimeMessageSafe({
        type: 'NEXUS_RADIO_STATE_CHANGED',
        state: snapshot,
      });
    },
    saveState: async (snapshot) => {
      await writeStorageArea(chromeApi?.storage?.local, {
        [RADIO_STATE_STORAGE_KEY]: snapshot,
      });
    },
    loadState: async () => {
      const res = await readStorageArea(chromeApi?.storage?.local, [
        RADIO_STATE_STORAGE_KEY,
      ]);
      const raw = res[RADIO_STATE_STORAGE_KEY];
      return raw ? sanitizeRadioPlaybackSnapshot(raw) : null;
    },
  };
}

let radioCloseTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleRadioTabModeCheck(): void {
  if (radioCloseTimer !== null) clearTimeout(radioCloseTimer);
  // Short grace window so reloading/replacing a NexusTab tab doesn't cut audio prematurely
  radioCloseTimer = setTimeout(() => {
    radioCloseTimer = null;
    void serializeRadioWork(() =>
      enforceRadioTabModeLifecycle(createRadioOffscreenPort())
    );
  }, 550);
}

let videoLoaderControllerInstance: VideoLoaderController | null = null;
function getVideoLoaderController(): VideoLoaderController {
  if (!videoLoaderControllerInstance) {
    const chromeApi = getChrome();
    videoLoaderControllerInstance = new VideoLoaderController({
      downloads: chromeApi?.downloads,
      storageLocal: chromeApi?.storage?.local,
      onStatusBroadcast: (status) => {
        void sendRuntimeMessageSafe({
          type: 'NEXUS_VL_STATUS_CHANGED',
          status,
        });
      },
      getLastError: () => chromeApi?.runtime?.lastError?.message,
    });
  }
  return videoLoaderControllerInstance;
}

function focusBrowserWindow(windowId: number | undefined): Promise<void> {
  const chromeApi = getChrome();
  if (!chromeApi?.windows?.update || typeof windowId !== 'number' || windowId < 0) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    try {
      const maybePromise = chromeApi.windows!.update(windowId, { focused: true }, () => resolve());
      if (maybePromise && typeof (maybePromise as Promise<unknown>).then === 'function') {
        (maybePromise as Promise<unknown>).then(() => resolve()).catch(() => resolve());
      }
    } catch {
      resolve();
    }
  });
}

function removeBrowserTab(tabId: number): Promise<boolean> {
  const chromeApi = getChrome();
  if (!chromeApi?.tabs?.remove) return Promise.resolve(false);
  return new Promise((resolve) => {
    try {
      const maybePromise = chromeApi.tabs!.remove(tabId, () => {
        resolve(!chromeApi.runtime?.lastError);
      });
      if (maybePromise && typeof (maybePromise as Promise<void>).then === 'function') {
        (maybePromise as Promise<void>).then(() => resolve(true)).catch(() => resolve(false));
      }
    } catch {
      resolve(false);
    }
  });
}

function sendTabMessage(tabId: number, message: unknown): Promise<boolean> {
  const chromeApi = getChrome();
  if (!chromeApi?.tabs?.sendMessage) return Promise.resolve(false);
  return new Promise((resolve) => {
    try {
      const maybePromise = chromeApi.tabs!.sendMessage(tabId, message, () => {
        resolve(!chromeApi.runtime?.lastError);
      });
      if (maybePromise && typeof (maybePromise as Promise<unknown>).then === 'function') {
        (maybePromise as Promise<unknown>)
          .then(() => resolve(true))
          .catch(() => resolve(false));
      }
    } catch {
      resolve(false);
    }
  });
}

function isRestrictedScriptUrl(url: string | undefined): boolean {
  if (!url) return false;
  return /^(chrome|chrome-extension|edge|about|devtools|view-source|chrome-search):/i.test(url) ||
    /^https:\/\/chromewebstore\.google\.com\//i.test(url) ||
    /^https:\/\/chrome\.google\.com\/webstore/i.test(url);
}

let inMemoryMru: number[] = [];
let hasHydratedMru = false;
let mruWorkChain: Promise<unknown> = Promise.resolve();

function serializeMruWork<T>(task: () => Promise<T>): Promise<T> {
  const next = mruWorkChain.then(task, task);
  mruWorkChain = next.catch(() => undefined);
  return next;
}

async function ensureHydratedMru(): Promise<number[]> {
  if (hasHydratedMru) {
    return inMemoryMru;
  }
  const chromeApi = getChrome();
  const stored = await readStorageArea(chromeApi?.storage?.session, [MRU_SESSION_KEY]);
  const rawList = stored[MRU_SESSION_KEY];
  if (Array.isArray(rawList)) {
    inMemoryMru = rawList.filter((id): id is number => isValidTabId(id));
  }
  hasHydratedMru = true;
  if (inMemoryMru.length === 0) {
    const [openTabs, activeTabs] = await Promise.all([
      queryTabs({}),
      queryTabs({ active: true, lastFocusedWindow: true }),
    ]);
    inMemoryMru = reconcileMruOrder(inMemoryMru, openTabs, activeTabs[0]?.id);
    await writeStorageArea(chromeApi?.storage?.session, {
      [MRU_SESSION_KEY]: inMemoryMru,
    });
  }
  return inMemoryMru;
}

async function saveMru(nextMru: number[]): Promise<void> {
  inMemoryMru = nextMru;
  hasHydratedMru = true;
  const chromeApi = getChrome();
  await writeStorageArea(chromeApi?.storage?.session, {
    [MRU_SESSION_KEY]: nextMru,
  });
}

async function syncMruFromOpenTabs(): Promise<void> {
  await serializeMruWork(async () => {
    await ensureHydratedMru();
    const [openTabs, activeTabs] = await Promise.all([
      queryTabs({}),
      queryTabs({ active: true, lastFocusedWindow: true }),
    ]);
    const reconciled = reconcileMruOrder(inMemoryMru, openTabs, activeTabs[0]?.id);
    await saveMru(reconciled);
  });
}

function buildPalette(
  themeId: ThemeId,
  prefersDark: boolean,
  accentColor: AccentPresetId,
  customAccentColor: string
): SwitcherThemePalette {
  const themeDef = resolveConcreteTheme(themeId, prefersDark);
  const accent = resolveAccentTokens(themeDef, accentColor, customAccentColor);
  return {
    contrast: themeDef.contrast,
    surfaceModal: themeDef.tokens.surfaceModal,
    surfaceInput: themeDef.tokens.surfaceInput,
    surfaceHover: themeDef.tokens.surfaceHover,
    surfaceActive: themeDef.tokens.surfaceActive,
    textPrimary: themeDef.tokens.textPrimary,
    textSecondary: themeDef.tokens.textSecondary,
    textMuted: themeDef.tokens.textMuted,
    borderSubtle: themeDef.tokens.borderSubtle,
    borderStrong: themeDef.tokens.borderStrong,
    panelShadow: themeDef.tokens.panelShadow,
    accent: accent.accent,
    accentSoft: accent.accentSoft,
    accentContrast: accent.accentContrast,
  };
}

interface StoredSettingsSnapshot {
  theme?: unknown;
  accentColor?: unknown;
  customAccentColor?: unknown;
  language?: unknown;
}

function parseRawStoredState(raw: unknown): { settings?: StoredSettingsSnapshot } | undefined {
  if (!raw) return undefined;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object') {
        return parsed as { settings?: StoredSettingsSnapshot };
      }
      return undefined;
    } catch {
      return undefined;
    }
  }
  if (typeof raw === 'object') {
    return raw as { settings?: StoredSettingsSnapshot };
  }
  return undefined;
}

async function readStoredSettingsFromLocal(): Promise<{
  themeMode: ThemeId;
  accentColor: AccentPresetId;
  customAccentColor: string;
  language: ReturnType<typeof normalizeLanguageCode>;
}> {
  const chromeApi = getChrome();
  const res = await readStorageArea(chromeApi?.storage?.local, [APP_STORAGE_KEY]);
  const rawState = parseRawStoredState(res[APP_STORAGE_KEY]);
  const settings = rawState?.settings;

  return {
    themeMode: normalizeThemeId(settings?.theme, 'macos-dark'),
    accentColor:
      typeof settings?.accentColor === 'string'
        ? (settings.accentColor as AccentPresetId)
        : 'theme',
    customAccentColor:
      typeof settings?.customAccentColor === 'string'
        ? settings.customAccentColor
        : '#007aff',
    language: normalizeLanguageCode(settings?.language, 'en'),
  };
}

async function syncToolbarIconFromRawState(rawStateValue?: unknown): Promise<void> {
  if (rawStateValue !== undefined) {
    const parsed = parseRawStoredState(rawStateValue);
    const settings = parsed?.settings;
    await syncExtensionToolbarIconFromSettings(
      {
        theme: normalizeThemeId(settings?.theme, 'macos-dark'),
        accentColor:
          typeof settings?.accentColor === 'string'
            ? (settings.accentColor as AccentPresetId)
            : 'theme',
        customAccentColor:
          typeof settings?.customAccentColor === 'string'
            ? settings.customAccentColor
            : '#007aff',
      },
      true
    );
    return;
  }

  const stored = await readStoredSettingsFromLocal();
  await syncExtensionToolbarIconFromSettings(
    {
      theme: stored.themeMode,
      accentColor: stored.accentColor,
      customAccentColor: stored.customAccentColor,
    },
    true
  );
}

async function loadSwitcherAppearance(): Promise<{
  themeMode: ThemeId;
  darkPalette: SwitcherThemePalette;
  lightPalette: SwitcherThemePalette;
  labels: SwitcherPayload['labels'];
}> {
  const { themeMode, accentColor, customAccentColor, language } =
    await readStoredSettingsFromLocal();
  const dict = getDictionary(language);

  return {
    themeMode,
    darkPalette: buildPalette(themeMode, true, accentColor, customAccentColor),
    lightPalette: buildPalette(themeMode, false, accentColor, customAccentColor),
    labels: {
      searchPlaceholder: dict.tabSwitcher.searchPlaceholder,
      footerHint: dict.tabSwitcher.footerHint,
      emptySearch: dict.tabSwitcher.emptySearch,
      currentBadge: dict.tabSwitcher.currentBadge,
      otherWindowBadge: dict.tabSwitcher.otherWindowBadge,
      closeTabAria: dict.tabSwitcher.closeTabAria,
      tabsCount: dict.tabSwitcher.tabsCount,
    },
  };
}

async function activateTabAndPromoteMru(tabId: number, windowId?: number): Promise<void> {
  await focusBrowserWindow(windowId);
  await updateTabActive(tabId);
  await serializeMruWork(async () => {
    const mru = await ensureHydratedMru();
    await saveMru(recordActivatedTab(mru, tabId));
  });
}

async function handleToggleLastTab(): Promise<void> {
  const [mru, openTabs, activeTabs] = await Promise.all([
    serializeMruWork(() => ensureHydratedMru()),
    queryTabs({}),
    queryTabs({ active: true, lastFocusedWindow: true }),
  ]);

  const currentTabId = activeTabs[0]?.id;
  const reconciled = reconcileMruOrder(mru, openTabs, currentTabId);
  const target = pickToggleTargetTab(reconciled, openTabs, currentTabId);
  if (!target || !isValidTabId(target.id)) {
    return;
  }

  await activateTabAndPromoteMru(target.id, target.windowId);
}

async function handleOpenTabSwitcher(): Promise<void> {
  const chromeApi = getChrome();
  const [mru, openTabs, activeTabs, appearance] = await Promise.all([
    serializeMruWork(() => ensureHydratedMru()),
    queryTabs({}),
    queryTabs({ active: true, lastFocusedWindow: true }),
    loadSwitcherAppearance(),
  ]);

  const activeTab = activeTabs[0];
  if (!activeTab || !isValidTabId(activeTab.id)) {
    return;
  }

  const reconciledMru = reconcileMruOrder(mru, openTabs, activeTab.id);
  const sortedTabs = sortTabsByMruOrder(
    reconciledMru,
    openTabs,
    activeTab.windowId,
    activeTab.id
  );

  const message = {
    type: 'NEXUS_TAB_SWITCHER_COMMAND',
    payload: {
      tabs: sortedTabs,
      themeMode: appearance.themeMode,
      darkPalette: appearance.darkPalette,
      lightPalette: appearance.lightPalette,
      labels: appearance.labels,
    } satisfies SwitcherPayload,
  };

  const deliveredImmediately = await sendTabMessage(activeTab.id, message);
  if (deliveredImmediately) {
    return;
  }

  const hasScriptingPerm = await new Promise<boolean>((resolve) => {
    const perms = (
      chromeApi as unknown as {
        permissions?: {
          contains?: (
            q: { permissions: string[] },
            cb: (ok: boolean) => void
          ) => void;
        };
      }
    )?.permissions;
    if (!perms?.contains) {
      resolve(Boolean(chromeApi?.scripting?.executeScript));
      return;
    }
    try {
      perms.contains({ permissions: ['scripting'] }, (ok) => {
        if (chromeApi?.runtime?.lastError) {
          resolve(false);
          return;
        }
        resolve(Boolean(ok));
      });
    } catch {
      resolve(false);
    }
  });

  if (
    !hasScriptingPerm ||
    isRestrictedScriptUrl(activeTab.url) ||
    !chromeApi?.scripting?.executeScript
  ) {
    await handleToggleLastTab();
    return;
  }

  try {
    const swPath =
      chromeApi.runtime?.getManifest?.()?.background?.service_worker ?? '';
    const scriptPrefix = swPath.includes('/')
      ? swPath.slice(0, swPath.lastIndexOf('/') + 1)
      : '';
    await chromeApi.scripting.executeScript({
      target: { tabId: activeTab.id },
      files: [`${scriptPrefix}tab-switcher.js`],
    });
    const deliveredAfterInject = await sendTabMessage(activeTab.id, message);
    if (!deliveredAfterInject) {
      await handleToggleLastTab();
    }
  } catch {
    await handleToggleLastTab();
  }
}

function registerBackgroundListeners(): void {
  const chromeApi = getChrome();
  if (!chromeApi) return;

  void syncToolbarIconFromRawState();
  void ensureSessionMemoryInitialized();

  chromeApi.runtime?.onInstalled?.addListener((details) => {
    void (async () => {
      await handleExtensionInstalled(details, createStartupTabPort());
      await ensureSessionMemoryInitialized();
      await syncMruFromOpenTabs();
      await syncToolbarIconFromRawState();
    })();
  });

  chromeApi.runtime?.onStartup?.addListener(() => {
    void (async () => {
      await ensureSessionMemoryInitialized();
      await executeStartupTabLogic(createStartupTabPort());
      await syncMruFromOpenTabs();
      await syncToolbarIconFromRawState();
    })();
  });

  chromeApi.storage?.onChanged?.addListener((changes, areaName) => {
    if (areaName !== 'local' || !(APP_STORAGE_KEY in changes)) return;
    void syncToolbarIconFromRawState(changes[APP_STORAGE_KEY]?.newValue);
    const rememberEnabled = parseRememberTabsSetting(changes[APP_STORAGE_KEY]?.newValue);
    if (!rememberEnabled) {
      cancelScheduledSessionSnapshot();
      void removeStorageArea(chromeApi.storage?.local, [
        SESSION_PENDING_RESTORE_KEY,
        SESSION_SNAPSHOT_STORAGE_KEY,
      ]);
    } else {
      scheduleLiveSessionSnapshot();
    }
  });

  chromeApi.tabs?.onActivated?.addListener((activeInfo) => {
    if (!activeInfo || !isValidTabId(activeInfo.tabId)) return;
    void serializeMruWork(async () => {
      const mru = await ensureHydratedMru();
      await saveMru(recordActivatedTab(mru, activeInfo.tabId));
    });
  });

  chromeApi.tabs?.onCreated?.addListener(() => {
    scheduleLiveSessionSnapshot();
  });

  chromeApi.tabs?.onUpdated?.addListener((_tabId, changeInfo) => {
    if (
      changeInfo &&
      (changeInfo.url !== undefined ||
        changeInfo.title !== undefined ||
        changeInfo.pinned !== undefined ||
        changeInfo.status === 'complete')
    ) {
      scheduleLiveSessionSnapshot();
      if (changeInfo.url !== undefined) {
        scheduleRadioTabModeCheck();
      }
    }
  });

  chromeApi.tabs?.onMoved?.addListener(() => {
    scheduleLiveSessionSnapshot();
  });

  chromeApi.tabs?.onAttached?.addListener(() => {
    scheduleLiveSessionSnapshot();
  });

  chromeApi.tabs?.onDetached?.addListener(() => {
    scheduleLiveSessionSnapshot();
  });

  chromeApi.tabs?.onRemoved?.addListener((tabId, removeInfo) => {
    if (!isValidTabId(tabId)) return;
    void serializeMruWork(async () => {
      const mru = await ensureHydratedMru();
      await saveMru(removeClosedTabFromMru(mru, tabId));
    });
    scheduleRadioTabModeCheck();
    if (shouldSkipSnapshotOnTabRemove(removeInfo)) {
      cancelScheduledSessionSnapshot();
      return;
    }
    scheduleLiveSessionSnapshot();
  });

  chromeApi.windows?.onFocusChanged?.addListener((windowId) => {
    const noneId = chromeApi.windows?.WINDOW_ID_NONE ?? -1;
    if (typeof windowId !== 'number' || windowId === noneId || windowId < 0) {
      return;
    }
    void serializeMruWork(async () => {
      const mru = await ensureHydratedMru();
      const windowTabs = await queryTabs({ windowId });
      await saveMru(prioritizeWindowActiveTab(mru, windowTabs, windowId));
    });
  });

  chromeApi.commands?.onCommand?.addListener((command) => {
    if (command === 'toggle-last-tab') {
      void handleToggleLastTab();
    } else if (command === 'open-tab-switcher') {
      void handleOpenTabSwitcher();
    }
  });

  chromeApi.runtime?.onMessage?.addListener((message, sender, sendResponse) => {
    const runtimeId = chromeApi.runtime?.id;
    const senderObj =
      sender && typeof sender === 'object'
        ? (sender as { id?: unknown; url?: unknown; tab?: unknown })
        : null;
    if (!runtimeId || typeof runtimeId !== 'string' || !senderObj || senderObj.id !== runtimeId) {
      return undefined;
    }
    const getExtUrl = (path: string): string => {
      try {
        const fn = (chromeApi.runtime as { getURL?: (p: string) => string } | undefined)?.getURL;
        return typeof fn === 'function' ? fn(path) : '';
      } catch {
        return '';
      }
    };
    const isExtensionPageSender = (): boolean =>
      isAuthorizedExtensionPageSender(sender, runtimeId, getExtUrl(''));
    const isTabSwitcherSender = (): boolean =>
      isAuthorizedTabSwitcherSender(sender, runtimeId, getExtUrl(''));
    const isOffscreenSender = (): boolean =>
      isAuthorizedOffscreenSender(
        sender,
        runtimeId,
        getExtUrl(''),
        getExtUrl(RADIO_OFFSCREEN_PATH)
      );

    const safeRespond = (payload: unknown): void => {
      try {
        sendResponse(payload);
      } catch {
        // Sender port may already be closed
      }
    };

    if (!message || typeof message !== 'object') return undefined;
    const msg = message as {
      type?: unknown;
      tabId?: unknown;
      windowId?: unknown;
    };

    if (msg.type === 'NEXUS_SWITCH_TAB') {
      if (!isTabSwitcherSender() || !isValidTabId(msg.tabId)) {
        return undefined;
      }
      const targetTabId = msg.tabId;
      const targetWindowId =
        typeof msg.windowId === 'number' &&
        Number.isInteger(msg.windowId) &&
        msg.windowId >= 0
          ? msg.windowId
          : undefined;
      void activateTabAndPromoteMru(targetTabId, targetWindowId)
        .then(() => safeRespond({ ok: true }))
        .catch(() => safeRespond({ ok: false }));
      return true;
    }

    if (msg.type === 'NEXUS_CLOSE_TAB') {
      if (!isTabSwitcherSender() || !isValidTabId(msg.tabId)) {
        return undefined;
      }
      const closingTabId = msg.tabId;
      void (async () => {
        await removeBrowserTab(closingTabId);
        await serializeMruWork(async () => {
          const mru = await ensureHydratedMru();
          await saveMru(removeClosedTabFromMru(mru, closingTabId));
        });
        const [mru, openTabs, activeTabs] = await Promise.all([
          serializeMruWork(() => ensureHydratedMru()),
          queryTabs({}),
          queryTabs({ active: true, lastFocusedWindow: true }),
        ]);
        const updatedTabs = sortTabsByMruOrder(
          mru,
          openTabs,
          activeTabs[0]?.windowId,
          activeTabs[0]?.id
        );
        return { ok: true, tabs: updatedTabs };
      })()
        .then((res) => safeRespond(res))
        .catch(() => safeRespond({ ok: false, tabs: [] }));
      return true;
    }

    if (msg.type === 'NEXUS_REFRESH_SESSION_SNAPSHOT') {
      if (!isExtensionPageSender()) return undefined;
      void saveLiveSessionSnapshotNow(true)
        .then(() => safeRespond({ ok: true }))
        .catch(() => safeRespond({ ok: false }));
      return true;
    }

    if (msg.type === 'NEXUS_OFFSCREEN_RADIO_STATE') {
      if (!isOffscreenSender()) return undefined;
      const rawState = (msg as { state?: unknown }).state;
      const clean = sanitizeRadioPlaybackSnapshot(rawState);
      const port = createRadioOffscreenPort();
      void port
        .saveState(clean)
        .then(() => {
          port.broadcastState(clean);
        })
        .catch(() => undefined);
      safeRespond({ ok: true });
      return undefined;
    }

    if (msg.type === 'NEXUS_RADIO_GET_STATE') {
      if (!isExtensionPageSender()) return undefined;
      void serializeRadioWork(async () => {
        const port = createRadioOffscreenPort();
        const hasDoc = await port.hasOffscreenDocument();
        if (hasDoc) {
          const live = await port.sendToOffscreen({
            type: 'NEXUS_OFFSCREEN_RADIO_GET_STATE',
          });
          if (live) return live;
        }
        const saved = await port.loadState();
        return normalizeSnapshotForColdOpen(saved);
      })
        .then((snapshot) => safeRespond(snapshot))
        .catch(() => safeRespond(createIdleRadioSnapshot()));
      return true;
    }

    if (msg.type === 'NEXUS_RADIO_PLAY') {
      if (!isExtensionPageSender()) return undefined;
      const payload = (msg as { payload?: unknown }).payload;
      void serializeRadioWork(async () => {
        const port = createRadioOffscreenPort();
        const ready = await ensureSingleRadioOffscreenDocument(port);
        const clean = sanitizeRadioPlaybackSnapshot(payload);
        if (!ready) {
          return { ...clean, status: 'unavailable' as const, errorCode: 'no-offscreen' };
        }
        const res = await port.sendToOffscreen({
          type: 'NEXUS_OFFSCREEN_RADIO_PLAY',
          payload: clean,
        });
        const finalState = res ?? { ...clean, status: 'loading' as const };
        await port.saveState(finalState);
        port.broadcastState(finalState);
        return finalState;
      })
        .then((snapshot) => safeRespond(snapshot))
        .catch(() =>
          safeRespond({
            ...sanitizeRadioPlaybackSnapshot(payload),
            status: 'error',
            errorCode: 'connection-failed',
          })
        );
      return true;
    }

    if (msg.type === 'NEXUS_RADIO_PAUSE') {
      if (!isExtensionPageSender()) return undefined;
      void serializeRadioWork(async () => {
        const port = createRadioOffscreenPort();
        if (await port.hasOffscreenDocument()) {
          const res = await port.sendToOffscreen({ type: 'NEXUS_OFFSCREEN_RADIO_PAUSE' });
          if (res) {
            await port.saveState(res);
            port.broadcastState(res);
            return res;
          }
        }
        const prev = normalizeSnapshotForColdOpen(await port.loadState());
        await port.saveState(prev);
        return prev;
      })
        .then((snapshot) => safeRespond(snapshot))
        .catch(() => safeRespond(createIdleRadioSnapshot()));
      return true;
    }

    if (msg.type === 'NEXUS_RADIO_STOP') {
      if (!isExtensionPageSender()) return undefined;
      void serializeRadioWork(async () => {
        const port = createRadioOffscreenPort();
        if (await port.hasOffscreenDocument()) {
          await port.sendToOffscreen({ type: 'NEXUS_OFFSCREEN_RADIO_STOP' });
          await port.closeOffscreenDocument();
        }
        const prev = normalizeSnapshotForColdOpen(await port.loadState());
        const stopped = { ...prev, status: 'ready' as const, errorCode: null };
        await port.saveState(stopped);
        port.broadcastState(stopped);
        return stopped;
      })
        .then((snapshot) => safeRespond(snapshot))
        .catch(() => safeRespond(createIdleRadioSnapshot()));
      return true;
    }

    if (msg.type === 'NEXUS_RADIO_SET_VOLUME') {
      if (!isExtensionPageSender()) return undefined;
      const vol = (msg as { volume?: unknown }).volume;
      const muted = (msg as { muted?: unknown }).muted;
      void serializeRadioWork(async () => {
        const port = createRadioOffscreenPort();
        if (await port.hasOffscreenDocument()) {
          const res = await port.sendToOffscreen({
            type: 'NEXUS_OFFSCREEN_RADIO_SET_VOLUME',
            volume: vol,
            muted,
          });
          if (res) {
            await port.saveState(res);
            port.broadcastState(res);
            return res;
          }
        }
        const prev = normalizeSnapshotForColdOpen(await port.loadState());
        const nextVol =
          typeof vol === 'number' && Number.isFinite(vol)
            ? Math.min(1, Math.max(0, vol))
            : prev.volume;
        const nextMuted = typeof muted === 'boolean' ? muted : prev.muted;
        const updated = { ...prev, volume: nextVol, muted: nextMuted };
        await port.saveState(updated);
        port.broadcastState(updated);
        return updated;
      })
        .then((snapshot) => safeRespond(snapshot))
        .catch(() => safeRespond(createIdleRadioSnapshot()));
      return true;
    }

    if (msg.type === 'NEXUS_VL_GET_STATUS') {
      if (!isExtensionPageSender()) return undefined;
      void getVideoLoaderController()
        .getStatus()
        .then((status) => safeRespond(status))
        .catch(() => safeRespond({ phase: 'idle', progress: 0 }));
      return true;
    }

    if (msg.type === 'NEXUS_VL_RESOLVE_DOWNLOAD') {
      if (!isExtensionPageSender()) return undefined;
      const rawUrl = (msg as { url?: unknown }).url;
      const rawFolder = (msg as { folder?: unknown }).folder;
      const rawSaveAs = (msg as { saveAs?: unknown }).saveAs;
      if (typeof rawUrl !== 'string' || rawUrl.length > 2048) {
        safeRespond({ phase: 'error', progress: 0, errorCode: 'BAD_URL' });
        return undefined;
      }
      void getVideoLoaderController()
        .resolveAndDownload({
          url: rawUrl,
          folder: typeof rawFolder === 'string' ? rawFolder : '',
          saveAs: typeof rawSaveAs === 'boolean' ? rawSaveAs : undefined,
        })
        .then((status) => safeRespond(status))
        .catch(() => safeRespond({ phase: 'error', progress: 0, errorCode: 'DOWNLOAD_FAILED' }));
      return true;
    }

    if (msg.type === 'NEXUS_VL_PAUSE') {
      if (!isExtensionPageSender()) return undefined;
      void getVideoLoaderController()
        .pause()
        .then((status) => safeRespond(status))
        .catch(() => safeRespond({ phase: 'idle', progress: 0 }));
      return true;
    }

    if (msg.type === 'NEXUS_VL_RESUME') {
      if (!isExtensionPageSender()) return undefined;
      void getVideoLoaderController()
        .resume()
        .then((status) => safeRespond(status))
        .catch(() => safeRespond({ phase: 'idle', progress: 0 }));
      return true;
    }

    if (msg.type === 'NEXUS_VL_CANCEL') {
      if (!isExtensionPageSender()) return undefined;
      void getVideoLoaderController()
        .cancel()
        .then((status) => safeRespond(status))
        .catch(() => safeRespond({ phase: 'idle', progress: 0 }));
      return true;
    }

    if (msg.type === 'NEXUS_VL_SHOW_FILE') {
      if (!isExtensionPageSender()) return undefined;
      const id = (msg as { downloadId?: unknown }).downloadId;
      const ok =
        typeof id === 'number' && Number.isInteger(id) && id > 0
          ? getVideoLoaderController().showFile(id)
          : false;
      safeRespond({ ok });
      return undefined;
    }

    if (msg.type === 'NEXUS_VL_REMOVE_FILE') {
      if (!isExtensionPageSender()) return undefined;
      const id = (msg as { downloadId?: unknown }).downloadId;
      if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) {
        safeRespond({ history: [] });
        return undefined;
      }
      void getVideoLoaderController()
        .removeHistoryFile(id)
        .then((history) => safeRespond({ history }))
        .catch(() => safeRespond({ history: [] }));
      return true;
    }

    if (msg.type === 'NEXUS_VL_RESOLVE_MEDIA') {
      if (!isExtensionPageSender()) return undefined;
      const rawUrl = (msg as { url?: unknown }).url;
      if (typeof rawUrl !== 'string' || rawUrl.length > 2048) {
        safeRespond({ ok: false, errorCode: 'BAD_URL' });
        return undefined;
      }
      void getVideoLoaderController()
        .resolveMediaOnly(rawUrl)
        .then((res) => safeRespond(res))
        .catch(() => safeRespond({ ok: false, errorCode: 'DOWNLOAD_FAILED' }));
      return true;
    }

    if (msg.type === 'NEXUS_VL_RECORD_HISTORY') {
      if (!isExtensionPageSender()) return undefined;
      const payload = msg as {
        filename?: unknown;
        url?: unknown;
        platform?: unknown;
        bytes?: unknown;
      };
      void getVideoLoaderController()
        .recordCustomFolderHistory({
          filename: typeof payload.filename === 'string' ? payload.filename : 'video.mp4',
          url: typeof payload.url === 'string' ? payload.url : '',
          platform:
            typeof payload.platform === 'string'
              ? (payload.platform as Parameters<
                  ReturnType<typeof getVideoLoaderController>['recordCustomFolderHistory']
                >[0]['platform'])
              : 'generic',
          bytes: typeof payload.bytes === 'number' ? payload.bytes : 0,
        })
        .then((history) => safeRespond({ history }))
        .catch(() => safeRespond({ history: [] }));
      return true;
    }

    if (msg.type === 'NEXUS_VL_CLEAR_HISTORY') {
      if (!isExtensionPageSender()) return undefined;
      void getVideoLoaderController()
        .clearHistory()
        .then(() => safeRespond({ ok: true }))
        .catch(() => safeRespond({ ok: false }));
      return true;
    }

    return undefined;
  });
}

registerBackgroundListeners();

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

  if (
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
    if (
      sender &&
      typeof sender === 'object' &&
      'id' in sender &&
      typeof (sender as { id?: unknown }).id === 'string' &&
      chromeApi.runtime?.id &&
      (sender as { id: string }).id !== chromeApi.runtime.id
    ) {
      return undefined;
    }
    if (!message || typeof message !== 'object') return undefined;
    const msg = message as {
      type?: unknown;
      tabId?: unknown;
      windowId?: unknown;
    };

    if (msg.type === 'NEXUS_SWITCH_TAB' && isValidTabId(msg.tabId)) {
      const targetTabId = msg.tabId;
      const targetWindowId =
        typeof msg.windowId === 'number' ? msg.windowId : undefined;
      void activateTabAndPromoteMru(targetTabId, targetWindowId).then(() => {
        sendResponse({ ok: true });
      });
      return true;
    }

    if (msg.type === 'NEXUS_CLOSE_TAB' && isValidTabId(msg.tabId)) {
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
        sendResponse({ ok: true, tabs: updatedTabs });
      })();
      return true;
    }

    if (msg.type === 'NEXUS_REFRESH_SESSION_SNAPSHOT') {
      void saveLiveSessionSnapshotNow(true).then(() => {
        sendResponse({ ok: true });
      });
      return true;
    }

    return undefined;
  });
}

registerBackgroundListeners();

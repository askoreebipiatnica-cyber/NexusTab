import { RawChromeTab, isValidTabId } from './mru';

export type StartupTabAction =
  | { type: 'noop'; reason: 'disabled-by-user' | 'already-open' | 'missing-url' }
  | { type: 'update'; tabId: number; url: string; active: true }
  | { type: 'create'; url: string; active: true; index: number };

export interface StartupTabPort {
  getOpenOnStartupSetting: () => Promise<boolean>;
  getNewTabUrl: () => string;
  queryAllTabs: () => Promise<RawChromeTab[]>;
  updateTab: (
    tabId: number,
    props: { url: string; active: boolean }
  ) => Promise<void>;
  createTab: (props: {
    url: string;
    active: boolean;
    index?: number;
  }) => Promise<void>;
  waitMs?: (ms: number) => Promise<void>;
}

const BLANK_OR_SYSTEM_NEWTAB_RE =
  /^(about:(blank|newtab)(?:[?#].*)?|(chrome|edge):\/\/(newtab|new-tab-page)\/?(?:[?#].*)?|chrome-search:\/\/.*|edge:\/\/surf\/?.*)$/i;

export function isBlankOrSystemNewTabUrl(url: string | undefined): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  return BLANK_OR_SYSTEM_NEWTAB_RE.test(trimmed);
}

export function isNexusTabExtensionUrl(
  url: string | undefined,
  extensionNewTabUrl: string
): boolean {
  if (!url || !extensionNewTabUrl) return false;
  const cleanUrl = url.trim().toLowerCase();
  const cleanTarget = extensionNewTabUrl.trim().toLowerCase();
  if (!cleanUrl || !cleanTarget) return false;
  return (
    cleanUrl === cleanTarget ||
    cleanUrl.startsWith(`${cleanTarget}?`) ||
    cleanUrl.startsWith(`${cleanTarget}#`)
  );
}

export function parseOpenOnStartupSetting(rawStoredState: unknown): boolean {
  if (!rawStoredState) return true;
  let parsed: unknown = rawStoredState;
  if (typeof rawStoredState === 'string') {
    try {
      parsed = JSON.parse(rawStoredState);
    } catch {
      return true;
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return true;
  }
  const settings = (parsed as { settings?: unknown }).settings;
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    return true;
  }
  const flag = (settings as { openOnStartup?: unknown }).openOnStartup;
  return typeof flag === 'boolean' ? flag : true;
}

export function planStartupTabAction(
  openTabs: ReadonlyArray<RawChromeTab>,
  extensionNewTabUrl: string,
  openOnStartup: boolean
): StartupTabAction {
  if (!openOnStartup) {
    return { type: 'noop', reason: 'disabled-by-user' };
  }
  if (!extensionNewTabUrl) {
    return { type: 'noop', reason: 'missing-url' };
  }

  const alreadyHasNexusTab = openTabs.some(
    (tab) =>
      isNexusTabExtensionUrl(tab.url, extensionNewTabUrl) ||
      isNexusTabExtensionUrl(tab.pendingUrl, extensionNewTabUrl)
  );

  if (alreadyHasNexusTab) {
    return { type: 'noop', reason: 'already-open' };
  }

  // Prefer replacing an active blank/default NTP tab first, else any blank/default NTP tab
  const blankTabs = openTabs.filter(
    (tab) =>
      isValidTabId(tab.id) &&
      isBlankOrSystemNewTabUrl(tab.url || tab.pendingUrl)
  );
  const blankTarget =
    blankTabs.find((tab) => Boolean(tab.active)) ?? blankTabs[0];

  if (blankTarget && isValidTabId(blankTarget.id)) {
    return {
      type: 'update',
      tabId: blankTarget.id,
      url: extensionNewTabUrl,
      active: true,
    };
  }

  return {
    type: 'create',
    url: extensionNewTabUrl,
    active: true,
    index: 0,
  };
}

export async function executeStartupTabLogic(
  port: StartupTabPort
): Promise<StartupTabAction> {
  const openOnStartup = await port.getOpenOnStartupSetting();
  const newTabUrl = port.getNewTabUrl();
  if (!openOnStartup) {
    return { type: 'noop', reason: 'disabled-by-user' };
  }

  let openTabs = await port.queryAllTabs();
  if (openTabs.length === 0 && typeof port.waitMs === 'function') {
    await port.waitMs(120);
    openTabs = await port.queryAllTabs();
  }

  const action = planStartupTabAction(openTabs, newTabUrl, openOnStartup);

  if (action.type === 'update') {
    await port.updateTab(action.tabId, {
      url: action.url,
      active: action.active,
    });
  } else if (action.type === 'create') {
    await port.createTab({
      url: action.url,
      active: action.active,
      index: action.index,
    });
  }

  return action;
}

export async function handleExtensionInstalled(
  details: { reason?: string } | undefined,
  port: Pick<StartupTabPort, 'getNewTabUrl' | 'createTab'>
): Promise<boolean> {
  if (details?.reason !== 'install') {
    return false;
  }
  const url = port.getNewTabUrl();
  if (!url) return false;
  await port.createTab({ url, active: true });
  return true;
}

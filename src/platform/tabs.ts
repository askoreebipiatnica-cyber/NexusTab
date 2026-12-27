import { BrowserTabItem, ClosedTabItem } from '../state/types';

interface ChromeTabsApi {
  query: (
    queryInfo: Record<string, unknown>,
    callback: (tabs: Array<Record<string, unknown>>) => void
  ) => void;
  update: (
    tabId: number,
    updateProperties: Record<string, unknown>,
    callback?: () => void
  ) => void;
  remove: (tabIds: number | number[], callback?: () => void) => void;
  create: (createProperties: Record<string, unknown>, callback?: () => void) => void;
}

function getChromeTabsApi(): ChromeTabsApi | null {
  const g = globalThis as unknown as {
    chrome?: {
      tabs?: ChromeTabsApi;
    };
  };
  if (g.chrome && g.chrome.tabs && typeof g.chrome.tabs.query === 'function') {
    return g.chrome.tabs;
  }
  return null;
}

export function hasRealChromeTabsApi(): boolean {
  return getChromeTabsApi() !== null;
}

const DEMO_OPEN_TABS_INITIAL: BrowserTabItem[] = [
  {
    id: 101,
    title: 'MDN Web Docs — CSS Layout & Glassmorphism Guide',
    url: 'https://developer.mozilla.org/en-US/docs/Web/CSS',
    active: false,
  },
  {
    id: 102,
    title: 'GitHub — Pull Requests & Code Review Dashboard',
    url: 'https://github.com/pulls',
    active: false,
  },
  {
    id: 103,
    title: 'Figma — Nexus Tab Design System v2.4',
    url: 'https://www.figma.com/files/recent',
    active: false,
  },
  {
    id: 104,
    title: 'YouTube — Lo-Fi Coding Beats & Ambient Focus Session',
    url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
    active: false,
  },
  {
    id: 105,
    title: 'Notion — Sprint Roadmap Q4 & Architecture Notes',
    url: 'https://www.notion.so/product-roadmap',
    active: false,
  },
  {
    id: 106,
    title: 'Chrome Extensions Manifest V3 — Official Documentation',
    url: 'https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3',
    active: false,
  },
  {
    id: 107,
    title: 'Telegram Web — Рабочий чат команды фронтенда',
    url: 'https://web.telegram.org/k/',
    active: false,
  },
  {
    id: 108,
    title: 'GitHub — Pull Requests & Code Review Dashboard (Copy)',
    url: 'https://github.com/pulls/#comments',
    active: false,
  },
];

const DEMO_CLOSED_TABS_INITIAL: ClosedTabItem[] = [
  {
    sessionId: 'closed-1',
    title: 'Stack Overflow — Optimizing backdrop-filter blur performance in Chromium',
    url: 'https://stackoverflow.com/questions/tagged/css-backdrop-filter',
    closedAt: Date.now() - 1000 * 60 * 8,
  },
  {
    sessionId: 'closed-2',
    title: 'Open-Meteo Weather Forecast API Documentation',
    url: 'https://open-meteo.com/en/docs',
    closedAt: Date.now() - 1000 * 60 * 24,
  },
];

let demoOpenTabs: BrowserTabItem[] = [...DEMO_OPEN_TABS_INITIAL];
let demoClosedTabs: ClosedTabItem[] = [...DEMO_CLOSED_TABS_INITIAL];

export async function queryOpenTabs(): Promise<BrowserTabItem[]> {
  const api = getChromeTabsApi();
  if (api) {
    return new Promise((resolve) => {
      try {
        api.query({ currentWindow: true }, (rawTabs) => {
          const mapped: BrowserTabItem[] = (rawTabs || []).map((t, idx) => ({
            id: typeof t.id === 'number' ? t.id : idx + 1,
            title: typeof t.title === 'string' && t.title ? t.title : 'Новая вкладка',
            url: typeof t.url === 'string' ? t.url : 'chrome://newtab',
            favIconUrl: typeof t.favIconUrl === 'string' ? t.favIconUrl : undefined,
            active: Boolean(t.active),
            windowId: typeof t.windowId === 'number' ? t.windowId : undefined,
          }));
          resolve(mapped);
        });
      } catch {
        resolve(demoOpenTabs);
      }
    });
  }
  return [...demoOpenTabs];
}

export async function queryRecentlyClosedTabs(): Promise<ClosedTabItem[]> {
  return [...demoClosedTabs];
}

export async function activateBrowserTab(tabId: number): Promise<void> {
  const api = getChromeTabsApi();
  if (api) {
    return new Promise((resolve) => {
      try {
        api.update(tabId, { active: true }, () => resolve());
      } catch {
        resolve();
      }
    });
  }

  demoOpenTabs = demoOpenTabs.map((t) => ({
    ...t,
    active: t.id === tabId,
  }));
}

export async function closeBrowserTab(tabId: number): Promise<void> {
  const api = getChromeTabsApi();
  const closingTab = demoOpenTabs.find((t) => t.id === tabId);

  if (api) {
    return new Promise((resolve) => {
      try {
        api.remove(tabId, () => resolve());
      } catch {
        resolve();
      }
    });
  }

  if (closingTab) {
    demoOpenTabs = demoOpenTabs.filter((t) => t.id !== tabId);
    demoClosedTabs = [
      {
        sessionId: `closed-${Date.now()}`,
        title: closingTab.title,
        url: closingTab.url,
        closedAt: Date.now(),
      },
      ...demoClosedTabs.slice(0, 9),
    ];
  }
}

export async function restoreClosedTab(sessionId: string): Promise<void> {
  const item = demoClosedTabs.find((c) => c.sessionId === sessionId);
  if (!item) return;

  demoClosedTabs = demoClosedTabs.filter((c) => c.sessionId !== sessionId);
  const api = getChromeTabsApi();
  if (api) {
    api.create({ url: item.url, active: false });
    return;
  }

  demoOpenTabs = [
    {
      id: Date.now(),
      title: item.title,
      url: item.url,
      active: false,
    },
    ...demoOpenTabs,
  ];
}

export async function closeDuplicateBrowserTabs(
  duplicateIds: number[]
): Promise<number> {
  if (!Array.isArray(duplicateIds) || duplicateIds.length === 0) {
    return 0;
  }

  const api = getChromeTabsApi();
  if (api) {
    return new Promise((resolve) => {
      try {
        api.remove(duplicateIds, () => resolve(duplicateIds.length));
      } catch {
        resolve(0);
      }
    });
  }

  const idSet = new Set(duplicateIds);
  const removed = demoOpenTabs.filter((t) => idSet.has(t.id));
  if (removed.length === 0) return 0;

  demoOpenTabs = demoOpenTabs.filter((t) => !idSet.has(t.id));
  const now = Date.now();
  const newlyClosed: ClosedTabItem[] = removed.map((tab, idx) => ({
    sessionId: `closed-dup-${now}-${idx}`,
    title: tab.title,
    url: tab.url,
    closedAt: now,
  }));
  demoClosedTabs = [...newlyClosed, ...demoClosedTabs].slice(0, 10);
  return removed.length;
}

export function openExtensionShortcutsPage(): boolean {
  const api = getChromeTabsApi();
  if (api && typeof api.create === 'function') {
    try {
      api.create({ url: 'chrome://extensions/shortcuts' });
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function openBrowserDownloadSettingsPage(): boolean {
  const g = globalThis as unknown as {
    chrome?: {
      tabs?: {
        create?: (createProperties: Record<string, unknown>, callback?: () => void) => void;
      };
    };
  };
  if (g.chrome?.tabs && typeof g.chrome.tabs.create === 'function') {
    try {
      g.chrome.tabs.create({ url: 'chrome://settings/downloads' });
      return true;
    } catch {
      return false;
    }
  }
  return false;
}



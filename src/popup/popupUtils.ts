import { sanitizeHttpUrl } from '../state/domain';

export interface ActiveTabInfo {
  title: string;
  url: string;
}

interface ChromePopupTab {
  title?: string;
  url?: string;
}

interface ChromePopupTabsApi {
  query?: (
    queryInfo: Record<string, unknown>,
    callback: (tabs: ChromePopupTab[]) => void
  ) => void;
  create?: (createProperties: { url: string; active?: boolean }) => void;
}

interface ChromeRuntimeApi {
  getURL?: (path: string) => string;
  getManifest?: () => {
    chrome_url_overrides?: { newtab?: string };
  };
}

const RESTRICTED_PREFIXES = [
  'chrome://',
  'chrome-extension://',
  'chrome-search://',
  'edge://',
  'about:',
  'moz-extension://',
  'view-source:',
  'devtools://',
  'javascript:',
  'data:',
  'vbscript:',
  'file://',
];

/**
 * Determine whether a browser tab URL is a restricted/system URL
 * (such as `chrome://settings`, `edge://extensions`, `about:blank`, `chrome-extension://...`)
 * that cannot be saved as a regular Speed Dial bookmark.
 */
export function isRestrictedBrowserUrl(url: string): boolean {
  if (typeof url !== 'string') return true;
  const trimmed = url.trim().toLowerCase();
  if (!trimmed) return true;
  if (RESTRICTED_PREFIXES.some((prefix) => trimmed.startsWith(prefix))) {
    return true;
  }
  return sanitizeHttpUrl(trimmed) === null;
}

/**
 * Retrieve the currently active browser tab in the focused window via `chrome.tabs.query`.
 * Outside the extension runtime (web preview), reads optional `?demoUrl=...&demoTitle=...`
 * query parameters or falls back to a clean sample website so the popup UI is testable live.
 */
export async function getActiveTabForPopup(): Promise<ActiveTabInfo> {
  const g = globalThis as unknown as {
    chrome?: {
      tabs?: ChromePopupTabsApi;
    };
  };

  if (g.chrome?.tabs && typeof g.chrome.tabs.query === 'function') {
    return new Promise((resolve) => {
      try {
        g.chrome!.tabs!.query!({ active: true, currentWindow: true }, (tabs) => {
          const activeTab = Array.isArray(tabs) ? tabs[0] : undefined;
          const url = typeof activeTab?.url === 'string' ? activeTab.url : '';
          const title =
            typeof activeTab?.title === 'string' && activeTab.title.trim()
              ? activeTab.title.trim()
              : url || 'New Tab';
          resolve({ title, url });
        });
      } catch {
        resolve({ title: '', url: 'chrome://newtab' });
      }
    });
  }

  if (typeof window !== 'undefined' && window.location) {
    const params = new URLSearchParams(window.location.search);
    const demoUrl = params.get('demoUrl');
    const demoTitle = params.get('demoTitle');
    if (demoUrl !== null) {
      return {
        url: demoUrl,
        title: demoTitle || demoUrl,
      };
    }
  }

  return {
    title: 'GitHub — Explore Open Source Projects',
    url: 'https://github.com/explore',
  };
}

/**
 * Open the main Nexus Tab start page (`index.html`) in a new active browser tab.
 */
export function openNexusHomePage(): void {
  const g = globalThis as unknown as {
    chrome?: {
      tabs?: ChromePopupTabsApi;
      runtime?: ChromeRuntimeApi;
    };
  };

  if (
    g.chrome?.tabs &&
    typeof g.chrome.tabs.create === 'function' &&
    g.chrome.runtime &&
    typeof g.chrome.runtime.getURL === 'function'
  ) {
    try {
      const newtabPath =
        g.chrome.runtime.getManifest?.()?.chrome_url_overrides?.newtab ||
        'index.html';
      const homeUrl = g.chrome.runtime.getURL(newtabPath);
      g.chrome.tabs.create({ url: homeUrl, active: true });
      return;
    } catch {
      // Fallback below
    }
  }

  if (typeof window !== 'undefined' && typeof window.open === 'function') {
    window.open('./', '_blank', 'noopener,noreferrer');
  }
}

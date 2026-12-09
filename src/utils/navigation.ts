import { sanitizeHttpUrl } from '../state/domain';

interface ChromeTabQueryRecord {
  id?: number;
  windowId?: number;
  url?: string;
}

interface ChromeTabsNavigationApi {
  create?: (createProperties: { url: string; active?: boolean }) => void;
  query?: (
    queryInfo: Record<string, unknown>,
    callback: (tabs: ChromeTabQueryRecord[]) => void
  ) => void;
  update?: (
    tabId: number,
    updateProperties: { active?: boolean },
    callback?: () => void
  ) => void;
}

interface ChromeWindowsNavigationApi {
  update?: (
    windowId: number,
    updateInfo: { focused?: boolean },
    callback?: () => void
  ) => void;
}

export interface OpenExternalUrlOptions {
  switchToExistingTab?: boolean;
}

/**
 * Extract normalized domain from an HTTP(S) URL for smart tab deduplication
 * (`www.github.com/pulls` -> `github.com`, `https://web.telegram.org/a/` -> `web.telegram.org`).
 */
export function extractNormalizedDomain(url: string): string | null {
  const safeUrl = sanitizeHttpUrl(url);
  if (!safeUrl) return null;
  try {
    const parsed = new URL(safeUrl);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    return host || null;
  } catch {
    return null;
  }
}

function launchDirectUrl(safeUrl: string, openInNewTab: boolean): boolean {
  if (openInNewTab) {
    const g = globalThis as unknown as {
      chrome?: {
        tabs?: ChromeTabsNavigationApi;
      };
    };

    if (g.chrome?.tabs && typeof g.chrome.tabs.create === 'function') {
      try {
        g.chrome.tabs.create({ url: safeUrl, active: true });
        return true;
      } catch {
        // Fallback cleanly to window.open if tabs API fails in sandbox
      }
    }

    if (typeof window !== 'undefined' && typeof window.open === 'function') {
      window.open(safeUrl, '_blank', 'noopener,noreferrer');
      return true;
    }
    return false;
  }

  if (typeof window !== 'undefined' && window.location) {
    window.location.assign(safeUrl);
    return true;
  }

  return false;
}

/**
 * Unified, strict HTTP(S)-only external URL launcher for Nexus Tab.
 * - Blocks `javascript:`, `data:`, `vbscript:`, `file:`, etc. via `sanitizeHttpUrl`.
 * - When `options?.switchToExistingTab` is `true` and `chrome.tabs.query` is available:
 *   searches all open browser tabs across all windows by normalized domain, focuses
 *   the matching tab and its window without creating a duplicate, or opens a new tab if absent.
 * - When `openInNewTab` is `true` (default): uses `chrome.tabs.create({ url, active: true })`
 *   in extension runtime, or `window.open(url, '_blank', 'noopener,noreferrer')` in web preview.
 * - When `openInNewTab` is `false`: navigates the current tab via `window.location.assign`.
 */
export function openExternalUrl(
  url: string,
  openInNewTab: boolean = true,
  options?: OpenExternalUrlOptions
): boolean {
  const safeUrl = sanitizeHttpUrl(url);
  if (!safeUrl) return false;

  const g = globalThis as unknown as {
    chrome?: {
      tabs?: ChromeTabsNavigationApi;
      windows?: ChromeWindowsNavigationApi;
    };
  };

  if (
    options?.switchToExistingTab &&
    openInNewTab &&
    g.chrome?.tabs &&
    typeof g.chrome.tabs.query === 'function'
  ) {
    const targetDomain = extractNormalizedDomain(safeUrl);
    try {
      g.chrome.tabs.query({}, (tabs) => {
        const match = targetDomain
          ? (tabs || []).find((tab) => {
              if (typeof tab.id !== 'number' || typeof tab.url !== 'string') {
                return false;
              }
              return extractNormalizedDomain(tab.url) === targetDomain;
            })
          : undefined;

        if (match && typeof match.id === 'number') {
          try {
            if (typeof g.chrome?.tabs?.update === 'function') {
              g.chrome.tabs.update(match.id, { active: true });
            }
            if (
              typeof match.windowId === 'number' &&
              typeof g.chrome?.windows?.update === 'function'
            ) {
              g.chrome.windows.update(match.windowId, { focused: true });
            }
            return;
          } catch {
            // Fall through to creating a new tab if activating existing fails
          }
        }

        launchDirectUrl(safeUrl, openInNewTab);
      });
      return true;
    } catch {
      // Fallback to standard opening below
    }
  }

  return launchDirectUrl(safeUrl, openInNewTab);
}

/**
 * Pure guard deciding whether a click event immediately following a Speed Dial
 * drag-and-drop operation should be suppressed so releasing a dragged tile
 * never accidentally launches the bookmark URL.
 */
export function shouldBlockClickAfterDrag(
  wasDragged: boolean,
  dragEndedAt: number,
  now: number,
  cooldownMs: number = 250
): boolean {
  if (wasDragged) return true;
  if (dragEndedAt > 0 && now - dragEndedAt < cooldownMs) return true;
  return false;
}

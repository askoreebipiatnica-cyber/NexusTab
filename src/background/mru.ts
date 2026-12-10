/**
 * Pure Most-Recently-Used (MRU) tab tracking & ordering helpers for Nexus Tab
 * background service worker. Zero global chrome dependencies for easy unit testing.
 */

export interface RawChromeTab {
  id?: number;
  windowId?: number;
  title?: string;
  url?: string;
  pendingUrl?: string;
  favIconUrl?: string;
  active?: boolean;
  lastAccessed?: number;
}

export interface SwitcherTabEntry {
  id: number;
  windowId: number;
  title: string;
  url: string;
  domain: string;
  favIconUrl?: string;
  active: boolean;
  isCurrentWindow: boolean;
}

const SAFE_FAVICON_DATA_RE =
  /^data:image\/(png|jpeg|jpg|webp|gif|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=]+$/i;

export function sanitizeTabFavicon(rawUrl: unknown): string | undefined {
  if (typeof rawUrl !== 'string') return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 120_000) return undefined;
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (SAFE_FAVICON_DATA_RE.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

export function extractDisplayDomain(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return 'tab';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.hostname.replace(/^www\./i, '') || parsed.hostname;
    }
    if (parsed.hostname) {
      return `${parsed.protocol.replace(/:$/, '')}://${parsed.hostname}`;
    }
    return parsed.protocol.replace(/:$/, '') || 'tab';
  } catch {
    return trimmed.slice(0, 48);
  }
}

export function isValidTabId(tabId: unknown): tabId is number {
  return typeof tabId === 'number' && Number.isInteger(tabId) && tabId >= 0;
}

/**
 * Place the newly activated tab at index 0 while preserving existing MRU order.
 */
export function recordActivatedTab(
  currentMru: ReadonlyArray<number>,
  tabId: number
): number[] {
  if (!isValidTabId(tabId)) {
    return [...currentMru];
  }
  const next = [tabId];
  for (const existingId of currentMru) {
    if (existingId !== tabId && isValidTabId(existingId)) {
      next.push(existingId);
    }
  }
  return next;
}

/**
 * Remove a closed tab ID from the MRU sequence.
 */
export function removeClosedTabFromMru(
  currentMru: ReadonlyArray<number>,
  tabId: number
): number[] {
  return currentMru.filter((id) => id !== tabId);
}

/**
 * Reconcile a persisted MRU ID array with currently open tabs across all browser windows:
 * - removes stale/closed IDs
 * - preserves known MRU relative order
 * - appends newly discovered open tabs sorted by lastAccessed desc / active desc
 * - moves explicit `activeTabId` (if open) to index 0
 */
export function reconcileMruOrder(
  currentMru: ReadonlyArray<number>,
  openTabs: ReadonlyArray<RawChromeTab>,
  activeTabId?: number
): number[] {
  const openMap = new Map<number, RawChromeTab>();
  for (const tab of openTabs) {
    if (isValidTabId(tab.id)) {
      openMap.set(tab.id, tab);
    }
  }

  const seen = new Set<number>();
  const ordered: number[] = [];

  for (const id of currentMru) {
    if (isValidTabId(id) && openMap.has(id) && !seen.has(id)) {
      seen.add(id);
      ordered.push(id);
    }
  }

  const missingTabs: RawChromeTab[] = [];
  for (const tab of openTabs) {
    if (isValidTabId(tab.id) && !seen.has(tab.id)) {
      missingTabs.push(tab);
    }
  }

  missingTabs.sort((a, b) => {
    const aLast = typeof a.lastAccessed === 'number' ? a.lastAccessed : 0;
    const bLast = typeof b.lastAccessed === 'number' ? b.lastAccessed : 0;
    if (bLast !== aLast) return bLast - aLast;
    const aActive = a.active ? 1 : 0;
    const bActive = b.active ? 1 : 0;
    return bActive - aActive;
  });

  for (const tab of missingTabs) {
    if (isValidTabId(tab.id) && !seen.has(tab.id)) {
      seen.add(tab.id);
      ordered.push(tab.id);
    }
  }

  if (isValidTabId(activeTabId) && openMap.has(activeTabId)) {
    return recordActivatedTab(ordered, activeTabId);
  }

  return ordered;
}

/**
 * When OS focus switches to another browser window, promote that window's active tab to MRU index 0.
 */
export function prioritizeWindowActiveTab(
  currentMru: ReadonlyArray<number>,
  openTabs: ReadonlyArray<RawChromeTab>,
  focusedWindowId: number
): number[] {
  if (!Number.isInteger(focusedWindowId) || focusedWindowId < 0) {
    return [...currentMru];
  }
  const windowActiveTab = openTabs.find(
    (t) => t.windowId === focusedWindowId && t.active && isValidTabId(t.id)
  );
  if (!windowActiveTab || !isValidTabId(windowActiveTab.id)) {
    return [...currentMru];
  }
  return recordActivatedTab(currentMru, windowActiveTab.id);
}

/**
 * Pick the target tab for instant Alt+Q toggle:
 * selects the most recently used open tab that is not the current active tab.
 */
export function pickToggleTargetTab(
  mruIds: ReadonlyArray<number>,
  openTabs: ReadonlyArray<RawChromeTab>,
  currentActiveTabId?: number
): RawChromeTab | null {
  const openMap = new Map<number, RawChromeTab>();
  for (const tab of openTabs) {
    if (isValidTabId(tab.id)) {
      openMap.set(tab.id, tab);
    }
  }

  const effectiveCurrentId = isValidTabId(currentActiveTabId)
    ? currentActiveTabId
    : mruIds.find((id) => openMap.has(id));

  for (const id of mruIds) {
    const candidate = openMap.get(id);
    if (candidate && candidate.id !== effectiveCurrentId) {
      return candidate;
    }
  }

  const fallbackCandidates = openTabs
    .filter((t) => isValidTabId(t.id) && t.id !== effectiveCurrentId)
    .sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0));

  return fallbackCandidates[0] ?? null;
}

/**
 * Sort open tabs into clean UI entries strictly following MRU chronological order.
 */
export function sortTabsByMruOrder(
  mruIds: ReadonlyArray<number>,
  openTabs: ReadonlyArray<RawChromeTab>,
  currentWindowId?: number,
  activeTabId?: number
): SwitcherTabEntry[] {
  const orderedIds = reconcileMruOrder(mruIds, openTabs, activeTabId);
  const openMap = new Map<number, RawChromeTab>();
  for (const tab of openTabs) {
    if (isValidTabId(tab.id)) {
      openMap.set(tab.id, tab);
    }
  }

  const entries: SwitcherTabEntry[] = [];
  for (const id of orderedIds) {
    const tab = openMap.get(id);
    if (!tab || !isValidTabId(tab.id)) continue;
    const url = (tab.url || tab.pendingUrl || '').trim();
    const domain = extractDisplayDomain(url);
    const title = (tab.title || '').trim() || domain || 'Tab';
    const windowId = typeof tab.windowId === 'number' ? tab.windowId : -1;
    const isCurrentWindow =
      typeof currentWindowId === 'number' && windowId === currentWindowId;
    const isActiveHere =
      isValidTabId(activeTabId)
        ? tab.id === activeTabId
        : Boolean(tab.active && (currentWindowId === undefined || isCurrentWindow));

    entries.push({
      id: tab.id,
      windowId,
      title,
      url,
      domain,
      favIconUrl: sanitizeTabFavicon(tab.favIconUrl),
      active: isActiveHere,
      isCurrentWindow,
    });
  }
  return entries;
}

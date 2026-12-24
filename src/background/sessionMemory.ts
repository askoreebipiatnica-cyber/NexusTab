import { isValidTabId, RawChromeTab } from './mru';
import { isBlankOrSystemNewTabUrl, isNexusTabExtensionUrl } from './startup';

export const SESSION_SNAPSHOT_STORAGE_KEY = 'nexus_session_snapshot_v1';
export const SESSION_PENDING_RESTORE_KEY = 'nexus_session_restore_prompt_v1';
export const SESSION_ACTIVE_MARKER_KEY = 'nexus_session_active_v1';
export const MAX_SESSION_SNAPSHOT_TABS = 100;

export interface SessionTabSnapshot {
  url: string;
  title: string;
  pinned?: boolean;
  windowId?: number;
}

export interface SessionSnapshotRecord {
  updatedAt: number;
  tabs: SessionTabSnapshot[];
}

export interface PendingRestorePrompt {
  id: string;
  createdAt: number;
  tabs: SessionTabSnapshot[];
}

export interface SessionMemoryTabLike extends RawChromeTab {
  pinned?: boolean;
  incognito?: boolean;
}

export interface SessionMemoryPort {
  getRememberTabsSetting: () => Promise<boolean>;
  getNewTabUrl: () => string;
  queryAllTabs: () => Promise<SessionMemoryTabLike[]>;
  isSessionActive: () => Promise<boolean>;
  markSessionActive: () => Promise<void>;
  readSavedSnapshot: () => Promise<SessionSnapshotRecord | null>;
  writeSavedSnapshot: (record: SessionSnapshotRecord) => Promise<void>;
  readPendingPrompt: () => Promise<PendingRestorePrompt | null>;
  writePendingPrompt: (prompt: PendingRestorePrompt | null) => Promise<void>;
  now?: () => number;
}

/**
 * Normalizes a URL for deduplication comparisons (strips trailing slash on root & hash).
 */
export function normalizeSessionUrlForDedup(url: string): string {
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    parsed.hash = '';
    const serialized = parsed.toString();
    return serialized.endsWith('/') && parsed.pathname === '/'
      ? serialized.slice(0, -1)
      : serialized;
  } catch {
    return trimmed.replace(/#.*$/, '').replace(/\/$/, '');
  }
}

/**
 * Strictly allows only safe restorable http/https webpage URLs (no internal/system/script URLs).
 */
export function isRestorableTabUrl(
  url: string | undefined,
  extensionNewTabUrl: string = ''
): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (isBlankOrSystemNewTabUrl(trimmed)) return false;
  if (extensionNewTabUrl && isNexusTabExtensionUrl(trimmed, extensionNewTabUrl)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Extracts and validates the `rememberOpenTabs` boolean setting (defaults to `true`).
 */
export function parseRememberTabsSetting(rawStoredState: unknown): boolean {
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
  const flag = (settings as { rememberOpenTabs?: unknown }).rememberOpenTabs;
  return typeof flag === 'boolean' ? flag : true;
}

/**
 * Validates, sanitizes, and deduplicates an untrusted list of tab snapshots.
 */
export function sanitizeSessionTabs(
  raw: unknown,
  extensionNewTabUrl: string = ''
): SessionTabSnapshot[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: SessionTabSnapshot[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    if (obj.incognito === true) continue;

    const candidateUrl =
      typeof obj.url === 'string' && obj.url.trim().length > 0
        ? obj.url.trim()
        : typeof obj.pendingUrl === 'string'
          ? obj.pendingUrl.trim()
          : '';

    if (!isRestorableTabUrl(candidateUrl, extensionNewTabUrl)) continue;

    const dedupKey = normalizeSessionUrlForDedup(candidateUrl).toLowerCase();
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    const rawTitle = typeof obj.title === 'string' ? obj.title.trim() : '';
    let fallbackTitle = candidateUrl;
    try {
      fallbackTitle = new URL(candidateUrl).hostname.replace(/^www\./i, '');
    } catch {
      fallbackTitle = candidateUrl;
    }

    result.push({
      url: candidateUrl.slice(0, 2048),
      title: (rawTitle || fallbackTitle).slice(0, 160),
      ...(obj.pinned === true ? { pinned: true } : {}),
      ...(typeof obj.windowId === 'number' && Number.isFinite(obj.windowId)
        ? { windowId: obj.windowId }
        : {}),
    });

    if (result.length >= MAX_SESSION_SNAPSHOT_TABS) break;
  }

  return result;
}

export function sanitizeSessionSnapshotRecord(
  raw: unknown,
  extensionNewTabUrl: string = ''
): SessionSnapshotRecord | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const tabs = sanitizeSessionTabs(obj.tabs, extensionNewTabUrl);
  if (tabs.length === 0) return null;
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) && obj.updatedAt > 0
      ? obj.updatedAt
      : Date.now();
  return { updatedAt, tabs };
}

export function sanitizePendingRestorePrompt(
  raw: unknown,
  extensionNewTabUrl: string = ''
): PendingRestorePrompt | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const tabs = sanitizeSessionTabs(obj.tabs, extensionNewTabUrl);
  if (tabs.length === 0) return null;
  const id =
    typeof obj.id === 'string' && obj.id.trim().length > 0
      ? obj.id.trim().slice(0, 80)
      : `restore-${Date.now()}`;
  const createdAt =
    typeof obj.createdAt === 'number' && Number.isFinite(obj.createdAt) && obj.createdAt > 0
      ? obj.createdAt
      : Date.now();
  return { id, createdAt, tabs };
}

/**
 * Compares saved tabs from the previous session against currently open tabs.
 * Returns a restore prompt containing only tabs that are not already open.
 */
export function buildPendingRestorePrompt(
  savedTabs: ReadonlyArray<SessionTabSnapshot>,
  currentlyOpenTabs: ReadonlyArray<SessionMemoryTabLike>,
  extensionNewTabUrl: string = '',
  now: number = Date.now()
): PendingRestorePrompt | null {
  const cleanSaved = sanitizeSessionTabs(savedTabs, extensionNewTabUrl);
  if (cleanSaved.length === 0) return null;

  const openKeys = new Set<string>();
  for (const openTab of currentlyOpenTabs) {
    const rawUrl = openTab.url || openTab.pendingUrl;
    if (!rawUrl || !isRestorableTabUrl(rawUrl, extensionNewTabUrl)) continue;
    openKeys.add(normalizeSessionUrlForDedup(rawUrl).toLowerCase());
  }

  const missingTabs = cleanSaved.filter(
    (tab) => !openKeys.has(normalizeSessionUrlForDedup(tab.url).toLowerCase())
  );

  if (missingTabs.length === 0) return null;

  return {
    id: `restore-${now}`,
    createdAt: now,
    tabs: missingTabs,
  };
}

/**
 * Filters tabs from a pending restore prompt against currently open tabs right before opening.
 */
export function planTabsToRestore(
  promptTabs: ReadonlyArray<SessionTabSnapshot>,
  currentlyOpenTabs: ReadonlyArray<SessionMemoryTabLike>,
  extensionNewTabUrl: string = ''
): SessionTabSnapshot[] {
  const cleanPrompt = sanitizeSessionTabs(promptTabs, extensionNewTabUrl);
  if (cleanPrompt.length === 0) return [];

  const openKeys = new Set<string>();
  for (const openTab of currentlyOpenTabs) {
    const rawUrl = openTab.url || openTab.pendingUrl;
    if (!rawUrl) continue;
    openKeys.add(normalizeSessionUrlForDedup(rawUrl).toLowerCase());
  }

  return cleanPrompt.filter(
    (tab) => !openKeys.has(normalizeSessionUrlForDedup(tab.url).toLowerCase())
  );
}

/**
 * Builds a clean live snapshot record from `chrome.tabs.query({})` results.
 */
export function captureSessionSnapshot(
  openTabs: ReadonlyArray<SessionMemoryTabLike>,
  extensionNewTabUrl: string = '',
  now: number = Date.now()
): SessionSnapshotRecord {
  const nonIncognito = openTabs.filter(
    (t) => t.incognito !== true && (isValidTabId(t.id) || typeof t.url === 'string')
  );
  return {
    updatedAt: now,
    tabs: sanitizeSessionTabs(nonIncognito, extensionNewTabUrl),
  };
}

/**
 * Checks whether a tab removal event belongs to a browser/window shutdown.
 * During window closing, we must NOT overwrite the saved snapshot with an empty list.
 */
export function shouldSkipSnapshotOnTabRemove(removeInfo: unknown): boolean {
  if (!removeInfo || typeof removeInfo !== 'object') return false;
  return (removeInfo as { isWindowClosing?: unknown }).isWindowClosing === true;
}

export type StartupSessionCheckOutcome =
  | { status: 'already-active' }
  | { status: 'disabled' }
  | { status: 'prompt-created'; prompt: PendingRestorePrompt }
  | { status: 'no-missing-tabs' };

/**
 * Idempotent per-browser-session startup check using `chrome.storage.session` as a restart sentinel.
 * Because `storage.session` resets on every browser restart/crash/power loss while `storage.local` persists,
 * this guarantees the previous session snapshot is promoted to `pendingRestore` BEFORE any new writes overwrite it.
 */
export async function handleSessionMemoryStartupCheck(
  port: SessionMemoryPort
): Promise<StartupSessionCheckOutcome> {
  const alreadyActive = await port.isSessionActive();
  if (alreadyActive) {
    return { status: 'already-active' };
  }

  const now = port.now ? port.now() : Date.now();
  const rememberEnabled = await port.getRememberTabsSetting();
  if (!rememberEnabled) {
    await port.writePendingPrompt(null);
    await port.markSessionActive();
    return { status: 'disabled' };
  }

  const newTabUrl = port.getNewTabUrl();
  const [savedSnapshot, existingPrompt, openTabs] = await Promise.all([
    port.readSavedSnapshot(),
    port.readPendingPrompt(),
    port.queryAllTabs(),
  ]);

  // If a prior unaddressed prompt already exists, keep it merged/alive only if tabs are still missing
  const candidateTabs =
    savedSnapshot && savedSnapshot.tabs.length > 0
      ? savedSnapshot.tabs
      : existingPrompt?.tabs ?? [];

  const prompt = buildPendingRestorePrompt(candidateTabs, openTabs, newTabUrl, now);

  if (prompt) {
    await port.writePendingPrompt(prompt);
    await port.markSessionActive();
    return { status: 'prompt-created', prompt };
  }

  await port.writePendingPrompt(null);
  await port.writeSavedSnapshot(captureSessionSnapshot(openTabs, newTabUrl, now));
  await port.markSessionActive();
  return { status: 'no-missing-tabs' };
}

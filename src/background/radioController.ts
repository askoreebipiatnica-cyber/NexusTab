import { isNexusTabExtensionUrl } from './startup';
import { isValidTabId, RawChromeTab } from './mru';
import { sanitizeRadioUrl } from '../utils/radioUrl';

export type RadioPlaybackStatus =
  | 'ready'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'error'
  | 'unavailable';

export interface RadioPlaybackSnapshot {
  stationuuid: string | null;
  stationName: string;
  countryCode: string;
  countryName: string;
  genre: string;
  favicon: string;
  streamUrl: string;
  fallbackUrl: string;
  status: RadioPlaybackStatus;
  volume: number; // 0..1
  muted: boolean;
  errorCode: string | null;
  updatedAt: number;
}

export function createIdleRadioSnapshot(volume: number = 0.7): RadioPlaybackSnapshot {
  const safeVol =
    typeof volume === 'number' && Number.isFinite(volume)
      ? Math.min(1, Math.max(0, volume))
      : 0.7;
  return {
    stationuuid: null,
    stationName: '',
    countryCode: '',
    countryName: '',
    genre: '',
    favicon: '',
    streamUrl: '',
    fallbackUrl: '',
    status: 'ready',
    volume: safeVol,
    muted: false,
    errorCode: null,
    updatedAt: 0,
  };
}

export interface RadioOffscreenPort {
  getNewTabUrl: () => string;
  queryAllTabs: () => Promise<RawChromeTab[]>;
  hasOffscreenDocument: () => Promise<boolean>;
  createOffscreenDocument: () => Promise<boolean>;
  closeOffscreenDocument: () => Promise<void>;
  sendToOffscreen: (message: Record<string, unknown>) => Promise<RadioPlaybackSnapshot | null>;
  broadcastState: (snapshot: RadioPlaybackSnapshot) => void;
  saveState: (snapshot: RadioPlaybackSnapshot) => Promise<void>;
  loadState: () => Promise<RadioPlaybackSnapshot | null>;
}

export const RADIO_OFFSCREEN_PATH = 'offscreen.html';
export const RADIO_STATE_STORAGE_KEY = 'nexus_radio_playback_state_v1';

/**
 * Counts how many currently open tabs belong to NexusTab's extension new-tab page.
 */
export function countOpenNexusTabs(
  tabs: ReadonlyArray<RawChromeTab>,
  extensionNewTabUrl: string
): number {
  if (!extensionNewTabUrl) return 0;
  let count = 0;
  for (const tab of tabs) {
    if (!isValidTabId(tab.id)) continue;
    const rawUrl = tab.url || tab.pendingUrl || '';
    if (isNexusTabExtensionUrl(rawUrl, extensionNewTabUrl)) {
      count += 1;
    }
  }
  return count;
}

/**
 * Sanitizes a playback snapshot so untrusted messages cannot inject bad URLs or volumes.
 */
export function sanitizeRadioPlaybackSnapshot(
  raw: unknown,
  fallbackVolume: number = 0.7
): RadioPlaybackSnapshot {
  const base = createIdleRadioSnapshot(fallbackVolume);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const obj = raw as Record<string, unknown>;
  const validStatuses: ReadonlySet<RadioPlaybackStatus> = new Set([
    'ready',
    'loading',
    'playing',
    'paused',
    'error',
    'unavailable',
  ]);
  const status =
    typeof obj.status === 'string' && validStatuses.has(obj.status as RadioPlaybackStatus)
      ? (obj.status as RadioPlaybackStatus)
      : 'ready';
  const safeHttp = (val: unknown): string => sanitizeRadioUrl(val);
  return {
    stationuuid:
      typeof obj.stationuuid === 'string' && obj.stationuuid.trim()
        ? obj.stationuuid.trim().slice(0, 80)
        : null,
    stationName:
      typeof obj.stationName === 'string' ? obj.stationName.trim().slice(0, 120) : '',
    countryCode:
      typeof obj.countryCode === 'string'
        ? obj.countryCode.trim().toUpperCase().slice(0, 2)
        : '',
    countryName:
      typeof obj.countryName === 'string' ? obj.countryName.trim().slice(0, 80) : '',
    genre: typeof obj.genre === 'string' ? obj.genre.trim().slice(0, 60) : '',
    favicon: safeHttp(obj.favicon),
    streamUrl: safeHttp(obj.streamUrl),
    fallbackUrl: safeHttp(obj.fallbackUrl),
    status,
    volume:
      typeof obj.volume === 'number' && Number.isFinite(obj.volume)
        ? Math.min(1, Math.max(0, obj.volume))
        : base.volume,
    muted: obj.muted === true,
    errorCode:
      typeof obj.errorCode === 'string' && obj.errorCode.trim()
        ? obj.errorCode.trim().slice(0, 48)
        : null,
    updatedAt:
      typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
        ? obj.updatedAt
        : Date.now(),
  };
}

/**
 * Normalizes a persisted snapshot on fresh browser/extension launch so audio never auto-plays.
 */
export function normalizeSnapshotForColdOpen(
  raw: unknown,
  fallbackVolume: number = 0.7
): RadioPlaybackSnapshot {
  const clean = sanitizeRadioPlaybackSnapshot(raw, fallbackVolume);
  if (clean.status === 'playing' || clean.status === 'loading') {
    return {
      ...clean,
      status: clean.stationuuid ? 'paused' : 'ready',
      errorCode: null,
    };
  }
  return clean;
}

/**
 * Ensures TAB-mode lifecycle: closes offscreen audio document & stops playback
 * immediately when the last NexusTab tab is closed.
 */
export async function enforceRadioTabModeLifecycle(
  port: RadioOffscreenPort
): Promise<{ closed: boolean; openNexusTabCount: number }> {
  const tabs = await port.queryAllTabs();
  const openCount = countOpenNexusTabs(tabs, port.getNewTabUrl());
  if (openCount > 0) {
    return { closed: false, openNexusTabCount: openCount };
  }

  const hasDoc = await port.hasOffscreenDocument();
  if (hasDoc) {
    try {
      await port.sendToOffscreen({ type: 'NEXUS_OFFSCREEN_RADIO_STOP' });
    } catch {
      // Ignore if document is already tearing down
    }
    await port.closeOffscreenDocument();
  }

  const prev = await port.loadState();
  const stopped: RadioPlaybackSnapshot = {
    ...normalizeSnapshotForColdOpen(prev),
    status: prev?.stationuuid ? 'ready' : 'ready',
    errorCode: null,
    updatedAt: Date.now(),
  };
  await port.saveState(stopped);
  port.broadcastState(stopped);
  return { closed: true, openNexusTabCount: 0 };
}

/**
 * Lazy single-instance offscreen document creator: creates only when playback actually starts.
 */
export async function ensureSingleRadioOffscreenDocument(
  port: RadioOffscreenPort
): Promise<boolean> {
  if (await port.hasOffscreenDocument()) {
    return true;
  }
  return await port.createOffscreenDocument();
}

export interface RuntimeSendMessageLike {
  sendMessage?: (message: unknown, callback?: () => void) => Promise<unknown> | void;
  lastError?: { message?: string };
}

/**
 * Fires a one-way runtime message (e.g., offscreen -> SW state updates) without
 * leaving an unchecked chrome.runtime.lastError when the port closes unanswered.
 */
export function sendRuntimeMessageFireAndForget(
  runtime: RuntimeSendMessageLike | null | undefined,
  message: Record<string, unknown>
): void {
  if (!runtime || typeof runtime.sendMessage !== 'function') return;
  try {
    const maybePromise = runtime.sendMessage(message, () => {
      // Accessing lastError inside the callback marks it as handled in MV3 Chromium
      void runtime.lastError;
    });
    if (maybePromise && typeof (maybePromise as Promise<unknown>).catch === 'function') {
      (maybePromise as Promise<unknown>).catch(() => undefined);
    }
  } catch {
    // Ignore when SW or receiving context is unavailable or tearing down
  }
}


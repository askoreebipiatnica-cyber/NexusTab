import {
  parseAndSanitizeAppState,
  stripProtectedWorkspaceItemsForStorage,
} from '../platform/storage';
import { NexusAppState } from '../state/types';

export const SYNC_META_KEY = 'nexus_sync_meta';
export const SYNC_CHUNK_PREFIX = 'nexus_sync_';
export const MAX_SYNC_CHUNK_BYTES = 7000;
export const MAX_SYNC_TOTAL_BYTES = 96000;

export interface SyncMetadata {
  version: number;
  updatedAt: number;
  chunkCount: number;
  byteLength: number;
}

export interface ChromeSyncArea {
  get: (
    keys: string[] | null,
    callback: (result: Record<string, unknown>) => void
  ) => void;
  set: (items: Record<string, unknown>, callback?: () => void) => void;
  remove: (keys: string[], callback?: () => void) => void;
}

function getChromeSyncStorage(): ChromeSyncArea | null {
  const g = globalThis as unknown as {
    chrome?: {
      storage?: {
        sync?: ChromeSyncArea;
      };
    };
  };
  if (g.chrome?.storage?.sync) {
    return g.chrome.storage.sync;
  }
  return null;
}

function getChromeLastErrorMessage(): string | null {
  const g = globalThis as unknown as {
    chrome?: {
      runtime?: {
        lastError?: { message?: string };
      };
    };
  };
  return g.chrome?.runtime?.lastError?.message ?? null;
}

export function hasChromeSyncStorage(): boolean {
  return getChromeSyncStorage() !== null;
}

/**
 * Strip heavy base64 images (custom wallpaper, uploaded bookmark icons, uploaded messenger icons)
 * before writing to `chrome.storage.sync` so MV3 sync quotas are strictly respected.
 */
export function stripHeavyAssetsForSync(state: NexusAppState): NexusAppState {
  const storageSafe = stripProtectedWorkspaceItemsForStorage(state);
  return {
    ...storageSafe,
    settings: {
      ...storageSafe.settings,
      wallpaperType:
        storageSafe.settings.wallpaperType === 'custom'
          ? 'gradient'
          : storageSafe.settings.wallpaperType,
      customWallpaperDataUrl: undefined,
    },
    workspaces: storageSafe.workspaces.map((ws) => ({
      ...ws,
      items: ws.items.map((item) => {
        if (item.type === 'bookmark') {
          return {
            ...item,
            customIcon: undefined,
            iconMode: 'auto',
          };
        }
        return {
          ...item,
          children: item.children.map((child) => ({
            ...child,
            customIcon: undefined,
            iconMode: 'auto',
          })),
        };
      }),
    })),
    messengerDock: {
      ...storageSafe.messengerDock,
      items: storageSafe.messengerDock.items.map((item) => ({
        ...item,
        customIconDataUrl: undefined,
        iconMode: item.iconMode === 'custom' ? 'svg' : item.iconMode,
      })),
    },
  };
}

/**
 * Split a serialized UTF-8 string into chunks strictly <= `maxChunkBytes` UTF-8 bytes
 * without splitting multi-byte Unicode characters or surrogate pairs.
 */
export function splitPayloadIntoSyncChunks(
  jsonString: string,
  maxChunkBytes: number = MAX_SYNC_CHUNK_BYTES
): string[] {
  const encoder = new TextEncoder();
  const chunks: string[] = [];
  let current = '';
  let currentBytes = 0;

  for (const ch of jsonString) {
    const chBytes = encoder.encode(ch).length;
    if (currentBytes + chBytes > maxChunkBytes && current.length > 0) {
      chunks.push(current);
      current = ch;
      currentBytes = chBytes;
    } else {
      current += ch;
      currentBytes += chBytes;
    }
  }

  if (current.length > 0 || chunks.length === 0) {
    chunks.push(current);
  }

  return chunks;
}

/**
 * Reassemble chunked `chrome.storage.sync` payload and sanitize into `NexusAppState`.
 */
export function reassembleSyncChunks(
  records: Record<string, unknown>
): { state: NexusAppState; updatedAt: number } | null {
  const rawMeta = records[SYNC_META_KEY];
  if (typeof rawMeta !== 'object' || rawMeta === null || Array.isArray(rawMeta)) {
    return null;
  }

  const meta = rawMeta as Partial<SyncMetadata>;
  if (
    typeof meta.updatedAt !== 'number' ||
    !Number.isFinite(meta.updatedAt) ||
    typeof meta.chunkCount !== 'number' ||
    !Number.isInteger(meta.chunkCount) ||
    meta.chunkCount <= 0 ||
    meta.chunkCount > 64
  ) {
    return null;
  }

  const parts: string[] = [];
  for (let i = 0; i < meta.chunkCount; i += 1) {
    const chunk = records[`${SYNC_CHUNK_PREFIX}${i}`];
    if (typeof chunk !== 'string') {
      return null;
    }
    parts.push(chunk);
  }

  const sanitized = parseAndSanitizeAppState(parts.join(''));
  if (!sanitized) return null;

  return {
    state: {
      ...sanitized,
      updatedAt: meta.updatedAt,
    },
    updatedAt: meta.updatedAt,
  };
}

export interface SyncPushResult {
  ok: boolean;
  quotaExceeded: boolean;
  chunkCount: number;
  byteLength: number;
}

export async function pushStateToChromeSync(
  state: NexusAppState,
  updatedAt: number = state.updatedAt || Date.now()
): Promise<SyncPushResult> {
  const syncStore = getChromeSyncStorage();
  const compactState = stripHeavyAssetsForSync({ ...state, updatedAt });
  const serialized = JSON.stringify(compactState);
  const totalBytes = new TextEncoder().encode(serialized).length;

  if (totalBytes > MAX_SYNC_TOTAL_BYTES) {
    return {
      ok: false,
      quotaExceeded: true,
      chunkCount: 0,
      byteLength: totalBytes,
    };
  }

  const chunks = splitPayloadIntoSyncChunks(serialized, MAX_SYNC_CHUNK_BYTES);
  if (!syncStore) {
    return {
      ok: false,
      quotaExceeded: false,
      chunkCount: chunks.length,
      byteLength: totalBytes,
    };
  }

  const payload: Record<string, unknown> = {
    [SYNC_META_KEY]: {
      version: 1,
      updatedAt,
      chunkCount: chunks.length,
      byteLength: totalBytes,
    } satisfies SyncMetadata,
  };

  chunks.forEach((chunk, idx) => {
    payload[`${SYNC_CHUNK_PREFIX}${idx}`] = chunk;
  });

  return new Promise((resolve) => {
    try {
      syncStore.set(payload, () => {
        const errMsg = getChromeLastErrorMessage();
        if (errMsg) {
          resolve({
            ok: false,
            quotaExceeded: errMsg.toLowerCase().includes('quota'),
            chunkCount: chunks.length,
            byteLength: totalBytes,
          });
          return;
        }

        // Clean up any leftover chunks beyond current chunkCount
        syncStore.get(null, (allRecords) => {
          const staleKeys = Object.keys(allRecords || {}).filter((k) => {
            if (!k.startsWith(SYNC_CHUNK_PREFIX)) return false;
            const idxStr = k.slice(SYNC_CHUNK_PREFIX.length);
            if (!/^\d+$/.test(idxStr)) return false;
            return Number(idxStr) >= chunks.length;
          });
          if (staleKeys.length > 0) {
            try {
              syncStore.remove(staleKeys, () => {
                resolve({
                  ok: true,
                  quotaExceeded: false,
                  chunkCount: chunks.length,
                  byteLength: totalBytes,
                });
              });
              return;
            } catch {
              // Ignore cleanup failure
            }
          }
          resolve({
            ok: true,
            quotaExceeded: false,
            chunkCount: chunks.length,
            byteLength: totalBytes,
          });
        });
      });
    } catch {
      resolve({
        ok: false,
        quotaExceeded: true,
        chunkCount: chunks.length,
        byteLength: totalBytes,
      });
    }
  });
}

export async function pullFresherStateFromChromeSync(
  localUpdatedAt: number
): Promise<{ restored: boolean; state: NexusAppState | null; updatedAt: number }> {
  const syncStore = getChromeSyncStorage();
  if (!syncStore) {
    return { restored: false, state: null, updatedAt: 0 };
  }

  return new Promise((resolve) => {
    try {
      syncStore.get(null, (records) => {
        if (getChromeLastErrorMessage()) {
          resolve({ restored: false, state: null, updatedAt: 0 });
          return;
        }
        const reassembled = reassembleSyncChunks(records || {});
        if (!reassembled) {
          resolve({ restored: false, state: null, updatedAt: 0 });
          return;
        }
        if (reassembled.updatedAt > localUpdatedAt) {
          resolve({
            restored: true,
            state: reassembled.state,
            updatedAt: reassembled.updatedAt,
          });
          return;
        }
        resolve({ restored: false, state: null, updatedAt: reassembled.updatedAt });
      });
    } catch {
      resolve({ restored: false, state: null, updatedAt: 0 });
    }
  });
}

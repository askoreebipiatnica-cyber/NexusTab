import {
  PendingRestorePrompt,
  planTabsToRestore,
  sanitizePendingRestorePrompt,
  SESSION_PENDING_RESTORE_KEY,
} from '../background/sessionMemory';
import { queryOpenTabs } from './tabs';

interface ChromeLocalStorageLike {
  get: (keys: string[], callback: (result: Record<string, unknown>) => void) => void;
  set: (items: Record<string, unknown>, callback?: () => void) => void;
  remove: (keys: string | string[], callback?: () => void) => void;
}

interface ChromeStorageChangedLike {
  addListener: (
    listener: (
      changes: Record<string, { newValue?: unknown }>,
      areaName: string
    ) => void
  ) => void;
  removeListener: (
    listener: (
      changes: Record<string, { newValue?: unknown }>,
      areaName: string
    ) => void
  ) => void;
}

interface ChromeTabsCreateLike {
  create: (
    props: { url: string; active?: boolean; pinned?: boolean },
    callback?: () => void
  ) => void;
}

function getChromeExtensionApis(): {
  local: ChromeLocalStorageLike | null;
  onChanged: ChromeStorageChangedLike | null;
  tabs: ChromeTabsCreateLike | null;
  newTabUrl: string;
  sendMessage: ((message: unknown) => void) | null;
} {
  const g = globalThis as unknown as {
    chrome?: {
      storage?: {
        local?: ChromeLocalStorageLike;
        onChanged?: ChromeStorageChangedLike;
      };
      tabs?: ChromeTabsCreateLike;
      runtime?: {
        getURL?: (path: string) => string;
        getManifest?: () => { chrome_url_overrides?: { newtab?: string } };
        lastError?: { message?: string };
        sendMessage?: (message: unknown, callback?: () => void) => Promise<unknown> | void;
      };
    };
  };

  let newTabUrl = '';
  try {
    const newtabPath =
      g.chrome?.runtime?.getManifest?.()?.chrome_url_overrides?.newtab || 'index.html';
    newTabUrl = g.chrome?.runtime?.getURL?.(newtabPath) ?? '';
  } catch {
    newTabUrl = '';
  }

  return {
    local: g.chrome?.storage?.local ?? null,
    onChanged: g.chrome?.storage?.onChanged ?? null,
    tabs: g.chrome?.tabs && typeof g.chrome.tabs.create === 'function' ? g.chrome.tabs : null,
    newTabUrl,
    sendMessage:
      g.chrome?.runtime && typeof g.chrome.runtime.sendMessage === 'function'
        ? (message: unknown) => {
            try {
              const maybePromise = g.chrome!.runtime!.sendMessage!(message, () => {
                void g.chrome?.runtime?.lastError;
              });
              if (
                maybePromise &&
                typeof (maybePromise as Promise<unknown>).catch === 'function'
              ) {
                (maybePromise as Promise<unknown>).catch(() => undefined);
              }
            } catch {
              // Ignore when background worker is unavailable
            }
          }
        : null,
  };
}

export async function loadPendingRestorePrompt(): Promise<PendingRestorePrompt | null> {
  const { local, newTabUrl } = getChromeExtensionApis();

  if (local) {
    return new Promise((resolve) => {
      try {
        local.get([SESSION_PENDING_RESTORE_KEY], (res) => {
          resolve(
            sanitizePendingRestorePrompt(res?.[SESSION_PENDING_RESTORE_KEY], newTabUrl)
          );
        });
      } catch {
        resolve(null);
      }
    });
  }

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(SESSION_PENDING_RESTORE_KEY);
      if (!raw) return null;
      return sanitizePendingRestorePrompt(JSON.parse(raw), newTabUrl);
    } catch {
      return null;
    }
  }

  return null;
}

export async function clearPendingRestorePrompt(): Promise<void> {
  const { local, sendMessage } = getChromeExtensionApis();

  if (local) {
    await new Promise<void>((resolve) => {
      try {
        local.remove(SESSION_PENDING_RESTORE_KEY, () => resolve());
      } catch {
        resolve();
      }
    });
    sendMessage?.({ type: 'NEXUS_REFRESH_SESSION_SNAPSHOT' });
    return;
  }

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(SESSION_PENDING_RESTORE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
}

export function subscribePendingRestorePrompt(
  onChange: (prompt: PendingRestorePrompt | null) => void
): () => void {
  const { onChanged, newTabUrl } = getChromeExtensionApis();

  if (onChanged) {
    const listener = (
      changes: Record<string, { newValue?: unknown }>,
      areaName: string
    ) => {
      if (areaName !== 'local' || !(SESSION_PENDING_RESTORE_KEY in changes)) return;
      onChange(
        sanitizePendingRestorePrompt(
          changes[SESSION_PENDING_RESTORE_KEY]?.newValue,
          newTabUrl
        )
      );
    };
    onChanged.addListener(listener);
    return () => {
      onChanged.removeListener(listener);
    };
  }

  if (typeof window !== 'undefined') {
    const handleStorage = (e: StorageEvent) => {
      if (e.key !== SESSION_PENDING_RESTORE_KEY) return;
      if (!e.newValue) {
        onChange(null);
        return;
      }
      try {
        onChange(sanitizePendingRestorePrompt(JSON.parse(e.newValue), newTabUrl));
      } catch {
        onChange(null);
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }

  return () => undefined;
}

export async function restoreSessionTabs(
  prompt: PendingRestorePrompt
): Promise<number> {
  const { tabs, newTabUrl, sendMessage } = getChromeExtensionApis();
  const openTabs = await queryOpenTabs();
  const toRestore = planTabsToRestore(prompt.tabs, openTabs, newTabUrl);

  if (tabs && toRestore.length > 0) {
    for (let i = 0; i < toRestore.length; i += 1) {
      const entry = toRestore[i];
      await new Promise<void>((resolve) => {
        try {
          tabs.create(
            {
              url: entry.url,
              active: i === 0,
              ...(entry.pinned ? { pinned: true } : {}),
            },
            () => resolve()
          );
        } catch {
          resolve();
        }
      });
    }
  }

  await clearPendingRestorePrompt();
  sendMessage?.({ type: 'NEXUS_REFRESH_SESSION_SNAPSHOT' });
  return toRestore.length;
}

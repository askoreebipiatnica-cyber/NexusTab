import {
  createIdleVideoStatus,
  ResolvedMediaTarget,
  VideoDownloadRequestOptions,
  VideoDownloadStatus,
} from '../background/videoLoaderController';
import {
  detectMediaPlatform,
  isSafePublicMediaUrl,
  normalizeVideoInputUrl,
  VideoDownloadHistoryEntry,
} from '../utils/videoLoaderParser';
import { getUniqueFileHandle } from '../utils/folderPicker';

interface ChromeRuntimeLike {
  runtime?: {
    id?: string;
    lastError?: { message?: string };
    sendMessage?: (
      msg: unknown,
      cb?: (res?: unknown) => void
    ) => Promise<unknown> | void;
    onMessage?: {
      addListener: (listener: (msg: unknown) => void) => void;
      removeListener?: (listener: (msg: unknown) => void) => void;
    };
  };
}

function getRuntime(): ChromeRuntimeLike['runtime'] | null {
  const g = globalThis as unknown as { chrome?: ChromeRuntimeLike };
  return g.chrome?.runtime ?? null;
}

export function isVideoLoaderExtensionRuntime(): boolean {
  const rt = getRuntime();
  return Boolean(rt?.id && typeof rt.sendMessage === 'function');
}

function sendVlMessage<T>(payload: Record<string, unknown>): Promise<T | null> {
  const rt = getRuntime();
  if (!rt?.id || typeof rt.sendMessage !== 'function') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const maybe = rt.sendMessage!(payload, (res) => {
        if (rt.lastError) {
          resolve(null);
          return;
        }
        resolve((res ?? null) as T | null);
      });
      if (maybe && typeof (maybe as Promise<unknown>).then === 'function') {
        (maybe as Promise<unknown>)
          .then((res) => resolve((res ?? null) as T | null))
          .catch(() => resolve(null));
      }
    } catch {
      resolve(null);
    }
  });
}

export async function getVideoLoaderStatus(): Promise<VideoDownloadStatus> {
  const res = await sendVlMessage<VideoDownloadStatus>({
    type: 'NEXUS_VL_GET_STATUS',
  });
  return res ?? createIdleVideoStatus();
}

export async function startVideoLoaderDownload(
  options: VideoDownloadRequestOptions
): Promise<VideoDownloadStatus> {
  const normalized = normalizeVideoInputUrl(options.url);
  if (!normalized) {
    return {
      ...createIdleVideoStatus(),
      phase: 'error',
      errorCode: 'BAD_URL',
    };
  }

  if (!isVideoLoaderExtensionRuntime()) {
    // Honest status in web preview outside Chrome extension runtime
    return {
      ...createIdleVideoStatus(),
      phase: 'error',
      platform: detectMediaPlatform(normalized),
      errorCode: 'UNAVAILABLE',
    };
  }

  const res = await sendVlMessage<VideoDownloadStatus>({
    type: 'NEXUS_VL_RESOLVE_DOWNLOAD',
    url: normalized,
    folder: options.folder ?? '',
    saveAs: Boolean(options.saveAs),
  });

  return (
    res ?? {
      ...createIdleVideoStatus(),
      phase: 'error',
      platform: detectMediaPlatform(normalized),
      errorCode: 'UNAVAILABLE',
    }
  );
}

export async function pauseVideoLoaderDownload(): Promise<VideoDownloadStatus | null> {
  return sendVlMessage<VideoDownloadStatus>({ type: 'NEXUS_VL_PAUSE' });
}

export async function resumeVideoLoaderDownload(): Promise<VideoDownloadStatus | null> {
  return sendVlMessage<VideoDownloadStatus>({ type: 'NEXUS_VL_RESUME' });
}

export async function cancelVideoLoaderDownload(): Promise<VideoDownloadStatus | null> {
  return sendVlMessage<VideoDownloadStatus>({ type: 'NEXUS_VL_CANCEL' });
}

export async function showDownloadedFile(downloadId: number): Promise<boolean> {
  const res = await sendVlMessage<{ ok?: boolean }>({
    type: 'NEXUS_VL_SHOW_FILE',
    downloadId,
  });
  return Boolean(res?.ok);
}

export async function removeDownloadedHistoryFile(
  downloadId: number
): Promise<VideoDownloadHistoryEntry[] | null> {
  const res = await sendVlMessage<{ history?: VideoDownloadHistoryEntry[] }>({
    type: 'NEXUS_VL_REMOVE_FILE',
    downloadId,
  });
  return Array.isArray(res?.history) ? res.history : null;
}

export async function clearVideoLoaderHistory(): Promise<boolean> {
  const res = await sendVlMessage<{ ok?: boolean }>({
    type: 'NEXUS_VL_CLEAR_HISTORY',
  });
  return Boolean(res?.ok);
}

export function subscribeVideoLoaderStatus(
  handler: (status: VideoDownloadStatus) => void
): () => void {
  const rt = getRuntime();
  if (!rt?.onMessage?.addListener) return () => undefined;
  const listener = (message: unknown) => {
    if (!message || typeof message !== 'object') return;
    const msg = message as { type?: unknown; status?: unknown };
    if (msg.type === 'NEXUS_VL_STATUS_CHANGED' && msg.status && typeof msg.status === 'object') {
      handler(msg.status as VideoDownloadStatus);
    }
  };
  rt.onMessage.addListener(listener);
  return () => {
    rt.onMessage?.removeListener?.(listener);
  };
}

function isSafeLocalHelperUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'http:' &&
      parsed.hostname === '127.0.0.1' &&
      parsed.port === '8765' &&
      /^\/file\/[^/\\]+$/.test(parsed.pathname) &&
      !parsed.pathname.includes('..') &&
      !/%2e|%2f|%5c/i.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

export async function resolveVideoLoaderMedia(
  rawUrl: string
): Promise<ResolvedMediaTarget> {
  const normalized = normalizeVideoInputUrl(rawUrl);
  if (!normalized) {
    return {
      ok: false,
      mediaUrl: '',
      filename: '',
      title: '',
      platform: 'generic',
      errorCode: 'BAD_URL',
    };
  }
  if (!isVideoLoaderExtensionRuntime()) {
    return {
      ok: false,
      mediaUrl: '',
      filename: '',
      title: '',
      platform: detectMediaPlatform(normalized),
      errorCode: 'UNAVAILABLE',
    };
  }
  const res = await sendVlMessage<ResolvedMediaTarget>({
    type: 'NEXUS_VL_RESOLVE_URL',
    url: normalized,
  });
  return (
    res ?? {
      ok: false,
      mediaUrl: '',
      filename: '',
      title: '',
      platform: detectMediaPlatform(normalized),
      errorCode: 'UNAVAILABLE',
    }
  );
}

export interface StreamToDirectoryCallbacks {
  onProgress: (received: number, total: number, progress: number) => void;
  signal: AbortSignal;
  waitWhilePaused: () => Promise<void>;
}

/**
 * Streams a validated media URL straight into the exact OS directory handle
 * chosen by the user in Windows Explorer / macOS Finder / Linux file manager.
 * Returns { ok: true, filename, bytes } or { ok: false, reason } so callers can
 * cleanly fall back to chrome.downloads.download if a generic host blocks fetch.
 */
export async function streamMediaToDirectoryHandle(
  dirHandle: FileSystemDirectoryHandle,
  mediaUrl: string,
  suggestedName: string,
  callbacks: StreamToDirectoryCallbacks
): Promise<
  | { ok: true; filename: string; bytes: number }
  | { ok: false; reason: 'cancelled' | 'fetch_failed' | 'write_failed' }
> {
  if (!isSafePublicMediaUrl(mediaUrl) && !isSafeLocalHelperUrl(mediaUrl)) {
    return { ok: false, reason: 'fetch_failed' };
  }

  let response: Response;
  try {
    response = await fetch(mediaUrl, {
      method: 'GET',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: callbacks.signal,
    });
  } catch {
    if (callbacks.signal.aborted) return { ok: false, reason: 'cancelled' };
    return { ok: false, reason: 'fetch_failed' };
  }

  if (!response.ok || (response.url && !isSafePublicMediaUrl(response.url) && !isSafeLocalHelperUrl(response.url))) {
    try {
      await response.body?.cancel();
    } catch {
      // Ignore
    }
    return { ok: false, reason: 'fetch_failed' };
  }

  const totalBytes = Number(response.headers.get('content-length') || 0);
  let createdFileName = '';
  let writable: FileSystemWritableFileStream | null = null;

  try {
    const { fileName, fileHandle } = await getUniqueFileHandle(dirHandle, suggestedName);
    createdFileName = fileName;
    writable = await fileHandle.createWritable();

    let received = 0;
    if (response.body && typeof response.body.getReader === 'function') {
      const reader = response.body.getReader();
      let lastReportAt = 0;
      while (true) {
        if (callbacks.signal.aborted) {
          await reader.cancel().catch(() => undefined);
          throw new DOMException('cancelled', 'AbortError');
        }
        await callbacks.waitWhilePaused();
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.byteLength > 0) {
          await writable.write(value);
          received += value.byteLength;
          const now = Date.now();
          if (now - lastReportAt >= 40 || (totalBytes > 0 && received >= totalBytes)) {
            lastReportAt = now;
            const pct =
              totalBytes > 0
                ? Math.min(99, Math.max(1, (received / totalBytes) * 100))
                : Math.min(90, 12 + Math.log10(1 + received / 1024) * 20);
            callbacks.onProgress(received, totalBytes, pct);
          }
        }
      }
    } else {
      const blob = await response.blob();
      await writable.write(blob);
      received = blob.size;
    }

    await writable.close();
    callbacks.onProgress(received, totalBytes || received, 100);
    return { ok: true, filename: createdFileName, bytes: received };
  } catch {
    if (writable) {
      await writable.abort().catch(() => undefined);
    }
    if (createdFileName) {
      await dirHandle.removeEntry(createdFileName).catch(() => undefined);
    }
    if (callbacks.signal.aborted) return { ok: false, reason: 'cancelled' };
    return { ok: false, reason: 'write_failed' };
  }
}

import {
  createIdleVideoStatus,
  ResolvedMediaResult,
  VideoDownloadRequestOptions,
  VideoDownloadStatus,
} from '../background/videoLoaderController';
import {
  detectMediaPlatform,
  MediaPlatform,
  normalizeVideoInputUrl,
  VideoDownloadHistoryEntry,
} from '../utils/videoLoaderParser';

interface ChromeRuntimeLike {
  runtime?: {
    id?: string;
    lastError?: { message?: string };
    sendMessage?: (
      msg: unknown,
      cb?: (res?: unknown) => void
    ) => Promise<unknown> | void;
    onMessage?: {
      addListener: (
        listener: (
          msg: unknown,
          sender?: { id?: string; tab?: unknown }
        ) => void
      ) => void;
      removeListener?: (
        listener: (
          msg: unknown,
          sender?: { id?: string; tab?: unknown }
        ) => void
      ) => void;
    };
  };
  permissions?: {
    contains?: (
      perms: { permissions?: string[]; origins?: string[] },
      cb?: (granted: boolean) => void
    ) => Promise<boolean> | void;
    request?: (
      perms: { permissions?: string[]; origins?: string[] },
      cb?: (granted: boolean) => void
    ) => Promise<boolean> | void;
  };
}

const VIDEO_HELPER_ORIGIN = 'http://127.0.0.1:8765/*';

const PLATFORM_OPTIONAL_ORIGINS: Record<MediaPlatform, ReadonlyArray<string>> = {
  tiktok: [
    'https://www.tiktok.com/*',
    'https://vm.tiktok.com/*',
    'https://vt.tiktok.com/*',
    'https://*.tiktokcdn.com/*',
    'https://*.tiktokv.com/*',
  ],
  instagram: [
    'https://www.instagram.com/*',
    'https://*.cdninstagram.com/*',
    'https://*.fbcdn.net/*',
  ],
  youtube: [
    'https://www.youtube.com/*',
    'https://youtu.be/*',
    'https://*.googlevideo.com/*',
  ],
  suno: [
    'https://suno.com/*',
    'https://*.suno.com/*',
    'https://*.suno.ai/*',
  ],
  vimeo: ['https://vimeo.com/*'],
  x: ['https://x.com/*', 'https://twitter.com/*'],
  vk: ['https://vk.com/*'],
  direct: [],
  generic: [],
};

export function getOptionalOriginsForVideoPlatform(
  platform: MediaPlatform
): string[] {
  const platformOrigins = PLATFORM_OPTIONAL_ORIGINS[platform] ?? [];
  return Array.from(new Set([...platformOrigins, VIDEO_HELPER_ORIGIN]));
}

function getChromeNamespace(): ChromeRuntimeLike | null {
  const g = globalThis as unknown as { chrome?: ChromeRuntimeLike };
  return g.chrome ?? null;
}

function getRuntime(): ChromeRuntimeLike['runtime'] | null {
  return getChromeNamespace()?.runtime ?? null;
}

export function isVideoLoaderExtensionRuntime(): boolean {
  const rt = getRuntime();
  return Boolean(rt?.id && typeof rt.sendMessage === 'function');
}

function runPermissionsCall(
  method: 'contains' | 'request',
  perms: { permissions?: string[]; origins?: string[] }
): Promise<boolean> {
  const chromeApi = getChromeNamespace();
  const fn = chromeApi?.permissions?.[method];
  if (typeof fn !== 'function') {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    try {
      let settled = false;
      const done = (value: unknown) => {
        if (settled) return;
        settled = true;
        resolve(Boolean(value));
      };
      const maybe = fn(perms, (granted) => {
        if (chromeApi?.runtime?.lastError) {
          done(false);
          return;
        }
        done(granted);
      });
      if (maybe && typeof (maybe as Promise<boolean>).then === 'function') {
        (maybe as Promise<boolean>)
          .then((granted) => done(granted))
          .catch(() => done(false));
      }
    } catch {
      resolve(false);
    }
  });
}

/**
 * Requests optional Least-Privilege permissions (`downloads` + platform host origins +
 * localhost:8765 helper) on demand inside a user click gesture before starting a download.
 */
export async function ensureVideoLoaderPermissions(
  rawUrl: string,
  includeDownloadsPermission: boolean = true
): Promise<boolean> {
  if (!isVideoLoaderExtensionRuntime()) {
    return true;
  }
  const normalized = normalizeVideoInputUrl(rawUrl);
  if (!normalized) {
    return true;
  }
  const platform = detectMediaPlatform(normalized);
  const origins = getOptionalOriginsForVideoPlatform(platform);
  const requestPayload: { permissions?: string[]; origins?: string[] } = {
    origins,
  };
  if (includeDownloadsPermission) {
    requestPayload.permissions = ['downloads'];
  }

  const alreadyGranted = await runPermissionsCall('contains', requestPayload);
  if (alreadyGranted) {
    return true;
  }
  return runPermissionsCall('request', requestPayload);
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

  const payload: Record<string, unknown> = {
    type: 'NEXUS_VL_RESOLVE_DOWNLOAD',
    url: normalized,
    folder: options.folder ?? '',
  };
  if (typeof options.saveAs === 'boolean') {
    payload.saveAs = options.saveAs;
  }
  const res = await sendVlMessage<VideoDownloadStatus>(payload);

  return (
    res ?? {
      ...createIdleVideoStatus(),
      phase: 'error',
      platform: detectMediaPlatform(normalized),
      errorCode: 'UNAVAILABLE',
    }
  );
}

export async function resolveVideoLoaderMedia(
  url: string
): Promise<ResolvedMediaResult> {
  const normalized = normalizeVideoInputUrl(url);
  if (!normalized) {
    return { ok: false, errorCode: 'BAD_URL' };
  }
  if (!isVideoLoaderExtensionRuntime()) {
    return { ok: false, errorCode: 'UNAVAILABLE' };
  }
  const res = await sendVlMessage<ResolvedMediaResult>({
    type: 'NEXUS_VL_RESOLVE_MEDIA',
    url: normalized,
  });
  return res ?? { ok: false, errorCode: 'UNAVAILABLE' };
}

export async function recordVideoLoaderCustomHistory(entry: {
  filename: string;
  url: string;
  platform: MediaPlatform;
  bytes: number;
}): Promise<VideoDownloadHistoryEntry[] | null> {
  const res = await sendVlMessage<{ history?: VideoDownloadHistoryEntry[] }>({
    type: 'NEXUS_VL_RECORD_HISTORY',
    ...entry,
  });
  return Array.isArray(res?.history) ? res.history : null;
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
  const listener = (
    message: unknown,
    sender?: { id?: string; tab?: unknown }
  ) => {
    if (rt.id && sender) {
      if (sender.id !== rt.id || sender.tab !== undefined) return;
    }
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

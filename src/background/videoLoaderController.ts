import {
  checkMp4Head,
  detectMediaPlatform,
  extByContentType,
  extractAudioUrls,
  extractFromHtml,
  extractHtmlTitle,
  extractInlineVideoUrls,
  extractLsdToken,
  extractTikTok,
  extractVideoVersions,
  extractYouTube,
  hasAudioHead,
  hasEbmlHead,
  instagramEmbedUrl,
  instagramShortcode,
  isDirectAudioUrl,
  isDirectVideoUrl,
  isPlaylistUrl,
  isSafePublicMediaUrl,
  MediaPlatform,
  normalizeVideoInputUrl,
  pushDownloadHistory,
  safeFilename,
  sanitizeDownloadSubfolder,
  shortcodeToPk,
  VideoDownloadHistoryEntry,
} from '../utils/videoLoaderParser';

export const VL_HISTORY_STORAGE_KEY = 'nexus_vl_history_v1';
export const VL_ACTIVE_STORAGE_KEY = 'nexus_vl_active_v1';
export const VL_HELPER_ORIGIN = 'http://127.0.0.1:8765';
const VL_MAX_HTML_BYTES = 2 * 1024 * 1024;
const VL_PROBE_MAX_BYTES = 64 * 1024;
const IG_APP_ID = '936619743392459';

export type VideoDownloadPhase =
  | 'idle'
  | 'fetching'
  | 'downloading'
  | 'paused'
  | 'completed'
  | 'error';

export type VideoDownloadErrorCode =
  | 'BAD_URL'
  | 'PLAYLIST'
  | 'NO_DIRECT_FILE'
  | 'SITE_TIMEOUT'
  | 'HELPER_FAILED'
  | 'DOWNLOAD_FAILED'
  | 'CANCELLED'
  | 'UNAVAILABLE';

export interface VideoDownloadStatus {
  phase: VideoDownloadPhase;
  progress: number; // 0..100
  bytesReceived: number;
  totalBytes: number;
  filename: string;
  title: string;
  platform: MediaPlatform;
  downloadId: number | null;
  errorCode: VideoDownloadErrorCode | null;
  errorDetail?: string;
  helperUp: boolean;
  history: VideoDownloadHistoryEntry[];
  updatedAt: number;
}

export interface VideoDownloadRequestOptions {
  url: string;
  folder?: string;
  saveAs?: boolean;
}

export interface ResolvedMediaTarget {
  ok: boolean;
  mediaUrl: string;
  filename: string;
  title: string;
  platform: MediaPlatform;
  errorCode: VideoDownloadErrorCode | null;
  errorDetail?: string;
}

export function createIdleVideoStatus(
  history: VideoDownloadHistoryEntry[] = [],
  helperUp: boolean = false
): VideoDownloadStatus {
  return {
    phase: 'idle',
    progress: 0,
    bytesReceived: 0,
    totalBytes: 0,
    filename: '',
    title: '',
    platform: 'generic',
    downloadId: null,
    errorCode: null,
    helperUp,
    history,
    updatedAt: Date.now(),
  };
}

interface ChromeDownloadItem {
  id: number;
  filename?: string;
  state?: 'in_progress' | 'interrupted' | 'complete';
  paused?: boolean;
  bytesReceived?: number;
  totalBytes?: number;
  fileSize?: number;
  error?: string;
}

interface ChromeDownloadChangeDelta {
  id: number;
  state?: { current?: string };
  paused?: { current?: boolean };
  error?: { current?: string };
}

interface ChromeLikeDownloads {
  download?: (
    options: {
      url: string;
      filename?: string;
      saveAs?: boolean;
      conflictAction?: 'uniquify' | 'overwrite' | 'prompt';
    },
    callback?: (downloadId?: number) => void
  ) => Promise<number> | void;
  search?: (
    query: { id: number },
    callback?: (results: ChromeDownloadItem[]) => void
  ) => Promise<ChromeDownloadItem[]> | void;
  pause?: (downloadId: number, callback?: () => void) => Promise<void> | void;
  resume?: (downloadId: number, callback?: () => void) => Promise<void> | void;
  cancel?: (downloadId: number, callback?: () => void) => Promise<void> | void;
  erase?: (query: { id: number }, callback?: () => void) => Promise<number[]> | void;
  show?: (downloadId: number) => void;
  removeFile?: (downloadId: number, callback?: () => void) => Promise<void> | void;
  onChanged?: {
    addListener: (listener: (delta: ChromeDownloadChangeDelta) => void) => void;
  };
}

interface StorageAreaLike {
  get: (
    keys: string[],
    cb?: (res: Record<string, unknown>) => void
  ) => Promise<Record<string, unknown>> | void;
  set: (items: Record<string, unknown>, cb?: () => void) => Promise<void> | void;
}

export interface VideoLoaderHostEnv {
  downloads?: ChromeLikeDownloads;
  storageLocal?: StorageAreaLike;
  fetchImpl?: typeof fetch;
  onStatusBroadcast?: (status: VideoDownloadStatus) => void;
  getLastError?: () => string | undefined;
}

function readLocal(
  area: StorageAreaLike | undefined,
  keys: string[]
): Promise<Record<string, unknown>> {
  if (!area) return Promise.resolve({});
  return new Promise((resolve) => {
    try {
      const maybe = area.get(keys, (res) =>
        resolve(res && typeof res === 'object' ? res : {})
      );
      if (maybe && typeof (maybe as Promise<Record<string, unknown>>).then === 'function') {
        (maybe as Promise<Record<string, unknown>>)
          .then((res) => resolve(res && typeof res === 'object' ? res : {}))
          .catch(() => resolve({}));
      }
    } catch {
      resolve({});
    }
  });
}

function writeLocal(
  area: StorageAreaLike | undefined,
  items: Record<string, unknown>
): Promise<void> {
  if (!area) return Promise.resolve();
  return new Promise((resolve) => {
    try {
      const maybe = area.set(items, () => resolve());
      if (maybe && typeof (maybe as Promise<void>).then === 'function') {
        (maybe as Promise<void>).then(() => resolve()).catch(() => resolve());
      }
    } catch {
      resolve();
    }
  });
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
  outerSignal?: AbortSignal
): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new Error('timeout')), timeoutMs);
  const onAbort = () => ctrl.abort(outerSignal?.reason);
  if (outerSignal) {
    if (outerSignal.aborted) {
      clearTimeout(timer);
      throw outerSignal.reason;
    }
    outerSignal.addEventListener('abort', onAbort, { once: true });
  }
  try {
    return await fetchImpl(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
    outerSignal?.removeEventListener('abort', onAbort);
  }
}

async function readTextCapped(response: Response, maxBytes: number): Promise<string> {
  if (!response.body || typeof response.body.getReader !== 'function') {
    const text = await response.text();
    return text.slice(0, maxBytes);
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (total < maxBytes) {
      const { value, done } = await reader.read();
      if (done || !value) break;
      const take = Math.min(value.byteLength, maxBytes - total);
      chunks.push(take === value.byteLength ? value : value.subarray(0, take));
      total += take;
      if (total >= maxBytes) {
        await reader.cancel().catch(() => undefined);
        break;
      }
    }
  } catch {
    // Return partial content
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(merged);
}

/**
 * Probes the first 64 KB of a candidate media URL to confirm it is a playable file
 * (not an HTML login wall or an init-only DASH segment).
 */
async function probeMediaUrl(
  fetchImpl: typeof fetch,
  url: string,
  signal?: AbortSignal
): Promise<'playable' | 'fragment' | 'unknown'> {
  if (!isSafePublicMediaUrl(url)) return 'fragment';
  try {
    const res = await fetchWithTimeout(
      fetchImpl,
      url,
      {
        method: 'GET',
        headers: { Range: `bytes=0-${VL_PROBE_MAX_BYTES - 1}` },
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
      },
      7500,
      signal
    );
    if (res.url && !isSafePublicMediaUrl(res.url)) {
      try {
        await res.body?.cancel();
      } catch {
        // Ignore
      }
      return 'fragment';
    }
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('text/html') || ct.includes('application/json') || isPlaylistUrl(url, ct)) {
      try {
        await res.body?.cancel();
      } catch {
        // Ignore
      }
      return 'fragment';
    }
    const contentRange = res.headers.get('content-range') || '';
    const rangeMatch = /\/(\d+)/.exec(contentRange);
    const totalSize = rangeMatch
      ? Number(rangeMatch[1])
      : Number(res.headers.get('content-length') || 0);

    let head = new Uint8Array(0);
    if (res.body && typeof res.body.getReader === 'function') {
      const reader = res.body.getReader();
      const parts: Uint8Array[] = [];
      let received = 0;
      try {
        while (received < VL_PROBE_MAX_BYTES) {
          const { value, done } = await reader.read();
          if (done || !value) break;
          const take = Math.min(value.byteLength, VL_PROBE_MAX_BYTES - received);
          parts.push(take === value.byteLength ? value : value.subarray(0, take));
          received += take;
          if (received >= VL_PROBE_MAX_BYTES) {
            await reader.cancel().catch(() => undefined);
            break;
          }
        }
      } catch {
        // Keep collected bytes
      }
      head = new Uint8Array(received);
      let off = 0;
      for (const p of parts) {
        head.set(p, off);
        off += p.byteLength;
      }
    }
    if (head.length < 8) return 'unknown';
    if (checkMp4Head(head, totalSize) || hasEbmlHead(head) || hasAudioHead(head)) {
      return 'playable';
    }
    // Reject obvious init-only MP4 or playlist text
    const asText = new TextDecoder('ascii', { fatal: false }).decode(head.subarray(0, 64));
    if (/^\s*#EXTM3U|^\s*<MPD|^\s*<!DOCTYPE|^\s*<html/i.test(asText)) {
      return 'fragment';
    }
    return ct.startsWith('video/') || ct.startsWith('audio/') ? 'playable' : 'unknown';
  } catch {
    return 'unknown';
  }
}

async function headContentType(
  fetchImpl: typeof fetch,
  url: string,
  signal?: AbortSignal
): Promise<string> {
  try {
    const res = await fetchWithTimeout(
      fetchImpl,
      url,
      { method: 'HEAD', credentials: 'omit', referrerPolicy: 'no-referrer' },
      5500,
      signal
    );
    if (res.url && !isSafePublicMediaUrl(res.url)) {
      return '';
    }
    return (res.headers.get('content-type') || '').toLowerCase();
  } catch {
    return '';
  }
}

function igHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    'X-IG-App-ID': IG_APP_ID,
    'X-ASBD-ID': '359341',
    'X-IG-WWW-Claim': '0',
    Origin: 'https://www.instagram.com',
    Accept: '*/*',
    ...(extra || {}),
  };
}

function isHelperDownloadUrl(url: string): boolean {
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

export class VideoLoaderController {
  private env: VideoLoaderHostEnv;
  private status: VideoDownloadStatus = createIdleVideoStatus();
  private activeAbort: AbortController | null = null;
  private helperCache: { at: number; up: boolean } = { at: 0, up: false };
  private historyCache: VideoDownloadHistoryEntry[] | null = null;
  private currentSourceUrl = '';

  constructor(env: VideoLoaderHostEnv) {
    this.env = env;
    this.env.downloads?.onChanged?.addListener((delta) => {
      this.handleDownloadChange(delta);
    });
  }

  private getFetch(): typeof fetch {
    return this.env.fetchImpl ?? fetch;
  }

  private emit(next: Partial<VideoDownloadStatus>): VideoDownloadStatus {
    this.status = {
      ...this.status,
      ...next,
      updatedAt: Date.now(),
    };
    this.env.onStatusBroadcast?.(this.status);
    return this.status;
  }

  private async loadHistory(): Promise<VideoDownloadHistoryEntry[]> {
    if (this.historyCache) return this.historyCache;
    const data = await readLocal(this.env.storageLocal, [VL_HISTORY_STORAGE_KEY]);
    const raw = data[VL_HISTORY_STORAGE_KEY];
    if (Array.isArray(raw)) {
      this.historyCache = raw
        .filter((x): x is VideoDownloadHistoryEntry => {
          if (!x || typeof x !== 'object') return false;
          const item = x as Record<string, unknown>;
          return (
            typeof item.downloadId === 'number' &&
            Number.isInteger(item.downloadId) &&
            item.downloadId > 0 &&
            typeof item.filename === 'string'
          );
        })
        .slice(0, 7);
    } else {
      this.historyCache = [];
    }
    return this.historyCache;
  }

  private async recordHistory(entry: VideoDownloadHistoryEntry): Promise<void> {
    const current = await this.loadHistory();
    this.historyCache = pushDownloadHistory(current, entry, 7);
    await writeLocal(this.env.storageLocal, {
      [VL_HISTORY_STORAGE_KEY]: this.historyCache,
    });
    this.status = { ...this.status, history: this.historyCache };
  }

  private async markHistoryState(id: number, state: 'done' | 'failed', bytes?: number): Promise<void> {
    const list = await this.loadHistory();
    const idx = list.findIndex((x) => x.downloadId === id);
    if (idx < 0) return;
    const next = list.slice();
    next[idx] = {
      ...next[idx],
      state,
      ...(typeof bytes === 'number' && bytes > 0 ? { bytes } : {}),
    };
    this.historyCache = next;
    await writeLocal(this.env.storageLocal, {
      [VL_HISTORY_STORAGE_KEY]: next,
    });
    this.status = { ...this.status, history: next };
  }

  private async checkHelperUp(): Promise<boolean> {
    if (Date.now() - this.helperCache.at < 30_000) return this.helperCache.up;
    try {
      const res = await fetchWithTimeout(
        this.getFetch(),
        `${VL_HELPER_ORIGIN}/status`,
        { method: 'GET', credentials: 'omit' },
        1800
      );
      this.helperCache = { at: Date.now(), up: res.ok };
    } catch {
      this.helperCache = { at: Date.now(), up: false };
    }
    return this.helperCache.up;
  }

  private async tryHelperDownload(
    url: string,
    folder: string,
    saveAs: boolean | undefined,
    signal: AbortSignal
  ): Promise<{ downloadId: number; filename: string } | null> {
    const res = await fetchWithTimeout(
      this.getFetch(),
      `${VL_HELPER_ORIGIN}/download`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
        credentials: 'omit',
      },
      240_000,
      signal
    );
    if (!res.ok) {
      throw new Error(`helper-http-${res.status}`);
    }
    const json = (await res.json()) as { ok?: unknown; file?: unknown; filename?: unknown; error?: unknown };
    if (
      !json ||
      json.ok !== true ||
      typeof json.file !== 'string' ||
      !/^\/file\/[^/\\]+$/.test(json.file) ||
      json.file.includes('..') ||
      /%2e|%2f|%5c/i.test(json.file)
    ) {
      throw new Error(typeof json?.error === 'string' ? json.error : 'helper-failed');
    }
    const localUrl = `${VL_HELPER_ORIGIN}${json.file}`;
    const fname = safeFilename(typeof json.filename === 'string' ? json.filename : 'video.mp4', '.mp4');
    return await this.startChromeDownload(localUrl, fname, folder, saveAs, 'generic', url);
  }

  private async tryInstagramApi(
    shortcode: string,
    pageUrl: string,
    signal: AbortSignal
  ): Promise<string | null> {
    const pk = shortcodeToPk(shortcode);
    if (!pk) return null;
    const fetchImpl = this.getFetch();

    const checkList = async (candidates: string[]): Promise<string | null> => {
      for (const candidate of candidates.slice(0, 3)) {
        if (signal.aborted) throw signal.reason;
        if ((await probeMediaUrl(fetchImpl, candidate, signal)) === 'playable') {
          return candidate;
        }
      }
      return null;
    };

    try {
      const r1 = await fetchWithTimeout(
        fetchImpl,
        `https://www.instagram.com/api/v1/media/${pk}/info/`,
        { credentials: 'include', headers: igHeaders({ Referer: pageUrl }) },
        15_000,
        signal
      );
      if (r1.ok) {
        const hit = await checkList(extractVideoVersions(await r1.json()));
        if (hit) return hit;
      }
    } catch {
      if (signal.aborted) throw signal.reason;
    }

    try {
      const homeRes = await fetchWithTimeout(
        fetchImpl,
        'https://www.instagram.com/',
        { credentials: 'include', headers: igHeaders() },
        12_000,
        signal
      );
      const lsd = extractLsdToken(await readTextCapped(homeRes, 512 * 1024));
      const body = new URLSearchParams({
        lsd: lsd || '',
        fb_api_caller_class: 'RelayModern',
        fb_api_req_friendly_name: 'PolarisLoggedOutDesktopWWWPostRootContentQuery',
        server_timestamps: 'true',
        variables: JSON.stringify({ media_id: pk }),
        doc_id: '27130156389949648',
      });
      const r2 = await fetchWithTimeout(
        fetchImpl,
        'https://www.instagram.com/api/graphql',
        {
          method: 'POST',
          credentials: 'include',
          headers: igHeaders({
            'X-FB-Friendly-Name': 'PolarisLoggedOutDesktopWWWPostRootContentQuery',
            'X-FB-LSD': lsd || '',
            'X-Requested-With': 'XMLHttpRequest',
            'Content-Type': 'application/x-www-form-urlencoded',
            Referer: pageUrl,
          }),
          body: body.toString(),
        },
        15_000,
        signal
      );
      if (r2.ok) {
        const hit = await checkList(extractVideoVersions(await r2.json()));
        if (hit) return hit;
      }
    } catch {
      if (signal.aborted) throw signal.reason;
    }

    return null;
  }

  private async startChromeDownload(
    mediaUrl: string,
    suggestedName: string,
    folder: string,
    saveAs: boolean | undefined,
    platform: MediaPlatform,
    sourceUrl: string
  ): Promise<{ downloadId: number; filename: string }> {
    const downloads = this.env.downloads;
    if (!downloads || typeof downloads.download !== 'function') {
      throw new Error('downloads-unavailable');
    }
    if (!isSafePublicMediaUrl(mediaUrl) && !isHelperDownloadUrl(mediaUrl)) {
      throw new Error('unsafe-media-url');
    }
    const cleanFolder = sanitizeDownloadSubfolder(folder);
    const cleanName = safeFilename(suggestedName, isDirectAudioUrl(mediaUrl) ? '.mp3' : '.mp4');
    const relativePath = saveAs !== true && cleanFolder ? `${cleanFolder}/${cleanName}` : cleanName;

    const downloadOptions: {
      url: string;
      filename: string;
      conflictAction: 'uniquify';
      saveAs?: boolean;
    } = {
      url: mediaUrl,
      filename: relativePath,
      conflictAction: 'uniquify',
    };
    if (typeof saveAs === 'boolean') {
      downloadOptions.saveAs = saveAs;
    }

    const downloadId = await new Promise<number>((resolve, reject) => {
      try {
        const maybe = downloads.download!(
          downloadOptions,
          (id) => {
            const err = this.env.getLastError?.();
            if (err) {
              reject(new Error(err));
              return;
            }
            if (typeof id === 'number' && Number.isInteger(id) && id > 0) {
              resolve(id);
            } else {
              reject(new Error('download-id-invalid'));
            }
          }
        );
        if (maybe && typeof (maybe as Promise<number>).then === 'function') {
          (maybe as Promise<number>)
            .then((id) => {
              if (typeof id === 'number' && Number.isInteger(id) && id > 0) {
                resolve(id);
              }
            })
            .catch(reject);
        }
      } catch (e) {
        reject(e);
      }
    });

    await writeLocal(this.env.storageLocal, {
      [VL_ACTIVE_STORAGE_KEY]: { id: downloadId, filename: cleanName },
    });
    await this.recordHistory({
      downloadId,
      filename: cleanName,
      url: sourceUrl,
      platform,
      bytes: 0,
      state: 'done',
      at: Date.now(),
    });
    return { downloadId, filename: cleanName };
  }

  private handleDownloadChange(delta: ChromeDownloadChangeDelta): void {
    if (!delta || typeof delta.id !== 'number') return;
    if (delta.paused?.current === true && this.status.downloadId === delta.id) {
      this.emit({ phase: 'paused' });
      return;
    }
    if (delta.paused?.current === false && this.status.downloadId === delta.id) {
      this.emit({ phase: 'downloading' });
      return;
    }
    if (!delta.state?.current || delta.state.current === 'in_progress') return;
    const isTracked = this.status.downloadId === delta.id;
    if (delta.state.current === 'complete') {
      void this.markHistoryState(delta.id, 'done');
      if (isTracked) {
        this.emit({
          phase: 'completed',
          progress: 100,
          errorCode: null,
        });
        void writeLocal(this.env.storageLocal, { [VL_ACTIVE_STORAGE_KEY]: null });
      }
    } else if (delta.state.current === 'interrupted') {
      void this.markHistoryState(delta.id, 'failed');
      if (isTracked) {
        this.emit({
          phase: 'error',
          errorCode: 'DOWNLOAD_FAILED',
          errorDetail: delta.error?.current || 'interrupted',
        });
        void writeLocal(this.env.storageLocal, { [VL_ACTIVE_STORAGE_KEY]: null });
      }
    }
  }

  private async resolveDirectUrlFromSource(
    normalized: string,
    platform: MediaPlatform,
    signal: AbortSignal
  ): Promise<{
    mediaUrl: string;
    filename: string;
    title: string;
    errorCode: VideoDownloadErrorCode | null;
    errorDetail?: string;
  }> {
    const fetchImpl = this.getFetch();
    let helperError = '';
    const helperUp = await this.checkHelperUp();

    if (helperUp) {
      try {
        const res = await fetchWithTimeout(
          fetchImpl,
          `${VL_HELPER_ORIGIN}/download`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: normalized }),
            credentials: 'omit',
          },
          240_000,
          signal
        );
        if (!res.ok) throw new Error(`helper-http-${res.status}`);
        const json = (await res.json()) as {
          ok?: unknown;
          file?: unknown;
          filename?: unknown;
          error?: unknown;
        };
        if (
          json &&
          json.ok === true &&
          typeof json.file === 'string' &&
          /^\/file\/[^/\\]+$/.test(json.file) &&
          !json.file.includes('..') &&
          !/%2e|%2f|%5c/i.test(json.file)
        ) {
          const fname = safeFilename(
            typeof json.filename === 'string' ? json.filename : 'video.mp4',
            '.mp4'
          );
          return {
            mediaUrl: `${VL_HELPER_ORIGIN}${json.file}`,
            filename: fname,
            title: fname,
            errorCode: null,
          };
        }
        throw new Error(typeof json?.error === 'string' ? json.error : 'helper-failed');
      } catch (err) {
        if (signal.aborted) throw signal.reason;
        helperError = err instanceof Error ? err.message : String(err);
      }
    }

    const ct = await headContentType(fetchImpl, normalized, signal);
    if (isPlaylistUrl(normalized, ct)) {
      return { mediaUrl: '', filename: '', title: '', errorCode: 'PLAYLIST' };
    }
    const isDirect =
      ct.startsWith('video/') ||
      ct.startsWith('audio/') ||
      isDirectVideoUrl(normalized) ||
      isDirectAudioUrl(normalized);
    if (isDirect) {
      const probe = await probeMediaUrl(fetchImpl, normalized, signal);
      if (probe === 'fragment') {
        return { mediaUrl: '', filename: '', title: '', errorCode: 'NO_DIRECT_FILE' };
      }
      const ext =
        isDirectAudioUrl(normalized) || ct.startsWith('audio/')
          ? extByContentType(ct || 'audio/mpeg')
          : extByContentType(ct);
      const nameFromUrl =
        normalized.split(/[?#]/)[0].split('/').pop() || `${platform}-media${ext}`;
      const fname = safeFilename(nameFromUrl, ext);
      return { mediaUrl: normalized, filename: fname, title: fname, errorCode: null };
    }

    let html = '';
    try {
      const res = await fetchWithTimeout(
        fetchImpl,
        normalized,
        {
          method: 'GET',
          credentials:
            platform === 'generic' || platform === 'direct' ? 'omit' : 'include',
          referrerPolicy: 'no-referrer',
        },
        18_000,
        signal
      );
      if (res.url && !isSafePublicMediaUrl(res.url)) {
        try {
          await res.body?.cancel();
        } catch {
          // Ignore
        }
        return { mediaUrl: '', filename: '', title: '', errorCode: 'BAD_URL' };
      }
      html = await readTextCapped(res, VL_MAX_HTML_BYTES);
    } catch {
      if (signal.aborted) throw signal.reason;
      return {
        mediaUrl: '',
        filename: '',
        title: '',
        errorCode: helperError ? 'HELPER_FAILED' : 'SITE_TIMEOUT',
        errorDetail: helperError || undefined,
      };
    }

    const pageTitle = extractHtmlTitle(html);
    const makeHit = (mediaUrl: string, fallbackExt: string) => ({
      mediaUrl,
      filename: safeFilename(pageTitle || `${platform}-${Date.now()}`, fallbackExt),
      title: pageTitle || safeFilename(platform, fallbackExt),
      errorCode: null as VideoDownloadErrorCode | null,
    });

    for (const candidate of extractFromHtml(html, normalized).slice(0, 3)) {
      if (signal.aborted) throw signal.reason;
      if ((await probeMediaUrl(fetchImpl, candidate, signal)) !== 'fragment') {
        const ext = isDirectAudioUrl(candidate) || platform === 'suno' ? '.mp3' : '.mp4';
        return makeHit(candidate, ext);
      }
    }

    for (const candidate of extractAudioUrls(html, normalized).slice(0, 3)) {
      if (signal.aborted) throw signal.reason;
      if ((await probeMediaUrl(fetchImpl, candidate, signal)) === 'playable') {
        const ext = /\.wav(\?|#|$)/i.test(candidate) ? '.wav' : '.mp3';
        return makeHit(candidate, ext);
      }
    }

    for (const candidate of extractInlineVideoUrls(html, normalized).slice(0, 3)) {
      if (signal.aborted) throw signal.reason;
      if ((await probeMediaUrl(fetchImpl, candidate, signal)) === 'playable') {
        return makeHit(candidate, '.mp4');
      }
    }

    const igCode = instagramShortcode(normalized);
    if (igCode) {
      const hit = await this.tryInstagramApi(igCode, normalized, signal);
      if (hit) return makeHit(hit, '.mp4');

      const emb = instagramEmbedUrl(normalized);
      if (emb) {
        try {
          const er = await fetchWithTimeout(
            fetchImpl,
            emb,
            { credentials: 'include', referrerPolicy: 'no-referrer' },
            14_000,
            signal
          );
          const embHtml = await readTextCapped(er, VL_MAX_HTML_BYTES);
          const embOg = extractFromHtml(embHtml, emb);
          if (
            embOg[0] &&
            (await probeMediaUrl(fetchImpl, embOg[0], signal)) !== 'fragment'
          ) {
            return makeHit(embOg[0], '.mp4');
          }
        } catch {
          if (signal.aborted) throw signal.reason;
        }
      }
    }

    if (platform === 'tiktok') {
      for (const candidate of extractTikTok(html).slice(0, 3)) {
        if (signal.aborted) throw signal.reason;
        if ((await probeMediaUrl(fetchImpl, candidate, signal)) !== 'fragment') {
          return makeHit(candidate, '.mp4');
        }
      }
    }

    if (platform === 'youtube') {
      const yt = extractYouTube(html);
      if (yt[0] && !isPlaylistUrl(yt[0])) {
        return makeHit(yt[0], '.mp4');
      }
    }

    return {
      mediaUrl: '',
      filename: '',
      title: pageTitle || '',
      errorCode: helperError ? 'HELPER_FAILED' : 'NO_DIRECT_FILE',
      errorDetail: helperError || undefined,
    };
  }

  /**
   * Resolves a downloadable media URL without invoking chrome.downloads.
   * Used when writing directly into an OS folder picked via File System Access API.
   */
  async resolveMediaTarget(rawUrl: string): Promise<ResolvedMediaTarget> {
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
    if (isPlaylistUrl(normalized)) {
      return {
        ok: false,
        mediaUrl: '',
        filename: '',
        title: '',
        platform: detectMediaPlatform(normalized),
        errorCode: 'PLAYLIST',
      };
    }
    const platform = detectMediaPlatform(normalized);
    const ctrl = new AbortController();
    try {
      const resolved = await this.resolveDirectUrlFromSource(normalized, platform, ctrl.signal);
      if (!resolved.mediaUrl || resolved.errorCode) {
        return {
          ok: false,
          mediaUrl: '',
          filename: '',
          title: resolved.title,
          platform,
          errorCode: resolved.errorCode ?? 'NO_DIRECT_FILE',
          errorDetail: resolved.errorDetail,
        };
      }
      if (!isSafePublicMediaUrl(resolved.mediaUrl) && !isHelperDownloadUrl(resolved.mediaUrl)) {
        return {
          ok: false,
          mediaUrl: '',
          filename: '',
          title: resolved.title,
          platform,
          errorCode: 'BAD_URL',
        };
      }
      return {
        ok: true,
        mediaUrl: resolved.mediaUrl,
        filename: resolved.filename,
        title: resolved.title,
        platform,
        errorCode: null,
      };
    } catch (err) {
      return {
        ok: false,
        mediaUrl: '',
        filename: '',
        title: '',
        platform,
        errorCode: 'DOWNLOAD_FAILED',
        errorDetail: err instanceof Error ? err.message : String(err),
      };
    }
  }

  async resolveAndDownload(req: VideoDownloadRequestOptions): Promise<VideoDownloadStatus> {
    const normalized = normalizeVideoInputUrl(req.url);
    const history = await this.loadHistory();
    if (!normalized) {
      return this.emit({
        phase: 'error',
        progress: 0,
        errorCode: 'BAD_URL',
        errorDetail: '',
        history,
      });
    }
    if (isPlaylistUrl(normalized)) {
      return this.emit({
        phase: 'error',
        progress: 0,
        errorCode: 'PLAYLIST',
        history,
      });
    }

    if (this.activeAbort) {
      try {
        this.activeAbort.abort(new Error('superseded'));
      } catch {
        // Ignore
      }
    }
    const ctrl = new AbortController();
    this.activeAbort = ctrl;
    this.currentSourceUrl = normalized;

    const platform = detectMediaPlatform(normalized);
    const folder = sanitizeDownloadSubfolder(req.folder ?? '');
    const saveAs = typeof req.saveAs === 'boolean' ? req.saveAs : undefined;
    const helperUp = await this.checkHelperUp();

    this.emit({
      phase: 'fetching',
      progress: 8,
      bytesReceived: 0,
      totalBytes: 0,
      filename: '',
      title: '',
      platform,
      downloadId: null,
      errorCode: null,
      errorDetail: undefined,
      helperUp,
      history,
    });

    const fetchImpl = this.getFetch();
    const signal = ctrl.signal;
    let helperError = '';

    try {
      // 1. Optional local yt-dlp helper on 127.0.0.1:8765
      if (helperUp) {
        try {
          const started = await this.tryHelperDownload(normalized, folder, saveAs, signal);
          if (started) {
            return this.emit({
              phase: 'downloading',
              progress: 15,
              downloadId: started.downloadId,
              filename: started.filename,
              title: started.filename,
            });
          }
        } catch (err) {
          if (signal.aborted) throw signal.reason;
          helperError = err instanceof Error ? err.message : String(err);
        }
      }

      // 2. Direct video / audio URL check
      const ct = await headContentType(fetchImpl, normalized, signal);
      if (isPlaylistUrl(normalized, ct)) {
        return this.emit({ phase: 'error', progress: 0, errorCode: 'PLAYLIST' });
      }
      const isDirect =
        ct.startsWith('video/') ||
        ct.startsWith('audio/') ||
        isDirectVideoUrl(normalized) ||
        isDirectAudioUrl(normalized);
      if (isDirect) {
        const probe = await probeMediaUrl(fetchImpl, normalized, signal);
        if (probe === 'fragment') {
          return this.emit({ phase: 'error', progress: 0, errorCode: 'NO_DIRECT_FILE' });
        }
        const ext = isDirectAudioUrl(normalized) || ct.startsWith('audio/')
          ? extByContentType(ct || 'audio/mpeg')
          : extByContentType(ct);
        const nameFromUrl = normalized.split(/[?#]/)[0].split('/').pop() || `${platform}-media${ext}`;
        const started = await this.startChromeDownload(
          normalized,
          safeFilename(nameFromUrl, ext),
          folder,
          saveAs,
          platform,
          normalized
        );
        return this.emit({
          phase: 'downloading',
          progress: 20,
          downloadId: started.downloadId,
          filename: started.filename,
          title: started.filename,
        });
      }

      // 3. Fetch HTML page (capped at 2 MB)
      this.emit({ progress: 18 });
      let html = '';
      try {
        const res = await fetchWithTimeout(
          fetchImpl,
          normalized,
          {
            method: 'GET',
            credentials: platform === 'generic' || platform === 'direct' ? 'omit' : 'include',
            referrerPolicy: 'no-referrer',
          },
          18_000,
          signal
        );
        if (res.url && !isSafePublicMediaUrl(res.url)) {
          try {
            await res.body?.cancel();
          } catch {
            // Ignore
          }
          return this.emit({ phase: 'error', progress: 0, errorCode: 'BAD_URL' });
        }
        html = await readTextCapped(res, VL_MAX_HTML_BYTES);
      } catch {
        if (signal.aborted) throw signal.reason;
        return this.emit({
          phase: 'error',
          progress: 0,
          errorCode: helperError ? 'HELPER_FAILED' : 'SITE_TIMEOUT',
          errorDetail: helperError || undefined,
        });
      }

      const pageTitle = extractHtmlTitle(html);
      if (pageTitle) {
        this.emit({ title: pageTitle.slice(0, 80), progress: 26 });
      }

      const startFound = async (mediaUrl: string, fallbackExt: string) => {
        const fname = safeFilename(pageTitle || `${platform}-${Date.now()}`, fallbackExt);
        const started = await this.startChromeDownload(
          mediaUrl,
          fname,
          folder,
          saveAs,
          platform,
          normalized
        );
        return this.emit({
          phase: 'downloading',
          progress: 30,
          downloadId: started.downloadId,
          filename: started.filename,
          title: pageTitle || started.filename,
        });
      };

      // 4. OpenGraph / twitter:player:stream (also catches Suno og:audio!)
      const ogCandidates = extractFromHtml(html, normalized);
      for (const candidate of ogCandidates.slice(0, 3)) {
        if (signal.aborted) throw signal.reason;
        if ((await probeMediaUrl(fetchImpl, candidate, signal)) !== 'fragment') {
          const ext = isDirectAudioUrl(candidate) || platform === 'suno' ? '.mp3' : '.mp4';
          return await startFound(candidate, ext);
        }
      }

      // 5. Inline audio_url (Suno WAV/MP3)
      const audioCandidates = extractAudioUrls(html, normalized);
      for (const candidate of audioCandidates.slice(0, 3)) {
        if (signal.aborted) throw signal.reason;
        if ((await probeMediaUrl(fetchImpl, candidate, signal)) === 'playable') {
          const ext = /\.wav(\?|#|$)/i.test(candidate) ? '.wav' : '.mp3';
          return await startFound(candidate, ext);
        }
      }

      // 6. Inline video_url (Instagram / FB / TikTok / generic)
      const inlineVideos = extractInlineVideoUrls(html, normalized);
      for (const candidate of inlineVideos.slice(0, 3)) {
        if (signal.aborted) throw signal.reason;
        if ((await probeMediaUrl(fetchImpl, candidate, signal)) === 'playable') {
          return await startFound(candidate, '.mp4');
        }
      }

      // 7. Platform-specific fallbacks
      const igCode = instagramShortcode(normalized);
      if (igCode) {
        const hit = await this.tryInstagramApi(igCode, normalized, signal);
        if (hit) return await startFound(hit, '.mp4');

        const emb = instagramEmbedUrl(normalized);
        if (emb) {
          try {
            const er = await fetchWithTimeout(
              fetchImpl,
              emb,
              { credentials: 'include', referrerPolicy: 'no-referrer' },
              14_000,
              signal
            );
            const embHtml = await readTextCapped(er, VL_MAX_HTML_BYTES);
            const embOg = extractFromHtml(embHtml, emb);
            if (embOg[0] && (await probeMediaUrl(fetchImpl, embOg[0], signal)) !== 'fragment') {
              return await startFound(embOg[0], '.mp4');
            }
          } catch {
            if (signal.aborted) throw signal.reason;
          }
        }
      }

      if (platform === 'tiktok') {
        const tt = extractTikTok(html);
        for (const candidate of tt.slice(0, 3)) {
          if (signal.aborted) throw signal.reason;
          if ((await probeMediaUrl(fetchImpl, candidate, signal)) !== 'fragment') {
            return await startFound(candidate, '.mp4');
          }
        }
      }

      if (platform === 'youtube') {
        const yt = extractYouTube(html);
        if (yt[0] && !isPlaylistUrl(yt[0])) {
          return await startFound(yt[0], '.mp4');
        }
      }

      return this.emit({
        phase: 'error',
        progress: 0,
        errorCode: helperError ? 'HELPER_FAILED' : 'NO_DIRECT_FILE',
        errorDetail: helperError || undefined,
      });
    } catch (err) {
      if (signal.aborted) {
        return this.emit({
          phase: 'idle',
          progress: 0,
          errorCode: 'CANCELLED',
        });
      }
      return this.emit({
        phase: 'error',
        progress: 0,
        errorCode: 'DOWNLOAD_FAILED',
        errorDetail: err instanceof Error ? err.message : String(err),
      });
    } finally {
      if (this.activeAbort === ctrl) {
        this.activeAbort = null;
      }
    }
  }

  async getStatus(): Promise<VideoDownloadStatus> {
    const history = await this.loadHistory();
    const helperUp = await this.checkHelperUp();
    let targetId = this.status.downloadId;

    if (!targetId) {
      const saved = await readLocal(this.env.storageLocal, [VL_ACTIVE_STORAGE_KEY]);
      const activeObj = saved[VL_ACTIVE_STORAGE_KEY] as { id?: unknown; filename?: unknown } | null;
      if (activeObj && typeof activeObj.id === 'number' && Number.isInteger(activeObj.id)) {
        targetId = activeObj.id;
      }
    }

    if (targetId && this.env.downloads?.search) {
      try {
        const rows = await new Promise<ChromeDownloadItem[]>((resolve) => {
          const maybe = this.env.downloads!.search!({ id: targetId! }, (items) =>
            resolve(Array.isArray(items) ? items : [])
          );
          if (maybe && typeof (maybe as Promise<ChromeDownloadItem[]>).then === 'function') {
            (maybe as Promise<ChromeDownloadItem[]>)
              .then((items) => resolve(Array.isArray(items) ? items : []))
              .catch(() => resolve([]));
          }
        });
        const item = rows[0];
        if (item) {
          const fname = item.filename
            ? item.filename.split(/[\\/]/).pop() || this.status.filename
            : this.status.filename;
          const received = Number(item.bytesReceived) || 0;
          const total = Number(item.totalBytes || item.fileSize) || 0;

          if (item.state === 'in_progress') {
            const pct =
              total > 0
                ? Math.min(99, Math.max(5, Math.round((received / total) * 100)))
                : this.status.progress;
            return this.emit({
              phase: item.paused ? 'paused' : 'downloading',
              progress: pct,
              bytesReceived: received,
              totalBytes: total,
              filename: fname,
              downloadId: targetId,
              helperUp,
              history,
            });
          }
          if (item.state === 'complete') {
            await this.markHistoryState(targetId, 'done', total);
            await writeLocal(this.env.storageLocal, { [VL_ACTIVE_STORAGE_KEY]: null });
            return this.emit({
              phase: 'completed',
              progress: 100,
              bytesReceived: total || received,
              totalBytes: total || received,
              filename: fname,
              downloadId: targetId,
              errorCode: null,
              helperUp,
              history: this.historyCache ?? history,
            });
          }
          if (item.state === 'interrupted') {
            await this.markHistoryState(targetId, 'failed');
            await writeLocal(this.env.storageLocal, { [VL_ACTIVE_STORAGE_KEY]: null });
            return this.emit({
              phase: 'error',
              errorCode: 'DOWNLOAD_FAILED',
              errorDetail: item.error || 'interrupted',
              helperUp,
              history: this.historyCache ?? history,
            });
          }
        }
      } catch {
        // Ignore search errors
      }
    }

    return {
      ...this.status,
      helperUp,
      history,
      updatedAt: Date.now(),
    };
  }

  async pause(): Promise<VideoDownloadStatus> {
    if (this.status.downloadId && this.env.downloads?.pause) {
      try {
        await this.env.downloads.pause(this.status.downloadId);
      } catch {
        // Ignore
      }
      return this.emit({ phase: 'paused' });
    }
    return this.status;
  }

  async resume(): Promise<VideoDownloadStatus> {
    if (this.status.downloadId && this.env.downloads?.resume) {
      try {
        await this.env.downloads.resume(this.status.downloadId);
      } catch {
        // Ignore
      }
      return this.emit({ phase: 'downloading' });
    }
    return this.status;
  }

  async cancel(): Promise<VideoDownloadStatus> {
    if (this.activeAbort) {
      try {
        this.activeAbort.abort(new Error('cancelled'));
      } catch {
        // Ignore
      }
      this.activeAbort = null;
    }
    if (this.status.downloadId && this.env.downloads?.cancel) {
      try {
        await this.env.downloads.cancel(this.status.downloadId);
        await this.env.downloads.erase?.({ id: this.status.downloadId });
        await this.markHistoryState(this.status.downloadId, 'failed');
      } catch {
        // Ignore
      }
    }
    await writeLocal(this.env.storageLocal, { [VL_ACTIVE_STORAGE_KEY]: null });
    this.currentSourceUrl = '';
    return this.emit({
      phase: 'idle',
      progress: 0,
      bytesReceived: 0,
      totalBytes: 0,
      downloadId: null,
      errorCode: null,
      errorDetail: undefined,
    });
  }

  showFile(downloadId: number): boolean {
    if (!Number.isInteger(downloadId) || downloadId <= 0) return false;
    try {
      this.env.downloads?.show?.(downloadId);
      return true;
    } catch {
      return false;
    }
  }

  async removeHistoryFile(downloadId: number): Promise<VideoDownloadHistoryEntry[]> {
    if (!Number.isInteger(downloadId) || downloadId <= 0) {
      return this.loadHistory();
    }
    try {
      await this.env.downloads?.removeFile?.(downloadId);
    } catch {
      // File may already be deleted
    }
    try {
      await this.env.downloads?.erase?.({ id: downloadId });
    } catch {
      // Ignore
    }
    const list = await this.loadHistory();
    this.historyCache = list.filter((x) => x.downloadId !== downloadId);
    await writeLocal(this.env.storageLocal, {
      [VL_HISTORY_STORAGE_KEY]: this.historyCache,
    });
    this.status = { ...this.status, history: this.historyCache };
    return this.historyCache;
  }

  async clearHistory(): Promise<VideoDownloadHistoryEntry[]> {
    this.historyCache = [];
    await writeLocal(this.env.storageLocal, { [VL_HISTORY_STORAGE_KEY]: [] });
    this.status = { ...this.status, history: [] };
    return [];
  }

  getLastSourceUrl(): string {
    return this.currentSourceUrl;
  }
}

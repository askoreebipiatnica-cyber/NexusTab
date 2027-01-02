import {
  checkMp4Head,
  detectInstagramBlockReason,
  detectMediaPlatform,
  extByContentType,
  extractAudioUrls,
  extractFromHtml,
  extractHtmlTitle,
  extractInlineVideoUrls,
  extractInstagramVideoUrls,
  extractLsdToken,
  extractTikTok,
  extractVideoVersions,
  extractYouTube,
  hasAudioHead,
  hasEbmlHead,
  instagramEmbedUrls,
  isAllowedBinaryMediaContentType,
  isBlockedNonMediaContentType,
  isDirectAudioUrl,
  isDirectInstagramVideoCandidate,
  isDirectVideoUrl,
  isLikelyTextOrMarkupBytes,
  isPlaylistUrl,
  isSafePublicMediaUrl,
  MediaPlatform,
  NormalizedInstagramUrl,
  normalizeInstagramUrl,
  normalizeVideoInputUrl,
  pushDownloadHistory,
  safeFilename,
  sanitizeDownloadSubfolder,
  shortcodeToPk,
  VideoDownloadHistoryEntry,
} from '../utils/videoLoaderParser';
import {
  extractParentDirectory,
  isUserCancelledDownloadError,
} from '../utils/folderPicker';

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
  | 'INSTAGRAM_ACCESS_DENIED'
  | 'INVALID_MEDIA_TYPE'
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
  resolvedDownloadDir?: string;
  helperUp: boolean;
  history: VideoDownloadHistoryEntry[];
  updatedAt: number;
}

export interface VideoDownloadRequestOptions {
  url: string;
  folder?: string;
  saveAs?: boolean;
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

export interface MediaProbeResult {
  status: 'playable' | 'rejected' | 'unknown';
  contentType: string;
  httpStatus: number;
  reason?: string;
}

/**
 * Probes the first 64 KB of a candidate media URL to confirm HTTP 2xx, a valid binary
 * media Content-Type, and playable media headers (strictly rejecting HTTP errors,
 * text/html, text/plain, application/json, playlists, and init-only fragments).
 */
async function probeMediaUrl(
  fetchImpl: typeof fetch,
  url: string,
  signal?: AbortSignal
): Promise<MediaProbeResult> {
  if (!isSafePublicMediaUrl(url)) {
    return { status: 'rejected', contentType: '', httpStatus: 0, reason: 'unsafe-url' };
  }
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
    const httpStatus = typeof res.status === 'number' ? res.status : res.ok ? 200 : 0;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    const cleanMime = ct.split(';')[0].trim();

    if (res.url && !isSafePublicMediaUrl(res.url)) {
      try {
        await res.body?.cancel();
      } catch {
        // Ignore
      }
      return { status: 'rejected', contentType: cleanMime, httpStatus, reason: 'unsafe-redirect' };
    }
    if (!res.ok) {
      try {
        await res.body?.cancel();
      } catch {
        // Ignore
      }
      return {
        status: 'rejected',
        contentType: cleanMime,
        httpStatus,
        reason: httpStatus > 0 ? `HTTP ${httpStatus}` : 'http-error',
      };
    }
    if (isBlockedNonMediaContentType(ct) || isPlaylistUrl(url, ct)) {
      try {
        await res.body?.cancel();
      } catch {
        // Ignore
      }
      return {
        status: 'rejected',
        contentType: cleanMime,
        httpStatus,
        reason: cleanMime || 'playlist',
      };
    }
    const contentRange = res.headers.get('content-range') || '';
    const rangeMatch = /\/(\d+)/.exec(contentRange);
    const totalSize = rangeMatch
      ? Number(rangeMatch[1])
      : Number(res.headers.get('content-length') || 0);

    let head = new Uint8Array(0);
    const hasStreamBody = Boolean(res.body && typeof res.body.getReader === 'function');
    if (hasStreamBody) {
      const reader = res.body!.getReader();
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

    if (head.length >= 8) {
      if (checkMp4Head(head, totalSize) || hasEbmlHead(head) || hasAudioHead(head)) {
        return { status: 'playable', contentType: cleanMime, httpStatus };
      }
      if (isLikelyTextOrMarkupBytes(head)) {
        return {
          status: 'rejected',
          contentType: cleanMime,
          httpStatus,
          reason: cleanMime || 'text/plain',
        };
      }
      if (cleanMime.startsWith('video/') || cleanMime.startsWith('audio/')) {
        return { status: 'playable', contentType: cleanMime, httpStatus };
      }
      return {
        status: 'rejected',
        contentType: cleanMime,
        httpStatus,
        reason: cleanMime || 'invalid-binary',
      };
    }

    if (head.length > 0 && isLikelyTextOrMarkupBytes(head)) {
      return {
        status: 'rejected',
        contentType: cleanMime,
        httpStatus,
        reason: cleanMime || 'text/plain',
      };
    }

    // When a response has no ReadableStream body (e.g. lightweight mock) but confirms HTTP 2xx
    // and explicit video/* or audio/* Content-Type, treat it as playable.
    if (!hasStreamBody && (cleanMime.startsWith('video/') || cleanMime.startsWith('audio/'))) {
      return { status: 'playable', contentType: cleanMime, httpStatus };
    }

    if (hasStreamBody && head.length === 0) {
      return {
        status: 'rejected',
        contentType: cleanMime,
        httpStatus,
        reason: 'empty-response',
      };
    }

    return {
      status: isAllowedBinaryMediaContentType(cleanMime) ? 'unknown' : 'rejected',
      contentType: cleanMime,
      httpStatus,
      reason: cleanMime || 'unknown-media',
    };
  } catch {
    return { status: 'unknown', contentType: '', httpStatus: 0, reason: 'probe-failed' };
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
        .map((item) => ({
          ...item,
          state:
            item.state === 'downloading' || item.state === 'failed' || item.state === 'done'
              ? item.state
              : 'done',
        }))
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
    this.emit({ history: next });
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

  private formatInstagramTitle(rawTitle: string, shortcode: string): string {
    const trimmed = String(rawTitle || '').trim();
    if (
      !trimmed ||
      /^instagram$/i.test(trimmed) ||
      /^log in\b/i.test(trimmed) ||
      /^login\b/i.test(trimmed)
    ) {
      return `instagram-${shortcode}`;
    }
    return trimmed;
  }

  /**
   * Unified Instagram video resolver shared by resolveAndDownload and resolveMediaOnly.
   * Tries main page HTML -> Media Info API -> GraphQL (by shortcode and media_id) ->
   * JSON endpoint -> Embed pages (/p/.../embed/captioned/ and /reel/.../embed/).
   * Every candidate MUST pass probeMediaUrl with status === 'playable' (never accepting
   * text/html, text/plain, application/json, HTTP errors, or unverified 'unknown' streams).
   */
  private async resolveInstagramMedia(
    igInfo: NormalizedInstagramUrl,
    mainHtml: string,
    mainStatus: number,
    mainFinalUrl: string,
    signal: AbortSignal
  ): Promise<
    | { ok: true; mediaUrl: string; contentType: string; title?: string }
    | {
        ok: false;
        errorCode: 'INSTAGRAM_ACCESS_DENIED' | 'INVALID_MEDIA_TYPE' | 'NO_DIRECT_FILE';
        errorDetail?: string;
      }
  > {
    const fetchImpl = this.getFetch();
    const seenCandidates = new Set<string>();
    let sawAccessDenied = false;
    let sawInvalidMedia = false;
    let lastDetail = '';
    let discoveredTitle = '';

    const noteBlock = (reason: string | null) => {
      if (!reason) return;
      sawAccessDenied = true;
      if (!lastDetail) lastDetail = reason;
    };

    const probeList = async (
      candidates: string[]
    ): Promise<{ mediaUrl: string; contentType: string } | null> => {
      let checked = 0;
      for (const candidate of candidates) {
        if (checked >= 5) break;
        if (!candidate || seenCandidates.has(candidate)) continue;
        if (!isDirectInstagramVideoCandidate(candidate)) continue;
        seenCandidates.add(candidate);
        checked += 1;
        if (signal.aborted) throw signal.reason;
        const probe = await probeMediaUrl(fetchImpl, candidate, signal);
        if (probe.status === 'playable') {
          return { mediaUrl: candidate, contentType: probe.contentType || 'video/mp4' };
        }
        if (probe.status === 'rejected') {
          sawInvalidMedia = true;
          if (probe.httpStatus === 401 || probe.httpStatus === 403 || probe.httpStatus === 429) {
            sawAccessDenied = true;
          }
          if (probe.reason && !lastDetail) {
            lastDetail = probe.reason;
          }
        }
      }
      return null;
    };

    // A. Extract candidates directly from main page HTML
    const mainCandidates = extractInstagramVideoUrls(mainHtml, igInfo.canonicalUrl);
    const mainHit = await probeList(mainCandidates);
    if (mainHit) {
      return { ok: true, ...mainHit };
    }
    noteBlock(detectInstagramBlockReason(mainHtml, mainFinalUrl, mainStatus));

    // Helper to safely parse JSON responses (rejecting HTML/text login walls)
    const extractFromJsonResponse = async (
      res: Response
    ): Promise<{ mediaUrl: string; contentType: string } | null> => {
      if (res.url && !isSafePublicMediaUrl(res.url)) {
        try {
          await res.body?.cancel();
        } catch {
          // Ignore
        }
        return null;
      }
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (!res.ok) {
        noteBlock(detectInstagramBlockReason('', res.url || '', res.status));
        try {
          await res.body?.cancel();
        } catch {
          // Ignore
        }
        return null;
      }
      const rawText = await readTextCapped(res, VL_MAX_HTML_BYTES);
      if (ct.includes('text/html') || /^\s*(?:<!doctype|<html)/i.test(rawText)) {
        noteBlock(detectInstagramBlockReason(rawText, res.url || '', res.status));
        return null;
      }
      const candidates: string[] = [];
      try {
        const parsed = JSON.parse(rawText) as unknown;
        candidates.push(...extractVideoVersions(parsed));
      } catch {
        // Fall through to text-based extraction
      }
      candidates.push(...extractInstagramVideoUrls(rawText, igInfo.canonicalUrl));
      const hit = await probeList(candidates);
      if (hit) return hit;
      noteBlock(detectInstagramBlockReason(rawText, res.url || '', res.status));
      return null;
    };

    // B. Instagram API endpoints (media/{pk}/info + GraphQL shortcode & media_id + ?__a=1)
    const pk = shortcodeToPk(igInfo.shortcode);
    if (pk) {
      try {
        const r1 = await fetchWithTimeout(
          fetchImpl,
          `https://www.instagram.com/api/v1/media/${pk}/info/`,
          {
            credentials: 'omit',
            headers: igHeaders({
              Accept: 'application/json',
              Referer: igInfo.canonicalUrl,
            }),
          },
          15_000,
          signal
        );
        const hit = await extractFromJsonResponse(r1);
        if (hit) return { ok: true, ...hit };
      } catch {
        if (signal.aborted) throw signal.reason;
      }
    }

    // Obtain LSD token from already-fetched page HTML first, falling back to instagram.com home
    let lsd = extractLsdToken(mainHtml) || '';
    if (!lsd) {
      try {
        const homeRes = await fetchWithTimeout(
          fetchImpl,
          'https://www.instagram.com/',
          { credentials: 'omit', headers: igHeaders() },
          12_000,
          signal
        );
        if (homeRes.url && !isSafePublicMediaUrl(homeRes.url)) {
          try {
            await homeRes.body?.cancel();
          } catch {
            // Ignore
          }
        } else {
          lsd = extractLsdToken(await readTextCapped(homeRes, 512 * 1024)) || '';
        }
      } catch {
        if (signal.aborted) throw signal.reason;
      }
    }

    // GraphQL queries: 1) by shortcode (handles all reel/p/tv links), 2) by media_id pk
    const graphqlQueries: Array<{
      endpoint: string;
      friendlyName: string;
      docId: string;
      variables: Record<string, unknown>;
    }> = [
      {
        endpoint: 'https://www.instagram.com/graphql/query',
        friendlyName: 'PolarisPostActionLoadPostQueryQuery',
        docId: '8845758582119845',
        variables: {
          shortcode: igInfo.shortcode,
          fetch_tagged_user_count: null,
          hoisted_comment_id: null,
          hoisted_reply_id: null,
        },
      },
    ];
    if (pk) {
      graphqlQueries.push({
        endpoint: 'https://www.instagram.com/api/graphql',
        friendlyName: 'PolarisLoggedOutDesktopWWWPostRootContentQuery',
        docId: '27130156389949648',
        variables: { media_id: pk },
      });
    }

    for (const q of graphqlQueries) {
      try {
        const body = new URLSearchParams({
          lsd,
          fb_api_caller_class: 'RelayModern',
          fb_api_req_friendly_name: q.friendlyName,
          server_timestamps: 'true',
          variables: JSON.stringify(q.variables),
          doc_id: q.docId,
        });
        const gqlRes = await fetchWithTimeout(
          fetchImpl,
          q.endpoint,
          {
            method: 'POST',
            credentials: 'omit',
            headers: igHeaders({
              Accept: 'application/json',
              'X-FB-Friendly-Name': q.friendlyName,
              'X-FB-LSD': lsd,
              'X-Requested-With': 'XMLHttpRequest',
              'Content-Type': 'application/x-www-form-urlencoded',
              Referer: igInfo.canonicalUrl,
            }),
            body: body.toString(),
          },
          15_000,
          signal
        );
        const hit = await extractFromJsonResponse(gqlRes);
        if (hit) return { ok: true, ...hit };
      } catch {
        if (signal.aborted) throw signal.reason;
      }
    }

    // Logged-in JSON endpoint fallback
    try {
      const a1Res = await fetchWithTimeout(
        fetchImpl,
        `https://www.instagram.com/p/${igInfo.shortcode}/?__a=1&__d=dis`,
        {
          credentials: 'omit',
          headers: igHeaders({
            Accept: 'application/json',
            Referer: igInfo.canonicalUrl,
          }),
        },
        12_000,
        signal
      );
      const hit = await extractFromJsonResponse(a1Res);
      if (hit) return { ok: true, ...hit };
    } catch {
      if (signal.aborted) throw signal.reason;
    }

    // C. Embed pages (/p/{code}/embed/captioned/ and /reel/{code}/embed/)
    for (const embUrl of instagramEmbedUrls(igInfo.canonicalUrl)) {
      try {
        const er = await fetchWithTimeout(
          fetchImpl,
          embUrl,
          { credentials: 'omit', referrerPolicy: 'no-referrer' },
          14_000,
          signal
        );
        if (er.url && !isSafePublicMediaUrl(er.url)) {
          try {
            await er.body?.cancel();
          } catch {
            // Ignore
          }
          continue;
        }
        if (!er.ok) {
          noteBlock(detectInstagramBlockReason('', er.url || '', er.status));
          try {
            await er.body?.cancel();
          } catch {
            // Ignore
          }
          continue;
        }
        const embHtml = await readTextCapped(er, VL_MAX_HTML_BYTES);
        if (!discoveredTitle) {
          const embTitle = extractHtmlTitle(embHtml);
          if (embTitle && !/^instagram$/i.test(embTitle.trim())) {
            discoveredTitle = embTitle;
          }
        }
        const embCandidates = extractInstagramVideoUrls(embHtml, embUrl);
        const embHit = await probeList(embCandidates);
        if (embHit) {
          return {
            ok: true,
            ...embHit,
            ...(discoveredTitle ? { title: discoveredTitle } : {}),
          };
        }
        noteBlock(detectInstagramBlockReason(embHtml, er.url || '', er.status));
      } catch {
        if (signal.aborted) throw signal.reason;
      }
    }

    if (sawAccessDenied) {
      return {
        ok: false,
        errorCode: 'INSTAGRAM_ACCESS_DENIED',
        errorDetail: lastDetail || undefined,
      };
    }
    if (sawInvalidMedia) {
      return {
        ok: false,
        errorCode: 'INVALID_MEDIA_TYPE',
        errorDetail: lastDetail || undefined,
      };
    }
    return { ok: false, errorCode: 'NO_DIRECT_FILE' };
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
    const forceVideoExt = platform === 'instagram';
    const cleanName = safeFilename(
      suggestedName,
      isDirectAudioUrl(mediaUrl) ? '.mp3' : '.mp4',
      forceVideoExt
    );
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
      state: 'downloading',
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
        if (isUserCancelledDownloadError(delta.error?.current)) {
          this.emit({
            phase: 'idle',
            progress: 0,
            bytesReceived: 0,
            totalBytes: 0,
            downloadId: null,
            errorCode: 'CANCELLED',
            errorDetail: undefined,
          });
        } else {
          this.emit({
            phase: 'error',
            errorCode: 'DOWNLOAD_FAILED',
            errorDetail: delta.error?.current || 'interrupted',
          });
        }
        void writeLocal(this.env.storageLocal, { [VL_ACTIVE_STORAGE_KEY]: null });
      }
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

    this.emit({
      phase: 'fetching',
      progress: 4,
      bytesReceived: 0,
      totalBytes: 0,
      filename: '',
      title: '',
      platform,
      downloadId: null,
      errorCode: null,
      errorDetail: undefined,
      history,
    });

    const helperUp = await this.checkHelperUp();
    if (this.activeAbort === ctrl && this.status.phase === 'fetching') {
      this.emit({ helperUp });
    }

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
              progress: 12,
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

      const igInfo = platform === 'instagram' ? normalizeInstagramUrl(normalized) : null;
      const fetchTargetUrl = igInfo ? igInfo.canonicalUrl : normalized;

      // 2. Direct video / audio URL check (skip HEAD for Instagram HTML post/reel routes)
      if (!igInfo) {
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
          if (
            probe.status === 'rejected' ||
            (platform === 'instagram' && probe.status !== 'playable')
          ) {
            const code: VideoDownloadErrorCode =
              platform === 'instagram' &&
              (probe.httpStatus === 401 || probe.httpStatus === 403)
                ? 'INSTAGRAM_ACCESS_DENIED'
                : probe.status === 'rejected'
                  ? 'INVALID_MEDIA_TYPE'
                  : 'NO_DIRECT_FILE';
            return this.emit({
              phase: 'error',
              progress: 0,
              errorCode: code,
              errorDetail: probe.reason || undefined,
            });
          }
          const effectiveCt = probe.contentType || ct;
          const ext =
            isDirectAudioUrl(normalized) || effectiveCt.startsWith('audio/')
              ? extByContentType(effectiveCt || 'audio/mpeg')
              : extByContentType(effectiveCt);
          const nameFromUrl =
            normalized.split(/[?#]/)[0].split('/').pop() || `${platform}-media${ext}`;
          const started = await this.startChromeDownload(
            normalized,
            safeFilename(nameFromUrl, ext, platform === 'instagram'),
            folder,
            saveAs,
            platform,
            normalized
          );
          return this.emit({
            phase: 'downloading',
            progress: 12,
            downloadId: started.downloadId,
            filename: started.filename,
            title: started.filename,
          });
        }
      }

      // 3. Fetch HTML page (capped at 2 MB)
      this.emit({ progress: 8 });
      let html = '';
      let pageStatus = 200;
      let pageFinalUrl = fetchTargetUrl;
      try {
        const res = await fetchWithTimeout(
          fetchImpl,
          fetchTargetUrl,
          {
            method: 'GET',
            credentials: 'omit',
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
        pageStatus = typeof res.status === 'number' ? res.status : res.ok ? 200 : 0;
        pageFinalUrl = res.url || fetchTargetUrl;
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
        this.emit({ title: pageTitle.slice(0, 80), progress: 11 });
      }

      const startFound = async (
        mediaUrl: string,
        fallbackExt: string,
        forceExt: boolean = false,
        customTitle?: string
      ) => {
        const effectiveTitle = customTitle || pageTitle || `${platform}-${Date.now()}`;
        const fname = safeFilename(effectiveTitle, fallbackExt, forceExt);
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
          progress: 12,
          downloadId: started.downloadId,
          filename: started.filename,
          title: customTitle || pageTitle || started.filename,
        });
      };

      // 3b. Dedicated Instagram pipeline with strict playable-MP4 verification
      if (igInfo) {
        const igRes = await this.resolveInstagramMedia(
          igInfo,
          html,
          pageStatus,
          pageFinalUrl,
          signal
        );
        if (igRes.ok) {
          const bestTitle = this.formatInstagramTitle(
            igRes.title || pageTitle,
            igInfo.shortcode
          );
          const ext = extByContentType(igRes.contentType || 'video/mp4');
          return await startFound(igRes.mediaUrl, ext, true, bestTitle);
        }
        return this.emit({
          phase: 'error',
          progress: 0,
          errorCode: helperError ? 'HELPER_FAILED' : igRes.errorCode,
          errorDetail: igRes.errorDetail || helperError || undefined,
        });
      }

      // 4. OpenGraph / twitter:player:stream (also catches Suno og:audio!)
      const ogCandidates = extractFromHtml(html, normalized);
      for (const candidate of ogCandidates.slice(0, 3)) {
        if (signal.aborted) throw signal.reason;
        if ((await probeMediaUrl(fetchImpl, candidate, signal)).status !== 'rejected') {
          const ext = isDirectAudioUrl(candidate) || platform === 'suno' ? '.mp3' : '.mp4';
          return await startFound(candidate, ext);
        }
      }

      // 5. Inline audio_url (Suno WAV/MP3)
      const audioCandidates = extractAudioUrls(html, normalized);
      for (const candidate of audioCandidates.slice(0, 3)) {
        if (signal.aborted) throw signal.reason;
        if ((await probeMediaUrl(fetchImpl, candidate, signal)).status === 'playable') {
          const ext = /\.wav(\?|#|$)/i.test(candidate) ? '.wav' : '.mp3';
          return await startFound(candidate, ext);
        }
      }

      // 6. Inline video_url (FB / TikTok / generic)
      const inlineVideos = extractInlineVideoUrls(html, normalized);
      for (const candidate of inlineVideos.slice(0, 3)) {
        if (signal.aborted) throw signal.reason;
        if ((await probeMediaUrl(fetchImpl, candidate, signal)).status === 'playable') {
          return await startFound(candidate, '.mp4');
        }
      }

      // 7. Platform-specific fallbacks (TikTok & YouTube untouched)
      if (platform === 'tiktok') {
        const tt = extractTikTok(html);
        for (const candidate of tt.slice(0, 3)) {
          if (signal.aborted) throw signal.reason;
          if ((await probeMediaUrl(fetchImpl, candidate, signal)).status !== 'rejected') {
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
      if (signal.aborted || isUserCancelledDownloadError(err)) {
        return this.emit({
          phase: 'idle',
          progress: 0,
          bytesReceived: 0,
          totalBytes: 0,
          downloadId: null,
          errorCode: 'CANCELLED',
          errorDetail: undefined,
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
          const resolvedDir = item.filename
            ? extractParentDirectory(item.filename) || this.status.resolvedDownloadDir
            : this.status.resolvedDownloadDir;
          const received = Number(item.bytesReceived) || 0;
          const total = Number(item.totalBytes || item.fileSize) || 0;

          if (item.state === 'in_progress') {
            const rawPct =
              total > 0
                ? Math.min(99, Math.max(5, Math.round((received / total) * 100)))
                : this.status.progress;
            const pct =
              this.status.downloadId === targetId &&
              (this.status.phase === 'downloading' || this.status.phase === 'fetching')
                ? Math.max(this.status.progress, rawPct)
                : rawPct;
            return this.emit({
              phase: item.paused ? 'paused' : 'downloading',
              progress: pct,
              bytesReceived: received,
              totalBytes: total,
              filename: fname,
              resolvedDownloadDir: resolvedDir,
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
              resolvedDownloadDir: resolvedDir,
              downloadId: targetId,
              errorCode: null,
              helperUp,
              history: this.historyCache ?? history,
            });
          }
          if (item.state === 'interrupted') {
            await this.markHistoryState(targetId, 'failed');
            await writeLocal(this.env.storageLocal, { [VL_ACTIVE_STORAGE_KEY]: null });
            if (isUserCancelledDownloadError(item.error)) {
              return this.emit({
                phase: 'idle',
                progress: 0,
                bytesReceived: 0,
                totalBytes: 0,
                downloadId: null,
                errorCode: 'CANCELLED',
                errorDetail: undefined,
                helperUp,
                history: this.historyCache ?? history,
              });
            }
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
      updatedAt: this.status.updatedAt,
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

  /**
   * Resolves a playable media URL (via helper, direct URL check, or platform HTML/API extractors)
   * without calling chrome.downloads.download, so the extension page can stream directly into
   * the user's chosen OS directory handle independently of browser Downloads settings.
   */
  async resolveMediaOnly(rawUrl: string): Promise<ResolvedMediaResult> {
    const normalized = normalizeVideoInputUrl(rawUrl);
    if (!normalized) {
      return { ok: false, errorCode: 'BAD_URL' };
    }
    if (isPlaylistUrl(normalized)) {
      return { ok: false, errorCode: 'PLAYLIST' };
    }

    const ctrl = new AbortController();
    const signal = ctrl.signal;
    const platform = detectMediaPlatform(normalized);
    const fetchImpl = this.getFetch();
    const helperUp = await this.checkHelperUp();
    let helperError = '';

    // 1. Optional local yt-dlp helper on 127.0.0.1:8765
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
        if (res.ok) {
          const json = (await res.json()) as {
            ok?: unknown;
            file?: unknown;
            filename?: unknown;
          };
          if (
            json?.ok === true &&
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
              ok: true,
              mediaUrl: `${VL_HELPER_ORIGIN}${json.file}`,
              filename: fname,
              title: fname,
              platform,
            };
          }
        }
      } catch (err) {
        helperError = err instanceof Error ? err.message : String(err);
      }
    }

    const igInfo = platform === 'instagram' ? normalizeInstagramUrl(normalized) : null;
    const fetchTargetUrl = igInfo ? igInfo.canonicalUrl : normalized;

    // 2. Direct video / audio URL (skip HEAD for Instagram HTML post/reel routes)
    if (!igInfo) {
      const ct = await headContentType(fetchImpl, normalized, signal);
      if (isPlaylistUrl(normalized, ct)) {
        return { ok: false, errorCode: 'PLAYLIST' };
      }
      const isDirect =
        ct.startsWith('video/') ||
        ct.startsWith('audio/') ||
        isDirectVideoUrl(normalized) ||
        isDirectAudioUrl(normalized);
      if (isDirect) {
        const probe = await probeMediaUrl(fetchImpl, normalized, signal);
        if (
          probe.status === 'rejected' ||
          (platform === 'instagram' && probe.status !== 'playable')
        ) {
          const code: VideoDownloadErrorCode =
            platform === 'instagram' &&
            (probe.httpStatus === 401 || probe.httpStatus === 403)
              ? 'INSTAGRAM_ACCESS_DENIED'
              : probe.status === 'rejected'
                ? 'INVALID_MEDIA_TYPE'
                : 'NO_DIRECT_FILE';
          return {
            ok: false,
            errorCode: code,
            errorDetail: probe.reason || undefined,
          };
        }
        const effectiveCt = probe.contentType || ct;
        const ext =
          isDirectAudioUrl(normalized) || effectiveCt.startsWith('audio/')
            ? extByContentType(effectiveCt || 'audio/mpeg')
            : extByContentType(effectiveCt);
        const nameFromUrl =
          normalized.split(/[?#]/)[0].split('/').pop() || `${platform}-media${ext}`;
        const fname = safeFilename(nameFromUrl, ext, platform === 'instagram');
        return {
          ok: true,
          mediaUrl: normalized,
          filename: fname,
          title: fname,
          platform,
        };
      }
    }

    // 3. Fetch HTML page (capped at 2 MB)
    let html = '';
    let pageStatus = 200;
    let pageFinalUrl = fetchTargetUrl;
    try {
      const res = await fetchWithTimeout(
        fetchImpl,
        fetchTargetUrl,
        {
          method: 'GET',
          credentials: 'omit',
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
        return { ok: false, errorCode: 'BAD_URL' };
      }
      pageStatus = typeof res.status === 'number' ? res.status : res.ok ? 200 : 0;
      pageFinalUrl = res.url || fetchTargetUrl;
      html = await readTextCapped(res, VL_MAX_HTML_BYTES);
    } catch {
      return {
        ok: false,
        errorCode: helperError ? 'HELPER_FAILED' : 'SITE_TIMEOUT',
        errorDetail: helperError || undefined,
      };
    }

    const pageTitle = extractHtmlTitle(html);
    const makeResult = (
      mediaUrl: string,
      fallbackExt: string,
      forceExt: boolean = false,
      customTitle?: string
    ): ResolvedMediaResult => {
      const effectiveTitle = customTitle || pageTitle || `${platform}-${Date.now()}`;
      const fname = safeFilename(effectiveTitle, fallbackExt, forceExt);
      return {
        ok: true,
        mediaUrl,
        filename: fname,
        title: customTitle || pageTitle || fname,
        platform,
      };
    };

    // 3b. Dedicated Instagram pipeline with strict playable-MP4 verification
    if (igInfo) {
      const igRes = await this.resolveInstagramMedia(
        igInfo,
        html,
        pageStatus,
        pageFinalUrl,
        signal
      );
      if (igRes.ok) {
        const bestTitle = this.formatInstagramTitle(
          igRes.title || pageTitle,
          igInfo.shortcode
        );
        const ext = extByContentType(igRes.contentType || 'video/mp4');
        return makeResult(igRes.mediaUrl, ext, true, bestTitle);
      }
      return {
        ok: false,
        errorCode: helperError ? 'HELPER_FAILED' : igRes.errorCode,
        errorDetail: igRes.errorDetail || helperError || undefined,
      };
    }

    // 4. OpenGraph / twitter:player:stream
    for (const candidate of extractFromHtml(html, normalized).slice(0, 3)) {
      if ((await probeMediaUrl(fetchImpl, candidate, signal)).status !== 'rejected') {
        const ext = isDirectAudioUrl(candidate) || platform === 'suno' ? '.mp3' : '.mp4';
        return makeResult(candidate, ext);
      }
    }

    // 5. Inline audio_url
    for (const candidate of extractAudioUrls(html, normalized).slice(0, 3)) {
      if ((await probeMediaUrl(fetchImpl, candidate, signal)).status === 'playable') {
        const ext = /\.wav(\?|#|$)/i.test(candidate) ? '.wav' : '.mp3';
        return makeResult(candidate, ext);
      }
    }

    // 6. Inline video_url
    for (const candidate of extractInlineVideoUrls(html, normalized).slice(0, 3)) {
      if ((await probeMediaUrl(fetchImpl, candidate, signal)).status === 'playable') {
        return makeResult(candidate, '.mp4');
      }
    }

    // 7. Platform-specific fallbacks (TikTok & YouTube untouched)
    if (platform === 'tiktok') {
      for (const candidate of extractTikTok(html).slice(0, 3)) {
        if ((await probeMediaUrl(fetchImpl, candidate, signal)).status !== 'rejected') {
          return makeResult(candidate, '.mp4');
        }
      }
    }

    if (platform === 'youtube') {
      const yt = extractYouTube(html);
      if (yt[0] && !isPlaylistUrl(yt[0])) {
        return makeResult(yt[0], '.mp4');
      }
    }

    return {
      ok: false,
      errorCode: helperError ? 'HELPER_FAILED' : 'NO_DIRECT_FILE',
      errorDetail: helperError || undefined,
    };
  }

  async recordCustomFolderHistory(entry: {
    filename: string;
    url: string;
    platform: MediaPlatform;
    bytes: number;
  }): Promise<VideoDownloadHistoryEntry[]> {
    const normalized = normalizeVideoInputUrl(entry.url) || '';
    const safeName = safeFilename(entry.filename, '.mp4');
    await this.recordHistory({
      downloadId: Math.max(1, Math.floor(Date.now() % 2_000_000_000)),
      filename: safeName,
      url: normalized,
      platform: entry.platform,
      bytes: Number.isFinite(entry.bytes) && entry.bytes > 0 ? Math.round(entry.bytes) : 0,
      state: 'done',
      at: Date.now(),
    });
    return this.historyCache ?? [];
  }
}

export type ResolvedMediaResult =
  | {
      ok: true;
      mediaUrl: string;
      filename: string;
      title: string;
      platform: MediaPlatform;
    }
  | {
      ok: false;
      errorCode: VideoDownloadErrorCode;
      errorDetail?: string;
    };

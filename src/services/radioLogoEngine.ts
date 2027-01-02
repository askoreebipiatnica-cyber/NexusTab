/**
 * Smart Radio Station Logo Engine for Nexus Radio.
 *
 * Multi-tier logo discovery, quality evaluation, priority queuing, deduplication,
 * IndexedDB binary caching (with LRU 100 MB budget & TTL), and ref-counted Object URL management.
 * Zero external dependencies, zero proxies, zero unsafe CORS bypasses, strict MV3 CSP compliant.
 */

import { isPublicHttpHostname } from '../utils/radioUrl';

export type RadioLogoSource =
  | 'radio-browser'
  | 'homepage-html'
  | 'homepage-icon'
  | 'homepage-og'
  | 'direct-img'
  | 'none';

export type RadioLogoStatus = 'ok' | 'low-res' | 'failed';

export type RadioLogoPriority = 'playing' | 'selected' | 'visible' | 'background';

export interface RadioLogoStationInput {
  stationuuid: string;
  name?: string;
  favicon?: string;
  homepage?: string;
}

export interface RadioLogoCacheRecord {
  stationuuid: string;
  originalFaviconUrl: string;
  usedUrl: string;
  blob: Blob | null;
  mimeType: string;
  width: number;
  height: number;
  byteSize: number;
  qualityScore: number;
  source: RadioLogoSource;
  status: RadioLogoStatus;
  fetchedAt: number;
  lastAccessedAt: number;
  expiresAt: number;
}

export interface RadioLogoCandidate {
  url: string;
  source: Exclude<RadioLogoSource, 'none' | 'direct-img'>;
  declaredSize: number; // max width/height hint from HTML sizes attribute
  priorityBoost: number;
}

export interface RadioLogoResolveResult {
  stationuuid: string;
  url: string; // Object URL (blob:) when cached in IDB, or verified remote URL when CORS-blocked
  isObjectUrl: boolean;
  source: RadioLogoSource;
  status: RadioLogoStatus;
  width: number;
  height: number;
  qualityScore: number;
  fromCache: boolean;
}

export const RADIO_LOGO_DB_NAME = 'nexus_radio_logos_db_v1';
export const RADIO_LOGO_STORE_NAME = 'logos';
export const RADIO_LOGO_DB_VERSION = 1;

export const RADIO_LOGO_CACHE_MAX_BYTES = 100 * 1024 * 1024; // 100 MB cap
export const RADIO_LOGO_OK_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
export const RADIO_LOGO_LOW_RES_TTL_MS = 3 * 24 * 60 * 60 * 1000; // 3 days (try upgrading sooner)
export const RADIO_LOGO_FAILED_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours retry window
export const RADIO_LOGO_MAX_CONCURRENT = 4;
export const RADIO_LOGO_FETCH_TIMEOUT_MS = 4500;
export const RADIO_LOGO_HTML_TIMEOUT_MS = 3500;
export const RADIO_LOGO_MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB max per logo
export const RADIO_LOGO_MAX_HTML_BYTES = 512 * 1024; // 512 KB max homepage HTML
export const RADIO_LOGO_MIN_HIGH_RES_PX = 48; // Below 48px triggers homepage upgrade search

const PRIORITY_WEIGHT: Record<RadioLogoPriority, number> = {
  playing: 1,
  selected: 2,
  visible: 3,
  background: 4,
};

const VALID_IMAGE_MIME_RE = /^image\/(png|jpeg|jpg|webp|gif|svg\+xml|x-icon|vnd\.microsoft\.icon|avif)/i;
const TRACKING_OR_BAD_URL_RE =
  /(pixel|spacer|blank|1x1|tracking|analytics|doubleclick|googlesyndication|gravatar\.com\/avatar\/?\?|data:image)/i;

// --- Pure URL & Quality Helpers (unit-testable in Node) ---

export function sanitizeLogoUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return '';
  if (TRACKING_OR_BAD_URL_RE.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    if (parsed.username || parsed.password) return '';
    if (!isPublicHttpHostname(parsed.hostname)) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function resolveRelativeLogoUrl(rawHref: string, baseUrl: string): string {
  const href = rawHref.trim();
  if (!href || /^data:/i.test(href) || /^javascript:/i.test(href)) return '';
  try {
    const resolved = new URL(href, baseUrl);
    if (resolved.protocol !== 'https:' && resolved.protocol !== 'http:') return '';
    if (resolved.username || resolved.password) return '';
    if (!isPublicHttpHostname(resolved.hostname)) return '';
    const str = resolved.toString();
    return TRACKING_OR_BAD_URL_RE.test(str) ? '' : str;
  } catch {
    return '';
  }
}

/**
 * Prefers HTTPS version first when on HTTPS page or for http: URLs.
 */
export function buildProtocolCandidates(url: string): string[] {
  const clean = sanitizeLogoUrl(url);
  if (!clean) return [];
  if (clean.startsWith('http://')) {
    const upgraded = 'https://' + clean.slice('http://'.length);
    return [upgraded, clean];
  }
  return [clean];
}

function parseMaxDeclaredSize(sizesAttr: string): number {
  if (!sizesAttr) return 0;
  if (/any/i.test(sizesAttr)) return 256;
  let best = 0;
  const matches = sizesAttr.matchAll(/(\d{2,4})x(\d{2,4})/gi);
  for (const m of matches) {
    const w = Number(m[1]);
    const h = Number(m[2]);
    if (Number.isFinite(w) && Number.isFinite(h)) {
      best = Math.max(best, Math.min(w, h));
    }
  }
  return best;
}

function decodeHtmlAttr(val: string): string {
  return val
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .trim();
}

function extractAttr(tag: string, name: string): string {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = tag.match(re);
  if (!m) return '';
  return decodeHtmlAttr(m[1] ?? m[2] ?? m[3] ?? '');
}

/**
 * Parses HTML from a station's official homepage to discover logo candidates
 * (`apple-touch-icon`, `apple-touch-icon-precomposed`, `icon`, `shortcut icon`, `og:image`).
 */
export function extractLogoCandidatesFromHtml(
  html: string,
  baseUrl: string,
  stationName?: string
): RadioLogoCandidate[] {
  if (!html || typeof html !== 'string') return [];
  const cleanBase = sanitizeLogoUrl(baseUrl);
  if (!cleanBase) return [];

  const candidates: RadioLogoCandidate[] = [];
  const seen = new Set<string>();
  const normalizedNameTokens = (stationName ?? '')
    .toLowerCase()
    .split(/[^a-z0-9\u0400-\u04ff]+/i)
    .filter((tok) => tok.length >= 3);

  const push = (
    rawUrl: string,
    source: Exclude<RadioLogoSource, 'none' | 'direct-img'>,
    declaredSize: number,
    priorityBoost: number
  ) => {
    const resolved = resolveRelativeLogoUrl(rawUrl, cleanBase);
    if (!resolved || seen.has(resolved)) return;
    seen.add(resolved);
    candidates.push({ url: resolved, source, declaredSize, priorityBoost });
  };

  // Scan <link ...> tags
  const linkMatches = html.matchAll(/<link\b[^>]*>/gi);
  for (const m of linkMatches) {
    const tag = m[0];
    const rel = extractAttr(tag, 'rel').toLowerCase();
    const href = extractAttr(tag, 'href');
    if (!rel || !href) continue;

    if (rel.includes('apple-touch-icon')) {
      const size = parseMaxDeclaredSize(extractAttr(tag, 'sizes')) || 180;
      push(href, 'homepage-html', size, 90);
    } else if (rel.split(/\s+/).includes('icon') || rel.includes('shortcut icon')) {
      const size = parseMaxDeclaredSize(extractAttr(tag, 'sizes'));
      const isSvg = /\.svg(\?|$)/i.test(href) || /svg/i.test(extractAttr(tag, 'type'));
      push(href, 'homepage-html', isSvg ? 256 : size, isSvg ? 85 : 65);
    }
  }

  // Scan <meta property="og:image"|"twitter:image" ...> tags (scored lower & sanitized)
  const metaMatches = html.matchAll(/<meta\b[^>]*>/gi);
  for (const m of metaMatches) {
    const tag = m[0];
    const prop = (extractAttr(tag, 'property') || extractAttr(tag, 'name')).toLowerCase();
    if (prop !== 'og:image' && prop !== 'og:image:secure_url' && prop !== 'twitter:image') {
      continue;
    }
    const content = extractAttr(tag, 'content');
    if (!content) continue;
    // Slight preference boost if the og:image URL echoes part of the station's name or "logo"
    const lowerContent = content.toLowerCase();
    const matchesLogoHint = /logo|icon|brand|avatar|badge|radio|station/.test(lowerContent);
    const matchesStation = normalizedNameTokens.some((tok) => lowerContent.includes(tok));
    const boost = matchesLogoHint || matchesStation ? 45 : 22;
    push(content, 'homepage-og', 0, boost);
  }

  return candidates.sort(
    (a, b) =>
      b.priorityBoost - a.priorityBoost || b.declaredSize - a.declaredSize
  );
}

/**
 * Generates well-known icon URLs for a station's official homepage origin.
 */
export function buildHomepageWellKnownCandidates(homepageUrl: string): RadioLogoCandidate[] {
  const clean = sanitizeLogoUrl(homepageUrl);
  if (!clean) return [];
  let origin = '';
  try {
    origin = new URL(clean).origin;
  } catch {
    return [];
  }
  const list: RadioLogoCandidate[] = [
    { url: `${origin}/apple-touch-icon.png`, source: 'homepage-icon', declaredSize: 180, priorityBoost: 78 },
    { url: `${origin}/apple-touch-icon-precomposed.png`, source: 'homepage-icon', declaredSize: 180, priorityBoost: 72 },
    { url: `${origin}/favicon.ico`, source: 'homepage-icon', declaredSize: 32, priorityBoost: 40 },
  ];
  return list;
}

/**
 * Evaluates decoded image dimensions and source trust to compute a quality score.
 * Rejects corrupted/0px/tiny-tracker images and extreme banner aspect ratios (> 4.5:1).
 */
export function evaluateLogoQuality(
  width: number,
  height: number,
  source: RadioLogoSource
): { valid: boolean; status: RadioLogoStatus; score: number; aspectRatio: number } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { valid: false, status: 'failed', score: 0, aspectRatio: 0 };
  }
  // Reject 1x1–12x12 tracking pixels or broken placeholders
  if (width < 13 || height < 13) {
    return { valid: false, status: 'failed', score: 0, aspectRatio: width / height };
  }

  const aspectRatio = width > height ? width / height : height / width;
  // Reject extreme strips/banners (especially common on og:image)
  const maxAspect = source === 'homepage-og' ? 3.2 : 4.5;
  if (aspectRatio > maxAspect) {
    return { valid: false, status: 'failed', score: 0, aspectRatio };
  }

  const maxDim = Math.max(width, height);
  const minDim = Math.min(width, height);

  let score = 0;
  // Resolution score
  if (minDim >= 128 && maxDim <= 1024) score += 60;
  else if (minDim >= 64) score += 50;
  else if (minDim >= RADIO_LOGO_MIN_HIGH_RES_PX) score += 38;
  else if (maxDim >= 32) score += 20;
  else score += 10;

  // Aspect ratio bonus (square or near-square preferred)
  if (aspectRatio <= 1.25) score += 25;
  else if (aspectRatio <= 1.8) score += 16;
  else if (aspectRatio <= 2.6) score += 8;
  else score += 2;

  // Source trust bonus
  if (source === 'radio-browser') score += 14;
  else if (source === 'homepage-html') score += 15;
  else if (source === 'homepage-icon') score += 10;
  else if (source === 'homepage-og') score += 4;
  else if (source === 'direct-img') score += 6;

  const isLowRes = maxDim < RADIO_LOGO_MIN_HIGH_RES_PX;
  return {
    valid: true,
    status: isLowRes ? 'low-res' : 'ok',
    score,
    aspectRatio,
  };
}

/**
 * Computes which records to evict to enforce the max total cache byte budget using LRU.
 */
export function selectLruEvictionIds(
  records: ReadonlyArray<{
    stationuuid: string;
    byteSize: number;
    lastAccessedAt: number;
    expiresAt: number;
  }>,
  maxBytes: number = RADIO_LOGO_CACHE_MAX_BYTES,
  now: number = Date.now()
): string[] {
  const toEvict: string[] = [];
  const alive: Array<{ stationuuid: string; byteSize: number; lastAccessedAt: number }> = [];
  let totalBytes = 0;

  for (const r of records) {
    if (r.expiresAt > 0 && r.expiresAt <= now) {
      toEvict.push(r.stationuuid);
      continue;
    }
    const size = Math.max(0, r.byteSize || 0);
    totalBytes += size;
    alive.push({ stationuuid: r.stationuuid, byteSize: size, lastAccessedAt: r.lastAccessedAt || 0 });
  }

  if (totalBytes <= maxBytes) {
    return toEvict;
  }

  alive.sort((a, b) => a.lastAccessedAt - b.lastAccessedAt);
  for (const item of alive) {
    if (totalBytes <= maxBytes) break;
    toEvict.push(item.stationuuid);
    totalBytes -= item.byteSize;
  }
  return toEvict;
}

export function isLogoCacheRecordFresh(
  record: RadioLogoCacheRecord | null | undefined,
  currentFaviconUrl: string,
  now: number = Date.now()
): boolean {
  if (!record) return false;
  if (record.expiresAt <= now) return false;
  const cleanCurrent = sanitizeLogoUrl(currentFaviconUrl);
  // Invalidate cache if Radio Browser API provides a different original favicon URL
  if (cleanCurrent && record.originalFaviconUrl && cleanCurrent !== record.originalFaviconUrl) {
    return false;
  }
  if (cleanCurrent && !record.originalFaviconUrl && record.status !== 'ok') {
    return false;
  }
  return true;
}

// --- IndexedDB Storage Adapter (with graceful in-memory fallback) ---

const memoryFallbackStore = new Map<string, RadioLogoCacheRecord>();
let dbPromise: Promise<IDBDatabase | null> | null = null;
let lastSweepAt = 0;

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined' && typeof indexedDB.open === 'function';
}

function openLogoDb(): Promise<IDBDatabase | null> {
  if (!hasIndexedDb()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(RADIO_LOGO_DB_NAME, RADIO_LOGO_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(RADIO_LOGO_STORE_NAME)) {
          const store = db.createObjectStore(RADIO_LOGO_STORE_NAME, {
            keyPath: 'stationuuid',
          });
          store.createIndex('lastAccessedAt', 'lastAccessedAt', { unique: false });
          store.createIndex('expiresAt', 'expiresAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export async function readLogoCacheRecord(
  stationuuid: string
): Promise<RadioLogoCacheRecord | null> {
  if (!stationuuid) return null;
  const db = await openLogoDb();
  if (!db) {
    return memoryFallbackStore.get(stationuuid) ?? null;
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(RADIO_LOGO_STORE_NAME, 'readonly');
      const req = tx.objectStore(RADIO_LOGO_STORE_NAME).get(stationuuid);
      req.onsuccess = () => resolve((req.result as RadioLogoCacheRecord) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writeLogoCacheRecord(
  record: RadioLogoCacheRecord
): Promise<void> {
  if (!record.stationuuid) return;
  const db = await openLogoDb();
  if (!db) {
    memoryFallbackStore.set(record.stationuuid, record);
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(RADIO_LOGO_STORE_NAME, 'readwrite');
      tx.objectStore(RADIO_LOGO_STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });

  // Periodic background sweep for expired & >100 MB LRU records
  const now = Date.now();
  if (now - lastSweepAt > 60_000) {
    lastSweepAt = now;
    void pruneLogoCache();
  }
}

export async function touchLogoCacheAccess(
  stationuuid: string
): Promise<void> {
  const existing = await readLogoCacheRecord(stationuuid);
  if (!existing) return;
  const now = Date.now();
  if (now - existing.lastAccessedAt < 5 * 60 * 1000) return;
  await writeLogoCacheRecord({ ...existing, lastAccessedAt: now });
}

export async function pruneLogoCache(
  maxBytes: number = RADIO_LOGO_CACHE_MAX_BYTES
): Promise<number> {
  const now = Date.now();
  const db = await openLogoDb();
  if (!db) {
    const ids = selectLruEvictionIds(Array.from(memoryFallbackStore.values()), maxBytes, now);
    for (const id of ids) memoryFallbackStore.delete(id);
    return ids.length;
  }

  return new Promise<number>((resolve) => {
    try {
      const tx = db.transaction(RADIO_LOGO_STORE_NAME, 'readwrite');
      const store = tx.objectStore(RADIO_LOGO_STORE_NAME);
      const metas: Array<{
        stationuuid: string;
        byteSize: number;
        lastAccessedAt: number;
        expiresAt: number;
      }> = [];
      const cursorReq = store.openCursor();
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (cursor) {
          const val = cursor.value as RadioLogoCacheRecord;
          metas.push({
            stationuuid: val.stationuuid,
            byteSize: val.byteSize,
            lastAccessedAt: val.lastAccessedAt,
            expiresAt: val.expiresAt,
          });
          cursor.continue();
          return;
        }
        const evictIds = selectLruEvictionIds(metas, maxBytes, now);
        for (const id of evictIds) {
          store.delete(id);
          // Only revoke unreferenced object URLs
          const entry = objectUrlPool.get(id);
          if (entry && entry.refCount <= 0) {
            revokeEntry(id);
          }
        }
        tx.oncomplete = () => resolve(evictIds.length);
      };
      cursorReq.onerror = () => resolve(0);
    } catch {
      resolve(0);
    }
  });
}

// --- Ref-Counted Object URL Pool (prevents memory leaks) ---

interface ObjectUrlPoolEntry {
  objectUrl: string;
  refCount: number;
  lastUsedAt: number;
}

const objectUrlPool = new Map<string, ObjectUrlPoolEntry>();

function revokeEntry(stationuuid: string): void {
  const entry = objectUrlPool.get(stationuuid);
  if (!entry) return;
  try {
    URL.revokeObjectURL(entry.objectUrl);
  } catch {
    // Ignore revoke failures
  }
  objectUrlPool.delete(stationuuid);
}

export function acquireLogoObjectUrl(stationuuid: string, blob: Blob): string {
  const existing = objectUrlPool.get(stationuuid);
  if (existing) {
    existing.refCount += 1;
    existing.lastUsedAt = Date.now();
    return existing.objectUrl;
  }
  const objectUrl = URL.createObjectURL(blob);
  objectUrlPool.set(stationuuid, {
    objectUrl,
    refCount: 1,
    lastUsedAt: Date.now(),
  });
  return objectUrl;
}

export function releaseLogoObjectUrl(stationuuid: string): void {
  const entry = objectUrlPool.get(stationuuid);
  if (!entry) return;
  entry.refCount = Math.max(0, entry.refCount - 1);
  entry.lastUsedAt = Date.now();
  // Keep recently released URLs warm briefly if total pool is small; revoke aggressively when large
  if (entry.refCount === 0 && objectUrlPool.size > 160) {
    revokeEntry(stationuuid);
  }
}

export function getActiveObjectUrlCount(): number {
  return objectUrlPool.size;
}

export function disposeUnusedLogoObjectUrls(): number {
  let disposed = 0;
  for (const [id, entry] of objectUrlPool.entries()) {
    if (entry.refCount <= 0) {
      revokeEntry(id);
      disposed += 1;
    }
  }
  return disposed;
}

// --- Browser Image Dimension Decoding & Safe Fetch ---

async function fetchWithTimeout(
  url: string,
  timeoutMs: number,
  signal: AbortSignal | undefined,
  accept: string
): Promise<Response> {
  const controller = new AbortController();
  const onOuterAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
    signal.addEventListener('abort', onOuterAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method: 'GET',
      headers: { Accept: accept },
      referrerPolicy: 'no-referrer',
      credentials: 'omit',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onOuterAbort);
  }
}

async function decodeImageDimensions(
  blob: Blob
): Promise<{ width: number; height: number } | null> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(blob);
      const dims = { width: bmp.width, height: bmp.height };
      bmp.close();
      return dims;
    } catch {
      // Fallback to HTMLImageElement (handles SVG & ICO reliably)
    }
  }
  if (typeof Image === 'undefined' || typeof URL === 'undefined') {
    return null;
  }
  const tempUrl = URL.createObjectURL(blob);
  try {
    return await new Promise<{ width: number; height: number } | null>((resolve) => {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      const timer = setTimeout(() => resolve(null), 3500);
      img.onload = () => {
        clearTimeout(timer);
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
      };
      img.onerror = () => {
        clearTimeout(timer);
        resolve(null);
      };
      img.src = tempUrl;
    });
  } finally {
    try {
      URL.revokeObjectURL(tempUrl);
    } catch {
      // Ignore
    }
  }
}

/**
 * Probes an image candidate via CORS-enabled fetch (to verify & persist binary Blob in IDB).
 * Returns `corsBlocked: true` when the server refuses CORS fetch so caller can safely try direct `<img>`.
 */
async function tryFetchLogoBlob(
  rawUrl: string,
  source: Exclude<RadioLogoSource, 'none' | 'direct-img'>,
  signal?: AbortSignal
): Promise<{
  ok: boolean;
  corsBlocked?: boolean;
  blob?: Blob;
  usedUrl?: string;
  mimeType?: string;
  width?: number;
  height?: number;
  score?: number;
  status?: RadioLogoStatus;
}> {
  const candidates = buildProtocolCandidates(rawUrl);
  let sawCorsError = false;

  for (const url of candidates) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    try {
      const res = await fetchWithTimeout(
        url,
        RADIO_LOGO_FETCH_TIMEOUT_MS,
        signal,
        'image/avif,image/webp,image/png,image/svg+xml,image/*;q=0.8,*/*;q=0.1'
      );
      if (!res.ok) continue;
      if (res.url && !sanitizeLogoUrl(res.url)) continue;

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType && !VALID_IMAGE_MIME_RE.test(contentType) && !contentType.includes('octet-stream')) {
        continue;
      }

      const contentLength = Number(res.headers.get('content-length') || 0);
      if (contentLength > RADIO_LOGO_MAX_IMAGE_BYTES) continue;

      const blob = await res.blob();
      if (!blob || blob.size === 0 || blob.size > RADIO_LOGO_MAX_IMAGE_BYTES) {
        continue;
      }

      const effectiveMime = blob.type || contentType.split(';')[0] || 'image/png';
      if (!VALID_IMAGE_MIME_RE.test(effectiveMime) && !/\.ico(\?|$)/i.test(url)) {
        continue;
      }

      if (/svg/i.test(effectiveMime) || /\.svg(\?|$)/i.test(url)) {
        const svgText = await blob.text();
        if (/<\s*(script|foreignobject|iframe|object|embed)\b|javascript:|\bon[a-z]+\s*=/i.test(svgText)) {
          continue;
        }
      }

      const dims = await decodeImageDimensions(blob);
      if (!dims) continue;

      const quality = evaluateLogoQuality(dims.width, dims.height, source);
      if (!quality.valid) continue;

      return {
        ok: true,
        blob,
        usedUrl: res.url || url,
        mimeType: effectiveMime,
        width: dims.width,
        height: dims.height,
        score: quality.score,
        status: quality.status,
      };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        if (signal?.aborted) throw err;
        continue;
      }
      // Network/CORS TypeError in browser fetch
      sawCorsError = true;
    }
  }
  return { ok: false, corsBlocked: sawCorsError };
}

/**
 * Fetches and parses official station homepage HTML for logo candidates (only if CORS allows).
 */
async function discoverHomepageHtmlCandidates(
  homepageUrl: string,
  stationName: string | undefined,
  signal?: AbortSignal
): Promise<RadioLogoCandidate[]> {
  const candidates = buildProtocolCandidates(homepageUrl);
  for (const url of candidates) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    try {
      const res = await fetchWithTimeout(
        url,
        RADIO_LOGO_HTML_TIMEOUT_MS,
        signal,
        'text/html,application/xhtml+xml;q=0.9'
      );
      if (!res.ok) continue;
      if (res.url && !sanitizeLogoUrl(res.url)) continue;
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('text/html') && !contentType.includes('xhtml')) {
        continue;
      }
      const contentLength = Number(res.headers.get('content-length') || 0);
      if (contentLength > RADIO_LOGO_MAX_HTML_BYTES) {
        continue;
      }
      const rawText = await res.text();
      if (rawText.length > RADIO_LOGO_MAX_HTML_BYTES) {
        continue;
      }
      const text = rawText.slice(0, 120_000);
      const found = extractLogoCandidatesFromHtml(text, res.url || url, stationName);
      if (found.length > 0) return found;
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError' && signal?.aborted) {
        throw err;
      }
      // Homepage CORS or unreachable — move gracefully to well-known paths
    }
  }
  return [];
}

/**
 * Verifies an image candidate via native `HTMLImageElement` (for CORS-restricted image hosts
 * where binary `fetch()` is forbidden but regular `<img>` loads cleanly).
 */
function probeDirectImageElement(
  rawUrl: string,
  source: RadioLogoSource,
  signal?: AbortSignal
): Promise<{ ok: boolean; url: string; width: number; height: number; score: number; status: RadioLogoStatus } | null> {
  if (typeof Image === 'undefined') return Promise.resolve(null);
  const candidates = buildProtocolCandidates(rawUrl);

  return new Promise((resolve) => {
    let idx = 0;
    const tryNext = () => {
      if (signal?.aborted || idx >= candidates.length) {
        resolve(null);
        return;
      }
      const url = candidates[idx++];
      const img = new Image();
      img.referrerPolicy = 'no-referrer';

      const cleanup = () => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', onAbort);
        img.onload = null;
        img.onerror = null;
      };
      const onAbort = () => {
        cleanup();
        img.src = '';
        resolve(null);
      };
      const timer = setTimeout(() => {
        cleanup();
        img.src = '';
        tryNext();
      }, RADIO_LOGO_FETCH_TIMEOUT_MS);

      signal?.addEventListener('abort', onAbort, { once: true });
      img.onload = () => {
        cleanup();
        const quality = evaluateLogoQuality(img.naturalWidth, img.naturalHeight, source);
        if (!quality.valid) {
          tryNext();
          return;
        }
        resolve({
          ok: true,
          url,
          width: img.naturalWidth,
          height: img.naturalHeight,
          score: quality.score,
          status: quality.status,
        });
      };
      img.onerror = () => {
        cleanup();
        tryNext();
      };
      img.src = url;
    };
    tryNext();
  });
}

// --- Priority Queue, Deduplication & Country-Switch Cancellation ---

interface LogoQueueJob {
  station: RadioLogoStationInput;
  priority: RadioLogoPriority;
  strictOfflineMode: boolean;
  controller: AbortController;
  promise: Promise<RadioLogoResolveResult>;
  resolve: (res: RadioLogoResolveResult) => void;
  started: boolean;
}

const inFlightJobs = new Map<string, LogoQueueJob>();
const pendingQueue: LogoQueueJob[] = [];
let activeWorkers = 0;

function makeFallbackResult(stationuuid: string, fromCache: boolean): RadioLogoResolveResult {
  return {
    stationuuid,
    url: '',
    isObjectUrl: false,
    source: 'none',
    status: 'failed',
    width: 0,
    height: 0,
    qualityScore: 0,
    fromCache,
  };
}

function makeResultFromRecord(record: RadioLogoCacheRecord): RadioLogoResolveResult {
  if (record.status === 'failed') {
    return makeFallbackResult(record.stationuuid, true);
  }
  if (record.blob && record.blob.size > 0) {
    const objectUrl = acquireLogoObjectUrl(record.stationuuid, record.blob);
    return {
      stationuuid: record.stationuuid,
      url: objectUrl,
      isObjectUrl: true,
      source: record.source,
      status: record.status,
      width: record.width,
      height: record.height,
      qualityScore: record.qualityScore,
      fromCache: true,
    };
  }
  if (record.usedUrl) {
    return {
      stationuuid: record.stationuuid,
      url: record.usedUrl,
      isObjectUrl: false,
      source: record.source,
      status: record.status,
      width: record.width,
      height: record.height,
      qualityScore: record.qualityScore,
      fromCache: true,
    };
  }
  return makeFallbackResult(record.stationuuid, true);
}

async function runLogoDiscoveryPipeline(
  station: RadioLogoStationInput,
  strictOfflineMode: boolean,
  signal: AbortSignal
): Promise<RadioLogoResolveResult> {
  const id = station.stationuuid;
  const origFavicon = sanitizeLogoUrl(station.favicon);
  const homepage = sanitizeLogoUrl(station.homepage);

  // Step 0: Check IndexedDB cache first
  const cached = await readLogoCacheRecord(id);
  if (isLogoCacheRecordFresh(cached, origFavicon)) {
    void touchLogoCacheAccess(id);
    return makeResultFromRecord(cached!);
  }

  // Respect strict offline mode — return stale valid cache if present, else fallback
  if (strictOfflineMode) {
    if (cached && cached.status !== 'failed' && (cached.blob || cached.usedUrl)) {
      return makeResultFromRecord(cached);
    }
    return makeFallbackResult(id, false);
  }

  const now = Date.now();
  let bestBlobCandidate: {
    blob: Blob;
    usedUrl: string;
    mimeType: string;
    width: number;
    height: number;
    score: number;
    status: RadioLogoStatus;
    source: RadioLogoSource;
  } | null = null;
  let bestDirectCandidate: {
    url: string;
    width: number;
    height: number;
    score: number;
    status: RadioLogoStatus;
    source: RadioLogoSource;
  } | null = null;

  const updateBestBlob = (
    res: Awaited<ReturnType<typeof tryFetchLogoBlob>>,
    source: RadioLogoSource
  ) => {
    if (!res.ok || !res.blob || !res.usedUrl) return;
    if (!bestBlobCandidate || (res.score ?? 0) > bestBlobCandidate.score) {
      bestBlobCandidate = {
        blob: res.blob,
        usedUrl: res.usedUrl,
        mimeType: res.mimeType || 'image/png',
        width: res.width || 0,
        height: res.height || 0,
        score: res.score || 0,
        status: res.status || 'ok',
        source,
      };
    }
  };

  // TIER 1: Radio Browser API favicon
  if (origFavicon) {
    const rbRes = await tryFetchLogoBlob(origFavicon, 'radio-browser', signal);
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
    if (rbRes.ok) {
      updateBestBlob(rbRes, 'radio-browser');
    } else if (rbRes.corsBlocked) {
      // Server allows normal <img> rendering even if CORS blocks binary fetch
      const direct = await probeDirectImageElement(origFavicon, 'radio-browser', signal);
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      if (direct) {
        bestDirectCandidate = {
          url: direct.url,
          width: direct.width,
          height: direct.height,
          score: direct.score,
          status: direct.status,
          source: 'direct-img',
        };
      }
    }
  }

  // Decide whether to probe Tier 2 / Tier 3 (always if nothing found OR if current logo is tiny/low-res)
  const currentBestScore = bestBlobCandidate
    ? (bestBlobCandidate as { score: number }).score
    : bestDirectCandidate
      ? (bestDirectCandidate as { score: number }).score
      : 0;
  const currentBestStatus: RadioLogoStatus | 'none' = bestBlobCandidate
    ? (bestBlobCandidate as { status: RadioLogoStatus }).status
    : bestDirectCandidate
      ? (bestDirectCandidate as { status: RadioLogoStatus }).status
      : 'none';

  const shouldSearchHomepage =
    Boolean(homepage) &&
    (currentBestStatus === 'none' || currentBestStatus === 'low-res' || currentBestScore < 55);

  if (shouldSearchHomepage) {
    // TIER 2A: Parse official homepage HTML for link/meta icons
    const htmlCandidates = await discoverHomepageHtmlCandidates(
      homepage,
      station.name,
      signal
    );
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');

    // TIER 2B + TIER 3: Combine HTML-discovered + well-known homepage icons
    const wellKnown = buildHomepageWellKnownCandidates(homepage);
    const seenUrls = new Set<string>();
    const combined: RadioLogoCandidate[] = [];
    for (const c of [...htmlCandidates, ...wellKnown]) {
      if (c.url === origFavicon || seenUrls.has(c.url)) continue;
      seenUrls.add(c.url);
      combined.push(c);
    }

    // Check up to 5 highest-scoring candidates to stay fast and polite to external sites
    for (const cand of combined.slice(0, 5)) {
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      const res = await tryFetchLogoBlob(cand.url, cand.source, signal);
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      if (res.ok) {
        updateBestBlob(res, cand.source);
        // Stop early once we have a crisp high-res square-ish logo
        if (bestBlobCandidate && (bestBlobCandidate as { status: RadioLogoStatus; score: number }).status === 'ok' && (bestBlobCandidate as { score: number }).score >= 78) {
          break;
        }
      } else if (res.corsBlocked && !bestBlobCandidate && !bestDirectCandidate) {
        const direct = await probeDirectImageElement(cand.url, cand.source, signal);
        if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
        if (direct) {
          bestDirectCandidate = {
            url: direct.url,
            width: direct.width,
            height: direct.height,
            score: direct.score,
            status: direct.status,
            source: 'direct-img',
          };
          if (direct.status === 'ok') break;
        }
      }
    }
  }

  // Persist winner (or failure marker) into IndexedDB
  if (bestBlobCandidate) {
    const winner = bestBlobCandidate as {
      blob: Blob;
      usedUrl: string;
      mimeType: string;
      width: number;
      height: number;
      score: number;
      status: RadioLogoStatus;
      source: RadioLogoSource;
    };
    const ttl = winner.status === 'low-res' ? RADIO_LOGO_LOW_RES_TTL_MS : RADIO_LOGO_OK_TTL_MS;
    const record: RadioLogoCacheRecord = {
      stationuuid: id,
      originalFaviconUrl: origFavicon,
      usedUrl: winner.usedUrl,
      blob: winner.blob,
      mimeType: winner.mimeType,
      width: winner.width,
      height: winner.height,
      byteSize: winner.blob.size,
      qualityScore: winner.score,
      source: winner.source,
      status: winner.status,
      fetchedAt: now,
      lastAccessedAt: now,
      expiresAt: now + ttl,
    };
    await writeLogoCacheRecord(record);
    return makeResultFromRecord(record);
  }

  if (bestDirectCandidate) {
    const winner = bestDirectCandidate as {
      url: string;
      width: number;
      height: number;
      score: number;
      status: RadioLogoStatus;
      source: RadioLogoSource;
    };
    const ttl = winner.status === 'low-res' ? RADIO_LOGO_LOW_RES_TTL_MS : RADIO_LOGO_OK_TTL_MS;
    const record: RadioLogoCacheRecord = {
      stationuuid: id,
      originalFaviconUrl: origFavicon,
      usedUrl: winner.url,
      blob: null,
      mimeType: '',
      width: winner.width,
      height: winner.height,
      byteSize: 0,
      qualityScore: winner.score,
      source: winner.source,
      status: winner.status,
      fetchedAt: now,
      lastAccessedAt: now,
      expiresAt: now + ttl,
    };
    await writeLogoCacheRecord(record);
    return makeResultFromRecord(record);
  }

  // TIER 4: Failed — persist temporary failure marker so we retry after 24h instead of looping
  const failedRecord: RadioLogoCacheRecord = {
    stationuuid: id,
    originalFaviconUrl: origFavicon,
    usedUrl: '',
    blob: null,
    mimeType: '',
    width: 0,
    height: 0,
    byteSize: 0,
    qualityScore: 0,
    source: 'none',
    status: 'failed',
    fetchedAt: now,
    lastAccessedAt: now,
    expiresAt: now + RADIO_LOGO_FAILED_TTL_MS,
  };
  await writeLogoCacheRecord(failedRecord);
  return makeFallbackResult(id, false);
}

function pumpQueue(): void {
  while (activeWorkers < RADIO_LOGO_MAX_CONCURRENT && pendingQueue.length > 0) {
    pendingQueue.sort(
      (a, b) => PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]
    );
    const job = pendingQueue.shift();
    if (!job) break;
    if (job.controller.signal.aborted) {
      inFlightJobs.delete(job.station.stationuuid);
      job.resolve(makeFallbackResult(job.station.stationuuid, false));
      continue;
    }

    job.started = true;
    activeWorkers += 1;

    void runLogoDiscoveryPipeline(
      job.station,
      job.strictOfflineMode,
      job.controller.signal
    )
      .then((res) => job.resolve(res))
      .catch(() => job.resolve(makeFallbackResult(job.station.stationuuid, false)))
      .finally(() => {
        activeWorkers = Math.max(0, activeWorkers - 1);
        inFlightJobs.delete(job.station.stationuuid);
        pumpQueue();
      });
  }
}

/**
 * Requests a resolved logo for a station with deduplication & priority scheduling.
 * Never throws; returns a branded fallback result on failure or abort.
 */
export function resolveStationLogo(
  station: RadioLogoStationInput,
  options: {
    priority?: RadioLogoPriority;
    strictOfflineMode?: boolean;
  } = {}
): Promise<RadioLogoResolveResult> {
  const id = (station.stationuuid || '').trim();
  if (!id) {
    return Promise.resolve(makeFallbackResult('', false));
  }
  const priority: RadioLogoPriority = options.priority ?? 'visible';
  const strictOfflineMode = Boolean(options.strictOfflineMode);

  const existing = inFlightJobs.get(id);
  if (existing) {
    // Promote priority if a higher-priority caller (e.g. main player) requests the same station
    if (PRIORITY_WEIGHT[priority] < PRIORITY_WEIGHT[existing.priority]) {
      existing.priority = priority;
    }
    return existing.promise;
  }

  let resolveFn!: (res: RadioLogoResolveResult) => void;
  const promise = new Promise<RadioLogoResolveResult>((resolve) => {
    resolveFn = resolve;
  });

  const job: LogoQueueJob = {
    station: { ...station, stationuuid: id },
    priority,
    strictOfflineMode,
    controller: new AbortController(),
    promise,
    resolve: resolveFn,
    started: false,
  };
  inFlightJobs.set(id, job);
  pendingQueue.push(job);
  pumpQueue();
  return promise;
}

/**
 * Cancels pending/in-flight `visible` and `background` logo jobs when switching countries.
 * Strictly preserves `playing` and `selected` station logo requests.
 */
export function cancelLowPriorityLogoRequests(
  preserveStationIds: ReadonlyArray<string> = []
): void {
  const preserved = new Set(preserveStationIds.filter(Boolean));
  for (let i = pendingQueue.length - 1; i >= 0; i--) {
    const job = pendingQueue[i];
    if (
      (job.priority === 'visible' || job.priority === 'background') &&
      !preserved.has(job.station.stationuuid)
    ) {
      job.controller.abort();
      pendingQueue.splice(i, 1);
      inFlightJobs.delete(job.station.stationuuid);
      job.resolve(makeFallbackResult(job.station.stationuuid, false));
    }
  }
  for (const [id, job] of inFlightJobs.entries()) {
    if (
      job.started &&
      (job.priority === 'visible' || job.priority === 'background') &&
      !preserved.has(id)
    ) {
      job.controller.abort();
    }
  }
}

/**
 * Records a direct-image load failure if an `<img>` fails to render a previously cached URL
 * (ensures broken remote URLs are retried via discovery on next open instead of staying broken).
 */
export async function markLogoUrlRenderFailed(
  stationuuid: string,
  failedUrl: string
): Promise<void> {
  if (!stationuuid) return;
  const existing = await readLogoCacheRecord(stationuuid);
  if (!existing) return;
  if (existing.blob && existing.blob.size > 0) {
    // Only revoke if this exact blob failed to decode
    revokeEntry(stationuuid);
  }
  if (!failedUrl || existing.usedUrl === failedUrl || existing.blob) {
    await writeLogoCacheRecord({
      ...existing,
      blob: null,
      usedUrl: '',
      byteSize: 0,
      source: 'none',
      status: 'failed',
      expiresAt: Date.now() + RADIO_LOGO_FAILED_TTL_MS,
    });
  }
}

/**
 * Clears in-memory fallback store and object URL pool (primarily for deterministic unit tests).
 */
export function resetLogoEngineMemoryForTests(): void {
  for (const job of pendingQueue) {
    job.controller.abort();
    job.resolve(makeFallbackResult(job.station.stationuuid, false));
  }
  pendingQueue.length = 0;
  inFlightJobs.clear();
  activeWorkers = 0;
  memoryFallbackStore.clear();
  for (const id of Array.from(objectUrlPool.keys())) {
    revokeEntry(id);
  }
}

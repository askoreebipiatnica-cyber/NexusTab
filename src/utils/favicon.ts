import {
  extractDomain,
  getDeterministicGradient,
  getDomainInitials,
  sanitizeHttpUrl,
} from '../state/domain';
import { isSafeRasterDataUrl } from '../platform/imageUtils';
import { isChromeExtensionEnv, safeJsonParse } from '../platform/storage';
import { IconBackdropMode } from '../state/types';
import {
  FAVICON_CACHE_TTL_MS,
  isFaviconCacheEntryFresh,
  sanitizeCachedFaviconUrl,
} from './cacheTtl';

const FAVICON_CACHE_STORAGE_KEY = 'nexus_favicon_cache_v3';
const FAVICON_FALLBACK_CACHE_STORAGE_KEY = 'nexus_favicon_fallback_v2';
export const FAVICON_FALLBACK_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_CACHED_FAVICONS = 300;
const FORBIDDEN_HOST_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

interface CachedFaviconEntry {
  url: string;
  cachedAt: number;
}

export interface CachedFallbackFaviconEntry {
  url: string;
  kind: FaviconCascadeSource['kind'];
  w: number;
  h: number;
  cachedAt: number;
}

const VALID_FALLBACK_KINDS: ReadonlySet<FaviconCascadeSource['kind']> = new Set([
  'google',
  'apple-touch-icon',
  'ddg',
  'chrome-ext',
  'origin-ico',
  'cached',
]);

const memoryFaviconCache = new Map<string, CachedFaviconEntry>();
const memoryFallbackFaviconCache = new Map<string, CachedFallbackFaviconEntry>();
const sessionLoadedImageUrls = new Set<string>();
let isCacheHydrated = false;
let isFallbackCacheHydrated = false;

/**
 * Curated brand names for popular Russian and international domains
 * so auto-suggested titles use authentic brand capitalization.
 */
const KNOWN_DOMAIN_TITLES: Readonly<Record<string, string>> = {
  'ozon.ru': 'Ozon',
  'wildberries.ru': 'Wildberries',
  'youtube.com': 'YouTube',
  'youtu.be': 'YouTube',
  'github.com': 'GitHub',
  'google.com': 'Google',
  'google.ru': 'Google',
  'mail.google.com': 'Gmail',
  'calendar.google.com': 'Google Calendar',
  'drive.google.com': 'Google Drive',
  'docs.google.com': 'Google Docs',
  'chatgpt.com': 'ChatGPT',
  'openai.com': 'OpenAI',
  'ya.ru': 'Яндекс',
  'yandex.ru': 'Яндекс',
  'dzen.ru': 'Дзен',
  'market.yandex.ru': 'Яндекс Маркет',
  'music.yandex.ru': 'Яндекс Музыка',
  'kinopoisk.ru': 'Кинопоиск',
  'vk.com': 'ВКонтакте',
  'vkvideo.ru': 'VK Видео',
  'ok.ru': 'Одноклассники',
  'habr.com': 'Хабр',
  'avito.ru': 'Авито',
  'gosuslugi.ru': 'Госуслуги',
  'tbank.ru': 'Т-Банк',
  'tinkoff.ru': 'Т-Банк',
  'sberbank.ru': 'Сбер',
  'online.sberbank.ru': 'СберБанк Онлайн',
  'alfabank.ru': 'Альфа-Банк',
  'vtb.ru': 'ВТБ',
  'rutube.ru': 'Rutube',
  'dns-shop.ru': 'DNS',
  'citilink.ru': 'Ситилинк',
  'mvideo.ru': 'М.Видео',
  'lamoda.ru': 'Lamoda',
  'aliexpress.ru': 'AliExpress',
  'aliexpress.com': 'AliExpress',
  '2gis.ru': '2ГИС',
  'hh.ru': 'HeadHunter',
  'vc.ru': 'VC.ru',
  'dtf.ru': 'DTF',
  'pikabu.ru': 'Пикабу',
  'rbc.ru': 'РБК',
  'kommersant.ru': 'Коммерсантъ',
  'lenta.ru': 'Lenta.ru',
  'stepik.org': 'Stepik',
  'telegram.org': 'Telegram',
  'web.telegram.org': 'Telegram Web',
  't.me': 'Telegram',
  'wikipedia.org': 'Википедия',
  'ru.wikipedia.org': 'Википедия',
  'en.wikipedia.org': 'Wikipedia',
  'reddit.com': 'Reddit',
  'twitch.tv': 'Twitch',
  'spotify.com': 'Spotify',
  'open.spotify.com': 'Spotify',
  'figma.com': 'Figma',
  'notion.so': 'Notion',
  'apple.com': 'Apple',
  'vercel.com': 'Vercel',
  'linear.app': 'Linear',
  'slack.com': 'Slack',
  'claude.ai': 'Claude',
  'perplexity.ai': 'Perplexity',
  'huggingface.co': 'Hugging Face',
  'midjourney.com': 'Midjourney',
  'developer.mozilla.org': 'MDN Web Docs',
  'react.dev': 'React',
  'tailwindcss.com': 'Tailwind CSS',
  'x.com': 'X',
  'twitter.com': 'X (Twitter)',
  'instagram.com': 'Instagram',
  'linkedin.com': 'LinkedIn',
  'netflix.com': 'Netflix',
  'steam.com': 'Steam',
  'store.steampowered.com': 'Steam',
};

const MULTI_PART_TLDS: ReadonlyArray<string> = [
  '.co.uk',
  '.org.uk',
  '.com.ru',
  '.org.ru',
  '.net.ru',
  '.pp.ru',
  '.com.ua',
  '.com.by',
  '.com.kz',
  '.com.tr',
  '.co.jp',
  '.com.au',
  '.com.br',
];

const IGNORED_SUBDOMAIN_PREFIXES: ReadonlySet<string> = new Set([
  'www',
  'm',
  'mobile',
  'web',
  'app',
  'my',
  'online',
  'ru',
  'en',
  'open',
  'store',
  'shop',
]);

function hydrateFaviconCacheIfNeeded(): void {
  if (isCacheHydrated) return;
  isCacheHydrated = true;
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    try {
      window.localStorage.removeItem('nexus_favicon_cache_v1');
      window.localStorage.removeItem('nexus_favicon_cache_v2');
    } catch {
      // Ignore cleanup errors
    }
    const raw = window.localStorage.getItem(FAVICON_CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed: unknown = safeJsonParse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return;
    }
    const now = Date.now();
    let needsPersist = false;
    for (const [host, entry] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof host !== 'string' || host.length === 0 || FORBIDDEN_HOST_KEYS.has(host)) {
        continue;
      }
      if (typeof entry === 'string') {
        const cleanUrl = sanitizeCachedFaviconUrl(entry);
        if (cleanUrl) {
          memoryFaviconCache.set(host, { url: cleanUrl, cachedAt: now });
          needsPersist = true;
        }
        continue;
      }
      if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        const record = entry as { url?: unknown; cachedAt?: unknown };
        const cleanUrl = sanitizeCachedFaviconUrl(record.url);
        const cachedAt =
          typeof record.cachedAt === 'number' && Number.isFinite(record.cachedAt)
            ? record.cachedAt
            : 0;
        if (cleanUrl && isFaviconCacheEntryFresh(cachedAt, now, FAVICON_CACHE_TTL_MS)) {
          memoryFaviconCache.set(host, { url: cleanUrl, cachedAt });
        } else {
          needsPersist = true;
        }
      }
    }
    if (needsPersist) {
      persistFaviconCache();
    }
  } catch {
    // Ignore storage read errors
  }
}

function persistFaviconCache(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const now = Date.now();
    const entries = Array.from(memoryFaviconCache.entries())
      .filter(
        ([host, entry]) =>
          !FORBIDDEN_HOST_KEYS.has(host) &&
          isFaviconCacheEntryFresh(entry.cachedAt, now, FAVICON_CACHE_TTL_MS)
      )
      .slice(-MAX_CACHED_FAVICONS);
    const obj: Record<string, CachedFaviconEntry> = {};
    for (const [host, entry] of entries) {
      obj[host] = entry;
    }
    window.localStorage.setItem(FAVICON_CACHE_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Retrieve cached working favicon URL for a hostname if previously verified
 * and still within the 7-day TTL window.
 */
export function getCachedFaviconUrl(hostname: string): string | null {
  if (!hostname) return null;
  const cleanHost = hostname.toLowerCase();
  if (FORBIDDEN_HOST_KEYS.has(cleanHost)) return null;
  hydrateFaviconCacheIfNeeded();
  const entry = memoryFaviconCache.get(cleanHost);
  if (!entry) return null;
  if (!isFaviconCacheEntryFresh(entry.cachedAt, Date.now(), FAVICON_CACHE_TTL_MS)) {
    memoryFaviconCache.delete(cleanHost);
    persistFaviconCache();
    return null;
  }
  return entry.url;
}

/**
 * Save a verified working favicon URL for a hostname so subsequent tab opens
 * display the icon immediately without probing failed steps.
 */
export function setCachedFaviconUrl(hostname: string, workingUrl: string): void {
  const cleanHost = hostname.trim().toLowerCase();
  if (!cleanHost || FORBIDDEN_HOST_KEYS.has(cleanHost) || !workingUrl) return;
  const safeUrl = sanitizeCachedFaviconUrl(workingUrl);
  if (!safeUrl) {
    return;
  }
  // Reject legacy low-res Google S2 sz=128 or broken Yandex v2 URLs from being pinned in cache
  if (
    safeUrl.includes('www.google.com/s2/favicons') &&
    safeUrl.includes('sz=128')
  ) {
    return;
  }
  if (safeUrl.includes('favicon.yandex.net/favicon/v2/')) {
    return;
  }
  hydrateFaviconCacheIfNeeded();
  const now = Date.now();
  const existing = memoryFaviconCache.get(cleanHost);
  if (
    existing &&
    existing.url === safeUrl &&
    isFaviconCacheEntryFresh(existing.cachedAt, now, FAVICON_CACHE_TTL_MS)
  ) {
    return;
  }
  if (memoryFaviconCache.has(cleanHost)) {
    memoryFaviconCache.delete(cleanHost);
  }
  memoryFaviconCache.set(cleanHost, { url: safeUrl, cachedAt: now });
  if (memoryFaviconCache.size > MAX_CACHED_FAVICONS) {
    const firstKey = memoryFaviconCache.keys().next().value;
    if (firstKey) {
      memoryFaviconCache.delete(firstKey);
    }
  }
  persistFaviconCache();
}

/**
 * Evict a stale or low-resolution cached favicon URL so future loads probe fresh HD sources.
 */
export function evictCachedFaviconUrl(hostname: string, badUrl?: string): void {
  const cleanHost = hostname.trim().toLowerCase();
  if (!cleanHost || FORBIDDEN_HOST_KEYS.has(cleanHost)) return;
  hydrateFaviconCacheIfNeeded();
  const current = memoryFaviconCache.get(cleanHost);
  if (!current) return;
  if (badUrl && current.url !== badUrl) return;
  memoryFaviconCache.delete(cleanHost);
  persistFaviconCache();
}

/**
 * Only persist genuinely high-resolution icons from reliable HD sources so a
 * temporary low-res fallback (chrome-ext _favicon, ddg .ico, origin .ico) can
 * never permanently turn a crisp site icon into a pixelated blob.
 */
export function shouldCacheResolvedFavicon(params: {
  url: string;
  kind?: FaviconCascadeSource['kind'];
  naturalWidth: number;
  naturalHeight: number;
}): boolean {
  const { url, kind, naturalWidth, naturalHeight } = params;
  if (!url || naturalWidth < 128 || naturalHeight < 128) {
    return false;
  }
  if (
    kind === 'custom' ||
    kind === 'chrome-ext' ||
    kind === 'ddg' ||
    kind === 'origin-ico' ||
    kind === 'yandex'
  ) {
    return false;
  }
  if (
    url.includes('chrome-extension://') ||
    url.includes('icons.duckduckgo.com/') ||
    url.includes('favicon.yandex.net/favicon/v2/')
  ) {
    return false;
  }
  if (url.includes('www.google.com/s2/favicons') && url.includes('sz=128')) {
    return false;
  }
  return true;
}

function hydrateFallbackFaviconCacheIfNeeded(): void {
  if (isFallbackCacheHydrated) return;
  isFallbackCacheHydrated = true;
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    try {
      window.localStorage.removeItem('nexus_favicon_fallback_v1');
    } catch {
      // Ignore cleanup errors
    }
    const raw = window.localStorage.getItem(FAVICON_FALLBACK_CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed: unknown = safeJsonParse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return;
    }
    const now = Date.now();
    let needsPersist = false;
    for (const [host, entry] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof host !== 'string' || host.length === 0 || FORBIDDEN_HOST_KEYS.has(host)) {
        continue;
      }
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        needsPersist = true;
        continue;
      }
      const record = entry as {
        url?: unknown;
        kind?: unknown;
        w?: unknown;
        h?: unknown;
        cachedAt?: unknown;
      };
      const cleanUrl = sanitizeCachedFaviconUrl(record.url);
      const kind =
        typeof record.kind === 'string' &&
        VALID_FALLBACK_KINDS.has(record.kind as FaviconCascadeSource['kind'])
          ? (record.kind as FaviconCascadeSource['kind'])
          : null;
      const w =
        typeof record.w === 'number' && Number.isFinite(record.w) && record.w > 1
          ? Math.round(record.w)
          : 0;
      const h =
        typeof record.h === 'number' && Number.isFinite(record.h) && record.h > 1
          ? Math.round(record.h)
          : 0;
      const cachedAt =
        typeof record.cachedAt === 'number' && Number.isFinite(record.cachedAt)
          ? record.cachedAt
          : 0;
      if (
        cleanUrl &&
        kind &&
        w > 1 &&
        h > 1 &&
        isFaviconCacheEntryFresh(cachedAt, now, FAVICON_FALLBACK_CACHE_TTL_MS)
      ) {
        memoryFallbackFaviconCache.set(host, {
          url: cleanUrl,
          kind,
          w,
          h,
          cachedAt,
        });
      } else {
        needsPersist = true;
      }
    }
    if (needsPersist) {
      persistFallbackFaviconCache();
    }
  } catch {
    // Ignore storage read errors
  }
}

function persistFallbackFaviconCache(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const now = Date.now();
    const entries = Array.from(memoryFallbackFaviconCache.entries())
      .filter(
        ([host, entry]) =>
          !FORBIDDEN_HOST_KEYS.has(host) &&
          isFaviconCacheEntryFresh(entry.cachedAt, now, FAVICON_FALLBACK_CACHE_TTL_MS)
      )
      .slice(-MAX_CACHED_FAVICONS);
    const obj: Record<string, CachedFallbackFaviconEntry> = {};
    for (const [host, entry] of entries) {
      obj[host] = entry;
    }
    window.localStorage.setItem(FAVICON_FALLBACK_CACHE_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Retrieve a previously resolved low-res / non-HD working favicon URL (24h TTL)
 * so sites without >=128px icons paint immediately on new tabs & refreshes
 * without blocking on multiple failed origin probes.
 */
export function getCachedFallbackFavicon(
  hostname: string,
  now: number = Date.now()
): CachedFallbackFaviconEntry | null {
  if (!hostname) return null;
  const cleanHost = hostname.trim().toLowerCase();
  if (!cleanHost || FORBIDDEN_HOST_KEYS.has(cleanHost)) return null;
  hydrateFallbackFaviconCacheIfNeeded();
  const entry = memoryFallbackFaviconCache.get(cleanHost);
  if (!entry) return null;
  if (!isFaviconCacheEntryFresh(entry.cachedAt, now, FAVICON_FALLBACK_CACHE_TTL_MS)) {
    memoryFallbackFaviconCache.delete(cleanHost);
    persistFallbackFaviconCache();
    return null;
  }
  return entry;
}

/**
 * Save a verified working fallback favicon (<128px or from ddg/chrome-ext/origin-ico)
 * into a separate 24h TTL cache so HD cache rules remain strictly preserved.
 */
export function setCachedFallbackFavicon(
  hostname: string,
  params: {
    url: string;
    kind: FaviconCascadeSource['kind'];
    w: number;
    h: number;
  },
  now: number = Date.now()
): void {
  const cleanHost = hostname.trim().toLowerCase();
  if (!cleanHost || FORBIDDEN_HOST_KEYS.has(cleanHost)) return;
  if (!VALID_FALLBACK_KINDS.has(params.kind)) return;
  const safeUrl = sanitizeCachedFaviconUrl(params.url);
  if (!safeUrl) return;
  if (
    !Number.isFinite(params.w) ||
    !Number.isFinite(params.h) ||
    params.w <= 1 ||
    params.h <= 1
  ) {
    return;
  }
  hydrateFallbackFaviconCacheIfNeeded();
  const roundedW = Math.round(params.w);
  const roundedH = Math.round(params.h);
  const existing = memoryFallbackFaviconCache.get(cleanHost);
  if (
    existing &&
    existing.url === safeUrl &&
    existing.w === roundedW &&
    existing.h === roundedH &&
    isFaviconCacheEntryFresh(existing.cachedAt, now, FAVICON_FALLBACK_CACHE_TTL_MS)
  ) {
    return;
  }
  if (memoryFallbackFaviconCache.has(cleanHost)) {
    memoryFallbackFaviconCache.delete(cleanHost);
  }
  memoryFallbackFaviconCache.set(cleanHost, {
    url: safeUrl,
    kind: params.kind,
    w: roundedW,
    h: roundedH,
    cachedAt: now,
  });
  if (memoryFallbackFaviconCache.size > MAX_CACHED_FAVICONS) {
    const firstKey = memoryFallbackFaviconCache.keys().next().value;
    if (firstKey) {
      memoryFallbackFaviconCache.delete(firstKey);
    }
  }
  persistFallbackFaviconCache();
}

/**
 * Evict a stale or broken fallback favicon entry.
 */
export function evictCachedFallbackFavicon(hostname: string, badUrl?: string): void {
  const cleanHost = hostname.trim().toLowerCase();
  if (!cleanHost || FORBIDDEN_HOST_KEYS.has(cleanHost)) return;
  hydrateFallbackFaviconCacheIfNeeded();
  const current = memoryFallbackFaviconCache.get(cleanHost);
  if (!current) return;
  if (badUrl && current.url !== badUrl) return;
  memoryFallbackFaviconCache.delete(cleanHost);
  persistFallbackFaviconCache();
}

/**
 * Per-provider bounded image probe timeouts so unreachable/firewalled origins
 * (e.g. Cloudflare-challenged `/apple-touch-icon.png` or `/favicon.ico`) never
 * stall a bookmark tile indefinitely on the monogram loading placeholder.
 */
export function getFaviconSourceTimeoutMs(
  kind?: FaviconCascadeSource['kind']
): number {
  switch (kind) {
    case 'chrome-ext':
      return 1200;
    case 'apple-touch-icon':
    case 'origin-ico':
      return 2500;
    case 'cached':
      return 3000;
    case 'ddg':
      return 3000;
    case 'google':
      return 4500;
    case 'custom':
      return 4500;
    default:
      return 3000;
  }
}

/**
 * Google S2 returns a generic 16x16 grey globe with HTTP 200 when it lacks a
 * real favicon for a domain. Detecting it prevents stopping early on the globe
 * when DuckDuckGo, Chrome `_favicon`, or the origin hosts the real site icon.
 */
export function isLikelyGoogleGenericGlobe(
  url: string,
  naturalWidth: number,
  naturalHeight: number
): boolean {
  if (!url || !url.includes('www.google.com/s2/favicons')) return false;
  return naturalWidth <= 16 && naturalHeight <= 16;
}

/**
 * DuckDuckGo's IP3 icon service responds to missing domains with HTTP 404 and
 * a valid 48x48 PNG generic grey arrow body — which Chromium decodes via `onLoad`.
 * Filtering this exact 48x48 placeholder prevents dead/unindexed domains from
 * displaying a grey arrow instead of a real icon or clean monogram.
 */
export function isLikelyDdgGenericPlaceholder(
  url: string,
  naturalWidth: number,
  naturalHeight: number
): boolean {
  if (!url || !url.includes('icons.duckduckgo.com/ip3/')) return false;
  return naturalWidth === 48 && naturalHeight === 48;
}

/**
 * Chromium MV3 `/_favicon/?size=128` frequently returns a small stored tab icon
 * (16x16 / 32x32 / 48x48) upscaled inside the browser to 128x128. Treating
 * `chrome-ext` as provisional ensures crisp HD PNG sources (`google?sz=256`,
 * `apple-touch-icon.png`) always upgrade it in the background.
 */
export function isProvisionalLocalFavicon(
  kind?: FaviconCascadeSource['kind']
): boolean {
  return kind === 'chrome-ext';
}

export function shouldUpgradeFaviconSource(params: {
  kind?: FaviconCascadeSource['kind'];
  naturalWidth: number;
  naturalHeight: number;
  hdMinDimension?: number;
}): boolean {
  const { kind, naturalWidth, naturalHeight, hdMinDimension = 96 } = params;
  if (kind === 'custom') return false;
  if (isProvisionalLocalFavicon(kind)) return true;
  return naturalWidth < hdMinDimension || naturalHeight < hdMinDimension;
}

export interface LowResFaviconCandidate {
  url: string;
  kind: FaviconCascadeSource['kind'];
  area: number;
  isTiny: boolean;
  naturalWidth: number;
  naturalHeight: number;
}

/**
 * Choose the superior low-resolution fallback icon candidate:
 * 1. Any real site icon strictly beats Google S2's generic 16x16 grey globe.
 * 2. Among comparable candidates, higher native pixel area wins.
 */
export function selectBetterLowResCandidate(
  current: LowResFaviconCandidate | null,
  candidate: LowResFaviconCandidate
): LowResFaviconCandidate {
  if (!current) return candidate;
  const currentIsGlobe = isLikelyGoogleGenericGlobe(
    current.url,
    current.naturalWidth,
    current.naturalHeight
  );
  const candidateIsGlobe = isLikelyGoogleGenericGlobe(
    candidate.url,
    candidate.naturalWidth,
    candidate.naturalHeight
  );
  if (currentIsGlobe && !candidateIsGlobe) {
    return candidate;
  }
  if (!currentIsGlobe && candidateIsGlobe) {
    return current;
  }
  return candidate.area > current.area ? candidate : current;
}

/**
 * Clamp rendered CSS pixel size for low/mid-resolution raster favicons so they
 * remain crisp and dignified instead of being stretched into blurry pixels.
 * Returns null when the source image has crisp HD resolution (>= 96px).
 */
export function computeOptimalIconRenderSize(params: {
  naturalWidth: number;
  naturalHeight: number;
  containerPx: number;
}): { maxWidth: number; maxHeight: number } | null {
  const { naturalWidth, naturalHeight, containerPx } = params;
  if (
    !Number.isFinite(naturalWidth) ||
    !Number.isFinite(naturalHeight) ||
    naturalWidth <= 0 ||
    naturalHeight <= 0
  ) {
    return null;
  }
  const minDim = Math.min(naturalWidth, naturalHeight);
  if (minDim >= 96) {
    return null;
  }
  if (minDim >= 64) {
    const cap = Math.min(Math.round(containerPx * 0.78), minDim);
    return { maxWidth: cap, maxHeight: cap };
  }
  // Small classic favicons (16..48px): never upscale past ~1.25x native (clamped 20..44px)
  const cap = Math.max(20, Math.min(44, Math.round(minDim * 1.25)));
  return { maxWidth: cap, maxHeight: cap };
}

/**
 * Safely strip a uniform solid white/off-white square padding background into a
 * crisp transparent PNG data URL using a 4-corner flood fill on CORS-clean images.
 * Returns null if the image is CORS-tainted, non-white, or already transparent.
 */
export function stripUniformWhiteBackgroundToPng(
  img: HTMLImageElement
): string | null {
  if (typeof document === 'undefined') return null;
  const nw = img?.naturalWidth ?? 0;
  const nh = img?.naturalHeight ?? 0;
  if (nw < 32 || nh < 32) return null;

  try {
    const maxDim = 256;
    const scale = Math.min(1, maxDim / Math.max(nw, nh));
    const w = Math.max(1, Math.round(nw * scale));
    const h = Math.max(1, Math.round(nh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);

    const imageData = ctx.getImageData(0, 0, w, h);
    const data = imageData.data;

    const isNearWhite = (idx: number): boolean => {
      const a = data[idx + 3];
      if (a < 235) return false;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      return r >= 242 && g >= 242 && b >= 242 && maxC - minC <= 12;
    };

    const corners: Array<[number, number]> = [
      [1, 1],
      [w - 2, 1],
      [1, h - 2],
      [w - 2, h - 2],
    ];
    for (const [cx, cy] of corners) {
      if (!isNearWhite((cy * w + cx) * 4)) {
        return null;
      }
    }

    // BFS flood fill from all 4 outer edges through uniform near-white background pixels
    const total = w * h;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const trySeed = (x: number, y: number) => {
      const p = y * w + x;
      if (visited[p]) return;
      if (isNearWhite(p * 4)) {
        visited[p] = 1;
        queue[tail++] = p;
      }
    };

    for (let x = 0; x < w; x += 1) {
      trySeed(x, 0);
      trySeed(x, h - 1);
    }
    for (let y = 0; y < h; y += 1) {
      trySeed(0, y);
      trySeed(w - 1, y);
    }

    while (head < tail) {
      const p = queue[head++];
      const x = p % w;
      const y = (p - x) / w;
      data[p * 4 + 3] = 0;

      if (x > 0) trySeed(x - 1, y);
      if (x + 1 < w) trySeed(x + 1, y);
      if (y > 0) trySeed(x, y - 1);
      if (y + 1 < h) trySeed(x, y + 1);
    }

    // Guard against blank icons or erasing solid icons
    let opaqueRemaining = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] >= 128) opaqueRemaining += 1;
    }
    const fgRatio = opaqueRemaining / total;
    if (fgRatio < 0.06 || fgRatio > 0.88) {
      return null;
    }

    // Gentle 1px edge anti-aliasing for bright fringe pixels bordering transparent bg
    for (let y = 1; y < h - 1; y += 1) {
      for (let x = 1; x < w - 1; x += 1) {
        const p = y * w + x;
        if (visited[p]) continue;
        const idx = p * 4;
        const a = data[idx + 3];
        if (a < 180) continue;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const brightness = (r + g + b) / 3;
        if (brightness < 228) continue;
        const hasBgNeighbor =
          visited[p - 1] || visited[p + 1] || visited[p - w] || visited[p + w];
        if (hasBgNeighbor) {
          const factor = Math.max(0.18, (255 - brightness) / 32);
          data[idx + 3] = Math.round(a * factor);
        }
      }
    }

    ctx.putImageData(imageData, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

export function markFaviconImageLoadedInSession(src: string): void {
  if (src) {
    sessionLoadedImageUrls.add(src);
  }
}

export function isFaviconImageLoadedInSession(src: string): boolean {
  return Boolean(src && sessionLoadedImageUrls.has(src));
}

/**
 * Check whether a hostname is a plausible web host (has a valid TLD dot, is `localhost`, or is an IPv4 address).
 * Prevents premature network requests while the user is halfway through typing a domain name (e.g. "ozon" before ".ru").
 */
export function isPlausibleWebHostname(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase();
  if (!clean) return false;
  if (clean === 'localhost') return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(clean)) return true;
  if (!clean.includes('.') || clean.startsWith('.') || clean.endsWith('.')) {
    return false;
  }
  const parts = clean.split('.');
  if (parts.some((p) => p.length === 0)) return false;
  const tld = parts[parts.length - 1];
  return tld.length >= 2;
}

/**
 * Normalize a raw user URL or bare domain (e.g. `ozon.ru`, `wildberries.ru`, `https://youtube.com/watch?v=1`)
 * into a safe HTTP/HTTPS URL string, returning `null` if incomplete or unsafe.
 */
export function normalizeBookmarkUrlInput(raw: string): string | null {
  const safe = sanitizeHttpUrl(raw);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    if (!isPlausibleWebHostname(parsed.hostname)) {
      return null;
    }
    return safe;
  } catch {
    return null;
  }
}

/**
 * Extract clean lowercase hostname without leading `www.`.
 */
export function extractCleanHostname(rawUrl: string): string {
  const normalized = normalizeBookmarkUrlInput(rawUrl);
  if (!normalized) return '';
  try {
    const parsed = new URL(normalized);
    return parsed.hostname.toLowerCase().replace(/^www\./i, '');
  } catch {
    return '';
  }
}

/**
 * Suggest a clean, human-readable bookmark title from a domain or URL
 * (e.g. `ozon.ru` -> `Ozon`, `wildberries.ru` -> `Wildberries`, `youtube.com` -> `YouTube`).
 */
export function suggestTitleFromUrl(rawUrl: string): string {
  const host = extractCleanHostname(rawUrl);
  if (!host) return '';

  if (KNOWN_DOMAIN_TITLES[host]) {
    return KNOWN_DOMAIN_TITLES[host];
  }

  let base = host;
  for (const multiTld of MULTI_PART_TLDS) {
    if (base.endsWith(multiTld) && base.length > multiTld.length) {
      base = base.slice(0, -multiTld.length);
      break;
    }
  }

  if (base === host) {
    const lastDot = base.lastIndexOf('.');
    if (lastDot > 0) {
      base = base.slice(0, lastDot);
    }
  }

  const segments = base.split('.').filter(Boolean);
  let coreLabel = segments[segments.length - 1] || base;
  if (segments.length >= 2 && IGNORED_SUBDOMAIN_PREFIXES.has(segments[0])) {
    coreLabel = segments[segments.length - 1];
  } else if (segments.length >= 2) {
    coreLabel = segments[segments.length - 1];
  }

  // Known brand check on second-level domain + TLD
  const rootDomainCandidate = host.split('.').slice(-2).join('.');
  if (KNOWN_DOMAIN_TITLES[rootDomainCandidate]) {
    return KNOWN_DOMAIN_TITLES[rootDomainCandidate];
  }

  const words = coreLabel
    .split(/[-_]+/)
    .map((w) => w.trim())
    .filter(Boolean);

  if (words.length === 0) return host;

  return words
    .map((word) => {
      if (word.length <= 3 && /^(vk|vc|hh|rbc|dns|dtf|tv)$/i.test(word)) {
        return word.toUpperCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

export interface FaviconCascadeSource {
  url: string;
  kind:
    | 'custom'
    | 'cached'
    | 'google'
    | 'apple-touch-icon'
    | 'ddg'
    | 'chrome-ext'
    | 'origin-ico'
    | 'yandex';
}

export function isPrivateOrLocalHostname(hostname: string): boolean {
  const clean = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!clean) return true;
  if (
    clean === 'localhost' ||
    clean.endsWith('.localhost') ||
    clean.endsWith('.local') ||
    clean.endsWith('.internal') ||
    clean.endsWith('.lan') ||
    clean === '::1'
  ) {
    return true;
  }
  if (!clean.includes('.')) {
    return true;
  }
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(clean);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Build the strict, deduplicated fallback cascade of favicon sources for `<SiteFavicon />`:
 * 1. Custom uploaded raster icon (if provided and valid).
 * 2. In Chrome MV3 Extension runtime: local browser `_favicon` cache first (zero external network leak for visited sites).
 * 3. Cached verified HD URL for this hostname (if previously resolved).
 * 4. For public non-local hostnames only:
 *    - Google S2 Favicon API (`sz=256`).
 *    - Direct origin `https://{hostname}/apple-touch-icon.png`.
 *    - DuckDuckGo IP3 icon service.
 *    - Direct origin `https://{hostname}/favicon.ico`.
 */
export function buildFaviconCascade(params: {
  url: string;
  customIcon?: string;
  isExtensionRuntime?: boolean;
  offlineMode?: boolean;
}): FaviconCascadeSource[] {
  const {
    url,
    customIcon,
    isExtensionRuntime = isChromeExtensionEnv(),
    offlineMode = false,
  } = params;

  const sources: FaviconCascadeSource[] = [];
  const seenUrls = new Set<string>();

  const pushSource = (
    candidateUrl: string,
    kind: FaviconCascadeSource['kind']
  ) => {
    if (!candidateUrl || seenUrls.has(candidateUrl)) return;
    seenUrls.add(candidateUrl);
    sources.push({ url: candidateUrl, kind });
  };

  // 1. User-uploaded custom icon (safe local raster data URL only)
  if (customIcon && isSafeRasterDataUrl(customIcon)) {
    pushSource(customIcon, 'custom');
  }

  // Strict Offline Mode: block ALL external/extension favicon requests
  if (offlineMode) {
    return sources;
  }

  const normalizedUrl = normalizeBookmarkUrlInput(url);
  if (!normalizedUrl) {
    return sources;
  }

  const hostname = extractCleanHostname(normalizedUrl);
  if (!hostname) {
    return sources;
  }

  const privateOrLocal = isPrivateOrLocalHostname(hostname);

  // 2. Previously verified HD network PNG favicon URL (strictly for public non-local hostnames).
  // Served before local `_favicon/` so repeat visits paint razor-sharp HD PNGs with zero blur flash.
  if (!privateOrLocal) {
    const cachedUrl = getCachedFaviconUrl(hostname);
    if (cachedUrl) {
      pushSource(cachedUrl, 'cached');
    }
  }

  // 3. Local Chrome MV3 `_favicon` API: first source on cold loads for instant zero-network paint
  // (and the ONLY source for private/LAN/localhost hostnames). Always upgraded in background to HD PNG for public hosts.
  const g = globalThis as unknown as {
    chrome?: {
      runtime?: {
        getURL?: (path: string) => string;
      };
    };
  };
  if (isExtensionRuntime && typeof g.chrome?.runtime?.getURL === 'function') {
    try {
      const extFavicon = new URL(g.chrome.runtime.getURL('/_favicon/'));
      extFavicon.searchParams.set('pageUrl', normalizedUrl);
      extFavicon.searchParams.set('size', '128');
      pushSource(extFavicon.toString(), 'chrome-ext');
    } catch {
      // Ignore invalid runtime URL
    }
  }

  // Never send localhost, LAN IPs, or intranet domains to third-party Google/DDG services
  if (privateOrLocal) {
    return sources;
  }

  // 4. Primary high-res network fallback: Google S2 Favicon API at sz=256
  pushSource(
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=256`,
    'google'
  );

  // 5. Reserve #1: Direct origin Apple Touch Icon (180x180 when hosted)
  pushSource(`https://${hostname}/apple-touch-icon.png`, 'apple-touch-icon');

  // 6. Reserve #2: DuckDuckGo Favicon API
  pushSource(
    `https://icons.duckduckgo.com/ip3/${encodeURIComponent(hostname)}.ico`,
    'ddg'
  );

  // 7. Reserve #3: Direct origin /favicon.ico
  pushSource(`https://${hostname}/favicon.ico`, 'origin-ico');

  return sources;
}

/**
 * Compute offline monogram fallback data (deterministic gradient + 1-2 uppercase initials).
 */
export function getMonogramFallback(title: string, url: string): {
  initials: string;
  background: string;
  primaryColor: string;
} {
  const safeOrRaw = sanitizeHttpUrl(url) ?? (url.trim() || 'https://example.com');
  const domain = extractDomain(safeOrRaw);
  const gradient = getDeterministicGradient(domain);
  const initials = getDomainInitials(title, safeOrRaw);
  return {
    initials,
    background: gradient.background,
    primaryColor: gradient.primaryColor,
  };
}

export type FaviconContentKind = 'full-bleed' | 'small-transparent';
export type FaviconPresentationState =
  | 'full-bleed'
  | 'small-transparent'
  | 'monogram'
  | 'loading';

export interface FaviconPixelStats {
  opaqueCornerCount: number;
  opaqueRatio: number;
}

/**
 * Safely inspect pixel alpha channel on CORS-clean / data-URL images via a 24x24 offscreen canvas.
 * Returns `null` if the browser canvas is tainted by cross-origin headers or unsupported.
 */
export function analyzeImagePixelStats(
  img: HTMLImageElement
): FaviconPixelStats | null {
  if (typeof document === 'undefined') return null;
  if (!img || img.naturalWidth <= 0 || img.naturalHeight <= 0) return null;

  try {
    const sampleSize = 24;
    const canvas = document.createElement('canvas');
    canvas.width = sampleSize;
    canvas.height = sampleSize;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.clearRect(0, 0, sampleSize, sampleSize);
    ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
    const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data;

    let opaquePixels = 0;
    const totalPixels = sampleSize * sampleSize;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] >= 128) {
        opaquePixels += 1;
      }
    }

    const cornerCoords: Array<[number, number]> = [
      [2, 2],
      [sampleSize - 3, 2],
      [2, sampleSize - 3],
      [sampleSize - 3, sampleSize - 3],
    ];
    let opaqueCornerCount = 0;
    for (const [cx, cy] of cornerCoords) {
      const alpha = data[(cy * sampleSize + cx) * 4 + 3];
      if (alpha >= 200) {
        opaqueCornerCount += 1;
      }
    }

    return {
      opaqueCornerCount,
      opaqueRatio: opaquePixels / totalPixels,
    };
  } catch {
    return null;
  }
}

/**
 * Determine whether a loaded site icon is a full-bleed squircle logo (`full-bleed`)
 * or a small/transparent contour favicon (`small-transparent`) that benefits from
 * a delicate theme-tinted glass container in `borderless` mode.
 */
export function classifyFaviconDisplay(input: {
  naturalWidth: number;
  naturalHeight: number;
  isCustom: boolean;
  sourceKind?: FaviconCascadeSource['kind'];
  pixelStats?: FaviconPixelStats | null;
}): FaviconContentKind {
  const { naturalWidth, naturalHeight, isCustom, sourceKind, pixelStats } = input;

  if (naturalWidth <= 0 || naturalHeight <= 0) {
    return 'small-transparent';
  }

  if (isCustom) {
    if (
      pixelStats &&
      pixelStats.opaqueCornerCount === 0 &&
      pixelStats.opaqueRatio < 0.45
    ) {
      return 'small-transparent';
    }
    return 'full-bleed';
  }

  // Classic small 16x16 / 32x32 / 48x48 favicons should never be stretched edge-to-edge
  if (naturalWidth < 64 || naturalHeight < 64) {
    return 'small-transparent';
  }

  if (
    pixelStats &&
    pixelStats.opaqueCornerCount <= 1 &&
    pixelStats.opaqueRatio < 0.55
  ) {
    return 'small-transparent';
  }

  return 'full-bleed';
}

/**
 * Resolve final container backing (`useGlassContainer`) and inner image sizing (`fillMode`)
 * from user preference (`borderless` | `glass`) and detected icon state.
 */
export function resolveSiteIconPresentation(params: {
  backdropMode: IconBackdropMode;
  state: FaviconPresentationState;
  embeddedInTile?: boolean;
}): {
  useGlassContainer: boolean;
  fillMode: 'cover' | 'contain' | 'monogram';
} {
  const { backdropMode, state, embeddedInTile = false } = params;

  if (embeddedInTile) {
    return {
      useGlassContainer: false,
      fillMode:
        state === 'monogram' || state === 'loading'
          ? 'monogram'
          : state === 'full-bleed'
            ? 'cover'
            : 'contain',
    };
  }

  if (backdropMode === 'glass') {
    return {
      useGlassContainer: true,
      fillMode:
        state === 'monogram' || state === 'loading' ? 'monogram' : 'contain',
    };
  }

  // 'borderless' default: full-bleed icons sit directly over the wallpaper without any box;
  // small/transparent favicons and letter monograms automatically receive delicate theme glass.
  if (state === 'full-bleed') {
    return {
      useGlassContainer: false,
      fillMode: 'cover',
    };
  }

  return {
    useGlassContainer: true,
    fillMode: state === 'small-transparent' ? 'contain' : 'monogram',
  };
}


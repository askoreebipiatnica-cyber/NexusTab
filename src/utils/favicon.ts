import {
  extractDomain,
  getDeterministicGradient,
  getDomainInitials,
  sanitizeHttpUrl,
} from '../state/domain';
import { isSafeRasterDataUrl } from '../platform/imageUtils';
import { isChromeExtensionEnv, safeJsonParse } from '../platform/storage';
import { IconBackdropMode } from '../state/types';

const FAVICON_CACHE_STORAGE_KEY = 'nexus_favicon_cache_v2';
const MAX_CACHED_FAVICONS = 300;
const FORBIDDEN_HOST_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

const memoryFaviconCache = new Map<string, string>();
const sessionLoadedImageUrls = new Set<string>();
let isCacheHydrated = false;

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
    } catch {
      // Ignore cleanup errors
    }
    const raw = window.localStorage.getItem(FAVICON_CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed: unknown = safeJsonParse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return;
    }
    for (const [host, url] of Object.entries(parsed as Record<string, unknown>)) {
      if (
        typeof host === 'string' &&
        host.length > 0 &&
        !FORBIDDEN_HOST_KEYS.has(host) &&
        typeof url === 'string' &&
        (url.startsWith('https://') ||
          url.startsWith('http://') ||
          url.startsWith('chrome-extension://'))
      ) {
        memoryFaviconCache.set(host, url);
      }
    }
  } catch {
    // Ignore storage read errors
  }
}

function persistFaviconCache(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const entries = Array.from(memoryFaviconCache.entries()).slice(
      -MAX_CACHED_FAVICONS
    );
    const obj: Record<string, string> = {};
    for (const [host, url] of entries) {
      if (!FORBIDDEN_HOST_KEYS.has(host)) {
        obj[host] = url;
      }
    }
    window.localStorage.setItem(FAVICON_CACHE_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Retrieve cached working favicon URL for a hostname if previously verified.
 */
export function getCachedFaviconUrl(hostname: string): string | null {
  if (!hostname) return null;
  const cleanHost = hostname.toLowerCase();
  if (FORBIDDEN_HOST_KEYS.has(cleanHost)) return null;
  hydrateFaviconCacheIfNeeded();
  return memoryFaviconCache.get(cleanHost) ?? null;
}

/**
 * Save a verified working favicon URL for a hostname so subsequent tab opens
 * display the icon immediately without probing failed steps.
 */
export function setCachedFaviconUrl(hostname: string, workingUrl: string): void {
  const cleanHost = hostname.trim().toLowerCase();
  if (!cleanHost || FORBIDDEN_HOST_KEYS.has(cleanHost) || !workingUrl) return;
  if (
    !workingUrl.startsWith('https://') &&
    !workingUrl.startsWith('http://') &&
    !workingUrl.startsWith('chrome-extension://')
  ) {
    return;
  }
  // Reject legacy low-res Google S2 sz=128 or broken Yandex v2 URLs from being pinned in v2 cache
  if (
    workingUrl.includes('www.google.com/s2/favicons') &&
    workingUrl.includes('sz=128')
  ) {
    return;
  }
  if (workingUrl.includes('favicon.yandex.net/favicon/v2/')) {
    return;
  }
  hydrateFaviconCacheIfNeeded();
  if (memoryFaviconCache.get(cleanHost) === workingUrl) {
    return;
  }
  if (memoryFaviconCache.has(cleanHost)) {
    memoryFaviconCache.delete(cleanHost);
  }
  memoryFaviconCache.set(cleanHost, workingUrl);
  if (memoryFaviconCache.size > MAX_CACHED_FAVICONS) {
    const firstKey = memoryFaviconCache.keys().next().value;
    if (firstKey) {
      memoryFaviconCache.delete(firstKey);
    }
  }
  persistFaviconCache();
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

/**
 * Build the strict, deduplicated fallback cascade of favicon sources for `<SiteFavicon />`:
 * 1. Custom uploaded raster icon (if provided and valid).
 * 2. Cached verified HD URL for this hostname (if previously resolved), followed by:
 * 3. Google S2 Favicon API (`sz=256` -> selects 180px-256px HD icons instead of upscaled 128px blobs).
 * 4. Reserve #1: Direct origin `https://{hostname}/apple-touch-icon.png` (high-res touch icon).
 * 5. Reserve #2: DuckDuckGo IP3 icon service (`https://icons.duckduckgo.com/ip3/{hostname}.ico`).
 * 6. Reserve #3 (in Chrome MV3 Extension runtime): `chrome.runtime.getURL('/_favicon/?pageUrl=...&size=128')`.
 * 7. Reserve #4: Direct origin `https://{hostname}/favicon.ico`.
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

  // Strict Offline Mode: block ALL external/cached remote image requests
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

  // If we already verified a working HD network favicon URL for this hostname, try it first
  const cachedUrl = getCachedFaviconUrl(hostname);
  if (cachedUrl) {
    pushSource(cachedUrl, 'cached');
  }

  // 2. Primary high-res network icon: Google S2 Favicon API at sz=256 (avoids sz=128 low-res upscaling)
  pushSource(
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=256`,
    'google'
  );

  // 3. Reserve #1: Direct origin Apple Touch Icon (180x180 when hosted)
  pushSource(`https://${hostname}/apple-touch-icon.png`, 'apple-touch-icon');

  // 4. Reserve #2: DuckDuckGo Favicon API
  pushSource(
    `https://icons.duckduckgo.com/ip3/${encodeURIComponent(hostname)}.ico`,
    'ddg'
  );

  // 5. Reserve #3: Chrome Extension MV3 local `_favicon` API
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

  // 6. Reserve #4: Direct origin /favicon.ico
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


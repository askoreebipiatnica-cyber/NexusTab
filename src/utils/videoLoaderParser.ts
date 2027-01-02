import { isPublicHttpHostname } from './radioUrl';

export type MediaPlatform =
  | 'tiktok'
  | 'instagram'
  | 'youtube'
  | 'suno'
  | 'vimeo'
  | 'x'
  | 'vk'
  | 'direct'
  | 'generic';

export interface VideoDownloadHistoryEntry {
  downloadId: number;
  filename: string;
  url: string;
  platform: MediaPlatform;
  bytes: number;
  state: 'downloading' | 'done' | 'failed';
  at: number;
}

const B64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const WINDOWS_RESERVED_RE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
const DIRECT_VIDEO_RE = /\.(mp4|webm|m4v|mov|ogv)(\?|#|$)/i;
const DIRECT_AUDIO_RE = /\.(mp3|m4a|m4b|ogg|oga|opus|wav|flac|aac)(\?|#|$)/i;
const KNOWN_VIDEO_CDN_RE =
  /cdninstagram|fbcdn|googlevideo|tiktokcdn|tiktokv|vxtiktok|mime=video/i;
const KNOWN_AUDIO_CDN_RE =
  /suno\.ai|suno\.com|audiopipe|cdninstagram|fbcdn|googlevideo|tiktokcdn|mime=audio/i;

/**
 * Validates that a URL is strictly http:/https:, has no embedded credentials,
 * and targets a public host (blocks localhost, loopback, RFC1918, link-local,
 * CGNAT, and private IPv6).
 */
export function isSafePublicMediaUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return isPublicHttpHostname(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Normalizes user-pasted media URLs (adds https:// when missing) and rejects unsafe schemes/hosts.
 */
export function normalizeVideoInputUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  let s = raw.trim();
  if (!s || s.length > 2048) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) {
    // Reject scheme-like non-http inputs such as javascript:, data:, or file:
    if (/^[a-z][a-z0-9+.-]*:/i.test(s)) {
      return null;
    }
    s = `https://${s}`;
  }
  try {
    const parsed = new URL(s);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (!isPublicHttpHostname(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function detectMediaPlatform(rawUrl: string): MediaPlatform {
  let host = '';
  try {
    host = new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return 'generic';
  }
  if (host.includes('tiktok.com')) return 'tiktok';
  if (
    host.includes('instagram.com') ||
    host.includes('cdninstagram.com') ||
    host === 'instagr.am' ||
    host.endsWith('.instagr.am')
  ) {
    return 'instagram';
  }
  if (
    host.includes('youtube.com') ||
    host === 'youtu.be' ||
    host.endsWith('.youtu.be') ||
    host.includes('googlevideo.com')
  ) {
    return 'youtube';
  }
  if (host.includes('suno.com') || host.includes('suno.ai')) return 'suno';
  if (host.includes('vimeo.com')) return 'vimeo';
  if (host === 'x.com' || host.endsWith('.x.com') || host.includes('twitter.com')) {
    return 'x';
  }
  if (host === 'vk.com' || host.endsWith('.vk.com') || host.includes('vkvideo.ru')) {
    return 'vk';
  }
  if (isDirectVideoUrl(rawUrl) || isDirectAudioUrl(rawUrl)) return 'direct';
  return 'generic';
}

export function isDirectVideoUrl(url: string): boolean {
  return DIRECT_VIDEO_RE.test(String(url || ''));
}

export function isDirectAudioUrl(url: string): boolean {
  return DIRECT_AUDIO_RE.test(String(url || ''));
}

export function isPlaylistUrl(url: string, contentType: string = ''): 'hls' | 'dash' | null {
  const u = String(url || '');
  const ct = String(contentType || '').toLowerCase();
  if (/\.m3u8(\?|#|$)/i.test(u) || ct.includes('mpegurl')) return 'hls';
  if (/\.mpd(\?|#|$)/i.test(u) || ct.includes('dash+xml')) return 'dash';
  return null;
}

/**
 * Extracts og:video, og:audio, and twitter:player:stream URLs from page HTML.
 */
export function extractFromHtml(html: string, baseUrl: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (raw: string) => {
    try {
      const resolved = new URL(raw, baseUrl).toString();
      if (!isSafePublicMediaUrl(resolved) || seen.has(resolved)) return;
      seen.add(resolved);
      out.push(resolved);
    } catch {
      // Skip malformed URL
    }
  };
  const metas = (String(html || '').match(/<meta[^>]+>/gi) || []).slice(0, 500);
  for (const tag of metas) {
    const prop = (tag.match(/(?:property|name)=["']([^"']+)["']/i) || [])[1] || '';
    const content = (tag.match(/content=["']([^"']+)["']/i) || [])[1] || '';
    if (!content) continue;
    const key = prop.toLowerCase();
    if (
      key === 'og:video:secure_url' ||
      key === 'og:video:url' ||
      key === 'og:video' ||
      key === 'twitter:player:stream' ||
      key === 'og:audio:secure_url' ||
      key === 'og:audio:url' ||
      key === 'og:audio'
    ) {
      const decoded = content
        .replace(/&amp;/gi, '&')
        .replace(/&#x26;/gi, '&')
        .replace(/&#38;/gi, '&');
      if (/^https?:\/\//i.test(decoded) || decoded.startsWith('/')) {
        push(decoded);
      }
    }
  }
  return out;
}

/**
 * Extracts progressive MP4 streams from YouTube ytInitialPlayerResponse JSON
 * using balanced-brace scanning (no backtracking regexes).
 */
export function extractYouTube(html: string): string[] {
  const urls: string[] = [];
  const src = String(html || '');
  const marker = 'ytInitialPlayerResponse';
  const ki = src.indexOf(marker);
  if (ki < 0) return urls;
  const start = src.indexOf('{', ki + marker.length);
  if (start < 0) return urls;

  let depth = 0;
  let inStr = false;
  let esc = false;
  let end = -1;
  for (let i = start; i < src.length; i += 1) {
    const ch = src[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        end = i + 1;
        break;
      }
      if (depth < 0) break;
    }
  }
  if (end < 0) return urls;

  try {
    const data = JSON.parse(src.slice(start, end)) as {
      streamingData?: { formats?: Array<{ url?: unknown; mimeType?: unknown }> };
    };
    const formats = data?.streamingData?.formats;
    if (!Array.isArray(formats)) return urls;
    for (const fmt of formats) {
      if (
        typeof fmt?.url === 'string' &&
        /video\/mp4/i.test(String(fmt?.mimeType || '')) &&
        isSafePublicMediaUrl(fmt.url)
      ) {
        urls.push(fmt.url);
      }
    }
  } catch {
    return urls;
  }
  return urls;
}

/**
 * Extracts inline video_url entries (Instagram, Facebook, TikTok, etc.).
 */
export function extractInlineVideoUrls(html: string, baseUrl: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const re = /"video_?[Uu]rl"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(String(html || ''))) !== null) {
    try {
      let decoded = JSON.parse(`"${match[1]}"`) as string;
      if (decoded.startsWith('/')) {
        decoded = new URL(decoded, baseUrl).toString();
      }
      if (!isSafePublicMediaUrl(decoded) || seen.has(decoded)) continue;
      if (!isDirectVideoUrl(decoded) && !KNOWN_VIDEO_CDN_RE.test(decoded)) continue;
      seen.add(decoded);
      out.push(decoded);
    } catch {
      // Skip malformed JSON string fragment
    }
  }
  return out;
}

/**
 * Extracts inline audio_url entries (Suno WAV/MP3 and other audio platforms).
 */
export function extractAudioUrls(html: string, baseUrl: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const re = /"audio_?[Uu]rl"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(String(html || ''))) !== null) {
    try {
      let decoded = JSON.parse(`"${match[1]}"`) as string;
      if (decoded.startsWith('/')) {
        decoded = new URL(decoded, baseUrl).toString();
      }
      if (!isSafePublicMediaUrl(decoded) || seen.has(decoded)) continue;
      if (!isDirectAudioUrl(decoded) && !KNOWN_AUDIO_CDN_RE.test(decoded)) continue;
      seen.add(decoded);
      out.push(decoded);
    } catch {
      // Skip malformed JSON string fragment
    }
  }
  return out;
}

/**
 * Extracts TikTok direct playAddr / downloadAddr URLs from page JSON.
 */
export function extractTikTok(html: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const re = /"(?:playAddr|downloadAddr)"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(String(html || ''))) !== null) {
    try {
      const decoded = JSON.parse(`"${match[1]}"`) as string;
      if (isSafePublicMediaUrl(decoded) && !seen.has(decoded)) {
        seen.add(decoded);
        out.push(decoded);
      }
    } catch {
      // Skip malformed JSON string fragment
    }
  }
  return out;
}

export function extractHtmlTitle(html: string): string {
  const metas = (String(html || '').match(/<meta[^>]+>/gi) || []).slice(0, 200);
  for (const tag of metas) {
    const prop = (tag.match(/(?:property|name)=["']([^"']+)["']/i) || [])[1] || '';
    if (prop.toLowerCase() === 'og:title') {
      const content = (tag.match(/content=["']([^"']{1,160})["']/i) || [])[1] || '';
      if (content.trim()) {
        return content
          .replace(/&amp;/gi, '&')
          .replace(/&#39;/gi, "'")
          .replace(/&quot;/gi, '"')
          .trim();
      }
    }
  }
  const titleMatch = String(html || '').match(/<title[^>]*>([^<]{1,160})<\/title>/i);
  if (titleMatch?.[1]) {
    return titleMatch[1]
      .replace(/&amp;/gi, '&')
      .replace(/&#39;/gi, "'")
      .replace(/&quot;/gi, '"')
      .trim();
  }
  return '';
}

export interface NormalizedInstagramUrl {
  canonicalUrl: string;
  shortcode: string;
  mediaKind: 'reel' | 'p' | 'tv';
}

const IG_RESERVED_SUBPATHS = new Set([
  'audio',
  'videos',
  'liked_by',
  'comments',
  'embed',
  'explore',
  'accounts',
  'stories',
  'direct',
]);

const NON_VIDEO_ASSET_EXT_RE =
  /\.(?:jpe?g|png|webp|gif|svg|ico|bmp|avif|css|mjs|cjs|js|txt|html?|json|xml|woff2?|ttf|eot)(\?|#|$)/i;

const IG_PAGE_PATH_RE =
  /^\/(?:(?:[A-Za-z0-9._-]+\/)?(?:p|reel|reels|tv)\/|accounts\/|login\/|challenge\/|explore\/)/i;

const BLOCKED_FILENAME_EXT_RE =
  /\.(?:txt|html?|xhtml|json|xml|js|mjs|cjs|css|php|asp|aspx|jsp|cgi|log|md)$/i;

const VALID_VIDEO_EXT_RE = /\.(?:mp4|webm|m4v|mov|ogv)$/i;
const VALID_MEDIA_EXT_RE = /\.(?:mp4|webm|m4v|mov|ogv|mp3|m4a|m4b|ogg|oga|opus|wav|flac|aac)$/i;

/**
 * Normalizes any Instagram post/reel/TV URL (including /reel/, /reels/, /p/, /tv/,
 * /<username>/reel/, m.instagram.com, instagr.am, with or without tracking query params
 * like ?igsh=...) into a canonical https://www.instagram.com/{kind}/{shortcode}/ URL.
 */
export function normalizeInstagramUrl(rawUrl: string): NormalizedInstagramUrl | null {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    parsed = new URL(withScheme);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  const host = parsed.hostname.toLowerCase();
  const isIgHost =
    host === 'instagram.com' ||
    host.endsWith('.instagram.com') ||
    host === 'instagr.am' ||
    host.endsWith('.instagr.am');
  if (!isIgHost) return null;

  const segments = parsed.pathname
    .split('/')
    .map((s) => s.trim())
    .filter(Boolean);
  if (segments.length < 2) return null;

  let kindIdx = -1;
  const firstLower = segments[0].toLowerCase();
  if (firstLower === 'p' || firstLower === 'reel' || firstLower === 'reels' || firstLower === 'tv') {
    kindIdx = 0;
  } else if (
    segments.length >= 3 &&
    /^[A-Za-z0-9._-]{1,64}$/.test(segments[0]) &&
    !IG_RESERVED_SUBPATHS.has(firstLower)
  ) {
    const secondLower = segments[1].toLowerCase();
    if (
      secondLower === 'p' ||
      secondLower === 'reel' ||
      secondLower === 'reels' ||
      secondLower === 'tv'
    ) {
      kindIdx = 1;
    }
  }
  if (kindIdx < 0) return null;

  const rawKind = segments[kindIdx].toLowerCase();
  const shortcode = segments[kindIdx + 1] || '';
  if (
    !shortcode ||
    shortcode.length < 5 ||
    shortcode.length > 64 ||
    !/^[A-Za-z0-9_-]+$/.test(shortcode) ||
    IG_RESERVED_SUBPATHS.has(shortcode.toLowerCase())
  ) {
    return null;
  }

  const mediaKind: 'reel' | 'p' | 'tv' =
    rawKind === 'reels' ? 'reel' : (rawKind as 'reel' | 'p' | 'tv');

  return {
    canonicalUrl: `https://www.instagram.com/${mediaKind}/${shortcode}/`,
    shortcode,
    mediaKind,
  };
}

export function instagramShortcode(url: string): string | null {
  return normalizeInstagramUrl(url)?.shortcode ?? null;
}

export function shortcodeToPk(shortcode: string): string | null {
  let s = String(shortcode || '');
  if (s.length > 28) s = s.slice(0, -28);
  if (!s.length || !/^[A-Za-z0-9_-]+$/.test(s)) return null;
  let value = 0n;
  for (const ch of s) {
    const idx = B64_ALPHABET.indexOf(ch);
    if (idx < 0) return null;
    value = value * 64n + BigInt(idx);
  }
  return value.toString();
}

export function instagramEmbedUrl(url: string): string | null {
  const code = instagramShortcode(url);
  return code ? `https://www.instagram.com/p/${code}/embed/captioned/` : null;
}

export function instagramEmbedUrls(url: string): string[] {
  const info = normalizeInstagramUrl(url);
  if (!info) return [];
  const out = [
    `https://www.instagram.com/p/${info.shortcode}/embed/captioned/`,
    `https://www.instagram.com/reel/${info.shortcode}/embed/`,
  ];
  return Array.from(new Set(out));
}

export function extractLsdToken(html: string): string | null {
  const match = String(html || '').match(/\["LSD",\[\],\{"token":"([^"]+)"/);
  return match ? match[1] : null;
}

/**
 * Returns true when an HTTP Content-Type header clearly indicates text, HTML, JSON,
 * XML, image, script, or streaming playlist rather than a downloadable binary media stream.
 */
export function isBlockedNonMediaContentType(contentType: string): boolean {
  const mime = String(contentType || '')
    .toLowerCase()
    .split(';')[0]
    .trim();
  if (!mime) return false;
  if (mime.startsWith('text/')) return true;
  if (mime.startsWith('image/')) return true;
  if (
    mime === 'application/json' ||
    mime.endsWith('+json') ||
    mime === 'application/javascript' ||
    mime === 'application/x-javascript' ||
    mime === 'application/ecmascript' ||
    mime === 'application/xml' ||
    mime === 'application/xhtml+xml' ||
    mime.endsWith('+xml') ||
    mime.includes('mpegurl') ||
    mime.includes('dash+xml')
  ) {
    return true;
  }
  return false;
}

/**
 * Returns true when an HTTP Content-Type header indicates a binary media stream
 * (video/*, audio/*, application/octet-stream, binary/octet-stream, application/mp4).
 */
export function isAllowedBinaryMediaContentType(contentType: string): boolean {
  const mime = String(contentType || '')
    .toLowerCase()
    .split(';')[0]
    .trim();
  if (!mime) return false;
  return (
    mime.startsWith('video/') ||
    mime.startsWith('audio/') ||
    mime === 'application/octet-stream' ||
    mime === 'binary/octet-stream' ||
    mime === 'application/mp4'
  );
}

/**
 * Detects HTML, JSON, XML, HLS/DASH playlists, or plain ASCII error text bodies
 * (e.g. "URL signature expired", "Access Denied", "<html>...") so text payloads
 * are never saved as video files even if a server omits or spoofs Content-Type.
 */
export function isLikelyTextOrMarkupBytes(bytes: Uint8Array | number[]): boolean {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (b.length === 0) return false;
  const sampleLen = Math.min(b.length, 256);
  const sample = b.subarray(0, sampleLen);
  const headText = new TextDecoder('utf-8', { fatal: false }).decode(sample).trimStart();
  if (
    /^(?:<!doctype\b|<html\b|<head\b|<body\b|<script\b|<\?xml\b|<mpd\b|#extm3u\b|\{|\[)/i.test(
      headText
    )
  ) {
    return true;
  }
  // If we have at least 12 bytes and every byte in the sample is printable ASCII / whitespace,
  // it is plain text (e.g. CDN error "URL signature expired" / "Forbidden") rather than binary video.
  if (sampleLen >= 12) {
    let allText = true;
    for (let i = 0; i < sampleLen; i += 1) {
      const c = sample[i];
      const isAllowedTextByte =
        c === 0x09 || c === 0x0a || c === 0x0d || (c >= 0x20 && c <= 0x7e);
      if (!isAllowedTextByte) {
        allText = false;
        break;
      }
    }
    if (allText) return true;
  }
  return false;
}

/**
 * Decodes JSON/JS/HTML-escaped media URLs (e.g. https:\\/\\/..., \u0026, &amp;)
 * and validates them as safe public http/https URLs.
 */
export function decodeEscapedMediaUrl(raw: string, baseUrl?: string): string | null {
  let s = String(raw || '').trim();
  if (!s) return null;
  // Handle double-escaped JSON inside JS string literals (e.g. \\\/ -> \/ and \\u0026 -> \u0026)
  if (s.includes('\\\\/') || s.includes('\\\\u')) {
    s = s.replace(/\\\\\//g, '/').replace(/\\\\u([0-9a-fA-F]{4})/g, '\\u$1');
  }
  s = s
    .replace(/\\\//g, '/')
    .replace(/\\u([0-9a-fA-F]{4})/g, (_m, hex: string) =>
      String.fromCharCode(parseInt(hex, 16))
    )
    .replace(/&amp;/gi, '&')
    .replace(/&#x26;/gi, '&')
    .replace(/&#38;/gi, '&')
    .replace(/^["']|["']$/g, '')
    .trim();
  if (!s) return null;
  try {
    const resolved =
      s.startsWith('/') && baseUrl ? new URL(s, baseUrl).toString() : new URL(s).toString();
    return isSafePublicMediaUrl(resolved) ? resolved : null;
  } catch {
    return null;
  }
}

/**
 * Returns true only when a URL is a plausible direct Instagram video stream candidate
 * (rejects HTML page links, thumbnails/images, scripts, and HLS/DASH playlists).
 */
export function isDirectInstagramVideoCandidate(url: string): boolean {
  if (!isSafePublicMediaUrl(url) || isPlaylistUrl(url)) return false;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  const host = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname;

  if (NON_VIDEO_ASSET_EXT_RE.test(pathname)) return false;
  if (
    (host === 'instagram.com' ||
      host.endsWith('.instagram.com') ||
      host === 'instagr.am' ||
      host.endsWith('.instagr.am')) &&
    IG_PAGE_PATH_RE.test(pathname)
  ) {
    return false;
  }

  if (isDirectVideoUrl(url)) return true;
  if (
    host.includes('cdninstagram.com') ||
    host.includes('fbcdn.net') ||
    host.startsWith('scontent') ||
    /mime_type=video|mime=video|\.mp4/i.test(url)
  ) {
    return true;
  }
  return false;
}

/**
 * Extracts direct video URLs from Instagram API/GraphQL/Cobalt-style JSON payloads,
 * sorting video_versions by highest resolution (width * height) first.
 */
export function extractVideoVersions(payload: unknown): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (u: unknown) => {
    if (typeof u !== 'string') return;
    const decoded = decodeEscapedMediaUrl(u);
    if (!decoded || seen.has(decoded)) return;
    if (!isDirectInstagramVideoCandidate(decoded)) return;
    seen.add(decoded);
    out.push(decoded);
  };

  let visited = 0;
  const walk = (node: unknown, depth: number) => {
    if (!node || typeof node !== 'object' || depth > 18 || visited > 20_000) return;
    visited += 1;
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1);
      return;
    }
    const obj = node as Record<string, unknown>;

    // 1. Instagram video_versions array — prefer highest resolution progressive MP4
    if (Array.isArray(obj.video_versions)) {
      const sorted = obj.video_versions
        .filter((v): v is Record<string, unknown> => Boolean(v && typeof v === 'object'))
        .slice()
        .sort((a, b) => {
          const areaA = (Number(a.width) || 0) * (Number(a.height) || 0);
          const areaB = (Number(b.width) || 0) * (Number(b.height) || 0);
          return areaB - areaA;
        });
      for (const v of sorted) {
        push(v.url);
      }
    }

    // 2. Direct video_url / videoUrl fields (GraphQL shortcode_media / xdt_shortcode_media)
    if (typeof obj.video_url === 'string') push(obj.video_url);
    if (typeof obj.videoUrl === 'string') push(obj.videoUrl);

    // 3. External/Cobalt-style JSON wrappers (status: tunnel | redirect | picker)
    if (
      typeof obj.status === 'string' &&
      (obj.status === 'tunnel' || obj.status === 'redirect' || obj.status === 'stream') &&
      typeof obj.url === 'string'
    ) {
      push(obj.url);
    }
    if (typeof obj.tunnel === 'string') push(obj.tunnel);
    if (typeof obj.redirect === 'string') push(obj.redirect);
    if (Array.isArray(obj.picker)) {
      for (const item of obj.picker) {
        if (item && typeof item === 'object') {
          const rec = item as Record<string, unknown>;
          if (rec.type === 'video' || !rec.type) {
            push(rec.url);
          }
        }
      }
    }

    for (const key of Object.keys(obj)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
      if (key !== 'video_versions') walk(obj[key], depth + 1);
    }
  };
  try {
    walk(payload, 0);
  } catch {
    return out;
  }
  return out;
}

/**
 * Extracts direct Instagram MP4 stream candidates from main page HTML, embed HTML
 * (/embed/captioned/ and /reel/{code}/embed/), inline Polaris JSON scripts,
 * double-escaped JS string JSON (\"video_url\":\"...\"), <video>/<source> tags, and og:video.
 */
export function extractInstagramVideoUrls(html: string, baseUrl: string): string[] {
  const src = String(html || '');
  if (!src) return [];

  const out: string[] = [];
  const seen = new Set<string>();
  const push = (raw: string) => {
    const decoded = decodeEscapedMediaUrl(raw, baseUrl);
    if (!decoded || seen.has(decoded)) return;
    if (!isDirectInstagramVideoCandidate(decoded)) return;
    seen.add(decoded);
    out.push(decoded);
  };

  // 1. Parse inline <script type="application/json"> blocks for video_versions / video_url
  const jsonScriptRe = /<script[^>]+type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let scriptMatch: RegExpExecArray | null;
  let scriptCount = 0;
  while ((scriptMatch = jsonScriptRe.exec(src)) !== null && scriptCount < 40) {
    scriptCount += 1;
    const body = scriptMatch[1];
    if (!body || (!body.includes('video_versions') && !body.includes('video_url'))) continue;
    try {
      const parsed = JSON.parse(body) as unknown;
      for (const u of extractVideoVersions(parsed)) {
        push(u);
      }
    } catch {
      // Fall through to regex extraction below
    }
  }

  // 2. Single-escaped "video_url":"..." and "videoUrl":"..."
  const singleVideoUrlRe = /"video_?[Uu]rl"\s*:\s*"((?:[^"\\]|\\.)+)"/g;
  let m: RegExpExecArray | null;
  while ((m = singleVideoUrlRe.exec(src)) !== null) {
    push(m[1]);
  }

  // 3. Double-escaped \"video_url\":\"...\" inside Instagram embed JS string literals
  const doubleVideoUrlRe = /\\"video_?[Uu]rl\\"\s*:\s*\\"((?:[^"\\]|\\[^"])+)\\"/g;
  while ((m = doubleVideoUrlRe.exec(src)) !== null) {
    push(m[1]);
  }

  // 4. Direct "video_versions":[{...,"url":"..."}] blocks even inside non-JSON <script> tags
  const versionObjRe = /"video_versions"\s*:\s*\[([^\]]{10,8000})\]/g;
  while ((m = versionObjRe.exec(src)) !== null) {
    const urlRe = /"url"\s*:\s*"((?:[^"\\]|\\.)+)"/g;
    let um: RegExpExecArray | null;
    while ((um = urlRe.exec(m[1])) !== null) {
      push(um[1]);
    }
  }

  // 5. <video src="..."> and <source src="..."> elements
  const tagSrcRe = /<(?:video|source)\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi;
  while ((m = tagSrcRe.exec(src)) !== null) {
    push(m[1]);
  }

  // 6. OpenGraph video meta tags (strictly filtered through isDirectInstagramVideoCandidate)
  for (const ogUrl of extractFromHtml(src, baseUrl)) {
    push(ogUrl);
  }

  // 7. Last-resort direct Meta/Instagram CDN .mp4 URLs in scripts (linear bounded match)
  const cdnMp4Re =
    /https?:(?:\\{1,3}\/|\/){2}[A-Za-z0-9.-]*(?:cdninstagram\.com|fbcdn\.net)[A-Za-z0-9._~:/?#[\]@!$&()*+,;=%\\-]{1,1200}/gi;
  let cdnMatches = 0;
  while ((m = cdnMp4Re.exec(src)) !== null && cdnMatches < 25) {
    cdnMatches += 1;
    const cleaned = m[0].replace(/\\+$/, '');
    if (/\.mp4(?:[?#&\\]|$)/i.test(cleaned)) {
      push(cleaned);
    }
  }

  return out;
}

/**
 * Detects explicit Instagram access restrictions (login wall, private account,
 * checkpoint, HTTP 401/403/429) when no direct video URL could be extracted.
 */
export function detectInstagramBlockReason(
  body: string,
  finalUrl: string = '',
  httpStatus: number = 200
): string | null {
  if (httpStatus === 401 || httpStatus === 403) return `HTTP ${httpStatus}`;
  if (httpStatus === 429) return 'HTTP 429';
  const urlLower = String(finalUrl || '').toLowerCase();
  if (
    urlLower.includes('/accounts/login') ||
    urlLower.includes('/challenge/') ||
    urlLower.includes('/accounts/suspended')
  ) {
    return 'login_required';
  }
  const text = String(body || '');
  if (!text) return null;
  if (/"is_private"\s*:\s*true/i.test(text) || /this account is private/i.test(text)) {
    return 'private_account';
  }
  if (
    /"login_required"/i.test(text) ||
    /"require_login"\s*:\s*true/i.test(text) ||
    /"checkpoint_required"/i.test(text) ||
    /\/accounts\/login\/\?next=/i.test(text)
  ) {
    return 'login_required';
  }
  if (/sorry,\s*this page isn['’]t available/i.test(text)) {
    return 'unavailable';
  }
  return null;
}

export function safeFilename(
  rawName: string,
  fallbackExt: string = '.mp4',
  forceExt: boolean = false
): string {
  const cleanExt = /^\.[a-z0-9]{2,5}$/i.test(fallbackExt) ? fallbackExt.toLowerCase() : '.mp4';
  let base = String(rawName || 'media').split(/[?#]/)[0].split(/[\\/]/).pop() || 'media';
  base = base
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/\.+$/, '')
    .trim()
    .slice(0, 110);
  if (!base) base = 'media';

  // Never allow bogus text/web extensions (.txt, .html, .json, etc.) on media files
  if (VALID_MEDIA_EXT_RE.test(cleanExt) && BLOCKED_FILENAME_EXT_RE.test(base)) {
    base = base.replace(BLOCKED_FILENAME_EXT_RE, '').replace(/\.+$/, '').trim() || 'media';
  }

  // When forcing a video/media extension (e.g. Instagram MP4), ensure non-video dot suffixes
  // from post titles (e.g. "clip vs. pro" or handles like "user.art") do not suppress .mp4
  if (forceExt) {
    if (VALID_VIDEO_EXT_RE.test(cleanExt)) {
      if (!VALID_VIDEO_EXT_RE.test(base)) {
        base = `${base}${cleanExt}`;
      }
    } else if (!base.toLowerCase().endsWith(cleanExt)) {
      base = `${base}${cleanExt}`;
    }
  } else if (!/\.[a-z0-9]{2,5}$/i.test(base)) {
    base += cleanExt;
  }

  const stem = base.replace(/\.[a-z0-9]{2,5}$/i, '');
  if (WINDOWS_RESERVED_RE.test(stem)) {
    base = `_${base}`;
  }
  return base;
}

export function extByContentType(contentType: string): string {
  const ct = String(contentType || '').toLowerCase();
  if (ct.includes('audio/')) {
    if (ct.includes('ogg') || ct.includes('opus')) return '.ogg';
    if (ct.includes('wav') || ct.includes('wave')) return '.wav';
    if (ct.includes('flac')) return '.flac';
    if (ct.includes('aac')) return '.aac';
    if (ct.includes('mp4') || ct.includes('m4a')) return '.m4a';
    return '.mp3';
  }
  if (ct.includes('webm')) return '.webm';
  if (ct.includes('quicktime')) return '.mov';
  if (ct.includes('ogg')) return '.ogv';
  return '.mp4';
}

/**
 * Sanitizes a relative download subfolder inside Chrome Downloads.
 * Prevents path traversal (..), drive letters (C:), reserved Windows names, and control chars.
 */
export function sanitizeDownloadSubfolder(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\\/g, '/')
    .split('/')
    .map((seg) =>
      seg
        .trim()
        .replace(/^[a-zA-Z]:/, '')
        .replace(/[<>:"|?*\u0000-\u001f]/g, '')
        .replace(/^\.+|\.+$/g, '')
        .trim()
    )
    .filter((seg) => seg.length > 0 && seg !== '.' && seg !== '..')
    .slice(0, 4)
    .map((seg) => (WINDOWS_RESERVED_RE.test(seg) ? `_${seg}` : seg.slice(0, 40)))
    .join('/');
}

export function humanBytes(bytes: number): string {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function hasFtypMp4(bytes: Uint8Array | number[]): boolean {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (b.length < 8) return false;
  return b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70;
}

export function checkMp4Head(bytes: Uint8Array | number[], totalSize: number = 0): boolean {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (!hasFtypMp4(b)) return false;
  for (let i = 0; i + 4 <= b.length && i < 65536; i += 1) {
    if (b[i] === 0x6d && b[i + 1] === 0x64 && b[i + 2] === 0x61 && b[i + 3] === 0x74) {
      return true;
    }
  }
  return Number(totalSize) > 200 * 1024;
}

export function hasAudioHead(bytes: Uint8Array | number[]): boolean {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  if (b.length < 4) return false;
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) return true; // ID3
  if (b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67 && b[3] === 0x53) return true; // OggS
  if (b[0] === 0x66 && b[1] === 0x4c && b[2] === 0x61 && b[3] === 0x43) return true; // fLaC
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46) return true; // RIFF/WAV
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return true; // MPEG sync
  return hasFtypMp4(b); // M4A
}

export function hasEbmlHead(bytes: Uint8Array | number[]): boolean {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  return b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;
}

export function pushDownloadHistory(
  list: VideoDownloadHistoryEntry[],
  entry: VideoDownloadHistoryEntry,
  maxItems: number = 7
): VideoDownloadHistoryEntry[] {
  const arr = Array.isArray(list) ? list : [];
  return [entry, ...arr.filter((x) => x && x.downloadId !== entry.downloadId)].slice(
    0,
    Math.max(1, maxItems)
  );
}

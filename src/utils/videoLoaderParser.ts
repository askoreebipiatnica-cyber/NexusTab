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
  state: 'done' | 'failed';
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
  if (host.includes('instagram.com') || host.includes('cdninstagram.com')) return 'instagram';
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

export function instagramShortcode(url: string): string | null {
  const match = String(url || '').match(
    /instagram\.com\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i
  );
  return match ? match[1] : null;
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

export function extractLsdToken(html: string): string | null {
  const match = String(html || '').match(/\["LSD",\[\],\{"token":"([^"]+)"/);
  return match ? match[1] : null;
}

export function extractVideoVersions(payload: unknown): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (u: unknown) => {
    if (typeof u === 'string' && isSafePublicMediaUrl(u) && !seen.has(u)) {
      seen.add(u);
      out.push(u);
    }
  };
  let visited = 0;
  const walk = (node: unknown, depth: number) => {
    if (!node || typeof node !== 'object' || depth > 16 || visited > 15_000) return;
    visited += 1;
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1);
      return;
    }
    const obj = node as Record<string, unknown>;
    if (Array.isArray(obj.video_versions)) {
      for (const v of obj.video_versions) {
        if (v && typeof v === 'object') {
          push((v as Record<string, unknown>).url);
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

export function safeFilename(rawName: string, fallbackExt: string = '.mp4'): string {
  const cleanExt = /^\.[a-z0-9]{2,5}$/i.test(fallbackExt) ? fallbackExt.toLowerCase() : '.mp4';
  let base = String(rawName || 'media').split(/[?#]/)[0].split(/[\\/]/).pop() || 'media';
  base = base
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 110);
  if (!base) base = 'media';
  const stem = base.replace(/\.[a-z0-9]{2,5}$/i, '');
  if (WINDOWS_RESERVED_RE.test(stem)) {
    base = `_${base}`;
  }
  if (!/\.[a-z0-9]{2,5}$/i.test(base)) {
    base += cleanExt;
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

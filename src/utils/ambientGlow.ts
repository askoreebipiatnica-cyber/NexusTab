import { extractCleanHostname } from './favicon';
import { parseHexRgb } from '../themes/themes';

/**
 * Curated vibrant ambient glow hues for well-known domains so hover halos
 * match each brand's true optical color even when favicon images are cross-origin
 * or when a bookmark uses a neutral/dark fallback brandColor.
 */
const KNOWN_AMBIENT_GLOW_COLORS: Readonly<Record<string, string>> = {
  'google.com': '#4285F4',
  'google.ru': '#4285F4',
  'youtube.com': '#FF2438',
  'youtu.be': '#FF2438',
  'web.telegram.org': '#29A8EB',
  'telegram.org': '#29A8EB',
  't.me': '#29A8EB',
  'mail.google.com': '#EA4335',
  'chatgpt.com': '#10B981',
  'openai.com': '#10B981',
  'figma.com': '#A259FF',
  'habr.com': '#5CA4C4',
  'wikipedia.org': '#60A5FA',
  'ru.wikipedia.org': '#60A5FA',
  'en.wikipedia.org': '#60A5FA',
  'reddit.com': '#FF4D1A',
  'stackoverflow.com': '#F48024',
  'linear.app': '#6366F1',
  'slack.com': '#E01E5A',
  'calendar.google.com': '#1A73E8',
  'drive.google.com': '#34A853',
  'docs.google.com': '#4285F4',
  'react.dev': '#149ECA',
  'tailwindcss.com': '#38BDF8',
  'claude.ai': '#E07A5F',
  'perplexity.ai': '#22D3EE',
  'huggingface.co': '#F59E0B',
  'spotify.com': '#1DB954',
  'open.spotify.com': '#1DB954',
  'twitch.tv': '#9146FF',
  'vk.com': '#0077FF',
  'ya.ru': '#FF3B30',
  'yandex.ru': '#FF3B30',
  'kinopoisk.ru': '#FF6600',
  'ozon.ru': '#005BFF',
  'wildberries.ru': '#CB11AB',
  'netflix.com': '#E50914',
  'discord.com': '#5865F2',
  'instagram.com': '#E1306C',
  'linkedin.com': '#0A66C2',
  'whatsapp.com': '#25D366',
  'web.whatsapp.com': '#25D366',
  'dribbble.com': '#EA4C89',
  'behance.net': '#1769FF',
  'trello.com': '#0079BF',
  'gitlab.com': '#FC6D26',
  'docker.com': '#2496ED',
  'npmjs.com': '#CB3837',
  'pinterest.com': '#E60023',
};

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${clampByte(r).toString(16).padStart(2, '0')}${clampByte(g)
    .toString(16)
    .padStart(2, '0')}${clampByte(b).toString(16).padStart(2, '0')}`;
}

/**
 * Check whether an RGB color has enough chroma and balanced luminance to emit
 * a clean ambient glow (filtering out near-black, pure white, or muddy gray).
 */
export function isVibrantGlowColor(hex: string): boolean {
  const rgb = parseHexRgb(hex);
  if (!rgb) return false;
  const [r, g, b] = rgb;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const chroma = max - min;
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  return chroma >= 34 && luma >= 26 && luma <= 238;
}

/**
 * Gently lift very deep saturated colors so they still radiate cleanly
 * as an atmospheric glow on dark wallpapers without turning murky.
 */
function normalizeGlowLuminance(hex: string): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return hex;
  const [r, g, b] = rgb;
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  if (luma >= 72) return rgbToHex(r, g, b);
  const boost = 72 / Math.max(luma, 1);
  return rgbToHex(r * boost, g * boost, b * boost);
}

/**
 * Resolve the dynamic ambient hover glow color for any Speed Dial tile.
 * Priority:
 * 1. Dynamically sampled vibrant color from CORS-readable favicon (`extractedColor`)
 * 2. Curated vibrant brand hue for known domains (handles cross-origin icons accurately)
 * 3. Bookmark's explicit vibrant `brandColor` (filtering out monochrome/black values)
 * 4. Theme accent CSS variable (`var(--accent)`) so monochrome icons (GitHub, Notion, Apple, Folders)
 *    always harmonize with the active theme.
 */
export function resolveAmbientGlowColor(params: {
  url?: string;
  brandColor?: string;
  extractedColor?: string | null;
  fallbackVar?: string;
}): string {
  const { url, brandColor, extractedColor, fallbackVar = 'var(--accent)' } = params;

  if (extractedColor && isVibrantGlowColor(extractedColor)) {
    return normalizeGlowLuminance(extractedColor);
  }

  if (url) {
    const host = extractCleanHostname(url);
    if (host) {
      const exact = KNOWN_AMBIENT_GLOW_COLORS[host];
      if (exact) return exact;
      const parts = host.split('.');
      if (parts.length > 2) {
        const rootDomain = parts.slice(-2).join('.');
        if (KNOWN_AMBIENT_GLOW_COLORS[rootDomain]) {
          return KNOWN_AMBIENT_GLOW_COLORS[rootDomain];
        }
      }
    }
  }

  if (brandColor && isVibrantGlowColor(brandColor)) {
    return normalizeGlowLuminance(brandColor);
  }

  return fallbackVar;
}

/**
 * Map a pointer position inside a tile's bounding rect to clamped CSS percentage
 * coordinates (`28%`–`72%`) so the radial ambient glow tracks cursor motion subtly
 * without drifting away from the icon.
 */
export function computePointerGlowOffset(
  clientX: number,
  clientY: number,
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>
): { xPct: number; yPct: number } {
  if (!rect.width || !rect.height) {
    return { xPct: 50, yPct: 50 };
  }
  const relX = (clientX - rect.left) / rect.width;
  const relY = (clientY - rect.top) / rect.height;
  const clampedX = Math.max(0, Math.min(1, relX));
  const clampedY = Math.max(0, Math.min(1, relY));
  return {
    xPct: Math.round((28 + clampedX * 44) * 10) / 10,
    yPct: Math.round((28 + clampedY * 44) * 10) / 10,
  };
}

/**
 * Sample the dominant vibrant color from a loaded CORS-readable image element
 * (e.g., custom uploaded icon or cleaned transparent PNG data URL).
 * Gracefully returns `null` if the canvas is cross-origin tainted.
 */
export function extractDominantGlowColorFromImage(
  img: HTMLImageElement
): string | null {
  if (typeof document === 'undefined') return null;
  if (!img.naturalWidth || !img.naturalHeight) return null;
  try {
    const sampleSize = 16;
    const canvas = document.createElement('canvas');
    canvas.width = sampleSize;
    canvas.height = sampleSize;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
    const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);

    let bestScore = 0;
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let weightTotal = 0;

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a < 140) continue;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const chroma = max - min;
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      if (chroma < 38 || luma < 26 || luma > 236) continue;
      const weight = (chroma / 255) * (a / 255);
      sumR += r * weight;
      sumG += g * weight;
      sumB += b * weight;
      weightTotal += weight;
      if (weight > bestScore) bestScore = weight;
    }

    if (weightTotal < 0.4 || bestScore <= 0) return null;
    const avgHex = rgbToHex(
      sumR / weightTotal,
      sumG / weightTotal,
      sumB / weightTotal
    );
    return isVibrantGlowColor(avgHex) ? normalizeGlowLuminance(avgHex) : null;
  } catch {
    return null;
  }
}

import {
  AccentPresetId,
  parseHexRgb,
  resolveAccentTokens,
  ThemeDefinition,
} from './themes';

export interface ExtensionIconPalette {
  contrast: 'light' | 'dark';
  bgStart: string;
  bgEnd: string;
  squircleBorder: string | null;
  inactiveTab: string;
  windowSurface: string;
  windowBorder: string | null;
  dot: string;
  tiles: [string, string, string, string];
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clampByte(n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function parseColorRgb(color: string): [number, number, number] {
  const hex = parseHexRgb(color);
  if (hex) return hex;

  const rgbaMatch = color.match(
    /rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)/i
  );
  if (rgbaMatch) {
    return [
      clampByte(Number(rgbaMatch[1])),
      clampByte(Number(rgbaMatch[2])),
      clampByte(Number(rgbaMatch[3])),
    ];
  }
  return [15, 23, 42];
}

function mixHexSrgb(colorA: string, weightA: number, colorB: string): string {
  const [r1, g1, b1] = parseColorRgb(colorA);
  const [r2, g2, b2] = parseColorRgb(colorB);
  const w = clamp01(weightA);
  return rgbToHex(
    r1 * w + r2 * (1 - w),
    g1 * w + g2 * (1 - w),
    b1 * w + b2 * (1 - w)
  );
}

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linearToSrgbByte(c: number): number {
  const clamped = clamp01(c);
  const srgb =
    clamped <= 0.0031308
      ? 12.92 * clamped
      : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return clampByte(srgb * 255);
}

function rgbToOklch(
  rByte: number,
  gByte: number,
  bByte: number
): [number, number, number] {
  const r = srgbToLinear(rByte);
  const g = srgbToLinear(gByte);
  const b = srgbToLinear(bByte);

  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;

  const C = Math.hypot(A, B);
  let H = (Math.atan2(B, A) * 180) / Math.PI;
  if (H < 0) H += 360;
  return [L, C, H];
}

function oklchToHex(L: number, C: number, H: number): string {
  const hRad = (H * Math.PI) / 180;
  const A = C * Math.cos(hRad);
  const B = C * Math.sin(hRad);

  const l_ = L + 0.3963377774 * A + 0.2158037573 * B;
  const m_ = L - 0.1055613458 * A - 0.0638541728 * B;
  const s_ = L - 0.0894841775 * A - 1.291485548 * B;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const rLin = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const gLin = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bLin = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  return rgbToHex(
    linearToSrgbByte(rLin),
    linearToSrgbByte(gLin),
    linearToSrgbByte(bLin)
  );
}

function clampRange(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Derive the complete dynamic BrandLogo & Extension Toolbar Icon palette
 * matching `BrandLogo.tsx` CSS custom property derivations across all 10 themes
 * and any user-selected custom accent color.
 */
export function resolveBrandLogoPalette(
  activeTheme: ThemeDefinition,
  accentColor: AccentPresetId,
  customAccentColor: string
): ExtensionIconPalette {
  const { accent } = resolveAccentTokens(
    activeTheme,
    accentColor,
    customAccentColor
  );
  const [ar, ag, ab] = parseColorRgb(accent);
  const [L, C, H] = rgbToOklch(ar, ag, ab);

  const isDark = activeTheme.contrast === 'dark';

  const bgStart = isDark
    ? mixHexSrgb(accent, 0.26, '#090d16')
    : mixHexSrgb(accent, 0.16, activeTheme.tokens.surfaceCard);

  const bgEnd = isDark
    ? mixHexSrgb(accent, 0.52, '#111827')
    : mixHexSrgb(accent, 0.30, activeTheme.tokens.surfaceModal);

  const squircleBorder = isDark
    ? mixHexSrgb(accent, 0.28, bgStart)
    : mixHexSrgb(activeTheme.tokens.textPrimary, 0.14, activeTheme.tokens.surfaceCard);

  const inactiveTab = mixHexSrgb(accent, 0.24, activeTheme.tokens.surfaceModal);
  const windowSurface = isDark ? '#f8fafc' : '#ffffff';
  const windowBorder = isDark
    ? null
    : mixHexSrgb(activeTheme.tokens.textPrimary, 0.12, '#ffffff');

  const dot = oklchToHex(clampRange(L + 0.04, 0.54, 0.72), C, (H + 12) % 360);
  const tile1 = oklchToHex(clampRange(L, 0.50, 0.66), C, (H - 14 + 360) % 360);
  const tile2 = oklchToHex(clampRange(L - 0.06, 0.45, 0.62), C, (H + 18) % 360);
  const tile3 = oklchToHex(
    clampRange(L - 0.14, 0.39, 0.54),
    C * 0.92,
    (H - 6 + 360) % 360
  );
  const tile4 = oklchToHex(
    clampRange(L + 0.04, 0.55, 0.70),
    C * 0.88,
    (H + 28) % 360
  );

  return {
    contrast: activeTheme.contrast,
    bgStart,
    bgEnd,
    squircleBorder,
    inactiveTab,
    windowSurface,
    windowBorder,
    dot,
    tiles: [tile1, tile2, tile3, tile4],
  };
}

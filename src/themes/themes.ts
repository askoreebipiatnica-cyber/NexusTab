/**
 * Typed macOS Theme Registry & Accent / Contrast Token Engine for Nexus Tab.
 * Supports 10 curated themes (including real-time System Auto), macOS System Settings
 * accent color presets + custom color picker, and complete surface/text/border/widget tokens.
 */

import { composeWallpaperBackgroundImage } from './abstractPatterns';

export type ThemeId =
  | 'auto'
  | 'macos-light'
  | 'macos-dark'
  | 'amoled-obsidian'
  | 'nordic-frost'
  | 'sonoma-dusk'
  | 'evergreen'
  | 'midnight-indigo'
  | 'warm-paper'
  | 'graphite-mono';

export type ConcreteThemeId = Exclude<ThemeId, 'auto'>;

export type AccentPresetId =
  | 'theme'
  | 'blue'
  | 'purple'
  | 'pink'
  | 'red'
  | 'orange'
  | 'amber'
  | 'green'
  | 'graphite'
  | 'custom';

export type DesktopTextColorMode = 'auto' | 'light' | 'dark';

export interface ThemeTokens {
  bgWallpaper: string;
  surfaceModal: string;
  surfaceSidebar: string;
  surfaceCard: string;
  surfaceInput: string;
  surfaceHover: string;
  surfaceActive: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  borderSubtle: string;
  borderStrong: string;
  glassRgb: string;
  glassBgElevated: string;
  glassBorder: string;
  glassBorderSubtle: string;
  glassText: string;
  glassTextMuted: string;
  tileBg: string;
  tileBorder: string;
  tileShadow: string;
  panelShadow: string;
  accent: string;
  accentHover: string;
  accentSoft: string;
  accentContrast: string;
  accentText: string;
  desktopText: string;
  desktopTextMuted: string;
  desktopTextShadow: string;
  desktopControlBg: string;
  desktopControlHoverBg: string;
  calcBtnBg: string;
  calcBtnFnBg: string;
  calcBtnOpBg: string;
  scrollbarThumb: string;
}

export interface ThemeDefinition {
  id: ConcreteThemeId;
  contrast: 'light' | 'dark';
  defaultWallpaperId: string;
  wallpaperGradient: string;
  previewGradient: string;
  previewGlassBg: string;
  previewGlassBorder: string;
  previewTileBg: string;
  tokens: ThemeTokens;
}

export interface ThemeGalleryCardMeta {
  id: ThemeId;
  contrast: 'light' | 'dark' | 'auto';
  previewGradient: string;
  previewBackgroundImage: string;
  previewGlassBg: string;
  previewGlassBorder: string;
  previewTileBg: string;
  previewAccent: string;
}

export interface AccentPresetDefinition {
  id: Exclude<AccentPresetId, 'theme' | 'custom'>;
  color: string;
  hoverColor: string;
  softColor: string;
  contrastText: string;
}

export const THEME_IDS: ReadonlyArray<ThemeId> = [
  'auto',
  'macos-light',
  'macos-dark',
  'amoled-obsidian',
  'nordic-frost',
  'sonoma-dusk',
  'evergreen',
  'midnight-indigo',
  'warm-paper',
  'graphite-mono',
];

export const ACCENT_PRESET_IDS: ReadonlyArray<AccentPresetId> = [
  'theme',
  'blue',
  'purple',
  'pink',
  'red',
  'orange',
  'amber',
  'green',
  'graphite',
  'custom',
];

export const DESKTOP_TEXT_COLOR_MODES: ReadonlyArray<DesktopTextColorMode> = [
  'auto',
  'light',
  'dark',
];

export const ACCENT_PRESETS: ReadonlyArray<AccentPresetDefinition> = [
  {
    id: 'blue',
    color: '#007aff',
    hoverColor: '#0062cc',
    softColor: 'rgba(0, 122, 255, 0.18)',
    contrastText: '#ffffff',
  },
  {
    id: 'purple',
    color: '#8b5cf6',
    hoverColor: '#7c3aed',
    softColor: 'rgba(139, 92, 246, 0.18)',
    contrastText: '#ffffff',
  },
  {
    id: 'pink',
    color: '#ec4899',
    hoverColor: '#db2777',
    softColor: 'rgba(236, 72, 153, 0.18)',
    contrastText: '#ffffff',
  },
  {
    id: 'red',
    color: '#ef4444',
    hoverColor: '#dc2626',
    softColor: 'rgba(239, 68, 68, 0.18)',
    contrastText: '#ffffff',
  },
  {
    id: 'orange',
    color: '#f97316',
    hoverColor: '#ea580c',
    softColor: 'rgba(249, 115, 22, 0.18)',
    contrastText: '#ffffff',
  },
  {
    id: 'amber',
    color: '#f59e0b',
    hoverColor: '#d97706',
    softColor: 'rgba(245, 158, 11, 0.18)',
    contrastText: '#18181b',
  },
  {
    id: 'green',
    color: '#10b981',
    hoverColor: '#059669',
    softColor: 'rgba(16, 185, 129, 0.18)',
    contrastText: '#ffffff',
  },
  {
    id: 'graphite',
    color: '#64748b',
    hoverColor: '#475569',
    softColor: 'rgba(100, 116, 139, 0.20)',
    contrastText: '#ffffff',
  },
];

export const THEMES: Record<ConcreteThemeId, ThemeDefinition> = {
  'macos-light': {
    id: 'macos-light',
    contrast: 'light',
    defaultWallpaperId: 'sequoia-day',
    wallpaperGradient:
      'radial-gradient(circle at 18% 18%, #bae6fd 0%, transparent 48%), radial-gradient(circle at 82% 22%, #c7d2fe 0%, transparent 52%), radial-gradient(circle at 50% 85%, #fde68a 0%, transparent 58%), linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 48%, #ede9fe 100%)',
    previewGradient: 'linear-gradient(135deg, #e0f2fe 0%, #bae6fd 50%, #e0e7ff 100%)',
    previewGlassBg: 'rgba(255, 255, 255, 0.78)',
    previewGlassBorder: 'rgba(255, 255, 255, 0.85)',
    previewTileBg: 'rgba(15, 23, 42, 0.18)',
    tokens: {
      bgWallpaper:
        'radial-gradient(circle at 18% 18%, #bae6fd 0%, transparent 48%), radial-gradient(circle at 82% 22%, #c7d2fe 0%, transparent 52%), radial-gradient(circle at 50% 85%, #fde68a 0%, transparent 58%), linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 48%, #ede9fe 100%)',
      surfaceModal: 'rgba(248, 251, 255, 0.92)',
      surfaceSidebar: 'rgba(235, 243, 252, 0.84)',
      surfaceCard: 'rgba(255, 255, 255, 0.82)',
      surfaceInput: 'rgba(226, 236, 248, 0.78)',
      surfaceHover: 'rgba(15, 23, 42, 0.06)',
      surfaceActive: 'rgba(15, 23, 42, 0.11)',
      textPrimary: '#0f172a',
      textSecondary: '#334155',
      textMuted: '#64748b',
      borderSubtle: 'rgba(15, 23, 42, 0.09)',
      borderStrong: 'rgba(15, 23, 42, 0.16)',
      glassRgb: '255, 255, 255',
      glassBgElevated: 'rgba(248, 251, 255, 0.94)',
      glassBorder: 'rgba(15, 23, 42, 0.14)',
      glassBorderSubtle: 'rgba(15, 23, 42, 0.09)',
      glassText: '#0f172a',
      glassTextMuted: '#475569',
      tileBg: 'rgba(255, 255, 255, 0.88)',
      tileBorder: 'rgba(255, 255, 255, 0.80)',
      tileShadow:
        '0 10px 25px -5px rgba(15, 23, 42, 0.12), 0 4px 10px -2px rgba(15, 23, 42, 0.06)',
      panelShadow:
        '0 24px 48px -12px rgba(15, 23, 42, 0.18), 0 0 0 1px rgba(255, 255, 255, 0.65) inset',
      accent: '#007aff',
      accentHover: '#0062cc',
      accentSoft: 'rgba(0, 122, 255, 0.15)',
      accentContrast: '#ffffff',
      accentText: '#ffffff',
      desktopText: '#0f172a',
      desktopTextMuted: '#334155',
      desktopTextShadow:
        '0 1px 10px rgba(255, 255, 255, 0.85), 0 1px 2px rgba(255, 255, 255, 0.95)',
      desktopControlBg: 'rgba(15, 23, 42, 0.10)',
      desktopControlHoverBg: 'rgba(15, 23, 42, 0.18)',
      calcBtnBg: 'rgba(241, 245, 249, 0.94)',
      calcBtnFnBg: 'rgba(226, 232, 240, 0.95)',
      calcBtnOpBg: '#007aff',
      scrollbarThumb: 'rgba(100, 116, 139, 0.35)',
    },
  },
  'macos-dark': {
    id: 'macos-dark',
    contrast: 'dark',
    defaultWallpaperId: 'sequoia-twilight',
    wallpaperGradient:
      'radial-gradient(circle at 18% 20%, #3b82f6 0%, transparent 45%), radial-gradient(circle at 82% 24%, #6366f1 0%, transparent 50%), radial-gradient(circle at 50% 80%, #0f172a 0%, #020617 100%), linear-gradient(135deg, #0f172a 0%, #1e1b4b 52%, #090d16 100%)',
    previewGradient: 'linear-gradient(135deg, #3b82f6 0%, #4338ca 50%, #0f172a 100%)',
    previewGlassBg: 'rgba(24, 26, 34, 0.72)',
    previewGlassBorder: 'rgba(255, 255, 255, 0.24)',
    previewTileBg: 'rgba(255, 255, 255, 0.25)',
    tokens: {
      bgWallpaper:
        'radial-gradient(circle at 18% 20%, #3b82f6 0%, transparent 45%), radial-gradient(circle at 82% 24%, #6366f1 0%, transparent 50%), radial-gradient(circle at 50% 80%, #0f172a 0%, #020617 100%), linear-gradient(135deg, #0f172a 0%, #1e1b4b 52%, #090d16 100%)',
      surfaceModal: 'rgba(26, 29, 40, 0.92)',
      surfaceSidebar: 'rgba(18, 21, 30, 0.86)',
      surfaceCard: 'rgba(34, 38, 52, 0.78)',
      surfaceInput: 'rgba(15, 18, 26, 0.74)',
      surfaceHover: 'rgba(255, 255, 255, 0.08)',
      surfaceActive: 'rgba(255, 255, 255, 0.14)',
      textPrimary: '#f8fafc',
      textSecondary: '#cbd5e1',
      textMuted: '#94a3b8',
      borderSubtle: 'rgba(255, 255, 255, 0.10)',
      borderStrong: 'rgba(255, 255, 255, 0.18)',
      glassRgb: '24, 26, 34',
      glassBgElevated: 'rgba(28, 31, 42, 0.94)',
      glassBorder: 'rgba(255, 255, 255, 0.16)',
      glassBorderSubtle: 'rgba(255, 255, 255, 0.10)',
      glassText: '#f8fafc',
      glassTextMuted: '#94a3b8',
      tileBg: 'rgba(30, 34, 46, 0.78)',
      tileBorder: 'rgba(255, 255, 255, 0.18)',
      tileShadow:
        '0 12px 28px -6px rgba(0, 0, 0, 0.45), 0 4px 12px -2px rgba(0, 0, 0, 0.3)',
      panelShadow:
        '0 28px 60px -12px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.14) inset',
      accent: '#0a84ff',
      accentHover: '#409cff',
      accentSoft: 'rgba(10, 132, 255, 0.22)',
      accentContrast: '#ffffff',
      accentText: '#ffffff',
      desktopText: '#ffffff',
      desktopTextMuted: 'rgba(248, 250, 252, 0.85)',
      desktopTextShadow:
        '0 2px 10px rgba(0, 0, 0, 0.45), 0 1px 2px rgba(0, 0, 0, 0.6)',
      desktopControlBg: 'rgba(255, 255, 255, 0.15)',
      desktopControlHoverBg: 'rgba(255, 255, 255, 0.25)',
      calcBtnBg: 'rgba(45, 51, 69, 0.88)',
      calcBtnFnBg: 'rgba(62, 70, 92, 0.90)',
      calcBtnOpBg: '#0a84ff',
      scrollbarThumb: 'rgba(148, 163, 184, 0.35)',
    },
  },
  'amoled-obsidian': {
    id: 'amoled-obsidian',
    contrast: 'dark',
    defaultWallpaperId: 'amoled-obsidian',
    wallpaperGradient:
      'radial-gradient(circle at 50% 15%, rgba(56, 189, 248, 0.10) 0%, transparent 52%), radial-gradient(circle at 80% 80%, rgba(148, 163, 184, 0.06) 0%, transparent 50%), linear-gradient(180deg, #000000 0%, #030407 60%, #000000 100%)',
    previewGradient: 'linear-gradient(135deg, #000000 0%, #090d14 60%, #1e293b 100%)',
    previewGlassBg: 'rgba(10, 12, 16, 0.86)',
    previewGlassBorder: 'rgba(255, 255, 255, 0.18)',
    previewTileBg: 'rgba(255, 255, 255, 0.22)',
    tokens: {
      bgWallpaper:
        'radial-gradient(circle at 50% 15%, rgba(56, 189, 248, 0.10) 0%, transparent 52%), radial-gradient(circle at 80% 80%, rgba(148, 163, 184, 0.06) 0%, transparent 50%), linear-gradient(180deg, #000000 0%, #030407 60%, #000000 100%)',
      surfaceModal: 'rgba(6, 8, 12, 0.96)',
      surfaceSidebar: 'rgba(2, 3, 5, 0.96)',
      surfaceCard: 'rgba(13, 16, 23, 0.92)',
      surfaceInput: 'rgba(4, 6, 9, 0.94)',
      surfaceHover: 'rgba(56, 189, 248, 0.10)',
      surfaceActive: 'rgba(56, 189, 248, 0.16)',
      textPrimary: '#f8fafc',
      textSecondary: '#cbd5e1',
      textMuted: '#64748b',
      borderSubtle: 'rgba(255, 255, 255, 0.08)',
      borderStrong: 'rgba(56, 189, 248, 0.24)',
      glassRgb: '6, 7, 10',
      glassBgElevated: 'rgba(8, 10, 14, 0.97)',
      glassBorder: 'rgba(255, 255, 255, 0.13)',
      glassBorderSubtle: 'rgba(255, 255, 255, 0.08)',
      glassText: '#f8fafc',
      glassTextMuted: '#94a3b8',
      tileBg: 'rgba(11, 14, 20, 0.92)',
      tileBorder: 'rgba(255, 255, 255, 0.14)',
      tileShadow:
        '0 14px 32px -6px rgba(0, 0, 0, 0.85), 0 4px 12px -2px rgba(0, 0, 0, 0.65)',
      panelShadow:
        '0 30px 64px -12px rgba(0, 0, 0, 0.95), 0 0 0 1px rgba(255, 255, 255, 0.12) inset',
      accent: '#38bdf8',
      accentHover: '#7dd3fc',
      accentSoft: 'rgba(56, 189, 248, 0.20)',
      accentContrast: '#030712',
      accentText: '#030712',
      desktopText: '#ffffff',
      desktopTextMuted: 'rgba(226, 232, 240, 0.84)',
      desktopTextShadow:
        '0 2px 10px rgba(0, 0, 0, 0.75), 0 1px 2px rgba(0, 0, 0, 0.9)',
      desktopControlBg: 'rgba(255, 255, 255, 0.12)',
      desktopControlHoverBg: 'rgba(255, 255, 255, 0.22)',
      calcBtnBg: 'rgba(18, 22, 31, 0.95)',
      calcBtnFnBg: 'rgba(28, 35, 49, 0.95)',
      calcBtnOpBg: '#38bdf8',
      scrollbarThumb: 'rgba(56, 189, 248, 0.32)',
    },
  },
  'nordic-frost': {
    id: 'nordic-frost',
    contrast: 'dark',
    defaultWallpaperId: 'nordic-frost',
    wallpaperGradient:
      'radial-gradient(circle at 22% 20%, rgba(136, 192, 208, 0.28) 0%, transparent 50%), radial-gradient(circle at 80% 75%, rgba(129, 161, 193, 0.24) 0%, transparent 52%), linear-gradient(140deg, #2e3440 0%, #3b4252 52%, #242933 100%)',
    previewGradient: 'linear-gradient(135deg, #2e3440 0%, #434c5e 52%, #88c0d0 100%)',
    previewGlassBg: 'rgba(46, 52, 64, 0.76)',
    previewGlassBorder: 'rgba(216, 222, 233, 0.28)',
    previewTileBg: 'rgba(236, 239, 244, 0.25)',
    tokens: {
      bgWallpaper:
        'radial-gradient(circle at 22% 20%, rgba(136, 192, 208, 0.28) 0%, transparent 50%), radial-gradient(circle at 80% 75%, rgba(129, 161, 193, 0.24) 0%, transparent 52%), linear-gradient(140deg, #2e3440 0%, #3b4252 52%, #242933 100%)',
      surfaceModal: 'rgba(46, 52, 64, 0.94)',
      surfaceSidebar: 'rgba(38, 43, 54, 0.92)',
      surfaceCard: 'rgba(59, 66, 82, 0.85)',
      surfaceInput: 'rgba(35, 40, 50, 0.86)',
      surfaceHover: 'rgba(136, 192, 208, 0.14)',
      surfaceActive: 'rgba(136, 192, 208, 0.22)',
      textPrimary: '#eceff4',
      textSecondary: '#d8dee9',
      textMuted: '#9aa5b8',
      borderSubtle: 'rgba(216, 222, 233, 0.13)',
      borderStrong: 'rgba(136, 192, 208, 0.32)',
      glassRgb: '46, 52, 64',
      glassBgElevated: 'rgba(53, 60, 74, 0.95)',
      glassBorder: 'rgba(216, 222, 233, 0.20)',
      glassBorderSubtle: 'rgba(216, 222, 233, 0.12)',
      glassText: '#eceff4',
      glassTextMuted: '#d8dee9',
      tileBg: 'rgba(59, 66, 82, 0.84)',
      tileBorder: 'rgba(136, 192, 208, 0.28)',
      tileShadow:
        '0 12px 28px -6px rgba(15, 18, 24, 0.5), 0 4px 12px -2px rgba(15, 18, 24, 0.32)',
      panelShadow:
        '0 28px 56px -12px rgba(15, 18, 24, 0.65), 0 0 0 1px rgba(236, 239, 244, 0.16) inset',
      accent: '#88c0d0',
      accentHover: '#8fbcbb',
      accentSoft: 'rgba(136, 192, 208, 0.22)',
      accentContrast: '#1d212a',
      accentText: '#1d212a',
      desktopText: '#eceff4',
      desktopTextMuted: 'rgba(216, 222, 233, 0.88)',
      desktopTextShadow:
        '0 2px 10px rgba(15, 18, 24, 0.55), 0 1px 2px rgba(15, 18, 24, 0.7)',
      desktopControlBg: 'rgba(236, 239, 244, 0.14)',
      desktopControlHoverBg: 'rgba(236, 239, 244, 0.24)',
      calcBtnBg: 'rgba(67, 76, 94, 0.90)',
      calcBtnFnBg: 'rgba(76, 86, 106, 0.92)',
      calcBtnOpBg: '#88c0d0',
      scrollbarThumb: 'rgba(136, 192, 208, 0.36)',
    },
  },
  'sonoma-dusk': {
    id: 'sonoma-dusk',
    contrast: 'dark',
    defaultWallpaperId: 'sonoma-dusk',
    wallpaperGradient:
      'radial-gradient(circle at 20% 24%, rgba(251, 146, 60, 0.35) 0%, transparent 48%), radial-gradient(circle at 80% 30%, rgba(244, 63, 94, 0.28) 0%, transparent 50%), linear-gradient(145deg, #2a1829 0%, #3b1d38 48%, #1c1326 100%)',
    previewGradient: 'linear-gradient(135deg, #3b1d38 0%, #9d174d 50%, #fb923c 100%)',
    previewGlassBg: 'rgba(48, 30, 50, 0.76)',
    previewGlassBorder: 'rgba(253, 186, 116, 0.30)',
    previewTileBg: 'rgba(255, 247, 237, 0.26)',
    tokens: {
      bgWallpaper:
        'radial-gradient(circle at 20% 24%, rgba(251, 146, 60, 0.35) 0%, transparent 48%), radial-gradient(circle at 80% 30%, rgba(244, 63, 94, 0.28) 0%, transparent 50%), linear-gradient(145deg, #2a1829 0%, #3b1d38 48%, #1c1326 100%)',
      surfaceModal: 'rgba(46, 24, 45, 0.93)',
      surfaceSidebar: 'rgba(34, 17, 35, 0.91)',
      surfaceCard: 'rgba(61, 33, 59, 0.84)',
      surfaceInput: 'rgba(29, 14, 30, 0.85)',
      surfaceHover: 'rgba(251, 146, 60, 0.14)',
      surfaceActive: 'rgba(251, 146, 60, 0.22)',
      textPrimary: '#fff1f2',
      textSecondary: '#fbcfe8',
      textMuted: '#d8a4c0',
      borderSubtle: 'rgba(253, 186, 116, 0.14)',
      borderStrong: 'rgba(251, 146, 60, 0.32)',
      glassRgb: '42, 24, 41',
      glassBgElevated: 'rgba(50, 27, 49, 0.95)',
      glassBorder: 'rgba(253, 186, 116, 0.22)',
      glassBorderSubtle: 'rgba(253, 186, 116, 0.13)',
      glassText: '#fdf2f8',
      glassTextMuted: '#e2c2d3',
      tileBg: 'rgba(54, 30, 54, 0.82)',
      tileBorder: 'rgba(251, 146, 60, 0.26)',
      tileShadow:
        '0 12px 28px -6px rgba(15, 6, 16, 0.55), 0 4px 12px -2px rgba(15, 6, 16, 0.38)',
      panelShadow:
        '0 28px 60px -12px rgba(12, 5, 14, 0.72), 0 0 0 1px rgba(253, 186, 116, 0.18) inset',
      accent: '#f97316',
      accentHover: '#fb923c',
      accentSoft: 'rgba(249, 115, 22, 0.22)',
      accentContrast: '#ffffff',
      accentText: '#ffffff',
      desktopText: '#fff7ed',
      desktopTextMuted: 'rgba(254, 215, 170, 0.88)',
      desktopTextShadow:
        '0 2px 10px rgba(0, 0, 0, 0.5), 0 1px 2px rgba(0, 0, 0, 0.65)',
      desktopControlBg: 'rgba(255, 247, 237, 0.15)',
      desktopControlHoverBg: 'rgba(255, 247, 237, 0.25)',
      calcBtnBg: 'rgba(72, 39, 68, 0.88)',
      calcBtnFnBg: 'rgba(92, 48, 82, 0.90)',
      calcBtnOpBg: '#f97316',
      scrollbarThumb: 'rgba(251, 146, 60, 0.38)',
    },
  },
  evergreen: {
    id: 'evergreen',
    contrast: 'dark',
    defaultWallpaperId: 'evergreen-forest',
    wallpaperGradient:
      'radial-gradient(circle at 22% 22%, rgba(16, 185, 129, 0.22) 0%, transparent 48%), radial-gradient(circle at 80% 75%, rgba(52, 211, 153, 0.14) 0%, transparent 50%), linear-gradient(145deg, #111c18 0%, #1a2b24 52%, #0c1411 100%)',
    previewGradient: 'linear-gradient(135deg, #111c18 0%, #1f352c 55%, #10b981 100%)',
    previewGlassBg: 'rgba(22, 33, 28, 0.78)',
    previewGlassBorder: 'rgba(167, 243, 208, 0.26)',
    previewTileBg: 'rgba(236, 253, 245, 0.24)',
    tokens: {
      bgWallpaper:
        'radial-gradient(circle at 22% 22%, rgba(16, 185, 129, 0.22) 0%, transparent 48%), radial-gradient(circle at 80% 75%, rgba(52, 211, 153, 0.14) 0%, transparent 50%), linear-gradient(145deg, #111c18 0%, #1a2b24 52%, #0c1411 100%)',
      surfaceModal: 'rgba(18, 30, 25, 0.94)',
      surfaceSidebar: 'rgba(13, 22, 18, 0.92)',
      surfaceCard: 'rgba(26, 43, 36, 0.85)',
      surfaceInput: 'rgba(11, 19, 16, 0.86)',
      surfaceHover: 'rgba(16, 185, 129, 0.13)',
      surfaceActive: 'rgba(16, 185, 129, 0.22)',
      textPrimary: '#ecfdf5',
      textSecondary: '#a7f3d0',
      textMuted: '#6ee7b7',
      borderSubtle: 'rgba(167, 243, 208, 0.12)',
      borderStrong: 'rgba(16, 185, 129, 0.30)',
      glassRgb: '20, 33, 28',
      glassBgElevated: 'rgba(24, 39, 33, 0.95)',
      glassBorder: 'rgba(167, 243, 208, 0.19)',
      glassBorderSubtle: 'rgba(167, 243, 208, 0.11)',
      glassText: '#ecfdf5',
      glassTextMuted: '#a7cbbd',
      tileBg: 'rgba(26, 43, 36, 0.83)',
      tileBorder: 'rgba(110, 231, 183, 0.24)',
      tileShadow:
        '0 12px 28px -6px rgba(4, 12, 9, 0.55), 0 4px 12px -2px rgba(4, 12, 9, 0.35)',
      panelShadow:
        '0 28px 60px -12px rgba(4, 12, 9, 0.72), 0 0 0 1px rgba(167, 243, 208, 0.15) inset',
      accent: '#10b981',
      accentHover: '#34d399',
      accentSoft: 'rgba(16, 185, 129, 0.22)',
      accentContrast: '#042f1e',
      accentText: '#042f1e',
      desktopText: '#ecfdf5',
      desktopTextMuted: 'rgba(209, 250, 229, 0.85)',
      desktopTextShadow:
        '0 2px 10px rgba(0, 0, 0, 0.52), 0 1px 2px rgba(0, 0, 0, 0.68)',
      desktopControlBg: 'rgba(236, 253, 245, 0.14)',
      desktopControlHoverBg: 'rgba(236, 253, 245, 0.24)',
      calcBtnBg: 'rgba(32, 53, 44, 0.90)',
      calcBtnFnBg: 'rgba(42, 69, 57, 0.92)',
      calcBtnOpBg: '#10b981',
      scrollbarThumb: 'rgba(16, 185, 129, 0.35)',
    },
  },
  'midnight-indigo': {
    id: 'midnight-indigo',
    contrast: 'dark',
    defaultWallpaperId: 'midnight-indigo',
    wallpaperGradient:
      'radial-gradient(circle at 20% 20%, rgba(99, 102, 241, 0.26) 0%, transparent 48%), radial-gradient(circle at 80% 75%, rgba(56, 189, 248, 0.18) 0%, transparent 50%), linear-gradient(140deg, #0d1026 0%, #171b3a 52%, #080a18 100%)',
    previewGradient: 'linear-gradient(135deg, #0d1026 0%, #1e1b4b 55%, #6366f1 100%)',
    previewGlassBg: 'rgba(20, 23, 46, 0.78)',
    previewGlassBorder: 'rgba(165, 180, 252, 0.26)',
    previewTileBg: 'rgba(238, 242, 255, 0.25)',
    tokens: {
      bgWallpaper:
        'radial-gradient(circle at 20% 20%, rgba(99, 102, 241, 0.26) 0%, transparent 48%), radial-gradient(circle at 80% 75%, rgba(56, 189, 248, 0.18) 0%, transparent 50%), linear-gradient(140deg, #0d1026 0%, #171b3a 52%, #080a18 100%)',
      surfaceModal: 'rgba(19, 22, 48, 0.94)',
      surfaceSidebar: 'rgba(13, 15, 35, 0.92)',
      surfaceCard: 'rgba(28, 32, 66, 0.85)',
      surfaceInput: 'rgba(12, 14, 32, 0.88)',
      surfaceHover: 'rgba(99, 102, 241, 0.14)',
      surfaceActive: 'rgba(99, 102, 241, 0.24)',
      textPrimary: '#eef2ff',
      textSecondary: '#c7d2fe',
      textMuted: '#818cf8',
      borderSubtle: 'rgba(165, 180, 252, 0.13)',
      borderStrong: 'rgba(129, 140, 248, 0.30)',
      glassRgb: '20, 23, 48',
      glassBgElevated: 'rgba(24, 28, 56, 0.95)',
      glassBorder: 'rgba(165, 180, 252, 0.20)',
      glassBorderSubtle: 'rgba(165, 180, 252, 0.11)',
      glassText: '#eef2ff',
      glassTextMuted: '#a5b4fc',
      tileBg: 'rgba(27, 31, 62, 0.83)',
      tileBorder: 'rgba(129, 140, 248, 0.25)',
      tileShadow:
        '0 12px 28px -6px rgba(5, 6, 18, 0.58), 0 4px 12px -2px rgba(5, 6, 18, 0.38)',
      panelShadow:
        '0 28px 60px -12px rgba(5, 6, 18, 0.75), 0 0 0 1px rgba(165, 180, 252, 0.16) inset',
      accent: '#6366f1',
      accentHover: '#818cf8',
      accentSoft: 'rgba(99, 102, 241, 0.24)',
      accentContrast: '#ffffff',
      accentText: '#ffffff',
      desktopText: '#eef2ff',
      desktopTextMuted: 'rgba(224, 231, 255, 0.86)',
      desktopTextShadow:
        '0 2px 10px rgba(0, 0, 0, 0.55), 0 1px 2px rgba(0, 0, 0, 0.7)',
      desktopControlBg: 'rgba(238, 242, 255, 0.14)',
      desktopControlHoverBg: 'rgba(238, 242, 255, 0.24)',
      calcBtnBg: 'rgba(34, 39, 78, 0.90)',
      calcBtnFnBg: 'rgba(46, 52, 100, 0.92)',
      calcBtnOpBg: '#6366f1',
      scrollbarThumb: 'rgba(129, 140, 248, 0.36)',
    },
  },
  'warm-paper': {
    id: 'warm-paper',
    contrast: 'light',
    defaultWallpaperId: 'warm-paper',
    wallpaperGradient:
      'radial-gradient(circle at 20% 20%, rgba(234, 179, 8, 0.16) 0%, transparent 50%), radial-gradient(circle at 82% 75%, rgba(200, 90, 50, 0.14) 0%, transparent 52%), linear-gradient(135deg, #f7f2e7 0%, #efe6d5 52%, #e6d7c3 100%)',
    previewGradient: 'linear-gradient(135deg, #f7f2e7 0%, #e6d7c3 60%, #c85a32 100%)',
    previewGlassBg: 'rgba(253, 250, 243, 0.84)',
    previewGlassBorder: 'rgba(120, 93, 72, 0.28)',
    previewTileBg: 'rgba(44, 34, 30, 0.20)',
    tokens: {
      bgWallpaper:
        'radial-gradient(circle at 20% 20%, rgba(234, 179, 8, 0.16) 0%, transparent 50%), radial-gradient(circle at 82% 75%, rgba(200, 90, 50, 0.14) 0%, transparent 52%), linear-gradient(135deg, #f7f2e7 0%, #efe6d5 52%, #e6d7c3 100%)',
      surfaceModal: 'rgba(250, 244, 232, 0.95)',
      surfaceSidebar: 'rgba(241, 231, 214, 0.92)',
      surfaceCard: 'rgba(254, 250, 242, 0.88)',
      surfaceInput: 'rgba(235, 223, 203, 0.84)',
      surfaceHover: 'rgba(92, 64, 46, 0.08)',
      surfaceActive: 'rgba(92, 64, 46, 0.14)',
      textPrimary: '#2c221e',
      textSecondary: '#5c4b42',
      textMuted: '#8a7568',
      borderSubtle: 'rgba(120, 93, 72, 0.14)',
      borderStrong: 'rgba(120, 93, 72, 0.26)',
      glassRgb: '250, 244, 232',
      glassBgElevated: 'rgba(252, 247, 237, 0.96)',
      glassBorder: 'rgba(120, 93, 72, 0.22)',
      glassBorderSubtle: 'rgba(120, 93, 72, 0.13)',
      glassText: '#2c221e',
      glassTextMuted: '#6e5d53',
      tileBg: 'rgba(253, 250, 243, 0.90)',
      tileBorder: 'rgba(180, 150, 125, 0.32)',
      tileShadow:
        '0 10px 24px -5px rgba(68, 48, 34, 0.12), 0 4px 10px -2px rgba(68, 48, 34, 0.07)',
      panelShadow:
        '0 24px 48px -12px rgba(68, 48, 34, 0.20), 0 0 0 1px rgba(255, 252, 245, 0.72) inset',
      accent: '#c85a32',
      accentHover: '#b04a25',
      accentSoft: 'rgba(200, 90, 50, 0.16)',
      accentContrast: '#ffffff',
      accentText: '#ffffff',
      desktopText: '#2c221e',
      desktopTextMuted: '#5c4b42',
      desktopTextShadow:
        '0 1px 10px rgba(255, 251, 242, 0.88), 0 1px 2px rgba(255, 251, 242, 0.96)',
      desktopControlBg: 'rgba(44, 34, 30, 0.10)',
      desktopControlHoverBg: 'rgba(44, 34, 30, 0.18)',
      calcBtnBg: 'rgba(242, 233, 217, 0.95)',
      calcBtnFnBg: 'rgba(229, 216, 195, 0.96)',
      calcBtnOpBg: '#c85a32',
      scrollbarThumb: 'rgba(140, 109, 86, 0.38)',
    },
  },
  'graphite-mono': {
    id: 'graphite-mono',
    contrast: 'dark',
    defaultWallpaperId: 'cupertino-slate',
    wallpaperGradient:
      'radial-gradient(circle at 25% 22%, rgba(113, 113, 122, 0.24) 0%, transparent 50%), radial-gradient(circle at 80% 78%, rgba(63, 63, 70, 0.24) 0%, transparent 50%), linear-gradient(145deg, #18181b 0%, #27272a 50%, #09090b 100%)',
    previewGradient: 'linear-gradient(135deg, #18181b 0%, #3f3f46 55%, #d4d4d8 100%)',
    previewGlassBg: 'rgba(24, 24, 27, 0.82)',
    previewGlassBorder: 'rgba(255, 255, 255, 0.24)',
    previewTileBg: 'rgba(250, 250, 250, 0.25)',
    tokens: {
      bgWallpaper:
        'radial-gradient(circle at 25% 22%, rgba(113, 113, 122, 0.24) 0%, transparent 50%), radial-gradient(circle at 80% 78%, rgba(63, 63, 70, 0.24) 0%, transparent 50%), linear-gradient(145deg, #18181b 0%, #27272a 50%, #09090b 100%)',
      surfaceModal: 'rgba(24, 24, 27, 0.95)',
      surfaceSidebar: 'rgba(17, 17, 19, 0.93)',
      surfaceCard: 'rgba(36, 36, 40, 0.86)',
      surfaceInput: 'rgba(15, 15, 17, 0.88)',
      surfaceHover: 'rgba(228, 228, 231, 0.10)',
      surfaceActive: 'rgba(228, 228, 231, 0.18)',
      textPrimary: '#fafafa',
      textSecondary: '#d4d4d8',
      textMuted: '#a1a1aa',
      borderSubtle: 'rgba(255, 255, 255, 0.10)',
      borderStrong: 'rgba(228, 228, 231, 0.24)',
      glassRgb: '24, 24, 27',
      glassBgElevated: 'rgba(30, 30, 34, 0.95)',
      glassBorder: 'rgba(255, 255, 255, 0.17)',
      glassBorderSubtle: 'rgba(255, 255, 255, 0.10)',
      glassText: '#fafafa',
      glassTextMuted: '#a1a1aa',
      tileBg: 'rgba(34, 34, 38, 0.84)',
      tileBorder: 'rgba(255, 255, 255, 0.18)',
      tileShadow:
        '0 12px 28px -6px rgba(0, 0, 0, 0.55), 0 4px 12px -2px rgba(0, 0, 0, 0.35)',
      panelShadow:
        '0 28px 60px -12px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(255, 255, 255, 0.14) inset',
      accent: '#e4e4e7',
      accentHover: '#ffffff',
      accentSoft: 'rgba(228, 228, 231, 0.18)',
      accentContrast: '#18181b',
      accentText: '#18181b',
      desktopText: '#fafafa',
      desktopTextMuted: 'rgba(228, 228, 231, 0.85)',
      desktopTextShadow:
        '0 2px 10px rgba(0, 0, 0, 0.55), 0 1px 2px rgba(0, 0, 0, 0.7)',
      desktopControlBg: 'rgba(250, 250, 250, 0.14)',
      desktopControlHoverBg: 'rgba(250, 250, 250, 0.24)',
      calcBtnBg: 'rgba(44, 44, 49, 0.92)',
      calcBtnFnBg: 'rgba(63, 63, 70, 0.94)',
      calcBtnOpBg: '#e4e4e7',
      scrollbarThumb: 'rgba(161, 161, 170, 0.36)',
    },
  },
};

export const THEME_GALLERY_CARDS: ReadonlyArray<ThemeGalleryCardMeta> = [
  {
    id: 'auto',
    contrast: 'auto',
    previewGradient:
      'linear-gradient(135deg, #e0f2fe 0%, #bae6fd 48%, #1e1b4b 52%, #0f172a 100%)',
    previewBackgroundImage: composeWallpaperBackgroundImage({
      baseGradient:
        'linear-gradient(135deg, #e0f2fe 0%, #bae6fd 48%, #1e1b4b 52%, #0f172a 100%)',
      abstractId: 'auto',
      contrast: 'dark',
      intensity: 'vivid',
    }),
    previewGlassBg: 'rgba(255, 255, 255, 0.35)',
    previewGlassBorder: 'rgba(255, 255, 255, 0.45)',
    previewTileBg: 'rgba(255, 255, 255, 0.42)',
    previewAccent: '#007aff',
  },
  ...Object.values(THEMES).map((theme) => ({
    id: theme.id,
    contrast: theme.contrast,
    previewGradient: theme.previewGradient,
    previewBackgroundImage: composeWallpaperBackgroundImage({
      baseGradient: theme.previewGradient,
      abstractId: theme.id,
      contrast: theme.contrast,
      intensity: 'vivid',
    }),
    previewGlassBg: theme.previewGlassBg,
    previewGlassBorder: theme.previewGlassBorder,
    previewTileBg: theme.previewTileBg,
    previewAccent: theme.tokens.accent,
  })),
];

/**
 * Normalize raw/legacy theme identifier (`'light'`, `'dark'`, or one of the 10 theme IDs)
 * into a valid `ThemeId`.
 */
export function normalizeThemeId(
  raw: unknown,
  fallback: ThemeId = 'macos-dark'
): ThemeId {
  if (raw === 'light') return 'macos-light';
  if (raw === 'dark') return 'macos-dark';
  if (typeof raw === 'string' && THEME_IDS.includes(raw as ThemeId)) {
    return raw as ThemeId;
  }
  return fallback;
}

/**
 * Resolve `'auto'` theme to either `'macos-dark'` or `'macos-light'` based on `prefersDark`.
 */
export function resolveConcreteTheme(
  themeId: ThemeId,
  prefersDark: boolean
): ThemeDefinition {
  if (themeId === 'auto') {
    return prefersDark ? THEMES['macos-dark'] : THEMES['macos-light'];
  }
  return THEMES[themeId] ?? THEMES['macos-dark'];
}

/**
 * Parse a 3-digit or 6-digit hex color into `[r, g, b]`, or return `null` if invalid.
 */
export function parseHexRgb(hex: string): [number, number, number] | null {
  if (typeof hex !== 'string') return null;
  const cleaned = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const r = parseInt(cleaned[0] + cleaned[0], 16);
    const g = parseInt(cleaned[1] + cleaned[1], 16);
    const b = parseInt(cleaned[2] + cleaned[2], 16);
    return [r, g, b];
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    const r = parseInt(cleaned.slice(0, 2), 16);
    const g = parseInt(cleaned.slice(2, 4), 16);
    const b = parseInt(cleaned.slice(4, 6), 16);
    return [r, g, b];
  }
  return null;
}

/**
 * Compute readable contrast text (`#0f172a` or `#ffffff`) for any hex background color.
 */
export function getContrastTextForHex(hex: string): string {
  const rgb = parseHexRgb(hex);
  if (!rgb) return '#ffffff';
  const [r, g, b] = rgb;
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 165 ? '#0f172a' : '#ffffff';
}

/**
 * Resolve `--accent`, `--accent-hover`, `--accent-soft`, `--accent-contrast`, and `--accent-text`
 * tokens given the active theme, accent preset, and custom hex color.
 */
export function resolveAccentTokens(
  theme: ThemeDefinition,
  accentColor: AccentPresetId,
  customAccentColor: string
): {
  accent: string;
  accentHover: string;
  accentSoft: string;
  accentContrast: string;
  accentText: string;
} {
  if (accentColor === 'theme') {
    return {
      accent: theme.tokens.accent,
      accentHover: theme.tokens.accentHover,
      accentSoft: theme.tokens.accentSoft,
      accentContrast: theme.tokens.accentContrast,
      accentText: theme.tokens.accentContrast,
    };
  }

  if (accentColor === 'custom') {
    const rgb = parseHexRgb(customAccentColor);
    if (rgb) {
      const [r, g, b] = rgb;
      const hexNormalized = `#${r.toString(16).padStart(2, '0')}${g
        .toString(16)
        .padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
      const brighten = (c: number) => Math.min(255, Math.round(c + (255 - c) * 0.16));
      const hoverHex = `#${brighten(r).toString(16).padStart(2, '0')}${brighten(g)
        .toString(16)
        .padStart(2, '0')}${brighten(b).toString(16).padStart(2, '0')}`;
      const contrast = getContrastTextForHex(hexNormalized);
      return {
        accent: hexNormalized,
        accentHover: hoverHex,
        accentSoft: `rgba(${r}, ${g}, ${b}, 0.20)`,
        accentContrast: contrast,
        accentText: contrast,
      };
    }
  }

  const preset = ACCENT_PRESETS.find((p) => p.id === accentColor);
  if (preset) {
    return {
      accent: preset.color,
      accentHover: preset.hoverColor,
      accentSoft: preset.softColor,
      accentContrast: preset.contrastText,
      accentText: preset.contrastText,
    };
  }

  return {
    accent: theme.tokens.accent,
    accentHover: theme.tokens.accentHover,
    accentSoft: theme.tokens.accentSoft,
    accentContrast: theme.tokens.accentContrast,
    accentText: theme.tokens.accentContrast,
  };
}

const LIGHT_WALLPAPER_IDS: ReadonlySet<string> = new Set([
  'sequoia-day',
  'warm-paper',
]);

/**
 * Resolve desktop overlay text tokens (`--desktop-text`, `--desktop-text-muted`,
 * `--desktop-text-shadow`, `--desktop-control-bg`, `--desktop-control-hover-bg`)
 * for transparent elements (WeatherWidget, Nexus Tab logo, Speed Dial tile labels).
 */
export function resolveDesktopTextTokens(params: {
  theme: ThemeDefinition;
  desktopTextColorMode: DesktopTextColorMode;
  wallpaperType: 'gradient' | 'solid' | 'custom';
  wallpaperId: string;
  solidColor: string;
  syncWallpaperWithTheme: boolean;
}): {
  desktopText: string;
  desktopTextMuted: string;
  desktopTextShadow: string;
  desktopControlBg: string;
  desktopControlHoverBg: string;
} {
  const {
    theme,
    desktopTextColorMode,
    wallpaperType,
    wallpaperId,
    solidColor,
    syncWallpaperWithTheme,
  } = params;

  const darkTextOnLightWallpaper = {
    desktopText: theme.contrast === 'light' ? theme.tokens.desktopText : '#0f172a',
    desktopTextMuted:
      theme.contrast === 'light' ? theme.tokens.desktopTextMuted : '#334155',
    desktopTextShadow:
      theme.contrast === 'light'
        ? theme.tokens.desktopTextShadow
        : '0 1px 10px rgba(255, 255, 255, 0.85), 0 1px 2px rgba(255, 255, 255, 0.95)',
    desktopControlBg: 'rgba(15, 23, 42, 0.10)',
    desktopControlHoverBg: 'rgba(15, 23, 42, 0.18)',
  };

  const lightTextOnDarkWallpaper = {
    desktopText: theme.contrast === 'dark' ? theme.tokens.desktopText : '#ffffff',
    desktopTextMuted:
      theme.contrast === 'dark'
        ? theme.tokens.desktopTextMuted
        : 'rgba(248, 250, 252, 0.85)',
    desktopTextShadow:
      theme.contrast === 'dark'
        ? theme.tokens.desktopTextShadow
        : '0 2px 10px rgba(0, 0, 0, 0.45), 0 1px 2px rgba(0, 0, 0, 0.6)',
    desktopControlBg: 'rgba(255, 255, 255, 0.15)',
    desktopControlHoverBg: 'rgba(255, 255, 255, 0.25)',
  };

  if (desktopTextColorMode === 'dark') {
    return darkTextOnLightWallpaper;
  }
  if (desktopTextColorMode === 'light') {
    return lightTextOnDarkWallpaper;
  }

  if (wallpaperType === 'custom') {
    return lightTextOnDarkWallpaper;
  }

  if (wallpaperType === 'solid' && !syncWallpaperWithTheme) {
    const rgb = parseHexRgb(solidColor);
    if (rgb) {
      const yiq = (rgb[0] * 299 + rgb[1] * 587 + rgb[2] * 114) / 1000;
      return yiq >= 155 ? darkTextOnLightWallpaper : lightTextOnDarkWallpaper;
    }
  }

  if (syncWallpaperWithTheme) {
    return theme.contrast === 'light'
      ? darkTextOnLightWallpaper
      : lightTextOnDarkWallpaper;
  }

  return LIGHT_WALLPAPER_IDS.has(wallpaperId)
    ? darkTextOnLightWallpaper
    : lightTextOnDarkWallpaper;
}

export interface ThemeAssignableSettings {
  theme: ThemeId;
  accentColor: AccentPresetId;
  desktopTextColorMode: DesktopTextColorMode;
  syncWallpaperWithTheme: boolean;
  wallpaperType: 'gradient' | 'solid' | 'custom';
  wallpaperId: string;
  solidColor: string;
  customWallpaperDataUrl?: string;
}

/**
 * Pure helper that applies an atomic theme switch or settings partial to a settings object.
 * When `partial.theme` is provided, resets wallpaper, accent, and desktop text contrast
 * to the selected theme's native preset so a single click transforms the entire UI.
 */
export function applyAtomicThemeSettings<T extends ThemeAssignableSettings>(
  prevSettings: T,
  partial: Partial<T>,
  systemPrefersDark: boolean
): T {
  const nextSettings: T = {
    ...prevSettings,
    ...partial,
  };

  if (partial.theme !== undefined) {
    const resolvedNextTheme = resolveConcreteTheme(nextSettings.theme, systemPrefersDark);
    if (partial.accentColor === undefined) {
      nextSettings.accentColor = 'theme';
    }
    if (partial.desktopTextColorMode === undefined) {
      nextSettings.desktopTextColorMode = 'auto';
    }
    nextSettings.syncWallpaperWithTheme = true;
    nextSettings.wallpaperType = 'gradient';
    nextSettings.wallpaperId = resolvedNextTheme.defaultWallpaperId;
    nextSettings.customWallpaperDataUrl = undefined;
    return nextSettings;
  }

  const manualWallpaperChange =
    partial.wallpaperType !== undefined ||
    partial.wallpaperId !== undefined ||
    partial.solidColor !== undefined ||
    partial.customWallpaperDataUrl !== undefined;

  if (manualWallpaperChange && partial.syncWallpaperWithTheme === undefined) {
    nextSettings.syncWallpaperWithTheme = false;
  }

  if (
    partial.syncWallpaperWithTheme === true &&
    !prevSettings.syncWallpaperWithTheme &&
    nextSettings.wallpaperType !== 'custom'
  ) {
    const resolvedNextTheme = resolveConcreteTheme(nextSettings.theme, systemPrefersDark);
    nextSettings.wallpaperType = 'gradient';
    nextSettings.wallpaperId = resolvedNextTheme.defaultWallpaperId;
  }

  return nextSettings;
}


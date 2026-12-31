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
      'radial-gradient(64% 58% at 14% 14%, rgba(125, 211, 252, 0.56) 0%, transparent 66%), radial-gradient(58% 54% at 86% 18%, rgba(165, 180, 252, 0.50) 0%, transparent 64%), radial-gradient(52% 48% at 74% 82%, rgba(167, 243, 208, 0.34) 0%, transparent 64%), radial-gradient(56% 50% at 24% 84%, rgba(253, 230, 138, 0.36) 0%, transparent 64%), linear-gradient(135deg, #f2f8ff 0%, #e4f1fe 46%, #efeafe 100%)',
    previewGradient:
      'radial-gradient(70% 70% at 18% 20%, #bae6fd 0%, transparent 68%), radial-gradient(65% 65% at 85% 24%, #c7d2fe 0%, transparent 66%), radial-gradient(60% 60% at 62% 85%, #d1fae5 0%, transparent 66%), linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 50%, #ede9fe 100%)',
    previewGlassBg: 'rgba(255, 255, 255, 0.62)',
    previewGlassBorder: 'rgba(255, 255, 255, 0.78)',
    previewTileBg: 'rgba(15, 23, 42, 0.14)',
    tokens: {
      bgWallpaper:
        'radial-gradient(64% 58% at 14% 14%, rgba(125, 211, 252, 0.56) 0%, transparent 66%), radial-gradient(58% 54% at 86% 18%, rgba(165, 180, 252, 0.50) 0%, transparent 64%), radial-gradient(52% 48% at 74% 82%, rgba(167, 243, 208, 0.34) 0%, transparent 64%), radial-gradient(56% 50% at 24% 84%, rgba(253, 230, 138, 0.36) 0%, transparent 64%), linear-gradient(135deg, #f2f8ff 0%, #e4f1fe 46%, #efeafe 100%)',
      surfaceModal: 'rgba(248, 251, 255, 0.90)',
      surfaceSidebar: 'rgba(241, 246, 252, 0.84)',
      surfaceCard: 'rgba(255, 255, 255, 0.72)',
      surfaceInput: 'rgba(15, 23, 42, 0.05)',
      surfaceHover: 'rgba(15, 23, 42, 0.05)',
      surfaceActive: 'rgba(15, 23, 42, 0.09)',
      textPrimary: '#0f172a',
      textSecondary: '#334155',
      textMuted: '#64748b',
      borderSubtle: 'rgba(15, 23, 42, 0.08)',
      borderStrong: 'rgba(15, 23, 42, 0.14)',
      glassRgb: '255, 255, 255',
      glassBgElevated: 'rgba(250, 252, 255, 0.92)',
      glassBorder: 'rgba(255, 255, 255, 0.72)',
      glassBorderSubtle: 'rgba(15, 23, 42, 0.08)',
      glassText: '#0f172a',
      glassTextMuted: '#475569',
      tileBg: 'rgba(255, 255, 255, 0.62)',
      tileBorder: 'rgba(255, 255, 255, 0.75)',
      tileShadow:
        '0 10px 24px -8px rgba(15, 23, 42, 0.12), 0 2px 8px -2px rgba(15, 23, 42, 0.06)',
      panelShadow:
        '0 18px 42px -12px rgba(15, 23, 42, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.90)',
      accent: '#007aff',
      accentHover: '#0062cc',
      accentSoft: 'rgba(0, 122, 255, 0.14)',
      accentContrast: '#ffffff',
      accentText: '#ffffff',
      desktopText: '#0f172a',
      desktopTextMuted: 'rgba(15, 23, 42, 0.62)',
      desktopTextShadow: '0 1px 3px rgba(255, 255, 255, 0.70)',
      desktopControlBg: 'rgba(255, 255, 255, 0.44)',
      desktopControlHoverBg: 'rgba(255, 255, 255, 0.68)',
      calcBtnBg: 'rgba(241, 245, 249, 0.88)',
      calcBtnFnBg: 'rgba(226, 232, 240, 0.90)',
      calcBtnOpBg: '#007aff',
      scrollbarThumb: 'rgba(100, 116, 139, 0.28)',
    },
  },
  'macos-dark': {
    id: 'macos-dark',
    contrast: 'dark',
    defaultWallpaperId: 'sequoia-twilight',
    wallpaperGradient:
      'radial-gradient(62% 54% at 15% 18%, rgba(59, 130, 246, 0.44) 0%, transparent 64%), radial-gradient(58% 52% at 84% 16%, rgba(99, 102, 241, 0.40) 0%, transparent 64%), radial-gradient(54% 46% at 54% 44%, rgba(56, 189, 248, 0.16) 0%, transparent 68%), radial-gradient(60% 52% at 78% 86%, rgba(79, 70, 229, 0.22) 0%, transparent 64%), linear-gradient(145deg, #0b1224 0%, #161b3e 48%, #070b15 100%)',
    previewGradient:
      'radial-gradient(70% 70% at 18% 22%, rgba(59, 130, 246, 0.78) 0%, transparent 66%), radial-gradient(68% 64% at 84% 24%, rgba(99, 102, 241, 0.72) 0%, transparent 66%), radial-gradient(58% 52% at 54% 82%, rgba(56, 189, 248, 0.28) 0%, transparent 68%), linear-gradient(145deg, #0b1224 0%, #1e1b4b 54%, #070b15 100%)',
    previewGlassBg: 'rgba(18, 22, 34, 0.56)',
    previewGlassBorder: 'rgba(255, 255, 255, 0.22)',
    previewTileBg: 'rgba(255, 255, 255, 0.16)',
    tokens: {
      bgWallpaper:
        'radial-gradient(62% 54% at 15% 18%, rgba(59, 130, 246, 0.44) 0%, transparent 64%), radial-gradient(58% 52% at 84% 16%, rgba(99, 102, 241, 0.40) 0%, transparent 64%), radial-gradient(54% 46% at 54% 44%, rgba(56, 189, 248, 0.16) 0%, transparent 68%), radial-gradient(60% 52% at 78% 86%, rgba(79, 70, 229, 0.22) 0%, transparent 64%), linear-gradient(145deg, #0b1224 0%, #161b3e 48%, #070b15 100%)',
      surfaceModal: 'rgba(22, 26, 38, 0.88)',
      surfaceSidebar: 'rgba(16, 19, 28, 0.84)',
      surfaceCard: 'rgba(255, 255, 255, 0.06)',
      surfaceInput: 'rgba(12, 15, 24, 0.58)',
      surfaceHover: 'rgba(255, 255, 255, 0.07)',
      surfaceActive: 'rgba(255, 255, 255, 0.12)',
      textPrimary: '#f8fafc',
      textSecondary: 'rgba(241, 245, 249, 0.80)',
      textMuted: 'rgba(203, 213, 225, 0.58)',
      borderSubtle: 'rgba(255, 255, 255, 0.09)',
      borderStrong: 'rgba(255, 255, 255, 0.15)',
      glassRgb: '18, 22, 34',
      glassBgElevated: 'rgba(22, 26, 38, 0.90)',
      glassBorder: 'rgba(255, 255, 255, 0.18)',
      glassBorderSubtle: 'rgba(255, 255, 255, 0.10)',
      glassText: '#f8fafc',
      glassTextMuted: 'rgba(203, 213, 225, 0.68)',
      tileBg: 'rgba(255, 255, 255, 0.08)',
      tileBorder: 'rgba(255, 255, 255, 0.14)',
      tileShadow:
        '0 12px 28px -8px rgba(0, 0, 0, 0.38), 0 3px 10px -2px rgba(0, 0, 0, 0.22)',
      panelShadow:
        '0 18px 44px -12px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.22)',
      accent: '#0a84ff',
      accentHover: '#409cff',
      accentSoft: 'rgba(10, 132, 255, 0.22)',
      accentContrast: '#ffffff',
      accentText: '#ffffff',
      desktopText: '#f8fafc',
      desktopTextMuted: 'rgba(241, 245, 249, 0.66)',
      desktopTextShadow: '0 1px 5px rgba(0, 0, 0, 0.34)',
      desktopControlBg: 'rgba(255, 255, 255, 0.08)',
      desktopControlHoverBg: 'rgba(255, 255, 255, 0.15)',
      calcBtnBg: 'rgba(255, 255, 255, 0.09)',
      calcBtnFnBg: 'rgba(255, 255, 255, 0.15)',
      calcBtnOpBg: '#0a84ff',
      scrollbarThumb: 'rgba(148, 163, 184, 0.30)',
    },
  },
  'amoled-obsidian': {
    id: 'amoled-obsidian',
    contrast: 'dark',
    defaultWallpaperId: 'amoled-obsidian',
    wallpaperGradient:
      'radial-gradient(64% 46% at 24% 12%, rgba(56, 189, 248, 0.14) 0%, transparent 66%), radial-gradient(56% 48% at 78% 18%, rgba(99, 102, 241, 0.11) 0%, transparent 64%), radial-gradient(58% 42% at 62% 88%, rgba(148, 163, 184, 0.08) 0%, transparent 64%), linear-gradient(180deg, #000000 0%, #03050a 56%, #000000 100%)',
    previewGradient:
      'radial-gradient(72% 58% at 24% 18%, rgba(56, 189, 248, 0.28) 0%, transparent 66%), radial-gradient(62% 56% at 80% 78%, rgba(99, 102, 241, 0.22) 0%, transparent 66%), linear-gradient(135deg, #000000 0%, #070b14 60%, #000000 100%)',
    previewGlassBg: 'rgba(10, 12, 16, 0.64)',
    previewGlassBorder: 'rgba(255, 255, 255, 0.18)',
    previewTileBg: 'rgba(255, 255, 255, 0.14)',
    tokens: {
      bgWallpaper:
        'radial-gradient(64% 46% at 24% 12%, rgba(56, 189, 248, 0.14) 0%, transparent 66%), radial-gradient(56% 48% at 78% 18%, rgba(99, 102, 241, 0.11) 0%, transparent 64%), radial-gradient(58% 42% at 62% 88%, rgba(148, 163, 184, 0.08) 0%, transparent 64%), linear-gradient(180deg, #000000 0%, #03050a 56%, #000000 100%)',
      surfaceModal: 'rgba(8, 10, 14, 0.94)',
      surfaceSidebar: 'rgba(4, 5, 8, 0.94)',
      surfaceCard: 'rgba(255, 255, 255, 0.04)',
      surfaceInput: 'rgba(255, 255, 255, 0.05)',
      surfaceHover: 'rgba(255, 255, 255, 0.07)',
      surfaceActive: 'rgba(255, 255, 255, 0.12)',
      textPrimary: '#f8fafc',
      textSecondary: 'rgba(226, 232, 240, 0.78)',
      textMuted: 'rgba(148, 163, 184, 0.62)',
      borderSubtle: 'rgba(255, 255, 255, 0.08)',
      borderStrong: 'rgba(255, 255, 255, 0.14)',
      glassRgb: '8, 10, 14',
      glassBgElevated: 'rgba(10, 12, 17, 0.95)',
      glassBorder: 'rgba(255, 255, 255, 0.14)',
      glassBorderSubtle: 'rgba(255, 255, 255, 0.08)',
      glassText: '#f8fafc',
      glassTextMuted: 'rgba(148, 163, 184, 0.72)',
      tileBg: 'rgba(255, 255, 255, 0.06)',
      tileBorder: 'rgba(255, 255, 255, 0.12)',
      tileShadow:
        '0 14px 32px -8px rgba(0, 0, 0, 0.72), 0 3px 10px -2px rgba(0, 0, 0, 0.45)',
      panelShadow:
        '0 22px 52px -14px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.16)',
      accent: '#38bdf8',
      accentHover: '#7dd3fc',
      accentSoft: 'rgba(56, 189, 248, 0.20)',
      accentContrast: '#030712',
      accentText: '#030712',
      desktopText: '#f8fafc',
      desktopTextMuted: 'rgba(226, 232, 240, 0.60)',
      desktopTextShadow: '0 1px 5px rgba(0, 0, 0, 0.52)',
      desktopControlBg: 'rgba(255, 255, 255, 0.07)',
      desktopControlHoverBg: 'rgba(255, 255, 255, 0.13)',
      calcBtnBg: 'rgba(255, 255, 255, 0.07)',
      calcBtnFnBg: 'rgba(255, 255, 255, 0.13)',
      calcBtnOpBg: '#38bdf8',
      scrollbarThumb: 'rgba(148, 163, 184, 0.28)',
    },
  },
  'nordic-frost': {
    id: 'nordic-frost',
    contrast: 'dark',
    defaultWallpaperId: 'nordic-frost',
    wallpaperGradient:
      'radial-gradient(64% 56% at 18% 18%, rgba(136, 192, 208, 0.32) 0%, transparent 64%), radial-gradient(56% 52% at 86% 24%, rgba(129, 161, 193, 0.28) 0%, transparent 62%), radial-gradient(60% 48% at 52% 88%, rgba(143, 188, 187, 0.22) 0%, transparent 66%), radial-gradient(48% 54% at 18% 82%, rgba(94, 129, 172, 0.22) 0%, transparent 62%), linear-gradient(145deg, #272d38 0%, #373f4f 50%, #20252f 100%)',
    previewGradient:
      'radial-gradient(70% 66% at 18% 22%, rgba(136, 192, 208, 0.56) 0%, transparent 66%), radial-gradient(64% 62% at 84% 76%, rgba(143, 188, 187, 0.38) 0%, transparent 66%), linear-gradient(140deg, #272d38 0%, #3b4252 54%, #20252f 100%)',
    previewGlassBg: 'rgba(46, 52, 64, 0.56)',
    previewGlassBorder: 'rgba(236, 239, 244, 0.22)',
    previewTileBg: 'rgba(236, 239, 244, 0.16)',
    tokens: {
      bgWallpaper:
        'radial-gradient(64% 56% at 18% 18%, rgba(136, 192, 208, 0.32) 0%, transparent 64%), radial-gradient(56% 52% at 86% 24%, rgba(129, 161, 193, 0.28) 0%, transparent 62%), radial-gradient(60% 48% at 52% 88%, rgba(143, 188, 187, 0.22) 0%, transparent 66%), radial-gradient(48% 54% at 18% 82%, rgba(94, 129, 172, 0.22) 0%, transparent 62%), linear-gradient(145deg, #272d38 0%, #373f4f 50%, #20252f 100%)',
      surfaceModal: 'rgba(42, 48, 60, 0.90)',
      surfaceSidebar: 'rgba(35, 40, 50, 0.88)',
      surfaceCard: 'rgba(236, 239, 244, 0.06)',
      surfaceInput: 'rgba(25, 30, 38, 0.54)',
      surfaceHover: 'rgba(236, 239, 244, 0.08)',
      surfaceActive: 'rgba(236, 239, 244, 0.13)',
      textPrimary: '#eceff4',
      textSecondary: 'rgba(216, 222, 233, 0.82)',
      textMuted: 'rgba(216, 222, 233, 0.58)',
      borderSubtle: 'rgba(236, 239, 244, 0.10)',
      borderStrong: 'rgba(236, 239, 244, 0.16)',
      glassRgb: '42, 48, 60',
      glassBgElevated: 'rgba(46, 52, 64, 0.92)',
      glassBorder: 'rgba(236, 239, 244, 0.18)',
      glassBorderSubtle: 'rgba(236, 239, 244, 0.10)',
      glassText: '#eceff4',
      glassTextMuted: 'rgba(216, 222, 233, 0.66)',
      tileBg: 'rgba(236, 239, 244, 0.09)',
      tileBorder: 'rgba(236, 239, 244, 0.15)',
      tileShadow:
        '0 12px 28px -8px rgba(15, 18, 24, 0.42), 0 3px 10px -2px rgba(15, 18, 24, 0.24)',
      panelShadow:
        '0 18px 44px -12px rgba(15, 18, 24, 0.52), inset 0 1px 0 rgba(236, 239, 244, 0.22)',
      accent: '#88c0d0',
      accentHover: '#8fbcbb',
      accentSoft: 'rgba(136, 192, 208, 0.22)',
      accentContrast: '#1d212a',
      accentText: '#1d212a',
      desktopText: '#eceff4',
      desktopTextMuted: 'rgba(216, 222, 233, 0.66)',
      desktopTextShadow: '0 1px 5px rgba(15, 18, 24, 0.36)',
      desktopControlBg: 'rgba(236, 239, 244, 0.09)',
      desktopControlHoverBg: 'rgba(236, 239, 244, 0.16)',
      calcBtnBg: 'rgba(236, 239, 244, 0.09)',
      calcBtnFnBg: 'rgba(236, 239, 244, 0.15)',
      calcBtnOpBg: '#88c0d0',
      scrollbarThumb: 'rgba(216, 222, 233, 0.28)',
    },
  },
  'sonoma-dusk': {
    id: 'sonoma-dusk',
    contrast: 'dark',
    defaultWallpaperId: 'sonoma-dusk',
    wallpaperGradient:
      'radial-gradient(64% 56% at 16% 18%, rgba(251, 146, 60, 0.34) 0%, transparent 64%), radial-gradient(58% 52% at 86% 24%, rgba(244, 63, 94, 0.28) 0%, transparent 64%), radial-gradient(62% 48% at 54% 88%, rgba(168, 85, 247, 0.22) 0%, transparent 66%), radial-gradient(48% 52% at 20% 80%, rgba(234, 88, 12, 0.16) 0%, transparent 62%), linear-gradient(145deg, #261526 0%, #391c37 48%, #181022 100%)',
    previewGradient:
      'radial-gradient(70% 66% at 18% 22%, rgba(251, 146, 60, 0.62) 0%, transparent 66%), radial-gradient(66% 62% at 84% 26%, rgba(244, 63, 94, 0.50) 0%, transparent 66%), radial-gradient(60% 54% at 54% 88%, rgba(168, 85, 247, 0.34) 0%, transparent 66%), linear-gradient(145deg, #261526 0%, #3b1d38 52%, #181022 100%)',
    previewGlassBg: 'rgba(42, 24, 41, 0.56)',
    previewGlassBorder: 'rgba(255, 247, 237, 0.22)',
    previewTileBg: 'rgba(255, 247, 237, 0.16)',
    tokens: {
      bgWallpaper:
        'radial-gradient(64% 56% at 16% 18%, rgba(251, 146, 60, 0.34) 0%, transparent 64%), radial-gradient(58% 52% at 86% 24%, rgba(244, 63, 94, 0.28) 0%, transparent 64%), radial-gradient(62% 48% at 54% 88%, rgba(168, 85, 247, 0.22) 0%, transparent 66%), radial-gradient(48% 52% at 20% 80%, rgba(234, 88, 12, 0.16) 0%, transparent 62%), linear-gradient(145deg, #261526 0%, #391c37 48%, #181022 100%)',
      surfaceModal: 'rgba(40, 22, 40, 0.90)',
      surfaceSidebar: 'rgba(30, 16, 32, 0.88)',
      surfaceCard: 'rgba(255, 247, 237, 0.06)',
      surfaceInput: 'rgba(24, 12, 25, 0.54)',
      surfaceHover: 'rgba(255, 247, 237, 0.08)',
      surfaceActive: 'rgba(255, 247, 237, 0.13)',
      textPrimary: '#fff7ed',
      textSecondary: 'rgba(255, 237, 213, 0.80)',
      textMuted: 'rgba(254, 215, 170, 0.58)',
      borderSubtle: 'rgba(255, 247, 237, 0.09)',
      borderStrong: 'rgba(255, 247, 237, 0.16)',
      glassRgb: '40, 22, 40',
      glassBgElevated: 'rgba(44, 24, 44, 0.92)',
      glassBorder: 'rgba(255, 247, 237, 0.18)',
      glassBorderSubtle: 'rgba(255, 247, 237, 0.10)',
      glassText: '#fff7ed',
      glassTextMuted: 'rgba(254, 215, 170, 0.68)',
      tileBg: 'rgba(255, 247, 237, 0.08)',
      tileBorder: 'rgba(255, 247, 237, 0.14)',
      tileShadow:
        '0 12px 28px -8px rgba(15, 6, 16, 0.44), 0 3px 10px -2px rgba(15, 6, 16, 0.26)',
      panelShadow:
        '0 18px 44px -12px rgba(12, 5, 14, 0.56), inset 0 1px 0 rgba(255, 247, 237, 0.22)',
      accent: '#f97316',
      accentHover: '#fb923c',
      accentSoft: 'rgba(249, 115, 22, 0.22)',
      accentContrast: '#ffffff',
      accentText: '#ffffff',
      desktopText: '#fff7ed',
      desktopTextMuted: 'rgba(255, 237, 213, 0.66)',
      desktopTextShadow: '0 1px 5px rgba(0, 0, 0, 0.36)',
      desktopControlBg: 'rgba(255, 247, 237, 0.08)',
      desktopControlHoverBg: 'rgba(255, 247, 237, 0.15)',
      calcBtnBg: 'rgba(255, 247, 237, 0.09)',
      calcBtnFnBg: 'rgba(255, 247, 237, 0.15)',
      calcBtnOpBg: '#f97316',
      scrollbarThumb: 'rgba(254, 215, 170, 0.28)',
    },
  },
  evergreen: {
    id: 'evergreen',
    contrast: 'dark',
    defaultWallpaperId: 'evergreen-forest',
    wallpaperGradient:
      'radial-gradient(64% 54% at 16% 18%, rgba(16, 185, 129, 0.26) 0%, transparent 64%), radial-gradient(56% 52% at 84% 22%, rgba(20, 184, 166, 0.20) 0%, transparent 64%), radial-gradient(60% 48% at 62% 86%, rgba(52, 211, 153, 0.16) 0%, transparent 66%), radial-gradient(48% 50% at 22% 82%, rgba(6, 78, 59, 0.34) 0%, transparent 62%), linear-gradient(145deg, #0d1814 0%, #172821 52%, #09110e 100%)',
    previewGradient:
      'radial-gradient(70% 66% at 18% 22%, rgba(16, 185, 129, 0.52) 0%, transparent 66%), radial-gradient(66% 62% at 86% 24%, rgba(20, 184, 166, 0.38) 0%, transparent 66%), linear-gradient(145deg, #0d1814 0%, #1a2e25 54%, #09110e 100%)',
    previewGlassBg: 'rgba(18, 30, 25, 0.56)',
    previewGlassBorder: 'rgba(236, 253, 245, 0.22)',
    previewTileBg: 'rgba(236, 253, 245, 0.15)',
    tokens: {
      bgWallpaper:
        'radial-gradient(64% 54% at 16% 18%, rgba(16, 185, 129, 0.26) 0%, transparent 64%), radial-gradient(56% 52% at 84% 22%, rgba(20, 184, 166, 0.20) 0%, transparent 64%), radial-gradient(60% 48% at 62% 86%, rgba(52, 211, 153, 0.16) 0%, transparent 66%), radial-gradient(48% 50% at 22% 82%, rgba(6, 78, 59, 0.34) 0%, transparent 62%), linear-gradient(145deg, #0d1814 0%, #172821 52%, #09110e 100%)',
      surfaceModal: 'rgba(16, 26, 22, 0.90)',
      surfaceSidebar: 'rgba(12, 20, 17, 0.88)',
      surfaceCard: 'rgba(236, 253, 245, 0.05)',
      surfaceInput: 'rgba(10, 16, 13, 0.54)',
      surfaceHover: 'rgba(236, 253, 245, 0.07)',
      surfaceActive: 'rgba(236, 253, 245, 0.12)',
      textPrimary: '#f0fdf7',
      textSecondary: 'rgba(209, 250, 229, 0.78)',
      textMuted: 'rgba(187, 214, 202, 0.58)',
      borderSubtle: 'rgba(236, 253, 245, 0.09)',
      borderStrong: 'rgba(236, 253, 245, 0.15)',
      glassRgb: '16, 26, 22',
      glassBgElevated: 'rgba(20, 32, 27, 0.92)',
      glassBorder: 'rgba(236, 253, 245, 0.16)',
      glassBorderSubtle: 'rgba(236, 253, 245, 0.09)',
      glassText: '#f0fdf7',
      glassTextMuted: 'rgba(187, 214, 202, 0.68)',
      tileBg: 'rgba(236, 253, 245, 0.08)',
      tileBorder: 'rgba(236, 253, 245, 0.13)',
      tileShadow:
        '0 12px 28px -8px rgba(4, 12, 9, 0.45), 0 3px 10px -2px rgba(4, 12, 9, 0.25)',
      panelShadow:
        '0 18px 44px -12px rgba(4, 12, 9, 0.56), inset 0 1px 0 rgba(236, 253, 245, 0.20)',
      accent: '#10b981',
      accentHover: '#34d399',
      accentSoft: 'rgba(16, 185, 129, 0.22)',
      accentContrast: '#042f1e',
      accentText: '#042f1e',
      desktopText: '#f0fdf7',
      desktopTextMuted: 'rgba(209, 250, 229, 0.64)',
      desktopTextShadow: '0 1px 5px rgba(0, 0, 0, 0.36)',
      desktopControlBg: 'rgba(236, 253, 245, 0.08)',
      desktopControlHoverBg: 'rgba(236, 253, 245, 0.15)',
      calcBtnBg: 'rgba(236, 253, 245, 0.09)',
      calcBtnFnBg: 'rgba(236, 253, 245, 0.15)',
      calcBtnOpBg: '#10b981',
      scrollbarThumb: 'rgba(187, 214, 202, 0.28)',
    },
  },
  'midnight-indigo': {
    id: 'midnight-indigo',
    contrast: 'dark',
    defaultWallpaperId: 'midnight-indigo',
    wallpaperGradient:
      'radial-gradient(64% 56% at 16% 18%, rgba(99, 102, 241, 0.30) 0%, transparent 64%), radial-gradient(56% 50% at 84% 20%, rgba(139, 92, 246, 0.24) 0%, transparent 64%), radial-gradient(58% 48% at 64% 86%, rgba(56, 189, 248, 0.20) 0%, transparent 66%), radial-gradient(48% 52% at 22% 80%, rgba(67, 56, 202, 0.22) 0%, transparent 64%), linear-gradient(145deg, #0b0e22 0%, #161a3c 50%, #070916 100%)',
    previewGradient:
      'radial-gradient(70% 66% at 18% 22%, rgba(99, 102, 241, 0.58) 0%, transparent 66%), radial-gradient(66% 62% at 84% 24%, rgba(139, 92, 246, 0.44) 0%, transparent 66%), radial-gradient(60% 54% at 60% 88%, rgba(56, 189, 248, 0.32) 0%, transparent 66%), linear-gradient(145deg, #0b0e22 0%, #1e1b4b 54%, #070916 100%)',
    previewGlassBg: 'rgba(18, 21, 44, 0.56)',
    previewGlassBorder: 'rgba(238, 242, 255, 0.22)',
    previewTileBg: 'rgba(238, 242, 255, 0.15)',
    tokens: {
      bgWallpaper:
        'radial-gradient(64% 56% at 16% 18%, rgba(99, 102, 241, 0.30) 0%, transparent 64%), radial-gradient(56% 50% at 84% 20%, rgba(139, 92, 246, 0.24) 0%, transparent 64%), radial-gradient(58% 48% at 64% 86%, rgba(56, 189, 248, 0.20) 0%, transparent 66%), radial-gradient(48% 52% at 22% 80%, rgba(67, 56, 202, 0.22) 0%, transparent 64%), linear-gradient(145deg, #0b0e22 0%, #161a3c 50%, #070916 100%)',
      surfaceModal: 'rgba(16, 19, 42, 0.90)',
      surfaceSidebar: 'rgba(11, 13, 30, 0.88)',
      surfaceCard: 'rgba(238, 242, 255, 0.06)',
      surfaceInput: 'rgba(10, 12, 28, 0.54)',
      surfaceHover: 'rgba(238, 242, 255, 0.08)',
      surfaceActive: 'rgba(238, 242, 255, 0.13)',
      textPrimary: '#f1f4ff',
      textSecondary: 'rgba(224, 231, 255, 0.80)',
      textMuted: 'rgba(199, 210, 254, 0.56)',
      borderSubtle: 'rgba(238, 242, 255, 0.09)',
      borderStrong: 'rgba(238, 242, 255, 0.15)',
      glassRgb: '16, 19, 42',
      glassBgElevated: 'rgba(20, 24, 50, 0.92)',
      glassBorder: 'rgba(238, 242, 255, 0.17)',
      glassBorderSubtle: 'rgba(238, 242, 255, 0.09)',
      glassText: '#f1f4ff',
      glassTextMuted: 'rgba(199, 210, 254, 0.66)',
      tileBg: 'rgba(238, 242, 255, 0.08)',
      tileBorder: 'rgba(238, 242, 255, 0.14)',
      tileShadow:
        '0 12px 28px -8px rgba(5, 6, 18, 0.46), 0 3px 10px -2px rgba(5, 6, 18, 0.26)',
      panelShadow:
        '0 18px 44px -12px rgba(5, 6, 18, 0.58), inset 0 1px 0 rgba(238, 242, 255, 0.20)',
      accent: '#6366f1',
      accentHover: '#818cf8',
      accentSoft: 'rgba(99, 102, 241, 0.24)',
      accentContrast: '#ffffff',
      accentText: '#ffffff',
      desktopText: '#f1f4ff',
      desktopTextMuted: 'rgba(224, 231, 255, 0.64)',
      desktopTextShadow: '0 1px 5px rgba(0, 0, 0, 0.36)',
      desktopControlBg: 'rgba(238, 242, 255, 0.08)',
      desktopControlHoverBg: 'rgba(238, 242, 255, 0.15)',
      calcBtnBg: 'rgba(238, 242, 255, 0.09)',
      calcBtnFnBg: 'rgba(238, 242, 255, 0.15)',
      calcBtnOpBg: '#6366f1',
      scrollbarThumb: 'rgba(199, 210, 254, 0.28)',
    },
  },
  'warm-paper': {
    id: 'warm-paper',
    contrast: 'light',
    defaultWallpaperId: 'warm-paper',
    wallpaperGradient:
      'radial-gradient(64% 56% at 16% 16%, rgba(251, 191, 36, 0.24) 0%, transparent 66%), radial-gradient(58% 52% at 86% 20%, rgba(245, 158, 11, 0.16) 0%, transparent 64%), radial-gradient(60% 52% at 76% 84%, rgba(200, 90, 50, 0.18) 0%, transparent 64%), radial-gradient(54% 48% at 22% 86%, rgba(214, 190, 158, 0.42) 0%, transparent 64%), linear-gradient(135deg, #f8f3e8 0%, #efe6d4 50%, #e7d8c2 100%)',
    previewGradient:
      'radial-gradient(70% 66% at 18% 20%, rgba(251, 191, 36, 0.36) 0%, transparent 66%), radial-gradient(66% 62% at 84% 78%, rgba(200, 90, 50, 0.32) 0%, transparent 66%), linear-gradient(135deg, #f8f3e8 0%, #e8d9c4 56%, #dcc6ad 100%)',
    previewGlassBg: 'rgba(253, 250, 243, 0.68)',
    previewGlassBorder: 'rgba(255, 252, 245, 0.80)',
    previewTileBg: 'rgba(44, 34, 30, 0.12)',
    tokens: {
      bgWallpaper:
        'radial-gradient(64% 56% at 16% 16%, rgba(251, 191, 36, 0.24) 0%, transparent 66%), radial-gradient(58% 52% at 86% 20%, rgba(245, 158, 11, 0.16) 0%, transparent 64%), radial-gradient(60% 52% at 76% 84%, rgba(200, 90, 50, 0.18) 0%, transparent 64%), radial-gradient(54% 48% at 22% 86%, rgba(214, 190, 158, 0.42) 0%, transparent 64%), linear-gradient(135deg, #f8f3e8 0%, #efe6d4 50%, #e7d8c2 100%)',
      surfaceModal: 'rgba(250, 244, 232, 0.92)',
      surfaceSidebar: 'rgba(241, 232, 217, 0.86)',
      surfaceCard: 'rgba(255, 252, 245, 0.68)',
      surfaceInput: 'rgba(44, 34, 30, 0.05)',
      surfaceHover: 'rgba(44, 34, 30, 0.05)',
      surfaceActive: 'rgba(44, 34, 30, 0.10)',
      textPrimary: '#2c221e',
      textSecondary: '#5c4b42',
      textMuted: '#7f6c60',
      borderSubtle: 'rgba(44, 34, 30, 0.09)',
      borderStrong: 'rgba(44, 34, 30, 0.15)',
      glassRgb: '253, 249, 241',
      glassBgElevated: 'rgba(252, 247, 237, 0.93)',
      glassBorder: 'rgba(255, 252, 245, 0.72)',
      glassBorderSubtle: 'rgba(44, 34, 30, 0.09)',
      glassText: '#2c221e',
      glassTextMuted: '#6e5d53',
      tileBg: 'rgba(255, 252, 245, 0.64)',
      tileBorder: 'rgba(255, 252, 245, 0.76)',
      tileShadow:
        '0 10px 24px -8px rgba(68, 48, 34, 0.12), 0 2px 8px -2px rgba(68, 48, 34, 0.06)',
      panelShadow:
        '0 18px 42px -12px rgba(68, 48, 34, 0.16), inset 0 1px 0 rgba(255, 252, 245, 0.90)',
      accent: '#c85a32',
      accentHover: '#b04a25',
      accentSoft: 'rgba(200, 90, 50, 0.15)',
      accentContrast: '#ffffff',
      accentText: '#ffffff',
      desktopText: '#2c221e',
      desktopTextMuted: 'rgba(44, 34, 30, 0.64)',
      desktopTextShadow: '0 1px 3px rgba(255, 251, 242, 0.72)',
      desktopControlBg: 'rgba(255, 252, 245, 0.44)',
      desktopControlHoverBg: 'rgba(255, 252, 245, 0.68)',
      calcBtnBg: 'rgba(242, 233, 217, 0.88)',
      calcBtnFnBg: 'rgba(229, 216, 195, 0.90)',
      calcBtnOpBg: '#c85a32',
      scrollbarThumb: 'rgba(120, 93, 72, 0.28)',
    },
  },
  'graphite-mono': {
    id: 'graphite-mono',
    contrast: 'dark',
    defaultWallpaperId: 'cupertino-slate',
    wallpaperGradient:
      'radial-gradient(64% 56% at 18% 18%, rgba(161, 161, 170, 0.22) 0%, transparent 64%), radial-gradient(56% 52% at 84% 22%, rgba(113, 113, 122, 0.20) 0%, transparent 64%), radial-gradient(60% 48% at 56% 86%, rgba(82, 82, 91, 0.24) 0%, transparent 66%), radial-gradient(48% 52% at 24% 82%, rgba(212, 212, 216, 0.08) 0%, transparent 64%), linear-gradient(145deg, #141417 0%, #232327 50%, #09090b 100%)',
    previewGradient:
      'radial-gradient(70% 66% at 18% 22%, rgba(212, 212, 216, 0.34) 0%, transparent 66%), radial-gradient(66% 62% at 84% 78%, rgba(82, 82, 91, 0.42) 0%, transparent 66%), linear-gradient(145deg, #141417 0%, #27272a 54%, #09090b 100%)',
    previewGlassBg: 'rgba(24, 24, 27, 0.58)',
    previewGlassBorder: 'rgba(255, 255, 255, 0.20)',
    previewTileBg: 'rgba(250, 250, 250, 0.14)',
    tokens: {
      bgWallpaper:
        'radial-gradient(64% 56% at 18% 18%, rgba(161, 161, 170, 0.22) 0%, transparent 64%), radial-gradient(56% 52% at 84% 22%, rgba(113, 113, 122, 0.20) 0%, transparent 64%), radial-gradient(60% 48% at 56% 86%, rgba(82, 82, 91, 0.24) 0%, transparent 66%), radial-gradient(48% 52% at 24% 82%, rgba(212, 212, 216, 0.08) 0%, transparent 64%), linear-gradient(145deg, #141417 0%, #232327 50%, #09090b 100%)',
      surfaceModal: 'rgba(24, 24, 28, 0.90)',
      surfaceSidebar: 'rgba(17, 17, 20, 0.88)',
      surfaceCard: 'rgba(250, 250, 250, 0.05)',
      surfaceInput: 'rgba(15, 15, 17, 0.56)',
      surfaceHover: 'rgba(250, 250, 250, 0.08)',
      surfaceActive: 'rgba(250, 250, 250, 0.13)',
      textPrimary: '#fafafa',
      textSecondary: 'rgba(228, 228, 231, 0.80)',
      textMuted: 'rgba(161, 161, 170, 0.66)',
      borderSubtle: 'rgba(255, 255, 255, 0.09)',
      borderStrong: 'rgba(255, 255, 255, 0.15)',
      glassRgb: '24, 24, 28',
      glassBgElevated: 'rgba(28, 28, 32, 0.92)',
      glassBorder: 'rgba(255, 255, 255, 0.16)',
      glassBorderSubtle: 'rgba(255, 255, 255, 0.09)',
      glassText: '#fafafa',
      glassTextMuted: 'rgba(161, 161, 170, 0.72)',
      tileBg: 'rgba(250, 250, 250, 0.08)',
      tileBorder: 'rgba(255, 255, 255, 0.14)',
      tileShadow:
        '0 12px 28px -8px rgba(0, 0, 0, 0.44), 0 3px 10px -2px rgba(0, 0, 0, 0.25)',
      panelShadow:
        '0 18px 44px -12px rgba(0, 0, 0, 0.56), inset 0 1px 0 rgba(255, 255, 255, 0.20)',
      accent: '#e4e4e7',
      accentHover: '#ffffff',
      accentSoft: 'rgba(228, 228, 231, 0.18)',
      accentContrast: '#18181b',
      accentText: '#18181b',
      desktopText: '#fafafa',
      desktopTextMuted: 'rgba(228, 228, 231, 0.64)',
      desktopTextShadow: '0 1px 5px rgba(0, 0, 0, 0.36)',
      desktopControlBg: 'rgba(250, 250, 250, 0.08)',
      desktopControlHoverBg: 'rgba(250, 250, 250, 0.15)',
      calcBtnBg: 'rgba(250, 250, 250, 0.09)',
      calcBtnFnBg: 'rgba(250, 250, 250, 0.15)',
      calcBtnOpBg: '#e4e4e7',
      scrollbarThumb: 'rgba(161, 161, 170, 0.28)',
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


import { AppSettings } from '../state/types';
import { WALLPAPER_PRESETS } from '../state/domain';
import {
  resolveAccentTokens,
  resolveDesktopTextTokens,
  ThemeDefinition,
} from './themes';
import {
  composeWallpaperBackgroundImage,
  resolveAbstractThemeId,
} from './abstractPatterns';
import { resolveBrandLogoPalette } from './brandPalette';
import { syncExtensionToolbarIcon } from '../platform/toolbarIcon';

export interface BootBackgroundInfo {
  bgColor: string;
  backgroundImage: string;
  bgCss: string;
  contrast: 'light' | 'dark';
  hasAbstractTexture: boolean;
}

const THEME_BASE_HEX: Record<ThemeDefinition['id'], string> = {
  'macos-light': '#e0f2fe',
  'macos-dark': '#0f172a',
  'amoled-obsidian': '#000000',
  'nordic-frost': '#2e3440',
  'sonoma-dusk': '#2a1829',
  evergreen: '#111c18',
  'midnight-indigo': '#0d1026',
  'warm-paper': '#f7f2e7',
  'graphite-mono': '#18181b',
};

const WALLPAPER_BASE_HEX: Record<string, { hex: string; contrast: 'light' | 'dark' }> = {
  'sequoia-twilight': { hex: '#0f172a', contrast: 'dark' },
  'sequoia-day': { hex: '#e0f2fe', contrast: 'light' },
  'amoled-obsidian': { hex: '#000000', contrast: 'dark' },
  'nordic-frost': { hex: '#2e3440', contrast: 'dark' },
  'sonoma-dusk': { hex: '#2a1829', contrast: 'dark' },
  'evergreen-forest': { hex: '#111c18', contrast: 'dark' },
  'midnight-indigo': { hex: '#0d1026', contrast: 'dark' },
  'warm-paper': { hex: '#f7f2e7', contrast: 'light' },
  'cupertino-slate': { hex: '#18181b', contrast: 'dark' },
};

interface AuroraPalette {
  a: string;
  b: string;
  c: string;
  opacity: number;
}

const THEME_AURORA_MAP: Record<ThemeDefinition['id'], AuroraPalette> = {
  'macos-light': {
    a: 'rgba(125, 211, 252, 0.42)',
    b: 'rgba(196, 181, 253, 0.34)',
    c: 'rgba(167, 243, 208, 0.28)',
    opacity: 0.72,
  },
  'macos-dark': {
    a: 'rgba(56, 189, 248, 0.28)',
    b: 'rgba(99, 102, 241, 0.32)',
    c: 'rgba(129, 140, 248, 0.20)',
    opacity: 0.75,
  },
  'amoled-obsidian': {
    a: 'rgba(56, 189, 248, 0.12)',
    b: 'rgba(99, 102, 241, 0.10)',
    c: 'rgba(148, 163, 184, 0.06)',
    opacity: 0.65,
  },
  'nordic-frost': {
    a: 'rgba(136, 192, 208, 0.26)',
    b: 'rgba(143, 188, 187, 0.20)',
    c: 'rgba(129, 161, 193, 0.22)',
    opacity: 0.70,
  },
  'sonoma-dusk': {
    a: 'rgba(251, 146, 60, 0.28)',
    b: 'rgba(244, 63, 94, 0.22)',
    c: 'rgba(168, 85, 247, 0.18)',
    opacity: 0.72,
  },
  evergreen: {
    a: 'rgba(16, 185, 129, 0.24)',
    b: 'rgba(20, 184, 166, 0.18)',
    c: 'rgba(52, 211, 153, 0.14)',
    opacity: 0.70,
  },
  'midnight-indigo': {
    a: 'rgba(99, 102, 241, 0.28)',
    b: 'rgba(139, 92, 246, 0.22)',
    c: 'rgba(56, 189, 248, 0.18)',
    opacity: 0.74,
  },
  'warm-paper': {
    a: 'rgba(251, 191, 36, 0.22)',
    b: 'rgba(200, 90, 50, 0.14)',
    c: 'rgba(214, 190, 158, 0.26)',
    opacity: 0.68,
  },
  'graphite-mono': {
    a: 'rgba(212, 212, 216, 0.14)',
    b: 'rgba(113, 113, 122, 0.16)',
    c: 'rgba(161, 161, 170, 0.10)',
    opacity: 0.66,
  },
};

const WALLPAPER_TO_THEME_ID: Record<string, ThemeDefinition['id']> = {
  'sequoia-twilight': 'macos-dark',
  'sequoia-day': 'macos-light',
  'amoled-obsidian': 'amoled-obsidian',
  'nordic-frost': 'nordic-frost',
  'sonoma-dusk': 'sonoma-dusk',
  'evergreen-forest': 'evergreen',
  'midnight-indigo': 'midnight-indigo',
  'warm-paper': 'warm-paper',
  'cupertino-slate': 'graphite-mono',
};

/**
 * Resolve fast-boot solid fallback hex, layered SVG + gradient backgroundImage, and contrast mode.
 * Strictly disables abstract pattern overlays in solid color or custom photo modes.
 */
export function resolveBootBackgroundInfo(
  activeTheme: ThemeDefinition,
  settings: AppSettings
): BootBackgroundInfo {
  const selectedWallpaperPreset =
    WALLPAPER_PRESETS.find((w) => w.id === settings.wallpaperId) ||
    WALLPAPER_PRESETS[0];

  if (settings.wallpaperType === 'solid' && !settings.syncWallpaperWithTheme) {
    const cleanSolid =
      typeof settings.solidColor === 'string' &&
      /^#[0-9a-fA-F]{3,8}$/.test(settings.solidColor.trim())
        ? settings.solidColor.trim()
        : THEME_BASE_HEX[activeTheme.id] || '#0f172a';
    const hex = cleanSolid.replace('#', '');
    let contrast: 'light' | 'dark' = activeTheme.contrast;
    if (hex.length === 3 || hex.length === 6) {
      const fullHex =
        hex.length === 3
          ? hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2]
          : hex;
      const r = parseInt(fullHex.slice(0, 2), 16);
      const g = parseInt(fullHex.slice(2, 4), 16);
      const b = parseInt(fullHex.slice(4, 6), 16);
      const yiq = (r * 299 + g * 587 + b * 114) / 1000;
      contrast = yiq >= 155 ? 'light' : 'dark';
    }
    return {
      bgColor: cleanSolid,
      backgroundImage: 'none',
      bgCss: cleanSolid,
      contrast,
      hasAbstractTexture: false,
    };
  }

  const useThemeGradient =
    settings.syncWallpaperWithTheme && settings.wallpaperType !== 'custom';
  const baseGradient = useThemeGradient
    ? activeTheme.wallpaperGradient
    : selectedWallpaperPreset.cssGradient;

  const presetMeta = WALLPAPER_BASE_HEX[selectedWallpaperPreset.id];
  const bgColor = useThemeGradient
    ? THEME_BASE_HEX[activeTheme.id] || '#0f172a'
    : presetMeta?.hex || THEME_BASE_HEX[activeTheme.id] || '#0f172a';
  const contrast = useThemeGradient
    ? activeTheme.contrast
    : presetMeta?.contrast || activeTheme.contrast;

  const effectiveIntensity =
    settings.wallpaperType === 'custom'
      ? 'off'
      : settings.themeTextureIntensity || 'soft';

  const abstractId = resolveAbstractThemeId({
    themeId: settings.theme,
    wallpaperId: selectedWallpaperPreset.id,
    syncWallpaperWithTheme: settings.syncWallpaperWithTheme,
  });

  const backgroundImage = composeWallpaperBackgroundImage({
    baseGradient,
    abstractId,
    contrast: activeTheme.contrast,
    intensity: effectiveIntensity,
  });

  return {
    bgColor,
    backgroundImage,
    bgCss: backgroundImage,
    contrast,
    hasAbstractTexture: effectiveIntensity !== 'off',
  };
}

/**
 * Apply all active theme CSS custom properties and `.dark` class to `document.documentElement`.
 * Shared between the main New Tab desktop (`AppContext`) and the toolbar Popup (`PopupApp`).
 */
export function applyThemeCssVariablesToDocument(
  activeTheme: ThemeDefinition,
  settings: AppSettings
): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const { tokens } = activeTheme;

  const accentTokens = resolveAccentTokens(
    activeTheme,
    settings.accentColor,
    settings.customAccentColor
  );

  const desktopTokens = resolveDesktopTextTokens({
    theme: activeTheme,
    desktopTextColorMode: settings.desktopTextColorMode,
    wallpaperType: settings.wallpaperType,
    wallpaperId: settings.wallpaperId,
    solidColor: settings.solidColor,
    syncWallpaperWithTheme: settings.syncWallpaperWithTheme,
  });

  const bootInfo = resolveBootBackgroundInfo(activeTheme, settings);

  root.lang = settings.language;
  root.dataset.theme = activeTheme.id;
  root.dataset.themeMode = settings.theme;
  root.dataset.contrast = activeTheme.contrast;
  root.style.backgroundColor = bootInfo.bgColor;
  root.style.backgroundImage = bootInfo.backgroundImage;
  root.style.backgroundSize = 'cover';
  root.style.backgroundPosition = 'center';
  root.style.backgroundRepeat = 'no-repeat';
  root.style.backgroundAttachment = 'fixed';

  if (activeTheme.contrast === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        'nexus_tab_boot_bg',
        JSON.stringify({
          backgroundColor: bootInfo.bgColor,
          backgroundImage: bootInfo.backgroundImage,
          contrast: activeTheme.contrast,
        })
      );
      window.localStorage.setItem('nexus_tab_boot_bg_css', bootInfo.bgCss);
      window.localStorage.setItem('nexus_tab_boot_contrast', activeTheme.contrast);
    }
  } catch {
    // Ignore storage access errors
  }

  root.style.setProperty('--bg-wallpaper', bootInfo.bgCss);
  root.style.setProperty('--bg-wallpaper-color', bootInfo.bgColor);
  root.style.setProperty('--bg-wallpaper-image', bootInfo.backgroundImage);

  const auroraThemeId = settings.syncWallpaperWithTheme
    ? activeTheme.id
    : WALLPAPER_TO_THEME_ID[settings.wallpaperId] ?? activeTheme.id;
  const aurora = THEME_AURORA_MAP[auroraThemeId] || THEME_AURORA_MAP['macos-dark'];
  root.style.setProperty('--aurora-a', aurora.a);
  root.style.setProperty('--aurora-b', aurora.b);
  root.style.setProperty('--aurora-c', aurora.c);
  root.style.setProperty('--aurora-opacity', String(aurora.opacity));

  root.style.setProperty('--surface-modal', tokens.surfaceModal);
  root.style.setProperty('--surface-sidebar', tokens.surfaceSidebar);
  root.style.setProperty('--surface-card', tokens.surfaceCard);
  root.style.setProperty('--surface-input', tokens.surfaceInput);
  root.style.setProperty('--surface-hover', tokens.surfaceHover);
  root.style.setProperty('--surface-active', tokens.surfaceActive);

  root.style.setProperty('--text-primary', tokens.textPrimary);
  root.style.setProperty('--text-secondary', tokens.textSecondary);
  root.style.setProperty('--text-muted', tokens.textMuted);

  root.style.setProperty('--border-subtle', tokens.borderSubtle);
  root.style.setProperty('--border-strong', tokens.borderStrong);

  root.style.setProperty('--glass-opacity', String(settings.panelOpacity));
  root.style.setProperty('--glass-rgb', tokens.glassRgb);
  root.style.setProperty('--glass-bg-elevated', tokens.glassBgElevated);
  root.style.setProperty('--glass-border', tokens.glassBorder);
  root.style.setProperty('--glass-border-subtle', tokens.glassBorderSubtle);
  root.style.setProperty('--glass-text', tokens.glassText);
  root.style.setProperty('--glass-text-muted', tokens.glassTextMuted);
  root.style.setProperty('--tile-bg', tokens.tileBg);
  root.style.setProperty('--tile-border', tokens.tileBorder);
  root.style.setProperty('--tile-shadow', tokens.tileShadow);
  root.style.setProperty('--panel-shadow', tokens.panelShadow);

  const isLightTheme = activeTheme.contrast === 'light';
  const spatialGlassAlpha = isLightTheme ? 0.56 : 0.34;
  const spatialElevatedAlpha = isLightTheme ? 0.86 : 0.72;
  root.style.setProperty(
    '--spatial-glass-bg',
    `rgba(${tokens.glassRgb}, ${spatialGlassAlpha})`
  );
  root.style.setProperty(
    '--spatial-glass-bg-elevated',
    `rgba(${tokens.glassRgb}, ${spatialElevatedAlpha})`
  );
  root.style.setProperty('--spatial-tile-bg', tokens.tileBg);
  root.style.setProperty('--spatial-control-bg', tokens.desktopControlBg);
  root.style.setProperty(
    '--spatial-control-hover-bg',
    tokens.desktopControlHoverBg
  );

  root.style.setProperty('--accent', accentTokens.accent);
  root.style.setProperty('--accent-color', accentTokens.accent);
  root.style.setProperty('--accent-hover', accentTokens.accentHover);
  root.style.setProperty('--accent-soft', accentTokens.accentSoft);
  root.style.setProperty('--accent-contrast', accentTokens.accentContrast);
  root.style.setProperty('--accent-text', accentTokens.accentText);

  root.style.setProperty('--desktop-text', desktopTokens.desktopText);
  root.style.setProperty('--desktop-text-muted', desktopTokens.desktopTextMuted);
  root.style.setProperty('--desktop-text-shadow', desktopTokens.desktopTextShadow);
  root.style.setProperty('--desktop-control-bg', desktopTokens.desktopControlBg);
  root.style.setProperty(
    '--desktop-control-hover-bg',
    desktopTokens.desktopControlHoverBg
  );

  root.style.setProperty('--calc-btn-bg', tokens.calcBtnBg);
  root.style.setProperty('--calc-btn-fn-bg', tokens.calcBtnFnBg);
  root.style.setProperty('--calc-btn-op-bg', accentTokens.accent);
  root.style.setProperty('--scrollbar-thumb', tokens.scrollbarThumb);

  const toolbarPalette = resolveBrandLogoPalette(
    activeTheme,
    settings.accentColor,
    settings.customAccentColor
  );
  void syncExtensionToolbarIcon(toolbarPalette);
}

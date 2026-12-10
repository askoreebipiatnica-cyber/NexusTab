import { AppSettings } from '../state/types';
import { WALLPAPER_PRESETS } from '../state/domain';
import {
  resolveAccentTokens,
  resolveDesktopTextTokens,
  ThemeDefinition,
} from './themes';
import { resolveBrandLogoPalette } from './brandPalette';
import { syncExtensionToolbarIcon } from '../platform/toolbarIcon';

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

  const selectedWallpaperPreset =
    WALLPAPER_PRESETS.find((w) => w.id === settings.wallpaperId) ||
    WALLPAPER_PRESETS[0];

  const resolvedBgWallpaper =
    settings.syncWallpaperWithTheme && settings.wallpaperType !== 'custom'
      ? activeTheme.wallpaperGradient
      : settings.wallpaperType === 'solid'
        ? settings.solidColor
        : selectedWallpaperPreset.cssGradient;

  root.lang = settings.language;
  root.dataset.theme = activeTheme.id;
  root.dataset.themeMode = settings.theme;
  root.dataset.contrast = activeTheme.contrast;

  if (activeTheme.contrast === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }

  root.style.setProperty('--bg-wallpaper', resolvedBgWallpaper);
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

import { CustomWallpaperFit } from '../state/types';

export interface CustomWallpaperLayerConfig {
  mode: CustomWallpaperFit;
  showAmbientLayer: boolean;
  ambientStyle?: {
    objectFit: 'cover';
    transform: string;
    filter: string;
  };
  themeBackdropBackground?: string;
  foregroundStyle: {
    width: '100%';
    height: '100%';
    objectFit: 'contain' | 'cover';
    objectPosition: string;
    filter?: string;
    transform?: string;
  };
}

function clampPercent(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(100, Math.max(0, Math.round(value)));
}

function clampBlur(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(24, Math.max(0, value));
}

/**
 * Pure resolver producing deterministic CSS styles for all 3 custom wallpaper modes:
 * - 'contain-blur': 100% uncropped centered image + blurred ambient copy filling screen edges
 * - 'contain': 100% uncropped centered image over the active theme's background
 * - 'cover': full-bleed cover with adjustable X/Y focal point (0%..100%)
 */
export function resolveCustomWallpaperLayers(params: {
  fit: CustomWallpaperFit;
  blurPx: number;
  positionX: number;
  positionY: number;
  themeBackground: string;
}): CustomWallpaperLayerConfig {
  const mode: CustomWallpaperFit =
    params.fit === 'contain' || params.fit === 'cover' || params.fit === 'contain-blur'
      ? params.fit
      : 'contain-blur';
  const blur = clampBlur(params.blurPx);
  const posX = clampPercent(params.positionX, 50);
  const posY = clampPercent(params.positionY, 50);

  if (mode === 'contain-blur') {
    const ambientBlur = 44 + blur;
    const fgShadow = 'drop-shadow(0 12px 36px rgba(0, 0, 0, 0.35))';
    return {
      mode,
      showAmbientLayer: true,
      ambientStyle: {
        objectFit: 'cover',
        transform: 'scale(1.12)',
        filter: `blur(${ambientBlur}px) saturate(130%) brightness(0.8)`,
      },
      foregroundStyle: {
        width: '100%',
        height: '100%',
        objectFit: 'contain',
        objectPosition: '50% 50%',
        filter: blur > 0 ? `${fgShadow} blur(${blur}px)` : fgShadow,
      },
    };
  }

  if (mode === 'contain') {
    const fgShadow = 'drop-shadow(0 12px 36px rgba(0, 0, 0, 0.35))';
    return {
      mode,
      showAmbientLayer: false,
      themeBackdropBackground: params.themeBackground,
      foregroundStyle: {
        width: '100%',
        height: '100%',
        objectFit: 'contain',
        objectPosition: '50% 50%',
        filter: blur > 0 ? `${fgShadow} blur(${blur}px)` : fgShadow,
      },
    };
  }

  return {
    mode: 'cover',
    showAmbientLayer: false,
    foregroundStyle: {
      width: '100%',
      height: '100%',
      objectFit: 'cover',
      objectPosition: `${posX}% ${posY}%`,
      ...(blur > 0
        ? {
            filter: `blur(${blur}px)`,
            transform: 'scale(1.04)',
          }
        : {}),
    },
  };
}

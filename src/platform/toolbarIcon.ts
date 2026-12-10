/**
 * Dynamic MV3 Extension Toolbar Icon renderer (`chrome.action.setIcon`).
 * Draws the exact Nexus Tab browser-window & 2x2 bookmark grid logo onto
 * `<canvas>` (DOM) or `OffscreenCanvas` (Service Worker) at 16x16 and 32x32.
 */

import {
  AccentPresetId,
  resolveConcreteTheme,
  ThemeId,
} from '../themes/themes';
import {
  ExtensionIconPalette,
  resolveBrandLogoPalette,
} from '../themes/brandPalette';

type Canvas2DLike = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

interface ChromeActionApi {
  action?: {
    setIcon?: (
      details: { imageData: Record<number, ImageData> },
      callback?: () => void
    ) => Promise<void> | void;
  };
  runtime?: {
    lastError?: { message?: string };
  };
}

function drawRoundedRectPath(
  ctx: Canvas2DLike,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
  ctx.lineTo(x + radius, y + h);
  ctx.arcTo(x, y + h, x, y + h - radius, radius);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.closePath();
}

function drawTopRoundedTabPath(
  ctx: Canvas2DLike,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h);
  ctx.beginPath();
  ctx.moveTo(x, y + radius);
  ctx.arcTo(x, y, x + radius, y, radius);
  ctx.lineTo(x + w - radius, y);
  ctx.arcTo(x + w, y, x + w, y + radius, radius);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}

export function drawBrandLogoToCanvasContext(
  ctx: Canvas2DLike,
  size: number,
  palette: ExtensionIconPalette
): void {
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.scale(size / 512, size / 512);

  // 1. Base squircle background
  const grad = ctx.createLinearGradient(256, 0, 256, 512);
  grad.addColorStop(0, palette.bgStart);
  grad.addColorStop(1, palette.bgEnd);

  drawRoundedRectPath(ctx, 0, 0, 512, 512, 112);
  ctx.fillStyle = grad;
  ctx.fill();

  if (palette.squircleBorder) {
    ctx.lineWidth = size <= 16 ? 20 : 12;
    ctx.strokeStyle = palette.squircleBorder;
    ctx.stroke();
  }

  // 2. Inactive background tab
  drawRoundedRectPath(ctx, 252, 96, 144, 76, 24);
  ctx.fillStyle = palette.inactiveTab;
  ctx.fill();

  // 3. Active left tab
  drawTopRoundedTabPath(ctx, 116, 96, 140, 64, 24);
  ctx.fillStyle = palette.windowSurface;
  ctx.fill();

  // 4. Accent indicator dot on active tab
  ctx.beginPath();
  ctx.arc(152, 130, 14, 0, Math.PI * 2);
  ctx.fillStyle = palette.dot;
  ctx.fill();

  // 5. Main window body
  drawRoundedRectPath(ctx, 92, 160, 328, 256, 34);
  ctx.fillStyle = palette.windowSurface;
  ctx.fill();
  if (palette.windowBorder) {
    ctx.lineWidth = 8;
    ctx.strokeStyle = palette.windowBorder;
    ctx.stroke();
  }

  // 6. 2x2 bookmark grid tiles
  const tileCoords: ReadonlyArray<readonly [number, number, string]> = [
    [152, 187, palette.tiles[0]],
    [268, 187, palette.tiles[1]],
    [152, 299, palette.tiles[2]],
    [268, 299, palette.tiles[3]],
  ];

  for (const [tx, ty, color] of tileCoords) {
    drawRoundedRectPath(ctx, tx, ty, 92, 92, 20);
    ctx.fillStyle = color;
    ctx.fill();
  }

  ctx.restore();
}

function renderIconImageData(
  size: number,
  palette: ExtensionIconPalette
): ImageData | null {
  try {
    if (typeof OffscreenCanvas !== 'undefined') {
      const canvas = new OffscreenCanvas(size, size);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        drawBrandLogoToCanvasContext(ctx, size, palette);
        return ctx.getImageData(0, 0, size, size);
      }
    }
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        drawBrandLogoToCanvasContext(ctx, size, palette);
        return ctx.getImageData(0, 0, size, size);
      }
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Dynamically recolor the MV3 browser toolbar icon (`16x16` & `32x32`) via `chrome.action.setIcon`.
 * Safe no-op in regular web preview where `chrome.action.setIcon` is absent.
 */
export async function syncExtensionToolbarIcon(
  themePalette: ExtensionIconPalette
): Promise<boolean> {
  const g = globalThis as unknown as { chrome?: ChromeActionApi };
  const setIcon = g.chrome?.action?.setIcon;
  if (typeof setIcon !== 'function') {
    return false;
  }

  const img16 = renderIconImageData(16, themePalette);
  const img32 = renderIconImageData(32, themePalette);
  if (!img16 || !img32) {
    return false;
  }

  return new Promise((resolve) => {
    try {
      const maybePromise = setIcon(
        { imageData: { 16: img16, 32: img32 } },
        () => resolve(!g.chrome?.runtime?.lastError)
      );
      if (
        maybePromise &&
        typeof (maybePromise as Promise<void>).then === 'function'
      ) {
        (maybePromise as Promise<void>)
          .then(() => resolve(true))
          .catch(() => resolve(false));
      }
    } catch {
      resolve(false);
    }
  });
}

export function syncExtensionToolbarIconFromSettings(
  settings: {
    theme?: ThemeId;
    accentColor?: AccentPresetId;
    customAccentColor?: string;
  },
  systemPrefersDark: boolean
): Promise<boolean> {
  const themeDef = resolveConcreteTheme(
    settings.theme ?? 'macos-dark',
    systemPrefersDark
  );
  const palette = resolveBrandLogoPalette(
    themeDef,
    settings.accentColor ?? 'theme',
    settings.customAccentColor ?? '#007aff'
  );
  return syncExtensionToolbarIcon(palette);
}

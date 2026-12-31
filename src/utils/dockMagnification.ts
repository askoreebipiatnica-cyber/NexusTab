/**
 * Pure continuous macOS Dock fisheye magnification math.
 * Computes smooth C1-continuous raised-cosine bell magnification,
 * upward shelf lift, neighbor horizontal breathing margin, and
 * subtle bottom reflection glow from continuous pointer-X coordinates.
 */

import { MessengerDockSize } from '../state/types';

export interface DockMagnificationConfig {
  baseSize: number;
  maxScale: number;
  influenceRadius: number;
  liftFactor: number;
}

export interface DockItemMagnification {
  scale: number;
  intensity: number;
  translateY: number;
  extraMarginPx: number;
  cssTransform: string;
}

export const RESTING_DOCK_MAGNIFICATION: DockItemMagnification = {
  scale: 1,
  intensity: 0,
  translateY: 0,
  extraMarginPx: 0,
  cssTransform: 'translate3d(0, 0px, 0) scale(1)',
};

export function getDockMagnificationConfig(
  dockSize: MessengerDockSize
): DockMagnificationConfig {
  switch (dockSize) {
    case 'compact':
      return {
        baseSize: 40,
        maxScale: 1.48,
        influenceRadius: 112,
        liftFactor: 0.42,
      };
    case 'large':
      return {
        baseSize: 56,
        maxScale: 1.4,
        influenceRadius: 146,
        liftFactor: 0.36,
      };
    case 'normal':
    default:
      return {
        baseSize: 48,
        maxScale: 1.46,
        influenceRadius: 128,
        liftFactor: 0.38,
      };
  }
}

function roundTo(value: number, decimals: number): number {
  const factor = Math.pow(10, decimals);
  const rounded = Math.round(value * factor) / factor;
  return rounded === 0 ? 0 : rounded;
}

/**
 * Computes the continuous raised-cosine macOS Dock magnification state for a single icon
 * given the pointer's X coordinate and the icon's resting center X coordinate.
 */
export function computeContinuousDockMagnification(params: {
  pointerX: number | null;
  itemCenterX: number;
  config: DockMagnificationConfig;
  isPressed: boolean;
  animationsAllowed: boolean;
}): DockItemMagnification {
  const { pointerX, itemCenterX, config, isPressed, animationsAllowed } = params;

  if (!animationsAllowed) {
    if (isPressed) {
      return {
        scale: 0.94,
        intensity: 0,
        translateY: 0,
        extraMarginPx: 0,
        cssTransform: 'translate3d(0, 0px, 0) scale(0.94)',
      };
    }
    return RESTING_DOCK_MAGNIFICATION;
  }

  let intensity = 0;
  if (
    pointerX !== null &&
    Number.isFinite(pointerX) &&
    Number.isFinite(itemCenterX) &&
    config.influenceRadius > 0
  ) {
    const distance = Math.abs(pointerX - itemCenterX);
    if (distance < config.influenceRadius) {
      // C1-continuous raised cosine bell: 1 at d=0, smooth 0 slope at d=R
      const ratio = distance / config.influenceRadius;
      intensity = 0.5 * (1 + Math.cos(Math.PI * ratio));
    }
  }

  if (intensity === 0 && !isPressed) {
    return RESTING_DOCK_MAGNIFICATION;
  }

  const baseScale = 1 + (config.maxScale - 1) * intensity;
  const effectiveScale = isPressed ? baseScale * 0.9 : baseScale;
  const scale = roundTo(effectiveScale, 3);
  const extraMarginPx = roundTo(
    Math.max(0, ((baseScale - 1) * config.baseSize) / 2),
    2
  );
  const liftBase = isPressed ? Math.max(0, (baseScale - 1) * 0.5) : baseScale - 1;
  const translateY = roundTo(-liftBase * config.baseSize * config.liftFactor, 2);

  return {
    scale,
    intensity: roundTo(intensity, 3),
    translateY,
    extraMarginPx,
    cssTransform: `translate3d(0, ${translateY}px, 0) scale(${scale})`,
  };
}

/**
 * Finds the index of the icon whose resting center is closest to the pointer
 * (within a generous slot hit radius) so tooltips track smoothly without gaps.
 */
export function findClosestDockItemIndex(
  pointerX: number | null,
  centers: ReadonlyArray<number>,
  maxDistancePx: number
): number | null {
  if (pointerX === null || !Number.isFinite(pointerX) || centers.length === 0) {
    return null;
  }
  let bestIdx: number | null = null;
  let bestDist = maxDistancePx;
  for (let i = 0; i < centers.length; i += 1) {
    const dist = Math.abs(pointerX - centers[i]);
    if (dist <= bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

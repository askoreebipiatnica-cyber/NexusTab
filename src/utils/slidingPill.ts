/**
 * Pure geometry helpers for spring-driven Sliding Pill Tab Indicators.
 * Keeps coordinate math, scroll-offset compensation, subpixel rounding,
 * and compositor transform generation framework-free and unit-testable.
 */

export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface SlidingPillGeometry {
  left: number;
  top: number;
  width: number;
  height: number;
  visible: boolean;
}

export const HIDDEN_SLIDING_PILL: SlidingPillGeometry = {
  left: 0,
  top: 0,
  width: 0,
  height: 0,
  visible: false,
};

function snapHalfPixel(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 2) / 2;
}

/**
 * Computes the indicator rect relative to its positioned container,
 * accounting for horizontal/vertical scroll offsets inside scrollable tab bars.
 */
export function computeSlidingPillRect(
  containerRect: RectLike | null | undefined,
  itemRect: RectLike | null | undefined,
  scrollLeft: number = 0,
  scrollTop: number = 0,
  borderLeft: number = 0,
  borderTop: number = 0
): SlidingPillGeometry {
  if (!containerRect || !itemRect) {
    return HIDDEN_SLIDING_PILL;
  }

  const width = snapHalfPixel(itemRect.width);
  const height = snapHalfPixel(itemRect.height);

  if (width <= 0 || height <= 0) {
    return HIDDEN_SLIDING_PILL;
  }

  const safeScrollLeft = Number.isFinite(scrollLeft) ? scrollLeft : 0;
  const safeScrollTop = Number.isFinite(scrollTop) ? scrollTop : 0;
  const safeBorderLeft = Number.isFinite(borderLeft) ? borderLeft : 0;
  const safeBorderTop = Number.isFinite(borderTop) ? borderTop : 0;

  const left = snapHalfPixel(
    itemRect.left - containerRect.left - safeBorderLeft + safeScrollLeft
  );
  const top = snapHalfPixel(
    itemRect.top - containerRect.top - safeBorderTop + safeScrollTop
  );

  return {
    left,
    top,
    width,
    height,
    visible: true,
  };
}

/**
 * Returns true if the pill geometry changed meaningfully beyond subpixel jitter.
 */
export function hasSlidingPillChanged(
  prev: SlidingPillGeometry,
  next: SlidingPillGeometry,
  epsilon: number = 0.5
): boolean {
  if (prev.visible !== next.visible) return true;
  if (!prev.visible && !next.visible) return false;
  return (
    Math.abs(prev.left - next.left) >= epsilon ||
    Math.abs(prev.top - next.top) >= epsilon ||
    Math.abs(prev.width - next.width) >= epsilon ||
    Math.abs(prev.height - next.height) >= epsilon
  );
}

/**
 * Converts pill geometry into GPU-composited inline styles.
 * Uses translate3d for crisp hardware-accelerated gliding.
 */
export function buildSlidingPillStyle(
  geometry: SlidingPillGeometry,
  hidden: boolean = false
): {
  transform: string;
  width: string;
  height: string;
  opacity: number;
} {
  const isShown = geometry.visible && !hidden;
  return {
    transform: `translate3d(${geometry.left}px, ${geometry.top}px, 0)`,
    width: `${geometry.width}px`,
    height: `${geometry.height}px`,
    opacity: isShown ? 1 : 0,
  };
}

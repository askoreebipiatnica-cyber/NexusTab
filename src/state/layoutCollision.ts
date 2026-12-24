export type FloatingElementId =
  | 'search'
  | 'weather'
  | 'calculator'
  | 'notes'
  | 'currency';

export interface RectBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export const VIEWPORT_PADDING = 16;
export const COLLISION_GAP = 14;

/**
 * Strictly clamp a rectangle's top-left (x, y) within the visible viewport
 * enforcing a 16px safety margin on all four edges.
 */
export function clampToViewport(
  x: number,
  y: number,
  width: number,
  height: number,
  viewportWidth: number,
  viewportHeight: number,
  padding: number = VIEWPORT_PADDING
): Point2D {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const maxX = Math.max(padding, viewportWidth - safeW - padding);
  const maxY = Math.max(padding, viewportHeight - safeH - padding);

  return {
    x: Math.round(Math.min(Math.max(padding, x), maxX)),
    y: Math.round(Math.min(Math.max(padding, y), maxY)),
  };
}

/**
 * Semantic alias for clamping a widget rect inside the 16px viewport safe area.
 */
export function clampToSafeArea(
  x: number,
  y: number,
  width: number,
  height: number,
  viewportWidth: number,
  viewportHeight: number,
  padding: number = VIEWPORT_PADDING
): Point2D {
  return clampToViewport(
    x,
    y,
    width,
    height,
    viewportWidth,
    viewportHeight,
    padding
  );
}

export interface AnchoredPositionRecord {
  xPct: number;
  yPct: number;
  isManualPosition?: boolean;
  anchorX?: 'left' | 'right';
  anchorY?: 'top' | 'bottom';
  offsetX?: number;
  offsetY?: number;
}

/**
 * Computes a viewport-edge-anchored manual position so widgets stay pinned to the exact
 * pixel offset from the nearest screen edges when a browser side panel opens and closes.
 */
export function createAnchoredPosition(
  x: number,
  y: number,
  width: number,
  height: number,
  viewportWidth: number,
  viewportHeight: number
): AnchoredPositionRecord {
  const safeVw = Math.max(1, viewportWidth);
  const safeVh = Math.max(1, viewportHeight);
  const leftDist = Math.max(0, x);
  const rightDist = Math.max(0, safeVw - (x + width));
  const topDist = Math.max(0, y);
  const bottomDist = Math.max(0, safeVh - (y + height));

  const anchorX: 'left' | 'right' = rightDist < leftDist ? 'right' : 'left';
  const anchorY: 'top' | 'bottom' = bottomDist < topDist ? 'bottom' : 'top';

  return {
    xPct: Number(((x / safeVw) * 100).toFixed(3)),
    yPct: Number(((y / safeVh) * 100).toFixed(3)),
    isManualPosition: true,
    anchorX,
    anchorY,
    offsetX: Math.round(anchorX === 'right' ? rightDist : leftDist),
    offsetY: Math.round(anchorY === 'bottom' ? bottomDist : topDist),
  };
}

/**
 * Resolves a stored position into screen pixels for the current viewport size,
 * preferring exact edge-anchored offsets when present (with backward compatibility for xPct/yPct).
 */
export function resolveStoredPosition(
  storedPos: AnchoredPositionRecord,
  width: number,
  height: number,
  viewportWidth: number,
  viewportHeight: number,
  padding: number = VIEWPORT_PADDING
): Point2D {
  const rawX =
    storedPos.anchorX && typeof storedPos.offsetX === 'number'
      ? storedPos.anchorX === 'right'
        ? viewportWidth - width - storedPos.offsetX
        : storedPos.offsetX
      : (storedPos.xPct / 100) * viewportWidth;

  const rawY =
    storedPos.anchorY && typeof storedPos.offsetY === 'number'
      ? storedPos.anchorY === 'bottom'
        ? viewportHeight - height - storedPos.offsetY
        : storedPos.offsetY
      : (storedPos.yPct / 100) * viewportHeight;

  return clampToSafeArea(
    rawX,
    rawY,
    width,
    height,
    viewportWidth,
    viewportHeight,
    padding
  );
}

/**
 * Check whether two axis-aligned rectangles overlap when expanded by `gap` (default 14px).
 */
export function rectsOverlapWithGap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
  gap: number = COLLISION_GAP
): boolean {
  return (
    a.x < b.x + b.width + gap &&
    a.x + a.width + gap > b.x &&
    a.y < b.y + b.height + gap &&
    a.y + a.height + gap > b.y
  );
}

/**
 * Check if a candidate rectangle collides with any obstacle in `obstacles`.
 */
export function hasAnyCollision(
  candidate: { x: number; y: number; width: number; height: number },
  obstacles: ReadonlyArray<RectBox>,
  ignoreId?: string,
  gap: number = COLLISION_GAP
): boolean {
  for (const obs of obstacles) {
    if (ignoreId && obs.id === ignoreId) continue;
    if (obs.width <= 0 || obs.height <= 0) continue;
    if (rectsOverlapWithGap(candidate, obs, gap)) {
      return true;
    }
  }
  return false;
}

/**
 * Axis-separated AABB collision resolution for smooth, jitter-free physical sliding
 * during `onPointerMove`.
 *
 * 1. Clamps `(targetX, targetY)` to the viewport (`16px` padding).
 * 2. If `(targetX, targetY)` is completely free, moves directly there.
 * 3. If blocked, resolves horizontal movement along X up to the exact `obs + GAP` contact boundary,
 *    then resolves vertical movement along Y from the new X position up to the exact `obs + GAP` contact boundary.
 */
export function resolveAxisSeparatedMove(params: {
  currentX: number;
  currentY: number;
  targetX: number;
  targetY: number;
  width: number;
  height: number;
  obstacles: ReadonlyArray<RectBox>;
  ignoreId?: string;
  viewportWidth: number;
  viewportHeight: number;
  padding?: number;
  gap?: number;
}): Point2D {
  const {
    currentX,
    currentY,
    targetX,
    targetY,
    width,
    height,
    obstacles,
    ignoreId,
    viewportWidth,
    viewportHeight,
    padding = VIEWPORT_PADDING,
    gap = COLLISION_GAP,
  } = params;

  const activeObstacles = obstacles.filter(
    (o) => (!ignoreId || o.id !== ignoreId) && o.width > 0 && o.height > 0
  );

  // Clamp starting position if it was slightly outside viewport
  const safeCurrent = clampToViewport(
    currentX,
    currentY,
    width,
    height,
    viewportWidth,
    viewportHeight,
    padding
  );

  const clampedTarget = clampToViewport(
    targetX,
    targetY,
    width,
    height,
    viewportWidth,
    viewportHeight,
    padding
  );

  // Fast path: target position is completely free
  if (
    !hasAnyCollision(
      { x: clampedTarget.x, y: clampedTarget.y, width, height },
      activeObstacles,
      undefined,
      gap
    )
  ) {
    return clampedTarget;
  }

  // Step 1: Slide along X axis while keeping Y = safeCurrent.y
  let resolvedX = clampedTarget.x;
  const dx = clampedTarget.x - safeCurrent.x;

  if (dx !== 0) {
    for (const obs of activeObstacles) {
      // Check vertical overlap at safeCurrent.y
      const overlapsY =
        safeCurrent.y < obs.y + obs.height + gap &&
        safeCurrent.y + height + gap > obs.y;
      if (!overlapsY) continue;

      if (dx > 0 && safeCurrent.x + width + gap <= obs.x + 1) {
        // Moving right toward obstacle's left edge
        const limitRight = obs.x - gap - width;
        if (resolvedX > limitRight) {
          resolvedX = Math.max(safeCurrent.x, limitRight);
        }
      } else if (dx < 0 && safeCurrent.x >= obs.x + obs.width + gap - 1) {
        // Moving left toward obstacle's right edge
        const limitLeft = obs.x + obs.width + gap;
        if (resolvedX < limitLeft) {
          resolvedX = Math.min(safeCurrent.x, limitLeft);
        }
      }
    }

    resolvedX = clampToViewport(
      resolvedX,
      safeCurrent.y,
      width,
      height,
      viewportWidth,
      viewportHeight,
      padding
    ).x;

    if (
      hasAnyCollision(
        { x: resolvedX, y: safeCurrent.y, width, height },
        activeObstacles,
        undefined,
        gap
      )
    ) {
      resolvedX = safeCurrent.x;
    }
  }

  // Step 2: Slide along Y axis from resolvedX
  let resolvedY = clampedTarget.y;
  const dy = clampedTarget.y - safeCurrent.y;

  if (dy !== 0) {
    for (const obs of activeObstacles) {
      // Check horizontal overlap at resolvedX
      const overlapsX =
        resolvedX < obs.x + obs.width + gap &&
        resolvedX + width + gap > obs.x;
      if (!overlapsX) continue;

      if (dy > 0 && safeCurrent.y + height + gap <= obs.y + 1) {
        // Moving down toward obstacle's top edge
        const limitBottom = obs.y - gap - height;
        if (resolvedY > limitBottom) {
          resolvedY = Math.max(safeCurrent.y, limitBottom);
        }
      } else if (dy < 0 && safeCurrent.y >= obs.y + obs.height + gap - 1) {
        // Moving up toward obstacle's bottom edge
        const limitTop = obs.y + obs.height + gap;
        if (resolvedY < limitTop) {
          resolvedY = Math.min(safeCurrent.y, limitTop);
        }
      }
    }

    resolvedY = clampToViewport(
      resolvedX,
      resolvedY,
      width,
      height,
      viewportWidth,
      viewportHeight,
      padding
    ).y;

    if (
      hasAnyCollision(
        { x: resolvedX, y: resolvedY, width, height },
        activeObstacles,
        undefined,
        gap
      )
    ) {
      resolvedY = safeCurrent.y;
    }
  }

  return {
    x: Math.round(resolvedX),
    y: Math.round(resolvedY),
  };
}

/**
 * Find the nearest collision-free position around `(targetX, targetY)` within the viewport.
 * Used on `onPointerUp` (if released over an occupied spot), when enabling a widget,
 * when expanding mini-weather to full-weather, or on window resize.
 */
export function findNearestFreePosition(params: {
  targetX: number;
  targetY: number;
  width: number;
  height: number;
  obstacles: ReadonlyArray<RectBox>;
  ignoreId?: string;
  viewportWidth: number;
  viewportHeight: number;
  padding?: number;
  gap?: number;
}): Point2D {
  const {
    targetX,
    targetY,
    width,
    height,
    obstacles,
    ignoreId,
    viewportWidth,
    viewportHeight,
    padding = VIEWPORT_PADDING,
    gap = COLLISION_GAP,
  } = params;

  const activeObstacles = obstacles.filter(
    (o) => (!ignoreId || o.id !== ignoreId) && o.width > 0 && o.height > 0
  );

  const clamped = clampToViewport(
    targetX,
    targetY,
    width,
    height,
    viewportWidth,
    viewportHeight,
    padding
  );

  if (
    !hasAnyCollision(
      { x: clamped.x, y: clamped.y, width, height },
      activeObstacles,
      undefined,
      gap
    )
  ) {
    return clamped;
  }

  const candidates: Point2D[] = [];
  const safeMinX = padding;
  const safeMaxX = Math.max(padding, viewportWidth - padding - Math.max(1, width));
  const safeMinY = padding;
  const safeMaxY = Math.max(padding, viewportHeight - padding - Math.max(1, height));

  // 1. Exact boundary-touching snap candidates around each obstacle and viewport safe edges
  for (const obs of activeObstacles) {
    const snapXs = [
      obs.x - gap - width,
      obs.x + obs.width + gap,
      obs.x,
      obs.x + obs.width - width,
      clamped.x,
      safeMinX,
      safeMaxX,
    ];
    const snapYs = [
      obs.y - gap - height,
      obs.y + obs.height + gap,
      obs.y,
      obs.y + obs.height - height,
      clamped.y,
      safeMinY,
      safeMaxY,
    ];
    for (const sx of snapXs) {
      for (const sy of snapYs) {
        candidates.push(
          clampToViewport(
            sx,
            sy,
            width,
            height,
            viewportWidth,
            viewportHeight,
            padding
          )
        );
      }
    }
  }

  // 2. Spiral / concentric grid search around clamped target
  const step = 20;
  const maxRadius = Math.max(viewportWidth, viewportHeight);
  for (let r = step; r <= maxRadius; r += step) {
    for (let dx = -r; dx <= r; dx += step) {
      candidates.push(
        clampToViewport(
          clamped.x + dx,
          clamped.y - r,
          width,
          height,
          viewportWidth,
          viewportHeight,
          padding
        )
      );
      candidates.push(
        clampToViewport(
          clamped.x + dx,
          clamped.y + r,
          width,
          height,
          viewportWidth,
          viewportHeight,
          padding
        )
      );
    }
    for (let dy = -r + step; dy <= r - step; dy += step) {
      candidates.push(
        clampToViewport(
          clamped.x - r,
          clamped.y + dy,
          width,
          height,
          viewportWidth,
          viewportHeight,
          padding
        )
      );
      candidates.push(
        clampToViewport(
          clamped.x + r,
          clamped.y + dy,
          width,
          height,
          viewportWidth,
          viewportHeight,
          padding
        )
      );
    }
  }

  let bestPoint: Point2D | null = null;
  let bestDistSq = Number.POSITIVE_INFINITY;

  for (const c of candidates) {
    const distSq = (c.x - clamped.x) ** 2 + (c.y - clamped.y) ** 2;
    if (distSq >= bestDistSq) continue;
    if (
      !hasAnyCollision(
        { x: c.x, y: c.y, width, height },
        activeObstacles,
        undefined,
        gap
      )
    ) {
      bestDistSq = distSq;
      bestPoint = c;
    }
  }

  return bestPoint || clamped;
}

/**
 * Clamp a widget to viewport safe area (`16px`) and resolve collisions (`14px` gap)
 * against active obstacles (used when widgets expand, collapse, resize, or wrap text).
 */
export function resolveWidgetCollision(params: {
  targetX: number;
  targetY: number;
  width: number;
  height: number;
  obstacles: ReadonlyArray<RectBox>;
  ignoreId?: string;
  viewportWidth: number;
  viewportHeight: number;
  padding?: number;
  gap?: number;
}): Point2D {
  return findNearestFreePosition(params);
}

/**
 * Compute the responsive default width of the Spotlight SearchBar matching CSS `clamp(320px, 46vw, 680px)`.
 */
export function computeDefaultSearchBarWidth(viewportWidth: number): number {
  const clamped = Math.round(
    Math.min(680, Math.max(320, viewportWidth * 0.46))
  );
  return Math.min(clamped, Math.max(280, viewportWidth - VIEWPORT_PADDING * 2));
}

/**
 * Default starting position for each floating desktop element before custom dragging.
 */
export function getDefaultElementPosition(
  id: FloatingElementId,
  width: number,
  height: number,
  viewportWidth: number,
  viewportHeight: number
): Point2D {
  switch (id) {
    case 'search': {
      // Strictly centered horizontally on the same vertical line as the top header (top: 16px)
      const centeredX = Math.round((viewportWidth - width) / 2);
      return clampToViewport(
        centeredX,
        16,
        width,
        height,
        viewportWidth,
        viewportHeight
      );
    }
    case 'weather':
      // Top-left below the Nexus Tab brand block
      return clampToViewport(
        24,
        72,
        width,
        height,
        viewportWidth,
        viewportHeight
      );
    case 'notes':
      // Top-right below the top action buttons
      return clampToViewport(
        viewportWidth - width - 24,
        72,
        width,
        height,
        viewportWidth,
        viewportHeight
      );
    case 'calculator':
      // Bottom-left corner
      return clampToViewport(
        24,
        viewportHeight - height - 24,
        width,
        height,
        viewportWidth,
        viewportHeight
      );
    case 'currency':
      // Bottom-right corner
      return clampToViewport(
        viewportWidth - width - 24,
        viewportHeight - height - 24,
        width,
        height,
        viewportWidth,
        viewportHeight
      );
  }
}

/**
 * Centralized live registry of active bounding rectangles (`DOMRect`: `x, y, width, height`)
 * for all enabled floating elements and protected static zones.
 */
const ACTIVE_LAYOUT_RECTS = new Map<string, RectBox>();
const LAYOUT_LISTENERS = new Set<(sourceId?: string) => void>();

export function notifyLayoutListeners(sourceId?: string): void {
  for (const listener of LAYOUT_LISTENERS) {
    listener(sourceId);
  }
}

export function subscribeToLayoutChanges(
  listener: (sourceId?: string) => void
): () => void {
  LAYOUT_LISTENERS.add(listener);
  return () => {
    LAYOUT_LISTENERS.delete(listener);
  };
}

export function registerLayoutRect(rect: RectBox, silent: boolean = false): void {
  ACTIVE_LAYOUT_RECTS.set(rect.id, rect);
  if (!silent) {
    notifyLayoutListeners(rect.id);
  }
}

/**
 * Immediately remove an element's rectangle from the collision engine
 * (e.g. when closing a widget via its `×` button) so no invisible obstacle remains.
 */
export function unregisterLayoutRect(id: string, silent: boolean = false): void {
  const existed = ACTIVE_LAYOUT_RECTS.delete(id);
  if (existed && !silent) {
    notifyLayoutListeners(id);
  }
}

export function getRegisteredObstacles(ignoreId?: string): RectBox[] {
  const list: RectBox[] = [];
  for (const rect of ACTIVE_LAYOUT_RECTS.values()) {
    if (ignoreId && rect.id === ignoreId) continue;
    if (rect.width > 0 && rect.height > 0) {
      list.push(rect);
    }
  }
  return list;
}


import { SpeedDialItem } from '../state/types';

export const GRID_DND_HYSTERESIS_PX = 14;
export const FOLDER_MERGE_DWELL_MS = 350;

export interface Point2D {
  x: number;
  y: number;
}

export interface GridSlotRect {
  index: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  squircleCenterX: number;
  squircleCenterY: number;
  squircleSize: number;
}

export interface GridDragDecision {
  nextSlotIndex: number;
  hoveredMergeTargetId: string | null;
}

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function hasPassedSquircleCenter(
  fromSlot: GridSlotRect,
  toSlot: GridSlotRect,
  dragCenter: Point2D,
  coreHalf: number
): boolean {
  const dx = toSlot.squircleCenterX - fromSlot.squircleCenterX;
  const dy = toSlot.squircleCenterY - fromSlot.squircleCenterY;

  // Same row (horizontal movement): require crossing past the far edge of the target's center core
  if (Math.abs(dy) <= Math.max(20, toSlot.squircleSize * 0.35)) {
    if (dx > 0) {
      return dragCenter.x > toSlot.squircleCenterX + coreHalf;
    }
    if (dx < 0) {
      return dragCenter.x < toSlot.squircleCenterX - coreHalf;
    }
  }

  // Vertical / multi-row jump: require crossing past the vertical center core
  if (Math.abs(dx) <= Math.max(20, toSlot.squircleSize * 0.45)) {
    if (dy > 0) {
      return dragCenter.y > toSlot.squircleCenterY + coreHalf;
    }
    if (dy < 0) {
      return dragCenter.y < toSlot.squircleCenterY - coreHalf;
    }
  }

  // Diagonal jump across rows: allow midpoint swap whenever outside the squircle core
  return (
    Math.abs(dragCenter.x - toSlot.squircleCenterX) > coreHalf ||
    Math.abs(dragCenter.y - toSlot.squircleCenterY) > coreHalf
  );
}

/**
 * Compute live grid slot reordering with midpoint distance + hysteresis buffer
 * and strict-center merge detection (which only commits into folder-merge after 350ms dwell).
 */
export function computeGridDragDecision(params: {
  slotRects: ReadonlyArray<GridSlotRect>;
  items: ReadonlyArray<Pick<SpeedDialItem, 'id' | 'type'>>;
  draggedId: string;
  draggedType: 'bookmark' | 'folder';
  currentSlotIndex: number;
  dragCenter: Point2D;
  pointer: Point2D;
  lockedMergeTargetId?: string | null;
  hysteresisPx?: number;
}): GridDragDecision {
  const {
    slotRects,
    items,
    draggedId,
    draggedType,
    currentSlotIndex,
    dragCenter,
    pointer,
    lockedMergeTargetId = null,
    hysteresisPx = GRID_DND_HYSTERESIS_PX,
  } = params;

  if (
    slotRects.length <= 1 ||
    items.length !== slotRects.length ||
    currentSlotIndex < 0 ||
    currentSlotIndex >= slotRects.length
  ) {
    return { nextSlotIndex: currentSlotIndex, hoveredMergeTargetId: null };
  }

  const currentSlot = slotRects[currentSlotIndex];

  // 1. Strict-center hover detection for bookmark -> folder (or bookmark -> bookmark) merge
  if (draggedType === 'bookmark') {
    for (let j = 0; j < slotRects.length; j += 1) {
      if (j === currentSlotIndex) continue;
      const item = items[j];
      if (!item || item.id === draggedId) continue;

      const rect = slotRects[j];
      const baseHalf = Math.max(12, Math.round(rect.squircleSize * 0.22));
      const effectiveHalf =
        lockedMergeTargetId === item.id ? baseHalf + 10 : baseHalf;

      if (
        Math.abs(pointer.x - rect.squircleCenterX) <= effectiveHalf &&
        Math.abs(pointer.y - rect.squircleCenterY) <= effectiveHalf
      ) {
        return {
          nextSlotIndex: currentSlotIndex,
          hoveredMergeTargetId: item.id,
        };
      }
    }
  }

  // 2. Nearest slot center with midpoint hysteresis buffer
  const currentDist = dist(dragCenter, {
    x: currentSlot.centerX,
    y: currentSlot.centerY,
  });

  let bestIndex = currentSlotIndex;
  let bestDist = currentDist;

  for (let j = 0; j < slotRects.length; j += 1) {
    if (j === currentSlotIndex) continue;
    const candidate = slotRects[j];
    const candidateDist = dist(dragCenter, {
      x: candidate.centerX,
      y: candidate.centerY,
    });

    if (candidateDist + hysteresisPx >= bestDist) {
      continue;
    }

    // For bookmarks, guard against swapping away a mergeable tile before the pointer
    // has passed beyond its squircle center core (prevents ping-pong when aiming at a folder)
    if (draggedType === 'bookmark') {
      const coreHalf = Math.max(12, Math.round(candidate.squircleSize * 0.22));
      const alignedWithSquircleBand =
        Math.abs(pointer.y - candidate.squircleCenterY) <=
        candidate.squircleSize * 0.45;
      if (
        alignedWithSquircleBand &&
        !hasPassedSquircleCenter(currentSlot, candidate, dragCenter, coreHalf)
      ) {
        continue;
      }
    }

    bestIndex = j;
    bestDist = candidateDist;
  }

  return {
    nextSlotIndex: bestIndex,
    hoveredMergeTargetId: null,
  };
}

/**
 * Move an item inside `items` from `fromIndex` to `toIndex` immutably.
 */
export function moveArrayItemIndex<T>(
  items: ReadonlyArray<T>,
  fromIndex: number,
  toIndex: number
): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return [...items];
  }
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/**
 * Hit-test pointer coordinates against workspace pill rects (`[data-workspace-drop-id]`).
 */
export function findHoveredWorkspaceDropId(
  pointer: Point2D,
  workspaceRects: ReadonlyArray<{ id: string; rect: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'> }>,
  activeWorkspaceId: string
): string | null {
  for (const entry of workspaceRects) {
    if (entry.id === activeWorkspaceId) continue;
    const { left, right, top, bottom } = entry.rect;
    if (
      pointer.x >= left &&
      pointer.x <= right &&
      pointer.y >= top &&
      pointer.y <= bottom
    ) {
      return entry.id;
    }
  }
  return null;
}

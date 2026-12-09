import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useApp } from '../../state/AppContext';
import {
  clampToViewport,
  COLLISION_GAP,
  findNearestFreePosition,
  FloatingElementId,
  getDefaultElementPosition,
  getRegisteredObstacles,
  hasAnyCollision,
  notifyLayoutListeners,
  Point2D,
  registerLayoutRect,
  resolveAxisSeparatedMove,
  subscribeToLayoutChanges,
  unregisterLayoutRect,
  VIEWPORT_PADDING,
} from '../../state/layoutCollision';

/**
 * Hook to register a static protected desktop zone (e.g. top-left Nexus Tab logo, top-right action buttons)
 * so floating widgets and the search bar never overlap it.
 */
export function useStaticObstacleZone(
  id: string,
  ref: React.RefObject<HTMLElement | null>,
  enabled: boolean = true
): void {
  useEffect(() => {
    if (!enabled) {
      unregisterLayoutRect(id);
      return;
    }

    const updateZoneRect = () => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        registerLayoutRect(
          {
            id,
            x: Math.round(r.left),
            y: Math.round(r.top),
            width: Math.round(r.width),
            height: Math.round(r.height),
          },
          true
        );
      }
    };

    updateZoneRect();
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateZoneRect)
        : null;
    if (ro && ref.current) {
      ro.observe(ref.current);
    }
    window.addEventListener('resize', updateZoneRect);

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateZoneRect);
      unregisterLayoutRect(id, true);
    };
  }, [id, ref, enabled]);
}

interface DesktopDraggableProps {
  id: FloatingElementId;
  estimatedWidth: number;
  estimatedHeight: number;
  className?: string;
  style?: React.CSSProperties;
  testId?: string;
  elevated?: boolean;
  dataAttributes?: Record<string, string>;
  onPositionResolved?: (
    pos: Point2D,
    viewport: { width: number; height: number }
  ) => void;
  onClose?: () => void;
  closeButtonPositionClass?: string;
  children: React.ReactNode;
}

/**
 * Unified free desktop drag-and-drop wrapper for SearchBar, WeatherWidget, NotesWidget,
 * CalculatorWidget, and CurrencyWidget.
 *
 * Uses Pointer Events + ResizeObserver + centralized AABB collision resolution (`layoutCollision.ts`):
 * - Enforces 16px viewport edge clamping on all 4 sides.
 * - Prevents overlapping any other floating element or protected top-corner zone (GAP = 14px).
 * - Slides smoothly along neighboring widget boundaries during `onPointerMove`.
 * - Auto-separates conflicting elements on enable, resize, or mode toggle.
 * - Renders a hover-revealed macOS mini-close button (`×`, 22×22 px) when `onClose` is provided,
 *   with immediate collision registry cleanup and a 150ms scale(0.95) + opacity:0 exit transition.
 */
export const DesktopDraggable: React.FC<DesktopDraggableProps> = ({
  id,
  estimatedWidth,
  estimatedHeight,
  className = '',
  style,
  testId,
  elevated = false,
  dataAttributes,
  onPositionResolved,
  onClose,
  closeButtonPositionClass = 'top-3.5 right-3.5',
  children,
}) => {
  const { state, t, updateElementPosition } = useApp();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const [viewport, setViewport] = useState<{ width: number; height: number }>(
    () => ({
      width: typeof window !== 'undefined' ? window.innerWidth : 1440,
      height: typeof window !== 'undefined' ? window.innerHeight : 900,
    })
  );

  const [measuredSize, setMeasuredSize] = useState<{
    width: number;
    height: number;
  }>({
    width: estimatedWidth,
    height: estimatedHeight,
  });

  const [dragPos, setDragPos] = useState<Point2D | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isClosing, setIsClosing] = useState<boolean>(false);
  const [layoutTick, setLayoutTick] = useState<number>(0);

  // Stored normalized position ({ xPct, yPct, isManualPosition } | null)
  const storedPos =
    state.widgets.positions?.[id] !== undefined
      ? state.widgets.positions[id]
      : id === 'weather'
        ? state.widgets.weather.position
        : null;

  // For the SearchBar, only treat a stored position as active if the user explicitly dragged it (`isManualPosition === true`)
  const hasManualPosition =
    id === 'search'
      ? Boolean(storedPos && storedPos.isManualPosition === true)
      : Boolean(storedPos);

  // Listen to layout changes from other elements
  useEffect(() => {
    const unsubscribe = subscribeToLayoutChanges(() => {
      setLayoutTick((t) => t + 1);
    });
    return () => {
      unsubscribe();
      unregisterLayoutRect(id, true);
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, [id]);

  // Track exact live element dimensions with ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nextW = Math.round(rect.width);
        const nextH = Math.round(rect.height);
        setMeasuredSize((prev) =>
          Math.abs(prev.width - nextW) > 1 || Math.abs(prev.height - nextH) > 1
            ? { width: nextW, height: nextH }
            : prev
        );
      }
    };

    measure();
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);

    return () => {
      ro?.disconnect();
    };
  }, [estimatedWidth, estimatedHeight]);

  // Track window resize
  useEffect(() => {
    const handleResize = () => {
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Compute desired base position before collision check
  const getBasePosition = useCallback((): Point2D => {
    const w = measuredSize.width || estimatedWidth;
    const h = measuredSize.height || estimatedHeight;

    if (hasManualPosition && storedPos) {
      const rawX = (storedPos.xPct / 100) * viewport.width;
      const rawY = (storedPos.yPct / 100) * viewport.height;
      return clampToViewport(
        rawX,
        rawY,
        w,
        h,
        viewport.width,
        viewport.height,
        VIEWPORT_PADDING
      );
    }

    return getDefaultElementPosition(
      id,
      w,
      h,
      viewport.width,
      viewport.height
    );
  }, [
    estimatedHeight,
    estimatedWidth,
    hasManualPosition,
    id,
    measuredSize.height,
    measuredSize.width,
    storedPos,
    viewport.height,
    viewport.width,
  ]);

  // Compute collision-free effective position
  const computeResolvedPosition = useCallback((): Point2D => {
    const w = measuredSize.width || estimatedWidth;
    const h = measuredSize.height || estimatedHeight;

    if (dragPos) {
      return clampToViewport(
        dragPos.x,
        dragPos.y,
        w,
        h,
        viewport.width,
        viewport.height,
        VIEWPORT_PADDING
      );
    }

    const base = getBasePosition();
    const obstacles = getRegisteredObstacles(id);

    // When the SearchBar has NOT been manually dragged by the user, keep it strictly horizontally centered (`x = base.x`).
    // If on a very narrow window (< 960px) it physically touches the static top-left logo or top-right actions,
    // shift only `y` downward while preserving exact horizontal centering.
    if (id === 'search' && !hasManualPosition) {
      const staticHeaderObstacles = obstacles.filter((o) =>
        o.id.startsWith('static-')
      );
      if (
        hasAnyCollision(
          { x: base.x, y: base.y, width: w, height: h },
          staticHeaderObstacles,
          id,
          4
        )
      ) {
        const safeY = Math.max(
          base.y,
          ...staticHeaderObstacles.map((o) => o.y + o.height + 10)
        );
        return clampToViewport(
          base.x,
          safeY,
          w,
          h,
          viewport.width,
          viewport.height,
          VIEWPORT_PADDING
        );
      }
      return base;
    }

    if (
      hasAnyCollision(
        { x: base.x, y: base.y, width: w, height: h },
        obstacles,
        id,
        COLLISION_GAP
      )
    ) {
      return findNearestFreePosition({
        targetX: base.x,
        targetY: base.y,
        width: w,
        height: h,
        obstacles,
        ignoreId: id,
        viewportWidth: viewport.width,
        viewportHeight: viewport.height,
        padding: VIEWPORT_PADDING,
        gap: COLLISION_GAP,
      });
    }

    return base;
  }, [
    dragPos,
    estimatedHeight,
    estimatedWidth,
    getBasePosition,
    hasManualPosition,
    id,
    measuredSize.height,
    measuredSize.width,
    viewport.height,
    viewport.width,
  ]);

  void layoutTick;
  const currentPos = computeResolvedPosition();

  // Register our current rect in ACTIVE_LAYOUT_RECTS unless closing
  useEffect(() => {
    if (isClosing) {
      unregisterLayoutRect(id);
      return;
    }

    const w = measuredSize.width || estimatedWidth;
    const h = measuredSize.height || estimatedHeight;
    const existing = getRegisteredObstacles().find((r) => r.id === id);

    registerLayoutRect(
      {
        id,
        x: currentPos.x,
        y: currentPos.y,
        width: w,
        height: h,
      },
      true
    );

    if (onPositionResolved) {
      onPositionResolved(currentPos, viewport);
    }

    const changed =
      !existing ||
      Math.abs(existing.x - currentPos.x) > 1 ||
      Math.abs(existing.y - currentPos.y) > 1 ||
      Math.abs(existing.width - w) > 1 ||
      Math.abs(existing.height - h) > 1;

    if (changed && !isDragging) {
      notifyLayoutListeners();
    }
  }, [
    currentPos,
    estimatedHeight,
    estimatedWidth,
    id,
    isClosing,
    isDragging,
    measuredSize.height,
    measuredSize.width,
    onPositionResolved,
    viewport,
  ]);

  const dragSessionRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startPosX: number;
    startPosY: number;
    lastPosX: number;
    lastPosY: number;
    width: number;
    height: number;
    moved: boolean;
  } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || isClosing) return;
    const targetEl = e.target as HTMLElement;

    const isExplicitHandle = Boolean(
      targetEl.closest('[data-drag-handle="true"]')
    );
    if (
      !isExplicitHandle &&
      targetEl.closest(
        'button, input, textarea, select, a, label, [data-no-drag="true"]'
      )
    ) {
      return;
    }

    const rect = containerRef.current?.getBoundingClientRect();
    const w =
      rect && rect.width > 0 ? Math.round(rect.width) : measuredSize.width;
    const h =
      rect && rect.height > 0 ? Math.round(rect.height) : measuredSize.height;

    dragSessionRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPosX: currentPos.x,
      startPosY: currentPos.y,
      lastPosX: currentPos.x,
      lastPosY: currentPos.y,
      width: w,
      height: h,
      moved: false,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic event pointer capture errors
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId || isClosing) return;

    const dx = e.clientX - session.startClientX;
    const dy = e.clientY - session.startClientY;

    if (!session.moved && Math.hypot(dx, dy) < 4) {
      return;
    }

    if (!session.moved) {
      session.moved = true;
      setIsDragging(true);
    }

    const desiredX = session.startPosX + dx;
    const desiredY = session.startPosY + dy;
    const obstacles = getRegisteredObstacles(id);

    const slid = resolveAxisSeparatedMove({
      currentX: session.lastPosX,
      currentY: session.lastPosY,
      targetX: desiredX,
      targetY: desiredY,
      width: session.width,
      height: session.height,
      obstacles,
      ignoreId: id,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      padding: VIEWPORT_PADDING,
      gap: COLLISION_GAP,
    });

    session.lastPosX = slid.x;
    session.lastPosY = slid.y;

    registerLayoutRect(
      {
        id,
        x: slid.x,
        y: slid.y,
        width: session.width,
        height: session.height,
      },
      true
    );
    setDragPos(slid);
  };

  const finishPointerDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const session = dragSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    if (session.moved) {
      const obstacles = getRegisteredObstacles(id);
      const finalFree = findNearestFreePosition({
        targetX: session.lastPosX,
        targetY: session.lastPosY,
        width: session.width,
        height: session.height,
        obstacles,
        ignoreId: id,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        padding: VIEWPORT_PADDING,
        gap: COLLISION_GAP,
      });

      registerLayoutRect(
        {
          id,
          x: finalFree.x,
          y: finalFree.y,
          width: session.width,
          height: session.height,
        },
        true
      );

      const xPct = Number(
        ((finalFree.x / Math.max(1, window.innerWidth)) * 100).toFixed(3)
      );
      const yPct = Number(
        ((finalFree.y / Math.max(1, window.innerHeight)) * 100).toFixed(3)
      );

      setDragPos(null);
      updateElementPosition(id, { xPct, yPct, isManualPosition: true });
      notifyLayoutListeners();
    } else {
      setDragPos(null);
    }

    dragSessionRef.current = null;
    setIsDragging(false);
  };

  const handleClosePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
  };

  const handleCloseClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!onClose || isClosing) return;

    // 1. Immediately remove this widget's obstacle rectangle from layoutCollision.ts
    unregisterLayoutRect(id);

    // 2. Trigger 150ms scale(0.95) + opacity:0 exit transition before unmounting
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      onClose();
    }, 150);
  };

  const scaleFactor = isClosing ? 0.95 : isDragging ? 1.015 : 1;

  return (
    <div
      ref={containerRef}
      data-testid={testId || `floating-element-${id}`}
      data-floating-id={id}
      data-manual-position={String(hasManualPosition)}
      {...(dataAttributes || {})}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishPointerDrag}
      onPointerCancel={finishPointerDrag}
      onLostPointerCapture={finishPointerDrag}
      style={{
        left: 0,
        top: 0,
        transform: `translate3d(${Math.round(currentPos.x)}px, ${Math.round(
          currentPos.y
        )}px, 0) scale(${scaleFactor})`,
        opacity: isClosing ? 0 : 1,
        transition: isClosing
          ? 'opacity 150ms ease, transform 150ms ease'
          : 'transform 75ms ease, opacity 150ms ease',
        touchAction: 'none',
        ...style,
      }}
      className={`group fixed select-none ${
        isClosing
          ? 'pointer-events-none z-30'
          : isDragging
            ? 'cursor-grabbing z-40'
            : elevated
              ? 'cursor-grab z-40'
              : 'cursor-grab z-30'
      } ${className}`}
    >
      {children}

      {/* macOS Hover-Revealed Circular Mini-Close Button (22x22 px) */}
      {onClose && (
        <button
          type="button"
          data-no-drag="true"
          data-testid={`close-widget-${id}`}
          aria-label={t.app.closeWidgetAria}
          onPointerDown={handleClosePointerDown}
          onClick={handleCloseClick}
          style={{
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            transition:
              'opacity 150ms ease, transform 150ms ease, background-color 150ms ease, border-color 150ms ease',
          }}
          className={`absolute ${closeButtonPositionClass} z-30 w-[22px] h-[22px] rounded-full flex items-center justify-center bg-black/30 dark:bg-white/15 border border-white/20 text-white/85 hover:bg-[rgba(255,69,58,0.85)] hover:border-white/35 hover:text-white hover:scale-105 active:scale-95 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto focus-within:opacity-100 focus-within:pointer-events-auto focus:opacity-100 focus:pointer-events-auto cursor-pointer`}
        >
          <svg
            width={11}
            height={11}
            viewBox="0 0 12 12"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M 2.5 2.5 L 9.5 9.5 M 9.5 2.5 L 2.5 9.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </button>
      )}
    </div>
  );
};

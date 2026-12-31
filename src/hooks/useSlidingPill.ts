import {
  CSSProperties,
  RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  HIDDEN_SLIDING_PILL,
  SlidingPillGeometry,
  buildSlidingPillStyle,
  computeSlidingPillRect,
  hasSlidingPillChanged,
} from '../utils/slidingPill';

interface UseSlidingPillOptions {
  activeKey: string | null;
  /** Additional dependencies that can alter tab widths/positions (labels, counts, order). */
  deps?: ReadonlyArray<unknown>;
  /** Temporarily hides the indicator (e.g. while the active tab is being dragged as a ghost). */
  hidden?: boolean;
}

interface UseSlidingPillResult<T extends HTMLElement> {
  containerRef: RefObject<T | null>;
  registerItem: (key: string) => (el: HTMLElement | null) => void;
  setItemRef: (key: string, el: HTMLElement | null) => void;
  geometry: SlidingPillGeometry;
  pillStyle: CSSProperties;
  /** True when the indicator is actively positioned and visible behind the active tab. */
  isIndicatorActive: boolean;
  /** False on initial paint so the pill snaps into place without flying in from (0, 0). */
  hasAnimated: boolean;
  measure: () => void;
}

export function useSlidingPill<T extends HTMLElement = HTMLDivElement>({
  activeKey,
  deps = [],
  hidden = false,
}: UseSlidingPillOptions): UseSlidingPillResult<T> {
  const containerRef = useRef<T | null>(null);
  const itemRefs = useRef<Map<string, HTMLElement>>(new Map());
  const regCacheRef = useRef<Map<string, (el: HTMLElement | null) => void>>(
    new Map()
  );
  const [geometry, setGeometry] = useState<SlidingPillGeometry>(
    HIDDEN_SLIDING_PILL
  );
  const [hasAnimated, setHasAnimated] = useState(false);
  const hasMeasuredVisibleRef = useRef(false);

  const setItemRef = useCallback((key: string, el: HTMLElement | null) => {
    if (el) {
      itemRefs.current.set(key, el);
    } else {
      itemRefs.current.delete(key);
    }
  }, []);

  const registerItem = useCallback(
    (key: string) => {
      let cb = regCacheRef.current.get(key);
      if (!cb) {
        cb = (el: HTMLElement | null) => setItemRef(key, el);
        regCacheRef.current.set(key, cb);
      }
      return cb;
    },
    [setItemRef]
  );

  const measure = useCallback(() => {
    const container = containerRef.current;
    if (!container || activeKey === null) {
      if (!container && hasMeasuredVisibleRef.current) {
        hasMeasuredVisibleRef.current = false;
        setHasAnimated(false);
      }
      setGeometry((prev) =>
        prev.visible ? HIDDEN_SLIDING_PILL : prev
      );
      return;
    }

    const activeEl = itemRefs.current.get(activeKey);
    if (!activeEl) {
      setGeometry((prev) =>
        prev.visible ? HIDDEN_SLIDING_PILL : prev
      );
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const itemRect = activeEl.getBoundingClientRect();
    const next = computeSlidingPillRect(
      containerRect,
      itemRect,
      container.scrollLeft,
      container.scrollTop,
      container.clientLeft,
      container.clientTop
    );

    setGeometry((prev) =>
      hasSlidingPillChanged(prev, next) ? next : prev
    );

    if (next.visible && !hasMeasuredVisibleRef.current) {
      hasMeasuredVisibleRef.current = true;
      requestAnimationFrame(() => {
        setHasAnimated(true);
      });
    }
  }, [activeKey]);

  // Synchronous measurement before paint to eliminate flicker on tab switch
  useLayoutEffect(() => {
    measure();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measure, activeKey, hidden, ...deps]);

  // Keep pill perfectly aligned on container resize, item resize, window resize, and font loads
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let rafId: number | null = null;
    const scheduleMeasure = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        measure();
      });
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(scheduleMeasure)
        : null;

    if (resizeObserver) {
      resizeObserver.observe(container);
      const activeEl = activeKey !== null ? itemRefs.current.get(activeKey) : null;
      if (activeEl) {
        resizeObserver.observe(activeEl);
      }
    }

    window.addEventListener('resize', scheduleMeasure, { passive: true });

    let fontCancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!fontCancelled) scheduleMeasure();
      });
    }

    return () => {
      fontCancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', scheduleMeasure);
    };
  }, [activeKey, measure]);

  const isIndicatorActive = geometry.visible && !hidden;

  const pillStyle = useMemo<CSSProperties>(
    () => buildSlidingPillStyle(geometry, hidden),
    [geometry, hidden]
  );

  return {
    containerRef,
    registerItem,
    setItemRef,
    geometry,
    pillStyle,
    isIndicatorActive,
    hasAnimated,
    measure,
  };
}

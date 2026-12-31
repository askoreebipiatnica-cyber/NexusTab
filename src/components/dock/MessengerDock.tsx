import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pencil, ExternalLink, RotateCcw, EyeOff, Plus } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { MessengerDockItem } from '../../state/types';
import { MessengerTileIcon } from './MessengerIcons';
import { useStaticObstacleZone } from '../layout/DesktopDraggable';
import { sanitizeHttpUrl } from '../../state/domain';
import { openExternalUrl } from '../../utils/navigation';
import {
  computeContinuousDockMagnification,
  findClosestDockItemIndex,
  getDockMagnificationConfig,
} from '../../utils/dockMagnification';
import { computeStaggerDelayMs } from '../../utils/staggerAnimation';

export interface MessengerDockProps {
  onEditMessenger: (itemId: string) => void;
  onAddMessenger: () => void;
}

interface DockContextMenuState {
  item: MessengerDockItem;
  x: number;
  y: number;
}

export const MessengerDock: React.FC<MessengerDockProps> = ({
  onEditMessenger,
  onAddMessenger,
}) => {
  const {
    state,
    t,
    updateMessengerItem,
    resetMessengerItemToDefault,
  } = useApp();

  const { settings, messengerDock } = state;

  const dockRef = useRef<HTMLElement | null>(null);
  const slotRefs = useRef<Array<HTMLDivElement | null>>([]);
  const baseCentersRef = useRef<number[]>([]);
  const rafPointerRef = useRef<number | null>(null);
  const pendingPointerXRef = useRef<number | null>(null);

  const [pointerX, setPointerX] = useState<number | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [pressedIndex, setPressedIndex] = useState<number | null>(null);
  const [isEditButtonHovered, setIsEditButtonHovered] = useState<boolean>(false);
  const [dockMenu, setDockMenu] = useState<DockContextMenuState | null>(null);

  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(
    () => {
      if (
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function'
      ) {
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      }
      return false;
    }
  );

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) =>
      setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    if (!dockMenu) return;
    const closeMenu = () => setDockMenu(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDockMenu(null);
    };
    window.addEventListener('click', closeMenu);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('click', closeMenu);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [dockMenu]);

  const enabledItems = useMemo(
    () =>
      messengerDock.items.filter(
        (i) => i.enabled && Boolean(sanitizeHttpUrl(i.url))
      ),
    [messengerDock.items]
  );
  const isDockVisible = messengerDock.showDock && enabledItems.length > 0;
  const magConfig = useMemo(
    () => getDockMagnificationConfig(messengerDock.dockSize),
    [messengerDock.dockSize]
  );

  // Invalidate resting center snapshot whenever dock size, item count, or viewport changes
  useEffect(() => {
    baseCentersRef.current = [];
    const handleResize = () => {
      baseCentersRef.current = [];
    };
    window.addEventListener('resize', handleResize, { passive: true });
    return () => {
      window.removeEventListener('resize', handleResize);
      if (rafPointerRef.current !== null) {
        window.cancelAnimationFrame(rafPointerRef.current);
      }
    };
  }, [enabledItems.length, messengerDock.dockSize]);

  const captureRestingCenters = useCallback((): number[] => {
    const centers: number[] = [];
    for (let i = 0; i < enabledItems.length; i += 1) {
      const el = slotRefs.current[i];
      if (el) {
        const rect = el.getBoundingClientRect();
        centers.push(rect.left + rect.width / 2);
      } else {
        centers.push(0);
      }
    }
    baseCentersRef.current = centers;
    return centers;
  }, [enabledItems.length]);

  const handleDockPointerEnter = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (baseCentersRef.current.length !== enabledItems.length) {
        captureRestingCenters();
      }
      setPointerX(e.clientX);
    },
    [captureRestingCenters, enabledItems.length]
  );

  const handleDockPointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (baseCentersRef.current.length !== enabledItems.length) {
        captureRestingCenters();
      }
      pendingPointerXRef.current = e.clientX;
      if (rafPointerRef.current === null) {
        rafPointerRef.current = window.requestAnimationFrame(() => {
          rafPointerRef.current = null;
          setPointerX(pendingPointerXRef.current);
        });
      }
    },
    [captureRestingCenters, enabledItems.length]
  );

  const handleDockPointerLeave = useCallback(() => {
    if (rafPointerRef.current !== null) {
      window.cancelAnimationFrame(rafPointerRef.current);
      rafPointerRef.current = null;
    }
    pendingPointerXRef.current = null;
    setPointerX(null);
    setHoveredIndex(null);
    setPressedIndex(null);
    setIsEditButtonHovered(false);
    baseCentersRef.current = [];
  }, []);

  // Register bottom Messenger Dock as a protected static obstacle zone (GAP = 14px)
  // When hidden, it is immediately removed from layoutCollision.ts
  useStaticObstacleZone('static-messenger-dock', dockRef, isDockVisible);

  if (!isDockVisible) {
    return null;
  }

  const animationsAllowed =
    settings.animationsEnabled && !prefersReducedMotion;
  const isTrackingPointer = pointerX !== null && animationsAllowed;
  const centers = baseCentersRef.current;
  const activeClosestIndex =
    pointerX !== null && centers.length === enabledItems.length
      ? findClosestDockItemIndex(pointerX, centers, magConfig.baseSize * 0.72)
      : hoveredIndex;

  const handleIconContextMenu = (
    e: React.MouseEvent,
    item: MessengerDockItem
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setDockMenu({
      item,
      x: e.clientX,
      y: e.clientY,
    });
  };

  return (
    <>
      <nav
        ref={dockRef}
        aria-label={t.messengerDock.dockAria}
        data-testid="macos-messenger-dock"
        data-dock-size={messengerDock.dockSize}
        data-magnify-active={isTrackingPointer ? 'true' : 'false'}
        onPointerEnter={handleDockPointerEnter}
        onPointerMove={handleDockPointerMove}
        onPointerLeave={handleDockPointerLeave}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        style={{
          bottom: '16px',
          left: '50%',
          transform: 'translateX(-50%)',
          backgroundColor: 'var(--spatial-glass-bg)',
          backgroundImage: 'var(--spatial-glass-sheen)',
          borderColor: 'var(--spatial-glass-border)',
          color: 'var(--text-primary)',
          boxShadow: 'var(--spatial-glass-shadow-elevated)',
          backdropFilter: 'var(--spatial-glass-blur)',
          WebkitBackdropFilter: 'var(--spatial-glass-blur)',
        }}
        className="group/dock fixed z-30 flex items-end gap-2 px-3.5 py-2.5 rounded-[26px] border select-none"
      >
        {enabledItems.map((item, idx) => {
          const safeUrl = sanitizeHttpUrl(item.url)!;
          const itemCenterX =
            centers.length === enabledItems.length ? centers[idx] : 0;

          const mag = computeContinuousDockMagnification({
            pointerX:
              pointerX !== null && centers.length === enabledItems.length
                ? pointerX
                : null,
            itemCenterX,
            config: magConfig,
            isPressed: pressedIndex === idx,
            animationsAllowed,
          });

          const isHovered = activeClosestIndex === idx || hoveredIndex === idx;
          const staggerDelayMs = computeStaggerDelayMs(idx, {
            baseDelayMs: 110,
            stepMs: 42,
            maxDelayMs: 360,
          });

          return (
            <div
              key={item.id}
              ref={(el) => {
                slotRefs.current[idx] = el;
              }}
              data-dock-slot-index={idx}
              style={{
                marginLeft: `${mag.extraMarginPx}px`,
                marginRight: `${mag.extraMarginPx}px`,
                transition: animationsAllowed
                  ? isTrackingPointer
                    ? 'margin 85ms ease-out'
                    : 'margin var(--spring-snappy-ms, 420ms) var(--spring-snappy)'
                  : 'none',
              }}
              className="relative flex flex-col items-center"
              onMouseEnter={() => {
                setHoveredIndex(idx);
                if (pointerX === null) {
                  const freshCenters =
                    baseCentersRef.current.length === enabledItems.length
                      ? baseCentersRef.current
                      : captureRestingCenters();
                  if (freshCenters[idx]) {
                    setPointerX(freshCenters[idx]);
                  }
                }
              }}
              onMouseLeave={() => {
                setHoveredIndex((prev) => (prev === idx ? null : prev));
                setPressedIndex((prev) => (prev === idx ? null : prev));
              }}
            >
              {/* Custom macOS Tooltip (GPU-composited translate3d clears magnified icon top edge) */}
              {(() => {
                const tooltipOffsetY = Math.round(
                  mag.translateY - (mag.scale - 1) * magConfig.baseSize - 36
                );
                return (
                  <div
                    role="tooltip"
                    aria-hidden={!isHovered}
                    data-testid={`dock-tooltip-${item.id}`}
                    style={{
                      backgroundColor: 'var(--surface-modal)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                      backdropFilter: 'blur(16px) saturate(180%)',
                      WebkitBackdropFilter: 'blur(16px) saturate(180%)',
                      top: 0,
                      opacity: isHovered ? 1 : 0,
                      transform: isHovered
                        ? `translate3d(-50%, ${tooltipOffsetY}px, 0) scale(1)`
                        : `translate3d(-50%, ${tooltipOffsetY + 6}px, 0) scale(0.92)`,
                      transition: animationsAllowed
                        ? 'opacity 150ms ease, transform var(--spring-snappy-ms, 420ms) var(--spring-snappy, cubic-bezier(0.16, 1, 0.3, 1))'
                        : 'none',
                    }}
                    className="pointer-events-none absolute left-1/2 z-40 px-2.5 py-1 rounded-lg border text-[11px] font-semibold tracking-tight whitespace-nowrap shadow-lg will-change-transform"
                  >
                    {item.title}
                  </div>
                );
              })()}

              {/* Subtle color reflection puddle on the spatial glass shelf beneath magnified icon */}
              <span
                aria-hidden="true"
                className="dock-magnify-reflection"
                style={{
                  backgroundColor:
                    item.bgMode === 'solid' && item.bgColor
                      ? item.bgColor
                      : 'var(--accent)',
                  opacity: animationsAllowed ? mag.intensity * 0.52 : 0,
                }}
              />

              {/* Staggered entrance wrapper (isolated from live magnification transform) */}
              <div
                className="stagger-dock-item relative z-[1]"
                style={
                  {
                    '--stagger-delay': `${staggerDelayMs}ms`,
                  } as React.CSSProperties
                }
              >
                <a
                  href={safeUrl}
                  target={settings.openInNewTab ? '_blank' : '_self'}
                  rel="noopener noreferrer"
                  aria-label={item.title}
                  data-testid={`dock-messenger-link-${item.id}`}
                  data-scale={String(mag.scale)}
                  onContextMenu={(e) => handleIconContextMenu(e, item)}
                  onPointerDown={() => setPressedIndex(idx)}
                  onPointerUp={() => setPressedIndex(null)}
                  onPointerCancel={() => setPressedIndex(null)}
                  onClick={(e) => {
                    e.preventDefault();
                    openExternalUrl(safeUrl, settings.openInNewTab, {
                      switchToExistingTab:
                        settings.switchToExistingTabForMessengers,
                    });
                  }}
                  style={{
                    transformOrigin: 'center bottom',
                    transform: mag.cssTransform,
                    transition: animationsAllowed
                      ? pressedIndex === idx
                        ? 'transform 90ms cubic-bezier(0.2, 0, 0, 1)'
                        : isTrackingPointer
                          ? 'transform 85ms ease-out'
                          : 'transform var(--spring-bouncy-ms, 560ms) var(--spring-bouncy, cubic-bezier(0.22, 1, 0.36, 1))'
                      : 'none',
                  }}
                  className="relative flex items-center justify-center rounded-2xl focus-visible:outline-2 focus-visible:outline-[var(--accent)] cursor-pointer will-change-transform"
                >
                  <MessengerTileIcon
                    item={item}
                    size={messengerDock.dockSize}
                    offlineMode={settings.strictOfflineMode}
                    testId={`dock-messenger-icon-${item.id}`}
                  />
                </a>
              </div>
            </div>
          );
        })}

        {/* Subtle macOS Dock Divider + Hover-Revealed Customize Pencil Button */}
        <div
          aria-hidden="true"
          style={{ backgroundColor: 'var(--border-subtle)' }}
          className="w-px h-7 mx-0.5 self-center shrink-0 opacity-65 group-hover/dock:opacity-100 transition-opacity duration-150"
        />

        <div
          className="relative flex flex-col items-center self-center"
          onMouseEnter={() => {
            setIsEditButtonHovered(true);
            setHoveredIndex(null);
          }}
          onMouseLeave={() => setIsEditButtonHovered(false)}
        >
          <div
            role="tooltip"
            aria-hidden={!isEditButtonHovered}
            style={{
              backgroundColor: 'var(--surface-modal)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
              backdropFilter: 'blur(16px) saturate(180%)',
              WebkitBackdropFilter: 'blur(16px) saturate(180%)',
              opacity: isEditButtonHovered ? 1 : 0,
              transform: isEditButtonHovered
                ? 'translate3d(-50%, 0px, 0) scale(1)'
                : 'translate3d(-50%, 6px, 0) scale(0.92)',
              transition: animationsAllowed
                ? 'opacity 160ms ease, transform var(--spring-snappy-ms, 420ms) var(--spring-snappy, cubic-bezier(0.16, 1, 0.3, 1))'
                : 'none',
            }}
            className="pointer-events-none absolute -top-9 left-1/2 z-40 px-2.5 py-1 rounded-lg border text-[11px] font-semibold tracking-tight whitespace-nowrap shadow-lg will-change-transform"
          >
            {t.messengerDock.customizeTooltip}
          </div>

          <button
            type="button"
            onClick={() =>
              onEditMessenger(enabledItems[0]?.id || 'msg-whatsapp')
            }
            aria-label={t.messengerDock.customizeAria}
            data-testid="dock-customize-button"
            style={{
              backgroundColor: 'var(--surface-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
            className="w-8 h-8 rounded-xl border flex items-center justify-center opacity-55 group-hover/dock:opacity-100 focus-visible:opacity-100 spring-interactive cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        </div>
      </nav>

      {/* Right-Click Context Menu for Dock Messenger Icon */}
      {dockMenu && (
        <div
          role="menu"
          data-testid="dock-context-menu"
          onClick={(e) => e.stopPropagation()}
          style={{
            left: Math.min(
              typeof window !== 'undefined' ? window.innerWidth - 230 : 1000,
              Math.max(16, dockMenu.x - 100)
            ),
            top: Math.max(16, dockMenu.y - 195),
            backgroundColor: 'var(--surface-modal)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
            boxShadow: 'var(--panel-shadow)',
            backdropFilter: 'blur(24px) saturate(190%)',
            WebkitBackdropFilter: 'blur(24px) saturate(190%)',
          }}
          className="fixed z-50 w-56 rounded-2xl border p-1.5 text-xs shadow-2xl spring-popover-pop"
        >
          <div className="px-2.5 py-1.5 border-b macos-border-subtle font-semibold macos-text-primary truncate">
            {dockMenu.item.title}
          </div>

          <button
            type="button"
            role="menuitem"
            data-testid="dock-menu-customize-icon"
            onClick={() => {
              const targetId = dockMenu.item.id;
              setDockMenu(null);
              onEditMessenger(targetId);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl macos-row-hover text-left font-medium cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5 macos-accent-text shrink-0" />
            <span>{t.messengerDock.menuCustomizeIcon}</span>
          </button>

          <a
            href={sanitizeHttpUrl(dockMenu.item.url) || '#'}
            target="_blank"
            rel="noopener noreferrer"
            role="menuitem"
            onClick={(e) => {
              e.preventDefault();
              openExternalUrl(dockMenu.item.url, true);
              setDockMenu(null);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl macos-row-hover text-left font-medium cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 macos-text-secondary shrink-0" />
            <span>{t.messengerDock.menuOpenNewTab}</span>
          </a>

          <button
            type="button"
            role="menuitem"
            data-testid="dock-menu-reset-default"
            onClick={() => {
              resetMessengerItemToDefault(dockMenu.item.id);
              setDockMenu(null);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl macos-row-hover text-left font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 macos-text-secondary shrink-0" />
            <span>{t.messengerDock.menuResetDefault}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setDockMenu(null);
              onAddMessenger();
            }}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl macos-row-hover text-left font-medium cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 macos-text-secondary shrink-0" />
            <span>{t.messengerDock.menuAddMessenger}</span>
          </button>

          {enabledItems.length > 1 && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                updateMessengerItem(dockMenu.item.id, { enabled: false });
                setDockMenu(null);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 text-left font-medium cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5 shrink-0" />
              <span>{t.messengerDock.menuHideFromDock}</span>
            </button>
          )}
        </div>
      )}
    </>
  );
};

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Plus, Pencil, Trash2, Folder } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { BookmarkTile, FolderTile, SpeedDialItem } from '../../state/types';
import {
  openExternalUrl,
  shouldBlockClickAfterDrag,
} from '../../utils/navigation';
import {
  computeGridDragDecision,
  findHoveredWorkspaceDropId,
  FOLDER_MERGE_DWELL_MS,
  GridSlotRect,
  moveArrayItemIndex,
} from '../../utils/gridDnd';
import { formatCleanDomain } from '../../state/domain';
import {
  computePointerGlowOffset,
  resolveAmbientGlowColor,
} from '../../utils/ambientGlow';
import { computeGridWaveStaggerMs } from '../../utils/staggerAnimation';
import { SiteIcon } from './SiteIcon';

interface SpeedDialGridProps {
  onAddClick: () => void;
  onEditBookmark: (bm: BookmarkTile) => void;
  onOpenFolder: (folder: FolderTile) => void;
  onItemContextMenu: (e: React.MouseEvent, item: SpeedDialItem) => void;
}

interface PendingPointerDrag {
  id: string;
  item: SpeedDialItem;
  startX: number;
  startY: number;
  pointerId: number;
  grabOffsetX: number;
  grabOffsetY: number;
  squircleOffsetLeft: number;
  squircleOffsetTop: number;
  squircleSize: number;
}

interface ActiveDragSession {
  id: string;
  item: SpeedDialItem;
  grabOffsetX: number;
  grabOffsetY: number;
  squircleOffsetLeft: number;
  squircleOffsetTop: number;
  squircleSize: number;
  initialX: number;
  initialY: number;
}

const DRAG_ACTIVATION_THRESHOLD_PX = 6;

const SpeedDialGridInner: React.FC<SpeedDialGridProps> = ({
  onAddClick,
  onEditBookmark,
  onOpenFolder,
  onItemContextMenu,
}) => {
  const {
    state,
    t,
    activeWorkspace,
    commitWorkspaceItemsOrder,
    groupItemsIntoFolder,
    deleteSpeedDialItem,
    moveItemToWorkspace,
    setDraggingSpeedDialItemId,
    hoveredWorkspaceDropId,
    setHoveredWorkspaceDropId,
  } = useApp();

  const [dragSession, setDragSession] = useState<ActiveDragSession | null>(null);
  const [previewItems, setPreviewItems] = useState<SpeedDialItem[] | null>(null);
  const [folderMergeTargetId, setFolderMergeTargetId] = useState<string | null>(null);
  const [sampledGlowColors, setSampledGlowColors] = useState<Record<string, string>>({});

  const registerSampledGlowColor = useCallback((itemId: string, color: string) => {
    setSampledGlowColors((prev) =>
      prev[itemId] === color ? prev : { ...prev, [itemId]: color }
    );
  }, []);

  const handleTileGlowPointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (dragSessionRef.current) return;
      const { xPct, yPct } = computePointerGlowOffset(
        e.clientX,
        e.clientY,
        e.currentTarget.getBoundingClientRect()
      );
      e.currentTarget.style.setProperty('--glow-x', `${xPct}%`);
      e.currentTarget.style.setProperty('--glow-y', `${yPct}%`);
    },
    []
  );

  const handleTileGlowPointerLeave = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      e.currentTarget.style.setProperty('--glow-x', '50%');
      e.currentTarget.style.setProperty('--glow-y', '50%');
    },
    []
  );

  const tileElementsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const prevFlipRectsRef = useRef<Map<string, DOMRect>>(new Map());
  const slotRectsRef = useRef<GridSlotRect[]>([]);
  const initialItemsRef = useRef<SpeedDialItem[]>([]);
  const previewOrderRef = useRef<SpeedDialItem[]>([]);
  const pendingDragRef = useRef<PendingPointerDrag | null>(null);
  const dragSessionRef = useRef<ActiveDragSession | null>(null);
  const folderMergeTargetIdRef = useRef<string | null>(null);
  const dwellCandidateIdRef = useRef<string | null>(null);
  const dwellTimerRef = useRef<number | null>(null);
  const floatingCardRef = useRef<HTMLDivElement | null>(null);

  const wasDraggedRef = useRef<boolean>(false);
  const dragEndedAtRef = useRef<number>(0);
  const dragResetTimerRef = useRef<number | null>(null);

  const {
    tileSize,
    columns,
    gridGap,
    openInNewTab,
    animationsEnabled,
    showTileDomain,
  } = state.settings;

  const setTileElementRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) {
      tileElementsRef.current.set(id, el);
    } else {
      tileElementsRef.current.delete(id);
    }
  }, []);

  const clearDwellTimer = useCallback(() => {
    if (dwellTimerRef.current !== null) {
      window.clearTimeout(dwellTimerRef.current);
      dwellTimerRef.current = null;
    }
    dwellCandidateIdRef.current = null;
  }, []);

  const updateFolderMergeTarget = useCallback((targetId: string | null) => {
    folderMergeTargetIdRef.current = targetId;
    setFolderMergeTargetId(targetId);
  }, []);

  const snapshotTileRects = useCallback(() => {
    const rects = new Map<string, DOMRect>();
    for (const [id, el] of tileElementsRef.current.entries()) {
      rects.set(id, el.getBoundingClientRect());
    }
    prevFlipRectsRef.current = rects;
  }, []);

  const captureStaticGridSlotRects = useCallback(
    (orderedItems: ReadonlyArray<SpeedDialItem>): GridSlotRect[] => {
      const slots: GridSlotRect[] = [];
      orderedItems.forEach((item, index) => {
        const el = tileElementsRef.current.get(item.id);
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const squircleEl = el.querySelector<HTMLElement>('[data-tile-squircle="true"]');
        const sqRect = squircleEl ? squircleEl.getBoundingClientRect() : rect;
        slots.push({
          index,
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
          centerX: rect.left + rect.width / 2,
          centerY: rect.top + rect.height / 2,
          squircleCenterX: sqRect.left + sqRect.width / 2,
          squircleCenterY: sqRect.top + sqRect.height / 2,
          squircleSize: sqRect.width,
        });
      });
      return slots;
    },
    []
  );

  const getWorkspaceDropRects = useCallback(() => {
    const nodes = document.querySelectorAll<HTMLElement>('[data-workspace-drop-id]');
    const entries: Array<{ id: string; rect: DOMRect }> = [];
    nodes.forEach((node) => {
      const id = node.getAttribute('data-workspace-drop-id');
      if (id) {
        entries.push({ id, rect: node.getBoundingClientRect() });
      }
    });
    return entries;
  }, []);

  const markDragEndedCooldown = useCallback(() => {
    dragEndedAtRef.current = Date.now();
    if (dragResetTimerRef.current !== null) {
      window.clearTimeout(dragResetTimerRef.current);
    }
    dragResetTimerRef.current = window.setTimeout(() => {
      wasDraggedRef.current = false;
      dragResetTimerRef.current = null;
    }, 250);
  }, []);

  const cleanupGlobalDragStyles = useCallback(() => {
    if (typeof document !== 'undefined') {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    }
  }, []);

  const cancelActiveDrag = useCallback(() => {
    clearDwellTimer();
    pendingDragRef.current = null;
    cleanupGlobalDragStyles();
    setHoveredWorkspaceDropId(null);
    setDraggingSpeedDialItemId(null);
    updateFolderMergeTarget(null);

    const activeSession = dragSessionRef.current;
    if (activeSession) {
      // Snapshot before restoring initial order so displaced cards smoothly FLIP back
      const currentOrder = previewOrderRef.current;
      const initialOrder = initialItemsRef.current;
      const orderChanged =
        currentOrder.length === initialOrder.length &&
        currentOrder.some((item, idx) => item.id !== initialOrder[idx]?.id);
      if (orderChanged) {
        snapshotTileRects();
      } else {
        prevFlipRectsRef.current.clear();
      }
      dragSessionRef.current = null;
      previewOrderRef.current = [];
      setDragSession(null);
      setPreviewItems(null);
      markDragEndedCooldown();
    }
  }, [
    clearDwellTimer,
    cleanupGlobalDragStyles,
    setHoveredWorkspaceDropId,
    setDraggingSpeedDialItemId,
    updateFolderMergeTarget,
    snapshotTileRects,
    markDragEndedCooldown,
  ]);

  useEffect(() => {
    return () => {
      clearDwellTimer();
      cleanupGlobalDragStyles();
      if (dragResetTimerRef.current !== null) {
        window.clearTimeout(dragResetTimerRef.current);
      }
    };
  }, [clearDwellTimer, cleanupGlobalDragStyles]);

  // FLIP animation: smoothly animate displaced grid tiles whenever previewItems changes
  useLayoutEffect(() => {
    if (!animationsEnabled) {
      prevFlipRectsRef.current.clear();
      return;
    }

    const prevRects = prevFlipRectsRef.current;
    if (prevRects.size === 0) return;

    const animatedElements: HTMLDivElement[] = [];
    for (const [id, el] of tileElementsRef.current.entries()) {
      const prevRect = prevRects.get(id);
      if (!prevRect) continue;
      const nextRect = el.getBoundingClientRect();
      const dx = prevRect.left - nextRect.left;
      const dy = prevRect.top - nextRect.top;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        el.style.transition = 'none';
        el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
        animatedElements.push(el);
      }
    }
    prevFlipRectsRef.current = new Map();

    if (animatedElements.length > 0) {
      void animatedElements[0].offsetWidth;
      requestAnimationFrame(() => {
        for (const el of animatedElements) {
          el.style.transition =
            'transform var(--spring-flip-ms, 480ms) var(--spring-flip, cubic-bezier(0.22, 1, 0.36, 1))';
          el.style.transform = '';
        }
      });
    }
  }, [previewItems, dragSession, animationsEnabled]);

  // Global pointer & keyboard lifecycle for responsive smooth dragging
  useEffect(() => {
    const positionFloatingCard = (clientX: number, clientY: number, session: ActiveDragSession) => {
      const cardEl = floatingCardRef.current;
      if (!cardEl) return;
      const x = clientX - session.grabOffsetX - session.squircleOffsetLeft;
      const y = clientY - session.grabOffsetY - session.squircleOffsetTop;
      cardEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const pending = pendingDragRef.current;
      let session = dragSessionRef.current;

      if (!session && pending) {
        if (e.pointerId !== pending.pointerId) return;
        const dist = Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY);
        if (dist < DRAG_ACTIVATION_THRESHOLD_PX) return;

        // Capture stationary grid slot coordinates before hiding the dragged tile
        slotRectsRef.current = captureStaticGridSlotRects(activeWorkspace.items);
        initialItemsRef.current = activeWorkspace.items;
        previewOrderRef.current = activeWorkspace.items;

        const nextSession: ActiveDragSession = {
          id: pending.id,
          item: pending.item,
          grabOffsetX: pending.grabOffsetX,
          grabOffsetY: pending.grabOffsetY,
          squircleOffsetLeft: pending.squircleOffsetLeft,
          squircleOffsetTop: pending.squircleOffsetTop,
          squircleSize: pending.squircleSize,
          initialX: e.clientX,
          initialY: e.clientY,
        };

        pendingDragRef.current = null;
        dragSessionRef.current = nextSession;
        wasDraggedRef.current = true;
        dragEndedAtRef.current = Date.now();

        document.body.style.cursor = 'grabbing';
        document.body.style.userSelect = 'none';
        setDraggingSpeedDialItemId(pending.id);
        setPreviewItems(activeWorkspace.items);
        setDragSession(nextSession);
        session = nextSession;
      }

      if (!session) return;

      positionFloatingCard(e.clientX, e.clientY, session);

      // 1. Check if pointer is hovering over an inactive top workspace tab
      const hoveredWsId = findHoveredWorkspaceDropId(
        { x: e.clientX, y: e.clientY },
        getWorkspaceDropRects(),
        activeWorkspace.id
      );

      if (hoveredWsId) {
        setHoveredWorkspaceDropId(hoveredWsId);
        clearDwellTimer();
        if (folderMergeTargetIdRef.current !== null) {
          updateFolderMergeTarget(null);
        }
        // Restore visual grid preview back to initial order while hovering over a workspace pill
        const currentOrder = previewOrderRef.current;
        const initialOrder = initialItemsRef.current;
        const differs =
          currentOrder.length === initialOrder.length &&
          currentOrder.some((it, idx) => it.id !== initialOrder[idx]?.id);
        if (differs) {
          snapshotTileRects();
          previewOrderRef.current = initialOrder;
          setPreviewItems(initialOrder);
        }
        return;
      }

      setHoveredWorkspaceDropId(null);

      // 2. Live grid reordering & 350ms strict-center folder merge dwell
      if (slotRectsRef.current.length <= 1) return;

      const currentOrder = previewOrderRef.current;
      const currentSlotIndex = currentOrder.findIndex((i) => i.id === session.id);
      if (currentSlotIndex === -1) return;

      const dragCenter = {
        x: e.clientX - session.grabOffsetX,
        y: e.clientY - session.grabOffsetY,
      };

      const decision = computeGridDragDecision({
        slotRects: slotRectsRef.current,
        items: currentOrder,
        draggedId: session.id,
        draggedType: session.item.type,
        currentSlotIndex,
        dragCenter,
        pointer: { x: e.clientX, y: e.clientY },
        lockedMergeTargetId: folderMergeTargetIdRef.current,
      });

      if (decision.hoveredMergeTargetId) {
        const targetId = decision.hoveredMergeTargetId;
        if (dwellCandidateIdRef.current !== targetId) {
          clearDwellTimer();
          dwellCandidateIdRef.current = targetId;
          dwellTimerRef.current = window.setTimeout(() => {
            if (dragSessionRef.current && dwellCandidateIdRef.current === targetId) {
              updateFolderMergeTarget(targetId);
            }
          }, FOLDER_MERGE_DWELL_MS);
        }
      } else {
        clearDwellTimer();
        if (folderMergeTargetIdRef.current !== null) {
          updateFolderMergeTarget(null);
        }
      }

      if (decision.nextSlotIndex !== currentSlotIndex) {
        snapshotTileRects();
        const nextOrder = moveArrayItemIndex(
          currentOrder,
          currentSlotIndex,
          decision.nextSlotIndex
        );
        previewOrderRef.current = nextOrder;
        setPreviewItems(nextOrder);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const pending = pendingDragRef.current;
      if (pending && e.pointerId === pending.pointerId) {
        pendingDragRef.current = null;
      }

      const session = dragSessionRef.current;
      if (!session) return;

      clearDwellTimer();
      cleanupGlobalDragStyles();

      const dropWsId = findHoveredWorkspaceDropId(
        { x: e.clientX, y: e.clientY },
        getWorkspaceDropRects(),
        activeWorkspace.id
      );

      const mergeTargetId = folderMergeTargetIdRef.current;
      const finalOrder = previewOrderRef.current;

      dragSessionRef.current = null;
      previewOrderRef.current = [];
      prevFlipRectsRef.current.clear();

      setDragSession(null);
      setPreviewItems(null);
      updateFolderMergeTarget(null);
      setHoveredWorkspaceDropId(null);
      setDraggingSpeedDialItemId(null);
      markDragEndedCooldown();

      if (dropWsId) {
        moveItemToWorkspace(session.id, dropWsId);
        return;
      }

      if (mergeTargetId) {
        groupItemsIntoFolder(session.id, mergeTargetId);
        return;
      }

      if (finalOrder.length > 0) {
        commitWorkspaceItemsOrder(finalOrder.map((item) => item.id));
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (dragSessionRef.current || pendingDragRef.current)) {
        e.preventDefault();
        e.stopPropagation();
        cancelActiveDrag();
      }
    };

    const handleWindowBlur = () => {
      if (dragSessionRef.current || pendingDragRef.current) {
        cancelActiveDrag();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handleWindowBlur);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handleWindowBlur);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [
    activeWorkspace.id,
    activeWorkspace.items,
    captureStaticGridSlotRects,
    getWorkspaceDropRects,
    clearDwellTimer,
    cleanupGlobalDragStyles,
    updateFolderMergeTarget,
    snapshotTileRects,
    markDragEndedCooldown,
    cancelActiveDrag,
    commitWorkspaceItemsOrder,
    groupItemsIntoFolder,
    moveItemToWorkspace,
    setDraggingSpeedDialItemId,
    setHoveredWorkspaceDropId,
  ]);

  const visibleItems = previewItems ?? activeWorkspace.items;

  const visibleItemsById = useMemo(() => {
    const map = new Map<string, SpeedDialItem>();
    for (const item of visibleItems) {
      map.set(item.id, item);
    }
    return map;
  }, [visibleItems]);

  const handleOpenBookmark = useCallback(
    (url: string) => {
      if (shouldBlockClickAfterDrag(wasDraggedRef.current, dragEndedAtRef.current, Date.now())) {
        return;
      }
      openExternalUrl(url, openInNewTab, {
        switchToExistingTab: state.settings.switchToExistingTabForBookmarks,
      });
    },
    [openInNewTab, state.settings.switchToExistingTabForBookmarks]
  );

  const handleOpenFolderSafe = useCallback(
    (folder: FolderTile) => {
      if (shouldBlockClickAfterDrag(wasDraggedRef.current, dragEndedAtRef.current, Date.now())) {
        return;
      }
      onOpenFolder(folder);
    },
    [onOpenFolder]
  );

  const handleTilePointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>, item: SpeedDialItem, wrapperEl: HTMLElement) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-no-tile-drag="true"]')) return;

      const squircleEl = wrapperEl.querySelector<HTMLElement>('[data-tile-squircle="true"]');
      const wrapperRect = wrapperEl.getBoundingClientRect();
      const sqRect = squircleEl ? squircleEl.getBoundingClientRect() : wrapperRect;

      const sqCenterX = sqRect.left + sqRect.width / 2;
      const sqCenterY = sqRect.top + sqRect.height / 2;

      pendingDragRef.current = {
        id: item.id,
        item,
        startX: e.clientX,
        startY: e.clientY,
        pointerId: e.pointerId,
        grabOffsetX: e.clientX - sqCenterX,
        grabOffsetY: e.clientY - sqCenterY,
        squircleOffsetLeft: sqRect.left - wrapperRect.left + sqRect.width / 2,
        squircleOffsetTop: sqRect.top - wrapperRect.top + sqRect.height / 2,
        squircleSize: sqRect.width,
      };
    },
    []
  );

  // Delegated event handlers on the grid container avoid allocating per-tile closures
  const handleGridClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      const actionEl = target?.closest<HTMLElement>('[data-tile-action]');
      if (!actionEl) return;

      const action = actionEl.getAttribute('data-tile-action');
      if (action === 'add-bookmark') {
        onAddClick();
        return;
      }

      const itemId = actionEl.getAttribute('data-tile-id');
      if (!itemId) return;
      const item = visibleItemsById.get(itemId);
      if (!item) return;

      if (action === 'open-bookmark' && item.type === 'bookmark') {
        handleOpenBookmark(item.url);
      } else if (action === 'open-folder' && item.type === 'folder') {
        handleOpenFolderSafe(item);
      } else if (action === 'edit-bookmark' && item.type === 'bookmark') {
        e.stopPropagation();
        onEditBookmark(item);
      } else if (action === 'delete-item') {
        e.stopPropagation();
        deleteSpeedDialItem(item.id);
      }
    },
    [
      visibleItemsById,
      handleOpenBookmark,
      handleOpenFolderSafe,
      onEditBookmark,
      deleteSpeedDialItem,
      onAddClick,
    ]
  );

  const handleGridAuxClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.button !== 1) return;
      const target = e.target as HTMLElement | null;
      const actionEl = target?.closest<HTMLElement>('[data-tile-action="open-bookmark"]');
      if (!actionEl) return;
      const itemId = actionEl.getAttribute('data-tile-id');
      if (!itemId) return;
      const item = visibleItemsById.get(itemId);
      if (item && item.type === 'bookmark') {
        e.preventDefault();
        openExternalUrl(item.url, true);
      }
    },
    [visibleItemsById]
  );

  const handleGridContextMenu = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      const tileWrapper = target?.closest<HTMLElement>('[data-tile-wrapper-id]');
      if (!tileWrapper) return;
      const itemId = tileWrapper.getAttribute('data-tile-wrapper-id');
      if (!itemId) return;
      const item = visibleItemsById.get(itemId);
      if (!item) return;
      e.preventDefault();
      e.stopPropagation();
      onItemContextMenu(e, item);
    },
    [visibleItemsById, onItemContextMenu]
  );

  const handleGridPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      const tileWrapper = target?.closest<HTMLElement>('[data-tile-wrapper-id]');
      if (!tileWrapper) return;
      const itemId = tileWrapper.getAttribute('data-tile-wrapper-id');
      if (!itemId) return;
      const item = visibleItemsById.get(itemId);
      if (!item) return;
      handleTilePointerDown(e, item, tileWrapper);
    },
    [visibleItemsById, handleTilePointerDown]
  );

  const handleGridDragStart = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-tile-wrapper-id]')) {
      e.preventDefault();
    }
  }, []);

  // Size mappings for rounded squircle tiles
  const squircleSizeMap = {
    small: 'w-14 h-14',
    medium: 'w-16 h-16 sm:w-20 sm:h-20',
    large: 'w-20 h-20 sm:w-24 sm:h-24',
  };

  const renderTileVisual = (item: SpeedDialItem, isFolderTarget: boolean) => {
    const ambientGlowColor =
      item.type === 'bookmark'
        ? resolveAmbientGlowColor({
            url: item.url,
            brandColor: item.brandColor,
            extractedColor: sampledGlowColors[item.id] ?? null,
          })
        : 'var(--accent)';

    return (
      <>
        <div
          className="relative inline-flex items-center justify-center"
          style={
            {
              '--tile-glow-color': ambientGlowColor,
            } as React.CSSProperties
          }
        >
          {/* Dynamic Hover Ambient Glow radial backlight */}
          {!dragSession && (
            <span
              aria-hidden="true"
              data-testid={`speeddial-glow-${item.id}`}
              className="tile-ambient-glow"
            />
          )}

          {item.type === 'bookmark' ? (
            <button
              type="button"
              data-tile-squircle="true"
              data-tile-action="open-bookmark"
              data-tile-id={item.id}
              aria-label={item.title}
              style={
                isFolderTarget
                  ? { boxShadow: '0 0 0 4px var(--accent)' }
                  : undefined
              }
              className={`relative z-[1] flex items-center justify-center cursor-pointer focus:outline-none macos-squircle spring-tile-icon ${
                isFolderTarget ? 'p-1 bg-[var(--accent-soft)] scale-105' : ''
              }`}
            >
              <SiteIcon
                title={item.title}
                url={item.url}
                customIcon={item.customIcon}
                brandColor={item.brandColor}
                sizeClass={squircleSizeMap[tileSize]}
                iconScaleClass="text-xl"
                onAmbientColorDetected={(color) =>
                  registerSampledGlowColor(item.id, color)
                }
              />
            </button>
          ) : (
            <button
              type="button"
              data-tile-squircle="true"
              data-tile-action="open-folder"
              data-tile-id={item.id}
              aria-label={item.title}
              style={
                isFolderTarget
                  ? { boxShadow: '0 0 0 4px var(--accent)' }
                  : undefined
              }
              className={`relative z-[1] flex items-center justify-center cursor-pointer focus:outline-none macos-squircle spring-tile-icon ${
                isFolderTarget ? 'p-1 bg-[var(--accent-soft)] scale-105' : ''
              }`}
            >
              {/* Mini 2x2 Folder Grid using frosted squircle container */}
              <div
                style={{ transform: 'translateZ(0)' }}
                className={`${squircleSizeMap[tileSize]} uniform-icon-squircle p-2 grid grid-cols-2 grid-rows-2 gap-1.5 items-center justify-items-center`}
              >
                {item.children.slice(0, 4).map((child) => (
                  <SiteIcon
                    key={child.id}
                    title={child.title}
                    url={child.url}
                    customIcon={child.customIcon}
                    brandColor={child.brandColor}
                    embeddedInTile
                    sizeClass="w-full h-full"
                    iconScaleClass="text-[9px]"
                  />
                ))}
                {item.children.length === 0 && (
                  <Folder className="w-6 h-6 opacity-50 col-span-2 row-span-2" />
                )}
              </div>
            </button>
          )}

        {/* Corner hover quick actions anchored tightly to icon corner (hidden while any drag is active) */}
        {!dragSession && (
          <div
            data-no-tile-drag="true"
            className="opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto spring-action-reveal absolute -top-2 -right-2 flex items-center gap-1 z-10"
          >
            {item.type === 'bookmark' && (
              <button
                type="button"
                data-tile-action="edit-bookmark"
                data-tile-id={item.id}
                aria-label={`${t.speedDial.edit} ${item.title}`}
                className="w-6 h-6 rounded-full macos-modal-surface flex items-center justify-center hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] shadow-md cursor-pointer spring-interactive"
              >
                <Pencil className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              data-tile-action="delete-item"
              data-tile-id={item.id}
              aria-label={`${t.speedDial.delete} ${item.title}`}
              className="w-6 h-6 rounded-full macos-modal-surface flex items-center justify-center hover:bg-rose-600 hover:text-white shadow-md cursor-pointer spring-interactive"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      <button
        type="button"
        tabIndex={-1}
        data-tile-action={item.type === 'bookmark' ? 'open-bookmark' : 'open-folder'}
        data-tile-id={item.id}
        className="mt-3 text-[12.5px] font-medium tracking-[-0.01em] leading-snug macos-label-shadow truncate max-w-[116px] px-1 cursor-pointer focus:outline-none"
      >
        {item.title}
      </button>
        {item.type === 'bookmark' && showTileDomain !== false && (
          <span
            data-testid={`speeddial-domain-${item.id}`}
            className="mt-0.5 text-[10.5px] font-normal leading-tight opacity-65 macos-desktop-text-muted truncate max-w-[116px] px-1 select-none"
          >
            {formatCleanDomain(item.url)}
          </span>
        )}
      </>
    );
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-4 pb-6">
      <div
        key={activeWorkspace.id}
        data-testid="speeddial-grid"
        onClick={handleGridClick}
        onAuxClick={handleGridAuxClick}
        onContextMenu={handleGridContextMenu}
        onPointerDown={handleGridPointerDown}
        onDragStart={handleGridDragStart}
        className="grid items-start justify-items-center"
        style={{
          gridTemplateColumns: `repeat(auto-fill, minmax(${
            tileSize === 'small'
              ? '95px'
              : tileSize === 'large'
                ? '135px'
                : '115px'
          }, 1fr))`,
          gap: `${gridGap}px`,
          maxWidth: `${columns * 145}px`,
          margin: '0 auto',
        }}
      >
        {visibleItems.map((item, idx) => {
          const isBeingDragged = dragSession?.id === item.id;
          const isFolderTarget = folderMergeTargetId === item.id;
          const staggerDelayMs = computeGridWaveStaggerMs(idx, columns, {
            baseDelayMs: 35,
            stepMs: 32,
            maxDelayMs: 360,
          });

          return (
            <div
              key={item.id}
              ref={(el) => setTileElementRef(item.id, el)}
              onPointerMove={handleTileGlowPointerMove}
              onPointerLeave={handleTileGlowPointerLeave}
              data-tile-wrapper-id={item.id}
              data-testid={`speeddial-tile-${item.id}`}
              data-stagger-delay={staggerDelayMs}
              style={
                !dragSession && animationsEnabled
                  ? ({ '--stagger-delay': `${staggerDelayMs}ms` } as React.CSSProperties)
                  : undefined
              }
              className={`group relative flex flex-col items-center text-center select-none touch-none ${
                dragSession ? '' : 'spring-tile stagger-tile-enter'
              }`}
            >
              {isBeingDragged ? (
                <>
                  <div
                    data-testid={`speeddial-placeholder-${item.id}`}
                    data-tile-squircle="true"
                    style={{
                      borderColor: 'var(--accent)',
                      backgroundColor: 'var(--accent-soft)',
                    }}
                    className={`${squircleSizeMap[tileSize]} macos-squircle border-2 border-dashed opacity-85 transition-colors duration-150 flex items-center justify-center`}
                  />
                  <span
                    aria-hidden="true"
                    className="mt-2.5 text-xs font-medium tracking-tight opacity-0 select-none px-1"
                  >
                    {item.title}
                  </span>
                  {item.type === 'bookmark' && showTileDomain !== false && (
                    <span
                      aria-hidden="true"
                      className="mt-0.5 text-[10px] leading-tight opacity-0 select-none px-1"
                    >
                      {formatCleanDomain(item.url)}
                    </span>
                  )}
                </>
              ) : (
                renderTileVisual(item, isFolderTarget)
              )}
            </div>
          );
        })}

        {/* Dedicated "+" Tile to Add New Bookmark */}
        <div
          className={`flex flex-col items-center text-center ${
            dragSession ? '' : 'stagger-tile-enter'
          }`}
          style={
            !dragSession && animationsEnabled
              ? ({
                  '--stagger-delay': `${computeGridWaveStaggerMs(
                    visibleItems.length,
                    columns,
                    { baseDelayMs: 35, stepMs: 32, maxDelayMs: 360 }
                  )}ms`,
                } as React.CSSProperties)
              : undefined
          }
        >
          <button
            type="button"
            data-tile-action="add-bookmark"
            onPointerMove={handleTileGlowPointerMove}
            onPointerLeave={handleTileGlowPointerLeave}
            aria-label={t.speedDial.addBookmarkTitle}
            style={{ '--tile-glow-color': 'var(--accent)' } as React.CSSProperties}
            className="group relative flex flex-col items-center gap-2.5 cursor-pointer focus:outline-none spring-tile"
          >
            <div className="relative inline-flex items-center justify-center">
              <span aria-hidden="true" className="tile-ambient-glow" />
              <div
                style={{
                  borderColor: 'var(--border-strong)',
                  backdropFilter: 'blur(18px) saturate(160%)',
                  WebkitBackdropFilter: 'blur(18px) saturate(160%)',
                }}
                className={`relative z-[1] ${squircleSizeMap[tileSize]} macos-squircle border border-dashed bg-[var(--spatial-control-bg)] group-hover:bg-[var(--spatial-control-hover-bg)] spring-tile-icon macos-desktop-text flex items-center justify-center transition-colors duration-200`}
              >
                <Plus className="w-5 h-5 opacity-65 group-hover:opacity-100 transition-opacity" />
              </div>
            </div>
            <span className="text-[12.5px] font-medium tracking-[-0.01em] macos-desktop-text-muted group-hover:macos-desktop-text transition-colors">
              {t.speedDial.addTile}
            </span>
          </button>
        </div>
      </div>

      {/* Crisp Floating Card Under Cursor During Drag */}
      {dragSession && (
        <div
          ref={floatingCardRef}
          data-testid="speeddial-drag-overlay"
          style={{
            transform: `translate3d(${
              dragSession.initialX -
              dragSession.grabOffsetX -
              dragSession.squircleOffsetLeft
            }px, ${
              dragSession.initialY -
              dragSession.grabOffsetY -
              dragSession.squircleOffsetTop
            }px, 0)`,
            filter: 'drop-shadow(0 18px 34px rgba(0, 0, 0, 0.44))',
          }}
          className="fixed top-0 left-0 z-50 pointer-events-none select-none will-change-transform"
        >
          <div
            style={{
              transition:
                'transform var(--spring-snappy-ms, 420ms) var(--spring-snappy), opacity 180ms ease',
            }}
            className={`flex flex-col items-center text-center ${
              hoveredWorkspaceDropId
                ? 'scale-75 opacity-85'
                : folderMergeTargetId
                  ? 'scale-95 opacity-90'
                  : 'scale-105'
            }`}
          >
            {dragSession.item.type === 'bookmark' ? (
              <div className="macos-squircle">
                <SiteIcon
                  title={dragSession.item.title}
                  url={dragSession.item.url}
                  customIcon={dragSession.item.customIcon}
                  brandColor={dragSession.item.brandColor}
                  sizeClass={squircleSizeMap[tileSize]}
                  iconScaleClass="text-xl"
                />
              </div>
            ) : (
              <div
                className={`${squircleSizeMap[tileSize]} uniform-icon-squircle p-2 grid grid-cols-2 grid-rows-2 gap-1.5 items-center justify-items-center`}
              >
                {dragSession.item.children.slice(0, 4).map((child) => (
                  <SiteIcon
                    key={child.id}
                    title={child.title}
                    url={child.url}
                    customIcon={child.customIcon}
                    brandColor={child.brandColor}
                    embeddedInTile
                    sizeClass="w-full h-full"
                    iconScaleClass="text-[9px]"
                  />
                ))}
                {dragSession.item.children.length === 0 && (
                  <Folder className="w-6 h-6 opacity-50 col-span-2 row-span-2" />
                )}
              </div>
            )}
            {!(hoveredWorkspaceDropId || folderMergeTargetId) && (
              <span className="mt-2.5 text-xs font-medium tracking-tight macos-label-shadow truncate max-w-[110px] px-1">
                {dragSession.item.title}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const SpeedDialGrid = React.memo(SpeedDialGridInner);

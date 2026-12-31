import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Lock,
  LockOpen,
  MoreVertical,
  KeyRound,
  Shield,
  Unlock,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { Workspace } from '../../state/types';
import { SPEEDDIAL_ITEM_DRAG_MIME, TRASH_WORKSPACE_ID } from '../../state/domain';
import { formatText } from '../../i18n';
import { WorkspacePinModalMode } from '../workspaces/WorkspacePinModal';
import { moveArrayItemIndex } from '../../utils/gridDnd';
import { shouldBlockClickAfterDrag } from '../../utils/navigation';
import { useSlidingPill } from '../../hooks/useSlidingPill';

interface WorkspaceBarProps {
  onOpenPinModal?: (mode: WorkspacePinModalMode, workspace: Workspace) => void;
}

interface WorkspaceActionMenuState {
  workspaceId: string;
  x: number;
  y: number;
}

interface PendingTabDrag {
  id: string;
  displayName: string;
  isActive: boolean;
  isLocked: boolean;
  startX: number;
  startY: number;
  pointerId: number;
  grabOffsetX: number;
  grabOffsetY: number;
  centerOffsetX: number;
  centerOffsetY: number;
  width: number;
  height: number;
}

interface ActiveTabDragSession {
  id: string;
  displayName: string;
  isActive: boolean;
  isLocked: boolean;
  grabOffsetX: number;
  grabOffsetY: number;
  centerOffsetX: number;
  centerOffsetY: number;
  width: number;
  height: number;
  initialX: number;
  initialY: number;
}

const TAB_DRAG_ACTIVATION_THRESHOLD_PX = 6;
const TAB_SWAP_HYSTERESIS_PX = 6;

export const WorkspaceBar: React.FC<WorkspaceBarProps> = ({ onOpenPinModal }) => {
  const {
    state,
    t,
    activeWorkspace,
    setActiveWorkspace,
    addWorkspace,
    renameWorkspace,
    commitWorkspacesOrder,
    deleteWorkspace,
    isWorkspaceCurrentlyLocked,
    lockWorkspace,
    draggingSpeedDialItemId,
    getDraggingSpeedDialItemId,
    setDraggingSpeedDialItemId,
    hoveredWorkspaceDropId,
    moveItemToWorkspace,
  } = useApp();

  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [dropTargetWorkspaceId, setDropTargetWorkspaceId] = useState<string | null>(null);
  const [actionMenu, setActionMenu] = useState<WorkspaceActionMenuState | null>(null);
  const actionMenuRef = useRef<HTMLDivElement>(null);

  const [dragSession, setDragSession] = useState<ActiveTabDragSession | null>(null);
  const [previewWorkspaces, setPreviewWorkspaces] = useState<Workspace[] | null>(null);

  const isActiveWorkspaceLocked = isWorkspaceCurrentlyLocked(activeWorkspace.id);
  const workspacePill = useSlidingPill<HTMLElement>({
    activeKey: activeWorkspace.id,
    deps: [
      state.workspaces,
      previewWorkspaces,
      editingId,
      isCreating,
      t.workspaces.trashName,
      isActiveWorkspaceLocked,
    ],
    hidden: Boolean(dragSession) || editingId === activeWorkspace.id,
  });
  const navRef = workspacePill.containerRef;
  const tabElementsRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const prevFlipRectsRef = useRef<Map<string, DOMRect>>(new Map());
  const floatingTabRef = useRef<HTMLDivElement | null>(null);
  const pendingDragRef = useRef<PendingTabDrag | null>(null);
  const dragSessionRef = useRef<ActiveTabDragSession | null>(null);
  const initialWorkspacesRef = useRef<Workspace[]>([]);
  const previewOrderRef = useRef<Workspace[]>([]);
  const wasDraggedRef = useRef<boolean>(false);
  const dragEndedAtRef = useRef<number>(0);
  const dragResetTimerRef = useRef<number | null>(null);

  const setTabElementRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) {
      tabElementsRef.current.set(id, el);
    } else {
      tabElementsRef.current.delete(id);
    }
  }, []);

  const snapshotTabRects = useCallback(() => {
    const rects = new Map<string, DOMRect>();
    for (const [id, el] of tabElementsRef.current.entries()) {
      rects.set(id, el.getBoundingClientRect());
    }
    prevFlipRectsRef.current = rects;
  }, []);

  const markTabDragCooldown = useCallback(() => {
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

  const cancelTabDrag = useCallback(() => {
    pendingDragRef.current = null;
    cleanupGlobalDragStyles();

    const active = dragSessionRef.current;
    if (active) {
      const currentOrder = previewOrderRef.current;
      const initialOrder = initialWorkspacesRef.current;
      const orderChanged =
        currentOrder.length === initialOrder.length &&
        currentOrder.some((ws, idx) => ws.id !== initialOrder[idx]?.id);
      if (orderChanged) {
        snapshotTabRects();
      } else {
        prevFlipRectsRef.current.clear();
      }
      dragSessionRef.current = null;
      previewOrderRef.current = [];
      setDragSession(null);
      setPreviewWorkspaces(null);
      markTabDragCooldown();
    }
  }, [cleanupGlobalDragStyles, markTabDragCooldown, snapshotTabRects]);

  useEffect(() => {
    return () => {
      cleanupGlobalDragStyles();
      if (dragResetTimerRef.current !== null) {
        window.clearTimeout(dragResetTimerRef.current);
      }
    };
  }, [cleanupGlobalDragStyles]);

  useEffect(() => {
    if (!draggingSpeedDialItemId) {
      setDropTargetWorkspaceId(null);
    }
  }, [draggingSpeedDialItemId]);

  useEffect(() => {
    if (!actionMenu) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        actionMenuRef.current &&
        !actionMenuRef.current.contains(e.target as Node)
      ) {
        setActionMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActionMenu(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [actionMenu]);

  // Smooth FLIP animation for displaced workspace tabs
  useLayoutEffect(() => {
    if (!state.settings.animationsEnabled) {
      prevFlipRectsRef.current.clear();
      return;
    }

    const prevRects = prevFlipRectsRef.current;
    if (prevRects.size === 0) return;

    const animatedElements: HTMLDivElement[] = [];
    for (const [id, el] of tabElementsRef.current.entries()) {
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
  }, [previewWorkspaces, dragSession, state.settings.animationsEnabled]);

  // Global pointer & keyboard lifecycle for workspace tab reordering
  useEffect(() => {
    const positionFloatingTab = (
      clientX: number,
      clientY: number,
      session: ActiveTabDragSession
    ) => {
      const el = floatingTabRef.current;
      if (!el) return;
      const x = clientX - session.grabOffsetX;
      const y = clientY - session.grabOffsetY;
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const pending = pendingDragRef.current;
      let session = dragSessionRef.current;

      if (!session && pending) {
        if (e.pointerId !== pending.pointerId) return;
        const dist = Math.hypot(
          e.clientX - pending.startX,
          e.clientY - pending.startY
        );
        if (dist < TAB_DRAG_ACTIVATION_THRESHOLD_PX) return;

        initialWorkspacesRef.current = state.workspaces;
        previewOrderRef.current = state.workspaces;

        const nextSession: ActiveTabDragSession = {
          id: pending.id,
          displayName: pending.displayName,
          isActive: pending.isActive,
          isLocked: pending.isLocked,
          grabOffsetX: pending.grabOffsetX,
          grabOffsetY: pending.grabOffsetY,
          centerOffsetX: pending.centerOffsetX,
          centerOffsetY: pending.centerOffsetY,
          width: pending.width,
          height: pending.height,
          initialX: e.clientX,
          initialY: e.clientY,
        };

        pendingDragRef.current = null;
        dragSessionRef.current = nextSession;
        wasDraggedRef.current = true;
        dragEndedAtRef.current = Date.now();
        setActionMenu(null);

        if (typeof document !== 'undefined') {
          document.body.style.cursor = 'grabbing';
          document.body.style.userSelect = 'none';
        }
        setPreviewWorkspaces(state.workspaces);
        setDragSession(nextSession);
        session = nextSession;
      }

      if (!session) return;

      positionFloatingTab(e.clientX, e.clientY, session);

      const navEl = navRef.current;
      if (!navEl) return;

      const currentOrder = previewOrderRef.current;
      const nonTrashList = currentOrder.filter(
        (ws) => ws.id !== TRASH_WORKSPACE_ID
      );
      if (nonTrashList.length <= 1) return;

      const currentIdx = nonTrashList.findIndex((ws) => ws.id === session.id);
      if (currentIdx === -1) return;

      const curEl = tabElementsRef.current.get(session.id);
      if (!curEl) return;

      const navRect = navEl.getBoundingClientRect();
      const localCenterX = e.clientX - session.centerOffsetX - navRect.left;
      const localCenterY = e.clientY - session.centerOffsetY - navRect.top;

      const curCenterY = curEl.offsetTop + curEl.offsetHeight / 2;
      const curH = curEl.offsetHeight;

      let bestForwardIdx: number | null = null;
      let bestBackwardIdx: number | null = null;
      let bestCrossRowIdx: number | null = null;
      let bestCrossRowDist = Number.POSITIVE_INFINITY;

      for (let j = 0; j < nonTrashList.length; j += 1) {
        if (j === currentIdx) continue;
        const candEl = tabElementsRef.current.get(nonTrashList[j].id);
        if (!candEl) continue;

        const candCenterX = candEl.offsetLeft + candEl.offsetWidth / 2;
        const candCenterY = candEl.offsetTop + candEl.offsetHeight / 2;
        const candH = candEl.offsetHeight;

        const sameRow =
          Math.abs(candCenterY - curCenterY) <= Math.max(candH, curH) * 0.6;

        if (sameRow) {
          if (
            j > currentIdx &&
            localCenterX > candCenterX + TAB_SWAP_HYSTERESIS_PX
          ) {
            bestForwardIdx =
              bestForwardIdx === null ? j : Math.max(bestForwardIdx, j);
          } else if (
            j < currentIdx &&
            localCenterX < candCenterX - TAB_SWAP_HYSTERESIS_PX
          ) {
            bestBackwardIdx =
              bestBackwardIdx === null ? j : Math.min(bestBackwardIdx, j);
          }
        } else if (
          Math.abs(localCenterY - candCenterY) <=
          candH * 0.55
        ) {
          const dx = Math.abs(localCenterX - candCenterX);
          if (dx < bestCrossRowDist) {
            bestCrossRowDist = dx;
            bestCrossRowIdx = j;
          }
        }
      }

      const nextIdx =
        bestCrossRowIdx ?? bestForwardIdx ?? bestBackwardIdx ?? currentIdx;

      if (nextIdx !== currentIdx) {
        snapshotTabRects();
        const nextNonTrash = moveArrayItemIndex(
          nonTrashList,
          currentIdx,
          nextIdx
        );
        const trashList = currentOrder.filter(
          (ws) => ws.id === TRASH_WORKSPACE_ID
        );
        const nextOrder = [...nextNonTrash, ...trashList];
        previewOrderRef.current = nextOrder;
        setPreviewWorkspaces(nextOrder);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const pending = pendingDragRef.current;
      if (pending && e.pointerId === pending.pointerId) {
        pendingDragRef.current = null;
      }

      const session = dragSessionRef.current;
      if (!session) return;

      cleanupGlobalDragStyles();

      const finalOrder = previewOrderRef.current;
      const initialOrder = initialWorkspacesRef.current;
      const orderChanged =
        finalOrder.length === initialOrder.length &&
        finalOrder.some((ws, idx) => ws.id !== initialOrder[idx]?.id);

      dragSessionRef.current = null;
      previewOrderRef.current = [];
      prevFlipRectsRef.current.clear();

      setDragSession(null);
      setPreviewWorkspaces(null);
      markTabDragCooldown();

      if (orderChanged) {
        const orderedNonTrashIds = finalOrder
          .filter((ws) => ws.id !== TRASH_WORKSPACE_ID)
          .map((ws) => ws.id);
        commitWorkspacesOrder(orderedNonTrashIds);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        (dragSessionRef.current || pendingDragRef.current)
      ) {
        e.preventDefault();
        e.stopPropagation();
        cancelTabDrag();
      }
    };

    const handleWindowBlur = () => {
      if (dragSessionRef.current || pendingDragRef.current) {
        cancelTabDrag();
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
    state.workspaces,
    cancelTabDrag,
    cleanupGlobalDragStyles,
    commitWorkspacesOrder,
    markTabDragCooldown,
    snapshotTabRects,
  ]);

  const handleTabPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    ws: Workspace,
    meta: { displayName: string; isActive: boolean; isLocked: boolean }
  ) => {
    if (e.button !== 0) return;
    if (ws.id === TRASH_WORKSPACE_ID) return;
    if (editingId !== null || isCreating) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-no-tab-drag="true"]')) return;

    const pillEl =
      e.currentTarget.querySelector<HTMLElement>(
        `[data-workspace-drop-id="${ws.id}"]`
      ) ?? e.currentTarget;
    const pillRect = pillEl.getBoundingClientRect();

    pendingDragRef.current = {
      id: ws.id,
      displayName: meta.displayName,
      isActive: meta.isActive,
      isLocked: meta.isLocked,
      startX: e.clientX,
      startY: e.clientY,
      pointerId: e.pointerId,
      grabOffsetX: e.clientX - pillRect.left,
      grabOffsetY: e.clientY - pillRect.top,
      centerOffsetX: e.clientX - (pillRect.left + pillRect.width / 2),
      centerOffsetY: e.clientY - (pillRect.top + pillRect.height / 2),
      width: pillRect.width,
      height: pillRect.height,
    };
  };

  const isSpeedDialDragEvent = (dt: DataTransfer | null): boolean => {
    const types = dt ? Array.from(dt.types) : [];
    if (types.includes(SPEEDDIAL_ITEM_DRAG_MIME)) {
      return true;
    }
    if (
      getDraggingSpeedDialItemId() &&
      !types.includes('application/x-nexus-workspace')
    ) {
      return true;
    }
    return false;
  };

  const handleWorkspaceDragEnter = (
    e: React.DragEvent<HTMLButtonElement>,
    workspaceId: string,
    isActive: boolean
  ) => {
    if (!isSpeedDialDragEvent(e.dataTransfer)) return;
    e.preventDefault();
    if (isWorkspaceCurrentlyLocked(workspaceId)) {
      e.dataTransfer.dropEffect = 'none';
    } else {
      e.dataTransfer.dropEffect = 'move';
    }
    if (!isActive) {
      setDropTargetWorkspaceId(workspaceId);
    }
  };

  const handleWorkspaceDragOver = (
    e: React.DragEvent<HTMLButtonElement>,
    workspaceId: string,
    isActive: boolean
  ) => {
    if (!isSpeedDialDragEvent(e.dataTransfer)) return;
    e.preventDefault();
    if (isWorkspaceCurrentlyLocked(workspaceId)) {
      e.dataTransfer.dropEffect = 'none';
    } else {
      e.dataTransfer.dropEffect = 'move';
    }
    if (!isActive && dropTargetWorkspaceId !== workspaceId) {
      setDropTargetWorkspaceId(workspaceId);
    }
  };

  const handleWorkspaceDragLeave = (
    e: React.DragEvent<HTMLButtonElement>,
    workspaceId: string
  ) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDropTargetWorkspaceId((prev) => (prev === workspaceId ? null : prev));
    }
  };

  const handleWorkspaceDrop = (
    e: React.DragEvent<HTMLButtonElement>,
    workspaceId: string,
    isActive: boolean
  ) => {
    if (!isSpeedDialDragEvent(e.dataTransfer)) return;
    e.preventDefault();
    e.stopPropagation();
    setDropTargetWorkspaceId(null);

    if (isActive) {
      setDraggingSpeedDialItemId(null);
      return;
    }

    const itemId =
      e.dataTransfer.getData(SPEEDDIAL_ITEM_DRAG_MIME) ||
      getDraggingSpeedDialItemId() ||
      e.dataTransfer.getData('text/plain');

    if (itemId) {
      moveItemToWorkspace(itemId, workspaceId);
    }
    setDraggingSpeedDialItemId(null);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim()) {
      addWorkspace(newName.trim());
      setNewName('');
      setIsCreating(false);
    }
  };

  const handleRenameSubmit = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    if (editingName.trim()) {
      renameWorkspace(id, editingName.trim());
      setEditingId(null);
    }
  };

  const openMenuAt = (workspaceId: string, rawX: number, rawY: number) => {
    const clampedX =
      typeof window !== 'undefined'
        ? Math.max(12, Math.min(rawX, window.innerWidth - 248))
        : rawX;
    const clampedY =
      typeof window !== 'undefined'
        ? Math.max(12, Math.min(rawY, window.innerHeight - 250))
        : rawY;
    setActionMenu({ workspaceId, x: clampedX, y: clampedY });
  };

  const visibleWorkspaces = previewWorkspaces ?? state.workspaces;

  const nonTrashWorkspacesCount = visibleWorkspaces.filter(
    (w) => w.id !== TRASH_WORKSPACE_ID
  ).length;

  const menuTargetWorkspace = actionMenu
    ? state.workspaces.find((w) => w.id === actionMenu.workspaceId) || null
    : null;
  const isMenuTargetLocked = menuTargetWorkspace
    ? isWorkspaceCurrentlyLocked(menuTargetWorkspace.id)
    : false;

  return (
    <div className="flex items-center justify-center flex-wrap gap-1.5">
      <nav
        ref={navRef}
        aria-label={t.app.workspacesAria}
        className="sliding-pill-track macos-glass inline-flex flex-wrap items-center justify-center gap-0.5 p-1 rounded-full max-w-full"
      >
        <span
          aria-hidden="true"
          data-testid="workspace-sliding-pill"
          data-pill-ready={workspacePill.hasAnimated ? 'true' : 'false'}
          style={workspacePill.pillStyle}
          className="sliding-pill-indicator rounded-full"
        />
        {visibleWorkspaces.map((ws) => {
          const isTrash = ws.id === TRASH_WORKSPACE_ID;
          const displayName = isTrash ? t.workspaces.trashName : ws.name;
          const isActive = ws.id === activeWorkspace.id;
          const isProtected = Boolean(ws.isProtected) && !isTrash;
          const isLocked = isProtected && isWorkspaceCurrentlyLocked(ws.id);
          const isDropTarget =
            !isActive &&
            (dropTargetWorkspaceId === ws.id || hoveredWorkspaceDropId === ws.id);
          const isDropBlocked = isDropTarget && isLocked;
          const isBeingDragged = dragSession?.id === ws.id;

          if (editingId === ws.id && !isTrash) {
            return (
              <form
                key={ws.id}
                onSubmit={(e) => handleRenameSubmit(e, ws.id)}
                className="macos-input-surface flex items-center gap-1 px-2 py-1 rounded-xl"
              >
                <input
                  type="text"
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value)}
                  autoFocus
                  className="w-28 bg-transparent text-xs font-medium outline-none px-1"
                />
                <button
                  type="submit"
                  aria-label={t.speedDial.save}
                  className="p-1 text-emerald-500 macos-row-hover rounded cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  aria-label={t.speedDial.cancel}
                  className="p-1 opacity-70 hover:opacity-100 rounded cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </form>
            );
          }

          return (
            <div
              key={ws.id}
              ref={(el) => setTabElementRef(ws.id, el)}
              onPointerDown={(e) =>
                handleTabPointerDown(e, ws, { displayName, isActive, isLocked })
              }
              onDragStart={(e) => e.preventDefault()}
              data-workspace-slot-id={ws.id}
              className="group relative flex items-center select-none touch-none"
            >
              {isBeingDragged && (
                <div
                  aria-hidden="true"
                  data-testid={`workspace-tab-placeholder-${ws.id}`}
                  style={{
                    borderColor: 'var(--accent)',
                    backgroundColor: 'var(--accent-soft)',
                  }}
                  className="absolute inset-0 rounded-xl border-2 border-dashed opacity-75 pointer-events-none"
                />
              )}
              <button
                ref={workspacePill.registerItem(ws.id)}
                type="button"
                data-workspace-drop-id={ws.id}
                data-testid={`workspace-tab-${ws.id}`}
                data-drop-active={isDropTarget ? 'true' : 'false'}
                data-protected={isProtected ? 'true' : 'false'}
                data-locked={isLocked ? 'true' : 'false'}
                onClick={() => {
                  if (
                    shouldBlockClickAfterDrag(
                      wasDraggedRef.current,
                      dragEndedAtRef.current,
                      Date.now()
                    )
                  ) {
                    return;
                  }
                  setActiveWorkspace(ws.id);
                }}
                onDoubleClick={() => {
                  if (isTrash) return;
                  if (
                    shouldBlockClickAfterDrag(
                      wasDraggedRef.current,
                      dragEndedAtRef.current,
                      Date.now()
                    )
                  ) {
                    return;
                  }
                  setEditingId(ws.id);
                  setEditingName(ws.name);
                }}
                onContextMenu={(e) => {
                  if (isTrash) return;
                  e.preventDefault();
                  e.stopPropagation();
                  openMenuAt(ws.id, e.clientX, e.clientY);
                }}
                onDragEnter={(e) => handleWorkspaceDragEnter(e, ws.id, isActive)}
                onDragOver={(e) => handleWorkspaceDragOver(e, ws.id, isActive)}
                onDragLeave={(e) => handleWorkspaceDragLeave(e, ws.id)}
                onDrop={(e) => handleWorkspaceDrop(e, ws.id, isActive)}
                style={
                  isDropBlocked
                    ? {
                        borderColor: '#f59e0b',
                        backgroundColor: 'rgba(245, 158, 11, 0.22)',
                        boxShadow: '0 0 0 2px rgba(245, 158, 11, 0.85)',
                      }
                    : isDropTarget
                      ? {
                          borderColor: 'var(--accent)',
                          backgroundColor: 'var(--accent-soft)',
                          boxShadow: '0 0 0 2px var(--accent)',
                        }
                      : undefined
                }
                className={`sliding-pill-tab px-3.5 py-1.5 rounded-full text-xs cursor-pointer whitespace-nowrap shrink-0 border inline-flex items-center gap-1.5 select-none ${
                  isBeingDragged ? 'opacity-0 pointer-events-none' : ''
                } ${
                  isDropTarget
                    ? 'scale-105 font-semibold macos-text-primary shadow-sm'
                    : isActive
                      ? workspacePill.isIndicatorActive
                        ? 'border-transparent sliding-pill-tab-active font-semibold'
                        : 'border-transparent macos-accent-bg font-semibold shadow-sm'
                      : 'border-transparent macos-text-muted hover:macos-text-primary font-medium macos-row-hover'
                }`}
              >
                {isLocked && (
                  <Lock
                    className="w-3 h-3 shrink-0 opacity-85"
                    aria-hidden="true"
                  />
                )}
                <span>{displayName}</span>
                {isTrash && ws.items.length > 0 && (
                  <span
                    data-testid="workspace-trash-badge"
                    className={`ml-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold leading-none tabular-nums ${
                      isActive
                        ? 'bg-white/25 text-current'
                        : 'bg-rose-500/85 text-white'
                    }`}
                  >
                    {ws.items.length}
                  </span>
                )}
              </button>

              {/* Unlocked protected workspace quick-lock button */}
              {isProtected && !isLocked && (
                <button
                  type="button"
                  data-no-tab-drag="true"
                  data-testid={`workspace-lock-now-${ws.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    lockWorkspace(ws.id);
                  }}
                  title={t.workspaceLock.protectedTabBadgeUnlocked}
                  aria-label={`${t.workspaceLock.lockNow}: ${ws.name}`}
                  className={`p-1 rounded-lg opacity-80 hover:opacity-100 macos-row-hover transition-opacity cursor-pointer ${
                    isBeingDragged ? 'opacity-0 pointer-events-none' : ''
                  }`}
                >
                  <LockOpen className="w-3 h-3 text-emerald-500 dark:text-emerald-400" />
                </button>
              )}

              {/* Inline options menu button (also available via right-click) */}
              {!isTrash && (
                <div
                  data-no-tab-drag="true"
                  className={`items-center gap-0.5 ${
                    isBeingDragged ? 'opacity-0 pointer-events-none' : ''
                  } ${
                    isActive
                      ? 'flex mx-0.5'
                      : 'hidden group-hover:flex group-focus-within:flex mx-0.5'
                  }`}
                >
                  <button
                    type="button"
                    data-no-tab-drag="true"
                    data-testid={`workspace-menu-btn-${ws.id}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      const rect = e.currentTarget.getBoundingClientRect();
                      openMenuAt(ws.id, rect.left, rect.bottom + 6);
                    }}
                    aria-label={formatText(t.workspaceLock.menuOptionsAria, {
                      name: ws.name,
                    })}
                    title={formatText(t.workspaceLock.menuOptionsAria, {
                      name: ws.name,
                    })}
                    className="p-1 rounded-lg opacity-55 hover:opacity-100 macos-row-hover transition-opacity cursor-pointer"
                  >
                    <MoreVertical className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {isCreating ? (
          <form
            onSubmit={handleCreateSubmit}
            className="macos-input-surface flex items-center gap-1 px-2 py-1 rounded-xl"
          >
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t.workspaces.promptName}
              autoFocus
              className="w-28 bg-transparent text-xs font-medium outline-none px-1"
            />
            <button
              type="submit"
              aria-label={t.speedDial.save}
              className="p-1 text-emerald-500 macos-row-hover rounded cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsCreating(false);
                setNewName('');
              }}
              aria-label={t.speedDial.cancel}
              className="p-1 opacity-70 hover:opacity-100 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setIsCreating(true)}
            aria-label={t.workspaces.add}
            className="p-1.5 rounded-xl opacity-75 hover:opacity-100 macos-row-hover transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        )}
      </nav>

      {/* Crisp Floating Ghost Pill Under Cursor During Tab Drag */}
      {dragSession && (
        <div
          ref={floatingTabRef}
          data-testid="workspace-dragging-ghost"
          style={{
            transform: `translate3d(${
              dragSession.initialX - dragSession.grabOffsetX
            }px, ${dragSession.initialY - dragSession.grabOffsetY}px, 0)`,
            minWidth: `${dragSession.width}px`,
            height: `${dragSession.height}px`,
            filter: 'drop-shadow(0 12px 24px rgba(0, 0, 0, 0.36))',
          }}
          className={`fixed top-0 left-0 z-50 pointer-events-none select-none will-change-transform px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap border inline-flex items-center justify-center gap-1.5 scale-105 ${
            dragSession.isActive
              ? 'border-transparent macos-accent-bg'
              : 'macos-modal-surface macos-border-strong macos-text-primary'
          }`}
        >
          {dragSession.isLocked && (
            <Lock className="w-3 h-3 shrink-0 opacity-85" aria-hidden="true" />
          )}
          <span>{dragSession.displayName}</span>
        </div>
      )}

      {/* Workspace Context & Security Actions Popover */}
      {actionMenu && menuTargetWorkspace && (
        <div
          ref={actionMenuRef}
          data-testid="workspace-actions-menu"
          style={{ top: actionMenu.y, left: actionMenu.x }}
          className="fixed z-50 w-56 macos-modal-surface spring-popover-pop rounded-2xl p-1.5 shadow-2xl border macos-border-strong text-xs font-medium select-none"
          onClick={(e) => e.stopPropagation()}
        >
          {!menuTargetWorkspace.isProtected && (
            <button
              type="button"
              data-testid="workspace-action-protect"
              onClick={() => {
                setActionMenu(null);
                onOpenPinModal?.('protect', menuTargetWorkspace);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors cursor-pointer text-left"
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span>{t.workspaceLock.protectWithPin}</span>
            </button>
          )}

          {menuTargetWorkspace.isProtected && isMenuTargetLocked && (
            <button
              type="button"
              data-testid="workspace-action-unlock"
              onClick={() => {
                setActiveWorkspace(menuTargetWorkspace.id);
                setActionMenu(null);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors cursor-pointer text-left"
            >
              <LockOpen className="w-3.5 h-3.5 shrink-0" />
              <span>{t.workspaceLock.unlockWorkspace}</span>
            </button>
          )}

          {menuTargetWorkspace.isProtected && !isMenuTargetLocked && (
            <>
              <button
                type="button"
                data-testid="workspace-action-lock-now"
                onClick={() => {
                  lockWorkspace(menuTargetWorkspace.id);
                  setActionMenu(null);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors cursor-pointer text-left"
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>{t.workspaceLock.lockNow}</span>
              </button>
              <button
                type="button"
                data-testid="workspace-action-change-pin"
                onClick={() => {
                  setActionMenu(null);
                  onOpenPinModal?.('change', menuTargetWorkspace);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors cursor-pointer text-left"
              >
                <KeyRound className="w-3.5 h-3.5 shrink-0" />
                <span>{t.workspaceLock.changePin}</span>
              </button>
              <button
                type="button"
                data-testid="workspace-action-remove-pin"
                onClick={() => {
                  setActionMenu(null);
                  onOpenPinModal?.('remove', menuTargetWorkspace);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors cursor-pointer text-left"
              >
                <Unlock className="w-3.5 h-3.5 shrink-0" />
                <span>{t.workspaceLock.removePin}</span>
              </button>
            </>
          )}

          <div className="my-1 border-t macos-border-subtle" />

          <button
            type="button"
            data-testid="workspace-action-rename"
            onClick={() => {
              setEditingId(menuTargetWorkspace.id);
              setEditingName(menuTargetWorkspace.name);
              setActionMenu(null);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors cursor-pointer text-left"
          >
            <Pencil className="w-3.5 h-3.5 shrink-0" />
            <span>{t.workspaces.rename}</span>
          </button>

          {nonTrashWorkspacesCount > 1 && (
            <button
              type="button"
              data-testid="workspace-action-delete"
              onClick={() => {
                deleteWorkspace(menuTargetWorkspace.id);
                setActionMenu(null);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-rose-500 hover:bg-rose-600 hover:text-white transition-colors cursor-pointer text-left"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>{t.workspaces.delete}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

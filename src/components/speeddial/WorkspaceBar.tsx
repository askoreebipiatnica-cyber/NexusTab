import React, { useEffect, useRef, useState } from 'react';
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

interface WorkspaceBarProps {
  onOpenPinModal?: (mode: WorkspacePinModalMode, workspace: Workspace) => void;
}

interface WorkspaceActionMenuState {
  workspaceId: string;
  x: number;
  y: number;
}

export const WorkspaceBar: React.FC<WorkspaceBarProps> = ({ onOpenPinModal }) => {
  const {
    state,
    t,
    activeWorkspace,
    setActiveWorkspace,
    addWorkspace,
    renameWorkspace,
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
    e.dataTransfer.dropEffect = isWorkspaceCurrentlyLocked(workspaceId)
      ? 'none'
      : 'move';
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
    e.dataTransfer.dropEffect = isWorkspaceCurrentlyLocked(workspaceId)
      ? 'none'
      : 'move';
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

  const nonTrashWorkspacesCount = state.workspaces.filter(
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
        aria-label={t.app.workspacesAria}
        className="macos-glass inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-2xl max-w-full"
      >
        {state.workspaces.map((ws) => {
          const isTrash = ws.id === TRASH_WORKSPACE_ID;
          const displayName = isTrash ? t.workspaces.trashName : ws.name;
          const isActive = ws.id === activeWorkspace.id;
          const isProtected = Boolean(ws.isProtected) && !isTrash;
          const isLocked = isProtected && isWorkspaceCurrentlyLocked(ws.id);
          const isDropTarget =
            !isActive &&
            (dropTargetWorkspaceId === ws.id || hoveredWorkspaceDropId === ws.id);
          const isDropBlocked = isDropTarget && isLocked;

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
            <div key={ws.id} className="group relative flex items-center">
              <button
                type="button"
                data-workspace-drop-id={ws.id}
                data-testid={`workspace-tab-${ws.id}`}
                data-drop-active={isDropTarget ? 'true' : 'false'}
                data-protected={isProtected ? 'true' : 'false'}
                data-locked={isLocked ? 'true' : 'false'}
                onClick={() => setActiveWorkspace(ws.id)}
                onDoubleClick={() => {
                  if (isTrash) return;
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
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 border inline-flex items-center gap-1.5 ${
                  isDropTarget
                    ? 'scale-105 macos-text-primary shadow-md'
                    : isActive
                      ? 'border-transparent macos-accent-bg shadow-md'
                      : 'border-transparent macos-text-secondary hover:opacity-100 macos-row-hover'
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
                  data-testid={`workspace-lock-now-${ws.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    lockWorkspace(ws.id);
                  }}
                  title={t.workspaceLock.protectedTabBadgeUnlocked}
                  aria-label={`${t.workspaceLock.lockNow}: ${ws.name}`}
                  className="p-1 rounded-lg opacity-80 hover:opacity-100 macos-row-hover transition-opacity cursor-pointer"
                >
                  <LockOpen className="w-3 h-3 text-emerald-500 dark:text-emerald-400" />
                </button>
              )}

              {/* Inline options menu button (also available via right-click) */}
              {!isTrash && (
                <div
                  className={`items-center gap-0.5 ${
                    isActive
                      ? 'flex pr-0.5'
                      : 'hidden group-hover:flex group-focus-within:flex pr-0.5'
                  }`}
                >
                  <button
                    type="button"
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
                    className="p-1 rounded-lg opacity-70 hover:opacity-100 macos-row-hover transition-opacity cursor-pointer"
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

      {/* Workspace Context & Security Actions Popover */}
      {actionMenu && menuTargetWorkspace && (
        <div
          ref={actionMenuRef}
          data-testid="workspace-actions-menu"
          style={{ top: actionMenu.y, left: actionMenu.x }}
          className="fixed z-50 w-56 macos-modal-surface rounded-2xl p-1.5 shadow-2xl border macos-border-strong text-xs font-medium select-none"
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

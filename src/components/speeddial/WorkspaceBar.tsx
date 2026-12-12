import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Check, X } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { SPEEDDIAL_ITEM_DRAG_MIME, TRASH_WORKSPACE_ID } from '../../state/domain';

export const WorkspaceBar: React.FC = () => {
  const {
    state,
    t,
    activeWorkspace,
    setActiveWorkspace,
    addWorkspace,
    renameWorkspace,
    deleteWorkspace,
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

  useEffect(() => {
    if (!draggingSpeedDialItemId) {
      setDropTargetWorkspaceId(null);
    }
  }, [draggingSpeedDialItemId]);

  const isSpeedDialDragEvent = (dt: DataTransfer | null): boolean => {
    const types = dt ? Array.from(dt.types) : [];
    if (types.includes(SPEEDDIAL_ITEM_DRAG_MIME)) {
      return true;
    }
    if (getDraggingSpeedDialItemId() && !types.includes('application/x-nexus-workspace')) {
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
    e.dataTransfer.dropEffect = 'move';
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
    e.dataTransfer.dropEffect = 'move';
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
          const isDropTarget =
            !isActive &&
            (dropTargetWorkspaceId === ws.id || hoveredWorkspaceDropId === ws.id);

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
                onClick={() => setActiveWorkspace(ws.id)}
                onDoubleClick={() => {
                  if (isTrash) return;
                  setEditingId(ws.id);
                  setEditingName(ws.name);
                }}
                onDragEnter={(e) => handleWorkspaceDragEnter(e, ws.id, isActive)}
                onDragOver={(e) => handleWorkspaceDragOver(e, ws.id, isActive)}
                onDragLeave={(e) => handleWorkspaceDragLeave(e, ws.id)}
                onDrop={(e) => handleWorkspaceDrop(e, ws.id, isActive)}
                style={
                  isDropTarget
                    ? {
                        borderColor: 'var(--accent)',
                        backgroundColor: 'var(--accent-soft)',
                        boxShadow: '0 0 0 2px var(--accent)',
                      }
                    : undefined
                }
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 border inline-flex items-center ${
                  isDropTarget
                    ? 'scale-105 border-[var(--accent)] macos-text-primary shadow-md'
                    : isActive
                      ? 'border-transparent macos-accent-bg shadow-md'
                      : 'border-transparent macos-text-secondary hover:opacity-100 macos-row-hover'
                }`}
              >
                <span>{displayName}</span>
                {isTrash && ws.items.length > 0 && (
                  <span
                    data-testid="workspace-trash-badge"
                    className={`ml-1.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold leading-none tabular-nums ${
                      isActive
                        ? 'bg-white/25 text-current'
                        : 'bg-rose-500/85 text-white'
                    }`}
                  >
                    {ws.items.length}
                  </span>
                )}
              </button>

              {isActive && !isTrash && (
                <div className="hidden group-hover:flex items-center gap-0.5 ml-0.5 pr-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(ws.id);
                      setEditingName(ws.name);
                    }}
                    aria-label={t.workspaces.rename}
                    className="p-1 rounded-lg opacity-70 hover:opacity-100 macos-row-hover cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  {state.workspaces.filter((w) => w.id !== TRASH_WORKSPACE_ID).length > 1 && (
                    <button
                      type="button"
                      onClick={() => deleteWorkspace(ws.id)}
                      aria-label={t.workspaces.delete}
                      className="p-1 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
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
    </div>
  );
};

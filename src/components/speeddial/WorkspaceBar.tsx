import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Check, X } from 'lucide-react';
import { useApp } from '../../state/AppContext';

export const WorkspaceBar: React.FC = () => {
  const {
    state,
    t,
    activeWorkspace,
    setActiveWorkspace,
    addWorkspace,
    renameWorkspace,
    deleteWorkspace,
  } = useApp();

  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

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
          const isActive = ws.id === activeWorkspace.id;

          if (editingId === ws.id) {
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
                onClick={() => setActiveWorkspace(ws.id)}
                onDoubleClick={() => {
                  setEditingId(ws.id);
                  setEditingName(ws.name);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'macos-accent-bg shadow-md'
                    : 'macos-text-secondary hover:opacity-100 macos-row-hover'
                }`}
              >
                {ws.name}
              </button>

              {isActive && (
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
                  {state.workspaces.length > 1 && (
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

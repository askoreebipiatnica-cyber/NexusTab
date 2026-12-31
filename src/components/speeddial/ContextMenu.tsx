import React, { useEffect } from 'react';
import {
  ExternalLink,
  Pencil,
  Trash2,
  Plus,
  FolderPlus,
  Layers,
  Settings,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { TRASH_WORKSPACE_ID } from '../../state/domain';
import { SpeedDialItem } from '../../state/types';
import { openExternalUrl } from '../../utils/navigation';

export interface ContextMenuState {
  x: number;
  y: number;
  targetItem?: SpeedDialItem;
}

interface ContextMenuProps {
  menu: ContextMenuState | null;
  onClose: () => void;
  onAddBookmark: () => void;
  onAddFolder: () => void;
  onEditItem: (item: SpeedDialItem) => void;
  onDeleteItem: (item: SpeedDialItem) => void;
  onOpenTabsDrawer: () => void;
  onOpenSettings: () => void;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({
  menu,
  onClose,
  onAddBookmark,
  onAddFolder,
  onEditItem,
  onDeleteItem,
  onOpenTabsDrawer,
  onOpenSettings,
}) => {
  const { t, activeWorkspace, isWorkspaceCurrentlyLocked, restoreFromTrash } = useApp();
  const isTrashWorkspace = activeWorkspace.id === TRASH_WORKSPACE_ID;
  const isActiveLocked = isWorkspaceCurrentlyLocked(activeWorkspace.id);

  useEffect(() => {
    if (!menu) return;
    const handleGlobalClick = () => onClose();
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('click', handleGlobalClick);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('click', handleGlobalClick);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  const safeX = Number.isFinite(menu.x) ? menu.x : 16;
  const safeY = Number.isFinite(menu.y) ? menu.y : 16;
  const clampedX = Math.max(12, Math.min(safeX, window.innerWidth - 230));
  const clampedY = Math.max(12, Math.min(safeY, window.innerHeight - 240));

  return (
    <div
      role="menu"
      data-testid="speeddial-context-menu"
      style={{ top: clampedY, left: clampedX }}
      className="fixed z-50 w-56 macos-modal-surface spring-popover-pop rounded-2xl p-1.5 shadow-2xl text-xs font-medium select-none"
      onClick={(e) => e.stopPropagation()}
    >
      {menu.targetItem ? (
        <>
          {menu.targetItem.type === 'bookmark' && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (menu.targetItem?.type === 'bookmark') {
                    openExternalUrl(menu.targetItem.url, false);
                  }
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{t.contextMenu.open}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (menu.targetItem?.type === 'bookmark') {
                    openExternalUrl(menu.targetItem.url, true);
                  }
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{t.contextMenu.openNewTab}</span>
              </button>
              <div className="my-1 border-t macos-border-subtle" />
            </>
          )}
          <button
            type="button"
            onClick={() => {
              if (menu.targetItem) onEditItem(menu.targetItem);
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>{t.contextMenu.edit}</span>
          </button>
          {isTrashWorkspace && (
            <button
              type="button"
              onClick={() => {
                if (menu.targetItem) restoreFromTrash(menu.targetItem.id);
                onClose();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.contextMenu.restoreFromTrash}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (menu.targetItem) onDeleteItem(menu.targetItem);
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-rose-500 hover:bg-rose-600 hover:text-white transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>
              {isTrashWorkspace ? t.contextMenu.deletePermanently : t.contextMenu.delete}
            </span>
          </button>
        </>
      ) : (
        <>
          {!isActiveLocked && (
            <>
              <button
                type="button"
                onClick={() => {
                  onAddBookmark();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.contextMenu.addBookmark}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddFolder();
                  onClose();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>{t.contextMenu.addFolder}</span>
              </button>
              <div className="my-1 border-t macos-border-subtle" />
            </>
          )}
          <button
            type="button"
            onClick={() => {
              onOpenTabsDrawer();
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{t.contextMenu.openTabs}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onClose();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>{t.contextMenu.settings}</span>
          </button>
        </>
      )}
    </div>
  );
};

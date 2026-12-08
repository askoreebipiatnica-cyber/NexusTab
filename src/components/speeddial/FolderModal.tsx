import React, { useState, useEffect } from 'react';
import { X, FolderInput, Pencil, Trash2 } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { BookmarkTile, FolderTile, SpeedDialItem } from '../../state/types';
import { openSafeHttpUrl } from '../../state/domain';
import { SiteIcon } from './SiteIcon';

interface FolderModalProps {
  folder: FolderTile | null;
  onClose: () => void;
  onEditBookmark: (bm: BookmarkTile, folderId: string) => void;
}

export const FolderModal: React.FC<FolderModalProps> = ({
  folder,
  onClose,
  onEditBookmark,
}) => {
  const { state, t, renameFolder, removeBookmarkFromFolder, deleteSpeedDialItem } =
    useApp();
  const [titleInput, setTitleInput] = useState(folder?.title || '');

  useEffect(() => {
    if (folder) {
      setTitleInput(folder.title);
    }
  }, [folder]);

  if (!folder) return null;

  // Always get latest folder state from activeWorkspace using safe type predicate
  const currentFolder =
    state.workspaces
      .flatMap((w) => w.items)
      .find(
        (i: SpeedDialItem): i is FolderTile =>
          i.id === folder.id && i.type === 'folder'
      ) || folder;

  const handleTitleBlur = () => {
    if (titleInput.trim() && titleInput.trim() !== currentFolder.title) {
      renameFolder(currentFolder.id, titleInput.trim());
    } else {
      setTitleInput(currentFolder.title);
    }
  };

  const openBookmark = (url: string) => {
    openSafeHttpUrl(url, state.settings.openInNewTab);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={currentFolder.title}
        className="macos-modal-surface w-full max-w-xl rounded-3xl p-6 shadow-2xl transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Launchpad Folder Header with inline editable title */}
        <div className="flex items-center justify-between gap-3 mb-6 pb-3 border-b macos-border-subtle">
          <input
            type="text"
            value={titleInput}
            onChange={(e) => setTitleInput(e.target.value)}
            onBlur={handleTitleBlur}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              }
            }}
            aria-label="Название папки"
            className="text-lg font-semibold tracking-tight bg-transparent border-b border-transparent focus:border-[var(--accent)] outline-none px-1 py-0.5 macos-text-primary"
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                deleteSpeedDialItem(currentFolder.id);
                onClose();
              }}
              aria-label={t.speedDial.delete}
              className="p-2 rounded-xl text-rose-400 hover:bg-rose-500/15 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.speedDial.cancel}
              className="p-2 rounded-xl macos-row-hover transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Folder Items Grid */}
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-5 py-2">
          {currentFolder.children.map((bm) => (
            <div
              key={bm.id}
              className="group relative flex flex-col items-center text-center p-2 rounded-2xl macos-row-hover transition-colors"
            >
              <button
                type="button"
                onClick={() => openBookmark(bm.url)}
                className="flex flex-col items-center gap-2 cursor-pointer focus:outline-none"
              >
                <SiteIcon
                  title={bm.title}
                  url={bm.url}
                  customIcon={bm.customIcon}
                  brandColor={bm.brandColor}
                  sizeClass="w-14 h-14"
                />
                <span className="text-xs font-medium truncate max-w-[110px] macos-text-primary">
                  {bm.title}
                </span>
              </button>

              {/* Quick actions on hover: Move out of folder / Edit / Delete */}
              <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 mt-1.5 transition-opacity">
                <button
                  type="button"
                  onClick={() => {
                    removeBookmarkFromFolder(currentFolder.id, bm.id);
                    if (currentFolder.children.length <= 1) {
                      onClose();
                    }
                  }}
                  aria-label={t.speedDial.moveOutOfFolder}
                  className="macos-input-surface p-1 rounded-lg hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors cursor-pointer"
                >
                  <FolderInput className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onEditBookmark(bm, currentFolder.id)}
                  aria-label={t.speedDial.edit}
                  className="macos-input-surface p-1 rounded-lg hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteSpeedDialItem(bm.id, currentFolder.id);
                    if (currentFolder.children.length <= 1) {
                      onClose();
                    }
                  }}
                  aria-label={t.speedDial.delete}
                  className="macos-input-surface p-1 rounded-lg hover:bg-rose-600 hover:text-white transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

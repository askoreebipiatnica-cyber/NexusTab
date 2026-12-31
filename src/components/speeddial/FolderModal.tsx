import React, { useState, useEffect } from 'react';
import { X, FolderInput, Pencil, Trash2 } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { BookmarkTile, FolderTile, SpeedDialItem } from '../../state/types';
import { openExternalUrl } from '../../utils/navigation';
import {
  computePointerGlowOffset,
  resolveAmbientGlowColor,
} from '../../utils/ambientGlow';
import { computeStaggerDelayMs } from '../../utils/staggerAnimation';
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

  useEffect(() => {
    if (!folder) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [folder, onClose]);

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
    openExternalUrl(url, state.settings.openInNewTab, {
      switchToExistingTab: state.settings.switchToExistingTabForBookmarks,
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 backdrop-blur-md p-4 spring-modal-backdrop"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={currentFolder.title}
        className="macos-modal-surface spring-modal-pop w-full max-w-xl rounded-3xl p-6 shadow-2xl"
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
            aria-label={t.speedDial.folderNameAria}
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
              className="p-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 transition-colors cursor-pointer"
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
          {currentFolder.children.map((bm, idx) => {
            const glowColor = resolveAmbientGlowColor({
              url: bm.url,
              brandColor: bm.brandColor,
            });
            const staggerDelayMs = computeStaggerDelayMs(idx, {
              baseDelayMs: 45,
              stepMs: 32,
              maxDelayMs: 280,
            });
            return (
              <div
                key={bm.id}
                onPointerMove={(e) => {
                  const { xPct, yPct } = computePointerGlowOffset(
                    e.clientX,
                    e.clientY,
                    e.currentTarget.getBoundingClientRect()
                  );
                  e.currentTarget.style.setProperty('--glow-x', `${xPct}%`);
                  e.currentTarget.style.setProperty('--glow-y', `${yPct}%`);
                }}
                onPointerLeave={(e) => {
                  e.currentTarget.style.setProperty('--glow-x', '50%');
                  e.currentTarget.style.setProperty('--glow-y', '50%');
                }}
                style={
                  {
                    '--tile-glow-color': glowColor,
                    '--stagger-delay': `${staggerDelayMs}ms`,
                  } as React.CSSProperties
                }
                className="group relative flex flex-col items-center text-center p-2.5 rounded-2xl spring-tile stagger-tile-enter"
              >
                <div className="relative inline-flex items-center justify-center">
                  <span aria-hidden="true" className="tile-ambient-glow" />
                  <button
                    type="button"
                    onClick={() => openBookmark(bm.url)}
                    onAuxClick={(e) => {
                      if (e.button === 1) {
                        e.preventDefault();
                        openExternalUrl(bm.url, true);
                      }
                    }}
                    aria-label={bm.title}
                    className="relative z-[1] cursor-pointer focus:outline-none macos-squircle spring-tile-icon"
                  >
                    <SiteIcon
                      title={bm.title}
                      url={bm.url}
                      customIcon={bm.customIcon}
                      brandColor={bm.brandColor}
                      sizeClass="w-14 h-14"
                    />
                  </button>

                {/* Quick actions on hover anchored tightly to icon corner */}
                <div className="opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto spring-action-reveal absolute -top-2 -right-2 flex items-center gap-1 z-10">
                  <button
                    type="button"
                    onClick={() => {
                      removeBookmarkFromFolder(currentFolder.id, bm.id);
                      if (currentFolder.children.length <= 1) {
                        onClose();
                      }
                    }}
                    aria-label={`${t.speedDial.moveOutOfFolder} ${bm.title}`}
                    className="w-6 h-6 rounded-full macos-modal-surface flex items-center justify-center hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] shadow-md transition-colors cursor-pointer"
                  >
                    <FolderInput className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditBookmark(bm, currentFolder.id)}
                    aria-label={`${t.speedDial.edit} ${bm.title}`}
                    className="w-6 h-6 rounded-full macos-modal-surface flex items-center justify-center hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] shadow-md transition-colors cursor-pointer"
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
                    aria-label={`${t.speedDial.delete} ${bm.title}`}
                    className="w-6 h-6 rounded-full macos-modal-surface flex items-center justify-center hover:bg-rose-600 hover:text-white shadow-md transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => openBookmark(bm.url)}
                  onAuxClick={(e) => {
                    if (e.button === 1) {
                      e.preventDefault();
                      openExternalUrl(bm.url, true);
                    }
                  }}
                  className="mt-2 text-xs font-medium truncate max-w-[110px] macos-text-primary cursor-pointer focus:outline-none"
                >
                  {bm.title}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

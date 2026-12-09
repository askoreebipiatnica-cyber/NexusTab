import React, { useEffect, useRef, useState } from 'react';
import { Plus, Pencil, Trash2, Folder } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { BookmarkTile, FolderTile, SpeedDialItem } from '../../state/types';
import {
  openExternalUrl,
  shouldBlockClickAfterDrag,
} from '../../utils/navigation';
import { SiteIcon } from './SiteIcon';

interface SpeedDialGridProps {
  searchQuery: string;
  onAddClick: () => void;
  onEditBookmark: (bm: BookmarkTile) => void;
  onOpenFolder: (folder: FolderTile) => void;
  onItemContextMenu: (e: React.MouseEvent, item: SpeedDialItem) => void;
}

export const SpeedDialGrid: React.FC<SpeedDialGridProps> = ({
  searchQuery,
  onAddClick,
  onEditBookmark,
  onOpenFolder,
  onItemContextMenu,
}) => {
  const {
    state,
    t,
    activeWorkspace,
    reorderItems,
    groupItemsIntoFolder,
    deleteSpeedDialItem,
  } = useApp();

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    id: string;
    mode: 'reorder' | 'folder';
  } | null>(null);

  const wasDraggedRef = useRef<boolean>(false);
  const dragEndedAtRef = useRef<number>(0);
  const dragResetTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (dragResetTimerRef.current !== null) {
        window.clearTimeout(dragResetTimerRef.current);
      }
    };
  }, []);

  const { tileSize, columns, gridGap, openInNewTab } = state.settings;

  // Filter items if searchQuery is active
  const q = searchQuery.trim().toLowerCase();
  const visibleItems = activeWorkspace.items.filter((item) => {
    if (!q) return true;
    if (item.type === 'bookmark') {
      return (
        item.title.toLowerCase().includes(q) || item.url.toLowerCase().includes(q)
      );
    }
    return (
      item.title.toLowerCase().includes(q) ||
      item.children.some(
        (c) => c.title.toLowerCase().includes(q) || c.url.toLowerCase().includes(q)
      )
    );
  });

  const markDragEndedCooldown = () => {
    dragEndedAtRef.current = Date.now();
    if (dragResetTimerRef.current !== null) {
      window.clearTimeout(dragResetTimerRef.current);
    }
    dragResetTimerRef.current = window.setTimeout(() => {
      wasDraggedRef.current = false;
      dragResetTimerRef.current = null;
    }, 250);
  };

  const handleOpenBookmark = (url: string) => {
    if (shouldBlockClickAfterDrag(wasDraggedRef.current, dragEndedAtRef.current, Date.now())) {
      return;
    }
    openExternalUrl(url, openInNewTab, {
      switchToExistingTab: state.settings.switchToExistingTabForBookmarks,
    });
  };

  const handleOpenFolderSafe = (folder: FolderTile) => {
    if (shouldBlockClickAfterDrag(wasDraggedRef.current, dragEndedAtRef.current, Date.now())) {
      return;
    }
    onOpenFolder(folder);
  };

  const handleDragStart = (e: React.DragEvent, id: string) => {
    if (dragResetTimerRef.current !== null) {
      window.clearTimeout(dragResetTimerRef.current);
      dragResetTimerRef.current = null;
    }
    wasDraggedRef.current = true;
    dragEndedAtRef.current = Date.now();
    setDraggedId(id);
    e.dataTransfer.setData('text/plain', id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, targetItem: SpeedDialItem) => {
    e.preventDefault();
    if (!draggedId || draggedId === targetItem.id) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;

    const draggedItem = activeWorkspace.items.find((i) => i.id === draggedId);
    const canFolderMerge = draggedItem?.type === 'bookmark';

    // Center 46% zone merges into a Launchpad folder; outer zone reorders
    const isCenterZone =
      canFolderMerge && relX > 0.27 && relX < 0.73 && relY > 0.27 && relY < 0.73;

    setDropTarget({
      id: targetItem.id,
      mode: isCenterZone ? 'folder' : 'reorder',
    });
  };

  const handleDrop = (e: React.DragEvent, targetItem: SpeedDialItem) => {
    e.preventDefault();
    const sourceId = draggedId || e.dataTransfer.getData('text/plain');
    if (sourceId && sourceId !== targetItem.id) {
      if (dropTarget?.id === targetItem.id && dropTarget.mode === 'folder') {
        groupItemsIntoFolder(sourceId, targetItem.id);
      } else {
        reorderItems(sourceId, targetItem.id);
      }
    }
    setDraggedId(null);
    setDropTarget(null);
    markDragEndedCooldown();
  };

  const handleDragEnd = () => {
    setDraggedId(null);
    setDropTarget(null);
    markDragEndedCooldown();
  };

  // Size mappings for rounded squircle tiles
  const squircleSizeMap = {
    small: 'w-14 h-14',
    medium: 'w-16 h-16 sm:w-20 sm:h-20',
    large: 'w-20 h-20 sm:w-24 sm:h-24',
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4">
      <div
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
        {visibleItems.map((item) => {
          const isBeingDragged = draggedId === item.id;
          const isFolderTarget =
            dropTarget?.id === item.id && dropTarget.mode === 'folder';
          const isReorderTarget =
            dropTarget?.id === item.id && dropTarget.mode === 'reorder';

          return (
            <div
              key={item.id}
              draggable
              onDragStart={(e) => handleDragStart(e, item.id)}
              onDragOver={(e) => handleDragOver(e, item)}
              onDrop={(e) => handleDrop(e, item)}
              onDragEnd={handleDragEnd}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onItemContextMenu(e, item);
              }}
              data-testid={`speeddial-tile-${item.id}`}
              className={`group relative flex flex-col items-center text-center select-none transition-transform duration-150 ${
                isBeingDragged ? 'opacity-40 scale-95' : 'hover:-translate-y-1'
              }`}
            >
              <div className="relative inline-flex items-center justify-center">
                {item.type === 'bookmark' ? (
                  <button
                    type="button"
                    onClick={() => handleOpenBookmark(item.url)}
                    onAuxClick={(e) => {
                      if (e.button === 1) {
                        e.preventDefault();
                        openExternalUrl(item.url, true);
                      }
                    }}
                    aria-label={item.title}
                    style={
                      isFolderTarget
                        ? { boxShadow: '0 0 0 4px var(--accent)' }
                        : undefined
                    }
                    className={`flex items-center justify-center cursor-pointer focus:outline-none macos-squircle ${
                      isFolderTarget
                        ? 'p-1 bg-[var(--accent-soft)] scale-105'
                        : isReorderTarget
                          ? 'ring-2 ring-[var(--border-strong)]'
                          : ''
                    }`}
                  >
                    <SiteIcon
                      title={item.title}
                      url={item.url}
                      customIcon={item.customIcon}
                      brandColor={item.brandColor}
                      sizeClass={squircleSizeMap[tileSize]}
                      iconScaleClass="text-xl"
                    />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleOpenFolderSafe(item)}
                    aria-label={item.title}
                    style={
                      isFolderTarget
                        ? { boxShadow: '0 0 0 4px var(--accent)' }
                        : undefined
                    }
                    className={`flex items-center justify-center cursor-pointer focus:outline-none macos-squircle ${
                      isFolderTarget
                        ? 'p-1 bg-[var(--accent-soft)] scale-105'
                        : isReorderTarget
                          ? 'ring-2 ring-[var(--border-strong)]'
                          : ''
                    }`}
                  >
                    {/* Mini 2x2 Folder Grid using theme tokens */}
                      <div
                        style={{
                          backgroundColor: 'var(--surface-card)',
                          backdropFilter: 'blur(12px)',
                          WebkitBackdropFilter: 'blur(12px)',
                          border: '1px solid var(--border-subtle)',
                          filter: 'drop-shadow(0 6px 14px rgba(0, 0, 0, 0.28))',
                        }}
                        className={`${squircleSizeMap[tileSize]} macos-squircle overflow-hidden p-2 grid grid-cols-2 grid-rows-2 gap-1.5 items-center justify-items-center`}
                      >
                        {item.children.slice(0, 4).map((child) => (
                          <SiteIcon
                            key={child.id}
                            title={child.title}
                            url={child.url}
                            customIcon={child.customIcon}
                            brandColor={child.brandColor}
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

                  {/* Corner hover quick actions anchored tightly to icon corner (never overlaps title below) */}
                  <div className="opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto absolute -top-2 -right-2 flex items-center gap-1 transition-opacity duration-150 z-10">
                    {item.type === 'bookmark' && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditBookmark(item);
                        }}
                        aria-label={`${t.speedDial.edit} ${item.title}`}
                        className="w-6 h-6 rounded-full macos-modal-surface flex items-center justify-center hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] shadow-md cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteSpeedDialItem(item.id);
                      }}
                      aria-label={`${t.speedDial.delete} ${item.title}`}
                      className="w-6 h-6 rounded-full macos-modal-surface flex items-center justify-center hover:bg-rose-600 hover:text-white shadow-md cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() =>
                    item.type === 'bookmark'
                      ? handleOpenBookmark(item.url)
                      : handleOpenFolderSafe(item)
                  }
                  onAuxClick={(e) => {
                    if (e.button === 1 && item.type === 'bookmark') {
                      e.preventDefault();
                      openExternalUrl(item.url, true);
                    }
                  }}
                  className="mt-2.5 text-xs font-medium tracking-tight macos-label-shadow truncate max-w-[110px] px-1 cursor-pointer focus:outline-none"
                >
                  {item.title}
                </button>
              </div>
          );
        })}

        {/* Dedicated "+" Tile to Add New Bookmark */}
        <div className="flex flex-col items-center text-center">
          <button
            type="button"
            onClick={onAddClick}
            aria-label={t.speedDial.addBookmarkTitle}
            className="group flex flex-col items-center gap-2.5 cursor-pointer focus:outline-none hover:-translate-y-1 transition-transform duration-150"
          >
            <div
              style={{ borderColor: 'var(--desktop-text-muted)' }}
              className={`${squircleSizeMap[tileSize]} macos-squircle border-2 border-dashed macos-desktop-control flex items-center justify-center shadow-md transition-colors`}
            >
              <Plus className="w-6 h-6 opacity-80 group-hover:opacity-100" />
            </div>
            <span className="text-xs font-medium tracking-tight macos-label-shadow">
              {t.speedDial.addTile}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

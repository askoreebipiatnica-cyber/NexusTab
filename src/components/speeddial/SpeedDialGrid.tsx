import React, { useState } from 'react';
import { Plus, Pencil, Trash2, Folder } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { BookmarkTile, FolderTile, SpeedDialItem } from '../../state/types';
import { extractDomain, openSafeHttpUrl } from '../../state/domain';
import { formatText } from '../../i18n';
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

  const { tileStyle, tileSize, columns, gridGap, openInNewTab } = state.settings;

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

  const handleOpenBookmark = (url: string) => {
    openSafeHttpUrl(url, openInNewTab);
  };

  const handleDragStart = (e: React.DragEvent, id: string) => {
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
  };

  const handleDragEnd = () => {
    setDraggedId(null);
    setDropTarget(null);
  };

  // Size mappings for Squircle and Cards
  const squircleSizeMap = {
    small: 'w-14 h-14',
    medium: 'w-16 h-16 sm:w-20 sm:h-20',
    large: 'w-20 h-20 sm:w-24 sm:h-24',
  };

  const cardHeightMap = {
    small: 'h-24',
    medium: 'h-28',
    large: 'h-32',
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4">
      <div
        className="grid items-start justify-items-center"
        style={{
          gridTemplateColumns: `repeat(auto-fill, minmax(${
            tileStyle === 'cards'
              ? tileSize === 'small'
                ? '160px'
                : tileSize === 'large'
                  ? '220px'
                  : '190px'
              : tileSize === 'small'
                ? '95px'
                : tileSize === 'large'
                  ? '135px'
                  : '115px'
          }, 1fr))`,
          gap: `${gridGap}px`,
          maxWidth: `${columns * (tileStyle === 'cards' ? 215 : 145)}px`,
          margin: '0 auto',
        }}
      >
        {visibleItems.map((item) => {
          const isBeingDragged = draggedId === item.id;
          const isFolderTarget =
            dropTarget?.id === item.id && dropTarget.mode === 'folder';
          const isReorderTarget =
            dropTarget?.id === item.id && dropTarget.mode === 'reorder';

          if (tileStyle === 'squircle') {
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
                className={`group relative flex flex-col items-center text-center select-none transition-transform duration-150 ${
                  isBeingDragged ? 'opacity-40 scale-95' : 'hover:-translate-y-1'
                }`}
              >
                {item.type === 'bookmark' ? (
                  <button
                    type="button"
                    onClick={() => handleOpenBookmark(item.url)}
                    style={
                      isFolderTarget
                        ? { boxShadow: '0 0 0 4px var(--accent)' }
                        : undefined
                    }
                    className={`flex flex-col items-center gap-2.5 cursor-pointer focus:outline-none ${
                      isFolderTarget
                        ? 'rounded-3xl p-1.5 bg-[var(--accent-soft)] scale-105'
                        : isReorderTarget
                          ? 'ring-2 ring-[var(--border-strong)] rounded-3xl'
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
                    <span className="text-xs font-medium tracking-tight macos-label-shadow truncate max-w-[110px] px-1">
                      {item.title}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenFolder(item)}
                    style={
                      isFolderTarget
                        ? { boxShadow: '0 0 0 4px var(--accent)' }
                        : undefined
                    }
                    className={`flex flex-col items-center gap-2.5 cursor-pointer focus:outline-none ${
                      isFolderTarget
                        ? 'rounded-3xl p-1.5 scale-105'
                        : isReorderTarget
                          ? 'ring-2 ring-[var(--border-strong)] rounded-3xl'
                          : ''
                    }`}
                  >
                    {/* macOS Launchpad Mini 2x2 Folder Grid */}
                    <div
                      className={`${squircleSizeMap[tileSize]} macos-squircle macos-tile-surface p-2 grid grid-cols-2 grid-rows-2 gap-1.5 items-center justify-items-center shadow-lg`}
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
                    <span className="text-xs font-medium tracking-tight macos-label-shadow truncate max-w-[110px] px-1">
                      {item.title}
                    </span>
                  </button>
                )}

                {/* Subtle hover quick actions (Edit / Delete) */}
                <div className="opacity-0 group-hover:opacity-100 absolute -top-2 -right-2 flex items-center gap-1 transition-opacity z-10">
                  {item.type === 'bookmark' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditBookmark(item);
                      }}
                      aria-label={`${t.speedDial.edit} ${item.title}`}
                      className="p-1.5 rounded-full macos-modal-surface hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] shadow-md cursor-pointer"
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
                    className="p-1.5 rounded-full macos-modal-surface hover:bg-rose-600 hover:text-white shadow-md cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          }

          // SPEED DIAL CARDS STYLE (Opera / Speed Dial 2 style rectangular cards)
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
              style={
                isFolderTarget
                  ? { boxShadow: '0 0 0 4px var(--accent)' }
                  : undefined
              }
              className={`group relative w-full ${cardHeightMap[tileSize]} macos-tile-surface rounded-2xl overflow-hidden transition-all duration-150 ${
                isBeingDragged ? 'opacity-40 scale-95' : 'hover:-translate-y-1 hover:shadow-2xl'
              } ${
                isFolderTarget
                  ? 'scale-105'
                  : isReorderTarget
                    ? 'ring-2 ring-[var(--border-strong)]'
                    : ''
              }`}
            >
              {item.type === 'bookmark' ? (
                <button
                  type="button"
                  onClick={() => handleOpenBookmark(item.url)}
                  className="w-full h-full flex flex-col justify-between p-3.5 text-left cursor-pointer focus:outline-none"
                >
                  <div className="flex items-center justify-between w-full">
                    <SiteIcon
                      title={item.title}
                      url={item.url}
                      customIcon={item.customIcon}
                      brandColor={item.brandColor}
                      sizeClass="w-10 h-10"
                      iconScaleClass="text-sm"
                    />
                  </div>
                  <div className="w-full min-w-0 mt-2">
                    <div className="text-xs font-semibold truncate macos-text-primary">
                      {item.title}
                    </div>
                    <div className="text-[11px] macos-text-muted truncate">
                      {extractDomain(item.url)}
                    </div>
                  </div>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenFolder(item)}
                  className="w-full h-full flex flex-col justify-between p-3.5 text-left cursor-pointer focus:outline-none"
                >
                  <div className="flex items-center gap-1.5">
                    {item.children.slice(0, 3).map((child) => (
                      <SiteIcon
                        key={child.id}
                        title={child.title}
                        url={child.url}
                        customIcon={child.customIcon}
                        brandColor={child.brandColor}
                        sizeClass="w-7 h-7"
                        iconScaleClass="text-[10px]"
                      />
                    ))}
                  </div>
                  <div className="w-full min-w-0 mt-2">
                    <div className="text-xs font-semibold truncate macos-text-primary">
                      {item.title}
                    </div>
                    <div className="text-[11px] macos-text-muted truncate">
                      {formatText(t.speedDial.folderItemsCount, {
                        count: item.children.length,
                      })}
                    </div>
                  </div>
                </button>
              )}

              {/* Hover actions */}
              <div className="opacity-0 group-hover:opacity-100 absolute top-2 right-2 flex items-center gap-1 transition-opacity z-10">
                {item.type === 'bookmark' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditBookmark(item);
                    }}
                    aria-label={`${t.speedDial.edit} ${item.title}`}
                    className="p-1.5 rounded-lg macos-modal-surface hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] cursor-pointer"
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
                  className="p-1.5 rounded-lg macos-modal-surface hover:bg-rose-600 hover:text-white cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          );
        })}

        {/* Dedicated "+" Tile to Add New Bookmark */}
        {tileStyle === 'squircle' ? (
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
        ) : (
          <button
            type="button"
            onClick={onAddClick}
            aria-label={t.speedDial.addBookmarkTitle}
            style={{ borderColor: 'var(--desktop-text-muted)' }}
            className={`w-full ${cardHeightMap[tileSize]} rounded-2xl border-2 border-dashed macos-desktop-control flex flex-col items-center justify-center gap-1.5 transition-all duration-150 hover:-translate-y-1 cursor-pointer`}
          >
            <Plus className="w-6 h-6 opacity-85" />
            <span className="text-xs font-semibold">{t.speedDial.addTile}</span>
          </button>
        )}
      </div>
    </div>
  );
};

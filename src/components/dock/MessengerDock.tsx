import React, { useEffect, useRef, useState } from 'react';
import { Pencil, ExternalLink, RotateCcw, EyeOff, Plus } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { MessengerDockItem } from '../../state/types';
import {
  computeDockWaveTransform,
  MessengerTileIcon,
} from './MessengerIcons';
import { useStaticObstacleZone } from '../layout/DesktopDraggable';
import { sanitizeHttpUrl } from '../../state/domain';
import { openExternalUrl } from '../../utils/navigation';

export interface MessengerDockProps {
  onEditMessenger: (itemId: string) => void;
  onAddMessenger: () => void;
}

interface DockContextMenuState {
  item: MessengerDockItem;
  x: number;
  y: number;
}

export const MessengerDock: React.FC<MessengerDockProps> = ({
  onEditMessenger,
  onAddMessenger,
}) => {
  const {
    state,
    updateMessengerItem,
    resetMessengerItemToDefault,
  } = useApp();

  const { settings, messengerDock } = state;
  const isRu = settings.language === 'ru';

  const dockRef = useRef<HTMLElement | null>(null);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [pressedIndex, setPressedIndex] = useState<number | null>(null);
  const [isEditButtonHovered, setIsEditButtonHovered] = useState<boolean>(false);
  const [dockMenu, setDockMenu] = useState<DockContextMenuState | null>(null);

  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(
    () => {
      if (
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function'
      ) {
        return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      }
      return false;
    }
  );

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) =>
      setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    if (!dockMenu) return;
    const closeMenu = () => setDockMenu(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDockMenu(null);
    };
    window.addEventListener('click', closeMenu);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('click', closeMenu);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [dockMenu]);

  const enabledItems = messengerDock.items.filter((i) => i.enabled);
  const isDockVisible = messengerDock.showDock && enabledItems.length > 0;

  // Register bottom Messenger Dock as a protected static obstacle zone (GAP = 14px)
  // When hidden, it is immediately removed from layoutCollision.ts
  useStaticObstacleZone('static-messenger-dock', dockRef, isDockVisible);

  if (!isDockVisible) {
    return null;
  }

  const animationsAllowed =
    settings.animationsEnabled && !prefersReducedMotion;

  const handleIconContextMenu = (
    e: React.MouseEvent,
    item: MessengerDockItem
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setDockMenu({
      item,
      x: e.clientX,
      y: e.clientY,
    });
  };

  return (
    <>
      <nav
        ref={dockRef}
        aria-label={
          isRu ? 'Панель быстрого доступа к мессенджерам' : 'Web Messengers Dock'
        }
        data-testid="macos-messenger-dock"
        data-dock-size={messengerDock.dockSize}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        style={{
          bottom: '16px',
          left: '50%',
          transform: 'translateX(-50%)',
          backgroundColor: 'var(--surface-card)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
          boxShadow: 'var(--panel-shadow)',
          backdropFilter: 'blur(22px) saturate(180%)',
          WebkitBackdropFilter: 'blur(22px) saturate(180%)',
        }}
        className="group/dock fixed z-30 flex items-center gap-2.5 px-3.5 py-2.5 rounded-[24px] border select-none"
      >
        {enabledItems.map((item, idx) => {
          const safeUrl = sanitizeHttpUrl(item.url);
          if (!safeUrl) return null;

          const wave = computeDockWaveTransform({
            index: idx,
            hoveredIndex,
            pressedIndex,
            animationsAllowed,
          });

          const isHovered = hoveredIndex === idx;

          return (
            <div
              key={item.id}
              className="relative flex flex-col items-center"
              onMouseEnter={() => setHoveredIndex(idx)}
              onMouseLeave={() => {
                setHoveredIndex((prev) => (prev === idx ? null : prev));
                setPressedIndex((prev) => (prev === idx ? null : prev));
              }}
            >
              {/* Custom macOS Tooltip (NO native HTML title attribute) */}
              <div
                role="tooltip"
                aria-hidden={!isHovered}
                data-testid={`dock-tooltip-${item.id}`}
                style={{
                  backgroundColor: 'var(--surface-modal)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                  backdropFilter: 'blur(16px) saturate(180%)',
                  WebkitBackdropFilter: 'blur(16px) saturate(180%)',
                  opacity: isHovered ? 1 : 0,
                  transform: isHovered
                    ? 'translate(-50%, 0px) scale(1)'
                    : 'translate(-50%, 4px) scale(0.95)',
                  transition: animationsAllowed
                    ? 'opacity 140ms ease, transform 140ms cubic-bezier(0.16, 1, 0.3, 1)'
                    : 'none',
                }}
                className="pointer-events-none absolute -top-9 left-1/2 z-40 px-2.5 py-1 rounded-lg border text-[11px] font-semibold tracking-tight whitespace-nowrap shadow-lg"
              >
                {item.title}
              </div>

              <a
                href={safeUrl}
                target={settings.openInNewTab ? '_blank' : '_self'}
                rel="noopener noreferrer"
                aria-label={item.title}
                data-testid={`dock-messenger-link-${item.id}`}
                data-scale={String(wave.scale)}
                onContextMenu={(e) => handleIconContextMenu(e, item)}
                onPointerDown={() => setPressedIndex(idx)}
                onPointerUp={() => setPressedIndex(null)}
                onPointerCancel={() => setPressedIndex(null)}
                onClick={(e) => {
                  e.preventDefault();
                  openExternalUrl(safeUrl, settings.openInNewTab, {
                    switchToExistingTab: settings.switchToExistingTabForMessengers,
                  });
                }}
                style={{
                  transform: wave.cssTransform,
                  transition: animationsAllowed
                    ? 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)'
                    : 'none',
                }}
                className="relative flex items-center justify-center rounded-2xl focus-visible:outline-2 focus-visible:outline-[var(--accent)] cursor-pointer"
              >
                <MessengerTileIcon
                  item={item}
                  size={messengerDock.dockSize}
                  offlineMode={settings.strictOfflineMode}
                  testId={`dock-messenger-icon-${item.id}`}
                />
              </a>
            </div>
          );
        })}

        {/* Subtle macOS Dock Divider + Hover-Revealed Customize Pencil Button */}
        <div
          aria-hidden="true"
          style={{ backgroundColor: 'var(--border-subtle)' }}
          className="w-px h-7 mx-0.5 shrink-0 opacity-65 group-hover/dock:opacity-100 transition-opacity duration-150"
        />

        <div
          className="relative flex flex-col items-center"
          onMouseEnter={() => setIsEditButtonHovered(true)}
          onMouseLeave={() => setIsEditButtonHovered(false)}
        >
          <div
            role="tooltip"
            aria-hidden={!isEditButtonHovered}
            style={{
              backgroundColor: 'var(--surface-modal)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
              backdropFilter: 'blur(16px) saturate(180%)',
              WebkitBackdropFilter: 'blur(16px) saturate(180%)',
              opacity: isEditButtonHovered ? 1 : 0,
              transform: isEditButtonHovered
                ? 'translate(-50%, 0px) scale(1)'
                : 'translate(-50%, 4px) scale(0.95)',
              transition: animationsAllowed
                ? 'opacity 140ms ease, transform 140ms cubic-bezier(0.16, 1, 0.3, 1)'
                : 'none',
            }}
            className="pointer-events-none absolute -top-9 left-1/2 z-40 px-2.5 py-1 rounded-lg border text-[11px] font-semibold tracking-tight whitespace-nowrap shadow-lg"
          >
            {isRu ? 'Настроить мессенджеры' : 'Customize Messengers'}
          </div>

          <button
            type="button"
            onClick={() =>
              onEditMessenger(enabledItems[0]?.id || 'msg-whatsapp')
            }
            aria-label={isRu ? 'Настроить панель мессенджеров' : 'Customize Messenger Dock'}
            data-testid="dock-customize-button"
            style={{
              backgroundColor: 'var(--surface-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
            className="w-8 h-8 rounded-xl border flex items-center justify-center opacity-55 group-hover/dock:opacity-100 focus-visible:opacity-100 hover:scale-105 active:scale-95 transition-all duration-150 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        </div>
      </nav>

      {/* Right-Click Context Menu for Dock Messenger Icon */}
      {dockMenu && (
        <div
          role="menu"
          data-testid="dock-context-menu"
          onClick={(e) => e.stopPropagation()}
          style={{
            left: Math.min(
              typeof window !== 'undefined' ? window.innerWidth - 230 : 1000,
              Math.max(16, dockMenu.x - 100)
            ),
            top: Math.max(16, dockMenu.y - 195),
            backgroundColor: 'var(--surface-modal)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
            boxShadow: 'var(--panel-shadow)',
            backdropFilter: 'blur(24px) saturate(190%)',
            WebkitBackdropFilter: 'blur(24px) saturate(190%)',
          }}
          className="fixed z-50 w-56 rounded-2xl border p-1.5 text-xs shadow-2xl"
        >
          <div className="px-2.5 py-1.5 border-b macos-border-subtle font-semibold macos-text-primary truncate">
            {dockMenu.item.title}
          </div>

          <button
            type="button"
            role="menuitem"
            data-testid="dock-menu-customize-icon"
            onClick={() => {
              const targetId = dockMenu.item.id;
              setDockMenu(null);
              onEditMessenger(targetId);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl macos-row-hover text-left font-medium cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5 macos-accent-text shrink-0" />
            <span>{isRu ? 'Настроить иконку и цвет...' : 'Customize Icon & Color...'}</span>
          </button>

          <a
            href={sanitizeHttpUrl(dockMenu.item.url) || '#'}
            target="_blank"
            rel="noopener noreferrer"
            role="menuitem"
            onClick={(e) => {
              e.preventDefault();
              openExternalUrl(dockMenu.item.url, true);
              setDockMenu(null);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl macos-row-hover text-left font-medium cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5 macos-text-secondary shrink-0" />
            <span>{isRu ? 'Открыть в новой вкладке' : 'Open in New Tab'}</span>
          </a>

          <button
            type="button"
            role="menuitem"
            data-testid="dock-menu-reset-default"
            onClick={() => {
              resetMessengerItemToDefault(dockMenu.item.id);
              setDockMenu(null);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl macos-row-hover text-left font-medium cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 macos-text-secondary shrink-0" />
            <span>{isRu ? 'Сбросить по умолчанию' : 'Reset to Default'}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setDockMenu(null);
              onAddMessenger();
            }}
            className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl macos-row-hover text-left font-medium cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 macos-text-secondary shrink-0" />
            <span>{isRu ? 'Добавить мессенджер...' : 'Add Messenger...'}</span>
          </button>

          {enabledItems.length > 1 && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                updateMessengerItem(dockMenu.item.id, { enabled: false });
                setDockMenu(null);
              }}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-rose-500/15 text-rose-600 dark:text-rose-400 text-left font-medium cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5 shrink-0" />
              <span>{isRu ? 'Скрыть из панели' : 'Hide from Dock'}</span>
            </button>
          )}
        </div>
      )}
    </>
  );
};

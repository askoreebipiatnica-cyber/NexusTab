import React from 'react';
import {
  MessengerBuiltInIconId,
  MessengerDockItem,
  MessengerDockSize,
  MessengerSymbolColorMode,
} from '../../state/types';
import { SiteFavicon } from '../speeddial/SiteFavicon';
import { isSafeRasterDataUrl } from '../../platform/imageUtils';

export const BUILT_IN_MESSENGER_ICON_IDS: ReadonlyArray<MessengerBuiltInIconId> = [
  'whatsapp',
  'wechat',
  'telegram',
  'max',
  'chat',
  'phone',
  'mail',
  'community',
  'globe',
];

export const MESSENGER_BG_COLOR_PRESETS: ReadonlyArray<{
  id: string;
  color: string;
  labelRu: string;
  labelEn: string;
}> = [
  { id: 'whatsapp', color: '#25D366', labelRu: 'WhatsApp Зелёный', labelEn: 'WhatsApp Green' },
  { id: 'wechat', color: '#07C160', labelRu: 'WeChat Изумрудный', labelEn: 'WeChat Emerald' },
  { id: 'telegram', color: '#2AABEE', labelRu: 'Telegram Голубой', labelEn: 'Telegram Sky' },
  { id: 'max', color: '#5B5BFF', labelRu: 'MAX Индиго', labelEn: 'MAX Indigo' },
  { id: 'blue', color: '#007AFF', labelRu: 'Синий', labelEn: 'Blue' },
  { id: 'purple', color: '#AF52DE', labelRu: 'Фиолетовый', labelEn: 'Purple' },
  { id: 'pink', color: '#FF2D55', labelRu: 'Розовый', labelEn: 'Pink' },
  { id: 'orange', color: '#FF9500', labelRu: 'Оранжевый', labelEn: 'Orange' },
  { id: 'slate', color: '#1E293B', labelRu: 'Тёмный графит', labelEn: 'Dark Slate' },
];

export function resolveMessengerSymbolCssColor(
  mode: MessengerSymbolColorMode,
  customHex: string
): string {
  switch (mode) {
    case 'white':
      return '#FFFFFF';
    case 'dark':
      return '#0F172A';
    case 'accent':
      return 'var(--accent)';
    case 'custom':
      return customHex || '#FFFFFF';
  }
}

/**
 * Pure calculation for macOS Dock magnification wave & press feedback.
 * - Hovered icon: `scale(1.28) translateY(-8px)`
 * - Immediate neighbor (`|i - hovered| === 1`): `scale(1.12) translateY(-3px)`
 * - Active click press: `scale(0.95)`
 * - Respects `animationsAllowed` (false when `animationsEnabled === false` or `prefers-reduced-motion: reduce`).
 */
export function computeDockWaveTransform(params: {
  index: number;
  hoveredIndex: number | null;
  pressedIndex: number | null;
  animationsAllowed: boolean;
}): {
  scale: number;
  translateY: number;
  cssTransform: string;
} {
  const { index, hoveredIndex, pressedIndex, animationsAllowed } = params;

  if (pressedIndex === index) {
    return {
      scale: 0.95,
      translateY: 0,
      cssTransform: 'translateY(0px) scale(0.95)',
    };
  }

  if (!animationsAllowed || hoveredIndex === null) {
    return {
      scale: 1,
      translateY: 0,
      cssTransform: 'translateY(0px) scale(1)',
    };
  }

  const dist = Math.abs(index - hoveredIndex);
  if (dist === 0) {
    return {
      scale: 1.28,
      translateY: -8,
      cssTransform: 'translateY(-8px) scale(1.28)',
    };
  }
  if (dist === 1) {
    return {
      scale: 1.12,
      translateY: -3,
      cssTransform: 'translateY(-3px) scale(1.12)',
    };
  }

  return {
    scale: 1,
    translateY: 0,
    cssTransform: 'translateY(0px) scale(1)',
  };
}

export const MessengerVectorSvg: React.FC<{
  iconId: MessengerBuiltInIconId;
  className?: string;
}> = ({ iconId, className = 'w-6 h-6' }) => {
  switch (iconId) {
    case 'whatsapp':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <path
            d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2ZM12.05 3.67C14.25 3.67 16.31 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15C10.56 20.15 9.11 19.76 7.85 19L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 14.98 3.8 13.47 3.8 11.91C3.81 7.37 7.5 3.67 12.05 3.67ZM8.53 7.33C8.37 7.33 8.1 7.39 7.87 7.64C7.65 7.89 7 8.49 7 9.71C7 10.93 7.89 12.11 8.01 12.27C8.14 12.44 9.76 14.94 12.25 16.01C14.34 16.92 14.77 16.74 15.23 16.69C15.69 16.65 16.71 16.08 16.92 15.49C17.13 14.9 17.13 14.4 17.07 14.29C17.01 14.19 16.84 14.13 16.59 14C16.34 13.88 15.12 13.28 14.9 13.19C14.67 13.11 14.5 13.07 14.34 13.32C14.17 13.57 13.69 14.13 13.55 14.29C13.4 14.46 13.26 14.48 13.01 14.36C12.76 14.23 11.96 13.97 11 13.12C10.26 12.46 9.76 11.64 9.61 11.39C9.47 11.14 9.6 11.01 9.72 10.89C9.83 10.78 9.97 10.6 10.1 10.45C10.22 10.31 10.26 10.2 10.35 10.04C10.43 9.87 10.39 9.73 10.33 9.6C10.26 9.48 9.78 8.26 9.56 7.76C9.36 7.28 9.15 7.34 9 7.33C8.86 7.33 8.7 7.33 8.53 7.33Z"
            fill="currentColor"
          />
        </svg>
      );

    case 'wechat':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          {/* Back larger chat bubble */}
          <path
            d="M9.5 4C5.36 4 2 6.84 2 10.35C2 12.31 3.06 14.05 4.73 15.22L4.04 17.55L6.52 16.29C7.46 16.56 8.46 16.7 9.5 16.7C9.86 16.7 10.21 16.68 10.56 16.64C10.25 15.86 10.08 15.01 10.08 14.12C10.08 10.35 13.59 7.3 17.92 7.3C17.6 5.42 13.96 4 9.5 4ZM6.85 8.85C6.3 8.85 5.85 8.4 5.85 7.85C5.85 7.3 6.3 6.85 6.85 6.85C7.4 6.85 7.85 7.3 7.85 7.85C7.85 8.4 7.4 8.85 6.85 8.85ZM12.15 8.85C11.6 8.85 11.15 8.4 11.15 7.85C11.15 7.3 11.6 6.85 12.15 6.85C12.7 6.85 13.15 7.3 13.15 7.85C13.15 8.4 12.7 8.85 12.15 8.85Z"
            fill="currentColor"
          />
          {/* Front smaller chat bubble */}
          <path
            d="M16.6 8.75C13.18 8.75 10.4 11.09 10.4 13.98C10.4 16.87 13.18 19.21 16.6 19.21C17.43 19.21 18.23 19.07 18.96 18.82L21.02 19.95L20.43 17.98C21.88 17.01 22.8 15.58 22.8 13.98C22.8 11.09 20.02 8.75 16.6 8.75ZM14.5 13.1C14.06 13.1 13.7 12.74 13.7 12.3C13.7 11.86 14.06 11.5 14.5 11.5C14.94 11.5 15.3 11.86 15.3 12.3C15.3 12.74 14.94 13.1 14.5 13.1ZM18.7 13.1C18.26 13.1 17.9 12.74 17.9 12.3C17.9 11.86 18.26 11.5 18.7 11.5C19.14 11.5 19.5 11.86 19.5 12.3C19.5 12.74 19.14 13.1 18.7 13.1Z"
            fill="currentColor"
          />
        </svg>
      );

    case 'telegram':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <path
            d="M20.665 3.717L2.935 10.554C1.725 11.04 1.732 11.715 2.713 12.016L7.265 13.436L17.797 6.791C18.295 6.488 18.75 6.651 18.376 6.983L9.843 14.684H9.841L9.843 14.685L9.529 19.377C9.989 19.377 10.192 19.166 10.45 18.917L12.661 16.767L17.26 20.164C18.108 20.631 18.717 20.391 18.928 19.379L21.947 5.151C22.256 3.912 21.474 3.351 20.665 3.717Z"
            fill="currentColor"
          />
        </svg>
      );

    case 'max':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <path
            d="M12 2.5C6.48 2.5 2 6.53 2 11.5C2 13.78 2.94 15.86 4.5 17.44L3.4 21.3L7.55 20.02C8.93 20.33 10.43 20.5 12 20.5C17.52 20.5 22 16.47 22 11.5C22 6.53 17.52 2.5 12 2.5ZM16.95 15.25H14.95V10.45L12.72 14.15H11.28L9.05 10.45V15.25H7.05V7.75H9.22L12 12.35L14.78 7.75H16.95V15.25Z"
            fill="currentColor"
          />
        </svg>
      );

    case 'chat':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <path
            d="M12 3C6.48 3 2 6.92 2 11.75C2 13.94 2.93 15.95 4.47 17.49L3.35 21L7.32 19.72C8.74 20.22 10.33 20.5 12 20.5C17.52 20.5 22 16.58 22 11.75C22 6.92 17.52 3 12 3ZM8 13C7.17 13 6.5 12.33 6.5 11.5C6.5 10.67 7.17 10 8 10C8.83 10 9.5 10.67 9.5 11.5C9.5 12.33 8.83 13 8 13ZM12 13C11.17 13 10.5 12.33 10.5 11.5C10.5 10.67 11.17 10 12 10C12.83 10 13.5 10.67 13.5 11.5C13.5 12.33 12.83 13 12 13ZM16 13C15.17 13 14.5 12.33 14.5 11.5C14.5 10.67 15.17 10 16 10C16.83 10 17.5 10.67 17.5 11.5C17.5 12.33 16.83 13 16 13Z"
            fill="currentColor"
          />
        </svg>
      );

    case 'phone':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <path
            d="M6.62 10.79C8.06 13.62 10.38 15.93 13.21 17.38L15.41 15.18C15.68 14.91 16.08 14.82 16.43 14.94C17.55 15.31 18.76 15.51 20 15.51C20.55 15.51 21 15.96 21 16.51V20C21 20.55 20.55 21 20 21C10.61 21 3 13.39 3 4C3 3.45 3.45 3 4 3H7.5C8.05 3 8.5 3.45 8.5 4C8.5 5.25 8.7 6.45 9.07 7.57C9.18 7.92 9.1 8.31 8.82 8.59L6.62 10.79Z"
            fill="currentColor"
          />
        </svg>
      );

    case 'mail':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <path
            d="M20 4H4C2.9 4 2.01 4.9 2.01 6L2 18C2 19.1 2.9 20 4 20H20C21.1 20 22 19.1 22 18V6C22 4.9 21.1 4 20 4ZM20 8L12 13L4 8V6L12 11L20 6V8Z"
            fill="currentColor"
          />
        </svg>
      );

    case 'community':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <path
            d="M16 11C17.66 11 18.99 9.66 18.99 8C18.99 6.34 17.66 5 16 5C14.34 5 13 6.34 13 8C13 9.66 14.34 11 16 11ZM8 11C9.66 11 10.99 9.66 10.99 8C10.99 6.34 9.66 5 8 5C6.34 5 5 6.34 5 8C5 9.66 6.34 11 8 11ZM8 13C5.67 13 1 14.17 1 16.5V19H15V16.5C15 14.17 10.33 13 8 13ZM16 13C15.71 13 15.38 13.02 15.03 13.05C16.19 13.89 17 15.02 17 16.5V19H23V16.5C23 14.17 18.33 13 16 13Z"
            fill="currentColor"
          />
        </svg>
      );

    case 'globe':
    default:
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={className}
          aria-hidden="true"
        >
          <path
            d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM11 19.93C7.05 19.44 4 16.08 4 12C4 11.38 4.08 10.79 4.21 10.21L9 15V16C9 17.1 9.9 18 11 18V19.93ZM17.9 17.39C17.64 16.58 16.9 16 16 16H15V13C15 12.45 14.55 12 14 12H8V10H10C10.55 10 11 9.55 11 9V7H13C14.1 7 15 6.1 15 5V4.59C17.93 5.78 20 8.65 20 12C20 14.08 19.2 15.97 17.9 17.39Z"
            fill="currentColor"
          />
        </svg>
      );
  }
};

export function getDockSizeClasses(size: MessengerDockSize | 'preview'): {
  tileClass: string;
  svgClass: string;
  pixelSize: number;
} {
  switch (size) {
    case 'compact':
      return {
        tileClass: 'w-10 h-10 rounded-[11px]',
        svgClass: 'w-5 h-5',
        pixelSize: 40,
      };
    case 'large':
      return {
        tileClass: 'w-14 h-14 rounded-[15px]',
        svgClass: 'w-7 h-7',
        pixelSize: 56,
      };
    case 'preview':
      return {
        tileClass: 'w-16 h-16 rounded-[18px]',
        svgClass: 'w-8 h-8',
        pixelSize: 64,
      };
    case 'normal':
    default:
      return {
        tileClass: 'w-12 h-12 rounded-[13px]',
        svgClass: 'w-6 h-6',
        pixelSize: 48,
      };
  }
}

export const MessengerTileIcon: React.FC<{
  item: MessengerDockItem;
  size?: MessengerDockSize | 'preview';
  offlineMode?: boolean;
  testId?: string;
}> = ({ item, size = 'normal', offlineMode = false, testId }) => {
  const { tileClass, svgClass } = getDockSizeClasses(size);
  const resolvedSymbolColor = resolveMessengerSymbolCssColor(
    item.symbolColorMode,
    item.symbolColor
  );

  const isGlassBg = item.bgMode === 'glass';
  const tileStyle: React.CSSProperties = isGlassBg
    ? {
        backgroundColor: 'var(--surface-input)',
        borderColor: 'var(--border-strong)',
        color: resolvedSymbolColor,
        backdropFilter: 'blur(14px) saturate(180%)',
        WebkitBackdropFilter: 'blur(14px) saturate(180%)',
        boxShadow: 'inset 0 1px 0 0 rgba(255, 255, 255, 0.14), 0 4px 12px -2px rgba(0, 0, 0, 0.22)',
      }
    : {
        background: `linear-gradient(165deg, ${item.bgColor} 0%, ${item.bgColor}dd 100%)`,
        borderColor: 'rgba(255, 255, 255, 0.26)',
        color: resolvedSymbolColor,
        boxShadow: 'inset 0 1px 0 0 rgba(255, 255, 255, 0.28), 0 4px 12px -2px rgba(0, 0, 0, 0.28)',
      };

  if (item.iconMode === 'favicon' && !offlineMode) {
    return (
      <div
        data-testid={testId}
        data-icon-mode="favicon"
        data-bg-mode={item.bgMode}
        className={`${tileClass} relative overflow-hidden flex items-center justify-center border shrink-0 select-none`}
        style={tileStyle}
      >
        <SiteFavicon
          url={item.url}
          title={item.title}
          brandColor={item.bgMode === 'solid' ? item.bgColor : undefined}
          embeddedInTile
          offlineMode={offlineMode}
          sizeClass="w-full h-full"
          iconScaleClass="text-sm"
        />
      </div>
    );
  }

  if (
    item.iconMode === 'custom' &&
    isSafeRasterDataUrl(item.customIconDataUrl)
  ) {
    return (
      <div
        data-testid={testId}
        data-icon-mode="custom"
        data-bg-mode={item.bgMode}
        className={`${tileClass} relative overflow-hidden flex items-center justify-center border shrink-0 select-none`}
        style={tileStyle}
      >
        <img
          src={item.customIconDataUrl}
          alt={item.title}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      data-testid={testId}
      data-icon-mode="svg"
      data-svg-id={item.svgIconId}
      data-bg-mode={item.bgMode}
      data-symbol-mode={item.symbolColorMode}
      className={`${tileClass} relative overflow-hidden flex items-center justify-center border shrink-0 select-none`}
      style={tileStyle}
    >
      <MessengerVectorSvg iconId={item.svgIconId} className={svgClass} />
    </div>
  );
};

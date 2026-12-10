import React, { useId } from 'react';

export interface BrandLogoProps {
  size?: number;
  className?: string;
}

/**
 * Dynamic theme-reactive Nexus Tab vector logo: browser window with two top tabs
 * and a 2x2 rounded bookmark grid. Adapts live to active theme & accent color
 * via CSS custom properties (`--accent`, `--surface-modal`, `--surface-card`, `--border-subtle`).
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 28,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `nexusBg-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      className={`shrink-0 ${className}`.trim()}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="256"
          y1="0"
          x2="256"
          y2="512"
          gradientUnits="userSpaceOnUse"
        >
          <stop
            offset="0%"
            style={{
              stopColor:
                'var(--brand-logo-bg-start, color-mix(in srgb, var(--accent) 26%, #090d16))',
            }}
          />
          <stop
            offset="100%"
            style={{
              stopColor:
                'var(--brand-logo-bg-end, color-mix(in srgb, var(--accent) 52%, #111827))',
            }}
          />
        </linearGradient>
      </defs>
      {/* Фон-суперэллипс в тоне темы и акцента */}
      <rect
        x="4"
        y="4"
        width="504"
        height="504"
        rx="110"
        fill={`url(#${gradId})`}
        style={{
          stroke: 'var(--brand-logo-squircle-border, var(--border-subtle))',
          strokeWidth: 8,
        }}
      />
      {/* Вторая (неактивная) вкладка */}
      <rect
        x="252"
        y="96"
        width="144"
        height="76"
        rx="24"
        style={{
          fill: 'var(--brand-logo-inactive-tab, color-mix(in srgb, var(--accent) 24%, var(--surface-modal)))',
        }}
      />
      {/* Активная левая вкладка */}
      <path
        d="M116 120C116 106.745 126.745 96 140 96H232C245.255 96 256 106.745 256 120V160H116V120Z"
        style={{
          fill: 'var(--brand-logo-window, #f8fafc)',
          stroke: 'var(--brand-logo-window-border, transparent)',
          strokeWidth: 4,
        }}
      />
      {/* Индикатор на активной вкладке в тоне акцента */}
      <circle
        cx="152"
        cy="130"
        r="14"
        style={{
          fill: 'var(--brand-logo-dot, oklch(from var(--accent) clamp(0.54, calc(l + 0.04), 0.72) c calc(h + 12)))',
        }}
      />
      {/* Основное окно вкладки */}
      <rect
        x="92"
        y="160"
        width="328"
        height="256"
        rx="34"
        style={{
          fill: 'var(--brand-logo-window, #f8fafc)',
          stroke: 'var(--brand-logo-window-border, transparent)',
          strokeWidth: 6,
        }}
      />
      {/* Сетка 2x2 из визуальных закладок в палитре активной темы */}
      <rect
        x="152"
        y="187"
        width="92"
        height="92"
        rx="20"
        style={{
          fill: 'var(--brand-logo-tile-1, oklch(from var(--accent) clamp(0.50, l, 0.66) c calc(h - 14)))',
        }}
      />
      <rect
        x="268"
        y="187"
        width="92"
        height="92"
        rx="20"
        style={{
          fill: 'var(--brand-logo-tile-2, oklch(from var(--accent) clamp(0.45, calc(l - 0.06), 0.62) c calc(h + 18)))',
        }}
      />
      <rect
        x="152"
        y="299"
        width="92"
        height="92"
        rx="20"
        style={{
          fill: 'var(--brand-logo-tile-3, oklch(from var(--accent) clamp(0.39, calc(l - 0.14), 0.54) calc(c * 0.92) calc(h - 6)))',
        }}
      />
      <rect
        x="268"
        y="299"
        width="92"
        height="92"
        rx="20"
        style={{
          fill: 'var(--brand-logo-tile-4, oklch(from var(--accent) clamp(0.55, calc(l + 0.04), 0.70) calc(c * 0.88) calc(h + 28)))',
        }}
      />
    </svg>
  );
};

import React, { useId } from 'react';

export interface BrandLogoProps {
  size?: number;
  className?: string;
}

/**
 * Unified Nexus Tab vector logo: browser window with two top tabs
 * (active light tab with cyan dot + dark background tab) and a 2x2 grid
 * of rounded bookmark tiles over a deep navy gradient squircle.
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
          <stop offset="0%" stopColor="#091026" />
          <stop offset="100%" stopColor="#163578" />
        </linearGradient>
      </defs>
      {/* Фон-суперэллипс */}
      <rect width="512" height="512" rx="112" fill={`url(#${gradId})`} />
      {/* Вторая (неактивная) вкладка */}
      <rect x="252" y="96" width="144" height="76" rx="24" fill="#1E2D50" />
      {/* Активная левая вкладка */}
      <path
        d="M116 120C116 106.745 126.745 96 140 96H232C245.255 96 256 106.745 256 120V160H116V120Z"
        fill="#F3F6FA"
      />
      {/* Голубой индикатор на активной вкладке */}
      <circle cx="152" cy="130" r="14" fill="#06D6F7" />
      {/* Основное окно вкладки */}
      <rect x="92" y="160" width="328" height="256" rx="34" fill="#F3F6FA" />
      {/* Сетка 2x2 из визуальных закладок */}
      <rect x="152" y="187" width="92" height="92" rx="20" fill="#08B2D4" />
      <rect x="268" y="187" width="92" height="92" rx="20" fill="#2563EB" />
      <rect x="152" y="299" width="92" height="92" rx="20" fill="#0F8B7D" />
      <rect x="268" y="299" width="92" height="92" rx="20" fill="#5B61E6" />
    </svg>
  );
};

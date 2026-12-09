import React, { useId } from 'react';

interface NexusLogoProps {
  containerRef?: React.RefObject<HTMLDivElement | null>;
  variant?: 'desktop' | 'modal';
}

/**
 * Clean "Nexus Tab" brand emblem & typography block.
 * Features a 28x28 squircle glass icon with a faceted 4-ray isometric nexus node
 * and clean display typography ("Nexus" weight 600 + "Tab" weight 300).
 */
export const NexusLogo: React.FC<NexusLogoProps> = ({
  containerRef,
  variant = 'desktop',
}) => {
  const uid = useId().replace(/:/g, '');

  return (
    <div
      ref={containerRef}
      data-testid="nexus-brand-logo"
      style={{
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", sans-serif',
      }}
      className="inline-flex items-center gap-2.5 select-none shrink-0"
    >
      {/* 28x28 macOS Squircle Glass Emblem with Faceted Isometric Nexus */}
      <svg
        width={28}
        height={28}
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        style={{ filter: 'drop-shadow(0 2px 8px rgba(0, 0, 0, 0.28))' }}
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            id={`${uid}-squircle-bg`}
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor="rgba(15, 23, 42, 0.32)" />
            <stop offset="50%" stopColor="var(--accent-soft)" />
            <stop offset="100%" stopColor="rgba(15, 23, 42, 0.45)" />
          </linearGradient>

          <linearGradient
            id={`${uid}-squircle-rim`}
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor="rgba(255, 255, 255, 0.65)" />
            <stop offset="50%" stopColor="rgba(255, 255, 255, 0.25)" />
            <stop offset="100%" stopColor="var(--accent)" />
          </linearGradient>

          <linearGradient
            id={`${uid}-nexus-star`}
            x1="15%"
            y1="10%"
            x2="85%"
            y2="90%"
          >
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="48%" stopColor="#E0F2FE" />
            <stop offset="100%" stopColor="var(--accent)" />
          </linearGradient>

          <linearGradient
            id={`${uid}-nexus-facet`}
            x1="0%"
            y1="0%"
            x2="100%"
            y2="100%"
          >
            <stop offset="0%" stopColor="var(--accent)" />
            <stop offset="100%" stopColor="var(--accent-hover)" />
          </linearGradient>
        </defs>

        {/* Translucent macOS Squircle Base */}
        <rect
          x="1"
          y="1"
          width="26"
          height="26"
          rx="7.5"
          fill={`url(#${uid}-squircle-bg)`}
          stroke={`url(#${uid}-squircle-rim)`}
          strokeWidth="1"
        />

        {/* Subtle Inner Top Specular Highlight */}
        <path
          d="M 6.5 2.2 H 21.5"
          stroke="rgba(255, 255, 255, 0.52)"
          strokeWidth="0.9"
          strokeLinecap="round"
        />

        {/* Interconnected Nexus Orbit Ring */}
        <circle
          cx="14"
          cy="14"
          r="6.8"
          stroke="rgba(255, 255, 255, 0.36)"
          strokeWidth="1"
        />

        {/* Diagonal Connection Axis Lines */}
        <line
          x1="8.8"
          y1="8.8"
          x2="19.2"
          y2="19.2"
          stroke="rgba(255, 255, 255, 0.45)"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
        <line
          x1="19.2"
          y1="8.8"
          x2="8.8"
          y2="19.2"
          stroke="rgba(255, 255, 255, 0.45)"
          strokeWidth="1.1"
          strokeLinecap="round"
        />

        {/* Faceted 4-Ray Isometric Nexus Star */}
        <path
          d="M 14 4.4 L 16.4 11.6 L 23.6 14 L 16.4 16.4 L 14 23.6 L 11.6 16.4 L 4.4 14 L 11.6 11.6 Z"
          fill={`url(#${uid}-nexus-star)`}
        />

        {/* Inner Faceted Core Diamond */}
        <path
          d="M 14 10.2 L 17.8 14 L 14 17.8 L 10.2 14 Z"
          fill={`url(#${uid}-nexus-facet)`}
        />
        <circle cx="14" cy="14" r="1.4" fill="#FFFFFF" />
      </svg>

      {/* Brand Wordmark: Nexus (600) + Tab (300) */}
      <div className="flex items-baseline gap-1 text-[15px] leading-none tracking-[-0.015em]">
        <span
          className={`font-semibold ${
            variant === 'modal' ? 'macos-text-primary' : 'macos-desktop-text'
          }`}
        >
          Nexus
        </span>
        <span
          className={`font-light ${
            variant === 'modal' ? 'macos-text-muted' : 'macos-desktop-text-muted'
          }`}
        >
          Tab
        </span>
      </div>
    </div>
  );
};

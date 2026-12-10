import React from 'react';
import { BrandLogo } from '../BrandLogo';

interface NexusLogoProps {
  containerRef?: React.RefObject<HTMLDivElement | null>;
  variant?: 'desktop' | 'modal';
}

/**
 * Clean "Nexus Tab" brand emblem & typography block.
 * Combines the unified 28x28 BrandLogo emblem with display typography
 * ("Nexus" weight 600 + "Tab" weight 300).
 */
export const NexusLogo: React.FC<NexusLogoProps> = ({
  containerRef,
  variant = 'desktop',
}) => {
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
      <div
        className="shrink-0"
        style={{ filter: 'drop-shadow(0 2px 8px rgba(0, 0, 0, 0.28))' }}
      >
        <BrandLogo size={28} />
      </div>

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

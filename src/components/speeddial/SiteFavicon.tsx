import React, { useEffect, useMemo, useState } from 'react';
import { IconBackdropMode } from '../../state/types';
import {
  analyzeImagePixelStats,
  buildFaviconCascade,
  classifyFaviconDisplay,
  extractCleanHostname,
  FaviconCascadeSource,
  FaviconContentKind,
  FaviconPresentationState,
  getMonogramFallback,
  isFaviconImageLoadedInSession,
  markFaviconImageLoadedInSession,
  resolveSiteIconPresentation,
  setCachedFaviconUrl,
} from '../../utils/favicon';

export interface SiteFaviconProps {
  url: string;
  title?: string;
  customIcon?: string;
  brandColor?: string;
  backdropMode?: IconBackdropMode;
  embeddedInTile?: boolean;
  sizeClass?: string;
  iconScaleClass?: string;
  offlineMode?: boolean;
  testId?: string;
  onStatusChange?: (status: {
    mode: 'custom' | 'auto-image' | 'monogram';
    activeUrl?: string;
    sourceKind?: FaviconCascadeSource['kind'];
  }) => void;
}

const sessionContentKindCache = new Map<string, FaviconContentKind>();

/**
 * Smart macOS Squircle site icon component (`<SiteFavicon />`) with:
 * - Zero harsh white backgrounds or borders
 * - `macos-squircle` (`border-radius: 22%`, `overflow: hidden`) + soft `drop-shadow(0 6px 14px rgba(0, 0, 0, 0.28))`
 * - Full-bleed edge-to-edge rendering for large site logos
 * - Delicate theme-tinted glass backing (`--surface-card` + `blur(12px)` + `--border-subtle`)
 *   for small/transparent favicons, letter monograms, or when `backdropMode === 'glass'`
 */
export const SiteFavicon: React.FC<SiteFaviconProps> = ({
  url,
  title = '',
  customIcon,
  brandColor,
  backdropMode = 'borderless',
  embeddedInTile = false,
  sizeClass = 'w-14 h-14',
  iconScaleClass = 'text-lg',
  offlineMode = false,
  testId,
  onStatusChange,
}) => {
  const hostname = useMemo(() => extractCleanHostname(url), [url]);

  const cascade = useMemo(
    () =>
      buildFaviconCascade({
        url,
        customIcon,
        offlineMode,
      }),
    [url, customIcon, offlineMode]
  );

  const cascadeSignature = useMemo(
    () => cascade.map((item) => item.url).join('|'),
    [cascade]
  );

  const [attemptIndex, setAttemptIndex] = useState<number>(0);
  const [imageLoaded, setImageLoaded] = useState<boolean>(() => {
    const first = cascade[0]?.url;
    return first ? isFaviconImageLoadedInSession(first) : false;
  });
  const [contentKind, setContentKind] = useState<FaviconContentKind>(() => {
    const first = cascade[0]?.url;
    return (first && sessionContentKindCache.get(first)) || 'full-bleed';
  });

  useEffect(() => {
    setAttemptIndex(0);
    const first = cascade[0]?.url;
    setImageLoaded(first ? isFaviconImageLoadedInSession(first) : false);
    setContentKind(
      (first && sessionContentKindCache.get(first)) || 'full-bleed'
    );
  }, [cascadeSignature, cascade]);

  const activeSource: FaviconCascadeSource | undefined = cascade[attemptIndex];
  const monogram = useMemo(() => getMonogramFallback(title, url), [title, url]);

  useEffect(() => {
    if (!onStatusChange) return;
    if (!activeSource) {
      onStatusChange({ mode: 'monogram' });
    } else if (imageLoaded) {
      onStatusChange({
        mode: activeSource.kind === 'custom' ? 'custom' : 'auto-image',
        activeUrl: activeSource.url,
        sourceKind: activeSource.kind,
      });
    }
  }, [activeSource, imageLoaded, onStatusChange]);

  const advanceToNextSource = () => {
    setAttemptIndex((prev) => {
      const next = prev + 1;
      const nextUrl = cascade[next]?.url;
      setImageLoaded(nextUrl ? isFaviconImageLoadedInSession(nextUrl) : false);
      setContentKind(
        (nextUrl && sessionContentKindCache.get(nextUrl)) || 'full-bleed'
      );
      return next;
    });
  };

  const isCustom = activeSource?.kind === 'custom';

  const presentationState: FaviconPresentationState = !activeSource
    ? 'monogram'
    : imageLoaded
      ? contentKind
      : 'loading';

  const presentation = resolveSiteIconPresentation({
    backdropMode,
    state: presentationState,
    embeddedInTile,
  });

  const containerStyle: React.CSSProperties = embeddedInTile
    ? { backgroundColor: 'transparent', backgroundImage: 'none' }
    : presentation.useGlassContainer
      ? {
          backgroundColor: 'var(--surface-card)',
          backgroundImage:
            presentation.fillMode === 'monogram' && brandColor
              ? `radial-gradient(circle at 28% 24%, ${brandColor}30 0%, transparent 72%)`
              : 'none',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          border: '1px solid var(--border-subtle)',
          filter: 'drop-shadow(0 6px 14px rgba(0, 0, 0, 0.28))',
        }
      : {
          backgroundColor: 'transparent',
          backgroundImage: 'none',
          backdropFilter: 'none',
          WebkitBackdropFilter: 'none',
          border: 'none',
          filter: 'drop-shadow(0 6px 14px rgba(0, 0, 0, 0.28))',
        };

  // Final offline / fallback state: delicate glass monogram squircle (no harsh white border)
  if (!activeSource) {
    return (
      <div
        data-testid={testId}
        data-favicon-mode="monogram"
        data-backdrop-mode={backdropMode}
        data-glass-backing={presentation.useGlassContainer ? 'true' : 'false'}
        className={`${sizeClass} macos-squircle overflow-hidden flex items-center justify-center shrink-0 font-semibold tracking-tight select-none ${iconScaleClass}`}
        style={{
          ...containerStyle,
          color: embeddedInTile ? 'currentColor' : 'var(--text-primary)',
        }}
      >
        {monogram.initials}
      </div>
    );
  }

  return (
    <div
      data-testid={testId}
      data-favicon-mode={
        imageLoaded ? (isCustom ? 'custom' : 'auto-image') : 'loading'
      }
      data-favicon-kind={activeSource.kind}
      data-favicon-content={imageLoaded ? contentKind : 'loading'}
      data-backdrop-mode={backdropMode}
      data-glass-backing={presentation.useGlassContainer ? 'true' : 'false'}
      className={`${sizeClass} relative macos-squircle overflow-hidden flex items-center justify-center shrink-0 select-none transition-transform duration-150`}
      style={containerStyle}
    >
      {/* Subtle monogram underlayer while image loads */}
      {!imageLoaded && (
        <span
          aria-hidden="true"
          className={`font-semibold tracking-tight ${iconScaleClass}`}
          style={{
            color: embeddedInTile ? 'currentColor' : 'var(--text-primary)',
          }}
        >
          {monogram.initials}
        </span>
      )}

      <img
        key={activeSource.url}
        src={activeSource.url}
        alt=""
        aria-hidden="true"
        draggable={false}
        referrerPolicy="no-referrer"
        decoding="async"
        className={
          presentation.fillMode === 'cover'
            ? `w-full h-full object-cover pointer-events-none select-none transition-opacity duration-150 ${
                imageLoaded ? 'opacity-100' : 'opacity-0 absolute inset-0'
              }`
            : `w-[66%] h-[66%] object-contain rounded-[16%] pointer-events-none select-none transition-opacity duration-150 ${
                imageLoaded ? 'opacity-100' : 'opacity-0 absolute'
              }`
        }
        onLoad={(e) => {
          const img = e.currentTarget;
          // Guard against 1x1 blank tracking pixels
          if (!isCustom && img.naturalWidth <= 1 && img.naturalHeight <= 1) {
            advanceToNextSource();
            return;
          }
          const pixelStats = analyzeImagePixelStats(img);
          const detectedKind = classifyFaviconDisplay({
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
            isCustom,
            sourceKind: activeSource.kind,
            pixelStats,
          });

          sessionContentKindCache.set(activeSource.url, detectedKind);
          markFaviconImageLoadedInSession(activeSource.url);
          if (!isCustom && hostname) {
            setCachedFaviconUrl(hostname, activeSource.url);
          }
          setContentKind(detectedKind);
          setImageLoaded(true);
        }}
        onError={() => {
          advanceToNextSource();
        }}
      />
    </div>
  );
};

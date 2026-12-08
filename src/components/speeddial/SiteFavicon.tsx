import React, { useEffect, useMemo, useState } from 'react';
import {
  buildFaviconCascade,
  extractCleanHostname,
  FaviconCascadeSource,
  getMonogramFallback,
  isFaviconImageLoadedInSession,
  markFaviconImageLoadedInSession,
  setCachedFaviconUrl,
} from '../../utils/favicon';

export interface SiteFaviconProps {
  url: string;
  title?: string;
  customIcon?: string;
  brandColor?: string;
  sizeClass?: string;
  iconScaleClass?: string;
  testId?: string;
  onStatusChange?: (status: {
    mode: 'custom' | 'auto-image' | 'monogram';
    activeUrl?: string;
    sourceKind?: FaviconCascadeSource['kind'];
  }) => void;
}

/**
 * Smart macOS Squircle site icon component (`<SiteFavicon />`) with a sequential
 * multi-provider fallback cascade (Custom -> Cached -> Yandex 128px -> Google S2 128px -> Chrome _favicon -> /favicon.ico -> Monogram)
 * using a local attempt index (`attemptIndex`) so `onError` never enters an infinite loop.
 */
export const SiteFavicon: React.FC<SiteFaviconProps> = ({
  url,
  title = '',
  customIcon,
  brandColor,
  sizeClass = 'w-14 h-14',
  iconScaleClass = 'text-lg',
  testId,
  onStatusChange,
}) => {
  const hostname = useMemo(() => extractCleanHostname(url), [url]);

  const cascade = useMemo(
    () =>
      buildFaviconCascade({
        url,
        customIcon,
      }),
    [url, customIcon]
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

  useEffect(() => {
    setAttemptIndex(0);
    const first = cascade[0]?.url;
    setImageLoaded(first ? isFaviconImageLoadedInSession(first) : false);
  }, [cascadeSignature, cascade]);

  const activeSource: FaviconCascadeSource | undefined = cascade[attemptIndex];
  const monogram = useMemo(() => getMonogramFallback(title, url), [title, url]);

  const monogramBg = brandColor
    ? `linear-gradient(145deg, ${brandColor} 0%, #1e293b 100%)`
    : monogram.background;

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
      return next;
    });
  };

  // Final offline / fallback state: deterministic macOS monogram squircle
  if (!activeSource) {
    return (
      <div
        data-testid={testId}
        data-favicon-mode="monogram"
        className={`${sizeClass} macos-squircle flex items-center justify-center shadow-md border border-white/25 shrink-0 font-semibold text-white tracking-tight select-none ${iconScaleClass}`}
        style={{ background: monogramBg }}
      >
        {monogram.initials}
      </div>
    );
  }

  const isCustom = activeSource.kind === 'custom';

  return (
    <div
      data-testid={testId}
      data-favicon-mode={
        imageLoaded ? (isCustom ? 'custom' : 'auto-image') : 'loading'
      }
      data-favicon-kind={activeSource.kind}
      className={`${sizeClass} relative macos-squircle overflow-hidden flex items-center justify-center shadow-md border border-white/25 shrink-0 select-none transition-transform duration-150`}
      style={{
        background: imageLoaded
          ? isCustom
            ? 'rgba(15, 23, 42, 0.45)'
            : 'linear-gradient(145deg, rgba(255, 255, 255, 0.97) 0%, rgba(241, 245, 249, 0.92) 100%)'
          : monogramBg,
      }}
    >
      {/* Smooth monogram underlayer shown while the high-res favicon is loading */}
      {!imageLoaded && (
        <span
          aria-hidden="true"
          className={`font-semibold text-white tracking-tight ${iconScaleClass}`}
        >
          {monogram.initials}
        </span>
      )}

      <img
        key={activeSource.url}
        src={activeSource.url}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        decoding="async"
        className={
          isCustom
            ? `w-full h-full object-cover transition-opacity duration-150 ${
                imageLoaded ? 'opacity-100' : 'opacity-0 absolute inset-0'
              }`
            : `w-[68%] h-[68%] object-contain rounded-[20%] drop-shadow-[0_1px_2px_rgba(15,23,42,0.12)] transition-opacity duration-150 ${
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
          markFaviconImageLoadedInSession(activeSource.url);
          if (!isCustom && hostname) {
            setCachedFaviconUrl(hostname, activeSource.url);
          }
          setImageLoaded(true);
        }}
        onError={() => {
          advanceToNextSource();
        }}
      />
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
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

const HD_MIN_DIMENSION = 64;
const TINY_ICON_MAX_DIMENSION = 24;

interface BestLowResCandidate {
  url: string;
  kind: FaviconCascadeSource['kind'];
  area: number;
  isTiny: boolean;
}

const sessionContentKindCache = new Map<string, FaviconContentKind>();
const sessionTinyIconCache = new Map<string, boolean>();

/**
 * Smart macOS Squircle site icon component (`<SiteFavicon />`) with:
 * - Zero harsh white backgrounds or borders
 * - `macos-squircle` (`border-radius: 22%`, `overflow: hidden`) + soft `drop-shadow(0 6px 14px rgba(0, 0, 0, 0.28))`
 * - Full-bleed edge-to-edge rendering for large site logos (`>= 64px`)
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
  const [isTinyRaster, setIsTinyRaster] = useState<boolean>(() => {
    const first = cascade[0]?.url;
    return Boolean(first && sessionTinyIconCache.get(first));
  });
  const [exhaustedLowResFallback, setExhaustedLowResFallback] =
    useState<BestLowResCandidate | null>(null);

  const bestLowResRef = useRef<BestLowResCandidate | null>(null);
  const onStatusChangeRef = useRef(onStatusChange);
  onStatusChangeRef.current = onStatusChange;

  useEffect(() => {
    bestLowResRef.current = null;
    setExhaustedLowResFallback(null);
    setAttemptIndex(0);
    const first = cascade[0]?.url;
    setImageLoaded(first ? isFaviconImageLoadedInSession(first) : false);
    setContentKind(
      (first && sessionContentKindCache.get(first)) || 'full-bleed'
    );
    setIsTinyRaster(Boolean(first && sessionTinyIconCache.get(first)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cascadeSignature]);

  const activeSource: FaviconCascadeSource | undefined = cascade[attemptIndex];
  const effectiveUrl = activeSource?.url ?? exhaustedLowResFallback?.url;
  const effectiveKind = activeSource?.kind ?? exhaustedLowResFallback?.kind;
  const hasLowResFallback = Boolean(exhaustedLowResFallback);

  const monogram = useMemo(() => getMonogramFallback(title, url), [title, url]);

  useEffect(() => {
    const notifyStatus = onStatusChangeRef.current;
    if (!notifyStatus) return;
    if (!effectiveUrl || !effectiveKind) {
      notifyStatus({ mode: 'monogram' });
    } else if (imageLoaded || hasLowResFallback) {
      notifyStatus({
        mode: effectiveKind === 'custom' ? 'custom' : 'auto-image',
        activeUrl: effectiveUrl,
        sourceKind: effectiveKind,
      });
    }
  }, [effectiveUrl, effectiveKind, imageLoaded, hasLowResFallback]);

  const advanceToNextSource = () => {
    const next = attemptIndex + 1;
    setAttemptIndex(next);
    if (next >= cascade.length) {
      if (bestLowResRef.current) {
        setExhaustedLowResFallback(bestLowResRef.current);
        setContentKind('small-transparent');
        setIsTinyRaster(bestLowResRef.current.isTiny);
        setImageLoaded(true);
      }
      return;
    }
    const nextUrl = cascade[next]?.url;
    setImageLoaded(nextUrl ? isFaviconImageLoadedInSession(nextUrl) : false);
    setContentKind(
      (nextUrl && sessionContentKindCache.get(nextUrl)) || 'full-bleed'
    );
    setIsTinyRaster(Boolean(nextUrl && sessionTinyIconCache.get(nextUrl)));
  };

  const isCustom = effectiveKind === 'custom';
  const effectiveLoaded = Boolean(exhaustedLowResFallback) || imageLoaded;

  const presentationState: FaviconPresentationState =
    !effectiveUrl || !effectiveKind
    ? 'monogram'
    : effectiveLoaded
      ? exhaustedLowResFallback
        ? 'small-transparent'
        : contentKind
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
  if (!effectiveUrl || !effectiveKind) {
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

  const containScaleClass =
    (exhaustedLowResFallback?.isTiny ?? isTinyRaster)
      ? 'w-[44%] h-[44%]'
      : 'w-[66%] h-[66%]';

  return (
    <div
      data-testid={testId}
      data-favicon-mode={
        effectiveLoaded ? (isCustom ? 'custom' : 'auto-image') : 'loading'
      }
      data-favicon-kind={effectiveKind}
      data-favicon-content={
        effectiveLoaded
          ? exhaustedLowResFallback
            ? 'small-transparent'
            : contentKind
          : 'loading'
      }
      data-backdrop-mode={backdropMode}
      data-glass-backing={presentation.useGlassContainer ? 'true' : 'false'}
      className={`${sizeClass} relative macos-squircle overflow-hidden flex items-center justify-center shrink-0 select-none transition-transform duration-150`}
      style={containerStyle}
    >
      {/* Subtle monogram underlayer while image loads */}
      {!effectiveLoaded && (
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
        key={effectiveUrl}
        src={effectiveUrl}
        alt=""
        aria-hidden="true"
        draggable={false}
        referrerPolicy="no-referrer"
        decoding="async"
        className={
          presentation.fillMode === 'cover'
            ? `w-full h-full object-cover pointer-events-none select-none transition-opacity duration-150 ${
                effectiveLoaded ? 'opacity-100' : 'opacity-0 absolute inset-0'
              }`
            : `${containScaleClass} object-contain rounded-[16%] pointer-events-none select-none transition-opacity duration-150 ${
                effectiveLoaded ? 'opacity-100' : 'opacity-0 absolute'
              }`
        }
        onLoad={(e) => {
          if (exhaustedLowResFallback) {
            setImageLoaded(true);
            return;
          }
          const img = e.currentTarget;
          // Guard against 1x1 blank tracking pixels
          if (!isCustom && img.naturalWidth <= 1 && img.naturalHeight <= 1) {
            advanceToNextSource();
            return;
          }

          const isLowResNetwork =
            !isCustom &&
            (img.naturalWidth < HD_MIN_DIMENSION ||
              img.naturalHeight < HD_MIN_DIMENSION);

          if (isLowResNetwork) {
            const area = img.naturalWidth * img.naturalHeight;
            const isTiny =
              img.naturalWidth <= TINY_ICON_MAX_DIMENSION &&
              img.naturalHeight <= TINY_ICON_MAX_DIMENSION;
            const prevBest = bestLowResRef.current;
            if (!prevBest || area > prevBest.area) {
              bestLowResRef.current = {
                url: effectiveUrl,
                kind: effectiveKind,
                area,
                isTiny,
              };
            }
            if (attemptIndex + 1 < cascade.length) {
              // Try remaining higher-resolution providers before settling on <64px
              advanceToNextSource();
              return;
            }
            const winner = bestLowResRef.current;
            if (winner && winner.url !== effectiveUrl) {
              setExhaustedLowResFallback(winner);
              setAttemptIndex(cascade.length);
              setContentKind('small-transparent');
              setIsTinyRaster(winner.isTiny);
              setImageLoaded(true);
              return;
            }
            setContentKind('small-transparent');
            setIsTinyRaster(isTiny);
            setImageLoaded(true);
            return;
          }

          const pixelStats = analyzeImagePixelStats(img);
          const detectedKind = classifyFaviconDisplay({
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
            isCustom,
            sourceKind: effectiveKind,
            pixelStats,
          });

          sessionContentKindCache.set(effectiveUrl, detectedKind);
          sessionTinyIconCache.set(effectiveUrl, false);
          markFaviconImageLoadedInSession(effectiveUrl);
          if (!isCustom && hostname) {
            setCachedFaviconUrl(hostname, effectiveUrl);
          }
          setIsTinyRaster(false);
          setContentKind(detectedKind);
          setImageLoaded(true);
        }}
        onError={() => {
          if (exhaustedLowResFallback) {
            setExhaustedLowResFallback(null);
            setImageLoaded(false);
            return;
          }
          advanceToNextSource();
        }}
      />
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { IconBackdropMode } from '../../state/types';
import {
  analyzeImagePixelStats,
  buildFaviconCascade,
  classifyFaviconDisplay,
  computeOptimalIconRenderSize,
  evictCachedFaviconUrl,
  extractCleanHostname,
  FaviconCascadeSource,
  FaviconContentKind,
  FaviconPresentationState,
  getMonogramFallback,
  isFaviconImageLoadedInSession,
  markFaviconImageLoadedInSession,
  resolveSiteIconPresentation,
  setCachedFaviconUrl,
  shouldCacheResolvedFavicon,
  stripUniformWhiteBackgroundToPng,
} from '../../utils/favicon';
import { extractDominantGlowColorFromImage } from '../../utils/ambientGlow';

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
  onAmbientColorDetected?: (color: string) => void;
  onStatusChange?: (status: {
    mode: 'custom' | 'auto-image' | 'monogram';
    activeUrl?: string;
    sourceKind?: FaviconCascadeSource['kind'];
  }) => void;
}

const HD_MIN_DIMENSION = 96;
const TINY_ICON_MAX_DIMENSION = 24;

interface BestLowResCandidate {
  url: string;
  kind: FaviconCascadeSource['kind'];
  area: number;
  isTiny: boolean;
  naturalWidth: number;
  naturalHeight: number;
}

const sessionContentKindCache = new Map<string, FaviconContentKind>();
const sessionTinyIconCache = new Map<string, boolean>();
const sessionCleanPngCache = new Map<string, string>();
const sessionNaturalDimCache = new Map<string, { w: number; h: number }>();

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
  onAmbientColorDetected,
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
  const [strippedPngUrl, setStrippedPngUrl] = useState<string | null>(() => {
    const first = cascade[0]?.url;
    return first ? (sessionCleanPngCache.get(first) ?? null) : null;
  });
  const [naturalDims, setNaturalDims] = useState<{ w: number; h: number } | null>(() => {
    const first = cascade[0]?.url;
    return first ? (sessionNaturalDimCache.get(first) ?? null) : null;
  });
  const [hasVerifiedOpaqueCorners, setHasVerifiedOpaqueCorners] = useState<boolean>(false);

  const bestLowResRef = useRef<BestLowResCandidate | null>(null);
  const onStatusChangeRef = useRef(onStatusChange);
  onStatusChangeRef.current = onStatusChange;
  const onAmbientColorDetectedRef = useRef(onAmbientColorDetected);
  onAmbientColorDetectedRef.current = onAmbientColorDetected;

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
    setStrippedPngUrl(first ? (sessionCleanPngCache.get(first) ?? null) : null);
    setNaturalDims(first ? (sessionNaturalDimCache.get(first) ?? null) : null);
    setHasVerifiedOpaqueCorners(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cascadeSignature]);

  const activeSource: FaviconCascadeSource | undefined = cascade[attemptIndex];
  const effectiveUrl = activeSource?.url ?? exhaustedLowResFallback?.url;
  const effectiveKind = activeSource?.kind ?? exhaustedLowResFallback?.kind;
  const hasLowResFallback = Boolean(exhaustedLowResFallback);
  const renderedSrc = strippedPngUrl ?? effectiveUrl;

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
        const winner = bestLowResRef.current;
        setExhaustedLowResFallback(winner);
        setContentKind('small-transparent');
        setIsTinyRaster(winner.isTiny);
        setNaturalDims({ w: winner.naturalWidth, h: winner.naturalHeight });
        setStrippedPngUrl(sessionCleanPngCache.get(winner.url) ?? null);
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
    setStrippedPngUrl(nextUrl ? (sessionCleanPngCache.get(nextUrl) ?? null) : null);
    setNaturalDims(nextUrl ? (sessionNaturalDimCache.get(nextUrl) ?? null) : null);
    setHasVerifiedOpaqueCorners(false);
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

  const isStrippedTransparent = Boolean(strippedPngUrl);

  // Show a frosted spatial glass squircle backing ONLY when explicitly requested ('glass'),
  // or when no site image is loaded yet (monogram / loading placeholder).
  // In default 'borderless' mode, ALL loaded icons float completely frameless directly on the wallpaper.
  const useSpatialGlassBacking =
    !embeddedInTile &&
    (backdropMode === 'glass' ||
      !effectiveLoaded ||
      presentationState === 'monogram' ||
      presentationState === 'loading');

  const containerStyle: React.CSSProperties =
    embeddedInTile || !useSpatialGlassBacking
      ? {
          backgroundColor: 'transparent',
          backgroundImage: 'none',
          transform: 'translateZ(0)',
        }
      : presentation.fillMode === 'monogram' && brandColor
        ? {
            backgroundImage: `radial-gradient(circle at 28% 24%, ${brandColor}38 0%, transparent 72%), var(--icon-squircle-sheen)`,
            transform: 'translateZ(0)',
          }
        : {
            transform: 'translateZ(0)',
          };

  // Final offline / fallback state: frosted squircle monogram tile
  if (!effectiveUrl || !effectiveKind) {
    return (
      <div
        data-testid={testId}
        data-favicon-mode="monogram"
        data-backdrop-mode={backdropMode}
        data-glass-backing={useSpatialGlassBacking ? 'true' : 'false'}
        className={`${sizeClass} ${
          useSpatialGlassBacking
            ? 'uniform-icon-squircle'
            : 'macos-squircle overflow-hidden'
        } flex items-center justify-center shrink-0 font-semibold tracking-tight select-none ${iconScaleClass}`}
        style={{
          ...containerStyle,
          color: embeddedInTile ? 'currentColor' : 'var(--text-primary)',
        }}
      >
        {monogram.initials}
      </div>
    );
  }

  const isSmallOrTiny =
    (exhaustedLowResFallback?.isTiny ?? isTinyRaster) ||
    Boolean(exhaustedLowResFallback);

  // Balanced scaling: inset cleanly in 'glass' mode, generous frameless optical balance in 'borderless' mode
  const containScaleClass =
    backdropMode === 'glass'
      ? isSmallOrTiny
        ? 'w-[58%] h-[58%]'
        : 'w-[66%] h-[66%] rounded-[18%]'
      : isSmallOrTiny
        ? 'w-[76%] h-[76%]'
        : isStrippedTransparent || contentKind === 'small-transparent'
          ? 'w-[86%] h-[86%]'
          : 'w-full h-full';

  const approxContainerPx = sizeClass.includes('w-24')
    ? 96
    : sizeClass.includes('w-20')
      ? 80
      : sizeClass.includes('w-18')
        ? 72
        : sizeClass.includes('w-16')
          ? 64
          : sizeClass.includes('w-12')
            ? 48
            : sizeClass.includes('w-10')
              ? 40
              : 56;

  const optimalCap =
    !isCustom && naturalDims
      ? computeOptimalIconRenderSize({
          naturalWidth: naturalDims.w,
          naturalHeight: naturalDims.h,
          containerPx: approxContainerPx,
        })
      : null;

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
      data-glass-backing={useSpatialGlassBacking ? 'true' : 'false'}
      data-opaque-corners={hasVerifiedOpaqueCorners ? 'true' : 'false'}
      className={`${sizeClass} relative ${
        useSpatialGlassBacking
          ? 'uniform-icon-squircle'
          : 'macos-squircle overflow-hidden'
      } flex items-center justify-center shrink-0 select-none transition-transform duration-200`}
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
        key={renderedSrc}
        src={renderedSrc}
        alt=""
        aria-hidden="true"
        draggable={false}
        referrerPolicy="no-referrer"
        decoding="async"
        style={
          optimalCap
            ? {
                maxWidth: `${optimalCap.maxWidth}px`,
                maxHeight: `${optimalCap.maxHeight}px`,
              }
            : undefined
        }
        className={
          presentation.fillMode === 'cover' && !isStrippedTransparent
            ? `w-full h-full object-cover pointer-events-none select-none transition-opacity duration-150 ${
                effectiveLoaded ? 'opacity-100' : 'opacity-0 absolute inset-0'
              }`
            : `${containScaleClass} object-contain pointer-events-none select-none transition-opacity duration-150 ${
                effectiveLoaded ? 'opacity-100' : 'opacity-0 absolute'
              }`
        }
        onLoad={(e) => {
          if (exhaustedLowResFallback) {
            setImageLoaded(true);
            return;
          }
          // Skip re-processing when rendering an already-cleaned transparent PNG data URL
          if (strippedPngUrl && e.currentTarget.src === strippedPngUrl) {
            setImageLoaded(true);
            return;
          }
          const img = e.currentTarget;
          // Guard against 1x1 blank tracking pixels
          if (!isCustom && img.naturalWidth <= 1 && img.naturalHeight <= 1) {
            if (effectiveKind === 'cached' && hostname) {
              evictCachedFaviconUrl(hostname, effectiveUrl);
            }
            advanceToNextSource();
            return;
          }

          sessionNaturalDimCache.set(effectiveUrl, {
            w: img.naturalWidth,
            h: img.naturalHeight,
          });
          setNaturalDims({ w: img.naturalWidth, h: img.naturalHeight });

          const isLowResNetwork =
            !isCustom &&
            (img.naturalWidth < HD_MIN_DIMENSION ||
              img.naturalHeight < HD_MIN_DIMENSION);

          if (isLowResNetwork) {
            if (effectiveKind === 'cached' && hostname) {
              evictCachedFaviconUrl(hostname, effectiveUrl);
            }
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
                naturalWidth: img.naturalWidth,
                naturalHeight: img.naturalHeight,
              };
            }
            if (attemptIndex + 1 < cascade.length) {
              // Try remaining higher-resolution providers before settling on <96px
              advanceToNextSource();
              return;
            }
            const winner = bestLowResRef.current;
            if (winner && winner.url !== effectiveUrl) {
              setExhaustedLowResFallback(winner);
              setAttemptIndex(cascade.length);
              setContentKind('small-transparent');
              setIsTinyRaster(winner.isTiny);
              setNaturalDims({ w: winner.naturalWidth, h: winner.naturalHeight });
              setImageLoaded(true);
              return;
            }
            setContentKind('small-transparent');
            setIsTinyRaster(isTiny);
            setImageLoaded(true);
            return;
          }

          // Strip uniform solid white padding boxes into crisp transparent PNG when CORS allows
          const cleanPng =
            sessionCleanPngCache.get(effectiveUrl) ??
            stripUniformWhiteBackgroundToPng(img);
          if (cleanPng) {
            sessionCleanPngCache.set(effectiveUrl, cleanPng);
            sessionContentKindCache.set(effectiveUrl, 'small-transparent');
            sessionTinyIconCache.set(effectiveUrl, false);
            markFaviconImageLoadedInSession(effectiveUrl);
            if (
              hostname &&
              shouldCacheResolvedFavicon({
                url: effectiveUrl,
                kind: effectiveKind,
                naturalWidth: img.naturalWidth,
                naturalHeight: img.naturalHeight,
              })
            ) {
              setCachedFaviconUrl(hostname, effectiveUrl);
            }
            const sampledCleanGlow = extractDominantGlowColorFromImage(img);
            if (sampledCleanGlow && onAmbientColorDetectedRef.current) {
              onAmbientColorDetectedRef.current(sampledCleanGlow);
            }
            setStrippedPngUrl(cleanPng);
            setHasVerifiedOpaqueCorners(false);
            setIsTinyRaster(false);
            setContentKind('small-transparent');
            setImageLoaded(true);
            return;
          }

          const sampledGlow = extractDominantGlowColorFromImage(img);
          if (sampledGlow && onAmbientColorDetectedRef.current) {
            onAmbientColorDetectedRef.current(sampledGlow);
          }

          const pixelStats = analyzeImagePixelStats(img);
          setHasVerifiedOpaqueCorners(Boolean(pixelStats && pixelStats.opaqueCornerCount === 4));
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
          if (
            hostname &&
            shouldCacheResolvedFavicon({
              url: effectiveUrl,
              kind: effectiveKind,
              naturalWidth: img.naturalWidth,
              naturalHeight: img.naturalHeight,
            })
          ) {
            setCachedFaviconUrl(hostname, effectiveUrl);
          }
          setIsTinyRaster(false);
          setContentKind(detectedKind);
          setImageLoaded(true);
        }}
        onError={() => {
          if (effectiveKind === 'cached' && hostname) {
            evictCachedFaviconUrl(hostname, effectiveUrl);
          }
          if (strippedPngUrl) {
            setStrippedPngUrl(null);
            return;
          }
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

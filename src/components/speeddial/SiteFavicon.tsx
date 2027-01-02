import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { IconBackdropMode } from '../../state/types';
import {
  analyzeImagePixelStats,
  buildFaviconCascade,
  classifyFaviconDisplay,
  computeOptimalIconRenderSize,
  evictCachedFallbackFavicon,
  evictCachedFaviconUrl,
  extractCleanHostname,
  FaviconCascadeSource,
  FaviconContentKind,
  FaviconPresentationState,
  getCachedFallbackFavicon,
  getFaviconSourceTimeoutMs,
  getMonogramFallback,
  isFaviconImageLoadedInSession,
  isLikelyDdgGenericPlaceholder,
  isLikelyGoogleGenericGlobe,
  isProvisionalLocalFavicon,
  LowResFaviconCandidate,
  markFaviconImageLoadedInSession,
  resolveSiteIconPresentation,
  selectBetterLowResCandidate,
  setCachedFallbackFavicon,
  setCachedFaviconUrl,
  shouldCacheResolvedFavicon,
  shouldUpgradeFaviconSource,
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

interface HdResolvedSource {
  url: string;
  kind: FaviconCascadeSource['kind'];
}

const sessionContentKindCache = new Map<string, FaviconContentKind>();
const sessionTinyIconCache = new Map<string, boolean>();
const sessionCleanPngCache = new Map<string, string>();
const sessionNaturalDimCache = new Map<string, { w: number; h: number }>();

function buildInitialFallbackCandidate(
  hostname: string,
  cascade: FaviconCascadeSource[],
  customIcon?: string,
  offlineMode?: boolean
): LowResFaviconCandidate | null {
  if (offlineMode || customIcon || !hostname) return null;
  // When a verified HD URL or local chrome-ext is primary in cascade, resolve it directly
  if (cascade[0]?.kind === 'cached' || cascade[0]?.kind === 'chrome-ext') return null;
  const cached = getCachedFallbackFavicon(hostname);
  if (!cached) return null;
  return {
    url: cached.url,
    kind: cached.kind,
    area: cached.w * cached.h,
    isTiny:
      cached.w <= TINY_ICON_MAX_DIMENSION && cached.h <= TINY_ICON_MAX_DIMENSION,
    naturalWidth: cached.w,
    naturalHeight: cached.h,
  };
}

/**
 * Smart macOS Squircle site icon component (`<SiteFavicon />`) with:
 * - Zero harsh white backgrounds or borders
 * - Synchronous `img.complete` fast-path + 24h fallback cache for instant reload/new-tab paint
 * - Per-provider bounded timeouts so firewalled/slow origins never stall tiles indefinitely
 * - Progressive low-res display with silent background HD upgrade & Google 16x16 globe detection
 * - Delicate theme-tinted glass backing for small/transparent favicons, letter monograms, or `glass` mode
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

  const initialFallback = useMemo(
    () => buildInitialFallbackCandidate(hostname, cascade, customIcon, offlineMode),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hostname, cascadeSignature, customIcon, offlineMode]
  );

  const initialFallbackIsHd = Boolean(
    initialFallback &&
      !isProvisionalLocalFavicon(initialFallback.kind) &&
      initialFallback.naturalWidth >= HD_MIN_DIMENSION &&
      initialFallback.naturalHeight >= HD_MIN_DIMENSION
  );

  const [attemptIndex, setAttemptIndex] = useState<number>(() =>
    initialFallback ? cascade.length : 0
  );
  const [hdResolved, setHdResolved] = useState<HdResolvedSource | null>(() =>
    initialFallback && initialFallbackIsHd
      ? { url: initialFallback.url, kind: initialFallback.kind }
      : null
  );
  const [progressiveFallback, setProgressiveFallback] =
    useState<LowResFaviconCandidate | null>(() =>
      initialFallback && !initialFallbackIsHd ? initialFallback : null
    );
  const [bgProbeStartIndex, setBgProbeStartIndex] = useState<number | null>(() =>
    initialFallback && !initialFallbackIsHd && !offlineMode && !customIcon ? 0 : null
  );
  const [exhaustedLowResFallback, setExhaustedLowResFallback] =
    useState<LowResFaviconCandidate | null>(null);

  const initialDisplayUrl = initialFallback?.url ?? cascade[0]?.url;

  const [imageLoaded, setImageLoaded] = useState<boolean>(() =>
    initialDisplayUrl ? isFaviconImageLoadedInSession(initialDisplayUrl) : false
  );
  const [contentKind, setContentKind] = useState<FaviconContentKind>(() => {
    if (initialFallback && !initialFallbackIsHd) return 'small-transparent';
    const first = initialFallback?.url ?? cascade[0]?.url;
    return (first && sessionContentKindCache.get(first)) || 'full-bleed';
  });
  const [isTinyRaster, setIsTinyRaster] = useState<boolean>(() => {
    if (initialFallback && !initialFallbackIsHd) return initialFallback.isTiny;
    const first = initialFallback?.url ?? cascade[0]?.url;
    return Boolean(first && sessionTinyIconCache.get(first));
  });
  const [strippedPngUrl, setStrippedPngUrl] = useState<string | null>(() => {
    if (initialFallback) return sessionCleanPngCache.get(initialFallback.url) ?? null;
    const first = cascade[0]?.url;
    return first ? (sessionCleanPngCache.get(first) ?? null) : null;
  });
  const [naturalDims, setNaturalDims] = useState<{ w: number; h: number } | null>(() => {
    if (initialFallback) {
      return { w: initialFallback.naturalWidth, h: initialFallback.naturalHeight };
    }
    const first = cascade[0]?.url;
    return first ? (sessionNaturalDimCache.get(first) ?? null) : null;
  });
  const [hasVerifiedOpaqueCorners, setHasVerifiedOpaqueCorners] = useState<boolean>(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const processedLoadKeyRef = useRef<string | null>(null);
  const bestLowResRef = useRef<LowResFaviconCandidate | null>(
    initialFallback && !initialFallbackIsHd ? initialFallback : null
  );
  const onStatusChangeRef = useRef(onStatusChange);
  onStatusChangeRef.current = onStatusChange;
  const onAmbientColorDetectedRef = useRef(onAmbientColorDetected);
  onAmbientColorDetectedRef.current = onAmbientColorDetected;

  const prevSignatureRef = useRef<string>(cascadeSignature);

  useEffect(() => {
    if (prevSignatureRef.current === cascadeSignature) return;
    prevSignatureRef.current = cascadeSignature;

    const nextFallback = buildInitialFallbackCandidate(
      hostname,
      cascade,
      customIcon,
      offlineMode
    );
    const nextFallbackIsHd = Boolean(
      nextFallback &&
        !isProvisionalLocalFavicon(nextFallback.kind) &&
        nextFallback.naturalWidth >= HD_MIN_DIMENSION &&
        nextFallback.naturalHeight >= HD_MIN_DIMENSION
    );
    processedLoadKeyRef.current = null;
    bestLowResRef.current =
      nextFallback && !nextFallbackIsHd ? nextFallback : null;
    setHdResolved(
      nextFallback && nextFallbackIsHd
        ? { url: nextFallback.url, kind: nextFallback.kind }
        : null
    );
    setProgressiveFallback(
      nextFallback && !nextFallbackIsHd ? nextFallback : null
    );
    setBgProbeStartIndex(
      nextFallback && !nextFallbackIsHd && !offlineMode && !customIcon ? 0 : null
    );
    setExhaustedLowResFallback(null);
    setAttemptIndex(nextFallback ? cascade.length : 0);

    const startUrl = nextFallback?.url ?? cascade[0]?.url;
    setImageLoaded(startUrl ? isFaviconImageLoadedInSession(startUrl) : false);
    setContentKind(
      nextFallback && !nextFallbackIsHd
        ? 'small-transparent'
        : (startUrl && sessionContentKindCache.get(startUrl)) || 'full-bleed'
    );
    setIsTinyRaster(
      nextFallback && !nextFallbackIsHd
        ? nextFallback.isTiny
        : Boolean(startUrl && sessionTinyIconCache.get(startUrl))
    );
    setStrippedPngUrl(startUrl ? (sessionCleanPngCache.get(startUrl) ?? null) : null);
    setNaturalDims(
      nextFallback
        ? { w: nextFallback.naturalWidth, h: nextFallback.naturalHeight }
        : startUrl
          ? (sessionNaturalDimCache.get(startUrl) ?? null)
          : null
    );
    setHasVerifiedOpaqueCorners(false);
  }, [cascadeSignature, cascade, hostname, customIcon, offlineMode]);

  const activeSource: FaviconCascadeSource | undefined = cascade[attemptIndex];
  const activeLowRes = hdResolved ? null : (progressiveFallback ?? exhaustedLowResFallback);
  const effectiveUrl = hdResolved?.url ?? activeLowRes?.url ?? activeSource?.url;
  const effectiveKind = hdResolved?.kind ?? activeLowRes?.kind ?? activeSource?.kind;
  const isDisplayingLowRes = Boolean(activeLowRes && !hdResolved);
  const renderedSrc = strippedPngUrl ?? effectiveUrl;

  const monogram = useMemo(() => getMonogramFallback(title, url), [title, url]);

  const applyResolvedHdImage = useCallback(
    (img: HTMLImageElement, targetUrl: string, targetKind: FaviconCascadeSource['kind']) => {
      const isCustomTarget = targetKind === 'custom';
      sessionNaturalDimCache.set(targetUrl, {
        w: img.naturalWidth,
        h: img.naturalHeight,
      });
      setNaturalDims({ w: img.naturalWidth, h: img.naturalHeight });

      // Strip uniform solid white padding boxes into crisp transparent PNG when CORS allows
      const cleanPng =
        sessionCleanPngCache.get(targetUrl) ?? stripUniformWhiteBackgroundToPng(img);
      if (cleanPng) {
        sessionCleanPngCache.set(targetUrl, cleanPng);
        sessionContentKindCache.set(targetUrl, 'small-transparent');
        sessionTinyIconCache.set(targetUrl, false);
        markFaviconImageLoadedInSession(targetUrl);
        if (
          hostname &&
          shouldCacheResolvedFavicon({
            url: targetUrl,
            kind: targetKind,
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
          })
        ) {
          setCachedFaviconUrl(hostname, targetUrl);
          evictCachedFallbackFavicon(hostname);
        } else if (hostname && !isCustomTarget && targetKind !== 'cached') {
          setCachedFallbackFavicon(hostname, {
            url: targetUrl,
            kind: targetKind,
            w: img.naturalWidth,
            h: img.naturalHeight,
          });
        }
        const sampledCleanGlow = extractDominantGlowColorFromImage(img);
        if (sampledCleanGlow && onAmbientColorDetectedRef.current) {
          onAmbientColorDetectedRef.current(sampledCleanGlow);
        }
        setHdResolved({ url: targetUrl, kind: targetKind });
        setProgressiveFallback(null);
        setExhaustedLowResFallback(null);
        setBgProbeStartIndex(null);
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
      setHasVerifiedOpaqueCorners(
        Boolean(pixelStats && pixelStats.opaqueCornerCount === 4)
      );
      const detectedKind = classifyFaviconDisplay({
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        isCustom: isCustomTarget,
        sourceKind: targetKind,
        pixelStats,
      });

      sessionContentKindCache.set(targetUrl, detectedKind);
      sessionTinyIconCache.set(targetUrl, false);
      markFaviconImageLoadedInSession(targetUrl);
      if (
        hostname &&
        shouldCacheResolvedFavicon({
          url: targetUrl,
          kind: targetKind,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
        })
      ) {
        setCachedFaviconUrl(hostname, targetUrl);
        evictCachedFallbackFavicon(hostname);
      } else if (hostname && !isCustomTarget && targetKind !== 'cached') {
        setCachedFallbackFavicon(hostname, {
          url: targetUrl,
          kind: targetKind,
          w: img.naturalWidth,
          h: img.naturalHeight,
        });
      }
      setHdResolved({ url: targetUrl, kind: targetKind });
      setProgressiveFallback(null);
      setExhaustedLowResFallback(null);
      setBgProbeStartIndex(null);
      setStrippedPngUrl(null);
      setIsTinyRaster(false);
      setContentKind(detectedKind);
      setImageLoaded(true);
    },
    [hostname]
  );

  const advanceToNextSource = useCallback(() => {
    processedLoadKeyRef.current = null;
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
        markFaviconImageLoadedInSession(winner.url);
        setImageLoaded(true);
        if (
          hostname &&
          !isLikelyGoogleGenericGlobe(
            winner.url,
            winner.naturalWidth,
            winner.naturalHeight
          )
        ) {
          setCachedFallbackFavicon(hostname, {
            url: winner.url,
            kind: winner.kind,
            w: winner.naturalWidth,
            h: winner.naturalHeight,
          });
        }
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
  }, [attemptIndex, cascade, hostname]);

  const handleImageFailure = useCallback(() => {
    if (effectiveKind === 'cached' && hostname && effectiveUrl) {
      evictCachedFaviconUrl(hostname, effectiveUrl);
    }
    if (strippedPngUrl) {
      setStrippedPngUrl(null);
      return;
    }
    if (hdResolved) {
      if (hostname) {
        evictCachedFallbackFavicon(hostname, hdResolved.url);
      }
      setHdResolved(null);
      setImageLoaded(false);
      setAttemptIndex(0);
      return;
    }
    if (progressiveFallback) {
      if (hostname) {
        evictCachedFallbackFavicon(hostname, progressiveFallback.url);
      }
      bestLowResRef.current = null;
      setProgressiveFallback(null);
      setBgProbeStartIndex(null);
      setImageLoaded(false);
      setAttemptIndex(0);
      return;
    }
    if (exhaustedLowResFallback) {
      if (hostname) {
        evictCachedFallbackFavicon(hostname, exhaustedLowResFallback.url);
      }
      setExhaustedLowResFallback(null);
      setImageLoaded(false);
      return;
    }
    advanceToNextSource();
  }, [
    advanceToNextSource,
    effectiveKind,
    effectiveUrl,
    exhaustedLowResFallback,
    hdResolved,
    hostname,
    progressiveFallback,
    strippedPngUrl,
  ]);

  const handleLoadedImage = useCallback(
    (img: HTMLImageElement) => {
      if (!effectiveUrl || !effectiveKind || !renderedSrc) return;
      const loadKey = `${cascadeSignature}::${renderedSrc}::${attemptIndex}`;
      if (processedLoadKeyRef.current === loadKey) return;
      processedLoadKeyRef.current = loadKey;

      if (strippedPngUrl && img.src === strippedPngUrl) {
        setImageLoaded(true);
        return;
      }

      const isCustomTarget = effectiveKind === 'custom';
      // Guard against 1x1 blank tracking pixels and DuckDuckGo's 48x48 HTTP 404 grey arrow placeholder
      if (
        !isCustomTarget &&
        ((img.naturalWidth <= 1 && img.naturalHeight <= 1) ||
          isLikelyDdgGenericPlaceholder(effectiveUrl, img.naturalWidth, img.naturalHeight))
      ) {
        processedLoadKeyRef.current = null;
        handleImageFailure();
        return;
      }

      if (isDisplayingLowRes) {
        sessionNaturalDimCache.set(effectiveUrl, {
          w: img.naturalWidth,
          h: img.naturalHeight,
        });
        setNaturalDims({ w: img.naturalWidth, h: img.naturalHeight });
        markFaviconImageLoadedInSession(effectiveUrl);
        setImageLoaded(true);
        return;
      }

      if (hdResolved) {
        markFaviconImageLoadedInSession(effectiveUrl);
        setImageLoaded(true);
        return;
      }

      sessionNaturalDimCache.set(effectiveUrl, {
        w: img.naturalWidth,
        h: img.naturalHeight,
      });
      setNaturalDims({ w: img.naturalWidth, h: img.naturalHeight });

      const isLowResNetwork = shouldUpgradeFaviconSource({
        kind: effectiveKind,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        hdMinDimension: HD_MIN_DIMENSION,
      });

      if (isLowResNetwork) {
        if (effectiveKind === 'cached' && hostname) {
          evictCachedFaviconUrl(hostname, effectiveUrl);
        }
        const area = img.naturalWidth * img.naturalHeight;
        const isTiny =
          img.naturalWidth <= TINY_ICON_MAX_DIMENSION &&
          img.naturalHeight <= TINY_ICON_MAX_DIMENSION;
        const candidate: LowResFaviconCandidate = {
          url: effectiveUrl,
          kind: effectiveKind,
          area,
          isTiny,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
        };
        const better = selectBetterLowResCandidate(bestLowResRef.current, candidate);
        bestLowResRef.current = better;

        const isGenericPlaceholderGlobe =
          isLikelyGoogleGenericGlobe(
            effectiveUrl,
            img.naturalWidth,
            img.naturalHeight
          ) ||
          (effectiveKind === 'chrome-ext' &&
            img.naturalWidth <= 16 &&
            img.naturalHeight <= 16);

        if (attemptIndex + 1 < cascade.length) {
          if (!isGenericPlaceholderGlobe) {
            // Show valid low-res icon immediately while probing remaining providers in background
            markFaviconImageLoadedInSession(better.url);
            if (hostname && !isProvisionalLocalFavicon(better.kind)) {
              setCachedFallbackFavicon(hostname, {
                url: better.url,
                kind: better.kind,
                w: better.naturalWidth,
                h: better.naturalHeight,
              });
            }
            setProgressiveFallback(better);
            setContentKind('small-transparent');
            setIsTinyRaster(better.isTiny);
            setNaturalDims({ w: better.naturalWidth, h: better.naturalHeight });
            setImageLoaded(true);
            setBgProbeStartIndex(attemptIndex + 1);
            return;
          }
          // Google S2 or Chrome _favicon returned generic 16x16 globe: keep trying real providers
          advanceToNextSource();
          return;
        }

        const winner = bestLowResRef.current;
        if (winner) {
          markFaviconImageLoadedInSession(winner.url);
          if (
            hostname &&
            !isLikelyGoogleGenericGlobe(
              winner.url,
              winner.naturalWidth,
              winner.naturalHeight
            )
          ) {
            setCachedFallbackFavicon(hostname, {
              url: winner.url,
              kind: winner.kind,
              w: winner.naturalWidth,
              h: winner.naturalHeight,
            });
          }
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

      applyResolvedHdImage(img, effectiveUrl, effectiveKind);
    },
    [
      advanceToNextSource,
      applyResolvedHdImage,
      attemptIndex,
      cascade.length,
      cascadeSignature,
      effectiveKind,
      effectiveUrl,
      handleImageFailure,
      hdResolved,
      hostname,
      isDisplayingLowRes,
      renderedSrc,
      strippedPngUrl,
    ]
  );

  // Synchronous fast-path: if the image is already decoded in memory/HTTP disk cache,
  // mark it loaded before first paint to avoid a monogram flash on new tab / reload.
  useLayoutEffect(() => {
    const img = imgRef.current;
    if (!img || !renderedSrc || imageLoaded) return;
    if (img.complete) {
      if (img.naturalWidth > 1 && img.naturalHeight > 1) {
        handleLoadedImage(img);
      } else if (img.naturalWidth === 0) {
        handleImageFailure();
      }
    }
  }, [renderedSrc, imageLoaded, handleLoadedImage, handleImageFailure]);

  // Bounded per-source timeout: never let a hanging/firewalled origin freeze a tile on loading.
  useEffect(() => {
    if (!effectiveUrl || !effectiveKind || imageLoaded) return;
    const timeoutMs = getFaviconSourceTimeoutMs(effectiveKind);
    const timer = window.setTimeout(() => {
      handleImageFailure();
    }, timeoutMs);
    return () => window.clearTimeout(timer);
  }, [effectiveUrl, effectiveKind, imageLoaded, attemptIndex, handleImageFailure]);

  // Fast local MV3 Chrome `_favicon` peek: on cold loads in the Chrome extension,
  // display a cached >=32px local favicon immediately while remote HD resolves in background.
  useEffect(() => {
    if (
      offlineMode ||
      customIcon ||
      imageLoaded ||
      hdResolved ||
      progressiveFallback ||
      cascade[0]?.kind === 'cached' ||
      cascade[0]?.kind === 'chrome-ext'
    ) {
      return;
    }
    const extSource = cascade.find((s) => s.kind === 'chrome-ext');
    if (!extSource) return;

    let cancelled = false;
    const peekImg = new Image();
    peekImg.referrerPolicy = 'no-referrer';
    const timer = window.setTimeout(() => {
      cancelled = true;
      peekImg.onload = null;
      peekImg.onerror = null;
      peekImg.src = '';
    }, getFaviconSourceTimeoutMs('chrome-ext'));

    peekImg.onload = () => {
      window.clearTimeout(timer);
      if (cancelled) return;
      // Only use local Chrome favicon as instant preview if it is larger than Chrome's 16x16 generic globe
      if (peekImg.naturalWidth > 16 && peekImg.naturalHeight > 16) {
        const candidate: LowResFaviconCandidate = {
          url: extSource.url,
          kind: 'chrome-ext',
          area: peekImg.naturalWidth * peekImg.naturalHeight,
          isTiny:
            peekImg.naturalWidth <= TINY_ICON_MAX_DIMENSION &&
            peekImg.naturalHeight <= TINY_ICON_MAX_DIMENSION,
          naturalWidth: peekImg.naturalWidth,
          naturalHeight: peekImg.naturalHeight,
        };
        bestLowResRef.current = selectBetterLowResCandidate(
          bestLowResRef.current,
          candidate
        );
        markFaviconImageLoadedInSession(candidate.url);
        setProgressiveFallback(bestLowResRef.current);
        setContentKind('small-transparent');
        setIsTinyRaster(bestLowResRef.current.isTiny);
        setNaturalDims({
          w: bestLowResRef.current.naturalWidth,
          h: bestLowResRef.current.naturalHeight,
        });
        setImageLoaded(true);
        setBgProbeStartIndex((prev) => (prev === null ? 0 : prev));
      }
    };
    peekImg.onerror = () => {
      window.clearTimeout(timer);
    };
    peekImg.src = extSource.url;

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      peekImg.onload = null;
      peekImg.onerror = null;
    };
  }, [
    cascade,
    cascadeSignature,
    customIcon,
    hdResolved,
    imageLoaded,
    offlineMode,
    progressiveFallback,
  ]);

  // Silent background HD upgrade prober while a progressive low-res icon is already visible.
  useEffect(() => {
    if (bgProbeStartIndex === null || hdResolved || offlineMode) return;
    const remaining = cascade.slice(bgProbeStartIndex);
    if (remaining.length === 0) {
      setBgProbeStartIndex(null);
      return;
    }

    let cancelled = false;
    let activeTimer: number | null = null;
    let activeProbeImg: HTMLImageElement | null = null;

    const cleanupProbe = () => {
      if (activeTimer !== null) {
        window.clearTimeout(activeTimer);
        activeTimer = null;
      }
      if (activeProbeImg) {
        activeProbeImg.onload = null;
        activeProbeImg.onerror = null;
        activeProbeImg = null;
      }
    };

    const probeAt = (offset: number) => {
      if (cancelled) return;
      if (offset >= remaining.length) {
        setBgProbeStartIndex(null);
        return;
      }
      const source = remaining[offset];
      if (!source || source.url === bestLowResRef.current?.url) {
        probeAt(offset + 1);
        return;
      }

      const probeImg = new Image();
      activeProbeImg = probeImg;
      probeImg.referrerPolicy = 'no-referrer';

      let settled = false;
      const finishAndAdvance = () => {
        if (settled || cancelled) return;
        settled = true;
        cleanupProbe();
        probeAt(offset + 1);
      };

      activeTimer = window.setTimeout(() => {
        if (settled || cancelled) return;
        probeImg.src = '';
        finishAndAdvance();
      }, getFaviconSourceTimeoutMs(source.kind));

      probeImg.onload = () => {
        if (settled || cancelled) return;
        settled = true;
        cleanupProbe();

        const nw = probeImg.naturalWidth;
        const nh = probeImg.naturalHeight;
        if (
          nw <= 1 ||
          nh <= 1 ||
          isLikelyDdgGenericPlaceholder(source.url, nw, nh)
        ) {
          probeAt(offset + 1);
          return;
        }

        if (
          !isProvisionalLocalFavicon(source.kind) &&
          nw >= HD_MIN_DIMENSION &&
          nh >= HD_MIN_DIMENSION
        ) {
          applyResolvedHdImage(probeImg, source.url, source.kind);
          return;
        }

        const candidate: LowResFaviconCandidate = {
          url: source.url,
          kind: source.kind,
          area: nw * nh,
          isTiny:
            nw <= TINY_ICON_MAX_DIMENSION && nh <= TINY_ICON_MAX_DIMENSION,
          naturalWidth: nw,
          naturalHeight: nh,
        };
        const prevBest = bestLowResRef.current;
        const better = selectBetterLowResCandidate(prevBest, candidate);
        if (better !== prevBest) {
          bestLowResRef.current = better;
          markFaviconImageLoadedInSession(better.url);
          if (
            hostname &&
            !isLikelyGoogleGenericGlobe(
              better.url,
              better.naturalWidth,
              better.naturalHeight
            )
          ) {
            setCachedFallbackFavicon(hostname, {
              url: better.url,
              kind: better.kind,
              w: better.naturalWidth,
              h: better.naturalHeight,
            });
          }
          setProgressiveFallback(better);
          setIsTinyRaster(better.isTiny);
          setNaturalDims({ w: better.naturalWidth, h: better.naturalHeight });
          setImageLoaded(true);
        }

        probeAt(offset + 1);
      };

      probeImg.onerror = () => {
        finishAndAdvance();
      };

      probeImg.src = source.url;
    };

    probeAt(0);

    return () => {
      cancelled = true;
      cleanupProbe();
    };
  }, [
    applyResolvedHdImage,
    bgProbeStartIndex,
    cascade,
    cascadeSignature,
    hdResolved,
    hostname,
    offlineMode,
  ]);

  useEffect(() => {
    const notifyStatus = onStatusChangeRef.current;
    if (!notifyStatus) return;
    if (!effectiveUrl || !effectiveKind) {
      notifyStatus({ mode: 'monogram' });
    } else if (imageLoaded || Boolean(exhaustedLowResFallback)) {
      notifyStatus({
        mode: effectiveKind === 'custom' ? 'custom' : 'auto-image',
        activeUrl: effectiveUrl,
        sourceKind: effectiveKind,
      });
    }
  }, [effectiveUrl, effectiveKind, imageLoaded, exhaustedLowResFallback]);

  const isCustom = effectiveKind === 'custom';
  const effectiveLoaded = Boolean(exhaustedLowResFallback) || imageLoaded;

  const presentationState: FaviconPresentationState =
    !effectiveUrl || !effectiveKind
      ? 'monogram'
      : effectiveLoaded
        ? isDisplayingLowRes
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
        } flex items-center justify-center shrink-0 font-semibold tracking-tight leading-none select-none ${iconScaleClass}`}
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
    (activeLowRes?.isTiny ?? isTinyRaster) || isDisplayingLowRes;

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
          ? isDisplayingLowRes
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
      {/* Strictly centered monogram underlayer while image loads */}
      {!effectiveLoaded && (
        <span
          aria-hidden="true"
          className={`absolute inset-0 flex items-center justify-center font-semibold tracking-tight leading-none ${iconScaleClass}`}
          style={{
            color: embeddedInTile ? 'currentColor' : 'var(--text-primary)',
          }}
        >
          {monogram.initials}
        </span>
      )}

      <img
        ref={imgRef}
        key={renderedSrc}
        src={renderedSrc}
        alt=""
        aria-hidden="true"
        draggable={false}
        loading="eager"
        decoding="sync"
        referrerPolicy="no-referrer"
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
                effectiveLoaded ? 'opacity-100' : 'opacity-0 absolute inset-0'
              }`
        }
        onLoad={(e) => handleLoadedImage(e.currentTarget)}
        onError={handleImageFailure}
      />
    </div>
  );
};

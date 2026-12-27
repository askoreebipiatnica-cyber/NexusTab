import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  Check,
  ClipboardPaste,
  Download,
  Film,
  FolderOpen,
  Lock,
  Moon,
  Music,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Sun,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { createDefaultVideoLoaderConfig } from '../../state/defaultState';
import { formatText } from '../../i18n';
import { useStaticObstacleZone } from '../layout/DesktopDraggable';
import {
  createIdleVideoStatus,
  VideoDownloadErrorCode,
  VideoDownloadStatus,
} from '../../background/videoLoaderController';
import {
  cancelVideoLoaderDownload,
  clearVideoLoaderHistory,
  getVideoLoaderStatus,
  pauseVideoLoaderDownload,
  removeDownloadedHistoryFile,
  resumeVideoLoaderDownload,
  showDownloadedFile,
  startVideoLoaderDownload,
  subscribeVideoLoaderStatus,
} from '../../services/videoLoaderService';
import {
  detectMediaPlatform,
  humanBytes,
  sanitizeDownloadSubfolder,
} from '../../utils/videoLoaderParser';

const RING_SIZE = 188;
const RING_STROKE = 5;
const RING_RADIUS = (RING_SIZE - 28) / 2;
const RING_CENTER = RING_SIZE / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const PLATFORM_LABELS: Record<string, string> = {
  tiktok: 'TikTok',
  instagram: 'Instagram',
  youtube: 'YouTube',
  suno: 'Suno',
  vimeo: 'Vimeo',
  x: 'X',
  vk: 'VK',
  direct: 'Media',
  generic: 'VideoLoader',
};

function clampButtonPosition(
  x: number,
  y: number,
  btnWidth: number = 96,
  btnHeight: number = 44
): { x: number; y: number } {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const maxX = Math.max(12, vw - btnWidth - 12);
  const maxY = Math.max(12, vh - btnHeight - 12);
  return {
    x: Math.round(Math.max(12, Math.min(maxX, x))),
    y: Math.round(Math.max(12, Math.min(maxY, y))),
  };
}

/**
 * Generates subtle ember particles fanned behind the glowing arc head
 * matching the warm comet spark trail in the reference video.
 */
function buildEmberDots(progress: number): Array<{
  cx: number;
  cy: number;
  r: number;
  opacity: number;
}> {
  if (progress <= 1 || progress >= 100) return [];
  const headAngleDeg = -90 + (progress / 100) * 360;
  const dots: Array<{ cx: number; cy: number; r: number; opacity: number }> = [];
  for (let i = 1; i <= 16; i += 1) {
    const trailAngleDeg = headAngleDeg - i * 2.15;
    const rad = (trailAngleDeg * Math.PI) / 180;
    const radialJitter = ((i * 7) % 5) - 2; // deterministic spread around ring edge
    const rOuter = RING_RADIUS + radialJitter * 3.1;
    dots.push({
      cx: RING_CENTER + Math.cos(rad) * rOuter,
      cy: RING_CENTER + Math.sin(rad) * rOuter,
      r: i < 5 ? 1.75 : i < 10 ? 1.3 : 0.95,
      opacity: Math.max(0.08, 0.72 - i * 0.04),
    });
  }
  return dots;
}

export const VideoLoaderWidget: React.FC = () => {
  const { state, t, updateVideoLoaderConfig } = useApp();
  const cfg = state.videoLoader ?? createDefaultVideoLoaderConfig();
  const isEnabled = cfg.enabled !== false;
  const isDark = cfg.theme !== 'light';
  const isPinned = cfg.pinned !== false;

  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [urlInput, setUrlInput] = useState<string>('');
  const [folderDraft, setFolderDraft] = useState<string>(cfg.downloadFolder);
  const [status, setStatus] = useState<VideoDownloadStatus>(() =>
    createIdleVideoStatus()
  );
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);

  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const urlInputRef = useRef<HTMLInputElement | null>(null);
  const dragOriginRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const dragPosRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef<boolean>(false);
  const [viewportTick, setViewportTick] = useState<number>(0);

  // Re-clamp custom button position smoothly when browser window resizes
  useEffect(() => {
    const onResize = () => setViewportTick((v) => v + 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Sync draft when external settings modal changes folder
  useEffect(() => {
    setFolderDraft(cfg.downloadFolder);
  }, [cfg.downloadFolder]);

  // Register bottom-left VideoLoader capsule as static collision obstacle when enabled & pinned
  useStaticObstacleZone(
    'static-videoloader-button',
    buttonRef,
    isEnabled && isPinned && !cfg.position
  );

  // Hydrate initial status & listen for service worker status broadcasts
  useEffect(() => {
    if (!isEnabled) return;
    let mounted = true;
    void getVideoLoaderStatus().then((initial) => {
      if (mounted) setStatus(initial);
    });
    const unsubscribe = subscribeVideoLoaderStatus((next) => {
      if (mounted) setStatus(next);
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [isEnabled]);

  // Poll Chrome download progress while fetching or downloading
  useEffect(() => {
    if (status.phase !== 'fetching' && status.phase !== 'downloading') return;
    let active = true;
    const timer = window.setInterval(() => {
      void getVideoLoaderStatus().then((next) => {
        if (!active) return;
        setStatus((prev) =>
          next.updatedAt >= prev.updatedAt ? next : prev
        );
      });
    }, 650);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [status.phase]);

  // Focus URL input when opened to idle view
  useEffect(() => {
    if (isOpen && !settingsOpen) {
      const id = window.setTimeout(() => urlInputRef.current?.focus(), 60);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [isOpen, settingsOpen]);

  // Escape closes settings sheet first, then panel
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (settingsOpen) setSettingsOpen(false);
        else setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, settingsOpen]);

  const errorMessage = useCallback(
    (code: VideoDownloadErrorCode | null): string => {
      switch (code) {
        case 'BAD_URL':
          return t.videoLoader.errBadUrl;
        case 'PLAYLIST':
          return t.videoLoader.errPlaylist;
        case 'NO_DIRECT_FILE':
          return t.videoLoader.errNoDirect;
        case 'SITE_TIMEOUT':
          return t.videoLoader.errTimeout;
        case 'HELPER_FAILED':
          return t.videoLoader.errHelper;
        case 'UNAVAILABLE':
          return t.videoLoader.errUnavailable;
        case 'CANCELLED':
          return '';
        default:
          return t.videoLoader.errFailed;
      }
    },
    [t.videoLoader]
  );

  const handleStartDownload = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      const target = urlInput.trim();
      if (!target) {
        urlInputRef.current?.focus();
        return;
      }
      setSettingsOpen(false);
      const platform = detectMediaPlatform(
        /^[a-z]+:\/\//i.test(target) ? target : `https://${target}`
      );
      setStatus((prev) => ({
        ...prev,
        phase: 'fetching',
        progress: 8,
        platform,
        errorCode: null,
        errorDetail: undefined,
      }));
      const cleanFolder = sanitizeDownloadSubfolder(folderDraft);
      const res = await startVideoLoaderDownload({
        url: target,
        folder: cleanFolder,
        saveAs: cfg.saveAs,
      });
      setStatus(res);
    },
    [cfg.saveAs, folderDraft, urlInput]
  );

  const handlePasteClipboard = useCallback(async () => {
    try {
      const text = await navigator.clipboard?.readText?.();
      if (text && text.trim()) {
        setUrlInput(text.trim());
        urlInputRef.current?.focus();
      }
    } catch {
      urlInputRef.current?.focus();
    }
  }, []);

  const handleTogglePauseResume = useCallback(async () => {
    if (status.phase === 'downloading') {
      const next = await pauseVideoLoaderDownload();
      if (next) setStatus(next);
    } else if (status.phase === 'paused') {
      const next = await resumeVideoLoaderDownload();
      if (next) setStatus(next);
    } else if (status.phase === 'fetching') {
      const next = await cancelVideoLoaderDownload();
      if (next) setStatus(next);
    }
  }, [status.phase]);

  const handleCancel = useCallback(async () => {
    const next = await cancelVideoLoaderDownload();
    if (next) setStatus(next);
  }, []);

  const handleSaveFolder = useCallback(() => {
    const clean = sanitizeDownloadSubfolder(folderDraft);
    setFolderDraft(clean);
    updateVideoLoaderConfig({ downloadFolder: clean });
  }, [folderDraft, updateVideoLoaderConfig]);

  // Dragging handlers when button is unlocked (pinned === false)
  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (isPinned || e.button !== 0) return;
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragOriginRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: rect.left,
      originY: rect.top,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragOriginRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    d.moved = true;
    setIsDragging(true);
    const rect = buttonRef.current?.getBoundingClientRect();
    const clamped = clampButtonPosition(
      d.originX + dx,
      d.originY + dy,
      rect?.width || 96,
      rect?.height || 44
    );
    dragPosRef.current = clamped;
    setDragPos(clamped);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragOriginRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    dragOriginRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    const finalPos = dragPosRef.current;
    if (d.moved && finalPos) {
      suppressClickRef.current = true;
      updateVideoLoaderConfig({ position: finalPos });
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 80);
    }
    dragPosRef.current = null;
    setIsDragging(false);
    setDragPos(null);
  };

  const isBusy = status.phase === 'fetching' || status.phase === 'downloading';
  const isPaused = status.phase === 'paused';
  const isCompleted = status.phase === 'completed';
  const isError = status.phase === 'error';

  const pct = isCompleted
    ? 100
    : Math.max(0, Math.min(99, Math.round(status.progress || 0)));
  const dashOffset = RING_CIRCUMFERENCE * (1 - pct / 100);
  const headAngleRad = ((-90 + (pct / 100) * 360) * Math.PI) / 180;
  const headX = RING_CENTER + Math.cos(headAngleRad) * RING_RADIUS;
  const headY = RING_CENTER + Math.sin(headAngleRad) * RING_RADIUS;
  const emberDots = useMemo(() => buildEmberDots(pct), [pct]);

  const activePlatform =
    urlInput.trim() && status.phase === 'idle'
      ? detectMediaPlatform(
          /^[a-z]+:\/\//i.test(urlInput.trim())
            ? urlInput.trim()
            : `https://${urlInput.trim()}`
        )
      : status.platform;
  const isAudioPlatform = activePlatform === 'suno';

  const headerTitle =
    status.title && status.phase !== 'idle'
      ? status.title
      : activePlatform !== 'generic' && activePlatform !== 'direct'
        ? PLATFORM_LABELS[activePlatform]
        : t.videoLoader.title;

  const subtitle = (() => {
    switch (status.phase) {
      case 'fetching':
        return t.videoLoader.subtitleFetching;
      case 'downloading': {
        const rec = humanBytes(status.bytesReceived);
        const tot = humanBytes(status.totalBytes);
        return rec && tot
          ? formatText(t.videoLoader.subtitleDownloading, {
              received: rec,
              total: tot,
            })
          : t.videoLoader.subtitleDownloadingUnknown;
      }
      case 'paused':
        return t.videoLoader.subtitlePaused;
      case 'completed': {
        const tot = humanBytes(status.totalBytes);
        return tot
          ? formatText(t.videoLoader.subtitleCompleted, { total: tot })
          : t.videoLoader.subtitleCompletedSimple;
      }
      case 'error':
        return errorMessage(status.errorCode) || t.videoLoader.statusError;
      default:
        return t.videoLoader.subtitleReady;
    }
  })();

  const centerStatusLabel = (() => {
    switch (status.phase) {
      case 'fetching':
        return t.videoLoader.statusFetching;
      case 'downloading':
        return t.videoLoader.statusDownloading;
      case 'paused':
        return t.videoLoader.statusPaused;
      case 'completed':
        return t.videoLoader.statusCompleted;
      case 'error':
        return t.videoLoader.statusError;
      default:
        return t.videoLoader.statusReady;
    }
  })();

  const rawPos = dragPos ?? cfg.position;
  const activePos = useMemo(() => {
    void viewportTick;
    return rawPos ? clampButtonPosition(rawPos.x, rawPos.y, 108, 44) : null;
  }, [rawPos, viewportTick]);

  if (!isEnabled) return null;

  // Determine button & popover coordinates (default: bottom-left opposite Radio!)
  const wrapperStyle: React.CSSProperties = activePos
    ? { left: `${activePos.x}px`, top: `${activePos.y}px` }
    : { left: '16px', bottom: '16px' };

  const popoverAlignRight =
    activePos && typeof window !== 'undefined'
      ? activePos.x > window.innerWidth / 2
      : false;
  const popoverOpenDown = activePos ? activePos.y < 430 : false;

  // Matte obsidian dark (reference video) vs warm matte ceramic light
  const cardBg = isDark
    ? 'linear-gradient(165deg, #171513 0%, #0E0D0C 52%, #0B0A09 100%)'
    : 'linear-gradient(165deg, #FAF8F5 0%, #F2EEE9 55%, #ECE6DE 100%)';
  const cardBorder = isDark
    ? 'rgba(255, 255, 255, 0.11)'
    : 'rgba(24, 21, 18, 0.12)';
  const cardShadow = isDark
    ? '0 26px 70px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.10)'
    : '0 22px 60px rgba(28, 22, 16, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.9)';
  const textMain = isDark ? '#F5F3F0' : '#191614';
  const textMuted = isDark ? 'rgba(245, 243, 240, 0.56)' : 'rgba(25, 22, 20, 0.62)';
  const accentText = isDark ? '#FF8A45' : '#C2410C';
  const errorText = isDark ? '#FF7557' : '#C2410C';
  const tileBg = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(25, 22, 20, 0.07)';
  const tileBorder = isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(25, 22, 20, 0.11)';
  const trackStroke = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(25, 22, 20, 0.10)';
  const inputBg = isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(255, 255, 255, 0.85)';

  return (
    <div
      className="fixed z-30 select-none"
      style={wrapperStyle}
      data-testid="videoloader-root"
      data-videoloader-pinned={isPinned ? 'true' : 'false'}
    >
      {isOpen && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={t.videoLoader.title}
          data-testid="videoloader-panel"
          data-videoloader-theme={isDark ? 'dark' : 'light'}
          style={{
            background: cardBg,
            borderColor: cardBorder,
            boxShadow: cardShadow,
            color: textMain,
            position: 'absolute',
            ...(popoverOpenDown ? { top: '54px' } : { bottom: '54px' }),
            ...(popoverAlignRight ? { right: 0 } : { left: 0 }),
          }}
          className="w-[352px] rounded-[28px] border p-5 overflow-hidden relative"
        >
          {/* Ambient warm amber glow radiating from active progress ring */}
          <div
            aria-hidden="true"
            style={{
              background:
                pct > 0 || isCompleted
                  ? isDark
                    ? 'radial-gradient(circle at 58% 48%, rgba(255, 92, 28, 0.22) 0%, rgba(255, 92, 28, 0.05) 42%, transparent 72%)'
                    : 'radial-gradient(circle at 58% 48%, rgba(255, 92, 28, 0.16) 0%, rgba(255, 92, 28, 0.04) 44%, transparent 72%)'
                  : 'none',
            }}
            className="pointer-events-none absolute inset-0 transition-opacity duration-500"
          />

          <div className="relative z-10 flex flex-col">
            {/* Header Row (Top-left icon + title/subtitle + right Pause/Close button) */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="flex flex-col items-center gap-2 shrink-0">
                  <div
                    style={{
                      backgroundColor: tileBg,
                      borderColor: tileBorder,
                    }}
                    className="w-11 h-11 rounded-[14px] border flex items-center justify-center"
                  >
                    {isAudioPlatform ? (
                      <Music className="w-5 h-5" style={{ color: textMain }} />
                    ) : (
                      <Film className="w-5 h-5" style={{ color: textMain }} />
                    )}
                  </div>

                  {/* Settings button positioned directly beneath the top-left media icon */}
                  <button
                    type="button"
                    data-testid="videoloader-settings-toggle"
                    aria-label={t.videoLoader.settingsAria}
                    aria-expanded={settingsOpen}
                    onClick={() => setSettingsOpen((prev) => !prev)}
                    style={{
                      backgroundColor: settingsOpen
                        ? 'rgba(255, 98, 36, 0.22)'
                        : tileBg,
                      borderColor: settingsOpen
                        ? 'rgba(255, 112, 48, 0.55)'
                        : tileBorder,
                      color: settingsOpen ? accentText : textMuted,
                    }}
                    className="w-8 h-8 rounded-[10px] border flex items-center justify-center transition-colors hover:brightness-110 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF6B2B]"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                </div>

                <div className="min-w-0 pt-0.5">
                  <div className="text-[15px] font-semibold leading-tight truncate">
                    {headerTitle}
                  </div>
                  <div
                    className="text-[11.5px] mt-1 leading-snug line-clamp-2"
                    style={{ color: isError ? errorText : textMuted }}
                    data-testid="videoloader-subtitle"
                  >
                    {subtitle}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {(isBusy || isPaused) && (
                  <button
                    type="button"
                    data-testid="videoloader-pause-button"
                    aria-label={
                      isPaused
                        ? t.videoLoader.resumeAria
                        : status.phase === 'fetching'
                          ? t.videoLoader.cancelAria
                          : t.videoLoader.pauseAria
                    }
                    onClick={() => void handleTogglePauseResume()}
                    style={{
                      backgroundColor: tileBg,
                      borderColor: tileBorder,
                      color: textMain,
                    }}
                    className="w-9 h-9 rounded-full border flex items-center justify-center hover:brightness-110 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF6B2B]"
                  >
                    {isPaused ? (
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    ) : status.phase === 'fetching' ? (
                      <X className="w-4 h-4" />
                    ) : (
                      <Pause className="w-3.5 h-3.5 fill-current" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  data-testid="videoloader-close-button"
                  aria-label={t.videoLoader.closeAria}
                  onClick={() => {
                    setSettingsOpen(false);
                    setIsOpen(false);
                  }}
                  style={{
                    backgroundColor: tileBg,
                    borderColor: tileBorder,
                    color: textMuted,
                  }}
                  className="w-9 h-9 rounded-full border flex items-center justify-center hover:brightness-110 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FF6B2B]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Settings Panel OR Main Progress Ring */}
            {settingsOpen ? (
              <div
                data-testid="videoloader-settings-panel"
                className="mt-2 space-y-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[13px]">
                    {t.videoLoader.settingsTitle}
                  </span>
                  <span className="text-[10.5px]" style={{ color: textMuted }}>
                    {status.helperUp
                      ? t.videoLoader.helperOnline
                      : t.videoLoader.helperOptional}
                  </span>
                </div>

                {/* Download Directory / Folder Selection */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="vl-folder-input"
                    className="block text-[11px] font-medium"
                    style={{ color: textMuted }}
                  >
                    {t.videoLoader.folderLabel}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      id="vl-folder-input"
                      data-testid="videoloader-folder-input"
                      type="text"
                      value={folderDraft}
                      onChange={(e) => setFolderDraft(e.target.value)}
                      onBlur={handleSaveFolder}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveFolder();
                      }}
                      placeholder={t.videoLoader.folderPlaceholder}
                      style={{
                        backgroundColor: inputBg,
                        borderColor: tileBorder,
                        color: textMain,
                      }}
                      className="flex-1 h-8 px-2.5 rounded-xl border text-xs outline-none focus:border-[#FF6B2B]"
                    />
                    <button
                      type="button"
                      onClick={handleSaveFolder}
                      aria-label={t.videoLoader.settingsTitle}
                      style={{
                        backgroundColor: 'rgba(255, 98, 36, 0.2)',
                        borderColor: 'rgba(255, 112, 48, 0.45)',
                        color: accentText,
                      }}
                      className="h-8 px-2.5 rounded-xl border flex items-center justify-center cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <label className="flex items-start gap-2 pt-0.5 cursor-pointer">
                    <input
                      type="checkbox"
                      data-testid="videoloader-saveas-toggle"
                      checked={cfg.saveAs}
                      onChange={(e) =>
                        updateVideoLoaderConfig({ saveAs: e.target.checked })
                      }
                      className="mt-0.5 accent-[#FF6B2B] cursor-pointer"
                    />
                    <span className="leading-snug">
                      <span className="block font-medium">
                        {t.videoLoader.saveAsLabel}
                      </span>
                      <span className="text-[10.5px]" style={{ color: textMuted }}>
                        {t.videoLoader.saveAsHint}
                      </span>
                    </span>
                  </label>
                </div>

                {/* Dark / Light Theme Switcher */}
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-medium" style={{ color: textMuted }}>
                    {t.videoLoader.themeLabel}
                  </span>
                  <div
                    style={{ backgroundColor: inputBg, borderColor: tileBorder }}
                    className="grid grid-cols-2 gap-1 p-1 rounded-xl border"
                  >
                    <button
                      type="button"
                      data-testid="videoloader-theme-dark"
                      onClick={() => updateVideoLoaderConfig({ theme: 'dark' })}
                      style={{
                        backgroundColor: isDark ? 'rgba(255, 98, 36, 0.25)' : 'transparent',
                        color: isDark ? '#FF9452' : textMuted,
                      }}
                      className="h-7 rounded-lg inline-flex items-center justify-center gap-1.5 text-[11px] font-medium cursor-pointer transition-colors"
                    >
                      <Moon className="w-3.5 h-3.5" />
                      <span>{t.videoLoader.themeDark}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="videoloader-theme-light"
                      onClick={() => updateVideoLoaderConfig({ theme: 'light' })}
                      style={{
                        backgroundColor: !isDark ? 'rgba(255, 98, 36, 0.16)' : 'transparent',
                        color: !isDark ? '#D9480F' : textMuted,
                      }}
                      className="h-7 rounded-lg inline-flex items-center justify-center gap-1.5 text-[11px] font-medium cursor-pointer transition-colors"
                    >
                      <Sun className="w-3.5 h-3.5" />
                      <span>{t.videoLoader.themeLight}</span>
                    </button>
                  </div>
                </div>

                {/* Pin / Unlock Button Position */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="videoloader-pin-toggle"
                    onClick={() => updateVideoLoaderConfig({ pinned: !isPinned })}
                    style={{
                      backgroundColor: tileBg,
                      borderColor: tileBorder,
                      color: textMain,
                    }}
                    className="flex-1 h-8 px-2.5 rounded-xl border inline-flex items-center justify-center gap-1.5 text-[11px] font-medium cursor-pointer hover:brightness-110"
                  >
                    {isPinned ? (
                      <Lock className="w-3.5 h-3.5" style={{ color: accentText }} />
                    ) : (
                      <Unlock className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isPinned
                        ? t.videoLoader.pinnedState
                        : t.videoLoader.movableState}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateVideoLoaderConfig({ position: null })}
                    style={{
                      backgroundColor: tileBg,
                      borderColor: tileBorder,
                      color: textMuted,
                    }}
                    className="h-8 px-2.5 rounded-xl border inline-flex items-center justify-center gap-1 text-[11px] cursor-pointer hover:brightness-110"
                    title={t.videoLoader.resetPositionBtn}
                    aria-label={t.videoLoader.resetPositionBtn}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Recent History */}
                {status.history.length > 0 && (
                  <div
                    className="pt-2 border-t space-y-1.5"
                    style={{ borderColor: tileBorder }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium" style={{ color: textMuted }}>
                        {t.videoLoader.historyTitle}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void clearVideoLoaderHistory().then((ok) => {
                            if (ok) setStatus((prev) => ({ ...prev, history: [] }));
                          });
                        }}
                        className="text-[10.5px] cursor-pointer hover:underline"
                        style={{ color: accentText }}
                      >
                        {t.videoLoader.clearHistoryBtn}
                      </button>
                    </div>
                    <div className="max-h-24 overflow-y-auto space-y-1 pr-0.5">
                      {status.history.slice(0, 5).map((entry) => (
                        <div
                          key={entry.downloadId}
                          style={{ backgroundColor: inputBg }}
                          className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg text-[11px]"
                        >
                          <span className="truncate flex-1">{entry.filename}</span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label={t.videoLoader.showItemAria}
                              onClick={() => void showDownloadedFile(entry.downloadId)}
                              className="p-0.5 cursor-pointer hover:text-[#FF8742]"
                            >
                              <FolderOpen className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={t.videoLoader.removeFileAria}
                              onClick={() => {
                                void removeDownloadedHistoryFile(entry.downloadId).then(
                                  (next) => {
                                    if (next) {
                                      setStatus((prev) => ({
                                        ...prev,
                                        history: next,
                                      }));
                                    }
                                  }
                                );
                              }}
                              className="p-0.5 cursor-pointer hover:text-rose-400"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      setSettingsOpen(false);
                      updateVideoLoaderConfig({ enabled: false });
                    }}
                    className="text-[11px] font-medium text-rose-400 hover:underline cursor-pointer"
                  >
                    {t.videoLoader.hideModuleBtn}
                  </button>
                </div>
              </div>
            ) : (
              /* Center Molten-Amber Progress Ring (matching attached video 00:00 -> 00:08) */
              <div className="flex flex-col items-center justify-center my-1">
                <div
                  className="relative flex items-center justify-center"
                  style={{ width: `${RING_SIZE}px`, height: `${RING_SIZE}px` }}
                >
                  <svg
                    width={RING_SIZE}
                    height={RING_SIZE}
                    viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="vl-ember-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#FF3D00" />
                        <stop offset="60%" stopColor="#FF7A24" />
                        <stop offset="100%" stopColor="#FFD07B" />
                      </linearGradient>
                      <filter id="vl-ember-glow" x="-40%" y="-40%" width="180%" height="180%">
                        <feGaussianBlur stdDeviation="4.5" result="blur" />
                        <feMerge>
                          <feMergeNode in="blur" />
                          <feMergeNode in="SourceGraphic" />
                        </feMerge>
                      </filter>
                    </defs>

                    {/* Base recessed track */}
                    <circle
                      cx={RING_CENTER}
                      cy={RING_CENTER}
                      r={RING_RADIUS}
                      fill="none"
                      stroke={trackStroke}
                      strokeWidth={RING_STROKE}
                    />

                    {/* Completed concentric subtle glow ring (video frame 00:07) */}
                    {isCompleted && (
                      <circle
                        cx={RING_CENTER}
                        cy={RING_CENTER}
                        r={RING_RADIUS - 14}
                        fill="rgba(255, 92, 28, 0.08)"
                        stroke="rgba(255, 118, 48, 0.25)"
                        strokeWidth={1.5}
                      />
                    )}

                    {/* Active fiery progress arc */}
                    {pct > 0 && (
                      <circle
                        cx={RING_CENTER}
                        cy={RING_CENTER}
                        r={RING_RADIUS}
                        fill="none"
                        stroke="url(#vl-ember-grad)"
                        strokeWidth={isCompleted ? RING_STROKE + 1 : RING_STROKE}
                        strokeLinecap="round"
                        strokeDasharray={RING_CIRCUMFERENCE}
                        strokeDashoffset={dashOffset}
                        transform={`rotate(-90 ${RING_CENTER} ${RING_CENTER})`}
                        filter="url(#vl-ember-glow)"
                        style={{ transition: 'stroke-dashoffset 280ms ease-out' }}
                        className="motion-reduce:transition-none"
                      />
                    )}

                    {/* Trailing dotted ember particles behind arc head */}
                    {!isCompleted &&
                      emberDots.map((dot, idx) => (
                        <circle
                          key={idx}
                          cx={dot.cx}
                          cy={dot.cy}
                          r={dot.r}
                          fill="#FF9844"
                          opacity={dot.opacity}
                        />
                      ))}

                    {/* Glowing comet head dot */}
                    {pct > 0 && !isCompleted && (
                      <g filter="url(#vl-ember-glow)">
                        <circle cx={headX} cy={headY} r={5.2} fill="#FF9C47" opacity={0.55} />
                        <circle cx={headX} cy={headY} r={2.8} fill="#FFF4DE" />
                      </g>
                    )}
                  </svg>

                  {/* Center Readout: Percentage OR Checkmark at 100% */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    {isCompleted ? (
                      <div
                        data-testid="videoloader-done-check"
                        style={{
                          backgroundColor: isDark
                            ? 'rgba(255, 92, 28, 0.20)'
                            : 'rgba(255, 92, 28, 0.14)',
                          borderColor: 'rgba(255, 118, 48, 0.55)',
                          boxShadow: '0 0 28px rgba(255, 92, 28, 0.35)',
                        }}
                        className="w-16 h-16 rounded-full border flex items-center justify-center"
                      >
                        <Check
                          className="w-7 h-7"
                          strokeWidth={2.5}
                          style={{ color: isDark ? '#FFF2E8' : '#C2410C' }}
                        />
                      </div>
                    ) : (
                      <>
                        <div className="flex items-baseline leading-none">
                          <span
                            data-testid="videoloader-percent"
                            className="text-[42px] font-semibold tracking-tight tabular-nums"
                            style={{ color: textMain }}
                          >
                            {pct}
                          </span>
                          <span
                            className="text-base font-medium ml-0.5 tabular-nums"
                            style={{ color: textMuted }}
                          >
                            %
                          </span>
                        </div>
                        <span
                          data-testid="videoloader-status-label"
                          className="text-[11.5px] font-medium mt-1.5"
                          style={{ color: isError ? errorText : textMuted }}
                        >
                          {centerStatusLabel}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* Action button when completed (matching video frame 00:07 "Play film") */}
                {isCompleted && status.downloadId && (
                  <button
                    type="button"
                    data-testid="videoloader-show-file"
                    onClick={() => void showDownloadedFile(status.downloadId!)}
                    style={{
                      backgroundColor: 'rgba(255, 92, 28, 0.18)',
                      borderColor: 'rgba(255, 122, 56, 0.55)',
                      color: isDark ? '#FFF2E8' : '#9A3412',
                    }}
                    className="mb-2.5 h-8 px-4 rounded-full border inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer hover:brightness-110 transition-all"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>{t.videoLoader.showFileBtn}</span>
                  </button>
                )}

                {/* Bottom URL Input Bar (NO fps / NO left counters per annotated screenshots!) */}
                <form
                  onSubmit={handleStartDownload}
                  style={{
                    backgroundColor: inputBg,
                    borderColor: isError
                      ? 'rgba(255, 95, 70, 0.55)'
                      : tileBorder,
                  }}
                  className="w-full h-11 rounded-2xl border pl-3 pr-1.5 flex items-center gap-2 transition-colors focus-within:border-[#FF6B2B]"
                >
                  <label
                    htmlFor="vl-url-input"
                    className="text-[11.5px] font-semibold tracking-wide shrink-0"
                    style={{ color: accentText }}
                  >
                    {t.videoLoader.urlLabel}
                  </label>
                  <input
                    ref={urlInputRef}
                    id="vl-url-input"
                    data-testid="videoloader-url-input"
                    type="text"
                    value={urlInput}
                    onChange={(e) => {
                      setUrlInput(e.target.value);
                      if (status.phase === 'error' || status.phase === 'completed') {
                        setStatus((prev) => ({
                          ...prev,
                          phase: 'idle',
                          progress: 0,
                          errorCode: null,
                        }));
                      }
                    }}
                    placeholder={t.videoLoader.urlPlaceholder}
                    className={`flex-1 min-w-0 bg-transparent text-xs outline-none ${isDark ? 'placeholder:opacity-50' : 'placeholder:opacity-65'}`}
                    style={{ color: textMain }}
                  />
                  {urlInput ? (
                    <button
                      type="button"
                      onClick={() => {
                        setUrlInput('');
                        if (isBusy) void handleCancel();
                        else {
                          setStatus((prev) => ({
                            ...prev,
                            phase: 'idle',
                            progress: 0,
                            errorCode: null,
                          }));
                        }
                      }}
                      aria-label={t.videoLoader.clearAria}
                      className="w-7 h-7 rounded-lg flex items-center justify-center opacity-60 hover:opacity-100 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handlePasteClipboard()}
                      aria-label={t.videoLoader.pasteAria}
                      className="w-7 h-7 rounded-lg flex items-center justify-center opacity-60 hover:opacity-100 cursor-pointer shrink-0"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="submit"
                    data-testid="videoloader-submit-button"
                    aria-label={t.videoLoader.downloadBtn}
                    disabled={isBusy}
                    style={{
                      background:
                        'linear-gradient(135deg, #FF4D12 0%, #FF822E 100%)',
                      color: '#FFFFFF',
                      boxShadow: '0 4px 14px rgba(255, 90, 24, 0.35)',
                    }}
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 cursor-pointer hover:brightness-110 active:scale-95 transition-all disabled:opacity-50"
                  >
                    <ArrowDown className="w-4 h-4" strokeWidth={2.5} />
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Compact VIDEO Toggle Capsule on Opposite Side of RADIO (default bottom-left) */}
      <button
        ref={buttonRef}
        type="button"
        data-testid="videoloader-toggle-button"
        data-videoloader-open={isOpen ? 'true' : 'false'}
        aria-expanded={isOpen}
        aria-label={t.videoLoader.buttonAria}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClick={() => {
          if (suppressClickRef.current) return;
          setIsOpen((prev) => !prev);
          setSettingsOpen(false);
        }}
        style={{
          backgroundColor:
            isOpen || isBusy || isCompleted
              ? 'color-mix(in srgb, #FF6B2B 20%, var(--surface-card))'
              : 'var(--surface-card)',
          borderColor:
            isOpen || isBusy || isCompleted ? '#FF6B2B' : 'var(--border-subtle)',
          color: 'var(--text-primary)',
          boxShadow: 'var(--panel-shadow)',
          backdropFilter: 'blur(22px) saturate(180%)',
          WebkitBackdropFilter: 'blur(22px) saturate(180%)',
          cursor: isDragging ? 'grabbing' : !isPinned ? 'grab' : 'pointer',
          touchAction: 'none',
        }}
        className="h-11 px-3.5 rounded-[18px] border inline-flex items-center gap-2 text-xs font-semibold tracking-tight transition-transform duration-150 hover:scale-[1.03] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[#FF6B2B] whitespace-nowrap"
      >
        {isBusy && (
          <span
            aria-hidden="true"
            className="w-2 h-2 rounded-full bg-[#FF6B2B] shrink-0 shadow-[0_0_8px_rgba(255,107,43,0.8)] animate-pulse motion-reduce:animate-none"
          />
        )}
        <Download
          className="w-3.5 h-3.5 shrink-0"
          style={{ color: isOpen || isBusy || isCompleted ? '#FF7A2F' : undefined }}
        />
        <span>{isBusy ? `${pct}%` : t.videoLoader.buttonLabel}</span>
      </button>
    </div>
  );
};

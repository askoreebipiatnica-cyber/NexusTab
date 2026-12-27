import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ClipboardPaste,
  Download,
  Film,
  FolderOpen,
  Music,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { createDefaultVideoLoaderConfig } from '../../state/defaultState';
import { resolveAccentTokens } from '../../themes/themes';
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
  isVideoLoaderExtensionRuntime,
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
} from '../../utils/videoLoaderParser';
import {
  openDownloadFolderSettings,
  resolveEffectiveDownloadFolder,
} from '../../utils/folderPicker';
import { ProgressRing } from './ProgressRing';

const RING_SIZE = 188;
const RING_STROKE = 5;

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

function parseHexRgb(hex: string): [number, number, number] {
  const cleaned = String(hex || '').trim().replace(/^#/, '');
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return [56, 189, 248];
  }
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function mixHex(baseHex: string, targetHex: string, amount: number): string {
  const [r1, g1, b1] = parseHexRgb(baseHex);
  const [r2, g2, b2] = parseHexRgb(targetHex);
  const t = Math.max(0, Math.min(1, amount));
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHexRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function isSameStatusSnapshot(
  prev: VideoDownloadStatus,
  next: VideoDownloadStatus
): boolean {
  return (
    prev.phase === next.phase &&
    prev.progress === next.progress &&
    prev.bytesReceived === next.bytesReceived &&
    prev.totalBytes === next.totalBytes &&
    prev.filename === next.filename &&
    prev.title === next.title &&
    prev.platform === next.platform &&
    prev.downloadId === next.downloadId &&
    prev.errorCode === next.errorCode &&
    prev.resolvedDownloadDir === next.resolvedDownloadDir &&
    prev.helperUp === next.helperUp &&
    prev.history.length === next.history.length &&
    (prev.history.length === 0 ||
      prev.history[0]?.downloadId === next.history[0]?.downloadId)
  );
}

export const VideoLoaderWidget: React.FC = () => {
  const { state, activeTheme, t, updateVideoLoaderConfig } = useApp();
  const cfg = state.videoLoader ?? createDefaultVideoLoaderConfig();
  const isEnabled = cfg.enabled !== false;
  const isPinned = cfg.pinned !== false;
  const isDark = activeTheme.contrast === 'dark';

  const accentTokens = useMemo(
    () =>
      resolveAccentTokens(
        activeTheme,
        state.settings.accentColor,
        state.settings.customAccentColor
      ),
    [activeTheme, state.settings.accentColor, state.settings.customAccentColor]
  );

  const ringStartHex = useMemo(
    () => mixHex(accentTokens.accent, isDark ? '#000000' : accentTokens.accentHover, isDark ? 0.12 : 0.18),
    [accentTokens.accent, accentTokens.accentHover, isDark]
  );
  const ringMidHex = accentTokens.accent;
  const ringEndHex = useMemo(
    () => mixHex(accentTokens.accent, '#FFFFFF', isDark ? 0.55 : 0.35),
    [accentTokens.accent, isDark]
  );
  const errorColor = isDark ? '#FF7A66' : '#DC2626';

  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [urlInput, setUrlInput] = useState<string>('');
  const [folderNotice, setFolderNotice] = useState<string>('');
  const [status, setStatus] = useState<VideoDownloadStatus>(() =>
    createIdleVideoStatus()
  );
  const [showCompletedCheck, setShowCompletedCheck] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [viewportTick, setViewportTick] = useState<number>(0);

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
  const actionLockRef = useRef<boolean>(false);

  // Throttle window resize clamping to animation frames
  useEffect(() => {
    let rafId = 0;
    const onResize = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        setViewportTick((v) => v + 1);
      });
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Register bottom-left VideoLoader capsule as static collision obstacle when enabled & pinned
  useStaticObstacleZone(
    'static-videoloader-button',
    buttonRef,
    isEnabled && isPinned && !cfg.position
  );

  // Hydrate initial status & listen for service worker broadcasts
  useEffect(() => {
    if (!isEnabled || !isVideoLoaderExtensionRuntime()) return;
    let mounted = true;
    void getVideoLoaderStatus().then((initial) => {
      if (mounted) {
        setStatus((prev) =>
          isSameStatusSnapshot(prev, initial) ? prev : initial
        );
      }
    });
    const unsubscribe = subscribeVideoLoaderStatus((next) => {
      if (mounted) {
        setStatus((prev) => (isSameStatusSnapshot(prev, next) ? prev : next));
      }
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [isEnabled]);

  // Poll Chrome download progress only while actively fetching or downloading inside extension
  useEffect(() => {
    if (
      !isVideoLoaderExtensionRuntime() ||
      (status.phase !== 'fetching' && status.phase !== 'downloading')
    ) {
      return;
    }
    let active = true;
    const timer = window.setInterval(() => {
      void getVideoLoaderStatus().then((next) => {
        if (!active) return;
        setStatus((prev) => {
          if (next.updatedAt < prev.updatedAt) return prev;
          return isSameStatusSnapshot(prev, next) ? prev : next;
        });
      });
    }, 80);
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
      if (actionLockRef.current) return;
      const target = urlInput.trim();
      if (!target) {
        urlInputRef.current?.focus();
        return;
      }
      actionLockRef.current = true;
      setSettingsOpen(false);
      setFolderNotice('');
      const platform = detectMediaPlatform(
        /^[a-z]+:\/\//i.test(target) ? target : `https://${target}`
      );
      setStatus((prev) => ({
        ...prev,
        phase: 'fetching',
        progress: 6,
        bytesReceived: 0,
        totalBytes: 0,
        platform,
        downloadId: null,
        errorCode: null,
        errorDetail: undefined,
        updatedAt: Date.now(),
      }));
      try {
        // Default after install uses "NexusTab"; once the user changes the folder
        // via settings (downloadFolder === ''), pass '' so files save directly into
        // the exact chosen directory without adding a "NexusTab" subfolder.
        const effectiveFolder = resolveEffectiveDownloadFolder(cfg.downloadFolder);
        const res = await startVideoLoaderDownload({
          url: target,
          folder: effectiveFolder,
        });
        setStatus(res);
      } finally {
        actionLockRef.current = false;
      }
    },
    [urlInput, cfg.downloadFolder]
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
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    try {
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
    } finally {
      actionLockRef.current = false;
    }
  }, [status.phase]);

  const handleCancel = useCallback(async () => {
    if (actionLockRef.current) return;
    actionLockRef.current = true;
    try {
      const next = await cancelVideoLoaderDownload();
      if (next) setStatus(next);
    } finally {
      actionLockRef.current = false;
    }
  }, []);

  const handlePickDownloadFolder = useCallback(() => {
    setFolderNotice('');
    // Switch out of the default "NexusTab" subfolder so future downloads go
    // directly into the exact folder selected by the user without "NexusTab".
    if (cfg.downloadFolder !== '') {
      updateVideoLoaderConfig({ downloadFolder: '' });
    }
    setStatus((prev) =>
      prev.resolvedDownloadDir ? { ...prev, resolvedDownloadDir: undefined } : prev
    );
    const result = openDownloadFolderSettings();
    if (result === 'unavailable') {
      setFolderNotice(t.videoLoader.folderPickerUnavailable);
    }
  }, [cfg.downloadFolder, updateVideoLoaderConfig, t.videoLoader.folderPickerUnavailable]);

  // Dragging handlers when button is unlocked via Extension Settings
  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (isPinned || e.button !== 0 || !e.isPrimary) return;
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
      // Ignore if pointer capture already released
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

  useEffect(() => {
    if (status.phase !== 'completed') {
      setShowCompletedCheck(false);
    }
  }, [status.phase]);

  const handleSweepComplete = useCallback(() => {
    setShowCompletedCheck(true);
  }, []);

  const showCheck = isCompleted && showCompletedCheck;
  const ringTargetPct = isCompleted
    ? 100
    : isError || status.phase === 'idle'
      ? 0
      : Math.max(0, Math.min(99, status.progress || 0));
  const capsulePct = Math.max(0, Math.min(99, Math.round(status.progress || 0)));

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
        if (!showCompletedCheck) {
          return t.videoLoader.subtitleDownloadingUnknown;
        }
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

  const wrapperStyle: React.CSSProperties = activePos
    ? { left: `${activePos.x}px`, top: `${activePos.y}px` }
    : { left: '16px', bottom: '16px' };

  const popoverAlignRight =
    activePos && typeof window !== 'undefined'
      ? activePos.x > window.innerWidth / 2
      : false;
  const popoverOpenDown = activePos
    ? activePos.y < (settingsOpen ? 310 : 430)
    : false;

  const accentGlowSoft = hexToRgba(accentTokens.accent, isDark ? 0.24 : 0.16);
  const accentGlowFaint = hexToRgba(accentTokens.accent, isDark ? 0.06 : 0.04);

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
          data-videoloader-theme={activeTheme.id}
          style={{
            backgroundColor: 'var(--surface-modal)',
            borderColor: 'var(--border-subtle)',
            boxShadow: 'var(--panel-shadow)',
            color: 'var(--text-primary)',
            backdropFilter: 'blur(26px) saturate(180%)',
            WebkitBackdropFilter: 'blur(26px) saturate(180%)',
            position: 'absolute',
            ...(popoverOpenDown ? { top: '54px' } : { bottom: '54px' }),
            ...(popoverAlignRight ? { right: 0 } : { left: 0 }),
          }}
          className="w-[348px] rounded-[28px] border p-5 overflow-hidden relative"
        >
          {/* Ambient radial glow tinted with the active extension accent */}
          <div
            aria-hidden="true"
            style={{
              background:
                isBusy || isPaused || isCompleted
                  ? `radial-gradient(circle at 54% 48%, ${accentGlowSoft} 0%, ${accentGlowFaint} 44%, transparent 74%)`
                  : 'none',
            }}
            className="pointer-events-none absolute inset-0 transition-opacity duration-500 motion-reduce:transition-none"
          />

          <div className="relative z-10 flex flex-col">
            {/* Header Row */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="flex flex-col items-center gap-2 shrink-0">
                  <div
                    style={{
                      backgroundColor: 'var(--surface-input)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                    className="w-11 h-11 rounded-[14px] border flex items-center justify-center"
                  >
                    {isAudioPlatform ? (
                      <Music className="w-5 h-5" />
                    ) : (
                      <Film className="w-5 h-5" />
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
                        ? accentTokens.accentSoft
                        : 'var(--surface-input)',
                      borderColor: settingsOpen
                        ? accentTokens.accent
                        : 'var(--border-subtle)',
                      color: settingsOpen
                        ? accentTokens.accent
                        : 'var(--text-muted)',
                    }}
                    className="w-8 h-8 rounded-[10px] border flex items-center justify-center transition-colors hover:brightness-110 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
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
                    style={{ color: isError ? errorColor : 'var(--text-muted)' }}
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
                      backgroundColor: 'var(--surface-input)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                    className="w-9 h-9 rounded-full border flex items-center justify-center hover:brightness-110 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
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
                    backgroundColor: 'var(--surface-input)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-muted)',
                  }}
                  className="w-9 h-9 rounded-full border flex items-center justify-center hover:brightness-110 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Settings Panel OR Main Progress Ring */}
            {settingsOpen ? (
              <div
                data-testid="videoloader-settings-panel"
                className="mt-3 space-y-3 text-xs"
              >
                <div className="font-semibold text-[13px]">
                  {t.videoLoader.settingsTitle}
                </div>

                {/* Download Folder Selector — opens native browser download settings (zero folder-read permissions) */}
                <div className="space-y-1.5">
                  <div
                    className="block text-[11px] font-medium"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {t.videoLoader.folderLabel}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      data-testid="videoloader-pick-folder"
                      onClick={handlePickDownloadFolder}
                      title={t.videoLoader.pickFolderAria}
                      aria-label={t.videoLoader.pickFolderAria}
                      style={{
                        backgroundColor: 'var(--surface-input)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                      className="flex-1 min-w-0 h-10 px-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer hover:brightness-110 active:scale-[0.99] transition-all focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <FolderOpen
                          className="w-4 h-4 shrink-0"
                          style={{ color: accentTokens.accent }}
                        />
                        <span
                          className="truncate text-xs font-medium"
                          data-testid="videoloader-active-folder-label"
                        >
                          {cfg.downloadFolder ||
                            status.resolvedDownloadDir ||
                            t.videoLoader.folderSelectPrompt}
                        </span>
                      </span>
                      <span
                        style={{
                          backgroundColor: accentTokens.accentSoft,
                          color: accentTokens.accent,
                        }}
                        className="px-2 py-0.5 rounded-lg text-[10.5px] font-semibold shrink-0"
                      >
                        {t.videoLoader.pickFolderBtn}
                      </span>
                    </button>
                    {cfg.downloadFolder !== 'NexusTab' && (
                      <button
                        type="button"
                        data-testid="videoloader-reset-folder"
                        onClick={() => updateVideoLoaderConfig({ downloadFolder: 'NexusTab' })}
                        title={t.videoLoader.resetFolderAria}
                        aria-label={t.videoLoader.resetFolderAria}
                        style={{
                          backgroundColor: 'var(--surface-input)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-muted)',
                        }}
                        className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer hover:brightness-110 transition-all"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {folderNotice && (
                    <p
                      className="text-[10.5px] leading-snug"
                      style={{ color: errorColor }}
                      data-testid="videoloader-folder-notice"
                    >
                      {folderNotice}
                    </p>
                  )}
                </div>

                {/* Recent History */}
                {status.history.length > 0 && (
                  <div
                    className="pt-2.5 border-t space-y-1.5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="text-[11px] font-medium"
                        style={{ color: 'var(--text-muted)' }}
                      >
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
                        style={{ color: accentTokens.accent }}
                      >
                        {t.videoLoader.clearHistoryBtn}
                      </button>
                    </div>
                    <div className="max-h-24 overflow-y-auto space-y-1 pr-0.5">
                      {status.history.slice(0, 5).map((entry) => (
                        <div
                          key={entry.downloadId}
                          style={{ backgroundColor: 'var(--surface-input)' }}
                          className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg text-[11px]"
                        >
                          <span className="truncate flex-1">{entry.filename}</span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label={t.videoLoader.showItemAria}
                              onClick={() => void showDownloadedFile(entry.downloadId)}
                              className="p-0.5 cursor-pointer hover:opacity-80"
                              style={{ color: 'var(--text-secondary)' }}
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
                    data-testid="videoloader-hide-button"
                    onClick={() => {
                      setIsOpen(false);
                      setSettingsOpen(false);
                      updateVideoLoaderConfig({ enabled: false });
                    }}
                    className="text-[11px] font-medium hover:underline cursor-pointer"
                    style={{ color: errorColor }}
                  >
                    {t.videoLoader.hideModuleBtn}
                  </button>
                </div>
              </div>
            ) : (
              /* Center HiDPI 60fps Canvas Progress Ring synced with active Extension Theme */
              <div className="flex flex-col items-center justify-center my-1">
                <ProgressRing
                  phase={status.phase}
                  progress={ringTargetPct}
                  size={RING_SIZE}
                  strokeWidth={RING_STROKE}
                  isDark={isDark}
                  accentHex={accentTokens.accent}
                  ringStartHex={ringStartHex}
                  ringMidHex={ringMidHex}
                  ringEndHex={ringEndHex}
                  errorColor={errorColor}
                  statusLabel={centerStatusLabel}
                  downloadingLabel={t.videoLoader.statusDownloading}
                  showCompletedCheck={showCompletedCheck}
                  onSweepComplete={handleSweepComplete}
                />

                {/* Action button when completed */}
                {showCheck && status.downloadId && (
                  <button
                    type="button"
                    data-testid="videoloader-show-file"
                    onClick={() => void showDownloadedFile(status.downloadId!)}
                    style={{
                      backgroundColor: accentTokens.accentSoft,
                      borderColor: accentTokens.accent,
                      color: isDark ? 'var(--text-primary)' : accentTokens.accent,
                    }}
                    className="mb-2.5 h-8 px-4 rounded-full border inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer hover:brightness-110 transition-all"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>{t.videoLoader.showFileBtn}</span>
                  </button>
                )}

                {/* Bottom URL Input Bar */}
                <form
                  onSubmit={handleStartDownload}
                  style={{
                    backgroundColor: 'var(--surface-input)',
                    borderColor: isError ? errorColor : 'var(--border-subtle)',
                  }}
                  className="w-full h-11 rounded-2xl border pl-3 pr-1.5 flex items-center gap-2 transition-colors focus-within:border-[var(--accent)]"
                >
                  <label
                    htmlFor="vl-url-input"
                    className="text-[11.5px] font-semibold tracking-wide shrink-0"
                    style={{ color: accentTokens.accent }}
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
                    className="flex-1 min-w-0 bg-transparent text-xs outline-none placeholder:opacity-60"
                    style={{ color: 'var(--text-primary)' }}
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
                      background: `linear-gradient(135deg, ${ringStartHex} 0%, ${accentTokens.accent} 100%)`,
                      color: accentTokens.accentContrast,
                      boxShadow: `0 4px 14px ${hexToRgba(accentTokens.accent, 0.35)}`,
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
              ? accentTokens.accentSoft
              : 'var(--surface-card)',
          borderColor:
            isOpen || isBusy || isCompleted
              ? accentTokens.accent
              : 'var(--border-subtle)',
          color: 'var(--text-primary)',
          boxShadow: 'var(--panel-shadow)',
          backdropFilter: 'blur(22px) saturate(180%)',
          WebkitBackdropFilter: 'blur(22px) saturate(180%)',
          cursor: isDragging ? 'grabbing' : !isPinned ? 'grab' : 'pointer',
          touchAction: 'none',
        }}
        className="h-11 px-3.5 rounded-[18px] border inline-flex items-center gap-2 text-xs font-semibold tracking-tight transition-transform duration-150 hover:scale-[1.03] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[var(--accent)] whitespace-nowrap"
      >
        {isBusy && (
          <span
            aria-hidden="true"
            style={{
              backgroundColor: accentTokens.accent,
              boxShadow: `0 0 8px ${hexToRgba(accentTokens.accent, 0.8)}`,
            }}
            className="w-2 h-2 rounded-full shrink-0 animate-pulse motion-reduce:animate-none"
          />
        )}
        <Download
          className="w-3.5 h-3.5 shrink-0"
          style={{
            color:
              isOpen || isBusy || isCompleted ? accentTokens.accent : undefined,
          }}
        />
        <span>{isBusy ? `${capsulePct}%` : t.videoLoader.buttonLabel}</span>
      </button>
    </div>
  );
};

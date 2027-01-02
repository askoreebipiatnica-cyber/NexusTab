import React, { useEffect, useRef, useState } from 'react';
import { Shield, ShieldCheck } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { formatText } from '../../i18n';
import { isChromeExtensionEnv } from '../../platform/storage';
import { useStaticObstacleZone } from './DesktopDraggable';
import {
  disableLocalDpiProxy,
  enableLocalDpiProxy,
  getLocalProxyStatus,
  hasProxyPermission,
  LOCAL_PROXY_HOST,
  normalizeDpiProtocol,
  requestProxyPermission,
  sanitizeDpiPort,
} from '../../platform/proxyAdapter';

export const DpiToggleButton: React.FC = () => {
  const { state, t } = useApp();
  const { settings } = state;

  const showDpiButton = settings.showDpiButton !== false;
  const protocol = normalizeDpiProtocol(settings.dpiProxyProtocol, 'SOCKS5');
  const port = sanitizeDpiPort(settings.dpiProxyPort, 1080);

  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [isActive, setIsActive] = useState<boolean>(false);
  const [proxyPermGranted, setProxyPermGranted] = useState<boolean>(false);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [permissionNotice, setPermissionNotice] = useState<boolean>(false);
  const didSyncRef = useRef<boolean>(false);
  const noticeTimerRef = useRef<number | null>(null);

  // Register bottom-right DPI capsule as a static collision obstacle (14px gap)
  useStaticObstacleZone('static-dpi-button', buttonRef, showDpiButton);

  // Sync initial proxy state from browser settings on mount (never prompts for permissions)
  useEffect(() => {
    let mounted = true;
    void getLocalProxyStatus().then((status) => {
      if (!mounted) return;
      setIsActive(status.active);
      setProxyPermGranted(status.permissionGranted !== false);
      didSyncRef.current = true;
    });
    return () => {
      mounted = false;
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  // Re-apply local proxy rule seamlessly if user changes protocol/port while DPI is ON
  useEffect(() => {
    if (!didSyncRef.current || !isActive) return;
    let cancelled = false;
    void (async () => {
      if (isChromeExtensionEnv() && !(await hasProxyPermission())) {
        if (!cancelled) setIsActive(false);
        return;
      }
      await enableLocalDpiProxy(protocol, port);
    })();
    return () => {
      cancelled = true;
    };
  }, [isActive, protocol, port]);

  if (!showDpiButton) {
    return null;
  }

  const showPermissionDeniedHint = () => {
    setPermissionNotice(true);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setPermissionNotice(false);
      noticeTimerRef.current = null;
    }, 3200);
  };

  const handleToggle = async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      if (isActive) {
        const res = await disableLocalDpiProxy();
        setIsActive(res.active);
      } else {
        if (isChromeExtensionEnv() && !proxyPermGranted) {
          const granted = await requestProxyPermission();
          setProxyPermGranted(granted);
          if (!granted) {
            setIsActive(false);
            showPermissionDeniedHint();
            return;
          }
        }
        const res = await enableLocalDpiProxy(protocol, port);
        if (!res.ok && res.permissionDenied) {
          setProxyPermGranted(false);
          setIsActive(false);
          showPermissionDeniedHint();
          return;
        }
        setProxyPermGranted(true);
        setPermissionNotice(false);
        setIsActive(res.active);
      }
    } finally {
      setIsBusy(false);
    }
  };

  const endpointLabel = `${LOCAL_PROXY_HOST}:${port}`;
  const tooltipText = permissionNotice
    ? t.dpi.permissionDenied
    : isActive
      ? formatText(t.dpi.tooltipActive, { port, protocol })
      : formatText(t.dpi.tooltipInactive, { port, protocol });
  const tooltipVisible = isHovered || permissionNotice;

  return (
    <div
      className="fixed z-30 select-none"
      style={{ bottom: '16px', right: '16px' }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsHovered(true)}
      onBlur={() => setIsHovered(false)}
    >
      {/* Custom Styled Tooltip (no native HTML title attribute) */}
      <div
        role="tooltip"
        aria-hidden={!tooltipVisible}
        data-testid="dpi-tooltip"
        style={{
          backgroundColor: 'var(--surface-modal)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
          backdropFilter: 'blur(16px) saturate(180%)',
          WebkitBackdropFilter: 'blur(16px) saturate(180%)',
          opacity: tooltipVisible ? 1 : 0,
          transform: tooltipVisible
            ? 'translateY(0px) scale(1)'
            : 'translateY(6px) scale(0.92)',
          transition: settings.animationsEnabled
            ? 'opacity 160ms ease, transform var(--spring-snappy-ms, 420ms) var(--spring-snappy, cubic-bezier(0.16, 1, 0.3, 1))'
            : 'none',
        }}
        className="pointer-events-none absolute -top-10 right-0 z-40 px-2.5 py-1 rounded-lg border text-[11px] font-medium font-mono tabular-nums whitespace-nowrap shadow-lg"
      >
        {permissionNotice
          ? t.dpi.permissionDenied
          : isActive
            ? `${endpointLabel} · ${protocol}`
            : tooltipText}
      </div>

      <button
        ref={buttonRef}
        type="button"
        data-testid="dpi-toggle-button"
        data-dpi-active={isActive ? 'true' : 'false'}
        data-capsule-active={isActive ? 'true' : 'false'}
        data-dpi-endpoint={endpointLabel}
        aria-pressed={isActive}
        aria-label={`${t.dpi.ariaToggle} (${endpointLabel})`}
        disabled={isBusy}
        onClick={() => void handleToggle()}
        className="glass-noise-capsule h-11 px-4 rounded-full inline-flex items-center gap-2 text-xs font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-[var(--accent)] cursor-pointer whitespace-nowrap"
      >
        {isActive ? (
          <>
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full bg-emerald-500 shrink-0 shadow-[0_0_8px_rgba(16,185,129,0.7)]"
            />
            <ShieldCheck
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: 'var(--accent)' }}
            />
            <span>{t.dpi.labelOn}</span>
          </>
        ) : (
          <>
            <Shield className="w-3.5 h-3.5 macos-text-secondary shrink-0" />
            <span>{t.dpi.labelOff}</span>
          </>
        )}
      </button>
    </div>
  );
};

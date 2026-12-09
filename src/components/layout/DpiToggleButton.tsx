import React, { useEffect, useRef, useState } from 'react';
import { Shield, ShieldCheck } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { formatText } from '../../i18n';
import { useStaticObstacleZone } from './DesktopDraggable';
import {
  disableLocalDpiProxy,
  enableLocalDpiProxy,
  getLocalProxyStatus,
  LOCAL_PROXY_HOST,
  normalizeDpiProtocol,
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
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const didSyncRef = useRef<boolean>(false);

  // Register bottom-right DPI capsule as a static collision obstacle (14px gap)
  useStaticObstacleZone('static-dpi-button', buttonRef, showDpiButton);

  // Sync initial proxy state from browser settings on mount
  useEffect(() => {
    let mounted = true;
    void getLocalProxyStatus().then((status) => {
      if (!mounted) return;
      setIsActive(status.active);
      didSyncRef.current = true;
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Re-apply local proxy rule seamlessly if user changes protocol/port while DPI is ON
  useEffect(() => {
    if (!didSyncRef.current || !isActive) return;
    void enableLocalDpiProxy(protocol, port);
  }, [isActive, protocol, port]);

  if (!showDpiButton) {
    return null;
  }

  const handleToggle = async () => {
    if (isBusy) return;
    setIsBusy(true);
    try {
      if (isActive) {
        const res = await disableLocalDpiProxy();
        setIsActive(res.active);
      } else {
        const res = await enableLocalDpiProxy(protocol, port);
        setIsActive(res.active);
      }
    } finally {
      setIsBusy(false);
    }
  };

  const endpointLabel = `${LOCAL_PROXY_HOST}:${port}`;
  const tooltipText = isActive
    ? formatText(t.dpi.tooltipActive, { port, protocol })
    : formatText(t.dpi.tooltipInactive, { port, protocol });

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
        aria-hidden={!isHovered}
        data-testid="dpi-tooltip"
        style={{
          backgroundColor: 'var(--surface-modal)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
          backdropFilter: 'blur(16px) saturate(180%)',
          WebkitBackdropFilter: 'blur(16px) saturate(180%)',
          opacity: isHovered ? 1 : 0,
          transform: isHovered
            ? 'translateY(0px) scale(1)'
            : 'translateY(4px) scale(0.96)',
          transition: settings.animationsEnabled
            ? 'opacity 140ms ease, transform 140ms cubic-bezier(0.16, 1, 0.3, 1)'
            : 'none',
        }}
        className="pointer-events-none absolute -top-10 right-0 z-40 px-2.5 py-1 rounded-lg border text-[11px] font-medium font-mono tabular-nums whitespace-nowrap shadow-lg"
      >
        {isActive ? `${endpointLabel} · ${protocol}` : tooltipText}
      </div>

      <button
        ref={buttonRef}
        type="button"
        data-testid="dpi-toggle-button"
        data-dpi-active={isActive ? 'true' : 'false'}
        data-dpi-endpoint={endpointLabel}
        aria-pressed={isActive}
        aria-label={`${t.dpi.ariaToggle} (${endpointLabel})`}
        disabled={isBusy}
        onClick={() => void handleToggle()}
        style={{
          backgroundColor: isActive
            ? 'color-mix(in srgb, var(--accent) 18%, var(--surface-card))'
            : 'var(--surface-card)',
          borderColor: isActive ? 'var(--accent)' : 'var(--border-subtle)',
          color: 'var(--text-primary)',
          boxShadow: 'var(--panel-shadow)',
          backdropFilter: 'blur(22px) saturate(180%)',
          WebkitBackdropFilter: 'blur(22px) saturate(180%)',
        }}
        className="h-11 px-3.5 rounded-[18px] border inline-flex items-center gap-2 text-xs font-semibold tracking-tight transition-all duration-150 hover:scale-[1.03] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[var(--accent)] cursor-pointer whitespace-nowrap"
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

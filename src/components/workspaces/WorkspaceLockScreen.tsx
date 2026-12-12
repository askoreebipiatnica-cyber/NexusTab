import React, { useEffect, useRef, useState } from 'react';
import { Lock, Eye, EyeOff, ShieldAlert, KeyRound } from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { Workspace } from '../../state/types';

interface WorkspaceLockScreenProps {
  workspace: Workspace;
}

export const WorkspaceLockScreen: React.FC<WorkspaceLockScreenProps> = ({
  workspace,
}) => {
  const { t, unlockWorkspace } = useApp();
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [shakeTick, setShakeTick] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPin('');
    setShowPin(false);
    setError(null);
    setIsDecrypting(false);
    setShakeTick(0);
    const raf = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [workspace.id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isDecrypting || pin.length === 0) return;

    setIsDecrypting(true);
    setError(null);
    try {
      const ok = await unlockWorkspace(workspace.id, pin);
      if (!ok) {
        setError(t.workspaceLock.wrongPinError);
        setShakeTick((prev) => prev + 1);
        window.requestAnimationFrame(() => {
          inputRef.current?.focus();
          inputRef.current?.select();
        });
      }
    } finally {
      setIsDecrypting(false);
    }
  };

  return (
    <div
      data-testid="workspace-lock-screen"
      className="w-full max-w-6xl mx-auto px-4 py-8 flex items-center justify-center"
    >
      <div
        key={shakeTick > 0 ? `shake-${shakeTick}` : 'idle'}
        className={`macos-modal-surface w-full max-w-md rounded-3xl p-6 sm:p-7 shadow-2xl border macos-border-strong space-y-5 text-center ${
          shakeTick > 0 ? 'animate-pin-shake' : ''
        }`}
      >
        {/* Centered Frosted Lock Emblem */}
        <div className="flex flex-col items-center gap-3">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center border"
            style={{
              backgroundColor: 'var(--accent-soft)',
              borderColor: 'var(--accent)',
              color: 'var(--accent)',
            }}
          >
            <Lock className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg macos-input-surface text-[11px] font-semibold macos-text-secondary">
              <KeyRound className="w-3 h-3 macos-accent-text shrink-0" />
              <span className="truncate max-w-[220px]">{workspace.name}</span>
            </div>
            <h3 className="text-lg font-semibold tracking-tight macos-text-primary">
              {t.workspaceLock.lockedTitle}
            </h3>
            <p className="text-xs leading-relaxed macos-text-muted max-w-sm mx-auto">
              {t.workspaceLock.lockedSubtitle}
            </p>
          </div>
        </div>

        {/* PIN Form */}
        <form onSubmit={handleSubmit} className="space-y-3 text-left">
          <div className="relative">
            <input
              ref={inputRef}
              type={showPin ? 'text' : 'password'}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (error) setError(null);
              }}
              autoFocus
              autoComplete="off"
              spellCheck={false}
              disabled={isDecrypting}
              placeholder={t.workspaceLock.pinPlaceholder}
              aria-label={t.workspaceLock.pinPlaceholder}
              data-testid="workspace-unlock-pin-input"
              className={`macos-input-surface w-full pl-4 pr-11 py-3 rounded-2xl text-sm font-medium tracking-wider outline-none macos-accent-ring transition-colors ${
                error ? 'border-rose-500/70' : ''
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPin((prev) => !prev)}
              aria-label={
                showPin ? t.workspaceLock.hidePinAria : t.workspaceLock.showPinAria
              }
              title={
                showPin ? t.workspaceLock.hidePinAria : t.workspaceLock.showPinAria
              }
              data-testid="workspace-unlock-toggle-visibility"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-xl macos-text-muted hover:macos-text-primary macos-row-hover transition-colors cursor-pointer"
            >
              {showPin ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>

          {error && (
            <div
              role="alert"
              data-testid="workspace-unlock-error"
              className="px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-2 border border-rose-500/35 bg-rose-500/12 text-rose-500 dark:text-rose-300"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isDecrypting || pin.length === 0}
            data-testid="workspace-unlock-submit-btn"
            className="macos-accent-bg w-full py-3 px-4 rounded-2xl text-sm font-semibold shadow-md transition-all cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              {isDecrypting
                ? t.workspaceLock.unlockingBtn
                : t.workspaceLock.unlockBtn}
            </span>
          </button>
        </form>

        {/* Zero-Disk Security Warning */}
        <div className="pt-3 border-t macos-border-subtle space-y-1 text-[11px] macos-text-muted">
          <p className="leading-relaxed">{t.workspaceLock.zeroDiskHint}</p>
          <p className="opacity-75">{t.workspaceLock.autoLockHint}</p>
        </div>
      </div>
    </div>
  );
};

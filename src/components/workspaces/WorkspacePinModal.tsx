import React, { useEffect, useState } from 'react';
import {
  X,
  Lock,
  KeyRound,
  Unlock,
  Eye,
  EyeOff,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { Workspace } from '../../state/types';
import { MIN_PIN_LENGTH } from '../../utils/workspaceCrypto';

export type WorkspacePinModalMode = 'protect' | 'change' | 'remove';

interface WorkspacePinModalProps {
  isOpen: boolean;
  mode: WorkspacePinModalMode;
  workspace: Workspace | null;
  onClose: () => void;
}

export const WorkspacePinModal: React.FC<WorkspacePinModalProps> = ({
  isOpen,
  mode,
  workspace,
  onClose,
}) => {
  const {
    t,
    protectWorkspace,
    changeWorkspacePin,
    removeWorkspaceProtection,
  } = useApp();

  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [shakeTick, setShakeTick] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
    setError(null);
    setIsBusy(false);
    setShakeTick(0);
  }, [isOpen, mode, workspace?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, isBusy, onClose]);

  if (!isOpen || !workspace) return null;

  const title =
    mode === 'protect'
      ? t.workspaceLock.protectModalTitle
      : mode === 'change'
        ? t.workspaceLock.changeModalTitle
        : t.workspaceLock.removeModalTitle;

  const subtitle =
    mode === 'protect'
      ? t.workspaceLock.protectModalSubtitle
      : mode === 'change'
        ? t.workspaceLock.changeModalSubtitle
        : t.workspaceLock.removeModalSubtitle;

  const submitLabel =
    mode === 'protect'
      ? t.workspaceLock.enableProtectionBtn
      : mode === 'change'
        ? t.workspaceLock.savePinBtn
        : t.workspaceLock.removeProtectionBtn;

  const triggerShake = (msg: string) => {
    setError(msg);
    setShakeTick((prev) => prev + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy) return;

    if (mode === 'protect') {
      if (newPin.length < MIN_PIN_LENGTH) {
        triggerShake(t.workspaceLock.pinMinLengthError);
        return;
      }
      if (newPin !== confirmPin) {
        triggerShake(t.workspaceLock.pinMismatchError);
        return;
      }
      setIsBusy(true);
      setError(null);
      try {
        const ok = await protectWorkspace(workspace.id, newPin);
        if (ok) {
          onClose();
        } else {
          triggerShake(t.workspaceLock.wrongPinError);
        }
      } finally {
        setIsBusy(false);
      }
      return;
    }

    if (mode === 'change') {
      if (currentPin.length === 0) {
        triggerShake(t.workspaceLock.wrongPinError);
        return;
      }
      if (newPin.length < MIN_PIN_LENGTH) {
        triggerShake(t.workspaceLock.pinMinLengthError);
        return;
      }
      if (newPin !== confirmPin) {
        triggerShake(t.workspaceLock.pinMismatchError);
        return;
      }
      setIsBusy(true);
      setError(null);
      try {
        const ok = await changeWorkspacePin(workspace.id, currentPin, newPin);
        if (ok) {
          onClose();
        } else {
          triggerShake(t.workspaceLock.wrongPinError);
        }
      } finally {
        setIsBusy(false);
      }
      return;
    }

    // mode === 'remove'
    if (currentPin.length === 0) {
      triggerShake(t.workspaceLock.wrongPinError);
      return;
    }
    setIsBusy(true);
    setError(null);
    try {
      const ok = await removeWorkspaceProtection(workspace.id, currentPin);
      if (ok) {
        onClose();
      } else {
        triggerShake(t.workspaceLock.wrongPinError);
      }
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      onClick={() => {
        if (!isBusy) onClose();
      }}
    >
      <div
        key={shakeTick > 0 ? `pin-modal-shake-${shakeTick}` : 'pin-modal-idle'}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid="workspace-pin-modal"
        onClick={(e) => e.stopPropagation()}
        className={`macos-modal-surface w-full max-w-md rounded-3xl p-6 shadow-2xl border macos-border-strong space-y-5 ${
          shakeTick > 0 ? 'animate-pin-shake' : ''
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              {mode === 'protect' ? (
                <Lock className="w-5 h-5" />
              ) : mode === 'change' ? (
                <KeyRound className="w-5 h-5" />
              ) : (
                <Unlock className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold tracking-tight macos-text-primary truncate">
                {title}
              </h2>
              <p className="text-xs macos-text-muted truncate">{workspace.name}</p>
            </div>
          </div>

          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            aria-label={t.speedDial.cancel}
            className="p-1.5 rounded-xl macos-row-hover transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs leading-relaxed macos-text-secondary">
          {subtitle}
        </p>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {(mode === 'change' || mode === 'remove') && (
            <div className="space-y-1">
              <label
                htmlFor="pin-modal-current"
                className="block text-xs font-medium macos-text-secondary"
              >
                {t.workspaceLock.currentPinLabel}
              </label>
              <div className="relative">
                <input
                  id="pin-modal-current"
                  data-testid="pin-modal-current-input"
                  type={showCurrent ? 'text' : 'password'}
                  value={currentPin}
                  onChange={(e) => {
                    setCurrentPin(e.target.value);
                    if (error) setError(null);
                  }}
                  autoFocus
                  autoComplete="off"
                  spellCheck={false}
                  disabled={isBusy}
                  className="macos-input-surface w-full pl-3.5 pr-10 py-2.5 rounded-xl text-sm font-medium outline-none macos-accent-ring"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent((prev) => !prev)}
                  aria-label={
                    showCurrent
                      ? t.workspaceLock.hidePinAria
                      : t.workspaceLock.showPinAria
                  }
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg macos-text-muted hover:macos-text-primary macos-row-hover cursor-pointer"
                >
                  {showCurrent ? (
                    <EyeOff className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          )}

          {(mode === 'protect' || mode === 'change') && (
            <>
              <div className="space-y-1">
                <label
                  htmlFor="pin-modal-new"
                  className="block text-xs font-medium macos-text-secondary"
                >
                  {t.workspaceLock.newPinLabel}
                </label>
                <div className="relative">
                  <input
                    id="pin-modal-new"
                    data-testid="pin-modal-new-input"
                    type={showNew ? 'text' : 'password'}
                    value={newPin}
                    onChange={(e) => {
                      setNewPin(e.target.value);
                      if (error) setError(null);
                    }}
                    autoFocus={mode === 'protect'}
                    autoComplete="off"
                    spellCheck={false}
                    disabled={isBusy}
                    className="macos-input-surface w-full pl-3.5 pr-10 py-2.5 rounded-xl text-sm font-medium outline-none macos-accent-ring"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((prev) => !prev)}
                    aria-label={
                      showNew
                        ? t.workspaceLock.hidePinAria
                        : t.workspaceLock.showPinAria
                    }
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg macos-text-muted hover:macos-text-primary macos-row-hover cursor-pointer"
                  >
                    {showNew ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="pin-modal-confirm"
                  className="block text-xs font-medium macos-text-secondary"
                >
                  {t.workspaceLock.confirmPinLabel}
                </label>
                <div className="relative">
                  <input
                    id="pin-modal-confirm"
                    data-testid="pin-modal-confirm-input"
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPin}
                    onChange={(e) => {
                      setConfirmPin(e.target.value);
                      if (error) setError(null);
                    }}
                    autoComplete="off"
                    spellCheck={false}
                    disabled={isBusy}
                    className="macos-input-surface w-full pl-3.5 pr-10 py-2.5 rounded-xl text-sm font-medium outline-none macos-accent-ring"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    aria-label={
                      showConfirm
                        ? t.workspaceLock.hidePinAria
                        : t.workspaceLock.showPinAria
                    }
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg macos-text-muted hover:macos-text-primary macos-row-hover cursor-pointer"
                  >
                    {showConfirm ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </>
          )}

          {error && (
            <div
              role="alert"
              data-testid="pin-modal-error"
              className="px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-2 border border-rose-500/35 bg-rose-500/12 text-rose-500 dark:text-rose-300"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <p className="text-[11px] leading-relaxed macos-text-muted">
            {t.workspaceLock.zeroDiskHint}
          </p>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium macos-row-hover transition-colors cursor-pointer disabled:opacity-50"
            >
              {t.speedDial.cancel}
            </button>
            <button
              type="submit"
              disabled={isBusy}
              data-testid="pin-modal-submit-btn"
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer disabled:opacity-55 ${
                mode === 'remove'
                  ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-sm'
                  : 'macos-accent-bg shadow-sm'
              }`}
            >
              {isBusy ? t.workspaceLock.savingBtn : submitLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { History, ChevronDown, ChevronUp, Pin } from 'lucide-react';
import { PendingRestorePrompt } from '../background/sessionMemory';
import {
  clearPendingRestorePrompt,
  loadPendingRestorePrompt,
  restoreSessionTabs,
  subscribePendingRestorePrompt,
} from '../platform/sessionRestore';
import { extractDomain } from '../state/domain';
import { useApp } from '../state/AppContext';
import { formatText } from '../i18n';

export const SessionRestoreBanner: React.FC = () => {
  const { t, state } = useApp();
  const [prompt, setPrompt] = useState<PendingRestorePrompt | null>(null);
  const [expanded, setExpanded] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);

  const rememberEnabled = state.settings.rememberOpenTabs !== false;

  useEffect(() => {
    if (!rememberEnabled) {
      setPrompt(null);
      return;
    }

    let active = true;
    void loadPendingRestorePrompt().then((loaded) => {
      if (active) setPrompt(loaded);
    });

    const unsubscribe = subscribePendingRestorePrompt((next) => {
      if (active) {
        setPrompt(next);
        if (!next) setExpanded(false);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [rememberEnabled]);

  if (!rememberEnabled || !prompt || prompt.tabs.length === 0) {
    return null;
  }

  const handleRestore = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await restoreSessionTabs(prompt);
      setPrompt(null);
      setExpanded(false);
    } finally {
      setBusy(false);
    }
  };

  const handleDismiss = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await clearPendingRestorePrompt();
      setPrompt(null);
      setExpanded(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label={t.sessionRestore.title}
      data-testid="session-restore-prompt"
      className="w-full max-w-2xl mx-auto px-4 z-40"
    >
      <div className="macos-glass-elevated border border-[var(--accent)]/60 rounded-2xl shadow-2xl px-4 py-3 flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-xl macos-accent-soft-bg flex items-center justify-center shrink-0">
              <History className="w-4 h-4 macos-accent-text" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold macos-text-primary leading-tight">
                {t.sessionRestore.title}
              </div>
              <div className="text-xs macos-text-secondary mt-0.5 flex items-center gap-2 flex-wrap">
                <span>
                  {formatText(t.sessionRestore.subtitle, {
                    count: prompt.tabs.length,
                  })}
                </span>
                <button
                  type="button"
                  data-testid="session-restore-toggle-list"
                  onClick={() => setExpanded((prev) => !prev)}
                  className="inline-flex items-center gap-0.5 font-medium macos-accent-text hover:underline cursor-pointer"
                >
                  <span>
                    {expanded
                      ? t.sessionRestore.hideList
                      : t.sessionRestore.showList}
                  </span>
                  {expanded ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="session-restore-no"
              disabled={busy}
              onClick={() => void handleDismiss()}
              className="macos-glass macos-row-hover px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {t.sessionRestore.declineBtn}
            </button>
            <button
              type="button"
              data-testid="session-restore-yes"
              disabled={busy}
              onClick={() => void handleRestore()}
              className="macos-accent-bg px-4 py-1.5 rounded-xl text-xs font-semibold shadow-sm hover:brightness-110 transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {t.sessionRestore.confirmBtn}
            </button>
          </div>
        </div>

        {expanded && (
          <div
            data-testid="session-restore-tab-list"
            className="border-t macos-border-subtle pt-2 max-h-40 overflow-y-auto space-y-1 pr-1"
          >
            {prompt.tabs.map((tab, idx) => (
              <div
                key={`${tab.url}-${idx}`}
                className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg macos-input-surface text-xs"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  {tab.pinned && (
                    <Pin className="w-3 h-3 macos-accent-text shrink-0" />
                  )}
                  <span className="font-medium macos-text-primary truncate">
                    {tab.title}
                  </span>
                </div>
                <span className="text-[11px] macos-text-muted shrink-0">
                  {extractDomain(tab.url)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

import React from 'react';
import { ArrowDownCircle, X } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { formatText } from '../i18n';

interface UpdateBannerProps {
  onOpenDetails: () => void;
}

export const UpdateBanner: React.FC<UpdateBannerProps> = ({ onOpenDetails }) => {
  const { t, updateStatus, dismissAvailableUpdate } = useApp();

  if (
    !updateStatus ||
    !updateStatus.hasUpdate ||
    !updateStatus.latestRelease ||
    updateStatus.dismissedVersion === updateStatus.latestRelease.version
  ) {
    return null;
  }

  const version = updateStatus.latestRelease.version;

  return (
    <div
      role="status"
      data-testid="ota-update-banner"
      className="fixed bottom-24 left-1/2 -translate-x-1/2 sm:translate-x-0 sm:bottom-5 sm:left-6 z-40 macos-glass-elevated border border-[var(--accent)] px-3.5 py-2.5 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs max-w-[92vw] sm:max-w-lg"
    >
      <ArrowDownCircle className="w-4 h-4 macos-accent-text shrink-0" />
      <div className="min-w-0 flex flex-col gap-0.5">
        <span className="font-medium macos-text-primary truncate">
          {formatText(t.updates.bannerTitle, { version })}
        </span>
        <span
          data-testid="ota-update-banner-backup-hint"
          className="text-[11px] leading-tight macos-text-muted"
        >
          {t.updates.bannerBackupHint}
        </span>
      </div>
      <button
        type="button"
        data-testid="ota-update-banner-details"
        onClick={onOpenDetails}
        className="macos-accent-bg px-2.5 py-1 rounded-xl text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
      >
        {t.updates.bannerDetails}
      </button>
      <button
        type="button"
        data-testid="ota-update-banner-dismiss"
        onClick={() => void dismissAvailableUpdate(version)}
        aria-label={t.updates.bannerDismissAria}
        className="p-1 rounded-lg macos-row-hover macos-text-muted cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

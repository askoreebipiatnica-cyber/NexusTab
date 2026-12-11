import React from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  AlertCircle,
  WifiOff,
  Sparkles,
  PackageOpen,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { formatText, getIntlLocaleForLanguage } from '../../i18n';
import {
  getCurrentExtensionVersion,
  getRepositoryUrl,
  GITHUB_REPO,
} from '../../services/updateChecker';
import { BrandLogo } from '../BrandLogo';

export const AboutUpdatesSection: React.FC = () => {
  const {
    state,
    t,
    updateStatus,
    isCheckingUpdates,
    checkUpdatesNow,
  } = useApp();

  const currentVersion =
    updateStatus?.currentVersion ?? getCurrentExtensionVersion();
  const locale = getIntlLocaleForLanguage(state.settings.language);

  const formattedLastChecked = updateStatus?.lastCheckedAt
    ? new Date(updateStatus.lastCheckedAt).toLocaleString(locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : t.updates.neverChecked;

  const latestRelease = updateStatus?.latestRelease ?? null;
  const hasUpdate = Boolean(updateStatus?.hasUpdate && latestRelease);

  return (
    <div data-testid="settings-about-section" className="space-y-4">
      {/* Brand & Version Identity Card */}
      <div className="macos-card-surface p-5 rounded-2xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="shrink-0">
            <BrandLogo size={44} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-base font-bold macos-text-primary tracking-tight">
                {t.appTitle}
              </h4>
              <span
                data-testid="about-current-version"
                className="macos-input-surface px-2.5 py-0.5 rounded-lg text-[11px] font-mono font-semibold macos-accent-text"
              >
                v{currentVersion}
              </span>
            </div>
            <p className="text-xs macos-text-muted mt-0.5">
              {t.updates.aboutSubtitle}
            </p>
          </div>
        </div>

        <a
          href={getRepositoryUrl()}
          target="_blank"
          rel="noopener noreferrer"
          className="macos-input-surface macos-row-hover inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold shrink-0"
        >
          <span>{t.updates.repositoryLinkLabel}</span>
          <ExternalLink className="w-3.5 h-3.5 macos-text-muted" />
        </a>
      </div>

      {/* OTA GitHub Releases Checker Card */}
      <div
        data-testid="about-updates-card"
        className="macos-card-surface p-4 rounded-2xl space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold macos-text-primary">
              {t.updates.currentVersionLabel}:{' '}
              <span className="font-mono">v{currentVersion}</span>
            </div>
            <div
              data-testid="about-last-checked"
              className="text-[11px] macos-text-muted"
            >
              {t.updates.lastCheckedLabel}: {formattedLastChecked}
            </div>
          </div>

          <button
            type="button"
            data-testid="check-updates-btn"
            disabled={isCheckingUpdates}
            onClick={() => void checkUpdatesNow()}
            className="macos-accent-bg inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-65 shrink-0"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isCheckingUpdates ? 'animate-spin' : ''}`}
            />
            <span>
              {isCheckingUpdates
                ? t.updates.checkingLabel
                : t.updates.checkNowBtn}
            </span>
          </button>
        </div>

        {/* Status Feedback */}
        {updateStatus?.status === 'offline-blocked' && (
          <div
            data-testid="updates-status-offline"
            className="macos-input-surface px-3.5 py-2.5 rounded-xl flex items-center gap-2.5 text-xs text-amber-600 dark:text-amber-400"
          >
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>{t.updates.offlineBlockedStatus}</span>
          </div>
        )}

        {updateStatus?.status === 'no-releases' && (
          <div
            data-testid="updates-status-none"
            className="macos-input-surface px-3.5 py-2.5 rounded-xl flex items-center gap-2.5 text-xs macos-text-secondary"
          >
            <CheckCircle2 className="w-4 h-4 macos-accent-text shrink-0" />
            <span>{t.updates.noReleasesStatus}</span>
          </div>
        )}

        {updateStatus?.status === 'error' && (
          <div
            data-testid="updates-status-error"
            className="macos-input-surface px-3.5 py-2.5 rounded-xl flex items-center gap-2.5 text-xs text-rose-600 dark:text-rose-400"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              {formatText(t.updates.errorStatus, {
                reason: updateStatus.errorMessage || 'GitHub API',
              })}
            </span>
          </div>
        )}

        {(updateStatus?.status === 'checked' || updateStatus?.status === 'cached') &&
          !hasUpdate && (
            <div
              data-testid="updates-status-uptodate"
              className="macos-input-surface px-3.5 py-2.5 rounded-xl flex items-center gap-2.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {formatText(t.updates.upToDateStatus, {
                  version: currentVersion,
                })}
              </span>
            </div>
          )}

        {/* New Release Card when update is available */}
        {hasUpdate && latestRelease && (
          <div
            data-testid="updates-available-card"
            className="macos-input-surface p-4 rounded-2xl border border-[var(--accent)] space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-xs font-bold macos-accent-text">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  {formatText(t.updates.availableBadge, {
                    version: latestRelease.version,
                  })}
                </span>
              </div>
              {latestRelease.publishedAt && (
                <span className="text-[11px] macos-text-muted tabular-nums">
                  {new Date(latestRelease.publishedAt).toLocaleDateString(locale)}
                </span>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wide macos-text-muted">
                {t.updates.changelogTitle}
              </div>
              <div
                data-testid="updates-release-notes"
                className="macos-card-surface px-3 py-2.5 rounded-xl text-xs macos-text-secondary whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto"
              >
                {latestRelease.body || t.updates.noChangelogText}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
              <a
                href={latestRelease.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                download={latestRelease.zipAssetName || undefined}
                data-testid="updates-download-zip-btn"
                className="macos-accent-bg inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-sm cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.updates.downloadZipBtn}</span>
              </a>

              <a
                href={latestRelease.htmlUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="macos-card-surface macos-row-hover inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold"
              >
                <span>{t.updates.openReleaseBtn}</span>
                <ExternalLink className="w-3.5 h-3.5 macos-text-muted" />
              </a>
            </div>

            <div className="flex items-start gap-2 pt-1 text-[11px] macos-text-muted leading-relaxed">
              <PackageOpen className="w-3.5 h-3.5 shrink-0 mt-0.5 macos-accent-text" />
              <span>{t.updates.manualUpdateHint}</span>
            </div>
          </div>
        )}

        <div className="text-[11px] macos-text-muted pt-1 border-t macos-border-subtle flex items-center justify-between gap-2">
          <span>GitHub Releases</span>
          <span className="font-mono truncate">{GITHUB_REPO}</span>
        </div>
      </div>

      {/* Build & Load Unpacked Guide */}
      <div className="macos-card-surface p-4 rounded-2xl space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <BrandLogo size={18} />
          <span>{t.settings.data.extensionGuideTitle}</span>
        </div>
        <div className="space-y-1.5 text-xs macos-text-secondary leading-relaxed">
          <p className="macos-input-surface font-mono text-[11px] px-2.5 py-1.5 rounded-lg">
            {t.settings.data.extensionStep1}
          </p>
          <p>{t.settings.data.extensionStep2}</p>
          <p>{t.settings.data.extensionStep3}</p>
        </div>
      </div>
    </div>
  );
};

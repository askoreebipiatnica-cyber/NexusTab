import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  Check,
  ExternalLink,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import { FolderTile, NexusAppState } from '../state/types';
import {
  addBookmarkToAppState,
  extractDomain,
  isUrlInWorkspace,
  TRASH_WORKSPACE_ID,
} from '../state/domain';
import { loadAppState, saveAppState } from '../platform/storage';
import { pushStateToChromeSync } from '../storage/chromeSync';
import { writeAutoBackupSilent } from '../storage/autoBackup';
import { resolveConcreteTheme } from '../themes/themes';
import { applyThemeCssVariablesToDocument } from '../themes/applyTheme';
import { detectBrowserLanguage, getDictionary } from '../i18n';
import { NexusLogo } from '../components/brand/NexusLogo';
import { SiteFavicon } from '../components/speeddial/SiteFavicon';
import {
  ActiveTabInfo,
  getActiveTabForPopup,
  isRestrictedBrowserUrl,
  openNexusHomePage,
} from './popupUtils';

export const PopupApp: React.FC = () => {
  const [appState, setAppState] = useState<NexusAppState | null>(null);
  const [tabInfo, setTabInfo] = useState<ActiveTabInfo | null>(null);
  const [titleInput, setTitleInput] = useState<string>('');
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>('');
  const [selectedFolderId, setSelectedFolderId] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isSaved, setIsSaved] = useState<boolean>(false);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function'
    ) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return true;
  });

  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemPrefersDark(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([loadAppState(), getActiveTabForPopup()]).then(
      ([loadedState, activeTab]) => {
        if (!active) return;
        setAppState(loadedState);
        setTabInfo(activeTab);
        setTitleInput(activeTab.title);
        const nonTrashWorkspaces = loadedState.workspaces.filter(
          (ws) => ws.id !== TRASH_WORKSPACE_ID
        );
        const activeCandidate = nonTrashWorkspaces.find(
          (ws) => ws.id === loadedState.activeWorkspaceId
        );
        const defaultWorkspaceId =
          activeCandidate && !activeCandidate.isProtected
            ? activeCandidate.id
            : nonTrashWorkspaces.find((ws) => !ws.isProtected)?.id ||
              nonTrashWorkspaces[0]?.id ||
              '';
        setSelectedWorkspaceId(defaultWorkspaceId);
        setSelectedFolderId('');
      }
    );
    return () => {
      active = false;
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useLayoutEffect(() => {
    if (!appState) return;
    const activeTheme = resolveConcreteTheme(
      appState.settings.theme,
      systemPrefersDark
    );
    applyThemeCssVariablesToDocument(activeTheme, appState.settings);
    document.documentElement.lang = appState.settings.language;
    document.body.style.backgroundColor = 'var(--surface-modal)';
    document.body.style.color = 'var(--text-primary)';
  }, [appState, systemPrefersDark]);

  const lang = appState?.settings.language || detectBrowserLanguage();
  const t = useMemo(() => getDictionary(lang), [lang]);

  const nonTrashWorkspaces = useMemo(() => {
    if (!appState) return [];
    return appState.workspaces.filter((ws) => ws.id !== TRASH_WORKSPACE_ID);
  }, [appState]);

  const selectedWorkspace = useMemo(() => {
    return (
      nonTrashWorkspaces.find((ws) => ws.id === selectedWorkspaceId) ||
      nonTrashWorkspaces[0]
    );
  }, [nonTrashWorkspaces, selectedWorkspaceId]);

  const workspaceFolders = useMemo<FolderTile[]>(() => {
    if (!selectedWorkspace) return [];
    return selectedWorkspace.items.filter(
      (item): item is FolderTile => item.type === 'folder'
    );
  }, [selectedWorkspace]);

  const restricted = tabInfo ? isRestrictedBrowserUrl(tabInfo.url) : false;
  const isSelectedWorkspaceProtected = Boolean(selectedWorkspace?.isProtected);
  const hasUnlockedWorkspace = Boolean(
    nonTrashWorkspaces.some((ws) => !ws.isProtected)
  );

  const isDuplicateInWorkspace = useMemo(() => {
    if (!tabInfo || restricted || !selectedWorkspace) return false;
    return isUrlInWorkspace(tabInfo.url, selectedWorkspace);
  }, [tabInfo, restricted, selectedWorkspace]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !appState ||
      !tabInfo ||
      restricted ||
      isSelectedWorkspaceProtected ||
      isSaving ||
      isSaved
    ) {
      return;
    }

    setIsSaving(true);
    try {
      const latestState = await loadAppState();
      const latestNonTrash = latestState.workspaces.filter(
        (ws) => ws.id !== TRASH_WORKSPACE_ID
      );
      const targetWsId =
        latestNonTrash.find((ws) => ws.id === selectedWorkspaceId)?.id ||
        latestNonTrash.find((ws) => ws.id === latestState.activeWorkspaceId)?.id ||
        latestNonTrash[0]?.id ||
        '';

      const nextState = addBookmarkToAppState(latestState, {
        title: titleInput.trim() || tabInfo.title || extractDomain(tabInfo.url),
        url: tabInfo.url,
        workspaceId: targetWsId,
        folderId: selectedFolderId || undefined,
      });

      if (!nextState) {
        setIsSaving(false);
        return;
      }

      await saveAppState(nextState);
      setAppState(nextState);

      if (nextState.updatedAt) {
        void pushStateToChromeSync(nextState, nextState.updatedAt);
      }
      void writeAutoBackupSilent(nextState);

      setIsSaving(false);
      setIsSaved(true);

      closeTimerRef.current = window.setTimeout(() => {
        if (typeof window !== 'undefined' && typeof window.close === 'function') {
          window.close();
        }
      }, 700);
    } catch {
      setIsSaving(false);
    }
  };

  if (!appState || !tabInfo) {
    return (
      <div
        data-testid="popup-shell"
        style={{
          backgroundColor: 'var(--surface-modal, #141720)',
          color: 'var(--text-primary, #f8fafc)',
        }}
        className="w-[340px] max-w-[340px] p-4 overflow-x-hidden"
      >
        <div className="h-64 rounded-2xl animate-pulse bg-white/5" />
      </div>
    );
  }

  return (
    <div
      data-testid="popup-shell"
      style={{
        backgroundColor: 'var(--surface-modal)',
        color: 'var(--text-primary)',
      }}
      className="w-[340px] max-w-[340px] p-4 space-y-3.5 overflow-x-hidden"
    >
      {/* Compact Header */}
      <header className="flex items-center justify-between gap-2 pb-2.5 border-b macos-border-subtle">
        <NexusLogo variant="modal" />
        <button
          type="button"
          data-testid="popup-open-home-btn"
          onClick={openNexusHomePage}
          title={t.popup.openHome}
          aria-label={t.popup.openHome}
          className="macos-input-surface macos-row-hover inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>{t.popup.openHome}</span>
          <ExternalLink className="w-3 h-3 shrink-0" />
        </button>
      </header>

      {/* Restricted System Page State */}
      {restricted ? (
        <div
          data-testid="popup-restricted-notice"
          className="macos-card-surface rounded-2xl p-4 text-center space-y-3"
        >
          <div className="w-10 h-10 rounded-xl mx-auto flex items-center justify-center bg-amber-500/15 text-amber-500">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold leading-snug macos-text-primary">
              {t.popup.restrictedPage}
            </p>
            <p className="text-[11px] leading-relaxed macos-text-muted">
              {t.popup.restrictedHint}
            </p>
          </div>
          <button
            type="button"
            data-testid="popup-restricted-home-btn"
            onClick={openNexusHomePage}
            className="macos-accent-bg w-full py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{t.popup.openHomeButton}</span>
          </button>
        </div>
      ) : (
        /* Normal Page Quick-Save Form */
        <form onSubmit={handleSave} className="space-y-3">
          {/* Site Favicon & URL Preview */}
          <div className="macos-card-surface p-2.5 rounded-2xl flex items-center gap-3">
            <SiteFavicon
              url={tabInfo.url}
              title={titleInput || tabInfo.title}
              backdropMode={appState.settings.iconBackdropMode}
              offlineMode={appState.settings.strictOfflineMode}
              sizeClass="w-11 h-11"
              iconScaleClass="text-sm"
              testId="popup-site-favicon"
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold macos-text-primary truncate">
                {extractDomain(tabInfo.url)}
              </div>
              <div
                data-testid="popup-url-preview"
                className="text-[11px] macos-text-muted truncate"
              >
                {tabInfo.url}
              </div>
            </div>
          </div>

          {/* Editable Bookmark Title */}
          <div className="space-y-1">
            <label
              htmlFor="popup-title-input"
              className="block text-[11px] font-medium macos-text-secondary"
            >
              {t.popup.pageTitleLabel}
            </label>
            <input
              id="popup-title-input"
              data-testid="popup-title-input"
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              maxLength={120}
              disabled={isSelectedWorkspaceProtected}
              className="macos-input-surface w-full px-3 py-2 rounded-xl text-xs font-medium outline-none macos-accent-ring disabled:opacity-55"
            />
          </div>

          {/* Target Workspace & Folder */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label
                htmlFor="popup-workspace-select"
                className="block text-[11px] font-medium macos-text-secondary"
              >
                {t.popup.workspaceLabel}
              </label>
              <select
                id="popup-workspace-select"
                data-testid="popup-workspace-select"
                value={selectedWorkspace?.id || ''}
                onChange={(e) => {
                  const chosen = nonTrashWorkspaces.find(
                    (ws) => ws.id === e.target.value
                  );
                  if (chosen?.isProtected) return;
                  setSelectedWorkspaceId(e.target.value);
                  setSelectedFolderId('');
                }}
                className="macos-input-surface w-full px-2.5 py-2 rounded-xl text-xs font-medium outline-none cursor-pointer truncate"
              >
                {nonTrashWorkspaces.map((ws) => {
                  const isLockedWs = Boolean(ws.isProtected);
                  return (
                    <option key={ws.id} value={ws.id} disabled={isLockedWs}>
                      {isLockedWs ? `🔒 ${ws.name}` : ws.name}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="popup-folder-select"
                className="block text-[11px] font-medium macos-text-secondary"
              >
                {t.popup.folderLabel}
              </label>
              <select
                id="popup-folder-select"
                data-testid="popup-folder-select"
                disabled={isSelectedWorkspaceProtected}
                value={selectedFolderId}
                onChange={(e) => setSelectedFolderId(e.target.value)}
                className="macos-input-surface w-full px-2.5 py-2 rounded-xl text-xs font-medium outline-none cursor-pointer truncate disabled:opacity-55 disabled:cursor-not-allowed"
              >
                <option value="">{t.popup.rootGridOption}</option>
                {workspaceFolders.map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folder.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isSelectedWorkspaceProtected && (
            <div
              role="status"
              data-testid="popup-locked-notice"
              className="px-2.5 py-2 rounded-xl text-[11px] font-medium flex items-center gap-2 border border-amber-500/35 bg-amber-500/12 text-amber-600 dark:text-amber-300"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span className="leading-snug">
                {hasUnlockedWorkspace
                  ? t.popup.lockedWorkspaceNotice
                  : t.popup.allWorkspacesLockedNotice}
              </span>
            </div>
          )}

          {/* Non-blocking duplicate site notice */}
          {isDuplicateInWorkspace && !isSelectedWorkspaceProtected && !isSaved && (
            <div
              role="status"
              data-testid="popup-duplicate-warning"
              className="px-2.5 py-2 rounded-xl text-[11px] font-medium flex items-center gap-2 border border-amber-500/35 bg-amber-500/12 text-amber-600 dark:text-amber-300"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="leading-snug">{t.popup.duplicateWarning}</span>
            </div>
          )}

          {/* Save CTA */}
          <button
            type="submit"
            data-testid="popup-save-btn"
            disabled={isSaving || isSaved || isSelectedWorkspaceProtected}
            className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed ${
              isSaved
                ? 'bg-emerald-600 text-white'
                : 'macos-accent-bg hover:opacity-95'
            }`}
          >
            {isSaved ? (
              <>
                <Check className="w-4 h-4 shrink-0" />
                <span>{t.popup.savedStatus}</span>
              </>
            ) : (
              <>
                <BookmarkPlus className="w-4 h-4 shrink-0" />
                <span>{t.popup.addButton}</span>
              </>
            )}
          </button>
        </form>
      )}
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  FileUp,
  Folder,
  FolderOpen,
  Globe,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { formatText } from '../../i18n';
import {
  applyImportBundleToState,
  collectAllFolderIds,
  computeImportPreviewStats,
  hasChromeBookmarksRuntime,
  ImportedFolderNode,
  ImportMergeStrategy,
  ImportPlacementMode,
  MAX_IMPORT_FILE_BYTES,
  ParsedImportBundle,
  parseImportFileContent,
} from '../../import/importers';

export interface MigrationModalProps {
  isOpen: boolean;
  initialBundle?: ParsedImportBundle | null;
  onClose: () => void;
}

type WizardStep = 'source' | 'configure' | 'done';

function toggleFolderAndDescendants(
  folder: ImportedFolderNode,
  checked: boolean,
  nextSet: Set<string>
): void {
  if (checked) {
    nextSet.add(folder.id);
  } else {
    nextSet.delete(folder.id);
  }
  for (const child of folder.children) {
    toggleFolderAndDescendants(child, checked, nextSet);
  }
}

export const MigrationModal: React.FC<MigrationModalProps> = ({
  isOpen,
  initialBundle = null,
  onClose,
}) => {
  const {
    state,
    t,
    activeWorkspace,
    applyImportedState,
    importBrowserBookmarksToDesktop,
  } = useApp();
  const isCurrentWorkspaceProtected = Boolean(activeWorkspace.isProtected);

  const [step, setStep] = useState<WizardStep>('source');
  const [bundle, setBundle] = useState<ParsedImportBundle | null>(null);
  const [selectedFolderIds, setSelectedFolderIds] = useState<Set<string>>(
    () => new Set()
  );
  const [expandedFolderIds, setExpandedFolderIds] = useState<Set<string>>(
    () => new Set()
  );
  const [placementMode, setPlacementMode] =
    useState<ImportPlacementMode>('workspaces');
  const [mergeStrategy, setMergeStrategy] =
    useState<ImportMergeStrategy>('append');
  const [skipDuplicates, setSkipDuplicates] = useState<boolean>(true);
  const [browserMessage, setBrowserMessage] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState<boolean>(false);
  const [isReadingBrowser, setIsReadingBrowser] = useState<boolean>(false);
  const [appliedCounts, setAppliedCounts] = useState<{
    workspacesCount: number;
    foldersCount: number;
    bookmarksCount: number;
  } | null>(null);

  const loadBundleIntoConfigure = useCallback((parsed: ParsedImportBundle) => {
    const allIds = collectAllFolderIds(parsed.folders);
    const topExpanded = new Set(parsed.folders.map((f) => f.id));
    setBundle(parsed);
    setSelectedFolderIds(new Set(allIds));
    setExpandedFolderIds(topExpanded);
    setPlacementMode('workspaces');
    setMergeStrategy(parsed.format === 'nexus-backup' ? 'replace' : 'append');
    setSkipDuplicates(true);
    setFileError(null);
    setBrowserMessage(null);
    setStep('configure');
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    if (initialBundle) {
      loadBundleIntoConfigure(initialBundle);
    } else {
      setStep('source');
      setBundle(null);
      setFileError(null);
      setBrowserMessage(null);
      setAppliedCounts(null);
    }
  }, [isOpen, initialBundle, loadBundleIntoConfigure]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const previewStats = useMemo(() => {
    if (!bundle) return null;
    return computeImportPreviewStats(bundle, state, {
      selectedFolderIds,
      placementMode,
      mergeStrategy,
      skipDuplicates,
    });
  }, [bundle, state, selectedFolderIds, placementMode, mergeStrategy, skipDuplicates]);

  if (!isOpen) return null;

  const handleBrowserImportClick = async () => {
    setBrowserMessage(null);
    setFileError(null);
    setIsReadingBrowser(true);
    try {
      const result = await importBrowserBookmarksToDesktop();
      if (result.status === 'ok') {
        if (result.bookmarksAdded === 0 && result.foldersAdded === 0) {
          setBrowserMessage(t.migration.directBrowserNoNewToast);
          return;
        }
        setAppliedCounts({
          workspacesCount: 1,
          foldersCount: result.foldersAdded,
          bookmarksCount: result.bookmarksAdded,
        });
        setStep('done');
      } else if (result.status === 'permission_denied') {
        setBrowserMessage(t.migration.sourceBrowserDenied);
      } else if (result.status === 'unsupported_env') {
        setBrowserMessage(t.migration.sourceBrowserWebPreview);
      } else {
        setBrowserMessage(result.message || t.migration.parseError);
      }
    } finally {
      setIsReadingBrowser(false);
    }
  };

  const processUploadedFile = (file: File) => {
    setFileError(null);
    setBrowserMessage(null);
    if (file.size > MAX_IMPORT_FILE_BYTES) {
      setFileError(t.migration.fileTooLargeError);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setFileError(t.migration.parseError);
        return;
      }
      try {
        const parsed = parseImportFileContent(reader.result, file.name);
        if (!parsed || (parsed.folders.length === 0 && !parsed.nexusState)) {
          setFileError(t.migration.parseError);
          return;
        }
        loadBundleIntoConfigure(parsed);
      } catch {
        setFileError(t.migration.parseError);
      }
    };
    reader.onerror = () => {
      setFileError(t.migration.parseError);
    };
    reader.readAsText(file);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processUploadedFile(file);
    }
    e.target.value = '';
  };

  const handleDropFile = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processUploadedFile(file);
    }
  };

  const handleSelectAll = () => {
    if (!bundle) return;
    setSelectedFolderIds(new Set(collectAllFolderIds(bundle.folders)));
  };

  const handleDeselectAll = () => {
    setSelectedFolderIds(new Set());
  };

  const handleApplyImport = () => {
    if (!bundle) return;
    const { nextState, stats } = applyImportBundleToState(bundle, state, {
      selectedFolderIds,
      placementMode,
      mergeStrategy,
      skipDuplicates,
    });
    applyImportedState(nextState);
    setAppliedCounts({
      workspacesCount: stats.workspacesCount,
      foldersCount: stats.foldersCount,
      bookmarksCount: stats.bookmarksCount,
    });
    setStep('done');
  };

  const renderFolderTree = (
    nodes: ReadonlyArray<ImportedFolderNode>,
    depth: number = 0
  ): React.ReactNode => {
    return nodes.map((folder) => {
      const hasChildren = folder.children.length > 0;
      const isExpanded = expandedFolderIds.has(folder.id);
      const isChecked = selectedFolderIds.has(folder.id);

      return (
        <div key={folder.id} className="select-none">
          <div
            style={{ paddingLeft: `${Math.min(depth, 10) * 18 + 8}px` }}
            className="flex items-center justify-between gap-2 py-1.5 pr-3 rounded-xl macos-row-hover transition-colors"
          >
            <div className="flex items-center gap-2 min-w-0">
              {hasChildren ? (
                <button
                  type="button"
                  onClick={() =>
                    setExpandedFolderIds((prev) => {
                      const next = new Set(prev);
                      if (next.has(folder.id)) next.delete(folder.id);
                      else next.add(folder.id);
                      return next;
                    })
                  }
                  aria-label={folder.title}
                  className="p-0.5 rounded-md macos-text-muted hover:macos-text-primary cursor-pointer"
                >
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>
              ) : (
                <span className="w-4 shrink-0" />
              )}

              <label className="flex items-center gap-2 min-w-0 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setSelectedFolderIds((prev) => {
                      const next = new Set(prev);
                      toggleFolderAndDescendants(folder, checked, next);
                      return next;
                    });
                  }}
                  className="w-4 h-4 rounded accent-[var(--accent)] cursor-pointer shrink-0"
                />
                {isExpanded && hasChildren ? (
                  <FolderOpen className="w-4 h-4 macos-accent-text shrink-0" />
                ) : (
                  <Folder className="w-4 h-4 macos-text-secondary shrink-0" />
                )}
                <span className="text-xs font-medium macos-text-primary truncate">
                  {folder.title}
                </span>
                {folder.isSpeedDialRoot && (
                  <span className="text-[11px] font-semibold macos-accent-text shrink-0">
                    · {t.migration.speedDialBadge}
                  </span>
                )}
              </label>
            </div>

            <span className="text-[11px] font-mono tabular-nums macos-text-muted shrink-0">
              {formatText(t.migration.linksCount, {
                count: folder.totalBookmarkCount,
              })}
            </span>
          </div>

          {hasChildren && isExpanded && (
            <div className="space-y-0.5">{renderFolderTree(folder.children, depth + 1)}</div>
          )}
        </div>
      );
    });
  };

  const canSubmit =
    bundle !== null &&
    (bundle.format === 'nexus-backup' && mergeStrategy === 'replace'
      ? true
      : (previewStats?.bookmarksCount ?? 0) > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t.migration.modalTitle}
        data-testid="migration-modal-dialog"
        onClick={(e) => e.stopPropagation()}
        className="macos-modal-surface w-full max-w-2xl max-h-[88vh] rounded-3xl overflow-hidden flex flex-col shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b macos-border-subtle">
          <div className="min-w-0">
            <h2 className="text-base font-semibold macos-text-primary">
              {t.migration.modalTitle}
            </h2>
            <p className="text-xs macos-text-muted mt-0.5 leading-relaxed">
              {t.migration.modalSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.speedDial.cancel}
            className="p-1.5 rounded-xl macos-row-hover cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {step === 'source' && (
            <div className="space-y-4">
              {/* Source A: Browser Direct API */}
              <div className="macos-card-surface p-4 rounded-2xl space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl macos-input-surface flex items-center justify-center shrink-0">
                      <Compass className="w-4 h-4 macos-accent-text" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs font-semibold macos-text-primary">
                        {t.migration.sourceBrowserTitle}
                      </h3>
                      <p className="text-[11px] macos-text-muted mt-0.5 leading-relaxed">
                        {t.migration.sourceBrowserDesc}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="migration-browser-btn"
                    onClick={handleBrowserImportClick}
                    disabled={isReadingBrowser}
                    className="macos-accent-bg px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                  >
                    {t.migration.sourceBrowserBtn}
                  </button>
                </div>

                {!hasChromeBookmarksRuntime() && !browserMessage && (
                  <p className="text-[11px] macos-text-muted leading-relaxed">
                    {t.migration.sourceBrowserWebPreview}
                  </p>
                )}

                {browserMessage && (
                  <div className="flex items-start gap-2 text-xs text-amber-600 dark:text-amber-400">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{browserMessage}</span>
                  </div>
                )}
              </div>

              {/* Source B: Universal File Upload (.json / .html) */}
              <div className="macos-card-surface p-4 rounded-2xl space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl macos-input-surface flex items-center justify-center shrink-0">
                    <FileUp className="w-4 h-4 macos-accent-text" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs font-semibold macos-text-primary">
                      {t.migration.sourceFileTitle}
                    </h3>
                    <p className="text-[11px] macos-text-muted mt-0.5 leading-relaxed">
                      {t.migration.sourceFileDesc}
                    </p>
                  </div>
                </div>

                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(true);
                  }}
                  onDragLeave={() => setIsDraggingFile(false)}
                  onDrop={handleDropFile}
                  className={`flex flex-col items-center justify-center gap-2 p-6 rounded-2xl border-2 border-dashed transition-colors cursor-pointer ${
                    isDraggingFile
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'macos-border-subtle macos-input-surface hover:border-[var(--border-strong)]'
                  }`}
                >
                  <Upload className="w-5 h-5 macos-accent-text" />
                  <span className="text-xs font-semibold macos-text-primary">
                    {t.migration.sourceFileBtn}
                  </span>
                  <span className="text-[11px] macos-text-muted">
                    {t.migration.sourceFileDrop}
                  </span>
                  <input
                    type="file"
                    data-testid="migration-file-input"
                    accept=".json,.html,.htm,application/json,text/html"
                    onChange={handleFileInputChange}
                    className="hidden"
                  />
                </label>

                {fileError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 text-xs text-rose-600 dark:text-rose-400"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{fileError}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 'configure' && bundle && (
            <div className="space-y-4">
              {/* Detected format bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b macos-border-subtle">
                <div className="flex items-center gap-2 text-xs">
                  <Globe className="w-4 h-4 macos-accent-text shrink-0" />
                  <span className="macos-text-muted">
                    {t.migration.detectedFormatLabel}
                  </span>
                  <span
                    data-testid="migration-detected-format"
                    className="font-semibold macos-text-primary"
                  >
                    {t.migration.formats[bundle.format]}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('source')}
                  className="text-xs font-medium macos-accent-text hover:underline cursor-pointer"
                >
                  {t.migration.backBtn}
                </button>
              </div>

              {/* Interactive Folder Tree */}
              {!(bundle.format === 'nexus-backup' && mergeStrategy === 'replace') && (
                <div className="macos-card-surface p-4 rounded-2xl space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold macos-text-primary">
                      {t.migration.selectFoldersTitle}
                    </span>
                    <div className="flex items-center gap-3 text-[11px]">
                      <button
                        type="button"
                        onClick={handleSelectAll}
                        className="macos-accent-text hover:underline cursor-pointer"
                      >
                        {t.migration.selectAll}
                      </button>
                      <button
                        type="button"
                        onClick={handleDeselectAll}
                        className="macos-text-muted hover:macos-text-primary cursor-pointer"
                      >
                        {t.migration.deselectAll}
                      </button>
                    </div>
                  </div>

                  <div
                    data-testid="migration-folder-tree"
                    className="max-h-52 overflow-y-auto pr-1 space-y-0.5 border-t macos-border-subtle pt-2"
                  >
                    {renderFolderTree(bundle.folders)}
                  </div>
                </div>
              )}

              {/* Placement & Merge Strategy */}
              <div className="macos-card-surface p-4 rounded-2xl space-y-3.5">
                {!(bundle.format === 'nexus-backup' && mergeStrategy === 'replace') && (
                  <div className="space-y-1.5">
                    <span className="block text-xs font-semibold macos-text-primary">
                      {t.migration.placementTitle}
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(
                        [
                          {
                            id: 'workspaces' as const,
                            label: t.migration.placementWorkspaces,
                            disabled: false,
                          },
                          {
                            id: 'folders-in-current' as const,
                            label: t.migration.placementFolders,
                            disabled: isCurrentWorkspaceProtected,
                          },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={opt.disabled}
                          onClick={() => {
                            if (!opt.disabled) setPlacementMode(opt.id);
                          }}
                          data-testid={`migration-placement-${opt.id}`}
                          className={`px-3 py-2 rounded-xl text-left text-xs font-medium border transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                            placementMode === opt.id
                              ? 'macos-accent-bg border-transparent'
                              : 'macos-input-surface macos-border-subtle macos-text-secondary macos-row-hover'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="space-y-1">
                    <span className="block text-xs font-semibold macos-text-primary">
                      {t.migration.mergeTitle}
                    </span>
                    <div className="macos-input-surface inline-flex p-1 rounded-xl gap-1">
                      {(
                        [
                          { id: 'append' as const, label: t.migration.mergeAppend },
                          { id: 'replace' as const, label: t.migration.mergeReplace },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          data-testid={`migration-merge-${m.id}`}
                          onClick={() => setMergeStrategy(m.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                            mergeStrategy === m.id
                              ? 'macos-accent-bg'
                              : 'macos-text-secondary macos-row-hover'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {!(bundle.format === 'nexus-backup' && mergeStrategy === 'replace') && (
                    <label className="flex items-center gap-2 text-xs font-medium macos-text-primary cursor-pointer pt-4 sm:pt-5">
                      <input
                        type="checkbox"
                        data-testid="migration-skip-duplicates"
                        checked={skipDuplicates}
                        onChange={(e) => setSkipDuplicates(e.target.checked)}
                        className="w-4 h-4 rounded accent-[var(--accent)] cursor-pointer"
                      />
                      <span>{t.migration.skipDuplicatesLabel}</span>
                    </label>
                  )}
                </div>
              </div>

              {/* Compact Preview Stats */}
              {previewStats && (
                <div
                  data-testid="migration-preview-summary"
                  className="macos-card-surface p-4 rounded-2xl space-y-2.5"
                >
                  <span className="block text-xs font-semibold macos-text-primary">
                    {t.migration.previewTitle}
                  </span>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="macos-input-surface px-3 py-2.5 rounded-xl">
                      <div className="text-[11px] macos-text-muted">
                        {t.migration.previewWorkspaces}
                      </div>
                      <div className="text-base font-semibold font-mono tabular-nums macos-text-primary mt-0.5">
                        {previewStats.workspacesCount}
                      </div>
                    </div>
                    <div className="macos-input-surface px-3 py-2.5 rounded-xl">
                      <div className="text-[11px] macos-text-muted">
                        {t.migration.previewFolders}
                      </div>
                      <div className="text-base font-semibold font-mono tabular-nums macos-text-primary mt-0.5">
                        {previewStats.foldersCount}
                      </div>
                    </div>
                    <div className="macos-input-surface px-3 py-2.5 rounded-xl">
                      <div className="text-[11px] macos-text-muted">
                        {t.migration.previewSites}
                      </div>
                      <div className="text-base font-semibold font-mono tabular-nums macos-text-primary mt-0.5">
                        {previewStats.bookmarksCount}
                      </div>
                    </div>
                  </div>

                  {(previewStats.duplicatesSkippedCount > 0 ||
                    previewStats.unsafeUrlsSkippedCount > 0) && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] macos-text-muted pt-1">
                      {previewStats.duplicatesSkippedCount > 0 && (
                        <span>
                          {t.migration.previewDuplicates}:{' '}
                          <strong className="font-mono tabular-nums macos-text-secondary">
                            {previewStats.duplicatesSkippedCount}
                          </strong>
                        </span>
                      )}
                      {previewStats.unsafeUrlsSkippedCount > 0 && (
                        <span>
                          {t.migration.previewUnsafe}:{' '}
                          <strong className="font-mono tabular-nums text-amber-600 dark:text-amber-400">
                            {previewStats.unsafeUrlsSkippedCount}
                          </strong>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {step === 'done' && appliedCounts && (
            <div
              data-testid="migration-success-view"
              className="py-8 flex flex-col items-center text-center space-y-4"
            >
              <div className="w-12 h-12 rounded-2xl macos-accent-bg flex items-center justify-center shadow-lg">
                <Sparkles className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold macos-text-primary">
                  {t.migration.successTitle}
                </h3>
                <p className="text-xs macos-text-muted font-mono tabular-nums">
                  {t.migration.previewWorkspaces}: {appliedCounts.workspacesCount} ·{' '}
                  {t.migration.previewFolders}: {appliedCounts.foldersCount} ·{' '}
                  {t.migration.previewSites}: {appliedCounts.bookmarksCount}
                </p>
              </div>
              <p className="text-xs macos-text-muted max-w-sm leading-relaxed">
                {t.migration.successHint}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t macos-border-subtle">
          {step === 'source' && (
            <button
              type="button"
              onClick={onClose}
              className="macos-input-surface macos-row-hover px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            >
              {t.speedDial.cancel}
            </button>
          )}

          {step === 'configure' && (
            <>
              <button
                type="button"
                onClick={onClose}
                className="macos-input-surface macos-row-hover px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              >
                {t.speedDial.cancel}
              </button>
              <button
                type="button"
                data-testid="migration-apply-btn"
                disabled={!canSubmit}
                onClick={handleApplyImport}
                className="macos-accent-bg inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-45"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{t.migration.applyBtn}</span>
              </button>
            </>
          )}

          {step === 'done' && (
            <button
              type="button"
              data-testid="migration-done-btn"
              onClick={onClose}
              className="macos-accent-bg px-5 py-2 rounded-xl text-xs font-semibold shadow-sm cursor-pointer"
            >
              {t.migration.doneBtn}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

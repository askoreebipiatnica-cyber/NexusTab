import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  X,
  Search,
  PlusCircle,
  Check,
  Trash2,
  RotateCcw,
  Layers,
  CopyX,
  FolderInput,
  Lock,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { BrowserTabItem, ClosedTabItem } from '../../state/types';
import {
  activateBrowserTab,
  closeBrowserTab,
  closeDuplicateBrowserTabs,
  hasRealChromeTabsApi,
  queryOpenTabs,
  queryRecentlyClosedTabs,
  restoreClosedTab,
} from '../../platform/tabs';
import {
  extractDomain,
  filterTabsByQuery,
  findDuplicateTabIds,
} from '../../state/domain';
import { formatText } from '../../i18n';
import { SiteIcon } from '../speeddial/SiteIcon';

interface TabManagerDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TabManagerDrawer: React.FC<TabManagerDrawerProps> = ({ isOpen, onClose }) => {
  const {
    t,
    addBookmark,
    activeWorkspace,
    isWorkspaceCurrentlyLocked,
    exportOpenTabsToDesktop,
  } = useApp();
  const [openTabs, setOpenTabs] = useState<BrowserTabItem[]>([]);
  const [closedTabs, setClosedTabs] = useState<ClosedTabItem[]>([]);
  const [filterQuery, setFilterQuery] = useState('');
  const [addedTabIds, setAddedTabIds] = useState<Record<number, boolean>>({});
  const [dedupNotice, setDedupNotice] = useState<string | null>(null);
  const timersRef = useRef<number[]>([]);

  const refreshTabs = useCallback(async () => {
    const [open, closed] = await Promise.all([
      queryOpenTabs(),
      queryRecentlyClosedTabs(),
    ]);
    setOpenTabs(open);
    setClosedTabs(closed);
  }, []);

  useEffect(() => {
    if (isOpen) {
      refreshTabs();
    } else {
      setDedupNotice(null);
    }
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, [isOpen, refreshTabs]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filteredOpenTabs = filterTabsByQuery(openTabs, filterQuery);
  const duplicateIds = findDuplicateTabIds(openTabs);
  const isRealExtension = hasRealChromeTabsApi();
  const isActiveLocked = isWorkspaceCurrentlyLocked(activeWorkspace.id);

  const handleAddTabToSpeedDial = (tab: BrowserTabItem) => {
    if (isActiveLocked) return;
    addBookmark(tab.title, tab.url);
    setAddedTabIds((prev) => ({ ...prev, [tab.id]: true }));
    const tid = window.setTimeout(() => {
      setAddedTabIds((prev) => ({ ...prev, [tab.id]: false }));
    }, 2000);
    timersRef.current.push(tid);
  };

  const handleCloseTab = async (tabId: number) => {
    await closeBrowserTab(tabId);
    await refreshTabs();
  };

  const handleRestoreClosed = async (sessionId: string) => {
    await restoreClosedTab(sessionId);
    await refreshTabs();
  };

  const handleSwitchToTab = async (tab: BrowserTabItem) => {
    await activateBrowserTab(tab.id);
    if (!isRealExtension) {
      await refreshTabs();
    }
  };

  const handleRemoveDuplicates = async () => {
    if (duplicateIds.length === 0) {
      setDedupNotice(t.tabs.noDuplicatesNotice);
    } else {
      const removed = await closeDuplicateBrowserTabs(duplicateIds);
      await refreshTabs();
      setDedupNotice(
        formatText(t.tabs.removedDuplicatesNotice, { count: removed })
      );
    }
    const tid = window.setTimeout(() => {
      setDedupNotice(null);
    }, 3200);
    timersRef.current.push(tid);
  };

  const handleExportAllTabsToDesktop = async () => {
    if (isActiveLocked) return;
    const latestTabs = await queryOpenTabs();
    setOpenTabs(latestTabs);
    const res = exportOpenTabsToDesktop(latestTabs);
    if (res.addedCount > 0) {
      const addedMap: Record<number, boolean> = {};
      for (const tab of latestTabs) {
        addedMap[tab.id] = true;
      }
      setAddedTabIds((prev) => ({ ...prev, ...addedMap }));
      setDedupNotice(
        formatText(t.tabs.exportAllResultNotice, { count: res.addedCount })
      );
      const resetBadgesTid = window.setTimeout(() => {
        setAddedTabIds({});
      }, 2200);
      timersRef.current.push(resetBadgesTid);
    } else {
      setDedupNotice(t.tabs.exportAllAlreadySavedNotice);
    }
    const tid = window.setTimeout(() => {
      setDedupNotice(null);
    }, 3400);
    timersRef.current.push(tid);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs spring-modal-backdrop"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t.tabs.panelTitle}
        data-testid="tab-manager-drawer"
        className="macos-modal-surface spring-drawer-slide w-full max-w-md h-full flex flex-col p-5 shadow-2xl border-l macos-border-strong"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-2 pb-4 border-b macos-border-subtle">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <Layers className="w-5 h-5 macos-accent-text shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-semibold tracking-tight macos-text-primary truncate">
                {t.tabs.panelTitle}
              </h2>
              <p
                data-testid="tabs-header-summary"
                className="text-[11px] macos-text-muted tabular-nums flex flex-wrap items-center gap-x-1.5"
              >
                <span>
                  {formatText(t.tabs.openCountSummary, {
                    count: openTabs.length,
                  })}
                </span>
                {duplicateIds.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span
                      data-testid="tabs-duplicates-count"
                      style={{ color: 'var(--accent-text)' }}
                      className="font-semibold"
                    >
                      {formatText(t.tabs.duplicatesCountSummary, {
                        count: duplicateIds.length,
                      })}
                    </span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="truncate">{activeWorkspace.name}</span>
                {!isRealExtension && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{t.tabs.demoBadge}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="remove-duplicate-tabs-btn"
              onClick={handleRemoveDuplicates}
              style={
                duplicateIds.length > 0
                  ? {
                      backgroundColor: 'var(--accent-soft)',
                      borderColor: 'var(--accent)',
                      color: 'var(--accent-text)',
                    }
                  : undefined
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                duplicateIds.length > 0
                  ? 'hover:opacity-90'
                  : 'macos-input-surface macos-border-subtle opacity-55 hover:opacity-80'
              }`}
            >
              <CopyX className="w-3.5 h-3.5 shrink-0" />
              <span>{t.tabs.removeDuplicates}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.tabs.closePanelAria}
              className="p-2 rounded-xl macos-row-hover transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {dedupNotice && (
          <div
            role="status"
            data-testid="tabs-dedup-notice"
            className="mt-3 px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-2 border macos-card-surface"
            style={{
              borderColor: 'var(--accent)',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--text-primary)',
            }}
          >
            <Check
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: 'var(--accent-text)' }}
            />
            <span>{dedupNotice}</span>
          </div>
        )}

        {isActiveLocked && (
          <div
            role="status"
            data-testid="tabs-locked-notice"
            className="mt-3 px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-2 border border-amber-500/35 bg-amber-500/12 text-amber-600 dark:text-amber-300"
          >
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>{t.workspaceLock.unlockRequiredNotice}</span>
          </div>
        )}

        {/* Quick Export All Open Tabs to Active Workspace */}
        <div className="mt-3">
          <button
            type="button"
            data-testid="export-open-tabs-btn"
            disabled={openTabs.length === 0 || isActiveLocked}
            onClick={() => void handleExportAllTabsToDesktop()}
            className="macos-accent-bg w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <FolderInput className="w-4 h-4 shrink-0" />
            <span>{t.tabs.exportAllToDesktop}</span>
          </button>
        </div>

        {/* Search Input */}
        <div className="my-3 relative">
          <Search className="w-4 h-4 macos-text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder={t.tabs.searchPlaceholder}
            aria-label={t.tabs.searchPlaceholder}
            autoFocus
            className="macos-input-surface w-full pl-9 pr-3.5 py-2.5 rounded-xl text-xs font-medium outline-none macos-accent-ring"
          />
        </div>

        {/* Scrollable Tabs List */}
        <div className="flex-1 overflow-y-auto space-y-5 pr-1">
          {/* Open Tabs Section */}
          <div>
            <div className="text-xs font-semibold macos-text-secondary mb-2 px-1">
              {formatText(t.tabs.openTabsSection, { count: filteredOpenTabs.length })}
            </div>

            {filteredOpenTabs.length === 0 ? (
              <div className="py-8 text-center text-xs macos-text-muted">
                {t.tabs.noMatchingTabs}
              </div>
            ) : (
              <div className="space-y-1.5">
                {filteredOpenTabs.map((tab) => {
                  const isAdded = Boolean(addedTabIds[tab.id]);
                  return (
                    <div
                      key={tab.id}
                      style={
                        tab.active
                          ? {
                              backgroundColor: 'var(--accent-soft)',
                              borderColor: 'var(--accent)',
                            }
                          : undefined
                      }
                      className={`group flex items-center justify-between gap-2.5 p-2.5 rounded-2xl transition-colors border ${
                        tab.active
                          ? ''
                          : 'macos-card-surface macos-row-hover'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSwitchToTab(tab)}
                        aria-label={`${t.tabs.switchToTab}: ${tab.title}`}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <SiteIcon
                          title={tab.title}
                          url={tab.url}
                          sizeClass="w-8 h-8"
                          iconScaleClass="text-xs"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate macos-text-primary">
                            {tab.title}
                          </div>
                          <div className="text-[11px] macos-text-muted truncate">
                            {extractDomain(tab.url)}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={isActiveLocked}
                          onClick={() => handleAddTabToSpeedDial(tab)}
                          aria-label={`${t.tabs.addToSpeedDial}: ${tab.title}`}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${
                            isAdded
                              ? 'bg-emerald-600 text-white'
                              : 'macos-input-surface hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)]'
                          }`}
                        >
                          {isAdded ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>{t.tabs.addedToSpeedDial}</span>
                            </>
                          ) : (
                            <>
                              <PlusCircle className="w-3 h-3" />
                              <span>{t.tabs.addToSpeedDial}</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCloseTab(tab.id)}
                          aria-label={`${t.tabs.closeTab}: ${tab.title}`}
                          className="p-1.5 rounded-xl opacity-70 hover:opacity-100 hover:bg-rose-500/20 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recently Closed Tabs Section */}
          {closedTabs.length > 0 && (
            <div className="pt-3 border-t macos-border-subtle">
              <div className="text-xs font-semibold macos-text-secondary mb-2 px-1">
                {t.tabs.recentlyClosedSection}
              </div>
              <div className="space-y-1.5">
                {closedTabs.map((closed) => (
                  <div
                    key={closed.sessionId}
                    className="macos-card-surface macos-row-hover flex items-center justify-between gap-2.5 p-2.5 rounded-2xl transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <SiteIcon
                        title={closed.title}
                        url={closed.url}
                        sizeClass="w-7 h-7"
                        iconScaleClass="text-[11px]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium truncate macos-text-primary">
                          {closed.title}
                        </div>
                        <div className="text-[11px] macos-text-muted truncate">
                          {extractDomain(closed.url)}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRestoreClosed(closed.sessionId)}
                      className="macos-input-surface inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium hover:bg-[var(--accent)] hover:text-[var(--accent-contrast)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{t.tabs.restoreTab}</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};

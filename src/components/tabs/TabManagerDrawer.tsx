import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  X,
  Search,
  PlusCircle,
  Check,
  Trash2,
  RotateCcw,
  Layers,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import { BrowserTabItem, ClosedTabItem } from '../../state/types';
import {
  activateBrowserTab,
  closeBrowserTab,
  hasRealChromeTabsApi,
  queryOpenTabs,
  queryRecentlyClosedTabs,
  restoreClosedTab,
} from '../../platform/tabs';
import { extractDomain, filterTabsByQuery } from '../../state/domain';
import { formatText } from '../../i18n';
import { SiteIcon } from '../speeddial/SiteIcon';

interface TabManagerDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TabManagerDrawer: React.FC<TabManagerDrawerProps> = ({ isOpen, onClose }) => {
  const { t, addBookmark, activeWorkspace } = useApp();
  const [openTabs, setOpenTabs] = useState<BrowserTabItem[]>([]);
  const [closedTabs, setClosedTabs] = useState<ClosedTabItem[]>([]);
  const [filterQuery, setFilterQuery] = useState('');
  const [addedTabIds, setAddedTabIds] = useState<Record<number, boolean>>({});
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
    }
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, [isOpen, refreshTabs]);

  if (!isOpen) return null;

  const filteredOpenTabs = filterTabsByQuery(openTabs, filterQuery);
  const isRealExtension = hasRealChromeTabsApi();

  const handleAddTabToSpeedDial = (tab: BrowserTabItem) => {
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

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t.tabs.panelTitle}
        data-testid="tab-manager-drawer"
        className="macos-modal-surface w-full max-w-md h-full flex flex-col p-5 shadow-2xl border-l macos-border-strong"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b macos-border-subtle">
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 macos-accent-text" />
            <div>
              <h2 className="text-base font-semibold tracking-tight macos-text-primary">
                {t.tabs.panelTitle}
              </h2>
              <p className="text-[11px] macos-text-muted">
                {activeWorkspace.name} {!isRealExtension ? `· ${t.tabs.demoBadge}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть панель вкладок"
            className="p-2 rounded-xl macos-row-hover transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Input */}
        <div className="my-3.5 relative">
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
                          onClick={() => handleAddTabToSpeedDial(tab)}
                          aria-label={`${t.tabs.addToSpeedDial}: ${tab.title}`}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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
                          className="p-1.5 rounded-xl opacity-70 hover:opacity-100 hover:bg-rose-500/20 hover:text-rose-400 transition-colors cursor-pointer"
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
                        iconScaleClass="text-[10px]"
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

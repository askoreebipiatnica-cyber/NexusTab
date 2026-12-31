import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  ChevronDown,
  ExternalLink,
  Layers,
  ArrowRight,
  X,
} from 'lucide-react';
import { useApp } from '../../state/AppContext';
import {
  extractDomain,
  filterBookmarksByQuery,
  filterTabsByQuery,
  SEARCH_ENGINES,
  TRASH_WORKSPACE_ID,
} from '../../state/domain';
import { openExternalUrl } from '../../utils/navigation';
import { BrowserTabItem, SearchEngineId } from '../../state/types';
import { formatText, getIntlLocaleForLanguage } from '../../i18n';
import { activateBrowserTab, queryOpenTabs } from '../../platform/tabs';
import { SiteIcon } from './SiteIcon';
import { useStaticObstacleZone } from '../layout/DesktopDraggable';

export const SEARCH_FILTER_DEBOUNCE_MS = 90;
export const SEARCH_TABS_QUERY_DEBOUNCE_MS = 160;

const ENGINE_ORDER: SearchEngineId[] = [
  'google',
  'yandex',
  'duckduckgo',
  'bing',
  'perplexity',
];

export const SearchBar: React.FC = () => {
  const { state, t, updateSettings, isWorkspaceCurrentlyLocked } = useApp();
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedQuery, setDebouncedQuery] = useState<string>('');
  const [engineMenuOpen, setEngineMenuOpen] = useState(false);
  const [openTabs, setOpenTabs] = useState<BrowserTabItem[]>([]);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [isFocused, setIsFocused] = useState<boolean>(false);
  const [now, setNow] = useState<Date>(() => new Date());
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const showSearchBar = state.settings.showSearchBar;
  const showClock = state.settings.showClock !== false;

  useStaticObstacleZone(
    'static-search-bar',
    containerRef,
    showSearchBar || showClock
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  // Debounce Spotlight filtering so rapid typing avoids unnecessary scans on every keystroke
  useEffect(() => {
    if (searchQuery.trim().length === 0) {
      setDebouncedQuery('');
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, SEARCH_FILTER_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const currentEngine =
    SEARCH_ENGINES[state.settings.defaultSearchEngine] || SEARCH_ENGINES.google;
  const intlLocale = getIntlLocaleForLanguage(state.settings.language);
  const formattedTime = new Intl.DateTimeFormat(intlLocale, {
    hour: '2-digit',
    minute: '2-digit',
  }).format(now);
  const formattedDate = new Intl.DateTimeFormat(intlLocale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now);

  useEffect(() => {
    if (showSearchBar && state.settings.autoFocusSearch && inputRef.current) {
      inputRef.current.focus();
    }
  }, [showSearchBar, state.settings.autoFocusSearch]);

  useEffect(() => {
    if (!showSearchBar) return;
    const handleGlobalSearchShortcut = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        !e.altKey &&
        !e.shiftKey &&
        e.key.toLowerCase() === 'k'
      ) {
        e.preventDefault();
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select();
          setIsFocused(true);
        }
      }
    };
    window.addEventListener('keydown', handleGlobalSearchShortcut);
    return () => window.removeEventListener('keydown', handleGlobalSearchShortcut);
  }, [showSearchBar]);

  // Debounced open-tabs lookup to prevent spamming chrome.tabs.query while typing
  useEffect(() => {
    let active = true;
    const trimmed = searchQuery.trim();
    if (!showSearchBar || trimmed.length === 0) {
      setOpenTabs([]);
      return;
    }
    const timer = window.setTimeout(() => {
      queryOpenTabs()
        .then((tabs) => {
          if (active) setOpenTabs(tabs);
        })
        .catch(() => {
          if (active) setOpenTabs([]);
        });
    }, SEARCH_TABS_QUERY_DEBOUNCE_MS);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [showSearchBar, searchQuery]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setEngineMenuOpen(false);
        setIsFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Gather all bookmarks from unlocked, non-trash workspaces for Spotlight suggestions (memoized)
  const allWorkspaceItems = useMemo(
    () =>
      state.workspaces
        .filter((ws) => ws.id !== TRASH_WORKSPACE_ID && !isWorkspaceCurrentlyLocked(ws.id))
        .flatMap((ws) => ws.items),
    [state.workspaces, isWorkspaceCurrentlyLocked]
  );

  const matchedBookmarks = useMemo(() => {
    if (debouncedQuery.trim().length === 0) return [];
    return filterBookmarksByQuery(allWorkspaceItems, debouncedQuery).slice(0, 5);
  }, [allWorkspaceItems, debouncedQuery]);

  const matchedTabs = useMemo(() => {
    if (debouncedQuery.trim().length === 0) return [];
    return filterTabsByQuery(openTabs, debouncedQuery).slice(0, 4);
  }, [openTabs, debouncedQuery]);

  if (!showSearchBar && !showClock) {
    return null;
  }

  const totalSuggestions = matchedBookmarks.length + matchedTabs.length;

  const openUrl = (url: string, isBookmarkMatch = false) => {
    openExternalUrl(
      url,
      state.settings.openInNewTab,
      isBookmarkMatch
        ? { switchToExistingTab: state.settings.switchToExistingTabForBookmarks }
        : undefined
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (totalSuggestions > 0) {
        setSelectedIndex((prev) => (prev + 1) % (totalSuggestions + 1));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (totalSuggestions > 0) {
        setSelectedIndex(
          (prev) => (prev - 1 + totalSuggestions + 1) % (totalSuggestions + 1)
        );
      }
    } else if (e.key === 'Escape') {
      setSearchQuery('');
      setDebouncedQuery('');
      setIsFocused(false);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const q = searchQuery.trim();
      if (!q) return;

      if (selectedIndex > 0 && selectedIndex <= matchedBookmarks.length) {
        const bm = matchedBookmarks[selectedIndex - 1];
        openUrl(bm.url, true);
        return;
      }
      if (
        selectedIndex > matchedBookmarks.length &&
        selectedIndex <= matchedBookmarks.length + matchedTabs.length
      ) {
        const tab = matchedTabs[selectedIndex - matchedBookmarks.length - 1];
        activateBrowserTab(tab.id);
        setSearchQuery('');
        setDebouncedQuery('');
        return;
      }

      openUrl(`${currentEngine.searchUrl}${encodeURIComponent(q)}`);
    }
  };

  const isAutocompleteOpen =
    showSearchBar && isFocused && searchQuery.trim().length > 0;

  return (
    <div
      ref={containerRef}
      data-testid="floating-search-bar"
      className="relative w-full max-w-[660px] mx-auto pointer-events-auto z-30"
    >
      {showSearchBar && (
        <div className="relative w-full">
          <div
            style={
              isFocused
                ? {
                    borderColor: 'var(--accent)',
                    boxShadow:
                      '0 0 0 2px var(--accent-soft), var(--spatial-glass-shadow-elevated)',
                    transform: 'scale(1.012)',
                    transition:
                      'transform var(--spring-snappy-ms, 420ms) var(--spring-snappy), border-color 180ms ease, box-shadow 220ms ease',
                  }
                : {
                    transform: 'scale(1)',
                    transition:
                      'transform var(--spring-snappy-ms, 420ms) var(--spring-snappy), border-color 180ms ease, box-shadow 220ms ease',
                  }
            }
            className="macos-glass flex items-center gap-2.5 px-4 h-12 rounded-full"
          >
            {/* Engine Selector Button (flat inline with hairline divider) */}
            <div className="relative shrink-0 pr-2.5 border-r border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => setEngineMenuOpen((prev) => !prev)}
                aria-label={t.search.switchEngine}
                className="macos-row-hover flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-medium macos-text-secondary hover:macos-text-primary transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: currentEngine.accentColor }}
                />
                <span>{currentEngine.name}</span>
                <ChevronDown className="w-3 h-3 opacity-60" />
              </button>

              {engineMenuOpen && (
                <div className="absolute left-0 top-full mt-2 w-44 macos-modal-surface spring-popover-pop rounded-xl p-1.5 shadow-2xl z-50 cursor-default">
                  {ENGINE_ORDER.map((engId) => {
                    const eng = SEARCH_ENGINES[engId];
                    const isActive = eng.id === currentEngine.id;
                    return (
                      <button
                        key={eng.id}
                        type="button"
                        onClick={() => {
                          updateSettings({ defaultSearchEngine: eng.id });
                          setEngineMenuOpen(false);
                          inputRef.current?.focus();
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          isActive ? 'macos-accent-bg' : 'macos-row-hover'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: eng.accentColor }}
                          />
                          <span>{eng.name}</span>
                        </span>
                        {isActive && (
                          <span className="text-[10px] opacity-90">✓</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <Search className="w-4 h-4 macos-text-muted shrink-0 ml-0.5 pointer-events-none" />

            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setIsFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSelectedIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder={formatText(t.search.placeholder, {
                engine: currentEngine.name,
              })}
              aria-label={formatText(t.search.placeholder, {
                engine: currentEngine.name,
              })}
              className="flex-1 min-w-0 bg-transparent border-none outline-none text-sm font-medium macos-text-primary placeholder:opacity-60 cursor-text select-text pr-1"
            />

            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setDebouncedQuery('');
                  inputRef.current?.focus();
                }}
                aria-label={t.search.clearSearch}
                className="p-1 rounded-lg macos-row-hover opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            <kbd
              data-testid="search-shortcut-badge"
              className="hidden sm:inline-flex items-center px-1 text-[10.5px] font-mono font-medium tracking-tight macos-text-muted opacity-65 shrink-0 select-none pointer-events-none"
            >
              Ctrl K
            </kbd>
          </div>

          {/* Spotlight Live Autocomplete Dropdown for Bookmarks + Open Tabs */}
          {isAutocompleteOpen && (
            <div className="absolute left-0 right-0 top-full mt-2 macos-modal-surface spring-popover-pop rounded-2xl p-2 shadow-2xl z-50 max-h-96 overflow-y-auto cursor-default">
              {/* Primary Web Search Action */}
              <button
                type="button"
                onClick={() =>
                  openUrl(
                    `${currentEngine.searchUrl}${encodeURIComponent(
                      searchQuery.trim()
                    )}`
                  )
                }
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left text-xs font-medium transition-colors cursor-pointer ${
                  selectedIndex === 0 ? 'macos-accent-bg' : 'macos-row-hover'
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <Search className="w-4 h-4 shrink-0" />
                  <span className="truncate font-semibold">{searchQuery}</span>
                </div>
                <span className="text-[11px] opacity-80 whitespace-nowrap shrink-0 ml-2">
                  {formatText(t.search.pressEnter, {
                    engine: currentEngine.name,
                  })}
                </span>
              </button>

              {/* Matching Speed Dial Bookmarks */}
              {matchedBookmarks.length > 0 && (
                <div className="mt-2 pt-2 border-t macos-border-subtle">
                  <div className="px-3 py-1 text-[11px] font-semibold macos-text-muted">
                    {t.search.matchesBookmarks}
                  </div>
                  {matchedBookmarks.map((bm, idx) => {
                    const itemIdx = idx + 1;
                    const isSelected = selectedIndex === itemIdx;
                    return (
                      <button
                        key={bm.id}
                        type="button"
                        onClick={() => openUrl(bm.url, true)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                          isSelected ? 'macos-accent-bg' : 'macos-row-hover'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <SiteIcon
                            title={bm.title}
                            url={bm.url}
                            customIcon={bm.customIcon}
                            brandColor={bm.brandColor}
                            sizeClass="w-6 h-6"
                            iconScaleClass="text-[10px]"
                          />
                          <span className="font-medium truncate">
                            {bm.title}
                          </span>
                          <span className="opacity-65 truncate text-[11px]">
                            · {extractDomain(bm.url)}
                          </span>
                        </div>
                        <span className="flex items-center gap-1 text-[11px] opacity-80 whitespace-nowrap shrink-0 ml-2">
                          <span>{t.search.openSite}</span>
                          <ExternalLink className="w-3 h-3" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Matching Open Browser Tabs */}
              {matchedTabs.length > 0 && (
                <div className="mt-2 pt-2 border-t macos-border-subtle">
                  <div className="px-3 py-1 text-[11px] font-semibold macos-text-muted">
                    {t.search.matchesTabs}
                  </div>
                  {matchedTabs.map((tab, idx) => {
                    const itemIdx = matchedBookmarks.length + idx + 1;
                    const isSelected = selectedIndex === itemIdx;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          activateBrowserTab(tab.id);
                          setIsFocused(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                          isSelected ? 'macos-accent-bg' : 'macos-row-hover'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Layers className="w-4 h-4 shrink-0 opacity-75" />
                          <span className="font-medium truncate">
                            {tab.title}
                          </span>
                          <span className="opacity-65 truncate text-[11px]">
                            · {extractDomain(tab.url)}
                          </span>
                        </div>
                        <span className="flex items-center gap-1 text-[11px] opacity-80 whitespace-nowrap shrink-0 ml-2">
                          <span>{t.search.switchTab}</span>
                          <ArrowRight className="w-3 h-3" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Pinned Date & Time Always Below the Search Bar */}
      {showClock && (
        <div
          data-testid="search-clock-bar"
          className={`w-full pointer-events-none text-center text-[12.5px] font-normal macos-desktop-text macos-label-shadow select-none tracking-[0.005em] tabular-nums tabular-figures flex items-center justify-center gap-2 transition-opacity duration-150 ${
            showSearchBar ? 'mt-2.5' : 'py-1.5'
          } ${isAutocompleteOpen ? 'opacity-0' : 'opacity-100'}`}
        >
          <time
            dateTime={now.toISOString()}
            data-testid="search-clock-time"
            className="font-semibold tabular-nums tabular-figures"
          >
            {formattedTime}
          </time>
          <span className="opacity-45" aria-hidden="true">·</span>
          <time
            dateTime={now.toISOString().slice(0, 10)}
            data-testid="search-clock-date"
            className="opacity-75 tabular-nums tabular-figures"
          >
            {formattedDate}
          </time>
        </div>
      )}
    </div>
  );
};

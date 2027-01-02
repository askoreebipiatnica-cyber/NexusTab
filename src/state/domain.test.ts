import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySpeedDialItemsOrder,
  applyWorkspacesOrder,
  clampWidgetPosition,
  convertCelsius,
  convertCurrencyAmount,
  countryCodeToFlag,
  evaluateCalculatorBinary,
  extractBookmarkFromFolder,
  extractDomain,
  filterBookmarksByQuery,
  formatCoordinatesShort,
  formatGeocodingRegionCountry,
  getDomainInitials,
  mapWmoCodeToCategory,
  mergeItemsIntoFolder,
  moveSpeedDialItemToWorkspace,
  normalizeUrl,
  reorderSpeedDialItems,
  reorderWorkspaces,
  resolveCurrencyCrossRate,
  SPEEDDIAL_ITEM_DRAG_MIME,
} from './domain';
import {
  computeGridDragDecision,
  findHoveredWorkspaceDropId,
  FOLDER_MERGE_DWELL_MS,
  GRID_DND_HYSTERESIS_PX,
  GridSlotRect,
  moveArrayItemIndex,
} from '../utils/gridDnd';
import { NexusAppState, SpeedDialItem, Workspace } from './types';
import {
  extractDisplayDomain,
  pickToggleTargetTab,
  prioritizeWindowActiveTab,
  reconcileMruOrder,
  recordActivatedTab,
  removeClosedTabFromMru,
  sanitizeTabFavicon,
  sortTabsByMruOrder,
} from '../background/mru';
import {
  filterOverlayTabs,
  sanitizeOverlayFavicon,
} from '../content/tabSwitcher';
import {
  buildPendingRestorePrompt,
  captureSessionSnapshot,
  handleSessionMemoryStartupCheck,
  isRestorableTabUrl,
  parseRememberTabsSetting,
  PendingRestorePrompt,
  planTabsToRestore,
  sanitizeSessionTabs,
  SessionSnapshotRecord,
  shouldSkipSnapshotOnTabRemove,
} from '../background/sessionMemory';
import {
  createAnchoredPosition,
  resolveStoredPosition,
} from './layoutCollision';
import {
  classifyProbeResponseStatus,
  createEmptyRadioExclusionStore,
  discoverRadioServers,
  extractTopGenreTags,
  fetchFromRadioMirrors,
  filterAndSortStations,
  filterAvailableStations,
  getLocalizedCountryName,
  getPreferredStreamCandidates,
  isCatalogStale,
  isConfirmedNetworkPlaybackError,
  isPublicHttpHostname,
  parseLastCheckTimestamp,
  pickPreferredStreamUrl,
  probeStationStreamQuick,
  probeUnconfirmedStations,
  RADIO_DEFAULT_REFRESH_HOURS,
  RADIO_FALLBACK_SERVERS,
  reconcileExcludedStationsOnRefresh,
  sanitizeRadioCatalogCache,
  sanitizeRadioCountries,
  sanitizeRadioExclusionStore,
  sanitizeRadioServerHost,
  sanitizeRadioStations,
  sanitizeRadioUrl,
} from '../services/radioBrowser';
import {
  buildHomepageWellKnownCandidates,
  buildProtocolCandidates,
  cancelLowPriorityLogoRequests,
  evaluateLogoQuality,
  extractLogoCandidatesFromHtml,
  isLogoCacheRecordFresh,
  RADIO_LOGO_CACHE_MAX_BYTES,
  resetLogoEngineMemoryForTests,
  resolveStationLogo,
  sanitizeLogoUrl,
  selectLruEvictionIds,
} from '../services/radioLogoEngine';
import {
  countOpenNexusTabs,
  createIdleRadioSnapshot,
  enforceRadioTabModeLifecycle,
  ensureSingleRadioOffscreenDocument,
  normalizeSnapshotForColdOpen,
  RadioOffscreenPort,
  RadioPlaybackSnapshot,
  sanitizeRadioPlaybackSnapshot,
} from '../background/radioController';

test('normalizeUrl and extractDomain handle raw domains and full URLs', () => {
  assert.equal(normalizeUrl('github.com'), 'https://github.com');
  assert.equal(normalizeUrl('https://www.youtube.com/watch?v=1'), 'https://www.youtube.com/watch?v=1');
  assert.equal(extractDomain('https://www.notion.so/workspace'), 'notion.so');
  assert.equal(getDomainInitials('Telegram Web', 'https://web.telegram.org'), 'TW');
});

test('reorderSpeedDialItems moves item accurately', () => {
  const items: SpeedDialItem[] = [
    { id: '1', type: 'bookmark', title: 'Google', url: 'https://google.com' },
    { id: '2', type: 'bookmark', title: 'YouTube', url: 'https://youtube.com' },
    { id: '3', type: 'bookmark', title: 'GitHub', url: 'https://github.com' },
  ];
  const reordered = reorderSpeedDialItems(items, '3', '1');
  assert.deepEqual(
    reordered.map((i) => i.id),
    ['3', '1', '2']
  );
});

test('mergeItemsIntoFolder creates a folder from two bookmarks and extracts back', () => {
  const items: SpeedDialItem[] = [
    { id: '1', type: 'bookmark', title: 'Google', url: 'https://google.com' },
    { id: '2', type: 'bookmark', title: 'YouTube', url: 'https://youtube.com' },
  ];
  const merged = mergeItemsIntoFolder(items, '2', '1', 'Медиа', () => 'folder-99');
  assert.equal(merged.length, 1);
  assert.equal(merged[0].type, 'folder');
  if (merged[0].type === 'folder') {
    assert.equal(merged[0].id, 'folder-99');
    assert.equal(merged[0].children.length, 2);
  }

  // Extract one item out of the folder
  const afterExtract1 = extractBookmarkFromFolder(merged, 'folder-99', '2');
  assert.equal(afterExtract1.length, 2);
  assert.equal(afterExtract1[0].type, 'folder');
  assert.equal(afterExtract1[1].id, '2');

  // Extract last item out -> folder disappears automatically
  const afterExtract2 = extractBookmarkFromFolder(afterExtract1, 'folder-99', '1');
  assert.equal(afterExtract2.length, 2);
  assert.deepEqual(
    afterExtract2.map((i) => i.id),
    ['1', '2']
  );
});

test('filterBookmarksByQuery finds bookmarks both at top level and inside folders', () => {
  const items: SpeedDialItem[] = [
    { id: '1', type: 'bookmark', title: 'GitHub', url: 'https://github.com' },
    {
      id: 'f1',
      type: 'folder',
      title: 'Dev Tools',
      children: [
        { id: '2', type: 'bookmark', title: 'Vercel', url: 'https://vercel.com' },
      ],
    },
  ];
  const matches = filterBookmarksByQuery(items, 'vercel');
  assert.equal(matches.length, 1);
  assert.equal(matches[0].title, 'Vercel');
});

test('weather 8 scenes, position clamping, geocoding formatting, calculator, and currency pure logic works deterministically', () => {
  assert.equal(mapWmoCodeToCategory(0, false), 'clear-day');
  assert.equal(mapWmoCodeToCategory(0, true), 'clear-night');
  assert.equal(mapWmoCodeToCategory(2, false), 'partly-cloudy');
  assert.equal(mapWmoCodeToCategory(3, false), 'cloudy');
  assert.equal(mapWmoCodeToCategory(45, false), 'fog');
  assert.equal(mapWmoCodeToCategory(61, false), 'rain');
  assert.equal(mapWmoCodeToCategory(73, false), 'snow');
  assert.equal(mapWmoCodeToCategory(95, false), 'storm');

  assert.deepEqual(clampWidgetPosition(-50, 950, 320, 180, 1280, 800, 12), {
    x: 12,
    y: 608,
  });
  assert.deepEqual(clampWidgetPosition(200, 150, 320, 180, 1280, 800, 12), {
    x: 200,
    y: 150,
  });

  assert.equal(convertCelsius(20, 'C'), 20);
  assert.equal(convertCelsius(20, 'F'), 68);

  assert.equal(countryCodeToFlag('RU'), '🇷🇺');
  assert.equal(countryCodeToFlag('JP'), '🇯🇵');
  assert.equal(formatGeocodingRegionCountry('Санкт-Петербург', 'Санкт-Петербург', 'Россия'), 'Россия');
  assert.equal(formatGeocodingRegionCountry('Казань', 'Татарстан', 'Россия'), 'Татарстан, Россия');
  assert.equal(formatCoordinatesShort(59.9386, 30.3141), '59.94°N, 30.31°E');

  assert.equal(evaluateCalculatorBinary(12.5, 4, '×'), 50);
  assert.equal(evaluateCalculatorBinary(100, 4, '÷'), 25);
  assert.equal(Number.isNaN(evaluateCalculatorBinary(10, 0, '÷')), true);

  assert.equal(convertCurrencyAmount(100, 0.92), '92.00');
});

import {
  buildRp5Url,
  computeFeelsLikeC,
  mapMetNoSymbolToCategory,
  mapWttrCodeToCategory,
} from '../services/weatherProviders';

test('multi-provider weather mappers (MET.no, wttr.in) and rp5 URL builder work deterministically', () => {
  assert.equal(mapMetNoSymbolToCategory('clearsky_day', false), 'clear-day');
  assert.equal(mapMetNoSymbolToCategory('clearsky_night', false), 'clear-night');
  assert.equal(mapMetNoSymbolToCategory('partlycloudy_day', false), 'partly-cloudy');
  assert.equal(mapMetNoSymbolToCategory('cloudy', false), 'cloudy');
  assert.equal(mapMetNoSymbolToCategory('fog', false), 'fog');
  assert.equal(mapMetNoSymbolToCategory('lightrainshowers_day', false), 'rain');
  assert.equal(mapMetNoSymbolToCategory('heavysnow', false), 'snow');
  assert.equal(mapMetNoSymbolToCategory('heavyrainandthunder', false), 'storm');

  assert.equal(mapWttrCodeToCategory(113, false), 'clear-day');
  assert.equal(mapWttrCodeToCategory(113, true), 'clear-night');
  assert.equal(mapWttrCodeToCategory(116, false), 'partly-cloudy');
  assert.equal(mapWttrCodeToCategory(122, false), 'cloudy');
  assert.equal(mapWttrCodeToCategory(248, false), 'fog');
  assert.equal(mapWttrCodeToCategory(296, false), 'rain');
  assert.equal(mapWttrCodeToCategory(338, false), 'snow');
  assert.equal(mapWttrCodeToCategory(389, false), 'storm');

  assert.equal(typeof computeFeelsLikeC(-5, 4.5, 80), 'number');
  assert.equal(buildRp5Url('Москва'), 'https://rp5.ru/?q=%D0%9C%D0%BE%D1%81%D0%BA%D0%B2%D0%B0');
});

import {
  clampToSafeArea,
  clampToViewport,
  COLLISION_GAP,
  findNearestFreePosition,
  getDefaultElementPosition,
  getRegisteredObstacles,
  hasAnyCollision,
  rectsOverlapWithGap,
  registerLayoutRect,
  resolveAxisSeparatedMove,
  resolveWidgetCollision,
  unregisterLayoutRect,
} from './layoutCollision';

test('anti-overlap collision engine clamps to 16px margins, slides along obstacles with 14px gap, and finds nearest free position', () => {
  // 1. 16px viewport edge clamping
  assert.deepEqual(clampToViewport(-30, 990, 300, 200, 1440, 900), {
    x: 16,
    y: 684,
  });

  // 2. Search bar default top-center placement (top: 16px)
  const searchDefault = getDefaultElementPosition('search', 510, 46, 1440, 900);
  assert.equal(searchDefault.y, 16);
  assert.equal(searchDefault.x, 465);

  // 3. Axis-separated physical sliding against an obstacle
  const obstacles = [{ id: 'search', x: 465, y: 16, width: 510, height: 46 }];
  // Weather widget at (100, 16) moving right toward search bar at x=465 while also moving down to y=30
  const slid = resolveAxisSeparatedMove({
    currentX: 100,
    currentY: 16,
    targetX: 300,
    targetY: 30,
    width: 300,
    height: 180,
    obstacles,
    ignoreId: 'weather',
    viewportWidth: 1440,
    viewportHeight: 900,
  });
  // Must stop along X at 465 - 14 - 300 = 151 while still sliding freely along Y to 30
  assert.equal(slid.x, 465 - COLLISION_GAP - 300);
  assert.equal(slid.y, 30);
  assert.equal(
    rectsOverlapWithGap(
      { x: slid.x, y: slid.y, width: 300, height: 180 },
      obstacles[0],
      COLLISION_GAP
    ),
    false
  );

  // 4. Nearest free position when released directly on top of an obstacle
  const rescued = findNearestFreePosition({
    targetX: 480,
    targetY: 20,
    width: 300,
    height: 180,
    obstacles,
    ignoreId: 'weather',
    viewportWidth: 1440,
    viewportHeight: 900,
  });
  assert.equal(
    rectsOverlapWithGap(
      { x: rescued.x, y: rescued.y, width: 300, height: 180 },
      obstacles[0],
      COLLISION_GAP
    ),
    false
  );

  // 5. Closing a widget (unregisterLayoutRect) immediately removes its bounding box from collision engine
  registerLayoutRect({ id: 'notes', x: 1120, y: 80, width: 280, height: 220 });
  assert.equal(
    getRegisteredObstacles().some((r) => r.id === 'notes'),
    true
  );
  unregisterLayoutRect('notes');
  assert.equal(
    getRegisteredObstacles().some((r) => r.id === 'notes'),
    false
  );
});

import { isSafeHttpUrl, sanitizeHttpUrl } from './domain';
import { parseAndSanitizeAppState } from '../platform/storage';
import { isSafeRasterDataUrl } from '../platform/imageUtils';

test('security hardening: blocks javascript/data/vbscript/file URLs, prevents JSON prototype pollution, blocks SVG data URLs, and computes 0.1 + 0.2 = 0.3', () => {
  // 1. Strict HTTP/HTTPS URL validation
  assert.equal(sanitizeHttpUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeHttpUrl('JAVASCRIPT://%0Aalert(document.domain)'), null);
  assert.equal(sanitizeHttpUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeHttpUrl('vbscript:msgbox(1)'), null);
  assert.equal(sanitizeHttpUrl('file:///etc/passwd'), null);
  assert.equal(isSafeHttpUrl('javascript:void(0)'), false);
  assert.equal(sanitizeHttpUrl('example.com'), 'https://example.com');
  assert.equal(isSafeHttpUrl('https://developer.mozilla.org/en-US/docs/Web/CSS'), true);

  // 2. Floating-point precision & NaN/Infinity guard in Calculator
  assert.equal(evaluateCalculatorBinary(0.1, 0.2, '+'), 0.3);
  assert.equal(Number.isNaN(evaluateCalculatorBinary(NaN, 5, '+')), true);
  assert.equal(Number.isNaN(evaluateCalculatorBinary(Infinity, 5, '×')), true);

  // 3. Raster Data URL allowlist (blocks SVG XSS)
  assert.equal(
    isSafeRasterDataUrl('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='),
    true
  );
  assert.equal(
    isSafeRasterDataUrl('data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9ImFsZXJ0KDEpIj48L3N2Zz4='),
    false
  );

  // 4. JSON backup sanitization: strips __proto__, drops malicious bookmark URLs & SVG wallpapers, and fills missing widgets state
  const maliciousJson = JSON.stringify({
    __proto__: { polluted: true },
    workspaces: [
      {
        id: 'ws-1',
        name: 'Test',
        icon: 'folder',
        items: [
          {
            id: 'bm-safe',
            type: 'bookmark',
            title: 'GitHub',
            url: 'https://github.com',
            customIcon: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
          },
          {
            id: 'bm-xss',
            type: 'bookmark',
            title: 'XSS',
            url: 'javascript:alert(1)',
          },
        ],
      },
    ],
    settings: {
      wallpaperType: 'custom',
      customWallpaperDataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
      columns: 999,
    },
  });

  const sanitized = parseAndSanitizeAppState(maliciousJson);
  assert.notEqual(sanitized, null);
  if (sanitized) {
    assert.equal(({} as Record<string, unknown>).polluted, undefined);
    // Malicious javascript: bookmark must be filtered out
    assert.equal(sanitized.workspaces[0].items.length, 1);
    const safeBm = sanitized.workspaces[0].items[0];
    assert.equal(safeBm.type, 'bookmark');
    if (safeBm.type === 'bookmark') {
      assert.equal(safeBm.url, 'https://github.com');
      // SVG customIcon must be stripped
      assert.equal(safeBm.customIcon, undefined);
    }
    // SVG customWallpaperDataUrl must be stripped and wallpaperType reverted to gradient
    assert.equal(sanitized.settings.customWallpaperDataUrl, undefined);
    assert.equal(sanitized.settings.wallpaperType, 'gradient');
    // Out-of-range columns (999) clamped to max 8
    assert.equal(sanitized.settings.columns, 8);
    // Missing widgets object populated safely from defaults
    assert.equal(typeof sanitized.widgets.enabled.weather, 'boolean');
  }
});

import {
  normalizeThemeId,
  resolveAccentTokens,
  resolveConcreteTheme,
  resolveDesktopTextTokens,
  THEME_GALLERY_CARDS,
  THEMES,
} from '../themes/themes';

test('10-theme registry, accent color tokens, desktop contrast adaptation, and JSON backup import validation work deterministically', () => {
  // 1. All 10 themes exist in gallery
  assert.equal(THEME_GALLERY_CARDS.length, 10);
  assert.equal(normalizeThemeId('light'), 'macos-light');
  assert.equal(normalizeThemeId('dark'), 'macos-dark');
  assert.equal(normalizeThemeId('nordic-frost'), 'nordic-frost');
  assert.equal(normalizeThemeId('unknown-theme'), 'macos-dark');

  // 2. Auto theme resolution
  assert.equal(resolveConcreteTheme('auto', true).id, 'macos-dark');
  assert.equal(resolveConcreteTheme('auto', false).id, 'macos-light');

  // 3. Accent tokens resolution (theme default, preset, and custom hex)
  const nordicTheme = THEMES['nordic-frost'];
  const defaultAccent = resolveAccentTokens(nordicTheme, 'theme', '#ff0000');
  assert.equal(defaultAccent.accent, '#88c0d0');

  const purpleAccent = resolveAccentTokens(nordicTheme, 'purple', '#ff0000');
  assert.equal(purpleAccent.accent, '#8b5cf6');

  const customAccent = resolveAccentTokens(nordicTheme, 'custom', '#10b981');
  assert.equal(customAccent.accent, '#10b981');
  assert.equal(customAccent.accentSoft, 'rgba(16, 185, 129, 0.20)');

  // 4. Desktop contrast adaptation for transparent elements (WeatherWidget, Logo, SpeedDial labels)
  const warmPaper = THEMES['warm-paper'];
  const lightThemeTokens = resolveDesktopTextTokens({
    theme: warmPaper,
    desktopTextColorMode: 'auto',
    wallpaperType: 'gradient',
    wallpaperId: 'warm-paper',
    solidColor: '#0f172a',
    syncWallpaperWithTheme: true,
  });
  assert.equal(lightThemeTokens.desktopText, '#2c221e');

  const forcedLightText = resolveDesktopTextTokens({
    theme: warmPaper,
    desktopTextColorMode: 'light',
    wallpaperType: 'gradient',
    wallpaperId: 'warm-paper',
    solidColor: '#0f172a',
    syncWallpaperWithTheme: true,
  });
  assert.equal(forcedLightText.desktopText, '#ffffff');

  // 5. Storage backup sanitization preserves valid theme/accent settings and sanitizes invalid ones
  const backupJson = JSON.stringify({
    workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
    settings: {
      theme: 'sonoma-dusk',
      accentColor: 'amber',
      customAccentColor: '#f59e0b',
      syncWallpaperWithTheme: false,
      desktopTextColorMode: 'dark',
    },
  });
  const imported = parseAndSanitizeAppState(backupJson);
  assert.notEqual(imported, null);
  if (imported) {
    assert.equal(imported.settings.theme, 'sonoma-dusk');
    assert.equal(imported.settings.accentColor, 'amber');
    assert.equal(imported.settings.customAccentColor, '#f59e0b');
    assert.equal(imported.settings.syncWallpaperWithTheme, false);
    assert.equal(imported.settings.desktopTextColorMode, 'dark');
  }
});

import {
  buildFaviconCascade,
  classifyFaviconDisplay,
  computeOptimalIconRenderSize,
  evictCachedFaviconUrl,
  extractCleanHostname,
  normalizeBookmarkUrlInput,
  resolveSiteIconPresentation,
  shouldCacheResolvedFavicon,
  suggestTitleFromUrl,
} from '../utils/favicon';
import { computeDefaultSearchBarWidth } from './layoutCollision';

test('favicon cascade, URL normalization, domain title suggestion, wider search bar centering, and layout schema v2 migration work deterministically', () => {
  // 1. Bare domain normalization & plausible hostname checks
  assert.equal(normalizeBookmarkUrlInput('ozon'), null);
  assert.equal(normalizeBookmarkUrlInput('ozon.ru'), 'https://ozon.ru');
  assert.equal(
    normalizeBookmarkUrlInput('wildberries.ru/catalog/123'),
    'https://wildberries.ru/catalog/123'
  );
  assert.equal(extractCleanHostname('https://www.ozon.ru/cart'), 'ozon.ru');

  // 2. Smart domain-to-title suggestion
  assert.equal(suggestTitleFromUrl('ozon.ru'), 'Ozon');
  assert.equal(suggestTitleFromUrl('https://www.wildberries.ru'), 'Wildberries');
  assert.equal(suggestTitleFromUrl('youtube.com'), 'YouTube');
  assert.equal(suggestTitleFromUrl('habr.com'), 'Хабр');
  assert.equal(suggestTitleFromUrl('my-cool-store.co.uk'), 'My Cool Store');

  // 3. Multi-provider high-resolution favicon cascade order
  const cascade = buildFaviconCascade({
    url: 'ozon.ru',
    isExtensionRuntime: false,
  });
  assert.equal(cascade.length, 4);
  assert.equal(cascade[0].kind, 'google');
  assert.equal(
    cascade[0].url,
    'https://www.google.com/s2/favicons?domain=ozon.ru&sz=256'
  );
  assert.equal(cascade[1].kind, 'apple-touch-icon');
  assert.equal(cascade[1].url, 'https://ozon.ru/apple-touch-icon.png');
  assert.equal(cascade[2].kind, 'ddg');
  assert.equal(cascade[2].url, 'https://icons.duckduckgo.com/ip3/ozon.ru.ico');
  assert.equal(cascade[3].kind, 'origin-ico');
  assert.equal(cascade[3].url, 'https://ozon.ru/favicon.ico');

  // Legacy sz=128 or broken Yandex v2 URLs must not be pinned in v2 cache
  setCachedFaviconUrl(
    'legacy-test.example',
    'https://www.google.com/s2/favicons?domain=legacy-test.example&sz=128'
  );
  assert.equal(getCachedFaviconUrl('legacy-test.example'), null);
  setCachedFaviconUrl(
    'legacy-test.example',
    'https://favicon.yandex.net/favicon/v2/https://legacy-test.example?size=128&stub=1'
  );
  assert.equal(getCachedFaviconUrl('legacy-test.example'), null);

  const customDataUrl =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const cascadeWithCustom = buildFaviconCascade({
    url: 'ozon.ru',
    customIcon: customDataUrl,
    isExtensionRuntime: false,
  });
  assert.equal(cascadeWithCustom[0].kind, 'custom');
  assert.equal(cascadeWithCustom[0].url, customDataUrl);

  // 4. Wider SearchBar width clamp(320px, 46vw, 680px) & strict horizontal centering
  const widthAt1440 = computeDefaultSearchBarWidth(1440);
  assert.equal(widthAt1440, 662);
  const posAt1440 = getDefaultElementPosition(
    'search',
    widthAt1440,
    46,
    1440,
    900
  );
  assert.equal(posAt1440.x, Math.round((1440 - 662) / 2));
  assert.equal(posAt1440.y, 16);

  // 5. Layout schema v2 migration resets legacy v1 or non-manual search bar position to null
  const legacyV1StateJson = JSON.stringify({
    version: 1,
    workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
    widgets: {
      positions: {
        search: { xPct: 18.5, yPct: 1.8 },
        notes: { xPct: 70, yPct: 10 },
      },
    },
  });
  const migratedV1 = parseAndSanitizeAppState(legacyV1StateJson);
  assert.notEqual(migratedV1, null);
  if (migratedV1) {
    assert.equal(migratedV1.version, 3);
    assert.equal(migratedV1.widgets.positions?.search, null);
    assert.deepEqual(migratedV1.widgets.positions?.notes, {
      xPct: 70,
      yPct: 10,
    });
  }

  // V2 state with explicit isManualPosition: true preserves user's dragged search position
  const manualV2StateJson = JSON.stringify({
    version: 2,
    workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
    widgets: {
      positions: {
        search: { xPct: 24.5, yPct: 12.0, isManualPosition: true },
      },
    },
  });
  const preservedV2 = parseAndSanitizeAppState(manualV2StateJson);
  assert.notEqual(preservedV2, null);
  if (preservedV2) {
    assert.deepEqual(preservedV2.widgets.positions?.search, {
      xPct: 24.5,
      yPct: 12.0,
      isManualPosition: true,
    });
  }
});

import { applyAtomicThemeSettings } from '../themes/themes';
import { createDefaultAppState } from './defaultState';

test('atomic one-click theme application and complete surface/calculator/accent-contrast tokens across all themes', () => {
  // 1. Every concrete theme defines distinct surfaceModal, surfaceSidebar, surfaceCard, surfaceInput, calcBtnBg, calcBtnOpBg, and accentContrast
  const themeList = Object.values(THEMES);
  assert.equal(themeList.length, 9);
  for (const theme of themeList) {
    assert.ok(theme.tokens.bgWallpaper.length > 10);
    assert.ok(theme.tokens.surfaceModal.length > 5);
    assert.ok(theme.tokens.surfaceSidebar.length > 5);
    assert.ok(theme.tokens.surfaceCard.length > 5);
    assert.ok(theme.tokens.surfaceInput.length > 5);
    assert.ok(theme.tokens.textPrimary.length > 3);
    assert.ok(theme.tokens.textSecondary.length > 3);
    assert.ok(theme.tokens.textMuted.length > 3);
    assert.ok(theme.tokens.borderSubtle.length > 5);
    assert.ok(theme.tokens.borderStrong.length > 5);
    assert.ok(theme.tokens.accentContrast.length > 3);
    assert.ok(theme.tokens.calcBtnBg.length > 5);
    assert.ok(theme.tokens.calcBtnFnBg.length > 5);
    assert.ok(theme.tokens.calcBtnOpBg.length > 3);
    assert.ok(theme.tokens.scrollbarThumb.length > 5);
  }

  // Distinct surface palettes across light, warm paper, OLED, nordic, and sunset themes
  assert.notEqual(
    THEMES['macos-light'].tokens.surfaceModal,
    THEMES['warm-paper'].tokens.surfaceModal
  );
  assert.notEqual(
    THEMES['macos-dark'].tokens.surfaceModal,
    THEMES['amoled-obsidian'].tokens.surfaceModal
  );
  assert.notEqual(
    THEMES['nordic-frost'].tokens.surfaceModal,
    THEMES['sonoma-dusk'].tokens.surfaceModal
  );
  assert.notEqual(
    THEMES['evergreen'].tokens.surfaceModal,
    THEMES['midnight-indigo'].tokens.surfaceModal
  );

  // High-contrast text on bright accents in Nordic Frost and Graphite Mono
  assert.equal(THEMES['nordic-frost'].tokens.accentContrast, '#1d212a');
  assert.equal(THEMES['graphite-mono'].tokens.accentContrast, '#18181b');
  assert.equal(THEMES['macos-dark'].tokens.accentContrast, '#ffffff');

  // 2. Atomic theme switch resets custom accent, custom wallpaper, and desktop text mode to the theme's native preset
  const initial = {
    ...createDefaultAppState().settings,
    accentColor: 'pink' as const,
    desktopTextColorMode: 'light' as const,
    syncWallpaperWithTheme: false,
    wallpaperType: 'solid' as const,
    solidColor: '#123456',
    customWallpaperDataUrl: 'data:image/png;base64,AAA=',
  };

  const afterWarmPaper = applyAtomicThemeSettings(
    initial,
    { theme: 'warm-paper' },
    true
  );
  assert.equal(afterWarmPaper.theme, 'warm-paper');
  assert.equal(afterWarmPaper.accentColor, 'theme');
  assert.equal(afterWarmPaper.desktopTextColorMode, 'auto');
  assert.equal(afterWarmPaper.syncWallpaperWithTheme, true);
  assert.equal(afterWarmPaper.wallpaperType, 'gradient');
  assert.equal(afterWarmPaper.wallpaperId, 'warm-paper');
  assert.equal(afterWarmPaper.customWallpaperDataUrl, undefined);

  // 3. Subsequent manual wallpaper or accent selection layers on top until the next theme switch
  const afterManualWallpaper = applyAtomicThemeSettings(
    afterWarmPaper,
    { wallpaperType: 'solid', solidColor: '#000000' },
    true
  );
  assert.equal(afterManualWallpaper.theme, 'warm-paper');
  assert.equal(afterManualWallpaper.syncWallpaperWithTheme, false);
  assert.equal(afterManualWallpaper.wallpaperType, 'solid');

  // Switching theme again atomically restores full theme preset
  const afterNordic = applyAtomicThemeSettings(
    afterManualWallpaper,
    { theme: 'nordic-frost' },
    true
  );
  assert.equal(afterNordic.theme, 'nordic-frost');
  assert.equal(afterNordic.syncWallpaperWithTheme, true);
  assert.equal(afterNordic.wallpaperType, 'gradient');
  assert.equal(afterNordic.wallpaperId, 'nordic-frost');
  assert.equal(afterNordic.accentColor, 'theme');
});

import {
  computeDockWaveTransform,
  resolveMessengerSymbolCssColor,
} from '../components/dock/MessengerIcons';
import {
  createDefaultMessengerDockConfig,
  getDefaultPresetMessenger,
} from './defaultState';

test('Messenger Dock presets, wave magnification math, symbol color modes, storage sanitization, and static obstacle collision avoidance work deterministically', () => {
  // 1. Default 4 web messengers: WhatsApp, WeChat, Telegram, MAX
  const defaultDock = createDefaultMessengerDockConfig();
  assert.equal(defaultDock.showDock, true);
  assert.equal(defaultDock.dockSize, 'normal');
  assert.equal(defaultDock.items.length, 4);

  assert.equal(defaultDock.items[0].title, 'WhatsApp');
  assert.equal(defaultDock.items[0].url, 'https://web.whatsapp.com/');
  assert.equal(defaultDock.items[0].bgColor, '#25D366');
  assert.equal(defaultDock.items[0].symbolColor, '#FFFFFF');

  assert.equal(defaultDock.items[1].title, 'WeChat');
  assert.equal(defaultDock.items[1].url, 'https://web.wechat.com/');
  assert.equal(defaultDock.items[1].bgColor, '#07C160');

  assert.equal(defaultDock.items[2].title, 'Telegram');
  assert.equal(defaultDock.items[2].url, 'https://web.telegram.org/');
  assert.equal(defaultDock.items[2].bgColor, '#2AABEE');

  assert.equal(defaultDock.items[3].title, 'MAX');
  assert.equal(defaultDock.items[3].url, 'https://web.max.ru/');
  assert.equal(defaultDock.items[3].bgColor, '#5B5BFF');

  const maxReset = getDefaultPresetMessenger('max');
  assert.equal(maxReset.bgColor, '#5B5BFF');
  assert.equal(maxReset.svgIconId, 'max');

  // 2. Dock wave magnification math
  const activeHover = computeDockWaveTransform({
    index: 1,
    hoveredIndex: 1,
    pressedIndex: null,
    animationsAllowed: true,
  });
  assert.equal(activeHover.scale, 1.28);
  assert.equal(activeHover.translateY, -8);
  assert.equal(activeHover.cssTransform, 'translateY(-8px) scale(1.28)');

  const neighborHover = computeDockWaveTransform({
    index: 2,
    hoveredIndex: 1,
    pressedIndex: null,
    animationsAllowed: true,
  });
  assert.equal(neighborHover.scale, 1.12);
  assert.equal(neighborHover.translateY, -3);
  assert.equal(neighborHover.cssTransform, 'translateY(-3px) scale(1.12)');

  const distantIcon = computeDockWaveTransform({
    index: 3,
    hoveredIndex: 1,
    pressedIndex: null,
    animationsAllowed: true,
  });
  assert.equal(distantIcon.scale, 1);
  assert.equal(distantIcon.translateY, 0);

  const pressedIcon = computeDockWaveTransform({
    index: 1,
    hoveredIndex: 1,
    pressedIndex: 1,
    animationsAllowed: true,
  });
  assert.equal(pressedIcon.scale, 0.95);
  assert.equal(pressedIcon.cssTransform, 'translateY(0px) scale(0.95)');

  const reducedMotionWave = computeDockWaveTransform({
    index: 1,
    hoveredIndex: 1,
    pressedIndex: null,
    animationsAllowed: false,
  });
  assert.equal(reducedMotionWave.scale, 1);
  assert.equal(reducedMotionWave.translateY, 0);

  // 3. Symbol color mode resolution
  assert.equal(resolveMessengerSymbolCssColor('white', '#123456'), '#FFFFFF');
  assert.equal(resolveMessengerSymbolCssColor('dark', '#123456'), '#0F172A');
  assert.equal(
    resolveMessengerSymbolCssColor('accent', '#123456'),
    'var(--accent)'
  );
  assert.equal(resolveMessengerSymbolCssColor('custom', '#FF2D55'), '#FF2D55');

  // 4. Storage backup sanitization blocks XSS URLs & SVG data URLs in messengerDock
  const rawBackup = JSON.stringify({
    workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
    messengerDock: {
      showDock: true,
      dockSize: 'large',
      items: [
        {
          id: 'msg-telegram',
          title: 'Telegram Custom',
          url: 'https://web.telegram.org/k/',
          enabled: true,
          iconMode: 'svg',
          svgIconId: 'telegram',
          bgMode: 'glass',
          bgColor: '#2AABEE',
          symbolColorMode: 'accent',
          symbolColor: '#FFFFFF',
          isPreset: true,
          presetKey: 'telegram',
        },
        {
          id: 'msg-xss',
          title: 'Malicious XSS',
          url: 'javascript:alert(1)',
          enabled: true,
          iconMode: 'svg',
          svgIconId: 'chat',
          bgMode: 'solid',
          bgColor: '#000000',
          symbolColorMode: 'white',
          symbolColor: '#FFFFFF',
        },
        {
          id: 'msg-svg-inject',
          title: 'Safe URL with SVG Data URL',
          url: 'https://web.whatsapp.com/',
          enabled: true,
          iconMode: 'custom',
          svgIconId: 'whatsapp',
          customIconDataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
          bgMode: 'solid',
          bgColor: '#25D366',
          symbolColorMode: 'white',
          symbolColor: '#FFFFFF',
        },
      ],
    },
  });

  const sanitizedState = parseAndSanitizeAppState(rawBackup);
  assert.notEqual(sanitizedState, null);
  if (sanitizedState) {
    assert.equal(sanitizedState.messengerDock.dockSize, 'large');
    // javascript: item was rejected; only 2 valid items remain
    assert.equal(sanitizedState.messengerDock.items.length, 2);
    assert.equal(sanitizedState.messengerDock.items[0].bgMode, 'glass');
    assert.equal(
      sanitizedState.messengerDock.items[0].symbolColorMode,
      'accent'
    );
    // SVG data URL was stripped and iconMode fell back to 'svg'
    assert.equal(
      sanitizedState.messengerDock.items[1].customIconDataUrl,
      undefined
    );
    assert.equal(sanitizedState.messengerDock.items[1].iconMode, 'svg');
  }

  // 5. Static obstacle collision zone registration & immediate removal when hidden
  registerLayoutRect(
    {
      id: 'static-messenger-dock',
      x: 560,
      y: 816,
      width: 320,
      height: 68,
    },
    true
  );

  const obstaclesWithDock = getRegisteredObstacles();
  assert.equal(
    hasAnyCollision(
      { x: 580, y: 790, width: 240, height: 120 },
      obstaclesWithDock,
      'calculator',
      COLLISION_GAP
    ),
    true
  );

  unregisterLayoutRect('static-messenger-dock', true);
  const obstaclesAfterHide = getRegisteredObstacles();
  assert.equal(
    obstaclesAfterHide.some((o) => o.id === 'static-messenger-dock'),
    false
  );
});

test('borderless Speed Dial icons, smart small/transparent favicon classification, frosted glass backdrop setting, and storage sanitization work deterministically', () => {
  // 1. Default setting is 'borderless'
  const defaults = createDefaultAppState();
  assert.equal(defaults.settings.iconBackdropMode, 'borderless');

  // 2. Smart icon display classification
  assert.equal(
    classifyFaviconDisplay({
      naturalWidth: 128,
      naturalHeight: 128,
      isCustom: false,
      sourceKind: 'yandex',
    }),
    'full-bleed'
  );
  assert.equal(
    classifyFaviconDisplay({
      naturalWidth: 32,
      naturalHeight: 32,
      isCustom: false,
      sourceKind: 'google',
    }),
    'small-transparent'
  );
  assert.equal(
    classifyFaviconDisplay({
      naturalWidth: 48,
      naturalHeight: 48,
      isCustom: false,
      sourceKind: 'google',
    }),
    'small-transparent'
  );
  assert.equal(
    classifyFaviconDisplay({
      naturalWidth: 128,
      naturalHeight: 128,
      isCustom: false,
      sourceKind: 'google',
      pixelStats: { opaqueCornerCount: 0, opaqueRatio: 0.25 },
    }),
    'small-transparent'
  );
  assert.equal(
    classifyFaviconDisplay({
      naturalWidth: 128,
      naturalHeight: 128,
      isCustom: true,
      pixelStats: { opaqueCornerCount: 4, opaqueRatio: 0.98 },
    }),
    'full-bleed'
  );

  // 3. Presentation resolver across borderless, glass, and embedded modes
  assert.deepEqual(
    resolveSiteIconPresentation({
      backdropMode: 'borderless',
      state: 'full-bleed',
    }),
    { useGlassContainer: false, fillMode: 'cover' }
  );
  assert.deepEqual(
    resolveSiteIconPresentation({
      backdropMode: 'borderless',
      state: 'small-transparent',
    }),
    { useGlassContainer: true, fillMode: 'contain' }
  );
  assert.deepEqual(
    resolveSiteIconPresentation({
      backdropMode: 'borderless',
      state: 'monogram',
    }),
    { useGlassContainer: true, fillMode: 'monogram' }
  );
  assert.deepEqual(
    resolveSiteIconPresentation({
      backdropMode: 'glass',
      state: 'full-bleed',
    }),
    { useGlassContainer: true, fillMode: 'contain' }
  );
  assert.deepEqual(
    resolveSiteIconPresentation({
      backdropMode: 'glass',
      state: 'full-bleed',
      embeddedInTile: true,
    }),
    { useGlassContainer: false, fillMode: 'cover' }
  );

  // 4. Storage backup sanitization for iconBackdropMode
  const validGlassJson = JSON.stringify({
    workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
    settings: { iconBackdropMode: 'glass' },
  });
  const parsedGlass = parseAndSanitizeAppState(validGlassJson);
  assert.notEqual(parsedGlass, null);
  assert.equal(parsedGlass?.settings.iconBackdropMode, 'glass');

  const invalidModeJson = JSON.stringify({
    workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
    settings: { iconBackdropMode: 'bright-white' },
  });
  const parsedInvalid = parseAndSanitizeAppState(invalidModeJson);
  assert.notEqual(parsedInvalid, null);
  assert.equal(parsedInvalid?.settings.iconBackdropMode, 'borderless');
});

import {
  openExternalUrl,
  shouldBlockClickAfterDrag,
} from '../utils/navigation';

test('openExternalUrl, drag-click suppression, openInNewTab default, and v3 migration work deterministically', () => {
  // 1. Default state enables openInNewTab: true at schema version 3
  const defaults = createDefaultAppState();
  assert.equal(defaults.version, 3);
  assert.equal(defaults.settings.openInNewTab, true);

  // 2. Legacy v1/v2 saved states migrate openInNewTab to true
  const legacyV2Json = JSON.stringify({
    version: 2,
    workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
    settings: { openInNewTab: false },
  });
  const migratedV2 = parseAndSanitizeAppState(legacyV2Json);
  assert.notEqual(migratedV2, null);
  assert.equal(migratedV2?.version, 3);
  assert.equal(migratedV2?.settings.openInNewTab, true);

  // 3. Explicit user opt-out in v3 is preserved
  const explicitV3FalseJson = JSON.stringify({
    version: 3,
    workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
    settings: { openInNewTab: false },
  });
  const preservedV3 = parseAndSanitizeAppState(explicitV3FalseJson);
  assert.notEqual(preservedV3, null);
  assert.equal(preservedV3?.settings.openInNewTab, false);

  // 4. Drag-click suppression helper blocks clicks while dragging or within cooldown
  assert.equal(shouldBlockClickAfterDrag(true, 0, 1000), true);
  assert.equal(shouldBlockClickAfterDrag(false, 1000, 1150, 250), true);
  assert.equal(shouldBlockClickAfterDrag(false, 1000, 1300, 250), false);
  assert.equal(shouldBlockClickAfterDrag(false, 0, 1300, 250), false);

  // 5. openExternalUrl strict scheme guard + Chrome tabs.create + window.open + window.location.assign
  const g = globalThis as unknown as {
    chrome?: { tabs?: { create?: (props: { url: string; active?: boolean }) => void } };
    window?: {
      open?: (url: string, target?: string, features?: string) => unknown;
      location?: { assign: (url: string) => void };
    };
  };
  const prevChrome = g.chrome;
  const prevWindow = g.window;

  try {
    // Blocks unsafe protocols regardless of environment
    assert.equal(openExternalUrl('javascript:alert(1)', true), false);
    assert.equal(openExternalUrl('data:text/html,<script>alert(1)</script>', true), false);
    assert.equal(openExternalUrl('vbscript:msgbox(1)', false), false);

    // Chrome extension runtime uses chrome.tabs.create({ url, active: true })
    const chromeCalls: Array<{ url: string; active?: boolean }> = [];
    g.chrome = {
      tabs: {
        create: (props) => {
          chromeCalls.push(props);
        },
      },
    };
    g.window = {
      open: () => {
        throw new Error('window.open should not be called when chrome.tabs.create succeeds');
      },
      location: { assign: () => undefined },
    };
    assert.equal(openExternalUrl('github.com', true), true);
    assert.deepEqual(chromeCalls, [{ url: 'https://github.com', active: true }]);

    // Standard browser runtime uses window.open(safeUrl, '_blank', 'noopener,noreferrer')
    g.chrome = undefined;
    const windowOpenCalls: Array<[string, string | undefined, string | undefined]> = [];
    const assignCalls: string[] = [];
    g.window = {
      open: (url, target, features) => {
        windowOpenCalls.push([url, target, features]);
        return {};
      },
      location: {
        assign: (url) => {
          assignCalls.push(url);
        },
      },
    };
    assert.equal(openExternalUrl('https://web.telegram.org/'), true);
    assert.deepEqual(windowOpenCalls, [
      ['https://web.telegram.org/', '_blank', 'noopener,noreferrer'],
    ]);

    // When openInNewTab === false, navigates current tab via window.location.assign
    assert.equal(openExternalUrl('https://web.whatsapp.com/', false), true);
    assert.deepEqual(assignCalls, ['https://web.whatsapp.com/']);
  } finally {
    g.chrome = prevChrome;
    g.window = prevWindow;
  }
});

import { computeScaledDimensions } from '../platform/imageUtils';
import { resolveCustomWallpaperLayers } from '../utils/wallpaper';

test('custom wallpaper aspect-preserving resize (max 2560px), two-layer fit modes, and storage sanitization work deterministically', () => {
  // 1. Strict aspect-ratio preservation up to 2560px max side (no 16:9 or square crop)
  assert.deepEqual(computeScaledDimensions(3840, 2160, 2560, 2560), {
    width: 2560,
    height: 1440,
  });
  assert.deepEqual(computeScaledDimensions(2000, 4000, 2560, 2560), {
    width: 1280,
    height: 2560,
  });
  assert.deepEqual(computeScaledDimensions(3000, 3000, 2560, 2560), {
    width: 2560,
    height: 2560,
  });
  assert.deepEqual(computeScaledDimensions(1000, 800, 2560, 2560), {
    width: 1000,
    height: 800,
  });

  // 2. Default state settings
  const defaults = createDefaultAppState();
  assert.equal(defaults.settings.wallpaperFit, 'contain-blur');
  assert.equal(defaults.settings.wallpaperPositionX, 50);
  assert.equal(defaults.settings.wallpaperPositionY, 50);

  // 3. Layer style resolution across all 3 fit modes
  const containBlur = resolveCustomWallpaperLayers({
    fit: 'contain-blur',
    blurPx: 0,
    positionX: 50,
    positionY: 50,
    themeBackground: '#111827',
  });
  assert.equal(containBlur.mode, 'contain-blur');
  assert.equal(containBlur.showAmbientLayer, true);
  assert.equal(containBlur.ambientStyle?.objectFit, 'cover');
  assert.equal(containBlur.ambientStyle?.transform, 'scale(1.12)');
  assert.equal(
    containBlur.ambientStyle?.filter,
    'blur(44px) saturate(130%) brightness(0.8)'
  );
  assert.equal(containBlur.foregroundStyle.objectFit, 'contain');
  assert.equal(
    containBlur.foregroundStyle.filter,
    'drop-shadow(0 12px 36px rgba(0, 0, 0, 0.35))'
  );

  // User blur slider integrates cleanly on both layers in contain-blur
  const containBlurWithUserBlur = resolveCustomWallpaperLayers({
    fit: 'contain-blur',
    blurPx: 8,
    positionX: 50,
    positionY: 50,
    themeBackground: '#111827',
  });
  assert.equal(
    containBlurWithUserBlur.ambientStyle?.filter,
    'blur(52px) saturate(130%) brightness(0.8)'
  );
  assert.equal(
    containBlurWithUserBlur.foregroundStyle.filter,
    'drop-shadow(0 12px 36px rgba(0, 0, 0, 0.35)) blur(8px)'
  );

  const containTheme = resolveCustomWallpaperLayers({
    fit: 'contain',
    blurPx: 0,
    positionX: 50,
    positionY: 50,
    themeBackground: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
  });
  assert.equal(containTheme.mode, 'contain');
  assert.equal(containTheme.showAmbientLayer, false);
  assert.equal(
    containTheme.themeBackdropBackground,
    'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)'
  );
  assert.equal(containTheme.foregroundStyle.objectFit, 'contain');

  const coverCustomPos = resolveCustomWallpaperLayers({
    fit: 'cover',
    blurPx: 4,
    positionX: 25,
    positionY: 80,
    themeBackground: '#000',
  });
  assert.equal(coverCustomPos.mode, 'cover');
  assert.equal(coverCustomPos.showAmbientLayer, false);
  assert.equal(coverCustomPos.foregroundStyle.objectFit, 'cover');
  assert.equal(coverCustomPos.foregroundStyle.objectPosition, '25% 80%');
  assert.equal(coverCustomPos.foregroundStyle.filter, 'blur(4px)');
  assert.equal(coverCustomPos.foregroundStyle.transform, 'scale(1.04)');

  // 4. Storage sanitization & JSON export/import round-trip for wallpaperFit and position X/Y
  const customBackupJson = JSON.stringify({
    version: 3,
    workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
    settings: {
      wallpaperType: 'custom',
      customWallpaperDataUrl:
        'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      wallpaperFit: 'cover',
      wallpaperPositionX: 15,
      wallpaperPositionY: 140, // out of range -> clamped to 100
    },
  });
  const parsed = parseAndSanitizeAppState(customBackupJson);
  assert.notEqual(parsed, null);
  assert.equal(parsed?.settings.wallpaperFit, 'cover');
  assert.equal(parsed?.settings.wallpaperPositionX, 15);
  assert.equal(parsed?.settings.wallpaperPositionY, 100);

  const invalidFitJson = JSON.stringify({
    version: 3,
    workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
    settings: {
      wallpaperFit: 'stretch-distort',
    },
  });
  const parsedInvalidFit = parseAndSanitizeAppState(invalidFitJson);
  assert.equal(parsedInvalidFit?.settings.wallpaperFit, 'contain-blur');
});

import { WALLPAPER_PRESETS } from './domain';
import ruMessages from '../i18n/ru.json';
import enMessages from '../i18n/en.json';
import zhMessages from '../i18n/zh.json';
import deMessages from '../i18n/de.json';
import esMessages from '../i18n/es.json';
import frMessages from '../i18n/fr.json';
import jaMessages from '../i18n/ja.json';
import {
  detectBrowserLanguage,
  getDictionary,
  getIntlLocaleForLanguage,
  mergeDictionaryWithFallback,
  SUPPORTED_LANGUAGES,
} from '../i18n';

test('UI cleanup: zero macOS/Apple or browser/extension brand copy in i18n (all 7 languages), theme names, wallpapers, or defaults; legacy tileStyle JSON imports cleanly', () => {
  const forbiddenBrandPattern = /\b(macos|mac|apple|sequoia|sonoma|safari|launchpad)\b/i;
  const forbiddenBrowserExtPattern = /\b(vivaldi|fvd|toby|chromium|netscape|firefox|opera)\b|speed dial 2|group speed dial|\bchrome\b|\bedge\b/i;

  // 1. Theme display names in RU & EN contain no forbidden brand strings
  assert.equal(ruMessages.settings.appearance.themes['macos-light'], 'Светлая');
  assert.equal(ruMessages.settings.appearance.themes['macos-dark'], 'Тёмная');
  assert.equal(ruMessages.settings.appearance.themes['sonoma-dusk'], 'Тёплый закат');
  assert.equal(enMessages.settings.appearance.themes['macos-light'], 'Pure Light');
  assert.equal(enMessages.settings.appearance.themes['macos-dark'], 'Pure Dark');
  assert.equal(enMessages.settings.appearance.themes['sonoma-dusk'], 'Warm Dusk');

  // 2. All 7 dictionaries' visible strings contain zero forbidden brand mentions
  const collectStrings = (node: unknown): string[] => {
    if (typeof node === 'string') return [node];
    if (Array.isArray(node)) return node.flatMap(collectStrings);
    if (node && typeof node === 'object') {
      return Object.values(node).flatMap(collectStrings);
    }
    return [];
  };
  const allDictionaries = {
    ru: ruMessages,
    en: enMessages,
    zh: zhMessages,
    de: deMessages,
    es: esMessages,
    fr: frMessages,
    ja: jaMessages,
  };
  for (const [langCode, dict] of Object.entries(allDictionaries)) {
    for (const str of collectStrings(dict)) {
      assert.equal(
        forbiddenBrandPattern.test(str),
        false,
        `Forbidden reference found in ${langCode} i18n string: "${str}"`
      );
      assert.equal(
        forbiddenBrowserExtPattern.test(str),
        false,
        `Forbidden browser/extension brand found in ${langCode} i18n string: "${str}"`
      );
    }
  }
  assert.equal('firstRunBannerDismissed' in createDefaultAppState().settings, false);

  // 3. Built-in wallpaper preset names contain zero forbidden brand strings
  for (const preset of WALLPAPER_PRESETS) {
    assert.equal(
      forbiddenBrandPattern.test(preset.name),
      false,
      `Forbidden reference found in wallpaper preset name: "${preset.name}"`
    );
  }

  // 4. Default state has no tileStyle property and no Apple bookmark
  const defaults = createDefaultAppState();
  assert.equal('tileStyle' in defaults.settings, false);
  const allDefaultBookmarks = defaults.workspaces.flatMap((ws) => ws.items);
  for (const item of allDefaultBookmarks) {
    if (item.type === 'bookmark') {
      assert.equal(forbiddenBrandPattern.test(item.title), false);
    }
  }

  // 5. Legacy backup JSON with "tileStyle": "cards" imports cleanly and omits tileStyle
  const legacyCardsJson = JSON.stringify({
    version: 3,
    workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
    settings: {
      theme: 'macos-dark',
      tileStyle: 'cards',
      tileSize: 'medium',
      columns: 5,
    },
  });
  const importedLegacy = parseAndSanitizeAppState(legacyCardsJson);
  assert.notEqual(importedLegacy, null);
  if (importedLegacy) {
    assert.equal('tileStyle' in importedLegacy.settings, false);
    assert.equal(importedLegacy.settings.tileSize, 'medium');
    assert.equal(importedLegacy.settings.columns, 5);
  }
});

import {
  applyImportBundleToState,
  collectAllFolderIds,
  computeImportPreviewStats,
  isSpeedDialFolderName,
  MAX_IMPORT_DEPTH,
  normalizeUrlForDedup,
  parseChromeBookmarkTree,
  parseImportFileContent,
  parseJsonImportBundle,
  parseNetscapeBookmarksHtml,
} from '../import/importers';
import {
  MAX_SYNC_CHUNK_BYTES,
  pullFresherStateFromChromeSync,
  pushStateToChromeSync,
  reassembleSyncChunks,
  splitPayloadIntoSyncChunks,
  stripHeavyAssetsForSync,
  SYNC_CHUNK_PREFIX,
  SYNC_META_KEY,
} from '../storage/chromeSync';

test('universal importers auto-detect Speed Dial 2, FVD, Group SD, Toby, Nexus backup, Chrome tree, and Netscape HTML with deduplication & security filtering', () => {
  // 1. Speed Dial 2 JSON + prototype pollution + unsafe URL filtering
  const sd2Json = JSON.stringify({
    __proto__: { pollutedImport: true },
    groups: [
      { id: 1, title: 'Экспресс-панель' },
      { id: 2, title: 'Работа' },
    ],
    dials: [
      { idgroup: 1, title: 'GitHub', url: 'https://github.com/' },
      { idgroup: 1, title: 'Bad JS', url: 'javascript:alert(1)' },
      { idgroup: 2, title: 'Linear', url: 'https://linear.app' },
      { idgroup: 2, title: 'Chrome Internal', url: 'chrome://settings' },
    ],
  });
  const sd2Bundle = parseImportFileContent(sd2Json, 'sd2-export.json');
  assert.notEqual(sd2Bundle, null);
  assert.equal(({} as Record<string, unknown>).pollutedImport, undefined);
  assert.equal(sd2Bundle?.format, 'speed-dial-2');
  assert.equal(sd2Bundle?.skippedUnsafeUrls, 2);
  assert.equal(sd2Bundle?.folders.length, 2);
  assert.equal(sd2Bundle?.folders[0].isSpeedDialRoot, true);
  assert.equal(sd2Bundle?.folders[0].bookmarks.length, 1);
  assert.equal(sd2Bundle?.folders[1].bookmarks.length, 1);

  // 2. FVD Speed Dial ({ db: { groups, dials } })
  const fvdJson = JSON.stringify({
    db: {
      groups: [{ rowid: 10, name: 'Media' }],
      dials: [
        { group_id: 10, title: 'YouTube', url: 'https://youtube.com', thumb: 'x' },
        { group_id: 10, title: 'Bad File', url: 'file:///etc/passwd', thumb: 'x' },
      ],
    },
  });
  const fvdBundle = parseJsonImportBundle(fvdJson);
  assert.notEqual(fvdBundle, null);
  assert.equal(fvdBundle?.format, 'fvd-speed-dial');
  assert.equal(fvdBundle?.skippedUnsafeUrls, 1);
  assert.equal(fvdBundle?.folders[0].bookmarks[0].url, 'https://youtube.com');

  // 3. Group Speed Dial nested dials
  const gsdJson = JSON.stringify({
    groups: [
      {
        id: 'g1',
        name: 'Speed Dial',
        dials: [
          { title: 'Habr', url: 'https://habr.com' },
          { title: 'Bad Data', url: 'data:text/html,<script>1</script>' },
        ],
      },
    ],
  });
  const gsdBundle = parseJsonImportBundle(gsdJson);
  assert.equal(gsdBundle?.format, 'group-speed-dial');
  assert.equal(gsdBundle?.folders[0].isSpeedDialRoot, true);
  assert.equal(gsdBundle?.folders[0].bookmarks.length, 1);
  assert.equal(gsdBundle?.skippedUnsafeUrls, 1);

  // 4. Toby JSON ({ lists: [{ title, cards }] })
  const tobyJson = JSON.stringify({
    lists: [
      {
        title: 'Design',
        cards: [
          { customTitle: 'Figma', url: 'https://figma.com' },
          { title: 'Awwwards', url: 'https://awwwards.com' },
        ],
      },
    ],
  });
  const tobyBundle = parseJsonImportBundle(tobyJson);
  assert.equal(tobyBundle?.format, 'toby-json');
  assert.equal(tobyBundle?.folders[0].title, 'Design');
  assert.equal(tobyBundle?.folders[0].bookmarks.length, 2);

  // 5. Chrome / Vivaldi bookmark tree parsing with Speed Dial detection + folder selection + dedup
  const chromeTree = parseChromeBookmarkTree([
    {
      id: '0',
      title: '',
      children: [
        {
          id: '1',
          title: 'Экспресс-панель',
          speeddial: true,
          children: [
            { id: '10', title: 'Ozon', url: 'https://ozon.ru/' },
            { id: '11', title: 'XSS', url: 'javascript:void(0)' },
            {
              id: '12',
              title: 'Покупки',
              children: [
                { id: '13', title: 'Wildberries', url: 'https://wildberries.ru' },
              ],
            },
          ],
        },
        {
          id: '2',
          title: 'Закладки',
          children: [
            { id: '20', title: 'Ozon Duplicate', url: 'https://OZON.RU' },
            { id: '21', title: 'Lobsters', url: 'https://lobste.rs' },
          ],
        },
      ],
    },
  ]);

  assert.equal(chromeTree.format, 'chrome-bookmarks');
  assert.equal(chromeTree.skippedUnsafeUrls, 1);
  assert.equal(chromeTree.folders[0].isSpeedDialRoot, true);
  assert.equal(chromeTree.folders[0].totalBookmarkCount, 2);

  const baseState = createDefaultAppState();
  const allIds = new Set(collectAllFolderIds(chromeTree.folders));
  assert.equal(normalizeUrlForDedup('https://OZON.RU/'), 'https://ozon.ru');
  assert.equal(isSpeedDialFolderName('Vivaldi Speed Dial'), true);

  // Apply into separate workspaces with skipDuplicates: true
  const preview = computeImportPreviewStats(chromeTree, baseState, {
    selectedFolderIds: allIds,
    placementMode: 'workspaces',
    mergeStrategy: 'append',
    skipDuplicates: true,
  });
  assert.equal(preview.workspacesCount, 2);
  assert.equal(preview.foldersCount, 1);
  assert.equal(preview.bookmarksCount, 3); // Ozon + Wildberries + Lobsters (duplicate Ozon skipped)
  assert.equal(preview.duplicatesSkippedCount, 1);

  const appliedWorkspaces = applyImportBundleToState(chromeTree, baseState, {
    selectedFolderIds: allIds,
    placementMode: 'workspaces',
    mergeStrategy: 'append',
    skipDuplicates: true,
  });
  assert.equal(appliedWorkspaces.nextState.workspaces.length, baseState.workspaces.length + 2);

  // Apply into folders inside current workspace with replace strategy & skipDuplicates: false
  const appliedFolders = applyImportBundleToState(chromeTree, baseState, {
    selectedFolderIds: allIds,
    placementMode: 'folders-in-current',
    mergeStrategy: 'replace',
    skipDuplicates: false,
  });
  assert.equal(appliedFolders.stats.duplicatesSkippedCount, 0);
  assert.equal(appliedFolders.stats.bookmarksCount, 4);

  // 6. Nexus Tab full backup restore (replace preserves theme/dock)
  const nexusBackupState = {
    ...baseState,
    settings: { ...baseState.settings, theme: 'evergreen' as const },
  };
  const nexusBundle = parseImportFileContent(
    JSON.stringify(nexusBackupState),
    'nexus-tab-backup.json'
  );
  assert.equal(nexusBundle?.format, 'nexus-backup');
  if (nexusBundle) {
    const restored = applyImportBundleToState(nexusBundle, baseState, {
      selectedFolderIds: new Set(collectAllFolderIds(nexusBundle.folders)),
      placementMode: 'workspaces',
      mergeStrategy: 'replace',
      skipDuplicates: true,
    });
    assert.equal(restored.nextState.settings.theme, 'evergreen');
  }

  // 7. Netscape HTML bookmarks parser via DOMParser stub in Node test environment
  interface MockEl {
    tagName: string;
    textContent: string;
    attrs: Record<string, string>;
    children: MockEl[];
    getAttribute: (name: string) => string | null;
    hasAttribute: (name: string) => boolean;
  }
  const mkEl = (
    tagName: string,
    textContent: string,
    attrs: Record<string, string>,
    children: MockEl[] = []
  ): MockEl => ({
    tagName,
    textContent,
    attrs,
    children,
    getAttribute: (n) => (n in attrs ? attrs[n] : null),
    hasAttribute: (n) => n in attrs,
  });

  const g = globalThis as unknown as { DOMParser?: unknown };
  const prevDomParser = g.DOMParser;
  try {
    g.DOMParser = class {
      parseFromString(_html: string) {
        return {
          body: mkEl('BODY', '', {}, [
            mkEl('DL', '', {}, [
              mkEl('DT', '', {}, [
                mkEl('H3', 'Экспресс-панель', { speeddial: '1' }),
                mkEl('DL', '', {}, [
                  mkEl('DT', '', {}, [
                    mkEl('A', 'GitHub', { href: 'https://github.com' }),
                  ]),
                  mkEl('DT', '', {}, [
                    mkEl('A', 'Evil', { href: 'javascript:alert(1)' }),
                  ]),
                ]),
              ]),
            ]),
          ]),
        };
      }
    };

    const htmlBundle = parseNetscapeBookmarksHtml('<DL><DT><H3>Экспресс-панель</H3></DL>');
    assert.equal(htmlBundle.format, 'netscape-html');
    assert.equal(htmlBundle.skippedUnsafeUrls, 1);
    assert.equal(htmlBundle.folders.length, 1);
    assert.equal(htmlBundle.folders[0].isSpeedDialRoot, true);
    assert.equal(htmlBundle.folders[0].bookmarks[0].url, 'https://github.com');
  } finally {
    g.DOMParser = prevDomParser;
  }
});

test('chromeSync strips heavy base64 assets, keeps UTF-8 chunks <= 7000 bytes, and auto-restores fresher state', async () => {
  const defaults = createDefaultAppState();
  const heavyState = {
    ...defaults,
    updatedAt: 5000,
    settings: {
      ...defaults.settings,
      theme: 'nordic-frost' as const,
      wallpaperType: 'custom' as const,
      customWallpaperDataUrl: 'data:image/png;base64,' + 'A'.repeat(25000),
    },
    workspaces: [
      {
        id: 'ws-sync',
        name: 'Рабочее пространство с длинным кириллическим названием 🚀',
        icon: 'compass',
        items: Array.from({ length: 45 }, (_, idx) => ({
          id: `bm-${idx}`,
          type: 'bookmark' as const,
          title: `Закладка кириллицей номер ${idx} — Надёжный портал`,
          url: `https://example-${idx}.ru/path`,
          iconMode: 'custom' as const,
          customIcon: 'data:image/png;base64,' + 'B'.repeat(2000),
        })),
      },
    ],
    messengerDock: {
      ...defaults.messengerDock,
      items: defaults.messengerDock.items.map((item, i) =>
        i === 0
          ? {
              ...item,
              iconMode: 'custom' as const,
              customIconDataUrl: 'data:image/png;base64,' + 'C'.repeat(2000),
            }
          : item
      ),
    },
  };

  // 1. Heavy base64 fields are stripped before syncing
  const stripped = stripHeavyAssetsForSync(heavyState);
  assert.equal(stripped.settings.wallpaperType, 'gradient');
  assert.equal(stripped.settings.customWallpaperDataUrl, undefined);
  assert.equal(stripped.messengerDock.items[0].iconMode, 'svg');
  assert.equal(stripped.messengerDock.items[0].customIconDataUrl, undefined);
  const firstBm = stripped.workspaces[0].items[0];
  if (firstBm.type === 'bookmark') {
    assert.equal(firstBm.customIcon, undefined);
    assert.equal(firstBm.iconMode, 'auto');
  }

  // 2. UTF-8 byte-safe chunking never exceeds MAX_SYNC_CHUNK_BYTES (7000 bytes)
  const serialized = JSON.stringify(stripped);
  const chunks = splitPayloadIntoSyncChunks(serialized, MAX_SYNC_CHUNK_BYTES);
  assert.ok(chunks.length >= 2);
  const encoder = new TextEncoder();
  for (const chunk of chunks) {
    assert.ok(encoder.encode(chunk).length <= MAX_SYNC_CHUNK_BYTES);
  }

  // 3. Reassembly restores exact workspaces and updatedAt
  const mockRecords: Record<string, unknown> = {
    [SYNC_META_KEY]: {
      version: 1,
      updatedAt: 5000,
      chunkCount: chunks.length,
      byteLength: encoder.encode(serialized).length,
    },
  };
  chunks.forEach((c, i) => {
    mockRecords[`${SYNC_CHUNK_PREFIX}${i}`] = c;
  });
  const reassembled = reassembleSyncChunks(mockRecords);
  assert.notEqual(reassembled, null);
  assert.equal(reassembled?.updatedAt, 5000);
  assert.equal(reassembled?.state.settings.theme, 'nordic-frost');
  assert.equal(reassembled?.state.workspaces[0].items.length, 45);

  // 4. End-to-end mock chrome.storage.sync push + fresher pull
  const g = globalThis as unknown as {
    chrome?: {
      runtime?: { lastError?: { message?: string } };
      storage?: {
        sync?: {
          get: (keys: string[] | null, cb: (res: Record<string, unknown>) => void) => void;
          set: (items: Record<string, unknown>, cb?: () => void) => void;
          remove: (keys: string[], cb?: () => void) => void;
        };
      };
    };
  };
  const prevChrome = g.chrome;
  try {
    const store: Record<string, unknown> = {
      [`${SYNC_CHUNK_PREFIX}99`]: 'stale-chunk-should-be-cleaned',
    };
    g.chrome = {
      runtime: {},
      storage: {
        sync: {
          get: (_keys, cb) => cb({ ...store }),
          set: (items, cb) => {
            Object.assign(store, items);
            cb?.();
          },
          remove: (keys, cb) => {
            for (const k of keys) delete store[k];
            cb?.();
          },
        },
      },
    };

    const pushRes = await pushStateToChromeSync(heavyState, 9000);
    assert.equal(pushRes.ok, true);
    assert.equal(pushRes.quotaExceeded, false);
    assert.equal(`${SYNC_CHUNK_PREFIX}99` in store, false);

    // Clean local state (updatedAt = 0) should restore fresher sync state (9000)
    const pullFresher = await pullFresherStateFromChromeSync(0);
    assert.equal(pullFresher.restored, true);
    assert.equal(pullFresher.updatedAt, 9000);
    assert.equal(pullFresher.state?.workspaces[0].items.length, 45);

    // Equally fresh or newer local state should not overwrite
    const pullOlder = await pullFresherStateFromChromeSync(9000);
    assert.equal(pullOlder.restored, false);
  } finally {
    g.chrome = prevChrome;
  }
});

import fs from 'node:fs';
import path from 'node:path';
import { generateUniqueId } from '../utils/id';
import { pickAutoBackupFileAndWrite } from '../storage/autoBackup';

test('i18n 7-language 100% recursive key parity, non-empty values, auto-detection, fallback, and storage sanitization', () => {
  function collectLeafPaths(obj: unknown, prefix = ''): Map<string, string> {
    const out = new Map<string, string>();
    if (typeof obj === 'string') {
      out.set(prefix, obj);
      return out;
    }
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
      for (const [k, v] of Object.entries(obj)) {
        const nextPrefix = prefix ? `${prefix}.${k}` : k;
        for (const [lp, lv] of collectLeafPaths(v, nextPrefix)) {
          out.set(lp, lv);
        }
      }
    }
    return out;
  }

  const enMap = collectLeafPaths(enMessages);
  const allLangMaps = {
    ru: collectLeafPaths(ruMessages),
    en: enMap,
    zh: collectLeafPaths(zhMessages),
    de: collectLeafPaths(deMessages),
    es: collectLeafPaths(esMessages),
    fr: collectLeafPaths(frMessages),
    ja: collectLeafPaths(jaMessages),
  };

  for (const [langCode, langMap] of Object.entries(allLangMaps)) {
    assert.equal(langMap.size, enMap.size, `Leaf key count mismatch in ${langCode}`);
    for (const [key, enVal] of enMap) {
      assert.equal(langMap.has(key), true, `Missing ${langCode} key: ${key}`);
      assert.ok(enVal.trim().length > 0, `Empty EN string at ${key}`);
      assert.ok((langMap.get(key) ?? '').trim().length > 0, `Empty ${langCode} string at ${key}`);
    }
  }

  // Browser locale normalization & fallback to 'en'
  assert.equal(detectBrowserLanguage('ru-RU'), 'ru');
  assert.equal(detectBrowserLanguage('zh-CN'), 'zh');
  assert.equal(detectBrowserLanguage('zh-Hant-TW'), 'zh');
  assert.equal(detectBrowserLanguage('de-AT'), 'de');
  assert.equal(detectBrowserLanguage('es-419'), 'es');
  assert.equal(detectBrowserLanguage('fr-CA'), 'fr');
  assert.equal(detectBrowserLanguage('ja-JP'), 'ja');
  assert.equal(detectBrowserLanguage('pt-BR'), 'en');
  assert.equal(detectBrowserLanguage(''), 'en');

  // Chrome i18n UI language precedence check
  const g = globalThis as unknown as {
    chrome?: { i18n?: { getUILanguage?: () => string } };
  };
  const prevChrome = g.chrome;
  try {
    g.chrome = { i18n: { getUILanguage: () => 'ja-JP' } };
    assert.equal(detectBrowserLanguage(), 'ja');
    g.chrome = { i18n: { getUILanguage: () => 'zh-Hans' } };
    assert.equal(detectBrowserLanguage(), 'zh');
  } finally {
    g.chrome = prevChrome;
  }

  // Deep fallback fills missing & empty keys from English baseline
  const partialOverride = {
    appTitle: 'Custom',
    settings: {
      tabs: {
        appearance: 'Look & Feel',
        messengers: '', // empty falls back to EN
      },
    },
  };
  const merged = mergeDictionaryWithFallback(partialOverride, enMessages);
  assert.equal(merged.appTitle, 'Custom');
  assert.equal(merged.settings.tabs.appearance, 'Look & Feel');
  assert.equal(merged.settings.tabs.messengers, enMessages.settings.tabs.messengers);
  assert.equal(merged.settings.tabs.data, enMessages.settings.tabs.data);

  // Supported languages metadata & Intl locale tags
  assert.equal(SUPPORTED_LANGUAGES.length, 7);
  assert.equal(getIntlLocaleForLanguage('zh'), 'zh-CN');
  assert.equal(getIntlLocaleForLanguage('de'), 'de-DE');
  assert.equal(getIntlLocaleForLanguage('es'), 'es-ES');
  assert.equal(getIntlLocaleForLanguage('fr'), 'fr-FR');
  assert.equal(getIntlLocaleForLanguage('ja'), 'ja-JP');
  assert.equal(getDictionary('ja').settings.tabs.appearance, jaMessages.settings.tabs.appearance);

  // Storage sanitizer preserves all 7 valid languages and recovers gracefully from invalid values
  for (const lang of ['ru', 'en', 'zh', 'de', 'es', 'fr', 'ja'] as const) {
    const restored = parseAndSanitizeAppState(
      JSON.stringify({
        version: 3,
        workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
        settings: { language: lang },
      })
    );
    assert.equal(restored?.settings.language, lang);
  }
  const invalidLangRestored = parseAndSanitizeAppState(
    JSON.stringify({
      version: 3,
      workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
      settings: { language: 'zz-unknown' },
    })
  );
  assert.equal(
    SUPPORTED_LANGUAGES.some((l) => l.code === invalidLangRestored?.settings.language),
    true
  );
});

test('manifest.json complies with MV3 permissions, icons, and contains zero static key field', () => {
  const manifestPath = path.resolve(process.cwd(), 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as {
    manifest_version: number;
    key?: unknown;
    permissions: string[];
    optional_permissions: string[];
    host_permissions: string[];
    icons: Record<string, string>;
  };

  assert.equal(manifest.manifest_version, 3);
  assert.equal('key' in manifest, false);
  for (const perm of ['storage', 'unlimitedStorage', 'tabs', 'favicon']) {
    assert.ok(manifest.permissions.includes(perm), `Missing MV3 permission: ${perm}`);
  }
  assert.ok(manifest.optional_permissions.includes('bookmarks'));
  assert.ok(manifest.optional_permissions.includes('downloads'));
  assert.ok(manifest.host_permissions.includes('https://api.open-meteo.com/*'));
  assert.equal(manifest.host_permissions.includes('https://www.google.com/*'), false);
  assert.equal(manifest.host_permissions.includes('https://icons.duckduckgo.com/*'), false);
  for (const size of ['16', '32', '48', '128']) {
    assert.equal(manifest.icons[size], `extension/icons/icon-${size}.png`);
  }
});

test('generateUniqueId and importers produce collision-free IDs and cap recursion at MAX_IMPORT_DEPTH', () => {
  const generatedIds = new Set<string>();
  for (let i = 0; i < 200; i += 1) {
    generatedIds.add(generateUniqueId('test'));
  }
  assert.equal(generatedIds.size, 200);

  // Overlapping group IDs in two imports produce unique React folder keys
  const sd2A = parseJsonImportBundle(
    JSON.stringify({
      groups: [{ id: 1, title: 'G1' }],
      dials: [{ idgroup: 1, title: 'A', url: 'https://a.example' }],
    })
  );
  const sd2B = parseJsonImportBundle(
    JSON.stringify({
      groups: [{ id: 1, title: 'G1' }],
      dials: [{ idgroup: 1, title: 'B', url: 'https://b.example' }],
    })
  );
  assert.notEqual(sd2A?.folders[0].id, sd2B?.folders[0].id);

  // Build 18-level nested Chrome bookmark tree + verify max depth capped cleanly at MAX_IMPORT_DEPTH (10)
  let deepNode: { id: string; title: string; children: Array<{ id: string; title: string; url?: string; children?: unknown[] }> } = {
    id: 'deep-18',
    title: 'Level 18',
    children: [{ id: 'bm-18', title: 'Too Deep', url: 'https://deep.example' }],
  };
  for (let level = 17; level >= 0; level -= 1) {
    deepNode = {
      id: `deep-${level}`,
      title: `Level ${level}`,
      children: [
        { id: `bm-${level}`, title: `Link ${level}`, url: `https://l${level}.example` },
        deepNode,
      ],
    };
  }
  const deepBundle = parseChromeBookmarkTree([deepNode as unknown as Parameters<typeof parseChromeBookmarkTree>[0][number]]);
  const measureDepth = (folder: { children: typeof deepBundle.folders }): number => {
    if (folder.children.length === 0) return 0;
    return 1 + Math.max(...folder.children.map(measureDepth));
  };
  assert.ok(measureDepth(deepBundle.folders[0]) <= MAX_IMPORT_DEPTH);

  // Deep generic JSON tree stops cleanly at MAX_IMPORT_DEPTH
  let genericDeep: Record<string, unknown> = {
    title: 'Leaf Folder',
    children: [{ title: 'Leaf Link', url: 'https://leaf.example' }],
  };
  for (let i = 0; i < 18; i += 1) {
    genericDeep = {
      title: `Gen ${i}`,
      children: [{ title: `Link ${i}`, url: `https://gen${i}.example` }, genericDeep],
    };
  }
  const genericBundle = parseJsonImportBundle(JSON.stringify([genericDeep]));
  assert.notEqual(genericBundle, null);
  assert.ok(measureDepth(genericBundle!.folders[0]) <= MAX_IMPORT_DEPTH);

  // Tampered nexus-backup reports skippedUnsafeUrls accurately
  const tamperedBackup = createDefaultAppState();
  tamperedBackup.workspaces[0].items.push({
    id: 'evil-bm',
    type: 'bookmark',
    title: 'Evil',
    url: 'javascript:alert(1)',
  });
  const backupBundle = parseJsonImportBundle(JSON.stringify(tamperedBackup));
  assert.equal(backupBundle?.skippedUnsafeUrls, 1);
});

test('chromeSync removes stale trailing chunks when payload shrinks and autoBackup treats AbortError silently', async () => {
  const g = globalThis as unknown as {
    chrome?: {
      runtime?: { lastError?: { message?: string } };
      storage?: {
        sync?: {
          get: (keys: string[] | null, cb: (res: Record<string, unknown>) => void) => void;
          set: (items: Record<string, unknown>, cb?: () => void) => void;
          remove: (keys: string[], cb?: () => void) => void;
        };
      };
    };
    window?: unknown;
    indexedDB?: unknown;
  };
  const prevChrome = g.chrome;
  try {
    const store: Record<string, unknown> = {};
    g.chrome = {
      runtime: {},
      storage: {
        sync: {
          get: (_keys, cb) => cb({ ...store }),
          set: (items, cb) => {
            Object.assign(store, items);
            cb?.();
          },
          remove: (keys, cb) => {
            for (const k of keys) delete store[k];
            cb?.();
          },
        },
      },
    };

    const bigState = createDefaultAppState();
    bigState.workspaces[0].items = Array.from({ length: 65 }, (_, idx) => ({
      id: `bm-big-${idx}`,
      type: 'bookmark' as const,
      title: `Long Bookmark Entry Title For Multi Chunk Split ${idx}`,
      url: `https://service-${idx}.example.com/workspace/dashboard`,
    }));
    const bigPush = await pushStateToChromeSync(bigState, 1000);
    assert.equal(bigPush.ok, true);
    assert.ok(bigPush.chunkCount >= 2);
    const oldChunkCount = bigPush.chunkCount;

    // Shrink payload to a minimal single-bookmark state -> trailing nexus_sync_N chunks must be deleted
    const smallState = createDefaultAppState();
    smallState.workspaces = [
      {
        id: 'ws-small',
        name: 'Small',
        icon: 'compass',
        items: [
          {
            id: 'bm-1',
            type: 'bookmark',
            title: 'Only',
            url: 'https://only.example',
          },
        ],
      },
    ];
    smallState.widgets.notes = [];
    const smallPush = await pushStateToChromeSync(smallState, 2000);
    assert.equal(smallPush.ok, true);
    assert.ok(smallPush.chunkCount < oldChunkCount);
    for (let i = smallPush.chunkCount; i < oldChunkCount; i += 1) {
      assert.equal(`${SYNC_CHUNK_PREFIX}${i}` in store, false);
    }
  } finally {
    g.chrome = prevChrome;
  }

  // autoBackup: AbortError (even as plain Error) cancels silently returning null
  const prevWindow = g.window;
  const prevIdb = g.indexedDB;
  try {
    g.indexedDB = {};
    g.window = {
      showSaveFilePicker: async () => {
        const err = new Error('The user aborted a request.');
        err.name = 'AbortError';
        throw err;
      },
    };
    const cancelledResult = await pickAutoBackupFileAndWrite(createDefaultAppState());
    assert.equal(cancelledResult, null);
  } finally {
    g.window = prevWindow;
    g.indexedDB = prevIdb;
  }
});

import {
  addBookmarkToAppState,
  findDuplicateTabIds,
  isUrlInWorkspace,
  normalizeTabUrlForDedup,
} from './domain';
import { extractNormalizedDomain } from '../utils/navigation';
import { closeDuplicateBrowserTabs, queryOpenTabs } from '../platform/tabs';
import { isRestrictedBrowserUrl } from '../popup/popupUtils';

test('smart tab switching matches normalized domain, activates tab/window without duplicates, and defaults work cleanly', () => {
  assert.equal(extractNormalizedDomain('https://web.telegram.org/a/'), 'web.telegram.org');
  assert.equal(extractNormalizedDomain('https://www.github.com/pulls?q=1'), 'github.com');
  assert.equal(extractNormalizedDomain('javascript:alert(1)'), null);

  const def = createDefaultAppState();
  assert.equal(def.settings.switchToExistingTabForMessengers, true);
  assert.equal(def.settings.switchToExistingTabForBookmarks, false);

  const parsedCustom = parseAndSanitizeAppState(
    JSON.stringify({
      ...def,
      settings: {
        ...def.settings,
        switchToExistingTabForMessengers: false,
        switchToExistingTabForBookmarks: true,
      },
    })
  );
  assert.ok(parsedCustom);
  assert.equal(parsedCustom.settings.switchToExistingTabForMessengers, false);
  assert.equal(parsedCustom.settings.switchToExistingTabForBookmarks, true);

  const g = globalThis as unknown as {
    chrome?: {
      tabs?: {
        query?: (q: Record<string, unknown>, cb: (tabs: Array<Record<string, unknown>>) => void) => void;
        update?: (id: number, props: Record<string, unknown>) => void;
        create?: (props: Record<string, unknown>) => void;
      };
      windows?: {
        update?: (id: number, props: Record<string, unknown>) => void;
      };
    };
  };
  const prevChrome = g.chrome;
  try {
    const updatedTabs: Array<[number, Record<string, unknown>]> = [];
    const focusedWindows: Array<[number, Record<string, unknown>]> = [];
    const createdTabs: Array<Record<string, unknown>> = [];

    g.chrome = {
      tabs: {
        query: (_q, cb) => {
          cb([
            { id: 42, windowId: 7, url: 'https://web.telegram.org/a/#12345' },
            { id: 99, windowId: 8, url: 'https://www.youtube.com/watch?v=abc' },
          ]);
        },
        update: (id, props) => updatedTabs.push([id, props]),
        create: (props) => createdTabs.push(props),
      },
      windows: {
        update: (id, props) => focusedWindows.push([id, props]),
      },
    };

    // Match on normalized domain activates existing tab & window without opening a new tab
    assert.equal(
      openExternalUrl('https://web.telegram.org/', true, { switchToExistingTab: true }),
      true
    );
    assert.deepEqual(updatedTabs, [[42, { active: true }]]);
    assert.deepEqual(focusedWindows, [[7, { focused: true }]]);
    assert.equal(createdTabs.length, 0);

    // Match strips www. too
    assert.equal(
      openExternalUrl('https://youtube.com/', true, { switchToExistingTab: true }),
      true
    );
    assert.deepEqual(updatedTabs[1], [99, { active: true }]);
    assert.deepEqual(focusedWindows[1], [8, { focused: true }]);
    assert.equal(createdTabs.length, 0);

    // No open match creates a new tab normally
    assert.equal(
      openExternalUrl('https://github.com/', true, { switchToExistingTab: true }),
      true
    );
    assert.deepEqual(createdTabs, [{ url: 'https://github.com/', active: true }]);

    // Toggle off ignores existing tabs and opens a new tab
    assert.equal(
      openExternalUrl('https://web.telegram.org/', true, { switchToExistingTab: false }),
      true
    );
    assert.deepEqual(createdTabs[1], { url: 'https://web.telegram.org/', active: true });
  } finally {
    g.chrome = prevChrome;
  }
});

test('normalizeTabUrlForDedup, findDuplicateTabIds, and closeDuplicateBrowserTabs deduplicate accurately', async () => {
  assert.equal(
    normalizeTabUrlForDedup('https://github.com/pulls/'),
    'https://github.com/pulls'
  );
  assert.equal(
    normalizeTabUrlForDedup('https://github.com/pulls/#comments'),
    'https://github.com/pulls'
  );
  // Query parameters distinguish unique pages
  assert.notEqual(
    normalizeTabUrlForDedup('https://youtube.com/watch?v=1'),
    normalizeTabUrlForDedup('https://youtube.com/watch?v=2')
  );

  const dupIds = findDuplicateTabIds([
    { id: 1, title: 'GitHub', url: 'https://github.com/pulls', active: false },
    { id: 2, title: 'GitHub Comments', url: 'https://github.com/pulls/#comments', active: true },
    { id: 3, title: 'GitHub Trailing', url: 'https://github.com/pulls/', active: false },
    { id: 4, title: 'Video 1', url: 'https://www.youtube.com/watch?v=1', active: false },
    { id: 5, title: 'Video 2', url: 'https://www.youtube.com/watch?v=2', active: false },
    { id: 6, title: 'Video 2 dup', url: 'https://www.youtube.com/watch?v=2#t=10', active: false },
  ]);
  // Keeps active tab (id 2) in GitHub group, drops 1 & 3; keeps first (id 5) in Video 2 group, drops 6
  assert.deepEqual(dupIds, [1, 3, 6]);

  // Demo mode closeDuplicateBrowserTabs removes duplicates and pushes them to closed history
  const initialDemo = await queryOpenTabs();
  const initialDupIds = findDuplicateTabIds(initialDemo);
  assert.ok(initialDupIds.length >= 1);
  const removedCount = await closeDuplicateBrowserTabs(initialDupIds);
  assert.equal(removedCount, initialDupIds.length);
  const afterDemo = await queryOpenTabs();
  assert.equal(findDuplicateTabIds(afterDemo).length, 0);
});

test('popup helpers detect restricted URLs, workspace duplicates, and save bookmarks cleanly', () => {
  assert.equal(isRestrictedBrowserUrl('chrome://settings'), true);
  assert.equal(isRestrictedBrowserUrl('edge://extensions'), true);
  assert.equal(isRestrictedBrowserUrl('about:blank'), true);
  assert.equal(isRestrictedBrowserUrl('chrome-extension://abcdef/index.html'), true);
  assert.equal(isRestrictedBrowserUrl('view-source:https://example.com'), true);
  assert.equal(isRestrictedBrowserUrl('https://github.com/explore'), false);
  assert.equal(isRestrictedBrowserUrl('http://localhost:3000'), false);

  const state = createDefaultAppState();
  const ws = state.workspaces[0];
  ws.items = [
    { id: 'bm-1', type: 'bookmark', title: 'GitHub', url: 'https://github.com/' },
    {
      id: 'fld-1',
      type: 'folder',
      title: 'Dev',
      children: [{ id: 'bm-2', type: 'bookmark', title: 'MDN', url: 'https://developer.mozilla.org/en-US/' }],
    },
  ];

  assert.equal(isUrlInWorkspace('https://github.com/#top', ws), true);
  assert.equal(isUrlInWorkspace('https://developer.mozilla.org/en-US', ws), true);
  assert.equal(isUrlInWorkspace('https://news.ycombinator.com', ws), false);

  const savedToRoot = addBookmarkToAppState(state, {
    title: 'Hacker News',
    url: 'https://news.ycombinator.com/',
    workspaceId: ws.id,
  });
  assert.ok(savedToRoot);
  assert.equal(savedToRoot.workspaces[0].items.length, 3);

  const savedToFolder = addBookmarkToAppState(savedToRoot, {
    title: 'Docs',
    url: 'https://react.dev',
    workspaceId: ws.id,
    folderId: 'fld-1',
  });
  assert.ok(savedToFolder);
  const folder = savedToFolder.workspaces[0].items[1];
  assert.equal(folder.type, 'folder');
  if (folder.type === 'folder') {
    assert.equal(folder.children.length, 2);
    assert.equal(folder.children[1].url, 'https://react.dev');
  }
});

test('manifest.json declares popup.html action and all 7 i18n dictionaries remain clean with 100% key parity', () => {
  const manifestRaw = fs.readFileSync(path.resolve(process.cwd(), 'manifest.json'), 'utf8');
  const manifest = JSON.parse(manifestRaw) as {
    action?: { default_popup?: string; default_title?: string };
  };
  assert.equal(manifest.action?.default_popup, 'extension/popup.html');
  assert.equal(manifest.action?.default_title, 'Nexus Tab');

  const collectEntries = (
    obj: Record<string, unknown>,
    prefix = ''
  ): Array<[string, string]> => {
    const entries: Array<[string, string]> = [];
    for (const [k, v] of Object.entries(obj)) {
      const fullKey = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object' && !Array.isArray(v)) {
        entries.push(...collectEntries(v as Record<string, unknown>, fullKey));
      } else if (typeof v === 'string') {
        entries.push([fullKey, v]);
      }
    }
    return entries;
  };

  const enEntries = collectEntries(enMessages as unknown as Record<string, unknown>);
  const enKeysSorted = enEntries.map(([k]) => k).sort();
  const dicts = {
    ru: ruMessages,
    en: enMessages,
    zh: zhMessages,
    de: deMessages,
    es: esMessages,
    fr: frMessages,
    ja: jaMessages,
  };
  for (const [langCode, dict] of Object.entries(dicts)) {
    const entries = collectEntries(dict as unknown as Record<string, unknown>);
    assert.deepEqual(
      entries.map(([k]) => k).sort(),
      enKeysSorted,
      `Key mismatch in ${langCode}.json`
    );
    for (const [key, value] of entries) {
      const lowerVal = value.toLowerCase();
      for (const forbidden of ['macos', 'apple', 'sequoia', 'sonoma', 'safari', 'launchpad', 'vivaldi']) {
        assert.equal(
          lowerVal.includes(forbidden),
          false,
          `Forbidden brand token "${forbidden}" found in visible ${langCode} i18n value at "${key}": ${value}`
        );
      }
    }
  }
});

import {
  buildLocalProxyConfig,
  disableLocalDpiProxy,
  enableLocalDpiProxy,
  getLocalProxyStatus,
  isLocalProxyActiveFromDetails,
  LOCAL_PROXY_HOST,
  normalizeDpiProtocol,
  sanitizeDpiPort,
} from '../platform/proxyAdapter';
import {
  getCachedFaviconUrl,
  setCachedFaviconUrl,
} from '../utils/favicon';
import { fetchWeatherWithFallback } from '../services/weatherProviders';

test('security hardening: strict MV3 CSP, zero inline scripts, Strict Offline Mode, and prototype-pollution protection', async () => {
  // 1. manifest.json strict CSP and optional proxy/scripting permissions
  const manifest = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'manifest.json'), 'utf8')
  ) as {
    permissions: string[];
    optional_permissions?: string[];
    content_security_policy?: { extension_pages?: string };
  };
  assert.equal(manifest.permissions.includes('proxy'), false);
  assert.equal(manifest.permissions.includes('scripting'), false);
  assert.ok((manifest.optional_permissions ?? []).includes('proxy'));
  assert.ok((manifest.optional_permissions ?? []).includes('scripting'));
  assert.equal(
    manifest.content_security_policy?.extension_pages,
    "script-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self';"
  );

  // 2. index.html and popup.html contain zero inline scripts or external script/css URLs
  for (const htmlFile of ['index.html', 'popup.html']) {
    const html = fs.readFileSync(path.resolve(process.cwd(), htmlFile), 'utf8');
    assert.equal(/<script(?![^>]*\bsrc=['"]\/)[^>]*>/i.test(html), false, `Inline script found in ${htmlFile}`);
    assert.equal(/https?:\/\//i.test(html), false, `External HTTP(S) URL found in ${htmlFile}`);
  }

  // 3. buildFaviconCascade emits zero network/extension URLs when offlineMode === true
  assert.deepEqual(
    buildFaviconCascade({
      url: 'https://github.com',
      offlineMode: true,
      isExtensionRuntime: true,
    }),
    []
  );
  const safeCustomPng =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const offlineWithCustom = buildFaviconCascade({
    url: 'https://github.com',
    customIcon: safeCustomPng,
    offlineMode: true,
    isExtensionRuntime: true,
  });
  assert.deepEqual(offlineWithCustom, [{ url: safeCustomPng, kind: 'custom' }]);

  // 4. Weather cascade refuses network requests when offlineMode === true
  await assert.rejects(
    () =>
      fetchWeatherWithFallback({
        lat: 55.75,
        lon: 37.61,
        city: 'Москва',
        country: 'Россия',
        language: 'ru',
        offlineMode: true,
      }),
    /Strict offline mode/
  );

  // 5. Prototype keys cannot pollute favicon cache
  setCachedFaviconUrl('__proto__', 'https://evil.example/a.ico');
  setCachedFaviconUrl('constructor', 'https://evil.example/b.ico');
  assert.equal(getCachedFaviconUrl('__proto__'), null);
  assert.equal(getCachedFaviconUrl('constructor'), null);
});

test('local 127.0.0.1 DPI proxy adapter, settings sanitization, and static bottom-right collision obstacle work cleanly', async () => {
  // 1. Default settings & sanitization
  const defaults = createDefaultAppState();
  assert.equal(defaults.settings.strictOfflineMode, false);
  assert.equal(defaults.settings.showDpiButton, true);
  assert.equal(defaults.settings.dpiProxyProtocol, 'SOCKS5');
  assert.equal(defaults.settings.dpiProxyPort, 1080);

  const sanitized = parseAndSanitizeAppState(
    JSON.stringify({
      version: 3,
      workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
      settings: {
        strictOfflineMode: true,
        showDpiButton: false,
        dpiProxyProtocol: 'HTTP',
        dpiProxyPort: 99999,
      },
    })
  );
  assert.ok(sanitized);
  assert.equal(sanitized.settings.strictOfflineMode, true);
  assert.equal(sanitized.settings.showDpiButton, false);
  assert.equal(sanitized.settings.dpiProxyProtocol, 'HTTP');
  assert.equal(sanitized.settings.dpiProxyPort, 65535);

  // 2. Host lock to 127.0.0.1 & port/protocol normalization
  assert.equal(LOCAL_PROXY_HOST, '127.0.0.1');
  assert.equal(sanitizeDpiPort(0), 1);
  assert.equal(sanitizeDpiPort(70000), 65535);
  assert.equal(sanitizeDpiPort(Number.NaN, 1080), 1080);
  assert.equal(normalizeDpiProtocol('INVALID', 'SOCKS5'), 'SOCKS5');

  const socksConfig = buildLocalProxyConfig('SOCKS5', 1080);
  assert.deepEqual(socksConfig, {
    mode: 'fixed_servers',
    rules: {
      singleProxy: { scheme: 'socks5', host: '127.0.0.1', port: 1080 },
      bypassList: ['127.0.0.1', 'localhost', '<local>'],
    },
  });

  // External proxy IP is never reported as our active local DPI proxy
  assert.deepEqual(
    isLocalProxyActiveFromDetails({
      mode: 'fixed_servers',
      rules: { singleProxy: { scheme: 'socks5', host: '8.8.8.8', port: 1080 } },
    }),
    { active: false }
  );

  // 3. End-to-end chrome.proxy.settings enable / sync / disable lifecycle
  const g = globalThis as unknown as {
    chrome?: {
      runtime?: { lastError?: { message?: string } };
      proxy?: {
        settings?: {
          get: (d: { incognito?: boolean }, cb: (cfg: { value?: unknown }) => void) => void;
          set: (d: { value: unknown; scope?: string }, cb?: () => void) => void;
        };
      };
    };
  };
  const prevChrome = g.chrome;
  try {
    let currentProxyValue: unknown = { mode: 'direct' };
    g.chrome = {
      runtime: {},
      proxy: {
        settings: {
          get: (_details, cb) => cb({ value: currentProxyValue }),
          set: (details, cb) => {
            currentProxyValue = details.value;
            cb?.();
          },
        },
      },
    };

    const initialStatus = await getLocalProxyStatus();
    assert.equal(initialStatus.active, false);
    assert.equal(initialStatus.isExtensionApi, true);

    const enabled = await enableLocalDpiProxy('HTTP', 8080);
    assert.equal(enabled.ok, true);
    assert.equal(enabled.active, true);

    const activeStatus = await getLocalProxyStatus();
    assert.equal(activeStatus.active, true);
    assert.equal(activeStatus.protocol, 'HTTP');
    assert.equal(activeStatus.port, 8080);

    const disabled = await disableLocalDpiProxy();
    assert.equal(disabled.ok, true);
    assert.equal(disabled.active, false);
    assert.deepEqual(currentProxyValue, { mode: 'direct' });
  } finally {
    g.chrome = prevChrome;
  }

  // 4. Static DPI button collision obstacle prevents widget overlap
  registerLayoutRect(
    { id: 'static-dpi-button', x: 1310, y: 840, width: 114, height: 44 },
    true
  );
  assert.equal(
    hasAnyCollision(
      { x: 1200, y: 780, width: 200, height: 110 },
      getRegisteredObstacles(),
      'notes',
      COLLISION_GAP
    ),
    true
  );
  unregisterLayoutRect('static-dpi-button', true);
});

test('global tab switcher MRU tracker: activation, window focus, close, Alt+Q toggle, filter, XSS & manifest guards', () => {
  // 1. Chronological activation order (latest always index 0, deduplicated)
  let mru = recordActivatedTab([], 10);
  mru = recordActivatedTab(mru, 20);
  mru = recordActivatedTab(mru, 30);
  mru = recordActivatedTab(mru, 10);
  assert.deepEqual(mru, [10, 30, 20]);

  // 2. Removing closed tab preserves remaining order
  mru = removeClosedTabFromMru(mru, 30);
  assert.deepEqual(mru, [10, 20]);

  // 3. Reconcile with open tabs drops stale IDs & appends newly discovered tabs by lastAccessed
  const openTabs = [
    {
      id: 10,
      windowId: 1,
      title: 'GitHub',
      url: 'https://github.com/pulls',
      favIconUrl: 'https://github.com/favicon.ico',
      active: true,
      lastAccessed: 1000,
    },
    {
      id: 20,
      windowId: 1,
      title: 'MDN CSS',
      url: 'https://www.developer.mozilla.org/en-US/docs/Web/CSS',
      favIconUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=', // unsafe SVG data URL blocked
      active: false,
      lastAccessed: 900,
    },
    {
      id: 40,
      windowId: 2,
      title: 'Telegram Web',
      url: 'https://web.telegram.org/k/',
      active: true,
      lastAccessed: 950,
    },
  ];

  const reconciled = reconcileMruOrder([999, 20, 10], openTabs);
  assert.deepEqual(reconciled, [20, 10, 40]);

  // 4. Switching OS window focus promotes that window's active tab to index 0
  const afterWindowFocus = prioritizeWindowActiveTab(reconciled, openTabs, 2);
  assert.deepEqual(afterWindowFocus, [40, 20, 10]);

  // 5. Alt+Q toggle selects previous MRU tab (index 1 if index 0 is current active)
  const toggleTarget = pickToggleTargetTab(afterWindowFocus, openTabs, 40);
  assert.equal(toggleTarget?.id, 20);

  // Toggling back from 20 when 20 became top -> selects 40
  const mruAfterToggle = recordActivatedTab(afterWindowFocus, 20);
  const toggleBack = pickToggleTargetTab(mruAfterToggle, openTabs, 20);
  assert.equal(toggleBack?.id, 40);

  // 6. Sorted switcher entries sanitize favicons & compute window/domain metadata
  const sortedEntries = sortTabsByMruOrder(mruAfterToggle, openTabs, 1, 20);
  assert.deepEqual(
    sortedEntries.map((t) => t.id),
    [20, 40, 10]
  );
  assert.equal(sortedEntries[0].active, true);
  assert.equal(sortedEntries[0].isCurrentWindow, true);
  assert.equal(sortedEntries[0].favIconUrl, undefined); // SVG data URI stripped
  assert.equal(sortedEntries[0].domain, 'developer.mozilla.org');
  assert.equal(sortedEntries[1].isCurrentWindow, false);
  assert.equal(sortedEntries[2].favIconUrl, 'https://github.com/favicon.ico');

  // 7. Helper guards
  assert.equal(extractDisplayDomain('chrome://extensions/shortcuts'), 'chrome://extensions');
  assert.equal(sanitizeTabFavicon('javascript:alert(1)'), undefined);
  assert.equal(sanitizeOverlayFavicon('data:text/html,<script>1</script>'), undefined);
  assert.equal(filterOverlayTabs(sortedEntries, 'tele').length, 1);
  assert.equal(filterOverlayTabs(sortedEntries, 'github.com')[0]?.id, 10);

  // 8. Manifest MV3 background + optional scripting + Alt+Q / Alt+W commands check
  const manifestPath = path.resolve(process.cwd(), 'manifest.json');
  const manifestJson = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    background?: { service_worker?: string; type?: string };
    permissions?: string[];
    optional_permissions?: string[];
    commands?: Record<string, { suggested_key?: { default?: string } }>;
  };
  assert.equal(manifestJson.background?.service_worker, 'extension/background.js');
  assert.equal(manifestJson.background?.type, 'module');
  assert.equal(manifestJson.permissions?.includes('scripting'), false);
  assert.equal(manifestJson.optional_permissions?.includes('scripting'), true);
  assert.equal(manifestJson.commands?.['toggle-last-tab']?.suggested_key?.default, 'Alt+Q');
  assert.equal(manifestJson.commands?.['open-tab-switcher']?.suggested_key?.default, 'Alt+W');

  // 9. Strict XSS static check on Shadow DOM overlay source (zero innerHTML / insertAdjacentHTML)
  const switcherSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/content/tabSwitcher.ts'),
    'utf8'
  );
  assert.equal(/\binnerHTML\b|\binsertAdjacentHTML\b|\bouterHTML\b/.test(switcherSrc), false);
});

import { parseColorRgb, resolveBrandLogoPalette } from '../themes/brandPalette';
import {
  syncExtensionToolbarIcon,
  syncExtensionToolbarIconFromSettings,
} from '../platform/toolbarIcon';

test('resolveBrandLogoPalette adapts dynamically to Evergreen, Warm Paper, Sonoma Dusk, Graphite Mono, and custom accents', () => {
  const hexPattern = /^#[0-9a-f]{6}$/i;

  const evergreen = resolveBrandLogoPalette(THEMES['evergreen'], 'theme', '#007aff');
  const warmPaper = resolveBrandLogoPalette(THEMES['warm-paper'], 'theme', '#007aff');
  const sonomaDusk = resolveBrandLogoPalette(THEMES['sonoma-dusk'], 'theme', '#007aff');
  const graphiteMono = resolveBrandLogoPalette(THEMES['graphite-mono'], 'theme', '#007aff');
  const customPink = resolveBrandLogoPalette(THEMES['macos-dark'], 'custom', '#ec4899');

  for (const palette of [evergreen, warmPaper, sonomaDusk, graphiteMono, customPink]) {
    assert.match(palette.bgStart, hexPattern);
    assert.match(palette.bgEnd, hexPattern);
    assert.match(palette.inactiveTab, hexPattern);
    assert.match(palette.windowSurface, hexPattern);
    assert.match(palette.dot, hexPattern);
    assert.equal(palette.tiles.length, 4);
    for (const tile of palette.tiles) {
      assert.match(tile, hexPattern);
    }
    // 4 tiles should not collapse to a single flat color
    assert.equal(new Set(palette.tiles).size >= 3, true);
  }

  // Dark vs light window & outline tokens
  assert.equal(evergreen.contrast, 'dark');
  assert.equal(evergreen.windowSurface, '#f8fafc');
  assert.equal(evergreen.windowBorder, null);

  assert.equal(warmPaper.contrast, 'light');
  assert.equal(warmPaper.windowSurface, '#ffffff');
  assert.ok(warmPaper.windowBorder && hexPattern.test(warmPaper.windowBorder));
  assert.ok(warmPaper.squircleBorder && hexPattern.test(warmPaper.squircleBorder));

  // No hardcoded blue leakage on Evergreen, Warm Paper, Sonoma Dusk, or Custom Pink
  for (const p of [evergreen, warmPaper, sonomaDusk, customPink]) {
    assert.notEqual(p.bgStart, '#091026');
    assert.notEqual(p.bgEnd, '#163578');
    assert.notEqual(p.dot, '#06d6f7');
  }

  // Evergreen stays emerald-green dominant (G > R and G > B on tiles)
  const [egR, egG, egB] = parseColorRgb(evergreen.tiles[0]);
  assert.ok(egG > egR && egG > egB, `Expected evergreen tile to be green-dominant, got ${evergreen.tiles[0]}`);

  // Sonoma Dusk stays warm orange/amber (R > G > B)
  const [sdR, sdG, sdB] = parseColorRgb(sonomaDusk.tiles[0]);
  assert.ok(sdR > sdG && sdG > sdB, `Expected sonoma-dusk tile to be warm-dominant, got ${sonomaDusk.tiles[0]}`);

  // Warm Paper stays warm terracotta/amber (R > B)
  const [wpR, , wpB] = parseColorRgb(warmPaper.tiles[0]);
  assert.ok(wpR > wpB, `Expected warm-paper tile to be warm terracotta, got ${warmPaper.tiles[0]}`);

  // Graphite Mono stays strictly monochrome grayscale and keeps readable contrast against #f8fafc
  for (const hex of [graphiteMono.dot, ...graphiteMono.tiles]) {
    const [r, g, b] = parseColorRgb(hex);
    const chromaSpread = Math.max(r, g, b) - Math.min(r, g, b);
    assert.ok(chromaSpread <= 6, `Expected graphite-mono swatch ${hex} to be monochrome, spread=${chromaSpread}`);
    const maxChannel = Math.max(r, g, b);
    assert.ok(maxChannel < 185, `Expected graphite-mono swatch ${hex} to keep crisp contrast on light window`);
  }
});

test('syncExtensionToolbarIcon gracefully no-ops in web preview and calls chrome.action.setIcon when available', async () => {
  const g = globalThis as unknown as {
    chrome?: {
      action?: {
        setIcon?: (
          details: { imageData: Record<number, ImageData> },
          cb?: () => void
        ) => void;
      };
      runtime?: { lastError?: { message?: string } };
    };
    OffscreenCanvas?: unknown;
  };
  const prevChrome = g.chrome;
  const prevOffscreenCanvas = g.OffscreenCanvas;

  try {
    // Web preview (no chrome.action.setIcon)
    g.chrome = undefined;
    const palette = resolveBrandLogoPalette(THEMES['evergreen'], 'theme', '#007aff');
    assert.equal(await syncExtensionToolbarIcon(palette), false);

    // Extension SW / Browser environment with mocked OffscreenCanvas + chrome.action.setIcon
    const recordedCalls: Array<{ sizes: number[]; filledPixels: number }> = [];

    class FakeOffscreenCanvas {
      width: number;
      height: number;
      constructor(width: number, height: number) {
        this.width = width;
        this.height = height;
      }
      getContext() {
        const size = this.width;
        const gradMock = { addColorStop: () => undefined };
        return {
          clearRect: () => undefined,
          save: () => undefined,
          restore: () => undefined,
          scale: () => undefined,
          createLinearGradient: () => gradMock,
          beginPath: () => undefined,
          moveTo: () => undefined,
          lineTo: () => undefined,
          arcTo: () => undefined,
          arc: () => undefined,
          closePath: () => undefined,
          fill: () => undefined,
          stroke: () => undefined,
          fillStyle: '',
          strokeStyle: '',
          lineWidth: 1,
          getImageData: (_x: number, _y: number, w: number, h: number) =>
            ({
              width: w,
              height: h,
              data: new Uint8ClampedArray(w * h * 4).fill(255),
            }) as unknown as ImageData,
        };
      }
    }

    g.OffscreenCanvas = FakeOffscreenCanvas;
    g.chrome = {
      runtime: {},
      action: {
        setIcon: (details, cb) => {
          const sizes = Object.keys(details.imageData)
            .map(Number)
            .sort((a, b) => a - b);
          const img32 = details.imageData[32] as unknown as {
            width: number;
            height: number;
            data: Uint8ClampedArray;
          };
          assert.equal(img32.width, 32);
          assert.equal(img32.height, 32);
          recordedCalls.push({ sizes, filledPixels: img32.data.length / 4 });
          cb?.();
        },
      },
    };

    const syncedDirect = await syncExtensionToolbarIcon(palette);
    assert.equal(syncedDirect, true);

    const syncedSettings = await syncExtensionToolbarIconFromSettings(
      { theme: 'warm-paper', accentColor: 'amber', customAccentColor: '#f59e0b' },
      true
    );
    assert.equal(syncedSettings, true);
    assert.equal(recordedCalls.length, 2);
    assert.deepEqual(recordedCalls[0].sizes, [16, 32]);
    assert.deepEqual(recordedCalls[1].sizes, [16, 32]);
  } finally {
    g.chrome = prevChrome;
    g.OffscreenCanvas = prevOffscreenCanvas;
  }
});

test('zero-dependency generate-icons.mjs, docs/logo.svg, docs/social-preview.svg, README references, and PNG dimensions match spec', () => {
  const logoSvgPath = path.resolve(process.cwd(), 'docs/logo.svg');
  assert.equal(fs.existsSync(logoSvgPath), true);
  const logoSvg = fs.readFileSync(logoSvgPath, 'utf8');
  assert.ok(logoSvg.includes('viewBox="0 0 512 512"'));
  assert.equal(/<script/i.test(logoSvg), false);

  const bannerSvgPath = path.resolve(process.cwd(), 'docs/social-preview.svg');
  assert.equal(fs.existsSync(bannerSvgPath), true);
  const bannerSvg = fs.readFileSync(bannerSvgPath, 'utf8');
  assert.ok(bannerSvg.includes('viewBox="0 0 1280 640"'));
  assert.equal(/<script/i.test(bannerSvg), false);
  assert.equal(/https?:\/\//i.test(bannerSvg.replace('http://www.w3.org/2000/svg', '')), false);
  assert.ok(bannerSvg.includes('#070D1F') && bannerSvg.includes('#112A63'));
  assert.ok(bannerSvg.includes('#06D6F7') && bannerSvg.includes('#F8FAFC'));

  for (const docFile of ['README.md', 'README.en.md']) {
    const content = fs.readFileSync(path.resolve(process.cwd(), docFile), 'utf8');
    assert.ok(content.includes('./docs/social-preview.svg'), `${docFile} must reference ./docs/social-preview.svg`);
  }

  const genScript = fs.readFileSync(
    path.resolve(process.cwd(), 'scripts/generate-icons.mjs'),
    'utf8'
  );
  for (const forbiddenPkg of ['sharp', 'canvas', '@resvg/resvg-js']) {
    assert.equal(
      genScript.includes(forbiddenPkg),
      false,
      `generate-icons.mjs must not depend on ${forbiddenPkg}`
    );
  }
  assert.ok(genScript.includes("node:fs") && genScript.includes("node:zlib"));

  const pkgJson = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')
  ) as { scripts?: { build?: string } };
  assert.equal(
    pkgJson.scripts?.build,
    'node scripts/sync-version.mjs && node scripts/generate-icons.mjs && vite build'
  );

  // Verify public/icons/icon-{16,32,48,128}.png have valid PNG signatures & exact IHDR dimensions
  for (const size of [16, 32, 48, 128]) {
    const pngPath = path.resolve(process.cwd(), `public/icons/icon-${size}.png`);
    assert.equal(fs.existsSync(pngPath), true, `Missing ${pngPath}`);
    const buf = fs.readFileSync(pngPath);
    assert.deepEqual(
      Array.from(buf.subarray(0, 8)),
      [137, 80, 78, 71, 13, 10, 26, 10]
    );
    assert.equal(buf.toString('ascii', 12, 16), 'IHDR');
    assert.equal(buf.readUInt32BE(16), size);
    assert.equal(buf.readUInt32BE(20), size);
  }
});

import {
  buildOpenMeteoGeocodingUrl,
  formatGeocodingEntryLabel,
  GEOCODING_DEFAULT_COUNT,
  GEOCODING_SEARCH_DEBOUNCE_MS,
  searchWorldwideLocations,
} from '../services/geocoding';

test('worldwide weather geocoding, offline block, location persistence, and non-overlapping card header', async () => {
  // 1. Formatting region & country cleanly without duplicate city/region names
  assert.equal(
    formatGeocodingEntryLabel('Выборг', 'Ленинградская область', 'Россия'),
    'Выборг · Ленинградская область, Россия'
  );
  assert.equal(
    formatGeocodingEntryLabel('Санкт-Петербург', 'Санкт-Петербург', 'Россия'),
    'Санкт-Петербург · Россия'
  );
  assert.equal(
    formatGeocodingEntryLabel('Берлин', 'Берлин', 'Германия'),
    'Берлин · Германия'
  );

  // 2. Constants & Open-Meteo Geocoding URL check
  assert.equal(GEOCODING_DEFAULT_COUNT, 10);
  assert.equal(GEOCODING_SEARCH_DEBOUNCE_MS, 350);
  const geoUrl = buildOpenMeteoGeocodingUrl('Выборг', 'ru', 10);
  assert.equal(
    geoUrl,
    'https://geocoding-api.open-meteo.com/v1/search?name=%D0%92%D1%8B%D0%B1%D0%BE%D1%80%D0%B3&count=10&language=ru&format=json'
  );

  // 3. Offline guard and live response mapping with mocked fetch
  const prevFetch = globalThis.fetch;
  let fetchCalls = 0;
  try {
    globalThis.fetch = (async (input: string | URL | Request) => {
      fetchCalls += 1;
      const urlStr = typeof input === 'string' ? input : input.toString();
      assert.ok(urlStr.includes('count=10'));
      assert.ok(urlStr.includes('language=ru'));
      return {
        ok: true,
        json: async () => ({
          results: [
            {
              id: 536199,
              name: 'Выборг',
              latitude: 60.71,
              longitude: 28.75,
              admin1: 'Ленинградская область',
              country: 'Россия',
              country_code: 'RU',
            },
          ],
        }),
      } as unknown as Response;
    }) as typeof fetch;

    // Strict Offline Mode must not hit fetch
    const offlineBlocked = await searchWorldwideLocations({
      query: 'Выборг',
      language: 'ru',
      offlineMode: true,
    });
    assert.equal(offlineBlocked.offlineBlocked, true);
    assert.equal(offlineBlocked.results.length, 0);
    assert.equal(fetchCalls, 0);

    // Online query calls Open-Meteo Geocoding API once and parses result
    const liveRes = await searchWorldwideLocations({
      query: 'Выборг',
      language: 'ru',
      offlineMode: false,
    });
    assert.equal(liveRes.offlineBlocked, false);
    assert.equal(liveRes.error, false);
    assert.equal(liveRes.results.length, 1);
    assert.equal(liveRes.results[0].name, 'Выборг');
    assert.equal(fetchCalls, 1);
  } finally {
    globalThis.fetch = prevFetch;
  }

  // 4. Weather manual & auto location settings survive sanitization/persistence
  const sanitizedManual = parseAndSanitizeAppState(
    JSON.stringify({
      version: 3,
      workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
      widgets: {
        enabled: { weather: true },
        weather: {
          city: 'Петропавловск-Камчатский',
          admin1: 'Камчатский край',
          country: 'Россия',
          countryCode: 'RU',
          latitude: 53.0245,
          longitude: 158.6433,
          unit: 'C',
          useGeolocation: false,
        },
      },
    })
  );
  assert.ok(sanitizedManual);
  assert.equal(sanitizedManual.widgets.weather.city, 'Петропавловск-Камчатский');
  assert.equal(sanitizedManual.widgets.weather.admin1, 'Камчатский край');
  assert.equal(sanitizedManual.widgets.weather.useGeolocation, false);

  // 5. WeatherWidget header must NOT render °C/°F toggle button, must NOT reserve mr-7 in full header, and must use 2-line wrap + floating glass controls
  const weatherWidgetSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/widgets/WeatherWidget.tsx'),
    'utf8'
  );
  assert.equal(weatherWidgetSrc.includes('toggleUnitAria'), false);
  assert.equal(weatherWidgetSrc.includes('mr-7'), false);
  assert.ok(weatherWidgetSrc.includes('w-[280px]'));
  assert.ok(weatherWidgetSrc.includes('line-clamp-2'));
  assert.ok(weatherWidgetSrc.includes('backdrop-blur-md'));
  assert.ok(weatherWidgetSrc.includes('top-2.5 right-2.5'));
});

test('Weather expand/collapse collision resolution across all 4 corners, DPI button, Messenger Dock, and multi-widget desktop', () => {
  const vw = 1440;
  const vh = 900;
  const dpiButton = { id: 'static-dpi-button', x: 1304, y: 840, width: 120, height: 44 };
  const messengerDock = { id: 'static-messenger-dock', x: 540, y: 816, width: 360, height: 68 };
  const brandLogo = { id: 'static-brand-logo', x: 24, y: 16, width: 190, height: 44 };
  const topActions = { id: 'static-top-actions', x: 1280, y: 16, width: 136, height: 44 };
  const baseObstacles = [dpiButton, messengerDock, brandLogo, topActions];

  // 1. Expanding mini -> full in bottom-right corner beside DPI button resolves away cleanly with 14px gap & 16px safe padding
  const expandedBottomRight = resolveWidgetCollision({
    targetX: 1160,
    targetY: 790,
    width: 280,
    height: 218,
    obstacles: baseObstacles,
    ignoreId: 'weather',
    viewportWidth: vw,
    viewportHeight: vh,
  });
  assert.ok(expandedBottomRight.x >= 16 && expandedBottomRight.x + 280 <= vw - 16);
  assert.ok(expandedBottomRight.y >= 16 && expandedBottomRight.y + 218 <= vh - 16);
  assert.equal(
    hasAnyCollision({ x: expandedBottomRight.x, y: expandedBottomRight.y, width: 280, height: 218 }, baseObstacles, 'weather', COLLISION_GAP),
    false
  );

  // 2. Expanding mini -> full directly above MessengerDock shifts smoothly upward clearing 14px gap
  const expandedAboveDock = resolveWidgetCollision({
    targetX: 580,
    targetY: 740,
    width: 280,
    height: 218,
    obstacles: baseObstacles,
    ignoreId: 'weather',
    viewportWidth: vw,
    viewportHeight: vh,
  });
  assert.equal(
    rectsOverlapWithGap({ x: expandedAboveDock.x, y: expandedAboveDock.y, width: 280, height: 218 }, messengerDock, COLLISION_GAP),
    false
  );

  // 3. Multi-widget (Notes + Calculator + Currency open) + expanding Weather (full) + wrapping taller (2-line city: h=238)
  const multiWidgetObstacles = [
    ...baseObstacles,
    { id: 'notes', x: 1080, y: 76, width: 320, height: 260 },
    { id: 'calculator', x: 24, y: 500, width: 260, height: 340 },
    { id: 'currency', x: 320, y: 580, width: 280, height: 240 },
  ];
  const expandedNextToCalc = resolveWidgetCollision({
    targetX: 24,
    targetY: 420,
    width: 280,
    height: 238,
    obstacles: multiWidgetObstacles,
    ignoreId: 'weather',
    viewportWidth: vw,
    viewportHeight: vh,
  });
  assert.equal(
    hasAnyCollision({ x: expandedNextToCalc.x, y: expandedNextToCalc.y, width: 280, height: 238 }, multiWidgetObstacles, 'weather', COLLISION_GAP),
    false
  );
  assert.deepEqual(
    clampToSafeArea(expandedNextToCalc.x, expandedNextToCalc.y, 280, 238, vw, vh),
    expandedNextToCalc
  );

  // 4. All 4 corner safe-area clamping boundaries
  assert.deepEqual(clampToSafeArea(-50, -20, 280, 218, vw, vh), { x: 16, y: 16 });
  assert.deepEqual(clampToSafeArea(1400, -10, 280, 218, vw, vh), { x: 1144, y: 16 });
  assert.deepEqual(clampToSafeArea(-10, 880, 280, 218, vw, vh), { x: 16, y: 666 });
  assert.deepEqual(clampToSafeArea(1400, 880, 280, 218, vw, vh), { x: 1144, y: 666 });

  // 5. Collapse full -> mini shrinks bounding box so previously blocked neighbor zone becomes free
  const collapsedMiniPos = resolveWidgetCollision({
    targetX: 24,
    targetY: 420,
    width: 248,
    height: 60,
    obstacles: multiWidgetObstacles,
    ignoreId: 'weather',
    viewportWidth: vw,
    viewportHeight: vh,
  });
  // Above calculator (y=500): 420 + 60 + 14 = 494 <= 500 -> fits cleanly without jumping!
  assert.deepEqual(collapsedMiniPos, { x: 24, y: 420 });
});

import { buildPreviewSvgFallback } from '../../scripts/capture-preview.mjs';

test('docs/preview.png (1440x900) and SVG fallback exist, README links resolve without 404, and contain zero forbidden brand copy', () => {
  const previewPngPath = path.resolve(process.cwd(), 'docs/preview.png');
  assert.equal(fs.existsSync(previewPngPath), true, 'docs/preview.png must exist');
  const buf = fs.readFileSync(previewPngPath);
  assert.deepEqual(Array.from(buf.subarray(0, 8)), [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(buf.readUInt32BE(16), 1440);
  assert.equal(buf.readUInt32BE(20), 900);

  const svgFallback = buildPreviewSvgFallback();
  assert.ok(svgFallback.includes('viewBox="0 0 1440 900"'));
  assert.equal(/<script/i.test(svgFallback), false);

  const forbiddenBrands = /\b(macos|macbook|apple|vivaldi|speed dial 2)\b/i;
  for (const readmeFile of ['README.md', 'README.en.md']) {
    const content = fs.readFileSync(path.resolve(process.cwd(), readmeFile), 'utf8');
    assert.ok(content.includes('./docs/preview.png'), `${readmeFile} must link to ./docs/preview.png`);
    assert.equal(forbiddenBrands.test(content), false, `${readmeFile} must not mention forbidden third-party brands`);
    const localRefs = Array.from(content.matchAll(/\.\/docs\/([a-zA-Z0-9._-]+)/g)).map((m) => m[1]);
    for (const fileRef of localRefs) {
      assert.equal(
        fs.existsSync(path.resolve(process.cwd(), 'docs', fileRef)),
        true,
        `${readmeFile} references missing docs/${fileRef}`
      );
    }
  }
});

test('moveSpeedDialItemToWorkspace moves bookmarks and folders across workspaces cleanly and WorkspaceBar accepts drop targets', () => {
  const folderItem: SpeedDialItem = {
    id: 'folder-dev',
    type: 'folder',
    title: 'Dev',
    children: [
      { id: 'bm-mdn', type: 'bookmark', title: 'MDN', url: 'https://developer.mozilla.org' },
      { id: 'bm-ts', type: 'bookmark', title: 'TypeScript', url: 'https://www.typescriptlang.org' },
    ],
  };
  const workspaces: Workspace[] = [
    {
      id: 'ws-main',
      name: 'Главная',
      icon: 'compass',
      items: [
        { id: 'bm-google', type: 'bookmark', title: 'Google', url: 'https://google.com' },
        { id: 'bm-github', type: 'bookmark', title: 'GitHub', url: 'https://github.com' },
        folderItem,
      ],
    },
    {
      id: 'ws-ai',
      name: 'Нейросети',
      icon: 'cpu',
      items: [
        { id: 'bm-chatgpt', type: 'bookmark', title: 'ChatGPT', url: 'https://chatgpt.com' },
      ],
    },
    {
      id: 'ws-trash',
      name: 'Корзина',
      icon: 'trash',
      items: [],
    },
  ];

  // 1. Move a bookmark from Главная to Нейросети
  const bmMove = moveSpeedDialItemToWorkspace(workspaces, 'ws-main', 'ws-ai', 'bm-github');
  assert.equal(bmMove.moved, true);
  assert.equal(bmMove.targetWorkspace?.id, 'ws-ai');
  assert.deepEqual(
    bmMove.workspaces[0].items.map((i) => i.id),
    ['bm-google', 'folder-dev']
  );
  assert.deepEqual(
    bmMove.workspaces[1].items.map((i) => i.id),
    ['bm-chatgpt', 'bm-github']
  );

  // 2. Move a folder (with all children intact) into Корзина
  const folderMove = moveSpeedDialItemToWorkspace(
    bmMove.workspaces,
    'ws-main',
    'ws-trash',
    'folder-dev'
  );
  assert.equal(folderMove.moved, true);
  assert.deepEqual(
    folderMove.workspaces[0].items.map((i) => i.id),
    ['bm-google']
  );
  assert.equal(folderMove.workspaces[2].items.length, 1);
  const movedFolder = folderMove.workspaces[2].items[0];
  assert.equal(movedFolder.type, 'folder');
  if (movedFolder.type === 'folder') {
    assert.deepEqual(
      movedFolder.children.map((c) => c.id),
      ['bm-mdn', 'bm-ts']
    );
  }

  // 3. Guardrails: same workspace, missing workspace, or missing item ID do not mutate
  const sameWs = moveSpeedDialItemToWorkspace(folderMove.workspaces, 'ws-main', 'ws-main', 'bm-google');
  assert.equal(sameWs.moved, false);
  assert.equal(sameWs.workspaces, folderMove.workspaces);

  const missingItem = moveSpeedDialItemToWorkspace(folderMove.workspaces, 'ws-main', 'ws-ai', 'does-not-exist');
  assert.equal(missingItem.moved, false);

  const missingTarget = moveSpeedDialItemToWorkspace(folderMove.workspaces, 'ws-main', 'ws-unknown', 'bm-google');
  assert.equal(missingTarget.moved, false);

  // 4. Verify WorkspaceBar & SpeedDialGrid HTML5 DnD integration & MIME separation
  assert.equal(SPEEDDIAL_ITEM_DRAG_MIME, 'application/x-nexus-speeddial-item');
  const workspaceBarSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/speeddial/WorkspaceBar.tsx'),
    'utf8'
  );
  assert.ok(workspaceBarSrc.includes('onDragEnter'));
  assert.ok(workspaceBarSrc.includes('onDragOver'));
  assert.ok(workspaceBarSrc.includes('onDragLeave'));
  assert.ok(workspaceBarSrc.includes('onDrop'));
  assert.ok(workspaceBarSrc.includes("dropEffect = 'move'"));
  assert.ok(workspaceBarSrc.includes('SPEEDDIAL_ITEM_DRAG_MIME'));
  assert.ok(workspaceBarSrc.includes('data-workspace-drop-id'));
  assert.ok(workspaceBarSrc.includes('hoveredWorkspaceDropId'));
  assert.ok(workspaceBarSrc.includes('scale-105'));

  const gridSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/speeddial/SpeedDialGrid.tsx'),
    'utf8'
  );
  assert.ok(gridSrc.includes('setDraggingSpeedDialItemId'));
  assert.ok(gridSrc.includes('var(--spring-flip'));
  assert.ok(gridSrc.includes('FOLDER_MERGE_DWELL_MS'));
  assert.ok(gridSrc.includes('commitWorkspaceItemsOrder'));
  assert.ok(gridSrc.includes("e.key === 'Escape'"));
});

test('live Speed Dial grid DnD math: midpoint hysteresis, folder 350ms center dwell guard, FLIP order commit, and workspace hit-testing', () => {
  assert.equal(GRID_DND_HYSTERESIS_PX, 14);
  assert.equal(FOLDER_MERGE_DWELL_MS, 350);

  // 4 slots in row 0: pitch=124 (100px width + 24px gap), squircle 80px centered at y=40
  const makeSlot = (index: number, row: number = 0): GridSlotRect => {
    const col = index % 4;
    const left = col * 124;
    const top = row * 130;
    return {
      index,
      left,
      top,
      right: left + 100,
      bottom: top + 108,
      width: 100,
      height: 108,
      centerX: left + 50,
      centerY: top + 54,
      squircleCenterX: left + 50,
      squircleCenterY: top + 40,
      squircleSize: 80,
    };
  };

  const slotRects: GridSlotRect[] = [
    makeSlot(0, 0), // centerX=50
    makeSlot(1, 0), // centerX=174
    makeSlot(2, 0), // centerX=298
    makeSlot(3, 0), // centerX=422
  ];

  const items: SpeedDialItem[] = [
    { id: 'folder-a', type: 'folder', title: 'Folder A', children: [] },
    { id: 'bm-1', type: 'bookmark', title: 'One', url: 'https://one.example' },
    { id: 'folder-b', type: 'folder', title: 'Folder B', children: [] },
    { id: 'bm-2', type: 'bookmark', title: 'Two', url: 'https://two.example' },
  ];

  // 1. Folder dragging ignores merge mode and enforces 14px midpoint hysteresis (midpoint between 50 and 174 is 112)
  // At x=116 (4px past midpoint, inside +/-7px deadband), stays at slot 0
  const folderBeforeHysteresis = computeGridDragDecision({
    slotRects,
    items,
    draggedId: 'folder-a',
    draggedType: 'folder',
    currentSlotIndex: 0,
    dragCenter: { x: 116, y: 40 },
    pointer: { x: 116, y: 40 },
  });
  assert.equal(folderBeforeHysteresis.nextSlotIndex, 0);
  assert.equal(folderBeforeHysteresis.hoveredMergeTargetId, null);

  // At x=122 (beyond 14px hysteresis threshold: dist(1)=52, dist(0)=72 -> 52+14=66 < 72), swaps to slot 1!
  const folderAfterHysteresis = computeGridDragDecision({
    slotRects,
    items,
    draggedId: 'folder-a',
    draggedType: 'folder',
    currentSlotIndex: 0,
    dragCenter: { x: 122, y: 40 },
    pointer: { x: 122, y: 40 },
  });
  assert.equal(folderAfterHysteresis.nextSlotIndex, 1);
  assert.equal(folderAfterHysteresis.hoveredMergeTargetId, null);

  // Stepping back slightly to x=112 (exact midpoint) while at slot 1 stays stably at slot 1 (no jitter!)
  const folderNoJitterBack = computeGridDragDecision({
    slotRects,
    items,
    draggedId: 'folder-a',
    draggedType: 'folder',
    currentSlotIndex: 1,
    dragCenter: { x: 112, y: 40 },
    pointer: { x: 112, y: 40 },
  });
  assert.equal(folderNoJitterBack.nextSlotIndex, 1);

  // 2. Bookmark dragging strictly over folder-b's center (slot 2, squircleCenterX=298) holds folder-b in place & reports merge candidate
  const itemsBmAt1 = moveArrayItemIndex(items, 0, 1); // [bm-1, folder-a, folder-b, bm-2] -> wait: let's move bm-1 to index 1
  const bmOrdered: SpeedDialItem[] = [
    items[0],
    items[1], // bm-1 at index 1
    items[2], // folder-b at index 2 (squircleCenterX=298)
    items[3],
  ];

  // Approaching folder-b's center strictly at (298, 40) -> reports hoveredMergeTargetId='folder-b', keeps slot at 1 (no dodging!)
  const hoverFolderCenter = computeGridDragDecision({
    slotRects,
    items: bmOrdered,
    draggedId: 'bm-1',
    draggedType: 'bookmark',
    currentSlotIndex: 1,
    dragCenter: { x: 298, y: 40 },
    pointer: { x: 298, y: 40 },
  });
  assert.equal(hoverFolderCenter.hoveredMergeTargetId, 'folder-b');
  assert.equal(hoverFolderCenter.nextSlotIndex, 1);

  // Moving past folder-b's center core (x=322 > 298+18) -> folder-b smoothly participates in grid reorder!
  const passFolderCenter = computeGridDragDecision({
    slotRects,
    items: bmOrdered,
    draggedId: 'bm-1',
    draggedType: 'bookmark',
    currentSlotIndex: 1,
    dragCenter: { x: 322, y: 40 },
    pointer: { x: 322, y: 40 },
  });
  assert.equal(passFolderCenter.hoveredMergeTargetId, null);
  assert.equal(passFolderCenter.nextSlotIndex, 2);

  // 3. applySpeedDialItemsOrder commits reordered IDs in one immutable operation & leaves unchanged arrays referentially equal
  const reordered = applySpeedDialItemsOrder(items, ['bm-2', 'folder-a', 'bm-1', 'folder-b']);
  assert.deepEqual(
    reordered.map((i) => i.id),
    ['bm-2', 'folder-a', 'bm-1', 'folder-b']
  );
  const unchanged = applySpeedDialItemsOrder(
    items,
    items.map((i) => i.id)
  );
  assert.equal(unchanged, items);

  // 4. Pointer workspace drop hit-test ignores active workspace and matches inactive tabs cleanly
  const wsRects = [
    { id: 'ws-main', rect: { left: 400, right: 480, top: 200, bottom: 232 } },
    { id: 'ws-ai', rect: { left: 560, right: 650, top: 200, bottom: 232 } },
  ];
  assert.equal(findHoveredWorkspaceDropId({ x: 430, y: 215 }, wsRects, 'ws-main'), null);
  assert.equal(findHoveredWorkspaceDropId({ x: 600, y: 215 }, wsRects, 'ws-main'), 'ws-ai');
  assert.equal(findHoveredWorkspaceDropId({ x: 600, y: 300 }, wsRects, 'ws-main'), null);
});

import os from 'node:os';
import {
  checkForUpdates,
  compareSemver,
  dismissUpdateVersion,
  extractReleaseFromGitHubPayload,
  getLatestReleaseApiUrl,
  GITHUB_REPO,
  sanitizeTrustedGitHubHttpsUrl,
  UPDATE_CHECK_INTERVAL_MS,
  UpdateCacheState,
  UpdateCacheStorageAdapter,
} from '../services/updateChecker';
import {
  executeStartupTabLogic,
  handleExtensionInstalled,
  isBlankOrSystemNewTabUrl,
  parseOpenOnStartupSetting,
  planStartupTabAction,
} from '../background/startup';
import { sanitizeAppStateObject } from '../platform/storage';

test('OTA update checker: SemVer comparison, 24h cache throttle, strict offline guard, ZIP extraction, and dismiss tracking', async () => {
  assert.equal(GITHUB_REPO, 'askoreebipiatnica-cyber/NexusTab');

  // 1. SemVer parsing & comparison
  assert.equal(compareSemver('v1.2.1', '1.2.0'), 1);
  assert.equal(compareSemver('1.2.0', 'v1.2.0'), 0);
  assert.equal(compareSemver('1.10.0', '1.2.9'), 1);
  assert.equal(compareSemver('1.2.0', '1.2.0-beta.1'), 1);
  assert.equal(compareSemver('1.2.0', '1.3.0'), -1);

  // 2. Payload extraction prefers nexus-tab .zip asset & rejects non-https URLs
  const extracted = extractReleaseFromGitHubPayload({
    tag_name: 'v1.3.0',
    name: 'Nexus Tab 1.3.0',
    body: '- Added OTA updater\n- Improved startup tab handling',
    published_at: '2026-12-01T10:00:00Z',
    html_url: 'https://github.com/askoreebipiatnica-cyber/NexusTab/releases/tag/v1.3.0',
    assets: [
      {
        name: 'checksums.txt',
        browser_download_url: 'https://github.com/askoreebipiatnica-cyber/NexusTab/releases/download/v1.3.0/checksums.txt',
      },
      {
        name: 'nexus-tab-v1.3.0.zip',
        browser_download_url: 'https://github.com/askoreebipiatnica-cyber/NexusTab/releases/download/v1.3.0/nexus-tab-v1.3.0.zip',
        size: 512000,
      },
    ],
  });
  assert.ok(extracted);
  assert.equal(extracted.version, '1.3.0');
  assert.equal(extracted.hasZipAsset, true);
  assert.equal(extracted.zipAssetName, 'nexus-tab-v1.3.0.zip');
  assert.equal(
    extracted.downloadUrl,
    'https://github.com/askoreebipiatnica-cyber/NexusTab/releases/download/v1.3.0/nexus-tab-v1.3.0.zip'
  );

  // Fallback to html_url when no ZIP asset exists
  const fallbackOnly = extractReleaseFromGitHubPayload({
    tag_name: 'v1.3.1',
    html_url: 'https://github.com/askoreebipiatnica-cyber/NexusTab/releases/tag/v1.3.1',
    assets: [
      {
        name: 'unsafe.zip',
        browser_download_url: 'http://insecure.example.com/unsafe.zip',
      },
    ],
  });
  assert.ok(fallbackOnly);
  assert.equal(fallbackOnly.hasZipAsset, false);
  assert.equal(
    fallbackOnly.downloadUrl,
    'https://github.com/askoreebipiatnica-cyber/NexusTab/releases/tag/v1.3.1'
  );

  // 3. In-memory storage + fetch mock for throttle, force=true, offline block, dismiss
  let memCache: UpdateCacheState = {
    lastCheckedAt: null,
    latestRelease: null,
    dismissedVersion: null,
  };
  const memStorage: UpdateCacheStorageAdapter = {
    async get() {
      return memCache;
    },
    async set(next) {
      memCache = next;
    },
  };

  let fetchCalls = 0;
  let mockPayload: Record<string, unknown> = {
    tag_name: 'v1.3.0',
    body: 'Release notes body',
    html_url: 'https://github.com/askoreebipiatnica-cyber/NexusTab/releases/tag/v1.3.0',
    assets: [
      {
        name: 'nexus-tab-v1.3.0.zip',
        browser_download_url: 'https://github.com/askoreebipiatnica-cyber/NexusTab/releases/download/v1.3.0/nexus-tab-v1.3.0.zip',
      },
    ],
  };

  const mockFetch = (async (input: string | URL | Request) => {
    fetchCalls += 1;
    assert.equal(
      typeof input === 'string' ? input : input.toString(),
      'https://api.github.com/repos/askoreebipiatnica-cyber/NexusTab/releases/latest'
    );
    return new Response(JSON.stringify(mockPayload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  // Strict offline mode blocks even forced checks (0 network calls)
  const offlineRes = await checkForUpdates(true, {
    strictOfflineMode: true,
    currentVersion: '1.2.0',
    storage: memStorage,
    fetchImpl: mockFetch,
    now: 10_000,
  });
  assert.equal(offlineRes.status, 'offline-blocked');
  assert.equal(fetchCalls, 0);

  // First live check populates cache
  const firstCheck = await checkForUpdates(false, {
    currentVersion: '1.2.0',
    storage: memStorage,
    fetchImpl: mockFetch,
    now: 100_000,
  });
  assert.equal(firstCheck.status, 'checked');
  assert.equal(firstCheck.hasUpdate, true);
  assert.equal(firstCheck.latestRelease?.version, '1.3.0');
  assert.equal(fetchCalls, 1);

  // Auto check within 24h hits cache (0 extra network calls)
  const cachedCheck = await checkForUpdates(false, {
    currentVersion: '1.2.0',
    storage: memStorage,
    fetchImpl: mockFetch,
    now: 100_000 + UPDATE_CHECK_INTERVAL_MS - 1000,
  });
  assert.equal(cachedCheck.status, 'cached');
  assert.equal(cachedCheck.hasUpdate, true);
  assert.equal(fetchCalls, 1);

  // Dismissing 1.3.0 updates dismissedVersion
  await dismissUpdateVersion('v1.3.0', memStorage);
  const afterDismiss = await checkForUpdates(false, {
    currentVersion: '1.2.0',
    storage: memStorage,
    fetchImpl: mockFetch,
    now: 100_000 + 5000,
  });
  assert.equal(afterDismiss.dismissedVersion, '1.3.0');

  // Force check bypasses 24h throttle and picks up newer release
  mockPayload = {
    tag_name: 'v1.3.1',
    body: 'Hotfix',
    html_url: 'https://github.com/askoreebipiatnica-cyber/NexusTab/releases/tag/v1.3.1',
    assets: [],
  };
  const forcedCheck = await checkForUpdates(true, {
    currentVersion: '1.2.0',
    storage: memStorage,
    fetchImpl: mockFetch,
    now: 100_000 + 5000,
  });
  assert.equal(forcedCheck.status, 'checked');
  assert.equal(forcedCheck.latestRelease?.version, '1.3.1');
  assert.equal(forcedCheck.dismissedVersion, '1.3.0');
  assert.equal(fetchCalls, 2);
});

test('version sync script, manifest overrides, and GitHub release workflow integrity', async () => {
  const rootPkg = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8')
  ) as { version: string };
  const rootManifest = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'manifest.json'), 'utf8')
  ) as {
    version: string;
    chrome_url_overrides?: { newtab?: string };
    host_permissions?: string[];
  };

  assert.equal(rootPkg.version, rootManifest.version);
  assert.equal(rootManifest.chrome_url_overrides?.newtab, 'extension/index.html');
  assert.ok(
    rootManifest.host_permissions?.includes('https://api.github.com/*')
  );

  // Verify sync-version.mjs copies package.json version into manifest.json in an isolated temp dir
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-sync-test-'));
  try {
    fs.writeFileSync(
      path.join(tmpDir, 'package.json'),
      JSON.stringify({ name: 'tmp', version: '2.4.7' }, null, 2)
    );
    fs.writeFileSync(
      path.join(tmpDir, 'manifest.json'),
      JSON.stringify({ name: 'Nexus Tab', version: '1.0.0' }, null, 2)
    );
    const { syncManifestVersion } = await import('../../scripts/sync-version.mjs');
    const res = syncManifestVersion(tmpDir);
    assert.equal(res.version, '2.4.7');
    const syncedManifest = JSON.parse(
      fs.readFileSync(path.join(tmpDir, 'manifest.json'), 'utf8')
    ) as { version: string };
    assert.equal(syncedManifest.version, '2.4.7');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Verify release workflow exists and zips dist contents
  const workflowPath = path.resolve(process.cwd(), '.github/workflows/release.yml');
  assert.equal(fs.existsSync(workflowPath), true);
  const workflowContent = fs.readFileSync(workflowPath, 'utf8');
  assert.ok(workflowContent.includes("tags:"));
  assert.ok(workflowContent.includes("'v*'"));
  assert.ok(workflowContent.includes('npm run build'));
  assert.ok(workflowContent.includes('TAG: ${{ steps.meta.outputs.tag }}'));
  assert.ok(workflowContent.includes('nexus-tab-${TAG}.zip'));
});

test('browser startup, install auto-open, and openOnStartup state persistence', async () => {
  const newTabUrl = 'chrome-extension://abcdef123456/index.html';

  // 1. Blank/system newtab URL matching
  assert.equal(isBlankOrSystemNewTabUrl(undefined), true);
  assert.equal(isBlankOrSystemNewTabUrl('about:blank'), true);
  assert.equal(isBlankOrSystemNewTabUrl('chrome://newtab/'), true);
  assert.equal(isBlankOrSystemNewTabUrl('edge://newtab/'), true);
  assert.equal(isBlankOrSystemNewTabUrl('https://github.com'), false);

  // 2. openOnStartup setting defaults to true when missing
  assert.equal(parseOpenOnStartupSetting(undefined), true);
  assert.equal(parseOpenOnStartupSetting({ settings: {} }), true);
  assert.equal(parseOpenOnStartupSetting({ settings: { openOnStartup: false } }), false);
  const sanitizedDefault = sanitizeAppStateObject({
    workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
    settings: {},
  });
  assert.equal(sanitizedDefault?.settings.openOnStartup, true);
  const sanitizedDisabled = sanitizeAppStateObject({
    workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
    settings: { openOnStartup: false },
  });
  assert.equal(sanitizedDisabled?.settings.openOnStartup, false);

  // 3. First install opens index.html once; update does not open extra tab
  const createdTabs: Array<{ url: string; active: boolean; index?: number }> = [];
  const updatedTabs: Array<{ tabId: number; url: string; active: boolean }> = [];

  const installOpened = await handleExtensionInstalled(
    { reason: 'install' },
    {
      getNewTabUrl: () => newTabUrl,
      createTab: async (props) => {
        createdTabs.push(props);
      },
    }
  );
  assert.equal(installOpened, true);
  assert.equal(createdTabs.length, 1);
  assert.equal(createdTabs[0].url, newTabUrl);

  const updateOpened = await handleExtensionInstalled(
    { reason: 'update' },
    {
      getNewTabUrl: () => newTabUrl,
      createTab: async (props) => {
        createdTabs.push(props);
      },
    }
  );
  assert.equal(updateOpened, false);
  assert.equal(createdTabs.length, 1);

  // 4. Startup planning scenarios
  // Already open -> noop (including when url is about:blank and pendingUrl is Nexus Tab)
  assert.deepEqual(
    planStartupTabAction([{ id: 1, url: newTabUrl, active: true }], newTabUrl, true),
    { type: 'noop', reason: 'already-open' }
  );
  assert.deepEqual(
    planStartupTabAction(
      [{ id: 2, url: 'about:blank', pendingUrl: newTabUrl, active: true }],
      newTabUrl,
      true
    ),
    { type: 'noop', reason: 'already-open' }
  );
  // Disabled by user -> noop
  assert.deepEqual(
    planStartupTabAction([{ id: 1, url: 'chrome://newtab/', active: true }], newTabUrl, false),
    { type: 'noop', reason: 'disabled-by-user' }
  );
  // Single blank tab -> updates in place
  createdTabs.length = 0;
  updatedTabs.length = 0;
  const blankAction = await executeStartupTabLogic({
    getOpenOnStartupSetting: async () => true,
    getNewTabUrl: () => newTabUrl,
    queryAllTabs: async () => [{ id: 42, url: 'chrome://newtab/', active: true }],
    updateTab: async (tabId, props) => {
      updatedTabs.push({ tabId, ...props });
    },
    createTab: async (props) => {
      createdTabs.push(props);
    },
  });
  assert.equal(blankAction.type, 'update');
  assert.deepEqual(updatedTabs, [{ tabId: 42, url: newTabUrl, active: true }]);
  assert.equal(createdTabs.length, 0);

  // Restored user tabs without Nexus Tab -> opens Nexus Tab at index 0 without replacing restored tabs
  updatedTabs.length = 0;
  createdTabs.length = 0;
  const sessionAction = await executeStartupTabLogic({
    getOpenOnStartupSetting: async () => true,
    getNewTabUrl: () => newTabUrl,
    queryAllTabs: async () => [
      { id: 10, url: 'https://github.com', active: true },
      { id: 11, url: 'https://react.dev', active: false },
    ],
    updateTab: async (tabId, props) => {
      updatedTabs.push({ tabId, ...props });
    },
    createTab: async (props) => {
      createdTabs.push(props);
    },
  });
  assert.equal(sessionAction.type, 'create');
  assert.deepEqual(createdTabs, [{ url: newTabUrl, active: true, index: 0 }]);
  assert.equal(updatedTabs.length, 0);
});

import {
  importChromeBookmarksDirectToActiveWorkspace,
  importOpenTabsToActiveWorkspace,
  isSystemOrExtensionTabUrl,
} from '../import/importers';

test('direct open tabs and browser bookmarks export to active workspace with system-URL filtering and deduplication', () => {
  // 1. System / extension URL filtering
  assert.equal(isSystemOrExtensionTabUrl('chrome://settings'), true);
  assert.equal(isSystemOrExtensionTabUrl('edge://newtab'), true);
  assert.equal(isSystemOrExtensionTabUrl('about:blank'), true);
  assert.equal(isSystemOrExtensionTabUrl('devtools://devtools/bundled/inspector.html'), true);
  assert.equal(isSystemOrExtensionTabUrl('view-source:https://example.com'), true);
  assert.equal(isSystemOrExtensionTabUrl('chrome-search://local-ntp/local-ntp.html'), true);
  assert.equal(
    isSystemOrExtensionTabUrl('chrome-extension://abcdefghijklmnop/index.html'),
    true
  );
  assert.equal(
    isSystemOrExtensionTabUrl(
      'https://nexus-self.example/page',
      'https://nexus-self.example'
    ),
    true
  );
  assert.equal(isSystemOrExtensionTabUrl('https://developer.mozilla.org/en-US/'), false);

  // 2. Export open tabs directly onto active workspace
  const base = createDefaultAppState();
  const secondWsId = base.workspaces[1]?.id || base.workspaces[0].id;
  const customState = {
    ...base,
    activeWorkspaceId: secondWsId,
    workspaces: base.workspaces.map((ws) =>
      ws.id === secondWsId
        ? {
            ...ws,
            items: [
              {
                id: 'existing-1',
                type: 'bookmark' as const,
                title: 'Already Here',
                url: 'https://react.dev/',
                iconMode: 'auto' as const,
              },
            ],
          }
        : ws
    ),
  };

  const tabsResult = importOpenTabsToActiveWorkspace(
    [
      { title: 'New Tab', url: 'chrome://newtab/' },
      { title: 'Edge Settings', url: 'edge://settings' },
      { title: 'About Blank', url: 'about:blank' },
      { title: 'Own Extension', url: 'chrome-extension://xyz123/index.html' },
      { title: 'React Duplicate', url: 'https://REACT.DEV' },
      { title: 'MDN Web Docs', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS' },
      { title: 'MDN Dup in batch', url: 'https://developer.mozilla.org/en-US/docs/Web/CSS/' },
      { title: 'Open-Meteo', url: 'https://open-meteo.com' },
    ],
    customState,
    'chrome-extension://xyz123'
  );

  assert.equal(tabsResult.addedCount, 2);
  assert.equal(tabsResult.skippedSystemCount, 4);
  assert.equal(tabsResult.skippedDuplicatesCount, 2);

  const updatedActiveWs = tabsResult.nextState.workspaces.find(
    (w) => w.id === secondWsId
  );
  assert.equal(updatedActiveWs?.items.length, 3);
  assert.equal(updatedActiveWs?.items[1].title, 'MDN Web Docs');
  assert.equal(updatedActiveWs?.items[2].title, 'Open-Meteo');
  // Other workspaces remain untouched
  assert.equal(
    tabsResult.nextState.workspaces[0].items.length,
    customState.workspaces[0].items.length
  );

  // 3. Direct browser bookmarks tree import onto active workspace
  const bmResult = importChromeBookmarksDirectToActiveWorkspace(
    [
      {
        id: '0',
        title: '',
        children: [
          {
            id: '1',
            title: 'Bookmarks bar',
            children: [
              { id: '10', title: 'Duplicate Open-Meteo', url: 'https://open-meteo.com/' },
              { id: '11', title: 'Vite Guide', url: 'https://vite.dev/guide/' },
              {
                id: '12',
                title: 'Dev Tools',
                children: [
                  { id: '13', title: 'TypeScript', url: 'https://www.typescriptlang.org' },
                  { id: '14', title: 'Bad JS', url: 'javascript:alert(1)' },
                ],
              },
            ],
          },
        ],
      },
    ],
    tabsResult.nextState
  );

  assert.equal(bmResult.bookmarksAdded, 2); // Vite Guide + TypeScript
  assert.equal(bmResult.foldersAdded, 1); // Dev Tools folder
  assert.equal(bmResult.duplicatesSkipped, 1);
  assert.equal(bmResult.unsafeUrlsSkipped, 1);

  const afterBmWs = bmResult.nextState.workspaces.find((w) => w.id === secondWsId);
  assert.equal(afterBmWs?.items.length, 5); // existing-1 + 2 tabs + 1 direct bm + 1 folder
  const viteTile = afterBmWs?.items[3];
  const devFolder = afterBmWs?.items[4];
  assert.equal(viteTile?.type, 'bookmark');
  assert.equal(devFolder?.type, 'folder');
  if (devFolder?.type === 'folder') {
    assert.equal(devFolder.title, 'Dev Tools');
    assert.equal(devFolder.children.length, 1);
    assert.equal(devFolder.children[0].url, 'https://www.typescriptlang.org');
  }

  // 4. All 7 i18n dictionaries contain the new shortcuts and direct-export keys
  for (const lang of ['ru', 'en', 'zh', 'de', 'es', 'fr', 'ja'] as const) {
    const dict = getDictionary(lang);
    assert.ok(dict.tabs.exportAllToDesktop.length > 0);
    assert.ok(dict.tabs.exportAllResultNotice.includes('{count}'));
    assert.ok(dict.tabs.exportAllAlreadySavedNotice.length > 0);
    assert.ok(dict.migration.directBrowserSuccessToast.includes('{bookmarks}'));
    assert.ok(dict.migration.directBrowserNoNewToast.length > 0);
    assert.ok(dict.settings.shortcuts.title.length > 0);
    assert.ok(dict.settings.shortcuts.quickSwitcher.length > 0);
    assert.ok(dict.settings.shortcuts.searchEverywhere.length > 0);
    assert.ok(dict.settings.shortcuts.newTab.length > 0);
    assert.ok(dict.settings.shortcuts.closeOrCancel.length > 0);
    assert.ok(dict.settings.shortcuts.customizeInBrowserBtn.length > 0);
  }
});

import {
  deleteOrTrashSpeedDialItem,
  emptyTrashWorkspace,
  ensureTrashWorkspace,
  formatCleanDomain,
  restoreItemFromTrash,
  TRASH_WORKSPACE_ID,
} from './domain';

test('Trash workspace soft-delete, badge count, restore, clean domain formatting, and clock/domain settings', () => {
  // 1. Default state includes ws-trash and showClock/showTileDomain enabled
  const def = createDefaultAppState();
  assert.equal(def.settings.showClock, true);
  assert.equal(def.settings.showTileDomain, true);
  assert.equal(def.workspaces.some((w) => w.id === TRASH_WORKSPACE_ID), true);

  // 2. formatCleanDomain strips protocol and leading www.
  assert.equal(formatCleanDomain('https://www.google.com/search?q=1'), 'google.com');
  assert.equal(formatCleanDomain('http://WWW.YouTube.com/watch'), 'youtube.com');
  assert.equal(formatCleanDomain('https://developer.mozilla.org/ru/'), 'developer.mozilla.org');

  // 3. ensureTrashWorkspace appends ws-trash only if missing
  const legacyWorkspaces = def.workspaces.filter((w) => w.id !== TRASH_WORKSPACE_ID);
  const migratedWorkspaces = ensureTrashWorkspace(legacyWorkspaces);
  assert.equal(migratedWorkspaces.length, legacyWorkspaces.length + 1);
  assert.equal(migratedWorkspaces[migratedWorkspaces.length - 1].id, TRASH_WORKSPACE_ID);
  assert.equal(ensureTrashWorkspace(migratedWorkspaces), migratedWorkspaces);

  // 4. Soft-deleting top-level item moves it into ws-trash
  const mainFirstId = def.workspaces[0].items[0].id;
  const afterSoftDelete = deleteOrTrashSpeedDialItem(
    def.workspaces,
    def.workspaces[0].id,
    mainFirstId
  );
  assert.equal(
    afterSoftDelete[0].items.some((i) => i.id === mainFirstId),
    false
  );
  const trashAfterOne = afterSoftDelete.find((w) => w.id === TRASH_WORKSPACE_ID);
  assert.equal(trashAfterOne?.items.length, 1);
  assert.equal(trashAfterOne?.items[0].id, mainFirstId);

  // 5. Restoring from ws-trash moves item back to ws-main
  const afterRestore = restoreItemFromTrash(afterSoftDelete, mainFirstId, 'ws-main');
  assert.equal(
    afterRestore.find((w) => w.id === TRASH_WORKSPACE_ID)?.items.length,
    0
  );
  assert.equal(
    afterRestore[0].items.some((i) => i.id === mainFirstId),
    true
  );

  // 6. Soft-delete again, then permanent delete inside ws-trash & emptyTrashWorkspace
  const trashedAgain = deleteOrTrashSpeedDialItem(
    afterRestore,
    'ws-main',
    mainFirstId
  );
  const permanentRemoved = deleteOrTrashSpeedDialItem(
    trashedAgain,
    TRASH_WORKSPACE_ID,
    mainFirstId
  );
  assert.equal(
    permanentRemoved.find((w) => w.id === TRASH_WORKSPACE_ID)?.items.length,
    0
  );

  const twoTrashed = deleteOrTrashSpeedDialItem(
    trashedAgain,
    'ws-main',
    afterRestore[0].items[1].id
  );
  assert.equal(
    twoTrashed.find((w) => w.id === TRASH_WORKSPACE_ID)?.items.length,
    2
  );
  const emptied = emptyTrashWorkspace(twoTrashed);
  assert.equal(
    emptied.find((w) => w.id === TRASH_WORKSPACE_ID)?.items.length,
    0
  );

  // 7. Sanitizer preserves explicit false values for showClock and showTileDomain
  const sanitizedFalse = parseAndSanitizeAppState(
    JSON.stringify({
      version: 3,
      workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
      settings: { showClock: false, showTileDomain: false },
    })
  );
  assert.equal(sanitizedFalse?.settings.showClock, false);
  assert.equal(sanitizedFalse?.settings.showTileDomain, false);

  // 8. All 7 i18n dictionaries expose new privacy, trash, subheader, and settings keys
  for (const lang of ['ru', 'en', 'zh', 'de', 'es', 'fr', 'ja'] as const) {
    const dict = getDictionary(lang);
    assert.ok(dict.app.privacyNormal.length > 0);
    assert.ok(dict.app.privacyOffline.length > 0);
    assert.ok(dict.workspaces.trashName.length > 0);
    assert.ok(dict.workspaces.emptyTrashBtn.length > 0);
    assert.ok(dict.speedDial.workspaceSubheaderHint.length > 0);
    assert.ok(dict.speedDial.importFromBrowserBtn.length > 0);
    assert.ok(dict.speedDial.addBtn.length > 0);
    assert.ok(dict.contextMenu.restoreFromTrash.length > 0);
    assert.ok(dict.contextMenu.deletePermanently.length > 0);
    assert.ok(dict.settings.appearance.showClock.length > 0);
    assert.ok(dict.settings.appearance.showTileDomain.length > 0);
  }
});

test('search bar defaults to top-center (y=16), drags freely to y=16 between header zones, persists manual coordinates, and exposes reset keys', () => {
  // 1. Default state starts with empty search position -> defaults to top-center y=16
  const def = createDefaultAppState();
  assert.deepEqual(def.widgets.positions, {});
  const defaultSearch = getDefaultElementPosition('search', 662, 48, 1440, 900);
  assert.equal(defaultSearch.x, 389);
  assert.equal(defaultSearch.y, 16);

  // 2. Compact header zones without privacy pill allow dragging search straight up to y=16
  const compactLogo = { id: 'static-brand-logo', x: 24, y: 16, width: 132, height: 28 };
  const compactActions = { id: 'static-top-actions', x: 1236, y: 16, width: 180, height: 38 };
  const draggedUp = resolveAxisSeparatedMove({
    currentX: 389,
    currentY: 640,
    targetX: 389,
    targetY: 12,
    width: 662,
    height: 48,
    obstacles: [compactLogo, compactActions],
    ignoreId: 'search',
    viewportWidth: 1440,
    viewportHeight: 900,
  });
  assert.equal(draggedUp.x, 389);
  assert.equal(draggedUp.y, 16);

  // 3. Manual search coordinates persist cleanly across storage load
  const parsed = parseAndSanitizeAppState(
    JSON.stringify({
      version: 3,
      workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
      widgets: {
        positions: {
          search: { xPct: 27.014, yPct: 1.778, isManualPosition: true },
        },
      },
    })
  );
  assert.deepEqual(parsed?.widgets.positions?.search, {
    xPct: 27.014,
    yPct: 1.778,
    isManualPosition: true,
  });

  // 4. All 7 languages define search position reset keys
  for (const lang of ['ru', 'en', 'zh', 'de', 'es', 'fr', 'ja'] as const) {
    const dict = getDictionary(lang);
    assert.ok(dict.settings.bookmarks.resetSearchPosition.length > 0);
    assert.ok(dict.settings.bookmarks.resetSearchPositionBtn.length > 0);
  }
});

import {
  BOOT_BG_CSS_KEY,
  BOOT_BG_KEY,
  BOOT_CONTRAST_KEY,
  createEmptySkeletonAppState,
  FAST_CACHE_KEY,
  HAS_INITIALIZED_KEY,
  loadAppState,
  readFastCacheState,
  saveAppState,
  STORAGE_KEY,
  syncFastBootCaches,
} from '../platform/storage';
import { resolveBootBackgroundInfo } from '../themes/applyTheme';

test('zero-flash fast boot: synchronous fast cache, one-time hasInitialized preset guard, boot theme background, and CSP-safe boot-theme.js', async () => {
  const g = globalThis as unknown as {
    window?: unknown;
    chrome?: unknown;
  };
  const prevWindow = g.window;
  const prevChrome = g.chrome;

  const createMockLocalStorage = (throwOnHugeKey = false) => {
    const map = new Map<string, string>();
    return {
      getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
      setItem: (k: string, v: string) => {
        if (throwOnHugeKey && k === FAST_CACHE_KEY && v.length > 50000) {
          throw new Error('QuotaExceededError');
        }
        map.set(k, String(v));
      },
      removeItem: (k: string) => {
        map.delete(k);
      },
      clear: () => map.clear(),
      _map: map,
    };
  };

  try {
    // 1. Empty skeleton has zero demo bookmarks across all workspaces
    const skeleton = createEmptySkeletonAppState();
    assert.equal(
      skeleton.workspaces.every((w) => w.items.length === 0),
      true
    );

    // 2. Boot background resolution produces accurate hex + contrast for dark, light, and solid themes
    const lightDefaults = createDefaultAppState();
    lightDefaults.settings.theme = 'macos-light';
    const lightBoot = resolveBootBackgroundInfo(
      THEMES['macos-light'],
      lightDefaults.settings
    );
    assert.equal(lightBoot.bgColor, '#e0f2fe');
    assert.equal(lightBoot.contrast, 'light');

    const solidSettings = {
      ...lightDefaults.settings,
      syncWallpaperWithTheme: false,
      wallpaperType: 'solid' as const,
      solidColor: '#123456',
    };
    const solidBoot = resolveBootBackgroundInfo(THEMES['macos-dark'], solidSettings);
    assert.equal(solidBoot.bgColor, '#123456');
    assert.equal(solidBoot.bgCss, '#123456');
    assert.equal(solidBoot.contrast, 'dark');

    // 3. Mock chrome.storage.local + localStorage for true first install vs initialized user
    const mockLocal = createMockLocalStorage(true);
    const chromeData: Record<string, unknown> = {};
    g.window = { localStorage: mockLocal };
    g.chrome = {
      storage: {
        local: {
          get: (keys: string[], cb: (res: Record<string, unknown>) => void) => {
            const out: Record<string, unknown> = {};
            for (const k of keys) {
              if (k in chromeData) out[k] = chromeData[k];
            }
            cb(out);
          },
          set: (items: Record<string, unknown>, cb?: () => void) => {
            Object.assign(chromeData, items);
            cb?.();
          },
        },
      },
    };

    // 3a. True first launch loads defaults ONCE and sets hasInitialized=true + fast cache + boot bg
    const firstBoot = await loadAppState();
    assert.ok(firstBoot.workspaces[0].items.length > 0);
    assert.equal(chromeData[HAS_INITIALIZED_KEY], true);
    assert.equal(mockLocal.getItem(HAS_INITIALIZED_KEY), 'true');
    assert.ok(readFastCacheState() !== null);
    const firstBootPayload = JSON.parse(mockLocal.getItem(BOOT_BG_KEY) || '{}') as {
      backgroundColor?: string;
      backgroundImage?: string;
      contrast?: string;
    };
    assert.equal(firstBootPayload.backgroundColor, '#0f172a');
    assert.ok((firstBootPayload.backgroundImage || '').includes('data:image/svg+xml'));
    assert.equal(firstBootPayload.contrast, 'dark');
    assert.equal(mockLocal.getItem(BOOT_CONTRAST_KEY), 'dark');

    // 3b. Save custom single-bookmark user workspace and verify 0ms synchronous fast cache restore
    const customState: NexusAppState = {
      ...firstBoot,
      updatedAt: 1734000000123,
      settings: {
        ...firstBoot.settings,
        theme: 'warm-paper',
        syncWallpaperWithTheme: true,
      },
      workspaces: [
        {
          id: 'ws-main',
          name: 'Моя вкладка',
          icon: 'compass',
          items: [
            {
              id: 'bm-custom-1',
              type: 'bookmark',
              title: 'My Custom Site',
              url: 'https://custom.example.org',
            },
          ],
        },
        { id: TRASH_WORKSPACE_ID, name: 'Корзина', icon: 'trash', items: [] },
      ],
    };
    await saveAppState(customState);

    const fastRestored = readFastCacheState();
    assert.ok(fastRestored !== null);
    assert.equal(fastRestored.workspaces[0].items.length, 1);
    assert.equal(fastRestored.workspaces[0].items[0].title, 'My Custom Site');
    const customBootPayload = JSON.parse(mockLocal.getItem(BOOT_BG_KEY) || '{}') as {
      backgroundColor?: string;
      backgroundImage?: string;
      contrast?: string;
    };
    assert.equal(customBootPayload.backgroundColor, '#f7f2e7');
    assert.ok((customBootPayload.backgroundImage || '').includes('data:image/svg+xml'));
    assert.ok((mockLocal.getItem(BOOT_BG_CSS_KEY) || '').includes('linear-gradient'));
    assert.equal(mockLocal.getItem(BOOT_CONTRAST_KEY), 'light');

    // 3c. Returning initialized user whose main STORAGE_KEY was cleared does NOT receive demo bookmarks again
    delete chromeData[STORAGE_KEY];
    mockLocal.removeItem(FAST_CACHE_KEY);
    assert.equal(readFastCacheState(), null);
    const afterEmptyInitialized = await loadAppState();
    assert.equal(
      afterEmptyInitialized.workspaces.every((w) => w.items.length === 0),
      true
    );

    // 3d. Heavy customWallpaperDataUrl quota error in fast_cache strips image cleanly while keeping bookmarks
    const hugeWallpaperState: NexusAppState = {
      ...customState,
      settings: {
        ...customState.settings,
        wallpaperType: 'custom',
        customWallpaperDataUrl:
          'data:image/png;base64,' + 'A'.repeat(60000),
      },
    };
    syncFastBootCaches(hugeWallpaperState);
    const quotaRecoveredFast = readFastCacheState();
    assert.ok(quotaRecoveredFast !== null);
    assert.equal(quotaRecoveredFast.workspaces[0].items[0].title, 'My Custom Site');
    assert.equal(quotaRecoveredFast.settings.customWallpaperDataUrl, undefined);

    // 4. Verify public/boot-theme.js exists, reads nexus_tab_boot_bg, and index.html loads it without inline <script>
    const bootScriptPath = path.resolve(process.cwd(), 'public/boot-theme.js');
    assert.equal(fs.existsSync(bootScriptPath), true);
    const bootScriptSrc = fs.readFileSync(bootScriptPath, 'utf8');
    assert.ok(bootScriptSrc.includes('nexus_tab_boot_bg'));
    assert.ok(bootScriptSrc.includes('document.documentElement'));

    const indexHtmlSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'index.html'),
      'utf8'
    );
    assert.ok(indexHtmlSrc.includes('<script src="/boot-theme.js"></script>'));
    assert.equal(/<script(?![^>]*\bsrc=['"]\/)[^>]*>/i.test(indexHtmlSrc), false);

    // 5. Verify App.tsx gates UI rendering on (isHydrated || hasFastCache) and AppContext uses readFastCacheState
    const appSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/App.tsx'),
      'utf8'
    );
    assert.ok(appSrc.includes('isHydrated || hasFastCache'));
    const ctxSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/state/AppContext.tsx'),
      'utf8'
    );
    assert.ok(ctxSrc.includes('readFastCacheState()'));
    assert.ok(ctxSrc.includes('createEmptySkeletonAppState()'));
  } finally {
    if (prevWindow === undefined) {
      delete g.window;
    } else {
      g.window = prevWindow;
    }
    if (prevChrome === undefined) {
      delete g.chrome;
    } else {
      g.chrome = prevChrome;
    }
  }
});

import {
  buildAbstractPatternCssLayer,
  composeWallpaperBackgroundImage,
} from '../themes/abstractPatterns';
import { THEME_IDS } from '../themes/themes';

test('all 10 themes expose distinct offline SVG abstract textures, solid mode strictly omits patterns, intensity scales cleanly, and 7 languages define keys', () => {
  const defaults = createDefaultAppState();
  assert.equal(defaults.settings.themeTextureIntensity, 'soft');

  // 1. Every one of the 10 theme IDs generates a distinct, valid data:image/svg+xml layer
  const generatedLayers = new Set<string>();
  for (const themeId of THEME_IDS) {
    const concrete = resolveConcreteTheme(themeId, true);
    const svgLayer = buildAbstractPatternCssLayer({
      abstractId: themeId,
      contrast: concrete.contrast,
      intensity: 'soft',
    });
    assert.ok(svgLayer !== null && svgLayer.startsWith('url("data:image/svg+xml,'));
    assert.equal(svgLayer.includes('<'), false);
    assert.equal(svgLayer.includes('>'), false);
    assert.equal(svgLayer.includes(';'), false);
    assert.equal(/https?:\/\//i.test(svgLayer), false);
    generatedLayers.add(svgLayer);

    // Every boot background info for a theme contains layered SVG + gradient
    const themeSettings = applyAtomicThemeSettings(
      defaults.settings,
      { theme: themeId },
      true
    );
    const bootInfo = resolveBootBackgroundInfo(concrete, themeSettings);
    assert.equal(bootInfo.hasAbstractTexture, true);
    assert.ok(bootInfo.backgroundImage.includes('data:image/svg+xml'));
    assert.ok(bootInfo.backgroundImage.includes('linear-gradient'));
    assert.ok(/^#[0-9a-fA-F]{6}$/.test(bootInfo.bgColor));
  }
  assert.equal(generatedLayers.size, 10);

  // 2. Gallery cards also embed signature abstract previews
  for (const card of THEME_GALLERY_CARDS) {
    assert.ok(card.previewBackgroundImage.includes('data:image/svg+xml'));
  }

  // 3. Solid color mode strictly disables abstract drawing (backgroundImage === 'none')
  const solidSettings = {
    ...defaults.settings,
    syncWallpaperWithTheme: false,
    wallpaperType: 'solid' as const,
    solidColor: '#1e293b',
    themeTextureIntensity: 'vivid' as const,
  };
  const solidBoot = resolveBootBackgroundInfo(THEMES['macos-dark'], solidSettings);
  assert.equal(solidBoot.bgColor, '#1e293b');
  assert.equal(solidBoot.backgroundImage, 'none');
  assert.equal(solidBoot.hasAbstractTexture, false);

  // 4. Intensity 'off' removes SVG layer while preserving gradient; 'vivid' boosts contrast relative to 'soft'
  const offSettings = {
    ...defaults.settings,
    theme: 'nordic-frost' as const,
    themeTextureIntensity: 'off' as const,
  };
  const offBoot = resolveBootBackgroundInfo(THEMES['nordic-frost'], offSettings);
  assert.equal(offBoot.hasAbstractTexture, false);
  assert.equal(offBoot.backgroundImage.includes('data:image/svg+xml'), false);
  assert.ok(offBoot.backgroundImage.includes('linear-gradient'));

  const softLayer = buildAbstractPatternCssLayer({
    abstractId: 'nordic-frost',
    contrast: 'dark',
    intensity: 'soft',
  });
  const vividLayer = buildAbstractPatternCssLayer({
    abstractId: 'nordic-frost',
    contrast: 'dark',
    intensity: 'vivid',
  });
  assert.notEqual(softLayer, vividLayer);

  const composed = composeWallpaperBackgroundImage({
    baseGradient: THEMES['evergreen'].wallpaperGradient,
    abstractId: 'evergreen',
    contrast: 'dark',
    intensity: 'soft',
  });
  assert.ok(composed.startsWith('url("data:image/svg+xml,'));

  // 5. Storage sanitization preserves valid themeTextureIntensity and falls back safely
  const sanitizedVivid = parseAndSanitizeAppState(
    JSON.stringify({
      workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
      settings: { themeTextureIntensity: 'vivid' },
    })
  );
  assert.equal(sanitizedVivid?.settings.themeTextureIntensity, 'vivid');

  const sanitizedBad = parseAndSanitizeAppState(
    JSON.stringify({
      workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
      settings: { themeTextureIntensity: 'invalid-level' },
    })
  );
  assert.equal(sanitizedBad?.settings.themeTextureIntensity, 'soft');

  // 6. All 7 i18n dictionaries define texture intensity labels without third-party brand copy
  for (const lang of ['ru', 'en', 'zh', 'de', 'es', 'fr', 'ja'] as const) {
    const dict = getDictionary(lang);
    assert.ok(dict.settings.appearance.themeTextureIntensity.length > 0);
    assert.ok(dict.settings.appearance.textureOff.length > 0);
    assert.ok(dict.settings.appearance.textureSoft.length > 0);
    assert.ok(dict.settings.appearance.textureVivid.length > 0);
    assert.ok(dict.settings.appearance.textureDisabledInSolidHint.length > 0);
  }
});

import {
  AUTO_LOCK_IDLE_MS,
  base64ToBytes,
  bytesToBase64,
  decryptWorkspaceItems,
  encryptWorkspaceItems,
  InvalidPinError,
  isValidEncryptedPayload,
  IV_BYTE_LENGTH,
  MIN_PIN_LENGTH,
  PBKDF2_ITERATIONS,
  SALT_BYTE_LENGTH,
} from '../utils/workspaceCrypto';
import { isWorkspaceLocked, isWorkspaceProtected } from './domain';
import { stripProtectedWorkspaceItemsForStorage } from '../platform/storage';
import {
  importParsedBookmarksDirectToActiveWorkspace,
  ParsedImportBundle,
} from '../import/importers';

test('Web Crypto workspace PIN protection: PBKDF2 210k AES-256-GCM roundtrip, wrong PIN rejection, tamper rejection, storage stripping, and lock guards', async () => {
  // 1. Crypto constants match zero-knowledge specification
  assert.equal(PBKDF2_ITERATIONS, 210_000);
  assert.equal(SALT_BYTE_LENGTH, 16);
  assert.equal(IV_BYTE_LENGTH, 12);
  assert.equal(MIN_PIN_LENGTH, 4);
  assert.equal(AUTO_LOCK_IDLE_MS, 10 * 60 * 1000);

  // 2. Chunk-safe Base64 roundtrip on >40KB arbitrary bytes without call stack overflow
  const largeBytes = new Uint8Array(40_960);
  for (let i = 0; i < largeBytes.length; i += 1) {
    largeBytes[i] = (i * 31) % 256;
  }
  const encodedLarge = bytesToBase64(largeBytes);
  const decodedLarge = base64ToBytes(encodedLarge);
  assert.equal(decodedLarge.byteLength, largeBytes.byteLength);
  assert.equal(decodedLarge[0], largeBytes[0]);
  assert.equal(decodedLarge[40_959], largeBytes[40_959]);

  // 3. Reject short PIN (<4 chars)
  await assert.rejects(
    () => encryptWorkspaceItems([], '123'),
    (err: unknown) => err instanceof InvalidPinError
  );

  // 4. Encrypt & decrypt bookmarks + nested folders + Unicode cleanly, with distinct salt/IV per encryption
  const secretItems: SpeedDialItem[] = [
    {
      id: 'bm-priv-1',
      type: 'bookmark',
      title: 'Личный Банк 🔒',
      url: 'https://bank.example.org/app',
    },
    {
      id: 'fld-priv-1',
      type: 'folder',
      title: 'Секретные проекты',
      children: [
        {
          id: 'bm-priv-2',
          type: 'bookmark',
          title: 'Private Repo',
          url: 'https://git.internal.example/repo',
        },
      ],
    },
  ];

  const payloadA = await encryptWorkspaceItems(secretItems, '7492');
  const payloadB = await encryptWorkspaceItems(secretItems, '7492');
  assert.equal(isValidEncryptedPayload(payloadA), true);
  assert.equal(base64ToBytes(payloadA.salt).byteLength, SALT_BYTE_LENGTH);
  assert.equal(base64ToBytes(payloadA.iv).byteLength, IV_BYTE_LENGTH);
  assert.notEqual(payloadA.salt, payloadB.salt);
  assert.notEqual(payloadA.iv, payloadB.iv);
  assert.notEqual(payloadA.ciphertext, payloadB.ciphertext);

  const decrypted = await decryptWorkspaceItems(payloadA, '7492');
  assert.equal(decrypted.length, 2);
  assert.equal(decrypted[0].title, 'Личный Банк 🔒');
  assert.equal(decrypted[1].type, 'folder');
  if (decrypted[1].type === 'folder') {
    assert.equal(decrypted[1].children[0].url, 'https://git.internal.example/repo');
  }

  // 5. Wrong PIN throws InvalidPinError (AES-GCM authentication failure)
  await assert.rejects(
    () => decryptWorkspaceItems(payloadA, '0000'),
    (err: unknown) => err instanceof InvalidPinError
  );

  // 6. Tampered ciphertext throws InvalidPinError
  const cipherBytes = base64ToBytes(payloadA.ciphertext);
  cipherBytes[0] = cipherBytes[0] ^ 0xff;
  await assert.rejects(
    () =>
      decryptWorkspaceItems(
        {
          ...payloadA,
          ciphertext: bytesToBase64(cipherBytes),
        },
        '7492'
      ),
    (err: unknown) => err instanceof InvalidPinError
  );

  // 7. Storage, fast cache, sync & JSON parser strip decrypted items from protected workspaces
  const baseState = createDefaultAppState();
  const protectedWsId = 'ws-secret';
  const unstrippedState: NexusAppState = {
    ...baseState,
    activeWorkspaceId: protectedWsId,
    workspaces: [
      ...baseState.workspaces.filter((w) => w.id !== TRASH_WORKSPACE_ID),
      {
        id: protectedWsId,
        name: 'Vault',
        icon: 'lock',
        isProtected: true,
        encryptedPayload: payloadA,
        items: secretItems,
      },
      {
        id: TRASH_WORKSPACE_ID,
        name: 'Корзина',
        icon: 'trash',
        isProtected: true, // trash can never become protected
        items: [],
      },
    ],
  };

  const stripped = stripProtectedWorkspaceItemsForStorage(unstrippedState);
  const strippedVault = stripped.workspaces.find((w) => w.id === protectedWsId);
  assert.ok(strippedVault);
  assert.equal(strippedVault.isProtected, true);
  assert.deepEqual(strippedVault.items, []);
  assert.deepEqual(strippedVault.encryptedPayload, payloadA);
  assert.equal(strippedVault.isProtected && JSON.stringify(stripped).includes('bank.example.org'), false);

  const strippedTrash = stripped.workspaces.find((w) => w.id === TRASH_WORKSPACE_ID);
  assert.equal(strippedTrash?.isProtected, undefined);

  const syncStripped = stripHeavyAssetsForSync(unstrippedState);
  const syncVault = syncStripped.workspaces.find((w) => w.id === protectedWsId);
  assert.deepEqual(syncVault?.items, []);
  assert.equal(syncVault?.isProtected, true);
  assert.deepEqual(syncVault?.encryptedPayload, payloadA);

  const parsedBackup = parseAndSanitizeAppState(JSON.stringify(unstrippedState));
  assert.ok(parsedBackup !== null);
  const parsedVault = parsedBackup.workspaces.find((w) => w.id === protectedWsId);
  assert.equal(parsedVault?.isProtected, true);
  assert.deepEqual(parsedVault?.items, []);
  assert.deepEqual(parsedVault?.encryptedPayload, payloadA);

  // Corrupted/missing encryptedPayload drops protection cleanly instead of leaving broken lock state
  const brokenProtectedJson = JSON.stringify({
    workspaces: [
      {
        id: 'ws-broken',
        name: 'Broken',
        icon: 'compass',
        isProtected: true,
        items: [{ id: 'bm-1', type: 'bookmark', title: 'Site', url: 'https://example.com' }],
      },
    ],
  });
  const parsedBroken = parseAndSanitizeAppState(brokenProtectedJson);
  assert.equal(parsedBroken?.workspaces[0].isProtected, undefined);

  // 8. SaveAppState + fast_cache isolate protected items from localStorage & chrome.storage.local
  const g = globalThis as unknown as { window?: unknown; chrome?: unknown };
  const prevWindow = g.window;
  const prevChrome = g.chrome;
  try {
    const mockMap = new Map<string, string>();
    const chromeData: Record<string, unknown> = {};
    g.window = {
      localStorage: {
        getItem: (k: string) => (mockMap.has(k) ? mockMap.get(k)! : null),
        setItem: (k: string, v: string) => mockMap.set(k, String(v)),
        removeItem: (k: string) => mockMap.delete(k),
      },
    };
    g.chrome = {
      storage: {
        local: {
          get: (_k: string[], cb: (r: Record<string, unknown>) => void) => cb({}),
          set: (items: Record<string, unknown>, cb?: () => void) => {
            Object.assign(chromeData, items);
            cb?.();
          },
        },
      },
    };

    await saveAppState(unstrippedState);
    const fastCached = readFastCacheState();
    assert.ok(fastCached);
    assert.deepEqual(
      fastCached.workspaces.find((w) => w.id === protectedWsId)?.items,
      []
    );
    assert.equal(
      (mockMap.get(FAST_CACHE_KEY) || '').includes('bank.example.org'),
      false
    );
    assert.equal(
      JSON.stringify(chromeData[STORAGE_KEY] || '').includes('bank.example.org'),
      false
    );
  } finally {
    if (prevWindow === undefined) delete g.window;
    else g.window = prevWindow;
    if (prevChrome === undefined) delete g.chrome;
    else g.chrome = prevChrome;
  }

  // 9. Lock helpers, move guards, popup guard, and direct import guards
  const vaultLockedWs = strippedVault;
  assert.equal(isWorkspaceProtected(vaultLockedWs), true);
  assert.equal(isWorkspaceLocked(vaultLockedWs, new Set()), true);
  assert.equal(isWorkspaceLocked(vaultLockedWs, new Set([protectedWsId])), false);

  const sourceId = baseState.workspaces[0].id;
  const itemToMove = baseState.workspaces[0].items[0].id;
  const blockedMove = moveSpeedDialItemToWorkspace(
    stripped.workspaces,
    sourceId,
    protectedWsId,
    itemToMove,
    new Set()
  );
  assert.equal(blockedMove.moved, false);
  assert.equal(blockedMove.blockedReason, 'locked-target');

  const allowedMove = moveSpeedDialItemToWorkspace(
    unstrippedState.workspaces,
    sourceId,
    protectedWsId,
    itemToMove,
    new Set([protectedWsId])
  );
  assert.equal(allowedMove.moved, true);
  assert.equal(allowedMove.blockedReason, undefined);

  // Popup addBookmarkToAppState blocks writing to protected workspaces
  assert.equal(
    addBookmarkToAppState(unstrippedState, {
      title: 'Blocked Popup',
      url: 'https://blocked.example.com',
      workspaceId: protectedWsId,
    }),
    null
  );

  // Open tabs & browser bookmarks direct imports skip when active workspace is locked, allow when unlocked
  const lockedTabsImport = importOpenTabsToActiveWorkspace(
    [{ title: 'New Tab', url: 'https://newtab.example.com' }],
    stripped,
    undefined,
    new Set()
  );
  assert.equal(lockedTabsImport.addedCount, 0);

  const unlockedTabsImport = importOpenTabsToActiveWorkspace(
    [{ title: 'New Tab', url: 'https://newtab.example.com' }],
    unstrippedState,
    undefined,
    new Set([protectedWsId])
  );
  assert.equal(unlockedTabsImport.addedCount, 1);

  const sampleBundle: ParsedImportBundle = {
    format: 'chrome-bookmarks',
    skippedUnsafeUrls: 0,
    folders: [
      {
        id: 'imp-1',
        title: 'Bar',
        bookmarks: [
          { id: 'bm-imp-1', title: 'Imported', url: 'https://imported.example.com' },
        ],
        children: [],
        totalBookmarkCount: 1,
      },
    ],
  };
  const lockedBookmarksImport = importParsedBookmarksDirectToActiveWorkspace(
    sampleBundle,
    stripped,
    new Set()
  );
  assert.equal(lockedBookmarksImport.bookmarksAdded, 0);
  assert.equal(lockedBookmarksImport.foldersAdded, 0);

  // 10. All 7 i18n dictionaries define full workspaceLock & popup keys without 3rd-party brand strings
  const forbiddenBrands = /\b(toby|speed\s*dial\s*2|fvd|itab|infinity|momentum|tabliss|raindrop|pocket)\b/i;
  for (const lang of ['ru', 'en', 'zh', 'de', 'es', 'fr', 'ja'] as const) {
    const dict = getDictionary(lang);
    const lockDict = dict.workspaceLock;
    assert.ok(lockDict.lockedTitle.length > 0);
    assert.ok(lockDict.wrongPinError.length > 0);
    assert.ok(lockDict.zeroDiskHint.length > 0);
    assert.ok(lockDict.protectWithPin.length > 0);
    assert.ok(lockDict.changePin.length > 0);
    assert.ok(lockDict.removePin.length > 0);
    assert.ok(lockDict.unlockBeforeDeleteNotice.length > 0);
    assert.ok(lockDict.dropBlockedToast.length > 0);
    assert.ok(dict.popup.lockedWorkspaceNotice.length > 0);
    assert.ok(dict.popup.allWorkspacesLockedNotice.length > 0);
    assert.equal(forbiddenBrands.test(JSON.stringify(lockDict)), false);
  }
});

test('workspace tab drag reordering keeps Trash pinned last, preserves PIN encryption, and blocks popup saves into Trash', async () => {
  const payload = await encryptWorkspaceItems(
    [
      {
        id: 'bm-secret',
        type: 'bookmark',
        title: 'Secret',
        url: 'https://secret.example.com',
      },
    ],
    '1234'
  );

  const workspaces: Workspace[] = [
    { id: 'ws-main', name: 'Главное', icon: 'compass', items: [] },
    { id: 'ws-work', name: 'Работа', icon: 'briefcase', items: [] },
    { id: 'ws-ai', name: 'Нейросети', icon: 'sparkles', items: [] },
    {
      id: 'ws-media',
      name: 'Медиа',
      icon: 'film',
      isProtected: true,
      encryptedPayload: payload,
      items: [],
    },
    { id: TRASH_WORKSPACE_ID, name: 'Корзина', icon: 'trash', items: [] },
  ];

  // 1. Move first tab across protected tab to last user slot — Trash remains pinned at end
  const movedFirstRight = reorderWorkspaces(workspaces, 'ws-main', 'ws-media');
  assert.deepEqual(
    movedFirstRight.map((w) => w.id),
    ['ws-work', 'ws-ai', 'ws-media', 'ws-main', TRASH_WORKSPACE_ID]
  );

  // Preserves protected workspace crypto payload unchanged
  const movedMedia = movedFirstRight.find((w) => w.id === 'ws-media');
  assert.equal(movedMedia?.isProtected, true);
  assert.deepEqual(movedMedia?.encryptedPayload, payload);

  // 2. Dragging or targeting Trash is ignored completely
  assert.equal(
    reorderWorkspaces(workspaces, TRASH_WORKSPACE_ID, 'ws-main'),
    workspaces
  );
  assert.equal(
    reorderWorkspaces(workspaces, 'ws-main', TRASH_WORKSPACE_ID),
    workspaces
  );

  // 3. applyWorkspacesOrder ignores ws-trash in orderedIds and appends Trash at end
  const explicit = applyWorkspacesOrder(workspaces, [
    TRASH_WORKSPACE_ID,
    'ws-ai',
    'ws-main',
    'ws-media',
    'ws-work',
  ]);
  assert.deepEqual(
    explicit.map((w) => w.id),
    ['ws-ai', 'ws-main', 'ws-media', 'ws-work', TRASH_WORKSPACE_ID]
  );

  // Same order returns identical reference
  assert.equal(
    applyWorkspacesOrder(workspaces, ['ws-main', 'ws-work', 'ws-ai', 'ws-media']),
    workspaces
  );

  // 4. Popup addBookmarkToAppState strictly blocks saving into Trash workspace
  const stateWithTrash: NexusAppState = {
    ...createDefaultAppState(),
    workspaces,
    activeWorkspaceId: 'ws-main',
  };
  assert.equal(
    addBookmarkToAppState(stateWithTrash, {
      title: 'Trash Rejected',
      url: 'https://example.com',
      workspaceId: TRASH_WORKSPACE_ID,
    }),
    null
  );
});

test('final audit regression guards: currency cross-conversion, SearchBar Trash exclusion, sender verification, and privacy hygiene', () => {
  const usdRates = { USD: 1, EUR: 0.92, RUB: 100, CNY: 7.2, BTC: 0.00001 };

  // 1. Same base returns direct rate
  assert.equal(resolveCurrencyCrossRate('USD', usdRates, 'USD', 'EUR'), 0.92);
  assert.equal(resolveCurrencyCrossRate('USD', usdRates, 'USD', 'USD'), 1);

  // 2. Switching base offline (USD payload -> RUB base) accurately cross-converts
  const rubToEur = resolveCurrencyCrossRate('USD', usdRates, 'RUB', 'EUR');
  assert.ok(Math.abs(rubToEur - 0.0092) < 1e-9);
  assert.equal(convertCurrencyAmount(100, rubToEur), '0.92');

  const rubToBtc = resolveCurrencyCrossRate('USD', usdRates, 'RUB', 'BTC');
  assert.ok(Math.abs(rubToBtc - 0.0000001) < 1e-12);

  // Unknown or zero base returns 0 safely
  assert.equal(resolveCurrencyCrossRate('USD', usdRates, 'UNKNOWN', 'EUR'), 0);
  assert.equal(resolveCurrencyCrossRate('USD', usdRates, 'RUB', 'MISSING'), 0);

  // 3. SearchBar excludes Trash workspace items from Spotlight autocomplete
  const searchBarSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/speeddial/SearchBar.tsx'),
    'utf-8'
  );
  assert.ok(
    searchBarSrc.includes('ws.id !== TRASH_WORKSPACE_ID'),
    'SearchBar must exclude Trash workspace items from autocomplete'
  );

  // 4. Background service worker validates sender.id against chromeApi.runtime.id
  const bgSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/background/index.ts'),
    'utf-8'
  );
  assert.ok(
    bgSrc.includes('chromeApi.runtime?.id'),
    'Background message listener must verify sender.id against runtime.id'
  );

  // 5. .gitignore excludes personal chat attachments under public/assets/aistudio/
  const gitignore = fs.readFileSync(
    path.resolve(process.cwd(), '.gitignore'),
    'utf-8'
  );
  assert.ok(
    gitignore.includes('public/assets/aistudio/'),
    '.gitignore must exclude public/assets/aistudio/'
  );

  // 6. manifest.json omits legacy unused host permissions
  const manifest = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'manifest.json'), 'utf-8')
  ) as { host_permissions: string[] };
  assert.equal(
    manifest.host_permissions.includes('https://api.frankfurter.app/*'),
    false
  );
  assert.equal(
    manifest.host_permissions.includes('https://favicon.yandex.net/*'),
    false
  );

  // 7. SpeedDialGrid never hides desktop tiles when typing in the search bar
  const speedDialGridSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/speeddial/SpeedDialGrid.tsx'),
    'utf-8'
  );
  assert.equal(
    speedDialGridSrc.includes('searchQuery'),
    false,
    'SpeedDialGrid must not filter or hide desktop icons based on SearchBar query'
  );

  // 8. Prebuilt extension/ bundle exists and satisfies every path in root manifest.json
  const fullRootManifest = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'manifest.json'), 'utf-8')
  ) as {
    chrome_url_overrides: { newtab: string };
    action: { default_popup: string };
    background: { service_worker: string };
    icons: Record<string, string>;
  };
  const requiredRootTargets = [
    fullRootManifest.chrome_url_overrides.newtab,
    fullRootManifest.action.default_popup,
    fullRootManifest.background.service_worker,
    'extension/tab-switcher.js',
    'extension/boot-theme.js',
    'extension/manifest.json',
    ...Object.values(fullRootManifest.icons),
  ];
  for (const relPath of requiredRootTargets) {
    assert.ok(
      fs.existsSync(path.resolve(process.cwd(), relPath)),
      `Missing prebuilt extension asset referenced by root manifest: ${relPath}`
    );
  }
  const standaloneManifest = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'extension/manifest.json'), 'utf-8')
  ) as {
    chrome_url_overrides: { newtab: string };
    action: { default_popup: string };
    background: { service_worker: string };
    icons: Record<string, string>;
  };
  assert.equal(standaloneManifest.chrome_url_overrides.newtab, 'index.html');
  assert.equal(standaloneManifest.action.default_popup, 'popup.html');
  assert.equal(standaloneManifest.background.service_worker, 'background.js');
  assert.equal(standaloneManifest.icons['128'], 'icons/icon-128.png');

  // 9. SearchBar is pinned at top-center (not draggable) with date/time below it
  const searchBarFinalSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/speeddial/SearchBar.tsx'),
    'utf-8'
  );
  assert.equal(
    searchBarFinalSrc.includes('<DesktopDraggable'),
    false,
    'SearchBar must be pinned in top header flow, not wrapped in DesktopDraggable'
  );
  assert.equal(
    searchBarFinalSrc.includes('GripVertical'),
    false,
    'Pinned SearchBar must not render a drag handle'
  );
  assert.ok(
    searchBarFinalSrc.includes("useStaticObstacleZone(\n    'static-search-bar'"),
    'Pinned SearchBar must register static obstacle zone for widgets'
  );
});

test('session memory restore lifecycle, edge-anchored widget pinning, and side-panel resize regression guards', async () => {
  const newTabUrl = 'chrome-extension://abcdefghijklmnop/index.html';

  // 1. URL filtering excludes blank/system/extension/script URLs
  assert.equal(isRestorableTabUrl('https://github.com', newTabUrl), true);
  assert.equal(isRestorableTabUrl('http://example.org/docs', newTabUrl), true);
  assert.equal(isRestorableTabUrl('chrome://settings', newTabUrl), false);
  assert.equal(isRestorableTabUrl('chrome://newtab/', newTabUrl), false);
  assert.equal(isRestorableTabUrl(newTabUrl, newTabUrl), false);
  assert.equal(isRestorableTabUrl('javascript:alert(1)', newTabUrl), false);
  assert.equal(isRestorableTabUrl('about:blank', newTabUrl), false);

  // 2. sanitizeSessionTabs skips incognito, deduplicates URLs, preserves pinned, and caps at 100
  const sanitized = sanitizeSessionTabs(
    [
      { url: 'https://github.com/', title: 'GitHub', pinned: true, windowId: 1 },
      { url: 'https://github.com#readme', title: 'GitHub Dup' },
      { url: 'https://secret.example', title: 'Private', incognito: true },
      { url: 'chrome://extensions', title: 'Extensions' },
      { url: 'https://react.dev/learn', title: '' },
    ],
    newTabUrl
  );
  assert.equal(sanitized.length, 2);
  assert.equal(sanitized[0].title, 'GitHub');
  assert.equal(sanitized[0].pinned, true);
  assert.equal(sanitized[1].title, 'react.dev');

  // Cap check
  const manyTabs = Array.from({ length: 120 }, (_, i) => ({
    url: `https://site-${i}.example.com`,
    title: `Site ${i}`,
  }));
  assert.equal(sanitizeSessionTabs(manyTabs, newTabUrl).length, 100);

  // 3. buildPendingRestorePrompt & planTabsToRestore exclude already open tabs
  const savedTabs = [
    { url: 'https://github.com', title: 'GitHub', pinned: true },
    { url: 'https://react.dev', title: 'React' },
  ];
  const currentlyOpen = [{ id: 1, url: 'https://github.com/', title: 'GitHub' }];
  const prompt = buildPendingRestorePrompt(savedTabs, currentlyOpen, newTabUrl, 123456);
  assert.ok(prompt);
  assert.equal(prompt.tabs.length, 1);
  assert.equal(prompt.tabs[0].url, 'https://react.dev');
  assert.equal(planTabsToRestore(savedTabs, currentlyOpen, newTabUrl).length, 1);

  // 4. Window-closing tab removal skips snapshot overwrite
  assert.equal(shouldSkipSnapshotOnTabRemove({ isWindowClosing: true }), true);
  assert.equal(shouldSkipSnapshotOnTabRemove({ isWindowClosing: false }), false);
  assert.equal(shouldSkipSnapshotOnTabRemove(undefined), false);

  // 5. parseRememberTabsSetting defaults to true and respects explicit false
  assert.equal(parseRememberTabsSetting(undefined), true);
  assert.equal(parseRememberTabsSetting('{bad json'), true);
  assert.equal(parseRememberTabsSetting({ settings: {} }), true);
  assert.equal(parseRememberTabsSetting({ settings: { rememberOpenTabs: false } }), false);
  assert.equal(parseRememberTabsSetting(JSON.stringify({ settings: { rememberOpenTabs: true } })), true);

  // 6. handleSessionMemoryStartupCheck lifecycle: crash restart -> prompt-created -> already-active
  let active = false;
  let remember = true;
  let savedSnapshot: SessionSnapshotRecord | null = captureSessionSnapshot(
    [
      { id: 10, url: 'https://github.com', title: 'GitHub', pinned: true },
      { id: 11, url: 'https://developer.mozilla.org', title: 'MDN' },
      { id: 12, url: 'https://incognito.example', title: 'Incognito', incognito: true },
    ],
    newTabUrl,
    1000
  );
  let pendingPrompt: PendingRestorePrompt | null = null;
  let liveTabs = [{ id: 1, url: newTabUrl, title: 'Nexus Tab' }];

  const makePort = () => ({
    getRememberTabsSetting: async () => remember,
    getNewTabUrl: () => newTabUrl,
    queryAllTabs: async () => liveTabs,
    isSessionActive: async () => active,
    markSessionActive: async () => {
      active = true;
    },
    readSavedSnapshot: async () => savedSnapshot,
    writeSavedSnapshot: async (rec: SessionSnapshotRecord) => {
      savedSnapshot = rec;
    },
    readPendingPrompt: async () => pendingPrompt,
    writePendingPrompt: async (p: PendingRestorePrompt | null) => {
      pendingPrompt = p;
    },
    now: () => 2000,
  });

  const firstLaunch = await handleSessionMemoryStartupCheck(makePort());
  assert.equal(firstLaunch.status, 'prompt-created');
  assert.equal(firstLaunch.prompt.tabs.length, 2);
  assert.equal(pendingPrompt !== null, true);

  // Subsequent SW wake-up in the same browser session must NOT overwrite or re-run
  const secondWake = await handleSessionMemoryStartupCheck(makePort());
  assert.equal(secondWake.status, 'already-active');

  // If disabled, clears pending prompt
  active = false;
  remember = false;
  const disabledOutcome = await handleSessionMemoryStartupCheck(makePort());
  assert.equal(disabledOutcome.status, 'disabled');
  assert.equal(pendingPrompt, null);

  // If enabled but all saved tabs are already open, no prompt is created
  active = false;
  remember = true;
  liveTabs = [
    { id: 1, url: 'https://github.com', title: 'GitHub' },
    { id: 2, url: 'https://developer.mozilla.org', title: 'MDN' },
  ];
  const noMissingOutcome = await handleSessionMemoryStartupCheck(makePort());
  assert.equal(noMissingOutcome.status, 'no-missing-tabs');
  assert.equal(pendingPrompt, null);

  // 7. Edge-anchored position roundtrip across side-panel resize (1440 -> 920 -> 1440)
  const widgetW = 240;
  const widgetH = 120;
  const placedCases = [
    { x: 1120, y: 96, expectedAnchorX: 'right', expectedAnchorY: 'top' },
    { x: 40, y: 120, expectedAnchorX: 'left', expectedAnchorY: 'top' },
    { x: 1080, y: 720, expectedAnchorX: 'right', expectedAnchorY: 'bottom' },
    { x: 64, y: 700, expectedAnchorX: 'left', expectedAnchorY: 'bottom' },
  ] as const;

  for (const c of placedCases) {
    const stored = createAnchoredPosition(c.x, c.y, widgetW, widgetH, 1440, 900);
    assert.equal(stored.anchorX, c.expectedAnchorX);
    assert.equal(stored.anchorY, c.expectedAnchorY);
    assert.equal(stored.isManualPosition, true);

    // Narrow viewport (side panel open) stays clamped safely inside viewport
    const narrow = resolveStoredPosition(stored, widgetW, widgetH, 920, 900);
    assert.ok(narrow.x >= 16 && narrow.x + widgetW <= 920 - 16);

    // Full viewport (side panel closed) restores EXACT original pixel coordinate
    const restored = resolveStoredPosition(stored, widgetW, widgetH, 1440, 900);
    assert.equal(restored.x, c.x);
    assert.equal(restored.y, c.y);
  }

  // Legacy xPct/yPct backward compatibility
  const legacyResolved = resolveStoredPosition(
    { xPct: 50, yPct: 25, isManualPosition: true },
    200,
    100,
    1000,
    800
  );
  assert.equal(legacyResolved.x, 500);
  assert.equal(legacyResolved.y, 200);

  // 8. Storage sanitization preserves anchorX/anchorY/offsetX/offsetY and rememberOpenTabs
  const sanitizedState = sanitizeAppStateObject({
    workspaces: [{ id: 'home', name: 'Home', items: [] }],
    settings: {
      rememberOpenTabs: false,
    },
    widgets: {
      positions: {
        weather: {
          xPct: 77.778,
          yPct: 10.667,
          isManualPosition: true,
          anchorX: 'right',
          anchorY: 'top',
          offsetX: 80,
          offsetY: 96,
        },
      },
    },
  });
  assert.ok(sanitizedState);
  assert.equal(sanitizedState.settings.rememberOpenTabs, false);
  assert.equal(sanitizedState.widgets.positions?.weather?.anchorX, 'right');
  assert.equal(sanitizedState.widgets.positions?.weather?.anchorY, 'top');
  assert.equal(sanitizedState.widgets.positions?.weather?.offsetX, 80);
  assert.equal(sanitizedState.widgets.positions?.weather?.offsetY, 96);

  // Default rememberOpenTabs is true when omitted
  const defaultSanitized = sanitizeAppStateObject({
    workspaces: [{ id: 'home', name: 'Home', items: [] }],
  });
  assert.ok(defaultSanitized);
  assert.equal(defaultSanitized.settings.rememberOpenTabs, true);

  // 9. Regression guard: DesktopDraggable must never auto-overwrite saved positions on resize
  const draggableSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/layout/DesktopDraggable.tsx'),
    'utf-8'
  );
  assert.equal(
    draggableSrc.includes('lastAutoPersistKeyRef'),
    false,
    'DesktopDraggable must not auto-persist clamped resize coordinates'
  );
  assert.equal(
    draggableSrc.includes('persistTimerRef'),
    false,
    'DesktopDraggable must not debounce-overwrite saved manual positions on resize'
  );
  assert.ok(
    draggableSrc.includes('ResizeObserver'),
    'DesktopDraggable should observe documentElement resizing for browser side panels'
  );
  assert.ok(
    draggableSrc.includes('createAnchoredPosition'),
    'DesktopDraggable must save edge-anchored positions when user finishes dragging'
  );
});

test('Nexus Radio: API failover, URL safety, 96h cache, favorites persistence, MV3 offscreen TAB-mode lifecycle, and CSP/manifest guards', async () => {
  // 1. URL sanitization & HTTPS stream preference (`url_resolved` first)
  assert.equal(sanitizeRadioUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeRadioUrl('file:///etc/passwd'), '');
  assert.equal(
    sanitizeRadioUrl('https://stream.example.com/live.mp3'),
    'https://stream.example.com/live.mp3'
  );
  const candidates = getPreferredStreamCandidates({
    url: 'http://legacy.example.com/a.mp3',
    url_resolved: 'https://cdn.example.com/a.mp3',
  });
  assert.deepEqual(candidates, [
    'https://cdn.example.com/a.mp3',
    'http://legacy.example.com/a.mp3',
  ]);
  assert.equal(
    pickPreferredStreamUrl({
      url: 'https://secure.example.com/b.mp3',
      url_resolved: 'http://plain.example.com/b.mp3',
    }),
    'https://secure.example.com/b.mp3'
  );

  // 2. Server host sanitization & discovery + mirror failover
  assert.equal(sanitizeRadioServerHost('de1.api.radio-browser.info'), 'de1.api.radio-browser.info');
  assert.equal(sanitizeRadioServerHost('https://evil.example.com/api'), '');
  const mockDiscoveryFetch = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes('all.api.radio-browser.info/json/servers')) {
      return new Response(
        JSON.stringify([
          { name: 'fi1.api.radio-browser.info' },
          { name: 'evil.example.com' },
        ]),
        { status: 200 }
      );
    }
    throw new Error('unexpected');
  }) as typeof fetch;
  const discovered = await discoverRadioServers({
    fetchImpl: mockDiscoveryFetch,
    minIntervalMs: 0,
  });
  assert.equal(discovered[0], 'fi1.api.radio-browser.info');
  assert.equal(discovered.includes('evil.example.com'), false);

  // Failover switches from failing first mirror to healthy second mirror
  let attempts = 0;
  const mockFailoverFetch = (async (input: string | URL | Request) => {
    attempts += 1;
    const url = String(input);
    if (url.includes('de1.api.radio-browser.info')) {
      return new Response('down', { status: 503 });
    }
    return new Response(JSON.stringify([{ iso_3166_1: 'DE', name: 'Germany', stationcount: 50 }]), {
      status: 200,
    });
  }) as typeof fetch;
  const failoverRes = await fetchFromRadioMirrors('/json/countries', {
    fetchImpl: mockFailoverFetch,
    preferredServers: ['de1.api.radio-browser.info', 'fi1.api.radio-browser.info'],
    minIntervalMs: 0,
  });
  assert.equal(failoverRes.server, 'fi1.api.radio-browser.info');
  assert.ok(attempts >= 2);

  // Strict offline mode blocks network requests immediately
  await assert.rejects(
    () => fetchFromRadioMirrors('/json/countries', { strictOfflineMode: true }),
    /offline-mode/
  );

  // 3. Country & station sanitization, localization, filtering, sorting
  const countries = sanitizeRadioCountries([
    { iso_3166_1: 'DE', name: 'Germany', stationcount: 100 },
    { iso_3166_1: 'de', name: 'Germany Dup', stationcount: 25 },
    { iso_3166_1: 'JP', name: 'Japan', stationcount: 40 },
    { iso_3166_1: 'XX', name: 'Empty', stationcount: 0 },
  ]);
  assert.equal(countries.length, 2);
  assert.equal(countries[0].code, 'DE');
  assert.equal(countries[0].stationCount, 125);
  assert.ok(countries[0].flag.length > 0);
  assert.ok(getLocalizedCountryName('DE', 'Germany', 'ru').length > 0);

  const stations = sanitizeRadioStations([
    {
      stationuuid: 'uuid-1',
      name: 'Alpha Jazz',
      countrycode: 'DE',
      country: 'Germany',
      tags: 'jazz, chill',
      favicon: 'https://img.example.com/1.png',
      url: 'https://stream.example.com/1',
      url_resolved: 'https://stream.example.com/1',
      codec: 'mp3',
      bitrate: 128,
      lastcheckok: 1,
      votes: 50,
      clickcount: 20,
    },
    {
      stationuuid: 'uuid-1',
      name: 'Duplicate',
      url: 'https://dup.example.com/1',
    },
    {
      stationuuid: 'uuid-2',
      name: 'Beta Rock',
      countrycode: 'DE',
      country: 'Germany',
      tags: 'rock, classic',
      favicon: 'javascript:alert(1)',
      url: 'https://stream.example.com/2',
      url_resolved: 'https://stream.example.com/2',
      codec: 'aac',
      bitrate: 192,
      lastcheckok: 1,
      votes: 200,
      clickcount: 500,
    },
  ]);
  assert.equal(stations.length, 2);
  assert.equal(stations[1].favicon, '');
  assert.deepEqual(extractTopGenreTags(stations, 2).length, 2);
  assert.equal(
    filterAndSortStations(stations, { sortBy: 'popularity' })[0].stationuuid,
    'uuid-2'
  );
  assert.equal(
    filterAndSortStations(stations, { sortBy: 'name' })[0].stationuuid,
    'uuid-1'
  );
  assert.equal(
    filterAndSortStations(stations, { tag: 'jazz' }).length,
    1
  );

  // 4. 96-hour cache TTL math & stale-cache safety
  const now = 1_700_000_000_000;
  assert.equal(RADIO_DEFAULT_REFRESH_HOURS, 96);
  assert.equal(isCatalogStale(0, 96, now), true);
  assert.equal(isCatalogStale(now - 95 * 3600_000, 96, now), false);
  assert.equal(isCatalogStale(now - 96 * 3600_000, 96, now), true);
  const cleanCache = sanitizeRadioCatalogCache({
    updatedAt: now,
    servers: ['de1.api.radio-browser.info', 'bad.example.com'],
    countries: [{ iso_3166_1: 'US', name: 'USA', stationcount: 10 }],
    stationsByCountry: { US: { updatedAt: now, stations } },
  });
  assert.deepEqual(cleanCache.servers, ['de1.api.radio-browser.info']);
  assert.equal(cleanCache.stationsByCountry.US.stations.length, 2);

  // 5. Storage sanitization preserves radio settings & favorites
  const stateWithRadio = sanitizeAppStateObject({
    workspaces: [{ id: 'home', name: 'Home', items: [] }],
    radio: {
      enabled: true,
      defaultVolume: 0.45,
      autoRefresh: true,
      refreshIntervalHours: 96,
      rememberLastCountry: true,
      showFavorites: true,
      lastCountryCode: 'de',
      lastStationUuid: 'uuid-1',
      favorites: [
        {
          stationuuid: 'uuid-fav',
          name: 'Favorite FM',
          countrycode: 'FR',
          country: 'France',
          tags: 'ambient',
          favicon: 'https://img.example.com/fav.png',
          url: 'https://stream.example.com/fav',
          url_resolved: 'https://stream.example.com/fav',
          addedAt: now,
        },
        {
          stationuuid: 'uuid-bad',
          name: 'Bad URL',
          url: 'javascript:void(0)',
        },
      ],
    },
  });
  assert.ok(stateWithRadio?.radio);
  assert.equal(stateWithRadio.radio.defaultVolume, 0.45);
  assert.equal(stateWithRadio.radio.lastCountryCode, 'DE');
  assert.equal(stateWithRadio.radio.favorites.length, 1);
  assert.equal(stateWithRadio.radio.favorites[0].stationuuid, 'uuid-fav');

  // 6. MV3 TAB-mode radioController lifecycle
  const newTabUrl = 'chrome-extension://abcdefghijklmnop/index.html';
  assert.equal(
    countOpenNexusTabs(
      [
        { id: 1, url: newTabUrl },
        { id: 2, url: 'https://github.com' },
        { id: 3, url: `${newTabUrl}?tab=2` },
      ],
      newTabUrl
    ),
    2
  );
  // Cold open never auto-plays
  const cold = normalizeSnapshotForColdOpen({
    stationuuid: 'uuid-1',
    status: 'playing',
    volume: 0.5,
  });
  assert.equal(cold.status, 'paused');

  let docExists = false;
  let createCalls = 0;
  let closeCalls = 0;
  let stopMsgs = 0;
  let savedRadio: RadioPlaybackSnapshot | null = {
    ...createIdleRadioSnapshot(0.6),
    stationuuid: 'uuid-1',
    status: 'playing',
  };
  let mockTabs = [{ id: 1, url: newTabUrl }];

  const port: RadioOffscreenPort = {
    getNewTabUrl: () => newTabUrl,
    queryAllTabs: async () => mockTabs,
    hasOffscreenDocument: async () => docExists,
    createOffscreenDocument: async () => {
      createCalls += 1;
      docExists = true;
      return true;
    },
    closeOffscreenDocument: async () => {
      closeCalls += 1;
      docExists = false;
    },
    sendToOffscreen: async (msg) => {
      if (msg.type === 'NEXUS_OFFSCREEN_RADIO_STOP') stopMsgs += 1;
      return sanitizeRadioPlaybackSnapshot(savedRadio);
    },
    broadcastState: (s) => {
      savedRadio = s;
    },
    saveState: async (s) => {
      savedRadio = s;
    },
    loadState: async () => savedRadio,
  };

  assert.equal(await ensureSingleRadioOffscreenDocument(port), true);
  assert.equal(await ensureSingleRadioOffscreenDocument(port), true);
  assert.equal(createCalls, 1, 'Offscreen document must be created strictly once');

  // While 1 NexusTab tab remains open, radio stays alive
  const stillOpen = await enforceRadioTabModeLifecycle(port);
  assert.equal(stillOpen.closed, false);
  assert.equal(closeCalls, 0);

  // Closing last NexusTab tab stops playback and closes offscreen document
  mockTabs = [{ id: 2, url: 'https://example.com' }];
  const closed = await enforceRadioTabModeLifecycle(port);
  assert.equal(closed.closed, true);
  assert.equal(stopMsgs, 1);
  assert.equal(closeCalls, 1);
  assert.equal(docExists, false);
  assert.equal(savedRadio?.status, 'ready');

  // 7. Security & manifest regression guards (minimal permissions, no <all_urls>, strict CSP)
  const manifest = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'manifest.json'), 'utf-8')
  ) as {
    permissions: string[];
    host_permissions: string[];
    optional_host_permissions?: string[];
    content_security_policy: { extension_pages: string };
  };
  assert.ok(manifest.permissions.includes('offscreen'));
  assert.ok(
    manifest.host_permissions.includes('https://*.api.radio-browser.info/*')
  );
  assert.equal(manifest.host_permissions.includes('<all_urls>'), false);
  assert.equal(manifest.host_permissions.includes('*://*/*'), false);
  assert.equal(
    (manifest.optional_host_permissions ?? []).includes('<all_urls>'),
    false
  );
  assert.equal(
    (manifest.optional_host_permissions ?? []).includes('*://*/*'),
    false
  );
  assert.equal(
    RADIO_FALLBACK_SERVERS.includes('nl1.api.radio-browser.info'),
    false
  );
  assert.equal(
    manifest.content_security_policy.extension_pages,
    "script-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self';"
  );
});

test('Smart Radio Station Logo Engine: HTML discovery, quality scoring, LRU 100MB cache, TTL invalidation, and queue cancellation', async () => {
  // 1. HTTPS upgrade candidates
  assert.deepEqual(buildProtocolCandidates('http://radio.example.com/logo.png'), [
    'https://radio.example.com/logo.png',
    'http://radio.example.com/logo.png',
  ]);
  assert.deepEqual(buildProtocolCandidates('https://radio.example.com/logo.png'), [
    'https://radio.example.com/logo.png',
  ]);

  // 2. HTML metadata discovery extracts apple-touch-icon, icon, shortcut icon, og:image & rejects trackers
  const html = `
    <html>
      <head>
        <link rel="shortcut icon" href="/favicon.ico" />
        <link rel="icon" type="image/png" sizes="32x32" href="/img/icon-32.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
        <link rel="icon" type="image/svg+xml" href="/assets/brand.svg" />
        <meta property="og:image" content="https://cdn.myradio.de/myradio-logo.png" />
        <meta property="og:image" content="https://ads.example.com/pixel-1x1.gif" />
        <link rel="icon" href="javascript:alert(1)" />
      </head>
    </html>
  `;
  const found = extractLogoCandidatesFromHtml(
    html,
    'https://myradio.de/live',
    'MyRadio FM'
  );
  assert.ok(found.length >= 4);
  assert.equal(found[0].url, 'https://myradio.de/apple-touch-icon.png');
  assert.equal(found[0].source, 'homepage-html');
  assert.ok(found.some((c) => c.url === 'https://myradio.de/assets/brand.svg'));
  assert.ok(found.some((c) => c.url === 'https://cdn.myradio.de/myradio-logo.png' && c.source === 'homepage-og'));
  assert.ok(!found.some((c) => c.url.includes('pixel-1x1')));
  assert.ok(!found.some((c) => c.url.startsWith('javascript:')));

  // 3. Well-known homepage fallbacks
  const wk = buildHomepageWellKnownCandidates('https://swr3.de/programm/live');
  assert.equal(wk[0].url, 'https://swr3.de/apple-touch-icon.png');
  assert.equal(wk[1].url, 'https://swr3.de/apple-touch-icon-precomposed.png');
  assert.equal(wk[2].url, 'https://swr3.de/favicon.ico');

  // 4. Quality scoring: tiny favicons flagged low-res, crisp squares beat wide logos, banners & trackers rejected
  assert.equal(evaluateLogoQuality(0, 0, 'radio-browser').valid, false);
  assert.equal(evaluateLogoQuality(1, 1, 'radio-browser').valid, false);
  assert.equal(evaluateLogoQuality(16, 16, 'radio-browser').status, 'low-res');
  assert.equal(evaluateLogoQuality(32, 32, 'radio-browser').status, 'low-res');
  const sq = evaluateLogoQuality(180, 180, 'homepage-html');
  const horiz = evaluateLogoQuality(300, 120, 'radio-browser');
  const banner = evaluateLogoQuality(1200, 120, 'homepage-og');
  assert.equal(sq.status, 'ok');
  assert.equal(horiz.status, 'ok');
  assert.ok(sq.score > horiz.score);
  assert.equal(banner.valid, false);

  // 5. LRU cache eviction & expiration sweep (100 MB budget)
  const now = Date.now();
  const evict = selectLruEvictionIds(
    [
      { stationuuid: 'expired', byteSize: 500, lastAccessedAt: now, expiresAt: now - 10 },
      { stationuuid: 'oldest', byteSize: 40_000_000, lastAccessedAt: now - 5000, expiresAt: now + 99999 },
      { stationuuid: 'mid', byteSize: 40_000_000, lastAccessedAt: now - 2000, expiresAt: now + 99999 },
      { stationuuid: 'newest', byteSize: 40_000_000, lastAccessedAt: now, expiresAt: now + 99999 },
    ],
    RADIO_LOGO_CACHE_MAX_BYTES,
    now
  );
  assert.deepEqual(evict, ['expired', 'oldest']);

  // 6. Freshness invalidates when Radio Browser changes original favicon URL
  const sampleRecord = {
    stationuuid: 'st-1',
    originalFaviconUrl: 'https://old.example/logo.png',
    usedUrl: 'https://old.example/logo.png',
    blob: null,
    mimeType: 'image/png',
    width: 128,
    height: 128,
    byteSize: 1024,
    qualityScore: 85,
    source: 'radio-browser' as const,
    status: 'ok' as const,
    fetchedAt: now,
    lastAccessedAt: now,
    expiresAt: now + 60_000,
  };
  assert.equal(isLogoCacheRecordFresh(sampleRecord, 'https://old.example/logo.png', now), true);
  assert.equal(isLogoCacheRecordFresh(sampleRecord, 'https://new.example/logo.png', now), false);
  assert.equal(isLogoCacheRecordFresh(sampleRecord, 'https://old.example/logo.png', now + 120_000), false);

  // 7. Strict offline mode returns clean fallback without fetching; cancelLowPriorityLogoRequests preserves playing/selected
  resetLogoEngineMemoryForTests();
  const offlineRes = await resolveStationLogo(
    { stationuuid: 'offline-1', favicon: 'https://example.com/a.png' },
    { strictOfflineMode: true }
  );
  assert.equal(offlineRes.source, 'none');
  assert.equal(offlineRes.status, 'failed');
  cancelLowPriorityLogoRequests(['playing-id']);
  resetLogoEngineMemoryForTests();
});

test('Nexus Radio 10A availability filtering: hidebroken, lastcheckok, quick probe safety, playback error guard, and 96h reconciliation', async () => {
  // 1. sanitizeRadioStations preserves 1, 0, and unconfirmed (-1) + lastchecktime
  const raw = [
    {
      stationuuid: 'st-ok',
      name: 'Working FM',
      url_resolved: 'https://stream.example.com/ok.mp3',
      lastcheckok: 1,
      lastchecktime_iso8601: '2026-12-26T08:00:00Z',
      votes: 10,
      clickcount: 20,
    },
    {
      stationuuid: 'st-broken',
      name: 'Broken FM',
      url_resolved: 'https://stream.example.com/broken.mp3',
      lastcheckok: 0,
      votes: 999,
      clickcount: 999,
    },
    {
      stationuuid: 'st-unknown',
      name: 'Unchecked FM',
      url_resolved: 'https://stream.example.com/unknown.mp3',
      votes: 50,
      clickcount: 50,
    },
  ];
  const sanitized = sanitizeRadioStations(raw);
  assert.equal(sanitized.find((s) => s.stationuuid === 'st-ok')?.lastcheckok, 1);
  assert.equal(sanitized.find((s) => s.stationuuid === 'st-broken')?.lastcheckok, 0);
  assert.equal(sanitized.find((s) => s.stationuuid === 'st-unknown')?.lastcheckok, -1);
  assert.ok(parseLastCheckTimestamp(sanitized[0].lastchecktime) > 0);

  // 2. filterAvailableStations drops lastcheckok=0 and excluded IDs without altering favorites
  const available = filterAvailableStations(sanitized, new Set(['st-unknown']));
  assert.deepEqual(
    available.map((s) => s.stationuuid),
    ['st-ok']
  );

  // 3. Popularity sort prefers confirmed lastcheckok=1 over unconfirmed (-1)
  const sorted = filterAndSortStations(
    sanitized.filter((s) => s.lastcheckok !== 0),
    { sortBy: 'popularity' }
  );
  assert.equal(sorted[0].stationuuid, 'st-ok');

  // 4. Probe classification never falsely condemns CORS, 403, 405, 429, or timeouts
  assert.equal(classifyProbeResponseStatus(200), 'ok');
  assert.equal(classifyProbeResponseStatus(206), 'ok');
  assert.equal(classifyProbeResponseStatus(302), 'ok');
  assert.equal(classifyProbeResponseStatus(404), 'dead');
  assert.equal(classifyProbeResponseStatus(410), 'dead');
  assert.equal(classifyProbeResponseStatus(403), 'unknown');
  assert.equal(classifyProbeResponseStatus(405), 'unknown');
  assert.equal(classifyProbeResponseStatus(429), 'unknown');
  assert.equal(classifyProbeResponseStatus(503), 'unknown');

  // 5. probeStationStreamQuick uses GET + Range (not HEAD-only) and cancels body immediately
  let cancelledBody = false;
  let capturedMethod = '';
  let capturedRange = '';
  const mockDead = await probeStationStreamQuick(
    { url_resolved: 'https://dead.example.com/stream', url: '' },
    {
      fetchImpl: (async (_url: string, init?: RequestInit) => {
        capturedMethod = init?.method || '';
        capturedRange = (init?.headers as Record<string, string>)?.Range || '';
        return {
          status: 404,
          body: { cancel: async () => { cancelledBody = true; } },
        } as unknown as Response;
      }) as typeof fetch,
    }
  );
  assert.equal(mockDead, 'dead');
  assert.equal(capturedMethod, 'GET');
  assert.equal(capturedRange, 'bytes=0-1');
  assert.equal(cancelledBody, true);

  // CORS TypeError -> unknown (NOT dead)
  const mockCors = await probeStationStreamQuick(
    { url_resolved: 'https://cors.example.com/stream', url: '' },
    {
      fetchImpl: (async () => {
        throw new TypeError('Failed to fetch');
      }) as typeof fetch,
    }
  );
  assert.equal(mockCors, 'unknown');

  // probeUnconfirmedStations skips lastcheckok=1
  let probeCalls = 0;
  const deadIds = await probeUnconfirmedStations(sanitized, {
    fetchImpl: (async (url: string) => {
      probeCalls += 1;
      return {
        status: url.includes('unknown') ? 410 : 200,
        body: { cancel: async () => {} },
      } as unknown as Response;
    }) as typeof fetch,
  });
  assert.equal(probeCalls, 1);
  assert.deepEqual(deadIds, ['st-unknown']);

  // 6. Playback error classifier only excludes confirmed network errors
  assert.equal(isConfirmedNetworkPlaybackError('error', 'connection-failed'), true);
  assert.equal(isConfirmedNetworkPlaybackError('error', 'autoplay'), false);
  assert.equal(isConfirmedNetworkPlaybackError('error', 'mixed-content'), false);
  assert.equal(isConfirmedNetworkPlaybackError('unavailable', 'unavailable'), false);
  assert.equal(isConfirmedNetworkPlaybackError('paused', null), false);
  assert.equal(isConfirmedNetworkPlaybackError('playing', null), false);

  // 7. 96h refresh reconciliation restores recovered stations & keeps other countries' exclusions
  const initialStore = sanitizeRadioExclusionStore({
    cycleStartedAt: 1000,
    excluded: {
      'st-recovered': {
        stationuuid: 'st-recovered',
        countryCode: 'DE',
        reason: 'playback-network-error',
        excludedAt: 1000,
      },
      'st-still-dead': {
        stationuuid: 'st-still-dead',
        countryCode: 'DE',
        reason: 'api-broken',
        excludedAt: 1000,
      },
      'st-fr-dead': {
        stationuuid: 'st-fr-dead',
        countryCode: 'FR',
        reason: 'probe-dead',
        excludedAt: 1000,
      },
    },
  });
  const reconciled = reconcileExcludedStationsOnRefresh(
    initialStore,
    [
      {
        stationuuid: 'st-recovered',
        name: 'Back Online FM',
        countrycode: 'DE',
        country: 'Germany',
        state: '',
        language: '',
        tags: '',
        favicon: '',
        url: 'https://a.example/s',
        url_resolved: 'https://a.example/s',
        homepage: '',
        codec: 'MP3',
        bitrate: 128,
        lastcheckok: 1,
        votes: 10,
        clickcount: 10,
      },
      {
        stationuuid: 'st-still-dead',
        name: 'Still Dead FM',
        countrycode: 'DE',
        country: 'Germany',
        state: '',
        language: '',
        tags: '',
        favicon: '',
        url: 'https://b.example/s',
        url_resolved: 'https://b.example/s',
        homepage: '',
        codec: 'MP3',
        bitrate: 128,
        lastcheckok: 0,
        votes: 1,
        clickcount: 1,
      },
    ],
    'DE',
    999999
  );
  assert.equal(reconciled.excluded['st-recovered'], undefined);
  assert.ok(reconciled.excluded['st-still-dead']);
  assert.ok(reconciled.excluded['st-fr-dead']);
  assert.deepEqual(Object.keys(createEmptyRadioExclusionStore().excluded), []);
});

test('security hardening blocks private/loopback radio URLs, untrusted OTA download hosts, prototype keys, oversized imports, and unverified senders', () => {
  // 1. Public host guard blocks localhost, loopback, RFC1918, link-local, CGNAT, IPv6 ULA/mapped, intranet names
  assert.equal(isPublicHttpHostname('stream.example.com'), true);
  assert.equal(isPublicHttpHostname('de1.api.radio-browser.info'), true);
  assert.equal(isPublicHttpHostname('localhost'), false);
  assert.equal(isPublicHttpHostname('sub.localhost'), false);
  assert.equal(isPublicHttpHostname('printer.local'), false);
  assert.equal(isPublicHttpHostname('router'), false);
  assert.equal(isPublicHttpHostname('127.0.0.1'), false);
  assert.equal(isPublicHttpHostname('10.0.0.5'), false);
  assert.equal(isPublicHttpHostname('172.16.4.1'), false);
  assert.equal(isPublicHttpHostname('192.168.1.1'), false);
  assert.equal(isPublicHttpHostname('169.254.169.254'), false);
  assert.equal(isPublicHttpHostname('100.64.0.1'), false);
  assert.equal(isPublicHttpHostname('0.0.0.0'), false);
  assert.equal(isPublicHttpHostname('[::1]'), false);
  assert.equal(isPublicHttpHostname('[fe80::1]'), false);
  assert.equal(isPublicHttpHostname('[fd12::1]'), false);
  assert.equal(isPublicHttpHostname('[::ffff:127.0.0.1]'), false);
  assert.equal(isPublicHttpHostname('[::ffff:7f00:1]'), false);

  // 2. Radio stream, logo, and playback snapshot sanitizers reject private/loopback/credentialed URLs
  assert.equal(sanitizeRadioUrl('http://127.0.0.1:8080/live.mp3'), '');
  assert.equal(sanitizeRadioUrl('http://169.254.169.254/latest/meta-data/'), '');
  assert.equal(sanitizeRadioUrl('http://user:pass@stream.example.com/live.mp3'), '');
  assert.equal(sanitizeRadioUrl('https://stream.example.com/live.mp3'), 'https://stream.example.com/live.mp3');
  assert.equal(sanitizeLogoUrl('http://192.168.1.1/logo.png'), '');
  assert.equal(sanitizeLogoUrl('http://localhost:3000/logo.png'), '');
  assert.equal(sanitizeLogoUrl('https://cdn.example.com/logo.png'), 'https://cdn.example.com/logo.png');
  const cleanSnap = sanitizeRadioPlaybackSnapshot({
    stationuuid: 'evil-1',
    streamUrl: 'http://127.0.0.1:1080/probe',
    fallbackUrl: 'http://169.254.169.254/latest/meta-data/',
    favicon: 'http://10.0.0.1/f.png',
  });
  assert.equal(cleanSnap.streamUrl, '');
  assert.equal(cleanSnap.fallbackUrl, '');
  assert.equal(cleanSnap.favicon, '');

  // 3. GitHub OTA updater allows only trusted GitHub hosts and sanitizes repo strings
  assert.equal(
    sanitizeTrustedGitHubHttpsUrl('https://github.com/askoreebipiatnica-cyber/NexusTab/releases/tag/v1.5.0'),
    'https://github.com/askoreebipiatnica-cyber/NexusTab/releases/tag/v1.5.0'
  );
  assert.equal(
    sanitizeTrustedGitHubHttpsUrl('https://objects.githubusercontent.com/github-production-release-asset/foo.zip'),
    'https://objects.githubusercontent.com/github-production-release-asset/foo.zip'
  );
  assert.equal(sanitizeTrustedGitHubHttpsUrl('https://evil.example.com/nexus-tab-v9.9.9.zip'), null);
  assert.equal(sanitizeTrustedGitHubHttpsUrl('https://user:pass@github.com/a/b'), null);
  const spoofedRelease = extractReleaseFromGitHubPayload({
    tag_name: 'v9.9.9',
    html_url: 'https://phishing.example.com/release',
    assets: [
      {
        name: 'nexus-tab-v9.9.9.zip',
        browser_download_url: 'https://phishing.example.com/malware.zip',
      },
    ],
  });
  assert.ok(spoofedRelease);
  assert.equal(spoofedRelease.hasZipAsset, false);
  assert.equal(
    spoofedRelease.htmlUrl,
    `https://github.com/${GITHUB_REPO}/releases`
  );
  assert.equal(
    spoofedRelease.downloadUrl,
    `https://github.com/${GITHUB_REPO}/releases`
  );
  assert.equal(
    getLatestReleaseApiUrl('owner/repo?evil=1/../../x'),
    `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`
  );

  // 4. Exclusion store ignores prototype pollution keys
  const rawExcl = JSON.parse(
    '{"cycleStartedAt":1,"excluded":{"__proto__":{"stationuuid":"__proto__"},"constructor":{"stationuuid":"constructor"},"ok-1":{"stationuuid":"ok-1","countryCode":"DE","reason":"api-broken","excludedAt":10}}}'
  );
  const sanitizedExcl = sanitizeRadioExclusionStore(rawExcl);
  assert.equal(Object.prototype.hasOwnProperty.call(sanitizedExcl.excluded, '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(sanitizedExcl.excluded, 'constructor'), false);
  assert.ok(sanitizedExcl.excluded['ok-1']);

  // 5. Oversized import files (>10 MB) are safely rejected
  assert.equal(parseImportFileContent('a'.repeat(10 * 1024 * 1024 + 1), 'huge.json'), null);

  // 6. Extension messaging sender guards and workflow injection hardening verified statically
  const bgSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/background/index.ts'), 'utf-8');
  assert.ok(bgSrc.includes('isExtensionPageSender()'));
  assert.ok(bgSrc.includes('isOffscreenSender()'));
  const switcherSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/content/tabSwitcher.ts'), 'utf-8');
  assert.ok(switcherSrc.includes('senderId !== runtimeId'));
  const offscreenSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/offscreen/radioAudio.ts'), 'utf-8');
  assert.ok(offscreenSrc.includes('senderObj.tab !== undefined'));
  const workflowSrc = fs.readFileSync(path.resolve(process.cwd(), '.github/workflows/release.yml'), 'utf-8');
  assert.equal(workflowSrc.includes('TAG="${{ github.ref_name }}"'), false);
  assert.equal(workflowSrc.includes('TAG="${{ inputs.tag }}"'), false);
  assert.ok(workflowSrc.includes('npm ci'));
});

import {
  checkMp4Head,
  detectMediaPlatform,
  extByContentType,
  extractAudioUrls,
  extractFromHtml,
  extractHtmlTitle,
  extractInlineVideoUrls,
  extractLsdToken,
  extractTikTok,
  extractVideoVersions,
  extractYouTube,
  hasAudioHead,
  hasEbmlHead,
  humanBytes,
  instagramEmbedUrl,
  instagramShortcode,
  isPlaylistUrl,
  isSafePublicMediaUrl,
  normalizeVideoInputUrl,
  pushDownloadHistory,
  safeFilename,
  sanitizeDownloadSubfolder,
  shortcodeToPk,
  VideoDownloadHistoryEntry,
} from '../utils/videoLoaderParser';
import {
  VideoLoaderController,
  VL_HISTORY_STORAGE_KEY,
} from '../background/videoLoaderController';

test('VideoLoader parser, controller, storage sanitization, i18n, and manifest boundaries work safely', async () => {
  // 1. URL normalization & public-host security guards
  assert.equal(normalizeVideoInputUrl('https://www.tiktok.com/@u/video/123'), 'https://www.tiktok.com/@u/video/123');
  assert.equal(normalizeVideoInputUrl('suno.com/song/abc'), 'https://suno.com/song/abc');
  assert.equal(normalizeVideoInputUrl('javascript:alert(1)'), null);
  assert.equal(normalizeVideoInputUrl('data:text/html,hi'), null);
  assert.equal(normalizeVideoInputUrl('file:///etc/passwd'), null);
  assert.equal(normalizeVideoInputUrl('http://localhost:8765/file/a.mp4'), null);
  assert.equal(normalizeVideoInputUrl('http://127.0.0.1:8765/file/a.mp4'), null);
  assert.equal(normalizeVideoInputUrl('http://169.254.169.254/latest/meta-data/'), null);
  assert.equal(normalizeVideoInputUrl('http://user:pass@example.com/v.mp4'), null);
  assert.equal(isSafePublicMediaUrl('https://cdn.example.com/v.mp4'), true);
  assert.equal(isSafePublicMediaUrl('http://10.0.0.2/v.mp4'), false);
  assert.equal(isSafePublicMediaUrl('http://192.168.1.5/v.mp4'), false);

  // 2. Platform detection & playlist guards
  assert.equal(detectMediaPlatform('https://www.tiktok.com/@a/video/1'), 'tiktok');
  assert.equal(detectMediaPlatform('https://www.instagram.com/reel/Cx123/'), 'instagram');
  assert.equal(detectMediaPlatform('https://youtu.be/dQw4w9WgXcQ'), 'youtube');
  assert.equal(detectMediaPlatform('https://suno.com/song/12345'), 'suno');
  assert.equal(detectMediaPlatform('https://cdn.suno.ai/track.mp3'), 'suno');
  assert.equal(detectMediaPlatform('https://vimeo.com/12345'), 'vimeo');
  assert.equal(detectMediaPlatform('https://x.com/user/status/1'), 'x');
  assert.equal(detectMediaPlatform('https://vk.com/video-1_2'), 'vk');
  assert.equal(isPlaylistUrl('https://cdn.example.com/live/master.m3u8'), 'hls');
  assert.equal(isPlaylistUrl('https://cdn.example.com/stream.mpd'), 'dash');
  assert.equal(isPlaylistUrl('https://cdn.example.com/video.mp4', 'video/mp4'), null);

  // 3. HTML/JSON extractors (OpenGraph, Suno audio, TikTok, YouTube, Instagram)
  const ogHtml = `
    <meta content="Cool Track" property="og:title" />
    <meta property="og:audio" content="https://cdn1.suno.ai/song.mp3?a=1&amp;b=2" />
    <meta property="og:video" content="http://127.0.0.1/evil.mp4" />
  `;
  assert.equal(extractHtmlTitle(ogHtml), 'Cool Track');
  assert.deepEqual(extractFromHtml(ogHtml, 'https://suno.com/song/1'), [
    'https://cdn1.suno.ai/song.mp3?a=1&b=2',
  ]);
  assert.deepEqual(
    extractAudioUrls('{"audio_url":"https:\\/\\/cdn1.suno.ai\\/x.wav","audioUrl":"http://10.0.0.1/a.mp3"}', 'https://suno.com'),
    ['https://cdn1.suno.ai/x.wav']
  );
  assert.deepEqual(
    extractInlineVideoUrls('{"video_url":"https:\\/\\/scontent.cdninstagram.com\\/v.mp4"}', 'https://www.instagram.com'),
    ['https://scontent.cdninstagram.com/v.mp4']
  );
  assert.deepEqual(
    extractTikTok('{"playAddr":"https:\\/\\/v16.tiktokcdn.com\\/clip.mp4","downloadAddr":"http://127.0.0.1/x.mp4"}'),
    ['https://v16.tiktokcdn.com/clip.mp4']
  );
  const ytHtml = 'var ytInitialPlayerResponse = {"streamingData":{"formats":[{"url":"https://rr1.googlevideo.com/v.mp4","mimeType":"video/mp4; codecs=avc1"},{"url":"http://127.0.0.1/x.mp4","mimeType":"video/mp4"}]}};';
  assert.deepEqual(extractYouTube(ytHtml), ['https://rr1.googlevideo.com/v.mp4']);
  assert.equal(instagramShortcode('https://www.instagram.com/reel/Cxyz_123/'), 'Cxyz_123');
  assert.equal(instagramEmbedUrl('https://www.instagram.com/reel/Cxyz_123/'), 'https://www.instagram.com/p/Cxyz_123/embed/captioned/');
  assert.ok(shortcodeToPk('Cxyz_123') && /^\d+$/.test(shortcodeToPk('Cxyz_123')!));
  assert.equal(extractLsdToken('["LSD",[],{"token":"abc123"}]'), 'abc123');
  assert.deepEqual(
    extractVideoVersions({
      __proto__: { evil: true },
      data: {
        video_versions: [
          { url: 'https://scontent.cdninstagram.com/a.mp4' },
          { url: 'http://169.254.169.254/b.mp4' },
        ],
      },
    }),
    ['https://scontent.cdninstagram.com/a.mp4']
  );

  // 4. Filename, subfolder traversal, magic bytes, formatting & history cap
  assert.equal(safeFilename('CON.mp4'), '_CON.mp4');
  assert.equal(safeFilename('../../evil:name?.mp4'), 'evil_name.mp4');
  assert.equal(safeFilename('evil:name*clip.mp4'), 'evil_name_clip.mp4');
  assert.equal(safeFilename('my clip', '.mp3'), 'my clip.mp3');
  assert.equal(sanitizeDownloadSubfolder('..\\C:\\NexusTab/./TikTok/'), 'NexusTab/TikTok');
  assert.equal(sanitizeDownloadSubfolder('CON/NUL'), '_CON/_NUL');
  assert.equal(extByContentType('audio/wav'), '.wav');
  assert.equal(extByContentType('video/webm'), '.webm');
  assert.equal(humanBytes(0), '');
  assert.equal(humanBytes(512 * 1024), '512 KB');
  assert.equal(humanBytes(2.5 * 1024 * 1024), '2.5 MB');
  assert.equal(checkMp4Head([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x64, 0x61, 0x74]), true);
  assert.equal(hasAudioHead([0x49, 0x44, 0x33, 0x04]), true); // ID3
  assert.equal(hasEbmlHead([0x1a, 0x45, 0xdf, 0xa3]), true); // WebM
  const h = Array.from({ length: 10 }, (_, i): VideoDownloadHistoryEntry => ({
    downloadId: i + 1,
    filename: `f${i}.mp4`,
    url: 'https://example.com',
    platform: 'generic',
    bytes: 100,
    state: 'done',
    at: i,
  })).reduce<VideoDownloadHistoryEntry[]>((acc, entry) => pushDownloadHistory(acc, entry, 7), []);
  assert.equal(h.length, 7);
  assert.equal(h[0].downloadId, 10);

  // 5. Controller flow: rejects bad URL, playlist, redirect to loopback, and handles valid download lifecycle
  const store: Record<string, unknown> = {};
  const startedDownloads: Array<{ url: string; filename?: string }> = [];
  const listeners: Array<(d: { id: number; state?: { current?: string }; paused?: { current?: boolean } }) => void> = [];
  const ctrl = new VideoLoaderController({
    storageLocal: {
      get: (keys, cb) => {
        const out: Record<string, unknown> = {};
        for (const k of keys) if (k in store) out[k] = store[k];
        cb?.(out);
      },
      set: (items, cb) => {
        Object.assign(store, items);
        cb?.();
      },
    },
    downloads: {
      download: (opts, cb) => {
        startedDownloads.push({ url: opts.url, filename: opts.filename });
        cb?.(42);
      },
      search: (_q, cb) => {
        cb?.([{ id: 42, state: 'in_progress', bytesReceived: 500, totalBytes: 1000, filename: 'NexusTab/clip.mp4' }]);
      },
      pause: async () => undefined,
      resume: async () => undefined,
      cancel: async () => undefined,
      erase: async () => [],
      show: () => undefined,
      removeFile: async () => undefined,
      onChanged: {
        addListener: (l) => {
          listeners.push(l);
        },
      },
    },
    fetchImpl: (async (input: string | URL | Request) => {
      const u = String(input);
      if (u.startsWith('http://127.0.0.1:8765')) {
        throw new Error('helper-offline');
      }
      if (u.includes('redirect-to-local.example')) {
        return {
          ok: true,
          url: 'http://127.0.0.1:8765/secret',
          headers: new Headers({ 'content-type': 'text/html' }),
          text: async () => 'secret',
        } as unknown as Response;
      }
      if (u.includes('suno.com/song/demo')) {
        return {
          ok: true,
          url: u,
          headers: new Headers({ 'content-type': 'text/html' }),
          text: async () => '<meta property="og:title" content="Neon Suno" /><meta property="og:audio" content="https://cdn1.suno.ai/neon.mp3" />',
        } as unknown as Response;
      }
      return {
        ok: true,
        url: u,
        headers: new Headers({ 'content-type': 'audio/mpeg' }),
        text: async () => '',
      } as unknown as Response;
    }) as typeof fetch,
  });

  const badRes = await ctrl.resolveAndDownload({ url: 'javascript:alert(1)' });
  assert.equal(badRes.phase, 'error');
  assert.equal(badRes.errorCode, 'BAD_URL');

  const plRes = await ctrl.resolveAndDownload({ url: 'https://cdn.example.com/a.m3u8' });
  assert.equal(plRes.errorCode, 'PLAYLIST');

  const ssrfRes = await ctrl.resolveAndDownload({ url: 'https://redirect-to-local.example/watch' });
  assert.equal(ssrfRes.errorCode, 'BAD_URL');
  assert.equal(startedDownloads.length, 0);

  const okRes = await ctrl.resolveAndDownload({
    url: 'https://suno.com/song/demo',
    folder: '../NexusTab/Music',
    saveAs: false,
  });
  assert.equal(okRes.phase, 'downloading');
  assert.equal(okRes.downloadId, 42);
  assert.equal(startedDownloads[0].url, 'https://cdn1.suno.ai/neon.mp3');
  assert.equal(startedDownloads[0].filename, 'NexusTab/Music/Neon Suno.mp3');
  assert.ok(Array.isArray(store[VL_HISTORY_STORAGE_KEY]));

  const paused = await ctrl.pause();
  assert.equal(paused.phase, 'paused');
  const resumed = await ctrl.resume();
  assert.equal(resumed.phase, 'downloading');
  for (const fn of listeners) fn({ id: 42, state: { current: 'complete' } });
  const done = await ctrl.getStatus();
  assert.equal(done.progress, 50); // search mock returns 500/1000 in_progress
  const cancelled = await ctrl.cancel();
  assert.equal(cancelled.phase, 'idle');

  // 6. Storage sanitizer clamps videoLoader config cleanly
  const sanitizedState = parseAndSanitizeAppState(
    JSON.stringify({
      version: 3,
      workspaces: [{ id: 'ws-1', name: 'Main', icon: 'compass', items: [] }],
      videoLoader: {
        enabled: true,
        theme: 'light',
        pinned: false,
        position: { x: 120, y: 240 },
        downloadFolder: '../../CON/Clips',
        saveAs: true,
      },
    })
  );
  assert.deepEqual(sanitizedState?.videoLoader, {
    enabled: true,
    theme: 'light',
    pinned: false,
    position: { x: 120, y: 240 },
    downloadFolder: '_CON/Clips',
    saveAs: true,
  });

  // 7. All 7 i18n dictionaries include updated videoLoader strings
  assert.equal(getDictionary('ru').videoLoader.urlPlaceholder, 'Вставьте ссылку');
  assert.equal(getDictionary('en').videoLoader.urlPlaceholder, 'add url video');
  assert.equal(getDictionary('ru').videoLoader.folderLabel, 'Папка для скачивания');
  assert.equal(getDictionary('ru').videoLoader.pickFolderAria, 'Выбор папки для скачивания');
  for (const lang of ['ru', 'en', 'zh', 'de', 'es', 'fr', 'ja'] as const) {
    const dict = getDictionary(lang);
    assert.ok(dict.videoLoader.title.length > 0);
    assert.ok(dict.videoLoader.urlLabel.length > 0);
    assert.ok(dict.videoLoader.urlPlaceholder.length > 0 && dict.videoLoader.urlPlaceholder.length <= 20);
    assert.ok(dict.videoLoader.settingsTitle.length > 0);
    assert.ok(dict.videoLoader.folderLabel.length > 0);
    assert.ok(dict.videoLoader.pickFolderAria.length > 0);
  }
  const vlWidgetSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/videoLoader/VideoLoaderWidget.tsx'),
    'utf-8'
  );
  assert.ok(vlWidgetSrc.includes('resolveAccentTokens('));
  assert.ok(vlWidgetSrc.includes('videoloader-pick-folder'));
  assert.equal(vlWidgetSrc.includes('videoloader-theme-dark'), false);
  assert.equal(vlWidgetSrc.includes('videoloader-saveas-toggle'), false);
  assert.equal(vlWidgetSrc.includes('videoloader-pin-toggle'), false);
  assert.equal(vlWidgetSrc.includes('helperOptional'), false);

  // 8. manifest.json applies strict Least Privilege: downloads + video hosts + localhost:8765 are optional
  const manifest = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'manifest.json'), 'utf-8')
  ) as {
    permissions: string[];
    optional_permissions?: string[];
    host_permissions: string[];
    optional_host_permissions?: string[];
    content_security_policy: { extension_pages: string };
  };
  assert.equal(manifest.permissions.includes('downloads'), false);
  assert.ok((manifest.optional_permissions ?? []).includes('downloads'));
  const optHosts = manifest.optional_host_permissions ?? [];
  assert.ok(optHosts.includes('https://www.tiktok.com/*'));
  assert.ok(optHosts.includes('https://www.instagram.com/*'));
  assert.ok(optHosts.includes('https://www.youtube.com/*'));
  assert.ok(optHosts.includes('https://suno.com/*'));
  assert.ok(optHosts.includes('http://127.0.0.1:8765/*'));
  assert.equal(manifest.host_permissions.includes('http://127.0.0.1/*'), false);
  assert.equal(manifest.host_permissions.includes('<all_urls>'), false);
  assert.equal(manifest.host_permissions.includes('*://*/*'), false);
  assert.equal(optHosts.includes('<all_urls>'), false);
  assert.equal(optHosts.includes('*://*/*'), false);
  assert.equal(
    manifest.content_security_policy.extension_pages,
    "script-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self';"
  );
});

import {
  isAuthorizedExtensionPageSender,
  isAuthorizedOffscreenSender,
} from '../background/senderAuth';
import {
  extractParentDirectory,
  extractPickedFolderName,
  formatUniqueFilename,
  isIndependentFolderMode,
  isUserCancelledDownloadError,
  openDownloadFolderSettings,
  pickDownloadDirectory,
  resolveEffectiveDownloadFolder,
  resolveVideoDownloadDestination,
  writeMediaStreamToDirectory,
} from '../utils/folderPicker';
import {
  computeContinuousTarget,
  computeSmoothArcMetrics,
  shouldAcceptVideoStatusUpdate,
  stepAnimatedProgress,
  stepSpringProgress,
} from '../utils/progressAnimator';

test('MV3 New Tab sender authorization allows extension tabs while blocking external origins and folderPicker uses zero folder-read permissions', () => {
  const runtimeId = 'abc123ext';
  const extRoot = 'chrome-extension://abc123ext/';
  const offscreenUrl = 'chrome-extension://abc123ext/offscreen.html';

  // New Tab override page carries sender.tab in Chromium MV3 — MUST be allowed
  assert.equal(
    isAuthorizedExtensionPageSender(
      {
        id: runtimeId,
        tab: { id: 42, url: 'chrome-extension://abc123ext/index.html' },
        url: 'chrome-extension://abc123ext/index.html',
      },
      runtimeId,
      extRoot
    ),
    true
  );

  // Extension popup (no sender.tab) — allowed
  assert.equal(
    isAuthorizedExtensionPageSender(
      { id: runtimeId, url: 'chrome-extension://abc123ext/popup.html' },
      runtimeId,
      extRoot
    ),
    true
  );

  // Tab sender with only tab.url (no top-level sender.url) — allowed if origin matches
  assert.equal(
    isAuthorizedExtensionPageSender(
      { id: runtimeId, tab: { id: 9, url: 'chrome-extension://abc123ext/index.html' } },
      runtimeId,
      extRoot
    ),
    true
  );

  // Content script injected into a normal website — BLOCKED
  assert.equal(
    isAuthorizedExtensionPageSender(
      {
        id: runtimeId,
        tab: { id: 7, url: 'https://www.instagram.com/reel/abc/' },
        url: 'https://www.instagram.com/reel/abc/',
      },
      runtimeId,
      extRoot
    ),
    false
  );

  // Tab sender missing URL — BLOCKED
  assert.equal(
    isAuthorizedExtensionPageSender({ id: runtimeId, tab: { id: 7 } }, runtimeId, extRoot),
    false
  );

  // Foreign extension ID — BLOCKED
  assert.equal(
    isAuthorizedExtensionPageSender(
      { id: 'otherext', url: 'chrome-extension://otherext/index.html' },
      runtimeId,
      extRoot
    ),
    false
  );

  // Origin prefix spoof without trailing slash — BLOCKED
  assert.equal(
    isAuthorizedExtensionPageSender(
      {
        id: runtimeId,
        tab: { id: 1, url: 'chrome-extension://abc123extevil/index.html' },
        url: 'chrome-extension://abc123extevil/index.html',
      },
      runtimeId,
      'chrome-extension://abc123ext'
    ),
    false
  );

  // Offscreen sender strictly forbids sender.tab
  assert.equal(
    isAuthorizedOffscreenSender(
      { id: runtimeId, url: offscreenUrl },
      runtimeId,
      extRoot,
      offscreenUrl
    ),
    true
  );
  assert.equal(
    isAuthorizedOffscreenSender(
      { id: runtimeId, tab: { id: 1, url: offscreenUrl }, url: offscreenUrl },
      runtimeId,
      extRoot,
      offscreenUrl
    ),
    false
  );

  // Folder picker relative path extraction across Windows / macOS / Linux
  assert.equal(extractPickedFolderName('My Videos/reel.mp4'), 'My Videos');
  assert.equal(extractPickedFolderName('NexusTab\\clip.mp4'), 'NexusTab');
  assert.equal(extractPickedFolderName('../evil/clip.mp4'), '');
  assert.equal(extractPickedFolderName('singlefile.mp4'), '');
  assert.equal(extractPickedFolderName(''), '');

  // Collision-free sanitized filename generation
  assert.equal(formatUniqueFilename('clip.mp4', []), 'clip.mp4');
  assert.equal(formatUniqueFilename('clip.mp4', ['clip.mp4', 'clip (1).mp4']), 'clip (2).mp4');
  assert.equal(formatUniqueFilename('CLIP.MP4', ['clip.mp4']), 'CLIP (1).MP4');
  const sanitized = formatUniqueFilename('../evil.mp4', []);
  assert.equal(sanitized.includes('..'), false);
  assert.equal(sanitized.includes('/'), false);

  // openDownloadFolderSettings opens chrome://settings/downloads when extension tabs API exists,
  // and cleanly returns 'unavailable' outside extension runtime
  const prevChrome = (globalThis as Record<string, unknown>).chrome;
  try {
    delete (globalThis as Record<string, unknown>).chrome;
    assert.equal(openDownloadFolderSettings(), 'unavailable');

    const createdUrls: string[] = [];
    (globalThis as Record<string, unknown>).chrome = {
      tabs: {
        create: (opts: { url?: string }) => {
          if (opts?.url) createdUrls.push(opts.url);
        },
      },
    };
    assert.equal(openDownloadFolderSettings(), 'opened');
    assert.deepEqual(createdUrls, ['chrome://settings/downloads']);
  } finally {
    if (prevChrome === undefined) {
      delete (globalThis as Record<string, unknown>).chrome;
    } else {
      (globalThis as Record<string, unknown>).chrome = prevChrome;
    }
  }

  for (const lang of ['ru', 'en', 'zh', 'de', 'es', 'fr', 'ja'] as const) {
    const dict = getDictionary(lang);
    assert.ok(dict.videoLoader.folderSelectPrompt.length > 0);
    assert.ok(dict.videoLoader.folderPickerUnavailable.length > 0);
  }

  // folderPicker opens OS Explorer via showDirectoryPicker without enumerating existing files
  const folderPickerSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/utils/folderPicker.ts'),
    'utf-8'
  );
  const vlUi = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/videoLoader/VideoLoaderWidget.tsx'),
    'utf-8'
  );
  const settingsUi = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/settings/SettingsModal.tsx'),
    'utf-8'
  );
  assert.ok(folderPickerSrc.includes('showDirectoryPicker'));
  assert.equal(folderPickerSrc.includes('.values('), false);
  assert.equal(folderPickerSrc.includes('.entries('), false);
  assert.equal(folderPickerSrc.includes('.keys('), false);
  assert.ok(vlUi.includes('pickDownloadDirectory('));
  assert.ok(settingsUi.includes('pickDownloadDirectory('));
  assert.equal(vlUi.includes('defaultFolderPrefix'), false);
  assert.equal(settingsUi.includes('defaultFolderPrefix'), false);
});

test('VideoLoader smooth 60fps canvas animator glides briskly without stalling or teleporting and keeps arc/head coordinates synchronized', () => {
  // Continuous target gently creeps during fetching so ring never freezes at 8%
  const fetchTarget = computeContinuousTarget('fetching', 8, 8, 16.6);
  assert.ok(fetchTarget > 8 && fetchTarget < 22, `Expected gentle fetching creep, got ${fetchTarget}`);

  // Continuous target gently trickles between chunks during downloading
  const chunkTrickle = computeContinuousTarget('downloading', 16, 16, 16.6);
  assert.ok(chunkTrickle > 16 && chunkTrickle <= 22, `Expected gentle chunk trickle, got ${chunkTrickle}`);

  // Large jump 16 -> 64 must NOT snap in a single 16.6ms frame, yet moves briskly
  const afterOneFrame = stepAnimatedProgress(16, 64, 16.6);
  assert.ok(afterOneFrame > 17 && afterOneFrame < 22, `Expected responsive single-frame step, got ${afterOneFrame}`);

  // Simulate 60fps progression across an 8 -> 64 jump (~0.5s total glide)
  let cur = 8;
  const samples: number[] = [cur];
  for (let i = 0; i < 36; i += 1) {
    cur = stepAnimatedProgress(cur, 64, 16.6);
    samples.push(cur);
  }
  for (let i = 1; i < samples.length; i += 1) {
    assert.ok(samples[i] >= samples[i - 1], 'Progress must never jump backwards');
    assert.ok(samples[i] - samples[i - 1] < 3.0, `Frame delta too large: ${samples[i] - samples[i - 1]}`);
  }
  assert.ok(cur > 55 && cur <= 64, `Expected brisk smooth glide near 64, got ${cur}`);

  // Completion sweep from 64 -> 100 converges cleanly in under 0.7s without teleporting
  let finish = 64;
  const finishOneFrame = stepAnimatedProgress(finish, 100, 16.6);
  assert.ok(finishOneFrame > 65 && finishOneFrame < 70);
  for (let i = 0; i < 45; i += 1) {
    finish = stepAnimatedProgress(finish, 100, 16.6);
  }
  assert.equal(finish, 100);

  // Resetting to idle snaps cleanly to 0
  assert.equal(stepAnimatedProgress(73, 0, 16.6), 0);

  // Arc metrics keep head coordinates aligned with exact quarter turns
  const top = computeSmoothArcMetrics(0, 80, 94);
  assert.ok(Math.abs(top.headX - 94) < 0.001);
  assert.ok(Math.abs(top.headY - 14) < 0.001);
  assert.ok(Math.abs(top.dashOffset - top.circumference) < 0.001);

  const right = computeSmoothArcMetrics(25, 80, 94);
  assert.ok(Math.abs(right.headX - 174) < 0.001);
  assert.ok(Math.abs(right.headY - 94) < 0.001);
  assert.ok(Math.abs(right.dashOffset - right.circumference * 0.75) < 0.001);

  const bottom = computeSmoothArcMetrics(50, 80, 94);
  assert.ok(Math.abs(bottom.headX - 94) < 0.001);
  assert.ok(Math.abs(bottom.headY - 174) < 0.001);

  const done = computeSmoothArcMetrics(100, 80, 94);
  assert.equal(done.dashOffset, 0);
});

test('full security & privacy audit regressions: isolated external fetches, post-redirect safety, background-only overlay origin, and zero dead handlers', async () => {
  // 1. All external telemetry-free API clients explicitly set credentials: 'omit' and referrerPolicy: 'no-referrer'
  const externalFetchFiles = [
    'src/widgets/CurrencyWidget.tsx',
    'src/services/geocoding.ts',
    'src/services/weatherProviders.ts',
    'src/services/updateChecker.ts',
    'src/services/radioBrowser.ts',
    'src/services/radioLogoEngine.ts',
  ];
  for (const relPath of externalFetchFiles) {
    const src = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
    assert.ok(
      src.includes("credentials: 'omit'"),
      `${relPath} must pass credentials: 'omit' on external requests`
    );
    assert.ok(
      src.includes("referrerPolicy: 'no-referrer'"),
      `${relPath} must pass referrerPolicy: 'no-referrer' on external requests`
    );
  }

  // 2. checkForUpdates sends credentials: 'omit' and referrerPolicy: 'no-referrer' at runtime
  let capturedInit: RequestInit | undefined;
  const mockUpdateFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    capturedInit = init;
    return new Response(JSON.stringify({ tag_name: 'v1.6.1', html_url: 'https://github.com/askoreebipiatnica-cyber/NexusTab/releases/tag/v1.6.1' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;
  await checkForUpdates(true, {
    currentVersion: '1.6.1',
    fetchImpl: mockUpdateFetch,
    storage: {
      get: async () => ({ lastCheckedAt: 0, latestRelease: null, dismissedVersion: null }),
      set: async () => undefined,
    },
  });
  assert.equal(capturedInit?.credentials, 'omit');
  assert.equal(capturedInit?.referrerPolicy, 'no-referrer');

  // 3. VideoLoaderController blocks Instagram embed redirects targeting private/loopback networks
  const vlController = new VideoLoaderController({
    fetchImpl: (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.startsWith('http://127.0.0.1:8765')) {
        throw new Error('offline');
      }
      if (url.includes('/embed/captioned/')) {
        const res = new Response('<meta property="og:video" content="https://cdn.example/video.mp4">', {
          status: 200,
          headers: { 'Content-Type': 'text/html' },
        });
        Object.defineProperty(res, 'url', { value: 'http://127.0.0.1:9000/internal-admin' });
        return res;
      }
      if (url.includes('/api/v1/media/') || url.includes('/api/graphql')) {
        const res = new Response('{"items":[]}', {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
        Object.defineProperty(res, 'url', { value: 'http://169.254.169.254/latest/meta-data/' });
        return res;
      }
      return new Response('<html><title>Reel</title></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      });
    }) as typeof fetch,
    downloads: {
      download: async () => {
        throw new Error('Download must not start from an unsafe redirect target');
      },
    },
  });
  const redirectRes = await vlController.resolveAndDownload({
    url: 'https://www.instagram.com/reel/Cx12345678/',
  });
  assert.equal(redirectRes.phase, 'error');
  assert.equal(redirectRes.errorCode, 'NO_DIRECT_FILE');

  // 4. Unused NEXUS_VL_RESOLVE_URL background route is removed
  const bgSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/background/index.ts'), 'utf8');
  const vlSvcSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/services/videoLoaderService.ts'), 'utf8');
  assert.equal(bgSrc.includes('NEXUS_VL_RESOLVE_URL'), false);
  assert.equal(vlSvcSrc.includes('NEXUS_VL_RESOLVE_URL'), false);

  // 5. Tab-switcher content script rejects messages coming from any tab (requires background SW origin)
  const tabSwitcherSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/content/tabSwitcher.ts'), 'utf8');
  assert.ok(tabSwitcherSrc.includes('senderTab !== undefined'));
});

test('VideoLoader folder resolution (default NexusTab vs custom user folder), velocity-smoothed spring ring, and main-branch release auto-sync', () => {
  // 1. Default folder is NexusTab; once user selects custom folder (''), no NexusTab subfolder is appended
  assert.equal(resolveEffectiveDownloadFolder(undefined), 'NexusTab');
  assert.equal(resolveEffectiveDownloadFolder('NexusTab'), 'NexusTab');
  assert.equal(resolveEffectiveDownloadFolder(''), '');
  assert.equal(resolveEffectiveDownloadFolder('   '), '');
  assert.equal(resolveEffectiveDownloadFolder('../MyClips/'), 'MyClips');

  // 2. Parent OS directory extraction handles Windows, Windows root, and POSIX paths
  assert.equal(extractParentDirectory('D:\\Reels\\video.mp4'), 'D:\\Reels');
  assert.equal(extractParentDirectory('D:\\video.mp4'), 'D:\\');
  assert.equal(extractParentDirectory('/Users/alex/Videos/clip.mp4'), '/Users/alex/Videos');
  assert.equal(extractParentDirectory('clip.mp4'), '');

  // 3. Critically damped spring ring accelerates smoothly from rest with zero jumps or overshoot
  let spring = { value: 16, velocity: 0 };
  const firstStep = stepSpringProgress(spring, 64, 16.6);
  // First 16.6ms frame from rest accelerates gently (< 0.8% delta — zero harsh snap)
  assert.ok(
    firstStep.value - 16 > 0 && firstStep.value - 16 < 0.8,
    `Expected gentle initial acceleration, got delta ${firstStep.value - 16}`
  );
  assert.ok(firstStep.velocity > 0 && firstStep.velocity < 30);

  let prevVal = 16;
  const deltas: number[] = [];
  for (let i = 0; i < 90; i += 1) {
    spring = stepSpringProgress(spring, 64, 16.6);
    assert.ok(spring.value >= prevVal, 'Spring progress must never move backwards');
    assert.ok(spring.value <= 64, 'Spring progress must never overshoot target');
    deltas.push(spring.value - prevVal);
    prevVal = spring.value;
  }
  // Max single-frame delta stays under 1.25% so digits roll smoothly without skipping chunks
  const maxDelta = Math.max(...deltas);
  assert.ok(maxDelta < 1.25, `Single-frame delta too spiky: ${maxDelta}`);
  assert.ok(spring.value > 63.5 && spring.value <= 64, `Expected smooth convergence to 64, got ${spring.value}`);

  // Completion sweep 64 -> 100 finishes cleanly at 100 without overshoot
  for (let i = 0; i < 90; i += 1) {
    spring = stepSpringProgress(spring, 100, 16.6);
    assert.ok(spring.value <= 100);
  }
  assert.equal(spring.value, 100);
  assert.equal(spring.velocity, 0);

  // Idle reset clears value & velocity immediately
  const reset = stepSpringProgress({ value: 55, velocity: 40 }, 0, 16.6);
  assert.deepEqual(reset, { value: 0, velocity: 0 });

  // 4. GitHub release workflow triggers strictly on v* tags / manual dispatch and runs CI security/test gates
  const workflowContent = fs.readFileSync(
    path.resolve(process.cwd(), '.github/workflows/release.yml'),
    'utf8'
  );
  assert.equal(workflowContent.includes('branches:'), false);
  assert.ok(workflowContent.includes("'v*'"));
  assert.ok(workflowContent.includes('workflow_dispatch:'));
  assert.ok(workflowContent.includes('node scripts/security-check.mjs'));
  assert.ok(workflowContent.includes('npx tsc --noEmit'));
  assert.ok(workflowContent.includes('overwrite_files: true'));
});

test('VideoLoader folder selection is fully decoupled from browser Downloads settings and handles Save As cancellation cleanly', async () => {
  // 1. Default mode saves to NexusTab with saveAs: false
  assert.equal(isIndependentFolderMode('NexusTab', false), false);
  assert.deepEqual(resolveVideoDownloadDestination('NexusTab', false), {
    folder: 'NexusTab',
    saveAs: false,
  });

  // 2. Explicit independent mode (saveAs: true) passes empty folder + saveAs: true
  assert.equal(isIndependentFolderMode('NexusTab', true), true);
  assert.deepEqual(resolveVideoDownloadDestination('NexusTab', true), {
    folder: '',
    saveAs: true,
  });

  // 3. Migrated cleared folder ('') automatically enters browser-independent OS dialog mode
  assert.equal(isIndependentFolderMode('', false), true);
  assert.deepEqual(resolveVideoDownloadDestination('', false), {
    folder: '',
    saveAs: true,
  });
  assert.deepEqual(resolveVideoDownloadDestination('   ', undefined), {
    folder: '',
    saveAs: true,
  });

  // 4. USER_CANCELED detection handles Chromium error strings & Error instances
  assert.equal(isUserCancelledDownloadError('USER_CANCELED'), true);
  assert.equal(isUserCancelledDownloadError(new Error('user_canceled')), true);
  assert.equal(isUserCancelledDownloadError('NETWORK_FAILED'), false);

  // 5. Controller resets cleanly to idle on USER_CANCELED when user cancels Save As dialog
  const ctrl = new VideoLoaderController({
    fetchImpl: (async (_input: unknown, init?: RequestInit) => {
      if (String(_input).includes('127.0.0.1:8765')) {
        throw new Error('no helper');
      }
      if ((init?.method || 'GET').toUpperCase() === 'HEAD') {
        return new Response(null, {
          status: 200,
          headers: { 'Content-Type': 'video/mp4' },
        });
      }
      const buf = new Uint8Array(64);
      buf[4] = 0x66;
      buf[5] = 0x74;
      buf[6] = 0x79;
      buf[7] = 0x70;
      buf[16] = 0x6d;
      buf[17] = 0x64;
      buf[18] = 0x61;
      buf[19] = 0x74;
      return new Response(buf, {
        status: 206,
        headers: {
          'Content-Type': 'video/mp4',
          'Content-Range': 'bytes 0-63/500000',
        },
      });
    }) as typeof fetch,
    downloads: {
      download: (_opts, cb) => {
        cb?.(undefined);
      },
    },
    getLastError: () => 'USER_CANCELED',
  });
  const cancelRes = await ctrl.resolveAndDownload({
    url: 'https://cdn.example.com/clip.mp4',
    folder: '',
    saveAs: true,
  });
  assert.equal(cancelRes.phase, 'idle');
  assert.equal(cancelRes.progress, 0);
  assert.equal(cancelRes.errorCode, 'CANCELLED');

  // 6. VideoLoaderWidget and SettingsModal open OS Explorer directly (never chrome://settings/downloads)
  const vlUi = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/videoLoader/VideoLoaderWidget.tsx'),
    'utf8'
  );
  const settingsUi = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/settings/SettingsModal.tsx'),
    'utf8'
  );
  assert.equal(vlUi.includes('openDownloadFolderSettings'), false);
  assert.equal(vlUi.includes('chrome://settings/downloads'), false);
  assert.ok(vlUi.includes('pickDownloadDirectory('));
  assert.equal(settingsUi.includes('openDownloadFolderSettings'), false);
  assert.equal(settingsUi.includes('chrome://settings/downloads'), false);
  assert.ok(settingsUi.includes('pickDownloadDirectory('));

  // 7. pickDownloadDirectory handles picked, cancelled, iframe-blocked, and unsupported states cleanly
  const prevWindow = (globalThis as Record<string, unknown>).window;
  try {
    (globalThis as Record<string, unknown>).window = {};
    assert.deepEqual(await pickDownloadDirectory(), { status: 'unsupported' });

    const writtenChunks: Uint8Array[] = [];
    let closed = false;
    const fakeHandle = {
      name: 'Reels',
      queryPermission: async () => 'granted' as PermissionState,
      getFileHandle: async () => ({
        name: 'clip.mp4',
        createWritable: async () => ({
          write: async (chunk: Uint8Array | Blob | string) => {
            if (chunk instanceof Uint8Array) writtenChunks.push(chunk);
          },
          close: async () => {
            closed = true;
          },
        }),
      }),
    };

    (globalThis as Record<string, unknown>).window = {
      showDirectoryPicker: async () => fakeHandle,
    };
    const picked = await pickDownloadDirectory();
    assert.equal(picked.status, 'picked');
    if (picked.status === 'picked') {
      assert.equal(picked.folderName, 'Reels');
    }

    // Stream write validates safe URLs and writes bytes directly to chosen directory
    const streamRes = await writeMediaStreamToDirectory({
      handle: fakeHandle,
      mediaUrl: 'https://cdn.example.com/clip.mp4',
      filename: '../clip.mp4',
      fetchImpl: (async () =>
        new Response(new Uint8Array([1, 2, 3, 4]), {
          status: 200,
          headers: { 'Content-Type': 'video/mp4', 'Content-Length': '4' },
        })) as typeof fetch,
    });
    assert.equal(streamRes.bytesWritten, 4);
    assert.equal(streamRes.filename, 'clip.mp4');
    assert.equal(closed, true);
    assert.equal(writtenChunks.length, 1);

    // AbortError cancels silently
    (globalThis as Record<string, unknown>).window = {
      showDirectoryPicker: async () => {
        const e = new Error('aborted');
        e.name = 'AbortError';
        throw e;
      },
    };
    assert.deepEqual(await pickDownloadDirectory(), { status: 'cancelled' });

    // SecurityError inside subframe returns iframe-blocked
    (globalThis as Record<string, unknown>).window = {
      self: {},
      top: {},
      showDirectoryPicker: async () => {
        const e = new Error('Cross origin sub frames aren\'t allowed to show a file picker.');
        e.name = 'SecurityError';
        throw e;
      },
    };
    assert.deepEqual(await pickDownloadDirectory(), { status: 'iframe-blocked' });
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = prevWindow;
    }
  }

  // 8. resolveMediaOnly resolves direct playable MP4 without calling chrome.downloads.download
  let downloadCalled = false;
  const mediaOnlyCtrl = new VideoLoaderController({
    fetchImpl: (async (_input: unknown, init?: RequestInit) => {
      if (String(_input).includes('127.0.0.1:8765')) {
        throw new Error('no helper');
      }
      if ((init?.method || 'GET').toUpperCase() === 'HEAD') {
        return new Response(null, { status: 200, headers: { 'Content-Type': 'video/mp4' } });
      }
      const buf = new Uint8Array(64);
      buf[4] = 0x66; buf[5] = 0x74; buf[6] = 0x79; buf[7] = 0x70;
      buf[16] = 0x6d; buf[17] = 0x64; buf[18] = 0x61; buf[19] = 0x74;
      return new Response(buf, {
        status: 206,
        headers: { 'Content-Type': 'video/mp4', 'Content-Range': 'bytes 0-63/500000' },
      });
    }) as typeof fetch,
    downloads: {
      download: () => {
        downloadCalled = true;
      },
    },
  });
  const resolvedMedia = await mediaOnlyCtrl.resolveMediaOnly('https://cdn.example.com/reel.mp4');
  assert.equal(resolvedMedia.ok, true);
  assert.equal(downloadCalled, false);
  if (resolvedMedia.ok) {
    assert.equal(resolvedMedia.mediaUrl, 'https://cdn.example.com/reel.mp4');
    assert.equal(resolvedMedia.filename, 'reel.mp4');
  }

  // 9. All 7 languages have independent-folder copy
  for (const lang of ['ru', 'en', 'zh', 'de', 'es', 'fr', 'ja'] as const) {
    const dict = getDictionary(lang);
    assert.ok(dict.videoLoader.saveAsLabel.length > 0);
    assert.ok(dict.videoLoader.saveAsHint.length > 0);
    assert.ok(dict.videoLoader.folderPickerIframeHint.length > 0);
  }
});

test('VideoLoader ring never blinks back to 0% during link checking or direct-folder streaming', async () => {
  // 1. Stale snapshots are always rejected
  assert.equal(
    shouldAcceptVideoStatusUpdate(
      { phase: 'fetching', updatedAt: 2000, downloadId: null },
      { phase: 'idle', updatedAt: 1500, downloadId: null }
    ),
    false
  );

  // 2. While localFlowActive (direct OS-folder resolution/streaming or startup handshake),
  // background idle / unattached fetching snapshots cannot clobber the active ring
  assert.equal(
    shouldAcceptVideoStatusUpdate(
      { phase: 'fetching', updatedAt: 1000, downloadId: null },
      { phase: 'idle', updatedAt: 3000, downloadId: null },
      { localFlowActive: true }
    ),
    false
  );
  assert.equal(
    shouldAcceptVideoStatusUpdate(
      { phase: 'downloading', updatedAt: 1000, downloadId: null },
      { phase: 'idle', updatedAt: 3000, downloadId: null },
      { localFlowActive: true }
    ),
    false
  );
  assert.equal(
    shouldAcceptVideoStatusUpdate(
      { phase: 'downloading', updatedAt: 1000, downloadId: null },
      { phase: 'fetching', updatedAt: 3000, downloadId: null },
      { localFlowActive: true }
    ),
    false
  );

  // 3. Same-timestamp idle snapshot never resets an active optimistic fetching state
  assert.equal(
    shouldAcceptVideoStatusUpdate(
      { phase: 'fetching', updatedAt: 2000, downloadId: null },
      { phase: 'idle', updatedAt: 2000, downloadId: null }
    ),
    false
  );

  // 4. Legitimate transitions still flow through cleanly
  assert.equal(
    shouldAcceptVideoStatusUpdate(
      { phase: 'fetching', updatedAt: 1000, downloadId: null },
      { phase: 'downloading', updatedAt: 1100, downloadId: 42 }
    ),
    true
  );
  assert.equal(
    shouldAcceptVideoStatusUpdate(
      { phase: 'fetching', updatedAt: 1000, downloadId: null },
      { phase: 'idle', updatedAt: 1500, downloadId: null }
    ),
    true
  );

  // 5. Controller getStatus() preserves real updatedAt while idle (does not fabricate Date.now())
  const idleCtrl = new VideoLoaderController({
    fetchImpl: (async () => {
      throw new Error('no helper');
    }) as typeof fetch,
  });
  const s1 = await idleCtrl.getStatus();
  await new Promise((r) => setTimeout(r, 15));
  const s2 = await idleCtrl.getStatus();
  assert.equal(s1.phase, 'idle');
  assert.equal(s2.updatedAt, s1.updatedAt);

  // 6. ProgressRing fades in arc, glow aura, and white core cleanly (no un-faded white pop at 0%)
  const ringSrc = fs.readFileSync('src/components/videoLoader/ProgressRing.tsx', 'utf8');
  assert.ok(ringSrc.includes('const arcFade = Math.min(1, pctFloat / 2.5);'));
  assert.ok(ringSrc.includes('const headFade ='));
  assert.ok(ringSrc.includes('rgba(255, 255, 255, ${headFade})'));
  assert.ok(!ringSrc.includes("ctx.fillStyle = '#FFFFFF';"));

  // 7. VideoLoaderWidget guards both subscription and polling with shouldAcceptVideoStatusUpdate
  const widgetSrc = fs.readFileSync('src/components/videoLoader/VideoLoaderWidget.tsx', 'utf8');
  assert.ok(widgetSrc.includes('localFlowActiveRef'));
  assert.ok(widgetSrc.includes('shouldAcceptVideoStatusUpdate('));
  assert.ok(widgetSrc.includes('if (localFlowActiveRef.current) return;'));
});

test('Favicon HD v3 cache prevents pixelation, evicts stale URLs, clamps low-res upscaling, and renders crisp boxShadow without drop-shadow blur', () => {
  // 1. Only >= 128px reliable HD providers may enter persistent cache
  assert.equal(
    shouldCacheResolvedFavicon({
      url: 'https://www.google.com/s2/favicons?domain=example.com&sz=256',
      kind: 'google',
      naturalWidth: 256,
      naturalHeight: 256,
    }),
    true
  );
  assert.equal(
    shouldCacheResolvedFavicon({
      url: 'https://example.com/apple-touch-icon.png',
      kind: 'apple-touch-icon',
      naturalWidth: 180,
      naturalHeight: 180,
    }),
    true
  );
  assert.equal(
    shouldCacheResolvedFavicon({
      url: 'https://www.google.com/s2/favicons?domain=example.com&sz=256',
      kind: 'google',
      naturalWidth: 64,
      naturalHeight: 64,
    }),
    false
  );
  assert.equal(
    shouldCacheResolvedFavicon({
      url: 'chrome-extension://abc/_favicon/?pageUrl=https://example.com&size=128',
      kind: 'chrome-ext',
      naturalWidth: 128,
      naturalHeight: 128,
    }),
    false
  );
  assert.equal(
    shouldCacheResolvedFavicon({
      url: 'https://icons.duckduckgo.com/ip3/example.com.ico',
      kind: 'ddg',
      naturalWidth: 128,
      naturalHeight: 128,
    }),
    false
  );
  assert.equal(
    shouldCacheResolvedFavicon({
      url: 'https://example.com/favicon.ico',
      kind: 'origin-ico',
      naturalWidth: 128,
      naturalHeight: 128,
    }),
    false
  );

  // 2. Evicting a poisoned cached URL clears it cleanly without deleting a different newer URL
  setCachedFaviconUrl(
    'evict-check.example',
    'https://evict-check.example/apple-touch-icon.png'
  );
  assert.equal(
    getCachedFaviconUrl('evict-check.example'),
    'https://evict-check.example/apple-touch-icon.png'
  );
  evictCachedFaviconUrl('evict-check.example', 'https://other.example/icon.png');
  assert.equal(
    getCachedFaviconUrl('evict-check.example'),
    'https://evict-check.example/apple-touch-icon.png'
  );
  evictCachedFaviconUrl(
    'evict-check.example',
    'https://evict-check.example/apple-touch-icon.png'
  );
  assert.equal(getCachedFaviconUrl('evict-check.example'), null);

  // 3. Low/mid-res upscaling caps prevent blurry pixelated squares
  assert.equal(
    computeOptimalIconRenderSize({
      naturalWidth: 180,
      naturalHeight: 180,
      containerPx: 72,
    }),
    null
  );
  const cap64 = computeOptimalIconRenderSize({
    naturalWidth: 64,
    naturalHeight: 64,
    containerPx: 72,
  });
  assert.ok(cap64 && cap64.maxWidth <= 64 && cap64.maxHeight <= 64);
  const cap32 = computeOptimalIconRenderSize({
    naturalWidth: 32,
    naturalHeight: 32,
    containerPx: 72,
  });
  assert.ok(cap32 && cap32.maxWidth <= 40 && cap32.maxHeight <= 40);
  const cap16 = computeOptimalIconRenderSize({
    naturalWidth: 16,
    naturalHeight: 16,
    containerPx: 72,
  });
  assert.ok(cap16 && cap16.maxWidth === 20 && cap16.maxHeight === 20);

  // 4. SiteFavicon source enforces HD_MIN_DIMENSION = 96, uniform-icon-squircle (no blurry drop-shadow), and PNG white-bg cleanup
  const faviconSrc = fs.readFileSync('src/components/speeddial/SiteFavicon.tsx', 'utf8');
  assert.ok(faviconSrc.includes('const HD_MIN_DIMENSION = 96;'));
  assert.ok(faviconSrc.includes('stripUniformWhiteBackgroundToPng('));
  assert.ok(faviconSrc.includes('shouldCacheResolvedFavicon('));
  assert.ok(faviconSrc.includes('evictCachedFaviconUrl('));
  assert.ok(!faviconSrc.includes("filter: 'drop-shadow("));
  assert.ok(faviconSrc.includes('useSpatialGlassBacking'));
  assert.ok(faviconSrc.includes('uniform-icon-squircle'));

  // 5. Cache key upgraded to v3, spatial glass & uniform squircle tokens defined
  const faviconUtilSrc = fs.readFileSync('src/utils/favicon.ts', 'utf8');
  assert.ok(faviconUtilSrc.includes("FAVICON_CACHE_STORAGE_KEY = 'nexus_favicon_cache_v3'"));
  const macosCssSrc = fs.readFileSync('src/styles/macos.css', 'utf8');
  assert.ok(macosCssSrc.includes('--spatial-glass-bg:'));
  assert.ok(macosCssSrc.includes('--spatial-glass-sheen:'));
  assert.ok(macosCssSrc.includes('--spatial-glass-border:'));
  assert.ok(macosCssSrc.includes('--icon-squircle-bg:'));
  assert.ok(macosCssSrc.includes('--icon-squircle-ring:'));
  assert.ok(macosCssSrc.includes('--icon-squircle-shadow:'));
  assert.ok(macosCssSrc.includes('box-shadow: var(--icon-squircle-shadow);'));
  assert.ok(macosCssSrc.includes('html:not(.dark)'));
});



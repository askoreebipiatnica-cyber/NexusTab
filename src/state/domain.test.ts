import test from 'node:test';
import assert from 'node:assert/strict';
import {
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
  normalizeUrl,
  reorderSpeedDialItems,
} from './domain';
import { SpeedDialItem } from './types';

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
  clampToViewport,
  COLLISION_GAP,
  findNearestFreePosition,
  getDefaultElementPosition,
  getRegisteredObstacles,
  hasAnyCollision,
  rectsOverlapWithGap,
  registerLayoutRect,
  resolveAxisSeparatedMove,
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
  assert.equal(sanitizeHttpUrl('apple.com'), 'https://apple.com');
  assert.equal(isSafeHttpUrl('https://developer.apple.com/design/'), true);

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
  extractCleanHostname,
  normalizeBookmarkUrlInput,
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

  // 3. Multi-provider favicon cascade order
  const cascade = buildFaviconCascade({
    url: 'ozon.ru',
    isExtensionRuntime: false,
  });
  assert.equal(cascade.length, 3);
  assert.equal(cascade[0].kind, 'yandex');
  assert.equal(
    cascade[0].url,
    'https://favicon.yandex.net/favicon/v2/https://ozon.ru?size=128&stub=1'
  );
  assert.equal(cascade[1].kind, 'google');
  assert.equal(
    cascade[1].url,
    'https://www.google.com/s2/favicons?domain=ozon.ru&sz=128'
  );
  assert.equal(cascade[2].kind, 'origin-ico');
  assert.equal(cascade[2].url, 'https://ozon.ru/favicon.ico');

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
    assert.equal(migratedV1.version, 2);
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

test('macOS Messenger Dock presets, wave magnification math, symbol color modes, storage sanitization, and static obstacle collision avoidance work deterministically', () => {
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

  // 2. macOS Dock wave magnification math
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




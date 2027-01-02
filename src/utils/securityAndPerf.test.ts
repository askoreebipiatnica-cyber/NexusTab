import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_CURRENCY_CACHE_TTL_MS,
  FAVICON_CACHE_TTL_MS,
  isCurrencyCacheFresh,
  isFaviconCacheEntryFresh,
  isWeatherCacheFresh,
  sanitizeCachedFaviconUrl,
  WEATHER_CACHE_TTL_MS,
} from './cacheTtl';

test('sanitizeCachedFaviconUrl strictly allows http/https/chrome-extension without credentials and blocks dangerous schemes', () => {
  assert.equal(
    sanitizeCachedFaviconUrl('https://github.com/apple-touch-icon.png'),
    'https://github.com/apple-touch-icon.png'
  );
  assert.equal(
    sanitizeCachedFaviconUrl('http://example.com/favicon.ico'),
    'http://example.com/favicon.ico'
  );
  assert.equal(
    sanitizeCachedFaviconUrl('chrome-extension://abcdef123456/_favicon/?pageUrl=https%3A%2F%2Fgithub.com&size=128'),
    'chrome-extension://abcdef123456/_favicon/?pageUrl=https%3A%2F%2Fgithub.com&size=128'
  );

  // Blocked schemes & malformed / credentialed URLs
  assert.equal(sanitizeCachedFaviconUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeCachedFaviconUrl('data:image/svg+xml,<svg onload=alert(1)>'), null);
  assert.equal(sanitizeCachedFaviconUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeCachedFaviconUrl('file:///etc/passwd'), null);
  assert.equal(sanitizeCachedFaviconUrl('https://user:pass@evil.example/icon.png'), null);
  assert.equal(sanitizeCachedFaviconUrl('not a url'), null);
  assert.equal(sanitizeCachedFaviconUrl(''), null);
  assert.equal(sanitizeCachedFaviconUrl(null), null);
});

test('isFaviconCacheEntryFresh enforces 7-day TTL boundaries accurately', () => {
  const now = 1_700_000_000_000;
  assert.equal(isFaviconCacheEntryFresh(now - 60_000, now), true);
  assert.equal(isFaviconCacheEntryFresh(now - (FAVICON_CACHE_TTL_MS - 1), now), true);
  assert.equal(isFaviconCacheEntryFresh(now - FAVICON_CACHE_TTL_MS, now), false);
  assert.equal(isFaviconCacheEntryFresh(now - FAVICON_CACHE_TTL_MS - 5000, now), false);
  assert.equal(isFaviconCacheEntryFresh(now + 1000, now), false);
  assert.equal(isFaviconCacheEntryFresh(0, now), false);
  assert.equal(isFaviconCacheEntryFresh(Number.NaN, now), false);
});

test('isWeatherCacheFresh validates 20-minute TTL, coordinate matching, and remaining delay', () => {
  const now = 1_700_000_000_000;
  const freshCache = {
    city: 'Москва',
    latitude: 55.7558,
    longitude: 37.6173,
    tempC: 19,
    category: 'clear-day',
    timestamp: now - 5 * 60 * 1000,
  };

  const match = isWeatherCacheFresh(freshCache, {
    city: 'Москва',
    latitude: 55.756,
    longitude: 37.617,
    now,
  });
  assert.equal(match.fresh, true);
  assert.equal(match.remainingMs, WEATHER_CACHE_TTL_MS - 5 * 60 * 1000);

  // Different city / coordinates invalidates cache immediately
  const wrongCity = isWeatherCacheFresh(freshCache, {
    city: 'Лондон',
    latitude: 51.5074,
    longitude: -0.1278,
    now,
  });
  assert.equal(wrongCity.fresh, false);

  // Expired timestamp invalidates cache
  const expired = isWeatherCacheFresh(
    { ...freshCache, timestamp: now - WEATHER_CACHE_TTL_MS - 1 },
    { city: 'Москва', latitude: 55.7558, longitude: 37.6173, now }
  );
  assert.equal(expired.fresh, false);

  // Legacy cache without coordinates falls back cleanly to case-insensitive city match
  const legacyMatch = isWeatherCacheFresh(
    { city: 'Москва', tempC: 18, category: 'cloudy', timestamp: now - 2 * 60 * 1000 },
    { city: 'москва', latitude: 55.7558, longitude: 37.6173, now }
  );
  assert.equal(legacyMatch.fresh, true);
});

test('isCurrencyCacheFresh validates TTL window, base currency match, and non-empty rates', () => {
  const now = 1_700_000_000_000;
  const cached = {
    base: 'USD',
    rates: { USD: 1, EUR: 0.92, RUB: 96.4 },
    timestamp: now - 3 * 60 * 1000,
  };

  const match = isCurrencyCacheFresh(cached, {
    baseCurrency: 'USD',
    now,
    ttlMs: DEFAULT_CURRENCY_CACHE_TTL_MS,
  });
  assert.equal(match.fresh, true);
  assert.equal(match.remainingMs, DEFAULT_CURRENCY_CACHE_TTL_MS - 3 * 60 * 1000);

  // Base mismatch forces refresh
  assert.equal(
    isCurrencyCacheFresh(cached, { baseCurrency: 'EUR', now }).fresh,
    false
  );

  // Missing timestamp (legacy cache) forces refresh once to stamp TTL
  assert.equal(
    isCurrencyCacheFresh({ base: 'USD', rates: { USD: 1 } }, { baseCurrency: 'USD', now }).fresh,
    false
  );

  // Expired TTL forces refresh
  assert.equal(
    isCurrencyCacheFresh(
      { ...cached, timestamp: now - DEFAULT_CURRENCY_CACHE_TTL_MS },
      { baseCurrency: 'USD', now }
    ).fresh,
    false
  );
});

test('Security, privacy, performance, and GPU-animation hardening contracts hold across codebase', () => {
  const root = process.cwd();

  // 1. manifest.json Least Privilege + strict CSP
  const manifest = JSON.parse(
    fs.readFileSync(path.resolve(root, 'manifest.json'), 'utf8')
  ) as {
    permissions: string[];
    optional_permissions?: string[];
    host_permissions: string[];
    optional_host_permissions?: string[];
    content_security_policy?: { extension_pages?: string };
  };
  assert.equal(manifest.permissions.includes('downloads'), false);
  assert.equal(manifest.permissions.includes('proxy'), false);
  assert.equal(manifest.permissions.includes('scripting'), false);
  assert.ok((manifest.optional_permissions ?? []).includes('downloads'));
  assert.ok((manifest.optional_permissions ?? []).includes('bookmarks'));
  assert.ok((manifest.optional_permissions ?? []).includes('proxy'));
  assert.ok((manifest.optional_permissions ?? []).includes('scripting'));
  assert.equal(manifest.host_permissions.includes('https://www.google.com/*'), false);
  assert.equal(manifest.host_permissions.includes('https://icons.duckduckgo.com/*'), false);
  assert.equal(manifest.host_permissions.includes('http://127.0.0.1/*'), false);
  assert.ok((manifest.optional_host_permissions ?? []).includes('http://127.0.0.1:8765/*'));
  assert.equal(
    manifest.content_security_policy?.extension_pages,
    "script-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self';"
  );

  // 2. Privacy & sender validation guards
  const tabSwitcherSrc = fs.readFileSync(
    path.resolve(root, 'src/content/tabSwitcher.ts'),
    'utf8'
  );
  assert.ok(tabSwitcherSrc.includes("img.referrerPolicy = 'no-referrer'"));
  assert.equal(/\binnerHTML\b|\bouterHTML\b|\binsertAdjacentHTML\b/.test(tabSwitcherSrc), false);

  const radioClientSrc = fs.readFileSync(
    path.resolve(root, 'src/platform/radioAudioClient.ts'),
    'utf8'
  );
  assert.ok(radioClientSrc.includes('sender.id !== rt.id || sender.tab !== undefined'));
  assert.ok(radioClientSrc.includes('export function disposeRadioAudioClient'));

  // 3. SearchBar owns state + debounce + useMemo; App.tsx does not store searchQuery
  const searchBarSrc = fs.readFileSync(
    path.resolve(root, 'src/components/speeddial/SearchBar.tsx'),
    'utf8'
  );
  assert.ok(searchBarSrc.includes('SEARCH_FILTER_DEBOUNCE_MS'));
  assert.ok(searchBarSrc.includes('SEARCH_TABS_QUERY_DEBOUNCE_MS'));
  assert.ok(searchBarSrc.includes('useMemo('));
  const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf8');
  assert.equal(appSrc.includes('setSearchQuery'), false);

  // 4. SpeedDialGrid event delegation + React.memo
  const gridSrc = fs.readFileSync(
    path.resolve(root, 'src/components/speeddial/SpeedDialGrid.tsx'),
    'utf8'
  );
  assert.ok(gridSrc.includes('onClick={handleGridClick}'));
  assert.ok(gridSrc.includes('onAuxClick={handleGridAuxClick}'));
  assert.ok(gridSrc.includes('onContextMenu={handleGridContextMenu}'));
  assert.ok(gridSrc.includes("closest<HTMLElement>('[data-tile-action]')"));
  assert.ok(gridSrc.includes('React.memo(SpeedDialGridInner)'));

  // 5. Storage strips heavy custom wallpapers before synchronous localStorage fast-cache write
  const storageSrc = fs.readFileSync(
    path.resolve(root, 'src/platform/storage.ts'),
    'utf8'
  );
  assert.ok(
    storageSrc.includes('const fastCachePayload = stripHeavyCustomWallpaper(storageSafeState);')
  );

  // 6. GPU-only tooltip animation in MessengerDock & clean will-change on sliding pill
  const dockSrc = fs.readFileSync(
    path.resolve(root, 'src/components/dock/MessengerDock.tsx'),
    'utf8'
  );
  assert.equal(dockSrc.includes('top 85ms'), false);
  assert.ok(dockSrc.includes('translate3d(-50%, ${tooltipOffsetY}px, 0)'));

  const cssSrc = fs.readFileSync(
    path.resolve(root, 'src/styles/macos.css'),
    'utf8'
  );
  assert.equal(cssSrc.includes('will-change: transform, width, height;'), false);
  assert.ok(cssSrc.includes('will-change: transform, opacity;'));

  // 7. Zero credentials: 'include' in videoLoaderController (F-04) & disabled Radio click beacon (F-06)
  const vlSrc = fs.readFileSync(
    path.resolve(root, 'src/background/videoLoaderController.ts'),
    'utf8'
  );
  assert.equal(vlSrc.includes("credentials: 'include'"), false);

  const radioUiSrc = fs.readFileSync(
    path.resolve(root, 'src/components/radio/NexusRadio.tsx'),
    'utf8'
  );
  assert.equal(radioUiSrc.includes('registerStationClick('), false);

  // 8. PRIVACY.md exists with F-09 & store disclosures, and unused AI studio PNG is deleted
  const privacyMd = fs.readFileSync(path.resolve(root, 'PRIVACY.md'), 'utf8');
  assert.ok(privacyMd.includes('radioLogoEngine.ts'));
  assert.ok(privacyMd.includes('Chrome Web Store'));
  assert.equal(
    fs.existsSync(path.resolve(root, 'public/assets/aistudio/image_5f2d8bbc.png')),
    false
  );
});

test('optional proxy permission missing or denied never throws in proxyAdapter and registerStationClick is off by default', async () => {
  const {
    disableLocalDpiProxy,
    enableLocalDpiProxy,
    getLocalProxyStatus,
    hasOptionalPermission,
  } = await import('../platform/proxyAdapter');
  const { registerStationClick } = await import('../services/radioBrowser');

  const g = globalThis as unknown as {
    chrome?: {
      runtime?: { id?: string };
      permissions?: {
        contains?: (q: { permissions: string[] }, cb: (ok: boolean) => void) => void;
      };
      proxy?: unknown;
    };
  };
  const prevChrome = g.chrome;
  try {
    // Simulate MV3 extension runtime where optional `proxy` & `scripting` permissions are NOT granted (`chrome.proxy` is undefined)
    g.chrome = {
      runtime: { id: 'test-ext-id' },
      permissions: {
        contains: (_q, cb) => cb(false),
      },
      proxy: undefined,
    };

    assert.equal(await hasOptionalPermission('proxy'), false);
    assert.equal(await hasOptionalPermission('scripting'), false);

    const status = await getLocalProxyStatus();
    assert.equal(status.active, false);
    assert.equal(status.isExtensionApi, true);
    assert.equal(status.permissionGranted, false);

    const enabled = await enableLocalDpiProxy('SOCKS5', 1080);
    assert.equal(enabled.ok, false);
    assert.equal(enabled.active, false);
    assert.equal(enabled.permissionDenied, true);

    const disabled = await disableLocalDpiProxy();
    assert.equal(disabled.ok, true);
    assert.equal(disabled.active, false);
  } finally {
    g.chrome = prevChrome;
  }

  // Radio click beacon must NOT fire unless explicitly opted in
  let fetchCalled = false;
  const beaconSent = await registerStationClick('12345678-1234-1234-1234-1234567890ab', {
    fetchImpl: (async () => {
      fetchCalled = true;
      return new Response('{}', { status: 200 });
    }) as typeof fetch,
  });
  assert.equal(beaconSent, false);
  assert.equal(fetchCalled, false);
});

test('F-10: import size cap (10 MB), prototype pollution rejection, and localized fileTooLargeError in all 7 locales', async () => {
  const { MAX_IMPORT_FILE_BYTES, parseImportFileContent, parseJsonImportBundle } = await import(
    '../import/importers'
  );
  const { parseAndSanitizeAppState } = await import('../platform/storage');
  const { getDictionary, SUPPORTED_LANGUAGES } = await import('../i18n');

  assert.equal(MAX_IMPORT_FILE_BYTES, 10 * 1024 * 1024);
  assert.equal(
    parseImportFileContent('x'.repeat(MAX_IMPORT_FILE_BYTES + 1), 'oversized.json'),
    null
  );

  // Prototype pollution attempt via JSON.parse in portable backup & JSON import
  const maliciousJson =
    '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"prototype":{"polluted":true},"bookmarks":[]}';
  const portableRes = parseAndSanitizeAppState(maliciousJson);
  assert.equal(portableRes, null);
  assert.equal(parseJsonImportBundle(maliciousJson), null);
  assert.equal(({} as Record<string, unknown>).polluted, undefined);

  // Pre-FileReader size check present in both import modals
  const root = process.cwd();
  const settingsSrc = fs.readFileSync(
    path.resolve(root, 'src/components/settings/SettingsModal.tsx'),
    'utf8'
  );
  const migrationSrc = fs.readFileSync(
    path.resolve(root, 'src/components/import/MigrationModal.tsx'),
    'utf8'
  );
  assert.ok(settingsSrc.includes('file.size > MAX_IMPORT_FILE_BYTES'));
  assert.ok(migrationSrc.includes('file.size > MAX_IMPORT_FILE_BYTES'));
  assert.ok(
    settingsSrc.indexOf('file.size > MAX_IMPORT_FILE_BYTES') <
      settingsSrc.indexOf('reader.readAsText')
  );
  assert.ok(
    migrationSrc.indexOf('file.size > MAX_IMPORT_FILE_BYTES') <
      migrationSrc.indexOf('reader.readAsText')
  );

  for (const lang of SUPPORTED_LANGUAGES) {
    const dict = getDictionary(lang.code);
    assert.ok(
      typeof dict.migration.fileTooLargeError === 'string' &&
        dict.migration.fileTooLargeError.length > 0,
      `Missing migration.fileTooLargeError for ${lang.code}`
    );
  }
});

test('F-12: strict tab switcher sender verification & positive integer tabId enforcement', async () => {
  const { isValidTabId } = await import('../background/mru');
  const { isAuthorizedTabSwitcherSender } = await import('../background/senderAuth');

  assert.equal(isValidTabId(1), true);
  assert.equal(isValidTabId(42), true);
  assert.equal(isValidTabId(0), false);
  assert.equal(isValidTabId(-1), false);
  assert.equal(isValidTabId(1.5), false);
  assert.equal(isValidTabId(Number.NaN), false);
  assert.equal(isValidTabId('12'), false);

  const runtimeId = 'nexus-ext-id';
  const extRoot = 'chrome-extension://nexus-ext-id/';

  // Extension New Tab / popup senders allowed
  assert.equal(
    isAuthorizedTabSwitcherSender(
      {
        id: runtimeId,
        tab: { id: 10, url: 'chrome-extension://nexus-ext-id/index.html' },
        url: 'chrome-extension://nexus-ext-id/index.html',
      },
      runtimeId,
      extRoot
    ),
    true
  );

  // Injected content script on regular http/https page with positive tab.id allowed
  assert.equal(
    isAuthorizedTabSwitcherSender(
      {
        id: runtimeId,
        tab: { id: 15, url: 'https://example.com/article' },
        url: 'https://example.com/article',
      },
      runtimeId,
      extRoot
    ),
    true
  );

  // Blocked: missing runtimeId, foreign extension ID, chrome:// scheme, invalid tab.id <= 0
  assert.equal(
    isAuthorizedTabSwitcherSender(
      { id: runtimeId, tab: { id: 15, url: 'https://example.com/' }, url: 'https://example.com/' },
      undefined,
      extRoot
    ),
    false
  );
  assert.equal(
    isAuthorizedTabSwitcherSender(
      { id: 'evil-ext', tab: { id: 15, url: 'https://example.com/' }, url: 'https://example.com/' },
      runtimeId,
      extRoot
    ),
    false
  );
  assert.equal(
    isAuthorizedTabSwitcherSender(
      { id: runtimeId, tab: { id: 15, url: 'chrome://settings/' }, url: 'chrome://settings/' },
      runtimeId,
      extRoot
    ),
    false
  );
  assert.equal(
    isAuthorizedTabSwitcherSender(
      { id: runtimeId, tab: { id: 0, url: 'https://example.com/' }, url: 'https://example.com/' },
      runtimeId,
      extRoot
    ),
    false
  );

  const root = process.cwd();
  const bgSrc = fs.readFileSync(path.resolve(root, 'src/background/index.ts'), 'utf8');
  const switcherSrc = fs.readFileSync(path.resolve(root, 'src/content/tabSwitcher.ts'), 'utf8');
  assert.ok(bgSrc.includes('isTabSwitcherSender()'));
  assert.ok(switcherSrc.includes('isPositiveTabId(tab.id)'));
});

test('F-13: VideoLoaderController starts Chrome download history entries in downloading state and transitions on completion', async () => {
  const { VideoLoaderController } = await import('../background/videoLoaderController');

  let changeListener:
    | ((delta: { id: number; state?: { current?: string }; error?: { current?: string } }) => void)
    | undefined;
  let mockDlState: 'in_progress' | 'complete' = 'in_progress';
  const controller = new VideoLoaderController({
    fetchImpl: (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.startsWith('http://127.0.0.1:8765/')) {
        throw new Error('helper offline');
      }
      if ((init?.method || 'GET').toUpperCase() === 'HEAD') {
        return new Response(null, {
          status: 200,
          headers: { 'content-type': 'video/mp4', 'content-length': '123456' },
        });
      }
      return new Response('fake-video', { status: 200, headers: { 'content-type': 'video/mp4' } });
    }) as typeof fetch,
    downloads: {
      download: (_opts, cb) => {
        cb?.(707);
      },
      search: (_query, cb) => {
        cb?.([
          {
            id: 707,
            state: mockDlState,
            bytesReceived: mockDlState === 'complete' ? 123456 : 1024,
            totalBytes: 123456,
          },
        ]);
      },
      onChanged: {
        addListener: (listener) => {
          changeListener = listener;
        },
      },
    },
  });

  const started = await controller.resolveAndDownload({
    url: 'https://cdn.example.com/sample-clip.mp4',
  });
  assert.equal(started.phase, 'downloading');
  assert.equal(started.history[0]?.downloadId, 707);
  assert.equal(started.history[0]?.state, 'downloading');

  mockDlState = 'complete';
  changeListener?.({ id: 707, state: { current: 'complete' } });
  await new Promise((r) => setTimeout(r, 20));
  const finished = await controller.getStatus();
  assert.equal(finished.phase, 'completed');
  assert.equal(finished.history[0]?.state, 'done');
});

test('F-09, F-14, F-16 & user-gesture audit: redirect validation, octal/hex hosts, clean deps, and split bundles < 500 kB', async () => {
  const { isPublicHttpHostname } = await import('./radioUrl');
  const { sanitizeLogoUrl } = await import('../services/radioLogoEngine');

  // Non-canonical numeric/octal/hex/zone IP hostnames blocked
  assert.equal(isPublicHttpHostname('2130706433'), false);
  assert.equal(isPublicHttpHostname('0177.0.0.1'), false);
  assert.equal(isPublicHttpHostname('0x7f.0.0.1'), false);
  assert.equal(isPublicHttpHostname('[fe80::1%eth0]'), false);
  assert.equal(sanitizeLogoUrl('https://0177.0.0.1/logo.png'), '');
  assert.equal(sanitizeLogoUrl('https://01.example.com/logo.png'), 'https://01.example.com/logo.png');

  const root = process.cwd();
  const logoEngineSrc = fs.readFileSync(
    path.resolve(root, 'src/services/radioLogoEngine.ts'),
    'utf8'
  );
  const newImgCount = (logoEngineSrc.match(/new Image\(\)/g) || []).length;
  const noRefImgCount = (logoEngineSrc.match(/img\.referrerPolicy = 'no-referrer'/g) || []).length;
  assert.ok(newImgCount >= 2 && newImgCount === noRefImgCount);
  assert.ok(logoEngineSrc.includes('res.url && !sanitizeLogoUrl(res.url)'));

  // Gesture-preserving permission calls (no async await before chrome.permissions.request)
  const dpiSrc = fs.readFileSync(
    path.resolve(root, 'src/components/layout/DpiToggleButton.tsx'),
    'utf8'
  );
  const toggleSection = dpiSrc.slice(dpiSrc.indexOf('const handleToggle'));
  assert.equal(toggleSection.includes('await hasProxyPermission()'), false);
  const vlSvcSrc = fs.readFileSync(
    path.resolve(root, 'src/services/videoLoaderService.ts'),
    'utf8'
  );
  assert.equal(vlSvcSrc.includes("runPermissionsCall('contains'"), false);

  // F-14: package cleanup & zero bun.lock
  const pkg = JSON.parse(fs.readFileSync(path.resolve(root, 'package.json'), 'utf8')) as {
    name?: string;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  assert.equal(pkg.name, 'nexustab');
  assert.equal(pkg.dependencies?.express, undefined);
  assert.equal(pkg.dependencies?.dotenv, undefined);
  assert.equal(pkg.devDependencies?.['@types/express'], undefined);
  assert.equal(fs.existsSync(path.resolve(root, 'bun.lock')), false);

  // F-16: App.tsx lazy chunks + all JS chunks in extension/assets/ < 500 kB
  const appSrc = fs.readFileSync(path.resolve(root, 'src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('SettingsModal = lazy('));
  assert.ok(appSrc.includes('MigrationModal = lazy('));
  assert.ok(appSrc.includes('VideoLoaderWidget = lazy('));
  assert.ok(appSrc.includes('NexusRadio = lazy('));

  const extAssetsDir = path.resolve(root, 'extension/assets');
  const jsChunks = fs.readdirSync(extAssetsDir).filter((f) => f.endsWith('.js'));
  assert.ok(jsChunks.some((f) => f.startsWith('SettingsModal-')));
  assert.ok(jsChunks.some((f) => f.startsWith('VideoLoaderWidget-')));
  assert.ok(jsChunks.some((f) => f.startsWith('NexusRadio-')));
  for (const file of jsChunks) {
    const size = fs.statSync(path.join(extAssetsDir, file)).size;
    assert.ok(
      size < 500 * 1024,
      `Expected chunk ${file} to stay below 500 kB, got ${size} bytes`
    );
  }
});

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
  assert.ok((manifest.optional_permissions ?? []).includes('downloads'));
  assert.ok((manifest.optional_permissions ?? []).includes('bookmarks'));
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
});

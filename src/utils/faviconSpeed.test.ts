import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  buildFaviconCascade,
  evictCachedFallbackFavicon,
  evictCachedFaviconUrl,
  FAVICON_FALLBACK_CACHE_TTL_MS,
  getCachedFallbackFavicon,
  getFaviconSourceTimeoutMs,
  isLikelyDdgGenericPlaceholder,
  isLikelyGoogleGenericGlobe,
  isPrivateOrLocalHostname,
  isProvisionalLocalFavicon,
  LowResFaviconCandidate,
  selectBetterLowResCandidate,
  setCachedFallbackFavicon,
  setCachedFaviconUrl,
  shouldUpgradeFaviconSource,
} from './favicon';

test('getFaviconSourceTimeoutMs returns crisp bounded timeouts for every provider', () => {
  assert.equal(getFaviconSourceTimeoutMs('chrome-ext'), 1200);
  assert.equal(getFaviconSourceTimeoutMs('apple-touch-icon'), 2500);
  assert.equal(getFaviconSourceTimeoutMs('origin-ico'), 2500);
  assert.equal(getFaviconSourceTimeoutMs('cached'), 3000);
  assert.equal(getFaviconSourceTimeoutMs('ddg'), 3000);
  assert.equal(getFaviconSourceTimeoutMs('google'), 4500);
  assert.equal(getFaviconSourceTimeoutMs('custom'), 4500);
  assert.ok(getFaviconSourceTimeoutMs(undefined) > 0 && getFaviconSourceTimeoutMs(undefined) <= 4500);
});

test('isLikelyDdgGenericPlaceholder filters DuckDuckGo 48x48 404 grey arrow without blocking real icons', () => {
  assert.equal(
    isLikelyDdgGenericPlaceholder('https://icons.duckduckgo.com/ip3/missing.invalid.ico', 48, 48),
    true
  );
  assert.equal(
    isLikelyDdgGenericPlaceholder('https://icons.duckduckgo.com/ip3/trophymanager.com.ico', 16, 16),
    false
  );
  assert.equal(
    isLikelyDdgGenericPlaceholder('https://icons.duckduckgo.com/ip3/trophymanager.com.ico', 32, 32),
    false
  );
  assert.equal(
    isLikelyDdgGenericPlaceholder('https://example.com/favicon.ico', 48, 48),
    false
  );
});

test('isLikelyGoogleGenericGlobe identifies Google S2 16x16 generic globes without false positives', () => {
  assert.equal(
    isLikelyGoogleGenericGlobe(
      'https://www.google.com/s2/favicons?domain=trophymanager.com&sz=256',
      16,
      16
    ),
    true
  );
  // Real 32x32 or 128x128 Google S2 icons are NOT generic globes
  assert.equal(
    isLikelyGoogleGenericGlobe(
      'https://www.google.com/s2/favicons?domain=trophymanager.com&sz=256',
      32,
      32
    ),
    false
  );
  // Real 16x16 origin or DuckDuckGo icons are NOT Google generic globes
  assert.equal(
    isLikelyGoogleGenericGlobe('https://icons.duckduckgo.com/ip3/trophymanager.com.ico', 16, 16),
    false
  );
  assert.equal(
    isLikelyGoogleGenericGlobe('https://trophymanager.com/favicon.ico', 16, 16),
    false
  );
});

test('selectBetterLowResCandidate strictly prefers real site icons over Google 16x16 generic globe', () => {
  const googleGlobe: LowResFaviconCandidate = {
    url: 'https://www.google.com/s2/favicons?domain=trophymanager.com&sz=256',
    kind: 'google',
    area: 16 * 16,
    isTiny: true,
    naturalWidth: 16,
    naturalHeight: 16,
  };
  const ddgReal16: LowResFaviconCandidate = {
    url: 'https://icons.duckduckgo.com/ip3/trophymanager.com.ico',
    kind: 'ddg',
    area: 16 * 16,
    isTiny: true,
    naturalWidth: 16,
    naturalHeight: 16,
  };
  const originReal32: LowResFaviconCandidate = {
    url: 'https://trophymanager.com/favicon.ico',
    kind: 'origin-ico',
    area: 32 * 32,
    isTiny: false,
    naturalWidth: 32,
    naturalHeight: 32,
  };

  // Even an equal-size 16x16 real icon beats Google's generic grey globe
  assert.equal(selectBetterLowResCandidate(googleGlobe, ddgReal16), ddgReal16);
  // Google globe never replaces a real icon
  assert.equal(selectBetterLowResCandidate(ddgReal16, googleGlobe), ddgReal16);
  // Larger real icon beats smaller real icon
  assert.equal(selectBetterLowResCandidate(ddgReal16, originReal32), originReal32);
  assert.equal(selectBetterLowResCandidate(originReal32, ddgReal16), originReal32);
});

test('24h fallback favicon cache validates URLs, enforces TTL & prototype guards, and evicts cleanly', () => {
  const baseNow = 1_750_000_000_000;
  const host = 'trophymanager-test.example';

  // Reject unsafe protocols and prototype pollution keys
  setCachedFallbackFavicon(
    host,
    { url: 'javascript:alert(1)', kind: 'ddg', w: 32, h: 32 },
    baseNow
  );
  assert.equal(getCachedFallbackFavicon(host, baseNow), null);

  setCachedFallbackFavicon(
    '__proto__',
    { url: 'https://icons.duckduckgo.com/ip3/evil.ico', kind: 'ddg', w: 32, h: 32 },
    baseNow
  );
  assert.equal(getCachedFallbackFavicon('__proto__', baseNow), null);

  // Accept valid fallback icon and return while fresh
  const ddgUrl = 'https://icons.duckduckgo.com/ip3/trophymanager.com.ico';
  setCachedFallbackFavicon(
    host,
    { url: ddgUrl, kind: 'ddg', w: 32, h: 32 },
    baseNow
  );
  const fresh = getCachedFallbackFavicon(host, baseNow + 1000);
  assert.ok(fresh);
  assert.equal(fresh.url, ddgUrl);
  assert.equal(fresh.kind, 'ddg');
  assert.equal(fresh.w, 32);
  assert.equal(fresh.h, 32);

  // Evict only when URL matches (or unspecified)
  evictCachedFallbackFavicon(host, 'https://other.example/icon.ico');
  assert.ok(getCachedFallbackFavicon(host, baseNow + 1000));
  evictCachedFallbackFavicon(host, ddgUrl);
  assert.equal(getCachedFallbackFavicon(host, baseNow + 1000), null);

  // Expire cleanly after 24h TTL
  setCachedFallbackFavicon(
    host,
    { url: ddgUrl, kind: 'ddg', w: 32, h: 32 },
    baseNow
  );
  assert.equal(
    getCachedFallbackFavicon(host, baseNow + FAVICON_FALLBACK_CACHE_TTL_MS + 1),
    null
  );
});

test('CSS and SiteFavicon contracts keep monograms centered and prevent infinite loading stalls', () => {
  const macosCss = fs.readFileSync('src/styles/macos.css', 'utf8');
  assert.ok(
    macosCss.includes('.uniform-icon-squircle > img:not(.absolute)'),
    'macos.css must not override position: absolute on hidden loading images inside .uniform-icon-squircle'
  );
  assert.ok(
    macosCss.includes('.uniform-icon-squircle > span:not(.absolute)'),
    'macos.css must not override position: absolute on centered monogram spans inside .uniform-icon-squircle'
  );

  const siteFaviconSrc = fs.readFileSync('src/components/speeddial/SiteFavicon.tsx', 'utf8');
  assert.ok(
    siteFaviconSrc.includes('useLayoutEffect('),
    'SiteFavicon must check img.complete synchronously before paint'
  );
  assert.ok(
    siteFaviconSrc.includes('getFaviconSourceTimeoutMs('),
    'SiteFavicon must bound per-source image probes with timeouts'
  );
  assert.ok(
    siteFaviconSrc.includes('getCachedFallbackFavicon('),
    'SiteFavicon must hydrate from 24h fallback cache for instant reload/new-tab paint'
  );
  assert.ok(
    siteFaviconSrc.includes('decoding="sync"'),
    'SiteFavicon should decode cached icons synchronously to avoid monogram flash'
  );
  assert.ok(
    siteFaviconSrc.includes('absolute inset-0 flex items-center justify-center'),
    'Loading monogram span must be strictly centered inside the squircle'
  );
});

test('buildFaviconCascade prioritizes local chrome-ext _favicon in extension runtime and isolates private/localhost hostnames', () => {
  const g = globalThis as unknown as {
    chrome?: { runtime?: { getURL?: (p: string) => string } };
  };
  const prevChrome = g.chrome;
  try {
    g.chrome = {
      runtime: {
        getURL: (p: string) => `chrome-extension://ext-id-123${p}`,
      },
    };

    const extCascade = buildFaviconCascade({
      url: 'https://github.com/trending',
      isExtensionRuntime: true,
    });
    assert.equal(extCascade[0]?.kind, 'chrome-ext');
    assert.ok(extCascade[0]?.url.startsWith('chrome-extension://ext-id-123/_favicon/?'));

    // Private/localhost targets must never leak to google.com or duckduckgo.com
    assert.equal(isPrivateOrLocalHostname('localhost'), true);
    assert.equal(isPrivateOrLocalHostname('192.168.1.10'), true);
    assert.equal(isPrivateOrLocalHostname('nas.local'), true);
    assert.equal(isPrivateOrLocalHostname('github.com'), false);

    const localCascade = buildFaviconCascade({
      url: 'http://192.168.1.1:8080/admin',
      isExtensionRuntime: true,
    });
    assert.equal(localCascade.length, 1);
    assert.equal(localCascade[0]?.kind, 'chrome-ext');
    assert.equal(
      localCascade.some((s) => s.kind === 'google' || s.kind === 'ddg'),
      false
    );
  } finally {
    g.chrome = prevChrome;
  }
});

test('chrome-ext _favicon is treated as provisional even at 128x128 and upgraded by verified HD PNG sources', () => {
  assert.equal(isProvisionalLocalFavicon('chrome-ext'), true);
  assert.equal(isProvisionalLocalFavicon('google'), false);
  assert.equal(isProvisionalLocalFavicon('apple-touch-icon'), false);
  assert.equal(isProvisionalLocalFavicon('cached'), false);
  assert.equal(isProvisionalLocalFavicon('custom'), false);

  // Even when Chromium upscales a 32x32 tab icon to 128x128, SiteFavicon must upgrade it
  assert.equal(
    shouldUpgradeFaviconSource({
      kind: 'chrome-ext',
      naturalWidth: 128,
      naturalHeight: 128,
    }),
    true
  );
  // Crisp HD PNG from Google S2 / apple-touch-icon stops upgrading
  assert.equal(
    shouldUpgradeFaviconSource({
      kind: 'google',
      naturalWidth: 256,
      naturalHeight: 256,
    }),
    false
  );
  assert.equal(
    shouldUpgradeFaviconSource({
      kind: 'apple-touch-icon',
      naturalWidth: 180,
      naturalHeight: 180,
    }),
    false
  );
  // Low-res Google S2 (e.g. music.yandex.ru returning 48x48) continues to apple-touch-icon.png (180x180)
  assert.equal(
    shouldUpgradeFaviconSource({
      kind: 'google',
      naturalWidth: 48,
      naturalHeight: 48,
    }),
    true
  );
  // Custom uploaded icons are never overwritten
  assert.equal(
    shouldUpgradeFaviconSource({
      kind: 'custom',
      naturalWidth: 32,
      naturalHeight: 32,
    }),
    false
  );

  // Once a verified HD PNG is cached for a public domain, it renders before chrome-ext on repeat visits
  const g = globalThis as unknown as {
    chrome?: { runtime?: { getURL?: (p: string) => string } };
  };
  const prevChrome = g.chrome;
  const host = 'hd-upgrade-check.example';
  const hdPngUrl = 'https://hd-upgrade-check.example/apple-touch-icon.png';
  try {
    g.chrome = {
      runtime: {
        getURL: (p: string) => `chrome-extension://ext-id-123${p}`,
      },
    };
    setCachedFaviconUrl(host, hdPngUrl);
    const repeatCascade = buildFaviconCascade({
      url: `https://${host}/`,
      isExtensionRuntime: true,
    });
    assert.equal(repeatCascade[0]?.kind, 'cached');
    assert.equal(repeatCascade[0]?.url, hdPngUrl);
    assert.equal(repeatCascade[1]?.kind, 'chrome-ext');
  } finally {
    evictCachedFaviconUrl(host, hdPngUrl);
    g.chrome = prevChrome;
  }

  const siteFaviconSrc = fs.readFileSync('src/components/speeddial/SiteFavicon.tsx', 'utf8');
  assert.ok(siteFaviconSrc.includes('shouldUpgradeFaviconSource('));
  assert.ok(siteFaviconSrc.includes('!isProvisionalLocalFavicon('));
});


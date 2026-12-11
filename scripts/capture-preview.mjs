import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DOCS_DIR = path.join(ROOT_DIR, 'docs');
const PNG_OUTPUT_PATH = path.join(DOCS_DIR, 'preview.png');
const SVG_OUTPUT_PATH = path.join(DOCS_DIR, 'preview.svg');
const VIEWPORT = { width: 1440, height: 900 };

/**
 * Deterministic showcase state seeded into localStorage before capturing the screenshot.
 */
export function buildDemoStoragePayload() {
  const now = Date.now();
  const state = {
    version: 3,
    updatedAt: now,
    settings: {
      theme: 'macos-dark',
      accentColor: 'theme',
      customAccentColor: '#38bdf8',
      syncWallpaperWithTheme: true,
      desktopTextColorMode: 'auto',
      wallpaperType: 'gradient',
      wallpaperId: 'sequoia-twilight',
      solidColor: '#0f172a',
      wallpaperFit: 'contain-blur',
      wallpaperPositionX: 50,
      wallpaperPositionY: 50,
      wallpaperBlur: 0,
      wallpaperDim: 15,
      tileSize: 'medium',
      iconBackdropMode: 'borderless',
      columns: 5,
      gridGap: 24,
      panelOpacity: 0.74,
      animationsEnabled: false,
      showLogo: true,
      showSearchBar: true,
      defaultSearchEngine: 'google',
      openInNewTab: true,
      switchToExistingTabForMessengers: true,
      switchToExistingTabForBookmarks: false,
      autoFocusSearch: false,
      showTabManagerButton: true,
      refreshIntervalMinutes: 15,
      strictOfflineMode: true,
      showDpiButton: true,
      dpiProxyProtocol: 'SOCKS5',
      dpiProxyPort: 1080,
      language: 'ru',
    },
    activeWorkspaceId: 'ws-main',
    workspaces: [
      {
        id: 'ws-main',
        name: 'Главная',
        icon: 'compass',
        items: [
          {
            id: 'bm-google',
            type: 'bookmark',
            title: 'Google',
            url: 'https://www.google.com',
            brandColor: '#4285F4',
          },
          {
            id: 'bm-youtube',
            type: 'bookmark',
            title: 'YouTube',
            url: 'https://www.youtube.com',
            brandColor: '#FF0000',
          },
          {
            id: 'bm-github',
            type: 'bookmark',
            title: 'GitHub',
            url: 'https://github.com',
            brandColor: '#3B82F6',
          },
          {
            id: 'bm-telegram',
            type: 'bookmark',
            title: 'Telegram Web',
            url: 'https://web.telegram.org',
            brandColor: '#24A1DE',
          },
          {
            id: 'folder-work',
            type: 'folder',
            title: 'Работа',
            children: [
              {
                id: 'bm-linear',
                type: 'bookmark',
                title: 'Linear',
                url: 'https://linear.app',
                brandColor: '#5E6AD2',
              },
              {
                id: 'bm-vercel',
                type: 'bookmark',
                title: 'Vercel',
                url: 'https://vercel.com',
                brandColor: '#18181B',
              },
              {
                id: 'bm-figma',
                type: 'bookmark',
                title: 'Figma',
                url: 'https://www.figma.com',
                brandColor: '#F24E1E',
              },
              {
                id: 'bm-mdn',
                type: 'bookmark',
                title: 'MDN Docs',
                url: 'https://developer.mozilla.org',
                brandColor: '#0284C7',
              },
            ],
          },
          {
            id: 'bm-chatgpt',
            type: 'bookmark',
            title: 'ChatGPT',
            url: 'https://chatgpt.com',
            brandColor: '#10A37F',
          },
          {
            id: 'bm-notion',
            type: 'bookmark',
            title: 'Notion',
            url: 'https://www.notion.so',
            brandColor: '#6366F1',
          },
          {
            id: 'bm-habr',
            type: 'bookmark',
            title: 'Хабр',
            url: 'https://habr.com',
            brandColor: '#0EA5E9',
          },
          {
            id: 'bm-wikipedia',
            type: 'bookmark',
            title: 'Википедия',
            url: 'https://ru.wikipedia.org',
            brandColor: '#3366CC',
          },
        ],
      },
      {
        id: 'ws-work',
        name: 'Работа',
        icon: 'briefcase',
        items: [],
      },
      {
        id: 'ws-media',
        name: 'Медиа',
        icon: 'film',
        items: [],
      },
    ],
    widgets: {
      enabled: {
        search: true,
        weather: true,
        calculator: false,
        notes: false,
        currency: false,
      },
      opacity: 0.78,
      weather: {
        city: 'Москва',
        country: 'Россия',
        countryCode: 'RU',
        latitude: 55.7558,
        longitude: 37.6173,
        unit: 'C',
        useGeolocation: false,
        displayMode: 'full',
        position: { xPct: 79.444, yPct: 8.444, isManualPosition: true },
        savedLocations: [
          {
            id: 'loc-moscow',
            city: 'Москва',
            admin1: 'Москва',
            country: 'Россия',
            countryCode: 'RU',
            latitude: 55.7558,
            longitude: 37.6173,
          },
        ],
      },
      notes: [],
      calculatorHistory: [],
      currency: {
        baseCurrency: 'USD',
        trackedSymbols: ['EUR', 'RUB', 'CNY', 'BTC', 'ETH'],
        defaultAmount: 100,
      },
      positions: {
        weather: { xPct: 79.444, yPct: 8.444, isManualPosition: true },
      },
    },
    messengerDock: {
      showDock: true,
      dockSize: 'normal',
      items: [
        {
          id: 'msg-whatsapp',
          title: 'WhatsApp',
          url: 'https://web.whatsapp.com/',
          enabled: true,
          iconMode: 'svg',
          svgIconId: 'whatsapp',
          bgMode: 'solid',
          bgColor: '#25D366',
          symbolColorMode: 'white',
          symbolColor: '#FFFFFF',
          isPreset: true,
          presetKey: 'whatsapp',
        },
        {
          id: 'msg-wechat',
          title: 'WeChat',
          url: 'https://web.wechat.com/',
          enabled: true,
          iconMode: 'svg',
          svgIconId: 'wechat',
          bgMode: 'solid',
          bgColor: '#07C160',
          symbolColorMode: 'white',
          symbolColor: '#FFFFFF',
          isPreset: true,
          presetKey: 'wechat',
        },
        {
          id: 'msg-telegram',
          title: 'Telegram',
          url: 'https://web.telegram.org/',
          enabled: true,
          iconMode: 'svg',
          svgIconId: 'telegram',
          bgMode: 'solid',
          bgColor: '#2AABEE',
          symbolColorMode: 'white',
          symbolColor: '#FFFFFF',
          isPreset: true,
          presetKey: 'telegram',
        },
        {
          id: 'msg-max',
          title: 'MAX',
          url: 'https://web.max.ru/',
          enabled: true,
          iconMode: 'svg',
          svgIconId: 'max',
          bgMode: 'solid',
          bgColor: '#5B5BFF',
          symbolColorMode: 'white',
          symbolColor: '#FFFFFF',
          isPreset: true,
          presetKey: 'max',
        },
      ],
    },
  };

  const weatherCache = {
    city: 'Москва',
    country: 'Россия',
    countryCode: 'RU',
    tempC: 18,
    feelsLikeC: 17,
    windSpeedMs: 3.4,
    precipitationMm: 0.0,
    category: 'partly-cloudy',
    provider: 'MET.no',
    updatedAt: '12:00',
    timestamp: now,
  };

  return { state, weatherCache };
}

async function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      const port = typeof addr === 'object' && addr ? addr.port : 4173;
      server.close(() => resolve(port));
    });
  });
}

function ensureBuiltDist() {
  const distIndex = path.join(ROOT_DIR, 'dist', 'index.html');
  if (fs.existsSync(distIndex) && !process.argv.includes('--rebuild')) {
    return;
  }
  console.log('Building production dist/ bundle...');
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  execFileSync(npmCmd, ['run', 'build'], { cwd: ROOT_DIR, stdio: 'inherit' });
}

async function waitForHttpOk(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Retry until ready
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for preview server at ${url}`);
}

async function startVitePreview() {
  const port = await getFreePort();
  const viteBin = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
  if (!fs.existsSync(viteBin)) {
    throw new Error('vite binary not found in node_modules');
  }

  const child = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { cwd: ROOT_DIR, stdio: ['ignore', 'pipe', 'pipe'] }
  );

  const url = `http://127.0.0.1:${port}/`;
  await waitForHttpOk(url, 15000);
  return {
    url,
    stop: async () => {
      if (!child.killed) {
        child.kill('SIGTERM');
        await new Promise((r) => setTimeout(r, 200));
        if (!child.killed) child.kill('SIGKILL');
      }
    },
  };
}

function findBrowserExecutable() {
  const envBin = process.env.CHROME_BIN || process.env.CHROMIUM_BIN;
  if (envBin && fs.existsSync(envBin)) {
    return envBin;
  }

  const knownPaths = [
    '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ];

  for (const candidate of knownPaths) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  for (const cmd of ['chromium', 'chromium-browser', 'google-chrome', 'chrome']) {
    const res = spawnSync('which', [cmd], { encoding: 'utf8' });
    if (res.status === 0 && res.stdout.trim()) {
      return res.stdout.trim();
    }
  }

  return null;
}

class SimpleCdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve());
      this.ws.addEventListener('error', (err) => reject(err));
      this.ws.addEventListener('message', (event) => {
        const msg = JSON.parse(String(event.data));
        if (typeof msg.id === 'number') {
          const entry = this.pending.get(msg.id);
          if (entry) {
            this.pending.delete(msg.id);
            if (msg.error) {
              entry.reject(new Error(msg.error.message || 'CDP error'));
            } else {
              entry.resolve(msg.result);
            }
          }
        } else if (msg.method) {
          const set = this.listeners.get(msg.method);
          if (set) {
            for (const fn of set) fn(msg.params);
          }
        }
      });
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, fn) {
    if (!this.listeners.has(method)) {
      this.listeners.set(method, new Set());
    }
    this.listeners.get(method).add(fn);
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // Ignore
    }
  }
}

async function fetchJson(url) {
  return new Promise((resolve, reject) => {
    http
      .get(url, (res) => {
        let raw = '';
        res.on('data', (chunk) => {
          raw += chunk;
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(raw));
          } catch (e) {
            reject(e);
          }
        });
      })
      .on('error', reject);
  });
}

async function captureWithHeadlessCdp(previewUrl) {
  if (typeof WebSocket !== 'function') {
    throw new Error('Native WebSocket unavailable in this Node runtime');
  }
  const browserPath = findBrowserExecutable();
  if (!browserPath) {
    throw new Error('No headless Chromium/Chrome binary found');
  }

  const userDataDir = fs.mkdtempSync(path.join('/tmp', 'nexus-cdp-'));
  const chromeProc = spawn(
    browserPath,
    [
      '--headless',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      `--window-size=${VIEWPORT.width},${VIEWPORT.height}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  let cdp = null;
  try {
    const wsEndpoint = await new Promise((resolve, reject) => {
      let buffer = '';
      const timer = setTimeout(
        () => reject(new Error('Timed out waiting for DevTools WebSocket URL')),
        10000
      );
      const onData = (chunk) => {
        buffer += chunk.toString('utf8');
        const match = buffer.match(/DevTools listening on (ws:\/\/[^\s]+)/);
        if (match) {
          clearTimeout(timer);
          resolve(match[1]);
        }
      };
      chromeProc.stderr.on('data', onData);
      chromeProc.stdout.on('data', onData);
      chromeProc.once('exit', (code) => {
        clearTimeout(timer);
        reject(new Error(`Browser exited prematurely with code ${code}`));
      });
    });

    const parsedWs = new URL(wsEndpoint);
    const listUrl = `http://127.0.0.1:${parsedWs.port}/json/list`;
    let pageTarget = null;
    for (let i = 0; i < 20; i++) {
      const targets = await fetchJson(listUrl);
      pageTarget = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (pageTarget) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    if (!pageTarget) {
      throw new Error('Could not find CDP page target');
    }

    cdp = new SimpleCdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: VIEWPORT.width,
      height: VIEWPORT.height,
      deviceScaleFactor: 1,
      mobile: false,
    });

    const navigateAndWait = async (targetUrl) => {
      const loaded = new Promise((resolve) => {
        const handler = () => resolve();
        cdp.on('Page.loadEventFired', handler);
      });
      await cdp.send('Page.navigate', { url: targetUrl });
      await loaded;
    };

    await navigateAndWait(previewUrl);

    const { state, weatherCache } = buildDemoStoragePayload();
    const seedExpression = `(() => {
      localStorage.setItem('nexus_tab_state_v1', ${JSON.stringify(JSON.stringify(state))});
      localStorage.setItem('nexus_cache_weather_v4', ${JSON.stringify(JSON.stringify(weatherCache))});
      return true;
    })()`;
    await cdp.send('Runtime.evaluate', { expression: seedExpression });

    const reloaded = new Promise((resolve) => {
      cdp.on('Page.loadEventFired', () => resolve());
    });
    await cdp.send('Page.reload', { ignoreCache: true });
    await reloaded;

    // Wait for React widgets and fonts/layout to settle
    for (let i = 0; i < 30; i++) {
      const check = await cdp.send('Runtime.evaluate', {
        expression: `(() => {
          const w = document.querySelector('[data-testid="widget-card-weather"]');
          const d = document.querySelector('[data-testid="dpi-toggle-button"]');
          const m = document.querySelector('[data-testid="messenger-dock"]');
          return Boolean(w && d && m && w.getBoundingClientRect().width > 200);
        })()`,
        returnByValue: true,
      });
      if (check?.result?.value === true) break;
      await new Promise((r) => setTimeout(r, 150));
    }

    // Extra brief settle wait for paint & positioning
    await new Promise((r) => setTimeout(r, 350));

    const { data } = await cdp.send('Page.captureScreenshot', {
      format: 'png',
      fromSurface: true,
    });

    fs.mkdirSync(DOCS_DIR, { recursive: true });
    fs.writeFileSync(PNG_OUTPUT_PATH, Buffer.from(data, 'base64'));
    return 'cdp-headless-chromium';
  } finally {
    cdp?.close();
    if (!chromeProc.killed) {
      chromeProc.kill('SIGTERM');
      await new Promise((r) => setTimeout(r, 150));
      if (!chromeProc.killed) chromeProc.kill('SIGKILL');
    }
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
}

async function captureWithNodeLibrary(previewUrl) {
  const { state, weatherCache } = buildDemoStoragePayload();

  // Try Playwright / playwright-core
  for (const pkgName of ['playwright', 'playwright-core']) {
    try {
      const mod = await import(pkgName);
      const chromium = mod.chromium || mod.default?.chromium;
      if (!chromium) continue;
      const executablePath = findBrowserExecutable() || undefined;
      const browser = await chromium.launch({
        headless: true,
        ...(executablePath ? { executablePath } : {}),
        args: ['--no-sandbox', '--disable-gpu'],
      });
      try {
        const context = await browser.newContext({ viewport: VIEWPORT });
        const page = await context.newPage();
        await page.goto(previewUrl, { waitUntil: 'domcontentloaded' });
        await page.evaluate(
          ({ s, c }) => {
            localStorage.setItem('nexus_tab_state_v1', JSON.stringify(s));
            localStorage.setItem('nexus_cache_weather_v4', JSON.stringify(c));
          },
          { s: state, c: weatherCache }
        );
        await page.reload({ waitUntil: 'networkidle' });
        await page.waitForSelector('[data-testid="widget-card-weather"]');
        await page.waitForTimeout(350);
        fs.mkdirSync(DOCS_DIR, { recursive: true });
        await page.screenshot({ path: PNG_OUTPUT_PATH });
        return pkgName;
      } finally {
        await browser.close();
      }
    } catch {
      // Try next library
    }
  }

  // Try Puppeteer
  try {
    const mod = await import('puppeteer');
    const puppeteer = mod.default || mod;
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-gpu'],
      defaultViewport: VIEWPORT,
    });
    try {
      const page = await browser.newPage();
      await page.goto(previewUrl, { waitUntil: 'domcontentloaded' });
      await page.evaluate(
        (s, c) => {
          localStorage.setItem('nexus_tab_state_v1', JSON.stringify(s));
          localStorage.setItem('nexus_cache_weather_v4', JSON.stringify(c));
        },
        state,
        weatherCache
      );
      await page.reload({ waitUntil: 'networkidle' });
      await page.waitForSelector('[data-testid="widget-card-weather"]');
      await new Promise((r) => setTimeout(r, 350));
      fs.mkdirSync(DOCS_DIR, { recursive: true });
      await page.screenshot({ path: PNG_OUTPUT_PATH });
      return 'puppeteer';
    } finally {
      await browser.close();
    }
  } catch {
    // Fall through
  }

  return null;
}

/**
 * High-fidelity photorealistic vector desktop fallback (`docs/preview.svg`, 1440x900)
 * used when headless Chromium is unavailable in minimal cloud environments.
 */
export function buildPreviewSvgFallback() {
  const tiles = [
    { label: 'Google', short: 'GO', color: '#3B82F6', col: 0, row: 0, isFolder: false },
    { label: 'YouTube', short: 'YO', color: '#EF4444', col: 1, row: 0, isFolder: false },
    { label: 'GitHub', short: 'GI', color: '#2563EB', col: 2, row: 0, isFolder: false },
    { label: 'Telegram Web', short: 'TW', color: '#0EA5E9', col: 3, row: 0, isFolder: false },
    { label: 'Работа', short: '', color: '#6366F1', col: 4, row: 0, isFolder: true, mini: ['#6366F1', '#18181B', '#F97316', '#0284C7'] },
    { label: 'ChatGPT', short: 'CH', color: '#10B981', col: 0, row: 1, isFolder: false },
    { label: 'Notion', short: 'NO', color: '#64748B', col: 1, row: 1, isFolder: false },
    { label: 'Хабр', short: 'ХА', color: '#38BDF8', col: 2, row: 1, isFolder: false },
    { label: 'Википедия', short: 'ВИ', color: '#4F46E5', col: 3, row: 1, isFolder: false },
    { label: 'Медиа', short: '', color: '#8B5CF6', col: 4, row: 1, isFolder: true, mini: ['#22C55E', '#A855F7', '#F97316', '#EF4444'] },
  ];

  const startX = 418;
  const startY = 304;
  const tileSize = 86;
  const colStep = 128;
  const rowStep = 136;

  const tilesMarkup = tiles
    .map((tile) => {
      const x = startX + tile.col * colStep;
      const y = startY + tile.row * rowStep;
      if (tile.isFolder && tile.mini) {
        return `
    <g transform="translate(${x}, ${y})">
      <rect width="${tileSize}" height="${tileSize}" rx="22" fill="rgba(30,36,54,0.82)" stroke="rgba(255,255,255,0.20)" stroke-width="1.2" filter="url(#tileShadow)" />
      <rect x="13" y="13" width="26" height="26" rx="8" fill="${tile.mini[0]}" />
      <rect x="47" y="13" width="26" height="26" rx="8" fill="${tile.mini[1]}" stroke="rgba(255,255,255,0.18)" />
      <rect x="13" y="47" width="26" height="26" rx="8" fill="${tile.mini[2]}" />
      <rect x="47" y="47" width="26" height="26" rx="8" fill="${tile.mini[3]}" />
      <text x="${tileSize / 2}" y="${tileSize + 21}" text-anchor="middle" fill="#E2E8F0" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="12" font-weight="500">${tile.label}</text>
    </g>`;
      }
      return `
    <g transform="translate(${x}, ${y})">
      <rect width="${tileSize}" height="${tileSize}" rx="22" fill="rgba(24,30,46,0.82)" stroke="rgba(255,255,255,0.18)" stroke-width="1.2" filter="url(#tileShadow)" />
      <rect x="3" y="3" width="${tileSize - 6}" height="${tileSize - 6}" rx="20" fill="${tile.color}" fill-opacity="0.16" />
      <text x="${tileSize / 2}" y="52" text-anchor="middle" fill="#F8FAFC" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="24" font-weight="700" letter-spacing="-0.5">${tile.short}</text>
      <text x="${tileSize / 2}" y="${tileSize + 21}" text-anchor="middle" fill="#E2E8F0" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="12" font-weight="500">${tile.label}</text>
    </g>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1440" height="900" viewBox="0 0 1440 900" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bgMain" x1="0" y1="0" x2="1440" y2="900" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0D1B44" />
      <stop offset="50%" stop-color="#172554" />
      <stop offset="100%" stop-color="#090D1F" />
    </linearGradient>
    <radialGradient id="glowBlue" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(260 190) scale(520 420)">
      <stop offset="0%" stop-color="#3B82F6" stop-opacity="0.45" />
      <stop offset="100%" stop-color="#3B82F6" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="glowIndigo" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(1160 240) scale(560 440)">
      <stop offset="0%" stop-color="#6366F1" stop-opacity="0.38" />
      <stop offset="100%" stop-color="#6366F1" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="logoGrad" x1="0" y1="0" x2="28" y2="28" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#0B193D" />
      <stop offset="100%" stop-color="#1D4ED8" />
    </linearGradient>
    <linearGradient id="sunGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FDE047" />
      <stop offset="100%" stop-color="#F59E0B" />
    </linearGradient>
    <filter id="tileShadow" x="-15%" y="-15%" width="130%" height="145%">
      <feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#020617" flood-opacity="0.45" />
    </filter>
    <filter id="panelShadow" x="-10%" y="-15%" width="120%" height="145%">
      <feDropShadow dx="0" dy="16" stdDeviation="18" flood-color="#020617" flood-opacity="0.52" />
    </filter>
  </defs>

  <!-- Atmospheric Dark Wallpaper -->
  <rect width="1440" height="900" fill="url(#bgMain)" />
  <rect width="1440" height="900" fill="url(#glowBlue)" />
  <rect width="1440" height="900" fill="url(#glowIndigo)" />

  <!-- Top Header Left: Nexus Tab Brand Logo -->
  <g transform="translate(24, 22)">
    <rect width="30" height="30" rx="8" fill="url(#logoGrad)" stroke="rgba(255,255,255,0.22)" />
    <path d="M7 9C7 7.9 7.9 7 9 7H14C15.1 7 16 7.9 16 9V11H7V9Z" fill="#F8FAFC" />
    <path d="M16 9C16 7.9 16.9 7 18 7H21C22.1 7 23 7.9 23 9V11H16V9Z" fill="#1E3A8A" />
    <rect x="7" y="10.5" width="16" height="12.5" rx="3" fill="#F8FAFC" />
    <circle cx="9.8" cy="9.1" r="1.1" fill="#06D6F7" />
    <rect x="9.5" y="12.5" width="4.8" height="3.8" rx="1.2" fill="#06B6D4" />
    <rect x="15.7" y="12.5" width="4.8" height="3.8" rx="1.2" fill="#2563EB" />
    <rect x="9.5" y="17.3" width="4.8" height="3.8" rx="1.2" fill="#0D9488" />
    <rect x="15.7" y="17.3" width="4.8" height="3.8" rx="1.2" fill="#6366F1" />
    <text x="42" y="21" fill="#F8FAFC" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="16" font-weight="600">Nexus <tspan fill="#CBD5E1" font-weight="400">Tab</tspan></text>
  </g>

  <!-- Top-Center Frosted Search Bar -->
  <g transform="translate(389, 16)" filter="url(#panelShadow)">
    <rect width="662" height="46" rx="20" fill="rgba(24,28,42,0.78)" stroke="rgba(255,255,255,0.18)" stroke-width="1" />
    <rect x="14" y="10" width="96" height="26" rx="11" fill="rgba(255,255,255,0.08)" />
    <circle cx="29" cy="23" r="5" fill="#3B82F6" />
    <text x="41" y="27" fill="#F8FAFC" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="12" font-weight="600">Google</text>
    <circle cx="131" cy="22" r="5.5" stroke="#94A3B8" stroke-width="1.6" />
    <line x1="135.2" y1="26.2" x2="139" y2="30" stroke="#94A3B8" stroke-width="1.6" stroke-linecap="round" />
    <text x="150" y="27" fill="#94A3B8" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="13">Поиск в Google или фильтр по закладкам и вкладкам...</text>
  </g>

  <!-- Top-Right Action Controls -->
  <g transform="translate(1080, 18)">
    <rect width="128" height="38" rx="14" fill="rgba(24,28,42,0.75)" stroke="rgba(255,255,255,0.16)" />
    <text x="64" y="23" text-anchor="middle" fill="#F8FAFC" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="12" font-weight="500">Создать папку</text>
    <rect x="136" y="0" width="144" height="38" rx="14" fill="rgba(24,28,42,0.75)" stroke="rgba(255,255,255,0.16)" />
    <text x="208" y="23" text-anchor="middle" fill="#F8FAFC" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="12" font-weight="500">Открытые вкладки</text>
    <rect x="288" y="0" width="44" height="38" rx="14" fill="rgba(24,28,42,0.75)" stroke="rgba(255,255,255,0.16)" />
    <circle cx="310" cy="19" r="6" stroke="#F8FAFC" stroke-width="1.8" />
  </g>

  <!-- Workspace Pills Switcher -->
  <g transform="translate(558, 224)" filter="url(#tileShadow)">
    <rect width="324" height="38" rx="19" fill="rgba(20,24,38,0.76)" stroke="rgba(255,255,255,0.16)" />
    <rect x="5" y="5" width="90" height="28" rx="14" fill="#0A84FF" />
    <text x="50" y="23" text-anchor="middle" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="13" font-weight="600">Главная</text>
    <text x="142" y="23" text-anchor="middle" fill="#CBD5E1" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="13" font-weight="500">Работа</text>
    <text x="228" y="23" text-anchor="middle" fill="#CBD5E1" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="13" font-weight="500">Медиа</text>
    <text x="294" y="23" text-anchor="middle" fill="#94A3B8" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="16">+</text>
  </g>

  <!-- 10 Visual Bookmarks & Folders Grid -->
  ${tilesMarkup}

  <!-- Top-Right Transparent Weather Widget -->
  <g transform="translate(1144, 78)">
    <circle cx="14" cy="18" r="4" fill="#38BDF8" />
    <text x="26" y="22" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="16" font-weight="600">Москва</text>
    <text x="26" y="40" fill="#CBD5E1" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="11" font-weight="500">Россия · Переменная облачность</text>

    <!-- Sun & Cloud Scene -->
    <circle cx="42" cy="88" r="18" fill="url(#sunGrad)" />
    <path d="M22 108C15.5 108 10 102.5 10 96C10 90.2 14.2 85.4 19.7 84.4C22.2 76.2 29.9 70.5 39 70.5C50 70.5 59 79.3 59.3 90.3C64.4 91.2 68.3 95.7 68.3 101.1C68.3 106.8 63.7 108 58 108H22Z" fill="#F8FAFC" />

    <text x="86" y="102" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="38" font-weight="700">18°C</text>
    <text x="86" y="122" fill="#CBD5E1" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="12">Ощущается как: 17°</text>

    <text x="14" y="156" fill="#CBD5E1" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="12">Ветер: <tspan fill="#FFFFFF" font-weight="600">3.4 м/с</tspan></text>
    <text x="142" y="156" fill="#CBD5E1" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="12">Осадки: <tspan fill="#FFFFFF" font-weight="600">0 мм</tspan></text>
    <text x="14" y="182" fill="#94A3B8" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="11">MET.no · 12:00</text>
    <text x="258" y="182" text-anchor="end" fill="#94A3B8" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="11">rp5.ru ↗</text>
  </g>

  <!-- Bottom-Center Floating Messenger Dock -->
  <g transform="translate(566, 816)" filter="url(#panelShadow)">
    <rect width="308" height="68" rx="24" fill="rgba(22,26,40,0.82)" stroke="rgba(255,255,255,0.18)" />
    <rect x="14" y="11" width="46" height="46" rx="14" fill="#25D366" />
    <circle cx="37" cy="34" r="11" stroke="#FFFFFF" stroke-width="2.4" />
    <rect x="70" y="11" width="46" height="46" rx="14" fill="#07C160" />
    <circle cx="88" cy="32" r="8" fill="#FFFFFF" />
    <circle cx="99" cy="38" r="6" fill="#FFFFFF" />
    <rect x="126" y="11" width="46" height="46" rx="14" fill="#2AABEE" />
    <path d="M138 34L160 25L154 44L148 37L138 34Z" fill="#FFFFFF" />
    <rect x="182" y="11" width="46" height="46" rx="14" fill="#5B5BFF" />
    <text x="205" y="40" text-anchor="middle" fill="#FFFFFF" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="16" font-weight="800">M</text>
    <rect x="246" y="14" width="44" height="40" rx="12" fill="rgba(255,255,255,0.08)" />
    <path d="M262 39L272 29L276 33L266 43H262V39Z" fill="#CBD5E1" />
  </g>

  <!-- Bottom-Right DPI Proxy Switch -->
  <g transform="translate(1332, 840)" filter="url(#tileShadow)">
    <rect width="92" height="44" rx="18" fill="rgba(24,28,42,0.82)" stroke="rgba(255,255,255,0.18)" />
    <path d="M26 22C26 17.5 31 15 31 15C31 15 36 17.5 36 22C36 26.5 31 29.5 31 29.5C31 29.5 26 26.5 26 22Z" stroke="#CBD5E1" stroke-width="1.8" />
    <text x="48" y="26" fill="#F8FAFC" font-family="-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="12" font-weight="600">DPI</text>
  </g>
</svg>
`;
}

function syncReadmePreviewPath(relImagePath) {
  for (const readmeName of ['README.md', 'README.en.md']) {
    const filePath = path.join(ROOT_DIR, readmeName);
    if (!fs.existsSync(filePath)) continue;
    const prev = fs.readFileSync(filePath, 'utf8');
    const next = prev.replace(
      /!\[Nexus Tab Preview\]\(\.\/docs\/preview\.(png|svg)\)/g,
      `![Nexus Tab Preview](${relImagePath})`
    );
    if (next !== prev) {
      fs.writeFileSync(filePath, next, 'utf8');
    }
  }
}

export async function runCapture() {
  ensureBuiltDist();
  const preview = await startVitePreview();

  try {
    // 1. Try Playwright / Puppeteer node packages if installed
    const libMethod = await captureWithNodeLibrary(preview.url);
    if (libMethod) {
      if (fs.existsSync(SVG_OUTPUT_PATH)) fs.rmSync(SVG_OUTPUT_PATH, { force: true });
      syncReadmePreviewPath('./docs/preview.png');
      console.log(`Captured real desktop screenshot via ${libMethod}: ${PNG_OUTPUT_PATH}`);
      return { format: 'png', method: libMethod, file: PNG_OUTPUT_PATH };
    }

    // 2. Try headless Chrome/Chromium via built-in CDP WebSocket
    try {
      const cdpMethod = await captureWithHeadlessCdp(preview.url);
      if (fs.existsSync(SVG_OUTPUT_PATH)) fs.rmSync(SVG_OUTPUT_PATH, { force: true });
      syncReadmePreviewPath('./docs/preview.png');
      console.log(`Captured real desktop screenshot via ${cdpMethod}: ${PNG_OUTPUT_PATH}`);
      return { format: 'png', method: cdpMethod, file: PNG_OUTPUT_PATH };
    } catch (cdpErr) {
      console.warn(`Headless browser capture unavailable (${cdpErr instanceof Error ? cdpErr.message : String(cdpErr)}), using SVG fallback...`);
    }

    // 3. Automatic fallback: generate detailed vector desktop preview
    fs.mkdirSync(DOCS_DIR, { recursive: true });
    fs.writeFileSync(SVG_OUTPUT_PATH, buildPreviewSvgFallback(), 'utf8');
    syncReadmePreviewPath('./docs/preview.svg');
    console.log(`Generated vector fallback preview: ${SVG_OUTPUT_PATH}`);
    return { format: 'svg', method: 'svg-fallback', file: SVG_OUTPUT_PATH };
  } finally {
    await preview.stop();
  }
}

const isCliEntry =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isCliEntry) {
  runCapture().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

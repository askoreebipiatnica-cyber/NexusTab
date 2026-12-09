import { DpiProxyProtocol } from '../state/types';

export const LOCAL_PROXY_HOST = '127.0.0.1' as const;

export const LOCAL_PROXY_BYPASS_LIST: ReadonlyArray<string> = [
  '127.0.0.1',
  'localhost',
  '<local>',
];

export type ChromeProxyScheme = 'socks5' | 'http';

export interface ChromeProxyConfig {
  mode: 'fixed_servers' | 'direct';
  rules?: {
    singleProxy: {
      scheme: ChromeProxyScheme;
      host: typeof LOCAL_PROXY_HOST;
      port: number;
    };
    bypassList: string[];
  };
}

interface ChromeProxySettingsArea {
  get: (
    details: { incognito?: boolean },
    callback: (config: { value?: unknown; levelOfControl?: string }) => void
  ) => void;
  set: (
    details: { value: ChromeProxyConfig; scope?: 'regular' | 'incognito_persistent' | 'incognito_session_only' },
    callback?: () => void
  ) => void;
}

function getChromeProxySettingsApi(): ChromeProxySettingsArea | null {
  const g = globalThis as unknown as {
    chrome?: {
      proxy?: {
        settings?: ChromeProxySettingsArea;
      };
    };
  };
  if (
    g.chrome?.proxy?.settings &&
    typeof g.chrome.proxy.settings.get === 'function' &&
    typeof g.chrome.proxy.settings.set === 'function'
  ) {
    return g.chrome.proxy.settings;
  }
  return null;
}

function getChromeLastErrorMessage(): string | null {
  const g = globalThis as unknown as {
    chrome?: {
      runtime?: {
        lastError?: { message?: string };
      };
    };
  };
  return g.chrome?.runtime?.lastError?.message ?? null;
}

// Local preview state when running outside an unpacked Chrome Extension context
let webPreviewProxyActive = false;

export function hasChromeProxyApi(): boolean {
  return getChromeProxySettingsApi() !== null;
}

export function sanitizeDpiPort(raw: unknown, fallback: number = 1080): number {
  const parsed = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(parsed)) return fallback;
  const rounded = Math.round(parsed);
  if (rounded < 1) return 1;
  if (rounded > 65535) return 65535;
  return rounded;
}

export function normalizeDpiProtocol(
  raw: unknown,
  fallback: DpiProxyProtocol = 'SOCKS5'
): DpiProxyProtocol {
  if (raw === 'HTTP' || raw === 'SOCKS5') {
    return raw;
  }
  return fallback;
}

/**
 * Build Chrome `chrome.proxy.settings` fixed_servers config strictly locked to `127.0.0.1`.
 */
export function buildLocalProxyConfig(
  protocol: DpiProxyProtocol,
  port: number
): ChromeProxyConfig {
  const safeProtocol = normalizeDpiProtocol(protocol);
  const safePort = sanitizeDpiPort(port);
  return {
    mode: 'fixed_servers',
    rules: {
      singleProxy: {
        scheme: safeProtocol === 'HTTP' ? 'http' : 'socks5',
        host: LOCAL_PROXY_HOST,
        port: safePort,
      },
      bypassList: [...LOCAL_PROXY_BYPASS_LIST],
    },
  };
}

/**
 * Inspect `chrome.proxy.settings.get` payload and verify whether our local `127.0.0.1` proxy is active.
 */
export function isLocalProxyActiveFromDetails(detailsValue: unknown): {
  active: boolean;
  protocol?: DpiProxyProtocol;
  port?: number;
} {
  if (typeof detailsValue !== 'object' || detailsValue === null) {
    return { active: false };
  }
  const val = detailsValue as {
    mode?: unknown;
    rules?: {
      singleProxy?: {
        scheme?: unknown;
        host?: unknown;
        port?: unknown;
      };
    };
  };
  if (val.mode !== 'fixed_servers') {
    return { active: false };
  }
  const single = val.rules?.singleProxy;
  if (!single || single.host !== LOCAL_PROXY_HOST) {
    return { active: false };
  }
  const protocol: DpiProxyProtocol =
    single.scheme === 'http' ? 'HTTP' : 'SOCKS5';
  const port = sanitizeDpiPort(single.port, 1080);
  return { active: true, protocol, port };
}

export interface LocalProxyStatus {
  active: boolean;
  isExtensionApi: boolean;
  protocol?: DpiProxyProtocol;
  port?: number;
}

export async function getLocalProxyStatus(): Promise<LocalProxyStatus> {
  const proxyApi = getChromeProxySettingsApi();
  if (!proxyApi) {
    return {
      active: webPreviewProxyActive,
      isExtensionApi: false,
    };
  }

  return new Promise((resolve) => {
    try {
      proxyApi.get({ incognito: false }, (details) => {
        if (getChromeLastErrorMessage()) {
          resolve({ active: false, isExtensionApi: true });
          return;
        }
        const parsed = isLocalProxyActiveFromDetails(details?.value);
        resolve({
          active: parsed.active,
          isExtensionApi: true,
          protocol: parsed.protocol,
          port: parsed.port,
        });
      });
    } catch {
      resolve({ active: false, isExtensionApi: true });
    }
  });
}

export async function enableLocalDpiProxy(
  protocol: DpiProxyProtocol,
  port: number
): Promise<{ ok: boolean; active: boolean; isExtensionApi: boolean }> {
  const config = buildLocalProxyConfig(protocol, port);
  const proxyApi = getChromeProxySettingsApi();

  if (!proxyApi) {
    webPreviewProxyActive = true;
    return { ok: true, active: true, isExtensionApi: false };
  }

  return new Promise((resolve) => {
    try {
      proxyApi.set({ value: config, scope: 'regular' }, () => {
        if (getChromeLastErrorMessage()) {
          resolve({ ok: false, active: false, isExtensionApi: true });
          return;
        }
        resolve({ ok: true, active: true, isExtensionApi: true });
      });
    } catch {
      resolve({ ok: false, active: false, isExtensionApi: true });
    }
  });
}

export async function disableLocalDpiProxy(): Promise<{
  ok: boolean;
  active: boolean;
  isExtensionApi: boolean;
}> {
  const proxyApi = getChromeProxySettingsApi();

  if (!proxyApi) {
    webPreviewProxyActive = false;
    return { ok: true, active: false, isExtensionApi: false };
  }

  return new Promise((resolve) => {
    try {
      proxyApi.set({ value: { mode: 'direct' }, scope: 'regular' }, () => {
        if (getChromeLastErrorMessage()) {
          resolve({ ok: false, active: true, isExtensionApi: true });
          return;
        }
        resolve({ ok: true, active: false, isExtensionApi: true });
      });
    } catch {
      resolve({ ok: false, active: false, isExtensionApi: true });
    }
  });
}

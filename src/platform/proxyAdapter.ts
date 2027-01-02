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
    details: {
      value: ChromeProxyConfig;
      scope?: 'regular' | 'incognito_persistent' | 'incognito_session_only';
    },
    callback?: () => void
  ) => void;
}

interface ChromePermissionsArea {
  contains?: (
    permissions: { permissions: string[] },
    callback: (granted: boolean) => void
  ) => void;
  request?: (
    permissions: { permissions: string[] },
    callback: (granted: boolean) => void
  ) => void;
}

interface ChromeLikeGlobal {
  chrome?: {
    runtime?: {
      id?: string;
      lastError?: { message?: string };
    };
    permissions?: ChromePermissionsArea;
    proxy?: {
      settings?: ChromeProxySettingsArea;
    };
  };
}

function getChromeGlobal(): ChromeLikeGlobal['chrome'] | undefined {
  return (globalThis as unknown as ChromeLikeGlobal).chrome;
}

function isChromeExtensionRuntime(): boolean {
  const ch = getChromeGlobal();
  return Boolean(ch?.runtime?.id);
}

function getChromeProxySettingsApi(): ChromeProxySettingsArea | null {
  const ch = getChromeGlobal();
  if (
    ch?.proxy?.settings &&
    typeof ch.proxy.settings.get === 'function' &&
    typeof ch.proxy.settings.set === 'function'
  ) {
    return ch.proxy.settings;
  }
  return null;
}

function getChromeLastErrorMessage(): string | null {
  return getChromeGlobal()?.runtime?.lastError?.message ?? null;
}

/**
 * Safely check an optional MV3 permission (e.g., `'proxy'` or `'scripting'`).
 * Never throws when the API or permission is absent.
 */
export async function hasOptionalPermission(
  permission: 'proxy' | 'scripting'
): Promise<boolean> {
  const ch = getChromeGlobal();
  if (ch?.permissions && typeof ch.permissions.contains === 'function') {
    return new Promise((resolve) => {
      try {
        ch.permissions!.contains!({ permissions: [permission] }, (granted) => {
          if (getChromeLastErrorMessage()) {
            resolve(false);
            return;
          }
          resolve(Boolean(granted));
        });
      } catch {
        resolve(false);
      }
    });
  }
  if (permission === 'proxy') {
    return getChromeProxySettingsApi() !== null;
  }
  return false;
}

/**
 * Request an optional MV3 permission strictly from a user click/gesture.
 * Returns `false` if unavailable or denied by the user.
 */
export async function requestOptionalPermission(
  permission: 'proxy' | 'scripting'
): Promise<boolean> {
  const ch = getChromeGlobal();
  if (ch?.permissions && typeof ch.permissions.request === 'function') {
    return new Promise((resolve) => {
      try {
        ch.permissions!.request!({ permissions: [permission] }, (granted) => {
          if (getChromeLastErrorMessage()) {
            resolve(false);
            return;
          }
          resolve(Boolean(granted));
        });
      } catch {
        resolve(false);
      }
    });
  }
  if (permission === 'proxy') {
    return getChromeProxySettingsApi() !== null;
  }
  return false;
}

export async function hasProxyPermission(): Promise<boolean> {
  return hasOptionalPermission('proxy');
}

export async function requestProxyPermission(): Promise<boolean> {
  return requestOptionalPermission('proxy');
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
  permissionGranted?: boolean;
  protocol?: DpiProxyProtocol;
  port?: number;
}

export async function getLocalProxyStatus(): Promise<LocalProxyStatus> {
  const inExtRuntime = isChromeExtensionRuntime();
  if (inExtRuntime && !(await hasProxyPermission())) {
    return {
      active: false,
      isExtensionApi: true,
      permissionGranted: false,
    };
  }

  const proxyApi = getChromeProxySettingsApi();
  if (!proxyApi) {
    if (inExtRuntime) {
      return {
        active: false,
        isExtensionApi: true,
        permissionGranted: false,
      };
    }
    return {
      active: webPreviewProxyActive,
      isExtensionApi: false,
    };
  }

  return new Promise((resolve) => {
    try {
      proxyApi.get({ incognito: false }, (details) => {
        if (getChromeLastErrorMessage()) {
          resolve({ active: false, isExtensionApi: true, permissionGranted: true });
          return;
        }
        const parsed = isLocalProxyActiveFromDetails(details?.value);
        resolve({
          active: parsed.active,
          isExtensionApi: true,
          permissionGranted: true,
          protocol: parsed.protocol,
          port: parsed.port,
        });
      });
    } catch {
      resolve({ active: false, isExtensionApi: true, permissionGranted: false });
    }
  });
}

export async function enableLocalDpiProxy(
  protocol: DpiProxyProtocol,
  port: number
): Promise<{
  ok: boolean;
  active: boolean;
  isExtensionApi: boolean;
  permissionDenied?: boolean;
}> {
  const inExtRuntime = isChromeExtensionRuntime();
  if (inExtRuntime && !(await hasProxyPermission())) {
    return {
      ok: false,
      active: false,
      isExtensionApi: true,
      permissionDenied: true,
    };
  }

  const config = buildLocalProxyConfig(protocol, port);
  const proxyApi = getChromeProxySettingsApi();

  if (!proxyApi) {
    if (inExtRuntime) {
      return {
        ok: false,
        active: false,
        isExtensionApi: true,
        permissionDenied: true,
      };
    }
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
  const inExtRuntime = isChromeExtensionRuntime();
  const proxyApi = getChromeProxySettingsApi();

  if (!proxyApi) {
    if (inExtRuntime) {
      return { ok: true, active: false, isExtensionApi: true };
    }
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

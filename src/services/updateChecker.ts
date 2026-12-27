import pkg from '../../package.json';

export const GITHUB_REPO = 'askoreebipiatnica-cyber/NexusTab';
export const UPDATE_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;
export const UPDATE_CACHE_STORAGE_KEY = 'nexus_tab_update_cache_v1';

export interface ReleaseAssetInfo {
  name: string;
  downloadUrl: string;
  sizeBytes?: number;
}

export interface ReleaseInfo {
  tagName: string;
  version: string;
  name: string;
  body: string;
  publishedAt: string | null;
  htmlUrl: string;
  downloadUrl: string;
  hasZipAsset: boolean;
  zipAssetName: string | null;
}

export interface UpdateCacheState {
  lastCheckedAt: number | null;
  latestRelease: ReleaseInfo | null;
  dismissedVersion: string | null;
}

export type UpdateCheckStatus =
  | 'idle'
  | 'checked'
  | 'cached'
  | 'no-releases'
  | 'offline-blocked'
  | 'error';

export interface UpdateCheckResult {
  status: UpdateCheckStatus;
  currentVersion: string;
  hasUpdate: boolean;
  latestRelease: ReleaseInfo | null;
  lastCheckedAt: number | null;
  dismissedVersion: string | null;
  errorMessage?: string;
}

export interface UpdateCacheStorageAdapter {
  get: () => Promise<UpdateCacheState>;
  set: (state: UpdateCacheState) => Promise<void>;
}

export interface CheckForUpdatesOptions {
  strictOfflineMode?: boolean;
  now?: number;
  currentVersion?: string;
  storage?: UpdateCacheStorageAdapter;
  fetchImpl?: typeof fetch;
}

const TRUSTED_GITHUB_HOSTS: ReadonlySet<string> = new Set([
  'github.com',
  'objects.githubusercontent.com',
  'github-releases.githubusercontent.com',
  'release-assets.githubusercontent.com',
]);

function normalizeGithubRepo(repo: string): string {
  const trimmed = repo.trim();
  return /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(trimmed)
    ? trimmed
    : GITHUB_REPO;
}

export function getLatestReleaseApiUrl(repo: string = GITHUB_REPO): string {
  return `https://api.github.com/repos/${normalizeGithubRepo(repo)}/releases/latest`;
}

export function getReleasesPageUrl(repo: string = GITHUB_REPO): string {
  return `https://github.com/${normalizeGithubRepo(repo)}/releases`;
}

export function getRepositoryUrl(repo: string = GITHUB_REPO): string {
  return `https://github.com/${normalizeGithubRepo(repo)}`;
}

export function stripVersionPrefix(version: string): string {
  return version.trim().replace(/^v+/i, '');
}

interface ParsedSemver {
  major: number;
  minor: number;
  patch: number;
  prerelease: string[];
}

export function parseSemver(version: string): ParsedSemver | null {
  const clean = stripVersionPrefix(version);
  if (!clean) return null;

  const withoutBuild = clean.split('+')[0] ?? '';
  const dashIndex = withoutBuild.indexOf('-');
  const core = dashIndex === -1 ? withoutBuild : withoutBuild.slice(0, dashIndex);
  const pre = dashIndex === -1 ? '' : withoutBuild.slice(dashIndex + 1);

  const parts = core.split('.');
  if (parts.length < 1 || parts.length > 3) return null;

  const nums = [0, 0, 0];
  for (let i = 0; i < parts.length; i += 1) {
    if (!/^\d+$/.test(parts[i])) return null;
    nums[i] = Number(parts[i]);
  }

  return {
    major: nums[0],
    minor: nums[1],
    patch: nums[2],
    prerelease: pre ? pre.split('.').filter(Boolean) : [],
  };
}

/**
 * Compares two SemVer strings (ignoring optional leading 'v').
 * Returns 1 if a > b, -1 if a < b, 0 if equal.
 */
export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) {
    const sa = stripVersionPrefix(a);
    const sb = stripVersionPrefix(b);
    if (sa === sb) return 0;
    return sa > sb ? 1 : -1;
  }

  if (pa.major !== pb.major) return pa.major > pb.major ? 1 : -1;
  if (pa.minor !== pb.minor) return pa.minor > pb.minor ? 1 : -1;
  if (pa.patch !== pb.patch) return pa.patch > pb.patch ? 1 : -1;

  // Per SemVer: normal release > pre-release
  const aPre = pa.prerelease;
  const bPre = pb.prerelease;
  if (aPre.length === 0 && bPre.length === 0) return 0;
  if (aPre.length === 0) return 1;
  if (bPre.length === 0) return -1;

  const len = Math.max(aPre.length, bPre.length);
  for (let i = 0; i < len; i += 1) {
    const segA = aPre[i];
    const segB = bPre[i];
    if (segA === undefined) return -1;
    if (segB === undefined) return 1;
    if (segA === segB) continue;

    const isNumA = /^\d+$/.test(segA);
    const isNumB = /^\d+$/.test(segB);
    if (isNumA && isNumB) {
      return Number(segA) > Number(segB) ? 1 : -1;
    }
    if (isNumA) return -1;
    if (isNumB) return 1;
    return segA > segB ? 1 : -1;
  }

  return 0;
}

export function sanitizeHttpsUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeTrustedGitHubHttpsUrl(raw: unknown): string | null {
  const clean = sanitizeHttpsUrl(raw);
  if (!clean) return null;
  try {
    const host = new URL(clean).hostname.toLowerCase();
    return TRUSTED_GITHUB_HOSTS.has(host) ? clean : null;
  } catch {
    return null;
  }
}

export function getCurrentExtensionVersion(): string {
  const g = globalThis as unknown as {
    chrome?: {
      runtime?: {
        getManifest?: () => { version?: string };
      };
    };
  };
  try {
    const manifestVersion = g.chrome?.runtime?.getManifest?.()?.version;
    if (typeof manifestVersion === 'string' && manifestVersion.trim().length > 0) {
      return stripVersionPrefix(manifestVersion);
    }
  } catch {
    // Fallback outside extension context
  }
  const fallbackVersion =
    typeof pkg?.version === 'string' && pkg.version.trim().length > 0
      ? pkg.version
      : '1.6.1';
  return stripVersionPrefix(fallbackVersion);
}

export function extractReleaseFromGitHubPayload(
  payload: unknown,
  repo: string = GITHUB_REPO
): ReleaseInfo | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }
  const data = payload as Record<string, unknown>;
  const rawTag =
    typeof data.tag_name === 'string' ? data.tag_name.trim() : '';
  const normalizedVersion = stripVersionPrefix(rawTag);
  if (!normalizedVersion) return null;

  const releaseName =
    typeof data.name === 'string' && data.name.trim().length > 0
      ? data.name.trim().slice(0, 120)
      : rawTag;

  const body =
    typeof data.body === 'string'
      ? data.body.trim().slice(0, 12000)
      : '';

  const publishedAt =
    typeof data.published_at === 'string' && data.published_at.trim().length > 0
      ? data.published_at.trim()
      : null;

  const htmlUrl =
    sanitizeTrustedGitHubHttpsUrl(data.html_url) ?? getReleasesPageUrl(repo);

  const rawAssets = Array.isArray(data.assets) ? data.assets : [];
  const zipAssets: ReleaseAssetInfo[] = [];
  for (const rawAsset of rawAssets) {
    if (!rawAsset || typeof rawAsset !== 'object') continue;
    const assetObj = rawAsset as Record<string, unknown>;
    const name = typeof assetObj.name === 'string' ? assetObj.name.trim() : '';
    const url = sanitizeTrustedGitHubHttpsUrl(assetObj.browser_download_url);
    if (!name || !url) continue;
    if (name.toLowerCase().endsWith('.zip')) {
      zipAssets.push({
        name,
        downloadUrl: url,
        sizeBytes:
          typeof assetObj.size === 'number' && Number.isFinite(assetObj.size)
            ? assetObj.size
            : undefined,
      });
    }
  }

  const preferredZip =
    zipAssets.find((a) => a.name.toLowerCase().startsWith('nexus-tab')) ??
    zipAssets[0] ??
    null;

  return {
    tagName: rawTag,
    version: normalizedVersion,
    name: releaseName,
    body,
    publishedAt,
    htmlUrl,
    downloadUrl: preferredZip ? preferredZip.downloadUrl : htmlUrl,
    hasZipAsset: Boolean(preferredZip),
    zipAssetName: preferredZip ? preferredZip.name : null,
  };
}

function createEmptyCache(): UpdateCacheState {
  return {
    lastCheckedAt: null,
    latestRelease: null,
    dismissedVersion: null,
  };
}

function sanitizeUpdateCache(raw: unknown): UpdateCacheState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createEmptyCache();
  }
  const obj = raw as Record<string, unknown>;
  const lastCheckedAt =
    typeof obj.lastCheckedAt === 'number' &&
    Number.isFinite(obj.lastCheckedAt) &&
    obj.lastCheckedAt > 0
      ? obj.lastCheckedAt
      : null;

  const dismissedVersion =
    typeof obj.dismissedVersion === 'string' && obj.dismissedVersion.trim().length > 0
      ? stripVersionPrefix(obj.dismissedVersion)
      : null;

  let latestRelease: ReleaseInfo | null = null;
  if (obj.latestRelease && typeof obj.latestRelease === 'object') {
    const rel = obj.latestRelease as Record<string, unknown>;
    const version =
      typeof rel.version === 'string' ? stripVersionPrefix(rel.version) : '';
    const htmlUrl = sanitizeTrustedGitHubHttpsUrl(rel.htmlUrl);
    const downloadUrl = sanitizeTrustedGitHubHttpsUrl(rel.downloadUrl);
    if (version && htmlUrl && downloadUrl) {
      latestRelease = {
        tagName:
          typeof rel.tagName === 'string' && rel.tagName.trim()
            ? rel.tagName.trim()
            : `v${version}`,
        version,
        name:
          typeof rel.name === 'string' && rel.name.trim()
            ? rel.name.trim().slice(0, 120)
            : `v${version}`,
        body:
          typeof rel.body === 'string' ? rel.body.slice(0, 12000) : '',
        publishedAt:
          typeof rel.publishedAt === 'string' ? rel.publishedAt : null,
        htmlUrl,
        downloadUrl,
        hasZipAsset: Boolean(rel.hasZipAsset),
        zipAssetName:
          typeof rel.zipAssetName === 'string' ? rel.zipAssetName : null,
      };
    }
  }

  return {
    lastCheckedAt,
    latestRelease,
    dismissedVersion,
  };
}

interface ChromeLocalStorageLike {
  get: (keys: string[], callback: (result: Record<string, unknown>) => void) => void;
  set: (items: Record<string, unknown>, callback?: () => void) => void;
}

function getChromeLocalStorage(): ChromeLocalStorageLike | null {
  const g = globalThis as unknown as {
    chrome?: {
      storage?: {
        local?: ChromeLocalStorageLike;
      };
    };
  };
  return g.chrome?.storage?.local ?? null;
}

export const defaultUpdateCacheStorage: UpdateCacheStorageAdapter = {
  async get(): Promise<UpdateCacheState> {
    const chromeStore = getChromeLocalStorage();
    if (chromeStore) {
      return new Promise((resolve) => {
        try {
          chromeStore.get([UPDATE_CACHE_STORAGE_KEY], (res) => {
            resolve(sanitizeUpdateCache(res?.[UPDATE_CACHE_STORAGE_KEY]));
          });
        } catch {
          resolve(createEmptyCache());
        }
      });
    }

    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(UPDATE_CACHE_STORAGE_KEY);
        if (!raw) return createEmptyCache();
        return sanitizeUpdateCache(JSON.parse(raw));
      } catch {
        return createEmptyCache();
      }
    }

    return createEmptyCache();
  },

  async set(state: UpdateCacheState): Promise<void> {
    const chromeStore = getChromeLocalStorage();
    if (chromeStore) {
      return new Promise((resolve) => {
        try {
          chromeStore.set({ [UPDATE_CACHE_STORAGE_KEY]: state }, () => resolve());
        } catch {
          resolve();
        }
      });
    }

    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(
          UPDATE_CACHE_STORAGE_KEY,
          JSON.stringify(state)
        );
      } catch {
        // Ignore quota errors
      }
    }
  },
};

export async function loadUpdateCache(
  storage: UpdateCacheStorageAdapter = defaultUpdateCacheStorage
): Promise<UpdateCacheState> {
  return storage.get();
}

export async function dismissUpdateVersion(
  version: string,
  storage: UpdateCacheStorageAdapter = defaultUpdateCacheStorage
): Promise<UpdateCacheState> {
  const prev = await storage.get();
  const next: UpdateCacheState = {
    ...prev,
    dismissedVersion: stripVersionPrefix(version),
  };
  await storage.set(next);
  return next;
}

function computeHasUpdate(
  latestRelease: ReleaseInfo | null,
  currentVersion: string
): boolean {
  if (!latestRelease) return false;
  return compareSemver(latestRelease.version, currentVersion) > 0;
}

/**
 * Checks GitHub Releases for a newer version of Nexus Tab.
 * - Automatic checks (`force = false`) respect a 24h cache window.
 * - Strict offline mode blocks all network requests immediately (0 fetch calls).
 */
export async function checkForUpdates(
  force: boolean = false,
  options: CheckForUpdatesOptions = {}
): Promise<UpdateCheckResult> {
  const storage = options.storage ?? defaultUpdateCacheStorage;
  const currentVersion = stripVersionPrefix(
    options.currentVersion ?? getCurrentExtensionVersion()
  );
  const now = options.now ?? Date.now();
  const cache = await storage.get();

  if (options.strictOfflineMode) {
    return {
      status: 'offline-blocked',
      currentVersion,
      hasUpdate: computeHasUpdate(cache.latestRelease, currentVersion),
      latestRelease: cache.latestRelease,
      lastCheckedAt: cache.lastCheckedAt,
      dismissedVersion: cache.dismissedVersion,
    };
  }

  if (
    !force &&
    cache.lastCheckedAt !== null &&
    now - cache.lastCheckedAt < UPDATE_CHECK_INTERVAL_MS
  ) {
    return {
      status: 'cached',
      currentVersion,
      hasUpdate: computeHasUpdate(cache.latestRelease, currentVersion),
      latestRelease: cache.latestRelease,
      lastCheckedAt: cache.lastCheckedAt,
      dismissedVersion: cache.dismissedVersion,
    };
  }

  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    return {
      status: 'error',
      currentVersion,
      hasUpdate: computeHasUpdate(cache.latestRelease, currentVersion),
      latestRelease: cache.latestRelease,
      lastCheckedAt: cache.lastCheckedAt,
      dismissedVersion: cache.dismissedVersion,
      errorMessage: 'Fetch API unavailable',
    };
  }

  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId =
    controller !== null
      ? setTimeout(() => controller.abort(), 8500)
      : null;

  try {
    const response = await fetchFn(getLatestReleaseApiUrl(), {
      method: 'GET',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: {
        Accept: 'application/vnd.github+json',
      },
      ...(controller ? { signal: controller.signal } : {}),
    });

    if (response.status === 404) {
      const nextCache: UpdateCacheState = {
        ...cache,
        lastCheckedAt: now,
        latestRelease: null,
      };
      await storage.set(nextCache);
      return {
        status: 'no-releases',
        currentVersion,
        hasUpdate: false,
        latestRelease: null,
        lastCheckedAt: now,
        dismissedVersion: nextCache.dismissedVersion,
      };
    }

    if (!response.ok) {
      return {
        status: 'error',
        currentVersion,
        hasUpdate: computeHasUpdate(cache.latestRelease, currentVersion),
        latestRelease: cache.latestRelease,
        lastCheckedAt: cache.lastCheckedAt,
        dismissedVersion: cache.dismissedVersion,
        errorMessage: `HTTP ${response.status}`,
      };
    }

    const payload = (await response.json()) as unknown;
    const release = extractReleaseFromGitHubPayload(payload);
    if (!release) {
      return {
        status: 'error',
        currentVersion,
        hasUpdate: computeHasUpdate(cache.latestRelease, currentVersion),
        latestRelease: cache.latestRelease,
        lastCheckedAt: cache.lastCheckedAt,
        dismissedVersion: cache.dismissedVersion,
        errorMessage: 'Malformed GitHub release payload',
      };
    }

    const nextCache: UpdateCacheState = {
      lastCheckedAt: now,
      latestRelease: release,
      dismissedVersion: cache.dismissedVersion,
    };
    await storage.set(nextCache);

    return {
      status: 'checked',
      currentVersion,
      hasUpdate: computeHasUpdate(release, currentVersion),
      latestRelease: release,
      lastCheckedAt: now,
      dismissedVersion: nextCache.dismissedVersion,
    };
  } catch (err) {
    return {
      status: 'error',
      currentVersion,
      hasUpdate: computeHasUpdate(cache.latestRelease, currentVersion),
      latestRelease: cache.latestRelease,
      lastCheckedAt: cache.lastCheckedAt,
      dismissedVersion: cache.dismissedVersion,
      errorMessage:
        err instanceof Error ? err.message : 'Network error checking updates',
    };
  } finally {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
  }
}

import { countryCodeToFlag } from '../state/domain';
import { getIntlLocaleForLanguage, LanguageCode } from '../i18n';

export const RADIO_DEFAULT_REFRESH_HOURS = 96;
export const RADIO_CACHE_STORAGE_KEY = 'nexus_radio_catalog_cache_v1';
export const RADIO_LOGO_CACHE_STORAGE_KEY = 'nexus_radio_logo_cache_v1';
export const RADIO_EXCLUDED_STORAGE_KEY = 'nexus_radio_excluded_stations_v1';
export const RADIO_REQUEST_TIMEOUT_MS = 6500;
export const RADIO_PROBE_TIMEOUT_MS = 3000;
export const RADIO_PROBE_MAX_CONCURRENT = 3;
export const RADIO_MIN_REQUEST_INTERVAL_MS = 220;
export const RADIO_PAGE_SIZE = 40;
export const RADIO_MAX_COUNTRIES = 300;
export const RADIO_MAX_STATIONS_PER_COUNTRY = 200;
export const RADIO_MAX_LOGO_CACHE_ENTRIES = 350;

export const RADIO_SERVER_DISCOVERY_URL =
  'https://all.api.radio-browser.info/json/servers';

export const RADIO_FALLBACK_SERVERS: ReadonlyArray<string> = [
  'de1.api.radio-browser.info',
  'de2.api.radio-browser.info',
  'fi1.api.radio-browser.info',
  'nl1.api.radio-browser.info',
  'at1.api.radio-browser.info',
];

export type RadioSortMode = 'popularity' | 'name';

export interface RadioCountry {
  code: string; // ISO 3166-1 alpha-2 uppercase
  name: string;
  stationCount: number;
  flag: string;
}

export interface RadioStation {
  stationuuid: string;
  name: string;
  countrycode: string;
  country: string;
  state: string;
  language: string;
  tags: string;
  favicon: string;
  url: string;
  url_resolved: string;
  homepage: string;
  codec: string;
  bitrate: number;
  lastcheckok: number; // 1 = ok, 0 = broken, -1 = unconfirmed/missing
  lastchecktime?: string;
  lastcheckoktime?: string;
  votes: number;
  clickcount: number;
}

export interface RadioCatalogCache {
  updatedAt: number;
  servers: string[];
  countries: RadioCountry[];
  stationsByCountry: Record<
    string,
    {
      updatedAt: number;
      stations: RadioStation[];
    }
  >;
}

export interface RadioLogoCacheEntry {
  url: string;
  status: 'ok' | 'failed';
  checkedAt: number;
}

export interface RadioFetchOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  strictOfflineMode?: boolean;
  preferredServers?: ReadonlyArray<string>;
  minIntervalMs?: number;
  now?: () => number;
}

export interface RadioStationQuery {
  countryCode: string;
  search?: string;
  tag?: string;
  sortBy?: RadioSortMode;
  limit?: number;
  offset?: number;
}

function isPrivateIpv4(octets: [number, number, number, number]): boolean {
  const [a, b] = octets;
  if (a === 0 || a === 10 || a === 127) return true; // 0.0.0.0/8, 10.0.0.0/8, 127.0.0.0/8
  if (a === 169 && b === 254) return true; // link-local 169.254.0.0/16
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  return false;
}

/**
 * Returns false for localhost, .local/.localhost, loopback, link-local, private RFC1918,
 * CGNAT, and IPv6 ULA/link-local/loopback/IPv4-mapped-private hosts.
 */
export function isPublicHttpHostname(rawHostname: string): boolean {
  const host = (rawHostname || '').trim().toLowerCase().replace(/\.+$/, '');
  if (!host) return false;
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    return false;
  }

  // IPv4 dotted-quad check
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ipv4Match) {
    const octets = ipv4Match.slice(1).map(Number) as [number, number, number, number];
    if (octets.some((n) => n > 255)) return false;
    return !isPrivateIpv4(octets);
  }

  // IPv6 literal check (URL.hostname wraps IPv6 in brackets)
  if (host.startsWith('[') && host.endsWith(']')) {
    const ip6 = host.slice(1, -1);
    if (ip6 === '::' || ip6 === '::1') return false;
    if (/^fe[89ab][0-9a-f]?:/i.test(ip6) || /^fe[89ab]:/i.test(ip6)) return false; // fe80::/10
    if (/^f[cd][0-9a-f]{2}:/i.test(ip6)) return false; // fc00::/7 ULA
    // IPv4-mapped IPv6 ::ffff:a.b.c.d or ::ffff:7f00:1
    const mappedDotted = /^::ffff:(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/i.exec(ip6);
    if (mappedDotted) {
      const octets = mappedDotted.slice(1).map(Number) as [number, number, number, number];
      if (octets.some((n) => n > 255)) return false;
      return !isPrivateIpv4(octets);
    }
    const mappedHex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i.exec(ip6);
    if (mappedHex) {
      const hi = parseInt(mappedHex[1], 16);
      const lo = parseInt(mappedHex[2], 16);
      const octets: [number, number, number, number] = [
        (hi >> 8) & 0xff,
        hi & 0xff,
        (lo >> 8) & 0xff,
        lo & 0xff,
      ];
      return !isPrivateIpv4(octets);
    }
    if (/^::(0:)*0?$/i.test(ip6)) return false;
    return true;
  }

  // Reject single-label hostnames (intranet aliases like http://router or http://metadata)
  if (!host.includes('.')) return false;
  return true;
}

/**
 * Validates that a URL uses strictly http: or https:, carries no embedded credentials,
 * targets a public host (no loopback/private/link-local addresses), and is well-formed.
 */
export function sanitizeRadioUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return '';
    }
    if (parsed.username || parsed.password) {
      return '';
    }
    if (!isPublicHttpHostname(parsed.hostname)) {
      return '';
    }
    return parsed.toString();
  } catch {
    return '';
  }
}

/**
 * Upgrades or prefers an HTTPS stream URL when safe, returning ordered stream candidates
 * with `url_resolved` preferred first over `url`.
 */
export function getPreferredStreamCandidates(station: {
  url_resolved?: string;
  url?: string;
}): string[] {
  const candidates: string[] = [];
  const seen = new Set<string>();
  const add = (val: unknown) => {
    const clean = sanitizeRadioUrl(val);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      candidates.push(clean);
    }
  };

  const resolved = sanitizeRadioUrl(station.url_resolved);
  const raw = sanitizeRadioUrl(station.url);

  // Prefer HTTPS candidates first to avoid mixed-content blocks in Chromium
  if (resolved.startsWith('https://')) add(resolved);
  if (raw.startsWith('https://')) add(raw);
  if (resolved) add(resolved);
  if (raw) add(raw);

  return candidates;
}

/**
 * Picks the single best stream URL for playback (`url_resolved` first, HTTPS preferred).
 */
export function pickPreferredStreamUrl(station: {
  url_resolved?: string;
  url?: string;
}): string {
  return getPreferredStreamCandidates(station)[0] ?? '';
}

/**
 * Sanitizes a single Radio Browser server hostname (only `*.api.radio-browser.info` or clean host).
 */
export function sanitizeRadioServerHost(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const clean = raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '');
  if (!clean || !/^[a-z0-9.-]+\.api\.radio-browser\.info$/.test(clean)) {
    return '';
  }
  return clean;
}

/**
 * Checks whether a cached timestamp is older than `intervalHours` (default 96 hours).
 */
export function isCatalogStale(
  updatedAt: number | null | undefined,
  intervalHours: number = RADIO_DEFAULT_REFRESH_HOURS,
  now: number = Date.now()
): boolean {
  if (typeof updatedAt !== 'number' || !Number.isFinite(updatedAt) || updatedAt <= 0) {
    return true;
  }
  const safeHours =
    Number.isFinite(intervalHours) && intervalHours > 0
      ? intervalHours
      : RADIO_DEFAULT_REFRESH_HOURS;
  const maxAgeMs = safeHours * 60 * 60 * 1000;
  return now - updatedAt >= maxAgeMs;
}

/**
 * Formats an ISO 3166-1 alpha-2 country code into a localized display name via Intl.DisplayNames.
 */
export function getLocalizedCountryName(
  countryCode: string,
  fallbackName: string,
  language: LanguageCode
): string {
  const code = (countryCode || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) {
    return fallbackName || code;
  }
  try {
    const intlLocale = getIntlLocaleForLanguage(language);
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      const displayNames = new Intl.DisplayNames([intlLocale, 'en'], {
        type: 'region',
      });
      const resolved = displayNames.of(code);
      if (resolved && resolved.toUpperCase() !== code) {
        return resolved;
      }
    }
  } catch {
    // Fall back to catalog name
  }
  return fallbackName || code;
}

/**
 * Sanitizes and deduplicates the country list from Radio Browser `/json/countrycodes`.
 */
export function sanitizeRadioCountries(raw: unknown): RadioCountry[] {
  if (!Array.isArray(raw)) return [];
  const byCode = new Map<string, RadioCountry>();

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const rawCode =
      typeof obj.iso_3166_1 === 'string'
        ? obj.iso_3166_1
        : typeof obj.name === 'string' && obj.name.trim().length === 2
          ? obj.name
          : '';
    const code = rawCode.trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(code)) continue;

    const stationCount =
      typeof obj.stationcount === 'number' && Number.isFinite(obj.stationcount)
        ? Math.max(0, Math.round(obj.stationcount))
        : 0;
    if (stationCount <= 0) continue;

    const existing = byCode.get(code);
    if (existing) {
      existing.stationCount += stationCount;
      continue;
    }

    const fallbackName =
      typeof obj.name === 'string' && obj.name.trim().length > 2
        ? obj.name.trim().slice(0, 80)
        : code;

    byCode.set(code, {
      code,
      name: fallbackName,
      stationCount,
      flag: countryCodeToFlag(code),
    });
  }

  return Array.from(byCode.values())
    .sort((a, b) => b.stationCount - a.stationCount || a.code.localeCompare(b.code))
    .slice(0, RADIO_MAX_COUNTRIES);
}

/**
 * Sanitizes a single untrusted Radio Browser station object.
 */
export function sanitizeRadioStation(raw: unknown): RadioStation | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const stationuuid =
    typeof obj.stationuuid === 'string' ? obj.stationuuid.trim().slice(0, 80) : '';
  if (!stationuuid) return null;

  const url = sanitizeRadioUrl(obj.url);
  const urlResolved = sanitizeRadioUrl(obj.url_resolved);
  if (!url && !urlResolved) return null;

  const rawName = typeof obj.name === 'string' ? obj.name.replace(/\s+/g, ' ').trim() : '';
  const name = (rawName || 'Unnamed Station').slice(0, 120);
  const countrycode =
    typeof obj.countrycode === 'string'
      ? obj.countrycode.trim().toUpperCase().slice(0, 2)
      : '';
  const country =
    typeof obj.country === 'string' ? obj.country.trim().slice(0, 80) : countrycode;
  const state = typeof obj.state === 'string' ? obj.state.trim().slice(0, 80) : '';
  const language =
    typeof obj.language === 'string' ? obj.language.trim().slice(0, 60) : '';
  const tags = typeof obj.tags === 'string' ? obj.tags.trim().slice(0, 160) : '';
  const favicon = sanitizeRadioUrl(obj.favicon);
  const homepage = sanitizeRadioUrl(obj.homepage);
  const codec =
    typeof obj.codec === 'string' ? obj.codec.trim().toUpperCase().slice(0, 16) : '';
  const bitrate =
    typeof obj.bitrate === 'number' && Number.isFinite(obj.bitrate)
      ? Math.max(0, Math.round(obj.bitrate))
      : 0;
  const rawCheckOk = obj.lastcheckok;
  const lastcheckok =
    rawCheckOk === undefined || rawCheckOk === null || rawCheckOk === ''
      ? -1
      : Number(rawCheckOk) === 1
        ? 1
        : Number(rawCheckOk) === 0
          ? 0
          : -1;
  const lastchecktime =
    typeof obj.lastchecktime_iso8601 === 'string'
      ? obj.lastchecktime_iso8601.trim().slice(0, 40)
      : typeof obj.lastchecktime === 'string'
        ? obj.lastchecktime.trim().slice(0, 40)
        : '';
  const lastcheckoktime =
    typeof obj.lastcheckoktime_iso8601 === 'string'
      ? obj.lastcheckoktime_iso8601.trim().slice(0, 40)
      : typeof obj.lastcheckoktime === 'string'
        ? obj.lastcheckoktime.trim().slice(0, 40)
        : '';
  const votes =
    typeof obj.votes === 'number' && Number.isFinite(obj.votes)
      ? Math.max(0, Math.round(obj.votes))
      : 0;
  const clickcount =
    typeof obj.clickcount === 'number' && Number.isFinite(obj.clickcount)
      ? Math.max(0, Math.round(obj.clickcount))
      : 0;

  return {
    stationuuid,
    name,
    countrycode,
    country,
    state,
    language,
    tags,
    favicon,
    url: url || urlResolved,
    url_resolved: urlResolved || url,
    homepage,
    codec,
    bitrate,
    lastcheckok,
    lastchecktime,
    lastcheckoktime,
    votes,
    clickcount,
  };
}

/**
 * Sanitizes and deduplicates a list of Radio Browser stations by `stationuuid`.
 */
export function sanitizeRadioStations(raw: unknown): RadioStation[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: RadioStation[] = [];
  for (const item of raw) {
    const clean = sanitizeRadioStation(item);
    if (!clean || seen.has(clean.stationuuid)) continue;
    seen.add(clean.stationuuid);
    out.push(clean);
    if (out.length >= RADIO_MAX_STATIONS_PER_COUNTRY) break;
  }
  return out;
}

/**
 * Extracts clean top genre tags from a station list for the compact filter bar.
 */
export function extractTopGenreTags(
  stations: ReadonlyArray<RadioStation>,
  maxTags: number = 14
): string[] {
  const counts = new Map<string, number>();
  for (const station of stations) {
    if (!station.tags) continue;
    const parts = station.tags.split(',');
    for (const part of parts) {
      const tag = part.trim().toLowerCase();
      if (!tag || tag.length < 2 || tag.length > 24) continue;
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, maxTags)
    .map(([tag]) => tag);
}

/**
 * Extracts the primary concise genre label for a station card.
 */
export function getPrimaryGenreLabel(tags: string | undefined): string {
  if (!tags) return '';
  const first = tags
    .split(',')
    .map((t) => t.trim())
    .find((t) => t.length >= 2 && t.length <= 28);
  if (!first) return '';
  return first.charAt(0).toUpperCase() + first.slice(1);
}

/**
 * Filters and sorts cached stations locally without issuing extra network requests.
 */
export function filterAndSortStations(
  stations: ReadonlyArray<RadioStation>,
  options: {
    search?: string;
    tag?: string;
    sortBy?: RadioSortMode;
  }
): RadioStation[] {
  const query = (options.search ?? '').trim().toLowerCase();
  const tagFilter = (options.tag ?? '').trim().toLowerCase();
  const sortBy: RadioSortMode = options.sortBy === 'name' ? 'name' : 'popularity';

  const filtered = stations.filter((s) => {
    if (query) {
      const matchName = s.name.toLowerCase().includes(query);
      const matchTags = s.tags.toLowerCase().includes(query);
      const matchState = s.state.toLowerCase().includes(query);
      if (!matchName && !matchTags && !matchState) return false;
    }
    if (tagFilter) {
      const tagList = s.tags
        .split(',')
        .map((t) => t.trim().toLowerCase());
      if (!tagList.includes(tagFilter) && !s.tags.toLowerCase().includes(tagFilter)) {
        return false;
      }
    }
    return true;
  });

  return filtered.sort((a, b) => {
    if (sortBy === 'name') {
      return a.name.localeCompare(b.name);
    }
    const okBonusA = a.lastcheckok === 1 ? 1000 : a.lastcheckok === 0 ? -10000 : 0;
    const okBonusB = b.lastcheckok === 1 ? 1000 : b.lastcheckok === 0 ? -10000 : 0;
    const recentA = parseLastCheckTimestamp(a.lastcheckoktime || a.lastchecktime) > 0 ? 50 : 0;
    const recentB = parseLastCheckTimestamp(b.lastcheckoktime || b.lastchecktime) > 0 ? 50 : 0;
    const scoreA = a.votes * 2 + a.clickcount + okBonusA + recentA;
    const scoreB = b.votes * 2 + b.clickcount + okBonusB + recentB;
    return scoreB - scoreA || a.name.localeCompare(b.name);
  });
}

// --- Rate-limiting & Timeout Fetch Helpers ---

let lastRequestAt = 0;

async function fetchJsonWithTimeout(
  url: string,
  fetchImpl: typeof fetch,
  timeoutMs: number
): Promise<unknown> {
  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller
    ? setTimeout(() => controller.abort(), timeoutMs)
    : null;
  try {
    const res = await fetchImpl(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controller?.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

async function applyRateLimit(minIntervalMs: number, now: () => number): Promise<void> {
  if (minIntervalMs <= 0) return;
  const elapsed = now() - lastRequestAt;
  if (elapsed < minIntervalMs) {
    await new Promise((resolve) => setTimeout(resolve, minIntervalMs - elapsed));
  }
  lastRequestAt = now();
}

/**
 * Discovers live Radio Browser API mirror servers using the official endpoint,
 * deduplicating and appending trusted fallback mirrors.
 */
export async function discoverRadioServers(
  opts: RadioFetchOptions = {}
): Promise<string[]> {
  const fetchImpl = opts.fetchImpl ?? fetch;
  const timeoutMs = opts.timeoutMs ?? RADIO_REQUEST_TIMEOUT_MS;
  const preferred = (opts.preferredServers ?? [])
    .map(sanitizeRadioServerHost)
    .filter(Boolean);

  if (opts.strictOfflineMode) {
    return Array.from(new Set([...preferred, ...RADIO_FALLBACK_SERVERS]));
  }

  try {
    const payload = await fetchJsonWithTimeout(
      RADIO_SERVER_DISCOVERY_URL,
      fetchImpl,
      timeoutMs
    );
    const discovered: string[] = [];
    if (Array.isArray(payload)) {
      for (const item of payload) {
        if (!item || typeof item !== 'object') continue;
        const host = sanitizeRadioServerHost(
          (item as { name?: unknown }).name
        );
        if (host && !discovered.includes(host)) {
          discovered.push(host);
        }
      }
    }
    const merged = Array.from(
      new Set([...discovered, ...preferred, ...RADIO_FALLBACK_SERVERS])
    );
    return merged.length > 0 ? merged : [...RADIO_FALLBACK_SERVERS];
  } catch {
    return Array.from(new Set([...preferred, ...RADIO_FALLBACK_SERVERS]));
  }
}

/**
 * Executes a Radio Browser API GET request with automatic failover across mirrors.
 */
export async function fetchFromRadioMirrors(
  pathAndQuery: string,
  opts: RadioFetchOptions = {}
): Promise<{ data: unknown; server: string }> {
  if (opts.strictOfflineMode) {
    throw new Error('offline-mode');
  }

  const fetchImpl = opts.fetchImpl ?? fetch;
  const timeoutMs = opts.timeoutMs ?? RADIO_REQUEST_TIMEOUT_MS;
  const minIntervalMs = opts.minIntervalMs ?? RADIO_MIN_REQUEST_INTERVAL_MS;
  const now = opts.now ?? Date.now;

  await applyRateLimit(minIntervalMs, now);

  const serverPool = Array.from(
    new Set([
      ...(opts.preferredServers ?? []).map(sanitizeRadioServerHost).filter(Boolean),
      ...RADIO_FALLBACK_SERVERS,
    ])
  );

  let lastError: unknown = new Error('no-servers');
  for (const host of serverPool) {
    const url = `https://${host}${pathAndQuery.startsWith('/') ? '' : '/'}${pathAndQuery}`;
    try {
      const data = await fetchJsonWithTimeout(url, fetchImpl, timeoutMs);
      return { data, server: host };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

/**
 * Fetches all available countries from Radio Browser API.
 */
export async function fetchRadioCountries(
  opts: RadioFetchOptions = {}
): Promise<{ countries: RadioCountry[]; server: string; servers: string[] }> {
  const servers = await discoverRadioServers(opts);
  const { data, server } = await fetchFromRadioMirrors(
    '/json/countries?order=stationcount&reverse=true&hidebroken=true',
    {
      ...opts,
      preferredServers: servers,
    }
  );
  const countries = sanitizeRadioCountries(data);
  if (countries.length === 0) {
    throw new Error('empty-countries');
  }
  return { countries, server, servers };
}

/**
 * Fetches radio stations for a specific ISO 3166-1 alpha-2 country code.
 */
export async function fetchStationsByCountry(
  query: RadioStationQuery,
  opts: RadioFetchOptions = {}
): Promise<{ stations: RadioStation[]; server: string }> {
  const code = (query.countryCode || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) {
    throw new Error('invalid-country-code');
  }
  const limit = Math.min(
    RADIO_MAX_STATIONS_PER_COUNTRY,
    Math.max(10, Math.round(query.limit ?? 120))
  );
  const offset = Math.max(0, Math.round(query.offset ?? 0));
  const order = query.sortBy === 'name' ? 'name' : 'votes';
  const reverse = order === 'votes' ? 'true' : 'false';

  const params = new URLSearchParams({
    order,
    reverse,
    hidebroken: 'true',
    limit: String(limit),
    offset: String(offset),
  });

  if (query.search && query.search.trim()) {
    params.set('name', query.search.trim().slice(0, 64));
  }
  if (query.tag && query.tag.trim()) {
    params.set('tag', query.tag.trim().slice(0, 32));
  }

  const { data, server } = await fetchFromRadioMirrors(
    `/json/stations/bycountrycodeexact/${encodeURIComponent(code)}?${params.toString()}`,
    opts
  );
  const sanitized = sanitizeRadioStations(data);
  // Exclude stations explicitly marked broken (lastcheckok === 0) while preserving confirmed (1) & unconfirmed (-1)
  return {
    stations: sanitized.filter((s) => s.lastcheckok !== 0),
    server,
  };
}

/**
 * Sends a non-blocking click registration beacon to Radio Browser API when a station is selected.
 */
export async function registerStationClick(
  stationuuid: string,
  opts: RadioFetchOptions = {}
): Promise<boolean> {
  if (opts.strictOfflineMode || !stationuuid || !/^[a-zA-Z0-9-]{8,80}$/.test(stationuuid)) {
    return false;
  }
  try {
    await fetchFromRadioMirrors(`/json/url/${encodeURIComponent(stationuuid)}`, {
      ...opts,
      timeoutMs: Math.min(3500, opts.timeoutMs ?? 3500),
      minIntervalMs: 0,
    });
    return true;
  } catch {
    return false;
  }
}

// --- Catalog Cache Storage (chrome.storage.local + localStorage fallback) ---

function getChromeLocal(): {
  get: (keys: string[], cb: (res: Record<string, unknown>) => void) => void;
  set: (items: Record<string, unknown>, cb?: () => void) => void;
} | null {
  const g = globalThis as unknown as {
    chrome?: {
      storage?: {
        local?: {
          get: (keys: string[], cb: (res: Record<string, unknown>) => void) => void;
          set: (items: Record<string, unknown>, cb?: () => void) => void;
        };
      };
    };
  };
  return g.chrome?.storage?.local ?? null;
}

export function createEmptyRadioCatalogCache(): RadioCatalogCache {
  return {
    updatedAt: 0,
    servers: [...RADIO_FALLBACK_SERVERS],
    countries: [],
    stationsByCountry: {},
  };
}

export function sanitizeRadioCatalogCache(raw: unknown): RadioCatalogCache {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createEmptyRadioCatalogCache();
  }
  const obj = raw as Record<string, unknown>;
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) && obj.updatedAt > 0
      ? obj.updatedAt
      : 0;
  const servers = Array.isArray(obj.servers)
    ? Array.from(
        new Set(obj.servers.map(sanitizeRadioServerHost).filter(Boolean))
      )
    : [...RADIO_FALLBACK_SERVERS];
  const countries = sanitizeRadioCountries(obj.countries);
  const stationsByCountry: RadioCatalogCache['stationsByCountry'] = {};
  if (obj.stationsByCountry && typeof obj.stationsByCountry === 'object') {
    for (const [key, entry] of Object.entries(
      obj.stationsByCountry as Record<string, unknown>
    )) {
      const code = key.trim().toUpperCase();
      if (!/^[A-Z]{2}$/.test(code) || !entry || typeof entry !== 'object') continue;
      const eObj = entry as Record<string, unknown>;
      const stations = sanitizeRadioStations(eObj.stations);
      const entryUpdatedAt =
        typeof eObj.updatedAt === 'number' && Number.isFinite(eObj.updatedAt)
          ? eObj.updatedAt
          : 0;
      if (stations.length > 0) {
        stationsByCountry[code] = { updatedAt: entryUpdatedAt, stations };
      }
    }
  }
  return {
    updatedAt,
    servers: servers.length > 0 ? servers : [...RADIO_FALLBACK_SERVERS],
    countries,
    stationsByCountry,
  };
}

export async function loadRadioCatalogCache(): Promise<RadioCatalogCache> {
  const local = getChromeLocal();
  if (local) {
    return new Promise((resolve) => {
      try {
        local.get([RADIO_CACHE_STORAGE_KEY], (res) => {
          resolve(sanitizeRadioCatalogCache(res?.[RADIO_CACHE_STORAGE_KEY]));
        });
      } catch {
        resolve(createEmptyRadioCatalogCache());
      }
    });
  }
  try {
    const raw = globalThis.localStorage?.getItem(RADIO_CACHE_STORAGE_KEY);
    if (!raw) return createEmptyRadioCatalogCache();
    return sanitizeRadioCatalogCache(JSON.parse(raw));
  } catch {
    return createEmptyRadioCatalogCache();
  }
}

export async function saveRadioCatalogCache(cache: RadioCatalogCache): Promise<void> {
  const clean = sanitizeRadioCatalogCache(cache);
  // Keep at most 12 countries cached in storage to keep local footprint tiny
  const entries = Object.entries(clean.stationsByCountry)
    .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
    .slice(0, 12);
  const trimmed: RadioCatalogCache = {
    ...clean,
    stationsByCountry: Object.fromEntries(entries),
  };

  const local = getChromeLocal();
  if (local) {
    return new Promise((resolve) => {
      try {
        local.set({ [RADIO_CACHE_STORAGE_KEY]: trimmed }, () => resolve());
      } catch {
        resolve();
      }
    });
  }
  try {
    globalThis.localStorage?.setItem(
      RADIO_CACHE_STORAGE_KEY,
      JSON.stringify(trimmed)
    );
  } catch {
    // Ignore storage quota errors
  }
}

// --- Logo Cache (tracks loaded & failed favicons to avoid repeated broken requests) ---

const memoryLogoCache = new Map<string, RadioLogoCacheEntry>();
let logoCacheLoaded = false;

export function sanitizeLogoCache(raw: unknown): Record<string, RadioLogoCacheEntry> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, RadioLogoCacheEntry> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const url = sanitizeRadioUrl(k);
    if (!url || !v || typeof v !== 'object') continue;
    const obj = v as Record<string, unknown>;
    const status = obj.status === 'ok' ? 'ok' : obj.status === 'failed' ? 'failed' : null;
    if (!status) continue;
    const checkedAt =
      typeof obj.checkedAt === 'number' && Number.isFinite(obj.checkedAt)
        ? obj.checkedAt
        : Date.now();
    out[url] = { url, status, checkedAt };
  }
  return out;
}

export async function ensureLogoCacheLoaded(): Promise<void> {
  if (logoCacheLoaded) return;
  logoCacheLoaded = true;
  const local = getChromeLocal();
  if (local) {
    const data = await new Promise<Record<string, unknown>>((resolve) => {
      try {
        local.get([RADIO_LOGO_CACHE_STORAGE_KEY], (res) => {
          resolve(res && typeof res === 'object' ? res : {});
        });
      } catch {
        resolve({});
      }
    });
    const parsed = sanitizeLogoCache(data[RADIO_LOGO_CACHE_STORAGE_KEY]);
    for (const [url, entry] of Object.entries(parsed)) {
      memoryLogoCache.set(url, entry);
    }
    return;
  }
  try {
    const raw = globalThis.localStorage?.getItem(RADIO_LOGO_CACHE_STORAGE_KEY);
    if (raw) {
      const parsed = sanitizeLogoCache(JSON.parse(raw));
      for (const [url, entry] of Object.entries(parsed)) {
        memoryLogoCache.set(url, entry);
      }
    }
  } catch {
    // Ignore
  }
}

export function getCachedLogoStatus(
  url: string,
  now: number = Date.now()
): 'ok' | 'failed' | 'unknown' {
  const clean = sanitizeRadioUrl(url);
  if (!clean) return 'failed';
  const entry = memoryLogoCache.get(clean);
  if (!entry) return 'unknown';
  // Retry failed favicons only after 24 hours; keep successful ones for 7 days
  const ttlMs = entry.status === 'failed' ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
  if (now - entry.checkedAt > ttlMs) {
    return 'unknown';
  }
  return entry.status;
}

let persistLogoTimer: ReturnType<typeof setTimeout> | null = null;

export function recordLogoStatus(url: string, status: 'ok' | 'failed'): void {
  const clean = sanitizeRadioUrl(url);
  if (!clean) return;
  memoryLogoCache.set(clean, { url: clean, status, checkedAt: Date.now() });

  if (memoryLogoCache.size > RADIO_MAX_LOGO_CACHE_ENTRIES) {
    const oldest = Array.from(memoryLogoCache.entries())
      .sort((a, b) => a[1].checkedAt - b[1].checkedAt)
      .slice(0, memoryLogoCache.size - RADIO_MAX_LOGO_CACHE_ENTRIES);
    for (const [k] of oldest) memoryLogoCache.delete(k);
  }

  if (persistLogoTimer !== null) return;
  persistLogoTimer = setTimeout(() => {
    persistLogoTimer = null;
    const obj: Record<string, RadioLogoCacheEntry> = {};
    for (const [k, v] of memoryLogoCache.entries()) obj[k] = v;
    const local = getChromeLocal();
    if (local) {
      try {
        local.set({ [RADIO_LOGO_CACHE_STORAGE_KEY]: obj }, () => undefined);
      } catch {
        // Ignore
      }
      return;
    }
    try {
      globalThis.localStorage?.setItem(
        RADIO_LOGO_CACHE_STORAGE_KEY,
        JSON.stringify(obj)
      );
    } catch {
      // Ignore
    }
  }, 600);
}

// --- Section 10A: Fast Station Availability Filtering & Temporary Exclusion Store ---

export type RadioExclusionReason = 'api-broken' | 'probe-dead' | 'playback-network-error';

export interface RadioExcludedStationEntry {
  stationuuid: string;
  countryCode: string;
  reason: RadioExclusionReason;
  excludedAt: number;
}

export interface RadioExclusionStore {
  cycleStartedAt: number;
  excluded: Record<string, RadioExcludedStationEntry>;
}

export type RadioProbeResult = 'ok' | 'dead' | 'unknown';

export function parseLastCheckTimestamp(raw: string | undefined): number {
  if (!raw || typeof raw !== 'string') return 0;
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  // Normalize Radio Browser SQL format "YYYY-MM-DD HH:mm:ss" to ISO UTC
  const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed)
    ? `${trimmed.replace(' ', 'T')}Z`
    : trimmed;
  const ts = Date.parse(iso);
  return Number.isFinite(ts) && ts > 0 ? ts : 0;
}

/**
 * Filters out stations confirmed broken by API (`lastcheckok === 0`) or present
 * in the temporary exclusion store. Never touches user favorites.
 */
export function filterAvailableStations(
  stations: ReadonlyArray<RadioStation>,
  excludedIds: ReadonlySet<string> | Record<string, unknown>
): RadioStation[] {
  const isExcluded =
    excludedIds instanceof Set
      ? (id: string) => excludedIds.has(id)
      : (id: string) => Object.prototype.hasOwnProperty.call(excludedIds, id);
  return stations.filter((s) => s.lastcheckok !== 0 && !isExcluded(s.stationuuid));
}

/**
 * Classifies an HTTP probe status without falsely condemning CORS/405/timeout streams.
 * Only explicit permanent missing statuses (404, 410) are treated as confirmed dead.
 */
export function classifyProbeResponseStatus(status: number): RadioProbeResult {
  if (status === 404 || status === 410) return 'dead';
  if ((status >= 200 && status < 300) || (status >= 300 && status < 400)) return 'ok';
  // 403/405/501/429/500/503 often happen with Icecast/Shoutcast headers or anti-bot limits
  return 'unknown';
}

/**
 * Determines whether an actual playback failure represents a confirmed network death
 * that warrants temporary exclusion (strictly ignores pause, abort, autoplay, mixed-content,
 * and unsupported codec/format errors).
 */
export function isConfirmedNetworkPlaybackError(
  status: string,
  errorCode: string | null | undefined
): boolean {
  if (status !== 'error') return false;
  return errorCode === 'connection-failed';
}

/**
 * Performs a lightweight non-audio availability check for a single unconfirmed stream.
 * Cancels the response body immediately after headers arrive so no audio is downloaded or played.
 * Timeouts, CORS blocks, and unsupported methods safely return `'unknown'`.
 */
export async function probeStationStreamQuick(
  station: Pick<RadioStation, 'url_resolved' | 'url'>,
  opts: {
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    signal?: AbortSignal;
    strictOfflineMode?: boolean;
  } = {}
): Promise<RadioProbeResult> {
  if (opts.strictOfflineMode) return 'unknown';
  const url = pickPreferredStreamUrl(station);
  if (!url) return 'dead';

  const fetchImpl = opts.fetchImpl ?? fetch;
  const timeoutMs = opts.timeoutMs ?? RADIO_PROBE_TIMEOUT_MS;
  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  const onOuterAbort = () => controller?.abort();
  if (opts.signal && controller) {
    if (opts.signal.aborted) return 'unknown';
    opts.signal.addEventListener('abort', onOuterAbort, { once: true });
  }
  const timer = controller
    ? setTimeout(() => controller.abort(), timeoutMs)
    : null;

  try {
    // Use GET with tiny Range instead of HEAD-only (many Icecast/Shoutcast servers reject HEAD)
    const res = await fetchImpl(url, {
      method: 'GET',
      headers: { Range: 'bytes=0-1' },
      referrerPolicy: 'no-referrer',
      credentials: 'omit',
      signal: controller?.signal,
    });
    const verdict = classifyProbeResponseStatus(res.status);
    try {
      await res.body?.cancel();
    } catch {
      // Ignore cancel errors
    }
    return verdict;
  } catch {
    // Timeout, AbortError, or CORS TypeError never proves the stream is dead
    return 'unknown';
  } finally {
    if (timer !== null) clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onOuterAbort);
  }
}

/**
 * Probes only unconfirmed stations (`lastcheckok !== 1`) with bounded concurrency.
 * Returns only station UUIDs that were reliably confirmed `'dead'`.
 */
export async function probeUnconfirmedStations(
  stations: ReadonlyArray<RadioStation>,
  opts: {
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
    maxConcurrent?: number;
    maxToCheck?: number;
    signal?: AbortSignal;
    strictOfflineMode?: boolean;
  } = {}
): Promise<string[]> {
  if (opts.strictOfflineMode) return [];
  const maxConcurrent = Math.max(1, Math.min(4, opts.maxConcurrent ?? RADIO_PROBE_MAX_CONCURRENT));
  const maxToCheck = Math.max(0, opts.maxToCheck ?? 12);
  const candidates = stations
    .filter((s) => s.lastcheckok !== 1 && s.lastcheckok !== 0)
    .slice(0, maxToCheck);
  if (candidates.length === 0) return [];

  const confirmedDead: string[] = [];
  let cursor = 0;

  const worker = async () => {
    while (cursor < candidates.length && !opts.signal?.aborted) {
      const idx = cursor++;
      const station = candidates[idx];
      const verdict = await probeStationStreamQuick(station, opts);
      if (verdict === 'dead') {
        confirmedDead.push(station.stationuuid);
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(maxConcurrent, candidates.length) }, () => worker())
  );
  return confirmedDead;
}

export function createEmptyRadioExclusionStore(
  now: number = Date.now()
): RadioExclusionStore {
  return {
    cycleStartedAt: now,
    excluded: {},
  };
}

export function sanitizeRadioExclusionStore(raw: unknown): RadioExclusionStore {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createEmptyRadioExclusionStore();
  }
  const obj = raw as Record<string, unknown>;
  const cycleStartedAt =
    typeof obj.cycleStartedAt === 'number' && Number.isFinite(obj.cycleStartedAt)
      ? obj.cycleStartedAt
      : Date.now();
  const excluded: Record<string, RadioExcludedStationEntry> = {};
  if (obj.excluded && typeof obj.excluded === 'object' && !Array.isArray(obj.excluded)) {
    const entries = Object.entries(obj.excluded as Record<string, unknown>).slice(0, 600);
    for (const [key, val] of entries) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
      if (!val || typeof val !== 'object') continue;
      const e = val as Record<string, unknown>;
      const id = typeof e.stationuuid === 'string' ? e.stationuuid.trim().slice(0, 80) : key.trim().slice(0, 80);
      if (!id || id === '__proto__' || id === 'constructor' || id === 'prototype') continue;
      const reason: RadioExclusionReason =
        e.reason === 'api-broken' || e.reason === 'probe-dead' || e.reason === 'playback-network-error'
          ? e.reason
          : 'probe-dead';
      const countryCode =
        typeof e.countryCode === 'string' ? e.countryCode.trim().toUpperCase().slice(0, 2) : '';
      const excludedAt =
        typeof e.excludedAt === 'number' && Number.isFinite(e.excludedAt)
          ? e.excludedAt
          : Date.now();
      excluded[id] = { stationuuid: id, countryCode, reason, excludedAt };
    }
  }
  return { cycleStartedAt, excluded };
}

/**
 * Reconciles the temporary exclusion list during a scheduled (96h) or manual catalog refresh.
 * Previously excluded stations that return healthy (`lastcheckok === 1`) in fresh API data are restored;
 * stations explicitly broken (`lastcheckok === 0`) remain excluded.
 */
export function reconcileExcludedStationsOnRefresh(
  store: RadioExclusionStore,
  freshStationsByCountry: ReadonlyArray<RadioStation>,
  countryCode: string,
  now: number = Date.now()
): RadioExclusionStore {
  const code = (countryCode || '').trim().toUpperCase();
  const nextExcluded: Record<string, RadioExcludedStationEntry> = { ...store.excluded };
  const freshById = new Map<string, RadioStation>();
  for (const s of freshStationsByCountry) {
    freshById.set(s.stationuuid, s);
  }

  for (const [id, entry] of Object.entries(nextExcluded)) {
    if (code && entry.countryCode && entry.countryCode !== code) continue;
    const fresh = freshById.get(id);
    if (fresh && fresh.lastcheckok === 1) {
      // Station recovered in the fresh catalog — restore it automatically!
      // (Note: playback-network-error entries are also re-tested cleanly on a new 96h cycle)
      delete nextExcluded[id];
    } else if (fresh && fresh.lastcheckok === 0) {
      nextExcluded[id] = {
        ...entry,
        reason: 'api-broken',
        excludedAt: now,
      };
    }
  }

  // Record any freshly returned explicitly broken stations
  for (const s of freshStationsByCountry) {
    if (s.lastcheckok === 0) {
      nextExcluded[s.stationuuid] = {
        stationuuid: s.stationuuid,
        countryCode: s.countrycode || code,
        reason: 'api-broken',
        excludedAt: now,
      };
    }
  }

  return {
    cycleStartedAt: now,
    excluded: nextExcluded,
  };
}

let exclusionChannel: BroadcastChannel | null = null;
function getExclusionBroadcast(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!exclusionChannel) {
    exclusionChannel = new BroadcastChannel('nexus_radio_sync_v1');
  }
  return exclusionChannel;
}

export async function loadRadioExclusionStore(): Promise<RadioExclusionStore> {
  const local = getChromeLocal();
  if (local) {
    return new Promise((resolve) => {
      try {
        local.get([RADIO_EXCLUDED_STORAGE_KEY], (res) => {
          resolve(sanitizeRadioExclusionStore(res?.[RADIO_EXCLUDED_STORAGE_KEY]));
        });
      } catch {
        resolve(createEmptyRadioExclusionStore());
      }
    });
  }
  try {
    const raw = globalThis.localStorage?.getItem(RADIO_EXCLUDED_STORAGE_KEY);
    if (!raw) return createEmptyRadioExclusionStore();
    return sanitizeRadioExclusionStore(JSON.parse(raw));
  } catch {
    return createEmptyRadioExclusionStore();
  }
}

export async function saveRadioExclusionStore(
  store: RadioExclusionStore
): Promise<void> {
  const clean = sanitizeRadioExclusionStore(store);
  const local = getChromeLocal();
  if (local) {
    await new Promise<void>((resolve) => {
      try {
        local.set({ [RADIO_EXCLUDED_STORAGE_KEY]: clean }, () => resolve());
      } catch {
        resolve();
      }
    });
  } else {
    try {
      globalThis.localStorage?.setItem(
        RADIO_EXCLUDED_STORAGE_KEY,
        JSON.stringify(clean)
      );
    } catch {
      // Ignore quota errors
    }
  }
  try {
    getExclusionBroadcast()?.postMessage({
      type: 'exclusions-updated',
      store: clean,
    });
  } catch {
    // Ignore broadcast errors
  }
}

export function subscribeRadioExclusions(
  listener: (store: RadioExclusionStore) => void
): () => void {
  const onBroadcast = (ev: MessageEvent) => {
    const data = ev.data as { type?: string; store?: unknown } | null;
    if (data?.type === 'exclusions-updated' && data.store) {
      listener(sanitizeRadioExclusionStore(data.store));
    }
  };
  const ch = getExclusionBroadcast();
  ch?.addEventListener('message', onBroadcast);

  const onStorage = (ev: StorageEvent) => {
    if (ev.key === RADIO_EXCLUDED_STORAGE_KEY && ev.newValue) {
      try {
        listener(sanitizeRadioExclusionStore(JSON.parse(ev.newValue)));
      } catch {
        // Ignore
      }
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', onStorage);
  }
  return () => {
    ch?.removeEventListener('message', onBroadcast);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', onStorage);
    }
  };
}


/**
 * Pure TTL freshness & strict URL validation helpers for Weather, Currency,
 * and Favicon caches. Decoupled from React/DOM so they can be unit-tested directly.
 */

export const WEATHER_CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes
export const DEFAULT_CURRENCY_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
export const FAVICON_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const ALLOWED_ICON_CACHE_PROTOCOLS: ReadonlySet<string> = new Set([
  'https:',
  'http:',
  'chrome-extension:',
]);

export interface CacheFreshnessResult {
  fresh: boolean;
  remainingMs: number;
}

/**
 * Strictly validates a cached favicon URL via `new URL()`.
 * Allows only `https:`, `http:`, and `chrome-extension:` protocols without embedded credentials.
 */
export function sanitizeCachedFaviconUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    if (!ALLOWED_ICON_CACHE_PROTOCOLS.has(parsed.protocol)) {
      return null;
    }
    if (parsed.username || parsed.password) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Checks whether a cached favicon timestamp is still within its TTL window.
 */
export function isFaviconCacheEntryFresh(
  cachedAt: number,
  now: number = Date.now(),
  ttlMs: number = FAVICON_CACHE_TTL_MS
): boolean {
  if (!Number.isFinite(cachedAt) || cachedAt <= 0) return false;
  if (!Number.isFinite(now) || !Number.isFinite(ttlMs) || ttlMs <= 0) return false;
  const age = now - cachedAt;
  return age >= 0 && age < ttlMs;
}

export interface WeatherCacheCandidate {
  city?: string;
  latitude?: number;
  longitude?: number;
  tempC?: number;
  category?: string;
  timestamp?: number;
}

/**
 * Determines whether cached `weather_v4` data matches the requested location
 * and is still fresh within the 20-minute TTL window.
 */
export function isWeatherCacheFresh(
  cached: WeatherCacheCandidate | null | undefined,
  params: {
    city: string;
    latitude: number;
    longitude: number;
    now?: number;
    ttlMs?: number;
  }
): CacheFreshnessResult {
  const {
    city,
    latitude,
    longitude,
    now = Date.now(),
    ttlMs = WEATHER_CACHE_TTL_MS,
  } = params;

  if (
    !cached ||
    typeof cached.tempC !== 'number' ||
    !Number.isFinite(cached.tempC) ||
    !cached.category ||
    typeof cached.timestamp !== 'number' ||
    !Number.isFinite(cached.timestamp) ||
    cached.timestamp <= 0
  ) {
    return { fresh: false, remainingMs: 0 };
  }

  const age = now - cached.timestamp;
  if (age < 0 || age >= ttlMs) {
    return { fresh: false, remainingMs: 0 };
  }

  const hasCachedCoords =
    typeof cached.latitude === 'number' &&
    Number.isFinite(cached.latitude) &&
    typeof cached.longitude === 'number' &&
    Number.isFinite(cached.longitude);

  if (hasCachedCoords) {
    const coordMatch =
      Math.abs((cached.latitude as number) - latitude) <= 0.02 &&
      Math.abs((cached.longitude as number) - longitude) <= 0.02;
    if (!coordMatch) {
      return { fresh: false, remainingMs: 0 };
    }
  } else {
    const cachedCity = (cached.city || '').trim().toLowerCase();
    const targetCity = city.trim().toLowerCase();
    if (!cachedCity || cachedCity !== targetCity) {
      return { fresh: false, remainingMs: 0 };
    }
  }

  return {
    fresh: true,
    remainingMs: Math.max(1000, ttlMs - age),
  };
}

export interface CurrencyCacheCandidate {
  base?: string;
  rates?: Record<string, number>;
  timestamp?: number;
}

/**
 * Determines whether cached `currency_v1` rates match the selected base currency
 * and are still fresh within the configured refresh TTL window.
 */
export function isCurrencyCacheFresh(
  cached: CurrencyCacheCandidate | null | undefined,
  params: {
    baseCurrency: string;
    now?: number;
    ttlMs?: number;
  }
): CacheFreshnessResult {
  const {
    baseCurrency,
    now = Date.now(),
    ttlMs = DEFAULT_CURRENCY_CACHE_TTL_MS,
  } = params;

  if (
    !cached ||
    typeof cached.base !== 'string' ||
    cached.base.toUpperCase() !== baseCurrency.toUpperCase() ||
    !cached.rates ||
    typeof cached.rates !== 'object' ||
    Object.keys(cached.rates).length === 0 ||
    typeof cached.timestamp !== 'number' ||
    !Number.isFinite(cached.timestamp) ||
    cached.timestamp <= 0
  ) {
    return { fresh: false, remainingMs: 0 };
  }

  const age = now - cached.timestamp;
  if (age < 0 || age >= ttlMs) {
    return { fresh: false, remainingMs: 0 };
  }

  return {
    fresh: true,
    remainingMs: Math.max(1000, ttlMs - age),
  };
}

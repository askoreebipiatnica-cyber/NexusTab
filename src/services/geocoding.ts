import { LanguageCode } from '../i18n';
import {
  formatCoordinatesShort,
  formatGeocodingRegionCountry,
} from '../state/domain';

export interface GeocodingApiResultItem {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  country_code?: string;
  admin1?: string;
}

export interface WorldwideSearchResult {
  results: GeocodingApiResultItem[];
  offlineBlocked: boolean;
  error: boolean;
}

export interface DetectedBrowserLocation {
  ok: boolean;
  reason?: 'unsupported' | 'offline' | 'denied' | 'timeout' | 'unavailable';
  city?: string;
  admin1?: string;
  country?: string;
  countryCode?: string;
  latitude?: number;
  longitude?: number;
}

export const GEOCODING_SEARCH_DEBOUNCE_MS = 350;
export const GEOCODING_DEFAULT_COUNT = 10;
const GEOLOCATION_TIMEOUT_MS = 8000;
const GEOCODING_FETCH_TIMEOUT_MS = 8000;

/**
 * Format a worldwide geocoding item into "Settlement · Region, Country" (deduplicated).
 */
export function formatGeocodingEntryLabel(
  name: string,
  admin1?: string,
  country?: string
): string {
  const cleanName = name.trim();
  const regionCountry = formatGeocodingRegionCountry(cleanName, admin1, country);
  if (!regionCountry) return cleanName;
  return `${cleanName} · ${regionCountry}`;
}

/**
 * Build Open-Meteo worldwide Geocoding API URL (zero API keys required).
 */
export function buildOpenMeteoGeocodingUrl(
  query: string,
  language: LanguageCode,
  count: number = GEOCODING_DEFAULT_COUNT
): string {
  const safeCount = Math.min(20, Math.max(1, Math.round(count)));
  return `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    query.trim()
  )}&count=${safeCount}&language=${encodeURIComponent(language)}&format=json`;
}

/**
 * Search any city, town, or village worldwide using Open-Meteo Geocoding API.
 * Strictly blocks network requests when `offlineMode === true`.
 */
export async function searchWorldwideLocations(params: {
  query: string;
  language: LanguageCode;
  count?: number;
  signal?: AbortSignal;
  offlineMode?: boolean;
}): Promise<WorldwideSearchResult> {
  const {
    query,
    language,
    count = GEOCODING_DEFAULT_COUNT,
    signal,
    offlineMode = false,
  } = params;

  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return { results: [], offlineBlocked: false, error: false };
  }

  if (offlineMode) {
    return { results: [], offlineBlocked: true, error: false };
  }

  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const url = buildOpenMeteoGeocodingUrl(trimmed, language, count);
  const controller = new AbortController();
  const handleExternalAbort = () => controller.abort();
  signal?.addEventListener('abort', handleExternalAbort, { once: true });
  const timeoutId = setTimeout(() => controller.abort(), GEOCODING_FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      return { results: [], offlineBlocked: false, error: true };
    }
    const payload = (await response.json()) as {
      results?: GeocodingApiResultItem[];
    };
    const rawList = Array.isArray(payload.results) ? payload.results : [];
    const results = rawList.filter(
      (item): item is GeocodingApiResultItem =>
        Boolean(item) &&
        typeof item.name === 'string' &&
        typeof item.latitude === 'number' &&
        Number.isFinite(item.latitude) &&
        typeof item.longitude === 'number' &&
        Number.isFinite(item.longitude)
    );
    return { results, offlineBlocked: false, error: false };
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }
    return { results: [], offlineBlocked: false, error: true };
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', handleExternalAbort);
  }
}

/**
 * Resolve current user location via Browser Geolocation API + Nominatim reverse geocoding.
 * Refuses external network reverse-geocoding if `offlineMode` is true.
 */
export async function detectCurrentBrowserLocation(params: {
  language: LanguageCode;
  fallbackCityLabel: string;
  offlineMode?: boolean;
}): Promise<DetectedBrowserLocation> {
  const { language, fallbackCityLabel, offlineMode = false } = params;

  if (offlineMode) {
    return { ok: false, reason: 'offline' };
  }

  const nav = globalThis.navigator;
  if (!nav || !nav.geolocation || typeof nav.geolocation.getCurrentPosition !== 'function') {
    return { ok: false, reason: 'unsupported' };
  }

  const coords = await new Promise<
    { ok: true; lat: number; lon: number } | { ok: false; reason: 'denied' | 'timeout' | 'unavailable' }
  >((resolve) => {
    nav.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          ok: true,
          lat: Number(pos.coords.latitude.toFixed(4)),
          lon: Number(pos.coords.longitude.toFixed(4)),
        });
      },
      (err) => {
        if (err.code === 1) {
          resolve({ ok: false, reason: 'denied' });
        } else if (err.code === 3) {
          resolve({ ok: false, reason: 'timeout' });
        } else {
          resolve({ ok: false, reason: 'unavailable' });
        }
      },
      {
        enableHighAccuracy: false,
        timeout: GEOLOCATION_TIMEOUT_MS,
        maximumAge: 300000,
      }
    );
  });

  if (!coords.ok) {
    return { ok: false, reason: coords.reason };
  }

  let resolvedCity = fallbackCityLabel;
  let resolvedAdmin1: string | undefined = undefined;
  let resolvedCountry = formatCoordinatesShort(coords.lat, coords.lon);
  let resolvedCode: string | undefined = undefined;

  const revController = new AbortController();
  const revTimeoutId = setTimeout(
    () => revController.abort(),
    GEOCODING_FETCH_TIMEOUT_MS
  );
  try {
    const revUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.lat}&lon=${coords.lon}&accept-language=${encodeURIComponent(
      language
    )}`;
    const revRes = await fetch(revUrl, {
      signal: revController.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: { Accept: 'application/json' },
    });
    if (revRes.ok) {
      const revJson = (await revRes.json()) as {
        address?: {
          city?: string;
          town?: string;
          village?: string;
          hamlet?: string;
          state?: string;
          country?: string;
          country_code?: string;
        };
      };
      const addr = revJson.address;
      if (addr) {
        resolvedCity =
          addr.city ||
          addr.town ||
          addr.village ||
          addr.hamlet ||
          addr.state ||
          resolvedCity;
        resolvedAdmin1 = addr.state;
        resolvedCountry = addr.country || resolvedCountry;
        resolvedCode = addr.country_code?.toUpperCase();
      }
    }
  } catch {
    // Keep coordinate fallback
  } finally {
    clearTimeout(revTimeoutId);
  }

  return {
    ok: true,
    city: resolvedCity,
    admin1: resolvedAdmin1,
    country: resolvedCountry,
    countryCode: resolvedCode,
    latitude: coords.lat,
    longitude: coords.lon,
  };
}

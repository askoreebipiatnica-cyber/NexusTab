import { mapWmoCodeToCategory, WeatherVisualCategory } from '../state/domain';
import { getIntlLocaleForLanguage, LanguageCode } from '../i18n';

export type WeatherProviderName = 'MET.no' | 'Open-Meteo' | 'wttr.in';

export interface WeatherData {
  city: string;
  country: string;
  countryCode?: string;
  latitude?: number;
  longitude?: number;
  tempC: number;
  feelsLikeC: number;
  windSpeedMs: number;
  precipitationMm: number;
  category: WeatherVisualCategory;
  provider: WeatherProviderName;
  updatedAt: string;
  timestamp: number;
}

const REQUEST_TIMEOUT_MS = 5000;

/**
 * Determine whether current local time corresponds to night hours (21:00–05:59).
 */
export function isLocalNightTime(date: Date = new Date()): boolean {
  const hour = date.getHours();
  return hour < 6 || hour >= 21;
}

/**
 * Compute apparent ("feels like") temperature in °C from air temperature, wind speed (m/s), and relative humidity (%).
 */
export function computeFeelsLikeC(
  tempC: number,
  windSpeedMs: number,
  humidityPct: number = 65
): number {
  const windKmh = windSpeedMs * 3.6;
  // Wind chill formula for cold temperatures
  if (tempC <= 10 && windKmh > 4.8) {
    const wc =
      13.12 +
      0.6215 * tempC -
      11.37 * Math.pow(windKmh, 0.16) +
      0.3965 * tempC * Math.pow(windKmh, 0.16);
    return Number(wc.toFixed(1));
  }
  // Australian Apparent Temperature (Steadman) approximation
  const vaporPressure =
    (humidityPct / 100) *
    6.105 *
    Math.exp((17.27 * tempC) / (237.7 + tempC));
  const apparent = tempC + 0.33 * vaporPressure - 0.7 * windSpeedMs - 4.0;
  return Number(apparent.toFixed(1));
}

/**
 * Map MET.no Locationforecast 2.0 `symbol_code` to unified Apple Weather scene category.
 */
export function mapMetNoSymbolToCategory(
  symbolCode: string,
  fallbackIsNight: boolean = false
): WeatherVisualCategory {
  const code = (symbolCode || '').toLowerCase().trim();
  if (!code) {
    return fallbackIsNight ? 'clear-night' : 'clear-day';
  }
  if (code.includes('thunder')) return 'storm';
  if (code.includes('snow') || code.includes('sleet')) return 'snow';
  if (code.includes('rain') || code.includes('drizzle')) return 'rain';
  if (code.includes('fog')) return 'fog';
  if (code.startsWith('partlycloudy') || code.startsWith('fair')) {
    return 'partly-cloudy';
  }
  if (code.startsWith('cloudy')) return 'cloudy';
  if (code.startsWith('clearsky')) {
    if (code.endsWith('_night') || code.endsWith('_polartwilight')) {
      return 'clear-night';
    }
    if (code.endsWith('_day')) {
      return 'clear-day';
    }
    return fallbackIsNight ? 'clear-night' : 'clear-day';
  }
  return fallbackIsNight ? 'clear-night' : 'clear-day';
}

/**
 * Map wttr.in (WWO) weather code to unified Apple Weather scene category.
 */
export function mapWttrCodeToCategory(
  code: number,
  isNight: boolean = false
): WeatherVisualCategory {
  if (code === 113) return isNight ? 'clear-night' : 'clear-day';
  if (code === 116) return 'partly-cloudy';
  if (code === 119 || code === 122) return 'cloudy';
  if (code === 143 || code === 248 || code === 260) return 'fog';
  if (
    code === 200 ||
    code === 386 ||
    code === 389 ||
    code === 392 ||
    code === 395
  ) {
    return 'storm';
  }
  if (
    code === 179 ||
    code === 182 ||
    code === 185 ||
    code === 227 ||
    code === 230 ||
    (code >= 320 && code <= 338) ||
    code === 350 ||
    (code >= 368 && code <= 377)
  ) {
    return 'snow';
  }
  if (
    code === 176 ||
    (code >= 263 && code <= 317) ||
    (code >= 353 && code <= 365)
  ) {
    return 'rain';
  }
  return isNight ? 'clear-night' : 'clear-day';
}

/**
 * Build rp5.ru search URL for the selected city.
 */
export function buildRp5Url(city: string): string {
  const clean = city.trim();
  if (!clean) return 'https://rp5.ru';
  return `https://rp5.ru/?q=${encodeURIComponent(clean)}`;
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs: number = REQUEST_TIMEOUT_MS,
  externalSignal?: AbortSignal
): Promise<T> {
  if (externalSignal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }

  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      headers: {
        Accept: 'application/json',
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return (await response.json()) as T;
  } finally {
    globalThis.clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

function formatCurrentTimeLabel(language: LanguageCode): string {
  return new Date().toLocaleTimeString(
    getIntlLocaleForLanguage(language),
    {
      hour: '2-digit',
      minute: '2-digit',
    }
  );
}

/**
 * Provider #1: MET.no (Norwegian Meteorological Institute Locationforecast 2.0)
 */
async function fetchFromMetNo(
  lat: number,
  lon: number,
  city: string,
  country: string,
  countryCode: string | undefined,
  language: LanguageCode,
  signal?: AbortSignal
): Promise<WeatherData> {
  const url = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat.toFixed(
    4
  )}&lon=${lon.toFixed(4)}`;

  interface MetNoResponse {
    properties?: {
      timeseries?: Array<{
        data?: {
          instant?: {
            details?: {
              air_temperature?: number;
              wind_speed?: number;
              relative_humidity?: number;
            };
          };
          next_1_hours?: {
            summary?: { symbol_code?: string };
            details?: { precipitation_amount?: number };
          };
          next_6_hours?: {
            summary?: { symbol_code?: string };
            details?: { precipitation_amount?: number };
          };
          next_12_hours?: {
            summary?: { symbol_code?: string };
          };
        };
      }>;
    };
  }

  const json = await fetchJsonWithTimeout<MetNoResponse>(
    url,
    REQUEST_TIMEOUT_MS,
    signal
  );
  const firstEntry = json.properties?.timeseries?.[0]?.data;
  const details = firstEntry?.instant?.details;
  if (!details || typeof details.air_temperature !== 'number') {
    throw new Error('MET.no invalid payload');
  }

  const tempC = details.air_temperature;
  const windSpeedMs = Number((details.wind_speed ?? 0).toFixed(1));
  const humidity = details.relative_humidity ?? 65;
  const feelsLikeC = computeFeelsLikeC(tempC, windSpeedMs, humidity);

  const symbolCode =
    firstEntry?.next_1_hours?.summary?.symbol_code ||
    firstEntry?.next_6_hours?.summary?.symbol_code ||
    firstEntry?.next_12_hours?.summary?.symbol_code ||
    '';

  const precip =
    firstEntry?.next_1_hours?.details?.precipitation_amount ??
    firstEntry?.next_6_hours?.details?.precipitation_amount ??
    0;

  return {
    city,
    country,
    countryCode,
    latitude: Number(lat.toFixed(4)),
    longitude: Number(lon.toFixed(4)),
    tempC,
    feelsLikeC,
    windSpeedMs,
    precipitationMm: Number(precip.toFixed(1)),
    category: mapMetNoSymbolToCategory(symbolCode, isLocalNightTime()),
    provider: 'MET.no',
    updatedAt: formatCurrentTimeLabel(language),
    timestamp: Date.now(),
  };
}

/**
 * Provider #2: Open-Meteo Forecast API
 */
async function fetchFromOpenMeteo(
  lat: number,
  lon: number,
  city: string,
  country: string,
  countryCode: string | undefined,
  language: LanguageCode,
  signal?: AbortSignal
): Promise<WeatherData> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(
    4
  )}&longitude=${lon.toFixed(
    4
  )}&current=temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,is_day&wind_speed_unit=ms`;

  interface OpenMeteoResponse {
    current?: {
      temperature_2m?: number;
      apparent_temperature?: number;
      precipitation?: number;
      weather_code?: number;
      wind_speed_10m?: number;
      is_day?: number;
    };
  }

  const json = await fetchJsonWithTimeout<OpenMeteoResponse>(
    url,
    REQUEST_TIMEOUT_MS,
    signal
  );
  if (!json.current || typeof json.current.temperature_2m !== 'number') {
    throw new Error('Open-Meteo invalid payload');
  }

  const isNight =
    typeof json.current.is_day === 'number'
      ? json.current.is_day === 0
      : isLocalNightTime();

  return {
    city,
    country,
    countryCode,
    latitude: Number(lat.toFixed(4)),
    longitude: Number(lon.toFixed(4)),
    tempC: json.current.temperature_2m,
    feelsLikeC:
      json.current.apparent_temperature ?? json.current.temperature_2m,
    windSpeedMs: Number((json.current.wind_speed_10m ?? 0).toFixed(1)),
    precipitationMm: Number((json.current.precipitation ?? 0).toFixed(1)),
    category: mapWmoCodeToCategory(json.current.weather_code ?? 0, isNight),
    provider: 'Open-Meteo',
    updatedAt: formatCurrentTimeLabel(language),
    timestamp: Date.now(),
  };
}

/**
 * Provider #3: wttr.in JSON API
 */
async function fetchFromWttrIn(
  lat: number,
  lon: number,
  city: string,
  country: string,
  countryCode: string | undefined,
  language: LanguageCode,
  signal?: AbortSignal
): Promise<WeatherData> {
  const url = `https://wttr.in/${lat.toFixed(4)},${lon.toFixed(4)}?format=j1`;

  interface WttrResponse {
    current_condition?: Array<{
      temp_C?: string;
      FeelsLikeC?: string;
      windspeedKmph?: string;
      precipMM?: string;
      weatherCode?: string;
    }>;
  }

  const json = await fetchJsonWithTimeout<WttrResponse>(
    url,
    REQUEST_TIMEOUT_MS,
    signal
  );
  const current = json.current_condition?.[0];
  if (!current || current.temp_C === undefined) {
    throw new Error('wttr.in invalid payload');
  }

  const tempC = Number(current.temp_C);
  const feelsLikeC = Number(current.FeelsLikeC ?? current.temp_C);
  const windKmh = Number(current.windspeedKmph ?? '0');
  const windSpeedMs = Number((windKmh / 3.6).toFixed(1));
  const precipitationMm = Number(
    Number(current.precipMM ?? '0').toFixed(1)
  );
  const weatherCode = Number(current.weatherCode ?? '113');

  return {
    city,
    country,
    countryCode,
    latitude: Number(lat.toFixed(4)),
    longitude: Number(lon.toFixed(4)),
    tempC: Number.isFinite(tempC) ? tempC : 18,
    feelsLikeC: Number.isFinite(feelsLikeC) ? feelsLikeC : tempC,
    windSpeedMs: Number.isFinite(windSpeedMs) ? windSpeedMs : 0,
    precipitationMm: Number.isFinite(precipitationMm) ? precipitationMm : 0,
    category: mapWttrCodeToCategory(weatherCode, isLocalNightTime()),
    provider: 'wttr.in',
    updatedAt: formatCurrentTimeLabel(language),
    timestamp: Date.now(),
  };
}

/**
 * Execute sequential multi-provider weather cascade with 5-second timeout per provider:
 * 1. MET.no -> 2. Open-Meteo -> 3. wttr.in
 */
export async function fetchWeatherWithFallback(params: {
  lat: number;
  lon: number;
  city: string;
  country: string;
  countryCode?: string;
  language: LanguageCode;
  signal?: AbortSignal;
  offlineMode?: boolean;
}): Promise<WeatherData> {
  const {
    lat,
    lon,
    city,
    country,
    countryCode,
    language,
    signal,
    offlineMode = false,
  } = params;

  if (offlineMode) {
    throw new Error('Strict offline mode is enabled');
  }

  const providers: ReadonlyArray<() => Promise<WeatherData>> = [
    () => fetchFromMetNo(lat, lon, city, country, countryCode, language, signal),
    () =>
      fetchFromOpenMeteo(lat, lon, city, country, countryCode, language, signal),
    () => fetchFromWttrIn(lat, lon, city, country, countryCode, language, signal),
  ];

  let lastError: unknown = null;
  for (const runProvider of providers) {
    if (signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    try {
      return await runProvider();
    } catch (err) {
      if (signal?.aborted) {
        throw err;
      }
      lastError = err;
      // Silently proceed to the next fallback provider in the cascade
    }
  }

  throw lastError || new Error('All weather providers failed');
}

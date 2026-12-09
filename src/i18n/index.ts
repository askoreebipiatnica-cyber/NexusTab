import ru from './ru.json';
import en from './en.json';
import zh from './zh.json';
import de from './de.json';
import es from './es.json';
import fr from './fr.json';
import ja from './ja.json';

export type LanguageCode = 'ru' | 'en' | 'zh' | 'de' | 'es' | 'fr' | 'ja';
export type TranslationDict = typeof en;

export interface SupportedLanguageMeta {
  code: LanguageCode;
  nativeLabel: string;
  shortCode: string;
  intlLocale: string;
}

export const SUPPORTED_LANGUAGES: ReadonlyArray<SupportedLanguageMeta> = [
  { code: 'ru', nativeLabel: 'Русский (RU)', shortCode: 'RU', intlLocale: 'ru-RU' },
  { code: 'en', nativeLabel: 'English (EN)', shortCode: 'EN', intlLocale: 'en-US' },
  { code: 'zh', nativeLabel: '简体中文 (ZH)', shortCode: 'ZH', intlLocale: 'zh-CN' },
  { code: 'de', nativeLabel: 'Deutsch (DE)', shortCode: 'DE', intlLocale: 'de-DE' },
  { code: 'es', nativeLabel: 'Español (ES)', shortCode: 'ES', intlLocale: 'es-ES' },
  { code: 'fr', nativeLabel: 'Français (FR)', shortCode: 'FR', intlLocale: 'fr-FR' },
  { code: 'ja', nativeLabel: '日本語 (JA)', shortCode: 'JA', intlLocale: 'ja-JP' },
];

const SUPPORTED_CODE_SET: ReadonlySet<LanguageCode> = new Set([
  'ru',
  'en',
  'zh',
  'de',
  'es',
  'fr',
  'ja',
]);

const INTL_LOCALE_BY_LANGUAGE: Record<LanguageCode, string> = {
  ru: 'ru-RU',
  en: 'en-US',
  zh: 'zh-CN',
  de: 'de-DE',
  es: 'es-ES',
  fr: 'fr-FR',
  ja: 'ja-JP',
};

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

/**
 * Recursively merge a dictionary onto the English baseline so missing or empty
 * keys fall back seamlessly to English instead of exposing raw key paths.
 */
export function mergeDictionaryWithFallback<T extends Record<string, unknown>>(
  override: unknown,
  fallback: T
): T {
  if (!isPlainObject(override)) {
    return fallback;
  }

  const out: Record<string, unknown> = {};
  for (const [key, fallbackValue] of Object.entries(fallback)) {
    const overrideValue = override[key];
    if (isPlainObject(fallbackValue)) {
      out[key] = mergeDictionaryWithFallback(overrideValue, fallbackValue);
    } else if (typeof overrideValue === 'string' && overrideValue.length > 0) {
      out[key] = overrideValue;
    } else {
      out[key] = fallbackValue;
    }
  }
  return out as T;
}

const rawDictionaries: Record<LanguageCode, unknown> = {
  ru,
  en,
  zh,
  de,
  es,
  fr,
  ja,
};

const resolvedDictionaries: Record<LanguageCode, TranslationDict> = {
  en,
  ru: mergeDictionaryWithFallback(rawDictionaries.ru, en),
  zh: mergeDictionaryWithFallback(rawDictionaries.zh, en),
  de: mergeDictionaryWithFallback(rawDictionaries.de, en),
  es: mergeDictionaryWithFallback(rawDictionaries.es, en),
  fr: mergeDictionaryWithFallback(rawDictionaries.fr, en),
  ja: mergeDictionaryWithFallback(rawDictionaries.ja, en),
};

export function normalizeLanguageCode(
  raw: unknown,
  fallback: LanguageCode = 'en'
): LanguageCode {
  if (typeof raw !== 'string') return fallback;
  const clean = raw.trim().toLowerCase();
  if (SUPPORTED_CODE_SET.has(clean as LanguageCode)) {
    return clean as LanguageCode;
  }
  const primary = clean.split(/[-_]/)[0];
  if (SUPPORTED_CODE_SET.has(primary as LanguageCode)) {
    return primary as LanguageCode;
  }
  return fallback;
}

/**
 * Auto-detect browser UI language on clean first launch:
 * checks `chrome.i18n.getUILanguage()` then `navigator.language` -> maps prefix
 * (`ru*`, `zh*`, `de*`, `es*`, `fr*`, `ja*`) or defaults cleanly to `'en'`.
 */
export function detectBrowserLanguage(explicitLocale?: string): LanguageCode {
  let rawLocale = explicitLocale;
  if (!rawLocale) {
    const g = globalThis as unknown as {
      chrome?: { i18n?: { getUILanguage?: () => string } };
      navigator?: { language?: string; languages?: ReadonlyArray<string> };
    };
    const chromeLocale =
      typeof g.chrome?.i18n?.getUILanguage === 'function'
        ? g.chrome.i18n.getUILanguage()
        : undefined;
    const navLocale =
      g.navigator?.language || g.navigator?.languages?.[0] || undefined;
    rawLocale = chromeLocale || navLocale;
  }

  return normalizeLanguageCode(rawLocale, 'en');
}

export function getIntlLocaleForLanguage(lang: LanguageCode): string {
  return INTL_LOCALE_BY_LANGUAGE[lang] ?? 'en-US';
}

export function getDictionary(lang: LanguageCode): TranslationDict {
  return resolvedDictionaries[lang] ?? resolvedDictionaries.en;
}

export function formatText(
  template: string,
  params: Record<string, string | number>
): string {
  return Object.entries(params).reduce(
    (acc, [key, val]) =>
      acc.replace(new RegExp(`\\{${key}\\}`, 'g'), String(val)),
    template
  );
}

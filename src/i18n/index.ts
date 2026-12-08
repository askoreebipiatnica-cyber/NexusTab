import ru from './ru.json';
import en from './en.json';

export type LanguageCode = 'ru' | 'en';
export type TranslationDict = typeof ru;

const dictionaries: Record<LanguageCode, TranslationDict> = {
  ru,
  en,
};

export function getDictionary(lang: LanguageCode): TranslationDict {
  return dictionaries[lang] ?? dictionaries.ru;
}

export function formatText(template: string, params: Record<string, string | number>): string {
  return Object.entries(params).reduce(
    (acc, [key, val]) => acc.replace(new RegExp(`\\{${key}\\}`, 'g'), String(val)),
    template
  );
}

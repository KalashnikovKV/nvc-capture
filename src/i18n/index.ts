import { ru, type TranslationTree } from '@/i18n/ru';

type LeafPaths<T, Prefix extends string = ''> = T extends string
  ? Prefix
  : {
      [K in keyof T & string]: LeafPaths<T[K], Prefix extends '' ? K : `${Prefix}.${K}`>;
    }[keyof T & string];

export type TranslationKey = LeafPaths<TranslationTree>;

const dictionaries: Record<string, TranslationTree> = { ru };

let locale = 'ru';

function getNestedValue(tree: TranslationTree, key: string): string | undefined {
  let current: unknown = tree;
  for (const segment of key.split('.')) {
    if (!current || typeof current !== 'object' || !(segment in current)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[segment];
  }
  return typeof current === 'string' ? current : undefined;
}

function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) {
    return template;
  }

  return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
    const value = params[name];
    return value == null ? '' : String(value);
  });
}

// Мёртвый код: локаль нигде не переключается, словарь всегда ru.
// export function setLocale(nextLocale: string): void {
//   locale = nextLocale;
// }

export function t(key: TranslationKey, params?: Record<string, string | number>): string {
  const dictionary = dictionaries[locale] ?? ru;
  const value = getNestedValue(dictionary, key);
  if (value == null) {
    return key;
  }
  return interpolate(value, params);
}

export function localizePreflightMessage(code: string, fallback: string): string {
  const key = `preflight.${code}` as TranslationKey;
  const localized = getNestedValue(ru, key);
  return localized ?? fallback;
}

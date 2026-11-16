import { en } from './en';
import type { TranslationKey, TranslationTree } from './types';

export type { PreflightCode, TranslationKey } from './types';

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

export function t(key: TranslationKey, params?: Record<string, string | number>): string {
  const value = getNestedValue(en, key);
  if (value == null) {
    return key;
  }
  return interpolate(value, params);
}

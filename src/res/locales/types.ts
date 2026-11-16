import type { en } from './en';

export type TranslationTree = typeof en;

type LeafPaths<T, Prefix extends string = ''> = T extends string
  ? Prefix
  : {
      [K in keyof T & string]: LeafPaths<T[K], Prefix extends '' ? K : `${Prefix}.${K}`>;
    }[keyof T & string];

export type TranslationKey = LeafPaths<TranslationTree>;

/** Why a take cannot make a map: each code has its advice under preflight.<code>. */
export type PreflightCode = keyof TranslationTree['preflight'];

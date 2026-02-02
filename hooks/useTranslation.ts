/**
 * @module useTranslation
 * Lightweight i18n hook that reads the current language from the settings
 * store and provides a lookup function `t(key)` for translating UI strings.
 *
 * Translations are loaded from the bundled JSON files in `/i18n/`.
 * Keys use dot-notation to traverse the nested JSON structure
 * (e.g. "settings.constellationLines").
 */

import { useCallback, useMemo } from 'react';
import { useSettingsStore } from '@/store/settings';

// Import translation dictionaries at build time via Metro bundler.
import jaStrings from '@/i18n/ja.json';
import enStrings from '@/i18n/en.json';

/** Nested string map type that matches the i18n JSON shape. */
type StringMap = { [key: string]: string | StringMap };

const dictionaries: Record<'ja' | 'en', StringMap> = {
  ja: jaStrings as StringMap,
  en: enStrings as StringMap,
};

/**
 * Resolves a dot-separated key against a nested dictionary.
 *
 * @param dict - The root dictionary object
 * @param key  - Dot-separated path, e.g. "settings.constellationLines"
 * @returns The translated string, or the key itself if not found.
 */
function resolve(dict: StringMap, key: string): string {
  const parts = key.split('.');
  let current: StringMap | string = dict;

  for (const part of parts) {
    if (typeof current !== 'object' || current === null) {
      return key; // Path does not exist -- return key as fallback.
    }
    current = (current as StringMap)[part];
    if (current === undefined) {
      return key;
    }
  }

  if (typeof current === 'string') {
    return current;
  }

  // Reached a sub-object rather than a leaf string -- return key.
  return key;
}

export interface TranslationResult {
  /**
   * Translate a key to a localised string.
   * Returns the key itself if no translation is found.
   */
  t: (key: string) => string;
  /** The currently active language. */
  language: 'ja' | 'en';
}

/**
 * Hook that provides a translation function `t` and the current language.
 *
 * @example
 * ```tsx
 * const { t } = useTranslation();
 * return <Text>{t('settings.constellationLines')}</Text>;
 * ```
 */
export function useTranslation(): TranslationResult {
  const language = useSettingsStore((s) => s.language);
  const dict = useMemo(() => dictionaries[language], [language]);

  const t = useCallback(
    (key: string): string => resolve(dict, key),
    [dict],
  );

  return { t, language };
}

// SPDX-License-Identifier: MPL-2.0
import { LANGS, normalizeLang, type Lang } from '../../../../engine/src/lang.ts';

/** Try the visitor's languages in order, keeping script and region before the base tag. */
export function browserLanguage(tags: readonly string[], available: readonly Lang[] = LANGS): Lang | null {
  for (const raw of tags) {
    const tag = raw.toLowerCase().replaceAll('_', '-').split(/-[a-z0-9]-/)[0]!;
    const base = tag.split('-')[0]!;
    // Several country-code shortcuts accepted by the app are language codes
    // in a browser (for example my is Burmese and br is Breton).
    if (!LANGS.includes(base as Lang) && !['fil', 'nb', 'nn', 'in'].includes(base)) continue;
    const parts = tag.split('-');
    while (parts.length) {
      const lang = normalizeLang(parts.join('-'));
      if (lang && available.includes(lang)) return lang;
      parts.pop();
    }
  }
  return null;
}

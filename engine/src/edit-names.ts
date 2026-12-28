// SPDX-License-Identifier: MPL-2.0
/** Names are local to one snapshot of one tool. Keep unavailable names in
 * the index so filtering permissions cannot turn a tie into permission. */
export interface EditName {
  id: string;
  label?: string;
  editAliases?: readonly string[];
  aliases?: readonly string[];
}

export type NameRule = 'id' | 'label' | 'synonym' | 'initials' | 'typo';
export type NameMatch<T> =
  | { kind: 'matched'; rule: NameRule; item: T }
  | { kind: 'ambiguous'; items: T[] }
  | { kind: 'unknown' };

const GROUPS: readonly (readonly string[])[] = [
  ['title', 'heading', 'headline', 'header'],
  ['subtitle', 'subhead', 'subheading', 'subheader', 'tagline', 'strapline'],
  ['photo', 'picture', 'image', 'pic', 'photograph'],
  ['button', 'cta'],
  ['background'],
  ['logo', 'logotype'],
  ['caption'], ['footer'], ['chart', 'graph'], ['video'], ['icon'], ['badge'], ['body', 'paragraph'], ['date'], ['quote'], ['name'],
];
export const partNames: ReadonlyMap<string, string> = new Map(GROUPS.flatMap(g => g.map(w => [w, g[0]!] as const)));

const synonyms = new Map([
  ...partNames,
  ['bg', 'background'], ['backdrop', 'background'], ['fg', 'foreground'],
  ['colour', 'color'], ['centre', 'center'], ['grey', 'gray'],
  ['qty', 'quantity'],
  ['desc', 'description'], ['img', 'photo'], ['btn', 'button'],
  ['src', 'source'], ['dest', 'destination'], ['link', 'url'],
]);

// Keep punctuation, signs, units and digits significant. No path parsing.
function words(s: string): string[] {
  return s.normalize('NFC').trim().replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2').toLowerCase().split(/(?<=[\p{L}\p{N}])[ _-]+(?=[\p{L}\p{N}])/u);
}

export const editNameKey = (s: string): string => words(s).join('').replace(/colour/g, 'color');
const expanded = (parts: string[]) => parts.map(w => synonyms.get(w) ?? w).join('');
const typoWord = /^[a-z]{6,64}$/;

// At most one missing, extra, swapped or mistyped letter. No combination
// with synonyms or initials, no changes to digits, short names or prefixes.
function oneSlip(a: string, b: string): boolean {
  if (a[0] !== b[0] || Math.abs(a.length - b.length) > 1 || !typoWord.test(b)) return false;
  let i = 1;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.slice(i + Number(a.length > b.length)) === b.slice(i + Number(b.length > a.length));
  return a.slice(i + 1) === b.slice(i + 1)
    || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}

type Index<T> = Map<string, Set<T>>;
function add<T>(map: Index<T>, key: string, item: T) {
  if (!key) return;
  const values = map.get(key) ?? new Set<T>();
  values.add(item);
  map.set(key, values);
}

function nameDecision<T>(values: Set<T>, rule: NameRule): NameMatch<T> {
  const items = [...values];
  if (!items.length) return { kind: 'unknown' };
  return items.length === 1 ? { kind: 'matched', rule, item: items[0]! } : { kind: 'ambiguous', items };
}

/** Build once per request. A stronger match, including a tie, ends the search. */
export function editNames<T extends EditName>(items: readonly T[], options: { initials?: boolean; synonyms?: boolean; typos?: boolean } = {}) {
  const ids: Index<T> = new Map(), names: Index<T> = new Map(), related: Index<T> = new Map(), short: Index<T> = new Map();
  for (const item of items) {
    add(ids, item.id, item);
    for (const name of [item.id, item.label, ...(item.editAliases ?? []), ...(item.aliases ?? [])]) {
      if (!name || name.length > 128) continue;
      const parts = words(name);
      add(names, editNameKey(name), item);
      if (options.synonyms !== false) add(related, expanded(parts), item);
      if (options.initials !== false && parts.length >= 3 && parts.length <= 6 && parts.every(w => /^[a-z]+$/.test(w))) {
        add(short, parts.map(w => w[0]).join(''), item);
      }
    }
  }
  return (raw: string): NameMatch<T> => {
    const exact = ids.get(raw);
    if (exact) return nameDecision(exact, 'id');
    if (raw.length > 128) return { kind: 'unknown' };
    const key = editNameKey(raw);
    const named = names.get(key);
    if (named) return nameDecision(named, 'label');
    if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} _()&-]*$/u.test(raw.trim())) return { kind: 'unknown' };
    const same = related.get(expanded(words(raw)));
    const acronym = short.get(key);
    if (same && acronym) return nameDecision(new Set([...same, ...acronym]), 'synonym');
    if (same) return nameDecision(same, 'synonym');
    if (acronym) return nameDecision(acronym, 'initials');
    if (options.typos === false || !typoWord.test(key)) return { kind: 'unknown' };
    const close = new Set<T>();
    for (const [name, hits] of names) {
      if (oneSlip(key, name)) for (const hit of hits) close.add(hit);
    }
    return nameDecision(close, 'typo');
  };
}

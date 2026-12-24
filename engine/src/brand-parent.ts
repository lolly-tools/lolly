// SPDX-License-Identifier: MPL-2.0
/**
 * A design system that follows a parent (docs/brand-architectures.md).
 *
 * A linked copy keeps the parent document it last took, its `base`. When the parent moves
 * on, comparing three documents says what to do with each value: the base, the copy and the
 * parent as they are now. A value the copy left alone follows the parent. A value the copy
 * changed itself stays, and is reported when the parent changed it too.
 *
 * `follow` narrows the link to some token groups, for brands that share a type scale and a
 * grid and keep their own colours. Everything outside those groups never moves.
 *
 * What identifies a design system never crosses the link: its name, its published versions
 * and its brand page address belong to one system each.
 *
 * Pure: no DOM, no clock, no network, no filesystem.
 */
import { stripVersionIndex } from './design-version.ts';
import { withDesignSystemIdentity } from './design-system.ts';
import { TOKEN_EXT } from './token-ext.ts';
import { mergeTokenDocuments, type TokenMergeConflict } from './token-merge.ts';

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The token groups two brands usually share when their colours and marks differ. */
export const SHARED_FOUNDATIONS: readonly string[] = [
  'font', 'type', 'typography', 'text', 'shape', 'radius', 'space', 'spacing', 'size', 'sizing', 'grid', 'layout', 'motion',
];

/** Vendor keys that belong to one design system and never travel along a link. */
const OWN_KEYS = ['designSystem', 'versions', 'brandPage', 'upstream'] as const;

/** What a copy takes from a parent, or compares with one: the document without its own identity. */
export function parentView(doc: unknown): Rec {
  const view = withDesignSystemIdentity(stripVersionIndex(isRec(doc) ? doc : {}), null) as Rec;
  delete view.$description;
  const ext = isRec(view.$extensions) ? view.$extensions : null;
  const ns = ext && isRec(ext[TOKEN_EXT]) ? ext[TOKEN_EXT] as Rec : null;
  if (ext && ns) {
    for (const key of OWN_KEYS) delete ns[key];
    if (!Object.keys(ns).length) delete ext[TOKEN_EXT];
    if (!Object.keys(ext).length) delete view.$extensions;
  }
  return view;
}

const setNames = (docs: readonly Rec[]): Set<string> => new Set(docs.flatMap((doc) => {
  const order = isRec(doc.$metadata) ? doc.$metadata.tokenSetOrder : null;
  return Array.isArray(order) ? order.filter((name): name is string => typeof name === 'string') : [];
}));

/** `incoming` where a followed group holds it, `base` everywhere else. */
function onlyFollowed(base: Rec, incoming: Rec, follow: ReadonlySet<string>): Rec {
  const sets = setNames([base, incoming]);
  const pick = (b: Rec, n: Rec, groups: boolean): Rec => {
    const out: Rec = {};
    for (const key of new Set([...Object.keys(b), ...Object.keys(n)])) {
      const inSet = !groups && sets.has(key) && (b[key] === undefined || isRec(b[key])) && (n[key] === undefined || isRec(n[key]));
      const value = inSet ? pick((b[key] ?? {}) as Rec, (n[key] ?? {}) as Rec, true)
        : follow.has(key) ? n[key] : b[key];
      if (value === undefined || (inSet && !Object.keys(value as Rec).length && b[key] === undefined)) continue;
      out[key] = value;
    }
    return out;
  };
  return pick(base, incoming, false);
}

/** How many tokens, and how many other values, differ between two documents. */
function countChanges(a: unknown, b: unknown): number {
  if (JSON.stringify(a) === JSON.stringify(b)) return 0;
  if (!isRec(a) || !isRec(b) || '$value' in a || '$value' in b) {
    // A whole group that came or went counts by its tokens.
    const group = isRec(a) && b === undefined ? a : isRec(b) && a === undefined ? b : null;
    if (!group || '$value' in group) return 1;
    return Math.max(1, Object.values(group).reduce<number>((sum, value) => sum + (isRec(value) ? countChanges(undefined, value) : 0), 0));
  }
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].reduce((sum, key) => sum + countChanges(a[key], b[key]), 0);
}

export interface ParentUpdate {
  /** `current`: nothing to take. `ready`: every change can be taken. `kept`: some meet the copy's own changes, which stay. */
  state: 'current' | 'ready' | 'kept';
  /** The copy with the parent's changes taken, and its own identity, versions and changes kept. */
  document: Rec;
  /** How many tokens taking the update changes in the copy. */
  changes: number;
  /** Values both sides changed. `document` holds the copy's own. */
  conflicts: TokenMergeConflict[];
  /** What to store as the base once this update is taken. */
  base: Rec;
}

/**
 * What the parent has for a copy that last took `base`. Reads the three documents and
 * changes none of them. Throws when one is too large to compare (mergeTokenDocuments).
 */
export function parentUpdate(input: { base: unknown; local: unknown; parent: unknown; follow?: readonly string[] | null }): ParentUpdate {
  const base = parentView(input.base);
  const local = parentView(input.local);
  const parent = parentView(input.parent);
  const incoming = input.follow ? onlyFollowed(base, parent, new Set(input.follow)) : parent;
  const merged = mergeTokenDocuments(base, local, incoming);
  const changes = countChanges(local, merged.document);
  // The copy's own identity, versions and description go back exactly as they were.
  const own = isRec(input.local) ? input.local : {};
  const document: Rec = { ...(own.$description !== undefined ? { $description: own.$description } : {}), ...merged.document };
  const ownNs = isRec(own.$extensions) && isRec(own.$extensions[TOKEN_EXT]) ? own.$extensions[TOKEN_EXT] as Rec : {};
  const kept = Object.fromEntries(OWN_KEYS.filter((key) => ownNs[key] !== undefined).map((key) => [key, structuredClone(ownNs[key])]));
  if (Object.keys(kept).length) {
    const ext = isRec(document.$extensions) ? document.$extensions : {};
    document.$extensions = { ...ext, [TOKEN_EXT]: { ...(isRec(ext[TOKEN_EXT]) ? ext[TOKEN_EXT] as Rec : {}), ...kept } };
  }
  return {
    state: merged.conflicts.length ? 'kept' : changes ? 'ready' : 'current',
    document, changes, conflicts: merged.conflicts, base: incoming,
  };
}

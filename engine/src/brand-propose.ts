// SPDX-License-Identifier: MPL-2.0
/** Token mapping proposals shared by shells. Reading never changes the source. */
import type { PenpotAppliedToken } from './brand-import.ts';
import { colorToHex, createTokenSet, typographyFamilies } from './tokens.ts';
import { colourRoleIdFromLabel, colourRoleIdRefusal, readColourRoles } from './colour-roles.ts';
import { withColourwayKindRestored, type AdoptedColourRole } from './colour-role-portable.ts';
import { modeAxis, readTokenAxes } from './token-axes.ts';
import { inspectTokenDocument } from './token-inspect.ts';
import { tokenReferenceUses } from './token-composite.ts';
import { brandSystemReadingOf } from './brand-system.ts';
import { MAX_SCALE_STEPS, SCALE_GROUP, SCALE_ID } from './token-scales.ts';

/** An unannotated Light/Dark group offered for confirmation, never a read-time edit. */
export function proposeTokenMode(doc: unknown): string | null {
  const { axes } = readTokenAxes(doc);
  if (modeAxis(axes)) return null;
  const matches = axes.filter(axis => axis.kind === null && axis.options.length === 2
    && ['light', 'dark'].every(name => axis.options.some(option => option.name.toLowerCase() === name)));
  return matches.length === 1 ? matches[0]!.group : null;
}

export interface BrandUsageFonts {
  /** The most-used family - the app's primary face candidate. */
  brand: string | null;
  /** The most-used family matching /mono/i, for font.mono. */
  mono: string | null;
  /** Families sourced from Google Fonts (`gfont-` ids), most-used first. */
  google: string[];
  /** Families with no fetchable source - named in the card, never fetched. */
  missing: string[];
}

/** The role word a token path ends in, or null. */
function roleWord(path: string): string | null {
  const segs = path.toLowerCase().split('.');
  let last = segs[segs.length - 1] ?? '';
  if ((last === 'default' || last === 'base') && segs.length > 1) last = segs[segs.length - 2]!;
  return last || null;
}

/**
 * Font families a token document declares, ranked by the applied census.
 * `google`/`missing` stay empty and complete respectively: a token document
 * lists families, it never says where they can be fetched from, and claiming a
 * source we haven't checked would be the one thing worse than saying nothing.
 */
export function proposeFontsFromTokens(
  doc: unknown,
  applied: readonly PenpotAppliedToken[],
): BrandUsageFonts {
  const ts = createTokenSet(doc);
  const byName = new Map(applied.map(r => [r.name, r]));
  const scored: { family: string; weight: number; order: number }[] = [];
  const seen = new Set<string>();
  let order = 0;
  for (const e of ts.query()) {
    if (e.type !== 'typography' && e.type !== 'fontFamily' && e.type !== 'fontFamilies') continue;
    const weight = byName.get(e.path)?.type ?? 0;
    for (const family of typographyFamilies(e.value)) {
      if (seen.has(family)) continue;
      seen.add(family);
      scored.push({ family, weight, order: order++ });
    }
  }
  scored.sort((a, b) => (b.weight - a.weight) || (a.order - b.order));
  const families = scored.map(s => s.family);
  return {
    brand: families[0] ?? null,
    mono: families.find(f => /mono/i.test(f)) ?? null,
    google: [],
    missing: families,
  };
}

// ── Colour roles from a file's own words ─────────────────────────────────────
// A file that says `main`, `accent`, `supporting` and `tertiary` has told us what its
// colours are called. This reads those words and suggests a role for each, and what
// Lolly reads it as. It is a suggestion and nothing more: the review step shows every
// row with both editable, nothing is written until the person applies, and no render
// path can reach this module. There is no model here and no reading for meaning: a word
// on this list suggests a slot, a word off it is the brand's own and reads by name only.

/** A slot a colour role can fill. */
export type ColourRoleReading = 'primary' | 'secondary' | 'surface' | 'text' | 'muted' | 'edge';

/** The words that suggest a slot, best first. */
const READING_WORDS: Readonly<Record<ColourRoleReading, readonly string[]>> = {
  primary: ['primary', 'brand', 'brand-primary', 'primary-color', 'main', 'lead', 'key'],
  secondary: ['secondary', 'brand-secondary', 'secondary-color', 'accent', 'partner'],
  surface: ['surface', 'background', 'bg', 'canvas', 'ground', 'paper'],
  text: ['text', 'foreground', 'fg', 'on-surface', 'on-background'],
  muted: ['muted', 'subtle', 'quiet', 'subdued'],
  edge: ['edge', 'border', 'hairline', 'divider', 'outline', 'rule'],
};
/** Words that name a brand's colour with no slot to suggest. They mark a group as holding roles. */
const BY_NAME_WORDS: readonly string[] = ['supporting', 'support', 'tertiary', 'quaternary', 'highlight', 'neutral', 'signal', 'contrast'];
const READINGS = Object.keys(READING_WORDS) as ColourRoleReading[];
const KNOWN_ROLE_WORDS: ReadonlySet<string> = new Set([...READINGS.flatMap(slot => READING_WORDS[slot]), ...BY_NAME_WORDS]);

/** Groups that describe uses or steps, and never the brand's words for its colours. */
const NOT_ROLE_GROUP = /^color\.(semantic|colourway|chrome|ramp|role|spectrum)\./;
/** A group with more words than this is a palette. Only the words on the list come from one. */
const MAX_WORDS_PER_GROUP = 16;
const MAX_PROPOSED_ROLES = 32;

export interface ColourRoleProposalRow {
  /** The role's permanent id. */
  id: string;
  /** The word, ready to edit. */
  label: string;
  description: string;
  /** The token the colours come from. */
  path: string;
  /** What Lolly would read it as, or null to read it by name only. */
  reads: ColourRoleReading | null;
  /** The role is a slot by its own id, so its reading cannot move. */
  fixed: boolean;
  /** One colour per look, for the swatch. */
  colours: Array<{ mode: string; hex: string }>;
}

export interface ColourRoleProposal {
  rows: ColourRoleProposalRow[];
  /** Words past the limit, which stay in the file as named colours. */
  left: number;
  /** The file defines a lead colour of its own, so no row has to be read as one. */
  hasLead: boolean;
}

const NOTHING_TO_PROPOSE: ColourRoleProposal = Object.freeze({ rows: [], left: 0, hasLead: true });

const wordLabel = (word: string): string => {
  const spaced = word.replace(/[-_]+/g, ' ').trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
};

/**
 * What a file's words suggest. Empty for a file that declares its roles (it says so
 * itself, so there is nothing to suggest) and for a file with no such words, which is
 * what leaves every other document's import exactly as it was.
 *
 * Which tokens count: every custom `color.semantic.*` token, because that is already
 * what paints as a colour of the brand, and in any other group the word-named tokens of
 * a group holding at least one word from the lists. A word with a digit stays a step.
 * A role word above numbered steps offers the step most referenced by the file.
 * A slot's own name in a group is that slot's source once the
 * file defines the slot, so it needs no role of its own.
 *
 * A word suggests a slot when the file leaves that slot open or the slot already draws
 * that colour in every look. The links a colourway file already holds answer first.
 */
export function proposeColourRoles(doc: unknown): ColourRoleProposal {
  let restored: unknown;
  let reading: ReturnType<typeof readColourRoles>;
  try {
    restored = withColourwayKindRestored(doc);
    reading = readColourRoles(restored);
  } catch { return NOTHING_TO_PROPOSE; }
  if (reading.state === 'declared' || reading.record === 'unreadable') return NOTHING_TO_PROPOSE;

  const axes = readTokenAxes(restored).axes;
  const suggestedMode = proposeTokenMode(restored);
  const mode = modeAxis(axes) ?? axes.find(axis => axis.group === suggestedMode);
  const looks = mode ? mode.options.map(o => o.id) : [''];
  const setFor = (look: string) => createTokenSet(restored, look ? { selection: { [mode!.group]: look } } : {});
  const sets = new Map(looks.map(look => [look, setFor(look)]));
  const first = sets.get(looks[0]!)!;
  const hexIn = (look: string, path: string): string => {
    const hex = colorToHex(sets.get(look)?.resolve(path));
    return typeof hex === 'string' && hex.startsWith('#') ? hex.toLowerCase() : '';
  };

  const colours = first.colors();
  const wordOf = (path: string): string | null => {
    const word = roleWord(path);
    return word && !/\d/.test(word) && !word.startsWith('on-') ? word : null;
  };
  const groupOf = (path: string): string => {
    const segs = path.split('.');
    const last = segs.at(-1)?.toLowerCase();
    return segs.slice(0, last === 'default' || last === 'base' ? -2 : -1).join('.');
  };
  // Which groups hold roles, and how many words each has.
  const known = new Set<string>();
  const counts = new Map<string, number>();
  for (const c of colours) {
    if (NOT_ROLE_GROUP.test(c.path)) continue;
    const word = wordOf(c.path);
    if (!word) continue;
    const group = groupOf(c.path);
    counts.set(group, (counts.get(group) ?? 0) + 1);
    if (KNOWN_ROLE_WORDS.has(word)) known.add(group);
  }
  const undeclared = new Map(reading.roles.filter(role => !role.declared).map(role => [role.id, role]));
  const slotDefined = (slot: string): boolean => first.has(`color.semantic.${slot}`);
  const seen = new Set<string>();
  const found: Array<{ word: string; path: string; description: string | null }> = [];
  for (const c of colours) {
    const semantic = /^color\.semantic\.([^.]+)$/.exec(c.path)?.[1];
    if (semantic) {
      if (undeclared.has(semantic) && !seen.has(semantic)) { seen.add(semantic); found.push({ word: semantic, path: c.path, description: c.description ?? null }); }
      continue;
    }
    if (NOT_ROLE_GROUP.test(c.path)) continue;
    const word = wordOf(c.path);
    if (!word || seen.has(word)) continue;
    const group = groupOf(c.path);
    if (!known.has(group)) continue;
    if ((counts.get(group) ?? 0) > MAX_WORDS_PER_GROUP && !KNOWN_ROLE_WORDS.has(word)) continue;
    if ((READINGS as string[]).includes(word) && slotDefined(word)) continue;
    seen.add(word);
    found.push({ word, path: c.path, description: c.description ?? null });
  }
  // Literal word tokens keep precedence over the file's referenced steps.
  const stepped = new Map<string, typeof colours>();
  for (const c of colours) {
    if (NOT_ROLE_GROUP.test(c.path)) continue;
    const match = /^(.*\.([^.]+))\.\d+$/.exec(c.path);
    const word = match?.[2]?.toLowerCase();
    if (!match || !word || !KNOWN_ROLE_WORDS.has(word) || seen.has(word)) continue;
    const group = match[1]!;
    const steps = stepped.get(group) ?? [];
    steps.push(c);
    stepped.set(group, steps);
  }
  if (stepped.size) {
    const uses = new Map<string, number>();
    for (const token of inspectTokenDocument(restored).tokens) {
      for (const source of token.candidates) {
        for (const path of new Set(tokenReferenceUses(source.value, source.type).map(ref => ref.path))) {
          uses.set(path, (uses.get(path) ?? 0) + 1);
        }
      }
    }
    for (const [group, steps] of stepped) {
      const word = group.split('.').at(-1)!.toLowerCase();
      const slot = READINGS.find(reading => READING_WORDS[reading].includes(word));
      if (seen.has(word) || (slot && slotDefined(slot))) continue;
      const best = steps.slice().sort((a, b) => (uses.get(b.path) ?? 0) - (uses.get(a.path) ?? 0))[0]!;
      if (!uses.get(best.path)) continue;
      seen.add(word);
      found.push({ word, path: best.path, description: best.description ?? null });
    }
  }
  // A colourway leaf with no link in any look is still a role the file holds.
  for (const role of undeclared.values()) {
    if (!seen.has(role.id)) { seen.add(role.id); found.push({ word: role.id, path: role.path, description: role.description ?? null }); }
  }
  if (!found.length) return { rows: [], left: 0, hasLead: slotDefined('primary') };

  const kept = found.slice(0, MAX_PROPOSED_ROLES);
  // Which slot each word suggests: a link the file already holds first, then the word's rank on the list.
  const reads = new Map<string, ColourRoleReading>();
  for (const slot of reading.slots) {
    if (slot.roleId && undeclared.has(slot.roleId) && !reads.has(slot.roleId) && slot.source === 'alias') reads.set(slot.roleId, slot.slot as ColourRoleReading);
  }
  const taken = new Set(reads.values());
  const sameEverywhere = (path: string, slot: string): boolean => looks.every(look => hexIn(look, path) !== '' && hexIn(look, path) === hexIn(look, `color.semantic.${slot}`));
  for (const slot of READINGS) {
    if (taken.has(slot)) continue;
    const ranked = kept
      .map(row => ({ row, rank: READING_WORDS[slot].indexOf(row.word) }))
      .filter(hit => hit.rank >= 0 && !reads.has(hit.row.word))
      .sort((a, b) => a.rank - b.rank)[0];
    if (!ranked) continue;
    if (!slotDefined(slot) || sameEverywhere(ranked.row.path, slot)) { reads.set(ranked.row.word, slot); taken.add(slot); }
  }
  const usedIds = new Set<string>();
  const rows = kept.map((row): ColourRoleProposalRow => {
    const label = wordLabel(row.word).slice(0, 80);
    let id = row.word;
    if (colourRoleIdRefusal(id) || usedIds.has(id)) id = colourRoleIdFromLabel(restored, label);
    for (let i = 0; usedIds.has(id); i += 1) id = colourRoleIdFromLabel(restored, `${label} ${String.fromCharCode(97 + i)}`);
    usedIds.add(id);
    const self = (READINGS as string[]).includes(id);
    return {
      id, label,
      description: (typeof row.description === 'string' ? row.description : '').slice(0, 600),
      path: row.path,
      reads: self ? id as ColourRoleReading : reads.get(row.word) ?? null,
      fixed: self,
      colours: looks.map(look => ({ mode: look, hex: hexIn(look, row.path) })),
    };
  });
  return { rows, left: found.length - kept.length, hasLead: slotDefined('primary') };
}

// ── Scales from numbered colours (plan 381) ──────────────────────────────────

/** Groups whose numbered colours are uses, colourways or a chart's series order, never a scale. */
const NOT_SCALE_GROUP = /^color\.(semantic|colourway|chrome|role|spectrum)(\.|$)/;
const MAX_PROPOSED_SCALES = 32;

/** A scale the mapping step can declare: a group of numbered colours, in number order. */
export interface ScaleProposal {
  /** The scale role's id, new to the record. */
  id: string;
  /** The group's last word, ready to edit. */
  label: string;
  /** The group the steps sit in. */
  group: string;
  /** The steps' token paths, lowest number first. */
  steps: string[];
  /** Each step's colour in the first look, for display. */
  colours: string[];
}

/**
 * A scale for each group of numbered colours (`color.ramp.tide.1` to `.5`, `color.accent.100`
 * to `.900`): two to 64 steps whose last segment is a number, outside the groups that hold
 * uses. A group a declared scale already lists is left out, and an id never repeats one the
 * record, the colour roles or the colour role proposal already use. Empty for a document
 * whose brand record does not validate.
 */
export function proposeScales(doc: unknown): ScaleProposal[] {
  let roles: ColourRoleProposal;
  let reading: ReturnType<typeof readColourRoles>;
  try {
    reading = readColourRoles(doc);
    roles = proposeColourRoles(doc);
  } catch { return []; }
  const brand = brandSystemReadingOf(doc);
  if (brand.state === 'unreadable') return [];
  const declaredRoles = brand.system?.roles ?? [];
  const declaredSteps = new Set(declaredRoles.filter(role => role.group === SCALE_GROUP)
    .flatMap(role => role.resources.flatMap(resource => resource.type === 'token' ? [resource.path] : [])));
  const taken = new Set<string>([
    ...declaredRoles.map(role => role.id), ...reading.roles.map(role => role.id), ...roles.rows.map(row => row.id),
  ]);
  const groups = new Map<string, Array<{ path: string; n: number; leaf: string; hex: string }>>();
  for (const colour of createTokenSet(doc).colors()) {
    const match = /^(.+)\.(\d{1,6})$/.exec(colour.path);
    const group = match?.[1];
    const leaf = match?.[2];
    if (!group || !leaf || NOT_SCALE_GROUP.test(colour.path) || !colour.value.startsWith('#')) continue;
    const steps = groups.get(group) ?? [];
    steps.push({ path: colour.path, n: Number(leaf), leaf, hex: colour.value.toLowerCase() });
    groups.set(group, steps);
  }
  const out: ScaleProposal[] = [];
  for (const [group, steps] of groups) {
    if (out.length >= MAX_PROPOSED_SCALES) break;
    if (steps.length < 2 || steps.length > MAX_SCALE_STEPS || steps.some(step => declaredSteps.has(step.path))) continue;
    steps.sort((a, b) => (a.n - b.n) || (a.leaf < b.leaf ? -1 : a.leaf > b.leaf ? 1 : 0));
    const word = group.split('.').at(-1) ?? '';
    const slug = word.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    const base = /^[a-z]/.test(slug) ? slug : `scale-${slug}`.replace(/-+$/, '');
    let id = taken.has(base) ? `${base}-scale` : base;
    for (let i = 2; taken.has(id); i += 1) id = `${base}-scale-${i}`;
    if (!SCALE_ID.test(id)) continue;
    taken.add(id);
    out.push({ id, label: wordLabel(word).slice(0, 80) || id, group, steps: steps.map(step => step.path), colours: steps.map(step => step.hex) });
  }
  return out;
}

/** One row after the person's edits. */
export interface ColourRoleChoice { id: string; label: string; description: string; reads: ColourRoleReading | null; keep: boolean }

/** The choices a person made, as what `adoptColourRoles` takes. A row they turned off stays a named colour. */
export function colourRoleSpecs(proposal: ColourRoleProposal, choices: readonly ColourRoleChoice[]): AdoptedColourRole[] {
  const out: AdoptedColourRole[] = [];
  for (const choice of choices) {
    if (!choice.keep) continue;
    const row = proposal.rows.find(r => r.id === choice.id);
    if (!row) continue;
    const label = choice.label.trim() || row.label;
    const description = choice.description.trim();
    out.push({
      id: row.id, label,
      ...(description ? { description } : {}),
      ...(row.path !== `color.semantic.${row.id}` ? { from: row.path } : {}),
      ...(choice.reads && choice.reads !== row.id ? { fills: choice.reads } : {}),
    });
  }
  return out;
}


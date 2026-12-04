// SPDX-License-Identifier: MPL-2.0
/**
 * Members of a brand (plan 391): programmes, products, ranges, projects,
 * distributions, events or campaigns declared under
 * `$extensions["com.suse.lolly"].members`.
 *
 * Pure: no DOM, no clock, no network, no filesystem.
 */
import type { BrandMemberStateV1, BrandMemberV1 } from '@lolly-tools/core/brand-system-v1';
import { TOKEN_EXT } from './token-ext.ts';
import { readTokenAxes } from './token-axes.ts';
import { communicationsOf } from './communications.ts';
import { aliasPath, createTokenSet } from './tokens.ts';
import { stripAssetModifiers } from './asset-modifiers.ts';
import { resolveTokenSelection } from './token-selection.ts';
import { readMember, savedMember } from './communication-state.ts';
export { readMember, savedMember };
export {
  BRAND_RELATIONS_MAX,
  BRAND_RELATION_MARKS_MAX,
  BRAND_RELATION_LINE_MAX,
  BRAND_RELATION_GROUNDS_MAX,
  BRAND_RELATION_COMMUNICATIONS_MAX,
  BRAND_RELATION_ROLES,
  BRAND_RELATION_PLACES,
  BRAND_RELATION_SURFACE_GROUNDS,
  RELATION_GROUND_TOLERANCE,
  normaliseRelationGround,
  readRelation,
  savedRelation,
  brandRelationsReading,
  brandRelationsOf,
  findBrandRelation,
  groundMatchesAllowed,
  relationMarkForGround,
  allRelationMarkIds,
  relationFieldValue,
  resolveRelationPlaceholders,
  checkRelationMarkGrounds,
  relationFromPartnerKit,
  applyDesignRelation,
} from './brand-relations.ts';
export type {
  BrandRelationProblem,
  BrandRelationsReading,
  RelationHouseFinding,
} from './brand-relations.ts';

export const BRAND_MEMBERS_MAX = 256;
export const BRAND_MEMBER_MARKS_MAX = 8;
export const BRAND_MEMBER_LINE_MAX = 200;
export const BRAND_MEMBER_FIELDS_MAX = 64;
export const BRAND_MEMBER_COMMUNICATIONS_MAX = 64;
export const BRAND_MEMBER_SELECTION_MAX = 32;
export const BRAND_MEMBER_STATES = ['current', 'planned', 'retired'] as const;

export interface BrandMemberProblem {
  pointer: string;
  message: string;
}

export type BrandMembersReading =
  | { state: 'absent' | 'readable'; members: BrandMemberV1[]; problems: [] }
  | { state: 'unreadable'; members: []; problems: BrandMemberProblem[] };

export interface BrandMemberIssue {
  code: 'member.unknown' | 'member.unchecked' | 'member.retired';
  severity: 'warning';
  message: string;
}

export interface MemberSelectionMismatch {
  group: string;
  expected: string;
  actual: string;
}

export interface MemberEffectiveSelection {
  selection: Record<string, string> | undefined;
  member: BrandMemberV1 | null;
  mismatchedGroups: MemberSelectionMismatch[];
}

export interface MemberHouseFinding {
  ruleId: string;
  kind: 'member-colourway' | 'member-mark' | 'member-retired' | 'member-communication';
  layerId: string;
  artboardId?: string;
  field?: string;
  value?: string;
  expected?: string;
  message: string;
  requirement: 'required' | 'advisory';
}

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const nonBlank = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= max && /\S/.test(value);
const seg = (key: string): string => key.replace(/~/g, '~0').replace(/\//g, '~1');
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/**
 * Validate a `members` array against every bound and cross-reference rule.
 * Invalid records are refused whole with field-level JSON pointers (plan 379).
 * Unknown keys on each member object are kept and ignored.
 */
export function brandMembersReading(value: unknown, opts: { doc?: unknown } = {}): BrandMembersReading {
  if (value === undefined) return { state: 'absent', members: [], problems: [] };
  const problems: BrandMemberProblem[] = [];
  const fail = (pointer: string, message: string): void => {
    problems.push({ pointer, message: `${pointer}: ${message}` });
  };
  if (!Array.isArray(value)) {
    return { state: 'unreadable', members: [], problems: [{ pointer: '/members', message: '/members: Expected a list of members.' }] };
  }
  if (value.length > BRAND_MEMBERS_MAX) {
    fail('/members', `Expected at most ${BRAND_MEMBERS_MAX} members.`);
  }
  const parsed: BrandMemberV1[] = [];
  const seenIds = new Set<string>();
  const indexById = new Map<string, number>();

  value.slice(0, BRAND_MEMBERS_MAX).forEach((raw: unknown, i: number) => {
    const path = `/members/${i}`;
    if (!record(raw)) {
      fail(path, 'Expected a member object.');
      return;
    }
    if (!nonBlank(raw.id, 160)) {
      fail(`${path}/id`, 'Expected a nonblank member id of at most 160 characters.');
    } else if (seenIds.has(raw.id)) {
      fail(`${path}/id`, `Duplicate member id "${raw.id}".`);
    } else {
      seenIds.add(raw.id);
      indexById.set(raw.id, i);
    }
    if (!nonBlank(raw.label, 500)) {
      fail(`${path}/label`, 'Expected a nonblank member label of at most 500 characters.');
    }
    if (raw.kind !== undefined && !nonBlank(raw.kind, 160)) {
      fail(`${path}/kind`, 'Expected a nonblank kind of at most 160 characters.');
    }
    const state: BrandMemberStateV1 = raw.state === undefined ? 'current' : raw.state as BrandMemberStateV1;
    if (raw.state !== undefined && !(BRAND_MEMBER_STATES as readonly unknown[]).includes(raw.state)) {
      fail(`${path}/state`, `Expected ${BRAND_MEMBER_STATES.join(', ')}.`);
    }
    if (raw.line !== undefined) {
      if (typeof raw.line !== 'string') fail(`${path}/line`, 'Expected a string.');
      else if (raw.line.length > BRAND_MEMBER_LINE_MAX) fail(`${path}/line`, `Expected at most ${BRAND_MEMBER_LINE_MAX} characters.`);
    }
    if (raw.selection !== undefined) {
      if (!record(raw.selection)) {
        fail(`${path}/selection`, 'Expected an object of theme group choices.');
      } else {
        const entries = Object.entries(raw.selection);
        if (entries.length > BRAND_MEMBER_SELECTION_MAX) fail(`${path}/selection`, `Expected at most ${BRAND_MEMBER_SELECTION_MAX} theme choices.`);
        for (const [group, choice] of entries) {
          if (!nonBlank(choice, 160)) fail(`${path}/selection/${seg(group)}`, 'Expected a nonblank theme choice id.');
        }
      }
    }
    if (raw.marks !== undefined) {
      if (!record(raw.marks)) {
        fail(`${path}/marks`, 'Expected an object of mark asset ids keyed by ground.');
      } else {
        const entries = Object.entries(raw.marks);
        if (entries.length > BRAND_MEMBER_MARKS_MAX) fail(`${path}/marks`, `Expected at most ${BRAND_MEMBER_MARKS_MAX} marks per member.`);
        for (const [ground, assetId] of entries) {
          if (!nonBlank(ground, 64)) fail(`${path}/marks`, 'Expected nonblank ground keys.');
          if (!nonBlank(assetId, 500)) fail(`${path}/marks/${seg(ground)}`, 'Expected a nonblank asset id.');
        }
      }
    }
    if (raw.fields !== undefined) {
      if (!record(raw.fields)) {
        fail(`${path}/fields`, 'Expected an object of field values.');
      } else {
        const entries = Object.entries(raw.fields);
        if (entries.length > BRAND_MEMBER_FIELDS_MAX) fail(`${path}/fields`, `Expected at most ${BRAND_MEMBER_FIELDS_MAX} fields per member.`);
        for (const [key, val] of entries) {
          const valid = typeof val === 'string' || typeof val === 'boolean' || (typeof val === 'number' && Number.isFinite(val));
          if (!valid) fail(`${path}/fields/${seg(key)}`, 'Expected a string, finite number or boolean.');
        }
      }
    }
    if (raw.communications !== undefined) {
      if (!Array.isArray(raw.communications)) {
        fail(`${path}/communications`, 'Expected a list of communication ids.');
      } else {
        if (raw.communications.length > BRAND_MEMBER_COMMUNICATIONS_MAX) {
          fail(`${path}/communications`, `Expected at most ${BRAND_MEMBER_COMMUNICATIONS_MAX} communication ids.`);
        }
        raw.communications.forEach((comm: unknown, j: number) => {
          if (!nonBlank(comm, 160)) fail(`${path}/communications/${j}`, 'Expected a nonblank communication id.');
        });
      }
    }
    if (raw.parent !== undefined && raw.parent !== null && !nonBlank(raw.parent, 160)) {
      fail(`${path}/parent`, 'Expected a nonblank parent member id or null.');
    }
    if (raw.replacedBy !== undefined && raw.replacedBy !== null && !nonBlank(raw.replacedBy, 160)) {
      fail(`${path}/replacedBy`, 'Expected a nonblank replacement member id or null.');
    }
    if (raw.owner !== undefined && raw.owner !== null) {
      if (!record(raw.owner) || !nonBlank(raw.owner.name, 500)) {
        fail(`${path}/owner/name`, 'Expected a nonblank owner name.');
      }
    }
    if (raw.since !== undefined && raw.since !== null && !isValidIsoDate(raw.since)) {
      fail(`${path}/since`, 'Expected an ISO date in YYYY-MM-DD form or null.');
    }
    if (raw.until !== undefined && raw.until !== null && !isValidIsoDate(raw.until)) {
      fail(`${path}/until`, 'Expected an ISO date in YYYY-MM-DD form or null.');
    }
    if (isValidIsoDate(raw.since) && isValidIsoDate(raw.until) && raw.since > raw.until) {
      fail(`${path}/until`, 'End date must not precede start date.');
    }
    parsed.push({ ...(structuredClone(raw) as BrandMemberV1), state });
  });

  // Cross-reference validation between members.
  const byId = new Map<string, BrandMemberV1>();
  for (const member of parsed) {
    if (typeof member.id === 'string' && !byId.has(member.id)) byId.set(member.id, member);
  }
  parsed.forEach((member, i) => {
    const path = `/members/${i}`;
    if (typeof member.parent === 'string' && member.parent) {
      if (member.parent === member.id) {
        fail(`${path}/parent`, `Member "${member.id}" cannot be its own parent.`);
      } else if (!byId.has(member.parent)) {
        fail(`${path}/parent`, `Unknown parent member "${member.parent}".`);
      } else {
        const visited = new Set<string>([member.id]);
        let cursor: string | null | undefined = member.parent;
        while (cursor) {
          if (visited.has(cursor)) {
            fail(`${path}/parent`, `Parent chain for "${member.id}" contains a cycle.`);
            break;
          }
          visited.add(cursor);
          const next = byId.get(cursor);
          cursor = typeof next?.parent === 'string' ? next.parent : null;
        }
      }
    }
    if (typeof member.replacedBy === 'string' && member.replacedBy) {
      if (member.replacedBy === member.id) {
        fail(`${path}/replacedBy`, `Member "${member.id}" cannot replace itself.`);
      } else if (!byId.has(member.replacedBy)) {
        fail(`${path}/replacedBy`, `Unknown replacement member "${member.replacedBy}".`);
      }
    }
  });

  // Cross-reference validation against the owning token document (axes and communications).
  if (opts.doc !== undefined && record(opts.doc)) {
    const axes = readTokenAxes(opts.doc).axes;
    const axisByGroup = new Map(axes.map(axis => [axis.group, axis]));
    const commReading = communicationsOf(opts.doc);
    const commIds = commReading.state === 'readable' ? new Set(commReading.communications.map(c => c.id)) : null;

    parsed.forEach((member, i) => {
      const path = `/members/${i}`;
      if (record(member.selection)) {
        for (const [group, choice] of Object.entries(member.selection)) {
          if (typeof choice !== 'string' || !choice) continue;
          const axis = axisByGroup.get(group);
          if (!axis) {
            fail(`${path}/selection/${seg(group)}`, `Unknown theme group "${group}".`);
          } else if (!axis.options.some(opt => opt.id === choice || opt.name === choice)) {
            fail(`${path}/selection/${seg(group)}`, `Unknown option "${choice}" in theme group "${group}".`);
          }
        }
      }
      if (commIds && Array.isArray(member.communications)) {
        member.communications.forEach((comm, j) => {
          if (typeof comm === 'string' && comm !== '*' && !commIds.has(comm)) {
            fail(`${path}/communications/${j}`, `Unknown communication kind "${comm}".`);
          }
        });
      }
    });
  }

  return problems.length ? { state: 'unreadable', members: [], problems } : { state: 'readable', members: parsed, problems: [] };
}

/** Read `$extensions["com.suse.lolly"].members` from a token document. */
export function brandMembersOf(doc: unknown): BrandMembersReading {
  const ext = record(doc) && record(doc.$extensions) ? doc.$extensions[TOKEN_EXT] : undefined;
  return brandMembersReading(record(ext) ? ext.members : undefined, { doc });
}

/** Look up a single readable member by id. */
export function findBrandMember(doc: unknown, id: string | null | undefined): BrandMemberV1 | null {
  const clean = readMember(id);
  if (!clean) return null;
  const reading = brandMembersOf(doc);
  if (reading.state !== 'readable') return null;
  return reading.members.find(m => m.id === clean) ?? null;
}

/**
 * Effective state of a member, optionally compared with a caller-supplied ISO date.
 * The engine never reads the wall clock.
 */
export function memberEffectiveState(member: BrandMemberV1, asOf?: string): BrandMemberStateV1 {
  if (member.state === 'retired') return 'retired';
  if (asOf && isValidIsoDate(asOf)) {
    if (member.until && asOf > member.until) return 'retired';
    if (member.since && asOf < member.since) return 'planned';
  }
  return member.state;
}

/**
 * Heading word for a member list (plan 391 D1): the kind's plural when every
 * member shares one kind, else "Members".
 */
export function memberHeadingLabel(members: readonly BrandMemberV1[]): string {
  if (!members.length) return 'Members';
  const kinds = new Set(members.map(m => (typeof m.kind === 'string' ? m.kind.trim().toLowerCase() : '')).filter(Boolean));
  if (kinds.size !== 1 || members.some(m => !m.kind?.trim())) return 'Members';
  const raw = [...kinds][0]!;
  const titled = raw.charAt(0).toUpperCase() + raw.slice(1);
  if (titled.endsWith('s')) return titled;
  if (/[bcdfghjklmnpqrstvwxyz]y$/i.test(titled)) return `${titled.slice(0, -1)}ies`;
  return `${titled}s`;
}

/** Advisory issues for a stated member id against a token document. */
export function memberIssues(doc: unknown, id: string, opts: { asOf?: string } = {}): BrandMemberIssue[] {
  const reading = brandMembersOf(doc);
  if (reading.state === 'unreadable') {
    return [{
      code: 'member.unchecked',
      severity: 'warning',
      message: `Member ${JSON.stringify(id)} could not be checked because the design system's members record is unreadable.`,
    }];
  }
  const member = reading.members.find(m => m.id === id);
  if (!member) {
    return [{
      code: 'member.unknown',
      severity: 'warning',
      message: `Member ${JSON.stringify(id)} is not declared by this design system.`,
    }];
  }
  if (memberEffectiveState(member, opts.asOf) === 'retired') {
    const replacement = member.replacedBy ? ` Use "${member.replacedBy}" instead.` : '';
    return [{
      code: 'member.retired',
      severity: 'warning',
      message: `Member "${member.label}" (${member.id}) is retired.${replacement}`,
    }];
  }
  return [];
}

/**
 * Combine a member's declared theme selection with a piece's own explicit choices
 * (plan 391 D2): the member's choices apply for any group the piece did not set;
 * the piece's own explicit choice wins where both specify a group, and the mismatch
 * is recorded for checks.
 */
export function memberEffectiveSelection(
  doc: unknown,
  memberId: string | null | undefined,
  explicitSelection?: Record<string, string>,
): MemberEffectiveSelection {
  const member = findBrandMember(doc, memberId);
  const explicit = explicitSelection ? { ...explicitSelection } : {};
  const memberSel = member?.selection ? { ...member.selection } : {};
  const mismatchedGroups: MemberSelectionMismatch[] = [];
  for (const [group, expected] of Object.entries(memberSel)) {
    if (Object.hasOwn(explicit, group) && explicit[group] !== expected) {
      mismatchedGroups.push({ group, expected, actual: explicit[group]! });
    }
  }
  const merged = { ...memberSel, ...explicit };
  return {
    selection: Object.keys(merged).length ? merged : undefined,
    member,
    mismatchedGroups,
  };
}

/**
 * Resolve a member's mark asset id for a surface ground (`light`, `dark`, `photo`).
 * Returns null when the member declares no mark for that ground.
 */
export function memberMarkForGround(
  member: BrandMemberV1 | null | undefined,
  surface: 'light' | 'dark' | 'photo',
): string | null {
  if (!member?.marks) return null;
  const direct = member.marks[surface];
  if (typeof direct === 'string' && direct.trim()) return direct.trim();
  if (surface === 'photo') {
    const onDark = member.marks.dark;
    if (typeof onDark === 'string' && onDark.trim()) return onDark.trim();
  }
  return null;
}

/**
 * Look up a `{member.<key>}` placeholder value from a member record.
 * Supports `label`, `line`, `id`, `kind`, `state`, and any key in `member.fields`.
 */
export function memberFieldValue(member: BrandMemberV1, key: string): string | number | boolean | undefined {
  if (key === 'label') return member.label;
  if (key === 'line') return member.line;
  if (key === 'id') return member.id;
  if (key === 'kind') return member.kind;
  if (key === 'state') return member.state;
  if (member.fields && Object.hasOwn(member.fields, key)) return member.fields[key];
  return undefined;
}

const MEMBER_PLACEHOLDER_RE = /\{member\.([a-zA-Z0-9_-]{1,64})\}/g;

/** Replace `{member.label}`, `{member.line}`, and `{member.<field>}` placeholders in text. */
export function resolveMemberPlaceholders(text: string, member: BrandMemberV1): string {
  if (!text.includes('{member.')) return text;
  return text.replace(MEMBER_PLACEHOLDER_RE, (full, key: string) => {
    const val = memberFieldValue(member, key);
    return val !== undefined ? String(val) : full;
  });
}

/** True when a text string contains any `{member.<key>}` placeholder. */
export function hasMemberPlaceholders(text: unknown): boolean {
  return typeof text === 'string' && /\{member\.[a-zA-Z0-9_-]{1,64}\}/.test(text);
}

/** Collect every mark asset id declared by any member in the design system. */
export function allMemberMarkIds(doc: unknown): Set<string> {
  const reading = brandMembersOf(doc);
  const ids = new Set<string>();
  if (reading.state !== 'readable') return ids;
  for (const member of reading.members) {
    if (!member.marks) continue;
    for (const assetId of Object.values(member.marks)) {
      if (typeof assetId === 'string' && assetId.trim()) ids.add(stripAssetModifiers(assetId.trim()));
    }
  }
  return ids;
}

/**
 * Check a piece's member against the three plan 391 M4 rules:
 * 1. Wrong colourway or another member's mark.
 * 2. Retired member.
 * 3. Communication kind not listed for this member.
 *
 * All findings are advisory unless elevated by a required rule or `--strict`.
 */
export function checkMemberRules(
  boxes: unknown,
  doc: unknown,
  opts: {
    member?: string | null;
    communication?: string | null;
    theme?: string;
    selection?: Record<string, string>;
    asOf?: string;
  } = {},
): MemberHouseFinding[] {
  const memberId = readMember(opts.member);
  if (!memberId) return [];
  const reading = brandMembersOf(doc);
  if (reading.state !== 'readable') return [];
  const member = reading.members.find(m => m.id === memberId);
  if (!member) return [];

  const findings: MemberHouseFinding[] = [];

  // 1. Retired member.
  if (memberEffectiveState(member, opts.asOf) === 'retired') {
    const replacement = member.replacedBy ? ` Use "${member.replacedBy}" instead.` : '';
    findings.push({
      ruleId: 'member.retired',
      kind: 'member-retired',
      layerId: '',
      field: 'member',
      value: member.id,
      ...(member.replacedBy ? { expected: member.replacedBy } : {}),
      message: `Member "${member.label}" (${member.id}) is retired.${replacement}`,
      requirement: 'advisory',
    });
  }

  // 2. Disallowed communication kind.
  const comm = typeof opts.communication === 'string' && opts.communication.trim() ? opts.communication.trim() : null;
  if (comm && Array.isArray(member.communications) && !member.communications.includes('*') && !member.communications.includes(comm)) {
    findings.push({
      ruleId: 'member.communication',
      kind: 'member-communication',
      layerId: '',
      field: 'communication',
      value: comm,
      expected: member.communications.join(', '),
      message: `Member "${member.label}" (${member.id}) is not listed for communication kind "${comm}". Allowed: ${member.communications.join(', ')}.`,
      requirement: 'advisory',
    });
  }

  // 3a. Wrong colourway / theme selection.
  if (member.selection && Object.keys(member.selection).length > 0) {
    const resolved = resolveTokenSelection(doc, {
      ...(opts.theme ? { theme: opts.theme } : {}),
      ...(opts.selection ? { selection: opts.selection } : {}),
    });
    const active = { ...resolved.choices, ...(opts.selection ?? {}) };
    for (const [group, expected] of Object.entries(member.selection)) {
      const actual = active[group];
      if (actual && actual !== expected) {
        findings.push({
          ruleId: 'member.colourway',
          kind: 'member-colourway',
          layerId: '',
          field: group,
          value: actual,
          expected,
          message: `Member "${member.label}" (${member.id}) expects ${group} "${expected}", but this piece resolves to "${actual}".`,
          requirement: 'advisory',
        });
      }
    }
  }

  // 3b. Another member's mark drawn on a layer.
  const ownMarks = new Set(
    Object.values(member.marks ?? {})
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      .map(v => stripAssetModifiers(v.trim())),
  );
  const otherMarkOwner = new Map<string, BrandMemberV1>();
  for (const other of reading.members) {
    if (other.id === member.id || !other.marks) continue;
    for (const assetId of Object.values(other.marks)) {
      if (typeof assetId !== 'string' || !assetId.trim()) continue;
      const base = stripAssetModifiers(assetId.trim());
      if (!ownMarks.has(base) && !otherMarkOwner.has(base)) otherMarkOwner.set(base, other);
    }
  }

  if (otherMarkOwner.size > 0 && Array.isArray(boxes)) {
    const tokens = createTokenSet(doc, {
      ...(opts.theme ? { theme: opts.theme } : {}),
      ...(opts.selection ? { selection: opts.selection } : {}),
    });
    for (const rawRow of boxes.slice(0, 5000)) {
      if (!record(rawRow)) continue;
      if (rawRow.hidden === true || rawRow.hidden === 'true') continue;
      const rawImage = typeof rawRow.image === 'string'
        ? rawRow.image
        : record(rawRow.image) && typeof rawRow.image.id === 'string'
          ? rawRow.image.id
          : '';
      if (!rawImage) continue;
      const alias = aliasPath(rawImage);
      const resolved = alias ? tokens.resolve(alias) : rawImage;
      if (typeof resolved !== 'string') continue;
      const base = stripAssetModifiers(resolved);
      const owner = otherMarkOwner.get(base);
      if (!owner) continue;
      const layerId = typeof rawRow.id === 'string' ? rawRow.id : '';
      const artboardId = typeof rawRow.frame === 'string' && rawRow.frame ? rawRow.frame : undefined;
      const expectedMarks = [...ownMarks].join(', ');
      findings.push({
        ruleId: 'member.mark',
        kind: 'member-mark',
        layerId,
        ...(artboardId ? { artboardId } : {}),
        field: 'image',
        value: base,
        ...(expectedMarks ? { expected: expectedMarks } : {}),
        message: `Layer draws "${owner.label}" (${owner.id}) mark "${base}" on a piece for "${member.label}" (${member.id}).`,
        requirement: 'advisory',
      });
    }
  }

  return findings;
}

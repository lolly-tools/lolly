// SPDX-License-Identifier: MPL-2.0
/** Reviewable token mappings. Proposals and edits leave the source object untouched. */
import {
  colourRoleSpecs, proposeColourRoles, proposeFontsFromTokens, proposeScales, proposeTokenMode,
  type ColourRoleProposalRow, type ColourRoleReading, type ScaleProposal,
} from './brand-propose.ts';
import { adoptColourRoles } from './colour-role-portable.ts';
import { colourRoleIdRefusal } from './colour-roles.ts';
import { isSafeKey, setNodeAt } from './colourway.ts';
import { modeAxis, readTokenAxes } from './token-axes.ts';
import { TOKEN_EXT } from './token-ext.ts';
import { inspectTokenDocument } from './token-inspect.ts';
import { declareScales, MAX_SCALE_STEPS, SCALE_ID } from './token-scales.ts';
import { createTokenSet, colorToHex, tokenSetNames, typographyFamilies } from './tokens.ts';

type Rec = Record<string, unknown>;
const record = (value: unknown): value is Rec => !!value && typeof value === 'object' && !Array.isArray(value);
const FONT_ROLES = ['brand', 'display'] as const;
const READINGS: readonly string[] = ['primary', 'secondary', 'surface', 'text', 'muted', 'edge'];
const safePath = (value: unknown): value is string => typeof value === 'string' && value.length > 0
  && value.length <= 1024 && value.split('.').every(part => part.length > 0 && !part.startsWith('$') && isSafeKey(part));

export interface TokenMappingProposal {
  colourRoles: Array<ColourRoleProposalRow & { keep: boolean }>;
  /** The theme group to read as mode, or null to keep its meaning. */
  mode: string | null;
  /** Token paths for aliases. Null leaves that font slot alone. */
  fonts: { brand: string | null; display: string | null };
  /**
   * Scales to declare (plan 381), each a group of numbered colours. `proposeTokenMapping`
   * offers them with `keep: false`, so nothing changes until a person keeps one. Optional:
   * a mapping without the field declares none, and a proposal with none leaves it out.
   */
  scales?: Array<ScaleProposal & { keep: boolean }>;
}

export type TokenMappingResult = { ok: true; doc: Rec; changed: boolean } | { ok: false; reasons: string[] };

/**
 * Offer the same ranked family for both font slots; existing slots stay as authored. Scales
 * are offered with `keep: false`: a scale a person keeps is declared.
 */
export function proposeTokenMapping(doc: unknown): TokenMappingProposal {
  const colours = proposeColourRoles(doc);
  const family = proposeFontsFromTokens(doc, []).brand;
  const tokens = createTokenSet(doc).query();
  const source = tokens.find(token => token.type === 'fontFamily' && typographyFamilies(token.value).includes(family ?? ''));
  const paths = new Set(inspectTokenDocument(doc).tokens.map(token => token.path));
  const font = (role: string): string | null => paths.has(`font.${role}`) ? null : source?.path ?? null;
  const scales = proposeScales(doc);
  return {
    colourRoles: colours.rows.map(row => ({ ...row, keep: true })),
    mode: proposeTokenMode(doc),
    fonts: { brand: font('brand'), display: font('display') },
    ...(scales.length ? { scales: scales.map(scale => ({ ...scale, keep: false })) } : {}),
  };
}

/** Read edited rows as data; display-only swatches and fixed flags are not trusted. */
export function readTokenMapping(raw: unknown): TokenMappingProposal {
  const bad = (where: string): never => { throw new Error(`Invalid token mapping at ${where}.`); };
  if (!record(raw)) return bad('/');
  if (!Array.isArray(raw.colourRoles) || raw.colourRoles.length > 32) return bad('/colourRoles');
  if (raw.mode !== null && (typeof raw.mode !== 'string' || raw.mode.length > 1024 || !isSafeKey(raw.mode))) return bad('/mode');
  if (!record(raw.fonts)) return bad('/fonts');
  const fonts: TokenMappingProposal['fonts'] = { brand: null, display: null };
  for (const role of FONT_ROLES) {
    const path = raw.fonts[role];
    if (path !== null && !safePath(path)) return bad(`/fonts/${role}`);
    fonts[role] = path;
  }
  const seen = new Set<string>();
  const colourRoles = raw.colourRoles.map((value: unknown, index: number): TokenMappingProposal['colourRoles'][number] => {
    const where = `/colourRoles/${index}`;
    if (!record(value)) return bad(where);
    if (typeof value.id !== 'string' || colourRoleIdRefusal(value.id) || seen.has(value.id)) return bad(`${where}/id`);
    seen.add(value.id);
    if (typeof value.label !== 'string' || !value.label.trim() || value.label.length > 80) return bad(`${where}/label`);
    if (typeof value.description !== 'string' || value.description.length > 600) return bad(`${where}/description`);
    if (!safePath(value.path)) return bad(`${where}/path`);
    if (typeof value.keep !== 'boolean') return bad(`${where}/keep`);
    if (value.reads !== null && (typeof value.reads !== 'string' || !READINGS.includes(value.reads))) return bad(`${where}/reads`);
    const fixed = READINGS.includes(value.id);
    if (fixed && value.reads !== value.id) return bad(`${where}/reads`);
    return {
      id: value.id, label: value.label, description: value.description, path: value.path,
      reads: value.reads as ColourRoleReading | null, keep: value.keep, fixed, colours: [],
    };
  });
  if (raw.scales === undefined) return { colourRoles, mode: raw.mode, fonts };
  if (!Array.isArray(raw.scales) || raw.scales.length > 32) return bad('/scales');
  const scaleIds = new Set<string>();
  const scales = raw.scales.map((value: unknown, index: number): NonNullable<TokenMappingProposal['scales']>[number] => {
    const where = `/scales/${index}`;
    if (!record(value)) return bad(where);
    if (typeof value.id !== 'string' || !SCALE_ID.test(value.id) || scaleIds.has(value.id) || seen.has(value.id)) return bad(`${where}/id`);
    scaleIds.add(value.id);
    if (typeof value.label !== 'string' || !value.label.trim() || value.label.length > 80) return bad(`${where}/label`);
    if (!safePath(value.group)) return bad(`${where}/group`);
    const steps = value.steps;
    if (!Array.isArray(steps) || steps.length < 2 || steps.length > MAX_SCALE_STEPS || !steps.every(safePath) || new Set(steps).size !== steps.length) return bad(`${where}/steps`);
    if (typeof value.keep !== 'boolean') return bad(`${where}/keep`);
    return { id: value.id, label: value.label, group: value.group, steps: [...steps] as string[], colours: [], keep: value.keep };
  });
  return { colourRoles, mode: raw.mode, fonts, scales };
}

function withMode(doc: Rec, group: string): Rec {
  const next = structuredClone(doc);
  const extensions = record(next.$extensions) ? next.$extensions : {};
  const ext = record(extensions[TOKEN_EXT]) ? extensions[TOKEN_EXT] : {};
  const axes = record(ext.themeAxes) ? ext.themeAxes : {};
  const axis = record(axes[group]) ? axes[group] : {};
  next.$extensions = { ...extensions, [TOKEN_EXT]: { ...ext, themeAxes: { ...axes, [group]: { ...axis, kind: 'mode' } } } };
  return next;
}

function withFonts(doc: Rec, fonts: TokenMappingProposal['fonts']): Rec {
  const next = structuredClone(doc);
  const body: Rec = {};
  for (const role of FONT_ROLES) {
    if (fonts[role]) setNodeAt(body, `font.${role}`, { $type: 'fontFamily', $value: `{${fonts[role]}}` });
  }
  const sets = tokenSetNames(next);
  if (!sets) {
    next.font = { ...(record(next.font) ? next.font : {}), ...(body.font as Rec) };
    return next;
  }
  let name = 'Lolly font roles';
  for (let i = 2; Object.hasOwn(next, name); i += 1) name = `Lolly font roles ${i}`;
  next[name] = body;
  const meta = record(next.$metadata) ? next.$metadata : {};
  next.$metadata = { ...meta, tokenSetOrder: [...sets, name],
    ...(Array.isArray(meta.activeSets) ? { activeSets: [...meta.activeSets, name] } : {}) };
  if (Array.isArray(next.$themes)) next.$themes = next.$themes.map(theme => record(theme)
    ? { ...theme, selectedTokenSets: { ...(record(theme.selectedTokenSets) ? theme.selectedTokenSets : {}), [name]: 'enabled' } }
    : theme);
  return next;
}

/** Apply only confirmed choices, through the existing colour-role adoption contract. */
export function applyTokenMapping(doc: unknown, raw: unknown): TokenMappingResult {
  if (!record(doc)) return { ok: false, reasons: ['This is not a token document.'] };
  let mapping: TokenMappingProposal;
  try { mapping = readTokenMapping(raw); }
  catch (error) { return { ok: false, reasons: [error instanceof Error ? error.message : String(error)] }; }
  let next = doc;
  if (mapping.mode !== null) {
    const axes = readTokenAxes(doc).axes;
    const axis = axes.find(row => row.group === mapping.mode);
    const existing = modeAxis(axes);
    if (!axis || (axis.kind !== null && axis.kind !== 'mode') || (existing && existing.group !== axis.group)) {
      return { ok: false, reasons: ['The mapped mode group is missing or already has another meaning.'] };
    }
    next = withMode(next, mapping.mode);
  }
  const mode = modeAxis(readTokenAxes(next).axes);
  const sets = mode ? mode.options.map(option => createTokenSet(next, { selection: { [mode.group]: option.id } })) : [createTokenSet(next)];
  const reasons: string[] = [];
  for (const row of mapping.colourRoles.filter(row => row.keep)) {
    if (!sets.every(set => set.get(row.path)?.type === 'color' && typeof colorToHex(set.resolve(row.path)) === 'string')) {
      reasons.push(`The mapped colour ${row.path} does not resolve in every look.`);
    }
  }
  const paths = new Set(inspectTokenDocument(next).tokens.map(token => token.path));
  for (const role of FONT_ROLES) {
    const path = mapping.fonts[role];
    if (path === null) continue;
    if (paths.has(`font.${role}`)) reasons.push(`The font.${role} slot already has a token.`);
    if (!sets.every(set => set.get(path)?.type === 'fontFamily' && typographyFamilies(set.resolve(path)).length > 0)) {
      reasons.push(`The mapped font ${path} does not resolve in every look.`);
    }
  }
  if (reasons.length) return { ok: false, reasons };
  const roles = colourRoleSpecs({ rows: mapping.colourRoles, left: 0, hasLead: true }, mapping.colourRoles);
  const adopted = adoptColourRoles(next, roles);
  if (!adopted.ok) return { ok: false, reasons: adopted.reasons };
  const fonts = FONT_ROLES.some(role => mapping.fonts[role] !== null);
  const scales = (mapping.scales ?? []).filter(scale => scale.keep);
  const declared = declareScales(adopted.doc, scales.map(scale => ({ id: scale.id, label: scale.label, steps: scale.steps })));
  if (!declared.ok) return { ok: false, reasons: declared.reasons };
  return {
    ok: true, doc: fonts ? withFonts(declared.doc, mapping.fonts) : declared.doc,
    changed: adopted.changed || fonts || mapping.mode !== null || declared.changed,
  };
}

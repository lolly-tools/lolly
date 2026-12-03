// SPDX-License-Identifier: MPL-2.0
/**
 * A design system's rules for its own marks (plan 381). A partner kit already holds clear
 * space, a minimum size and the treatments a partner allows, and `checkGuestMarks`
 * measures them. A design system states the same three rules for its own logos, per logo
 * identity, in its vendor extension:
 *
 *   "$extensions": { "com.suse.lolly": { "marks": { "default": {
 *     "clearSpace": { "value": 0.5, "unit": "mark-height" }, "minSize": { "px": 60, "mm": 10 },
 *     "treatments": ["colour", "mono"],
 *     "forms": { "horizontal": {}, "symbol": { "minSize": { "px": 24 } } },
 *     "source": { "reference": "Brand guide", "locator": "page 4", "wording": "the height of the o" } } } } }
 *
 * The rules take the kit's shape (`PartnerKitRulesV1`) and its bounds. `forms` lists the
 * forms that exist, each with the rules it changes; `treatments` and `forms` are closed
 * lists, as in a kit. `source` says where the rules come from, as inert text.
 *
 * Read field by field: a bad field is dropped and reported with its JSON pointer, and the
 * rest stands. `checkOwnMarks` (own-marks.ts) measures the design system's own logos with
 * the kit's measuring, and a finding blocks nothing. Pure, and safe on any input.
 */
import {
  PARTNER_KIT_MAX_CLEAR_SPACE, PARTNER_KIT_MAX_MIN_MM, PARTNER_KIT_MAX_MIN_PX, PARTNER_KIT_TREATMENTS,
  type PartnerKitRulesV1, type PartnerKitTreatmentV1,
} from '@lolly-tools/core/partner-kit-v1';
import type { TokenResolveOptions } from './bridge/host-v1.ts';
import { stripAssetModifiers } from './asset-modifiers.ts';
import { TOKEN_EXT } from './token-ext.ts';
import { createTokenSet, printableText } from './tokens.ts';

type Rec = Record<string, unknown>;
const record = (v: unknown): v is Rec => !!v && typeof v === 'object' && !Array.isArray(v);
const pointerKey = (key: string): string => key.replace(/~/g, '~0').replace(/\//g, '~1');

/** The most logo identities a record holds. */
export const MAX_MARK_IDENTITIES = 32;
/** The most forms one identity lists. */
export const MAX_MARK_FORMS = 16;
/** The longest `source.reference` or `source.locator`, in characters. */
export const MAX_MARK_SOURCE = 200;
/** The longest `source.wording`, in characters. */
export const MAX_MARK_WORDING = 500;
/** A logo identity or form: lowercase letters, digits and hyphens, as the logo slots use. */
export const MARK_KEY = /^[a-z0-9][a-z0-9-]{0,39}$/;
/** The identity a design system's first logo belongs to: `asset.logo.<variant>`. */
export const DEFAULT_MARK_IDENTITY = 'default';

/** One identity's rules: the kit's three, the forms that exist and where the rules come from. */
export interface MarkRulesV1 extends PartnerKitRulesV1 {
  /** The forms that exist, each with the rules it changes. A form the list leaves out is not part of the brand. */
  forms?: Record<string, PartnerKitRulesV1>;
  source?: { reference?: string; locator?: string; wording?: string };
}

export interface MarkRuleProblem {
  /** JSON pointer to the field that was left out. */
  pointer: string;
  message: string;
}

export interface MarkRulesReading {
  /** `absent` when the document states no mark rules. */
  state: 'absent' | 'read';
  /** By logo identity, in the record's order. */
  marks: Record<string, MarkRulesV1>;
  problems: MarkRuleProblem[];
}

/** The kit's three rules, the fields a form may change. */
export const MARK_RULE_FIELDS = ['clearSpace', 'minSize', 'treatments'] as const;
const RULE_FIELDS = MARK_RULE_FIELDS;

/** The kit's three rules from one object, each read on its own. */
function readRules(value: Rec, at: string, problems: MarkRuleProblem[]): PartnerKitRulesV1 {
  const rules: PartnerKitRulesV1 = {};
  if (value.clearSpace !== undefined) {
    const c = value.clearSpace;
    if (record(c) && typeof c.value === 'number' && Number.isFinite(c.value) && c.value > 0 && c.value <= PARTNER_KIT_MAX_CLEAR_SPACE && c.unit === 'mark-height' && Object.keys(c).every(k => k === 'value' || k === 'unit')) {
      rules.clearSpace = { value: c.value, unit: 'mark-height' };
    } else problems.push({ pointer: `${at}/clearSpace`, message: `Clear space takes a value above 0 and up to ${PARTNER_KIT_MAX_CLEAR_SPACE}, in mark heights ("unit": "mark-height"). This field is left out.` });
  }
  if (value.minSize !== undefined) {
    const m = value.minSize;
    if (!record(m)) problems.push({ pointer: `${at}/minSize`, message: 'A minimum size takes px, mm or both. This field is left out.' });
    else {
      const size: { px?: number; mm?: number } = {};
      for (const [unit, max] of [['px', PARTNER_KIT_MAX_MIN_PX], ['mm', PARTNER_KIT_MAX_MIN_MM]] as const) {
        const n = m[unit];
        if (n === undefined) continue;
        if (typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= max) size[unit] = n;
        else problems.push({ pointer: `${at}/minSize/${unit}`, message: `A minimum size in ${unit} is a number above 0 and up to ${max}. This field is left out.` });
      }
      for (const key of Object.keys(m)) if (key !== 'px' && key !== 'mm') problems.push({ pointer: `${at}/minSize/${pointerKey(key)}`, message: 'A minimum size takes px and mm only. This field is left out.' });
      if (size.px !== undefined || size.mm !== undefined) rules.minSize = size;
      else if (!Object.keys(m).some(k => k === 'px' || k === 'mm')) problems.push({ pointer: `${at}/minSize`, message: 'A minimum size takes px, mm or both. This field is left out.' });
    }
  }
  if (value.treatments !== undefined) {
    const t = value.treatments;
    const known = PARTNER_KIT_TREATMENTS as readonly string[];
    if (Array.isArray(t) && t.length >= 1 && t.length <= known.length && t.every(x => typeof x === 'string' && known.includes(x)) && new Set(t).size === t.length) {
      rules.treatments = [...t] as PartnerKitTreatmentV1[];
    } else problems.push({ pointer: `${at}/treatments`, message: `Treatments are a list of ${known.join(', ')}, each at most once. This field is left out.` });
  }
  return rules;
}

function readSource(value: unknown, at: string, problems: MarkRuleProblem[]): MarkRulesV1['source'] | undefined {
  if (!record(value)) { problems.push({ pointer: at, message: 'A source takes reference, locator and wording. This field is left out.' }); return undefined; }
  const source: NonNullable<MarkRulesV1['source']> = {};
  for (const key of Object.keys(value)) {
    const max = key === 'wording' ? MAX_MARK_WORDING : key === 'reference' || key === 'locator' ? MAX_MARK_SOURCE : 0;
    if (!max) { problems.push({ pointer: `${at}/${pointerKey(key)}`, message: 'A source takes reference, locator and wording only. This field is left out.' }); continue; }
    const text = printableText(value[key]);
    if (!text || text.length > max) { problems.push({ pointer: `${at}/${key}`, message: `A source's ${key} is one line of text of at most ${max} characters. This field is left out.` }); continue; }
    source[key as 'reference' | 'locator' | 'wording'] = text;
  }
  return Object.keys(source).length ? source : undefined;
}

/** The document's mark rules, read field by field. */
export function readMarkRules(doc: unknown): MarkRulesReading {
  const problems: MarkRuleProblem[] = [];
  const marks: Record<string, MarkRulesV1> = {};
  const ext = record(doc) && record(doc.$extensions) ? doc.$extensions[TOKEN_EXT] : undefined;
  if (!record(ext) || !Object.hasOwn(ext, 'marks')) return { state: 'absent', marks, problems };
  const base = `/$extensions/${pointerKey(TOKEN_EXT)}/marks`;
  const raw = ext.marks;
  if (!record(raw)) {
    problems.push({ pointer: base, message: 'Mark rules are a map of logo identities, such as "default". The record is left out.' });
    return { state: 'read', marks, problems };
  }
  let kept = 0;
  for (const identity of Object.keys(raw)) {
    const at = `${base}/${pointerKey(identity)}`;
    if (kept >= MAX_MARK_IDENTITIES) { problems.push({ pointer: at, message: `Mark rules keep their first ${MAX_MARK_IDENTITIES} identities. The rest are left out.` }); break; }
    if (!MARK_KEY.test(identity)) { problems.push({ pointer: at, message: 'A logo identity is lowercase letters, digits and hyphens. This identity is left out.' }); continue; }
    const value = raw[identity];
    if (!record(value)) { problems.push({ pointer: at, message: 'An identity\'s mark rules are an object. This identity is left out.' }); continue; }
    kept++;
    const rules: MarkRulesV1 = readRules(value, at, problems);
    if (value.forms !== undefined) {
      if (!record(value.forms)) problems.push({ pointer: `${at}/forms`, message: 'Forms are a map of form names, such as "horizontal" and "symbol". This field is left out.' });
      else {
        const forms: Record<string, PartnerKitRulesV1> = {};
        let count = 0;
        for (const form of Object.keys(value.forms)) {
          const formAt = `${at}/forms/${pointerKey(form)}`;
          if (count >= MAX_MARK_FORMS) { problems.push({ pointer: formAt, message: `An identity keeps its first ${MAX_MARK_FORMS} forms. The rest are left out.` }); break; }
          const formValue = value.forms[form];
          if (!MARK_KEY.test(form) || !record(formValue)) { problems.push({ pointer: formAt, message: 'A form is a name of lowercase letters, digits and hyphens with an object of rules. This form is left out.' }); continue; }
          count++;
          forms[form] = readRules(formValue, formAt, problems);
          for (const key of Object.keys(formValue)) if (!(RULE_FIELDS as readonly string[]).includes(key)) problems.push({ pointer: `${formAt}/${pointerKey(key)}`, message: 'A form takes clearSpace, minSize and treatments. This field is left out.' });
        }
        rules.forms = forms;
      }
    }
    if (value.source !== undefined) {
      const source = readSource(value.source, `${at}/source`, problems);
      if (source) rules.source = source;
    }
    for (const key of Object.keys(value)) {
      if (![...RULE_FIELDS, 'forms', 'source'].includes(key)) problems.push({ pointer: `${at}/${pointerKey(key)}`, message: 'Mark rules take clearSpace, minSize, treatments, forms and source. This field is left out.' });
    }
    marks[identity] = rules;
  }
  return { state: 'read', marks, problems };
}

/** A slot's treatment word in the kit's vocabulary, or null for a slot that does not say. */
export function slotTreatment(treatment: string): PartnerKitTreatmentV1 | null {
  if (treatment === 'primary') return 'colour';
  if (treatment === 'mono') return 'mono';
  if (treatment === 'primary-reverse' || treatment === 'mono-reverse') return 'reverse';
  return null;
}

/** One logo slot of the design system: `asset.logo.<variant>` or `asset.logo.<identity>.<variant>`. */
export interface OwnLogoSlot {
  path: string;
  identity: string;
  /** The part of the variant before its first hyphen (`horizontal`, `symbol`), or the whole of a variant with none. */
  form: string;
  /** The rest of the variant (`primary`, `mono-reverse`), or null. */
  treatment: string | null;
  /** The asset id the slot holds. */
  id: string;
}

/** The design system's logo slots, in token order. A slot that does not hold an asset id is left out. */
export function ownLogoSlots(doc: unknown, opts: TokenResolveOptions = {}): OwnLogoSlot[] {
  const slots: OwnLogoSlot[] = [];
  for (const entry of createTokenSet(doc, opts).query()) {
    if (!entry.path.startsWith('asset.logo.') || typeof entry.value !== 'string' || !entry.value || entry.value.startsWith('{')) continue;
    const parts = entry.path.slice('asset.logo.'.length).split('.');
    const variant = parts.at(-1);
    if (parts.length > 2 || !variant) continue;
    const identity = parts.length === 2 ? parts[0] ?? '' : DEFAULT_MARK_IDENTITY;
    const dash = variant.indexOf('-');
    slots.push({ path: entry.path, identity, form: dash > 0 ? variant.slice(0, dash) : variant, treatment: dash > 0 ? variant.slice(dash + 1) : null, id: stripAssetModifiers(entry.value) });
  }
  return slots;
}

/** A form's rules over its identity's: each rule the form states replaces the identity's. */
export function rulesFor(identity: MarkRulesV1, form: string): PartnerKitRulesV1 {
  const own: PartnerKitRulesV1 = (identity.forms && Object.hasOwn(identity.forms, form) ? identity.forms[form] : undefined) ?? {};
  const clearSpace = own.clearSpace ?? identity.clearSpace;
  const minSize = own.minSize ?? identity.minSize;
  const treatments = own.treatments ?? identity.treatments;
  return { ...(clearSpace ? { clearSpace } : {}), ...(minSize ? { minSize } : {}), ...(treatments ? { treatments } : {}) };
}

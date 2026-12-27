// SPDX-License-Identifier: MPL-2.0
/** Interpret unambiguous model shorthand before the normal input validators run. */
import { createTokenSet, NAMED_COLORS, nearestBrandColor } from '@lolly/engine';
import { type CatalogEntry, loadToolCached } from './catalog.ts';
import type { InputSpec } from '../../../engine/src/inputs.ts';
import { readProfileTokenDocument } from '@lolly-tools/node-shell/design-brief';

type Swatch = { name: string; value: string };
type Fields = readonly InputSpec[];
type Values = Record<string, unknown>;
export class InputMatchError extends Error {}

/** Only case and word separators may vary in a catalog slug. */
export function toolSlug(value: unknown) {
  return typeof value === 'string' && /^[a-z0-9]+(?:[ _-][a-z0-9]+)*$/i.test(value)
    ? value.toLowerCase().replace(/[ _]/g, '-') : value;
}

export type InputMatch = { path: string; message: string };

const inputMatchKey = (text: string) => text.trim().toLowerCase().replace(/colour/g, 'color').replace(/([\p{L}\p{N}])[ _-]+(?=[\p{L}\p{N}])/gu, '$1');
const matchableScalar = (field: InputSpec) => !field.bindToProfile && !field.sharePrivacy
  && ['text', 'longtext', 'url', 'color', 'select', 'boolean', 'number'].includes(field.type);
const opaqueHexPattern = /^#[0-9a-f]{6}$/i;

function profileSwatches(): Swatch[] {
  const profile = readProfileTokenDocument();
  return profile ? createTokenSet(profile.doc).colors() : [];
}

function matchField(toolId: string, id: string, fields: Fields) {
  const exact = fields.find(f => f.id === id);
  if (exact) return exact;
  if (id.length > 80 || !/^[\p{L}\p{N}][\p{L}\p{N} _-]*$/u.test(id)) return;
  const name = inputMatchKey(id);
  const matches = fields.filter(f => inputMatchKey(f.id) === name || (f.label && inputMatchKey(f.label) === name)
    || (toolId === 'qr-code' && ((f.id === 'color' && ['ink', 'inkcolor', 'foregroundcolor'].includes(name))
      || (f.id === 'url' && ['destination', 'destinationurl', 'link'].includes(name)))));
  if (matches.length > 1) throw new InputMatchError('Ambiguous input. Use the exact input id.');
  return matches[0];
}

function namedColour(raw: string, palette: readonly Swatch[]) {
  const name = inputMatchKey(raw);
  const swatches = palette.filter(s => opaqueHexPattern.test(s.value));
  const own = swatches.filter(s => inputMatchKey(s.name) === name);
  if (new Set(own.map(s => s.value.toLowerCase())).size > 1) throw new InputMatchError('Several swatches share this name. Use the exact hex colour.');
  if (own.length) return own[0];
  if (!Object.hasOwn(NAMED_COLORS, name) || ['transparent', 'text', 'link'].includes(name)) return;
  const source = '#' + NAMED_COLORS[name]!.toString(16).padStart(6, '0');
  const near = nearestBrandColor(source, swatches.map(s => ({ name: s.name, hex: s.value })));
  if (!near) throw new InputMatchError('No palette match. Use a six-digit hex colour.');
  if (near.review) throw new InputMatchError('No close palette match. Confirm the nearest swatch ' + near.hex + ' or choose an exact hex colour.');
  return { name: near.name ?? '', value: near.hex };
}

/** Pass only the fields and palette this caller can already edit. Keep explicit
 * hex, tokens, text and structured values intact. Never rewrite a stored seed. */
export function matchInputs(toolId: string, fields: Fields, raw: Values, palette?: readonly Swatch[]) {
  const inputs: Values = { ...raw };
  const matches: InputMatch[] = [];
  for (const [id, value] of Object.entries(raw)) {
    const field = matchField(toolId, id, fields);
    if (!field || !matchableScalar(field)) continue;
    if (id !== field.id) {
      if (Object.hasOwn(inputs, field.id)) throw new InputMatchError('Two keys target the same input. Send one value per input id.');
      delete inputs[id];
    }
    let applied = value;
    let swatch: Swatch | undefined;
    if (typeof value === 'string' && value.length <= 128 && value.trim()) {
      const text = value.trim();
      if (field.type === 'boolean' && /^(true|false)$/i.test(text)) applied = text.toLowerCase() === 'true';
      if (field.type === 'number' && /^-?\d+(\.\d+)?$/.test(text) && String(Number(text)) === text
        && Math.abs(Number(text)) <= Number.MAX_SAFE_INTEGER) applied = Number(text);
      if (field.type === 'select' && field.options && !field.options.some(o => o.value === value)) {
        const choices = field.options.filter(o => [o.value, o.label, ...(o.aliases ?? [])].some(s => typeof s === 'string' && inputMatchKey(s) === inputMatchKey(text)));
        if (choices.length > 1) throw new InputMatchError('Ambiguous option. Use the exact option value.');
        if (choices.length) applied = choices[0]!.value;
      }
      if (field.type === 'color' && /^#?[0-9a-f]{6}$/i.test(text)) applied = text.startsWith('#') ? text : '#' + text;
      else if (field.type === 'color' && /^#[0-9a-f]{3}$/i.test(text)) applied = '#' + text.slice(1).replace(/./g, '$&$&');
      else if (field.type === 'color' && /^[\p{L}][\p{L}\p{N} _-]*$/u.test(text)) {
        palette ??= profileSwatches();
        swatch = namedColour(text, palette);
        if (swatch) applied = swatch.value;
      }
    }
    if (field.id !== id || applied !== value) {
      const message = swatch ? 'Used ' + swatch.name.slice(0, 80) + ' (' + swatch.value + ') for ' + field.id + '.'
        : 'Matched ' + field.id + (applied === value ? '' : ' to ' + String(applied).slice(0, 80)) + '.';
      matches.push({ path: '/' + field.id, message });
      inputs[field.id] = applied;
    }
  }
  return { inputs, matches };
}

// A materialized catalog may list only ids, with labels in the manifest.
interface NamedItem { id: string; name?: string }

/** Preserve exact identifiers. A display name must point to a single catalog entry. */
function namedItems<T extends NamedItem>(items: readonly T[], raw: unknown): T[] {
  if (typeof raw !== 'string' || raw.length > 128 || !/^[\p{L}\p{N}][\p{L}\p{N} _,·()&-]*$/u.test(raw)) return [];
  const exact = items.find(item => item.id === raw);
  if (exact) return [exact];
  const slug = toolSlug(raw);
  return items.filter(item => item.id === slug || item.name?.toLowerCase() === raw.toLowerCase());
}

function oneItem<T extends NamedItem>(items: T[]) {
  if (items.length > 1) {
    const choices = items.slice(0, 4).map(item => item.name ? item.id + ' (' + item.name.slice(0, 64) + ')' : item.id);
    throw new InputMatchError('Several catalog items match. Use an exact id from ' + choices.join(', ') + '.');
  }
  return items[0];
}

/** A display name can also be a different tool's id. Resolve that tie only
 * when one manifest accounts for every supplied field. Never infer a target
 * for a follow-up edit or from the values of private fields. */
async function byInputNames(items: CatalogEntry[], args: Values, chat: boolean) {
  const raw = chat ? args.patch ?? args.inputs : args.inputs;
  if (items.length < 2 || items.length > 4 || args.draftId || !raw || typeof raw !== 'object' || Array.isArray(raw)) return oneItem(items);
  const keys = Object.keys(raw);
  if (!keys.length || keys.length > 32) return oneItem(items);
  const candidates = await Promise.all(items.map(item => loadToolCached(item.id)));
  const fits = items.filter((item, i) => keys.every(id => {
    const field = matchField(item.id, id, candidates[i]!.manifest.inputs);
    return field && matchableScalar(field);
  }));
  return fits.length === 1 ? fits[0] : oneItem(items);
}

export async function matchCatalog(args: Values, catalog: readonly CatalogEntry[], chat: boolean): Promise<Values> {
  const candidates = namedItems(catalog, chat && args.toolId === undefined ? 'qr-code' : args.toolId);
  const tool = await byInputNames(candidates, args, chat);
  if (!tool) return args;
  const result = { ...args };
  if (args.toolId !== undefined) result.toolId = tool.id;
  const template = oneItem(namedItems(tool.templates ?? [], args.templateId));
  if (template) {
    result.templateId = template.id;
    // Retired presets can still be selected by id even after leaving the index.
    if (typeof args.presetId === 'string' && !/^[a-z0-9-]+$/.test(args.presetId)) {
      const preset = oneItem(namedItems(template.presets ?? [], args.presetId));
      if (preset) result.presetId = preset.id;
    }
  }
  return result;
}

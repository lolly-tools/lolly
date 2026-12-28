// SPDX-License-Identifier: MPL-2.0
/** Interpret unambiguous model shorthand before the normal input validators run. */
import { editNames } from '../../../engine/src/edit-names.ts';
import { editableScalar, resolveEditPatch } from '../../../engine/src/edit-rules.ts';
import { createTokenSet } from '@lolly/engine';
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

function profileSwatches(): Swatch[] {
  const profile = readProfileTokenDocument();
  return profile ? createTokenSet(profile.doc).colors() : [];
}

// The engine sees the complete namespace, including names outside a
// draft's scope. Only resolved, permitted names can reach a notice.
export function matchInputs(fields: Fields, raw: Values, palette?: readonly Swatch[], allowed?: ReadonlySet<string>) {
  const plan = resolveEditPatch(fields, Object.entries(raw), () => palette ??= profileSwatches(),
    allowed ? { allowed: field => allowed.has(field.id) } : { validation: true });
  if (plan.kind !== 'resolved') {
    switch (plan.kind) {
      case 'ambiguous-input': throw new InputMatchError('Ambiguous input. Use the exact input id.');
      case 'ambiguous-option': throw new InputMatchError('Ambiguous option. Use the exact option value.');
      case 'ambiguous-swatch': throw new InputMatchError('Several swatches share this name. Use the exact hex colour.');
      case 'duplicate': throw new InputMatchError('Two keys target the same input. Send one value per input id.');
      case 'no-palette': throw new InputMatchError('No palette match. Use a six-digit hex colour.');
      case 'review': throw new InputMatchError('No close palette match. Confirm the nearest swatch ' + plan.hex + ' or choose an exact hex colour.');
      default: throw new InputMatchError('Field unavailable or invalid.');
    }
  }
  const matches: InputMatch[] = [];
  for (const { id, key, value, swatch, via } of plan.edits) {
    if (key === id && value === raw[key]) continue;
    const message = swatch ? 'Used ' + swatch.name.slice(0, 80) + ' (' + swatch.value + ') for ' + id + '.'
      : 'Matched ' + id + (via === 'literal' || value === raw[key] ? '' : ' to ' + String(value).slice(0, 80)) + '.';
    matches.push({ path: '/' + id, message });
  }
  return { inputs: Object.fromEntries(plan.edits.map(e => [e.id, e.value])), matches };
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
  const fits = items.filter((_, i) => {
    const find = editNames(candidates[i]!.manifest.inputs, { typos: false, initials: false, synonyms: false });
    return keys.every(id => {
      const hit = find(id);
      return hit.kind === 'matched' && editableScalar(hit.item);
    });
  });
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

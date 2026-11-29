// SPDX-License-Identifier: MPL-2.0
/** Read ordered size sets without changing the document or its tokens. */
import { INTENT_SURFACES, INTENT_SURFACE_UNITS, type IntentSurfaceUnitV1 } from '@lolly-tools/core/intent-v1';
import type { ResolvedSizeEntryV1, ResolvedSizeSetV1 } from '@lolly-tools/core/size-sets-v1';
import { TOKEN_EXT } from './token-ext.ts';

export interface SizeSetProblem { pointer: string; message: string }
export type SizeSetsReading =
  | { state: 'absent' | 'readable'; sets: ResolvedSizeSetV1[]; problems: [] }
  | { state: 'unreadable'; sets: []; problems: SizeSetProblem[] };

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const id = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value);
const positive = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;
const label = (value: unknown): value is string => typeof value === 'string' && !!value.trim();

/** Invalid entries refuse the record, with paths rooted at sizeSets. */
export function sizeSetsReading(value: unknown): SizeSetsReading {
  if (value === undefined) return { state: 'absent', sets: [], problems: [] };
  const problems: SizeSetProblem[] = [];
  const fail = (pointer: string, message: string): void => { problems.push({ pointer, message: `${pointer}: ${message}` }); };
  const keys = (row: Record<string, unknown>, allowed: string[], path: string): void => {
    for (const key of Object.keys(row)) if (!allowed.includes(key)) fail(`${path}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`, 'Unknown field.');
  };
  if (!Array.isArray(value)) return { state: 'unreadable', sets: [], problems: [{ pointer: '/sizeSets', message: '/sizeSets: Expected a list.' }] };
  const sets: ResolvedSizeSetV1[] = [], seen = new Set<string>();
  value.forEach((raw: unknown, i: number) => {
    const path = `/sizeSets/${i}`;
    if (!record(raw)) { fail(path, 'Expected a size set.'); return; }
    keys(raw, ['id', 'label', 'sizes'], path);
    if (!id(raw.id)) fail(`${path}/id`, 'Expected an id of 1 to 64 lower-case letters, digits or hyphens, starting with a letter or digit.');
    else if (seen.has(raw.id)) fail(`${path}/id`, 'Duplicate size set id.');
    else seen.add(raw.id);
    if (!label(raw.label)) fail(`${path}/label`, 'Expected a nonblank label.');
    if (!Array.isArray(raw.sizes) || !raw.sizes.length) { fail(`${path}/sizes`, 'Expected at least one size.'); return; }
    const sizes: ResolvedSizeEntryV1[] = [], sizeIds = new Set<string>();
    raw.sizes.forEach((entry: unknown, j: number) => {
      const at = `${path}/sizes/${j}`;
      if (!record(entry)) { fail(at, 'Expected a size.'); return; }
      if (!id(entry.id)) { fail(`${at}/id`, 'Expected a size id of 1 to 64 lower-case letters, digits or hyphens, starting with a letter or digit.'); return; }
      if (sizeIds.has(entry.id)) fail(`${at}/id`, 'Duplicate size id.');
      sizeIds.add(entry.id);
      if (Object.keys(entry).length === 1) {
        const surface = INTENT_SURFACES.find(surface => surface.id === entry.id);
        if (!surface) fail(`${at}/id`, `Unknown named surface "${entry.id}".`);
        else sizes.push({ id: surface.id, width: surface.width, height: surface.height, unit: surface.unit });
        return;
      }
      keys(entry, ['id', 'label', 'width', 'height', 'unit', 'dpi'], at);
      if (!label(entry.label)) fail(`${at}/label`, 'Expected a nonblank label.');
      if (!positive(entry.width)) fail(`${at}/width`, 'Expected a positive finite number.');
      if (!positive(entry.height)) fail(`${at}/height`, 'Expected a positive finite number.');
      if (!(INTENT_SURFACE_UNITS as readonly unknown[]).includes(entry.unit)) fail(`${at}/unit`, `Expected ${INTENT_SURFACE_UNITS.join(', ')}.`);
      if (entry.dpi !== undefined && !positive(entry.dpi)) fail(`${at}/dpi`, 'Expected a positive finite number.');
      sizes.push({ id: entry.id, label: entry.label as string, width: entry.width as number, height: entry.height as number, unit: entry.unit as IntentSurfaceUnitV1, ...(entry.dpi !== undefined ? { dpi: entry.dpi as number } : {}) });
    });
    sets.push({ id: raw.id as string, label: raw.label as string, sizes });
  });
  return problems.length ? { state: 'unreadable', sets: [], problems } : { state: 'readable', sets, problems: [] };
}

/** The extension is read only by callers that need size sets. */
export function sizeSetsReadingOf(doc: unknown): SizeSetsReading {
  const ext = record(doc) && record(doc.$extensions) ? doc.$extensions[TOKEN_EXT] : undefined;
  return sizeSetsReading(record(ext) ? ext.sizeSets : undefined);
}

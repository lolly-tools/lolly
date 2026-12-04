// SPDX-License-Identifier: MPL-2.0
/** Prepare named field rows for the existing batch runners. */
import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { parseBatchCsv, type BatchRow } from '../../../engine/src/batch.ts';
import { expandDesignAuthoringDocument } from '../../../engine/src/design-authoring.ts';
import { checkPartnerKit, guestValueFromKit } from '../../../engine/src/partner-kit.ts';
import { validateDesignValues, designSelection, type DesignGuestValueV1, type DesignInputV1 } from '../../../packages/core/src/design-tool-v1.ts';
import { readBrandPageKit } from '@lolly-tools/node-shell/brand-page-read';
import { authoringBrief, authoringErrorMessage } from './authoring.ts';
import { loadDesignToolPackage } from './design-tool.ts';
import { designExportSize } from '../../../engine/src/design-tool/policy.ts';
import type { SizeOptions, SizedBatchRow } from './size-sets.ts';
import { refused, usageError } from './exit-codes.ts';
import { BATCH_MEMBER_KEY, BATCH_THEME_KEYS } from './batch-themes.ts';

export interface BatchSourceOptions extends SizeOptions {
  document?: string;
  tool?: string;
  trustTool?: boolean;
  renderFlags?: Record<string, string>;
  guestsRoot?: string;
  linkParams?: ReadonlySet<string>;
}
export interface BatchSource {
  receipt: { kind: 'document' | 'tool'; path: string; sha256: string };
  toolId: string;
  inputs: DesignInputV1[];
  formats: string[];
  renderFlags?: Record<string, string>;
  /** The format the command states for every row; a row's own format cell wins. */
  format?: string;
  package?: Awaited<ReturnType<typeof loadDesignToolPackage>>;
  prepare?(rows: readonly BatchRow[]): Promise<void>;
  validate(row: BatchRow): void;
  params(row: BatchRow): Record<string, string>;
  inputValues(row: BatchRow): Record<string, unknown> | undefined;
}
const OUTPUT_PARAMS = new Set(['c2pa', 'imprint', 'durable']);
const BARE_GUEST_SUFFIXES = new Set(['name', 'short', 'primary', 'secondary', 'colour.primary', 'colour.secondary']);

function bareGuestColumn(col: string, guestIds: ReadonlySet<string>): { fieldId: string; part: string } | null {
  const dot = col.indexOf('.');
  if (dot <= 0) return null;
  const fieldId = col.slice(0, dot);
  const part = col.slice(dot + 1);
  return guestIds.has(fieldId) && BARE_GUEST_SUFFIXES.has(part) ? { fieldId, part } : null;
}

function mimeForExt(ext: string): string {
  const e = ext.toLowerCase();
  if (e === '.svg') return 'image/svg+xml';
  if (e === '.png') return 'image/png';
  if (e === '.jpg' || e === '.jpeg') return 'image/jpeg';
  if (e === '.webp') return 'image/webp';
  if (e === '.avif') return 'image/avif';
  return 'application/octet-stream';
}

async function readMarkDataUrl(dir: string, surface: string): Promise<{ src: string; name: string } | null> {
  for (const ext of ['.svg', '.png', '.jpg', '.jpeg', '.webp', '.avif']) {
    const file = join(dir, `${surface}${ext}`);
    try {
      const bytes = await readFile(file);
      return { src: `data:${mimeForExt(ext)};base64,${bytes.toString('base64')}`, name: `${surface}${ext}` };
    } catch { /* try next extension */ }
  }
  return null;
}

async function resolveGuestFromSource(
  raw: string,
  field: DesignInputV1,
  opts: BatchSourceOptions,
): Promise<DesignGuestValueV1> {
  const value = raw.trim();
  const isUrl = /^https?:\/\//i.test(value);
  const surface = field.guest?.surface === 'square' ? 'mark' : (field.guest?.surface ?? 'light');
  if (opts.linkParams?.has(field.input.id) && (isUrl || value.includes('/') || value.includes('\\'))) {
    throw refused(`${field.input.id} came from a link, and a link cannot make this computer read an address or a folder.`, 'LINK_LOCAL_PATH');
  }
  const roots = [
    opts.guestsRoot,
    opts.renderFlags?.['guests-root'],
    process.env.LOLLY_GUESTS_ROOT,
    join(process.cwd(), 'guests'),
    join(process.env.LOLLY_ROOT || process.cwd(), 'guests'),
    join(process.env.LOLLY_ROOT || process.cwd(), 'catalog', 'packs', 'guests'),
  ].filter((r): r is string => !!r);

  // 1. Direct JSON kit file path
  if (!isUrl && value.endsWith('.json')) {
    const file = resolve(value);
    const parsed = checkPartnerKit(await readFile(file, 'utf8'));
    if (!parsed.ok) throw refused(`/fields/${field.input.id}: ${parsed.issues[0]?.message ?? 'invalid partner kit.'}`, 'AUTHORING_INVALID');
    const logo = parsed.kit.logos[surface] ?? parsed.kit.logos.light ?? parsed.kit.logos.dark ?? parsed.kit.logos.mark ?? parsed.kit.logos.mono;
    const baked = await readMarkDataUrl(dirname(file), surface);
    return guestValueFromKit(parsed.kit, { surface, ...(baked && logo ? { mark: { id: logo.id, src: baked.src, name: baked.name } } : {}) });
  }

  // 2. Kit id inside a guests root
  if (!isUrl && /^[a-z0-9][a-z0-9-]*$/i.test(value)) {
    for (const root of roots) {
      const kitDir = join(resolve(root), value);
      try {
        const parsed = checkPartnerKit(await readFile(join(kitDir, 'kit.json'), 'utf8'));
        if (!parsed.ok) throw refused(`/fields/${field.input.id}: ${parsed.issues[0]?.message ?? 'invalid partner kit.'}`, 'AUTHORING_INVALID');
        const logo = parsed.kit.logos[surface] ?? parsed.kit.logos.light ?? parsed.kit.logos.dark ?? parsed.kit.logos.mark ?? parsed.kit.logos.mono;
        const baked = await readMarkDataUrl(kitDir, surface);
        return guestValueFromKit(parsed.kit, { surface, ...(baked && logo ? { mark: { id: logo.id, src: baked.src, name: baked.name } } : {}) });
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') continue;
        throw err;
      }
    }
    // Kit id with no local files on disk: pass id through for validation (e.g. approved list check)
    return { id: value };
  }

  // 3. Brand-page address (URL or local folder containing brand.json), terminal only.
  if (isUrl || (await stat(resolve(value)).then(s => s.isDirectory()).catch(() => false))) {
    const { kit, marks } = await readBrandPageKit(value, 'guests');
    const mark = marks.find(m => m.surface === surface) ?? marks[0];
    const logo = kit.logos[surface] ?? kit.logos.light ?? kit.logos.dark ?? kit.logos.mark ?? kit.logos.mono;
    const baked = mark && logo ? {
      id: logo.id,
      src: `data:${mimeForExt(extname(mark.logo.path))};base64,${Buffer.from(mark.bytes).toString('base64')}`,
      name: basename(mark.logo.path),
    } : undefined;
    return guestValueFromKit(kit, { surface, ...(baked ? { mark: baked } : {}) });
  }

  return { id: value };
}

export async function loadBatchSource(options: BatchSourceOptions): Promise<BatchSource | undefined> {
  if (options.document && options.tool) throw usageError('Choose --document or --tool.', 'CONFLICTING_FLAGS');
  const path = options.document ?? options.tool;
  if (!path) return undefined;
  if (path === '-' || path === '1') throw usageError('A batch source needs a file path.', 'BAD_INPUT');
  const absolute = resolve(path);
  const bytes = await readFile(absolute);
  const receipt = { kind: options.document ? 'document' as const : 'tool' as const, path: absolute, sha256: createHash('sha256').update(bytes).digest('hex') };
  const packaged = options.tool ? await loadDesignToolPackage(absolute, !!options.trustTool, bytes) : undefined;
  let document: unknown;
  try { if (options.document) document = JSON.parse(bytes.toString('utf8')); }
  catch { throw refused('--document: expected a JSON document.', 'AUTHORING_INVALID'); }
  const brief = options.document ? await authoringBrief(options.renderFlags?.file ? { file: options.renderFlags.file } : {}) : undefined;
  let lowered: ReturnType<typeof expandDesignAuthoringDocument> | undefined;
  try { if (options.document) lowered = expandDesignAuthoringDocument(document, { brief }); }
  catch (error) { throw refused(authoringErrorMessage(error), 'AUTHORING_INVALID'); }
  const inputs: DesignInputV1[] = (lowered?.inputs ?? packaged!.tool.manifest.designTool!.inputs) as DesignInputV1[];
  const renderFlags = options.document ? options.renderFlags : undefined;
  const outputParams = new Set([...OUTPUT_PARAMS, BATCH_MEMBER_KEY, ...(options.document ? ['s', ...BATCH_THEME_KEYS] : [])]);
  const guestFields = inputs.filter(field => !!field.guest);
  const guestIds = new Set(guestFields.map(field => field.input.id));
  const resolvedGuests = new WeakMap<BatchRow, Record<string, DesignGuestValueV1>>();
  const memberOf = (row: BatchRow): string | undefined => {
    const cell = row.params[BATCH_MEMBER_KEY]?.trim();
    return cell || renderFlags?.[BATCH_MEMBER_KEY]?.trim() || undefined;
  };
  const fieldsOf = (row: BatchRow): Record<string, unknown> => {
    const values: Record<string, unknown> = {};
    const preResolved = resolvedGuests.get(row) ?? {};
    const bareMap = new Map<string, DesignGuestValueV1>();
    for (const [id, raw] of Object.entries(row.params)) {
      if (options.document && id === 's') continue;
      if (id === BATCH_MEMBER_KEY && !inputs.some(field => field.input.id === id)) continue;
      const bare = bareGuestColumn(id, guestIds);
      if (bare) {
        if (raw.trim() === '') continue;
        const cur = bareMap.get(bare.fieldId) ?? { bare: true };
        if (bare.part === 'name') cur.name = raw.trim();
        else if (bare.part === 'short') cur.short = raw.trim();
        else if (bare.part === 'primary' || bare.part === 'colour.primary') cur.colour = { ...(cur.colour ?? {}), primary: raw.trim() };
        else if (bare.part === 'secondary' || bare.part === 'colour.secondary') cur.colour = { ...(cur.colour ?? {}), secondary: raw.trim() };
        bareMap.set(bare.fieldId, cur);
        continue;
      }
      const field = inputs.find(f => f.input.id === id);
      const input = field?.input;
      if (!input) {
        // A `theme`, `_themes` or `member` column is the row's design system choice, not a field.
        if (OUTPUT_PARAMS.has(id) || options.document && BATCH_THEME_KEYS.includes(id)) continue;
        throw refused(`/fields/${id}: unknown field "${id}".`, 'AUTHORING_INVALID');
      }
      if (field?.guest) {
        if (raw.trim() === '') continue;
        values[id] = preResolved[id] ?? raw.trim();
        continue;
      }
      let value: unknown = raw;
      if (input.type === 'number' && raw.trim() !== '') value = Number(raw);
      if (input.type === 'vector') {
        try { value = JSON.parse(raw); } catch { throw refused(`/fields/${id}: expected image positioning.`, 'AUTHORING_INVALID'); }
      }
      values[id] = value;
    }
    for (const [id, bare] of bareMap) {
      if (!Object.hasOwn(values, id)) values[id] = bare;
    }
    const selection = packaged ? designSelection(packaged.tool.manifest.designTool!, values) : undefined;
    for (const { input } of inputs) if (input.required && !selection?.fixed.has(input.id) && (!Object.hasOwn(values, input.id) || values[input.id] === ''))
      throw refused(`/fields/${input.id}: add a value.`, 'AUTHORING_INVALID');
    return values;
  };
  const formats = packaged?.tool.manifest.render.formats ?? ['svg', 'png', 'pdf'];
  return {
    receipt, toolId: packaged?.id ?? 'design', inputs, package: packaged, renderFlags, format: options.renderFlags?.format,
    formats,
    async prepare(rows) {
      if (!guestFields.length) return;
      for (const row of rows) {
        const map: Record<string, DesignGuestValueV1> = {};
        for (const field of guestFields) {
          const raw = row.params[field.input.id];
          if (typeof raw === 'string' && raw.trim() !== '') {
            map[field.input.id] = await resolveGuestFromSource(raw, field, options);
          }
        }
        resolvedGuests.set(row, map);
      }
    },
    validate(row) {
      const values = fieldsOf(row);
      try {
        if (packaged) {
          const finding = validateDesignValues(packaged.tool.manifest.designTool!, values, true)[0];
          if (finding) throw new Error(`/fields/${finding.inputId}: ${finding.message}`);
          designExportSize(packaged.tool.manifest.designTool!, values, row.format ?? formats[0]!, row.width, row.height, row.unit ?? 'px');
        } else {
          expandDesignAuthoringDocument(document, { brief, fields: values, ...(memberOf(row) ? { member: memberOf(row) } : {}) });
        }
        if (row.format && !formats.includes(row.format)) throw new Error(`/format: unsupported format "${row.format}".`);
      } catch (error) { throw refused(authoringErrorMessage(error), 'AUTHORING_INVALID'); }
    },
    params(row) {
      const values = fieldsOf(row);
      const params = { ...renderFlags, ...Object.fromEntries(Object.entries(row.params).filter(([id, value]) => outputParams.has(id) && value.trim() !== '' && (id === 's' || !inputs.some(field => field.input.id === id)))) };
      if (packaged) for (const [id, value] of Object.entries(values)) params[id] = typeof value === 'string' ? value : JSON.stringify(value);
      return params;
    },
    inputValues(row) {
      if (packaged) return undefined;
      // The stated kind of communication and member are document metadata, not Design inputs,
      // so they stay out of the input values, as `lolly run design --document` leaves them out.
      const { __communication: _kind, __member: _member, ...values } = expandDesignAuthoringDocument(document, { brief, fields: fieldsOf(row), ...(memberOf(row) ? { member: memberOf(row) } : {}) }).values;
      return values;
    },
  };
}

export function sourceBatchRows(text: string, source?: BatchSource): BatchRow[] {
  try {
    const rows = parseBatchCsv(text, source ? { toolId: source.toolId, fieldIds: source.inputs.map(field => field.input.id) } : undefined);
    if (source?.format) for (const row of rows) row.format ??= source.format;
    return rows;
  }
  catch (error) { throw refused(error instanceof Error ? error.message : String(error), 'AUTHORING_INVALID'); }
}

export function sourceBatchFilename(row: SizedBatchRow, index: number, format: string): string {
  const name = row.filename?.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${name || row.sourceRow || index}${row.size ? `-${row.size.id}` : ''}.${format}`;
}

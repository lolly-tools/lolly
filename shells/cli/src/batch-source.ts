// SPDX-License-Identifier: MPL-2.0
/** Prepare named field rows for the existing batch runners. */
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseBatchCsv, expandDesignAuthoringDocument, type BatchRow } from '@lolly/engine';
import { validateDesignValues, designSelection, type DesignInputV1 } from '@lolly-tools/core/design-tool-v1';
import { authoringBrief, authoringErrorMessage } from './authoring.ts';
import { loadDesignToolPackage } from './design-tool.ts';
import { designExportSize } from '../../../engine/src/design-tool/policy.ts';
import type { SizeOptions, SizedBatchRow } from './size-sets.ts';
import { refused, usageError } from './exit-codes.ts';
import { BATCH_MEMBER_KEY, BATCH_THEME_KEYS } from './batch-themes.ts';

export interface BatchSourceOptions extends SizeOptions { document?: string; tool?: string; trustTool?: boolean; renderFlags?: Record<string, string> }
export interface BatchSource {
  receipt: { kind: 'document' | 'tool'; path: string; sha256: string };
  toolId: string;
  inputs: DesignInputV1[];
  formats: string[];
  renderFlags?: Record<string, string>;
  /** The format the command states for every row; a row's own format cell wins. */
  format?: string;
  package?: Awaited<ReturnType<typeof loadDesignToolPackage>>;
  validate(row: BatchRow): void;
  params(row: BatchRow): Record<string, string>;
  inputValues(row: BatchRow): Record<string, unknown> | undefined;
}
const OUTPUT_PARAMS = new Set(['c2pa', 'imprint', 'durable']);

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
  const inputs = lowered?.inputs ?? packaged!.tool.manifest.designTool!.inputs;
  const renderFlags = options.document ? options.renderFlags : undefined;
  const outputParams = new Set([...OUTPUT_PARAMS, BATCH_MEMBER_KEY, ...(options.document ? ['s', ...BATCH_THEME_KEYS] : [])]);
  const memberOf = (row: BatchRow): string | undefined => {
    const cell = row.params[BATCH_MEMBER_KEY]?.trim();
    return cell || renderFlags?.[BATCH_MEMBER_KEY]?.trim() || undefined;
  };
  const fieldsOf = (row: BatchRow): Record<string, unknown> => {
    const values: Record<string, unknown> = {};
    for (const [id, raw] of Object.entries(row.params)) {
      if (options.document && id === 's') continue;
      if (id === BATCH_MEMBER_KEY && !inputs.some(field => field.input.id === id)) continue;
      const input = inputs.find(field => field.input.id === id)?.input;
      if (!input) {
        // A `theme`, `_themes` or `member` column is the row's design system choice, not a field.
        if (OUTPUT_PARAMS.has(id) || options.document && BATCH_THEME_KEYS.includes(id)) continue;
        throw refused(`/fields/${id}: unknown field "${id}".`, 'AUTHORING_INVALID');
      }
      let value: unknown = raw;
      if (input.type === 'number' && raw.trim() !== '') value = Number(raw);
      if (input.type === 'vector') {
        try { value = JSON.parse(raw); } catch { throw refused(`/fields/${id}: expected image positioning.`, 'AUTHORING_INVALID'); }
      }
      values[id] = value;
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

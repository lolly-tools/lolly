// SPDX-License-Identifier: MPL-2.0
/** JSON Schema for one declared tool input, shared by document and default readers. */
import type { InputSpec } from './inputs.ts';

export function inputSchema(input: InputSpec, opts: { openBrandFonts?: boolean } = {}): Record<string, unknown> {
  // A block field states its syntax in the manifest's `description` (Design's `grad`
  // spec grammar, for one); `help` is the shorter UI hint and wins when both exist.
  const about = input.help ?? (input as InputSpec & { description?: string }).description;
  const base = { title: input.label ?? input.id, ...(about ? { description: about } : {}) };
  if (input.type === 'number') {
    const number = { type: 'number', ...(input.min !== undefined ? { minimum: input.min } : {}), ...(input.max !== undefined ? { maximum: input.max } : {}) };
    return { ...base, ...(input.default === '' ? { anyOf: [number, { const: '' }] } : number), ...(input.default !== undefined ? { default: input.default } : {}) };
  }
  if (input.type === 'boolean') return { ...base, ...(input.default === '' ? { anyOf: [{ type: 'boolean' }, { const: '' }] } : { type: 'boolean' }), ...(input.default !== undefined ? { default: input.default } : {}) };
  if (input.type === 'blocks') {
    const fields = (input.fields ?? []).map((field) => ({ ...field, type: field.type ?? 'text', label: field.label ?? field.id })) as InputSpec[];
    return { ...base, type: 'array', items: { type: 'object', properties: Object.fromEntries(fields.map((field) => [field.id, inputSchema(field, opts)])), additionalProperties: false } };
  }
  if (input.type === 'vector') return { ...base, type: 'object', properties: Object.fromEntries((input.fields ?? []).map((field) => [field.id, { type: 'number', ...(field.min !== undefined ? { minimum: field.min } : {}), ...(field.max !== undefined ? { maximum: field.max } : {}) }])), additionalProperties: false };
  if (input.type === 'table') return { ...base, type: 'object', required: ['columns', 'rows'], properties: { columns: { type: 'array', items: { type: 'string' } }, rows: { type: 'array', items: { type: 'array', items: { type: 'string' } } } }, additionalProperties: false };
  if (input.type === 'asset') return { ...base, anyOf: [{ type: 'string', description: 'Catalog id, URL, or provider:// reference' }, { type: 'object' }, { type: 'null' }] };
  if (input.type === 'file') return { ...base, anyOf: [{ type: 'object' }, ...(input.multiple ? [{ type: 'array', items: { type: 'object' } }] : []), { type: 'null' }] };
  if (input.type === 'color') return { ...base, anyOf: [{ type: 'string' }, { type: 'object', properties: { ref: { type: 'string' }, value: { type: 'string' } }, required: ['ref'], additionalProperties: false }], ...(input.default !== undefined ? { default: input.default } : {}) };
  if (input.type === 'longtext' && input.default && typeof input.default === 'object' && !Array.isArray(input.default)) {
    return { ...base, anyOf: [{ type: 'object' }, { type: 'string' }], default: input.default };
  }
  return { ...base, type: 'string', ...(input.default !== undefined ? { default: input.default } : {}), ...(input.minLength !== undefined ? { minLength: input.minLength } : {}), ...(input.maxLength !== undefined ? { maxLength: input.maxLength } : {}), ...(input.pattern ? { pattern: input.pattern } : {}), ...(input.options?.length && !(opts.openBrandFonts && input.brandFonts) ? { enum: input.options.map((o) => o.value) } : {}) };
}


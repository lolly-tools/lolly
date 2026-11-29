// SPDX-License-Identifier: MPL-2.0
/** Read a design system's starting values without changing supplied work. */
import Ajv, { type ValidateFunction } from 'ajv';
import canonical from '../../schemas/canonical-inputs.json' with { type: 'json' };
import { inputSchema } from './input-schema.ts';
import { isFileArrayValue, isFileValue, updateInput, type InputSpec, type InputValue } from './inputs.ts';
import { TOKEN_EXT } from './token-ext.ts';
import type { ValidationIssue } from './validate.ts';

export interface ToolDefaultsReading {
  values: Record<string, InputValue>;
  issues: ValidationIssue[];
}

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const pointer = (key: string): string => key.replace(/~/g, '~0').replace(/\//g, '~1');
const root = `/$extensions/${TOKEN_EXT}/toolDefaults`;
const validators = new WeakMap<InputSpec, ValidateFunction>();
let ajv: Ajv | undefined;

function valueIssues(input: InputSpec, value: InputValue, path: string): ValidationIssue[] {
  if (input.type === 'file' && value !== null && !isFileValue(value) && !(input.multiple && isFileArrayValue(value))) {
    return [{ path, message: 'invalid file value' }];
  }
  if (input.type === 'color') {
    const rejected: InputValue = {};
    const model = [{ ...input, value: rejected, isDirty: false, control: 'text-input' as const }];
    if (updateInput(model, input.id, value)[0]!.value === rejected) return [{ path, message: `invalid ${input.type} value` }];
  }
  if (input.type === 'blocks' && Array.isArray(value)) {
    return value.flatMap((row, index) => record(row) ? (input.fields ?? []).flatMap(field =>
      Object.hasOwn(row, field.id) ? valueIssues({ ...field, type: field.type ?? 'text' } as InputSpec,
        row[field.id] as InputValue, `${path}/${index}/${pointer(field.id)}`) : []) : []);
  }
  return [];
}

/** Each invalid entry is refused independently. Per-tool values follow shared values. */
export function readToolDefaults(doc: unknown, tool: { id: string; inputs?: readonly InputSpec[] }): ToolDefaultsReading {
  const result: ToolDefaultsReading = { values: {}, issues: [] };
  const ext = record(doc) && record(doc.$extensions) ? doc.$extensions[TOKEN_EXT] : undefined;
  if (!record(ext) || !Object.hasOwn(ext, 'toolDefaults')) return result;
  const block = ext.toolDefaults;
  const refuse = (path: string, message: string): void => { result.issues.push({ path, message }); };
  if (!record(block)) { refuse(root, 'must be an object'); return result; }
  if (block.schemaVersion !== 1) { refuse(`${root}/schemaVersion`, 'must be 1'); return result; }
  for (const key of Object.keys(block)) {
    if (!['schemaVersion', 'all', 'tools'].includes(key)) refuse(`${root}/${pointer(key)}`, 'unknown property');
  }
  const inputs = new Map((tool.inputs ?? []).map(input => [input.id, input]));
  const apply = (value: unknown, path: string, shared: boolean): void => {
    if (!record(value)) { refuse(path, 'must be an object'); return; }
    for (const [id, candidate] of Object.entries(value)) {
      const at = `${path}/${pointer(id)}`;
      if (shared && !Object.hasOwn(canonical.inputs, id)) { refuse(at, 'must be a canonical input id'); continue; }
      const input = inputs.get(id);
      if (!input) { if (!shared) refuse(at, 'unknown input'); continue; }
      let validate = validators.get(input);
      if (!validate) {
        ajv ??= new Ajv({ allErrors: true, strict: false });
        // As in document validation, a font-family select is open without a host font inventory.
        validate = ajv.compile(inputSchema(input, { openBrandFonts: true }));
        validators.set(input, validate);
      }
      // Select options use their text form across the engine, including numeric options.
      const checked = input.type === 'select' && ['number', 'boolean'].includes(typeof candidate) ? String(candidate) : candidate;
      if (!validate(checked)) {
        for (const error of validate.errors ?? []) refuse(at + error.instancePath, error.message ?? 'invalid input value');
        continue;
      }
      const issues = valueIssues(input, candidate as InputValue, at);
      if (issues.length) { result.issues.push(...issues); continue; }
      // Define an own property even for unusual ids, without invoking object setters.
      Object.defineProperty(result.values, id, { value: structuredClone(candidate) as InputValue, enumerable: true, configurable: true, writable: true });
    }
  };
  if (Object.hasOwn(block, 'all')) apply(block.all, `${root}/all`, true);
  if (Object.hasOwn(block, 'tools')) {
    if (!record(block.tools)) refuse(`${root}/tools`, 'must be an object');
    else if (Object.hasOwn(block.tools, tool.id)) apply(block.tools[tool.id], `${root}/tools/${pointer(tool.id)}`, false);
  }
  return result;
}

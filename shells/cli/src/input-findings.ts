// SPDX-License-Identifier: MPL-2.0
import { validateDocument } from '../../../engine/src/document-api.ts';
import type { ToolManifest } from '../../../engine/src/loader.ts';
import type { InputSpec } from '../../../engine/src/inputs.ts';
import { inputFindingMessage, missingAssetMessage, REFUSE_TYPED_INPUTS, type DroppedAssetLike } from '@lolly-tools/node-shell/render-integrity';
import { usageError } from './exit-codes.ts';
import { isStrict, warn } from './output.ts';

function report(message: string, typed: boolean, kind: 'INPUT_INVALID' | 'ASSET_NOT_FOUND', code: string): void {
  if (typed && (isStrict() || REFUSE_TYPED_INPUTS)) throw usageError(message, kind);
  warn(code, inputFindingMessage(message, typed), 'usage');
}

function suppliedValue(input: InputSpec, value: unknown): unknown {
  if (input.type !== 'blocks' || !Array.isArray(value)) return value;
  const fields = new Map((input.fields ?? []).map(field => [field.id, field]));
  return value.map(row => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return row;
    return Object.fromEntries(Object.entries(row).flatMap(([key, item]) => {
      const field = fields.get(key);
      // Compact rows and CSV imports fill omitted cells with empty text. Hooks
      // apply field defaults to those cells; validate only supplied values.
      if (field && (item === '' || item === undefined || item === null)) return [];
      // Compact and CSV cells carry scalar text, including numbers and booleans.
      // Coerce this validation copy only, keeping the runtime's values unchanged.
      if (field?.type === 'number' && typeof item === 'string') item = Number(item);
      if (field?.type === 'boolean' && typeof item === 'string' && ['true', 'false', '1', '0'].includes(item)) {
        item = item === 'true' || item === '1';
      }
      return [[key, item]];
    }));
  });
}

/** Validate only supplied inputs, before the runtime applies defaults or hooks. */
export function checkRunInputs(manifest: ToolManifest, values: Record<string, unknown>, fromLink: (id: string) => boolean): void {
  const supplied = { ...manifest, inputs: manifest.inputs.map(input => ({ ...input, required: false })) };
  const validationValues = { ...values };
  for (const input of manifest.inputs) {
    if (Object.hasOwn(values, input.id)) validationValues[input.id] = suppliedValue(input, values[input.id]);
  }
  // A free-canvas layer list (a blocks input with `canvas`, as Design's is) carries fields the
  // manifest's list does not declare. Such a field was accepted before this check existed, so the
  // check does not report one there. In any other blocks input an undeclared field is a typing slip.
  const openRows = new Set(manifest.inputs.filter(input => input.type === 'blocks' && (input as { canvas?: unknown }).canvas).map(input => input.id));
  const findings = validateDocument({ kind: 'inputs', manifest: supplied, value: validationValues }).errors
    .filter(issue => !(issue.message === 'unknown field' && openRows.has(issue.path.split('/')[1] ?? '')));
  const typed = findings.filter(issue => !fromLink(issue.path.split('/')[1] ?? ''));
  if (typed.length) {
    const messages = typed.map(issue => {
      const path = issue.path.slice(1).replaceAll('/', '.');
      const accepted = issue.message === 'unknown input' ? `. Inputs: ${manifest.inputs.map(input => input.id).join(', ')}.` : '';
      const message = `${issue.message}${accepted}`;
      return `--${path}: ${message.endsWith('.') ? message : `${message}.`}`;
    });
    report(messages.join('\n'), true, 'INPUT_INVALID', 'INPUT_VALUE_UNKNOWN');
  }
  for (const issue of findings.filter(item => fromLink(item.path.split('/')[1] ?? ''))) {
    // Carried values retain URL mode's forgiving semantics.
    const inputId = issue.path.split('/')[1] ?? '';
    const select = manifest.inputs.find(input => input.id === inputId)?.type === 'select';
    const message = issue.message.endsWith('.') ? issue.message : `${issue.message}.`;
    warn('INPUT_VALUE_UNKNOWN', `--${issue.path.slice(1).replaceAll('/', '.')}: ${message}`, 'usage',
      select ? { id: 'input.select-value-unknown', inputId } : undefined);
  }
}

export function reportMissingAssets(assets: readonly DroppedAssetLike[], fromLink: (id: string) => boolean): void {
  const typed = assets.filter(asset => !fromLink(asset.inputId.split('.')[0]!));
  if (typed.length) report(typed.map(missingAssetMessage).join('\n'), true, 'ASSET_NOT_FOUND', 'ASSET_UNRESOLVED');
  const carried = assets.filter(asset => fromLink(asset.inputId.split('.')[0]!));
  if (carried.length) report(carried.map(missingAssetMessage).join('\n'), false, 'ASSET_NOT_FOUND', 'ASSET_UNRESOLVED');
}

// SPDX-License-Identifier: MPL-2.0
/** The terminal's explicit review and application of token mappings. */
import { readFile, stat } from 'node:fs/promises';
import { applyTokenMapping, proposeTokenMapping, readTokenMapping, type TokenMappingProposal } from '../../../engine/src/token-mapping.ts';
import { usageError } from './exit-codes.ts';
import { note } from './output.ts';

const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

async function readMapping(path: string): Promise<TokenMappingProposal> {
  if (path === '1' || !path) throw usageError('--map needs a file or suggested.', 'MISSING_FLAG_VALUE');
  try {
    if ((await stat(path)).size > 1024 * 1024) throw new Error('The token mapping exceeds 1 MB.');
    let raw: unknown = JSON.parse(await readFile(path, 'utf8'));
    if (record(raw) && Object.hasOwn(raw, 'result')) raw = raw.result;
    if (record(raw) && Object.hasOwn(raw, 'mapping')) raw = raw.mapping;
    return readTokenMapping(raw);
  } catch (error) {
    throw usageError(error instanceof Error ? error.message : String(error), 'BAD_TOKEN_MAP');
  }
}

export async function prepareSystemMapping(doc: Record<string, unknown>, flag?: string): Promise<{
  doc: Record<string, unknown>; mapping?: TokenMappingProposal;
}> {
  const proposal = proposeTokenMapping(doc);
  if (flag !== undefined) {
    const mapping = flag === 'suggested' ? proposal : await readMapping(flag);
    const edit = applyTokenMapping(doc, mapping);
    if (!edit.ok) throw usageError(edit.reasons.join('\n'), 'BAD_TOKEN_MAP');
    return { doc: edit.doc, mapping };
  }
  // The note counts the rows --map=suggested would apply. A scale is offered unkept (plan 381),
  // so it is listed in the mapping and not counted.
  const count = proposal.colourRoles.filter(row => row.keep).length + (proposal.mode === null ? 0 : 1)
    + Object.values(proposal.fonts).filter(path => path !== null).length
    + (proposal.scales ?? []).filter(scale => scale.keep).length;
  if (!count && !proposal.scales?.length) return { doc };
  if (count) note(`${count} proposed mappings. Review with --dry-run --json; apply with --map=<file> or --map=suggested.`);
  return { doc, mapping: proposal };
}

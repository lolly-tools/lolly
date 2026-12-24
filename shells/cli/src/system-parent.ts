// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly system link | update | unlink`: a design system that follows a parent.
 *
 * `link` copies a parent and remembers which one. `update` compares the parent as it is now with
 * the copy, prints what would change and, with --apply, takes the changes. A value the copy
 * changed itself is never replaced (engine/src/brand-parent.ts).
 */
import { basename, extname, resolve } from 'node:path';
import {
  activeNodeDesignSystem, createNodeDesignSystem, listNodeDesignSystems, readNodeDesignParentBase, readNodeDesignSystemTokens,
  setNodeDesignParent, writeNodeDesignSystemTokens, type NodeDesignSystem,
} from '@lolly-tools/node-shell/design-systems';
import { SHARED_FOUNDATIONS, parentUpdate, parentView, type ParentUpdate } from '../../../engine/src/brand-parent.ts';
import { withDesignSystemIdentity } from '../../../engine/src/design-system.ts';
import { emitResult } from './envelope.ts';
import { usageError } from './exit-codes.ts';
import { note, writeOut } from './output.ts';

type Flags = Record<string, string>;

const emit = async (value: unknown, human: string, json: boolean): Promise<void> => {
  if (json) await emitResult(value); else await writeOut(human);
};

/** `--follow=foundations`, or a list of token groups; absent follows everything. */
function followFlag(value: string | undefined): string[] | undefined {
  if (value === undefined || value === 'all') return undefined;
  if (value === '1') throw usageError('--follow needs a value: all, foundations, or token groups such as font,space.', 'MISSING_FLAG_VALUE');
  if (value === 'foundations') return [...SHARED_FOUNDATIONS];
  const groups = value.split(',').map(group => group.trim()).filter(Boolean);
  if (!groups.length || groups.some(group => !/^[\w-]{1,64}$/.test(group))) throw usageError('--follow takes token group names separated by commas, such as font,space.', 'BAD_FLAG_VALUE');
  return groups;
}

async function parentDoc(kind: 'system' | 'file', from: string): Promise<unknown | null> {
  if (kind === 'system') return readNodeDesignSystemTokens(from);
  const { importSystemTokens } = await import('./system.ts');
  return (await importSystemTokens(from)).doc;
}

async function link(positionals: string[], flags: Flags, json: boolean): Promise<void> {
  const from = positionals[1];
  if (!from) throw usageError('usage: lolly system link <parent-id | tokens.json | brand.lolly> [--name="Sub-brand"] [--follow=foundations]', 'MISSING_ARGUMENT');
  if (flags.name === '1') throw usageError('--name needs a value.', 'MISSING_FLAG_VALUE');
  const follow = followFlag(flags.follow);
  const known = (await listNodeDesignSystems()).systems.find(system => system.id === from);
  const kind = known ? 'system' as const : 'file' as const;
  if (!known && !/\.[a-z]+$/i.test(from)) throw usageError(`There is no design system “${from}”. Run lolly system list, or pass the parent as a file.`, 'NO_PARENT');
  const source = known ? known.id : resolve(from);
  const doc = await parentDoc(kind, source);
  if (!doc) throw usageError(`${known ? known.label : from} has no tokens to follow.`, 'NO_TOKENS');
  const parentLabel = known ? known.label : basename(source, extname(source));
  const label = flags.name || `${parentLabel} copy`;
  const record = await createNodeDesignSystem({ label, tokens: parentView(doc), source: { kind: 'manual', name: parentLabel } });
  await writeNodeDesignSystemTokens({ id: record.id, tokens: withDesignSystemIdentity(parentView(doc), { id: record.id, label }), source: record.source });
  const linked = await setNodeDesignParent(record.id, { kind, from: source, label: parentLabel, ...(follow ? { follow } : {}) }, parentView(doc));
  await emit({ system: linked }, `Made ${label}, which follows ${parentLabel}${follow ? ` for ${follow.join(', ')}` : ''}. It is active now.\nRun lolly system update when ${parentLabel} changes.\n`, json);
}

/** The changes waiting from the active system's parent. Null when it follows nothing. */
export async function pendingParentUpdate(record: NodeDesignSystem): Promise<ParentUpdate | null> {
  if (!record.parent) return null;
  const [base, local, parent] = await Promise.all([
    readNodeDesignParentBase(record), readNodeDesignSystemTokens(record.id), parentDoc(record.parent.kind, record.parent.from),
  ]);
  if (!parent) throw usageError(`${record.parent.label} cannot be read any more${record.parent.kind === 'file' ? ` at ${record.parent.from}` : ''}. Link again, or run lolly system unlink.`, 'NO_PARENT');
  if (!base || !local) throw usageError(`${record.label} lost the record of what it last took from ${record.parent.label}. Run lolly system unlink, then link again.`, 'NO_PARENT_BASE');
  return parentUpdate({ base, local, parent, follow: record.parent.follow });
}

async function update(flags: Flags, json: boolean): Promise<void> {
  const record = await activeNodeDesignSystem();
  if (!record?.parent) throw usageError(`${record ? record.label : 'No active design system'} follows no parent. Make a linked copy with lolly system link <parent-id>.`, 'NO_PARENT');
  const pending = (await pendingParentUpdate(record))!;
  const { parent } = record;
  const conflicts = pending.conflicts.map(({ location, local, incoming }) => ({ location, kept: local ?? null, parent: incoming ?? null }));
  const apply = flags.apply === '1';
  if (apply && pending.state !== 'current') {
    // The tokens go first. If the second write fails, the next update compares again and finds nothing new to take.
    await writeNodeDesignSystemTokens({ id: record.id, tokens: pending.document, source: record.source });
    await setNodeDesignParent(record.id, { kind: parent.kind, from: parent.from, label: parent.label, ...(parent.follow ? { follow: parent.follow } : {}) }, pending.base);
  }
  const count = `${pending.changes} ${pending.changes === 1 ? 'change' : 'changes'}`;
  const keeps = conflicts.length ? `${record.label} changed ${conflicts.length === 1 ? 'this value itself, so its own stays' : 'these values itself, so its own stay'}:\n${conflicts.map(c => `  ${c.location.slice(1).replaceAll('/', '.')}`).join('\n')}\n` : '';
  const human = pending.state === 'current' ? `${record.label} is up to date with ${parent.label}.\n`
    : apply ? `Took ${count} from ${parent.label}.\n${keeps}`
      : `${parent.label} has ${count} for ${record.label}.\n${keeps}Run lolly system update --apply to take ${pending.changes === 1 ? 'it' : 'them'}.\n`;
  await emit({ system: record.id, parent: { kind: parent.kind, from: parent.from, label: parent.label }, state: pending.state, changes: pending.changes, conflicts, applied: apply && pending.state !== 'current' }, human, json);
}

async function unlink(json: boolean): Promise<void> {
  const record = await activeNodeDesignSystem();
  if (!record?.parent) throw usageError(`${record ? record.label : 'No active design system'} follows no parent.`, 'NO_PARENT');
  const label = record.parent.label;
  const system = await setNodeDesignParent(record.id, null);
  await emit({ system }, `${record.label} no longer follows ${label}. Its values stay as they are.\n`, json);
}

export async function systemParentCli(positionals: string[], flags: Flags, json: boolean): Promise<void> {
  if (positionals[0] === 'link') return link(positionals, flags, json);
  if (positionals[0] === 'unlink') return unlink(json);
  return update(flags, json);
}

/** One status line about the parent, or '' for a system that follows nothing. */
export async function parentStatusLine(record: NodeDesignSystem): Promise<string> {
  if (!record.parent) return '';
  try {
    const pending = await pendingParentUpdate(record);
    return `Follows: ${record.parent.label} · ${!pending || pending.state === 'current' ? 'up to date' : `${pending.changes} ${pending.changes === 1 ? 'change' : 'changes'} to take with lolly system update --apply`}\n`;
  } catch (error) {
    note(error instanceof Error ? error.message : String(error));
    return `Follows: ${record.parent.label}\n`;
  }
}

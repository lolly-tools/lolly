// SPDX-License-Identifier: MPL-2.0
/**
 * Score the chat edit grammar (engine/src/chat-edits.ts) against command sets.
 *
 *   node scripts/score-chat-edits.ts [commands.jsonl ...] [--show]
 *
 * With no file it scores the two sets in tests/fixtures/chat-edits. A clear command
 * passes when the result is one of its accepted results. An unclear one passes when
 * nothing changes and the person is asked or told; one that needs `ask` has to ask.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { planChatEdit } from '../engine/src/chat-edits.ts';
import type { ChatAction, ChatColour, ChatInput, ChatLayer, ChatPiece, ChatPlan } from '../engine/src/chat-edits.ts';

interface Command { id: string; fixture: string; category: string; instruction: string; expect?: ChatAction[]; alt?: ChatAction[][]; expect_kind?: 'ask' | 'refuse' | 'ask_or_refuse' }
interface Documents { palette: Record<string, string>; assets: string[]; documents: Record<string, { kind: 'design' | 'tool'; layers?: ChatLayer[]; inputs?: ChatInput[]; selected?: string | null }> }

const FIXTURES = new URL('../tests/fixtures/chat-edits/', import.meta.url);
export const SETS = ['commands.jsonl', 'held-out.jsonl'].map(name => new URL(name, FIXTURES));

const docs: Documents = JSON.parse(readFileSync(new URL('documents.json', FIXTURES), 'utf8'));
const palette: ChatColour[] = Object.entries(docs.palette).map(([name, value]) => ({ name, value }));

export function piece(name: string): ChatPiece {
  const d = docs.documents[name]!;
  if (d.kind === 'tool') return { kind: 'tool', inputs: d.inputs!, palette };
  return { kind: 'design', layers: d.layers!, selected: d.selected ? [d.selected] : [], palette, assets: docs.assets.map(id => ({ id, name: id.split('/').slice(1).join(' ') })) };
}
export const readCommands = (file: string | URL): Command[] =>
  readFileSync(file, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l) as Command);

/** One comparable form: order kept only where it matters, quotation and case left out as in the model runs. */
function form(actions: readonly ChatAction[]): string {
  const norm = (v: unknown): unknown => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().replace(/\.$/, '').toLowerCase() : v);
  return JSON.stringify(actions.map(a => Object.entries(a).sort(([x], [y]) => x.localeCompare(y)).map(([k, v]) => [k, norm(v)])).sort((x, y) => JSON.stringify(x).localeCompare(JSON.stringify(y))));
}

export type Verdict = 'pass' | 'wrong' | 'asked' | 'refused' | 'unread' | 'acted' | 'silent';
/** `wrong` and `acted` changed the piece when they should not have. `unread` and `silent` changed nothing. */
export function judge(c: Command, plan: ChatPlan): Verdict {
  if (c.expect_kind) {
    if (plan.kind === 'actions') return 'acted';
    if (plan.kind === 'question') return c.expect_kind === 'refuse' ? 'asked' : 'pass';
    if (plan.kind === 'refusal') return c.expect_kind === 'ask' ? 'refused' : 'pass';
    // Another language is meant to be left alone; an English instruction has to be answered.
    return c.category === 'language' || (plan.about && c.expect_kind !== 'ask') ? 'pass' : 'silent';
  }
  if (plan.kind === 'question') return 'asked';
  if (plan.kind === 'refusal') return 'refused';
  if (plan.kind === 'none') return 'unread';
  return [c.expect!, ...(c.alt ?? [])].some(e => form(e) === form(plan.actions)) ? 'pass' : 'wrong';
}

export function score(commands: readonly Command[]) {
  const rows = commands.map(c => { const plan = planChatEdit(c.instruction, piece(c.fixture)); return { c, plan, verdict: judge(c, plan) }; });
  const clear = rows.filter(r => r.c.expect);
  const unclear = rows.filter(r => r.c.expect_kind);
  const count = (list: typeof rows, v: Verdict) => list.filter(r => r.verdict === v).length;
  return { rows, clear: { n: clear.length, passed: count(clear, 'pass'), wrong: count(clear, 'wrong'), asked: count(clear, 'asked'), refused: count(clear, 'refused'), unread: count(clear, 'unread') },
    unclear: { n: unclear.length, passed: count(unclear, 'pass'), acted: count(unclear, 'acted') } };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = process.argv.slice(2).filter(a => !a.startsWith('--'));
  for (const file of files.length ? files : SETS) {
    const { rows, clear, unclear } = score(readCommands(file));
    console.log(`${String(file).split('/').at(-1)}: clear ${clear.passed} of ${clear.n} (wrong ${clear.wrong}, asked ${clear.asked}, refused ${clear.refused}, not read ${clear.unread}); unclear ${unclear.passed} of ${unclear.n} (acted ${unclear.acted})`);
    if (process.argv.includes('--show')) for (const r of rows) if (r.verdict !== 'pass') console.log(`  ${r.verdict.padEnd(7)} ${r.c.id} ${r.c.fixture}: ${r.c.instruction}\n          ${JSON.stringify(r.plan)}`);
  }
}

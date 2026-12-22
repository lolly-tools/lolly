// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly system voice` (plan 440): how the design system writes, and a check of some text
 * against that voice.
 *
 *   lolly system voice                      the voice as Markdown (--json: the record)
 *   lolly system voice <file.txt|-> | --text="…"  [--file=<tokens.json>] [--json]
 *
 * The design system follows `system context`: `--file`, then the active terminal system,
 * then the active content profile's tokens. Every finding is a suggestion. Exit codes: 0
 * nothing to suggest (or no voice is set), 5 suggestions to review, 2 usage.
 */
import { readFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { cleanControlChars as clean } from '@lolly-tools/node-shell/verdict-report';
import { brandVoiceMarkdown, brandVoiceOf, checkBrandVoice, voiceMessage } from '../../../engine/src/brand-voice.ts';
import { designSystemOf, briefSource } from './system.ts';
import { emitResult } from './envelope.ts';
import { EXIT, usageError } from './exit-codes.ts';
import { writeOut } from './output.ts';
import { readStdin } from './run.ts';

async function textOf(path: string | undefined, flags: Record<string, string>): Promise<{ text: string; name: string } | null> {
  if (flags.text !== undefined) return { text: flags.text, name: 'text' };
  if (path === undefined) return null;
  if (path === '-') return { text: Buffer.from(await readStdin()).toString('utf8'), name: 'standard input' };
  try {
    return { text: await readFile(resolve(process.cwd(), path), 'utf8'), name: basename(path) };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw usageError(`No file at ${path}.`, 'FILE_NOT_FOUND');
    throw error;
  }
}

/** Line and column of an offset, both from 1. */
function placeOf(text: string, index: number): { line: number; column: number } {
  const lead = text.slice(0, index).split(/\r\n|\r|\n/);
  return { line: lead.length, column: [...lead.at(-1)!].length + 1 };
}

export async function voiceCli(positionals: string[], flags: Record<string, string>, json = false): Promise<number> {
  if (flags.file === '1') throw usageError('--file needs a path.', 'MISSING_FLAG_VALUE');
  const { doc, origin } = await briefSource(flags);
  if (!doc) throw usageError('No design system is available: no terminal system is active and no content profile answers. Import a system or pass --file=tokens.json.', 'NO_TOKENS');
  const reading = brandVoiceOf(doc);
  if (reading.state === 'unreadable') {
    throw usageError(`This design system's voice could not be read. ${reading.problems.slice(0, 5).map(p => `${p.pointer}: ${p.message}`).join(' ')}`, 'BAD_VOICE');
  }
  const designSystem = origin ? designSystemOf(origin) : null;
  const input = await textOf(positionals[0], flags);
  if (!input) {
    if (json) await emitResult({ voice: reading.voice, designSystem });
    else await writeOut(reading.voice ? brandVoiceMarkdown(reading.voice, 1).split('\n').map(clean).join('\n') : 'This design system has no voice yet.\n');
    return EXIT.OK;
  }
  const findings = checkBrandVoice(input.text, reading.voice).map(f => ({ ...f, message: voiceMessage(f), ...placeOf(input.text, f.index) }));
  const exit = findings.length ? EXIT.NOT_FOUND : EXIT.OK;
  if (json) { await emitResult({ input: input.name, voice: reading.state, findings, designSystem }, exit); return exit; }
  const lines = findings.map(f => `${clean(input.name)}:${f.line}:${f.column}  ${clean(f.message)}`);
  const last = reading.voice
    ? findings.length ? `${findings.length} ${findings.length === 1 ? 'suggestion' : 'suggestions'}.` : 'No suggestions.'
    : 'This design system has no voice yet, so nothing was checked.';
  await writeOut(`${[...lines, last].join('\n')}\n`);
  return exit;
}

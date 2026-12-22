// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly moments` - the passages of a recording that someone could share.
 *
 *   lolly moments talk.wav
 *   lolly moments talk.wav --limit=5 --json
 *   lolly transcribe talk.wav --json > talk.json && lolly moments talk.json --csv > rows.csv
 *
 * The ranking is the engine's recording-moments.ts, the same one Batch uses in the app,
 * so a recording gives the same moments in both. A `.json` file is read as the word list
 * `lolly transcribe --json` writes; anything else goes through that command's own path.
 *
 * `--csv` writes rows for the Quote template, so the file goes straight to `lolly batch`
 * or to Import CSV. The `name` column is left blank for a person to fill: the recording
 * does not say who is speaking.
 */
import { readFile } from 'node:fs/promises';
import { basename, extname } from 'node:path';
import type { SpeechWordTiming } from '@lolly-tools/core/host-v1';
import { guardCell, toCSV } from '../../../engine/src/batch.ts';
import { recordingMoments, type Moment } from '../../../engine/src/recording-moments.ts';
import { refuseUnknownFlags } from './args.ts';
import { EXIT, usageError } from './exit-codes.ts';
import { note, writeOut } from './output.ts';

const USAGE = 'usage: lolly moments <clip.wav|words.json> [--limit=8] [--lang=en] [--json | --csv]';

interface Words { words: SpeechWordTiming[]; lang: string }

/** Read the words out of a saved `lolly transcribe --json`, with or without its envelope. */
function parseWords(text: string, file: string): Words {
  const bad = (why: string): Error => usageError(`${file} ${why} Give a recording, or the output of \`lolly transcribe --json\`.`, 'INPUT_UNREADABLE');
  let doc: unknown;
  try { doc = JSON.parse(text); } catch { throw bad('is not JSON.'); }
  const record = (value: unknown): Record<string, unknown> => (value && typeof value === 'object' ? value as Record<string, unknown> : {});
  const outer = record(doc);
  const body = Array.isArray(outer.words) ? outer : record(outer.result);
  if (!Array.isArray(body.words)) throw bad('has no word list.');
  const words = body.words.filter((w): w is SpeechWordTiming => {
    const { text: said, start, end } = record(w);
    return typeof said === 'string' && Number.isFinite(start) && Number.isFinite(end);
  });
  if (words.length < body.words.length) throw bad('has a word without its text, start and end.');
  return { words, lang: typeof body.lang === 'string' ? body.lang : '' };
}

/** 75.4 as `1:15.4`. */
function clock(seconds: number): string {
  const tenths = Math.round(seconds * 10);
  const h = Math.floor(tenths / 36000);
  const m = Math.floor(tenths / 600) % 60;
  const s = ((tenths % 600) / 10).toFixed(1).padStart(4, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** Times as written out: to the millisecond, which is finer than the words are timed. */
const ms = (seconds: number): number => Math.round(seconds * 1000) / 1000;

function csvRows(moments: readonly Moment[], file: string): string {
  const base = basename(file, extname(file));
  const width = String(moments.length).length;
  return toCSV(['toolId', 'filename', 'quote', 'name', 'start', 'end', 'length'], moments.map((m, i) => ({
    toolId: 'quote-card',
    filename: guardCell(`${base}-${String(i + 1).padStart(Math.max(2, width), '0')}`),
    quote: guardCell(m.quote),
    start: ms(m.start),
    end: ms(m.end),
    length: ms(m.duration),
  })));
}

export async function momentsCli(file: string, flags: Record<string, string>, opts: { json: boolean; csv: boolean }): Promise<number> {
  if (!file) throw usageError(USAGE, 'MISSING_ARGUMENT');
  refuseUnknownFlags('moments', flags, ['limit', 'lang', 'csv']);
  if (opts.json && opts.csv) throw usageError('--json and --csv both write to stdout. Give one.', 'CONFLICTING_FLAGS');
  const limit = flags.limit === undefined ? undefined : Number(flags.limit);
  if (limit !== undefined && !(Number.isInteger(limit) && limit >= 1 && limit <= 50)) {
    throw usageError(`--limit must be a whole number from 1 to 50 (got "${flags.limit}").`, 'BAD_FLAG_VALUE');
  }

  let heard: Words;
  if (extname(file).toLowerCase() === '.json') {
    let text: string;
    try { text = await readFile(file, 'utf8'); } catch (e) {
      throw usageError(`Cannot read ${file} (${(e as Error).message}).`, 'INPUT_UNREADABLE');
    }
    heard = parseWords(text, file);
  } else {
    const { hearClip } = await import('./speak.ts');
    heard = await hearClip(file, flags.lang);
  }
  const lang = flags.lang ?? heard.lang;
  const moments = recordingMoments(heard.words, { ...(limit === undefined ? {} : { limit }), ...(lang ? { lang } : {}) });
  if (!moments.length) note(heard.words.length ? 'No passage is long enough to share.' : 'No speech was found.');

  // As `lolly ocr` does: nothing found is an answer, not a failure.
  const exit = moments.length ? EXIT.OK : EXIT.NOT_FOUND;
  if (opts.json) {
    const { emitResult } = await import('./envelope.ts');
    await emitResult({
      source: file,
      words: heard.words.length,
      moments: moments.map((m, i) => ({ rank: i + 1, ...m, start: ms(m.start), end: ms(m.end), duration: ms(m.duration) })),
    }, exit);
  } else if (opts.csv) {
    await writeOut(csvRows(moments, file));
  } else {
    for (const [i, m] of moments.entries()) {
      await writeOut(`${i + 1}. ${clock(m.start)} to ${clock(m.end)} (${m.duration.toFixed(1)} s)\n   ${m.quote}\n`);
    }
  }
  return exit;
}

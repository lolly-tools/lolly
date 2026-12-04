// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly music <genre|link> --out=tune.wav` - a music generator tune as a file.
 *
 * The composition is engine code (engine/src/lofi-compose.ts), so the genres, the key
 * and the tempo of a tune are answered here with no browser. The sound is Web Audio,
 * which Node does not have, so the file is rendered where the app renders one: the
 * built web shell opens the music generator on the tune's link and its own Download
 * makes the file (packages/node-shell/src/webshell-render.ts). The file is therefore
 * the file a person gets from the app, with its Content Credentials and its licence.
 *
 * A tune is its link. `lolly music jingle --seed=5` and
 * `lolly music 'https://lolly.tools/#/music?style=jingle&seed=5'` are the same tune,
 * and every other choice the studio offers (instruments, mix, ear candy) travels in the
 * link's own parameters, so a tune tuned by ear in the app renders here unchanged.
 *
 * WAV is the default: headless Chromium ships no AAC encoder, so `--format=m4a` only
 * gives M4A in a browser that has one (LOLLY_BROWSER_CHANNEL=chrome) and WAV elsewhere.
 */
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { LOFI_MOODS, lofiBarSeconds, lofiTrack, type LofiMood } from '../../../engine/src/lofi-compose.ts';
import { EXIT, usageError } from './exit-codes.ts';
import { note, warn, writeOut } from './output.ts';

export const MUSIC_USAGE =
  'usage: lolly music list | lolly music <genre|link> [--seed=N|--shuffle] [--bars=N] [--bpm=N] '
  + '[--transpose=N] [--format=wav|m4a] [--out=tune.wav] [--link] [--json]';

/** The link parameters the music generator reads (shells/web/src/lib/music-state.ts). */
const LINK_KEYS = new Set([
  'style', 'seed', 'bars', 'bpm', 'transpose', 'keys', 'lead', 'bass', 'kit', 'drums', 'texture',
  'bright', 'drive', 'tag', 'quiet', 'birds', 'waves', 'lock',
]);

export interface MusicOptions {
  seed?: string;
  shuffle?: boolean;
  bars?: string;
  bpm?: string;
  transpose?: string;
  format?: string;
  out?: string;
  link?: boolean;
  json?: boolean;
}

export interface MusicTune {
  genre: LofiMood;
  seed: number;
  bars: number;
  /** The link parameters, in the order the music generator writes them first. */
  query: string;
  link: string;
  key?: string;
  bpm: number;
  seconds: number;
}

const whole = (flag: string, raw: string, lo: number, hi: number): number => {
  const n = Number(raw);
  if (raw.trim() === '' || !Number.isInteger(n) || n < lo || n > hi) {
    throw usageError(`--${flag} needs a whole number from ${lo} to ${hi}, not "${raw}".`, 'BAD_FLAG_VALUE');
  }
  return n;
};

/** A genre id, a music link or a bare query, with the flags laid over the link. */
export function musicTune(target: string, opts: MusicOptions = {}, random: () => number = Math.random): MusicTune {
  const isQuery = target.includes('=') || target.includes('#/music');
  const q = new URLSearchParams(isQuery ? target.replace(/^[^?]*\?/, '') : '');
  if (!isQuery) q.set('style', target);
  q.delete('export');
  const style = q.get('style') ?? '';
  if (!(LOFI_MOODS as readonly string[]).includes(style)) {
    throw usageError(
      `${style ? `"${style}" is not a genre.` : 'The link has no genre (style=…).'} Run \`lolly music list\` for the genres.`,
      'UNKNOWN_GENRE',
    );
  }
  for (const key of new Set(q.keys())) {
    if (!key.includes('.') && !LINK_KEYS.has(key)) warn('MUSIC_UNKNOWN_PARAM', `"${key}" is not a music generator parameter, so it changes nothing.`);
  }
  if (opts.shuffle && opts.seed !== undefined) {
    throw usageError('--shuffle picks a seed, so it cannot go with --seed.', 'CONFLICTING_FLAGS');
  }
  if (opts.shuffle) q.set('seed', String(Math.floor(random() * 4294967296)));
  if (opts.seed !== undefined) q.set('seed', String(whole('seed', opts.seed, 0, 4294967295)));
  if (opts.bars !== undefined) q.set('bars', String(whole('bars', opts.bars, 4, 512)));
  if (opts.bpm !== undefined) q.set('bpm', String(whole('bpm', opts.bpm, 50, 220)));
  if (opts.transpose !== undefined) q.set('transpose', String(whole('transpose', opts.transpose, -6, 6)));
  const seed = whole('seed', q.get('seed') ?? '2024', 0, 4294967295);
  const bars = whole('bars', q.get('bars') ?? '64', 4, 512);
  q.set('seed', String(seed));
  q.set('bars', String(bars));
  const genre = style as LofiMood;
  const track = lofiTrack(seed, { mood: genre }, bars);
  const tune = track[0]!.tune;
  const bpm = q.has('bpm') ? whole('bpm', q.get('bpm')!, 50, 220) : tune.bpm;
  const seconds = track.reduce((sum, bar) => sum + lofiBarSeconds(bar.tune), 0) * (tune.bpm / bpm);
  const query = q.toString();
  return {
    genre, seed, bars, query,
    link: `https://lolly.tools/#/music?${query}`,
    // A transposed tune is in another key, which the music generator shows.
    ...(q.has('transpose') && Number(q.get('transpose')) !== 0 ? {} : { key: tune.key }),
    bpm,
    seconds: Math.round(seconds * 10) / 10,
  };
}

export async function musicCli(target: string, opts: MusicOptions = {}): Promise<number> {
  if (!target) throw usageError(MUSIC_USAGE, 'MISSING_ARGUMENT');
  if (target === 'list') {
    if (opts.json) {
      const { emitResult } = await import('./envelope.ts');
      await emitResult({ genres: [...LOFI_MOODS] });
    } else await writeOut(`${LOFI_MOODS.join('\n')}\n`);
    return EXIT.OK;
  }
  const format = opts.format ?? (opts.out?.toLowerCase().endsWith('.m4a') ? 'm4a' : 'wav');
  if (format !== 'wav' && format !== 'm4a') {
    throw usageError(`--format is wav or m4a, not "${opts.format}".`, 'BAD_FLAG_VALUE');
  }
  if (opts.out === '-' && opts.json) {
    throw usageError('--out=- writes the file to stdout, so --json has nowhere to go. Name a file, or drop --json.', 'CONFLICTING_FLAGS');
  }
  const tune = musicTune(target, opts);
  if (opts.link) {
    if (opts.json) {
      const { emitResult } = await import('./envelope.ts');
      await emitResult({ ...tune });
    } else await writeOut(`${tune.link}\n`);
    return EXIT.OK;
  }

  const { renderMusicViaWebShell, closeWebShell } = await import('@lolly-tools/node-shell/webshell-render');
  const { closeBrowser } = await import('@lolly-tools/node-shell/browsers');
  note(`rendering ${tune.genre}, seed ${tune.seed}, ${tune.bars} bars, about ${Math.round(tune.seconds)}s of music`);
  let output: string;
  let written: 'wav' | 'm4a';
  try {
    const file = await renderMusicViaWebShell({ query: tune.query, format });
    written = file.filename.toLowerCase().endsWith('.m4a') ? 'm4a' : 'wav';
    if (written !== format) {
      warn('MUSIC_FORMAT_FALLBACK', 'This browser has no AAC encoder, so the file is WAV. Set LOLLY_BROWSER_CHANNEL=chrome for M4A.');
    }
    // A name the caller chose keeps its stem; its extension follows what the file is.
    output = opts.out === undefined ? file.filename
      : written === format ? opts.out : opts.out.replace(/\.m4a$/i, '.wav');
    if (output === '-') await writeOut(file.bytes);
    else await writeFile(resolve(output), file.bytes);
  } finally {
    await closeBrowser();
    await closeWebShell();
  }

  if (opts.json) {
    const { emitResult } = await import('./envelope.ts');
    await emitResult({ output, format: written, ...tune });
    return EXIT.OK;
  }
  note(`${tune.key ? `${tune.key}, ` : ''}${tune.bpm} bpm${output === '-' ? '' : ` → ${output}`}`);
  return EXIT.OK;
}

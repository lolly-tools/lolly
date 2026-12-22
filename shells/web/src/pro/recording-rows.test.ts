// SPDX-License-Identifier: MPL-2.0
/**
 * A recording's kept moments as Batch rows (recording-rows.ts), and the sound a row's
 * export carries (row-audio.ts).
 *
 * Run directly:  node --test shells/web/src/pro/recording-rows.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import type { AssetRef, MediaTrimOpts } from '@lolly-tools/core/host-v1';
import { momentSpan } from '../../../../engine/src/recording-moments.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { momentCut, momentRows, recordingName, type MomentRow, type Recording, type RecordingHost } from './recording-rows.ts';
import { rowAudio, rowAudioSeconds } from './row-audio.ts';

const words = 'We cut the week to four days. Nobody asked for the fifth one back.'
  .split(' ').map((text, i) => ({ text, start: 1 + i * 0.5, end: 1.4 + i * 0.5 }));
const spans = [momentSpan(words, 0, 6)!, momentSpan(words, 7, 13)!];
const file = new File([new Uint8Array([1, 2, 3])], 'Team talk_2026.mp4', { type: 'video/mp4' });
const rec: Recording = { file, words, granularity: 'word' };

function bench() {
  const cuts: MediaTrimOpts[] = [];
  const stored = new Map<string, AssetRef>();
  const host = {
    media: { trim: async (bytes: Uint8Array, opts: MediaTrimOpts) => {
      assert.deepEqual([...bytes], [1, 2, 3]);
      cuts.push(opts);
      return { bytes: new Uint8Array([9]), mime: 'audio/wav', container: 'wav', durationBefore: 9, durationAfter: opts.end! - opts.start!, lossless: false };
    } },
    assets: {
      get: async (id: string) => stored.get(id)!,
      _uploadUserAsset: async (r: { id: string; type: string; format: string; meta: Record<string, unknown> }) => {
        stored.set(r.id, { source: 'user', id: r.id, type: 'audio', format: r.format, url: `blob:${r.id}`, meta: r.meta } as AssetRef);
      },
    },
  } as unknown as RecordingHost;
  const deps = { host, now: 7, newRow: (): MomentRow => ({ toolId: '', manifest: null, values: {} }), loadManifest: async (id: string) => ({ id } as ToolManifest) };
  return { cuts, stored, deps };
}

test('quotes are the words alone, with the sample speaker cleared', async () => {
  const { deps, cuts } = bench();
  const rows = await momentRows(rec, spans, { quotes: true, audiograms: false, credentials: true }, deps);
  assert.deepEqual(rows.map((r) => r.values), spans.map((s) => ({ quote: s.quote, name: '', role: '' })));
  assert.deepEqual(rows.map((r) => r.filename), ['Team talk_2026-01-quote', 'Team talk_2026-02-quote']);
  assert.equal(cuts.length, 0, 'no sound is cut for a picture');
});

test('an audiogram gets its own clip and captions timed from the start of that clip', async () => {
  const { deps, cuts, stored } = bench();
  const rows = await momentRows(rec, spans, { quotes: true, audiograms: true, credentials: false }, deps);
  assert.deepEqual(rows.map((r) => r.toolId), ['quote-card', 'quote-card', 'audiogram', 'audiogram']);
  assert.equal(stored.size, 2);
  const second = rows[3]!;
  assert.equal(second.format, 'mp4');
  assert.equal(second.values.title, 'Team talk 2026');
  assert.equal((second.values.audio as AssetRef).url, 'blob:user/audio/7-team-talk-2026-02.wav');
  assert.equal(cuts[1]!.audioOnly, 'wav');
  assert.equal(cuts[1]!.sourceName, file.name);
  const lead = spans[1]!.start - cuts[1]!.start!;
  assert.match(String(second.values.transcript), new RegExp(`^1\\n00:00:00,${String(Math.round(lead * 1000)).padStart(3, '0')} --> `));
  assert.equal(String(second.values.transcript).split('\n').slice(2).filter((l) => l && !/-->|^\d+$/.test(l)).join(' '), spans[1]!.quote);
});

test('a cut leaves room around the words but never takes a neighbour\'s', () => {
  const cut = momentCut(words, spans[1]!);
  assert.ok(cut.start < spans[1]!.start && cut.start >= words[6]!.end);
  assert.ok(cut.end > spans[1]!.end);
  assert.equal(momentCut(words, spans[0]!).end, words[7]!.start);
  const tight = [{ text: 'a', start: 0, end: 2 }, { text: 'b', start: 1, end: 3 }, { text: 'c', start: 2, end: 4 }];
  const overlap = momentCut(tight, momentSpan(tight, 1, 1)!);
  assert.deepEqual(overlap, { start: 1, end: 3 }, 'overlapping words never shorten the cut');
});

test('a file name loses its extension and nothing else', () => {
  assert.equal(recordingName(new File([], 'v1.2 final.wav')), 'v1.2 final');
  assert.equal(recordingName(new File([], 'memo')), 'memo');
});

test('a row\'s own sound goes with its video, from where its stage starts', async () => {
  const stage = (html: string): ParentNode => new JSDOM(html).window.document.body;
  const ref = { id: 'user/audio/a.wav', url: 'blob:old', format: 'wav' };
  const model = [{ type: 'text', value: 'x' }, { type: 'asset', assetType: 'audio', value: ref }];
  const assets = { get: async (id: string) => ({ ...ref, id, url: 'blob:live' } as unknown as AssetRef) };
  assert.deepEqual(await rowAudio(model, 'mp4', stage('<i data-audio-start="2.5"></i>'), assets), { id: ref.id, url: 'blob:old', volume: 1, start: 2.5 }, 'the version the row drew, not the current one');
  assert.equal((await rowAudio(model, 'wav', stage(''), assets))?.start, 0);
  assert.equal(await rowAudio(model, 'png', stage(''), assets), null);
  assert.equal(await rowAudio(model, 'gif', stage(''), assets), null);
  assert.equal(await rowAudio([{ type: 'asset', assetType: 'audio', value: null }], 'mp4', stage(''), assets), null);
  const bare = [{ type: 'asset', assetType: 'audio', value: { id: ref.id, format: 'wav' } }];
  assert.equal((await rowAudio(bare, 'mp4', stage(''), assets))?.url, 'blob:live', 'asked for where the row has no address');
  const missing = { get: async () => { throw new Error('gone'); } };
  assert.equal((await rowAudio(model, 'mp4', stage(''), missing))?.url, 'blob:old');
  const song = [{ type: 'asset', assetType: 'audio', value: { id: 's', url: 'x', format: 'lofi' } }];
  assert.equal(await rowAudio(song, 'mp4', stage(''), missing), null, 'a song kept as notes has no file to hand over');
});

test('only a template that runs as long as its sound takes the length of that sound', () => {
  const stage = (html: string): ParentNode => new JSDOM(html).window.document.body;
  const audio = { url: 'blob:a', volume: 1, start: 0.1 };
  const model = [{ type: 'asset', assetType: 'audio', value: { url: 'blob:a', meta: { durationMs: 500 } } }];
  assert.equal(rowAudioSeconds(model, audio, stage('<i data-clip-ms="13400"></i>')), 13.4);
  assert.equal(rowAudioSeconds(model, audio, stage('<i data-clip-ms=""></i>')), 0.4, 'a sound too short to draw');
  assert.equal(rowAudioSeconds(model, audio, stage('<i></i>')), 0, 'a music bed never sets the length');
});

test('a failed write leaves no clip behind', async () => {
  const { deps, stored } = bench();
  const upload = deps.host.assets._uploadUserAsset!;
  deps.host.assets._deleteUserAsset = async (id) => { stored.delete(id); };
  deps.host.assets._uploadUserAsset = async (r) => { if (stored.size) throw new Error('Storage is full.'); await upload(r); };
  await assert.rejects(momentRows(rec, spans, { quotes: false, audiograms: true, credentials: false }, deps), /Storage is full/);
  assert.equal(stored.size, 0);
});

test('a recording closed while it is cut writes nothing', async () => {
  const { deps, stored, cuts } = bench();
  await assert.rejects(momentRows(rec, spans, { quotes: false, audiograms: true, credentials: false }, { ...deps, live: () => cuts.length < 2 }), { name: 'AbortError' });
  assert.equal(cuts.length, 2);
  assert.equal(stored.size, 0);
});

test('Import CSV takes off the mark that keeps a spreadsheet from running a quote', async () => {
  const { csvToBatch } = await import('./io.ts');
  const manifest = { id: 'quote-card', inputs: [{ id: 'quote', type: 'longtext' }] } as unknown as ToolManifest;
  const { rows } = await csvToBatch(`toolId,filename,quote\r\nquote-card,'-talk-01,'=1+1\r\nquote-card,talk-02,'tis fine\r\n`,
    { getTool: async () => ({ manifest }), makeRow: () => ({ values: {} }) as never });
  const read = rows as unknown as MomentRow[];
  assert.deepEqual(read.map((r) => [r.filename, r.values.quote]), [['-talk-01', '=1+1'], ['talk-02', "'tis fine"]]);
});

test('rows that hold only a source file are added to, not replaced', () => {
  const source = readFileSync(new URL('./index.ts', import.meta.url), 'utf8');
  assert.match(source, /hasRows = \(\): boolean => state\.rows\.some\(row => row\.toolId \|\| row\.sourceAssetId\)/);
  assert.equal(source.match(/hasRows\(\)/g)?.length, 2, 'Import CSV and a recording ask the same question');
});

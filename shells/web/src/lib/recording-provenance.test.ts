// SPDX-License-Identifier: MPL-2.0
/**
 * recording-provenance.ts, read back from the bytes of real cuts: media-trim.ts cuts a
 * real WAV, the export bridge signs the clip, and the engine's verifier reads the result.
 *
 * NOT PROVEN HERE: an Audiogram's MP4, which needs a browser's encoder. The last test
 * signs a file with the ingredient the runtime builds from the clip's stored credential.
 *
 * Run directly:  node --import ./tests/css-stub.mjs --test shells/web/src/lib/recording-provenance.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { packWav, parseWav } from '@lolly/engine';
import { embedC2pa, GENERATED_SOURCE_TYPE } from '../../../../engine/src/c2pa.ts';
import { extractC2paStore, prepareC2paIngredientFromStore, verifyC2pa } from '../../../../engine/src/c2pa-verify.ts';
import { momentSpan } from '../../../../engine/src/recording-moments.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { trimMedia } from '../bridge/media-trim.ts';
import { momentRows, type MomentRow, type RecordingHost } from '../pro/recording-rows.ts';
import { recordingNoteLine, recordingRecordLines, recordingsOfAsset } from './recording-provenance.ts';
import { recordedSourceNames } from './tune-provenance.ts';

const RATE = 8000;
const plain = packWav({ channels: [Float32Array.from({ length: RATE * 10 }, (_, i) => Math.sin(i / 7) * 0.4)], sampleRate: RATE });
const words = 'We cut the week to four days. Nobody asked for the fifth one back.'
  .split(' ').map((text, i) => ({ text, start: 1 + i * 0.5, end: 1.4 + i * 0.5 }));
const sha = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex');
const generatorInfo = { name: 'Recorder', version: '1' };

/** Cut one Audiogram's clip from a recording and return the bytes that were stored. */
async function cut(bytes: Uint8Array, credentials = true): Promise<Uint8Array> {
  const stored = new Map<string, Blob>();
  const host = {
    media: { trim: trimMedia },
    profile: { get: async () => ({ firstname: 'Ada', lastname: 'Private', useDetails: false }) },
    assets: {
      get: async (id: string) => ({ id, url: `blob:${id}` } as AssetRef),
      _uploadUserAsset: async (r: { id: string; blob: Blob }) => { stored.set(r.id, r.blob); },
    },
  } as unknown as RecordingHost;
  const file = new File([bytes as BlobPart], 'Team talk.wav', { type: 'audio/wav' });
  await momentRows({ file, words, granularity: 'word' }, [momentSpan(words, 7, 13)!], { quotes: false, audiograms: true, credentials }, {
    host, newRow: (): MomentRow => ({ toolId: '', manifest: null, values: {} }), loadManifest: async (id) => ({ id } as ToolManifest),
  });
  assert.equal(stored.size, 1);
  return new Uint8Array(await [...stored.values()][0]!.arrayBuffer());
}

test('a clip opens its recording, states the cut and still plays', async () => {
  const clip = await cut(plain);
  const report = await verifyC2pa(clip);
  assert.equal(report.state, 'valid', JSON.stringify(report.checks));
  assert.deepEqual(report.history!.map((h) => h.action), ['c2pa.opened', 'c2pa.edited']);
  assert.match(String(report.history![1]!.description), /^Cut from Team talk\.wav, 4\.4 s to 8\.1 s$/);
  assert.equal(report.ingredients!.length, 1);
  const [source] = report.ingredients!;
  assert.deepEqual({ title: source!.title, relationship: source!.relationship, instanceId: source!.instanceId, description: source!.description, type: source!.digitalSourceType },
    { title: 'Team talk.wav', relationship: 'parentOf', instanceId: `sha256:${sha(plain)}`, description: undefined, type: undefined }, 'an unknown origin is left unstated');
  assert.equal(report.aiGenerated, undefined);
  const { channels, sampleRate } = parseWav(clip);
  assert.ok(Math.abs(channels[0]!.length / sampleRate - 3.7) < 0.05);
  const bare = parseWav(await cut(plain, false));
  assert.deepEqual(channels[0], bare.channels[0], 'the sound is the same with or without a credential');
});

test('nothing said in the recording, and no name, is in the clip', async () => {
  const text = Buffer.from(await cut(plain)).toString('latin1');
  for (const secret of ['Nobody', 'fifth', 'Ada', 'Private', 'user/audio', 'transcript']) assert.equal(text.includes(secret), false, secret);
});

test('unticked, a clip has no credential', async () => {
  assert.equal((await verifyC2pa(await cut(plain, false))).found, false);
});

test('a recording\'s own credential travels whole, AI origin included', async () => {
  const signed = await embedC2pa(plain, 'wav', { title: 'Made voice', claimGenerator: 'Recorder', generatorInfo,
    actions: [{ action: 'c2pa.created', digitalSourceType: GENERATED_SOURCE_TYPE }] });
  const report = await verifyC2pa(await cut(signed));
  assert.equal(report.state, 'valid', JSON.stringify(report.checks));
  assert.equal(report.ingredients![0]!.credentialed, true);
  assert.equal(report.ingredients![0]!.title, 'Made voice');
  assert.ok(report.aiGenerated);
  assert.equal((report.history!.at(-1)!.parameters as Map<string, unknown>).get('sha256'), sha(signed), 'the digest is kept with the cut');
});

test('an expired credential is still the recording\'s own', async () => {
  const old = await embedC2pa(plain, 'wav', { title: 'Old', claimGenerator: 'Recorder', generatorInfo,
    dates: { notBefore: new Date('2020-01-01'), notAfter: new Date('2020-02-01') } });
  assert.equal((await verifyC2pa(await cut(old))).ingredients![0]!.credentialed, true);
});

test('a credential that does not check out is reported, never passed on', async () => {
  const signed = await embedC2pa(plain, 'wav', { title: 'Changed', claimGenerator: 'Recorder', generatorInfo });
  signed[2000]! ^= 0xff;
  assert.equal((await verifyC2pa(signed)).state, 'invalid');
  const report = await verifyC2pa(await cut(signed));
  assert.equal(report.state, 'valid');
  assert.equal(report.ingredients!.length, 1);
  assert.equal(report.ingredients![0]!.credentialed, false);
  assert.match(report.ingredients![0]!.description!, /did not pass the check/);
});

test('no clip is stored when its credential cannot be written', async () => {
  let stored = 0;
  const host = {
    media: { trim: async () => ({ bytes: new Uint8Array([1]), mime: 'audio/wav', durationAfter: 1 }) },
    assets: { get: async () => null, _uploadUserAsset: async () => { stored++; } },
  } as unknown as RecordingHost;
  await assert.rejects(momentRows({ file: new File([plain as BlobPart], 'a.wav'), words, granularity: 'word' }, [momentSpan(words, 0, 6)!],
    { quotes: false, audiograms: true, credentials: true },
    { host, newRow: (): MomentRow => ({ toolId: '', manifest: null, values: {} }), loadManifest: async (id) => ({ id } as ToolManifest) }), /could not be added/);
  assert.equal(stored, 0);
});

test('the export sheet names the recording from the clip, and the file is read for it after', async () => {
  const held = extractC2paStore(await cut(plain))!;
  const host = { assets: { credential: async (id: string) => (id === 'clip' ? held : null) } };
  const names = await recordingsOfAsset(host, 'clip');
  assert.deepEqual(names, ['Team talk.wav']);
  assert.deepEqual(await recordingsOfAsset(host, 'other'), []);
  assert.equal(recordingNoteLine(names), 'Content Credentials will record “Team talk.wav” as a source.');
  const out = await embedC2pa(plain, 'wav', { title: 'Audiogram', claimGenerator: 'Lolly', generatorInfo,
    ingredients: [{ ...prepareC2paIngredientFromStore(held.store, held.format)!, relationship: 'componentOf' }] });
  const recorded = await recordedSourceNames(new Blob([out as BlobPart]));
  assert.deepEqual(recorded, { tunes: [], recordings: names });
  assert.deepEqual(recordingRecordLines(names, recorded!.recordings), { found: 'Content Credentials record “Team talk.wav” as a source.', missing: null });
  assert.deepEqual(recordingRecordLines(names, []).missing, 'Content Credentials do not record “Team talk.wav”.');
});

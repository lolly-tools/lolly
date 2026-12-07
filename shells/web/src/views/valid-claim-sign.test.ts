// SPDX-License-Identifier: MPL-2.0
/**
 * Signing from Verify's credentials panel (views/valid-claim-sign.ts): what one
 * claim asks the signer to write, and a batch that signs several files into one zip.
 *
 * Run directly: node --import ./tests/css-stub.mjs --test shells/web/src/views/valid-claim-sign.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unzipSync } from 'fflate';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { CLAIM_BATCH_ZIP, batchEntryNames, claimBatchZip, claimFormatFor, claimSignOpts, signClaim, signClaimBatch, type ClaimDetails } from './valid-claim-sign.ts';

const details = (over: Partial<ClaimDetails> = {}): ClaimDetails => ({
  author: '', contact: '', copyright: '', licence: '', basis: '', title: '', durable: false, ...over,
});

interface Call { bytes: Uint8Array; format: string; opts: Record<string, unknown> }

/** A host whose signer appends one byte and records what the caller asked for. */
function fakeHost(over: { failOn?: string; imprint?: boolean } = {}): { host: HostV1; signs: Call[]; imprints: Array<{ format: string; durable: unknown }> } {
  const signs: Call[] = [];
  const imprints: Array<{ format: string; durable: unknown }> = [];
  const host = {
    c2pa: {
      readIngredients: async (bytes: Uint8Array) => (bytes[0] === 9 ? [{ label: 'earlier' }] : []),
      sign: async (bytes: Uint8Array, format: string, opts: Record<string, unknown>) => {
        if (over.failOn && format === over.failOn) throw new Error('The signer refused this file.');
        signs.push({ bytes, format, opts });
        return Uint8Array.from([...bytes, 255]);
      },
    },
    export: over.imprint === false ? {} : {
      imprint: async (bytes: Uint8Array, format: string, opts: { durable?: boolean }) => {
        imprints.push({ format, durable: opts.durable });
        return Uint8Array.from([...bytes, 7]);
      },
    },
  } as unknown as HostV1;
  return { host, signs, imprints };
}

test('the title is written as the manifest title, and only when it was filled in', () => {
  assert.equal(claimSignOpts(details({ title: '  Harbour at dawn ' }), false, []).title, 'Harbour at dawn');
  assert.ok(!('title' in claimSignOpts(details(), false, [])), 'a blank title writes nothing');
});

test('a claim writes what the person filled in and nothing else', () => {
  const opts = claimSignOpts(details({
    author: 'Ana Ruiz', contact: 'ana@example.com, example.com', copyright: '© 2026 Ana Ruiz',
    licence: 'All rights reserved', basis: 'author',
  }), true, [{ label: 'earlier' }]) as Record<string, unknown>;
  assert.deepEqual(opts.author, { name: 'Ana Ruiz', email: 'ana@example.com', url: 'example.com' });
  assert.equal(opts.rights, '© 2026 Ana Ruiz · All rights reserved');
  assert.match(String(opts.description), /asserts they created this work/);
  assert.equal(opts.action, 'imported');
  assert.equal(opts.imprinted, true);
  assert.deepEqual(opts.ingredients, [{ label: 'earlier' }]);

  const bare = claimSignOpts(details(), false, []) as Record<string, unknown>;
  assert.deepEqual(Object.keys(bare).sort(), ['action', 'imprinted'], 'empty fields add no author, rights, title or description');
});

test('one file: the chain is read first, a raster is imprinted, and the durable mark follows the choice', async () => {
  const { host, signs, imprints } = fakeHost();
  const png = claimFormatFor('png', 'a.png')!;
  const out = await signClaim(host, Uint8Array.from([9, 1]), png, details({ author: 'Ana', title: 'One' }));
  assert.deepEqual([...out], [9, 1, 7, 255], 'imprinted, then signed');
  assert.deepEqual(imprints, [{ format: 'png', durable: false }], 'no durable mark unless asked for');
  assert.deepEqual(signs[0]!.opts.ingredients, [{ label: 'earlier' }]);
  assert.equal(signs[0]!.opts.imprinted, true);

  await signClaim(host, Uint8Array.from([1]), png, details({ durable: true }));
  assert.equal(imprints[1]!.durable, true);

  const pdf = claimFormatFor('pdf', 'a.pdf')!;
  await signClaim(host, Uint8Array.from([1]), pdf, details({ durable: true }));
  assert.equal(imprints.length, 2, 'a PDF takes no pixel mark');
  assert.equal(signs[2]!.opts.imprinted, false);
});

test('a batch gives every file what the single path gives one file', async () => {
  const d = details({ author: 'Ana', copyright: '© 2026 Ana', licence: 'All rights reserved', title: 'Set', basis: 'author' });
  const single = fakeHost();
  await signClaim(single.host, Uint8Array.from([1]), claimFormatFor('jpg', 'a.jpg')!, d);
  const batch = fakeHost();
  await signClaimBatch(batch.host, [
    { name: 'a.jpg', format: claimFormatFor('jpg', 'a.jpg'), bytes: async () => Uint8Array.from([1]) },
    { name: 'b.pdf', format: claimFormatFor('pdf', 'b.pdf'), bytes: async () => Uint8Array.from([2]) },
  ], d);
  assert.deepEqual(batch.signs[0]!.opts, single.signs[0]!.opts);
  assert.deepEqual({ ...batch.signs[1]!.opts, imprinted: true }, single.signs[0]!.opts, 'the PDF differs only in taking no pixel mark');
  assert.deepEqual(batch.imprints, single.imprints);
});

test('a batch keeps each file name, tells two files with one name apart, and zips them', async () => {
  const { host } = fakeHost({ imprint: false });
  const file = (name: string, byte: number) => ({ name, format: claimFormatFor(null, name), bytes: async () => Uint8Array.from([byte]) });
  const { entries, failures } = await signClaimBatch(host, [file('photo.jpg', 1), file('report.pdf', 2), file('photo.jpg', 3)], details({ author: 'Ana' }));
  assert.deepEqual(failures, []);
  assert.deepEqual(entries.map((e) => e.name), ['photo.jpg', 'report.pdf', 'photo-2.jpg']);
  const unzipped = unzipSync(claimBatchZip(entries));
  assert.deepEqual(Object.keys(unzipped).sort(), ['photo-2.jpg', 'photo.jpg', 'report.pdf']);
  assert.deepEqual([...unzipped['photo.jpg']!], [1, 255]);
  assert.deepEqual([...unzipped['photo-2.jpg']!], [3, 255]);
  assert.equal(CLAIM_BATCH_ZIP, 'signed-files.zip');
});

test('a file that fails is reported by name and the others are still delivered', async () => {
  const { host } = fakeHost({ failOn: 'pdf', imprint: false });
  const { entries, failures } = await signClaimBatch(host, [
    { name: 'a.png', format: claimFormatFor('png', 'a.png'), bytes: async () => Uint8Array.from([1]) },
    { name: 'b.pdf', format: claimFormatFor('pdf', 'b.pdf'), bytes: async () => Uint8Array.from([2]) },
    { name: 'c.txt', format: claimFormatFor(null, 'c.txt'), bytes: async () => Uint8Array.from([3]) },
    { name: 'd.wav', format: claimFormatFor('wav', 'd.wav'), bytes: async () => { throw new Error('File is too large to sign here.'); } },
    { name: 'e.mp3', format: claimFormatFor('mp3', 'e.mp3'), bytes: async () => Uint8Array.from([5]) },
  ], details({ author: 'Ana' }));
  assert.deepEqual(entries.map((e) => e.name), ['a.png', 'e.mp3']);
  assert.deepEqual(failures, [
    { name: 'b.pdf', reason: 'The signer refused this file.' },
    { name: 'c.txt', reason: 'This format cannot carry a credential.' },
    { name: 'd.wav', reason: 'File is too large to sign here.' },
  ]);
  assert.deepEqual(Object.keys(unzipSync(claimBatchZip(entries))).sort(), ['a.png', 'e.mp3'], 'an unsigned file is never in the zip');
});

test('names never collide, even when a numbered name is already taken', () => {
  assert.deepEqual(batchEntryNames(['a.png', 'a.png', 'a-2.png', '', 'noext', 'noext']), ['a.png', 'a-2.png', 'a-2-2.png', 'file-4', 'noext', 'noext-2']);
});

test('the formats that can carry a credential are the ones the Claim tool took', () => {
  for (const name of ['a.jpg', 'a.jpeg', 'a.png', 'a.webp', 'a.avif', 'a.tif', 'a.gif', 'a.svg', 'a.pdf', 'a.mp4', 'a.mov', 'a.webm', 'a.m4a', 'a.mp3', 'a.wav']) {
    assert.ok(claimFormatFor(null, name), name);
  }
  assert.equal(claimFormatFor(null, 'a.docx'), null);
  assert.deepEqual(['a.jpg', 'a.png', 'a.webp', 'a.avif'].map((n) => claimFormatFor(null, n)!.raster), [true, true, true, false]);
});

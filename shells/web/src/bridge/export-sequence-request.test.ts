// SPDX-License-Identifier: MPL-2.0
/**
 * How long a movie runs when nobody gave a length.
 *
 * Run with:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/bridge/export-sequence-request.test.ts
 *
 * A link, the command line and the MCP server pass a duration only when the person did.
 * The renderers then recorded five seconds, so a mascot's three second loop was cut in
 * the middle of its second pass. The request now takes the length the piece states.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createExportAPI, __setDomToImageForTest } from './export.ts';
import type { ExportOpts, WebHost } from './export-shared.ts';
import { sequenceExportRequest } from './export-sequence-request.ts';

/** A stage that states `ms`, or states nothing. */
const stage = (ms: number | null): Element => ({
  matches: (selector: string) => ms != null && selector === '[data-clip-ms]',
  querySelector: () => null, querySelectorAll: () => [],
  getAttribute: (name: string) => (name === 'data-clip-ms' && ms != null ? String(ms) : null),
}) as unknown as Element;
const durationOf = (format: string, opts: ExportOpts, node = stage(3000), timed = false): number | undefined =>
  sequenceExportRequest(node, format, opts, timed).opts.duration;

test('a movie runs for the length the piece states', () => {
  for (const format of ['mp4', 'webm', 'gif', 'apng', 'webp-anim', 'svg-anim']) assert.equal(durationOf(format, {}), 3, format);
});

test('a length that was given always wins', () => {
  assert.equal(durationOf('mp4', { duration: 2 }), 2, 'the panel, or a tool hook');
  assert.equal(durationOf('mp4', { duration: 8, durationUserSet: true }), 8, '--seconds=8');
});

test('a piece that states no length keeps the default of the renderer', () => {
  assert.equal(durationOf('mp4', {}, stage(null)), undefined);
});

test('stills, sound and timed compositions are left alone', () => {
  for (const format of ['png', 'jpg', 'pdf', 'svg']) assert.equal(durationOf(format, {}), undefined, format);
  for (const format of ['wav', 'mp3', 'm4a']) assert.equal(durationOf(format, {}), undefined, `${format}: no duration means to the end of the sound`);
  assert.equal(durationOf('mp4', {}, stage(3000), true), undefined, 'a Sequence takes its length from its timeline');
});

test('the options of the caller are not changed', () => {
  const opts: ExportOpts = {};
  sequenceExportRequest(stage(3000), 'mp4', opts, false);
  assert.deepEqual(opts, {});
});

// A 1x1 PNG, the frame every capture of the case below hands to the APNG writer.
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

test('an animated PNG of a one second loop holds one second of frames', async () => {
  const canvas = {
    width: 1, height: 1, getContext: () => ({ clearRect: () => {}, drawImage: () => {} }),
    toBlob: (done: (blob: Blob) => void) => done(new Blob([PIXEL], { type: 'image/png' })),
  };
  __setDomToImageForTest({ toCanvas: () => canvas });
  const g = globalThis as Record<string, unknown>;
  const saved = { document: g.document, window: g.window, MutationObserver: g.MutationObserver };
  Object.assign(g, { document: { fonts: { ready: Promise.resolve() }, createElement: () => canvas }, window: {}, MutationObserver: undefined });
  const node = Object.assign(stage(1000), { getBoundingClientRect: () => ({ width: 1, height: 1, x: 0, y: 0, top: 0, left: 0, right: 1, bottom: 1 }) });
  const frames = async (opts: ExportOpts): Promise<number> => {
    const blob = await createExportAPI({ log: () => {} } as unknown as WebHost).render(node, 'apng', { width: 1, height: 1, wait: 0, ...opts });
    return Buffer.from(await blob.arrayBuffer()).toString('latin1').split('fcTL').length - 1;
  };
  try {
    assert.equal(await frames({}), 15, 'fifteen frames a second, for the second the piece states');
    assert.equal(await frames({ duration: 2, durationUserSet: true }), 30, 'and for as long as somebody asked, when they did');
  } finally {
    __setDomToImageForTest(null);
    Object.assign(g, saved);
  }
});

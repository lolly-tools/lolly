// SPDX-License-Identifier: MPL-2.0
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { ASK_LIMIT, importToLibrary, type LibraryHost, type LibraryIngest } from './library-import.ts';
import { cancelJob, jobsSnapshot } from './jobs.ts';
import { droppedFiles, folderOf } from './dropped-files.ts';
import type { PickerHost } from '../views/picker.ts';

Object.assign(globalThis, { document: new JSDOM('').window.document, requestAnimationFrame: (run: () => void) => setTimeout(run, 0) });

const file = (name: string, body = name): File => new File([body], name);
let stored: Array<{ name: string; batch?: boolean }>;
let metas: Map<string, Record<string, unknown>>;
let onStore: (f: File) => void;

const host = {
  log() {},
  assets: {
    get: async (id: string) => ({ id, meta: metas.get(id) ?? {} }),
    _updateUserAssetMeta: async (id: string, meta: Record<string, unknown>) => { metas.set(id, meta); },
  },
} as unknown as PickerHost;
const ingest = {
  async storeUserUpload(_host: unknown, f: File, o: { batch?: boolean }) {
    onStore(f);
    stored.push({ name: f.name, batch: o.batch });
    return { id: `user/upload/${f.name}` };
  },
  isPdfUpload: () => false,
  isPptxUpload: () => false,
} as unknown as LibraryIngest<LibraryHost>;

beforeEach(() => { stored = []; metas = new Map(); onStore = () => {}; });

/** A dropped folder, as the browser's entry API hands it over: at most 100 rows a read. */
function folder(name: string, children: unknown[]): unknown {
  return { name, isDirectory: true, isFile: false, createReader: () => {
    let at = 0;
    return { readEntries: (ok: (rows: unknown[]) => void) => { ok(children.slice(at, at + 100)); at += 100; } };
  } };
}
const entry = (f: File): unknown => ({ name: f.name, isFile: true, isDirectory: false, file: (ok: (f: File) => void) => ok(f) });
const drop = (entries: unknown[], files: File[] = []): DataTransfer =>
  ({ files, items: entries.map(e => ({ webkitGetAsEntry: () => e })) }) as unknown as DataTransfer;

test('a dropped folder gives every file inside, past the first hundred, without system files', async () => {
  const many = Array.from({ length: 230 }, (_, i) => entry(file(`p${i}.jpg`)));
  const got = await droppedFiles(drop([folder('Trip', [...many, entry(file('.DS_Store')), folder('Raw', [entry(file('a.dng')), entry(file('a.xmp'))])])]));
  assert.equal(got.folder, true);
  assert.equal(got.files.length, 231);
  assert.equal(folderOf(got.files[0]!), 'Trip');
  assert.equal(folderOf(got.files.at(-1)!), 'Raw');
});

test('plain files pass through untouched', async () => {
  const f = file('a.png');
  assert.deepEqual(await droppedFiles(drop([entry(f)], [f])), { files: [f], folder: false });
});

test('a few files are asked about, and backing out of one skips only that one', async () => {
  const r = await importToLibrary(host, ingest, [file('a.png'), file('b.png')], { prepare: async f => (f.name === 'a.png' ? null : f) });
  assert.deepEqual(r, { ids: ['user/upload/b.png'], failed: 0, stopped: false });
  assert.equal(stored[0]!.batch, false);
});

test('many files ask nothing, report one job, and one bad file does not end the import', async () => {
  onStore = f => { if (f.name === '3.png') throw new Error('unreadable'); };
  const files = Array.from({ length: ASK_LIMIT + 3 }, (_, i) => file(`${i}.png`));
  const r = await importToLibrary(host, ingest, files, { prepare: () => { throw new Error('asked'); } });
  assert.equal(r.ids.length, files.length - 1);
  assert.equal(r.failed, 1);
  assert.ok(stored.every(s => s.batch));
  assert.equal(jobsSnapshot().filter(j => j.title === 'Adding files').length, 1);
});

test('stopping the job keeps what is in and adds no more', async () => {
  onStore = f => { if (f.name === '2.png') cancelJob(jobsSnapshot().find(j => j.status === 'running')!.id); };
  const r = await importToLibrary(host, ingest, Array.from({ length: 20 }, (_, i) => file(`${i}.png`)));
  assert.equal(r.stopped, true);
  assert.equal(r.ids.length, 3);
});

test('a full library ends the import at once', async () => {
  onStore = f => { if (f.name === '1.png') throw Object.assign(new Error('Full'), { code: 'STORAGE_FULL' }); };
  const r = await importToLibrary(host, ingest, Array.from({ length: 9 }, (_, i) => file(`${i}.png`)));
  assert.equal(r.ids.length, 1);
  assert.equal(r.failed, 1);
});

test('the folder name becomes a tag and joins the tags already there', async () => {
  metas.set('user/upload/a.png', { name: 'a', tags: ['blue'] });
  const { files } = await droppedFiles(drop([folder('Trip', [entry(file('a.png'))])]));
  await importToLibrary(host, ingest, files);
  assert.deepEqual(metas.get('user/upload/a.png'), { name: 'a', tags: ['blue', 'Trip'] });
});

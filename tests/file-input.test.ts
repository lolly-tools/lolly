// SPDX-License-Identifier: MPL-2.0
/**
 * Contract tests for the `file` input type + the transform output path
 * (host.export.file / the exportFile hook / runtime.exportFile) and the
 * on-device utility guarantees - the Phase-0 infra for content-transform tools.
 *
 * Run with: node --test tests/file-input.test.ts
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildInputModel, updateInput } from '../engine/src/inputs.ts';
import { parseUrlState, serializeUrlState } from '../engine/src/url-mode.ts';
import { validateManifest } from '../engine/src/validate.ts';
import { createRuntime } from '../engine/src/runtime.ts';

const FILE_MANIFEST: any = { inputs: [{ id: 'photo', type: 'file', accept: ['image/jpeg'] }] };
const fileRef = (over: Record<string, any> = {}): any => ({ __file: true, name: 'a.jpg', mime: 'image/jpeg', size: 3, bytes: new Uint8Array([1, 2, 3]), url: null, ...over });

// ─── input model ──────────────────────────────────────────────────────────────

test('file input: default value is null, control is file-picker', () => {
  const [m] = buildInputModel(FILE_MANIFEST) as any;
  assert.equal(m.value, null);
  assert.equal(m.control, 'file-picker');
  assert.equal(m.isDirty, false);
});

test('file input: a loaded FileRef in initial state is kept; an unresolved/junk ref is dropped to null', () => {
  const loaded = (buildInputModel(FILE_MANIFEST, { initial: { photo: fileRef() } }) as any)[0];
  assert.equal(loaded.value.name, 'a.jpg');
  assert.ok(loaded.value.bytes instanceof Uint8Array);

  // A {__file, path} ref with no bytes (web-side stray URL param) → blank.
  const unresolved = (buildInputModel(FILE_MANIFEST, { initial: { photo: { __file: true, path: './x.jpg', _unresolved: true } } }) as any)[0];
  assert.equal(unresolved.value, null);

  // A stray string → blank.
  const stray = (buildInputModel(FILE_MANIFEST, { initial: { photo: 'whatever' } }) as any)[0];
  assert.equal(stray.value, null);
});

test('file input: constrain accepts a FileRef or null, rejects anything else', () => {
  const model = buildInputModel(FILE_MANIFEST, { initial: { photo: fileRef() } });
  // A new FileRef replaces it.
  const replaced = updateInput(model, 'photo', fileRef({ name: 'b.png' })) as any;
  assert.equal(replaced[0].value.name, 'b.png');
  // null clears it.
  assert.equal((updateInput(model, 'photo', null) as any)[0].value, null);
  // A garbage string is ignored - the prior value stays.
  assert.equal((updateInput(model, 'photo', 'nope') as any)[0].value.name, 'a.jpg');
});

// ─── url-mode ─────────────────────────────────────────────────────────────────

test('url-mode: a file param parses to an unresolved path-ref (CLI loads the bytes)', () => {
  const { values } = parseUrlState('photo=./pic.jpg', FILE_MANIFEST);
  assert.deepEqual(values.photo, { __file: true, path: './pic.jpg', _unresolved: true });
});

test('url-mode: a file input is never serialised (binary has no URL form)', () => {
  const model = buildInputModel(FILE_MANIFEST, { initial: { photo: fileRef() } });
  const qs = serializeUrlState(model);
  assert.equal(new URLSearchParams(qs).has('photo'), false);
});

// ─── schema / validation ──────────────────────────────────────────────────────

test('validate: a file input + privacy:on-device + exportFile hook is well-formed', () => {
  const manifest = {
    id: 'util-x', name: 'U', version: '1.0.0', engineVersion: '^1.0.0', status: 'official',
    privacy: 'on-device',
    render: { width: 1, height: 1, formats: ['jpg'], export: false, actions: [] },
    hooks: { exportFile: true },
    inputs: [{ id: 'photo', type: 'file', accept: ['image/jpeg', '.png'], maxSize: 1000 }],
  };
  const { valid, errors } = validateManifest(manifest);
  assert.equal(valid, true, JSON.stringify(errors));
});

// ─── runtime.exportFile (transform output path) ────────────────────────────────

function toolWith({ manifest, hooksSource, template = '' }: { manifest: any; hooksSource?: string; template?: string }): any {
  return { manifest, hooksSource, template };
}
const BARE_HOST: any = { version: '1', profile: { get: async () => ({}) }, log: () => {} };

test('runtime.exportFile: runs the exportFile hook and returns its bytes; hasExportFile reflects the manifest', async () => {
  const tool = toolWith({
    manifest: {
      id: 't', name: 'T', version: '1.0.0', engineVersion: '^1.0.0', status: 'official',
      render: { width: 1, height: 1, formats: ['jpg'] },
      hooks: { exportFile: true },
      inputs: [{ id: 'photo', type: 'file' }],
    },
    hooksSource: `function exportFile({ model }) {
      const f = Object.fromEntries(model.map(i => [i.id, i.value])).photo;
      const out = f.bytes.map(b => b + 1);
      return { bytes: out, mime: 'image/jpeg', filename: 'out.jpg' };
    }`,
  });
  const rt = await createRuntime(tool, BARE_HOST, { photo: fileRef() });
  assert.equal(rt.hasExportFile, true);
  const res = await rt.exportFile() as any;
  assert.deepEqual(Array.from(res.bytes), [2, 3, 4]);
  assert.equal(res.mime, 'image/jpeg');
  assert.equal(res.filename, 'out.jpg');
});

test('runtime.exportFile: a tool without the hook reports hasExportFile=false and throws if called', async () => {
  const tool = toolWith({
    manifest: {
      id: 't2', name: 'T2', version: '1.0.0', engineVersion: '^1.0.0', status: 'official',
      render: { width: 1, height: 1, formats: ['png'] }, inputs: [],
    },
  });
  const rt = await createRuntime(tool, BARE_HOST, {});
  assert.equal(rt.hasExportFile, false);
  await assert.rejects(() => rt.exportFile(), /no exportFile hook/);
});

// ─── on-device: no provenance metadata, no watermark, even on the render path ──

test('runtime.export: on-device tools embed NO provenance metadata and never watermark', async () => {
  let captured: any = null;
  const host: any = {
    ...BARE_HOST,
    export: { render: async (_node: any, _fmt: any, opts: any) => { captured = opts; return new Blob(['x']); } },
  };
  const onDevice: any = {
    manifest: {
      id: 'od', name: 'OD', version: '1.0.0', engineVersion: '^1.0.0', status: 'official',
      privacy: 'on-device', render: { width: 1, height: 1, formats: ['png'] }, inputs: [],
    },
    template: '<div></div>',
  };
  const rt = await createRuntime(onDevice, host, {});
  await rt.export({}, 'png', {});
  assert.equal(captured.meta, undefined, 'on-device output must carry no provenance metadata');
  assert.ok(!captured.watermark, 'on-device output must never be watermarked');

  // A normal (non-on-device) tool DOES get provenance assembled.
  const normal: any = {
    manifest: {
      id: 'nm', name: 'NM', version: '1.0.0', engineVersion: '^1.0.0', status: 'official',
      render: { width: 1, height: 1, formats: ['png'] }, inputs: [],
    },
    template: '<div></div>',
  };
  const rt2 = await createRuntime(normal, host, {});
  await rt2.export({}, 'png', {});
  assert.ok(captured.meta && typeof captured.meta === 'object', 'normal tools still embed provenance');
});

// ─── multi-file (batch) input model + batch exportFile (v1.104) ────────────────

const MULTI_MANIFEST: any = { inputs: [{ id: 'files', type: 'file', multiple: true, accept: ['image/jpeg'] }] };
const mfile = (name: string): any => ({ __file: true, name, mime: 'image/jpeg', size: 3, bytes: new Uint8Array([1, 2, 3]), url: null });

test('multi-file input: default value is an empty array, control is file-picker', () => {
  const [m] = buildInputModel(MULTI_MANIFEST) as any;
  assert.deepEqual(m.value, []);
  assert.equal(m.control, 'file-picker');
});

test('multi-file input: an array of loaded FileRefs is kept; a lone FileRef is wrapped; junk → []', () => {
  const arr = (buildInputModel(MULTI_MANIFEST, { initial: { files: [mfile('a.jpg'), mfile('b.jpg')] } }) as any)[0];
  assert.equal(arr.value.length, 2);
  assert.equal(arr.value[1].name, 'b.jpg');
  const wrapped = (buildInputModel(MULTI_MANIFEST, { initial: { files: mfile('solo.jpg') } }) as any)[0];
  assert.ok(Array.isArray(wrapped.value) && wrapped.value.length === 1 && wrapped.value[0].name === 'solo.jpg');
  const junk = (buildInputModel(MULTI_MANIFEST, { initial: { files: ['not-a-file', { nope: 1 }] } }) as any)[0];
  assert.deepEqual(junk.value, []);
});

test('multi-file input: updateInput keeps only clean file entries; null clears to []', () => {
  const model = buildInputModel(MULTI_MANIFEST) as any;
  const added = updateInput(model, 'files', [mfile('a.jpg'), 'garbage', mfile('b.jpg')] as any);
  assert.equal((added[0]!.value as unknown[]).length, 2);
  const cleared = updateInput(added, 'files', null as any);
  assert.deepEqual(cleared[0]!.value, []);
});

test('multi-file URL transport: repeated file params collect into an array of path refs', () => {
  // CLI transport: --files=a.pdf --files=b.mp4 → an array of unresolved {__file, path} refs.
  const state = parseUrlState('files=a.pdf&files=b.mp4', MULTI_MANIFEST) as any;
  assert.ok(Array.isArray(state.values.files));
  assert.equal(state.values.files.length, 2);
  assert.equal(state.values.files[0].path, 'a.pdf');
  assert.equal(state.values.files[1].path, 'b.mp4');
  // Binary files never serialise into a shareable URL, single or multiple.
  assert.equal(serializeUrlState([{ id: 'files', type: 'file', multiple: true, value: [mfile('a.jpg')] } as any]).includes('files'), false);
});

test('batch exportFile: an array result is returned as-is; empty-bytes entries are dropped; all-empty throws', async () => {
  const tool = toolWith({
    manifest: {
      id: 'batch', name: 'Batch', version: '1.0.0', engineVersion: '^1.0.0', status: 'community', privacy: 'on-device',
      render: { width: 1, height: 1, formats: ['jpg'] }, hooks: { exportFile: true },
      inputs: [{ id: 'files', type: 'file', multiple: true }],
    },
    hooksSource: `function exportFile({ model }) {
      const files = (model.find(i => i.id === 'files') || {}).value || [];
      const out = files.map((f, i) => ({ bytes: f.bytes, mime: 'image/jpeg', filename: 'out-' + i + '.jpg' }));
      out.push({ bytes: null }); // a dropped entry
      return out;
    }`,
  });
  const rt = await createRuntime(tool, BARE_HOST, { files: [mfile('a.jpg'), mfile('b.jpg')] });
  const out = await rt.exportFile() as any;
  assert.ok(Array.isArray(out));
  assert.equal(out.length, 2);                 // the null-bytes entry was filtered
  assert.equal(out[0].filename, 'out-0.jpg');

  const rtEmpty = await createRuntime(tool, BARE_HOST, { files: [] });
  await assert.rejects(() => rtEmpty.exportFile(), /no bytes/);
});

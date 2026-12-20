// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { LoadedTool, ToolManifest } from '../../../../engine/src/loader.ts';
import { posterBudget, productionRows, remember, samples, setupFor, setupHistory, type Setup } from '../lib/repeat-production.ts';
import { captureData } from '../lib/jobs.ts';

const dom = new JSDOM('<main><section></section></main>', { url: 'https://lolly.tools/#/batch' });
const { window } = dom;
const { document } = window;
Object.assign(globalThis, { window, document, location: window.location, history: window.history,
  HTMLElement: window.HTMLElement, Element: window.Element, Node: window.Node, Event: window.Event, CustomEvent: window.CustomEvent });
window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
window.HTMLDialogElement.prototype.close = function () { this.open = false; };
const { review, inspect } = await import('./repeat-review.ts');
const { wireSetups } = await import('./repeat-setups.ts');
const { afterExport } = await import('../components/make-another.ts');
const manifest = { id: 'summit', version: '1.0.0', name: 'Summit', render: { width: 400, height: 300, formats: ['png'] },
  inputs: [{ id: 'title', type: 'text', required: true }, { id: 'logo', type: 'asset' }, { id: 'tone', type: 'color' },
    { id: 'private', type: 'number', sharePrivacy: 'personal' }] } as ToolManifest;
const load = async () => ({ manifest } as LoadedTool);
let saved: object | null = null;
let deliveries = 0;
const host = {
  state: { load: async () => saved, save: async (_key: string, data: object) => { saved = structuredClone(data); }, delete: async () => { saved = null; } },
  assets: { get: async (id: string) => id === 'missing' ? null : { id } },
  export: { download: () => { deliveries++; } },
} as never as HostV1;
const defaults = { format: 'png', unit: 'px', dpi: 300 };
const row = (i: number) => ({ uid: 'uid-' + i, filename: 'piece-' + i, toolId: 'summit', manifest,
  values: { title: 'Name ' + i, tone: '#ffffff', private: 98765, logo: { id: 'logo' } } });
const tick = () => new Promise<void>(resolve => setImmediate(resolve));
const press = (name: string) => {
  const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.startsWith(name));
  assert.ok(btn, name);
  btn.click();
};
const noop = () => {};

test('one file needs no new decision, failed and cancelled exports offer nothing', async () => {
  const root = document.createElement('section');
  const anchor = document.createElement('p');
  root.append(anchor);
  let same = 0, adapt = 0;
  afterExport(root, anchor, () => same++, () => adapt++);
  const fire = (state: string, cancelled = false) => root.dispatchEvent(new window.CustomEvent('lolly:export-delivered', { detail: { state, ok: true, cancelled } }));
  fire('failed'); fire('saved', true);
  assert.equal(root.childElementCount, 1);
  fire('requested'); fire('saved');
  assert.equal(root.querySelectorAll('summary').length, 1);
  const buttons = root.querySelectorAll('button');
  assert.equal(buttons.length, 2);
  buttons[0]!.click(); buttons[1]!.click();
  assert.deepEqual([same, adapt], [1, 1]);
  const one = [row(1)];
  assert.equal(await review(one, defaults, host, 'one.zip', noop, noop, () => true, false, load), one);
  assert.equal(document.querySelector('dialog'), null);
});

test('ten duplicate names block enqueue until exclusions leave one stable identity', async () => {
  const rows = Array.from({ length: 10 }, (_, i) => ({ ...row(i), filename: i % 2 ? 'File.png' : 'file.PNG' }));
  const pending = review(rows, defaults, host, 'ten.zip', noop, noop, () => true, false, load);
  await tick();
  const proceed = document.querySelector<HTMLButtonElement>('footer button:last-child')!;
  assert.equal(proceed.disabled, true);
  assert.equal(document.querySelectorAll('ol li').length, 10);
  assert.match(document.querySelector('dialog')!.textContent!, /Duplicate name/);
  for (const box of Array.from(document.querySelectorAll('ol input[type=checkbox]')).slice(1)) (box as HTMLInputElement).click();
  assert.equal(proceed.disabled, false);
  press('Rename');
  const rename = document.querySelector<HTMLInputElement>('ol input:not([type=checkbox])')!;
  rename.value = 'Override';
  rename.dispatchEvent(new window.Event('input'));
  proceed.click();
  assert.deepEqual(await pending, [{ ...rows[0], filename: 'Override' }]);
  assert.equal(rows[0]!.filename, 'file.PNG');
});

test('100 outputs show missing sources, changed templates, format and three samples including longest translation', async () => {
  const rows = Array.from({ length: 100 }, (_, i) => row(i));
  rows[5]!.values.title = '';
  rows[8]!.values.logo.id = 'missing';
  rows[12]!.manifest = { ...manifest, version: '0.1.0' };
  rows[71]!.values.title = 'ترجمة'.repeat(1000);
  assert.equal(samples(rows)[0], rows[71]);
  assert.match((await inspect({ ...row(3), format: 'mp4' }, defaults, host, load)).issue, /supported format/);
  const inspected: string[] = [];
  const pending = review(rows, defaults, host, 'summit.zip', id => inspected.push(id), noop, () => true, false, load);
  await tick();
  const dialog = document.querySelector('dialog')!;
  for (const message of ['97 of 100', 'Missing source', 'Missing asset', 'Template changed', 'summit.zip', '×']) assert.ok(dialog.textContent!.includes(message), message);
  assert.equal(dialog.querySelectorAll('[data-samples] button').length, 3);
  press('Preview longest');
  assert.deepEqual(inspected, ['uid-71']);
  press('Continue');
  assert.equal((await pending).length, 97);
});

test('corrected child uses the latest override alone while original capture remains frozen', () => {
  const rows = Array.from({ length: 100 }, (_, i) => row(i));
  const original = captureData(rows);
  rows[42]!.values.title = 'Corrected';
  rows.reverse();
  const retry = captureData(productionRows(rows, 'uid-42'));
  assert.deepEqual(retry.map(r => r.values.title), ['Corrected']);
  assert.equal(original[42]!.values.title, 'Name 42');
  assert.ok(Object.isFrozen(retry[0]!.values));
  assert.deepEqual(productionRows(rows, 'removed'), []);
});

test('poster retention has count and byte ceilings', () => {
  const small = posterBudget();
  assert.equal(Array.from({ length: 100 }, () => small(new Blob(['poster']))).filter(Boolean).length, 3);
  const large = posterBudget();
  const big = new Blob([new Uint8Array(7 * 1024 * 1024)]);
  assert.ok(large(big));
  assert.equal(large(big), false);
});

test('bounded setup history, keyboard reopen applies approved settings only and never delivers', async () => {
  const first = row(0);
  const setup = setupFor('Proof', manifest, undefined, defaults, first.values, new Set(Object.keys(first.values)));
  assert.deepEqual(setup.settings, { tone: '#ffffff' });
  let entries: Setup[] = [{ ...setup, pinned: true }];
  for (let i = 0; i < 100; i++) entries = remember(entries, { ...setup, name: String(i) });
  assert.equal(entries.length, 11);
  assert.equal(entries[0]!.name, 'Proof');
  const history = setupHistory(host.state);
  await history.write(entries);
  assert.doesNotMatch(JSON.stringify(saved), /98765|Name 0|logo/);
  const root = document.querySelector('main')!;
  const current = row(4);
  current.values.tone = '#000000';
  let renders = 0;
  wireSetups(root, root.querySelector('section')!, host, defaults, () => [current], noop, () => renders++, () => false, load);
  root.dispatchEvent(new window.KeyboardEvent('keydown', { altKey: true, shiftKey: true, code: 'KeyR', bubbles: true }));
  await tick();
  press('Reopen · Proof');
  await tick();
  assert.equal(renders, 1);
  assert.equal(current.values.title, 'Name 4');
  assert.equal(current.values.tone, '#ffffff');
  assert.equal(deliveries, 0);
  await history.write([]);
  assert.deepEqual(await history.read(), []);
});

test('Matrix shares the sheet selection and opens only those row identities in Multi-edit', async () => {
  const { matrixSelection } = await import('./matrix-selection.ts');
  const header = document.createElement('header');
  const cell = document.createElement('div');
  document.body.append(header, cell);
  const ids = new Set(['uid-2']);
  const rows = [row(1), row(2), row(3)];
  let opened: string[] = [];
  const bind = matrixSelection(header, rows, { ids, sync: noop }, false, group => { opened = group.map(r => r.uid); });
  bind!(cell, [rows[2]!], 'German');
  const edit = header.querySelector('button')!;
  assert.equal(edit.hidden, true);
  cell.querySelector('input')!.click();
  assert.deepEqual([...ids], ['uid-2', 'uid-3']);
  assert.equal(edit.hidden, false);
  edit.click();
  assert.deepEqual(opened, [...ids]);
});

test('reusable settings exclude source text, private bindings, assets and file placeholders', async () => {
  const { reusableSettings } = await import('../lib/repeat-production.ts');
  const tool: ToolManifest = { ...manifest, inputs: [...manifest.inputs,
    { id: 'profile', type: 'number', bindToProfile: 'firstname' },
    { id: 'author', type: 'select', bindToMeta: 'author' },
    { id: 'file', type: 'file' }, { id: 'stub', type: 'select' }] };
  assert.deepEqual(reusableSettings(tool, { ...row(1).values, profile: 12, author: 'Private',
    file: 'private.png', extra: 'secret', stub: { batchFileId: 'hidden' } }), { tone: '#ffffff' });
});

test('derived and explicit names collide after clearing Rename and normalize to the export stem', async () => {
  const tool = { ...manifest, render: { ...manifest.render, filenameFrom: ['title'] } };
  const rows = ['', 'Name 0.PNG'].map((filename, i) => ({ ...row(i), filename, manifest: tool, values: row(0).values }));
  const pending = review(rows, defaults, host, 'out.zip', noop, noop, () => true, false, load);
  await tick();
  const proceed = document.querySelector<HTMLButtonElement>('footer button:last-child')!;
  const toggle = document.querySelectorAll<HTMLButtonElement>('button[aria-expanded]')[1]!;
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(proceed.disabled, true);
  toggle.click();
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  const input = toggle.nextElementSibling as HTMLInputElement;
  for (const value of ['distinct', '', '   ']) {
    input.value = value;
    input.dispatchEvent(new window.Event('input'));
    assert.equal(proceed.disabled, value !== 'distinct');
  }
  press('Cancel');
  assert.deepEqual(await pending, []);
  assert.equal((await inspect({ ...row(1), filename: '!!!.png' }, defaults, host, load)).name, 'render.png');
  assert.equal((await inspect({ ...row(1), filename: '' }, defaults, host, load)).name, 'summit.png');
});

test('preview titles use sheet positions for clones and sizes and scope changes abort the preview', async () => {
  const { previewTitle, openBatchFrame } = await import('./row-preview-dialog.ts');
  const { setAccountScope } = await import('../lib/account-scope.ts');
  const rows = [row(9), row(2)];
  const copy = structuredClone(rows[1]!);
  assert.equal(previewTitle('Proof', copy.uid, rows), 'Proof, row 2');
  assert.equal(previewTitle('Proof', copy.uid + '#wide', rows, 1), 'Proof, row 2');
  assert.equal(previewTitle('Proof', 'gone', rows), null);
  let closed = 0;
  let signal: AbortSignal | undefined;
  openBatchFrame('', 'Proof', 'Close', () => closed++, async s => { signal = s; return new Blob(); });
  setAccountScope({ kind: 'member', instance: 'test', subject: 'other' });
  setAccountScope(null);
  assert.equal(signal?.aborted, true);
  assert.equal(closed, 1);
  assert.equal(document.querySelector('.pro-preview-dialog'), null);
});

test('short batches sample longest first and inspect every file and named Design field', async () => {
  const { DESIGN_MANIFEST, noticeSession } = await import('./__fixtures__/design-notice.ts');
  const { rowInputs } = await import('./model.ts');
  const { repeatSource } = await import('../components/make-another.ts');
  for (let n = 0; n <= 3; n++) {
    const rows = Array.from({ length: n }, (_, i) => ({ values: { text: 'x'.repeat(i + 1) } }));
    assert.equal(samples(rows)[0], rows.at(-1));
    assert.equal(new Set(samples(rows)).size, n);
  }
  const tool: ToolManifest = { ...manifest, inputs: [{ type: 'file', id: 'files', multiple: true, required: true }] };
  const files = ['a', 'b'].map(batchFileId => ({ batchFileId, name: 'file' }));
  const candidate = { ...row(1), manifest: tool, values: { files } };
  assert.equal((await inspect(candidate, defaults, host, load)).issue, '');
  files[1]!.batchFileId = 'missing';
  assert.match((await inspect(candidate, defaults, host, load)).issue, /Missing asset/);
  const design = { uid: 'poster', toolId: 'design', manifest: DESIGN_MANIFEST, values: noticeSession() };
  design.values[rowInputs(design)[0]!.id] = '';
  assert.match((await inspect(design, defaults, host, load)).issue, /Missing source.*Headline/);
  const seed = await repeatSource(host, DESIGN_MANIFEST, Object.entries(design.values).map(([id, value]) => ({ id, value })));
  assert.deepEqual(seed?.boxes, design.values.boxes);
});

test('overlapping runs are ignored and a failed review releases the guard', async () => {
  const { singleRun } = await import('../lib/repeat-production.ts');
  let calls = 0;
  const run = singleRun(async () => { calls++; await tick(); if (calls === 1) throw new Error('review'); });
  const first = run();
  await run();
  await assert.rejects(first, /review/);
  await run();
  assert.equal(calls, 2);
});

test('corrected rows stop contributing retry actions and attention independently', async () => {
  const { markCorrected, countsFor } = await import('../lib/render-tray-model.ts');
  const batch = { retryFailed: noop, rows: ['a', 'b'].map(id => ({ id, title: id, phase: 'failed' as const,
    error: 'broken', retry: noop, corrected: async () => {} })) };
  markCorrected(batch, batch.rows[0]!);
  assert.equal(batch.rows[0]!.retry, undefined);
  assert.equal(batch.rows[0]!.corrected, undefined);
  assert.equal(countsFor(batch.rows).attention, 1);
  assert.equal(batch.retryFailed, noop);
  markCorrected(batch, batch.rows[1]!);
  assert.equal(batch.retryFailed, undefined);
  assert.equal(countsFor(batch.rows).attention, 0);
});

test('Convert previews the selected font subset suffix', async () => {
  const { mountConvertWorkbench } = await import('../views/convert-workbench.ts');
  const root = document.createElement('div');
  const cleanup = mountConvertWorkbench(root, [{ file: new File(['font'], 'Proof.ttf'), kind: 'ttf',
    bytes: new Uint8Array(), targets: [{ id: 'woff', label: 'WOFF', ext: 'woff', mime: 'font/woff' }] }],
    { ...host, fonts: { inspect: async () => null } } as unknown as HostV1);
  const subset = root.querySelector<HTMLSelectElement>('[data-subset]')!;
  for (const mode of ['latin', 'all']) {
    subset.value = mode;
    subset.dispatchEvent(new window.Event('change'));
    assert.equal(root.querySelector('[data-font-output]')!.textContent, mode === 'latin' ? 'Proof-subset.woff' : 'Proof.woff');
  }
  cleanup();
});

test('setup shortcut respects typing and dialogs, reopening chooses once and updates all source rows once', async () => {
  const tool: ToolManifest = { ...manifest, inputs: [{ id: 'front', type: 'asset' }, { id: 'back', type: 'asset' }] };
  const history = setupHistory(host.state);
  await history.write([setupFor('Two sides', tool, undefined, defaults, {}, new Set())]);
  const root = document.createElement('section');
  document.body.append(root);
  root.innerHTML = '<input><textarea></textarea><div contenteditable="true"><span></span></div>';
  const rows: import('./repeat-review.ts').Candidate[] = ['a', 'b'].map(uid => ({
    uid, sourceAssetId: uid, toolId: '', values: {}, manifest: null, templateVersion: 'old',
  }));
  let loads = 0, changes = 0;
  wireSetups(root, root, host, defaults, () => rows, noop, () => changes++, () => false,
    async () => { loads++; return { manifest: tool } as LoadedTool; });
  const shortcut = (el: Element) => el.dispatchEvent(new window.KeyboardEvent('keydown', {
    altKey: true, shiftKey: true, code: 'KeyR', bubbles: true, cancelable: true,
  }));
  for (const el of root.querySelectorAll('input, textarea, span')) assert.ok(shortcut(el));
  assert.equal(shortcut(root), false);
  assert.ok(shortcut(root));
  await tick();
  press('Reopen · Two sides');
  press('Reopen · Two sides');
  await tick();
  assert.equal(loads, 1);
  document.querySelector<HTMLButtonElement>('[data-choice="back"]')!.click();
  await tick();
  assert.equal(changes, 1);
  for (const item of rows) {
    assert.equal(item.templateVersion, tool.version);
    assert.equal('sourceAssetId' in item, false);
    assert.deepEqual(item.values.back, { id: item.uid });
  }
  root.remove();
  await history.write([]);
});

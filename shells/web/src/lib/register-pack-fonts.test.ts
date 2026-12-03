// SPDX-License-Identifier: MPL-2.0
import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { registerPackFonts, packFontFaces, packFontBytes, ensurePackFonts, packFontTransport, packFontRule, packFontStandIn, packFontStandIns } from './register-pack-fonts.ts';
import { brandFontFamilies, setBrandFontFamilyCache } from './register-user-fonts.ts';

const bytes = new Uint8Array([0, 1, 0, 0]);
const row = (family = 'Northwind', id = 'demo/font/northwind') => ({
  id, type: 'font', meta: { family, weight: '100 900', style: 'normal' },
  formats: [{ format: 'ttf', url: 'https://instance.invalid/catalog/fonts/northwind.ttf', checksum: `sha256-${createHash('sha256').update(bytes).digest('base64')}` }],
});

function installDocument(t: TestContext, options: { pageUrl?: string; tauri?: boolean; load?: () => Promise<void> } = {}) {
  const dom = new JSDOM('<!doctype html><body></body>', { url: options.pageUrl ?? 'https://instance.invalid/' });
  const fonts = new Set<unknown>();
  const faces: { family: string; source: ArrayBuffer; descriptors: FontFaceDescriptors }[] = [];
  if (options.tauri) Object.assign(dom.window, { __TAURI_INTERNALS__: { invoke() { throw new Error('No native request expected'); } } });
  const values: Record<string, unknown> = {
    window: dom.window,
    document: Object.assign(dom.window.document, { fonts }),
    location: dom.window.location,
    Event: dom.window.Event,
    FontFace: class {
      constructor(family: string, source: ArrayBuffer, descriptors: FontFaceDescriptors) { faces.push({ family, source, descriptors }); }
      async load() { await options.load?.(); return this; }
    },
  };
  const previous = new Map(Object.keys(values).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(values)) Object.defineProperty(globalThis, key, { configurable: true, value });
  t.after(() => {
    registerPackFonts([]); dom.window.close();
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  });
  return { document: dom.window.document, fonts, faces };
}

test('transport uses CSS only for same-origin browser rows without a loaded pack', () => {
  const env = { tauri: false, packActive: false, pageUrl: 'https://app.invalid/design/' };
  for (const url of ['/catalog/font.ttf', 'font.ttf', 'https://app.invalid/font.ttf', '//app.invalid/font.ttf']) {
    assert.equal(packFontTransport(url, env), 'stylesheet', url);
    assert.equal(packFontTransport(url, { ...env, tauri: true }), 'bytes', `Tauri: ${url}`);
    assert.equal(packFontTransport(url, { ...env, packActive: true }), 'bytes', `loaded pack: ${url}`);
  }
  for (const url of ['https://remote.invalid/font.ttf', '//remote.invalid/font.ttf', 'http://app.invalid/font.ttf', 'https://app.invalid:444/font.ttf']) {
    assert.equal(packFontTransport(url, env), 'bytes', url);
  }
});

test('pack registration never observes mutations or reads computed styles', () => {
  const source = readFileSync(new URL('./register-pack-fonts.ts', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /MutationObserver|getComputedStyle/);
});

test('stylesheet registration is lazy and the vector path caches verified instance bytes', async t => {
  const { document, faces } = installDocument(t);
  let requests = 0;
  t.mock.method(globalThis, 'fetch', async (url: string | URL | Request) => {
    assert.equal(url, row().formats[0]!.url); requests++;
    return new Response(bytes, { headers: { 'content-type': 'font/ttf' } });
  });
  try {
    assert.deepEqual(registerPackFonts([row()]), []);
    assert.equal(requests, 0);
    await ensurePackFonts(document.body);
    assert.equal(requests, 0);
    assert.equal(faces.length, 0, 'stylesheet rows create no FontFace objects');
    assert.deepEqual(brandFontFamilies(), ['Northwind']);
    const face = packFontFaces()[0]!;
    const [a, b] = await Promise.all([packFontBytes(face), packFontBytes(face)]);
    assert.equal(a, b); assert.equal(requests, 1);
    registerPackFonts([row()]);
    assert.equal(await packFontBytes(packFontFaces()[0]!), a, 'an unchanged table keeps its bytes');
    assert.deepEqual(new Uint8Array(a), bytes);
    registerPackFonts([row('Harbour', 'demo/font/harbour')]);
    await assert.rejects(packFontBytes(face), /no longer active/);
    assert.deepEqual(brandFontFamilies(), ['Harbour']);
  } finally { registerPackFonts([]); }
});

test('one stylesheet declares static, variable and italic rows and unloads removed rows', async t => {
  const { document, faces } = installDocument(t);
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => { throw new Error('CSS registration must not fetch'); });
  const regular = row('Northwind', 'demo/font/regular'); regular.meta.weight = '400';
  const variable = row('Northwind', 'demo/font/variable');
  const italic = row('Northwind', 'demo/font/italic'); italic.meta.weight = '700'; italic.meta.style = 'italic';
  registerPackFonts([regular, variable, italic]);
  const sheet = document.head.querySelector('style[data-pack-fonts]');
  assert.ok(sheet);
  assert.equal(document.querySelectorAll('style').length, 1);
  assert.deepEqual(sheet.textContent!.split('\n').sort(), [
    '@font-face{font-family:"Northwind";src:url("https://instance.invalid/catalog/fonts/northwind.ttf");font-weight:400;font-style:normal;font-display:swap}',
    '@font-face{font-family:"Northwind";src:url("https://instance.invalid/catalog/fonts/northwind.ttf");font-weight:100 900;font-style:normal;font-display:swap}',
    '@font-face{font-family:"Northwind";src:url("https://instance.invalid/catalog/fonts/northwind.ttf");font-weight:700;font-style:italic;font-display:swap}',
  ].sort());
  await ensurePackFonts(document.body);
  assert.equal(fetchMock.mock.callCount(), 0);
  assert.equal(faces.length, 0);
  registerPackFonts([variable]);
  assert.equal(document.head.querySelector('style[data-pack-fonts]'), sheet);
  assert.equal(sheet.textContent!.split('\n').length, 1);
  assert.doesNotMatch(sheet.textContent!, /font-weight:400|font-style:italic/);
  registerPackFonts([]);
  assert.equal(document.querySelectorAll('style[data-pack-fonts]').length, 0);
});

test('font rules escape family and URL strings', t => {
  const { document } = installDocument(t);
  const escaped = row();
  escaped.formats[0]!.url = '/catalog/fonts/quote"back\\slash\n.ttf';
  registerPackFonts([escaped]);
  const face = packFontFaces()[0]!;
  const rule = packFontRule({ ...face, family: 'North"wind\\Sans\r\f' });
  assert.equal(rule, String.raw`@font-face{font-family:"North\"wind\\Sans\d \c ";src:url("/catalog/fonts/quote\"back\\slash\a .ttf");font-weight:100 900;font-style:normal;font-display:swap}`);
  assert.match(document.head.querySelector('style[data-pack-fonts]')!.textContent!, /quote\\"back\\\\slash\\a /);
});

test('byte rows load in the background and unload their faces and blob rules', async t => {
  const { document, fonts, faces } = installDocument(t, { pageUrl: 'https://app.invalid/' });
  let finish!: () => void;
  const response = new Promise<Response>(resolve => { finish = () => resolve(new Response(bytes)); });
  const fetchMock = t.mock.method(globalThis, 'fetch', () => response);
  const revoked: string[] = [];
  const revoke = URL.revokeObjectURL;
  t.mock.method(URL, 'revokeObjectURL', (url: string) => { revoked.push(url); revoke(url); });
  const local = row('Harbour', 'demo/font/harbour'); local.formats[0]!.url = '/catalog/fonts/harbour.ttf';
  try {
    assert.deepEqual(registerPackFonts([local, row()]), []);
    assert.equal(fetchMock.mock.callCount(), 1, 'the remote fetch starts during registration');
    assert.equal(fonts.size, 0, 'registration returns before the bytes arrive');
    let settled = false;
    const waiting = ensurePackFonts(document.body).then(() => { settled = true; });
    await Promise.resolve();
    assert.equal(settled, false);
    finish(); await waiting;
    assert.equal(fonts.size, 1);
    assert.equal(faces.length, 1);
    assert.equal(faces[0]!.family, 'Northwind');
    assert.deepEqual(faces[0]!.descriptors, { weight: '100 900', style: 'normal' });
    assert.deepEqual(new Uint8Array(faces[0]!.source), bytes);
    const sheet = document.head.querySelector('style[data-pack-fonts]')!;
    assert.equal(document.querySelectorAll('style').length, 1);
    const blobUrl = /src:url\("(blob:[^"]+)"\)/.exec(sheet.textContent!)![1]!;
    assert.match(sheet.textContent!, /font-family:"Harbour"/);
    assert.equal(await packFontBytes(packFontFaces().find(face => face.family === 'Northwind')!), faces[0]!.source);
    registerPackFonts([local, row()]);
    assert.equal(fetchMock.mock.callCount(), 1, 'an unchanged table keeps the loaded face');
    registerPackFonts([local]);
    assert.equal(fonts.size, 0);
    assert.deepEqual(revoked, [blobUrl]);
    assert.doesNotMatch(sheet.textContent!, /Northwind|blob:/);
    assert.match(sheet.textContent!, /Harbour/);
  } finally { finish(); }
});

test('a failed background checksum check settles export without installing a face', async t => {
  const { document, fonts } = installDocument(t, { pageUrl: 'https://app.invalid/' });
  t.mock.method(globalThis, 'fetch', async () => new Response(new Uint8Array([9])));
  const warnings = t.mock.method(console, 'warn', () => {});
  registerPackFonts([row()]);
  await assert.doesNotReject(ensurePackFonts(document.body));
  assert.equal(fonts.size, 0);
  assert.equal(document.querySelectorAll('style').length, 0);
  assert.equal(warnings.mock.callCount(), 1);
});

test('Tauri starts a background byte load even for a same-origin row', async t => {
  const { document, fonts } = installDocument(t, { tauri: true });
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => new Response(bytes));
  registerPackFonts([row()]);
  assert.equal(fetchMock.mock.callCount(), 1);
  await ensurePackFonts(document.body);
  assert.equal(fonts.size, 1);
  assert.match(document.head.querySelector('style[data-pack-fonts]')!.textContent!, /src:url\("blob:/);
});

test('personal families suppress pack registration until removed; a lock gives the pack priority', async () => {
  try {
    setBrandFontFamilyCache(['Northwind']);
    registerPackFonts([row()], undefined, { systemFamilies: ['northwind'] });
    assert.deepEqual(brandFontFamilies(), ['Northwind']);
    await assert.rejects(packFontBytes(packFontFaces()[0]!), /no longer active/);
    registerPackFonts([row()], undefined, { systemFamilies: ['Northwind'], locked: true });
    assert.equal(packFontFaces().length, 1);
    registerPackFonts([row()], new Set());
    setBrandFontFamilyCache([]);
    assert.deepEqual(brandFontFamilies(), []);
  } finally { registerPackFonts([]); setBrandFontFamilyCache([]); }
});

test('a face that finishes loading after its system leaves cannot re-register', async t => {
  let finish!: () => void;
  const loaded = new Promise<void>(resolve => { finish = resolve; });
  let started!: () => void;
  const loading = new Promise<void>(resolve => { started = resolve; });
  const { document, fonts } = installDocument(t, { pageUrl: 'https://app.invalid/', load: async () => { started(); await loaded; } });
  t.mock.method(globalThis, 'fetch', async () => new Response(bytes));
  try {
    registerPackFonts([row()]);
    const job = ensurePackFonts(document.body);
    await loading;
    registerPackFonts([]);
    finish(); await job;
    assert.equal(fonts.size, 0);
    assert.equal(document.querySelectorAll('style').length, 0);
  } finally { finish(); }
});

test('Design adds pack families to its existing select and preserves a chosen family', async () => {
  const { fontOptionsHtml } = await import('../views/free-canvas/helpers.ts');
  const context = { fontOptions: [{ value: 'sans', label: 'Sans' }], keys: { escapeHtml: (value: string) => value } };
  try {
    registerPackFonts([row()]);
    const options = fontOptionsHtml(context as unknown as Parameters<typeof fontOptionsHtml>[0], 'Northwind');
    assert.match(options, /<option value="sans">Sans<\/option>/);
    assert.match(options, /<option value="Northwind" selected>Northwind<\/option>/);
    registerPackFonts([]);
    assert.doesNotMatch(fontOptionsHtml(context as unknown as Parameters<typeof fontOptionsHtml>[0]), /Northwind/);
  } finally { registerPackFonts([]); }
});

test('a loaded instance pack supplies font bytes without a network request', async t => {
  const { document, fonts } = installDocument(t);
  const { initPackStore, setPackStoreBackend, clearInstancePack } = await import('./pack-store.ts');
  const records = new Map<string, unknown>([
    ['instance-pack-meta', { kind: 'instance-pack', name: 'Northwind', toolIds: [] }],
    ['/catalog/fonts/northwind.ttf', bytes],
  ]);
  setPackStoreBackend({
    async get(_store, key) { return records.get(key); },
    async put(_store, value, key) { records.set(key, value); },
    async delete(_store, key) { records.delete(key); },
    async clear() { records.clear(); },
    async getAllKeys() { return ['/catalog/fonts/northwind.ttf']; },
    transaction() { throw new Error('No transaction expected'); },
  });
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('The loaded pack should answer'); });
  try {
    await initPackStore();
    registerPackFonts([row()]);
    await ensurePackFonts(document.body);
    assert.equal(fonts.size, 1, 'the same-origin loaded pack row takes the byte transport');
    assert.match(document.head.querySelector('style[data-pack-fonts]')!.textContent!, /src:url\("blob:/);
    assert.deepEqual(new Uint8Array(await packFontBytes(packFontFaces()[0]!)), bytes);
  } finally {
    registerPackFonts([]);
    await clearInstancePack({ async installTool() {}, async uninstallTool() {} });
    setPackStoreBackend(null);
  }
});

test('removing a personal override makes the pack face available immediately', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(bytes));
  try {
    registerPackFonts([row()]);
    setBrandFontFamilyCache(['northwind']);
    assert.deepEqual(brandFontFamilies(), ['northwind']);
    await assert.rejects(packFontBytes(packFontFaces()[0]!), /no longer active/);
    setBrandFontFamilyCache([]);
    assert.deepEqual(new Uint8Array(await packFontBytes(packFontFaces()[0]!)), bytes);
  } finally { registerPackFonts([]); setBrandFontFamilyCache([]); }
});

test('the vector registry reads the active pack table and drops a removed family', async t => {
  const { resolveVectorFont, bustFontRegistry } = await import('../bridge/font-registry.ts');
  t.mock.method(globalThis, 'fetch', async () => new Response(bytes));
  try {
    registerPackFonts([row()]);
    const resolved = await resolveVectorFont({ fontFamily: 'Northwind', fontWeight: '650' }, 'Aa');
    assert.equal(resolved?.face?.source, 'catalog');
    assert.equal(resolved?.face?.file, row().formats[0]!.url);
    assert.deepEqual(resolved?.variations, ['wght=650']);
    assert.match(resolved!.url, /^blob:/);
    registerPackFonts([]);
    assert.equal(await resolveVectorFont({ fontFamily: 'Northwind' }, 'Aa'), null);
  } finally { registerPackFonts([]); bustFontRegistry(); }
});

test('a family the page already serves gets no second rule, and its pack file still outlines', async t => {
  const { document, faces } = installDocument(t, { pageUrl: 'https://app.invalid/' });
  const own = document.createElement('style');
  own.textContent = '@layer base { @font-face { font-family: "Harbour"; src: url("/fonts/harbour.woff2"); font-weight: 100 900; } }';
  document.head.appendChild(own);
  const served = row('Harbour', 'demo/font/harbour'); served.formats[0]!.url = '/catalog/fonts/harbour.ttf';
  const other = row('Northwind', 'demo/font/northwind'); other.formats[0]!.url = '/catalog/fonts/northwind.ttf';
  const fetched: string[] = [];
  t.mock.method(globalThis, 'fetch', async (input: unknown) => { fetched.push(String(input)); return new Response(bytes); });
  registerPackFonts([served, other]);
  const sheet = document.querySelector('style[data-pack-fonts]');
  assert.ok(sheet, 'the family the page does not serve keeps its rule');
  assert.match(sheet.textContent ?? '', /Northwind/);
  assert.doesNotMatch(sheet.textContent ?? '', /Harbour/);
  assert.equal(faces.length, 0);
  assert.deepEqual(fetched, [], 'registration fetches nothing');
  assert.deepEqual(packFontFaces().map(face => face.family), ['Harbour', 'Northwind']);
  // The vector path reads the pack's own file for the family the page serves.
  assert.equal((await packFontBytes(packFontFaces()[0]!)).byteLength, bytes.byteLength);
  assert.equal(fetched.length, 1);
});


// Plan 376 M5: a face with no file. Harbour Sans stands in for Arial and Helvetica.
const standInRow = (url = 'https://instance.invalid/catalog/fonts/harbour.ttf', id = 'demo/font/harbour-sans', family = 'Harbour Sans') => {
  const value = row(family, id);
  value.formats[0]!.url = url;
  (value.meta as Record<string, unknown>).standsInFor = ['Arial', 'Helvetica'];
  return value;
};

test('a stand-in registers under each family it draws, except one with a file of its own', t => {
  const { document } = installDocument(t);
  try {
    registerPackFonts([standInRow(), row('Helvetica', 'demo/font/helvetica')]);
    const rules = document.head.querySelector('style[data-pack-fonts]')!.textContent!.split('\n');
    assert.deepEqual(rules.filter(rule => rule.includes('harbour.ttf')).map(rule => /font-family:"([^"]+)"/.exec(rule)![1]).sort(), ['Arial', 'Harbour Sans']);
    assert.equal(packFontStandIn('arial')?.family, 'Harbour Sans');
    assert.equal(packFontStandIn('Helvetica'), undefined, 'the table has a Helvetica file');
    assert.equal(packFontStandIn('Georgia'), undefined, 'no file and no stand-in');
    assert.deepEqual(packFontStandIns().map(item => item.asked), ['Arial']);
    // A person's own Arial draws Arial: the stand-in steps aside, locked or not.
    registerPackFonts([standInRow()], undefined, { systemFamilies: ['Arial'], locked: true });
    assert.deepEqual(packFontStandIns().map(item => item.asked), ['Helvetica']);
    assert.doesNotMatch(document.head.querySelector('style[data-pack-fonts]')!.textContent!, /font-family:"Arial"/);
  } finally { registerPackFonts([]); }
});

test('a shared root\'s faces stand in for others and are not offered as the design system\'s families', t => {
  installDocument(t);
  try {
    const shared = standInRow('/catalog/packs/stand-in-fonts/arimo.woff2', 'community/font/arimo', 'Arimo');
    shared.formats[0]!.format = 'woff2';
    registerPackFonts([row(), shared]);
    assert.deepEqual(brandFontFamilies(), ['Northwind']);
    assert.deepEqual(packFontStandIns().map(item => [item.asked, item.family, item.shared]), [['Arial', 'Arimo', true], ['Helvetica', 'Arimo', true]]);
    // The design system's own stand-in comes first.
    registerPackFonts([row(), shared, standInRow()]);
    assert.deepEqual(packFontStandIns().map(item => [item.asked, item.family]), [['Arial', 'Harbour Sans'], ['Helvetica', 'Harbour Sans']]);
  } finally { registerPackFonts([]); }
});

test('a stand-in loaded from bytes is a face under each family it draws, made again when that list changes', async t => {
  const { document, fonts, faces } = installDocument(t, { pageUrl: 'https://app.invalid/' });
  t.mock.method(globalThis, 'fetch', async () => new Response(bytes));
  try {
    registerPackFonts([standInRow()]);
    await ensurePackFonts(document.body);
    assert.deepEqual(faces.map(face => face.family).sort(), ['Arial', 'Harbour Sans', 'Helvetica']);
    assert.equal(fonts.size, 3);
    registerPackFonts([standInRow(), row('Helvetica', 'demo/font/helvetica')]);
    await ensurePackFonts(document.body);
    assert.deepEqual([...fonts].map(face => faces.find(made => made === face)).length, fonts.size);
    assert.deepEqual(faces.slice(3).map(face => face.family).sort(), ['Arial', 'Harbour Sans', 'Helvetica'], 'the stand-in face is made again without Helvetica, and Helvetica\'s own face loads');
    assert.equal(fonts.size, 3);
  } finally { registerPackFonts([]); }
});

test('a shared root\'s face on the bytes route is fetched the first time text uses a family it draws, never before', async t => {
  const { document } = installDocument(t, { pageUrl: 'https://app.invalid/' });
  // A font set that reports load failures, as a browser's does, and faces that keep their names.
  const listeners: Array<(event: Event) => void> = [];
  const fonts = Object.assign(new Set<unknown>(), { addEventListener: (_type: string, fn: (event: Event) => void) => { listeners.push(fn); } });
  Object.assign(document, { fonts });
  const faces: Array<{ family: string; source: unknown }> = [];
  Object.defineProperty(globalThis, 'FontFace', { configurable: true, value: class {
    family: string; source: unknown;
    constructor(family: string, source: unknown) { this.family = family; this.source = source; faces.push(this); }
    async load() { return this; }
  } });
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => new Response(bytes));
  const shared = standInRow('https://instance.invalid/catalog/packs/stand-in-fonts/arimo.woff2', 'community/font/arimo', 'Arimo');
  try {
    registerPackFonts([shared]);
    await ensurePackFonts(document.body);
    assert.equal(fetchMock.mock.callCount(), 0, 'registration fetches nothing');
    assert.deepEqual(faces.map(face => [face.family, typeof face.source]).sort(), [['Arial', 'string'], ['Arimo', 'string'], ['Helvetica', 'string']], 'one empty face for each name the row draws');
    const arial = faces.find(face => face.family === 'Arial' && fonts.has(face));
    assert.ok(arial);
    // Text first asks for Arial: the browser tries the empty face and it fails.
    for (const listener of listeners) listener(Object.assign(new Event('loadingerror'), { fontfaces: [arial] }));
    await new Promise(resolve => setTimeout(resolve, 0));
    await ensurePackFonts(document.body);
    assert.equal(fetchMock.mock.callCount(), 1, 'the file is fetched once, on first use');
    assert.deepEqual(faces.filter(face => typeof face.source !== 'string').map(face => face.family).sort(), ['Arial', 'Arimo', 'Helvetica']);
    assert.deepEqual([...fonts].map(face => typeof (face as { source: unknown }).source), ['object', 'object', 'object'], 'the empty faces have left the font set');
  } finally { registerPackFonts([]); }
});

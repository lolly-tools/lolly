// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { assetFormatLookup, createVerifiedToolFetch, previewReferences, signedToolLeaf, resolveVerifiedStaticResources } from './tool-bytes.ts';
import { CATALOG_SIG_ALG, catalogEnvelopeShape, type CatalogSignatureEnvelope } from '../../../../engine/src/catalog-integrity.ts';
const sha = (bytes: string) => createHash('sha256').update(bytes).digest('hex');
const envelope: CatalogSignatureEnvelope = { alg: CATALOG_SIG_ALG, keyId: 'fixture', signedAt: '2026-10-13T00:00:00Z', indexHash: sha('index'), signature: 'fixture',
  files: { 'demo/assets/model.glb': sha('model fixture'), 'demo/lib/loader.js': sha('library fixture'), 'demo/card.html': sha('card fixture') },
  toolDirs: { demo: 'a'.repeat(64) }, resources: { '/catalog/previews/demo.svg': sha('preview fixture') } };
const base = 'https://catalog.example.test/';
test('Music screenshots reference local gradients inside XML-quoted CSS', () => {
  for (const device of ['phone', 'studio']) {
    const svg = readFileSync(new URL(`../../../../docs/shots/music-${device}.svg`, import.meta.url), 'utf8');
    assert.deepEqual(previewReferences(svg, true), []);
  }
  const local = '<path style="fill:url(&quot;#logo-1&quot;);stroke:url(&apos;#edge&apos;)"/>';
  assert.deepEqual(previewReferences(local, true), []);
  assert.equal(previewReferences(local, false).length, 2);
  const linked = '<path style="fill:url(&quot;other.svg#logo&quot;)"/><image href="other.svg#logo"/>';
  assert.deepEqual(previewReferences(linked, true), ['&quot;other.svg#logo&quot;', 'other.svg#logo']);
  assert.equal(previewReferences('url(&quot;#x&apos;) url(&quot;#x&quot; extra)', true).length, 2);
});
function reader(body: string, calls: string[] = []) {
  return createVerifiedToolFetch({ fetch: async (source, init) => { calls.push(String(source)); assert.equal(init?.redirect, 'error'); return new Response(body); },
    envelope: async () => envelope, root: () => base + 'tools/', base: () => base });
}
test('verified child reads reject substituted model, library, card and preview bytes before delivery', async () => {
  for (const [path, bytes] of [['/tools/demo/assets/model.glb', 'model fixture'], ['/tools/demo/lib/loader.js', 'library fixture'], ['/tools/demo/card.html', 'card fixture'], ['/catalog/previews/demo.svg', 'preview fixture']]) {
    const accepted = await reader(bytes!)(base.slice(0, -1) + path); assert.equal(await accepted.text(), bytes);
    await assert.rejects(reader('changed fixture')(base.slice(0, -1) + path), /does not match/);
  }
});
test('unlisted files, other revisions, writes and missing public resource proofs refuse before fetching', async () => {
  const calls: string[] = [];
  for (const path of ['/tools/demo/assets/absent.glb', '/tools/demo@' + 'b'.repeat(16) + '/assets/model.glb', '/catalog/previews/unlisted.svg', '//tools/demo/assets/model.glb', '/%74ools/demo/assets/model.glb']) await assert.rejects(reader('', calls)(base.slice(0, -1) + path));
  await assert.rejects(reader('', calls)(base + 'tools/demo/assets/model.glb', { method: 'POST' }), /reads only/);
  assert.deepEqual(calls, []);
  assert.equal(signedToolLeaf('https://other.example.test/tools/demo/assets/model.glb', envelope, base + 'tools/', base), null);
});
test('a signed offline open verifies the stable pin under the same deployment root', async () => {
  const address = base + 'demo/tools/demo@' + 'a'.repeat(16) + '/lib/loader.js';
  const pins: string[] = [];
  let bytes = 'library fixture';
  const guarded = createVerifiedToolFetch({
    fetch: async () => new Response('Offline', { status: 503 }),
    pinned: async url => { pins.push(url); return new Response(bytes); },
    envelope: async () => envelope, base: () => base, root: () => base + 'demo/tools/',
  });
  const response = await guarded(address);
  assert.equal(response.url, address);
  assert.equal(await response.text(), bytes);
  assert.deepEqual(pins, [base + 'demo/tools/demo/lib/loader.js']);
  bytes = 'stale or damaged';
  await assert.rejects(guarded(address), /does not match/);
});
test('signed pins cannot override denials, other origins, unknown revisions or live bytes', async () => {
  let reads = 0;
  const directory = base + 'tools/demo@' + 'a'.repeat(16);
  const url = directory + '/lib/loader.js';
  const read = (status: number, page = base) => createVerifiedToolFetch({
    fetch: async () => new Response('changed', { status }),
    pinned: async () => { reads++; return new Response('library fixture'); },
    envelope: async () => envelope, base: () => page, root: () => base + 'tools/',
  });
  for (const code of [401, 403, 404]) await assert.rejects(read(code)(url), /could not be read/);
  await assert.rejects(read(200)(url), /does not match/);
  await assert.rejects(read(503, 'https://app.example.test/')(url), /could not be read/);
  await assert.rejects(read(503)(url.replace('@a', '@b')), /different catalog revision/);
  await assert.rejects(read(503)(url + '?variant=2'), /could not be read/);
  await assert.rejects(read(503)(base + 'tools/demo/lib/loader.js'), /could not be read/);
  await assert.rejects(read(503)(directory + '/unknown'), /absent/);
  await assert.rejects(read(503)(base + 'catalog/previews/demo.svg'), /could not be read/);
  assert.equal(reads, 0);
});
test('bounded child streams cancel before returning oversized bytes', async () => {
  let canceled = false;
  const guarded = createVerifiedToolFetch({ fetch: async () => new Response(new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(32 * 1024 * 1024 + 1)); }, cancel() { canceled = true; } })),
    envelope: async () => envelope, root: () => base + 'tools/', base: () => base });
  await assert.rejects(guarded(base + 'tools/demo/assets/model.glb'), /read limit/); assert.equal(canceled, true);
});
test('signed resource maps require safe public resource names and full digests', () => {
  assert.equal(catalogEnvelopeShape(envelope).ok, true);
  const invalidResources: Array<Record<string, string>> = [{ '/catalog/previews/../fixture.svg': sha('fixture') }, { '/catalog/previews/fixture.svg': 'a'.repeat(16) }, { '/unlisted/fixture.svg': sha('fixture') }];
  for (const resources of invalidResources) assert.equal(catalogEnvelopeShape({ ...envelope, resources }).ok, false);
});


test('tool-relative reads use the selected instance and its deployment path', async () => {
  const calls: string[] = [];
  const guarded = createVerifiedToolFetch({ fetch: async source => { calls.push(String(source)); return new Response('model fixture'); },
    envelope: async () => envelope, root: () => 'https://catalog.example.test/deployment/tools/', base: () => 'https://shell.example.test/' });
  assert.equal(await (await guarded('/tools/demo/assets/model.glb')).text(), 'model fixture');
  assert.deepEqual(calls, ['https://catalog.example.test/deployment/tools/demo/assets/model.glb']);
});


test('complete child references verify before template parsing while dynamic prefixes remain deferred', async () => {
  const source = '<img src="/tools/demo/assets/model.glb"><script src="/tools/demo/lib/loader.js"></script> var base = "/tools/demo/assets/";';
  const calls: string[] = [];
  const result = await resolveVerifiedStaticResources(source, envelope, async url => { calls.push(url); return 'blob:fixture-approved'; });
  assert.equal(calls.length, 2); assert.ok(result.includes('src="blob:fixture-approved"')); assert.ok(result.includes('"/tools/demo/assets/"'));
  await assert.rejects(resolveVerifiedStaticResources('<img src="/tools/demo/assets/absent.png">', envelope, async () => 'blob:unused'), /absent/);
});

test('assetFormatLookup parses the asset catalog once per snapshot hash and deployment root', () => {
  const assetText = JSON.stringify({
    assets: [
      {
        formats: [
          { url: '/catalog/assets/logo.svg', checksum: 'sha256-first', mime: 'image/svg+xml' },
          { url: '/catalog/assets/logo.svg', checksum: 'sha256-second', mime: 'image/svg+xml' },
        ],
        locales: {
          de: [{ url: '/catalog/assets/logo-de.svg', checksum: 'sha256-de', mime: 'image/svg+xml' }],
        },
      },
    ],
  });
  const first = assetFormatLookup(assetText, 'hash-1', base, (u) => u);
  assert.deepEqual(first.get(`${base}catalog/assets/logo.svg`), { checksum: 'sha256-first', mime: 'image/svg+xml' });
  assert.deepEqual(first.get(`${base}catalog/assets/logo-de.svg`), { checksum: 'sha256-de', mime: 'image/svg+xml' });

  // Same hash, base, and deployment root returns the cached Map without parsing assetText again.
  const cached = assetFormatLookup('not-valid-json', 'hash-1', base, (u) => u);
  assert.equal(cached, first);

  // Changing the snapshot hash or deployment root rebuilds the Map cleanly.
  const nextHash = assetFormatLookup(assetText, 'hash-2', base, (u) => u);
  assert.notEqual(nextHash, first);
  assert.deepEqual(nextHash.get(`${base}catalog/assets/logo.svg`), { checksum: 'sha256-first', mime: 'image/svg+xml' });

  const remoteRoot = assetFormatLookup(assetText, 'hash-2', base, (u) => `https://remote.example.test${u}`);
  assert.notEqual(remoteRoot, nextHash);
  assert.deepEqual(remoteRoot.get('https://remote.example.test/catalog/assets/logo.svg'), { checksum: 'sha256-first', mime: 'image/svg+xml' });
});

test('a burst of signed reads takes turns: none is refused, and no more than eight run at once', async () => {
  let running = 0, most = 0;
  const guarded = createVerifiedToolFetch({ fetch: async () => {
    most = Math.max(most, ++running);
    await new Promise(resolve => setTimeout(resolve, 1));
    running--;
    return new Response('model fixture');
  }, envelope: async () => envelope, root: () => base + 'tools/', base: () => base });
  const read = async (init?: RequestInit): Promise<string> => (await guarded(base + 'tools/demo/assets/model.glb', init)).text();
  assert.deepEqual(await Promise.all(Array.from({ length: 40 }, () => read())), Array(40).fill('model fixture'));
  assert.equal(most, 8);

  // One that gives up while it waits leaves the line, and the rest still get their turn.
  const leaving = new AbortController();
  const others = Array.from({ length: 12 }, () => read());
  const left = read({ signal: leaving.signal });
  await new Promise(resolve => setTimeout(resolve, 0));
  leaving.abort(new Error('left the page'));
  await assert.rejects(left, /left the page/);
  assert.equal((await Promise.all(others)).length, 12);
  assert.equal(await read(), 'model fixture');
});

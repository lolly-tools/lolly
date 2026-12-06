// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { normaliseSessionRecord } from '../../../engine/src/session-record.ts';
import {
  LOLLY_READER_VERSION as NODE_READER_VERSION,
  openLollyFile,
  readLollyFile as readNodeLollyFile,
  sriSha256,
  writeLollyFile,
} from '../src/lolly-file.ts';
import { packageDesign } from '../src/design-lolly.ts';
import {
  buildLollyFile,
  LOLLY_PROJECT_TOOL_ID,
  LOLLY_READER_VERSION as WEB_READER_VERSION,
  readLollyFile as readWebLollyFile,
} from '../../../shells/web/src/lib/lolly-pack.ts';

function buildExtensionFixtureZip(): {
  bytes: Uint8Array;
  extJsonBytes: Uint8Array;
  extBinBytes: Uint8Array;
  opaqueBytes: Uint8Array;
} {
  const extJsonBytes = strToU8(JSON.stringify({ vendor: 'acme-analytics', marks: [1, 2, 3] }, null, 2));
  const extBinBytes = new Uint8Array([0x00, 0xff, 0x42, 0x13, 0x37, 0x89, 0xab, 0xcd]);
  const opaqueBytes = strToU8('opaque note payload\nsecond line\n');
  const sessionBytes = strToU8(JSON.stringify({
    __toolId: 'design',
    __label: 'Preserved Campaign',
    boxes: [
      { id: 'f1', kind: 'frame', x: 0, y: 0, w: 800, h: 600 },
      { id: 't1', kind: 'text', frame: 'f1', text: 'Original headline', x: 40, y: 40, w: 300, h: 60 },
    ],
  }, null, 2));

  const payloadEntries: Record<string, Uint8Array> = {
    'session.json': sessionBytes,
    'extensions/acme.analytics/state.json': extJsonBytes,
    'extensions/acme.analytics/blob.bin': extBinBytes,
    'vendor-notes/custom.txt': opaqueBytes,
  };

  const integrity: Record<string, string> = {};
  for (const [path, data] of Object.entries(payloadEntries)) {
    integrity[path] = sriSha256(data);
  }

  const manifest = {
    format: 'lolly-share',
    formatVersion: 1,
    minReader: 1,
    app: 'Lolly 1.2.5',
    engineVersion: '1.400.0',
    kind: 'session',
    tool: { id: 'design', version: '1.50.0' },
    exportedAt: '2026-12-06T00:00:00.000Z',
    counts: { assets: 0, byReference: 0, bytes: 0 },
    creator: null,
    assets: [],
    extensions: {
      'acme.analytics': { schemaVersion: 2, entry: 'extensions/acme.analytics/state.json' },
    },
    x_customStamp: 'preserve-me',
    integrity,
  };

  const bytes = zipSync({
    'manifest.json': strToU8(JSON.stringify(manifest, null, 2)),
    'lolly.txt': strToU8('Lolly share summary\n'),
    ...payloadEntries,
  });

  return { bytes, extJsonBytes, extBinBytes, opaqueBytes };
}

test('reader version is 9 in both web and node readers', () => {
  assert.equal(WEB_READER_VERSION, 9);
  assert.equal(NODE_READER_VERSION, 9);
});

test('unknown extensions/* zip parts and manifest.extensions survive open -> edit -> re-save -> reopen in node and web', async () => {
  const fixture = buildExtensionFixtureZip();

  // 1. Node open -> edit -> writeLollyFile -> reopen
  const openedNode = openLollyFile(fixture.bytes);
  assert.ok(openedNode.retainedPackage);
  assert.deepEqual(openedNode.retainedPackage.manifestExtras, {
    extensions: {
      'acme.analytics': { schemaVersion: 2, entry: 'extensions/acme.analytics/state.json' },
    },
    x_customStamp: 'preserve-me',
  });
  assert.equal(openedNode.retainedPackage.parts.length, 3);
  assert.deepEqual(
    openedNode.retainedPackage.parts.map((p) => ({ path: p.path, owner: p.owner })),
    [
      { path: 'extensions/acme.analytics/blob.bin', owner: 'extension' },
      { path: 'extensions/acme.analytics/state.json', owner: 'extension' },
      { path: 'vendor-notes/custom.txt', owner: 'opaque' },
    ],
  );

  // Verify SessionRecord normalisation preserves retainedPackage
  const normalised = normaliseSessionRecord({
    slot: 'design:1',
    data: openedNode.session,
    updatedAt: '2026-12-06T01:00:00.000Z',
    retainedPackage: openedNode.retainedPackage,
  });
  assert.ok(normalised?.retainedPackage);
  assert.deepEqual(normalised.retainedPackage, openedNode.retainedPackage);

  // Edit the session headline and re-save via writeLollyFile
  const boxes = openedNode.session.boxes as Array<Record<string, unknown>>;
  boxes[1]!.text = 'Updated headline in Node';
  const resavedNodeBytes = writeLollyFile({
    session: openedNode.session,
    toolId: 'design',
    toolVersion: '1.50.0',
    exportedAt: '2026-12-06T02:00:00.000Z',
  });

  const reopenedNode = readNodeLollyFile(resavedNodeBytes);
  const reopenedBoxes = reopenedNode.session.boxes as Array<Record<string, unknown>>;
  assert.equal(reopenedBoxes[1]!.text, 'Updated headline in Node');
  assert.deepEqual(
    (reopenedNode.manifest as unknown as Record<string, unknown>).extensions,
    { 'acme.analytics': { schemaVersion: 2, entry: 'extensions/acme.analytics/state.json' } },
  );
  assert.equal((reopenedNode.manifest as unknown as Record<string, unknown>).x_customStamp, 'preserve-me');
  assert.deepEqual(reopenedNode.files.get('extensions/acme.analytics/state.json'), fixture.extJsonBytes);
  assert.deepEqual(reopenedNode.files.get('extensions/acme.analytics/blob.bin'), fixture.extBinBytes);
  assert.deepEqual(reopenedNode.files.get('vendor-notes/custom.txt'), fixture.opaqueBytes);

  // Also verify packageDesign preserves retainedPackage
  const packagedDesign = await packageDesign(reopenedNode.session, {
    catalog: null,
    toolVersion: '1.50.0',
    exportedAt: '2026-12-06T02:30:00.000Z',
  });
  const fromPackageDesign = openLollyFile(packagedDesign.bytes);
  assert.deepEqual(fromPackageDesign.files.get('extensions/acme.analytics/blob.bin'), fixture.extBinBytes);
  assert.deepEqual(
    (fromPackageDesign.manifest as unknown as Record<string, unknown>).extensions,
    { 'acme.analytics': { schemaVersion: 2, entry: 'extensions/acme.analytics/state.json' } },
  );

  // 2. Web readLollyFile -> edit -> buildLollyFile -> reopen
  const openedWeb = await readWebLollyFile(resavedNodeBytes);
  assert.ok(openedWeb.retainedPackage);
  const webSession = openedWeb.session as { boxes: Array<Record<string, unknown>> };
  webSession.boxes[1]!.text = 'Updated headline in Web';
  const rebuiltWeb = await buildLollyFile({
    toolId: 'design',
    toolVersion: '1.50.0',
    session: webSession,
    userAssets: [],
  });
  const rebuiltWebBytes = new Uint8Array(await rebuiltWeb.blob.arrayBuffer());
  const finalCheck = openLollyFile(rebuiltWebBytes);
  assert.equal((finalCheck.session.boxes as Array<Record<string, unknown>>)[1]!.text, 'Updated headline in Web');
  assert.deepEqual(finalCheck.files.get('extensions/acme.analytics/state.json'), fixture.extJsonBytes);
  assert.deepEqual(finalCheck.files.get('extensions/acme.analytics/blob.bin'), fixture.extBinBytes);
  assert.deepEqual(finalCheck.files.get('vendor-notes/custom.txt'), fixture.opaqueBytes);
  assert.deepEqual(
    (finalCheck.manifest as unknown as Record<string, unknown>).extensions,
    { 'acme.analytics': { schemaVersion: 2, entry: 'extensions/acme.analytics/state.json' } },
  );
  // Every retained part is covered in manifest.integrity
  assert.equal(finalCheck.manifest.integrity?.['extensions/acme.analytics/blob.bin'], sriSha256(fixture.extBinBytes));
});

test('reader-owned entries win over colliding retained parts on write', () => {
  const fixture = buildExtensionFixtureZip();
  const opened = openLollyFile(fixture.bytes);
  const forgedRetained = structuredClone(opened.retainedPackage!);
  const staleSession = strToU8(JSON.stringify({ __toolId: 'design', stale: true }));
  forgedRetained.parts.push({
    path: 'session.json',
    owner: 'opaque',
    integrity: sriSha256(staleSession),
    seenAtRevision: 1,
    inlineBase64: Buffer.from(staleSession).toString('base64'),
  });
  const out = writeLollyFile({
    session: { __toolId: 'design', fresh: true, boxes: [] },
    toolId: 'design',
    retainedPackage: forgedRetained,
  });
  const reread = openLollyFile(out);
  assert.equal(reread.session.fresh, true);
  assert.equal(reread.session.stale, undefined);
});

test('minReader gates fail closed on future, missing, non-integer, and downgraded kind floors', async () => {
  const fixture = buildExtensionFixtureZip();
  const mutateManifest = (raw: Uint8Array, edit: (m: Record<string, unknown>) => void): Uint8Array => {
    const entries = unzipSync(raw);
    const manifest = JSON.parse(strFromU8(entries['manifest.json']!)) as Record<string, unknown>;
    edit(manifest);
    entries['manifest.json'] = strToU8(JSON.stringify(manifest));
    return zipSync(entries);
  };

  // Future minReader: 99 fails closed
  const futureBytes = mutateManifest(fixture.bytes, (m) => { m.minReader = 99; });
  assert.throws(() => openLollyFile(futureBytes), /newer reader \(minReader 99\)/);
  await assert.rejects(readWebLollyFile(futureBytes), /newer version of Lolly/);

  // Missing, string, NaN/null, float, zero, negative minReader all fail closed
  for (const bad of [undefined, '1', null, 0, -1, 1.5]) {
    const forged = mutateManifest(fixture.bytes, (m) => {
      if (bad === undefined) delete m.minReader;
      else m.minReader = bad;
    });
    assert.throws(() => openLollyFile(forged), /reader gate/);
    await assert.rejects(readWebLollyFile(forged), /reader gate/);
  }

  // Project kind requires minReader >= 3
  const projectBuilt = await buildLollyFile({
    kind: 'project',
    toolId: LOLLY_PROJECT_TOOL_ID,
    session: null,
    userAssets: [],
    project: {
      name: 'Demo',
      folders: [{ id: 'f1', name: 'Root', parentId: null, items: [{ type: 'session', ref: 's1' }] }],
      sessions: [{ key: 's1', toolId: 'chart', data: { __toolId: 'chart' } }],
    },
  });
  const projectBytes = new Uint8Array(await projectBuilt.blob.arrayBuffer());
  for (const badProjectReader of [1, 2, undefined, '3']) {
    const forged = mutateManifest(projectBytes, (m) => {
      if (badProjectReader === undefined) delete m.minReader;
      else m.minReader = badProjectReader;
    });
    assert.throws(() => openLollyFile(forged), /invalid payload/);
    await assert.rejects(readWebLollyFile(forged), /invalid payload/);
  }

  // Tool kind requires minReader >= 2
  const toolBuilt = await buildLollyFile({
    kind: 'tool',
    toolId: 'demo-tool',
    session: null,
    userAssets: [],
    tool: {
      id: 'demo-tool',
      version: '1.0.0',
      trust: 'custom',
      files: {
        'tool.json': strToU8(JSON.stringify({ id: 'demo-tool', version: '1.0.0', inputs: [] })),
        'template.html': strToU8('<div>Demo</div>'),
      },
    },
  });
  const toolBytes = new Uint8Array(await toolBuilt.blob.arrayBuffer());
  for (const badToolReader of [1, undefined, '2']) {
    const forged = mutateManifest(toolBytes, (m) => {
      if (badToolReader === undefined) delete m.minReader;
      else m.minReader = badToolReader;
    });
    assert.throws(() => openLollyFile(forged, { allowTool: true }), /invalid payload/);
    await assert.rejects(readWebLollyFile(forged), /invalid payload/);
  }
});

test('unindexed zip entries are rejected when manifest.integrity is an object', async () => {
  const fixture = buildExtensionFixtureZip();
  const entries = unzipSync(fixture.bytes);
  entries['extensions/ rogue/untracked.bin'] = new Uint8Array([1, 2, 3]);
  const tampered = zipSync(entries);

  assert.throws(() => openLollyFile(tampered), /not covered by the file's integrity map/);
  await assert.rejects(readWebLollyFile(tampered), /not covered by the file's integrity map/);
});

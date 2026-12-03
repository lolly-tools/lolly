// SPDX-License-Identifier: MPL-2.0
/**
 * Declared scales (plan 381): the reader, the nearest-step helper, the writer, the
 * mapping step's proposal and what `host.tokens.inspect()` answers on a real host.
 * Every fixture is an invented organisation.
 *
 * Run with: node --test tests/token-scales.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

import { declareScales, declaresScales, nearestScaleStep, readScales, MAX_SCALE_STEPS } from '../engine/src/token-scales.ts';
import { proposeScales } from '../engine/src/brand-propose.ts';
import { inspectTokenDocument } from '../engine/src/token-inspect.ts';
import { applyTokenMapping, proposeTokenMapping, readTokenMapping } from '../engine/src/token-mapping.ts';
import { readColourRoles } from '../engine/src/colour-roles.ts';
import { TOKEN_EXT } from '../engine/src/token-ext.ts';
import { runHostConformance, formatConformance } from '../packages/core/src/host-conformance.ts';
import { createCliBridge } from '../shells/cli/src/bridge.ts';
import type { HostV1 } from '../engine/src/bridge/host-v1.ts';

type Rec = Record<string, unknown>;
const fixture = (name: string): Rec => JSON.parse(readFileSync(new URL(`./fixtures/tokens/harbour-${name}.json`, import.meta.url), 'utf8'));
const TIDE = ['color.ramp.tide.1', 'color.ramp.tide.2', 'color.ramp.tide.3', 'color.ramp.tide.4', 'color.ramp.tide.5'];
const roles = (doc: Rec): Rec[] => ((doc.$extensions as Rec)[TOKEN_EXT] as { brandSystem: { roles: Rec[] } }).brandSystem.roles;

/** A two-look Tokens Studio file whose scale steps change with the look. */
function twoLooks(): Rec {
  return {
    $metadata: { tokenSetOrder: ['core', 'day', 'night'] },
    $themes: [
      { id: 'day', name: 'Light', group: 'Look', selectedTokenSets: { core: 'enabled', day: 'enabled' } },
      { id: 'night', name: 'Dark', group: 'Look', selectedTokenSets: { core: 'enabled', night: 'enabled' } },
    ],
    $extensions: { [TOKEN_EXT]: {
      themeAxes: { Look: { kind: 'mode' } },
      brandSystem: { schemaVersion: 1, id: 'northwind', label: 'Northwind', bindings: [], rules: [], roles: [
        { id: 'fog', label: 'Fog', group: 'scale', resources: [{ type: 'token', path: 'color.fog.1' }, { type: 'token', path: 'color.fog.2' }] },
      ] },
    } },
    core: { color: { $type: 'color', semantic: { primary: { $value: '#2f5d50' } } } },
    day: { color: { $type: 'color', fog: { 1: { $value: '#f2f4f3' }, 2: { $value: '#c9d1ce' } } } },
    night: { color: { $type: 'color', fog: { 1: { $value: '#1b2220' }, 2: { $value: '#3a4643' } } } },
  };
}

test('a scale role reads as its steps in order, with each value in the read\'s selection', () => {
  const doc = fixture('scales');
  const before = structuredClone(doc);
  assert.equal(declaresScales(doc), true);
  const { scales, issues } = readScales(doc);
  assert.deepEqual(issues, []);
  assert.equal(scales.length, 1);
  assert.deepEqual({ id: scales[0]!.id, label: scales[0]!.label, description: scales[0]!.description }, { id: 'tide', label: 'Tide', description: 'Blue, from light to deep.' });
  assert.deepEqual(scales[0]!.steps.map(step => step.path), TIDE);
  assert.deepEqual(scales[0]!.steps.map(step => step.value), ['#e6f0f5', '#b9d3e0', '#7fa9c2', '#4a7d9b', '#1d3445']);
  assert.ok(scales[0]!.steps.every(step => step.type === 'color'));
  assert.deepEqual(doc, before, 'reading never changes the document');

  const looks = twoLooks();
  assert.deepEqual(readScales(looks, { selection: { Look: 'day' } }).scales[0]!.steps.map(step => step.value), ['#f2f4f3', '#c9d1ce']);
  assert.deepEqual(readScales(looks, { selection: { Look: 'night' } }).scales[0]!.steps.map(step => step.value), ['#1b2220', '#3a4643']);
  // Scale roles are not colour roles: the colour role reading leaves them alone.
  assert.deepEqual(readColourRoles(looks).roles.filter(role => role.declared), []);
});

test('inspect() carries scales only for a document that declares one, so other answers keep their bytes', () => {
  const doc = fixture('scales');
  const report = inspectTokenDocument(doc);
  assert.deepEqual(report.scales, readScales(doc).scales);
  assert.deepEqual(Object.keys(report), ['selection', 'tokens', 'diagnostics', 'truncated', 'scope', 'colourRoles', 'scales']);
  // A step is a declared consumer of its token, as any role's resource is.
  assert.deepEqual(report.tokens.find(t => t.path === 'color.ramp.tide.3')?.declaredConsumers?.map(c => c.roleId), ['tide']);
  for (const plain of [fixture('no-map'), fixture('mapping'), {}]) {
    const answer = inspectTokenDocument(plain);
    assert.equal('scales' in answer, false);
    assert.deepEqual(Object.keys(answer), ['selection', 'tokens', 'diagnostics', 'truncated', 'scope', 'colourRoles']);
  }
  assert.deepEqual(inspectTokenDocument(twoLooks(), { selection: { Look: 'night' } }).scales?.[0]?.steps.map(step => step.value), ['#1b2220', '#3a4643']);
});

test('an asset step, a repeated step and every step past the 64th are left out and reported at their pointer', () => {
  const doc = fixture('scales');
  const tide = roles(doc)[0]!;
  const many = Array.from({ length: MAX_SCALE_STEPS + 3 }, (_, i) => ({ type: 'token', path: `color.many.${i + 1}` }));
  tide.resources = [
    { type: 'token', path: 'color.ramp.tide.1' },
    { type: 'asset', id: 'harbour/logo/primary' },
    { type: 'token', path: 'color.ramp.tide.1' },
    { type: 'token', path: 'color.ramp.tide.missing' },
  ];
  roles(doc).push({ id: 'many', label: 'Many', group: 'scale', resources: many });
  const { scales, issues } = readScales(doc);
  assert.deepEqual(scales[0]!.steps, [
    { path: 'color.ramp.tide.1', type: 'color', value: '#e6f0f5' },
    { path: 'color.ramp.tide.missing', type: null, value: null },
  ]);
  assert.equal(scales[1]!.steps.length, MAX_SCALE_STEPS);
  const base = `/$extensions/${TOKEN_EXT}/brandSystem/roles`;
  assert.deepEqual(issues.map(issue => issue.pointer), [`${base}/0/resources/1`, `${base}/0/resources/2`, `${base}/1/resources/${MAX_SCALE_STEPS}`]);
  assert.match(issues[0]!.message, /asset is left out/);
  assert.match(issues[2]!.message, /first 64 steps/);
  const diagnostics = inspectTokenDocument(doc).diagnostics;
  for (const issue of issues) assert.ok(diagnostics.some(d => d.code === 'unsupported' && d.path === issue.pointer && d.message === issue.message), issue.pointer);
  assert.ok(diagnostics.some(d => d.code === 'missing' && d.path === 'color.ramp.tide.missing'), 'a missing step is reported as any declared role\'s missing token is');
});

test('a record that does not validate gives no scales', () => {
  const doc = fixture('scales');
  (((doc.$extensions as Rec)[TOKEN_EXT] as Rec).brandSystem as Rec).schemaVersion = 2;
  assert.deepEqual(readScales(doc), { scales: [], issues: [] });
  assert.equal('scales' in inspectTokenDocument(doc), false);
  assert.deepEqual(proposeScales(doc), []);
  assert.equal(declareScales(doc, [{ id: 'reef', label: 'Reef', steps: ['color.reef.100', 'color.reef.300'] }]).ok, false);
});

test('nearestScaleStep gives the closest colour step, the earlier one on a tie, and null when nothing compares', () => {
  const tide = readScales(fixture('scales')).scales[0]!;
  assert.deepEqual({ ...nearestScaleStep(tide, '#80a8c0'), distance: undefined }, { index: 2, path: 'color.ramp.tide.3', value: '#7fa9c2', distance: undefined });
  assert.equal(nearestScaleStep(tide, '#1d3445')?.distance, 0);
  assert.equal(nearestScaleStep(tide, 'rgb(230 240 245)')?.path, 'color.ramp.tide.1');
  const tied = { steps: [{ path: 'a', type: 'color', value: '#000000' }, { path: 'b', type: 'color', value: '#000000' }] };
  assert.equal(nearestScaleStep(tied, '#111111')?.path, 'a');
  const mixed = { steps: [
    { path: 'size', type: 'dimension', value: { value: 4, unit: 'px' } },
    { path: 'gone', type: null, value: null },
    { path: 'clear', type: 'color', value: 'transparent' },
    { path: 'ink', type: 'color', value: '#203546' },
  ] };
  assert.equal(nearestScaleStep(mixed, '#ffffff')?.path, 'ink');
  assert.equal(nearestScaleStep(tide, 'not a colour'), null);
  assert.equal(nearestScaleStep(tide, 'transparent'), null);
  assert.equal(nearestScaleStep(null, '#ffffff'), null);
  assert.equal(nearestScaleStep({ steps: [] }, '#ffffff'), null);
});

test('declareScales writes a scale role the reader finds, and refuses what would not read', () => {
  const doc = fixture('scales');
  const before = structuredClone(doc);
  const edit = declareScales(doc, [{ id: 'reef', label: 'Reef', description: 'Green water.', steps: ['color.reef.100', 'color.reef.300', 'color.reef.500'] }]);
  assert.ok(edit.ok, JSON.stringify(edit));
  assert.equal(edit.changed, true);
  assert.deepEqual(roles(edit.doc).at(-1), { id: 'reef', label: 'Reef', description: 'Green water.', group: 'scale', resources: [
    { type: 'token', path: 'color.reef.100' }, { type: 'token', path: 'color.reef.300' }, { type: 'token', path: 'color.reef.500' },
  ] });
  assert.deepEqual(readScales(edit.doc).scales.map(scale => scale.id), ['tide', 'reef']);
  assert.deepEqual(doc, before, 'the source is cloned before the write');

  // A file with no brand record gets one, as the colour role edits do.
  const bare = fixture('no-map');
  const made = declareScales({ ...bare, color: { ...(bare.color as Rec), step: { 1: { $value: '#ffffff' }, 2: { $value: '#000000' } } } }, [{ id: 'grey', label: 'Grey', steps: ['color.step.1', 'color.step.2'] }]);
  assert.ok(made.ok, JSON.stringify(made));
  assert.deepEqual(readScales(made.doc).scales[0]!.steps.map(step => step.value), ['#ffffff', '#000000']);

  const nothing = declareScales(doc, []);
  assert.ok(nothing.ok);
  assert.equal(nothing.changed, false);
  assert.equal(nothing.doc, doc);

  for (const [spec, reason] of [
    [{ id: 'tide', label: 'Tide again', steps: ['color.reef.100', 'color.reef.300'] }, /already a role/],
    [{ id: 'Reef', label: 'Reef', steps: ['color.reef.100', 'color.reef.300'] }, /lowercase letters/],
    [{ id: 'reef', label: 'Reef', steps: ['color.reef.100'] }, /from 2 to 64 steps/],
    [{ id: 'reef', label: 'Reef', steps: ['color.reef.100', 'color.reef.100'] }, /lists a step twice/],
    [{ id: 'reef', label: 'Reef', steps: ['color.reef.100', 'font.brand'] }, /font\.brand of the scale reef is not a colour/],
    [{ id: 'reef', label: '', steps: ['color.reef.100', 'color.reef.300'] }, /needs a label/],
  ] as const) {
    const refused = declareScales(doc, [spec]);
    assert.equal(refused.ok, false, spec.id);
    if (!refused.ok) assert.match(refused.reasons.join(' '), reason);
  }
  // Every step must be a colour in every look.
  const looks = twoLooks();
  (looks.night as { color: Rec }).color.tint = { 1: { $value: '#101010' }, 2: { $value: '#202020' } };
  const partial = declareScales(looks, [{ id: 'tint', label: 'Tint', steps: ['color.tint.1', 'color.tint.2'] }]);
  assert.equal(partial.ok, false);
});

test('the mapping step proposes a scale for each group of numbered colours it has not declared', () => {
  const doc = fixture('scales');
  assert.deepEqual(proposeScales(doc), [
    { id: 'reef', label: 'Reef', group: 'color.reef', steps: ['color.reef.100', 'color.reef.300', 'color.reef.500'], colours: ['#e3f2ec', '#8fcbb3', '#3d8f73'] },
  ]);
  // A colour role row already takes the word, so the scale takes another id.
  const mapping = fixture('mapping');
  assert.ok(proposeTokenMapping(mapping).colourRoles.some(row => row.id === 'accent'));
  assert.deepEqual(proposeScales(mapping).map(scale => [scale.id, scale.label, scale.steps]), [
    ['accent-scale', 'Accent', ['color.accent.100', 'color.accent.600', 'color.accent.900']],
  ]);
  // Steps sort by number, not text; one step is not a scale; groups that hold uses are left out.
  const numbers = { color: { $type: 'color',
    sea: { 900: { $value: '#102030' }, 50: { $value: '#f0f4f8' }, 100: { $value: '#d0dce8' } },
    lone: { 1: { $value: '#123456' } },
    semantic: { primary: { $value: '#102030' }, step: { 1: { $value: '#ffffff' }, 2: { $value: '#000000' } } },
    spectrum: { 1: { $value: '#aa0000' }, 2: { $value: '#00aa00' } },
  } };
  assert.deepEqual(proposeScales(numbers).map(scale => [scale.id, scale.steps]), [['sea', ['color.sea.50', 'color.sea.100', 'color.sea.900']]]);
  assert.deepEqual(proposeScales('garbage'), []);
  assert.deepEqual(proposeScales(fixture('no-map')), []);
});

test('the proposal offers scales unkept, so applying it as offered declares none until a person keeps one', () => {
  const doc = fixture('scales');
  const proposal = proposeTokenMapping(doc);
  assert.deepEqual(proposal.scales?.map(scale => [scale.id, scale.keep]), [['reef', false]]);
  assert.equal('scales' in proposeTokenMapping(fixture('no-map')), false, 'a file with no numbered colours gets no field');
  const plain = applyTokenMapping(doc, proposal);
  assert.ok(plain.ok, JSON.stringify(plain));
  assert.deepEqual(readScales(plain.doc).scales.map(scale => scale.id), ['tide']);
  const withoutField = { colourRoles: proposal.colourRoles, mode: proposal.mode, fonts: proposal.fonts };
  const earlier = applyTokenMapping(doc, withoutField);
  assert.ok(earlier.ok && plain.ok);
  assert.deepEqual(earlier.doc, plain.doc, 'a mapping saved before scales existed applies as before');

  const edited = { ...proposal, scales: proposal.scales!.map(scale => ({ ...scale, keep: true })) };
  const read = readTokenMapping(JSON.parse(JSON.stringify(edited)));
  assert.deepEqual(read.scales?.map(scale => [scale.id, scale.steps, scale.colours]), [['reef', ['color.reef.100', 'color.reef.300', 'color.reef.500'], []]]);
  const applied = applyTokenMapping(doc, edited);
  assert.ok(applied.ok, JSON.stringify(applied));
  assert.equal(applied.changed, true);
  assert.deepEqual(readScales(applied.doc).scales.map(scale => scale.id), ['tide', 'reef']);
  const off = applyTokenMapping(doc, { ...edited, scales: edited.scales.map(scale => ({ ...scale, keep: false })) });
  assert.ok(off.ok);
  assert.deepEqual(readScales(off.doc).scales.map(scale => scale.id), ['tide']);

  for (const scales of [
    'reef',
    [{ ...edited.scales[0], id: 'Not an id' }],
    [{ ...edited.scales[0], steps: ['color.reef.100'] }],
    [{ ...edited.scales[0], steps: ['color.reef.100', '$bad'] }],
    [{ ...edited.scales[0], keep: 'yes' }],
    [edited.scales[0], edited.scales[0]],
  ]) assert.throws(() => readTokenMapping({ ...edited, scales }), /Invalid token mapping at \/scales/);
  const missing = applyTokenMapping(doc, { ...edited, scales: [{ ...edited.scales[0]!, steps: ['color.reef.100', 'color.reef.missing'] }] });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.match(missing.reasons.join(' '), /color\.reef\.missing of the scale reef is not a colour in every look/);
  assert.deepEqual(doc, fixture('scales'));
});

test('a real host answers inspect() with scales and conforms', async () => {
  const window = new JSDOM('<!doctype html><html><body></body></html>').window;
  const host = await createCliBridge({ dom: window as never, profile: {}, tokensDocument: fixture('scales') } as never) as HostV1;
  const report = await runHostConformance(host);
  assert.ok(report.ok, formatConformance(report));
  const inspection = await host.tokens!.inspect!();
  assert.deepEqual(inspection.scales?.map(scale => [scale.id, scale.steps.length]), [['tide', 5]]);
  assert.equal(nearestScaleStep(inspection.scales![0], '#4b7e9c')?.path, 'color.ramp.tide.4');
  const plain = await createCliBridge({ dom: window as never, profile: {}, tokensDocument: fixture('no-map') } as never) as HostV1;
  assert.equal('scales' in await plain.tokens!.inspect!(), false);
});

test('lolly system import --dry-run --json lists the offered scales; keeping one in --map declares the scale', async () => {
  const { spawnSync } = await import('node:child_process');
  const { mkdtemp, readFile, rm, writeFile } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = await mkdtemp(join(tmpdir(), 'lolly-scales-'));
  const source = new URL('./fixtures/tokens/harbour-scales.json', import.meta.url).pathname;
  const run = (args: string[], state: string) => spawnSync(process.execPath, ['shells/cli/bin/lolly.ts', 'system', 'import', source, ...args], {
    cwd: new URL('..', import.meta.url), encoding: 'utf8', timeout: 60_000,
    env: { ...process.env, LOLLY_PROFILE: 'lolly-start', LOLLY_STATE_DIR: join(dir, state), NO_COLOR: '1' },
  });
  const stored = async (state: string): Promise<Rec> => JSON.parse(await readFile(join(dir, state, 'design-systems', 'harbour-scales', 'tokens.json'), 'utf8'));
  try {
    const dry = run(['--dry-run', '--json'], 'dry');
    assert.equal(dry.status, 0, dry.stderr);
    const mapping = JSON.parse(dry.stdout).result.mapping as { scales: Array<{ id: string; keep: boolean; steps: string[] }> };
    assert.deepEqual(mapping.scales.map(scale => [scale.id, scale.keep, scale.steps.length]), [['reef', false, 3]]);
    const suggested = run(['--map=suggested', '--json'], 'suggested');
    assert.equal(suggested.status, 0, suggested.stderr);
    assert.deepEqual(readScales(await stored('suggested')).scales.map(scale => scale.id), ['tide']);
    const map = join(dir, 'map.json');
    await writeFile(map, JSON.stringify({ ...JSON.parse(dry.stdout).result.mapping, scales: mapping.scales.map(scale => ({ ...scale, keep: true })) }));
    const kept = run([`--map=${map}`, '--json'], 'kept');
    assert.equal(kept.status, 0, kept.stderr);
    assert.deepEqual(readScales(await stored('kept')).scales.map(scale => scale.id), ['tide', 'reef']);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

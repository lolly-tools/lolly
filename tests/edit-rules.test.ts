// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { editNames } from '../engine/src/edit-names.ts';
import { editableScalar, resolveEditPatch } from '../engine/src/edit-rules.ts';
import { buildInputModel } from '../engine/src/inputs.ts';
import { loadTool, type ToolManifest } from '../engine/src/loader.ts';
import { validateManifest } from '../engine/src/validate.ts';
import { bundledToolFiles, readLollyFile, writeToolLollyFile } from '../packages/node-shell/src/lolly-file.ts';
import { readToolManifest, toolDirs } from '../packages/node-shell/src/content-roots.ts';

const poster = {
  id: 'unknown-poster', name: 'Open evening', version: '1.0.0', engineVersion: '^1.0.0', status: 'experimental',
  render: { width: 320, height: 200, formats: ['svg'] },
  inputs: [
    { id: 'action', type: 'text', label: 'Call to action', editAliases: ['Invitation'] },
    { id: 'backgroundColor', type: 'color', label: 'Background colour' },
    { id: 'copies', type: 'number', label: 'Quantity' },
    { id: 'shape', type: 'select', options: [{ value: 'r', label: 'Rounded', aliases: ['smooth'] }] },
    { id: 'site', type: 'url', label: 'Event URL' },
  ],
};
const palette = [{ name: 'Flame', value: '#ff562a' }];
const patch = { CTA: '  Bring Friends  ', bg_color: 'red', qty: '2', shape: 'roudned', 'event link': 'https://example.org/Mixed' };

test('an unfamiliar .lolly and remote manifest yield the same decisions, with no tool registration', async () => {
  const enc = new TextEncoder();
  const files = new Map([['tool.json', enc.encode(JSON.stringify(poster))], ['template.html', enc.encode('<svg>{{action}}</svg>')]]);
  const bundle = bundledToolFiles(readLollyFile(writeToolLollyFile({ files }), { allowTool: true }))!;
  for (const trustClass of ['sideloaded-consented', 'remote-untrusted'] as const) {
    const source = trustClass === 'remote-untrusted' ? files : bundle;
    const tool = await loadTool(poster.id, async path => {
      const bytes = source.get(path.slice(poster.id.length + 1));
      if (!bytes) throw new Error('absent');
      return new TextDecoder().decode(bytes);
    }, { trustClass });
    const fields = buildInputModel(tool.manifest);
    const before = structuredClone(fields);
    const plan = resolveEditPatch(fields, Object.entries(patch), palette);
    assert.equal(plan.kind, 'resolved');
    assert.deepEqual(plan.edits.map(e => [e.id, e.value]), [
      ['action', patch.CTA], ['backgroundColor', '#ff562a'], ['copies', 2], ['shape', 'r'], ['site', patch['event link']],
    ]);
    assert.deepEqual(plan.edits.map(e => e.rule), ['initials', 'synonym', 'synonym', 'id', 'synonym']);
    for (const spelling of ['Invitation', 'invitatoin', 'invitaton', 'invittation', 'invitxtion']) {
      const hit = editNames(fields)(spelling);
      assert.ok(hit.kind === 'matched' && hit.item.id === 'action', spelling);
    }
    assert.deepEqual(fields, before);
  }
});

test('stable ids win, ties never depend on order, hidden or locked rivals never drop out', () => {
  const first = { id: 'primary', type: 'text', label: 'Call to action', editAliases: ['Banner'] };
  const second = { id: 'secondary', type: 'text', label: 'Click to apply', editAliases: ['Banner'], locked: true };
  for (const fields of [[first, second], [second, first]]) {
    for (const key of ['CTA', 'banner', 'bannre']) {
      assert.deepEqual(resolveEditPatch(fields, [[key, 'x']], []), { kind: 'ambiguous-input' });
    }
    assert.equal(resolveEditPatch(fields, [['primary', 'x'], ['secondary', 'y']], []).kind, 'unavailable');
    assert.equal(resolveEditPatch(fields, [['primary', 'x'], ['call-to-action', 'y']], []).kind, 'duplicate');
    assert.equal(resolveEditPatch(fields, [['click to apply', 'x']], [], { allowed: f => f === first }).kind, 'unavailable');
    assert.equal(resolveEditPatch(fields, [['primary', 'x'], ['unknown', 'y']], []).kind, 'unknown');
  }
  const original = { id: 'Banner', type: 'text' };
  const exact = editNames([first, second, original])('Banner');
  assert.ok(exact.kind === 'matched' && exact.item === original);
});

test('no rewrites for private fields, structured inputs, paths, numeric suffixes or unrelated words', () => {
  for (const extra of [{ sharePrivacy: 'personal' }, { bindToProfile: 'name' }, { visible: false }, { type: 'asset' },
    { type: 'blocks' }, { type: 'vector' }, { type: 'file' }, { type: 'table' }, { type: 'future-control' }]) {
    const field = { id: 'note', type: 'text', editAliases: ['Memo'], ...extra };
    assert.deepEqual(resolveEditPatch([field], [['Memo', 'personal']], []), { kind: 'unavailable' });
  }
  const find = editNames([{ id: 'station1' }, { id: 'date' }, { id: 'description' }]);
  for (const bad of ['station2', 'station', 'data', '../date', 'date.name', '__proto__', 'constructor', 'xdexcription', 'desc/ription', 'x'.repeat(4096)]) {
    assert.equal(find(bad).kind, 'unknown', bad);
  }
  for (const aliases of [[''], [' '], ['a\nb'], ['x','x'], ['x'.repeat(65)], [1], Array.from({ length: 13 }, (_, i) => String(i))]) {
    assert.ok(!validateManifest({ ...poster, inputs: [{ ...poster.inputs[0], editAliases: aliases }] }).valid);
  }
});

test('switch words are typed only for a declared switch', () => {
  const fields = [{ id: 'active', type: 'boolean' }, { id: 'copy', type: 'text' }];
  for (const [word, value] of Object.entries({ ON: true, yes: true, No: false, off: false })) {
    const plan = resolveEditPatch(fields, [['active', word], ['copy', word]], []);
    assert.ok(plan.kind === 'resolved');
    assert.deepEqual(plan.edits.map(e => e.value), [value, word]);
  }
});

test('swatch decisions are per request and never silently pick a distant or ambiguous colour', () => {
  const field = { id: 'surface', type: 'color' };
  const decide = (value: string, colors = palette) => resolveEditPatch([field], [['surface', value]], colors);
  assert.equal(decide('red', []).kind, 'no-palette');
  assert.equal(decide('blue').kind, 'review');
  assert.equal(decide('Flame', [...palette, { name: 'flame', value: '#000000' }]).kind, 'ambiguous-swatch');
  const exact = decide('#F00');
  assert.ok(exact.kind === 'resolved' && exact.edits[0]?.value === '#FF0000');
  const token = decide('{color.surface.main}');
  assert.ok(token.kind === 'resolved' && token.edits[0]?.value === '{color.surface.main}');
});

test('catalog sweep: every exact id keeps its identity and every scalar label resolves to its owner or a tie', () => {
  let count = 0;
  for (const id of toolDirs().keys()) {
    const { inputs } = readToolManifest(id) as ToolManifest;
    const find = editNames(inputs);
    for (const input of inputs) {
      const hit = find(input.id);
      assert.ok(hit.kind === 'matched' && hit.item === input, id + '/' + input.id);
      if (!editableScalar(input)) continue;
      count++;
      // A likely misspelling must never select an unrelated approximate
      // target. Exact words still belong to the author who declared them.
      const word = input.id.toLowerCase();
      if (/^[a-z]{6,64}$/.test(word)) {
        for (let i = 1; i < word.length - 1; i++) {
          if (word[i] === word[i + 1]) continue;
          const swapped = word.slice(0, i) + word[i + 1]! + word[i]! + word.slice(i + 2);
          const near = find(swapped);
          if (near.kind === 'matched' && near.rule !== 'id' && near.rule !== 'label') {
            assert.equal(near.item, input, id + '/' + swapped);
          }
        }
      }
      for (const label of [input.label, ...(input.editAliases ?? [])]) {
        if (!label || inputs.some(i => i.id === label)) continue;
        const name = find(label);
        if (label.trim() && label.length <= 128) assert.notEqual(name.kind, 'unknown', id + '/' + label);
        if (name.kind === 'matched') assert.equal(name.item, input, id + '/' + label);
        if (name.kind === 'ambiguous') assert.ok(name.items.includes(input));
      }
    }
  }
  assert.ok(count > 0);
});

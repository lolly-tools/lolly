// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contentRoots, readToolManifestText, toolFile } from '../../../../packages/node-shell/src/content-roots.ts';
import { expandQuery } from '../../../../engine/src/url-pack.ts';
import { exampleUrl, releaseExamples, type Example } from './release-examples.ts';
import { landscapes } from './landscape-gallery.ts';
import { hasUnsavedEditors, protectDocumentUnload } from './document-unload.ts';

test('release examples reopen only declared controls and the recorded document look', async () => {
  const demo = contentRoots({ profile: 'lolly-demo' });
  for (const id of Object.keys(releaseExamples) as Example[]) {
    const { tool, values } = releaseExamples[id];
    const url = new URL(await exampleUrl(id), 'https://lolly.tools');
    if (tool === null) {
      assert.equal(id, 'music');
      assert.equal(url.hash, '#/music?style=sugar&seed=7&bars=64');
      continue;
    }
    assert.equal(url.pathname, '/t/' + tool);
    assert.ok(url.href.length < 2048, id);
    const query = await expandQuery(url.search.slice(1));
    assert.deepEqual(Object.fromEntries(new URLSearchParams(query)), values);
    const manifest = JSON.parse(readToolManifestText(tool, demo));
    for (const [key, value] of Object.entries(values)) {
      if (key === '_themes') {
        const themes: Record<string, string> = { chart: 'spring', conference: 'afternoon' };
        assert.ok(themes[id]);
        assert.deepEqual(JSON.parse(value), { '': 'dark', colourway: themes[id] });
        continue;
      }
      // Canvas dimensions are URL fields shared by all resizable tools.
      if (key === 'w' || key === 'h') {
        assert.ok(Number(value) > 0);
        continue;
      }
      const input = manifest.inputs.find((i: { id: string }) => i.id === key);
      assert.ok(input, tool + ' ' + key);
      if (input.options)
        assert.ok(
          input.options.some((o: { value: string }) => o.value === value),
          tool + ' ' + key + ' ' + value
        );
      if (key === 'landscape')
        assert.deepEqual(
          input.options.map((o: { value: string }) => o.value),
          landscapes
        );
    }
  }
});

test('the coast example opens the bundled poster area with credit and transparent water', () => {
  const demo = contentRoots({ profile: 'lolly-demo' });
  const file = toolFile('street-map', 'templates/city-poster.json', demo);
  assert.ok(file);
  const { values } = JSON.parse(readFileSync(file, 'utf8'));
  const example = releaseExamples.destination.values;
  assert.equal(example.city, values.city);
  assert.equal(example.view, values.view);
  assert.equal(example.mapStyle, 'cutout');
  assert.equal(example.showCredit, 'true');
});

test('the leave warning follows edits, export, the next edit and editor teardown', () => {
  const target = new EventTarget() as Window;
  const view = new EventTarget() as HTMLElement;
  let dirty = false;
  const stop = protectDocumentUnload(target, view, () => dirty);
  const check = (warn: boolean) => {
    assert.equal(target.dispatchEvent(new Event('beforeunload', { cancelable: true })), !warn);
    assert.equal(hasUnsavedEditors(), warn);
  };
  check(false);
  dirty = true;
  view.dispatchEvent(new Event('lolly-session-status'));
  check(true);
  dirty = false;
  view.dispatchEvent(new Event('lolly:export-complete'));
  check(false);
  dirty = true;
  view.dispatchEvent(new Event('lolly-session-status'));
  check(true);
  stop();
  check(false);
});

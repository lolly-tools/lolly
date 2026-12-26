// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { expandQuery } from '../../../../engine/src/url-pack.ts';
import { exampleUrl, releaseExamples, type Example } from './release-examples.ts';
import { landscapes } from './landscape-gallery.ts';
import { hasUnsavedEditors, protectDocumentUnload } from './document-unload.ts';

test('every example reopens through the tool URL with only declared inputs', async () => {
  for (const id of Object.keys(releaseExamples) as Example[]) {
    const { tool, values } = releaseExamples[id];
    const url = new URL(await exampleUrl(id), 'https://lolly.tools');
    assert.equal(url.pathname, '/t/' + tool);
    assert.ok(url.href.length < 2048, id);
    const query = await expandQuery(url.search.slice(1));
    assert.deepEqual(Object.fromEntries(new URLSearchParams(query)), values);
    const manifest = JSON.parse(
      readFileSync(new URL('../../../../community/' + tool + '/tool.json', import.meta.url), 'utf8')
    );
    for (const [key, value] of Object.entries(values)) {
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

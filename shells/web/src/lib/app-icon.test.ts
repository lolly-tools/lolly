// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { wireAppIcon } from './app-icon.ts';

test('icon picker reads the active choice and only changes selection after OS confirmation', async t => {
  const dom = new JSDOM('<fieldset hidden data-app-icons></fieldset>');
  const doc = dom.window.document;
  t.after(() => dom.window.close());
  const calls: unknown[] = [];
  await wireAppIcon(doc.body, async (command, args) => {
    assert.equal(command, 'app_icon');
    calls.push(args?.choice);
    if (args?.choice === 'beach') throw new Error('declined');
    return args?.choice ?? 'spearmint';
  });
  const selected = () => doc.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.value;
  assert.equal(selected(), 'spearmint');
  assert.deepEqual(calls, [null]);
  doc.querySelector<HTMLButtonElement>('[value="spring"]')!.click();
  assert.equal(selected(), 'spearmint');
  await Promise.resolve();
  assert.equal(selected(), 'spring');
  doc.querySelector<HTMLButtonElement>('[value="beach"]')!.click();
  await Promise.resolve();
  assert.equal(selected(), 'spring');
  assert.ok(doc.querySelector('[role="status"]')?.textContent);
  assert.deepEqual(calls, [null, 'spring', 'beach']);
  await wireAppIcon(doc.body, async () => { throw new Error('unsupported'); });
  assert.equal(doc.querySelector('fieldset')!.hidden, true);
});

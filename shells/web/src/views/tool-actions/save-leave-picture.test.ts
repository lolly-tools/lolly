// SPDX-License-Identifier: MPL-2.0
/**
 * Save & leave keeps its picture. The Projects tile is drawn from the tool's canvas,
 * and leaving takes that canvas away, so a save that is followed by leaving has to
 * wait for the picture (for a bounded time) before it returns.
 *
 * A source contract, like tool-leave-wiring.test.ts beside the view: the save
 * routine reaches the export path, whose stylesheet imports need a browser.
 *
 * Run directly:
 *   node --test shells/web/src/views/tool-actions/save-leave-picture.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';

const read = (rel: string): string => readFileSync(new URL(rel, import.meta.url), 'utf8');
const saving = read('./saving.ts');
const toolFeature = [read('../tool.ts'), ...readdirSync(new URL('../tool/', import.meta.url)).filter(name => name.endsWith('.ts') && !name.endsWith('.test.ts')).map(name => read(`../tool/${name}`))].join('\n');

test('a save that is followed by leaving waits for its picture, for a bounded time', () => {
  assert.match(saving, /export const LEAVE_WAITS_FOR_PICTURE_MS = \d+;/);
  assert.match(saving, /else if \(opts\?\.leaving\) await Promise\.race\(\[thumbnail, new Promise<void>\(\(resolve\) => setTimeout\(resolve, LEAVE_WAITS_FOR_PICTURE_MS\)\)\]\);/);
  // The record is written before the wait, so a slow picture never delays the save itself.
  assert.ok(saving.indexOf('await host.state.save(slot, data, null)') < saving.indexOf('opts?.leaving'));
});

test('every save that leaves the tool says so: both Unsaved edits dialogs and the save before an update', () => {
  const leavingSaves = toolFeature.match(/save!?\??\.?\(null, \{ leaving: true \}\)/g) ?? [];
  assert.equal(leavingSaves.length, 3);
  // No dialog or update path is left calling the plain save and then leaving.
  assert.doesNotMatch(toolFeature, /await actionsApi!\.save!\(\)\) (go\(\)|navigateTo)/);
  assert.doesNotMatch(toolFeature, /actionsApi\?\.save\?\.\(\)\) === true/);
});

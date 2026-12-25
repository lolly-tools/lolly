// SPDX-License-Identifier: MPL-2.0
/**
 * QR Code manifest UX invariants and browser-free admission guard.
 *
 * `community/qr-code/tool.json` stays at 2.12.1 until a browser re-measures
 * `community/qr-code/browser-free.json`, because `toolSourceDigest` hashes the
 * exact manifest bytes. These checks document the current first-open surface
 * and verify every curated example renders cleanly.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { matchesShowIf, type InputValue } from '../engine/src/inputs.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import {
  BROWSER_FREE_FILE,
  browserFreeStatus,
  toolSourceDigest,
} from '../packages/node-shell/src/browser-free-record.ts';
import { baseHost } from './helpers/host.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const COMMUNITY = join(ROOT, 'community');
const SKIP = !existsSync(COMMUNITY) && 'community pack not mounted';
const fetchFile = (path: string) => readFile(join(COMMUNITY, path), 'utf8');
const tool: any = SKIP ? null : await loadTool('qr-code', fetchFile);

test('qr-code keeps browser-free admission intact and declares section icons', { skip: SKIP }, () => {
  const manifest = tool.manifest;
  assert.equal(manifest.version, '2.12.1');
  assert.equal(manifest.isolate, true);

  const record = JSON.parse(readFileSync(join(COMMUNITY, 'qr-code', BROWSER_FREE_FILE), 'utf8'));
  assert.deepEqual(
    browserFreeStatus(record, { id: 'qr-code', version: manifest.version, digest: toolSourceDigest('qr-code') }),
    { admitted: true },
  );

  const sections = [...new Set<string>(manifest.inputs.flatMap((i: any) => (i.section ? [i.section] : [])))];
  assert.deepEqual(sections, ['Setup', 'Bars', 'Modules', 'Logo', 'Call to action']);
  for (const name of sections) {
    assert.ok(manifest.render.sectionIcons?.[name], `section "${name}" has an icon`);
  }
});

test('qr-code keeps default make-url view concise despite 30 flat payload fields', { skip: SKIP }, async () => {
  const rt = await createRuntime(tool, baseHost(), { url: 'https://lolly.tools' });
  const model = rt.getModel();
  const values = Object.fromEntries(model.map((item: any) => [item.id, item.value]));
  const visibleFlat = model
    .filter((item: any) => !item.section && matchesShowIf(item.showIf, values))
    .map((item: any) => item.id);
  assert.deepEqual(visibleFlat, ['mode', 'url', 'color', 'background', 'transparentBg', 'motion', 'convertPaths']);
});

test('qr-code curated examples reference valid inputs and render SVG output', { skip: SKIP }, async () => {
  const examples: Array<{ label: string; values: Record<string, InputValue> }> = tool.manifest.examples;
  assert.equal(examples.length, 8);

  const byId = new Map<string, any>(tool.manifest.inputs.map((i: any) => [i.id, i]));
  for (const example of examples) {
    for (const key of Object.keys(example.values)) {
      assert.ok(byId.has(key), `${example.label}: unknown input "${key}"`);
    }
    const rt = await createRuntime(tool, baseHost(), example.values);
    const svg = rt.getHydratedString('{{{svgContent}}}') as string;
    assert.match(svg, /<svg\b/, `${example.label}: emits an SVG`);
  }
});

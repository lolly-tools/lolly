// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildInputModel, updateInput, resolveSelectOptionValue } from '../engine/src/inputs.ts';
import { validateDocument } from '../engine/src/document-api.ts';
import type { ToolManifest } from '../engine/src/loader.ts';
import { createNodeDesignSystem } from '@lolly-tools/node-shell/design-systems';
import { designSystemForRun, parseDraftMarkFlag } from '../shells/cli/src/run.ts';

const SAMPLE_MANIFEST: ToolManifest = {
  id: 'alias-demo',
  name: 'Alias Demo',
  version: '1.0.0',
  engineVersion: '^1.0.0',
  category: 'social',
  status: 'community',
  render: { width: 800, height: 600, formats: ['svg'] },
  inputs: [
    {
      id: 'theme',
      type: 'select',
      label: 'Theme',
      default: 'brand-dark',
      options: [
        { value: 'brand-dark', label: 'Dark', aliases: ['suse-dark', 'legacy-dark'] },
        { value: 'brand-light', label: 'Light', aliases: ['suse-light'] },
      ],
    },
  ],
};

test('select option aliases normalize to canonical values on init, update and validation (plan 378 M9)', () => {
  const opts = SAMPLE_MANIFEST.inputs[0]!.options;
  assert.equal(resolveSelectOptionValue(opts, 'brand-dark'), 'brand-dark');
  assert.equal(resolveSelectOptionValue(opts, 'suse-dark'), 'brand-dark');
  assert.equal(resolveSelectOptionValue(opts, 'suse-light'), 'brand-light');
  assert.equal(resolveSelectOptionValue(opts, 'unknown'), null);

  const model = buildInputModel(SAMPLE_MANIFEST, { initial: { theme: 'suse-dark' } });
  assert.equal(model[0]!.value, 'brand-dark');

  const updated = updateInput(model, 'theme', 'suse-light');
  assert.equal(updated[0]!.value, 'brand-light');

  const invalidUpdate = updateInput(updated, 'theme', 'does-not-exist');
  assert.equal(invalidUpdate[0]!.value, 'brand-light');

  const okValidation = validateDocument({ kind: 'inputs', manifest: SAMPLE_MANIFEST, value: { theme: 'suse-dark' } });
  assert.equal(okValidation.ok, true);
  assert.deepEqual(okValidation.errors, []);

  const badValidation = validateDocument({ kind: 'inputs', manifest: SAMPLE_MANIFEST, value: { theme: 'nope' } });
  assert.equal(badValidation.ok, false);
});

test('parseDraftMarkFlag accepts on/off and rejects unknown values (plan 378 D10a)', () => {
  assert.equal(parseDraftMarkFlag(undefined), undefined);
  assert.equal(parseDraftMarkFlag('off'), false);
  assert.equal(parseDraftMarkFlag('false'), false);
  assert.equal(parseDraftMarkFlag('0'), false);
  assert.equal(parseDraftMarkFlag('on'), true);
  assert.equal(parseDraftMarkFlag('true'), true);
  assert.throws(() => parseDraftMarkFlag('maybe'), /--draft-mark takes on or off/);
});

test('designSystemForRun passes the active terminal design system to browser-tier renders for all tools (plan 378 M9)', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lolly-378-m9-'));
  const prevState = process.env.LOLLY_STATE_DIR;
  try {
    process.env.LOLLY_STATE_DIR = dir;
    const tokens = { color: { brand: { primary: { $type: 'color', $value: '#0a5c55' } } } };
    await createNodeDesignSystem({
      label: 'Northwind IT',
      source: { kind: 'manual' },
      tokens,
    });

    const res = await designSystemForRun('link-card', undefined, false);
    assert.equal(res.runDesignSystem, null);
    assert.deepEqual(res.pageDesignSystem, tokens);
  } finally {
    if (prevState === undefined) delete process.env.LOLLY_STATE_DIR;
    else process.env.LOLLY_STATE_DIR = prevState;
    rmSync(dir, { recursive: true, force: true });
  }
});

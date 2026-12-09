// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkSingModelProvenance,
  isSingProvenanceGated,
  SING_PROVENANCE_GATE_CODE,
  SING_UNLICENSED_WEIGHTS_GATED,
  SING_UNVERIFIED_PROVENANCE_FILES,
  singClearedPartFiles,
  SingProvenanceGateError,
} from './sing-models.ts';
import { fetchSingModelFile } from './model-prefetch.ts';
import { planSingModelFetch } from '../../../../scripts/fetch-sing-models.ts';

test('provenance gate blocks the four unlicensed rondocode checkpoints by default with sing.provenance-gated', async () => {
  assert.equal(SING_UNLICENSED_WEIGHTS_GATED, true);
  assert.deepEqual([...SING_UNVERIFIED_PROVENANCE_FILES], [
    'rondocode/vec-768.onnx',
    'rondocode/gen_barbara.onnx',
    'rondocode/gen_kizuna.onnx',
    'rondocode/gen_rise.onnx',
  ]);

  for (const gatedFile of SING_UNVERIFIED_PROVENANCE_FILES) {
    assert.equal(isSingProvenanceGated(gatedFile), true);
    const diag = checkSingModelProvenance(gatedFile);
    assert.ok(diag);
    assert.equal(diag.code, SING_PROVENANCE_GATE_CODE);
    assert.equal(diag.file, gatedFile);
    assert.match(diag.message, /sing\.provenance-gated/);
    assert.ok(diag.replacements.some((r) => /Apache-2.0|MIT|OpenRAIL-M/.test(r)));

    await assert.rejects(
      () => fetchSingModelFile(gatedFile, false),
      (err: unknown) => err instanceof SingProvenanceGateError && err.code === 'sing.provenance-gated',
    );
  }

  // Documented Supertonic-3 (OpenRAIL-M) and wav2vec2 (Apache-2.0) assets remain intact and ungated.
  for (const documented of ['supertonic/onnx/tts.json', 'supertonic/LICENSE.txt', 'wav2vec2/vocab.json']) {
    assert.equal(isSingProvenanceGated(documented), false);
    assert.equal(checkSingModelProvenance(documented), null);
  }

  const cleared = singClearedPartFiles();
  for (const gatedFile of SING_UNVERIFIED_PROVENANCE_FILES) {
    assert.ok(!cleared.includes(gatedFile));
  }
  assert.ok(cleared.includes('supertonic/LICENSE.txt'));
  assert.ok(cleared.includes('wav2vec2/vocab.json'));
});

test('fetch-sing-models.ts refuses the four unverified checkpoints unless --allow-unverified-provenance is explicitly passed', () => {
  const defaultPlan = planSingModelFetch([]);
  assert.equal(defaultPlan.allowUnverifiedProvenance, false);
  assert.equal(defaultPlan.gated.length, 4);
  assert.deepEqual(
    defaultPlan.gated.map((d) => d.file).sort(),
    [...SING_UNVERIFIED_PROVENANCE_FILES].sort(),
  );
  for (const diag of defaultPlan.gated) {
    assert.equal(diag.code, 'sing.provenance-gated');
  }
  const stagedNames = defaultPlan.staged.map(([rel]) => rel);
  assert.ok(stagedNames.includes('supertonic/onnx/vocoder.onnx'));
  assert.ok(stagedNames.includes('wav2vec2/vocab.json'));
  assert.ok(!stagedNames.includes('rondocode/vec-768.onnx'));

  const researchPlan = planSingModelFetch(['--allow-unverified-provenance']);
  assert.equal(researchPlan.allowUnverifiedProvenance, true);
  assert.equal(researchPlan.gated.length, 0);
  assert.ok(researchPlan.staged.some(([rel]) => rel === 'rondocode/vec-768.onnx'));
  assert.ok(researchPlan.staged.some(([rel]) => rel === 'rondocode/gen_barbara.onnx'));
});

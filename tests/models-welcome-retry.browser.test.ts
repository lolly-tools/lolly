// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser } from '../packages/node-shell/src/browsers.ts';

const origin = process.env.LOLLY_IMPORT_TEST_URL;
test('first-launch model downloads keep the failure visible and resume at the failed family', { skip: !origin, timeout: 45_000 }, async () => {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.route('**/model-welcome-fixture', route => route.fulfill({ contentType: 'text/html', body: '<body></body>' }));
    await page.route('**/src/lib/model-parts.ts*', route => route.fulfill({ contentType: 'text/javascript', body: `
      export const modelPrecache = async () => null;
      export const modelPartsInfo = async () => ['matte','upscale','ocr'].map(id => ({id,label:id,available:true,allowed:true}));
      export const downloadModelPart = async id => {
        const calls = window.modelCalls ??= [];
        calls.push(id);
        if (calls.length === 2) throw new Error('sample.onnx: connection lost');
      };
    ` }));
    await page.goto(`${origin}/model-welcome-fixture`);
    await page.evaluate(async () => {
      Object.assign(window, { __TAURI_INTERNALS__: { invoke: async () => null } });
      const path = '/src/components/models-welcome.ts';
      await (await import(path)).maybeShowModelsWelcome();
    });
    await page.getByRole('button', { name: /Download AI models/ }).click();
    const error = page.locator('.mw-error');
    await error.waitFor();
    assert.match(await error.innerText(), /upscale.*sample\.onnx: connection lost/);
    await page.getByRole('button', { name: 'Try again' }).click();
    await page.locator('.mw-done').waitFor();
    assert.equal(await error.isVisible(), false);
    assert.deepEqual(await page.evaluate(() => Reflect.get(window, 'modelCalls')), ['matte', 'upscale', 'upscale', 'ocr']);
  } finally { await page.close(); await closeBrowser(); }
});

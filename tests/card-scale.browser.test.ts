// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { chromium } from 'playwright';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { baseHost } from './helpers/host.ts';

test('Card keeps text and spacing proportional from phone previews to full size', async () => {
  const tool = await loadTool('card', path => readFile(new URL('../community/' + path, import.meta.url), 'utf8'));
  const browser = await chromium.launch({ channel: process.env.LOLLY_BROWSER_CHANNEL });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 2200 } });
    for (const [size, width, height] of [
      ['square', 1080, 1080], ['portrait', 1080, 1350], ['og-horizontal', 1200, 630],
    ] as const) {
      const runtime = await createRuntime(tool, baseHost(), {
        kind: 'message', size, brandLogo: false, contentLayout: 'text',
        heading: 'Good ideas start here.', subheading: 'Make something useful. Make it yours.',
        body: 'Start with one clear idea. Let everything else support it.',
      });
      try {
        assert.deepEqual(runtime.hookErrors, []);
        const samples = [];
        for (const previewWidth of [320, 504, width]) {
          await page.setContent(`<style>body{margin:0}${tool.styles}</style><div style="width:${previewWidth}px;height:${previewWidth * height / width}px">${runtime.getHydrated()}</div>`);
          samples.push(await page.locator('.cd-card').evaluate(card => {
            const rect = card.getBoundingClientRect();
            const heading = card.querySelector<HTMLElement>('.cd-heading')!;
            const content = card.querySelector<HTMLElement>('.cd-content')!;
            const boxes = [...card.querySelectorAll('.cd-heading, .cd-subheading, .cd-body')].map(el => el.getBoundingClientRect());
            return {
              font: parseFloat(getComputedStyle(heading).fontSize) / rect.width,
              padding: parseFloat(getComputedStyle(content).paddingLeft) / rect.width,
              fits: boxes.every(box => box.left >= rect.left - 1 && box.right <= rect.right + 1 && box.top >= rect.top - 1 && box.bottom <= rect.bottom + 1),
            };
          }));
        }
        for (const sample of samples) {
          assert.ok(sample.fits, `${size}: readable copy stays inside the canvas`);
          assert.ok(Math.abs(sample.font - samples[0]!.font) < 0.0001, `${size}: heading proportions stay stable`);
          assert.ok(Math.abs(sample.padding - samples[0]!.padding) < 0.0001, `${size}: clear space stays stable`);
        }
      } finally { runtime.destroy(); }
    }
  } finally { await browser.close(); }
});

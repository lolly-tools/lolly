// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { object } from '../src/negotiation.ts';
import { callTool } from '../src/tools.ts';
import { closeBrowser, closeWebShell } from '../src/render.ts';

after(async () => { await closeBrowser(); await closeWebShell(); });

test('the actual browser download carries field notices for HTML tools and PDF', {
  skip: !process.env.LOLLY_WEB_BASE ? 'set LOLLY_WEB_BASE to the candidate web shell' : false,
  timeout: 240_000,
}, async () => {
  for (const [toolId, format, inputs, expected] of [
    ['quote', 'png', { ground: 'surface', accent: '#ffffff', background: '#ffffff' }, /hard to see/],
    ['qr-code', 'pdf', { url: 'https://example.com', color: '#fefefe' }, /Low contrast/],
  ] as const) {
    const r = await callTool('lolly_render', { toolId, format, inputs });
    assert.ok(object(r.structuredContent));
    assert.equal(r.structuredContent.tier, 'B', JSON.stringify(r.content[0]).slice(0, 180));
    assert.match(JSON.stringify(r.content[0]), expected);
    assert.match(String(r.structuredContent.warnings), expected);
    assert.match(JSON.stringify(r.structuredContent.notices), expected);
  }
});

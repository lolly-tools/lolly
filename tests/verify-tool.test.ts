// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluateInvariants, shrinkString } from '../scripts/verify-tool.ts';

test('shrinkString reduces a long failing payload to a minimal counterexample', async () => {
  const input = 'ok-prefix-' + 'x'.repeat(200) + 'BOOM' + 'y'.repeat(200);
  const shrunk = await shrinkString(input, async (candidate) => candidate.includes('BOOM'));
  assert.ok(shrunk.includes('BOOM'));
  assert.ok(shrunk.length < 30, `expected compact shrink, got ${shrunk.length}: ${shrunk}`);
});

test('evaluateInvariants catches hook errors, NaN leaks, unescaped script and silent QR failures', () => {
  assert.equal(
    evaluateInvariants('quote-card', { name: 'err', inputId: 'quote', value: 'x' }, 'x', {
      ok: false, html: '', notices: {}, error: 'boom',
    })?.code,
    'hook.error',
  );
  assert.equal(
    evaluateInvariants('chart', { name: 'nan', inputId: 'data', value: 'a' }, 'a', {
      ok: true, html: '<svg><text>NaN</text></svg>', notices: {},
    })?.code,
    'render.leak',
  );
  assert.equal(
    evaluateInvariants('quote-card', { name: 'xss', inputId: 'quote', value: '<script>alert(1)</script>', checks: ['xss-escaped'] }, '<script>alert(1)</script>', {
      ok: true, html: '<div><script>alert(1)</script></div>', notices: {},
    })?.code,
    'render.xss',
  );
  assert.equal(
    evaluateInvariants('qr-code', { name: 'empty', inputId: 'url', value: 'https://example.org', checks: ['qr-nonempty-or-notice'] }, 'https://example.org', {
      ok: true, html: '<svg></svg>', notices: {},
    })?.code,
    'qr.silent-empty',
  );
  assert.equal(
    evaluateInvariants('qr-code', { name: 'noticed', inputId: 'url', value: 'too-long', checks: ['qr-nonempty-or-notice'] }, 'too-long', {
      ok: true, html: '<svg></svg>', notices: { url: { tone: 'error', text: 'Too long' } },
    }),
    null,
  );
});

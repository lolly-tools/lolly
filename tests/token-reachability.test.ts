// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildReachabilityReport, extractToolTokenRefs } from '../scripts/token-reachability.ts';

test('extractToolTokenRefs captures DTCG refs, CSS vars and literal host.tokens calls', () => {
  const refs = extractToolTokenRefs('sample', 'community', {
    'tool.json': '{"default":"{color.brand.primary}"}',
    'styles.css': '.x { color: var(--color-brand-primary); background: var(--sp-2); }',
    'hooks.js': "const c = host.tokens.get('color.surface.canvas');",
  });
  assert.equal(refs.dynamic, false);
  assert.deepEqual(refs.tokens, ['color.brand.primary', 'color.surface.canvas']);
  assert.deepEqual(refs.cssVars, ['--color-brand-primary', '--sp-2']);
});

test('extractToolTokenRefs flags dynamic token lookups conservatively', () => {
  const refs = extractToolTokenRefs('dyn', 'community', {
    'hooks.js': 'const k = pick(); const c = host.tokens.get(k);',
  });
  assert.equal(refs.dynamic, true);
});

test('buildReachabilityReport separates affected, manualCheck and unaffected tools', () => {
  const tools = [
    extractToolTokenRefs('a', 'community', { 'tool.json': '{color.brand.primary}' }),
    extractToolTokenRefs('b', 'community', { 'tool.json': '{color.neutral.bg}' }),
    extractToolTokenRefs('c', 'community', { 'hooks.js': 'host.tokens.resolve(name)' }),
  ];
  const report = buildReachabilityReport(tools, 'color.brand');
  assert.deepEqual(report.affected, ['a']);
  assert.deepEqual(report.unaffected, ['b']);
  assert.deepEqual(report.manualCheck, ['c']);
});

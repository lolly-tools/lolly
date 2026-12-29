// SPDX-License-Identifier: MPL-2.0
/**
 * Intent classification (plans/103 M0). Pins that the FIRST token decides, that
 * find/make verbs route away from docs, that a question stays 'docs', and that
 * folding makes it case- and diacritic-insensitive.
 *
 * Run directly:  node --test shells/web/src/lib/ask/intent.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tokenize } from '../search/match.ts';
import { askLookup, classifyIntent, madeThing } from './intent.ts';

test('question words and the empty query default to docs', () => {
  for (const q of ['how do I export a PNG', 'what is a brand pack', 'why is my logo blurry', '', '   ']) {
    assert.equal(classifyIntent(q), 'docs', q);
  }
});

test('find verbs lead with navigation', () => {
  for (const q of ['where is the export button', 'open the colour lab', 'show my projects', 'go to settings']) {
    assert.equal(classifyIntent(q), 'find', q);
  }
});

test('make verbs lead with tools', () => {
  for (const q of ['make a QR code', 'create a mesh gradient', 'convert a heic', 'compress a pdf', 'remove the background']) {
    assert.equal(classifyIntent(q), 'make', q);
  }
});

test('only the first token decides - "how do I export" is docs, not make', () => {
  assert.equal(classifyIntent('how do I export a transparent png'), 'docs');
  assert.equal(classifyIntent('where do I make a badge'), 'find');
});

test('a question about making something names the thing for the tools', () => {
  const thing = (q: string): string => madeThing(tokenize(q)).join(' ');
  assert.equal(thing('How do I make a certificate for my class?'), 'certificate');
  assert.equal(thing('i want to make a street map'), 'street map');
  assert.equal(thing('how do I export a chart'), '');
  assert.equal(thing('make a chart'), '', 'a request is looked up already');
});

test('classification folds case and diacritics', () => {
  assert.equal(classifyIntent('WHERE is verify'), 'find');
  assert.equal(classifyIntent('Créate a palette'), 'make'); // fold: créate→create
});

test('lookup phrases keep names, colours and orientation intact', () => {
  for (const q of [
    'show me the SUSE horizontal green logo',
    'Can you please find the SUSE horizontal green logo?',
    'Where can I find the SUSE horizontal green logo?',
    'Give me a SUSE horizontal green logo, please.',
  ]) {
    assert.deepEqual(askLookup(tokenize(q)), { intent: 'find', terms: ['suse', 'horizontal', 'green', 'logo'] }, q);
  }
  assert.deepEqual(askLookup(tokenize('find On the Road')).terms, ['on', 'the', 'road']);
  assert.deepEqual(askLookup(tokenize('Make a QR code for https://example.org')), { intent: 'make', terms: ['qr', 'code'] });
  assert.equal(classifyIntent('Can you explain how to export?'), 'docs');
});

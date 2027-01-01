// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyseEffects, analyseIsolation, analyseRequires } from '../src/tool-source-checks.ts';

test('analyseEffects treats empty and pure hooks as statically pure', () => {
  assert.deepEqual(analyseEffects(''), {
    effects: [],
    categories: [],
    realmBound: [],
    pureStatic: true,
  });
  const pure = `
    function onInit() {
      const ts = Date.parse('2026-01-01T00:00:00Z');
      const utc = Date.UTC(2026, 0, 1);
      return { ts, utc };
    }
  `;
  const result = analyseEffects(pure);
  assert.equal(result.pureStatic, true);
  assert.deepEqual(result.categories, []);
  assert.deepEqual(result.effects, []);
});

test('analyseEffects ignores comments and string literals', () => {
  const src = `
    // Date.now() and Math.random() and fetch('https://example.test')
    /* new Date() localStorage eval('x') */
    const hint = "new Date() performance.now() crypto.randomUUID() require('fs')";
    const url = 'https://example.test/api';
    function onInput(v) { return { out: v + hint + url }; }
  `;
  const result = analyseEffects(src);
  assert.equal(result.pureStatic, true);
  assert.deepEqual(result.effects, []);
});

test('analyseEffects separates host.net from ambient network globals', () => {
  const viaBridge = 'function onInit() { return host.net.fetch("https://example.test"); }';
  const r1 = analyseEffects(viaBridge);
  assert.equal(r1.pureStatic, false);
  assert.deepEqual(r1.categories, ['hostNet']);
  assert.equal(r1.effects[0]?.name, 'host.net');

  const rawFetch = 'function onInit() { return fetch("https://example.test"); }';
  const r2 = analyseEffects(rawFetch);
  assert.equal(r2.pureStatic, false);
  assert.deepEqual(r2.categories, ['network']);
  assert.equal(r2.effects[0]?.name, 'fetch');
});

test('analyseEffects detects clock, random, storage, dynamicCode and realm globals with lines', () => {
  const src = [
    'function onInit() {',
    '  const a = Date.now();',
    '  const b = Math.random();',
    '  const c = localStorage.getItem("k");',
    '  const d = new Function("return 1");',
    '  const e = document.createElement("div");',
    '  return { a, b, c, d, e };',
    '}',
  ].join('\n');
  const result = analyseEffects(src);
  assert.equal(result.pureStatic, false);
  assert.deepEqual(result.categories, ['clock', 'random', 'storage', 'dynamicCode']);
  assert.deepEqual(result.realmBound, [{ name: 'document', line: 6 }, { name: 'localStorage', line: 4 }]);
  assert.deepEqual(result.effects.map((e) => [e.category, e.name, e.line]), [
    ['clock', 'Date.now', 2],
    ['random', 'Math.random', 3],
    ['storage', 'localStorage', 4],
    ['dynamicCode', 'new Function', 5],
  ]);
});

test('analyseEffects detects crypto randomness and dynamic import/require', () => {
  const src = 'const id = crypto.randomUUID(); const buf = crypto.getRandomValues(a); const m = import("./x"); const r = require("x");';
  const result = analyseEffects(src);
  assert.deepEqual(result.categories, ['random', 'dynamicCode']);
  assert.deepEqual(result.effects.map((e) => e.name), [
    'crypto.randomUUID',
    'crypto.getRandomValues',
    'import()',
    'require()',
  ]);
});

test('analyseIsolation and analyseRequires keep existing behaviour', () => {
  assert.equal(analyseIsolation('const ok = typeof document !== "undefined";').clean, true);
  assert.equal(analyseIsolation('const el = document.body;').clean, false);
  const req = analyseRequires('host.text.toPath("a"); if (host.tokens) { host.tokens.get("x"); }');
  assert.deepEqual(req.required, ['text']);
  assert.deepEqual(req.guarded, ['tokens']);
});

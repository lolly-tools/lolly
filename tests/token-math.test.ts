// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isTokenMath, readTokenMath, TOKEN_MATH_LIMITS } from '../engine/src/token-math.ts';
import { createTokenSet, tokenMathProblems } from '../engine/src/tokens.ts';
import { coerceTokensDoc } from '../engine/src/brand-import.ts';
import { tokenCompatibility } from '../engine/src/token-compatibility.ts';
import { mulberry32 } from './fuzz/prng.ts';
import { mutate } from './fuzz/mutate.ts';

const read = (text: string) => readTokenMath(text);
const maths: unknown = JSON.parse(readFileSync(new URL('./fixtures/tokens/harbour-maths.json', import.meta.url), 'utf8'));
const tricky: unknown = JSON.parse(readFileSync(new URL('./fixtures/tokens/harbour-tricky.json', import.meta.url), 'utf8'));
const ordinaryText = [
  ['asset.home', 'https://example.com/brand/logo-1.svg'],
  ['font.stack', 'Harbour Sans / Arial, sans-serif'],
  ['font.note', 'Use weights 400-700 (never 900)'],
  ['space.calc', 'calc(1px + 2px)'],
  ['space.date', '2026-11-29'],
  ['space.range', '10-20'],
  ['space.ratio', '16/9'],
] as const;

for (const [path, value] of ordinaryText) {
  test(`untyped ${path} stays text without an unresolved report`, () => {
    const doc = coerceTokensDoc(tricky).doc;
    assert.ok(doc);
    assert.equal(createTokenSet(doc).resolve(path), value);
    assert.equal(isTokenMath(value, null), false);
    assert.equal(tokenMathProblems(doc).has(path), false);
    assert.ok(!tokenCompatibility(doc).diagnostics.some(d => d.path === path));
  });
}

test('untyped alias arithmetic resolves without changing the source', () => {
  const before = JSON.stringify(tricky);
  const doc = coerceTokensDoc(tricky).doc;
  assert.ok(doc);
  assert.equal(createTokenSet(doc).resolve('space.double'), '16px');
  assert.deepEqual(tokenCompatibility(doc).selections, [{ mode: null, tokens: 14, unresolved: 0 }]);
  assert.equal(JSON.stringify(tricky), before);
});

test('typed ratios resolve and typed calc dimensions report the syntax failure', () => {
  const doc = {
    ratio: { $type: 'number', $value: '16/9' },
    calc: { $type: 'dimension', $value: 'calc(1px + 2px)' },
    weight: { $type: 'fontWeights', $value: '400 + 200' },
    size: { $type: 'fontSizes', $value: '8px * 2' },
  };
  const set = createTokenSet(doc);
  assert.equal(set.resolve('ratio'), 16 / 9);
  assert.equal(set.resolve('weight'), 600);
  assert.equal(set.resolve('size'), '16px');
  assert.equal(set.resolve('calc'), 'calc(1px + 2px)');
  assert.deepEqual(tokenCompatibility(doc).diagnostics, [{ code: 'unresolved-value', path: 'calc', reason: 'syntax' }]);
});

test('untyped candidates require an alias, an outside operator and only arithmetic characters', () => {
  for (const value of ['{space.base} * 2', '({space.base} + 4px) / 2', '{gap-with-hyphens} + 1rem']) {
    assert.equal(isTokenMath(value, null), true, value);
  }
  for (const value of ['{gap-with-hyphens}', '{space.base}', '({space.base})', '{space.base} / Arial', 'calc({space.base} + 2px)', '{space.base} + 2vh', '1'.repeat(4097)]) {
    assert.equal(isTokenMath(value, null), false, value);
  }
  for (const value of ['({space.base})', '{space.base} / Arial', 'calc({space.base} + 2px)', '{space.base} + 2vh']) {
    const doc = { base: { $value: value } };
    assert.equal(createTokenSet(doc).resolve('base'), value);
    assert.deepEqual(tokenCompatibility(doc).diagnostics, []);
  }
  for (const type of ['number', 'dimension', 'fontWeight']) {
    assert.equal(isTokenMath('{gap-with-hyphens}', type), false);
    assert.equal(isTokenMath('(16)', type), false);
    assert.equal(isTokenMath('1'.repeat(4097), type), false);
  }
});

test('arithmetic uses precedence, signs, brackets, decimal numbers and supported units', () => {
  for (const [expression, value] of [
    ['2 + 3 * 4', 14], ['(2 + 3) * 4', 20], ['-.5 * 8px', '-4px'],
    ['1rem + 2rem', '3rem'], ['6em / 3', '2em'], ['50% * 0.5', '25%'],
    ['12px / 4px', 3], ['1e2 + 0.25', 100.25], ['-(-2)', 2],
  ] as const) assert.deepEqual(read(expression), { ok: true, value }, expression);
});

test('alias arithmetic reads source values and dimension objects without mutating them', () => {
  const before = JSON.stringify(maths);
  const tokens = createTokenSet(maths);
  assert.equal(tokens.resolve('scale.step'), '18px');
  assert.equal(tokens.resolve('scale.ratio'), 3);
  assert.equal(tokens.resolve('colourExpression'), '{ink} * 2');
  assert.equal(JSON.stringify(maths), before);
  assert.deepEqual(readTokenMath('{width} * 2', () => ({ type: 'dimension', value: { value: 3, unit: 'rem' } })), { ok: true, value: '6rem' });
  const doc = { first: { $type: 'dimension', $value: '{last} + 1px' }, last: { $type: 'dimension', $value: '{base} * 2' }, base: { $type: 'dimension', $value: '4px' } };
  assert.equal(createTokenSet(doc).resolve('first'), '9px');
  assert.equal(createTokenSet(Object.fromEntries(Object.entries(doc).reverse())).resolve('first'), '9px');
});

test('length, nesting, operand count, alias depth and cycles have independent hard limits', () => {
  const problems = tokenMathProblems(maths);
  for (const [path, reason] of [['long', 'length'], ['nested', 'nesting'], ['many', 'operands'], ['deep', 'alias-depth'], ['cycle', 'cycle']] as const) {
    assert.equal(problems.get(`scale.${path}`), reason);
  }
  assert.equal(read('1'.padEnd(TOKEN_MATH_LIMITS.length)).ok, true);
  assert.deepEqual(read('1'.padEnd(TOKEN_MATH_LIMITS.length + 1)), { ok: false, reason: 'length' });
  assert.equal(read('('.repeat(32) + '1' + ')'.repeat(32)).ok, true);
  assert.deepEqual(read('('.repeat(33) + '1' + ')'.repeat(33)), { ok: false, reason: 'nesting' });
  assert.equal(read(Array(128).fill('1').join('+')).ok, true);
  assert.deepEqual(read(Array(129).fill('1').join('+')), { ok: false, reason: 'operands' });
  for (const count of [32, 33]) {
    const result = readTokenMath('{0}', path => ({ type: 'number', value: Number(path) === count - 1 ? 1 : `{${Number(path) + 1}}` }));
    assert.deepEqual(result, count === 32 ? { ok: true, value: 1 } : { ok: false, reason: 'alias-depth' });
  }
  assert.deepEqual(readTokenMath('{a}', () => ({ type: 'number', value: '{a}' })), { ok: false, reason: 'cycle' });
  assert.deepEqual(readTokenMath('{a}', () => ({ type: 'number', value: '{a}+{a}' })), { ok: false, reason: 'cycle' });
  const expansion = readTokenMath('{0}', path => ({ type: 'number', value: Number(path) === 10 ? 1 : `{${+path + 1}}+{${+path + 1}}` }));
  assert.deepEqual(expansion, { ok: false, reason: 'operands' });
});

test('unsupported units, invalid arithmetic and non-numeric aliases stay unresolved with reasons', () => {
  for (const [expr, reason] of [
    ['1px + 1rem', 'mixed-units'], ['1 + 1px', 'mixed-units'], ['1px * 2em', 'mixed-units'],
    ['1 / 1px', 'mixed-units'], ['1 / 0', 'division-by-zero'], ['1e308 * 10', 'non-finite'],
    ['roundTo(1.2)', 'syntax'], ['2^3', 'syntax'], ['10vh + 2vh', 'syntax'], ['1; process.exit()', 'syntax'],
  ] as const) assert.deepEqual(read(expr), { ok: false, reason }, expr);
  assert.deepEqual(readTokenMath('{ink} * 2', () => ({ type: 'color', value: '#29475b' })), { ok: false, reason: 'non-numeric-alias' });
  assert.deepEqual(read('{missing} * 2'), { ok: false, reason: 'missing-alias' });
  const report = tokenCompatibility(maths);
  assert.equal(report.selections[0]?.unresolved, 7);
  assert.ok(!report.diagnostics.some(d => d.path === 'colourExpression'));
  assert.equal(report.diagnostics.find(d => d.path === 'scale.mixed')?.reason, 'mixed-units');
  assert.equal(report.diagnostics.find(d => d.path === 'scale.long')?.reason, 'length');
});

test('seeded random strings and mutations never throw, hang or bypass arithmetic bounds', { timeout: 10000 }, () => {
  const rng = mulberry32(0x381002);
  const seeds = ['{base} * 1.5', '1px + 1rem', '('.repeat(33) + '1', '1'.repeat(4097), ...ordinaryText.map(([, value]) => value)].map(s => new TextEncoder().encode(s));
  const start = performance.now();
  for (let i = 0; i < 2000; i++) {
    const text = i % 2 ? new TextDecoder().decode(mutate(rng.pick(seeds), rng))
      : Array.from({ length: rng.int(5000) }, () => String.fromCharCode(rng.int(128))).join('');
    const candidate = isTokenMath(text, null);
    if (candidate) {
      assert.match(text, /\{[^{}]+\}/);
      assert.match(text.replace(/\{[^{}]+\}/g, ''), /[+*/-]/);
    }
    let calls = 0;
    const result = readTokenMath(text, () => { calls++; return { type: 'number', value: '{base}+{base}' }; });
    assert.ok(calls <= TOKEN_MATH_LIMITS.operands);
    if (text.length > TOKEN_MATH_LIMITS.length) assert.deepEqual(result, { ok: false, reason: 'length' });
    if (result.ok) assert.ok(Number.isFinite(parseFloat(String(result.value))));
  }
  assert.ok(performance.now() - start < 5000);
});


test('failed arithmetic is reported through whole aliases and composite fields', () => {
  const doc = {
    mixed: { $type: 'dimension', $value: '1px + 1rem' },
    linked: { $type: 'dimension', $value: '{mixed}' },
    heading: { $type: 'typography', $value: { fontSize: '{linked}', fontWeight: 500 } },
  };
  assert.equal(tokenCompatibility(doc).selections[0]?.unresolved, 3);
  assert.deepEqual([...tokenMathProblems(doc).values()], ['mixed-units', 'mixed-units', 'mixed-units']);
});


test('unknown composite fields and unknown token types remain uninterpreted', () => {
  const document = {
    heading: { $type: 'typography', $value: { fontSize: '8px * 2', inventedSize: '8px * 2' } },
    unknown: { $type: 'inventedDimensions', $value: '8px * 2' },
  };
  assert.deepEqual(createTokenSet(document).resolve('heading'), { fontSize: '16px', inventedSize: '8px * 2' });
  assert.equal(createTokenSet(document).resolve('unknown'), '8px * 2');
});

// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitProblems } from './row-fit.ts';

const text = (path: string, cut: boolean, height: number) => ({ path, text: path, cut, height });

test('only what the source design does not do is reported', () => {
  const source = [text('a', false, 40), text('b', true, 40), text('c', false, 40), text('d', false, 40)];
  const translated = [text('a', true, 40), text('b', true, 40), text('c', false, 20), text('d', false, 30), text('new', false, 5)];
  assert.deepEqual(fitProblems(translated, source), [{ kind: 'cut', text: 'a' }, { kind: 'small', text: 'c' }]);
  assert.deepEqual(fitProblems(source, source), []);
});

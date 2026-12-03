// SPDX-License-Identifier: MPL-2.0
/** Two inputs share a control only with the same type and the same limits. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { constraintSignature, optionValue } from './input-constraints.ts';

test('the signature follows type and limits, not label or default', () => {
  const text = constraintSignature({ id: 'a', type: 'text', maxLength: 40, label: 'A', default: 'x' });
  assert.equal(constraintSignature({ id: 'b', type: 'text', maxLength: 40, label: 'B' }), text);
  assert.notEqual(constraintSignature({ id: 'a', type: 'text', maxLength: 80 }), text);
  assert.notEqual(constraintSignature({ id: 'a', type: 'longtext', maxLength: 40 }), text);
  const select = (options: Array<string | { value: string; label: string }>) => constraintSignature({ id: 's', type: 'select', options: options as never });
  assert.equal(select(['day', 'night']), select([{ value: 'day', label: 'Day' }, { value: 'night', label: 'Night' }]));
  assert.equal(optionValue({ value: 'day', label: 'Day' }), 'day');
});

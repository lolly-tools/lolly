// SPDX-License-Identifier: MPL-2.0
/** Where a bare open of a tool that retired into a view goes (lib/tool-retired-views.ts). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RETIRED_INTO_VIEW, retiredViewRoute } from './tool-retired-views.ts';

test('a bare open of Claim or Strip Hidden Data goes to Verify', () => {
  assert.equal(retiredViewRoute('claim', ''), '#/verify');
  assert.equal(retiredViewRoute('claim', undefined), '#/verify');
  assert.equal(retiredViewRoute('strip-data', ''), '#/verify');
  assert.equal(RETIRED_INTO_VIEW.claim!.name, 'Verify');
});

test('an open with values still opens the tool', () => {
  assert.equal(retiredViewRoute('claim', 'creator=Ana'), null);
  assert.equal(retiredViewRoute('strip-data', 'open=https%3A%2F%2Fexample.com%2Fa.jpg'), null);
});

test('a live tool and a name from the object prototype are left alone', () => {
  assert.equal(retiredViewRoute('qr-code', ''), null);
  assert.equal(retiredViewRoute('constructor', ''), null);
  assert.equal(retiredViewRoute('toString', ''), null);
});

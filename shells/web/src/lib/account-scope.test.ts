// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/#/' });
globalThis.localStorage = dom.window.localStorage;

const {
  _resetAccountScopeForTests,
  accountScopeKey,
  currentAccountScope,
  currentAccountScopeKey,
  filterAuthorisedSessions,
  isAccountScopeAuthorised,
  onAccountScopeChange,
  POST_SIGNOUT_SCOPE_KEY,
  setAccountScope,
} = await import('./account-scope.ts');

test('standalone local scope authorises local and legacy unstamped entries before any sign-out, never member or guest entries', () => {
  _resetAccountScopeForTests();
  assert.equal(currentAccountScope().kind, 'local');
  assert.equal(currentAccountScopeKey(), 'local');
  assert.equal(isAccountScopeAuthorised(undefined), true);
  assert.equal(isAccountScopeAuthorised(''), true);
  assert.equal(isAccountScopeAuthorised('local'), true);
  assert.equal(isAccountScopeAuthorised('member:https%3A%2F%2Fwork.example:acme:user-a'), false);
  assert.equal(isAccountScopeAuthorised('guest:https%3A%2F%2Fwork.example::g1'), false);
});

test('signed-in member scope enforces strict per-account and per-org isolation and refuses unstamped legacy rows after sign-out', () => {
  _resetAccountScopeForTests();
  const aliceAcme = { kind: 'member' as const, instance: 'https://work.example', orgId: 'acme', subject: 'alice' };
  const bobAcme = { kind: 'member' as const, instance: 'https://work.example', orgId: 'acme', subject: 'bob' };
  const aliceOtherOrg = { kind: 'member' as const, instance: 'https://work.example', orgId: 'beta', subject: 'alice' };

  const aliceKey = accountScopeKey(aliceAcme);
  const bobKey = accountScopeKey(bobAcme);
  const otherOrgKey = accountScopeKey(aliceOtherOrg);

  setAccountScope(aliceAcme);
  assert.equal(isAccountScopeAuthorised(aliceKey), true, 'current member sees own work');
  assert.equal(isAccountScopeAuthorised(bobKey), false, 'never sees another member in same org');
  assert.equal(isAccountScopeAuthorised(otherOrgKey), false, 'never sees another org');
  assert.equal(isAccountScopeAuthorised('local'), false, 'never mixes local anonymous work into signed-in scope');
  assert.equal(isAccountScopeAuthorised(undefined), false, 'never exposes unstamped entries to signed-in member');

  // Switch account to Bob: Alice's work is immediately denied.
  setAccountScope(bobAcme);
  assert.equal(isAccountScopeAuthorised(aliceKey), false);
  assert.equal(isAccountScopeAuthorised(bobKey), true);

  // Sign out back to local on a shared device: neither member rows NOR unstamped legacy rows may leak.
  setAccountScope(null);
  assert.equal(localStorage.getItem(POST_SIGNOUT_SCOPE_KEY), '1');
  assert.equal(isAccountScopeAuthorised(aliceKey), false);
  assert.equal(isAccountScopeAuthorised(bobKey), false);
  assert.equal(isAccountScopeAuthorised(undefined), false, 'legacy unstamped rows are refused after sign-out');
  assert.equal(isAccountScopeAuthorised(''), false, 'blank-scope rows are refused after sign-out');
  assert.equal(isAccountScopeAuthorised('local'), true, 'explicit local rows remain authorised');

  const rows = [
    { slot: 'legacy', accountScope: undefined },
    { slot: 'alice', accountScope: aliceKey },
    { slot: 'local-new', accountScope: 'local' },
  ];
  assert.deepEqual(filterAuthorisedSessions(rows).map((r) => r.slot), ['local-new']);
  _resetAccountScopeForTests();
});

test('invited guest scope never authorises prior device, unstamped, or member work and notifies listeners on transitions', () => {
  _resetAccountScopeForTests();
  let changes = 0;
  const off = onAccountScopeChange(() => { changes += 1; });
  try {
    setAccountScope({ kind: 'guest', instance: 'https://work.example', guestId: 'inv-42' });
    assert.equal(changes, 1);
    assert.equal(isAccountScopeAuthorised(undefined), false);
    assert.equal(isAccountScopeAuthorised(''), false);
    assert.equal(isAccountScopeAuthorised('local'), false);
    assert.equal(isAccountScopeAuthorised(currentAccountScopeKey()), false, 'guest sessions never resume prior work');
    setAccountScope(null);
    assert.equal(changes, 2);
  } finally {
    off();
    _resetAccountScopeForTests();
  }
});

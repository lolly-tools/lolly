// SPDX-License-Identifier: MPL-2.0
/**
 * Settings, Workspace tab: the address field when nothing is connected, and on a
 * workspace (plan 74 M18, and the two-person test of 2026-10-03) which workspace, who is
 * signed in and the Inbox.
 *
 * Renders the real panel and wires the real handlers (views/workspace-settings.ts) over
 * a real initOrg() pass, the same harness as profile-sign-out.test.ts.
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/views/profile-account.test.ts
 */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><main id="view"></main></body></html>', {
  url: 'https://instance.test/#/settings', pretendToBeVisual: true,
});
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.location = dom.window.location as unknown as Location;
globalThis.history = dom.window.history as unknown as History;
globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => { setTimeout(() => cb(0), 0); return 0; }) as unknown as typeof requestAnimationFrame;

const store = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => { store.set(k, String(v)); },
  removeItem: (k: string) => { store.delete(k); },
  clear: () => store.clear(),
  key: () => null,
  length: 0,
} as unknown as Storage;

type Handler = (url: string, init?: RequestInit) => Response;
let router: Handler = () => new Response('', { status: 404 });
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => router(String(input), init)) as typeof fetch;

const json = (body: unknown): Response => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });

const { initOrg, orgAdminHref, orgMemberSignedIn, orgProfileAccount, signOutOfInstance, _resetOrgForTests } = await import('../org/index.ts');
const { isWorkspaceRoute, workspacePanelHtml, wireWorkspacePanel } = await import('./workspace-settings.ts');
type WorkspacePanelState = import('./workspace-settings.ts').WorkspacePanelState;
type ProfileAccount = import('./profile/context.ts').ProfileAccount;

// An open workspace nobody is signed in to used to offer no sign-in here at all.
test('the app connected but signed out offers Sign in', async () => {
  await boot('nobody');
  const { view } = mountCard({ instanceBase: 'https://acme.test', canChangeInstance: true });
  assert.equal(text(view, '#instance-signin-btn'), 'Sign in');
  assert.equal(view.querySelector('#instance-projects'), null);
});

test('workspace tools this app does not hold are named and link to the workspace', async () => {
  await boot('member');
  const { view } = mountCard({ instanceBase: 'https://acme.test', canChangeInstance: true, elsewhere: [{ id: 'poster', name: '<b>Poster</b>' }] });
  assert.match(text(view, '#workspace-elsewhere summary')!, /: 1$/);
  const link = view.querySelector<HTMLAnchorElement>('#workspace-elsewhere a')!;
  assert.equal(link.href, 'https://acme.test/#/tool/poster');
  assert.equal(link.textContent, '<b>Poster</b>');
});

test('the route: the tab, the retired card\'s link, and not the updates check', () => {
  for (const params of ['tab=workspace', 'tab=workspace&address=lolly.ing', 'focus=instance-section']) assert.equal(isWorkspaceRoute(params), true, params);
  for (const params of ['', 'tab=preferences', 'focus=storage-section', 'focus=instance-section&check=updates', 'focus=storage-section&tab=workspace']) assert.equal(isWorkspaceRoute(params), false, params);
});

/** Boot the org seam: no instance at all, or a workspace with `who` signed in or not. */
async function boot(who: 'no-instance' | 'member' | 'nobody', opts: { name?: string; unread?: number; workspace?: string; security?: string } = {}): Promise<void> {
  _resetOrgForTests();
  store.clear();
  const email = 'ana@acme.test';
  router = (url) => {
    if (who === 'no-instance') return new Response('', { status: 404 });
    if (url.includes('/api/auth/config')) return json({ mode: 'open', provider: 'oidc', loginPath: '/login', instanceName: opts.workspace ?? 'Acme', passkeyManagementPath: opts.security });
    if (url.includes('/api/auth/session')) {
      return who === 'member' ? json({ kind: 'member', user: { sub: 'u1', email, role: 'member' } }) : new Response('', { status: 401 });
    }
    if (url.includes('/api/v1/org-config')) {
      return json({ instance: { name: opts.workspace ?? 'Acme' }, inboxUnread: opts.unread ?? 0, session: { sub: 'u1', email, name: opts.name ?? email } });
    }
    if (url.includes('/api/v1/inbox')) {
      const messages = Array.from({ length: opts.unread ?? 0 }, (_, i) => ({ id: `m${i}`, kind: 'notice', severity: 'info', title: `Message ${i}`, dismissible: true }));
      return json({ messages, unread: messages.length });
    }
    return new Response('', { status: 404 });
  };
  await initOrg();
}

/** The panel exactly as views/workspace-settings.ts reads it, on a clean view. */
let teardown: () => void = () => {};
function mountCard(over: Partial<WorkspacePanelState> = {}): { view: HTMLElement; state: WorkspacePanelState } {
  const view = document.getElementById('view')!;
  const state: WorkspacePanelState = {
    account: orgProfileAccount(), adminHref: orgAdminHref(), instanceBase: '', canChangeInstance: false,
    signOut: orgMemberSignedIn() ? signOutOfInstance : null, signOutEverywhere: null, address: '', elsewhere: [], ...over,
  };
  teardown();
  view.innerHTML = workspacePanelHtml(state);
  teardown = wireWorkspacePanel(view, {} as Parameters<typeof wireWorkspacePanel>[1], state);
  return { view, state };
}

const text = (view: HTMLElement, sel: string): string | null => view.querySelector(sel)?.textContent?.trim() ?? null;
const settle = (): Promise<void> => new Promise((res) => setTimeout(res, 20));
// A member boot starts the inbox, which polls while the tab is visible: stop it, so
// the file ends when its last case does.
after(() => { _resetOrgForTests(); });

// Plan 320 D1: with no workspace door on the welcome, Settings is the door in a browser too.
test('nothing connected: the address field is on the page, and no account row', async () => {
  await boot('no-instance');
  const { view } = mountCard();
  assert.equal(text(view, '.workspace-title'), 'Connect to your workspace');
  const field = view.querySelector<HTMLInputElement>('#workspace-address')!;
  assert.equal(view.querySelector('label[for="workspace-address"]')?.textContent, 'Workspace address');
  // A phone must not capitalise or correct an address.
  for (const [name, value] of [['inputmode', 'url'], ['autocapitalize', 'off'], ['autocorrect', 'off'], ['enterkeyhint', 'go']]) assert.equal(field.getAttribute(name!), value);
  assert.equal(text(view, '#instance-open-btn'), 'Connect');
  assert.equal(view.querySelector('#instance-account-row'), null);
  assert.equal(view.querySelector('#instance-inbox-btn'), null);
  assert.equal(view.querySelector('#instance-disconnect-btn'), null, 'nothing to leave');
});

test('an empty or unusable address says so beside the field and goes nowhere', async () => {
  await boot('no-instance');
  const { view } = mountCard();
  const field = view.querySelector<HTMLInputElement>('#workspace-address')!, error = view.querySelector<HTMLElement>('#workspace-error')!;
  const submit = (): void => { view.querySelector('form')!.dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })); };
  for (const [typed, said] of [['', 'Enter your workspace address.'], ['lolly', 'That is not a web address. Check it and try again.'], ['http://acme.test', 'Use an address that starts with https://']]) {
    field.value = typed!; submit();
    assert.equal(error.hidden, false); assert.equal(error.textContent, said); assert.equal(field.getAttribute('aria-invalid'), 'true');
  }
  field.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  assert.equal(error.hidden, true, 'typing again clears the message');
});

test('a link can fill the address in, as text', async () => {
  await boot('no-instance');
  const { view } = mountCard({ address: '"><img src=x>' });
  assert.equal(view.querySelector<HTMLInputElement>('#workspace-address')!.value, '"><img src=x>');
  assert.equal(view.querySelector('img'), null);
});

test('a member on a workspace: connected to it, signed in as them, Inbox beside Sign out', async () => {
  await boot('member', { name: 'Ana Lee' });
  const { view } = mountCard();
  assert.equal(text(view, '#instance-name'), 'Connected to Acme.');
  assert.equal(view.querySelector('#instance-open-btn'), null, 'on a workspace the person came to use that workspace');
  assert.equal(view.querySelector('#instance-projects')?.getAttribute('href'), '#/p', 'the next step is the shared work');
  assert.equal(text(view, '#instance-signed-in'), 'Signed in as Ana Lee (ana@acme.test)');
  const row = view.querySelector('#instance-account-row')!;
  assert.ok(view.querySelector('#instance-inbox-btn'));
  assert.ok(row.querySelector('#instance-signout-btn'), 'Sign out sits with the account it signs out of');
  assert.equal(text(view, '#instance-inbox-btn'), 'Inbox');
  const css = readFileSync(new URL('../styles/parts/workspace-settings.css', import.meta.url), 'utf8');
  assert.match(css, /\.workspace-actions \.btn, \.workspace-row :is\(\.btn, \.btn-link-danger\) \{ min-height: var\(--ui-size-target\)/, 'every button is a 44px target');
});

test('a member the instance knows only by address is signed in as that address', async () => {
  await boot('member');
  const { view } = mountCard();
  assert.equal(text(view, '#instance-signed-in'), 'Signed in as ana@acme.test');
});

test('unread messages show on the Inbox button', async () => {
  await boot('member', { unread: 2 });
  await settle();
  const { view } = mountCard();
  assert.equal(text(view, '#instance-inbox-btn'), 'Inbox (2)');
});

test('nobody signed in on an open workspace: connected, but no account row', async () => {
  await boot('nobody');
  const { view } = mountCard();
  assert.equal(text(view, '#instance-name'), 'Connected to Acme.');
  assert.equal(view.querySelector('#instance-account-row'), null);
  assert.equal(view.querySelector('#instance-signout-btn'), null);
});

test('the workspace name and the person\'s name are text, never markup', async () => {
  await boot('member', { name: '<img src=x onerror=alert(1)>', workspace: '<b>Acme</b>' });
  const { view } = mountCard();
  assert.equal(view.querySelector('#instance-section img, #instance-section b'), null);
  assert.equal(text(view, '#instance-name'), 'Connected to <b>Acme</b>.');
  assert.equal(text(view, '#instance-signed-in'), 'Signed in as <img src=x onerror=alert(1)> (ana@acme.test)');
});

test('an app connected to a named workspace shows its address too', async () => {
  await boot('member');
  const { view } = mountCard({ instanceBase: 'https://acme.test', canChangeInstance: true });
  assert.equal(text(view, '#instance-name'), 'Connected to Acme.');
  assert.equal(text(view, '#instance-address'), 'https://acme.test');
  assert.ok(view.querySelector('#instance-change-btn'));
  assert.ok(view.querySelector('#instance-disconnect-btn'));
});

test('Inbox opens the sheet, follows the count, and lets go when the view is torn down', async () => {
  await boot('member');
  let opened = 0;
  let count = 1;
  const listeners = new Set<(n: number) => void>();
  const account: ProfileAccount = {
    workspace: 'Acme',
    member: { email: 'ana@acme.test', name: '' },
    inbox: {
      count: () => count,
      onChange(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
      open() { opened++; },
    },
  };
  const { view } = mountCard({ account });
  const btn = view.querySelector<HTMLButtonElement>('#instance-inbox-btn')!;
  assert.equal(btn.textContent, 'Inbox (1)');
  btn.click();
  assert.equal(opened, 1);
  count = 4;
  for (const fn of listeners) fn(count);
  assert.equal(btn.textContent, 'Inbox (4)');
  for (const fn of listeners) fn(0);
  assert.equal(btn.textContent, 'Inbox');
  assert.equal(listeners.size, 1);
  teardown();
  assert.equal(listeners.size, 0, 'the view no longer listens once it has gone');
});

test('a remount replaces the inbox listener rather than stacking a second one', async () => {
  await boot('member');
  const listeners = new Set<(n: number) => void>();
  const account: ProfileAccount = {
    workspace: 'Acme', member: { email: 'ana@acme.test', name: '' },
    inbox: { count: () => 0, onChange(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; }, open() { /* not pressed */ } },
  };
  mountCard({ account });
  mountCard({ account });
  assert.equal(listeners.size, 1);
});

 test('passkey management appears only for a signed-in member when the workspace advertises the trusted route', async () => {
  await boot('member', {security: '/api/auth/security'});
  let card = mountCard();
  assert.equal(card.view.querySelector('#instance-security-link')?.getAttribute('href'), '/api/auth/security');
  assert.match(card.view.querySelector('#instance-security-link')?.textContent ?? '', /Account security/);
  await boot('member', {security: 'https://untrusted.test/security'}); card=mountCard();
  assert.equal(card.view.querySelector('#instance-security-link'), null);
  await boot('nobody', {security: '/api/auth/security'}); card=mountCard();
  assert.equal(card.view.querySelector('#instance-security-link'), null);
});

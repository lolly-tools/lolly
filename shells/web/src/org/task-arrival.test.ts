// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<main></main>', { url: 'https://instance.test/', pretendToBeVisual: true });
const win = dom.window;
Object.assign(globalThis, { window: win, document: win.document, location: win.location,
  sessionStorage: win.sessionStorage, localStorage: win.localStorage, HTMLElement: win.HTMLElement, Element: win.Element });
const { arrivalIntent, arrivalReturn, ceremonyParams, prepareArrival, taskVisit } = await import('../lib/arrival-intent.ts');
const { deepLinkToHash } = await import('../lib/deep-link.ts');
const { galleryWelcomeStep } = await import('../views/gallery-welcome.ts');
const { switchAccountHref, loginHref, watchArrival } = await import('./team-link-shared.ts');
const { mountRequest, readRequest, requestScope } = await import('./task-arrival.ts');
const { protectTeamReturn, TEAM_ORIGIN_STORAGE_KEY } = await import('../lib/team-return.ts');
const { registerSessionSource } = await import('../lib/session-source.ts');
const view = document.querySelector('main') as HTMLElement & { _cleanup?: () => void };
const visit = (hash: string) => { win.history.replaceState(null, '', '/' + hash); prepareArrival(window); };
const task = {
  kind: 'partner', organisation: 'Summit Council', title: 'Opening night', purpose: 'Add a local contact.',
  artwork: 'data:image/png;base64,AAAA', recipient: 'Rae', action: 'review', subject: 'guest-a',
  workspace: 'north', object: 'poster', revision: 3, fields: [
    { id: 'date', label: 'Date', value: 'Sunday', editable: false },
    { id: 'name', label: 'Contact', value: '', editable: true },
  ],
};
const json = (body: unknown, status = 200) => Response.json(body, { status });
const input = () => view.querySelector<HTMLInputElement>('input:not([readonly])')!;
const open = async (body: unknown = task) => {
  view._cleanup?.();
  visit('#/task/request');
  globalThis.fetch = async () => json(body);
  await mountRequest(view, 'request');
};
function edit(text: string) {
  input().value = text;
  input().dispatchEvent(new win.Event('input'));
}
async function settled() {
  const deadline = Date.now() + 2000;
  while (Date.now() < deadline && view.textContent?.includes('Checking access')) {
    await new Promise(resolve => setTimeout(resolve, 5));
  }
}
async function submit() {
  view.querySelector('form')!.dispatchEvent(new win.Event('submit', { cancelable: true }));
  await settled();
}

test('blank start stays eligible, the first explicit destination suppresses the greeting for this page only', async () => {
  visit('#/');
  assert.equal(taskVisit(), false);
  assert.equal(arrivalIntent('#/'), null);
  assert.equal(arrivalIntent('#/team/project/p'), 'project');
  assert.equal(arrivalIntent('#/team/s'), 'piece');
  assert.equal(arrivalIntent('#/team/s?thread=x'), 'review');
  assert.equal(arrivalIntent('#/join?inv=secret'), 'room');
  assert.equal(deepLinkToHash('web+lolly://team/project/p'), '#/team/project/p');
  assert.equal(deepLinkToHash('lolly://task/request'), '#/task/request');
  visit('#/team/project/p');
  visit('#/');
  assert.equal(taskVisit(), true);
  const before = { ...localStorage };
  assert.deepEqual(await galleryWelcomeStep({} as Parameters<typeof galleryWelcomeStep>[0], () => true), { unbranded: false });
  assert.deepEqual({ ...localStorage }, before);
});

test('private ceremony survives login and account selection through a tab reference only', t => {
  const calls = ['warn', 'error', 'log'].map(k => t.mock.method(console, k as 'log', () => {}));
  for (const [path, field] of [['#/join', 'inv'], ['#/join-reply', 'ans']] as const) {
    visit(path + '?' + field + '=sensitive%2Bsecret&returnTo=evil');
    const back = '/' + location.hash;
    const auth = loginHref('/login', back)!;
    const pick = switchAccountHref(back);
    for (const href of [auth, pick]) {
      assert.equal(new URL(href, location.origin).searchParams.get('returnTo'), back);
      assert.doesNotMatch(href, /sensitive|secret|evil/);
    }
    assert.doesNotMatch(location.href + JSON.stringify(win.history.state) + view.outerHTML, /sensitive|secret|evil/);
    const params = location.hash.split('?')[1]!;
    visit('#/join?inv=another');
    visit(back.slice(1));
    assert.equal(new URLSearchParams(ceremonyParams(window, path, params)).get(field), 'sensitive+secret');
    assert.equal(ceremonyParams(window, path, 'ref=invalid'), field + '=');
  }
  assert.equal(arrivalReturn('//evil.invalid'), '/');
  assert.equal(arrivalReturn('/?s=secret#/team/s?thread=t&inv=secret'), '/#/team/s?thread=t');
  assert.equal(arrivalReturn('/join?inv=secret'), '/#/join');
  assert.equal(arrivalReturn('/#/team/s%2D1?thread=one'), '/#/team/s-1?thread=one');
  assert.equal(arrivalReturn('/l/invite/secret'), '/');
  assert.equal(arrivalReturn('/?deep-link=bad&inv=secret'), '/');
  assert.doesNotMatch(JSON.stringify(calls.map(c => c.mock.calls)), /sensitive|secret/);
});

test('join variants keep only a tab reference and recover the original ceremony field', () => {
  for (const [path, field, canonical] of [
    ['#/join/', 'inv', '#/join'], ['#/join/x', 'inv', '#/join'],
    ['#/join-reply/', 'ans', '#/join-reply'], ['#/join-reply/x', 'sig', '#/join-reply'],
    ['#/join-reply', 'sig', '#/join-reply'], ['#/join-reply', 'ans', '#/join-reply'],
  ] as const) {
    const raw = path + '?' + field + '=SECRET%2Bvalue&inv=ignored&sig=ignored';
    assert.equal(arrivalIntent(raw), 'room');
    assert.equal(arrivalReturn('/' + raw), '/' + canonical);
    visit(raw);
    const [route, params] = location.hash.split('?');
    assert.equal(route, canonical);
    assert.match(params!, /^ref=[a-f0-9-]{36}$/);
    assert.doesNotMatch(location.href + JSON.stringify(win.history.state) + switchAccountHref('/' + raw), /SECRET|ignored/);
    visit('#/join?inv=other');
    assert.equal(ceremonyParams(window, canonical, params!), field + '=SECRET%2Bvalue');
  }
  assert.equal(arrivalIntent('#/joining'), null);
});

test('team project list arrivals strip extra search and hash credentials', () => {
  for (const path of ['p', 'projects']) {
    for (const address of ['?inv=SECRET#/' + path + '?team=p1', '#/' + path + '?team=p1&token=SECRET',
      path + '?team=p1&token=SECRET']) {
      visit(address);
      assert.equal(location.href, location.origin + '/#/' + path + '?team=p1');
    }
  }
});

test('dot segments cannot become task, project or saved session destinations', () => {
  const hash = '#/tool/design?title=private';
  for (const sessionId of ['.', '..']) {
    for (const id of [sessionId, sessionId.replaceAll('.', '%2E')]) {
      assert.equal(arrivalReturn('/#/team/' + id), '/#/team/');
      assert.equal(arrivalReturn('/#/team/project/' + id), '/#/team/');
      assert.equal(arrivalReturn('/#/task/' + id), '/#/task/');
    }
    visit(hash);
    sessionStorage.setItem(TEAM_ORIGIN_STORAGE_KEY, JSON.stringify({ hash, sessionId }));
    assert.equal(protectTeamReturn(window), undefined);
    assert.equal(location.hash, hash);
  }
  sessionStorage.removeItem(TEAM_ORIGIN_STORAGE_KEY);
});

test('org cache changes clear previews before reload unless both identities match', () => {
  const known = JSON.stringify({ config: { session: { user: { sub: 'a' } } } });
  const unknown = JSON.stringify({ config: {} });
  const key = 'lolly:org-config:instance';
  const events: string[] = [];
  const tab = Object.assign(new win.EventTarget(), {
    location: { reload: () => events.push(view.textContent || 'cleared') },
  });
  Object.assign(globalThis, { window: tab });
  try {
    for (const newValue of [unknown, null, known]) {
      view.textContent = 'preview';
      const stop = watchArrival(view, () => events.push('invalidated'), () => {});
      tab.dispatchEvent(new win.StorageEvent('storage', { key, oldValue: known, newValue: known }));
      assert.equal(view.textContent, 'preview');
      tab.dispatchEvent(new win.StorageEvent('storage', { key, oldValue: '{"config":{"inboxUnread":1}}', newValue }));
      assert.deepEqual(events.splice(0), ['invalidated', 'cleared']);
      stop();
    }
  } finally { Object.assign(globalThis, { window: win }); }
});

test('reject unsupported actions and discard unrecognised credentials before rendering', () => {
  assert.equal(readRequest({ ...task, action: 'live' }), null);
  assert.equal(readRequest({ ...task, subject: '' }), null);
  assert.equal(readRequest({ ...task, artwork: 'https://evil.invalid/' }), null);
  const clean = readRequest({ ...task, token: 'secret', fields: task.fields.map(f => ({ ...f, invite: 'secret' })) })!;
  assert.doesNotMatch(JSON.stringify(clean), /secret/);
  assert.notEqual(requestScope('one', 'id', clean), requestScope('two', 'id', clean));
});

test('re-entry restores only the same guest, programme, object and revision', async () => {
  await open();
  assert.match(view.textContent!, /Date \(locked\)/);
  assert.equal(view.querySelector('img')?.alt, 'Approved artwork for Opening night');
  assert.equal(view.querySelector('button')?.textContent, 'Submit for review');
  edit('Kai');
  for (const change of [{ subject: 'guest-b' }, { workspace: 'south' }, { revision: 4 }, { object: 'slide' }]) {
    await open({ ...task, ...change });
    assert.equal(input().value, '');
  }
  await open();
  assert.equal(input().value, 'Kai');
  assert.match(view.textContent!, /Draft restored/);
  const sent: unknown[] = [];
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), '/api/v1/tasks/request');
    if (init?.method !== 'POST') return json(task);
    sent.push(JSON.parse(String(init.body)));
    return json({ responseId: 'proof-4' });
  };
  await submit();
  assert.deepEqual(sent, [{ subject: 'guest-a', workspace: 'north', object: 'poster', revision: 3,
    action: 'review', recipient: 'Rae', fields: { name: 'Kai' } }]);
  assert.match(view.textContent!, /Submitted to Rae. Receipt proof-4/);
  await open();
  assert.equal(input().value, '');
});

test('service visitors see the organisation and destination without team controls', async () => {
  for (const action of ['submit', 'download']) {
    await open({ ...task, kind: 'service', action, artwork: undefined });
    assert.match(view.textContent!, /Summit Council/);
    assert.match(view.textContent!, action === 'submit' ? /Goes to Rae.*Submit/ : /this device.*Download/);
    assert.doesNotMatch(view.textContent!, /team|review/i);
  }
});

test('a fresh refusal, changed scope or disconnection prevents a write and clears the old preview', async () => {
  for (const [status, code, sentence] of [[401, '', /Sign in/], [403, 'WRONG_ACCOUNT', /another account/],
    [403, 'REVOKED', /withdrawn/], [410, '', /expired/], [404, '', /missing/], [0, '', /connection/], [200, '', /changed/]] as const) {
    await open();
    edit('Private');
    let writes = 0;
    globalThis.fetch = async (_url, init) => {
      if (init?.method === 'POST') writes++;
      if (!status) throw new Error('offline');
      return json(status === 200 ? { ...task, subject: 'other' } : { error: { code } }, status);
    };
    await submit();
    assert.equal(writes, 0);
    assert.match(view.textContent!, sentence);
    assert.equal(view.querySelector('img, input'), null);
    assert.ok(view.querySelector('a[href="#/p"]'));
  }
});

test('an old in-flight response cannot paint over the next request', async () => {
  let release!: (response: Response) => void;
  const gate = new Promise<Response>(resolve => { release = resolve; });
  view._cleanup?.();
  globalThis.fetch = () => gate;
  const pending = mountRequest(view, 'request');
  await open({ ...task, title: 'Other', subject: 'other' });
  release(json(task));
  await pending;
  assert.equal(view.querySelector('h1')?.textContent, 'Other');
  assert.equal(input().value, '');
  view._cleanup?.();
});

test('team editor payload stays out of sign-in and returns only after an exact authorised read', async () => {
  const hash = '#/tool/design?title=private';
  const saved = { instance: location.origin, account: 'a', sessionId: 's', projectId: 'p', toolId: 'design', rev: 3, role: 'editor', hash };
  sessionStorage.setItem(TEAM_ORIGIN_STORAGE_KEY, JSON.stringify(saved));
  for (const [scope, rev, projectId, expected] of [['b', 3, 'p', false], ['a', 4, 'p', false], ['a', 3, 'q', false], ['a', 3, 'p', true]] as const) {
    const off = registerSessionSource({ scope, label: 'Work', listProjects: async () => [], listSessions: async () => [],
      fetchSession: async id => ({ id, toolId: 'design', projectId, rev, myRole: 'editor', inputs: {} }) });
    visit(hash);
    const restore = protectTeamReturn(window)!;
    assert.equal(location.hash, '#/team/s');
    await restore();
    assert.equal(location.hash, expected ? hash : '#/team/s');
    off();
  }
});

test('native startup claims only the task and hands other events back exactly once', async () => {
  const { mobileArrival, takeMobileEvents } = await import('../lib/mobile-arrival.ts');
  const file = { kind: 'openFile', value: '123' };
  const ios = await mobileArrival(window, async () => [file, { kind: 'deepLink', value: 'lolly://team/project/p' }]);
  assert.equal(ios, '#/team/project/p');
  const https = await mobileArrival(window, async () => [{ kind: 'deepLink', value: 'https://instance.test/team/s#/' }]);
  assert.equal(https, '#/team/s');
  assert.deepEqual(takeMobileEvents(), [file]);
  assert.deepEqual(takeMobileEvents(), []);
  const android = { LollyShare: { pendingDeepLink: () => 'https://instance.test/#/task/abc' } };
  assert.equal(await mobileArrival(android as unknown as Window, null), '#/task/abc');
});

test('backgrounding drops the preview before checking for revocation on return', async () => {
  await open();
  win.dispatchEvent(new win.Event('pagehide'));
  assert.equal(view.childElementCount, 0);
  globalThis.fetch = async () => json({ error: { code: 'REVOKED' } }, 403);
  win.dispatchEvent(new win.Event('pageshow'));
  await settled();
  assert.match(view.textContent!, /withdrawn/);
  assert.equal(view.querySelector('input, img'), null);
  view._cleanup?.();
});

test('view as cannot restore real partner inputs or send a response', async () => {
  await open();
  edit('Private');
  sessionStorage.setItem('lolly-view-as', JSON.stringify({ token: 'view-only', expiresAt: '2099-01-01T00:00:00Z',
    programme: { id: 'north', name: 'North' } }));
  try {
    await open();
    assert.equal(view.querySelector('button')?.disabled, true);
    assert.equal(view.querySelector('input:not([readonly])'), null);
    assert.doesNotMatch(view.innerHTML, /Private|view-only/);
    assert.match(view.textContent!, /Preview only/);
  } finally {
    sessionStorage.removeItem('lolly-view-as');
    view._cleanup?.();
  }
});

test('a successful HTTP response without a receipt cannot confirm delivery', async () => {
  await open();
  globalThis.fetch = async (_url, init) => json(init?.method === 'POST' ? {} : task);
  await submit();
  assert.doesNotMatch(view.textContent!, /Submitted to/);
  assert.match(view.textContent!, /could not confirm/);
  view._cleanup?.();
});

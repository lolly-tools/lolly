// SPDX-License-Identifier: MPL-2.0
/**
 * The Rendered link row while another design system is active.
 *
 * A server render reads the instance's own tokens, so a link made while Lolly Demo is active
 * would come out in the instance's colours. The row says so and offers no link. The row
 * for the catalog's own system, and every row on a one-system instance, stays as it was.
 *
 * Run directly:  node --test shells/web/src/org/share-links.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://instance.test/#/tool/qr-code', pretendToBeVisual: true });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.location = dom.window.location as unknown as Location;
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);

const { accountLinkError, buildInstanceShareSection, readMaxAccounts, renderedLinkHeldText } = await import('./share-links.ts');
const { buildInviteShareSection } = await import('./invite-share.ts');

const ctx = { toolId: 'qr-code', baseParts: ['url=https%3A%2F%2Fx.test', 'format=svg'], copy: async () => {} };
const config = { instance: { name: 'Proof' }, can: { 'link.create': true, 'export.server': true } } as never;

const settled = () => new Promise(resolve => setTimeout(resolve, 0));
const noHold = async () => null;
const hold = async () => ({ own: 'SUSE' });

test('with the catalog system active the row offers a link, exactly as before', async () => {
  const section = buildInstanceShareSection(ctx, config, noHold)!;
  await settled();
  assert.ok(section.querySelector('[data-act="mint-rendered"]'));
  assert.ok(section.querySelector('[data-rendered-open]'));
  assert.equal(section.querySelector('.share-instance-held'), null);
});

test('the section is built at once, so it mounts when it always did', () => {
  const section = buildInstanceShareSection(ctx, config, () => new Promise(() => {}))!;
  assert.ok(section.querySelector('[data-act="mint-rendered"]'), 'an unanswered read leaves the row as it is');
});

test('with another system active the row says what the instance draws in and offers nothing', async () => {
  const section = buildInstanceShareSection(ctx, config, hold)!;
  await settled();
  assert.equal(section.querySelector('[data-act="mint-rendered"]'), null, 'no way to mint');
  assert.equal(section.querySelector('[data-rendered-open]'), null);
  const held = section.querySelector('.share-instance-held')!;
  assert.match(held.textContent ?? '', /This instance draws rendered links in SUSE\. Switch to SUSE to make one\./);
  assert.equal(held.querySelector('a')?.getAttribute('href'), '#/settings?focus=design-systems-section');
});

test('a switch after the row was drawn is caught at the click, and nothing is minted', async () => {
  const realFetch = globalThis.fetch;
  let posted = 0;
  globalThis.fetch = (async () => { posted += 1; return new Response('{}'); }) as typeof fetch;
  try {
    let answer: { own: string } | null = null;
    const section = buildInstanceShareSection(ctx, config, async () => answer)!;
    await settled();
    const button = section.querySelector<HTMLButtonElement>('[data-act="mint-rendered"]')!;
    answer = { own: 'SUSE' };
    button.click();
    await settled();
    assert.equal(posted, 0, 'no request reached the server');
    assert.ok(section.querySelector('.share-instance-held'));
  } finally { globalThis.fetch = realFetch; }
});

test('the words still read when the name is not known', () => {
  assert.match(renderedLinkHeldText(''), /its own design system/);
  assert.doesNotMatch(renderedLinkHeldText(''), /\{name\}/);
});

test('a caller who may not create links sees no row either way', () => {
  assert.equal(buildInstanceShareSection(ctx, { can: {} } as never, hold), null);
});

// ── Links that let visitors create an account ────────────────────────────────

/** Answer every request from `reply`, and keep what was sent. */
async function posting(reply: { status: number; body: unknown }, run: (sent: Array<{ url: string; body: any }>) => Promise<void>): Promise<void> {
  const realFetch = globalThis.fetch;
  const sent: Array<{ url: string; body: any }> = [];
  globalThis.fetch = (async (url: unknown, init?: RequestInit) => {
    sent.push({ url: String(url), body: JSON.parse(String(init?.body)) });
    return new Response(JSON.stringify(reply.body), { status: reply.status });
  }) as typeof fetch;
  try { await run(sent); } finally { globalThis.fetch = realFetch; }
}
const org = (over: Record<string, unknown>) => ({ instance: { name: 'Proof' }, can: { 'link.create-guest': true, 'user.invite': true }, invites: { links: true }, ...over }) as never;
const pressed = async (section: HTMLElement) => { section.querySelector<HTMLButtonElement>('[data-act="mint-guest"]')!.click(); await settled(); await settled(); };

test('a guest link lets visitors create an account only when the sharer ticks the box', async () => {
  await posting({ status: 201, body: { id: 'l1', url: 'https://instance.test/l/l1?s=x' } }, async (sent) => {
    const section = buildInstanceShareSection(ctx, org({}), noHold)!;
    const box = section.querySelector<HTMLInputElement>('[data-guest-accounts]')!;
    const maxRow = section.querySelector<HTMLElement>('[data-max-accounts]')!.closest('label') as HTMLElement;
    assert.equal(box.checked, false, 'off unless chosen');
    assert.equal(maxRow.style.display, 'none');
    await pressed(section);
    assert.equal('accounts' in sent[0]!.body, false);
    box.checked = true;
    box.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    box.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    assert.equal(maxRow.style.display, 'inline-flex');
    assert.equal(section.querySelector<HTMLElement>('.share-link-row')!.hidden, true, 'the link made before no longer matches');
    section.querySelector<HTMLInputElement>('[data-max-accounts]')!.value = '30';
    await pressed(section);
    assert.deepEqual(sent[1]!.body.accounts, { maxPeople: 30 });
    assert.equal(sent[1]!.body.kind, 'guest-edit');
    assert.equal(section.querySelector('a')!.getAttribute('href'), '/admin#/users?tab=invitations');
  });
});

const pressInvite = async (section: HTMLElement) => { section.querySelector<HTMLButtonElement>('[data-act="mint-invite"]')!.click(); await settled(); await settled(); };

test('where guest links are off, Share offers an invite link that opens this tool', async () => {
  await posting({ status: 201, body: { link: { id: 'jl_1', url: 'https://instance.test/l/team/jl_1.x' } } }, async (sent) => {
    const section = buildInviteShareSection(ctx, org({ can: { 'user.invite': true } }))!;
    assert.match(section.querySelector('summary')!.textContent ?? '', /Invite new people/);
    await pressInvite(section);
    assert.equal(new URL(sent[0]!.url, 'https://instance.test').pathname, '/api/v1/invite-links');
    assert.deepEqual(sent[0]!.body.opens, { toolId: 'qr-code', params: { url: 'https://x.test' } });
    assert.equal(sent[0]!.body.maxPeople, null);
    assert.ok(Math.abs(Date.parse(sent[0]!.body.expiresAt) - Date.now() - 7 * 86_400_000) < 60_000);
    assert.equal(section.querySelector<HTMLInputElement>('.share-link-field')!.value, 'https://instance.test/l/team/jl_1.x');
    assert.equal(section.querySelector('a')!.getAttribute('href'), '/admin#/users?tab=invitations');
    assert.equal(section.querySelector('a')!.closest('p')!.hidden, false);

    const create = section.querySelector<HTMLButtonElement>('[data-act="mint-invite"]')!;
    assert.equal(create.hidden, true, 'Copy is the one button left');
    const max = section.querySelector<HTMLInputElement>('[data-max-accounts]')!;
    max.value = '25';
    max.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    assert.equal(section.querySelector<HTMLElement>('.share-link-row')!.hidden, true, 'the link made before no longer matches');
    assert.equal(create.hidden, false);
    const rebuilt = buildInviteShareSection(ctx, org({ can: {} }))!;
    assert.equal(rebuilt.querySelector<HTMLInputElement>('[data-max-accounts]')!.value, '25', 'the docked panel rebuilds on an edit and keeps the choice');
    await pressInvite(rebuilt);
    assert.equal(sent[1]!.body.maxPeople, 25);
    assert.equal(rebuilt.querySelector('a')!.closest('p')!.hidden, true, 'no way to the console for someone who cannot open it');
  });
});

test('the expiry choices stop at the longest link this person may make', () => {
  const offered = (linkMaxHours?: number) => [...buildInviteShareSection(ctx, org({ invites: { links: true, linkMaxHours } }))!.querySelectorAll<HTMLOptionElement>('[data-invite-hours] option')];
  assert.deepEqual(offered().map((o) => o.value), ['24', '168', '720', '2160']);
  assert.deepEqual(offered(720).map((o) => o.value), ['24', '168', '720']);
  assert.deepEqual(offered(48).map((o) => [o.value, o.hasAttribute('selected')]), [['24', true]]);
  assert.deepEqual(offered(12).map((o) => [o.value, o.textContent]), [['12', '12 hours']]);
});

test('every workspace that lets a person invite has the row, and one that does not has neither the row nor the tick', () => {
  assert.ok(buildInviteShareSection(ctx, org({})), 'also where the person can make guest links');
  assert.equal(buildInviteShareSection(ctx, null), null);
  for (const invites of [undefined, {}, { links: false }]) {
    const section = buildInstanceShareSection(ctx, org({ invites }), noHold)!;
    assert.equal(section.querySelector('[data-guest-accounts]'), null);
    assert.equal(section.querySelector('[data-max-accounts]'), null);
    assert.equal(buildInviteShareSection(ctx, org({ can: {}, invites })), null);
  }
});

test('a guest link stays on screen when an expiry changes, unless it may make accounts', async () => {
  await posting({ status: 201, body: { id: 'l1', url: 'https://instance.test/l/l1?s=x' } }, async () => {
    for (const [invites, hidden] of [[{}, false], [{ links: true }, true]] as const) {
      const section = buildInstanceShareSection(ctx, org({ invites }), noHold)!;
      await pressed(section);
      section.querySelector('[data-guest-ttl]')!.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
      assert.equal(section.querySelector<HTMLElement>('.share-link-row')!.hidden, hidden);
    }
  });
});

test('a personal field cleared after the link was made takes the link away, and a new one leaves the field out', async () => {
  await posting({ status: 201, body: { id: 'l1', url: 'https://instance.test/l/l1?s=x', link: { url: 'https://instance.test/l/team/jl_1.x' } } }, async (sent) => {
    for (const build of [(c: any) => buildInviteShareSection(c, org({}))!, (c: any) => buildInstanceShareSection(c, org({}), noHold)!]) {
      sent.length = 0;
      const heard: Array<() => void> = [];
      const live = { ...ctx, baseParts: ['name=Ana', 'phone=5550100'], onPartsChange: (fn: () => void) => { heard.push(fn); } };
      const section = build(live);
      const press = section.querySelector<HTMLButtonElement>('[data-act="mint-invite"]') ? pressInvite : pressed;
      await press(section);
      const row = section.querySelector<HTMLElement>('.share-link-row')!;
      assert.equal(row.hidden, false);
      live.baseParts.splice(1);
      for (const fn of heard) fn();
      assert.equal(row.hidden, true);
      await press(section);
      const body = sent[1]!.body;
      assert.deepEqual((body.opens ?? body.target).params, { name: 'Ana' });
    }
  });
});

test('nothing can change while a link is being made, and a changed field drops the answer', async () => {
  const realFetch = globalThis.fetch;
  let answer = (_: Response): void => {};
  globalThis.fetch = (() => new Promise<Response>((r) => { answer = r; })) as typeof fetch;
  try {
    let heard = (): void => {};
    const section = buildInviteShareSection({ ...ctx, onPartsChange: (fn: () => void) => { heard = fn; } }, org({}))!;
    const max = section.querySelector<HTMLInputElement>('[data-max-accounts]')!;
    max.value = '';
    section.querySelector<HTMLButtonElement>('[data-act="mint-invite"]')!.click();
    await settled();
    assert.equal(max.disabled, true);
    heard();
    answer(new Response(JSON.stringify({ link: { url: 'https://instance.test/l/team/jl_1.x' } }), { status: 201 }));
    await settled(); await settled();
    assert.equal(max.disabled, false);
    assert.equal(section.querySelector<HTMLElement>('.share-link-row')!.hidden, true);
    assert.match(section.querySelector('.share-instance-error')!.textContent ?? '', /Create the link again/);
  } finally { globalThis.fetch = realFetch; }
});

test('a section built for one workspace sends nothing to another', async () => {
  await posting({ status: 201, body: {} }, async (sent) => {
    let here = true;
    const invite = buildInviteShareSection(ctx, org({}), () => here)!;
    const guest = buildInstanceShareSection(ctx, org({}), noHold, () => here)!;
    here = false;
    await pressInvite(invite);
    await pressed(guest);
    assert.equal(sent.length, 0);
    assert.equal(buildInviteShareSection(ctx, org({}), () => here), null);
    assert.equal(buildInstanceShareSection(ctx, org({}), noHold, () => here), null);
  });
});

test('a refused clipboard says so, and leaves the link selected', async () => {
  await posting({ status: 201, body: { link: { url: 'https://instance.test/l/team/jl_1.x' } } }, async () => {
    const section = buildInviteShareSection({ ...ctx, copy: async () => { throw new Error('denied'); } }, org({}))!;
    await pressInvite(section);
    section.querySelector<HTMLButtonElement>('.share-copy-btn')!.click();
    await settled();
    assert.match(section.querySelector('.share-instance-error')!.textContent ?? '', /Could not copy the link/);
  });
});

test('a refusal says what to do, and a maximum that is not a number is caught first', async () => {
  await posting({ status: 409, body: { error: { code: 'TOOL_NOT_FOR_NEW_PEOPLE' } } }, async (sent) => {
    const section = buildInviteShareSection(ctx, org({ can: {} }))!;
    const max = section.querySelector<HTMLInputElement>('[data-max-accounts]')!;
    max.value = '0';
    await pressInvite(section);
    assert.equal(sent.length, 0);
    assert.match(section.querySelector('.share-instance-error')!.textContent ?? '', /whole number from 1 to 10,000/);
    max.value = '';
    await pressInvite(section);
    assert.match(section.querySelector('.share-instance-error')!.textContent ?? '', /Only some groups can use this tool/);
  });
  const typed = (value: string, badInput = false) => readMaxAccounts({ value, validity: { badInput } as ValidityState });
  assert.deepEqual([typed(''), typed(' 5 '), typed('0'), typed('1.5'), typed('10001'), typed('', true)], [null, 5, undefined, undefined, undefined, undefined]);
  assert.match(accountLinkError(new Error('offline')), /Try again/);
});

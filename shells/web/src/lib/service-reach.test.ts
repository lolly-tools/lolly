// SPDX-License-Identifier: MPL-2.0
/**
 * lib/service-reach.ts: which services each copy of Lolly offers. The hosted site and a
 * self-hosted site are read through their real policy text (vercel.json, and the same
 * text after the deployment script has added a host), so a change to either shows here.
 *
 * The wallpaper connector is left out: it has no address, so these facts say nothing
 * about that one. Penpot has a test of its own, because only an installed app rules it out.
 */
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { configureDeploymentOrigins } from '../../../../scripts/configure-connector-origins.ts';
import { CONNECTOR_FLAGS } from '../feature-flags.ts';
import { approvedExtraOrigins } from './connector-policy.ts';
import { setDropboxClientId } from './dropbox-send.ts';
import { resetConnectionsForTests, saveConnection } from './provider-connections.ts';
import { readReachFacts, serviceReach, type ReachFacts, type ServiceReach } from './service-reach.ts';

const SERVICES = CONNECTOR_FLAGS.map((flag) => flag.connector!).filter((kind) => kind !== 'penpot' && kind !== 'wallpaper');

/** The policy the hosted site sends with every page. */
const HOSTED: string = JSON.parse(readFileSync(new URL('../../../../vercel.json', import.meta.url), 'utf8'))
  .headers.flatMap((block: { headers: Array<{ key: string; value: string }> }) => block.headers)
  .find((header: { key: string }) => header.key === 'Content-Security-Policy').value;

/** A website that sends `policy`; null is a policy that could not be read. */
async function site(policy: string | null): Promise<ReachFacts> {
  return { app: false, phone: null, signIn: new Set(), origins: await approvedExtraOrigins(false, async () => policy) };
}
/** The same site after its operator approved `hosts` with the deployment script. */
const selfHosted = (hosts: string): Promise<ReachFacts> => site(configureDeploymentOrigins(HOSTED, hosts));

/** Every service under the answer it gets, sorted, so a new service must be placed too. */
function offered(facts: ReachFacts): Record<ServiceReach, string[]> {
  const groups: Record<ServiceReach, string[]> = { connect: [], share: [], approval: [], browser: [] };
  for (const kind of SERVICES) groups[serviceReach(kind, facts)].push(kind);
  for (const group of Object.values(groups)) group.sort();
  return groups;
}

const SIGN_IN = ['dropbox', 'gdrive', 'linkedin', 'o365'];
const OWN_ADDRESS = ['bluesky', 'mastodon', 's3', 'webdav'];

test('the hosted site offers the sign-in services, and nothing at an address the person types', async () => {
  assert.deepEqual(offered(await site(HOSTED)), {
    connect: SIGN_IN, share: [], browser: [], approval: ['bluesky', 'discord', 'mastodon', 's3', 'webdav'],
  });
});

test('a site that approved one storage host offers the services that take an address, and still not Discord', async () => {
  const facts = await selfHosted('https://storage.example.com');
  assert.deepEqual(facts.origins, ['https://storage.example.com']);
  assert.deepEqual(offered(facts), {
    connect: [...SIGN_IN, ...OWN_ADDRESS].sort(), share: [], browser: [], approval: ['discord'],
  });
});

test('approving Discord or Bluesky offers that one service, not a form for someone’s own server', async () => {
  assert.deepEqual(offered(await selfHosted('https://discord.com')).approval, OWN_ADDRESS);
  assert.deepEqual(offered(await selfHosted('https://bsky.social')).approval, ['discord', 'mastodon', 's3', 'webdav']);
  assert.deepEqual(offered(await selfHosted('https://bsky.social https://discord.com')).approval, ['mastodon', 's3', 'webdav']);
});

test('a policy that could not be read rules nothing out, and a site that sends none approves nothing', async () => {
  assert.deepEqual(offered(await site(null)).approval, []);
  assert.deepEqual(offered(await site('')).approval, ['bluesky', 'discord', 'mastodon', 's3', 'webdav']);
});

test('a phone app without sign-in registrations sends to those services through Share', () => {
  for (const phone of ['ios', 'android'] as const) {
    const facts: ReachFacts = { app: true, phone, signIn: new Set(), origins: [] };
    assert.deepEqual(offered(facts), {
      connect: [], browser: [], share: [...SIGN_IN, 'mastodon'].sort(), approval: ['bluesky', 'discord', 's3', 'webdav'],
    }, phone);
    assert.deepEqual(offered({ ...facts, signIn: new Set(['dropbox', 'gdrive']) }).connect, ['dropbox', 'gdrive'], phone);
    // Share needs no approval, so an unread policy changes nothing for these rows.
    assert.deepEqual(offered({ ...facts, origins: null }).share, [...SIGN_IN, 'mastodon'].sort(), phone);
  }
});

test('the registrations matter only on a phone', () => {
  assert.equal(serviceReach('gdrive', { app: true, phone: null, signIn: new Set(), origins: [] }), 'connect');
});

test('Penpot goes through the website, so an installed app sends people to a browser for it', async () => {
  assert.equal(serviceReach('penpot', await site(HOSTED)), 'connect');
  assert.equal(serviceReach('penpot', { app: true, phone: null, signIn: new Set(), origins: [] }), 'browser');
  assert.equal(serviceReach('penpot', { app: true, phone: 'ios', signIn: new Set(), origins: null }), 'browser');
});

// ── Reading the environment ──────────────────────────────────────────────────

const page = globalThis as unknown as Record<string, unknown>;
const realNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
function asApp(userAgent: string, maxTouchPoints = 0): void {
  page.window = { __TAURI_INTERNALS__: { invoke() {} } };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent, maxTouchPoints } });
}
afterEach(() => {
  delete page.window;
  if (realNavigator) Object.defineProperty(globalThis, 'navigator', realNavigator);
  setDropboxClientId(null);
  resetConnectionsForTests();
});

test('the facts name the phone, and an iPad that reports itself as a Mac is one', async () => {
  assert.equal((await readReachFacts()).phone, null, 'a browser');
  asApp('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)', 5);
  assert.equal((await readReachFacts()).phone, 'ios');
  asApp('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5);
  assert.equal((await readReachFacts()).phone, 'ios');
  asApp('Mozilla/5.0 (Linux; Android 16; Pixel 10)', 5);
  assert.equal((await readReachFacts()).phone, 'android');
  asApp('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)');
  assert.equal((await readReachFacts()).phone, null, 'the desktop app');
});

test('an app build without an approved list offers no own-address service, on a phone or a computer', async () => {
  for (const [name, userAgent, touch] of [['phone', 'iPhone', 5], ['computer', 'Macintosh', 0]] as const) {
    asApp(userAgent, touch);
    const facts = await readReachFacts();
    assert.deepEqual(facts.origins, [], name);
    for (const kind of ['s3', 'webdav', 'bluesky', 'discord']) assert.equal(serviceReach(kind, facts), 'approval', `${name}: ${kind}`);
  }
});

test('a phone app signs in to Dropbox with the key of the build or the key of the person', async () => {
  asApp('iPhone', 5);
  assert.equal(serviceReach('dropbox', await readReachFacts()), 'share', 'no key yet');
  setDropboxClientId('build-key');
  assert.equal(serviceReach('dropbox', await readReachFacts()), 'connect');
  setDropboxClientId(null);
  await saveConnection({ kind: 'dropbox', account: 'ada', persist: false, config: { clientId: 'own-key' }, connectedAt: '2026-01-01T00:00:00Z' });
  assert.equal(serviceReach('dropbox', await readReachFacts()), 'connect');
});

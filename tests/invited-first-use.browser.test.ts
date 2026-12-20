// SPDX-License-Identifier: MPL-2.0
/** Serve shells/web/dist with vite preview and set LOLLY_ARRIVAL_TEST_URL to its local origin. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright';

const origin = process.env.LOLLY_ARRIVAL_TEST_URL;
const skipReason = origin ? false : 'set LOLLY_ARRIVAL_TEST_URL to a local Vite shell';
const artwork = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const arrivals = [
  ['partner', '#/task/partner', 'Submit for review'],
  ['service', '#/task/service', 'Submit'],
  ['team', '#/team/s', 'Edit slide'],
  ['room', '#/team/s', 'Join room'],
  ['blank', '#/', ''],
] as const;

test('a fresh phone profile opens the requested work before any gallery', { skip: skipReason }, async t => {
  assert.ok(origin && ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(origin).hostname));
  const browser = await chromium.launch({ executablePath: chromium.executablePath(), args: ['--enable-unsafe-webgpu'] });
  t.after(() => browser.close());
  for (const [kind, hash, action] of arrivals) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await page.addInitScript(() => {
      const observer = new MutationObserver(() => {
        if (document.querySelector('.gallery, .welcome-hero, .welcome-dialog[open]')) document.documentElement.dataset.sawGallery = 'yes';
      });
      observer.observe(document, { subtree: true, childList: true });
    });
    const writes: unknown[] = [];
    await page.route('**/api/**', route => {
      const path = new URL(route.request().url()).pathname;
      const post = route.request().method() === 'POST';
      if (post && path.startsWith('/api/v1/tasks/')) writes.push(route.request().postDataJSON());
      const data = {
        '/api/auth/config': { mode: 'open', provider: 'oidc', loginPath: '/api/auth/login' },
        '/api/auth/session': kind === 'room' ? { kind: 'guest', guest: { sessionRef: 's', sessionName: 'Summit studio', toolId: 'design' } }
          : kind === 'team' ? { kind: 'member', user: { sub: 'a', role: 'member' } } : null,
        '/api/v1/org-config': { instance: { name: 'Acme' }, inboxUnread: 0 },
        '/api/v1/projects': { projects: [{ id: 'p', name: 'Summit' }] },
        '/api/v1/sessions/s': { id: 's', projectId: 'p', toolId: 'design', inputs: {}, meta: { label: 'Welcome slide' },
          myRole: 'editor', rev: 2, assignment: { purpose: 'Prepare the first slide.', piece: 'slide', approvedArtwork: artwork } },
        ['/api/v1/tasks/' + kind]: post ? { responseId: 'R-32' } : {
          kind, organisation: 'Summit Council', title: 'Opening night', purpose: 'Add your local contact.', recipient: 'Rae',
          subject: 'a', workspace: 'north', object: 'card', revision: 3, action: kind === 'service' ? 'submit' : 'review', artwork,
          fields: [{ id: 'contact', label: 'Contact', value: '', editable: true }],
        },
      }[path];
      return route.fulfill({ status: data ? 200 : 404, json: data ?? {} });
    });
    await page.goto(origin + '/' + hash, { waitUntil: 'domcontentloaded' });
    if (kind === 'blank') await page.locator('.gallery').first().waitFor();
    else {
      const button = page.getByRole('button', { name: action, exact: true });
      await button.waitFor();
      assert.equal(await page.locator('html').getAttribute('data-saw-gallery'), null, kind);
      assert.equal(await page.locator('.team-link').evaluate(el => el.scrollWidth <= el.clientWidth), true, kind);
      if (kind === 'partner') {
        await page.getByLabel('Contact').fill('Test');
        await page.reload();
        await button.waitFor();
        assert.equal(await page.getByLabel('Contact').inputValue(), 'Test');
        await button.tap();
        await page.getByText(/Receipt R-32/).waitFor();
        assert.deepEqual(writes, [{ subject: 'a', workspace: 'north', object: 'card', revision: 3, action: 'review', recipient: 'Rae', fields: { contact: 'Test' } }]);
      }
    }
    await page.close();
  }
});

test('a signed-out phone replaces the photo and submits one revision for the next reviewer', { skip: skipReason }, async t => {
  assert.ok(origin && ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(origin).hostname));
  const browser = await chromium.launch({ executablePath: chromium.executablePath() });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const task = {
    guided: 1, kind: 'partner', subject: 'guest', workspace: 'studio', object: 'poster', action: 'review',
    organisation: 'Summit', requester: 'Ana', recipient: 'Rae', title: 'Summit poster', purpose: 'Update the poster',
    artwork, revision: 7, expiresAt: Date.now() + 3600000, fields: [
      { id: 'headline', label: 'Event title', type: 'text', required: true, maxLength: 20, editable: true, value: 'Summit' },
      { id: 'photo', label: 'Event photo', type: 'image', editable: true, value: '' },
    ],
  };
  const writes: unknown[] = [];
  await page.route('**/api/**', route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === '/api/auth/config') return route.fulfill({ json: { mode: 'open', provider: 'oidc', loginPath: '/api/auth/login' } });
    if (path !== '/api/v1/tasks/poster') return route.fulfill({ status: 404, json: {} });
    if (request.method() === 'GET') return route.fulfill({ json: task });
    const data = request.postDataJSON();
    writes.push(data.fields);
    return route.fulfill({ json: { submissionId: data.submissionId, revision: 8, responseId: 'R-8', nextOwner: 'Rae' } });
  });
  await page.goto(origin + '/#/task/poster', { waitUntil: 'domcontentloaded' });
  const button = page.getByRole('button', { name: 'Submit', exact: true });
  await button.waitFor();
  assert.equal(await page.locator('.team-link').evaluate(el => el.scrollWidth <= el.clientWidth), true);
  assert.equal(await page.locator('.gallery, .tool-stage').count(), 0);
  await page.getByLabel('Event title').fill('Too long for this headline');
  assert.equal(await button.isDisabled(), true);
  await page.getByLabel('Event title').fill('Friday');
  await page.getByLabel('Event photo').setInputFiles({ name: 'photo.png', mimeType: 'image/png',
    buffer: Buffer.from(artwork.split(',')[1]!, 'base64') });
  await page.getByRole('img', { name: 'Event photo' }).waitFor();
  await button.tap();
  await page.getByText(/revision 8.*Rae.*R-8/).waitFor();
  assert.deepEqual(writes, [{ headline: 'Friday', photo: artwork }]);
});

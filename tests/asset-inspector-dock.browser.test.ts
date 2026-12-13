// SPDX-License-Identifier: MPL-2.0
/** Real asset modal layout, splitter gestures, disclosure state and the narrow credential journey. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { getBrowser, closeBrowser } from '../packages/node-shell/src/browsers.ts';
const origin = process.env.LOLLY_ASSETS_TEST_URL ?? process.env.LOLLY_IMPORT_TEST_URL;
const entry = { id: 'ext/dam/art', name: 'Campaign artwork', provider: 'dam', type: 'vector', version: '1234567890123456',
  formats: [{ format: 'svg', url: '/catalog/ext/dam/art/one' }],
  meta: { providerLabel: 'Campaign library', assetFiles: [{ id: 'a'.repeat(24), name: 'art.svg', format: 'svg', role: 'original', url: '/catalog/ext/dam/art/one' }] } };

test('asset inspector resizes, collapses and keeps the complete journey readable at narrow widths', { skip: origin ? false : 'set LOLLY_ASSETS_TEST_URL or LOLLY_IMPORT_TEST_URL to a local web shell', timeout: 120_000 }, async () => {
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin!).hostname));
  const browser = await getBrowser(), context = await browser.newContext({ viewport: { width: 1360, height: 1000 } }), page = await context.newPage();
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.route('**/catalog/assets/index.json*', route => route.fulfill({ json: { assets: [] } }));
  await page.route('**/catalog/ext/**', route => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480"><rect width="640" height="480" fill="#075b50"/><text x="50" y="240" font-size="50" fill="white">Campaign artwork</text></svg>' }));
  await page.route('**/api/v1/catalog/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/sources')) return route.fulfill({ json: { scope: 'fixture', sources: [{ id: 'dam', label: 'Campaign library', status: 'current', count: 1 }] } });
    if (path === '/api/v1/catalog/assets') return route.fulfill({ json: { assets: [entry], total: 1, nextCursor: null, version: 'fixture', complete: true,
      capabilities: { indexedFilters: ['scope', 'q', 'source', 'types', 'tag', 'taxonomyKind', 'taxonomyId'] }, facets: { sources: [], sections: [], collections: [], tags: [], types: [] } } });
    return route.fulfill({ json: { ...entry, canEdit: false, fields: { campaign: 'Launch' }, fieldDefs: [{ id: 'campaign', label: 'Campaign', kind: 'text' }] } });
  });
  const injectJourney = async () => page.evaluate(async () => {
    const path = '/src/views/valid.ts'; const { stepsHtml } = await import(path);
    const report = { state: 'unverified', history: [{ action: 'c2pa.metadata', softwareAgent: 'Lolly', when: '2026-08-10T02:14:00Z', description: 'Author, copyright and licence embedded. Long recorded source: ' + 'recorded-value-'.repeat(12) }] };
    const box = document.querySelector<HTMLElement>('.cat-cred-panels')!; box.innerHTML = stepsHtml(report); box.hidden = false;
  });
  const noOverflow = async () => {
    const measured = await page.locator('.cat-inspector').evaluate(element => [...element.querySelectorAll<HTMLElement>('.cat-inspector-scroll, .valid-steps, .valid-step-main, .valid-step-meta')]
      .filter(node => node.getBoundingClientRect().height > 0).map(node => ({ cls: node.className, client: node.clientWidth, scroll: node.scrollWidth })));
    assert.ok(measured.every(row => row.scroll <= row.client + 1), JSON.stringify(measured));
  };
  try {
    // A fold stored for the retired Technical details section must not linger.
    await page.addInitScript(() => { try { localStorage.setItem('lolly:asset-inspector', JSON.stringify({ 'section:technical': 1 })); } catch { /* blocked storage */ } });
    await page.goto(`${origin}/#/a`, { waitUntil: 'domcontentloaded' });
    await page.locator('.cat-remote .cat-tile-open').first().click();
    // One Details section holds the record's rows and the file's own facts, each label led by a hidden glyph.
    const details = page.locator('[data-inspector-section="details"]');
    await details.waitFor();
    assert.equal(await details.locator('.section-card-title').textContent(), 'Details');
    assert.equal(await page.locator('[data-inspector-section="technical"]').count(), 0);
    assert.equal(await details.locator('[data-meta="format"]').count(), 1, 'Format is shown once');
    const glyphs = await details.locator('dl > div > dt').evaluateAll(dts => dts.map(dt => ({ label: dt.textContent, hidden: dt.querySelector('svg.cat-meta-icon')?.getAttribute('aria-hidden') })));
    assert.ok(glyphs.length >= 4 && glyphs.every(row => row.label && row.hidden === 'true'), JSON.stringify(glyphs));
    assert.equal(await page.evaluate(() => localStorage.getItem('lolly:asset-inspector')?.includes('section:technical') ?? false), false);
    const dialog = page.locator('.cat-details'), grip = page.getByRole('separator', { name: 'Resize asset details' });
    await page.getByRole('button', { name: 'Inspect & verify', exact: true }).waitFor();
    assert.equal(await page.getByRole('button', { name: 'Check Content Credentials', exact: true }).count(), 0);
    assert.equal(await page.locator('.cat-inspector-scroll > details').last().getAttribute('data-inspector-section'), 'checks');
    await page.getByText('Origins & credentials', { exact: true }).click(); await injectJourney();
    await page.getByText('1 step', { exact: true }).waitFor();
    assert.equal(await page.locator('.valid-step-agent').evaluate(node => getComputedStyle(node).color), await page.locator('.cat-inspector').evaluate(node => getComputedStyle(node).color));
    await page.locator('.cat-inspector-primary').getByRole('button', { name: /^Download/ }).waitFor();
    const initialPreview = (await page.locator('.cat-details-preview').boundingBox())!.width;
    await grip.focus(); await page.keyboard.press('Home');
    await page.waitForFunction(() => document.querySelector('.cat-details')?.classList.contains('is-inspector-collapsed'));
    assert.equal(await dialog.locator(':scope > .cat-details-header > .cat-details-close').count(), 1, 'Close stays in the top row when details collapse');
    assert.ok((await page.locator('.cat-details-preview').boundingBox())!.width > initialPreview + 250);
    await page.keyboard.press('ArrowLeft');
    assert.equal(await grip.getAttribute('aria-valuenow'), '300'); await noOverflow();
    const atMin = await grip.boundingBox(); assert.ok(atMin);
    await page.mouse.move(atMin.x + atMin.width / 2, atMin.y + atMin.height / 2); await page.mouse.down(); await page.mouse.move(atMin.x - 210, atMin.y + atMin.height / 2, { steps: 10 }); await page.mouse.up();
    assert.ok(Number(await grip.getAttribute('aria-valuenow')) >= 500); await noOverflow();
    const wide = (await grip.boundingBox())!;
    await page.mouse.move(wide.x + 4, wide.y + wide.height / 2); await page.mouse.down(); await page.mouse.move(wide.x + 400, wide.y + wide.height / 2, { steps: 10 }); await page.mouse.up();
    assert.equal(await grip.getAttribute('aria-valuenow'), '48');
    const shut = (await grip.boundingBox())!;
    await page.mouse.move(shut.x + 4, shut.y + shut.height / 2); await page.mouse.down(); await page.mouse.move(shut.x - 250, shut.y + shut.height / 2, { steps: 10 }); await page.mouse.up();
    assert.equal(await dialog.evaluate(node => node.classList.contains('is-inspector-collapsed')), false);
    await grip.focus(); await page.keyboard.press('Enter'); assert.equal(await grip.getAttribute('aria-valuenow'), '380');
    await page.getByRole('button', { name: 'Collapse asset details', exact: true }).click();
    await page.getByRole('button', { name: 'Expand asset details', exact: true }).click(); assert.equal(await grip.getAttribute('aria-valuenow'), '380');
    if (process.env.LOLLY_ASSETS_EVIDENCE) { await mkdir(process.env.LOLLY_ASSETS_EVIDENCE, { recursive: true }); await page.screenshot({ path: `${process.env.LOLLY_ASSETS_EVIDENCE}/inspector-desktop.png` }); }
    await grip.focus(); await page.keyboard.press('Home'); await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => !document.querySelector('.cat-details')?.classList.contains('is-inspector-collapsed'));
    assert.equal(await grip.isVisible(), false); assert.equal(await dialog.evaluate(node => node.classList.contains('is-inspector-collapsed')), false);
    assert.equal(await dialog.locator(':scope > .cat-details-header > .cat-details-close').count(), 1, 'Close stays in the top row on a phone');
    await page.locator('.valid-steps').scrollIntoViewIfNeeded(); await noOverflow();
    assert.ok((await page.locator('.cat-details-close').boundingBox())!.y >= 0);
    await page.evaluate(() => document.documentElement.setAttribute('data-a11y-text', 'large')); await noOverflow();
    assert.equal(await page.locator('.cat-inspector-scroll').evaluate(node => node instanceof HTMLElement && node.inert), false);
    if (process.env.LOLLY_ASSETS_EVIDENCE) await page.screenshot({ path: `${process.env.LOLLY_ASSETS_EVIDENCE}/inspector-mobile.png` });
    await page.setViewportSize({ width: 1360, height: 1000 });
    await page.waitForFunction(() => document.querySelector('.cat-details')?.classList.contains('is-inspector-collapsed'));
    assert.equal(await dialog.evaluate(node => node.classList.contains('is-inspector-collapsed')), true);
    await page.getByRole('button', { name: 'Expand asset details', exact: true }).click();
    await page.locator('.cat-details-close').click(); await page.locator('.cat-remote .cat-tile-open').first().click();
    assert.equal(await page.getByRole('separator', { name: 'Resize asset details' }).getAttribute('aria-valuenow'), '380');
    assert.equal(await page.locator('[data-inspector-section="credentials"]').evaluate(node => (node as HTMLDetailsElement).open), true);
    await page.getByRole('button', { name: 'Inspect & verify', exact: true }).click();
    await page.waitForURL('**/#/verify?asset=ext%2Fdam%2Fart');
    await page.locator('.verify-view').waitFor(); assert.equal(await page.locator('.cat-details').count(), 0);
    assert.deepEqual(errors, []);
  } catch (error) {
    console.error(JSON.stringify({ errors, body: (await page.locator('body').innerText()).slice(-3500) })); throw error;
  } finally { await context.close(); await closeBrowser(); }
});

test('a catalog PDF shows its recorded size at once, its pages from the viewer\'s read, and on a phone the details open from the header', { skip: origin ? false : 'set LOLLY_ASSETS_TEST_URL or LOLLY_IMPORT_TEST_URL to a local web shell', timeout: 120_000 }, async () => {
  assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin!).hostname));
  // A three-page PDF with a US Letter MediaBox, written out by hand so the test needs no fixture file.
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R 4 0 R 5 0 R] /Count 3 >>',
    ...[3, 4, 5].map(() => '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>')];
  let body = '%PDF-1.4\n'; const offsets: number[] = [];
  objects.forEach((object, index) => { offsets.push(body.length); body += `${index + 1} 0 obj ${object} endobj\n`; });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const pdf = Buffer.from(body, 'latin1');
  const book = { id: 'ext/dam/book', name: 'Brand book', provider: 'dam', type: 'data', version: '1234567890123458',
    formats: [{ format: 'pdf', url: '/catalog/ext/dam/book/one', size: pdf.length }], meta: { providerLabel: 'Campaign library' } };
  const browser = await getBrowser(), context = await browser.newContext({ viewport: { width: 390, height: 844 } }), page = await context.newPage();
  const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.route('**/catalog/assets/index.json*', route => route.fulfill({ json: { assets: [] } }));
  await page.route('**/catalog/ext/**', route => route.fulfill({ contentType: 'application/pdf', body: pdf }));
  await page.route('**/api/v1/catalog/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/sources')) return route.fulfill({ json: { scope: 'fixture', sources: [{ id: 'dam', label: 'Campaign library', status: 'current', count: 1 }] } });
    if (path === '/api/v1/catalog/assets') return route.fulfill({ json: { assets: [book], total: 1, nextCursor: null, version: 'fixture', complete: true,
      capabilities: { indexedFilters: ['scope', 'q', 'source', 'types', 'tag', 'taxonomyKind', 'taxonomyId'] }, facets: { sources: [], sections: [], collections: [], tags: [], types: [] } } });
    return route.fulfill({ json: { ...book, canEdit: false, fields: {}, fieldDefs: [] } });
  });
  try {
    await page.goto(`${origin}/#/a`, { waitUntil: 'domcontentloaded' });
    await page.locator('.cat-remote .cat-tile-open').first().click();
    const details = page.locator('[data-inspector-section="details"]');
    await details.waitFor({ state: 'attached' });
    // The record's size is there before any read; the viewer's read adds the pages.
    assert.equal(await details.locator('[data-meta="fileSize"] dd').textContent(), `${pdf.length} B`);
    await details.locator('[data-meta="pages"]').waitFor({ state: 'attached' });
    assert.equal(await details.locator('[data-meta="pages"] dd').textContent(), '3');
    assert.equal(await details.locator('[data-meta="dimensions"] dd').textContent(), '612 × 792 pt');
    // A real click, so a header covering the button fails here.
    const toggle = page.locator('.cat-details-header .asset-viewer-details-toggle');
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
    await page.locator('.cat-inspector-title-row').getByText('Brand book', { exact: true }).waitFor();
    await page.locator('.cat-inspector-primary').getByRole('button', { name: /^Download/ }).waitFor();
    await details.scrollIntoViewIfNeeded();
    assert.ok(await details.locator('[data-meta="pages"]').isVisible());
    if (process.env.LOLLY_ASSETS_EVIDENCE) await page.screenshot({ path: `${process.env.LOLLY_ASSETS_EVIDENCE}/inspector-pdf-phone.png` });
    await page.getByRole('button', { name: 'Back to preview', exact: true }).click();
    await page.locator('.asset-format-viewer').waitFor();
    assert.equal(await page.locator('.cat-inspector').isVisible(), false);
    assert.deepEqual(errors, []);
  } catch (error) {
    console.error(JSON.stringify({ errors, body: (await page.locator('body').innerText()).slice(-3500) })); throw error;
  } finally { await context.close(); await closeBrowser(); }
});

test('a narrow browse pane keeps its selected asset and the adjacent inspector usable', { skip: !origin, timeout: 90_000 }, async () => {
  const browser = await getBrowser();
  const context = await browser.newContext({ viewport: { width: 951, height: 669 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  try {
    await page.addInitScript(() => {
      localStorage.setItem('lolly-split', JSON.stringify({ assets: 1 / 3 }));
      localStorage.setItem('lolly:asset-inspector', JSON.stringify({ collapsed: 1 }));
    });
    await page.goto(`${origin}/#/a`, { waitUntil: 'domcontentloaded' });
    const first = page.locator('.cat-tile[data-id]').first();
    await first.locator('.cat-tile-open').click();
    const dialog = page.locator('dialog.cat-details.is-split-pane[open]');
    await dialog.waitFor();
    const title = dialog.locator('.cat-inspector-head');
    await title.waitFor();
    assert.equal(await dialog.locator('.cat-inspector-grip').isVisible(), false);
    assert.equal(await title.evaluate(el => el instanceof HTMLElement && el.inert), false);
    const preview = (await dialog.locator('.cat-details-preview').boundingBox())!;
    await page.waitForFunction(() => {
      const preview = document.querySelector('.cat-details-preview')!.getBoundingClientRect();
      const title = document.querySelector('.cat-inspector-head')!.getBoundingClientRect();
      return Math.abs(title.top - preview.bottom) < 2;
    });
    const close = dialog.locator('.cat-details-close');
    await close.scrollIntoViewIfNeeded();
    const closeBox = (await close.boundingBox())!;
    assert.ok(closeBox.x < preview.x + preview.width / 2 && closeBox.height >= 44);
    await page.waitForFunction(() => {
      const r = document.querySelector('.cat-tile[data-id]')?.getBoundingClientRect();
      return !!r && r.top < innerHeight && r.bottom > 0;
    });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    const controls = await page.locator('.catalog .gallery-topbar > :is(.mobile-brand-logo, .view-toggle-wrap, .gallery-topright)').evaluateAll(els =>
      els.map(el => el.getBoundingClientRect().toJSON() as { left: number; top: number; right: number; bottom: number; width: number }));
    assert.equal(controls.length, 3);
    for (const [i, a] of controls.entries()) {
      assert.ok(a.width > 0 && a.left >= 0 && a.right <= preview.x, JSON.stringify(a));
      for (const b of controls.slice(i + 1)) assert.ok(a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1);
    }
    await close.click();
    await dialog.waitFor({ state: 'detached' });
    assert.equal(await page.locator('html[data-edge-dock]').count(), 0);
    await page.setViewportSize({ width: 669, height: 951 });
    await page.locator('.cat-tile[data-id*="emoji"] .cat-tile-open').first().click();
    const picker = dialog.locator('.emoji-set-browser');
    await picker.getByRole('searchbox').fill('artist');
    await picker.locator('.emoji-set-grid img').first().waitFor();
    assert.ok(await dialog.locator('.cat-inspector-head').isVisible());
    assert.equal(await dialog.locator('.asset-viewer-details-toggle').isVisible(), false);
    await close.click();
  } finally { await context.close(); await closeBrowser(); }
});

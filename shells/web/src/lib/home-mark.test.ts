// SPDX-License-Identifier: MPL-2.0
/**
 * lib/home-mark.ts: the design system's mark at home (plan 384 M5). The pure rules
 * (which refs, the drawn height, Lolly's own two packs) and the mount, on a fake host
 * that reads a fixture from tests/fixtures/interface-rooms through the engine's own
 * token set, so a ref resolves here as it does in the app.
 */
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { createTokenSet } from '../../../../engine/src/tokens.ts';
import { readMarkRules } from '../../../../engine/src/mark-rules.ts';
import {
  HOME_MARK_CEILING_PX, HOME_MARK_FLOOR_PX, forgetLastHomeMark, homeMarkHeight, homeMarkRefs, homeMarkUrl,
  markMinHeightPx, mountHomeMark, readHomeMarkFacts, showsHomeMark, tokenThemeFor, type HomeMarkHost,
} from './home-mark.ts';

const fixture = (slug: string): Record<string, unknown> =>
  JSON.parse(readFileSync(new URL(`../../../../tests/fixtures/interface-rooms/${slug}.json`, import.meta.url), 'utf8'));

/** A host over one tokens document: the record, the snapshot, the resolver and an asset store. */
function fakeHost(doc: unknown, opts: { headId?: string; label?: string; urls?: Record<string, string> } = {}): HomeMarkHost & { reads: string[] } {
  const reads: string[] = [];
  const headId = opts.headId ?? 'user/ds/abc/tokens/brand';
  return {
    reads,
    tokens: {
      async resolve(ref, o = {}) { return createTokenSet(doc, o.theme ? { theme: o.theme } : {}).resolve(ref); },
      async themes() { return createTokenSet(doc, {}).themes(); },
      async snapshot() { return { document: doc, system: { label: opts.label ?? 'Citrine Signal', headId } }; },
      async activeRecord() { return { id: 'abc', label: opts.label ?? 'Citrine Signal', headId, locked: false, source: { kind: 'local' } }; },
    },
    assets: {
      async get(id) { reads.push(id); const url = opts.urls?.[id]; return url ? { url } : null; },
    },
  };
}

const URLS = {
  'interface-rooms/bright-lead/logo': '/catalog/bright-lead/logo.svg',
  'interface-rooms/bright-lead/logo-reverse': '/catalog/bright-lead/logo-reverse.svg',
};

afterEach(() => forgetLastHomeMark());

test('each look tries the horizontal forms in the logo reader\'s order', () => {
  assert.deepEqual(homeMarkRefs('light'), ['{asset.logo.horizontal-primary}']);
  assert.deepEqual(homeMarkRefs('dark'), ['{asset.logo.horizontal-primary-reverse}', '{asset.logo.horizontal-primary}']);
  assert.deepEqual(homeMarkRefs('brand'), ['{asset.logo.horizontal-on-brand}', '{asset.logo.horizontal-primary-reverse}', '{asset.logo.horizontal-primary}']);
});

test('brand reads the light set unless the document declares a brand theme', () => {
  assert.equal(tokenThemeFor('light', ['light', 'dark']), 'light');
  assert.equal(tokenThemeFor('dark', ['light', 'dark']), 'dark');
  assert.equal(tokenThemeFor('brand', ['light', 'dark']), 'light');
  assert.equal(tokenThemeFor('brand', ['light', 'dark', 'brand']), 'brand');
});

test('the drawn height is 28px, the stated minimum when taller, and nothing over 56px', () => {
  assert.equal(homeMarkHeight(null), HOME_MARK_FLOOR_PX);
  assert.equal(homeMarkHeight(20), 28, 'a smaller minimum keeps the floor');
  assert.equal(homeMarkHeight(32), 32);
  assert.equal(homeMarkHeight(40.2), 41, 'rounded up, never under the minimum');
  assert.equal(homeMarkHeight(HOME_MARK_CEILING_PX), 56);
  assert.equal(homeMarkHeight(60), null, 'a minimum the top row cannot hold leaves the slot empty');
});

test('the minimum is the default mark\'s, the horizontal form\'s own first, px before mm', () => {
  assert.equal(markMinHeightPx(readMarkRules(fixture('bright-lead'))), 32, 'the bright lead fixture states 32px');
  assert.equal(markMinHeightPx(readMarkRules({})), null, 'no rules, no minimum');
  assert.equal(markMinHeightPx({ marks: { default: { minSize: { px: 30 }, forms: { horizontal: { minSize: { px: 44 } } } } } }), 44);
  assert.equal(markMinHeightPx({ marks: { default: { minSize: { px: 30, mm: 20 } } } }), 30);
  assert.equal(Math.round(markMinHeightPx({ marks: { default: { minSize: { mm: 10 } } } })!), 38, '10mm at 96 px to the inch');
  assert.equal(markMinHeightPx({ marks: { partner: { minSize: { px: 99 } } } }), null, 'only the default identity counts');
});

test('Lolly\'s own two packs show no mark; every other pack does', () => {
  assert.equal(showsHomeMark('lolly/tokens/brand'), false);
  assert.equal(showsHomeMark('lolly/tokens/demo'), false);
  assert.equal(showsHomeMark('user/ds/abc/tokens/brand'), true);
  assert.equal(showsHomeMark('suse/tokens/brand'), true);
});

test('the facts read the gate, the size and the name once', async () => {
  const facts = await readHomeMarkFacts(fakeHost(fixture('bright-lead')));
  assert.deepEqual(facts, { height: 32, label: 'Citrine Signal', themeNames: ['light', 'dark'] });
  assert.equal(await readHomeMarkFacts(fakeHost(fixture('bright-lead'), { headId: 'lolly/tokens/demo' })), null, 'Lolly Demo: no mark');
  const tall = fixture('bright-lead');
  (tall.$extensions as { 'com.suse.lolly': { marks: unknown } })['com.suse.lolly'].marks = { default: { minSize: { px: 72 } } };
  assert.equal(await readHomeMarkFacts(fakeHost(tall)), null, 'a 72px minimum is never drawn smaller');
});

test('the url is the first form the host has a file for', async () => {
  const host = fakeHost(fixture('bright-lead'), { urls: URLS });
  assert.equal(await homeMarkUrl(host, 'light', ['light', 'dark']), '/catalog/bright-lead/logo.svg');
  assert.equal(await homeMarkUrl(host, 'dark', ['light', 'dark']), '/catalog/bright-lead/logo-reverse.svg');
  assert.equal(await homeMarkUrl(host, 'brand', ['light', 'dark']), '/catalog/bright-lead/logo-reverse.svg', 'no on-brand form: the reverse');
  const missing = fakeHost(fixture('bright-lead'), { urls: { 'interface-rooms/bright-lead/logo': '/l.svg' } });
  assert.equal(await homeMarkUrl(missing, 'dark', ['light', 'dark']), '/l.svg', 'no reverse file: the primary');
  assert.equal(await homeMarkUrl(fakeHost(fixture('bright-lead')), 'light', []), null, 'no file at all: no mark');
});

const settle = async (): Promise<void> => { for (let i = 0; i < 20; i++) await new Promise(r => setTimeout(r, 0)); };

function galleryDom(theme = 'light') {
  const dom = new JSDOM(`<!doctype html><html data-theme="${theme}"><body><div class="gallery"><h1 class="visually-hidden">Lolly</h1><div class="featured-mount"></div></div></body></html>`, { url: 'http://localhost/' });
  return { dom, gallery: dom.window.document.querySelector<HTMLElement>('.gallery')! };
}

test('the mount puts one mark after the heading, sized, named and following the theme', async () => {
  const { dom, gallery } = galleryDom();
  const stop = mountHomeMark(gallery, fakeHost(fixture('bright-lead'), { urls: URLS }));
  await settle();
  const slots = gallery.querySelectorAll('.home-mark');
  assert.equal(slots.length, 1);
  assert.equal(gallery.firstElementChild?.nextElementSibling, slots[0], 'right after the page heading');
  const img = gallery.querySelector<HTMLImageElement>('.home-mark-img')!;
  assert.equal(img.getAttribute('src'), '/catalog/bright-lead/logo.svg');
  assert.equal(img.alt, 'Citrine Signal');
  assert.equal(img.getAttribute('height'), '32');
  assert.equal((slots[0] as HTMLElement).style.getPropertyValue('--home-mark-h'), '32px');
  assert.ok(gallery.classList.contains('has-home-mark'));
  assert.equal(gallery.querySelector('.home-mark')?.textContent, '', 'no caption, no lock');

  dom.window.document.documentElement.dataset.theme = 'dark';
  await settle();
  assert.equal(img.getAttribute('src'), '/catalog/bright-lead/logo-reverse.svg', 'dark swaps to the reverse form');

  stop();
  assert.equal(gallery.querySelector('.home-mark'), null, 'the teardown takes the slot away');
  assert.ok(!gallery.classList.contains('has-home-mark'));
});

test('no slot for Lolly\'s own packs or a pack with no logo file', async () => {
  for (const host of [
    fakeHost(fixture('bright-lead'), { urls: URLS, headId: 'lolly/tokens/brand' }),
    fakeHost(fixture('bright-lead')),
  ]) {
    const { gallery } = galleryDom();
    const stop = mountHomeMark(gallery, host);
    await settle();
    assert.equal(gallery.querySelector('.home-mark'), null);
    assert.ok(!gallery.classList.contains('has-home-mark'));
    stop();
  }
});

test('a design system switch reads the mark again', async () => {
  const { dom, gallery } = galleryDom();
  let headId = 'user/ds/abc/tokens/brand';
  const host = fakeHost(fixture('bright-lead'), { urls: URLS });
  const tokens = host.tokens!;
  host.tokens = { ...tokens, async activeRecord() { return { id: 'x', label: 'Citrine Signal', headId, locked: false, source: { kind: 'local' } }; } };
  const stop = mountHomeMark(gallery, host);
  await settle();
  assert.ok(gallery.querySelector('.home-mark'));
  headId = 'lolly/tokens/demo';
  dom.window.dispatchEvent(new dom.window.Event('lolly:design-system-changed'));
  await settle();
  assert.equal(gallery.querySelector('.home-mark'), null, 'switched to Lolly Demo: the slot goes');
  stop();
});

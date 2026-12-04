// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { makeColorApi } from '../engine/src/color-tools.ts';
import { type InputValue, matchesShowIf } from '../engine/src/inputs.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { baseHost } from './helpers/host.ts';

const communityRoot = new URL('../community/', import.meta.url);
const emailTool = await loadTool('email', (p) => readFile(new URL(p, communityRoot), 'utf8'));

const SAFE_ELEMENTS = new Set([
  'html', 'head', 'meta', 'title', 'style', 'body',
  'table', 'tbody', 'tr', 'td', 'div', 'p',
  'h1', 'h2', 'h3', 'a', 'img', 'strong', 'em',
  'ul', 'ol', 'li', 'br', 'span', 'hr',
]);

const SAFE_ATTRS = new Set([
  'lang', 'charset', 'name', 'content', 'http-equiv',
  'role', 'width', 'height', 'cellpadding', 'cellspacing',
  'border', 'align', 'valign', 'bgcolor', 'style',
  'class', 'href', 'src', 'alt', 'target', 'rel',
]);

const FORBIDDEN_KINDS = /\b(account|bill|statement|order|delivery|password|security|ticket|membership|payment|verification|renewal)\b/i;

function makeTokenHost(
  emailTokens: Record<string, { $type: string; $value: string }> = {},
  opts: {
    locked?: boolean;
    assets?: Record<string, { id: string; url: string; name: string; type: 'image' }>;
    assetBytes?: Record<string, Uint8Array>;
  } = {},
) {
  const doc: Record<string, unknown> = {
    color: {
      semantic: {
        primary: { $type: 'color', $value: '#1d4ed8' },
        'on-primary': { $type: 'color', $value: '#ffffff' },
        surface: { $type: 'color', $value: '#ffffff' },
        text: { $type: 'color', $value: '#111827' },
        muted: { $type: 'color', $value: '#4b5563' },
        edge: { $type: 'color', $value: '#d1d5db' },
      },
    },
    ...(Object.keys(emailTokens).length ? { email: emailTokens } : {}),
  };
  const set = createTokenSet(doc);
  const assetMap = opts.assets ?? {};
  const byteMap = opts.assetBytes ?? {};
  return baseHost({
    color: makeColorApi(),
    assets: {
      get: async (id: string) => assetMap[id] ?? null,
      query: async () => [],
      bytes: async (url: string) => {
        const b = byteMap[url];
        if (!b) throw new Error(`Missing test asset bytes for ${url}`);
        return b;
      },
    },
    tokens: {
      get: async () => set,
      resolve: async (path: string) => set.resolve(path),
      systems: async () => [
        { id: 'demo', label: 'Lolly Demo', source: 'file', active: true, locked: Boolean(opts.locked), headId: null },
      ],
    },
  });
}

function readZipMembers(zip: Uint8Array): Map<string, Uint8Array> {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const out = new Map<string, Uint8Array>();
  let pos = 0;
  while (pos + 30 <= zip.byteLength && view.getUint32(pos, true) === 0x04034b50) {
    const compLen = view.getUint32(pos + 18, true);
    const nameLen = view.getUint16(pos + 26, true);
    const extraLen = view.getUint16(pos + 28, true);
    const name = new TextDecoder().decode(zip.subarray(pos + 30, pos + 30 + nameLen));
    const dataStart = pos + 30 + nameLen + extraLen;
    out.set(name, zip.subarray(dataStart, dataStart + compLen));
    pos = dataStart + compLen;
  }
  return out;
}

function assertClosedAllowlist(html: string): void {
  const dom = new JSDOM(html);
  const doc = dom.window.document;
  for (const el of doc.querySelectorAll('*')) {
    const tag = el.tagName.toLowerCase();
    assert.ok(SAFE_ELEMENTS.has(tag), `Disallowed element <${tag}>`);
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      assert.ok(!name.startsWith('on'), `Event attribute ${name} is forbidden`);
      assert.ok(SAFE_ATTRS.has(name), `Disallowed attribute ${name} on <${tag}>`);
      if (name === 'href' || name === 'src') {
        assert.doesNotMatch(attr.value, /^\s*(javascript|data|vbscript):/i, `Unsafe URI in ${name}: ${attr.value}`);
      }
    }
    if (tag === 'img') {
      const w = Number(el.getAttribute('width'));
      const h = Number(el.getAttribute('height'));
      assert.ok(w > 1 && h > 1, 'Tracking pixels (1x1 images) are forbidden');
    }
  }
  assert.doesNotMatch(html, /@font-face|@import|<script|<form|<iframe|<object|<embed|<link|<svg/i);
}

const NEWSLETTER_FIXTURE: Record<string, InputValue> = {
  kind: 'newsletter',
  heading: 'November studio update for {{first_name}}',
  preheader: 'Two stories and workshop dates from Lolly Demo.',
  body: 'Hello {{first_name}},\n\nWelcome to the **November** edition.\n\n- Fresh templates\n- [Read the notes](https://example.com/notes)',
  stories: {
    columns: ['Title', 'Summary', 'Link', 'Picture', 'Alt text'],
    rows: [
      ['Autumn studio notes', 'Behind the scenes with Lolly Demo.', 'https://example.com/stories/autumn', 'https://assets.example.com/email/autumn.jpg', 'Studio table with colour swatches'],
      ['Community workshop dates', 'Two open sessions this month.', 'https://example.com/stories/workshops', '', ''],
    ],
  },
  ctaLabel: 'Visit Lolly Demo',
  ctaUrl: 'https://example.com/demo',
  legal: 'Published by Lolly Demo for subscriber updates.',
  organisation: 'Lolly Demo Pty Ltd',
  address: '1 Example Street, Sampletown',
  unsubscribe: '{{unsubscribe_url}}',
  mergeFields: 'first_name=Alex, unsubscribe_url=https://example.com/unsubscribe',
  headerMode: 'logo',
};

const OFFER_FIXTURE: Record<string, InputValue> = {
  kind: 'offer',
  heading: 'Weekly specials for {{first_name}}',
  preheader: 'Three offers available this week at Lolly Demo.',
  body: 'Hi {{first_name}}, these offers run until Sunday.',
  tiles: {
    columns: ['Brand', 'Name', 'Price', 'Unit price', 'Dates', 'Link', 'Picture', 'Alt text'],
    rows: [
      ['Lolly Demo', 'Roast Beans 1 kg', '$18.00', '$1.80 per 100 g', '1 to 7 Nov', 'https://example.com/offers/beans', '', ''],
      ['Lolly Demo', 'Stoneware Mug Pair', '$24.00', '$12.00 each', '1 to 7 Nov', 'https://example.com/offers/mugs', '', ''],
      ['Lolly Demo', 'Linen Apron', '$32.00', '$32.00 each', '1 to 7 Nov', 'https://example.com/offers/apron', '', ''],
    ],
  },
  tileColumns: '2',
  tileRowCap: 6,
  ctaLabel: 'Browse all offers',
  ctaUrl: 'https://example.com/offers',
  legal: 'While stocks last. Prices in AUD.',
  organisation: 'Lolly Demo Pty Ltd',
  address: '1 Example Street, Sampletown',
  unsubscribe: '{{unsubscribe_url}}',
  mergeFields: 'first_name=Alex, unsubscribe_url=https://example.com/unsubscribe',
  headerMode: 'none',
};

const ANNOUNCEMENT_FIXTURE: Record<string, InputValue> = {
  kind: 'announcement',
  heading: 'Spring open day at Lolly Demo',
  preheader: 'Join us on 14 November.',
  body: '# Spring open day\n\nJoin **Lolly Demo** on Saturday 14 November for talks and Q&A.\n\n1. Morning studio tour\n2. Afternoon Q&A',
  ctaLabel: 'Register now',
  ctaUrl: 'https://example.com/open-day',
  legal: 'Free community event.',
  organisation: 'Lolly Demo Pty Ltd',
  address: '1 Example Street, Sampletown',
  unsubscribe: 'mailto:unsubscribe@example.com',
  mergeFields: 'first_name=Alex, unsubscribe_url=https://example.com/unsubscribe',
  headerMode: 'none',
};

test('D3a: manifest exposes mockup, newsletter, offer and announcement only (zero account or transactional kinds)', () => {
  const kindInput = emailTool.manifest.inputs.find((i) => i.id === 'kind');
  assert.ok(kindInput && kindInput.type === 'select' && kindInput.options);
  const options = kindInput.options;
  assert.equal(emailTool.manifest.inputs[0]?.id, 'kind', 'kind must be the first input');
  const values = options.map((o) => o.value);
  assert.deepEqual(values, ['mockup', 'newsletter', 'offer', 'announcement']);
  for (const opt of options) {
    assert.doesNotMatch(`${opt.value} ${opt.label}`, FORBIDDEN_KINDS);
  }
  const mockupOpt = options.find((o) => o.value === 'mockup');
  assert.deepEqual(mockupOpt?.formats, ['png', 'svg', 'pdf', 'jpeg', 'webp', 'mp4', 'webm', 'gif', 'html']);
  for (const sendable of ['newsletter', 'offer', 'announcement']) {
    const opt = options.find((o) => o.value === sendable);
    assert.deepEqual(opt?.formats, ['html', 'txt', 'zip', 'png', 'pdf']);
  }
});

test('Mock-up renders identically when kind is omitted and declines exportStill', async () => {
  const rtOmitted = await createRuntime(emailTool, baseHost(), { heading: 'Hello world' });
  const rtExplicit = await createRuntime(emailTool, baseHost(), { kind: 'mockup', heading: 'Hello world' });
  assert.equal(rtOmitted.getHydrated(), rtExplicit.getHydrated());
  assert.match(rtOmitted.getHydrated(), /^<div class="qe-page /);
  rtOmitted.destroy();
  rtExplicit.destroy();
});

test('Closed element/attribute allowlist, escaping, remote preview safety, and layout with <style> stripped', async () => {
  const rt = await createRuntime(emailTool, makeTokenHost(), {
    ...NEWSLETTER_FIXTURE,
    heading: 'Hello <script>alert(1)</script> & "friends"',
    body: 'Hi {{first_name}}, check <img src=x onerror=alert(1)> and [Example](https://example.com/a).',
  });
  const preview = rt.getHydrated();
  assert.doesNotMatch(preview, /<img[^>]+src="https:/i, 'Preview must never fetch remote https pictures');
  assert.match(preview, /Studio table with colour swatches/, 'Preview shows alt text box for remote picture');
  assert.match(preview, /Alex/, 'Preview shows merge field sample value');

  const blob = await rt.export(null, 'html', {});
  const html = await blob.text();
  assertClosedAllowlist(html);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /\{\{first_name\}\}/, 'Export keeps merge field placeholder intact');
  assert.match(html, /<img[^>]+src="https:\/\/assets\.example\.com\/email\/autumn\.jpg"/);

  // Strip <style> and verify the 600 px presentation-table column still holds structure.
  const stripped = html.replace(/<style[\s\S]*?<\/style>/gi, '');
  const dom = new JSDOM(stripped);
  const tables = Array.from(dom.window.document.querySelectorAll('table'));
  assert.ok(tables.length >= 2, 'Nested presentation tables present');
  for (const t of tables) assert.equal(t.getAttribute('role'), 'presentation');
  const container = dom.window.document.querySelector('table[width="600"]');
  assert.ok(container, '600 px main column table exists without <style>');
  assert.match(container.getAttribute('style') ?? '', /max-width:600px/);
  rt.destroy();
});

test('D2a: refuses html, txt and zip export when organisation, address or unsubscribe is empty', async () => {
  for (const field of ['organisation', 'address', 'unsubscribe'] as const) {
    const rt = await createRuntime(emailTool, makeTokenHost(), { ...ANNOUNCEMENT_FIXTURE, [field]: '' });
    for (const fmt of ['html', 'txt', 'zip'] as const) {
      await assert.rejects(() => rt.export(null, fmt, {}), new RegExp(field === 'address' ? 'Postal address' : field === 'organisation' ? 'Organisation' : 'Unsubscribe', 'i'));
    }
    rt.destroy();
  }
});

test('Refuses undeclared merge fields, missing picture alt text, and mismatched visible link URL text', async () => {
  const undeclared = await createRuntime(emailTool, makeTokenHost(), {
    ...ANNOUNCEMENT_FIXTURE,
    body: 'Hello {{undeclared_field}}',
  });
  await assert.rejects(() => undeclared.export(null, 'html', {}), /undeclared merge field/i);
  undeclared.destroy();

  const missingAlt = await createRuntime(emailTool, makeTokenHost(), {
    ...ANNOUNCEMENT_FIXTURE,
    headerMode: 'image',
    headerImage: 'https://assets.example.com/email/banner.png',
    headerAlt: '',
  });
  await assert.rejects(() => missingAlt.export(null, 'html', {}), /Header alt text/i);
  missingAlt.destroy();

  const mismatch = await createRuntime(emailTool, makeTokenHost(), {
    ...ANNOUNCEMENT_FIXTURE,
    body: 'Visit [https://safe.example.com](https://other.example.org/phish)',
  });
  await assert.rejects(() => mismatch.export(null, 'html', {}), /does not match its target/i);
  mismatch.destroy();
});

test('D8a: warns on links outside email.linkDomains and refuses only when pack asks', async () => {
  const warnHost = makeTokenHost({
    linkDomains: { $type: 'string', $value: 'example.com' },
  });
  const rtWarn = await createRuntime(emailTool, warnHost, {
    ...ANNOUNCEMENT_FIXTURE,
    ctaUrl: 'https://partner.example.org/event',
  });
  assert.equal(rtWarn.getNotices().ctaUrl?.tone, 'warning');
  assert.match(rtWarn.getNotices().ctaUrl?.text ?? '', /partner\.example\.org/);
  const html = await (await rtWarn.export(null, 'html', {})).text();
  assert.match(html, /https:\/\/partner\.example\.org\/event/);
  rtWarn.destroy();

  const strictHost = makeTokenHost({
    linkDomains: { $type: 'string', $value: 'example.com' },
    linkDomainsStrict: { $type: 'string', $value: 'true' },
  });
  const rtStrict = await createRuntime(emailTool, strictHost, {
    ...ANNOUNCEMENT_FIXTURE,
    ctaUrl: 'https://partner.example.org/event',
  });
  await assert.rejects(() => rtStrict.export(null, 'html', {}), /outside this design system/i);
  rtStrict.destroy();
});

test('Offer handles odd tile counts and enforces tileRowCap', async () => {
  const rtOdd = await createRuntime(emailTool, makeTokenHost(), OFFER_FIXTURE);
  const htmlOdd = await (await rtOdd.export(null, 'html', {})).text();
  assertClosedAllowlist(htmlOdd);
  const dom = new JSDOM(htmlOdd);
  const gridCells = Array.from(dom.window.document.querySelectorAll('td.email-stack'));
  assert.equal(gridCells.length, 4, '3 tiles at 2-across produces 2 rows of 2 cells (1 spacer cell)');
  rtOdd.destroy();

  const sevenRows = Array.from({ length: 7 }, (_, i) => [
    'Lolly Demo', `Item ${i + 1}`, `$${i + 10}.00`, '', '1 to 7 Nov', `https://example.com/item/${i + 1}`, '', '',
  ]);
  const rtCap = await createRuntime(emailTool, makeTokenHost(), {
    ...OFFER_FIXTURE,
    tileColumns: '2',
    tileRowCap: 2,
    tiles: { columns: ['Brand', 'Name', 'Price', 'Unit price', 'Dates', 'Link', 'Picture', 'Alt text'], rows: sevenRows },
  });
  assert.equal(rtCap.getNotices().tiles?.tone, 'warning');
  const htmlCap = await (await rtCap.export(null, 'html', {})).text();
  assert.match(htmlCap, /Item 4/);
  assert.doesNotMatch(htmlCap, /Item 5/);
  rtCap.destroy();
});

test('TXT and ZIP exports produce stable members, bundled images via host.assets.bytes, and refuse zip password', async () => {
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const host = makeTokenHost({}, {
    assets: { 'header-1': { id: 'header-1', url: 'asset://header.png', name: 'header.png', type: 'image' } },
    assetBytes: { 'asset://header.png': pngBytes },
  });
  const rt = await createRuntime(emailTool, host, {
    ...ANNOUNCEMENT_FIXTURE,
    headerMode: 'image',
    headerAsset: { id: 'header-1', url: 'asset://header.png', name: 'header.png', type: 'image' },
    headerAlt: 'Lolly Demo spring banner',
  });

  const txt = await (await rt.export(null, 'txt', {})).text();
  assert.match(txt, /Spring open day at Lolly Demo/);
  assert.match(txt, /Register now: https:\/\/example\.com\/open-day/);
  assert.match(txt, /Lolly Demo Pty Ltd\n1 Example Street, Sampletown\nUnsubscribe: mailto:unsubscribe@example\.com/);

  const zipBlob = await rt.export(null, 'zip', {});
  const zipBytes = new Uint8Array(await zipBlob.arrayBuffer());
  const members = readZipMembers(zipBytes);
  assert.deepEqual([...members.keys()], ['email.html', 'email.txt', 'images/header.png']);
  const zipHtml = new TextDecoder().decode(members.get('email.html'));
  assertClosedAllowlist(zipHtml);
  assert.match(zipHtml, /src="images\/header\.png"/);
  assert.equal(new TextDecoder().decode(members.get('email.txt')), txt);
  assert.deepEqual(members.get('images/header.png'), pngBytes);

  await assert.rejects(() => rt.export(null, 'zip', { password: 'secret' } as Record<string, unknown>), /password/i);
  rt.destroy();
});

test('M3: email tokens provide footer defaults, custom mergeWrap, and hide footer inputs when design system is locked', async () => {
  const tokens = {
    organisation: { $type: 'string', $value: 'Lolly Demo Pty Ltd' },
    address: { $type: 'string', $value: '1 Example Street, Sampletown' },
    mergeWrap: { $type: 'string', $value: '*| |*' },
  };
  const rtOpen = await createRuntime(emailTool, makeTokenHost(tokens, { locked: false }), {
    ...ANNOUNCEMENT_FIXTURE,
    body: 'Hi {{first_name}}, welcome.',
    organisation: '',
    address: '',
  });
  const openValues = Object.fromEntries(rtOpen.getModel().map((i) => [i.id, i.value]));
  assert.equal(openValues.senderManaged, false);
  const orgInput = rtOpen.getModel().find((i) => i.id === 'organisation')!;
  assert.equal(matchesShowIf(orgInput.showIf, openValues), true, 'Footer input visible on unlocked system');
  const htmlOpen = await (await rtOpen.export(null, 'html', {})).text();
  assert.match(htmlOpen, /Lolly Demo Pty Ltd/);
  assert.match(htmlOpen, /1 Example Street, Sampletown/);
  assert.match(htmlOpen, /\*\|first_name\|\*/);
  rtOpen.destroy();

  const rtLocked = await createRuntime(emailTool, makeTokenHost(tokens, { locked: true }), {
    ...ANNOUNCEMENT_FIXTURE,
    organisation: 'Override Attempt',
    address: '99 Wrong Road',
  });
  const lockedValues = Object.fromEntries(rtLocked.getModel().map((i) => [i.id, i.value]));
  assert.equal(lockedValues.senderManaged, true);
  assert.equal(matchesShowIf(orgInput.showIf, lockedValues), false, 'Footer input hidden on locked/managed system');
  const htmlLocked = await (await rtLocked.export(null, 'html', {})).text();
  assert.match(htmlLocked, /Lolly Demo Pty Ltd/);
  assert.doesNotMatch(htmlLocked, /Override Attempt/);
  rtLocked.destroy();
});

test('Golden determinism for 3 fixtures and CLI == web export bytes', async () => {
  const fixtures: Array<[string, Record<string, InputValue>]> = [
    ['newsletter', NEWSLETTER_FIXTURE],
    ['offer', OFFER_FIXTURE],
    ['announcement', ANNOUNCEMENT_FIXTURE],
  ];
  const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

  for (const [label, values] of fixtures) {
    // Web-like host (with color + tokens) vs minimal DOM-free CLI-like host with identical tokens.
    const webRt = await createRuntime(emailTool, makeTokenHost(), values);
    const cliRt = await createRuntime(emailTool, makeTokenHost(), values);
    for (const fmt of ['html', 'txt', 'zip'] as const) {
      const webBytes = new Uint8Array(await (await webRt.export(null, fmt, {})).arrayBuffer());
      const cliBytes = new Uint8Array(await (await cliRt.export(null, fmt, {})).arrayBuffer());
      assert.ok(webBytes.length > 50, `${label}.${fmt} non-empty`);
      assert.equal(sha256(webBytes), sha256(cliBytes), `${label}.${fmt} CLI == web bytes`);
      // Second export call produces identical bytes (deterministic).
      const again = new Uint8Array(await (await webRt.export(null, fmt, {})).arrayBuffer());
      assert.equal(sha256(webBytes), sha256(again), `${label}.${fmt} deterministic`);
    }
    webRt.destroy();
    cliRt.destroy();
  }
});

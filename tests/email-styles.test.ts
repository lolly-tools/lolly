// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import Ajv2020 from 'ajv/dist/2020.js';
import { JSDOM } from 'jsdom';
import { makeColorApi } from '../engine/src/color-tools.ts';
import type { InputValue } from '../engine/src/inputs.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { analyseIsolation } from '../scripts/tool-isolation.ts';
import { baseHost } from './helpers/host.ts';

const communityRoot = new URL('../community/', import.meta.url);
const emailTool: any = await loadTool('email', (p) => readFile(new URL(p, communityRoot), 'utf8'));
const toolSchema = JSON.parse(await readFile(new URL('../schemas/tool.schema.json', import.meta.url), 'utf8'));

const STYLES = ['classic', 'sanctuary', 'editorial', 'swiss', 'bold', 'minimal'] as const;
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
const SUSE_GREENS = /#(?:0c322c|30ba78|90ebcd|00784f|158f5f)\b/i;

function makeTokenHost(primary = '#1d4ed8', surface = '#ffffff', text = '#111827', onPrimary = '#ffffff') {
  const set = createTokenSet({
    color: {
      semantic: {
        primary: { $type: 'color', $value: primary },
        'on-primary': { $type: 'color', $value: onPrimary },
        surface: { $type: 'color', $value: surface },
        text: { $type: 'color', $value: text },
        muted: { $type: 'color', $value: '#4b5563' },
        edge: { $type: 'color', $value: '#d1d5db' },
      },
    },
  });
  return baseHost({
    color: makeColorApi(),
    assets: { get: async () => null, query: async () => [] },
    tokens: {
      get: async () => set,
      resolve: async (path: string) => set.resolve(path),
      systems: async () => [
        { id: 'demo', label: 'Demo', source: 'file', active: true, locked: false, headId: null },
      ],
    },
  });
}

function assertClosedAllowlist(html: string): void {
  const dom = new JSDOM(html);
  for (const el of dom.window.document.querySelectorAll('*')) {
    const tag = el.tagName.toLowerCase();
    assert.ok(SAFE_ELEMENTS.has(tag), `Disallowed element <${tag}>`);
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      assert.ok(!name.startsWith('on'), `Event attr ${name} forbidden`);
      assert.ok(SAFE_ATTRS.has(name), `Disallowed attr ${name} on <${tag}>`);
      if (name === 'href' || name === 'src') {
        assert.doesNotMatch(attr.value, /^\s*(javascript|data|vbscript):/i);
      }
    }
  }
  assert.doesNotMatch(html, /@font-face|@import|<script|<form|<iframe|<object|<embed|<link|<svg/i);
}

test('email manifest v1.4.0 validates against tool.schema.json with denseSections and curated examples', async () => {
  const rawManifest = JSON.parse(await readFile(new URL('email/tool.json', communityRoot), 'utf8'));
  assert.equal(rawManifest.version, '1.4.0');
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  const validate = ajv.compile(toolSchema);
  assert.equal(validate(rawManifest), true, JSON.stringify(validate.errors, null, 2));

  const styleInput = emailTool.manifest.inputs.find((i: any) => i.id === 'style');
  assert.ok(styleInput && styleInput.type === 'select');
  assert.equal(styleInput.default, 'classic');
  assert.deepEqual(
    styleInput.options?.map((o: any) => o.value),
    [...STYLES],
  );

  const sectionNames = new Set(emailTool.manifest.inputs.map((i: any) => i.section).filter(Boolean));
  const dense = emailTool.manifest.render.denseSections ?? [];
  assert.ok(dense.length >= 3, 'denseSections should cover secondary sections');
  for (const name of dense) {
    assert.ok(sectionNames.has(name), `denseSections entry "${name}" must match an input section`);
  }

  const examples = emailTool.manifest.examples ?? [];
  assert.ok(examples.length >= 4 && examples.length <= 5, '4 to 5 curated examples expected');
  const seenKinds = new Set(examples.map((e: any) => e.values.kind));
  assert.deepEqual([...seenKinds].sort(), ['announcement', 'mockup', 'newsletter', 'offer']);
  for (const ex of examples) {
    assert.notEqual(ex.values.style, 'classic', 'curated examples should showcase new styles');
    const rt = await createRuntime(emailTool, makeTokenHost(), ex.values as Record<string, InputValue>);
    try {
      assert.deepEqual(rt.hookErrors, [], `example "${ex.label}" hook errors`);
      const html = rt.getHydrated();
      assert.ok(html.length > 100, `example "${ex.label}" rendered output`);
      assert.match(html, new RegExp(`data-style="${String(ex.values.style)}"`));
    } finally {
      rt.destroy();
    }
  }
});

test('email classic default stays free of data-style and matches omitted style identically', async () => {
  const host = makeTokenHost();
  const omitted = await createRuntime(emailTool, host, { heading: 'Hello world' });
  const explicit = await createRuntime(emailTool, host, { heading: 'Hello world', style: 'classic' });
  try {
    assert.equal(omitted.getHydrated(), explicit.getHydrated());
    assert.doesNotMatch(omitted.getHydrated(), /data-style=/);
    assert.doesNotMatch(omitted.getHydrated(), /--qe-panel:/);
  } finally {
    omitted.destroy();
    explicit.destroy();
  }
});

test('email mock-up styles render distinct data-style attributes and preserve auto-contrast ink', async () => {
  const color = makeColorApi();
  for (const palette of [
    ['#0f172a', '#ffffff', '#111827', '#ffffff'],
    ['#facc15', '#ffffff', '#111827', '#ffffff'],
  ] as const) {
    const host = makeTokenHost(...palette);
    for (const style of STYLES.slice(1)) {
      const rt = await createRuntime(emailTool, host, { kind: 'mockup', style, heading: `Style ${style}` });
      try {
        assert.deepEqual(rt.hookErrors, []);
        const html = rt.getHydrated();
        assert.match(html, new RegExp(`data-style="${style}"`));
        const onAccent = rt.getHydratedString('{{surfaceOnAccent}}');
        const accent = rt.getHydratedString('{{surfaceAccent}}');
        const ink = rt.getHydratedString('{{surfaceInk}}');
        const paper = rt.getHydratedString('{{surfacePaper}}');
        assert.ok(color.contrast(onAccent, accent) >= 4.5, `${style}: onAccent contrast on accent`);
        assert.ok(color.contrast(ink, paper) >= 4.5, `${style}: ink contrast on paper`);
      } finally {
        rt.destroy();
      }
    }
  }
});

test('email sendable exports keep closed allowlist, 600 px layout, escaping and distinct style cues', async () => {
  const baseValues: Record<string, InputValue> = {
    kind: 'announcement',
    heading: 'Studio <script>alert(1)</script> update for {{first_name}}',
    preheader: 'Quarterly overview.',
    body: 'Hello {{first_name}}, see [details](https://example.com/details).',
    ctaLabel: 'Read notes',
    ctaUrl: 'https://example.com/notes',
    organisation: 'Northside Studio',
    address: '14 Harbour Lane, Bristol',
    unsubscribe: '{{unsubscribe_url}}',
    mergeFields: 'first_name=Sam, unsubscribe_url=https://example.com/unsubscribe',
    headerMode: 'none',
  };
  const rendered = new Map<string, string>();
  const host = makeTokenHost('#1d4ed8', '#ffffff', '#111827', '#ffffff');
  for (const style of STYLES) {
    const rt = await createRuntime(emailTool, host, { ...baseValues, style });
    try {
      assert.deepEqual(rt.hookErrors, []);
      const html = await (await rt.export(null, 'html', {})).text();
      assertClosedAllowlist(html);
      assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
      assert.match(html, /\{\{first_name\}\}/);
      const stripped = html.replace(/<style[\s\S]*?<\/style>/gi, '');
      const dom = new JSDOM(stripped);
      assert.ok(dom.window.document.querySelector('table[width="600"]'), `${style}: 600px table remains`);
      rendered.set(style, html);
    } finally {
      rt.destroy();
    }
  }
  const unique = new Set(rendered.values());
  assert.equal(unique.size, STYLES.length, 'each style should produce distinct sendable HTML');
  assert.match(rendered.get('bold')!, /<td bgcolor="#[^"]+" style="padding:32px 28px 26px 28px;background-color:#[^"]+;"><h1 style="[^"]*font-size:30px/);
  assert.match(rendered.get('editorial')!, /Georgia/);
  assert.match(rendered.get('sanctuary')!, /border-radius:999px/);
  assert.match(rendered.get('swiss')!, /font-weight:800;letter-spacing:-0\.025em/);
  assert.match(rendered.get('minimal')!, /font-weight:500;letter-spacing:-0\.01em/);
});

test('email stays isolate-clean and introduces no hardcoded SUSE greens or forbidden vernacular', async () => {
  const hooks = await readFile(new URL('email/hooks.js', communityRoot), 'utf8');
  const css = await readFile(new URL('email/styles.css', communityRoot), 'utf8');
  const manifest = await readFile(new URL('email/tool.json', communityRoot), 'utf8');
  assert.ok(analyseIsolation(hooks).clean, 'hooks.js must stay isolate:true clean');
  assert.doesNotMatch(css, SUSE_GREENS);
  assert.doesNotMatch(hooks, SUSE_GREENS);
  for (const text of [hooks, css, manifest]) {
    assert.doesNotMatch(text, /[—§\u200b\ufeff]/, 'no em dashes, section signs or hidden unicode');
  }
  for (const input of emailTool.manifest.inputs) {
    if (input.help) {
      assert.doesNotMatch(input.help.trim(), /\bit\.$/i, `input "${input.id}" help must not end in "it."`);
    }
  }
});

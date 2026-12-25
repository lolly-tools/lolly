// SPDX-License-Identifier: MPL-2.0
/**
 * Certificate style & seal expansions (community/certificate 1.3.0).
 *
 * Covers the four new designer styles (sanctuary, engraved, editorial, brutal),
 * the sealStyle selector (crest, laurel, minimal, stamp), denseSections,
 * curated examples, auto-contrast on filled bands, RTL support, and isolation.
 *
 * Run with: node --test tests/certificate-styles.test.ts
 */

import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseBatchCsv } from '../engine/src/batch.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { analyseIsolation } from '../scripts/tool-isolation.ts';
import { baseHost } from './helpers/host.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const COMMUNITY = join(ROOT, 'community');
const PKG = join(COMMUNITY, 'certificate');
const fetchFile = (path: string) => readFile(join(COMMUNITY, path), 'utf8');
const SKIP = !existsSync(join(PKG, 'tool.json')) && 'community pack not mounted';

const tool: any = SKIP ? null : await loadTool('certificate', fetchFile);

const ALL_STYLES = ['classic', 'modern', 'minimal', 'celebration', 'sanctuary', 'engraved', 'editorial', 'brutal'] as const;
const NEW_STYLES = ['sanctuary', 'engraved', 'editorial', 'brutal'] as const;
const SEAL_STYLES = ['crest', 'laurel', 'minimal', 'stamp'] as const;
const SUSE_GREENS = ['#30ba78', '#0c322c', '#90ebcd', '#00b27a', '#02d35f'];

const LEADS: Record<string, Record<string, string>> = {
  deep: { primary: '#1e3a5f', 'on-primary': '#ffffff', secondary: '#b45309' },
  berry: { primary: '#a21caf', 'on-primary': '#ffffff', secondary: '#0f766e' },
  pale: { primary: '#fdec9e', 'on-primary': '#09141a', secondary: '#1d4ed8' },
};

function colourwayHost(colourway = 'deep', extra: Record<string, unknown> = {}) {
  const lead = LEADS[colourway]!;
  return baseHost({
    tokens: {
      resolve: async (ref: string) => {
        const path = ref.replace(/[{}]/g, '');
        const semantic: Record<string, string> = {
          'color.semantic.primary': lead.primary!,
          'color.semantic.on-primary': lead['on-primary']!,
          'color.semantic.secondary': lead.secondary!,
          'color.semantic.surface': '#faf8f4',
          'color.semantic.text': '#14181f',
          'color.semantic.muted': '#475569',
          'color.semantic.edge': '#cbd5e1',
        };
        return semantic[path] ?? '';
      },
      colors: async () => [],
      get: async () => ({}),
    },
    ...extra,
  });
}

async function mount(values: Record<string, any> = {}, host: any = baseHost()) {
  const rt = await createRuntime(tool, host, values);
  return { rt, html: rt.getHydrated() as string };
}

function cssVar(html: string, name: string): string {
  return (new RegExp(`--${name}:([^;"]+)`).exec(html)?.[1] ?? '').trim().toLowerCase();
}

function hookHelpers(): any {
  return new Function(
    'host',
    `${tool.hooksSource}\nreturn { paletteFor, contrast, boxes, fitName, SHAPES };`,
  )(baseHost());
}

test('manifest bumps to 1.3.0 with eight styles, sealStyle and denseSections', { skip: SKIP }, () => {
  assert.equal(tool.manifest.version, '1.3.0');
  assert.deepEqual(tool.manifest.render.denseSections, ['Signature', 'Issuer', 'Colour', 'Wording']);

  const styleInput = tool.manifest.inputs.find((i: any) => i.id === 'style');
  assert.equal(styleInput.default, 'classic');
  assert.deepEqual(styleInput.options.map((o: any) => o.value), [...ALL_STYLES]);

  const sealStyleInput = tool.manifest.inputs.find((i: any) => i.id === 'sealStyle');
  assert.ok(sealStyleInput, 'sealStyle input declared');
  assert.equal(sealStyleInput.default, 'crest');
  assert.equal(sealStyleInput.section, 'Issuer');
  assert.deepEqual(sealStyleInput.showIf, { seal: true });
  assert.deepEqual(sealStyleInput.options.map((o: any) => o.value), [...SEAL_STYLES]);
});

test('all four new styles render their distinct structural parts across page sizes', { skip: SKIP }, async () => {
  for (const style of NEW_STYLES) {
    for (const pageSize of ['a4-landscape', 'social-square', 'social-portrait', 'story', 'banner']) {
      const { rt, html } = await mount({ style, pageSize, firstname: 'Clara', lastname: 'Bergstrom' });
      assert.deepEqual(rt.hookErrors, [], `${style}/${pageSize}: hook errors`);
      assert.equal(rt.getHydratedString('{{error}}'), '', `${style}/${pageSize}: no error note`);
      assert.match(html, new RegExp(`ct-style-${style}`), `${style}/${pageSize}: root style class`);
      assert.equal((html.match(/--ct-[a-z-]+:(;|")/g) ?? []).length, 0, `${style}/${pageSize}: no empty vars`);

      if (style === 'sanctuary') {
        assert.match(html, /class="ct-frame"/);
        assert.match(html, /class="ct-botanical"/);
      } else if (style === 'engraved') {
        assert.match(html, /class="ct-frame"/);
        assert.match(html, /class="ct-guilloche-corners"/);
        assert.equal((html.match(/class="ct-rosette /g) ?? []).length, 4);
      } else if (style === 'editorial') {
        assert.match(html, /class="ct-accent-bar"/);
      } else if (style === 'brutal') {
        assert.match(html, /class="ct-frame"/);
        assert.match(html, /class="ct-panel"/);
      }
    }
  }
});

test('sealStyle defaults to crest, handles unknown values, and renders all four seal styles', { skip: SKIP }, async () => {
  const unknown = await mount({ style: 'classic', sealStyle: 'not-a-seal' });
  assert.equal(unknown.rt.getHydratedString('{{sealStyle}}'), 'crest');

  const classicDefault = await mount({ style: 'classic' });
  assert.equal(classicDefault.rt.getHydratedString('{{sealScallop}}'), 'true');
  assert.equal(classicDefault.rt.getHydratedString('{{sealRibbons}}'), 'true');

  const minimalDefault = await mount({ style: 'minimal' });
  assert.equal(minimalDefault.rt.getHydratedString('{{sealRing}}'), 'true');
  assert.equal(minimalDefault.rt.getHydratedString('{{sealScallop}}'), 'false');

  for (const sealStyle of SEAL_STYLES) {
    const { rt, html } = await mount({ style: 'sanctuary', sealStyle, seal: true });
    assert.deepEqual(rt.hookErrors, []);
    assert.match(html, new RegExp(`data-ct-seal-style="${sealStyle}"`));
    if (sealStyle === 'stamp') {
      assert.match(html, /ct-seal--stamp/);
    }
    if (sealStyle === 'laurel') {
      assert.equal(rt.getHydratedString('{{sealLaurel}}'), 'true');
    }

    const hidden = await mount({ style: 'sanctuary', sealStyle, seal: false });
    assert.ok(!hidden.html.includes('data-ct-seal-style='), `${sealStyle}: hidden when seal is false`);
  }
});

test('all eight styles keep readable contrast across deep, berry and pale colourways', { skip: SKIP }, async () => {
  const H = hookHelpers();
  for (const style of ALL_STYLES) {
    for (const [name, lead] of Object.entries(LEADS)) {
      const t = {
        lead: lead.primary,
        onLead: lead['on-primary'],
        partner: lead.secondary,
        surface: '#faf8f4',
        text: '#14181f',
        muted: '#475569',
        edge: '#cbd5e1',
        family: [],
      };
      const p = H.paletteFor(style, t, {}, 'land');
      assert.ok(H.contrast(p.ink, p.paper) >= 4.5, `${style}/${name}: ink on paper`);
      assert.ok(H.contrast(p.panelInk, p.panel) >= 4.5 || style !== 'brutal', `${style}/${name}: brutal band ink`);
      assert.ok(H.contrast(p.panelInk, p.panel) >= 3, `${style}/${name}: panel ink`);
      assert.ok(H.contrast(p.sealInk, p.seal) >= 2.5, `${style}/${name}: seal glyph`);
    }
  }

  // Brutal uses the accent band as the panel and auto-contrast ink on pale leads.
  const pale = await mount({ style: 'brutal' }, colourwayHost('pale'));
  const panel = cssVar(pale.html, 'ct-panel');
  const panelInk = cssVar(pale.html, 'ct-panel-ink');
  assert.equal(panel, LEADS.pale!.primary);
  assert.ok(H.contrast(panelInk, panel) >= 4.5, 'brutal pale band gets dark readable ink');
  assert.equal(pale.rt.getHydratedText('{{autoColors.accent.value}}'), panel);
});

test('brutal selects reversed mono logo on a dark band', { skip: SKIP }, async () => {
  const asked: string[] = [];
  const host = colourwayHost('deep', {
    assets: { get: async (id: string) => ({ id, url: `asset:${id}` }) },
    tokens: {
      resolve: async (ref: string) => {
        if (ref.startsWith('{asset.logo.')) {
          asked.push(ref.slice(12, -1));
          return `logo/${ref.slice(12, -1)}`;
        }
        const map: Record<string, string> = {
          '{color.semantic.primary}': LEADS.deep!.primary!,
          '{color.semantic.on-primary}': LEADS.deep!['on-primary']!,
          '{color.semantic.secondary}': LEADS.deep!.secondary!,
          '{color.semantic.surface}': '#faf8f4',
          '{color.semantic.text}': '#14181f',
        };
        return map[ref] ?? '';
      },
      colors: async () => [],
      get: async () => ({}),
    },
  });
  await mount({ style: 'brutal' }, host);
  assert.equal(asked[0], 'horizontal-mono-reverse');
});

test('curated examples cover all eight styles with zero hardcoded assets or SUSE greens', { skip: SKIP }, async () => {
  const examples = tool.manifest.examples;
  assert.ok(examples.length >= 8, 'all eight styles have curated examples');
  const styles = new Set(examples.map((e: any) => e.values.style));
  for (const s of ALL_STYLES) assert.ok(styles.has(s), `missing example for style "${s}"`);

  const jsonText = JSON.stringify(examples).toLowerCase();
  for (const hex of SUSE_GREENS) {
    assert.ok(!jsonText.includes(hex), `example contains hardcoded SUSE green ${hex}`);
  }
  assert.ok(!jsonText.includes('asset:'), 'examples must not hardcode asset refs');

  for (const ex of examples) {
    const { rt } = await mount(ex.values);
    assert.deepEqual(rt.hookErrors, [], `example "${ex.label}": hook errors`);
    assert.equal(rt.getHydratedString('{{error}}'), '', `example "${ex.label}": no error`);
  }
});

test('new styles support RTL direction, roster CSV batch and worker isolation', { skip: SKIP }, async () => {
  for (const style of NEW_STYLES) {
    const { rt, html } = await mount({ style, language: 'ar', firstname: 'ليلى', lastname: 'حسن' });
    assert.equal(rt.getHydratedString('{{dir}}'), 'rtl', `${style}: RTL dir`);
    assert.match(html, /dir="rtl"/);
  }

  const csv = [
    'toolId,firstname,lastname,awardtopic,style,sealStyle',
    'certificate,Clara,Bergstrom,Archival Studies,sanctuary,laurel',
    'certificate,David,Okafor,Print Craft,engraved,crest',
  ].join('\n');
  const rows = parseBatchCsv(csv);
  assert.equal(rows.length, 2);
  for (const row of rows) {
    const { rt } = await mount(row.params);
    assert.deepEqual(rt.hookErrors, []);
    assert.equal(rt.getHydratedString('{{style}}'), row.params.style);
    assert.equal(rt.getHydratedString('{{sealStyle}}'), row.params.sealStyle);
  }

  assert.equal(tool.manifest.isolate, true);
  assert.equal(analyseIsolation(tool.hooksSource!).clean, true);

  const rules = JSON.parse(await readFile(join(PKG, 'rules.json'), 'utf8'));
  assert.deepEqual(Object.keys(rules.kinds).sort(), ['achievement', 'appreciation', 'award', 'completion', 'participation']);

  const css = (await readFile(join(PKG, 'styles.css'), 'utf8')).toLowerCase();
  for (const hex of SUSE_GREENS) {
    assert.ok(!css.includes(hex), `styles.css contains hardcoded SUSE green ${hex}`);
  }
});

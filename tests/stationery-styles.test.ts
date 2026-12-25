// SPDX-License-Identifier: MPL-2.0
/**
 * Stationery (community/stationery) - visual style presets, edge styles, and contrast safety.
 *
 * Run with: node --test tests/stationery-styles.test.ts
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { analyseIsolation } from '../scripts/tool-isolation.ts';
import { baseHost } from './helpers/host.ts';

const COMMUNITY = join(dirname(fileURLToPath(import.meta.url)), '..', 'community');
const TOOL_DIR = join(COMMUNITY, 'stationery');
const fetchFile = (path: string) => readFile(join(COMMUNITY, path), 'utf8');
const SKIP = !existsSync(join(TOOL_DIR, 'tool.json')) && 'community/stationery not mounted';

const tool: any = SKIP ? null : await loadTool('stationery', fetchFile);

const STYLES = ['classic', 'sanctuary', 'swiss', 'editorial', 'bold', 'minimal'] as const;
const EDGE_STYLES = ['brand', 'sharp', 'hairline', 'accent', 'none'] as const;
const PIECES = [
  'business-card-front',
  'business-card-back',
  'letterhead',
  'comp-slip',
  'name-badge',
  'email-signature',
] as const;

function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const ch = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p) as [number, number];
  return (x + 0.05) / (y + 0.05);
}

async function mount(values: Record<string, any> = {}, tokens?: Record<string, string>) {
  const host = baseHost({
    ...(tokens ? { tokens: { resolve: async (ref: string) => tokens[ref] } } : {}),
  });
  const rt = await createRuntime(tool, host, values);
  return { rt, html: rt.getHydrated() as string };
}

test('manifest declares version 1.3.0, denseSections, sectionIcons, and stays isolate-clean', { skip: SKIP }, () => {
  assert.equal(tool.manifest.version, '1.3.0');
  assert.deepEqual(tool.manifest.render.denseSections, ['Treatment', 'Look', 'Organisation']);
  assert.equal(tool.manifest.render.sectionIcons.Treatment, 'paintbrush');
  assert.equal(tool.manifest.render.sectionIcons.Organisation, 'building');
  assert.equal(tool.manifest.render.sectionIcons.Look, 'palette');
  assert.ok(tool.manifest.isolate);
  assert.ok(analyseIsolation(tool.hooksSource!).clean, 'stationery hooks must stay isolate-clean');
});

test('defaults remain classic and brand edge style', { skip: SKIP }, async () => {
  const { rt, html } = await mount();
  try {
    assert.deepEqual(rt.hookErrors, []);
    assert.equal(rt.getHydratedString('{{error}}'), '');
    assert.equal(rt.getHydratedString('{{style}}'), 'classic');
    assert.equal(rt.getHydratedString('{{edgeStyle}}'), 'brand');
    assert.ok(!html.includes('data-style='), 'default classic keeps hydrated bytes identical');
    assert.ok(!html.includes('data-edge-style='), 'default brand keeps hydrated bytes identical');
    assert.match(html, /data-trim-w="85"/);
    assert.match(html, /data-trim-h="55"/);
  } finally {
    rt.destroy();
  }
});

test('every visual style hydrates across every piece without unresolved tokens', { skip: SKIP }, async () => {
  const tokens = {
    '{color.semantic.primary}': '#1e3a8a',
    '{color.semantic.on-primary}': '#ffffff',
    '{color.semantic.surface}': '#fafaf9',
    '{color.semantic.text}': '#1c1917',
  };
  for (const style of STYLES) {
    for (const piece of PIECES) {
      const { rt, html } = await mount({ piece, style }, tokens);
      try {
        assert.deepEqual(rt.hookErrors, [], `${style}/${piece}`);
        assert.equal(rt.getHydratedString('{{error}}'), '', `${style}/${piece}`);
        assert.equal(rt.getHydratedString('{{style}}'), style, `${style}/${piece}`);
        if (style === 'classic') {
          assert.ok(!html.includes('data-style='), `${style}/${piece}`);
        } else {
          assert.match(html, new RegExp(`data-style="${style}"`), `${style}/${piece}`);
        }
        assert.ok(!html.includes('{color.semantic.'), `${style}/${piece}: unresolved token leaked`);
      } finally {
        rt.destroy();
      }
    }
  }
});

test('every edge style stamps cleanly and unknown values fall back safely', { skip: SKIP }, async () => {
  for (const edgeStyle of EDGE_STYLES) {
    const { rt, html } = await mount({ edgeStyle });
    try {
      assert.equal(rt.getHydratedString('{{edgeStyle}}'), edgeStyle);
      if (edgeStyle === 'brand') {
        assert.ok(!html.includes('data-edge-style='));
      } else {
        assert.match(html, new RegExp(`data-edge-style="${edgeStyle}"`));
      }
    } finally {
      rt.destroy();
    }
  }
  const unknown = await mount({ style: 'baroque', edgeStyle: 'scalloped' });
  try {
    assert.equal(unknown.rt.getHydratedString('{{style}}'), 'classic');
    assert.equal(unknown.rt.getHydratedString('{{edgeStyle}}'), 'brand');
    assert.ok(!unknown.html.includes('data-style='));
    assert.ok(!unknown.html.includes('data-edge-style='));
  } finally {
    unknown.rt.destroy();
  }
});

test('bold brand band stays contrast-safe across light, dark, and mid-tone accents', { skip: SKIP }, async () => {
  for (const accent of ['#0f172a', '#e2e8f0', '#facc15', '#7c2d12', '#64748b']) {
    const { rt } = await mount(
      { piece: 'business-card-front', style: 'bold', accent, ground: 'surface' },
      {
        '{color.semantic.primary}': accent,
        '{color.semantic.on-primary}': '#94a3b8',
        '{color.semantic.surface}': '#ffffff',
        '{color.semantic.text}': '#111827',
      },
    );
    try {
      const bg = rt.getHydratedString('{{boldBandBg}}');
      const ink = rt.getHydratedString('{{boldBandInk}}');
      const ratio = contrast(ink, bg);
      assert.ok(ratio >= 4.5, `bold band contrast on ${accent} was ${ratio.toFixed(2)} (${ink} on ${bg})`);
    } finally {
      rt.destroy();
    }
  }
});

test('bold brand band picks matching logo polarity for dark and light accents', { skip: SKIP }, async () => {
  const seenDark: string[] = [];
  const darkHost = baseHost({
    tokens: {
      resolve: async (ref: string) => {
        seenDark.push(ref);
        if (ref === '{color.semantic.primary}') return '#111827';
        if (ref === '{color.semantic.surface}') return '#ffffff';
        if (ref === '{color.semantic.text}') return '#111827';
        if (ref.startsWith('{asset.logo.')) return 'brand/logo/' + (ref.includes('reverse') ? 'rev' : 'std');
        return undefined;
      },
    },
    assets: { get: async (id: string) => ({ id, url: 'asset:' + id }), query: async () => [] },
  });
  const darkRt = await createRuntime(tool, darkHost, { piece: 'business-card-front', style: 'bold', ground: 'surface', accent: '#111827' });
  try {
    assert.equal(darkRt.getHydratedString('{{logoUrl}}'), 'asset:brand/logo/rev');
    assert.ok(seenDark.includes('{asset.logo.horizontal-mono-reverse}'));
  } finally {
    darkRt.destroy();
  }

  const seenLight: string[] = [];
  const lightHost = baseHost({
    tokens: {
      resolve: async (ref: string) => {
        seenLight.push(ref);
        if (ref === '{color.semantic.primary}') return '#f8fafc';
        if (ref === '{color.semantic.surface}') return '#ffffff';
        if (ref === '{color.semantic.text}') return '#111827';
        if (ref.startsWith('{asset.logo.')) return 'brand/logo/' + (ref.includes('reverse') ? 'rev' : 'std');
        return undefined;
      },
    },
    assets: { get: async (id: string) => ({ id, url: 'asset:' + id }), query: async () => [] },
  });
  const lightRt = await createRuntime(tool, lightHost, { piece: 'business-card-front', style: 'bold', ground: 'surface', accent: '#f8fafc' });
  try {
    assert.equal(lightRt.getHydratedString('{{logoUrl}}'), 'asset:brand/logo/std');
    assert.ok(seenLight.includes('{asset.logo.horizontal-mono}'));
  } finally {
    lightRt.destroy();
  }
});

test('styles.css and template.html avoid hardcoded SUSE greens', { skip: SKIP }, async () => {
  const css = await readFile(join(TOOL_DIR, 'styles.css'), 'utf8');
  const html = await readFile(join(TOOL_DIR, 'template.html'), 'utf8');
  for (const hex of ['#30ba78', '#0c322c', '#2453ff', '#90ebcd']) {
    assert.ok(!css.toLowerCase().includes(hex), `styles.css contains hardcoded brand colour ${hex}`);
    assert.ok(!html.toLowerCase().includes(hex), `template.html contains hardcoded brand colour ${hex}`);
  }
});

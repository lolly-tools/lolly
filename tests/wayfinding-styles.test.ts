// SPDX-License-Identifier: MPL-2.0
/**
 * Track A contract tests for Signage (wayfinding-signage) v1.8.0:
 * - Manifest schema validity, progressive disclosure sections, icons, picker glyphs
 * - All 8 sign styles across lolly-start and lolly-demo (light & dark)
 * - All 4 direction layouts (list, grid, directory, hero) across shape classes
 * - All 4 corner styles (brand, sharp, soft, pill) + compliance guards
 * - All 5 motion styles + legacy signMotion backward compatibility
 * - Curated examples render cleanly with zero refusals or leaked tokens
 * - Worker isolation parity and WCAG contrast checks
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import Ajv2020 from 'ajv/dist/2020.js';
import { makeColorApi } from '../engine/src/color-tools.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { canvasSizeOf } from '../engine/src/units.ts';
import { createNodeHookExecutor } from '../packages/node-shell/src/hook-worker.ts';
import { baseHost } from './helpers/host.ts';

interface SignMetrics {
  kind: string;
  look: string;
  layout: string;
  cornerStyle: string;
  motionMode: string;
  shapeClass: string;
  medium: 'print' | 'screen';
  refused: boolean;
  refusalReason: string;
  textSizesPx: Record<string, number>;
}

const TOOL_DIR = new URL('../community/wayfinding-signage/', import.meta.url);
const fetchTool = (path: string) => readFile(new URL(`../community/${path}`, import.meta.url), 'utf8');
const schema = JSON.parse(await readFile(new URL('../schemas/tool.schema.json', import.meta.url), 'utf8'));
const startDoc = JSON.parse(await readFile(new URL('../brands/lolly-start/catalog/assets/lolly/tokens/brand.json', import.meta.url), 'utf8'));
const demoDoc = JSON.parse(await readFile(new URL('../brands/lolly-demo/catalog/assets/lolly/tokens/demo.json', import.meta.url), 'utf8'));
const iconsSrc = await readFile(new URL('../shells/web/src/lib/icons.ts', import.meta.url), 'utf8');
const manifest = JSON.parse(await readFile(new URL('tool.json', TOOL_DIR), 'utf8'));
const stylesCss = await readFile(new URL('styles.css', TOOL_DIR), 'utf8');
const tool = await loadTool('wayfinding-signage', fetchTool);

const LOOKS = ['classic', 'signal', 'orbit', 'sanctuary', 'atelier', 'transit', 'kiosk', 'waymark'] as const;
const LAYOUTS = ['list', 'grid', 'directory', 'hero'] as const;
const CORNERS = ['brand', 'sharp', 'soft', 'pill'] as const;
const MOTIONS = ['steady', 'glide', 'pulse', 'beacon', 'cascade'] as const;
const BRANDS = [
  { name: 'lolly-start', doc: startDoc },
  { name: 'lolly-demo', doc: demoDoc },
] as const;

function hostFor(doc: Record<string, unknown>) {
  return baseHost({
    color: makeColorApi(),
    assets: { get: async () => null, query: async () => [] },
    tokens: {
      get: async (opts = {}) => createTokenSet(doc, opts),
      resolve: async (path: string, opts = {}) => createTokenSet(doc, opts).resolve(path),
      snapshot: async () => ({ document: doc, system: null, version: null, selection: { choices: {} } }),
      rules: async () => [],
    },
  });
}

function readMetrics(rt: Awaited<ReturnType<typeof createRuntime>>): SignMetrics {
  return JSON.parse(rt.getHydratedText('{{signMetricsJson}}')) as SignMetrics;
}

function assertCleanHtml(html: string, label: string) {
  assert.ok(html.length > 200, `${label}: non-empty HTML`);
  assert.ok(!html.includes('[object Object]'), `${label}: no [object Object]`);
  assert.ok(!html.includes('>undefined<'), `${label}: no bare undefined text`);
  assert.ok(!html.includes('{color.semantic.'), `${label}: no unresolved token`);
  assert.ok(!html.includes('<script'), `${label}: no script tags`);
}

test('manifest validates against tool.schema.json with v1.8.0 progressive inputs and valid icons', () => {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const validate = ajv.compile(schema);
  const ok = validate(manifest);
  assert.equal(ok, true, JSON.stringify(validate.errors, null, 2));
  assert.equal(manifest.version, '1.8.0');
  assert.equal(manifest.inputs[0].id, 'kind');
  assert.equal(manifest.inputs[0].display, 'picker');

  const sectionIcons = manifest.render.sectionIcons as Record<string, string>;
  assert.deepEqual(Object.keys(sectionIcons).sort(), ['Brand', 'Content', 'Treatment']);
  for (const [section, icon] of Object.entries(sectionIcons)) {
    const iconPattern = new RegExp(`^\\s*['"]?${icon}['"]?\\s*:`, 'm');
    assert.match(iconsSrc, iconPattern, `sectionIcon "${icon}" for "${section}" exists in icons.ts`);
  }

  const declaredSections = new Set(manifest.inputs.map((i: { section?: string }) => i.section).filter(Boolean));
  for (const dense of manifest.render.denseSections as string[]) {
    assert.ok(declaredSections.has(dense), `denseSection "${dense}" exists`);
  }

  const unsectioned = manifest.inputs.filter((i: { section?: string }) => !i.section).map((i: { id: string }) => i.id);
  assert.deepEqual(unsectioned, ['kind', 'size', 'distance', 'distanceMetres', 'heading', 'eventName']);

  const signLook = manifest.inputs.find((i: { id: string }) => i.id === 'signLook');
  assert.equal(signLook.default, 'classic');
  assert.equal(signLook.display, 'picker');
  assert.deepEqual(signLook.options.map((o: { value: string }) => o.value), [...LOOKS]);
  const groups = new Set(signLook.options.map((o: { group: string }) => o.group));
  assert.deepEqual([...groups], ['Everyday', 'Hospitality & Editorial', 'High Visibility & Digital']);
  const glyphRe = /^[MmLlHhVvCcSsQqTtAaZz0-9 ,.-]+$/;
  for (const opt of [...manifest.inputs[0].options, ...signLook.options]) {
    assert.match(opt.glyph, glyphRe, `${opt.value} glyph matches schema pattern`);
  }

  const layout = manifest.inputs.find((i: { id: string }) => i.id === 'layout');
  assert.equal(layout.default, 'list');
  assert.deepEqual(layout.options.map((o: { value: string }) => o.value), [...LAYOUTS]);

  const cornerStyle = manifest.inputs.find((i: { id: string }) => i.id === 'cornerStyle');
  assert.equal(cornerStyle.default, 'brand');
  assert.equal(cornerStyle.display, 'segmented');
  assert.deepEqual(cornerStyle.options.map((o: { value: string }) => o.value), [...CORNERS]);

  const motionStyle = manifest.inputs.find((i: { id: string }) => i.id === 'motionStyle');
  assert.equal(motionStyle.default, 'steady');
  assert.deepEqual(motionStyle.options.map((o: { value: string }) => o.value), [...MOTIONS]);

  const signMotion = manifest.inputs.find((i: { id: string }) => i.id === 'signMotion');
  assert.equal(signMotion.default, false);
  assert.ok(Array.isArray(manifest.examples) && manifest.examples.length === 6);
});

test('classic default preserves unchanged look, layout, corners, and stillness', async () => {
  const rt = await createRuntime(tool, hostFor(startDoc), {});
  try {
    assert.deepEqual(rt.hookErrors, []);
    const m = readMetrics(rt);
    assert.equal(m.kind, 'direction');
    assert.equal(m.look, 'classic');
    assert.equal(m.layout, 'list');
    assert.equal(m.cornerStyle, 'brand');
    assert.equal(m.motionMode, '');
    const html = rt.getHydrated();
    assertCleanHtml(html, 'classic default');
    assert.ok(!html.includes('way-glide'), 'classic default has no motion glide element');
    assert.ok(!html.includes('data-motion='), 'classic default emits no data-motion attribute');
    assert.ok(!html.includes('way-index'), 'classic default hides row index spans');
    assert.equal(readMetrics(rt).cornerStyle, 'brand');
    assert.ok(!html.includes('data-corners='), 'classic brand default omits data-corners to preserve golden bytes');
    assert.match(html, /data-layout="list"/);
  } finally {
    rt.destroy();
  }
});

test('all 8 sign styles render cleanly across lolly-start and lolly-demo with WCAG contrast', async () => {
  const color = makeColorApi();
  for (const brand of BRANDS) {
    const host = hostFor(brand.doc);
    for (const look of LOOKS) {
      for (const mode of ['light', 'dark'] as const) {
        const rt = await createRuntime(tool, host, {
          kind: 'direction',
          size: 'a3',
          signLook: look,
          eventName: 'Civic Centre',
          heading: 'Level 2',
        }, { tokenSelection: { '': mode } });
        try {
          assert.deepEqual(rt.hookErrors, [], `${brand.name} ${look} ${mode}`);
          const m = readMetrics(rt);
          assert.equal(m.refused, false, `${brand.name} ${look} ${mode}: ${m.refusalReason}`);
          assert.equal(m.look, look);
          const html = rt.getHydrated();
          assertCleanHtml(html, `${brand.name} ${look} ${mode}`);
          if (look === 'classic') {
            assert.ok(!/class="way way-classic/.test(html));
          } else {
            assert.ok(html.includes(`way-${look}`), `${look} adds class way-${look}`);
            assert.ok(html.includes('<svg viewBox="0 0 100 100"'), `${look} uses crisp vector arrow`);
          }
          const ink = rt.getHydratedString('{{surfaceInk}}');
          const paper = rt.getHydratedString('{{surfacePaper}}');
          const card = rt.getHydratedString('{{surfaceCard}}');
          assert.ok(color.contrast(ink, paper) >= 4.5, `${brand.name} ${look} ${mode}: ink/paper >= 4.5`);
          if (card) assert.ok(color.contrast(ink, card) >= 4.0, `${brand.name} ${look} ${mode}: ink/card >= 4.0`);
        } finally {
          rt.destroy();
        }
      }
    }
  }
});

test('all 4 direction layouts render cleanly across tall, square, wide, and banner canvases', async () => {
  const host = hostFor(demoDoc);
  const shapes = [
    { size: 'a3', w: 297, h: 420, shape: 'tall' },
    { size: 'board', w: 600, h: 600, shape: 'square' },
    { size: 'a3land', w: 420, h: 297, shape: 'wide' },
    { size: 'hanging', w: 1800, h: 600, shape: 'banner' },
  ] as const;
  for (const layout of LAYOUTS) {
    for (const sh of shapes) {
      const rt = await createRuntime(tool, host, {
        kind: 'direction',
        signLook: 'kiosk',
        layout,
        size: sh.size,
      }, { canvasSize: canvasSizeOf(sh.w, sh.h, 'mm') });
      try {
        assert.deepEqual(rt.hookErrors, [], `${layout} ${sh.shape}`);
        const m = readMetrics(rt);
        assert.equal(m.layout, layout);
        assert.equal(m.shapeClass, sh.shape);
        assert.equal(m.refused, false, `${layout} ${sh.shape}: ${m.refusalReason}`);
        const html = rt.getHydrated();
        assertCleanHtml(html, `${layout} ${sh.shape}`);
        assert.match(html, new RegExp(`data-layout="${layout}"`));
        if (layout === 'directory') {
          assert.ok(html.includes('way-list--directory'));
          if (sh.shape !== 'banner') {
            assert.ok(html.includes('way-index'));
          } else {
            assert.ok(!html.includes('way-index'));
          }
        }
        if (layout === 'hero' && sh.shape !== 'banner') {
          assert.ok(html.includes('way-list--hero'));
          assert.ok(html.includes('way-row--hero'));
          assert.ok((m.textSizesPx.heroLabel ?? 0) >= (m.textSizesPx.label ?? 0));
        }
      } finally {
        rt.destroy();
      }
    }
  }
});

test('corner styles apply on normal kinds and stay guarded on safety-notice and funded-project', async () => {
  const host = hostFor(startDoc);
  for (const corner of CORNERS) {
    const dir = await createRuntime(tool, host, { kind: 'direction', signLook: 'transit', cornerStyle: corner });
    try {
      assert.deepEqual(dir.hookErrors, []);
      assert.equal(readMetrics(dir).cornerStyle, corner);
      if (corner === 'brand') {
        assert.ok(!dir.getHydrated().includes('data-corners='), 'brand omits data-corners');
      } else {
        assert.match(dir.getHydrated(), new RegExp(`data-corners="${corner}"`));
      }
    } finally {
      dir.destroy();
    }

    for (const complianceKind of ['safety-notice', 'funded-project'] as const) {
      const comp = await createRuntime(tool, host, {
        kind: complianceKind,
        signLook: 'transit',
        cornerStyle: corner,
        size: 'screen-16x9',
        motionStyle: 'pulse',
        signMotion: true,
      });
      try {
        assert.deepEqual(comp.hookErrors, []);
        const m = readMetrics(comp);
        assert.equal(m.look, 'classic', `${complianceKind} blocks decorative look`);
        assert.equal(m.cornerStyle, 'brand', `${complianceKind} blocks corner override`);
        assert.equal(m.motionMode, '', `${complianceKind} blocks motion`);
        const html = comp.getHydrated();
        assert.ok(!html.includes('way-transit'));
        assert.ok(!html.includes('way-glide'));
        assert.ok(!html.includes('data-motion='));
        assert.equal(readMetrics(comp).cornerStyle, 'brand');
        assert.ok(!html.includes('data-corners='));
      } finally {
        comp.destroy();
      }
    }
  }
});

test('motionStyle modes apply on screen sizes, stay still on print, and keep signMotion compatibility', async () => {
  const host = hostFor(demoDoc);
  for (const mode of MOTIONS) {
    const screenRt = await createRuntime(tool, host, {
      kind: 'direction',
      size: 'screen-16x9',
      signLook: 'kiosk',
      motionStyle: mode,
      signMotion: false,
    });
    const printRt = await createRuntime(tool, host, {
      kind: 'direction',
      size: 'a3',
      signLook: 'kiosk',
      motionStyle: mode,
      signMotion: true,
    });
    try {
      assert.deepEqual(screenRt.hookErrors, []);
      const sm = readMetrics(screenRt);
      const html = screenRt.getHydrated();
      if (mode === 'steady') {
        assert.equal(sm.motionMode, '');
        assert.ok(!html.includes('way-glide'));
      } else {
        assert.equal(sm.motionMode, mode);
        assert.ok(html.includes(`data-motion="${mode}"`));
        assert.ok(html.includes('way-glide'));
      }
      assert.equal(readMetrics(printRt).motionMode, '', `${mode}: print stays still`);
      assert.ok(!printRt.getHydrated().includes('way-glide'));
    } finally {
      screenRt.destroy();
      printRt.destroy();
    }
  }

  // Backward compatibility: legacy signMotion: true with default motionStyle: 'steady' becomes 'glide'.
  const legacyRt = await createRuntime(tool, host, {
    kind: 'direction',
    size: 'screen-portrait',
    signMotion: true,
  });
  try {
    assert.equal(readMetrics(legacyRt).motionMode, 'glide');
    assert.match(legacyRt.getHydrated(), /data-motion="glide"/);
  } finally {
    legacyRt.destroy();
  }

  assert.match(stylesCss, /@media screen and \(prefers-reduced-motion: no-preference\)/);
});

test('all 6 curated examples render cleanly without refusal on both brands', async () => {
  for (const brand of BRANDS) {
    const host = hostFor(brand.doc);
    for (const ex of manifest.examples) {
      const rt = await createRuntime(tool, host, ex.values);
      try {
        assert.deepEqual(rt.hookErrors, [], `${brand.name} example "${ex.label}"`);
        const m = readMetrics(rt);
        assert.equal(m.refused, false, `${brand.name} example "${ex.label}": ${m.refusalReason}`);
        assertCleanHtml(rt.getHydrated(), `${brand.name} example "${ex.label}"`);
      } finally {
        rt.destroy();
      }
    }
  }
});

test('isolated Worker output matches in-realm for new looks and layouts', async () => {
  const host = hostFor(demoDoc);
  for (const [signLook, layout] of [
    ['sanctuary', 'directory'],
    ['atelier', 'directory'],
    ['transit', 'hero'],
    ['kiosk', 'hero'],
    ['waymark', 'list'],
  ] as const) {
    const inRealm = await createRuntime(tool, host, { kind: 'direction', signLook, layout, cornerStyle: 'soft', size: 'a3land' });
    const worker = await createRuntime(tool, host, { kind: 'direction', signLook, layout, cornerStyle: 'soft', size: 'a3land' }, {
      hookExecutor: createNodeHookExecutor({ allowInRealmFallback: false }),
    });
    try {
      assert.deepEqual(inRealm.hookErrors, []);
      assert.deepEqual(worker.hookErrors, []);
      assert.equal(worker.getHydrated(), inRealm.getHydrated(), `${signLook}/${layout}`);
    } finally {
      inRealm.destroy();
      worker.destroy();
    }
  }
});

test('modified Signage files contain no em dashes, section signs, or hidden unicode', async () => {
  const forbidden = /\u2014|\u00a7|\u200b|\u200c|\u200d|\ufeff/;
  for (const file of ['tool.json', 'hooks.js', 'template.html', 'styles.css']) {
    const src = await readFile(new URL(file, TOOL_DIR), 'utf8');
    assert.ok(!forbidden.test(src), `${file} contains forbidden character`);
  }
});

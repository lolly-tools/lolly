// SPDX-License-Identifier: MPL-2.0
/**
 * The CLI's browser-free Design page export (plan 295, P3d): the Node host for the
 * engine's `designPageSvg`, when it draws a page and when it hands one to the browser
 * tier, and the CLI run that delivers the page.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import type { HostV1, ExportFormat } from '@lolly-tools/core/host-v1';
import { createMockHost } from '@lolly-tools/core';
import { embedC2pa } from '@lolly/engine';
import { createRuntime } from '../engine/src/runtime.ts';
import { packQuery } from '../engine/src/url-pack.ts';
import { designPageSvg } from '../engine/src/design-page-svg.ts';
import { tokenColorVar } from '../engine/src/color-face.ts';
import { tokenFamily } from '../engine/src/token-context.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { designOpsSvgNode } from '../packages/node-shell/src/design-ops-svg.ts';
import { repoRoot } from '../packages/node-shell/src/repo-root.ts';
import { createNodeTextAPI } from '../packages/node-shell/src/text.ts';
import { createNodeTextShaper } from '../packages/node-shell/src/text-measure.ts';
import { RenderIntegrityError } from '../packages/node-shell/src/render-integrity.ts';
import { createCliBridge } from '../shells/cli/src/bridge.ts';
import { encodePng } from './helpers/studio3d-glb.ts';

const ROOT = repoRoot();
const boxes = [
  { id: 'cover', kind: 'frame', x: 0, y: 0, w: 640, h: 400, bg: '#f4f1ea', order: 0 },
  { id: 'title', kind: 'text', x: 40, y: 40, w: 560, h: 120, text: 'Drawn **without** a browser', fontSize: 40, frame: 'cover' },
  { id: 'chip', kind: 'box', x: 40, y: 200, w: 200, h: 80, bg: '#1c7ed6', shape: 'rounded', radius: 16, stroke: '#0b7285', strokeW: 4, frame: 'cover' },
  { id: 'second', kind: 'frame', x: 700, y: 0, w: 300, h: 200, order: 1 },
];
const frameNode = (id: string | null) => ({ getAttribute: (name: string) => (name === 'data-frame-id' ? id : null) }) as unknown as Element;
const text = createNodeTextAPI({ repoRoot: ROOT });
const host = { text, assets: { get: async (id: string) => { throw new Error(`no asset ${id}`); } } } as unknown as HostV1;
const doc = (rows: unknown[]) => ({ sourceDocument: { toolId: 'design', values: { boxes: rows } } });

test('a frame draws from the operations in Node, byte for byte the engine pipeline', async () => {
  const page = await designOpsSvgNode(frameNode('cover'), doc(boxes), host, { repoRoot: ROOT });
  assert.ok(page && 'svg' in page, `the page is drawn (${page && 'reason' in page ? page.reason : 'no page'})`);
  const expected = await designPageSvg({ boxes }, 'cover', { shaper: createNodeTextShaper({ repoRoot: ROOT }), toPath: (o) => text.toPath(o), picture: async () => null },
    { dpi: 96, size: { width: '640px', height: '400px', px: { w: 640, h: 400 } } });
  assert.equal(page.svg, expected.svg);
  assert.ok(!page.svg.includes('<text'), 'the words are outlines');
});

test('Node hands a page to the browser tier, with the reason, whenever it cannot draw all of it', async () => {
  assert.equal(await designOpsSvgNode(frameNode('cover'), {}, host, { repoRoot: ROOT }), null, 'not a Design document: not this path at all');
  const reason = async (node: Element, opts: object, rows: unknown[] = boxes) => {
    const out = await designOpsSvgNode(node, { ...doc(rows), ...opts }, host, { repoRoot: ROOT });
    return out && 'reason' in out ? out.reason : '';
  };
  assert.match(await reason(frameNode(null), {}), /not a single frame/);
  assert.match(await reason(frameNode('cover'), { watermark: true }), /watermark/);
  assert.match(await reason(frameNode('gone'), {}), /no visible frame "gone"/);
  const withEmoji = boxes.map((row) => (row.id === 'title' ? { ...row, text: 'Hello 👋' } : row));
  assert.match(await reason(frameNode('cover'), {}, withEmoji), /text-emoji \(title\)/);
  const withBrandColor = boxes.map((row) => (row.id === 'chip' ? { ...row, bg: 'var(--brand-primary)' } : row));
  assert.match(await reason(frameNode('cover'), {}, withBrandColor), /color-unresolved \(chip\)/, 'a brand colour only the live page can read');
  const withPicture = [...boxes, { id: 'pic', kind: 'image', x: 300, y: 200, w: 100, h: 100, image: 'missing/asset', frame: 'cover' }];
  assert.match(await reason(frameNode('cover'), {}, withPicture), /image-unread \(pic\)/, 'a picture the host cannot read is never left out');
});

test('a brand variable draws what the web canvas paints: the token, on every design system, and the row\'s fallback only where no token answers', async () => {
  for (const path of ['brands/lolly-demo/catalog/assets/lolly/tokens/demo.json', 'brands/lolly-start/catalog/assets/lolly/tokens/brand.json']) {
    const tokens = JSON.parse(await readFile(join(ROOT, path), 'utf8'));
    const set = createTokenSet(tokens);
    const family = await tokenFamily(tokens, 'primary');
    const themed = { ...host, tokens: { colors: async () => set.colors(), family: async () => family, resolve: async (ref: string) => set.resolve(ref) } } as unknown as HostV1;
    const hex = (name: string): string => String(set.colors().find(s => s.path === name)!.value).toLowerCase();
    const fill = async (bg: string): Promise<string> => {
      const page = await designOpsSvgNode(frameNode('cover'), doc([{ id: 'cover', kind: 'frame', x: 0, y: 0, w: 100, h: 100, bg }]), themed, { repoRoot: ROOT });
      assert.ok(page && 'svg' in page, `${bg}: ${page && 'reason' in page ? page.reason : 'no page'}`);
      return /<rect [^>]*fill="(#[0-9a-f]{6})"/i.exec(page.svg)![1]!.toLowerCase();
    };
    assert.equal(await fill('var(--brand-primary, #abcdef)'), hex('color.semantic.primary'), `${path}: the slot, not its fallback`);
    assert.equal(await fill('var(--brand-primary)'), hex('color.semantic.primary'), `${path}: no fallback needed, and no browser`);
    assert.equal(await fill('var(--brand-surface, #abcdef)'), hex('color.semantic.surface'));
    const named = set.colors().find(s => !s.path.startsWith('color.semantic.'))!;
    assert.equal(await fill(`var(${tokenColorVar(named.ref)}, #abcdef)`), String(named.value).toLowerCase(), `${path}: a token by its own variable`);
    if (family.length >= 2) assert.equal(await fill('var(--brand-lead-2, #abcdef)'), family[1]!.value.toLowerCase(), `${path}: a colourway lead`);
    assert.equal(await fill('var(--brand-no-such-colour, #abcdef)'), '#abcdef', `${path}: the fallback where no token answers`);
    const out = await designOpsSvgNode(frameNode('cover'), doc([{ id: 'cover', kind: 'frame', x: 0, y: 0, w: 100, h: 100, bg: 'var(--brand-no-such-colour)' }]), themed, { repoRoot: ROOT });
    assert.ok(out && 'reason' in out && /color-unresolved/.test(out.reason), `${path}: and no fallback goes to the browser tier`);
  }
});

test('the CLI exports a Design frame as SVG without a browser', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lolly-design-ops-'));
  try {
    const out = join(dir, 'cover.svg');
    const run = spawnSync(process.execPath, ['shells/cli/bin/lolly.ts', 'design', `--boxes=${JSON.stringify(boxes)}`, '--s=cover', '--export=svg', `--output=${out}`], {
      cwd: ROOT, encoding: 'utf8',
      // No web build to escalate to: success here can only be the browser-free path.
      env: { ...process.env, LOLLY_PROFILE: 'lolly-start', LOLLY_STATE_DIR: dir, LOLLY_WEB_DIST: join(dir, 'no-web-build'), NO_COLOR: '1' },
    });
    assert.equal(run.status, 0, run.stderr);
    assert.doesNotMatch(run.stderr, /Escalating/);
    const svg = await readFile(out, 'utf8');
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="640px" height="400px" viewBox="0 0 640 400"/);
    // Plan 383 M3: SVG outlines text by default across all shells; --text=live keeps live text.
    assert.ok(svg.includes('<metadata>') && svg.includes('fill="#1c7ed6"'), 'the export metadata and the box');
    assert.doesNotMatch(svg, /<text|<tspan/, 'default SVG export outlines text');
    assert.match(svg, /<path\b/, 'the words as outlined paths');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('Design SVGZ is gzip of the same operations SVG, including metadata and physical dimensions', async () => {
  const dom = new JSDOM('<div data-frame-id="cover"><span>editor</span><span>controls</span></div>');
  try {
    const bridge = await createCliBridge({ dom: dom as never });
    const node = dom.window.document.querySelector('[data-frame-id]')!;
    for (const convertPaths of [false, true]) {
      const opts = { ...doc(boxes), convertPaths, width: '210mm', height: '100mm',
        meta: { software: 'Lolly', source: 'https://lolly.tools/t/design', author: 'Example', tool: 'Design', contact: '', description: 'Proof' } };
      const svg = await bridge.export.render(node, 'svg', opts);
      const svgz = await bridge.export.render(node, 'svgz' as ExportFormat, opts);
      assert.equal(svgz.type, svg.type);
      assert.deepEqual(gunzipSync(Buffer.from(await svgz.arrayBuffer())), Buffer.from(await svg.arrayBuffer()));
      const markup = await svg.text();
      assert.match(markup, /width="210mm" height="100mm"/);
      assert.match(markup, /viewBox="0 0 640 400"/);
      assert.match(markup, /<metadata>/);
      assert.equal(markup.includes('<text'), !convertPaths);
    }
  } finally {
    dom.window.close();
  }
});

test('SVG and SVGZ refuse composed snapshots, retain all other whole-page admission reasons and record credentialed pictures', async () => {
  const dom = new JSDOM('<div data-frame-id="cover"><span>editor</span><span>controls</span></div>');
  try {
    const bridge = await createCliBridge({ dom: dom as never });
    const node = dom.window.document.querySelector('[data-frame-id]')!;
    const picture = { id: 'pic', kind: 'image', x: 300, y: 200, w: 100, h: 100, image: 'missing/asset', frame: 'cover' };
    const cases: Array<{ opts: Parameters<HostV1['export']['render']>[2]; reason: RegExp }> = [
      { opts: { sourceDocument: { toolId: 'design', values: { boxes, textDocument: 'Stories' } } }, reason: /composes text stories/ },
      { opts: { ...doc(boxes), watermark: true }, reason: /watermark/ },
      { opts: doc(boxes.map(row => row.id === 'chip' ? { ...row, bgBlur: 8 } : row)), reason: /background-blur \(chip\)/ },
      { opts: doc(boxes.map(row => row.id === 'chip' ? { ...row, bg: 'var(--brand-no-such-colour)' } : row)), reason: /color-unresolved \(chip\)/ },
      { opts: doc([...boxes, picture]), reason: /image-unread \(pic\)/ },
      { opts: doc([...boxes, { ...picture, image: 'pictures/icon?theme=dark' }]), reason: /image-unread \(pic\)/ },
      { opts: doc(boxes.map(row => row.id === 'title' ? { ...row, text: 'Hello 👋' } : row)), reason: /text-emoji \(title\)/ },
    ];
    for (const format of ['svg', 'svgz']) for (const { opts, reason } of cases) {
      await assert.rejects(() => bridge.export.render(node, format as ExportFormat, opts), reason, `${format}: ${reason}`);
    }
    // Even if the composed render has one native SVG, its pre-hook snapshot cannot replace the composed page.
    node.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><text>Composed</text></svg>';
    await assert.rejects(() => bridge.export.render(node, 'svgz' as ExportFormat, cases[0]!.opts), /composes text stories/);

    const signed = await embedC2pa(encodePng(4, 4, () => [30, 140, 80, 255]), 'png', { title: 'Source picture', claimGenerator: 'Lolly test' });
    bridge.assets = { ...bridge.assets, get: async () => ({ source: 'library', id: 'pictures/signed', url: 'source.png', type: 'raster', format: 'png' }), bytes: async () => signed };
    node.innerHTML = '<span>editor</span><span>controls</span>';
    // A credentialed picture no longer sends the page to the browser tier (plan 326): its own
    // manifest is handed back as a componentOf ingredient for the CLI's stamp, with the route.
    for (const format of ['svg', 'svgz']) {
      const ingredientSink: Array<{ relationship?: string; activeLabel: string }> = [];
      let route: unknown;
      const opts = { ...doc([...boxes, { ...picture, image: 'pictures/signed' }]), c2pa: false, ingredientSink, onExportRoute: (record: unknown) => { route = record; } };
      const blob = await bridge.export.render(node, format as ExportFormat, opts as Parameters<HostV1['export']['render']>[2]);
      assert.ok(blob.size > 0, `${format}: drawn without a browser`);
      assert.equal(ingredientSink.length, 1, `${format}: the picture's manifest is recorded once`);
      assert.equal(ingredientSink[0]!.relationship, 'componentOf');
      assert.deepEqual(route, { route: 'operations', renderer: 'design-draw-v0' });
    }
  } finally {
    dom.window.close();
  }
});

test('an operations integrity error stays fatal rather than becoming a browser admission reason', async () => {
  const failure = new RenderIntegrityError('hook-failed', 'deliberate source integrity failure');
  const faulty = boxes.map(row => row.id === 'title' ? { ...row, get text(): string { throw failure; } } : row);
  await assert.rejects(() => designOpsSvgNode(frameNode('cover'), doc(faulty), host, { repoRoot: ROOT }), error => error === failure);
});

test('the CLI writes byte-identical SVG/SVGZ pages with default, live and outlined Design controls and no browser', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lolly-design-svgz-'));
  try {
    const paths = await packQuery('convertPaths=1');
    assert.ok(paths, 'the same saved Convert paths state used by a shared link');
    const modes = [[], ['--text=live'], ['--text=outline'], [`--z=${paths}`, '--text=outline'], [`--z=${paths}`, '--width=210', '--height=100', '--unit=mm']];
    for (const [index, flags] of modes.entries()) {
      const outputs = [];
      for (const format of ['svg', 'svgz']) {
        const out = join(dir, `cover-${index}.${format}`);
        const run = spawnSync(process.execPath, ['shells/cli/bin/lolly.ts', 'design', `--boxes=${JSON.stringify(boxes)}`, '--s=cover', `--export=${format}`, `--output=${out}`, '--no-provenance', ...flags], {
          cwd: ROOT, encoding: 'utf8', timeout: 30_000,
          env: { ...process.env, LOLLY_ROOT: ROOT, LOLLY_PROFILE: 'lolly-start', LOLLY_STATE_DIR: dir, LOLLY_WEB_DIST: join(dir, 'no-web-build'), LOLLY_WEB_BASE: 'http://127.0.0.1:9', LOLLY_RENDERER: 'chromium', NO_COLOR: '1' },
        });
        assert.equal(run.status, 0, `${format}: ${run.stderr}`);
        assert.doesNotMatch(run.stderr, /Escalating/);
        const bytes = await readFile(out);
        outputs.push(format === 'svgz' ? gunzipSync(bytes) : bytes);
      }
      assert.deepEqual(outputs[1], outputs[0], `mode ${flags.join(' ') || 'default'}`);
      assert.equal(outputs[0]!.toString().includes('<text'), index === 1, 'SVG outlines text by default and keeps live text only with --text=live');
      if (index === 4) assert.match(outputs[0]!.toString(), /width="210mm" height="100mm"/);
    }
    const out = join(dir, 'attributed.svgz');
    const run = spawnSync(process.execPath, ['shells/cli/bin/lolly.ts', 'design', `--boxes=${JSON.stringify(boxes)}`, '--s=cover', '--export=svgz', `--output=${out}`], {
      cwd: ROOT, encoding: 'utf8', timeout: 30_000,
      env: { ...process.env, LOLLY_ROOT: ROOT, LOLLY_PROFILE: 'lolly-start', LOLLY_STATE_DIR: dir, LOLLY_WEB_DIST: join(dir, 'no-web-build'), LOLLY_WEB_BASE: 'http://127.0.0.1:9', LOLLY_RENDERER: 'chromium', NO_COLOR: '1' },
    });
    assert.equal(run.status, 0, run.stderr);
    assert.match(gunzipSync(await readFile(out)).toString(), /<metadata>/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('outlined underline is drawn from the operations, cleared where a descender crosses the line', async () => {
  const lines = async (value: string) => {
    const out = await designOpsSvgNode(frameNode('cover'), doc([boxes[0], { ...boxes[1], text: value }]), host, { repoRoot: ROOT });
    assert.ok(out && 'svg' in out, `${value} is drawn (${out && 'reason' in out ? out.reason : 'no page'})`);
    assert.doesNotMatch(out.svg, /<text|<tspan/);
    return [...new JSDOM(out.svg).window.document.querySelectorAll('rect[height="4"]')].map((r) => ['x', 'y', 'width'].map((name) => r.getAttribute(name)));
  };
  assert.deepEqual(await lines('{u|Underline only}'), [['188.22', '116', '239.78'], ['447', '116', '4.78']], 'the y clears a gap whose edges sit on whole pixels');
  assert.deepEqual(await lines('{u s|Underline and strike}'), [['138.5', '116', '363'], ['138.5', '99', '363']], 'the underline goes under the glyphs, the strike over them');
});

test('the CLI delivers variable-face outlined strikes as identical SVG/SVGZ without a browser', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lolly-strikes-svgz-'));
  try {
    const paths = await packQuery('convertPaths=1');
    const rows = [boxes[0], ...[100, 400, 700, 900].map((weight, index) => ({ id: `strike-${weight}`, frame: 'cover', kind: 'text', x: 20, y: 20 + index * 80, w: 350, h: 70, fontSize: 48, weight, align: 'left', valign: 'top', text: '{s|Strike through}' }))];
    const outputs: Buffer[] = [];
    for (const format of ['svg', 'svgz']) {
      const out = join(dir, `strikes.${format}`);
      const run = spawnSync(process.execPath, ['shells/cli/bin/lolly.ts', 'design', `--boxes=${JSON.stringify(rows)}`, '--s=cover', `--export=${format}`, `--output=${out}`, `--z=${paths}`, '--text=outline', '--no-provenance'], {
        cwd: ROOT, encoding: 'utf8', timeout: 30_000,
        env: { ...process.env, LOLLY_ROOT: ROOT, LOLLY_PROFILE: 'lolly-start', LOLLY_STATE_DIR: dir, LOLLY_WEB_DIST: join(dir, 'no-web-build'), LOLLY_WEB_BASE: 'http://127.0.0.1:9', LOLLY_RENDERER: 'chromium', NO_COLOR: '1' },
      });
      assert.equal(run.status, 0, run.stderr); assert.doesNotMatch(run.stderr, /Escalating/);
      const bytes = await readFile(out); outputs.push(format === 'svgz' ? gunzipSync(bytes) : bytes);
    }
    assert.deepEqual(outputs[0], outputs[1]);
    const svg = outputs[0]!.toString();
    assert.doesNotMatch(svg, /<text|<tspan/);
    const document = new JSDOM(svg).window.document;
    assert.equal(document.querySelectorAll('rect[height="4"]').length, 4, 'each resolved face carries the current CSS auto strike paint');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('a recorded hook failure cannot become an SVG/SVGZ browser fallback or write a file', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lolly-design-svgz-broken-'));
  try {
    await mkdir(join(dir, 'catalog', 'tools'), { recursive: true });
    await mkdir(join(dir, 'catalog', 'assets'), { recursive: true });
    await mkdir(join(dir, 'tools', 'design'), { recursive: true });
    await writeFile(join(dir, 'catalog', 'tools', 'index.json'), JSON.stringify({ tools: [{ id: 'design' }] }));
    await writeFile(join(dir, 'catalog', 'assets', 'index.json'), JSON.stringify({ assets: [] }));
    await writeFile(join(dir, 'tools', 'design', 'template.html'), '<div data-frame-id="f"><p>One</p><p>Two</p></div>');
    for (const hook of ['onInit', 'beforeExport']) {
      await writeFile(join(dir, 'tools', 'design', 'tool.json'), JSON.stringify({
        id: 'design', name: 'Design fixture', version: '1.0.0', engineVersion: '^1.0.0', status: 'community',
        render: { width: 120, height: 80, formats: ['svg'] }, hooks: { [hook]: true },
        inputs: [{ id: 'textDocument', type: 'longtext', default: 'Stories' }],
      }));
      await writeFile(join(dir, 'tools', 'design', 'hooks.js'), `function ${hook}() { throw new Error("deliberate SVG hook failure"); }`);
      for (const format of ['svg', 'svgz']) {
        const output = join(dir, `failed-${hook}.${format}`);
        const run = spawnSync(process.execPath, [join(ROOT, 'shells/cli/bin/lolly.ts'), 'run', 'design', `--export=${format}`, `--output=${output}`, '--no-provenance', '--html-fallback'], {
          cwd: dir, encoding: 'utf8', timeout: 30_000,
          env: { ...process.env, LOLLY_ROOT: dir, LOLLY_STATE_DIR: join(dir, 'state'), LOLLY_WEB_DIST: join(dir, 'no-web-build'), LOLLY_WEB_BASE: 'http://127.0.0.1:9', LOLLY_RENDERER: 'chromium', NO_COLOR: '1' },
        });
        assert.notEqual(run.status, 0, run.stderr);
        assert.match(run.stderr, hook === 'onInit' ? /render produced no usable output.*deliberate SVG hook failure/ : /Error: deliberate SVG hook failure/);
        assert.doesNotMatch(run.stderr, /Escalating/);
        assert.doesNotMatch(run.stderr, /Cannot export/);
        assert.equal(existsSync(output), false);
        assert.equal(existsSync(output.replace(/\.svgz?$/, '.html')), false, 'a fatal hook failure cannot produce an HTML substitute');
      }
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('Design SVG, SVGZ, PDF and still rasters receive detached authored snapshots before hooks, without inferred page sizes', async () => {
  // The still rasters joined in engine 1.289 (plan 326), so the export route can read the rows the screen draws.
  for (const format of ['svg', 'svgz', 'pdf', 'png', 'jpg', 'jpeg', 'webp', 'avif', 'tiff', 'cmyk-tiff', 'bmp', 'ico', 'jxl', 'jxl-lossless']) {
    const value = createMockHost();
    let captured: Parameters<HostV1['export']['render']>[2];
    value.export.render = async (_node, _format, opts) => { captured = opts; return new Blob(['page']); };
    const tool = {
      manifest: { id: 'design', name: 'Design fixture', version: '1.0.300', engineVersion: '^1.0.0', status: 'community',
        render: { width: 1920, height: 1080, formats: ['svg', 'pdf'] }, hooks: { beforeExport: true },
        inputs: [{ id: 'boxes', type: 'blocks', fields: [{ id: 'bg', type: 'text' }] }] },
      template: '<div>page</div>', styles: null, hooksSource: 'function beforeExport(ctx) { ctx.model.find(x => x.id === "boxes").value[0].bg = "#aabbcc"; }',
      hooksUrl: null, textTemplates: {}, textTemplateErrors: {},
    } as unknown as Parameters<typeof createRuntime>[0];
    const runtime = await createRuntime(tool, value, { boxes: [{ bg: '#112233' }] });
    try {
      await runtime.export({} as Element, format, { c2pa: false });
      assert.equal(captured?.sourceDocument?.toolId, 'design');
      assert.deepEqual(captured?.sourceDocument?.values.boxes, [{ bg: '#112233' }], 'beforeExport mutation cannot rewrite the snapshot');
      assert.equal(captured?.width, undefined);
      assert.equal(captured?.height, undefined);
      const snapshot = captured!.sourceDocument!.values.boxes as Array<{ bg: string }>;
      snapshot[0]!.bg = '#445566';
      assert.deepEqual(runtime.getModel().find(row => row.id === 'boxes')!.value, [{ bg: '#aabbcc' }], 'export IO cannot mutate the authored model');
    } finally {
      runtime.destroy();
    }
  }
});

test('beforeExport failure preserves its message and cause, and a later successful export is not poisoned', async () => {
  const value = createMockHost();
  let rendered = 0;
  value.export.render = async () => { rendered++; return new Blob(['page']); };
  const tool = {
    manifest: { id: 'svgz-export-recovery', name: 'Export fixture', version: '1.0.0', engineVersion: '^1.0.0', status: 'community',
      render: { width: 10, height: 10, formats: ['svg'] }, hooks: { beforeExport: true }, inputs: [{ id: 'ready', type: 'boolean', default: false }] },
    template: '<div>page</div>', styles: null, hooksSource: 'function beforeExport(ctx) { if (!ctx.model.find(x => x.id === "ready").value) throw new Error("Finish the page before export"); }',
    hooksUrl: null, textTemplates: {}, textTemplateErrors: {},
  } as unknown as Parameters<typeof createRuntime>[0];
  const runtime = await createRuntime(tool, value, {});
  try {
    await assert.rejects(() => runtime.export({} as Element, 'svgz', { c2pa: false }), (error: unknown) => {
      assert.ok(error instanceof Error);
      assert.equal(error.name, 'ExportHookError');
      assert.equal(error.message, 'Finish the page before export');
      assert.ok(error.cause instanceof Error);
      assert.equal(error.cause.message, error.message);
      return true;
    });
    assert.equal(rendered, 0);
    assert.deepEqual(runtime.hookErrors, [], 'the failed attempt does not poison later attempts');
    await runtime.setInput('ready', true);
    assert.equal(await (await runtime.export({} as Element, 'svgz', { c2pa: false })).text(), 'page');
    assert.equal(rendered, 1);
  } finally {
    runtime.destroy();
  }
});

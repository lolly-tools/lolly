// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';
import { TOKEN_EXT } from '../engine/src/token-ext.ts';
import { stageDesignDocument } from '../engine/src/design-stage.ts';
import { expandDesignAuthoringDocument } from '../engine/src/design-authoring.ts';
import { createDesignLayoutEvaluator } from '../engine/src/design-layout.ts';
import { createDesignLayoutMeasurer } from '../engine/src/design-layout-resources.ts';
import { measureDesignText, textMeasureSpecOfRow, TEXT_MEASURE_DEFAULT_FONTS } from '../engine/src/design-text-measure.ts';
import { createNodeTextShaper } from '../packages/node-shell/src/text-measure.ts';
import { loadLayoutKernel } from '../packages/node-shell/src/layout-kernel-node.ts';
import { textStylesFromBrief } from '../engine/src/design-text-style.ts';
import { designBrief } from '../engine/src/design-brief.ts';
import { toCssPx, toPoints } from '../engine/src/units.ts';
import { readProfileTokenDocument, readProfileBriefCatalog } from '../packages/node-shell/src/design-brief.ts';
import { measureFontsFromBrief } from '../packages/node-shell/src/text-measure.ts';
import type { ResolvedSizeEntryV1 } from '@lolly-tools/core/size-sets-v1';
import type { DesignStageOptions } from '../engine/src/design-stage.ts';

type Row = Record<string, unknown>;
const shaper = createNodeTextShaper();
const evaluate = createDesignLayoutEvaluator(await loadLayoutKernel(), createDesignLayoutMeasurer(shaper, TEXT_MEASURE_DEFAULT_FONTS, 'stage-test', undefined, true));
const options: DesignStageOptions = {
  layout: { evaluate: request => evaluate(request.boxes, request.tracks) },
  measure: row => measureDesignText(textMeasureSpecOfRow(row), shaper),
};
const size = (width: number, height: number) => ({ id: `${width}x${height}`, width, height, unit: 'px' as const });
const template = (): { $responsive: Row; boxes: Row[]; [key: string]: unknown } =>
  JSON.parse(readFileSync(new URL('./fixtures/design-stage-card.json', import.meta.url), 'utf8'));
const near = (value: unknown, expected: number): void => { assert.ok(Math.abs(Number(value) - expected) < 0.03, `${value} != ${expected}`); };
const get = (rows: Row[], id: string): Row => rows.find(row => row.id === id)!;

const demoProfile = { profile: 'lolly-demo', root: fileURLToPath(new URL('..', import.meta.url)) };
const demoBrief = designBrief(readProfileTokenDocument(demoProfile)!.doc, readProfileBriefCatalog(demoProfile));
const demoFonts = measureFontsFromBrief(demoBrief);
const demoEvaluate = createDesignLayoutEvaluator(await loadLayoutKernel(), createDesignLayoutMeasurer(shaper, demoFonts, 'stage-demo', undefined, true));
const demoOptions: DesignStageOptions = {
  brief: demoBrief,
  layout: { evaluate: request => demoEvaluate(request.boxes, request.tracks) },
  measure: row => measureDesignText(textMeasureSpecOfRow(row, demoFonts), shaper),
};
const exampleSizes: ResolvedSizeEntryV1[] = [
  size(1080, 1080), size(1080, 1350), size(1920, 1080),
  { id: 'door-card', width: 148, height: 210, unit: 'mm', dpi: 300 }, size(300, 250),
];
for (const asked of exampleSizes) {
  const doc = template();
  const result = await stageDesignDocument(doc, asked, demoOptions);
  const width = toCssPx({ value: asked.width, unit: asked.unit });
  const height = toCssPx({ value: asked.height, unit: asked.unit });
  const padding = 64 * Math.sqrt(width * height / (1080 * 1080));
  const members = result.rows.filter(row => row.id !== 'card');
  test(`${asked.id}: every member stays inside all four scaled margins`, () => {
    for (const row of members) {
      assert.ok(Number(row.x) >= padding - 0.02 && Number(row.y) >= padding - 0.02 &&
        Number(row.x) + Number(row.w) <= width - padding + 0.02 &&
        Number(row.y) + Number(row.h) <= height - padding + 0.02, JSON.stringify(row));
    }
  });
  test(`${asked.id}: no layers overlap except a container with its descendants`, () => {
    const ancestor = (parent: Row, child: Row): boolean => {
      let owner = get(doc.boxes, String(child.id));
      while (owner?.layoutOwner || owner?.$in) {
        if ((owner.layoutOwner || owner.$in) === parent.id) return true;
        owner = get(doc.boxes, String(owner.layoutOwner || owner.$in));
      }
      return false;
    };
    for (const [index, a] of members.entries()) for (const b of members.slice(index + 1)) {
      if (ancestor(a, b) || ancestor(b, a)) continue;
      assert.ok(Number(a.x) + Number(a.w) <= Number(b.x) + 0.02 ||
        Number(b.x) + Number(b.w) <= Number(a.x) + 0.02 ||
        Number(a.y) + Number(a.h) <= Number(b.y) + 0.02 ||
        Number(b.y) + Number(b.h) <= Number(a.y) + 0.02, `${a.id} overlaps ${b.id}`);
    }
  });
  test(`${asked.id}: the picture covers at least thirty percent of the artboard`, () => {
    const photo = get(result.rows, 'photo');
    assert.ok(Number(photo.w) * Number(photo.h) >= 0.3 * width * height, JSON.stringify(photo));
    near(get(result.rows, 'code').w, 25 / 25.4 * 96);
    near(get(result.rows, 'code').h, 25 / 25.4 * 96);
  });
  test(`${asked.id}: authored and rendered type meet the seven point floor`, async () => {
    for (const row of members.filter(row => row.kind === 'text')) {
      const measured = await demoOptions.measure!(row);
      assert.ok(toPoints({ value: Number(row.fontSize), unit: 'px' }) >= 7 &&
        toPoints({ value: measured.size, unit: 'px' }) >= 7, `${row.id}: ${row.fontSize}px, rendered ${measured.size}px`);
    }
    assert.deepEqual(result.findings, []);
  });
}

test('staging the same size twice gives identical stored rows without mutating the source', async () => {
  const doc = template(), before = JSON.stringify(doc);
  const first = await stageDesignDocument(doc, size(1080, 1350), options);
  const second = await stageDesignDocument(doc, size(1080, 1350), options);
  assert.deepEqual(first.findings, []);
  assert.deepEqual(first, second);
  assert.equal(JSON.stringify(doc), before);
  assert.ok(first.rows.every(row => !Object.keys(row).some(key => key.startsWith('$') || key.startsWith('layout'))));
  assert.ok(Number(get(first.rows, 'when').y) >= Number(get(first.rows, 'place').y) + Number(get(first.rows, 'place').h));
});

test('reference aspect uses today\'s style sizes, and explicit type scales by area', async () => {
  for (const extent of [1080, 1188, 1700, 2160]) {
    const doc = template();
    delete get(doc.boxes, 'place').fontSize;
    const result = await stageDesignDocument(doc, size(extent, extent), options);
    assert.deepEqual(result.findings, []);
    near(get(result.rows, 'place').fontSize, textStylesFromBrief(null, { width: extent, height: extent }).title!.fontSize!);
  }
  const doc = template(); get(doc.boxes, 'place').fontSize = 40;
  const result = await stageDesignDocument(doc, size(1080, 1350), options);
  near(get(result.rows, 'place').fontSize, 40 * Math.sqrt(1.25));
});

test('fixed orientation selectors turn flow and permit only layout, visibility, style and alignment', async () => {
  const portrait = await stageDesignDocument(template(), size(1080, 1350), options);
  const landscape = await stageDesignDocument(template(), size(1920, 1080), options);
  assert.deepEqual(landscape.findings, []);
  assert.equal(portrait.orientation, 'portrait'); assert.equal(landscape.orientation, 'landscape');
  assert.ok(Number(get(landscape.rows, 'place').x) > Number(get(landscape.rows, 'photo').x));
  for (const [w, h, orientation] of [[900, 1000, 'square'], [1100, 1000, 'square'], [899, 1000, 'portrait'], [1101, 1000, 'landscape']] as const) {
    assert.equal((await stageDesignDocument(template(), size(w, h), options)).orientation, orientation);
  }
  for (const alternate of [{ text: 'Replacement' }, { image: 'other' }, { $style: {} }, { layoutUnknown: true }]) {
    const doc = template(); doc.boxes[0]!.$when = { landscape: alternate };
    await assert.rejects(() => stageDesignDocument(doc, size(1080, 1080), options), /\$when/);
  }
});

test('held code, explicit px type and hairline stay in layout pixels at every export DPI', async () => {
  const doc = template();
  get(doc.boxes, 'place').fontSize = '29px'; get(doc.boxes, 'code').strokeW = '0.25pt';
  get(doc.boxes, 'when').fontSize = '12px';
  let previous: Row[] | undefined;
  for (const dpi of [96, 150, 300]) {
    const result = await stageDesignDocument(doc, { id: 'print', width: 148, height: 210, unit: 'mm', dpi }, options);
    assert.deepEqual(result.findings, []);
    near(get(result.rows, 'card').w, 148 / 25.4 * 96);
    near(get(result.rows, 'card').h, 210 / 25.4 * 96);
    near(get(result.rows, 'code').w, 25 / 25.4 * 96);
    near(get(result.rows, 'code').h, 25 / 25.4 * 96);
    near(get(result.rows, 'code').strokeW, 0.25 / 72 * 96);
    near(get(result.rows, 'place').fontSize, 29);
    if (previous) assert.deepEqual(result.rows, previous);
    previous = result.rows;
  }
});

test('a millimetre size at 300 DPI refuses type that is really below seven points', async () => {
  const doc = template();
  get(doc.boxes, 'place').fontSize = '8px';
  const result = await stageDesignDocument(doc, { id: 'door-card', width: 148, height: 210, unit: 'mm', dpi: 300 }, options);
  assert.ok(result.findings.some(finding => finding.id === 'place' && finding.code === 'responsive.minType' && /Type at 6pt is below the template's smallest size, 7pt\./.test(finding.message)), JSON.stringify(result.findings));
});

test('serves shortSide compares layout pixels independently of print resolution', async () => {
  for (const dpi of [96, 300, 600]) {
    const doc = template();
    const asked = { id: 'small-print', width: 60, height: 80, unit: 'mm' as const, dpi };
    const result = await stageDesignDocument(doc, asked, options);
    assert.ok(result.findings.some(finding => finding.code === 'responsive.serves.shortSide'));
  }
});

test('held padding, margins, gaps and grid tracks use the same physical layout scale', async () => {
  const doc = {
    $responsive: template().$responsive,
    boxes: [
      { id: 'card', $artboard: true, w: 1080, h: 1080, layout: 'grid', layoutGapX: '2mm',
        layoutPadTop: '10mm', layoutPadRight: '10mm', layoutPadBottom: '10mm', layoutPadLeft: '10mm' },
      { id: 'a', $in: 'card', kind: 'box', layoutW: 'fill', layoutH: 'fill', radius: '3mm', strokeW: '0.25pt' },
      { id: 'b', $in: 'card', kind: 'box', layoutW: 'fill', layoutH: 'fill', layoutMarginLeft: '1mm' },
    ],
    layoutTracks: [
      { id: 'c1', container: 'card', axis: 'column', order: 0, track: '25mm' },
      { id: 'c2', container: 'card', axis: 'column', order: 1, track: '1fr' },
      { id: 'r', container: 'card', axis: 'row', track: '1fr' },
    ],
  };
  for (const dpi of [96, 300]) {
    const result = await stageDesignDocument(doc, { id: 'print', width: 148, height: 210, unit: 'mm', dpi }, options);
    assert.deepEqual(result.findings, []);
    const mm = 96 / 25.4, a = get(result.rows, 'a'), b = get(result.rows, 'b');
    near(a.x, 10 * mm); near(a.y, 10 * mm); near(a.w, 25 * mm); near(a.h, 190 * mm);
    near(a.radius, 3 * mm); near(a.strokeW, 0.25 * 96 / 72);
    near(b.x, 38 * mm); near(Number(b.x) + Number(b.w), 138 * mm);
  }
});

test('absolute members retain their scaled offset from the nearest of nine anchors', async () => {
  const doc = template();
  doc.boxes.push({ id: 'badge', $in: 'card', kind: 'box', layoutAbsolute: true, x: 980, y: 980, w: '40px', h: '40px' });
  const result = await stageDesignDocument(doc, size(1080, 1350), options);
  assert.deepEqual(result.findings, []);
  near(get(result.rows, 'badge').x, 1080 - 80 * Math.sqrt(1.25) - 20);
  near(get(result.rows, 'badge').y, 1350 - 80 * Math.sqrt(1.25) - 20);
});

test('grid fr and percent tracks divide the new space through the same solver', async () => {
  const doc = template();
  delete doc.$fields;
  doc.boxes = [
    { id: 'card', $artboard: true, w: 1080, h: 1080, layout: 'grid' },
    { id: 'a', $in: 'card', kind: 'box', layoutW: 'fill', layoutH: 'fill' },
    { id: 'b', $in: 'card', kind: 'box', layoutW: 'fill', layoutH: 'fill' },
  ];
  doc.layoutTracks = [{ id: 'c1', container: 'card', axis: 'column', order: 0, track: '25%' }, { id: 'c2', container: 'card', axis: 'column', order: 1, track: '1fr' }, { id: 'r', container: 'card', axis: 'row', track: '1fr' }];
  const result = await stageDesignDocument(doc, size(1600, 1000), options);
  assert.deepEqual(result.findings, []);
  near(get(result.rows, 'a').w, 400); near(get(result.rows, 'b').w, 1200);
});

test('hugging text wraps at the new width and pushes the following members', async () => {
  const doc = template();
  Object.assign(get(doc.boxes, 'place'), { text: 'Harbour hall community open day', fontSize: 100 });
  const result = await stageDesignDocument(doc, size(600, 1000), options);
  assert.deepEqual(result.findings, []);
  const place = get(result.rows, 'place'), when = get(result.rows, 'when');
  assert.ok(Number(place.h) > Number(place.fontSize) * 2);
  assert.ok(Number(when.y) >= Number(place.y) + Number(place.h) + 24 * Math.sqrt(600000 / 1166400) - 0.02);
});

test('the card wraps a long place name onto another line within its box', async () => {
  const result = await stageDesignDocument(template(), size(1080, 1080), {
    ...demoOptions, fields: { place: 'Harbour Shire community hall and library' },
  });
  assert.deepEqual(result.findings, []);
  const place = get(result.rows, 'place'), when = get(result.rows, 'when');
  const measured = await demoOptions.measure!(place);
  assert.equal(place.text, 'Harbour Shire community hall and library');
  near(place.fontSize, 96);
  assert.ok(measured.lines.length >= 2, JSON.stringify(measured.lines));
  assert.equal(measured.overflow?.clipped, false);
  assert.ok(measured.lines.every(line => line.width <= measured.availableWidth + 1));
  assert.ok(measured.height <= Number(place.h) + 1);
  assert.ok(Number(when.y) >= Number(place.y) + Number(place.h) + 24 - 0.02);
});

test('each refusal identifies its size, layer and rule', async () => {
  const cases: Array<[string, string, ReturnType<typeof template>, ReturnType<typeof size>]> = [];
  cases.push(['responsive.serves.aspect', 'card', template(), size(728, 90)]);
  cases.push(['responsive.serves.shortSide', 'card', template(), size(240, 230)]);
  const small = template(); get(small.boxes, 'place').fontSize = 4;
  cases.push(['responsive.minType', 'place', small, size(1080, 1080)]);
  const rounded = template(); get(rounded.boxes, 'place').fontSize = 9.4;
  cases.push(['responsive.minType', 'place', rounded, size(1080, 1080)]);
  const text = template(); Object.assign(get(text.boxes, 'place'), { h: 10, layoutH: 'fixed', text: 'Harbour hall community open day' });
  cases.push(['responsive.text', 'place', text, size(1080, 1080)]);
  const held = template(); get(held.boxes, 'code').w = '400mm';
  cases.push(['responsive.held', 'code', held, size(1080, 1080)]);
  const minimum = template(); minimum.boxes[1]!.layoutMinH = 2000;
  cases.push(['responsive.minimum', 'photo', minimum, size(1080, 1080)]);
  const outside = template(); outside.boxes.push({ id: 'outside', $in: 'card', kind: 'box', layoutAbsolute: true, x: -40, w: 60, h: 60 });
  cases.push(['responsive.bounds', 'outside', outside, size(1080, 1080)]);
  for (const [code, id, doc, asked] of cases) {
    const result = await stageDesignDocument(doc, asked, options);
    assert.ok(result.findings.some(finding => finding.size === asked.id && finding.id === id && finding.code === code), JSON.stringify(result.findings));
  }
});

test('existing authoring and stored fixtures without responsive keep identical rows and values', async () => {
  const dir = new URL('./fixtures/author/', import.meta.url);
  const files = readdirSync(dir).filter(name => name.endsWith('.json'));
  files.push('../design/scene/still.json', '../design/scene/lane.json');
  let checked = 0;
  for (const name of files) {
    const doc: unknown = JSON.parse(readFileSync(new URL(name, dir), 'utf8'));
    let expected: ReturnType<typeof expandDesignAuthoringDocument>;
    try { expected = expandDesignAuthoringDocument(doc); } catch { continue; }
    const { findings, ...actual } = await stageDesignDocument(doc, size(728, 90));
    assert.deepEqual(findings, []); assert.deepEqual(actual, expected, name); checked++;
  }
  assert.ok(checked >= 4, `Only ${checked} fixtures checked.`);
});

test('the schema accepts the responsive example and refuses unknown alternate writes', () => {
  const schema: unknown = JSON.parse(readFileSync(new URL('../schemas/design-authoring-v1.schema.json', import.meta.url), 'utf8'));
  const validate = new (Ajv as unknown as new (options: { strict: boolean }) => { compile(schema: unknown): (value: unknown) => boolean })({ strict: false }).compile(schema);
  assert.equal(validate(template()), true);
  const bad = template(); bad.boxes[0]!.$when = { portrait: { text: 'Other content' } };
  assert.equal(validate(bad), false);
  assert.equal(validate({ ...template(), $responsive: { reference: [0, 1080], minType: '7pt', serves: { aspect: [0.5, 2], shortSide: 300 } } }), false);
  assert.equal(validate({ ...template(), $responsive: { unknown: true } }), false);
});

test('one CLI command writes accepted sizes, names each refusal, and leaves refused sizes unwritten', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const dir = mkdtempSync(join(root, 'tests/.stage-'));
  const entry = join(root, 'shells/cli/bin/lolly.ts');
  const run = (flags: string[], toolId = 'design'): { code: number; stderr: string } => {
    try {
      const stderr = execFileSync(process.execPath, [entry, 'run', toolId, ...flags], { cwd: root, env: { ...process.env, LOLLY_ROOT: root, LOLLY_PROFILE: 'lolly-demo', LOLLY_STATE_DIR: join(dir, 'state') }, encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] });
      return { code: 0, stderr };
    } catch (error) {
      const result = error as { status: number; stderr: string };
      return { code: result.status, stderr: String(result.stderr) };
    }
  };
  try {
    const doc = template();
    delete doc.$fields;
    doc.$responsive = { reference: [1080, 1080], minType: '1px', serves: { aspect: [0.5, 2], shortSide: 200 } };
    doc.boxes = [doc.boxes[0]!, { id: 'ink', $in: 'card', kind: 'box', bg: '#456789', layoutW: 'fill', layoutH: 'fill' },
      { id: 'code', $in: 'card', kind: 'image', image: 'https://lolly.tools/tool/qr-code.svg?url=https%3A%2F%2Fexample.com', w: '25mm', h: '25mm' }];
    writeFileSync(join(dir, 'card.json'), JSON.stringify(doc));
    writeFileSync(join(dir, 'tokens.json'), JSON.stringify({ $extensions: { [TOKEN_EXT]: { sizeSets: [{ id: 'notice', label: 'Notice', sizes: [
      { id: 'door-card', label: 'Door card', width: 148, height: 210, unit: 'mm', dpi: 300 },
      { id: 'social-square' },
      { id: 'side-panel', label: 'Side panel', width: 300, height: 250, unit: 'px' },
      { id: 'strip', label: 'Strip', width: 728, height: 90, unit: 'px' },
    ] }] } } }));
    const args = [`--document=${join(dir, 'card.json')}`, '--text=live', '--no-provenance'];
    const batch = run([...args, '--sizes=notice', `--file=${join(dir, 'tokens.json')}`, `--output=${join(dir, 'card.svg')}`]);
    assert.equal(batch.code, 4, batch.stderr);
    assert.match(batch.stderr, /strip, layer card, responsive.serves.aspect/);
    const files = readdirSync(dir).filter(file => file.endsWith('.svg')).sort();
    assert.deepEqual(files, ['card-door-card.svg', 'card-side-panel.svg', 'card-social-square.svg']);
    assert.match(readFileSync(join(dir, 'card-door-card.svg'), 'utf8'), /width="148mm"/);
    assert.match(readFileSync(join(dir, 'card-social-square.svg'), 'utf8'), /data:image\/svg\+xml;base64/);
    const single = run([...args, '--size=728x90', `--output=${join(dir, 'refused.svg')}`]);
    assert.equal(single.code, 4, single.stderr); assert.equal(existsSync(join(dir, 'refused.svg')), false);
    const valid = run([...args, '--size=1080x1350', `--output=${join(dir, 'portrait.svg')}`]);
    assert.equal(valid.code, 0, valid.stderr);
    assert.match(readFileSync(join(dir, 'portrait.svg'), 'utf8'), /viewBox="0 0 1080 1350"/);
    const dimensions = run([...args, '--width=1080', '--height=1350', `--output=${join(dir, 'dimensions.svg')}`]);
    assert.equal(dimensions.code, 0, dimensions.stderr);
    assert.match(readFileSync(join(dir, 'dimensions.svg'), 'utf8'), /viewBox="0 0 1080 1350"/);
    const legacySize = run(['--input.text=Harbour', '--size=160', '--strict', '--no-provenance', `--output=${join(dir, 'wordmark.svg')}`], 'wordmark');
    assert.equal(legacySize.code, 0, legacySize.stderr);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('a refusal gives round numbers and says what the template serves', async () => {
  const result = await stageDesignDocument(JSON.parse(readFileSync(new URL('./fixtures/design-stage-card.json', import.meta.url), 'utf8')), size(728, 90), demoOptions);
  const messages = result.findings.map(finding => finding.message);
  assert.ok(messages.includes('A width to height ratio of 8.09 is outside the 0.5 to 2 this template serves.'), JSON.stringify(messages));
  assert.ok(messages.includes('A short side of 90px is below the 240px this template serves.'), JSON.stringify(messages));
});

// A poster for Harbour Shire Water: one filling body that holds a row and two lines.
const poster = (container: Row = {}): { $responsive: Row; boxes: Row[] } => ({
  $responsive: { reference: [1123, 1587], minType: '7pt', serves: { aspect: [0.6, 0.8], shortSide: 700 } },
  boxes: [
    { id: 'poster', $artboard: true, x: 0, y: 0, w: 1123, h: 1587, bg: '#ffffff', layout: 'flex', layoutDirection: 'column' },
    { id: 'body', $in: 'poster', kind: 'box', bg: '#e8f4ff', layout: 'flex', layoutDirection: 'column', layoutGapY: 30,
      layoutPadTop: 84, layoutPadRight: 84, layoutPadBottom: 48, layoutPadLeft: 84, layoutW: 'fill', layoutH: 'fill', ...container },
    { id: 'head', layoutOwner: 'body', kind: 'box', bg: 'transparent', layout: 'flex', layoutDirection: 'row', layoutJustify: 'space-between',
      layoutAlign: 'center', layoutW: 'fill', layoutH: 'hug', ...container },
    { id: 'mark', layoutOwner: 'head', kind: 'box', bg: '#0b5cad', w: 380, h: 56 },
    { id: 'tag', layoutOwner: 'head', kind: 'box', bg: '#0b5cad', w: 120, h: 40 },
    { id: 'title', layoutOwner: 'body', kind: 'text', layoutW: 'fill', layoutH: 'hug', text: 'Water saving week', fontSize: 120, pad: 0 },
    { id: 'detail', layoutOwner: 'body', kind: 'text', layoutW: 'fill', layoutH: 'hug', text: 'Harbour Shire Water, 14 to 20 March', fontSize: 40, pad: 0 },
  ],
});
const paper = (id: string, width: number, height: number): ResolvedSizeEntryV1 => ({ id, width, height, unit: 'mm' });

test('a nested flex container stored too small, or with no size, stages upright and in order', async () => {
  for (const container of [{ w: 100, h: 100 }, {}, { w: 1123, h: 1587 }]) for (const asked of [size(1123, 1587), size(794, 1123), paper('a3', 297, 420)]) {
    const result = await stageDesignDocument(poster(container), asked, options);
    assert.deepEqual(result.findings, [], `${JSON.stringify(container)} at ${asked.id}`);
    for (const row of result.rows) assert.equal(Number(row.rot ?? 0), 0, `${row.id} was turned at ${asked.id}`);
    const at = (id: string) => get(result.rows, id);
    assert.ok(Number(at('mark').x) < Number(at('tag').x), 'the row keeps its order');
    assert.ok(Number(at('head').y) < Number(at('title').y) && Number(at('title').y) < Number(at('detail').y), 'the column keeps its order');
  }
});

test('a member that fills the artboard fills it at paper sizes a fraction of a pixel off the reference shape', async () => {
  const sizes = [size(794, 1123), size(794, 1122), size(1123, 1587), paper('a3', 297, 420), paper('a4', 210, 297), paper('a5', 148, 210)];
  // Stored at the reference size, as a template drawn in the app is: a hair off each served size.
  for (const asked of sizes) {
    const doc = poster({ w: 1123, h: 1587 });
    doc.$responsive.serves = { aspect: [0.6, 0.8], shortSide: 500 };
    const result = await stageDesignDocument(doc, asked, options);
    assert.deepEqual(result.findings, [], asked.id);
    const width = toCssPx({ value: asked.width, unit: asked.unit }), height = toCssPx({ value: asked.height, unit: asked.unit });
    const body = get(result.rows, 'body'), title = get(result.rows, 'title');
    near(body.x, 0); near(body.y, 0); near(body.w, width); near(body.h, height);
    // The members inside follow the body's real width, not the stored one scaled.
    const pad = 84 * Math.sqrt(width * height / (1123 * 1587));
    near(title.x, pad); near(title.w, width - 2 * pad);
  }
});

test('content that really runs past the artboard is still refused', async () => {
  const doc = poster();
  doc.boxes.push({ id: 'rays', $in: 'poster', kind: 'box', bg: '#ffd100', layoutAbsolute: true, x: -40, y: -40, w: 1203, h: 1667 });
  const result = await stageDesignDocument(doc, size(794, 1123), options);
  assert.ok(result.findings.some(finding => finding.id === 'rays' && finding.code === 'responsive.bounds'), JSON.stringify(result.findings));
});

test('a container too small for its padding is refused by layer when nothing gives it room', async () => {
  const doc = poster();
  Object.assign(get(doc.boxes, 'body'), { layoutW: 'fixed', layoutH: 'fixed', w: 100, h: 900 });
  const result = await stageDesignDocument(doc, size(1123, 1587), options);
  assert.ok(result.findings.some(finding => finding.code === 'layout.no-room'), JSON.stringify(result.findings));
  assert.ok(result.findings.every(finding => finding.id !== ''), 'the refusal says which layer');
});

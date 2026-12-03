// SPDX-License-Identifier: MPL-2.0
/**
 * Vector artwork detection - telling a logo from the page it sits on.
 * Run directly:  node --test tests/pdf-artwork.test.ts
 *
 * Every negative case here is a shape a REAL page actually contains, because the
 * whole difficulty is that a logo and a table border are the same kind of object
 * in the node list. The detector is biased toward refusing: a missed logo is a
 * visible gap, whereas a "logo" that turns out to be the table grid teaches the
 * user the feature cannot be trusted.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARTWORK_KINDS, cleanMarkNodes, findVectorArtwork, settleArtwork, PDF_ARTWORK_MAX_NODES } from '../engine/src/pdf-artwork.ts';
import type { PdfNode } from '../engine/src/pdf-map.ts';

const PAGE = { width: 595, height: 842 };

// ─── harness ──────────────────────────────────────────────────────────────────

function rect(x: number, y: number, w: number, h: number, fill = '#000000', group?: string): PdfNode {
  return { kind: 'box', x, y, w, h, rot: 0, shape: 'rect', fill, ...(group ? { group } : {}) };
}

function ellipse(x: number, y: number, w: number, h: number, fill = '#0d6640'): PdfNode {
  return { kind: 'box', x, y, w, h, rot: 0, shape: 'ellipse', fill };
}

/** A baked vector path. `curved` decides whether it carries a C command. */
function path(x: number, y: number, w: number, h: number, fill: string, curved = true, group?: string): PdfNode {
  const d = curved
    ? `M${x} ${y}C${x + w} ${y} ${x + w} ${y + h} ${x} ${y + h}Z`
    : `M${x} ${y}L${x + w} ${y}L${x + w} ${y + h}Z`;
  return {
    kind: 'image', x, y, w, h, rot: 0,
    _vectorPath: d, _vectorFill: fill, ...(group ? { group } : {}),
  };
}

// ─── the positive case ────────────────────────────────────────────────────────

test('a multi-path curved mark is found, cropped to itself', () => {
  const found = findVectorArtwork([
    ellipse(60, 60, 60, 60),
    path(75, 74, 30, 36, '#ffffff'),
    path(72, 92, 36, 22, '#e6991a'),
  ], PAGE);

  assert.equal(found.length, 1);
  assert.equal(found[0]!.indices.length, 3);
  // Bounds are the union of the shapes, not the page.
  assert.equal(found[0]!.rect.x, 60);
  assert.equal(found[0]!.rect.w, 60);
  assert.deepEqual(found[0]!.fills, ['#0d6640', '#ffffff', '#e6991a']);
  assert.match(found[0]!.reason, /curved/);
});

test('indices come back in PAINT order, which is the z-order to redraw in', () => {
  const found = findVectorArtwork([
    ellipse(60, 60, 60, 60),
    path(75, 74, 30, 36, '#ffffff'),
    path(72, 92, 36, 22, '#e6991a'),
  ], PAGE);
  assert.deepEqual(found[0]!.indices, [0, 1, 2]);
});

test('two marks far apart are two separate candidates', () => {
  const found = findVectorArtwork([
    ellipse(40, 40, 50, 50),
    path(45, 50, 30, 30, '#fff'),
    ellipse(400, 600, 50, 50),
    path(405, 610, 30, 30, '#fff'),
  ], PAGE);
  assert.equal(found.length, 2);
});

// ─── page furniture that must NOT be reported ─────────────────────────────────

test('a hairline rule is not artwork', () => {
  assert.deepEqual(findVectorArtwork([rect(50, 700, 495, 1, '#b3b3b3')], PAGE), []);
});

test('a table grid of aligned rectangles is not artwork', () => {
  // The most convincing false positive there is: twenty perfectly aligned
  // shapes, adjacent, forming one tidy cluster.
  const nodes: PdfNode[] = [];
  for (let i = 0; i < 5; i++) nodes.push(rect(50, 400 + i * 30, 495, 0.8, '#999999'));
  for (let i = 0; i < 4; i++) nodes.push(rect(50 + i * 165, 400, 0.8, 120, '#999999'));
  assert.deepEqual(findVectorArtwork(nodes, PAGE), []);
});

test('a full-page background panel is not artwork', () => {
  const found = findVectorArtwork([
    rect(0, 0, 595, 842, '#f0f0f0'),
    rect(0, 0, 595, 842, '#eeeeee'),
  ], PAGE);
  assert.deepEqual(found, []);
});

test('a full-bleed ground does not glue the page into one refused cluster', () => {
  // Page 1 of a real Google Slides export (SUSE deck, 2026-09-02): the slide's
  // ground, the wordmark and the mascot side by side, and the black placeholder
  // panels the exporter leaves behind. The ground overlaps everything, so with it
  // in the pool the whole slide was one cluster - refused as a background, logo
  // and all. The ground and the panels are furniture; the two curved paths are
  // the mark.
  const found = findVectorArtwork([
    rect(0, 0, 720, 405, '#07443b', 'g2'),
    path(109, 38, 90, 22, '#ffffff', true, 'g2'),
    path(43, 37, 56, 28, '#30ba78', true, 'g2'),
    rect(434, 65, 286, 340, '#000000', 'g9'),
    rect(33, 86, 376, 162, '#000000', 'g2'),
    rect(35, 261, 373, 108, '#000000', 'g2'),
  ], { width: 720, height: 405 });
  assert.equal(found.length, 1, 'the logo, and only the logo');
  assert.deepEqual(found[0]!.indices, [1, 2], 'the wordmark and the mascot, in paint order');
  assert.equal(found[0]!.rect.x, 43);
  assert.match(found[0]!.reason, /curved/);
});

test('a page-wide header bar stays out of the pool too', () => {
  // A 671pt bar across a 720pt page sits 36pt above a diagram; it must neither
  // become a member of the diagram's mark nor stretch its crop to the page width.
  const found = findVectorArtwork([
    rect(0, 0, 720, 405, '#ffffff'),
    rect(25, 14, 671, 45, '#000000'),
    path(75, 95, 59, 47, '#42d29f'),
    path(31, 100, 56, 45, '#30ba78'),
    path(96, 103, 39, 66, '#83e1be'),
  ], { width: 720, height: 405 });
  assert.equal(found.length, 1);
  assert.deepEqual(found[0]!.indices, [2, 3, 4]);
  assert.ok(found[0]!.rect.w < 200, `cropped to the diagram, not the bar: ${found[0]!.rect.w}`);
});

test('a wide banner bar is rejected on aspect ratio', () => {
  const found = findVectorArtwork([
    rect(20, 100, 555, 20, '#123456'),
    rect(20, 100, 555, 20, '#654321'),
  ], PAGE);
  assert.deepEqual(found, []);
});

test('a single shape is never artwork, however pretty', () => {
  assert.deepEqual(findVectorArtwork([ellipse(60, 60, 80, 80)], PAGE), []);
});

test('two plain rectangles in two colours stay furniture', () => {
  // A callout panel with an accent stripe - extremely common, not a logo.
  const found = findVectorArtwork([
    rect(50, 200, 300, 90, '#eeeeee'),
    rect(50, 200, 4, 90, '#0d6640'),
  ], PAGE);
  assert.deepEqual(found, []);
});

// ─── the escape hatches ───────────────────────────────────────────────────────

test('three or more colours of rectangle DO count as a mark', () => {
  // A flag, a bar-chart glyph, a blocky wordmark: rectangles only, but no page
  // furniture is built from three distinct fills in a compact cluster.
  const found = findVectorArtwork([
    rect(60, 60, 30, 60, '#c00'),
    rect(90, 60, 30, 60, '#fff'),
    rect(120, 60, 30, 60, '#00c'),
  ], PAGE);
  assert.equal(found.length, 1);
  assert.match(found[0]!.reason, /multi-colour/);
});

test('an ellipse counts as curvature even with no path data', () => {
  const found = findVectorArtwork([ellipse(60, 60, 40, 40), rect(70, 70, 20, 20, '#fff')], PAGE);
  assert.equal(found.length, 1);
});

// ─── how proximity and grouping decide the SPLIT ──────────────────────────────
// Proximity decides; a shared group may only REJOIN across a short reach. Doing
// it the other way - group first, unconditionally - means one Illustrator OCG
// layer covering the page merges every graphic on it into a single useless asset.

test('a shared group REJOINS a symbol and its wordmark set slightly apart', () => {
  // The case a group genuinely earns: one form XObject, two pieces, a small gap
  // that plain proximity would have split.
  const found = findVectorArtwork([
    path(40, 40, 40, 40, '#0d6640', true, 'g7'),
    path(110, 45, 90, 30, '#0d6640', true, 'g7'),
  ], PAGE);
  assert.equal(found.length, 1, 'a lockup should come out as one asset');
  assert.equal(found[0]!.group, 'g7');
  assert.match(found[0]!.reason, /grouped in the document/);
});

test('a shared group does NOT merge marks at opposite ends of the page', () => {
  // A page-spanning OCG layer ("Layer 1") holding a header mark and a footer
  // mark. Honouring the group here produces one asset that is mostly empty space.
  const found = findVectorArtwork([
    path(40, 40, 40, 40, '#0d6640', true, 'layer1'),
    path(60, 50, 20, 20, '#ffffff', true, 'layer1'),
    path(430, 700, 40, 40, '#0d6640', true, 'layer1'),
    path(450, 710, 20, 20, '#ffffff', true, 'layer1'),
  ], PAGE);
  assert.equal(found.length, 2, 'far-apart marks on one layer stay separate assets');
});

test('the clustering gap scales with the size of the shapes', () => {
  // The SAME 18pt separation, read two ways. Between 90pt shapes it is an
  // internal gap inside one monogram; between 10pt shapes it is the space
  // between two distinct icons.
  const big = findVectorArtwork([
    ellipse(60, 60, 90, 90),
    path(168, 60, 90, 90, '#e6991a'),          // 18pt after the ellipse ends
  ], PAGE);
  assert.equal(big.length, 1, 'big shapes tolerate a proportionate internal gap');

  // Two icons, each of two touching shapes, 18pt apart.
  const small = findVectorArtwork([
    ellipse(60, 60, 10, 10), path(70, 60, 10, 10, '#e6991a'),
    ellipse(98, 60, 10, 10), path(108, 60, 10, 10, '#e6991a'),
  ], PAGE);
  assert.equal(small.length, 2, 'small shapes at the same separation are separate marks');
});

test('artwork with NO group is still found - grouping is a hint, not a requirement', () => {
  // Verified against a real generated PDF: paths drawn straight onto the page
  // carry no group at all, so a group-only rule would find nothing.
  const found = findVectorArtwork([
    path(60, 60, 40, 40, '#0d6640'),
    path(70, 70, 20, 20, '#ffffff'),
  ], PAGE);
  assert.equal(found.length, 1);
  assert.equal(found[0]!.group, undefined);
});

// ─── boundaries ───────────────────────────────────────────────────────────────

test('text is never part of a mark', () => {
  const found = findVectorArtwork([
    ellipse(60, 60, 40, 40),
    path(70, 70, 20, 20, '#fff'),
    { kind: 'text', x: 62, y: 62, w: 40, h: 12, rot: 0, text: 'ACME', fontSize: 10 },
  ], PAGE);
  assert.equal(found.length, 1);
  assert.equal(found[0]!.indices.length, 2, 'the text run must not join the mark');
});

test('a raster image is left to the images pass', () => {
  const found = findVectorArtwork([
    { kind: 'image', x: 60, y: 60, w: 100, h: 100, rot: 0, _imageXObject: 'im0' },
    { kind: 'image', x: 60, y: 60, w: 100, h: 100, rot: 0, _imageXObject: 'im1' },
  ], PAGE);
  assert.deepEqual(found, []);
});

test('marks come back biggest first', () => {
  const found = findVectorArtwork([
    ellipse(40, 40, 30, 30), path(45, 45, 15, 15, '#fff'),
    ellipse(300, 300, 90, 90), path(310, 310, 50, 50, '#fff'),
  ], PAGE);
  assert.equal(found.length, 2);
  assert.ok(found[0]!.rect.w > found[1]!.rect.w, 'largest mark should lead');
});

test('degenerate geometry yields nothing rather than throwing', () => {
  const found = findVectorArtwork([
    { kind: 'box', x: NaN, y: NaN, w: NaN, h: NaN, rot: 0, fill: '#000' },
    { kind: 'box', x: 0, y: 0, w: 0, h: 0, rot: 0, fill: '#000' },
  ], PAGE);
  assert.deepEqual(found, []);
});

test('an empty page yields nothing', () => {
  assert.deepEqual(findVectorArtwork([], PAGE), []);
  assert.deepEqual(findVectorArtwork([], {}), []);
});

test('the direct-call cap bounds input visits, including non-vector nodes', () => {
  const nodes: PdfNode[] = Array.from({ length: PDF_ARTWORK_MAX_NODES }, (_, i) => ({
    kind: 'text', x: 0, y: i, w: 1, h: 1, rot: 0, text: 'x',
  }));
  nodes.push(ellipse(60, 60, 40, 40), path(70, 70, 20, 20, '#fff'));
  assert.deepEqual(findVectorArtwork(nodes, PAGE), [], 'nodes beyond the interpreter-sized prefix are not visited');
});

// ─── kinds and scores (plan 380) ──────────────────────────────────────────────
// Every cluster the finder accepts is still listed, now with what it is. Only a
// `logo` belongs with the logos; the rest go with the drawings.

/** A line of live text, its top at `y`, in the interpreter's node shape. */
function words(x: number, y: number, text: string, size = 11): PdfNode {
  return { kind: 'text', x, y, w: text.length * size * 0.5, h: size * 1.2, rot: 0, text, fontSize: size };
}

/** One outlined letter: a closed curve `w` wide and `h` tall. */
function letter(x: number, y: number, w: number, h = 10, fill = '#1a1a1a'): PdfNode {
  return path(x, y, w, h, fill, true);
}

test('a curved mark standing alone is a logo, with a score and the reason', () => {
  const [mark] = findVectorArtwork([ellipse(60, 60, 60, 60), path(75, 74, 30, 36, '#ffffff')], PAGE);
  assert.equal(mark!.kind, 'logo');
  assert.equal(mark!.score, 0.75);
  assert.equal(mark!.why, 'curved shapes');
  assert.equal(mark!.touchesText, false);
});

test('rectangles only are a table, and a table never goes with the logos', () => {
  const [mark] = findVectorArtwork([
    rect(60, 60, 30, 20, '#c00'), rect(90, 60, 30, 20, '#fff'), rect(120, 60, 30, 20, '#00c'),
    rect(60, 80, 30, 20, '#00c'), rect(90, 80, 30, 20, '#c00'), rect(120, 80, 30, 20, '#fff'),
  ], PAGE);
  assert.equal(mark!.kind, 'table');
  assert.match(mark!.why, /rectangles only/);
});

test('rows of small outlines in one colour are outlined text, not a logo', () => {
  const nodes: PdfNode[] = [];
  for (let row = 0; row < 3; row++) {
    let x = 60;
    for (let g = 0; g < 14; g++) { const w = 3 + (g * 7) % 5; nodes.push(letter(x, 300 + row * 14, w)); x += w + 2; }
  }
  const [mark] = findVectorArtwork(nodes, PAGE);
  assert.equal(mark!.kind, 'outlined-text');
  assert.equal(mark!.why, 'rows of outlined letters in one colour');
});

test('a grid of identical dots is not outlined text: letters vary in width', () => {
  const nodes: PdfNode[] = [];
  for (let row = 0; row < 3; row++) for (let c = 0; c < 6; c++) nodes.push(letter(60 + c * 8, 300 + row * 9, 5, 5));
  const [mark] = findVectorArtwork(nodes, PAGE);
  assert.notEqual(mark!.kind, 'outlined-text');
});

test('three bars of one colour are not outlined text: a row needs letters', () => {
  const [mark] = findVectorArtwork([
    path(60, 60, 60, 10, '#0d6640'), path(60, 75, 60, 10, '#0d6640'), path(60, 90, 60, 10, '#0d6640'),
  ], PAGE);
  assert.equal(mark!.kind, 'logo');
});

test('one large shape with a sentence set inside it is a panel', () => {
  const [mark] = findVectorArtwork([
    path(50, 400, 300, 120, '#eef4f8'),           // the rounded panel
    ellipse(64, 414, 20, 20, '#0b3d5c'),          // its icon
    words(96, 420, 'Call Harbour Shire Water before you dig near a main.'),
  ], PAGE);
  assert.equal(mark!.kind, 'panel');
  assert.equal(mark!.why, 'one large shape around text');
});

test('a mark body text runs into loses score and becomes a drawing', () => {
  const nodes: PdfNode[] = [
    ellipse(60, 60, 60, 60), path(75, 74, 30, 36, '#ffffff'),
    words(40, 122, 'The shire keeps its rivers clean and its taps running.'),
  ];
  for (let i = 0; i < 6; i++) nodes.push(words(200, 300 + i * 14, 'Body text in the commonest size on the page.'));
  const [mark] = findVectorArtwork(nodes, PAGE);
  assert.equal(mark!.touchesText, true);
  assert.equal(mark!.score, 0.45);
  assert.equal(mark!.kind, 'drawing');
  assert.equal(mark!.why, 'curved shapes, touching body text');
});

test('a caption in another size near a mark is not body text', () => {
  const nodes: PdfNode[] = [ellipse(60, 60, 60, 60), path(75, 74, 30, 36, '#ffffff'), words(40, 122, 'The primary mark, full colour', 7)];
  for (let i = 0; i < 6; i++) nodes.push(words(200, 300 + i * 14, 'Body text in the commonest size on the page.'));
  const [mark] = findVectorArtwork(nodes, PAGE);
  assert.equal(mark!.touchesText, false);
  assert.equal(mark!.kind, 'logo');
});

test('repeats add to the score; three pages make a logo of a drawing, and of nothing else', () => {
  const table = { kind: 'table' as const, score: 0.6, why: 'rectangles only, in a multi-colour arrangement' };
  assert.deepEqual(settleArtwork(table, 1), { kind: 'table', score: 0.6, why: table.why });
  assert.deepEqual(settleArtwork(table, 2), { kind: 'table', score: 0.7, why: `${table.why}, on 2 pages` });
  assert.deepEqual(settleArtwork(table, 3), { kind: 'table', score: 0.8, why: `${table.why}, on 3 pages` }, 'a repeated table stays a table');
  assert.equal(settleArtwork(table, 14).score, 0.9, 'repeats add at most three steps');
  const lines = { kind: 'outlined-text' as const, score: 0.75, why: 'rows of outlined letters in one colour' };
  assert.equal(settleArtwork(lines, 40).kind, 'outlined-text', 'a repeated header set in outlines stays outlined text');
  const drawing = { kind: 'drawing' as const, score: 0.15, why: 'curved shapes, touching body text' };
  assert.equal(settleArtwork(drawing, 2).kind, 'drawing');
  assert.deepEqual(settleArtwork(drawing, 3), { kind: 'logo', score: 0.35, why: `${drawing.why}, on 3 pages` }, 'three pages make a drawing a logo');
  assert.equal(settleArtwork({ ...drawing, score: 0.45 }, 2).kind, 'logo', 'one repeat lifts a drawing over the score line');
  const panel = { kind: 'panel' as const, score: 0.75, why: 'one large shape around text' };
  assert.equal(settleArtwork(panel, 20).kind, 'panel', 'a repeated panel is still a panel');
  assert.equal(settleArtwork(drawing, Number.NaN).kind, 'drawing');
  assert.ok(ARTWORK_KINDS.includes(settleArtwork(drawing, 5).kind));
});

// ─── clean marks (plan 380) ───────────────────────────────────────────────────

test('a clean mark draws its members, shapes inside its box and text anchored inside', () => {
  const nodes: PdfNode[] = [
    rect(0, 0, 595, 842, '#0b3d5c'),                       // 0: the page rectangle
    ellipse(60, 60, 60, 60, '#ffffff'),                    // 1: member
    path(75, 74, 30, 36, '#ffffff'),                       // 2: member
    words(70, 100, 'TM', 4),                               // 3: anchored inside
    words(130, 70, 'Harbour Shire Water keeps the rivers clean.'),   // 4: beside, outside
    words(20, 118, 'A caption that runs into the box', 7), // 5: reaches into the box, anchored outside
  ];
  const [art] = findVectorArtwork(nodes, PAGE);
  const clean = cleanMarkNodes(nodes, art!, { x: 58, y: 58, w: 64, h: 64 });
  assert.deepEqual(clean.draw, [1, 2, 3]);
  assert.equal(clean.ground, '#0b3d5c', 'the colour under the mark is reported');
  assert.deepEqual(clean.dropped, { text: 1, background: 1, pictures: 0 });
  assert.equal(clean.pictures, 0);
});

test('a picture under a mark is left out and leaves the ground unknown; one inside is kept', () => {
  const nodes: PdfNode[] = [
    { kind: 'image', x: 0, y: 0, w: 595, h: 842, rot: 0, _imageXObject: 'photo' },
    ellipse(60, 60, 60, 60), path(75, 74, 30, 36, '#ffffff'),
    { kind: 'image', x: 80, y: 80, w: 10, h: 10, rot: 0, _imageXObject: 'inset' },
  ];
  const [art] = findVectorArtwork(nodes, PAGE);
  const clean = cleanMarkNodes(nodes, art!, { x: 58, y: 58, w: 64, h: 64 });
  assert.deepEqual(clean.draw, [1, 2, 3]);
  assert.equal(clean.ground, undefined);
  assert.deepEqual(clean.dropped, { text: 0, background: 0, pictures: 1 });
  assert.equal(clean.pictures, 1, 'a picture kept inside the mark is counted, so a caller can say so');
});

test('a tinted member keeps its opacity, and a translucent shape under the mark is no ground', () => {
  const tinted: PdfNode = { ...path(75, 74, 30, 36, '#ffffff'), opacity: 40 };
  const nodes: PdfNode[] = [{ ...rect(0, 0, 595, 842, '#0b3d5c'), opacity: 50 }, ellipse(60, 60, 60, 60, '#ffffff'), tinted];
  const [art] = findVectorArtwork(nodes, PAGE);
  const clean = cleanMarkNodes(nodes, art!, { x: 58, y: 58, w: 64, h: 64 });
  assert.deepEqual(clean.draw, [1, 2]);
  assert.equal(nodes[clean.draw[1]!]!.opacity, 40);
  assert.equal(clean.ground, undefined);
});

test('the clean-mark choice never throws on malformed nodes', () => {
  const nodes = [null, { kind: 'text', x: NaN, y: 0, w: 1, h: 1, rot: 0, text: 'x' }, ellipse(60, 60, 40, 40), path(70, 70, 20, 20, '#fff')] as unknown as PdfNode[];
  const clean = cleanMarkNodes(nodes, { indices: [2, 3], rect: { x: 60, y: 60, w: 40, h: 40 } }, { x: 58, y: 58, w: 44, h: 44 });
  assert.deepEqual(clean.draw, [2, 3]);
  assert.deepEqual(cleanMarkNodes(nodes, { indices: [], rect: { x: 0, y: 0, w: 1, h: 1 } }, { x: 0, y: 0, w: 1, h: 1 }).draw, []);
});

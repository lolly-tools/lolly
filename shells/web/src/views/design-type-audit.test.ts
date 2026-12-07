// SPDX-License-Identifier: MPL-2.0

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { inspectDesignV1 } from '@lolly-tools/core/design-v1';
import { auditMountedDesign } from './design-mounted-audit.ts';
import { mountedDesignFindingMessage } from './design-audit-copy.ts';
import type { MountedLineOutline, MountedTextLine } from './design-type-audit.ts';

const dom = new JSDOM('<!doctype html><html><body></body></html>');
globalThis.window = dom.window as unknown as Window & typeof globalThis;
globalThis.document = dom.window.document;
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);

interface Spec {
  id: string;
  name: string;
  text: string;
  size: number;
  /** Box left and top in px. */
  x: number;
  y: number;
}

const rectOf = (left: number, top: number, width: number, height: number) => ({
  left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}),
});

function mounted(specs: Spec[]): { canvas: HTMLElement; report: ReturnType<typeof inspectDesignV1> } {
  document.body.innerHTML = `<div id="canvas" style="background-color:rgb(255, 255, 255)">${specs.map((spec) =>
    `<div class="lolly-box" data-box-id="${spec.id}"><div class="lolly-box-text" style="color:rgb(0, 0, 0);font-family:'SUSE';font-weight:400;font-size:${spec.size}px;font-style:normal;text-align:left">${spec.text}</div></div>`).join('')}</div>`;
  const canvas = document.getElementById('canvas')!;
  canvas.getBoundingClientRect = () => rectOf(0, 0, 1600, 800);
  for (const spec of specs) {
    const box = canvas.querySelector<HTMLElement>(`[data-box-id="${spec.id}"]`)!;
    box.getBoundingClientRect = () => rectOf(spec.x, spec.y, 800, 200);
    box.querySelector<HTMLElement>('.lolly-box-text')!.getBoundingClientRect = () => rectOf(spec.x, spec.y, 800, 200);
  }
  return {
    canvas,
    report: inspectDesignV1(specs.map((spec) => ({ id: spec.id, kind: 'text', name: spec.name, text: spec.text, x: spec.x, y: spec.y, w: 800, h: 200 }))),
  };
}

/** One line per layer, drawn at the box's corner, baseline one font size down. */
const linesOf = (specs: Spec[]) => (text: HTMLElement): MountedTextLine[] => {
  const spec = specs.find((entry) => entry.id === text.parentElement!.dataset.boxId)!;
  return [{
    text: spec.text, rect: rectOf(spec.x, spec.y, 600, spec.size * 1.2), baseline: spec.size,
    fontFamily: 'SUSE', fontWeight: '400', fontStyle: 'normal', fontSize: spec.size,
    letterSpacing: 'normal', fontFeatureSettings: 'normal', at: text,
  }];
};

const bar = (x: number, height: number, width = 20): string => `M${x} 0L${x} ${-height}L${x + width} ${-height}L${x + width} 0Z`;

/** Bars as glyphs: `bearing` before the first, then the given gaps between 20 px bars. */
function barOutline(text: string, bearing: number, gaps: number[], height: number): MountedLineOutline {
  let x = bearing;
  const glyphs = [...text].map((char, index) => {
    if (index > 0) x += 20 + (gaps[index - 1] ?? 10);
    return { text: char, d: bar(x, height) };
  });
  return { d: glyphs.map((glyph) => glyph.d).join(''), glyphs };
}

test('display type: two headlines on one box edge whose letters start apart', async () => {
  const specs: Spec[] = [
    { id: 'title', name: 'Title', text: 'HELLO', size: 100, x: 40, y: 40 },
    { id: 'sub', name: 'Subtitle', text: 'WORLD', size: 60, x: 40, y: 300 },
  ];
  const { canvas, report } = mounted(specs);
  const audit = await auditMountedDesign(canvas, report, {
    linesOf: linesOf(specs),
    outlineText: async (line) => barOutline(line.text, line.fontSize === 100 ? 9 : 3, [], line.fontSize * 0.7),
  });
  assert.deepEqual(audit.checked, { overflow: 0, contrast: 2, fonts: 0, inkAlignment: 2, pairGaps: 2, smallSize: 0 });
  const [finding] = audit.findings.filter((entry) => entry.id === 'design.type.ink-misaligned');
  assert.ok(finding);
  assert.equal(finding.severity, 'info');
  assert.deepEqual(finding.evidence, { name: 'Title', other: 'Subtitle', edge: 'left', px: '6.0' });
  assert.equal(finding.layerId, 'title');
  assert.equal(
    mountedDesignFindingMessage(finding),
    '“Title” and “Subtitle” share a box edge but their letters do not line up (6.0 px).'
  );
  assert.equal(finding.message, mountedDesignFindingMessage(finding));
});

test('display type: one tight and one loose pair in a line, worded as rows', async () => {
  const specs: Spec[] = [{ id: 'title', name: 'Title', text: 'ABCDEFG', size: 96, x: 0, y: 0 }];
  const { canvas, report } = mounted(specs);
  const audit = await auditMountedDesign(canvas, report, {
    linesOf: linesOf(specs),
    outlineText: async (line) => barOutline(line.text, 0, [10, 10, 4, 10, 25, 10], 70),
  });
  const gaps = audit.findings.filter((entry) => entry.id === 'design.type.pair-gap');
  assert.deepEqual(gaps.map((entry) => entry.evidence), [
    { name: 'Title', pair: 'CD', spacing: 'tight' },
    { name: 'Title', pair: 'EF', spacing: 'loose' },
  ]);
  assert.deepEqual(gaps.map(mountedDesignFindingMessage), [
    'In “Title”, “CD” sits closer together than the rest of the line.',
    'In “Title”, “EF” sits further apart than the rest of the line.',
  ]);
  assert.equal(audit.checked.pairGaps, 1);
});

test('display type: small text, a failed outline and no sources are all skipped quietly', async () => {
  const specs: Spec[] = [
    { id: 'a', name: 'A', text: 'ABCDEFG', size: 24, x: 0, y: 0 },
    { id: 'b', name: 'B', text: 'ABCDEFG', size: 96, x: 0, y: 300 },
  ];
  const { canvas, report } = mounted(specs);
  let asked = 0;
  const audit = await auditMountedDesign(canvas, report, {
    linesOf: linesOf(specs),
    outlineText: async () => {
      asked++;
      throw new Error('no font');
    },
  });
  assert.equal(asked, 1, 'only the display-size line is outlined');
  assert.deepEqual(audit.findings.filter((entry) => entry.id.startsWith('design.type.')), []);
  assert.deepEqual([audit.checked.inkAlignment, audit.checked.pairGaps, audit.checked.smallSize], [0, 0, 0]);
  const plain = await auditMountedDesign(canvas, report, {});
  assert.deepEqual(plain.findings.filter((entry) => entry.id.startsWith('design.type.')), []);
});

/** A white 1600 by 800 picture with black strokes of `stroke` px every 40 px in the title's line box. */
function picture(stroke: number, spec: Spec): { image: { width: number; height: number; data: Uint8ClampedArray }; rect: ReturnType<typeof rectOf> } {
  const width = 1600, height = 800;
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (let y = spec.y; y < spec.y + spec.size * 1.2; y++) {
    for (let x = spec.x; x < spec.x + 600; x++) {
      if ((x - spec.x) % 40 >= stroke) continue;
      const at = (y * width + x) * 4;
      data[at] = data[at + 1] = data[at + 2] = 0;
    }
  }
  return { image: { width, height, data }, rect: rectOf(0, 0, 1600, 800) };
}

test('display type: a hairline title is hard to read at thumbnail size and a strong one is not', async () => {
  const specs: Spec[] = [
    { id: 'title', name: 'Title', text: 'HELLO', size: 160, x: 200, y: 300 },
    { id: 'note', name: 'Note', text: 'small print', size: 20, x: 200, y: 600 },
  ];
  const { canvas, report } = mounted(specs);
  const hairline = await auditMountedDesign(canvas, report, {
    linesOf: linesOf(specs),
    outlineText: async (line) => ({ d: bar(0, 400, 2), glyphs: [{ text: line.text, d: bar(0, 400, 2) }] }),
    readPixels: async () => picture(2, specs[0]!),
  });
  const [finding] = hairline.findings.filter((entry) => entry.id === 'design.type.small-size');
  assert.ok(finding);
  assert.equal(finding.severity, 'info');
  assert.equal(finding.layerId, 'title');
  assert.equal(finding.evidence.name, 'Title');
  assert.ok(Number(finding.evidence.ratio) < 3);
  assert.equal(finding.evidence.stroke, '0.2');
  assert.equal(mountedDesignFindingMessage(finding), '“Title” is hard to read at thumbnail size.');
  assert.equal(hairline.checked.smallSize, 1);

  const strong = await auditMountedDesign(canvas, report, {
    linesOf: linesOf(specs),
    outlineText: async (line) => ({ d: bar(0, 400, 20), glyphs: [{ text: line.text, d: bar(0, 400, 20) }] }),
    readPixels: async () => picture(20, specs[0]!),
  });
  assert.deepEqual(strong.findings.filter((entry) => entry.id === 'design.type.small-size'), []);
  assert.equal(strong.checked.smallSize, 1);

  // With no outline the stroke is estimated from the size and weight: 160 px at 400 is 12.8 px.
  const estimated = await auditMountedDesign(canvas, report, { linesOf: linesOf(specs), readPixels: async () => picture(20, specs[0]!) });
  assert.deepEqual(estimated.findings.filter((entry) => entry.id === 'design.type.small-size'), []);
  // A reader that fails skips the check and keeps the rest of the audit.
  const failed = await auditMountedDesign(canvas, report, { linesOf: linesOf(specs), readPixels: async () => { throw new Error('no picture'); } });
  assert.equal(failed.checked.smallSize, 0);
  assert.equal(failed.checked.contrast, 2);
});

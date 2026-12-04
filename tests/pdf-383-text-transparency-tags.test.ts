// SPDX-License-Identifier: MPL-2.0
/**
 * Plan 383 milestones M3, M6, M7 and M8 verification:
 * - M3: One text mode (`textModeFor`, `_text=live`/`outline`, `exportUrl`, runtime default)
 * - M6: Words in every PDF (invisible ActualText via embedded Type 3 font, pdftotext, determinism)
 * - M7: Transparency groups (vector Form XObject + ExtGState, no rasterization for standard blend/opacity)
 * - M8: PDF structure tree tags (pdf-a11y readback passes tagged-pdf, primary-language, title, tagged-content; pdfinfo Tagged: yes)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import {
  buildDesignPdfStructure,
  createTextReport,
  parseUrlState,
  planPdfStructure,
  summarisePdfAccessibility,
  textModeFor,
} from '../engine/src/index.ts';
import { designDrawPdf } from '../engine/src/design-draw-pdf.ts';
import type { DesignDrawPage } from '../engine/src/design-draw.ts';
import { createPdfDoc } from '../shells/web/src/bridge/export-pdf-doc.ts';
import { checkPdfAccessibility } from '../packages/node-shell/src/pdf-a11y-node.ts';
import { usedFontsEmbedded } from '../packages/node-shell/src/pdfx.ts';
import { exportUrl } from '../packages/node-shell/src/webshell-render.ts';

function runTool(cmd: string, bytes: Uint8Array, extraArgs: string[] = []): string {
  const dir = mkdtempSync(join(tmpdir(), 'lolly-383-'));
  const file = join(dir, 'sample.pdf');
  try {
    writeFileSync(file, bytes);
    return execFileSync(cmd, [...extraArgs, file, ...(cmd === 'pdftotext' ? ['-'] : [])], { encoding: 'utf8' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function sampleDesignPage(): DesignDrawPage {
  return {
    version: 0,
    findings: [],
    width: 400,
    height: 300,
    background: '#ffffff',
    ops: [
      {
        op: 'shape',
        id: 'bg-card',
        box: { x: 20, y: 20, w: 360, h: 260 },
        shape: { kind: 'rect', radius: 12 },
        fills: [{ kind: 'color', color: '#f4f6f8', opacity: 100 }],
        opacity: 100,
      },
      {
        op: 'shape',
        id: 'headline',
        box: { x: 40, y: 40, w: 320, h: 80 },
        shape: { kind: 'rect', radius: 0 },
        fills: [],
        opacity: 100,
        words: {
          spec: { text: 'Open day, 14 March\nHarbour Shire café', font: 'sans', size: 22 } as any,
          align: 'left',
          ink: '#111111',
          inkOpacity: 100,
          layout: {
            version: 0,
            font: { token: 'sans', family: 'Northwind Sans', weight: 700, italic: false, file: '/fonts/northwind.ttf' },
            faces: [{ token: 'sans', family: 'Northwind Sans', weight: 700, italic: false, file: '/fonts/northwind.ttf' }],
            size: 22,
            weight: 700,
            lineHeight: 1.25,
            lineBox: 27.5,
            ascent: 20,
            descent: 5,
            lines: [
              {
                text: 'Open day, 14 March',
                x: 0,
                baseline: 24,
                width: 180,
                runs: [{ text: 'Open day, 14 March', x: 0, width: 180, face: { token: 'sans', family: 'Northwind Sans', weight: 700, italic: false, file: '/fonts/northwind.ttf' } }],
              },
              {
                text: 'Harbour Shire café',
                x: 0,
                baseline: 54,
                width: 210,
                runs: [{ text: 'Harbour Shire café', x: 0, width: 210, face: { token: 'sans', family: 'Northwind Sans', weight: 400, italic: false, file: '/fonts/northwind.ttf' } }],
              },
            ],
            box: { width: 320, height: 80 },
            content: { width: 210, height: 60 },
            overflow: false,
            clipped: false,
          } as any,
          outlines: [
            ['M 0 0 L 10 0 L 10 -14 L 0 -14 Z'],
            ['M 0 0 L 8 0 L 8 -10 L 0 -10 Z'],
          ],
        },
      },
      {
        op: 'shape',
        id: 'translucent-badge',
        box: { x: 40, y: 140, w: 120, h: 80 },
        shape: { kind: 'rect', radius: 8 },
        fills: [{ kind: 'color', color: '#0055aa', opacity: 100 }],
        opacity: 16,
      },
    ],
  };
}

// ─── M3: One text mode ───────────────────────────────────────────────────────

test('M3: textModeFor resolves every format and request consistently', () => {
  assert.deepEqual(textModeFor('svg'), { mode: 'outline', outline: true });
  assert.deepEqual(textModeFor('svg', 'outline'), { mode: 'outline', outline: true });
  assert.deepEqual(textModeFor('svg', 'live'), { mode: 'live', outline: false });
  assert.deepEqual(textModeFor('pdf'), { mode: 'embed', outline: false });
  assert.deepEqual(textModeFor('pdf', 'live'), { mode: 'embed', outline: false });
  assert.deepEqual(textModeFor('pdf', 'outline'), { mode: 'outline', outline: true });
  assert.deepEqual(textModeFor('pdf-cmyk', null, true), { mode: 'outline', outline: true });
  assert.deepEqual(textModeFor('emf'), { mode: 'live', outline: false });
  assert.deepEqual(textModeFor('emf', 'outline'), { mode: 'outline', outline: true });
  const refused = textModeFor('eps', 'live');
  assert.equal(refused.outline, true);
  assert.ok(refused.refused?.includes('--text=live'));
});

test('M3: _text=outline and _text=live parse and forward to web shell URL', () => {
  const manifest = { id: 'sample', name: 'Sample', version: '1.0.0', engineVersion: '^1.0.0', status: 'official' as const, render: { width: 400, height: 300, formats: ['svg', 'pdf'] }, inputs: [] };
  assert.equal(parseUrlState('_text=outline', manifest).text, 'outline');
  assert.equal(parseUrlState('_text=live', manifest).text, 'live');
  const uOutline = exportUrl('http://localhost:5173', 'design', '', 'svg', { text: 'outline' });
  const uLive = exportUrl('http://localhost:5173', 'design', '', 'svg', { text: 'live' });
  assert.ok(uOutline.includes('_text=outline'), uOutline);
  assert.ok(uLive.includes('_text=live'), uLive);
});

// ─── M6: Words in every PDF ──────────────────────────────────────────────────

test('M6: designDrawPdf emits deterministic invisible ActualText extracted by pdftotext', () => {
  const page = sampleDesignPage();
  const report = createTextReport('outline');
  const bytes1 = designDrawPdf([{ page, pictures: new Map(), size: { w: 300, h: 225 } }], { title: 'Open day', lang: 'en-AU' }, report);
  const bytes2 = designDrawPdf([{ page, pictures: new Map(), size: { w: 300, h: 225 } }], { title: 'Open day', lang: 'en-AU' });

  assert.deepEqual(bytes1, bytes2, 'same input must produce identical PDF bytes');
  assert.equal(report.report().hiddenText, true);

  const extracted = runTool('pdftotext', bytes1);
  assert.ok(extracted.includes('Open day, 14 March'), `missing headline in pdftotext: ${JSON.stringify(extracted)}`);
  assert.ok(extracted.includes('Harbour Shire café'), `missing Unicode run in pdftotext: ${JSON.stringify(extracted)}`);

  // Opt-out via hiddenText: false omits hidden words.
  const noHiddenReport = createTextReport('outline');
  const noHiddenBytes = designDrawPdf([{ page, pictures: new Map(), size: { w: 300, h: 225 } }], { title: 'Open day', hiddenText: false }, noHiddenReport);
  assert.equal(noHiddenReport.report().hiddenText, false);
  const emptyExtracted = runTool('pdftotext', noHiddenBytes).trim();
  assert.equal(emptyExtracted, '', 'hiddenText: false should leave no extracted words');
});

test('M6: createPdfDoc hiddenText extracts via pdftotext and stays PDF/X-4 embedded-font safe', async () => {
  const pdf = await createPdfDoc({ format: [300, 200] });
  pdf.setFillColor(20, 20, 20);
  pdf.rect(20, 30, 120, 18, 'F');
  pdf.hiddenText('Northwind quarterly report', 20, 44, 120, 16);
  const bytes = new Uint8Array(await pdf.output('arraybuffer') as ArrayBuffer);

  const extracted = runTool('pdftotext', bytes);
  assert.ok(extracted.includes('Northwind quarterly report'), `pdftotext output: ${JSON.stringify(extracted)}`);

  const lib = await import('pdf-lib');
  const loaded = await lib.PDFDocument.load(bytes);
  assert.equal(usedFontsEmbedded(loaded, lib), true, 'Type 3 hidden font must pass PDF/X embedded-font check');
});

// ─── M7: Transparency groups ─────────────────────────────────────────────────

test('M7: createPdfDoc emits isolated vector transparency group without rasterizing', async () => {
  const pdf = await createPdfDoc({ format: [300, 200] });
  pdf.setFillColor(240, 240, 240);
  pdf.rect(0, 0, 300, 200, 'F');
  pdf.beginGroup();
  pdf.setFillColor(255, 255, 255);
  pdf.rect(40, 40, 100, 100, 'F');
  const grp = pdf.endGroup([0, 0, 300, 200]);
  pdf.paintGroup(grp, 0.16, undefined, null);
  const bytes = new Uint8Array(await pdf.output('arraybuffer') as ArrayBuffer);
  const text = Buffer.from(bytes).toString('latin1');
  assert.ok(text.includes('/S /Transparency'), 'PDF must contain Transparency group');
  assert.ok(text.includes('/ca 0.16'), 'PDF must contain 0.16 fill opacity ExtGState');
  assert.ok(!text.includes('/Subtype /Image'), 'translucent vector group must not rasterize to an Image XObject');
});

// ─── M8: PDF structure tree tags ─────────────────────────────────────────────

test('M8: planPdfStructure assigns MCIDs and demotes pictures without alt text to Artifact', () => {
  const empty = planPdfStructure(null);
  assert.equal(empty.tagged, false);
  assert.ok(empty.untaggedReason);

  const plan = planPdfStructure({
    lang: 'en-AU',
    title: 'Open day',
    pages: [{
      items: [
        { layer: 'headline', tag: 'P', text: 'Open day, 14 March' },
        { layer: 'photo', tag: 'Figure', alt: 'Two people at a market stall' },
        { layer: 'decor-photo', tag: 'Figure' },
        { layer: 'wave', tag: 'Artifact' },
      ],
    }],
  });
  assert.equal(plan.tagged, true);
  assert.equal(plan.pages[0]!.items.length, 2);
  assert.equal(plan.pages[0]!.items[0]!.mcid, 0);
  assert.equal(plan.pages[0]!.items[1]!.mcid, 1);
  assert.equal(plan.pages[0]!.byLayer.get('decor-photo'), 'Artifact');
  assert.equal(plan.pages[0]!.byLayer.get('wave'), 'Artifact');
});

test('M8: designDrawPdf tagged PDF passes pdf-a11y readback and pdfinfo Tagged: yes', async () => {
  const page = sampleDesignPage();
  const structure = buildDesignPdfStructure([page], { lang: 'en-AU', title: 'Open day' });
  const report = createTextReport('outline');
  const bytes = designDrawPdf(
    [{ page, pictures: new Map(), size: { w: 300, h: 225 } }],
    { title: 'Open day', lang: 'en-AU', structure },
    report,
  );
  assert.equal(report.report().tagged, true);

  const info = runTool('pdfinfo', bytes);
  assert.match(info, /Tagged:\s+yes/i, `pdfinfo did not report Tagged: yes:\n${info}`);

  const raw = await checkPdfAccessibility(bytes);
  const summary = summarisePdfAccessibility(raw);
  const byId = new Map(summary.rows.map((r) => [r.id, r]));
  for (const id of ['tagged-pdf', 'primary-language', 'title', 'tagged-content']) {
    const row = byId.get(id);
    assert.equal(row?.outcome, 'pass', `${id} expected pass, got ${row?.outcome}: ${JSON.stringify(row?.notes)}`);
  }

  // Untagged export records the reason in the text report.
  const untaggedReport = createTextReport('outline');
  designDrawPdf([{ page, pictures: new Map(), size: { w: 300, h: 225 } }], { structure: false }, untaggedReport);
  assert.equal(untaggedReport.report().tagged, false);
  assert.ok(untaggedReport.report().untaggedReason);
});

test('M8: createPdfDoc tagged PDF passes pdf-a11y readback and pdfinfo Tagged: yes', async () => {
  const pdf = await createPdfDoc({ format: [300, 200] });
  pdf.setProperties({ title: 'Open day' });
  pdf.enableTagging({ lang: 'en-AU', title: 'Open day' });
  pdf.setFillColor(245, 245, 245);
  pdf.rect(0, 0, 300, 200, 'F');
  pdf.beginMarkedContent('P');
  pdf.setFillColor(10, 10, 10);
  pdf.rect(20, 30, 120, 18, 'F');
  pdf.hiddenText('Open day, 14 March', 20, 44, 120, 16);
  pdf.endMarkedContent();

  const bytes = new Uint8Array(await pdf.output('arraybuffer') as ArrayBuffer);
  const info = runTool('pdfinfo', bytes);
  assert.match(info, /Tagged:\s+yes/i, `pdfinfo did not report Tagged: yes:\n${info}`);

  const raw = await checkPdfAccessibility(bytes);
  const summary = summarisePdfAccessibility(raw);
  const byId = new Map(summary.rows.map((r) => [r.id, r]));
  for (const id of ['tagged-pdf', 'primary-language', 'title', 'tagged-content']) {
    const row = byId.get(id);
    assert.equal(row?.outcome, 'pass', `${id} expected pass, got ${row?.outcome}: ${JSON.stringify(row?.notes)}`);
  }
});

// SPDX-License-Identifier: MPL-2.0
/**
 * Unit tests for spreadsheet paste row expansion (`growRowsForPaste`), including
 * pasting multi-row TSV/CSV ranges across pre-added blank rows (`!row.toolId`).
 *
 * Run:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/pro/paste.test.ts
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { writeCell } from './cell-data.ts';
import { growRowsForPaste, type PasteRowShape } from './paste.ts';

const QR_MANIFEST: ToolManifest = {
  id: 'qr-code',
  name: 'QR Code',
  version: '2.7.0',
  engineVersion: '>=1.0.0',
  status: 'official',
  inputs: [
    { id: 'url', label: 'Link', type: 'url', default: '' },
    { id: 'text', label: 'Caption', type: 'text', default: 'Scan me' },
  ],
  render: {
    width: 512,
    height: 512,
    formats: ['svg', 'png', 'pdf'],
    actions: ['download'],
  },
};

const CARD_MANIFEST: ToolManifest = {
  id: 'card',
  name: 'Card',
  version: '1.0.0',
  engineVersion: '>=1.0.0',
  status: 'official',
  inputs: [
    { id: 'url', label: 'URL', type: 'url', default: 'https://lolly.tools' },
    { id: 'heading', label: 'Heading', type: 'text', default: 'Hello' },
  ],
  render: {
    width: 1200,
    height: 630,
    formats: ['png', 'webp'],
    actions: ['download'],
  },
};

function makeBlankRow(uid: string): PasteRowShape {
  return { uid, toolId: '', manifest: null, values: {} };
}

describe('shells/web/pro paste (growRowsForPaste)', () => {
  it('inherits anchor template, format, and defaults onto pre-added blank rows (!row.toolId)', () => {
    const rows: PasteRowShape[] = [
      {
        uid: 'r1',
        toolId: 'qr-code',
        manifest: QR_MANIFEST,
        format: 'svg',
        unit: 'mm',
        dpi: 300,
        values: { url: 'https://example.org/seed', text: 'Custom row 1' },
      },
      makeBlankRow('r2'),
      makeBlankRow('r3'),
      makeBlankRow('r4'),
      makeBlankRow('r5'),
    ];

    growRowsForPaste(rows, 0, 5, (count) => {
      const added = Array.from({ length: count }, (_, idx) => makeBlankRow(`extra-${idx}`));
      rows.push(...added);
      return added;
    });

    assert.equal(rows.length, 5);
    for (let i = 1; i < 5; i++) {
      const row = rows[i]!;
      assert.equal(row.toolId, 'qr-code', `row ${i + 1} inherits anchor toolId`);
      assert.equal(row.manifest, QR_MANIFEST, `row ${i + 1} inherits anchor manifest`);
      assert.equal(row.format, 'svg', `row ${i + 1} inherits anchor format`);
      assert.equal(row.unit, 'mm', `row ${i + 1} inherits anchor unit`);
      assert.equal(row.dpi, 300, `row ${i + 1} inherits anchor dpi`);
      // Pre-added blank rows get manifest defaults ('Scan me'), not Row 1's bespoke text,
      // and immediately accept writeCell() for pasted columns.
      assert.equal(row.values.text, 'Scan me');
      assert.equal(writeCell(row, 'url', `https://example.org/${i + 1}`), true);
      assert.equal(row.values.url, `https://example.org/${i + 1}`);
    }
  });

  it('seeds both pre-added blank rows and newly appended rows while preserving existing non-blank rows', () => {
    let seq = 10;
    const rows: PasteRowShape[] = [
      {
        uid: 'r1',
        toolId: 'qr-code',
        manifest: QR_MANIFEST,
        format: 'png',
        values: { url: 'https://example.org/1' },
      },
      makeBlankRow('r2'),
      {
        uid: 'r3',
        toolId: 'card',
        manifest: CARD_MANIFEST,
        format: 'webp',
        values: { heading: 'Keep my card template' },
      },
    ];

    growRowsForPaste(rows, 0, 5, (count) => {
      const added = Array.from({ length: count }, () => makeBlankRow(`r${++seq}`));
      rows.push(...added);
      return added;
    });

    assert.equal(rows.length, 5);
    // r2 was blank -> inherited qr-code
    assert.equal(rows[1]!.toolId, 'qr-code');
    assert.equal(rows[1]!.format, 'png');
    // r3 already had 'card' -> preserved untouched
    assert.equal(rows[2]!.toolId, 'card');
    assert.equal(rows[2]!.format, 'webp');
    assert.equal(rows[2]!.values.heading, 'Keep my card template');
    // r11 & r12 were newly appended -> inherited qr-code
    assert.equal(rows[3]!.toolId, 'qr-code');
    assert.equal(rows[4]!.toolId, 'qr-code');
    assert.equal(rows[4]!.values.text, 'Scan me');
  });
});

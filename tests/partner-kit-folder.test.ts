// SPDX-License-Identifier: MPL-2.0
/**
 * Plan 391 M8 tests: `lolly kit add <folder>` with compact `kit.json` (D8),
 * and `$relation` / `--relation=<id>` reading a relation or partner kit by id.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { addKit, loadGuestKitById } from '../shells/cli/src/kit.ts';
import { expandDesignAuthoringDocument, relationFromPartnerKit } from '../engine/src/index.ts';

const VALID_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><rect width="120" height="40" fill="#112233"/></svg>';
const WHITE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><rect width="120" height="40" fill="#ffffff"/></svg>';

test('M8: addKit accepts a local folder with compact kit.json and no brand page', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lolly-kit-folder-'));
  try {
    const partnerDir = join(dir, 'harbour-arts');
    const guestsDir = join(dir, 'guests');
    await mkdir(partnerDir, { recursive: true });
    await writeFile(join(partnerDir, 'mark-colour.svg'), VALID_SVG);
    await writeFile(join(partnerDir, 'mark-white.svg'), WHITE_SVG);
    await writeFile(join(partnerDir, 'kit.json'), JSON.stringify({
      id: 'harbour-arts',
      label: 'Harbour Arts Festival',
      marks: {
        light: 'mark-colour.svg',
        dark: 'mark-white.svg',
      },
      colours: [
        { role: 'primary', name: 'Harbour Coral', value: '#e25d43' },
      ],
      usage: { statement: 'Presented with Harbour Arts Festival.' },
    }));

    const kit = await addKit(partnerDir, guestsDir);
    assert.equal(kit.id, 'harbour-arts');
    assert.equal(kit.label, 'Harbour Arts Festival');
    assert.equal(kit.logos.light?.id, 'guests/harbour-arts/light');
    assert.equal(kit.logos.dark?.id, 'guests/harbour-arts/dark');
    assert.equal(kit.colours.length, 1);
    assert.equal(kit.source?.kind, 'logos');

    const loaded = await loadGuestKitById('harbour-arts', guestsDir);
    assert.ok(loaded);
    assert.equal(loaded.id, 'harbour-arts');
    assert.equal(loaded.logos.light?.id, 'guests/harbour-arts/light');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('M8: addKit accepts a direct kit.json file path and rejects traversal or scripted SVG', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lolly-kit-file-'));
  try {
    const partnerDir = join(dir, 'bay-cycling');
    const guestsDir = join(dir, 'guests');
    await mkdir(partnerDir, { recursive: true });
    await writeFile(join(partnerDir, 'logo.svg'), VALID_SVG);
    const kitPath = join(partnerDir, 'kit.json');
    await writeFile(kitPath, JSON.stringify({
      id: 'bay-cycling',
      label: 'Bay Cycling Club',
      marks: { light: 'logo.svg' },
    }));

    const kit = await addKit(kitPath, guestsDir);
    assert.equal(kit.id, 'bay-cycling');

    const badDir = join(dir, 'bad-kit');
    await mkdir(badDir, { recursive: true });
    await writeFile(join(badDir, 'kit.json'), JSON.stringify({
      id: 'bad-kit',
      label: 'Bad Kit',
      marks: { light: '../outside.svg' },
    }));
    await assert.rejects(() => addKit(badDir, guestsDir), /safe relative path/);

    const xssDir = join(dir, 'xss-kit');
    await mkdir(xssDir, { recursive: true });
    await writeFile(join(xssDir, 'bad.svg'), '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    await writeFile(join(xssDir, 'kit.json'), JSON.stringify({
      id: 'xss-kit',
      label: 'XSS Kit',
      marks: { light: 'bad.svg' },
    }));
    await assert.rejects(() => addKit(xssDir, guestsDir), /script/i);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('M8: one collaboration template expands cleanly with two different kits via $relation / relation', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'lolly-kit-collab-'));
  try {
    const guestsDir = join(dir, 'guests');
    const makePartner = async (id: string, label: string, statement: string): Promise<void> => {
      const folder = join(dir, id);
      await mkdir(folder, { recursive: true });
      await writeFile(join(folder, 'light.svg'), VALID_SVG);
      await writeFile(join(folder, 'dark.svg'), WHITE_SVG);
      await writeFile(join(folder, 'kit.json'), JSON.stringify({
        id,
        label,
        marks: { light: 'light.svg', dark: 'dark.svg' },
        usage: { statement },
      }));
      await addKit(folder, guestsDir);
    };

    await makePartner('harbour-arts', 'Harbour Arts Festival', 'In partnership with Harbour Arts Festival');
    await makePartner('bay-cycling', 'Bay Cycling Club', 'In partnership with Bay Cycling Club');

    const template = {
      $relation: 'harbour-arts',
      boxes: [
        { id: 'f1', kind: 'frame', x: 0, y: 0, w: 800, h: 600, bg: '#ffffff' },
        { id: 'title', kind: 'text', frame: 'f1', x: 40, y: 40, w: 600, h: 60, text: 'Harbour Shire Water x {relation.label}' },
        { id: 'foot', kind: 'text', frame: 'f1', x: 40, y: 520, w: 600, h: 30, text: '{relation.line}' },
        { id: 'partner-mark', kind: 'image', frame: 'f1', x: 640, y: 500, w: 120, h: 40, image: '{relation.mark.light}' },
      ],
    };

    const kitA = await loadGuestKitById('harbour-arts', guestsDir);
    const kitB = await loadGuestKitById('bay-cycling', guestsDir);
    assert.ok(kitA && kitB);
    assert.equal(relationFromPartnerKit(kitA)?.id, 'harbour-arts');

    const outA = expandDesignAuthoringDocument(template, { relationKit: kitA });
    assert.equal(outA.values.__relation, 'harbour-arts');
    assert.equal(outA.rows.find(r => r.id === 'title')?.text, 'Harbour Shire Water x Harbour Arts Festival');
    assert.equal(outA.rows.find(r => r.id === 'foot')?.text, 'In partnership with Harbour Arts Festival');
    assert.equal(outA.rows.find(r => r.id === 'partner-mark')?.image, 'guests/harbour-arts/light');

    const outB = expandDesignAuthoringDocument(template, { relation: 'bay-cycling', relationKit: kitB });
    assert.equal(outB.values.__relation, 'bay-cycling');
    assert.equal(outB.rows.find(r => r.id === 'title')?.text, 'Harbour Shire Water x Bay Cycling Club');
    assert.equal(outB.rows.find(r => r.id === 'foot')?.text, 'In partnership with Bay Cycling Club');
    assert.equal(outB.rows.find(r => r.id === 'partner-mark')?.image, 'guests/bay-cycling/light');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

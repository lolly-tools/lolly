// SPDX-License-Identifier: MPL-2.0
/**
 * The TUI's export panel must open with Content Credentials ON, reading the engine's
 * one policy rather than a default of its own.
 *
 * The panel is a SOURCE scan, not a behaviour test, because it lives in a .tsx view
 * and this suite runs under Node type-stripping, which does not transform JSX (see
 * tests/README.md). What it pins is the thing that actually regressed: the panel used
 * to seed `c2paIdx` to 0 unconditionally, so "nobody said" resolved to OFF and the TUI
 * was the only surface exporting unattributed by default. The policy itself
 * (render.c2pa:false and privacy:'on-device' opting a tool out) is covered against the
 * real implementation in tests/cli-ga-contract.test.ts.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { createRuntime, detectWatermark, loadTool } from '@lolly/engine';
import { decodeBmp } from '../../../engine/src/bmp.ts';
import { createCliBridge } from '../../cli/src/bridge.ts';
import { exportToFile } from './engine-render.ts';

const SRC = readFileSync(fileURLToPath(new URL('./views/ToolView.tsx', import.meta.url)), 'utf8');

test('the export panel resolves its C2PA default from the engine policy', () => {
  assert.match(SRC, /import \{[^}]*\bc2paDefaultOn\b[^}]*\} from '@lolly\/engine'/,
    'the shared policy must be imported, never re-derived: three surfaces reading one function is what keeps them from drifting');
  assert.match(SRC, /c2paDefaultOn\(manifest\)/,
    'c2paIndexFromSetting must consult the policy for the absent case');
});

test('an absent ?c2pa= is the policy case, not an off case', () => {
  // The regression shape: `if (!c || !c.on) return 0` collapsed "nobody said" and
  // "explicitly off" into the same answer. They must stay separate branches.
  const fn = SRC.slice(SRC.indexOf('function c2paIndexFromSetting'));
  const body = fn.slice(0, fn.indexOf('\n}\n') + 1);
  assert.doesNotMatch(body, /if \(!c \|\| !c\.on\) return 0/,
    'absent and explicitly-off must not share a branch');
  assert.match(body, /if \(!c\)/, 'the absent case is handled on its own');
});

test('the panel is seeded with the manifest, so the policy can see the opt-outs', () => {
  assert.match(SRC, /c2paIndexFromSetting\(rv\.c2pa, m\.manifest[^)]*\)/,
    'without the manifest argument the policy cannot honour render.c2pa:false or privacy:on-device');
});

test('the Imprint is an editable export row, defaulting on from the engine policy', () => {
  assert.match(SRC, /\{ key: 'imprint', label: 'Imprint', kind: 'cycle' \}/,
    'the Imprint must be a real togglable row, not a link-only knob');
  assert.match(SRC, /import \{[^}]*\bimprintDefaultOn\b[^}]*\} from '@lolly\/engine'/,
    'the same shared default-on policy the CLI and web use');
  // Absent link param falls to the policy, exactly like C2PA; an explicit imprint=0/1 wins.
  assert.match(SRC, /setImprintOn\(rv\.imprint \?\? imprintDefaultOn\(/,
    'imprint defaults ON via the policy, opt-out per export');
});

test('the resolved imprint boolean is forwarded explicitly, never left undefined', () => {
  // An undefined would let the Tier-B web shell re-default it on and override an opt-out.
  assert.match(SRC, /imprint: isImprintFormat\(fmt\) \? imprintOn : undefined/,
    'send an explicit boolean so every tier agrees, gated to formats that carry pixels');
});

test('a link and a CLI recipe learn the tool\'s own Imprint default, so a row turned on is not lost', () => {
  assert.match(SRC, /imprintDefault: manifest \? imprintDefaultOn\(/,
    'a tool that starts without the mark needs imprint=1 written when the row is on');
});

/** Whether a BMP of a textured drawing carries the mark. BMP is the raster the terminal draws with no browser. */
async function bmpHasImprint(render: Record<string, unknown>, dims: { imprint?: boolean } = {}): Promise<boolean> {
  let shapes = '';
  for (let i = 0; i < 60; i++) {
    shapes += `<rect x="${(i * 37) % 200}" y="${(i * 53) % 140}" width="${20 + (i % 13)}" height="${12 + (i % 9)}" fill="hsl(${(i * 17) % 360} 60% ${30 + (i % 5) * 10}%)"/>`;
  }
  const manifest = {
    id: 'mark-fixture', name: 'Mark fixture', status: 'community', version: '1.0.0', engineVersion: '^1.0.0',
    inputs: [], render: { width: 240, height: 160, formats: ['png'], ...render },
  };
  const dir = await mkdtemp(join(tmpdir(), 'lolly-tui-imprint-'));
  const dom = new JSDOM('<!doctype html><div id="canvas"></div>');
  try {
    const tool = await loadTool(manifest.id, async (path) => (path.endsWith('tool.json') ? JSON.stringify(manifest)
      : path.endsWith('template.html') ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160" width="240" height="160"><rect width="240" height="160" fill="#ffffff"/>${shapes}</svg>` : ''));
    const runtime = await createRuntime(tool, await createCliBridge({ dom, catalogAssets: [] }), {});
    const out = join(dir, 'mark.bmp');
    await exportToFile(runtime, dom, tool.manifest, 'bmp', out, { width: 768, height: 512, allowBrowserFree: true, ...dims });
    runtime.destroy();
    const { rgba, width, height } = decodeBmp(new Uint8Array(await readFile(out)));
    return detectWatermark(rgba, { width, height }).present;
  } finally {
    dom.window.close();
    await rm(dir, { recursive: true, force: true });
  }
}

test('a BMP follows the Imprint row, and the tool\'s own default when nobody chose', async () => {
  assert.equal(await bmpHasImprint({}), true, 'on by default');
  assert.equal(await bmpHasImprint({}, { imprint: false }), false, 'the row turned off');
  assert.equal(await bmpHasImprint({ imprint: false }), false, 'a tool that starts without the mark, exported from a folder or a CSV');
  assert.equal(await bmpHasImprint({ imprint: false }, { imprint: true }), true, 'the row turned on for that tool');
});

test('the design-system record is an export row that shows its words and forwards its switch (plans/319)', () => {
  assert.match(SRC, /\{ key: 'madewith', label: 'Design system', kind: 'cycle' \}/,
    'the record must be visible at the moment of export, on its own row');
  assert.match(SRC, /runtime\.madeWithPreview\(\)/, 'the row shows the words the export will write');
  assert.match(SRC, /setMadeWithOn\(rv\.madeWith !== false\)/, 'a link\'s _madewith=0 starts it off; absent records');
  assert.match(SRC, /madeWith: madeWithOn,/, 'the export carries the switch as an explicit boolean');
});

test('the Design system row follows the format, so it never names words a file will not hold (plans/319)', async () => {
  const { madeWithRowText } = await import('./made-with-row.ts');
  const words = 'Acme · Colourway: Persimmon';
  assert.equal(madeWithRowText({ words, on: true, format: 'svg', c2paDays: 0 }), `on · records ${words}`);
  assert.equal(madeWithRowText({ words, on: false, format: 'png', c2paDays: 30 }), 'off · records nothing');
  assert.equal(madeWithRowText({ words: '', on: true, format: 'svg', c2paDays: 30 }), 'nothing to record');
  // A data format holds no metadata at all; HTML holds only a credential.
  assert.equal(madeWithRowText({ words, on: true, format: 'csv', c2paDays: 30 }), 'this format carries no metadata');
  assert.equal(madeWithRowText({ words, on: true, format: 'html', c2paDays: 0 }), 'this format carries no metadata');
  assert.equal(madeWithRowText({ words, on: true, format: 'html', c2paDays: 30 }), `on · records ${words} in the credential only`);
  assert.match(SRC, /case 'madewith': return madeWithRowText\(\{ words: madeWithLine, on: madeWithOn, format: fmt, c2paDays: C2PA_DAYS\[c2paIdx\] \?\? 0 \}\);/,
    'the row reads the chosen format and the credential row');
});

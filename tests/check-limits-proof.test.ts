// SPDX-License-Identifier: MPL-2.0
/**
 * Check and proof (plan 377): a template checked at each field's longest allowed value
 * (`--limits`), at a sweep of aspects (`--sweep`), and drawn on one proof sheet
 * (`--proof`); MCP's `lolly_check` and `lolly_look` take the same.
 *
 * Run directly: node --import ./tests/css-stub.mjs --test tests/check-limits-proof.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DESIGN_SWEEP_ASPECTS, designFieldLongestValues, designSweepSizes } from '../engine/src/design-limits.ts';
import { designProofSheet } from '../engine/src/design-proof.ts';
import { expandDesignAuthoringDocument } from '../engine/src/design-authoring.ts';
import { checkFile, CheckInputError, type CheckStagedSizeV1 } from '../packages/node-shell/src/check.ts';
import { readProfileBriefCatalog, readProfileTokenDocument } from '../packages/node-shell/src/design-brief.ts';
import { callLookTool } from '../services/mcp/src/look.ts';
import type { ResolvedSizeEntryV1 } from '@lolly-tools/core/size-sets-v1';

type Row = Record<string, unknown>;
const root = fileURLToPath(new URL('../', import.meta.url));
const card = (): { boxes: Row[]; $fields: Record<string, Row>; [key: string]: unknown } =>
  JSON.parse(readFileSync(join(root, 'tests/fixtures/design-stage-card.json'), 'utf8'));
const bytesOf = (doc: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(doc));
const profile = { profile: 'lolly-start', root };
const tokens = readProfileTokenDocument(profile)!;
const system = { designSystem: { doc: tokens.doc, origin: 'profile' as const, profile: tokens.profile, tokensAsset: tokens.tokensAsset }, catalog: readProfileBriefCatalog(profile) };
const sidePanel: ResolvedSizeEntryV1 = { id: 'side-panel', width: 300, height: 250, unit: 'px' };
const doorCard: ResolvedSizeEntryV1 = { id: 'door-card', width: 148, height: 210, unit: 'mm', dpi: 300 };

test('each field takes its longest allowed value, and a field with no max is listed', () => {
  const { values, unbounded } = designFieldLongestValues([
    { input: { id: 'place', type: 'text', label: 'Place', maxLength: 40, default: 'Harbour hall' }, targets: [] },
    { input: { id: 'date', type: 'text', label: 'Date', maxLength: 7, default: 'Sat 14' }, targets: [] },
    { input: { id: 'count', type: 'number', label: 'Count', max: 120 }, targets: [] },
    { input: { id: 'note', type: 'text', label: 'Note' }, targets: [] },
    { input: { id: 'photo', type: 'asset', label: 'Photo' }, targets: [] },
  ]);
  assert.equal(values.place, 'Harbour hall Harbour hall Harbour hall H');
  assert.equal(String(values.place).length, 40);
  assert.equal(values.date, 'Sat 14S', 'a value never ends in a space');
  assert.equal(values.count, 120);
  assert.deepEqual(unbounded, ['note']);
});

test('the sweep takes six aspects from 9:16 to 3:1 at the smallest and largest area, each one served', () => {
  assert.deepEqual(DESIGN_SWEEP_ASPECTS, [0.5625, 0.7862, 1.0988, 1.5358, 2.1465, 3]);
  const { sizes, unserved } = designSweepSizes(card(), [doorCard, sidePanel, { id: 'square', width: 1080, height: 1080, unit: 'px' }]);
  assert.deepEqual(unserved, [2.1465, 3], 'the card serves 0.5 to 2');
  assert.equal(sizes.length, 8);
  for (const size of sizes) {
    assert.equal(size.id, `${size.width}x${size.height}`);
    assert.ok(size.width / size.height >= 0.5 && size.width / size.height <= 2);
    assert.ok(Math.min(size.width, size.height) >= 240, `${size.id} keeps the short side served`);
  }
  assert.deepEqual(sizes[0], { id: '240x426.67', width: 240, height: 426.67, unit: 'px' }, 'the smallest area at 9:16 grows to the short side served');
  assert.throws(() => designSweepSizes({ boxes: [] }), /a sweep needs a \$responsive document/);
});

test('--limits stages each size twice and marks which values each finding is for', async () => {
  const doc = card();
  delete doc.$fields.date!.max;
  const staged: CheckStagedSizeV1[] = [];
  const report = await checkFile(bytesOf(doc), 'card.json', { ...system, browser: 'off', limits: true, sizes: [doorCard, sidePanel], onStaged: run => { staged.push(run); } });
  assert.deepEqual(staged.map(run => [run.label, run.fieldValues]), [['door-card', 'samples'], ['door-card', 'longest'], ['side-panel', 'samples'], ['side-panel', 'longest']]);
  assert.ok(report.findings.every(finding => finding.fieldValues === 'samples' || finding.fieldValues === 'longest'));
  const longest = report.findings.filter(finding => finding.fieldValues === 'longest' && finding.severity === 'error');
  assert.ok(longest.length > 0 && longest.every(finding => finding.size === 'side-panel'), JSON.stringify(longest));
  assert.ok(longest.some(finding => finding.code === 'design.responsive.bounds' && finding.layerId === 'place'));
  assert.equal(report.findings.filter(finding => finding.code === 'design.field.unbounded').map(finding => finding.message).join(), 'Field "date" has no max, so it has no longest value; it was checked with its sample only.');
  assert.equal(report.exitCode, 4);
  const plain = await checkFile(bytesOf(card()), 'card.json', { ...system, browser: 'off', sizes: [doorCard] });
  assert.ok(plain.findings.every(finding => finding.fieldValues === undefined), 'a check without --limits reports as before');
});

test('--sweep checks the sweep sizes and says which aspects were left out', async () => {
  const report = await checkFile(bytesOf(card()), 'card.json', { ...system, browser: 'off', sweep: true });
  const sizes = new Set(report.findings.map(finding => finding.size).filter(Boolean));
  for (const id of ['1080x1080', '810x1440', '957.62x1218.03', '1132.1x1030.31', '1338.42x871.48']) assert.ok(sizes.has(id), id);
  assert.match(report.findings.find(finding => finding.code === 'design.sweep.unserved')!.message, /left out 2\.15:1 and 3:1/);
  const fixed = { boxes: [{ id: 'f', kind: 'frame', x: 0, y: 0, w: 100, h: 100 }] };
  await assert.rejects(checkFile(bytesOf(fixed), 'fixed.json', { sweep: true }), CheckInputError);
  await assert.rejects(checkFile(bytesOf(fixed), 'fixed.json', { limits: true }), CheckInputError);
});

test('the proof sheet draws each staging at its size beside its findings, and an outline where nothing was laid out', async () => {
  const staged: CheckStagedSizeV1[] = [];
  await checkFile(bytesOf(card()), 'card.json', { ...system, browser: 'off', sizes: [doorCard, { id: 'strip', width: 728, height: 90, unit: 'px' }], onStaged: run => { staged.push(run); } });
  const sheet = designProofSheet([
    { label: 'door-card', title: 'Door card (door-card), 148 x 210 mm', values: staged[0]!.values, width: 559.37, height: 793.7, findings: [] },
    { label: 'strip', title: 'strip, 728 x 90 px', values: null, width: 728, height: 90, findings: [{ severity: 'error', code: 'design.responsive.serves.aspect', message: 'Outside.', layerId: 'card' }] },
  ]);
  const rows = sheet.boxes;
  assert.equal(rows.filter(row => row.$artboard === true || row.kind === 'frame').length, 1, 'one sheet');
  assert.equal(new Set(rows.map(row => row.id)).size, rows.length, 'every id is its own');
  assert.equal(rows.find(row => row.id === 'p1-card')!.kind, 'box', 'a staged page is drawn as a box on the sheet');
  assert.ok(rows.some(row => row.id === 'p1-card-edge' && row.stroke), 'each page has its edge');
  assert.deepEqual([rows.find(row => row.id === 'p2-size')!.w, rows.find(row => row.id === 'p2-size')!.h], [728, 90]);
  assert.equal(rows.find(row => row.id === 'p1-finding1')!.text, 'No findings.');
  assert.equal(rows.find(row => row.id === 'p2-finding1')!.text, 'error  design.responsive.serves.aspect, card: Outside.');
  const textX = (prefix: string): number => Number(rows.find(row => row.id === `${prefix}-title`)!.x);
  assert.equal(textX('p1'), textX('p2'), 'the words of one column start at one edge');
  const lowered = expandDesignAuthoringDocument(sheet);
  assert.ok(lowered.rows.every(row => row.frame === 'proof' || row.id === 'proof'));
});

const exec = promisify(execFile);
async function lolly(args: string[], dir: string) {
  try {
    const result = await exec(process.execPath, [join(root, 'shells/cli/bin/lolly.ts'), ...args], { cwd: root, env: { ...process.env, LOLLY_PROFILE: 'lolly-start', LOLLY_STATE_DIR: join(dir, 'state') }, maxBuffer: 16 * 1024 * 1024, timeout: 180000 });
    return { ...result, code: 0 };
  } catch (error) {
    const result = error as { stdout: string; stderr: string; code: number };
    return { stdout: result.stdout, stderr: result.stderr, code: result.code };
  }
}

test('lolly check --limits --proof writes the sheet and keeps the check\'s exit code; lolly schema lists a flow\'s slots', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'lolly-proof-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const fixture = join(root, 'tests/fixtures/design-stage-card.json');
  const proof = join(dir, 'proof.svg');
  const result = await lolly(['check', fixture, '--size=300x250', '--limits', '--browser=off', `--proof=${proof}`], dir);
  assert.equal(result.code, 4, result.stderr);
  assert.match(result.stdout, /design\.responsive\.bounds {2}\[place\] {2}\(size 300x250, longest values\)/);
  assert.match(result.stderr, /Wrote the proof sheet of 2 stagings to /);
  assert.match(await readFile(proof, 'utf8'), /^<svg [^>]*viewBox="0 0 \d+ \d+"/);
  const bad = await lolly(['check', fixture, '--proof=proof.txt'], dir);
  assert.equal(bad.code, 2, bad.stderr);
  assert.match(bad.stderr, /--proof writes pdf, svg, png/);
  const schema = await lolly(['schema', join(root, 'tests/fixtures/design-flow-catalogue.json')], dir);
  assert.equal(schema.code, 0, schema.stderr);
  const rows = JSON.parse(schema.stdout).$defs.rows;
  assert.deepEqual(Object.keys(rows.items.properties), ['name', 'price', 'note', 'layoutColumnSpan', 'layoutRowSpan']);
});

test('lolly_look stages a responsive document at each size it is given, and gives a refusal in words', async () => {
  const seen: Row[] = [];
  const svg = (w: number, h: number): Uint8Array => new TextEncoder().encode(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#336699"/></svg>`);
  const render = async (args: Record<string, unknown>) => {
    seen.push(args);
    const boxes = (args.inputs as { boxes: Row[] }).boxes;
    const frame = boxes.find(row => row.kind === 'frame')!;
    return { bytes: svg(Number(frame.w), Number(frame.h)), mime: 'image/svg+xml', format: 'svg', warnings: [] };
  };
  const result = await callLookTool('lolly_look', { toolId: 'design', inputs: card(), size: '1920x1080' }, render);
  const firstText = (block: (typeof result.content)[number] | undefined): string => (block?.type === 'text' ? block.text : '');
  assert.equal(result.isError, undefined, JSON.stringify(result.content).slice(0, 300));
  assert.match(firstText(result.content[0]), /^At 1920x1080: Looking at design/);
  assert.equal(result.content[1]!.type, 'image');
  const inputs = seen[0]!.inputs as Row;
  assert.equal(inputs.$responsive, undefined, 'the render gets stored geometry');
  assert.equal(seen[0]!.size, undefined);
  assert.equal((inputs.boxes as Row[]).find(row => row.id === 'card')!.w, 1920);
  const strip = await callLookTool('lolly_look', { toolId: 'design', inputs: card(), size: '728x90' }, render);
  assert.match(firstText(strip.content[0]), /^At 728x90: the template refuses this size\. Layer card, responsive\.serves\.aspect/);
  const fixed = await callLookTool('lolly_look', { toolId: 'design', inputs: { boxes: [] }, size: '100x100' }, render);
  assert.equal(fixed.isError, true);
});

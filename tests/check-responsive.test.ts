// SPDX-License-Identifier: MPL-2.0
/**
 * `checkFile` on a responsive Design document (`$responsive`): the document is staged
 * at each size asked for, or at its reference size, and every family then reads the
 * staged layers. Each finding says which size the layers were staged at.
 *
 * Run with: node --import ./tests/css-stub.mjs --test tests/check-responsive.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import Ajv from 'ajv/dist/2020.js';
import { checkFile, CheckInputError, type CheckFileOptionsV1 } from '../packages/node-shell/src/check.ts';
import { readProfileTokenDocument, readProfileBriefCatalog } from '../packages/node-shell/src/design-brief.ts';
import { harbourTokens } from './fixtures/communication-lines.ts';
import { CHECK_OUTCOME_EXIT_CODES, type CheckReportV1 } from '../packages/core/src/check-v1.ts';

const demo = { profile: 'lolly-demo', root: fileURLToPath(new URL('..', import.meta.url)) };
const TOKENS = readProfileTokenDocument(demo)!.doc;
const SCHEMA = JSON.parse(readFileSync(new URL('../schemas/check-report-v1.schema.json', import.meta.url), 'utf8')) as Record<string, unknown>;
type Validator = ((d: unknown) => boolean) & { errors?: unknown };
type AjvCtor = new (opts: unknown) => { compile: (s: unknown) => Validator };
const validate = new (Ajv as unknown as AjvCtor)({ allErrors: true, strict: false }).compile(SCHEMA);
const assertReport = (report: CheckReportV1): void => {
  assert.ok(validate(report), JSON.stringify(validate.errors, null, 2));
  assert.ok(CHECK_OUTCOME_EXIT_CODES[report.outcome].includes(report.exitCode), `${report.outcome} with exit ${report.exitCode}`);
};
type Doc = { boxes: Record<string, unknown>[]; [key: string]: unknown };
const card = (): Doc => JSON.parse(readFileSync(new URL('./fixtures/design-stage-card.json', import.meta.url), 'utf8')) as Doc;
const bytes = (doc: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(doc));
const base: CheckFileOptionsV1 = {
  designSystem: { doc: TOKENS, origin: 'profile', profile: 'lolly-demo' },
  catalog: readProfileBriefCatalog(demo),
  browser: 'off',
};
const px = (width: number, height: number) => ({ id: `${width}x${height}`, width, height, unit: 'px' as const });

test('a responsive document is staged at its reference size and then checked by every family', async () => {
  const report = await checkFile(bytes(card()), 'card.json', base);
  assertReport(report);
  assert.ok(!report.findings.some(f => f.code === 'design.authoring.invalid'), JSON.stringify(report.findings));
  assert.equal(report.families.structure.state, 'ran');
  assert.equal(report.families.brand.state, 'ran');
  assert.match(report.families.structure.reason ?? '', /^At 1080x1080: Inspected /);
  for (const finding of report.findings) assert.equal(finding.size, '1080x1080');
});

test('an off-brand colour in a responsive template is found, at every size checked', async () => {
  const doc = card();
  doc.boxes.find(row => row.id === 'words')!.bg = '#ff00aa';
  const report = await checkFile(bytes(doc), 'card.json', { ...base, sizes: [px(1080, 1080), px(1080, 1350)] });
  assertReport(report);
  const found = report.findings.filter(f => f.family === 'brand' && f.layerId === 'words');
  assert.deepEqual(found.map(f => f.size).sort(), ['1080x1080', '1080x1350'], JSON.stringify(report.findings));
  assert.match(report.families.brand.reason ?? '', /At 1080x1080: .*At 1080x1350: /s);
});

test('a size the template does not serve is an error that says the size, and the other sizes are still checked', async () => {
  const report = await checkFile(bytes(card()), 'card.json', { ...base, sizes: [px(1080, 1350), px(728, 90)] });
  assertReport(report);
  assert.equal(report.outcome, 'refused');
  assert.equal(report.exitCode, 4);
  const refusal = report.findings.find(f => f.code === 'design.responsive.serves.aspect');
  assert.ok(refusal, JSON.stringify(report.findings));
  assert.equal(refusal.size, '728x90');
  assert.equal(refusal.severity, 'error');
  assert.equal(refusal.family, 'structure');
  assert.equal(refusal.layerId, 'card');
  assert.match(report.families.brand.reason ?? '', /At 1080x1350: /);
  assert.match(report.families.brand.reason ?? '', /At 728x90: not checked/);
});

test('a size on a document with fixed artboards is refused as a usage mistake', async () => {
  const fixed = [{ id: 'a', kind: 'frame', x: 0, y: 0, w: 400, h: 300, bg: '#ffffff' }];
  await assert.rejects(checkFile(bytes(fixed), 'fixed.json', { ...base, sizes: [px(400, 300)] }),
    (err: Error) => err instanceof CheckInputError && err.code === 'input.unsupported' && /responsive/.test(err.message));
});

test('responsive keys that cannot be read stop the check with their path', async () => {
  const doc = card();
  (doc.$responsive as Record<string, unknown>).minType = 'small';
  const report = await checkFile(bytes(doc), 'card.json', base);
  assertReport(report);
  assert.equal(report.exitCode, 4);
  assert.equal(report.findings[0]!.code, 'design.authoring.invalid');
  assert.equal(report.findings[0]!.path, '/$responsive/minType');
});

test('an opacity written as a fraction is a finding to review, in a fixed and in a responsive document', async () => {
  const fixed = [
    { id: 'a', kind: 'frame', name: 'Card', x: 0, y: 0, w: 400, h: 300, bg: '#ffffff' },
    { id: 'faint', kind: 'box', frame: 'a', x: 10, y: 10, w: 100, h: 100, bg: '#ffffff', opacity: 0.45 },
  ];
  const plain = await checkFile(bytes(fixed), 'fixed.json', base);
  assertReport(plain);
  const own = plain.findings.find(f => f.code === 'design.layer.opacity-fraction');
  assert.equal(own?.layerId, 'faint');
  assert.equal(own?.severity, 'warn');
  assert.equal(own?.size, undefined);
  const doc = card();
  doc.boxes.find(row => row.id === 'words')!.opacity = 0.45;
  const staged = await checkFile(bytes(doc), 'card.json', { ...base, sizes: [px(1080, 1350)] });
  assertReport(staged);
  const sized = staged.findings.find(f => f.code === 'design.layer.opacity-fraction');
  assert.equal(sized?.layerId, 'words');
  assert.equal(sized?.size, '1080x1350');
});

test('a partner kit is checked on a responsive document as on a fixed one', async () => {
  const kit = { schemaVersion: 1 as const, id: 'northwind-it', label: 'Northwind IT', logos: { light: { id: 'inst/3f9cQm-x', version: 2 } }, colours: [], rules: { minSize: { px: 400 } } };
  const doc = card();
  doc.boxes.push({ id: 'guest', layoutOwner: 'words', kind: 'image', w: 120, h: 60, layoutSelf: 'start', image: 'inst/3f9cQm-x' });
  const report = await checkFile(bytes(doc), 'card.json', { ...base, partnerKit: kit });
  assertReport(report);
  const mark = report.findings.find(f => f.code.startsWith('brand.mark.') && f.layerId === 'guest');
  assert.ok(mark, JSON.stringify(report.findings));
  assert.equal(mark.size, '1080x1080');
});

test('lolly check stages a responsive document at --size and prints the size beside each finding', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const run = (flags: string[]): { code: number; out: string } => {
    try {
      return { code: 0, out: execFileSync(process.execPath, [join(root, 'shells/cli/bin/lolly.ts'), 'check', join(root, 'tests/fixtures/design-stage-card.json'), '--browser=off', ...flags],
        { cwd: root, env: { ...process.env, LOLLY_ROOT: root, LOLLY_PROFILE: 'lolly-demo' }, encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] }) };
    } catch (error) {
      const result = error as { status: number; stdout: string; stderr: string };
      return { code: result.status, out: `${result.stdout}${result.stderr}` };
    }
  };
  const own = run([]);
  assert.equal(own.code, 5, own.out);
  assert.match(own.out, /structure ran .*At 1080x1080: Inspected 6 layers on 1 artboard/);
  assert.match(own.out, /design\.artboard\.unnamed {2}\[card\/card\] {2}\(size 1080x1080\)/);
  const strip = run(['--size=728x90']);
  assert.equal(strip.code, 4, strip.out);
  assert.match(strip.out, /error {2}design\.responsive\.serves\.aspect {2}\[card\] {2}\(size 728x90\)/);
  const both = run(['--size=728x90', '--sizes=social']);
  assert.equal(both.code, 2, both.out);
});

test('a required line is checked on a responsive template, at each size', async () => {
  const notice = (withLine: boolean) => ({
    $communication: 'service-notice',
    ...(withLine ? { $fields: { phone: { type: 'text', label: 'Interpreter phone' } } } : {}),
    $responsive: { reference: [600, 300], minType: '7pt', serves: { aspect: [0.5, 2.5], shortSide: 200 } },
    boxes: [
      { id: 'notice', $artboard: true, name: 'Service notice', w: 600, h: 300, bg: '#ffffff', layout: 'flex', layoutDirection: 'column',
        layoutGapY: 12, layoutPadTop: 20, layoutPadRight: 20, layoutPadBottom: 20, layoutPadLeft: 20 },
      { id: 'title', $in: 'notice', kind: 'text', layoutW: 'fill', layoutH: 'hug', fontSize: 36, pad: 0, fg: '#000000', text: 'Water off on Tuesday' },
      ...(withLine ? [{ id: 'interpreter', $in: 'notice', kind: 'text', layoutW: 'fill', layoutH: 'hug', fontSize: 14, pad: 0, weight: '400',
        align: 'left', valign: 'top', fg: '#000000', text: 'Need an interpreter? Call 555 0142.', $line: 'interpreter', $text: 'Need an interpreter? Call {{phone}}.' }] : []),
    ],
  });
  const opts: CheckFileOptionsV1 = { designSystem: { doc: harbourTokens, origin: 'file' }, browser: 'off', sizes: [px(600, 300), px(600, 600)] };
  const missing = await checkFile(bytes(notice(false)), 'notice.json', opts);
  assertReport(missing);
  assert.equal(missing.exitCode, 4);
  assert.deepEqual(missing.findings.filter(f => f.code === 'brand.rule.required-line').map(f => [f.severity, f.size]), [['error', '600x300'], ['error', '600x600']]);
  const present = await checkFile(bytes(notice(true)), 'notice.json', opts);
  assertReport(present);
  assert.ok(!present.findings.some(f => f.code === 'brand.rule.required-line'), JSON.stringify(present.findings));
});

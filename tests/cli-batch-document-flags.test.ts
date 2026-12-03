// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly batch --document` and the flags it shares with `lolly run`: the design system
 * choice (`--theme`, `--_themes`, and the `theme` and `_themes` columns), the format
 * (`--export`, `--format`, and the `format` column) and the document's stated kind of
 * communication. A row is compared with the single run that states the same choice, so
 * the two commands cannot drift. Also covers a colour field bound to a box's fill, and
 * `--theme` held beside `--themes`. SVG only, so no browser is needed.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { after } from 'node:test';

const ROOT = new URL('..', import.meta.url);
const dir = await mkdtemp(join(tmpdir(), 'lolly-batch-flags-'));
after(() => rm(dir, { recursive: true, force: true }));

const card = join(dir, 'card.json');
await writeFile(card, JSON.stringify({
  $communication: 'notice',
  $fields: {
    place: { label: 'Place', type: 'text', max: 40, required: true },
    ground: { label: 'Ground', type: 'colour' },
  },
  boxes: [
    { id: 'card', $artboard: true, x: 0, y: 0, w: 600, h: 300, bg: '#ffffff', fitText: false },
    { id: 'plate', $in: 'card', kind: 'box', x: 0, y: 0, w: 600, h: 150, bg: '#1479C4', $field: { fill: 'ground' } },
    { id: 'title', $in: 'card', kind: 'text', x: 24, y: 170, w: 552, h: 80, text: 'North hall', fg: '{color.semantic.primary}', $field: 'place', plainText: true, fitText: false },
  ],
}));

function lolly(args: string[]): { status: number | null; stdout: string; stderr: string } {
  const run = spawnSync(process.execPath, ['shells/cli/bin/lolly.ts', ...args], {
    cwd: ROOT, encoding: 'utf8', timeout: 120_000, maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, LOLLY_PROFILE: 'lolly-demo', LOLLY_STATE_DIR: join(dir, 'state'), NO_COLOR: '1' },
  });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

/** One `lolly run` of the card, as a batch row draws it: no provenance, words as live text. */
function single(name: string, flags: string[]): string {
  const output = join(dir, `${name}.svg`);
  const run = lolly(['run', 'design', `--document=${card}`, '--no-provenance', '--text=live', `--output=${output}`, ...flags]);
  assert.equal(run.status, 0, run.stderr);
  return readFileSync(output, 'utf8');
}

async function batch(name: string, csv: string, flags: string[] = []): Promise<{ status: number | null; stdout: string; stderr: string; out: string }> {
  const rows = join(dir, `${name}.csv`), out = join(dir, name);
  await writeFile(rows, csv);
  return { ...lolly(['batch', rows, `--document=${card}`, `--out-dir=${out}`, '--text=live', ...flags]), out };
}

const quoted = (value: Record<string, string>): string => `"${JSON.stringify(value).replaceAll('"', '""')}"`;

test('a colour field bound to a box fill paints the box', () => {
  const svg = single('fill', ['--field.place=East hall', '--field.ground=#E8452C']);
  assert.match(svg, /#e8452c/i);
  assert.doesNotMatch(svg, /#1479c4/i);
});

test('batch --theme draws every row as the single run in that theme does', async () => {
  const plain = single('plain', ['--field.place=East hall']);
  const beach = single('beach', ['--field.place=East hall', '--theme=beach']);
  assert.notEqual(beach, plain);
  const run = await batch('theme-flag', 'filename,place\none,East hall\n', ['--theme=beach']);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(readFileSync(join(run.out, 'one.svg'), 'utf8'), beach);
  const json = await batch('themes-json-flag', 'filename,place\none,East hall\n', ['--_themes={"colourway":"beach"}']);
  assert.equal(json.status, 0, json.stderr);
  assert.equal(readFileSync(join(json.out, 'one.svg'), 'utf8'), beach);
});

test('a row states its own colourway and mode in a theme or _themes column', async () => {
  const beach = single('row-beach', ['--field.place=East hall', '--theme=beach']);
  const midnight = single('row-midnight', ['--field.place=West hall', '--theme=midnight']);
  const plain = single('row-plain', ['--field.place=South hall']);
  const named = await batch('theme-column', 'filename,place,theme\none,East hall,beach\ntwo,West hall,midnight\nthree,South hall,\n');
  assert.equal(named.status, 0, named.stderr);
  assert.equal(readFileSync(join(named.out, 'one.svg'), 'utf8'), beach);
  assert.equal(readFileSync(join(named.out, 'two.svg'), 'utf8'), midnight);
  assert.equal(readFileSync(join(named.out, 'three.svg'), 'utf8'), plain);
  const json = await batch('themes-column', `filename,place,_themes\none,East hall,${quoted({ colourway: 'beach' })}\ntwo,West hall,${quoted({ colourway: 'midnight' })}\n`);
  assert.equal(json.status, 0, json.stderr);
  assert.equal(readFileSync(join(json.out, 'one.svg'), 'utf8'), beach);
  assert.equal(readFileSync(join(json.out, 'two.svg'), 'utf8'), midnight);
});

test('a row choice is laid over the run choice, group by group', async () => {
  const both = single('both', ['--field.place=East hall', '--_themes={"":"dark","colourway":"beach"}']);
  const run = await batch('run-and-row', 'filename,place,theme\none,East hall,beach\n', ['--theme=dark']);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(readFileSync(join(run.out, 'one.svg'), 'utf8'), both);
  const winner = await batch('row-wins', 'filename,place,theme\none,East hall,beach\n', ['--theme=midnight']);
  assert.equal(winner.status, 0, winner.stderr);
  assert.equal(readFileSync(join(winner.out, 'one.svg'), 'utf8'), single('row-wins-single', ['--field.place=East hall', '--theme=beach']));
});

test('a theme the design system does not declare stops the batch before a file is written', async () => {
  const flag = await batch('bad-flag', 'filename,place\none,East hall\n', ['--theme=missing']);
  assert.equal(flag.status, 2, flag.stderr);
  assert.match(flag.stderr, /does not declare: missing/);
  assert.ok(!existsSync(join(flag.out, 'one.svg')));
  const cell = await batch('bad-cell', 'filename,place,theme\none,East hall,beach\ntwo,West hall,missing\n');
  assert.notEqual(cell.status, 0);
  assert.match(cell.stderr, /row 2: .*does not declare: missing/);
  assert.ok(!existsSync(join(cell.out, 'one.svg')));
});

test('batch refuses --themes and says what to type', async () => {
  const run = await batch('many', 'filename,place\none,East hall\n', ['--themes=light,dark']);
  assert.equal(run.status, 2, run.stderr);
  assert.match(run.stderr, /--theme=<name>/);
  assert.match(run.stderr, /theme column/);
  assert.ok(!existsSync(join(run.out, 'one.svg')));
});

test('--export and --format set the format of every row, and a format column wins', async () => {
  for (const flag of ['--export=pdf', '--format=pdf']) {
    const run = await batch(`format${flag.slice(2, 8)}`, 'filename,place,format\none,East hall,\ntwo,West hall,svg\n', [flag, '--dry-run', '--json']);
    assert.equal(run.status, 0, run.stderr);
    const jobs = (JSON.parse(run.stdout) as { result: { jobs: Array<{ format: string; outputPattern: string }> } }).result.jobs;
    assert.deepEqual(jobs.map(job => job.format), ['pdf', 'svg']);
    assert.match(jobs[0]!.outputPattern, /one\.pdf$/);
    assert.match(jobs[1]!.outputPattern, /two\.svg$/);
  }
  const drawn = await batch('format-drawn', 'filename,place\none,East hall\n', ['--export=svg', '--json']);
  assert.equal(drawn.status, 0, drawn.stderr);
  assert.ok(existsSync(join(drawn.out, 'one.svg')));
});

test('a document that states its kind of communication draws without an unknown input warning', async () => {
  const run = await batch('kind', 'filename,place\none,East hall\ntwo,West hall\n');
  assert.equal(run.status, 0, run.stderr);
  assert.doesNotMatch(run.stderr, /__communication/);
  assert.doesNotMatch(run.stderr, /unknown input/);
});

test('--theme is held while --themes writes a file per theme of another group', () => {
  const output = join(dir, 'held.svg');
  const run = lolly(['run', 'design', `--document=${card}`, '--no-provenance', '--text=live', '--field.place=East hall', '--theme=beach', '--themes=light,dark', `--output=${output}`]);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(readFileSync(join(dir, 'held-light.svg'), 'utf8'), single('held-one-light', ['--field.place=East hall', '--_themes={"":"light","colourway":"beach"}']));
  assert.equal(readFileSync(join(dir, 'held-dark.svg'), 'utf8'), single('held-one-dark', ['--field.place=East hall', '--_themes={"":"dark","colourway":"beach"}']));
});

test('--theme and --themes from one group are refused with what to type', () => {
  const run = lolly(['run', 'design', `--document=${card}`, '--theme=dark', '--themes=light,dark', `--output=${join(dir, 'clash.svg')}`]);
  assert.equal(run.status, 2, run.stderr);
  assert.match(run.stderr, /Use one of them/);
  assert.match(run.stderr, /--themes=light,dark/);
  assert.match(run.stderr, /--_themes=/);
  assert.ok(!existsSync(join(dir, 'clash-light.svg')));
});

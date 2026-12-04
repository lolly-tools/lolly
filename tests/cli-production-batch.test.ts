// SPDX-License-Identifier: MPL-2.0
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { terminalContent } from './helpers/terminal-content.ts';

const root = await mkdtemp(join(tmpdir(), 'lolly-production-test-'));
after(() => rm(root, { recursive: true, force: true }));
await terminalContent(root);
const entry = fileURLToPath(new URL('../shells/cli/bin/lolly.ts', import.meta.url));
const env = { ...process.env, LOLLY_ROOT: root, LOLLY_STATE_DIR: join(root, 'state') };
const csv = join(root, 'rows.csv'),
  output = join(root, 'out');
const rows = (label = 'Alpha') =>
  `toolId,format,filename,label,input.width\nbatch-fixture,svg,first,${label},7\nbatch-fixture,svg,second,Beta,9\n`;
await writeFile(csv, rows());
const exec = promisify(execFile);
async function run(flags: string[] = []) {
  const result = await exec(
    process.execPath,
    [entry, 'batch', csv, `--out-dir=${output}`, '--json', ...flags],
    { env, timeout: 45000 }
  );
  return JSON.parse(result.stdout) as {
    result: {
      jobs: Array<{ outputPattern: string }>;
      planId: string;
      summary: { rendered: number; reused: number; checked: number };
      rows: Array<{ output?: string }>;
    };
  };
}

const fieldsFixture = fileURLToPath(new URL('./fixtures/author/fields.json', import.meta.url));
const designEnv = { ...env, LOLLY_ROOT: fileURLToPath(new URL('..', import.meta.url)), LOLLY_PROFILE: 'lolly-demo' };
const document = join(root, 'card.json');
await writeFile(document, JSON.stringify({
  $fields: { place: { label: 'Place', type: 'text', max: 40, required: true }, size: { label: 'Size', type: 'number', min: 10, max: 50, step: 2 } },
  boxes: [
    { id: 'card', $artboard: true, x: 0, y: 0, w: 600, h: 300, bg: '#ffffff' },
    { id: 'title', $in: 'card', kind: 'text', x: 24, y: 24, w: 552, h: 80, text: 'North hall', fontSize: 24, plainText: true, fitText: false, $field: { text: 'place', fontSize: 'size' } },
  ],
}));

test('production plans, isolated renders, verified resume, invalidation and preflight', async () => {
  const dry = await run(['--dry-run']);
  assert.ok(!existsSync(output), 'dry run must not create an output directory');
  assert.match(dry.result.jobs[0]!.outputPattern, /01-first\.svg$/);
  const first = await run(['--jobs=2']);
  assert.equal(first.result.summary.rendered, 2);
  assert.match(await readFile(join(output, '01-first.svg'), 'utf8'), /width="7"/);
  assert.match(await readFile(join(output, '01-first.svg'), 'utf8'), /Alpha/);
  assert.equal((await run(['--resume'])).result.summary.reused, 2);
  await writeFile(join(output, '01-first.svg'), 'changed outside Lolly');
  const edited = await run(['--resume']);
  assert.equal(edited.result.summary.rendered, 1);
  assert.equal(edited.result.summary.reused, 1);
  await writeFile(csv, rows('Changed'));
  const changed = await run(['--resume']);
  assert.equal(changed.result.summary.rendered, 1);
  assert.equal(changed.result.summary.reused, 1);
  await assert.rejects(
    run([`--expect-plan=${dry.result.planId}`]),
    (error: Error & { code?: number; stdout?: string }) => {
      assert.equal(error.code, 2);
      assert.equal(JSON.parse(error.stdout ?? '{}').error.kind, 'PLAN_CHANGED');
      return true;
    }
  );
  await writeFile(
    join(root, 'catalog/assets/unindexed.txt'),
    'actual bytes invalidate even a stale index'
  );
  assert.equal((await run(['--resume'])).result.summary.rendered, 2);
  const checked = await run(['--preflight', '--jobs=2']);
  assert.equal(checked.result.summary.checked, 2);
  assert.equal(checked.result.summary.rendered, 0);
  await writeFile(
    join(output, '.lolly-batch.json'),
    JSON.stringify({ version: 1, rows: 'invalid' })
  );
  assert.equal((await run(['--resume'])).result.summary.rendered, 2);
  await writeFile(join(output, '.lolly-batch.lock'), String(process.pid));
  await assert.rejects(run(['--resume']), (error: Error & { stdout?: string }) => {
    assert.equal(JSON.parse(error.stdout ?? '{}').error.kind, 'BATCH_BUSY');
    return true;
  });
  assert.equal(await readFile(join(output, '.lolly-batch.lock'), 'utf8'), String(process.pid));
  await writeFile(join(output, '.lolly-batch.lock'), '999999999');
  assert.equal((await run(['--resume'])).result.summary.reused, 2);
  assert.ok(!(await readdir(output)).some((name) => name.startsWith('.lolly-batch-')));
  assert.ok(!existsSync(join(output, '.lolly-batch.lock')));
});

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(predicate: () => boolean | Promise<boolean>, timeout = 20000): Promise<void> {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await predicate()) return;
    await delay(50);
  }
  throw new Error('Timed out waiting for the batch');
}

test('watch debounces source changes, ignores output changes and stops on a signal', async () => {
  const child = spawn(
    process.execPath,
    [entry, 'batch', csv, '--watch', '--jobs=2', `--out-dir=${output}`],
    { env, stdio: ['ignore', 'pipe', 'pipe'] }
  );
  let stderr = '';
  child.stderr.on('data', (data) => {
    stderr += data.toString();
  });
  child.stdout.resume();
  const finished = new Promise<number | null>((resolve) =>
    child.once('exit', (code) => resolve(code))
  );
  try {
    await until(() => stderr.includes('Watching the CSV'));
    await writeFile(join(output, '01-first.svg'), 'output changes alone do not retrigger');
    await delay(600);
    assert.equal(stderr.match(/Watching the CSV/g)?.length, 1);
    await writeFile(csv, rows('Watched'));
    await until(() => (stderr.match(/Watching the CSV/g)?.length ?? 0) >= 2);
    assert.match(await readFile(join(output, '01-first.svg'), 'utf8'), /Watched/);
    await writeFile(csv, 'invalid header\n');
    await until(() => stderr.includes('Batch source error:'));
    await writeFile(csv, rows('Recovered'));
    await until(() => (stderr.match(/Watching the CSV/g)?.length ?? 0) >= 3);
    assert.match(await readFile(join(output, '01-first.svg'), 'utf8'), /Recovered/);
    child.kill('SIGINT');
    assert.equal(await finished, 130);
  } finally {
    if (child.exitCode === null) {
      child.kill('SIGTERM');
      await finished;
    }
  }
});

test('watch is listening before it says it is waiting', async () => {
  // A change made the moment the line appears must be seen, so the watchers have to
  // exist by then. Before, the line came first and a quick change could be missed.
  const order = join(root, 'watch-order.log'), out = join(root, 'watch-order');
  await writeFile(csv, rows('Ordered'));
  const preload = fileURLToPath(new URL('./helpers/watch-order-preload.ts', import.meta.url));
  const child = spawn(
    process.execPath,
    ['--import', preload, entry, 'batch', csv, '--watch', '--jobs=1', `--out-dir=${out}`],
    { env: { ...env, LOLLY_WATCH_ORDER_LOG: order }, stdio: ['ignore', 'pipe', 'pipe'] }
  );
  let stderr = '';
  child.stderr.on('data', (data) => {
    stderr += data.toString();
  });
  child.stdout.resume();
  const finished = new Promise<number | null>((resolve) => child.once('exit', (code) => resolve(code)));
  try {
    await until(() => stderr.includes('Watching the CSV'));
    await writeFile(csv, 'invalid header\n');
    await until(() => stderr.includes('Batch source error:'));
    child.kill('SIGINT');
    await finished;
    const counts = (await readFile(order, 'utf8')).trim().split('\n').map(Number);
    assert.equal(counts.length, 2, 'one count for each waiting line');
    assert.ok(counts.every((n) => n > 0), `watchers open when each line was written: ${counts.join(', ')}`);
  } finally {
    if (child.exitCode === null) {
      child.kill('SIGTERM');
      await finished;
    }
    await writeFile(csv, rows());
  }
});

test('cancelling active workers writes a resumable receipt and clears staging and locks', async () => {
  const slow = join(root, 'slow.csv'),
    out = join(root, 'cancelled');
  await writeFile(slow, 'toolId,format\nslow-fixture,svg\n');
  const child = spawn(
    process.execPath,
    [entry, 'batch', slow, '--jobs=1', `--out-dir=${out}`, '--json'],
    { env, stdio: ['ignore', 'pipe', 'pipe'] }
  );
  let stdout = '';
  child.stdout.on('data', (data) => {
    stdout += data.toString();
  });
  child.stderr.resume();
  const finished = new Promise<number | null>((resolve) =>
    child.once('exit', (code) => resolve(code))
  );
  try {
    await until(
      async () =>
        existsSync(out) && (await readdir(out)).some((name) => name.startsWith('.lolly-batch-'))
    );
    child.kill('SIGTERM');
    assert.equal(await finished, 143);
    const receipt = JSON.parse(await readFile(join(out, '.lolly-batch.json'), 'utf8'));
    assert.equal(receipt.cancelled, true);
    assert.equal(JSON.parse(stdout).result.summary.aborted, true);
    assert.ok(!(await readdir(out)).some((name) => name.startsWith('.lolly-batch-')));
    assert.ok(!existsSync(join(out, '.lolly-batch.lock')));
  } finally {
    if (child.exitCode === null) {
      child.kill('SIGTERM');
      await finished;
    }
  }
});


async function fieldBatch(text: string, name: string, flags: string[] = [], source = document) {
  const csvPath = join(root, `${name}.csv`), out = join(root, name);
  await writeFile(csvPath, text);
  try {
    const result = await exec(process.execPath, [entry, 'batch', csvPath, `--out-dir=${out}`, '--json', `--document=${source}`, '--format=svg', '--text=live', ...flags], { env: designEnv, timeout: 120000, maxBuffer: 8 * 1024 * 1024 });
    return { code: 0, stdout: result.stdout, stderr: result.stderr, out };
  } catch (error) {
    const result = error as Error & { code: number; stdout: string; stderr: string };
    return { code: result.code, stdout: result.stdout, stderr: result.stderr, out };
  }
}

test('a document CSV renders 300 ordered files and records its digest without embedding row metadata', async () => {
  const result = await fieldBatch('filename,place,size,c2pa,imprint,durable\n' + Array.from({ length: 300 }, (_, index) => `card-${index + 1},Hall ${index + 1},30,,,\n`).join(''), 'document-300');
  assert.equal(result.code, 0, result.stderr);
  const envelope = JSON.parse(result.stdout);
  assert.equal(envelope.result.summary.rendered, 300);
  assert.equal(envelope.result.rows.length, 300);
  assert.equal((await readdir(result.out)).filter(name => name.endsWith('.svg')).length, 300);
  for (let row = 1; row <= 300; row++) assert.match(await readFile(join(result.out, `card-${row}.svg`), 'utf8'), new RegExp(`Hall ${row}</tspan>`));
  const svg = await readFile(join(result.out, 'card-300.svg'), 'utf8');
  assert.match(svg, /Hall 300/);
  assert.doesNotMatch(svg, /North hall|card-300|\$field|field\.|c2pa|lolly:imprint/i);
  assert.doesNotMatch(svg.match(/<metadata>[\s\S]*?<\/metadata>/)?.[0] ?? '', /Hall 300|place|size/);
  const { createHash } = await import('node:crypto');
  const receipt = JSON.parse(await readFile(join(result.out, '.lolly-batch.json'), 'utf8'));
  assert.equal(receipt.template.sha256, createHash('sha256').update(await readFile(document)).digest('hex'));
  assert.ok(receipt.rows.every((row: { row: number }, index: number) => row.row === index + 1));
});

test('document rows render the frame from a flag, an overriding s column, or the sole artboard', async () => {
  const cells = ['South hall,Sunday 15 March', 'East wing,Monday 16 March'];
  for (const workers of [[], ['--jobs=2']]) {
    for (const mode of ['flag', 'column', 'sole']) {
      const text = mode === 'column' ? `place,date,s\n${cells.map(row => `${row},card`).join('\n')}\n` : `place,date\n${cells.join('\n')}\n`;
      const flags = mode === 'flag' ? ['--s=card'] : mode === 'column' ? ['--s=missing'] : [];
      const result = await fieldBatch(text, `artboard-${mode}-${workers.length}`, [...flags, '--no-provenance', ...workers], fieldsFixture);
      assert.equal(result.code, 0, result.stderr);
      for (const [index, cell] of cells.entries()) {
        const svg = await readFile(join(result.out, `${index + 1}.svg`), 'utf8');
        for (const words of cell.split(',')) assert.ok(svg.includes(words), words);
        assert.match(svg, /<text/);
        assert.doesNotMatch(svg, /North hall|Saturday 14 March|c2pa|lolly:imprint/i);
      }
    }
  }
});

test('document batch render dimensions match a single run and reach workers', async () => {
  const flags = ['--s=card', '--text=live', '--width=148', '--height=74', '--unit=mm', '--dpi=144', '--no-provenance', '--format=svg'];
  const single = join(root, 'single.svg');
  await exec(process.execPath, [entry, 'run', 'design', `--document=${fieldsFixture}`, '--field.place=South hall', '--field.date=Sunday 15 March', `--output=${single}`, ...flags], { env: designEnv, timeout: 45000 });
  const expected = await readFile(single, 'utf8');
  assert.match(expected, /width="148mm"/);
  assert.match(expected, /height="74mm"/);
  for (const workers of [[], ['--jobs=2']]) {
    const result = await fieldBatch('place,date\nSouth hall,Sunday 15 March\n', `dimensions-${workers.length}`, [...flags, ...workers], fieldsFixture);
    assert.equal(result.code, 0, result.stderr);
    assert.equal(await readFile(join(result.out, '1.svg'), 'utf8'), expected);
  }
});

test('overlong document rows give only the terminal length refusal before rendering', async () => {
  for (const flags of [[], ['--jobs=2']]) {
    const result = await fieldBatch(`place\nSouth hall\nEast wing\n${'x'.repeat(41)}\n`, `length-${flags.length}`, flags);
    assert.equal(result.code, 4, result.stderr);
    assert.ok(result.stderr.split('\n').includes('row 3: /fields/place: Place: use up to 40 characters.'), result.stderr);
    assert.doesNotMatch(result.stderr + result.stdout, /The full value has been kept/);
    assert.equal(JSON.parse(result.stdout).result.summary.rendered, 0);
  }
});

test('all bad document rows are listed before any render, including blank and missing required cells', async () => {
  for (const flags of [[], ['--jobs=2']]) {
    const suffix = flags.length ? 'workers' : 'simple';
    const result = await fieldBatch('place,size\nGood,30\n,30\nToo big,90\n', `bad-fields-${suffix}`, flags);
    assert.equal(result.code, 4, result.stderr);
    const envelope = JSON.parse(result.stdout);
    assert.deepEqual(envelope.result.rows.map((row: { row: number }) => row.row), [2, 3]);
    assert.match(envelope.result.rows[0].error, /\/fields\/place/);
    assert.match(envelope.result.rows[1].error, /\/fields\/size/);
    assert.equal(envelope.result.summary.rendered, 0);
    assert.equal((await readdir(result.out)).filter(name => name.endsWith('.svg')).length, 0);
  }
  for (const [header, row, field] of [['size', '30', 'place'], ['place,typo', 'Hall,', 'typo']]) {
    const result = await fieldBatch(`${header}\n${row}\n`, `bad-${field}`);
    assert.equal(result.code, 4, result.stderr);
    assert.match(result.stderr, new RegExp(`/fields/${field}`));
  }
  const duplicates = await fieldBatch('filename,place\nsame,First\nsame,Second\n', 'duplicate-output');
  assert.equal(duplicates.code, 4, duplicates.stderr);
  assert.match(duplicates.stderr, /duplicate output/);
});

test('production document workers retain names, row numbers and source digest', async () => {
  const result = await fieldBatch('place\nFirst\nSecond\n', 'document-workers', ['--jobs=2']);
  assert.equal(result.code, 0, result.stderr);
  assert.match(await readFile(join(result.out, '1.svg'), 'utf8'), /First/);
  assert.match(await readFile(join(result.out, '2.svg'), 'utf8'), /Second/);
  const receipt = JSON.parse(await readFile(join(result.out, '.lolly-batch.json'), 'utf8'));
  assert.match(receipt.snapshot.template.sha256, /^[0-9a-f]{64}$/);
  assert.deepEqual(receipt.rows.map((row: { row: number }) => row.row), [1, 2]);
});

test('rules tool batches require trust and refuse field errors before browser rendering', async () => {
  const { compileDesignTool } = await import('../engine/src/design-tool/compiler.ts');
  const { newDesignToolDraft } = await import('../engine/src/design-tool/draft.ts');
  const { buildLollyFile } = await import('../shells/web/src/lib/lolly-pack.ts');
  const draft = newDesignToolDraft([{ id: 'card', label: 'Card', width: 200, height: 60, background: '#ffffff', boxes: [{ id: 'title', kind: 'text', text: 'Sample' }] }], 'Lolly Demo card');
  draft.inputs = [{ input: { id: 'place', label: 'Place', type: 'text', maxLength: 8, required: true, default: 'Hall' }, targets: [{ variantId: 'card', layerId: 'title', property: 'text' }] }];
  const compiled = compileDesignTool({ ...draft, compilerVersion: 1, rendererDigest: 'fixture', css: '', dependencies: [] }, { source: '', styles: '' });
  const packed = await buildLollyFile({ kind: 'tool', session: null, toolId: draft.id, toolVersion: draft.version, name: draft.name, userAssets: [], tool: { id: draft.id, version: draft.version, trust: 'custom', files: Object.fromEntries(Object.entries(compiled.files).map(([path, value]) => [path, typeof value === 'string' ? new TextEncoder().encode(value) : value])) } });
  const tool = join(root, 'card.lolly'), rows = join(root, 'rules.csv'), out = join(root, 'rules-output');
  await writeFile(tool, new Uint8Array(await packed.blob.arrayBuffer()));
  await writeFile(rows, 'place\nHall\nFar too long\n');
  for (const [flags, code, pattern] of [[[], 2, /trust-tool/], [['--trust-tool'], 4, /\/fields\/place/], [['--trust-tool', '--jobs=2'], 4, /\/fields\/place/]] as Array<[string[], number, RegExp]>) {
    await assert.rejects(exec(process.execPath, [entry, 'batch', rows, `--tool=${tool}`, `--out-dir=${out}`, '--json', ...flags], { env, timeout: 45000 }), (error: Error & { code?: number; stdout?: string; stderr?: string }) => {
      assert.equal(error.code, code, String(error.stderr ?? ''));
      assert.match((error.stdout ?? '') + (error.stderr ?? ''), pattern);
      return true;
    });
    if (existsSync(out)) assert.equal((await readdir(out)).filter(name => /\.(png|svg|pdf)$/.test(name)).length, 0);
  }
  await writeFile(rows, 'place\nHall\n');
  const planned = await exec(process.execPath, [entry, 'batch', rows, `--tool=${tool}`, '--trust-tool', '--dry-run', '--json', `--out-dir=${out}`], { env, timeout: 45000 });
  const plan = JSON.parse(planned.stdout).result;
  assert.match(plan.snapshot.template.sha256, /^[0-9a-f]{64}$/);
  assert.equal(plan.jobs[0].error, undefined);
});

test('field rows use the validated source snapshot after the source file changes', async () => {
  const { loadBatchSource, sourceBatchRows } = await import('../shells/cli/src/batch-source.ts');
  const path = join(root, 'snapshot.json');
  await writeFile(path, await readFile(document));
  const source = await loadBatchSource({ document: path });
  assert.ok(source);
  const changed = JSON.parse(await readFile(path, 'utf8'));
  changed.boxes.find((box: { id: string }) => box.id === 'title').fontSize = 48;
  await writeFile(path, JSON.stringify(changed));
  const row = sourceBatchRows('place\nEast hall\n', source)[0]!;
  source.validate(row);
  const values = source.inputValues(row)!;
  assert.equal((values.boxes as Array<Record<string, unknown>>).find(box => box.id === 'title')!.fontSize, 24);
  assert.equal(source.params(row).document, undefined);
});

test('three fixture rows produce three cards with two invented organisations and lolly check measures both', async () => {
  const { mkdir } = await import('node:fs/promises');
  const { checkFile } = await import('../packages/node-shell/src/check.ts');
  const { loadBatchSource, sourceBatchRows } = await import('../shells/cli/src/batch-source.ts');

  const guestsRoot = join(root, 'guests');
  const svgMark = (colour: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60"><rect width="120" height="60" fill="${colour}"/></svg>`;
  const writeKit = async (id: string, label: string, short: string, primary: string, secondary: string) => {
    const dir = join(guestsRoot, id);
    await mkdir(dir, { recursive: true });
    const kit = {
      schemaVersion: 1 as const,
      id,
      label,
      short,
      logos: { light: { id: `guests/${id}/light`, version: 1 } },
      colours: [
        { role: 'primary' as const, name: 'Primary', value: primary },
        { role: 'secondary' as const, name: 'Secondary', value: secondary },
      ],
      rules: { minSize: { px: 24 }, clearSpace: { value: 0.25, unit: 'mark-height' as const } },
    };
    await writeFile(join(dir, 'kit.json'), JSON.stringify(kit, null, 2));
    await writeFile(join(dir, 'light.svg'), svgMark(primary));
    return kit;
  };

  const kelpKit = await writeKit('kelp-bay-fc', 'Kelp Bay Football Club', 'KBFC', '#124e66', '#d3d9d4');
  const harbourKit = await writeKit('harbour-shire', 'Harbour Shire', 'HS', '#1f3a5f', '#4d648d');
  const northwindKit = await writeKit('northwind-it', 'Northwind IT', 'NWIT', '#2d4739', '#6b8e78');

  // Also test a local brand-page folder for one fixture row.
  const { buildBrandPage } = await import('../engine/src/brand-page.ts');
  const { lollyDemoPageInput } = await import('./fixtures/brand-page/lolly-demo.ts');
  const brandPageDir = join(root, 'lolly-demo-page');
  const page = await buildBrandPage(await lollyDemoPageInput());
  for (const file of page.files) {
    const dest = join(brandPageDir, file.path);
    await mkdir(join(dest, '..'), { recursive: true });
    await writeFile(dest, file.bytes);
  }

  const fixtureDoc = join(root, 'fixture-card.json');
  await writeFile(fixtureDoc, JSON.stringify({
    $fields: {
      home: { label: 'Home club', type: 'guest', required: true },
      away: { label: 'Away club', type: 'guest', required: true },
    },
    boxes: [
      { id: 'card', $artboard: true, x: 0, y: 0, w: 800, h: 400, bg: '#ffffff' },
      { id: 'home-mark', $in: 'card', kind: 'image', x: 60, y: 80, w: 160, h: 80, image: 'guests/kelp-bay-fc/light', $field: 'home.mark' },
      { id: 'home-name', $in: 'card', kind: 'text', x: 60, y: 180, w: 280, h: 40, text: 'Kelp Bay Football Club', plainText: true, fitText: false, $field: 'home.name' },
      { id: 'away-mark', $in: 'card', kind: 'image', x: 460, y: 80, w: 160, h: 80, image: 'guests/harbour-shire/light', $field: 'away.mark' },
      { id: 'away-name', $in: 'card', kind: 'text', x: 460, y: 180, w: 280, h: 40, text: 'Harbour Shire', plainText: true, fitText: false, $field: 'away.name' },
    ],
  }));

  const fixtureCsv = join(root, 'fixtures.csv');
  await writeFile(fixtureCsv, [
    'filename,home,away,away.name,away.short,away.primary',
    'round-1,kelp-bay-fc,harbour-shire,,,',
    `round-2,kelp-bay-fc,${brandPageDir},,,`,
    'round-3,northwind-it,,Harbour Shire Bare,HSB,#1b3b6f',
  ].join('\n') + '\n');

  const batchSource = await loadBatchSource({ document: fixtureDoc, guestsRoot });
  assert.ok(batchSource);
  const parsedRows = sourceBatchRows(await readFile(fixtureCsv, 'utf8'), batchSource);
  assert.equal(parsedRows.length, 3);
  await batchSource.prepare!(parsedRows);

  // Row 1: two kit ids (Kelp Bay Football Club vs Harbour Shire)
  batchSource.validate(parsedRows[0]!);
  const round1Values = batchSource.inputValues(parsedRows[0]!)!;
  const r1Boxes = round1Values.boxes as Array<Record<string, unknown>>;
  assert.equal(r1Boxes.find(b => b.id === 'home-name')!.text, 'Kelp Bay Football Club');
  assert.equal(r1Boxes.find(b => b.id === 'away-name')!.text, 'Harbour Shire');

  // Row 2: kit id + local brand-page folder (Kelp Bay Football Club vs Lolly Demo)
  batchSource.validate(parsedRows[1]!);
  const round2Values = batchSource.inputValues(parsedRows[1]!)!;
  const r2Boxes = round2Values.boxes as Array<Record<string, unknown>>;
  assert.equal(r2Boxes.find(b => b.id === 'home-name')!.text, 'Kelp Bay Football Club');
  assert.equal(r2Boxes.find(b => b.id === 'away-name')!.text, 'Lolly Demo');

  // Row 3: kit id + bare guest columns (Northwind IT vs bare Harbour Shire Bare, drawing name on colour)
  batchSource.validate(parsedRows[2]!);
  const round3Values = batchSource.inputValues(parsedRows[2]!)!;
  const r3Boxes = round3Values.boxes as Array<Record<string, unknown>>;
  assert.equal(r3Boxes.find(b => b.id === 'home-name')!.text, 'Northwind IT');
  assert.equal(r3Boxes.find(b => b.id === 'away-name')!.text, 'Harbour Shire Bare');
  assert.equal(r3Boxes.find(b => b.id === 'away-mark')!.kind, 'text');
  assert.equal(r3Boxes.find(b => b.id === 'away-mark')!.text, 'HSB');
  assert.equal(r3Boxes.find(b => b.id === 'away-mark')!.bg, '#1b3b6f');

  // Verify checkFile measures BOTH organisations' marks on card 1.
  const report = await checkFile(
    new TextEncoder().encode(JSON.stringify({ toolId: 'design', values: round1Values })),
    'round-1.json',
    { browser: 'off', designSystem: null, textMeasure: false, partnerKits: [kelpKit, harbourKit] },
  );
  const noteText = report.families.brand.reason ?? '';
  assert.match(noteText, /Kelp Bay Football Club: measured 1 partner mark/);
  assert.match(noteText, /Harbour Shire: measured 1 partner mark/);

  // Brand-page URL from a link is refused (LINK_LOCAL_PATH).
  const linkSource = await loadBatchSource({ document: fixtureDoc, guestsRoot, linkParams: new Set(['away']) });
  const linkRows = sourceBatchRows(`home,away\nkelp-bay-fc,https://example.org/brand/harbour-shire/\n`, linkSource);
  await assert.rejects(() => linkSource!.prepare!(linkRows), /came from a link/);
  assert.ok(northwindKit);
});

// SPDX-License-Identifier: MPL-2.0
/**
 * "Wrong file, exit 0" is the worst thing this CLI can do - these cases pin that it
 * doesn't.
 *
 * Every case here corresponds to a defect where the shell produced a plausible-looking
 * artifact and reported success:
 *
 *   1. HTML SUBSTITUTION. `--export=svg --output=aa.svg` on an HTML-layout tool wrote
 *      aa.HTML, exit 0, and aa.svg never existed. Now the run fails, nothing is written
 *      at the requested path, and the HTML artifact exists only behind --html-fallback.
 *   2. VECTOR ESCALATION. svg/emf/eps/dxf never tried the browser tier, even though the
 *      web shell's HTML→SVG walker produces real vector for exactly that case.
 *   3. FORMAT MISMATCH. `--export=avif` wrote PNG bytes under the .avif name.
 *   4. ENCRYPTED LINKS. `--zx=<token>` with a missing or wrong password rendered the
 *      tool's DEFAULTS and exited 0.
 *   5. PRINT PREP. `--bleed --marks` on a format that cannot carry page geometry was a
 *      byte-for-byte no-op with no warning.
 *   6. BROWSER ESCALATION was keyed on error PROSE across a submodule boundary.
 *   7. Unknown flags were swallowed silently.
 *   8. The --output EXTENSION was decoration. `--output=times.csv` on a tool that does
 *      not declare csv fell through to the tool's first format and wrote PNG under the
 *      .csv name, exit 0 - while `--export=csv` on the same tool exited 2.
 *   9. `--export`/`--format` on a TRANSFORM tool (file in → bytes out) was accepted and
 *      dropped: the reserved param never reaches an exportFile hook, so `--export=png`
 *      printed a success line for a file full of JPEG.
 *
 * Hermetic, like tests/cli-redact-instructions.test.ts: a fixture repo pinned via
 * LOLLY_ROOT, and LOLLY_WEB_DIST pointed at a directory with no built shell so the
 * browser tier is deterministically absent and no Chromium is ever launched. The
 * WORKING half of the escalation (a real SVG out of an HTML-layout tool) needs a built
 * shell and a browser, so it is verified by hand, not here; what is pinned here is that
 * the escalation is attempted and that its failure is loud.
 *
 * Run with: node --test tests/cli-fail-loud.test.ts
 */

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { configureOutput, resetOutput, recordedWarnings, strictExitCode } from '../shells/cli/src/output.ts';
import { exitCodeFor } from '../shells/cli/src/exit-codes.ts';
import { checkRunInputs } from '../shells/cli/src/input-findings.ts';
import { validateDocument } from '../engine/src/document-api.ts';
import type { ToolManifest } from '../engine/src/loader.ts';
import { packQuery } from '../engine/src/url-pack.ts';
import { packEncrypted } from '../engine/src/url-pack.ts';
import { sniffFormat, assertFormatBytes, FormatMismatchError } from '../packages/node-shell/src/format-sniff.ts';

const root = await mkdtemp(join(tmpdir(), 'lolly-fail-loud-'));
after(() => rm(root, { recursive: true, force: true }));

function manifest(id: string, formats: string[]): string {
  return JSON.stringify({
    id,
    name: id,
    version: '1.0.0',
    engineVersion: '^1.0.0',
    status: 'community',
    render: { width: 120, height: 80, formats },
    inputs: [{ id: 'label', type: 'text', label: 'Label', default: 'hello' }],
  });
}

// layout-tool: an HTML layout with TWO drawable children, so the bridge's rootSvgOf
// answers null (a container with two children is a layout, not a wrapper) - the exact
// shape that used to trigger the silent svg→html substitution.
const LAYOUT_TEMPLATE = '<div><p>{{label}}</p><p>second box</p></div>';
// vec-tool: a native <svg>, so the DOM-free path succeeds and nothing escalates.
const VEC_TEMPLATE =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80" width="120" height="80">' +
  '<rect width="120" height="80" fill="#3cb44b"/></svg>';

await mkdir(join(root, 'catalog', 'tools'), { recursive: true });
await mkdir(join(root, 'catalog', 'assets'), { recursive: true });
await writeFile(
  join(root, 'catalog', 'tools', 'index.json'),
  JSON.stringify({ version: '1', tools: [{ id: 'layout-tool' }, { id: 'vec-tool' }, { id: 'xform-tool' }] }),
);
await writeFile(join(root, 'catalog', 'assets', 'index.json'), JSON.stringify({ assets: [] }));

for (const [id, template, formats] of [
  ['layout-tool', LAYOUT_TEMPLATE, ['svg', 'png']],
  ['vec-tool', VEC_TEMPLATE, ['svg', 'png', 'avif']],
] as Array<[string, string, string[]]>) {
  await mkdir(join(root, 'tools', id), { recursive: true });
  await writeFile(join(root, 'tools', id, 'tool.json'), manifest(id, formats));
  await writeFile(join(root, 'tools', id, 'template.html'), template);
}

// xform-tool: an on-device transform (file in → bytes out). Its output container is
// dictated by the file it was given, so a reserved `format`/`export` has nothing to act
// on - accepting one printed a success line for a mislabelled file.
await mkdir(join(root, 'tools', 'xform-tool'), { recursive: true });
await writeFile(join(root, 'tools', 'xform-tool', 'tool.json'), JSON.stringify({
  id: 'xform-tool',
  name: 'xform-tool',
  version: '1.0.0',
  engineVersion: '^1.0.0',
  status: 'community',
  render: { width: 10, height: 10, formats: ['png'] },
  hooks: { exportFile: true },
  inputs: [{ id: 'source', type: 'file', label: 'Source' }],
}));
await writeFile(join(root, 'tools', 'xform-tool', 'template.html'), '<div>transform</div>');
await writeFile(
  join(root, 'tools', 'xform-tool', 'hooks.js'),
  'function exportFile(){ return { bytes: new Uint8Array([1,2,3]), filename: "out.bin" }; }\n',
);

// broken-tool: its onInit throws, so the runtime records a hookError and
// assertRenderOk refuses - the RenderIntegrityError the escalation-gating case below
// asserts on. Written HERE with the rest of the fixture rather than inside that test:
// the content resolver walks the packs once per process (as the profile view it
// replaced was built once), so a tool directory created after the first resolution is
// not part of this root's tool set.
await mkdir(join(root, 'tools', 'broken-tool'), { recursive: true });
await writeFile(join(root, 'tools', 'broken-tool', 'tool.json'), JSON.stringify({
  id: 'broken-tool', name: 'broken-tool', version: '1.0.0', engineVersion: '^1.0.0', status: 'community',
  render: { width: 120, height: 80, formats: ['svg'] }, hooks: { onInit: true }, inputs: [],
}));
await writeFile(join(root, 'tools', 'broken-tool', 'template.html'), VEC_TEMPLATE);
await writeFile(
  join(root, 'tools', 'broken-tool', 'hooks.js'),
  'function onInit() { throw new Error("deliberate hook failure"); }\n',
);

const checkedManifest: ToolManifest = {
  id: 'checked-tool', name: 'Lolly Demo', version: '1.0.0', engineVersion: '^1.0.0', status: 'community',
  render: { width: 120, height: 80, formats: ['svg'] },
  inputs: [
    { id: 'picture', type: 'asset', label: 'Picture' },
    { id: 'certKind', type: 'select', label: 'Kind', default: 'completion', urlKey: 'ck',
      options: ['completion', 'achievement', 'award', 'appreciation'].map(value => ({ value, label: value })) },
    { id: 'count', type: 'number', label: 'Count', min: 1, max: 5, default: 1 },
    { id: 'enabled', type: 'boolean', label: 'Enabled', default: true },
  ],
};
for (const m of [checkedManifest, {
  ...checkedManifest, id: 'design', inputs: [{ id: 'boxes', label: 'Layers', type: 'blocks', fields: [
    { id: 'id', type: 'text' }, { id: 'kind', type: 'text' }, { id: 'image', type: 'asset' },
    { id: 'x', type: 'number' }, { id: 'y', type: 'number' }, { id: 'w', type: 'number' }, { id: 'h', type: 'number' },
  ] }],
}]) {
  await mkdir(join(root, 'tools', m.id), { recursive: true });
  await writeFile(join(root, 'tools', m.id, 'tool.json'), JSON.stringify(m));
  await writeFile(join(root, 'tools', m.id, 'template.html'), VEC_TEMPLATE.replace('</svg>', '{{#each boxes}}{{#if image}}<image href="{{asset image}}" width="20" height="20"/>{{/if}}{{/each}}</svg>'));
}

// Pin the run → bridge chain to the fixture BEFORE the first import, and pin the
// browser tier to a directory with no built shell so it is deterministically absent.
process.env.LOLLY_ROOT = root;
process.env.LOLLY_WEB_DIST = join(root, 'no-such-dist');
delete process.env.LOLLY_WEB_BASE;
const { runToolCli, needsBrowserTier, unknownFlags } = await import('../shells/cli/src/run.ts');

/**
 * Run the CLI, capturing the stderr it would print. `stderr` is filled in whether the
 * run resolves or throws - several of these cases care about what was printed BEFORE a
 * failure (the escalation note), which a return value alone cannot carry.
 */
async function run(args: Parameters<typeof runToolCli>[0]): Promise<{ stderr: string }> {
  const chunks: string[] = [];
  const result = { get stderr() { return chunks.join(''); } };
  const orig = process.stderr.write.bind(process.stderr);
  (process.stderr as { write: unknown }).write = (s: string) => { chunks.push(String(s)); return true; };
  try {
    await runToolCli(args);
    return result;
  } finally {
    (process.stderr as { write: unknown }).write = orig;
  }
}

let seq = 0;
const outPath = (ext: string): string => join(root, `out-${seq++}.${ext}`);

// ── 1. the HTML substitution, the highest-risk previously-untested behaviour ──

test('an unproducible format FAILS instead of writing HTML under the requested name', async () => {
  const out = outPath('svg');
  await assert.rejects(
    () => run({ toolId: 'layout-tool', params: {}, outputPath: out, format: 'svg' }),
    (e: Error & { code?: string }) => {
      assert.match(e.message, /Cannot export "svg"/);
      // Both halves named: no browser-free path AND the tier that could is missing.
      assert.match(e.message, /No browser-free path/);
      assert.match(e.message, /No built web shell/);
      assert.match(e.message, /No file was written/);
      // A typed marker, so `lolly smoke` can classify this without reading prose.
      assert.equal(e.code, 'FORMAT_UNAVAILABLE');
      return true;
    },
  );
  assert.equal(existsSync(out), false, 'nothing may be written at the requested path');
  assert.equal(existsSync(out.replace(/\.svg$/, '.html')), false, 'and no renamed HTML sibling either');
});

test('--html-fallback is the ONLY way to get HTML, and it says the name changed', async () => {
  const out = outPath('svg');
  const { stderr } = await run({ toolId: 'layout-tool', params: {}, outputPath: out, format: 'svg', htmlFallback: true });
  const html = out.replace(/\.svg$/, '.html');
  assert.equal(existsSync(out), false, 'the requested .svg is still never written');
  assert.equal(existsSync(html), true, 'the opted-in HTML artifact is');
  assert.match(stderr, /--html-fallback was given/);
  assert.match(stderr, /NOT the name you asked for/);
});

test('a tool that CAN make the format is untouched by any of this', async () => {
  const out = outPath('svg');
  await run({ toolId: 'vec-tool', params: {}, outputPath: out, format: 'svg' });
  assert.equal(existsSync(out), true);
});

// ── 2. vector formats escalate to the browser tier ───────────────────────────

test('svg on an HTML-layout tool ESCALATES to the browser tier before giving up', async () => {
  const out = outPath('svg');
  const chunks: string[] = [];
  const orig = process.stderr.write.bind(process.stderr);
  (process.stderr as { write: unknown }).write = (s: string) => { chunks.push(String(s)); return true; };
  try {
    await assert.rejects(() => runToolCli({ toolId: 'layout-tool', params: {}, outputPath: out, format: 'svg' }));
  } finally {
    (process.stderr as { write: unknown }).write = orig;
  }
  // The note is printed before the tier is tried, so it survives the rejection.
  assert.match(chunks.join(''), /Escalating to the browser render tier/);
});

test('escalation is gated on the error TYPE, not its wording', async () => {
  // A RenderIntegrityError means this runtime's own render is broken; re-running it in a
  // browser would only launder the bug, so it must NOT escalate. Modelled by a tool whose
  // onInit throws - the runtime records it in hookErrors and assertRenderOk refuses.
  const out = outPath('svg');
  const chunks: string[] = [];
  const orig = process.stderr.write.bind(process.stderr);
  (process.stderr as { write: unknown }).write = (s: string) => { chunks.push(String(s)); return true; };
  try {
    await assert.rejects(
      () => runToolCli({ toolId: 'broken-tool', params: {}, outputPath: out, format: 'svg' }),
      (e: Error) => {
        assert.equal(e.name, 'RenderIntegrityError');
        assert.match(e.message, /render produced no usable output/);
        return true;
      },
    );
  } finally {
    (process.stderr as { write: unknown }).write = orig;
  }
  assert.doesNotMatch(chunks.join(''), /Escalating/, 'a broken render must not be re-run elsewhere');
  assert.equal(existsSync(out), false);
});

// ── 3. the encoder returned a different format than requested ────────────────

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);

test('sniffFormat identifies the containers the CLI writes', () => {
  assert.equal(sniffFormat(PNG_BYTES), 'png');
  assert.equal(sniffFormat(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), 'jpg');
  assert.equal(sniffFormat(new TextEncoder().encode('%PDF-1.7\n')), 'pdf');
  assert.equal(sniffFormat(new TextEncoder().encode('<?xml version="1.0"?><svg xmlns="x"/>')), 'svg');
  assert.equal(sniffFormat(new TextEncoder().encode('%!PS-Adobe-3.0 EPSF-3.0')), 'eps');
  assert.equal(sniffFormat(new Uint8Array([0x76, 0x2f, 0x31, 0x01])), 'exr');
  // RIFF….WEBP
  const webp = new Uint8Array(16);
  webp.set(new TextEncoder().encode('RIFF'), 0);
  webp.set(new TextEncoder().encode('WEBP'), 8);
  assert.equal(sniffFormat(webp), 'webp');
  // No opinion on something unrecognised - "unknown" must never mean "wrong".
  assert.equal(sniffFormat(new TextEncoder().encode('id,name\n1,x\n')), null);
});

test('PNG bytes requested as avif are REFUSED, not written', () => {
  assert.throws(
    () => assertFormatBytes('avif', PNG_BYTES),
    (e: FormatMismatchError) => {
      assert.equal(e.name, 'FormatMismatchError');
      assert.equal(e.requested, 'avif');
      assert.equal(e.produced, 'png');
      assert.match(e.message, /No file was written/);
      // The refusal must not be swallowable by the HTML-fallback signature, the same
      // discipline deepSourceRefusal keeps in packages/node-shell/src/raster.ts.
      assert.doesNotMatch(e.message, /browser engine|needs a browser|requires an|<svg>|no built web shell|chromium/i);
      return true;
    },
  );
});

test('the sniff only ever fires on a positive identification of something else', () => {
  assertFormatBytes('png', PNG_BYTES);                                    // right container
  assertFormatBytes('json', PNG_BYTES);                                   // unchecked format
  assertFormatBytes('avif', new TextEncoder().encode('who knows'));       // unrecognised bytes
  assertFormatBytes('pdf-cmyk', new TextEncoder().encode('%PDF-1.7'));    // variant of a container
});

// ── 4. encrypted share links ─────────────────────────────────────────────────

const ZX = (await packEncrypted('label=from%20the%20locked%20link', 'hunter2'))!;

test('a zx link with the right password renders the ENCRYPTED state', async () => {
  const out = outPath('svg');
  await run({ toolId: 'vec-tool', params: { zx: ZX, 'link-password': 'hunter2' }, outputPath: out, format: 'svg' });
  assert.equal(existsSync(out), true);
});

test('a zx link with NO password fails; it never renders defaults', async () => {
  const out = outPath('svg');
  await assert.rejects(
    () => run({ toolId: 'vec-tool', params: { zx: ZX }, outputPath: out, format: 'svg' }),
    /password-protected link .* no password was given/s,
  );
  assert.equal(existsSync(out), false);
});

test('a zx link with the WRONG password fails; it never renders defaults', async () => {
  const out = outPath('svg');
  await assert.rejects(
    () => run({ toolId: 'vec-tool', params: { zx: ZX, 'link-password': 'nope' }, outputPath: out, format: 'svg' }),
    /the password is wrong, or the token is truncated or tampered with/,
  );
  assert.equal(existsSync(out), false);
});

test('a password on a format that cannot carry one fails with exit 4, writes nothing and never repeats it', async () => {
  const out = join(root, 'never-locked.svg');
  await assert.rejects(
    () => run({ toolId: 'vec-tool', params: { password: 'Zq7-right-password' }, outputPath: out, format: 'svg' }),
    (error: Error & { exit?: number; kind?: string }) => error.exit === 4 && error.kind === 'PASSWORD_UNAVAILABLE'
      && /"svg" file cannot carry a password, so nothing was written/.test(error.message) && !error.message.includes('Zq7-right-password'),
  );
  assert.equal(existsSync(out), false);
});

test('a utility that does not lock its file fails with exit 4 and writes nothing', async () => {
  const input = join(root, 'to-transform.txt');
  await writeFile(input, 'plain bytes');
  const out = join(root, 'never-locked.bin');
  await assert.rejects(
    () => run({ toolId: 'xform-tool', params: { source: input, password: 'Zq7-right-password' }, outputPath: out }),
    (error: Error & { exit?: number; kind?: string }) => error.exit === 4 && error.kind === 'PASSWORD_NOT_APPLIED' && !error.message.includes('Zq7-right-password'),
  );
  assert.equal(existsSync(out), false);
});

test('--password stands in for --link-password when the link is encrypted', async () => {
  const out = outPath('svg');
  await run({ toolId: 'vec-tool', params: { zx: ZX, password: 'hunter2' }, outputPath: out, format: 'svg' });
  assert.equal(existsSync(out), true);
});

// ── 5. print prep that cannot be applied ─────────────────────────────────────

test('--bleed/--marks on a format that cannot carry page geometry is refused', async () => {
  const cases: Array<Record<string, string>> = [{ bleed: '3mm' }, { marks: 'crop,reg' }];
  for (const dims of cases) {
    const out = outPath('png');
    await assert.rejects(
      () => run({ toolId: 'vec-tool', params: dims, outputPath: out, format: 'png' }),
      (e: Error) => {
        assert.match(e.message, /cannot be applied to "png"/);
        assert.match(e.message, /pdf, pdf-cmyk, cmyk-tiff/);
        assert.match(e.message, /No file was written/);
        return true;
      },
    );
    assert.equal(existsSync(out), false, 'a silent no-op would have written a file here');
  }
});

test('a format that CAN carry page geometry is not refused by that check', async () => {
  // It still fails (no browser tier in this fixture), but for the tier reason, never
  // "--bleed cannot be applied" - the allowlist must not be over-broad.
  const out = outPath('pdf');
  await assert.rejects(
    () => run({ toolId: 'vec-tool', params: { bleed: '3mm' }, outputPath: out, format: 'pdf' }),
    (e: Error) => {
      assert.doesNotMatch(e.message, /cannot be applied/);
      return true;
    },
  );
});

// ── 6. the browser-escalation sentinel ───────────────────────────────────────

test('needsBrowserTier prefers a typed sentinel over prose', () => {
  assert.equal(needsBrowserTier(Object.assign(new Error('anything at all'), { code: 'NEEDS_BROWSER' })), true);
  assert.equal(needsBrowserTier(Object.assign(new Error('anything at all'), { needsBrowser: true })), true);
  assert.equal(needsBrowserTier(new Error('anything at all')), false);
});

test('needsBrowserTier still accepts the prose already shipped by tools', () => {
  // The string form (what the older tests and the MCP twin call it with).
  assert.equal(needsBrowserTier('Redacting this file needs a browser canvas.'), true);
  assert.equal(needsBrowserTier('PDF redaction is not available in this app.'), true);
  // THE BUG: convert-image's hook says "isn't", the old regex demanded "not".
  assert.equal(needsBrowserTier("Image conversion isn't available in this app."), true);
  assert.equal(needsBrowserTier('Image conversion isn’t available in this app.'), true);
  // A verification failure is never mistaken for a missing capability.
  assert.equal(needsBrowserTier('Verification failed: the rebuilt PDF still carries Info.'), false);
  assert.equal(needsBrowserTier(null), false);
  assert.equal(needsBrowserTier(undefined), false);
});

// ── 7. unknown flags ─────────────────────────────────────────────────────────

test('unknownFlags names typos and stays quiet about everything legitimate', () => {
  const m = {
    inputs: [
      { id: 'url', type: 'text', urlKey: 'u' },
      { id: 'rows', type: 'blocks' },
      { id: 'size', type: 'vector' },
    ],
  };
  assert.deepEqual(unknownFlags({ urll: 'x' }, m), ['urll']);
  assert.deepEqual(unknownFlags({ url: 'x', u: 'y' }, m), []);              // id and urlKey alias
  assert.deepEqual(unknownFlags({ 'rows-data': 'r.csv' }, m), []);          // the data-file flag
  assert.deepEqual(unknownFlags({ 'size.w': '3' }, m), []);                 // a vector field
  assert.deepEqual(unknownFlags({ format: 'png', c2pa: '30', lang: 'de' }, m), []);   // reserved
  assert.deepEqual(unknownFlags({ 'press-profile': 'fogra39', 'html-fallback': '1', 'link-password': 'x' }, m), []);
});

test('an unknown flag warns but does not fail the render', async () => {
  const out = outPath('svg');
  const { stderr } = await run({ toolId: 'vec-tool', params: { labell: 'typo' }, outputPath: out, format: 'svg' });
  assert.match(stderr, /--labell is not an input of "vec-tool"/);
  assert.equal(existsSync(out), true, 'url mode is deliberately tolerant of extra params');
});

// ── 8. the --output EXTENSION is a format request, not decoration ─────────────
//
// `lolly meeting-planner --output=times.csv` used to write 113 KB of PNG into a file
// called .csv and exit 0: `formatFromOutput` returned null for an undeclared extension
// and the chain fell through to the tool's FIRST declared format. `--export=csv` on the
// same tool already exited 2, so the two spellings of one request disagreed.

test('an --output extension the tool does not declare is refused, not substituted', async () => {
  const out = outPath('csv');
  await assert.rejects(
    () => run({ toolId: 'vec-tool', params: {}, outputPath: out }),
    (e: Error & { exit?: number; kind?: string }) => {
      assert.equal(e.exit, 2);
      assert.equal(e.kind, 'UNDECLARED_FORMAT');
      assert.match(e.message, /asks for "\.csv"/);
      return true;
    },
  );
  assert.equal(existsSync(out), false, 'nothing is written under a name the format cannot fill');
});

test('an explicit --export still lets you choose your own filename', async () => {
  const out = join(root, `out-named-${seq++}.txt`);
  await run({ toolId: 'vec-tool', params: {}, outputPath: out, format: 'svg' });
  assert.equal(existsSync(out), true, 'naming the format is how you opt out of the extension check');
});

test('an --output with no extension at all still renders the default format', async () => {
  const out = join(root, `out-bare-${seq++}`);
  await run({ toolId: 'vec-tool', params: {}, outputPath: out });
  assert.equal(existsSync(out), true);
});

// ── 9. a transform tool has no render format to choose ───────────────────────
//
// `strip-data --source=photo.jpg --export=png --output=clean.png` wrote JPEG bytes,
// printed `✓ … → clean.png`, and exited 0: the reserved `format` param never reaches an
// exportFile hook, so the flag was accepted and dropped. Worse, `convert-image` declares
// its OWN `format` input, so `--format=png` was swallowed by the reserved param and the
// tool converted to its default WebP under a .png name.

test('--export on a transform tool is refused rather than dropped', async () => {
  await assert.rejects(
    () => run({ toolId: 'xform-tool', params: {}, outputPath: outPath('bin'), format: 'png' }),
    (e: Error & { exit?: number; kind?: string }) => {
      assert.equal(e.exit, 2);
      assert.equal(e.kind, 'UNSUPPORTED_FLAG');
      assert.match(e.message, /on-device transform/);
      return true;
    },
  );
});

test('--export-report on a transform tool is refused rather than ignored', async () => {
  // The transform path returns before the report is written, so an accepted flag
  // used to exit 0 with no report and no warning.
  const out = outPath('bin'), report = outPath('json');
  await assert.rejects(
    () => run({ toolId: 'xform-tool', params: { 'export-report': report }, outputPath: out }),
    (e: Error & { exit?: number; kind?: string }) => {
      assert.equal(e.exit, 2);
      assert.equal(e.kind, 'UNSUPPORTED_FLAG');
      assert.match(e.message, /on-device transform/);
      assert.match(e.message, /--export-report/);
      return true;
    },
  );
  assert.equal(existsSync(out), false);
  assert.equal(existsSync(report), false);
});

test('a transform tool still runs with no format flag at all', async () => {
  const out = join(root, `xform-${seq++}.bin`);
  await run({ toolId: 'xform-tool', params: {}, outputPath: out });
  assert.equal(existsSync(out), true);
});

// ── 10. --export-report reads the written file back ──────────────────────────
//
// The report compares what the run asked for with what the finished bytes hold, and
// is bound to those bytes by SHA-256. A requested size the file does not carry is a
// warning, so --strict can refuse a file that is not what was asked for.

test('--export-report writes a report bound to the bytes that were written', async () => {
  const out = outPath('svg'), report = outPath('json');
  await run({ toolId: 'vec-tool', params: { 'export-report': report }, outputPath: out, format: 'svg' });
  const written = await readFile(out);
  const r = JSON.parse(await readFile(report, 'utf8'));
  assert.equal(r.$format, 'lolly-export-report');
  assert.equal(r.output.sha256, createHash('sha256').update(written).digest('hex'));
  assert.equal(r.checks.find((c: { property: string }) => c.property === 'format').state, 'match');
  // The width row is read from the file, not echoed from a request: none was given.
  const width = r.checks.find((c: { property: string }) => c.property === 'width');
  assert.equal(width.state, 'reported');
  assert.equal(width.actual.value, Number(/<svg[^>]*\swidth="([\d.]+)/.exec(written.toString('utf8'))![1]));
});

test('--export-report compares a requested size with the size in the file, and --share is refused', async () => {
  const out = outPath('svg'), report = outPath('json');
  await run({ toolId: 'vec-tool', params: { 'export-report': report, width: '240', height: '160' }, outputPath: out, format: 'svg' });
  const r = JSON.parse(await readFile(report, 'utf8'));
  assert.equal(r.requested.width, 240);
  const width = r.checks.find((c: { property: string }) => c.property === 'width');
  assert.deepEqual(width.requested, { known: true, value: 240 });
  assert.equal(width.state, 'match');
  await assert.rejects(
    () => run({ toolId: 'vec-tool', params: { 'export-report': outPath('json') }, outputPath: outPath('svg'), format: 'svg', share: true }),
    (e: Error & { kind?: string }) => { assert.equal(e.kind, 'CONFLICTING_FLAGS'); return true; },
  );
});

const CHANGE_NOTICE = 'From Lolly 1.5 this stops the run.';
const checkedRun = (params: Record<string, string>, outputPath: string, extra: Partial<Parameters<typeof runToolCli>[0]> = {}) =>
  run({ toolId: 'checked-tool', params: { 'no-provenance': '1', ...params }, outputPath, format: 'svg', ...extra });

for (const picture of ['./northwind-missing.png', 'northwind/logo/missing']) {
  test(`a typed missing picture warns, or refuses under --strict: ${picture}`, async () => {
    resetOutput();
    const out = outPath('svg');
    const result = await checkedRun({ picture }, out);
    assert.ok(existsSync(out));
    assert.ok(result.stderr.includes(picture));
    const warning = recordedWarnings().find(item => item.code === 'ASSET_UNRESOLVED');
    assert.ok(warning?.message.endsWith(CHANGE_NOTICE));
    configureOutput({ strict: true });
    const strictOut = outPath('svg');
    try {
      await assert.rejects(() => checkedRun({ picture }, strictOut), error => {
        assert.equal(exitCodeFor(error), 2);
        assert.ok((error as Error).message.includes(picture));
        assert.equal((error as { kind: string }).kind, 'ASSET_NOT_FOUND');
        assert.doesNotMatch((error as Error).message, /From Lolly/);
        assert.ok((error as Error).message.endsWith('Use an available asset id, picture URL or readable local picture path.'));
        return true;
      });
      assert.equal(existsSync(strictOut), false);
    } finally { resetOutput(); }
  });
}

test('an asset id carried in a link still draws and warns in either mode', async () => {
  for (const strict of [false, true]) {
    resetOutput(); configureOutput({ strict });
    try {
      const out = outPath('svg');
      await checkedRun({ picture: 'northwind/logo/missing' }, out, { linkParams: new Set(['picture']) });
      assert.ok(existsSync(out));
      const warning = recordedWarnings().find(item => item.code === 'ASSET_UNRESOLVED');
      assert.ok(warning);
      assert.doesNotMatch(warning.message, /From Lolly/);
      assert.equal(strictExitCode(), strict ? 2 : null);
    } finally { resetOutput(); }
  }
});

test('a document reads pictures beside the document, and reports a missing path', async () => {
  const doc = join(root, 'design.json');
  const picture = join(root, 'northwind.svg');
  await writeFile(picture, VEC_TEMPLATE);
  const writeDocument = (image: string) => writeFile(doc, JSON.stringify({ boxes: [{ id: 'photo', kind: 'image', image, x: 0, y: 0, w: 20, h: 20 }] }));
  await writeDocument('./northwind.svg');
  resetOutput();
  const good = outPath('svg');
  await checkedRun({ document: doc }, good, { toolId: 'design' });
  assert.match(await readFile(good, 'utf8'), /href="data:image\/svg\+xml;base64,/);
  assert.equal(recordedWarnings().some(item => item.code === 'ASSET_UNRESOLVED'), false);
  await writeDocument('./gone.png');
  const out = outPath('svg');
  const result = await checkedRun({ document: doc }, out, { toolId: 'design' });
  assert.match(result.stderr, /--boxes.image: "\.\/gone.png"/);
  assert.ok(existsSync(out));
  configureOutput({ strict: true });
  const strictOut = outPath('svg');
  try {
    await assert.rejects(() => checkedRun({ document: doc }, strictOut, { toolId: 'design' }), error => exitCodeFor(error) === 2);
    assert.equal(existsSync(strictOut), false);
  } finally { resetOutput(); }
});

test('typed select values warn with all options and strict mode refuses before writing', async () => {
  resetOutput();
  const out = outPath('svg');
  const result = await checkedRun({ certKind: 'participation' }, out);
  assert.match(result.stderr, /--certKind: "participation" is not an option\. Options: completion, achievement, award, appreciation\./);
  assert.ok(existsSync(out));
  assert.ok(recordedWarnings().find(item => item.code === 'INPUT_VALUE_UNKNOWN')?.message.endsWith(CHANGE_NOTICE));
  configureOutput({ strict: true });
  const strictOut = outPath('svg');
  try {
    await assert.rejects(() => checkedRun({ 'input.certKind': 'participation' }, strictOut), error => {
      assert.equal(exitCodeFor(error), 2);
      assert.equal((error as Error).message, '--certKind: "participation" is not an option. Options: completion, achievement, award, appreciation.');
      return true;
    });
    assert.equal(existsSync(strictOut), false);
  } finally { resetOutput(); }
});

test('--inputs keys and invalid scalar types are checked', async () => {
  const inputs = join(root, 'inputs.json');
  await writeFile(inputs, JSON.stringify({ certKind: 'participation', unwanted: 'value' }));
  resetOutput();
  const out = outPath('svg');
  const result = await checkedRun({ inputs }, out);
  assert.match(result.stderr, /--unwanted: unknown input. Inputs: picture, certKind, count, enabled/);
  assert.match(result.stderr, /--certKind:/);
  assert.ok(existsSync(out));
  const cases: Record<string, string>[] = [{ inputs }, { count: 'no' }, { count: '6' }, { enabled: 'maybe' }];
  for (const params of cases) {
    configureOutput({ strict: true });
    const strictOut = outPath('svg');
    try {
      await assert.rejects(() => checkedRun(params, strictOut), error => exitCodeFor(error) === 2);
      assert.equal(existsSync(strictOut), false);
    } finally { resetOutput(); }
  }
});

test('a select carried in a link or packed state stays a warning under --strict', async () => {
  const token = await packQuery('certKind=participation');
  assert.ok(token);
  const cases: Array<{ params: Record<string, string>; linkParams?: Set<string> }> = [
    { params: { certKind: 'participation' }, linkParams: new Set(['certKind']) },
    { params: { z: token! } },
  ];
  for (const args of cases) {
    resetOutput(); configureOutput({ strict: true });
    try {
      const out = outPath('svg');
      await checkedRun(args.params, out, args);
      assert.ok(existsSync(out));
      assert.equal(strictExitCode(), 2);
      const warning = recordedWarnings().find(item => item.code === 'INPUT_VALUE_UNKNOWN')!;
      assert.doesNotMatch(warning.message, /From Lolly/);
      assert.equal(warning.extra?.id, 'input.select-value-unknown');
    } finally { resetOutput(); }
  }
});

test('CLI strict and MCP report the same field and accepted select values', async () => {
  resetOutput(); configureOutput({ strict: true });
  let cliMessage = '';
  const out = outPath('svg');
  try {
    await assert.rejects(() => checkedRun({ certKind: 'participation' }, out), error => {
      assert.equal(exitCodeFor(error), 2); cliMessage = (error as Error).message; return true;
    });
    assert.equal(existsSync(out), false);
  } finally { resetOutput(); }
  const { callTool } = await import('../services/mcp/src/tools.ts');
  const result = await callTool('lolly_render', { toolId: 'checked-tool', inputs: { certKind: 'participation' }, format: 'svg' });
  assert.equal(result.isError, true);
  const message = result.content.filter(item => item.type === 'text').map(item => item.text).join('');
  assert.match(message, /\/certKind:/);
  assert.match(cliMessage, /--certKind:/);
  const options = 'Options: completion, achievement, award, appreciation.';
  assert.ok(message.includes(options), message);
  assert.ok(cliMessage.includes(options));
  const unknown = await callTool('lolly_render', { toolId: 'checked-tool', inputs: { unwanted: 'value' } });
  assert.equal(unknown.isError, true);
});

test('validateDocument allows brandFonts and compares select options as text', () => {
  const manifest: ToolManifest = { ...checkedManifest, inputs: [
    { id: 'face', type: 'select', label: 'Face', brandFonts: true, options: [{ value: 'sans-serif', label: 'Default' }] },
    { id: 'size', type: 'select', label: 'Size', options: [{ value: '2', label: 'Two' }] },
  ] };
  assert.equal(validateDocument({ kind: 'inputs', manifest, value: { face: 'Northwind Sans', size: 2 } }).ok, true);
  assert.equal(validateDocument({ kind: 'inputs', manifest, value: { size: '2' } }).ok, true);
  assert.equal(validateDocument({ kind: 'inputs', manifest, value: { size: '3' } }).ok, false);
});


test('a typed value overriding packed state is typed, including an input alias', async () => {
  const z = await packQuery('certKind=completion&picture=northwind/logo/carried');
  assert.ok(z);
  const cases: Record<string, string>[] = [{ z, ck: 'participation' }, { z, picture: 'northwind/logo/typed' }];
  for (const params of cases) {
    resetOutput(); configureOutput({ strict: true });
    const out = outPath('svg');
    try {
      await assert.rejects(() => checkedRun(params, out), error => {
        assert.equal(exitCodeFor(error), 2);
        assert.doesNotMatch((error as Error).message, /From Lolly/);
        return true;
      });
      assert.equal(existsSync(out), false);
    } finally { resetOutput(); }
  }
});

test('typed findings print one complete field message per line and one warning closing line', async () => {
  const messages = [
    '--certKind: "participation" is not an option. Options: completion, achievement, award, appreciation.',
    '--count: must be a finite number.',
    '--enabled: must be boolean.',
  ];
  const params = { certKind: 'participation', count: 'no', enabled: 'maybe' };
  resetOutput();
  try {
    const result = await checkedRun(params, outPath('svg'));
    const expected = [...messages, CHANGE_NOTICE].join('\n');
    assert.equal(recordedWarnings().find(item => item.code === 'INPUT_VALUE_UNKNOWN')?.message, expected);
    assert.ok(result.stderr.includes(`Warning: ${expected}\n`), result.stderr);
    assert.equal(result.stderr.split(CHANGE_NOTICE).length - 1, 1);
    configureOutput({ strict: true });
    const out = outPath('svg');
    await assert.rejects(() => checkedRun(params, out), error => {
      assert.equal(exitCodeFor(error), 2);
      assert.equal((error as Error).message, messages.join('\n'));
      return true;
    });
    assert.equal(existsSync(out), false);
  } finally { resetOutput(); }
});

test('a field a free-canvas layer carries beyond the manifest list is not a finding, plain or strict', () => {
  // A Design layer has many more fields than the manifest lists for the sidebar.
  const manifest = { id: 'design', inputs: [{ id: 'boxes', type: 'blocks', canvas: { idField: 'id' }, fields: [{ id: 'text', type: 'text' }] }] } as unknown as ToolManifest;
  const values = { boxes: [{ text: 'North hall', fill: '#123456', radius: 8 }] };
  for (const strict of [false, true]) {
    resetOutput();
    try {
      configureOutput({ strict });
      assert.doesNotThrow(() => checkRunInputs(manifest, values, () => false));
      assert.equal(recordedWarnings().filter(item => item.code === 'INPUT_VALUE_UNKNOWN').length, 0);
    } finally { resetOutput(); }
  }
  // A wrong value in a field the manifest does list is still a finding, and so is an undeclared
  // field in a blocks input that is not a layer list.
  const closed = { id: 'wall', inputs: [{ id: 'rows', type: 'blocks', fields: [{ id: 'text', type: 'text' }] }] } as unknown as ToolManifest;
  resetOutput();
  try {
    configureOutput({ strict: true });
    assert.throws(() => checkRunInputs(manifest, { boxes: [{ text: 7 }] }, () => false), /boxes\.0\.text/);
    assert.throws(() => checkRunInputs(closed, { rows: [{ text: 'a', colour: 'red' }] }, () => false), /rows\.0\.colour: unknown field/);
  } finally { resetOutput(); }
});


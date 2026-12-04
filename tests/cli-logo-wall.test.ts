// SPDX-License-Identifier: MPL-2.0
/**
 * Piping pictures into a sponsor wall from the terminal (plan 334, decision 4).
 *
 * A blocks input that declares `dropToAdd` takes local files on the CLI, one row per
 * file, the way a drop does in the web shell. Logo Wall's `logos` is the reference.
 * These run the real entry point with no built web shell, so every render here is
 * browser-free: the wall's template root is an <svg>, the CLI writes that SVG and
 * resvg draws PNG from that SVG.
 *
 *  - files as arguments (a shell glob), `--logos-file` repeated, and a path list in a
 *    file or on stdin (`--logos-files=-`) each add one row per picture;
 *  - `--logos-file=-` reads one picture's bytes from stdin;
 *  - a CSV's `logo` column may name pictures beside the CSV, and its `tier` column
 *    groups the wall under headings;
 *  - `--width`/`--height` at another shape (an A4 page, 1080 x 1920) lay the wall
 *    out for that shape, in the SVG and in the PNG resvg draws from it;
 *  - files given to a tool with no such input, a file that is not a picture and a
 *    missing file under --strict are refused with exit 2 before anything is rendered;
 *  - a path written into a row (a CSV column, `--logos=` JSON) is read only when the
 *    file's bytes are a picture, whatever it is called, so a CSV someone sent cannot
 *    copy a credentials file into the exported SVG (exit 2, nothing written);
 *  - an SVG is a file whose root element is `<svg>`, found past a long DOCTYPE, so
 *    a legacy Illustrator logo is a picture as a file, an argument or a CSV row;
 *  - a local path inside a link (a pasted lolly.tools URL or a `z=` state), and a
 *    link that sets a flag pointing at a file, are refused with exit 4: the link's
 *    author does not choose files on the computer that runs the command.
 *  - tier headings are set in the design system's heading face: `--text=live` lists
 *    that face in the font-family attribute and the default SVG outlines the headings
 *    from that face, never from a bare generic family.
 *
 * Run with: node --test tests/cli-logo-wall.test.ts
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { acceptsMime, appendMemberLogos, imageMime, parsePathList } from '../shells/cli/src/block-files.ts';
import { isLocalPathFlag, linkBorneKeys, unknownFlags } from '../shells/cli/src/run.ts';
import { packQuery } from '../engine/src/url-pack.ts';
import { createNodeTextAPI } from '../packages/node-shell/src/text.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BIN = join(ROOT, 'shells', 'cli', 'bin', 'lolly.ts');
const SKIP = !existsSync(join(ROOT, 'community', 'logo-wall', 'tool.json')) && 'community pack not mounted';
const root = await mkdtemp(join(tmpdir(), 'lolly-logo-wall-'));
after(() => rm(root, { recursive: true, force: true }));

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABgAAAAMCAYAAAB4MH11AAAABHNCSVQICAgIfAhkiAAAAAFzUkdCAK7OHOkAAAAxSURBVDiNY/z///9/BhoCJloaThcLWNAFhE3DKTLw7emVKPyhH0SjFhAEjKMZjRAAAEDDCxGeaqqpAAAAAElFTkSuQmCC', 'base64');
const svg = (fill: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><rect x="10" y="10" width="100" height="20" fill="${fill}"/></svg>`;
await mkdir(join(root, 'logos'));
await writeFile(join(root, 'logos', 'a.svg'), svg('#e2231a'));
await writeFile(join(root, 'logos', 'b.svg'), svg('#0b6bcb'));
await writeFile(join(root, 'logos', 'c.svg'), svg('#2e7d32'));
await writeFile(join(root, 'logos', 'd.png'), PNG);
await writeFile(join(root, 'logos', 'e.png'), PNG);
await writeFile(join(root, 'logos', 'notes.txt'), 'not a picture');
// A legacy Illustrator export: a DOCTYPE and ENTITY block put its <svg> at byte 722.
const ILLUSTRATOR = await readFile(join(ROOT, 'tests', 'fixtures', 'adobe', 'illustrator-legacy-logo.svg'));
await writeFile(join(root, 'logos', 'illustrator.svg'), ILLUSTRATOR);
await writeFile(join(root, 'logos', 'page.html'), '<!DOCTYPE html><html><body><svg viewBox="0 0 10 10"></svg></body></html>');
// A secret that must never reach an exported file, under a picture's name too.
const CANARY = 'SECRET-CANARY-1234567890';
await writeFile(join(root, 'credentials'), `[default]\naws_secret_access_key = ${CANARY}\n`);
await writeFile(join(root, 'logos', 'disguised.png'), CANARY);
await writeFile(join(root, 'logos', 'sponsors.csv'), 'logo,tier\na.svg,Gold partners\nd.png,Gold partners\nb.svg,Silver partners\nc.svg,Silver partners\ne.png,Silver partners\n');

function cli(args: string[], stdin?: Buffer | string, env: Record<string, string> = {}): Promise<{ stdout: Buffer; stderr: string; code: number }> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [BIN, ...args], {
      cwd: join(root, 'logos'),
      env: { ...process.env, NO_COLOR: '1', LOLLY_WEB_DIST: join(root, 'no-web-shell'), ...env },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const out: Buffer[] = [];
    let stderr = '';
    child.stdout.on('data', (c: Buffer) => { out.push(c); });
    child.stderr.on('data', (c: Buffer) => { stderr += c.toString('utf8'); });
    child.on('close', (code) => resolve({ stdout: Buffer.concat(out), stderr, code: code ?? -1 }));
    child.stdin.end(stdin ?? '');
  });
}

const images = (text: string) => [...text.matchAll(/<image\b[^>]*href="data:image\/(svg\+xml|png);base64,/g)].map((m) => m[1]);
test('compact, sparse JSON and positional logo rows keep omitted field defaults under --strict', { skip: SKIP }, async () => {
  const inputs = [
    ['--logos=a.svg'],
    ['--input.logos=a.svg'],
    ['--logos=a.svg,,,,,,,'],
    ['--logos=[{"logo":"a.svg"}]'],
    ['--logos=[{"logo":"a.svg","presence":"","scale":"","opacity":"","filter":"","vectorize":"","tune":""}]'],
    ['a.svg'],
  ];
  for (const [index, args] of inputs.entries()) {
    const output = `sparse-${index}.svg`;
    const result = await cli(['run', 'logo-wall', ...args, '--strict', `--output=${output}`, '--no-provenance'], undefined, { LOLLY_PROFILE: 'lolly-demo' });
    assert.equal(result.code, 0, result.stderr);
    assert.doesNotMatch(result.stderr, /Warning:|--logos\./);
    assert.equal(images(await readFile(join(root, 'logos', output), 'utf8')).length, 1);
  }
});

const ok = (r: { code: number; stderr: string }) => {
  assert.equal(r.code, 0, r.stderr);
  assert.doesNotMatch(r.stderr, /browser render tier/i, 'rendered with no browser');
};

test('files as arguments become one row each', { skip: SKIP }, async () => {
  const r = await cli(['run', 'logo-wall', 'a.svg', 'b.svg', 'c.svg', 'd.png', 'e.png', '--output=glob.svg', '--no-provenance']);
  ok(r);
  assert.match(r.stderr, /Added 5 pictures to --logos/);
  const text = await readFile(join(root, 'logos', 'glob.svg'), 'utf8');
  assert.match(text, /^<\?xml[^>]*>\s*<svg class="lw-svg"/);
  assert.deepEqual(images(text), ['svg+xml', 'svg+xml', 'svg+xml', 'png', 'png']);
});

test('--logos-file repeats, and --logos-files reads a list from a file or stdin', { skip: SKIP }, async () => {
  const flags = await cli(['logo-wall', '--logos-file=a.svg', '--logos-file=d.png', '--output=flags.svg', '--no-provenance']);
  ok(flags);
  assert.equal(images(await readFile(join(root, 'logos', 'flags.svg'), 'utf8')).length, 2);

  await writeFile(join(root, 'logos', 'list.txt'), '# sponsors\na.svg\n\nb.svg\nd.png\n');
  const list = await cli(['run', 'logo-wall', '--logos-files=list.txt', '--output=list.svg', '--no-provenance']);
  ok(list);
  assert.equal(images(await readFile(join(root, 'logos', 'list.svg'), 'utf8')).length, 3);

  // Trimming and balancing read the logos' pixels through the Node canvas, which keeps a
  // PNG off the browser-free renderer (resvg-admission.ts); both are off for the PNGs here.
  const piped = await cli(['run', 'logo-wall', '--logos-files=-', '--trim=false', '--balance=false', '--output=piped.png', '--no-provenance'], 'a.svg\nb.svg\nc.svg\nd.png\ne.png\n');
  ok(piped);
  assert.match(piped.stderr, /Added 5 pictures/);
  const png = await readFile(join(root, 'logos', 'piped.png'));
  assert.deepEqual([...png.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47], 'resvg drew a PNG');
});

test('--logos-file=- reads one picture from stdin', { skip: SKIP }, async () => {
  const r = await cli(['run', 'logo-wall', '--logos-file=-', '--logos-file=a.svg', '--output=bytes.svg', '--no-provenance'], PNG);
  ok(r);
  assert.deepEqual(images(await readFile(join(root, 'logos', 'bytes.svg'), 'utf8')), ['png', 'svg+xml']);
});

test('a CSV names pictures beside it, and its tier column groups the wall', { skip: SKIP }, async () => {
  // Run from the parent folder: the CSV's relative paths still find the pictures.
  const r = await new Promise<{ code: number; stderr: string }>((resolve) => {
    const child = spawn(process.execPath, [BIN, 'run', 'logo-wall', '--logos-data=logos/sponsors.csv', '--transparentBg=0', '--text=live', '--output=tiers.svg', '--no-provenance'],
      { cwd: root, env: { ...process.env, NO_COLOR: '1', LOLLY_WEB_DIST: join(root, 'no-web-shell') }, stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (c: Buffer) => { stderr += c.toString('utf8'); });
    child.on('close', (code) => resolve({ code: code ?? -1, stderr }));
  });
  ok(r);
  const text = await readFile(join(root, 'tiers.svg'), 'utf8');
  assert.equal(images(text).length, 5);
  const heads = [...text.matchAll(/<text class="lw-heading"[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);
  assert.deepEqual(heads, ['Gold partners', 'Silver partners']);
  assert.match(text, /<rect x="0" y="0" width="1280" height="720" fill="#/, '--transparentBg=0 paints the background');
});

test('an export at another shape fills it, in the SVG and in the PNG drawn from it', { skip: SKIP }, async (t) => {
  // An A4 page as SVG: the page's own size, and a wall laid out for its shape.
  const page = await cli(['run', 'logo-wall', 'a.svg', 'b.svg', 'c.svg', 'd.png', 'e.png', '--width=210', '--height=297', '--unit=mm', '--output=a4.svg', '--no-provenance']);
  ok(page);
  const svg = await readFile(join(root, 'logos', 'a4.svg'), 'utf8');
  assert.match(svg, /<svg class="lw-svg"[^>]*width="210mm" height="297mm"/);
  const [, , w, h] = /viewBox="([^"]+)"/.exec(svg)![1]!.split(' ').map(Number);
  assert.ok(Math.abs(w! / h! - 210 / 297) < 1e-3, `viewBox ${w} x ${h} has the page's shape`);

  // 1080 x 1920 as PNG: the logos reach the lower part of the picture, where a
  // letterboxed 16:9 wall would leave it empty.
  const tall = await cli(['run', 'logo-wall', 'a.svg', 'b.svg', 'c.svg', 'd.png', 'e.png', '--trim=false', '--balance=false', '--width=1080', '--height=1920', '--output=tall.png', '--no-provenance']);
  ok(tall);
  let sharp: typeof import('sharp')['default'];
  try { sharp = (await import('sharp')).default; } catch { t.skip('sharp unavailable on this platform'); return; }
  const { data, info } = await sharp(join(root, 'logos', 'tall.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height], [1080, 1920]);
  let lower = 0;
  for (let y = Math.round(info.height * 0.75); y < info.height; y++) {
    for (let x = 0; x < info.width; x++) if (data[(y * info.width + x) * 4 + 3]! > 0) lower++;
  }
  assert.ok(lower > 1000, `logos drawn in the lowest quarter (${lower} px)`);

  // With trimming on, a wall whose logos were measured with the canvas is not drawn here:
  // with no browser tier (none served, none built, no desktop app) it fails with that
  // reason and writes nothing.
  const measured = await cli(['run', 'logo-wall', 'a.svg', 'd.png', '--output=measured.png', '--no-provenance'], undefined, { LOLLY_WEB_BASE: '', LOLLY_RENDERER: 'chromium' });
  if (/computed part of the picture with a 2D canvas/.test(measured.stderr)) {
    assert.equal(measured.code, 3, measured.stderr);
    assert.equal(existsSync(join(root, 'logos', 'measured.png')), false);
  }
});

// Lolly Demo is the public demo design system (parent-owned, so on every clone): its
// heading face (font.display) differs from its text face (font.brand), which is what
// shows the headings follow the heading face rather than the text face.
const DEMO_TOKENS = join(ROOT, 'brands', 'lolly-demo', 'catalog', 'assets', 'lolly', 'tokens', 'demo.json');
const DEMO_SKIP = SKIP || (!existsSync(DEMO_TOKENS) && 'lolly-demo design system not on disk');

test('tier headings are set in the design system\'s heading face, live and outlined', { skip: DEMO_SKIP }, async () => {
  const font = JSON.parse(await readFile(DEMO_TOKENS, 'utf8')).base.font as Record<string, { $value: string }>;
  const display = font.display!.$value, brand = font.brand!.$value;
  assert.notEqual(display, brand, 'the demo design system has a heading face of its own');
  const demo = { LOLLY_PROFILE: 'lolly-demo' };

  // Live text lists the heading face first, then the text face, never a bare generic.
  const live = await cli(['run', 'logo-wall', '--logos-data=sponsors.csv', '--text=live', '--output=faces-live.svg', '--no-provenance'], undefined, demo);
  ok(live);
  const faces = [...(await readFile(join(root, 'logos', 'faces-live.svg'), 'utf8')).matchAll(/<text class="lw-heading"[^>]*\sfont-family="([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(faces, [`${display}, ${brand}, sans-serif`, `${display}, ${brand}, sans-serif`]);

  // The default SVG outlines each heading, and the glyphs are the heading face's own:
  // the same outline host.text shapes for that face at the heading's 22 px, weight 600.
  const outlined = await cli(['run', 'logo-wall', '--logos-data=sponsors.csv', '--output=faces-outlined.svg', '--no-provenance'], undefined, demo);
  ok(outlined);
  const svgText = await readFile(join(root, 'logos', 'faces-outlined.svg'), 'utf8');
  assert.doesNotMatch(svgText, /<text\b/, 'no heading is left as live text');
  const heads = [...svgText.matchAll(/<path\b[^>]*\sd="([^"]+)"[^>]*class="lw-heading"/g)].map((m) => m[1]);
  assert.equal(heads.length, 2, 'both headings are outlines');
  const text = createNodeTextAPI({ repoRoot: ROOT });
  const shape = async (family: string) => {
    const face = await text.fontUrl!(family, { weight: 600, italic: false });
    assert.ok(face, `${family} resolves on this shell`);
    return (await text.toPath({ text: 'Gold partners', fontUrl: face!.url, fontSize: 22, variations: face!.variations })).d;
  };
  assert.equal(heads[0], await shape(display), `outlined from ${display}`);
  assert.notEqual(heads[0], await shape(brand), `not from the text face, ${brand}`);
});

test('a row can name a placeholder logo the tool ships, as the example look does', { skip: SKIP }, async () => {
  const r = await cli(['run', 'logo-wall', '--logos=[{"logo":"/tools/logo-wall/assets/your-logo.svg","tier":"Gold partners"}]', '--output=shipped.svg', '--no-provenance']);
  ok(r);
  const text = await readFile(join(root, 'logos', 'shipped.svg'), 'utf8');
  assert.deepEqual(images(text), ['svg+xml'], 'the shipped file is drawn, carried as its own bytes');
  assert.doesNotMatch(r.stderr, /Failed to resolve|Tool asset not found/);
});

test('files the wall cannot take are refused before anything renders', { skip: SKIP }, async () => {
  const qr = await cli(['run', 'qr-code', 'a.svg', '--output=qr.svg']);
  assert.equal(qr.code, 2);
  assert.match(qr.stderr, /"qr-code" has no input that takes files as arguments/);
  const txt = await cli(['run', 'logo-wall', 'notes.txt', '--output=x.svg']);
  assert.equal(txt.code, 2);
  assert.match(txt.stderr, /"notes.txt" is not a picture this shell recognises, and logos takes image\/\*/);
  const missing = await cli(['run', 'logo-wall', 'gone.png', '--strict', '--output=x.svg']);
  assert.equal(missing.code, 2);
  assert.match(missing.stderr, /--logos.logo: "gone.png" could not be found/);
  const empty = await cli(['run', 'logo-wall', '--logos-files=-', '--output=x.svg']);
  assert.equal(empty.code, 2);
  assert.match(empty.stderr, /--logos-files=- reads one path per line from stdin, but stdin was empty/);
  assert.equal(existsSync(join(root, 'logos', 'x.svg')), false);
});

const canaryIn = (bytes: Buffer): boolean =>
  bytes.includes(CANARY) || bytes.includes(Buffer.from(CANARY).toString('base64').slice(0, 20));

test('a CSV or a --logos path that is not a picture is refused, and nothing is written', { skip: SKIP }, async () => {
  await writeFile(join(root, 'logos', 'leak.csv'), `logo,tier\na.svg,Gold\n${join(root, 'credentials')},Gold\n`);
  const csv = await cli(['run', 'logo-wall', '--logos-data=leak.csv', '--output=leak.svg', '--no-provenance']);
  assert.equal(csv.code, 2, csv.stderr);
  assert.match(csv.stderr, /is a file on this computer but not a picture this shell recognises, so it was not read/);
  assert.equal(existsSync(join(root, 'logos', 'leak.svg')), false, 'no file was written');

  // A picture's name is not a picture: the bytes decide.
  const named = await cli(['run', 'logo-wall', '--logos=[{"logo":"disguised.png"}]', '--output=named.svg', '--no-provenance']);
  assert.equal(named.code, 2, named.stderr);
  assert.equal(existsSync(join(root, 'logos', 'named.svg')), false);
  const dropped = await cli(['run', 'logo-wall', 'disguised.png', '--output=dropped.svg']);
  assert.equal(dropped.code, 2, dropped.stderr);
  assert.match(dropped.stderr, /"disguised.png" is not a picture this shell recognises/);
  for (const r of [csv, named, dropped]) assert.equal(canaryIn(Buffer.from(r.stderr)), false);
});

test('a legacy Illustrator SVG, its <svg> after a long DOCTYPE, is a picture everywhere a file is read', { skip: SKIP }, async () => {
  assert.ok(ILLUSTRATOR.indexOf('<svg') > 512, 'the root element sits past the first 512 bytes');
  const file = await cli(['run', 'logo-wall', '--logos-file=illustrator.svg', '--output=ai-file.svg', '--no-provenance']);
  ok(file);
  assert.deepEqual(images(await readFile(join(root, 'logos', 'ai-file.svg'), 'utf8')), ['svg+xml']);

  const positional = await cli(['run', 'logo-wall', 'illustrator.svg', 'a.svg', '--trim=false', '--balance=false', '--output=ai-args.png', '--no-provenance']);
  ok(positional);
  assert.match(positional.stderr, /Added 2 pictures to --logos/);

  await writeFile(join(root, 'logos', 'ai.csv'), 'logo,tier\nillustrator.svg,Gold\n');
  const csv = await cli(['run', 'logo-wall', '--logos-data=ai.csv', '--output=ai-csv.svg', '--no-provenance']);
  ok(csv);
  assert.deepEqual(images(await readFile(join(root, 'logos', 'ai-csv.svg'), 'utf8')), ['svg+xml']);

  // An HTML page that holds a drawing is still not a picture.
  const page = await cli(['run', 'logo-wall', '--logos=[{"logo":"page.html"}]', '--output=page.svg', '--no-provenance']);
  assert.equal(page.code, 2, page.stderr);
  assert.match(page.stderr, /"page.html" is a file on this computer but not a picture this shell recognises/);
  assert.equal(existsSync(join(root, 'logos', 'page.svg')), false);
});

test('a path typed into --logos still reads the picture', { skip: SKIP }, async () => {
  const r = await cli(['run', 'logo-wall', '--logos=[{"logo":"./a.svg"},{"logo":{"id":"d.png"}}]', '--output=typed.svg', '--no-provenance']);
  ok(r);
  assert.deepEqual(images(await readFile(join(root, 'logos', 'typed.svg'), 'utf8')), ['svg+xml', 'png']);
  const missing = await cli(['run', 'logo-wall', 'a.svg', 'gone.png', '--output=missing-warning.svg', '--no-provenance']);
  ok(missing);
  assert.match(missing.stderr, /--logos.logo: "gone.png" could not be found/);
  assert.match(missing.stderr, /From Lolly 1\.5 this stops the run\./);
  assert.deepEqual(images(await readFile(join(root, 'logos', 'missing-warning.svg'), 'utf8')), ['svg+xml']);
});

test('a local path inside a pasted link or a z= state is refused', { skip: SKIP }, async () => {
  const rows = JSON.stringify([{ logo: join(root, 'logos', 'd.png') }]);
  const link = `https://lolly.tools/#/tool/logo-wall?logos=${encodeURIComponent(rows)}`;
  const pasted = await cli([link, '--output=pasted.svg', '--no-provenance']);
  assert.equal(pasted.code, 4, pasted.stderr);
  assert.match(pasted.stderr, /the link sets a logo of ".*d\.png", a file on this computer\. A link cannot choose files for the CLI to read/);
  assert.equal(existsSync(join(root, 'logos', 'pasted.svg')), false);

  const token = await packQuery(`logos=${encodeURIComponent(rows)}`);
  assert.ok(token, 'the packer is available');
  const packed = await cli(['run', 'logo-wall', `--z=${token}`, '--output=packed.svg', '--no-provenance']);
  assert.equal(packed.code, 4, packed.stderr);
  assert.match(packed.stderr, /A link cannot choose files for the CLI to read/);
  assert.equal(existsSync(join(root, 'logos', 'packed.svg')), false);

  // A file: URL in the row is the same thing spelled as a URL.
  const fileRows = JSON.stringify([{ logo: { url: `file://${join(root, 'credentials')}`, type: 'raster' } }]);
  const fileLink = await cli([`https://lolly.tools/#/tool/logo-wall?logos=${encodeURIComponent(fileRows)}`, '--output=file-url.svg', '--no-provenance']);
  assert.equal(fileLink.code, 4, fileLink.stderr);
  assert.match(fileLink.stderr, /the link sets a logo of "file:\/\/.*credentials", a file on this computer/);
  assert.equal(existsSync(join(root, 'logos', 'file-url.svg')), false);

  // The same picture typed after the link is the person's own choice.
  const typed = await cli([link, `--logos=${rows}`, '--output=typed-after.svg', '--no-provenance']);
  ok(typed);
  assert.deepEqual(images(await readFile(join(root, 'logos', 'typed-after.svg'), 'utf8')), ['png']);
});

test('a link that sets a flag pointing at a file is refused', { skip: SKIP }, async () => {
  for (const [query, flag] of [
    [`logos-data=${encodeURIComponent(join(root, 'credentials'))}`, 'logos-data='],
    [`logos-file=${encodeURIComponent(join(root, 'credentials'))}`, 'logos-file='],
    [`output=${encodeURIComponent(join(root, 'overwritten.svg'))}`, 'output='],
  ] as const) {
    const r = await cli([`https://lolly.tools/#/tool/logo-wall?${query}`, '--no-provenance']);
    assert.equal(r.code, 4, r.stderr);
    assert.ok(r.stderr.includes(`The link sets ${flag}`), r.stderr);
  }
  const named = await cli([`https://lolly.tools/#/tool/logo-wall?filename=${encodeURIComponent('../escaped.svg')}`, '--no-provenance']);
  assert.equal(named.code, 4, named.stderr);
  assert.match(named.stderr, /The link sets filename=\.\.\/escaped\.svg, a path rather than a file name/);
  assert.equal(existsSync(join(root, 'overwritten.svg')), false);
  assert.equal(existsSync(join(root, 'escaped.svg')), false);
});

test('link-borne keys: a pasted link\'s, and what a packed state adds beyond the typed flags', () => {
  const typed = new URLSearchParams('z=tok&w=10');
  assert.deepEqual([...linkBorneKeys(typed, 'logos=a&w=10')], ['logos']);
  assert.deepEqual([...linkBorneKeys(typed, 'logos=a&w=5&w=10')].sort(), ['logos', 'w'], 'a key the state also set counts');
  assert.deepEqual([...linkBorneKeys(new URLSearchParams('logos=a&w=1'), 'logos=a&w=1', new Set(['logos']))], ['logos']);
  assert.deepEqual([...linkBorneKeys(new URLSearchParams('logos=a'), 'logos=a')], [], 'all typed');
  for (const flag of ['output', 'logos-data', 'logos-file', 'logos-files', 'user-profile', 'document', 'sign-key']) assert.ok(isLocalPathFlag(flag), flag);
  for (const flag of ['logos', 'filename', 'width', 'format']) assert.equal(isLocalPathFlag(flag), false, flag);
});

test('the helpers read pictures by their bytes and keep the web drop filter', () => {
  assert.equal(imageMime('logo.bin', PNG), 'image/png');
  assert.equal(imageMime('logo.png', new TextEncoder().encode(svg('#000'))), 'image/svg+xml');
  assert.equal(imageMime('notes.txt', new TextEncoder().encode('hello')), 'application/octet-stream');
  assert.equal(imageMime('notes.png', new TextEncoder().encode('hello')), 'application/octet-stream', 'the name alone is not a picture');
  assert.equal(imageMime('scan.tif', new Uint8Array([0x49, 0x49, 0x2a, 0, 8, 0, 0, 0])), 'image/tiff');
  // Text that merely starts like a picture is not one, so a notes or secrets file is never
  // baked into an export. Plain prose stands in for the secrets file, so the history scan
  // has nothing to flag.
  for (const text of ['BMW owners meet on Thursday at the depot', 'GIFT ideas for the team, none of them pictures', 'RIFF raff and WEBP notes', 'II*x is not a header']) {
    assert.equal(imageMime('logo.bmp', new TextEncoder().encode(text)), 'application/octet-stream', text);
  }
  const bmp = new Uint8Array(54); bmp.set([0x42, 0x4d]); bmp[14] = 40;
  assert.equal(imageMime('logo.bin', bmp), 'image/bmp', 'a BITMAPINFOHEADER bitmap');
  assert.equal(imageMime('logo.bin', new TextEncoder().encode('GIF89a\x01\x00\x01\x00')), 'image/gif');
  assert.equal(imageMime('logo.bin', new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10])), 'image/jpeg');
  assert.equal(imageMime('logo.svg', ILLUSTRATOR), 'image/svg+xml', 'past a DOCTYPE and ENTITY block');
  assert.equal(imageMime('page.svg', new TextEncoder().encode('<html><body><svg></svg></body></html>')), 'application/octet-stream', 'a page that holds a drawing');
  assert.equal(imageMime('notes.svg', new TextEncoder().encode('draw <svg> here')), 'application/octet-stream', 'text that mentions <svg');
  assert.equal(acceptsMime('image/*', 'image/svg+xml'), true);
  assert.equal(acceptsMime(undefined, 'application/pdf'), false);
  assert.equal(acceptsMime('image/png, image/svg+xml', 'image/jpeg'), false);
  assert.deepEqual(parsePathList('a.svg\r\n\n  # skip\n b.png \n'), ['a.svg', 'b.png']);
});

test('the dropToAdd flags and the engine-added render inputs are known flags', () => {
  const manifest = {
    inputs: [{ id: 'logos', type: 'blocks', dropToAdd: { field: 'logo' } }],
    render: { transparentBg: true, formats: ['svg'] },
  };
  assert.deepEqual(unknownFlags({ 'logos-file': 'a.png', 'logos-files': '-', 'logos-from': 'page', 'logos-surface': 'dark', transparentBg: '0', convertPaths: '1' }, manifest), []);
  assert.deepEqual(unknownFlags({ 'logos-filez': 'a.png' }, manifest), ['logos-filez']);
});

test('browser-bound block rows carry baked bytes while share links keep their existing form', async () => {
  const { serializeUrlState, parseUrlState } = await import('../engine/src/url-mode.ts');
  const url = `data:image/png;base64,${PNG.toString('base64')}`;
  const model = [{ id: 'logos', type: 'blocks', fields: [{ id: 'logo', type: 'asset' }], value: [
    { logo: { id: 'baked/northwind', source: 'user', type: 'raster', url, meta: { baked: true } } },
  ] }];
  const query = serializeUrlState(model, { inlineBakedAssets: true });
  const parsed = parseUrlState(query, { inputs: model } as unknown as Parameters<typeof parseUrlState>[1]).values.logos as Array<{ logo: { id: string } }>;
  assert.equal(parsed[0]!.logo.id, url);
  assert.doesNotMatch(decodeURIComponent(serializeUrlState(model)), /data:image/);
});

test('Chromium Logo Wall PNG contains the local pictures in block rows', { skip: SKIP }, async t => {
  let chromium: typeof import('playwright')['chromium'];
  try { ({ chromium } = await import('playwright')); }
  catch { t.skip('Chromium PNG: Playwright is unavailable'); return; }
  if (!existsSync(chromium.executablePath())) { t.skip('Chromium PNG: Chromium is not installed'); return; }
  const dist = join(ROOT, 'shells', 'web', 'dist');
  if (!existsSync(join(dist, 'index.html'))) { t.skip('Chromium PNG: the built web shell is unavailable'); return; }
  const result = await cli(['run', 'logo-wall', 'a.svg', 'd.png', '--output=browser.png', '--no-provenance'], undefined,
    { LOLLY_WEB_DIST: dist, LOLLY_WEB_BASE: '', LOLLY_RENDERER: 'chromium' });
  assert.equal(result.code, 0, result.stderr);
  const { default: sharp } = await import('sharp');
  const { data } = await sharp(join(root, 'logos', 'browser.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const fill = /fill="#([\da-f]{6})"/i.exec(await readFile(join(root, 'logos', 'a.svg'), 'utf8'))![1]!;
  const rgb = [0, 2, 4].map(offset => parseInt(fill.slice(offset, offset + 2), 16));
  let pixels = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! > 0 && rgb.every((channel, j) => Math.abs(data[i + j]! - channel) < 5)) pixels++;
  }
  assert.ok(pixels > 100, `the local logo supplied ${pixels} coloured pixels`);
});

/** The top-left pixel of a PNG in the run folder, as [r, g, b, a]. */
async function cornerPixel(name: string): Promise<number[]> {
  const { default: sharp } = await import('sharp');
  const { data } = await sharp(join(root, 'logos', name)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return [...data.subarray(0, 4)];
}
/** The fill of the full-size ground rectangle in an exported SVG, or null when the wall has no ground. */
const groundFill = (text: string) => /<rect x="0" y="0" width="\d+" height="\d+" fill="(#[\da-f]{6})"/i.exec(text)?.[1]?.toLowerCase() ?? null;
const rgbOf = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
// Untrimmed and unbalanced SVG logos keep the PNG on the browser-free route.
const PLAIN = ['--trim=false', '--balance=false', '--no-provenance'];
const DEMO = { LOLLY_PROFILE: 'lolly-demo' };

test('a chosen colour treatment is the ground of the PNG and the SVG, in every arrangement', { skip: SKIP }, async () => {
  const manifest = JSON.parse(await readFile(join(ROOT, 'community', 'logo-wall', 'tool.json'), 'utf8')) as { inputs: Array<{ id: string; options?: Array<{ value: string }> }> };
  const grounds = manifest.inputs.find((i) => i.id === 'ground')!.options!.map((o) => o.value);
  assert.deepEqual(grounds, ['tint', 'lead', 'ink', 'surface'], 'every colour treatment the tool offers is rendered below');
  const seen = new Map<string, string>();
  for (const arrangement of ['wall', 'pair', 'strip']) {
    for (const ground of grounds) {
      const base = ['run', 'logo-wall', 'a.svg', 'b.svg', `--arrangement=${arrangement}`, `--ground=${ground}`, ...PLAIN];
      const name = `ground-${arrangement}-${ground}`;
      const vector = await cli([...base, `--output=${name}.svg`], undefined, DEMO);
      ok(vector);
      const fill = groundFill(await readFile(join(root, 'logos', `${name}.svg`), 'utf8'));
      assert.ok(fill, `${arrangement}, ${ground}: the SVG has a ground rectangle`);
      const raster = await cli([...base, `--output=${name}.png`], undefined, DEMO);
      ok(raster);
      assert.deepEqual(await cornerPixel(`${name}.png`), [...rgbOf(fill!), 255], `${arrangement}, ${ground}: the PNG corner is the ground ${fill}`);
      if (arrangement === 'wall') seen.set(ground, fill!);
      else assert.equal(fill, seen.get(ground), `${arrangement}, ${ground}: the same ground as the wall`);
    }
  }
  assert.equal(new Set(seen.values()).size, grounds.length, `each colour treatment draws its own ground: ${[...seen].join(' ')}`);
});

test('a chosen background colour is the ground, and a wall nobody gave a ground stays clear', { skip: SKIP }, async () => {
  for (const arrangement of ['wall', 'pair', 'strip']) {
    const base = ['run', 'logo-wall', 'a.svg', 'b.svg', `--arrangement=${arrangement}`, ...PLAIN];
    // Surface draws the background colour as chosen.
    const yellow = await cli([...base, '--ground=surface', '--background=#ffcc00', `--output=yellow-${arrangement}.png`], undefined, DEMO);
    ok(yellow);
    assert.deepEqual(await cornerPixel(`yellow-${arrangement}.png`), [255, 204, 0, 255], `${arrangement}: the chosen yellow`);
    // A background alone is a ground too: the default treatment tints that colour.
    const alone = await cli([...base, '--background=#ffcc00', `--output=alone-${arrangement}.svg`], undefined, DEMO);
    ok(alone);
    const tinted = groundFill(await readFile(join(root, 'logos', `alone-${arrangement}.svg`), 'utf8'));
    assert.ok(tinted, `${arrangement}: a background alone paints a ground`);
    const [r, g, b] = rgbOf(tinted!);
    assert.ok(r! > 200 && g! > 160 && b! < 80, `${arrangement}: the ground ${tinted} is the chosen yellow, tinted`);
    const alonePng = await cli([...base, '--background=#ffcc00', `--output=alone-${arrangement}.png`], undefined, DEMO);
    ok(alonePng);
    assert.deepEqual(await cornerPixel(`alone-${arrangement}.png`), [r, g, b, 255]);
    // Nothing asked for: the file is clear, as before.
    const clear = await cli([...base, `--output=clear-${arrangement}.png`], undefined, DEMO);
    ok(clear);
    assert.equal((await cornerPixel(`clear-${arrangement}.png`))[3], 0, `${arrangement}: no ground asked for, so the PNG is clear`);
    const clearSvg = await cli([...base, `--output=clear-${arrangement}.svg`], undefined, DEMO);
    ok(clearSvg);
    assert.equal(groundFill(await readFile(join(root, 'logos', `clear-${arrangement}.svg`), 'utf8')), null);
  }
  // Transparent background set by hand wins over a chosen ground.
  const kept = await cli(['run', 'logo-wall', 'a.svg', 'b.svg', '--ground=ink', '--transparentBg=true', ...PLAIN, '--output=kept-clear.png'], undefined, DEMO);
  ok(kept);
  assert.equal((await cornerPixel('kept-clear.png'))[3], 0, 'Transparent background set by hand is kept');
});

test('a background the colour treatment does not draw is said, and describe lists Transparent background', { skip: SKIP }, async () => {
  const unused = await cli(['run', 'logo-wall', 'a.svg', 'b.svg', '--ground=ink', '--background=#ffcc00', ...PLAIN, '--output=unused.svg'], undefined, DEMO);
  ok(unused);
  assert.match(unused.stderr, /This colour is not drawn/);
  const fill = groundFill(await readFile(join(root, 'logos', 'unused.svg'), 'utf8'));
  assert.ok(fill && fill !== '#ffcc00', 'Ink draws the design system ink');
  const used = await cli(['run', 'logo-wall', 'a.svg', 'b.svg', '--ground=surface', '--background=#ffcc00', ...PLAIN, '--output=used.svg'], undefined, DEMO);
  ok(used);
  assert.doesNotMatch(used.stderr, /This colour is not drawn/);
  const described = await cli(['describe', 'logo-wall', '--all'], undefined, DEMO);
  assert.equal(described.code, 0, described.stderr);
  assert.match(described.stdout.toString('utf8'), /--transparentBg=<boolean> \(default: true\)\n\s+On, the file has no ground/);
});

test('M6: appendMemberLogos populates Logo Wall rows with --kind, --state, and --logos-surface filters', async () => {
  const tokenDoc = {
    $extensions: {
      'com.suse.lolly': {
        members: [
          { id: 'uplift', label: 'Uplift', kind: 'programme', state: 'current', marks: { light: 'a.svg', dark: 'b.svg' } },
          { id: 'tideway', label: 'Tideway', kind: 'project', state: 'current', marks: { light: 'c.svg', dark: 'b.svg' } },
          { id: 'k-lite', label: 'K-Lite', kind: 'project', state: 'retired', marks: { light: 'd.png' } },
        ],
      },
    },
    color: {
      semantic: {
        surface: { $type: 'color', $value: '#ffffff' },
        text: { $type: 'color', $value: '#14191f' },
      },
    },
  };

  const manifest = {
    id: 'logo-wall',
    inputs: [{
      id: 'logos',
      type: 'blocks',
      dropToAdd: { field: 'logo', accept: 'image/*' },
      fields: [{ id: 'logo', type: 'asset' }, { id: 'label', type: 'text' }],
    }],
  };
  const valuesDefault: Record<string, unknown> = {};
  const repDefault = await appendMemberLogos({
    manifest,
    params: { 'logos-from': 'members' },
    values: valuesDefault,
    tokenDoc,
    tokenFileDir: join(root, 'logos'),
  });
  assert.equal(repDefault.length, 1);
  assert.deepEqual(repDefault[0]!.members.map(m => m.id), ['uplift', 'tideway']);
  assert.equal((valuesDefault.logos as unknown[]).length, 2);

  const valuesProg: Record<string, unknown> = {};
  const repProg = await appendMemberLogos({
    manifest,
    params: { 'logos-from': 'members', kind: 'programme', 'logos-surface': 'dark' },
    values: valuesProg,
    tokenDoc,
    tokenFileDir: join(root, 'logos'),
  });
  assert.deepEqual(repProg[0]!.members.map(m => m.id), ['uplift']);
  assert.equal(repProg[0]!.members[0]!.mark, 'b.svg');

  const valuesAll: Record<string, unknown> = {};
  const repAll = await appendMemberLogos({
    manifest,
    params: { 'logos-from': 'members', state: 'all' },
    values: valuesAll,
    tokenDoc,
    tokenFileDir: join(root, 'logos'),
  });
  assert.deepEqual(repAll[0]!.members.map(m => m.id), ['uplift', 'tideway', 'k-lite']);
});

test('M6: lolly run logo-wall --logos-from=members renders a family strip', { skip: SKIP }, async () => {
  const tokensPath = join(root, 'logos', 'harbour-members.tokens.json');
  const tokenDoc = {
    $extensions: {
      'com.suse.lolly': {
        members: [
          { id: 'uplift', label: 'Uplift', kind: 'programme', state: 'current', marks: { light: 'a.svg', dark: 'b.svg' } },
          { id: 'tideway', label: 'Tideway', kind: 'project', state: 'current', marks: { light: 'c.svg', dark: 'b.svg' } },
          { id: 'k-lite', label: 'K-Lite', kind: 'project', state: 'retired', marks: { light: 'd.png' } },
        ],
      },
    },
    color: {
      semantic: {
        surface: { $type: 'color', $value: '#ffffff' },
        text: { $type: 'color', $value: '#14191f' },
      },
    },
  };
  await writeFile(tokensPath, JSON.stringify(tokenDoc, null, 2));
  const stateEnv = { LOLLY_STATE_DIR: join(root, 'state-m6') };
  ok(await cli(['system', 'import', tokensPath], undefined, stateEnv));

  const res = await cli([
    'run', 'logo-wall',
    '--logos-from=members',
    '--output=members-strip.svg',
    '--no-provenance',
  ], undefined, stateEnv);
  ok(res);
  assert.match(res.stderr, /Added 2 member logos \(uplift, tideway\)/);
  const svgOut = await readFile(join(root, 'logos', 'members-strip.svg'), 'utf8');
  assert.equal(images(svgOut).length, 2);

  const resProg = await cli([
    'run', 'logo-wall',
    '--logos-from=members',
    '--kind=programme',
    '--output=members-prog.svg',
    '--no-provenance',
  ], undefined, stateEnv);
  ok(resProg);
  assert.match(resProg.stderr, /Added 1 member logo \(uplift\)/);
  assert.equal(images(await readFile(join(root, 'logos', 'members-prog.svg'), 'utf8')).length, 1);
});

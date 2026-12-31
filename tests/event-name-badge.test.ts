// SPDX-License-Identifier: MPL-2.0
/**
 * Badges (community/event-name-badge): the frame for every style, piece and size, the colour
 * of each role, and what older badges still open as.
 *
 * The hook works the frame out as plain rectangles, so it can be checked without a browser.
 * How the words fit their place needs a real browser and is not covered here.
 *
 * Run with: node --test tests/event-name-badge.test.ts
 */
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import type { InputValue } from '../engine/src/inputs.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { exportSizeDriver } from '../shells/web/src/views/export-size.ts';
import { analyseIsolation } from '../scripts/tool-isolation.ts';
import { baseHost } from './helpers/host.ts';

const root = new URL('../community/', import.meta.url);
const read = (path: string): Promise<string> => readFile(new URL(path, root), 'utf8');
const tool = await loadTool('event-name-badge', read);
const source = await read('event-name-badge/hooks.js');

interface Box { x: number; y: number; w: number; h: number; on?: string; fill?: string }
interface Frame { blocks: Box[]; rings: { cx: number; cy: number; r: number }[]; photo: Box | null; logo: Box; event: Box | null; words: Box; role: Box | null; qr: Box | null }
interface Theme { lead: string; onLead: string; partner: string; surface: string; text: string }
type Colours = { card: string; role: string; two: string; three: string };
type Has = { photo: boolean; qr: boolean; event: boolean; slot: boolean; back: boolean; sign: boolean };
type Role = { label: string; group: string; marks: number };
const kit = new Function('host', `${source}\n;return { cardFrame, speakerFrame, roleColour, contrast, inkOn, ROLES, SIZES, FIRST_SIZE };`)(undefined) as {
  cardFrame(look: string, w: number, h: number, c: Colours, has: Has): Frame;
  speakerFrame(look: string, w: number, h: number, c: Colours, has: Has): Frame;
  roleColour(group: string, card: string, t: Theme): string;
  contrast(a: string, b: string): number;
  inkOn(ground: string, t: Theme): string;
  ROLES: Record<string, Role>; SIZES: Record<string, string[]>; FIRST_SIZE: Record<string, string>;
};

const LOOKS = ['classic', 'panels', 'signal', 'orbit'];
const C: Colours = { card: 'card', role: 'role', two: 'two', three: 'three' };
const size = tool.manifest.inputs.find((i) => i.id === 'size') as unknown as { options: { value: string; width: number; height: number; unit: string; showIf: { piece: string } }[] };
const meets = (a: Box, b: Box): boolean => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;

function* frames(): Generator<{ label: string; w: number; h: number; f: Frame }> {
  for (const look of LOOKS) for (const o of size.options) {
    const piece = o.showIf.piece, k = 1000 / Math.min(o.width, o.height), w = o.width * k, h = o.height * k;
    for (let bits = 0; bits < 32; bits++) {
      const has: Has = { photo: !!(bits & 1), qr: !!(bits & 2), event: !!(bits & 4), slot: piece === 'badge' && !!(bits & 8), back: piece === 'badge' && !!(bits & 16), sign: piece === 'door' };
      if (has.back && (has.photo || has.event)) continue;
      const label = `${piece} ${look} ${o.value} ${Object.entries(has).flatMap(([n, v]) => (v ? [n] : [])).join(' ')}`;
      yield { label, w, h, f: piece === 'speaker' ? kit.speakerFrame(look, w, h, C, has) : kit.cardFrame(look, w, h, C, has) };
    }
  }
}

test('every part stays on the card, apart from the others, on the colour it was chosen for', () => {
  const faults: string[] = [];
  let checked = 0;
  for (const { label, w, h, f } of frames()) {
    checked++;
    const parts = (['logo', 'event', 'words', 'role', 'qr'] as const).flatMap((k) => (f[k] ? [[k, f[k]] as const] : []));
    const least = Math.min(w, h);
    for (const [id, b] of parts) {
      if (![b.x, b.y, b.w, b.h].every(Number.isFinite)) faults.push(`${label}: ${id} is not a number`);
      if (b.x < -0.5 || b.y < -0.5 || b.x + b.w > w + 0.5 || b.y + b.h > h + 0.5) faults.push(`${label}: ${id} leaves the card`);
      if (b.w < least * 0.12 || b.h < least * 0.05) faults.push(`${label}: ${id} has no room (${Math.round(b.w)}x${Math.round(b.h)})`);
      if (id === 'words' && b.h < least * 0.2) faults.push(`${label}: the name has no room (${Math.round(b.h)})`);
      if (id === 'logo' || id === 'event') for (const c of f.rings) {
        const dx = Math.max(b.x - c.cx, c.cx - b.x - b.w, 0), dy = Math.max(b.y - c.cy, c.cy - b.y - b.h, 0);
        if (Math.hypot(dx, dy) < c.r) faults.push(`${label}: ${id} over a ring`);
      }
      if (f.photo && id !== 'qr' && meets(f.photo, b)) faults.push(`${label}: ${id} over the photo`);
      if (!b.on) continue;
      const on = f.blocks.filter((x) => meets(x, b)).at(-1);
      if ((on?.fill ?? 'card') !== b.on) faults.push(`${label}: ${id} chosen for ${b.on}, sits on ${on?.fill ?? 'card'}`);
      if (on && (b.x < on.x - 0.5 || b.y < on.y - 0.5 || b.x + b.w > on.x + on.w + 0.5 || b.y + b.h > on.y + on.h + 0.5)) faults.push(`${label}: ${id} crosses the edge of a block`);
    }
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) if (meets(parts[i]![1], parts[j]![1])) faults.push(`${label}: ${parts[i]![0]} over ${parts[j]![0]}`);
    if (f.photo && f.qr && meets(f.photo, f.qr)) faults.push(`${label}: the code over the photo`);
  }
  assert.ok(checked >= 900, `${checked} frames checked`);
  assert.deepEqual([...new Set(faults)].slice(0, 30), [], `${faults.length} faults`);
});

const BRANDS: Record<string, Theme> = {
  pine: { lead: '#04372f', onLead: '#ffffff', partner: '#00875a', surface: '#ffffff', text: '#0b1419' },
  green: { lead: '#30ba78', onLead: '#0c322c', partner: '#192072', surface: '#ffffff', text: '#0c322c' },
  yellow: { lead: '#ffd400', onLead: '#111111', partner: '#e4002b', surface: '#fffdf5', text: '#111111' },
  dark: { lead: '#ff5c8a', onLead: '#1a0710', partner: '#7c5cff', surface: '#0e0f13', text: '#f4f4f6' },
  grey: { lead: '#777777', onLead: '#ffffff', partner: '#777777', surface: '#ffffff', text: '#222222' },
  pale: { lead: '#f3efe6', onLead: '#2b2620', partner: '#e8dfcc', surface: '#ffffff', text: '#2b2620' },
};

test('a role shows on its card and its word reads, for very different brands', () => {
  const faults: string[] = [];
  for (const [brand, t] of Object.entries(BRANDS)) for (const card of [t.surface, t.text, t.lead]) for (const group of ['stage', 'company', 'host', 'guest']) {
    const colour = kit.roleColour(group, card, t);
    if (kit.contrast(colour, card) < 1.3) faults.push(`${brand} ${group} vanishes into ${card}`);
    if (kit.contrast(kit.inkOn(colour, t), colour) < 4.4) faults.push(`${brand} ${group}: the word does not read`);
  }
  assert.deepEqual(faults, []);
});

test('colour is never the only thing that tells two roles apart', () => {
  const seen = new Set<string>();
  for (const [id, r] of Object.entries(kit.ROLES)) { assert.ok(r.label, id); const key = `${r.group}:${r.marks}`; assert.ok(!seen.has(key), `${id} repeats ${key}`); seen.add(key); }
  const status = tool.manifest.inputs.find((i) => i.id === 'status')!.options as { value: string }[];
  assert.deepEqual(status.map((o) => o.value).filter((v) => v !== 'none').sort(), Object.keys(kit.ROLES).sort());
});

async function mount(values: Record<string, unknown>): Promise<Awaited<ReturnType<typeof createRuntime>>> {
  return createRuntime(tool, baseHost(), values as Record<string, InputValue>);
}
async function hydrate(values: Record<string, unknown>): Promise<string> {
  const runtime = await mount(values), html = runtime.getHydrated();
  runtime.destroy();
  return html;
}

test('each piece offers its own sizes, prints at them, and takes one of them when it is chosen', async () => {
  const dims = exportSizeDriver(tool.manifest as never)!;
  assert.equal(dims.id, 'size');
  assert.deepEqual(dims.dims.a6land, { width: 148, height: 105, unit: 'mm' });
  assert.deepEqual(dims.dims['4x6in'], { width: 101.6, height: 152.4, unit: 'mm' });
  assert.deepEqual(dims.dims.s916, { width: 1080, height: 1920, unit: 'px' });
  for (const [piece, list] of Object.entries(kit.SIZES)) {
    assert.deepEqual(size.options.filter((o) => o.showIf.piece === piece).map((o) => o.value).sort(), [...list].sort(), piece);
    assert.ok(list.includes(kit.FIRST_SIZE[piece]!));
  }
  const runtime = await mount({ size: 'a7' });
  const value = (): unknown => runtime.getModel().find((i) => i.id === 'size')?.value;
  await runtime.setInput('piece', 'speaker');
  assert.equal(value(), 's45');
  await runtime.setInput('size', 's916');
  await runtime.setInput('firstname', 'Alex');
  assert.equal(value(), 's916', 'a size that belongs to the piece is kept');
  await runtime.setInput('piece', 'door');
  assert.equal(value(), 'a5land');
  runtime.destroy();
});

test('a badge saved before this version keeps its values, its size and its style', async () => {
  const before = { firstname: 'Alex', lastname: 'Morgan', pronouns: 'they/them', nameWeight: 500, jobTitle: 'Advocate', company: 'Harbour Trust', tracks: [{ label: 'Security', color: '#b45309' }], size: '6x4in', status: 'presenter', roleColor: '#7c3aed', background: '#ffffff', eventName: 'Open Systems Day', eventWeight: 500, showQr: true, url: 'https://example.com/a' };
  for (const eventLook of ['classic', 'signal', 'orbit']) {
    const runtime = await mount({ ...before, eventLook }), html = runtime.getHydrated();
    for (const text of ['Alex', 'Morgan', 'they/them', 'Advocate', 'Harbour Trust', 'Security', 'Presenter', 'Open Systems Day', '#7c3aed', `eb-look-${eventLook}`]) assert.ok(html.includes(text), `${eventLook}: ${text}`);
    assert.equal(runtime.getModel().find((i) => i.id === 'size')?.value, '6x4in');
    runtime.destroy();
  }
});

test('the back carries its own words and never the person', async () => {
  const html = await hydrate({ side: 'back', firstname: 'Alex', lastname: 'Morgan', jobTitle: 'Advocate', status: 'speaker', eventName: 'Open Systems Day', backText: 'Need a hand?\nAsk the crew <b>' });
  assert.match(html, /class="eb-heading"[^>]*>Need a hand\?</);
  assert.ok(html.includes('Ask the crew &lt;b&gt;'));
  assert.doesNotMatch(html, /Alex|Morgan|Advocate|>Speaker/);
});

test('a door sign with no name on it is a sign for the room', async () => {
  assert.match(await hydrate({ piece: 'door', place: 'Garden Hall' }), /class="eb-heading"[^>]*>Garden Hall</);
  const named = await hydrate({ piece: 'door', place: 'Room 2.14', firstname: 'Mei' });
  assert.match(named, /class="eb-first"[^>]*>Mei</);
  assert.match(named, /class="eb-role-line"[^>]*>Room 2.14</);
});

test('motion belongs to the speaker card, uses drawn steps and ends on the finished card', async () => {
  assert.doesNotMatch(await hydrate({ arrive: 'build' }), /class="eb-clock"|data-clip-ms/, 'a badge never moves');
  const css = await read('event-name-badge/styles.css');
  const grammar = /^([a-z][a-z0-9-]*) (\d+)ms (?:linear|cubic-bezier\([\d.,-]+\)) (\d+)ms$/;
  for (const eventLook of LOOKS) {
    const html = await hydrate({ piece: 'speaker', eventLook, arrive: 'build', hold: 2, firstname: 'Alex', talk: 'Repair </script>', eventName: 'Open Systems Day' });
    const m = JSON.parse(/class="eb-motion-data">([\s\S]*?)<\/script>/.exec(html)![1]!) as { steps: Record<string, string>; end: number; clip: number };
    for (const [part, step] of Object.entries(m.steps)) {
      const parsed = grammar.exec(step);
      assert.ok(parsed, `${eventLook}: ${part} is ${step}`);
      assert.ok(css.includes(`@keyframes ${parsed[1]} `), `${eventLook}: ${parsed[1]} is drawn`);
      assert.ok(Number(parsed[2]) + Number(parsed[3]) <= m.end + 1, `${eventLook}: ${part}`);
    }
    assert.equal(m.clip, m.end + 2000);
    assert.ok(m.end < 6000);
  }
});

test('the hook can run in a Worker, and every starting piece uses real inputs', async () => {
  const { clean, realmBound } = analyseIsolation(source);
  assert.ok(clean, `reaches for ${realmBound.join(', ')}`);
  assert.equal(tool.manifest.isolate, true);
  const inputs = new Map(tool.manifest.inputs.map((i) => [i.id, i]));
  const files = (await readdir(new URL('event-name-badge/templates/', root))).filter((f) => f.endsWith('.json'));
  assert.ok(files.length >= 8);
  for (const f of files) {
    const t = JSON.parse(await read(`event-name-badge/templates/${f}`)) as { values: Record<string, unknown> };
    for (const [k, v] of Object.entries(t.values)) {
      assert.ok(inputs.has(k) || k.startsWith('__export_'), `${f}: ${k}`);
      const options = inputs.get(k)?.options as { value: string }[] | undefined;
      if (options) assert.ok(options.some((o) => o.value === v), `${f}: ${k} is ${String(v)}`);
    }
    const chosen = size.options.find((o) => o.value === t.values.size)!;
    assert.equal(chosen.showIf.piece, t.values.piece, f);
  }
});

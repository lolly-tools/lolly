// SPDX-License-Identifier: MPL-2.0
/**
 * Dynamic Layout (community/dynamic-layout): the arrangements, the colours and the motion data.
 *
 * The hook works out where every part goes as plain rectangles, so the layout itself can be
 * checked without a browser: every arrangement, in every shape, with every mix of content.
 * How the type fits its box needs a real browser and is not covered here.
 *
 * Run with: node --test tests/dynamic-layout.test.ts
 */
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { test } from 'node:test';
import type { InputValue } from '../engine/src/inputs.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { parseUrlState } from '../engine/src/url-mode.ts';
import { analyseIsolation } from '../scripts/tool-isolation.ts';
import { baseHost } from './helpers/host.ts';

const root = new URL('../community/', import.meta.url);
const read = (path: string): Promise<string> => readFile(new URL(path, root), 'utf8');
const tool = await loadTool('dynamic-layout', read);
const source = await read('dynamic-layout/hooks.js');

interface Box { x: number; y: number; w: number; h: number; on?: string; role?: string; line?: boolean; disc?: boolean; over?: boolean; scrim?: string }
interface Placed { shape: string; fields: Box[]; text: Record<string, Box>; pic?: Box; logo?: Box }
interface Theme { lead: string; onLead: string; partner: string; surface: string; text: string }
interface Has { pic: boolean; head: boolean; copy: boolean; detail: boolean; cta: boolean; logo: boolean; chars: number; headChars: number; subChars: number; bodyLines: number[] }
const kit = new Function('host', `${source}\n;return { place, palette, contrast, chooseArrangement, moveLogo, SAVED_GROUNDS };`)(undefined) as {
  place(name: string, w: number, h: number, has: Has): Placed;
  palette(theme: string, t: Theme): Record<string, string>;
  contrast(a: string, b: string): number;
  chooseArrangement(has: Has, shape: string): string;
  moveLogo(out: Placed, corner: string, w: number, h: number): void;
  SAVED_GROUNDS: Record<string, { ground: string }>;
};

const NAMES = ['panels', 'poster', 'picture', 'editorial', 'blocks', 'framed', 'layered', 'centred'];
const SIZES: [number, number][] = [[1920, 1080], [1600, 1200], [1200, 1200], [1080, 1350], [1080, 1920], [1500, 500], [1456, 180], [210, 297]];

/** Every mix of parts a person can fill in, with a headline always there. */
function* contents(): Generator<Has> {
  for (let bits = 0; bits < 32; bits++) {
    const on = (n: number): boolean => (bits & (1 << n)) !== 0;
    const copy = on(1);
    yield { pic: on(0), head: true, copy, detail: on(2), cta: on(3), logo: on(4), chars: copy ? 150 : 0, headChars: 24, subChars: copy ? 44 : 0, bodyLines: copy ? [105] : [] };
  }
}

const meets = (a: Box, b: Box): boolean => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;

test('every arrangement keeps its words on the page and apart, in every shape and mix of content', () => {
  const faults: string[] = [];
  let checked = 0;
  for (const name of NAMES) for (const [w, h] of SIZES) for (const has of contents()) {
    const out = kit.place(name, w, h, has);
    const label = `${name} ${w}x${h} ${Object.entries(has).filter(([, v]) => v === true).map(([k]) => k).join('+')}`;
    const words = Object.entries(out.text);
    if (out.logo) words.push(['logo', out.logo]);
    checked++;
    for (const [id, b] of words) {
      if (!Object.values(b).every((v) => typeof v !== 'number' || Number.isFinite(v))) faults.push(`${label}: ${id} is not a number`);
      if (b.x < -0.5 || b.y < -0.5 || b.x + b.w > w + 0.5 || b.y + b.h > h + 0.5) faults.push(`${label}: ${id} leaves the page`);
      if (b.w < Math.min(w, h) * 0.06 || b.h < Math.min(w, h) * 0.02) faults.push(`${label}: ${id} has no room (${Math.round(b.w)}x${Math.round(b.h)})`);
    }
    for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) {
      if (meets(words[i]![1], words[j]![1])) faults.push(`${label}: ${words[i]![0]} over ${words[j]![0]}`);
    }
    if (!out.text.head) faults.push(`${label}: the headline is missing`);
  }
  assert.ok(checked >= 2000, `${checked} layouts checked`);
  assert.deepEqual([...new Set(faults)].slice(0, 25), [], `${faults.length} faults`);
});

test('words sit wholly on the ground their colour was measured against', () => {
  const faults: string[] = [];
  for (const name of NAMES) for (const [w, h] of SIZES) for (const has of contents()) {
    const out = kit.place(name, w, h, has);
    for (const [id, b] of Object.entries(out.text)) {
      // The last part painted under the box decides, exactly as it does on the page.
      const under = [...out.fields.filter((f) => !f.over && !f.line), ...(out.pic ? [{ ...out.pic, role: 'pic' }] : []), ...out.fields.filter((f) => f.over)];
      const hit = under.filter((f) => meets(f, b) && !(f.disc && f.role === 'tone')).at(-1);
      const want = !hit ? 'ink' : hit.role === 'pic' ? 'onPic' : hit.role === 'ground' ? 'ink' : `on${hit.role![0]!.toUpperCase()}${hit.role!.slice(1)}`;
      if (hit?.disc) faults.push(`${name} ${w}x${h}: ${id} over a disc`);
      else if (b.on !== want) faults.push(`${name} ${w}x${h}: ${id} set for ${b.on} but sits on ${want}`);
    }
  }
  assert.deepEqual([...new Set(faults)].slice(0, 25), []);
});

const BRANDS: Record<string, Theme> = {
  pine: { lead: '#04372f', onLead: '#ffffff', partner: '#7fb8a4', surface: '#ffffff', text: '#0b1419' },
  green: { lead: '#30ba78', onLead: '#0c322c', partner: '#192072', surface: '#ffffff', text: '#0c322c' },
  yellow: { lead: '#ffd400', onLead: '#111111', partner: '#e4002b', surface: '#fffdf5', text: '#111111' },
  dark: { lead: '#ff5c8a', onLead: '#1a0710', partner: '#7c5cff', surface: '#0e0f13', text: '#f4f4f6' },
  grey: { lead: '#777777', onLead: '#ffffff', partner: '#777777', surface: '#ffffff', text: '#222222' },
  pale: { lead: '#f3efe6', onLead: '#2b2620', partner: '#e8dfcc', surface: '#ffffff', text: '#2b2620' },
};

test('text reads on every ground and block, for very different brands', () => {
  const faults: string[] = [];
  for (const [brand, t] of Object.entries(BRANDS)) for (const theme of ['paper', 'tint', 'lead', 'ink', 'midnight', 'persimmon']) {
    const p = kit.palette(theme, t);
    for (const [on, ink] of [['ground', 'ink'], ['one', 'onOne'], ['two', 'onTwo'], ['three', 'onThree']] as const) {
      const c = kit.contrast(p[on]!, p[ink]!);
      if (c < 4.4) faults.push(`${brand} ${theme}: ${ink} on ${on} is ${c.toFixed(2)}`);
    }
    if (kit.SAVED_GROUNDS[theme]) continue; // drawn in the colours it was saved with
    for (const block of ['one', 'two']) if (kit.contrast(p[block]!, p.ground!) < 1.2) faults.push(`${brand} ${theme}: block ${block} vanishes`);
  }
  assert.deepEqual(faults, []);
});

const themed = (): ReturnType<typeof baseHost> => {
  const host = baseHost();
  const set = createTokenSet({
    color: { semantic: { $type: 'color', primary: { $value: '#04372f' }, 'on-primary': { $value: '#ffffff' }, secondary: { $value: '#7fb8a4' }, surface: { $value: '#ffffff' }, text: { $value: '#0b1419' } } },
  });
  return { ...host, tokens: { ...host.tokens, resolve: async (ref: string) => set.resolve(ref) } } as unknown as ReturnType<typeof baseHost>;
};

async function hydrate(values: Record<string, InputValue>): Promise<string> {
  const runtime = await createRuntime(tool, themed(), values);
  const html = runtime.getHydrated();
  runtime.destroy();
  return html;
}

test('links saved before the arrangements still open as two panels in their own colours', async () => {
  const link = (q: string): Record<string, InputValue> => parseUrlState(q, tool.manifest).values;
  const old = await hydrate(link('heading=Hello&body=World&theme=pine'));
  assert.match(old, /class="dl dl-panels dl-wide/);
  assert.match(old, /background:#0b1419/, 'pine is the dark ground');
  assert.equal(await hydrate(link('heading=Hello&theme=white')), await hydrate(link('heading=Hello')), 'white is paper, the default');
  assert.equal(await hydrate(link('heading=Hello&theme=ink')), await hydrate(link('heading=Hello&ground=ink')), 'the short name and the long one agree');
  for (const [name, saved] of Object.entries(kit.SAVED_GROUNDS)) {
    assert.match(await hydrate(link(`heading=Hello&theme=${name}`)), new RegExp(`background:${saved.ground}`), `${name} keeps its colour`);
  }
});

test('parts are written in the order they stack, because the vector formats ignore z-index', async () => {
  const html = (await hydrate({ arrangement: 'layered', heading: 'Card', body: 'Copy', bgImage: { id: 'x', url: 'data:image/png;base64,AA==' } as unknown as InputValue })).replace(/<script[\s\S]*?<\/script>/g, '');
  assert.ok(html.indexOf('class="dl-pic') > 0 && html.indexOf('class="dl-pic') < html.indexOf('dl-over'), 'the card comes after the picture');
  assert.ok(html.indexOf('dl-over') < html.indexOf('dl-headbox'), 'and the words after the card');
});

test('motion is left out until it is asked for, and Rearrange carries three whole arrangements', async () => {
  assert.doesNotMatch(await hydrate({ heading: 'Still' }), /class="dl-clock"|type="application\/json"/);
  const html = await hydrate({ heading: 'Move </script>', detail: 'Friday', arrangement: 'layered', motion: 'rearrange' });
  const json = /class="dl-motion-data">([\s\S]*?)<\/script>/.exec(html);
  assert.ok(json, 'the data survives a headline that holds a closing tag');
  const data = JSON.parse(json[1]!) as { stages: { fields: unknown[]; text: Record<string, unknown> }[]; ease: string };
  assert.equal(data.stages.length, 3);
  for (const stage of data.stages) assert.ok(stage.text.head && stage.text.detail && Array.isArray(stage.fields));
  assert.doesNotMatch(html, /undefined|NaN/);
});

test('the headline rises in order and nothing outlasts the clip', async () => {
  const template = await read('dynamic-layout/template.html');
  const body = /\/\/ dl-motion-start([\s\S]*?)\/\/ dl-motion-end/.exec(template);
  assert.ok(body);
  type Step = { at: number; ms: number; gap?: number };
  const plan = new Function(`${body[1]};return dlPlan;`)() as (p: object, n: object) => Record<string, Step> & { end: number };
  for (const motion of ['build', 'headline']) for (const n of [{ fields: 3, pic: 1, lines: 4, rest: 5 }, { fields: 0, pic: 0, lines: 1, rest: 0 }, { fields: 1, pic: 0, lines: 2, rest: 2 }]) {
    const s = plan({ motion, unitMs: 400, blockMs: 700, gapMs: 112 }, n);
    const ends = (['lines', 'fields', 'pic', 'rest', 'travel'] as const).filter((k) => s[k]).map((k) => s[k]!.at + s[k]!.ms + (s[k]!.gap ?? 0) * (Math.max(1, (n as Record<string, number>)[k] ?? 1) - 1));
    assert.ok(Math.max(...ends) <= s.end + 1, `${motion} ${JSON.stringify(n)}: ${Math.max(...ends)} after ${s.end}`);
  }
});

test('the hook can run in a Worker, and every starting layout names a real arrangement', async () => {
  const { clean, realmBound } = analyseIsolation(source);
  assert.ok(clean, `reaches for ${realmBound.join(', ')}`);
  assert.equal(tool.manifest.isolate, true);
  const inputs = new Map(tool.manifest.inputs.map((i) => [i.id, i]));
  const names = new Set((inputs.get('arrangement')!.options as { value: string }[]).map((o) => o.value));
  const files = (await readdir(new URL('dynamic-layout/templates/', root))).filter((f) => f.endsWith('.json'));
  assert.ok(files.length >= 8);
  for (const f of files) {
    const t = JSON.parse(await read(`dynamic-layout/templates/${f}`)) as { values: Record<string, unknown> };
    assert.ok(names.has(String(t.values.arrangement)), f);
    for (const k of Object.keys(t.values)) assert.ok(inputs.has(k) || k.startsWith('__export_'), `${f}: ${k}`);
  }
});

test('the SUSE pack changes the type weights and nothing else', { skip: existsSync(new URL('../brands/suse/tools/dynamic-layout/tool.json', import.meta.url)) ? false : 'brands/suse is not checked out, so its overlay cannot be read here' }, async () => {
  const strip = (m: { inputs: { id: string; default?: unknown }[] } & Record<string, unknown>): unknown => {
    const { extends: _base, ...rest } = m;
    return { ...rest, inputs: m.inputs.map((i) => (/FontWeight$/.test(i.id) ? { ...i, default: 0 } : i)) };
  };
  const suse = JSON.parse(await readFile(new URL('../brands/suse/tools/dynamic-layout/tool.json', import.meta.url), 'utf8'));
  assert.deepEqual(strip(suse), strip(JSON.parse(await read('dynamic-layout/tool.json'))));
});

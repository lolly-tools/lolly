// SPDX-License-Identifier: MPL-2.0
/**
 * Fauna Mascots, opened for its tests: the tool as the runtime loads it, its menus, and the drawing code
 * inside its hooks. Not collected by the test glob (only *.test.ts is).
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import { JSDOM } from 'jsdom';
import { loadTool } from '../../engine/src/index.ts';

export type Values = Record<string, unknown>;
export interface Drawn { drawing: string; inputNotices: Values }
export interface Option { value: string; aliases?: string[] }
export interface Field { id: string; type: string; default?: unknown; options?: Option[]; min?: number; max?: number }

export const dir = new URL('../../brands/lolly-demo/tools/', import.meta.url);
export const tool = await loadTool('fauna-mascots', async (path) => readFileSync(new URL(path, dir), 'utf8'));
export const source = readFileSync(new URL('fauna-mascots/hooks.js', dir), 'utf8');
export const fields = tool.manifest.inputs as unknown as Field[];
export const field = (id: string): Field => fields.find((f) => f.id === id)!;
export const options = (id: string): string[] => field(id).options!.map((o) => o.value);
export const defaults = Object.fromEntries(fields.map((f) => [f.id, f.default]));
export const ANIMALS = options('animal');
export const POSES = options('pose');
export const wave = { pose: 'waving', expression: 'happy', say: 'Welcome aboard!' };
export const parser = new (new JSDOM('').window.DOMParser)();
export const parse = (svg: string): Document => parser.parseFromString(svg, 'image/svg+xml');
/** A clock that stands still, because on a slow machine the tool settles for a smaller picture. */
const CALM = { now: () => 0 };
/** The hooks and the drawing code inside them, as a fresh copy with nothing remembered. `page` is null in isolation. */
export const open = (host: unknown = {}, clock: unknown = CALM, stream: unknown = CompressionStream, page: unknown = {}): any =>
  new Function('host', 'performance', 'CompressionStream', 'document', `${source}
return { onInit, onInput, CAST, Rig, Figure, MOOD, Things, Marks, Motion, Draw, Page, Stage, Sculpt, Studio };`)(host, clock, stream, page ?? undefined);
export const kit = open();
export const model = (v: Values): unknown[] => fields.map((f) => ({ id: f.id, value: v[f.id] ?? f.default }));
export const SMALL = { width: 200, height: 200 };
/** One drawing, straight from the hook, with no page to report progress to. */
export const draw = async (v: Values, canvasSize: unknown = SMALL): Promise<string> =>
  ((await kit.onInit({ model: model(v), canvasSize })) as Drawn).drawing;
export const pictureOf = (svg: string): string => /href="data:image\/png;base64,([^"]+)"/.exec(svg)?.[1] ?? '';
export const pixels = (svg: string, width = 200): { data: Buffer; width: number; height: number } => {
  const fit = { fitTo: { mode: 'width' as const, value: width }, font: { loadSystemFonts: false } };
  const shot = new Resvg(svg.replace('width="100%" height="100%"', ''), fit).render();
  return { data: shot.pixels, width: shot.width, height: shot.height };
};
/** The strongest paint on the outermost pixels, so on a see-through canvas anything cut off shows up. */
export function rim(data: Uint8Array | Uint8ClampedArray, w: number, h: number): number {
  let most = 0;
  for (let x = 0; x < w; x++) most = Math.max(most, data[x * 4 + 3]!, data[((h - 1) * w + x) * 4 + 3]!);
  for (let y = 0; y < h; y++) most = Math.max(most, data[y * w * 4 + 3]!, data[(y * w + w - 1) * 4 + 3]!);
  return most;
}
export function checkPicture(svg: string, label: string): void {
  // The letters of a picture's bytes can spell anything.
  assert.doesNotMatch(svg.replace(/base64,[^"]+/g, ''), /NaN|undefined|Infinity|\bnull\b/, label);
  // This reader refuses anything that is not well-formed, and is far quicker than a page's.
  assert.doesNotThrow(() => new Resvg(svg, { font: { loadSystemFonts: false } }), label);
  const ids = [...svg.matchAll(/\sid="([^"]*)"/g)].map((m) => m[1]!);
  assert.equal(new Set(ids).size, ids.length, `${label}: no name twice`);
  for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(id!), `${label}: #${id} exists`);
}
/** Every track runs in order, ends where it starts and lasts one loop. */
export function checkLoop(svg: string, seconds: number, label: string): number {
  const tracks = svg.match(/<animateTransform\b[^>]*>/g) ?? [];
  for (const track of tracks) {
    const read = (name: string): string => new RegExp(`\\s${name}="([^"]*)"`).exec(track)?.[1] ?? '';
    const times = read('keyTimes').split(';').map(Number);
    const values = read('values').split(';');
    assert.equal(times.length, values.length, label);
    assert.ok(times[0] === 0 && times.at(-1) === 1 && times.every((t, i) => !i || t > times[i - 1]!), `${label}: ${times}`);
    assert.equal(values[0], values.at(-1), `${label}: the loop closes`);
    assert.equal(read('dur'), `${seconds}s`, label);
    assert.equal(read('repeatCount'), 'indefinite', label);
  }
  assert.doesNotMatch(svg, /<(?:animate|set|use|animateMotion)\b/, `${label}: only what every reader plays`);
  return tracks.length;
}

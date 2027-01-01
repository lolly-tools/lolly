// SPDX-License-Identifier: MPL-2.0
/**
 * Read the triangles a mascot tool hands over (lib/pose-view.ts draws them).
 *
 * A tool can only give its page text, so the figure arrives as one string in the tool's
 * `poseMesh` value: a line of JSON, then one line of base64 for each list of numbers.
 *
 *   { v: 1, key, at, eye, flip, yaw, step, light, floor, finish, lift, even, parts }
 *   places     three 16-bit whole numbers a corner, in steps of `step` units
 *   facing     four signed bytes a corner: the way it faces, then the room light there
 *   colour     red, green, blue and the part, a byte each
 *   finish     one byte a corner, a row of the header's `finish` table, and of its `lift` and `even` lists if it has them
 *   triangles  three corners each: 16 bits a corner up to 65,535 corners, otherwise 32
 *   shade      the soft shadow on the ground, when the header has a floor
 *
 * All numbers are little-endian. Nothing here trusts the tool: a string that does not add up
 * is no model, and `poseModelOf` then checks every value and every corner.
 */
import type { PoseModel } from './pose-view.ts';

/** The most text worth decoding: about four times what the busiest figure takes. */
const MAX_TEXT = 24_000_000;

export interface PoseText {
  /** What `poseModelOf` checks and `PoseView.load` takes. */
  model: Record<string, unknown>;
  key: string;
  /** Degrees the model was built turned by: the camera's angle is the hold's turn less this. */
  yaw: number;
}

const isBase64Ctor = (c: object): c is { fromBase64(text: string): Uint8Array } =>
  'fromBase64' in c && typeof c.fromBase64 === 'function';

function bytesOf(text: string, win: { atob(text: string): string }): Uint8Array {
  if (isBase64Ctor(Uint8Array)) return Uint8Array.fromBase64(text);
  const raw = win.atob(text);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** Whole numbers of `size` bytes, read little-endian whatever the machine. */
function wholes(bytes: Uint8Array, size: 2 | 4, signed: boolean): Int16Array | Uint16Array | Uint32Array | null {
  if (bytes.length % size !== 0) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const n = bytes.length / size;
  const out = size === 4 ? new Uint32Array(n) : signed ? new Int16Array(n) : new Uint16Array(n);
  for (let i = 0; i < n; i++) out[i] = size === 4 ? view.getUint32(i * 4, true) : signed ? view.getInt16(i * 2, true) : view.getUint16(i * 2, true);
  return out;
}

export function readPoseText(text: string, win: { atob(text: string): string } = globalThis): PoseText | null {
  if (!text || text.length > MAX_TEXT || text[0] !== '{') return null;
  try {
    const lines = text.split('\n');
    const head = JSON.parse(lines[0]!) as Record<string, unknown>;
    const step = head.step;
    const table = head.finish;
    if (head.v !== 1 || typeof head.key !== 'string' || !head.key || typeof step !== 'number' || !(step > 0) || !Array.isArray(table)) return null;
    const [places, facing, colour, finish, triangles, shade] = [1, 2, 3, 4, 5, 6].map((i) => bytesOf(lines[i] ?? '', win));
    const p = wholes(places!, 2, true);
    if (!p || p.length % 3 !== 0) return null;
    const n = p.length / 3;
    if (finish!.length !== n) return null;
    const position = new Float32Array(p.length);
    for (let i = 0; i < p.length; i++) position[i] = p[i]! * step;
    const rows = new Uint8Array(table.length * 4);
    for (const [i, row] of table.entries()) {
      if (!Array.isArray(row) || row.length !== 4) return null;
      rows.set(row.map((v) => Math.max(0, Math.min(255, Math.round(Number(v) || 0)))), i * 4);
    }
    const looks = new Uint8Array(n * 4), perCorner = (list: unknown): Uint8Array | undefined => {
      if (!Array.isArray(list) || list.length !== table.length || !list.every((v) => typeof v === 'number')) return undefined;
      const values = Uint8Array.from(list as number[], (v) => Math.max(0, Math.min(255, Math.round(v))));
      return finish!.map((row) => values[row] ?? 0);
    };
    const lift = perCorner(head.lift), even = perCorner(head.even);
    for (let i = 0; i < n; i++) {
      const at = finish![i]! * 4;
      if (at + 4 > rows.length) return null;
      looks[i * 4] = rows[at]!; looks[i * 4 + 1] = rows[at + 1]!; looks[i * 4 + 2] = rows[at + 2]!; looks[i * 4 + 3] = rows[at + 3]!;
    }
    const corners = wholes(triangles!, n > 65_535 ? 4 : 2, false);
    if (!corners) return null;
    const floor = head.floor && typeof head.floor === 'object' ? { ...head.floor, shade: shade! } : null;
    return {
      key: head.key,
      yaw: typeof head.yaw === 'number' && Number.isFinite(head.yaw) ? head.yaw : 0,
      model: {
        key: head.key, at: head.at, eye: head.eye, flip: head.flip === true, light: head.light, from: head.from, parts: head.parts, floor,
        position,
        normal: new Int8Array(facing!.buffer, facing!.byteOffset, facing!.byteLength),
        color: colour!,
        finish: looks, lift, even,
        index: corners instanceof Uint32Array ? corners : Uint32Array.from(corners),
      } satisfies Record<keyof PoseModel | 'from' | 'parts', unknown>,
    };
  } catch {
    return null;
  }
}

// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ICON_DRAW_SCHEMA } from '@lolly/engine';
import { DRAW_ICON_TOOL_DEF } from '../src/draw-icon.ts';
import { callTool } from '../src/tools.ts';

const KEY = [
  { shape: 'circle', part: 'base', centre: [7.5, 15.5], radius: 4.5 },
  { shape: 'line', part: 'base', points: [[11, 12], [20, 3]], closed: false },
  { shape: 'line', part: 'accent', points: [[16, 7], [19, 10]], closed: false },
];

test('lolly_draw_icon returns a themable SVG in the design system colours and a picture to check', async () => {
  const res = await callTool('lolly_draw_icon', { shapes: KEY });
  assert.ok(!res.isError);
  const out = res.structuredContent as { svg: string; theme: string; themes: string[] };
  assert.match(out.svg, /class="c1"/);
  assert.ok(out.themes.includes(out.theme));
  const image = res.content.find(c => c.type === 'image') as { data: string };
  assert.equal(Buffer.from(image.data, 'base64').subarray(1, 4).toString(), 'PNG');
  const other = out.themes[1];
  if (other) assert.notEqual(((await callTool('lolly_draw_icon', { shapes: KEY, theme: other })).structuredContent as { svg: string }).svg, out.svg);
});

test('lolly_draw_icon says what to change when a drawing cannot work', async () => {
  const res = await callTool('lolly_draw_icon', { shapes: KEY.slice(0, 2) });
  assert.equal(res.isError, true);
  assert.equal((res.structuredContent as { error: { code: string } }).error.code, 'icon.one-part');
});

test('lolly_draw_icon description matches the stroke-count limits in its schema', () => {
  const { minItems, maxItems } = ICON_DRAW_SCHEMA.properties.shapes;
  assert.ok(DRAW_ICON_TOOL_DEF.description.includes(`${minItems} to ${maxItems} strokes`));
});

// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly_draw_icon` (plan 442): an icon drawn by the calling model as strokes on a 24
 * grid, returned as the two-tone SVG the design system's own icons are.
 *
 * The model says where the strokes go; the engine (`icon-draw.ts`) fits, outlines and
 * colours them, so only numbers cross into the file. The answer carries a picture at a
 * large size and at 24 and 16 px, because whether the drawing looks like the thing is a
 * judgement the engine cannot make and the caller can.
 */
import { Buffer } from 'node:buffer';
import { ICON_DRAW_SCHEMA, colourwayIconThemes, drawIcon, iconDrawingSvg, type IconDrawing, type IconFault } from '@lolly/engine';
import type { ToolCallResult } from './protocol.ts';
import { STR, errorOut, obj } from './structured.ts';

const FAULTS: Record<IconFault, string> = {
  unreadable: 'No readable shapes. Send shapes as the schema describes, with every point on the 24 grid.',
  'one-part': 'Everything is in one part. Put the object in base and the detail that carries the meaning in accent.',
  faint: 'Too little is drawn to see at 16 px. Use longer strokes that fill the grid.',
  crowded: 'The strokes close up at 16 px. Use fewer shapes with at least 2 units between them.',
};
const CODES = ['icon.unreadable', 'icon.one-part', 'icon.faint', 'icon.crowded'] as const;

export const DRAW_ICON_TOOL_DEF = {
  name: 'lolly_draw_icon',
  title: 'Draw an icon',
  annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  description:
    'Draw a two-tone icon that matches the design system, from a few strokes you place on a 24 by 24 grid. ' +
    'First read lolly://assets: when the design system has the icon, use that one. ' +
    'x goes right and y goes down. Every stroke is 2 wide with round ends; keep points between 2 and 22, 2 to 6 shapes, and 2 units of space between strokes that do not touch. ' +
    'base is the object, accent is the one detail that carries the meaning, and both are needed. A curve is smooth through its points; an arc runs clockwise from "from" to "to" in degrees, 0 to the right and 90 down. ' +
    'An umbrella: {"shapes":[{"shape":"arc","part":"base","centre":[12,12],"radius":9,"from":180,"to":0},{"shape":"line","part":"base","points":[[3,12],[21,12]],"closed":false},{"shape":"line","part":"accent","points":[[12,12],[12,19]],"closed":false},{"shape":"arc","part":"accent","centre":[10,19],"radius":2,"from":0,"to":180}]}. ' +
    'Returns the SVG and a picture of the icon large and at 24 and 16 px. Look at the picture, and draw it again if it does not read as the thing. Tell the person you drew it.',
  inputSchema: {
    type: 'object',
    properties: {
      shapes: ICON_DRAW_SCHEMA.properties.shapes,
      theme: { type: 'string', maxLength: 80, description: 'An icon colour pairing of the design system, by id. Default: its first.' },
    },
    required: ['shapes'],
    additionalProperties: false,
  },
  outputSchema: { type: 'object', oneOf: [obj({ svg: STR, theme: STR, themes: { type: 'array', items: STR } }), errorOut(CODES)] },
};

const NEUTRAL = { id: 'neutral', c1: '#50c369', c2: '#033633' };

/** The design system's icon pairings; the neutral one where it states none. */
async function themes(): Promise<{ id: string; c1: string; c2: string }[]> {
  try {
    const { readProfileTokenDocument } = await import('@lolly-tools/node-shell/design-brief');
    const found = colourwayIconThemes(readProfileTokenDocument()?.doc).map(({ id, c1, c2 }) => ({ id, c1, c2 }));
    if (found.length) return found;
  } catch { /* no readable tokens: neutral */ }
  return [NEUTRAL];
}

/** The icon large, then at 24 and 16 px, on white. */
async function picture(drawing: IconDrawing, colours: { c1: string; c2: string }): Promise<string> {
  const inner = iconDrawingSvg(drawing, colours).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const at = (x: number, y: number, size: number) => `<g transform="translate(${x} ${y}) scale(${size / 24})">${inner}</g>`;
  const { Resvg } = await import('@resvg/resvg-js');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="320" height="240" fill="#fff"/>${at(16, 16, 208)}${at(256, 96, 24)}${at(260, 144, 16)}</svg>`;
  return Buffer.from(new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng()).toString('base64');
}

export async function callDrawIcon(args: Record<string, unknown>): Promise<ToolCallResult> {
  const drawn = drawIcon({ shapes: args.shapes });
  if (!drawn.ok) {
    const error = { code: `icon.${drawn.fault}`, message: FAULTS[drawn.fault] };
    return { content: [{ type: 'text', text: error.message }], structuredContent: { error }, isError: true };
  }
  const all = await themes();
  const theme = all.find((one) => one.id === args.theme) ?? all[0]!;
  const structured = { svg: iconDrawingSvg(drawn.drawing, theme), theme: theme.id, themes: all.map((one) => one.id) };
  return {
    content: [
      { type: 'text', text: `The icon in the ${theme.id} pairing, large and at 24 and 16 px. Check it reads as the thing.` },
      { type: 'text', text: JSON.stringify(structured) },
      { type: 'image', data: await picture(drawn.drawing, theme), mimeType: 'image/png' },
    ],
    structuredContent: structured,
  };
}

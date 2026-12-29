// SPDX-License-Identifier: MPL-2.0
/**
 * The looking tools (plans/289 section 6): lolly_look, lolly_sample_color and
 * lolly_trace_edges. They let an agent see a render in the render's own
 * coordinates instead of guessing from a small picture.
 *
 *   - lolly_look draws the render, or one region of it at full size, with a
 *     labelled grid. The numbers on the grid are document units: the SVG's
 *     viewBox, which for Design is the artboard's pixel space, so they are the
 *     numbers a layer's x, y, w and h use.
 *   - lolly_sample_color reads the colours at points and gives the nearest
 *     colour of the active design system, with its distance.
 *   - lolly_trace_edges returns the picture's edges as polylines in document
 *     units, optionally as ready Design path layers.
 *
 * Each works on a tool render (the same toolId / inputs / layerOperations as
 * lolly_render) or on an image the agent supplies. What it returns is for
 * looking: never an export, never stamped, never linked. The drawing, sampling
 * and tracing live in @lolly-tools/node-shell/look, shared with the CLI's
 * `lolly look`, `lolly sample` and `lolly trace`; this file turns MCP arguments
 * into a source and the results into MCP content.
 *
 * THE RASTERISER READS LOCAL FILES. resvg resolves an `<image href>` that is a
 * file path, and has no switch to stop that, so a supplied SVG could otherwise
 * make the server draw any image on its disk into the answer. Every SVG is
 * therefore cleaned before resvg sees it (`cleanImageRefs`): only `#` fragments
 * and strict-base64 `data:` images survive, a `data:` SVG is cleaned
 * recursively, and a local reference is inlined only when it resolves inside
 * the profile's own content (catalog, tool packs, shared asset roots), which is
 * where a render's catalog pictures come from.
 */

import { renderFeedback } from './notices.ts';
import {
  lookAt, regionText, sampleColors, sampleLine, sourceFromBytes, traceSourceEdges, unitsText,
  type LookContext, type LookSource,
} from '@lolly-tools/node-shell/look';
import type { ColorSwatch, ViewRegion } from '@lolly/engine';
import { LOOK_OUTPUT_SCHEMA, SAMPLE_COLOR_OUTPUT_SCHEMA, TRACE_EDGES_OUTPUT_SCHEMA } from './output-schemas.ts';
import type { ContentBlock, ToolCallResult } from './protocol.ts';
import { contentImageRoots, fontsDir } from './paths.ts';
import { withHost } from './host.ts';
import { MAX_TRANSFORM_INPUT_BYTES, maxRasterPixelsFor } from './render.ts';
import { isHostedServer } from './rebrand.ts';
import { profileDesignSystem, sizesOf } from './check.ts';

export { cleanImageRefs } from '@lolly-tools/node-shell/look';

/** What tools.ts renders for a look: the tool's own SVG when it draws vector,
 *  else its first raster format. */
export type LookRender = (args: Record<string, unknown>) => Promise<
  { bytes: Uint8Array; mime: string; format: string; warnings: string[]; inputNotices?: import('../../../engine/src/inputs.ts').InputNoticeMap } | { error: string }
>;

/** The schema fragments tools.ts shares, so these tools take a source exactly
 *  as lolly_render takes one. */
export interface LookSchemaParts {
  toolId: unknown; inputs: unknown; template: Record<string, unknown>; layerOperations: unknown; layerPatches: unknown; file: unknown;
}

const REGION_ARG = {
  type: 'object',
  description: 'A rectangle in document units (x, y, w, h). Left out for the whole document.',
  properties: {
    x: { type: 'number', description: 'Left coordinate of the region in document units.' },
    y: { type: 'number', description: 'Top coordinate of the region in document units.' },
    w: { type: 'number', description: 'Width of the region in document units.' },
    h: { type: 'number', description: 'Height of the region in document units.' },
  },
  required: ['x', 'y', 'w', 'h'],
  additionalProperties: false,
};

const LOOK_READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

const SOURCE_NOTE = 'Give a toolId with its inputs (as lolly_render takes them) or a file (PNG, JPEG, GIF, WebP or SVG).';

export function lookToolDefs(p: LookSchemaParts) {
  const source = {
    toolId: p.toolId, inputs: p.inputs, ...p.template, layerOperations: p.layerOperations, layerPatches: p.layerPatches, file: p.file,
  };
  return [
    {
      name: 'lolly_look',
      title: 'Look at render with grid',
      annotations: LOOK_READ_ONLY,
      description: 'Render a preview image (or enlarged region) with a labelled coordinate grid in document units for visual inspection. '
        + 'For Design, grid coordinates match artboard layer x/y/w/h units; never stamped or saved as an export. '
        + 'Do not use to export deliverable files (use lolly_render instead), to measure exact colour values (use lolly_sample_color), or to extract edge polylines (use lolly_trace_edges).',
      outputSchema: LOOK_OUTPUT_SCHEMA,
      inputSchema: {
        type: 'object',
        properties: {
          ...source,
          grid: { description: 'Grid spacing in document units; true (the default) picks a round spacing, false or 0 draws none.', oneOf: [{ type: 'number', minimum: 0 }, { type: 'boolean' }] },
          region: REGION_ARG,
          maxSide: { type: 'number', minimum: 128, maximum: 2048, description: 'Longest side of the returned image in pixels (default 1024). A region is enlarged to fill it, up to 8 times.' },
          size: {
            type: 'string',
            pattern: '^\\d+(\\.\\d+)?x\\d+(\\.\\d+)?$',
            description: 'For a responsive Design document ($responsive) given as inputs: stage it at this size in px, as "1080x1350", and look at that.',
          },
          sizes: {
            type: 'string',
            description: "For a responsive Design document given as inputs: the id of a size set this server's design system declares. One look for each size, in the set's order; a size the template refuses gives its refusal instead of a picture.",
          },
        },
        additionalProperties: false,
      },
    },
    {
      name: 'lolly_sample_color',
      title: 'Sample render colours',
      annotations: LOOK_READ_ONLY,
      description: 'Sample averaged colours at specific document coordinates and match each to the nearest active design-system swatch with OKLab delta-E (~0.02 is just noticeable). '
        + 'Runs locally on a tool render or supplied image without creating an export. '
        + 'Do not use to inspect a rendered grid preview (use lolly_look instead) or to inspect design token definitions and alias chains (use lolly_inspect_tokens).',
      outputSchema: SAMPLE_COLOR_OUTPUT_SCHEMA,
      inputSchema: {
        type: 'object',
        properties: {
          ...source,
          points: { type: 'array', minItems: 1, maxItems: 500, items: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2 }, description: 'Points as [[x, y], ...] in document units.' },
          radius: { type: 'number', minimum: 0, maximum: 50, description: 'Radius of the averaged disc in document units (default 2; 0 reads one pixel).' },
        },
        required: ['points'],
        additionalProperties: false,
      },
    },
    {
      name: 'lolly_trace_edges',
      title: 'Trace render edges',
      annotations: LOOK_READ_ONLY,
      description: 'Trace visual edges in a render or image into ordered polylines (longest first) in document units, optionally formatted as Design path layers. '
        + 'Runs locally without modifying or exporting the source. '
        + 'Do not use to extract native vector marks from PDF/.ai/SVG files (use lolly_unpack instead) or to inspect a layout grid (use lolly_look).',
      outputSchema: TRACE_EDGES_OUTPUT_SCHEMA,
      inputSchema: {
        type: 'object',
        properties: {
          ...source,
          region: REGION_ARG,
          detail: { type: 'number', minimum: 0, maximum: 100, description: 'How faint an edge may be, 0 to 100 (default 50).' },
          minLength: { type: 'number', minimum: 0, description: 'Shortest line kept, in document units (default 20).' },
          simplify: { type: 'number', minimum: 0, description: 'How far a line may stray from the edge, in document units (default 2). Higher means fewer points.' },
          maxLines: { type: 'number', minimum: 1, maximum: 500, description: 'At most this many lines (default 50).' },
          maxSide: { type: 'number', minimum: 128, maximum: 2048, description: 'Resolution the edges are found at: longest side in pixels (default 1024).' },
          asDesignLayers: { type: 'boolean', description: 'Also return each line as a Design path layer.' },
        },
        additionalProperties: false,
      },
    },
  ];
}

// ── sources ──────────────────────────────────────────────────────────────────

async function lookSource(args: Record<string, unknown>, renderFn: LookRender): Promise<LookSource | { error: string }> {
  const file = args.file as { base64?: unknown; name?: unknown; mime?: unknown } | undefined;
  if (file && args.toolId) return { error: 'Give a toolId or a file, not both.' };
  if (file) {
    if (typeof file.base64 !== 'string') return { error: 'file.base64 is required.' };
    const bytes = Uint8Array.from(Buffer.from(file.base64, 'base64'));
    if (!bytes.length) return { error: 'The file is empty.' };
    if (bytes.length > MAX_TRANSFORM_INPUT_BYTES) return { error: `The file is larger than ${MAX_TRANSFORM_INPUT_BYTES / 1024 / 1024} MB.` };
    return sourceFromBytes(bytes, typeof file.mime === 'string' ? file.mime : undefined, [], typeof file.name === 'string' ? file.name : 'the file', []);
  }
  if (!args.toolId) return { error: SOURCE_NOTE };
  const rendered = await renderFn(args);
  if ('error' in rendered) return rendered;
  return sourceFromBytes(rendered.bytes, rendered.mime, contentImageRoots(), `${String(args.toolId)} (${rendered.format})`, renderFeedback(rendered.inputNotices, rendered.warnings).metadata.warnings);
}

/** The pixel area one look may draw: the hosted raster cap when there is one. */
function lookContext(): LookContext {
  return { fontDirs: [fontsDir()], areaCap: maxRasterPixelsFor(process.env, isHostedServer()) ?? 16_000_000 };
}

function errorResult(message: string): ToolCallResult {
  return { content: [{ type: 'text', text: message }], isError: true };
}

// ── the tools ────────────────────────────────────────────────────────────────

/** One look at a source: the words that place it, the picture, and structured metadata. */
async function lookContent(source: LookSource, args: Record<string, unknown>, ctx: LookContext, lead = '', sizeId?: string): Promise<{ blocks: ContentBlock[]; meta: Record<string, unknown> }> {
  const warnings = source.warnings.length ? `\nWarnings: ${source.warnings.join('; ')}` : '';
  const look = await lookAt(source, { region: args.region as Partial<ViewRegion> | undefined, grid: args.grid as number | boolean | undefined, maxSide: args.maxSide as number | undefined }, ctx);
  const text = [
    `${lead}Looking at ${source.label}: document ${regionText(source.frame)}.`,
    `Showing ${look.whole ? 'the whole document' : `region ${regionText(look.region)}`} at ${look.width} x ${look.height} px (${Math.round(look.pxPerUnit * 100) / 100} px per unit).`,
    look.spacing ? `Grid every ${Math.round(look.spacing * 10) / 10} units, numbered on the top and left edges.` : 'No grid.',
    unitsText(source.units),
  ].join('\n') + warnings;
  const meta: Record<string, unknown> = {
    ...(sizeId ? { sizeId } : {}),
    label: source.label,
    frame: source.frame,
    region: look.region,
    whole: look.whole,
    width: look.width,
    height: look.height,
    pxPerUnit: Math.round(look.pxPerUnit * 100) / 100,
    spacing: look.spacing ? Math.round(look.spacing * 10) / 10 : 0,
    units: unitsText(source.units),
    warnings: source.warnings,
  };
  return { blocks: [{ type: 'text', text }, { type: 'image', data: Buffer.from(look.png).toString('base64'), mimeType: 'image/png' }], meta };
}

/**
 * Plan 377: a responsive Design document staged at each size asked, as lolly_check
 * stages one, and looked at once a size. A size the template refuses gives its
 * refusal, with the layer and the rule, in place of a picture.
 */
async function stagedLooks(args: Record<string, unknown>, renderFn: LookRender): Promise<ToolCallResult> {
  const inputs = args.inputs;
  if (args.toolId !== 'design' || !inputs || typeof inputs !== 'object' || Array.isArray(inputs))
    return errorResult('lolly_look: size and sizes stage a Design document; give toolId "design" and the document as inputs.');
  const { hasDesignResponsive } = await import('@lolly/engine');
  if (!hasDesignResponsive(inputs)) return errorResult('lolly_look: size and sizes apply to a responsive Design document (one with $responsive).');
  let sizes: NonNullable<ReturnType<typeof sizesOf>>;
  try { sizes = sizesOf(args)!; } catch (error) { return errorResult(`lolly_look: ${(error as Error).message}`); }
  const { designStager } = await import('@lolly-tools/node-shell/check');
  const stage = await designStager(inputs as Record<string, unknown>, profileDesignSystem());
  const fields = args.fields && typeof args.fields === 'object' && !Array.isArray(args.fields) ? args.fields as Record<string, unknown> : undefined;
  const { size: _size, sizes: _sizes, fields: _fields, ...rest } = args;
  const ctx = lookContext();
  const content: ContentBlock[] = [];
  const looks: Record<string, unknown>[] = [];
  for (const size of sizes) {
    let staged: Awaited<ReturnType<typeof stage>>;
    try { staged = await stage(size, fields); } catch (error) { return errorResult(`lolly_look: ${(error as Error).message}`); }
    if (staged.findings.length) {
      const message = `At ${size.id}: the template refuses this size. ${staged.findings.map(finding => `${finding.id ? `Layer ${finding.id}, ` : ''}${finding.code}: ${finding.message}`).join(' ')}`;
      content.push({ type: 'text', text: message });
      looks.push({ sizeId: size.id, refused: true, message });
      continue;
    }
    const source = await lookSource({ ...rest, inputs: staged.values }, renderFn);
    if ('error' in source) return errorResult(`lolly_look: at ${size.id}: ${source.error}`);
    const one = await lookContent(source, rest, ctx, `At ${size.id}: `, size.id);
    content.push(...one.blocks);
    looks.push(one.meta);
  }
  return { content, structuredContent: { looks } };
}

export async function callLookTool(name: string, args: Record<string, unknown>, renderFn: LookRender): Promise<ToolCallResult> {
  if (name === 'lolly_look' && (args.size !== undefined || args.sizes !== undefined)) return stagedLooks(args, renderFn);
  const source = await lookSource(args, renderFn);
  if ('error' in source) return errorResult(`${name}: ${source.error}`);
  const ctx = lookContext();
  const warnings = source.warnings.length ? `\nWarnings: ${source.warnings.join('; ')}` : '';

  if (name === 'lolly_look') {
    const one = await lookContent(source, args, ctx);
    return { content: one.blocks, structuredContent: { looks: [one.meta] } };
  }

  if (name === 'lolly_sample_color') {
    const raw = Array.isArray(args.points) ? args.points : [];
    const points = raw.slice(0, 500).filter((p): p is [number, number] =>
      Array.isArray(p) && p.length === 2 && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1]))).map(p => [Number(p[0]), Number(p[1])] as [number, number]);
    if (!points.length) return errorResult('lolly_sample_color: points must be [[x, y], ...] with at least one point.');
    const swatches = await withHost({}, async (_dom, host) => {
      try { return (await host.tokens?.colors?.()) as ColorSwatch[] ?? []; } catch { return []; }
    });
    const { radius, samples } = await sampleColors(source, { points, radius: args.radius as number | undefined, swatches }, ctx);
    const header = `Sampled ${samples.length} point${samples.length === 1 ? '' : 's'} of ${source.label}, radius ${radius} units. ${unitsText(source.units)}`
      + (swatches.length ? ` Compared with ${swatches.length} design-system colour${swatches.length === 1 ? '' : 's'}.` : ' No design-system colours to compare with.');
    const structured = { ...(source.warnings.length ? { warnings: source.warnings } : {}), frame: source.frame, units: source.units, radius, samples };
    return {
      content: [
        { type: 'text', text: [header, ...samples.slice(0, 20).map(sampleLine), samples.length > 20 ? `... and ${samples.length - 20} more in the JSON below.` : ''].filter(Boolean).join('\n') + warnings },
        { type: 'text', text: JSON.stringify(structured, null, 2) },
      ],
      structuredContent: structured,
    };
  }

  if (name === 'lolly_trace_edges') {
    const asLayers = args.asDesignLayers === true;
    const traced = await traceSourceEdges(source, {
      region: args.region as Partial<ViewRegion> | undefined, detail: args.detail as number | undefined, minLength: args.minLength as number | undefined,
      simplify: args.simplify as number | undefined, maxLines: args.maxLines as number | undefined, maxSide: args.maxSide as number | undefined, asDesignLayers: asLayers,
    }, ctx);
    const { lines, region } = traced;
    const text = `Traced ${lines.length} edge line${lines.length === 1 ? '' : 's'} in ${source.label}, ${traced.whole ? 'whole document' : `region ${regionText(region)}`}, `
      + `found at ${traced.width} x ${traced.height} px. ${lines.filter(l => l.closed).length} closed. ${unitsText(source.units)}`
      + (asLayers ? ' Each line carries a Design path layer: add an id and pass it to layerOperations as { op: "add", layer }.' : '')
      + warnings;
    const structured = { ...(source.warnings.length ? { warnings: source.warnings } : {}), frame: source.frame, region, units: source.units, lines };
    return {
      content: [{ type: 'text', text }, { type: 'text', text: JSON.stringify(structured, null, 2) }],
      structuredContent: structured,
    };
  }

  return errorResult(`Unknown tool: ${name}`);
}

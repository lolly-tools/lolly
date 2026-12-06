// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly_bom` (plan 396): expand, calendar-export, or execute a multi-step Campaign Bill of
 * Materials (`lolly/campaign-bom-v1`) over optional row data, returning deduplicated upstream
 * ingredients, schedule/rights findings, RFC-5545 `.ics` feeds, and `ReleasePacketV1` sidecars.
 */

import { createHash } from 'node:crypto';
import {
  applyBomFallbacks,
  deriveReleasePacket,
  expandCampaignBom,
  extractC2paStore,
  formatCampaignIcs,
  synthesizeAltText,
  type BomCheckFinding,
  type BomStepInputLink,
  type CampaignIcsEntry,
  type ExpandedCampaignBomPlan,
  type PlannedBomCell,
} from '@lolly/engine';
import {
  parseCampaignBomV1,
  type BomFormatV1,
  type CampaignBomV1,
  type ReleasePacketV1,
} from '@lolly-tools/core/campaign-bom-v1';
import bomSchema from '../../../packages/core/schema/campaign-bom-v1.schema.json' with { type: 'json' };
import type { ContentBlock } from './protocol.ts';
import { isHostedServer } from './rebrand.ts';
import { RESULT_LINK_THRESHOLD, type HoldResult } from './result-files.ts';
import {
  ToolCodeError,
  contractPart,
  errorOut,
  failure,
  structuredLimitsFor,
  success,
  type Env,
  type Schema,
  type StructuredCtx,
  type StructuredLimitsV1,
  type StructuredResult,
} from './structured.ts';

export type BomToolCodeV1 =
  | 'request.invalid'
  | 'bom.invalid'
  | 'bom.too-many-cells'
  | 'render.failed'
  | 'output.too-large'
  | 'internal';

export const BOM_TOOL_CODES: BomToolCodeV1[] = [
  'request.invalid',
  'bom.invalid',
  'bom.too-many-cells',
  'render.failed',
  'output.too-large',
  'internal',
];

export const BOM_MODES = ['preview', 'ics', 'run'] as const;
export type BomModeV1 = (typeof BOM_MODES)[number];

/** Maximum deliverable cells rendered synchronously in one hosted MCP `run` call. */
export const BOM_HOSTED_RUN_CELL_CAP = 24;
export const BOM_LOCAL_RUN_CELL_CAP = 120;

export interface BomRenderStepInput {
  toolId: string;
  format: BomFormatV1;
  values: Record<string, unknown>;
  width?: number;
  height?: number;
  unit?: 'px' | 'mm' | 'cm' | 'in' | 'pt';
  dpi?: number;
  communication?: string;
}

export interface BomRenderStepOutput {
  bytes: Uint8Array;
  mime: string;
  format: string;
}

export type BomStepRenderer = (step: BomRenderStepInput) => Promise<BomRenderStepOutput>;

const contract = contractPart(bomSchema as unknown as Schema);

export const BOM_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  $defs: {
    bomSuccess: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: [...BOM_MODES] },
        bomId: { type: 'string' },
        bomVersion: { type: 'integer' },
        editionDigest: { type: 'string' },
        summary: { type: 'object', additionalProperties: true },
        plan: { type: 'object', additionalProperties: true },
        ics: { type: 'string' },
        events: { type: 'integer' },
        ingredientsRendered: { type: 'integer' },
        deliverables: { type: 'array', items: { type: 'object', additionalProperties: true } },
      },
      required: ['mode', 'bomId', 'bomVersion', 'editionDigest'],
      additionalProperties: true,
    },
  },
  oneOf: [{ $ref: '#/$defs/bomSuccess' }, errorOut(BOM_TOOL_CODES)],
};

export const BOM_TOOL_DEF = {
  name: 'lolly_bom',
  description:
    'Plan, export a schedule calendar for, or execute a multi-step Campaign Bill of Materials (`lolly/campaign-bom-v1`). ' +
    'Mode `preview` (default) expands the variant matrix across optional `rows`, deduplicates upstream ingredient steps (such as tracked QR codes or charts), and checks schedule/rights windows without rendering. ' +
    'Mode `ics` emits an RFC-5545 calendar feed for scheduled deliverables. ' +
    'Mode `run` renders upstream ingredients in topological order, wires them into downstream deliverables, and returns each deliverable alongside its validated `ReleasePacketV1` sidecar.',
  inputSchema: {
    type: 'object',
    properties: {
      mode: {
        type: 'string',
        enum: [...BOM_MODES],
        description: 'Operation mode: `preview` (default, dry-run plan and preflight), `ics` (RFC-5545 schedule feed), or `run` (bounded multi-step render + release packets).',
      },
      bom: {
        ...contract.root,
        description: 'Campaign Bill of Materials (`lolly/campaign-bom-v1`): fields, upstream ingredient steps, deliverable steps, variant matrix, and schedule.',
      },
      rows: {
        type: 'array',
        maxItems: 500,
        description: 'Optional row objects (announcements, sessions, SKUs, or regional rows) expanded against the BOM fields and matrix.',
        items: { type: 'object', additionalProperties: true },
      },
    },
    required: ['bom'],
    additionalProperties: false,
    $defs: contract.defs,
  },
  outputSchema: BOM_OUTPUT_SCHEMA,
};

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function extensionForFormat(format: string): string {
  if (format === 'pdf-cmyk') return 'pdf';
  if (format.startsWith('cmyk-')) return format.slice('cmyk-'.length);
  const dash = format.indexOf('-');
  return dash > 0 ? format.slice(0, dash) : format;
}

function applyStepLinks(
  baseValues: Record<string, unknown>,
  links: readonly BomStepInputLink[],
  dataUrls: ReadonlyMap<string, string>,
): Record<string, unknown> {
  if (!links.length) return structuredClone(baseValues);
  const next = structuredClone(baseValues);
  for (const link of links) {
    const url = dataUrls.get(link.ingredientKey);
    if (!url) throw new Error(`Missing rendered ingredient "${link.ingredientKey}" for "${link.stepId}".`);
    if (link.box && link.property) {
      const arr = Array.isArray(next[link.input]) ? (next[link.input] as Array<Record<string, unknown>>) : [];
      const found = arr.find((b) => b && typeof b === 'object' && b.id === link.box);
      if (found) found[link.property] = url;
      else {
        arr.push({ id: link.box, [link.property]: url });
        next[link.input] = arr;
      }
    } else {
      next[link.input] = url;
    }
  }
  return next;
}

function buildIcsEntries(plan: ExpandedCampaignBomPlan): CampaignIcsEntry[] {
  const entries: CampaignIcsEntry[] = [];
  for (const cell of plan.cells) {
    const publishAt = cell.schedule?.publishAt;
    if (!publishAt) continue;
    const rawTitle = cell.values.title ?? cell.values.headline ?? cell.fieldContext.title ?? cell.fieldContext.headline;
    const title = typeof rawTitle === 'string' && rawTitle.trim()
      ? `${rawTitle.trim()} (${cell.stepName})`
      : `${cell.stepName} [${cell.cellCoordinate}]`;
    const alt = synthesizeAltText(cell.values, cell.fieldContext, cell.stepName);
    entries.push({
      uid: `${plan.bomId}-${cell.cellCoordinate}`,
      title,
      publishAt,
      ...(cell.channel ? { channel: cell.channel } : {}),
      ...(cell.locale ? { locale: cell.locale } : {}),
      ...(cell.schedule?.status ? { status: cell.schedule.status } : {}),
      ...(alt ? { description: alt } : {}),
      ...(cell.utmUrl ? { url: cell.utmUrl } : {}),
    });
  }
  return entries;
}

export async function callBom(
  args: Record<string, unknown>,
  renderer: BomStepRenderer,
  opts: {
    holdResult?: HoldResult;
    env?: Env;
    limits?: Readonly<StructuredLimitsV1>;
  } = {},
): Promise<StructuredResult> {
  const env = opts.env ?? process.env;
  const limits = opts.limits ?? structuredLimitsFor(env);
  const ctx: StructuredCtx = { env, limits };

  try {
    const allowedKeys = new Set(['mode', 'bom', 'rows']);
    const unknownKey = Object.keys(args).find((k) => !allowedKeys.has(k));
    if (unknownKey) {
      throw new ToolCodeError<BomToolCodeV1>('request.invalid', `lolly_bom does not accept argument "${unknownKey}".`);
    }
    const mode = (args.mode === undefined ? 'preview' : args.mode) as BomModeV1;
    if (!(BOM_MODES as readonly string[]).includes(mode)) {
      throw new ToolCodeError<BomToolCodeV1>('request.invalid', `mode must be one of: ${BOM_MODES.join(', ')}.`);
    }
    if (args.bom === undefined) {
      throw new ToolCodeError<BomToolCodeV1>('request.invalid', 'bom is required.');
    }
    let rows: Array<Record<string, unknown>> | undefined;
    if (args.rows !== undefined) {
      if (!Array.isArray(args.rows) || args.rows.length > 500 || args.rows.some((r) => !r || typeof r !== 'object' || Array.isArray(r))) {
        throw new ToolCodeError<BomToolCodeV1>('request.invalid', 'rows must be an array of up to 500 row objects.');
      }
      rows = args.rows as Array<Record<string, unknown>>;
    }

    let bom: CampaignBomV1;
    try {
      bom = parseCampaignBomV1(args.bom);
    } catch (err) {
      throw new ToolCodeError<BomToolCodeV1>('bom.invalid', (err as Error).message);
    }

    let plan: ExpandedCampaignBomPlan;
    try {
      plan = await expandCampaignBom(bom, { ...(rows ? { rows } : {}) });
    } catch (err) {
      throw new ToolCodeError<BomToolCodeV1>('bom.invalid', (err as Error).message);
    }

    if (mode === 'preview') {
      const summary = {
        name: bom.name,
        ingredientCount: plan.ingredients.length,
        deliverableCount: plan.cells.length,
        scheduledCount: plan.cells.filter((c) => Boolean(c.schedule?.publishAt)).length,
        findingCount: plan.scheduleFindings.length,
      };
      const sentence = `BOM "${bom.name}" (${plan.bomId}): ${plan.ingredients.length} deduplicated ingredient job(s), ${plan.cells.length} deliverable cell(s), ${plan.scheduleFindings.length} schedule/rights finding(s).`;
      return success<BomToolCodeV1>(
        sentence,
        {
          mode: 'preview',
          bomId: plan.bomId,
          bomVersion: plan.bomVersion,
          editionDigest: plan.editionDigest,
          summary,
          plan,
        },
        [],
        ctx,
        'output.too-large',
        'Reduce matrix axes or row count in preview.',
      );
    }

    if (mode === 'ics') {
      const entries = buildIcsEntries(plan);
      const ics = formatCampaignIcs(entries, { calendarName: bom.name });
      return success<BomToolCodeV1>(
        `Generated RFC-5545 calendar feed for "${bom.name}" with ${entries.length} scheduled event(s).`,
        {
          mode: 'ics',
          bomId: plan.bomId,
          bomVersion: plan.bomVersion,
          editionDigest: plan.editionDigest,
          events: entries.length,
          ics,
        },
        [],
        ctx,
        'output.too-large',
        'Scope rows to fewer scheduled events.',
      );
    }

    // mode === 'run'
    const cap = isHostedServer(env) ? BOM_HOSTED_RUN_CELL_CAP : BOM_LOCAL_RUN_CELL_CAP;
    if (plan.cells.length > cap) {
      throw new ToolCodeError<BomToolCodeV1>(
        'bom.too-many-cells',
        `Expanded BOM has ${plan.cells.length} deliverables, above synchronous MCP run limit (${cap}). Filter matrix axes/rows or run via CLI \`lolly bom run\`.`,
      );
    }

    const dataUrls = new Map<string, string>();
    const ingDigests = new Map<string, string>();
    const sortedIngs = [...plan.ingredients].sort((a, b) => a.depth - b.depth);

    for (const ing of sortedIngs) {
      const linkedValues = applyStepLinks(ing.values, ing.stepLinks, dataUrls);
      let rendered: BomRenderStepOutput;
      try {
        rendered = await renderer({
          toolId: ing.toolId,
          format: ing.format,
          values: linkedValues,
          ...(ing.width !== undefined ? { width: ing.width } : {}),
          ...(ing.height !== undefined ? { height: ing.height } : {}),
          ...(ing.unit ? { unit: ing.unit } : {}),
          ...(ing.dpi !== undefined ? { dpi: ing.dpi } : {}),
        });
      } catch (err) {
        throw new ToolCodeError<BomToolCodeV1>(
          'render.failed',
          `Ingredient "${ing.ingredientKey}" (${ing.toolId}) failed: ${(err as Error).message}`,
        );
      }
      ingDigests.set(ing.ingredientKey, sha256Hex(rendered.bytes));
      dataUrls.set(ing.ingredientKey, `data:${rendered.mime};base64,${Buffer.from(rendered.bytes).toString('base64')}`);
    }

    const deliverables: Array<{
      cellCoordinate: string;
      filename: string;
      packet: ReleasePacketV1;
    }> = [];
    const extraBlocks: ContentBlock[] = [];

    for (const cell of plan.cells) {
      const linkedValues = applyStepLinks(cell.values, cell.stepLinks, dataUrls);
      const cellWithLinks: PlannedBomCell = { ...cell, values: linkedValues };
      const cellFindings: BomCheckFinding[] = plan.scheduleFindings
        .filter((f) => f.cellCoordinate === cell.cellCoordinate)
        .map((f) => ({ code: f.code, tone: f.tone, message: f.message }));

      const repaired = cellWithLinks.fallbacks.length > 0 && cellFindings.length > 0
        ? await applyBomFallbacks(cellWithLinks, cellFindings, () => cellFindings)
        : { values: linkedValues, findings: cellFindings, autoRepairs: [] };

      let rendered: BomRenderStepOutput;
      try {
        rendered = await renderer({
          toolId: cell.toolId,
          format: cell.format,
          values: repaired.values,
          ...(cell.width !== undefined ? { width: cell.width } : {}),
          ...(cell.height !== undefined ? { height: cell.height } : {}),
          ...(cell.unit ? { unit: cell.unit } : {}),
          ...(cell.dpi !== undefined ? { dpi: cell.dpi } : {}),
          ...(cell.communication ? { communication: cell.communication } : {}),
        });
      } catch (err) {
        throw new ToolCodeError<BomToolCodeV1>(
          'render.failed',
          `Deliverable "${cell.cellCoordinate}" (${cell.toolId}) failed: ${(err as Error).message}`,
        );
      }

      const ext = extensionForFormat(cell.format);
      const filename = `${cell.filenameStem}.${ext}`;
      const sha256 = sha256Hex(rendered.bytes);
      let c2paSigned = false;
      try {
        c2paSigned = extractC2paStore(rendered.bytes) !== null;
      } catch {
        c2paSigned = false;
      }

      const stepDigests: Record<string, string> = {};
      for (const link of cell.stepLinks) {
        const d = ingDigests.get(link.ingredientKey);
        if (d) stepDigests[link.stepId] = d;
      }

      const preflightStatus = repaired.findings.some((f) => f.tone === 'error')
        ? 'error'
        : repaired.findings.some((f) => f.tone === 'warn')
          ? 'warn'
          : 'clean';

      const packet = deriveReleasePacket(
        plan,
        { ...cellWithLinks, values: repaired.values },
        {
          filename,
          format: cell.format,
          mime: rendered.mime,
          sha256,
          sizeBytes: rendered.bytes.byteLength,
          c2paSigned,
          ...(cell.width !== undefined ? { width: cell.width } : {}),
          ...(cell.height !== undefined ? { height: cell.height } : {}),
          ...(cell.unit ? { unit: cell.unit } : {}),
        },
        {
          ...(bom.designSystem?.revision ? { designSystemRevision: bom.designSystem.revision } : {}),
          ...(Object.keys(stepDigests).length ? { ingredientStepDigests: stepDigests } : {}),
          ...(repaired.autoRepairs.length ? { autoRepairs: repaired.autoRepairs } : {}),
          preflightStatus,
        },
      );

      deliverables.push({ cellCoordinate: cell.cellCoordinate, filename, packet });
      if (opts.holdResult && rendered.bytes.byteLength > RESULT_LINK_THRESHOLD) {
        extraBlocks.push(await opts.holdResult(rendered.bytes, rendered.mime, filename));
      } else {
        extraBlocks.push({
          type: 'resource',
          resource: {
            uri: `lolly://bom/${plan.bomId}/${filename}`,
            mimeType: rendered.mime,
            blob: Buffer.from(rendered.bytes).toString('base64'),
          },
        });
      }
    }

    const icsEntries = buildIcsEntries(plan);
    const ics = icsEntries.length > 0 ? formatCampaignIcs(icsEntries, { calendarName: bom.name }) : undefined;

    return success<BomToolCodeV1>(
      `Rendered ${deliverables.length} deliverable(s) (${sortedIngs.length} shared ingredient(s)) for BOM "${bom.name}".`,
      {
        mode: 'run',
        bomId: plan.bomId,
        bomVersion: plan.bomVersion,
        editionDigest: plan.editionDigest,
        ingredientsRendered: sortedIngs.length,
        deliverables,
        ...(ics ? { ics, events: icsEntries.length } : {}),
      },
      extraBlocks,
      ctx,
      'output.too-large',
      'Scope rows or matrix axes to fewer deliverables per call.',
    );
  } catch (err) {
    if (err instanceof ToolCodeError) return failure(err);
    return failure(new ToolCodeError<BomToolCodeV1>('internal', err instanceof Error ? err.message : String(err)));
  }
}

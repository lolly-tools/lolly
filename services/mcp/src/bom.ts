// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly_bom` (plan 396): expand, calendar-export, or execute a multi-step Campaign Bill of
 * Materials (`lolly/campaign-bom-v1`) over optional inline `rows` or remote `dataSource`
 * connectors (`google-sheets` | `airtable`), returning deduplicated upstream ingredients,
 * snapshot diffs, schedule/rights findings, RFC-5545 `.ics` feeds, and `ReleasePacketV1` sidecars.
 */

import type { Notice } from './notices.ts';
import { createHash } from 'node:crypto';
import {
  TABULAR_SNAPSHOT_FORMAT,
  applyBomFallbacks,
  applyColumnMappingToRows,
  deriveReleasePacket,
  diffTabularSnapshots,
  expandCampaignBom,
  extractC2paStore,
  formatCampaignIcs,
  synthesizeAltText,
  type BomCheckFinding,
  type BomStepInputLink,
  type CampaignIcsEntry,
  type ExpandedCampaignBomPlan,
  type PlannedBomCell,
  type TabularSnapshotDiffV1,
  type TabularSnapshotV1,
  type TabularWritebackUpdate,
} from '@lolly/engine';
import {
  parseCampaignBomV1,
  parseDataSourceDescriptorV1,
  type BomFormatV1,
  type CampaignBomV1,
  type DataSourceDescriptorV1,
  type ReleasePacketV1,
} from '@lolly-tools/core/campaign-bom-v1';
import {
  fetchTabularSnapshotNode,
  writebackTabularStatusNode,
  type TabularConnectorCredentials,
  type TabularHttpTransport,
  type TabularWritebackResult,
} from '@lolly-tools/node-shell/tabular-connector';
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
  | 'source.failed'
  | 'render.failed'
  | 'output.too-large'
  | 'internal';

export const BOM_TOOL_CODES: BomToolCodeV1[] = [
  'request.invalid',
  'bom.invalid',
  'bom.too-many-cells',
  'source.failed',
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
  notices?: Notice[];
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
        sourceSnapshot: { type: 'object', additionalProperties: true },
        snapshotDiff: { type: 'object', additionalProperties: true },
        writeback: { type: 'object', additionalProperties: true },
        ics: { type: 'string' },
        events: { type: 'integer' },
        warnings: { type: 'array', items: { type: 'string' } },
        ingredientsRendered: { type: 'integer' },
        deliverables: { type: 'array', items: { type: 'object', additionalProperties: true } },
      },
      required: ['mode', 'bomId', 'bomVersion', 'editionDigest'],
      additionalProperties: true,
    },
  },
  oneOf: [{ $ref: '#/$defs/bomSuccess' }, errorOut(BOM_TOOL_CODES)],
};

function describeBomRoot(root: Schema): Schema {
  const rawProps = root.properties;
  if (!rawProps || typeof rawProps !== 'object' || Array.isArray(rawProps)) return root;
  const top: Record<string, string> = {
    schema: 'Schema identifier, always "lolly/campaign-bom-v1".',
    version: 'Campaign BOM document revision integer (1 or greater).',
    id: 'Stable slug or identifier for this campaign BOM.',
    name: 'Human-readable campaign title used in reports and calendar feeds.',
    description: 'Optional summary of the campaign purpose and deliverables.',
    communication: 'Optional design-system communication kind applied to deliverables.',
    designSystem: 'Optional design-system identifier and revision pin recorded in release packets.',
    dataSource: 'Optional remote tabular data source descriptor embedded in the BOM.',
    fields: 'Campaign input field declarations expanded across rows and matrix variants.',
    steps: 'Ordered ingredient and deliverable tool steps in the campaign.',
    matrix: 'Optional variant axes (such as channels, sizes or locales) crossed with rows.',
    schedule: 'Optional publication dates and rights windows for deliverables.',
    patches: 'Optional per-cell overrides keyed by cell coordinate.',
  };
  const dsSub: Record<string, string> = {
    id: 'Expected design-system identifier.',
    revision: 'Expected design-system revision string.',
  };
  const props: Record<string, Schema> = {};
  for (const [key, value] of Object.entries(rawProps)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    const entry = value as Schema;
    if (key === 'designSystem' && entry.properties && typeof entry.properties === 'object' && !Array.isArray(entry.properties)) {
      const subProps: Record<string, Schema> = {};
      for (const [sk, sv] of Object.entries(entry.properties)) {
        if (sv && typeof sv === 'object' && !Array.isArray(sv)) {
          subProps[sk] = { ...(sv as Schema), ...(dsSub[sk] ? { description: dsSub[sk] } : {}) };
        }
      }
      props[key] = { ...entry, description: top[key], properties: subProps };
    } else {
      props[key] = { ...entry, ...(top[key] ? { description: top[key] } : {}) };
    }
  }
  return { ...root, properties: props };
}

export const BOM_TOOL_DEF = {
  name: 'lolly_bom',
  title: 'Run campaign bill of materials',
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  description:
    'Execute, dry-run preview, or export an RFC-5545 schedule for a multi-step Campaign Bill of Materials (lolly/campaign-bom-v1). ' +
    'Preview expands the variant matrix, checks schedule/rights windows and computes snapshot diffs; run renders upstream ingredients into downstream deliverables with ReleasePacketV1 sidecars and optional remote sheet/Airtable read or writeback. ' +
    'Do not use to render a single standalone asset (use lolly_render instead) or to package one Design document as .lolly (use lolly_package).',
  inputSchema: {
    type: 'object',
    properties: {
      mode: {
        type: 'string',
        enum: [...BOM_MODES],
        description: 'Operation mode: `preview` (default, dry-run plan and preflight), `ics` (RFC-5545 schedule feed), or `run` (bounded multi-step render + release packets).',
      },
      bom: {
        ...describeBomRoot(contract.root),
        description: 'Campaign Bill of Materials (`lolly/campaign-bom-v1`): fields, upstream ingredient steps, deliverable steps, variant matrix, and schedule.',
      },
      rows: {
        type: 'array',
        maxItems: 500,
        description: 'Optional row objects (announcements, sessions, SKUs, or regional rows) expanded against the BOM fields and matrix.',
        items: { type: 'object', additionalProperties: true },
      },
      dataSource: {
        type: 'object',
        description: 'Optional remote tabular data source (`google-sheets` or `airtable` only; local filesystem `path` values are refused on MCP).',
        additionalProperties: true,
      },
      previousSnapshot: {
        type: 'object',
        description: 'Optional prior `lolly/tabular-snapshot-v1` object used in `preview` mode to compute row-level `snapshotDiff` and `staleCellCoordinates`.',
        additionalProperties: true,
      },
      credentials: {
        type: 'object',
        description: 'Ephemeral remote connector credentials for this call only (never stored or echoed in output).',
        properties: {
          googleApiKey: { type: 'string', description: 'Google Sheets API key for reading public sheets.' },
          googleAccessToken: { type: 'string', description: 'OAuth bearer token for private Google Sheets read or writeback.' },
          airtableToken: { type: 'string', description: 'Airtable personal access token for base read or writeback.' },
        },
        additionalProperties: false,
      },
      writeback: {
        type: 'boolean',
        description: 'When true in `run` mode, write deliverable status and URL back to the configured `google-sheets` or `airtable` columns.',
      },
    },
    required: ['bom'],
    additionalProperties: false,
    $defs: contract.defs,
  },
  outputSchema: BOM_OUTPUT_SCHEMA,
};

function isPlainRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === 'object' && !Array.isArray(v));
}

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function extensionForFormat(format: string): string {
  if (format === 'pdf-cmyk') return 'pdf';
  if (format.startsWith('cmyk-')) return format.slice('cmyk-'.length);
  const dash = format.indexOf('-');
  return dash > 0 ? format.slice(0, dash) : format;
}

function parseMcpCredentials(raw: unknown): TabularConnectorCredentials {
  if (raw === undefined) return {};
  if (!isPlainRecord(raw)) {
    throw new ToolCodeError<BomToolCodeV1>('request.invalid', 'credentials must be an object.');
  }
  const allowed = new Set(['googleApiKey', 'googleAccessToken', 'airtableToken']);
  for (const k of Object.keys(raw)) {
    if (!allowed.has(k)) {
      throw new ToolCodeError<BomToolCodeV1>('request.invalid', `Unknown credential field "${k}".`);
    }
    if (raw[k] !== undefined && (typeof raw[k] !== 'string' || raw[k].length > 4096)) {
      throw new ToolCodeError<BomToolCodeV1>('request.invalid', `credentials.${k} must be a bounded string.`);
    }
  }
  return {
    ...(typeof raw.googleApiKey === 'string' && raw.googleApiKey.trim() ? { googleApiKey: raw.googleApiKey.trim() } : {}),
    ...(typeof raw.googleAccessToken === 'string' && raw.googleAccessToken.trim() ? { googleAccessToken: raw.googleAccessToken.trim() } : {}),
    ...(typeof raw.airtableToken === 'string' && raw.airtableToken.trim() ? { airtableToken: raw.airtableToken.trim() } : {}),
  };
}

function parsePreviousSnapshot(raw: unknown): TabularSnapshotV1 | undefined {
  if (raw === undefined) return undefined;
  if (
    !isPlainRecord(raw)
    || raw.schema !== TABULAR_SNAPSHOT_FORMAT
    || typeof raw.sourceKind !== 'string'
    || typeof raw.sourceId !== 'string'
    || !Array.isArray(raw.headers)
    || !Array.isArray(raw.rows)
    || typeof raw.sha256 !== 'string'
  ) {
    throw new ToolCodeError<BomToolCodeV1>(
      'request.invalid',
      `previousSnapshot must be a valid "${TABULAR_SNAPSHOT_FORMAT}" object.`,
    );
  }
  return structuredClone(raw) as unknown as TabularSnapshotV1;
}

function assertRemoteMcpDataSource(desc: DataSourceDescriptorV1): void {
  if (desc.path !== undefined) {
    throw new ToolCodeError<BomToolCodeV1>(
      'request.invalid',
      'MCP lolly_bom refuses local filesystem path in dataSource; supply google-sheets or airtable instead.',
    );
  }
  if (desc.kind !== 'google-sheets' && desc.kind !== 'airtable') {
    throw new ToolCodeError<BomToolCodeV1>(
      'request.invalid',
      `MCP lolly_bom supports remote "google-sheets" and "airtable" dataSource kinds only (got "${desc.kind}").`,
    );
  }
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

function buildMcpWritebackUpdates(
  snapshot: TabularSnapshotV1,
  plan: ExpandedCampaignBomPlan,
  deliverables: ReadonlyArray<{ cellCoordinate: string; filename: string; packet: ReleasePacketV1 }>,
): TabularWritebackUpdate[] {
  const byCoord = new Map(deliverables.map((d) => [d.cellCoordinate, d]));
  const updates: TabularWritebackUpdate[] = [];
  for (const row of snapshot.rows) {
    const rowCells = plan.cells.filter((c) => c.rowIndex === row.rowIndex);
    if (!rowCells.length) continue;
    const matched = rowCells.map((c) => byCoord.get(c.cellCoordinate)).filter(Boolean);
    if (!matched.length) continue;
    const firstUrl = rowCells.find((c) => Boolean(c.utmUrl))?.utmUrl
      ?? `lolly://bom/${plan.bomId}/${matched[0]!.filename}`;
    updates.push({
      rowKey: row.key,
      rowIndex: row.rowIndex,
      sourceRef: row.sourceRef,
      status: 'rendered',
      url: firstUrl,
    });
  }
  return updates;
}

async function renderMcpDeliverables(
  bom: CampaignBomV1,
  plan: ExpandedCampaignBomPlan,
  renderer: BomStepRenderer,
  holdResult?: HoldResult,
): Promise<{
  ingredientsRendered: number;
  warnings: string[];
  deliverables: Array<{ cellCoordinate: string; filename: string; packet: ReleasePacketV1 }>;
  extraBlocks: ContentBlock[];
}> {
  const dataUrls = new Map<string, string>();
  // Keep the preflight status for each dependency even after the text summary fills up.
  const issues = new Map<string, 'warn' | 'error'>();
  const warnings = new Set<string>();
  function record(toolId: string, result: BomRenderStepOutput, links: readonly { ingredientKey: string }[]) {
    let status: 'warn' | 'error' | undefined;
    for (const link of links) {
      const inherited = issues.get(link.ingredientKey);
      if (inherited === 'error' || !status) status = inherited;
    }
    for (const notice of result.notices ?? []) {
      if (notice.severity === 'info') continue;
      if (status !== 'error') status = notice.severity;
      if (warnings.size < 10) warnings.add(toolId + ': ' + notice.message);
      else warnings.add('Review the remaining campaign inputs in Lolly.');
    }
    return status;
  }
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
    const status = record(ing.toolId, rendered, ing.stepLinks);
    if (status) issues.set(ing.ingredientKey, status);
    ingDigests.set(ing.ingredientKey, sha256Hex(rendered.bytes));
    dataUrls.set(ing.ingredientKey, `data:${rendered.mime};base64,${Buffer.from(rendered.bytes).toString('base64')}`);
  }

  const deliverables: Array<{ cellCoordinate: string; filename: string; packet: ReleasePacketV1 }> = [];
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

    const status = record(cell.toolId, rendered, cell.stepLinks);
    const preflightStatus = status === 'error' || repaired.findings.some((f) => f.tone === 'error')
      ? 'error'
      : status === 'warn' || repaired.findings.some((f) => f.tone === 'warn')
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
    if (holdResult && rendered.bytes.byteLength > RESULT_LINK_THRESHOLD) {
      extraBlocks.push(await holdResult(rendered.bytes, rendered.mime, filename));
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
  return { ingredientsRendered: sortedIngs.length, warnings: [...warnings], deliverables, extraBlocks };
}

export async function callBom(
  args: Record<string, unknown>,
  renderer: BomStepRenderer,
  opts: {
    holdResult?: HoldResult;
    env?: Env;
    limits?: Readonly<StructuredLimitsV1>;
    transport?: TabularHttpTransport;
  } = {},
): Promise<StructuredResult> {
  const env = opts.env ?? process.env;
  const limits = opts.limits ?? structuredLimitsFor(env);
  const ctx: StructuredCtx = { env, limits };

  try {
    const allowedKeys = new Set([
      'mode', 'bom', 'rows', 'dataSource', 'previousSnapshot', 'credentials', 'writeback',
    ]);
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
    if (args.writeback !== undefined && typeof args.writeback !== 'boolean') {
      throw new ToolCodeError<BomToolCodeV1>('request.invalid', 'writeback must be a boolean.');
    }

    let rows: Array<Record<string, unknown>> | undefined;
    if (args.rows !== undefined) {
      if (!Array.isArray(args.rows) || args.rows.length > 500 || args.rows.some((r) => !r || typeof r !== 'object' || Array.isArray(r))) {
        throw new ToolCodeError<BomToolCodeV1>('request.invalid', 'rows must be an array of up to 500 row objects.');
      }
      rows = args.rows as Array<Record<string, unknown>>;
    }

    const creds = parseMcpCredentials(args.credentials);
    const previousSnapshot = parsePreviousSnapshot(args.previousSnapshot);

    let argDataSource: DataSourceDescriptorV1 | undefined;
    if (args.dataSource !== undefined) {
      if (isPlainRecord(args.dataSource) && args.dataSource.path !== undefined) {
        throw new ToolCodeError<BomToolCodeV1>(
          'request.invalid',
          'MCP lolly_bom refuses local filesystem path in dataSource; supply google-sheets or airtable instead.',
        );
      }
      try {
        argDataSource = parseDataSourceDescriptorV1(args.dataSource, 'dataSource');
      } catch (err) {
        throw new ToolCodeError<BomToolCodeV1>('request.invalid', (err as Error).message);
      }
      assertRemoteMcpDataSource(argDataSource);
    }

    let bom: CampaignBomV1;
    try {
      bom = parseCampaignBomV1(args.bom);
    } catch (err) {
      throw new ToolCodeError<BomToolCodeV1>('bom.invalid', (err as Error).message);
    }
    if (bom.dataSource) {
      assertRemoteMcpDataSource(bom.dataSource);
    }

    const effectiveDataSource = argDataSource ?? bom.dataSource;
    let sourceSnapshot: TabularSnapshotV1 | undefined;
    if (!rows && effectiveDataSource) {
      try {
        sourceSnapshot = await fetchTabularSnapshotNode(effectiveDataSource, creds, {
          allowLocalFiles: false,
          ...(opts.transport ? { transport: opts.transport } : {}),
        });
        rows = applyColumnMappingToRows(sourceSnapshot);
      } catch (err) {
        throw new ToolCodeError<BomToolCodeV1>('source.failed', (err as Error).message);
      }
    }

    let plan: ExpandedCampaignBomPlan;
    try {
      plan = await expandCampaignBom(bom, { ...(rows ? { rows } : {}) });
    } catch (err) {
      throw new ToolCodeError<BomToolCodeV1>('bom.invalid', (err as Error).message);
    }

    if (mode === 'preview') {
      let snapshotDiff: TabularSnapshotDiffV1 | undefined;
      if (previousSnapshot && sourceSnapshot) {
        let prevPlan: ExpandedCampaignBomPlan | undefined;
        try {
          prevPlan = await expandCampaignBom(bom, { rows: applyColumnMappingToRows(previousSnapshot) });
        } catch {
          prevPlan = undefined;
        }
        snapshotDiff = diffTabularSnapshots(
          previousSnapshot,
          sourceSnapshot,
          prevPlan ? { prev: prevPlan, next: plan } : { next: plan },
        );
      }
      const summary = {
        name: bom.name,
        ingredientCount: plan.ingredients.length,
        deliverableCount: plan.cells.length,
        scheduledCount: plan.cells.filter((c) => Boolean(c.schedule?.publishAt)).length,
        findingCount: plan.scheduleFindings.length,
        ...(sourceSnapshot ? { sourceSha256: sourceSnapshot.sha256 } : {}),
        ...(snapshotDiff ? { staleCellCount: snapshotDiff.staleCellCoordinates.length } : {}),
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
          ...(sourceSnapshot ? { sourceSnapshot } : {}),
          ...(snapshotDiff ? { snapshotDiff } : {}),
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
          ...(sourceSnapshot ? { sourceSnapshot } : {}),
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

    const renderedOut = await renderMcpDeliverables(bom, plan, renderer, opts.holdResult);

    let writeback: TabularWritebackResult | undefined;
    if (args.writeback === true && effectiveDataSource && sourceSnapshot) {
      try {
        writeback = await writebackTabularStatusNode(
          effectiveDataSource,
          sourceSnapshot,
          buildMcpWritebackUpdates(sourceSnapshot, plan, renderedOut.deliverables),
          creds,
          { ...(opts.transport ? { transport: opts.transport } : {}) },
        );
      } catch (err) {
        throw new ToolCodeError<BomToolCodeV1>('source.failed', (err as Error).message);
      }
    }

    const icsEntries = buildIcsEntries(plan);
    const ics = icsEntries.length > 0 ? formatCampaignIcs(icsEntries, { calendarName: bom.name }) : undefined;

    return success<BomToolCodeV1>(
      [...renderedOut.warnings, `Rendered ${renderedOut.deliverables.length} deliverable(s) (${renderedOut.ingredientsRendered} shared ingredient(s)) for BOM "${bom.name}".`].join('\n'),
      {
        mode: 'run',
        bomId: plan.bomId,
        bomVersion: plan.bomVersion,
        editionDigest: plan.editionDigest,
        ...(renderedOut.warnings.length ? { warnings: renderedOut.warnings } : {}),
        ingredientsRendered: renderedOut.ingredientsRendered,
        deliverables: renderedOut.deliverables,
        ...(sourceSnapshot ? { sourceSnapshot } : {}),
        ...(writeback ? { writeback } : {}),
        ...(ics ? { ics, events: icsEntries.length } : {}),
      },
      renderedOut.extraBlocks,
      ctx,
      'output.too-large',
      'Scope rows or matrix axes to fewer deliverables per call.',
    );
  } catch (err) {
    if (err instanceof ToolCodeError) return failure(err);
    return failure(new ToolCodeError<BomToolCodeV1>('internal', err instanceof Error ? err.message : String(err)));
  }
}

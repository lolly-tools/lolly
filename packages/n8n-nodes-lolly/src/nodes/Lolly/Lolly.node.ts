// SPDX-License-Identifier: MPL-2.0
/**
 * Official Lolly action node for n8n workflows.
 * Covers Campaign Bill of Materials (BOM) planning, matrix pivots, exception triage,
 * RFC-5545 calendar feeds, Lolly Work campaigns/renders/batches, and governed deliveries.
 */

import type { AssetRightsWindow, CampaignColourwayWindow } from '@lolly/engine';
import {
  buildBinaryData,
  buildBomCalendarIcs,
  buildBomMatrixPreview,
  isPlainRecord,
  LollyClient,
  parseJsonInput,
  parseRecordInput,
  parseRowsInput,
  previewBomOffline,
  readCredentials,
  toDataObject,
  triageBomExceptions,
  type MatrixPivotAxis,
} from '../../client.ts';
import type {
  IBinaryData,
  IBinaryKeyData,
  IDataObject,
  IExecuteFunctions,
  INodeExecutionData,
  INodeType,
  INodeTypeDescription,
} from '../../n8n-types.ts';

export interface LollyNodeOptions {
  fetchImpl?: typeof fetch;
}

async function prepareBinary(
  ctx: IExecuteFunctions,
  bytes: Uint8Array,
  mimeType: string,
  fileName: string,
): Promise<IBinaryData> {
  if (ctx.helpers?.prepareBinaryData) {
    return ctx.helpers.prepareBinaryData(Buffer.from(bytes), fileName, mimeType);
  }
  return buildBinaryData(bytes, mimeType, fileName);
}

function parseAssetRightsInput(raw: unknown): Record<string, AssetRightsWindow> | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const parsed = parseJsonInput(raw, 'assetRights');
  if (!isPlainRecord(parsed)) {
    throw new Error('Expected assetRights to be a JSON object keyed by asset ID.');
  }
  const entries = Object.entries(parsed);
  if (entries.length === 0) return undefined;
  const out: Record<string, AssetRightsWindow> = {};
  for (const [assetId, win] of entries) {
    if (!isPlainRecord(win)) continue;
    out[assetId] = {
      ...(typeof win.validFrom === 'string' && win.validFrom ? { validFrom: win.validFrom } : {}),
      ...(typeof win.validUntil === 'string' && win.validUntil
        ? { validUntil: win.validUntil }
        : {}),
      ...(typeof win.label === 'string' && win.label ? { label: win.label } : {}),
    };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function parseCampaignWindowsInput(raw: unknown): CampaignColourwayWindow[] | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const parsed = parseJsonInput(raw, 'campaignWindows');
  if (!Array.isArray(parsed) || parsed.length === 0) return undefined;
  const out: CampaignColourwayWindow[] = [];
  for (const item of parsed) {
    if (!isPlainRecord(item) || typeof item.id !== 'string' || !item.id.trim()) continue;
    out.push({
      id: item.id.trim(),
      ...(typeof item.label === 'string' && item.label ? { label: item.label } : {}),
      ...(typeof item.from === 'string' && item.from ? { from: item.from } : {}),
      ...(typeof item.to === 'string' && item.to ? { to: item.to } : {}),
    });
  }
  return out.length > 0 ? out : undefined;
}

function getStringParam(ctx: IExecuteFunctions, name: string, itemIndex: number, fallback = ''): string {
  const val = ctx.getNodeParameter(name, itemIndex, fallback);
  return typeof val === 'string' ? val.trim() : fallback;
}

function getBooleanParam(ctx: IExecuteFunctions, name: string, itemIndex: number, fallback = false): boolean {
  const val = ctx.getNodeParameter(name, itemIndex, fallback);
  return typeof val === 'boolean' ? val : fallback;
}

export class Lolly implements INodeType {
  execute: (this: IExecuteFunctions) => Promise<INodeExecutionData[][]>;

  constructor(options?: LollyNodeOptions) {
    const injectedFetch = options?.fetchImpl;
    this.execute = async function executeLolly(
      this: IExecuteFunctions,
    ): Promise<INodeExecutionData[][]> {
      return runLollyExecute(this, injectedFetch);
    };
  }

  description: INodeTypeDescription = {
    displayName: 'Lolly',
    name: 'lolly',
    icon: 'file:lolly.svg',
    group: ['transform'],
    version: 1,
    subtitle: '={{$parameter["resource"] + ": " + $parameter["operation"]}}',
    description:
      'Expand and render Lolly Campaign Bills of Materials, triage exceptions, emit RFC-5545 schedules, and call Lolly Work campaign, render, and delivery APIs.',
    defaults: {
      name: 'Lolly',
      color: '#008657',
    },
    inputs: ['main'],
    outputs: ['main'],
    usableAsTool: true,
    credentials: [
      {
        name: 'lollyApi',
        required: false,
      },
    ],
    properties: [
      {
        displayName: 'Resource',
        name: 'resource',
        type: 'options',
        noDataExpression: true,
        options: [
          {
            name: 'Campaign BOM',
            value: 'bom',
            description: 'Plan, render, pivot, triage, or calendar-export a Campaign Bill of Materials.',
          },
          {
            name: 'Work Campaign & Render',
            value: 'workCampaign',
            description: 'Create and inspect Lolly Work campaigns, durable renders, and batches.',
          },
          {
            name: 'Work Governed Delivery',
            value: 'workDelivery',
            description: 'Deliver approved renders or campaign slices to governed destinations.',
          },
        ],
        default: 'bom',
      },
      // ── BOM Operations ─────────────────────────────────────────────────────────
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        displayOptions: {
          show: {
            resource: ['bom'],
          },
        },
        options: [
          {
            name: 'Preview',
            value: 'preview',
            action: 'Preview a campaign BOM',
            description: 'Expand variant matrix cells, deduplicate ingredients, and check schedule windows.',
          },
          {
            name: 'Run',
            value: 'run',
            action: 'Render a campaign BOM via MCP',
            description: 'Render deliverables via MCP lolly_bom and attach binary outputs plus ReleasePacketV1 JSON.',
          },
          {
            name: 'Matrix Preview',
            value: 'matrixPreview',
            action: 'Build a 2D variant matrix pivot',
            description: 'Summarize expanded BOM cells across rowAxis and colAxis.',
          },
          {
            name: 'Exception Triage',
            value: 'exceptionTriage',
            action: 'Triage campaign exceptions for review',
            description: 'Flag or filter cells with embargo, rights, copy overflow, or preflight findings.',
          },
          {
            name: 'Calendar ICS',
            value: 'calendarIcs',
            action: 'Generate RFC-5545 schedule calendar',
            description: 'Format scheduled BOM deliverables into an RFC-5545 .ics calendar feed.',
          },
        ],
        default: 'preview',
      },
      // ── Work Campaign & Render Operations ──────────────────────────────────────
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        displayOptions: {
          show: {
            resource: ['workCampaign'],
          },
        },
        options: [
          {
            name: 'Create Campaign',
            value: 'createCampaign',
            action: 'Create a Lolly Work campaign',
            description: 'Submit a campaign definition to POST /api/v1/campaigns.',
          },
          {
            name: 'Get Campaign',
            value: 'getCampaign',
            action: 'Get a Lolly Work campaign',
            description: 'Fetch campaign status and metadata from GET /api/v1/campaigns/:id.',
          },
          {
            name: 'Approve Campaign Slice',
            value: 'approveCampaignSlice',
            action: 'Approve a campaign slice',
            description: 'Record approval for a campaign slice via POST /api/v1/campaigns/:id/approvals.',
          },
          {
            name: 'Get Campaign Calendar ICS',
            value: 'getCampaignCalendarIcs',
            action: 'Get campaign calendar ICS',
            description: 'Fetch the RFC-5545 calendar feed from GET /api/v1/campaigns/:id/calendar.ics.',
          },
          {
            name: 'Create Render',
            value: 'createRender',
            action: 'Create a durable render',
            description: 'Submit a durable render request to POST /api/v1/renders.',
          },
          {
            name: 'Get Render',
            value: 'getRender',
            action: 'Get a durable render',
            description: 'Inspect GET /api/v1/renders/:id with optional binary download from /output/default.',
          },
          {
            name: 'Create Batch',
            value: 'createBatch',
            action: 'Create a render batch',
            description: 'Submit a batch render request to POST /api/v1/render-batches.',
          },
          {
            name: 'Get Batch',
            value: 'getBatch',
            action: 'Get a render batch',
            description: 'Inspect batch progress at GET /api/v1/render-batches/:id.',
          },
        ],
        default: 'createRender',
      },
      // ── Work Governed Delivery Operations ──────────────────────────────────────
      {
        displayName: 'Operation',
        name: 'operation',
        type: 'options',
        noDataExpression: true,
        displayOptions: {
          show: {
            resource: ['workDelivery'],
          },
        },
        options: [
          {
            name: 'Deliver Render',
            value: 'deliverRender',
            action: 'Deliver a render to a governed destination',
            description: 'Send a retained render output via POST /api/v1/renders/:id/deliveries.',
          },
          {
            name: 'Deliver Campaign',
            value: 'deliverCampaign',
            action: 'Deliver a campaign slice to a governed destination',
            description: 'Send approved campaign deliverables via POST /api/v1/campaigns/:id/deliveries.',
          },
          {
            name: 'Get Delivery',
            value: 'getDelivery',
            action: 'Get a delivery record',
            description: 'Inspect delivery status at GET /api/v1/deliveries/:id.',
          },
          {
            name: 'Retry Delivery',
            value: 'retryDelivery',
            action: 'Retry a failed delivery',
            description: 'Trigger a delivery retry via POST /api/v1/deliveries/:id/retry.',
          },
        ],
        default: 'deliverRender',
      },
      // ── Shared BOM Inputs ──────────────────────────────────────────────────────
      {
        displayName: 'Campaign BOM (JSON)',
        name: 'bom',
        type: 'json',
        required: true,
        default: '{}',
        displayOptions: {
          show: {
            resource: ['bom'],
          },
        },
        description: 'Campaign Bill of Materials object or JSON string conforming to lolly/campaign-bom-v1.',
      },
      {
        displayName: 'Rows (JSON Array)',
        name: 'rows',
        type: 'json',
        default: '[]',
        displayOptions: {
          show: {
            resource: ['bom'],
          },
        },
        description: 'Optional row objects expanded across the BOM fields and variant matrix.',
      },
      {
        displayName: 'Execution Mode',
        name: 'executionMode',
        type: 'options',
        options: [
          {
            name: 'Offline (In-Process Engine)',
            value: 'offline',
          },
          {
            name: 'Remote (MCP lolly_bom)',
            value: 'remote',
          },
        ],
        default: 'offline',
        displayOptions: {
          show: {
            resource: ['bom'],
            operation: ['preview'],
          },
        },
        description: 'Whether to expand the BOM locally or call the configured MCP server.',
      },
      {
        displayName: 'Row Axis',
        name: 'rowAxis',
        type: 'options',
        options: [
          { name: 'Locale', value: 'locale' },
          { name: 'Channel', value: 'channel' },
          { name: 'Surface', value: 'surface' },
          { name: 'Format', value: 'format' },
          { name: 'Tool', value: 'tool' },
          { name: 'Colourway', value: 'colourway' },
        ],
        default: 'locale',
        displayOptions: {
          show: {
            resource: ['bom'],
            operation: ['matrixPreview'],
          },
        },
        description: 'Primary row dimension for the 2D matrix summary.',
      },
      {
        displayName: 'Column Axis',
        name: 'colAxis',
        type: 'options',
        options: [
          { name: 'Locale', value: 'locale' },
          { name: 'Channel', value: 'channel' },
          { name: 'Surface', value: 'surface' },
          { name: 'Format', value: 'format' },
          { name: 'Tool', value: 'tool' },
          { name: 'Colourway', value: 'colourway' },
        ],
        default: 'surface',
        displayOptions: {
          show: {
            resource: ['bom'],
            operation: ['matrixPreview'],
          },
        },
        description: 'Secondary column dimension for the 2D matrix summary.',
      },
      // ── Exception Triage Inputs ────────────────────────────────────────────────
      {
        displayName: 'Asset Rights Windows (JSON)',
        name: 'assetRights',
        type: 'json',
        default: '{}',
        displayOptions: {
          show: {
            resource: ['bom'],
            operation: ['exceptionTriage'],
          },
        },
        description: 'Optional map of asset IDs to { validFrom, validUntil, label } licence windows.',
      },
      {
        displayName: 'Partner Access Ends At',
        name: 'partnerAccessEndsAt',
        type: 'string',
        default: '',
        placeholder: '2026-12-31T23:59:59Z',
        displayOptions: {
          show: {
            resource: ['bom'],
            operation: ['exceptionTriage'],
          },
        },
        description: 'Optional ISO-8601 timestamp when partner kit access expires.',
      },
      {
        displayName: 'Embargo Until',
        name: 'embargoUntil',
        type: 'string',
        default: '',
        placeholder: '2026-12-10T09:00:00Z',
        displayOptions: {
          show: {
            resource: ['bom'],
            operation: ['exceptionTriage'],
          },
        },
        description: 'Optional campaign embargo floor checked against scheduled publishAt timestamps.',
      },
      {
        displayName: 'Campaign Colourway Windows (JSON)',
        name: 'campaignWindows',
        type: 'json',
        default: '[]',
        displayOptions: {
          show: {
            resource: ['bom'],
            operation: ['exceptionTriage'],
          },
        },
        description: 'Optional array of { id, label, from, to } colourway schedule windows.',
      },
      {
        displayName: 'Run Remote MCP Check',
        name: 'runMcpCheck',
        type: 'boolean',
        default: false,
        displayOptions: {
          show: {
            resource: ['bom'],
            operation: ['exceptionTriage'],
          },
        },
        description: 'Whether to call MCP lolly_check for each cell alongside schedule and copy checks.',
      },
      {
        displayName: 'Emit Exception Items Only',
        name: 'onlyExceptions',
        type: 'boolean',
        default: false,
        displayOptions: {
          show: {
            resource: ['bom'],
            operation: ['exceptionTriage'],
          },
        },
        description:
          'When enabled, emits one workflow item per exception cell and zero items when every cell is clean.',
      },
      // ── Calendar & Binary Inputs ───────────────────────────────────────────────
      {
        displayName: 'Calendar Name',
        name: 'calendarName',
        type: 'string',
        default: '',
        displayOptions: {
          show: {
            resource: ['bom'],
            operation: ['calendarIcs'],
          },
        },
        description: 'Optional X-WR-CALNAME override for the generated RFC-5545 feed.',
      },
      {
        displayName: 'Attach Schedule Binary',
        name: 'attachBinary',
        type: 'boolean',
        default: true,
        displayOptions: {
          show: {
            resource: ['bom', 'workCampaign'],
            operation: ['calendarIcs', 'getCampaignCalendarIcs'],
          },
        },
        description: 'Whether to attach schedule.ics as an n8n binary property.',
      },
      {
        displayName: 'Binary Property',
        name: 'binaryPropertyName',
        type: 'string',
        default: 'data',
        displayOptions: {
          show: {
            resource: ['bom', 'workCampaign'],
            operation: ['run', 'calendarIcs', 'getCampaignCalendarIcs', 'getRender'],
          },
        },
        description: 'Name of the binary property to write rendered media or calendar bytes to.',
      },
      // ── Work Campaign, Render, Batch & Delivery Inputs ─────────────────────────
      {
        displayName: 'Campaign ID',
        name: 'campaignId',
        type: 'string',
        required: true,
        default: '',
        displayOptions: {
          show: {
            resource: ['workCampaign', 'workDelivery'],
            operation: ['getCampaign', 'approveCampaignSlice', 'getCampaignCalendarIcs', 'deliverCampaign'],
          },
        },
        description: 'Identifier of the Lolly Work campaign.',
      },
      {
        displayName: 'Campaign Payload (JSON)',
        name: 'campaignBody',
        type: 'json',
        required: true,
        default: '{}',
        displayOptions: {
          show: {
            resource: ['workCampaign'],
            operation: ['createCampaign'],
          },
        },
        description: 'JSON body sent to POST /api/v1/campaigns.',
      },
      {
        displayName: 'Approval Payload (JSON)',
        name: 'approvalBody',
        type: 'json',
        required: true,
        default: '{}',
        displayOptions: {
          show: {
            resource: ['workCampaign'],
            operation: ['approveCampaignSlice'],
          },
        },
        description: 'Slice approval body sent to POST /api/v1/campaigns/:id/approvals.',
      },
      {
        displayName: 'Render ID',
        name: 'renderId',
        type: 'string',
        required: true,
        default: '',
        displayOptions: {
          show: {
            resource: ['workCampaign', 'workDelivery'],
            operation: ['getRender', 'deliverRender'],
          },
        },
        description: 'Identifier of the durable Lolly Work render.',
      },
      {
        displayName: 'Render Payload (JSON)',
        name: 'renderBody',
        type: 'json',
        required: true,
        default: '{}',
        displayOptions: {
          show: {
            resource: ['workCampaign'],
            operation: ['createRender'],
          },
        },
        description: 'Durable render specification sent to POST /api/v1/renders.',
      },
      {
        displayName: 'Download Output Bytes',
        name: 'downloadOutput',
        type: 'boolean',
        default: false,
        displayOptions: {
          show: {
            resource: ['workCampaign'],
            operation: ['getRender'],
          },
        },
        description: 'Whether to fetch rendered bytes from /api/v1/renders/:id/output/default when ready.',
      },
      {
        displayName: 'Output Name',
        name: 'outputName',
        type: 'string',
        default: 'default',
        displayOptions: {
          show: {
            resource: ['workCampaign'],
            operation: ['getRender'],
            downloadOutput: [true],
          },
        },
        description: 'Named output slot on the render record, defaulting to "default".',
      },
      {
        displayName: 'Render Output Token',
        name: 'renderToken',
        type: 'string',
        typeOptions: { password: true },
        default: '',
        displayOptions: {
          show: {
            resource: ['workCampaign'],
            operation: ['getRender'],
            downloadOutput: [true],
          },
        },
        description: 'Optional x-lw-render-token from a callback when no bearer API token is configured.',
      },
      {
        displayName: 'Batch ID',
        name: 'batchId',
        type: 'string',
        required: true,
        default: '',
        displayOptions: {
          show: {
            resource: ['workCampaign'],
            operation: ['getBatch'],
          },
        },
        description: 'Identifier of the Lolly Work render batch.',
      },
      {
        displayName: 'Batch Payload (JSON)',
        name: 'batchBody',
        type: 'json',
        required: true,
        default: '{}',
        displayOptions: {
          show: {
            resource: ['workCampaign'],
            operation: ['createBatch'],
          },
        },
        description: 'Render batch specification sent to POST /api/v1/render-batches.',
      },
      {
        displayName: 'Delivery ID',
        name: 'deliveryId',
        type: 'string',
        required: true,
        default: '',
        displayOptions: {
          show: {
            resource: ['workDelivery'],
            operation: ['getDelivery', 'retryDelivery'],
          },
        },
        description: 'Identifier of the governed Lolly Work delivery.',
      },
      {
        displayName: 'Delivery Payload (JSON)',
        name: 'deliveryBody',
        type: 'json',
        required: true,
        default: '{}',
        displayOptions: {
          show: {
            resource: ['workDelivery'],
            operation: ['deliverRender', 'deliverCampaign'],
          },
        },
        description: 'Destination and naming parameters sent to the governed delivery endpoint.',
      },
      {
        displayName: 'Idempotency Key',
        name: 'idempotencyKey',
        type: 'string',
        default: '',
        displayOptions: {
          show: {
            resource: ['workCampaign', 'workDelivery'],
            operation: [
              'createCampaign',
              'approveCampaignSlice',
              'createRender',
              'createBatch',
              'deliverRender',
              'deliverCampaign',
              'retryDelivery',
            ],
          },
        },
        description: 'Optional Idempotency-Key header for safe retries on mutating Work API calls.',
      },
    ],
  };
}

async function runLollyExecute(
  ctx: IExecuteFunctions,
  injectedFetch: typeof fetch | undefined,
): Promise<INodeExecutionData[][]> {
  const items = ctx.getInputData();
  const itemCount = items.length > 0 ? items.length : 1;
  const returnData: INodeExecutionData[] = [];

  const makeClient = async (idx: number): Promise<LollyClient> => {
    let rawCreds: IDataObject | undefined;
    try {
      rawCreds = await ctx.getCredentials('lollyApi', idx);
    } catch {
      rawCreds = undefined;
    }
    return new LollyClient({
      credentials: readCredentials(rawCreds),
      ...(injectedFetch ? { fetchImpl: injectedFetch } : {}),
    });
  };

  for (let i = 0; i < itemCount; i += 1) {
    try {
      const resource = getStringParam(ctx, 'resource', i, 'bom');
      const operation = getStringParam(ctx, 'operation', i, 'preview');

      if (resource === 'bom') {
        const rawBom = parseJsonInput(ctx.getNodeParameter('bom', i), 'bom');
        const rows = parseRowsInput(ctx.getNodeParameter('rows', i, '[]'));

        if (operation === 'preview') {
          const mode = getStringParam(ctx, 'executionMode', i, 'offline');
          if (mode === 'remote') {
            const client = await makeClient(i);
            const remotePlan = await client.bomRemotePreview(rawBom, rows);
            returnData.push({
              json: toDataObject(remotePlan),
              pairedItem: { item: i },
            });
          } else {
            const preview = await previewBomOffline(rawBom, rows);
            returnData.push({
              json: toDataObject(preview),
              pairedItem: { item: i },
            });
          }
          continue;
        }

        if (operation === 'run') {
          const client = await makeClient(i);
          const binaryProp = getStringParam(ctx, 'binaryPropertyName', i, 'data') || 'data';
          const runResult = await client.bomRemoteRun(rawBom, rows);

          if (runResult.deliverables.length === 0) {
            returnData.push({
              json: toDataObject({
                mode: 'run',
                bomId: runResult.bomId,
                bomVersion: runResult.bomVersion,
                editionDigest: runResult.editionDigest,
                ingredientsRendered: runResult.ingredientsRendered,
                deliverables: [],
              }),
              pairedItem: { item: i },
            });
            continue;
          }

          for (const deliv of runResult.deliverables) {
            const binary: IBinaryKeyData = {};
            if (deliv.resource) {
              const rawBytes = Buffer.from(deliv.resource.base64, 'base64');
              binary[binaryProp] = await prepareBinary(
                ctx,
                rawBytes,
                deliv.resource.mimeType,
                deliv.filename,
              );
            }
            const packetBytes = Buffer.from(JSON.stringify(deliv.packet, null, 2), 'utf8');
            binary.packet = await prepareBinary(
              ctx,
              packetBytes,
              'application/json',
              'packet.json',
            );

            returnData.push({
              json: toDataObject({
                mode: 'run',
                bomId: runResult.bomId,
                bomVersion: runResult.bomVersion,
                editionDigest: runResult.editionDigest,
                ingredientsRendered: runResult.ingredientsRendered,
                cellCoordinate: deliv.cellCoordinate,
                filename: deliv.filename,
                packet: deliv.packet,
                ...(runResult.ics ? { ics: runResult.ics, events: runResult.events } : {}),
              }),
              binary,
              pairedItem: { item: i },
            });
          }
          continue;
        }

        if (operation === 'matrixPreview') {
          const rowAxis = getStringParam(ctx, 'rowAxis', i, 'locale') as MatrixPivotAxis;
          const colAxis = getStringParam(ctx, 'colAxis', i, 'surface') as MatrixPivotAxis;
          const matrix = await buildBomMatrixPreview(rawBom, {
            ...(rows ? { rows } : {}),
            rowAxis,
            colAxis,
          });
          returnData.push({
            json: toDataObject(matrix),
            pairedItem: { item: i },
          });
          continue;
        }

        if (operation === 'exceptionTriage') {
          const assetRights = parseAssetRightsInput(ctx.getNodeParameter('assetRights', i, '{}'));
          const partnerAccessEndsAt = getStringParam(ctx, 'partnerAccessEndsAt', i, '');
          const embargoUntil = getStringParam(ctx, 'embargoUntil', i, '');
          const campaignWindows = parseCampaignWindowsInput(
            ctx.getNodeParameter('campaignWindows', i, '[]'),
          );
          const runMcpCheck = getBooleanParam(ctx, 'runMcpCheck', i, false);
          const onlyExceptions = getBooleanParam(ctx, 'onlyExceptions', i, false);
          const mcpClient = runMcpCheck ? await makeClient(i) : undefined;

          const triage = await triageBomExceptions(rawBom, {
            ...(rows ? { rows } : {}),
            ...(assetRights ? { assetRights } : {}),
            ...(partnerAccessEndsAt ? { partnerAccessEndsAt } : {}),
            ...(embargoUntil ? { embargoUntil } : {}),
            ...(campaignWindows ? { campaignWindows } : {}),
            runMcpCheck,
            ...(mcpClient ? { mcpClient } : {}),
          });

          if (onlyExceptions) {
            for (const exc of triage.exceptions) {
              returnData.push({
                json: toDataObject({
                  ...exc,
                  triageSummary: {
                    bomId: triage.bomId,
                    bomVersion: triage.bomVersion,
                    editionDigest: triage.editionDigest,
                    totalCells: triage.totalCells,
                    cleanCount: triage.cleanCount,
                    exceptionCount: triage.exceptionCount,
                  },
                }),
                pairedItem: { item: i },
              });
            }
          } else {
            returnData.push({
              json: toDataObject(triage),
              pairedItem: { item: i },
            });
          }
          continue;
        }

        if (operation === 'calendarIcs') {
          const calendarName = getStringParam(ctx, 'calendarName', i, '');
          const attachBinary = getBooleanParam(ctx, 'attachBinary', i, true);
          const binaryProp = getStringParam(ctx, 'binaryPropertyName', i, 'data') || 'data';

          const cal = await buildBomCalendarIcs(rawBom, {
            ...(rows ? { rows } : {}),
            ...(calendarName ? { calendarName } : {}),
          });

          const outItem: INodeExecutionData = {
            json: toDataObject(cal),
            pairedItem: { item: i },
          };
          if (attachBinary) {
            const icsBytes = Buffer.from(cal.ics, 'utf8');
            outItem.binary = {
              [binaryProp]: await prepareBinary(
                ctx,
                icsBytes,
                'text/calendar; charset=utf-8',
                'schedule.ics',
              ),
            };
          }
          returnData.push(outItem);
          continue;
        }

        throw new Error(`Unsupported BOM operation: "${operation}".`);
      }

      if (resource === 'workCampaign') {
        const client = await makeClient(i);
        const idempotencyKey = getStringParam(ctx, 'idempotencyKey', i, '') || undefined;

        if (operation === 'createCampaign') {
          const body = parseRecordInput(ctx.getNodeParameter('campaignBody', i), 'campaignBody');
          const created = await client.createCampaign(body, idempotencyKey);
          returnData.push({ json: toDataObject(created), pairedItem: { item: i } });
          continue;
        }

        if (operation === 'getCampaign') {
          const campaignId = getStringParam(ctx, 'campaignId', i);
          const found = await client.getCampaign(campaignId);
          returnData.push({ json: toDataObject(found), pairedItem: { item: i } });
          continue;
        }

        if (operation === 'approveCampaignSlice') {
          const campaignId = getStringParam(ctx, 'campaignId', i);
          const body = parseRecordInput(ctx.getNodeParameter('approvalBody', i), 'approvalBody');
          const approved = await client.approveCampaignSlice(campaignId, body, idempotencyKey);
          returnData.push({ json: toDataObject(approved), pairedItem: { item: i } });
          continue;
        }

        if (operation === 'getCampaignCalendarIcs') {
          const campaignId = getStringParam(ctx, 'campaignId', i);
          const attachBinary = getBooleanParam(ctx, 'attachBinary', i, true);
          const binaryProp = getStringParam(ctx, 'binaryPropertyName', i, 'data') || 'data';
          const cal = await client.getCampaignCalendarIcs(campaignId);
          const outItem: INodeExecutionData = {
            json: toDataObject(cal),
            pairedItem: { item: i },
          };
          if (attachBinary) {
            outItem.binary = {
              [binaryProp]: await prepareBinary(
                ctx,
                Buffer.from(cal.ics, 'utf8'),
                'text/calendar; charset=utf-8',
                'schedule.ics',
              ),
            };
          }
          returnData.push(outItem);
          continue;
        }

        if (operation === 'createRender') {
          const body = parseRecordInput(ctx.getNodeParameter('renderBody', i), 'renderBody');
          const render = await client.createRender(body, idempotencyKey);
          returnData.push({ json: toDataObject(render), pairedItem: { item: i } });
          continue;
        }

        if (operation === 'getRender') {
          const renderId = getStringParam(ctx, 'renderId', i);
          const downloadOutput = getBooleanParam(ctx, 'downloadOutput', i, false);
          const render = await client.getRender(renderId);
          const outItem: INodeExecutionData = {
            json: toDataObject(render),
            pairedItem: { item: i },
          };

          if (downloadOutput && render.state === 'succeeded') {
            const outputName = getStringParam(ctx, 'outputName', i, 'default') || 'default';
            const renderToken = getStringParam(ctx, 'renderToken', i, '') || undefined;
            const binaryProp = getStringParam(ctx, 'binaryPropertyName', i, 'data') || 'data';
            const downloaded = await client.downloadRenderOutput(renderId, outputName, renderToken);
            outItem.binary = {
              [binaryProp]: await prepareBinary(
                ctx,
                downloaded.bytes,
                downloaded.mimeType,
                downloaded.fileName,
              ),
            };
          }
          returnData.push(outItem);
          continue;
        }

        if (operation === 'createBatch') {
          const body = parseRecordInput(ctx.getNodeParameter('batchBody', i), 'batchBody');
          const batch = await client.createBatch(body, idempotencyKey);
          returnData.push({ json: toDataObject(batch), pairedItem: { item: i } });
          continue;
        }

        if (operation === 'getBatch') {
          const batchId = getStringParam(ctx, 'batchId', i);
          const batch = await client.getBatch(batchId);
          returnData.push({ json: toDataObject(batch), pairedItem: { item: i } });
          continue;
        }

        throw new Error(`Unsupported workCampaign operation: "${operation}".`);
      }

      if (resource === 'workDelivery') {
        const client = await makeClient(i);
        const idempotencyKey = getStringParam(ctx, 'idempotencyKey', i, '') || undefined;

        if (operation === 'deliverRender') {
          const renderId = getStringParam(ctx, 'renderId', i);
          const body = parseRecordInput(ctx.getNodeParameter('deliveryBody', i), 'deliveryBody');
          const delivery = await client.deliverRender(renderId, body, idempotencyKey);
          returnData.push({ json: toDataObject(delivery), pairedItem: { item: i } });
          continue;
        }

        if (operation === 'deliverCampaign') {
          const campaignId = getStringParam(ctx, 'campaignId', i);
          const body = parseRecordInput(ctx.getNodeParameter('deliveryBody', i), 'deliveryBody');
          const delivery = await client.deliverCampaign(campaignId, body, idempotencyKey);
          returnData.push({ json: toDataObject(delivery), pairedItem: { item: i } });
          continue;
        }

        if (operation === 'getDelivery') {
          const deliveryId = getStringParam(ctx, 'deliveryId', i);
          const delivery = await client.getDelivery(deliveryId);
          returnData.push({ json: toDataObject(delivery), pairedItem: { item: i } });
          continue;
        }

        if (operation === 'retryDelivery') {
          const deliveryId = getStringParam(ctx, 'deliveryId', i);
          const delivery = await client.retryDelivery(deliveryId, idempotencyKey);
          returnData.push({ json: toDataObject(delivery), pairedItem: { item: i } });
          continue;
        }

        throw new Error(`Unsupported workDelivery operation: "${operation}".`);
      }

      throw new Error(`Unsupported Lolly resource: "${resource}".`);
    } catch (err) {
      if (ctx.continueOnFail()) {
        returnData.push({
          json: {
            error: err instanceof Error ? err.message : String(err),
          },
          pairedItem: { item: i },
        });
        continue;
      }
      throw err;
    }
  }

  return [returnData];
}

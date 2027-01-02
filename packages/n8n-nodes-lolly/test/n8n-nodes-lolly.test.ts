// SPDX-License-Identifier: MPL-2.0
/**
 * Unit and bundler integration tests for n8n-nodes-lolly:
 * LollyApi credentials, Lolly BOM/Work/Delivery operations, LollyTrigger HMAC
 * verification, replay protection, delivery deduplication, byte-verified output
 * downloads, and self-contained esbuild bundling.
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  CAMPAIGN_BOM_FORMAT,
  RELEASE_PACKET_FORMAT,
  RELEASE_PACKET_VERSION,
  type CampaignBomV1,
  type ReleasePacketV1,
} from '@lolly-tools/core/campaign-bom-v1';
import {
  isPlainRecord,
  Lolly,
  LollyApi,
  LollyTrigger,
  sha256HexBytes,
  signLollyWebhookPayload,
  type IDataObject,
  type IExecuteFunctions,
  type INodeExecutionData,
  type IWebhookFunctions,
  downloadVerifiedWebhookOutput,
} from '../src/index.ts';

const TEST_DIR = dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = resolve(TEST_DIR, '..');
const REPO_ROOT = resolve(PKG_ROOT, '..', '..');

const PNG_1X1_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

const SAMPLE_BOM: CampaignBomV1 = {
  schema: CAMPAIGN_BOM_FORMAT,
  version: 2,
  id: 'susecon-launch',
  name: 'SUSECON Global Campaign',
  communication: 'event-promo',
  fields: [
    { id: 'headline', label: 'Headline', type: 'text', required: true, maxLength: 48 },
    { id: 'shortHeadline', label: 'Short Headline', type: 'text', maxLength: 48 },
    { id: 'ctaUrl', label: 'Landing URL', type: 'url', required: true },
    { id: 'heroAsset', label: 'Hero Photo', type: 'asset' },
  ],
  matrix: {
    axes: [
      {
        id: 'locale',
        kind: 'locale',
        entries: [
          { id: 'en', locale: 'en-US', dir: 'ltr' },
          {
            id: 'de',
            locale: 'de-DE',
            dir: 'ltr',
            values: {
              headline: 'Offene Cloud-Plattform fuer Teams',
            },
          },
        ],
      },
      {
        id: 'surface',
        kind: 'surface',
        entries: [
          { id: 'square', surface: 'social-square', channel: 'linkedin' },
          { id: 'story', surface: 'story', channel: 'instagram' },
        ],
      },
    ],
  },
  steps: [
    {
      id: 'qr',
      name: 'Tracked QR',
      role: 'ingredient',
      toolId: 'qr-code',
      format: 'svg',
      bindings: [{ input: 'url', from: { $utm: { field: 'ctaUrl', medium: 'qr' } } }],
    },
    {
      id: 'social-card',
      name: 'Social Card',
      role: 'deliverable',
      toolId: 'social-card',
      format: 'png',
      bindings: [
        { input: 'headline', from: { $field: 'headline' } },
        { input: 'qrSvg', from: { $step: 'qr' } },
        { input: 'ctaUrl', from: { $utm: { field: 'ctaUrl', medium: 'social' } } },
      ],
    },
  ],
};

interface RecordedHttpCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  bodyText: string;
}

function makeExecuteContext(
  params: Record<string, unknown>,
  credentials: IDataObject = {
    mcpUrl: 'https://mcp.lolly.example/api/mcp',
    mcpToken: 'test-mcp-tok',
    workBaseUrl: 'https://work.lolly.example',
    workApiToken: 'test-work-tok',
    webhookSecret: 'test-hook-key',
  },
  inputItems: INodeExecutionData[] = [{ json: {} }],
): IExecuteFunctions {
  return {
    getInputData: () => inputItems,
    getNodeParameter: (name: string, _itemIndex: number, fallback?: unknown) =>
      name in params ? params[name] : fallback,
    getCredentials: async () => credentials,
    continueOnFail: () => false,
  };
}

function normalizeFetchHeaders(init?: RequestInit): Record<string, string> {
  const out: Record<string, string> = {};
  if (!init?.headers) return out;
  const h = new Headers(init.headers);
  h.forEach((v, k) => {
    out[k.toLowerCase()] = v;
  });
  return out;
}

function makeWebhookContext(opts: {
  rawBody: string | Uint8Array;
  headers: Record<string, string | string[] | undefined>;
  params?: Record<string, unknown>;
  credentials?: IDataObject;
}): {
  ctx: IWebhookFunctions;
  getStatus: () => number;
  getJsonBody: () => IDataObject | undefined;
} {
  let recordedStatus = 200;
  let recordedJson: IDataObject | undefined;
  const staticData: IDataObject = {};
  const params = opts.params ?? {};
  const credentials: IDataObject = opts.credentials ?? {
    mcpUrl: 'https://mcp.lolly.example/api/mcp',
    mcpToken: 'test-mcp-tok',
    workBaseUrl: 'https://work.lolly.example',
    workApiToken: 'test-work-tok',
    webhookSecret: 'test-hook-key',
  };

  let parsedFallback: IDataObject = {};
  try {
    const rawStr =
      typeof opts.rawBody === 'string'
        ? opts.rawBody
        : Buffer.from(opts.rawBody).toString('utf8');
    const parsed: unknown = JSON.parse(rawStr);
    if (isPlainRecord(parsed)) {
      parsedFallback = parsed as IDataObject;
    }
  } catch {
    parsedFallback = {};
  }

  const ctx: IWebhookFunctions = {
    getWebhookName: () => 'default',
    getHeaderData: () => opts.headers,
    getBodyData: () => parsedFallback,
    getRequestObject: () => ({
      rawBody: opts.rawBody,
      headers: opts.headers,
    }),
    getResponseObject: () => ({
      statusCode: recordedStatus,
      status: (code: number) => {
        recordedStatus = code;
        return {
          json: (payload: IDataObject) => {
            recordedJson = payload;
          },
        };
      },
    }),
    getNodeParameter: (name: string, fallback?: unknown) =>
      name in params ? params[name] : fallback,
    getCredentials: async () => credentials,
    getWorkflowStaticData: () => staticData,
  };

  return {
    ctx,
    getStatus: () => recordedStatus,
    getJsonBody: () => recordedJson,
  };
}

test('LollyApi credential metadata and package manifest follow n8n v1 rules', () => {
  const cred = new LollyApi();
  assert.equal(cred.name, 'lollyApi');
  assert.equal(cred.displayName, 'Lolly API');

  const propNames = cred.properties.map((p) => p.name);
  assert.deepEqual(propNames, [
    'mcpUrl',
    'mcpToken',
    'workBaseUrl',
    'workApiToken',
    'webhookSecret',
  ]);

  for (const secretField of ['mcpToken', 'workApiToken', 'webhookSecret']) {
    const prop = cred.properties.find((p) => p.name === secretField);
    assert.equal(prop?.typeOptions?.password, true, `${secretField} must be marked as password`);
  }

  assert.equal(cred.authenticate.type, 'generic');
  assert.ok(cred.authenticate.properties.headers?.Authorization?.includes('Bearer'));
  assert.equal(cred.test.request.method, 'GET');

  const pkgRaw: unknown = JSON.parse(readFileSync(join(PKG_ROOT, 'package.json'), 'utf8'));
  assert.ok(isPlainRecord(pkgRaw));
  assert.equal(pkgRaw.name, 'n8n-nodes-lolly');
  assert.equal(pkgRaw.version, '2.0.2');
  assert.equal(pkgRaw.license, 'MPL-2.0');
  assert.equal(pkgRaw.dependencies, undefined, 'must declare zero runtime dependencies');
  assert.ok(isPlainRecord(pkgRaw.peerDependencies));
  assert.equal(pkgRaw.peerDependencies['n8n-workflow'], '>=1.0.0');
  assert.ok(isPlainRecord(pkgRaw.n8n));
  assert.equal(pkgRaw.n8n.n8nNodesApiVersion, 1);
});

test('Lolly bom.preview expands variant matrix offline and deduplicates ingredients', async () => {
  const node = new Lolly();
  const ctx = makeExecuteContext({
    resource: 'bom',
    operation: 'preview',
    executionMode: 'offline',
    bom: JSON.stringify(SAMPLE_BOM),
    rows: JSON.stringify([
      {
        id: 'keynote',
        headline: 'Enterprise Linux Ready for Sovereignty',
        ctaUrl: 'https://suse.example/susecon',
        publishAt: '2026-12-15T10:00:00Z',
      },
    ]),
  });

  const [items] = await node.execute.call(ctx);
  assert.equal(items?.length, 1);
  const first = items?.[0]?.json;
  assert.ok(first);
  assert.equal(first.mode, 'preview');
  assert.equal(first.bomId, 'susecon-launch');
  assert.ok(isPlainRecord(first.summary));
  assert.equal(first.summary.deliverableCount, 4);
  assert.equal(first.summary.scheduledCount, 4);
  assert.ok(typeof first.summary.ingredientCount === 'number' && first.summary.ingredientCount >= 1);
});

test('Lolly bom.run calls MCP lolly_bom and attaches PNG binary + validated ReleasePacketV1', async () => {
  const calls: RecordedHttpCall[] = [];
  const pngSha = sha256HexBytes(PNG_1X1_BYTES);
  const digest = 'a'.repeat(64);

  const samplePacket: ReleasePacketV1 = {
    schema: RELEASE_PACKET_FORMAT,
    version: RELEASE_PACKET_VERSION,
    bomId: 'susecon-launch',
    bomVersion: 2,
    editionDigest: digest,
    cellCoordinate: 'keynote/en/square/social-card',
    stepId: 'social-card',
    toolId: 'social-card',
    channel: 'linkedin',
    locale: 'en-US',
    dir: 'ltr',
    media: {
      filename: 'keynote-en-square-social-card.png',
      format: 'png',
      mime: 'image/png',
      width: 1080,
      height: 1080,
      unit: 'px',
      sha256: pngSha,
      sizeBytes: PNG_1X1_BYTES.byteLength,
      c2paSigned: true,
    },
    editorial: {
      title: 'Enterprise Linux Ready',
      altText: 'Enterprise Linux Ready (Social Card)',
      utmUrl: 'https://suse.example/susecon?utm_source=linkedin&utm_medium=social',
    },
    governance: {
      preflightStatus: 'clean',
    },
  };

  const mockFetch: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const bodyText = typeof init?.body === 'string' ? init.body : '';
    calls.push({
      url,
      method: init?.method ?? 'GET',
      headers: normalizeFetchHeaders(init),
      bodyText,
    });

    return new Response(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 'lolly-n8n-1',
        result: {
          content: [
            {
              type: 'resource',
              resource: {
                uri: 'lolly://bom/susecon-launch/keynote-en-square-social-card.png',
                mimeType: 'image/png',
                blob: PNG_1X1_BYTES.toString('base64'),
              },
            },
            {
              type: 'resource',
              resource: {
                uri: 'lolly://bom/susecon-launch/packet.json',
                mimeType: 'application/json',
                text: JSON.stringify(samplePacket),
              },
            },
          ],
          structuredContent: {
            mode: 'run',
            bomId: 'susecon-launch',
            bomVersion: 2,
            editionDigest: digest,
            ingredientsRendered: 1,
            deliverables: [
              {
                cellCoordinate: samplePacket.cellCoordinate,
                filename: samplePacket.media.filename,
                packet: samplePacket,
              },
            ],
          },
        },
      }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  };

  const node = new Lolly({ fetchImpl: mockFetch });
  const ctx = makeExecuteContext({
    resource: 'bom',
    operation: 'run',
    bom: SAMPLE_BOM,
    rows: [
      {
        id: 'keynote',
        headline: 'Enterprise Linux Ready',
        ctaUrl: 'https://suse.example/susecon',
      },
    ],
    binaryPropertyName: 'data',
  });

  const [items] = await node.execute.call(ctx);
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.url, 'https://mcp.lolly.example/api/mcp');
  assert.equal(calls[0]?.headers.authorization, 'Bearer test-mcp-tok');

  const rpcPayload: unknown = JSON.parse(calls[0]?.bodyText ?? '{}');
  assert.ok(isPlainRecord(rpcPayload));
  assert.equal(rpcPayload.method, 'tools/call');
  assert.ok(isPlainRecord(rpcPayload.params));
  assert.equal(rpcPayload.params.name, 'lolly_bom');

  assert.equal(items?.length, 1);
  const out = items?.[0];
  assert.ok(out);
  assert.equal(out.json.filename, 'keynote-en-square-social-card.png');
  assert.ok(isPlainRecord(out.json.packet));
  assert.equal(out.json.packet.schema, RELEASE_PACKET_FORMAT);

  const mediaBinary = out.binary?.data;
  assert.ok(mediaBinary);
  assert.equal(mediaBinary.mimeType, 'image/png');
  assert.equal(mediaBinary.fileName, 'keynote-en-square-social-card.png');
  assert.deepEqual(Buffer.from(mediaBinary.data, 'base64'), PNG_1X1_BYTES);

  const packetBinary = out.binary?.packet;
  assert.ok(packetBinary);
  assert.equal(packetBinary.fileName, 'packet.json');
  const decodedPacket: unknown = JSON.parse(Buffer.from(packetBinary.data, 'base64').toString('utf8'));
  assert.ok(isPlainRecord(decodedPacket));
  assert.equal(decodedPacket.cellCoordinate, 'keynote/en/square/social-card');
});

test('Lolly bom.matrixPreview builds a 2D pivot summary across locale x channel', async () => {
  const node = new Lolly();
  const ctx = makeExecuteContext({
    resource: 'bom',
    operation: 'matrixPreview',
    bom: SAMPLE_BOM,
    rows: [
      {
        id: 'r1',
        headline: 'Zero-Trust Edge Update',
        ctaUrl: 'https://suse.example/edge',
      },
    ],
    rowAxis: 'locale',
    colAxis: 'channel',
  });

  const [items] = await node.execute.call(ctx);
  const matrix = items?.[0]?.json;
  assert.ok(matrix);
  assert.equal(matrix.rowAxis, 'locale');
  assert.equal(matrix.colAxis, 'channel');
  assert.deepEqual(matrix.rowKeys, ['en-US', 'de-DE']);
  assert.deepEqual(matrix.colKeys, ['linkedin', 'instagram']);
  assert.ok(isPlainRecord(matrix.pivotTable));
  const enPivot = matrix.pivotTable['en-US'];
  assert.ok(isPlainRecord(enPivot));
  assert.equal(enPivot.linkedin, 1);
  assert.equal(enPivot.instagram, 1);
});

test('Lolly bom.exceptionTriage passes clean rows and surfaces embargo, rights, and overflow exceptions', async () => {
  const triageBom: CampaignBomV1 = {
    schema: CAMPAIGN_BOM_FORMAT,
    version: 1,
    id: 'launch-triage',
    name: 'Launch Exception Triage',
    schedule: {
      embargoUntil: '2026-12-10T12:00:00Z',
    },
    fields: [
      { id: 'headline', label: 'Headline', type: 'text', required: true, maxLength: 32 },
      { id: 'ctaUrl', label: 'CTA URL', type: 'url', required: true },
      { id: 'heroAsset', label: 'Hero Asset', type: 'asset' },
    ],
    steps: [
      {
        id: 'card',
        name: 'Launch Card',
        role: 'deliverable',
        toolId: 'social-card',
        format: 'png',
        bindings: [
          { input: 'headline', from: { $field: 'headline' } },
          { input: 'photo', from: { $field: 'heroAsset' } },
        ],
      },
    ],
  };

  const rows = [
    {
      id: 'clean-row',
      headline: 'Clean Approved Launch',
      ctaUrl: 'https://suse.example/clean',
      heroAsset: 'inst/licensed-photo',
      publishAt: '2026-12-12T10:00:00Z',
    },
    {
      id: 'embargo-row',
      headline: 'Too Early Post',
      ctaUrl: 'https://suse.example/early',
      heroAsset: 'inst/licensed-photo',
      publishAt: '2026-12-09T08:00:00Z',
    },
    {
      id: 'rights-row',
      headline: 'Expired Stock Photo',
      ctaUrl: 'https://suse.example/rights',
      heroAsset: 'inst/expiring-photo',
      publishAt: '2026-12-20T10:00:00Z',
    },
    {
      id: 'overflow-row',
      headline: 'This Headline Exceeds Thirty Two Characters By Far And Needs Review',
      ctaUrl: 'https://suse.example/overflow',
      heroAsset: 'inst/licensed-photo',
      publishAt: '2026-12-14T10:00:00Z',
    },
  ];

  const assetRights = {
    'inst/licensed-photo': {
      validFrom: '2026-01-01T00:00:00Z',
      validUntil: '2027-06-01T00:00:00Z',
      label: 'Perpetual Brand Shot',
    },
    'inst/expiring-photo': {
      validFrom: '2026-01-01T00:00:00Z',
      validUntil: '2026-12-15T00:00:00Z',
      label: 'Contractor Event Shot',
    },
  };

  const node = new Lolly();
  const reportCtx = makeExecuteContext({
    resource: 'bom',
    operation: 'exceptionTriage',
    bom: triageBom,
    rows,
    assetRights,
    onlyExceptions: false,
  });

  const [reportItems] = await node.execute.call(reportCtx);
  const report = reportItems?.[0]?.json;
  assert.ok(report);
  assert.equal(report.totalCells, 4);
  assert.equal(report.cleanCount, 1);
  assert.equal(report.exceptionCount, 3);

  const cleanCells = Array.isArray(report.cleanCells) ? report.cleanCells : [];
  assert.equal(cleanCells.length, 1);
  const cleanFirst = cleanCells[0];
  assert.ok(isPlainRecord(cleanFirst));
  assert.equal(cleanFirst.rowId, 'clean-row');
  assert.equal(cleanFirst.requiresHumanReview, false);

  const exceptions = Array.isArray(report.exceptions) ? report.exceptions : [];
  assert.equal(exceptions.length, 3);
  const codesByRow = new Map<string, string[]>();
  for (const exc of exceptions) {
    if (!isPlainRecord(exc) || typeof exc.rowId !== 'string') continue;
    const findings = Array.isArray(exc.findings) ? exc.findings : [];
    const codes: string[] = [];
    for (const f of findings) {
      if (isPlainRecord(f) && typeof f.code === 'string') {
        codes.push(f.code);
      }
    }
    codesByRow.set(exc.rowId, codes);
  }

  assert.deepEqual(codesByRow.get('embargo-row'), ['schedule.before-embargo']);
  assert.deepEqual(codesByRow.get('rights-row'), ['schedule.rights-expired']);
  assert.deepEqual(codesByRow.get('overflow-row'), ['copy.max-length-overflow']);

  // Also verify onlyExceptions: true emits strictly the 3 exception items for Slack/CMP routing
  const filteredCtx = makeExecuteContext({
    resource: 'bom',
    operation: 'exceptionTriage',
    bom: triageBom,
    rows,
    assetRights,
    onlyExceptions: true,
  });
  const [filteredItems] = await node.execute.call(filteredCtx);
  assert.equal(filteredItems?.length, 3);
});

test('Lolly bom.calendarIcs emits valid RFC-5545 VCALENDAR text and schedule.ics binary', async () => {
  const node = new Lolly();
  const ctx = makeExecuteContext({
    resource: 'bom',
    operation: 'calendarIcs',
    bom: SAMPLE_BOM,
    rows: [
      {
        id: 'announce',
        headline: 'SUSE Linux Micro 6.2',
        ctaUrl: 'https://suse.example/micro',
        publishAt: '2026-12-18T14:30:00Z',
      },
    ],
    calendarName: 'SUSE Launch Calendar',
    attachBinary: true,
    binaryPropertyName: 'data',
  });

  const [items] = await node.execute.call(ctx);
  const out = items?.[0];
  assert.ok(out);
  assert.equal(out.json.events, 4);
  assert.equal(typeof out.json.ics, 'string');
  const icsText = String(out.json.ics);
  assert.ok(icsText.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(icsText.includes('X-WR-CALNAME:SUSE Launch Calendar'));
  assert.ok(icsText.includes('BEGIN:VEVENT'));
  assert.ok(icsText.includes('DTSTART:20261218T143000Z'));
  assert.ok(icsText.trimEnd().endsWith('END:VCALENDAR'));

  const binary = out.binary?.data;
  assert.ok(binary);
  assert.equal(binary.fileName, 'schedule.ics');
  assert.ok(binary.mimeType.startsWith('text/calendar'));
  assert.equal(Buffer.from(binary.data, 'base64').toString('utf8'), icsText);
});

test('Lolly workCampaign and workDelivery call governed Lolly Work endpoints with Idempotency-Key', async () => {
  const calls: RecordedHttpCall[] = [];
  const mockFetch: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? 'GET',
      headers: normalizeFetchHeaders(init),
      bodyText: typeof init?.body === 'string' ? init.body : '',
    });

    if (url.endsWith('/api/v1/campaigns')) {
      return new Response(JSON.stringify({ id: 'camp-42', state: 'draft' }), {
        status: 201,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url.endsWith('/api/v1/campaigns/camp-42/approvals')) {
      return new Response(
        JSON.stringify({ campaignId: 'camp-42', approvalId: 'appr-9', status: 'approved' }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }
    if (url.endsWith('/api/v1/renders')) {
      return new Response(
        JSON.stringify({ id: 'rnd-101', state: 'queued', statusUrl: '/api/v1/renders/rnd-101' }),
        { status: 202, headers: { 'content-type': 'application/json' } },
      );
    }
    if (url.endsWith('/api/v1/renders/rnd-101/deliveries')) {
      return new Response(
        JSON.stringify({
          id: 'dlv-77',
          renderId: 'rnd-101',
          destinationId: 'dest-s3-brand',
          state: 'completed',
        }),
        { status: 201, headers: { 'content-type': 'application/json' } },
      );
    }
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };

  const node = new Lolly({ fetchImpl: mockFetch });

  // 1. workCampaign.createCampaign
  const [campItems] = await node.execute.call(
    makeExecuteContext({
      resource: 'workCampaign',
      operation: 'createCampaign',
      campaignBody: { name: 'Q1 Launch', bomId: 'susecon-launch' },
      idempotencyKey: 'idem-camp-1',
    }),
  );
  assert.equal(campItems?.[0]?.json.id, 'camp-42');

  // 2. workCampaign.approveCampaignSlice
  const [apprItems] = await node.execute.call(
    makeExecuteContext({
      resource: 'workCampaign',
      operation: 'approveCampaignSlice',
      campaignId: 'camp-42',
      approvalBody: { locale: 'de-DE', note: 'Regional lead signed off' },
      idempotencyKey: 'idem-appr-1',
    }),
  );
  assert.equal(apprItems?.[0]?.json.approvalId, 'appr-9');

  // 3. workCampaign.createRender with Idempotency-Key
  const [renderItems] = await node.execute.call(
    makeExecuteContext({
      resource: 'workCampaign',
      operation: 'createRender',
      renderBody: { toolId: 'social-card', format: 'png', values: { headline: 'Shipped' } },
      idempotencyKey: 'idem-rnd-101',
    }),
  );
  assert.equal(renderItems?.[0]?.json.id, 'rnd-101');

  // 4. workDelivery.deliverRender
  const [delivItems] = await node.execute.call(
    makeExecuteContext({
      resource: 'workDelivery',
      operation: 'deliverRender',
      renderId: 'rnd-101',
      deliveryBody: { destinationId: 'dest-s3-brand', name: 'social-card.png', format: 'png' },
      idempotencyKey: 'idem-dlv-77',
    }),
  );
  assert.equal(delivItems?.[0]?.json.id, 'dlv-77');
  assert.equal(delivItems?.[0]?.json.state, 'completed');

  assert.equal(calls.length, 4);
  assert.equal(calls[2]?.url, 'https://work.lolly.example/api/v1/renders');
  assert.equal(calls[2]?.headers['idempotency-key'], 'idem-rnd-101');
  assert.equal(calls[2]?.headers.authorization, 'Bearer test-work-tok');
  assert.equal(calls[3]?.url, 'https://work.lolly.example/api/v1/renders/rnd-101/deliveries');
  assert.equal(calls[3]?.headers['idempotency-key'], 'idem-dlv-77');
});

test('LollyTrigger verifies HMAC-SHA256, deduplicates delivery IDs, downloads byte-verified output, and rejects tampering or replays', async () => {
  const fixedNowMs = 1_765_015_200_000;
  const secret = 'test-hook-key';
  const expectedSha = sha256HexBytes(PNG_1X1_BYTES);
  const downloadCalls: RecordedHttpCall[] = [];

  const mockFetch: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    downloadCalls.push({
      url,
      method: init?.method ?? 'GET',
      headers: normalizeFetchHeaders(init),
      bodyText: '',
    });
    return new Response(PNG_1X1_BYTES, {
      status: 200,
      headers: { 'content-type': 'image/png' },
    });
  };

  const trigger = new LollyTrigger({
    fetchImpl: mockFetch,
    now: () => fixedNowMs,
  });

  const callbackPayload = {
    renderId: 'rnd-900',
    state: 'succeeded',
    statusUrl: 'https://work.lolly.example/api/v1/renders/rnd-900',
    outputUrl: 'https://work.lolly.example/api/v1/renders/rnd-900/output/default',
    outputSha256: expectedSha,
    outputToken: 'scoped-render-token-1',
    deliveryId: 'dlv-cb-1',
  };
  const rawBody = JSON.stringify(callbackPayload);
  const ts = String(fixedNowMs - 5_000);
  const validSig = signLollyWebhookPayload(rawBody, secret, ts);

  // 1. Valid signed callback + byte-verified output download
  const firstHook = makeWebhookContext({
    rawBody,
    headers: {
      'x-lolly-timestamp': ts,
      'x-lolly-signature': validSig,
      'x-lolly-delivery-id': 'dlv-cb-1',
    },
    params: {
      events: ['render'],
      downloadOutput: true,
      binaryPropertyName: 'data',
    },
  });

  const firstRes = await trigger.webhook.call(firstHook.ctx);
  assert.equal(firstHook.getStatus(), 200);
  const emitted = firstRes.workflowData?.[0]?.[0];
  assert.ok(emitted, 'valid signed webhook must emit workflow item');
  assert.equal(emitted.json.renderId, 'rnd-900');
  assert.ok(isPlainRecord(emitted.json._lollyWebhook));
  assert.equal(emitted.json._lollyWebhook.eventKind, 'render');
  assert.equal(emitted.json._lollyWebhook.verifiedSha256, expectedSha);
  assert.equal(downloadCalls.length, 1);
  assert.equal(downloadCalls[0]?.headers['x-lw-render-token'], 'scoped-render-token-1');
  assert.deepEqual(Buffer.from(emitted.binary?.data?.data ?? '', 'base64'), PNG_1X1_BYTES);

  // 2. Duplicate delivery-id is acknowledged without re-triggering workflowData
  const duplicateHook = makeWebhookContext({
    rawBody,
    headers: {
      'x-lolly-timestamp': ts,
      'x-lolly-signature': validSig,
      'x-lolly-delivery-id': 'dlv-cb-1',
    },
    params: {
      events: ['render'],
      downloadOutput: true,
    },
  });
  const duplicateRes = await trigger.webhook.call(duplicateHook.ctx);
  assert.equal(duplicateRes.workflowData, undefined);
  assert.ok(isPlainRecord(duplicateRes.webhookResponse));
  assert.equal(duplicateRes.webhookResponse.deduplicated, true);
  assert.equal(downloadCalls.length, 1, 'deduplicated retry must not re-download output');

  // 3. Tampered body is rejected with 401
  const tamperedBody = JSON.stringify({ ...callbackPayload, renderId: 'rnd-evil', deliveryId: 'dlv-cb-2' });
  const tamperedHook = makeWebhookContext({
    rawBody: tamperedBody,
    headers: {
      'x-lolly-timestamp': ts,
      'x-lolly-signature': validSig,
      'x-lolly-delivery-id': 'dlv-cb-2',
    },
  });
  const tamperedRes = await trigger.webhook.call(tamperedHook.ctx);
  assert.equal(tamperedHook.getStatus(), 401);
  assert.equal(tamperedRes.workflowData, undefined);
  assert.equal(tamperedHook.getJsonBody()?.error, 'signature-mismatch');

  // 4. Expired timestamp replay is rejected with 401
  const expiredTs = String(fixedNowMs - 600_000);
  const expiredSig = signLollyWebhookPayload(rawBody, secret, expiredTs);
  const expiredHook = makeWebhookContext({
    rawBody,
    headers: {
      'x-lolly-timestamp': expiredTs,
      'x-lolly-signature': expiredSig,
      'x-lolly-delivery-id': 'dlv-cb-3',
    },
    params: {
      toleranceSeconds: 300,
    },
  });
  const expiredRes = await trigger.webhook.call(expiredHook.ctx);
  assert.equal(expiredHook.getStatus(), 401);
  assert.equal(expiredRes.workflowData, undefined);
  assert.equal(expiredHook.getJsonBody()?.error, 'timestamp-expired');

  // 5. Output SHA-256 mismatch is rejected with 422 and never enters workflowData
  const badShaPayload = {
    ...callbackPayload,
    outputSha256: 'f'.repeat(64),
    deliveryId: 'dlv-cb-bad-sha',
  };
  const badShaBody = JSON.stringify(badShaPayload);
  const badShaSig = signLollyWebhookPayload(badShaBody, secret, ts);
  const badShaHook = makeWebhookContext({
    rawBody: badShaBody,
    headers: {
      'x-lolly-timestamp': ts,
      'x-lolly-signature': badShaSig,
      'x-lolly-delivery-id': 'dlv-cb-bad-sha',
    },
    params: {
      downloadOutput: true,
    },
  });
  const badShaRes = await trigger.webhook.call(badShaHook.ctx);
  assert.equal(badShaHook.getStatus(), 422);
  assert.equal(badShaRes.workflowData, undefined);
  assert.equal(badShaHook.getJsonBody()?.error, 'output-verification-failed');
});

test('Lolly covers remaining Work operations, MCP lolly_check triage, and automation-job webhook tokens', async () => {
  const calls: RecordedHttpCall[] = [];
  const sampleIcs = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n';
  const mockFetch: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? 'GET',
      headers: normalizeFetchHeaders(init),
      bodyText: typeof init?.body === 'string' ? init.body : '',
    });

    if (url.endsWith('/api/mcp')) {
      return new Response(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 'check-1',
          result: {
            content: [],
            structuredContent: {
              exitCode: 4,
              findings: [
                {
                  code: 'verify.text-overflow',
                  tone: 'error',
                  message: 'Headline box overflows artboard frame by 14px.',
                },
              ],
            },
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      );
    }
    if (url.endsWith('/api/v1/campaigns/camp-42')) {
      return new Response(JSON.stringify({ id: 'camp-42', state: 'active' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url.endsWith('/api/v1/campaigns/camp-42/calendar.ics')) {
      return new Response(sampleIcs, {
        status: 200,
        headers: { 'content-type': 'text/calendar; charset=utf-8' },
      });
    }
    if (url.endsWith('/api/v1/renders/rnd-202')) {
      return new Response(JSON.stringify({ id: 'rnd-202', state: 'succeeded' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url.endsWith('/api/v1/renders/rnd-202/output/default')) {
      return new Response(PNG_1X1_BYTES, {
        status: 200,
        headers: { 'content-type': 'image/png' },
      });
    }
    if (url.endsWith('/api/v1/render-batches')) {
      return new Response(JSON.stringify({ id: 'batch-1', state: 'running' }), {
        status: 202,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url.endsWith('/api/v1/render-batches/batch-1')) {
      return new Response(JSON.stringify({ id: 'batch-1', state: 'succeeded' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url.endsWith('/api/v1/campaigns/camp-42/deliveries')) {
      return new Response(JSON.stringify({ id: 'dlv-camp-1', state: 'completed' }), {
        status: 201,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url.endsWith('/api/v1/deliveries/dlv-camp-1')) {
      return new Response(JSON.stringify({ id: 'dlv-camp-1', state: 'failed' }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url.endsWith('/api/v1/deliveries/dlv-camp-1/retry')) {
      return new Response(JSON.stringify({ id: 'dlv-camp-1', state: 'pending' }), {
        status: 202,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url.endsWith('/api/v1/jobs/job-55/result')) {
      return new Response(PNG_1X1_BYTES, {
        status: 200,
        headers: { 'content-type': 'image/png' },
      });
    }
    return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
  };

  const node = new Lolly({ fetchImpl: mockFetch });

  // MCP lolly_check integration in exceptionTriage
  const [mcpTriage] = await node.execute.call(
    makeExecuteContext({
      resource: 'bom',
      operation: 'exceptionTriage',
      bom: {
        schema: CAMPAIGN_BOM_FORMAT,
        version: 1,
        id: 'mcp-triage',
        name: 'MCP Layout Triage',
        fields: [{ id: 'headline', label: 'Headline', type: 'text', required: true }],
        steps: [
          {
            id: 'card',
            name: 'Card',
            role: 'deliverable',
            toolId: 'design',
            format: 'png',
            bindings: [{ input: 'headline', from: { $field: 'headline' } }],
          },
        ],
      },
      rows: [{ id: 'r1', headline: 'Check Geometry' }],
      runMcpCheck: true,
      onlyExceptions: true,
    }),
  );
  assert.equal(mcpTriage?.length, 1);
  assert.equal(mcpTriage?.[0]?.json.status, 'error');

  // Remaining Work Campaign & Delivery operations
  const [gotCamp] = await node.execute.call(
    makeExecuteContext({ resource: 'workCampaign', operation: 'getCampaign', campaignId: 'camp-42' }),
  );
  assert.equal(gotCamp?.[0]?.json.state, 'active');

  const [campCal] = await node.execute.call(
    makeExecuteContext({
      resource: 'workCampaign',
      operation: 'getCampaignCalendarIcs',
      campaignId: 'camp-42',
      attachBinary: true,
    }),
  );
  assert.equal(campCal?.[0]?.binary?.data?.fileName, 'schedule.ics');

  const [gotRender] = await node.execute.call(
    makeExecuteContext({
      resource: 'workCampaign',
      operation: 'getRender',
      renderId: 'rnd-202',
      downloadOutput: true,
    }),
  );
  assert.equal(gotRender?.[0]?.binary?.data?.mimeType, 'image/png');

  const [createdBatch] = await node.execute.call(
    makeExecuteContext({
      resource: 'workCampaign',
      operation: 'createBatch',
      batchBody: { toolId: 'social-card', format: 'png', rows: [{ headline: 'A' }] },
    }),
  );
  assert.equal(createdBatch?.[0]?.json.id, 'batch-1');

  const [gotBatch] = await node.execute.call(
    makeExecuteContext({ resource: 'workCampaign', operation: 'getBatch', batchId: 'batch-1' }),
  );
  assert.equal(gotBatch?.[0]?.json.state, 'succeeded');

  const [campDeliv] = await node.execute.call(
    makeExecuteContext({
      resource: 'workDelivery',
      operation: 'deliverCampaign',
      campaignId: 'camp-42',
      deliveryBody: { destinationId: 'dest-1' },
    }),
  );
  assert.equal(campDeliv?.[0]?.json.id, 'dlv-camp-1');

  const [gotDeliv] = await node.execute.call(
    makeExecuteContext({ resource: 'workDelivery', operation: 'getDelivery', deliveryId: 'dlv-camp-1' }),
  );
  assert.equal(gotDeliv?.[0]?.json.state, 'failed');

  const [retriedDeliv] = await node.execute.call(
    makeExecuteContext({
      resource: 'workDelivery',
      operation: 'retryDelivery',
      deliveryId: 'dlv-camp-1',
    }),
  );
  assert.equal(retriedDeliv?.[0]?.json.state, 'pending');

  // Automation job callback with x-lw-job-token + event filtering
  const nowMs = 1_765_020_000_000;
  const trigger = new LollyTrigger({ fetchImpl: mockFetch, now: () => nowMs });
  const jobBody = JSON.stringify({
    jobId: 'job-55',
    state: 'done',
    resultUrl: '/api/v1/jobs/job-55/result',
    resultToken: 'job-tok-55',
    deliveryId: 'dlv-job-55',
  });
  const ts = String(nowMs);
  const sig = signLollyWebhookPayload(jobBody, 'test-hook-key', ts);

  const jobHook = makeWebhookContext({
    rawBody: jobBody,
    headers: {
      'x-lolly-timestamp': ts,
      'x-lolly-signature': sig,
      'x-lolly-delivery-id': 'dlv-job-55',
    },
    params: {
      events: ['automation-job'],
      downloadOutput: true,
    },
  });
  const jobRes = await trigger.webhook.call(jobHook.ctx);
  assert.equal(jobRes.workflowData?.[0]?.[0]?.json.jobId, 'job-55');
  const lastCall = calls[calls.length - 1];
  assert.equal(lastCall?.headers['x-lw-job-token'], 'job-tok-55');
});

test('pack-n8n-nodes.ts bundles self-contained dist modules and gitignores dist/', async () => {
  const packScript = join(REPO_ROOT, 'scripts', 'pack-n8n-nodes.ts');
  execFileSync(process.execPath, [packScript], { cwd: REPO_ROOT, encoding: 'utf8' });

  const distDir = join(PKG_ROOT, 'dist');
  const expectedOutputs = [
    join(distDir, 'index.js'),
    join(distDir, 'credentials', 'LollyApi.credentials.js'),
    join(distDir, 'nodes', 'Lolly', 'Lolly.node.js'),
    join(distDir, 'nodes', 'Lolly', 'lolly.svg'),
    join(distDir, 'nodes', 'LollyTrigger', 'LollyTrigger.node.js'),
    join(distDir, 'nodes', 'LollyTrigger', 'lolly.svg'),
  ];

  for (const outPath of expectedOutputs) {
    assert.equal(existsSync(outPath), true, `Expected bundled file at ${outPath}`);
  }

  // Confirm git ignores packages/n8n-nodes-lolly/dist
  const ignoredOut = execFileSync(
    'git',
    ['check-ignore', 'packages/n8n-nodes-lolly/dist'],
    { cwd: REPO_ROOT, encoding: 'utf8' },
  ).trim();
  assert.equal(ignoredOut, 'packages/n8n-nodes-lolly/dist');

  // Dynamically load the bundled Lolly node from dist/ and run offline BOM preview
  const builtNodeUrl = new URL('../dist/nodes/Lolly/Lolly.node.js', import.meta.url).href;
  const loadedModule: unknown = await import(builtNodeUrl);
  assert.ok(isPlainRecord(loadedModule));
  const BundledLolly = loadedModule.Lolly as typeof Lolly;
  assert.equal(typeof BundledLolly, 'function');

  const bundledInstance = new BundledLolly();
  const [bundledItems] = await bundledInstance.execute.call(
    makeExecuteContext({
      resource: 'bom',
      operation: 'preview',
      executionMode: 'offline',
      bom: SAMPLE_BOM,
      rows: [{ id: 'bundle-row', headline: 'Bundled Check', ctaUrl: 'https://lolly.tools' }],
    }),
  );
  assert.equal(bundledItems?.[0]?.json.bomId, 'susecon-launch');
});

test('a callback output on another host is fetched without the Work API token', async () => {
  const seen: Array<{ url: string; authorization: string | null }> = [];
  const fetchImpl = (async (url: string, init?: RequestInit) => {
    seen.push({ url, authorization: new Headers(init?.headers).get('authorization') });
    return new Response('bytes', { headers: { 'content-type': 'image/png' } });
  }) as unknown as typeof fetch;
  const opts = { fetchImpl, workBaseUrl: 'https://work.lolly.example/base', workApiToken: 'work-token' };
  for (const outputUrl of [
    '/api/v1/renders/a/output/default', 'https://work.lolly.example/api/v1/renders/a/output/default',
    'https://bucket.example/a.png', 'http://work.lolly.example/a.png', 'https://work.lolly.example.evil.example/a.png',
  ]) await downloadVerifiedWebhookOutput({ outputUrl }, opts);
  assert.deepEqual(seen.map(call => call.authorization), ['Bearer work-token', 'Bearer work-token', null, null, null]);
  await downloadVerifiedWebhookOutput({ outputUrl: 'https://work.lolly.example/a.png' }, { fetchImpl, workApiToken: 'work-token' });
  assert.equal(seen.at(-1)!.authorization, null, 'without a Work address there is no host to trust');
});

// SPDX-License-Identifier: MPL-2.0
/**
 * Signed POST webhook trigger node for Lolly Work callbacks and notification events.
 * Verifies x-lolly-timestamp and x-lolly-signature, deduplicates x-lolly-delivery-id
 * retries in a bounded ring buffer, filters event families, and optionally downloads
 * byte-verified output assets with x-lw-render-token or x-lw-job-token.
 */

import {
  buildBinaryData,
  classifyLollyWebhookEvent,
  DEFAULT_DEDUP_CAPACITY,
  DEFAULT_WEBHOOK_TOLERANCE_SECONDS,
  DeliveryDeduplicator,
  downloadVerifiedWebhookOutput,
  isPlainRecord,
  readCredentials,
  toDataObject,
  verifyLollyWebhookSignature,
} from '../../client.ts';
import type {
  IBinaryData,
  IDataObject,
  INodeExecutionData,
  INodeType,
  INodeTypeDescription,
  IWebhookFunctions,
  IWebhookResponseData,
} from '../../n8n-types.ts';

export interface LollyTriggerOptions {
  fetchImpl?: typeof fetch;
  now?: () => number;
  dedupCapacity?: number;
}

function respondWithStatus(
  ctx: IWebhookFunctions,
  statusCode: number,
  body: IDataObject,
): IWebhookResponseData {
  const res = ctx.getResponseObject();
  res.statusCode = statusCode;
  if (typeof res.status === 'function') {
    const responder = res.status(statusCode);
    if (typeof responder.json === 'function') {
      responder.json(body);
      return { noWebhookResponse: true };
    }
  }
  return { webhookResponse: body };
}

async function prepareWebhookBinary(
  ctx: IWebhookFunctions,
  bytes: Uint8Array,
  mimeType: string,
  fileName: string,
): Promise<IBinaryData> {
  if (ctx.helpers?.prepareBinaryData) {
    return ctx.helpers.prepareBinaryData(Buffer.from(bytes), fileName, mimeType);
  }
  return buildBinaryData(bytes, mimeType, fileName);
}

function readRawRequestPayload(ctx: IWebhookFunctions): {
  rawBody: string | Uint8Array;
  parsedBody: Record<string, unknown>;
} {
  const req = ctx.getRequestObject();
  if (req.rawBody !== undefined) {
    const rawText =
      typeof req.rawBody === 'string'
        ? req.rawBody
        : Buffer.from(req.rawBody).toString('utf8');
    let parsed: Record<string, unknown> = {};
    if (rawText.trim()) {
      const jsonVal: unknown = JSON.parse(rawText);
      if (isPlainRecord(jsonVal)) parsed = jsonVal;
    }
    return { rawBody: req.rawBody, parsedBody: parsed };
  }

  const bodyData = ctx.getBodyData();
  const fallbackRaw = JSON.stringify(bodyData);
  return { rawBody: fallbackRaw, parsedBody: { ...bodyData } };
}

export class LollyTrigger implements INodeType {
  webhook: (this: IWebhookFunctions) => Promise<IWebhookResponseData>;

  constructor(options?: LollyTriggerOptions) {
    const injectedFetch = options?.fetchImpl;
    const nowFn = options?.now ?? Date.now;
    const deduplicator = new DeliveryDeduplicator(
      options?.dedupCapacity ?? DEFAULT_DEDUP_CAPACITY,
    );

    this.webhook = async function webhookLollyTrigger(
      this: IWebhookFunctions,
    ): Promise<IWebhookResponseData> {
      return runLollyWebhook(this, {
        fetchImpl: injectedFetch,
        nowFn,
        deduplicator,
      });
    };
  }

  description: INodeTypeDescription = {
    displayName: 'Lolly Trigger',
    name: 'lollyTrigger',
    icon: 'file:lolly.svg',
    group: ['trigger'],
    version: 1,
    description:
      'Receive HMAC-SHA256 signed callbacks and event notifications from Lolly Work with replay protection, delivery deduplication, and byte-verified output download.',
    defaults: {
      name: 'Lolly Trigger',
      color: '#008657',
    },
    inputs: [],
    outputs: ['main'],
    credentials: [
      {
        name: 'lollyApi',
        required: true,
      },
    ],
    webhooks: [
      {
        name: 'default',
        httpMethod: 'POST',
        responseMode: 'onReceived',
        path: '={{$parameter["path"]}}',
      },
    ],
    properties: [
      {
        displayName: 'Webhook Path',
        name: 'path',
        type: 'string',
        default: 'lolly-webhook',
        required: true,
        description: 'Relative webhook route segment exposed by n8n for Lolly Work callbacks.',
      },
      {
        displayName: 'Events',
        name: 'events',
        type: 'multiOptions',
        options: [
          {
            name: 'All Events (*)',
            value: '*',
            description: 'Trigger on every signed Lolly Work callback or notification.',
          },
          {
            name: 'Render',
            value: 'render',
            description: 'Durable render completion and failure callbacks.',
          },
          {
            name: 'Render Batch',
            value: 'render-batch',
            description: 'Render batch completion callbacks with manifest and archive URLs.',
          },
          {
            name: 'Automation Job',
            value: 'automation-job',
            description: 'Durable automation job callbacks.',
          },
          {
            name: 'Campaign',
            value: 'campaign',
            description: 'Campaign approval, schedule, and slice events.',
          },
        ],
        default: ['*'],
        description: 'Event families allowed to start the workflow.',
      },
      {
        displayName: 'Replay Window Tolerance (Seconds)',
        name: 'toleranceSeconds',
        type: 'number',
        default: DEFAULT_WEBHOOK_TOLERANCE_SECONDS,
        typeOptions: {
          minValue: 1,
          maxValue: 3600,
        },
        description: 'Maximum clock skew and replay age accepted on x-lolly-timestamp.',
      },
      {
        displayName: 'Deduplicate Retried Deliveries',
        name: 'deduplicateDeliveries',
        type: 'boolean',
        default: true,
        description:
          'Drop duplicate callbacks carrying an already-acknowledged x-lolly-delivery-id.',
      },
      {
        displayName: 'Download Verified Output',
        name: 'downloadOutput',
        type: 'boolean',
        default: false,
        description:
          'Automatically fetch outputUrl or resultUrl with x-lw-render-token or x-lw-job-token and verify SHA-256 against outputSha256.',
      },
      {
        displayName: 'Binary Property',
        name: 'binaryPropertyName',
        type: 'string',
        default: 'data',
        displayOptions: {
          show: {
            downloadOutput: [true],
          },
        },
        description: 'Binary property used when Download Verified Output is enabled.',
      },
    ],
  };
}

async function runLollyWebhook(
  ctx: IWebhookFunctions,
  deps: {
    fetchImpl: typeof fetch | undefined;
    nowFn: () => number;
    deduplicator: DeliveryDeduplicator;
  },
): Promise<IWebhookResponseData> {
  const rawCreds = await ctx.getCredentials('lollyApi');
  const creds = readCredentials(rawCreds);

  let rawBody: string | Uint8Array;
  let parsedBody: Record<string, unknown>;
  try {
    const extracted = readRawRequestPayload(ctx);
    rawBody = extracted.rawBody;
    parsedBody = extracted.parsedBody;
  } catch {
    return respondWithStatus(ctx, 400, {
      ok: false,
      error: 'invalid-json-body',
    });
  }

  const rawTolerance = ctx.getNodeParameter(
    'toleranceSeconds',
    DEFAULT_WEBHOOK_TOLERANCE_SECONDS,
  );
  const toleranceSeconds =
    typeof rawTolerance === 'number' && Number.isFinite(rawTolerance)
      ? rawTolerance
      : DEFAULT_WEBHOOK_TOLERANCE_SECONDS;

  const verification = verifyLollyWebhookSignature({
    rawBody,
    headers: ctx.getHeaderData(),
    secret: creds.webhookSecret,
    toleranceSeconds,
    nowMs: deps.nowFn(),
  });

  if (!verification.valid) {
    return respondWithStatus(ctx, 401, {
      ok: false,
      error: verification.reason,
      ...(verification.deliveryId ? { deliveryId: verification.deliveryId } : {}),
    });
  }

  const effectiveDeliveryId =
    verification.deliveryId ??
    (typeof parsedBody.deliveryId === 'string' && parsedBody.deliveryId.trim()
      ? parsedBody.deliveryId.trim()
      : undefined);

  const shouldDedup = ctx.getNodeParameter('deduplicateDeliveries', true) !== false;
  if (shouldDedup && effectiveDeliveryId) {
    if (deps.deduplicator.seenOrRecord(effectiveDeliveryId)) {
      return {
        webhookResponse: {
          ok: true,
          deduplicated: true,
          deliveryId: effectiveDeliveryId,
        },
      };
    }
  }

  const classification = classifyLollyWebhookEvent(parsedBody);
  const rawEvents = ctx.getNodeParameter('events', ['*']);
  const allowedEvents = Array.isArray(rawEvents)
    ? rawEvents.filter((e): e is string => typeof e === 'string')
    : ['*'];

  const matchesFilter =
    allowedEvents.includes('*') ||
    allowedEvents.includes(classification.kind) ||
    allowedEvents.includes(classification.eventName);

  if (!matchesFilter) {
    return {
      webhookResponse: {
        ok: true,
        filtered: true,
        eventKind: classification.kind,
      },
    };
  }

  const downloadOutput = ctx.getNodeParameter('downloadOutput', false) === true;
  let binaryMap: Record<string, IBinaryData> | undefined;
  let verifiedSha256: string | undefined;

  if (downloadOutput) {
    try {
      const downloaded = await downloadVerifiedWebhookOutput(parsedBody, {
        ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}),
        workBaseUrl: creds.workBaseUrl,
        workApiToken: creds.workApiToken,
      });
      if (downloaded) {
        const rawProp = ctx.getNodeParameter('binaryPropertyName', 'data');
        const binaryProp = typeof rawProp === 'string' && rawProp.trim() ? rawProp.trim() : 'data';
        verifiedSha256 = downloaded.sha256;
        binaryMap = {
          [binaryProp]: await prepareWebhookBinary(
            ctx,
            downloaded.bytes,
            downloaded.mimeType,
            downloaded.fileName,
          ),
        };
      }
    } catch (err) {
      return respondWithStatus(ctx, 422, {
        ok: false,
        error: 'output-verification-failed',
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const item: INodeExecutionData = {
    json: toDataObject({
      ...parsedBody,
      _lollyWebhook: {
        eventKind: classification.kind,
        eventName: classification.eventName,
        ...(classification.subjectId ? { subjectId: classification.subjectId } : {}),
        ...(classification.state ? { state: classification.state } : {}),
        ...(effectiveDeliveryId ? { deliveryId: effectiveDeliveryId } : {}),
        timestampMs: verification.timestampMs,
        ...(verifiedSha256 ? { verifiedSha256 } : {}),
      },
    }),
    ...(binaryMap ? { binary: binaryMap } : {}),
  };

  return {
    workflowData: [[item]],
    webhookResponse: {
      ok: true,
      received: true,
      eventKind: classification.kind,
      ...(effectiveDeliveryId ? { deliveryId: effectiveDeliveryId } : {}),
    },
  };
}

// SPDX-License-Identifier: MPL-2.0
/**
 * Node-side tabular connector transport for CLI, MCP, and automation shells.
 *
 * Enforces an explicit HTTPS host allowlist (`sheets.googleapis.com`, `api.airtable.com`),
 * refuses HTTP redirects, caps responses at 10 MiB, gates local CSV/XLSX reads behind
 * `allowLocalFiles === true`, and supports an injectable `transport` for offline tests.
 */

import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  buildAirtableReadRequest,
  buildAirtableWritebackRequests,
  buildGoogleSheetsReadRequest,
  buildGoogleSheetsWritebackRequest,
  buildTabularSnapshotFromAirtableRecords,
  buildTabularSnapshotFromCsv,
  buildTabularSnapshotFromXlsx,
  parseAirtableRecordsPage,
  parseGoogleSheetsValuesResponse,
  type AirtableRecordV1,
  type TabularHttpRequest,
  type TabularSnapshotV1,
  type TabularWritebackUpdate,
} from '@lolly/engine';
import {
  parseDataSourceDescriptorV1,
  type DataSourceDescriptorV1,
  type DataSourceKindV1,
} from '@lolly-tools/core/campaign-bom-v1';

export const ALLOWED_TABULAR_CONNECTOR_HOSTS: ReadonlySet<string> = new Set([
  'sheets.googleapis.com',
  'api.airtable.com',
]);

export const TABULAR_MAX_RESPONSE_BYTES = 10 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 20_000;
const DEFAULT_MAX_AIRTABLE_PAGES = 50;

export interface TabularConnectorCredentials {
  googleApiKey?: string;
  googleAccessToken?: string;
  airtableToken?: string;
}

export type TabularHttpTransport = (
  req: TabularHttpRequest,
  signal: AbortSignal,
) => Promise<Response>;

export interface TabularConnectorNodeOptions {
  allowLocalFiles?: boolean;
  cwd?: string;
  csvText?: string;
  xlsxBytes?: Uint8Array;
  maxBytes?: number;
  maxPages?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  transport?: TabularHttpTransport;
}

export interface TabularWritebackResult {
  kind: DataSourceKindV1;
  updatedCount: number;
  requestsSent: number;
}

function redactSecrets(message: string, creds: TabularConnectorCredentials): string {
  let clean = message;
  for (const secret of [creds.googleApiKey, creds.googleAccessToken, creds.airtableToken]) {
    const trimmed = secret?.trim();
    if (trimmed && trimmed.length >= 4) {
      clean = clean.split(trimmed).join('[REDACTED]');
      clean = clean.split(encodeURIComponent(trimmed)).join('[REDACTED]');
    }
  }
  return clean;
}

export function assertAllowedTabularRequestUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Tabular connector request URL is malformed.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error(`Tabular connector refuses non-HTTPS protocol "${parsed.protocol}".`);
  }
  if (parsed.username || parsed.password || parsed.hash || parsed.port) {
    throw new Error('Tabular connector URL must not include credentials, ports, or fragments.');
  }
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_TABULAR_CONNECTOR_HOSTS.has(host)) {
    throw new Error(`Tabular connector refuses unlisted host "${host}".`);
  }
  return parsed;
}

const defaultFetchTransport: TabularHttpTransport = async (req, signal) =>
  fetch(req.url, {
    method: req.method,
    headers: req.headers,
    ...(req.body !== undefined ? { body: req.body } : {}),
    redirect: 'error',
    signal,
  });

async function readResponseBytesCapped(
  response: Response,
  maxBytes: number,
  signal: AbortSignal,
): Promise<Uint8Array> {
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > maxBytes) {
    try { await response.body?.cancel(); } catch { /* already closed */ }
    throw new Error(`Tabular connector response exceeds the ${maxBytes}-byte cap.`);
  }
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      signal.throwIfAborted();
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        throw new Error(`Tabular connector response exceeds the ${maxBytes}-byte cap.`);
      }
      chunks.push(value);
    }
  } catch (err) {
    void reader.cancel().catch(() => {});
    throw err;
  } finally {
    reader.releaseLock();
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

async function sendJsonRequest(
  req: TabularHttpRequest,
  creds: TabularConnectorCredentials,
  opts: TabularConnectorNodeOptions,
): Promise<unknown> {
  assertAllowedTabularRequestUrl(req.url);
  const maxBytes = opts.maxBytes ?? TABULAR_MAX_RESPONSE_BYTES;
  const controller = new AbortController();
  const onParentAbort = (): void => controller.abort(opts.signal?.reason);
  if (opts.signal?.aborted) onParentAbort();
  else opts.signal?.addEventListener('abort', onParentAbort, { once: true });
  const timer = setTimeout(
    () => controller.abort(new Error('Tabular connector request timed out.')),
    opts.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  );

  try {
    const transport = opts.transport ?? defaultFetchTransport;
    const response = await transport(req, controller.signal);
    if (response.redirected || (response.status >= 300 && response.status < 400)) {
      try { await response.body?.cancel(); } catch { /* ignore */ }
      throw new Error(`Tabular connector refuses HTTP redirect (${response.status}).`);
    }
    const bytes = await readResponseBytesCapped(response, maxBytes, controller.signal);
    const text = new TextDecoder('utf-8').decode(bytes);
    if (!response.ok) {
      const snippet = redactSecrets(text.slice(0, 240).replace(/\s+/g, ' ').trim(), creds);
      throw new Error(
        `Tabular connector HTTP ${response.status}${snippet ? `: ${snippet}` : '.'}`,
      );
    }
    try {
      return text.trim() ? JSON.parse(text) : {};
    } catch {
      throw new Error('Tabular connector returned malformed JSON.');
    }
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    throw new Error(redactSecrets(rawMsg, creds));
  } finally {
    clearTimeout(timer);
    opts.signal?.removeEventListener('abort', onParentAbort);
  }
}

async function readLocalSourceBytes(
  filePath: string,
  opts: TabularConnectorNodeOptions,
): Promise<Uint8Array> {
  if (opts.allowLocalFiles !== true) {
    throw new Error(
      'Local CSV/XLSX file loading is disabled unless allowLocalFiles is set to true.',
    );
  }
  const maxBytes = opts.maxBytes ?? TABULAR_MAX_RESPONSE_BYTES;
  const resolved = resolve(opts.cwd ?? process.cwd(), filePath);
  const info = await stat(resolved);
  if (!info.isFile()) {
    throw new Error(`Tabular source path "${filePath}" is not a regular file.`);
  }
  if (info.size > maxBytes) {
    throw new Error(`Tabular source file "${filePath}" exceeds the ${maxBytes}-byte cap.`);
  }
  return new Uint8Array(await readFile(resolved));
}

export async function fetchTabularSnapshotNode(
  rawDesc: DataSourceDescriptorV1,
  creds: TabularConnectorCredentials = {},
  opts: TabularConnectorNodeOptions = {},
): Promise<TabularSnapshotV1> {
  const desc = parseDataSourceDescriptorV1(rawDesc);

  if (desc.kind === 'csv') {
    if (opts.csvText !== undefined) {
      return buildTabularSnapshotFromCsv(opts.csvText, desc);
    }
    if (!desc.path) {
      throw new Error('CSV data source requires a path or inline csvText.');
    }
    const bytes = await readLocalSourceBytes(desc.path, opts);
    return buildTabularSnapshotFromCsv(new TextDecoder('utf-8').decode(bytes), desc);
  }

  if (desc.kind === 'xlsx') {
    if (opts.xlsxBytes !== undefined) {
      return buildTabularSnapshotFromXlsx(opts.xlsxBytes, desc);
    }
    if (!desc.path) {
      throw new Error('XLSX data source requires a path or inline xlsxBytes.');
    }
    const bytes = await readLocalSourceBytes(desc.path, opts);
    return buildTabularSnapshotFromXlsx(bytes, desc);
  }

  if (desc.kind === 'google-sheets') {
    const req = buildGoogleSheetsReadRequest(desc, {
      ...(creds.googleAccessToken ? { accessToken: creds.googleAccessToken } : {}),
      ...(creds.googleApiKey ? { apiKey: creds.googleApiKey } : {}),
    });
    const json = await sendJsonRequest(req, creds, opts);
    return parseGoogleSheetsValuesResponse(json, desc);
  }

  // desc.kind === 'airtable'
  const token = creds.airtableToken?.trim();
  if (!token) {
    throw new Error('Airtable data source requires an airtableToken credential.');
  }
  const maxPages = opts.maxPages ?? DEFAULT_MAX_AIRTABLE_PAGES;
  const allRecords: AirtableRecordV1[] = [];
  let offset: string | undefined;
  for (let pageIdx = 0; pageIdx < maxPages; pageIdx++) {
    const req = buildAirtableReadRequest(desc, { token }, offset ? { offset } : undefined);
    const json = await sendJsonRequest(req, creds, opts);
    const page = parseAirtableRecordsPage(json);
    allRecords.push(...page.records);
    if (!page.nextOffset) {
      offset = undefined;
      break;
    }
    offset = page.nextOffset;
    if (pageIdx === maxPages - 1) {
      throw new Error(`Airtable pagination exceeded ${maxPages} pages.`);
    }
  }
  return buildTabularSnapshotFromAirtableRecords(allRecords, desc);
}

export async function writebackTabularStatusNode(
  rawDesc: DataSourceDescriptorV1,
  snapshot: TabularSnapshotV1,
  updates: readonly TabularWritebackUpdate[],
  creds: TabularConnectorCredentials = {},
  opts: TabularConnectorNodeOptions = {},
): Promise<TabularWritebackResult> {
  const desc = parseDataSourceDescriptorV1(rawDesc);
  if (desc.kind !== 'google-sheets' && desc.kind !== 'airtable') {
    throw new Error(`Tabular status writeback supports google-sheets and airtable, not "${desc.kind}".`);
  }
  if (updates.length === 0) {
    return { kind: desc.kind, updatedCount: 0, requestsSent: 0 };
  }

  if (desc.kind === 'google-sheets') {
    const req = buildGoogleSheetsWritebackRequest(desc, snapshot, updates, {
      ...(creds.googleAccessToken ? { accessToken: creds.googleAccessToken } : {}),
      ...(creds.googleApiKey ? { apiKey: creds.googleApiKey } : {}),
    });
    await sendJsonRequest(req, creds, opts);
    return { kind: 'google-sheets', updatedCount: updates.length, requestsSent: 1 };
  }

  const token = creds.airtableToken?.trim() ?? '';
  const reqs = buildAirtableWritebackRequests(desc, snapshot, updates, { token });
  for (const req of reqs) {
    await sendJsonRequest(req, creds, opts);
  }
  return { kind: 'airtable', updatedCount: updates.length, requestsSent: reqs.length };
}

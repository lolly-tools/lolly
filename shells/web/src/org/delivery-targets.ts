// SPDX-License-Identifier: MPL-2.0
/**
 * Organisation-owned delivery targets projected by the optional control plane.
 *
 * This adapter deliberately contains no provider credentials or provider
 * options. The shell receives only a safe fixed-target descriptor. Exports
 * carry signed bytes; shared originals use an explicit server-side selector. Personal
 * destinations stay in their existing device-owned drivers and coexist with
 * these targets even when both use the same provider kind.
 */
import { getSessionSource } from '../lib/session-source.ts';
import { getInstanceBase, instanceFetch, instancePath } from '../lib/instance.ts';
import {
  registerSendTarget,
  unregisterSendTarget,
  type SendOutcome,
  type SendPayload,
  type SendTarget,
  type ProjectFileSendSource,
} from '../lib/send-target.ts';

export interface OrgDeliveryDestination {
  id: string;
  kind: string;
  label: string;
  formats: string[];
  maxBytes: number;
  visibility: 'private' | 'public';
  projectFiles?: true;
}

interface DeliveryWire {
  id: string;
  destinationId: string;
  state: 'awaiting-approval' | 'queued' | 'delivering' | 'delivered' | 'failed' | 'rejected' | 'cancelled';
  approvalId?: string | null;
  url?: string | null;
  error?: string | null;
}

interface ErrorWire {
  error?: { message?: string; delivery?: DeliveryWire };
}

export type OrgDeliveryFetch = (input: string | URL, init?: RequestInit) => Promise<Response>;

const registryId = (destinationId: string): string => `org:${destinationId}`;

function hex(bytes: Uint8Array): string {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function sha256(bytes: Uint8Array): Promise<string> {
  // Copy onto an ArrayBuffer-backed view: TS's generic Uint8Array may also be
  // SharedArrayBuffer-backed, which WebCrypto's BufferSource contract refuses.
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes.slice().buffer as ArrayBuffer);
  return hex(new Uint8Array(digest));
}

export const MAX_EDITORIAL_HEADER_BYTES = 8192;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return globalThis.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/**
 * Encode `payload.editorial` (plus schedule channel/publishAt/timezone when set)
 * as base64url UTF-8 JSON for `x-lolly-editorial`, bounded at 8 KiB.
 */
export function encodeEditorialHeader(payload: Pick<SendPayload, 'editorial' | 'schedule'>): string | undefined {
  const ed = payload.editorial;
  const sch = payload.schedule;
  if (!ed && !sch) return undefined;
  const body: Record<string, unknown> = {};
  if (ed?.title?.trim()) body.title = ed.title.trim();
  if (ed?.postCopy?.trim()) body.postCopy = ed.postCopy.trim();
  if (ed?.altText?.trim()) body.altText = ed.altText.trim();
  if (ed?.ctaLabel?.trim()) body.ctaLabel = ed.ctaLabel.trim();
  if (ed?.utmUrl?.trim()) body.utmUrl = ed.utmUrl.trim();
  if (ed?.hashtags?.length) {
    const cleanTags = ed.hashtags.map((h) => h.trim()).filter(Boolean);
    if (cleanTags.length) body.hashtags = cleanTags;
  }
  if (ed?.aiGenerated) body.aiGenerated = true;
  if (ed?.contentWarning?.trim()) body.contentWarning = ed.contentWarning.trim();
  if (sch?.channel?.trim()) body.channel = sch.channel.trim();
  if (sch?.publishAt?.trim()) body.publishAt = sch.publishAt.trim();
  if (sch?.timezone?.trim()) body.timezone = sch.timezone.trim();
  if (sch?.embargoUntil?.trim()) body.embargoUntil = sch.embargoUntil.trim();
  if (Object.keys(body).length === 0) return undefined;
  const utf8 = new TextEncoder().encode(JSON.stringify(body));
  if (utf8.byteLength === 0 || utf8.byteLength > MAX_EDITORIAL_HEADER_BYTES) return undefined;
  const encoded = bytesToBase64Url(utf8);
  return encoded.length <= MAX_EDITORIAL_HEADER_BYTES ? encoded : undefined;
}

function futureDeliverNotBefore(publishAt: string | undefined, nowMs = Date.now()): string | undefined {
  if (!publishAt?.trim()) return undefined;
  const ms = Date.parse(publishAt.trim());
  if (!Number.isFinite(ms) || ms <= nowMs) return undefined;
  return publishAt.trim();
}

/** Stable across an explicit retry of the same bytes, but scoped to the fixed
 * target and filename so the server can reject accidental key reuse. */
export async function deliveryIdempotencyKey(
  destinationId: string,
  payload: Pick<SendPayload, 'bytes' | 'name' | 'format' | 'editorial' | 'schedule'>,
): Promise<string> {
  const bytesHash = await sha256(payload.bytes);
  const editorialHdr = encodeEditorialHeader(payload);
  const notBefore = payload.schedule?.publishAt?.trim() ?? '';
  const suffix = editorialHdr || notBefore ? `\0${notBefore}\0${editorialHdr ?? ''}` : '';
  const request = new TextEncoder().encode(
    `lolly-delivery-v1\0${destinationId}\0${payload.format.toLowerCase()}\0${payload.name}\0${bytesHash}${suffix}`,
  );
  return `shell-v1-${await sha256(request)}`;
}

async function readWire(response: Response): Promise<DeliveryWire | ErrorWire | null> {
  try { return await response.json() as DeliveryWire | ErrorWire; }
  catch { return null; }
}

function errorMessage(response: Response, body: DeliveryWire | ErrorWire | null): string {
  const nested = body && 'error' in body && typeof body.error === 'object' ? body.error : undefined;
  const message = nested?.message;
  return message?.trim() || `Delivery failed (${response.status})`;
}

function outcome(destination: OrgDeliveryDestination, delivery: DeliveryWire): SendOutcome {
  const receipt = {
    id: delivery.id,
    state: delivery.state,
    destination: delivery.destinationId === destination.id ? destination.label : undefined,
  };
  const url = delivery.url ? { url: delivery.url } : {};
  switch (delivery.state) {
    case 'delivered':
      return { receipt, ...url, label: `Delivered to ${destination.label}` };
    case 'awaiting-approval':
      return { receipt, ...url, label: `Approval requested for ${destination.label}` };
    case 'queued':
    case 'delivering':
      return { receipt, ...url, label: `Delivery to ${destination.label} is queued` };
    case 'rejected':
    case 'cancelled':
      throw new Error(delivery.error || `This delivery was ${delivery.state}`);
    default:
      throw new Error('The delivery service returned an unknown delivery state');
  }
}

export function createOrgDeliveryTarget(
  destination: OrgDeliveryDestination,
  instanceName: string,
  fetcher: OrgDeliveryFetch = instanceFetch,
): SendTarget {
  const captureAuth = () => {
    const epoch = projectionEpoch;
    const base = getInstanceBase();
    const scope = getSessionSource()?.scope ?? null;
    const wasRegistered = activeEntries.some((entry) => entry.destination.id === destination.id);
    return () => {
      if (base !== getInstanceBase() || scope !== (getSessionSource()?.scope ?? null)) {
        throw new Error('The connected workspace changed. Open the file again.');
      }
      if (wasRegistered && (projectionEpoch !== epoch || !activeEntries.some((entry) => entry.destination.id === destination.id))) {
        throw new Error('Your account or workspace permissions changed. Sign in and try again.');
      }
    };
  };
  const complete = async (response: Response, assertCurrent?: () => void): Promise<SendOutcome> => {
    const body = await readWire(response);
    if (!response.ok) throw new Error(errorMessage(response, body));
    if (!body || !('state' in body) || typeof body.id !== 'string') throw new Error('The delivery service returned an unreadable receipt');
    if (body.state === 'rejected' || body.state === 'cancelled') throw new Error(body.error || `This delivery was ${body.state}`);
    if (body.state !== 'failed') return outcome(destination, body);
    assertCurrent?.();
    const retried = await fetcher(instancePath(`/api/v1/deliveries/${encodeURIComponent(body.id)}/retry`), { method: 'POST' });
    const retryBody = await readWire(retried);
    if (!retried.ok) throw new Error(errorMessage(retried, retryBody));
    if (!retryBody || !('state' in retryBody) || retryBody.state === 'failed' || retryBody.state === 'rejected' || retryBody.state === 'cancelled') {
      throw new Error(retryBody && 'state' in retryBody && retryBody.error ? retryBody.error : 'Delivery retry failed');
    }
    return outcome(destination, retryBody);
  };
  return {
    id: registryId(destination.id),
    kind: destination.kind,
    scope: 'organization',
    label: destination.label,
    formats: destination.formats.map((format) => format.toLowerCase()),
    sources: destination.projectFiles ? ['export', 'asset'] : ['export'],
    ...(destination.projectFiles ? { sendProjectFile: async (source: ProjectFileSendSource) => {
      if (!source.projectId || !source.fileId || !/^[a-f0-9]{64}$/.test(source.checksum)) throw new Error('Open the shared original again before sending');
      const assertCurrent = captureAuth();
      const query = new URLSearchParams({ projectId: source.projectId, fileId: source.fileId, checksum: source.checksum });
      const key = `project-v1-${await sha256(new TextEncoder().encode(JSON.stringify([destination.id, source.projectId, source.fileId, source.checksum, source.name ?? null])))}`;
      assertCurrent();
      return complete(await fetcher(`${instancePath(`/api/v1/destinations/${encodeURIComponent(destination.id)}/deliveries`)}?${query}`, {
        method: 'POST', headers: { 'idempotency-key': key },
      }), assertCurrent);
    } } : {}),
    requiresCredential: true,
    hint: destination.projectFiles
      ? `Send a shared original or signed export through ${instanceName}. The destination's access rules apply separately.`
      : `A signed Lolly export is sent through ${instanceName} to this organisation-managed destination. Personal destinations stay separate.`,
    available: () => true,
    async send(payload) {
      if (payload.bytes.byteLength > destination.maxBytes) {
        throw new Error(`${destination.label} accepts files up to ${destination.maxBytes} bytes`);
      }
      const assertCurrent = captureAuth();
      const path = `/api/v1/destinations/${encodeURIComponent(destination.id)}/deliveries`;
      const notBefore = futureDeliverNotBefore(payload.schedule?.publishAt);
      const url = `${instancePath(path)}?name=${encodeURIComponent(payload.name)}&format=${encodeURIComponent(payload.format.toLowerCase())}${notBefore ? `&deliverNotBefore=${encodeURIComponent(notBefore)}` : ''}`;
      const key = await deliveryIdempotencyKey(destination.id, payload);
      const editorialHeader = encodeEditorialHeader(payload);
      const headers: Record<string, string> = {
        'content-type': payload.mime || 'application/octet-stream',
        'idempotency-key': key,
        ...(editorialHeader ? { 'x-lolly-editorial': editorialHeader } : {}),
      };
      assertCurrent();
      const response = await fetcher(url, {
        method: 'POST',
        headers,
        body: payload.bytes.slice().buffer as ArrayBuffer,
      });
      return complete(response, assertCurrent);
    },
  };
}

export interface ActiveOrgDeliveryTarget {
  readonly destination: OrgDeliveryDestination;
  readonly target: SendTarget;
}

let activeIds: string[] = [];
let activeEntries: ActiveOrgDeliveryTarget[] = [];
let projectionEpoch = 0;

/** Monotonic counter incremented on every org delivery target projection change or clear. */
export function orgDeliveryProjectionEpoch(): number {
  return projectionEpoch;
}

/** Whether an organisation delivery destination accepts the given file format. */
export function orgDestinationAcceptsFormat(
  destination: Pick<OrgDeliveryDestination, 'formats'>,
  format: string,
): boolean {
  const normalized = format.trim().toLowerCase();
  if (!normalized) return false;
  return destination.formats.some((entry) => entry.trim().toLowerCase() === normalized);
}

/** Active organisation-owned delivery targets currently projected for the signed-in user. */
export function listOrgDeliveryTargets(): readonly ActiveOrgDeliveryTarget[] {
  return activeEntries.slice();
}

/** Look up an active organisation delivery target by destination id or registry id. */
export function findOrgDeliveryTarget(id: string): ActiveOrgDeliveryTarget | undefined {
  return activeEntries.find((entry) => entry.destination.id === id || entry.target.id === id);
}

/** Replace the active instance projection atomically from the registry's point
 * of view. Malformed descriptors are ignored; the server remains authoritative. */
export function applyOrgDeliveryTargets(
  destinations: readonly OrgDeliveryDestination[] | null | undefined,
  instanceName = 'your organisation',
): void {
  for (const id of activeIds) unregisterSendTarget(id);
  activeIds = [];
  activeEntries = [];
  projectionEpoch++;
  if (!Array.isArray(destinations)) return;
  for (const destination of destinations) {
    if (!destination || !/^[a-z0-9][a-z0-9-]*$/i.test(destination.id)
      || !destination.label?.trim()
      || !Array.isArray(destination.formats) || !destination.formats.length
      || !Number.isFinite(destination.maxBytes) || destination.maxBytes <= 0) continue;
    const id = registryId(destination.id);
    const target = createOrgDeliveryTarget(destination, instanceName);
    registerSendTarget(target);
    activeIds.push(id);
    activeEntries.push({ destination, target });
  }
}

export function clearOrgDeliveryTargets(): void {
  applyOrgDeliveryTargets(null);
}

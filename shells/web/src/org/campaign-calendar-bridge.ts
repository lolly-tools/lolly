// SPDX-License-Identifier: MPL-2.0
/**
 * Lolly Work bridge for `/pro` Content Calendar coordination, campaign slot
 * synchronization, slice approvals, live `.ics` tokens, and governed or
 * personal social publishing.
 */

import {
  listPersonalSocialDestinations,
  registerCampaignCalendarProvider,
  type ApproveWorkSliceRequest,
  type ApproveWorkSliceResponse,
  type CampaignCalendarProvider,
  type ListWorkCalendarQuery,
  type ListWorkCalendarResponse,
  type MintWebcalUrlResponse,
  type PatchWorkSlotInput,
  type PatchWorkSlotResponse,
  type SocialDestinationOption,
  type SyncCalendarRequest,
  type SyncCalendarResponse,
} from '../lib/campaign-calendar.ts';
import { instanceFetch, instancePath } from '../lib/instance.ts';
import { sendToTarget, type SendOutcome, type SendPayload } from '../lib/send-target.ts';
import type { OrgDeliveryDestination } from './delivery-targets.ts';

export type CampaignCalendarFetch = (input: string | URL, init?: RequestInit) => Promise<Response>;

export interface OrgCampaignCalendarDeps {
  isConnected: () => boolean;
  workspaceLabel: () => string | null;
  getPartnerAccessEndsAt: () => string | undefined;
  getDestinations: () => readonly OrgDeliveryDestination[];
  fetcher?: CampaignCalendarFetch;
}

interface ErrorEnvelope {
  error?: { message?: string } | string;
  message?: string;
}

async function readJsonOrError<T>(res: Response, fallbackMsg: string): Promise<T> {
  let parsed: unknown = null;
  try {
    parsed = await res.json();
  } catch {
    parsed = null;
  }
  if (!res.ok) {
    const env = parsed && typeof parsed === 'object' ? (parsed as ErrorEnvelope) : undefined;
    const nested = env?.error && typeof env.error === 'object' ? env.error.message : typeof env?.error === 'string' ? env.error : env?.message;
    throw new Error(nested?.trim() || `${fallbackMsg} (${res.status})`);
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error(`${fallbackMsg}: unreadable response`);
  }
  return parsed as T;
}

function selectorFromSliceKey(sliceKey: string): Record<string, string> | undefined {
  const trimmed = sliceKey.trim();
  if (!trimmed.includes('=')) return undefined;
  const out: Record<string, string> = {};
  for (const part of trimmed.split('&')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const k = part.slice(0, eq).trim();
    const v = part.slice(eq + 1).trim();
    if (k && v) out[k] = v;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function createOrgCampaignCalendarProvider(deps: OrgCampaignCalendarDeps): CampaignCalendarProvider {
  const fetcher: CampaignCalendarFetch = deps.fetcher ?? instanceFetch;

  const ensureConnected = (): void => {
    if (!deps.isConnected()) {
      throw new Error('Sign in to a Lolly Work workspace first.');
    }
  };

  return {
    isConnected: () => deps.isConnected(),
    workspaceLabel: () => (deps.isConnected() ? deps.workspaceLabel() : null),
    getPartnerAccessEndsAt: () => (deps.isConnected() ? deps.getPartnerAccessEndsAt() : undefined),

    listDestinations(format?: string): readonly SocialDestinationOption[] {
      const fmt = format?.trim().toLowerCase();
      const orgItems: SocialDestinationOption[] = [];
      if (deps.isConnected()) {
        for (const dest of deps.getDestinations()) {
          if (!dest?.id || !dest.label) continue;
          const lowerFormats = dest.formats.map((f) => f.toLowerCase());
          if (fmt && lowerFormats.length > 0 && !lowerFormats.includes(fmt)) continue;
          orgItems.push({
            id: `org:${dest.id}`,
            kind: dest.kind,
            scope: 'organization',
            label: dest.label,
            formats: lowerFormats,
            maxBytes: dest.maxBytes,
            available: true,
          });
        }
      }
      return [...orgItems, ...listPersonalSocialDestinations(format)];
    },

    async syncCalendar(req: SyncCalendarRequest): Promise<SyncCalendarResponse> {
      ensureConnected();
      const res = await fetcher(instancePath('/api/v1/campaigns/sync-calendar'), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(req),
      });
      return await readJsonOrError<SyncCalendarResponse>(res, 'Calendar sync failed');
    },

    async listWorkCalendar(query?: ListWorkCalendarQuery): Promise<ListWorkCalendarResponse> {
      ensureConnected();
      const params = new URLSearchParams();
      if (query?.campaignId) params.set('campaignId', query.campaignId);
      if (query?.channel) params.set('channel', query.channel);
      if (query?.status) params.set('status', query.status);
      if (query?.from) params.set('from', query.from);
      if (query?.to) params.set('to', query.to);
      const qs = params.toString();
      const url = `${instancePath('/api/v1/campaigns/calendar')}${qs ? `?${qs}` : ''}`;
      const res = await fetcher(url, { method: 'GET' });
      return await readJsonOrError<ListWorkCalendarResponse>(res, 'Could not load workspace calendar');
    },

    async patchWorkSlot(campaignId: string, cellKey: string, patch: PatchWorkSlotInput): Promise<PatchWorkSlotResponse> {
      ensureConnected();
      const path = `/api/v1/campaigns/${encodeURIComponent(campaignId)}/cells/${encodeURIComponent(cellKey)}`;
      const res = await fetcher(instancePath(path), {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(patch),
      });
      return await readJsonOrError<PatchWorkSlotResponse>(res, 'Could not update calendar slot');
    },

    async approveWorkSlice(campaignId: string, req: ApproveWorkSliceRequest): Promise<ApproveWorkSliceResponse> {
      ensureConnected();
      const selector = req.selector ?? selectorFromSliceKey(req.sliceKey);
      const path = `/api/v1/campaigns/${encodeURIComponent(campaignId)}/slices/approve`;
      const res = await fetcher(instancePath(path), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sliceKey: req.sliceKey,
          cellKeys: req.cellKeys,
          ...(selector ? { selector } : {}),
          ...(req.comment ? { comment: req.comment } : {}),
        }),
      });
      return await readJsonOrError<ApproveWorkSliceResponse>(res, 'Could not approve campaign slice');
    },

    async mintWebcalUrl(campaignId: string): Promise<MintWebcalUrlResponse> {
      ensureConnected();
      const path = `/api/v1/campaigns/${encodeURIComponent(campaignId)}/calendar-token`;
      const res = await fetcher(instancePath(path), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ rotate: false }),
      });
      return await readJsonOrError<MintWebcalUrlResponse>(res, 'Could not mint live calendar feed URL');
    },

    async deliverSlot(destOrTargetId: string, payload: SendPayload): Promise<SendOutcome> {
      if (destOrTargetId.startsWith('org:')) {
        ensureConnected();
      }
      return await sendToTarget(destOrTargetId, payload);
    },
  };
}

export function startOrgCampaignCalendar(deps: OrgCampaignCalendarDeps): () => void {
  return registerCampaignCalendarProvider(createOrgCampaignCalendarProvider(deps));
}

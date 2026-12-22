// SPDX-License-Identifier: MPL-2.0
/**
 * Neutral registry and channel rules for campaign calendar coordination and
 * social media publishing.
 *
 * Views and `/pro` lenses import only this module. Control-plane bridges under
 * `org/` register a live Lolly Work provider when a member session is active;
 * single-player builds remain self-contained and route personal social targets
 * directly through `send-target.ts`.
 */

import type { ScheduleStatusV1 } from '@lolly-tools/core/campaign-bom-v1';
import { connectorEnabled } from '../feature-flags.ts';
import {
  composeSocialPostText,
  countGraphemes,
  findSendTarget,
  normalizeHashtags,
  sendToTarget,
  type SendEditorial,
  type SendOutcome,
  type SendPayload,
} from './send-target.ts';

export interface SocialChannelSpec {
  readonly id: string;
  readonly maxCopy: number;
  readonly maxHashtags: number;
  readonly label: string;
  /** The platform has its own label for AI-made media. */
  readonly aiLabel?: boolean;
  /** The platform hides a post behind a warning. */
  readonly warning?: boolean;
}

export const SOCIAL_CHANNEL_SPECS: Readonly<Record<string, SocialChannelSpec>> = {
  linkedin: { id: 'linkedin', maxCopy: 3000, maxHashtags: 5, label: 'LinkedIn' },
  bluesky: { id: 'bluesky', maxCopy: 300, maxHashtags: 6, label: 'Bluesky' },
  mastodon: { id: 'mastodon', maxCopy: 500, maxHashtags: 10, label: 'Mastodon', warning: true },
  x: { id: 'x', maxCopy: 280, maxHashtags: 4, label: 'X' },
  twitter: { id: 'x', maxCopy: 280, maxHashtags: 4, label: 'X' },
  instagram: { id: 'instagram', maxCopy: 2200, maxHashtags: 15, label: 'Instagram', aiLabel: true },
  facebook: { id: 'facebook', maxCopy: 5000, maxHashtags: 10, label: 'Facebook' },
  threads: { id: 'threads', maxCopy: 500, maxHashtags: 1, label: 'Threads', aiLabel: true },
  tiktok: { id: 'tiktok', maxCopy: 2200, maxHashtags: 10, label: 'TikTok', aiLabel: true },
  youtube: { id: 'youtube', maxCopy: 5000, maxHashtags: 15, label: 'YouTube', aiLabel: true },
  peertube: { id: 'peertube', maxCopy: 10_000, maxHashtags: 5, label: 'PeerTube', aiLabel: true, warning: true },
  misskey: { id: 'misskey', maxCopy: 3000, maxHashtags: 10, label: 'Misskey', warning: true },
  lemmy: { id: 'lemmy', maxCopy: 10_000, maxHashtags: 5, label: 'Lemmy', warning: true },
  discord: { id: 'discord', maxCopy: 2000, maxHashtags: 8, label: 'Discord' },
  general: { id: 'general', maxCopy: 2000, maxHashtags: 10, label: 'General' },
};

export const CANONICAL_SOCIAL_CHANNELS = [
  'linkedin',
  'instagram',
  'facebook',
  'threads',
  'tiktok',
  'youtube',
  'x',
  'bluesky',
  'mastodon',
  'peertube',
  'misskey',
  'lemmy',
  'discord',
  'general',
] as const;

export const PERSONAL_SOCIAL_KINDS = ['bluesky', 'mastodon', 'linkedin', 'discord'] as const;

export const SOCIAL_COLLISION_WINDOW_MS = 2 * 60 * 60 * 1000;

export function normalizeChannelId(channel: string | undefined): string {
  const key = (channel ?? '').trim().toLowerCase();
  if (!key) return 'general';
  if (key === 'twitter') return 'x';
  return key;
}

export function getSocialChannelSpec(channel: string | undefined): SocialChannelSpec {
  const key = (channel ?? '').trim().toLowerCase();
  return SOCIAL_CHANNEL_SPECS[key] ?? {
    id: key || 'general',
    maxCopy: SOCIAL_CHANNEL_SPECS.general!.maxCopy,
    maxHashtags: SOCIAL_CHANNEL_SPECS.general!.maxHashtags,
    label: key ? key[0]!.toUpperCase() + key.slice(1) : 'General',
  };
}

/** Parse raw hashtags (array or comma/space-separated string) into bare tag names without `#`. */
export function parseHashtagTokens(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    const strs = raw.filter((v): v is string => typeof v === 'string');
    return normalizeHashtags(strs).map((t) => t.slice(1));
  }
  if (typeof raw === 'string' && raw.trim()) {
    return normalizeHashtags([raw]).map((t) => t.slice(1));
  }
  return [];
}

export interface SocialPreflightIssue {
  code:
    | 'social.copy-too-long'
    | 'social.too-many-hashtags'
    | 'social.missing-alt-text'
    | 'social.channel-collision';
  tone: 'error' | 'warn';
  message: string;
}

export function evaluateSocialSlotPreflight(input: {
  channel?: string;
  status?: ScheduleStatusV1;
  postCopy?: string;
  altText?: string;
  ctaLabel?: string;
  utmUrl?: string;
  hashtags?: readonly string[];
}): SocialPreflightIssue[] {
  const spec = getSocialChannelSpec(input.channel);
  const tags = normalizeHashtags(input.hashtags);
  const editorial: SendEditorial = {
    ...(input.postCopy ? { postCopy: input.postCopy } : {}),
    ...(input.altText ? { altText: input.altText } : {}),
    ...(input.ctaLabel ? { ctaLabel: input.ctaLabel } : {}),
    ...(input.utmUrl ? { utmUrl: input.utmUrl } : {}),
    ...(tags.length ? { hashtags: tags } : {}),
  };
  const issues: SocialPreflightIssue[] = [];
  const hasCopy = Boolean(input.postCopy?.trim() || input.utmUrl?.trim() || tags.length > 0);
  if (hasCopy) {
    const composed = composeSocialPostText(editorial, '');
    const used = countGraphemes(composed);
    if (used > spec.maxCopy) {
      issues.push({
        code: 'social.copy-too-long',
        tone: 'error',
        message: `${spec.label} copy uses ${used} of ${spec.maxCopy} characters.`,
      });
    }
  }
  if (tags.length > spec.maxHashtags) {
    issues.push({
      code: 'social.too-many-hashtags',
      tone: 'warn',
      message: `${spec.label} recommends at most ${spec.maxHashtags} hashtags (${tags.length} set).`,
    });
  }
  if ((input.status === 'scheduled' || input.status === 'approved') && !input.altText?.trim()) {
    issues.push({
      code: 'social.missing-alt-text',
      tone: 'warn',
      message: `Slot is ${input.status} without alt text for ${spec.label}.`,
    });
  }
  return issues;
}

export function detectChannelCollisions<T extends { uid: string; title: string; channel?: string; publishAt?: string }>(
  slots: readonly T[],
): Map<string, SocialPreflightIssue[]> {
  const byChannel = new Map<string, Array<{ slot: T; ms: number }>>();
  for (const slot of slots) {
    if (!slot.publishAt) continue;
    const ms = Date.parse(slot.publishAt);
    if (!Number.isFinite(ms)) continue;
    const ch = normalizeChannelId(slot.channel);
    const bucket = byChannel.get(ch);
    if (bucket) bucket.push({ slot, ms });
    else byChannel.set(ch, [{ slot, ms }]);
  }

  const issuesByUid = new Map<string, SocialPreflightIssue[]>();
  const add = (uid: string, issue: SocialPreflightIssue) => {
    const list = issuesByUid.get(uid);
    if (list) list.push(issue);
    else issuesByUid.set(uid, [issue]);
  };

  for (const [ch, list] of byChannel.entries()) {
    if (list.length < 2) continue;
    list.sort((a, b) => a.ms - b.ms);
    const spec = getSocialChannelSpec(ch);
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const gapMs = list[j]!.ms - list[i]!.ms;
        if (gapMs >= SOCIAL_COLLISION_WINDOW_MS) break;
        const mins = Math.round(gapMs / 60_000);
        add(list[i]!.slot.uid, {
          code: 'social.channel-collision',
          tone: 'warn',
          message: `${spec.label} slot "${list[j]!.slot.title}" is scheduled ${mins} min later (within 2 hours).`,
        });
        add(list[j]!.slot.uid, {
          code: 'social.channel-collision',
          tone: 'warn',
          message: `${spec.label} slot "${list[i]!.slot.title}" is scheduled ${mins} min earlier (within 2 hours).`,
        });
      }
    }
  }
  return issuesByUid;
}

export interface SocialDestinationOption {
  readonly id: string;
  readonly kind: string;
  readonly scope: 'organization' | 'personal';
  readonly label: string;
  readonly formats?: readonly string[];
  readonly maxBytes?: number;
  readonly available: boolean;
}

export interface SyncCalendarSlotInput {
  readonly cellKey?: string;
  readonly uid?: string;
  readonly toolId: string;
  readonly format: string;
  readonly title?: string;
  readonly channel?: string;
  readonly locale?: string;
  readonly publishAt?: string;
  readonly embargoUntil?: string;
  readonly expiresAt?: string;
  readonly timezone?: string;
  readonly destinationId?: string;
  readonly status?: ScheduleStatusV1;
  readonly assignee?: string;
  readonly publishedUrl?: string;
  readonly editorial?: SendEditorial;
  readonly values?: Record<string, unknown>;
}

export interface SyncCalendarRequest {
  readonly campaignId?: string;
  readonly name: string;
  readonly slots: readonly SyncCalendarSlotInput[];
}

export interface WorkCalendarCampaignSummary {
  readonly id: string;
  readonly name: string;
  readonly slug?: string | null;
  readonly calendarRev?: number;
  readonly latestEdition?: number;
  readonly publishAt?: string | null;
  readonly updatedAt?: string;
}

export interface WorkCalendarSlotItem {
  readonly campaignId: string;
  readonly campaignName?: string;
  readonly editionId?: string;
  readonly cellKey: string;
  readonly toolId: string;
  readonly format: string;
  readonly title?: string;
  readonly channel?: string;
  readonly locale?: string;
  readonly publishAt?: string | null;
  readonly embargoUntil?: string | null;
  readonly expiresAt?: string | null;
  readonly timezone?: string | null;
  readonly destinationId?: string | null;
  readonly status?: ScheduleStatusV1;
  readonly assignee?: string | null;
  readonly publishedUrl?: string | null;
  readonly deliveryState?: string | null;
  readonly results?: SlotResults | null;
  readonly editorial?: SendEditorial;
  readonly inputs?: Record<string, unknown>;
}

/** Public totals Lolly Work read back for a published post. */
export interface SlotResults {
  readonly views?: number;
  readonly likes?: number;
  readonly comments?: number;
  readonly shares?: number;
  readonly saves?: number;
  readonly clicks?: number;
  readonly checkedAt?: string | null;
}

export interface SyncCalendarResponse {
  readonly campaign: WorkCalendarCampaignSummary;
  readonly items: WorkCalendarSlotItem[];
}

export interface ListWorkCalendarQuery {
  readonly campaignId?: string;
  readonly channel?: string;
  readonly status?: string;
  readonly from?: string;
  readonly to?: string;
}

export interface ListWorkCalendarResponse {
  readonly items: WorkCalendarSlotItem[];
  readonly campaigns: WorkCalendarCampaignSummary[];
}

export interface PatchWorkSlotInput {
  readonly publishAt?: string | null;
  readonly embargoUntil?: string | null;
  readonly expiresAt?: string | null;
  readonly timezone?: string | null;
  readonly channel?: string;
  readonly destinationId?: string | null;
  readonly status?: ScheduleStatusV1;
  readonly assignee?: string | null;
  readonly publishedUrl?: string | null;
  readonly deliveryState?: string | null;
  readonly editorial?: SendEditorial;
  readonly inputs?: Record<string, unknown>;
}

export interface PatchWorkSlotResponse {
  readonly cell: WorkCalendarSlotItem | Record<string, unknown>;
  readonly invalidatedSlices: string[];
}

export interface ApproveWorkSliceRequest {
  readonly sliceKey: string;
  readonly cellKeys: readonly string[];
  readonly selector?: Record<string, string>;
  readonly comment?: string;
}

export interface ApproveWorkSliceResponse {
  readonly sliceApproval: Record<string, unknown>;
  readonly approvalId?: string;
}

export interface MintWebcalUrlResponse {
  readonly campaignId?: string;
  readonly token: string;
  readonly url: string;
  readonly calendarRev: number;
}

export interface CampaignCalendarProvider {
  isConnected(): boolean;
  workspaceLabel(): string | null;
  getPartnerAccessEndsAt(): string | undefined;
  listDestinations(format?: string): readonly SocialDestinationOption[];
  syncCalendar(req: SyncCalendarRequest): Promise<SyncCalendarResponse>;
  listWorkCalendar(query?: ListWorkCalendarQuery): Promise<ListWorkCalendarResponse>;
  patchWorkSlot(campaignId: string, cellKey: string, patch: PatchWorkSlotInput): Promise<PatchWorkSlotResponse>;
  approveWorkSlice(campaignId: string, req: ApproveWorkSliceRequest): Promise<ApproveWorkSliceResponse>;
  mintWebcalUrl(campaignId: string): Promise<MintWebcalUrlResponse>;
  deliverSlot(destOrTargetId: string, payload: SendPayload): Promise<SendOutcome>;
}

let activeProvider: CampaignCalendarProvider | null = null;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const fn of [...listeners]) {
    try { fn(); } catch { /* isolate UI subscribers */ }
  }
}

export function registerCampaignCalendarProvider(provider: CampaignCalendarProvider): () => void {
  activeProvider = provider;
  notifyListeners();
  return () => {
    if (activeProvider === provider) {
      activeProvider = null;
      notifyListeners();
    }
  };
}

export function getCampaignCalendarProvider(): CampaignCalendarProvider | null {
  return activeProvider;
}

export function subscribeCampaignCalendar(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function getPartnerAccessEndsAt(): string | undefined {
  return activeProvider?.getPartnerAccessEndsAt();
}

export function listPersonalSocialDestinations(format?: string): SocialDestinationOption[] {
  const fmt = format?.trim().toLowerCase();
  const out: SocialDestinationOption[] = [];
  for (const kind of PERSONAL_SOCIAL_KINDS) {
    if (!connectorEnabled(kind)) continue;
    const target = findSendTarget(kind);
    if (!target?.available()) continue;
    if (fmt && target.formats && !target.formats.includes(fmt)) continue;
    out.push({
      id: kind,
      kind,
      scope: 'personal',
      label: `${target.label} (personal)`,
      ...(target.formats ? { formats: target.formats } : {}),
      available: true,
    });
  }
  return out;
}

export function listSocialDestinations(format?: string): readonly SocialDestinationOption[] {
  if (activeProvider) return activeProvider.listDestinations(format);
  return listPersonalSocialDestinations(format);
}

export async function deliverCalendarSlot(destOrTargetId: string, payload: SendPayload): Promise<SendOutcome> {
  if (activeProvider) return await activeProvider.deliverSlot(destOrTargetId, payload);
  return await sendToTarget(destOrTargetId, payload);
}

/** TEST-ONLY: clear provider and subscribers between test cases. */
export function _resetCampaignCalendarForTests(): void {
  activeProvider = null;
  listeners.clear();
}

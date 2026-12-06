// SPDX-License-Identifier: MPL-2.0
/**
 * Unit tests for `shells/web/src/lib/mobile-surfaces.ts` and
 * `shells/web/src/lib/mobile-surfaces-boot.ts`.
 */

import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import type { Profile } from '@lolly-tools/core/host-v1';
import {
  addMobileSticker,
  blobToSurfaceImageBytes,
  buildQuickCreateItems,
  buildScheduleSurfaceItems,
  clearMobileSurfaces,
  hasValidSurfaceImageMagic,
  MAX_PINNED_CARD_BYTES,
  MAX_QUICK_CREATE_ITEMS,
  MAX_SCHEDULE_ITEMS,
  MAX_STICKER_BYTES,
  MOBILE_SURFACES_SCHEMA,
  normalizeLollyDeepLink,
  normalizeLollyWebUrl,
  pinCardToMobileWidget,
  removeMobileSticker,
  slugifyStickerId,
  syncMobileQuickCreate,
  syncMobileSchedule,
  type MobileSurfacesStateV1,
} from './mobile-surfaces.ts';
import { _resetMobileSurfacesBootForTests, installMobileSurfacesBoot } from './mobile-surfaces-boot.ts';

/** Minimal valid 1x1 RGBA PNG fixture (67 bytes). */
const TINY_PNG = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  ),
);

/** Minimal valid 1x1 VP8L WebP header + payload fixture. */
function makeWebpFixture(): Uint8Array {
  const out = new Uint8Array(24);
  out.set([0x52, 0x49, 0x46, 0x46], 0); // RIFF
  out.set([16, 0, 0, 0], 4);
  out.set([0x57, 0x45, 0x42, 0x50], 8); // WEBP
  out.set([0x56, 0x50, 0x38, 0x4c], 12); // VP8L
  out.set([4, 0, 0, 0, 0x2f, 0x00, 0x00, 0x00], 16);
  return out;
}

function emptyState(): MobileSurfacesStateV1 {
  return {
    schema: MOBILE_SURFACES_SCHEMA,
    version: 1,
    updatedAt: 1700000000000,
    pinnedCard: null,
    quickCreate: [],
    schedule: [],
    stickers: [],
  };
}

describe('shells/web/lib/mobile-surfaces', () => {
  afterEach(() => {
    _resetMobileSurfacesBootForTests();
    delete (globalThis as { LollySurfaces?: unknown }).LollySurfaces;
  });

  it('slugifies sticker identifiers safely into Rust-compatible ASCII slugs', () => {
    assert.equal(slugifyStickerId('SUSEMascot #1!'), 'susemascot-1');
    assert.equal(slugifyStickerId('---Chameleon_Badge---'), 'chameleon_badge');
    assert.equal(slugifyStickerId('!!!', 'Asset 42'), 'asset42');
    assert.ok(slugifyStickerId('a'.repeat(120)).length <= 48);
  });

  it('validates lolly:// deep links and https://lolly.tools share URLs', () => {
    assert.equal(normalizeLollyDeepLink('lolly://tool/qr-code?url=x'), 'lolly://tool/qr-code?url=x');
    assert.equal(normalizeLollyDeepLink('https://lolly.tools/t/social-card?headline=Hi'), 'lolly://t/social-card?headline=Hi');
    assert.equal(normalizeLollyDeepLink('javascript:alert(1)', 'lolly://verify'), 'lolly://verify');
    assert.equal(normalizeLollyDeepLink('https://evil.example/t/qr-code', 'lolly://tools'), 'lolly://tools');

    assert.equal(normalizeLollyWebUrl('https://lolly.tools/t/qr-code'), 'https://lolly.tools/t/qr-code');
    assert.equal(normalizeLollyWebUrl('https://evil.example/t/qr-code'), undefined);
    assert.equal(normalizeLollyWebUrl('http://lolly.tools/t/qr-code'), undefined);
  });

  it('checks PNG and WebP magic headers and passes valid blobs straight through', async () => {
    assert.equal(hasValidSurfaceImageMagic(TINY_PNG), true);
    assert.equal(hasValidSurfaceImageMagic(makeWebpFixture()), true);
    assert.equal(hasValidSurfaceImageMagic(new TextEncoder().encode('<svg></svg>')), false);

    const blob = new Blob([TINY_PNG], { type: 'image/png' });
    const converted = await blobToSurfaceImageBytes(blob, { maxBytes: MAX_STICKER_BYTES });
    assert.equal(converted.width, 1);
    assert.equal(converted.height, 1);
    assert.deepEqual(converted.bytes, TINY_PNG);
  });

  it('builds Quick Create items from core shortcuts plus starred tools up to 8 items', () => {
    const names = new Map<string, string>([
      ['social-card', 'Social Card'],
      ['badge-maker', 'Conference Badge'],
    ]);
    const items = buildQuickCreateItems(
      ['qr-code', 'social-card', 'badge-maker', 't1', 't2', 't3', 't4', 't5', 't6'],
      names,
    );
    assert.equal(items.length, MAX_QUICK_CREATE_ITEMS);
    assert.equal(items[0]!.id, 'new-design');
    assert.equal(items[0]!.favourite, false);
    assert.equal(items[1]!.id, 'qr-code');
    assert.equal(items[1]!.favourite, true);
    assert.equal(items[2]!.id, 'verify');
    assert.equal(items[3]!.label, 'Social Card');
    assert.equal(items[3]!.deepLink, 'lolly://tool/social-card');
    assert.equal(items[4]!.label, 'Conference Badge');
  });

  it('sorts scheduled deliverables chronologically, preserves warnings, and caps at 12 items', () => {
    const raw = Array.from({ length: 15 }, (_, idx) => ({
      id: `row/${idx + 1}`,
      title: `Deliverable ${idx + 1}`,
      toolId: 'announcement-card',
      channel: idx % 2 === 0 ? 'linkedin' : 'instagram',
      locale: 'en-US',
      publishAt: `2027-06-${String(25 - idx).padStart(2, '0')}T09:00:00Z`,
      format: 'png',
      size: '1200x628 px',
      hasWarning: idx === 14,
      warningText: idx === 14 ? 'Before embargo window' : undefined,
      deepLink: 'lolly://batch',
    }));
    const scheduled = buildScheduleSurfaceItems(raw);
    assert.equal(scheduled.length, MAX_SCHEDULE_ITEMS);
    assert.equal(scheduled[0]!.publishAt, '2027-06-11T09:00:00Z');
    assert.equal(scheduled[0]!.hasWarning, true);
    assert.equal(scheduled[0]!.warningText, 'Before embargo window');
    assert.equal(scheduled[1]!.publishAt, '2027-06-12T09:00:00Z');
  });

  it('invokes Rust mobile_surfaces_* commands and notifies Android LollySurfaces', async () => {
    const calls: Array<{ cmd: string; args?: Record<string, unknown> }> = [];
    let androidRefreshCount = 0;
    (globalThis as { LollySurfaces?: { refreshSurfaces: () => void } }).LollySurfaces = {
      refreshSurfaces: () => {
        androidRefreshCount++;
      },
    };
    const fakeInvoke = async (cmd: string, args?: Record<string, unknown>) => {
      calls.push({ cmd, ...(args ? { args } : {}) });
      return emptyState();
    };

    await pinCardToMobileWidget(
      {
        title: 'Event Badge QR',
        subtitle: 'Booth #12',
        deepLink: 'lolly://tool/qr-code?url=https%3A%2F%2Flolly.tools',
        webUrl: 'https://lolly.tools/t/qr-code',
        toolId: 'qr-code',
        imageBytes: TINY_PNG,
      },
      fakeInvoke,
    );

    await addMobileSticker(
      {
        id: 'Chameleon Wave!',
        label: 'Chameleon Wave',
        deepLink: 'lolly://a?asset=suse%2Fchameleon',
        imageBytes: TINY_PNG,
      },
      fakeInvoke,
    );

    await removeMobileSticker('Chameleon Wave!', fakeInvoke);
    await syncMobileQuickCreate(buildQuickCreateItems(['social-card']), fakeInvoke);
    await syncMobileSchedule(
      buildScheduleSurfaceItems([
        { id: 'r1', title: 'Launch Card', channel: 'linkedin', publishAt: '2027-06-10T09:00:00Z' },
      ]),
      fakeInvoke,
    );
    await clearMobileSurfaces(fakeInvoke);

    assert.deepEqual(
      calls.map(c => c.cmd),
      [
        'mobile_surfaces_pin_card',
        'mobile_surfaces_add_sticker',
        'mobile_surfaces_remove_sticker',
        'mobile_surfaces_sync_quick_create',
        'mobile_surfaces_sync_schedule',
        'mobile_surfaces_clear_all',
      ],
    );
    assert.equal(androidRefreshCount, 6);

    const pinInput = (calls[0]!.args as { input: Record<string, unknown> }).input;
    assert.equal(pinInput.title, 'Event Badge QR');
    assert.equal(pinInput.width, 1);
    assert.equal(pinInput.height, 1);
    assert.equal(typeof pinInput.imageBase64, 'string');

    const stickerInput = (calls[1]!.args as { input: Record<string, unknown> }).input;
    assert.equal(stickerInput.id, 'chameleon-wave');
  });

  it('rejects oversized or non-PNG/WebP payloads before invoking Tauri IPC', async () => {
    let called = false;
    const fakeInvoke = async () => {
      called = true;
      return emptyState();
    };

    await assert.rejects(() =>
      pinCardToMobileWidget(
        {
          title: 'Bad SVG',
          deepLink: 'lolly://tools',
          imageBytes: new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
        },
        fakeInvoke,
      ),
    );

    const tooBig = new Uint8Array(MAX_PINNED_CARD_BYTES + 16);
    tooBig.set(TINY_PNG, 0);
    await assert.rejects(() =>
      pinCardToMobileWidget(
        {
          title: 'Huge PNG',
          deepLink: 'lolly://tools',
          imageBytes: tooBig,
        },
        fakeInvoke,
      ),
    );
    assert.equal(called, false);
  });

  it('syncs Quick Create and cached schedule on boot and re-syncs when favourites change', async () => {
    const calls: Array<{ cmd: string; args?: Record<string, unknown> }> = [];
    const profile: Profile = { favourites: ['social-card'] } as Profile;
    const events = new EventTarget();
    const teardown = installMobileSurfacesBoot(
      {
        profile: {
          get: async () => profile,
        },
      },
      {
        isMobile: () => true,
        events,
        invoke: async (cmd, args) => {
          calls.push({ cmd, ...(args ? { args } : {}) });
          return emptyState();
        },
        toolNames: () => new Map([['social-card', 'Social Card']]),
        readCachedSchedule: () => [
          {
            id: 's1',
            title: 'Keynote Banner',
            channel: 'linkedin',
            publishAt: '2027-08-01T10:00:00Z',
            hasWarning: false,
            deepLink: 'lolly://batch',
          },
        ],
      },
    );

    await new Promise(resolve => setTimeout(resolve, 20));
    assert.ok(calls.some(c => c.cmd === 'mobile_surfaces_sync_quick_create'));
    assert.ok(calls.some(c => c.cmd === 'mobile_surfaces_sync_schedule'));

    profile.favourites = ['social-card', 'qr-code'];
    events.dispatchEvent(new Event('lolly:favourites-changed'));
    await new Promise(resolve => setTimeout(resolve, 20));

    const quickCreateCalls = calls.filter(c => c.cmd === 'mobile_surfaces_sync_quick_create');
    assert.equal(quickCreateCalls.length, 2);
    const secondItems = (quickCreateCalls[1]!.args as { items: Array<{ id: string; favourite: boolean }> }).items;
    assert.equal(secondItems.find(i => i.id === 'qr-code')?.favourite, true);

    teardown();
  });
});

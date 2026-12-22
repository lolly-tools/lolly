// SPDX-License-Identifier: MPL-2.0
/**
 * Unit tests for rich social SendTarget payloads, Bluesky UTF-8 rich-text facets,
 * channel preflight rules, and the Lolly Work campaign-calendar bridge.
 *
 * Run:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/lib/campaign-calendar.test.ts
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  blueskySendTarget,
  connectBluesky,
  detectBlueskyFacets,
} from './bluesky-send.ts';
import { connectDiscord, discordSendTarget } from './discord-send.ts';
import { linkedinSendTarget } from './linkedin-send.ts';
import { mastodonSendTarget } from './mastodon-send.ts';
import { resetConnectionsForTests, saveConnection } from './provider-connections.ts';
import {
  composeSocialPostText,
  countGraphemes,
  registerSendTarget,
  unregisterSendTarget,
} from './send-target.ts';
import {
  SOCIAL_CHANNEL_SPECS,
  _resetCampaignCalendarForTests,
  deliverCalendarSlot,
  detectChannelCollisions,
  evaluateSocialSlotPreflight,
  getPartnerAccessEndsAt,
  listSocialDestinations,
} from './campaign-calendar.ts';
import {
  createOrgCampaignCalendarProvider,
  startOrgCampaignCalendar,
} from '../org/campaign-calendar-bridge.ts';
import {
  clearOrgDeliveryTargets,
  createOrgDeliveryTarget,
  encodeEditorialHeader,
  type OrgDeliveryDestination,
} from '../org/delivery-targets.ts';

const realFetch = globalThis.fetch;
const realLocation = Object.getOwnPropertyDescriptor(globalThis, 'location');
const fixtureOrigin = 'https://connector-shell.example';
const fixturePolicy = "connect-src 'self' https://discord.com https://bsky.social https://mastodon.social https://api.linkedin.com https://upload.linkedin.example";

function decodeBase64UrlJson(encoded: string): Record<string, unknown> {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
  const bin = globalThis.atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
}

describe('campaign-calendar & social SendTarget upgrades', () => {
  beforeEach(() => {
    resetConnectionsForTests();
    _resetCampaignCalendarForTests();
    clearOrgDeliveryTargets();
    Object.defineProperty(globalThis, 'location', {
      configurable: true,
      value: { origin: fixtureOrigin, href: `${fixtureOrigin}/` },
    });
  });

  afterEach(() => {
    resetConnectionsForTests();
    _resetCampaignCalendarForTests();
    clearOrgDeliveryTargets();
    unregisterSendTarget('org:linkedin-main');
    unregisterSendTarget('bluesky');
    globalThis.fetch = realFetch;
    if (realLocation) Object.defineProperty(globalThis, 'location', realLocation);
    else Reflect.deleteProperty(globalThis, 'location');
  });

  it('composeSocialPostText formats copy, normalizes #hashtags, appends UTM URL, and enforces maxChars', () => {
    assert.equal(composeSocialPostText(undefined, 'launch-card'), 'launch-card');
    assert.equal(composeSocialPostText({ postCopy: 'Hello', contentWarning: 'Flashing lights' }, 'x', 40), 'Content warning: Flashing lights\n\nHello');

    const formatted = composeSocialPostText(
      {
        postCopy: 'Shipping Lolly 1.2.5 today with #openSource teams!',
        hashtags: ['openSource', '#DesignSystems', '  C2PA '],
        ctaLabel: 'Read release notes',
        utmUrl: 'https://lolly.tools/release?utm_source=bluesky',
      },
      'fallback',
      300,
    );
    // #openSource is already in postCopy so it is not duplicated in the trailing tag block
    assert.match(formatted, /Shipping Lolly 1\.2\.5 today with #openSource teams!/);
    assert.match(formatted, /Read release notes: https:\/\/lolly\.tools\/release\?utm_source=bluesky/);
    assert.match(formatted, /#DesignSystems #C2PA/);
    assert.equal((formatted.match(/#openSource/gi) ?? []).length, 1);

    const longCopy = 'A'.repeat(320);
    const clamped = composeSocialPostText(
      {
        postCopy: longCopy,
        hashtags: ['SUSE'],
        utmUrl: 'https://suse.com/go',
      },
      'card',
      300,
    );
    assert.ok(countGraphemes(clamped) <= 300, `expected <= 300 graphemes, got ${countGraphemes(clamped)}`);
    assert.match(clamped, /https:\/\/suse\.com\/go/);
    assert.match(clamped, /#SUSE/);
  });

  it('detectBlueskyFacets computes exact UTF-8 byte offsets across multi-byte emoji and URLs', () => {
    const text = '🚀 München launch! Visit https://lolly.tools/go?utm_source=bsky#top for #OpenSource & #Design_2026.';
    const utf8 = new TextEncoder().encode(text);
    const dec = new TextDecoder();
    const facets = detectBlueskyFacets(text);

    // Expect 1 link facet (with #top kept inside the link, NOT emitted as a hashtag) and 2 tag facets
    assert.equal(facets.length, 3);

    const linkFacet = facets[0]!;
    assert.equal(
      dec.decode(utf8.slice(linkFacet.index.byteStart, linkFacet.index.byteEnd)),
      'https://lolly.tools/go?utm_source=bsky#top',
    );
    assert.deepEqual(linkFacet.features, [
      { $type: 'app.bsky.richtext.facet#link', uri: 'https://lolly.tools/go?utm_source=bsky#top' },
    ]);

    const tag1 = facets[1]!;
    assert.equal(dec.decode(utf8.slice(tag1.index.byteStart, tag1.index.byteEnd)), '#OpenSource');
    assert.deepEqual(tag1.features, [{ $type: 'app.bsky.richtext.facet#tag', tag: 'OpenSource' }]);

    const tag2 = facets[2]!;
    assert.equal(dec.decode(utf8.slice(tag2.index.byteStart, tag2.index.byteEnd)), '#Design_2026');
    assert.deepEqual(tag2.features, [{ $type: 'app.bsky.richtext.facet#tag', tag: 'Design_2026' }]);
  });

  it('personal social drivers apply payload.editorial for Bluesky, Mastodon, LinkedIn, and Discord', async () => {
    const recorded: Array<{ url: string; init?: RequestInit }> = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === `${fixtureOrigin}/index.html` && init?.method === 'HEAD') {
        return new Response(null, { headers: { 'Content-Security-Policy': fixturePolicy } });
      }
      recorded.push({ url, init });
      if (url.includes('createSession')) {
        return Response.json({ accessJwt: 'jwt', did: 'did:plc:123', handle: 'ada.bsky.social' });
      }
      if (url.includes('uploadBlob')) {
        return Response.json({ blob: { ref: 'blob-1' } });
      }
      if (url.includes('createRecord')) {
        return Response.json({ uri: 'at://did:plc:123/app.bsky.feed.post/rk1' });
      }
      if (url.includes('/api/v2/media')) {
        return Response.json({ id: 'm99', url: 'https://mastodon.social/m99.png' });
      }
      if (url.includes('/api/v1/statuses')) {
        return Response.json({ url: 'https://mastodon.social/@ada/999' });
      }
      if (url.includes('initializeUpload')) {
        return Response.json({ value: { uploadUrl: 'https://upload.linkedin.example/put', image: 'urn:li:image:1' } });
      }
      if (url.includes('upload.linkedin.example')) {
        return new Response(null, { status: 201 });
      }
      if (url.endsWith('/rest/posts')) {
        return new Response('{}', { status: 201, headers: { 'x-restli-id': 'urn:li:share:42' } });
      }
      if (url.includes('discord.com/api/webhooks')) {
        return Response.json({ attachments: [{ url: 'https://cdn.discordapp.com/card.png' }] });
      }
      return new Response('unexpected', { status: 500 });
    }) as typeof fetch;

    const editorial = {
      title: 'SUSE Linux Launch',
      postCopy: 'New keynote deck is live!',
      altText: 'Dark teal keynote card reading SUSE Linux Launch',
      utmUrl: 'https://suse.com/keynote?utm_source=social',
      hashtags: ['SUSE', 'Linux'],
    };

    // Bluesky
    await connectBluesky({ service: 'https://bsky.social', identifier: 'ada.bsky.social', appPassword: 'pw' });
    await blueskySendTarget().send({
      bytes: new Uint8Array([1, 2]),
      name: 'card',
      format: 'png',
      mime: 'image/png',
      editorial,
    });
    const bskyCall = recorded.find((c) => c.url.includes('createRecord'))!;
    const bskyBody = JSON.parse(String(bskyCall.init?.body)) as {
      record: { text: string; facets: unknown[]; embed: { images: Array<{ alt: string }> } };
    };
    assert.equal(bskyBody.record.embed.images[0]!.alt, editorial.altText);
    assert.ok(bskyBody.record.facets.length === 3);
    assert.match(bskyBody.record.text, /#SUSE #Linux/);

    // Mastodon
    await saveConnection({
      kind: 'mastodon',
      account: '@ada@mastodon.social',
      persist: true,
      config: { server: 'https://mastodon.social', accessToken: 'mtok' },
      connectedAt: new Date().toISOString(),
    });
    await mastodonSendTarget().send({
      bytes: new Uint8Array([1, 2]),
      name: 'card',
      format: 'png',
      mime: 'image/png',
      editorial,
    });
    const mastoMedia = recorded.find((c) => c.url.includes('/api/v2/media'))!;
    const mastoForm = mastoMedia.init?.body;
    assert.ok(mastoForm instanceof FormData);
    assert.equal(mastoForm.get('description'), editorial.altText);
    const mastoStatus = JSON.parse(String(recorded.find((c) => c.url.includes('/api/v1/statuses'))!.init?.body)) as { status: string };
    assert.match(mastoStatus.status, /New keynote deck is live!/);

    // LinkedIn
    await saveConnection({
      kind: 'linkedin',
      account: 'Ada',
      persist: true,
      config: { member: 'urn:li:person:1', accessToken: 'ltok' },
      connectedAt: new Date().toISOString(),
    });
    await linkedinSendTarget().send({
      bytes: new Uint8Array([1, 2]),
      name: 'card',
      format: 'png',
      mime: 'image/png',
      editorial,
    });
    const liPost = JSON.parse(String(recorded.find((c) => c.url.endsWith('/rest/posts'))!.init?.body)) as {
      commentary: string;
      content: { media: { altText: string } };
    };
    assert.match(liPost.commentary, /https:\/\/suse\.com\/keynote/);
    assert.equal(liPost.content.media.altText, editorial.altText);

    // Discord
    await connectDiscord('https://discord.com/api/webhooks/100/tok123', 'announcements');
    await discordSendTarget().send({
      bytes: new Uint8Array([1, 2]),
      name: 'card',
      format: 'png',
      mime: 'image/png',
      editorial,
    });
    const discordForm = recorded.find((c) => c.url.includes('discord.com'))!.init?.body as FormData;
    const payloadJson = JSON.parse(String(discordForm.get('payload_json'))) as {
      content: string;
      attachments: Array<{ description: string }>;
    };
    assert.match(payloadJson.content, /New keynote deck is live!/);
    assert.equal(payloadJson.attachments[0]!.description, editorial.altText);
  });

  it('evaluates channel character limits, hashtag ceilings, missing alt text, and 2h channel collisions', () => {
    assert.equal(SOCIAL_CHANNEL_SPECS.x!.maxCopy, 280);
    assert.equal(SOCIAL_CHANNEL_SPECS.bluesky!.maxCopy, 300);
    assert.equal(SOCIAL_CHANNEL_SPECS.linkedin!.maxHashtags, 5);

    const issues = evaluateSocialSlotPreflight({
      channel: 'x',
      status: 'scheduled',
      postCopy: 'X'.repeat(290),
      hashtags: ['a', 'b', 'c', 'd', 'e'],
    });
    assert.ok(issues.some((i) => i.code === 'social.copy-too-long' && i.tone === 'error'));
    assert.ok(issues.some((i) => i.code === 'social.too-many-hashtags' && i.tone === 'warn'));
    assert.ok(issues.some((i) => i.code === 'social.missing-alt-text' && i.tone === 'warn'));

    const collisions = detectChannelCollisions([
      { uid: 'r1', title: 'Morning Post', channel: 'linkedin', publishAt: '2027-08-10T09:00:00Z' },
      { uid: 'r2', title: 'Follow-up Post', channel: 'linkedin', publishAt: '2027-08-10T10:15:00Z' },
      { uid: 'r3', title: 'Evening Post', channel: 'linkedin', publishAt: '2027-08-10T16:00:00Z' },
    ]);
    assert.equal(collisions.get('r1')?.[0]?.code, 'social.channel-collision');
    assert.equal(collisions.get('r2')?.[0]?.code, 'social.channel-collision');
    assert.equal(collisions.get('r3'), undefined);
  });

  it('wires Lolly Work campaign-calendar bridge routes and sends x-lolly-editorial + deliverNotBefore', async () => {
    const wireCalls: Array<{ url: string; method: string; headers: Headers; bodyText: string }> = [];
    const dest: OrgDeliveryDestination = {
      id: 'linkedin-main',
      kind: 'linkedin',
      label: 'Company LinkedIn',
      formats: ['png', 'pdf'],
      maxBytes: 5_000_000,
      visibility: 'public',
    };

    const fetcher = async (input: string | URL, init?: RequestInit): Promise<Response> => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      const headers = new Headers(init?.headers);
      const bodyText = typeof init?.body === 'string' ? init.body : '';
      wireCalls.push({ url, method, headers, bodyText });

      if (url.endsWith('/api/v1/campaigns/sync-calendar')) {
        return Response.json({
          campaign: { id: 'cmp_42', name: 'Q3 Launch', calendarRev: 2 },
          items: [{ campaignId: 'cmp_42', cellKey: 'linkedin-en-r1', toolId: 'poster', format: 'png' }],
        });
      }
      if (url.includes('/api/v1/campaigns/calendar')) {
        return Response.json({
          campaigns: [{ id: 'cmp_42', name: 'Q3 Launch' }],
          items: [{ campaignId: 'cmp_42', cellKey: 'linkedin-en-r1', toolId: 'poster', format: 'png', publishAt: '2028-01-15T09:00:00Z' }],
        });
      }
      if (url.includes('/cells/')) {
        return Response.json({ cell: { cellKey: 'linkedin-en-r1' }, invalidatedSlices: ['channel=linkedin'] });
      }
      if (url.endsWith('/slices/approve')) {
        return Response.json({ sliceApproval: { state: 'approved' } });
      }
      if (url.endsWith('/calendar-token')) {
        return Response.json({ token: 'cal_tok', url: 'https://work.example/api/v1/campaigns/cmp_42/calendar.ics?token=cal_tok', calendarRev: 2 });
      }
      if (url.includes('/api/v1/destinations/linkedin-main/deliveries')) {
        return Response.json({ id: 'del_99', destinationId: 'linkedin-main', state: 'queued' }, { status: 202 });
      }
      return new Response('not found', { status: 404 });
    };

    registerSendTarget(createOrgDeliveryTarget(dest, 'SUSE Work', fetcher));
    const stop = startOrgCampaignCalendar({
      isConnected: () => true,
      workspaceLabel: () => 'SUSE Work',
      getPartnerAccessEndsAt: () => '2027-12-31T23:59:59Z',
      getDestinations: () => [dest],
      fetcher,
    });

    try {
      assert.equal(getPartnerAccessEndsAt(), '2027-12-31T23:59:59Z');
      const destinations = listSocialDestinations('png');
      assert.ok(destinations.some((d) => d.id === 'org:linkedin-main' && d.scope === 'organization'));

      const provider = createOrgCampaignCalendarProvider({
        isConnected: () => true,
        workspaceLabel: () => 'SUSE Work',
        getPartnerAccessEndsAt: () => '2027-12-31T23:59:59Z',
        getDestinations: () => [dest],
        fetcher,
      });

      const syncRes = await provider.syncCalendar({
        name: 'Q3 Launch',
        slots: [{ cellKey: 'linkedin-en-r1', toolId: 'poster', format: 'png', channel: 'linkedin' }],
      });
      assert.equal(syncRes.campaign.id, 'cmp_42');

      const calRes = await provider.listWorkCalendar({ campaignId: 'cmp_42' });
      assert.equal(calRes.items.length, 1);

      const patchRes = await provider.patchWorkSlot('cmp_42', 'linkedin-en-r1', { publishAt: '2028-02-01T10:00:00Z' });
      assert.deepEqual(patchRes.invalidatedSlices, ['channel=linkedin']);

      await provider.approveWorkSlice('cmp_42', {
        sliceKey: 'channel=linkedin',
        cellKeys: ['linkedin-en-r1'],
        comment: 'Ready for Q3',
      });

      const webcal = await provider.mintWebcalUrl('cmp_42');
      assert.match(webcal.url, /calendar\.ics\?token=cal_tok/);

      const futureIso = '2099-05-01T14:30:00Z';
      const delOutcome = await deliverCalendarSlot('org:linkedin-main', {
        bytes: new Uint8Array([9, 8, 7]),
        name: 'q3-keynote',
        format: 'png',
        mime: 'image/png',
        editorial: {
          title: 'Q3 Keynote',
          postCopy: 'Join us live for Q3!',
          altText: 'Keynote banner',
          utmUrl: 'https://suse.com/q3?utm_source=linkedin',
          hashtags: ['SUSE', 'Cloud'],
        },
        schedule: {
          publishAt: futureIso,
          timezone: 'Europe/Berlin',
          channel: 'linkedin',
        },
      });
      assert.equal(delOutcome.label, 'Delivery to Company LinkedIn is queued');

      const delCall = wireCalls.find((c) => c.url.includes('/destinations/linkedin-main/deliveries'))!;
      assert.match(delCall.url, /deliverNotBefore=2099-05-01T14%3A30%3A00Z/);
      const rawHeader = delCall.headers.get('x-lolly-editorial');
      assert.ok(rawHeader, 'expected base64url x-lolly-editorial header');
      const decoded = decodeBase64UrlJson(rawHeader!);
      assert.equal(decoded.postCopy, 'Join us live for Q3!');
      assert.equal(decoded.altText, 'Keynote banner');
      assert.equal(decoded.channel, 'linkedin');
      assert.equal(decoded.publishAt, futureIso);
      assert.equal(decoded.timezone, 'Europe/Berlin');
      assert.deepEqual(decoded.hashtags, ['SUSE', 'Cloud']);

      // Oversized > 8 KiB editorial omits header safely instead of failing
      const huge = encodeEditorialHeader({ editorial: { postCopy: 'Z'.repeat(9000) } });
      assert.equal(huge, undefined);
    } finally {
      stop();
    }
  });
});

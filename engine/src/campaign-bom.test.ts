// SPDX-License-Identifier: MPL-2.0
/** Tests for Campaign BOM expansion, ingredient deduplication, schedule preflight, auto-repair, Release Packets, and RFC-5545 `.ics`. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMPAIGN_BOM_FORMAT, type CampaignBomV1 } from '@lolly-tools/core/campaign-bom-v1';
import {
  applyBomFallbacks,
  deriveReleasePacket,
  expandCampaignBom,
  formatCampaignIcs,
} from './campaign-bom.ts';

const SAMPLE_BOM: CampaignBomV1 = {
  schema: CAMPAIGN_BOM_FORMAT,
  version: 2,
  id: 'q1-cloud-launch',
  name: 'Q1 Cloud Native Launch',
  communication: 'product-announce',
  fields: [
    { id: 'headline', label: 'Headline', type: 'text', required: true },
    { id: 'shortHeadline', label: 'Short Headline', type: 'text' },
    { id: 'ctaUrl', label: 'Landing URL', type: 'url', required: true },
    { id: 'heroPhoto', label: 'Hero Photo', type: 'asset' },
  ],
  matrix: {
    axes: [
      {
        id: 'locale',
        kind: 'locale',
        entries: [
          { id: 'en', locale: 'en-US', dir: 'ltr' },
          { id: 'de', locale: 'de-DE', dir: 'ltr', values: { headline: 'Cloud-Plattform der naechsten Generation fuer globale Teams', shortHeadline: 'Naechste Cloud-Generation' } },
        ],
      },
      {
        id: 'surface',
        kind: 'surface',
        entries: [
          { id: 'square', surface: 'social-square', channel: 'linkedin' },
          { id: 'story', surface: 'story', channel: 'linkedin' },
          { id: 'poster', surface: 'a3-portrait', format: 'pdf-cmyk', channel: 'print' },
        ],
      },
    ],
    exclude: [{ locale: 'de', surface: 'poster' }],
  },
  steps: [
    {
      id: 'qr',
      name: 'Channel QR',
      role: 'ingredient',
      toolId: 'qr-code',
      format: 'svg',
      bindings: [
        { input: 'url', from: { $utm: { field: 'ctaUrl', medium: 'qr' } } },
      ],
    },
    {
      id: 'card',
      name: 'Campaign Visual',
      role: 'deliverable',
      toolId: 'card',
      format: 'png',
      bindings: [
        { input: 'title', from: { $field: 'headline' } },
        { input: 'qr', from: { $step: 'qr' } },
        { input: 'bgAsset', from: { $field: 'heroPhoto' } },
        { input: 'ctaLink', from: { $utm: { field: 'ctaUrl', medium: 'social' } } },
      ],
      fallbacks: [
        { input: 'title', onFinding: 'text-overflow', candidates: [{ $field: 'shortHeadline' }] },
      ],
    },
  ],
  schedule: {
    publishAt: '2027-04-15T09:00:00Z',
    expiresAt: '2027-05-15T09:00:00Z',
    status: 'scheduled',
  },
  patches: {
    'keynote/en/square/card': { title: 'Custom Keynote LinkedIn Title' },
  },
};

test('expandCampaignBom deduplicates shared upstream ingredients, applies exclusions and detached patches, and checks rights windows', async () => {
  const plan = await expandCampaignBom(SAMPLE_BOM, {
    rows: [
      {
        id: 'keynote',
        headline: 'Next-Gen Cloud Platform for Global Creator Teams',
        shortHeadline: 'Next-Gen Cloud Platform',
        ctaUrl: 'https://example.org/launch',
        heroPhoto: 'inst/photo-keynote',
      },
    ],
    scheduleCheck: {
      assetRights: {
        'inst/photo-keynote': {
          label: 'Keynote Stage Photo',
          validUntil: '2027-05-01T00:00:00Z',
        },
      },
      campaignWindows: [
        { id: 'spring-launch', label: 'Spring Launch', from: '2027-04-01T00:00:00Z', to: '2027-04-30T23:59:59Z' },
      ],
    },
  });

  // 2 locales * 3 surfaces = 6 minus 1 excluded (de + poster) = 5 deliverable cells
  assert.equal(plan.cells.length, 5);
  assert.deepEqual(plan.cells.map((c) => c.cellCoordinate), [
    'keynote/en/square/card',
    'keynote/en/story/card',
    'keynote/en/poster/card',
    'keynote/de/square/card',
    'keynote/de/story/card',
  ]);

  // Square and Story in EN both share channel=linkedin and identical QR URL, so QR renders ONCE for (en, linkedin),
  // ONCE for (en, print), and ONCE for (de, linkedin) = 3 deduplicated ingredients instead of 5!
  assert.equal(plan.ingredients.length, 3);

  // Detached patch applied on keynote/en/square/card
  const patched = plan.cells.find((c) => c.cellCoordinate === 'keynote/en/square/card')!;
  assert.equal(patched.values.title, 'Custom Keynote LinkedIn Title');
  assert.deepEqual(patched.detachedFields, ['title']);
  assert.equal(patched.width, 1080);
  assert.equal(patched.height, 1080);

  // Rights expiry finding: expiresAt is 2027-05-15, while inst/photo-keynote expires 2027-05-01
  assert.equal(plan.scheduleFindings.length, 5);
  assert.equal(plan.scheduleFindings[0]?.code, 'schedule.rights-expired');
  assert.equal(plan.suggestedColourways['keynote/en/square/card'], 'spring-launch');
});

test('applyBomFallbacks steps down overflowing copy while respecting detached fields, and deriveReleasePacket synthesizes altText', async () => {
  const plan = await expandCampaignBom(SAMPLE_BOM, {
    rows: [{
      id: 'keynote',
      headline: 'Next-Gen Cloud Platform',
      shortHeadline: 'Cloud Platform',
      ctaUrl: 'https://example.org/launch',
    }],
  });

  const deStory = plan.cells.find((c) => c.cellCoordinate === 'keynote/de/story/card')!;
  const repaired = await applyBomFallbacks(
    deStory,
    [{ code: 'layout.text-overflow', tone: 'error', message: 'Title overflows 2 lines' }],
    (vals) => String(vals.title ?? '').length > 35
      ? [{ code: 'layout.text-overflow', tone: 'error' }]
      : [],
  );
  assert.equal(repaired.values.title, 'Naechste Cloud-Generation');
  assert.deepEqual(repaired.autoRepairs, [{ input: 'title', chosen: 'Naechste Cloud-Generation' }]);
  assert.equal(repaired.findings.length, 0);

  // Detached cell never overwrites user's explicit patch during auto-repair
  const enSquare = plan.cells.find((c) => c.cellCoordinate === 'keynote/en/square/card')!;
  const untouched = await applyBomFallbacks(
    enSquare,
    [{ code: 'layout.text-overflow', tone: 'error' }],
    () => [],
  );
  assert.equal(untouched.values.title, 'Custom Keynote LinkedIn Title');
  assert.equal(untouched.autoRepairs.length, 0);

  const packet = deriveReleasePacket(
    plan,
    { ...deStory, values: repaired.values },
    {
      filename: `${deStory.filenameStem}.png`,
      format: 'png',
      mime: 'image/png',
      width: deStory.width,
      height: deStory.height,
      unit: deStory.unit,
      sha256: 'e'.repeat(64),
      sizeBytes: 98304,
      c2paSigned: true,
    },
    { autoRepairs: repaired.autoRepairs, preflightStatus: 'clean' },
  );
  assert.equal(packet.editorial.title, 'Naechste Cloud-Generation');
  assert.ok(packet.editorial.altText?.includes('Naechste Cloud-Generation'));
  assert.match(packet.editorial.utmUrl ?? '', /utm_source=linkedin/);
  assert.match(packet.editorial.utmUrl ?? '', /utm_campaign=q1-cloud-launch/);
});

test('formatCampaignIcs emits RFC-5545 CRLF-folded VCALENDAR feed', () => {
  const ics = formatCampaignIcs([
    {
      uid: 'keynote-de-story-card',
      title: 'Campaign Visual (de-DE)',
      publishAt: '2027-04-15T09:00:00Z',
      durationMinutes: 45,
      channel: 'linkedin',
      locale: 'de-DE',
      status: 'approved',
      description: 'Coordinate: keynote/de/story/card\nReady for scheduled delivery with signed Release Packet.',
      url: 'https://work.example.org/#/campaigns/q1-cloud-launch',
    },
  ], { calendarName: 'Q1 Cloud Launch', nowIso: '2026-12-06T07:00:00Z' });

  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART:20270415T090000Z\r\n/);
  assert.match(ics, /DTEND:20270415T094500Z\r\n/);
  assert.match(ics, /STATUS:CONFIRMED\r\n/);
  assert.match(ics, /SUMMARY:\[LINKEDIN · de-DE\] Campaign Visual \(de-DE\)\r\n/);
  for (const line of ics.split('\r\n')) {
    assert.ok(Buffer.byteLength(line, 'utf8') <= 75, `ICS line exceeds 75 bytes: ${line}`);
  }
});

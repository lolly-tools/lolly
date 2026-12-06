// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMPAIGN_BOM_FORMAT,
  DATA_SOURCE_KINDS,
  RELEASE_PACKET_FORMAT,
  parseCampaignBomV1,
  parseDataSourceDescriptorV1,
  topologicalBomSteps,
  validateReleasePacketV1,
} from '../src/campaign-bom-v1.ts';

test('parseCampaignBomV1 validates multi-step composite BOMs and topological DAG ordering', () => {
  const bom = parseCampaignBomV1({
    schema: CAMPAIGN_BOM_FORMAT,
    version: 1,
    id: 'susecon-launch',
    name: 'SUSECON Coordinated Launch Kit',
    communication: 'event-promo',
    fields: [
      { id: 'headline', label: 'Headline', type: 'text', required: true, maxLength: 90 },
      { id: 'shortHeadline', label: 'Short Headline', type: 'text', maxLength: 48 },
      { id: 'ctaUrl', label: 'Registration URL', type: 'url', required: true },
      { id: 'speakerPhoto', label: 'Speaker Photo', type: 'asset' },
    ],
    matrix: {
      axes: [
        {
          id: 'locale',
          kind: 'locale',
          entries: [
            { id: 'en', locale: 'en-US', dir: 'ltr' },
            { id: 'de', locale: 'de-DE', dir: 'ltr', values: { headline: 'SUSECON 2027 jetzt live erleben' } },
            { id: 'ar', locale: 'ar', dir: 'rtl' },
          ],
        },
        {
          id: 'surface',
          kind: 'surface',
          entries: [
            { id: 'linkedin', surface: 'social-landscape', width: 1200, height: 628, unit: 'px', channel: 'linkedin' },
            { id: 'story', surface: 'story', width: 1080, height: 1920, unit: 'px', format: 'mp4', channel: 'instagram' },
            { id: 'poster', surface: 'a3-portrait', width: 297, height: 420, unit: 'mm', dpi: 300, format: 'pdf-cmyk', channel: 'print' },
          ],
        },
      ],
      exclude: [{ locale: 'ar', surface: 'poster' }],
      maxCells: 100,
    },
    steps: [
      {
        id: 'social-card',
        name: 'Social Announcement Card',
        role: 'deliverable',
        toolId: 'card',
        format: 'png',
        bindings: [
          { input: 'title', from: { $field: 'headline' } },
          { input: 'qrAsset', from: { $step: 'qr' } },
          { input: 'avatarAsset', from: { $step: 'ring' } },
        ],
        fallbacks: [
          { input: 'title', onFinding: 'text-overflow', candidates: [{ $field: 'shortHeadline' }] },
        ],
      },
      {
        id: 'qr',
        name: 'Tracked QR Code',
        role: 'ingredient',
        toolId: 'qr-code',
        format: 'svg',
        bindings: [
          { input: 'url', from: { $utm: { field: 'ctaUrl', medium: 'social', campaign: 'susecon-2027' } } },
        ],
      },
      {
        id: 'ring',
        name: 'Speaker Ring Badge',
        role: 'ingredient',
        toolId: 'work-avatar',
        format: 'png',
        bindings: [
          { input: 'photo', from: { $field: 'speakerPhoto' } },
        ],
      },
    ],
    schedule: {
      publishAt: '2027-03-10T09:00:00Z',
      embargoUntil: '2027-03-10T08:00:00Z',
      expiresAt: '2027-06-01T00:00:00Z',
      timezone: 'Europe/Berlin',
      status: 'scheduled',
    },
    patches: {
      'row-1/de/linkedin/social-card': { title: 'SUSECON 2027 Live' },
    },
  });

  const ordered = topologicalBomSteps(bom.steps);
  assert.deepEqual(
    ordered.map((x) => ({ id: x.step.id, depth: x.depth })),
    [
      { id: 'qr', depth: 1 },
      { id: 'ring', depth: 1 },
      { id: 'social-card', depth: 2 },
    ],
  );
});

test('parseCampaignBomV1 rejects cycles, deliverable-as-ingredient refs, and invalid schedule windows', () => {
  assert.throws(() => parseCampaignBomV1({
    schema: CAMPAIGN_BOM_FORMAT,
    version: 1,
    id: 'bad-cycle',
    name: 'Cycle',
    fields: [],
    steps: [
      { id: 'a', name: 'A', role: 'ingredient', toolId: 'qr-code', format: 'svg', bindings: [{ input: 'x', from: { $step: 'b' } }] },
      { id: 'b', name: 'B', role: 'ingredient', toolId: 'qr-code', format: 'svg', bindings: [{ input: 'x', from: { $step: 'a' } }] },
      { id: 'c', name: 'C', role: 'deliverable', toolId: 'card', format: 'png', bindings: [{ input: 'x', from: { $step: 'a' } }] },
    ],
  }), /Cycle detected/);

  assert.throws(() => parseCampaignBomV1({
    schema: CAMPAIGN_BOM_FORMAT,
    version: 1,
    id: 'bad-embargo',
    name: 'Embargo Violation',
    fields: [],
    steps: [{ id: 'c', name: 'C', role: 'deliverable', toolId: 'card', format: 'png' }],
    schedule: {
      embargoUntil: '2027-04-10T12:00:00Z',
      publishAt: '2027-04-09T12:00:00Z',
    },
  }), /publishAt cannot precede embargoUntil/);
});

test('validateReleasePacketV1 verifies sha256 digests and preflight status', () => {
  const pkt = validateReleasePacketV1({
    schema: RELEASE_PACKET_FORMAT,
    version: 1,
    bomId: 'susecon-launch',
    bomVersion: 1,
    editionDigest: 'a'.repeat(64),
    cellCoordinate: 'row-1/de/linkedin/social-card',
    stepId: 'social-card',
    toolId: 'card',
    channel: 'linkedin',
    locale: 'de-DE',
    media: {
      filename: 'row-1-de-linkedin-social-card.png',
      format: 'png',
      mime: 'image/png',
      width: 1200,
      height: 628,
      unit: 'px',
      sha256: 'b'.repeat(64),
      sizeBytes: 184210,
      c2paSigned: true,
    },
    editorial: {
      title: 'SUSECON 2027 Live',
      altText: 'SUSECON 2027 Live announcement card',
      utmUrl: 'https://example.com/register?utm_source=linkedin&utm_medium=social&utm_campaign=susecon-2027',
    },
    governance: {
      preflightStatus: 'clean',
      ingredientStepDigests: { qr: 'c'.repeat(64) },
    },
  });
  assert.equal(pkt.media.c2paSigned, true);
});

test('parseDataSourceDescriptorV1 validates tabular connectors and rejects secret-bearing keys', () => {
  assert.deepEqual(DATA_SOURCE_KINDS, ['csv', 'xlsx', 'google-sheets', 'airtable']);

  const sheets = parseDataSourceDescriptorV1({
    kind: 'google-sheets',
    spreadsheetId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms',
    range: "'Launch Sessions'!A2:H100",
    mapping: {
      keyColumn: 'Session ID',
      localeColumn: 'Locale',
      publishAtColumn: 'Go Live',
      channelColumn: 'Channel',
      fieldColumns: { headline: 'Session Title', ctaUrl: 'Landing Link' },
      statusWritebackColumn: 'Render Status',
      urlWritebackColumn: 'Asset URL',
    },
  });
  assert.equal(sheets.kind, 'google-sheets');
  assert.equal(sheets.mapping?.keyColumn, 'Session ID');

  const airtableBom = parseCampaignBomV1({
    schema: CAMPAIGN_BOM_FORMAT,
    version: 1,
    id: 'airtable-launch',
    name: 'Airtable Launch',
    dataSource: {
      kind: 'airtable',
      baseId: 'appAbCdEf12345678',
      table: 'Launch Calendar',
      view: 'Approved',
      filterByFormula: "{Status} = 'Ready'",
      statusWritebackColumn: 'Render Status',
    },
    fields: [{ id: 'headline', label: 'Headline', type: 'text' }],
    steps: [{ id: 'card', name: 'Card', role: 'deliverable', toolId: 'card', format: 'png' }],
  });
  assert.equal(airtableBom.dataSource?.kind, 'airtable');
  assert.equal(airtableBom.dataSource?.baseId, 'appAbCdEf12345678');

  for (const secretKey of ['apiKey', 'token', 'accessToken', 'bearer', 'pat', 'secret', 'authorization', 'password']) {
    assert.throws(
      () => parseDataSourceDescriptorV1({
        kind: 'airtable',
        baseId: 'appAbCdEf12345678',
        table: 'Sessions',
        [secretKey]: 'do-not-commit-me',
      }),
      /secret-bearing/i,
    );
  }

  assert.throws(
    () => parseDataSourceDescriptorV1({ kind: 'google-sheets', spreadsheetId: 'short' }),
    /spreadsheetId/,
  );
  assert.throws(
    () => parseDataSourceDescriptorV1({ kind: 'airtable', baseId: 'notAnAppId123', table: 'Sessions' }),
    /baseId/,
  );
  assert.throws(
    () => parseDataSourceDescriptorV1({ kind: 'google-sheets', spreadsheetId: '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms', range: 'Sheet1!A1:B2?alt=media' }),
    /range/,
  );
});

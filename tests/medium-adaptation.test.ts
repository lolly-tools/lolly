// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DESIGN_TEMPLATE_VERSION,
  EVENT_INTERCHANGE_FORMAT,
  KNOWN_MEDIUM_KINDS,
  MEDIUM_ADAPTATION_FORMAT,
  MEDIUM_REFERENCE_REGISTRY,
  SPOKEN_SUMMARY_HOOK_FORMAT,
  applySourceChange,
  buildBatchSeedForDestination,
  buildCreativeHistoryEdges,
  buildDesignDocumentForDestination,
  buildMediumReferenceSvg,
  clearDestinationOverride,
  commitCandidateRevision,
  compareSemanticOutputs,
  computeRelinkDiff,
  createDestinationPreset,
  createLinkedStory,
  detachDestination,
  escapeHtml,
  escapeJsonLdScript,
  expandCampaignBom,
  exportCampaignBomFromStory,
  getMediumReferenceSpec,
  isCalendarAdaptation,
  isMediumSupportedWithProof,
  isPhoneStoryAdaptation,
  isPrintAdaptation,
  isSlidesAdaptation,
  isSpokenSummaryAdaptation,
  isStructuredDataAdaptation,
  isUnknownAdaptation,
  isValidIanaTimeZone,
  isWebAdaptation,
  listMediumReferenceSpecs,
  mergeDestinationOverrides,
  parseLinkedStory,
  planSourceChange,
  protectedFieldsFromBoxes,
  relinkDestination,
  resolveEventDateRange,
  resolveLocalizedStory,
  resolveOverrideConflict,
  resolveZonedDateTime,
  sanitizeCalendarUrl,
  sanitizeLanguageTagStrict,
  sanitizeWebUrl,
  serializeLinkedStory,
  setDestinationOverride,
  validateLinkedStory,
  validateReferenceSpecForCategory,
  wrapTextLines,
  type ConstrainedObject,
  type LinkedStoryV1,
} from '../engine/src/index.ts';

function sampleStory(): LinkedStoryV1 {
  return createLinkedStory({
    eventId: 'summit-2026',
    revisionTimestampIso: '2026-05-01T12:00:00.000Z',
    sourceToolId: 'design',
    sourceTemplateVersion: DEFAULT_DESIGN_TEMPLATE_VERSION,
    title: 'Open Design Summit 2026',
    subtitle: 'Building shared craft across teams',
    caption: 'Join makers, editors, and engineers for hands-on workshops and live demos in Berlin.',
    venue: 'Hall A, Kraftwerk Berlin',
    zonedDates: {
      start: '2026-06-12T18:00',
      end: '2026-06-12T21:00',
      timeZone: 'Europe/Berlin',
    },
    url: 'https://lolly.tools/summit-2026',
    photo: {
      assetId: 'assets/summit-hero',
      alt: 'Stage lights illuminating the main hall',
      focalPoint: { x: 52, y: 40 },
    },
    credit: 'Photo: Ada Lovelace',
    language: 'en',
  });
}

function parseIcsProperties(ics: string): Array<{ name: string; params: string; value: string }> {
  const unfolded = ics.replace(/\r\n[ \t]/g, '');
  const lines = unfolded.split(/\r\n/).filter(Boolean);
  return lines.map((line) => {
    const colon = line.indexOf(':');
    const head = colon >= 0 ? line.slice(0, colon) : line;
    const value = colon >= 0 ? line.slice(colon + 1) : '';
    const semi = head.indexOf(';');
    const name = semi >= 0 ? head.slice(0, semi) : head;
    const params = semi >= 0 ? head.slice(semi + 1) : '';
    return { name, params, value };
  });
}

function parseUtcIcsStampMs(stamp: string): number {
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(stamp);
  assert.ok(m, `expected UTC stamp, got "${stamp}"`);
  return Date.UTC(
    Number(m[1]), Number(m[2]) - 1, Number(m[3]),
    Number(m[4]), Number(m[5]), Number(m[6]),
  );
}

test('three core medium interpretations produce real print, vertical story, calendar, Design doc, SVG proof, and Batch seed outputs', () => {
  const story = sampleStory();
  assert.equal(story.schema, MEDIUM_ADAPTATION_FORMAT);
  assert.equal(story.destinations.length, 3);

  const print = story.destinations.find((d) => d.medium === 'print')!;
  const phone = story.destinations.find((d) => d.medium === 'phone-story')!;
  const cal = story.destinations.find((d) => d.medium === 'calendar')!;

  // Catalog-backed vs engine-native distinction (H5)
  assert.equal(print.engineKind, 'catalog-tool');
  assert.equal(print.toolId, 'design');
  assert.equal(print.templateVersion, DEFAULT_DESIGN_TEMPLATE_VERSION);
  assert.equal(cal.engineKind, 'engine-native');

  assert.ok(isPrintAdaptation(print.adaptation));
  assert.equal(print.adaptation.unit, 'mm');
  assert.equal(print.adaptation.trimWidth, 210);
  assert.equal(print.adaptation.trimHeight, 297);
  assert.equal(print.adaptation.bleed, 3);
  assert.equal(print.adaptation.fullWidth, 216);
  assert.equal(print.adaptation.fullHeight, 303);
  assert.equal(print.adaptation.dpi, 300);
  assert.equal(print.adaptation.colorSpace, 'cmyk');
  assert.equal(print.adaptation.format, 'pdf-cmyk');

  // Renderable Design document, SVG proof, and Batch seed (H4)
  const printDoc = buildDesignDocumentForDestination(print);
  assert.ok(printDoc);
  assert.equal(printDoc.toolId, 'design');
  assert.equal(printDoc.unit, 'mm');
  assert.equal(printDoc.dpi, 300);
  assert.equal(printDoc.bleed, 3);
  assert.ok(printDoc.values.boxes.some((b) => b.kind === 'image'));
  const printSvg = buildMediumReferenceSvg(print);
  assert.ok(printSvg?.includes('https://lolly.tools/summit-2026') && printSvg.includes('Photo: Ada Lovelace'));
  const printSeed = buildBatchSeedForDestination(print);
  assert.ok(printSeed && printSeed.schema === 'lolly/batch-seed-v1' && printSeed.dpi === 300 && printSeed.unit === 'mm');

  // Inch-based print preset
  const usLetter = createDestinationPreset(story.source, {
    id: 'print-us',
    medium: 'print',
    options: { unit: 'in', trimWidth: 8.5, trimHeight: 11, bleed: 0.125, safeMargin: 0.5, dpi: 300 },
  });
  assert.ok(isPrintAdaptation(usLetter.adaptation));
  assert.equal(usLetter.adaptation.unit, 'in');
  assert.equal(usLetter.adaptation.fullWidth, 8.75);
  assert.equal(usLetter.adaptation.pixelWidth, 2625);

  assert.ok(isPhoneStoryAdaptation(phone.adaptation));
  assert.equal(phone.adaptation.aspectRatio, '9:16');
  assert.equal(phone.adaptation.width, 1080);
  assert.equal(phone.adaptation.height, 1920);
  assert.equal(phone.adaptation.reflow.fitsSafeBounds, true);
  assert.equal(phone.adaptation.pacing.reducedMotionFallback, 'static-frames');
  const storySvg = buildMediumReferenceSvg(phone, 0);
  assert.ok(storySvg?.includes('viewBox="0 0 1080 1920"'));

  assert.ok(isCalendarAdaptation(cal.adaptation));
  assert.equal(cal.adaptation.readyForIcs, true);
  assert.equal(cal.adaptation.icsFields?.timeZone, 'Europe/Berlin');
  assert.equal(cal.adaptation.icsFields?.location, 'Hall A, Kraftwerk Berlin');
  assert.equal(cal.adaptation.icsFields?.url, 'https://lolly.tools/summit-2026');
  // RFC-5545 UTC instants + genuine revision DTSTAMP (H2)
  const props = parseIcsProperties(cal.adaptation.icsText!);
  assert.equal(props.find((p) => p.name === 'DTSTAMP')?.value, '20260501T120000Z');
  assert.equal(props.find((p) => p.name === 'DTSTART')?.value, '20260612T160000Z');
  assert.equal(props.find((p) => p.name === 'DTEND')?.value, '20260612T190000Z');
  assert.equal(props.find((p) => p.name === 'X-WR-TIMEZONE')?.value, 'Europe/Berlin');
  assert.equal(props.some((p) => p.params.includes('TZID=')), false, 'no orphan TZID without VTIMEZONE');
});

test('H1: calendar URL rejects CRLF, lone CR, lone LF, and non-HTTP schemes, and validates LANGUAGE strictly', () => {
  for (const bad of [
    'https://example.org/\r\nX-INJECT:yes',
    'https://example.org/\rX-INJECT:yes',
    'https://example.org/\nX-INJECT:yes',
    'javascript:alert(1)',
    'not a url',
  ]) {
    const check = sanitizeCalendarUrl(bad);
    assert.equal(check.valid, false, `should reject "${JSON.stringify(bad)}"`);
    assert.equal(check.url, '');
  }

  const story = createLinkedStory({
    eventId: 'inject-test',
    title: 'Security Check',
    url: 'https://example.org/\r\nX-INJECT:yes',
    language: 'en;X-BAD=1',
    zonedDates: { start: '2026-06-12T18:00', end: '2026-06-12T19:00', timeZone: 'Europe/Berlin' },
  }, [{ id: 'cal-1', medium: 'calendar' }]);

  const cal = story.destinations[0]!;
  assert.ok(isCalendarAdaptation(cal.adaptation));
  const props = parseIcsProperties(cal.adaptation.icsText!);
  assert.equal(props.some((p) => p.name === 'X-INJECT'), false, 'CRLF injection must never emit a property');
  assert.equal(props.some((p) => p.name === 'URL'), false, 'unsafe URL must be omitted');
  assert.equal(props.find((p) => p.name === 'SUMMARY')?.params, 'LANGUAGE=en', 'malformed LANGUAGE falls back to safe tag');

  const val = validateLinkedStory(story);
  assert.ok(val.errors.some((e) => e.code === 'invalid-calendar-url'));
});

test('H2 & H3: DST fold round-trip preserves exact 60-minute separation, rejects invalid dates/durations/numeric offsets, and supports all-day VALUE=DATE', () => {
  // Codex H2 reproduction: New York Nov 1, 2026 01:30 + 60m across fall-back fold!
  const foldStory = createLinkedStory({
    eventId: 'ny-fold',
    revisionTimestampIso: '2026-10-15T09:00:00.000Z',
    title: 'DST Fold Check',
    zonedDates: {
      start: '2026-11-01T01:30',
      timeZone: 'America/New_York',
      defaultDurationMinutes: 60,
    },
  }, [{ id: 'cal-ny', medium: 'calendar' }]);

  const calNy = foldStory.destinations[0]!;
  assert.ok(isCalendarAdaptation(calNy.adaptation));
  assert.equal(calNy.adaptation.readyForIcs, true);
  const props = parseIcsProperties(calNy.adaptation.icsText!);
  const startMs = parseUtcIcsStampMs(props.find((p) => p.name === 'DTSTART')!.value);
  const endMs = parseUtcIcsStampMs(props.find((p) => p.name === 'DTEND')!.value);
  assert.equal((endMs - startMs) / 60_000, 60, 'exported ICS preserves exact 60-minute duration across DST fold');
  assert.equal(props.find((p) => p.name === 'DTSTAMP')?.value, '20261015T090000Z');

  // Explicit second occurrence of folded time is preserved
  const laterFold = resolveZonedDateTime('2026-11-01T01:30', 'America/New_York', { disambiguation: 'later' });
  assert.equal(laterFold.valid, true);
  assert.equal(laterFold.offsetMinutes, -300);
  assert.equal(laterFold.icsUtcStamp, '20261101T063000Z');

  // H3: Impossible Gregorian dates rejected (never treated as DST gap!)
  const feb30 = resolveZonedDateTime('2026-02-30', 'UTC');
  assert.equal(feb30.valid, false);
  assert.equal(feb30.dstTransition, 'none');
  assert.equal(resolveZonedDateTime('2026-02-29T10:00', 'Europe/Berlin').valid, false);
  assert.equal(resolveZonedDateTime('2024-02-29T10:00', 'Europe/Berlin').valid, true);

  // H3: Equal start/end rejected
  const zeroDur = resolveEventDateRange({
    start: '2026-06-12T18:00',
    end: '2026-06-12T18:00',
    timeZone: 'Europe/Berlin',
  });
  assert.equal(zeroDur.valid, false);

  // H3: Named IANA timezone rejects bare numeric offsets
  assert.equal(isValidIanaTimeZone('+05:30'), false);
  assert.equal(isValidIanaTimeZone('-04:00'), false);
  assert.equal(isValidIanaTimeZone('Europe/Berlin'), true);
  assert.equal(isValidIanaTimeZone('UTC'), true);

  // H3: Unbounded huge duration is safely clamped without throwing RangeError
  const hugeDur = resolveEventDateRange({
    start: '2026-06-12T18:00',
    timeZone: 'UTC',
    defaultDurationMinutes: 1e12,
  });
  assert.equal(hugeDur.valid, true);
  assert.equal(hugeDur.durationMinutes, 525_600);

  // H3: All-day event emits VALUE=DATE with exclusive end date
  const allDayStory = createLinkedStory({
    eventId: 'all-day-conf',
    title: 'Two-Day Summit',
    zonedDates: { start: '2026-06-12', end: '2026-06-13', allDay: true },
  }, [{ id: 'cal-all-day', medium: 'calendar' }]);
  const calAllDay = allDayStory.destinations[0]!;
  assert.ok(isCalendarAdaptation(calAllDay.adaptation));
  assert.equal(calAllDay.adaptation.readyForIcs, true);
  assert.match(calAllDay.adaptation.icsText!, /DTSTART;VALUE=DATE:20260612/);
  assert.match(calAllDay.adaptation.icsText!, /DTEND;VALUE=DATE:20260614/);
});

test('missing data is prompted ONLY at the destination that needs it', () => {
  const story = createLinkedStory({
    eventId: 'no-date-event',
    title: 'Poster First Event',
    venue: 'Main Atrium',
    photo: { assetId: 'hero-1' },
  }, [
    { id: 'print-1', medium: 'print' },
    { id: 'story-1', medium: 'phone-story' },
    { id: 'cal-1', medium: 'calendar' },
    { id: 'spoken-1', medium: 'spoken-summary' },
  ]);

  assert.equal(story.destinations.find((d) => d.id === 'print-1')!.missingPrompts.length, 0);
  assert.equal(story.destinations.find((d) => d.id === 'story-1')!.missingPrompts.length, 0);
  const calFields = story.destinations.find((d) => d.id === 'cal-1')!.missingPrompts.map((p) => p.field);
  assert.ok(calFields.includes('zonedDates.start'));
  assert.ok(calFields.includes('zonedDates.timeZone'));

  const spoken = story.destinations.find((d) => d.id === 'spoken-1')!;
  assert.deepEqual(spoken.missingPrompts.map((p) => p.field), ['photo.alt']);
  assert.ok(isSpokenSummaryAdaptation(spoken.adaptation));
  assert.equal(spoken.adaptation.hookFormat, SPOKEN_SUMMARY_HOOK_FORMAT);
  assert.equal(spoken.adaptation.readyForPlan430, true);
});

test('precise invalidation: venue-only change updates venue readers while retaining caption override, credit-only change updates only credit readers', () => {
  let story = sampleStory();
  story = setDestinationOverride(story, 'phone-story', 'caption', 'Swipe up for Berlin workshop seats!', { actor: 'editor' });

  const venuePlan = planSourceChange(story, { venue: 'Hall C, Station Berlin' });
  assert.deepEqual(venuePlan.changedFields, ['venue']);
  assert.deepEqual(venuePlan.invalidatedIds.sort(), ['calendar-invite', 'phone-story', 'print-piece']);

  story = applySourceChange(story, { venue: 'Hall C, Station Berlin' }).story;
  const phoneAfterVenue = story.destinations.find((d) => d.id === 'phone-story')!;
  assert.ok(isPhoneStoryAdaptation(phoneAfterVenue.adaptation));
  assert.equal(phoneAfterVenue.adaptation.fields.venue, 'Hall C, Station Berlin');
  assert.equal(phoneAfterVenue.adaptation.fields.caption, 'Swipe up for Berlin workshop seats!');

  const creditPlan = planSourceChange(story, { credit: 'Photo: Grace Hopper' });
  assert.deepEqual(creditPlan.invalidatedIds, ['print-piece']);
  assert.deepEqual(creditPlan.unaffectedIds.sort(), ['calendar-invite', 'phone-story']);

  const calBeforeCredit = story.destinations.find((d) => d.id === 'calendar-invite')!;
  story = applySourceChange(story, { credit: 'Photo: Grace Hopper' }).story;
  const calAfterCredit = story.destinations.find((d) => d.id === 'calendar-invite')!;
  assert.equal(calAfterCredit.semanticDigest, calBeforeCredit.semanticDigest);

  story = clearDestinationOverride(story, 'phone-story', 'caption');
  const phoneReset = story.destinations.find((d) => d.id === 'phone-story')!;
  assert.ok(isPhoneStoryAdaptation(phoneReset.adaptation));
  assert.equal(phoneReset.adaptation.fields.caption, story.source.caption);
});

test('C2: ALL mutation paths (override, clear, conflict resolution, relink) obey delivery holds and never leak held source edits into published snapshots', () => {
  for (const status of ['in-review', 'approved', 'queued', 'scheduled', 'published', 'delivered'] as const) {
    let story = createLinkedStory({
      eventId: `hold-${status}`,
      title: 'Published Event',
      caption: 'Original description',
      venue: 'Old Venue',
      zonedDates: { start: '2026-09-10T10:00', end: '2026-09-10T11:30', timeZone: 'Europe/Berlin' },
    }, [
      {
        id: 'cal-held',
        medium: 'calendar',
        delivery: { status, approvalId: status === 'approved' ? 'appr-1' : undefined },
      },
    ]);

    // 1) Source change to venue "New Venue" is held
    story = applySourceChange(story, { venue: 'New Venue' }).story;
    const afterSource = story.destinations[0]!;
    assert.ok(isCalendarAdaptation(afterSource.adaptation));
    assert.equal(afterSource.adaptation.icsFields?.location, 'Old Venue');

    // 2) Codex C2 reproduction: editing description on held calendar MUST NOT incorporate "New Venue" or mutate live description!
    story = setDestinationOverride(story, 'cal-held', 'description', 'Updated description');
    const afterOverride = story.destinations[0]!;
    assert.ok(isCalendarAdaptation(afterOverride.adaptation));
    assert.equal(afterOverride.adaptation.icsFields?.location, 'Old Venue', `${status}: live venue unchanged after override`);
    assert.equal(afterOverride.adaptation.icsFields?.description, 'Original description', `${status}: live description unchanged after override`);
    assert.equal(afterOverride.delivery.status, status);
    const candidates = afterOverride.delivery.candidateRevisions ?? [];
    assert.ok(candidates.length >= 2, 'immutable candidate revisions retained separately');
    const overrideCand = candidates.find((c) => c.reason === 'override')!;
    assert.ok(isCalendarAdaptation(overrideCand.adaptation));
    assert.equal(overrideCand.adaptation.icsFields?.location, 'Old Venue', 'override candidate did not pull in held venue');
    assert.equal(overrideCand.adaptation.icsFields?.description, 'Updated description');
    // Honest offline proposal: no fabricated server queuedRevisionId!
    assert.equal(overrideCand.decisionSyncState, 'local-proposal');
    assert.equal(afterOverride.delivery.queuedRevisionId, undefined);

    // 3) clearDestinationOverride also respects hold
    story = clearDestinationOverride(story, 'cal-held', 'description');
    const afterClear = story.destinations[0]!;
    assert.ok(isCalendarAdaptation(afterClear.adaptation));
    assert.equal(afterClear.adaptation.icsFields?.location, 'Old Venue');

    // 4) Detach-copy decision keeps live published snapshot untouched, then relinkDestination respects hold!
    story = applySourceChange(story, { title: 'Renamed Event' }, {
      deliveryDecisions: { 'cal-held': 'detach-copy' },
    }).story;
    story = relinkDestination(story, 'cal-held', { fieldChoices: { location: 'accept-source' } }).story;
    const afterRelink = story.destinations[0]!;
    assert.ok(isCalendarAdaptation(afterRelink.adaptation));
    assert.equal(afterRelink.adaptation.icsFields?.location, 'Old Venue', `${status}: relink cannot mutate held output silently`);

    // 5) Explicit revision-specific commit promotes ONLY the selected candidate
    const relinkCand = (afterRelink.delivery.candidateRevisions ?? []).find((c) => c.reason === 'relink')!;
    assert.ok(relinkCand);
    const committed = commitCandidateRevision(story, 'cal-held', relinkCand.candidateId, { nextStatus: 'ready' });
    const afterCommit = committed.destinations[0]!;
    assert.equal(afterCommit.delivery.status, 'ready');
    assert.ok(isCalendarAdaptation(afterCommit.adaptation));
    assert.equal(afterCommit.adaptation.icsFields?.location, 'New Venue');
  }
});

test('H7: Plan 426 required words survive later geometry constraints on the same field, and personal words require explicit release', () => {
  const boxes: ConstrainedObject[] = [
    {
      id: 'headline-box',
      kind: 'text',
      name: 'Headline',
      text: 'Approved Legal Title 2026',
      keepConstraints: {
        version: 1,
        items: [
          {
            id: 'req-title-words',
            objectId: 'headline-box',
            kind: 'words',
            tier: 'required',
            expected: { text: 'Approved Legal Title 2026' },
            authority: { source: 'Legal template', sourceKind: 'template', whoMayChange: 'Legal counsel', ruleId: 'legal-01' },
          },
          // Later geometry constraint on the SAME object/field must NOT mask required words!
          {
            id: 'pers-title-pos',
            objectId: 'headline-box',
            kind: 'position',
            tier: 'personal',
            expected: { position: { x: 20, y: 40 } },
          },
        ],
      },
    },
    {
      id: 'caption-box',
      kind: 'text',
      name: 'Caption',
      text: 'Pinned personal sentence.',
      keepConstraints: {
        version: 1,
        items: [{
          id: 'pers-caption-words',
          objectId: 'caption-box',
          kind: 'words',
          tier: 'personal',
          expected: { text: 'Pinned personal sentence.' },
        }],
      },
    },
  ];

  const protections = protectedFieldsFromBoxes(boxes, {
    'headline-box': 'title',
    'caption-box': 'caption',
  });
  assert.equal(protections.length, 3);

  let story = createLinkedStory({
    eventId: 'protected-event',
    title: 'Approved Legal Title 2026',
    caption: 'Pinned personal sentence.',
    venue: 'Hall 1',
    protections,
  });

  const plan = planSourceChange(story, { title: 'Unapproved Rewrite', caption: 'Different caption' });
  const printImpact = plan.destinations.find((d) => d.destinationId === 'print-piece')!;
  assert.equal(printImpact.status, 'skipped-by-protection-or-override');
  assert.equal(printImpact.skippedProtected.length, 2);

  // Attempting to override personal words WITHOUT releasePersonalProtection does not create a ghost override
  story = setDestinationOverride(story, 'print-piece', 'caption', 'Silent personal edit');
  assert.equal(story.destinations.find((d) => d.id === 'print-piece')!.overrides.caption, undefined);

  // Explicit personal pin release succeeds for personal words
  story = setDestinationOverride(story, 'print-piece', 'caption', 'Intentional edit', { releasePersonalProtection: true });
  const printAfterRelease = story.destinations.find((d) => d.id === 'print-piece')!;
  assert.ok(isPrintAdaptation(printAfterRelease.adaptation));
  assert.equal(printAfterRelease.adaptation.fields.caption, 'Intentional edit');

  // Required words still cannot be released even with releasePersonalProtection: true
  story = setDestinationOverride(story, 'print-piece', 'title', 'Blocked', { releasePersonalProtection: true });
  const printStillLegal = story.destinations.find((d) => d.id === 'print-piece')!;
  assert.ok(isPrintAdaptation(printStillLegal.adaptation));
  assert.equal(printStillLegal.adaptation.fields.title, 'Approved Legal Title 2026');
});

test('H6: Campaign BOM export preserves local overrides, protected text, independent copies, localized values, and held deliveries through expandCampaignBom()', async () => {
  let story = createLinkedStory({
    eventId: 'bom-integrity',
    title: 'Shared Title',
    caption: 'Shared Caption',
    venue: 'Shared Venue',
    language: 'en',
    translations: { ar: { title: 'عنوان عربي', caption: 'وصف عربي', venue: 'قاعة' } },
    protections: [{
      field: 'title',
      constraintId: 'req-1',
      kind: 'words',
      tier: 'required',
      expectedText: 'Shared Title',
    }],
  }, [
    { id: 'print-local', medium: 'print', mode: 'linked' },
    { id: 'print-copy', medium: 'print', mode: 'copy' },
    { id: 'story-ar', medium: 'phone-story', mode: 'linked', targetLanguage: 'ar' },
  ]);

  story = setDestinationOverride(story, 'print-local', 'caption', 'Local Print Override');
  const bom = exportCampaignBomFromStory(story);

  // Expand with DIFFERENT row values to prove frozen/overridden/protected/localized fields are NOT clobbered!
  const expanded = await expandCampaignBom(bom, {
    rows: [{ id: 'row-1', title: 'MUTATED TITLE', caption: 'MUTATED CAPTION', venue: 'Updated Venue' }],
  });

  const localCell = expanded.cells.find((c) => c.stepId === 'print-local')!;
  const copyCell = expanded.cells.find((c) => c.stepId === 'print-copy')!;
  const arCell = expanded.cells.find((c) => c.stepId === 'story-ar')!;

  assert.equal(localCell.values.caption, 'Local Print Override', 'overridden caption survives BOM expansion');
  assert.equal(localCell.values.title, 'Shared Title', 'protected title survives BOM expansion');
  assert.equal(localCell.values.venue, 'Updated Venue', 'unprotected linked venue updates via BOM binding');
  assert.equal(copyCell.values.venue, 'Shared Venue', 'independent copy stays frozen through BOM expansion');
  assert.equal(arCell.values.title, 'Shared Title', 'required words rule holds across locales');
  assert.equal(arCell.values.caption, 'وصف عربي', 'localized caption is not overwritten by source-language row');
  assert.equal(arCell.values.venue, 'قاعة', 'localized venue is not overwritten by source-language row');
});

test('M2 & M3: unknown future mediums survive 3 consecutive round trips verbatim, and detached English copy stays LTR when source switches to Arabic', () => {
  const basePayload = serializeLinkedStory(sampleStory());
  (basePayload.destinations as Array<Record<string, unknown>>).push({
    id: 'spatial-1',
    medium: 'spatial-ar-kiosk',
    label: 'AR Kiosk',
    mode: 'linked',
    toolId: 'ar-studio',
    templateVersion: '3.0.0',
    futureCameraRig: { fov: 55 },
    adaptation: { foo: 1, nested: { anchors: [1, 2, 3] } },
  });

  // 3 consecutive round trips: zero recursive wrapping!
  let wire = JSON.stringify(basePayload);
  for (let round = 0; round < 3; round++) {
    const parsed = parseLinkedStory(wire);
    const spatial = parsed.destinations.find((d) => d.id === 'spatial-1')!;
    assert.ok(isUnknownAdaptation(spatial.adaptation));
    assert.deepEqual(spatial.adaptation.rawPayload, { foo: 1, nested: { anchors: [1, 2, 3] } });
    const reserialized = serializeLinkedStory(parsed);
    const wireDest = (reserialized.destinations as Array<Record<string, unknown>>).find((d) => d.id === 'spatial-1')!;
    assert.deepEqual(wireDest.adaptation, { foo: 1, nested: { anchors: [1, 2, 3] } });
    wire = JSON.stringify(reserialized);
  }

  // M3 reproduction: detach English print piece, switch source to Arabic, serialize & reopen -> detached print stays LTR!
  let story = sampleStory();
  story = detachDestination(story, 'print-piece');
  story = applySourceChange(story, { language: 'ar', title: 'قمة التصميم' }).story;

  const reopened = parseLinkedStory(JSON.stringify(serializeLinkedStory(story)));
  const printReopened = reopened.destinations.find((d) => d.id === 'print-piece')!;
  assert.ok(isPrintAdaptation(printReopened.adaptation));
  assert.equal(printReopened.adaptation.direction, 'ltr', 'detached English print piece stays LTR after offline reopen');
  assert.equal(printReopened.translationStatus.resolvedLanguage, 'en');
});

test('M5: anonymous conflicting overrides surface conflicts, pre-existing overrides survive detach/relink, and clearing copy override restores detached baseline', () => {
  let story = sampleStory();
  // Two competing overrides with NO actor and NO timestamp!
  story = setDestinationOverride(story, 'phone-story', 'caption', 'First anonymous edit');
  story = mergeDestinationOverrides(story, 'phone-story', {
    caption: { field: 'caption', sourceField: 'caption', value: 'Second anonymous edit', baseSourceRevision: 1 },
  });
  const phone = story.destinations.find((d) => d.id === 'phone-story')!;
  assert.equal(phone.overrideConflicts.length, 1);
  assert.equal(phone.overrideConflicts[0]!.status, 'unresolved');

  story = resolveOverrideConflict(story, 'phone-story', phone.overrideConflicts[0]!.id, 'keep-local');

  // Pre-existing override existed BEFORE detach -> must default to keep-as-override on relink!
  story = detachDestination(story, 'phone-story');
  story = applySourceChange(story, { venue: 'Hall Z' }).story;

  const diff = computeRelinkDiff(story, 'phone-story');
  const captionDiff = diff.fields.find((f) => f.targetInput === 'caption')!;
  assert.equal(captionDiff.recommendedChoice, 'keep-as-override', 'pre-existing override is preserved by default');
  assert.equal(diff.fields.find((f) => f.targetInput === 'venue')?.recommendedChoice, 'accept-source');

  // Clearing a post-detach edit on a detached copy restores its detachedSnapshot value
  story = setDestinationOverride(story, 'phone-story', 'venue', 'Temp Copy Venue');
  story = clearDestinationOverride(story, 'phone-story', 'venue');
  const phoneCleared = story.destinations.find((d) => d.id === 'phone-story')!;
  assert.ok(isPhoneStoryAdaptation(phoneCleared.adaptation));
  assert.equal(phoneCleared.adaptation.fields.venue, 'Hall A, Kraftwerk Berlin');

  // Relinking with default recommendations keeps the pre-existing caption override and updates venue!
  const relinked = relinkDestination(story, 'phone-story').story;
  const phoneRelinked = relinked.destinations.find((d) => d.id === 'phone-story')!;
  assert.ok(isPhoneStoryAdaptation(phoneRelinked.adaptation));
  assert.equal(phoneRelinked.adaptation.fields.caption, 'First anonymous edit');
  assert.equal(phoneRelinked.adaptation.fields.venue, 'Hall Z');
});

test('M6 & L1: duplicate destination IDs fail validation and block mutation, cycles/depth validate iteratively, and grapheme-safe wrapping handles emoji, Arabic, CJK, and unbroken URLs', () => {
  // Duplicate IDs
  const dup = createLinkedStory({ eventId: 'dup-test', title: 'Dup' }, [
    { id: 'same-id', medium: 'print', delivery: { status: 'published' } },
    { id: 'same-id', medium: 'print', delivery: { status: 'draft' } },
  ]);
  const dupVal = validateLinkedStory(dup);
  assert.equal(dupVal.valid, false);
  assert.ok(dupVal.errors.some((e) => e.code === 'duplicate-destination-id'));
  assert.throws(() => applySourceChange(dup, { venue: 'New' }), /duplicate destination id/i);

  // Cycle & depth & unavailable catalog tool
  const cyclic = createLinkedStory({ eventId: 'cycle-test', title: 'Cycle' }, [
    { id: 'a', medium: 'print', dependsOn: ['b'] },
    { id: 'b', medium: 'phone-story', dependsOn: ['a'] },
  ]);
  assert.ok(validateLinkedStory(cyclic).errors.some((e) => e.code === 'dependency-cycle'));

  const unavail = createLinkedStory({ eventId: 'tool-test', title: 'Tools' }, [
    { id: 'linked-missing', medium: 'print', toolId: 'missing-tool', mode: 'linked' },
    { id: 'copy-missing', medium: 'print', toolId: 'missing-tool', mode: 'copy' },
    { id: 'cal-native', medium: 'calendar', mode: 'linked' },
  ]);
  const unavailRes = validateLinkedStory(unavail, { availableTools: ['design'] });
  assert.ok(unavailRes.errors.some((e) => e.code === 'unavailable-tool' && e.destinationId === 'linked-missing'));
  assert.ok(unavailRes.warnings.some((w) => w.code === 'unavailable-tool' && w.destinationId === 'copy-missing'));
  // Engine-native calendar does NOT fail availableTools check!
  assert.equal(unavailRes.errors.some((e) => e.destinationId === 'cal-native' && e.code === 'unavailable-tool'), false);

  // L1: Grapheme-safe wrapping preserves ZWJ emoji and splits long URLs after prior words
  const wrappedUrl = wrapTextLines('Visit https://lolly.tools/very-long-event-registration-link-2026', 14);
  assert.ok(wrappedUrl.every((line) => Array.from(line).length <= 14), `every line <= 14 graphemes: ${JSON.stringify(wrappedUrl)}`);

  const wrappedEmoji = wrapTextLines('👩‍💻👩‍💻👩‍💻👩‍💻👩‍💻👩‍💻👩‍💻👩‍💻👩‍💻', 8);
  assert.equal(wrappedEmoji.join(''), '👩‍💻👩‍💻👩‍💻👩‍💻👩‍💻👩‍💻👩‍💻👩‍💻👩‍💻', 'ZWJ emoji sequence never broken');
  assert.ok(wrappedEmoji.every((line) => !line.includes('\uFFFD')));

  // L1: Non-9:16 height is normalized to 9:16 with warning
  const nonRatio = createDestinationPreset(sampleStory().source, {
    id: 'story-ratio',
    medium: 'phone-story',
    options: { width: 1080, height: 1080 },
  });
  assert.ok(isPhoneStoryAdaptation(nonRatio.adaptation));
  assert.equal(nonRatio.adaptation.height, 1920);
  assert.ok(nonRatio.adaptation.warnings.some((w) => w.includes('9:16')));
});

test('RTL text, missing translations, Plan 431 lineage, and offline semantic comparison', () => {
  const story = createLinkedStory({
    eventId: 'global-summit',
    title: 'Global Makers Summit',
    caption: 'Two days of open craft.',
    venue: 'Convention Center',
    credit: 'Photo: Samira',
    language: 'en',
    translations: { ar: { title: 'قمة الصناع العالمية' } },
  }, [
    { id: 'ar-story', medium: 'phone-story', targetLanguage: 'ar' },
    { id: 'de-print', medium: 'print', targetLanguage: 'de' },
  ]);

  const arStory = story.destinations.find((d) => d.id === 'ar-story')!;
  assert.equal(arStory.translationStatus.direction, 'rtl');
  assert.equal(arStory.translationStatus.complete, false);
  assert.ok(arStory.translationStatus.missingFields.includes('caption'));

  const complete = resolveLocalizedStory({
    ...story.source,
    translations: { ar: { title: 'قمة', caption: 'يومان', venue: 'مركز', credit: 'تصوير' } },
  }, 'ar');
  assert.equal(complete.translationStatus.complete, true);

  const reopened = parseLinkedStory(JSON.stringify(serializeLinkedStory(story)));
  assert.equal(compareSemanticOutputs(story, reopened).equivalent, true);

  const edges = buildCreativeHistoryEdges(story, { at: 1734667200000, actorName: 'Maker' });
  assert.equal(edges.length, 3);
  assert.equal(edges[0]!.action, 'source');
});

test('R2 regressions: promoted description override never leaks held venue on reopen or BOM expansion; promoted relink/conflict/personal-release retain full state; held DTSTAMP stays immutable; duplicate IDs blocked in commitCandidateRevision; verbatim wrapper-shaped unknown payload; rejects en-12', async () => {
  // 1) Critical C2 + H2: published calendar venue Old -> source venue New (held) -> promote description override ONLY
  let story = createLinkedStory({
    eventId: 'r2-promote-leak',
    revisionTimestampIso: '2026-01-01T00:00:00.000Z',
    title: 'Keynote',
    caption: 'Old description',
    venue: 'Old',
    zonedDates: { start: '2026-09-10T10:00', end: '2026-09-10T11:00', timeZone: 'Europe/Berlin' },
  }, [
    { id: 'cal-pub', medium: 'calendar', delivery: { status: 'published' } },
  ]);

  const initialCal = story.destinations[0]!;
  assert.ok(isCalendarAdaptation(initialCal.adaptation));
  assert.equal(initialCal.adaptation.icsFields?.dtStampUtc, '20260101T000000Z');

  // Unapproved source change to venue 'New' at later timestamp
  story = applySourceChange(story, {
    venue: 'New',
    revisionTimestampIso: '2026-02-01T00:00:00.000Z',
  }).story;

  // R2 #3: Held calendar DTSTAMP and semantic digest MUST stay unchanged after serialize -> parse!
  const heldBeforeReopen = story.destinations[0]!;
  const heldReopened = parseLinkedStory(JSON.stringify(serializeLinkedStory(story))).destinations[0]!;
  assert.ok(isCalendarAdaptation(heldReopened.adaptation));
  assert.equal(heldReopened.adaptation.icsFields?.dtStampUtc, '20260101T000000Z', 'held DTSTAMP unchanged on reopen');
  assert.equal(heldReopened.semanticDigest, heldBeforeReopen.semanticDigest, 'held semantic digest unchanged on reopen');

  // Override ONLY description, then promote ONLY the description override candidate!
  story = setDestinationOverride(story, 'cal-pub', 'description', 'Edited description');
  const descCand = (story.destinations[0]!.delivery.candidateRevisions ?? []).find((c) => c.reason === 'override')!;
  assert.ok(descCand);
  const promoted = commitCandidateRevision(story, 'cal-pub', descCand.candidateId, { nextStatus: 'ready' });

  // R2 #1a: After serialize -> parseLinkedStory, promoted calendar MUST STILL have venue 'Old' (never leak 'New')!
  const reopenedPromoted = parseLinkedStory(JSON.stringify(serializeLinkedStory(promoted)));
  const calAfterReopen = reopenedPromoted.destinations[0]!;
  assert.ok(isCalendarAdaptation(calAfterReopen.adaptation));
  assert.equal(calAfterReopen.adaptation.icsFields?.location, 'Old', 'reopen must not leak unapproved venue New');
  assert.equal(calAfterReopen.adaptation.icsFields?.description, 'Edited description');
  assert.equal(calAfterReopen.adaptation.icsFields?.dtStampUtc, '20260101T000000Z');

  // R2 #1b: Campaign BOM expansion of promoted story MUST ALSO retain venue 'Old'!
  const bom = exportCampaignBomFromStory(promoted);
  const expanded = await expandCampaignBom(bom, {
    rows: [{ id: 'r1', title: 'Keynote', caption: 'Old description', venue: 'New' }],
  });
  assert.equal(expanded.cells[0]!.values.location, 'Old', 'BOM expansion must not leak unapproved venue New');

  // 2) R2 #2: Candidate promotion preserves relink mode, resolved conflicts, and released personal protection across reopen!
  let s2 = createLinkedStory({
    eventId: 'r2-mutation-state',
    title: 'Original Personal Title',
    caption: 'Cap',
    venue: 'Hall 1',
    protections: [{
      field: 'title',
      constraintId: 'pers-title',
      kind: 'words',
      tier: 'personal',
      expectedText: 'Original Personal Title',
    }],
  }, [
    { id: 'p-relink', medium: 'print', mode: 'copy', delivery: { status: 'approved' } },
    { id: 'p-conflict', medium: 'print', mode: 'linked', delivery: { status: 'approved' } },
    { id: 'p-personal', medium: 'print', mode: 'linked', delivery: { status: 'approved' } },
  ]);

  // 2a) Relink candidate promotion switches mode to 'linked' and persists across reopen
  s2 = relinkDestination(s2, 'p-relink').story;
  const relinkCand = (s2.destinations.find((d) => d.id === 'p-relink')!.delivery.candidateRevisions ?? [])[0]!;
  s2 = commitCandidateRevision(s2, 'p-relink', relinkCand.candidateId);
  const s2Reopened1 = parseLinkedStory(JSON.stringify(serializeLinkedStory(s2)));
  assert.equal(s2Reopened1.destinations.find((d) => d.id === 'p-relink')?.mode, 'linked', 'promoted relink persists linked mode');

  // 2b) Conflict resolution candidate promotion persists conflict as 'resolved' across reopen
  let sConflict = createLinkedStory({ eventId: 'r2-conf', title: 'T', caption: 'C' }, [
    { id: 'p-c', medium: 'print', mode: 'linked', overrides: { caption: { field: 'caption', sourceField: 'caption', value: 'V1', baseSourceRevision: 1 } }, delivery: { status: 'approved' } },
  ]);
  sConflict = mergeDestinationOverrides(sConflict, 'p-c', {
    caption: { field: 'caption', sourceField: 'caption', value: 'V2', baseSourceRevision: 1 },
  });
  const confId = sConflict.destinations[0]!.overrideConflicts[0]!.id;
  sConflict = resolveOverrideConflict(sConflict, 'p-c', confId, 'take-incoming');
  const confCand = (sConflict.destinations[0]!.delivery.candidateRevisions ?? [])[0]!;
  sConflict = commitCandidateRevision(sConflict, 'p-c', confCand.candidateId);
  const sConflictReopened = parseLinkedStory(JSON.stringify(serializeLinkedStory(sConflict)));
  assert.equal(sConflictReopened.destinations[0]!.overrideConflicts[0]!.status, 'resolved', 'promoted conflict stays resolved on reopen');

  // 2c) Released personal protection promotion persists across reopen
  s2 = setDestinationOverride(s2, 'p-personal', 'title', 'Released Title', { releasePersonalProtection: true });
  const persCand = (s2.destinations.find((d) => d.id === 'p-personal')!.delivery.candidateRevisions ?? [])[0]!;
  s2 = commitCandidateRevision(s2, 'p-personal', persCand.candidateId);
  const s2Reopened2 = parseLinkedStory(JSON.stringify(serializeLinkedStory(s2)));
  const pPers = s2Reopened2.destinations.find((d) => d.id === 'p-personal')!;
  assert.ok(isPrintAdaptation(pPers.adaptation));
  assert.equal(pPers.adaptation.fields.title, 'Released Title', 'released personal pin survives reopen after promotion');

  // 3) R2 #7 (M6): commitCandidateRevision rejects duplicate destination IDs!
  const dupStory = createLinkedStory({ eventId: 'r2-dup-commit', title: 'Dup' }, [
    { id: 'dup', medium: 'print', delivery: { status: 'published', candidateRevisions: [descCand] } },
    { id: 'dup', medium: 'print', delivery: { status: 'published', candidateRevisions: [descCand] } },
  ]);
  assert.throws(() => commitCandidateRevision(dupStory, 'dup', descCand.candidateId), /duplicate destination id/i);

  // 4) R2 #8a (M2): Verbatim unknown payload shaped like a wrapper keeps ALL properties untouched!
  const wireWrapper = serializeLinkedStory(sampleStory());
  const wrapperLikePayload = { kind: 'future', preserved: true, rawPayload: { foo: 1 }, extra: 123 };
  (wireWrapper.destinations as Array<Record<string, unknown>>).push({
    id: 'future-wrapper',
    medium: 'future',
    label: 'Future Wrapper',
    mode: 'linked',
    toolId: 'future-tool',
    templateVersion: '4.0.0',
    adaptation: wrapperLikePayload,
  });
  const parsedWrap = parseLinkedStory(JSON.stringify(wireWrapper));
  const serializedWrap = serializeLinkedStory(parsedWrap);
  const outWrapDest = (serializedWrap.destinations as Array<Record<string, unknown>>).find((d) => d.id === 'future-wrapper')!;
  assert.deepEqual(outWrapDest.adaptation, wrapperLikePayload, 'wrapper-shaped future payload preserved verbatim');

  // 5) R2 #8b (H1): Strict BCP-47 rejects malformed 2-digit region tag "en-12" while keeping valid "es-419" and "zh-Hans-CN"
  const badLangStory = createLinkedStory({
    eventId: 'r2-lang',
    title: 'Lang Check',
    language: 'en-12',
    zonedDates: { start: '2026-06-12T10:00', end: '2026-06-12T11:00', timeZone: 'UTC' },
  }, [{ id: 'c1', medium: 'calendar' }]);
  const c1 = badLangStory.destinations[0]!;
  assert.ok(isCalendarAdaptation(c1.adaptation));
  assert.equal(c1.adaptation.icsFields?.language, 'en', 'malformed BCP-47 en-12 rejected and falls back to en');

  const validLangStory = createLinkedStory({
    eventId: 'r2-lang-ok',
    title: 'Lang OK',
    language: 'es-419',
    zonedDates: { start: '2026-06-12T10:00', end: '2026-06-12T11:00', timeZone: 'UTC' },
  }, [{ id: 'c2', medium: 'calendar' }]);
  const c2 = validLangStory.destinations[0]!;
  assert.ok(isCalendarAdaptation(c2.adaptation));
  assert.equal(c2.adaptation.icsFields?.language, 'es-419', 'valid UN M.49 region tag es-419 accepted');

  // 6) R3 regression (C2/H6): unaffected linked calendar after credit-only source change keeps BOM bindings!
  let unaffectedStory = createLinkedStory({
    eventId: 'r3-credit-only',
    title: 'Test',
    venue: 'Old',
    credit: 'Photo: One',
    zonedDates: { start: '2026-06-12T10:00', end: '2026-06-12T11:00', timeZone: 'UTC' },
  }, [
    { id: 'p-1', medium: 'print', mode: 'linked' },
    { id: 'cal-1', medium: 'calendar', mode: 'linked' },
  ]);
  unaffectedStory = applySourceChange(unaffectedStory, { credit: 'Photo: Two' }).story;
  const calUnaffected = unaffectedStory.destinations.find((d) => d.id === 'cal-1')!;
  assert.equal(calUnaffected.sourceRevision, 1, 'unaffected calendar stays at rev 1');
  assert.equal(calUnaffected.snapshotPinned, undefined, 'unaffected calendar is NOT marked snapshotPinned');

  const unaffectedBom = exportCampaignBomFromStory(unaffectedStory);
  const expandedUnaffected = await expandCampaignBom(unaffectedBom, {
    rows: [{ id: 'r1', title: 'Row', venue: 'Row Hall', credit: 'Photo: Two' }],
  });
  const expandedCalCell = expandedUnaffected.cells.find((c) => c.stepId === 'cal-1')!;
  assert.equal(expandedCalCell.values.location, 'Row Hall', 'unaffected linked calendar retains venue BOM binding');
  assert.equal(expandedCalCell.values.summary, 'Row', 'unaffected linked calendar retains title BOM binding');
});

test('Plan 428 Slice 2: Slides 16:9 deck, speaker notes, SVG proof, Design doc, RTL, Plan 426 protection, and Plan 430 readiness', () => {
  assert.ok(KNOWN_MEDIUM_KINDS.includes('slides'));
  assert.ok(KNOWN_MEDIUM_KINDS.includes('web'));
  assert.ok(KNOWN_MEDIUM_KINDS.includes('data'));

  let story = createLinkedStory({
    eventId: 'deck-summit-2026',
    revisionTimestampIso: '2026-05-10T10:00:00.000Z',
    title: 'Open Design Summit 2026',
    subtitle: 'Craft across every medium',
    caption: 'Workshops, live demos, and open community sessions.',
    venue: 'Hall A, Kraftwerk Berlin',
    zonedDates: { start: '2026-06-12T18:00', end: '2026-06-12T21:00', timeZone: 'Europe/Berlin' },
    url: 'https://lolly.tools/summit-2026',
    photo: { assetId: 'assets/summit-hero', alt: 'Stage lights illuminating the main hall' },
    credit: 'Photo: Ada Lovelace',
    language: 'en',
    translations: {
      ar: {
        title: 'قمة التصميم المفتوح ٢٠٢٦',
        subtitle: 'الحرفة عبر كل الوسائط',
        caption: 'ورش عمل وعروض حية.',
        venue: 'القاعة أ، برلين',
        credit: 'تصوير: آدا',
        photoAlt: 'أضواء المسرح في القاعة الرئيسية',
      },
    },
    protections: [{
      field: 'title',
      constraintId: 'req-deck-title',
      kind: 'words',
      tier: 'required',
      expectedText: 'Open Design Summit 2026',
    }],
  }, [
    { id: 'slides-en', medium: 'slides', label: 'Presentation slides', mode: 'linked' },
    { id: 'slides-ar', medium: 'slides', label: 'Arabic slides', mode: 'linked', targetLanguage: 'ar', options: { includeCredit: false } },
  ]);

  const slidesEn = story.destinations.find((d) => d.id === 'slides-en')!;
  assert.ok(isSlidesAdaptation(slidesEn.adaptation));
  assert.equal(slidesEn.adaptation.aspectRatio, '16:9');
  assert.equal(slidesEn.adaptation.width, 1920);
  assert.equal(slidesEn.adaptation.height, 1080);
  assert.equal(slidesEn.adaptation.reducedMotionFallback, 'static-slides');
  assert.equal(slidesEn.adaptation.slides.length, 3);
  assert.deepEqual(slidesEn.adaptation.slides.map((s) => s.role), ['cover', 'details', 'cta']);
  assert.equal(slidesEn.adaptation.speakerNotes.length, 3);
  assert.equal(slidesEn.adaptation.readiness.target, 'document');
  assert.equal(slidesEn.adaptation.readiness.readingOrderComplete, true);
  assert.equal(slidesEn.adaptation.readiness.headingsBeforeBody, true);
  assert.equal(slidesEn.adaptation.readiness.missingImageAlt, false);

  // Proportional 16:9 SVG proof + Design multi-page document + Batch seed
  const coverSvg = buildMediumReferenceSvg(slidesEn, 0);
  const ctaSvg = buildMediumReferenceSvg(slidesEn, 2);
  assert.ok(coverSvg?.includes('viewBox="0 0 1920 1080"') && coverSvg.includes('Open Design Summit 2026'));
  assert.ok(ctaSvg?.includes('EVENT LINK') && ctaSvg.includes('https://lolly.tools/summit-2026'));
  assert.equal(ctaSvg?.includes('QR CODE'), false, 'CTA SVG does not advertise nonexistent scannable QR code');
  const doc = buildDesignDocumentForDestination(slidesEn);
  assert.ok(doc && doc.values.pages.length === 3 && doc.width === 1920 && doc.height === 1080);
  assert.ok(doc.values.boxes.some((b) => b.name === 'Photo credit' && b.text === 'Photo: Ada Lovelace'), 'Design output preserves visible photo credit');
  assert.ok((doc.values.pages[0] as { notes?: string }).notes?.includes('Open Design Summit 2026'), 'Design output preserves speaker notes');
  const seed = buildBatchSeedForDestination(slidesEn);
  assert.ok(seed && seed.toolId === 'design' && seed.width === 1920 && seed.format === 'pdf');

  // RTL Arabic deck checks: title is protected to English by Plan 426, so RTL heading check is honestly not-run
  const slidesAr = story.destinations.find((d) => d.id === 'slides-ar')!;
  assert.ok(isSlidesAdaptation(slidesAr.adaptation));
  assert.equal(slidesAr.adaptation.direction, 'rtl');
  assert.equal(slidesAr.adaptation.textAlign, 'right');
  assert.equal(slidesAr.adaptation.readiness.checks.rtlHeading, 'not-run');

  // Unprotected Arabic heading runs and passes the RTL heading check
  const arPure = createLinkedStory({ eventId: 'ar-deck', title: 'قمة التصميم المفتوح', language: 'ar' }, [{ id: 's-ar', medium: 'slides' }]);
  const sArPure = arPure.destinations[0]!;
  assert.ok(isSlidesAdaptation(sArPure.adaptation));
  assert.equal(sArPure.adaptation.readiness.checks.rtlHeading, 'passed');
  assert.equal(sArPure.adaptation.readiness.rtlHeadingVerified, true);

  // Local override preserved on venue-only change; slides-ar has its own Arabic venue translation so stays unaffected
  story = setDestinationOverride(story, 'slides-en', 'caption', 'Custom workshop agenda for slides');
  const venuePlan = planSourceChange(story, { venue: 'Hall D, Berlin' });
  assert.deepEqual(venuePlan.invalidatedIds, ['slides-en']);
  assert.deepEqual(venuePlan.unaffectedIds, ['slides-ar']);
  story = applySourceChange(story, { venue: 'Hall D, Berlin' }).story;
  const enAfterVenue = story.destinations.find((d) => d.id === 'slides-en')!;
  assert.ok(isSlidesAdaptation(enAfterVenue.adaptation));
  assert.equal(enAfterVenue.adaptation.fields.venue, 'Hall D, Berlin');
  assert.equal(enAfterVenue.adaptation.fields.caption, 'Custom workshop agenda for slides');

  const creditPlan = planSourceChange(story, { credit: 'Photo: Grace Hopper' });
  assert.deepEqual(creditPlan.invalidatedIds, ['slides-en']);
  assert.deepEqual(creditPlan.unaffectedIds, ['slides-ar']);

  // Plan 426 required title protection blocks silent rewrite
  const titlePlan = planSourceChange(story, { title: 'Unauthorized Rewrite' });
  assert.equal(titlePlan.destinations.find((d) => d.destinationId === 'slides-en')?.status, 'skipped-by-protection-or-override');
});

test('Plan 428 Slice 2: Web semantic HTML card + meta tags strictly escape XSS, validate URLs & BCP-47, and support RTL', () => {
  assert.equal(escapeHtml('<script>"\'&</script>'), '&lt;script&gt;&quot;&#39;&amp;&lt;/script&gt;');
  assert.equal(sanitizeWebUrl('javascript:alert(1)').valid, false);
  assert.equal(sanitizeWebUrl('https://lolly.tools/event?a=1').valid, true);
  assert.equal(sanitizeLanguageTagStrict('en-12').valid, false);
  assert.equal(sanitizeLanguageTagStrict('ar-EG').valid, true);

  const story = createLinkedStory({
    eventId: 'web-xss-test',
    title: 'Design <script>alert(1)</script> "Summit"',
    subtitle: 'Sub & <b>bold</b>',
    caption: 'Meet us at <img src=x onerror=alert(1)>',
    venue: 'Hall "A" & <B>',
    zonedDates: { start: '2026-06-12T18:00', end: '2026-06-12T20:00', timeZone: 'Europe/Berlin' },
    url: 'javascript:alert(1)',
    photo: { src: 'javascript:evil()', alt: 'Alt "quoted" <tag>' },
    credit: 'Photo: <script>x</script>',
    language: 'en-12',
  }, [
    { id: 'web-bad', medium: 'web' },
    { id: 'web-ar', medium: 'web', targetLanguage: 'ar' },
  ]);

  const webBad = story.destinations.find((d) => d.id === 'web-bad')!;
  assert.ok(isWebAdaptation(webBad.adaptation));
  assert.equal(webBad.adaptation.language, 'en', 'malformed BCP-47 falls back to en');
  assert.equal(webBad.adaptation.canonicalUrl, '', 'javascript: URL rejected');
  assert.equal(webBad.adaptation.cardHtml.includes('<script>'), false, 'zero unescaped script tags in cardHtml');
  assert.equal(webBad.adaptation.cardHtml.includes('<img'), false, 'zero unescaped img tags in cardHtml');
  assert.equal(webBad.adaptation.cardHtml.includes('javascript:'), false, 'zero javascript: URLs in cardHtml');
  assert.equal(webBad.adaptation.metaHtml.includes('<script>'), false, 'zero unescaped script tags in metaHtml');
  assert.ok(webBad.adaptation.cardHtml.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(webBad.adaptation.cardHtml.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(webBad.adaptation.warnings.length >= 2);

  // Validator surfaces invalid-web-url error
  const val = validateLinkedStory(story);
  assert.ok(val.errors.some((e) => e.code === 'invalid-web-url' && e.destinationId === 'web-bad'));

  // Valid HTTPS URL + RTL Arabic card
  const safeStory = createLinkedStory({
    eventId: 'web-safe',
    title: 'قمة التصميم',
    caption: 'وصف الحدث',
    venue: 'برلين',
    url: 'https://lolly.tools/ar-summit',
    photo: { src: 'https://lolly.tools/hero.jpg', alt: 'صورة المسرح' },
    language: 'ar',
  }, [{ id: 'web-1', medium: 'web' }]);
  const webOk = safeStory.destinations[0]!;
  assert.ok(isWebAdaptation(webOk.adaptation));
  assert.equal(webOk.adaptation.direction, 'rtl');
  assert.ok(webOk.adaptation.cardHtml.includes('lang="ar" dir="rtl"'));
  assert.ok(webOk.adaptation.cardHtml.includes('href="https://lolly.tools/ar-summit"'));
  assert.ok(webOk.adaptation.metaTags.some((m) => m.property === 'og:image' && m.content === 'https://lolly.tools/hero.jpg'));
  assert.ok(webOk.adaptation.metaTags.some((m) => m.property === 'og:image:alt' && m.content === 'صورة المسرح'));
  assert.equal(webOk.adaptation.accessibility.missingImageAlt, false);
});

test('Plan 428 Slice 2: Structured Data (Schema.org Event JSON-LD + interchange) handles DST, XSS script escaping, validation, overrides, delivery hold, detach/relink, and lineage', async () => {
  assert.equal(escapeJsonLdScript('</script><script>'), '\\u003c/script\\u003e\\u003cscript\\u003e');

  // DST fall-back transition in America/New_York (2026-11-01 01:30 EDT -04:00 -> 01:30 EST -05:00 = 60 min)
  let story = createLinkedStory({
    eventId: 'data-dst-2026',
    revisionTimestampIso: '2026-10-15T09:00:00.000Z',
    title: 'Night Owl </script><script>alert(1)</script>',
    caption: 'Late-night craft session across DST.',
    venue: 'Studio 4, New York',
    zonedDates: {
      start: '2026-11-01T01:30',
      timeZone: 'America/New_York',
      defaultDurationMinutes: 60,
    },
    url: 'https://lolly.tools/night-owl',
    photo: { src: 'https://lolly.tools/night.jpg', alt: 'Studio lamps' },
    credit: 'Photo: Lin',
    language: 'en-US',
  }, [
    { id: 'data-live', medium: 'data', options: { organizerName: 'Lolly Guild' } },
    { id: 'data-held', medium: 'data', delivery: { status: 'published', publishedAt: '2026-10-16T00:00:00Z' } },
  ]);

  story = setDestinationOverride(story, 'data-live', 'caption', 'Local JSON-LD override description');

  const dataLive = story.destinations.find((d) => d.id === 'data-live')!;
  assert.ok(isStructuredDataAdaptation(dataLive.adaptation));
  assert.equal(dataLive.adaptation.readyForJsonLd, true);
  assert.deepEqual(dataLive.adaptation.missingRequiredFields, []);
  assert.equal(dataLive.adaptation.jsonLd['@context'], 'https://schema.org');
  assert.equal(dataLive.adaptation.jsonLd['@type'], 'Event');
  assert.equal(dataLive.adaptation.jsonLd.startDate, '2026-11-01T01:30:00-04:00');
  assert.equal(dataLive.adaptation.jsonLd.endDate, '2026-11-01T01:30:00-05:00');
  assert.equal(dataLive.adaptation.jsonLd.inLanguage, 'en-US');
  assert.equal(dataLive.adaptation.jsonLd.location?.name, 'Studio 4, New York');
  assert.equal(dataLive.adaptation.jsonLd.organizer?.name, 'Lolly Guild');
  assert.equal(dataLive.adaptation.jsonLd.description, 'Local JSON-LD override description');
  assert.equal(dataLive.adaptation.interchange.schema, EVENT_INTERCHANGE_FORMAT);
  assert.deepEqual(dataLive.adaptation.interchange.overrideFields, ['caption']);
  assert.equal(dataLive.adaptation.jsonLdScript.includes('</script><script>'), false, 'script breakout escaped in jsonLdScript');
  assert.ok(dataLive.adaptation.jsonLdScript.includes('\\u003c/script\\u003e'));

  // Missing required & recommended fields reported honestly
  const incomplete = createLinkedStory({ eventId: 'data-empty', title: '' }, [{ id: 'd-inc', medium: 'data' }]);
  const dInc = incomplete.destinations[0]!;
  assert.ok(isStructuredDataAdaptation(dInc.adaptation));
  assert.equal(dInc.adaptation.readyForJsonLd, false);
  assert.deepEqual(dInc.adaptation.missingRequiredFields, ['name', 'startDate']);
  assert.ok(dInc.adaptation.missingRecommendedFields.includes('location'));
  assert.ok(dInc.adaptation.missingRecommendedFields.includes('url'));

  // Delivery hold on data-held: venue update records candidate revision without mutating published JSON-LD
  story = applySourceChange(story, { venue: 'Studio 9, Brooklyn' }).story;
  const liveAfter = story.destinations.find((d) => d.id === 'data-live')!;
  const heldAfter = story.destinations.find((d) => d.id === 'data-held')!;
  assert.ok(isStructuredDataAdaptation(liveAfter.adaptation));
  assert.ok(isStructuredDataAdaptation(heldAfter.adaptation));
  assert.equal(liveAfter.adaptation.jsonLd.location?.name, 'Studio 9, Brooklyn');
  assert.equal(liveAfter.adaptation.jsonLd.description, 'Local JSON-LD override description', 'local override kept on venue change');
  assert.equal(heldAfter.adaptation.jsonLd.location?.name, 'Studio 4, New York', 'published JSON-LD unchanged');
  assert.equal((heldAfter.delivery.candidateRevisions ?? []).length, 1);

  // Detach & relink diff on data-live
  story = detachDestination(story, 'data-live');
  story = applySourceChange(story, { venue: 'Studio 12, Queens' }).story;
  const relinkDiff = computeRelinkDiff(story, 'data-live');
  assert.equal(relinkDiff.fields.find((f) => f.targetInput === 'venue')?.status, 'source-changed');
  assert.equal(relinkDiff.fields.find((f) => f.targetInput === 'caption')?.recommendedChoice, 'keep-as-override');
  story = relinkDestination(story, 'data-live').story;
  const relinkedData = story.destinations.find((d) => d.id === 'data-live')!;
  assert.ok(isStructuredDataAdaptation(relinkedData.adaptation));
  assert.equal(relinkedData.adaptation.jsonLd.location?.name, 'Studio 12, Queens');
  assert.equal(relinkedData.adaptation.jsonLd.description, 'Local JSON-LD override description');

  // Offline round-trip + semantic equivalence + Plan 431 lineage + Campaign BOM
  const reopened = parseLinkedStory(JSON.stringify(serializeLinkedStory(story)));
  assert.equal(compareSemanticOutputs(story, reopened).equivalent, true);

  const edges = buildCreativeHistoryEdges(story);
  assert.equal(edges.length, 3);
  assert.ok(edges.some((e) => e.destination?.includes('(data, linked)')));

  const bom = exportCampaignBomFromStory(story);
  assert.ok(bom.steps.some((s) => s.id === 'data-live' && s.format === 'zip'));
});

test('Plan 428 Slice 2: Physical, spatial, and assistive reference-proof registry gates unverified mediums honestly and preserves backward compatibility', () => {
  assert.ok(MEDIUM_REFERENCE_REGISTRY.length >= 10);

  // Built-in mediums are supported with proofs
  for (const id of ['print', 'phone-story', 'calendar', 'spoken-summary', 'slides', 'web', 'data']) {
    assert.equal(isMediumSupportedWithProof(id), true, `${id} is supported with reference proof`);
  }

  // Physical (non-print), spatial, and assistive outputs are explicitly spec-required, never claimed supported
  const specRequired = listMediumReferenceSpecs({ supportStatus: 'spec-required' });
  assert.ok(specRequired.some((s) => s.category === 'physical' && s.id === 'physical-packaging'));
  assert.ok(specRequired.some((s) => s.category === 'spatial' && s.id === 'spatial-ar'));
  assert.ok(specRequired.some((s) => s.category === 'assistive' && s.id === 'assistive-braille-tactile'));
  for (const spec of specRequired) {
    assert.equal(isMediumSupportedWithProof(spec.id), false, `${spec.id} must not claim support`);
    assert.equal(validateReferenceSpecForCategory(spec).valid, true, `${spec.id} defines full proof contract`);
  }
  assert.equal(getMediumReferenceSpec('spatial-ar')?.supportStatus, 'spec-required');

  // validateReferenceSpecForCategory flags missing fields
  const incompleteSpec = validateReferenceSpecForCategory({ units: 'mm', semantics: 'Cut layer' });
  assert.equal(incompleteSpec.valid, false);
  assert.deepEqual(incompleteSpec.missing, ['deviceConstraints', 'referenceProof']);

  // Requesting a spec-required medium in a story preserves payload verbatim AND emits reference-proof-required warning
  const spatialStory = createLinkedStory({ eventId: 'spatial-check', title: 'Spatial Test' }, [
    { id: 'ar-1', medium: 'spatial-ar', label: 'AR Kiosk' },
  ]);
  const arDest = spatialStory.destinations[0]!;
  assert.equal(arDest.kindSupport, 'unknown');
  assert.ok(isUnknownAdaptation(arDest.adaptation));
  const val = validateLinkedStory(spatialStory);
  assert.ok(val.warnings.some((w) => w.code === 'reference-proof-required' && w.destinationId === 'ar-1'));

  // Backward compatibility: older saved LinkedStoryV1 without slides/web/data loads cleanly
  const legacyPayload = {
    schema: MEDIUM_ADAPTATION_FORMAT,
    version: 1,
    source: {
      eventId: 'legacy-evt-1',
      revision: 2,
      title: 'Legacy Poster',
      venue: 'Old Hall',
      language: 'en',
    },
    destinations: [
      { id: 'print-piece', medium: 'print', mode: 'linked', resolvedValues: { title: 'Legacy Poster', venue: 'Old Hall' } },
      { id: 'phone-story', medium: 'phone-story', mode: 'copy', resolvedValues: { title: 'Legacy Poster', venue: 'Old Hall' } },
    ],
  };
  const parsedLegacy = parseLinkedStory(JSON.stringify(legacyPayload));
  assert.equal(parsedLegacy.destinations.length, 2);
  assert.ok(isPrintAdaptation(parsedLegacy.destinations[0]!.adaptation));
  assert.ok(isPhoneStoryAdaptation(parsedLegacy.destinations[1]!.adaptation));
});

test('Codex review B1-B6 & polish regressions: tampered candidate HTML/SVG regeneration, out-of-order promotion pinning, honest slide readiness, 4:3/640px/long-copy/RTL slides, language & zonedDates overrides, inferred all-day & malformed dates, frozen registry, arbitrary unknown JSON, sanitized photo URLs, consistent slides BOM format', async () => {
  // B1: Tampered serialized candidate HTML/SVG is regenerated on parseLinkedStory & commitCandidateRevision,
  // mismatched medium discriminator is rejected, and missingPrompts are recalculated on promotion!
  let b1Story = createLinkedStory({
    eventId: 'b1-tamper',
    title: 'Safe Title',
    venue: 'Hall 1',
    url: 'https://lolly.tools/safe',
    language: 'en',
  }, [
    { id: 'web-pub', medium: 'web', delivery: { status: 'published' } },
    { id: 'slides-pub', medium: 'slides', delivery: { status: 'published' } },
  ]);
  b1Story = applySourceChange(b1Story, { venue: 'Hall 2' }).story;

  const wireB1 = serializeLinkedStory(b1Story);
  const wireWeb = (wireB1.destinations as Array<Record<string, unknown>>).find((d) => d.id === 'web-pub')!;
  const wireWebCands = (wireWeb.delivery as Record<string, unknown>).candidateRevisions as Array<Record<string, unknown>>;
  // Tamper with candidate's serialized cardHtml & metaHtml + add a mismatched-medium candidate
  (wireWebCands[0]!.adaptation as Record<string, unknown>).cardHtml = '<script>alert("pwned")</script>';
  (wireWebCands[0]!.adaptation as Record<string, unknown>).metaHtml = '<script>evil()</script>';
  wireWebCands.push({
    candidateId: 'mismatch-cand',
    sourceRevision: 2,
    reason: 'source-change',
    mode: 'linked',
    resolvedValues: { title: 'Spoofed' },
    adaptation: { kind: 'slides', slides: [] },
    overrides: {},
    overrideConflicts: [],
    translationStatus: { requestedLanguage: 'en', resolvedLanguage: 'en', direction: 'ltr', complete: true, missingFields: [], notices: [] },
    semanticDigest: 'deadbeef',
    decisionSyncState: 'local-proposal',
  });

  const wireSlides = (wireB1.destinations as Array<Record<string, unknown>>).find((d) => d.id === 'slides-pub')!;
  const wireSlideCands = (wireSlides.delivery as Record<string, unknown>).candidateRevisions as Array<Record<string, unknown>>;
  (wireSlideCands[0]!.resolvedValues as Record<string, unknown>).title = '';

  const parsedB1 = parseLinkedStory(JSON.stringify(wireB1));
  const parsedWebCands = parsedB1.destinations.find((d) => d.id === 'web-pub')!.delivery.candidateRevisions ?? [];
  assert.equal(parsedWebCands.length, 1, 'mismatched-medium candidate rejected during deserialization');
  assert.ok(isWebAdaptation(parsedWebCands[0]!.adaptation));
  assert.equal(parsedWebCands[0]!.adaptation.cardHtml.includes('<script>'), false, 'tampered candidate cardHtml regenerated safely');
  assert.equal(parsedWebCands[0]!.adaptation.metaHtml.includes('<script>'), false, 'tampered candidate metaHtml regenerated safely');

  // Also verify commitCandidateRevision itself rejects mismatched discriminator and recalculates missingPrompts
  const committedWeb = commitCandidateRevision(parsedB1, 'web-pub', parsedWebCands[0]!.candidateId);
  const liveWeb = committedWeb.destinations.find((d) => d.id === 'web-pub')!;
  assert.ok(isWebAdaptation(liveWeb.adaptation));
  assert.equal(liveWeb.adaptation.cardHtml.includes('<script>'), false);

  const slideCandId = (parsedB1.destinations.find((d) => d.id === 'slides-pub')!.delivery.candidateRevisions ?? [])[0]!.candidateId;
  const committedSlides = commitCandidateRevision(parsedB1, 'slides-pub', slideCandId);
  const liveSlides = committedSlides.destinations.find((d) => d.id === 'slides-pub')!;
  assert.ok(liveSlides.missingPrompts.some((p) => p.field === 'title'), 'missingPrompts recalculated on candidate promotion');

  const directMismatch = structuredClone(parsedB1);
  (directMismatch.destinations.find((d) => d.id === 'web-pub')!.delivery.candidateRevisions ?? []).push({
    ...parsedWebCands[0]!,
    candidateId: 'direct-mismatch',
    adaptation: { kind: 'print' } as never,
  });
  assert.throws(() => commitCandidateRevision(directMismatch, 'web-pub', 'direct-mismatch'), /does not match destination medium/i);

  // B2: Multiple pending revisions -> promote older rev 2 while source is at rev 3 -> reopen offline & BOM stay at rev 2!
  let b2Story = createLinkedStory({
    eventId: 'b2-ooo-promote',
    revisionTimestampIso: '2026-01-01T00:00:00.000Z',
    title: 'Summit',
    venue: 'Hall 1',
    zonedDates: { start: '2026-06-12T10:00', end: '2026-06-12T11:00', timeZone: 'UTC' },
    language: 'en',
  }, [{ id: 'data-pub', medium: 'data', delivery: { status: 'published' } }]);

  b2Story = applySourceChange(b2Story, { venue: 'Hall 2', revisionTimestampIso: '2026-02-01T00:00:00.000Z' }).story; // rev 2
  b2Story = applySourceChange(b2Story, { venue: 'Hall 3', revisionTimestampIso: '2026-03-01T00:00:00.000Z' }).story; // rev 3
  assert.equal(b2Story.source.revision, 3);

  const candsB2 = b2Story.destinations[0]!.delivery.candidateRevisions ?? [];
  assert.equal(candsB2.length, 2);
  const candRev2 = candsB2.find((c) => c.sourceRevision === 2)!;
  const promotedRev2 = commitCandidateRevision(b2Story, 'data-pub', candRev2.candidateId, { nextStatus: 'ready' });
  assert.equal(promotedRev2.destinations[0]!.snapshotPinned, true, 'older promoted revision is snapshotPinned');

  const reopenedB2 = parseLinkedStory(JSON.stringify(serializeLinkedStory(promotedRev2)));
  const reopenedData = reopenedB2.destinations[0]!;
  assert.ok(isStructuredDataAdaptation(reopenedData.adaptation));
  assert.equal(reopenedData.sourceRevision, 2);
  assert.equal(reopenedData.adaptation.jsonLd.location?.name, 'Hall 2', 'reopen preserves rev 2 venue and never drifts to rev 3');
  assert.equal(reopenedData.lineage.sourceRevision, 2);
  assert.equal(compareSemanticOutputs(promotedRev2, reopenedB2).equivalent, true);

  const bomB2 = exportCampaignBomFromStory(reopenedB2);
  const expandedB2 = await expandCampaignBom(bomB2, { rows: [{ id: 'r1', title: 'Summit', venue: 'Hall 3' }] });
  assert.equal(expandedB2.cells[0]!.values.venue, 'Hall 2', 'BOM expansion respects pinned rev 2 snapshot');

  // B3 & B4: Honest slide readiness (English RTL check is not-run, Arabic RTL check is passed, contrast is measured),
  // 4:3 + 640px narrow width + long-copy pagination + RTL SVG anchoring inside bounds + consistent BOM format 'pdf'!
  const longCaption = Array.from({ length: 18 }, (_, i) => `Session block ${i + 1}: hands-on studio workshop and peer review.`).join(' ');
  const b4Story = createLinkedStory({
    eventId: 'b4-slides',
    title: 'Compact 4:3 Summit',
    caption: longCaption,
    venue: 'Main Hall',
    url: 'https://lolly.tools/compact',
    photo: { assetId: 'assets/hero', alt: 'Stage view' },
    credit: 'Photo: Ada',
    language: 'en',
  }, [
    { id: 'slides-43', medium: 'slides', options: { aspectRatio: '4:3', width: 640 } },
    { id: 'slides-rtl', medium: 'slides', targetLanguage: 'ar' },
  ]);

  const s43 = b4Story.destinations.find((d) => d.id === 'slides-43')!;
  assert.ok(isSlidesAdaptation(s43.adaptation));
  assert.equal(s43.adaptation.aspectRatio, '4:3');
  assert.equal(s43.adaptation.width, 640);
  assert.equal(s43.adaptation.height, 480);
  assert.ok(s43.adaptation.slides.length > 3, 'long copy paginates onto continuation details slides instead of dropping lines');
  assert.equal(s43.adaptation.readiness.checks.rtlHeading, 'not-run', 'English deck honestly marks RTL heading check as not-run');
  assert.equal(s43.adaptation.readiness.rtlHeadingVerified, false);
  assert.equal(s43.adaptation.readiness.checks.contrast, 'passed');
  assert.ok((s43.adaptation.readiness.contrastRatio ?? 0) >= 15, 'real WCAG contrast ratio measured');
  const s43Svg = buildMediumReferenceSvg(s43, 0)!;
  assert.ok(s43Svg.includes('viewBox="0 0 640 480"'));
  assert.equal(s43Svg.includes('font-size="68"'), false, 'narrow 640px slide scales font size down proportionally');

  const sRtl = b4Story.destinations.find((d) => d.id === 'slides-rtl')!;
  const sRtlSvg = buildMediumReferenceSvg(sRtl, 0)!;
  assert.ok(sRtlSvg.includes('direction="rtl"') && sRtlSvg.includes('text-anchor="start"'), 'RTL SVG anchors inside canvas bounds');

  const bomSlides = exportCampaignBomFromStory(b4Story);
  assert.equal(bomSlides.steps.find((s) => s.id === 'slides-43')?.format, 'pdf', 'Campaign BOM matches Batch seed format (pdf)');

  // B5: Language override & nested zonedDates.start override propagate to Slides, Web, and Structured Data; unsupported keys rejected!
  let b5Story = createLinkedStory({
    eventId: 'b5-overrides',
    title: 'Override Check',
    venue: 'Hall 1',
    zonedDates: { start: '2026-06-12T10:00', end: '2026-06-12T11:00', timeZone: 'Europe/Berlin' },
    language: 'en',
  }, [
    { id: 's-ov', medium: 'slides' },
    { id: 'w-ov', medium: 'web' },
    { id: 'd-ov', medium: 'data' },
  ]);

  b5Story = setDestinationOverride(b5Story, 's-ov', 'language', 'ar');
  b5Story = setDestinationOverride(b5Story, 'w-ov', 'language', 'ar');
  b5Story = setDestinationOverride(b5Story, 'd-ov', 'language', 'ar');
  b5Story = setDestinationOverride(b5Story, 's-ov', 'zonedDates.start', '2026-07-01T14:00');
  b5Story = setDestinationOverride(b5Story, 's-ov', 'zonedDates.end', '2026-07-01T15:00');
  b5Story = setDestinationOverride(b5Story, 'w-ov', 'zonedDates.start', '2026-07-01T14:00');
  b5Story = setDestinationOverride(b5Story, 'w-ov', 'zonedDates.end', '2026-07-01T15:00');
  b5Story = setDestinationOverride(b5Story, 'd-ov', 'zonedDates.start', '2026-07-01T14:00');
  b5Story = setDestinationOverride(b5Story, 'd-ov', 'zonedDates.end', '2026-07-01T15:00');
  // Unsupported key must NOT be recorded as a ghost override
  b5Story = setDestinationOverride(b5Story, 'w-ov', 'nonexistentField', 'ghost');

  const sOv = b5Story.destinations.find((d) => d.id === 's-ov')!;
  const wOv = b5Story.destinations.find((d) => d.id === 'w-ov')!;
  const dOv = b5Story.destinations.find((d) => d.id === 'd-ov')!;
  assert.ok(isSlidesAdaptation(sOv.adaptation) && sOv.adaptation.language === 'ar' && sOv.adaptation.direction === 'rtl');
  assert.ok(sOv.adaptation.fields.dateSummary.includes('2026-07-01'));
  assert.ok(isWebAdaptation(wOv.adaptation) && wOv.adaptation.language === 'ar' && wOv.adaptation.direction === 'rtl');
  assert.ok(wOv.adaptation.fields.dateSummary.includes('2026-07-01'));
  assert.equal(wOv.overrides.nonexistentField, undefined, 'unsupported override key rejected');
  assert.ok(isStructuredDataAdaptation(dOv.adaptation) && dOv.adaptation.language === 'ar' && dOv.adaptation.direction === 'rtl');
  assert.ok(dOv.adaptation.jsonLd.startDate?.startsWith('2026-07-01T14:00:00'));

  // B6: Inferred all-day date-only event has readyForJsonLd: true and ZERO timezone prompt; malformed nonempty date emits start prompt!
  const b6AllDay = createLinkedStory({
    eventId: 'b6-allday',
    title: 'All Day Event',
    venue: 'Hall A',
    zonedDates: { start: '2026-12-12' },
  }, [{ id: 'd-allday', medium: 'data' }]);
  const dAllDay = b6AllDay.destinations[0]!;
  assert.ok(isStructuredDataAdaptation(dAllDay.adaptation));
  assert.equal(dAllDay.adaptation.readyForJsonLd, true);
  assert.equal(dAllDay.missingPrompts.some((p) => p.field === 'zonedDates.timeZone'), false, 'inferred all-day emits no timezone prompt');

  const b6BadDate = createLinkedStory({
    eventId: 'b6-baddate',
    title: 'Bad Date Event',
    venue: 'Hall A',
    zonedDates: { start: '2026-02-30T10:00', timeZone: 'UTC' },
  }, [{ id: 'd-bad', medium: 'data' }]);
  const dBad = b6BadDate.destinations[0]!;
  assert.ok(isStructuredDataAdaptation(dBad.adaptation));
  assert.equal(dBad.adaptation.readyForJsonLd, false);
  assert.ok(dBad.missingPrompts.some((p) => p.field === 'zonedDates.start' && p.severity === 'required'), 'malformed nonempty date emits actionable start prompt');

  // Polish: Defensive copy / frozen registry, arbitrary JSON unknown payload (array & primitive), and sanitized photo URLs!
  const specCopy = getMediumReferenceSpec('spatial-ar')!;
  specCopy.supportStatus = 'supported';
  assert.equal(getMediumReferenceSpec('spatial-ar')?.supportStatus, 'spec-required', 'mutating returned spec cannot alter registry');
  assert.equal(isMediumSupportedWithProof('spatial-ar'), false);

  const wireArr = serializeLinkedStory(sampleStory());
  (wireArr.destinations as Array<Record<string, unknown>>).push({
    id: 'future-arr',
    medium: 'future-array-medium',
    adaptation: [1, 'two', { three: true }],
  });
  const parsedArr = parseLinkedStory(JSON.stringify(wireArr));
  const reserArr = serializeLinkedStory(parsedArr);
  const outArr = (reserArr.destinations as Array<Record<string, unknown>>).find((d) => d.id === 'future-arr')!;
  assert.deepEqual(outArr.adaptation, [1, 'two', { three: true }], 'arbitrary array unknown payload preserved verbatim');

  const unsafePhotoStory = createLinkedStory({
    eventId: 'unsafe-photo',
    title: 'Photo Check',
    photo: { src: 'javascript:evil()', alt: 'Desc' },
    zonedDates: { start: '2026-06-12T10:00', timeZone: 'UTC' },
  }, [{ id: 'w-p', medium: 'web' }, { id: 'd-p', medium: 'data' }]);
  const wp = unsafePhotoStory.destinations[0]!;
  const dp = unsafePhotoStory.destinations[1]!;
  assert.ok(isWebAdaptation(wp.adaptation) && wp.adaptation.fields.photo?.src === undefined, 'invalid photo URL stripped from Web fields.photo');
  assert.ok(isStructuredDataAdaptation(dp.adaptation) && dp.adaptation.interchange.fields.photo?.src === undefined, 'invalid photo URL stripped from interchange fields.photo');
});

test('Codex Round 2 regressions: same-revision language override promotion parity (B2), 640x360 512-char URL CTA viewport bounds (B4), and detached copy zonedDates.start override & clear isolation (B5)', () => {
  // 1) B2: Promote same-revision Arabic language override on published English Slides, Web, and Structured Data ->
  // post-promotion and post-serialize/reopen outputs match semantically (compareSemanticOutputs.equivalent === true)!
  let langStory = createLinkedStory({
    eventId: 'r2-lang-promote',
    revisionTimestampIso: '2026-05-01T12:00:00.000Z',
    title: 'Summit',
    caption: 'English summary',
    venue: 'Berlin Hall',
    zonedDates: { start: '2026-06-12T10:00', end: '2026-06-12T12:00', timeZone: 'Europe/Berlin' },
    language: 'en',
    translations: {
      ar: { title: 'قمة', caption: 'ملخص عربي', venue: 'قاعة برلين' },
    },
  }, [
    { id: 's-pub', medium: 'slides', delivery: { status: 'published' } },
    { id: 'w-pub', medium: 'web', delivery: { status: 'published' } },
    { id: 'd-pub', medium: 'data', delivery: { status: 'published' } },
  ]);

  for (const id of ['s-pub', 'w-pub', 'd-pub']) {
    langStory = setDestinationOverride(langStory, id, 'language', 'ar');
    const cand = (langStory.destinations.find((d) => d.id === id)!.delivery.candidateRevisions ?? [])[0]!;
    assert.ok(cand, `${id} recorded language override candidate`);
    langStory = commitCandidateRevision(langStory, id, cand.candidateId, { nextStatus: 'ready' });
  }

  const sLang = langStory.destinations.find((d) => d.id === 's-pub')!;
  const wLang = langStory.destinations.find((d) => d.id === 'w-pub')!;
  const dLang = langStory.destinations.find((d) => d.id === 'd-pub')!;
  assert.ok(isSlidesAdaptation(sLang.adaptation) && sLang.adaptation.fields.title === 'قمة' && sLang.adaptation.direction === 'rtl');
  assert.ok(isWebAdaptation(wLang.adaptation) && wLang.adaptation.fields.title === 'قمة' && wLang.adaptation.direction === 'rtl');
  assert.ok(isStructuredDataAdaptation(dLang.adaptation) && dLang.adaptation.jsonLd.name === 'قمة' && dLang.adaptation.direction === 'rtl');

  const reopenedLang = parseLinkedStory(JSON.stringify(serializeLinkedStory(langStory)));
  assert.equal(compareSemanticOutputs(langStory, reopenedLang).equivalent, true, 'promoted same-revision language override is semantically identical after reopen');

  // 2) B4: 512-char URL on a 640x360 slide -> CTA paginates and EVERY <text y="..."> stays strictly within [0, 360]!
  const longUrl = `https://lolly.tools/events/${'a'.repeat(485)}`;
  assert.equal(longUrl.length, 512);
  const narrowStory = createLinkedStory({
    eventId: 'r2-cta-bounds',
    title: 'Narrow Viewport Deck',
    venue: 'Studio 1',
    zonedDates: { start: '2026-06-12T10:00', end: '2026-06-12T11:00', timeZone: 'UTC' },
    url: longUrl,
    language: 'en',
  }, [{ id: 's-narrow', medium: 'slides', options: { aspectRatio: '16:9', width: 640 } }]);

  const narrowDest = narrowStory.destinations[0]!;
  assert.ok(isSlidesAdaptation(narrowDest.adaptation));
  assert.equal(narrowDest.adaptation.width, 640);
  assert.equal(narrowDest.adaptation.height, 360);
  assert.ok(narrowDest.adaptation.slides.filter((s) => s.role === 'cta').length >= 2, 'long 512-char URL paginates CTA slides');
  for (let i = 0; i < narrowDest.adaptation.slides.length; i++) {
    const svg = buildMediumReferenceSvg(narrowDest, i)!;
    const ys = [...svg.matchAll(/<text[^>]*\by="(\d+(?:\.\d+)?)"/g)].map((m) => Number(m[1]));
    assert.ok(ys.length > 0, `slide ${i + 1} has rendered text`);
    for (const y of ys) {
      assert.ok(y >= 0 && y <= 360, `slide ${i + 1} text y=${y} must stay within [0, 360]`);
    }
  }

  // 3) B5: Detached June copy + source updated to December -> overriding zonedDates.start keeps June's end & Europe/Berlin,
  // and clearing zonedDates.start restores the exact June snapshot across Slides, Web, and Structured Data!
  let juneStory = createLinkedStory({
    eventId: 'r2-detached-date',
    title: 'June Gathering',
    venue: 'Berlin Garden',
    zonedDates: { start: '2026-06-12T10:00', end: '2026-06-12T12:00', timeZone: 'Europe/Berlin' },
    language: 'en',
  }, [
    { id: 's-copy', medium: 'slides' },
    { id: 'w-copy', medium: 'web' },
    { id: 'd-copy', medium: 'data' },
  ]);

  const origS = juneStory.destinations.find((d) => d.id === 's-copy')!;
  const origW = juneStory.destinations.find((d) => d.id === 'w-copy')!;
  const origD = juneStory.destinations.find((d) => d.id === 'd-copy')!;
  assert.ok(isSlidesAdaptation(origS.adaptation));
  assert.ok(isWebAdaptation(origW.adaptation));
  assert.ok(isStructuredDataAdaptation(origD.adaptation));
  const origSummary = origS.adaptation.fields.dateSummary;
  const origStart = origD.adaptation.jsonLd.startDate;
  const origEnd = origD.adaptation.jsonLd.endDate;

  for (const id of ['s-copy', 'w-copy', 'd-copy']) {
    juneStory = detachDestination(juneStory, id);
  }

  // Update shared source to December in America/New_York
  juneStory = applySourceChange(juneStory, {
    zonedDates: { start: '2026-12-20T18:00', end: '2026-12-20T21:00', timeZone: 'America/New_York' },
  }).story;

  // Override ONLY zonedDates.start on each detached copy -> must keep June end (12:00) and Europe/Berlin!
  for (const id of ['s-copy', 'w-copy', 'd-copy']) {
    juneStory = setDestinationOverride(juneStory, id, 'zonedDates.start', '2026-06-12T11:00');
  }
  const sMod = juneStory.destinations.find((d) => d.id === 's-copy')!;
  const wMod = juneStory.destinations.find((d) => d.id === 'w-copy')!;
  const dMod = juneStory.destinations.find((d) => d.id === 'd-copy')!;
  assert.ok(isSlidesAdaptation(sMod.adaptation));
  assert.ok(isWebAdaptation(wMod.adaptation));
  assert.ok(isStructuredDataAdaptation(dMod.adaptation));
  assert.ok(sMod.adaptation.fields.dateSummary.includes('2026-06-12 11:00-12:00 (Europe/Berlin'), 'slides copy kept June end & Europe/Berlin');
  assert.equal(sMod.adaptation.fields.dateSummary.includes('New_York'), false);
  assert.ok(wMod.adaptation.fields.dateSummary.includes('2026-06-12 11:00-12:00 (Europe/Berlin'), 'web copy kept June end & Europe/Berlin');
  assert.equal(dMod.adaptation.jsonLd.startDate, '2026-06-12T11:00:00+02:00');
  assert.equal(dMod.adaptation.jsonLd.endDate, '2026-06-12T12:00:00+02:00');

  // Clear zonedDates.start override -> restores exact original June snapshot across all 3 mediums!
  for (const id of ['s-copy', 'w-copy', 'd-copy']) {
    juneStory = clearDestinationOverride(juneStory, id, 'zonedDates.start');
  }
  const sClr = juneStory.destinations.find((d) => d.id === 's-copy')!;
  const wClr = juneStory.destinations.find((d) => d.id === 'w-copy')!;
  const dClr = juneStory.destinations.find((d) => d.id === 'd-copy')!;
  assert.ok(isSlidesAdaptation(sClr.adaptation) && sClr.adaptation.fields.dateSummary === origSummary, 'slides copy restored exact June snapshot');
  assert.ok(isWebAdaptation(wClr.adaptation) && wClr.adaptation.fields.dateSummary === origSummary, 'web copy restored exact June snapshot');
  assert.ok(isStructuredDataAdaptation(dClr.adaptation) && dClr.adaptation.jsonLd.startDate === origStart && dClr.adaptation.jsonLd.endDate === origEnd, 'data copy restored exact June snapshot');

  // 4) Codex Round 3 B5 regression: published June -> applySourceChange(December) -> detachDestination ->
  // setDestinationOverride('zonedDates.start', '2026-06-12T11:00') -> commitCandidateRevision keeps June end & Europe/Berlin!
  let pubJune = createLinkedStory({
    eventId: 'r3-pub-detach-date',
    title: 'Published June Summit',
    venue: 'Berlin Hall',
    zonedDates: { start: '2026-06-12T10:00', end: '2026-06-12T12:00', timeZone: 'Europe/Berlin' },
    language: 'en',
  }, [
    { id: 's-pub-june', medium: 'slides', delivery: { status: 'published' } },
    { id: 'w-pub-june', medium: 'web', delivery: { status: 'published' } },
  ]);

  pubJune = applySourceChange(pubJune, {
    zonedDates: { start: '2026-12-20T18:00', end: '2026-12-20T21:00', timeZone: 'America/New_York' },
  }).story;

  for (const id of ['s-pub-june', 'w-pub-june']) {
    pubJune = detachDestination(pubJune, id);
    pubJune = setDestinationOverride(pubJune, id, 'zonedDates.start', '2026-06-12T11:00');
    const cands = pubJune.destinations.find((d) => d.id === id)!.delivery.candidateRevisions ?? [];
    const ovCand = cands.find((c) => c.reason === 'override')!;
    assert.ok(ovCand, `${id} recorded override candidate on published detached copy`);
    pubJune = commitCandidateRevision(pubJune, id, ovCand.candidateId, { nextStatus: 'ready' });
  }

  const sPubProm = pubJune.destinations.find((d) => d.id === 's-pub-june')!;
  const wPubProm = pubJune.destinations.find((d) => d.id === 'w-pub-june')!;
  assert.ok(isSlidesAdaptation(sPubProm.adaptation));
  assert.ok(isWebAdaptation(wPubProm.adaptation));
  assert.ok(sPubProm.adaptation.fields.dateSummary.includes('2026-06-12 11:00-12:00 (Europe/Berlin'), 'published detached slides kept June end & Europe/Berlin');
  assert.equal(sPubProm.adaptation.fields.dateSummary.includes('New_York'), false);
  assert.ok(wPubProm.adaptation.fields.dateSummary.includes('2026-06-12 11:00-12:00 (Europe/Berlin'), 'published detached web kept June end & Europe/Berlin');
  assert.equal(wPubProm.adaptation.fields.dateSummary.includes('New_York'), false);
});

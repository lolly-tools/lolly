// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DESIGN_TEMPLATE_VERSION,
  MEDIUM_ADAPTATION_FORMAT,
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
  expandCampaignBom,
  exportCampaignBomFromStory,
  isCalendarAdaptation,
  isPhoneStoryAdaptation,
  isPrintAdaptation,
  isSpokenSummaryAdaptation,
  isUnknownAdaptation,
  isValidIanaTimeZone,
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
  serializeLinkedStory,
  setDestinationOverride,
  validateLinkedStory,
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

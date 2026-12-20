// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MEDIUM_ADAPTATION_FORMAT,
  SPOKEN_SUMMARY_HOOK_FORMAT,
  applySourceChange,
  buildCreativeHistoryEdges,
  clearDestinationOverride,
  compareSemanticOutputs,
  computeRelinkDiff,
  createDestinationPreset,
  createLinkedStory,
  detachDestination,
  exportCampaignBomFromStory,
  isCalendarAdaptation,
  isPhoneStoryAdaptation,
  isPrintAdaptation,
  isSpokenSummaryAdaptation,
  isUnknownAdaptation,
  mergeDestinationOverrides,
  parseLinkedStory,
  planSourceChange,
  protectedFieldsFromBoxes,
  relinkDestination,
  resolveEventDateRange,
  resolveLocalizedStory,
  resolveOverrideConflict,
  resolveZonedDateTime,
  serializeLinkedStory,
  setDestinationOverride,
  validateLinkedStory,
  type ConstrainedObject,
  type LinkedStoryV1,
} from '../engine/src/index.ts';

function sampleStory(): LinkedStoryV1 {
  return createLinkedStory({
    eventId: 'summit-2026',
    sourceToolId: 'design',
    sourceTemplateVersion: '2.1.0',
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

test('three core medium interpretations produce real print, vertical story, and calendar outputs', () => {
  const story = sampleStory();
  assert.equal(story.schema, MEDIUM_ADAPTATION_FORMAT);
  assert.equal(story.destinations.length, 3);

  const print = story.destinations.find((d) => d.medium === 'print')!;
  const phone = story.destinations.find((d) => d.medium === 'phone-story')!;
  const cal = story.destinations.find((d) => d.medium === 'calendar')!;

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
  assert.equal(print.adaptation.safeArea.width, 186);
  assert.ok(print.adaptation.referenceProof.deviceConstraints.some((c) => c.includes('300 DPI')));

  // Also test inch-based print preset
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
  assert.equal(phone.adaptation.safeAreas.topPx, 250);
  assert.equal(phone.adaptation.safeAreas.bottomPx, 340);
  assert.ok(phone.adaptation.reflow.headlineLines.length >= 1);
  assert.ok(phone.adaptation.pacing.totalDurationSeconds >= 5);
  assert.equal(phone.adaptation.pacing.reducedMotionFallback, 'static-frames');

  assert.ok(isCalendarAdaptation(cal.adaptation));
  assert.equal(cal.adaptation.readyForIcs, true);
  assert.equal(cal.adaptation.icsFields?.timeZone, 'Europe/Berlin');
  assert.equal(cal.adaptation.icsFields?.location, 'Hall A, Kraftwerk Berlin');
  assert.equal(cal.adaptation.icsFields?.url, 'https://lolly.tools/summit-2026');
  assert.match(cal.adaptation.icsText ?? '', /DTSTART;TZID=Europe\/Berlin:20260612T180000/);
  assert.match(cal.adaptation.icsText ?? '', /DTEND;TZID=Europe\/Berlin:20260612T210000/);
  assert.match(cal.adaptation.icsText ?? '', /LOCATION:Hall A\\, Kraftwerk Berlin/);
});

test('missing data is prompted ONLY at the destination that needs it', () => {
  const story = createLinkedStory({
    eventId: 'no-date-event',
    title: 'Poster First Event',
    venue: 'Main Atrium',
    photo: { assetId: 'hero-1' }, // no alt text
  }, [
    { id: 'print-1', medium: 'print' },
    { id: 'story-1', medium: 'phone-story' },
    { id: 'cal-1', medium: 'calendar' },
    { id: 'spoken-1', medium: 'spoken-summary' },
  ]);

  const print = story.destinations.find((d) => d.id === 'print-1')!;
  const phone = story.destinations.find((d) => d.id === 'story-1')!;
  const cal = story.destinations.find((d) => d.id === 'cal-1')!;
  const spoken = story.destinations.find((d) => d.id === 'spoken-1')!;

  // Print and phone story do not demand timezone/start time
  assert.equal(print.missingPrompts.length, 0);
  assert.equal(phone.missingPrompts.length, 0);

  // Calendar demands start and IANA timezone
  const calFields = cal.missingPrompts.map((p) => p.field);
  assert.ok(calFields.includes('zonedDates.start'));
  assert.ok(calFields.includes('zonedDates.timeZone'));
  assert.ok(isCalendarAdaptation(cal.adaptation));
  assert.equal(cal.adaptation.readyForIcs, false);

  // Spoken summary prompts only for missing photo alt text and exposes Plan 430 hook
  assert.deepEqual(spoken.missingPrompts.map((p) => p.field), ['photo.alt']);
  assert.ok(isSpokenSummaryAdaptation(spoken.adaptation));
  assert.equal(spoken.adaptation.hookFormat, SPOKEN_SUMMARY_HOOK_FORMAT);
  assert.equal(spoken.adaptation.readyForPlan430, true);
});

test('precise invalidation: venue-only change updates venue readers while retaining caption override, credit-only change updates only credit readers', () => {
  let story = sampleStory();
  // Individually edit caption on phone story
  story = setDestinationOverride(story, 'phone-story', 'caption', 'Swipe up for Berlin workshop seats!', { actor: 'editor' });

  // 1) Change ONLY venue
  const venuePlan = planSourceChange(story, { venue: 'Hall C, Station Berlin' });
  assert.deepEqual(venuePlan.changedFields, ['venue']);
  assert.deepEqual(venuePlan.invalidatedIds.sort(), ['calendar-invite', 'phone-story', 'print-piece']);

  const appliedVenue = applySourceChange(story, { venue: 'Hall C, Station Berlin' });
  story = appliedVenue.story;
  assert.equal(story.source.revision, 2);

  const phoneAfterVenue = story.destinations.find((d) => d.id === 'phone-story')!;
  assert.ok(isPhoneStoryAdaptation(phoneAfterVenue.adaptation));
  assert.equal(phoneAfterVenue.adaptation.fields.venue, 'Hall C, Station Berlin');
  // Individual caption override was preserved!
  assert.equal(phoneAfterVenue.adaptation.fields.caption, 'Swipe up for Berlin workshop seats!');

  const calAfterVenue = story.destinations.find((d) => d.id === 'calendar-invite')!;
  assert.ok(isCalendarAdaptation(calAfterVenue.adaptation));
  assert.equal(calAfterVenue.adaptation.icsFields?.location, 'Hall C, Station Berlin');

  // 2) Change ONLY photo credit
  const creditPlan = planSourceChange(story, { credit: 'Photo: Grace Hopper' });
  assert.deepEqual(creditPlan.changedFields, ['credit']);
  // Only print carries credit by default; calendar and phone story stay completely unaffected!
  assert.deepEqual(creditPlan.invalidatedIds, ['print-piece']);
  assert.deepEqual(creditPlan.unaffectedIds.sort(), ['calendar-invite', 'phone-story']);

  const calBeforeCredit = story.destinations.find((d) => d.id === 'calendar-invite')!;
  const phoneBeforeCredit = story.destinations.find((d) => d.id === 'phone-story')!;

  story = applySourceChange(story, { credit: 'Photo: Grace Hopper' }).story;

  const printAfterCredit = story.destinations.find((d) => d.id === 'print-piece')!;
  const calAfterCredit = story.destinations.find((d) => d.id === 'calendar-invite')!;
  const phoneAfterCredit = story.destinations.find((d) => d.id === 'phone-story')!;

  assert.ok(isPrintAdaptation(printAfterCredit.adaptation));
  assert.equal(printAfterCredit.adaptation.fields.credit, 'Photo: Grace Hopper');
  assert.equal(printAfterCredit.sourceRevision, 3);
  // Calendar and phone story were NOT invalidated or re-stamped
  assert.equal(calAfterCredit.sourceRevision, calBeforeCredit.sourceRevision);
  assert.equal(calAfterCredit.semanticDigest, calBeforeCredit.semanticDigest);
  assert.equal(phoneAfterCredit.sourceRevision, phoneBeforeCredit.sourceRevision);
  assert.equal(phoneAfterCredit.semanticDigest, phoneBeforeCredit.semanticDigest);

  // Clearing override restores linked source caption
  story = clearDestinationOverride(story, 'phone-story', 'caption');
  const phoneReset = story.destinations.find((d) => d.id === 'phone-story')!;
  assert.ok(isPhoneStoryAdaptation(phoneReset.adaptation));
  assert.equal(phoneReset.adaptation.fields.caption, story.source.caption);
});

test('Plan 426 protected copy is never mutated silently during propagation or overridden when required', () => {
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
            authority: {
              source: 'Legal template',
              sourceKind: 'template',
              whoMayChange: 'Legal counsel',
              ruleId: 'legal-01',
            },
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
        items: [
          {
            id: 'pers-caption-words',
            objectId: 'caption-box',
            kind: 'words',
            tier: 'personal',
            expected: { text: 'Pinned personal sentence.' },
          },
        ],
      },
    },
  ];

  const protections = protectedFieldsFromBoxes(boxes, {
    'headline-box': 'title',
    'caption-box': 'caption',
  });
  assert.equal(protections.length, 2);

  let story = createLinkedStory({
    eventId: 'protected-event',
    title: 'Approved Legal Title 2026',
    caption: 'Pinned personal sentence.',
    venue: 'Hall 1',
    protections,
  });

  const plan = planSourceChange(story, {
    title: 'Unapproved Rewrite',
    caption: 'Different caption',
  });

  const printImpact = plan.destinations.find((d) => d.destinationId === 'print-piece')!;
  assert.equal(printImpact.status, 'skipped-by-protection-or-override');
  assert.equal(printImpact.updatedFields.length, 0);
  assert.equal(printImpact.skippedProtected.length, 2);
  assert.equal(printImpact.skippedProtected[0]!.authority?.whoMayChange, 'Legal counsel');

  story = applySourceChange(story, { title: 'Unapproved Rewrite', caption: 'Different caption' }).story;
  const printDest = story.destinations.find((d) => d.id === 'print-piece')!;
  assert.ok(isPrintAdaptation(printDest.adaptation));
  assert.equal(printDest.adaptation.fields.title, 'Approved Legal Title 2026');
  assert.equal(printDest.adaptation.fields.caption, 'Pinned personal sentence.');

  // Attempting to override a required Plan 426 words field is ignored
  story = setDestinationOverride(story, 'print-piece', 'title', 'Sneaky override');
  const printAfterAttempt = story.destinations.find((d) => d.id === 'print-piece')!;
  assert.ok(isPrintAdaptation(printAfterAttempt.adaptation));
  assert.equal(printAfterAttempt.adaptation.fields.title, 'Approved Legal Title 2026');
});

test('timezone resolution handles DST spring-forward gaps, fall-back folds, and DST-crossing events accurately', () => {
  // 1) Spring-forward gap in Europe/Berlin: 2026-03-29 02:30 does not exist (clocks jump 02:00 -> 03:00)
  const gap = resolveZonedDateTime('2026-03-29T02:30', 'Europe/Berlin');
  assert.equal(gap.valid, true);
  assert.equal(gap.dstTransition, 'gap');
  assert.equal(gap.localIso, '2026-03-29T03:30:00');
  assert.equal(gap.offsetMinutes, 120);
  assert.equal(gap.offsetLabel, 'UTC+02:00');
  assert.ok(gap.warnings.some((w) => w.includes('spring-forward gap')));

  // 2) Fall-back fold in Europe/Berlin: 2026-10-25 02:30 occurs twice (CEST +02:00 then CET +01:00)
  const fold = resolveZonedDateTime('2026-10-25T02:30', 'Europe/Berlin');
  assert.equal(fold.valid, true);
  assert.equal(fold.dstTransition, 'fold');
  assert.equal(fold.offsetMinutes, 120);
  assert.deepEqual(fold.ambiguousOffsets, [120, 60]);
  assert.ok(fold.warnings.some((w) => w.includes('fall-back')));

  // 3) Event spanning spring-forward DST boundary (CET -> CEST): 14 wall hours = 13 real hours (780 min)
  const springRange = resolveEventDateRange({
    start: '2026-03-28T20:00',
    end: '2026-03-29T10:00',
    timeZone: 'Europe/Berlin',
  });
  assert.equal(springRange.valid, true);
  assert.equal(springRange.crossesDstTransition, true);
  assert.equal(springRange.offsetShiftMinutes, 60);
  assert.equal(springRange.durationMinutes, 780);
  assert.equal(springRange.start?.offsetLabel, 'UTC+01:00');
  assert.equal(springRange.end?.offsetLabel, 'UTC+02:00');

  // 4) Event spanning fall-back DST boundary in America/New_York (EDT -> EST): 14 wall hours = 15 real hours (900 min)
  const fallRange = resolveEventDateRange({
    start: '2026-11-01T00:00',
    end: '2026-11-01T14:00',
    timeZone: 'America/New_York',
  });
  assert.equal(fallRange.valid, true);
  assert.equal(fallRange.crossesDstTransition, true);
  assert.equal(fallRange.offsetShiftMinutes, -60);
  assert.equal(fallRange.durationMinutes, 900);
});

test('RTL text and missing translations are handled honestly without pretending fallback text is translated', () => {
  const story = createLinkedStory({
    eventId: 'global-summit',
    title: 'Global Makers Summit',
    caption: 'Two days of open craft.',
    venue: 'Convention Center',
    credit: 'Photo: Samira',
    language: 'en',
    translations: {
      ar: {
        title: 'قمة الصناع العالمية',
        // caption, venue, credit intentionally missing
      },
    },
  }, [
    { id: 'ar-story', medium: 'phone-story', targetLanguage: 'ar' },
    { id: 'ar-print', medium: 'print', targetLanguage: 'ar' },
    { id: 'de-print', medium: 'print', targetLanguage: 'de' },
  ]);

  const arStory = story.destinations.find((d) => d.id === 'ar-story')!;
  assert.equal(arStory.translationStatus.direction, 'rtl');
  assert.equal(arStory.translationStatus.complete, false);
  assert.ok(arStory.translationStatus.missingFields.includes('caption'));
  assert.ok(arStory.translationStatus.missingFields.includes('venue'));
  assert.ok(arStory.translationStatus.notices.some((n) => n.includes('Missing ar translation for caption')));
  assert.ok(isPhoneStoryAdaptation(arStory.adaptation));
  assert.equal(arStory.adaptation.direction, 'rtl');
  assert.equal(arStory.adaptation.textAlign, 'right');
  assert.equal(arStory.adaptation.fields.title, 'قمة الصناع العالمية');
  // Falls back transparently to English where translation is absent
  assert.equal(arStory.adaptation.fields.venue, 'Convention Center');

  const dePrint = story.destinations.find((d) => d.id === 'de-print')!;
  assert.equal(dePrint.translationStatus.complete, false);
  assert.equal(dePrint.translationStatus.resolvedLanguage, 'en');
  assert.ok(dePrint.translationStatus.missingFields.includes('title'));

  // Direct resolveLocalizedStory check for complete translation
  const complete = resolveLocalizedStory({
    ...story.source,
    translations: {
      ar: {
        title: 'قمة الصناع العالمية',
        caption: 'يومان من الإبداع المفتوح.',
        venue: 'مركز المؤتمرات',
        credit: 'تصوير: سميرة',
      },
    },
  }, 'ar');
  assert.equal(complete.translationStatus.complete, true);
  assert.equal(complete.translationStatus.direction, 'rtl');
  assert.equal(complete.translationStatus.missingFields.length, 0);
});

test('two conflicting overrides are surfaced explicitly and can be resolved without silent loss', () => {
  let story = sampleStory();
  story = setDestinationOverride(story, 'phone-story', 'caption', 'Caption from Alice', {
    actor: 'Alice',
    updatedAt: '2026-12-20T09:00:00Z',
  });

  // Competing edit from Bob on the same field
  story = mergeDestinationOverrides(story, 'phone-story', {
    caption: {
      field: 'caption',
      sourceField: 'caption',
      value: 'Caption from Bob',
      baseSourceRevision: 1,
      actor: 'Bob',
      updatedAt: '2026-12-20T09:05:00Z',
    },
  });

  const phone = story.destinations.find((d) => d.id === 'phone-story')!;
  assert.equal(phone.overrideConflicts.length, 1);
  assert.equal(phone.overrideConflicts[0]!.status, 'unresolved');
  assert.equal(phone.overrideConflicts[0]!.localValue, 'Caption from Alice');
  assert.equal(phone.overrideConflicts[0]!.incomingValue, 'Caption from Bob');

  const validation = validateLinkedStory(story);
  assert.ok(validation.warnings.some((w) => w.code === 'unresolved-override-conflict'));

  // Resolve explicitly in favor of Bob
  story = resolveOverrideConflict(story, 'phone-story', phone.overrideConflicts[0]!.id, 'take-incoming');
  const resolvedPhone = story.destinations.find((d) => d.id === 'phone-story')!;
  assert.equal(resolvedPhone.overrideConflicts[0]!.status, 'resolved');
  assert.ok(isPhoneStoryAdaptation(resolvedPhone.adaptation));
  assert.equal(resolvedPhone.adaptation.fields.caption, 'Caption from Bob');
});

test('detach keeps independent copy unchanged across updates and relink presents a visible diff', () => {
  let story = sampleStory();
  story = detachDestination(story, 'print-piece');
  const detachedPrint = story.destinations.find((d) => d.id === 'print-piece')!;
  assert.equal(detachedPrint.mode, 'copy');
  assert.equal(detachedPrint.detachedAtRevision, 1);

  // Locally edit the detached copy's caption
  story = setDestinationOverride(story, 'print-piece', 'caption', 'Custom print colophon copy');

  // Update shared venue and title
  const res = applySourceChange(story, {
    venue: 'Hall Z, Tempelhof',
    title: 'Open Design Summit 2026 - Berlin',
  });
  story = res.story;

  // Detached copy MUST stay completely unchanged!
  assert.ok(res.impact.detachedIds.includes('print-piece'));
  const printAfterSourceUpdate = story.destinations.find((d) => d.id === 'print-piece')!;
  assert.ok(isPrintAdaptation(printAfterSourceUpdate.adaptation));
  assert.equal(printAfterSourceUpdate.adaptation.fields.venue, 'Hall A, Kraftwerk Berlin');
  assert.equal(printAfterSourceUpdate.adaptation.fields.title, 'Open Design Summit 2026');
  assert.equal(printAfterSourceUpdate.adaptation.fields.caption, 'Custom print colophon copy');

  // Visible relink diff shows both source-changed and local-changed fields
  const diff = computeRelinkDiff(story, 'print-piece');
  assert.equal(diff.hasDifferences, true);
  assert.equal(diff.fields.find((f) => f.targetInput === 'venue')?.status, 'source-changed');
  assert.equal(diff.fields.find((f) => f.targetInput === 'caption')?.status, 'local-changed');

  // Relink accepting new venue/title while keeping custom caption as override
  const relinked = relinkDestination(story, 'print-piece', {
    fieldChoices: {
      venue: 'accept-source',
      title: 'accept-source',
      caption: 'keep-as-override',
    },
  });
  const printRelinked = relinked.story.destinations.find((d) => d.id === 'print-piece')!;
  assert.equal(printRelinked.mode, 'linked');
  assert.ok(isPrintAdaptation(printRelinked.adaptation));
  assert.equal(printRelinked.adaptation.fields.venue, 'Hall Z, Tempelhof');
  assert.equal(printRelinked.adaptation.fields.title, 'Open Design Summit 2026 - Berlin');
  assert.equal(printRelinked.adaptation.fields.caption, 'Custom print colophon copy');
  assert.ok(printRelinked.overrides.caption);
});

test('Work 88/89: affected approvals and queued/scheduled/published items never change silently', () => {
  const story = createLinkedStory({
    eventId: 'work-governed-event',
    title: 'Keynote Live',
    venue: 'Stage 1',
    zonedDates: { start: '2026-09-10T10:00', end: '2026-09-10T11:30', timeZone: 'Europe/Berlin' },
  }, [
    {
      id: 'print-approved',
      medium: 'print',
      delivery: { status: 'approved', approvalId: 'appr-88-1', approvedRevision: 1, approverName: 'Dana' },
    },
    {
      id: 'story-scheduled',
      medium: 'phone-story',
      delivery: { status: 'scheduled', scheduledJobId: 'job-89-2', scheduledAt: '2026-09-09T08:00:00Z', channel: 'instagram' },
    },
    {
      id: 'cal-published',
      medium: 'calendar',
      delivery: { status: 'published', publishedAt: '2026-09-01T12:00:00Z', publishedUrl: 'https://events.example/keynote.ics' },
    },
  ]);

  const plan = planSourceChange(story, { venue: 'Stage 4' });
  assert.equal(plan.requiresDeliveryDecisionIds.length, 3);
  assert.equal(plan.invalidatedIds.length, 0);
  assert.equal(plan.affectedApprovals.length, 1);
  assert.equal(plan.affectedApprovals[0]!.approvalId, 'appr-88-1');
  assert.equal(plan.affectedQueuedRevisions.length, 2);

  // Applying WITHOUT explicit delivery decisions must NOT mutate any delivered/scheduled/approved output
  const held = applySourceChange(story, { venue: 'Stage 4' }).story;
  for (const d of held.destinations) {
    assert.equal(d.sourceRevision, 1);
    assert.equal(d.delivery.pendingSourceRevision, 2);
  }
  const calHeld = held.destinations.find((d) => d.id === 'cal-published')!;
  assert.ok(isCalendarAdaptation(calHeld.adaptation));
  assert.equal(calHeld.adaptation.icsFields?.location, 'Stage 1');

  // Applying WITH explicit Work 88/89 decisions queues new revision / requests reapproval without silently rewriting live published artifact
  const decided = applySourceChange(story, { venue: 'Stage 4' }, {
    deliveryDecisions: {
      'print-approved': 'request-reapproval',
      'story-scheduled': 'queue-new-revision',
      'cal-published': 'detach-copy',
    },
  }).story;

  const printDecided = decided.destinations.find((d) => d.id === 'print-approved')!;
  const storyDecided = decided.destinations.find((d) => d.id === 'story-scheduled')!;
  const calDecided = decided.destinations.find((d) => d.id === 'cal-published')!;

  assert.equal(printDecided.delivery.pendingDecision, 'request-reapproval');
  assert.equal(storyDecided.delivery.pendingDecision, 'queue-new-revision');
  assert.equal(storyDecided.delivery.queuedRevisionId, 'story-scheduled-rev-2');
  assert.equal(calDecided.mode, 'copy');
  assert.ok(isCalendarAdaptation(calDecided.adaptation));
  assert.equal(calDecided.adaptation.icsFields?.location, 'Stage 1');
});

test('validates dependency cycles, max depth, expansion limits, and unavailable tools', () => {
  // Cycle: a -> b -> a
  const cyclic = createLinkedStory({ eventId: 'cycle-test', title: 'Cycle' }, [
    { id: 'a', medium: 'print', dependsOn: ['b'] },
    { id: 'b', medium: 'phone-story', dependsOn: ['a'] },
  ]);
  const cycleRes = validateLinkedStory(cyclic);
  assert.equal(cycleRes.valid, false);
  assert.ok(cycleRes.errors.some((e) => e.code === 'dependency-cycle' && e.cyclePath?.includes('a')));

  // Depth exceeded (> 4)
  const deep = createLinkedStory({ eventId: 'depth-test', title: 'Deep' }, [
    { id: 'd0', medium: 'print', dependsOn: ['d1'] },
    { id: 'd1', medium: 'print', dependsOn: ['d2'] },
    { id: 'd2', medium: 'print', dependsOn: ['d3'] },
    { id: 'd3', medium: 'print', dependsOn: ['d4'] },
    { id: 'd4', medium: 'print', dependsOn: ['d5'] },
    { id: 'd5', medium: 'print' },
  ]);
  const deepRes = validateLinkedStory(deep);
  assert.equal(deepRes.valid, false);
  assert.ok(deepRes.errors.some((e) => e.code === 'max-depth-exceeded'));

  // Expansion limit exceeded
  const many = createLinkedStory(
    { eventId: 'many-test', title: 'Many' },
    Array.from({ length: 26 }, (_, i) => ({ id: `dest-${i}`, medium: 'print' })),
  );
  const manyRes = validateLinkedStory(many);
  assert.equal(manyRes.valid, false);
  assert.ok(manyRes.errors.some((e) => e.code === 'expansion-limit-exceeded'));

  // Unavailable tools: linked fails closed with error; detached copy warns but remains usable
  const unavail = createLinkedStory({ eventId: 'tool-test', title: 'Tools' }, [
    { id: 'linked-missing', medium: 'print', toolId: 'missing-tool', mode: 'linked' },
    { id: 'copy-missing', medium: 'print', toolId: 'missing-tool', mode: 'copy' },
  ]);
  const unavailRes = validateLinkedStory(unavail, { availableTools: ['design', 'calendar-invite'] });
  assert.equal(unavailRes.valid, false);
  assert.ok(unavailRes.errors.some((e) => e.code === 'unavailable-tool' && e.destinationId === 'linked-missing'));
  assert.ok(unavailRes.warnings.some((w) => w.code === 'unavailable-tool' && w.destinationId === 'copy-missing'));
});

test('tolerates older clients, preserves unknown future mediums, builds Plan 431 lineage, and reopens offline with semantic equivalence', () => {
  // Older client minimal payload
  const legacy = parseLinkedStory({
    eventId: 'legacy-1',
    title: 'Old Poster',
    destinations: [{ id: 'p1', medium: 'print' }],
  });
  assert.equal(legacy.source.eventId, 'legacy-1');
  assert.equal(legacy.source.language, 'en');
  assert.equal(legacy.destinations.length, 1);
  assert.ok(isPrintAdaptation(legacy.destinations[0]!.adaptation));

  // Unknown future medium round-trips losslessly
  const futurePayload = serializeLinkedStory(sampleStory());
  (futurePayload.destinations as Array<Record<string, unknown>>).push({
    id: 'spatial-1',
    medium: 'spatial-ar-kiosk',
    label: 'AR Kiosk',
    mode: 'linked',
    toolId: 'ar-studio',
    templateVersion: '3.0.0',
    futureCameraRig: { fov: 55 },
    adaptation: { kind: 'spatial-ar-kiosk', anchors: [1, 2, 3] },
  });

  const restored = parseLinkedStory(JSON.stringify(futurePayload));
  const spatial = restored.destinations.find((d) => d.id === 'spatial-1')!;
  assert.equal(spatial.kindSupport, 'unknown');
  assert.ok(isUnknownAdaptation(spatial.adaptation));
  assert.deepEqual(spatial.extra?.futureCameraRig, { fov: 55 });

  // Offline reopen semantic comparison
  let original = sampleStory();
  original = setDestinationOverride(original, 'phone-story', 'caption', 'Local caption');
  original = detachDestination(original, 'print-piece');

  const jsonOffline = JSON.stringify(serializeLinkedStory(original));
  const reopened = parseLinkedStory(jsonOffline);
  const cmp = compareSemanticOutputs(original, reopened);
  assert.equal(cmp.equivalent, true);
  assert.equal(cmp.differences.length, 0);

  // Detecting a real semantic difference
  const changed = applySourceChange(reopened, { venue: 'Different Hall' }).story;
  const cmpChanged = compareSemanticOutputs(original, changed);
  assert.equal(cmpChanged.equivalent, false);
  assert.ok(cmpChanged.differences.length > 0);

  // Plan 431 lineage edges & Campaign BOM JSON interchange
  const edges = buildCreativeHistoryEdges(original, { at: 1734667200000, actorName: 'Maker' });
  assert.equal(edges.length, 4); // 1 source + 3 derived pieces
  assert.equal(edges[0]!.action, 'source');
  assert.ok(edges.slice(1).every((e) => e.origin?.project === 'event:summit-2026'));

  const bom = exportCampaignBomFromStory(original);
  assert.equal(bom.schema, 'lolly/campaign-bom-v1');
  assert.equal(bom.steps.length, 3);
});

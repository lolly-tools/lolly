// SPDX-License-Identifier: MPL-2.0
/**
 * Engine contract and CLI/web parity tests for Plan 426
 * ("Protect what matters while exploring").
 *
 * Covers:
 *   - Locked logo proportions & fixed legal line (unchanged words)
 *   - Long translated headline & two conflicting constraints with safe alternatives
 *   - Precedence: required managed rules resolved before personal choices
 *   - Cosmetic personal pins confer no access control
 *   - Recipient edits: invalid ops blocked per-object with source & owner, valid ops allowed
 *   - Legacy designs, older reader tolerance, unknown constraint preservation
 *   - Missing object IDs (required blocks, personal warns)
 *   - Deterministic seeded variant evaluation and CLI/web shared engine parity
 *   - Preservation through variations, undo, reopen, duplicate, save, share, and render
 *
 * Run directly:
 *   node --test tests/what-stays.test.ts
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import {
  WHAT_STAYS_BOX_FIELD,
  WHAT_STAYS_SCHEMA_VERSION,
  buildInputModel,
  collectDocumentConstraints,
  evaluateConstrainedVariants,
  explainConstraint,
  extractObjectText,
  isFocalSubjectVisible,
  meaningfulConstraintsForObject,
  parseUrlState,
  readBoxConstraints,
  releasePersonalConstraint,
  remapBoxConstraintsForDuplicate,
  serializeBoxConstraints,
  serializeUrlState,
  setPersonalConstraint,
  summarizeActiveProtections,
  validateConstraints,
  validateDocument,
  validateOperations,
  type ConstrainedObject,
  type ManagedRuleAuthority,
  type ProtectionConstraintV1,
  type ToolManifest,
} from '../engine/src/index.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DESIGN_MANIFEST = JSON.parse(
  readFileSync(join(ROOT, 'community/design/tool.json'), 'utf8'),
) as ToolManifest;

const BRAND_AUTHORITY: ManagedRuleAuthority = {
  source: 'SUSE Brand Policy',
  sourceKind: 'brand-policy',
  whoMayChange: 'Brand team',
  ruleId: 'brand-logo-proportions',
};

const LEGAL_AUTHORITY: ManagedRuleAuthority = {
  source: 'Legal compliance template',
  sourceKind: 'template',
  whoMayChange: 'Legal & Brand Admins',
  ruleId: 'legal-footer-exact-words',
};

function makeSummitPoster(): {
  objects: ConstrainedObject[];
  inheritedRequired: ProtectionConstraintV1[];
} {
  const logoBase: ConstrainedObject = {
    id: 'brand-logo',
    kind: 'image',
    role: 'visual',
    name: 'Brand Logo',
    x: 40,
    y: 40,
    w: 240,
    h: 80,
    fit: 'contain',
    imageSrc: 'assets/brand-logo.svg',
  };
  const headline: ConstrainedObject = {
    id: 'headline',
    kind: 'text',
    name: 'Event Headline',
    text: 'Open Source Summit 2026',
    x: 40,
    y: 160,
    w: 720,
    h: 120,
    fontSize: 48,
    fg: '#0c322c',
  };
  const photoBase: ConstrainedObject = {
    id: 'hero-photo',
    kind: 'image',
    name: 'Speaker Photo',
    x: 40,
    y: 300,
    w: 400,
    h: 220,
    naturalWidth: 1600,
    naturalHeight: 900,
    fit: 'cover',
    imgpos: 'center',
    imageFraming: { x: 75, y: 25, zoom: 100 },
  };
  const legalLine: ConstrainedObject = {
    id: 'legal-line',
    kind: 'text',
    name: 'Legal Line',
    text: '© 2026 SUSE LLC. All rights reserved.',
    x: 40,
    y: 540,
    w: 720,
    h: 36,
    fontSize: 16,
    fg: '#334155',
  };

  // Personal pin on photo focal subject (undoable creative guide).
  const pinnedPhoto = setPersonalConstraint(photoBase, 'focal-subject', {
    expected: { focalSubject: { x: 75, y: 25, radius: 10 } },
  }).box;
  // Personal pin on logo position (can be released, while required proportions cannot).
  const pinnedLogo = setPersonalConstraint(logoBase, 'position').box;

  const inheritedRequired: ProtectionConstraintV1[] = [
    {
      id: 'req-logo-proportions',
      objectId: 'brand-logo',
      kind: 'proportions',
      tier: 'required',
      expected: { aspectRatio: 3, disallowStretch: true, minWidth: 180 },
      authority: BRAND_AUTHORITY,
    },
    {
      id: 'req-legal-words',
      objectId: 'legal-line',
      kind: 'words',
      tier: 'required',
      expected: { text: '© 2026 SUSE LLC. All rights reserved.', minFontSize: 14 },
      authority: LEGAL_AUTHORITY,
    },
  ];

  return {
    objects: [pinnedLogo, headline, pinnedPhoto, legalLine],
    inheritedRequired,
  };
}

test('meaningfulConstraintsForObject returns only meaningful properties per object kind', () => {
  assert.deepEqual(meaningfulConstraintsForObject({ kind: 'text', name: 'Headline' }), ['words', 'position']);
  assert.deepEqual(meaningfulConstraintsForObject({ kind: 'image', role: 'logo', name: 'SUSE Logo' }), ['proportions', 'position']);
  assert.deepEqual(meaningfulConstraintsForObject({ kind: 'image', name: 'Keynote Photo' }), ['proportions', 'focal-subject', 'position']);
  assert.deepEqual(meaningfulConstraintsForObject({ kind: 'box', name: 'Badge Frame' }), ['proportions', 'position']);
  assert.deepEqual(meaningfulConstraintsForObject({ kind: 'other', name: 'Custom Item' }), ['position']);
});

test('locked logo proportions and fixed legal line validate across save, variation, share, and render', () => {
  const { objects, inheritedRequired } = makeSummitPoster();

  // Valid baseline passes every stage.
  for (const stage of ['edit', 'variation', 'save', 'share', 'render'] as const) {
    const res = validateConstraints(objects, inheritedRequired, {
      stage,
      beforeObjects: objects,
      page: { width: 800, height: 600 },
    });
    assert.equal(res.valid, true, `baseline valid at stage ${stage}`);
    assert.equal(res.blockingFindings.length, 0);
  }

  // Distorted logo aspect ratio fails every stage and names Brand Logo + Brand team.
  const squashedLogo = objects.map((o) => (o.id === 'brand-logo' ? { ...o, w: 240, h: 160 } : o));
  for (const stage of ['variation', 'save', 'share', 'render'] as const) {
    const res = validateConstraints(squashedLogo, inheritedRequired, { stage, beforeObjects: objects });
    assert.equal(res.valid, false, `squashed logo blocked at ${stage}`);
    assert.equal(res.blockingFindings[0]?.objectId, 'brand-logo');
    assert.equal(res.blockingFindings[0]?.code, 'proportions-changed');
    assert.equal(res.blockingFindings[0]?.authority?.source, 'SUSE Brand Policy');
    assert.equal(res.blockingFindings[0]?.authority?.whoMayChange, 'Brand team');
  }

  // Stretch fit ("fill") on logo also fails proportions check.
  const stretchedLogo = objects.map((o) => (o.id === 'brand-logo' ? { ...o, fit: 'fill' } : o));
  const stretchCheck = validateConstraints(stretchedLogo, inheritedRequired, { stage: 'render', beforeObjects: objects });
  assert.equal(stretchCheck.valid, false);
  assert.equal(stretchCheck.blockingFindings[0]?.code, 'proportions-stretched');

  // Uniform proportional scaling of logo succeeds.
  const uniformLogo = objects.map((o) => (o.id === 'brand-logo' ? { ...o, w: 300, h: 100 } : o));
  const uniformCheck = validateConstraints(uniformLogo, inheritedRequired, { stage: 'render', beforeObjects: objects });
  assert.equal(uniformCheck.valid, true);

  // Altered legal line wording fails every stage and names Legal Line + Legal & Brand Admins.
  const editedLegal = objects.map((o) => (o.id === 'legal-line' ? { ...o, text: 'Draft footer' } : o));
  for (const stage of ['variation', 'save', 'share', 'render'] as const) {
    const res = validateConstraints(editedLegal, inheritedRequired, { stage, beforeObjects: objects });
    assert.equal(res.valid, false, `edited legal line blocked at ${stage}`);
    assert.equal(res.blockingFindings[0]?.objectId, 'legal-line');
    assert.equal(res.blockingFindings[0]?.code, 'words-changed');
    assert.equal(res.blockingFindings[0]?.authority?.whoMayChange, 'Legal & Brand Admins');
  }
});

test('required rules resolve before personal choices and cannot be silently released', () => {
  const logo: ConstrainedObject = {
    id: 'brand-logo',
    kind: 'image',
    role: 'logo',
    name: 'Brand Logo',
    x: 40,
    y: 40,
    w: 240,
    h: 80,
    fit: 'contain',
  };
  const withPersonal = setPersonalConstraint(logo, 'proportions').box;
  const requiredRule: ProtectionConstraintV1 = {
    id: 'req-logo-prop',
    objectId: 'brand-logo',
    kind: 'proportions',
    tier: 'required',
    expected: { aspectRatio: 3, disallowStretch: true },
    authority: BRAND_AUTHORITY,
  };

  const set = collectDocumentConstraints([withPersonal], [requiredRule]);
  assert.equal(set.constraints[0]?.tier, 'required', 'required rules always sort ahead of personal pins');
  assert.equal(set.constraints[1]?.tier, 'personal');
  assert.equal(set.constraints[1]?.enforcesAccessControl, false, 'personal pins confer no access control');

  // Deliberately releasing the personal pin leaves the required rule intact and reports blockedByRequired.
  const released = releasePersonalConstraint(withPersonal, 'proportions', [requiredRule]);
  assert.equal(released.changed, true);
  assert.equal(released.blockedByRequired?.id, 'req-logo-prop');

  // Releasing again does not touch the required rule.
  const afterSet = collectDocumentConstraints([released.box], [requiredRule]);
  assert.equal(afterSet.constraints.length, 1);
  assert.equal(afterSet.constraints[0]?.tier, 'required');
  assert.match(explainConstraint(afterSet.constraints[0]!, 'Brand Logo'), /SUSE Brand Policy/);
  assert.match(explainConstraint(afterSet.constraints[0]!, 'Brand Logo'), /Brand team/);
});

test('long translated headline and two conflicting constraints name the conflict and offer a safe larger-page alternative', () => {
  const { objects, inheritedRequired } = makeSummitPoster();
  // Pin legal line position at the bottom AND replace headline with a very long translated German headline
  // that expands downward into the pinned legal line on a cramped 520x360 poster.
  const crampedObjects = objects.map((o) => {
    if (o.id === 'headline') {
      return setPersonalConstraint(
        {
          ...o,
          text: 'Veranstaltungsuebersicht fuer offene Infrastruktur, nachhaltige Zusammenarbeit und barrierefreie Gestaltung im oeffentlichen Sektor 2026',
          x: 40,
          y: 130,
          w: 440,
          h: 120,
          fontSize: 44,
        },
        'words',
        { expected: { minFontSize: 40 } },
      ).box;
    }
    if (o.id === 'legal-line') {
      return setPersonalConstraint({ ...o, x: 40, y: 270, w: 440, h: 40 }, 'position').box;
    }
    if (o.id === 'hero-photo') {
      return { ...o, hidden: true };
    }
    return o;
  });

  const crampedPage = { width: 520, height: 340 };
  const result = evaluateConstrainedVariants({
    objects: crampedObjects,
    inheritedRequired,
    page: crampedPage,
    seed: 'translated-poster-seed',
  });

  assert.equal(result.status, 'conflict', 'cramped page with conflicting constraints reports conflict');
  assert.equal(result.variants.length, 0);
  assert.ok(result.conflicts.length > 0, 'names the exact conflicting objects/constraints');
  assert.ok(
    result.conflicts.some((c) => c.objectIds.includes('headline') || c.objectIds.includes('legal-line')),
    'conflict names the exact headline / legal-line objects',
  );

  // Safe alternatives include a larger page AND keep all required rules intact (no release of required rules).
  const largerPage = result.safeAlternatives.find((a) => a.kind === 'larger-page');
  assert.ok(largerPage, 'offers a larger-page safe alternative');
  assert.ok(largerPage.proposedPage, 'larger-page safe alternative carries proposed dimensions');
  assert.equal(largerPage.keepsRequiredIntact, true);
  assert.ok(largerPage.proposedPage.height > crampedPage.height, 'proposed page is taller to resolve overflow/collision');
  assert.ok(
    result.safeAlternatives.every((a) => a.kind !== 'release-personal' || a.releasePersonal?.objectId !== 'brand-logo' || a.releasePersonal.kind !== 'proportions'),
    'never offers silent release of a required rule',
  );

  // Applying the larger-page safe alternative produces a valid layout where variants succeed and required rules stay intact.
  const expandedObjects = crampedObjects.map((o) => {
    const patch = largerPage.boxPatches?.[o.id];
    return patch ? { ...o, ...patch } : o;
  });
  const afterAlt = evaluateConstrainedVariants({
    objects: expandedObjects,
    inheritedRequired,
    page: largerPage.proposedPage,
    seed: 'translated-poster-seed',
  });
  assert.equal(afterAlt.status, 'ok', 'larger-page alternative resolves the conflict cleanly');
  assert.ok(afterAlt.variants.length > 0);
  for (const v of afterAlt.variants) {
    assert.equal(v.validation.valid, true);
    assert.ok(!v.boxPatches['legal-line']?.text, 'required legal wording never modified');
    assert.ok(v.movedSummary.length > 0, 'plain-English explanation of what moved');
  }
});

test('focal subject constraint protects photo subject across crops and offers adjust-crop alternative on conflict', () => {
  const photo: ConstrainedObject = {
    id: 'speaker',
    kind: 'image',
    name: 'Speaker Portrait',
    x: 40,
    y: 40,
    w: 300,
    h: 300,
    naturalWidth: 1600,
    naturalHeight: 900,
    fit: 'cover',
    imgpos: 'left',
    imageFraming: { x: 10, y: 50, zoom: 180 },
  };
  const focalRule: ProtectionConstraintV1 = {
    id: 'req-speaker-face',
    objectId: 'speaker',
    kind: 'focal-subject',
    tier: 'required',
    expected: { focalSubject: { x: 82, y: 30, radius: 10 } },
    authority: {
      source: 'Editorial photography rule',
      sourceKind: 'template',
      whoMayChange: 'Art director',
      ruleId: 'photo-face-visible',
    },
  };

  assert.equal(isFocalSubjectVisible(photo, { x: 82, y: 30, radius: 10 }), false, 'tight left zoom crops out right-side subject');
  const val = validateConstraints([photo], [focalRule], { stage: 'render', beforeObjects: [photo] });
  assert.equal(val.valid, false);
  assert.equal(val.blockingFindings[0]?.code, 'focal-subject-clipped');
  assert.equal(val.blockingFindings[0]?.objectId, 'speaker');

  // Evaluating variants with a pinned focal subject produces only focal-safe framings.
  const res = evaluateConstrainedVariants({
    objects: [photo],
    inheritedRequired: [focalRule],
    page: { width: 800, height: 600 },
    seed: 'photo-seed',
  });
  assert.equal(res.status, 'ok');
  assert.ok(res.variants.length > 0);
  for (const v of res.variants) {
    const patch = v.boxPatches.speaker!;
    const after = { ...photo, ...patch };
    assert.equal(isFocalSubjectVisible(after, { x: 82, y: 30, radius: 10 }), true, `variant ${v.id} keeps focal subject visible`);
  }
});

test('legacy designs read unchanged and unknown constraints + newer schema versions survive full round-trips untouched', () => {
  // 1. Legacy design without keepConstraints.
  const legacyBoxes: ConstrainedObject[] = [
    { id: 'bg', kind: 'box', x: 0, y: 0, w: 1920, h: 1080 },
    { id: 'title', kind: 'text', x: 100, y: 100, w: 600, h: 80, text: 'Legacy Poster', fontSize: 48 },
  ];
  assert.deepEqual(readBoxConstraints(legacyBoxes[0]), { version: WHAT_STAYS_SCHEMA_VERSION, items: [] });
  const legacyDocVal = validateDocument({
    kind: 'inputs',
    manifest: DESIGN_MANIFEST,
    value: { boxes: legacyBoxes },
  });
  assert.equal(legacyDocVal.ok, true, 'legacy design passes validateDocument unchanged');

  // 2. Future v2 envelope with unknown constraint kind and extra fields.
  const futureBox: ConstrainedObject = {
    id: 'hero',
    kind: 'image',
    name: 'Hero Artwork',
    x: 50,
    y: 50,
    w: 400,
    h: 300,
    [WHAT_STAYS_BOX_FIELD]: {
      version: 2,
      futureHeader: 'keep-me-v2',
      items: [
        {
          id: 'future-1',
          objectId: 'hero',
          kind: 'future-motion-anchor',
          tier: 'personal',
          customWeight: 0.75,
          expected: { anchorTrack: 'beat-1' },
        },
      ],
    },
  };

  // Add a known personal pin, then release it, then duplicate the box: unknown constraint stays intact throughout.
  const afterPin = setPersonalConstraint(futureBox, 'proportions').box;
  const afterRelease = releasePersonalConstraint(afterPin, 'proportions').box;
  const serialized = JSON.parse(JSON.stringify(afterRelease)) as ConstrainedObject;
  const duplicated = remapBoxConstraintsForDuplicate(serialized, 'hero-copy');

  const envOrig = readBoxConstraints(serialized, 'hero');
  assert.equal(envOrig.version, 2, 'newer version preserved');
  assert.equal(envOrig.extra?.futureHeader, 'keep-me-v2', 'unknown envelope field preserved');
  assert.equal(envOrig.items.length, 1);
  assert.equal(envOrig.items[0]?.kind, 'future-motion-anchor');
  assert.equal(envOrig.items[0]?.extra?.customWeight, 0.75);
  assert.equal(envOrig.items[0]?.expected?.anchorTrack, 'beat-1');

  const envDup = readBoxConstraints(duplicated, 'hero-copy');
  assert.equal(envDup.items[0]?.kind, 'future-motion-anchor');
  assert.equal(envDup.items[0]?.objectId, 'hero-copy');

  // Re-serializing preserves unknown fields cleanly.
  const rawSerialized = serializeBoxConstraints(envOrig);
  assert.equal(rawSerialized.futureHeader, 'keep-me-v2');
  assert.equal(rawSerialized.version, 2);

  // Validation records unknown constraint as preserved info without crashing or blocking.
  const val = validateConstraints([serialized], undefined, { stage: 'save' });
  assert.equal(val.valid, true);
  assert.equal(val.preservedUnknowns.length, 1);
  assert.equal(val.findings[0]?.code, 'unknown-preserved');
});

test('missing object IDs block for required rules and warn non-blockingly for personal pins', () => {
  const { objects, inheritedRequired } = makeSummitPoster();
  const withoutLegal = objects.filter((o) => o.id !== 'legal-line');

  const reqCheck = validateConstraints(withoutLegal, inheritedRequired, { stage: 'save' });
  assert.equal(reqCheck.valid, false, 'missing required object blocks save');
  assert.equal(reqCheck.blockingFindings[0]?.code, 'missing-object');
  assert.equal(reqCheck.blockingFindings[0]?.objectId, 'legal-line');
  assert.equal(reqCheck.blockingFindings[0]?.authority?.source, 'Legal compliance template');

  const danglingPersonal: ProtectionConstraintV1 = {
    id: 'personal-ghost',
    objectId: 'deleted-sticker',
    kind: 'position',
    tier: 'personal',
    enforcesAccessControl: false,
    expected: { position: { x: 10, y: 10 } },
  };
  const personalCheck = validateConstraints(
    objects,
    { version: 1, constraints: [danglingPersonal], preservedUnknowns: [], warnings: [] },
    { stage: 'save' },
  );
  assert.equal(personalCheck.valid, true, 'missing personal object warns without blocking');
  assert.equal(personalCheck.findings[0]?.code, 'missing-object');
  assert.equal(personalCheck.findings[0]?.severity, 'warning');
});

test('managed rules and recipient edits block ONLY invalid operations while cosmetic pins confer no access control', () => {
  const { objects, inheritedRequired } = makeSummitPoster();

  const opResult = validateOperations(
    objects,
    [
      // 1. Valid recipient edit: updating the unconstrained Event Headline.
      { opId: 'op-headline', objectId: 'headline', action: 'update', patch: { text: 'Regional Summit Berlin' } },
      // 2. Invalid recipient edit: trying to rewrite the required Legal Line.
      { opId: 'op-legal', objectId: 'legal-line', action: 'update', patch: { text: 'Removed legal notice' } },
      // 3. Invalid recipient edit: trying to distort the required Brand Logo proportions.
      { opId: 'op-logo-squash', objectId: 'brand-logo', action: 'resize', patch: { w: 240, h: 240 } },
      // 4. Moving logo position (only a PERSONAL cosmetic pin, NOT a required rule): cosmetic pin confers NO access control.
      { opId: 'op-logo-move', objectId: 'brand-logo', action: 'move', patch: { x: 80, y: 50 } },
    ],
    {
      inheritedRequired,
      actor: { role: 'recipient', canOverrideRequired: false },
    },
  );

  assert.equal(opResult.valid, false);
  assert.deepEqual(
    opResult.allowedOperations.map((op) => op.opId),
    ['op-headline', 'op-logo-move'],
    'valid headline edit and non-ACL personal move proceed while required violations are blocked',
  );
  assert.deepEqual(
    opResult.blockedOperations.map((b) => ({ opId: b.opId, objectId: b.objectId, who: b.authority?.whoMayChange })),
    [
      { opId: 'op-legal', objectId: 'legal-line', who: 'Legal & Brand Admins' },
      { opId: 'op-logo-squash', objectId: 'brand-logo', who: 'Brand team' },
    ],
    'exact failing objects and rule owners identified',
  );

  // Resulting state keeps the valid edits and rejects the invalid ones cleanly.
  const finalHeadline = opResult.resultingObjects.find((o) => o.id === 'headline');
  const finalLegal = opResult.resultingObjects.find((o) => o.id === 'legal-line');
  const finalLogo = opResult.resultingObjects.find((o) => o.id === 'brand-logo');
  assert.equal(finalHeadline?.text, 'Regional Summit Berlin');
  assert.equal(finalLegal?.text, '© 2026 SUSE LLC. All rights reserved.');
  assert.equal(finalLogo?.w, 240);
  assert.equal(finalLogo?.h, 80);
  assert.equal(finalLogo?.x, 80);
});

test('deterministic evaluation and CLI/web shared engine parity across reopen, duplicate, and export validation', () => {
  const { objects, inheritedRequired } = makeSummitPoster();
  const page = { width: 800, height: 600 };

  // Simulate CLI path and Web path evaluating the exact same serialized state + seed.
  const cliState = JSON.parse(JSON.stringify(objects)) as ConstrainedObject[];
  const webState = JSON.parse(JSON.stringify(objects)) as ConstrainedObject[];

  const cliEval = evaluateConstrainedVariants({
    objects: cliState,
    inheritedRequired,
    page,
    seed: 'parity-seed-42',
  });
  const webEval = evaluateConstrainedVariants({
    objects: webState,
    inheritedRequired,
    page,
    seed: 'parity-seed-42',
  });

  assert.equal(cliEval.status, 'ok');
  assert.deepEqual(cliEval.variants, webEval.variants, 'CLI and web evaluate identical variants for same state and seed');
  assert.ok(cliEval.variants.length >= 2 && cliEval.variants.length <= 3);

  // Summary distinguishes required rules from personal pins in plain English.
  const summary = summarizeActiveProtections(cliState, cliEval.constraints);
  assert.equal(summary.required.length, 2);
  assert.equal(summary.personal.length, 2);
  assert.match(summary.plainSummary, /2 required rules/);
  assert.match(summary.plainSummary, /2 personal pins/);

  // Reopen & export validation through engine validateDocument (used by CLI and web).
  const manifestSafeBoxes = cliState.map(({ imageSrc, naturalWidth: _nw, naturalHeight: _nh, imageFraming: _fr, ...rest }) => ({
    ...rest,
    ...(imageSrc ? { image: imageSrc } : {}),
  }));
  const docValid = validateDocument(
    { kind: 'inputs', manifest: DESIGN_MANIFEST, value: { boxes: manifestSafeBoxes } },
    { constraintStage: 'render', inheritedRequired },
  );
  assert.equal(docValid.ok, true, `valid constrained Design document passes shared validateDocument at render stage: ${JSON.stringify(docValid.errors)}`);

  const brokenExport = manifestSafeBoxes.map((o) => (o.id === 'legal-line' ? { ...o, text: 'Tampered' } : o));
  const docInvalid = validateDocument(
    { kind: 'inputs', manifest: DESIGN_MANIFEST, value: { boxes: brokenExport } },
    { constraintStage: 'render', inheritedRequired },
  );
  assert.equal(docInvalid.ok, false, 'shared validateDocument blocks render when required legal line changed');
  assert.ok(docInvalid.errors.some((e) => e.path.includes('legal-line') && /Legal compliance template/.test(e.message)));
});

// ── Adversarial review regression tests (findings #1, #3, #4, #6, #7, #8, #10) ──

test('review #1: recipients cannot remove, downgrade, or mutate embedded required rules or delete required boxes', () => {
  const embeddedRequiredBox: ConstrainedObject = {
    id: 'legal-embedded',
    kind: 'text',
    name: 'Legal Notice',
    text: 'Mandatory regulatory notice.',
    x: 40,
    y: 500,
    w: 600,
    h: 40,
    [WHAT_STAYS_BOX_FIELD]: {
      version: 1,
      items: [
        {
          id: 'req-embedded-words',
          objectId: 'legal-embedded',
          kind: 'words',
          tier: 'required',
          expected: { text: 'Mandatory regulatory notice.' },
          authority: LEGAL_AUTHORITY,
        },
      ],
    },
  };
  const freeHeadline: ConstrainedObject = {
    id: 'headline',
    kind: 'text',
    name: 'Headline',
    text: 'Original',
    x: 40,
    y: 100,
    w: 500,
    h: 60,
  };

  const res = validateOperations(
    [embeddedRequiredBox, freeHeadline],
    [
      { opId: 'wipe-null', objectId: 'legal-embedded', action: 'update', patch: { [WHAT_STAYS_BOX_FIELD]: null } },
      {
        opId: 'downgrade-tier',
        objectId: 'legal-embedded',
        action: 'update',
        patch: {
          [WHAT_STAYS_BOX_FIELD]: {
            version: 1,
            items: [{ id: 'req-embedded-words', objectId: 'legal-embedded', kind: 'words', tier: 'personal' }],
          },
        },
      },
      { opId: 'delete-required', objectId: 'legal-embedded', action: 'delete' },
      { opId: 'valid-headline', objectId: 'headline', action: 'update', patch: { text: 'Updated Headline' } },
    ],
    { actor: { role: 'recipient', canOverrideRequired: false } },
  );

  assert.equal(res.valid, false);
  assert.deepEqual(res.allowedOperations.map((o) => o.opId), ['valid-headline']);
  assert.deepEqual(
    res.blockedOperations.map((b) => b.opId),
    ['wipe-null', 'downgrade-tier', 'delete-required'],
    'all three tampering attempts are blocked while valid edit succeeds',
  );
  const finalLegal = res.resultingObjects.find((o) => o.id === 'legal-embedded');
  assert.ok(finalLegal, 'required box was not deleted');
  assert.equal(readBoxConstraints(finalLegal, 'legal-embedded').items[0]?.tier, 'required');
});

test('review #3: keepConstraints survives real Design URL serializeUrlState -> parseUrlState round-trip', () => {
  const pinnedHeadline = setPersonalConstraint(
    {
      id: 'headline',
      kind: 'text',
      name: 'Headline',
      text: 'Summit Keynote',
      x: 40,
      y: 120,
      w: 600,
      h: 90,
      fontSize: 48,
      fg: '#0c322c',
    },
    'words',
  ).box;
  const futureLogo: ConstrainedObject = {
    id: 'logo',
    kind: 'image',
    name: 'Brand Logo',
    x: 40,
    y: 40,
    w: 240,
    h: 80,
    fit: 'contain',
    [WHAT_STAYS_BOX_FIELD]: {
      version: 2,
      envelopeTag: 'preserve-me',
      items: [
        {
          id: 'req-logo-url',
          objectId: 'logo',
          kind: 'proportions',
          tier: 'required',
          expected: { aspectRatio: 3, disallowStretch: true },
          authority: { ...BRAND_AUTHORITY, auditRef: 'AUD-42' },
        },
        {
          id: 'unk-url',
          objectId: 'logo',
          kind: 'future-brand-safe-zone',
          tier: 'personal',
          marginMm: 5,
        },
      ],
    },
  };

  const model = buildInputModel(DESIGN_MANIFEST, {
    initial: { boxes: JSON.parse(JSON.stringify([pinnedHeadline, futureLogo])) },
  });
  const query = serializeUrlState(model);
  assert.ok(decodeURIComponent(query).includes('keepConstraints'), 'serialized Design URL carries keepConstraints losslessly');
  const parsed = parseUrlState(query, DESIGN_MANIFEST);
  const roundTrippedBoxes = parsed.values.boxes as ConstrainedObject[];
  assert.equal(roundTrippedBoxes.length, 2);

  const headlineEnv = readBoxConstraints(roundTrippedBoxes[0], 'headline');
  assert.equal(headlineEnv.items[0]?.kind, 'words');
  assert.equal(headlineEnv.items[0]?.expected?.text, 'Summit Keynote');

  const logoEnv = readBoxConstraints(roundTrippedBoxes[1], 'logo');
  assert.equal(logoEnv.version, 2);
  assert.equal(logoEnv.extra?.envelopeTag, 'preserve-me');
  assert.equal(logoEnv.items.find((i) => i.id === 'req-logo-url')?.authority?.auditRef, 'AUD-42');
  assert.equal(logoEnv.items.find((i) => i.id === 'unk-url')?.extra?.marginMm, 5);
});

test('review #4: unknown required constraints fail closed on deletion, mutation, and variation', () => {
  const sealedObj: ConstrainedObject = {
    id: 'seal-badge',
    kind: 'box',
    name: 'Certification Seal',
    x: 40,
    y: 40,
    w: 140,
    h: 140,
    [WHAT_STAYS_BOX_FIELD]: {
      version: 2,
      items: [
        {
          id: 'req-future-seal',
          objectId: 'seal-badge',
          kind: 'future-hologram-lock',
          tier: 'required',
          authority: {
            source: 'Certification authority',
            sourceKind: 'managed',
            whoMayChange: 'Compliance officer',
            ruleId: 'cert-seal-v2',
          },
        },
      ],
    },
  };

  // 1. Deleting an object with an unknown required rule MUST fail closed.
  const delRes = validateOperations([sealedObj], [{ opId: 'del-seal', objectId: 'seal-badge', action: 'delete' }]);
  assert.equal(delRes.valid, false);
  assert.equal(delRes.blockedOperations[0]?.objectId, 'seal-badge');

  // 2. Mutating an object with an unknown required rule MUST fail closed.
  const mutRes = validateOperations(
    [sealedObj],
    [{ opId: 'move-seal', objectId: 'seal-badge', action: 'move', patch: { x: 200 } }],
  );
  assert.equal(mutRes.valid, false);
  assert.equal(mutRes.findings.some((f) => f.code === 'unknown-required' && f.blocking), true);

  // 3. Variants focused on an unknown-required object fail closed (no unverified mutations).
  const varRes = evaluateConstrainedVariants({
    objects: [sealedObj],
    page: { width: 800, height: 600 },
    seed: 'seal-seed',
    focusObjectIds: ['seal-badge'],
  });
  assert.equal(varRes.status, 'conflict');
  assert.equal(varRes.variants.length, 0);
});

test('review #6: Keep Words protects composed Design textDocument stories', () => {
  const textDocument = JSON.stringify({
    version: 1,
    stories: [
      {
        version: 1,
        id: 'story-legal',
        revision: 1,
        source: 'Approved composed legal copy.',
        paragraphs: [],
        breaks: [],
        spans: [],
        inlines: [],
        frameIds: ['legal-story-frame'],
      },
    ],
    styles: [],
    fonts: [],
  });
  const composedBox: ConstrainedObject = {
    id: 'legal-story-frame',
    kind: 'text',
    name: 'Composed Legal',
    text: '',
    textStory: 'story-legal',
    x: 40,
    y: 480,
    w: 600,
    h: 60,
    fontSize: 16,
  };

  assert.equal(extractObjectText(composedBox, textDocument), 'Approved composed legal copy.');
  const pinned = setPersonalConstraint(composedBox, 'words', { textDocument }).box;
  assert.equal(readBoxConstraints(pinned, 'legal-story-frame').items[0]?.expected?.text, 'Approved composed legal copy.');

  const editedTextDocument = JSON.stringify({
    version: 1,
    stories: [
      {
        version: 1,
        id: 'story-legal',
        revision: 2,
        source: 'Unauthorized composed edit.',
        paragraphs: [],
        breaks: [],
        spans: [],
        inlines: [],
        frameIds: ['legal-story-frame'],
      },
    ],
    styles: [],
    fonts: [],
  });

  const requiredStoryRule: ProtectionConstraintV1 = {
    id: 'req-story-words',
    objectId: 'legal-story-frame',
    kind: 'words',
    tier: 'required',
    expected: { text: 'Approved composed legal copy.' },
    authority: LEGAL_AUTHORITY,
  };

  const docCheck = validateDocument(
    {
      kind: 'inputs',
      manifest: DESIGN_MANIFEST,
      value: { boxes: [pinned], textDocument: editedTextDocument },
    },
    { constraintStage: 'save', inheritedRequired: [requiredStoryRule] },
  );
  assert.equal(docCheck.ok, false, 'composed textDocument edit violates required words rule');
  assert.ok(docCheck.errors.some((e) => e.path.includes('legal-story-frame')));

  const opCheck = validateOperations(
    [pinned],
    [{ opId: 'edit-story', objectId: 'legal-story-frame', action: 'update', textDocument: editedTextDocument }],
    { textDocument, inheritedRequired: [requiredStoryRule] },
  );
  assert.equal(opCheck.valid, false);
  assert.equal(opCheck.blockedOperations[0]?.objectId, 'legal-story-frame');
});

test('review #7: required rule supersedes a conflicting personal pin for the same object and kind', () => {
  const boxWithStalePersonal: ConstrainedObject = {
    id: 'legal-line',
    kind: 'text',
    name: 'Legal Line',
    text: 'Approved 2026 Legal Text',
    x: 40,
    y: 520,
    w: 600,
    h: 40,
    fontSize: 16,
    [WHAT_STAYS_BOX_FIELD]: {
      version: 1,
      items: [
        {
          id: 'personal:legal-line:words',
          objectId: 'legal-line',
          kind: 'words',
          tier: 'personal',
          enforcesAccessControl: false,
          expected: { text: 'Old 2025 Draft Text' },
        },
      ],
    },
  };
  const managed2026: ProtectionConstraintV1 = {
    id: 'req-legal-2026',
    objectId: 'legal-line',
    kind: 'words',
    tier: 'required',
    expected: { text: 'Approved 2026 Legal Text' },
    authority: LEGAL_AUTHORITY,
  };

  const res = validateConstraints([boxWithStalePersonal], [managed2026], {
    stage: 'variation',
    beforeObjects: [boxWithStalePersonal],
  });
  assert.equal(res.valid, true, 'required rule supersedes stale personal pin so valid managed text is not blocked');
  assert.equal(res.blockingFindings.length, 0);
});

test('review #8: larger-page alternative is NOT offered when two overlapping position-pinned objects remain in conflict', () => {
  const pinnedA = setPersonalConstraint(
    { id: 'box-a', kind: 'box', name: 'Pinned Badge A', x: 40, y: 40, w: 200, h: 120 },
    'position',
  ).box;
  const pinnedB = setPersonalConstraint(
    { id: 'box-b', kind: 'box', name: 'Pinned Badge B', x: 100, y: 60, w: 200, h: 120 },
    'position',
  ).box;

  const res = evaluateConstrainedVariants({
    objects: [pinnedA, pinnedB],
    page: { width: 800, height: 600 },
    seed: 'overlap-seed',
  });
  assert.equal(res.status, 'conflict');
  assert.equal(
    res.safeAlternatives.some((a) => a.kind === 'larger-page'),
    false,
    'never publishes an invalid larger-page alternative when pinned positions still overlap',
  );
  assert.ok(
    res.safeAlternatives.some((a) => a.kind === 'release-personal'),
    'still offers undoable personal release where valid',
  );
});

test('review #10: lossless preservation of unknown metadata, nested extra, authority keys, and >64 unknown entries', () => {
  const manyUnknowns = Array.from({ length: 70 }, (_, i) => ({
    id: `unk-${i}`,
    objectId: 'hero',
    kind: `future-rule-${i}`,
    tier: 'personal',
    extra: { originalNested: i },
    customFlag: true,
  }));
  const hero: ConstrainedObject = {
    id: 'hero',
    kind: 'image',
    name: 'Hero',
    x: 40,
    y: 40,
    w: 400,
    h: 300,
    [WHAT_STAYS_BOX_FIELD]: {
      version: 3,
      extra: { preservedEnvelopeExtra: 'yes' },
      vendorMeta: { origin: 'future-client' },
      items: [
        {
          id: 'req-logo-meta',
          objectId: 'hero',
          kind: 'proportions',
          tier: 'required',
          expected: { aspectRatio: 4 / 3, futureTolerance: 0.002 },
          authority: {
            source: 'Enterprise Brand',
            sourceKind: 'brand-policy',
            whoMayChange: 'Brand Admin',
            ruleId: 'ent-1',
            policyRevision: '2026.12',
            ticketUrl: 'https://brand.example/rules/ent-1',
          },
        },
        ...manyUnknowns,
      ],
    },
  };

  // Add and release an unrelated personal pin: all 70 unknown items, nested `extra`, and authority fields stay intact.
  const afterAdd = setPersonalConstraint(hero, 'position').box;
  const afterRelease = releasePersonalConstraint(afterAdd, 'position').box;
  const serialized = afterRelease[WHAT_STAYS_BOX_FIELD] as Record<string, unknown>;
  assert.deepEqual(serialized.extra, { preservedEnvelopeExtra: 'yes' }, 'literal envelope extra key not flattened');
  assert.deepEqual(serialized.vendorMeta, { origin: 'future-client' }, 'unknown envelope key preserved');

  const env = readBoxConstraints(afterRelease, 'hero');
  assert.equal(env.items.length, 71, 'none of the 70 unknown entries were truncated');
  const req = env.items.find((i) => i.id === 'req-logo-meta')!;
  assert.equal(req.authority?.policyRevision, '2026.12', 'unknown authority keys preserved losslessly');
  assert.equal(req.authority?.ticketUrl, 'https://brand.example/rules/ent-1');
  const unk69 = env.items.find((i) => i.id === 'unk-69')!;
  assert.deepEqual(unk69.extra?.extra, { originalNested: 69 }, 'nested item extra preserved without flattening');
});

// ── Round-2 Codex adversarial review regression tests (#1, #4, #5, #7) ──

test('round-2 #1: array-form and object-form patches cannot redirect a required rule onto another objectId', () => {
  const embeddedLegal: ConstrainedObject = {
    id: 'legal-embedded',
    kind: 'text',
    name: 'Legal Notice',
    text: 'Mandatory regulatory notice.',
    x: 40,
    y: 500,
    w: 600,
    h: 40,
    [WHAT_STAYS_BOX_FIELD]: {
      version: 1,
      items: [
        {
          id: 'req-embedded-words',
          objectId: 'legal-embedded',
          kind: 'words',
          tier: 'required',
          expected: { text: 'Mandatory regulatory notice.' },
          authority: LEGAL_AUTHORITY,
        },
      ],
    },
  };
  const headline: ConstrainedObject = {
    id: 'headline',
    kind: 'text',
    name: 'Headline',
    text: 'Launch Title',
    x: 40,
    y: 100,
    w: 500,
    h: 60,
  };

  const opRes = validateOperations(
    [embeddedLegal, headline],
    [
      {
        opId: 'redirect-array-form',
        objectId: 'legal-embedded',
        action: 'update',
        patch: {
          [WHAT_STAYS_BOX_FIELD]: [
            {
              id: 'req-embedded-words',
              objectId: 'headline',
              kind: 'words',
              tier: 'required',
              expected: { text: 'Mandatory regulatory notice.' },
              authority: LEGAL_AUTHORITY,
            },
          ],
        },
      },
      {
        opId: 'redirect-object-form',
        objectId: 'legal-embedded',
        action: 'update',
        patch: {
          [WHAT_STAYS_BOX_FIELD]: {
            version: 1,
            items: [
              {
                id: 'req-embedded-words',
                objectId: 'headline',
                kind: 'words',
                tier: 'required',
                expected: { text: 'Mandatory regulatory notice.' },
                authority: LEGAL_AUTHORITY,
              },
            ],
          },
        },
      },
    ],
    { actor: { role: 'recipient', canOverrideRequired: false } },
  );

  assert.equal(opRes.valid, false);
  assert.deepEqual(
    opRes.blockedOperations.map((b) => b.opId),
    ['redirect-array-form', 'redirect-object-form'],
    'both array-form and object-form required-rule redirections are rejected',
  );
  assert.ok(opRes.findings.every((f) => f.code === 'required-rule-tampered'));

  // Direct stage validation with beforeObjects also catches stripped or redirected embedded rules even if text stays unchanged.
  const strippedBox: ConstrainedObject = { ...embeddedLegal, [WHAT_STAYS_BOX_FIELD]: null };
  const strippedCheck = validateConstraints(
    [strippedBox, headline],
    collectDocumentConstraints([embeddedLegal, headline]),
    { stage: 'save', beforeObjects: [embeddedLegal, headline] },
  );
  assert.equal(strippedCheck.valid, false);
  assert.ok(strippedCheck.blockingFindings.some((f) => f.code === 'required-rule-tampered' && f.objectId === 'legal-embedded'));
});

test('round-2 #4: unknown required rule fails closed on ANY object mutation including opacity and custom metadata', () => {
  const sealedObj: ConstrainedObject = {
    id: 'seal-badge',
    kind: 'box',
    name: 'Certification Seal',
    x: 40,
    y: 40,
    w: 140,
    h: 140,
    opacity: 1,
    [WHAT_STAYS_BOX_FIELD]: {
      version: 2,
      items: [
        {
          id: 'req-future-seal',
          objectId: 'seal-badge',
          kind: 'future-hologram-lock',
          tier: 'required',
          authority: {
            source: 'Certification authority',
            sourceKind: 'managed',
            whoMayChange: 'Compliance officer',
            ruleId: 'cert-seal-v2',
          },
        },
      ],
    },
  };

  const untouched = validateConstraints([sealedObj], collectDocumentConstraints([sealedObj]), {
    stage: 'save',
    beforeObjects: [sealedObj],
  });
  assert.equal(untouched.valid, true, 'untouched object with unknown required rule passes save');

  const opRes = validateOperations(
    [sealedObj],
    [
      { opId: 'hide-via-opacity', objectId: 'seal-badge', action: 'update', patch: { opacity: 0 } },
      { opId: 'custom-meta-edit', objectId: 'seal-badge', action: 'update', patch: { customMeta: 'tampered' } },
    ],
    { actor: { role: 'recipient', canOverrideRequired: false } },
  );
  assert.equal(opRes.valid, false);
  assert.deepEqual(
    opRes.blockedOperations.map((b) => b.opId),
    ['hide-via-opacity', 'custom-meta-edit'],
    'opacity and custom metadata edits on an unknown-required object fail closed',
  );
  assert.ok(opRes.findings.some((f) => f.code === 'unknown-required' && f.blocking));
});

test('round-2 #5: cross-object textDocument story mutation targeting another box is blocked and identifies the protected box', () => {
  const originalTextDoc = JSON.stringify({
    version: 1,
    stories: [
      {
        version: 1,
        id: 'story-legal',
        revision: 1,
        source: 'Approved composed legal copy.',
        paragraphs: [],
        breaks: [],
        spans: [],
        inlines: [],
        frameIds: ['legal-story-frame'],
      },
      {
        version: 1,
        id: 'story-headline',
        revision: 1,
        source: 'Draft Headline',
        paragraphs: [],
        breaks: [],
        spans: [],
        inlines: [],
        frameIds: ['headline'],
      },
    ],
    styles: [],
    fonts: [],
  });
  const tamperedTextDoc = JSON.stringify({
    version: 1,
    stories: [
      {
        version: 1,
        id: 'story-legal',
        revision: 2,
        source: 'Sneaky cross-object legal overwrite.',
        paragraphs: [],
        breaks: [],
        spans: [],
        inlines: [],
        frameIds: ['legal-story-frame'],
      },
      {
        version: 1,
        id: 'story-headline',
        revision: 2,
        source: 'Updated Headline',
        paragraphs: [],
        breaks: [],
        spans: [],
        inlines: [],
        frameIds: ['headline'],
      },
    ],
    styles: [],
    fonts: [],
  });
  const safeHeadlineDoc = JSON.stringify({
    version: 1,
    stories: [
      {
        version: 1,
        id: 'story-legal',
        revision: 1,
        source: 'Approved composed legal copy.',
        paragraphs: [],
        breaks: [],
        spans: [],
        inlines: [],
        frameIds: ['legal-story-frame'],
      },
      {
        version: 1,
        id: 'story-headline',
        revision: 2,
        source: 'Safe Headline Edit',
        paragraphs: [],
        breaks: [],
        spans: [],
        inlines: [],
        frameIds: ['headline'],
      },
    ],
    styles: [],
    fonts: [],
  });

  const legalBox: ConstrainedObject = {
    id: 'legal-story-frame',
    kind: 'text',
    name: 'Composed Legal',
    text: '',
    textStory: 'story-legal',
    x: 40,
    y: 480,
    w: 600,
    h: 60,
    fontSize: 16,
  };
  const headlineBox: ConstrainedObject = {
    id: 'headline',
    kind: 'text',
    name: 'Headline',
    text: '',
    textStory: 'story-headline',
    x: 40,
    y: 80,
    w: 600,
    h: 80,
    fontSize: 36,
  };
  const requiredStoryRule: ProtectionConstraintV1 = {
    id: 'req-story-words',
    objectId: 'legal-story-frame',
    kind: 'words',
    tier: 'required',
    expected: { text: 'Approved composed legal copy.' },
    authority: LEGAL_AUTHORITY,
  };

  const res = validateOperations(
    [legalBox, headlineBox],
    [
      {
        opId: 'sneaky-story-overwrite',
        objectId: 'headline',
        action: 'update',
        patch: { fontSize: 40 },
        textDocument: tamperedTextDoc,
      },
      {
        opId: 'safe-headline-story',
        objectId: 'headline',
        action: 'update',
        patch: { fontSize: 38 },
        textDocument: safeHeadlineDoc,
      },
    ],
    {
      textDocument: originalTextDoc,
      inheritedRequired: [requiredStoryRule],
      actor: { role: 'recipient', canOverrideRequired: false },
    },
  );

  assert.equal(res.valid, false);
  assert.deepEqual(res.blockedOperations.map((b) => b.opId), ['sneaky-story-overwrite']);
  assert.equal(res.blockedOperations[0]?.objectId, 'legal-story-frame', 'reports the protected legal box, not headline');
  assert.equal(res.blockedOperations[0]?.authority?.whoMayChange, LEGAL_AUTHORITY.whoMayChange);
  assert.deepEqual(res.allowedOperations.map((o) => o.opId), ['safe-headline-story']);
  assert.equal(res.resultingObjects.find((o) => o.id === 'headline')?.fontSize, 38);
});

test('round-2 #7: unknown authority sourceKind and nested expected keys survive unrelated pin updates losslessly', () => {
  const photo: ConstrainedObject = {
    id: 'partner-hero',
    kind: 'image',
    name: 'Partner Hero',
    x: 40,
    y: 40,
    w: 400,
    h: 300,
    [WHAT_STAYS_BOX_FIELD]: {
      version: 2,
      items: [
        {
          id: 'req-partner-pos',
          objectId: 'partner-hero',
          kind: 'position',
          tier: 'required',
          expected: {
            position: { x: 40, y: 40, anchorGrid: 'baseline-8pt', tolerancePx: 2 },
          },
          authority: {
            source: 'Partner Co-Marketing Agreement',
            sourceKind: 'partner-contract-v2',
            whoMayChange: 'Partner Counsel',
            ruleId: 'pc-9',
            contractId: 'C-88',
          },
        },
        {
          id: 'req-partner-focal',
          objectId: 'partner-hero',
          kind: 'focal-subject',
          tier: 'required',
          expected: {
            focalSubject: { x: 50, y: 45, radius: 14, subjectId: 'face-1', detectorVersion: 3 },
          },
          authority: {
            source: 'Partner Co-Marketing Agreement',
            sourceKind: 'partner-contract-v2',
            whoMayChange: 'Partner Counsel',
            ruleId: 'pc-10',
          },
        },
      ],
    },
  };

  // Add and release an unrelated personal proportions pin.
  const added = setPersonalConstraint(photo, 'proportions').box;
  const released = releasePersonalConstraint(added, 'proportions').box;
  const env = readBoxConstraints(released, 'partner-hero');

  const posRule = env.items.find((i) => i.id === 'req-partner-pos')!;
  assert.equal(posRule.authority?.sourceKind, 'partner-contract-v2', 'unknown sourceKind preserved verbatim');
  assert.equal(posRule.authority?.contractId, 'C-88');
  assert.deepEqual(posRule.expected?.position, { x: 40, y: 40, anchorGrid: 'baseline-8pt', tolerancePx: 2 });

  const focalRule = env.items.find((i) => i.id === 'req-partner-focal')!;
  assert.equal(focalRule.authority?.sourceKind, 'partner-contract-v2');
  assert.deepEqual(focalRule.expected?.focalSubject, {
    x: 50,
    y: 45,
    radius: 14,
    subjectId: 'face-1',
    detectorVersion: 3,
  });
});

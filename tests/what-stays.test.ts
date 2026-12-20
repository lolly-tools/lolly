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
  collectDocumentConstraints,
  evaluateConstrainedVariants,
  explainConstraint,
  isFocalSubjectVisible,
  meaningfulConstraintsForObject,
  readBoxConstraints,
  releasePersonalConstraint,
  remapBoxConstraintsForDuplicate,
  serializeBoxConstraints,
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

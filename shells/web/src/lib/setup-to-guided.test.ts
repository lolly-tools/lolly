// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { LoadedTool, ToolManifest } from '../../../../engine/src/loader.ts';
import type { ProtectionConstraintV1 } from '../../../../engine/src/what-stays.ts';
import { isGuidedSetupSlot, isHiddenSlot } from './batch-slots.ts';
import { setupFor, setupHistory, type Setup } from './repeat-production.ts';
import {
  privateGuidedSetupHistory,
  reopenPrivateGuidedSetup,
  savePrivateGuidedSetup,
  setupToGuidedDraft,
} from './setup-to-guided.ts';

const dom = new JSDOM('<main><section></section></main>', { url: 'https://lolly.tools/#/batch' });
const { window } = dom;
const { document } = window;
Object.assign(globalThis, {
  window,
  document,
  location: window.location,
  history: window.history,
  HTMLElement: window.HTMLElement,
  Element: window.Element,
  Node: window.Node,
  Event: window.Event,
  CustomEvent: window.CustomEvent,
  KeyboardEvent: window.KeyboardEvent,
});
window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
window.HTMLDialogElement.prototype.close = function () { this.open = false; };

const { openSetupGuidedDialog } = await import('../components/setup-guided-dialog.ts');
const { wireSetups } = await import('../pro/repeat-setups.ts');
const { setAccountScope } = await import('./account-scope.ts');
const { collectLocalRecords } = await import('./sync-records.ts');

const tick = () => new Promise<void>(resolve => setImmediate(resolve));

const manifest: ToolManifest = {
  id: 'summit-card',
  version: '2.0.0',
  name: 'Summit Card',
  render: { width: 800, height: 600, formats: ['png', 'pdf'] },
  inputs: [
    { id: 'heroTitle', type: 'text', required: true, maxLength: 40, default: 'Welcome to Summit' },
    { id: 'speakerPhoto', type: 'asset', label: 'Speaker photo', assetType: 'image', allowUpload: true },
    { id: 'voiceTrack', type: 'asset', label: 'Voice track', assetType: 'audio', allowUpload: true },
    { id: 'legalLine', type: 'text', label: 'Legal notice', default: 'Official legal text' },
    { id: 'tone', type: 'color', label: 'Brand tone', default: '#30ba78' },
    { id: 'layout', type: 'select', label: 'Layout', options: [{ value: 'split' }, { value: 'full' }] },
    { id: 'conditionalColor', type: 'color', label: 'Accent', showIf: { layout: 'split' } },
    { id: 'personalNote', type: 'text', sharePrivacy: 'personal', default: 'Private phone 555-0100' },
    { id: 'ownerName', type: 'text', bindToProfile: 'firstname', default: 'Private Profile Name' },
    { id: 'authorMeta', type: 'text', bindToMeta: 'author', default: 'Private Author Meta' },
    { id: 'conditionalNote', type: 'text', showIf: { layout: 'split' }, default: 'Linked detail' },
    { id: 'csvData', type: 'file', accept: ['.csv'] },
  ],
} as ToolManifest;

const defaults = { format: 'png', unit: 'px', dpi: 300 };

function makeHost() {
  const store = new Map<string, Record<string, unknown>>();
  let deliveries = 0;
  let renders = 0;
  const host = {
    state: {
      load: async (key: string) => store.get(key) ?? null,
      save: async (key: string, data: Record<string, unknown>) => { store.set(key, structuredClone(data)); },
      delete: async (key: string) => { store.delete(key); },
      list: async () => [...store.entries()].map(([slot, value]) => ({
        slot,
        toolId: String(value.__toolId ?? ''),
        toolVersion: String(value.__toolVersion ?? ''),
        label: typeof value.__label === 'string' ? value.__label : null,
      })),
    },
    profile: { get: async () => ({}) },
    assets: {
      get: async (id: string) => ({ id }),
      _exportUserAssets: async () => [],
    },
    export: {
      download: () => { deliveries++; },
      render: async () => { renders++; return new Blob(); },
    },
  } as unknown as HostV1;
  return { host, store, getDeliveries: () => deliveries, getRenders: () => renders };
}

test('setupToGuidedDraft maps approved non-private fields, excludes audio assets, strips invalid/conditional settings, and enforces Plan 426 locks', () => {
  const rowValues = {
    heroTitle: 'Alice Personal Row Headline',
    speakerPhoto: { id: 'personal-headshot-123' },
    legalLine: 'Tampered row text',
    tone: '#0c322c',
    layout: 'split',
    conditionalColor: '#ff0000',
    personalNote: 'Secret personal row note',
    ownerName: 'Alice Profile',
    authorMeta: 'Alice Meta',
  };
  const base = setupFor('Event Cards', manifest, 'sha256:abc', defaults, rowValues, new Set(['tone', 'layout', 'conditionalColor']));
  const tamperedSetup: Setup = {
    ...base,
    settings: {
      ...base.settings,
      heroTitle: 'Injected row override' as unknown as string,
      personalNote: 'Injected secret' as unknown as string,
      fileHandle: { batchFileId: 'secret-handle' } as unknown as string,
    },
  };

  const constraints: ProtectionConstraintV1[] = [
    {
      id: 'rule-legal',
      objectId: 'legalLine',
      kind: 'words',
      tier: 'required',
      expected: { text: 'Official legal text' },
      authority: { source: 'Legal policy', sourceKind: 'brand-policy', whoMayChange: 'Brand team', ruleId: 'L-1' },
    },
    {
      id: 'pin-hero',
      objectId: 'heroTitle',
      kind: 'words',
      tier: 'personal',
    },
  ];

  const draft = setupToGuidedDraft(tamperedSetup, manifest, {
    constraints,
    expectedDigest: 'sha256:abc',
  });

  // Conditional showIf color setting is excluded before fixedSettings construction.
  assert.deepEqual(draft.fixedSettings, { tone: '#0c322c', layout: 'split' });
  assert.deepEqual(draft.fixedSummary, ['Brand tone: #0c322c', 'Layout: split']);

  // Candidate editable fields exclude audio assets (voiceTrack) and locked/private fields.
  assert.deepEqual(draft.fields.map(f => [f.id, f.label, f.type, f.value, f.editable]), [
    ['heroTitle', 'Hero title', 'text', 'Welcome to Summit', true],
    ['speakerPhoto', 'Speaker photo', 'image', '', true],
  ]);
  assert.equal(draft.initial.length, 2);

  // Plan 426 locked field stays fixed and cannot be made editable.
  assert.equal(draft.lockedFields.length, 1);
  assert.equal(draft.lockedFields[0]!.id, 'legalLine');
  assert.equal(draft.lockedFields[0]!.authority?.source, 'Legal policy');
  assert.equal(draft.check({ legalLine: 'Changed legal' }), 'This field is fixed.');
  assert.equal(draft.check({ personalNote: 'Anything' }), 'This field is fixed.');

  for (const excluded of ['conditionalColor', 'personalNote', 'ownerName', 'authorMeta', 'conditionalNote', 'heroTitle', 'fileHandle']) {
    assert.ok(draft.strippedIds.includes(excluded), `expected ${excluded} in strippedIds`);
  }

  // Attempting to force a locked field into buildPreviewRequest or buildPrivateReusableSetup fails closed.
  const forged = [
    draft.fields[0]!,
    { id: 'legalLine', label: 'Legal', type: 'text' as const, value: 'Hack', editable: true },
    { id: 'personalNote', label: 'Note', type: 'text' as const, value: 'Hack', editable: true },
  ];
  const preview = draft.buildPreviewRequest(forged, { includeLocked: true });
  assert.deepEqual(preview.fields.map(f => [f.id, f.editable]), [
    ['heroTitle', true],
    ['legalLine', false],
  ]);
  assert.equal(preview.omittedLockedCount, 0);

  const serialized = JSON.stringify(preview);
  assert.doesNotMatch(serialized, /Alice Personal Row|personal-headshot-123|Secret personal|555-0100|secret-handle|Injected|#ff0000/);

  assert.equal(draft.publishesAsTeamTool, false);
  assert.equal(draft.autoRunsBatch, false);

  const privateRecord = draft.buildPrivateReusableSetup(forged);
  assert.equal(privateRecord.__toolId, 'summit-card');
  assert.equal(privateRecord.__toolVersion, '2.0.0');
  assert.equal(privateRecord.__label, 'Event Cards (private setup)');
  assert.equal(privateRecord.__guidedSetup.kind, 'private-reusable-setup');
  assert.equal(privateRecord.__guidedSetup.publishesAsTeamTool, false);
  assert.equal(privateRecord.__guidedSetup.teamReviewRequired, true);
  assert.deepEqual(privateRecord.__guidedSetup.lockedFieldIds, ['legalLine']);
  assert.deepEqual(privateRecord.__guidedSetup.fields.map(f => f.id), ['heroTitle']);
  assert.doesNotMatch(JSON.stringify(privateRecord), /Alice Personal Row|personal-headshot-123|Secret personal|555-0100|secret-handle/);
});

test('B2: mutating exposed draft fields, nested arrays, settings, output, and preview objects cannot bypass locks', () => {
  const setup = setupFor('Immutable Proof', manifest, 'sha256:abc', defaults, { tone: '#30ba78' }, new Set(['tone']));
  const draft = setupToGuidedDraft(setup, manifest, {
    expectedDigest: 'sha256:abc',
    lockedFieldIds: new Set(['legalLine']),
  });

  const exposedFields = draft.fields;
  exposedFields[0]!.id = 'legalLine';
  exposedFields[0]!.editable = false;
  exposedFields[1]!.formats!.push('svg');
  const exposedSettings = draft.fixedSettings;
  exposedSettings.tone = 'evil';
  const exposedOutput = draft.output;
  exposedOutput.format = 'svg';

  // Canonical draft state remains intact.
  assert.deepEqual(draft.fields.map(f => f.id), ['heroTitle', 'speakerPhoto']);
  assert.deepEqual(draft.fields[1]!.formats, ['png', 'jpeg', 'webp']);
  assert.deepEqual(draft.fixedSettings, { tone: '#30ba78' });
  assert.equal(draft.output.format, 'png');

  // Passing mutated objects back into builders cannot promote legalLine to editable.
  const preview = draft.buildPreviewRequest(exposedFields, { includeLocked: true });
  assert.deepEqual(preview.fields.map(f => [f.id, f.editable]), [
    ['speakerPhoto', true],
    ['legalLine', false],
  ]);
  assert.deepEqual(preview.fields[0]!.formats, ['png', 'jpeg', 'webp']);

  const saved = draft.buildPrivateReusableSetup(exposedFields);
  assert.deepEqual(saved.__guidedSetup.fields.map(f => f.id), ['speakerPhoto']);
  assert.deepEqual(saved.__guidedSetup.lockedFieldIds, ['legalLine']);
  assert.equal(saved.__guidedSetup.output.format, 'png');
});

test('B3: tampered output properties and invalid setting values fail closed or are strictly stripped', () => {
  const valid = setupFor('Clean', manifest, 'sha256:v1', defaults, { tone: '#30ba78', layout: 'split' }, new Set(['tone', 'layout']));

  // Tampered output properties carrying objects/invalid values fail closed.
  assert.throws(
    () => setupToGuidedDraft({ ...valid, dpi: { batchFileId: 'leak' } as unknown as number }, manifest, { expectedDigest: 'sha256:v1' }),
    /invalid DPI/,
  );
  assert.throws(
    () => setupToGuidedDraft({ ...valid, unit: 'bad-unit' }, manifest, { expectedDigest: 'sha256:v1' }),
    /invalid output unit/,
  );
  assert.throws(
    () => setupToGuidedDraft({ ...valid, format: 'exe' }, manifest, { expectedDigest: 'sha256:v1' }),
    /unsupported output format/,
  );
  assert.throws(
    () => setupToGuidedDraft({ ...valid, outWidth: { batchFileId: 'leak' } as unknown as number }, manifest, { expectedDigest: 'sha256:v1' }),
    /invalid output width/,
  );

  // Invalid values on permitted setting keys (select/color) are strictly stripped.
  const poisonedSettings: Setup = {
    ...valid,
    settings: {
      tone: 'Alice personal secret string',
      layout: 'Alice private row value',
    },
  };
  const draft = setupToGuidedDraft(poisonedSettings, manifest, { expectedDigest: 'sha256:v1' });
  assert.deepEqual(draft.fixedSettings, {});
  assert.deepEqual(draft.fixedSummary, []);
  assert.ok(draft.strippedIds.includes('tone'));
  assert.ok(draft.strippedIds.includes('layout'));
});

test('digest equality is required whenever either side has a digest, while permitting both absent', () => {
  const withDigest = setupFor('Has Digest', manifest, 'sha256:v1', defaults, { tone: '#ffffff' }, new Set(['tone']));
  const withoutDigest = setupFor('No Digest', manifest, undefined, defaults, { tone: '#ffffff' }, new Set(['tone']));

  assert.throws(() => setupToGuidedDraft(withDigest, { ...manifest, id: 'other-tool' }), /different template/);
  assert.throws(() => setupToGuidedDraft(withDigest, { ...manifest, version: '2.1.0' }), /Template changed/);
  assert.throws(() => setupToGuidedDraft(withDigest, manifest, { expectedDigest: 'sha256:v2' }), /Template changed/);
  assert.throws(() => setupToGuidedDraft(withDigest, manifest, { expectedDigest: undefined }), /Template changed/);
  assert.throws(() => setupToGuidedDraft(withoutDigest, manifest, { expectedDigest: 'sha256:v1' }), /Template changed/);

  // Both absent is permitted (shipped tools without artifact digests).
  const ok = setupToGuidedDraft(withoutDigest, manifest, { expectedDigest: undefined });
  assert.equal(ok.toolId, 'summit-card');
});

test('candidate fields are not silently truncated past 24, while selection cap is enforced explicitly', () => {
  const manyInputs = Array.from({ length: 28 }, (_, i) => ({
    id: `field${i + 1}`,
    type: 'text' as const,
    label: `Field ${i + 1}`,
  }));
  const bigManifest: ToolManifest = { ...manifest, inputs: manyInputs };
  const setup = setupFor('Big', bigManifest, undefined, defaults, {}, new Set());
  const draft = setupToGuidedDraft(setup, bigManifest);
  assert.equal(draft.fields.length, 28);
  assert.throws(() => draft.buildPreviewRequest(draft.fields), /up to 24 fields/);
  assert.throws(() => draft.buildPrivateReusableSetup(draft.fields), /up to 24 fields/);
});

test('B4: savePrivateGuidedSetup uses sync-excluded account-scoped storage and reopenPrivateGuidedSetup revalidates', async () => {
  const { host, store, getDeliveries, getRenders } = makeHost();
  const setup = setupFor('Team Flyer', manifest, 'sha256:abc', defaults, { tone: '#30ba78' }, new Set(['tone']));
  const draft = setupToGuidedDraft(setup, manifest, {
    expectedDigest: 'sha256:abc',
    lockedFieldIds: new Set(['legalLine']),
  });

  const { key, record } = await savePrivateGuidedSetup(host.state, draft, [
    { id: 'heroTitle', label: 'Session headline' },
    { id: 'speakerPhoto', label: 'Speaker headshot' },
  ]);
  assert.equal(isGuidedSetupSlot(key), true);
  assert.equal(isHiddenSlot(key), true);
  assert.equal(record.__guidedSetup.publishesAsTeamTool, false);
  assert.equal(record.__guidedSetup.teamReviewRequired, true);
  assert.equal(getDeliveries(), 0);
  assert.equal(getRenders(), 0);

  // Sync collection strictly excludes private guided setups.
  const synced = await collectLocalRecords({ host, storage: { getItem: () => null } as unknown as Storage } as never);
  assert.equal([...synced.keys()].some(k => k.includes('__guidedsetup__')), false);

  // Reopening revalidates digest and restores guest labels while keeping locks enforced.
  const reopened = reopenPrivateGuidedSetup(record, manifest, { expectedDigest: 'sha256:abc' });
  assert.deepEqual(reopened.initialSelection, [
    { id: 'heroTitle', label: 'Session headline' },
    { id: 'speakerPhoto', label: 'Speaker headshot' },
  ]);
  assert.deepEqual(reopened.draft.lockedFields.map(f => f.id), ['legalLine']);

  // Digest mismatch on reopen fails closed.
  assert.throws(
    () => reopenPrivateGuidedSetup(record, manifest, { expectedDigest: 'sha256:changed' }),
    /Template changed/,
  );

  // Account scope isolation: switching account hides previous account's private setups.
  setAccountScope({ kind: 'member', instance: 'test', subject: 'other-user' });
  assert.deepEqual(await privateGuidedSetupHistory(host.state).read(), []);
  setAccountScope(null);
  assert.equal((await privateGuidedSetupHistory(host.state).read()).length, 1);
  assert.equal(store.size, 1);
});

test('openSetupGuidedDialog focuses first checkbox, preserves preview edits across label renames, and disables Save when empty', async () => {
  const { host, store, getDeliveries, getRenders } = makeHost();
  const setup = setupFor('Badge Batch', manifest, 'sha256:abc', defaults, { tone: '#30ba78' }, new Set(['tone']));
  const constraints: ProtectionConstraintV1[] = [
    {
      id: 'lock-legal',
      objectId: 'legalLine',
      kind: 'words',
      tier: 'required',
      expected: { text: 'Official legal text' },
    },
  ];

  const dialog = openSetupGuidedDialog(setup, manifest, host, {
    constraints,
    expectedDigest: 'sha256:abc',
  });
  assert.ok(dialog);
  assert.equal(openSetupGuidedDialog(setup, manifest, host, { constraints, expectedDigest: 'sha256:abc' }), null);

  // First eligible checkbox receives focus on open.
  const checkboxes = [...dialog.querySelectorAll<HTMLInputElement>('fieldset input[type="checkbox"]')];
  assert.equal(document.activeElement, checkboxes[0]);

  assert.match(dialog.textContent!, /Protected fields stay fixed and cannot be made editable: Legal notice/);
  assert.match(dialog.textContent!, /Preview only\. Nothing will be sent\./);
  assert.match(dialog.textContent!, /Publishing as a team tool is separate and requires the usual team review/);

  const form = dialog.querySelector('form.guided')!;
  const submitBtn = form.querySelector<HTMLButtonElement>('button.btn--primary')!;
  assert.equal(submitBtn.disabled, true);

  const formInputs = [...form.querySelectorAll<HTMLInputElement>('input')];
  assert.equal(formInputs.length, 3);
  assert.equal(formInputs[0]!.disabled, false);
  assert.equal(formInputs[1]!.disabled, false);
  assert.equal(formInputs[2]!.disabled, true);

  // Type in preview, then rename guest label: preview edit is preserved.
  const liveTextInput = dialog.querySelector<HTMLInputElement>('form.guided input[type="text"]:not(:disabled)')!;
  liveTextInput.value = 'Keynote 2026';
  liveTextInput.dispatchEvent(new window.Event('input'));

  const labelInput = dialog.querySelector<HTMLInputElement>('[aria-label="Guest label for Hero title"]')!;
  labelInput.value = 'Session headline';
  labelInput.dispatchEvent(new window.Event('input'));
  assert.match(dialog.querySelector('form.guided')!.textContent!, /Session headline/);
  assert.equal(dialog.querySelector<HTMLInputElement>('form.guided input[type="text"]:not(:disabled)')!.value, 'Keynote 2026');

  // Unchecking all fields disables Save.
  const saveBtn = [...dialog.querySelectorAll('button')].find(b => b.textContent === 'Save private reusable setup')!;
  for (const box of checkboxes) box.click();
  assert.equal(saveBtn.disabled, true);
  // Re-check first field re-enables Save.
  checkboxes[0]!.click();
  assert.equal(saveBtn.disabled, false);

  saveBtn.click();
  await tick();
  assert.equal(store.size, 1);
  assert.match(dialog.textContent!, /private reusable setup, not a published team tool/);
  assert.equal(getDeliveries(), 0);
  assert.equal(getRenders(), 0);

  setAccountScope({ kind: 'member', instance: 'test', subject: 'other' });
  setAccountScope(null);
  assert.equal(dialog.open, false);
  dialog.remove();
});

test('B1 & B4 integration: wireSetups enforces Plan 426 protections, fails closed when unverifiable, and reopens saved private guided setups', async () => {
  const { host, getDeliveries, getRenders } = makeHost();
  const history = setupHistory(host.state);
  const root = document.createElement('div');
  const menu = document.createElement('div');
  document.body.append(root, menu);

  let batchChanges = 0;
  const rows = [{
    uid: 'r1',
    filename: 'card-1',
    toolId: 'summit-card',
    artifactDigest: 'sha256:abc',
    manifest,
    values: { heroTitle: 'Personal Row 1', tone: '#30ba78', personalNote: 'Secret Row 1' },
  }];

  let failProtections = false;
  wireSetups(
    root,
    menu,
    host,
    defaults,
    () => rows,
    () => {},
    () => { batchChanges++; },
    () => false,
    async () => ({ manifest, artifactDigest: 'sha256:abc' } as LoadedTool),
    async () => {
      if (failProtections) return null;
      return {
        requiredConstraints: [{
          id: 'policy-legal',
          objectId: 'legalLine',
          kind: 'words',
          tier: 'required',
          expected: { text: 'Official legal text' },
        }],
      };
    },
  );

  // Zero first-run guided bridge buttons before saving a setup.
  const trigger = menu.querySelector('button')!;
  trigger.click();
  await tick();
  assert.equal(document.querySelector('button[aria-label*="as guided form"]'), null);
  const emptyModal = document.querySelector<HTMLDialogElement>('dialog.repeat-review')!;
  emptyModal.close();
  emptyModal.remove();

  // Save a repeat setup and verify fail-closed when protections cannot be verified.
  await history.write([
    setupFor('Summit Cards', manifest, 'sha256:abc', defaults, rows[0]!.values, new Set(['tone'])),
  ]);

  failProtections = true;
  root.dispatchEvent(new window.KeyboardEvent('keydown', {
    altKey: true,
    shiftKey: true,
    code: 'KeyR',
    bubbles: true,
    cancelable: true,
  }));
  await tick();
  const guidedTrigger = document.querySelector<HTMLButtonElement>('[aria-label="Share Summit Cards as guided form"]')!;
  guidedTrigger.click();
  await tick();
  // Saved setups modal stays open and reports the protection verification error visibly.
  const setupsModal = document.querySelector<HTMLDialogElement>('dialog.repeat-review')!;
  assert.equal(setupsModal.open, true);
  assert.match(setupsModal.querySelector('[role="status"]')!.textContent!, /Could not verify required protections/);
  assert.equal(document.querySelector('dialog.guided-author'), null);

  // Now with verifiable protections, Share as guided form opens and keeps legalLine locked.
  failProtections = false;
  guidedTrigger.focus();
  assert.equal(document.activeElement, guidedTrigger);
  guidedTrigger.click();
  await tick();

  const guidedDialog = document.querySelector<HTMLDialogElement>('dialog.guided-author')!;
  assert.ok(guidedDialog);
  assert.equal(guidedDialog.open, true);
  assert.doesNotMatch(guidedDialog.textContent!, /Personal Row 1|Secret Row 1/);
  assert.match(guidedDialog.textContent!, /Protected fields stay fixed and cannot be made editable: Legal notice/);

  // Rename guest label and save private reusable setup.
  const labelInput = guidedDialog.querySelector<HTMLInputElement>('[aria-label="Guest label for Hero title"]')!;
  labelInput.value = 'Custom guest headline';
  labelInput.dispatchEvent(new window.Event('input'));
  const saveBtn = [...guidedDialog.querySelectorAll('button')].find(b => b.textContent === 'Save private reusable setup')!;
  saveBtn.click();
  await tick();
  const closeBtn = [...guidedDialog.querySelectorAll('button')].find(b => b.textContent === 'Close')!;
  closeBtn.click();
  guidedDialog.remove();

  // Reopen Saved setups -> list shows the saved private guided setup -> Reopen restores guest label & locks.
  trigger.click();
  await tick();
  const reopenBtn = document.querySelector<HTMLButtonElement>('[aria-label="Reopen guided form Summit Cards (private setup)"]')!;
  assert.ok(reopenBtn);
  reopenBtn.click();
  await tick();

  const reopenedDialog = document.querySelector<HTMLDialogElement>('dialog.guided-author')!;
  assert.ok(reopenedDialog);
  assert.equal(reopenedDialog.open, true);
  assert.match(reopenedDialog.querySelector('form.guided')!.textContent!, /Custom guest headline/);
  assert.match(reopenedDialog.textContent!, /Protected fields stay fixed and cannot be made editable: Legal notice/);

  // Zero batch mutations, zero deliveries, zero renders throughout.
  assert.equal(batchChanges, 0);
  assert.equal(getDeliveries(), 0);
  assert.equal(getRenders(), 0);

  const closeReopenedBtn = [...reopenedDialog.querySelectorAll('button')].find(b => b.textContent === 'Close')!;
  closeReopenedBtn.click();
  reopenedDialog.remove();
  root.remove();
  menu.remove();
});

test('B1 regression: wireSetups without injected resolver enforces embedded box protections and fails closed on malformed boxes', async () => {
  const { host } = makeHost();
  const history = setupHistory(host.state);
  const root = document.createElement('div');
  const menu = document.createElement('div');
  document.body.append(root, menu);

  const validBox = {
    id: 'legalLine',
    kind: 'text',
    keepConstraints: {
      version: 1,
      items: [{
        id: 'req-legal',
        objectId: 'legalLine',
        kind: 'words',
        tier: 'required',
        expected: { text: 'Confidential legal words' },
      }],
    },
  };
  const rows: Array<{
    uid: string;
    filename: string;
    toolId: string;
    artifactDigest: string;
    manifest: ToolManifest;
    values: Record<string, unknown>;
  }> = [{
    uid: 'r1',
    filename: 'card-1',
    toolId: 'summit-card',
    artifactDigest: 'sha256:abc',
    manifest,
    values: { heroTitle: 'Row headline', tone: '#30ba78', boxes: [validBox] },
  }];

  await history.write([
    setupFor('Default Wiring', manifest, 'sha256:abc', defaults, { tone: '#30ba78' }, new Set(['tone'])),
  ]);

  // No custom resolveProtections injected.
  wireSetups(
    root,
    menu,
    host,
    defaults,
    () => rows,
    () => {},
    () => {},
    () => false,
    async () => ({ manifest, artifactDigest: 'sha256:abc' } as LoadedTool),
  );

  // 1. Valid embedded box protection locks legalLine without any custom resolver.
  const trigger = menu.querySelector('button')!;
  trigger.click();
  await tick();
  document.querySelector<HTMLButtonElement>('[aria-label="Share Default Wiring as guided form"]')!.click();
  await tick();
  const guidedDialog = document.querySelector<HTMLDialogElement>('dialog.guided-author')!;
  assert.ok(guidedDialog);
  assert.match(guidedDialog.textContent!, /Protected fields stay fixed and cannot be made editable: Legal notice/);
  const closeBtn = [...guidedDialog.querySelectorAll('button')].find(b => b.textContent === 'Close')!;
  closeBtn.click();
  guidedDialog.remove();

  // 2. Malformed serialized boxes payload fails closed and keeps Saved setups modal open.
  rows[0]!.values.boxes = '{malformed-json';
  trigger.click();
  await tick();
  document.querySelector<HTMLButtonElement>('[aria-label="Share Default Wiring as guided form"]')!.click();
  await tick();
  const setupsModal = document.querySelector<HTMLDialogElement>('dialog.repeat-review')!;
  assert.equal(setupsModal.open, true);
  assert.match(setupsModal.querySelector('[role="status"]')!.textContent!, /Could not verify required protections/);
  assert.equal(document.querySelector('dialog.guided-author'), null);
  setupsModal.close();
  setupsModal.remove();

  // 3. Malformed keepConstraints envelope also fails closed.
  rows[0]!.values.boxes = [{ id: 'legalLine', keepConstraints: { version: 1, items: 'not-an-array' } }];
  trigger.click();
  await tick();
  document.querySelector<HTMLButtonElement>('[aria-label="Share Default Wiring as guided form"]')!.click();
  await tick();
  const setupsModal2 = document.querySelector<HTMLDialogElement>('dialog.repeat-review')!;
  assert.equal(setupsModal2.open, true);
  assert.match(setupsModal2.querySelector('[role="status"]')!.textContent!, /Could not verify required protections/);
  assert.equal(document.querySelector('dialog.guided-author'), null);
  setupsModal2.close();
  setupsModal2.remove();

  root.remove();
  menu.remove();
});

test('B3 regression: persisted SetupProtections and private guided records strip secret text, personal inputs, and arbitrary nested metadata', async () => {
  const { host } = makeHost();
  const history = setupHistory(host.state);

  const rowValues = {
    tone: '#30ba78',
    boxes: [
      {
        id: 'legalLine',
        kind: 'text',
        keepConstraints: {
          version: 1,
          items: [{
            id: 'req-legal',
            objectId: 'legalLine',
            kind: 'words',
            tier: 'required',
            label: 'SECRET_LABEL_888',
            expected: { text: 'SECRET_WORDS_999' },
            extra: { nested: { secretToken: 'NESTED_LEAK_777' } },
            authority: {
              source: 'Legal policy',
              sourceKind: 'brand-policy',
              whoMayChange: 'Brand team',
              ruleId: 'L-1',
              note: 'SECRET_NOTE_666',
              customBag: { batchFileId: 'NESTED_AUTH_555' },
            },
          }],
        },
      },
      {
        id: 'personalNote',
        kind: 'text',
        keepConstraints: {
          version: 1,
          items: [{
            id: 'req-personal',
            objectId: 'personalNote',
            kind: 'words',
            tier: 'required',
            expected: { text: 'PERSONAL_SECRET_444' },
            extra: { secret: 'PERSONAL_EXTRA_333' },
          }],
        },
      },
    ],
  };

  const setup = setupFor('Clean Sync', manifest, 'sha256:abc', defaults, rowValues, new Set(['tone']));
  await history.write([setup]);

  const draft = setupToGuidedDraft(setup, manifest, { expectedDigest: 'sha256:abc' });
  assert.deepEqual(draft.lockedFields.map(f => f.id), ['legalLine']);
  const { record } = await savePrivateGuidedSetup(host.state, draft, draft.initial);

  // Check ordinary sync collection (which includes session/__xprefs__:repeat-v1:*).
  const synced = await collectLocalRecords({ host, storage: { getItem: () => null } as unknown as Storage } as never);
  const syncJson = JSON.stringify([...synced.values()]);
  const guidedJson = JSON.stringify(record);

  const forbidden = /SECRET_WORDS_999|SECRET_LABEL_888|NESTED_LEAK_777|SECRET_NOTE_666|NESTED_AUTH_555|PERSONAL_SECRET_444|PERSONAL_EXTRA_333/;
  assert.doesNotMatch(syncJson, forbidden);
  assert.doesNotMatch(guidedJson, forbidden);
});

test('B1 edge case: malformed constraint items (missing kind or bad tier string) fail closed', async () => {
  const { extractRowRequiredProtections } = await import('./repeat-production.ts');

  assert.throws(
    () => extractRowRequiredProtections({
      boxes: [{ id: 'legalLine', keepConstraints: { version: 1, items: [{ tier: 'required', id: 'req' }] } }],
    }),
    /Could not verify required protections/,
  );

  assert.throws(
    () => extractRowRequiredProtections({
      boxes: [{ id: 'legalLine', keepConstraints: { version: 1, items: [{ tier: 'required ', id: 'req', kind: 'words' }] } }],
    }),
    /Could not verify required protections/,
  );
});

test('B3 edge case: history write boundaries sanitize older unsanitized records before persisting', async () => {
  const { host, store } = makeHost();
  const repeatStore = setupHistory(host.state);
  const guidedStore = privateGuidedSetupHistory(host.state);

  const dirtyRule = {
    id: 'req-legal',
    objectId: 'legalLine',
    kind: 'words',
    tier: 'required' as const,
    label: 'OLD_SECRET_LABEL',
    expected: { text: 'OLD_SECRET_WORDS' },
    extra: { token: 'OLD_NESTED_EXTRA' },
    authority: {
      source: 'Legal policy',
      sourceKind: 'brand-policy',
      whoMayChange: 'Brand team',
      ruleId: 'L-1',
      note: 'OLD_SECRET_NOTE',
      customBag: { nested: 'OLD_AUTH_LEAK' },
    },
  };

  const legacySetup = {
    ...setupFor('Legacy', manifest, 'sha256:abc', defaults, { tone: '#30ba78' }, new Set(['tone'])),
    protections: {
      requiredConstraints: [dirtyRule as unknown as import('./repeat-production.ts').SanitizedRequiredRule],
      lockedFieldIds: ['legalLine'],
    },
  };
  await repeatStore.write([legacySetup]);

  const draft = setupToGuidedDraft(legacySetup, manifest, { expectedDigest: 'sha256:abc' });
  const legacyGuided = draft.buildPrivateReusableSetup(draft.initial);
  legacyGuided.__guidedSetup.requiredConstraints = [
    dirtyRule as unknown as import('./repeat-production.ts').SanitizedRequiredRule,
  ];
  await guidedStore.write([legacyGuided]);

  const allStoredJson = JSON.stringify([...store.values()]);
  assert.doesNotMatch(
    allStoredJson,
    /OLD_SECRET_WORDS|OLD_SECRET_LABEL|OLD_NESTED_EXTRA|OLD_SECRET_NOTE|OLD_AUTH_LEAK/,
  );
  // Enforcement metadata itself is preserved.
  const storedRepeat = await repeatStore.read();
  assert.equal(storedRepeat[0]!.protections?.requiredConstraints[0]?.objectId, 'legalLine');
  const storedGuided = await guidedStore.read();
  assert.equal(storedGuided[0]!.__guidedSetup.requiredConstraints[0]?.objectId, 'legalLine');
});

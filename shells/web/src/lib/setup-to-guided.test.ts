// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { LoadedTool, ToolManifest } from '../../../../engine/src/loader.ts';
import type { ProtectionConstraintV1 } from '../../../../engine/src/what-stays.ts';
import { setupFor, setupHistory, type Setup } from './repeat-production.ts';
import { savePrivateGuidedSetup, setupToGuidedDraft } from './setup-to-guided.ts';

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

const tick = () => new Promise<void>(resolve => setImmediate(resolve));

const manifest: ToolManifest = {
  id: 'summit-card',
  version: '2.0.0',
  name: 'Summit Card',
  render: { width: 800, height: 600, formats: ['png', 'pdf'] },
  inputs: [
    { id: 'heroTitle', type: 'text', required: true, maxLength: 40, default: 'Welcome to Summit' },
    { id: 'speakerPhoto', type: 'asset', label: 'Speaker photo', allowUpload: true },
    { id: 'legalLine', type: 'text', label: 'Legal notice', default: 'Official legal text' },
    { id: 'tone', type: 'color', label: 'Brand tone', default: '#30ba78' },
    { id: 'layout', type: 'select', label: 'Layout', options: [{ value: 'split' }, { value: 'full' }] },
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
    },
    assets: {
      get: async (id: string) => ({ id }),
    },
    export: {
      download: () => { deliveries++; },
      render: async () => { renders++; return new Blob(); },
    },
  } as unknown as HostV1;
  return { host, store, getDeliveries: () => deliveries, getRenders: () => renders };
}

test('setupToGuidedDraft maps approved non-private fields, strips personal data, and enforces Plan 426 required locks', () => {
  const rowValues = {
    heroTitle: 'Alice Personal Row Headline',
    speakerPhoto: { id: 'personal-headshot-123' },
    legalLine: 'Tampered row text',
    tone: '#0c322c',
    layout: 'split',
    personalNote: 'Secret personal row note',
    ownerName: 'Alice Profile',
    authorMeta: 'Alice Meta',
  };
  const base = setupFor('Event Cards', manifest, 'sha256:abc', defaults, rowValues, new Set(['tone', 'layout']));
  // Simulate tampered setup settings containing personal row data, a file handle, and unknown overrides.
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
      // Personal pin must NOT lock heroTitle.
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

  // Approved fixed settings keep only sanitized reusable settings.
  assert.deepEqual(draft.fixedSettings, { tone: '#0c322c', layout: 'split' });
  assert.deepEqual(draft.fixedSummary, ['Brand tone: #0c322c', 'Layout: split']);

  // Candidate editable fields have friendly labels and manifest sample values only (never row values).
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

  // Private fields, conditional fields, and injected row overrides are stripped.
  for (const excluded of ['personalNote', 'ownerName', 'authorMeta', 'conditionalNote', 'heroTitle', 'fileHandle']) {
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

  const serialized = JSON.stringify(preview);
  assert.doesNotMatch(serialized, /Alice Personal Row|personal-headshot-123|Secret personal|555-0100|secret-handle|Injected/);

  // Explicit separation of private reusable setup vs team tool publishing, and no auto-batch.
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

test('setupToGuidedDraft rejects mismatched template id, version, or digest', () => {
  const setup = setupFor('Proof', manifest, 'sha256:v1', defaults, { tone: '#ffffff' }, new Set(['tone']));
  assert.throws(
    () => setupToGuidedDraft(setup, { ...manifest, id: 'other-tool' }),
    /different template/,
  );
  assert.throws(
    () => setupToGuidedDraft(setup, { ...manifest, version: '2.1.0' }),
    /Template changed/,
  );
  assert.throws(
    () => setupToGuidedDraft(setup, manifest, { expectedDigest: 'sha256:v2' }),
    /Template changed/,
  );
});

test('savePrivateGuidedSetup writes only via host.state and never publishes as a team tool', async () => {
  const { host, store, getDeliveries, getRenders } = makeHost();
  const setup = setupFor('Team Flyer', manifest, 'sha256:abc', defaults, { tone: '#30ba78' }, new Set(['tone']));
  const draft = setupToGuidedDraft(setup, manifest, { expectedDigest: 'sha256:abc' });

  const { key, record } = await savePrivateGuidedSetup(host.state, draft, draft.initial);
  assert.ok(key.startsWith('summit-card:'));
  assert.equal(store.size, 1);
  assert.deepEqual(store.get(key), record);
  assert.equal(record.__guidedSetup.publishesAsTeamTool, false);
  assert.equal(record.__guidedSetup.teamReviewRequired, true);
  assert.equal(getDeliveries(), 0);
  assert.equal(getRenders(), 0);

  await assert.rejects(
    () => savePrivateGuidedSetup(host.state, draft, [{ ...draft.fields[0]!, label: '   ' }]),
    /Give each selected field a label/,
  );
});

test('openSetupGuidedDialog renders real recipientForm preview, enforces locked fields, and saves locally without auto-delivery', async () => {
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
  // Single-instance guard prevents duplicate modals.
  assert.equal(openSetupGuidedDialog(setup, manifest, host, { constraints, expectedDigest: 'sha256:abc' }), null);

  // Protected field is listed as fixed and rendered disabled in the real recipientForm.
  assert.match(dialog.textContent!, /Protected fields stay fixed and cannot be made editable: Legal notice/);
  assert.match(dialog.textContent!, /Preview only\. Nothing will be sent\./);
  assert.match(dialog.textContent!, /Publishing as a team tool is separate and requires the usual team review/);

  const form = dialog.querySelector('form.guided')!;
  assert.ok(form);
  const submitBtn = form.querySelector<HTMLButtonElement>('button.btn--primary')!;
  assert.equal(submitBtn.disabled, true);

  const formInputs = [...form.querySelectorAll<HTMLInputElement>('input')];
  // 2 editable fields (Hero title, Speaker photo) + 1 disabled locked field (Legal notice).
  assert.equal(formInputs.length, 3);
  assert.equal(formInputs[0]!.disabled, false);
  assert.equal(formInputs[1]!.disabled, false);
  assert.equal(formInputs[2]!.disabled, true);

  // Rename friendly guest label and verify live recipientForm reflects the new label.
  const labelInput = dialog.querySelector<HTMLInputElement>('[aria-label="Guest label for Hero title"]')!;
  labelInput.value = 'Session headline';
  labelInput.dispatchEvent(new window.Event('input'));
  assert.match(dialog.querySelector('form.guided')!.textContent!, /Session headline/);

  // Typing in the real recipientForm updates live preview and validates maxLength.
  const liveTextInput = dialog.querySelector<HTMLInputElement>('form.guided input[type="text"]:not(:disabled)')!;
  liveTextInput.value = 'Keynote 2026';
  liveTextInput.dispatchEvent(new window.Event('input'));
  assert.match(dialog.querySelector('form.guided')!.textContent!, /Keynote 2026/);

  liveTextInput.value = 'X'.repeat(60);
  liveTextInput.dispatchEvent(new window.Event('input'));
  assert.match(dialog.querySelector('form.guided [role="status"]')!.textContent!, /Shorten this text to fit/);

  // Save private reusable setup stores via host.state and never triggers export/delivery.
  const saveBtn = [...dialog.querySelectorAll('button')].find(b => b.textContent === 'Save private reusable setup')!;
  saveBtn.click();
  await tick();
  assert.equal(store.size, 1);
  assert.match(dialog.textContent!, /private reusable setup, not a published team tool/);
  assert.equal(getDeliveries(), 0);
  assert.equal(getRenders(), 0);

  // Account scope change closes the modal cleanly.
  setAccountScope({ kind: 'member', instance: 'test', subject: 'other' });
  setAccountScope(null);
  assert.equal(dialog.open, false);
  dialog.remove();
});

test('repeat-setups shows Share as guided form only after saving a setup and opens preview via keyboard without running batch', async () => {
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
  );

  // Open Saved setups when no setup has been saved yet: zero first-run guided bridge buttons.
  const trigger = menu.querySelector('button')!;
  trigger.click();
  await tick();
  assert.equal(document.querySelector('button[aria-label*="as guided form"]'), null);
  const setupModal = document.querySelector<HTMLDialogElement>('dialog.repeat-review')!;
  setupModal.close();
  setupModal.remove();

  // Now save a repeat setup and reopen via keyboard shortcut (Alt+Shift+R).
  await history.write([
    setupFor('Summit Cards', manifest, 'sha256:abc', defaults, rows[0]!.values, new Set(['tone'])),
  ]);

  root.dispatchEvent(new window.KeyboardEvent('keydown', {
    altKey: true,
    shiftKey: true,
    code: 'KeyR',
    bubbles: true,
    cancelable: true,
  }));
  await tick();

  const guidedTrigger = document.querySelector<HTMLButtonElement>('[aria-label="Share Summit Cards as guided form"]')!;
  assert.ok(guidedTrigger);
  assert.equal(guidedTrigger.type, 'button');
  assert.equal(guidedTrigger.textContent, 'Share as guided form...');

  // Focus and activate the button.
  guidedTrigger.focus();
  assert.equal(document.activeElement, guidedTrigger);
  guidedTrigger.click();
  await tick();

  const guidedDialog = document.querySelector<HTMLDialogElement>('dialog.guided-author')!;
  assert.ok(guidedDialog);
  assert.equal(guidedDialog.open, true);
  // Real recipientForm is rendered with sample data, never the batch row's personal values.
  assert.ok(guidedDialog.querySelector('form.guided'));
  assert.doesNotMatch(guidedDialog.textContent!, /Personal Row 1|Secret Row 1/);
  // Reopening / previewing never mutates batch rows, runs a batch, or delivers files.
  assert.equal(batchChanges, 0);
  assert.equal(getDeliveries(), 0);
  assert.equal(getRenders(), 0);

  guidedDialog.close();
  root.remove();
  menu.remove();
});

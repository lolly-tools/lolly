// SPDX-License-Identifier: MPL-2.0
/**
 * Plan 386 M1/M2 app controls:
 *   1. Runtime `setCommunication` + tool sidebar Kind selector (`comm-line.ts`)
 *   2. Asset picker `mark-use` filtering (`picker-mark-use.ts` + `openPicker`)
 *   3. Insert required line in Lolly Design (`design-required-line.ts`) + Share-with-rules lock
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import type { AssetRef, HostV1 } from '@lolly-tools/core/host-v1';
import { createRuntime } from '../engine/src/runtime.ts';
import { checkDesignHouseRules } from '../engine/src/design-house-rules.ts';
import { designVariants, makeDesignInput, newDesignToolDraft } from '../engine/src/design-tool/draft.ts';
import { TOKEN_EXT } from '../engine/src/token-ext.ts';
import { checkMarkUseForPicker, markPatternMatches } from '../shells/web/src/views/picker-mark-use.ts';
import {
  attachRequiredLineAddItem,
  buildRequiredLineBox,
  isRequiredLineBox,
  requiredLinesFor,
} from '../shells/web/src/views/design-required-line.ts';

registerHooks({
  load(url: string, ctx: unknown, next: (u: string, c: unknown) => unknown) {
    if (url.endsWith('.css')) return { format: 'module', shortCircuit: true, source: 'export default {};' };
    return next(url, ctx);
  },
} as Parameters<typeof registerHooks>[0]);

const dom = new JSDOM('<!DOCTYPE html><body></body>', { url: 'https://lolly.test/' });
dom.window.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
dom.window.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
for (const k of [
  'window', 'document', 'HTMLElement', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLOptionElement',
  'HTMLButtonElement', 'HTMLImageElement', 'HTMLDetailsElement',
  'Element', 'Node', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent', 'DOMParser',
  'getComputedStyle', 'MutationObserver', 'IntersectionObserver', 'localStorage',
]) {
  const v = (dom.window as unknown as Record<string, unknown>)[k];
  if (v !== undefined) (globalThis as Record<string, unknown>)[k] = v;
}
globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => Number(setTimeout(() => cb(0), 0))) as typeof requestAnimationFrame;
globalThis.cancelAnimationFrame = ((h: number) => clearTimeout(h)) as typeof cancelAnimationFrame;
(globalThis as Record<string, unknown>).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} });
(globalThis as Record<string, unknown>).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
if (!(globalThis as Record<string, unknown>).IntersectionObserver) {
  (globalThis as Record<string, unknown>).IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
}

const { mountCommLine } = await import('../shells/web/src/views/tool/comm-line.ts');
const { openPicker } = await import('../shells/web/src/views/picker.ts');
const { setCurrentPiece } = await import('../shells/web/src/lib/partner-kit-state.ts');

const ROOT = resolve(import.meta.dirname, '..');

const HARBOUR_DOC = {
  $extensions: {
    [TOKEN_EXT]: {
      communications: [
        { id: 'community-campaign', label: 'Community campaign', description: 'Conservation and community work.' },
        { id: 'service-notice', label: 'Service notice' },
        { id: 'account-message', label: 'Account message', made: false, reason: 'Sent from the billing system.' },
      ],
      brandSystem: {
        schemaVersion: 1,
        id: 'harbour-shire-water',
        label: 'Harbour Shire Water',
        roles: [],
        bindings: [],
        rules: [
          {
            id: 'community-lockup-only',
            label: 'Keep the community campaign lockup to community campaigns',
            kind: 'mark-use',
            roleIds: [],
            parameters: {
              marks: ['harbour/logo/community-campaign*'],
              only: ['community-campaign'],
            },
            requirement: 'required',
            origin: { kind: 'source', reference: 'Harbour Shire Water brand guide', locator: 'page 4' },
            review: { state: 'approved', authority: 'brand-team' },
          },
          {
            id: 'draft-mark-rule',
            label: 'Draft mark rule should not block picker',
            kind: 'mark-use',
            roleIds: [],
            parameters: {
              marks: ['harbour/logo/master'],
              only: ['community-campaign'],
            },
            requirement: 'required',
            origin: { kind: 'source', reference: 'Harbour Shire Water brand guide', locator: 'page 4' },
            review: { state: 'draft' },
          },
          {
            id: 'interpreter-line',
            label: 'Every notice carries the interpreter line',
            kind: 'required-line',
            roleIds: [],
            parameters: {
              communications: ['service-notice'],
              line: 'interpreter',
              text: 'Need an interpreter? Call 131 450.',
              minSize: { px: 14, pt: 7 },
            },
            requirement: 'required',
            origin: { kind: 'source', reference: 'Harbour Shire Water brand guide', locator: 'page 9' },
            review: { state: 'approved', authority: 'brand-team' },
          },
          {
            id: 'conservation-footer',
            label: 'Every campaign carries the conservation footer',
            kind: 'required-line',
            roleIds: [],
            parameters: {
              communications: ['community-campaign'],
              line: 'conservation',
              text: 'Harbour Shire Water community programme.',
              minSize: { px: 16, pt: 8 },
            },
            requirement: 'required',
            origin: { kind: 'source', reference: 'Harbour Shire Water brand guide', locator: 'page 10' },
            review: { state: 'approved', authority: 'brand-team' },
          },
          {
            id: 'draft-line',
            label: 'Draft line should not be offered',
            kind: 'required-line',
            roleIds: [],
            parameters: {
              communications: ['service-notice'],
              line: 'draft-only',
              text: 'Draft wording.',
              minSize: { px: 14, pt: 7 },
            },
            requirement: 'required',
            origin: { kind: 'source', reference: 'Harbour Shire Water brand guide', locator: 'page 11' },
            review: { state: 'draft' },
          },
        ],
      },
    },
  },
};

const settle = async (): Promise<void> => {
  for (let i = 0; i < 8; i++) await new Promise<void>(r => setTimeout(r, 0));
};

test('runtime.setCommunication updates communication, issues, and emits', async () => {
  const host = {
    version: '1',
    capabilities: [],
    log() {},
    profile: { get: async () => ({}) },
    tokens: {
      snapshot: async () => ({ document: HARBOUR_DOC, version: '1', system: { id: 'harbour', label: 'Harbour Shire Water' } }),
    },
    assets: {
      query: async () => [],
      get: async () => null,
      isAvailable: async () => true,
    },
  } as unknown as HostV1;

  const tool = {
    manifest: {
      id: 'notice-card',
      name: 'Notice card',
      version: '1.0.0',
      render: { kind: 'html', width: 800, height: 600 },
      inputs: [{ id: 'heading', type: 'text', label: 'Heading', default: 'Works notice' }],
    },
    template: '<div>{{heading}}</div>',
    css: '',
  };

  const rt = await createRuntime(tool as never, host);
  let emits = 0;
  rt.subscribe(() => { emits++; });
  const initialEmits = emits;

  assert.equal(rt.communication, undefined);
  assert.deepEqual(rt.communicationIssues, []);

  rt.setCommunication?.('service-notice');
  await settle();
  assert.equal(rt.communication, 'service-notice');
  assert.deepEqual(rt.communicationIssues, []);
  assert.equal(emits, initialEmits + 1);

  const readIssues = () => rt.communicationIssues;
  rt.setCommunication?.('account-message');
  await settle();
  assert.equal(rt.communication, 'account-message');
  assert.equal(readIssues().length, 1);
  assert.equal(readIssues()[0]?.code, 'communication.not-made');

  rt.setCommunication?.('unknown-kind');
  await settle();
  assert.equal(readIssues()[0]?.code, 'communication.unknown');

  rt.setCommunication?.(null);
  await settle();
  assert.equal(rt.communication, undefined);
  assert.deepEqual(rt.communicationIssues, []);
});

test('mountCommLine renders selectable kinds, omits made:false, and shows refusal notice when loaded', async () => {
  const makeRoot = () => {
    const el = dom.window.document.createElement('div');
    el.innerHTML = '<details class="input-section" id="theme-section" hidden><summary>Design system</summary><div id="theme-section-body"></div></details>';
    return el;
  };
  const tokenHost = { tokens: { raw: async () => HARBOUR_DOC } } as unknown as Pick<HostV1, 'tokens'>;

  // 1. Standard case: selectable kinds only, made:false excluded.
  const root1 = makeRoot();
  let current: string | undefined;
  let dirtyCount = 0;
  const line1 = mountCommLine({
    root: root1,
    host: tokenHost,
    runtime: {
      get communication() { return current; },
      setCommunication(next) { current = next || undefined; },
    },
    markDirty() { dirtyCount++; },
  });
  await settle();
  assert.equal(line1.visible(), true);
  const select1 = root1.querySelector<HTMLSelectElement>('[data-comm-select]')!;
  const values1 = [...select1.options].map(o => o.value);
  assert.deepEqual(values1, ['', 'community-campaign', 'service-notice']);
  assert.equal(root1.querySelector('[data-comm-notice]'), null);

  select1.value = 'service-notice';
  select1.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.equal(current, 'service-notice');
  assert.equal(dirtyCount, 1);
  line1.destroy();

  // 2. Loaded piece carrying a made:false kind shows refusal notice cleanly until changed.
  const root2 = makeRoot();
  let current2: string | undefined = 'account-message';
  const line2 = mountCommLine({
    root: root2,
    host: tokenHost,
    runtime: {
      get communication() { return current2; },
      setCommunication(next) { current2 = next || undefined; },
    },
    markDirty() {},
  });
  await settle();
  const notice = root2.querySelector<HTMLElement>('[data-comm-notice]');
  assert.ok(notice, 'shows refusal notice for loaded made:false kind');
  assert.match(notice!.textContent ?? '', /Sent from the billing system/);
  const select2 = root2.querySelector<HTMLSelectElement>('[data-comm-select]')!;
  const disabledOpt = [...select2.options].find(o => o.value === 'account-message');
  assert.equal(disabledOpt?.disabled, true);

  select2.value = 'service-notice';
  select2.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  assert.equal(current2, 'service-notice');
  assert.equal(root2.querySelector('[data-comm-notice]'), null, 'notice clears after choosing an allowed kind');
  line2.destroy();
});

test('picker mark-use filtering matches lolly check and dims/refuses disallowed marks in openPicker', async () => {
  assert.equal(markPatternMatches('harbour/logo/community-campaign*', 'harbour/logo/community-campaign-lockup'), true);
  assert.equal(markPatternMatches('harbour/logo/master', 'harbour/logo/master'), true);
  assert.equal(checkMarkUseForPicker(HARBOUR_DOC, 'harbour/logo/community-campaign-lockup', null), null);
  assert.equal(checkMarkUseForPicker(HARBOUR_DOC, 'harbour/logo/community-campaign-lockup', 'community-campaign'), null);
  assert.equal(checkMarkUseForPicker(HARBOUR_DOC, 'harbour/logo/master', 'service-notice'), null, 'draft rule does not block');

  const blocked = checkMarkUseForPicker(HARBOUR_DOC, 'harbour/logo/community-campaign-lockup@dark', 'service-notice');
  assert.ok(blocked, 'disallowed mark blocked even with asset modifier');
  assert.match(blocked!.message, /Community campaign/);

  const assets: AssetRef[] = [
    { id: 'harbour/logo/master', type: 'vector', url: 'blob:master', meta: { name: 'Master logo', tags: ['logo'] } } as unknown as AssetRef,
    { id: 'harbour/logo/community-campaign-lockup', type: 'vector', url: 'blob:campaign', meta: { name: 'Campaign lockup', tags: ['logo'] } } as unknown as AssetRef,
  ];
  const pickerHost = {
    capabilities: [],
    log() {},
    tokens: { raw: async () => HARBOUR_DOC },
    profile: { get: async () => ({ favouriteAssets: [] }), set: async () => {} },
    state: { list: async () => [], load: async () => null, save: async () => {}, delete: async () => {} },
    compose: { render: async () => null, renderUrl: async () => null, _describeUrl: async () => null },
    assets: {
      query: async () => assets,
      get: async (id: string) => assets.find(a => a.id === id) ?? null,
      isAvailable: async () => true,
      _listUserAssets: async () => [],
      _userAssetsCount: async () => 0,
      _deleteUserAsset: async () => {},
      _iconThemes: async () => [],
      _photoTreatments: async () => [],
      _uploadUserAsset: async () => {},
    },
  };

  setCurrentPiece({ communication: 'service-notice' });
  try {
    const pickedPromise = openPicker(pickerHost as never, { type: 'image' } as never);
    await settle();
    const panel = dom.window.document.querySelector<HTMLElement>('.asset-picker-panel')!;
    const disallowedCard = panel.querySelector<HTMLElement>('[data-asset-id="harbour/logo/community-campaign-lockup"]')!;
    const allowedCard = panel.querySelector<HTMLElement>('[data-asset-id="harbour/logo/master"]')!;
    assert.equal(disallowedCard.getAttribute('aria-disabled'), 'true');
    assert.equal(disallowedCard.closest<HTMLElement>('.asset-picker-card')?.dataset.markUseBlocked, '1');
    assert.equal(allowedCard.hasAttribute('aria-disabled'), false);

    // Clicking the disallowed card refuses selection and displays an inline alert.
    disallowedCard.click();
    await settle();
    const err = disallowedCard.closest<HTMLElement>('.asset-picker-card')?.querySelector('.asset-picker-card-error');
    assert.ok(err, 'shows inline refusal note on click');
    assert.match(err!.textContent ?? '', /Community campaign/);

    // Clicking the allowed card resolves the picker with that asset.
    allowedCard.click();
    const picked = await pickedPromise;
    assert.equal(picked?.id, 'harbour/logo/master');
  } finally {
    setCurrentPiece(null);
    for (const n of dom.window.document.querySelectorAll('.asset-picker-panel, dialog')) n.remove();
  }
});

test('design-required-line inserts a compliant text layer and Share with rules refuses to expose it', async () => {
  const noticeLines = requiredLinesFor(HARBOUR_DOC, 'service-notice');
  assert.equal(noticeLines.length, 1);
  assert.equal(noticeLines[0]!.lineId, 'interpreter');
  assert.equal(noticeLines[0]!.text, 'Need an interpreter? Call 131 450.');
  assert.equal(noticeLines[0]!.minSizePx, 14);

  const allLines = requiredLinesFor(HARBOUR_DOC, null);
  assert.deepEqual(allLines.map(l => l.lineId), ['interpreter', 'conservation']);

  const frame = { id: 'artboard-1', kind: 'frame', x: 0, y: 0, w: 1080, h: 1080 };
  const box = buildRequiredLineBox(noticeLines[0]!, { boxes: [frame], frameId: 'artboard-1' });
  assert.equal(box.kind, 'text');
  assert.equal(box.line, 'interpreter');
  assert.equal(box.text, 'Need an interpreter? Call 131 450.');
  assert.equal(Number(box.fontSize) >= 14, true);
  assert.equal(isRequiredLineBox(box), true);
  assert.equal(isRequiredLineBox({ id: 'title', kind: 'text', text: 'Headline' }), false);

  // Verify the inserted layer satisfies engine checkDesignHouseRules with zero findings.
  const rules = HARBOUR_DOC.$extensions[TOKEN_EXT].brandSystem.rules.filter(r => r.review.state === 'approved');
  const check = checkDesignHouseRules([frame, box], rules as never, HARBOUR_DOC, { communication: 'service-notice' });
  assert.deepEqual(check.findings, []);

  // Verify Share with rules refuses to expose a required-line layer as a whole-layer editable input,
  // while still allowing recipes and normal text layers.
  const normalBox = { id: 'headline', kind: 'text', frame: 'artboard-1', x: 40, y: 40, w: 500, h: 80, text: 'Water works' };
  const variants = designVariants([frame, normalBox, box], 1080, 1080, '#ffffff');
  const draft = newDesignToolDraft(variants, 'Service notice');
  assert.equal(makeDesignInput(draft, String(box.id), 'text'), null, 'required-line layer cannot become a whole-layer field');
  assert.ok(makeDesignInput(draft, String(box.id), 'text', { recipe: true }), 'named slot recipe remains supported');
  assert.ok(makeDesignInput(draft, 'headline', 'text'), 'normal text layer stays editable');

  // Verify attachRequiredLineAddItem appends the menu item and commits the box on click.
  const popover = dom.window.document.createElement('div');
  const anchor = dom.window.document.createElement('button');
  dom.window.document.body.append(popover, anchor);
  let committed: Record<string, unknown> | null = null;
  let closed = false;
  attachRequiredLineAddItem({
    popover,
    anchor,
    host: { tokens: { raw: async () => HARBOUR_DOC } } as unknown as Pick<HostV1, 'tokens'>,
    communication: 'service-notice',
    iconHtml: '<svg></svg>',
    getBoxes: () => [frame],
    getSelection: () => new Set(['artboard-1']),
    commitBox: (next) => { committed = next; },
    spawnSubmenu: () => {},
    closePopover: () => { closed = true; },
  });
  await settle();
  const item = popover.querySelector<HTMLButtonElement>('[data-pop="insert-required-line"]');
  assert.ok(item, 'menu item appended');
  item!.click();
  assert.ok(committed, 'box committed');
  assert.equal((committed as Record<string, unknown>).line, 'interpreter');
  assert.equal(closed, true);
  popover.remove();
  anchor.remove();
});

test('Design manifest and blocks wire order keep line at slot 169 with chartId appended after', () => {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'community/design/tool.json'), 'utf8')) as {
    inputs: Array<{ id: string; fields?: Array<{ id: string }> }>;
  };
  const boxesInput = manifest.inputs.find(i => i.id === 'boxes')!;
  const fieldIds = boxesInput.fields!.map(f => f.id);
  assert.equal(fieldIds[169], 'line');
  assert.deepEqual(fieldIds.slice(169), ['line', 'chartId']);

  const wire = JSON.parse(readFileSync(join(ROOT, 'schemas/blocks-wire-order.json'), 'utf8')) as {
    inputs: Record<string, string[]>;
  };
  const designBoxes = wire.inputs['design:boxes']!;
  assert.equal(designBoxes[169], 'line');
  assert.deepEqual(designBoxes.slice(169), ['line', 'chartId']);
  assert.deepEqual(fieldIds, designBoxes);
});

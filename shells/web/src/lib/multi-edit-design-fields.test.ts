// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import type { DesignToolDraftV1 } from '@lolly-tools/core/design-tool-v1';
import type { InputValue } from '../../../../engine/src/inputs.ts';
import {
  applyMemberDesignFieldEdit,
  applySharedDesignFieldEdit,
  designFieldForLayerId,
  findSharedDesignFields,
  memberDesignFieldModel,
  sharedDesignFieldModel,
  type MultiEditDesignMember,
} from './multi-edit-design-fields.ts';

function makeDraft(maxLength = 40): DesignToolDraftV1 {
  return {
    schemaVersion: 1,
    id: 'design-poster',
    name: 'Poster',
    version: '1.0.0',
    presentation: 'sidebar',
    formats: ['png', 'svg', 'pdf'],
    defaultVariant: 'frame',
    variants: [{ id: 'frame', label: 'Poster', width: 1080, height: 1080, background: '#ffffff', boxes: [] }],
    inputs: [
      {
        input: { id: 'headline', label: 'Headline', type: 'text', default: 'Default title', maxLength },
        targets: [{ variantId: 'frame', layerId: 'title', property: 'text' }],
      },
    ],
    choices: [],
    recipes: [],
  };
}

function makeMember(
  text: string,
  opts: { live?: boolean; maxLength?: number; toolId?: string } = {},
): { member: MultiEditDesignMember; patches: Array<Record<string, InputValue>> } {
  const boxes = [
    { id: 'frame', kind: 'frame', x: 0, y: 0, w: 1080, h: 1080, bg: '#ffffff' },
    { id: 'title', kind: 'text', x: 40, y: 40, w: 900, h: 200, text, fontSize: 64, fg: '#111111', frame: 'frame' },
  ];
  const draft = makeDraft(opts.maxLength);
  const patches: Array<Record<string, InputValue>> = [];
  let liveBoxes: InputValue = boxes as unknown as InputValue;
  const runtime = opts.live
    ? {
        getModel: () => [{ id: 'boxes', value: liveBoxes }] as ReturnType<NonNullable<MultiEditDesignMember['runtime']>['getModel']>,
        applyPatch: async (patch: Record<string, InputValue>) => {
          patches.push(patch);
          if (patch.boxes !== undefined) liveBoxes = patch.boxes;
        },
      }
    : null;
  const member: MultiEditDesignMember = {
    tool: { manifest: { id: opts.toolId ?? 'design' } },
    data: { boxes, __designTool: draft },
    values: { boxes: boxes as unknown as InputValue },
    runtime,
    dirty: false,
  };
  return { member, patches };
}

test('findSharedDesignFields matches shared Design fields and builds live InputModelItems', () => {
  const a = makeMember('Spring Launch', { live: true });
  const b = makeMember('Autumn Launch', { live: false });
  const c = makeMember('Ignored', { toolId: 'qr-code' });
  const fields = findSharedDesignFields([a.member, b.member, c.member]);
  assert.equal(fields.length, 1);
  assert.equal(fields[0]!.id, 'headline');
  assert.deepEqual(fields[0]!.sessions, [0, 1]);

  const model = sharedDesignFieldModel([a.member, b.member, c.member], fields);
  assert.equal(model.length, 1);
  assert.equal(model[0]!.id, 'headline');
  assert.equal(model[0]!.value, 'Spring Launch');
});

test('findSharedDesignFields skips conflicting constraints and excluded tool input ids', () => {
  const a = makeMember('One', { maxLength: 20 });
  const b = makeMember('Two', { maxLength: 80 });
  assert.deepEqual(findSharedDesignFields([a.member, b.member]), []);

  const c = makeMember('Three', { maxLength: 20 });
  assert.deepEqual(findSharedDesignFields([a.member, c.member], new Set(['headline'])), []);
});

test('applySharedDesignFieldEdit fans edits to both live runtimes and buffered sessions', async () => {
  const live = makeMember('Before live', { live: true });
  const buffered = makeMember('Before buffered', { live: false });
  const members = [live.member, buffered.member];
  const [field] = findSharedDesignFields(members);
  assert.ok(field);

  const res = await applySharedDesignFieldEdit(members, field, 'Harbour Summit');
  assert.deepEqual(res, { ok: true });
  assert.equal(live.member.dirty, true);
  assert.equal(buffered.member.dirty, true);
  assert.equal(live.patches.length, 1);
  const liveTitle = (live.patches[0]!.boxes as Array<Record<string, unknown>>).find(b => b.id === 'title');
  const bufferedTitle = (buffered.member.values.boxes as Array<Record<string, unknown>>).find(b => b.id === 'title');
  assert.equal(liveTitle?.text, 'Harbour Summit');
  assert.equal(bufferedTitle?.text, 'Harbour Summit');
});

test('applySharedDesignFieldEdit refuses values that violate constraints without mutating members', async () => {
  const a = makeMember('Short', { live: true, maxLength: 10 });
  const b = makeMember('Also short', { live: false, maxLength: 10 });
  const members = [a.member, b.member];
  const [field] = findSharedDesignFields(members);
  assert.ok(field);

  const res = await applySharedDesignFieldEdit(members, field, 'This headline is far too long');
  assert.equal(res.ok, false);
  assert.match(res.error ?? '', /10 characters/);
  assert.equal(a.patches.length, 0);
  assert.equal(a.member.dirty, false);
  assert.equal(b.member.dirty, false);
});

test('memberDesignFieldModel, applyMemberDesignFieldEdit, and designFieldForLayerId support per-card localization', async () => {
  const boxes = [
    { id: 'frame', kind: 'frame', x: 0, y: 0, w: 1080, h: 1080, bg: '#ffffff' },
    { id: 'title-layer', kind: 'text', x: 40, y: 40, w: 900, h: 120, text: 'US Launch', fontSize: 64, fg: '#111111', frame: 'frame' },
    { id: 'price-layer', kind: 'text', x: 40, y: 200, w: 400, h: 80, text: 'Only $49 / mo', fontSize: 36, fg: '#111111', frame: 'frame' },
    { id: 'decor-layer', kind: 'rect', x: 0, y: 900, w: 1080, h: 180, bg: '#eeeeee', frame: 'frame' },
  ];
  const draft: DesignToolDraftV1 = {
    schemaVersion: 1,
    id: 'promo-card',
    name: 'Promo Card',
    version: '1.0.0',
    presentation: 'sidebar',
    formats: ['png'],
    defaultVariant: 'frame',
    variants: [{ id: 'frame', label: 'Promo', width: 1080, height: 1080, background: '#ffffff', boxes: [] }],
    inputs: [
      {
        input: { id: 'headline', label: 'Headline', type: 'text', default: 'Launch' },
        targets: [{ variantId: 'frame', layerId: 'title-layer', property: 'text' }],
      },
      {
        input: { id: 'price', label: 'Price', type: 'text', default: '$49' },
        targets: [],
      },
    ],
    choices: [],
    recipes: [
      {
        target: { variantId: 'frame', layerId: 'price-layer', property: 'text' },
        parts: [{ literal: 'Only ' }, { inputId: 'price' }, { literal: ' / mo' }],
      },
    ],
  };

  let liveBoxes: InputValue = boxes as unknown as InputValue;
  let resolvedCount = 0;
  const member: MultiEditDesignMember = {
    tool: { manifest: { id: 'design' } },
    data: { boxes, __designTool: draft },
    values: { boxes: liveBoxes },
    runtime: {
      getModel: () => [{ id: 'boxes', value: liveBoxes }] as ReturnType<NonNullable<MultiEditDesignMember['runtime']>['getModel']>,
      applyPatch: async (patch: Record<string, InputValue>) => {
        if (patch.boxes !== undefined) liveBoxes = patch.boxes;
      },
      resolveRefs: async () => {
        resolvedCount += 1;
      },
    },
    dirty: false,
  };

  assert.equal(designFieldForLayerId(member, 'title-layer'), 'headline');
  assert.equal(designFieldForLayerId(member, 'price-layer'), 'price');
  assert.equal(designFieldForLayerId(member, 'decor-layer'), null);

  const model = memberDesignFieldModel(member);
  assert.deepEqual(
    model.map((m) => [m.id, m.value]),
    [
      ['headline', 'US Launch'],
      ['price', '$49'],
    ],
  );

  const res = await applyMemberDesignFieldEdit(member, 'price', 'EUR 45');
  assert.deepEqual(res, { ok: true });
  assert.equal(member.dirty, true);
  assert.equal(resolvedCount, 1);
  const priceBox = (liveBoxes as Array<Record<string, unknown>>).find((b) => b.id === 'price-layer');
  assert.equal(priceBox?.text, 'Only EUR 45 / mo');
});

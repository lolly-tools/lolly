// SPDX-License-Identifier: MPL-2.0
/**
 * A saved Design session's named fields (plan 377): read from the layers, checked with
 * the SDK's rules and written with the SDK's own write, so a filled session holds the
 * layers a rules tool made from the same draft would hold.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { addArtboardChoice, createTextStory, designVariants, makeDesignInput, newDesignToolDraft } from '@lolly/engine';
import { evaluateDesignTool, type DesignToolDraftV1 } from '@lolly-tools/core/design-tool-v1';
import { checkDesignSessionFields, designSessionDraft, designSessionFields, fillDesignSession, sharedDesignFields } from './design-session-fields.ts';

/** A two-artboard notice for an invented organisation, Harbour Shire Water. */
function notice() {
  const boxes: Array<Record<string, unknown>> = [
    { id: 'square', kind: 'frame', name: 'Square', x: 0, y: 0, w: 1080, h: 1080, order: 0 },
    { id: 'strip', kind: 'frame', name: 'Strip', x: 1200, y: 0, w: 1500, h: 500, order: 1 },
    { id: 'headline', kind: 'text', name: 'Headline', text: 'Water main works', frame: 'square', x: 80, y: 80, w: 900, h: 200, fontSize: 72 },
    { id: 'photo', kind: 'image', name: 'Photo', image: { id: 'lolly/demo/lolly-spin' }, frame: 'square', x: 80, y: 400, w: 900, h: 500 },
    { id: 'badge', kind: 'box', name: 'Badge', bg: '#123456', frame: 'square', x: 0, y: 0, w: 100, h: 100 },
    { id: 'byline', kind: 'text', name: 'Byline', text: 'Mia Harbour', frame: 'square', x: 80, y: 960, w: 900, h: 60 },
    { id: 'strip-headline', kind: 'text', name: 'Headline', text: 'Water main works', frame: 'strip', x: 40, y: 40, w: 1400, h: 120 },
  ];
  const draft = newDesignToolDraft(designVariants(boxes, 1080, 1080, '#ffffff'), 'Harbour Shire Water notice');
  const headline = makeDesignInput(draft, 'headline', 'text')!;
  headline.input.id = 'headline'; headline.input.required = true; headline.input.maxLength = 40;
  headline.targets.push({ variantId: 'strip', layerId: 'strip-headline', property: 'text' });
  const photo = makeDesignInput(draft, 'photo', 'image')!; photo.input.id = 'photo';
  const badge = makeDesignInput(draft, 'badge', 'fill')!; badge.input.id = 'badge';
  draft.inputs.push(
    { input: { id: 'first', label: 'First name', type: 'text', default: 'Mia' }, targets: [] },
    { input: { id: 'last', label: 'Last name', type: 'text', default: 'Harbour' }, targets: [] },
  );
  draft.recipes.push({ target: { variantId: 'square', layerId: 'byline', property: 'text' }, parts: [{ inputId: 'first' }, { literal: ' ' }, { inputId: 'last' }] });
  addArtboardChoice(draft);
  return { boxes, __designTool: draft, background: '#ffffff' } as Record<string, unknown>;
}

test('a session with rules gives its fields in draft order, each with the value its layers show', () => {
  const values = notice();
  const fields = designSessionFields(values);
  // The artboard choice picks an artboard, which a session does not: it is no field.
  assert.deepEqual(fields.map(f => f.id), ['headline', 'photo', 'badge', 'first', 'last']);
  assert.equal(fields[0]!.value, 'Water main works');
  assert.deepEqual(fields[1]!.value, { id: 'lolly/demo/lolly-spin' });
  assert.equal(fields[2]!.value, '#123456');
  // A field that only feeds a recipe is read back from the joined text.
  assert.equal(fields[3]!.value, 'Mia');
  assert.equal(fields[4]!.value, 'Harbour');
  assert.equal(fields[0]!.input.maxLength, 40);
});

test('no rules, malformed rules or rules made from another tool give no fields', () => {
  assert.deepEqual(designSessionFields({ boxes: [] }), []);
  assert.deepEqual(designSessionFields({ __designTool: { schemaVersion: 2 } }), []);
  const values = notice();
  (values.__designTool as DesignToolDraftV1).sourceTool = { id: 'qr-code', version: '1.0.0', inputs: {} };
  assert.equal(designSessionDraft(values), undefined);
  assert.deepEqual(designSessionFields(values), []);
  assert.deepEqual(fillDesignSession(values, { headline: 'x' }), values);
});

test('filling writes every target, joins recipes again and leaves the session it read untouched', () => {
  const values = notice();
  const before = JSON.stringify(values);
  const filled = fillDesignSession(values, { headline: 'Road closed', badge: '#abcdef', last: 'Northwind', photo: { id: 'lolly/demo/other' }, unknown: 'x' });
  assert.equal(JSON.stringify(values), before);
  const box = (id: string) => (filled.boxes as Array<Record<string, unknown>>).find(b => b.id === id)!;
  assert.equal(box('headline').text, 'Road closed');
  assert.equal(box('strip-headline').text, 'Road closed');
  assert.equal(box('badge').bg, '#abcdef');
  assert.deepEqual(box('photo').image, { id: 'lolly/demo/other' });
  assert.equal(box('byline').text, 'Mia Northwind');
  // Geometry is the session's own; only bound properties change.
  assert.equal(box('strip-headline').x, 40);
  assert.equal(designSessionFields(filled).find(f => f.id === 'headline')!.value, 'Road closed');
  // Nothing given, nothing written.
  assert.equal(fillDesignSession(values, {}).boxes, values.boxes);
});

test('layers stored as JSON text stay JSON text', () => {
  const values = notice();
  values.boxes = JSON.stringify(values.boxes);
  const filled = fillDesignSession(values, { headline: 'Road closed' });
  assert.equal(typeof filled.boxes, 'string');
  assert.equal((JSON.parse(filled.boxes as string) as Array<Record<string, unknown>>).find(b => b.id === 'headline')!.text, 'Road closed');
});

test('a filled session holds the layers a rules tool evaluates for the same values', () => {
  const values = notice();
  const draft = values.__designTool as DesignToolDraftV1;
  const supplied = { headline: 'Road closed', badge: '#abcdef', first: 'Ana', last: 'Northwind' };
  const evaluated = evaluateDesignTool(draft, supplied).variant.boxes;
  const filled = fillDesignSession(values, supplied).boxes as Array<Record<string, unknown>>;
  for (const id of ['headline', 'badge', 'byline']) {
    const a = evaluated.find(b => b.id === id)!, b = filled.find(row => row.id === id)!;
    for (const key of ['text', 'bg', 'fill', 'plainText']) assert.deepEqual(b[key], a[key], `${id}.${key}`);
  }
});

test('the check refuses what the rules refuse, with the field label', () => {
  const values = notice();
  assert.deepEqual(checkDesignSessionFields(values, {}), []);
  const blank = checkDesignSessionFields(values, { headline: '' });
  assert.equal(blank.length, 1);
  assert.equal(blank[0]!.inputId, 'headline');
  assert.match(blank[0]!.message, /^Headline: add a value\.$/);
  assert.match(checkDesignSessionFields(values, { headline: 'x'.repeat(41) })[0]!.message, /up to 40 characters/);
  assert.match(checkDesignSessionFields(values, { badge: 'teal' })[0]!.message, /colour/);
  // Without `required`, a blank is allowed.
  assert.deepEqual(checkDesignSessionFields(values, { headline: '' }, false), []);
});

test('a text story field writes the story and reads it back', () => {
  const story = { ...createTextStory('story-1', 'Open day', i => `p${i}`), frameIds: ['headline'] };
  const values = notice();
  const boxes = values.boxes as Array<Record<string, unknown>>;
  boxes.find(b => b.id === 'headline')!.textStory = 'story-1';
  values.textDocument = JSON.stringify({ version: 1, stories: [story], styles: [], fonts: [] });
  assert.equal(designSessionFields(values)[0]!.value, 'Open day');
  const filled = fillDesignSession(values, { headline: 'Open night' });
  assert.equal(typeof filled.textDocument, 'string');
  assert.equal(JSON.parse(filled.textDocument as string).stories[0].source, 'Open night');
  assert.equal(designSessionFields(filled)[0]!.value, 'Open night');
});

test('the fields several sessions share: same id, same type, same limits, with each value', () => {
  const a = notice(), b = notice(), wide = notice(), plain = { boxes: [] };
  const box = (values: Record<string, unknown>, id: string) => (values.boxes as Array<Record<string, unknown>>).find(row => row.id === id)!;
  box(b, 'headline').text = 'Road closed';
  box(b, 'badge').bg = '#abcdef';
  // The same headline id with a longer limit is another field, so it is not shared with a and b.
  const draft = wide.__designTool as DesignToolDraftV1;
  draft.inputs.find(f => f.input.id === 'headline')!.input.maxLength = 80;
  draft.inputs = draft.inputs.filter(f => f.input.id === 'headline');
  draft.recipes = [];
  const shared = sharedDesignFields([a, plain, b, wide, null]);
  assert.deepEqual(shared.map(f => [f.id, f.sessions]), [
    ['headline', [0, 2]], ['photo', [0, 2]], ['badge', [0, 2]], ['first', [0, 2]], ['last', [0, 2]],
  ]);
  assert.deepEqual(shared[0]!.values, ['Water main works', undefined, 'Road closed', undefined, undefined]);
  assert.equal(shared[2]!.values[2], '#abcdef');
  assert.equal(shared[0]!.input.maxLength, 40);
  // One session alone shares nothing.
  assert.deepEqual(sharedDesignFields([a]), []);
  assert.deepEqual(sharedDesignFields([]), []);
});

test('a team document carries its authored fields and the current layer values', async () => {
  const { teamDocumentInputs } = await import('../views/tool-session-snapshot.ts');
  const { setDesignToolDraft } = await import('./design-tool-draft.ts');
  const values = notice();
  const runtime = { getModel: () => [{ id: 'boxes', value: values.boxes }] } as unknown as Parameters<typeof teamDocumentInputs>[0];
  assert.equal(teamDocumentInputs(runtime).__designTool, undefined);
  setDesignToolDraft(runtime, values.__designTool as DesignToolDraftV1);
  const inputs = teamDocumentInputs(runtime);
  assert.deepEqual(designSessionFields(inputs), designSessionFields(values));
});

test('a team open restores the saved field bindings before the next team save', async () => {
  const { rememberTeamSessionOrigin, consumeTeamSessionOrigin, teamDesignRules, releaseTeamSessionOrigin } = await import('../org/team-session-origin.ts');
  const { restoreDesignToolDraft } = await import('./design-tool-draft.ts');
  const { teamDocumentInputs } = await import('../views/tool-session-snapshot.ts');
  const source = notice();
  const ref = { sessionId: 'notice', toolId: 'design', rev: 7, hasDesignRules: true as const };
  rememberTeamSessionOrigin(ref, { designRules: source.__designTool });
  const origin = consumeTeamSessionOrigin('design');
  assert.ok(origin);
  try {
    assert.equal(JSON.stringify(origin).includes('headline'), false);
    const runtime = { getModel: () => [{ id: 'boxes', value: source.boxes }] } as unknown as Parameters<typeof teamDocumentInputs>[0];
    restoreDesignToolDraft(runtime, await teamDesignRules(origin));
    assert.deepEqual(designSessionFields(teamDocumentInputs(runtime)), designSessionFields(source));
  } finally {
    releaseTeamSessionOrigin();
  }
});

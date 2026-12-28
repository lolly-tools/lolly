// SPDX-License-Identifier: MPL-2.0
/**
 * Chat edits through the search palette and Ask Lolly, on a tool and a Design document.
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/lib/chat-edits/chat-edits.test.ts
 */
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { JSDOM } from 'jsdom';
import type { ToolViewCtx } from '../../views/tool/context.ts';
import type { DesignCanvasPorts } from '../../views/design-ports.ts';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://lolly.tools/#/tool/quote', pretendToBeVisual: true });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
(globalThis as { location?: Location }).location = dom.window.location as unknown as Location;

const { publishChatEdits, chatEditSource } = await import('./surface.ts');
const { toolChatEdits } = await import('../../views/tool/chat-edits.ts');
const { designChatEdits } = await import('../../views/tool/chat-edits-design.ts');
const { createHistory } = await import('../../views/tool-history.ts');
const { setToolInputPolicies, clearInputPolicies } = await import('../input-policy.ts');
const { initSpotlight, spotlightSeams, openSpotlight, closeSpotlight } = await import('../../components/spotlight.ts');
const { mountAskPanel, askPanelSeams } = await import('../../components/ask-panel.ts');
const { askSession, resetAskSession } = await import('../ask/session.ts');
const { SEARCH_DEBOUNCE_MS } = await import('../search/match.ts');

const wait = (ms: number): Promise<void> => new Promise(r => setTimeout(r, ms));
const settle = (): Promise<void> => wait(SEARCH_DEBOUNCE_MS + 60);
const colours = [{ name: 'Bunyapine', value: '#008657', path: 'color.brand.bunyapine', group: 'Brand', ref: '{color.brand.bunyapine}' }, { name: 'Honey', value: '#ffc145', path: 'color.brand.honey', group: 'Brand' }];

type Row = Record<string, unknown>;
/** A mounted tool as the adapters use it: a model, one undo stack and the same step for a command. */
function mounted(toolId: string, model: Row[]) {
  const inputHistory = createHistory();
  const find = (id: string): Row => model.find(i => i.id === id)!;
  const tview = {
    toolId, inputHistory, collabHandle: null as { role: string } | null,
    host: { tokens: { colors: async () => colours }, assets: { query: async () => [], get: async (id: string) => ({ id }) } },
    runtime: { getModel: () => model },
    session: { markUserDirty: () => {} },
    history: {
      commitInputs: async (values: Row, label: string) => {
        const fields = Object.keys(values);
        const before = Object.fromEntries(fields.map(id => [id, find(id).value]));
        for (const id of fields) find(id).value = values[id];
        inputHistory.record({ id: `@command:${label}`, label, before, after: values, fields, inputType: 'command' } as never, Date.now());
        inputHistory.endGesture();
      },
      undoHistory: () => {
        const step = inputHistory.undo();
        if (step?.fields) for (const id of step.fields) find(id).value = (step.before as Row)[id];
      },
    },
  };
  return { tview: tview as unknown as ToolViewCtx, value: (id: string) => find(id).value, set: (id: string, v: unknown) => { find(id).value = v; }, raw: tview };
}

const quote = () => mounted('quote', [
  { id: 'quote', label: 'Quote', type: 'longtext', control: 'textarea', value: 'Words' },
  { id: 'name', label: 'Name', type: 'text', control: 'text', value: 'Maya' },
  { id: 'role', label: 'Role', type: 'text', control: 'text', value: 'Editor' },
  { id: 'ink', label: 'Ink colour', type: 'color', control: 'color', value: '#111111' },
  { id: 'layout', label: 'Layout', type: 'select', control: 'select', value: 'a', options: [{ value: 'a', label: 'Beside a picture' }, { value: 'b', label: 'Words only' }] },
  { id: 'secret', label: 'Secret', type: 'text', control: 'text', value: '', showIf: { layout: 'b' } },
]);

let release: (() => void) | null = null;
function publish(tview: ToolViewCtx, design?: DesignCanvasPorts): void {
  release = publishChatEdits({ load: async () => (design ? designChatEdits(tview, design) : toolChatEdits(tview)) });
}

const navigations: string[] = [];
spotlightSeams.loadProviders = () => Promise.resolve();
spotlightSeams.toolGuides = async () => [];
spotlightSeams.navigate = href => navigations.push(href);
initSpotlight({});
const input = (): HTMLInputElement => document.querySelector<HTMLInputElement>('.spotlight-input')!;
const key = (k: string): void => { input().dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); };
const type = (v: string): void => { input().value = v; input().dispatchEvent(new dom.window.Event('input', { bubbles: true })); };
const rows = (): string[] => [...document.querySelectorAll('.spotlight-list [data-chat-edit]')].map(e => e.textContent!.trim());
const list = (): string => document.querySelector('.spotlight-list')!.textContent!.replace(/\s+/g, ' ').trim();
const isOpen = (): boolean => !document.querySelector<HTMLElement>('.spotlight-panel')!.hidden;
const toasts = (): string[] => [...document.querySelectorAll('.undo-toast-msg')].map(e => e.textContent!);

beforeEach(() => {
  release?.();
  release = null;
  closeSpotlight();
  resetAskSession();
  navigations.length = 0;
});

test('search bar: Enter applies the change on offer, and one Undo reverses all of it', async () => {
  const m = quote();
  publish(m.tview);
  openSpotlight('');
  type('set the name to Ada and the role to Engineer');
  await settle();
  assert.deepEqual(rows(), ['Name: “Ada” · Role: “Engineer”']);
  assert.match(document.querySelector('.spotlight-status')!.textContent!, /^Name: “Ada” · Role: “Engineer”\./);
  assert.equal(input().getAttribute('aria-activedescendant'), 'spotlight-opt-0');
  assert.equal(m.value('name'), 'Maya', 'nothing happens before Enter');
  key('Enter');
  await wait(30);
  assert.deepEqual([m.value('name'), m.value('role'), isOpen()], ['Ada', 'Engineer', false]);
  assert.deepEqual(toasts(), ['Name and Role changed']);
  assert.equal(document.querySelector('[data-a11y-live]')!.textContent, 'Name and Role changed');
  document.querySelector<HTMLButtonElement>('.undo-toast-btn')!.click();
  assert.deepEqual([m.value('name'), m.value('role')], ['Maya', 'Editor']);
});

test('search bar: Enter before the list has caught up still does what was typed', async () => {
  const m = quote();
  publish(m.tview);
  openSpotlight('');
  type('make the ink bunyapine');
  key('Enter');
  await wait(60);
  assert.deepEqual(m.value('ink'), { ref: '{color.brand.bunyapine}', value: '#008657' });
  assert.deepEqual(navigations, []);
});

test('search bar: an Enter counts only for the words it was pressed on', async () => {
  const m = quote();
  publish(m.tview);
  openSpotlight('');
  type('set the name to Ada');
  key('Enter');
  type('set the role to Engineer');
  await settle();
  assert.deepEqual([m.value('name'), m.value('role')], ['Maya', 'Editor']);
  assert.deepEqual(rows(), ['Role: “Engineer”']);
  key('Enter');
  await wait(30);
  assert.equal(m.value('role'), 'Engineer');
});

test('search bar: a question waits for a choice; the first Enter only highlights', async () => {
  const m = quote();
  publish(m.tview);
  openSpotlight('');
  type('change the layout');
  await settle();
  assert.match(list(), /^Layout: which one\? Beside a picture Words only/);
  key('Enter');
  await wait(20);
  assert.equal(m.value('layout'), 'a');
  key('ArrowDown');
  key('Enter');
  await wait(30);
  assert.equal(m.value('layout'), 'b');
});

test('search bar: a refusal and an unread instruction are one line, and an ordinary search is untouched', async () => {
  const m = quote();
  publish(m.tview);
  openSpotlight('');
  type('export this');
  await settle();
  assert.match(list(), /^Can’t do that here/);
  type('make the name louder');
  await settle();
  assert.match(list(), /^Not understood/);
  type('name');
  await settle();
  assert.match(list(), /^No matches for/);
  assert.equal(m.value('name'), 'Maya');
});

test('Undo on a notice does not undo a later edit made by hand', async () => {
  const m = quote();
  publish(m.tview);
  openSpotlight('');
  type('set the name to Ada');
  await settle();
  key('Enter');
  await wait(30);
  await m.raw.history.commitInputs({ role: 'Poet' }, 'Role');
  document.querySelector<HTMLButtonElement>('.undo-toast-btn')!.click();
  assert.deepEqual([m.value('name'), m.value('role')], ['Ada', 'Poet']);
  assert.deepEqual(toasts(), ['Changed since']);
});

test('Undo belongs to the command, not to an edit made while its hooks ran', async () => {
  const { readEdit, applyEdit } = await import('./run.ts');
  const m = quote();
  publish(m.tview);
  const plain = m.raw.history.commitInputs;
  let finish = (): void => {};
  m.raw.history.commitInputs = async (values, label) => { void plain(values, label); await new Promise<void>(r => { finish = r; }); };
  const edit = (await readEdit('set the name to Ada'))!;
  assert.ok(edit.plan.kind === 'actions');
  const running = applyEdit(edit, edit.plan.actions);
  await wait(5);
  await plain({ role: 'Poet' }, 'Role');
  finish();
  const { undo } = await running;
  assert.equal(undo!(), false);
  assert.deepEqual([m.value('name'), m.value('role')], ['Ada', 'Poet']);
});

test('a question or suggestion made for one piece never reaches another, nor a control locked since', async () => {
  const { readEdit, answerEdit, applyEdit } = await import('./run.ts');
  const first = quote(), other = quote();
  publish(first.tview);
  const question = (await readEdit('change the layout'))!;
  const change = (await readEdit('set the name to Ada'))!;
  assert.ok(question.plan.kind === 'question' && change.plan.kind === 'actions');
  setToolInputPolicies('quote', { name: { mode: 'locked', note: 'Managed by Acme' } } as never);
  assert.deepEqual(await applyEdit(change, change.plan.actions), { text: 'Name: Managed by Acme', undo: null });
  clearInputPolicies();
  release!();
  publish(other.tview);
  assert.equal(await answerEdit(question, question.plan.question.slot, 'b'), null);
  assert.equal((await applyEdit(change, change.plan.actions)).undo, null);
  assert.deepEqual([first.value('name'), other.value('name'), other.value('layout')], ['Maya', 'Maya', 'a']);
});

test('a managed input, a hidden one and a read-only document are refused', async () => {
  const m = quote();
  setToolInputPolicies('quote', { name: { mode: 'locked', note: 'Managed by Acme' } } as never);
  const { readEdit } = await import('./run.ts');
  publish(m.tview);
  assert.deepEqual((await readEdit('set the name to Ada'))!.plan, { kind: 'refusal', refusal: { code: 'locked', subject: 'Name', reason: 'Managed by Acme' } });
  clearInputPolicies();
  assert.notEqual((await readEdit('set the secret to Ada'))!.plan.kind, 'actions', 'the control is not on screen');
  m.raw.collabHandle = { role: 'observer' };
  assert.equal((await readEdit('set the name to Ada'))!.plan.kind, 'refusal');
});

const docs: string[] = [];
askPanelSeams.answer = async q => { docs.push(q); return { primary: null, related: [], toolHits: [] } as unknown as Awaited<ReturnType<typeof askPanelSeams.answer>>; };
const lastTurn = (): string => [...document.querySelectorAll('.ask-turn')].at(-1)!.textContent!.replace(/\s+/g, ' ').trim();
const press = async (label: string): Promise<void> => {
  [...document.querySelectorAll<HTMLButtonElement>('[data-edit-press]')].findLast(b => b.textContent === label)!.click();
  await wait(30);
};

test('Ask Lolly: an instruction changes the piece, a question goes to the docs as before', async () => {
  const m = quote();
  publish(m.tview);
  docs.length = 0;
  const root = document.createElement('div');
  document.body.append(root);
  const panel = await mountAskPanel(root, {});
  panel.ask('set the name to Ada');
  await wait(40);
  assert.equal(m.value('name'), 'Ada');
  assert.equal(lastTurn(), 'Name changedUndo');
  await press('Undo');
  assert.equal(m.value('name'), 'Maya');
  assert.equal(lastTurn(), 'Undone');
  assert.equal(document.activeElement, root.querySelector('[data-input]'), 'typing goes on');

  panel.ask('change the name');
  await wait(40);
  assert.equal(root.querySelector<HTMLTextAreaElement>('[data-input]')!.value, 'change the name to ');
  assert.deepEqual(docs, []);

  for (const q of ['how do I change the name?', 'pie chart', 'mach den Namen größer']) {
    panel.ask(q);
    await wait(40);
    assert.equal(docs.at(-1), q);
    assert.deepEqual(askSession().slice(-2).map(x => x.role), ['user', 'answer'], q);
  }
  panel.ask('make the name louder');
  await wait(40);
  assert.deepEqual(askSession().slice(-3).map(x => x.role), ['user', 'edit', 'answer'], 'it says nothing changed, then helps');

  release!();
  assert.equal(chatEditSource(), null);
  panel.ask('set the name to Eve');
  await wait(40);
  assert.equal(m.value('name'), 'Maya', 'with no piece open it is only a question');
  assert.equal(root.querySelectorAll('[data-edit-press]').length, 0, 'buttons for a closed piece are gone');
  panel.destroy();
  root.remove();
});

test('Ask Lolly: a model already on the device suggests, and only a checked suggestion can be applied', async () => {
  const m = quote();
  publish(m.tview);
  const g = globalThis as { __LOLLY_OS_AI__?: unknown };
  let reply: unknown = { actions: [{ type: 'set_input', input: 'quote', value: 'Short.' }] };
  g.__LOLLY_OS_AI__ = { routeIntent: async () => reply };
  const root = document.createElement('div');
  document.body.append(root);
  const panel = await mountAskPanel(root, {});
  panel.ask('make the quote snappier');
  await wait(40);
  assert.equal(lastTurn(), 'AI suggestion. Quote: “Short.”Apply');
  assert.equal(m.value('quote'), 'Words', 'a suggestion changes nothing');
  await press('Apply');
  assert.equal(m.value('quote'), 'Short.');
  reply = { actions: [{ type: 'set_input', input: '../../secret', value: 'x' }] };
  panel.ask('make the quote funnier');
  await wait(40);
  assert.deepEqual(askSession().at(-2)!.role, 'edit');
  assert.equal(m.value('quote'), 'Short.');
  delete g.__LOLLY_OS_AI__;
  panel.destroy();
  root.remove();
});

function document_(boxes: Row[], pages?: { get(): Row[]; active(): string }) {
  const m = mounted('design', [{ id: 'boxes', type: 'blocks', value: boxes }, { id: 'background', type: 'color', value: '#ffffff' }]);
  let selected: string[] = [];
  const design = {
    selection: { get: () => selected, set: (ids: string[]) => { selected = ids; } },
    artboard: { active: () => (pages ? '' : 'f1') },
    ...(pages ? { pages } : {}),
    model: {
      cfg: { idField: 'id', kindField: 'kind', textField: 'text', textColorField: 'fg', fillField: 'bg', wField: 'w', hField: 'h' },
      frame: { frameField: 'frame', frameKind: 'frame', labelField: 'name' },
      getBoxes: () => m.value('boxes'), getInput: (id: string) => (id === 'background' ? m.value(id) : undefined),
      commit: (next: Row[], patch: Row = {}, label = '') => { void m.raw.history.commitInputs({ boxes: next, ...patch }, label); },
    },
  } as unknown as DesignCanvasPorts;
  return { ...m, design, box: (id: string) => (m.value('boxes') as Row[]).find(b => b.id === id)!, order: () => (m.value('boxes') as Row[]).map(b => b.id), select: (ids: string[]) => { selected = ids; } };
}

test('Design: layers by name, role or size; a brand colour keeps its link; order and locks', async () => {
  const { readEdit, applyEdit } = await import('./run.ts');
  const d = document_([
    { id: 'f1', kind: 'frame', bg: '#ffffff' },
    { id: 'shape', kind: 'box', bg: 'var(--x, #ffffff)', grad: 'g', frame: 'f1', w: 10, h: 10 },
    { id: 'big', kind: 'text', text: 'Spring launch', fontSize: 90, fg: '#111111', align: 'left', frame: 'f1' },
    { id: 'small', kind: 'text', name: 'Caption', text: 'From Friday', fontSize: 20, fg: '#111111', align: 'left', frame: 'f1', locked: true },
    { id: 'other', kind: 'text', name: 'Caption', text: 'Another artboard', fontSize: 20, frame: 'f2' },
  ]);
  publish(d.tview, d.design);
  const say = async (command: string) => {
    const edit = (await readEdit(command))!;
    if (edit.plan.kind !== 'actions') return edit.plan;
    return applyEdit(edit, edit.plan.actions);
  };
  await say('make the heading Bunyapine and bigger');
  assert.match(String(d.box('big').fg), /^var\(--.+, #008657\)$/);
  assert.equal(d.box('big').fontSize, 113);
  await say('undo');
  assert.deepEqual([d.box('big').fg, d.box('big').fontSize], ['#111111', 90]);
  assert.deepEqual(await say('hide the caption'), { kind: 'refusal', refusal: { code: 'locked', subject: 'Caption' } });
  d.select(['shape']);
  await say('bring it to the front');
  assert.deepEqual(d.order(), ['f1', 'big', 'small', 'shape', 'other']);
  await say('make it honey');
  assert.deepEqual([d.box('shape').bg, d.box('shape').grad], ['#ffc145', '']);
  await say('make the background honey');
  assert.equal(d.box('f1').bg, '#ffc145');
});

test('Design: Undo and a picture change never touch what someone else did', async () => {
  const { readEdit, answerEdit, applyEdit } = await import('./run.ts');
  const d = document_([
    { id: 'f1', kind: 'frame', bg: '#ffffff' },
    { id: 'pic', kind: 'image', name: 'Logo', image: { id: 'acme/logo/one' }, frame: 'f1' },
    { id: 'big', kind: 'text', text: 'Spring', fontSize: 20, fg: '#111111', align: 'left', frame: 'f1' },
    { id: 'top', kind: 'box', name: 'Badge', bg: '#ffffff', frame: 'f1' },
  ]);
  publish(d.tview, d.design);
  const run = async (command: string) => { const e = (await readEdit(command))!; assert.ok(e.plan.kind === 'actions', command); return applyEdit(e, e.plan.actions); };

  await run('set the heading to Summer');
  assert.deepEqual(await run('bring the badge to the front'), { text: 'Nothing changed', undo: null }, 'already in front: no step, so no Undo');
  await run('set the heading size to 40px then make it bigger');
  assert.equal(d.box('big').fontSize, 50);

  // A collaborator's edit arrives while the picture loads.
  const assets = d.raw.host.assets as { query: unknown; get: unknown };
  assets.query = async () => [{ id: 'acme/logo/one' }, { id: 'acme/logo/white' }];
  assets.get = async (id: string) => { d.set('boxes', (d.value('boxes') as Row[]).map(b => (b.id === 'top' ? { ...b, bg: '#123456' } : b))); return { id }; };
  const fresh = designChatEdits(d.tview, d.design);
  await fresh.describe();
  await fresh.apply([{ type: 'set_asset', layer: 'pic', asset: 'acme/logo/white' }], 'Logo');
  assert.deepEqual([d.box('pic').image, d.box('top').bg], [{ id: 'acme/logo/white' }, '#123456']);

  // "it" stays the layer the question was about.
  d.select(['top']);
  const asked = (await readEdit('recolour it'))!;
  assert.ok(asked.plan.kind === 'question');
  d.select(['big']);
  const answered = (await answerEdit(asked, asked.plan.question.slot, 'Honey'))!;
  assert.ok(answered.plan.kind === 'actions');
  assert.deepEqual(answered.plan.actions, [{ type: 'set_colour', layer: 'top', colour: 'Honey' }]);
});

test('Design: only the open page changes, and a question about one page is not answered on the next', async () => {
  const { readEdit, answerEdit, applyEdit } = await import('./run.ts');
  let active = 'p1';
  const d = document_([
    { id: 'a', kind: 'text', text: 'One', fontSize: 20, pageId: 'p1' },
    { id: 'b', kind: 'text', text: 'Two', fontSize: 20, pageId: 'p2' },
  ], { get: () => [{ id: 'p1', name: 'Page 1' }, { id: 'p2', name: 'Page 2' }], active: () => active });
  publish(d.tview, d.design);
  const edit = (await readEdit('hide all text'))!;
  assert.ok(edit.plan.kind === 'actions');
  await applyEdit(edit, edit.plan.actions);
  assert.deepEqual([d.box('a').hidden, d.box('b').hidden], [true, undefined]);
  const asked = (await readEdit('recolour the text'))!;
  assert.ok(asked.plan.kind === 'question');
  active = 'p2';
  assert.equal(await answerEdit(asked, asked.plan.question.slot, 'Honey'), null);
});

test('Ask scopes refinements and relative undo to the last successful change on the same piece', async () => {
  const a = quote(), b = quote();
  publish(a.tview);
  const root = document.createElement('div');
  document.body.append(root);
  const panel = await mountAskPanel(root, {});
  const say = async (q: string) => { panel.ask(q); await wait(40); };
  await say('set ink colour to Honey');
  assert.equal(a.value('ink'), '#ffc145');
  release!();
  b.set('ink', '#ffffff');
  publish(b.tview);
  await b.raw.history.commitInputs({ name: 'New' }, 'Manual');
  const before = b.tview.inputHistory.peekUndo();
  await say('darker');
  assert.deepEqual([a.value('ink'), b.value('ink')], ['#ffc145', '#ffffff']);
  await say('undo that');
  assert.equal(b.tview.inputHistory.peekUndo(), before);
  await say('set the name to Ada');
  await say('try Honey');
  assert.equal(b.value('name'), 'Ada');
  await say('set ink colour to Honey');
  await say('darker');
  assert.deepEqual(b.value('ink'), { ref: '{color.brand.bunyapine}', value: '#008657' });
  await say('undo that');
  assert.equal(b.value('ink'), '#ffc145');
  await say('darker');
  assert.equal(b.value('ink'), '#ffc145');
  panel.destroy();
  root.remove();
});

test('Ask discards a stale or interrupted edit even with the same input ids', async () => {
  const { editTurn } = await import('./turn.ts');
  const m = quote();
  publish(m.tview);
  const first = await editTurn('set ink colour to Honey');
  assert.ok(first?.context);
  await m.raw.history.commitInputs({ ink: '#ffffff' }, 'Manual');
  const before = m.tview.inputHistory.peekUndo();
  await editTurn('darker', first.context);
  assert.equal(m.tview.inputHistory.peekUndo(), before);
  await editTurn('undo that', first.context);
  assert.equal(m.value('ink'), '#ffffff');
  assert.equal(m.tview.inputHistory.peekUndo(), before);
  assert.equal((await editTurn('set ink colour to #ffffff'))?.context, undefined);
  await editTurn('undo');
  assert.equal(m.value('ink'), '#ffc145');
});

test('Ask replays the translate-and-refine sequences against mounted controls', async () => {
  const { readFileSync } = await import('node:fs');
  const rows = readFileSync(new URL('../../../../../tests/fixtures/chat-edits/translate-and-refine.jsonl', import.meta.url), 'utf8').trim().split('\n');
  assert.ok(rows.length > 0);
  for (const row of rows) {
    const { id, turns } = JSON.parse(row) as { id: string; turns: [string, string, string?][] };
    assert.ok(turns.length >= 2, id);
    resetAskSession();
    const m = quote();
    publish(m.tview);
    const root = document.createElement('div');
    document.body.append(root);
    const panel = await mountAskPanel(root, {});
    let previous = ['#111111', 'Maya'];
    for (const [q, ink, name = 'Maya'] of turns) {
      const before = m.tview.inputHistory.peekUndo();
      panel.ask(q);
      await wait(40);
      const stored = m.value('ink');
      const actual = stored && typeof stored === 'object' && 'value' in stored ? stored.value : stored;
      assert.deepEqual([actual, m.value('name')], [ink, name], id + ' / ' + q);
      if (ink === previous[0] && name === previous[1]) assert.equal(m.tview.inputHistory.peekUndo(), before, id);
      previous = [ink, name];
    }
    panel.destroy();
    root.remove();
    release!();
  }
});

test('Design uses resolved pixel sizes for offers and invalidates refinements on selection changes', async () => {
  const { editTurn } = await import('./turn.ts');
  const d = document_([
    { id: 'f1', kind: 'frame', bg: '#ffffff' },
    { id: 'a', kind: 'text', name: 'Heading', text: 'Spring', fontSize: 20, fg: '#111111', frame: 'f1' },
    { id: 'b', kind: 'text', name: 'Subhead', text: 'Summer', fontSize: 10, fg: '#111111', frame: 'f1' },
  ]);
  Object.assign(d.raw.host.tokens, { get: async () => ({ query: () => [
    { type: 'typography', value: { fontSize: { value: 64, unit: 'px' } } },
    { type: 'dimension', value: '128px' }, { type: 'fontSize', value: '90rem' },
  ] }) });
  publish(d.tview, d.design);
  const offer = await editTurn('set heading size to 1000');
  assert.deepEqual(offer?.buttons.map(b => b.label), ['Use 800', 'Use 64']);
  assert.equal(d.box('a').fontSize, 20);
  await offer!.buttons[1]!.press();
  assert.equal(d.box('a').fontSize, 64);
  const turn = await editTurn('make the heading Honey');
  assert.ok(turn?.context);
  const before = d.tview.inputHistory.peekUndo();
  d.select(['b']);
  await editTurn('darker', turn.context);
  assert.equal(d.tview.inputHistory.peekUndo(), before);
});

test('Ask honours swatchesOnly from the input model without constraining ordinary palette fields', async () => {
  const { editTurn } = await import('./turn.ts');
  const m = quote();
  const ink = m.raw.runtime.getModel().find(i => i.id === 'ink')!;
  ink.swatchesOnly = true;
  publish(m.tview);
  const offer = await editTurn('set ink colour to #018855');
  assert.equal(m.value('ink'), '#111111');
  assert.deepEqual(offer?.buttons.map(b => b.label), ['Use Bunyapine']);
  await offer!.buttons[0]!.press();
  assert.deepEqual(m.value('ink'), { ref: '{color.brand.bunyapine}', value: '#008657' });
  const far = await editTurn('set ink colour to #ff00ff');
  assert.deepEqual(far?.buttons, []);
  ink.swatchesOnly = false;
  ink.palette = 'ordinary';
  await editTurn('set ink colour to #ff00ff');
  assert.equal(m.value('ink'), '#ff00ff');
});

const qr = () => {
  const m = mounted('qr-code', [
    { id: 'url', label: 'URL', type: 'url', editAliases: ['Destination', 'Link'], value: 'https://example.org/event' },
    { id: 'color', label: 'Module colour', type: 'color', editAliases: ['Ink'], value: '#000000' },
    { id: 'eyeColor', label: 'Eye colour', type: 'color', value: '#222222' },
    { id: 'background', label: 'Background', type: 'color', value: '#ffffff' },
    { id: 'person', label: 'Personal', type: 'text', value: 'Profile value', bindToProfile: 'firstname' },
  ]);
  m.raw.host.tokens.colors = async () => [...colours, { name: 'Ember', value: '#ff562a', ref: '{color.brand.ember}', group: 'Brand', path: 'color.brand.ember' }];
  publish(m.tview);
  return m;
};

test('QR ink offers both swatches and holds the entire change until the choice, with one Undo', async () => {
  const { editTurn } = await import('./turn.ts');
  const m = qr();
  const ask = await editTurn('set ink to red and the destination to https://example.org/tickets');
  assert.deepEqual(ask?.buttons.map(b => b.label), ['Ember', '#ff0000']);
  const choices = ask?.card?.blocks[0];
  assert.ok(choices?.type === 'choices');
  assert.deepEqual(choices.items.map(o => o.swatch), ['#ff562a', '#ff0000']);
  assert.equal(m.value('url'), 'https://example.org/event');
  const changed = await ask!.buttons[0]!.press();
  assert.deepEqual(m.value('color'), { ref: '{color.brand.ember}', value: '#ff562a' });
  assert.equal(m.value('url'), 'https://example.org/tickets');
  await changed.buttons[0]!.press();
  assert.equal(m.value('url'), 'https://example.org/event');
  assert.equal(m.value('color'), '#000000');
  await (await editTurn('set ink to red'))!.buttons[1]!.press();
  assert.equal(m.value('color'), '#ff0000');
  await editTurn('set ink to #123');
  assert.equal(m.value('color'), '#112233');
  const eye = await editTurn('make the eye colour closer to red');
  assert.deepEqual(eye?.buttons.map(b => b.label), ['Ember', '#ff0000']);
  await eye!.buttons[0]!.press();
  assert.deepEqual(m.value('eyeColor'), { ref: '{color.brand.ember}', value: '#ff562a' });
  assert.equal(m.value('color'), '#112233');
  const pending = await editTurn('make the ink more like red');
  m.set('color', '#765432');
  await pending!.buttons[0]!.press();
  assert.equal(m.value('color'), '#765432');
});

test('a peer edit during inference or before Apply survives without a history step', async t => {
  const { editTurn } = await import('./turn.ts');
  const m = qr();
  const g = globalThis as { __LOLLY_OS_AI__?: unknown };
  t.after(() => { delete g.__LOLLY_OS_AI__; });
  const command = 'make the ink feel warmer';
  let during = true;
  const requests: string[] = [];
  g.__LOLLY_OS_AI__ = { routeIntent: async (prompt: string, schema: string) => {
    requests.push(prompt + schema);
    if (during) m.set('color', '#333333');
    return { actions: [{ type: 'set_input', input: 'ink', value: 'red' }] };
  } };
  const stale = await editTurn(command);
  assert.equal(stale?.text, 'Changed since');
  assert.equal(stale?.buttons.length, 0);
  assert.doesNotMatch(requests[0]!, /Personal|Profile value|person/);
  during = false;
  const offer = await editTurn(command);
  assert.equal(offer?.card?.status, 'approximate');
  assert.equal(offer?.card?.blocks[0]?.type, 'preview');
  assert.equal(m.value('color'), '#333333');
  m.set('color', '#444444');
  assert.equal((await offer!.buttons[0]!.press()).text, 'Changed since');
  assert.equal(m.value('color'), '#444444');
  assert.equal(m.tview.inputHistory.canUndo(), false);
  const fresh = await editTurn(command);
  const press = fresh!.buttons[0]!.press;
  const [accepted, duplicate] = await Promise.all([press(), press()]);
  assert.equal(duplicate.text, 'Changed since');
  assert.deepEqual(m.value('color'), { ref: '{color.brand.ember}', value: '#ff562a' });
  await accepted.buttons[0]!.press();
  assert.equal(m.value('color'), '#444444');
  assert.equal(m.tview.inputHistory.canUndo(), false);
});

test('a QR suggestion covers only and all the requested fields and preserves a supplied URL byte for byte', async t => {
  const { suggestEdit } = await import('./model.ts');
  const m = qr();
  const piece = await toolChatEdits(m.tview).describe();
  const g = globalThis as { __LOLLY_OS_AI__?: unknown };
  t.after(() => { delete g.__LOLLY_OS_AI__; });
  const ink = { type: 'set_input', input: 'color', value: 'red' };
  const eye = { ...ink, input: 'eyeColor' };
  const link = { ...ink, input: 'url', value: 'https://example.org/Tickets?A=1' };
  let actions = [ink, eye];
  const prompts: string[] = [];
  g.__LOLLY_OS_AI__ = { routeIntent: async (prompt: string, schema: string) => {
    prompts.push(prompt + schema);
    return { actions };
  } };
  const single = 'make the ink more like red';
  const double = single + ' and point the destination at ' + link.value;
  assert.equal(await suggestEdit(single, piece), null);
  assert.doesNotMatch(prompts[0]!, /eyeColor|background|example.org|Profile value/);
  actions = [eye];
  assert.equal(await suggestEdit(single, piece), null);
  assert.deepEqual(await suggestEdit('make the eye colour more like red', piece), [{ ...eye, value: 'Ember' }]);
  actions = [ink];
  assert.equal(await suggestEdit(double, piece), null);
  assert.deepEqual(await suggestEdit(single + ' but leave the background alone', piece), [{ ...ink, value: 'Ember' }]);
  actions = [ink, { ...link, value: link.value.toLowerCase() }];
  assert.equal(await suggestEdit(double, piece), null);
  actions = [ink, link];
  assert.deepEqual(await suggestEdit(double, piece), [{ ...ink, value: 'Ember' }, link]);
  const count = prompts.length;
  for (const q of ['make the personal field brief', 'make it warm', 'make the ink less red',
    'make the ink more like red but keep the ink unchanged', 'change "ink" to a warmer shade']) {
    assert.equal(await suggestEdit(q, piece), null);
  }
  assert.equal(prompts.length, count, 'no model call on ambiguous, private or conflicting targets');
});

test('Ask reads an unfamiliar manifest and honours collisions outside the visible controls', async () => {
  const { readEdit } = await import('./run.ts');
  const { suggestEdit } = await import('./model.ts');
  const m = mounted('user-poster', [
    { id: 'action', type: 'text', label: 'Call to action', editAliases: ['Invitation', 'Caption'], value: 'Old' },
    { id: 'copies', type: 'number', label: 'Quantity', value: 1 },
    { id: 'secret', type: 'text', label: 'Caption', value: 'Private value', showIf: { copies: 100 } },
    { id: 'shape', type: 'select', label: 'Frame', value: 's', options: [
      { value: 's', label: 'Square' }, { value: 'r', label: 'Rounded', aliases: ['smooth'] },
    ] },
  ]);
  publish(m.tview);
  for (const [command, input, value] of [
    ['set CTA to "Join us"', 'action', 'Join us'], ['set the qty to 3', 'copies', 3],
    ['set the invitatoin to "Welcome"', 'action', 'Welcome'], ['set frame to smooth', 'shape', 'r'],
  ]) {
    const turn = await readEdit(String(command));
    assert.ok(turn?.plan.kind === 'actions', String(command));
    assert.deepEqual(turn.plan.actions, [{ type: 'set_input', input, value }]);
  }
  for (const command of ['set caption to "Wrong"', 'set the caption to "Wrong"', 'caption "Wrong"', 'set captoin to "Wrong"']) {
    assert.notEqual((await readEdit(command))?.plan.kind, 'actions', command);
  }
  const piece = await toolChatEdits(m.tview).describe();
  assert.equal(await suggestEdit('improve the caption', piece), null);
  assert.doesNotMatch(JSON.stringify(piece), /Private value/);
});

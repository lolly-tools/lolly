// SPDX-License-Identifier: MPL-2.0
/**
 * The holder for teardown steps that change the picture (lib/markup-leave.ts, plan 368).
 * A view's cleanup runs before its markup leaves the screen: the router lifts the old
 * markup into the cross-view fade, and a tool opened from another tool keeps the old
 * markup until its own layout is ready. A held step waits for the markup to go, runs once,
 * and never later than the next tool's layout.
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/lib/markup-leave.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { afterMarkupLeaves, heldTeardownCount, holdUntilGone, releaseLeavingMarkup } from './markup-leave.ts';

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
function leavingDoc(): { doc: Document; view: HTMLElement; markup: HTMLElement } {
  const doc = new JSDOM('<!doctype html><html><head></head><body><main id="view"><div id="tool-stage"><div id="tool-canvas"></div></div></main></body></html>').window.document;
  return { doc, view: doc.getElementById('view')!, markup: doc.getElementById('tool-stage')! };
}
/** What the cross-view fade does: move the live nodes into a layer on the body. */
function fadeLayer(doc: Document, view: HTMLElement): HTMLElement {
  const layer = doc.createElement('div');
  layer.className = 'view-fade';
  while (view.firstChild) layer.appendChild(view.firstChild);
  doc.body.appendChild(layer);
  return layer;
}

test('a held step waits while the markup fades and runs once when the fade layer goes', async () => {
  const { doc, view, markup } = leavingDoc();
  let runs = 0;
  afterMarkupLeaves(markup, () => { runs++; });
  assert.equal(runs, 0, 'the markup is still on screen');
  const layer = fadeLayer(doc, view);
  await tick();
  assert.equal(runs, 0, 'moved into the fade layer is not gone');
  layer.remove();
  await tick();
  assert.equal(runs, 1, 'the fade layer went, and the step ran');
  releaseLeavingMarkup();
  doc.body.appendChild(doc.createElement('p'));
  await tick();
  assert.equal(runs, 1, 'and it never runs twice');
  assert.equal(heldTeardownCount(), 0);
});

test('the next layout written into the view runs the step', async () => {
  const { view, markup } = leavingDoc();
  let runs = 0;
  afterMarkupLeaves(markup, () => { runs++; });
  view.innerHTML = '<p class="loading">Loading</p>';
  await tick();
  assert.equal(runs, 1);
});

test('releaseLeavingMarkup runs every held step at once, before the next tool starts', () => {
  const { markup } = leavingDoc();
  const order: string[] = [];
  afterMarkupLeaves(markup, () => order.push('canvas'));
  afterMarkupLeaves(markup, () => order.push('band'));
  assert.deepEqual(order, []);
  releaseLeavingMarkup();
  assert.deepEqual(order, ['canvas', 'band'], 'in the order they were held');
  assert.equal(markup.isConnected, true, 'the markup itself is not touched');
  assert.equal(heldTeardownCount(), 0);
});

test('a step runs at once when its markup is not on screen, or when there is none', () => {
  const { markup } = leavingDoc();
  markup.remove();
  let runs = 0;
  afterMarkupLeaves(markup, () => { runs++; });
  afterMarkupLeaves(null, () => { runs++; });
  afterMarkupLeaves(undefined, () => { runs++; });
  assert.equal(runs, 3);
  assert.equal(heldTeardownCount(), 0);
});

test('each step follows its own markup', async () => {
  const { doc, markup } = leavingDoc();
  const other = doc.createElement('div');
  doc.body.appendChild(other);
  const ran: string[] = [];
  afterMarkupLeaves(markup, () => ran.push('tool'));
  afterMarkupLeaves(other, () => ran.push('other'));
  other.remove();
  await tick();
  assert.deepEqual(ran, ['other']);
  releaseLeavingMarkup();
  assert.deepEqual(ran, ['other', 'tool']);
});

test('a step that fails does not stop the others and is not run again', () => {
  const { markup } = leavingDoc();
  const ran: string[] = [];
  const error = console.error;
  console.error = () => {};
  try {
    afterMarkupLeaves(markup, () => { ran.push('first'); throw new Error('boom'); });
    afterMarkupLeaves(markup, () => ran.push('second'));
    releaseLeavingMarkup();
    releaseLeavingMarkup();
  } finally {
    console.error = error;
  }
  assert.deepEqual(ran, ['first', 'second']);
});

test('holdUntilGone hands each paint step to the holder for that markup', async () => {
  const { doc, view, markup } = leavingDoc();
  const hold = holdUntilGone(markup);
  let runs = 0;
  hold(() => { runs++; });
  hold(() => { runs++; });
  assert.equal(runs, 0);
  fadeLayer(doc, view).remove();
  await tick();
  assert.equal(runs, 2);
});

/** The whole tool view feature: the orchestrator and its modules (CLAUDE.md). */
function toolViewSource(): string {
  const dir = new URL('../views/tool/', import.meta.url);
  const modules = readdirSync(dir).filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts'));
  return [readFileSync(new URL('../views/tool.ts', import.meta.url), 'utf8'), ...modules.map((name) => readFileSync(new URL(name, dir), 'utf8'))].join('\n');
}

test('the tool view holds the steps that change its picture and releases them as the next tool lays out', () => {
  const source = toolViewSource();
  assert.match(source, /destroyToolStudio\(tview\.contentEl, holdUntilGone\(/, '3D Studio keeps its canvas and renderer while it fades');
  assert.match(source, /filmstrip\?\.destroy\(holdUntilGone\(/, 'the page strip keeps its rail and the page its place');
  assert.match(source, /kit\.dispose\(holdUntilGone\(/, 'the stage kit keeps its bar and band');
  assert.match(source, /dc\.destroy\(holdUntilGone\(stageEl\)\)/, 'Doc Studio keeps its page');
  assert.match(source, /'retired tool notice', \(\) => afterMarkupLeaves\(stage, removeNotice\)/, 'a retired tool keeps its notice, so the page does not move up');
  assert.match(source, /releaseLeavingMarkup\(\);\s*viewEl\.innerHTML = `/, 'every held step runs before the next layout');
  const text = readFileSync(new URL('../views/tool-text-workspace.ts', import.meta.url), 'utf8');
  assert.match(text, /cleanup\(hold\)/, 'Text Helper and Write keep their workspace');
});

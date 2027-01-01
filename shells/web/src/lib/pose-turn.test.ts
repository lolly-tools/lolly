// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import type { PoseScreen } from './pose-screen.ts';
import { mountPoseTurn, type PoseTurnHost } from './pose-turn.ts';

const RANGE: Record<string, { min: number; max: number; step: number }> = {
  orbit: { min: -180, max: 180, step: 1 }, elevation: { min: -35, max: 55, step: 1 },
  scale: { min: 0.25, max: 3, step: 0.01 }, x: { min: -100, max: 100, step: 0.5 }, y: { min: -100, max: 100, step: 0.5 },
};

/** A stage with a figure on it, a screen that draws or does not, and the tool's side of the conversation. */
function setUp(draws = true) {
  const dom = new JSDOM('<div id="stage"><main></main><button>Other</button></div>', { pretendToBeVisual: true });
  const w = dom.window;
  const stage = w.document.querySelector<HTMLElement>('#stage')!, canvas = w.document.querySelector<HTMLElement>('main')!;
  Object.assign(canvas, { setPointerCapture() {}, releasePointerCapture() {}, hasPointerCapture: () => false });
  const now = { orbit: 11, elevation: 8, scale: 1, x: 0, y: 0 };
  const paint = (): void => {
    canvas.innerHTML = `<svg viewBox="0 0 400 400" data-pose-rig data-pose-orbit="orbit elevation -1 1" data-pose-move="figure" data-pose-rest="11 8 1 0 0" data-pose-views="front 0 8 side 90 8"
      data-pose-view="${now.orbit} ${now.elevation} ${40 * now.scale} ${200 + 4 * now.x} ${200 + 4 * now.y} 200 200 ${now.scale} ${now.x} ${now.y}"><g data-pose-figure><g data-pose-joint="arm 200 200"><rect/></g></g></svg>`;
    canvas.querySelector('svg')!.getBoundingClientRect = () => ({ left: 0, top: 0, right: 400, bottom: 400, width: 400, height: 400, x: 0, y: 0, toJSON() {} });
  };
  paint();
  const commits: Record<string, unknown>[] = [], said: Record<string, boolean>[] = [];
  let on = false;
  const element = w.document.createElement('div');
  element.tabIndex = 0;
  stage.append(element);
  const screen: PoseScreen = {
    element, follow() {}, able: async () => draws, take: () => draws, ready: () => draws,
    show: () => { on = true; }, hide: () => { on = false; }, showing: () => on, dispose() {},
  };
  const host: PoseTurnHost = {
    stage, screen, posing: () => false, stageZoomed: () => false, calm: () => true, changed() {}, model: () => '',
    say: (s) => said.push(s),
    control: (id) => (id === 'orbit' || id === 'elevation' ? { ...RANGE[id]!, value: now[id] } : null),
    vectorControl: () => ({ value: { scale: now.scale, x: now.x, y: now.y }, fields: { scale: RANGE.scale!, x: RANGE.x!, y: RANGE.y! } }),
    commit: (patch) => {
      commits.push(patch);
      for (const id of ['orbit', 'elevation'] as const) if (id in patch) now[id] = patch[id] as number;
      Object.assign(now, patch.figure);
      paint();
    },
  };
  const turn = mountPoseTurn(canvas, host);
  const send = (type: string, id: number, x: number, y: number, over: Record<string, unknown> = {}): MouseEvent => {
    const e = new w.MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, ...over });
    Object.assign(e, { pointerId: id, isPrimary: id === 1, pointerType: 'touch', ...over });
    ((over.on as Element | undefined) ?? canvas.querySelector('rect')!).dispatchEvent(e);
    return e;
  };
  const wait = (ms = 30): Promise<void> => new Promise((r) => { setTimeout(r, ms); });
  return { w, stage, canvas, element, turn, commits, said, send, wait, now, shows: () => on, end: () => { turn.dispose(); w.close(); } };
}

test('one finger turns the figure and lifts once into one saved step', async () => {
  const s = setUp();
  try {
    await s.wait();
    s.send('pointerdown', 1, 200, 200);
    for (let i = 1; i <= 5; i++) s.send('pointermove', 1, 200 + i * 20, 200);
    await s.wait();
    assert.equal(s.commits.length, 0, 'nothing is saved while the finger is down');
    assert.ok(s.shows(), 'the live figure is on the screen');
    assert.deepEqual(s.said.at(-1), { turning: true });
    await s.wait(120);
    s.send('pointerup', 1, 300, 200);
    await s.wait();
    assert.equal(s.commits.length, 1);
    assert.deepEqual(Object.keys(s.commits[0]!), ['orbit'], 'a level swipe leaves the height and the size alone');
    assert.notEqual(s.commits[0]!.orbit, 11);
    assert.deepEqual(s.said.at(-1), { turning: false });
  } finally { s.end(); }
});

test('a quick swipe turns just as far when the browser delivers only one move', () => {
  function swipe(samples: number[]): Record<string, unknown>[] {
    const s = setUp();
    try {
      s.send('pointerdown', 1, 200, 200);
      for (const x of samples) s.send('pointermove', 1, x, 200);
      s.send('pointerup', 1, 264, 200);
      return s.commits;
    } finally { s.end(); }
  }
  const coalesced = swipe([264]);
  assert.equal(coalesced.length, 1);
  assert.deepEqual(Object.keys(coalesced[0]!), ['orbit']);
  assert.notEqual(coalesced[0]!.orbit, 11);
  assert.deepEqual(coalesced, swipe([202, 208, 216, 224, 240, 264]));
});

test('two fingers size the figure and do not turn it', async () => {
  const s = setUp();
  try {
    await s.wait();
    s.send('pointerdown', 1, 180, 200);
    s.send('pointerdown', 2, 220, 200);
    for (let i = 1; i <= 5; i++) { s.send('pointermove', 1, 180 - i * 4, 200); s.send('pointermove', 2, 220 + i * 4, 200); }
    s.send('pointerup', 1, 160, 200);
    s.send('pointerup', 2, 240, 200);
    await s.wait();
    assert.equal(s.commits.length, 1);
    assert.deepEqual(s.commits[0], { figure: { scale: 2, x: 0, y: 0 } });
  } finally { s.end(); }
});

test('Escape gives a drag up and saves nothing', async () => {
  const s = setUp();
  try {
    await s.wait();
    s.send('pointerdown', 1, 200, 200);
    s.send('pointermove', 1, 220, 200);
    s.send('pointermove', 1, 280, 200);
    s.element.dispatchEvent(new s.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    s.send('pointerup', 1, 280, 200);
    await s.wait();
    assert.equal(s.commits.length, 0);
    assert.equal(s.shows(), false);
  } finally { s.end(); }
});

test('a button on the stage keeps its own press, and a tap on the figure changes nothing', async () => {
  const s = setUp();
  try {
    await s.wait();
    const press = s.send('pointerdown', 1, 10, 10, { on: s.stage.querySelector('button') });
    assert.equal(press.defaultPrevented, false);
    s.send('pointerdown', 1, 200, 200);
    s.send('pointermove', 1, 203, 201);
    s.send('pointerup', 1, 203, 201);
    await s.wait();
    assert.equal(s.commits.length, 0);
  } finally { s.end(); }
});

test('the buttons turn to a view, size and go back to rest', async () => {
  const s = setUp();
  try {
    await s.wait();
    assert.deepEqual(s.turn.state()!.views.map((v) => v.id), ['front', 'side']);
    assert.equal(s.turn.state()!.rest, true);
    s.turn.view('side');
    await s.wait(480);
    assert.deepEqual(s.commits, [{ orbit: 90 }]);
    assert.equal(s.turn.state()!.view, 'side');
    s.turn.zoom(1.25);
    await s.wait(480);
    assert.equal(((s.commits[1] as Record<string, unknown>).figure as { scale: number }).scale, 1.25);
    s.turn.reset();
    await s.wait(480);
    assert.deepEqual([s.now.orbit, s.now.elevation, s.now.scale], [11, 8, 1]);
    assert.equal(s.turn.state()!.rest, true);
  } finally { s.end(); }
});

test('an export takes the canvas back at once, with what was waiting saved', async () => {
  const s = setUp();
  try {
    await s.wait();
    s.turn.zoom(1.5);
    assert.equal(s.commits.length, 0);
    const back = s.turn.suspend();
    assert.equal(s.commits.length, 1, 'the zoom is in the file');
    assert.equal(s.shows(), false);
    back();
  } finally { s.end(); }
});

test('a machine that cannot draw the figure says so and still turns', async () => {
  const s = setUp(false);
  try {
    await s.wait();
    assert.deepEqual(s.said[0], { poseView: false });
    s.send('pointerdown', 1, 200, 200);
    s.send('pointermove', 1, 220, 200);
    s.send('pointermove', 1, 280, 200);
    await s.wait(120);
    s.send('pointerup', 1, 280, 200);
    await s.wait();
    assert.equal(s.commits.length, 1);
    assert.ok('orbit' in s.commits[0]!);
  } finally { s.end(); }
});

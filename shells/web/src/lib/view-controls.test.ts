// SPDX-License-Identifier: MPL-2.0
/**
 * The buttons for a view a tool moves itself (lib/view-controls.ts): which are drawn, what
 * they ask the tool to do, and what happens to a location.
 *
 * Run directly:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/lib/view-controls.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import type { StageKitAction, StageKitGroup } from './stage-kit.ts';
import { placeService, showViewControls, type ViewControlsOptions, type ViewVerbs } from './view-controls.ts';

const dom = new JSDOM('<!DOCTYPE html><body></body>');

function mount(opts: ViewControlsOptions = {}, verbs: Partial<ViewVerbs> = {}) {
  const calls: unknown[][] = [];
  const said: string[] = [];
  let groups: readonly StageKitGroup[] = [];
  const kit = { setBar: (g: readonly StageKitGroup[]) => { groups = g; }, setStatus: (s: string) => { said.push(s); } };
  showViewControls(kit, {
    zoom: (f) => calls.push(['zoom', f]),
    pan: (x, y) => calls.push(['pan', x, y]),
    reset: () => calls.push(['reset']),
    goTo: (lat, lon) => calls.push(['goTo', lat, lon]),
    ...verbs,
  }, { geolocation: null, ...opts });
  const action = (id: string): StageKitAction => {
    const found = groups.flatMap((g) => (g.hidden ? [] : g.items)).find((i) => i.id === id && !i.hidden);
    assert.ok(found, `${id} is drawn`);
    return found as StageKitAction;
  };
  const button = dom.window.document.createElement('button');
  return {
    calls, said, action,
    drawn: () => groups.flatMap((g) => (g.hidden ? [] : g.items.filter((i) => !i.hidden).map((i) => i.id))),
    press: (id: string) => action(id).onPress?.(button),
  };
}
const at = (latitude: number, longitude: number) => ({
  getCurrentPosition: (ok: PositionCallback) => ok({ coords: { latitude, longitude } } as GeolocationPosition),
});
const failing = (code: number) => ({
  getCurrentPosition: (_: PositionCallback, no?: PositionErrorCallback | null) =>
    no?.({ code, PERMISSION_DENIED: 1 } as GeolocationPositionError),
});

test('zoom, pan and reset ask the tool, so a map can be moved without a drag or a pinch', () => {
  const h = mount();
  for (const id of ['view-zoom-in', 'view-left', 'view-right', 'view-up', 'view-down', 'view-reset']) h.press(id);
  assert.deepEqual(h.calls, [['zoom', 1.6], ['pan', -0.25, 0], ['pan', 0.25, 0], ['pan', 0, -0.25], ['pan', 0, 0.25], ['reset']]);
  h.press('view-zoom-out');
  assert.ok(Math.abs((h.calls.at(-1)![1] as number) * 1.6 - 1) < 1e-9, 'out undoes in');
});

test('only moving views offer a replay button', () => {
  let plays = 0;
  assert.ok(!mount().drawn().includes('view-play'));
  const player = mount({}, { playMotion: () => { plays++; } });
  player.press('view-play');
  assert.equal(plays, 1);
});

test('a location is read only on a press, and rounded before the tool sees it', () => {
  let asked = 0;
  const service = at(-27.469771, 153.025124);
  const h = mount({ geolocation: { getCurrentPosition: (ok) => { asked++; service.getCurrentPosition(ok); } } });
  assert.equal(asked, 0);
  h.press('view-locate');
  assert.equal(asked, 1);
  assert.deepEqual(h.calls, [['goTo', -27.47, 153.025]]);
  assert.match(h.said.at(-1)!, /links and saved copies include this place/);
  h.press('view-zoom-in');
  assert.equal(h.said.at(-1), '', 'the next press clears the message');
});

test('a refused or failed location says what to do, and moves nothing', () => {
  const refused = mount({ geolocation: failing(1) });
  refused.press('view-locate');
  assert.match(refused.said.at(-1)!, /turned off for this site/);
  const lost = mount({ geolocation: failing(3) });
  lost.press('view-locate');
  assert.match(lost.said.at(-1)!, /could not be found/);
  assert.deepEqual([...refused.calls, ...lost.calls], []);
});

test('no location button where asking cannot work, or where the tool has nowhere to put a place', () => {
  assert.ok(!mount().drawn().includes('view-locate'));
  assert.ok(!mount({ geolocation: at(0, 0) }, { goTo: undefined }).drawn().includes('view-locate'));
  const geolocation = {} as Geolocation;
  const win = (over: object, allows?: boolean) => ({
    isSecureContext: true, navigator: { geolocation },
    document: allows === undefined ? {} : { featurePolicy: { allowsFeature: () => allows } }, ...over,
  }) as unknown as Window & typeof globalThis;
  assert.equal(placeService(win({})), geolocation, 'a browser that cannot say is asked');
  assert.equal(placeService(win({}, true)), geolocation);
  assert.equal(placeService(win({}, false)), null, 'the server turned it off');
  assert.equal(placeService(win({ isSecureContext: false })), null);
  assert.equal(placeService(win({ __TAURI_INTERNALS__: {} })), null, 'the native apps do not declare it');
});

test('on a phone one button folds the settings away and brings them back', () => {
  let folded = false;
  const h = mount({ sheet: { folded: () => folded, fold: (f) => { folded = f; } } });
  assert.equal(h.action('view-panel').label, 'Larger view');
  h.press('view-panel');
  assert.equal(folded, true);
  assert.equal(h.action('view-panel').label, 'Show settings');
  h.press('view-panel');
  assert.equal(folded, false);
  assert.ok(!mount().drawn().includes('view-panel'), 'a sidebar has no such button');
});

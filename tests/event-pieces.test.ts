// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { eventPieces } from '../shells/web/src/pro/event-pieces.ts';

const file = (id: string, path: string) => readFileSync(new URL(`../community/${id}/${path}`, import.meta.url), 'utf8');
const run = (id: string) => {
  const compute = new Function('host', file(id, 'hooks.js') + ';return onInput;')({});
  return (values: Record<string, unknown>) => compute({ model: Object.entries(values).map(([id, value]) => ({ id, value })) });
};

test('one look opens matching pieces from the mounted catalog and preserves punctuation in titles', () => {
  const available = new Map(['agenda', 'wayfinding-signage', 'diagram-builder', 'chart', 'gradient', 'booth-studio', 'countdown-timer'].map(id => [id, true]));
  const title = 'Sam & Alex / 100% #1?x=1';
  for (const look of ['signal', 'orbit'] as const) {
    const pieces = eventPieces(available, look, title);
    assert.equal(pieces.length, 7);
    for (const { id, url } of pieces) {
      const params = new URLSearchParams(url.split('?')[1]);
      const fields = JSON.parse(file(id, 'tool.json')).inputs;
      for (const [key, value] of params) {
        const input = fields.find((i: { id: string }) => i.id === key);
        assert.ok(input, id + '.' + key);
        if (input.options) assert.ok(input.options.some((o: { value: string }) => o.value === value), id + '.' + value);
      }
      assert.ok([...params.values()].includes(look));
      if (id !== 'gradient') assert.ok([...params.values()].includes(title));
    }
  }
  assert.equal(eventPieces(new Map([['event-name-badge', true]]), 'orbit', title)[0]?.id, 'event-name-badge');
});

test('stage framing follows speaker placement, only in Field, and never copies arbitrary CSS', () => {
  for (const tool of ['backdrop', 'gradient']) {
    const render = run(tool);
    const common = { mode: 'field', eventLook: 'orbit', background: '#203040', color1: '#abc' };
    const left = render({ ...common, speakerSide: 'left' }).svgContent;
    assert.match(left, /at 28% 54%,#203040/);
    assert.match(left, /#aabbcc/);
    assert.match(render({ ...common, speakerSide: 'right' }).svgContent, /at 72% 54%/);
    assert.match(render({ ...common, eventLook: 'signal' }).svgContent, /104deg/);
    assert.doesNotMatch(render({ ...common, eventLook: 'classic' }).svgContent, /stage-frame/);
    assert.doesNotMatch(render({ ...common, background: 'url(attack)', speakerSide: 'attack' }).svgContent, /attack/);
    if (tool === 'gradient') assert.doesNotMatch(render({ ...common, mode: 'blend' }).svgContent, /stage-frame/);
  }
});

test('Booth keeps artwork, preserves the empty panel roles and escapes the event text', () => {
  const render = run('booth-studio');
  const state = render({ eventName: '</script>Open', eventLook: 'orbit', counter: { url: 'art.png' }, counterFit: 'contain' })._state;
  assert.doesNotMatch(state, /<\/script>/);
  const config = JSON.parse(state);
  assert.equal(config.eventName, '</script>Open');
  assert.equal(config.panels.counter.url, 'art.png');
  assert.equal(config.panels.counter.fit, 'contain');
  assert.equal(config.panels.header, null);
  assert.equal(JSON.parse(render({})._state).eventLook, 'classic');
});

test('Countdown opening video follows the clip clock with no operator controls', () => {
  const html = file('countdown-timer', 'template.html');
  const dom = new JSDOM(html, { runScripts: 'outside-only' });
  try {
    const { window } = dom;
    window.matchMedia = () => ({ matches: true }) as MediaQueryList;
    window.requestAnimationFrame = () => 1;
    window.eval(window.document.querySelector('script')!.textContent!);
    const clock = window.document.querySelector('.ct-clock') as unknown as { __lollyFrameRender(t: number, seconds: number): void };
    for (const [t, result] of [[0, '1:30'], [.5, '0:45'], [1, '0:00'], [.5, '0:45']] as const) {
      clock.__lollyFrameRender(t, 90);
      assert.equal(window.document.querySelector('.ct-time')?.textContent, result);
    }
    assert.equal(window.document.querySelector('button,input'), null);
  } finally { dom.window.close(); }
});

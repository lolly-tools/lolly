// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { createRuntime, loadTool } from '../engine/src/index.ts';
import { svgLoopMs } from '../shells/web/src/lib/anim-detect.ts';
import { baseHost } from './helpers/host.ts';

const dir = new URL('../brands/lolly-demo/tools/', import.meta.url);
const tool = await loadTool('fauna-mascots', async (path) => readFileSync(new URL(path, dir), 'utf8'));
const wave = { pose: 'waving', expression: 'happy', say: 'Welcome aboard!' };
const parse = (html: string) => new JSDOM(html, { contentType: 'image/svg+xml' }).window.document;

test('a handoff changes only the requested field and reopens with identical artwork', async () => {
  for (const animal of ['koala', 'quoll']) {
    const rt = await createRuntime(tool, baseHost(), { animal, ...wave });
    const first = rt.getHydrated();
    assert.equal(parse(first).querySelectorAll('[data-pose-pupil]').length, 2);
    assert.equal(svgLoopMs(first), 0);
    await rt.applyPatch({ pose: 'thumbs-up' });
    const second = rt.getHydrated();
    assert.ok(first !== second);
    const saved = Object.fromEntries(rt.getModel().map((field) => [field.id, field.value]));
    const next = await createRuntime(tool, baseHost(), saved);
    assert.ok(next.getHydrated() === second);
    await next.applyPatch({ say: 'Thank you!' });
    const done = parse(next.getHydrated());
    assert.equal(done.querySelector('text')?.textContent, 'Thank you!');
    assert.equal(
      done.querySelector('[data-pose-joint]')?.outerHTML,
      parse(second).querySelector('[data-pose-joint]')?.outerHTML,
    );
    const direct = await createRuntime(tool, baseHost(), {
      animal,
      pose: 'thumbs-up',
      expression: 'happy',
      say: 'Thank you!',
    });
    assert.ok(direct.getHydrated() === next.getHydrated());
  }
});

test('tokens tint props, markings stay fixed and captions stay outside the mirror', async () => {
  const render = async (colour: string) => {
    const tokens = { resolve: async (path: string) => (path === '{color.semantic.primary}' ? colour : undefined) };
    const rt = await createRuntime(tool, baseHost({ tokens }), {
      animal: 'quoll',
      prop: 'lollipop',
      wear: 'sunglasses',
      flip: true,
      say: '<script/> & friends',
    });
    return parse(rt.getHydrated());
  };
  const a = await render('#134576');
  const b = await render('#ef0672');
  assert.equal(a.querySelector('script'), null);
  assert.equal(a.querySelector('text')?.textContent, '<script/> & friends');
  assert.equal(a.querySelector('text')?.closest('[transform]'), null);
  assert.ok(a.querySelectorAll('[fill="#134576"]').length >= 2);
  assert.ok(b.querySelectorAll('[fill="#ef0672"]').length >= 2);
  assert.equal(a.documentElement.outerHTML.replaceAll('#134576', '#ef0672'), b.documentElement.outerHTML);
});

test('motion tracks loop from the still pose, including mirrored gaze', async () => {
  const rt = await createRuntime(tool, baseHost(), { ...wave, motion: 'act', loop: 6, flip: true, eyeX: 40 });
  const svg = rt.getHydrated();
  const doc = parse(svg);
  assert.equal(svgLoopMs(svg), 6000);
  assert.equal(doc.querySelector('[data-pose-gaze]')?.getAttribute('data-pose-gaze'), 'eyeX eyeY -19 21');
  for (const track of doc.querySelectorAll('animateTransform')) {
    const values = track.getAttribute('values')!.split(';');
    assert.equal(values[0], values.at(-1));
  }
});

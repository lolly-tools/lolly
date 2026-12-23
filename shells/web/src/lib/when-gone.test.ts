// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { releaseGone, whenGone } from './when-gone.ts';

const page = () => new JSDOM('<main id="view"></main>').window.document;

test('an element that left the page is released once', () => {
  const doc = page(), el = doc.createElement('div');
  let released = 0;
  doc.body.append(el);
  whenGone(el, () => { released++; });
  releaseGone();
  assert.equal(released, 0, 'still on the page');
  el.remove();
  releaseGone(); releaseGone();
  assert.equal(released, 1);
});

test('an element wired before its view is in place gets one more round', () => {
  const doc = page(), late = doc.createElement('div'), never = doc.createElement('div');
  let lateReleased = 0, neverReleased = 0;
  whenGone(late, () => { lateReleased++; });
  whenGone(never, () => { neverReleased++; });
  releaseGone();
  assert.deepEqual([lateReleased, neverReleased], [0, 0]);
  doc.body.append(late);
  releaseGone();
  assert.deepEqual([lateReleased, neverReleased], [0, 1]);
  late.remove();
  releaseGone();
  assert.equal(lateReleased, 1);
});

test('the returned call releases now, and only once', () => {
  const doc = page(), el = doc.createElement('div');
  let released = 0;
  doc.body.append(el);
  const stop = whenGone(el, () => { released++; });
  stop(); stop();
  el.remove();
  releaseGone();
  assert.equal(released, 1);
});

test('one release that throws does not keep the others', t => {
  t.mock.method(console, 'error', () => {});
  const doc = page(), a = doc.createElement('i'), b = doc.createElement('i');
  let released = 0;
  doc.body.append(a, b);
  whenGone(a, () => { throw new Error('no'); });
  whenGone(b, () => { released++; });
  a.remove(); b.remove();
  releaseGone();
  assert.equal(released, 1);
});

const src = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the router listens before the first view mounts', () => {
  // Back or Cancel during the first mount went unheard and left an empty page.
  const main = src('main.ts');
  const first = main.slice(main.indexOf('firstNavigate ='));
  assert.match(main, /listenForRoutes = |function listenForRoutes\(/);
  assert.ok(first.indexOf('listenForRoutes()') > -1 && first.indexOf('listenForRoutes()') < first.indexOf('navigate(host'));
});

test('listeners a view puts on #view go when the view is left', () => {
  // #view is kept from route to route. Assets left its drop handlers there, and every
  // later page swallowed a dropped file.
  const drops = src('views/assets/wiring.ts').split('Whole-view file drop')[1]!.split('Uploads drop area')[0]!;
  assert.equal(drops.match(/viewEl\.addEventListener\(/g)?.length, 3);
  assert.equal(drops.match(/\}, \{ signal \}\);/g)?.length, 3);
  assert.match(src('views/assets.ts'), /_cleanup = \(\) => \{[\s\S]*?cat\.viewDrops\?\.abort\(\)/);
  assert.match(src('views/projects.ts'), /_cleanup = \(\) => \{ mounted = false; attachDrops\.stop\(\);/);
  assert.match(src('pro/index.ts'), /_cleanup = \(\) => \{ closePreview\?\.\(\); unwireSetups\(\);/);
});

test('every timeline menu closes on a press the timeline handles itself', () => {
  const files = ['views/timeline-panel.ts', ...['marks', 'inspector-pane', 'preview-loop', 'toolbar', 'layout', 'motion-actions'].map(n => `views/timeline-panel/${n}.ts`)];
  for (const file of files) for (const line of src(file).split('\n')) {
    if (/position: (tp\.menus\.)?menuPosition/.test(line)) assert.match(line, /capture: true/, `${file}: ${line.trim()}`);
  }
});

// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { attachVideoHoverReel, computeHoverMoments } from './video-hover-reel.ts';

test('computeHoverMoments skips short clips and invalid durations', () => {
  assert.deepEqual(computeHoverMoments(0), []);
  assert.deepEqual(computeHoverMoments(3.5), []);
  assert.deepEqual(computeHoverMoments(6), []);
  assert.deepEqual(computeHoverMoments(Number.NaN), []);
  assert.deepEqual(computeHoverMoments(Number.POSITIVE_INFINITY), []);
});

test('computeHoverMoments samples evenly across 8% to 88% for longer clips', () => {
  assert.deepEqual(computeHoverMoments(100, 5), [8, 28, 48, 68, 88]);
  const thirty = computeHoverMoments(30, 5);
  assert.equal(thirty.length, 5);
  assert.equal(thirty[0], 2.4);
  assert.equal(thirty[4], 26.4);
});

test('attachVideoHoverReel jumps through moments, renders the progress bar, and cleans up on stop', async () => {
  const dom = new JSDOM('<div class="tile"><video src="clip.mp4"></video></div>');
  const win = dom.window;
  const video = win.document.querySelector('video')!;
  let plays = 0;
  const duration = 50;
  let currentTime = 0;
  Object.defineProperty(video, 'duration', { get: () => duration });
  Object.defineProperty(video, 'currentTime', {
    get: () => currentTime,
    set: (v: number) => { currentTime = v; },
  });
  video.play = () => {
    plays += 1;
    return Promise.resolve();
  };

  const stop = attachVideoHoverReel(video, { momentMs: 25, count: 5 });
  assert.equal(currentTime, 4, 'jumps immediately to the first highlight moment');
  assert.equal(video.dataset.hoverReel, 'active');
  assert.equal(video.dataset.reelMoment, '1/5');
  assert.ok(win.document.querySelector('.video-reel-bar'));
  assert.ok(plays >= 1);

  await new Promise(resolve => setTimeout(resolve, 40));
  assert.equal(currentTime, 14, 'advances to the second moment');
  assert.equal(video.dataset.reelMoment, '2/5');

  stop();
  assert.equal(win.document.querySelector('.video-reel-bar'), null);
  assert.equal(video.dataset.hoverReel, undefined);
  assert.equal(video.dataset.reelMoment, undefined);
  const stoppedTime = currentTime;
  await new Promise(resolve => setTimeout(resolve, 40));
  assert.equal(currentTime, stoppedTime, 'no timer fires after stop');
  dom.window.close();
});

test('attachVideoHoverReel waits for loadedmetadata and leaves short clips untouched', () => {
  const dom = new JSDOM('<div class="tile"><video src="short.mp4"></video></div>');
  const win = dom.window;
  const video = win.document.querySelector('video')!;
  let duration = Number.NaN;
  Object.defineProperty(video, 'duration', { get: () => duration });
  video.play = () => Promise.resolve();

  const stop = attachVideoHoverReel(video);
  assert.equal(win.document.querySelector('.video-reel-bar'), null);

  duration = 4.2;
  video.dispatchEvent(new win.Event('loadedmetadata'));
  assert.equal(win.document.querySelector('.video-reel-bar'), null);
  assert.equal(video.dataset.hoverReel, undefined);
  stop();
  dom.window.close();
});

// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { layoutPreview, readiness, type Rendition } from '../engine/src/production/readiness.ts';
import { setPersonalConstraint } from '../engine/src/what-stays.ts';
import { inspectProduction } from '../engine/src/production/report.ts';

const headline = setPersonalConstraint({ id: 'title', name: 'Heading', kind: 'text', role: 'title',
  text: 'مرحبا 125', fg: '#aaa', x: 20, y: 20, w: 400, h: 150 }, 'words').box;
const print: Rendition = { revision: 'A', target: 'print', boxes: [headline],
  observations: ['bleed','image DPI','fonts','overflow'].map(rule => ({ rule, pass: true, evidence: 'measured' })) };

test('valid print has only collapsed measurements, no intervention', () => {
  const report = readiness(print);
  assert.equal(report.blocked, false);
  assert.deepEqual(report.machine, []);
  assert.equal(report.passed.length, 4);
});

test('missing fonts, cropped copy, soft image and missing bleed point to their evidence', () => {
  const observations = ['fonts','overflow','image DPI','bleed'].map(rule => ({ rule, objectId: 'title', pass: false, evidence: rule }));
  const report = readiness({ ...print, observations });
  assert.deepEqual(report.machine.map(f => f.rule), observations.map(o => o.rule));
  assert.ok(report.machine.every(f => f.category === 'advice' && f.objectName === 'Heading' && f.revision === 'A'));
  assert.ok(readiness({ target: 'print', revision: 'B' }).machine.every(f => f.category === 'check-not-run'));
});

test('policy gaps remain unknown and mandatory, policy failures block', async () => {
  const policy = await inspectProduction(new Uint8Array([1]), {
    profile: 'lolly/production-still-v1', id: 'card', revision: '1', format: 'png', width: 5, height: 5,
    pages: 1, alpha: 'any', requirements: [],
  }, async () => ({ width: 3, limitations: [] }));
  const result = readiness({ ...print, policy });
  assert.equal(result.blocked, true);
  assert.equal(result.machine.find(f => f.rule === 'width')?.category, 'policy-block');
  assert.equal(result.machine.find(f => f.rule === 'height')?.category, 'check-not-run');
});

test('silent video, unknown speech and uncaptioned narration have distinct results', () => {
  const story: Rendition = { ...print, target: 'story', safe: { title: false }, reducedMotion: false };
  const rules = (input: Rendition) => readiness(input).machine.map(f => f.rule);
  assert.deepEqual(rules({ ...story, audio: 'silent' }), ['safe area', 'reduced motion']);
  assert.ok(rules(story).includes('speech'));
  const result = readiness({ ...story, audio: 'speech', captions: false, transcript: false });
  assert.deepEqual(result.machine.map(f => f.rule), ['safe area','captions','transcript','reduced motion']);
  assert.ok(result.machine.every(f => f.category === 'advice'));
});

test('document preview preserves approved words and constraints. Fix switches leave findings visible', () => {
  const input: Rendition = { ...print, target: 'document', boxes: [headline, { id: 'image', kind: 'image' }],
    observations: [{ rule: 'contrast', objectId: 'title', evidence: '2:1', pass: false, remedy: 'contrast' }],
    readingOrder: ['title','title'] };
  const report = readiness(input);
  assert.deepEqual(report.machine.map(f => f.rule), ['contrast','reading order','RTL heading','alternative text']);
  assert.deepEqual(report.machine.flatMap(f => f.remedies), ['contrast','rtl']);
  const before = structuredClone(input);
  const candidate = layoutPreview(input, 'title', 'contrast')!;
  assert.deepEqual(input, before);
  assert.deepEqual(candidate[0], { ...headline, fg: '#000000', bg: '#ffffff' });
  const disabled = readiness({ ...input, disabled: ['contrast'] });
  assert.deepEqual(disabled.machine.map(f => f.rule), report.machine.map(f => f.rule));
  assert.deepEqual(disabled.machine.flatMap(f => f.remedies), ['rtl']);
  assert.equal(layoutPreview({ ...input, boxes: [headline, headline] }, 'title', 'rtl'), undefined);
  assert.equal(layoutPreview({ ...input, boxes: [{ ...headline, locked: true }] }, 'title', 'rtl'), undefined);
});

test('inherited unknown rules block verification and layout changes without claiming a measured failure', () => {
  const inheritedRequired = [{ id: 'managed', tier: 'required' as const, kind: 'future', objectId: 'title' }];
  const input = { ...print, inheritedRequired };
  const result = readiness(input);
  assert.equal(result.blocked, true);
  assert.equal(result.machine.find(f => f.rule === 'unknown-preserved')?.category, 'check-not-run');
  assert.equal(layoutPreview(input, 'title', 'contrast'), undefined);
  const personal = readiness({ ...print, boxes: [{ ...headline, keepConstraints: {
    version: 1, items: [{ ...inheritedRequired[0], tier: 'personal' }],
  } }] });
  assert.equal(personal.blocked, false);
  assert.equal(personal.machine.find(f => f.rule === 'unknown-preserved')?.category, 'check-not-run');
});

test('a heading after body text needs order review', () => {
  const report = readiness({ revision: '1', target: 'document', readingOrder: ['body', 'title'],
    boxes: [{ ...headline, role: 'heading' }, { kind: 'text', id: 'body', role: 'body' }] });
  assert.equal(report.machine.find(f => f.rule === 'heading order')?.objectId, 'title');
});

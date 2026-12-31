// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GUIDE_MAX_BYTES, GUIDE_TOPICS, compactGuideMarkdown, formatGuideIndex, readGuideTopic } from '../shells/cli/src/guide.ts';

test('guide index lists every declared topic concisely', () => {
  const idx = formatGuideIndex();
  for (const topic of GUIDE_TOPICS) assert.ok(idx.includes(topic.id), topic.id);
  assert.ok(Buffer.byteLength(idx, 'utf8') < GUIDE_MAX_BYTES);
});

test('readGuideTopic returns real cards strictly bounded to GUIDE_MAX_BYTES', () => {
  for (const topic of GUIDE_TOPICS) {
    const card = readGuideTopic(topic.id);
    assert.notEqual(card, null, topic.id);
    if (card === null) continue;
    assert.ok(card.startsWith(`# ${topic.title}`), topic.id);
    assert.ok(Buffer.byteLength(card, 'utf8') <= GUIDE_MAX_BYTES, `${topic.id} exceeded ${GUIDE_MAX_BYTES} bytes`);
  }
  assert.equal(readGuideTopic('does-not-exist'), null);
});

test('compactGuideMarkdown truncates long input cleanly with pointer to source', () => {
  const long = Array.from({ length: 400 }, (_, i) => `Line ${i}: concise guidance text`).join('\n');
  const out = compactGuideMarkdown(long, GUIDE_TOPICS[0]!, 1024);
  assert.ok(Buffer.byteLength(out, 'utf8') <= 1024);
  assert.match(out, /Full reference: skills\/lolly\/reference\/chart\.md/);
});

// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COMMENT_WORK_REF_LIMIT,
  readCommentAnchor,
  readCommentThread,
  readWorkItemRef,
  readWorkItemRefs,
  sanitizeCommentAnchor,
} from '../src/index.ts';

const now = new Date().toISOString();
const baseMessage = {
  id: 'msg_1',
  authorId: 'alice',
  authorName: 'Alice',
  body: 'Reviewing the updated launch hero',
  createdAt: now,
};
const baseThread = {
  id: 'thr_1',
  sessionId: 'ses_1',
  anchor: { kind: 'canvas', surface: 'page', x: 12, y: 24 },
  authorId: 'alice',
  authorName: 'Alice',
  revision: 1,
  createdAt: now,
  updatedAt: now,
  messages: [baseMessage],
};

test('general anchors validate channels, direct targets, and reject unknown properties', () => {
  assert.deepEqual(sanitizeCommentAnchor({ kind: 'general' }), { kind: 'general' });
  assert.deepEqual(
    sanitizeCommentAnchor({ kind: 'general', channel: 'project', extra: 'ignored' }),
    { kind: 'general', channel: 'project' },
  );
  assert.deepEqual(
    sanitizeCommentAnchor({ kind: 'general', channel: 'dm', targetAgentId: 'agent_alpha', targetUserId: 'bob' }),
    { kind: 'general', channel: 'dm', targetAgentId: 'agent_alpha', targetUserId: 'bob' },
  );
  assert.equal(sanitizeCommentAnchor({ kind: 'general', channel: 'broadcast' }), null);
  assert.equal(sanitizeCommentAnchor({ kind: 'general', targetAgentId: '__proto__' }), null);
  assert.equal(sanitizeCommentAnchor({ kind: 'general', targetUserId: 'bad\nkey' }), null);
});

test('input anchors retain sidebar control metadata and reject malformed labels or keys', () => {
  const full = {
    kind: 'input',
    surface: 'announcement-card',
    inputId: 'headline',
    blockId: 'blk_hero',
    field: 'title',
    label: 'Hero Headline',
  };
  assert.deepEqual(readCommentAnchor(full), full);
  assert.deepEqual(
    readCommentAnchor({ kind: 'input', surface: 'poster', inputId: 'subtitle', label: '' }),
    { kind: 'input', surface: 'poster', inputId: 'subtitle' },
  );
  assert.equal(readCommentAnchor({ kind: 'input', surface: 'poster', inputId: '' }), null);
  assert.equal(readCommentAnchor({ kind: 'input', surface: 'poster', inputId: 'subtitle', label: 'bad\u0007label' }), null);
  assert.equal(readCommentAnchor({ kind: 'input', surface: 'poster', inputId: 'subtitle', label: 'x'.repeat(201) }), null);
});

test('file anchors validate PDF pages, bounded image regions, and media timestamps', () => {
  assert.deepEqual(
    readCommentAnchor({ kind: 'file', surface: 'deck.pdf', page: 4 }),
    { kind: 'file', surface: 'deck.pdf', page: 4 },
  );
  assert.deepEqual(
    readCommentAnchor({ kind: 'file', surface: 'hero.png', x: 0.1, y: 0.2, w: 0.5, h: 0.4 }),
    { kind: 'file', surface: 'hero.png', x: 0.1, y: 0.2, w: 0.5, h: 0.4 },
  );
  assert.deepEqual(
    readCommentAnchor({ kind: 'file', surface: 'teaser.mp4', timeSec: 14.5 }),
    { kind: 'file', surface: 'teaser.mp4', timeSec: 14.5 },
  );
  assert.equal(readCommentAnchor({ kind: 'file', surface: 'deck.pdf', page: 0 }), null);
  assert.equal(readCommentAnchor({ kind: 'file', surface: 'hero.png', x: 0.2 }), null);
  assert.equal(readCommentAnchor({ kind: 'file', surface: 'hero.png', w: 0.3, h: 0.3 }), null);
  assert.equal(readCommentAnchor({ kind: 'file', surface: 'hero.png', x: 1.2, y: 0.2 }), null);
  assert.equal(readCommentAnchor({ kind: 'file', surface: 'teaser.mp4', timeSec: -1 }), null);
  assert.equal(readCommentAnchor({ kind: 'file', surface: 'teaser.mp4', timeSec: 900_000 }), null);
});

test('cell anchors validate batch matrix coordinates and optional step identifiers', () => {
  assert.deepEqual(
    readCommentAnchor({ kind: 'cell', surface: 'matrix', cellCoordinate: 'r1/de-DE/card', stepId: 'render' }),
    { kind: 'cell', surface: 'matrix', cellCoordinate: 'r1/de-DE/card', stepId: 'render' },
  );
  assert.equal(readCommentAnchor({ kind: 'cell', surface: 'matrix', cellCoordinate: '' }), null);
  assert.equal(readCommentAnchor({ kind: 'cell', surface: 'matrix', cellCoordinate: 'r1', stepId: 'constructor' }), null);
});

test('work item chips enforce safe route hashes, deduplicate entries, and cap at eight refs', () => {
  const valid = readWorkItemRef({
    kind: 'session',
    id: 'ses_42',
    projectId: 'prj_launch',
    label: 'Launch keynote',
    routeHash: '#/team/ses_42',
  });
  assert.deepEqual(valid, {
    kind: 'session',
    id: 'ses_42',
    projectId: 'prj_launch',
    label: 'Launch keynote',
    routeHash: '#/team/ses_42',
  });
  assert.equal(readWorkItemRef({ kind: 'session', id: 'ses_42', label: 'Keynote', routeHash: 'javascript:alert(1)' }), null);
  assert.equal(readWorkItemRef({ kind: 'unknown', id: 'ses_42', label: 'Keynote' }), null);

  const many = Array.from({ length: 12 }, (_, idx) => ({
    kind: 'file',
    id: `asset_${idx}`,
    label: `Asset ${idx}`,
    routeHash: `#/p?team=prj_1&asset=asset_${idx}`,
  }));
  const parsed = readWorkItemRefs([
    { kind: 'file', id: 'asset_0', label: 'Asset 0', routeHash: '#/p?team=prj_1&asset=asset_0' },
    { kind: 'file', id: 'bad', label: 'Bad route', routeHash: 'https://evil.example' },
    ...many,
  ]);
  assert.equal(COMMENT_WORK_REF_LIMIT, 8);
  assert.equal(parsed.length, COMMENT_WORK_REF_LIMIT);
  assert.deepEqual(parsed.map(r => r.id), ['asset_0', 'asset_1', 'asset_2', 'asset_3', 'asset_4', 'asset_5', 'asset_6', 'asset_7']);
});

test('threads preserve subject metadata, agent authorKind, workRefs, and non-session general anchors', () => {
  const socialThread = readCommentThread({
    ...baseThread,
    sessionId: '',
    subjectKind: 'project',
    subjectId: 'prj_launch',
    projectId: 'prj_launch',
    anchor: { kind: 'general', channel: 'project' },
    messages: [
      {
        ...baseMessage,
        authorKind: 'agent',
        workRefs: [
          { kind: 'cell', id: 'r1/de-DE/card', projectId: 'prj_launch', label: 'de-DE Social Card', routeHash: '#/pro' },
        ],
      },
    ],
  });
  assert.ok(socialThread);
  assert.equal(socialThread.sessionId, '');
  assert.equal(socialThread.subjectKind, 'project');
  assert.equal(socialThread.subjectId, 'prj_launch');
  assert.equal(socialThread.projectId, 'prj_launch');
  assert.equal(socialThread.messages[0]?.authorKind, 'agent');
  assert.equal(socialThread.messages[0]?.workRefs?.[0]?.kind, 'cell');

  assert.equal(
    readCommentThread({
      ...baseThread,
      sessionId: '',
      anchor: { kind: 'canvas', surface: 'page', x: 10, y: 20 },
    }),
    null,
    'canvas anchors still require a non-empty sessionId',
  );
});

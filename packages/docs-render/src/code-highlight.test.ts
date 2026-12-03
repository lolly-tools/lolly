// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { highlightCodeRuns, isHighlightedCodeLang } from './code-highlight.ts';

function joinRuns(lang: string, src: string): string {
  return highlightCodeRuns(lang, src).map((r) => r.text).join('');
}

test('JSON highlighting preserves exact text and tags keys, strings, numbers and booleans', () => {
  const src = '{\n  "name": "lolly",\n  "count": 42,\n  "active": true\n}';
  assert.equal(isHighlightedCodeLang('json'), true);
  assert.equal(joinRuns('json', src), src);
  const runs = highlightCodeRuns('json', src);
  assert.ok(runs.some((r) => r.kind === 'key' && r.text === '"name"'));
  assert.ok(runs.some((r) => r.kind === 'str' && r.text === '"lolly"'));
  assert.ok(runs.some((r) => r.kind === 'flag' && r.text === '42'));
  assert.ok(runs.some((r) => r.kind === 'cmd' && r.text === 'true'));
});

test('YAML highlighting preserves exact text and tags keys, comments and literals', () => {
  const src = '# config\nmode: strict\nretries: 3\nenabled: true\n- name: alpha';
  assert.equal(joinRuns('yaml', src), src);
  const runs = highlightCodeRuns('yaml', src);
  assert.ok(runs.some((r) => r.kind === 'com' && r.text === '# config'));
  assert.ok(runs.some((r) => r.kind === 'key' && r.text === 'mode'));
  assert.ok(runs.some((r) => r.kind === 'flag' && r.text === '3'));
  assert.ok(runs.some((r) => r.kind === 'cmd' && r.text === 'true'));
});

test('TypeScript highlighting preserves exact text and tags keywords, calls, types and comments', () => {
  const src = '// greet\nexport function hello(name: string): boolean {\n  return name.length > 0;\n}';
  assert.equal(joinRuns('ts', src), src);
  const runs = highlightCodeRuns('ts', src);
  assert.ok(runs.some((r) => r.kind === 'com' && r.text === '// greet'));
  assert.ok(runs.some((r) => r.kind === 'cmd' && r.text === 'export'));
  assert.ok(runs.some((r) => r.kind === 'key' && r.text === 'hello'));
  assert.ok(runs.some((r) => r.kind === 'flag' && r.text === '0'));
});

test('HTML highlighting preserves exact text and tags elements, attributes, strings and comments', () => {
  const src = '<!-- note -->\n<a href="/info" class="pill">Read</a>';
  assert.equal(joinRuns('html', src), src);
  const runs = highlightCodeRuns('html', src);
  assert.ok(runs.some((r) => r.kind === 'com' && r.text === '<!-- note -->'));
  assert.ok(runs.some((r) => r.kind === 'cmd' && r.text === 'a'));
  assert.ok(runs.some((r) => r.kind === 'flag' && r.text === 'href'));
  assert.ok(runs.some((r) => r.kind === 'str' && r.text === '"/info"'));
});

test('unknown languages pass through as one plain run', () => {
  assert.equal(isHighlightedCodeLang('text'), false);
  assert.deepEqual(highlightCodeRuns('text', 'plain line'), [{ kind: '', text: 'plain line' }]);
});

// SPDX-License-Identifier: MPL-2.0
/**
 * Two common ways to write "a decimal number" let the regex engine split the same digits
 * many ways: \d+\.?\d* and \d*\.?\d+. On a long run of digits with a wrong last character
 * the time grows with the square of the length, or worse without an anchor. A picture, a
 * spreadsheet cell or a tool input can carry such a run, and some readers run on a server.
 * Write \d+(?:\.\d*)? and (?:\d+(?:\.\d+)?|\.\d+) instead. They match the same text.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../', import.meta.url);
const SLOW = [String.raw`\d+\.?\d*`, String.raw`\d*\.?\d+`];

test('number patterns read a run of digits one way only', () => {
  const files = execFileSync('git', ['ls-files', 'engine/src', 'shells/*/src', 'packages/*/src', 'services/*/src', 'community/*/hooks.js'], { cwd: root, encoding: 'utf8' })
    .split('\n').filter(file => /\.(?:ts|js)$/.test(file) && !/\.test\.ts$/.test(file));
  assert.ok(files.length > 500, 'the source list is there');
  const found: string[] = [];
  for (const file of files) {
    const hook = file.startsWith('community/');
    readFileSync(new URL(file, root), 'utf8').split('\n').forEach((line, i) => {
      // A tool's hooks may scan with the short form: a scan that needs nothing after the
      // number never backs up. A pattern tied to the end of the text does.
      if (SLOW.some(part => line.includes(part)) && (!hook || line.includes('$/'))) found.push(`${file}:${i + 1}`);
    });
  }
  assert.deepEqual(found, []);
});

test('the replacements match what the short forms matched', () => {
  const pairs = [[/\d+\.?\d*/g, /\d+(?:\.\d*)?/g], [/\d*\.?\d+/g, /(?:\d+(?:\.\d+)?|\.\d+)/g]] as const;
  for (const text of ['1', '1.', '.5', '1.5', '1..5', '1.2.3', '..7', '12.x', '3,4.5 .6.', '-0.50e3', '']) {
    for (const [before, after] of pairs) assert.deepEqual(text.match(after), text.match(before), text);
  }
});

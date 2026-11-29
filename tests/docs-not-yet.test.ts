// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import test from 'node:test';

const ROOT = resolve(import.meta.dirname, '..');
const DOCS = join(ROOT, 'docs');
const REGISTER = join(DOCS, 'data/not-yet.json');
const LOCALE_DIRS = new Set(['i18n', 'locales']);

interface Entry {
  id: string;
  page: string;
  sentence: string;
  retiredBy: string[];
  shipped: boolean;
  stillTrue: { file: string; has: string } | null;
  review: string;
}
interface Claim { page: string; sentence: string; line: number }
type Pages = ReadonlyMap<string, string>;

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function nonempty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function relativePath(value: string): boolean {
  return value.split('/').every(part => /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(part));
}

function readRegister(): Entry[] {
  const raw: unknown = JSON.parse(readFileSync(REGISTER, 'utf8'));
  assert.ok(record(raw), 'The not-yet register must be an object.');
  assert.equal(raw.format, 'docs-not-yet-v1');
  assert.ok(Array.isArray(raw.lines), 'The register must contain lines.');
  const ids = new Set<string>();
  const claims = new Set<string>();
  return raw.lines.map((row: unknown): Entry => {
    assert.ok(record(row), 'Every register row must be an object.');
    assert.ok(nonempty(row.id) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.id), 'Every row needs an id.');
    assert.ok(!ids.has(row.id), `Duplicate register id: ${row.id}`);
    ids.add(row.id);
    assert.ok(nonempty(row.page) && relativePath(row.page), `${row.id}: invalid page path`);
    assert.ok(!row.page.endsWith('.md') && !row.page.split('/').some(part => LOCALE_DIRS.has(part)), `${row.id}: use an English page path without .md`);
    assert.ok(nonempty(row.sentence), `${row.id}: the exact sentence is required`);
    const key = JSON.stringify([row.page, row.sentence]);
    assert.ok(!claims.has(key), `${row.id}: duplicate page and sentence`);
    claims.add(key);
    assert.ok(Array.isArray(row.retiredBy) && row.retiredBy.length > 0, `${row.id}: give a milestone or retirement condition`);
    const retiredBy = row.retiredBy.map((reason: unknown) => {
      assert.ok(nonempty(reason), `${row.id}: an empty retirement condition`);
      if (reason.startsWith('plan ')) assert.match(reason, /^plan (37[6-9]|38[0-9]|390) M[1-9][0-9]*$/, `${row.id}: use only a plan number and milestone`);
      return reason;
    });
    assert.equal(typeof row.shipped, 'boolean', `${row.id}: shipped must be explicit`);
    assert.ok(nonempty(row.review), `${row.id}: record the code review evidence`);
    let stillTrue: Entry['stillTrue'] = null;
    if (row.stillTrue !== null) {
      assert.ok(record(row.stillTrue), `${row.id}: stillTrue must be a source check or null`);
      const { file, has } = row.stillTrue;
      assert.ok(nonempty(file) && relativePath(file), `${row.id}: invalid source check path`);
      assert.ok(nonempty(has), `${row.id}: the source check must have text to find`);
      stillTrue = { file, has };
    }
    return { id: row.id, page: row.page, sentence: row.sentence, retiredBy, shipped: row.shipped as boolean, stillTrue, review: row.review };
  });
}

function englishPages(dir = DOCS, prefix = ''): Map<string, string> {
  const pages = new Map<string, string>();
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (LOCALE_DIRS.has(entry.name)) continue;
    const path = join(dir, entry.name);
    const relative = `${prefix}${entry.name}`;
    if (entry.isDirectory()) {
      for (const [page, text] of englishPages(path, `${relative}/`)) pages.set(page, text);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      pages.set(relative.slice(0, -3), readFileSync(path, 'utf8'));
    }
  }
  return pages;
}

/** Keep the claim's exact text, including wrapped lines, apart from its workaround. */
function claimsOnPages(pages: Pages): Claim[] {
  const claims: Claim[] = [];
  for (const [page, text] of pages) {
    const pattern = /\*\*Not yet:\*\*([\s\S]*?)(?=\*\*Until then:\*\*|\r?\n[ \t]*\r?\n|\*\*Not yet:\*\*|$)/g;
    for (const match of text.matchAll(pattern)) {
      claims.push({ page, sentence: match[1]!.trim(), line: text.slice(0, match.index).split('\n').length });
    }
  }
  return claims;
}

function audit(entries: readonly Entry[], pages: Pages) {
  const claims = claimsOnPages(pages);
  const matches = (entry: Entry, claim: Claim): boolean => entry.page === claim.page && entry.sentence === claim.sentence;
  const label = (entry: Entry): string => `${entry.id}: docs/${entry.page}.md: ${entry.sentence}`;
  return {
    missing: claims.filter(claim => !entries.some(entry => matches(entry, claim)))
      .map(claim => `docs/${claim.page}.md:${claim.line}: ${claim.sentence}`),
    stale: entries.filter(entry => !claims.some(claim => matches(entry, claim))).map(label),
    shipped: entries.filter(entry => entry.shipped && pages.get(entry.page)?.includes(entry.sentence))
      .map(entry => `${label(entry)}\nRetired by: ${entry.retiredBy.join(', ')}\nEvidence: ${entry.review}`),
  };
}

test('docs: every Not yet claim has a register entry', () => {
  assert.deepEqual(audit(readRegister(), englishPages()).missing, [], 'Register every English Not yet claim in docs/data/not-yet.json.');
});

test('docs: every register entry still matches its page', () => {
  assert.deepEqual(audit(readRegister(), englishPages()).stale, [], 'Remove retired rows or update the exact sentence and its review.');
});

test('docs: shipped work has no remaining Not yet sentence', () => {
  assert.deepEqual(audit(readRegister(), englishPages()).shipped, [], 'These claims are no longer true. Update the pages and retire their register rows.');
});

test('docs: source checks for pending claims still hold', () => {
  const changed = readRegister().flatMap(entry => {
    if (entry.shipped || entry.stillTrue === null) return [];
    const { file, has } = entry.stillTrue;
    try {
      if (readFileSync(join(ROOT, file), 'utf8').includes(has)) return [];
    } catch { /* A removed source file also needs a new review. */ }
    return [`${entry.id}: docs/${entry.page}.md: review ${file}; the recorded source text is absent`];
  });
  assert.deepEqual(changed, [], 'Recheck these claims against the code before keeping their Not yet sentences.');
});

test('the register audit detects additions, deletions, edits, moves and shipped claims', () => {
  const sentence = 'A saved list cannot fill these fields.';
  const entry: Entry = {
    id: 'demo-list', page: 'work/demo', sentence, retiredBy: ['Stored rows must fill the fields.'],
    shipped: false, stillTrue: null, review: 'The sample has no stored row binding.',
  };
  const pages = new Map([['work/demo', `**Not yet:** ${sentence} **Until then:** Paste the values.`]]);
  assert.deepEqual(audit([entry], pages), { missing: [], stale: [], shipped: [] });
  assert.equal(audit([], pages).missing.length, 1);
  assert.equal(audit([entry], new Map()).stale.length, 1);
  const edited = audit([entry], new Map([['work/demo', '**Not yet:** A different limit.']]));
  assert.equal(edited.missing.length, 1);
  assert.equal(edited.stale.length, 1);
  const moved = audit([{ ...entry, page: 'demo' }], pages);
  assert.equal(moved.missing.length, 1);
  assert.equal(moved.stale.length, 1);
  assert.equal(audit([{ ...entry, shipped: true }], pages).shipped.length, 1);
  assert.equal(audit([{ ...entry, shipped: true }], new Map([['work/demo', sentence]])).shipped.length, 1);
  assert.deepEqual(audit([], new Map()), { missing: [], stale: [], shipped: [] });
});

test('claim discovery includes inline labels and wrapped sentences without the workaround', () => {
  const pages = new Map([['spec/demo/chapter', '- Existing feature. **Not yet:** First limit.\nSecond limit. **Until then:** Paste a value.\n\n**Not yet:** Third limit.\n\nOther prose.']]);
  assert.deepEqual(claimsOnPages(pages), [
    { page: 'spec/demo/chapter', sentence: 'First limit.\nSecond limit.', line: 1 },
    { page: 'spec/demo/chapter', sentence: 'Third limit.', line: 4 },
  ]);
});

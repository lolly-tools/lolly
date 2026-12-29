// SPDX-License-Identifier: MPL-2.0
/**
 * Per-page social/search descriptions.
 *
 * Every /info page used to ship the same site-wide sentence, so forty different
 * links previewed identically in a search result, a Slack unfurl or a shared
 * card, and told a reader nothing about where the link went. Pages now use their
 * own first sentence (which cannot drift from the docs) or an explicit
 * `description` where that sentence makes a poor preview on its own.
 *
 * This guards the shipped HTML, because that is what a crawler and a chat client
 * actually read.
 *
 * Run directly: node --test tests/docs-meta-descriptions.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { LANGS } from '../engine/src/lang.ts';

const BUILT = join(new URL('..', import.meta.url).pathname, 'shells/web/public/info');
// Every English page, in every folder: the guides live in start/, create/ and the rest, and
// the format, conversion, music and specification pages in folders of their own. The other
// languages repeat the same tree, and work/ holds pictures and redirect stubs only.
const LOCALE_DIRS = new Set<string>(LANGS.filter((l) => l !== 'en'));
const pages: string[] = existsSync(BUILT)
  ? (readdirSync(BUILT, { recursive: true }) as string[])
    .filter((f) => f.endsWith('.html') && !LOCALE_DIRS.has(f.split('/')[0]!))
    // A page that moved leaves a redirect stub with no text of its own.
    .filter((f) => /<main\b[^>]*id="docs-main"/.test(readFileSync(join(BUILT, f), 'utf-8')))
    .sort()
  : [];
const skip = pages.length ? false : 'no built /info on disk';

test('the guides, formats, conversions, music and specification are all read', { skip }, () => {
  const folders = new Set(pages.map((f) => (f.includes('/') ? f.split('/')[0] : '')));
  for (const folder of ['', 'start', 'create', 'build', 'manage', 'operate', 'trust', 'formats', 'convert', 'music', 'spec']) {
    assert.ok(folders.has(folder), `no page read from ${folder || 'the top folder'}`);
  }
});

const descOf = (html: string): string | null =>
  /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? null;

const readAll = (): { file: string; desc: string }[] =>
  pages.map((f) => ({ file: f, desc: descOf(readFileSync(join(BUILT, f), 'utf-8')) ?? '' }))
    .filter((p) => p.desc);

test('every built page carries a description', { skip }, () => {
  const missing = pages.filter((f) => !descOf(readFileSync(join(BUILT, f), 'utf-8')));
  assert.deepEqual(missing, [], 'a page ships with no description meta');
});

test('no two pages share a description', { skip }, () => {
  // The regression this whole file exists for: one string across every page.
  const byText = new Map<string, string[]>();
  for (const p of readAll()) byText.set(p.desc, [...(byText.get(p.desc) ?? []), p.file]);
  assert.deepEqual([...byText.values()].filter((files) => files.length > 1), [], 'pages preview with the same description');
});

test('descriptions fit a preview without being truncated mid-clause', { skip }, () => {
  // Search results and unfurls cut around 200 characters; under ~60 reads as a
  // fragment rather than a summary.
  const bad = readAll().filter((p) => p.desc.length < 60 || p.desc.length > 200)
    .map((p) => `${p.file} (${p.desc.length})`);
  assert.deepEqual(bad, [], 'description length outside the useful preview range');
});

test('no description describes the document instead of the subject', { skip }, () => {
  // "This document captures…" / "This page covers…" tells a reader nothing about
  // what is IN it, which is the whole job of a preview.
  const meta = readAll().filter((p) => /^(this (document|page|directory|guide|chapter)|the following)\b/i.test(p.desc))
    .map((p) => `${p.file}: ${p.desc.slice(0, 60)}`);
  assert.deepEqual(meta, [], 'description is about the document rather than its subject');
});

test('the description, og:description and twitter:description agree', { skip }, () => {
  const mismatched: string[] = [];
  for (const f of pages) {
    const html = readFileSync(join(BUILT, f), 'utf-8');
    const d = descOf(html);
    if (!d) continue;
    const og = /<meta property="og:description" content="([^"]*)"/.exec(html)?.[1];
    const tw = /<meta name="twitter:description" content="([^"]*)"/.exec(html)?.[1];
    if (og !== d || tw !== d) mismatched.push(f);
  }
  assert.deepEqual(mismatched, [], 'a page previews differently on different platforms');
});

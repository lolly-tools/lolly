// SPDX-License-Identifier: MPL-2.0
/**
 * CI checks the built docs and release checks the packaged directory named by
 * LOLLY_ASK_INFO_DIR. Local source-only test runs can skip unbuilt docs.
 * Regenerate the pair with node scripts/build-ask-vectors.ts after build:info.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { resolveSectionTexts } from './chunks.ts';
import type { DocsRecord } from '../search/docs-rank.ts';

/** The companion metadata scripts/build-ask-vectors.ts writes beside the .bin. */
interface VectorsMeta {
  v: number;
  model: string;
  upstream: string;
  dim: number;
  count: number;
  dtype: string;
  corpusHash: string;
  recordsHash: string;
  binSha256: string;
  builtAt: string;
}

const INFO = process.env.LOLLY_ASK_INFO_DIR || fileURLToPath(new URL('../../../public/info/', import.meta.url));
const META_PATH = join(INFO, 'ask-vectors.json');
const BIN_PATH = join(INFO, 'ask-vectors.bin');
const INDEX_PATH = join(INFO, 'search-index.json');

// Absent vectors is a normal state (an M0-only tree, or a checkout that has not
// run the build). Absent index/twins is the docs build not having run, which
// chunks.test.ts already reports; skipping here keeps one message per cause.
const SKIP = process.env.LOLLY_ASK_INFO_DIR ? false : !existsSync(META_PATH)
  ? 'no public/info/ask-vectors.json (M0-only tree) - run node scripts/build-ask-vectors.ts to add it'
  : !existsSync(INDEX_PATH)
    ? 'no public/info/search-index.json - run pnpm run build:info first'
    : false;

const sha256Hex = (s: string): string => createHash('sha256').update(s, 'utf8').digest('hex');

test('committed ask-vectors match the docs corpus on disk', { skip: SKIP }, () => {
  const meta = JSON.parse(readFileSync(META_PATH, 'utf-8')) as VectorsMeta;
  const index = JSON.parse(readFileSync(INDEX_PATH, 'utf-8')) as DocsRecord[];

  const texts = resolveSectionTexts(index, (slug) => {
    const p = join(INFO, `${slug}.md`);
    return existsSync(p) ? readFileSync(p, 'utf-8') : null;
  });

  assert.equal(
    meta.count,
    index.length,
    `ask-vectors.json says ${meta.count} vectors but the index has ${index.length} records - re-run node scripts/build-ask-vectors.ts`,
  );
  assert.equal(
    meta.recordsHash,
    sha256Hex(JSON.stringify(index.map((r) => [r.p, r.a]))),
    'the index page/anchor order moved, so vector row i no longer names record i - re-run node scripts/build-ask-vectors.ts',
  );
  assert.equal(
    meta.corpusHash,
    sha256Hex(JSON.stringify(texts)),
    'the docs corpus changed since the vectors were built - re-run node scripts/build-ask-vectors.ts',
  );
});

test('the committed .bin header agrees with ask-vectors.json', { skip: SKIP }, () => {
  const meta = JSON.parse(readFileSync(META_PATH, 'utf-8')) as VectorsMeta;
  assert.ok(existsSync(BIN_PATH), 'ask-vectors.json is committed without its ask-vectors.bin');
  const buf = readFileSync(BIN_PATH);
  assert.equal(createHash('sha256').update(buf).digest('hex'), meta.binSha256, 'vector file does not match its manifest');
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);

  assert.equal(buf.subarray(0, 8).toString('ascii'), 'LOLLYVEC', 'bad magic in ask-vectors.bin');
  assert.equal(dv.getUint32(8, true), meta.v, 'bin format version differs from ask-vectors.json');
  assert.equal(dv.getUint32(12, true), meta.count, 'bin count differs from ask-vectors.json');
  assert.equal(dv.getUint32(16, true), meta.dim, 'bin dim differs from ask-vectors.json');
  // 24-byte header, then f32 scales, then one int8 row per vector.
  assert.equal(
    buf.byteLength,
    24 + 4 * meta.count + meta.count * meta.dim,
    'ask-vectors.bin is not the length its own header implies',
  );
});

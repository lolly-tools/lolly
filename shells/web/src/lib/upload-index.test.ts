// SPDX-License-Identifier: MPL-2.0
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { findUploadWithBytes, resetUploadIndex } from './upload-index.ts';

const sha = (text: string): string => createHash('sha256').update(text).digest('hex');
type Row = { id: string; checksum?: string; trashedAt?: string; blob?: Blob };
let rows: Map<string, Row>;
let fullReads: number;
const db = {
  get: async (_s: string, id: string) => rows.get(id),
  getAll: async () => { fullReads++; return [...rows.values()]; },
  getAllKeys: async () => [...rows.keys()],
};
const find = (text: string): Promise<string | null> => findUploadWithBytes(new Blob([text]), db);
const put = (row: Row): void => { rows.set(row.id, row); };

beforeEach(() => { resetUploadIndex(); rows = new Map(); fullReads = 0; });

test('finds the same bytes from the stored checksum, reading the library once', async () => {
  put({ id: 'user/upload/1', checksum: sha('photo') });
  assert.equal(await find('photo'), 'user/upload/1');
  put({ id: 'user/upload/2', checksum: sha('later') });
  assert.equal(await find('later'), 'user/upload/2');
  assert.equal(await find('other'), null);
  assert.equal(fullReads, 1);
});

test('a record from before checksums is compared by its bytes', async () => {
  put({ id: 'user/upload/old', blob: new Blob(['photo']) });
  put({ id: 'user/upload/same-size', blob: new Blob(['phota']) });
  assert.equal(await find('photo'), 'user/upload/old');
});

test('a trashed, deleted, replaced or frozen record is never offered', async () => {
  put({ id: 'user/upload/t', checksum: sha('t'), trashedAt: '2026-12-01' });
  put({ id: 'user/upload/d', checksum: sha('d') });
  put({ id: 'user/upload/r', checksum: sha('r') });
  put({ id: 'user/frozen/f', checksum: sha('f') });
  assert.equal(await find('d'), 'user/upload/d');
  rows.delete('user/upload/d');
  put({ id: 'user/upload/r', checksum: sha('new bytes') });
  for (const text of ['t', 'd', 'r', 'f']) assert.equal(await find(text), null, text);
});

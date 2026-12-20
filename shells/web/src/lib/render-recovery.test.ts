// SPDX-License-Identifier: MPL-2.0
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { UnrecoverableSourceError, recovery, type Recipe, type RecipeStore } from './render-recovery.ts';
import { jobsSnapshot, __resetJobsForTest } from './jobs.ts';

afterEach(__resetJobsForTest);
const recipe: Recipe = { scope: 'account', slot: 'project', id: 'one', groupId: 'g', toolId: 'card', revision: 'v1',
  phase: 'rendering', timestamp: 1, settings: { format: 'png' }, destination: 'download' };

function device() {
  const rows = new Map([[recipe.id, recipe]]);
  const held = new Set<string>();
  const store: RecipeStore = {
    async list() { return [...rows.values()]; },
    async put(row) { rows.set(row.id, structuredClone(row)); },
    async remove(_, id) { rows.delete(id); },
  };
  const locks = {
    async query() { return { held: [...held].map(name => ({ name })) }; },
    async request(name: string, _: object, fn: (lock: object | null) => Promise<void>) {
      if (held.has(name)) return fn(null);
      held.add(name);
      try { await fn({ name }); } finally { held.delete(name); }
    },
  } as unknown as LockManager;
  return { rows, store, locks };
}

test('two tabs require explicit Resume and the loser rereads the deleted recipe after release', async () => {
  const { store, locks, rows } = device();
  let runs = 0;
  let finish!: () => void;
  const done = new Promise<void>(resolve => { finish = resolve; });
  const run = async () => { runs++; await done; };
  const a = recovery('account', store, locks, run);
  const b = recovery('account', store, locks, run);
  await a.refresh();
  const resume = jobsSnapshot()[0]!.external!.commands.resume!;
  await b.refresh();
  const stale = jobsSnapshot()[0]!.external!.commands.resume!;
  assert.equal(runs, 0);
  const first = resume();
  await assert.rejects(stale(), /another tab/);
  finish();
  await first;
  await stale();
  assert.equal(runs, 1);
  assert.equal(rows.size, 0);
});

test('scope reset hides recipes synchronously and invalidates retained controls', async () => {
  const { store, locks, rows } = device();
  const tab = recovery('account', store, locks, async () => assert.fail());
  await tab.refresh();
  const resume = jobsSnapshot()[0]!.external!.commands.resume!;
  tab.stop();
  assert.equal(jobsSnapshot().length, 0);
  await resume();
  await recovery('other', store, locks, async () => assert.fail()).refresh();
  assert.equal(jobsSnapshot().length, 0);
  assert.equal(rows.size, 1);
});

test('missing source and expired output can be cleared without a second save', async () => {
  const { store, locks, rows } = device();
  const tab = recovery('account', store, locks, async () => { throw new UnrecoverableSourceError('Access revoked'); });
  await tab.refresh();
  await assert.rejects(jobsSnapshot()[0]!.external!.commands.resume!(), /revoked/);
  assert.match(jobsSnapshot()[0]!.external!.summary, /revoked/);
  assert.equal(jobsSnapshot()[0]!.external!.commands.resume, undefined);
  await jobsSnapshot()[0]!.external!.commands.remove!();
  rows.set(recipe.id, { ...recipe, phase: 'saving' });
  await tab.refresh();
  assert.match(jobsSnapshot()[0]!.external!.summary, /expired/);
  assert.equal(jobsSnapshot()[0]!.external!.commands.resume, undefined);
  await jobsSnapshot()[0]!.external!.commands.remove!();
  assert.equal(rows.size, 0);
});

test('original owner checkpoints before execution and prevents discovery while running', async () => {
  const { store, locks, rows } = device();
  rows.clear();
  const other = recovery('account', store, locks, async () => assert.fail());
  await recovery('account', store, locks, async (_, mark) => {
    assert.equal(rows.get('one')?.phase, 'queued');
    await mark('rendering');
    await other.refresh();
    assert.equal(jobsSnapshot().length, 0);
    assert.equal(rows.get('one')?.phase, 'rendering');
    await mark('saving');
  }).start(recipe);
  assert.equal(rows.size, 0);
});

test('bridge metadata survives recreation without entering session listings or another scope', async () => {
  const { memoryDb } = await import('../bridge/idb-memory.test-utils.ts');
  const { createStateAPI } = await import('../bridge/state.ts');
  const db = memoryDb().db as unknown as Parameters<typeof createStateAPI>[0];
  const state = createStateAPI(db);
  await state.renderRecipes!.put(recipe);
  const reopened = createStateAPI(db);
  assert.deepEqual(await reopened.list(), []);
  assert.deepEqual(await reopened.renderRecipes!.list('elsewhere'), []);
  assert.deepEqual(await reopened.renderRecipes!.list(recipe.scope), [recipe]);
  await reopened.renderRecipes!.remove(recipe.scope, recipe.id);
  assert.deepEqual(await state.renderRecipes!.list(recipe.scope), []);
});

test('offline Resume keeps a retry available and a successful retry clears the recipe', async () => {
  const { store, locks, rows } = device();
  let attempts = 0;
  const tab = recovery('account', store, locks, async () => {
    if (++attempts === 1) throw new TypeError('offline');
  });
  await tab.refresh();
  await assert.rejects(jobsSnapshot()[0]!.external!.commands.resume!(), /offline/);
  await tab.refresh();
  await jobsSnapshot()[0]!.external!.commands.resume!();
  assert.equal(attempts, 2);
  assert.equal(rows.size, 0);
});

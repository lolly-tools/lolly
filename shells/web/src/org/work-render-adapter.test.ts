// SPDX-License-Identifier: MPL-2.0
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { disclosure, workAdapter } from './work-render-adapter.ts';
import { jobsSnapshot, __resetJobsForTest, startJob } from '../lib/jobs.ts';
import { guardRenderTab } from '../lib/render-tab.ts';

afterEach(__resetJobsForTest);
const spec = { toolId: 'card', format: 'png', inputs: { headline: 'This stays private until confirmed' } };
const info = { instance: 'North', durability: 'ephemeral' as const, retentionDays: 14, delegation: true };
const fact = { id: '123', correlationId: 'abc', toolId: 'card', format: 'png', statusSeq: 4, state: 'running',
  inputRevision: 'rev', renditionRevision: 'style', capabilities: { cancel: true } };
const page = (jobs: unknown[] = []) => Response.json({ ...info, jobs, nextOffset: null });

test('delegation requires permission and never observes failed local jobs', async () => {
  let requests = 0;
  const client = workAdapter(async () => { requests++; return Response.json({ ...info, delegation: false, jobs: [] }); }, () => assert.fail());
  await client.refresh();
  assert.equal(client.offer, undefined);
  startJob({ title: 'local' }).fail('offline');
  await assert.rejects(client.send(spec, info));
  assert.equal(requests, 1);
  const text = disclosure(info, spec).join(' ');
  for (const field of ['North','ephemeral','14','headline','png','Private download','restart']) assert.ok(text.includes(field));
  assert.ok(!text.includes('durable'));
  assert.match(disclosure({ ...info, durability: 'durable' }, spec).join(' '), /durable acceptance/);
});

test('ambiguous upload looks up its key before retry and releases leave warning on durable acceptance', async () => {
  const posts: string[] = [];
  const paths: string[] = [];
  let armed = false;
  const stop = guardRenderTab({ addEventListener() { armed = true; }, removeEventListener() { armed = false; } } as unknown as Window, false, assert.fail);
  const client = workAdapter(async (path, init) => {
    paths.push(path);
    if (init.method === 'POST') {
      assert.ok(armed);
      posts.push(String(init.body));
      if (posts.length === 1) throw new Error('offline');
      return Response.json({ ...info, durability: 'durable', job: { ...fact, correlationId: JSON.parse(posts[0]!).correlationId } });
    }
    if (path.includes('correlationId')) return new Response(null, { status: 404 });
    return page();
  }, () => assert.fail());
  await client.refresh();
  await client.send(spec, client.offer!);
  assert.match(jobsSnapshot()[0]!.external!.summary, /Uploading/);
  assert.ok(armed);
  await client.refresh();
  assert.equal(posts.length, 2);
  assert.equal(posts[0], posts[1]);
  assert.deepEqual(JSON.parse(posts[0]!).request, spec);
  assert.ok(paths.at(-2)?.endsWith('&correlationId=' + JSON.parse(posts[0]!).correlationId));
  assert.equal(armed, false);
  assert.equal(jobsSnapshot().length, 1);
  assert.match(jobsSnapshot()[0]!.external!.badge, /durable/);
  stop();
});

test('lost acknowledgement found by key causes no second upload and stale status cannot regress the job', async () => {
  let correlationId = '';
  let posts = 0;
  let stale = false;
  const client = workAdapter(async (path, init) => {
    if (init.method) {
      posts++;
      correlationId = JSON.parse(String(init.body)).correlationId;
      throw new Error('lost response');
    }
    if (stale) return page([{ ...fact, correlationId, statusSeq: 1, state: 'queued' }]);
    return path.includes('correlationId') ? page([{ ...fact, correlationId }]) : page();
  }, () => assert.fail());
  await client.refresh();
  await client.send(spec, info);
  await client.refresh();
  stale = true;
  await client.refresh();
  assert.equal(posts, 1);
  assert.equal(jobsSnapshot()[0]?.status, 'running');
  client.stop();
  assert.equal(jobsSnapshot().length, 0);
});

test('download rechecks maker permission and keeps href out of snapshots', async () => {
  const result = { href: '/api/v1/renders/123/output/default' };
  const client = workAdapter(async path => {
    assert.ok(!path.includes('output'));
    return page([{ ...fact, state: 'succeeded', result, capabilities: { download: !path.includes('&id=') } }]);
  }, () => assert.fail());
  await client.refresh();
  const commands = jobsSnapshot()[0]!.external!.commands;
  assert.deepEqual(Object.keys(commands), ['download']);
  assert.ok(!JSON.stringify(jobsSnapshot()).includes(result.href));
  await assert.rejects(commands.download!(), /unavailable/);
  assert.deepEqual(jobsSnapshot()[0]!.external!.commands, {});
});

test('maker commands target the advertised job and retry keeps its own server id', async () => {
  const posts: string[] = [];
  const client = workAdapter(async (path, init) => {
    if (init.method === 'POST') {
      posts.push(path);
      if (path.endsWith('retry')) return Response.json({ ...info, job: { ...fact, id: '456', retryOf: '123' } });
      return Response.json({ revoked: true });
    }
    return page([{ ...fact, capabilities: { cancel: true, retry: true, revoke: true } }]);
  }, () => assert.fail());
  await client.refresh();
  const commands = jobsSnapshot()[0]!.external!.commands;
  await commands.cancel!();
  await commands.retry!();
  assert.equal(jobsSnapshot().length, 2);
  await commands.revoke!();
  assert.deepEqual(posts, ['/api/v1/renders/123/cancel', '/api/v1/work-renders?id=123&action=retry', '/api/v1/work-renders?id=123&action=revoke']);
});

test('a changed permission blocks resubmission after a lost request', async () => {
  let sent = 0;
  const client = workAdapter(async (_, init) => {
    if (init.method) { sent++; throw new Error('offline'); }
    return page();
  }, () => assert.fail());
  await client.refresh();
  await client.send(spec, info, async () => { throw new Error('Access revoked'); });
  await client.refresh();
  assert.equal(sent, 1);
  assert.equal(jobsSnapshot()[0]?.status, 'failed');
});

const ready = { ...fact, state: 'succeeded', result: { href: '/api/v1/renders/123/output/default' },
  capabilities: { revoke: true, download: true } };

for (const missing of ['404', 'empty']) {
  test('revoke clears a removed job on ' + missing, async () => {
    let revoked = false;
    const client = workAdapter(async (_, init) => {
      if (init.method) { revoked = true; return new Response(null, { status: 204 }); }
      if (!revoked) return page([ready]);
      return missing === '404' ? new Response(null, { status: 404 }) : page();
    }, () => assert.fail());
    await client.refresh();
    await jobsSnapshot()[0]!.external!.commands.revoke!();
    assert.equal(jobsSnapshot().length, 0);
  });
}

test('revoke preserves a newer unavailable status across stale lookup and refresh', async () => {
  let revoked = false;
  const client = workAdapter(async (_, init) => {
    if (init.method) {
      revoked = true;
      await client.refresh();
      revoked = false;
      return Response.json({ revoked: true });
    }
    return page([revoked ? { ...ready, statusSeq: 5, result: null, capabilities: {} } : ready]);
  }, () => assert.fail());
  await client.refresh();
  await jobsSnapshot()[0]!.external!.commands.revoke!();
  await client.refresh();
  assert.match(jobsSnapshot()[0]!.external!.summary, /Output unavailable/);
  assert.deepEqual(jobsSnapshot()[0]!.external!.commands, {});
});

test('defaults are disclosed and download names exclude path and control characters', async () => {
  assert.match(disclosure(info, { ...spec, inputs: {} }).join(' '), /card · defaults/);
  let filename = '';
  const client = workAdapter(async path => path === ready.result.href ? new Response('bytes')
    : page([{ ...ready, toolId: '../card\\name', format: 'p/ng\n' }]), (_, name) => { filename = name; });
  await client.refresh();
  await jobsSnapshot()[0]!.external!.commands.download!();
  assert.equal(filename, '_card_name.png');
});

test('revoke keeps the job when lookup reports a null result and ignores replay', async () => {
  let revoked = false;
  const client = workAdapter(async (_, init) => {
    if (init.method) { revoked = true; return new Response(null, { status: 204 }); }
    return page([revoked ? { ...ready, statusSeq: 5, result: null, capabilities: {} } : ready]);
  }, () => assert.fail());
  await client.refresh();
  await jobsSnapshot()[0]!.external!.commands.revoke!();
  revoked = false;
  await client.refresh();
  assert.match(jobsSnapshot()[0]!.external!.summary, /Output unavailable/);
  assert.deepEqual(jobsSnapshot()[0]!.external!.commands, {});
});

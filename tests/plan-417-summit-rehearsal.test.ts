// SPDX-License-Identifier: MPL-2.0
import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  applySourceChange, createLinkedStory, isPhoneStoryAdaptation, planSourceChange, setDestinationOverride,
} from '../engine/src/index.ts';
import type { ToolManifest } from '../engine/src/loader.ts';
import { readiness } from '../engine/src/production/readiness.ts';
import { createFsStateAPI, type StateFs } from '../shells/tauri-shared/bridge-overrides/state-fs.ts';
import { __resetJobsForTest, captureData, jobsSnapshot, runJob, saveJob, startJob, trackDelivery } from '../shells/web/src/lib/jobs.ts';
import { DeliveryResult } from '../shells/web/src/lib/delivery-result.ts';
import { recovery, type Recipe } from '../shells/web/src/lib/render-recovery.ts';
import { creativeHistory, type HistoryEdge } from '../shells/web/src/lib/creative-history.ts';

const partners = ['Summit North', 'Summit Northern'];
const member = { id: 'guest-a', programmes: ['north', 'south'] };
const roles = { staff: 'Ana', guest: member.id, reviewer: 'Rae', support: 'Jo', delegatedAdmin: 'Kai', operator: 'Lev' };
const poster = { id: 'poster', title: 'Summit', revision: 'r3', status: 'approved' };
const registration = { toolId: 'qr-code', url: 'https://summit.invalid/register' };
const motion = { id: 'story', format: 'mp4' };
const arabic = 'مرحباً بكم في مؤتمر التصميم المشترك مع شركائنا في القاعة الرئيسية يوم الجمعة الساعة ١٢ ظهراً';
const denied = 'private/portrait';
const phoneOptions = { url: 'https://summit.invalid/', pretendToBeVisual: true };
const dom = new JSDOM('<main></main>', phoneOptions);
const win = dom.window;
Object.assign(globalThis, { window: win, document: win.document, location: win.location, HTMLElement: win.HTMLElement,
  Element: win.Element, sessionStorage: win.sessionStorage, localStorage: win.localStorage });
const turn = () => new Promise<void>(resolve => setImmediate(resolve));
function barrier() {
  let resolve!: () => void;
  const promise = new Promise<void>(done => { resolve = done; });
  return { promise, resolve };
}
afterEach(__resetJobsForTest);
after(() => win.close());

test('clean start, native named task and private room take distinct paths through login and return', async t => {
  const { arrivalIntent, ceremonyParams, prepareArrival, taskVisit } = await import('../shells/web/src/lib/arrival-intent.ts');
  const { mobileArrival, takeMobileEvents } = await import('../shells/web/src/lib/mobile-arrival.ts');
  const { loginHref } = await import('../shells/web/src/org/team-link-shared.ts');
  const { mountRequest } = await import('../shells/web/src/org/task-arrival.ts');
  prepareArrival(window);
  assert.equal(taskVisit(), false);
  assert.equal(arrivalIntent('#/'), null);
  const hash = await mobileArrival(window, async () => [
    { kind: 'file', value: 'later' }, { kind: 'deepLink', value: 'lolly://task/poster' },
  ]);
  assert.equal(hash, '#/task/poster');
  assert.deepEqual(takeMobileEvents(), [{ kind: 'file', value: 'later' }]);
  win.history.replaceState(null, '', hash);
  prepareArrival(window);
  assert.equal(taskVisit(), true);
  const view = document.querySelector('main') as HTMLElement & { _cleanup?: () => void };
  const task = { kind: 'partner', organisation: partners[0], title: poster.title, purpose: 'Update contact',
    subject: member.id, recipient: roles.reviewer, action: 'review', workspace: member.programmes[0], object: poster.id,
    revision: 3, artwork: 'data:image/png;base64,AAAA', fields: [{ id: 'contact', label: 'Contact', editable: true, value: '' }] };
  let reads = 0;
  t.mock.method(globalThis, 'fetch', async () => { reads++; return Response.json(task); });
  const open = async () => {
    view._cleanup?.();
    prepareArrival(window);
    await mountRequest(view, poster.id);
  };
  await open();
  const contact = () => view.querySelector('input')!;
  contact().value = 'Private draft';
  contact().dispatchEvent(new win.Event('input'));
  await open();
  assert.equal(contact().value, 'Private draft');
  win.dispatchEvent(new win.Event('pagehide'));
  assert.equal(view.childElementCount, 0);
  task.workspace = member.programmes[1];
  task.organisation = partners[1];
  const ready = barrier();
  const observer = new win.MutationObserver(() => {
    if (!view.textContent?.includes('Checking access')) ready.resolve();
  });
  observer.observe(view, { childList: true, subtree: true });
  win.dispatchEvent(new win.Event('pageshow'));
  await ready.promise;
  observer.disconnect();
  assert.equal(reads, 3);
  assert.equal(contact().value, '');
  view._cleanup?.();

  const room = new JSDOM('', { url: 'https://summit.invalid/#/join?inv=opaque%2Bsecret&returnTo=wrong' });
  const phone = room.window as unknown as Window;
  prepareArrival(phone);
  const back = '/' + phone.location.hash;
  assert.equal(arrivalIntent(phone.location.hash), 'room');
  assert.doesNotMatch(back + loginHref('/login', back), /opaque|secret|wrong/);
  prepareArrival(phone);
  assert.equal(new URLSearchParams(ceremonyParams(phone, '#/join', back.split('?')[1]!)).get('inv'), 'opaque+secret');
  room.window.close();
});

test('warm baked, stored and rendered posters keep focus and the visible route until decode', async () => {
  const { cardMarkup } = await import('../shells/web/src/views/gallery-tiles.ts');
  const { galleryPreviewLooks } = await import('../shells/web/src/lib/gallery-preview.ts');
  const { loadGalleryLook, placeBakedCover, readStoredLook } = await import('../shells/web/src/views/gallery-look-loader.ts');
  const { reconcileSlides } = await import('../shells/web/src/views/gallery-poster.ts');
  const { objectUrlFor, srcStillLive } = await import('../shells/web/src/lib/preview-urls.ts');
  const { setPreviewPrincipal } = await import('../shells/web/src/lib/preview-scope.ts');
  const tool = { id: poster.id, name: poster.title, version: '1', formats: ['svg'], templates: [
    { id: 'night', name: 'Night', galleryTheme: 'dark' as const },
    { id: 'day', name: 'Day', galleryTheme: 'light' as const }, { id: 'plain', name: 'Plain' },
  ] };
  function make(dark: boolean) {
    const root = document.createElement('div');
    root.innerHTML = cardMarkup({ ...tool, examples: galleryPreviewLooks(tool) }, undefined, [], dark);
    return root.querySelector<HTMLElement>('.gcar')!;
  }
  for (const kind of ['baked', 'stored', 'rendered']) {
    const car = make(false);
    document.body.append(car);
    const slide = car.querySelector<HTMLElement>('.gcar-slide')!;
    const src = objectUrlFor(kind, new Blob([poster.title]));
    win.HTMLImageElement.prototype.decode = async () => {};
    if (kind === 'baked') {
      placeBakedCover(car, slide, src, Promise.resolve('#day'), assert.fail);
      slide.querySelector('img')!.dispatchEvent(new win.Event('load'));
      await turn();
    } else if (kind === 'stored') {
      assert.ok(await readStoredLook(car, slide, async () => src, async () => '#day'));
    } else await loadGalleryLook(car, slide, async () => ({ thumb: src, href: '#day' }));
    const dot = car.querySelector('button')!;
    dot.focus();
    const check = (index: string, href: string, image: string) => {
      assert.ok(slide.classList.contains('is-loaded'));
      assert.equal(slide.dataset.exIndex, index);
      assert.equal(slide.querySelector('a')!.hash, href);
      assert.equal(slide.querySelector('img')!.src, image);
      assert.equal(document.activeElement, dot);
    };
    reconcileSlides(car, make(true));
    const gate = barrier();
    win.HTMLImageElement.prototype.decode = () => gate.promise;
    const next = objectUrlFor(kind + '-dark', new Blob([poster.title]));
    const loading = loadGalleryLook(car, slide, async () => ({ thumb: next, href: '#night' }));
    await turn();
    check('1', '#day', src);
    gate.resolve();
    await loading;
    check('0', '#night', next);
    assert.ok(srcStillLive(next));
    setPreviewPrincipal(kind);
    assert.equal(srcStillLive(next), false);
    car.remove();
  }
});

test('render now, queue video and twelve stills, retry only the denied save from frozen bytes', async () => {
  const { startBatchJob, runBatchChild, releaseBatchJob } = await import('../shells/web/src/lib/batch-job.ts');
  const capture = { revision: poster.revision, settings: { format: 'png' }, destination: 'download' };
  const single = await runJob({ title: registration.toolId, schedule: 'render_now', capture }, () => new Blob([registration.url]));
  assert.equal(await single!.text(), registration.url);
  const source = { ...poster };
  const frozen = captureData(source);
  const gate = barrier();
  const started = barrier();
  let active = 0, peak = 0;
  const rendered: string[] = [];
  async function draw(id: string) {
    peak = Math.max(peak, ++active);
    rendered.push(id);
    if (id === motion.id) { started.resolve(); await gate.promise; }
    active--;
    return new Blob([frozen.title]);
  }
  const video = runJob({ title: motion.id, schedule: 'add_to_queue', capture: { ...capture, settings: motion } }, () => draw(motion.id));
  await started.promise;
  const group = startBatchJob('Summit', { coordinator: true, capture });
  const files = new Map<string, Blob>();
  const batch = (async () => {
    for (let i = 1; i <= 12; i++) {
      const id = String(i);
      files.set(id, await runBatchChild(group, { ...capture, groupId: group.id, childId: id }, () => draw(id), 'add_to_queue'));
    }
    group.finish();
    releaseBatchJob(group);
  })();
  source.title = 'New venue';
  await turn();
  assert.deepEqual(rendered, [motion.id]);
  gate.resolve();
  await Promise.all([video, batch]);
  assert.equal(peak, 1);
  assert.equal(files.size, 12);
  let writes = 0;
  const file = { blob: files.get('7')!, label: 'Poster 7', filename: '7.png' };
  const delivery = new DeliveryResult(file, async () => 'requested', async () => {
    if (++writes === 1) throw new DOMException('Denied', 'NotAllowedError');
    return 'saved';
  });
  const save = startJob({ title: file.label, capture });
  await delivery.retry();
  trackDelivery(save, delivery);
  save.finish();
  const receipt = () => jobsSnapshot().find(j => j.id === save.id)!;
  saveJob(save.id);
  await turn();
  assert.equal(receipt().phase, 'waiting_for_you');
  saveJob(save.id);
  await turn();
  assert.equal(receipt().phase, 'saved');
  assert.equal(writes, 2);
  assert.equal(rendered.length, 13);
  assert.ok(delivery.file);
  assert.equal(await delivery.file.blob.text(), poster.title);
  assert.equal(receipt().capture?.revision, frozen.revision);
});

test('tab reload reports an unsaved batch once without inventing a resume action', async () => {
  const { guardRenderTab } = await import('../shells/web/src/lib/render-tab.ts');
  const { recordInterruption } = await import('../shells/web/src/lib/jobs.ts');
  const report = () => recordInterruption('Interrupted render', 'Stopped');
  const close = guardRenderTab(window, false, report);
  startJob({ title: poster.title });
  assert.equal(window.dispatchEvent(new win.Event('beforeunload', { cancelable: true })), false);
  close();
  __resetJobsForTest();
  guardRenderTab(window, true, report)();
  guardRenderTab(window, true, report)();
  assert.deepEqual(jobsSnapshot().map(j => [j.phase, j.actions]), [['interrupted', []]]);
});

test('new webview reads scoped Tauri recipes without resuming or promising a save checkpoint', async () => {
  const disk = new Map<string, string>();
  const fs: StateFs = {
    exists: async path => path === 'saved-state' || disk.has(path),
    mkdirRecursive: async () => {},
    readDirNames: async dir => [...disk.keys()].filter(k => k.startsWith(dir + '/')).map(k => k.slice(dir.length + 1)),
    readTextFile: async path => disk.get(path)!,
    writeTextFile: async () => assert.fail('expected atomic write'),
    writeDocumentAtomic: async (path, text) => { disk.set(path, text); },
    remove: async path => { disk.delete(path); },
  };
  const row: Recipe = { scope: member.id, slot: poster.id, id: '../one', groupId: 'summit', toolId: poster.id,
    revision: poster.revision, settings: { format: 'png' }, destination: 'download', phase: 'rendering', timestamp: 1 };
  const first = createFsStateAPI(fs).renderRecipes!;
  await first.put(row);
  await first.put({ ...row, phase: 'saving', id: 'two' });
  await first.put({ ...row, scope: roles.staff });
  assert.ok([...disk.keys()].every(name => /^saved-state\/render-[a-f0-9]{64}\.recipe$/.test(name)));
  const reopened = createFsStateAPI(fs);
  assert.deepEqual(await reopened.list(), []);
  const store = reopened.renderRecipes!;
  const locks = { query: async () => ({ held: [] }),
    request: async (_: string, _opts: object, claim: (lock: object) => Promise<void>) => claim({}) } as unknown as LockManager;
  const runs: string[] = [];
  const client = recovery(member.id, store, locks, async recipe => { runs.push(recipe.revision); });
  await client.refresh();
  assert.deepEqual(runs, []);
  const jobs = jobsSnapshot();
  assert.equal(jobs.length, 2);
  assert.ok(jobs.every(j => j.phase === 'interrupted' && j.status === 'failed' && !j.result));
  const expired = jobs.find(j => j.id.endsWith(':two'))!;
  assert.match(expired.external!.summary, /expired/);
  assert.equal(expired.external!.commands.resume, undefined);
  await jobs.find(j => j !== expired)!.external!.commands.resume!();
  assert.deepEqual(runs, [poster.revision]);
  assert.equal((await store.list(member.id)).length, 1);
  assert.equal((await store.list(roles.staff)).length, 1);
  client.stop();
  await reopened._clearAll!();
  assert.deepEqual(await store.list(roles.staff), []);
});

test('Work delegation requires capability and reconciles ambiguous acceptance by correlation id', async () => {
  const { workAdapter } = await import('../shells/web/src/org/work-render-adapter.ts');
  const info = { instance: 'Summit', durability: 'durable' as const, retentionDays: 7, delegation: false };
  const spec = { toolId: registration.toolId, format: 'png', inputs: { url: registration.url } };
  let key = '', posts = 0;
  const client = workAdapter(async (path, init) => {
    if (init.method === 'POST') {
      posts++;
      key = JSON.parse(String(init.body)).correlationId;
      throw new Error('Lost acknowledgement');
    }
    const jobs = key && path.endsWith('correlationId=' + key) ? [{ ...spec, id: 'one', correlationId: key,
      statusSeq: 2, state: 'running', inputRevision: poster.revision, renditionRevision: '1', capabilities: {} }] : [];
    return Response.json({ ...info, jobs, nextOffset: null });
  }, () => assert.fail());
  await client.refresh();
  assert.equal(client.offer, undefined);
  await assert.rejects(client.send(spec, { ...info, delegation: true }));
  assert.equal(posts, 0);
  info.delegation = true;
  await client.refresh();
  await client.send(spec, client.offer!);
  await client.refresh();
  assert.equal(posts, 1);
  assert.equal(jobsSnapshot().length, 1);
  assert.match(jobsSnapshot()[0]!.external!.badge, /durable/);
  client.stop();
});

test('saved setup to guided submission, missing proof replacement and stale approval refusal', async t => {
  const { setupFor } = await import('../shells/web/src/lib/repeat-production.ts');
  const { setupToGuidedDraft } = await import('../shells/web/src/lib/setup-to-guided.ts');
  const { recipientForm } = await import('../shells/web/src/components/guided-recipient.ts');
  const { decideApproval, fetchApprovalFile, rowFromBody } = await import('../shells/web/src/org/approval-work.ts');
  const { artifactChecksum } = await import('../shells/web/src/org/approval-artifact.ts');
  const manifest = { id: poster.id, name: poster.title, version: '1.0.0', render: { width: 800, height: 600, formats: ['png'] },
    inputs: [{ id: 'contact', type: 'text', default: 'Desk' }, { id: 'portrait', type: 'asset', assetType: 'image', sharePrivacy: 'personal' },
      { id: 'tone', type: 'color' }] } as ToolManifest;
  const setup = setupFor(poster.title, manifest, poster.revision, { format: 'png', dpi: 300, unit: 'px' },
    { tone: '#abcdef', portrait: { id: denied } }, new Set(['tone']));
  const draft = setupToGuidedDraft(setup, manifest, { expectedDigest: poster.revision });
  assert.deepEqual(draft.fixedSettings, { tone: '#abcdef' });
  assert.deepEqual(draft.fields.map(f => f.id), ['contact']);
  let submitted: Record<string, string> | undefined;
  const form = recipientForm({ fields: draft.fields, requester: roles.staff, recipient: roles.reviewer, expiresAt: 4102444800000 },
    { submit: async fields => { submitted = fields; } });
  assert.ok(!form.outerHTML.includes(denied));
  const input = form.querySelector('input')!;
  input.value = partners[0]!;
  input.dispatchEvent(new win.Event('input'));
  form.dispatchEvent(new win.Event('submit', { cancelable: true }));
  assert.deepEqual(submitted, { contact: partners[0] });

  const proof = new Blob([JSON.stringify(submitted)]);
  const row = rowFromBody({ id: 'proof', state: 'in_review', relation: 'inbox', title: poster.title,
    exportReview: { fingerprint: 'r4', artifactUrl: '/api/v1/approvals/proof/artifact', sha256: await artifactChecksum(proof) } })!;
  let missing = true;
  let decision: unknown;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/act')) {
      decision = JSON.parse(String(init.body));
      return Response.json({ error: { code: 'ARTIFACT_SUBJECT_CHANGED' } }, { status: 409 });
    }
    return missing ? new Response(null, { status: 404 }) : new Response(proof, { headers: { 'x-lolly-review-token': 'review-r4' } });
  });
  await assert.rejects(fetchApprovalFile(row), { status: 404 });
  missing = false;
  const replacement = await fetchApprovalFile(row);
  assert.equal(replacement.checked, true);
  await assert.rejects(decideApproval(row, 'approve', '', replacement.token), { code: 'ARTIFACT_SUBJECT_CHANGED' });
  assert.deepEqual(decision, { action: 'approve', artifactFingerprint: 'r4', reviewToken: 'review-r4' });
});

test('venue propagation holds published data and preserves a local story caption', () => {
  const event = { eventId: 'summit', language: 'en', title: poster.title, caption: 'Register', venue: 'Hall A',
    revisionTimestampIso: '2026-12-01T00:00:00Z', url: registration.url,
    zonedDates: { start: '2026-12-12T12:00', end: '2026-12-12T14:00', timeZone: 'Australia/Brisbane' } };
  const linked = createLinkedStory(event, [
    { id: poster.id, medium: 'print' }, { id: motion.id, medium: 'phone-story' }, { id: 'invite', medium: 'calendar' },
    { id: 'slides', medium: 'slides' }, { id: 'web', medium: 'web' }, { id: 'schema', medium: 'data', delivery: { status: 'published' } },
  ]);
  const story = setDestinationOverride(linked, motion.id, 'caption', arabic, { actor: roles.staff });
  const change = { venue: 'Hall B' };
  const plan = planSourceChange(story, change);
  assert.deepEqual(plan.changedFields, ['venue']);
  assert.deepEqual(plan.invalidatedIds.sort(), ['invite', 'poster', 'slides', 'story', 'web']);
  const updated = applySourceChange(story, change).story;
  const phone = updated.destinations.find(d => d.id === motion.id)!.adaptation;
  assert.ok(isPhoneStoryAdaptation(phone));
  assert.equal(phone.fields.caption, arabic);
  for (const dest of updated.destinations) {
    if (dest.id === 'schema') {
      assert.deepEqual(dest.adaptation, story.destinations.find(d => d.id === dest.id)!.adaptation);
      assert.equal(dest.delivery.candidateRevisions?.length, 1);
    } else assert.match(JSON.stringify(dest.adaptation), /Hall B/);
  }
});

test('production checks distinguish missing fonts, RTL and an accessible alternative', () => {
  const title = { id: 'title', kind: 'text', role: 'title', text: arabic };
  const qr = { id: registration.toolId, kind: 'image' };
  const report = readiness({ revision: poster.revision, target: 'document', boxes: [title, qr],
    observations: [{ rule: 'fonts', objectId: title.id, pass: false, evidence: 'Summit Sans unavailable' }] });
  for (const rule of ['fonts', 'RTL heading', 'alternative text']) assert.ok(report.machine.some(f => f.rule === rule));
  const fixed = readiness({ revision: 'r4', target: 'document', boxes: [
    { ...title, textDirection: 'rtl' }, { ...qr, alt: 'Register at ' + registration.url },
  ] });
  for (const rule of ['RTL heading', 'alternative text']) assert.ok(fixed.passed.some(f => f.startsWith(rule + ' / ')));
});

test('creative history follows the guest edit and removes restricted lineage on role change', () => {
  const project = 'summit';
  const source: HistoryEdge = { project, revision: poster.revision, action: 'source', scope: 'project', assertion: 'creator-statement' };
  const edit: HistoryEdge = { project, revision: 'r4', origin: { project, revision: source.revision }, action: 'edited',
    scope: 'project', actor: { kind: 'guest', name: roles.guest }, evidence: denied, assertion: 'creator-statement' };
  let viewer = roles.reviewer;
  const history = creativeHistory([source, edit], edge => viewer === roles.reviewer ? { actor: true, evidence: true } : edge === source ? {} : false);
  assert.equal(history.derived(source)[0]?.actor?.name, member.id);
  assert.equal(history.revision(edit.origin!)[0]?.revision, poster.revision);
  for (viewer of [roles.support, roles.delegatedAdmin, roles.operator]) {
    assert.deepEqual(history.derived(source), []);
    assert.equal(history.project(project).total, 1);
    assert.doesNotMatch(JSON.stringify(history.project(project)), /guest-a|portrait|r4/);
  }
});

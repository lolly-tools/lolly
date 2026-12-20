// SPDX-License-Identifier: MPL-2.0
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { WebStateAPI } from '../bridge/state.ts';
import type { BatchFile } from '../pro/batch.ts';
import type { workAdapter } from '../org/work-render-adapter.ts';
import { currentAccountScope, currentAccountScopeKey, canAccessProjectSession, onAccountScopeChange } from './account-scope.ts';
import { getInstanceBase, instanceFetch, instancePath } from './instance.ts';
import { catalogRefused } from './catalog-access.ts';
import { onPreviewReset, previewSessionMatches } from './preview-scope.ts';
import { exportAffordance, getExportPolicy } from './export-policy.ts';
import { digest, recovery, UnrecoverableSourceError, type Recipe } from './render-recovery.ts';
import { startBatchJob, releaseBatchJob } from './batch-job.ts';
import { DeliveryResult } from './delivery-result.ts';
import { deliverFile, chooseLocationDeliver } from './deliver-file.ts';
import { cancelJob, dismissJob, jobDelivery, jobPhase, trackDelivery } from './jobs.ts';

function identity() { return JSON.stringify([currentAccountScopeKey(), getInstanceBase()]); }
type Context = {
  jobIds: Set<string>;
  closeChoice?: () => void;
  identity: string;
  scope: string;
  local?: ReturnType<typeof recovery>;
  work?: ReturnType<typeof workAdapter>;
};
let active: Context | undefined;
let generation = 0;
function check(ctx: Context) {
  if (ctx !== active || ctx.identity !== identity()) throw new Error('Workspace changed.');
}

async function source(host: HostV1, slot: string, ctx: Context, expected?: Recipe) {
  check(ctx);
  const state = host.state as WebStateAPI;
  const data = await state.load(slot);
  const entry = (await state.list()).find(item => item.slot === slot);
  check(ctx);
  if (!entry || !data?.__toolId || data.__batch || !canAccessProjectSession(entry.accountScope)) {
    throw new UnrecoverableSourceError('Saved session missing or access revoked.');
  }
  const toolId = data.__toolId;
  const { getTool, chooseFormat, isExportable } = await import('../pro/render-export.ts');
  const { rowFromToolSession } = await import('../pro/folder-rows.ts');
  const row = rowFromToolSession(data);
  const { manifest } = await getTool(toolId, row.artifactDigest);
  const format = chooseFormat(manifest, row.format);
  const policy = getExportPolicy();
  if (!isExportable(manifest) || exportAffordance(policy, toolId) !== 'download' || policy?.formatsFor(toolId)?.includes(format) === false) {
    throw new UnrecoverableSourceError('Export permission unavailable.');
  }
  const revision = await digest([data, manifest.version]);
  if (expected && (revision !== expected.revision || expected.scope !== ctx.scope || toolId !== expected.toolId || format !== expected.settings.format)) {
    throw new UnrecoverableSourceError('The saved revision changed. Render the current session from Projects.');
  }
  check(ctx);
  return { data, row, manifest, toolId, format, revision };
}

async function execute(host: HostV1, ctx: Context, recipe: Recipe, mark: (phase: Recipe['phase']) => Promise<void>,
  title = recipe.toolId, onBatchRendered?: (files: BatchFile[]) => void) {
  check(ctx);
  const job = startBatchJob(title, { capture: {
    revision: recipe.revision, destination: recipe.destination, settings: recipe.settings, groupId: recipe.groupId,
  } });
  let retained: Promise<void> | undefined;
  ctx.jobIds.add(job.id);
  try {
    await job.started;
    if (job.cancelled) return;
    await mark('rendering');
    jobPhase(job, 'rendering');

    const validate = async () => {
      const { manifest, row } = await source(host, recipe.slot, ctx, recipe);
      for (const input of manifest.inputs ?? []) {
        const value = row.values[input.id];
        if (input.type !== 'asset' || !value) continue;
        const id = typeof value === 'string' ? value : (value as { id?: string }).id;
        if (!id || !await host.assets.get(id)) throw new UnrecoverableSourceError('A source asset is missing or inaccessible.');
      }
      check(ctx);
      if (job.cancelled) throw new Error('Cancelled.');
      return manifest.version;
    };
    await validate();
    const { renderSessionToFile } = await import('../pro/folder-export.ts');
    await renderSessionToFile(host, recipe.slot, { job, onBatchRendered,
      async validateSource(data) {
        if (await digest([data, await validate()]) !== recipe.revision) throw new UnrecoverableSourceError('Saved revision changed.');
        check(ctx);
      },
      async deliver(blob, filename) {
        await validate();
        await mark('saving');
        check(ctx);
        if (job.cancelled) throw new Error('Cancelled.');
        const permitted = () => active === ctx && ctx.identity === identity() &&
          exportAffordance(getExportPolicy(), recipe.toolId) === 'download' &&
          getExportPolicy()?.formatsFor(recipe.toolId)?.includes(recipe.settings.format) !== false;
        const output = new DeliveryResult({ blob, filename, label: filename, permitted },
          (bytes, name) => deliverFile(host, bytes, name), chooseLocationDeliver(host));
        trackDelivery(job, output);
        await output.retry();
        if (!permitted() || job.cancelled) {
          output.dispose();
          throw new Error('Access changed during delivery.');
        }
        // Keep the lease while this tab owns unconfirmed bytes. Release the
        // heavy slot as soon as the first delivery attempt settles.
        if (!output.disposed && output.state !== 'saved') {
          retained = new Promise<void>(resolve => {
            const stop = output.subscribe(result => {
              if (result.state === 'saved') { stop(); resolve(); }
            }, resolve);
          });
        }
      },
    });
    job.finish();
  } catch (error) {
    if (!job.cancelled) {
      job.fail(error);
      dismissJob(job.id);
      throw error;
    }
  } finally {
    releaseBatchJob(job);
    await retained;
  }
}

function download(blob: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

function disconnect() {
  generation++;
  const previous = active;
  active = undefined;
  previous?.closeChoice?.();
  for (const job of previous?.jobIds ?? []) {
    jobDelivery(job)?.dispose();
    dismissJob(job);
    cancelJob(job);
  }
  previous?.local?.stop();
  previous?.work?.stop();
}

async function connect(host: HostV1) {
  disconnect();
  const epoch = generation;
  const account = currentAccountScope();
  if (catalogRefused() || (account.kind !== 'guest' && !previewSessionMatches(getInstanceBase(), account.subject ?? ''))) return;
  if (account.kind === 'member' && (!account.subject || account.instance !== (getInstanceBase() || 'same-origin'))) return;
  const id = identity();
  const ctx: Context = { jobIds: new Set(), identity: id, scope: await digest(id) };
  if (epoch !== generation || identity() !== id) return;
  active = ctx;
  if (account.kind === 'guest') return;
  const store = (host.state as WebStateAPI).renderRecipes;
  if (store && navigator.locks) {
    ctx.local = recovery(ctx.scope, store, navigator.locks, (recipe, mark) => execute(host, ctx, recipe, mark));
    void ctx.local.refresh().catch(console.warn);
  }
  if (account.kind === 'member' && account.subject) {
    const { workAdapter } = await import('../org/work-render-adapter.ts');
    if (active !== ctx) return;
    ctx.work = workAdapter((path, init) => {
      check(ctx);
      return instanceFetch(instancePath(path), init);
    }, download);
    await ctx.work.refresh();
  }
}

export function mountSavedRenders(host: HostV1) {
  const reset = () => { void connect(host).catch(console.warn); };
  const refresh = () => {
    void active?.local?.refresh().catch(console.warn);
    void active?.work?.refresh();
  };
  const stopAccount = onAccountScopeChange(reset);
  const stopPreview = onPreviewReset(reset);
  window.addEventListener('online', refresh);
  window.addEventListener('focus', refresh);
  const timer = window.setInterval(() => { if (!document.hidden) refresh(); }, 15000);
  reset();
  return () => {
    window.clearInterval(timer);
    window.removeEventListener('online', refresh);
    window.removeEventListener('focus', refresh);
    stopAccount();
    stopPreview();
    disconnect();
  };
}

export async function renderSaved(host: HostV1, slot: string, title: string, onBatchRendered?: (files: BatchFile[]) => void) {
  if (!active) await connect(host);
  const ctx = active;
  if (!ctx) throw new Error('Saved session unavailable.');
  const { toolId, revision, format, row, manifest } = await source(host, slot, ctx);
  const id = crypto.randomUUID();
  const recipe: Recipe = { id, groupId: id, toolId, revision, slot, settings: { format }, destination: 'download',
    scope: ctx.scope, phase: 'queued', timestamp: Date.now() };
  const inputs = row.values;
  const nativeSize = row.unit === 'px' && (!row.outWidth || row.outWidth === manifest.render.width) &&
    (!row.outHeight || row.outHeight === manifest.render.height);
  const portable = nativeSize && ['png','svg','jpg','jpeg','pdf','webm','mp4'].includes(format) &&
    !manifest.privacy && !row.artifactDigest && !row.profile && !row.bleed && !row.marks &&
    Object.entries(inputs).every(([key, value]) => {
      const field = manifest.inputs?.find(i => i.id === key);
      return field && !field.bindToProfile && field.sharePrivacy !== 'personal' && !['file','asset'].includes(field.type) &&
        !/password|secret|token/i.test(key) && ['string','number','boolean'].includes(typeof value) && !/^(blob|data):/i.test(String(value));
    });
  const offer = ctx.work?.offer;
  if (offer && portable && ctx.work) {
    const { disclosure } = await import('../org/work-render-adapter.ts');
    const { choiceDialog, closeConfirmDialogs } = await import('../components/confirm-dialog.ts');
    const spec = { toolId, format, inputs };
    check(ctx);
    ctx.closeChoice = () => closeConfirmDialogs('work-render');
    const choice = await choiceDialog({ tag: 'work-render', title: 'Where should this render run?', message: 'Render here keeps inputs on this device. Lolly Work receives the following data.',
      items: disclosure(offer, spec), choices: [{ id: 'work', label: 'Use Lolly Work' }, { id: 'local', label: 'Render here', primary: true }] });
    ctx.closeChoice = undefined;
    if (!choice) return;
    check(ctx);
    if (choice === 'work') {
      await source(host, slot, ctx, recipe);
      return ctx.work.send(spec, offer, async () => { await source(host, slot, ctx, recipe); });
    }
  }
  check(ctx);
  if (ctx.local && !manifest.inputs?.some(i => i.type === 'file') && !JSON.stringify(inputs).includes('blob:')) {
    return ctx.local.start(recipe, (r, mark) => execute(host, ctx, r, mark, title, onBatchRendered));
  }
  await execute(host, ctx, recipe, async () => {}, title, onBatchRendered);
}

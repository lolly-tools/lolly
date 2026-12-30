// SPDX-License-Identifier: MPL-2.0
import { tRaw as t } from '../i18n.ts';
import { projectHistoryPanel } from '../components/creative-history.ts';
import { navigateTo } from '../nav.ts';
import { mountJobToast } from '../lib/job-toast.ts';
import { registerOverlay, type OverlayEntry } from '../lib/overlay-back.ts';
import { onPreviewReset } from '../lib/preview-scope.ts';
import { canOpenOutput, openOutput } from '../lib/direct-render.ts';
import { cancelJob, dismissJob, jobsSnapshot, refreshJob, moveQueuedJob, retryJob, setRenderTrayActive, subscribe, type Job, type JobPhase } from '../lib/jobs.ts';
import { isRaster, permitted, selectRenderTray, type RenderRow, type TrayGroup } from '../lib/render-tray-model.ts';

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function label(node: HTMLElement, text: string) {
  if (node.textContent !== text) node.textContent = text;
}

function phaseText(phase: JobPhase) {
  return t(({ preparing: 'Preparing', rendering: 'Rendering', queued: 'Waiting', saving: 'Saving',
    saved: 'Saved', failed: 'Failed', ready_to_save: 'Ready to save', waiting_for_you: 'Needs attention',
    done: 'Ready', cancelled: 'Cancelled', interrupted: 'Interrupted' })[phase]);
}

function summary(group: TrayGroup): string {
  if (group.roots[0]?.external) return group.roots[0].external.summary;
  if (group.expired) return t('Output expired');
  const c = group.counts;
  const job = group.roots[0]!;
  if (group.rows.length === 1 && group.rows[0]?.job === job) return phaseText(job.phase);
  return [
    t('{n} of {total} ready', { n: c.ready, total: c.total }),
    c.attention && t('{n} needs attention', { n: c.attention }),
    c.active && t('{n} rendering', { n: c.active }),
    c.waiting && t('{n} waiting', { n: c.waiting }),
    c.cancelled && t('{n} cancelled', { n: c.cancelled }),
    job.phase === 'saving' && t('Saving'),
  ].filter(Boolean).join(' · ');
}

type Action = [string, () => unknown];
type Report = (message: string) => void;

function button(text: string, fn: () => void) {
  const node = element('button', 'btn btn--sm btn--ghost', text);
  node.type = 'button';
  node.onclick = fn;
  return node;
}

// Keep the actual controls alive across ticks, including the focused button.
function actions(node: HTMLElement, items: Action[], report: Report) {
  const old = new Map(Array.from(node.querySelectorAll('button'), b => [b.textContent, b]));
  for (const [index, [name, run]] of items.entries()) {
    const control = old.get(name) ?? button(name, () => {});
    old.delete(name);
    if (node.children[index] !== control) {
      const focused = document.activeElement === control;
      node.insertBefore(control, node.children[index] ?? null);
      if (focused) control.focus({ preventScroll: true });
    }
    control.onclick = async () => {
      try { await run(); }
      catch (error) { report(error instanceof Error ? error.message : t('Try again.')); }
    };
  }
  for (const b of old.values()) {
    if (document.activeElement === b) node.parentElement?.focus({ preventScroll: true });
    b.remove();
  }
}

function retry(id: string) {
  if (!retryJob(id)) throw new Error(t('Wait for a free place in the queue and try again.'));
}

function makeRow(report: Report) {
  const node = element('li', 'render-row');
  node.tabIndex = -1;
  const image = element('img');
  image.alt = '';
  const body = element('div');
  const title = element('strong');
  const status = element('div');
  const controls = element('div', 'render-controls');
  body.append(title, status);
  node.append(image, body, controls);
  let poster: Blob | undefined;
  function release() {
    if (poster) URL.revokeObjectURL(image.src);
    image.removeAttribute('src');
    poster = undefined;
  }
  function update(row: RenderRow, group: TrayGroup) {
    const output = row.delivery;
    const expired = group.expired || output?.disposed || !permitted(output?.file?.permitted);
    const next = expired ? undefined : row.poster;
    if (poster !== next) {
      release();
      if (next) { image.src = URL.createObjectURL(next); poster = next; }
    }
    image.hidden = !poster;
    label(title, row.title);
    const phase = output?.state === 'saved' ? 'saved' : output?.busy ? 'saving' : row.phase;
    const note = output?.error || row.error || (output?.state === 'requested' ? t('Download requested') : phaseText(phase));
    label(status, expired ? t('Output expired') : note);
    node.dataset.phase = phase;
    const items: Action[] = [];
    if (!expired) {
      if (row.revisionPath && phase !== 'failed' && phase !== 'cancelled') items.push([t('Open revision'), () => {
        if (permitted(group.permitted) && permitted(output?.file?.permitted) && !output?.disposed) navigateTo(row.revisionPath!);
      }]);
      if (output && canOpenOutput() && isRaster(output.file?.blob)) items.push([t('Open'), () => openOutput(output)]);
      if (output && output !== group.output && !output.busy && output.state !== 'saved') {
        items.push([t('Save'), () => output.canSave ? output.save() : output.retry()]);
      }
      if (row.corrected && row.retry && !group.active) items.push([t('Review corrected row'), row.corrected]);
      if (row.makeTool && !group.active) items.push([t('Create a tool from this copy'), row.makeTool]);
      if (row.retry && !group.active) items.push([t('Retry'), row.retry]);
      if (row.job?.actions.includes('retry')) items.push([t('Retry'), () => retry(row.job!.id)]);
    }
    actions(controls, items, report);
  }
  return { node, release, update };
}

/** Large lists use a measured, text-scaled row pitch. Keep a focused
 * offscreen row mounted until focus moves, even after a scrollbar jump. */
function contactSheet(report: Report) {
  const list = element('ol', 'render-list');
  const mounted = new Map<number, ReturnType<typeof makeRow>>();
  let group: TrayGroup;
  let pitch = 112;
  function clear() {
    for (const row of mounted.values()) { row.release(); row.node.remove(); }
    mounted.clear();
  }
  function paint() {
    if (!list.isConnected) return;
    const count = group.rows.length;
    const virtual = count > 30;
    list.classList.toggle('render-virtual', virtual);
    if (!virtual) list.style.removeProperty('--render-tail');
    const sample = list.querySelector<HTMLElement>('.render-row');
    if (virtual && sample) pitch = sample.offsetHeight || pitch;
    const offset = Math.min(list.scrollTop, Math.max(0, count * pitch - list.clientHeight));
    const start = virtual ? Math.max(0, Math.floor(offset / pitch) - 3) : 0;
    const end = virtual ? Math.min(count, start + Math.ceil((list.clientHeight || 480) / pitch) + 7) : count;
    for (const [i, row] of mounted) {
      if (i < count && ((i >= start && i < end) || row.node.contains(document.activeElement))) continue;
      row.release();
      row.node.remove();
      mounted.delete(i);
    }
    for (const [i, row] of mounted) {
      if (i < start || i >= end) row.update(group.rows[i]!, group);
    }
    for (let i = start; i < end; i++) {
      let row = mounted.get(i);
      if (!row) {
        row = makeRow(report);
        row.node.setAttribute('aria-posinset', String(i + 1));
        row.node.dataset.index = String(i);
        const after = Array.from(list.children).find(n => Number(n.getAttribute('data-index')) > i);
        list.insertBefore(row.node, after ?? null);
        mounted.set(i, row);
      }
      if (!virtual) row.node.style.marginBlockStart = '';
      row.node.setAttribute('aria-setsize', String(count));
      row.update(group.rows[i]!, group);
    }
    if (!virtual) return;
    // On first mount there was no row to measure before computing the window.
    if (!sample && mounted.get(start)?.node.offsetHeight) return paint();
    let last = -1;
    for (const child of Array.from(list.children)) {
      const index = Number(child.getAttribute('data-index'));
      mounted.get(index)!.node.style.marginBlockStart = (index - last - 1) * pitch + 'px';
      last = index;
    }
    list.style.setProperty('--render-tail', (count - last - 1) * pitch + 'px');
    if (list.scrollTop !== offset) list.scrollTop = offset;
  }
  list.onscroll = paint;
  list.onkeydown = event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const index = Number((event.target as HTMLElement).closest('li')?.dataset.index);
    const next = index + (event.key === 'ArrowDown' ? 1 : -1);
    if (!group.rows[next]) return;
    event.preventDefault();
    if (!mounted.has(next)) { list.scrollTop = next * pitch; paint(); }
    mounted.get(next)?.node.focus();
  };
  return { list, clear, update(value: TrayGroup) { group = value; paint(); } };
}

async function confirmDiscard() {
  const { confirmDialog } = await import('../components/confirm-dialog.ts');
  return confirmDialog({ title: t('Discard unsaved files?'), message: t('Check your downloads first. Removing these results releases the copies in this tab.'), confirmLabel: t('Discard') });
}

const groupNames = new WeakMap<NonNullable<Job['capture']>, string>();

function groupCard(report: Report, confirm: () => Promise<boolean>) {
  const card = element('section', 'render-group');
  card.tabIndex = -1;
  const title = element('h3');
  const owner = element('small');
  const count = element('div', 'render-count');
  const progress = element('progress');
  const note = element('div', 'render-note');
  const controls = element('div', 'render-controls');
  const sheet = contactSheet(report);
  card.append(title, owner, count, progress, note, controls, sheet.list);
  let history: ReturnType<typeof projectHistoryPanel> | undefined;
  let latest: TrayGroup;
  function update(group: TrayGroup, queue: string[]) {
    latest = group;
    const first = group.rows.find(row => row.history)?.history;
    if (group.expired || !first) {
      history?.panel.remove();
      history = undefined;
    } else if (!history) {
      history = projectHistoryPanel({
        project: first.project,
        records: () => latest.rows.flatMap(row => row.history ?? []),
        access: () => permitted(latest.permitted) ? { evidence: true, actor: true } : false,
        evidence: () => sheet.list,
      });
      card.append(history.panel);
    } else history.refresh();
    const job = group.roots[0]!;
    const index = queue.indexOf(job.id);
    const output = group.output;
    const single = group.rows.length === 1 && group.rows[0]?.job === job;
    const name = groupNames.get(job.capture!) || group.title;
    label(title, name);
    label(owner, job.external?.badge ?? (group.location === 'work' ? t('Lolly Work') : t('This tab · Keep this tab open until you save.')));
    label(count, summary(group));
    progress.hidden = !group.active;
    progress.setAttribute('aria-label', phaseText(job.phase));
    if (single && job.phase === 'rendering' && job.progress && job.progress.total > 0) {
      progress.max = job.progress.total;
      progress.value = job.progress.done;
    } else progress.removeAttribute('value');
    const fallback = group.rows.some(row => row.delivery && !row.job);
    label(note, group.expired ? t('Return to the source to render again.') :
      output?.error || (!single && job.error) || (fallback ? t('No package available. Save each file separately.') :
        output?.state === 'requested' ? t('Download requested. If blocked, save again.') :
        output?.state === 'saved' ? t('Saved') : job.progress?.note && group.active ? job.progress.note : ''));
    const items: Action[] = [];
    if (job.external) {
      const commands = job.external.commands;
      const labels = { resume: t('Resume'), remove: t('Remove'), cancel: t('Cancel'), retry: t('Retry'), download: t('Download'), revoke: t('Revoke') };
      for (const key of Object.keys(commands) as Array<keyof typeof commands>) {
        if (commands[key]) items.push([labels[key], commands[key]]);
      }
      actions(controls, items, report);
      sheet.list.hidden = true;
      return;
    }
    if (job.actions.includes('save') && output) items.push([t('Save ready'), () => output.canSave ? output.save() : output.retry()]);
    if (group.retryFailed) items.push([t('Retry failed'), group.retryFailed]);
    else if (!single && !group.active && !group.expired) {
      const failed = group.rows.filter(r => r.job?.actions.includes('retry'));
      if (failed.length) items.push([t('Retry failed'), () => { for (const row of failed) retry(row.job!.id); }]);
    }
    const cancellable = group.roots.filter(j => j.actions.includes('cancel'));
    if (cancellable.length) items.push([t('Cancel remaining'), () => { for (const j of cancellable) cancelJob(j.id); }]);
    if (output?.receipt?.reveal) items.push([t('Show in folder'), output.receipt.reveal]);
    if (group.repeat) items.push([t('Repeat last settings'), group.repeat]);
    if (queue[index - 1]) items.push([t('Up'), () => moveQueuedJob(job.id, queue[index - 1]!)]);
    if (index >= 0 && queue[index + 1]) items.push([t('Down'), () => moveQueuedJob(job.id, queue[index + 1]!)]);
    card.draggable = index >= 0;
    card.ondragstart = e => e.dataTransfer?.setData('application/x-lolly-job', job.id);
    card.ondragover = e => { if (index >= 0) e.preventDefault(); };
    card.ondrop = e => {
      e.preventDefault();
      const id = e.dataTransfer?.getData('application/x-lolly-job');
      if (id && queue.includes(id)) moveQueuedJob(id, job.id);
    };
    if (!single && !group.expired) items.push([t('Rename group'), async () => {
      const { promptDialog } = await import('../components/confirm-dialog.ts');
      const entered = await promptDialog({ title: t('Group name'), message: t('Name this run in the tray.'), value: name });
      if (entered?.trim()) { groupNames.set(job.capture!, entered.trim()); refreshJob(job.id); }
    }]);
    if (!group.active) items.push([t('Remove'), async () => {
      if (group.unsaved && !await confirm()) return;
      const current = selectRenderTray(jobsSnapshot()).groups.find(g => g.id === group.id);
      if (!current || current.active || current.output?.busy) return;
      for (const root of group.roots) dismissJob(root.id);
      output?.dispose();
      for (const row of group.rows) row.delivery?.dispose();
    }]);
    actions(controls, items, report);
    sheet.update(group);
  }
  return { card, update, clear: sheet.clear };
}

function compact(groups: TrayGroup[], queue: string[]) {
  const head = groups.find(g => g.active && g.roots[0]?.phase !== 'queued') ?? groups.find(g => g.active) ?? groups.at(-1)!;
  const job = head.roots[0]!;
  const title = groupNames.get(job.capture!) || head.title;
  const name = job.phase === 'rendering' && job.capture?.destination === 'download'
    ? t('Rendering {name}', { name: title }) : title;
  const waiting = queue.filter(id => id !== job.id).length;
  if (head.active && waiting) return t('{name} · {n} waiting', { name, n: waiting });
  if (!job.external && job.phase === 'rendering' && head.rows[0]?.job === job) return name;
  return [name, summary(head)].join(' · ');
}

export function mountRenderTray(confirm = confirmDiscard) {
  let confirming = false;
  async function confirmOnce() {
    if (confirming) return false;
    confirming = true;
    try { return await confirm(); }
    finally { confirming = false; }
  }
  const root = element('div', 'render-tray');
  const panel = element('aside', 'render-sheet');
  panel.id = 'render-sheet';
  panel.setAttribute('aria-label', t('Renders'));
  const toggle = button('', () => show(!!panel.hidden));
  toggle.className = 'btn render-toggle';
  toggle.setAttribute('aria-controls', panel.id);
  toggle.setAttribute('aria-expanded', 'false');
  const close = button(t('Close'), () => show(false));
  const header = element('header');
  header.append(element('h2', '', t('Renders')), close);
  const body = element('div', 'render-groups');
  const live = element('span', 'sr-only');
  live.setAttribute('aria-live', 'polite');
  live.setAttribute('aria-atomic', 'true');
  const message = element('div', 'render-note');
  const report = (s: string) => { label(message, s); label(live, s); };
  panel.append(header, message, body);
  panel.hidden = true;
  root.append(toggle, panel, live);
  document.body.append(root);
  const cards = new Map<string, ReturnType<typeof groupCard>>();
  const milestones = new Map<string, string>();
  let overlay: OverlayEntry | undefined;
  function release() {
    for (const card of cards.values()) card.clear();
    cards.clear();
    body.replaceChildren();
  }
  function show(open: boolean, restoreFocus = true) {
    panel.hidden = !open;
    toggle.hidden = open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      const dismiss = (restore: boolean) => { overlay?.disown(); show(false, restore); };
      overlay = registerOverlay({ nav: () => dismiss(false), pop: () => dismiss(true) });
      render(jobsSnapshot());
      close.focus();
    } else {
      overlay?.release();
      overlay = undefined;
      label(message, '');
      release();
      if (restoreFocus && !root.hidden) toggle.focus({ preventScroll: true });
    }
  }
  panel.onkeydown = event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); show(false); }
  };
  function render(jobs: readonly Job[]) {
    const { groups, queue } = selectRenderTray(jobs);
    const ids = new Set(groups.map(g => g.id));
    for (const id of milestones.keys()) {
      if (ids.has(id)) continue;
      milestones.delete(id);
      if (cards.get(id)?.card.contains(document.activeElement)) close.focus({ preventScroll: true });
      cards.get(id)?.clear();
      cards.get(id)?.card.remove();
      cards.delete(id);
    }
    if (!groups.length && root.contains(document.activeElement)) {
      const main = document.querySelector<HTMLElement>('#view, main');
      if (main) {
        if (!main.hasAttribute('tabindex')) main.tabIndex = -1;
        main.focus({ preventScroll: true });
      }
    }
    root.hidden = !groups.length;
    if (!groups.length) { label(live, ''); if (!panel.hidden) show(false); return; }
    label(toggle, compact(groups, queue));
    const announcements: string[] = [];
    for (const [index, group] of groups.entries()) {
      const milestone = group.active ? 'active' : summary(group) + group.output?.state;
      if (milestones.get(group.id) !== milestone) {
        const previous = milestones.get(group.id);
        milestones.set(group.id, milestone);
        const alreadyReported = group.roots[0]?.recovered && (!previous || previous === 'active');
        if (!alreadyReported) announcements.push((groupNames.get(group.roots[0]!.capture!) || group.title) + ' · ' + summary(group));
      }
      if (panel.hidden) continue;
      const card = cards.get(group.id) ?? groupCard(report, confirmOnce);
      cards.set(group.id, card);
      if (body.children[index] !== card.card) {
        const focused = document.activeElement as HTMLElement | null;
        body.insertBefore(card.card, body.children[index] ?? null);
        if (card.card.contains(focused)) focused?.focus({ preventScroll: true });
      }
      card.update(group, queue);
    }
    if (announcements.length) label(live, announcements.join('. '));
  }
  const refresh = () => render(jobsSnapshot());
  const reset = onPreviewReset(refresh);
  window.addEventListener('focus', refresh);
  window.addEventListener('resize', refresh);
  const stop = subscribe(render);
  setRenderTrayActive(true);
  return () => {
    stop();
    reset();
    window.removeEventListener('focus', refresh);
    window.removeEventListener('resize', refresh);
    overlay?.release();
    release();
    root.remove();
    setRenderTrayActive(false);
  };
}

export function mountJobSurfaces() {
  if (!document.querySelector('.render-tray')) mountRenderTray();
  mountJobToast();
}

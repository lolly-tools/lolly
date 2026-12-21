// SPDX-License-Identifier: MPL-2.0
import type { SavedStateData, WebStateAPI } from '../bridge/state.ts';
import type { RevisionEntry } from '../bridge/revision-history.ts';
import type { CollabHistoryCapability, CollabHistoryEntry } from '../lib/collab-history.ts';
import type { HistoryWireEntry } from '../collab/history-exchange.ts';
import { mountHistoryRecovery } from './history-recovery.ts';
import { mountHistoryWorkflows } from './history-workflows.ts';
import { mountHistoryFidelity } from './history-fidelity.ts';
import { createHistoryPreviews, isPreviewDataUrl } from './history-previews.ts';
import { contributorsText, mountVersionSave, openVersionPreview, versionReason, type VersionActions } from './history-version-preview.ts';
import { navigateHistoryHref } from '../lib/history-navigation.ts';
import type { AutomaticHistory } from '../views/automatic-history.ts';
import { requestDock, releaseDock, isDocked } from '../lib/edge-dock.ts';
import { icon, type IconName } from '../lib/icons.ts';
import { t, tRaw } from '../i18n.ts';
import { isTauriShell } from '../lib/instance-choice.ts';
import { mountTooltips } from '../lib/tooltips.ts';
import { announce } from '../a11y.ts';
import './history-panel.css';

let closeActive: (() => void) | undefined;

type ToolIndexEntry = { id: string; name: string };

/** Parse a registered glyph from lib/icons.ts into a DOM node with no raw-HTML sink. */
function iconNode(name: IconName): Element | null {
  const markup = icon(name);
  const parser = document.defaultView?.DOMParser ?? (globalThis as { DOMParser?: typeof DOMParser }).DOMParser;
  if (!markup || !parser) return null;
  const parsed = new parser().parseFromString(markup, 'image/svg+xml').documentElement;
  if (!parsed || parsed.localName === 'parsererror' || parsed.getElementsByTagName('parsererror').length) return null;
  return document.importNode(parsed, true);
}

function iconButton(name: IconName, label: string): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'btn btn--ghost btn--sm revision-history-icon-btn';
  el.setAttribute('aria-label', label);
  el.setAttribute('data-tip', label);
  const glyph = iconNode(name);
  if (glyph) el.append(glyph);
  else el.textContent = label;
  return el;
}

function actionIconButton(name: IconName, label: string, primary = false): HTMLButtonElement {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `btn btn--ghost btn--sm revision-history-action-btn${primary ? ' revision-history-action-btn--primary' : ''}`;
  el.setAttribute('aria-label', label);
  el.setAttribute('data-tip', label);
  const glyph = iconNode(name);
  const text = document.createElement('span');
  text.className = 'revision-history-sr';
  text.textContent = label;
  if (glyph) el.append(glyph, text);
  else el.textContent = label;
  return el;
}

function chevronSpan(className: string): HTMLSpanElement {
  const wrap = document.createElement('span');
  wrap.className = className;
  wrap.setAttribute('aria-hidden', 'true');
  const glyph = iconNode('chevronDown');
  if (glyph) wrap.append(glyph);
  return wrap;
}

function toolDisplayName(toolId: string): string {
  const raw = Reflect.get(window, '__toolIndex') as { tools?: ToolIndexEntry[] } | undefined;
  const name = raw?.tools?.find(entry => entry.id === toolId)?.name;
  return typeof name === 'string' && name.trim() ? name : toolId;
}

function entryKind(entry: { reason: string; milestone?: string }): 'milestone' | 'save' | 'restore' | 'recovery' | 'automatic' {
  if (entry.milestone) return 'milestone';
  if (entry.reason === 'save' || entry.reason === 'named') return 'save';
  if (entry.reason === 'restore') return 'restore';
  if (entry.reason === 'recovery') return 'recovery';
  return 'automatic';
}

function shortTime(at: string): string {
  return new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

function fullTime(at: string): string {
  return new Date(at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** One app-owned panel; opening another scope replaces its contents, never adds
 * a second column. Metadata is paged; payloads load only on an explicit action. */
export function openHistoryPanel(opts: {
  state: WebStateAPI;
  /** Only an explicit copy may cross out of a guest's temporary state. */
  copyState?: WebStateAPI;
  /** Captured on an explicit Compare with current action, never an autosave. */
  currentSnapshot?: () => SavedStateData;
  /** On-demand visual preview of the live canvas for Compare with current. */
  currentPreview?: () => Promise<string | null>;
  container?: HTMLElement;
  onClose?: () => void;
  onNamed?: () => void;
  slot?: () => string | null;
  controller?: AutomaticHistory;
  collab?: CollabHistoryCapability;
  /** An older transport can be collaborative without supplying history. */
  collaborating?: boolean;
  /** The negotiated peer history (plan 221 section 9): list the peer's shared revisions and
   *  fetch one as a new local copy. Present only in a collab that agreed the capability. */
  peer?: {
    list(): Promise<readonly HistoryWireEntry[]>;
    fetch(revisionId: string): Promise<SavedStateData>;
  };
}): () => void {
  closeActive?.();
  const shared = opts.collaborating || !!opts.collab;
  const history = shared ? undefined : opts.state.history;
  if (!history && !shared) return () => {};
  const returnFocus = document.activeElement as HTMLElement | null;
  const panel = document.createElement('section');
  panel.className = 'revision-history-panel';
  panel.setAttribute('aria-label', t('History'));
  const head = document.createElement('header'); head.className = 'revision-history-header';
  const title = document.createElement('h2'); title.textContent = t('History');
  const headerActions = document.createElement('div'); headerActions.className = 'revision-history-header-actions';
  const refresh = iconButton('refresh', t('Refresh'));
  const close = iconButton('close', t('Close'));
  const loadPeer = document.createElement('button'); loadPeer.type = 'button'; loadPeer.className = 'btn btn--ghost btn--sm'; loadPeer.textContent = t('Load from peer'); loadPeer.hidden = !opts.peer;
  headerActions.append(refresh, ...(opts.peer ? [loadPeer] : []), close);
  head.append(title, headerActions);
  const scope = document.createElement('select');
  scope.className = 'field-select revision-history-scope'; scope.setAttribute('aria-label', t('History scope'));
  if (shared) scope.add(new Option(t('This collaboration'), 'collaboration'));
  else {
    if (opts.slot) scope.add(new Option(t('This creation'), 'document'));
    scope.add(new Option(isTauriShell() ? t('All history on this device') : t('All history in this browser'), 'all'));
  }
  // The status line only ever shows a genuine error or the collab-only ephemerality
  // note now: the routine "Checkpoint saved at…" and the local how-it-works blurb are
  // inferable from the checkpoint rows below, so they are not rendered.
  const status = document.createElement('p'); status.className = 'revision-history-status'; status.setAttribute('role', 'status'); status.hidden = true;
  const showError = (message: string): void => { status.textContent = message; status.hidden = false; };
  // Version actions refresh the list, then say what happened; once the panel is closed
  // (an Undo restore can outlive it) the outcome is announced instead.
  const versionActions: VersionActions = { status: message => { if (closed) announce(message); else showError(message); },
    changed: message => { if (closed) { if (message) announce(message); return; } void load().then(() => { if (message && !closed) showError(message); }); } };
  const saveVersion = opts.collab?.saveVersion ? mountVersionSave(opts.collab, versionActions) : undefined;
  const note = document.createElement('p'); note.className = 'revision-history-note';
  if (opts.collab) note.textContent = opts.collab.scope === 'memory'
    ? (isTauriShell() ? t('This session history lives in memory. Save a copy to keep a checkpoint on this device.') : t('This session history lives in memory. Save a copy to keep a checkpoint in this browser.'))
    : opts.collab.durability === 'session'
      ? (isTauriShell() ? t('These session checkpoints are temporary. Open a copy to keep one on this device.') : t('These session checkpoints are temporary. Open a copy to keep one in this browser.'))
      : t('These checkpoints are stored by your Lolly Work instance. Open a copy to edit a version separately.');
  const list = document.createElement('div'); list.className = 'revision-history-list';
  const peerList = document.createElement('div'); peerList.className = 'revision-history-list revision-history-peer';
  const pager = document.createElement('div'); pager.className = 'revision-history-pager';
  const more = document.createElement('button'); more.type = 'button'; more.className = 'btn btn--ghost btn--sm'; more.textContent = t('Load older history'); more.hidden = true;
  const newer = document.createElement('button'); newer.type = 'button'; newer.className = 'btn btn--ghost btn--sm'; newer.textContent = t('Newer history'); newer.hidden = true;
  pager.append(newer, more);
  const footer = document.createElement('footer'); footer.className = 'revision-history-footer';
  const projects = document.createElement('a'); projects.className = 'btn btn--ghost btn--sm'; projects.href = '#/p'; projects.textContent = t('Open Projects');
  footer.append(projects);
  if (!shared && !opts.container) {
    const app = document.createElement('a'); app.className = 'btn btn--ghost btn--sm'; app.href = '#/history'; app.textContent = t('Open app history');
    footer.append(app);
  }
  const controls = document.createElement('div'); controls.className = 'revision-history-controls';
  controls.append(scope);
  const recovery = document.createElement('div');
  panel.append(head, controls, status);
  const workflows = history ? mountHistoryWorkflows(history, () => { void load(); }, showError, opts.onNamed, async entry => {
    const live = opts.currentSnapshot && entry.slot === opts.slot?.();
    const value = live ? structuredClone(opts.currentSnapshot!()) : await opts.state.load(entry.slot);
    return value ? { identity: { id: `current:${entry.slot}`, kind: 'state', label: live ? t('Current creation') : t('Current saved state') }, content: { kind: 'structure', value } } : null;
  }, opts.currentPreview ? async entry => (entry.slot === opts.slot?.() ? opts.currentPreview!() : null) : undefined) : undefined;
  if (workflows) controls.append(workflows.el);
  if (opts.collab) panel.append(note);
  if (saveVersion) panel.append(saveVersion.el);
  panel.append(recovery, list, pager);
  if (opts.peer) panel.append(peerList);
  panel.append(footer);
  let closed = false, request = 0;
  let mobileBackground: HTMLElement | null = null, backgroundWasInert = false;
  let before: string | undefined;
  let pageCursor: string | undefined;
  const pages: Array<string | undefined> = [];
  // Durable Work collab previews download and render full versions on demand, so
  // list rows only display a cheap stored preview URL when present and reserve
  // `collab.preview()` for the explicit Preview dialog.
  const previews = history ? createHistoryPreviews(panel, id => history.preview(id))
    : opts.collab?.preview && opts.collab.durability !== 'durable'
      ? createHistoryPreviews(panel, id => opts.collab?.preview?.(id) ?? Promise.resolve(null))
      : undefined;
  const releaseTooltips = mountTooltips(panel.ownerDocument);
  const onKey = (event: KeyboardEvent): void => { if (event.key === 'Escape') { event.preventDefault(); dispose(); } };
  const dispose = (): void => {
    if (closed) return;
    closed = true; request++;
    releaseTooltips();
    unsubscribe?.(); recoveryView.dispose(); workflows?.dispose(); previews?.dispose(); fidelity?.clear();
    if (mobileBackground) mobileBackground.inert = backgroundWasInert;
    if (!opts.container && isDocked('history')) releaseDock('history', 'host');
    panel.remove();
    window.removeEventListener('hashchange', dispose);
    panel.removeEventListener('keydown', onKey);
    if (closeActive === dispose) closeActive = undefined;
    opts.onClose?.();
    if (returnFocus?.isConnected) returnFocus.focus();
  };
  closeActive = dispose;
  const recoveryView = history && !opts.collab ? mountHistoryRecovery(recovery, history, { slot: () => scope.value === 'document' ? opts.slot?.() : undefined, emptyScope: () => scope.value === 'document' && !opts.slot?.(), error: showError, opened: dispose }) : { refresh: async () => {}, update: () => {}, dispose: () => {} };
  // Open a revision as a NEW local document. It never replaces a shared head or applies
  // historical values to a running collaboration runtime - a copy is a fresh creation.
  const writeLocalCopy = async (entry: { id: string; toolId: string; label: string }, data: SavedStateData | null): Promise<void> => {
    if (!data) throw new Error(t('This checkpoint is no longer available.'));
    const slot = `${entry.toolId}:${crypto.randomUUID()}`;
    const name = `${entry.label} (${t('copy')})`;
    const destination = opts.copyState ?? opts.state;
    const copy = { ...data, __toolId: entry.toolId, __label: name, __export_filename: name };
    if (destination.history) await destination.history.checkpoint(slot, copy, { reason: 'save', expectedHead: null });
    else await destination.save(slot, copy);
    const { sessionOpenHref } = await import('../lib/search/projects-source.ts');
    dispose();
    navigateHistoryHref(sessionOpenHref({ slot, toolId: entry.toolId }, false));
  };
  const fidelity = history?.fidelity ? mountHistoryFidelity(history.fidelity, writeLocalCopy) : undefined;
  const editor = (actor: CollabHistoryEntry['actor']): HTMLElement => {
    const line = document.createElement('span'); line.className = 'revision-history-editor';
    const name = actor.label?.trim() || (actor.id === 'collab' ? t('Collaboration')
      : actor.id.startsWith('guest:') ? t('Guest') : t('Unknown editor'));
    line.textContent = tRaw('Edited by {name}', { name });
    return line;
  };
  // Who changed the document since the previous version, when the host records contributors.
  const editorLine = (entry: CollabHistoryEntry): HTMLElement => {
    const people = contributorsText(entry);
    if (!people) return editor(entry.actor);
    const line = document.createElement('span'); line.className = 'revision-history-editor'; line.textContent = people;
    return line;
  };
  const previewButton = (entry: CollabHistoryEntry, openCopy: () => Promise<void>): HTMLButtonElement => {
    const button = actionIconButton('eye', t('Preview'));
    button.addEventListener('click', () => { if (!closed) openVersionPreview({ collab: opts.collab!, entry, actions: versionActions, openCopy }); });
    return button;
  };
  const rowTitle = (entry: RevisionEntry | CollabHistoryEntry, reasonText: string): string => {
    if ('milestone' in entry && entry.milestone) return entry.milestone;
    const raw = entry.label.trim();
    if ('actor' in entry) return raw || reasonText;
    const isToolOnly = !raw || raw.toLowerCase() === entry.toolId.trim().toLowerCase();
    if (!isToolOnly) return raw;
    return scope.value === 'all' ? toolDisplayName(entry.toolId) : reasonText;
  };
  const row = (entry: RevisionEntry | CollabHistoryEntry, optsRow: { isLatest: boolean; expand: boolean }): HTMLElement => {
    const { isLatest, expand } = optsRow;
    const reasonText = versionReason(entry.reason, opts.collab?.durability === 'durable');
    const titleText = rowTitle(entry, reasonText);
    const article = document.createElement('article');
    article.className = 'revision-history-entry';
    article.dataset.kind = entryKind(entry);
    if (isLatest) article.dataset.latest = 'true';

    const card = document.createElement('details');
    card.className = 'revision-history-card';
    card.open = expand;

    const summary = document.createElement('summary');
    summary.className = 'revision-history-row';

    const image = document.createElement('img');
    image.className = 'revision-history-thumb';
    image.alt = '';
    image.loading = 'lazy';
    image.hidden = true;
    if ('preview' in entry && isPreviewDataUrl(entry.preview)) {
      image.src = entry.preview;
      image.hidden = false;
    } else {
      previews?.add(entry.id, article, image);
    }

    const summaryBody = document.createElement('span');
    summaryBody.className = 'revision-history-summary-body';

    const headline = document.createElement('span');
    headline.className = 'revision-history-headline';
    const time = document.createElement('time');
    time.className = 'revision-history-time';
    time.dateTime = entry.at;
    time.textContent = shortTime(entry.at);
    time.setAttribute('data-tip', fullTime(entry.at));
    headline.append(time);
    if (isLatest) {
      const badge = document.createElement('span');
      badge.className = 'revision-history-badge revision-history-badge--accent';
      badge.textContent = t('Latest');
      headline.append(badge);
    }
    if (!shared && scope.value === 'all') {
      const toolBadge = document.createElement('span');
      toolBadge.className = 'revision-history-badge';
      toolBadge.textContent = toolDisplayName(entry.toolId);
      headline.append(toolBadge);
    }

    const label = document.createElement('strong');
    label.className = 'revision-history-title';
    label.textContent = titleText;
    summaryBody.append(headline, label);

    if (titleText !== reasonText) {
      const sub = document.createElement('span');
      sub.className = 'revision-history-subtitle';
      sub.textContent = reasonText;
      summaryBody.append(sub);
    }

    summary.append(image, summaryBody, chevronSpan('revision-history-chevron'));

    const detail = document.createElement('div');
    detail.className = 'revision-history-detail';

    const meta = document.createElement('div');
    meta.className = 'revision-history-meta';
    const when = document.createElement('time');
    when.dateTime = entry.at;
    when.textContent = fullTime(entry.at);
    const people = 'actor' in entry ? [editorLine(entry)] : [];
    const reason = document.createElement('span');
    reason.className = 'revision-history-reason';
    reason.textContent = reasonText;
    meta.append(when, ...people, reason);

    const actionBar = document.createElement('div');
    actionBar.className = 'revision-history-action-bar';
    actionBar.setAttribute('role', 'toolbar');
    actionBar.setAttribute('aria-label', t('Version actions'));
    const copy = actionIconButton('duplicate', t('Open as a copy'), true);
    copy.hidden = opts.collab ? !opts.collab.canSaveCopy : false;
    const openCopy = async (): Promise<void> => {
      copy.disabled = true;
      try {
        const data = opts.collab
          ? (opts.collab.saveCopy ? await opts.collab.saveCopy(entry.id) : await opts.collab.read(entry.id))
          : await history!.read(entry.id);
        if (!closed) await writeLocalCopy(entry, data);
      } catch (error) { showError(error instanceof Error ? error.message : t('Could not open this checkpoint.')); copy.disabled = false; }
    };
    copy.addEventListener('click', () => { void openCopy(); });
    // Preview opens the version larger in a dialog, with restore and delete for those allowed.
    const look = opts.collab?.preview && 'actor' in entry ? [previewButton(entry, openCopy)] : [];
    actionBar.append(copy, ...look);
    if ('slot' in entry && workflows) actionBar.append(workflows.actions(entry));
    if ('slot' in entry && fidelity) actionBar.append(fidelity.action(entry, detail));

    detail.append(meta, actionBar);
    card.append(summary, detail);
    article.append(card);
    return article;
  };
  const peerRow = (entry: HistoryWireEntry, isLatest: boolean): HTMLElement => {
    const reasonText = entry.reason === 'save' ? t('Saved version') : entry.reason === 'recovery' ? t('Recovered work') : t('Automatic checkpoint');
    const article = document.createElement('article');
    article.className = 'revision-history-entry';
    article.dataset.kind = entryKind(entry);
    if (isLatest) article.dataset.latest = 'true';

    const card = document.createElement('details');
    card.className = 'revision-history-card';
    card.open = isLatest;

    const summary = document.createElement('summary');
    summary.className = 'revision-history-row';
    const summaryBody = document.createElement('span');
    summaryBody.className = 'revision-history-summary-body';
    const headline = document.createElement('span');
    headline.className = 'revision-history-headline';
    const time = document.createElement('time');
    time.className = 'revision-history-time';
    time.dateTime = entry.at;
    time.textContent = shortTime(entry.at);
    time.setAttribute('data-tip', fullTime(entry.at));
    headline.append(time);
    const label = document.createElement('strong');
    label.className = 'revision-history-title';
    label.textContent = entry.label || reasonText;
    summaryBody.append(headline, label);
    summary.append(summaryBody, chevronSpan('revision-history-chevron'));

    const detail = document.createElement('div');
    detail.className = 'revision-history-detail';
    const meta = document.createElement('div');
    meta.className = 'revision-history-meta';
    const when = document.createElement('time');
    when.dateTime = entry.at;
    when.textContent = fullTime(entry.at);
    const reason = document.createElement('span');
    reason.className = 'revision-history-reason';
    reason.textContent = reasonText;
    meta.append(when, editor(entry.actor), reason);

    const actionBar = document.createElement('div');
    actionBar.className = 'revision-history-action-bar';
    actionBar.setAttribute('role', 'toolbar');
    actionBar.setAttribute('aria-label', t('Version actions'));
    const copy = actionIconButton('duplicate', t('Open as a copy'), true);
    copy.addEventListener('click', async () => {
      // The payload is fetched (chunked, hash-verified) only on this explicit action.
      copy.disabled = true;
      try { await writeLocalCopy(entry, await opts.peer!.fetch(entry.id)); }
      catch (error) { showError(error instanceof Error ? error.message : t('Could not open this checkpoint.')); copy.disabled = false; }
    });
    actionBar.append(copy);
    detail.append(meta, actionBar);
    card.append(summary, detail);
    article.append(card);
    return article;
  };
  const loadFromPeer = async (): Promise<void> => {
    if (!opts.peer) return;
    loadPeer.disabled = true;
    try {
      const entries = await opts.peer.list();
      peerList.replaceChildren();
      const heading = document.createElement('p'); heading.className = 'revision-history-note';
      heading.textContent = entries.length ? t('Shared by the collaboration session') : t('The peer has not shared any revisions yet.');
      peerList.append(heading);
      if (entries.length) {
        const timeline = document.createElement('div'); timeline.className = 'revision-history-timeline';
        for (let index = 0; index < entries.length; index++) timeline.append(peerRow(entries[index]!, index === 0));
        peerList.append(timeline);
      }
    } catch (error) { showError(error instanceof Error ? error.message : t('Could not load the peer history.')); }
    finally { loadPeer.disabled = false; }
  };
  const load = async (older = false, backwards = false): Promise<void> => {
    const token = ++request;
    if (backwards) pageCursor = pages.pop();
    else if (older) { pages.push(pageCursor); pageCursor = before; }
    else { pages.length = 0; pageCursor = undefined; void recoveryView.refresh(); }
    previews?.clear(); fidelity?.clear(); list.replaceChildren(); workflows?.pageChanged();
    more.disabled = true;
    newer.disabled = true;
    try {
      const slot = scope.value === 'document' ? opts.slot?.() : undefined;
      const page = opts.collab
        ? await opts.collab.list({ before: pageCursor, limit: 30 })
        : !history || (scope.value === 'document' && !slot) ? { entries: [] } : await history.list({ ...workflows?.query(), slot: slot ?? undefined, before: pageCursor, limit: 30 });
      if (closed || token !== request) return;
      status.hidden = true;
      const periods = new Map<string, { group: HTMLDetailsElement; timeline: HTMLDivElement; count: HTMLSpanElement; total: number }>();
      const unfiltered = !workflows?.active();
      let visibleIndex = 0;
      for (const entry of page.entries) {
        if (!opts.collab && 'slot' in entry && entry.slot.startsWith('__trash__:')) continue;
        const period = new Date(entry.at).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
        let bucket = periods.get(period);
        if (!bucket) {
          const group = document.createElement('details'); group.className = 'revision-history-period'; group.open = true;
          const heading = document.createElement('summary'); heading.className = 'revision-history-period-summary';
          const label = document.createElement('span'); label.className = 'revision-history-period-label'; label.textContent = period;
          const count = document.createElement('span'); count.className = 'revision-history-period-count'; count.textContent = '0';
          heading.append(chevronSpan('revision-history-chevron'), label, count);
          const timeline = document.createElement('div'); timeline.className = 'revision-history-timeline';
          group.append(heading, timeline);
          bucket = { group, timeline, count, total: 0 };
          periods.set(period, bucket);
          list.append(group);
        }
        bucket.total++;
        bucket.count.textContent = String(bucket.total);
        const isFirstVisible = visibleIndex === 0 && pages.length === 0;
        bucket.timeline.append(row(entry, { isLatest: isFirstVisible && unfiltered, expand: isFirstVisible }));
        visibleIndex++;
      }
      if (!list.childElementCount) {
        const empty = document.createElement('p'); empty.className = 'revision-history-empty';
        empty.textContent = shared ? (opts.collab ? t('No session checkpoints yet.') : t('This collaboration does not provide revision history.')) : workflows?.active()
          ? (page.before ? t('No matches in this period. Load older history to continue searching.') : t('No matching versions.'))
          : t('No saved checkpoints in this scope yet.');
        list.append(empty);
      }
      before = page.before; more.hidden = !before;
      saveVersion?.update();
      newer.hidden = pages.length === 0;
    } catch (error) { if (!closed && token === request) showError(error instanceof Error ? error.message : t('Could not load history.')); }
    finally { if (token === request) { more.disabled = false; newer.disabled = false; } }
  };
  let showedDivergence = false;
  const unsubscribe = opts.controller?.subscribe(() => {
    // What the controller did drives the refresh cadence. Its message is translated
    // and no longer rendered here (failures still reach the user through the undo
    // toast the controller raises), so the code, not the words, is compared.
    const activity = opts.controller?.activity();
    if (activity === 'checkpoint') { previews?.refresh(); void recoveryView.refresh(); }
    // Do not reset someone's older page or move keyboard focus on each save.
    if (activity === 'checkpoint' && !list.querySelector('article')) void load();
    if (activity === 'draft') void (recovery.hidden ? recoveryView.refresh() : recoveryView.update());
    if (activity === 'diverged' && !showedDivergence) { showedDivergence = true; void recoveryView.refresh(); }
  });
  close.addEventListener('click', dispose);
  refresh.addEventListener('click', () => { void load(); });
  if (opts.peer) loadPeer.addEventListener('click', () => { void loadFromPeer(); });
  scope.addEventListener('change', () => { void load(); });
  more.addEventListener('click', () => { void load(true); });
  newer.addEventListener('click', () => { void load(false, true); });
  panel.addEventListener('keydown', onKey);
  window.addEventListener('hashchange', dispose);
  if (opts.container) opts.container.append(panel);
  else if (!requestDock('history', panel, { label: t('History'), icon: icon('history'), onRelease: dispose })) {
    panel.classList.add('revision-history-mobile'); document.body.append(panel);
    mobileBackground = document.getElementById('view');
    if (mobileBackground) { backgroundWasInert = mobileBackground.inert; mobileBackground.inert = true; }
  }
  close.focus();
  void load();
  return dispose;
}

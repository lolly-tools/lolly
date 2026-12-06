// SPDX-License-Identifier: MPL-2.0
/**
 * Unified right-hand Threads & Chat panel (`PanelId: 'comments'` on `edge-dock.ts`,
 * or bottom sheet on `<640px` phones).
 *
 * Combines Project General Chat, 1:1 Teammate & Agent DMs, Universal Anchored
 * Threads (`canvas`, `object`, `input`, `file`, `cell`), Activity milestones,
 * `@mentions`, and `workRefs` item chips in one right-hand workspace column.
 */
import '../styles/parts/workspace-threads.css';
import {
  COMMENT_BODY_LIMIT,
  COMMENT_WORK_REF_LIMIT,
  type CommentAnchor,
  type CommentMessage,
  type CommentSubjectKind,
  type CommentThread,
  type WorkItemRefV1,
} from '@lolly-tools/core/canvas-review-v1';
import { t, tRaw } from '../i18n.ts';
import { createDockWindow, type DockWindow } from '../lib/dock-window.ts';
import { iconNode } from '../lib/icon-node.ts';
import { icon } from '../lib/icons.ts';
import { relTime } from '../lib/rel-time.ts';
import {
  activeThreadsAdapter,
  filterUnifiedThreads,
  followWorkspacePeer,
  formatAnchorBadge,
  getWorkspacePeers,
  getWorkspaceSocialSnapshot,
  isDmThread,
  isGeneralOrDmThread,
  isProjectGeneralThread,
  jumpToCommentThread,
  readCurrentWorkContext,
  registerUnifiedThreadsOpener,
  type MentionCandidate,
  type OpenThreadsOptions,
  type UnifiedThreadFilter,
  type WorkspaceActivityItem,
} from '../lib/workspace-social.ts';
import { mountModal, type ModalHandle } from './modal.ts';

const FILTERS: ReadonlyArray<{ id: UnifiedThreadFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'general', label: 'General & DMs' },
  { id: 'anchored', label: 'Anchored' },
  { id: 'unresolved', label: 'Unresolved' },
  { id: 'involving', label: 'Involving you' },
];

function isMobileViewport(): boolean {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(max-width: 640px)').matches;
}

function detectScopeFromLocation(opts?: OpenThreadsOptions): { projectId: string | null; sessionId: string | null } {
  let projectId = opts?.projectId ?? null;
  let sessionId = opts?.sessionId ?? null;
  if (typeof location !== 'undefined') {
    const hash = location.hash || '';
    if (!sessionId && hash.startsWith('#/team/')) {
      sessionId = decodeURIComponent(hash.slice('#/team/'.length).split('?')[0] ?? '') || null;
    }
    if (!projectId && hash.startsWith('#/p?')) {
      projectId = new URLSearchParams(hash.slice('#/p?'.length)).get('team');
    }
  }
  return { projectId, sessionId };
}

/** Pure DOM builder for clickable `WorkItemRefV1` chips (`Open` + peer `Follow`). */
export function renderWorkRefChips(
  doc: Document,
  refs: readonly WorkItemRefV1[] | undefined,
  opts: {
    removable?: boolean;
    onRemove?: (ref: WorkItemRefV1) => void;
    onOpen?: (ref: WorkItemRefV1) => void;
    onFollowPeer?: (peerId: string) => void;
  } = {},
): HTMLElement | null {
  if (!refs?.length) return null;
  const list = doc.createElement('div');
  list.className = 'ws-workref-list';
  const peers = getWorkspacePeers();

  for (const ref of refs) {
    const chip = doc.createElement('span');
    chip.className = 'ws-workref-chip';
    chip.dataset.workRefKind = ref.kind;
    chip.dataset.workRefId = ref.id;

    const label = doc.createElement('span');
    label.className = 'ws-workref-label';
    label.textContent = `${ref.kind}: ${ref.label}`;
    chip.append(label);

    if (!opts.removable) {
      const openBtn = doc.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'ws-workref-act';
      openBtn.dataset.act = 'workref-open';
      openBtn.textContent = tRaw('Open');
      openBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (opts.onOpen) opts.onOpen(ref);
        else if (ref.routeHash && typeof location !== 'undefined') location.hash = ref.routeHash;
      });
      chip.append(openBtn);

      const matchingPeer = peers.find(p =>
        p.browse?.open?.id === ref.id || p.browse?.folderId === ref.id || p.browse?.projectId === ref.id,
      );
      if (matchingPeer) {
        const followBtn = doc.createElement('button');
        followBtn.type = 'button';
        followBtn.className = 'ws-workref-act';
        followBtn.dataset.act = 'workref-follow';
        followBtn.textContent = tRaw('Follow');
        followBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (opts.onFollowPeer) opts.onFollowPeer(matchingPeer.id);
          else followWorkspacePeer(matchingPeer.id);
        });
        chip.append(followBtn);
      }
    } else if (opts.onRemove) {
      const rmBtn = doc.createElement('button');
      rmBtn.type = 'button';
      rmBtn.className = 'ws-workref-act';
      rmBtn.dataset.act = 'workref-remove';
      rmBtn.setAttribute('aria-label', tRaw('Remove attachment'));
      rmBtn.textContent = '×';
      rmBtn.addEventListener('click', () => opts.onRemove?.(ref));
      chip.append(rmBtn);
    }
    list.append(chip);
  }
  return list;
}

function renderBodyWithMentions(doc: Document, body: string): HTMLElement {
  const p = doc.createElement('p');
  p.className = 'ws-msg-body';
  const parts = body.split(/(@[A-Za-z0-9_.-]+)/g);
  for (const part of parts) {
    if (part.startsWith('@') && part.length > 1) {
      const m = doc.createElement('span');
      m.className = 'ws-msg-mention';
      m.textContent = part;
      p.append(m);
    } else if (part) {
      p.append(doc.createTextNode(part));
    }
  }
  return p;
}

function buildMessageNode(doc: Document, msg: CommentMessage): HTMLElement {
  const item = doc.createElement('article');
  item.className = 'ws-msg-item';
  item.dataset.messageId = msg.id;

  const head = doc.createElement('div');
  head.className = 'ws-msg-head';
  const author = doc.createElement('span');
  author.className = 'ws-msg-author';
  author.textContent = msg.authorName;
  head.append(author);
  if (msg.authorKind === 'agent') {
    const tag = doc.createElement('span');
    tag.className = 'ws-agent-tag';
    tag.textContent = tRaw('Agent');
    head.append(tag);
  }
  const stamp = relTime(msg.createdAt, Date.now(), tRaw);
  if (stamp) {
    const time = doc.createElement('span');
    time.textContent = stamp;
    head.append(time);
  }
  item.append(head);

  if (msg.deletedAt) {
    const del = doc.createElement('p');
    del.className = 'ws-msg-body';
    del.textContent = tRaw('Message deleted');
    item.append(del);
  } else {
    item.append(renderBodyWithMentions(doc, msg.body));
    const chips = renderWorkRefChips(doc, msg.workRefs);
    if (chips) item.append(chips);
  }
  return item;
}

interface PanelState {
  filter: UnifiedThreadFilter;
  showActivity: boolean;
  threads: CommentThread[];
  activity: WorkspaceActivityItem[];
  selectedThreadId: string | null;
  draftAnchor: CommentAnchor | null;
  draftSubjectKind: CommentSubjectKind | undefined;
  draftSubjectId: string | undefined;
  draftTitle: string;
  stagedRefs: WorkItemRefV1[];
  chosenMentions: Map<string, string>;
  mentionSuggestions: MentionCandidate[];
  projectId: string | null;
  sessionId: string | null;
  busy: boolean;
  statusText: string;
}

function threadCardTitle(thread: CommentThread): string {
  if (isProjectGeneralThread(thread)) return tRaw('Project General Chat');
  if (isDmThread(thread)) {
    const target = thread.anchor.kind === 'general' ? (thread.anchor.targetAgentId || thread.anchor.targetUserId) : undefined;
    return target ? `${tRaw('Direct message')} · ${thread.authorName}` : `${tRaw('Direct message')} · ${thread.authorName}`;
  }
  return thread.authorName;
}

function buildThreadListCard(
  doc: Document,
  thread: CommentThread,
  selected: boolean,
  onSelect: (thread: CommentThread) => void,
): HTMLElement {
  const card = doc.createElement('button');
  card.type = 'button';
  const pinned = isGeneralOrDmThread(thread);
  card.className = `ws-thread-card${selected ? ' is-selected' : ''}${pinned ? ' is-pinned' : ''}`;
  card.dataset.threadId = thread.id;

  const top = doc.createElement('div');
  top.className = 'ws-thread-card-top';
  const who = doc.createElement('span');
  who.className = 'ws-thread-author';
  who.textContent = threadCardTitle(thread);
  top.append(who);

  const badge = doc.createElement('span');
  badge.className = 'ws-anchor-badge';
  badge.textContent = formatAnchorBadge(thread.anchor);
  top.append(badge);
  card.append(top);

  const latest = thread.messages.at(-1);
  const snippet = doc.createElement('p');
  snippet.className = 'ws-thread-snippet';
  snippet.textContent = latest && !latest.deletedAt ? latest.body : tRaw('No messages yet');
  card.append(snippet);

  if (thread.resolvedAt) {
    const res = doc.createElement('span');
    res.className = 'ws-resolved-tag';
    res.textContent = tRaw('Resolved');
    card.append(res);
  }

  card.addEventListener('click', () => {
    onSelect(thread);
    if (!isGeneralOrDmThread(thread)) jumpToCommentThread(thread);
  });
  return card;
}

function buildActivityView(doc: Document, items: readonly WorkspaceActivityItem[]): HTMLElement {
  const box = doc.createElement('div');
  box.className = 'ws-threads-scroll';
  if (!items.length) {
    const empty = doc.createElement('p');
    empty.className = 'ws-threads-status';
    empty.textContent = tRaw('No project milestones recorded yet.');
    box.append(empty);
    return box;
  }
  for (const act of items) {
    const row = doc.createElement('div');
    row.className = 'ws-activity-item';
    const top = doc.createElement('div');
    top.className = 'ws-msg-head';
    const who = doc.createElement('span');
    who.className = 'ws-msg-author';
    who.textContent = act.actorName;
    top.append(who);
    if (act.actorKind === 'agent') {
      const tag = doc.createElement('span');
      tag.className = 'ws-agent-tag';
      tag.textContent = tRaw('Agent');
      top.append(tag);
    }
    const when = relTime(act.createdAt, Date.now(), tRaw);
    if (when) {
      const ts = doc.createElement('span');
      ts.textContent = when;
      top.append(ts);
    }
    const body = doc.createElement('p');
    body.className = 'ws-msg-body';
    body.textContent = act.summary;
    row.append(top, body);
    if (act.workRef) {
      const chips = renderWorkRefChips(doc, [act.workRef]);
      if (chips) row.append(chips);
    }
    box.append(row);
  }
  return box;
}

class UnifiedThreadsController {
  readonly root: HTMLElement;
  private readonly doc: Document;
  private readonly toolbarEl: HTMLElement;
  private readonly mainEl: HTMLElement;
  private readonly composerWrap: HTMLFormElement;
  private readonly textarea: HTMLTextAreaElement;
  private readonly targetRow: HTMLElement;
  private readonly stagedRow: HTMLElement;
  private readonly mentionRow: HTMLElement;
  private readonly statusEl: HTMLElement;
  private readonly sendBtn: HTMLButtonElement;
  private state: PanelState;

  constructor(doc: Document) {
    this.doc = doc;
    this.state = {
      filter: 'all',
      showActivity: false,
      threads: [],
      activity: [],
      selectedThreadId: null,
      draftAnchor: null,
      draftSubjectKind: undefined,
      draftSubjectId: undefined,
      draftTitle: '',
      stagedRefs: [],
      chosenMentions: new Map(),
      mentionSuggestions: [],
      projectId: null,
      sessionId: null,
      busy: false,
      statusText: '',
    };

    this.root = doc.createElement('div');
    this.root.className = 'ws-threads-root';
    this.toolbarEl = doc.createElement('div');
    this.toolbarEl.className = 'ws-threads-toolbar';
    this.mainEl = doc.createElement('div');
    this.mainEl.className = 'ws-threads-scroll';

    this.composerWrap = doc.createElement('form');
    this.composerWrap.className = 'ws-threads-composer';
    this.targetRow = doc.createElement('div');
    this.targetRow.className = 'ws-composer-target';
    this.stagedRow = doc.createElement('div');
    this.mentionRow = doc.createElement('div');
    this.mentionRow.className = 'ws-composer-mentions';

    this.textarea = doc.createElement('textarea');
    this.textarea.className = 'field-input';
    this.textarea.rows = 2;
    this.textarea.maxLength = COMMENT_BODY_LIMIT;
    this.textarea.placeholder = tRaw('Message, @mention teammate or agent…');

    const actions = doc.createElement('div');
    actions.className = 'ws-composer-actions';
    const attachBtn = doc.createElement('button');
    attachBtn.type = 'button';
    attachBtn.className = 'btn btn--sm btn--ghost';
    attachBtn.dataset.act = 'attach-current-item';
    const linkIc = iconNode('link', doc);
    if (linkIc) attachBtn.append(linkIc);
    attachBtn.append(doc.createTextNode(` ${tRaw('Attach current view')}`));
    attachBtn.addEventListener('click', () => this.attachCurrentItem());

    this.sendBtn = doc.createElement('button');
    this.sendBtn.type = 'submit';
    this.sendBtn.className = 'btn btn--sm btn--primary';
    this.sendBtn.textContent = tRaw('Send');
    actions.append(attachBtn, this.sendBtn);

    this.statusEl = doc.createElement('p');
    this.statusEl.className = 'ws-threads-status';
    this.statusEl.setAttribute('role', 'status');

    this.composerWrap.append(this.targetRow, this.stagedRow, this.mentionRow, this.textarea, actions);
    this.root.append(this.toolbarEl, this.mainEl, this.composerWrap, this.statusEl);

    this.textarea.addEventListener('input', () => { void this.handleComposerInput(); });
    this.textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        this.composerWrap.requestSubmit();
      }
    });
    this.composerWrap.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.submitMessage();
    });
  }

  async applyOptions(opts?: OpenThreadsOptions): Promise<void> {
    const scope = detectScopeFromLocation(opts);
    this.state.projectId = scope.projectId;
    this.state.sessionId = scope.sessionId;
    if (opts?.filter) this.state.filter = opts.filter;
    if (opts?.showActivity !== undefined) this.state.showActivity = opts.showActivity;
    if (opts?.threadId) this.state.selectedThreadId = opts.threadId;
    this.state.stagedRefs = opts?.draftWorkRef ? [opts.draftWorkRef] : [];

    if (opts?.draftAnchor) {
      this.state.selectedThreadId = null;
      this.state.draftAnchor = opts.draftAnchor;
      this.state.draftSubjectKind = opts.draftSubjectKind;
      this.state.draftSubjectId = opts.draftSubjectId;
      this.state.draftTitle = formatAnchorBadge(opts.draftAnchor);
    } else if (opts?.targetAgentId || opts?.targetUserId) {
      this.state.selectedThreadId = null;
      this.state.draftAnchor = {
        kind: 'general',
        channel: 'dm',
        ...(opts.targetAgentId ? { targetAgentId: opts.targetAgentId } : {}),
        ...(opts.targetUserId ? { targetUserId: opts.targetUserId } : {}),
      };
      this.state.draftSubjectKind = 'dm';
      this.state.draftSubjectId = opts.targetAgentId ?? opts.targetUserId;
      this.state.draftTitle = `${tRaw('Direct message')} · ${opts.targetAgentName || opts.targetUserName || tRaw('Member')}`;
    }

    await this.refresh();
    if (opts?.targetAgentId || opts?.targetUserId) {
      const existingDm = this.state.threads.find(th =>
        th.anchor.kind === 'general'
        && th.anchor.channel === 'dm'
        && ((opts.targetAgentId && th.anchor.targetAgentId === opts.targetAgentId)
          || (opts.targetUserId && th.anchor.targetUserId === opts.targetUserId)),
      );
      if (existingDm) {
        this.state.selectedThreadId = existingDm.id;
        this.state.draftAnchor = null;
        this.paint();
      }
    }
    if (opts?.draftAnchor || opts?.targetAgentId || opts?.targetUserId) {
      this.textarea.focus();
    }
  }

  async refresh(): Promise<void> {
    const adapter = activeThreadsAdapter();
    try {
      const [threads, activity] = await Promise.all([
        adapter.listThreads({ projectId: this.state.projectId, sessionId: this.state.sessionId }),
        this.state.showActivity && this.state.projectId && adapter.listActivity
          ? adapter.listActivity(this.state.projectId)
          : Promise.resolve([]),
      ]);
      this.state.threads = [...threads];
      this.state.activity = [...activity];
      if (this.state.selectedThreadId && adapter.markRead) {
        void adapter.markRead([this.state.selectedThreadId]);
      }
      this.paint();
    } catch {
      this.state.statusText = tRaw('Could not load threads. Showing cached items.');
      this.paint();
    }
  }

  private attachCurrentItem(): void {
    const ref = readCurrentWorkContext();
    if (!ref) {
      this.state.statusText = tRaw('Open a session, file, folder, or Batch view to attach a chip.');
      this.paintComposerMeta();
      return;
    }
    if (this.state.stagedRefs.length >= COMMENT_WORK_REF_LIMIT) return;
    if (!this.state.stagedRefs.some(r => r.kind === ref.kind && r.id === ref.id)) {
      this.state.stagedRefs = [...this.state.stagedRefs, ref];
    }
    this.state.statusText = '';
    this.paintComposerMeta();
  }

  private async handleComposerInput(): Promise<void> {
    const val = this.textarea.value;
    const match = /(?:^|\s)@([A-Za-z0-9_.-]{0,32})$/.exec(val.slice(0, this.textarea.selectionStart ?? val.length));
    if (!match) {
      if (this.state.mentionSuggestions.length) {
        this.state.mentionSuggestions = [];
        this.paintComposerMeta();
      }
      return;
    }
    const adapter = activeThreadsAdapter();
    if (!adapter.suggestMentions) return;
    const suggestions = await adapter.suggestMentions(match[1] ?? '', this.state.projectId);
    this.state.mentionSuggestions = [...suggestions];
    this.paintComposerMeta();
  }

  private insertMention(candidate: MentionCandidate): void {
    const pos = this.textarea.selectionStart ?? this.textarea.value.length;
    const before = this.textarea.value.slice(0, pos).replace(/@[A-Za-z0-9_.-]{0,32}$/, `@${candidate.name.replace(/\s+/g, '_')} `);
    const after = this.textarea.value.slice(pos);
    this.textarea.value = before + after;
    this.state.chosenMentions.set(candidate.name.replace(/\s+/g, '_').toLowerCase(), candidate.id);
    this.state.mentionSuggestions = [];
    this.paintComposerMeta();
    this.textarea.focus();
  }

  private async submitMessage(): Promise<void> {
    const body = this.textarea.value.trim();
    if (!body || this.state.busy) return;
    const adapter = activeThreadsAdapter();
    const mentions: string[] = [];
    for (const [token, id] of this.state.chosenMentions) {
      if (body.toLowerCase().includes(`@${token}`)) mentions.push(id);
    }

    const activeThread = this.state.threads.find(th => th.id === this.state.selectedThreadId) ?? null;
    this.state.busy = true;
    this.sendBtn.disabled = true;
    try {
      let saved: CommentThread;
      if (activeThread) {
        saved = await adapter.replyThread(activeThread, {
          body,
          ...(mentions.length ? { mentions } : {}),
          ...(this.state.stagedRefs.length ? { workRefs: this.state.stagedRefs } : {}),
        });
      } else {
        const anchor: CommentAnchor = this.state.draftAnchor ?? { kind: 'general', channel: 'project' };
        saved = await adapter.createThread({
          anchor,
          body,
          ...(mentions.length ? { mentions } : {}),
          ...(this.state.stagedRefs.length ? { workRefs: this.state.stagedRefs } : {}),
          projectId: this.state.projectId,
          ...(this.state.sessionId ? { sessionId: this.state.sessionId } : {}),
          ...(this.state.draftSubjectKind ? { subjectKind: this.state.draftSubjectKind } : {}),
          ...(this.state.draftSubjectId ? { subjectId: this.state.draftSubjectId } : {}),
        });
      }
      this.textarea.value = '';
      this.state.stagedRefs = [];
      this.state.chosenMentions.clear();
      this.state.mentionSuggestions = [];
      this.state.draftAnchor = null;
      this.state.selectedThreadId = saved.id;
      this.state.statusText = '';
      await this.refresh();
    } catch (err) {
      this.state.statusText = err instanceof Error ? err.message : tRaw('Could not send message.');
      this.paint();
    } finally {
      this.state.busy = false;
      this.sendBtn.disabled = false;
    }
  }

  private paintToolbar(): void {
    this.toolbarEl.replaceChildren();
    const group = this.doc.createElement('div');
    group.className = 'ws-threads-filters';
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-label', tRaw('Thread filters'));

    for (const f of FILTERS) {
      const btn = this.doc.createElement('button');
      btn.type = 'button';
      btn.className = 'ws-threads-filter-pill';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(!this.state.showActivity && this.state.filter === f.id));
      btn.dataset.threadFilter = f.id;
      btn.textContent = tRaw(f.label);
      btn.addEventListener('click', () => {
        this.state.showActivity = false;
        this.state.filter = f.id;
        this.state.selectedThreadId = null;
        this.paint();
      });
      group.append(btn);
    }

    const actBtn = this.doc.createElement('button');
    actBtn.type = 'button';
    actBtn.className = 'ws-threads-activity-btn';
    actBtn.dataset.act = 'toggle-activity';
    actBtn.setAttribute('aria-pressed', String(this.state.showActivity));
    actBtn.textContent = tRaw('Activity');
    actBtn.addEventListener('click', () => {
      this.state.showActivity = !this.state.showActivity;
      void this.refresh();
    });

    this.toolbarEl.append(group, actBtn);
  }

  private paintComposerMeta(): void {
    this.targetRow.replaceChildren();
    const activeThread = this.state.threads.find(th => th.id === this.state.selectedThreadId) ?? null;
    const labelText = activeThread
      ? `${tRaw('Replying in')} ${formatAnchorBadge(activeThread.anchor)}`
      : (this.state.draftAnchor ? `${tRaw('New thread')} · ${this.state.draftTitle || formatAnchorBadge(this.state.draftAnchor)}` : tRaw('Message in Project General Chat'));
    const span = this.doc.createElement('span');
    span.textContent = labelText;
    this.targetRow.append(span);

    if (this.state.draftAnchor) {
      const clearBtn = this.doc.createElement('button');
      clearBtn.type = 'button';
      clearBtn.className = 'btn btn--sm btn--ghost';
      clearBtn.textContent = tRaw('Cancel pin');
      clearBtn.addEventListener('click', () => {
        this.state.draftAnchor = null;
        this.state.draftTitle = '';
        this.paint();
      });
      this.targetRow.append(clearBtn);
    }

    this.stagedRow.replaceChildren();
    const chips = renderWorkRefChips(this.doc, this.state.stagedRefs, {
      removable: true,
      onRemove: (ref) => {
        this.state.stagedRefs = this.state.stagedRefs.filter(r => !(r.kind === ref.kind && r.id === ref.id));
        this.paintComposerMeta();
      },
    });
    if (chips) this.stagedRow.append(chips);

    this.mentionRow.replaceChildren();
    for (const cand of this.state.mentionSuggestions) {
      const btn = this.doc.createElement('button');
      btn.type = 'button';
      btn.className = 'ws-threads-filter-pill';
      btn.textContent = cand.kind === 'agent' ? `@${cand.name} (Agent)` : `@${cand.name}`;
      btn.addEventListener('click', () => this.insertMention(cand));
      this.mentionRow.append(btn);
    }
    this.statusEl.textContent = this.state.statusText;
  }

  paint(): void {
    this.paintToolbar();
    this.paintComposerMeta();
    this.mainEl.replaceChildren();

    if (this.state.showActivity) {
      this.mainEl.append(buildActivityView(this.doc, this.state.activity));
      return;
    }

    const activeThread = this.state.threads.find(th => th.id === this.state.selectedThreadId) ?? null;
    if (activeThread) {
      const bar = this.doc.createElement('div');
      bar.className = 'ws-thread-detail-bar';
      const backBtn = this.doc.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'btn btn--sm btn--ghost';
      backBtn.dataset.act = 'threads-back';
      backBtn.textContent = `← ${tRaw('All threads')}`;
      backBtn.addEventListener('click', () => {
        this.state.selectedThreadId = null;
        this.paint();
      });
      bar.append(backBtn);

      const jumpBadge = this.doc.createElement('button');
      jumpBadge.type = 'button';
      jumpBadge.className = 'ws-anchor-badge';
      jumpBadge.textContent = formatAnchorBadge(activeThread.anchor);
      jumpBadge.addEventListener('click', () => jumpToCommentThread(activeThread));
      bar.append(jumpBadge);

      if (!isGeneralOrDmThread(activeThread)) {
        const resBtn = this.doc.createElement('button');
        resBtn.type = 'button';
        resBtn.className = 'btn btn--sm btn--ghost';
        resBtn.dataset.act = 'thread-resolve-toggle';
        resBtn.textContent = activeThread.resolvedAt ? tRaw('Reopen') : tRaw('Resolve');
        resBtn.addEventListener('click', () => {
          void activeThreadsAdapter().setResolved(activeThread, !activeThread.resolvedAt).then(() => this.refresh());
        });
        bar.append(resBtn);
      }
      this.mainEl.append(bar);

      const msgStream = this.doc.createElement('div');
      msgStream.className = 'ws-thread-messages';
      for (const m of activeThread.messages) {
        msgStream.append(buildMessageNode(this.doc, m));
      }
      this.mainEl.append(msgStream);
      return;
    }

    const snap = getWorkspaceSocialSnapshot();
    const visible = filterUnifiedThreads(this.state.threads, this.state.filter, snap.currentUser?.id ?? '');
    const hasGeneral = visible.some(isProjectGeneralThread);

    if ((this.state.filter === 'all' || this.state.filter === 'general') && !hasGeneral) {
      const starter = this.doc.createElement('button');
      starter.type = 'button';
      starter.className = 'ws-thread-card is-pinned';
      starter.dataset.act = 'open-general-starter';
      const top = this.doc.createElement('div');
      top.className = 'ws-thread-card-top';
      const title = this.doc.createElement('span');
      title.className = 'ws-thread-author';
      title.textContent = tRaw('Project General Chat');
      const badge = this.doc.createElement('span');
      badge.className = 'ws-anchor-badge';
      badge.textContent = tRaw('General chat');
      top.append(title, badge);
      const sub = this.doc.createElement('p');
      sub.className = 'ws-thread-snippet';
      sub.textContent = tRaw('Pinned space for project updates, links, and agent requests.');
      starter.append(top, sub);
      starter.addEventListener('click', () => {
        this.state.draftAnchor = { kind: 'general', channel: 'project' };
        this.state.draftTitle = tRaw('Project General Chat');
        this.paintComposerMeta();
        this.textarea.focus();
      });
      this.mainEl.append(starter);
    }

    if (!visible.length && this.state.filter !== 'all' && this.state.filter !== 'general') {
      const empty = this.doc.createElement('p');
      empty.className = 'ws-threads-status';
      empty.textContent = tRaw('No threads match this filter yet.');
      this.mainEl.append(empty);
      return;
    }

    let shownPinnedHeader = false;
    let shownAnchoredHeader = false;
    for (const thread of visible) {
      const pinned = isGeneralOrDmThread(thread);
      if (pinned && !shownPinnedHeader) {
        shownPinnedHeader = true;
        const h = this.doc.createElement('p');
        h.className = 'ws-threads-section-title';
        h.textContent = tRaw('General & Direct Messages');
        this.mainEl.append(h);
      } else if (!pinned && !shownAnchoredHeader) {
        shownAnchoredHeader = true;
        const h = this.doc.createElement('p');
        h.className = 'ws-threads-section-title';
        h.textContent = tRaw('Anchored Threads');
        this.mainEl.append(h);
      }
      this.mainEl.append(buildThreadListCard(this.doc, thread, false, (chosen) => {
        this.state.selectedThreadId = chosen.id;
        if (activeThreadsAdapter().markRead) void activeThreadsAdapter().markRead?.([chosen.id]);
        this.paint();
      }));
    }
  }
}

let desktopDockWin: DockWindow | null = null;
let mobileModal: ModalHandle<void> | null = null;
let singletonController: UnifiedThreadsController | null = null;
let livePushBound = false;

function ensureController(): UnifiedThreadsController {
  if (!singletonController) {
    singletonController = new UnifiedThreadsController(document);
  }
  if (!livePushBound && typeof window !== 'undefined') {
    livePushBound = true;
    const onPush = (): void => {
      if (desktopDockWin?.isOpen() || mobileModal?.el.isConnected) {
        void singletonController?.refresh();
      }
    };
    window.addEventListener('lolly:workspace-thread-event', onPush);
    window.addEventListener('lolly:workspace-activity-event', onPush);
  }
  return singletonController;
}

export function openWorkspaceThreadsPanel(opts?: OpenThreadsOptions): void {
  if (typeof document === 'undefined') return;
  const ctl = ensureController();

  if (isMobileViewport()) {
    desktopDockWin?.close();
    if (!mobileModal?.el.isConnected) {
      mobileModal = mountModal('', {
        className: 'modal workspace-threads-mobile-sheet',
        ariaLabel: t('Threads and chat'),
        onClose: () => { mobileModal = null; },
      });
      mobileModal.el.append(ctl.root);
    }
    void ctl.applyOptions(opts);
    return;
  }

  mobileModal?.close();
  if (!desktopDockWin) {
    desktopDockWin = createDockWindow({
      panelId: 'comments',
      className: 'workspace-threads-win',
      partPrefix: 'ws-threads',
      storageKey: 'lolly:workspace-threads-win',
      dockIcon: () => icon('messageCircle'),
      dockLabel: () => t('Threads'),
      closeLabel: () => t('Close threads'),
      minBox: { w: 320, h: 360 },
      defaultSize: { w: 380, h: 620 },
      isMobile: isMobileViewport,
    });
    desktopDockWin.title.textContent = t('Threads & Chat');
    desktopDockWin.body.append(ctl.root);
  }
  desktopDockWin.reveal();
  desktopDockWin.dock();
  void ctl.applyOptions(opts);
}

registerUnifiedThreadsOpener(openWorkspaceThreadsPanel);

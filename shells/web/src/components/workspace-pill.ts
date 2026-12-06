// SPDX-License-Identifier: MPL-2.0
/**
 * Global topbar Team & Agents pill + popover.
 *
 * Unconnected: calm "Connect team" pill opening `instance-sheet.ts` plus a compact
 * Threads toggle for local notes.
 * Connected: stacked avatars of online people and active agents (with working pulse
 * and count) + Threads toggle (with unread dot), opening the Team & Agents popover
 * (or a clean bottom sheet on `<640px` phones).
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { tRaw } from '../i18n.ts';
import { collabInitials } from '../lib/collab-identity.ts';
import { collabLabelColor } from '../lib/collab-label-color.ts';
import { iconNode } from '../lib/icon-node.ts';
import type { IconName } from '../lib/icons.ts';
import { injectStyleOnce } from '../lib/inject-style.ts';
import {
  followWorkspacePeer,
  getWorkspaceSocialProvider,
  getWorkspaceSocialSnapshot,
  openUnifiedThreadsDrawer,
  registerUnifiedThreadsOpener,
  subscribeWorkspaceSocial,
  type WorkspacePeer,
  type WorkspaceSocialSnapshot,
} from '../lib/workspace-social.ts';
import { mountBodyPopover, type BodyPopoverHandle } from './body-popover.ts';
import { mountModal } from './modal.ts';

const STYLE_ID = 'workspace-pill-styles';
const MAX_STACK = 3;

registerUnifiedThreadsOpener((opts) => {
  void import('./workspace-threads-panel.ts').then(m => m.openWorkspaceThreadsPanel(opts));
});

const CSS = `
.workspace-pill {
  display: inline-flex;
  align-items: center;
  gap: calc(4px * var(--a11y-fs, 1));
  box-sizing: border-box;
  height: var(--chrome-h, 2.5rem);
  padding: calc(3px * var(--a11y-fs, 1)) calc(6px * var(--a11y-fs, 1));
  border-radius: var(--radius-pill);
  border: 1px solid hsl(var(--border));
  background: hsl(var(--card) / 0.9);
  color: hsl(var(--foreground));
  box-shadow: var(--ui-elevation-control);
  font-size: var(--fs-xs);
  line-height: 1;
}
.workspace-pill--stage {
  position: absolute;
  top: calc(var(--chrome-top, 8px) + var(--vv-top, 0px));
  inset-inline-end: calc(var(--chrome-inset, 16px) + var(--vv-right, 0px) + var(--collab-pill-offset, 0px));
  z-index: var(--z-chrome, 20);
}
.workspace-pill-btn {
  display: inline-flex;
  align-items: center;
  gap: calc(6px * var(--a11y-fs, 1));
  height: calc(var(--chrome-h, 2.5rem) - 8px);
  padding: 0 calc(8px * var(--a11y-fs, 1));
  border: none;
  border-radius: var(--radius-pill);
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: background var(--ui-motion-feedback), color var(--ui-motion-feedback);
}
.workspace-pill-btn--icon {
  position: relative;
  padding: 0 calc(6px * var(--a11y-fs, 1));
}
.workspace-pill-btn:hover {
  background: hsl(var(--accent));
  color: hsl(var(--accent-foreground));
}
.workspace-pill-btn:focus-visible {
  outline: 2px solid hsl(var(--ring));
  outline-offset: 2px;
}
.workspace-pill-btn svg {
  width: var(--ui-size-icon-md, 16px);
  height: var(--ui-size-icon-md, 16px);
  flex: none;
}
.workspace-pill-avatars {
  display: inline-flex;
  align-items: center;
}
.workspace-pill-av {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: calc(22px * var(--a11y-fs, 1));
  height: calc(22px * var(--a11y-fs, 1));
  border-radius: var(--radius-round);
  background: hsl(var(--secondary));
  color: hsl(var(--secondary-foreground));
  font-size: var(--fs-2xs);
  font-weight: 700;
  box-shadow: 0 0 0 1.5px hsl(var(--card));
  margin-inline-start: calc(-6px * var(--a11y-fs, 1));
}
.workspace-pill-avatars .workspace-pill-av:first-child {
  margin-inline-start: 0;
}
.workspace-pill-av[data-kind="agent"] {
  border-radius: var(--radius-xs);
}
.workspace-pill-av[data-working="1"]::after {
  content: "";
  position: absolute;
  inset-inline-end: -2px;
  bottom: -2px;
  width: 7px;
  height: 7px;
  border-radius: var(--radius-round);
  background: hsl(142 71% 36%);
  box-shadow: 0 0 0 1.5px hsl(var(--card));
  animation: workspace-agent-pulse var(--dur-4, .42s) ease-in-out infinite alternate;
}
.workspace-pill-agent-count {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 6px;
  border-radius: var(--radius-pill);
  background: hsl(var(--primary) / 0.12);
  color: hsl(var(--primary-text));
  font-size: var(--fs-2xs);
  font-weight: 650;
}
.workspace-pill-unread {
  position: absolute;
  top: 3px;
  inset-inline-end: 3px;
  width: 8px;
  height: 8px;
  border-radius: var(--radius-round);
  background: hsl(var(--primary));
  box-shadow: 0 0 0 1.5px hsl(var(--card));
}
.workspace-team-popover {
  width: min(360px, calc(100vw - 16px));
  max-height: min(520px, calc(100dvh - 24px));
  overflow-y: auto;
  padding: var(--sp-4, 12px);
  border-radius: var(--radius);
  border: 1px solid hsl(var(--border));
  background: hsl(var(--popover));
  color: hsl(var(--popover-foreground));
  box-shadow: var(--ui-elevation-floating);
  display: flex;
  flex-direction: column;
  gap: var(--sp-3, 10px);
}
.workspace-team-head {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.workspace-team-title {
  margin: 0;
  font-size: var(--fs-md);
  font-weight: 700;
}
.workspace-team-sub {
  margin: 0;
  font-size: var(--fs-xs);
  color: hsl(var(--muted-foreground));
}
.workspace-team-section-label {
  margin: 4px 0 2px;
  font-size: var(--fs-2xs);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: var(--ui-type-tracking-label, .06em);
  color: hsl(var(--muted-foreground));
}
.workspace-team-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.workspace-team-peer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border-radius: var(--radius-sm);
  background: hsl(var(--muted) / 0.45);
}
.workspace-team-peer-who {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1 1 auto;
}
.workspace-team-peer-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 2px;
}
.workspace-team-peer-name {
  font-size: var(--fs-sm);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.workspace-team-peer-where {
  font-size: var(--fs-2xs);
  color: hsl(var(--muted-foreground));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.workspace-team-peer-acts {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
}
.workspace-team-footer {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 4px;
}
@media (max-width: 640px) {
  .workspace-pill-label {
    display: none;
  }
}
@keyframes workspace-agent-pulse {
  from { opacity: 0.45; }
  to { opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .workspace-pill-btn { transition: none; }
  .workspace-pill-av[data-working="1"]::after { animation: none; }
}
html[data-a11y-motion="reduce"] .workspace-pill-btn { transition: none; }
html[data-a11y-motion="reduce"] .workspace-pill-av[data-working="1"]::after { animation: none; }
`;

let shortcutInstalled = false;

function ensureGlobalThreadsShortcut(): void {
  if (shortcutInstalled || typeof window === 'undefined') return;
  shortcutInstalled = true;
  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.shiftKey) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
      e.preventDefault();
      openUnifiedThreadsDrawer();
    }
  });
}

function makeAvatar(doc: Document, peer: WorkspacePeer): HTMLElement {
  const av = doc.createElement('span');
  av.className = 'workspace-pill-av';
  if (peer.kind === 'agent') av.dataset.kind = 'agent';
  if (peer.working) av.dataset.working = '1';
  if (peer.color) {
    const paint = collabLabelColor(peer.color);
    av.style.background = paint.fill;
    av.style.color = paint.ink;
  }
  av.title = peer.activity ? `${peer.name} (${peer.activity})` : peer.name;
  av.textContent = collabInitials(peer.name || '?');
  return av;
}

function buildPeerRow(doc: Document, peer: WorkspacePeer, followingId: string | null, onDismiss: () => void): HTMLLIElement {
  const li = doc.createElement('li');
  li.className = 'workspace-team-peer';
  li.dataset.peerId = peer.id;

  const who = doc.createElement('div');
  who.className = 'workspace-team-peer-who';
  who.append(makeAvatar(doc, peer));

  const meta = doc.createElement('div');
  meta.className = 'workspace-team-peer-meta';
  const name = doc.createElement('span');
  name.className = 'workspace-team-peer-name';
  name.textContent = peer.kind === 'agent' ? `${peer.name} (Agent)` : peer.name;
  const where = doc.createElement('span');
  where.className = 'workspace-team-peer-where';
  where.textContent = [peer.locationLabel, peer.activity].filter(Boolean).join(' · ') || tRaw('In workspace');
  meta.append(name, where);
  who.append(meta);

  const acts = doc.createElement('div');
  acts.className = 'workspace-team-peer-acts';

  const isFollowing = followingId === peer.id || followingId === peer.userId;
  const followBtn = doc.createElement('button');
  followBtn.type = 'button';
  followBtn.className = isFollowing ? 'btn btn--sm btn--primary' : 'btn btn--sm btn--ghost';
  followBtn.dataset.act = 'peer-follow';
  followBtn.textContent = isFollowing ? tRaw('Stop') : tRaw('Follow');
  followBtn.addEventListener('click', () => {
    onDismiss();
    followWorkspacePeer(isFollowing ? null : peer.id);
  });
  acts.append(followBtn);

  if (peer.routeHash) {
    const jumpBtn = doc.createElement('button');
    jumpBtn.type = 'button';
    jumpBtn.className = 'btn btn--sm btn--ghost';
    jumpBtn.dataset.act = 'peer-jump';
    jumpBtn.textContent = tRaw('Jump');
    jumpBtn.addEventListener('click', () => {
      onDismiss();
      if (typeof window !== 'undefined') window.location.hash = peer.routeHash!;
    });
    acts.append(jumpBtn);
  }

  const msgBtn = doc.createElement('button');
  msgBtn.type = 'button';
  msgBtn.className = 'btn btn--sm btn--ghost';
  msgBtn.dataset.act = 'peer-message';
  msgBtn.textContent = tRaw('Message');
  msgBtn.addEventListener('click', () => {
    onDismiss();
    openUnifiedThreadsDrawer({
      filter: 'general',
      ...(peer.kind === 'agent'
        ? { targetAgentId: peer.userId, targetAgentName: peer.name }
        : { targetUserId: peer.userId, targetUserName: peer.name }),
    });
  });
  acts.append(msgBtn);

  li.append(who, acts);
  return li;
}

function makeActionBtn(doc: Document, label: string, glyph: IconName, primary: boolean, onClick: () => void): HTMLButtonElement {
  const btn = doc.createElement('button');
  btn.type = 'button';
  btn.className = primary ? 'btn btn--sm btn--primary' : 'btn btn--sm';
  const ic = iconNode(glyph, doc);
  if (ic) btn.append(ic);
  const span = doc.createElement('span');
  span.textContent = label;
  btn.append(span);
  btn.addEventListener('click', onClick);
  return btn;
}

export function renderTeamAgentsBody(doc: Document, host: Pick<HostV1, 'log'> | undefined, onDismiss: () => void): HTMLElement {
  const snapshot = getWorkspaceSocialSnapshot();
  const provider = getWorkspaceSocialProvider();
  const wrap = doc.createElement('div');
  wrap.className = 'workspace-team-popover';

  const head = doc.createElement('div');
  head.className = 'workspace-team-head';
  const title = doc.createElement('h3');
  title.className = 'workspace-team-title';
  title.textContent = snapshot.workspaceName || tRaw('Team & Agents');
  const peopleCount = snapshot.peers.filter(p => p.kind === 'person').length;
  const agentCount = snapshot.peers.filter(p => p.kind === 'agent').length;
  const sub = doc.createElement('p');
  sub.className = 'workspace-team-sub';
  sub.textContent = snapshot.connected
    ? tRaw('{people} online · {agents} active agents', { people: peopleCount + 1, agents: agentCount })
    : tRaw('Connect a workspace or pair an agent');
  head.append(title, sub);
  wrap.append(head);

  const onlineLabel = doc.createElement('p');
  onlineLabel.className = 'workspace-team-section-label';
  onlineLabel.textContent = tRaw('Online now');
  wrap.append(onlineLabel);

  if (snapshot.peers.length === 0) {
    const empty = doc.createElement('p');
    empty.className = 'workspace-team-sub';
    empty.textContent = tRaw('You are the only one active right now. Invite teammates or connect an agent.');
    wrap.append(empty);
  } else {
    const list = doc.createElement('ul');
    list.className = 'workspace-team-list';
    for (const peer of snapshot.peers) {
      list.append(buildPeerRow(doc, peer, snapshot.followingPeerId, onDismiss));
    }
    wrap.append(list);
  }

  const footer = doc.createElement('div');
  footer.className = 'workspace-team-footer';
  if (snapshot.canSaveLocalToShared && provider?.openInvitePeople) {
    const saveInvite = makeActionBtn(doc, tRaw('Save to shared project & invite'), 'folderUsers', true, () => {
      onDismiss();
      provider.openInvitePeople?.({ saveLocalFirst: true });
    });
    saveInvite.dataset.act = 'save-and-invite';
    footer.append(saveInvite);
  }
  if (provider?.openInvitePeople) {
    const inviteBtn = makeActionBtn(doc, tRaw('Invite people'), 'users', !snapshot.canSaveLocalToShared, () => {
      onDismiss();
      provider.openInvitePeople?.();
    });
    inviteBtn.dataset.act = 'invite-people';
    footer.append(inviteBtn);
  } else if (!snapshot.connected) {
    const connectBtn = makeActionBtn(doc, tRaw('Connect workspace'), 'link', true, () => {
      onDismiss();
      if (provider?.openConnectSheet) provider.openConnectSheet();
      else void import('./instance-sheet.ts').then(m => m.openInstanceSheet(host ?? { log: () => {} }, { start: 'connect' }));
    });
    connectBtn.dataset.act = 'connect-workspace';
    footer.append(connectBtn);
  }

  const agentsBtn = makeActionBtn(doc, tRaw('Add / Manage Agents'), 'aiSpark', false, () => {
    onDismiss();
    if (provider?.openAgentSheet) provider.openAgentSheet();
    else void import('../org/document-agents.ts').then(m => m.openUnifiedAgentSheet({ scope: 'device' }));
  });
  agentsBtn.dataset.act = 'manage-agents';
  footer.append(agentsBtn);

  const threadsBtn = makeActionBtn(doc, tRaw('Open Threads & Chat'), 'messageCircle', false, () => {
    onDismiss();
    openUnifiedThreadsDrawer();
  });
  threadsBtn.dataset.act = 'open-threads';
  footer.append(threadsBtn);

  wrap.append(footer);
  return wrap;
}

export interface WorkspacePillHandle {
  readonly el: HTMLElement;
  destroy(): void;
}

export function mountWorkspacePill(
  container: HTMLElement | null,
  host?: Pick<HostV1, 'log'>,
  opts: { beforeSelector?: string; className?: string } = {},
): WorkspacePillHandle | null {
  if (!container) return null;
  const existing = container.querySelector<HTMLElement>(':scope > .workspace-pill');
  if (existing) existing.remove();

  const doc = container.ownerDocument;
  injectStyleOnce(STYLE_ID, CSS, doc);
  ensureGlobalThreadsShortcut();

  const root = doc.createElement('div');
  root.className = opts.className ? `workspace-pill ${opts.className}` : 'workspace-pill';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', tRaw('Team and threads'));

  const primaryBtn = doc.createElement('button');
  primaryBtn.type = 'button';
  primaryBtn.className = 'workspace-pill-btn';
  primaryBtn.dataset.workspaceTrigger = '1';

  const threadsBtn = doc.createElement('button');
  threadsBtn.type = 'button';
  threadsBtn.className = 'workspace-pill-btn workspace-pill-btn--icon';
  threadsBtn.dataset.workspaceThreads = '1';
  const msgGlyph = iconNode('messageCircle', doc);
  if (msgGlyph) threadsBtn.append(msgGlyph);
  const unreadDot = doc.createElement('span');
  unreadDot.className = 'workspace-pill-unread';
  unreadDot.hidden = true;
  unreadDot.setAttribute('aria-hidden', 'true');
  threadsBtn.append(unreadDot);
  threadsBtn.addEventListener('click', () => { openUnifiedThreadsDrawer(); });

  root.append(primaryBtn, threadsBtn);
  const beforeEl = opts.beforeSelector ? container.querySelector(opts.beforeSelector) : null;
  if (beforeEl) container.insertBefore(root, beforeEl);
  else container.append(root);

  let popover: BodyPopoverHandle | null = null;
  const isPhone = (): boolean => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 640px)').matches;

  popover = mountBodyPopover(primaryBtn, (el, handle) => {
    el.replaceChildren(renderTeamAgentsBody(doc, host, () => handle.close(true)));
    return el.querySelector<HTMLElement>('button');
  }, { className: 'workspace-team-popover-host', ariaLabel: tRaw('Team and agents') });

  primaryBtn.addEventListener('click', () => {
    const snap = getWorkspaceSocialSnapshot();
    if (!snap.connected) {
      const provider = getWorkspaceSocialProvider();
      if (provider?.openConnectSheet) provider.openConnectSheet();
      else void import('./instance-sheet.ts').then(m => m.openInstanceSheet(host ?? { log: () => {} }, { start: 'connect' }));
      return;
    }
    if (isPhone()) {
      const modal = mountModal('', { className: 'modal workspace-team-sheet', ariaLabel: tRaw('Team and agents') });
      modal.el.append(renderTeamAgentsBody(doc, host, () => modal.close()));
      return;
    }
    if (popover?.isOpen()) popover.close(true);
    else popover?.open();
  });

  function sync(snap: WorkspaceSocialSnapshot): void {
    unreadDot.hidden = snap.unreadCount <= 0;
    threadsBtn.title = snap.unreadCount > 0
      ? tRaw('Threads ({n} unread)', { n: snap.unreadCount })
      : tRaw('Threads and chat');
    threadsBtn.setAttribute('aria-label', threadsBtn.title);

    primaryBtn.replaceChildren();
    if (!snap.connected) {
      delete primaryBtn.dataset.workspaceRoster;
      primaryBtn.dataset.workspaceConnect = '1';
      const usersGlyph = iconNode('users', doc);
      if (usersGlyph) primaryBtn.append(usersGlyph);
      const label = doc.createElement('span');
      label.className = 'workspace-pill-label';
      label.textContent = tRaw('Connect team');
      primaryBtn.append(label);
      primaryBtn.setAttribute('aria-label', tRaw('Connect team'));
      primaryBtn.title = tRaw('Connect team');
      return;
    }

    delete primaryBtn.dataset.workspaceConnect;
    primaryBtn.dataset.workspaceRoster = '1';
    const stack = doc.createElement('span');
    stack.className = 'workspace-pill-avatars';
    const selfPeer: WorkspacePeer = {
      id: snap.currentUser?.id ?? 'me',
      userId: snap.currentUser?.id ?? 'me',
      name: snap.currentUser?.name || snap.workspaceName || 'Me',
      kind: 'person',
    };
    const all = [selfPeer, ...snap.peers];
    const shown = all.slice(0, MAX_STACK);
    for (const p of shown) stack.append(makeAvatar(doc, p));
    if (all.length > shown.length) {
      const more = doc.createElement('span');
      more.className = 'workspace-pill-av';
      more.textContent = `+${all.length - shown.length}`;
      stack.append(more);
    }
    primaryBtn.append(stack);

    const agents = snap.peers.filter(p => p.kind === 'agent');
    if (agents.length > 0) {
      const badge = doc.createElement('span');
      badge.className = 'workspace-pill-agent-count';
      const spark = iconNode('aiSpark', doc);
      if (spark) badge.append(spark);
      const cnt = doc.createElement('span');
      cnt.textContent = String(agents.length);
      badge.append(cnt);
      primaryBtn.append(badge);
    }
    const labelText = tRaw('Team and agents ({n} online)', { n: all.length });
    primaryBtn.setAttribute('aria-label', labelText);
    primaryBtn.title = labelText;
  }

  sync(getWorkspaceSocialSnapshot());
  const unsub = subscribeWorkspaceSocial(sync);

  return {
    el: root,
    destroy() {
      unsub();
      popover?.close();
      root.remove();
    },
  };
}

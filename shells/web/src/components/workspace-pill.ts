// SPDX-License-Identifier: MPL-2.0
/**
 * Global topbar Team & Agents control + popover.
 *
 * Unconnected: a single quiet icon button on desktop topbars (hidden on phones and
 * completely hidden on solo tool stages so artwork stays untouched).
 * Connected (or active unread threads): compact stacked avatars of online people
 * and working agents + icon-only Threads toggle, opening the Team & Agents popover.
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
import { whenGone } from '../lib/when-gone.ts';

const STYLE_ID = 'workspace-pill-styles';
const MAX_STACK = 3;

registerUnifiedThreadsOpener((opts) => {
  void import('./workspace-threads-panel.ts').then(m => m.openWorkspaceThreadsPanel(opts));
});

const CSS = `
.workspace-pill {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  box-sizing: border-box;
  height: var(--chrome-h, 2.5rem);
  padding: 2px 4px;
  border-radius: var(--ui-radius-pill);
  border: 1px solid transparent;
  -webkit-backdrop-filter: var(--ui-liquid-glass-blur);
  backdrop-filter: var(--ui-liquid-glass-blur);
  background: var(--ui-liquid-glass-bg);
  box-shadow: var(--ui-effect-liquid-glass);
  color: inherit;
  font-size: var(--fs-xs);
  line-height: 1;
  transition: background var(--ui-motion-feedback), box-shadow var(--ui-motion-feedback);
}
.workspace-pill[hidden] {
  display: none;
}
.workspace-pill[data-idle="1"] {
  padding: 0;
  border-color: transparent;
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
  background: transparent;
  box-shadow: none;
}
.workspace-pill--stage {
  position: absolute;
  top: calc(var(--chrome-top, 8px) + var(--vv-top, 0px));
  inset-inline-end: calc(var(--chrome-inset, 16px) + var(--vv-right, 0px) + var(--collab-pill-offset, 0px));
  z-index: var(--z-chrome, 20);
}
.workspace-pill-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-width: calc(var(--chrome-h, 2.5rem) - 6px);
  height: calc(var(--chrome-h, 2.5rem) - 6px);
  padding: 0 6px;
  border: 0 none transparent;
  border-radius: var(--ui-radius-pill);
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: background var(--ui-motion-feedback), box-shadow var(--ui-motion-feedback), color var(--ui-motion-feedback);
}
.workspace-pill[data-idle="1"] .workspace-pill-btn {
  width: var(--chrome-h, 2.5rem);
  height: var(--chrome-h, 2.5rem);
  padding: 0;
  border-radius: var(--ui-radius-pill);
  -webkit-backdrop-filter: var(--ui-liquid-glass-blur);
  backdrop-filter: var(--ui-liquid-glass-blur);
  background: var(--ui-liquid-glass-bg);
  box-shadow: var(--ui-effect-liquid-glass);
}
.workspace-pill-btn[hidden] {
  display: none;
}
.workspace-pill-btn:hover,
.workspace-pill-btn:focus-visible,
.workspace-pill-btn[aria-expanded="true"] {
  background: var(--ui-liquid-glass-lens);
  box-shadow: var(--ui-effect-liquid-glass-lens);
  color: var(--ui-color-text-default);
}
.workspace-pill-btn:focus-visible {
  outline: 2px solid hsl(var(--ring));
  outline-offset: 2px;
}
.workspace-pill-btn svg {
  width: calc(18px * var(--a11y-fs, 1));
  height: calc(18px * var(--a11y-fs, 1));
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
.workspace-pill-unread {
  position: absolute;
  top: 4px;
  inset-inline-end: 4px;
  width: 7px;
  height: 7px;
  border-radius: var(--radius-round);
  background: hsl(var(--primary));
  box-shadow: 0 0 0 1.5px hsl(var(--card));
}
.workspace-team-popover-host {
  position: fixed;
  z-index: 100002;
  transform-origin: top right;
}
.workspace-team-popover {
  width: min(320px, calc(100vw - 16px));
  max-height: min(480px, calc(100dvh - 24px));
  overflow-y: auto;
  padding: 10px 12px;
  border-radius: var(--radius);
  border: 1px solid hsl(var(--border));
  background: hsl(var(--popover));
  color: hsl(var(--popover-foreground));
  box-shadow: var(--ui-elevation-floating);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.workspace-team-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.workspace-team-head-meta {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}
.workspace-team-gear {
  flex: none;
  padding: 4px 6px;
}
.workspace-team-title {
  margin: 0;
  font-size: var(--fs-sm);
  font-weight: 650;
}
.workspace-team-sub {
  margin: 0;
  font-size: var(--fs-2xs);
  color: hsl(var(--muted-foreground));
}
.workspace-team-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}
.workspace-team-peer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 5px 4px;
  border-bottom: 1px solid hsl(var(--border) / 0.45);
}
.workspace-team-peer:last-child {
  border-bottom: none;
}
.workspace-team-peer-who {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1 1 auto;
  padding: 2px 4px;
  border: none;
  border-radius: var(--radius-xs);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}
.workspace-team-peer-who:hover {
  background: hsl(var(--accent) / 0.55);
}
.workspace-team-peer-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 1px;
}
.workspace-team-peer-name {
  font-size: var(--fs-xs);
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
  gap: 2px;
  flex: none;
}
.workspace-team-footer {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 6px;
  border-top: 1px solid hsl(var(--border) / 0.6);
}
.workspace-team-secondary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px;
}
@media (max-width: 640px) {
  .workspace-pill[data-idle="1"] {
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

  const who = doc.createElement('button');
  who.type = 'button';
  who.className = 'workspace-team-peer-who';
  who.dataset.act = 'peer-jump';
  who.append(makeAvatar(doc, peer));

  const meta = doc.createElement('span');
  meta.className = 'workspace-team-peer-meta';
  const name = doc.createElement('span');
  name.className = 'workspace-team-peer-name';
  name.textContent = peer.kind === 'agent' ? `${peer.name} · AI` : peer.name;
  const where = doc.createElement('span');
  where.className = 'workspace-team-peer-where';
  where.textContent = [peer.locationLabel, peer.activity].filter(Boolean).join(' · ') || tRaw('Online');
  meta.append(name, where);
  who.append(meta);
  who.addEventListener('click', () => {
    onDismiss();
    if (peer.routeHash && typeof window !== 'undefined') window.location.hash = peer.routeHash;
    else followWorkspacePeer(peer.id);
  });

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

  const msgBtn = doc.createElement('button');
  msgBtn.type = 'button';
  msgBtn.className = 'btn btn--sm btn--ghost';
  msgBtn.dataset.act = 'peer-message';
  msgBtn.title = tRaw('Message {name}', { name: peer.name });
  msgBtn.setAttribute('aria-label', msgBtn.title);
  const msgIc = iconNode('messageCircle', doc);
  if (msgIc) msgBtn.append(msgIc);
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

function makeActionBtn(doc: Document, label: string, glyph: IconName, className: string, onClick: () => void): HTMLButtonElement {
  const btn = doc.createElement('button');
  btn.type = 'button';
  btn.className = className;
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
  const headMeta = doc.createElement('div');
  headMeta.className = 'workspace-team-head-meta';
  const title = doc.createElement('h3');
  title.className = 'workspace-team-title';
  title.textContent = snapshot.workspaceName || tRaw('Workspace');
  const sub = doc.createElement('p');
  sub.className = 'workspace-team-sub';
  sub.textContent = snapshot.connected
    ? tRaw('{n} active', { n: snapshot.peers.length + 1 })
    : tRaw('Local mode');
  headMeta.append(title, sub);
  head.append(headMeta);

  const settingsBtn = doc.createElement('a');
  settingsBtn.href = '#/settings?focus=instance-section';
  settingsBtn.className = 'btn btn--sm btn--ghost workspace-team-gear';
  settingsBtn.dataset.act = 'workspace-settings';
  settingsBtn.title = tRaw('Workspace settings');
  settingsBtn.setAttribute('aria-label', settingsBtn.title);
  const gearIc = iconNode('sliders', doc);
  if (gearIc) settingsBtn.append(gearIc);
  settingsBtn.addEventListener('click', () => { onDismiss(); });
  head.append(settingsBtn);
  wrap.append(head);

  if (snapshot.peers.length > 0) {
    const list = doc.createElement('ul');
    list.className = 'workspace-team-list';
    for (const peer of snapshot.peers) {
      list.append(buildPeerRow(doc, peer, snapshot.followingPeerId, onDismiss));
    }
    wrap.append(list);
  } else if (snapshot.connected) {
    const empty = doc.createElement('p');
    empty.className = 'workspace-team-sub';
    empty.textContent = tRaw('Only you right now.');
    wrap.append(empty);
  }

  const hash = typeof window !== 'undefined' ? window.location.hash : '';
  const inProjectOrSession =
    hash.startsWith('#/team/') ||
    (hash.startsWith('#/p?') && new URLSearchParams(hash.slice('#/p?'.length)).has('team'));

  const footer = doc.createElement('div');
  footer.className = 'workspace-team-footer';
  if (snapshot.canSaveLocalToShared && provider?.openInvitePeople) {
    const saveInvite = makeActionBtn(doc, tRaw('Share & invite'), 'folderUsers', 'btn btn--sm btn--primary', () => {
      onDismiss();
      provider.openInvitePeople?.({ saveLocalFirst: true });
    });
    saveInvite.dataset.act = 'save-and-invite';
    footer.append(saveInvite);
  } else if (inProjectOrSession && provider?.openInvitePeople) {
    const inviteBtn = makeActionBtn(doc, tRaw('Invite'), 'users', 'btn btn--sm btn--primary', () => {
      onDismiss();
      provider.openInvitePeople?.();
    });
    inviteBtn.dataset.act = 'invite-people';
    footer.append(inviteBtn);
  } else if (provider?.openInvitePeople) {
    const sharedBtn = makeActionBtn(doc, tRaw('Shared projects'), 'folderUsers', 'btn btn--sm btn--primary', () => {
      onDismiss();
      provider.openInvitePeople?.();
    });
    sharedBtn.dataset.act = 'shared-projects';
    footer.append(sharedBtn);
  } else if (!snapshot.connected) {
    const connectBtn = makeActionBtn(doc, tRaw('Connect workspace'), 'link', 'btn btn--sm btn--primary', () => {
      onDismiss();
      if (provider?.openConnectSheet) provider.openConnectSheet();
      else void import('./instance-sheet.ts').then(m => m.openInstanceSheet(host ?? { log: () => {} }, { start: 'connect' }));
    });
    connectBtn.dataset.act = 'connect-workspace';
    footer.append(connectBtn);
  }

  if (snapshot.connected || snapshot.peers.length > 0 || snapshot.unreadCount > 0 || provider?.openAgentSheet) {
    const secondary = doc.createElement('div');
    secondary.className = 'workspace-team-secondary';

    const agentsBtn = makeActionBtn(doc, tRaw('Agents'), 'aiSpark', 'btn btn--sm btn--ghost', () => {
      onDismiss();
      if (provider?.openAgentSheet) provider.openAgentSheet();
      else void import('../org/document-agents.ts').then(m => m.openUnifiedAgentSheet({ scope: 'device' }));
    });
    agentsBtn.dataset.act = 'manage-agents';

    const threadsBtn = makeActionBtn(doc, tRaw('Threads'), 'messageCircle', 'btn btn--sm btn--ghost', () => {
      onDismiss();
      openUnifiedThreadsDrawer();
    });
    threadsBtn.dataset.act = 'open-threads';

    secondary.append(agentsBtn, threadsBtn);
    footer.append(secondary);
  }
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

  const doc = container.ownerDocument;
  injectStyleOnce(STYLE_ID, CSS, doc);
  ensureGlobalThreadsShortcut();

  const isStage = Boolean(opts.className?.includes('workspace-pill--stage'));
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
  if (existing) {
    container.insertBefore(root, existing);
    existing.remove();
  } else {
    const beforeEl = opts.beforeSelector ? container.querySelector(opts.beforeSelector) : null;
    if (beforeEl) container.insertBefore(root, beforeEl);
    else container.append(root);
  }

  let popover: BodyPopoverHandle | null = null;
  const isPhone = (): boolean => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 640px)').matches;

  popover = mountBodyPopover(primaryBtn, (el, handle) => {
    el.replaceChildren(renderTeamAgentsBody(doc, host, () => handle.close(true)));
    return el.querySelector<HTMLElement>('button');
  }, { className: 'workspace-team-popover-host', role: 'dialog', ariaLabel: tRaw('Team and agents') });

  primaryBtn.addEventListener('click', () => {
    if (isPhone()) {
      const modal = mountModal('', { className: 'modal workspace-team-sheet', ariaLabel: tRaw('Team and agents') });
      modal.el.append(renderTeamAgentsBody(doc, host, () => modal.close()));
      return;
    }
    if (popover?.isOpen()) popover.close(true);
    else popover?.open();
  });

  function sync(snap: WorkspaceSocialSnapshot): void {
    const active = snap.connected || snap.peers.length > 0 || snap.unreadCount > 0;
    if (isStage && !active) {
      root.hidden = true;
      return;
    }
    root.hidden = false;
    if (active) delete root.dataset.idle;
    else root.dataset.idle = '1';

    unreadDot.hidden = snap.unreadCount <= 0;
    threadsBtn.hidden = !active;
    threadsBtn.title = snap.unreadCount > 0
      ? tRaw('Threads ({n} unread)', { n: snap.unreadCount })
      : tRaw('Threads (⌘J)');
    threadsBtn.setAttribute('aria-label', threadsBtn.title);

    primaryBtn.replaceChildren();
    if (!snap.connected && snap.peers.length === 0) {
      delete primaryBtn.dataset.workspaceRoster;
      primaryBtn.dataset.workspaceConnect = '1';
      const usersGlyph = iconNode('users', doc);
      if (usersGlyph) primaryBtn.append(usersGlyph);
      const tip = tRaw('Workspace, team and agents');
      primaryBtn.setAttribute('aria-label', tip);
      primaryBtn.title = tip;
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
    const labelText = tRaw('Team and agents ({n} online)', { n: all.length });
    primaryBtn.setAttribute('aria-label', labelText);
    primaryBtn.title = labelText;
  }

  sync(getWorkspaceSocialSnapshot());
  const unsub = whenGone(root, subscribeWorkspaceSocial(sync));

  return {
    el: root,
    destroy() {
      unsub();
      popover?.close();
      root.remove();
    },
  };
}

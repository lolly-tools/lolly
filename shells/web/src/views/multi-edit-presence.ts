// SPDX-License-Identifier: MPL-2.0
/**
 * Live collaborator UI for Multi-edit (`#/multi`):
 *   - Compact teammate avatar strip in `.me-gridbar` (hidden when solo)
 *   - Colored occupancy chips on every `.me-cell` a teammate is currently editing
 *   - Sidebar card status badge showing which field a teammate has focused
 *   - Calm "saved by teammate" notice with one-click reload
 */
import { collabInitials, createMultiEditPresence, type MultiEditPeer, type MultiEditPresenceHub, type SavedNotice } from '../lib/multi-edit-presence.ts';
import { t, tRaw } from '../i18n.ts';
import { announce } from '../a11y.ts';

export interface MultiEditPresenceMemberRef {
  slot: string;
  label: string;
}

export interface MultiEditPresenceUIOptions {
  viewEl: HTMLElement;
  gridBar: HTMLElement | null;
  members: readonly MultiEditPresenceMemberRef[];
  projectId: string | null;
  localName: string;
  localUserId?: string;
  onJumpToCell(index: number): void;
  onReloadRequested(): void;
}

export interface MultiEditPresenceController {
  readonly hub: MultiEditPresenceHub;
  setActive(slot: string | null, field?: string | null): void;
  setDirtySlots(slots: readonly string[]): void;
  setIdentity(name: string, userId?: string): void;
  notifySaved(slot: string): void;
  conflictingNames(slot: string): string[];
  dispose(): void;
}

function makeClientId(): string {
  try { return crypto.randomUUID(); } catch { return `me-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`; }
}

export function mountMultiEditPresence(opts: MultiEditPresenceUIOptions): MultiEditPresenceController {
  const { viewEl, gridBar, members } = opts;
  const doc = viewEl.ownerDocument;
  const indexBySlot = new Map(members.map((m, i) => [m.slot, i]));
  const labelBySlot = new Map(members.map(m => [m.slot, m.label]));

  const hub = createMultiEditPresence({
    clientId: makeClientId(),
    name: opts.localName,
    userId: opts.localUserId,
    projectId: opts.projectId,
    slots: members.map(m => m.slot),
  });

  // Collaborator strip inside `.me-gridbar` (hidden cleanly while solo).
  const barCluster = doc.createElement('div');
  barCluster.className = 'me-bar-cluster me-presence-bar';
  barCluster.setAttribute('aria-label', t('Active collaborators'));
  barCluster.hidden = true;
  if (gridBar) gridBar.prepend(barCluster);

  // Saved-by-peer notice inside `.me-gridbar`.
  const noticeEl = doc.createElement('div');
  noticeEl.className = 'me-peer-notice';
  noticeEl.setAttribute('role', 'status');
  noticeEl.setAttribute('aria-live', 'polite');
  noticeEl.hidden = true;
  const noticeText = doc.createElement('span');
  const reloadBtn = doc.createElement('button');
  reloadBtn.type = 'button';
  reloadBtn.className = 'btn btn--sm';
  reloadBtn.textContent = t('Reload');
  reloadBtn.addEventListener('click', () => {
    noticeEl.hidden = true;
    opts.onReloadRequested();
  });
  const dismissBtn = doc.createElement('button');
  dismissBtn.type = 'button';
  dismissBtn.className = 'btn btn--sm';
  dismissBtn.textContent = t('Dismiss');
  dismissBtn.addEventListener('click', () => { noticeEl.hidden = true; });
  noticeEl.append(noticeText, reloadBtn, dismissBtn);
  if (gridBar) gridBar.append(noticeEl);

  const renderPeerChip = (peer: MultiEditPeer): HTMLButtonElement => {
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'me-peer-avatar';
    btn.dataset.away = peer.away ? '1' : '0';
    btn.style.setProperty('--peer-color', peer.color);
    btn.textContent = collabInitials(peer.name);
    const slotLabel = peer.activeSlot ? (labelBySlot.get(peer.activeSlot) ?? peer.activeSlot) : '';
    const detail = slotLabel
      ? (peer.activeField ? tRaw('{name} · editing {label} ({field})', { name: peer.name, label: slotLabel, field: peer.activeField })
        : tRaw('{name} · viewing {label}', { name: peer.name, label: slotLabel }))
      : tRaw('{name} · in this project', { name: peer.name });
    btn.title = detail;
    btn.setAttribute('aria-label', detail);
    if (peer.activeSlot && indexBySlot.has(peer.activeSlot)) {
      btn.addEventListener('click', () => {
        const idx = indexBySlot.get(peer.activeSlot!);
        if (idx !== undefined) opts.onJumpToCell(idx);
      });
    } else {
      btn.disabled = true;
    }
    return btn;
  };

  const render = (peers: readonly MultiEditPeer[]) => {
    barCluster.replaceChildren();
    barCluster.hidden = peers.length === 0;
    if (peers.length) {
      const label = doc.createElement('span');
      label.className = 'me-bar-label';
      label.textContent = peers.length === 1 ? t('1 active') : tRaw('{n} active', { n: peers.length });
      barCluster.append(label);
      for (const peer of peers.slice(0, 6)) barCluster.append(renderPeerChip(peer));
    }

    members.forEach((m, i) => {
      const cell = viewEl.querySelector<HTMLElement>(`.me-cell[data-me-cell="${i}"]`);
      const card = viewEl.querySelector<HTMLDetailsElement>(`details[data-me-card="${i}"]`);
      const onCell = peers.filter(p => p.activeSlot === m.slot);
      const dirtyOthers = peers.filter(p => p.dirtySlots.includes(m.slot));

      if (cell) {
        cell.classList.toggle('is-peer-active', onCell.length > 0);
        if (onCell[0]) cell.style.setProperty('--peer-color', onCell[0].color);
        else cell.style.removeProperty('--peer-color');
        const stage = cell.querySelector<HTMLElement>('.me-stage');
        let stack = stage?.querySelector<HTMLElement>('.me-peer-stack') ?? null;
        if (!onCell.length && !dirtyOthers.length) {
          stack?.remove();
        } else if (stage) {
          if (!stack) {
            stack = doc.createElement('span');
            stack.className = 'me-peer-stack';
            stage.append(stack);
          }
          stack.replaceChildren();
          const shown = [...new Map([...onCell, ...dirtyOthers].map(p => [p.clientId, p])).values()].slice(0, 3);
          for (const p of shown) {
            const chip = doc.createElement('span');
            chip.className = 'me-peer-chip';
            chip.style.setProperty('--peer-color', p.color);
            chip.textContent = p.activeField
              ? `${collabInitials(p.name)} · ${p.activeField}`
              : (p.dirtySlots.includes(m.slot) ? `${collabInitials(p.name)} · editing` : collabInitials(p.name));
            chip.title = p.activeField
              ? tRaw('{name} is editing {field}', { name: p.name, field: p.activeField })
              : (p.dirtySlots.includes(m.slot) ? tRaw('{name} has unsaved edits', { name: p.name }) : tRaw('{name} is viewing this design', { name: p.name }));
            stack.append(chip);
          }
        }
      }

      const summary = card?.querySelector<HTMLElement>('summary');
      if (summary) {
        let badge = summary.querySelector<HTMLElement>('.me-card-peers');
        const activeText = onCell.length
          ? onCell.slice(0, 2).map(p => (p.activeField ? `${p.name}: ${p.activeField}` : p.name)).join(', ')
          : dirtyOthers.length
            ? tRaw('{name} editing', { name: dirtyOthers[0]!.name })
            : '';
        if (!activeText) {
          badge?.remove();
        } else {
          if (!badge) {
            badge = doc.createElement('span');
            badge.className = 'me-card-peers';
            summary.append(badge);
          }
          badge.style.setProperty('--peer-color', (onCell[0] ?? dirtyOthers[0])!.color);
          badge.textContent = activeText;
        }
      }
    });
  };

  const onSaved = (notice: SavedNotice) => {
    const label = labelBySlot.get(notice.slot) ?? notice.slot;
    const msg = tRaw('{name} saved {label}. Reload to see the latest changes.', { name: notice.name, label });
    noticeText.textContent = msg;
    noticeEl.hidden = false;
    announce(msg);
  };

  const unsubPeers = hub.subscribe(render);
  const unsubSaved = hub.subscribeSaved(onSaved);

  const onVisibility = () => hub.setLocal({ away: doc.hidden });
  doc.addEventListener('visibilitychange', onVisibility);

  // Track which card input the local user focuses so teammates see field-level presence.
  const onFocusIn = (ev: FocusEvent) => {
    const target = ev.target as HTMLElement | null;
    if (!target) return;
    const card = target.closest<HTMLElement>('details[data-me-card]');
    if (!card) return;
    const idx = Number(card.dataset.meCard);
    const member = members[idx];
    if (!member) return;
    const inputId = target.closest<HTMLElement>('[data-input-id]')?.dataset.inputId
      ?? target.closest<HTMLElement>('[data-design-field-id]')?.dataset.designFieldId
      ?? null;
    hub.setLocal({ activeSlot: member.slot, activeField: inputId });
  };
  viewEl.addEventListener('focusin', onFocusIn);

  hub.announce();

  return {
    hub,
    setActive(slot, field = null) {
      hub.setLocal({ activeSlot: slot, activeField: field });
    },
    setDirtySlots(slots) {
      hub.setLocal({ dirtySlots: slots });
    },
    setIdentity(name, userId) {
      hub.setIdentity(name, userId);
    },
    notifySaved(slot) {
      hub.notifySaved(slot);
    },
    conflictingNames(slot) {
      return hub.conflictingPeers(slot).map(p => p.name);
    },
    dispose() {
      unsubPeers();
      unsubSaved();
      doc.removeEventListener('visibilitychange', onVisibility);
      viewEl.removeEventListener('focusin', onFocusIn);
      barCluster.remove();
      noticeEl.remove();
      hub.destroy();
    },
  };
}

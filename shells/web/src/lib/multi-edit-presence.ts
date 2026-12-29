// SPDX-License-Identifier: MPL-2.0
/**
 * Live presence state for Multi-edit (`#/multi`).
 *
 * Tracks which teammate is viewing or editing each session slot (and optional input
 * field), whether they hold unsaved changes, and saved-slot notifications so peers
 * avoid overwriting each other's edits.
 *
 * Runs locally across browser tabs/windows via `BroadcastChannel` scoped by project
 * or overlapping session slots, and exposes `receivePeer` / `removePeer` /
 * `receiveSaved` so `lolly.work` room rosters can drive the same UI directly.
 */
import { collabInitials } from './collab-identity.ts';

export const MULTI_EDIT_PRESENCE_CHANNEL = 'lolly:multi-edit-presence';
export const MULTI_EDIT_PRESENCE_TTL_MS = 30_000;
export const MULTI_EDIT_HEARTBEAT_MS = 12_000;

const PEER_COLORS = [
  '#2f7de1',
  '#d94f70',
  '#1f9d78',
  '#d97706',
  '#7c3aed',
  '#0891b2',
  '#c026d3',
  '#65a30d',
] as const;

export function peerColorFor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = ((hash << 5) - hash + id.charCodeAt(i)) | 0;
  return PEER_COLORS[Math.abs(hash) % PEER_COLORS.length]!;
}

export { collabInitials };

export interface MultiEditPeerState {
  activeSlot: string | null;
  activeField?: string | null;
  dirtySlots?: readonly string[];
  away?: boolean;
}

export interface MultiEditPeer {
  readonly clientId: string;
  readonly name: string;
  readonly color: string;
  readonly userId?: string;
  readonly activeSlot: string | null;
  readonly activeField: string | null;
  readonly dirtySlots: readonly string[];
  readonly away: boolean;
  readonly lastSeen: number;
}

export interface SavedNotice {
  readonly from: string;
  readonly name: string;
  readonly slot: string;
  readonly at: number;
}

type WireMessage =
  | {
      type: 'presence';
      clientId: string;
      name: string;
      color: string;
      userId?: string;
      projectId: string | null;
      slots: readonly string[];
      activeSlot: string | null;
      activeField: string | null;
      dirtySlots: readonly string[];
      away: boolean;
      seq: number;
      ts: number;
    }
  | {
      type: 'leave';
      clientId: string;
      seq: number;
      ts: number;
    }
  | {
      type: 'saved';
      clientId: string;
      name: string;
      slot: string;
      projectId: string | null;
      ts: number;
    };

export interface PresenceChannelLike {
  postMessage(msg: unknown): void;
  addEventListener(type: 'message', listener: (ev: { data: unknown }) => void): void;
  removeEventListener(type: 'message', listener: (ev: { data: unknown }) => void): void;
  close(): void;
}

export interface MultiEditPresenceOptions {
  clientId: string;
  name: string;
  userId?: string;
  color?: string;
  projectId?: string | null;
  slots: readonly string[];
  now?: () => number;
  channel?: PresenceChannelLike | null;
  disableChannel?: boolean;
}

export interface MultiEditPresenceHub {
  readonly clientId: string;
  readonly color: string;
  setLocal(patch: Partial<MultiEditPeerState>): void;
  setIdentity(name: string, userId?: string): void;
  announce(): void;
  notifySaved(slot: string): void;
  peers(): readonly MultiEditPeer[];
  peersOnSlot(slot: string): readonly MultiEditPeer[];
  peersOnField(slot: string, fieldId: string): readonly MultiEditPeer[];
  conflictingPeers(slot: string): readonly MultiEditPeer[];
  receivePeer(peer: Omit<MultiEditPeer, 'lastSeen'> & { lastSeen?: number }): void;
  removePeer(clientId: string): void;
  receiveSaved(notice: SavedNotice): void;
  subscribe(fn: (peers: readonly MultiEditPeer[]) => void): () => void;
  subscribeSaved(fn: (notice: SavedNotice) => void): () => void;
  prune(): boolean;
  destroy(): void;
}

function overlapsRoom(
  msgProject: string | null,
  msgSlots: readonly string[],
  myProject: string | null,
  mySlots: ReadonlySet<string>,
): boolean {
  if (myProject && msgProject && myProject === msgProject) return true;
  return msgSlots.some(s => mySlots.has(s));
}

function makeDefaultChannel(): PresenceChannelLike | null {
  try {
    if (typeof BroadcastChannel !== 'function') return null;
    const bc = new BroadcastChannel(MULTI_EDIT_PRESENCE_CHANNEL);
    return {
      postMessage: (msg) => bc.postMessage(msg),
      addEventListener: (type, listener) => bc.addEventListener(type, listener),
      removeEventListener: (type, listener) => bc.removeEventListener(type, listener),
      close: () => bc.close(),
    };
  } catch {
    return null;
  }
}

export function createMultiEditPresence(opts: MultiEditPresenceOptions): MultiEditPresenceHub {
  const now = opts.now ?? (() => Date.now());
  const mySlots = new Set(opts.slots);
  const projectId = opts.projectId ?? null;
  let localName = opts.name || 'You';
  let localUserId = opts.userId;
  const color = opts.color ?? peerColorFor(localUserId || opts.clientId);

  let local: Required<MultiEditPeerState> = {
    activeSlot: null,
    activeField: null,
    dirtySlots: [],
    away: false,
  };
  let seq = 0;
  let destroyed = false;

  const roster = new Map<string, MultiEditPeer>();
  const latestSeq = new Map<string, number>();
  const listeners = new Set<(peers: readonly MultiEditPeer[]) => void>();
  const savedListeners = new Set<(notice: SavedNotice) => void>();

  const channel = opts.disableChannel
    ? null
    : (opts.channel !== undefined ? opts.channel : makeDefaultChannel());

  const emitPeers = () => {
    const snap = [...roster.values()];
    for (const fn of listeners) fn(snap);
  };

  const emitSaved = (notice: SavedNotice) => {
    for (const fn of savedListeners) fn(notice);
  };

  const post = (msg: WireMessage) => {
    if (destroyed || !channel) return;
    try { channel.postMessage(msg); } catch { /* channel closed */ }
  };

  const broadcast = () => {
    if (destroyed) return;
    post({
      type: 'presence',
      clientId: opts.clientId,
      name: localName,
      color,
      ...(localUserId ? { userId: localUserId } : {}),
      projectId,
      slots: [...mySlots],
      activeSlot: local.activeSlot,
      activeField: local.activeField,
      dirtySlots: [...local.dirtySlots],
      away: local.away,
      seq: ++seq,
      ts: now(),
    });
  };

  const onMessage = (ev: { data: unknown }) => {
    if (destroyed || !ev.data || typeof ev.data !== 'object') return;
    const msg = ev.data as Partial<WireMessage>;
    if (!msg.clientId || msg.clientId === opts.clientId) return;
    if (msg.type === 'leave') {
      const prevSeq = latestSeq.get(msg.clientId) ?? -1;
      if (typeof msg.seq === 'number' && msg.seq <= prevSeq) return;
      if (typeof msg.seq === 'number') latestSeq.set(msg.clientId, msg.seq);
      if (roster.delete(msg.clientId)) emitPeers();
      return;
    }
    if (msg.type === 'saved') {
      if (!msg.slot || !mySlots.has(msg.slot)) return;
      emitSaved({
        from: msg.clientId,
        name: String(msg.name || 'Teammate'),
        slot: msg.slot,
        at: typeof msg.ts === 'number' ? msg.ts : now(),
      });
      return;
    }
    if (msg.type !== 'presence') return;
    const msgSlots = Array.isArray(msg.slots) ? msg.slots.filter((s): s is string => typeof s === 'string') : [];
    const msgProject = typeof msg.projectId === 'string' ? msg.projectId : null;
    if (!overlapsRoom(msgProject, msgSlots, projectId, mySlots)) return;
    const prevSeq = latestSeq.get(msg.clientId) ?? -1;
    if (typeof msg.seq === 'number' && msg.seq <= prevSeq) return;
    if (typeof msg.seq === 'number') latestSeq.set(msg.clientId, msg.seq);
    const had = roster.has(msg.clientId);
    roster.set(msg.clientId, {
      clientId: msg.clientId,
      name: String(msg.name || 'Teammate'),
      color: typeof msg.color === 'string' && /^#[0-9a-f]{6}$/i.test(msg.color) ? msg.color : peerColorFor(msg.clientId),
      ...(typeof msg.userId === 'string' && msg.userId ? { userId: msg.userId } : {}),
      activeSlot: typeof msg.activeSlot === 'string' ? msg.activeSlot : null,
      activeField: typeof msg.activeField === 'string' ? msg.activeField : null,
      dirtySlots: Array.isArray(msg.dirtySlots) ? msg.dirtySlots.filter((s): s is string => typeof s === 'string') : [],
      away: Boolean(msg.away),
      lastSeen: now(),
    });
    emitPeers();
    // Reply promptly so a newly joined tab sees us immediately.
    if (!had) broadcast();
  };

  channel?.addEventListener('message', onMessage);

  const prune = (): boolean => {
    const cutoff = now() - MULTI_EDIT_PRESENCE_TTL_MS;
    let changed = false;
    for (const [id, peer] of roster) {
      if (peer.lastSeen < cutoff) {
        roster.delete(id);
        changed = true;
      }
    }
    if (changed) emitPeers();
    return changed;
  };

  const heartbeat = channel
    ? setInterval(() => {
        prune();
        broadcast();
      }, MULTI_EDIT_HEARTBEAT_MS)
    : null;
  if (heartbeat && typeof (heartbeat as { unref?: () => void }).unref === 'function') {
    (heartbeat as { unref: () => void }).unref();
  }

  return {
    clientId: opts.clientId,
    color,
    setLocal(patch) {
      local = {
        activeSlot: patch.activeSlot !== undefined ? patch.activeSlot : local.activeSlot,
        activeField: patch.activeField !== undefined ? patch.activeField : local.activeField,
        dirtySlots: patch.dirtySlots !== undefined ? [...patch.dirtySlots] : local.dirtySlots,
        away: patch.away !== undefined ? patch.away : local.away,
      };
      broadcast();
    },
    setIdentity(name, userId) {
      if (name) localName = name;
      if (userId !== undefined) localUserId = userId;
      broadcast();
    },
    announce() {
      broadcast();
    },
    notifySaved(slot) {
      post({
        type: 'saved',
        clientId: opts.clientId,
        name: localName,
        slot,
        projectId,
        ts: now(),
      });
    },
    peers() {
      return [...roster.values()];
    },
    peersOnSlot(slot) {
      return [...roster.values()].filter(p => p.activeSlot === slot);
    },
    peersOnField(slot, fieldId) {
      return [...roster.values()].filter(p => p.activeSlot === slot && p.activeField === fieldId);
    },
    conflictingPeers(slot) {
      return [...roster.values()].filter(p => p.dirtySlots.includes(slot));
    },
    receivePeer(peer) {
      roster.set(peer.clientId, {
        ...peer,
        lastSeen: peer.lastSeen ?? now(),
      });
      emitPeers();
    },
    removePeer(clientId) {
      if (roster.delete(clientId)) emitPeers();
    },
    receiveSaved(notice) {
      if (mySlots.has(notice.slot)) emitSaved(notice);
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
    subscribeSaved(fn) {
      savedListeners.add(fn);
      return () => { savedListeners.delete(fn); };
    },
    prune,
    destroy() {
      if (destroyed) return;
      post({ type: 'leave', clientId: opts.clientId, seq: ++seq, ts: now() });
      destroyed = true;
      if (heartbeat) clearInterval(heartbeat);
      channel?.removeEventListener('message', onMessage);
      try { channel?.close(); } catch { /* already closed */ }
      listeners.clear();
      savedListeners.clear();
      roster.clear();
    },
  };
}

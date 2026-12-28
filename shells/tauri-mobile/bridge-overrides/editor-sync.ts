// SPDX-License-Identifier: MPL-2.0
/** One device, one application. A library notice carries no records. Document
 * edits go only to another editor which has asked for the same saved slot. */
import { trackWindowUndo } from '../../web/src/lib/collab-undo.ts';
import type { EditorWindows, LibraryChange, LocalEditor } from '../../web/src/lib/editor-windows.ts';
import { isHiddenSlot } from '../../web/src/lib/batch-slots.ts';

type Field = { id: string; value: unknown; ref: string | null; tick: number; author: string };
type Body =
  | { type: 'library'; changes: LibraryChange[] }
  | { type: 'join'; key: string }
  | { type: 'leave'; key: string }
  | { type: 'welcome' | 'edit'; key: string; fields: Field[] };
export type WindowMessage = Body & { scope: string; from: string };

export interface WindowPort {
  label: string;
  scope(): string | null;
  send(message: WindowMessage, to?: string): void;
  listen(receive: (message: WindowMessage) => void): void;
  onResume(handler: () => void): void;
}

// A file or a local object URL cannot be opened in another webview. Asset
// references carry their stable id and pin, then resolve in the receiving view.
function transferable(value: unknown): unknown {
  const json = JSON.stringify(value, (name, v: unknown) => {
    if (name === 'url' && typeof v === 'string' && v.startsWith('blob:')) return undefined;
    if (v instanceof Blob || v instanceof ArrayBuffer || ArrayBuffer.isView(v)) throw new Error('Binary input');
    return v;
  });
  if (!json || json.length > 2_000_000) throw new Error('Unsupported input size');
  return JSON.parse(json);
}

function newer(next: Field, prior?: Field): boolean {
  return !prior || next.tick > prior.tick || (next.tick === prior.tick && next.author > prior.author);
}

function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => sameValue(v, b[i]));
  }
  const ak = Object.keys(a as Record<string, unknown>);
  const bk = Object.keys(b as Record<string, unknown>);
  if (ak.length !== bk.length) return false;
  return ak.every(k => Object.hasOwn(b, k) && sameValue((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
}

function linkEditor(port: WindowPort, editor: LocalEditor) {
  const scope = port.scope();
  const author = crypto.randomUUID();
  const undo = trackWindowUndo(editor.runtime);
  const fields = new Map<string, Field>();
  const peers = new Set<string>();
  const pending = new Map<string, Field>();
  const excluded = new Set(editor.excluded.map(path => path.split('.')[0]));
  const model = () => new Map(editor.runtime.getModel()
    .filter(input => input.type !== 'file' && !excluded.has(input.id))
    .map(input => [input.id, input]));
  let baseline = model();
  let clock = 0;
  let closed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let queue = Promise.resolve();
  const allowed = (field: Field) => editor.allows?.(field.id, field.value) !== false;
  function identity() {
    const slot = editor.slot();
    return slot && !isHiddenSlot(slot) ? JSON.stringify([editor.tool, editor.version, slot]) : null;
  }
  let key = identity();
  let generation = 0;
  const active = () => !closed && scope && scope === port.scope() && key && key === identity() && editor.writable();
  function join() {
    if (active() && scope && key) port.send({ type: 'join', scope, from: port.label, key });
  }
  function leave() {
    if (scope && scope === port.scope() && key) {
      for (const to of peers) port.send({ type: 'leave', scope, from: port.label, key }, to);
    }
    peers.clear();
  }
  function send(type: 'edit' | 'welcome', to: string, data: Field[]) {
    if (active() && scope && key) port.send({ type, scope, from: port.label, key, fields: data.filter(allowed) }, to);
  }
  function flush() {
    clearTimeout(timer);
    timer = undefined;
    if (pending.size) for (const peer of peers) send('edit', peer, [...pending.values()]);
    pending.clear();
  }
  function changed() {
    if (!active()) return;
    // The runtime writes by replacement. Compare references before serialising
    // anything, including the second notification after an input hook resolves.
    const current = model();
    for (const [id, input] of current) {
      const before = baseline.get(id);
      if (before && Object.is(input.value, before.value) && input.restoreTokenRef === before.restoreTokenRef) continue;
      if (editor.allows?.(id, input.value) === false) continue;
      let value: unknown;
      try { value = transferable(input.value); } catch { fields.delete(id); pending.delete(id); continue; }
      const field = { id, value, ref: input.restoreTokenRef ?? null, author, tick: ++clock };
      fields.set(id, field);
      pending.set(id, field);
    }
    baseline = current;
    if (pending.size && !timer) timer = setTimeout(flush, 60);
  }

  async function apply(incoming: Field[], receivedAt: number) {
    // Save As can switch the slot while a peer edit waits behind an input
    // hook. Even a switch back to the original slot starts a new session.
    if (receivedAt !== generation || !active()) return;
    const accepted = new Map<string, Field>();
    for (const field of incoming) {
      if (!field || !baseline.has(field.id) || !Number.isSafeInteger(field.tick) || field.tick <= 0 ||
          typeof field.author !== 'string' || (field.ref !== null && typeof field.ref !== 'string') ||
          !allowed(field) || !newer(field, accepted.get(field.id) ?? fields.get(field.id))) continue;
      clock = Math.max(clock, field.tick);
      accepted.set(field.id, field);
    }
    if (!accepted.size) return;
    // A late join may have loaded these exact values from the saved session.
    // Keep their ordering information without marking a clean document dirty.
    for (const [id, field] of accepted) {
      const prior = baseline.get(id);
      if (prior && (prior.restoreTokenRef ?? null) === field.ref && sameValue(prior.value, field.value)) {
        fields.set(id, field);
        pending.delete(id);
        accepted.delete(id);
      }
    }
    if (!accepted.size) return;
    const values = Object.fromEntries([...accepted].map(([id, field]) => [id, field.value]));
    const restoreTokenRefs = Object.fromEntries([...accepted].map(([id, field]) => [id, field.ref]));
    const resolves = [...accepted.keys()].some(id => {
      const type = baseline.get(id)?.type;
      return type === 'asset' || type === 'blocks' || !!restoreTokenRefs[id];
    });
    // applyPatch validates through the runtime and bypasses the local undo
    // recorder. It updates the model synchronously before awaiting input hooks.
    const writing = editor.runtime.applyPatch(values, { restoreTokenRefs });
    baseline = model();
    undo.received(accepted.keys());
    await writing;
    if (receivedAt !== generation || !active()) return;
    for (const [id, field] of accepted) {
      if (!newer(field, fields.get(id))) continue;
      pending.delete(id);
      fields.set(id, field);
    }
    if (resolves) await editor.runtime.resolveRefs();
    if (receivedAt !== generation || !active()) return;
    baseline = model();
    editor.applied([...accepted.keys()]);
  }

  queueMicrotask(join);
  return {
    changed, join,
    saved() {
      if (identity() !== key) {
        leave();
        generation++;
        key = identity(); fields.clear(); pending.clear();
        baseline = model(); join();
      } else { changed(); flush(); }
    },
    receive(message: WindowMessage) {
      if (message.type === 'library' || !active() || key !== message.key) return;
      if (message.type === 'leave') { peers.delete(message.from); return; }
      peers.add(message.from);
      if (message.type === 'join') {
        send('welcome', message.from, [...fields.values()]);
        return;
      }
      if (!Array.isArray(message.fields)) return;
      if (message.type === 'welcome' && fields.size) send('edit', message.from, [...fields.values()]);
      const receivedAt = generation;
      queue = queue.then(() => apply(message.fields, receivedAt)).catch(error => console.warn('[lolly] Editor update failed', error));
    },
    dispose() { flush(); leave(); closed = true; undo.dispose(); },
  };
}

/** Subscribe once per webview. Re-read the existing stores after a commit or
 * resume, including changes made while iOS had the scene suspended. */
export function createEditorWindows(port: WindowPort): EditorWindows {
  const editors = new Map<LocalEditor['runtime'], ReturnType<typeof linkEditor>>();
  const watchers = new Set<(changes: LibraryChange[]) => void>();
  let profile: Parameters<EditorWindows['profile']>[0] | undefined;
  const invalidate = (changes: LibraryChange[]) => {
    profile?.bust();
    for (const watch of watchers) watch(changes);
  };
  const pending = new Set<LibraryChange>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  function publish(change: LibraryChange) {
    pending.add(change);
    if (timer) return;
    const scope = port.scope();
    timer = setTimeout(() => {
      timer = undefined;
      const changes = [...pending];
      pending.clear();
      if (scope && scope === port.scope()) port.send({ type: 'library', changes, scope, from: port.label });
    }, 100);
  }
  port.listen(message => {
    if (!message || message.from === port.label || !message.scope || message.scope !== port.scope()) return;
    if (message.type === 'library') {
      if (Array.isArray(message.changes)) invalidate(message.changes);
    } else for (const editor of editors.values()) editor.receive(message);
  });
  port.onResume(() => {
    invalidate(['projects', 'uploads']);
    for (const editor of editors.values()) editor.join();
  });
  return {
    publish,
    profile(api) {
      profile = api;
      api.subscribe(() => publish('projects'));
    },
    watch(refresh, only) {
      let running = false, queued = false;
      const watch = (changes: LibraryChange[]) => {
        if (only && !changes.includes(only)) return;
        if (running) { queued = true; return; }
        running = true;
        void refresh().catch(error => console.warn('[lolly] Library refresh failed', error)).finally(() => {
          running = false;
          if (queued && watchers.has(watch)) { queued = false; watch(changes); }
        });
      };
      watchers.add(watch);
      return () => { watchers.delete(watch); };
    },
    mount(editor) {
      const link = linkEditor(port, editor);
      editors.set(editor.runtime, link);
      return { changed: link.changed, dispose() { editors.delete(editor.runtime); link.dispose(); } };
    },
    saved(runtime) { editors.get(runtime)?.saved(); },
  };
}

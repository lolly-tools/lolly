// SPDX-License-Identifier: MPL-2.0
/**
 * Device sync through the person's own iCloud account, in the iPhone and iPad app.
 *
 * The apps have no iCloud connection to set up: the device is already signed in. So this
 * store has no entry in lib/provider-connections.ts. {@link icloudState} asks the app
 * instead (shells/tauri-mobile/src-tauri/src/icloud.rs), and answers `unsupported` in a
 * browser, on other platforms, and in an app build without the iCloud entitlement.
 *
 * The server keeps the write condition, so two devices that save at once cannot both
 * succeed, and "nothing stored" is the server's answer rather than a file that has not
 * arrived yet.
 */
import { t } from '../i18n.ts';
import { isTauriMobileShell } from './native-shell.ts';
import { SyncConflictError, type PutOpts, type SnapshotMeta, type SyncRemote } from './sync-remote.ts';

export type ICloudState = 'unsupported' | 'signed-out' | 'ready' | 'restricted' | 'unavailable';

type Invoke = <T>(cmd: string, args?: unknown, options?: { headers: Record<string, string> }) => Promise<T>;
interface NativeMeta { rev: string; updatedAt: number; size: number }

const SNAPSHOT_PATH = 'lolly-sync/snapshot.lolly';

function invoker(): Invoke | null {
  return (globalThis as { __TAURI_INTERNALS__?: { invoke?: Invoke } }).__TAURI_INTERNALS__?.invoke ?? null;
}

let known: ICloudState = 'unsupported';

/** Ask the app whether iCloud can be used now. Never throws. */
export async function icloudState(): Promise<ICloudState> {
  const invoke = isTauriMobileShell() ? invoker() : null;
  const answer = await invoke?.<string>('icloud_status').catch(() => 'unavailable');
  known = answer === 'ready' || answer === 'signed-out' || answer === 'restricted' || answer === 'unavailable' ? answer : 'unsupported';
  return known;
}

/** Which Apple Account the device is signed in to, as iCloud's own opaque id for this app;
 *  '' when the app cannot say. A copy synced under one account is no history for another. */
export async function icloudAccount(): Promise<string> {
  const invoke = isTauriMobileShell() ? invoker() : null;
  const answer = await invoke?.<string>('icloud_account').catch(() => '');
  return typeof answer === 'string' ? answer : '';
}

/** The last answer of {@link icloudState}, for a list drawn after the question. */
export const icloudReady = (): boolean => known === 'ready';

/** The app answers with one word; each is said in the reader's language here. */
function problem(error: unknown): Error {
  const word = error instanceof Error ? error.message : String(error);
  if (word === 'conflict') return new SyncConflictError();
  if (word === 'signed-out') return new Error(t('Sign in to iCloud in the Settings app of this device, then try again.'));
  if (word === 'restricted') return new Error(t('This device or Apple Account restricts iCloud access.'));
  if (word === 'full') return new Error(t('Your iCloud storage is full.'));
  if (word === 'offline') return new Error(t('No connection to iCloud. Try again when you are online.'));
  if (word === 'busy') return new Error(t('iCloud is busy. Try again in a moment.'));
  if (word === 'too-large') return new Error(t('This copy is too large for iCloud sync.'));
  return new Error(t('iCloud could not finish. Try again.'));
}

const metaOf = (meta: NativeMeta): SnapshotMeta => ({ rev: meta.rev, updatedAt: new Date(meta.updatedAt).toISOString(), size: meta.size });

/** Undo the app's framing: a length, the meta as JSON, then the bytes. Empty: nothing stored. */
export function readFrame(buffer: ArrayBuffer): { meta: NativeMeta; bytes: Uint8Array } | null {
  if (!buffer.byteLength) return null;
  const head = new DataView(buffer).getUint32(0);
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, head))) as NativeMeta;
  return { meta, bytes: new Uint8Array(buffer, 4 + head).slice() };
}

export function icloudSyncRemote(path: string = SNAPSHOT_PATH): SyncRemote {
  const call = async <T>(cmd: string, args: unknown, options?: { headers: Record<string, string> }): Promise<T> => {
    const invoke = invoker();
    if (!invoke) throw problem('unsupported');
    try { return await invoke<T>(cmd, args, options); } catch (error) { throw problem(error); }
  };
  return {
    kind: 'icloud',
    async head() {
      const meta = await call<NativeMeta | null>('icloud_head', { path });
      return meta && metaOf(meta);
    },
    async get() {
      const stored = readFrame(await call<ArrayBuffer>('icloud_get', { path }));
      return stored && { bytes: stored.bytes, meta: metaOf(stored.meta) };
    },
    async put(bytes: Uint8Array, opts?: PutOpts) {
      const headers: Record<string, string> = { 'x-path': encodeURIComponent(path) };
      if (opts?.ifRev !== undefined) headers['x-if-rev'] = opts.ifRev ?? '';
      return metaOf(await call<NativeMeta>('icloud_put', bytes, { headers }));
    },
    async remove() { await call<void>('icloud_remove', { path }); },
    canSyncSilently: async () => (await icloudState()) === 'ready',
  };
}

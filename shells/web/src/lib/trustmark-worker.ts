// SPDX-License-Identifier: MPL-2.0
/**
 * Dedicated Web Worker for Adobe TrustMark watermark verification (`detect`) and
 * durable Content Credential embedding (`embed`).
 *
 * Keeps `onnxruntime-web` WASM session compilation and forward passes off the main
 * UI thread during `/verify` deep scans and `?durable=1` exports. IndexedDB model
 * caching and `OffscreenCanvas` (with a pure bilinear typed-array fallback) run
 * inside this worker; when `Worker` is unavailable (for example under Node or JSDOM
 * tests), `trustmark.ts` and `trustmark-embed.ts` run the exact same pipeline
 * in-realm so every test and headless caller behaves identically.
 */

import { detectTrustmarkInRealm, type TrustmarkDetection } from './trustmark.ts';
import { embedLollyDurableInRealm, type DurableEmbedOptions } from './trustmark-embed.ts';

export type TrustmarkWorkerRequest =
  | { id: number; type: 'detect'; rgba: Uint8Array; width: number; height: number; opts?: { cacheOnly?: boolean } }
  | { id: number; type: 'embed'; rgba: Uint8Array; width: number; height: number; opts?: DurableEmbedOptions };

export interface TrustmarkWorkerReply {
  id: number;
  detection?: TrustmarkDetection;
  embedded?: Uint8ClampedArray | null;
  error?: string;
}

export interface TrustmarkWorkerScope {
  postMessage: (msg: TrustmarkWorkerReply, transfer?: Transferable[]) => void;
  addEventListener: (type: 'message', fn: (e: MessageEvent<TrustmarkWorkerRequest>) => void) => void;
}

export function installTrustmarkWorker(scope: TrustmarkWorkerScope): void {
  const post = scope.postMessage.bind(scope);
  scope.addEventListener('message', (e: MessageEvent<TrustmarkWorkerRequest>) => {
    const msg = e.data;
    const { id } = msg;
    void (async (): Promise<void> => {
      try {
        if (msg.type === 'detect') {
          const detection = await detectTrustmarkInRealm(msg.rgba, msg.width, msg.height, msg.opts ?? {});
          post({ id, detection });
        } else {
          const embedded = await embedLollyDurableInRealm(msg.rgba, msg.width, msg.height, msg.opts ?? {});
          if (embedded) {
            post({ id, embedded }, [embedded.buffer]);
          } else {
            post({ id, embedded: null });
          }
        }
      } catch (err) {
        post({ id, error: err instanceof Error ? err.message : String(err) });
      }
    })();
  });
}

interface MaybeWorkerGlobal {
  WorkerGlobalScope?: unknown;
  document?: unknown;
  postMessage?: TrustmarkWorkerScope['postMessage'];
  addEventListener?: TrustmarkWorkerScope['addEventListener'];
}

const g = globalThis as typeof globalThis & MaybeWorkerGlobal;
if (typeof g.WorkerGlobalScope !== 'undefined' && typeof g.document === 'undefined' && typeof g.postMessage === 'function' && typeof g.addEventListener === 'function') {
  installTrustmarkWorker({ postMessage: g.postMessage, addEventListener: g.addEventListener });
}

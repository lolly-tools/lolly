// SPDX-License-Identifier: MPL-2.0
/**
 * Strictly opt-in Google Cast sender adapter.
 *
 * Lolly loads zero third-party Cast scripts or Google endpoints by default.
 * Callers must pass explicit user consent (`enabled: true`) before any
 * external Cast receiver URL or SDK loader is invoked.
 */
import { isValidOutputChannel, normalizeOutputBg, type OutputBg } from '../../../../engine/src/output-sync.ts';

export interface CastOptions {
  readonly enabled: boolean;
  readonly baseOrigin: string;
  readonly channel: string;
  readonly bg?: OutputBg;
}

export interface CastState {
  readonly consented: boolean;
  readonly sdkLoaded: boolean;
  readonly activeReceiverUrl: string | null;
}

/** Build the clean receiver URL for a Cast session without leaking operator state. */
export function buildCastReceiverUrl(opts: CastOptions): string | null {
  if (!opts.enabled) return null;
  if (!isValidOutputChannel(opts.channel)) return null;
  let origin: URL;
  try {
    origin = new URL(opts.baseOrigin);
  } catch {
    return null;
  }
  const proto = origin.protocol.toLowerCase();
  if (proto !== 'https:') return null;
  const bg = normalizeOutputBg(opts.bg ?? 'transparent') ?? 'transparent';
  const url = new URL(origin.origin);
  url.searchParams.set('iframe', '1');
  url.searchParams.set('_output', 'clean');
  url.searchParams.set('_channel', opts.channel);
  url.searchParams.set('_bg', bg);
  return url.href;
}

/** Create a consent-gated Cast sender controller with an injectable SDK loader. */
export function createCastSenderController(loadSdk: () => Promise<boolean>) {
  let state: CastState = { consented: false, sdkLoaded: false, activeReceiverUrl: null };
  return {
    state: () => state,
    async enable(opts: CastOptions): Promise<CastState> {
      if (!opts.enabled) {
        state = { consented: false, sdkLoaded: state.sdkLoaded, activeReceiverUrl: null };
        return state;
      }
      const receiverUrl = buildCastReceiverUrl(opts);
      if (!receiverUrl) {
        throw new Error('Cast requires HTTPS origin and a valid output channel');
      }
      const loaded = state.sdkLoaded || (await loadSdk());
      state = {
        consented: true,
        sdkLoaded: loaded,
        activeReceiverUrl: loaded ? receiverUrl : null,
      };
      return state;
    },
    disable(): CastState {
      state = { consented: false, sdkLoaded: state.sdkLoaded, activeReceiverUrl: null };
      return state;
    },
  };
}

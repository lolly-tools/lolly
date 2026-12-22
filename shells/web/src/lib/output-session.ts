// SPDX-License-Identifier: MPL-2.0
/**
 * Browser/shell wiring for live audience output surfaces.
 *
 * Bridges `_output=clean` / `_bg` / `_channel` URL boot attributes, the native
 * iOS Duo / external-display `OutputSceneBridge` (`window.__lollyOutputControl`
 * + `lolly:output-status`), BroadcastChannel fallback, and AirPlay audio route
 * selection into one small testable module.
 */
import {
  isValidOutputChannel,
  normalizeOutputBg,
  parseOutputMode,
  type OutputBg,
  type OutputMode,
} from '../../../../engine/src/output-sync.ts';
import {
  createBroadcastOutputTransport,
  createNativeOutputBridgeTransport,
  type OutputTransport,
} from './output-broadcast.ts';

export interface OutputModeParams {
  readonly mode: OutputMode | null;
  readonly bg: OutputBg | null;
  readonly channel: string | null;
}

export interface NativeOutputStatus {
  readonly outputConnected: boolean;
  readonly externalAvailable: boolean;
  readonly cameraAccessoryAvailable: boolean;
  readonly cameraAccessoryEnabled: boolean;
}

export type OutputControlWindow = Window & {
  __lollyOutputSend?: (json: string) => void;
  __lollyOutputControl?: (cmd: Record<string, unknown>) => void;
  __lollyPickAudioRoute?: () => boolean;
};

/** True when the native iOS external-display/scene bridge is injected (no popups needed). */
export function hasNativeOutputBridge(
  win: Window = typeof window !== 'undefined' ? window : ({} as Window),
): boolean {
  return typeof (win as OutputControlWindow).__lollyOutputSend === 'function';
}

const EMPTY_STATUS: NativeOutputStatus = {
  outputConnected: false,
  externalAvailable: false,
  cameraAccessoryAvailable: false,
  cameraAccessoryEnabled: false,
};

/** Read `_output`, `_bg` and `_channel` from either the query or hash query. */
export function outputParamsFromUrl(href: string): OutputModeParams {
  let url: URL;
  try {
    url = new URL(href, 'https://x.invalid/');
  } catch {
    return { mode: null, bg: null, channel: null };
  }
  const q = url.hash.indexOf('?');
  const hashParams = q >= 0 ? new URLSearchParams(url.hash.slice(q + 1)) : null;
  const pick = (name: string) => url.searchParams.get(name) ?? hashParams?.get(name) ?? null;
  const rawChannel = pick('_channel');
  return {
    mode: parseOutputMode(pick('_output')),
    bg: normalizeOutputBg(pick('_bg')),
    channel: isValidOutputChannel(rawChannel) ? rawChannel : null,
  };
}

/** Stamp `data-lolly-output="clean"` and apply a validated background colour. */
export function applyOutputModeAttr(
  root: HTMLElement | null = typeof document !== 'undefined' ? document.documentElement : null,
  href: string = typeof location !== 'undefined' ? location.href : '',
): OutputModeParams {
  const params = outputParamsFromUrl(href);
  if (root && params.mode === 'clean') {
    root.setAttribute('data-lolly-output', 'clean');
    if (params.bg) {
      root.style.setProperty('--lolly-output-bg', params.bg);
      root.style.background = params.bg;
    }
  }
  return params;
}

/** Combine native iOS output bridge and same-origin BroadcastChannel when available. */
export function createLocalOutputTransport(
  channel: string,
  win: Window = typeof window !== 'undefined' ? window : ({} as Window),
): OutputTransport | null {
  const transports: OutputTransport[] = [];
  const native = createNativeOutputBridgeTransport(win);
  if (native) transports.push(native);
  const bc = createBroadcastOutputTransport(channel);
  if (bc) transports.push(bc);
  if (transports.length === 0) return null;
  if (transports.length === 1) return transports[0]!;
  return {
    send(serialized: string): void {
      for (const tx of transports) tx.send(serialized);
    },
    subscribe(onMessage: (raw: string) => void): () => void {
      const unsubs = transports.map((tx) => tx.subscribe(onMessage));
      return () => {
        for (const u of unsubs) u();
      };
    },
    close(): void {
      for (const tx of transports) tx.close();
    },
  };
}

/** Enable or disable the iOS 27.1 `cameraCapture` scene accessory hook. */
export function setNativeCameraAccessory(
  enabled: boolean,
  win: Window = typeof window !== 'undefined' ? window : ({} as Window),
): boolean {
  const ctrl = (win as OutputControlWindow).__lollyOutputControl;
  if (typeof ctrl !== 'function') return false;
  ctrl({ action: 'setCameraAccessory', enabled });
  return true;
}

/** Ask the native iOS bridge to refresh `lolly:output-status`. */
export function queryNativeOutputStatus(
  win: Window = typeof window !== 'undefined' ? window : ({} as Window),
): boolean {
  const ctrl = (win as OutputControlWindow).__lollyOutputControl;
  if (typeof ctrl !== 'function') return false;
  ctrl({ action: 'queryStatus' });
  return true;
}

/** Return the native iOS AirPlay route picker callback when present. */
export function nativeAudioRoutePicker(
  win: Window = typeof window !== 'undefined' ? window : ({} as Window),
): (() => boolean) | undefined {
  const fn = (win as OutputControlWindow).__lollyPickAudioRoute;
  return typeof fn === 'function' ? fn : undefined;
}

/** Parse an untrusted `lolly:output-status` detail object safely. */
export function parseNativeOutputStatus(raw: unknown): NativeOutputStatus {
  if (typeof raw !== 'object' || raw === null) return EMPTY_STATUS;
  const d = raw as Record<string, unknown>;
  return {
    outputConnected: d.outputConnected === true,
    externalAvailable: d.externalAvailable === true,
    cameraAccessoryAvailable: d.cameraAccessoryAvailable === true,
    cameraAccessoryEnabled: d.cameraAccessoryEnabled === true,
  };
}

/** Subscribe to native display availability updates and request an initial snapshot. */
export function subscribeNativeOutputStatus(
  onStatus: (status: NativeOutputStatus) => void,
  win: Window = typeof window !== 'undefined' ? window : ({} as Window),
): () => void {
  const handler = (ev: Event) => {
    onStatus(parseNativeOutputStatus((ev as CustomEvent).detail));
  };
  win.addEventListener('lolly:output-status', handler);
  queryNativeOutputStatus(win);
  return () => win.removeEventListener('lolly:output-status', handler);
}

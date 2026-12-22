// SPDX-License-Identifier: MPL-2.0
/**
 * Operator and receiver transport glue over the pure `output-sync` protocol.
 *
 * Works across same-device `BroadcastChannel` windows, the iPhone Duo native
 * Swift output-scene bridge (`window.__lollyOutputSend` / `__lollyOutputReceive`),
 * loopback SSE endpoints, Noise-XX LAN lanes and WebRTC DataChannels.
 */
import {
  applyOutputMessage,
  createOutputReceiverState,
  isValidOutputChannel,
  parseOutputMessage,
  serializeOutputMessage,
  splitCuePatch,
  type OutputBg,
  type OutputLowerThird,
  type OutputMediaMeta,
  type OutputMessage,
  type OutputReceiverState,
  type OutputValue,
} from '../../../../../engine/src/output-sync.ts';

export interface OutputTransport {
  send(serialized: string): void;
  subscribe(onMessage: (raw: string) => void): () => void;
  close(): void;
}

/** Build a same-origin `BroadcastChannel` transport when the browser supports one. */
export function createBroadcastOutputTransport(channel: string): OutputTransport | null {
  if (!isValidOutputChannel(channel) || typeof BroadcastChannel === 'undefined') return null;
  const bc = new BroadcastChannel(`lolly:output:${channel}`);
  return {
    send(serialized: string): void {
      bc.postMessage(serialized);
    },
    subscribe(onMessage: (raw: string) => void): () => void {
      const listener = (ev: MessageEvent) => {
        if (typeof ev.data === 'string') onMessage(ev.data);
      };
      bc.addEventListener('message', listener);
      return () => bc.removeEventListener('message', listener);
    },
    close(): void {
      bc.close();
    },
  };
}

/** Native iOS Duo / external-display bridge injected by OutputSceneBridge.swift. */
export function createNativeOutputBridgeTransport(win: Window = window): OutputTransport | null {
  const host = win as Window & {
    __lollyOutputSend?: (json: string) => void;
    __lollyOutputReceive?: (json: string) => void;
  };
  if (typeof host.__lollyOutputSend !== 'function') return null;
  const listeners = new Set<(raw: string) => void>();
  const prev = host.__lollyOutputReceive;
  host.__lollyOutputReceive = (json: string) => {
    if (typeof json === 'string') {
      for (const fn of listeners) fn(json);
    }
    prev?.(json);
  };
  return {
    send(serialized: string): void {
      host.__lollyOutputSend?.(serialized);
    },
    subscribe(onMessage: (raw: string) => void): () => void {
      listeners.add(onMessage);
      return () => listeners.delete(onMessage);
    },
    close(): void {
      listeners.clear();
      host.__lollyOutputReceive = prev;
    },
  };
}

export interface OperatorOutputOptions {
  channel: string;
  toolId: string;
  bg?: OutputBg;
  sceneId?: string | null;
  liveKeys?: ReadonlySet<string>;
  transport: OutputTransport;
}

export function createOutputOperator(opts: OperatorOutputOptions) {
  let seq = 0;
  let toolId = opts.toolId;
  let bg: OutputBg = opts.bg ?? 'transparent';
  let held = true;
  let sceneId: string | null = opts.sceneId ?? null;
  let values: Record<string, OutputValue> = {};
  let lower: OutputLowerThird | undefined;
  let media: OutputMediaMeta | undefined;
  let closed = false;
  const liveKeys = opts.liveKeys ?? new Set<string>();

  const emit = (msg: OutputMessage): boolean => {
    if (closed) return false;
    const raw = serializeOutputMessage(msg);
    if (!raw) return false;
    opts.transport.send(raw);
    return true;
  };

  const sendSnapshot = (): boolean => emit({
    v: 1,
    type: 'snapshot',
    channel: opts.channel,
    seq: ++seq,
    toolId,
    bg,
    held,
    sceneId,
    values: { ...values },
    ...(lower ? { lower } : {}),
    ...(media ? { media } : {}),
  });

  const unsub = opts.transport.subscribe((raw) => {
    const msg = parseOutputMessage(raw);
    if (!msg || msg.channel !== opts.channel) return;
    if (msg.type === 'hello' && msg.role === 'receiver') {
      sendSnapshot();
    }
  });

  emit({ v: 1, type: 'hello', channel: opts.channel, role: 'operator', seq: 0 });

  return {
    snapshot(): boolean {
      return sendSnapshot();
    },
    applyValues(next: Record<string, OutputValue>): boolean {
      values = { ...values, ...next };
      return sendSnapshot();
    },
    /** Apply live-cue keys immediately while holding non-live keys for the next Apply. */
    editValues(patch: Record<string, OutputValue>): { staged: Record<string, OutputValue>; sentLive: boolean } {
      const { live, staged } = splitCuePatch(patch, liveKeys);
      let sentLive = false;
      const baseSeq = seq;
      const liveEntries = Object.entries(live);
      if (liveEntries.length > 0) {
        values = { ...values, ...live };
        if (seq === 0) {
          sentLive = sendSnapshot();
        } else {
          sentLive = emit({ v: 1, type: 'patch', channel: opts.channel, seq: ++seq, baseSeq, values: live });
        }
      }
      return { staged, sentLive };
    },
    cue(id: string, value: OutputValue): boolean {
      values = { ...values, [id]: value };
      return emit({ v: 1, type: 'cue', channel: opts.channel, seq: ++seq, cue: { id, value } });
    },
    setHold(nextHeld: boolean): boolean {
      held = nextHeld;
      return emit({ v: 1, type: 'hold', channel: opts.channel, seq: ++seq, held });
    },
    setScene(nextSceneId: string | null, nextLower?: OutputLowerThird): boolean {
      sceneId = nextSceneId;
      if (nextLower !== undefined) lower = nextLower;
      return emit({
        v: 1,
        type: 'scene',
        channel: opts.channel,
        seq: ++seq,
        sceneId,
        ...(nextLower !== undefined ? { lower: nextLower } : {}),
      });
    },
    setMedia(nextMedia: OutputMediaMeta | undefined): boolean {
      media = nextMedia;
      return sendSnapshot();
    },
    setBg(nextBg: OutputBg): boolean {
      bg = nextBg;
      return sendSnapshot();
    },
    setTool(nextToolId: string): void {
      toolId = nextToolId;
    },
    dispose(): void {
      if (closed) return;
      emit({ v: 1, type: 'bye', channel: opts.channel, seq: ++seq });
      closed = true;
      unsub();
      opts.transport.close();
    },
  };
}

export function createOutputReceiver(
  channel: string,
  transport: OutputTransport,
  onState: (state: OutputReceiverState) => void,
) {
  let state = createOutputReceiverState(channel);
  const sendHello = () => {
    const raw = serializeOutputMessage({ v: 1, type: 'hello', channel, role: 'receiver', seq: state.seq });
    if (raw) transport.send(raw);
  };
  const unsub = transport.subscribe((raw) => {
    const msg = parseOutputMessage(raw);
    if (!msg) return;
    const res = applyOutputMessage(state, msg);
    if (res.needsSnapshot) {
      sendHello();
      return;
    }
    if (res.accepted) {
      state = res.state;
      onState(state);
    }
  });
  onState(state);
  sendHello();
  return {
    state: () => state,
    requestSnapshot: sendHello,
    dispose(): void {
      unsub();
      transport.close();
    },
  };
}

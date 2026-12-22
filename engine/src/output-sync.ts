// SPDX-License-Identifier: MPL-2.0
/**
 * Shared state-sync protocol for live audience output surfaces (clean browser
 * sources, iPhone Duo / external displays, BroadcastChannel windows, Noise-XX
 * LAN casting, WebRTC relays and opt-in Cast receivers).
 *
 * Pure, DOM-free and platform-agnostic: every receiver validates stranger bytes
 * through `parseOutputMessage` before applying changes.
 */

export const OUTPUT_PROTOCOL_VERSION = 1 as const;
export const OUTPUT_MAX_KEY_LEN = 128;
export const OUTPUT_MAX_KEYS_PER_MSG = 128;
export const OUTPUT_MAX_TEXT_LEN = 16 * 1024;
export const OUTPUT_MAX_STRING_FIELD_LEN = 256;
export const OUTPUT_MAX_SERIALIZED_BYTES = 256 * 1024;

export type OutputMode = 'clean';
export type OutputValue = string | number | boolean | null;
export type OutputBg = 'transparent' | `#${string}`;

export interface OutputCue {
  readonly id: string;
  readonly value: OutputValue;
}

export interface OutputLowerThird {
  readonly visible: boolean;
  readonly title: string;
  readonly subtitle: string;
}

export interface OutputMediaMeta {
  readonly title: string;
  readonly artist?: string;
  readonly attribution?: string;
  readonly presetId?: string;
  readonly logoUrl?: string;
}

export type OutputMessage =
  | {
      readonly v: typeof OUTPUT_PROTOCOL_VERSION;
      readonly type: 'hello';
      readonly channel: string;
      readonly role: 'operator' | 'receiver';
      readonly seq: number;
    }
  | {
      readonly v: typeof OUTPUT_PROTOCOL_VERSION;
      readonly type: 'snapshot';
      readonly channel: string;
      readonly seq: number;
      readonly toolId: string;
      readonly bg: OutputBg;
      readonly held: boolean;
      readonly sceneId: string | null;
      readonly values: Record<string, OutputValue>;
      readonly lower?: OutputLowerThird;
      readonly media?: OutputMediaMeta;
    }
  | {
      readonly v: typeof OUTPUT_PROTOCOL_VERSION;
      readonly type: 'patch';
      readonly channel: string;
      readonly seq: number;
      readonly baseSeq: number;
      readonly values: Record<string, OutputValue>;
    }
  | {
      readonly v: typeof OUTPUT_PROTOCOL_VERSION;
      readonly type: 'cue';
      readonly channel: string;
      readonly seq: number;
      readonly cue: OutputCue;
    }
  | {
      readonly v: typeof OUTPUT_PROTOCOL_VERSION;
      readonly type: 'hold';
      readonly channel: string;
      readonly seq: number;
      readonly held: boolean;
    }
  | {
      readonly v: typeof OUTPUT_PROTOCOL_VERSION;
      readonly type: 'scene';
      readonly channel: string;
      readonly seq: number;
      readonly sceneId: string | null;
      readonly lower?: OutputLowerThird;
    }
  | {
      readonly v: typeof OUTPUT_PROTOCOL_VERSION;
      readonly type: 'bye';
      readonly channel: string;
      readonly seq: number;
    }
  | {
      readonly v: typeof OUTPUT_PROTOCOL_VERSION;
      readonly type: 'ping' | 'pong';
      readonly channel: string;
      readonly seq: number;
      readonly ts: number;
    };

export interface OutputReceiverState {
  readonly channel: string;
  readonly seq: number;
  readonly toolId: string;
  readonly bg: OutputBg;
  readonly held: boolean;
  readonly sceneId: string | null;
  readonly values: Record<string, OutputValue>;
  readonly lower: OutputLowerThird | null;
  readonly media: OutputMediaMeta | null;
  readonly connected: boolean;
}

export interface OutputApplyResult {
  readonly state: OutputReceiverState;
  readonly needsSnapshot: boolean;
  readonly accepted: boolean;
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const HEX_BG_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const SAFE_CHANNEL_RE = /^[a-zA-Z0-9._-]{1,64}$/;
const SAFE_LOGO_URL_RE = /^(?:https:\/\/|data:image\/(?:png|jpeg|webp|svg\+xml);base64,|\/catalog\/)/i;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isNonNegativeInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
}

function readBoundedString(v: unknown, maxLen: number): string | null {
  if (typeof v !== 'string') return null;
  return v.length <= maxLen ? v : null;
}

function readOutputValue(v: unknown): OutputValue | undefined {
  if (v === null || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  if (typeof v === 'string') return v.length <= OUTPUT_MAX_TEXT_LEN ? v : undefined;
  return undefined;
}

function readValueMap(raw: unknown): Record<string, OutputValue> | null {
  if (!isRecord(raw)) return null;
  const keys = Object.keys(raw);
  if (keys.length > OUTPUT_MAX_KEYS_PER_MSG) return null;
  const out: Record<string, OutputValue> = {};
  for (const key of keys) {
    if (!key || key.length > OUTPUT_MAX_KEY_LEN || FORBIDDEN_KEYS.has(key)) return null;
    const val = readOutputValue(raw[key]);
    if (val === undefined) return null;
    out[key] = val;
  }
  return out;
}

function readLowerThird(raw: unknown): OutputLowerThird | null | undefined {
  if (raw === undefined) return undefined;
  if (!isRecord(raw) || typeof raw.visible !== 'boolean') return null;
  const title = readBoundedString(raw.title, OUTPUT_MAX_STRING_FIELD_LEN);
  const subtitle = readBoundedString(raw.subtitle, OUTPUT_MAX_STRING_FIELD_LEN);
  if (title === null || subtitle === null) return null;
  return { visible: raw.visible, title, subtitle };
}

function readMediaMeta(raw: unknown): OutputMediaMeta | null | undefined {
  if (raw === undefined) return undefined;
  if (!isRecord(raw)) return null;
  const title = readBoundedString(raw.title, OUTPUT_MAX_STRING_FIELD_LEN);
  if (title === null) return null;
  const out: { title: string; artist?: string; attribution?: string; presetId?: string; logoUrl?: string } = { title };
  if (raw.artist !== undefined) {
    const artist = readBoundedString(raw.artist, OUTPUT_MAX_STRING_FIELD_LEN);
    if (artist === null) return null;
    out.artist = artist;
  }
  if (raw.attribution !== undefined) {
    const attribution = readBoundedString(raw.attribution, OUTPUT_MAX_STRING_FIELD_LEN);
    if (attribution === null) return null;
    out.attribution = attribution;
  }
  if (raw.presetId !== undefined) {
    const presetId = readBoundedString(raw.presetId, OUTPUT_MAX_KEY_LEN);
    if (presetId === null) return null;
    out.presetId = presetId;
  }
  if (raw.logoUrl !== undefined) {
    const logoUrl = readBoundedString(raw.logoUrl, OUTPUT_MAX_TEXT_LEN);
    if (logoUrl === null || !SAFE_LOGO_URL_RE.test(logoUrl)) return null;
    out.logoUrl = logoUrl;
  }
  return out;
}

/** Normalize an output background token (`transparent` or strict hex colour). */
export function normalizeOutputBg(raw: string | null | undefined): OutputBg | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.toLowerCase() === 'transparent') return 'transparent';
  const candidate = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  return HEX_BG_RE.test(candidate) ? (candidate.toLowerCase() as OutputBg) : null;
}

/** Parse the reserved `_output` URL parameter. Only `clean` activates output mode. */
export function parseOutputMode(raw: string | null | undefined): OutputMode | null {
  return typeof raw === 'string' && raw.trim().toLowerCase() === 'clean' ? 'clean' : null;
}

/** Check whether a channel id is safe for URLs, BroadcastChannel names and loopback routes. */
export function isValidOutputChannel(raw: unknown): raw is string {
  return typeof raw === 'string' && SAFE_CHANNEL_RE.test(raw);
}

/** Initial blank, held-safe receiver state. */
export function createOutputReceiverState(channel: string): OutputReceiverState {
  return {
    channel,
    seq: 0,
    toolId: '',
    bg: 'transparent',
    held: true,
    sceneId: null,
    values: {},
    lower: null,
    media: null,
    connected: false,
  };
}

/** Separate immediate live-cue keys (score, clock, round) from staged draft updates. */
export function splitCuePatch(
  patch: Record<string, OutputValue>,
  liveKeys: ReadonlySet<string>,
): { live: Record<string, OutputValue>; staged: Record<string, OutputValue> } {
  const live: Record<string, OutputValue> = {};
  const staged: Record<string, OutputValue> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (FORBIDDEN_KEYS.has(k)) continue;
    if (liveKeys.has(k)) live[k] = v;
    else staged[k] = v;
  }
  return { live, staged };
}

/** Strictly parse an untrusted JSON string or object into a typed OutputMessage. */
export function parseOutputMessage(raw: unknown): OutputMessage | null {
  let obj: unknown = raw;
  if (typeof raw === 'string') {
    if (raw.length > OUTPUT_MAX_SERIALIZED_BYTES) return null;
    try {
      obj = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!isRecord(obj)) return null;
  if (obj.v !== OUTPUT_PROTOCOL_VERSION) return null;
  if (!isValidOutputChannel(obj.channel)) return null;
  if (!isNonNegativeInt(obj.seq)) return null;
  const channel = obj.channel;
  const seq = obj.seq;

  switch (obj.type) {
    case 'hello':
      if (obj.role !== 'operator' && obj.role !== 'receiver') return null;
      return { v: 1, type: 'hello', channel, role: obj.role, seq };
    case 'snapshot': {
      const toolId = readBoundedString(obj.toolId, OUTPUT_MAX_KEY_LEN);
      const bg = normalizeOutputBg(typeof obj.bg === 'string' ? obj.bg : null);
      const values = readValueMap(obj.values);
      const lower = readLowerThird(obj.lower);
      const media = readMediaMeta(obj.media);
      const sceneId = obj.sceneId === null ? null : readBoundedString(obj.sceneId, OUTPUT_MAX_KEY_LEN);
      if (toolId === null || bg === null || typeof obj.held !== 'boolean' || values === null || lower === null || media === null || sceneId === null && obj.sceneId !== null) {
        return null;
      }
      return {
        v: 1,
        type: 'snapshot',
        channel,
        seq,
        toolId,
        bg,
        held: obj.held,
        sceneId,
        values,
        ...(lower ? { lower } : {}),
        ...(media ? { media } : {}),
      };
    }
    case 'patch': {
      if (!isNonNegativeInt(obj.baseSeq)) return null;
      const values = readValueMap(obj.values);
      if (!values) return null;
      return { v: 1, type: 'patch', channel, seq, baseSeq: obj.baseSeq, values };
    }
    case 'cue': {
      if (!isRecord(obj.cue)) return null;
      const id = readBoundedString(obj.cue.id, OUTPUT_MAX_KEY_LEN);
      const value = readOutputValue(obj.cue.value);
      if (!id || FORBIDDEN_KEYS.has(id) || value === undefined) return null;
      return { v: 1, type: 'cue', channel, seq, cue: { id, value } };
    }
    case 'hold':
      if (typeof obj.held !== 'boolean') return null;
      return { v: 1, type: 'hold', channel, seq, held: obj.held };
    case 'scene': {
      const sceneId = obj.sceneId === null ? null : readBoundedString(obj.sceneId, OUTPUT_MAX_KEY_LEN);
      const lower = readLowerThird(obj.lower);
      if ((sceneId === null && obj.sceneId !== null) || lower === null) return null;
      return { v: 1, type: 'scene', channel, seq, sceneId, ...(lower ? { lower } : {}) };
    }
    case 'bye':
      return { v: 1, type: 'bye', channel, seq };
    case 'ping':
    case 'pong':
      if (!isNonNegativeInt(obj.ts)) return null;
      return { v: 1, type: obj.type, channel, seq, ts: obj.ts };
    default:
      return null;
  }
}

/** Serialize an OutputMessage after verifying its UTF-8 size stays bounded. */
export function serializeOutputMessage(msg: OutputMessage): string | null {
  const json = JSON.stringify(msg);
  return json.length <= OUTPUT_MAX_SERIALIZED_BYTES ? json : null;
}

/** Apply one validated message with sequence ordering and gap recovery. */
export function applyOutputMessage(state: OutputReceiverState, msg: OutputMessage): OutputApplyResult {
  if (msg.channel !== state.channel) {
    return { state, needsSnapshot: false, accepted: false };
  }
  if (msg.type === 'hello') {
    return { state: { ...state, connected: true }, needsSnapshot: msg.role === 'operator' && state.seq === 0, accepted: true };
  }
  if (msg.type === 'ping' || msg.type === 'pong') {
    return { state, needsSnapshot: false, accepted: true };
  }
  if (msg.type === 'bye') {
    // Hold to black immediately on disconnect so private edits or dead frames never linger.
    return { state: { ...state, held: true, connected: false }, needsSnapshot: false, accepted: true };
  }
  if (msg.type === 'snapshot') {
    if (msg.seq < state.seq) {
      return { state, needsSnapshot: false, accepted: false };
    }
    return {
      state: {
        channel: state.channel,
        seq: msg.seq,
        toolId: msg.toolId,
        bg: msg.bg,
        held: msg.held,
        sceneId: msg.sceneId,
        values: { ...msg.values },
        lower: msg.lower ?? null,
        media: msg.media ?? null,
        connected: true,
      },
      needsSnapshot: false,
      accepted: true,
    };
  }
  if (msg.seq <= state.seq) {
    return { state, needsSnapshot: false, accepted: false };
  }
  if (msg.type === 'patch') {
    if (state.seq === 0 || msg.baseSeq !== state.seq) {
      return { state, needsSnapshot: true, accepted: false };
    }
    return {
      state: {
        ...state,
        seq: msg.seq,
        values: { ...state.values, ...msg.values },
        connected: true,
      },
      needsSnapshot: false,
      accepted: true,
    };
  }
  if (msg.type === 'cue') {
    return {
      state: {
        ...state,
        seq: msg.seq,
        values: { ...state.values, [msg.cue.id]: msg.cue.value },
        connected: true,
      },
      needsSnapshot: false,
      accepted: true,
    };
  }
  if (msg.type === 'hold') {
    return {
      state: { ...state, seq: msg.seq, held: msg.held, connected: true },
      needsSnapshot: false,
      accepted: true,
    };
  }
  if (msg.type === 'scene') {
    return {
      state: {
        ...state,
        seq: msg.seq,
        sceneId: msg.sceneId,
        ...(msg.lower !== undefined ? { lower: msg.lower } : {}),
        connected: true,
      },
      needsSnapshot: false,
      accepted: true,
    };
  }
  return { state, needsSnapshot: false, accepted: false };
}

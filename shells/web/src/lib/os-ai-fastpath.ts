// SPDX-License-Identifier: MPL-2.0
/**
 * Zero-byte OS-native and browser-builtin on-device AI fast-path adapter.
 *
 * Accelerates interactive tasks when the host operating system or browser already
 * holds an on-device model ready in NPU, GPU or Neural Engine memory:
 *   1. Apple (iOS 26, iPadOS 26, macOS 26): `window.__LOLLY_OS_AI__` or Tauri
 *      `os_ai_capabilities` for FoundationModels (`reword`, `summarize`, `routeIntent`),
 *      Vision (`matte`, `ocr`) and SpeechAnalyzer (`transcribe`).
 *   2. Android flagships (Pixel Tensor TPU and Samsung Galaxy NPU via AICore + ML Kit):
 *      `window.LollyOsAi` WebView bridge for Gemini Nano (`reword`, `summarize`,
 *      `routeIntent`), ML Kit Subject Segmentation (`matte`) and Text Recognition v2 (`ocr`).
 *   3. Chrome and Edge Built-in AI (`self.Rewriter`, `self.Summarizer`,
 *      `self.LanguageModel`), used only when `availability()` reports `'available'`
 *      or `'readily'` so Lolly never triggers an unconsented multi-GB browser download.
 *
 * Every `tryOsFast*` function returns `null` when `opts?.deterministic === true`,
 * when AI policy forbids the capability, or when no zero-wait provider is ready,
 * letting callers fall through cleanly to Lolly's pinned ONNX workers.
 */

import type { MatteFrame, MatteOpts, OcrFrame, OcrLine, OcrOpts, OcrResult } from '@lolly-tools/core/host-v1';
import { REWORD_SYSTEM_PROMPT } from '@lolly/engine';
import { aiAllowed } from './ai-policy.ts';

export type OsAiPlatform = 'apple' | 'android-aicore' | 'chrome-builtin' | 'none';

export interface OsAiCapabilities {
  platform: OsAiPlatform;
  reword: boolean;
  summarize: boolean;
  routeIntent: boolean;
  matte: boolean;
  ocr: boolean;
}

export interface OsFastOpts {
  deterministic?: boolean;
  signal?: AbortSignal;
}

export interface OsFastRewordOpts extends OsFastOpts {
  count?: number;
  task?: 'reword' | 'summarize';
  tone?: 'as-is' | 'more-formal' | 'more-casual';
}

export type OsFastOcrOpts = OcrOpts & OsFastOpts & { lang?: string };
export type OsFastMatteOpts = MatteOpts & OsFastOpts;
export type OsImageInput = Uint8Array | Uint8ClampedArray | ArrayBuffer | OcrFrame | MatteFrame;

export interface AppleOsAiBridge {
  capabilities?: Partial<Omit<OsAiCapabilities, 'platform'>> | (() => Partial<Omit<OsAiCapabilities, 'platform'>>);
  reword?(text: string, opts?: { count?: number; system?: string }): Promise<string[] | string | null> | string[] | string | null;
  summarize?(text: string): Promise<string[] | string | null> | string[] | string | null;
  routeIntent?(prompt: string, schemaJson: string): Promise<Record<string, unknown> | string | null> | Record<string, unknown> | string | null;
  ocr?(image: Uint8Array | OcrFrame, opts?: { lang?: string; singleLine?: boolean }): Promise<unknown> | unknown;
  matte?(image: Uint8Array | MatteFrame, opts?: { maxEdge?: number }): Promise<unknown> | unknown;
  transcribe?(audio: Uint8Array, opts?: { language?: string }): Promise<string | null> | string | null;
}

export interface AndroidOsAiBridge {
  capabilities?(): string | Partial<Omit<OsAiCapabilities, 'platform'>>;
  reword?(text: string, count?: number): Promise<string | string[] | null> | string | string[] | null;
  summarize?(text: string): Promise<string | string[] | null> | string | string[] | null;
  routeIntent?(prompt: string, schemaJson: string): Promise<string | Record<string, unknown> | null> | string | Record<string, unknown> | null;
  ocr?(imageBase64OrBytes: string | Uint8Array, width?: number, height?: number): Promise<unknown> | unknown;
  matte?(imageBase64OrBytes: string | Uint8Array, width?: number, height?: number): Promise<unknown> | unknown;
}

type ChromeAvailability = 'available' | 'readily' | 'downloadable' | 'downloading' | 'after-download' | 'unavailable' | 'no' | string;

interface ChromeRewriterSession {
  rewrite(text: string, opts?: { context?: string; signal?: AbortSignal }): Promise<string>;
  destroy?(): void;
}
interface ChromeRewriterStatic {
  availability?(opts?: Record<string, unknown>): Promise<ChromeAvailability>;
  capabilities?(): Promise<{ available?: ChromeAvailability }>;
  create(opts?: Record<string, unknown>): Promise<ChromeRewriterSession>;
}

interface ChromeSummarizerSession {
  summarize(text: string, opts?: { context?: string; signal?: AbortSignal }): Promise<string>;
  destroy?(): void;
}
interface ChromeSummarizerStatic {
  availability?(opts?: Record<string, unknown>): Promise<ChromeAvailability>;
  capabilities?(): Promise<{ available?: ChromeAvailability }>;
  create(opts?: Record<string, unknown>): Promise<ChromeSummarizerSession>;
}

interface ChromeLanguageModelSession {
  prompt(input: string, opts?: { responseConstraint?: Record<string, unknown>; signal?: AbortSignal }): Promise<string>;
  destroy?(): void;
}
interface ChromeLanguageModelStatic {
  availability?(opts?: Record<string, unknown>): Promise<ChromeAvailability>;
  capabilities?(): Promise<{ available?: ChromeAvailability }>;
  create(opts?: Record<string, unknown>): Promise<ChromeLanguageModelSession>;
}

interface TauriInternals {
  invoke(cmd: string, args?: Record<string, unknown>): Promise<unknown>;
}

interface OsAiGlobals {
  __LOLLY_OS_AI__?: AppleOsAiBridge;
  LollyOsAi?: AndroidOsAiBridge;
  __TAURI_INTERNALS__?: TauriInternals;
  Rewriter?: ChromeRewriterStatic;
  Summarizer?: ChromeSummarizerStatic;
  LanguageModel?: ChromeLanguageModelStatic;
  ai?: {
    rewriter?: ChromeRewriterStatic;
    summarizer?: ChromeSummarizerStatic;
    languageModel?: ChromeLanguageModelStatic;
  };
}

const NONE_CAPS: OsAiCapabilities = Object.freeze({
  platform: 'none',
  reword: false,
  summarize: false,
  routeIntent: false,
  matte: false,
  ocr: false,
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const globals = (): OsAiGlobals => globalThis as typeof globalThis & OsAiGlobals;

let cachedTauriCaps: OsAiCapabilities | null = null;
let pendingTauriProbe: Promise<OsAiCapabilities | null> | null = null;
let tauriProbeAttempted = false;

/** Optional async Tauri probe (`os_ai_capabilities`), cached once settled for sync callers. */
export async function probeTauriOsAiCapabilities(): Promise<OsAiCapabilities | null> {
  const tauri = globals().__TAURI_INTERNALS__;
  if (!tauri || typeof tauri.invoke !== 'function') return null;
  tauriProbeAttempted = true;
  try {
    const raw = await tauri.invoke('os_ai_capabilities');
    if (!isRecord(raw)) return null;
    const platform: OsAiPlatform =
      raw.platform === 'apple' ||
      raw.platform === 'android-aicore' ||
      raw.platform === 'chrome-builtin' ||
      raw.platform === 'none'
        ? raw.platform
        : 'apple';
    const resolved: OsAiCapabilities = {
      platform,
      reword: raw.reword === true,
      summarize: raw.summarize === true,
      routeIntent: raw.routeIntent === true,
      matte: raw.matte === true,
      ocr: raw.ocr === true,
    };
    cachedTauriCaps = resolved;
    return resolved;
  } catch {
    return null;
  }
}

async function resolveTauriOsAi(): Promise<{ tauri: TauriInternals; caps: OsAiCapabilities } | null> {
  const tauri = globals().__TAURI_INTERNALS__;
  if (typeof tauri?.invoke !== 'function') return null;
  let caps = cachedTauriCaps;
  if (!caps && !tauriProbeAttempted) {
    if (!pendingTauriProbe) {
      pendingTauriProbe = probeTauriOsAiCapabilities().finally(() => {
        pendingTauriProbe = null;
      });
    }
    caps = await pendingTauriProbe;
  }
  if (caps?.platform !== 'apple') return null;
  return { tauri, caps };
}

export function resetOsAiFastpathCacheForTest(): void {
  cachedTauriCaps = null;
  pendingTauriProbe = null;
  tauriProbeAttempted = false;
}

function readAndroidCaps(bridge: AndroidOsAiBridge): Partial<Omit<OsAiCapabilities, 'platform'>> | null {
  if (typeof bridge.capabilities !== 'function') return null;
  try {
    const raw = bridge.capabilities();
    if (typeof raw === 'string') {
      const parsed = JSON.parse(raw) as unknown;
      return isRecord(parsed) ? (parsed as Partial<Omit<OsAiCapabilities, 'platform'>>) : null;
    }
    return isRecord(raw) ? raw : null;
  } catch {
    return null;
  }
}

function chromeApis(): {
  rewriter?: ChromeRewriterStatic;
  summarizer?: ChromeSummarizerStatic;
  languageModel?: ChromeLanguageModelStatic;
} {
  const g = globals();
  return {
    rewriter: g.Rewriter ?? g.ai?.rewriter,
    summarizer: g.Summarizer ?? g.ai?.summarizer,
    languageModel: g.LanguageModel ?? g.ai?.languageModel,
  };
}

/** Synchronously inspect available zero-byte OS-native or browser-builtin AI surfaces. */
export function detectOsAiCapabilities(): OsAiCapabilities {
  const g = globals();

  const apple = g.__LOLLY_OS_AI__;
  if (apple && typeof apple === 'object') {
    const declared = typeof apple.capabilities === 'function' ? apple.capabilities() : apple.capabilities;
    return {
      platform: 'apple',
      reword: declared?.reword ?? typeof apple.reword === 'function',
      summarize: declared?.summarize ?? (typeof apple.summarize === 'function' || typeof apple.reword === 'function'),
      routeIntent: declared?.routeIntent ?? typeof apple.routeIntent === 'function',
      matte: declared?.matte ?? typeof apple.matte === 'function',
      ocr: declared?.ocr ?? typeof apple.ocr === 'function',
    };
  }

  if (cachedTauriCaps && cachedTauriCaps.platform !== 'none') {
    return { ...cachedTauriCaps };
  }

  const android = g.LollyOsAi;
  if (android && typeof android === 'object') {
    const declared = readAndroidCaps(android);
    return {
      platform: 'android-aicore',
      reword: declared?.reword ?? typeof android.reword === 'function',
      summarize: declared?.summarize ?? (typeof android.summarize === 'function' || typeof android.reword === 'function'),
      routeIntent: declared?.routeIntent ?? typeof android.routeIntent === 'function',
      matte: declared?.matte ?? typeof android.matte === 'function',
      ocr: declared?.ocr ?? typeof android.ocr === 'function',
    };
  }

  const chrome = chromeApis();
  const hasRewriter = typeof chrome.rewriter?.create === 'function';
  const hasSummarizer = typeof chrome.summarizer?.create === 'function';
  const hasLanguageModel = typeof chrome.languageModel?.create === 'function';
  if (hasRewriter || hasSummarizer || hasLanguageModel) {
    return {
      platform: 'chrome-builtin',
      reword: hasRewriter || hasLanguageModel,
      summarize: hasSummarizer || hasLanguageModel,
      routeIntent: hasLanguageModel,
      matte: false,
      ocr: false,
    };
  }

  return { ...NONE_CAPS };
}

async function isChromeApiImmediatelyReady(api: {
  availability?(opts?: Record<string, unknown>): Promise<ChromeAvailability>;
  capabilities?(): Promise<{ available?: ChromeAvailability }>;
} | undefined): Promise<boolean> {
  if (!api) return false;
  try {
    if (typeof api.availability === 'function') {
      const state = await api.availability();
      return state === 'available' || state === 'readily';
    }
    if (typeof api.capabilities === 'function') {
      const caps = await api.capabilities();
      return caps?.available === 'available' || caps?.available === 'readily';
    }
  } catch {
    return false;
  }
  // Never call create() when availability cannot be verified without risking a download.
  return false;
}

function normalizeStringList(raw: unknown): string[] | null {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed) as unknown;
        if (Array.isArray(parsed)) {
          const items = parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
          return items.length ? items : null;
        }
      } catch {
        // Treat as a single plain-text rewrite.
      }
    }
    return [trimmed];
  }
  if (Array.isArray(raw)) {
    const items = raw.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
    return items.length ? items : null;
  }
  return null;
}

function parseJsonObjectText(raw: unknown): Record<string, unknown> | null {
  if (isRecord(raw)) return raw;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const direct = JSON.parse(trimmed) as unknown;
    if (isRecord(direct)) return direct;
  } catch {
    const stripped = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
    try {
      const fenced = JSON.parse(stripped) as unknown;
      if (isRecord(fenced)) return fenced;
    } catch {
      return null;
    }
  }
  return null;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(encoded: string): Uint8Array {
  const clean = encoded.replace(/^data:[^,]+,/, '');
  const binary = atob(clean);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function isFrameInput(input: OsImageInput): input is OcrFrame | MatteFrame {
  return typeof input === 'object' && input !== null && 'width' in input && 'height' in input && 'data' in input;
}

function toUint8Bytes(input: OsImageInput): Uint8Array {
  if (input instanceof Uint8Array) return input;
  if (input instanceof Uint8ClampedArray) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  return new Uint8Array(input.data.buffer, input.data.byteOffset, input.data.byteLength);
}

function normalizeOcrResult(raw: unknown): OcrResult | null {
  let value: unknown = raw;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('{')) {
      try { value = JSON.parse(trimmed); } catch { /* plain text below */ }
    }
    if (typeof value === 'string') {
      const lines: OcrLine[] = trimmed
        .split(/\r?\n/)
        .filter((l) => l.trim().length > 0)
        .map((text, idx) => ({ text: text.trim(), confidence: 1, box: { x: 0, y: idx * 16, w: 100, h: 16 } }));
      return { text: lines.map((l) => l.text).join('\n'), lines, lang: 'en' };
    }
  }
  if (!isRecord(value)) return null;
  const rawLines = Array.isArray(value.lines) ? value.lines : [];
  const lines: OcrLine[] = rawLines.flatMap((entry): OcrLine[] => {
    if (!isRecord(entry) || typeof entry.text !== 'string' || !entry.text.trim()) return [];
    const box = isRecord(entry.box)
      ? {
          x: typeof entry.box.x === 'number' ? entry.box.x : 0,
          y: typeof entry.box.y === 'number' ? entry.box.y : 0,
          w:
            typeof entry.box.w === 'number'
              ? entry.box.w
              : typeof entry.box.width === 'number'
                ? entry.box.width
                : 0,
          h:
            typeof entry.box.h === 'number'
              ? entry.box.h
              : typeof entry.box.height === 'number'
                ? entry.box.height
                : 0,
        }
      : { x: 0, y: 0, w: 0, h: 0 };
    const confidence = typeof entry.confidence === 'number' ? entry.confidence : 1;
    return [{ text: entry.text.trim(), confidence, box }];
  });
  const text = typeof value.text === 'string' ? value.text : lines.map((l) => l.text).join('\n');
  const lang = typeof value.lang === 'string' && value.lang ? value.lang : 'en';
  return { text, lines, lang };
}

function normalizeMatteResult(raw: unknown, sourceFrame: MatteFrame | null): MatteFrame | Uint8Array | null {
  if (!raw) return null;
  let value: unknown = raw;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('{')) {
      try { value = JSON.parse(trimmed); } catch { return null; }
    } else {
      try {
        const bytes = base64ToBytes(trimmed);
        if (sourceFrame && bytes.byteLength === sourceFrame.width * sourceFrame.height * 4) {
          return { width: sourceFrame.width, height: sourceFrame.height, data: new Uint8ClampedArray(bytes) };
        }
        if (sourceFrame && bytes.byteLength === sourceFrame.width * sourceFrame.height) {
          const out = new Uint8ClampedArray(sourceFrame.data);
          for (let i = 0; i < bytes.byteLength; i++) out[i * 4 + 3] = bytes[i]!;
          return { width: sourceFrame.width, height: sourceFrame.height, data: out };
        }
        return bytes;
      } catch {
        return null;
      }
    }
  }
  if (value instanceof Uint8Array) {
    if (sourceFrame && value.byteLength === sourceFrame.width * sourceFrame.height * 4) {
      return { width: sourceFrame.width, height: sourceFrame.height, data: new Uint8ClampedArray(value) };
    }
    if (sourceFrame && value.byteLength === sourceFrame.width * sourceFrame.height) {
      const out = new Uint8ClampedArray(sourceFrame.data);
      for (let i = 0; i < value.byteLength; i++) out[i * 4 + 3] = value[i]!;
      return { width: sourceFrame.width, height: sourceFrame.height, data: out };
    }
    return value;
  }
  if (value instanceof Uint8ClampedArray) {
    if (sourceFrame && value.byteLength === sourceFrame.width * sourceFrame.height * 4) {
      return { width: sourceFrame.width, height: sourceFrame.height, data: new Uint8ClampedArray(value) };
    }
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  if (isRecord(value) && typeof value.width === 'number' && typeof value.height === 'number') {
    const w = value.width;
    const h = value.height;
    if (value.data instanceof Uint8ClampedArray && value.data.byteLength === w * h * 4) {
      return { width: w, height: h, data: value.data };
    }
    if (value.data instanceof Uint8Array && value.data.byteLength === w * h * 4) {
      return { width: w, height: h, data: new Uint8ClampedArray(value.data) };
    }
    if (typeof value.dataBase64 === 'string') {
      const decoded = base64ToBytes(value.dataBase64);
      if (decoded.byteLength === w * h * 4) {
        return { width: w, height: h, data: new Uint8ClampedArray(decoded) };
      }
    }
    if (Array.isArray(value.data) && value.data.length === w * h * 4) {
      return { width: w, height: h, data: Uint8ClampedArray.from(value.data.map((n) => (typeof n === 'number' ? n : 0))) };
    }
  }
  return null;
}

/** Fast-path text rewrite or summarization through Apple FoundationModels, Android AICore or ready Chrome Built-in AI. */
export async function tryOsFastReword(text: string, opts: OsFastRewordOpts = {}): Promise<string[] | null> {
  if (opts.deterministic === true || opts.signal?.aborted) return null;
  if (!aiAllowed('reword') || !text.trim()) return null;

  const g = globals();
  const count = Math.max(1, Math.min(opts.count ?? 1, 8));
  const wantSummarize = opts.task === 'summarize';

  if (g.__LOLLY_OS_AI__) {
    try {
      const raw = wantSummarize && typeof g.__LOLLY_OS_AI__.summarize === 'function'
        ? await g.__LOLLY_OS_AI__.summarize(text)
        : typeof g.__LOLLY_OS_AI__.reword === 'function'
          ? await g.__LOLLY_OS_AI__.reword(text, { count, system: REWORD_SYSTEM_PROMPT })
          : null;
      const list = normalizeStringList(raw);
      if (list) return list;
    } catch {
      // Fall through cleanly on any bridge error.
    }
  }

  if (g.LollyOsAi) {
    try {
      const raw = wantSummarize && typeof g.LollyOsAi.summarize === 'function'
        ? await g.LollyOsAi.summarize(text)
        : typeof g.LollyOsAi.reword === 'function'
          ? await g.LollyOsAi.reword(text, count)
          : null;
      const list = normalizeStringList(raw);
      if (list) return list;
    } catch {
      // Fall through cleanly on any bridge error.
    }
  }

  const desktop = await resolveTauriOsAi();
  if (desktop) {
    try {
      const raw = wantSummarize
        ? desktop.caps.summarize
          ? await desktop.tauri.invoke('os_ai_summarize', { text })
          : null
        : desktop.caps.reword
          ? await desktop.tauri.invoke('os_ai_reword', {
              text,
              count,
              system: REWORD_SYSTEM_PROMPT,
              tone: opts.tone ?? 'as-is',
            })
          : null;
      const list = normalizeStringList(raw);
      if (list) return list;
    } catch {
      // Fall through cleanly on any Tauri IPC error.
    }
  }

  const chrome = chromeApis();
  if (wantSummarize && await isChromeApiImmediatelyReady(chrome.summarizer)) {
    let session: ChromeSummarizerSession | null = null;
    try {
      session = await chrome.summarizer!.create({ type: 'tl;dr', format: 'plain-text' });
      const out = await session.summarize(text, { signal: opts.signal });
      return normalizeStringList(out);
    } catch {
      return null;
    } finally {
      session?.destroy?.();
    }
  }

  if (!wantSummarize && await isChromeApiImmediatelyReady(chrome.rewriter)) {
    let session: ChromeRewriterSession | null = null;
    try {
      session = await chrome.rewriter!.create({
        tone: opts.tone ?? 'as-is',
        format: 'plain-text',
        sharedContext: REWORD_SYSTEM_PROMPT,
      });
      const results: string[] = [];
      for (let i = 0; i < count; i++) {
        opts.signal?.throwIfAborted();
        const candidate = (await session.rewrite(text, { signal: opts.signal })).trim();
        if (candidate && !results.includes(candidate)) results.push(candidate);
      }
      return results.length ? results : null;
    } catch {
      return null;
    } finally {
      session?.destroy?.();
    }
  }

  if (await isChromeApiImmediatelyReady(chrome.languageModel)) {
    let session: ChromeLanguageModelSession | null = null;
    try {
      session = await chrome.languageModel!.create();
      const instruction = wantSummarize
        ? 'Summarize the passage below concisely in plain text without adding new facts.'
        : REWORD_SYSTEM_PROMPT;
      const reply = await session.prompt(`${instruction}\n\n<source>\n${text}\n</source>`, { signal: opts.signal });
      return normalizeStringList(reply);
    } catch {
      return null;
    } finally {
      session?.destroy?.();
    }
  }

  return null;
}

/** Fast-path structured intent routing through Apple FoundationModels, Android AICore or ready Chrome LanguageModel. */
export async function tryOsFastRouteIntent(
  prompt: string,
  schema: Record<string, unknown>,
  opts: OsFastOpts = {},
): Promise<Record<string, unknown> | null> {
  if (opts.deterministic === true || opts.signal?.aborted) return null;
  if (!aiAllowed('agents') || !prompt.trim()) return null;

  const g = globals();
  const schemaJson = JSON.stringify(schema);

  if (typeof g.__LOLLY_OS_AI__?.routeIntent === 'function') {
    try {
      const parsed = parseJsonObjectText(await g.__LOLLY_OS_AI__.routeIntent(prompt, schemaJson));
      if (parsed) return parsed;
    } catch {
      // Fall through cleanly.
    }
  }

  if (typeof g.LollyOsAi?.routeIntent === 'function') {
    try {
      const parsed = parseJsonObjectText(await g.LollyOsAi.routeIntent(prompt, schemaJson));
      if (parsed) return parsed;
    } catch {
      // Fall through cleanly.
    }
  }

  const desktop = await resolveTauriOsAi();
  if (desktop?.caps.routeIntent) {
    try {
      const parsed = parseJsonObjectText(
        await desktop.tauri.invoke('os_ai_route_intent', { prompt, schemaJson }),
      );
      if (parsed) return parsed;
    } catch {
      // Fall through cleanly.
    }
  }

  const chrome = chromeApis();
  if (await isChromeApiImmediatelyReady(chrome.languageModel)) {
    let session: ChromeLanguageModelSession | null = null;
    try {
      session = await chrome.languageModel!.create();
      const reply = await session.prompt(
        `Reply only with a JSON object matching the schema.\n\n<request>\n${prompt}\n</request>`,
        { responseConstraint: schema, signal: opts.signal },
      );
      return parseJsonObjectText(reply);
    } catch {
      return null;
    } finally {
      session?.destroy?.();
    }
  }

  return null;
}

export const tryOsFastIntent = tryOsFastRouteIntent;

/** Fast-path OCR through Apple Vision (`window.__LOLLY_OS_AI__` or Tauri) or Android ML Kit Text Recognition v2 (`window.LollyOsAi`). */
export async function tryOsFastOcr(imageInput: OsImageInput, opts: OsFastOcrOpts = {}): Promise<OcrResult | null> {
  if (opts.deterministic === true || opts.signal?.aborted) return null;
  if (!aiAllowed('ocr')) return null;

  const g = globals();
  if (typeof g.__LOLLY_OS_AI__?.ocr === 'function') {
    try {
      const payload = isFrameInput(imageInput) ? imageInput : toUint8Bytes(imageInput);
      const res = normalizeOcrResult(await g.__LOLLY_OS_AI__.ocr(payload, { lang: opts.lang, singleLine: opts.singleLine }));
      if (res) return res;
    } catch {
      // Fall through to ONNX worker.
    }
  }

  if (typeof g.LollyOsAi?.ocr === 'function') {
    try {
      const frame = isFrameInput(imageInput) ? imageInput : null;
      const b64 = bytesToBase64(toUint8Bytes(imageInput));
      const raw = frame ? await g.LollyOsAi.ocr(b64, frame.width, frame.height) : await g.LollyOsAi.ocr(b64);
      const res = normalizeOcrResult(raw);
      if (res) return res;
    } catch {
      // Fall through to ONNX worker.
    }
  }

  const desktop = await resolveTauriOsAi();
  if (desktop?.caps.ocr) {
    try {
      const frame = isFrameInput(imageInput) ? imageInput : null;
      const raw = await desktop.tauri.invoke('os_ai_ocr', {
        imageBase64: bytesToBase64(toUint8Bytes(imageInput)),
        width: frame ? frame.width : null,
        height: frame ? frame.height : null,
        lang: opts.lang ?? null,
        singleLine: opts.singleLine ?? false,
      });
      const res = normalizeOcrResult(raw);
      if (res) return res;
    } catch {
      // Fall through to ONNX worker.
    }
  }

  return null;
}

/** Fast-path subject segmentation through Apple Vision or Android ML Kit Subject Segmentation. */
export async function tryOsFastMatte(
  imageInput: OsImageInput,
  opts: OsFastMatteOpts = {},
): Promise<MatteFrame | Uint8Array | null> {
  if (opts.deterministic === true || opts.signal?.aborted) return null;
  if (!aiAllowed('matte')) return null;

  const sourceFrame: MatteFrame | null = isFrameInput(imageInput)
    ? { width: imageInput.width, height: imageInput.height, data: new Uint8ClampedArray(imageInput.data) }
    : null;
  const g = globals();

  if (typeof g.__LOLLY_OS_AI__?.matte === 'function') {
    try {
      const payload = sourceFrame ?? toUint8Bytes(imageInput);
      const res = normalizeMatteResult(await g.__LOLLY_OS_AI__.matte(payload, { maxEdge: opts.maxEdge }), sourceFrame);
      if (res) return res;
    } catch {
      // Fall through to ONNX worker.
    }
  }

  if (typeof g.LollyOsAi?.matte === 'function') {
    try {
      const bytes = toUint8Bytes(imageInput);
      const res = normalizeMatteResult(
        await g.LollyOsAi.matte(bytesToBase64(bytes), sourceFrame?.width, sourceFrame?.height),
        sourceFrame,
      );
      if (res) return res;
    } catch {
      // Fall through to ONNX worker.
    }
  }

  const desktop = await resolveTauriOsAi();
  if (desktop?.caps.matte) {
    try {
      const raw = await desktop.tauri.invoke('os_ai_matte', {
        imageBase64: bytesToBase64(toUint8Bytes(imageInput)),
        width: sourceFrame ? sourceFrame.width : null,
        height: sourceFrame ? sourceFrame.height : null,
        maxEdge: opts.maxEdge ?? null,
      });
      const res = normalizeMatteResult(raw, sourceFrame);
      if (res) return res;
    } catch {
      // Fall through to ONNX worker.
    }
  }

  return null;
}

/** Frame-typed wrapper for `lib/matter.ts`: returns a `MatteFrame` only when dimensions and RGBA bytes match. */
export async function tryOsFastMatteFrame(frame: MatteFrame, opts: OsFastMatteOpts = {}): Promise<MatteFrame | null> {
  const res = await tryOsFastMatte(frame, opts);
  if (res && !(res instanceof Uint8Array) && 'width' in res && 'height' in res && 'data' in res) {
    return res;
  }
  return null;
}

/** Optional SpeechAnalyzer fast path on Apple platforms (`window.__LOLLY_OS_AI__.transcribe`). */
export async function tryOsFastTranscribe(
  audioInput: Uint8Array | ArrayBuffer,
  opts: OsFastOpts & { language?: string } = {},
): Promise<string | null> {
  if (opts.deterministic === true || opts.signal?.aborted) return null;
  if (!aiAllowed('transcription')) return null;
  const fn = globals().__LOLLY_OS_AI__?.transcribe;
  if (typeof fn !== 'function') return null;
  try {
    const bytes = audioInput instanceof Uint8Array ? audioInput : new Uint8Array(audioInput);
    const out = await fn(bytes, { language: opts.language });
    return typeof out === 'string' && out.trim() ? out.trim() : null;
  } catch {
    return null;
  }
}

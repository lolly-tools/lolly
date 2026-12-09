// SPDX-License-Identifier: MPL-2.0
import { TOOL_INTENTS_FILE, VISUAL_INTENT_VERSION, type IntentSurfaceUnitV1, type IntentToolFactsV1 } from '@lolly-tools/core/intent-v1';
import type { AssetRef, HostV1, MatteFrame } from '@lolly-tools/core/host-v1';
import {
  analyzeTextSignals, applyModelEstimate, deriveExportFilename, humanizeText,
  IntentInvalidError, loadIntentTools, resolveIntent, suggestRewrites,
} from '@lolly/engine';
import { readDeepPng } from '../../../../engine/src/deep-png.ts';
import { buildInputModel, updateInput, type InputModelItem, type InputValue } from '../../../../engine/src/inputs.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { toU8Srgb } from '../../../../engine/src/pixels.ts';
import { packPng } from '../../../../engine/src/png.ts';
import { serializeUrlState } from '../../../../engine/src/url-mode.ts';
import { chooseFormat, getTool, isExportable, makeFetchFile } from '../bridge/tool-loader.ts';
import { aiDetectStatus, scoreAiText } from './ai-detect.ts';
import { AI_CAPABILITIES, aiAllowed, assertAiAllowed } from './ai-policy.ts';
import { makeCanvas } from './ort.ts';
import {
  detectOsAiCapabilities, probeTauriOsAiCapabilities, tryOsFastMatteFrame, tryOsFastOcr, tryOsFastReword,
} from './os-ai-fastpath.ts';
import { assistText, rewordStatus } from './reworder.ts';
import { siteToolSources } from './site-tools-context.ts';
import { siteCatalogAssets } from './site-tools-data.ts';

const RENDER_MIME: Readonly<Record<string, string>> = {
  svg: 'image/svg+xml',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
};
const MAX_RENDER_TEXT_BYTES = 2 * 1024 * 1024;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

export interface BuiltSiteToolUrl {
  href: string;
  toolUrl: string;
  query: string;
  model: InputModelItem[];
  appliedInputs: Record<string, InputValue>;
  ignoredInputs: string[];
}

/** Validate provided input values through the engine input model and build canonical URLs. */
export function buildSiteToolUrl(
  manifest: ToolManifest,
  rawInputs: Record<string, unknown> | undefined,
  opts: { format?: string; width?: number; height?: number; unit?: IntentSurfaceUnitV1 } = {},
): BuiltSiteToolUrl {
  let model = buildInputModel(manifest);
  const appliedInputs: Record<string, InputValue> = {};
  const ignoredInputs: string[] = [];
  for (const [id, raw] of Object.entries(rawInputs ?? {})) {
    if (!model.some((item) => item.id === id)) {
      ignoredInputs.push(id);
      continue;
    }
    model = updateInput(model, id, raw as InputValue);
    const updated = model.find((item) => item.id === id);
    if (updated) appliedInputs[id] = updated.value;
  }
  const dirty = model.filter((item) => item.isDirty);
  const query = serializeUrlState(dirty, {
    format: opts.format,
    width: opts.width,
    height: opts.height,
    unit: opts.unit,
    keepUserIds: true,
  });
  const encodedId = encodeURIComponent(manifest.id);
  const suffix = query ? `?${query}` : '';
  return {
    href: `#/tool/${encodedId}${suffix}`,
    toolUrl: `https://lolly.tools/t/${encodedId}${suffix}`,
    query,
    model,
    appliedInputs,
    ignoredInputs,
  };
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
  const binary = atob(encoded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

interface CatalogIndexEntry {
  id: string;
  name?: string;
  version?: string;
  deprecated?: boolean;
  inputs?: IntentToolFactsV1['inputs'];
  render?: IntentToolFactsV1['render'];
  intents?: IntentToolFactsV1['intents'];
  manifest?: ToolManifest;
}

function catalogEntries(): CatalogIndexEntry[] {
  const win = typeof window !== 'undefined' ? (window as Window & { __toolIndex?: { tools?: CatalogIndexEntry[] } }) : undefined;
  return Array.isArray(win?.__toolIndex?.tools) ? win.__toolIndex.tools : [];
}

async function resolveToolManifest(toolId: string): Promise<ToolManifest> {
  const active = siteToolSources().tool;
  if (active?.tool.manifest.id === toolId) return active.tool.manifest;
  const entries = catalogEntries();
  const entry = entries.find((item) => item.id === toolId);
  if (entries.length > 0 && !entry) throw new Error('This tool is unavailable in the current catalog.');
  if (entry?.manifest) return entry.manifest;
  if (entry && Array.isArray(entry.inputs) && entry.render && Array.isArray(entry.render.formats)) {
    try {
      return (await getTool(toolId)).manifest;
    } catch {
      return {
        id: entry.id,
        name: entry.name ?? entry.id,
        version: entry.version ?? '1.0.0',
        engineVersion: '>=1.0.0',
        description: '',
        status: 'community',
        inputs: entry.inputs as ToolManifest['inputs'],
        render: {
          width: entry.render.width ?? 1080,
          height: entry.render.height ?? 1080,
          formats: [...(entry.render.formats ?? ['svg'])] as ToolManifest['render']['formats'],
          ...(entry.render.export !== undefined ? { export: entry.render.export } : {}),
          ...(entry.render.followsCanvasSize !== undefined ? { followsCanvasSize: entry.render.followsCanvasSize } : {}),
        },
      };
    }
  }
  return (await getTool(toolId)).manifest;
}

let cachedIntentKey = '';
let cachedIntentTools: Promise<IntentToolFactsV1[]> | null = null;

async function catalogIntentTools(): Promise<{ facts: IntentToolFactsV1[]; byId: Map<string, ToolManifest> }> {
  const entries = catalogEntries();
  if (!entries.length) throw new Error('The tool catalog is still loading. Try again after the page has loaded.');
  const byId = new Map<string, ToolManifest>();
  const inlineFacts: IntentToolFactsV1[] = [];
  for (const entry of entries) {
    if (Array.isArray(entry.intents) && entry.intents.length > 0) {
      inlineFacts.push({
        id: entry.id,
        name: entry.name,
        version: entry.version,
        deprecated: entry.deprecated,
        inputs: entry.inputs,
        render: entry.render,
        intents: entry.intents,
      });
      if (entry.manifest) byId.set(entry.id, entry.manifest);
    }
  }
  if (inlineFacts.length > 0) {
    return { facts: inlineFacts, byId };
  }
  const key = entries.map((e) => `${e.id}@${e.version ?? ''}`).join(',');
  if (key !== cachedIntentKey || !cachedIntentTools) {
    cachedIntentKey = key;
    cachedIntentTools = loadIntentTools({
      ids: entries.map((e) => e.id),
      sidecar: (id) => makeFetchFile(id)(TOOL_INTENTS_FILE).catch(() => null),
      manifest: async (id) => {
        const loaded = await getTool(id);
        byId.set(id, loaded.manifest);
        return loaded.manifest as IntentToolFactsV1;
      },
    });
    cachedIntentTools.catch(() => { cachedIntentTools = null; });
  }
  const facts = await cachedIntentTools;
  return { facts, byId };
}

function buildIntentPayload(args: Record<string, unknown>): Record<string, unknown> {
  if (isRecord(args.intent)) {
    return { version: VISUAL_INTENT_VERSION, ...args.intent };
  }
  const format = typeof args.format === 'string' ? args.format : undefined;
  let surfaces: unknown[] | undefined;
  if (Array.isArray(args.surfaces)) {
    surfaces = args.surfaces.map((entry) =>
      typeof entry === 'string'
        ? { id: entry, ...(format ? { format } : {}) }
        : isRecord(entry) && format && entry.format === undefined
          ? { ...entry, format }
          : entry,
    );
  } else if (typeof args.surface === 'string') {
    surfaces = [{ id: args.surface, ...(format ? { format } : {}) }];
  } else if (isRecord(args.surface)) {
    surfaces = [{ ...args.surface, ...(format && args.surface.format === undefined ? { format } : {}) }];
  }
  return {
    version: VISUAL_INTENT_VERSION,
    ...(typeof args.purpose === 'string' ? { purpose: args.purpose } : {}),
    ...(typeof args.prompt === 'string' ? { prompt: args.prompt } : {}),
    ...(isRecord(args.content) ? { content: args.content } : {}),
    ...(typeof args.language === 'string' ? { language: args.language } : {}),
    ...(typeof args.preferToolId === 'string' ? { prefer: { toolId: args.preferToolId } } : {}),
    ...(surfaces ? { surfaces } : {}),
  };
}

/** 1. `lolly_resolve_intent`: deterministic engine intent resolution over active catalog tools. */
export async function executeResolveIntent(host: HostV1, args: Record<string, unknown>, current: () => void): Promise<unknown> {
  const payload = buildIntentPayload(args);
  const [{ facts, byId }, snapshot] = await Promise.all([
    catalogIntentTools(),
    Promise.resolve(host.tokens?.snapshot?.()).catch(() => undefined),
  ]);
  current();
  let resolution: Awaited<ReturnType<typeof resolveIntent>>;
  try {
    resolution = await resolveIntent(payload, facts, { tokenDocument: snapshot?.document });
  } catch (err) {
    if (err instanceof IntentInvalidError) {
      return { ok: false, code: 'intent.invalid', message: err.message, errors: err.errors };
    }
    throw err;
  }
  const enrichedSurfaces = await Promise.all(resolution.surfaces.map(async (surfaceResult) => {
    const chosen = surfaceResult.chosen;
    if (!chosen) return { ...surfaceResult, href: null, toolUrl: null };
    let manifest = byId.get(chosen.toolId);
    if (!manifest) {
      manifest = (await resolveToolManifest(chosen.toolId).catch(() => null)) ?? undefined;
    }
    if (!manifest) {
      const encoded = encodeURIComponent(chosen.toolId);
      return { ...surfaceResult, href: `#/tool/${encoded}`, toolUrl: `https://lolly.tools/t/${encoded}` };
    }
    const dims = chosen.sizeSetBy === 'export' ? chosen.exportDims : undefined;
    const built = buildSiteToolUrl(manifest, chosen.inputs, {
      format: chosen.format,
      width: dims?.width,
      height: dims?.height,
      unit: dims?.unit,
    });
    return { ...surfaceResult, href: built.href, toolUrl: built.toolUrl };
  }));
  current();
  const primary = enrichedSurfaces.find((s) => s.chosen) ?? null;
  return {
    ok: true,
    ...resolution,
    surfaces: enrichedSurfaces,
    href: primary?.href ?? null,
    toolUrl: primary?.toolUrl ?? null,
  };
}

/** 2. `lolly_open_tool`: navigate the active tab to `#/tool/<toolId>?...` with validated inputs. */
export async function executeOpenTool(args: Record<string, unknown>, current: () => void): Promise<unknown> {
  const toolId = String(args.toolId ?? '');
  if (!toolId) throw new Error('input.toolId is required.');
  const manifest = await resolveToolManifest(toolId);
  current();
  const built = buildSiteToolUrl(
    manifest,
    isRecord(args.inputs) ? args.inputs : undefined,
    {
      format: typeof args.format === 'string' ? args.format : undefined,
      width: typeof args.width === 'number' ? args.width : undefined,
      height: typeof args.height === 'number' ? args.height : undefined,
      unit: typeof args.unit === 'string' ? (args.unit as IntentSurfaceUnitV1) : undefined,
    },
  );
  if (typeof window !== 'undefined' && window.location) {
    window.location.hash = built.href;
  }
  return {
    ok: true,
    toolId: manifest.id,
    name: manifest.name,
    href: built.href,
    toolUrl: built.toolUrl,
    appliedInputs: built.appliedInputs,
    ignoredInputs: built.ignoredInputs,
  };
}

interface GlobalInputHook {
  __lollySetInput?: (id: string, value: InputValue) => void;
}

/** 2b. `lolly_set_tool_inputs`: update declared input values live in place on the mounted tool. */
export async function executeSetToolInputs(args: Record<string, unknown>, current: () => void): Promise<unknown> {
  const active = siteToolSources().tool;
  if (!active) {
    throw new Error('Open a tool in this tab first, or call lolly_open_tool to mount one.');
  }
  if (active.readOnly()) {
    throw new Error('This tool is open in read-only mode.');
  }
  const requestedToolId = typeof args.toolId === 'string' && args.toolId.trim() ? args.toolId.trim() : null;
  if (requestedToolId && active.tool.manifest.id !== requestedToolId) {
    throw new Error(`The open tab currently has "${active.tool.manifest.id}" mounted, not "${requestedToolId}". Call lolly_open_tool to switch tools first.`);
  }
  if (!isRecord(args.inputs)) {
    throw new Error('input.inputs must be an object.');
  }
  const updatedIds: string[] = [];
  const ignoredInputs: string[] = [];
  const globalHook = (globalThis as typeof globalThis & GlobalInputHook).__lollySetInput;
  for (const [id, raw] of Object.entries(args.inputs)) {
    if (!active.model().some((item) => item.id === id)) {
      ignoredInputs.push(id);
      continue;
    }
    if (typeof active.setInput === 'function') {
      await active.setInput(id, raw as InputValue);
    } else if (typeof globalHook === 'function') {
      globalHook(id, raw as InputValue);
    } else {
      throw new Error('This mounted tool does not accept live input updates.');
    }
    current();
    updatedIds.push(id);
  }
  const nextModel = active.model();
  const appliedInputs: Record<string, unknown> = {};
  for (const id of updatedIds) {
    const found = nextModel.find((item) => item.id === id);
    if (found) appliedInputs[id] = found.type === 'file' ? { selected: !!found.value } : found.value;
  }
  const values = Object.fromEntries(
    nextModel.map((item) => [item.id, item.type === 'file' ? { selected: !!item.value } : item.value]),
  );
  const notices = active.notices?.() ?? {};
  return {
    ok: true,
    toolId: active.tool.manifest.id,
    name: active.tool.manifest.name,
    inPlace: true,
    appliedInputs,
    ignoredInputs,
    values,
    notices,
  };
}

interface NavigatorWithGpu {
  readonly gpu?: { requestAdapter?: () => Promise<unknown> };
}

function hasWebGpu(): boolean {
  if (typeof navigator === 'undefined') return false;
  return Boolean((navigator as Navigator & NavigatorWithGpu).gpu);
}

/** 2c. `lolly_read_ai_capabilities`: report zero-byte OS/browser AI, WebGPU, policy and local utility permissions. */
export async function executeReadAiCapabilities(host: HostV1, current: () => void): Promise<unknown> {
  await probeTauriOsAiCapabilities().catch(() => null);
  current();
  const osAi = detectOsAiCapabilities();
  const webgpu = hasWebGpu();
  const wasm = typeof WebAssembly !== 'undefined';
  const policy = Object.fromEntries(AI_CAPABILITIES.map((cap) => [cap, aiAllowed(cap)]));
  const [rewordReady, aiDetectReady] = await Promise.all([
    aiAllowed('reword') ? rewordStatus().then((s) => s === 'ready').catch(() => false) : Promise.resolve(false),
    aiAllowed('ai-detect') ? aiDetectStatus().then((s) => s === 'ready').catch(() => false) : Promise.resolve(false),
  ]);
  current();
  const builtInActive = osAi.platform !== 'none'
    && (osAi.reword || osAi.summarize || osAi.routeIntent || osAi.matte || osAi.ocr);
  const utilities = {
    ocr: {
      permitted: aiAllowed('ocr'),
      builtInFastPath: osAi.ocr && aiAllowed('ocr'),
      downloadablePackAvailable: aiAllowed('ocr') && Boolean(host.ocr?.isAvailable?.() ?? wasm),
    },
    reword: {
      permitted: aiAllowed('reword'),
      builtInFastPath: osAi.reword && aiAllowed('reword'),
      downloadedModelReady: rewordReady,
      deterministicFallback: true,
    },
    synopsis: {
      permitted: aiAllowed('reword'),
      builtInFastPath: osAi.summarize && aiAllowed('reword'),
      downloadedModelReady: rewordReady,
    },
    'detect-ai': {
      permitted: true,
      modelPermitted: aiAllowed('ai-detect'),
      downloadedModelReady: aiDetectReady,
      deterministicSignals: true,
    },
    matte: {
      permitted: aiAllowed('matte'),
      builtInFastPath: osAi.matte && aiAllowed('matte'),
      downloadablePackAvailable: aiAllowed('matte') && Boolean(host.matte?.isAvailable?.() ?? wasm),
    },
  };
  const permittedUtilities = (Object.entries(utilities) as Array<[string, { permitted: boolean }]>)
    .filter(([, info]) => info.permitted)
    .map(([id]) => id);
  return {
    ok: true,
    onDevice: true,
    webgpu,
    wasm,
    builtInAi: {
      platform: osAi.platform,
      available: builtInActive,
      downloadBytes: 0,
      capabilities: {
        reword: osAi.reword,
        summarize: osAi.summarize,
        routeIntent: osAi.routeIntent,
        matte: osAi.matte,
        ocr: osAi.ocr,
      },
    },
    policy,
    utilities,
    permittedUtilities,
  };
}

/** 3. `lolly_render_tool`: headlessly mount, render and export a catalog tool on-device. */
export async function executeRenderTool(host: HostV1, args: Record<string, unknown>, current: () => void): Promise<unknown> {
  const toolId = String(args.toolId ?? '');
  if (!toolId) throw new Error('input.toolId is required.');
  const manifest = await resolveToolManifest(toolId);
  current();
  if (!isExportable(manifest)) {
    throw new Error(`"${manifest.name}" is render-only and cannot be exported.`);
  }
  const requestedFormat = typeof args.format === 'string' ? args.format : undefined;
  const format = chooseFormat(manifest, requestedFormat);
  const mimeType = RENDER_MIME[format] ?? 'application/octet-stream';
  const unit = (typeof args.unit === 'string' ? args.unit : 'px') as IntentSurfaceUnitV1;
  const width = typeof args.width === 'number' && args.width > 0 ? args.width : undefined;
  const height = typeof args.height === 'number' && args.height > 0 ? args.height : undefined;
  const built = buildSiteToolUrl(manifest, isRecord(args.inputs) ? args.inputs : undefined, {
    format,
    width,
    height,
    unit,
  });
  const { renderRowToBlob } = await import('../pro/render-export.ts');
  const rendered = await renderRowToBlob(
    { toolId: manifest.id, values: built.appliedInputs },
    host,
    { format, width, height, unit },
  );
  current();
  const actualFormat = rendered.format || format;
  const actualMime = RENDER_MIME[actualFormat] ?? mimeType;
  const bytes = new Uint8Array(await rendered.blob.arrayBuffer());
  if (bytes.byteLength > MAX_RENDER_TEXT_BYTES) {
    throw new Error('The rendered file exceeds the 2 MB inline site-tool response budget. Use download: true or a smaller size.');
  }
  const dataUrlOrText = actualFormat === 'svg'
    ? new TextDecoder('utf-8').decode(bytes)
    : `data:${actualMime};base64,${bytesToBase64(bytes)}`;
  let downloaded = false;
  const { download } = args;
  if (download === true) {
    const stem = deriveExportFilename(manifest, built.appliedInputs) || manifest.id;
    await host.export.download(rendered.blob, `${stem}.${actualFormat}`);
    downloaded = true;
  }
  return {
    ok: true,
    toolId: manifest.id,
    format: actualFormat,
    mimeType: actualMime,
    byteLength: bytes.byteLength,
    dataUrlOrText,
    downloaded,
  };
}

async function decodeImageSourceToFrame(
  host: HostV1,
  imageArg: string,
  scopeArg: unknown,
): Promise<{ bytes: Uint8Array; frame: { width: number; height: number; data: Uint8ClampedArray } }> {
  let bytes: Uint8Array;
  if (/^data:image\/[a-z0-9.+-]+;base64,/i.test(imageArg)) {
    const comma = imageArg.indexOf(',');
    bytes = base64ToBytes(imageArg.slice(comma + 1));
  } else if (/^data:/i.test(imageArg) || /^https?:/i.test(imageArg) || /^blob:/i.test(imageArg)) {
    throw new Error('Supply a base64 data:image/... URL or an asset id in the selected scope.');
  } else {
    let allowed: AssetRef[] = [];
    if (scopeArg === 'uploads') {
      const api = host.assets as HostV1['assets'] & { _listUserAssets?(): Promise<AssetRef[]> };
      allowed = (await api._listUserAssets?.() ?? []).filter((ref) => !ref.id.startsWith('user/team/'));
    } else if (!scopeArg || scopeArg === 'catalog') {
      allowed = await siteCatalogAssets(host);
    } else {
      throw new Error('On-device image utilities support uploads or catalog asset ids, or a base64 data:image/... URL.');
    }
    const found = allowed.find((ref) => ref.id === imageArg);
    if (!found) throw new Error('This image asset is unavailable in the requested scope.');
    if (!host.assets.bytes) throw new Error('This shell cannot read raw asset bytes.');
    bytes = await host.assets.bytes(found.id);
  }
  if (typeof createImageBitmap !== 'function') {
    try {
      const deep = readDeepPng(bytes);
      if (deep) {
        return { bytes, frame: { width: deep.width, height: deep.height, data: toU8Srgb(deep) } };
      }
    } catch {
      // Fall back to raw bytes when PNG parsing is inapplicable.
    }
    return { bytes, frame: { width: 0, height: 0, data: new Uint8ClampedArray(0) } };
  }
  const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
  try {
    const canvas = makeCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | null;
    if (!ctx) throw new Error('Canvas 2D context is unavailable for image decoding.');
    ctx.drawImage(bitmap, 0, 0);
    const imageData = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    return { bytes, frame: { width: bitmap.width, height: bitmap.height, data: imageData.data } };
  } finally {
    bitmap.close();
  }
}

/** 4. `lolly_run_utility`: run on-device OCR, reword, synopsis or AI text analysis. */
export async function executeRunUtility(host: HostV1, args: Record<string, unknown>, current: () => void): Promise<unknown> {
  const utility = String(args.utility ?? '');
  const deterministic = args.deterministic === true;

  if (utility === 'detect-ai') {
    const text = typeof args.text === 'string' ? args.text : '';
    if (!text.trim()) throw new Error('input.text is required for detect-ai.');
    let report = analyzeTextSignals(text, { source: 'digital' });
    let modelUsed = false;
    if (!deterministic && (await aiDetectStatus().catch(() => 'unstaged')) === 'ready') {
      const estimate = await scoreAiText(text).catch(() => null);
      if (estimate) {
        report = applyModelEstimate(report, estimate);
        modelUsed = true;
      }
    }
    current();
    return {
      ok: true,
      utility: 'detect-ai',
      onDevice: true,
      score: report.score,
      band: report.band,
      modelUsed,
      findingsCount: report.findings.length,
      findings: report.findings.slice(0, 20),
    };
  }

  if (utility === 'reword' || utility === 'synopsis') {
    const text = typeof args.text === 'string' ? args.text : '';
    if (!text.trim()) throw new Error(`input.text is required for ${utility}.`);
    assertAiAllowed('reword');
    const fast = await tryOsFastReword(text, {
      task: utility === 'synopsis' ? 'summarize' : 'reword',
      deterministic,
    });
    if (fast && fast.length > 0) {
      current();
      return { ok: true, utility, onDevice: true, provider: 'os-native', candidates: fast };
    }
    if (!deterministic && (await rewordStatus().catch(() => 'unstaged')) === 'ready') {
      const candidates = await assistText(text, utility === 'synopsis' ? 'synopsis' : 'rewrite').done;
      current();
      return { ok: true, utility, onDevice: true, provider: 'local-onnx', candidates };
    }
    if (utility === 'reword') {
      const cleaned = humanizeText(text);
      const suggestions = suggestRewrites(cleaned.text);
      current();
      return {
        ok: true,
        utility: 'reword',
        onDevice: true,
        provider: 'deterministic-rules',
        candidates: [cleaned.text],
        suggestions: suggestions.slice(0, 20),
      };
    }
    throw new Error('The local synopsis model is not downloaded on this device yet. Open Profile, Available offline to download Rewriter model.');
  }

  if (utility === 'ocr') {
    const image = typeof args.image === 'string' ? args.image : '';
    if (!image.trim()) throw new Error('input.image is required for ocr.');
    assertAiAllowed('ocr');
    const decoded = await decodeImageSourceToFrame(host, image, args.scope);
    const fast = await tryOsFastOcr(decoded.bytes.byteLength ? decoded.bytes : decoded.frame, { deterministic });
    if (fast) {
      current();
      return {
        ok: true,
        utility: 'ocr',
        onDevice: true,
        provider: 'os-native',
        text: fast.text,
        lang: fast.lang,
        lineCount: fast.lines.length,
        lines: fast.lines,
      };
    }
    if (!host.ocr || decoded.frame.width < 1 || decoded.frame.height < 1) {
      throw new Error('On-device OCR is unavailable for this image in the current environment.');
    }
    const ocrResult = await host.ocr.run(decoded.frame);
    current();
    return {
      ok: true,
      utility: 'ocr',
      onDevice: true,
      provider: 'local-onnx',
      text: ocrResult.text,
      lang: ocrResult.lang,
      lineCount: ocrResult.lines.length,
      lines: ocrResult.lines,
    };
  }

  if (utility === 'matte') {
    const image = typeof args.image === 'string' ? args.image : '';
    if (!image.trim()) throw new Error('input.image is required for matte.');
    assertAiAllowed('matte');
    const decoded = await decodeImageSourceToFrame(host, image, args.scope);
    if (decoded.frame.width < 1 || decoded.frame.height < 1) {
      throw new Error('On-device background cutout is unavailable for this image in the current environment.');
    }
    const fast = await tryOsFastMatteFrame(decoded.frame, { deterministic });
    let cutout: MatteFrame;
    let provider: 'os-native' | 'local-onnx';
    if (fast) {
      cutout = fast;
      provider = 'os-native';
    } else if (host.matte) {
      cutout = await host.matte.run(decoded.frame);
      provider = 'local-onnx';
    } else {
      const { runMatte } = await import('./matter.ts');
      cutout = await runMatte(decoded.frame, {}, { checkAbort() {} });
      provider = 'local-onnx';
    }
    const pngBytes = packPng(cutout.data, { width: cutout.width, height: cutout.height, channels: 4, depth: 8 });
    if (pngBytes.byteLength > MAX_RENDER_TEXT_BYTES) {
      throw new Error('The cutout PNG exceeds the 2 MB inline site-tool response budget. Try a smaller image.');
    }
    current();
    return {
      ok: true,
      utility: 'matte',
      onDevice: true,
      provider,
      width: cutout.width,
      height: cutout.height,
      mimeType: 'image/png',
      byteLength: pngBytes.byteLength,
      dataUrl: `data:image/png;base64,${bytesToBase64(pngBytes)}`,
    };
  }

  throw new Error('Choose ocr, reword, synopsis, detect-ai or matte for input.utility.');
}

export const SITE_ACTION_TOOL_NAMES: ReadonlySet<string> = new Set([
  'lolly_resolve_intent',
  'lolly_open_tool',
  'lolly_set_tool_inputs',
  'lolly_render_tool',
  'lolly_read_ai_capabilities',
  'lolly_run_utility',
]);

export async function executeSiteActionTool(
  name: string,
  host: HostV1,
  args: Record<string, unknown>,
  current: () => void,
): Promise<unknown> {
  switch (name) {
    case 'lolly_resolve_intent': return executeResolveIntent(host, args, current);
    case 'lolly_open_tool': return executeOpenTool(args, current);
    case 'lolly_set_tool_inputs': return executeSetToolInputs(args, current);
    case 'lolly_render_tool': return executeRenderTool(host, args, current);
    case 'lolly_read_ai_capabilities': return executeReadAiCapabilities(host, current);
    case 'lolly_run_utility': return executeRunUtility(host, args, current);
    default: throw new Error('Unknown Lolly site action tool.');
  }
}

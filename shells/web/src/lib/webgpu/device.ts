/// <reference types="@webgpu/types" />
// SPDX-License-Identifier: MPL-2.0
/** The creative shell requires a usable compute device. Acquisition never selects a fallback. */

export type WebGpuErrorCode = 'WEBGPU_REQUIRED' | 'WEBGPU_INSECURE_CONTEXT' | 'WEBGPU_UNAVAILABLE' | 'WEBGPU_DEVICE_LOST' | 'WEBGPU_LIMIT' | 'WEBGPU_OPERATION_FAILED' | 'WEBGPU_BUSY';

export class WebGpuError extends Error {
  readonly code: WebGpuErrorCode;
  constructor(code: WebGpuErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'WebGpuError';
    this.code = code;
  }
}

export function isWebGpuFailure(error: unknown): error is Error & { code: WebGpuErrorCode } {
  return error instanceof Error && 'code' in error && typeof error.code === 'string' && error.code.startsWith('WEBGPU_');
}

const REQUIRED_MESSAGE = 'Lolly requires WebGPU. Use an up-to-date browser or app with graphics acceleration enabled.';
/** Browsers withhold WebGPU from any page that is not a secure context, so a
 *  self-hosted copy served over plain HTTP never sees the API at all. */
const INSECURE_MESSAGE = 'Lolly requires WebGPU, and browsers only offer WebGPU on secure (HTTPS) pages. This instance is served over plain HTTP. Ask whoever runs it to serve it over HTTPS.';
const LIMIT_MESSAGE = 'This graphics device does not provide the WebGPU limits Lolly requires.';
const TIMEOUT_MESSAGE = 'WebGPU initialisation timed out. Reload Lolly to try again.';
const EXPIRED_MESSAGE = 'WebGPU initialisation expired. Reload Lolly to try again.';
const LOST_MESSAGE = 'The graphics device was lost. Reload Lolly to reconnect.';
const ACQUISITION_BUDGET_MS = 8000;
/**
 * An automated browser (the CLI, MCP and test renderers) draws on software graphics,
 * whose first device can take far longer to start than a person's hardware: measured
 * up to 9 s for the adapter alone on a loaded machine. Only those browsers wait longer.
 */
const AUTOMATION_BUDGET_MS = 30000;
const lossSignals = new WeakMap<GPUDevice, AbortSignal>();

export interface WebGpuProvider {
  requestAdapter(options?: GPURequestAdapterOptions): Promise<GPUAdapter | null>;
}

/**
 * What the startup check's adapter said about itself (`GPUAdapter.info`), kept in
 * memory so the automatic Performance UI switch (lib/perf-ui-auto.ts) can tell a
 * software renderer without creating a second context. Never stored or sent.
 */
export interface AdapterFacts {
  vendor: string;
  architecture: string;
  device: string;
  description: string;
  isFallbackAdapter: boolean;
}

/** Read the facts from an adapter; an older browser without `info` gives empty strings. */
function readAdapterFacts(adapter: GPUAdapter): AdapterFacts {
  const info: Partial<GPUAdapterInfo> | undefined = adapter.info;
  // Older Chromium reported the fallback flag on the adapter itself, not on `info`.
  const legacy = (adapter as GPUAdapter & { isFallbackAdapter?: boolean }).isFallbackAdapter;
  return {
    vendor: info?.vendor ?? '',
    architecture: info?.architecture ?? '',
    device: info?.device ?? '',
    description: info?.description ?? '',
    isFallbackAdapter: info?.isFallbackAdapter === true || legacy === true,
  };
}

export interface WebGpuEnvironment {
  /** False on a page served over plain HTTP. Defaults to the realm's `isSecureContext`. */
  secureContext?(): boolean;
}

/**
 * The unsupported-environment card's words for a failure, in the interface language,
 * or null to show the failure's own (English) message. `t` is the shell's translator,
 * passed in so this module stays free of the i18n catalogue: the photo-look worker
 * imports it too. Each key is written out as a literal, because the translation corpus
 * (scripts/translate.ts) collects literal t() calls; device.test.ts checks that each
 * one still equals the message it stands for.
 */
export function webGpuFailureText(error: Error & { code: WebGpuErrorCode }, t: (source: string) => string): string | null {
  switch (error.message) {
    case INSECURE_MESSAGE: return t('Lolly requires WebGPU, and browsers only offer WebGPU on secure (HTTPS) pages. This instance is served over plain HTTP. Ask whoever runs it to serve it over HTTPS.');
    case REQUIRED_MESSAGE: return t('Lolly requires WebGPU. Use an up-to-date browser or app with graphics acceleration enabled.');
    case LIMIT_MESSAGE: return t('This graphics device does not provide the WebGPU limits Lolly requires.');
    case TIMEOUT_MESSAGE: return t('WebGPU initialisation timed out. Reload Lolly to try again.');
    case EXPIRED_MESSAGE: return t('WebGPU initialisation expired. Reload Lolly to try again.');
    case LOST_MESSAGE: return t('The graphics device was lost. Reload Lolly to reconnect.');
    default: return null;
  }
}

/** True when the browser offers no usable WebGPU at all (no API, or no adapter),
 *  as opposed to a device that fell short, an insecure page or a timeout. The
 *  unsupported-environment card lists the browsers that work for this one. */
export function isWebGpuMissing(error: Error & { code: WebGpuErrorCode }): boolean {
  return error.message === REQUIRED_MESSAGE;
}

function meetsLimits(limits: GPUSupportedLimits): boolean {
  return limits.maxStorageBuffersPerShaderStage >= 3 && limits.maxComputeInvocationsPerWorkgroup >= 64
    && limits.maxComputeWorkgroupSizeX >= 64 && limits.maxStorageBufferBindingSize >= 1024 * 1024;
}

export function createWebGpuDeviceService(readGpu: () => WebGpuProvider | undefined, budgetMs = ACQUISITION_BUDGET_MS, environment: WebGpuEnvironment = {}) {
  const secure = environment.secureContext ?? (() => globalThis.isSecureContext !== false);
  let pending: Promise<GPUDevice> | null = null;
  let current: GPUDevice | null = null;
  let lost: WebGpuError | null = null;
  let generation = 0;
  let checked: Promise<void> | null = null;
  let startupFacts: AdapterFacts | null = null;

  /** One adapter and one device within the deadline, refused below the required
   *  limits. `stale` reports that the caller has moved on, and a device that answers
   *  after the deadline or after that is destroyed rather than leaked. */
  function acquire(adapterOptions: GPURequestAdapterOptions, label: string, stale: () => boolean, onAdapter?: (adapter: GPUAdapter) => void): Promise<GPUDevice> {
    let expired = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const acquisition = (async () => {
      if (!secure()) throw new WebGpuError('WEBGPU_INSECURE_CONTEXT', INSECURE_MESSAGE);
      const gpu = readGpu();
      if (!gpu) throw new WebGpuError('WEBGPU_REQUIRED', REQUIRED_MESSAGE);
      const adapter = await gpu.requestAdapter(adapterOptions);
      if (!adapter) throw new WebGpuError('WEBGPU_UNAVAILABLE', REQUIRED_MESSAGE);
      onAdapter?.(adapter);
      const device = await adapter.requestDevice({ label });
      if (expired || stale()) {
        device.destroy();
        throw new WebGpuError('WEBGPU_UNAVAILABLE', EXPIRED_MESSAGE);
      }
      if (!meetsLimits(device.limits)) {
        device.destroy();
        throw new WebGpuError('WEBGPU_LIMIT', LIMIT_MESSAGE);
      }
      return device;
    })();
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        expired = true;
        reject(new WebGpuError('WEBGPU_UNAVAILABLE', TIMEOUT_MESSAGE));
      }, budgetMs);
    });
    return Promise.race([acquisition, deadline]).catch(error => {
      if (isWebGpuFailure(error)) throw error;
      throw new WebGpuError('WEBGPU_UNAVAILABLE', REQUIRED_MESSAGE, { cause: error });
    }).finally(() => clearTimeout(timer));
  }

  function reset(): void {
    generation++;
    const previous = current;
    current = null;
    pending = null;
    lost = null;
    previous?.destroy();
  }

  /** The device GPU operations run on: high performance, kept until it is lost or reset. */
  function get(): Promise<GPUDevice> {
    if (lost) return Promise.reject(lost);
    if (current) return Promise.resolve(current);
    if (pending) return pending;
    const attempt = generation;
    const result = acquire({ powerPreference: 'high-performance' }, 'Lolly compute', () => attempt !== generation).then(device => {
      current = device;
      const lossController = new AbortController();
      lossSignals.set(device, lossController.signal);
      void device.lost.then(() => {
        const failure = new WebGpuError('WEBGPU_DEVICE_LOST', LOST_MESSAGE);
        lossController.abort(failure);
        if (current !== device || generation !== attempt) return;
        current = null;
        pending = null;
        lost = failure;
      });
      return device;
    }).finally(() => {
      if (pending === result) pending = null;
    });
    pending = result;
    return result;
  }

  /**
   * The startup requirement check (plan 295, section 2), once per service: an adapter
   * at the browser's default power preference and a device that meets the limits, then
   * released. It proves the requirement without holding a device for the tab's
   * lifetime, and without waking a discrete GPU on a machine that has two. A GPU
   * operation acquires its own high-performance device through get() when it first runs.
   */
  function check(): Promise<void> {
    checked ??= acquire({}, 'Lolly startup check', () => false, adapter => { startupFacts = readAdapterFacts(adapter); }).then(device => { device.destroy(); });
    return checked;
  }

  /** The startup check's adapter facts, or null before the check found an adapter. */
  function adapterFacts(): AdapterFacts | null {
    return startupFacts;
  }

  return { get, reset, check, adapterFacts };
}

/** The terminal may raise the startup budget before the automated page loads. */
export function automationBudget(configured: unknown): number {
  return typeof configured === 'number' && Number.isFinite(configured) && configured > AUTOMATION_BUDGET_MS && configured <= 2_147_453_000
    ? configured : AUTOMATION_BUDGET_MS;
}

const devices = createWebGpuDeviceService(() => globalThis.navigator?.gpu, globalThis.navigator?.webdriver
  ? automationBudget((globalThis as Record<string, unknown>).__lollyWebGpuTimeoutMs) : ACQUISITION_BUDGET_MS);
export const requireWebGpu = devices.get;
export const resetWebGpuDevice = devices.reset;

let startupCheck: Promise<void> | null = null;

/** Start the startup check and return its promise without waiting. boot() calls this
 *  first, so the check runs alongside the rest of boot and the gallery paints at once. */
export function startWebGpuCheck(): Promise<void> {
  startupCheck ??= devices.check();
  return startupCheck;
}

/**
 * What a surface that runs a tool or a GPU operation waits for: boot's startup check,
 * rejecting with its WebGpuError. Where no shell booted (unit tests, a worker) there is
 * no check to wait for and this resolves at once.
 */
export function webGpuChecked(): Promise<void> {
  return startupCheck ?? Promise.resolve();
}

/** What the startup check's adapter said about itself, or null when the check has not
 *  found one. Read after webGpuChecked() resolves. */
export const startupAdapterFacts = devices.adapterFacts;

export function webGpuLossSignal(device: GPUDevice): AbortSignal {
  const signal = lossSignals.get(device);
  if (!signal) throw new WebGpuError('WEBGPU_UNAVAILABLE', 'This graphics device is not owned by Lolly.');
  return signal;
}

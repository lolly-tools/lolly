// SPDX-License-Identifier: MPL-2.0
/**
 * profile: Built-in device AI (0 MB) status readout in Available offline.
 *
 * Shows when the host operating system or browser already holds zero-download
 * built-in AI models ready on the person's own NPU or GPU (Apple Intelligence & Vision,
 * Android AICore & ML Kit, or Browser built-in AI), lists the everyday tasks that run
 * immediately with 0 MB downloaded, and explains how the downloadable offline model
 * packs below provide full on-device execution on any WebGPU device when none are active.
 *
 * Every view operation takes `pv: ProfileViewCtx` first (see context.ts).
 */
import { t, tRaw } from '../../i18n.ts';
import { aiAllowed } from '../../lib/ai-policy.ts';
import { icon } from '../../lib/icons.ts';
import {
  detectOsAiCapabilities, probeTauriOsAiCapabilities, type OsAiCapabilities, type OsAiPlatform,
} from '../../lib/os-ai-fastpath.ts';
import { escape as escapeText } from '../../utils.ts';
import { bindOp, type ProfileViewCtx } from './context.ts';

export interface BuiltInDeviceAiInput {
  caps: OsAiCapabilities;
  webgpu?: boolean;
  policy?: {
    reword: boolean;
    ocr: boolean;
    matte: boolean;
    agents: boolean;
  };
}

export interface BuiltInDeviceAiReadout {
  platform: OsAiPlatform;
  active: boolean;
  policyBlocked: boolean;
  heading: string;
  badge: string;
  platformLabel: string;
  tasks: string[];
  lead: string;
  detail: string;
}

interface NavigatorWithGpu {
  readonly gpu?: unknown;
}

function detectWebGpu(): boolean {
  if (typeof navigator === 'undefined') return false;
  return Boolean((navigator as Navigator & NavigatorWithGpu).gpu);
}

export function platformDisplayLabel(platform: OsAiPlatform): string {
  switch (platform) {
    case 'apple': return t('Apple Intelligence & Vision');
    case 'android-aicore': return t('Android AICore & ML Kit');
    case 'chrome-builtin': return t('Browser built-in AI');
    default: return t('Downloadable packs');
  }
}

/** Pure status readout for Built-in device AI (0 MB), tested across platforms and policies. */
export function describeBuiltInDeviceAi(input: BuiltInDeviceAiInput): BuiltInDeviceAiReadout {
  const heading = t('Built-in device AI (0 MB)');
  const policy = input.policy ?? {
    reword: aiAllowed('reword'),
    ocr: aiAllowed('ocr'),
    matte: aiAllowed('matte'),
    agents: aiAllowed('agents'),
  };
  const allBlocked = !policy.reword && !policy.ocr && !policy.matte && !policy.agents;
  if (allBlocked) {
    return {
      platform: input.caps.platform,
      active: false,
      policyBlocked: true,
      heading,
      badge: t('Disabled by policy'),
      platformLabel: platformDisplayLabel('none'),
      tasks: [],
      lead: t('AI features are disabled by your service policy.'),
      detail: t('Standard creative tools, templates and deterministic rules keep working offline as usual.'),
    };
  }

  const canReword = input.caps.reword && policy.reword;
  const canSummarize = input.caps.summarize && policy.reword;
  const canOcr = input.caps.ocr && policy.ocr;
  const canMatte = input.caps.matte && policy.matte;
  const canRoute = input.caps.routeIntent && policy.agents;

  const tasks: string[] = [];
  if (canReword && canSummarize) tasks.push(t('Rewording and summaries'));
  else if (canReword) tasks.push(t('Rewording'));
  else if (canSummarize) tasks.push(t('Summaries'));
  if (canOcr) tasks.push(t('Text reading (OCR)'));
  if (canMatte) tasks.push(t('Background cutouts'));
  if (canRoute) tasks.push(t('Tool intent matching'));

  const active = input.caps.platform !== 'none' && tasks.length > 0;
  if (active) {
    const platformLabel = platformDisplayLabel(input.caps.platform);
    return {
      platform: input.caps.platform,
      active: true,
      policyBlocked: false,
      heading,
      badge: t('0 MB · Ready now'),
      platformLabel,
      tasks,
      lead: tRaw('{platform} runs everyday AI tasks right on hardware you already own, with 0 MB downloaded.', { platform: platformLabel }),
      detail: t('Downloadable AI model packs below remain optional for extra capabilities or pinned offline weights.'),
    };
  }

  return {
    platform: 'none',
    active: false,
    policyBlocked: false,
    heading,
    badge: t('Use packs below'),
    platformLabel: platformDisplayLabel('none'),
    tasks: [],
    lead: t('No built-in system AI model is active in this session.'),
    detail: input.webgpu
      ? t('Downloadable offline model packs below provide full on-device execution on this WebGPU device.')
      : t('Downloadable offline model packs below provide full on-device execution on any WebGPU device, with WebAssembly fallback where supported.'),
  };
}

export function builtInDeviceAiBodyHtml(readout: BuiltInDeviceAiReadout): string {
  const taskList = readout.tasks.length
    ? `<div class="odl-tagchips" role="list" aria-label="${escapeText(t('Ready built-in AI tasks'))}">${readout.tasks
      .map((task) => `<span class="odl-tagchip" role="listitem"><span aria-hidden="true">${icon('aiSpark', { size: 14 })}</span><span>${escapeText(task)}</span><span class="odl-tagchip-size">${escapeText(t('0 MB'))}</span></span>`)
      .join('')}</div>`
    : '';
  return `<p class="profile-row-desc">${escapeText(readout.lead)}</p>${taskList}<p class="profile-row-desc">${escapeText(readout.detail)}</p>`;
}

export function builtInDeviceAiGroupHtml(readout: BuiltInDeviceAiReadout): string {
  const chev = icon('chevronRight', { size: 16, strokeWidth: 2.5, className: 'profile-collapse-chev section-card-chev' });
  return `
      <details class="profile-group" id="odl-device-ai" data-odl-group="device-ai" data-device-ai-platform="${escapeText(readout.platform)}"${readout.active ? ' open' : ''}>
        <summary class="profile-group-sum"><h3 class="profile-group-title">${escapeText(readout.heading)}</h3><span class="profile-group-value" data-group-value>${escapeText(readout.badge)}</span>${chev}</summary>
        <div class="profile-group-body" data-device-ai-body>${builtInDeviceAiBodyHtml(readout)}</div>
      </details>`;
}

export async function renderDeviceAiGroup(_pv: ProfileViewCtx): Promise<string> {
  await probeTauriOsAiCapabilities().catch(() => null);
  const readout = describeBuiltInDeviceAi({
    caps: detectOsAiCapabilities(),
    webgpu: detectWebGpu(),
  });
  return builtInDeviceAiGroupHtml(readout);
}

export function syncDeviceAi(pv: ProfileViewCtx): void {
  const group = pv.viewEl.querySelector<HTMLDetailsElement>('#odl-device-ai');
  if (!group) return;
  const doc = group.ownerDocument;
  const readout = describeBuiltInDeviceAi({
    caps: detectOsAiCapabilities(),
    webgpu: detectWebGpu(),
  });
  group.dataset.deviceAiPlatform = readout.platform;
  const valEl = group.querySelector<HTMLElement>('summary [data-group-value]');
  if (valEl) valEl.textContent = readout.badge;
  const bodyEl = group.querySelector<HTMLElement>('[data-device-ai-body]');
  if (bodyEl) {
    const leadP = doc.createElement('p');
    leadP.className = 'profile-row-desc';
    leadP.textContent = readout.lead;
    const nodes: HTMLElement[] = [leadP];
    if (readout.tasks.length) {
      const chips = doc.createElement('div');
      chips.className = 'odl-tagchips';
      chips.setAttribute('role', 'list');
      chips.setAttribute('aria-label', t('Ready built-in AI tasks'));
      for (const task of readout.tasks) {
        const chip = doc.createElement('span');
        chip.className = 'odl-tagchip';
        chip.setAttribute('role', 'listitem');
        const labelSpan = doc.createElement('span');
        labelSpan.textContent = task;
        const sizeSpan = doc.createElement('span');
        sizeSpan.className = 'odl-tagchip-size';
        sizeSpan.textContent = t('0 MB');
        chip.append(labelSpan, sizeSpan);
        chips.append(chip);
      }
      nodes.push(chips);
    }
    const detailP = doc.createElement('p');
    detailP.className = 'profile-row-desc';
    detailP.textContent = readout.detail;
    nodes.push(detailP);
    bodyEl.replaceChildren(...nodes);
  }
}

export function deviceAiOps(pv: ProfileViewCtx) {
  return {
    renderDeviceAiGroup: bindOp(pv, renderDeviceAiGroup),
    syncDeviceAi: bindOp(pv, syncDeviceAi),
  };
}

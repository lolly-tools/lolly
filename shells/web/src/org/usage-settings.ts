// SPDX-License-Identifier: MPL-2.0
/**
 * org/usage-settings - the "Usage counts" card in the profile view's workspace section:
 * what the connected workspace counts, whether the person's name goes with the counts,
 * and, where the workspace leaves that to the person, their choice.
 *
 * Mounted by org/index.ts mountOrgAccount for a member of a workspace that asks for
 * counts. The choice is the person's own: it starts off, the workspace stores it
 * (`POST /api/v1/telemetry/consent`), and its audit log records each change.
 */
import { announce } from '../a11y.ts';
import { tRaw } from '../i18n.ts';
import { instanceFetch, instancePath } from '../lib/instance.ts';

export interface UsageSettings {
  workspace: string;
  level?: string;
  attribution?: unknown;
  consented?: boolean;
  /** Told after the workspace has stored a choice, so the next mount shows that choice. */
  saved(consented: boolean): void;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function mountUsageSettings(into: HTMLElement, settings: UsageSettings): void {
  const { workspace } = settings;
  const box = el('div', undefined, 'org-usage-counts');
  box.append(
    el('h3', tRaw('Usage counts'), 'org-usage-counts-title'),
    el('p', tRaw('{workspace} receives counts of the tools you use and the files you export, never what you type or make.', { workspace }), 'profile-appearance-sub'),
  );
  into.append(box);
  if (settings.level !== 'standard') return;
  if (settings.attribution === 'default') {
    box.append(el('p', tRaw('Your name is included. {workspace} chose this for everyone.', { workspace }), 'profile-appearance-sub'));
    return;
  }
  const label = el('label', undefined, 'org-usage-counts-choice');
  const input = el('input');
  input.type = 'checkbox';
  input.checked = settings.consented === true;
  label.append(input, el('span', tRaw('Include my name with my usage counts')));
  const status = el('p', undefined, 'profile-appearance-sub org-settings-status');
  status.setAttribute('role', 'status');
  status.hidden = true;
  box.append(label, status);
  input.addEventListener('change', async () => {
    const consent = input.checked;
    input.disabled = true;
    status.hidden = true;
    let ok = false;
    try {
      ok = (await instanceFetch(instancePath('/api/v1/telemetry/consent'), {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ consent }),
      })).ok;
    } catch { /* said below */ }
    input.disabled = false;
    if (ok) { settings.saved(consent); return; }
    input.checked = !consent;
    status.textContent = tRaw('Your choice was not saved. Try again.');
    status.classList.add('is-error');
    status.hidden = false;
    announce(status.textContent, { assertive: true });
  });
}

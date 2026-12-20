// SPDX-License-Identifier: MPL-2.0
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { Runtime } from '../../../../engine/src/runtime.ts';
import type { ActionContext } from '../lib/action-registry.ts';
import { mountModal } from '../components/modal.ts';
import { tRaw } from '../i18n.ts';
import { mountedDocumentReader } from '../lib/document-scope.ts';
import { guidedDesign } from '../lib/guided-design.ts';
import { getDesignToolDraft, setDesignToolDraft } from '../lib/design-tool-draft.ts';
import { checkRequiredConstraintsForStage } from '../lib/what-stays-gate.ts';
import { line, recipientForm } from '../components/guided-recipient.ts';
import { flushAddressWrites } from '../lib/url-state.ts';

let active = false;

export function openGuidedSharing(ctx: ActionContext, runtime: Runtime, host: HostV1, actions: HTMLElement) {
  if (active) return;
  const title = tRaw('Let someone change this');
  const modal = mountModal('', { className: 'modal guided-author', ariaLabel: title, onClose: () => { active = false; } });
  active = true;
  const root = document.createElement('div');
  root.className = 'guided';
  modal.el.append(root);
  function button(name: string, run: () => void) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn';
    b.textContent = name;
    b.onclick = run;
    return b;
  }
  const close = () => modal.close();
  const read = mountedDocumentReader('design');
  const doc = read?.();
  const original = getDesignToolDraft(runtime);
  const { fields, initial, draft, check, boxes } = guidedDesign(ctx, original, doc?.inputs);
  const choices = document.createElement('fieldset');
  choices.append(line('legend', tRaw('Choose fields and name them for your guest')));
  const preview = document.createElement('details');
  const sample = document.createElement('div');
  preview.append(line('summary', tRaw('Try the recipient form')), sample);
  const slot = document.createElement('div');
  const status = line('p', '');
  status.setAttribute('role', 'status');
  const summary = line('p', '');
  const selected = new Set(initial);
  let generation = 0;
  function refresh() {
    generation++;
    slot.replaceChildren();
    const names = [...selected].map(f => f.label.trim()).filter(Boolean);
    status.textContent = names.length < selected.size ? tRaw('Give each selected field a label.') : '';
    summary.textContent = names.length ? tRaw('Anyone with the link can suggest changes to {names}. Everything else stays fixed. You review changes in Work. The link lasts up to 24 hours.', { names: names.join(', ') })
      : tRaw('Select unlocked text or photos. Protected and linked fields stay fixed.');
    sample.replaceChildren(recipientForm({ fields: [...selected], expiresAt: Date.now() + 86400000,
      requester: tRaw('Sample designer'), recipient: tRaw('Sample designer') }, { check }));
  }
  for (const f of fields) {
    const row = line('label', f.label);
    const toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.checked = selected.has(f);
    row.prepend(toggle);
    const name = document.createElement('input');
    name.className = 'field-input';
    name.value = f.label;
    name.maxLength = 80;
    name.setAttribute('aria-label', tRaw('Guest label for {name}', { name: f.label }));
    name.disabled = !toggle.checked;
    toggle.onchange = () => {
      if (toggle.checked) selected.add(f);
      else selected.delete(f);
      name.disabled = !toggle.checked;
      refresh();
    };
    name.oninput = () => { f.label = name.value; refresh(); };
    choices.append(row, name);
  }
  function prepare() {
    const issue = check({}) || checkRequiredConstraintsForStage(runtime, 'share').message;
    if (issue || !doc || !selected.size || selected.size > 24 || [...selected].some(f => !f.label.trim())) {
      status.textContent = issue || tRaw('Choose up to 24 fields and give each a label.');
      return;
    }
    const candidate = structuredClone(draft);
    candidate.inputs = candidate.inputs.filter(i => original?.inputs.some(o => o.input.id === i.input.id)
      || [...selected].some(f => f.id === i.input.id));
    for (const f of selected) candidate.inputs.find(i => i.input.id === f.id)!.input.label = f.label.trim();
    return { ...doc, inputs: { ...doc.inputs, boxes, __designTool: candidate } };
  }
  const send = button(tRaw('Send for edits'), async () => {
    const snapshot = prepare();
    if (!snapshot) return;
    const pending = ++generation;
    const { buildTeamShareSection } = await import('../org/team-save.ts');
    const { getSessionSource } = await import('../lib/session-source.ts');
    const { activeTeamSessionOrigin } = await import('../org/team-session-origin.ts');
    if (!root.isConnected || generation !== pending || check({})) return;
    const options = getSessionSource()?.write?.projectOptions();
    const origin = activeTeamSessionOrigin('design');
    slot.replaceChildren();
    status.textContent = '';
    if (origin && (origin.role === 'viewer' || origin.role === 'commenter' || options?.canEdit === false)) {
      status.textContent = tRaw('This team design is read-only. Ask an editor to send the request.');
      return;
    }
    const picker = options?.canRequestFields && buildTeamShareSection({
      toolId: 'design', baseParts: [], close, document: () => snapshot, copy: text => navigator.clipboard.writeText(text),
    }, undefined, {
      ids: [...selected].map(f => f.id),
      saved() {
        if (!check({})) setDesignToolDraft(runtime, snapshot.inputs.__designTool);
      },
    });
    if (picker) slot.replaceChildren(picker);
    else status.textContent = tRaw('Sign in to a Work project with field requests enabled to send for review.');
  });
  const save = button(tRaw('Save private setup'), async () => {
    const snapshot = prepare();
    if (!snapshot) return;
    const key = 'design:' + crypto.randomUUID();
    save.disabled = true;
    const label = snapshot.label ? tRaw('{name} (private setup)', { name: snapshot.label }) : tRaw('Private setup');
    try {
      await host.state.save(key, { ...snapshot.inputs, __toolId: 'design', __label: label,
        ...(snapshot.toolVersion ? { __toolVersion: snapshot.toolVersion } : {}) });
      if (!await host.state.load(key)) throw new Error();
      status.textContent = tRaw('Saved in your local projects. Open {name} to use these fields again.', { name: label });
    } catch { status.textContent = tRaw('Could not save a private setup on this device.'); }
    finally { save.disabled = false; }
  });
  function share(outcome: 'copy' | 'collab') {
    const gate = checkRequiredConstraintsForStage(runtime, 'share');
    if (!gate.ok) { status.textContent = gate.message; return; }
    modal.close(undefined, { immediate: true });
    flushAddressWrites();
    actions.dispatchEvent(new CustomEvent('lolly:share-open', { cancelable: true, detail: { outcome } }));
  }
  root.append(line('h2', title), choices, preview, send, summary, status, slot,
    button(tRaw('Share a copy'), () => share('copy')),
    line('p', tRaw('The full design opens as an independent local copy. You cannot revoke the copy. Edits never update this source.')),
    button(tRaw('Work together'), () => share('collab')),
    line('p', tRaw('Choose a live room in Share to edit the same document together. Everyone in the room sees changes.')),
    save, line('p', tRaw('Keep a local copy of the design and rules. Publishing a team tool requires the usual team review.')),
    button(tRaw('Close'), close));
  refresh();
}

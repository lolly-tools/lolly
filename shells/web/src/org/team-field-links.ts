// SPDX-License-Identifier: MPL-2.0
import { instanceFetch, instancePath } from '../lib/instance.ts';
import { tRaw } from '../i18n.ts';
import { canonicalJson } from '../lib/preview-recipe.ts';
import { getSessionSource } from '../lib/session-source.ts';
import { activeTeamSessionOrigin, teamSessionLive, type TeamSessionOrigin } from './team-session-origin.ts';

interface FieldOption { id: string; label: string }
interface FieldOptions { guided?: number; rev: number; fields: FieldOption[] }

/** The employee builds the link from the saved team master. Older instances omit this section. */
export async function addTeamFieldLinks(parent: HTMLElement, sessionId: string, copy: (value: string) => Promise<void>, inline = false, guided?: readonly string[]): Promise<boolean> {
  const path = '/api/v1/sessions/' + encodeURIComponent(sessionId);
  let options: FieldOptions;
  try {
    const res = await instanceFetch(instancePath(path + '/field-options'));
    if (!res.ok || !res.headers.get('content-type')?.includes('application/json')) return false;
    options = await res.json();
  } catch { return false; }
  if (!options.fields?.length || !Number.isInteger(options.rev) || activeTeamSessionOrigin('design')?.sessionId !== sessionId) return false;

  if (guided) {
    if (activeTeamSessionOrigin('design')?.rev !== options.rev) return false;
    options.fields = options.fields.filter(field => guided.includes(field.id));
    if (!guided.length || new Set(options.fields.map(f => f.id)).size !== guided.length) return false;
  }
  const form = document.createElement('form');
  const fields = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = tRaw('Fields from the saved design');
  fields.append(legend);
  for (const field of options.fields) {
    const label = document.createElement('label');
    const toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.name = 'field';
    toggle.value = field.id;
    toggle.checked = true;
    toggle.disabled = !!guided;
    label.append(toggle, ' ', field.label);
    fields.append(label);
  }
  const choice = document.createElement('fieldset');
  const question = document.createElement('legend');
  question.textContent = tRaw('How should changes reach you?');
  choice.append(question);
  for (const [value, title] of [['review', tRaw('Review before applying')], ['live', tRaw('Apply to the shared document')]] as const) {
    const label = document.createElement('label');
    const toggle = document.createElement('input');
    toggle.type = 'radio'; toggle.name = 'mode'; toggle.value = value; toggle.checked = value === 'review';
    label.append(toggle, ' ', title); choice.append(label);
  }
  const make = document.createElement('button');
  make.type = 'submit'; make.className = 'btn btn--primary'; make.textContent = tRaw('Create field link');
  const link = document.createElement('input');
  link.type = 'text'; link.className = 'field-input'; link.readOnly = true; link.hidden = true; link.setAttribute('aria-label', tRaw('Field link'));
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  const review = document.createElement('a');
  review.href = instancePath(path + '/field-responses');
  review.target = '_blank'; review.rel = 'noopener'; review.textContent = tRaw('Review responses');
  const reset = (): void => { make.textContent = tRaw('Create field link'); link.hidden = true; link.value = ''; status.textContent = ''; };
  form.addEventListener('change', reset);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (make.disabled || activeTeamSessionOrigin('design')?.sessionId !== sessionId) return;
    const data = new FormData(form);
    const ids = guided ?? data.getAll('field');
    if (!ids.length) { status.textContent = tRaw('Choose at least one field.'); return; }
    if (!link.hidden && link.value) {
      try { await copy(link.value); status.textContent = tRaw('Link copied.'); }
      catch { link.focus(); link.select(); }
      return;
    }
    make.disabled = true; fields.disabled = true; choice.disabled = true;
    try {
      const res = await instanceFetch(instancePath('/api/v1/links'), {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind: 'guest-edit', ...(guided ? { ttlHours: 24, ...(options.guided === 1 ? { guided: 1 } : {}) } : {}), fieldRevision: options.rev, target: { toolId: 'design', sessionId, fieldRequest: { ids, mode: guided ? 'review' : data.get('mode') } } }),
      });
      if (!res.ok) {
        status.textContent = res.status === 409 ? tRaw('The design changed. Reopen Share to use its current fields.') : tRaw('The field link could not be created.');
        return;
      }
      const body = await res.json() as { url?: unknown };
      if (typeof body.url !== 'string') throw new Error();
      link.value = body.url; link.hidden = false; make.textContent = tRaw('Copy link');
      try { await copy(body.url); status.textContent = tRaw('Link copied.'); }
      catch { link.focus(); link.select(); status.textContent = tRaw('Copy this link to send the fields.'); }
    } catch { status.textContent = tRaw('The field link could not be created.'); }
    finally { make.disabled = false; fields.disabled = false; choice.disabled = false; }
  });
  if (guided && options.guided !== 1) {
    const note = document.createElement('p');
    note.textContent = tRaw('This Work instance uses its standard field form. The live preview and revision receipt may differ.');
    form.append(note);
  }
  choice.hidden = !!guided;
  form.append(fields, choice, make, link, status);
  if (inline) {
    parent.replaceChildren(form, review);
  } else {
    const details = document.createElement('details');
    details.className = 'team-field-links';
    const summary = document.createElement('summary');
    summary.textContent = tRaw('Request changes to fields');
    details.append(summary, form, review);
    parent.append(details);
  }
  return true;
}


/** Offer a link for the rules the designer is looking at, including edits to an existing master. */
export async function showAuthoringFieldLinks(opts: {
  guided?: readonly string[];
  parent: HTMLElement; origin: TeamSessionOrigin; copy(value: string): Promise<void>;
  currentRules(): unknown; justSaved: boolean; save(button: HTMLButtonElement): Promise<void>;
  copyMaster?: () => void;
}): Promise<void> {
  const { parent, origin } = opts;
  const slot = document.createElement('div');
  parent.replaceChildren(slot);
  const current = () => parent.contains(slot) && activeTeamSessionOrigin('design')?.sessionId === origin.sessionId;
  slot.textContent = tRaw('Loading saved fields…');
  try {
    if (!opts.justSaved) {
      const saved = await getSessionSource()?.fetchSession(origin.sessionId);
      if (!current()) return;
      if (!saved) throw new Error();
      if (canonicalJson(saved.inputs.__designTool) !== canonicalJson(opts.currentRules())) {
        const live = teamSessionLive(origin.sessionId);
        slot.textContent = live
          ? tRaw('This live session has different saved field rules. You can share the new rules in a project copy.')
          : tRaw('Save your field changes before creating a partner link.');
        if (live && !opts.copyMaster) return;
        const action = document.createElement('button');
        action.type = 'button'; action.className = 'btn btn--primary';
        action.textContent = tRaw(live ? 'Save a copy to a project' : 'Save fields to this design');
        action.addEventListener('click', () => {
          if (!current()) return;
          if (live) opts.copyMaster?.();
          else void opts.save(action);
        });
        slot.append(document.createElement('br'), action);
        return;
      }
    }
    if (current() && await addTeamFieldLinks(slot, origin.sessionId, opts.copy, true, opts.guided)) return;
  } catch { /* The designer can retry after a connection failure. */ }
  if (current()) slot.textContent = tRaw('The saved fields could not be loaded. Reopen Share to try again.');
}

// SPDX-License-Identifier: MPL-2.0
/** Choosing whom to view as. Loaded when an admin asks, so the first download does not carry the sheet. */
import { tRaw } from '../i18n.ts';
import { mountModal } from '../components/modal.ts';
import { clearCatalogCaches, entity, parseState, VIEW_AS_KEY, type ViewAsEntity, type ViewAsFetch } from './view-as.ts';

async function responseError(response: Response, fallback: string): Promise<string> {
  try {
    const body = await response.json();
    const message = body?.error?.message ?? body?.message ?? body?.error;
    if (typeof message === 'string' && message.trim()) return tRaw(message);
  } catch { /* an error response may have no JSON body */ }
  return fallback;
}

export async function startViewAs(fetchImpl: ViewAsFetch, programmeId: string, companyId?: string): Promise<string | null> {
  try {
    const response = await fetchImpl(`/api/v1/programmes/${encodeURIComponent(programmeId)}/view-as`, {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(companyId ? { company: companyId } : {}),
    });
    if (response.status !== 201) return responseError(response, tRaw('Could not start this view. Try again.'));
    const state = parseState(await response.json());
    if (!state) return tRaw('The server returned an invalid view. Try again.');
    sessionStorage.setItem(VIEW_AS_KEY, JSON.stringify(state));
  } catch { return tRaw('Could not start this view. Try again.'); }
  clearCatalogCaches();
  location.reload();
  return null;
}

export interface ViewAsSheetOptions {
  fetchImpl: ViewAsFetch;
  /** Reuse the programme list from the account menu's permission check. */
  programmes?: readonly ViewAsEntity[];
}

export async function openViewAsSheet(opts: ViewAsSheetOptions): Promise<void> {
  return new Promise<void>((resolve) => {
    let disposed = false;
    let loading = true;
    let starting = false;
    let generation = 0;
    const modal = mountModal('', {
      className: 'modal view-as-sheet', ariaLabel: tRaw('View as partner'),
      onClose: () => { disposed = true; generation++; resolve(); },
    });
    const doc = modal.el.ownerDocument;
    const heading = doc.createElement('h2');
    heading.className = 'modal-title';
    heading.textContent = tRaw('View as partner');
    const field = (label: string): HTMLSelectElement => {
      const wrap = doc.createElement('label');
      wrap.className = 'view-as-field';
      wrap.textContent = label;
      const select = doc.createElement('select');
      select.className = 'field-select';
      select.disabled = true;
      wrap.append(select);
      modal.el.append(wrap);
      return select;
    };
    modal.el.append(heading);
    const programme = field(tRaw('Programme'));
    const company = field(tRaw('Company'));
    const error = doc.createElement('p');
    error.className = 'view-as-error';
    error.setAttribute('role', 'alert');
    error.hidden = true;
    modal.el.append(error);
    const actions = doc.createElement('div');
    actions.className = 'modal-actions';
    const cancel = doc.createElement('button');
    cancel.type = 'button';
    cancel.className = 'btn modal-cancel';
    cancel.textContent = tRaw('Cancel');
    cancel.addEventListener('click', () => modal.close());
    const start = doc.createElement('button');
    start.type = 'button';
    start.className = 'btn modal-primary';
    start.textContent = tRaw('View as partner');
    start.disabled = true;
    actions.append(cancel, start);
    modal.el.append(actions);
    cancel.focus();

    const showError = (message: string): void => { error.textContent = message; error.hidden = !message; };
    const option = (select: HTMLSelectElement, value: string, label: string): void => {
      const row = doc.createElement('option');
      row.value = value;
      row.textContent = label;
      select.append(row);
    };
    const loadCompanies = async (): Promise<void> => {
      const run = ++generation;
      loading = true;
      start.disabled = true;
      company.disabled = true;
      company.replaceChildren();
      option(company, '', tRaw('Everyone in the programme'));
      showError('');
      try {
        const response = await opts.fetchImpl(`/api/v1/programmes/${encodeURIComponent(programme.value)}/people`, { credentials: 'same-origin' });
        if (!response.ok) throw new Error(await responseError(response, tRaw('Could not load companies. Try again.')));
        const body = await response.json();
        if (!Array.isArray(body?.companies)) throw new Error(tRaw('Could not load companies. Try again.'));
        if (disposed || run !== generation) return;
        for (const row of body.companies) if (entity(row)) option(company, row.id, row.name);
        company.disabled = false;
        start.disabled = false;
      } catch (cause) {
        if (!disposed && run === generation) showError(cause instanceof Error ? tRaw(cause.message) : tRaw('Could not load companies. Try again.'));
      } finally { if (run === generation) loading = false; }
    };
    programme.addEventListener('change', () => { void loadCompanies(); });
    start.addEventListener('click', () => {
      if (loading || starting || !programme.value) return;
      starting = true;
      start.disabled = true;
      programme.disabled = true;
      company.disabled = true;
      showError('');
      void startViewAs(opts.fetchImpl, programme.value, company.value || undefined).then((message) => {
        if (disposed) return;
        starting = false;
        start.disabled = false;
        programme.disabled = false;
        company.disabled = false;
        if (message) showError(message);
      });
    });
    void (async () => {
      try {
        let rows = opts.programmes;
        if (!rows) {
          const response = await opts.fetchImpl('/api/v1/programmes', { credentials: 'same-origin' });
          if (response.status !== 200) throw new Error(await responseError(response, tRaw('Could not load programmes. Try again.')));
          const body = await response.json();
          rows = Array.isArray(body?.programmes) ? body.programmes.filter(entity) : [];
        }
        if (disposed) return;
        if (!rows?.length) { showError(tRaw('No programmes are available.')); return; }
        for (const row of rows) option(programme, row.id, row.name);
        programme.disabled = false;
        programme.focus();
        await loadCompanies();
      } catch (cause) {
        if (!disposed) showError(cause instanceof Error ? tRaw(cause.message) : tRaw('Could not load programmes. Try again.'));
      }
    })();
  });
}

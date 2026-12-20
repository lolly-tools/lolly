// SPDX-License-Identifier: MPL-2.0
/**
 * Plan 425 to Plan 427 Guided Sharing configurator and recipient preview dialog
 * for a saved RepeatSetup. Lazy-loaded from Saved setups so it adds zero bytes
 * to the boot bundle and zero complexity on first run.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { tRaw } from '../i18n.ts';
import { currentAccountScopeKey, onAccountScopeChange } from '../lib/account-scope.ts';
import type { GuidedField } from '../lib/guided-sharing.ts';
import type { Setup } from '../lib/repeat-production.ts';
import {
  savePrivateGuidedSetup,
  setupToGuidedDraft,
  type SetupToGuidedOptions,
} from '../lib/setup-to-guided.ts';
import { line, recipientForm } from './guided-recipient.ts';
import { mountModal } from './modal.ts';

let active = false;

export function openSetupGuidedDialog(
  setup: Setup,
  manifest: ToolManifest,
  host: HostV1,
  opts: SetupToGuidedOptions = {},
): HTMLDialogElement | null {
  if (active) return null;
  const draft = setupToGuidedDraft(setup, manifest, opts);
  const title = tRaw('Share as guided form');
  const account = currentAccountScopeKey();
  let unsubscribe = () => {};
  const modal = mountModal('', {
    className: 'modal guided-author',
    ariaLabel: title,
    onClose: () => {
      active = false;
      unsubscribe();
    },
  });
  active = true;
  unsubscribe = onAccountScopeChange(() => modal.close());

  const root = document.createElement('div');
  root.className = 'guided';
  modal.el.append(root);

  const close = () => modal.close();
  const button = (name: string, run: () => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn';
    b.textContent = name;
    b.onclick = run;
    return b;
  };

  const intro = line(
    'p',
    tRaw('From saved setup "{name}" ({tool} · {format}). Personal row values and files are not included.', {
      name: draft.sourceSetupName,
      tool: draft.toolId,
      format: draft.output.format,
    }),
  );

  const choices = document.createElement('fieldset');
  choices.append(line('legend', tRaw('Choose fields and name them for your guest')));

  const selected = new Set<GuidedField>(draft.initial);
  const preview = document.createElement('details');
  preview.open = true;
  const sample = document.createElement('div');
  preview.append(line('summary', tRaw('Try the recipient form')), sample);

  const summary = line('p', '');
  const status = line('p', '');
  status.setAttribute('role', 'status');

  function refresh() {
    const chosen = [...selected];
    const names = chosen.map(f => f.label.trim()).filter(Boolean);
    status.textContent = names.length < chosen.length ? tRaw('Give each selected field a label.') : '';
    summary.textContent = names.length
      ? tRaw('Recipients can edit {names}. Approved setup settings and protected rules stay fixed. Previewing never runs a batch or delivers files.', {
        names: names.join(', '),
      })
      : tRaw('Select at least one unlocked text or photo field to preview the recipient form.');
    const selectedIds = new Set(chosen.map(f => f.id));
    if (chosen.length || draft.lockedFields.length) {
      sample.replaceChildren(
        recipientForm(
          draft.buildPreviewRequest(chosen, { includeLocked: draft.lockedFields.length > 0 }),
          { check: changes => draft.check(changes, selectedIds) },
        ),
      );
    } else {
      sample.replaceChildren(line('p', tRaw('No editable recipient fields are available for this setup.')));
    }
  }

  for (const field of draft.fields) {
    const row = line('label', field.label);
    const toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.checked = selected.has(field);
    row.prepend(toggle);

    const name = document.createElement('input');
    name.className = 'field-input';
    name.value = field.label;
    name.maxLength = 80;
    name.setAttribute('aria-label', tRaw('Guest label for {name}', { name: field.label }));
    name.disabled = !toggle.checked;

    toggle.onchange = () => {
      if (toggle.checked) selected.add(field);
      else selected.delete(field);
      name.disabled = !toggle.checked;
      refresh();
    };
    name.oninput = () => {
      field.label = name.value;
      refresh();
    };
    choices.append(row, name);
  }

  if (!draft.fields.length) {
    choices.append(line('p', tRaw('This template has no unlocked text or photo fields for a guided form.')));
  }

  const fixedNotes = document.createElement('section');
  fixedNotes.append(line('h3', tRaw('What stays fixed')));
  if (draft.fixedSummary.length) {
    fixedNotes.append(line('p', tRaw('Approved setup settings: {items}.', { items: draft.fixedSummary.join(', ') })));
  } else {
    fixedNotes.append(line('p', tRaw('Output format ({format}) and layout rules stay fixed.', { format: draft.output.format })));
  }
  if (draft.lockedFields.length) {
    fixedNotes.append(
      line(
        'p',
        tRaw('Protected fields stay fixed and cannot be made editable: {names}.', {
          names: draft.lockedFields.map(f => f.label).join(', '),
        }),
      ),
    );
  }

  const saveBtn = button(tRaw('Save private reusable setup'), async () => {
    if (account !== currentAccountScopeKey()) {
      status.textContent = tRaw('Account changed. Reopen this dialog to save.');
      return;
    }
    const chosen = [...selected];
    if (!chosen.length || chosen.length > 24 || chosen.some(f => !f.label.trim())) {
      status.textContent = tRaw('Choose up to 24 fields and give each a label.');
      return;
    }
    saveBtn.disabled = true;
    try {
      const { record } = await savePrivateGuidedSetup(host.state, draft, chosen);
      status.textContent = tRaw('Saved locally as "{name}". This is a private reusable setup, not a published team tool.', {
        name: record.__label,
      });
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : tRaw('Could not save a private setup on this device.');
    } finally {
      saveBtn.disabled = false;
    }
  });
  saveBtn.className = 'btn btn--primary';

  const publishNote = line(
    'p',
    tRaw('Saving keeps a private reusable setup on this device. Publishing as a team tool is separate and requires the usual team review.'),
  );

  root.append(
    line('h2', title),
    intro,
    choices,
    fixedNotes,
    preview,
    summary,
    status,
    saveBtn,
    publishNote,
    button(tRaw('Close'), close),
  );
  refresh();
  return modal.el;
}

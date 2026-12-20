// SPDX-License-Identifier: MPL-2.0
import { tRaw as t } from '../i18n.ts';
import { canOpenInMultiEdit } from './open-in-multi.ts';

export interface MatrixSelection {
  ids: Set<string>;
  sync(): void;
}

export function matrixSelection<R extends { uid: string; toolId?: string }>(header: HTMLElement, rows: R[],
  selection: MatrixSelection | undefined, running: boolean, edit: (rows: R[]) => void) {
  if (!selection) return;
  const { ids } = selection;
  const button = header.ownerDocument.createElement('button');
  button.type = 'button';
  button.className = 'btn btn--sm';
  const selected = () => rows.filter(row => ids.has(row.uid));
  function sync() {
    const group = selected();
    button.hidden = !canOpenInMultiEdit(group);
    button.disabled = running;
    button.textContent = t('Edit selected side by side ({n})', { n: group.length });
  }
  button.onclick = () => edit(selected());
  header.append(button);
  sync();
  return (cell: HTMLElement, group: R[], label: string) => {
    const box = header.ownerDocument.createElement('input');
    box.type = 'checkbox';
    box.disabled = running;
    box.setAttribute('aria-label', t('Select') + ' · ' + label);
    box.checked = group.every(row => ids.has(row.uid));
    box.indeterminate = !box.checked && group.some(row => ids.has(row.uid));
    box.onchange = () => {
      for (const row of group) {
        if (box.checked) ids.add(row.uid);
        else ids.delete(row.uid);
      }
      selection.sync();
      sync();
    };
    cell.prepend(box);
  };
}

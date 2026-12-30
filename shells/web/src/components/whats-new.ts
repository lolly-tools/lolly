// SPDX-License-Identifier: MPL-2.0
import './whats-new.css';
import { isTauriShell } from '../lib/native-shell.ts';
import { flagEnabledSync } from '../feature-flags.ts';
import { tRaw } from '../i18n.ts';
import { iconNode } from '../lib/icon-node.ts';
import { releaseExamples, exampleUrl, type Example } from '../lib/release-examples.ts';
import { hasUnsavedEditors } from '../lib/document-unload.ts';
import { hasLocalRender } from '../lib/render-tab.ts';
import { documents, hasActiveUpdateWork } from '../lib/update-work-state.ts';
import { navigateTo } from '../nav.ts';
import { mountModal } from './modal.ts';

function blocked(): boolean {
  return (
    hasLocalRender() ||
    hasUnsavedEditors() ||
    hasActiveUpdateWork() ||
    Array.from(documents).some((doc) => doc.busy() || doc.unsaved())
  );
}

export function openWhatsNew(trigger: HTMLElement): void {
  if (document.querySelector('dialog.whats-new')) return;
  const title = tRaw('What’s new');
  const modal = mountModal<string>('', {
    className: 'modal whats-new',
    ariaLabel: title,
    onClose: (url) => {
      if (trigger.isConnected) trigger.focus();
      if (url && !blocked()) navigateTo(url);
    },
  });
  const header = document.createElement('header');
  const heading = document.createElement('h2');
  heading.className = 'modal-title';
  heading.textContent = title;
  const version = document.createElement('bdi');
  version.textContent = '1.3.2';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'btn';
  close.setAttribute('aria-label', tRaw('Close'));
  close.append(iconNode('close') ?? tRaw('Close'));
  close.onclick = () => modal.close();
  header.append(heading);
  if (isTauriShell()) header.append(version);
  header.append(close);
  const status = document.createElement('div');
  status.className = 'release-status';
  status.setAttribute('role', 'status');
  const grid = document.createElement('div');
  grid.className = 'release-grid';
  const tools = (window.__toolIndex ?? window.__toolIndexSlim)?.tools;
  function card(id: Example, label?: string) {
    const { tool } = releaseExamples[id];
    const entry = tools?.find((item) => item.id === tool);
    if (tool === null && !flagEnabledSync('cat-everyone')) return;
    if (tool && tools && !entry) return;
    const name = label ?? entry?.name;
    if (typeof name !== 'string' || !name) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.example = id;
    const image = document.createElement('span');
    image.className = 'release-picture';
    const caption = document.createElement('span');
    caption.className = 'release-caption';
    caption.append(name, iconNode('arrowRight') ?? '');
    button.append(image, caption);
    button.onclick = async () => {
      const url = await exampleUrl(id);
      if (!modal.el.open) return;
      if (blocked()) {
        status.textContent = tRaw(
          'Save your work and finish any exports before opening an example.'
        );
        return;
      }
      modal.close(url);
    };
    grid.append(button);
  }
  card('scenery', tRaw('41 landscapes'));
  card('conference', tRaw('Conference opener'));
  card('mascot');
  card('music', tRaw('Music generator'));
  card('chart', tRaw('Chart'));
  card('destination', tRaw('Destination campaign'));
  if (!grid.childElementCount) status.textContent = tRaw('No tools to show.');
  const credit = document.createElement('a');
  credit.href = 'https://www.openstreetmap.org/copyright';
  credit.textContent = '© OpenStreetMap';
  credit.target = '_blank';
  credit.rel = 'noopener noreferrer';
  const footer = document.createElement('footer');
  const notes = document.createElement('a');
  notes.href = 'https://github.com/lolly-tools/lolly/blob/main/releases/2.0.0.md';
  notes.target = '_blank';
  notes.rel = 'noopener noreferrer';
  notes.textContent = tRaw('Release notes');
  footer.append(notes);
  if (grid.querySelector('[data-example=destination]')) footer.append(credit);
  modal.el.append(header, status, grid, footer);
  close.focus();
}

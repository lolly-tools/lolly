// SPDX-License-Identifier: MPL-2.0
/**
 * Side-by-side Colourway and Mode compare sheet for rapid visual iteration.
 *
 * Tiles every multi-option group offered by the active document's
 * `DocumentThemePort` (Colourway swatches, Light/Dark modes, and custom token
 * axes) so a person can preview and adopt any look with one click without
 * duplicating the file.
 */
import './theme-compare-sheet.css';
import type {
  DocumentThemeGroup,
  DocumentThemeOption,
  DocumentThemePort,
} from '../lib/document-theme.ts';
import { t } from '../i18n.ts';
import { closeButton } from '../lib/close-button.ts';
import { mountModal } from './modal.ts';

const HEX = /^#[0-9a-f]{6}$/i;

/** True when the port exposes at least one theme group with two or more choices to compare. */
export function canCompareDocumentThemes(port: DocumentThemePort | undefined): boolean {
  if (!port) return false;
  return port.groups().some((g) => g.options.length > 1);
}

function paintCardPreview(
  preview: HTMLElement,
  group: DocumentThemeGroup,
  option: DocumentThemeOption,
): void {
  const swatch = option.swatch;
  if (swatch && HEX.test(swatch.lead)) {
    preview.style.setProperty('--compare-lead', swatch.lead);
    preview.style.setProperty(
      '--compare-partner',
      swatch.partner && HEX.test(swatch.partner) ? swatch.partner : swatch.lead,
    );
    return;
  }
  if (group.kind === 'mode') {
    const lower = `${option.id} ${option.label}`.toLowerCase();
    if (lower.includes('dark')) {
      preview.classList.add('theme-compare-preview--mode-dark');
    } else {
      preview.classList.add('theme-compare-preview--mode-light');
    }
  }
}

export interface OpenThemeCompareOpts {
  /** Element to return focus to when the compare sheet closes. */
  trigger?: HTMLElement | null;
  /** Document to mount the dialog into (defaults to global `document`). */
  doc?: Document;
  /** Called after a theme choice settles or fails so the caller can repaint if needed. */
  onChosen?: () => void;
}

/** Open the modal Compare sheet for a document's Colourway and Mode groups. */
export function openThemeCompareSheet(
  port: DocumentThemePort,
  opts: OpenThemeCompareOpts = {},
): HTMLDialogElement | null {
  const doc = opts.doc ?? document;
  const groups = port.groups().filter((g) => g.options.length > 1);
  if (groups.length === 0) return null;

  doc.querySelector<HTMLDialogElement>('dialog.theme-compare-dialog')?.remove();

  let off: (() => void) | undefined;
  const handle = mountModal('', {
    className: 'theme-compare-dialog',
    container: doc.body,
    onClose: () => {
      off?.();
      opts.trigger?.focus?.();
    },
  });
  const dialog = handle.el;
  dialog.setAttribute('aria-labelledby', 'theme-compare-heading');

  const shell = doc.createElement('div');
  shell.className = 'theme-compare-shell';

  const head = doc.createElement('div');
  head.className = 'theme-compare-head';

  const titleWrap = doc.createElement('div');
  titleWrap.className = 'theme-compare-title-wrap';

  const title = doc.createElement('h2');
  title.id = 'theme-compare-heading';
  title.className = 'theme-compare-title';
  title.textContent = t('Compare looks');

  const sub = doc.createElement('p');
  sub.className = 'theme-compare-sub';
  sub.textContent = t('Pick any colourway or mode to preview it live on the canvas.');
  titleWrap.append(title, sub);

  const closeBtn = closeButton({ label: t('Close') }, doc);
  closeBtn.addEventListener('click', () => handle.close());
  head.append(titleWrap, closeBtn);

  const body = doc.createElement('div');
  body.className = 'theme-compare-body';

  function renderBody(): void {
    body.replaceChildren();
    const liveGroups = port.groups().filter((g) => g.options.length > 1);
    for (const group of liveGroups) {
      const sec = doc.createElement('section');
      sec.className = 'theme-compare-group';

      const heading = doc.createElement('h3');
      heading.className = 'theme-compare-group-title';
      heading.textContent = group.label;
      sec.append(heading);

      const grid = doc.createElement('div');
      grid.className = 'theme-compare-grid';
      grid.setAttribute('role', 'group');
      grid.setAttribute('aria-label', group.label);

      for (const option of group.options) {
        const isCurrent = option.id === group.active;
        const card = doc.createElement('button');
        card.type = 'button';
        card.className = 'theme-compare-card';
        card.dataset.compareGroup = group.id;
        card.dataset.compareOption = option.id;
        card.setAttribute('aria-pressed', isCurrent ? 'true' : 'false');

        const preview = doc.createElement('div');
        preview.className = 'theme-compare-preview';
        preview.setAttribute('aria-hidden', 'true');
        paintCardPreview(preview, group, option);

        const meta = doc.createElement('div');
        meta.className = 'theme-compare-meta';

        const label = doc.createElement('span');
        label.className = 'theme-compare-label';
        label.textContent = option.label;
        meta.append(label);

        if (isCurrent) {
          const badge = doc.createElement('span');
          badge.className = 'theme-compare-active';
          badge.textContent = t('Active');
          meta.append(badge);
        }

        card.append(preview, meta);
        card.addEventListener('click', () => {
          if (option.id === group.active) return;
          void port
            .choose(group.id, option.id)
            .then(() => {
              if (dialog.isConnected) renderBody();
              opts.onChosen?.();
            })
            .catch(() => {
              if (dialog.isConnected) renderBody();
              opts.onChosen?.();
            });
        });
        grid.append(card);
      }

      sec.append(grid);
      body.append(sec);
    }
  }

  renderBody();
  shell.append(head, body);
  dialog.replaceChildren(shell);

  off = port.subscribe?.(() => {
    if (dialog.isConnected) renderBody();
  });

  return dialog;
}

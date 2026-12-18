// SPDX-License-Identifier: MPL-2.0
/**
 * Outcome-led recipient landing preview and quick-jump outcome bar for Share
 * (components/share-dialog.ts). Built entirely with DOM APIs (zero innerHTML sinks)
 * so senders immediately see what screen opens first and where recipient edits go.
 */
import { t } from '../i18n.ts';
import { iconNode } from '../lib/icon-node.ts';

export interface ShareLandingState {
  tooLarge: boolean;
  hasDeviceLink: boolean;
  encrypted: boolean;
  fullscreen: boolean;
  nostage: boolean;
  autoDownload: boolean;
  exportExpanded: boolean;
  exposedFields: number;
}

/** Count exposed recipient fields from a Share document snapshot (`__designTool`) or explicit count. */
export function readExposedFieldCount(readDocument?: () => { inputs?: Record<string, unknown> }): number {
  try {
    const raw = readDocument?.()?.inputs?.__designTool;
    const parsed = typeof raw === 'string' ? (JSON.parse(raw) as { inputs?: unknown[] }) : (raw as { inputs?: unknown[] } | undefined);
    return Array.isArray(parsed?.inputs) ? parsed.inputs.length : 0;
  } catch {
    return 0;
  }
}

export interface ShareLandingHandle {
  previewEl: HTMLElement;
  outcomesEl: HTMLElement;
  update(state: ShareLandingState): void;
  syncOutcomes(): void;
}

export function mountShareLandingCue(
  dialog: HTMLElement,
  opts: {
    onRequestFieldEdits?: () => void;
  } = {},
): ShareLandingHandle {
  const doc = dialog.ownerDocument;

  // 1. Outcome quick-jump pill bar (shows only outcomes available in this deployment/tool).
  const outcomesEl = doc.createElement('nav');
  outcomesEl.className = 'share-outcome-bar';
  outcomesEl.setAttribute('data-share-outcomes', '');
  outcomesEl.setAttribute('aria-label', t('Share outcomes'));
  outcomesEl.hidden = true;

  // 2. Dynamic recipient landing preview card beside/under Copy.
  const previewEl = doc.createElement('div');
  previewEl.className = 'share-landing-preview';
  previewEl.setAttribute('data-share-landing-preview', '');

  const headRow = doc.createElement('div');
  headRow.className = 'share-landing-lead';
  const eyeGlyph = iconNode('eye');
  if (eyeGlyph) {
    eyeGlyph.setAttribute('width', '15');
    eyeGlyph.setAttribute('height', '15');
    eyeGlyph.setAttribute('aria-hidden', 'true');
    headRow.appendChild(eyeGlyph);
  }
  const firstScreen = doc.createElement('span');
  firstScreen.className = 'share-landing-first';
  firstScreen.setAttribute('data-share-landing-first', '');
  headRow.appendChild(firstScreen);

  const ownership = doc.createElement('p');
  ownership.className = 'share-landing-where';
  ownership.setAttribute('data-share-landing-where', '');
  ownership.textContent = t('Changes stay with the recipient unless you use a team review link or live collab.');

  previewEl.append(headRow, ownership);

  const linkRow = dialog.querySelector<HTMLElement>('.share-dialog-body > .share-link-row');
  if (linkRow) {
    linkRow.after(previewEl, outcomesEl);
  }

  function revealSection(target: HTMLElement | null): void {
    if (!target) return;
    const details = target.matches('details')
      ? (target as HTMLDetailsElement)
      : target.closest<HTMLDetailsElement>('details');
    if (details) details.open = true;
    const focusable = (details ?? target).querySelector<HTMLElement>('button, input, select, a');
    try { (focusable ?? details ?? target).scrollIntoView?.({ block: 'nearest' }); } catch { /* jsdom */ }
    focusable?.focus({ preventScroll: true });
  }

  function findAgentSection(): HTMLElement | null {
    return dialog.querySelector<HTMLElement>(
      '.share-agent-actions, .example-agent, [data-share-section*="agent" i]',
    )?.closest<HTMLElement>('details, section') ?? null;
  }

  function findCollabSection(): HTMLElement | null {
    return dialog.querySelector<HTMLElement>(
      '.share-private-collab, [data-share-section*="collab" i], [data-share-section*="team" i]',
    )?.closest<HTMLElement>('details, section') ?? null;
  }

  function findFieldsSection(): HTMLElement | null {
    return dialog.querySelector<HTMLElement>(
      '.tool-share, [data-share-section*="tool-share" i]',
    )?.closest<HTMLElement>('details, section') ?? null;
  }

  function syncOutcomes(): void {
    const items: Array<{ id: string; label: string; run: () => void }> = [
      {
        id: 'copy',
        label: t('Send a copy'),
        run: () => {
          const field = dialog.querySelector<HTMLInputElement>('.share-link-field');
          if (field && !field.disabled && field.value) {
            field.focus({ preventScroll: true });
            field.select();
          } else {
            revealSection(dialog.querySelector<HTMLElement>('[data-share-file]'));
          }
        },
      },
    ];

    const fieldsSection = findFieldsSection();
    if (fieldsSection || opts.onRequestFieldEdits) {
      items.push({
        id: 'fields',
        label: t('Request field edits'),
        run: () => {
          if (fieldsSection) revealSection(fieldsSection);
          else opts.onRequestFieldEdits?.();
        },
      });
    }

    const collabSection = findCollabSection();
    if (collabSection) {
      items.push({
        id: 'collab',
        label: t('Work live together'),
        run: () => revealSection(collabSection),
      });
    }

    const agentSection = findAgentSection();
    if (agentSection) {
      items.push({
        id: 'agent',
        label: t('Invite an agent'),
        run: () => revealSection(agentSection),
      });
    }

    outcomesEl.replaceChildren();
    if (items.length < 2) {
      outcomesEl.hidden = true;
      return;
    }
    for (const item of items) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'share-outcome-pill';
      btn.setAttribute('data-share-outcome', item.id);
      btn.textContent = item.label;
      btn.addEventListener('click', item.run);
      outcomesEl.appendChild(btn);
    }
    outcomesEl.hidden = false;
  }

  function update(state: ShareLandingState): void {
    let screen: string;
    if (state.tooLarge && !state.hasDeviceLink) {
      screen = t('Recipient sees: Editable .lolly file (download below)');
    } else if (state.encrypted) {
      screen = t('Recipient sees: Password prompt before opening');
    } else if (state.fullscreen || state.nostage) {
      screen = t('Recipient sees: Fullscreen artwork preview');
    } else if (state.autoDownload) {
      screen = t('Recipient sees: Export download prompt');
    } else if (state.exportExpanded) {
      screen = t('Recipient sees: Editable copy with Export open');
    } else if (state.exposedFields > 0) {
      const countText = state.exposedFields === 1
        ? t('1 editable field')
        : t('{count} editable fields', { count: String(state.exposedFields) });
      screen = t('Recipient sees: Guided input form ({count})', { count: countText });
    } else {
      screen = t('Recipient sees: Editable copy in Lolly');
    }
    firstScreen.textContent = screen;
  }

  return { previewEl, outcomesEl, update, syncOutcomes };
}

// SPDX-License-Identifier: MPL-2.0
/**
 * The design-system rows of Design's Document controls: the context strip that says
 * which design system, version and theme choices the document draws with (plan 286
 * section 5.1), and one segmented row per theme group (plan 291 W4), labelled by
 * the group (Mode, Colourway) since plans/319 A4.
 *
 * Both read the inspector's theme port (lib/document-theme.ts). The theme choice is
 * the DOCUMENT's: it is saved with the session and never written to the design
 * system, and the inspector the strip opens is read-only.
 */
import { pairedColourways } from '../lib/paired-colourways.ts';
import type { DocumentThemePort } from '../lib/document-theme.ts';
import { tokenContextModel } from '../components/token-context-strip.ts';
import { helpTip } from '../components/help-tip.ts';
import { segHtml } from './free-canvas-fields.ts';
import { escape as esc } from '../utils.ts';
import { t, tRaw } from '../i18n.ts';
import { whenGone } from '../lib/when-gone.ts';
import { currentPiece, onPieceKitChange, partnerKitStatus, runPieceKitAction } from '../lib/partner-kit-state.ts';

/**
 * The theme rows' segment names: one per group, named by the group's index so a
 * design system's own ids never reach markup. The inspector routes a press on one
 * to `chooseDocumentTheme`, since a theme is not a box field.
 */
export const THEME_SEG = 'lolly-doc-theme-';

/**
 * The partner kit's line for Design's Document section (plans/82 M8): the same words and
 * actions the tool sidebar's Design system section shows, for the piece being edited.
 */
export function partnerKitRowHtml(): string {
  const status = partnerKitStatus(currentPiece());
  if (!status) return '';
  const inner = status.kind === 'attached'
    ? `<span class="partner-kit-line-text">${esc(tRaw('Partner kit: {company} · revision {revision}', { company: status.label, revision: status.revision }))}</span>`
      + `<button type="button" class="tool-notice-link" data-partner-kit="detach">${esc(t('Detach'))}</button>`
    : `<button type="button" class="tool-notice-link" data-partner-kit="attach">${esc(tRaw('Attach {company}’s kit', { company: status.label }))}</button>`;
  return `<div class="fc-row partner-kit-line" data-partner-kit-row>${inner}</div>`;
}

/** Interactive theme segmented rows (Colourway, Mode) plus any partner-kit bar. */
export function documentThemeRows(port: DocumentThemePort | undefined): string {
  if (!port) return '';
  if (pairedColourways(port, port.groups())) return partnerKitRowHtml() + '<div data-document-colourways></div>';
  return partnerKitRowHtml() + port.groups().map((g, gi) => {
    const tip = helpTip(t('Colours linked to the design system follow this choice.'));
    return `<div class="fc-row help-tip-host"><span class="fc-row-help-label"><span>${esc(g.label)}</span>${tip.button}</span>`
      + segHtml(`${THEME_SEG}${gi}`, String(g.options.findIndex((o) => o.id === g.active)), g.options.map((o, oi) => [String(oi), o.label]), g.label)
      + `${tip.pop}</div>`;
  }).join('');
}

/** Compact, single-row Design system summary at the foot of Style & look. */
export function documentSystemRow(port: DocumentThemePort | undefined): string {
  const context = port?.context?.();
  if (!port || !context) return '';
  const model = tokenContextModel(context.snapshot, {
    selection: context.selection,
    scope: context.selection ? 'document' : 'system',
    choices: 'document',
    compact: true,
  });
  const resetBtn = port.follow && model.scope === 'document'
    ? `<button type="button" class="btn btn--ghost btn--sm" data-token-context-follow>${esc(t('Reset'))}</button>`
    : '';
  const inspectBtn = port.inspect
    ? `<button type="button" class="btn btn--ghost btn--sm" data-token-context-inspect>${esc(t('Tokens'))}</button>`
    : '';
  const compareBtn = port.groups().some((g) => g.options.length > 1)
    ? `<button type="button" class="btn btn--ghost btn--sm" data-token-context-compare>${esc(t('Compare'))}</button>`
    : '';
  return `<div class="fc-row fc-doc-system" role="group" aria-label="${esc(t('Design system context'))}" data-token-context data-token-context-scope="${model.scope}">`
    + `<span>${esc(t('Design system'))}</span>`
    + `<div class="fc-doc-system-val"><strong class="fc-doc-system-name">${esc(model.label)}</strong>${resetBtn}${inspectBtn}${compareBtn}</div>`
    + '</div>';
}

/** What the inspector memoises its repaint on for these rows. */
export function documentThemeSignature(port: DocumentThemePort | undefined): unknown {
  if (!port) return null;
  const context = port.context?.();
  const system = context?.snapshot.system;
  return [port.groups(), partnerKitStatus(currentPiece()), context ? [system?.id, system?.label, system?.source, system?.locked, context.snapshot.version, context.selection ?? null] : null];
}

/**
 * Apply a theme segment press: index back to ids, then the port does the rest. A
 * refused change calls `refused`, which repaints the segment onto the theme in force.
 */
export function chooseDocumentTheme(port: DocumentThemePort | undefined, field: string, value: string | undefined, refused: () => void): void {
  const group = port?.groups()[Number(field.slice(THEME_SEG.length))];
  const option = group?.options[Number(value)];
  if (!port || !group || !option || option.id === group.active) return;
  void port.choose(group.id, option.id).catch((error: unknown) => {
    console.warn('[design] the theme could not be changed:', error);
    refused();
  });
}

/** Wire the strip's actions after a repaint. Both act on the document only. */
/** One partner kit watch per inspector column: a kit read or detached repaints the column. */
const kitWatch = new WeakMap<HTMLElement, () => void>();

export function wireDocumentContext(root: HTMLElement, port: DocumentThemePort | undefined, refused: () => void): void {
  if (!port) return;
  const holder = root.querySelector<HTMLElement>('[data-document-colourways]');
  if (holder && !holder.dataset.mounted) {
    holder.dataset.mounted = 'true';
    void import('../components/theme-choices.ts').then(({ mountThemeChoices }) => {
      if (!holder.isConnected) return;
      const control = mountThemeChoices(holder, port);
      whenGone(holder, () => control.destroy());
    });
  }
  if (!kitWatch.has(root)) {
    const off = onPieceKitChange(() => { if (root.isConnected) refused(); });
    kitWatch.set(root, off);
    whenGone(root, () => { off(); kitWatch.delete(root); });
  }
  // The partner kit's Attach or Detach, then a repaint with the line it leaves.
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-partner-kit-row] [data-partner-kit]')) {
    button.addEventListener('click', () => {
      const act = button.dataset.partnerKit === 'detach' ? 'detach' : 'attach';
      void runPieceKitAction(act).finally(refused);
    });
  }
  const inspect = root.querySelector<HTMLButtonElement>('[data-token-context-inspect]');
  inspect?.addEventListener('click', () => {
    void port.inspect?.().catch((error: unknown) => {
      console.warn('[design] the token inspector could not open:', error);
      inspect.textContent = t('Tokens could not be read.');
    });
  });
  root.querySelector<HTMLButtonElement>('[data-token-context-follow]')?.addEventListener('click', () => {
    void port.follow?.().catch((error: unknown) => {
      console.warn('[design] the theme could not be changed:', error);
      refused();
    });
  });
  const compare = root.querySelector<HTMLButtonElement>('[data-token-context-compare]');
  compare?.addEventListener('click', () => {
    void import('../components/theme-compare-sheet.ts').then((m) => {
      m.openThemeCompareSheet(port, {
        trigger: compare,
        doc: root.ownerDocument,
        onChosen: refused,
      });
    });
  });
}

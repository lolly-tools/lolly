// SPDX-License-Identifier: MPL-2.0
/** Pro / Batch mode - the Translate dialog (plan 439): languages, one button, and the translator's file. */
import { sortedLangs, LANG_META, type Lang } from '@lolly/engine';
import { mountModal } from '../components/modal.ts';
import { openTranslator, translatorState, type OnDeviceTranslator, type TranslatorState } from '../lib/on-device-translator.ts';
import { currentLang, t, tRaw } from '../i18n.ts';
import { closeButtonHtml } from '../lib/close-button.ts';
import { escape as escapeHtml } from '../utils.ts';
import { draftRow, rowLang, rowTexts, translatedCopy, type TranslatableRow } from './translate-rows.ts';

export interface TranslateDialogDeps<R extends TranslatableRow> {
  /** The rows to translate. */
  rows: readonly R[];
  newUid(): string;
  /** Words that stay the same in every language. */
  names: readonly string[];
  /** Adds each copy after the row it came from. */
  add(copies: ReadonlyArray<{ after: string; row: R }>): void;
  /** Present when the batch has translated rows. */
  saveSheet?(): void;
  loadSheet?(): void;
}

export function openTranslateDialog<R extends TranslatableRow>(deps: TranslateDialogDeps<R>): void {
  const rows = deps.rows.filter(row => rowTexts(row).length);
  const langs = sortedLangs();
  const first = rows.map(rowLang).find(Boolean) as Lang | undefined;
  let from: string = first ?? currentLang();
  const states = new Map<string, TranslatorState>();
  const controller = new AbortController();
  let working = false;

  const modal = mountModal(`
    <header class="pro-tr-head"><h2 class="modal-title">${escapeHtml(t('Translate'))}</h2>
    <label class="pro-tr-from"><span>${escapeHtml(t('From'))}</span><select class="field-select field-select--auto" data-from>${
      langs.map(lang => `<option value="${lang}"${lang === from ? ' selected' : ''}>${escapeHtml(LANG_META[lang].nativeName)}</option>`).join('')}</select></label>
    ${closeButtonHtml({ attrs: { 'data-close': true } })}</header>
    <div class="pro-tr-langs" role="group" aria-label="${escapeHtml(t('To'))}">${
      langs.map(lang => `<label data-lang="${lang}"><input type="checkbox" class="field-check" value="${lang}"><span lang="${LANG_META[lang].htmlLang}">${escapeHtml(LANG_META[lang].nativeName)}</span></label>`).join('')}</div>
    <p class="pro-tr-status" role="status" aria-live="polite"></p>
    <div class="modal-actions">
      ${deps.saveSheet ? `<button type="button" class="btn btn--ghost" data-save title="${escapeHtml(t('Export a file for a translator'))}">${escapeHtml(t('Export'))}</button>` : ''}
      ${deps.loadSheet ? `<button type="button" class="btn btn--ghost" data-load title="${escapeHtml(t('Import a translated file'))}">${escapeHtml(t('Import'))}</button>` : ''}
      <button type="button" class="btn btn--primary" data-go disabled></button>
    </div>`, { className: 'modal pro-tr', ariaLabel: t('Translate'), onClose: () => controller.abort() });
  const q = <E extends HTMLElement>(selector: string): E => modal.el.querySelector<E>(selector)!;
  q('[data-close]').addEventListener('click', () => modal.close());
  const go = q<HTMLButtonElement>('[data-go]');
  const status = q<HTMLElement>('.pro-tr-status');
  const fromSelect = q<HTMLSelectElement>('[data-from]');
  const boxes = [...modal.el.querySelectorAll<HTMLInputElement>('.pro-tr-langs input')];
  const chosen = (): string[] => boxes.filter(box => box.checked && !box.disabled).map(box => box.value);

  function sync(): void {
    const picked = chosen();
    const can = picked.filter(lang => (states.get(lang) ?? 'none') !== 'none');
    go.disabled = working || !picked.length || !rows.length || !states.size;
    go.textContent = picked.length && !can.length ? t('Add untranslated copies')
      : can.some(lang => states.get(lang) === 'download') ? t('Download and translate') : t('Translate');
    if (!working && !rows.length) status.textContent = t('The selected rows have no text to translate.');
  }

  async function readStates(): Promise<void> {
    const source = from;
    for (const box of boxes) {
      box.disabled = box.value === source;
      box.closest('label')!.hidden = box.value === source;
    }
    states.clear();
    sync();
    const found = await Promise.all(langs.map(async lang => [lang, await translatorState(source, lang)] as const));
    if (source !== from || controller.signal.aborted) return;
    for (const [lang, state] of found) states.set(lang, state);
    sync();
  }

  async function run(): Promise<void> {
    const picked = chosen();
    working = true;
    for (const control of [...boxes, fromSelect]) control.disabled = true;
    const progress = new Map<string, number>();
    const showDownload = (): void => {
      const parts = [...progress].filter(([, part]) => part < 1);
      if (parts.length) status.textContent = parts.map(([lang, part]) => `${LANG_META[lang as Lang].nativeName} ${Math.round(part * 100)}%`).join(' · ');
    };
    // Every translator is opened in this press, before the first wait: a browser starts a
    // download only while the press is recent.
    const opening = picked.map(async (lang): Promise<[string, OnDeviceTranslator | null]> => {
      const state = states.get(lang) ?? 'none';
      if (state === 'none') return [lang, null];
      if (state === 'download') { progress.set(lang, 0); showDownload(); }
      try {
        return [lang, await openTranslator(from, lang, { signal: controller.signal, onProgress: part => { progress.set(lang, part); showDownload(); } })];
      } catch { return [lang, null]; }
      finally { progress.delete(lang); showDownload(); }
    });
    sync();
    const translators = await Promise.all(opening);
    const undrafted: string[] = [];
    try {
      const copies: Array<{ after: string; row: R }> = [];
      const total = rows.length * translators.filter(([, translator]) => translator).length;
      let done = 0;
      for (const [lang, translator] of translators) {
        const memo = new Map<string, Promise<string>>();
        let failed = !translator;
        for (const row of rows) {
          controller.signal.throwIfAborted();
          const copy = translatedCopy(row, from, lang, deps.newUid(), crypto.randomUUID().slice(0, 13));
          if (translator && !failed) {
            status.textContent = tRaw('{n} of {total}', { n: ++done, total });
            try { await draftRow(copy, text => translator.translate(text), { names: deps.names, memo }); }
            catch { controller.signal.throwIfAborted(); failed = true; }
          }
          copies.push({ after: row.uid, row: copy });
        }
        if (failed && states.get(lang) !== 'none') undrafted.push(LANG_META[lang as Lang].nativeName);
      }
      controller.signal.throwIfAborted();
      // In row order, each row followed by its languages.
      deps.add(rows.flatMap(row => copies.filter(copy => copy.after === row.uid)));
      if (!undrafted.length) { modal.close(); return; }
      status.textContent = tRaw('Added without a draft: {languages}', { languages: undrafted.join(', ') });
      for (const box of boxes) box.checked = false;
    } catch (error) {
      if (controller.signal.aborted) return;
      status.textContent = error instanceof Error ? error.message : String(error);
    } finally {
      for (const [, translator] of translators) translator?.destroy();
      working = false;
      fromSelect.disabled = false;
      if (!controller.signal.aborted) void readStates();
    }
  }

  fromSelect.addEventListener('change', () => { from = fromSelect.value; void readStates(); });
  q('.pro-tr-langs').addEventListener('change', sync);
  go.addEventListener('click', () => void run());
  modal.el.querySelector('[data-save]')?.addEventListener('click', () => { modal.close(); deps.saveSheet?.(); });
  modal.el.querySelector('[data-load]')?.addEventListener('click', () => { modal.close(); deps.loadSheet?.(); });
  void readStates();
}

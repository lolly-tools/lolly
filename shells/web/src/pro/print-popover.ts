// SPDX-License-Identifier: MPL-2.0
/**
 * Run-level print settings popover (bleed, print marks, CMYK press condition)
 * for Batch mode. Extracted from pro/index.ts to keep the orchestrator lean.
 */
import { CMYK_CONDITIONS, DEFAULT_CMYK_CONDITION } from '@lolly/engine';
import { marksToCsv, csvToMarks } from '../lib/print-marks-csv.ts';
import { t } from '../i18n.ts';
import { escape as esc } from '../utils.ts';

export interface PrintStateSlice {
  rows: ReadonlyArray<{ toolId: string; format?: string }>;
  format: string;
  profile: string;
  bleed: string;
  marks: string;
}

export type PrintPopoverEl = HTMLElement & {
  _onOutside?: (e: PointerEvent) => void;
};

export const isCmykFmt = (f: string | undefined): boolean => f === 'pdf-cmyk' || f === 'cmyk-tiff';
export const isPrintFmt = (f: string | undefined): boolean => f === 'pdf' || f === 'pdf-cmyk' || f === 'cmyk-tiff';

const DEFAULT_MARKS_CSV = 'crop,reg,bleed,prov';
const DEFAULT_MARKS_CSV_CMYK = 'crop,reg,bleed,bars,prov';
const DEFAULT_BLEED_MM = 3;

export interface PrintPopoverController {
  syncPrintButton(): void;
  openPrintPopover(anchorEl: HTMLElement): void;
  closePrintPopover(): void;
}

export function createPrintPopoverController(deps: {
  state: PrintStateSlice;
  printBtn: HTMLButtonElement;
  closeOtherPopovers(): void;
  setHtml(target: HTMLElement, html: string): void;
}): PrintPopoverController {
  const { state, printBtn, closeOtherPopovers, setHtml } = deps;
  let printPop: PrintPopoverEl | null = null;

  function effectiveFormats(): Set<string> {
    const picked = state.rows.filter(r => r.toolId).map(r => r.format || state.format);
    return new Set(picked.length ? picked : [state.format]);
  }

  function anyPrintFormat(): boolean {
    return [...effectiveFormats()].some(isPrintFmt);
  }

  function anyCmykFormat(): boolean {
    return [...effectiveFormats()].some(isCmykFmt);
  }

  function closePrintPopover(): void {
    if (!printPop) return;
    if (printPop._onOutside) document.removeEventListener('pointerdown', printPop._onOutside);
    printPop.remove();
    printPop = null;
    printBtn.setAttribute('aria-expanded', 'false');
  }

  function syncPrintButton(): void {
    printBtn.hidden = !anyPrintFormat();
    const on = Boolean(state.bleed || state.marks || state.profile);
    printBtn.classList.toggle('is-on', on);
    printBtn.setAttribute(
      'aria-label',
      on ? t('Print settings for every row - on') : t('Print settings for every row'),
    );
    if (printBtn.hidden) closePrintPopover();
  }

  function positionPrintPopover(pop: PrintPopoverEl, anchorEl: HTMLElement): void {
    const r = anchorEl.getBoundingClientRect();
    const w = 280;
    pop.style.top = `${Math.round(r.bottom + window.scrollY + 6)}px`;
    pop.style.left = `${Math.round(Math.max(8, Math.min(r.right + window.scrollX - w, window.innerWidth - w - 8)))}px`;
  }

  function openPrintPopover(anchorEl: HTMLElement): void {
    closeOtherPopovers();
    if (printPop) {
      closePrintPopover();
      return;
    }

    const marks = csvToMarks(state.marks);
    const enabled = Boolean(state.bleed || state.marks);
    const mm = state.bleed ? (parseFloat(state.bleed) || DEFAULT_BLEED_MM) : DEFAULT_BLEED_MM;
    const cmykMap = CMYK_CONDITIONS as Record<string, { info?: string } | undefined>;
    const initProfile = state.profile && cmykMap[state.profile] ? state.profile : DEFAULT_CMYK_CONDITION;
    const check = (on: boolean | undefined): string => (on ? ' checked' : '');
    const pm = marks ?? csvToMarks(anyCmykFormat() ? DEFAULT_MARKS_CSV_CMYK : DEFAULT_MARKS_CSV)!;

    const pop: PrintPopoverEl = document.createElement('div');
    pop.className = 'pro-popover pro-popover--print';
    setHtml(
      pop,
      `
      <div class="pro-popover-title">${esc(t('Print marks & bleed'))}</div>
      <label class="pro-print-enable">
        <input type="checkbox" class="field-check" data-print-enable${check(enabled)}>
        <span>${esc(t('Add bleed and marks to every row'))}</span>
      </label>
      <div class="pro-print-body" data-print-body${enabled ? '' : ' hidden'}>
        <label class="pro-print-bleed">
          <span>${esc(t('Bleed'))}</span>
          <input type="number" class="pro-sess-input" data-print-bleed value="${mm}" min="0" max="25" step="0.5"
            aria-label="${esc(t('Bleed in millimetres'))}">
          <span>mm</span>
        </label>
        <div class="pro-print-toggles">
          <label><input type="checkbox" class="field-check" data-mark="crop"${check(pm.crop)}> ${esc(t('Crop'))}</label>
          <label><input type="checkbox" class="field-check" data-mark="reg"${check(pm.registration)}> ${esc(t('Registration'))}</label>
          <label><input type="checkbox" class="field-check" data-mark="bleed"${check(pm.bleed)}> ${esc(t('Bleed'))}</label>
          <label><input type="checkbox" class="field-check" data-mark="bars"${check(pm.colorBars)}> ${esc(t('Color bars'))}</label>
          <label><input type="checkbox" class="field-check" data-mark="prov"${check(pm.provenance)}> ${esc(t('Stamp details'))}</label>
        </div>
      </div>
      <div class="pro-print-cmyk"${anyCmykFormat() ? '' : ' hidden'}>
        <label class="pro-print-profile">
          <span>${esc(t('Color profile'))}</span>
          <select class="field-select field-select--sm" data-cmyk-profile aria-label="${esc(t('CMYK press profile'))}">
            ${Object.entries(CMYK_CONDITIONS).map(([id, c]) => `<option value="${esc(id)}"${id === initProfile ? ' selected' : ''}>${esc((c as { info?: string }).info ?? id)}</option>`).join('')}
          </select>
        </label>
      </div>
      <p class="pro-print-hint">${esc(t('Applies to every row. A row that carries its own print settings keeps them.'))}</p>
      <div class="pro-popover-actions"><button type="button" class="btn" data-print-done>${esc(t('Done'))}</button></div>
    `,
    );
    document.body.appendChild(pop);
    positionPrintPopover(pop, anchorEl);
    printBtn.setAttribute('aria-expanded', 'true');

    const enableEl = pop.querySelector<HTMLInputElement>('[data-print-enable]')!;
    const bodyEl = pop.querySelector<HTMLElement>('[data-print-body]')!;
    const bleedEl = pop.querySelector<HTMLInputElement>('[data-print-bleed]')!;
    const profileEl = pop.querySelector<HTMLSelectElement>('[data-cmyk-profile]')!;

    const readBack = (): void => {
      if (!enableEl.checked) {
        state.bleed = '';
        state.marks = '';
      } else {
        const v = parseFloat(bleedEl.value);
        state.bleed = v > 0 ? `${v}mm` : '';
        state.marks = marksToCsv({
          crop: pop.querySelector<HTMLInputElement>('[data-mark="crop"]')!.checked,
          registration: pop.querySelector<HTMLInputElement>('[data-mark="reg"]')!.checked,
          bleed: pop.querySelector<HTMLInputElement>('[data-mark="bleed"]')!.checked,
          colorBars: pop.querySelector<HTMLInputElement>('[data-mark="bars"]')!.checked,
          provenance: pop.querySelector<HTMLInputElement>('[data-mark="prov"]')!.checked,
        });
      }
      state.profile = anyCmykFormat() ? profileEl.value : state.profile;
      bodyEl.hidden = !enableEl.checked;
      syncPrintButton();
    };

    pop.addEventListener('change', readBack);
    pop.addEventListener('input', (e) => {
      if ((e.target as HTMLElement).matches('[data-print-bleed]')) readBack();
    });
    pop.querySelector('[data-print-done]')!.addEventListener('click', () => {
      closePrintPopover();
      printBtn.focus();
    });
    pop.addEventListener('keydown', (e) => {
      if ((e as KeyboardEvent).key === 'Escape') {
        e.preventDefault();
        closePrintPopover();
        printBtn.focus();
      }
    });
    enableEl.focus();

    const onOutside = (e: PointerEvent): void => {
      if (!pop.contains(e.target as Node) && e.target !== printBtn) closePrintPopover();
    };
    pop._onOutside = onOutside;
    setTimeout(() => document.addEventListener('pointerdown', onOutside), 0);
    printPop = pop;
  }

  return { syncPrintButton, openPrintPopover, closePrintPopover };
}

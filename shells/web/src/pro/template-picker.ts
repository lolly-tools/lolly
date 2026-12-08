// SPDX-License-Identifier: MPL-2.0
/**
 * Searchable template picker popover for single-row __template cells and bulk
 * "Change template..." actions on selected rows.
 */
import { fold, tokenize, scoreHaystack } from '../lib/search/match.ts';
import { t } from '../i18n.ts';
import { escape as esc } from '../utils.ts';

export interface PickerToolItem {
  id: string;
  name: string;
  status?: string;
  icon?: string;
}

type TemplatePopoverEl = HTMLElement & {
  _onOutside?: (e: PointerEvent) => void;
  _row?: string;
};

export interface TemplatePickerController {
  openForRow(td: HTMLElement | null, rowUid: string | null | undefined): void;
  openForBulk(anchorEl: HTMLElement, onPickTool: (toolName: string) => Promise<void> | void): void;
  close(): void;
  isSuppressed(): boolean;
}

export function createTemplatePickerController(deps: {
  tools: readonly PickerToolItem[];
  gridHost: HTMLElement;
  selectRowTemplate(uid: string, toolName: string): Promise<void>;
  closeOtherPopovers(): void;
  setPopoverHtml(target: HTMLElement, html: string): void;
  setListHtml(target: HTMLElement, html: string): void;
}): TemplatePickerController {
  const { tools, gridHost, selectRowTemplate, closeOtherPopovers, setPopoverHtml, setListHtml } = deps;
  let tplPop: TemplatePopoverEl | null = null;
  let tplSuppress = false;

  function close(): void {
    if (!tplPop) return;
    if (tplPop._onOutside) document.removeEventListener('pointerdown', tplPop._onOutside, true);
    tplPop.remove();
    tplPop = null;
    tplSuppress = true;
    setTimeout(() => {
      tplSuppress = false;
    }, 0);
  }

  function mountPopover(
    anchorEl: HTMLElement,
    rowKey: string,
    onCommit: (toolName: string, advance: boolean) => Promise<void>,
  ): void {
    if (tplPop && tplPop._row === rowKey) return;
    closeOtherPopovers();
    close();

    const pop: TemplatePopoverEl = document.createElement('div');
    pop.className = 'pro-popover pro-tpl-popover';
    pop._row = rowKey;
    setPopoverHtml(
      pop,
      `
      <input type="search" class="pro-tpl-search" role="combobox" aria-expanded="true" aria-controls="pro-tpl-listbox" aria-autocomplete="list" aria-activedescendant="" placeholder="${esc(t('Search templates…'))}" autocomplete="off" spellcheck="false" aria-label="${esc(t('Search templates'))}">
      <ul class="pro-tpl-list" id="pro-tpl-listbox" role="listbox"></ul>`,
    );
    document.body.appendChild(pop);
    tplPop = pop;

    const r = anchorEl.getBoundingClientRect();
    const W = Math.max(240, Math.min(window.innerWidth - 12, Math.round(r.width)));
    const left = Math.max(6, Math.min(r.left - 2, window.innerWidth - W - 8));
    const anchorTop = rowKey.startsWith('__bulk') ? Math.round(r.bottom + 4) : Math.round(r.top);
    const availBelow = window.innerHeight - anchorTop - 10;
    const maxH = availBelow >= 180
      ? availBelow
      : Math.max(140, Math.min(340, window.innerHeight - 16));
    const top = availBelow >= 180
      ? anchorTop
      : Math.max(8, window.innerHeight - maxH - 8);
    pop.style.cssText = `position:fixed;top:${top}px;left:${left}px;width:${W}px;max-height:${maxH}px;z-index:9999;`;

    const search = pop.querySelector<HTMLInputElement>('.pro-tpl-search')!;
    const listEl = pop.querySelector<HTMLElement>('.pro-tpl-list')!;
    let shown: readonly PickerToolItem[] = [];
    let active = 0;

    const syncActiveDescendant = (): void => {
      search.setAttribute('aria-activedescendant', listEl.querySelector('.pro-tpl-opt.is-active')?.id ?? '');
    };
    const draw = (q: string): void => {
      const tokens = tokenize(q);
      shown = tokens.length
        ? tools.filter(item => scoreHaystack([{ text: fold(item.name ?? item.id), weight: 1 }], tokens) > 0)
        : tools;
      active = Math.min(active, Math.max(0, shown.length - 1));
      setListHtml(
        listEl,
        shown.length
          ? shown
              .map(
                (item, i) => `<li><button type="button" role="option" id="pro-tpl-opt-${i}" aria-selected="${i === active ? 'true' : 'false'}" class="pro-tpl-opt${i === active ? ' is-active' : ''}" data-tool="${esc(item.name)}">
            <span class="pro-tpl-opt-ic" aria-hidden="true">${item.icon ?? ''}</span><span class="pro-tpl-opt-name">${esc(item.name)}</span>${item.status === 'experimental' ? '<span class="pro-tpl-opt-exp">exp</span>' : ''}
          </button></li>`,
              )
              .join('')
          : `<li class="pro-tpl-none">${t('No templates match “{query}”.', { query: q })}</li>`,
      );
      syncActiveDescendant();
    };
    const highlight = (): void => {
      [...listEl.querySelectorAll('.pro-tpl-opt')].forEach((b, i) => {
        const on = i === active;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      listEl.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' });
      syncActiveDescendant();
    };

    draw('');
    search.addEventListener('input', () => {
      active = 0;
      draw(search.value);
    });
    listEl.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-tool]');
      if (btn?.dataset.tool) void onCommit(btn.dataset.tool, false);
    });
    search.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        active = Math.min(shown.length - 1, active + 1);
        highlight();
        e.preventDefault();
      } else if (e.key === 'ArrowUp') {
        active = Math.max(0, active - 1);
        highlight();
        e.preventDefault();
      } else if (e.key === 'Enter') {
        if (shown[active]) void onCommit(shown[active]!.name, true);
        e.preventDefault();
      }
    });
    pop.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        close();
        anchorEl.focus();
        e.preventDefault();
        e.stopPropagation();
      }
    });

    const onOutside = (e: PointerEvent): void => {
      if (!pop.contains(e.target as Node) && !anchorEl.contains(e.target as Node)) close();
    };
    pop._onOutside = onOutside;
    setTimeout(() => document.addEventListener('pointerdown', onOutside, true), 0);
    if (!window.matchMedia('(pointer: coarse)').matches) search.focus();
  }

  function openForRow(td: HTMLElement | null, rowUid: string | null | undefined): void {
    if (!td || !rowUid) return;
    mountPopover(td, rowUid, async (name, advance) => {
      close();
      await selectRowTemplate(rowUid, name);
      if (advance) {
        const firstEditable =
          gridHost.querySelector<HTMLElement>(`tr[data-row="${CSS.escape(rowUid)}"] td[data-col]:not([data-col^="__"]) .pro-control`)
          ?? gridHost.querySelector<HTMLElement>(`td[data-row="${CSS.escape(rowUid)}"][data-col="__filename"] .pro-control`);
        firstEditable?.focus();
      } else {
        gridHost.querySelector<HTMLElement>(`td[data-row="${CSS.escape(rowUid)}"][data-col="__template"]`)?.focus();
      }
    });
  }

  function openForBulk(anchorEl: HTMLElement, onPickTool: (toolName: string) => Promise<void> | void): void {
    mountPopover(anchorEl, '__bulk__', async (name) => {
      close();
      await onPickTool(name);
      anchorEl.focus();
    });
  }

  return {
    openForRow,
    openForBulk,
    close,
    isSuppressed: () => tplSuppress,
  };
}

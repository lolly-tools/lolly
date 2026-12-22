// SPDX-License-Identifier: MPL-2.0
/**
 * App-wide Spotlight / Alfred search & command palette + mobile bottom-bar results.
 *
 * Operates in two postures over one body-mounted `.spotlight-panel` singleton:
 *  1. Modal Spotlight palette (`.spotlight-panel--modal`): summoned from any view
 *     or active tool/editor via `⌘K` / `Ctrl+K`, `⌃Space` / `⌘Space`, or the desktop
 *     top-bar Search icon (`[data-spotlight-open]`). Owns its own combobox `<input>`,
 *     shows contextual quick links (including the active tool's guide) before typing,
 *     live-filters browse grids behind when applicable, and opens Documentation hits
 *     in the floating/dockable Docs Reader window so editing sessions stay intact.
 *  2. Tethered bottom-bar listbox: on narrow mobile browse views (`<= 640px`), where
 *     `footer.gallery-footer` remains at the bottom of the screen, typing in `.gallery-search`
 *     anchors the grouped listbox directly above the bottom bar.
 */
import { t, tn } from '../i18n.ts';
import { prefersReducedMotion } from '../lib/a11y-prefs.ts';
import { closeButton } from '../lib/close-button.ts';
import { icon } from '../lib/icons.ts';
import { fold, SEARCH_DEBOUNCE_MS, tokenize } from '../lib/search/match.ts';
import {
  GROUP_CAP,
  GROUP_LABELS,
  GROUP_ORDER,
  GROUP_SEE_ALL,
  MIN_QUERY_LENGTH,
  OWN_GROUP_CAP,
  ROUTE_DOMAIN,
  searchProviders,
  type SearchGroupId,
  type SearchHit,
  type SearchProvider,
} from '../lib/search/registry.ts';
import {
  folderScopeDisplayName,
  hitInFolderScope,
  parseProjectFolderScope,
} from '../lib/search/folder-scope.ts';
import {
  toolGuideHref,
  toolGuideLabel,
  toolGuideRows,
  type ToolGuideRow,
} from '../lib/tool-guides.ts';
import { chatEditSource } from '../lib/chat-edits/surface.ts';
import type { PaletteEdit } from '../lib/chat-edits/palette.ts';
import { computeViewportInsets } from '../lib/viewport-insets.ts';
import { escape, safeHref } from '../utils.ts';
import { openAskWindow, openDocsWindow, parseDocsAppHref } from './docs-window.ts';
import { openAssetsShelf } from './assets-shelf.ts';

/** The Assets view's address, which inside a tool opens the shelf beside the work. */
const ASSETS_ROUTE = '#/assets';
import {
  currentSearchRoute,
  driveSearchBarFromModal,
  getSearchBarPlaceholder,
  getSearchBarValue,
  registerSpotlightHook,
  setSearchBarExpanded,
  SPOTLIGHT_LISTBOX_ID,
  type SpotlightHook,
} from './search-bar.ts';

const LISTBOX_ID = SPOTLIGHT_LISTBOX_ID;

/**
 * Injectable seams - module-level and mutable on purpose so unit tests can stub
 * navigation, tab opening, provider loading, and floating Docs Reader handoff.
 */
export const spotlightSeams = {
  /** In-app hashes set location.hash; docs pages ('/info/…') use location.assign. */
  navigate(href: string): void {
    if (href.startsWith('/info')) location.assign(href);
    else location.hash = href;
  },
  openTab(href: string): void {
    window.open(href, '_blank', 'noopener');
  },
  /** Open a `#/docs/...` hit in the floating Docs Reader on desktop (`true` if handled). */
  openDocs(href: string): boolean {
    return openDocsWindow(href);
  },
  /** Open the assets shelf beside the open tool on desktop (`true` if handled). */
  openAssetsShelf(): boolean {
    return openAssetsShelf();
  },
  /** Open an `#/ask` hit in the same window on desktop (`true` if handled). */
  openAsk(question?: string): boolean {
    return openAskWindow(question);
  },
  /** An instruction for the open piece, read by its own rules (`null` when it is only a search). */
  async readEdit(command: string): Promise<PaletteEdit | null> {
    return chatEditSource() ? (await import('../lib/chat-edits/palette.ts')).paletteEdit(command) : null;
  },
  /** Look up contextual guide rows for an active tool id. */
  toolGuides(toolId: string): Promise<readonly ToolGuideRow[]> {
    return toolGuideRows(toolId);
  },
  /** The default provider set, loaded lazily. */
  loadProviders(host: unknown): Promise<void> {
    return import('../lib/search/providers/index.ts').then((m) => m.registerDefaultProviders(host));
  },
};

let inited = false;
let backdropEl: HTMLElement | null = null;
let panelEl: HTMLElement | null = null;
let headEl: HTMLElement | null = null;
let scopeBarEl: HTMLElement | null = null;
let scopeFolderBtn: HTMLButtonElement | null = null;
let scopeAllBtn: HTMLButtonElement | null = null;
let modalInputEl: HTMLInputElement | null = null;
let modalClearBtn: HTMLButtonElement | null = null;
let footEl: HTMLElement | null = null;
let isOpen = false;
let modalMode = false;
let folderScopeGlobal = false;
let lastScopeMatchId: string | null = null;
let activeIndex = -1;
let queryId = 0;
let lastRaw: string | null = null;
let modalDebounce: ReturnType<typeof setTimeout> | undefined;
let returnFocusEl: HTMLElement | null = null;
/** The instruction above the results, the text the list was drawn for, and the text an Enter waits on. */
let edit: PaletteEdit | null = null;
let drawnFor: string | null = null;
let enterWaits: string | null = null;

const listEl = (): HTMLElement | null => panelEl?.querySelector<HTMLElement>('.spotlight-list') ?? null;
const statusEl = (): HTMLElement | null => panelEl?.querySelector<HTMLElement>('.spotlight-status') ?? null;
const rowEls = (): HTMLElement[] => (panelEl ? [...panelEl.querySelectorAll<HTMLElement>('.spotlight-opt')] : []);

function cancelModalDebounce(): void {
  clearTimeout(modalDebounce);
  modalDebounce = undefined;
}

function syncModalClear(): void {
  if (!modalClearBtn || !modalInputEl) return;
  modalClearBtn.hidden = !modalInputEl.value;
}

function setModalExpanded(expanded: boolean, activeDescId: string | null): void {
  if (!modalInputEl) return;
  modalInputEl.setAttribute('aria-expanded', String(expanded));
  if (expanded && activeDescId) modalInputEl.setAttribute('aria-activedescendant', activeDescId);
  else modalInputEl.removeAttribute('aria-activedescendant');
}

function makeHintItem(keys: string, label: string): HTMLElement {
  const wrap = document.createElement('span');
  wrap.className = 'spotlight-foot-item';
  const kbd = document.createElement('kbd');
  kbd.className = 'spotlight-foot-kbd';
  kbd.textContent = keys;
  const text = document.createElement('span');
  text.textContent = label;
  wrap.append(kbd, text);
  return wrap;
}

/** Build the panel scaffold once. */
function ensurePanel(): HTMLElement {
  if (panelEl) return panelEl;

  const backdrop = document.createElement('div');
  backdrop.className = 'spotlight-backdrop';
  backdrop.hidden = true;
  backdrop.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    close({ restoreFocus: true });
  });

  const panel = document.createElement('div');
  panel.className = 'spotlight-panel';
  panel.setAttribute('data-canvas-keys', 'off');
  panel.hidden = true;

  // Modal search header (shown only in modalMode)
  const head = document.createElement('div');
  head.className = 'spotlight-head';
  head.hidden = true;

  const searchGlyph = document.createElement('span');
  searchGlyph.className = 'spotlight-head-icon';
  searchGlyph.setAttribute('aria-hidden', 'true');
  searchGlyph.innerHTML = icon('search');

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'spotlight-input';
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-controls', LISTBOX_ID);
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.placeholder = t('Search Lolly…');
  input.setAttribute('aria-label', t('Search Lolly…'));

  const clear = closeButton({
    size: 'sm',
    className: 'spotlight-clear',
    label: t('Clear search'),
    attrs: { hidden: true },
  });

  const escBtn = document.createElement('button');
  escBtn.type = 'button';
  escBtn.className = 'spotlight-esc-btn';
  escBtn.setAttribute('aria-label', t('Close'));
  const closeKey = document.createElement('span');
  closeKey.className = 'spotlight-close-key';
  closeKey.textContent = 'esc';
  const closeTouch = document.createElement('span');
  closeTouch.className = 'spotlight-close-touch';
  closeTouch.textContent = t('Close');
  escBtn.append(closeKey, closeTouch);

  head.append(searchGlyph, input, clear, escBtn);

  const scopeBar = document.createElement('div');
  scopeBar.className = 'spotlight-scope-bar';
  scopeBar.setAttribute('data-spotlight-scope-bar', '');
  scopeBar.setAttribute('role', 'group');
  scopeBar.setAttribute('aria-label', t('Search scope'));
  scopeBar.hidden = true;

  const folderPill = document.createElement('button');
  folderPill.type = 'button';
  folderPill.className = 'spotlight-scope-pill is-active';
  folderPill.setAttribute('data-scope-mode', 'folder');
  folderPill.setAttribute('aria-pressed', 'true');

  const allPill = document.createElement('button');
  allPill.type = 'button';
  allPill.className = 'spotlight-scope-pill';
  allPill.setAttribute('data-scope-mode', 'all');
  allPill.setAttribute('aria-pressed', 'false');

  scopeBar.append(folderPill, allPill);
  scopeBar.addEventListener('pointerdown', (e) => e.preventDefault());
  scopeBar.addEventListener('mousedown', (e) => e.preventDefault());
  folderPill.addEventListener('click', () => {
    if (!folderScopeGlobal) return;
    folderScopeGlobal = false;
    onQueryChanged(lastRaw ?? (modalMode ? input.value : getSearchBarValue()));
  });
  allPill.addEventListener('click', () => {
    if (folderScopeGlobal) return;
    folderScopeGlobal = true;
    onQueryChanged(lastRaw ?? (modalMode ? input.value : getSearchBarValue()));
  });

  const list = document.createElement('div');
  list.className = 'spotlight-list';
  list.id = LISTBOX_ID;
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', t('Search results'));

  const foot = document.createElement('div');
  foot.className = 'spotlight-foot';
  foot.hidden = true;
  foot.append(
    makeHintItem('↑↓', t('Move')),
    makeHintItem('↵', t('Open')),
  );

  const status = document.createElement('p');
  status.className = 'spotlight-status visually-hidden';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');

  panel.append(head, scopeBar, list, foot, status);

  // Keep focus in whichever combobox input owns the session when clicking options.
  list.addEventListener('pointerdown', (e) => e.preventDefault());
  list.addEventListener('mousedown', (e) => e.preventDefault());
  list.addEventListener('click', (e) => {
    const row = (e.target as HTMLElement).closest?.<HTMLElement>('.spotlight-opt');
    if (!row) return;
    e.preventDefault();
    activate(row, e.metaKey || e.ctrlKey);
  });

  input.addEventListener('input', () => {
    syncModalClear();
    cancelModalDebounce();
    modalDebounce = setTimeout(() => {
      modalDebounce = undefined;
      const raw = input.value;
      driveSearchBarFromModal(raw);
      onQueryChanged(raw);
    }, SEARCH_DEBOUNCE_MS);
  });

  input.addEventListener('keydown', (e) => {
    if (onKeydown(e)) {
      e.preventDefault();
      e.stopPropagation();
    }
  });

  clear.addEventListener('click', () => {
    cancelModalDebounce();
    input.value = '';
    syncModalClear();
    driveSearchBarFromModal('');
    onQueryChanged('');
    input.focus({ preventScroll: true });
  });

  escBtn.addEventListener('click', () => {
    close({ restoreFocus: true });
  });

  // With the keyboard up, iOS answers a drag that no list takes by sliding the whole
  // page, and the panel goes under the clock with the page. Only the list may move.
  backdrop.addEventListener('touchmove', holdPage, { passive: false });
  panel.addEventListener('touchmove', holdPage, { passive: false });
  document.body.append(backdrop, panel);
  backdropEl = backdrop;
  panelEl = panel;
  headEl = head;
  scopeBarEl = scopeBar;
  scopeFolderBtn = folderPill;
  scopeAllBtn = allPill;
  modalInputEl = input;
  modalClearBtn = clear;
  footEl = foot;
  return panel;
}

/** Refuse a one-finger drag unless the results list is long enough to scroll. */
function holdPage(e: TouchEvent): void {
  if (!modalMode || e.touches.length !== 1 || !e.cancelable) return;
  const target = e.target as HTMLElement | null;
  // The field keeps its own drag, which moves the caret.
  if (target?.closest?.('input')) return;
  const list = target?.closest?.<HTMLElement>('.spotlight-list');
  if (list && list.scrollHeight > list.clientHeight) return;
  e.preventDefault();
}

/** Position the panel: centered upper-third modal on desktop/tools, or above footer on phones. */
function position(): void {
  const panel = ensurePanel();
  const vv = window.visualViewport;
  const viewH = vv ? vv.height : window.innerHeight;

  if (modalMode) {
    panel.style.bottom = '';
    const maxH = Math.min(540, Math.max(220, Math.round(viewH - 128)));
    panel.style.maxHeight = `${maxH}px`;
    return;
  }

  const footer = document.querySelector<HTMLElement>('footer.gallery-footer');
  const rect = footer && !footer.hidden ? footer.getBoundingClientRect() : null;
  const lift = vv ? computeViewportInsets({
    scale: vv.scale,
    innerHeight: window.innerHeight,
    clientWidth: document.documentElement.clientWidth,
    clientHeight: document.documentElement.clientHeight,
    vvWidth: vv.width,
    vvHeight: vv.height,
    offsetTop: vv.offsetTop,
    offsetLeft: vv.offsetLeft,
  }).bottom : 0;
  const bottom = rect ? lift + Math.round(rect.height) + 8 : lift + 16;
  panel.style.bottom = `${bottom}px`;
  const headroom = viewH - (rect ? rect.height : 0) - 32;
  panel.style.maxHeight = `${Math.max(160, Math.round(headroom))}px`;
}

const reposition = (): void => { if (isOpen) position(); };

function onOutsidePointerDown(e: Event): void {
  const target = e.target as HTMLElement | null;
  if (!target) return;
  if (panelEl?.contains(target)) return;
  if (!modalMode && target.closest?.('footer.gallery-footer')) return;
  if (target.closest?.('[data-spotlight-open]')) return;
  close();
}

function installWhileOpen(): void {
  document.addEventListener('pointerdown', onOutsidePointerDown, true);
  window.addEventListener('resize', reposition);
  window.visualViewport?.addEventListener('resize', reposition);
  window.visualViewport?.addEventListener('scroll', reposition);
}

function removeWhileOpen(): void {
  document.removeEventListener('pointerdown', onOutsidePointerDown, true);
  window.removeEventListener('resize', reposition);
  window.visualViewport?.removeEventListener('resize', reposition);
  window.visualViewport?.removeEventListener('scroll', reposition);
}

function syncModeClasses(): void {
  if (!panelEl) return;
  panelEl.classList.toggle('spotlight-panel--modal', modalMode);
  if (headEl) headEl.hidden = !modalMode;
  if (footEl) footEl.hidden = !modalMode;
  if (backdropEl) backdropEl.hidden = !isOpen || !modalMode;
}

function open(): void {
  const panel = ensurePanel();
  syncModeClasses();
  position();
  if (isOpen) return;
  isOpen = true;
  if (backdropEl) backdropEl.hidden = !modalMode;
  panel.hidden = false;
  panel.classList.remove('spotlight-anim');
  if (!prefersReducedMotion()) panel.classList.add('spotlight-anim');
  installWhileOpen();
  setSearchBarExpanded(true, null);
  setModalExpanded(true, null);
}

function close(opts: { restoreFocus?: boolean } = {}): void {
  // Dismissing search keeps the last typed query, even before its debounce fires.
  // Navigation closes without restoring focus and must not apply the old route's query.
  if (isOpen && modalMode && opts.restoreFocus && modalDebounce !== undefined && modalInputEl) {
    driveSearchBarFromModal(modalInputEl.value);
  }
  cancelModalDebounce();
  if (!isOpen) {
    queryId++;
    return;
  }
  const wasModal = modalMode;
  const focusTarget = opts.restoreFocus ? returnFocusEl : null;
  returnFocusEl = null;
  isOpen = false;
  modalMode = false;
  folderScopeGlobal = false;
  activeIndex = -1;
  edit = null;
  drawnFor = null;
  enterWaits = null;
  queryId++;
  if (scopeBarEl) scopeBarEl.hidden = true;
  if (panelEl) {
    panelEl.hidden = true;
    panelEl.classList.remove('spotlight-panel--modal');
  }
  if (backdropEl) backdropEl.hidden = true;
  removeWhileOpen();
  setSearchBarExpanded(false, null);
  setModalExpanded(false, null);
  if (wasModal && focusTarget?.isConnected) {
    try { focusTarget.focus({ preventScroll: true }); } catch { /* detached */ }
  }
}

function setActive(index: number): void {
  activeIndex = index;
  const rows = rowEls();
  rows.forEach((el, i) => {
    el.classList.toggle('is-active', i === index);
    el.setAttribute('aria-selected', i === index ? 'true' : 'false');
  });
  const el = index >= 0 ? rows[index] : undefined;
  try { el?.scrollIntoView?.({ block: 'nearest' }); } catch { /* jsdom has no layout */ }
  setSearchBarExpanded(true, el?.id ?? null);
  setModalExpanded(true, el?.id ?? null);
}

function move(delta: 1 | -1): void {
  const rows = rowEls();
  if (!rows.length) return;
  const next = activeIndex < 0
    ? (delta > 0 ? 0 : rows.length - 1)
    : (activeIndex + delta + rows.length) % rows.length;
  setActive(next);
}

function activate(row: HTMLElement, newTab: boolean): void {
  if (row.dataset.spotlightScope === 'all') {
    folderScopeGlobal = true;
    onQueryChanged(lastRaw ?? (modalMode ? modalInputEl?.value : getSearchBarValue()) ?? '');
    return;
  }
  if (row.dataset.chatEdit !== undefined) { void takeEdit(row.dataset.chatEdit); return; }
  const href = row.dataset.href;
  if (!href) return;
  close();
  if (modalInputEl) modalInputEl.value = '';
  syncModalClear();
  driveSearchBarFromModal('');
  if (newTab) {
    spotlightSeams.openTab(href);
    return;
  }
  // Documentation articles open in the floating/dockable Docs Reader window on desktop
  // so users never lose their active editing session or browse scroll position.
  const isDocHit = row.dataset.group === 'docs' || parseDocsAppHref(href) !== null;
  if (isDocHit && spotlightSeams.openDocs(href)) {
    return;
  }
  // Inside a tool, Assets comes to the work: the shelf opens beside the tool. Anywhere else,
  // and on a phone, the row goes to the Assets view as it always has.
  if (href === ASSETS_ROUTE && activeToolIdFromLocation() !== null && spotlightSeams.openAssetsShelf()) {
    return;
  }
  // Ask Lolly answers in that window too, so a question never costs the open piece.
  if (href === '#/ask' || href.startsWith('#/ask?')) {
    const question = new URLSearchParams(href.split('?')[1] ?? '').get('q')
      ?? (modalMode ? modalInputEl?.value : getSearchBarValue());
    close({ restoreFocus: true });
    if (!spotlightSeams.openAsk(question)) spotlightSeams.navigate(href);
    return;
  }
  spotlightSeams.navigate(href);
}

/** Take a change or an answer. A finished instruction closes the palette, so the piece is in view. */
async function takeEdit(choice: string): Promise<void> {
  const id = ++queryId;
  const taken = edit;
  edit = null; // a second press finds nothing to take
  const next = await taken?.choose(choice);
  if (id !== queryId) return;
  if (next) {
    edit = next;
    setListMarkup(next.html(0), next.spoken);
    activeIndex = -1;
    if (next.kind === 'change') setActive(0);
    return;
  }
  close({ restoreFocus: true });
  if (modalInputEl) modalInputEl.value = '';
  syncModalClear();
  driveSearchBarFromModal('');
}

function rowHtml(hit: SearchHit, n: number, gid: SearchGroupId, own: boolean, showFolderBadge = false): string {
  const badge = showFolderBadge && hit.folderBadge
    ? `<span class="spotlight-opt-badge">${escape(hit.folderBadge)}</span>`
    : '';
  // nosemgrep: lolly-href-escape-is-not-scheme-validation - safeHref()-gated in renderResults() before this runs; a hit that fails it is dropped, never painted
  return `<div class="spotlight-opt${own ? ' spotlight-opt--own' : ''}" role="option" id="spotlight-opt-${n}" aria-selected="false" data-group="${gid}" data-href="${escape(hit.href)}" data-sfx="navigate">
    <span class="spotlight-opt-icon" aria-hidden="true">${hit.icon}</span>
    <span class="spotlight-opt-text">
      <span class="spotlight-opt-title">${escape(hit.title)}</span>${hit.subtitle ? `
      <span class="spotlight-opt-sub">${escape(hit.subtitle)}</span>` : ''}
    </span>${badge}
  </div>`;
}

function seeAllViewHtml(viewLabel: string, href: string, n: number): string {
  // nosemgrep: lolly-href-escape-is-not-scheme-validation - safeHref()-gated in renderResults() before this runs; an unsafe see-all target drops the row
  return `<div class="spotlight-opt spotlight-see-all" role="option" id="spotlight-opt-${n}" aria-selected="false" data-href="${escape(href)}" data-sfx="navigate">
    <span class="spotlight-opt-title">${t('See all in {view}', { view: viewLabel })}</span>
    <span class="spotlight-see-all-arrow" aria-hidden="true">→</span>
  </div>`;
}

function seeAllHtml(gid: SearchGroupId, href: string, n: number): string {
  return seeAllViewHtml(t(GROUP_LABELS[gid]), href, n);
}

function searchAllProjectsRowHtml(n: number): string {
  return `<div class="spotlight-opt spotlight-see-all spotlight-scope-switch" role="option" id="spotlight-opt-${n}" aria-selected="false" data-spotlight-scope="all">
    <span class="spotlight-opt-title">${t('Search all projects')}</span>
    <span class="spotlight-see-all-arrow" aria-hidden="true">→</span>
  </div>`;
}

function navigableHits(hits: readonly SearchHit[]): SearchHit[] {
  return hits.filter((h) => safeHref(h.href));
}

function setListMarkup(html: string, countText: string): void {
  const list = listEl();
  if (list) list.innerHTML = html;
  const status = statusEl();
  if (status) status.textContent = countText;
}

/** Extract the active tool id when Spotlight is summoned inside `/t/<id>`, `#/tool/<id>`, or `#/pro`. */
function activeToolIdFromLocation(): string | null {
  const hash = globalThis.location?.hash ?? '';
  if (
    hash === '#/pro' || hash.startsWith('#/pro?') || hash.startsWith('#/pro/') ||
    hash === '#/design' || hash.startsWith('#/design?') || hash.startsWith('#/design/')
  ) {
    return 'design';
  }
  const hashMatch = /^#\/(?:tool|t)\/([^/?#]+)/.exec(hash);
  if (hashMatch?.[1]) {
    try {
      return decodeURIComponent(hashMatch[1]);
    } catch {
      return hashMatch[1];
    }
  }
  const pathname = globalThis.location?.pathname ?? '';
  if (pathname === '/design' || pathname.startsWith('/design/')) return 'design';
  const pathMatch = /^\/t\/([^/?#]+)/.exec(pathname);
  if (pathMatch?.[1]) {
    try {
      return decodeURIComponent(pathMatch[1]);
    } catch {
      return pathMatch[1];
    }
  }
  return null;
}

/** Paint the modal palette's zero-query Quick Jump view (contextual tool guides + core destinations). */
function renderZeroState(id: number): void {
  ensurePanel();
  edit = null;
  drawnFor = null;
  enterWaits = null;
  if (scopeBarEl) scopeBarEl.hidden = true;
  const quickPlaces: SearchHit[] = [
    { icon: icon('tool'), title: t('Tools'), subtitle: t('Create with Lolly tools'), href: '#/', score: 10 },
    { icon: icon('zap'), title: t('Utilities'), subtitle: t('Quick file and media utilities'), href: '#/utilities', score: 9 },
    { icon: icon('photos'), title: t('Assets'), subtitle: t('Logos, photos, palettes, and templates'), href: '#/assets', score: 8 },
    { icon: icon('layers'), title: t('Projects'), subtitle: t('Saved sessions and folders'), href: '#/p', score: 7 },
    { icon: icon('document'), title: t('Documentation'), subtitle: t('Open guides in the reader window'), href: '#/docs/start/quickstart', score: 6 },
    { icon: icon('aiSpark'), title: t('Ask Lolly'), subtitle: t('Ask a question about any tool or workflow'), href: '#/ask', score: 5 },
    { icon: icon('sliders'), title: t('Settings'), subtitle: t('Profile, design system, language, and storage'), href: '#/settings', score: 4 },
  ];

  const paint = (guideRows: readonly ToolGuideRow[]): void => {
    let html = '';
    let n = 0;
    const guideHits = navigableHits(
      guideRows.slice(0, 4).map((row, idx): SearchHit => {
        const { title, page } = toolGuideLabel(row);
        return {
          icon: icon('document'),
          title,
          ...(page ? { subtitle: page } : { subtitle: t('Guide for this tool') }),
          href: toolGuideHref(row),
          score: 100 - idx,
        };
      }),
    );
    if (guideHits.length) {
      html += `<div class="spotlight-group-label spotlight-group-label--own" role="presentation">${t('Read the guide')}</div>`;
      for (const hit of guideHits) html += rowHtml(hit, n++, 'docs', true);
    }
    html += `<div class="spotlight-group-label" role="presentation">${t('Places')}</div>`;
    for (const hit of navigableHits(quickPlaces)) {
      const gid: SearchGroupId = hit.href.startsWith('#/docs/') ? 'docs' : hit.href === '#/ask' ? 'ask' : 'places';
      html += rowHtml(hit, n++, gid, false);
    }
    setListMarkup(html, tn('1 result', '{n} results', { n }));
    activeIndex = -1;
    open();
  };

  paint([]);
  const toolId = activeToolIdFromLocation();
  if (toolId) {
    void spotlightSeams
      .toolGuides(toolId)
      .then((rows) => {
        if (id !== queryId || !isOpen || !modalMode || !rows.length) return;
        paint(rows);
      })
      .catch(() => { /* offline */ });
  }
}

/** Paint one settled query's results and open the panel. */
function renderResults(
  order: readonly SearchGroupId[],
  hitsByGroup: ReadonlyMap<SearchGroupId, SearchHit[]>,
  trimmed: string,
  ownGroup?: SearchGroupId,
): void {
  ensurePanel();
  const folderScope = parseProjectFolderScope(globalThis.location?.hash ?? '');
  if (scopeBarEl && scopeFolderBtn && scopeAllBtn) {
    if (folderScope) {
      const folderName = folderScopeDisplayName(folderScope);
      scopeFolderBtn.textContent = t('In {folder}', { folder: folderName });
      scopeFolderBtn.classList.toggle('is-active', !folderScopeGlobal);
      scopeFolderBtn.setAttribute('aria-pressed', String(!folderScopeGlobal));
      scopeAllBtn.textContent = t('Search all projects');
      scopeAllBtn.classList.toggle('is-active', folderScopeGlobal);
      scopeAllBtn.setAttribute('aria-pressed', String(folderScopeGlobal));
      scopeBarEl.hidden = false;
    } else {
      scopeBarEl.hidden = true;
    }
  }

  const lead = edit?.first ? edit : null;
  let html = lead?.html(0) ?? '';
  let n = lead?.rows ?? 0;
  let contentTotal = 0;
  let hasFallback = false;

  if (folderScope) {
    const folderName = folderScopeDisplayName(folderScope);
    const allProjectHits = navigableHits(hitsByGroup.get('projects') ?? []);
    const localHits = allProjectHits.filter((h) => hitInFolderScope(h, folderScope)).slice(0, OWN_GROUP_CAP);
    const otherHits = allProjectHits.filter((h) => !hitInFolderScope(h, folderScope)).slice(0, OWN_GROUP_CAP);

    if (!folderScopeGlobal && localHits.length > 0) {
      contentTotal += localHits.length;
      html += `<div class="spotlight-group-label spotlight-group-label--own" role="presentation">${t('In {folder}', { folder: folderName })}</div>`;
      for (const hit of localHits) html += rowHtml(hit, n++, 'projects', true);
      const localSeeAll = folderScope.seeAllHref(trimmed);
      if (safeHref(localSeeAll)) html += seeAllViewHtml(folderName, localSeeAll, n++);
      html += searchAllProjectsRowHtml(n++);
      setListMarkup(html, tn('1 result', '{n} results', { n: contentTotal }));
      activeIndex = -1;
      open();
      setSearchBarExpanded(true, null);
      setModalExpanded(true, null);
      return;
    }

    if (localHits.length > 0) {
      contentTotal += localHits.length;
      html += `<div class="spotlight-group-label spotlight-group-label--own" role="presentation">${t('In {folder}', { folder: folderName })}</div>`;
      for (const hit of localHits) html += rowHtml(hit, n++, 'projects', true);
      const localSeeAll = folderScope.seeAllHref(trimmed);
      if (safeHref(localSeeAll)) html += seeAllViewHtml(folderName, localSeeAll, n++);
    } else {
      html += `<div class="spotlight-empty">${t('No matches in {folder}', { folder: folderName })}</div>`;
    }

    if (otherHits.length > 0) {
      contentTotal += otherHits.length;
      html += `<div class="spotlight-group-label" role="presentation">${t('Other folders')}</div>`;
      for (const hit of otherHits) html += rowHtml(hit, n++, 'projects', false, true);
      const globalSeeAll = GROUP_SEE_ALL.projects?.(trimmed) ?? '';
      if (globalSeeAll && safeHref(globalSeeAll)) html += seeAllHtml('projects', globalSeeAll, n++);
    }

    for (const gid of order) {
      if (gid === 'projects') continue;
      const hits = navigableHits(hitsByGroup.get(gid) ?? []);
      if (!hits.length) continue;
      const isFallback = gid === 'ask';
      if (isFallback) hasFallback = true;
      else contentTotal += hits.length;
      if (!isFallback) html += `<div class="spotlight-group-label" role="presentation">${t(GROUP_LABELS[gid])}</div>`;
      for (const hit of hits) html += rowHtml(hit, n++, gid, false);
      const seeAll = GROUP_SEE_ALL[gid];
      const seeAllHref = seeAll ? seeAll(trimmed) : '';
      if (seeAllHref && safeHref(seeAllHref)) html += seeAllHtml(gid, seeAllHref, n++);
    }
    setListMarkup(html, tn('1 result', '{n} results', { n: contentTotal }));
    activeIndex = -1;
    open();
    setSearchBarExpanded(true, null);
    setModalExpanded(true, null);
    return;
  }

  for (const gid of order) {
    const hits = navigableHits(hitsByGroup.get(gid) ?? []);
    if (!hits.length) continue;
    const isFallback = gid === 'ask';
    if (isFallback && edit && edit.kind !== 'note') continue;
    const own = gid === ownGroup && !isFallback;
    if (isFallback) {
      hasFallback = true;
      if (!contentTotal && !edit) {
        html += `<div class="spotlight-empty">${t('No matches')}</div>`;
      }
    } else {
      contentTotal += hits.length;
    }
    if (!isFallback) html += `<div class="spotlight-group-label${own ? ' spotlight-group-label--own' : ''}" role="presentation">${t(GROUP_LABELS[gid])}</div>`;
    for (const hit of hits) html += rowHtml(hit, n++, gid, own);
    const seeAll = GROUP_SEE_ALL[gid];
    const seeAllHref = seeAll ? seeAll(trimmed) : '';
    if (seeAllHref && safeHref(seeAllHref)) html += seeAllHtml(gid, seeAllHref, n++);
  }
  if (edit && !lead) html += edit.html(n);
  if (!contentTotal && !hasFallback && !edit) html = `<div class="spotlight-empty">${t('No matches for “{q}”', { q: trimmed })}</div>`;
  const count = tn('1 result', '{n} results', { n: contentTotal });
  setListMarkup(html, edit ? `${edit.spoken}. ${count}` : count);
  activeIndex = -1;
  open();
  setSearchBarExpanded(true, null);
  setModalExpanded(true, null);
  // The change on offer is what Enter does. A question waits for a choice.
  if (lead?.kind === 'change') setActive(0);
}

/** The debounced query path (also the chord's and a clear's entry point). */
function onQueryChanged(raw: string): void {
  const curScopeId = parseProjectFolderScope(globalThis.location?.hash ?? '')?.matchId ?? null;
  if (curScopeId !== lastScopeMatchId) {
    lastScopeMatchId = curScopeId;
    folderScopeGlobal = false;
  }
  lastRaw = raw;
  const trimmed = raw.trim();
  if (fold(trimmed).length < MIN_QUERY_LENGTH) {
    if (modalMode && isOpen) {
      renderZeroState(++queryId);
      return;
    }
    close();
    return;
  }
  const tokens = tokenize(trimmed);
  const own = ROUTE_DOMAIN[currentSearchRoute()];
  let order: SearchGroupId[] = [...GROUP_ORDER];
  if (own) order = [own.group, ...order.filter((g) => g !== own.group)];
  const capFor = (gid: SearchGroupId): number =>
    own && gid === own.group ? OWN_GROUP_CAP : GROUP_CAP;
  const id = ++queryId;
  const provs = searchProviders().filter((p) => order.includes(p.id));
  const settle = async (p: SearchProvider): Promise<[SearchGroupId, SearchHit[]]> => {
    try {
      const cap = capFor(p.id);
      const hits = await p.search(tokens, cap, trimmed);
      if (curScopeId && p.id === 'projects') {
        return [p.id, [...hits]];
      }
      return [p.id, [...hits].sort((a, b) => b.score - a.score).slice(0, cap)];
    } catch {
      return [p.id, []];
    }
  };
  const reading = modalMode ? spotlightSeams.readEdit(raw).catch(() => null) : null;
  void Promise.all([reading, ...provs.map(settle)] as const).then(([read, ...pairs]) => {
    if (id !== queryId) return;
    edit = read;
    drawnFor = raw;
    renderResults(order, new Map(pairs), trimmed, own?.group);
    // Other words typed since are a new instruction, and need an Enter of their own.
    const entered = enterWaits === raw && modalInputEl?.value === raw;
    enterWaits = null;
    if (entered && edit?.kind === 'change' && edit.first) pressEnter(false);
  });
}

function pressEnter(newTab: boolean): void {
  // Typed and entered before the list caught up: read the instruction first, so Enter
  // never takes a row that was drawn for other words.
  const typed = modalInputEl?.value ?? '';
  if (modalMode && chatEditSource() && typed.trim() && typed !== drawnFor) {
    enterWaits = typed;
    if (modalDebounce !== undefined) {
      cancelModalDebounce();
      driveSearchBarFromModal(typed);
      onQueryChanged(typed);
    }
    return;
  }
  if (edit?.kind === 'question' && activeIndex < 0) { setActive(0); return; }
  const row = rowEls()[activeIndex >= 0 ? activeIndex : 0];
  if (row) activate(row, newTab);
}

function onKeydown(e: KeyboardEvent): boolean {
  if (!isOpen) return false;
  if (e.key === 'ArrowDown') { move(1); return true; }
  if (e.key === 'ArrowUp') { move(-1); return true; }
  if (e.key === 'Enter') { pressEnter(e.metaKey || e.ctrlKey); return true; }
  if (e.key === 'Escape') { close({ restoreFocus: true }); return true; }
  return false;
}

/** Open (or toggle closed) the centered Spotlight / Alfred modal palette. */
export function openSpotlight(initialQuery?: string): void {
  ensurePanel();
  if (isOpen && modalMode) {
    if (document.activeElement === modalInputEl) {
      close({ restoreFocus: true });
      return;
    }
    modalInputEl?.focus({ preventScroll: true });
    modalInputEl?.select();
    return;
  }

  const active = document.activeElement as HTMLElement | null;
  returnFocusEl = active && typeof active.focus === 'function' && !panelEl?.contains(active) ? active : null;
  modalMode = true;
  const placeholder = chatEditSource() ? t('Search or edit…') : getSearchBarPlaceholder();
  const seed = initialQuery !== undefined ? initialQuery : getSearchBarValue();
  if (modalInputEl) {
    modalInputEl.placeholder = placeholder;
    modalInputEl.setAttribute('aria-label', placeholder);
    modalInputEl.value = seed;
  }
  syncModalClear();
  open();
  if (fold(seed.trim()).length >= MIN_QUERY_LENGTH) {
    onQueryChanged(seed);
  } else {
    renderZeroState(++queryId);
  }
  modalInputEl?.focus({ preventScroll: true });
  modalInputEl?.select();
}

export function closeSpotlight(): void {
  close({ restoreFocus: true });
}

export function isSpotlightOpen(): boolean {
  return isOpen;
}

const hook: SpotlightHook = {
  onQueryChanged,
  onKeydown,
  onRouteChanged: () => close(),
  openModal: openSpotlight,
};

export function initSpotlight(host: unknown, pending?: string | null): void {
  if (inited) return;
  inited = true;
  registerSpotlightHook(hook, { listboxId: LISTBOX_ID });
  if (pending != null) onQueryChanged(pending);
  void Promise.resolve()
    .then(() => spotlightSeams.loadProviders(host))
    .then(() => {
      if (lastRaw !== null) onQueryChanged(lastRaw);
    })
    .catch((err) => console.warn('[spotlight] providers failed to load', err));
}

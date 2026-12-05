// SPDX-License-Identifier: MPL-2.0
/**
 * Singleton floating and edge-dockable Documentation Reader window.
 *
 * Opens documentation articles alongside any active tool or browse view without
 * tearing down #view or losing canvas selection/history. Starts as a draggable,
 * resizable floating window on desktop by default, and can snap into the shared
 * right-hand column (lib/edge-dock.ts, PanelId 'docs') just like the Neurospicy
 * player or the Design inspector.
 *
 * Ask Lolly is a page of the same window (openAskWindow): a doc link in an answer
 * opens the article here, and Back returns to the conversation.
 */

import '../styles/parts/docs-chrome.css';
import '../styles/parts/docs.css';
import '../styles/parts/docs-prose.css';
import '../styles/parts/docs-components.css';
import '../styles/parts/docs-window.css';

import {
  currentLang,
  docsAppHref,
  docsHref,
  docsInfoHref,
  normalizeLang,
  t,
  tRaw,
  type Lang,
} from '../i18n.ts';
import { closeButton } from '../lib/close-button.ts';
import { docsCopyLabels } from '../lib/docs-clipboard.ts';
import { enhanceDocsReading } from '../lib/docs-enhance.ts';
import { ensureLandingStyles } from '../lib/docs-landing.ts';
import { rewriteDocLinks, toAppHref, toReaderHref } from '../lib/docs-nav.ts';
import {
  fetchDocHtml,
  findDocFragment,
  rehostFragment,
  scrollToHeading,
} from '../lib/docs-rehost.ts';
import {
  type DockReleaseReason,
  edgeDockAvailable,
  edgeDockHitTest,
  edgeDockPreview,
  edgeDockWidth,
  isDocked,
  releaseDock,
  requestDock,
  showPanel,
} from '../lib/edge-dock.ts';
import { icon } from '../lib/icons.ts';
import { type GripBox, panelGripsHtml, wirePanelGrips } from '../lib/panel-grips.ts';
import { attachWobble, type WobbleHandle } from '../lib/wobble.ts';
import { safeHref } from '../utils.ts';
import { getHostRef } from '../lib/host-ref.ts';
import type { AskPanel } from './ask-panel.ts';

export const DOCS_WINDOW_STORAGE_KEY = 'lolly:docsWindow';

const MOBILE_MQ = '(max-width: 640px)';
const MIN_BOX = { w: 320, h: 280 };
const DEFAULT_SIZE = { w: 420, h: 580 };
const MARGIN = 12;

export interface DocsTarget {
  slug: string;
  heading: string | null;
  lang?: Lang | null;
  /** The Ask Lolly conversation in place of an article; `slug` is then empty. */
  kind?: 'ask';
}

const ASK_TARGET: DocsTarget = { slug: '', heading: null, lang: null, kind: 'ask' };

interface SavedDocsWindow {
  box?: GripBox | null;
}

/** Injectable seams for deterministic unit testing in jsdom. */
export const docsWindowSeams = {
  fetch: (url: string, init?: RequestInit): Promise<{ ok: boolean; text: () => Promise<string> }> =>
    fetch(url, init),
  navigate: (href: string): void => {
    if (href.startsWith('/info')) location.assign(href);
    else location.hash = href;
  },
  copyText: async (text: string): Promise<void> => {
    if (typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return;
    }
    throw new Error('clipboard unavailable');
  },
  /** The Ask conversation, loaded the first time the window shows that page. */
  loadAskPanel: (): Promise<typeof import('./ask-panel.ts')> => import('./ask-panel.ts'),
  isMobile: (): boolean =>
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function' ||
    window.matchMedia(MOBILE_MQ).matches,
};

/** Parse an in-app `#/docs/...` or static `/info/...` href into a reader target. */
export function parseDocsAppHref(href: string): DocsTarget | null {
  const normalized = href.startsWith('/info/') ? (toReaderHref(href) ?? '') : href;
  if (!normalized.startsWith('#/docs/')) return null;
  const rest = normalized.slice('#/docs/'.length);
  const qIndex = rest.indexOf('?');
  const rawPath = (qIndex === -1 ? rest : rest.slice(0, qIndex)).replace(/^\/+|\/+$/g, '');
  if (!rawPath) return null;
  const query = qIndex === -1 ? '' : rest.slice(qIndex + 1);
  const heading = new URLSearchParams(query).get('h');

  const parts = rawPath.split('/').filter(Boolean);
  let lang: Lang | null = null;
  if (parts.length > 1) {
    const maybeLang = normalizeLang(parts[0]);
    if (maybeLang) {
      lang = maybeLang;
      parts.shift();
    }
  }
  const slug = parts.join('/');
  if (!slug) return null;
  return { slug, heading: heading || null, lang };
}

/** Build the canonical shareable `/info/...` URL (with `#heading` anchor when present). */
export function shareableDocUrl(
  slug: string,
  heading?: string | null,
  lang: Lang = currentLang(),
): string {
  const raw = docsHref(slug, lang);
  const base =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://lolly.tools';
  const url = raw.startsWith('http') ? new URL(raw) : new URL(raw, base);
  if (heading) url.hash = `#${heading}`;
  return url.href;
}

/** One trusted-glyph sink for registry icons only. */
function setGlyph(el: HTMLElement, glyph: string): void {
  el.innerHTML = glyph;
}

let panelEl: HTMLElement | null = null;
let titleEl: HTMLElement | null = null;
let tocEl: HTMLElement | null = null;
let bodyEl: HTMLElement | null = null;
let backBtn: HTMLButtonElement | null = null;
let fwdBtn: HTMLButtonElement | null = null;
let tocBtn: HTMLButtonElement | null = null;
let copyBtn: HTMLButtonElement | null = null;
let dockBtn: HTMLButtonElement | null = null;
let expandBtn: HTMLButtonElement | null = null;
let wobble: WobbleHandle | null = null;

let isOpen = false;
let mode: 'floating' | 'edge' = 'floating';
let box: GripBox | null = null;
let releaseAction: 'float' | 'close' | null = null;
let loadSeq = 0;
let readingCleanup: (() => void) | null = null;
let copyTimer: ReturnType<typeof setTimeout> | undefined;
let askPanel: AskPanel | null = null;

const historyStack: DocsTarget[] = [];
let historyIndex = -1;

function loadSavedBox(): GripBox | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(DOCS_WINDOW_STORAGE_KEY) || '{}') as SavedDocsWindow;
    const b = parsed?.box;
    if (b && [b.x, b.y, b.w, b.h].every(Number.isFinite)) return b;
  } catch {
    /* private mode */
  }
  return null;
}

function saveBox(): void {
  if (!box) return;
  try {
    localStorage.setItem(DOCS_WINDOW_STORAGE_KEY, JSON.stringify({ box }));
  } catch {
    /* private mode */
  }
}

const vw = (): number => (typeof window !== 'undefined' ? window.innerWidth || 1280 : 1280);
const vh = (): number => (typeof window !== 'undefined' ? window.innerHeight || 800 : 800);

function clampBox(candidate: GripBox): GripBox {
  const dockBand = isDocked('docs') ? 0 : edgeDockWidth();
  const availW = Math.max(MIN_BOX.w + MARGIN * 2, vw() - dockBand);
  const rtl = document.documentElement.dir === 'rtl';
  const x0 = rtl ? vw() - availW : 0;
  const x1 = rtl ? vw() : availW;
  const maxW = Math.max(MIN_BOX.w, x1 - x0 - MARGIN * 2);
  const maxH = Math.max(MIN_BOX.h, vh() - MARGIN * 2);
  const w = Math.min(Math.max(MIN_BOX.w, candidate.w), maxW);
  const h = Math.min(Math.max(MIN_BOX.h, candidate.h), maxH);
  return {
    x: Math.min(Math.max(x0 + MARGIN, candidate.x), x1 - MARGIN - w),
    y: Math.min(Math.max(MARGIN, candidate.y), vh() - MARGIN - h),
    w,
    h,
  };
}

function seedBox(): GripBox {
  const w = Math.min(DEFAULT_SIZE.w, Math.max(MIN_BOX.w, vw() - MARGIN * 2));
  const h = Math.min(DEFAULT_SIZE.h, Math.max(MIN_BOX.h, vh() - 84));
  const rtl = document.documentElement.dir === 'rtl';
  const dockBand = isDocked('docs') ? 0 : edgeDockWidth();
  const x = rtl ? MARGIN + dockBand : vw() - w - dockBand - MARGIN - 8;
  return clampBox({ x, y: 60, w, h });
}

function applyBox(b: GripBox): void {
  if (!panelEl) return;
  panelEl.style.left = `${Math.round(b.x)}px`;
  panelEl.style.top = `${Math.round(b.y)}px`;
  panelEl.style.width = `${Math.round(b.w)}px`;
  panelEl.style.height = `${Math.round(b.h)}px`;
}

function clearBoxStyles(): void {
  if (!panelEl) return;
  panelEl.style.left = '';
  panelEl.style.top = '';
  panelEl.style.width = '';
  panelEl.style.height = '';
}

function currentRect(): GripBox {
  if (!panelEl) return seedBox();
  const r = panelEl.getBoundingClientRect();
  return {
    x: r.left,
    y: r.top,
    w: r.width || DEFAULT_SIZE.w,
    h: r.height || DEFAULT_SIZE.h,
  };
}

function currentTarget(): DocsTarget | null {
  return historyIndex >= 0 && historyIndex < historyStack.length
    ? historyStack[historyIndex]!
    : null;
}

function syncChrome(): void {
  if (!panelEl) return;
  const floating = mode === 'floating';
  panelEl.classList.toggle('is-floating', floating);
  if (floating) {
    box = clampBox(box ?? loadSavedBox() ?? seedBox());
    applyBox(box);
  } else {
    clearBoxStyles();
  }
  const asking = currentTarget()?.kind === 'ask';
  panelEl.classList.toggle('is-ask', asking);
  panelEl.setAttribute('aria-label', asking ? t('Ask Lolly') : tRaw('Documentation'));
  // A conversation has no address to share.
  if (copyBtn) copyBtn.hidden = asking;
  if (backBtn) backBtn.disabled = historyIndex <= 0;
  if (fwdBtn) fwdBtn.disabled = historyIndex >= historyStack.length - 1;
  if (dockBtn) {
    const canDock = edgeDockAvailable();
    dockBtn.hidden = !canDock && mode === 'floating';
    const docked = mode === 'edge';
    dockBtn.setAttribute('aria-pressed', String(docked));
    const label = docked ? t('Undock to floating window') : t('Dock to the side');
    dockBtn.setAttribute('aria-label', label);
    dockBtn.title = label;
  }
}

function makeToolBtn(action: string, glyph: string, label: string): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'docs-win-btn';
  btn.dataset.docsAct = action;
  btn.setAttribute('aria-label', label);
  btn.title = label;
  setGlyph(btn, glyph);
  return btn;
}

function onDockReleased(reason: DockReleaseReason): void {
  const action = releaseAction;
  releaseAction = null;
  if (action === 'float' && panelEl) {
    mode = 'floating';
    document.body.appendChild(panelEl);
    box = clampBox(box ?? seedBox());
    syncChrome();
    saveBox();
    return;
  }
  if (action === 'close' || reason === 'user') {
    finishClose();
    return;
  }
  // Host release (e.g. viewport narrowed): fall back to floating if desktop, else hand off to the routed reader.
  if (isOpen && panelEl && !docsWindowSeams.isMobile()) {
    mode = 'floating';
    document.body.appendChild(panelEl);
    syncChrome();
  } else if (isOpen && docsWindowSeams.isMobile()) {
    if (!expandToFullRoute()) finishClose();
  } else {
    finishClose();
  }
}

function dockToEdge(): boolean {
  if (!panelEl || !edgeDockAvailable()) return false;
  if (isDocked('docs')) {
    mode = 'edge';
    showPanel('docs');
    syncChrome();
    return true;
  }
  box = clampBox(box ?? currentRect());
  saveBox();
  const ok = requestDock('docs', panelEl, {
    icon: icon('document'),
    label: t('Docs'),
    onRelease: onDockReleased,
  });
  if (!ok) return false;
  mode = 'edge';
  syncChrome();
  return true;
}

function undockToFloat(): void {
  if (!panelEl) return;
  if (isDocked('docs')) {
    const rect = currentRect();
    box = clampBox({ ...rect, x: rect.x - 28 });
    releaseAction = 'float';
    releaseDock('docs', 'host');
    return;
  }
  mode = 'floating';
  document.body.appendChild(panelEl);
  syncChrome();
}

function leaveAsk(): void {
  askPanel?.destroy();
  askPanel = null;
}

function finishClose(): void {
  isOpen = false;
  loadSeq++;
  leaveAsk();
  readingCleanup?.();
  readingCleanup = null;
  if (tocEl) tocEl.hidden = true;
  if (tocBtn) tocBtn.setAttribute('aria-expanded', 'false');
  if (panelEl) {
    panelEl.hidden = true;
    panelEl.remove();
  }
  window.removeEventListener('resize', onWindowResize);
}

function expandToFullRoute(): boolean {
  const cur = currentTarget();
  if (!cur) return false;
  const base = cur.kind === 'ask' ? '#/ask' : docsAppHref(cur.slug);
  const href = cur.kind !== 'ask' && cur.heading ? `${base}?h=${encodeURIComponent(cur.heading)}` : base;
  closeDocsWindow();
  docsWindowSeams.navigate(href);
  return true;
}

function onWindowResize(): void {
  if (!isOpen) return;
  if (docsWindowSeams.isMobile()) {
    if (!expandToFullRoute()) closeDocsWindow();
    return;
  }
  if (mode === 'floating' && box) {
    box = clampBox(box);
    applyBox(box);
  }
}

function flashCopied(): void {
  if (!copyBtn) return;
  clearTimeout(copyTimer);
  setGlyph(copyBtn, icon('check'));
  copyBtn.dataset.copied = 'true';
  const copiedLabel = t('Link copied');
  copyBtn.setAttribute('aria-label', copiedLabel);
  copyBtn.title = copiedLabel;
  copyTimer = setTimeout(() => {
    if (!copyBtn) return;
    setGlyph(copyBtn, icon('link'));
    delete copyBtn.dataset.copied;
    const idleLabel = t('Copy link to article');
    copyBtn.setAttribute('aria-label', idleLabel);
    copyBtn.title = idleLabel;
  }, 1800);
}

async function copyCurrentLink(): Promise<void> {
  const cur = currentTarget();
  if (!cur || cur.kind === 'ask') return;
  const url = shareableDocUrl(cur.slug, cur.heading, cur.lang ?? currentLang());
  try {
    await docsWindowSeams.copyText(url);
    flashCopied();
  } catch {
    /* clipboard denied */
  }
}

function rebuildToc(article: HTMLElement): void {
  if (!tocEl || !tocBtn) return;
  tocEl.textContent = '';
  tocEl.hidden = true;
  tocBtn.setAttribute('aria-expanded', 'false');

  const headings = [...article.querySelectorAll<HTMLElement>('h2[id], h3[id]')].filter(
    (h) => (h.textContent || '').trim().length > 0,
  );
  tocBtn.hidden = headings.length === 0;
  for (const h of headings) {
    const id = h.id;
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'docs-win-toc-item';
    item.dataset.level = h.tagName === 'H3' ? '3' : '2';
    item.textContent = (h.textContent || '').trim();
    item.addEventListener('click', () => {
      if (tocEl) tocEl.hidden = true;
      tocBtn?.setAttribute('aria-expanded', 'false');
      scrollToHeading(article, id, 'smooth');
      const cur = currentTarget();
      if (cur) cur.heading = id;
    });
    tocEl.appendChild(item);
  }
}

function renderStatus(message: string, fallbackUrl?: string): void {
  if (!bodyEl) return;
  const p = document.createElement('p');
  p.className = 'docs-win-status';
  p.textContent = message;
  if (fallbackUrl && safeHref(fallbackUrl)) {
    p.append(' ');
    const a = document.createElement('a');
    a.href = fallbackUrl;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = tRaw('Open the docs');
    p.appendChild(a);
  }
  bodyEl.replaceChildren(p);
}

/** Show the Ask conversation as the window's page. `seed` is asked once. */
async function showAsk(seq: number, seed?: string): Promise<void> {
  if (!bodyEl) return;
  if (titleEl) titleEl.textContent = t('Ask Lolly');
  const pane = document.createElement('div');
  pane.className = 'docs-win-ask';
  bodyEl.replaceChildren(pane);
  bodyEl.scrollTop = 0;
  let mounted: AskPanel;
  try {
    const mod = await docsWindowSeams.loadAskPanel();
    mounted = await mod.mountAskPanel(pane, getHostRef(), { seed });
  } catch {
    if (isOpen && seq === loadSeq) renderStatus(tRaw('Could not open this. Please try again.'));
    return;
  }
  if (!isOpen || seq !== loadSeq) { mounted.destroy(); return; }
  askPanel = mounted;
  if (!seed) mounted.focus();
}

async function loadCurrentTarget(askSeed?: string): Promise<void> {
  const target = currentTarget();
  if (!target || !bodyEl) return;
  const seq = ++loadSeq;
  readingCleanup?.();
  readingCleanup = null;
  leaveAsk();
  if (tocEl) tocEl.hidden = true;
  if (tocBtn) {
    tocBtn.hidden = true;
    tocBtn.setAttribute('aria-expanded', 'false');
  }
  syncChrome();

  if (target.kind === 'ask') {
    await showAsk(seq, askSeed);
    return;
  }

  const lang: Lang = target.lang ?? currentLang();
  // The article's own title arrives with the page; until then the bar must not
  // keep the name of the page being left.
  if (titleEl) titleEl.textContent = tRaw('Documentation');
  renderStatus(tRaw('Loading…'));

  const fetched = await fetchDocHtml({
    urls: [docsInfoHref(target.slug, lang), docsInfoHref(target.slug, 'en')],
    fetch: (input, init) => docsWindowSeams.fetch(input, init),
    alive: () => isOpen && seq === loadSeq,
  });

  if (!fetched.ok) {
    if (fetched.reason === 'abandoned') return;
    renderStatus(
      fetched.reason === 'missing'
        ? tRaw('That documentation page could not be found.')
        : tRaw('Could not load the documentation. Check your connection and try again.'),
      docsHref(target.slug, lang),
    );
    return;
  }
  if (!isOpen || seq !== loadSeq) return;

  const doc = new DOMParser().parseFromString(fetched.html, 'text/html');
  const fragment = findDocFragment(doc);
  if (!fragment) {
    renderStatus(tRaw('That documentation page could not be displayed.'), docsHref(target.slug, lang));
    return;
  }

  const isLanding = target.slug === 'index';
  const isImmersive = fragment.classList.contains('docs-immersive');
  if (isLanding || isImmersive) ensureLandingStyles();
  const pageTitle = (doc.querySelector('title')?.textContent || '')
    .replace(/\s*[-\u2013\u2014]\s*Lolly\s*$/, '')
    .trim();
  if (titleEl) {
    titleEl.textContent = !isLanding && pageTitle ? pageTitle : tRaw('Documentation');
  }

  const node = rehostFragment(fragment, {
    strip: 'script, .docs-edition-bar, .listen-bar, .docs-strip-band',
    rewriteLinks: rewriteDocLinks,
  });

  if (!isLanding && !isImmersive && !node.querySelector('h1')) {
    const bandTitle = [...doc.querySelectorAll('h1')].find((h) => !fragment.contains(h));
    if (bandTitle) {
      const h1 = document.importNode(bandTitle, true) as HTMLElement;
      h1.classList.add('docs-page-title');
      node.prepend(h1);
    }
  }

  readingCleanup = enhanceDocsReading(node, {
    writeText: (text) => docsWindowSeams.copyText(text),
    labels: docsCopyLabels(),
    copyIcon: icon('clipboard'),
  });

  bodyEl.replaceChildren(node);
  rebuildToc(node);

  if (target.heading) {
    scrollToHeading(node, target.heading, 'instant');
  } else {
    bodyEl.scrollTop = 0;
  }
}

function ensureWindow(): HTMLElement {
  if (panelEl) return panelEl;

  const panel = document.createElement('aside');
  panel.className = 'docs-win is-floating';
  panel.dataset.panel = 'docs';
  panel.setAttribute('data-canvas-keys', 'off');
  panel.setAttribute('aria-label', tRaw('Documentation'));
  panel.hidden = true;

  const head = document.createElement('header');
  head.className = 'docs-win-head';

  const nav = document.createElement('div');
  nav.className = 'docs-win-nav';
  backBtn = makeToolBtn('back', icon('chevronLeft'), t('Back'));
  fwdBtn = makeToolBtn('forward', icon('chevronRight'), t('Forward'));
  nav.append(backBtn, fwdBtn);

  const title = document.createElement('h2');
  title.className = 'docs-win-title';
  title.textContent = tRaw('Documentation');

  const tools = document.createElement('div');
  tools.className = 'docs-win-tools';
  tocBtn = makeToolBtn('toc', icon('menuLines'), t('Contents'));
  tocBtn.hidden = true;
  tocBtn.setAttribute('aria-expanded', 'false');
  copyBtn = makeToolBtn('copy-link', icon('link'), t('Copy link to article'));
  dockBtn = makeToolBtn('dock', icon('dock'), t('Dock to the side'));
  expandBtn = makeToolBtn('expand', icon('expand'), t('Open full page'));
  const dismiss = closeButton({
    size: 'sm',
    className: 'docs-win-btn docs-win-close',
    label: t('Close documentation'),
  });
  tools.append(tocBtn, copyBtn, dockBtn, expandBtn, dismiss);

  head.append(nav, title, tools);

  const toc = document.createElement('nav');
  toc.className = 'docs-win-toc';
  toc.setAttribute('aria-label', tRaw('Contents'));
  toc.hidden = true;

  const body = document.createElement('div');
  body.className = 'docs-win-body';

  panel.append(head, toc, body);
  panel.insertAdjacentHTML('beforeend', panelGripsHtml());

  panelEl = panel;
  titleEl = title;
  tocEl = toc;
  bodyEl = body;
  wobble = attachWobble(panel);

  wirePanelGrips(panel, {
    read: () => box ?? currentRect(),
    apply: (b) => {
      box = b;
      applyBox(b);
    },
    clamp: clampBox,
    min: MIN_BOX,
    locked: () => mode !== 'floating',
    onEnd: saveBox,
  });

  // Header drag + right-edge snap-to-dock
  let drag: { px: number; py: number; lx: number; ly: number; start: GripBox; id: number } | null =
    null;

  head.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
    if (mode === 'edge') {
      undockToFloat();
    }
    const start = box ?? currentRect();
    drag = {
      px: e.clientX,
      py: e.clientY,
      lx: e.clientX,
      ly: e.clientY,
      start: { ...start },
      id: e.pointerId,
    };
    try {
      head.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic event */
    }
    panel.classList.add('is-dragging');
    wobble?.grab(e.clientX, e.clientY);
    e.preventDefault();
  });

  head.addEventListener('pointermove', (e: PointerEvent) => {
    if (!drag) return;
    box = clampBox({
      ...drag.start,
      x: drag.start.x + e.clientX - drag.px,
      y: drag.start.y + e.clientY - drag.py,
    });
    applyBox(box);
    wobble?.drag(e.clientX - drag.lx, e.clientY - drag.ly);
    drag.lx = e.clientX;
    drag.ly = e.clientY;
    if (edgeDockAvailable()) edgeDockPreview(edgeDockHitTest(e.clientX));
  });

  const endDrag = (e: PointerEvent): void => {
    if (!drag) return;
    const hitEdge = e.type === 'pointerup' && edgeDockAvailable() && edgeDockHitTest(e.clientX);
    const id = drag.id;
    drag = null;
    try {
      if (head.hasPointerCapture(id)) head.releasePointerCapture(id);
    } catch {
      /* synthetic event */
    }
    panel.classList.remove('is-dragging');
    wobble?.release();
    edgeDockPreview(false);
    if (hitEdge) dockToEdge();
    else saveBox();
  };
  head.addEventListener('pointerup', endDrag);
  head.addEventListener('pointercancel', endDrag);

  backBtn.addEventListener('click', () => {
    if (historyIndex <= 0) return;
    historyIndex--;
    void loadCurrentTarget();
  });

  fwdBtn.addEventListener('click', () => {
    if (historyIndex >= historyStack.length - 1) return;
    historyIndex++;
    void loadCurrentTarget();
  });

  tocBtn.addEventListener('click', () => {
    if (!tocEl || !tocBtn) return;
    const nextHidden = !tocEl.hidden;
    tocEl.hidden = nextHidden;
    tocBtn.setAttribute('aria-expanded', String(!nextHidden));
  });

  copyBtn.addEventListener('click', () => {
    void copyCurrentLink();
  });

  dockBtn.addEventListener('click', () => {
    if (mode === 'edge') undockToFloat();
    else dockToEdge();
  });

  expandBtn.addEventListener('click', () => {
    expandToFullRoute();
  });

  dismiss.addEventListener('click', () => closeDocsWindow());

  // Intercept internal doc links and in-page anchors so reading stays inside the window.
  body.addEventListener('click', (e: MouseEvent) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href]');
    if (!a) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const raw = a.getAttribute('href') || '';
    if (!raw) return;

    if (raw.startsWith('#') && !raw.startsWith('#/')) {
      const article = body.querySelector<HTMLElement>('article');
      const id = decodeURIComponent(raw.slice(1));
      if (article && scrollToHeading(article, id, 'smooth')) {
        e.preventDefault();
        const cur = currentTarget();
        if (cur) cur.heading = id;
      }
      return;
    }

    const parsedDoc = parseDocsAppHref(raw);
    if (parsedDoc) {
      e.preventDefault();
      pushTarget(parsedDoc);
      void loadCurrentTarget();
      return;
    }

    const appHref = toAppHref(raw);
    if (appHref) {
      e.preventDefault();
      docsWindowSeams.navigate(appHref);
    }
  });

  return panel;
}

function pushTarget(next: DocsTarget): void {
  const cur = currentTarget();
  if (cur && cur.kind === next.kind && cur.slug === next.slug && (cur.lang ?? null) === (next.lang ?? null)) {
    cur.heading = next.heading;
    return;
  }
  historyStack.splice(historyIndex + 1);
  historyStack.push({ slug: next.slug, heading: next.heading, lang: next.lang ?? null, ...(next.kind ? { kind: next.kind } : {}) });
  historyIndex = historyStack.length - 1;
}

/**
 * Open a documentation page in the floating/dockable Docs Reader window on desktop.
 * Returns `true` when handled in the window, or `false` on mobile (`<= 640px`) /
 * non-doc targets so callers can fall back to standard `#/docs/...` navigation.
 */
export function openDocsWindow(input: string | DocsTarget): boolean {
  const target = typeof input === 'string' ? parseDocsAppHref(input) : input;
  if (!target || docsWindowSeams.isMobile()) return false;

  const sameSlug =
    isOpen &&
    currentTarget()?.kind !== 'ask' &&
    currentTarget()?.slug === target.slug &&
    (currentTarget()?.lang ?? null) === (target.lang ?? null);

  pushTarget(target);
  reveal();

  if (sameSlug && bodyEl) {
    const article = bodyEl.querySelector<HTMLElement>('article');
    if (article && target.heading) scrollToHeading(article, target.heading, 'smooth');
    else bodyEl.scrollTop = 0;
    return true;
  }

  void loadCurrentTarget();
  return true;
}

/**
 * Open Ask Lolly in the same floating/dockable window on desktop, asking `question`
 * when one is given. Returns `false` on mobile so callers fall back to `#/ask`.
 */
export function openAskWindow(question?: string): boolean {
  if (docsWindowSeams.isMobile()) return false;
  const q = question?.trim() || undefined;
  const showing = isOpen && currentTarget()?.kind === 'ask' && askPanel;
  pushTarget(ASK_TARGET);
  reveal();
  if (showing) {
    if (q) showing.ask(q);
    else showing.focus();
    return true;
  }
  void loadCurrentTarget(q);
  return true;
}

/** Put the window on screen: floating when it was closed, else wherever it is. */
function reveal(): void {
  const panel = ensureWindow();
  if (!isOpen) {
    // Always start as a floating window on desktop when opened from a closed state.
    mode = 'floating';
    box = clampBox(box ?? loadSavedBox() ?? seedBox());
    document.body.appendChild(panel);
    panel.hidden = false;
    isOpen = true;
    window.addEventListener('resize', onWindowResize);
    syncChrome();
  } else if (mode === 'edge') {
    showPanel('docs');
    syncChrome();
  } else {
    panel.hidden = false;
    syncChrome();
  }
}

export function closeDocsWindow(): void {
  if (!isOpen) return;
  if (isDocked('docs')) {
    releaseAction = 'close';
    releaseDock('docs', 'user');
    return;
  }
  finishClose();
}

export function isDocsWindowOpen(): boolean {
  return isOpen;
}

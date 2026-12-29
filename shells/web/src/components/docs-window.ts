// SPDX-License-Identifier: MPL-2.0
/**
 * Singleton floating and edge-dockable Documentation Reader window.
 *
 * Opens documentation articles alongside any active tool or browse view without
 * tearing down #view or losing canvas selection/history. Built on the shared
 * floating/dockable frame (lib/dock-window.ts, PanelId 'docs') just like the
 * assets shelf.
 *
 * Ask Lolly is a page of the same window (openAskWindow): a doc link in an answer
 * opens the article here, and Back returns to the conversation.
 */

import '../styles/parts/docs-chrome.css';
import '../styles/parts/docs.css';
import '../styles/parts/docs-prose.css';
import '../styles/parts/docs-components.css';
import '../styles/parts/docs-credential-app.css';
import { enhanceDocsCredentials } from '../lib/docs-credential.ts';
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
import { createDockWindow, type DockWindow } from '../lib/dock-window.ts';
import { docsCopyLabels } from '../lib/docs-clipboard.ts';
import { enhanceDocsReading } from '../lib/docs-enhance.ts';
import { enhanceDocsPictures } from '../lib/docs-pictures.ts';
import { ensureLandingStyles } from '../lib/docs-landing.ts';
import { extractPathways, extractSidebar, rewriteDocLinks, toAppHref, toReaderHref } from '../lib/docs-nav.ts';
import {
  docLanguage,
  fetchDocHtml,
  findDocFragment,
  rehostFragment,
  scrollToHeading,
} from '../lib/docs-rehost.ts';
import { getHostRef } from '../lib/host-ref.ts';
import { icon } from '../lib/icons.ts';
import { safeHref } from '../utils.ts';
import { mountModal, type ModalHandle } from './modal.ts';
import type { AskPanel } from './ask-panel.ts';

export const DOCS_WINDOW_STORAGE_KEY = 'lolly:docsWindow';

const MOBILE_MQ = '(max-width: 640px)';
const MIN_BOX = { w: 320, h: 280 };
const DEFAULT_SIZE = { w: 420, h: 580 };

export interface DocsTarget {
  slug: string;
  heading: string | null;
  lang?: Lang | null;
  /** The Ask Lolly conversation in place of an article; `slug` is then empty. */
  kind?: 'ask';
}

const ASK_TARGET: DocsTarget = { slug: '', heading: null, lang: null, kind: 'ask' };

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

let docWin: DockWindow | null = null;
let readerDialog: ModalHandle<void> | null = null;
let tocEl: HTMLElement | null = null;
let backBtn: HTMLButtonElement | null = null;
let fwdBtn: HTMLButtonElement | null = null;
let tocBtn: HTMLButtonElement | null = null;
let copyBtn: HTMLButtonElement | null = null;
let newsBtn: HTMLButtonElement | null = null;
let expandBtn: HTMLButtonElement | null = null;

let loadSeq = 0;
let readingCleanup: (() => void) | null = null;
let copyTimer: ReturnType<typeof setTimeout> | undefined;
let askPanel: AskPanel | null = null;

const historyStack: DocsTarget[] = [];
let historyIndex = -1;

function currentTarget(): DocsTarget | null {
  return historyIndex >= 0 && historyIndex < historyStack.length
    ? historyStack[historyIndex]!
    : null;
}

function syncReaderChrome(): void {
  if (!docWin) return;
  const asking = currentTarget()?.kind === 'ask';
  docWin.el.classList.toggle('is-ask', asking);
  const label = asking ? t('Ask Lolly') : tRaw('Documentation');
  docWin.el.setAttribute('aria-label', label);
  readerDialog?.el.setAttribute('aria-label', label);
  // A conversation has no address to share, and its header has Invite agent instead of
  // What's new.
  if (copyBtn) copyBtn.hidden = asking;
  if (newsBtn) newsBtn.hidden = asking;
  if (backBtn) backBtn.disabled = historyIndex <= 0;
  if (fwdBtn) fwdBtn.disabled = historyIndex >= historyStack.length - 1;
}

function leaveAsk(): void {
  askPanel?.destroy();
  askPanel = null;
}

function onReaderClosed(): void {
  readerDialog?.close(undefined, { immediate: true });
  loadSeq++;
  leaveAsk();
  readingCleanup?.();
  readingCleanup = null;
  setContentsOpen(false);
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

function setContentsOpen(open: boolean): void {
  if (!tocEl || !tocBtn) return;
  tocEl.hidden = !open;
  tocBtn.setAttribute('aria-expanded', String(open));
  if (open) tocEl.scrollTop = 0;
}

function rebuildToc(doc?: Document, article?: HTMLElement): void {
  if (!tocEl || !tocBtn) return;
  setContentsOpen(false);
  tocBtn.hidden = false;
  const home = document.createElement('a');
  home.href = docsAppHref('index');
  home.textContent = t('Open the docs');
  home.className = 'docs-win-home';
  tocEl.replaceChildren(home);
  if (!doc || !article) return;

  const sections = extractPathways(doc);
  if (sections) {
    const links = sections.querySelectorAll('a.docs-pathway[href^="#/docs/"]');
    sections.className = 'docs-win-sections';
    sections.replaceChildren(...links);
    tocEl.append(sections);
  }

  const rail = extractSidebar(doc);
  if (rail) {
    const pages = document.createElement('details');
    const label = document.createElement('summary');
    const section = rail.querySelector('.sidebar-pathway')?.textContent?.trim();
    label.textContent = section ? [t('Pages'), section].join(' · ') : t('Pages');
    for (const el of rail.querySelectorAll('script, .sidebar-chev, .sidebar-ic, .sidebar-pathway')) el.remove();
    rail.className = 'docs-compact-list';
    rail.querySelector('a.active')?.setAttribute('aria-current', 'page');
    pages.append(label, rail);
    tocEl.append(pages);
  }

  const headings = [...article.querySelectorAll<HTMLElement>('h2[id], h3[id], h4[id]')].filter(
    (h) => h.textContent?.trim(),
  );
  if (headings.length) {
    const group = document.createElement('details');
    group.open = true;
    const summary = document.createElement('summary');
    summary.textContent = t('On this page');
    group.append(summary);
    for (const h of headings) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'docs-win-toc-item';
      item.dataset.level = h.tagName.slice(1);
      item.textContent = h.textContent?.trim() ?? '';
      item.addEventListener('click', () => {
        setContentsOpen(false);
        h.tabIndex = -1;
        scrollToHeading(article, h.id, 'smooth');
        h.focus({ preventScroll: true });
        const cur = currentTarget();
        if (cur) cur.heading = h.id;
      });
      group.append(item);
    }
    tocEl.append(group);
  }
}

function renderStatus(message: string, fallbackUrl?: string): void {
  const bodyEl = docWin?.body;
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
  const bodyEl = docWin?.body;
  if (!bodyEl) return;
  docWin!.title.textContent = t('Ask Lolly');
  const pane = document.createElement('div');
  pane.className = 'docs-win-ask';
  bodyEl.replaceChildren(pane);
  bodyEl.scrollTop = 0;
  let mounted: AskPanel;
  try {
    const mod = await docsWindowSeams.loadAskPanel();
    if (!isDocsWindowOpen() || seq !== loadSeq) return;
    mounted = await mod.mountAskPanel(pane, getHostRef(), {
      seed, agent: { slot: docWin!.tools, className: 'docs-win-btn' },
    });
  } catch {
    if (isDocsWindowOpen() && seq === loadSeq) renderStatus(tRaw('Could not open this. Please try again.'));
    return;
  }
  if (!isDocsWindowOpen() || seq !== loadSeq) { mounted.destroy(); return; }
  askPanel = mounted;
  if (!seed) mounted.focus();
}

async function loadCurrentTarget(askSeed?: string): Promise<void> {
  const target = currentTarget();
  const bodyEl = docWin?.body;
  if (!target || !bodyEl) return;
  const seq = ++loadSeq;
  readingCleanup?.();
  readingCleanup = null;
  leaveAsk();
  setContentsOpen(false);
  if (tocBtn) tocBtn.hidden = target.kind === 'ask';
  syncReaderChrome();

  if (target.kind === 'ask') {
    await showAsk(seq, askSeed);
    return;
  }

  const lang: Lang = target.lang ?? currentLang();
  // The article's own title arrives with the page; until then the bar must not
  // keep the name of the page being left.
  docWin!.title.textContent = tRaw('Documentation');
  rebuildToc();
  renderStatus(tRaw('Loading…'));

  const fetched = await fetchDocHtml({
    urls: [docsInfoHref(target.slug, lang), docsInfoHref(target.slug, 'en')],
    fetch: (input, init) => docsWindowSeams.fetch(input, init),
    alive: () => isDocsWindowOpen() && seq === loadSeq,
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
  if (!isDocsWindowOpen() || seq !== loadSeq) return;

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
  docWin!.title.textContent = !isLanding && pageTitle ? pageTitle : tRaw('Documentation');

  const opening = doc.querySelector('.guide-opening');
  if (opening) fragment.prepend(opening);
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

  const writeText = (text: string) => docsWindowSeams.copyText(text);
  const disposeMarks = enhanceDocsCredentials(node, { writeText });
  const disposeReading = enhanceDocsReading(node, {
    writeText,
    labels: docsCopyLabels(),
    copyIcon: icon('clipboard'),
  });

  bodyEl.replaceChildren(node);
  // The picture viewer reads which twin of a picture is on screen, so it comes last.
  const disposePictures = enhanceDocsPictures(node);
  readingCleanup = () => { disposeMarks(); disposeReading(); disposePictures(); };
  // The contents list keeps the page's language. The article may be an English guide
  // inside another language's page.
  const article = docLanguage(doc);
  node.lang = article.lang;
  node.dir = article.dir;
  if (tocEl) {
    tocEl.lang = doc.documentElement.lang || lang;
    tocEl.dir = doc.documentElement.dir === 'rtl' ? 'rtl' : 'ltr';
  }
  rebuildToc(doc, node);
  bodyEl.scrollTop = 0;

  if (target.heading) {
    scrollToHeading(node, target.heading, 'instant');
  }
}

function ensureWindow(): DockWindow {
  if (docWin) return docWin;

  const frame = createDockWindow({
    panelId: 'docs',
    className: 'docs-win',
    partPrefix: 'docs-win',
    storageKey: DOCS_WINDOW_STORAGE_KEY,
    minBox: MIN_BOX,
    defaultSize: DEFAULT_SIZE,
    dockIcon: () => icon('document'),
    dockLabel: () => t('Docs'),
    closeLabel: () => t('Close documentation'),
    isMobile: () => docsWindowSeams.isMobile(),
    onMobileCollapse: expandToFullRoute,
    onChrome: (mode) => {
      if (mode === 'edge' && readerDialog) {
        readerDialog.close(undefined, { immediate: true });
        docWin?.head.querySelector<HTMLButtonElement>('[data-docs-act="dock"]')?.focus();
      }
      syncReaderChrome();
    },
    onClosed: onReaderClosed,
  });

  frame.el.setAttribute('aria-label', tRaw('Documentation'));
  frame.title.textContent = tRaw('Documentation');

  backBtn = frame.button('back', icon('chevronLeft'), t('Back'));
  fwdBtn = frame.button('forward', icon('chevronRight'), t('Forward'));
  frame.lead.append(backBtn, fwdBtn);

  tocBtn = frame.button('toc', icon('menuLines'), t('Contents'));
  tocBtn.hidden = true;
  tocBtn.setAttribute('aria-expanded', 'false');
  copyBtn = frame.button('copy-link', icon('link'), t('Copy link to article'));
  expandBtn = frame.button('expand', icon('expand'), t('Open full page'));
  const news = frame.button('whats-new', icon('sparkle'), t('What’s new'));
  news.addEventListener('click', async () => {
    const { openWhatsNew } = await import('./whats-new.ts');
    if (news.isConnected) openWhatsNew(news);
  });
  newsBtn = news;
  frame.tools.append(news, copyBtn, expandBtn);
  tocBtn.append(t('Contents'));
  tocBtn.setAttribute('aria-controls', 'docs-win-contents');

  const toc = document.createElement('nav');
  toc.id = 'docs-win-contents';
  toc.className = 'docs-win-toc';
  toc.setAttribute('aria-label', tRaw('Contents'));
  toc.hidden = true;
  frame.head.after(tocBtn, toc);
  tocEl = toc;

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
    setContentsOpen(!!toc.hidden);
  });
  frame.el.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || toc.hidden) return;
    e.preventDefault();
    e.stopPropagation();
    setContentsOpen(false);
    tocBtn?.focus();
  });

  copyBtn.addEventListener('click', () => {
    void copyCurrentLink();
  });

  expandBtn.addEventListener('click', () => {
    expandToFullRoute();
  });

  // Intercept internal doc links and in-page anchors so reading stays inside the window.
  frame.el.addEventListener('click', (e: MouseEvent) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href]');
    if (!a) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const raw = a.getAttribute('href') || '';
    if (!raw) return;

    if (raw.startsWith('#') && !raw.startsWith('#/')) {
      const article = frame.body.querySelector<HTMLElement>('article');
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
      if (toc.contains(a)) tocBtn?.focus({ preventScroll: true });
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

  docWin = frame;
  return frame;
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
    isDocsWindowOpen() &&
    currentTarget()?.kind !== 'ask' &&
    currentTarget()?.slug === target.slug &&
    (currentTarget()?.lang ?? null) === (target.lang ?? null);

  pushTarget(target);
  const frame = ensureWindow();
  frame.reveal();

  if (sameSlug) {
    const article = frame.body.querySelector<HTMLElement>('article');
    if (article && target.heading) scrollToHeading(article, target.heading, 'smooth');
    else frame.body.scrollTop = 0;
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
  const showing = isDocsWindowOpen() && currentTarget()?.kind === 'ask' && askPanel;
  pushTarget(ASK_TARGET);
  const frame = ensureWindow();
  if (!readerDialog && !(frame.isOpen() && frame.mode() === 'edge')) {
    readerDialog = mountModal('', {
      className: 'ask-reader-dialog',
      ariaLabel: t('Ask Lolly'),
      swipeToDismiss: false,
      onClose: () => {
        const host = readerDialog?.el;
        readerDialog = null;
        if (host && frame.el.parentElement === host) frame.close();
      },
    });
  }
  frame.reveal(readerDialog?.el);
  if (showing) {
    if (q) showing.ask(q);
    else showing.focus();
    return true;
  }
  void loadCurrentTarget(q);
  return true;
}

export function closeDocsWindow(): void {
  docWin?.close();
}

export function isDocsWindowOpen(): boolean {
  return !!docWin?.isOpen();
}

// SPDX-License-Identifier: MPL-2.0
/**
 * Multi-page, multi-artboard, and root-SVG framing + synced page steppers for Multi-edit (`#/multi`).
 *
 * Handles:
 *  - Root-SVG viewBox aspect (`:scope > svg` only, never inner 24x24 icons).
 *  - Design multi-frame documents (`.lolly-frames > .lolly-frame-page[data-pdf-page]`):
 *    isolates active frame `k`, matches `.me-stage` aspect ratio to `fw / fh`, and applies
 *    `scale(s) translate(-fx, -fy)` so off-origin or portrait frames fill `.me-stage` edge-to-edge.
 *  - Single-artboard Design variant sizing (`manifest.designTool` / `__designTool` variants / export dims).
 *  - Stacked `render.paged` tools (`deck-studio`, `doc-studio`, `multi-page-pdf`, `print-sheet`,
 *    `battlecards`, `record`): hides non-active `[data-pdf-page]` elements and fits active `pages[k]`.
 *  - Co-located CSS-animated slide decks (e.g. `.slides > [data-pdf-page]` with `position: absolute`):
 *    freezes onto active `pages[k]` when a page is explicitly selected or motion is paused.
 *  - Per-card overlay page stepper (`[data-me-card-pages]`) and synced `.me-gridbar` page stepper
 *    (`[data-me-page-bar]`).
 */
import { canvasSizeOf } from '@lolly/engine';
import { designSelection, type DesignToolPolicyV1 } from '@lolly-tools/core/design-tool-v1';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import type { Runtime } from '../../../../engine/src/runtime.ts';
import { t, tRaw } from '../i18n.ts';
import { designSessionDraft } from './design-session-fields.ts';

export interface PageableMember {
  tool: { manifest: ToolManifest };
  data: Readonly<Record<string, unknown>>;
  values: Record<string, unknown>;
  runtime: Pick<Runtime, 'getModel'> | null;
  canvasEl: HTMLElement;
}

export interface FrameCanvasResult {
  pageCount: number;
  activePage: number;
  width: number;
  height: number;
}

function parseStylePx(raw: string | null | undefined, fallback: number): number {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  // Ignore percentage widths like "100%" so we fall back to manifestW/H instead of 100px.
  if (trimmed.endsWith('%')) return fallback;
  const val = Number.parseFloat(trimmed);
  return Number.isFinite(val) ? val : fallback;
}

function parsePosStylePx(raw: string | null | undefined, fallback: number): number {
  const val = parseStylePx(raw, fallback);
  return val > 0 ? val : fallback;
}

function currentMemberValues(member: PageableMember): Record<string, unknown> {
  const live = member.runtime
    ? Object.fromEntries(member.runtime.getModel().map((item) => [item.id, item.value]))
    : { ...member.values };
  if (member.data.__designTool !== undefined && live.__designTool === undefined) {
    return { ...live, __designTool: member.data.__designTool };
  }
  return live;
}

function resolveSingleArtboardSize(
  manifest: ToolManifest,
  values: Readonly<Record<string, unknown>>,
  data: Readonly<Record<string, unknown>>,
): { width: number; height: number } {
  const fallbackW = manifest.render?.width ?? 800;
  const fallbackH = manifest.render?.height ?? 600;

  const policy = manifest.designTool as DesignToolPolicyV1 | undefined;
  if (policy && !policy.responsive && Array.isArray(policy.variants) && policy.variants.length > 0) {
    const selectedId = designSelection(policy, values).variantId;
    const variant = policy.variants.find((v) => v.id === selectedId) ?? policy.variants[0];
    if (variant && variant.width > 0 && variant.height > 0) {
      return { width: variant.width, height: variant.height };
    }
  }

  if (manifest.id === 'design') {
    const draft = designSessionDraft(values);
    if (draft && draft.variants.length > 0) {
      const variant =
        draft.variants.find((v) => v.id === draft.defaultVariant) ?? draft.variants[0];
      if (variant && variant.width > 0 && variant.height > 0) {
        return { width: variant.width, height: variant.height };
      }
    }
    const expW = data.__export_width;
    const expH = data.__export_height;
    const expUnit = typeof data.__export_unit === 'string' ? data.__export_unit : 'px';
    if (
      (typeof expW === 'string' || typeof expW === 'number') &&
      (typeof expH === 'string' || typeof expH === 'number')
    ) {
      const custom = canvasSizeOf(expW, expH, expUnit);
      if (custom) return custom;
    }
  }

  return { width: fallbackW, height: fallbackH };
}

function isColocatedSlidePage(page: HTMLElement): boolean {
  if (page.parentElement?.classList.contains('slides')) return true;
  const inlinePos = page.style.position;
  if (inlinePos === 'absolute') return true;
  const view = page.ownerDocument.defaultView;
  if (view && typeof view.getComputedStyle === 'function') {
    try {
      return view.getComputedStyle(page).position === 'absolute';
    } catch {
      return false;
    }
  }
  return false;
}

function clearColocatedSlideOverrides(page: HTMLElement): void {
  page.removeAttribute('data-me-slide-active');
  page.removeAttribute('data-me-slide-hidden');
  page.style.removeProperty('opacity');
  page.style.removeProperty('visibility');
  page.style.removeProperty('pointer-events');
  page.style.removeProperty('animation');
}

function applyColocatedSlideOverride(page: HTMLElement, active: boolean): void {
  if (active) {
    page.setAttribute('data-me-slide-active', '1');
    page.removeAttribute('data-me-slide-hidden');
    page.style.setProperty('opacity', '1', 'important');
    page.style.setProperty('visibility', 'visible', 'important');
    page.style.setProperty('pointer-events', 'auto', 'important');
    page.style.setProperty('animation', 'none', 'important');
  } else {
    page.setAttribute('data-me-slide-hidden', '1');
    page.removeAttribute('data-me-slide-active');
    page.style.setProperty('opacity', '0', 'important');
    page.style.setProperty('pointer-events', 'none', 'important');
    page.style.setProperty('animation', 'none', 'important');
  }
}

/**
 * Frame a single variation's `.me-canvas`, `.me-scale`, and `.me-stage` around its active
 * page/artboard (or root SVG / single artboard), returning the resolved page count and aspect box.
 */
export function frameMemberCanvas(opts: {
  member: PageableMember;
  scaleHost: HTMLElement;
  stage: HTMLElement;
  requestedPage: number;
  pagePinned: boolean;
  motionPaused: boolean;
}): FrameCanvasResult {
  const { member, scaleHost, stage, requestedPage, pagePinned, motionPaused } = opts;
  const { canvasEl } = member;
  const manifest = member.tool.manifest;
  const values = currentMemberValues(member);
  const baseSize = resolveSingleArtboardSize(manifest, values, member.data);
  const manifestW = baseSize.width;
  const manifestH = baseSize.height;

  const pages = [...canvasEl.querySelectorAll<HTMLElement>('[data-pdf-page]')];

  if (pages.length === 0) {
    canvasEl.classList.remove('is-paged-stage');
    const rootSvg = canvasEl.querySelector<SVGSVGElement>(':scope > svg');
    const vb = rootSvg?.viewBox?.baseVal;
    const cw = vb && vb.width > 0 ? vb.width : manifestW;
    const ch = vb && vb.height > 0 ? vb.height : manifestH;
    if (scaleHost.style.width !== `${cw}px`) scaleHost.style.width = `${cw}px`;
    if (scaleHost.style.height !== `${ch}px`) scaleHost.style.height = `${ch}px`;
    const ar = `${cw} / ${ch}`;
    if (stage.style.aspectRatio !== ar) stage.style.aspectRatio = ar;
    const stageW = stage.clientWidth || cw;
    scaleHost.style.transform = `scale(${stageW / cw})`;
    return { pageCount: 1, activePage: 0, width: cw, height: ch };
  }

  const activePage = Math.max(0, Math.min(requestedPage, pages.length - 1));
  const target = pages[activePage]!;
  const isDesignFrames =
    target.classList.contains('lolly-frame-page') || canvasEl.querySelector('.lolly-frames') !== null;

  // 1. Design multi-frame (.lolly-frames > .lolly-frame-page[data-pdf-page])
  if (isDesignFrames) {
    canvasEl.classList.remove('is-paged-stage');
    pages.forEach((p, idx) => {
      p.removeAttribute('data-me-page-hidden');
      const isAct = idx === activePage;
      p.style.visibility = isAct ? 'visible' : 'hidden';
      p.style.pointerEvents = isAct ? 'auto' : 'none';
    });
    for (const scratch of canvasEl.querySelectorAll<HTMLElement>('.lolly-frames > .lolly-box')) {
      scratch.style.visibility = 'hidden';
      scratch.style.pointerEvents = 'none';
    }
    const hasLayout = target.offsetWidth > 0 && target.offsetHeight > 0;
    const fx = hasLayout ? target.offsetLeft : parseStylePx(target.style.left, 0);
    const fy = hasLayout ? target.offsetTop : parseStylePx(target.style.top, 0);
    const fw = hasLayout ? target.offsetWidth : parsePosStylePx(target.style.width, manifestW);
    const fh = hasLayout ? target.offsetHeight : parsePosStylePx(target.style.height, manifestH);

    if (scaleHost.style.width !== `${fw}px`) scaleHost.style.width = `${fw}px`;
    if (scaleHost.style.height !== `${fh}px`) scaleHost.style.height = `${fh}px`;
    const ar = `${fw} / ${fh}`;
    if (stage.style.aspectRatio !== ar) stage.style.aspectRatio = ar;
    const stageW = stage.clientWidth || fw;
    const scale = stageW / fw;
    scaleHost.style.transform =
      fx !== 0 || fy !== 0
        ? `scale(${scale}) translate(${-fx}px, ${-fy}px)`
        : `scale(${scale})`;
    return { pageCount: pages.length, activePage, width: fw, height: fh };
  }

  // 2. Co-located CSS-animated slide decks (.slides > [data-pdf-page] with position: absolute)
  if (!manifest.render?.paged && isColocatedSlidePage(target)) {
    canvasEl.classList.remove('is-paged-stage');
    const freezeSlide = pagePinned || motionPaused;
    pages.forEach((p, idx) => {
      p.removeAttribute('data-me-page-hidden');
      if (freezeSlide) applyColocatedSlideOverride(p, idx === activePage);
      else clearColocatedSlideOverrides(p);
    });
    const cw = target.offsetWidth > 0 ? target.offsetWidth : parsePosStylePx(target.style.width, manifestW);
    const ch = target.offsetHeight > 0 ? target.offsetHeight : parsePosStylePx(target.style.height, manifestH);
    if (scaleHost.style.width !== `${cw}px`) scaleHost.style.width = `${cw}px`;
    if (scaleHost.style.height !== `${ch}px`) scaleHost.style.height = `${ch}px`;
    const ar = `${cw} / ${ch}`;
    if (stage.style.aspectRatio !== ar) stage.style.aspectRatio = ar;
    const stageW = stage.clientWidth || cw;
    scaleHost.style.transform = `scale(${stageW / cw})`;
    return { pageCount: pages.length, activePage, width: cw, height: ch };
  }

  // 3. Stacked paged documents (deck-studio, doc-studio, multi-page-pdf, print-sheet, battlecards, record)
  canvasEl.classList.add('is-paged-stage');
  pages.forEach((p, idx) => {
    clearColocatedSlideOverrides(p);
    if (idx === activePage) {
      p.removeAttribute('data-me-page-hidden');
    } else {
      p.setAttribute('data-me-page-hidden', '1');
    }
  });

  // Establish manifest width first so percentage-width pages (e.g. .ds-slide) lay out cleanly.
  if (scaleHost.style.width !== `${manifestW}px`) scaleHost.style.width = `${manifestW}px`;

  const hasLayout = target.offsetWidth > 0 && target.offsetHeight > 0;
  const pw = hasLayout ? target.offsetWidth : parsePosStylePx(target.style.width, manifestW);
  const ph = hasLayout ? target.offsetHeight : parsePosStylePx(target.style.height, manifestH);
  const px = hasLayout ? target.offsetLeft : 0;
  const py = hasLayout ? target.offsetTop : 0;

  const hostW = hasLayout ? Math.max(pw + px, manifestW) : pw;
  const hostH = hasLayout ? Math.max(ph + py, manifestH) : ph;
  if (scaleHost.style.width !== `${hostW}px`) scaleHost.style.width = `${hostW}px`;
  if (scaleHost.style.height !== `${hostH}px`) scaleHost.style.height = `${hostH}px`;

  const ar = `${pw} / ${ph}`;
  if (stage.style.aspectRatio !== ar) stage.style.aspectRatio = ar;
  const stageW = stage.clientWidth || pw;
  const scale = stageW / pw;
  scaleHost.style.transform =
    px !== 0 || py !== 0
      ? `scale(${scale}) translate(${-px}px, ${-py}px)`
      : `scale(${scale})`;

  return { pageCount: pages.length, activePage, width: pw, height: ph };
}

export interface MultiEditPagesController {
  /** Re-frame card `index` after paint or resize and refresh its page stepper pill. */
  fitCard(index: number): FrameCanvasResult | null;
  /** Re-frame every card (e.g. when motion pause state changes). */
  fitAll(): void;
  /** Set active page for a single card (0-based). */
  setCardPage(index: number, page: number): void;
  /** Set active page across all multi-page cards at once (0-based). */
  setSyncedPage(page: number): void;
  /** Notify whether grid motion is paused (freezes co-located CSS slide decks on active page). */
  setMotionPaused(paused: boolean): void;
  /** Current aspect ratio (`width / height`) for card `index`. */
  aspectOf(index: number): number;
  dispose(): void;
}

export function mountMultiEditPages(opts: {
  viewEl: HTMLElement;
  members: PageableMember[];
  onAspectChanged?: () => void;
}): MultiEditPagesController {
  const { viewEl, members, onAspectChanged } = opts;
  const doc = viewEl.ownerDocument;

  const cardPages = members.map(() => 0);
  const cardTotals = members.map(() => 1);
  const cardPinned = members.map(() => false);
  const cardAspects = members.map(
    (m) => (m.tool.manifest.render?.width ?? 800) / (m.tool.manifest.render?.height ?? 600),
  );
  const scaleHosts = members.map((_, i) => viewEl.querySelector<HTMLElement>(`[data-me-scale="${i}"]`));
  const stages = scaleHosts.map((sh) => sh?.parentElement ?? null);

  let syncedPage = 0;
  let motionPaused = false;

  // Mount synced page stepper in .me-gridbar (hidden until maxPages > 1).
  const gridbar = viewEl.querySelector<HTMLElement>('.me-gridbar');
  const zoomBox = gridbar?.querySelector<HTMLElement>('[data-me-zoom]') ?? null;

  const pageBar = doc.createElement('div');
  pageBar.className = 'me-bar-cluster me-page-bar';
  pageBar.dataset.mePageBar = '';
  pageBar.hidden = true;

  const barLabel = doc.createElement('span');
  barLabel.className = 'me-bar-label';
  barLabel.textContent = t('Page');

  const syncPrevBtn = doc.createElement('button');
  syncPrevBtn.type = 'button';
  syncPrevBtn.className = 'me-zoom-btn';
  syncPrevBtn.dataset.meSyncPageDir = '-1';
  syncPrevBtn.textContent = '‹';
  syncPrevBtn.setAttribute('aria-label', t('Previous page'));
  syncPrevBtn.title = t('Previous page');

  const syncReadout = doc.createElement('span');
  syncReadout.className = 'me-zoom-read me-page-bar-read';
  syncReadout.dataset.meSyncPageRead = '';
  syncReadout.textContent = '1 / 1';

  const syncNextBtn = doc.createElement('button');
  syncNextBtn.type = 'button';
  syncNextBtn.className = 'me-zoom-btn';
  syncNextBtn.dataset.meSyncPageDir = '1';
  syncNextBtn.textContent = '›';
  syncNextBtn.setAttribute('aria-label', t('Next page'));
  syncNextBtn.title = t('Next page');

  pageBar.append(barLabel, syncPrevBtn, syncReadout, syncNextBtn);
  if (gridbar) {
    gridbar.insertBefore(pageBar, zoomBox);
  }

  function maxPageCount(): number {
    let max = 1;
    for (const total of cardTotals) if (total > max) max = total;
    return max;
  }

  function syncGridbarStepper(): void {
    const maxPages = maxPageCount();
    if (maxPages <= 1) {
      pageBar.hidden = true;
      return;
    }
    pageBar.hidden = false;
    const clamped = Math.max(0, Math.min(syncedPage, maxPages - 1));
    syncedPage = clamped;
    syncReadout.textContent = `${clamped + 1} / ${maxPages}`;
    syncPrevBtn.disabled = clamped <= 0;
    syncNextBtn.disabled = clamped >= maxPages - 1;
  }

  interface CardPillRefs {
    root: HTMLElement;
    prev: HTMLButtonElement;
    read: HTMLElement;
    next: HTMLButtonElement;
  }
  const cardPills: Array<CardPillRefs | null> = members.map(() => null);

  function ensureCardPill(index: number, stage: HTMLElement): CardPillRefs {
    const existing = cardPills[index];
    if (existing?.root.isConnected) return existing;

    const root = doc.createElement('div');
    root.className = 'me-card-pages';
    root.dataset.meCardPages = String(index);
    const stop = (ev: Event): void => {
      ev.stopPropagation();
    };
    root.addEventListener('click', stop);
    root.addEventListener('keydown', stop);

    const prev = doc.createElement('button');
    prev.type = 'button';
    prev.className = 'me-card-page-btn';
    prev.dataset.mePageDir = '-1';
    prev.textContent = '‹';
    prev.setAttribute('aria-label', t('Previous page'));
    prev.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      setCardPage(index, (cardPages[index] ?? 0) - 1);
    });

    const read = doc.createElement('span');
    read.className = 'me-card-page-read';
    read.dataset.mePageRead = '';

    const next = doc.createElement('button');
    next.type = 'button';
    next.className = 'me-card-page-btn';
    next.dataset.mePageDir = '1';
    next.textContent = '›';
    next.setAttribute('aria-label', t('Next page'));
    next.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      setCardPage(index, (cardPages[index] ?? 0) + 1);
    });

    root.append(prev, read, next);
    stage.append(root);
    const refs: CardPillRefs = { root, prev, read, next };
    cardPills[index] = refs;
    return refs;
  }

  function syncCardPill(index: number, stage: HTMLElement, active: number, total: number): void {
    if (total <= 1) {
      const existing = cardPills[index];
      if (existing) existing.root.hidden = true;
      return;
    }
    const pill = ensureCardPill(index, stage);
    pill.root.hidden = false;
    pill.read.textContent = `${active + 1} / ${total}`;
    pill.root.setAttribute(
      'aria-label',
      tRaw('Page {current} of {total}', { current: active + 1, total }),
    );
    pill.prev.disabled = active <= 0;
    pill.next.disabled = active >= total - 1;
  }

  function fitCard(index: number): FrameCanvasResult | null {
    const member = members[index];
    const scaleHost = scaleHosts[index];
    const stage = stages[index];
    if (!member || !scaleHost || !stage) return null;

    const result = frameMemberCanvas({
      member,
      scaleHost,
      stage,
      requestedPage: cardPages[index] ?? 0,
      pagePinned: cardPinned[index] ?? false,
      motionPaused,
    });
    cardPages[index] = result.activePage;
    const prevTotal = cardTotals[index];
    cardTotals[index] = result.pageCount;
    const nextAspect = result.height > 0 ? result.width / result.height : cardAspects[index]!;
    const aspectDiff = Math.abs(nextAspect - cardAspects[index]!) > 0.001;
    cardAspects[index] = nextAspect;

    syncCardPill(index, stage, result.activePage, result.pageCount);
    if (prevTotal !== result.pageCount) syncGridbarStepper();
    if (aspectDiff) onAspectChanged?.();
    return result;
  }

  function fitAll(): void {
    for (let i = 0; i < members.length; i++) fitCard(i);
    syncGridbarStepper();
  }

  function setCardPage(index: number, page: number): void {
    if (index < 0 || index >= members.length) return;
    const total = cardTotals[index] ?? 1;
    if (total <= 1 && page <= 0) return;
    const clamped = Math.max(0, Math.min(page, Math.max(1, total) - 1));
    cardPages[index] = clamped;
    cardPinned[index] = true;
    fitCard(index);
  }

  function setSyncedPage(page: number): void {
    const maxPages = maxPageCount();
    if (maxPages <= 1) return;
    const clamped = Math.max(0, Math.min(page, maxPages - 1));
    syncedPage = clamped;
    for (let i = 0; i < members.length; i++) {
      const total = cardTotals[i] ?? 1;
      cardPages[i] = Math.min(clamped, Math.max(1, total) - 1);
      cardPinned[i] = true;
      fitCard(i);
    }
    syncGridbarStepper();
  }

  syncPrevBtn.addEventListener('click', () => setSyncedPage(syncedPage - 1));
  syncNextBtn.addEventListener('click', () => setSyncedPage(syncedPage + 1));

  return {
    fitCard,
    fitAll,
    setCardPage,
    setSyncedPage,
    setMotionPaused(paused: boolean) {
      if (motionPaused === paused) return;
      motionPaused = paused;
      fitAll();
    },
    aspectOf(index: number) {
      return cardAspects[index] ?? 1;
    },
    dispose() {
      pageBar.remove();
      for (const pill of cardPills) pill?.root.remove();
    },
  };
}

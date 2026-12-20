// SPDX-License-Identifier: MPL-2.0
/** One disposable, on-demand player across all template discovery surfaces. */
import './template-motion-preview.css';
import { onStartupMotionResume } from './startup-motion.ts';
import { subscribePerfUi } from '../feature-flags.ts';
import {
  canAutoPlayMotion,
  canExplicitPlayMotion,
  claimActiveMotionPlayer,
  isFineHoverPointer,
  isForegroundRenderBusy,
  isMotionPreviewsEnabled,
  isReducedMotion,
  observeForegroundRenderBusy,
  subscribeMotionPreviewsEnabled,
} from './motion-preview-gate.ts';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { InputValue } from '../../../../engine/src/inputs.ts';
import type { TemplateMotion } from './template-motion.ts';
import { previewContextSignature } from './preview-recipe.ts';
import { t } from '../i18n.ts';

const TEMPLATE_HOVER_DWELL_MS = 280;
export interface MotionPreviewEntry { values: Record<string, InputValue>; motion: TemplateMotion }

export function armTemplateMotion(root: HTMLElement, opts: {
  host: HostV1;
  toolId: string;
  card: string;
  media: string;
  id(card: HTMLElement): string | undefined;
  load(id: string): Promise<MotionPreviewEntry | null>;
}): () => void {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  let disposed = false, epoch = 0, frame = 0;
  let selected: HTMLElement | null = null;
  let player: Awaited<ReturnType<typeof import('../pro/render-export.ts').mountTemplateMotion>> | undefined;
  let resize: ResizeObserver | undefined;
  let visible: IntersectionObserver | undefined;
  let brandSignature = '';
  let releaseSingleton: (() => void) | null = null;
  let hoverTimer: ReturnType<typeof setTimeout> | undefined;
  let hoverCard: HTMLElement | null = null;
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const clearHover = (): void => {
    if (hoverTimer !== undefined) { clearTimeout(hoverTimer); hoverTimer = undefined; }
    hoverCard = null;
  };
  const stop = (): void => {
    clearHover();
    epoch++;
    cancelAnimationFrame(frame);
    frame = 0;
    resize?.disconnect(); resize = undefined;
    visible?.disconnect(); visible = undefined;
    player?.destroy(); player = undefined;
    const button = selected?.querySelector('button[data-motion-play]');
    button?.setAttribute('aria-pressed', 'false');
    if (button) button.textContent = t('Play preview');
    selected?.removeAttribute('data-motion-playing');
    selected = null;
    const release = releaseSingleton;
    releaseSingleton = null;
    release?.();
  };
  const start = async (card: HTMLElement, explicit = false): Promise<void> => {
    if (disposed || card === selected || opts.toolId !== 'design') return;
    if (explicit ? !canExplicitPlayMotion(doc) : !canAutoPlayMotion(doc, win?.navigator)) return;
    const id = opts.id(card), media = card.querySelector<HTMLElement>(opts.media);
    if (!id || !media) return;
    stop();
    releaseSingleton = claimActiveMotionPlayer(stop);
    selected = card;
    const ticket = epoch;
    let mounted: typeof player;
    const live = () => !disposed && epoch === ticket && root.isConnected && card.isConnected && !card.hidden
      && (explicit ? canExplicitPlayMotion(doc) : canAutoPlayMotion(doc, win?.navigator));
    try {
      const entry = await opts.load(id);
      if (!entry || !live()) { if (epoch === ticket) stop(); return; }
      const signature = await previewContextSignature(opts.host);
      const { mountTemplateMotion } = await import('../pro/render-export.ts');
      if (!live()) return;
      mounted = await mountTemplateMotion(opts.host, opts.toolId, entry.values);
      if (!live() || signature !== await previewContextSignature(opts.host)) { mounted.destroy(); if (epoch === ticket) stop(); return; }
      player = mounted;
      brandSignature = signature;
      player.stage.classList.add('template-motion-stage');
      player.stage.style.cssText = 'position:absolute;inset:0;overflow:hidden;contain:paint;pointer-events:none;';
      player.canvas.style.transformOrigin = '0 0';
      const fit = () => {
        if (!player) return;
        const scale = Math.min(media.clientWidth / player.width, media.clientHeight / player.height);
        player.canvas.style.transform = `translate(${(media.clientWidth - player.width * scale) / 2}px,${(media.clientHeight - player.height * scale) / 2}px) scale(${scale})`;
      };
      fit();
      player.seek(0);
      media.appendChild(player.stage);
      resize = new ResizeObserver(fit); resize.observe(media);
      visible = new IntersectionObserver(entries => { if (entries.some(e => !e.isIntersecting)) stop(); });
      visible.observe(media);
      card.dataset.motionPlaying = 'true';
      const button = card.querySelector('button[data-motion-play]');
      button?.setAttribute('aria-pressed', 'true');
      if (button) button.textContent = t('Pause');
      const began = performance.now(); let last = -Infinity;
      const tick = (now: number) => {
        if (!live()) { stop(); return; }
        const rect = media.getBoundingClientRect();
        if (rect.bottom <= 0 || rect.top >= innerHeight || rect.right <= 0 || rect.left >= innerWidth || rect.width === 0) { stop(); return; }
        if (now - last >= 1000 / 30) { player?.seek((now - began) % entry.motion.durationMs); last = now; }
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    } catch (error) {
      mounted?.destroy();
      if (epoch === ticket) {
        stop();
        const button = card.querySelector<HTMLButtonElement>('[data-motion-play]');
        if (button) button.title = t('Preview could not load. Open the template to try it.');
      }
      console.warn('Template motion preview failed', error);
    }
  };
  const cardOf = (event: Event) => (event.target as Element | null)?.closest<HTMLElement>(opts.card);
  const over = (event: Event) => {
    const pe = event as PointerEvent;
    if (pe.pointerType && pe.pointerType !== 'mouse') return;
    if (!isFineHoverPointer(win) || !canAutoPlayMotion(doc, win?.navigator)) return;
    const card = cardOf(event);
    if (!card || !root.contains(card) || card === selected || card === hoverCard) return;
    clearHover();
    hoverCard = card;
    hoverTimer = setTimeout(() => {
      hoverTimer = undefined;
      const target = hoverCard;
      hoverCard = null;
      if (target && !disposed && root.contains(target) && canAutoPlayMotion(doc, win?.navigator)) void start(target);
    }, TEMPLATE_HOVER_DWELL_MS);
  };
  const leave = (event: Event) => {
    const pe = event as PointerEvent;
    const next = pe.relatedTarget;
    if (hoverCard && (!(next instanceof Node) || !hoverCard.contains(next))) clearHover();
    if (pe.pointerType === 'touch') return;
    if (selected && (!(next instanceof Node) || !selected.contains(next))) stop();
  };
  const focusOut = (event: Event) => {
    const next = (event as FocusEvent).relatedTarget;
    if (selected && next instanceof Node && !selected.contains(next)) stop();
  };
  const click = (event: Event) => {
    if (!(event.target as Element).closest('[data-motion-play]')) return;
    event.preventDefault(); event.stopPropagation();
    const card = cardOf(event);
    if (card) { if (card === selected) stop(); else void start(card, true); }
  };
  const visibility = () => { if (doc.hidden) stop(); };
  const onReduced = () => { if (isReducedMotion(doc)) stop(); };
  const unsubscribePerf = subscribePerfUi(on => { if (on) stop(); });
  const unsubscribeToggle = subscribeMotionPreviewsEnabled(enabled => { if (!enabled) stop(); });
  const unsubscribeBusy = observeForegroundRenderBusy(() => { if (isForegroundRenderBusy()) stop(); });
  root.addEventListener('pointerover', over);
  root.addEventListener('pointerout', leave);
  root.addEventListener('focusout', focusOut);
  root.addEventListener('click', click, true);
  doc.addEventListener('visibilitychange', visibility);
  motionPreference.addEventListener('change', onReduced);
  // A card the pointer rested on while the startup check held motion starts once it settles.
  const unhold = onStartupMotionResume(() => {
    if (!isFineHoverPointer(win) || !canAutoPlayMotion(doc, win?.navigator)) return;
    const card = [...root.querySelectorAll<HTMLElement>(opts.card)].find(el => el.matches(':hover'));
    if (card) void start(card);
  });
  // Brand edits/theme switches invalidate a mounted preview just as they do a poster.
  const brandObserver = new MutationObserver(records => {
    for (const record of records) {
      if (record.attributeName === 'data-theme') { stop(); return; }
      if (record.attributeName === 'data-a11y-motion' && isReducedMotion(doc)) { stop(); return; }
      if (record.attributeName === 'data-motion-previews' && !isMotionPreviewsEnabled(doc)) { stop(); return; }
    }
    const ticket = epoch;
    if (player) void previewContextSignature(opts.host).then(signature => {
      if (ticket === epoch && signature !== brandSignature) stop();
    }).catch(stop);
  });
  brandObserver.observe(doc.documentElement, { attributes: true, attributeFilter: ['style', 'data-theme', 'data-a11y-motion', 'data-motion-previews'] });
  // Closing a dialog/navigation must reap a player even during its async mount.
  const observer = new MutationObserver(() => { if (!root.isConnected) destroy(); else if (selected?.hidden) stop(); });
  observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  const destroy = () => {
    disposed = true; stop(); observer.disconnect(); brandObserver.disconnect(); unhold();
    unsubscribePerf(); unsubscribeToggle(); unsubscribeBusy();
    root.removeEventListener('pointerover', over);
    root.removeEventListener('pointerout', leave);
    root.removeEventListener('focusout', focusOut);
    root.removeEventListener('click', click, true);
    doc.removeEventListener('visibilitychange', visibility);
    motionPreference.removeEventListener('change', onReduced);
  };
  return destroy;
}

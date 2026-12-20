// SPDX-License-Identifier: MPL-2.0
import { posterBacking } from '../lib/gallery-preview.ts';
import { t } from '../i18n.ts';
import { syncCarState } from './gallery-carousel.ts';

const candidates = new WeakMap<HTMLElement, HTMLElement>();

export function targetSlide(slide: HTMLElement): HTMLElement {
  return candidates.get(slide) ?? slide;
}

export function commitPoster(slide: HTMLElement, img: HTMLImageElement, href: string): void {
  const next = targetSlide(slide);
  const old = next.querySelector('img');
  if (old !== img) old?.replaceWith(img);
  next.querySelector('a')?.setAttribute('href', href);
  if (next !== slide) {
    const focused = slide.querySelector(':focus');
    slide.dataset.exIndex = next.dataset.exIndex!;
    if (next.dataset.motionTemplate) slide.dataset.motionTemplate = next.dataset.motionTemplate;
    else delete slide.dataset.motionTemplate;
    if (next.dataset.motionDuration) slide.dataset.motionDuration = next.dataset.motionDuration;
    else delete slide.dataset.motionDuration;
    if (next.dataset.motionPosterMs) slide.dataset.motionPosterMs = next.dataset.motionPosterMs;
    else delete slide.dataset.motionPosterMs;
    if (next.dataset.motion) slide.dataset.motion = next.dataset.motion;
    else delete slide.dataset.motion;
    if (next.dataset.motionSrc) slide.dataset.motionSrc = next.dataset.motionSrc;
    else delete slide.dataset.motionSrc;
    slide.replaceChildren(...next.childNodes);
    slide.toggleAttribute('data-ink', next.hasAttribute('data-ink'));
    candidates.delete(slide);
    if (focused) (slide.querySelector<HTMLElement>('button') ?? slide.closest('.gtile')?.querySelector<HTMLElement>('.gtile-name'))?.focus({ preventScroll: true });
  }
  slide.querySelector('.gcar-retry')?.remove();
  slide.style.backgroundColor = '';
  const tile = slide.closest('.gtile');
  if (tile && slide.hasAttribute('data-ink')) slide.dataset.backing = posterBacking(tile);
}

export function offerRetry(slide: HTMLElement, retry: () => void): void {
  slide.querySelector('.gcar-retry')?.remove();
  const button = slide.ownerDocument.createElement('button');
  button.type = 'button';
  button.className = 'btn btn--sm gcar-retry';
  button.textContent = t('Retry');
  button.onclick = event => {
    event.preventDefault();
    event.stopPropagation();
    button.remove();
    retry();
  };
  slide.append(button);
}

// Keep the track, controls and centred slot. Reuse matching original indices
// first. Only a decoded replacement may change a visible slide's identity.
export function reconcileSlides(car: HTMLElement, next: HTMLElement): void {
  const track = car.querySelector<HTMLElement>('.gcar-track')!;
  const previous = [...track.querySelectorAll<HTMLElement>('.gcar-slide')];
  const desired = [...next.querySelectorAll<HTMLElement>('.gcar-slide')];
  const active = Math.round(track.scrollLeft / (track.clientWidth || 1));
  const slot = Math.min(active, desired.length - 1);
  const current = previous[active];
  const matching = desired.findIndex(el => el.dataset.exIndex === current?.dataset.exIndex);
  if (matching >= 0 && matching !== slot) desired.splice(slot, 0, ...desired.splice(matching, 1));
  const used = new Set<HTMLElement>();
  const ordered = desired.map((fresh, i) => {
    const prev = i === slot ? current : previous.find(el => el !== current && el.dataset.exIndex === fresh.dataset.exIndex);
    if (!prev || used.has(prev)) return fresh;
    used.add(prev);
    candidates.delete(prev);
    prev.style.backgroundColor = '';
    prev.querySelector('.gcar-retry')?.remove();
    if (prev.dataset.exIndex !== fresh.dataset.exIndex) {
      if (!prev.classList.contains('is-loaded')) return fresh;
      prev.style.backgroundColor = prev.dataset.backing ?? '';
      candidates.set(prev, car.ownerDocument.adoptNode(fresh));
    }
    return prev;
  });
  for (const el of previous) if (!ordered.includes(el)) el.remove();
  ordered.forEach((el, i) => {
    if (track.children[i] !== el) track.insertBefore(el, track.children[i] ?? null);
  });
  if (previous.length !== ordered.length) {
    const focused = car.querySelector('.gcar-dot:focus');
    car.querySelector('.gcar-dots')?.remove();
    const dots = next.querySelector('.gcar-dots');
    if (dots) car.append(car.ownerDocument.adoptNode(dots));
    if (focused) (car.querySelectorAll<HTMLElement>('.gcar-dot')[slot] ?? car.closest('.gtile')?.querySelector<HTMLElement>('.gtile-name'))?.focus({ preventScroll: true });
  }
  if (slot !== active) track.scrollLeft = slot * track.clientWidth;
  syncCarState(car);
}

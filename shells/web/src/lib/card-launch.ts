// SPDX-License-Identifier: MPL-2.0
import { prefersReducedMotion } from './a11y-prefs.ts';

// Keep the cutout aligned with the spring.
const poses = [
  { size: 1, y: 0, offset: 0, easing: 'ease-out' },
  { size: .964, y: 2, offset: .16, easing: 'cubic-bezier(.16,.8,.24,1)' },
  { size: 1.035, y: -6, offset: .55, easing: 'ease-in-out' },
  { size: 1.009, y: -2, offset: .81, easing: 'ease-out' },
  { size: 1.015, y: -3, offset: 1, easing: 'linear' },
];
const spring = poses.map(({ size, y, offset, easing }) => ({ scale: String(size), translate: '0 ' + y + 'px', offset, easing }));

function surroundFrames(rect: DOMRect, radius: number, xOrigin: number, yOrigin: number): Keyframe[] {
  const outer = 'M 0 0 H ' + innerWidth + ' V ' + innerHeight + ' H 0 Z ';
  return poses.map(({ size, y, offset, easing }) => {
    const left = rect.left - xOrigin + rect.width * (1 - size) / 2;
    const top = rect.top - yOrigin + rect.height * (1 - size) / 2 + y;
    const right = left + rect.width * size, bottom = top + rect.height * size;
    const r = Math.min(radius, rect.width / 2, rect.height / 2) * size;
    const hole = [
      `M ${left + r} ${top} H ${right - r} Q ${right} ${top} ${right} ${top + r}`,
      `V ${bottom - r} Q ${right} ${bottom} ${right - r} ${bottom}`,
      `H ${left + r} Q ${left} ${bottom} ${left} ${bottom - r}`,
      `V ${top + r} Q ${left} ${top} ${left + r} ${top} Z`,
    ].join(' ');
    return { clipPath: `path(evenodd, "${outer}${hole}")`, offset, easing };
  });
}
const timing: KeyframeAnimationOptions = { duration: 430, fill: 'forwards' };
const calm = () => prefersReducedMotion() || document.documentElement.hasAttribute('data-perf-ui');
let finishActive: (() => void) | undefined;

export function liftCard(card: HTMLElement, duration = 700): () => void {
  finishActive?.();
  if (calm() || !card.animate) return () => {};
  const rect = card.getBoundingClientRect();
  if (!rect.width || !rect.height) return () => {};
  const rim = document.createElement('div');
  rim.className = 'card-launch-surround';
  rim.ariaHidden = 'true';
  const group = card.closest('.tool-masonry, .cat-grid, .projects-grid, .asset-picker-grid, .featured') ?? card.parentElement;
  const bounds = group?.getBoundingClientRect() ?? rect;
  const left = Math.max(0, bounds.left), top = Math.max(0, bounds.top);
  Object.assign(rim.style, {
    left: left + 'px', top: top + 'px',
    width: Math.max(0, Math.min(innerWidth, bounds.right) - left) + 'px',
    height: Math.max(0, Math.min(innerHeight, bounds.bottom) - top) + 'px',
  });
  const frames = surroundFrames(rect, parseFloat(getComputedStyle(card).borderTopLeftRadius) || 0, left, top);
  // The tint leaves with its own view, including when the router holds the gallery.
  rim.style.clipPath = String(frames[0]!.clipPath);
  (card.closest('dialog[open], .asset-picker-modal, #view') ?? document.body).append(rim);
  card.classList.add('is-launching');
  const motion = card.animate(spring, timing);
  rim.animate(frames, timing);
  rim.animate([
    { opacity: .2, offset: 0, easing: 'ease-out' }, { opacity: 1, offset: .09 }, { opacity: 1, offset: .78, easing: 'ease-out' }, { opacity: 0 },
  ], { duration, fill: 'both' });
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    motion.cancel();
    rim.remove();
    card.classList.remove('is-launching');
    if (finishActive === finish) finishActive = undefined;
    window.removeEventListener('resize', finish);
  };
  const timer = setTimeout(finish, duration);
  window.addEventListener('resize', finish, { once: true });
  finishActive = finish;
  return () => {
    if (!rim.isConnected) return;
    const opacity = getComputedStyle(rim).opacity;
    rim.animate([{ opacity }, { opacity: 0 }], { duration: 110, fill: 'forwards' }).finished.then(finish, finish);
  };
}

type Origin = { card: HTMLElement; path: string; at: number; finish?: () => void };
let origin: Origin | undefined;
const routePath = (url: URL) => (url.hash.startsWith('#/') ? url.hash.slice(1) : url.pathname).split('?')[0]!;

function rememberCardDestination(card: HTMLElement, href: string): void {
  const url = new URL(href, location.href);
  if (url.origin === location.origin) origin = { card, path: routePath(url), at: performance.now() };
}

export async function openCardDestination(card: HTMLElement | null | undefined, toolId: string, href: Promise<string>): Promise<void> {
  if (card) {
    origin = { card, path: '/tool/' + encodeURIComponent(toolId), at: performance.now(), finish: liftCard(card) };
  }
  window.location.hash = await href;
}

export function watchCardActivation(): void {
  document.addEventListener('click', event => {
    origin = undefined;
    if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const control = (event.target as Element | null)?.closest?.<HTMLElement>('a[href], [data-resume]');
    const card = control?.closest<HTMLElement>('.gtile, .ftile, .folder-tile');
    if (!control || !card || control.hasAttribute('download') || control.getAttribute('target') === '_blank') return;
    const href = control.getAttribute('href') ?? '#/tool/' + control.dataset.resume;
    rememberCardDestination(card, href);
  }, true);
  // Native links have passed the tile's click handlers and will navigate after dispatch.
  document.addEventListener('click', event => {
    if (!event.defaultPrevented && origin) origin.finish ??= liftCard(origin.card);
  });
  window.addEventListener('pagehide', () => { origin = undefined; finishActive?.(); });
}

export function takeCardLaunch(duration: number) {
  const source = origin;
  origin = undefined;
  if (!source?.card.isConnected || performance.now() - source.at > 2000 || source.path !== routePath(new URL(location.href))) {
    finishActive?.();
    return;
  }
  const name = source.card.querySelector('.gtile-name, .ftile-name, .tile-title')?.textContent?.trim();
  return { name, at: source.at, finish: source.finish ?? liftCard(source.card, duration) };
}

export function launchAssetCard(control: HTMLElement) {
  const card = control.closest<HTMLElement>('.cat-tile') ?? control;
  const picture = control.querySelector<HTMLImageElement>('.cat-tile-fig img');
  const src = picture?.complete && picture.naturalWidth ? picture.currentSrc : '';
  const from = (picture ?? card).getBoundingClientRect();
  const finish = liftCard(card);
  return (preview: HTMLElement | null) => {
    finish();
    if (!preview || calm() || !preview.animate) return;
    const to = preview.getBoundingClientRect();
    // Keep the overshoot inside the sheet, even when the card was on the far edge.
    const dx = Math.max(-32, Math.min(32, from.left + from.width / 2 - to.left - to.width / 2));
    const dy = Math.max(-32, Math.min(32, from.top + from.height / 2 - to.top - to.height / 2));
    preview.animate([
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.94)', easing: 'cubic-bezier(.16,.8,.24,1)' },
      { transform: 'scale(1.012)', offset: .65, easing: 'ease-in-out' }, { transform: 'none' },
    ], { duration: 305 });
    const image = preview.querySelector<HTMLImageElement>('.cat-zoom-stage img');
    if (!src || !image || image.complete && image.naturalWidth) return;
    const thumb = new Image();
    thumb.alt = '';
    thumb.className = 'card-launch-thumb';
    thumb.src = src;
    image.parentElement?.append(thumb);
    const remove = () => { thumb.remove(); image.removeEventListener('load', remove); image.removeEventListener('error', remove); };
    image.addEventListener('load', remove, { once: true });
    image.addEventListener('error', remove, { once: true });
    setTimeout(remove, 700);
  };
}

// SPDX-License-Identifier: MPL-2.0
import { previewWorkAllowed } from './preview-work-gate.ts';

/** Keep a picture once shown, for the lifetime of this page of shared results.
 * Leave caching, deduplication and cancellation on removal to the browser. */
export function watchSharedThumbs(grid: Element): (() => void) | undefined {
  const pending = new Map<Element, HTMLImageElement>();
  for (const img of grid.querySelectorAll<HTMLImageElement>('img[data-shared-thumb]')) {
    const tile = img.closest('.cat-tile');
    if (tile) pending.set(tile, img);
  }
  if (!pending.size) return;
  const show = (tile: Element, priority: 'high' | 'low') => {
    const img = pending.get(tile);
    if (!img) return;
    pending.delete(tile);
    img.fetchPriority = priority;
    img.loading = 'eager';
    img.src = img.dataset.sharedThumb!;
    delete img.dataset.sharedThumb;
  };
  // Browser scroll anchoring can move the grid hundreds of pixels while the
  // same row stays in view. Follow the order of visible cards instead.
  const order = [...pending.keys()];
  const visible = new Set<Element>();
  let first = -1;
  let down = true, frame = 0, active = true;
  const ahead = (reach: number) => {
    if (!active || !grid.isConnected || !previewWorkAllowed()) return;
    const next: Element[] = [];
    for (const tile of pending.keys()) {
      const { top, bottom, height } = tile.getBoundingClientRect();
      const gap = down ? top - innerHeight : -bottom;
      if (height && gap >= 0 && gap < Math.max(reach, height)) next.push(tile);
    }
    for (const tile of next) show(tile, 'low');
  };
  const observer = new IntersectionObserver(entries => {
    if (!active || !grid.isConnected) return;
    cancelAnimationFrame(frame);
    for (const entry of entries) {
      if (entry.isIntersecting) {
        visible.add(entry.target);
        show(entry.target, 'high');
      } else visible.delete(entry.target);
    }
    if (!pending.size) { observer.disconnect(); return; }
    if (!visible.size) return;
    const index = order.findIndex(tile => visible.has(tile));
    const opening = first < 0;
    if (index !== first) down = index > first;
    first = index;
    // The first frame after mount can be delayed by shell startup. Allow a
    // screen plus a quarter for partial rows. Later work can be cancelled.
    if (opening) ahead(innerHeight * 1.25);
    else frame = requestAnimationFrame(() => ahead(innerHeight / 2));
  });
  for (const tile of order) observer.observe(tile);
  return () => {
    active = false;
    observer.disconnect();
    cancelAnimationFrame(frame);
  };
}

// SPDX-License-Identifier: MPL-2.0
/**
 * Sets an uploaded font's tile in that font. Library uploads are files a person
 * keeps, not installed faces, so nothing registers them with the page. Each tile
 * loads its own file when it scrolls into view, under a private family name that no
 * document or design system can match, and the oldest are let go past {@link MAX_FACES}.
 */
import type { AssetRef } from '@lolly-tools/core/host-v1';

export const MAX_FACES = 120;

const faces = new Map<string, FontFace>();
const refs = new WeakMap<Element, () => AssetRef | undefined>();
let observer: IntersectionObserver | null = null;

export const tileFamily = (id: string): string => `lolly-tile-${id.replace(/[^a-z0-9]/gi, '-')}`;

async function show(el: HTMLElement): Promise<void> {
  const ref = refs.get(el)?.();
  if (!ref?.url) return;
  const family = tileFamily(ref.id);
  let face = faces.get(ref.id);
  faces.delete(ref.id);
  if (!face) face = new FontFace(family, `url(${JSON.stringify(ref.url)})`);
  faces.set(ref.id, face);
  for (const [id, old] of faces) {
    if (faces.size <= MAX_FACES) break;
    document.fonts.delete(old);
    faces.delete(id);
  }
  try {
    await face.load();
    if (faces.get(ref.id) !== face) return;
    document.fonts.add(face);
    el.style.fontFamily = `"${family}"`;
  } catch { /* an unreadable file keeps the plain letters */ }
}

/** Watch every uploaded font's tile under `root`. Safe to call after each paint. */
export function observeFontTiles(root: ParentNode, refFor: (id: string) => AssetRef | undefined): void {
  if (typeof IntersectionObserver !== 'function' || typeof FontFace !== 'function') return;
  observer ??= new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) void show(entry.target as HTMLElement);
  }, { rootMargin: '200px' });
  for (const el of root.querySelectorAll<HTMLElement>('[data-font-tile]')) {
    if (refs.has(el)) continue;
    const id = el.dataset.fontTile!;
    refs.set(el, () => refFor(id));
    observer.observe(el);
  }
}

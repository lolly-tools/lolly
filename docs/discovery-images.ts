// SPDX-License-Identifier: MPL-2.0
// Only shipped product art rendered in the article qualifies. Never advertise an
// arbitrary Markdown image, an instance asset, a badge or a dark-mode duplicate.
export function discoveryImages(html: string, present: (src: string) => boolean): string[] {
  const picks = new Set<string>();
  for (const tag of html.matchAll(/<img\s[^>]*>/gi)) {
    const src = /\ssrc="([^"]+)"/.exec(tag[0])?.[1];
    if (!src || !/\salt="[^"]+"/.test(tag[0])) continue;
    if (!/^\/info\/(?:shots\/(?:[\w-]+\/)*[\w.-]+\.(?:svg|png|webp|jpe?g)|form-media\/(?:lab1376|lab410|console)\.svg)$/.test(src)) continue;
    if (src.includes('..') || src.includes('.dark.') || tag[0].includes('class="shot-alt"')) continue;
    if (present(src)) picks.add(src);
    if (picks.size === 6) break;
  }
  return [...picks];
}

// Regenerate the public site's four cards with node scripts/build-docs-share.ts.
export const SHARE_ART = {
  index: 'Lolly',
  'what-is-lolly': 'The Lolly tools gallery',
  quickstart: 'Lolly Colour Lab',
  'work-status': 'Lolly Work',
};

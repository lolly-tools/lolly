// SPDX-License-Identifier: MPL-2.0
import { musicPalette } from './music-studio/palette.ts';

/** Same track order and brand palette as the editor. Keep the transport in
 *  the current colourway and let the artwork inherit the gallery surface. */
export function tintMusicCover(grid: HTMLElement, colours: readonly string[]): void {
  const palette = musicPalette(colours, 5);
  for (const [i, track] of ['lead', 'keys', 'bass', 'drums', 'fx'].entries()) {
    // A little of the theme's text ink keeps the small notes legible on
    // either surface, including when a colourway changes without a remount.
    grid.style.setProperty(`--music-${track}`, `color-mix(in oklab, ${palette[i]!} 80%, currentColor)`);
  }
}

// A tight crop of the phone studio. The lanes are illustrative marks, not a
// playable score. There is just one link, with no player or audio on the shelf.
export function musicCover(): string {
  return `<a href="#/music" class="gtile-tile gtile-music-cover" tabindex="-1" aria-hidden="true">
    <svg viewBox="0 0 320 240" width="100%" height="100%" fill="currentColor" focusable="false" direction="ltr">
      <circle cx="36" cy="35" r="17" fill="hsl(var(--primary))"/>
      <path d="M33 30v10m6-10v10" stroke="hsl(var(--primary-foreground))" stroke-width="3.5" stroke-linecap="round"/>
      <path class="music-cover-levels" fill="none" stroke="var(--music-fx, currentColor)" stroke-width="3.5" stroke-linecap="round"
        d="M65 47v-3m6 3v-6m6 6v-5m6 5v-8m6 8v-14m6 14v-11m6 11v-18m6 18v-16m6 16v-22m6 22v-19m6 19v-12m6 12v-16m6 16v-20m6 20v-24m6 24v-21m6 21v-27m6 27v-22m6 22v-19m6 19v-15m6 15v-20m6 20v-18m6 18v-13m6 13v-12m6 12v-15m6 15v-19m6 19v-14m6 14v-10m6 10v-6m6 6v-8m6 8v-4m6 4v-2m6 2v-1"/>
      <rect x="16" y="60" width="288" height="160" rx="14" fill="var(--ui-color-surface-raised)" opacity=".8"/>
      <g opacity=".13">
        <path fill="var(--music-keys, currentColor)" d="M48 60h80v160H48z"/>
        <path fill="var(--music-lead, currentColor)" d="M128 60h96v160h-96z"/>
        <path fill="var(--music-fx, currentColor)" d="M224 60h32v160h-32z"/>
        <path fill="var(--music-bass, currentColor)" d="M256 60h34q14 0 14 14v132q0 14-14 14h-34z"/>
      </g>
      <g stroke="currentColor" opacity=".1" fill="none">
        <path d="M16 80H304M16 108H304M16 136H304M16 164H304M16 192H304"/>
        <path d="M48 60v160m16-140v140m16-140v140m16-140v140m16-140v140m16-160v160m16-140v140m16-140v140m16-140v140m16-140v140m16-140v140m16-160v160m16-140v140m16-160v160m16-140v140m16-140v140"/>
      </g>
      <g opacity=".85" font-size="10" font-weight="650" text-anchor="middle">
        <text x="62" y="74">01</text><text x="140" y="74">06</text><text x="236" y="74">12</text><text x="268" y="74">14</text>
      </g>
      <g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M26 94h12a2 2 0 1 0-2-2m-10-1h5a2 2 0 1 0-2-2m0 8h5a2 2 0 1 1-2 2"/>
        <path d="M26 116h12v12H26zM30 116v7m4-7v7"/>
        <path d="M25 150h2l2-5 2 11 3-13 2 7h3"/>
        <ellipse cx="32" cy="177" rx="6.5" ry="2.1"/>
        <path d="M25.5 177v5q6.5 4 13 0v-5M26 171l5 4m7-4-4 4"/>
        <path d="m35 198-9 10h6l-2 6 9-10h-6z"/>
      </g>
      <g fill="none" stroke-width="4" stroke-linecap="round">
        <path stroke="var(--music-lead, currentColor)" d="M69 99h3m5-6h6m4-5h2m5 4h5m6 5h8m6-6h2m11 6h6m6-6h4m5-5h7m6 7h6m6-4h2m5 8h10m5-4h5m6-6h6m42 9h6m5-5h6m6-5h2m6 10h6"/>
        <path stroke="var(--music-keys, currentColor)" d="M53 127h21m-21-6h21m-21-6h21m7 15h19m-19-6h19m-19-6h19m7 5h14m-14-6h14m11 9h23m-23-6h23m-23-6h23m7 15h11m-11-6h11m7 3h18m-18-6h18m-18-6h18m9 15h11m-11-6h11m40 3h15m-15-6h15m-15-6h15m7 16h13m-13-6h13"/>
        <path stroke="var(--music-bass, currentColor)" d="M53 155h8m6-6h15m7 5h5m6-4h21m12 4h7m7-5h11m6-5h9m7 10h8m7-6h7m6-4h9m41 10h12m6-6h20"/>
        <path stroke="var(--music-drums, currentColor)" stroke-dasharray="1 7" d="M69 182h54m10 0h86m40 0h39M85 174h37m28 0h23m8 0h34m53 0h29"/>
        <path stroke="var(--music-fx, currentColor)" d="M53 209h65m16 0h42m7 0h35m10-6h20m12 6h36"/>
      </g>
      <g class="music-cover-head">
        <path d="M160 68v152" stroke="currentColor" stroke-width="2"/>
        <path d="M154 61h12v7l-6 6-6-6z"/>
      </g>
    </svg>
  </a>`;
}

// SPDX-License-Identifier: MPL-2.0
import { isMusicSlot } from '../lib/batch-slots.ts';
import { escapeHtml } from '../lib/html.ts';
import { icon } from '../lib/icons.ts';

/** Show a music note while the waveform loads. The link carries the song title. */
export function songCover(id: string, className: 'tile-cover' | 'folder-cell' | 'ftile-img is-active'): string {
  const key = escapeHtml(id);
  const slot = isMusicSlot(id) ? ` data-music-slot="${key}"` : '';
  return `<span class="${className} song-cover" aria-hidden="true" data-audio-thumb="${key}"${slot}>${icon('music')}</span>`;
}

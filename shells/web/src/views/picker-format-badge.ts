// SPDX-License-Identifier: MPL-2.0
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { t } from '../i18n.ts';
import { escapeHtml } from '../lib/html.ts';
import { assetFiles } from '../lib/asset-files.ts';
import { genAiPill, assetAiKind, aiSignalsChip } from '../lib/genai-pill.ts';
import { assetTermEnded } from '../lib/asset-permissions.ts';
import { isMogrtAsset } from './picker-query.ts';

// m:ss for a clip length in milliseconds, rolling over to h:mm:ss past an hour (the
// audio cap allows a ~60-minute upload, and "62:30" reads as broken or as 62 seconds).
// Rounds to the nearest second - the badge has no room for sub-second precision, and
// a thumbnail needs no subsecond precision.
function fmtDur(ms: number): string {
  const totalSec = Math.round(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor(totalSec / 60) % 60;
  const s = totalSec % 60;
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  return `${h > 0 ? `${h}:` : ''}${mm}:${String(s).padStart(2, '0')}`;
}

export function formatBadge(ref: AssetRef, at = new Date().toISOString()): string {
  // Generative-AI provenance badge - a sparkle-circle top-left (the format badge owns
  // bottom-right). Authored on catalog entries; auto-detected on uploads via C2PA;
  // user-declared through the catalog's Origins control. When nothing is DECLARED
  // but the ingest analysis left signals, the "AI?" chip takes the same corner -
  // the risk belongs at the moment an ingredient is chosen (plans/126 WP-B).
  const ended = assetTermEnded(ref.meta, at);
  const term = ended ? ` · ${escapeHtml(ended)}` : '';
  const ai = assetAiKind(ref);
  const aiBadge = ai ? genAiPill(ai, true) : aiSignalsChip(ref);
  if (isMogrtAsset(ref)) return `<span class="asset-picker-fmt">MOGRT · ${escapeHtml(t('Preview'))}${term}</span>${aiBadge}`;
  const fileCount = assetFiles(ref.meta).length;
  if (fileCount > 1) return `<span class="asset-picker-fmt">${fileCount} files${term}</span>${aiBadge}`;
  // Playback length, shown in the same corner badge as the format - video, lottie
  // and audio only, and only when a duration actually resolved at ingest time.
  const durMs = typeof ref.meta?.durationMs === 'number' && Number.isFinite(ref.meta.durationMs) && ref.meta.durationMs > 0
    ? ref.meta.durationMs : undefined;
  const durSuffix = durMs != null ? ` · ${fmtDur(durMs)}` : '';
  // A lottie card thumbnails as its static poster - badge the motion, not the
  // misleading underlying file format.
  if (ref.type === 'lottie') return `<span class="asset-picker-fmt">▶ LOTTIE${durSuffix}${term}</span>${aiBadge}`;
  // Video and animated rasters (gif/apng/animated-webp) get a play glyph so their
  // motion reads at a glance (a still preview frame can look identical to a photo).
  if (ref.type === 'video') return `<span class="asset-picker-fmt">▶ ${escapeHtml(String(ref.format ?? 'video').toUpperCase())}${durSuffix}${term}</span>${aiBadge}`;
  if (ref.meta?.animated && ref.format) return `<span class="asset-picker-fmt">▶ ${escapeHtml(String(ref.format).toUpperCase())}${durSuffix}${term}</span>${aiBadge}`;
  return (ref.format ? `<span class="asset-picker-fmt">${escapeHtml(String(ref.format).toUpperCase())}${durSuffix}${term}</span>` : ended ? `<span class="asset-picker-fmt">${escapeHtml(ended)}</span>` : '') + aiBadge;
}


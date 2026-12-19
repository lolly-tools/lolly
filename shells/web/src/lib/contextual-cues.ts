// SPDX-License-Identifier: MPL-2.0
/**
 * Scoped contextual cues with permanent per-cue dismissal and help rediscovery
 * (Plan 423). Cues stay tied to one concrete action, never block the canvas,
 * and can always be brought back through "Show controls" in the help menu.
 */
import { t } from '../i18n.ts';
import { viewingAs } from '../org/view-as.ts';

export const DISMISSED_CUES_KEY = 'lolly-dismissed-cues';

export type CueInputMode = 'touch' | 'pointer' | 'keyboard';

const sessionDismissed = new Set<string>();
const listeners = new Set<() => void>();

function readStoredCues(): Set<string> {
  const out = new Set<string>(sessionDismissed);
  try {
    const raw = globalThis.localStorage?.getItem(DISMISSED_CUES_KEY);
    if (!raw) return out;
    for (const part of raw.split(',')) {
      const id = part.trim();
      if (id) out.add(id);
    }
  } catch { /* storage unavailable: session memory stands */ }
  return out;
}

function writeStoredCues(set: ReadonlySet<string>): void {
  try {
    const list = [...set].filter(Boolean).sort();
    if (list.length) globalThis.localStorage?.setItem(DISMISSED_CUES_KEY, list.join(','));
    else globalThis.localStorage?.removeItem(DISMISSED_CUES_KEY);
  } catch { /* best-effort persistence */ }
}

function emit(): void {
  for (const fn of listeners) fn();
}

/** Whether a specific scoped cue has been permanently dismissed. */
export function isCueDismissed(cueId: string): boolean {
  const id = cueId.trim();
  if (!id) return false;
  return readStoredCues().has(id);
}

/** Permanently dismiss one scoped cue without affecting other cues. */
export function dismissCue(cueId: string): void {
  const id = cueId.trim();
  if (!id) return;
  sessionDismissed.add(id);
  if (!viewingAs()) {
    const next = readStoredCues();
    next.add(id);
    writeStoredCues(next);
  }
  emit();
}

/**
 * Restore dismissed cues ("Show controls" in help / document menus). Pass a
 * single `cueId` to restore one cue, or omit to restore every dismissed cue.
 */
export function resetDismissedCues(cueId?: string): void {
  if (cueId) {
    const id = cueId.trim();
    if (!id) return;
    sessionDismissed.delete(id);
    if (!viewingAs()) {
      const next = readStoredCues();
      next.delete(id);
      writeStoredCues(next);
    }
  } else {
    sessionDismissed.clear();
    if (!viewingAs()) writeStoredCues(new Set());
  }
  emit();
}

/** List all currently dismissed cue ids (sorted). */
export function listDismissedCues(): string[] {
  return [...readStoredCues()].sort();
}

/** Subscribe to cue dismissal or restoration changes. */
export function onCueStateChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** Detect the active input modality so contextual cues name real gestures. */
export function detectInputMode(opts: { keyboard?: boolean } = {}): CueInputMode {
  if (opts.keyboard) return 'keyboard';
  if (typeof globalThis.matchMedia === 'function' && globalThis.matchMedia('(pointer: coarse)').matches) {
    return 'touch';
  }
  return 'pointer';
}

/** Device-appropriate instruction for editing a selected headline on the starter poster. */
export function headlineEditCueText(mode: CueInputMode = detectInputMode()): string {
  if (mode === 'touch') return t('Double-tap the headline to edit text.');
  if (mode === 'keyboard') return t('Press Enter to edit the selected headline.');
  return t('Double-click the headline to edit text.');
}

/** Test-only reset of in-memory and stored cue state. */
export function _resetContextualCuesForTests(): void {
  sessionDismissed.clear();
  listeners.clear();
  try { globalThis.localStorage?.removeItem(DISMISSED_CUES_KEY); } catch { /* ignore */ }
}

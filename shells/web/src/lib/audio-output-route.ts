// SPDX-License-Identifier: MPL-2.0
/**
 * Unified speaker and AirPlay audio-output routing across Web, Safari and iOS.
 *
 * Preserves Lolly's iOS background-audio rule (`tapDecision` in neurospicy.ts):
 * speaker routing on Apple mobile never forces an AudioContext tap, so live
 * radio keeps playing when the app backgrounds or locks.
 */

export type AudioRouteMethod = 'native-airplay' | 'webkit-airplay' | 'sink-id' | 'system-only';

export interface AudioRouteCaps {
  readonly method: AudioRouteMethod;
  readonly canPickRoute: boolean;
  readonly preservesBackgroundAudio: boolean;
}

export interface AudioRouteTarget {
  setSinkId?: (sinkId: string) => Promise<void>;
  webkitShowPlaybackTargetPicker?: () => void;
}

export interface AudioRouteEnv {
  readonly nativePicker?: () => boolean;
  readonly element?: AudioRouteTarget | null;
  readonly audioContext?: AudioRouteTarget | null;
  readonly appleMobile?: boolean;
}

/** Detect the best available speaker/AirPlay route mechanism for this shell. */
export function detectAudioRouteCaps(env: AudioRouteEnv): AudioRouteCaps {
  if (typeof env.nativePicker === 'function') {
    return { method: 'native-airplay', canPickRoute: true, preservesBackgroundAudio: true };
  }
  if (typeof env.element?.webkitShowPlaybackTargetPicker === 'function') {
    return { method: 'webkit-airplay', canPickRoute: true, preservesBackgroundAudio: true };
  }
  if (typeof env.element?.setSinkId === 'function' || typeof env.audioContext?.setSinkId === 'function') {
    return {
      method: 'sink-id',
      canPickRoute: true,
      preservesBackgroundAudio: !env.appleMobile,
    };
  }
  return { method: 'system-only', canPickRoute: false, preservesBackgroundAudio: true };
}

/** Open the native AirPlay route picker or switch sink id when supported. */
export async function pickAudioOutputRoute(env: AudioRouteEnv, sinkId?: string): Promise<{ ok: boolean; method: AudioRouteMethod }> {
  const caps = detectAudioRouteCaps(env);
  if (caps.method === 'native-airplay') {
    return { ok: env.nativePicker?.() === true, method: 'native-airplay' };
  }
  if (caps.method === 'webkit-airplay') {
    try {
      env.element?.webkitShowPlaybackTargetPicker?.();
      return { ok: true, method: 'webkit-airplay' };
    } catch {
      return { ok: false, method: 'webkit-airplay' };
    }
  }
  if (caps.method === 'sink-id' && typeof sinkId === 'string') {
    try {
      if (typeof env.element?.setSinkId === 'function') await env.element.setSinkId(sinkId);
      if (typeof env.audioContext?.setSinkId === 'function') await env.audioContext.setSinkId(sinkId);
      return { ok: true, method: 'sink-id' };
    } catch {
      return { ok: false, method: 'sink-id' };
    }
  }
  return { ok: false, method: caps.method };
}

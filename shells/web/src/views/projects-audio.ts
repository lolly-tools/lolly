// SPDX-License-Identifier: MPL-2.0
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { sha256Hex } from '../../../../engine/src/bytes.ts';
import { bytesToBase64 } from '../lib/util/bytes.ts';
import { LOFI_TUNE_FORMAT, lofiTuneBytes } from '../lib/lofi-tune.ts';
import { musicStateFromProject } from '../lib/music-project.ts';
import { musicStateParams, trackSeconds } from '../lib/music-state.ts';

interface Sources {
  load: (slot: string) => Promise<unknown>;
  tunes: () => Promise<readonly AssetRef[]>;
}

/** Resolve a song once for the grid, folder cells and ribbon. Matching the
 *  whole generator link keeps a saved asset's chosen artwork and cached peaks.
 *  A different mix of the same seed is a different sound. */
export function projectSongs(sources: Sources) {
  let library: Promise<Map<string, AssetRef>> | undefined;
  const songs = new Map<string, Promise<AssetRef | undefined>>();
  async function lookup(slot: string): Promise<AssetRef | undefined> {
    const data = await sources.load(slot);
    const state = musicStateFromProject(data);
    if (!state) return;
    const generator = musicStateParams(state);
    library ??= sources.tunes().then(assets => {
      const bySettings = new Map<string, AssetRef>();
      for (const asset of assets) {
        const key = asset.meta?.generator;
        if (asset.format === LOFI_TUNE_FORMAT && typeof key === 'string' && !bySettings.has(key)) bySettings.set(key, asset);
      }
      return bySettings;
    }).catch(() => new Map<string, AssetRef>());
    const match = (await library).get(generator);
    if (match) return match;

    // Analyse the same in-memory recipe as an asset without writing an upload.
    // The key changes on edits, but survives a rename or moving to a folder.
    const bytes = lofiTuneBytes({ mood: state.mood, seed: state.seed, generator });
    const id = 'project-song/' + await sha256Hex(bytes);
    return {
      source: 'user', type: 'audio', format: LOFI_TUNE_FORMAT, id,
      url: 'data:application/json;base64,' + bytesToBase64(bytes),
      // derivePeaks checks the cache first. Only compose to check the length
      // when the sound actually needs to be measured.
      meta: { get durationMs() { return Math.round(trackSeconds(state) * 1000); } },
    };
  }
  return (slot: string) => {
    let pending = songs.get(slot);
    if (!pending) { pending = lookup(slot); songs.set(slot, pending); }
    return pending;
  };
}

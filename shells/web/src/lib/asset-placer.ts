// SPDX-License-Identifier: MPL-2.0
/**
 * Where an asset chosen beside the work goes.
 *
 * The assets shelf (components/assets-shelf.ts) does not know what is open. The
 * view that is open says how it takes an asset: Lolly Design places a new object
 * on the canvas, an ordinary tool fills an asset input. One placer at a time,
 * registered while its view is mounted.
 */
import type { AssetRef } from '@lolly-tools/core/host-v1';

/** What happened to the asset, in the words the shelf shows. `ok: false` says why not. */
export interface PlaceResult { ok: boolean; label?: string }
export type AssetPlacer = (ref: AssetRef) => Promise<PlaceResult> | PlaceResult;

let current: AssetPlacer | null = null;
const listeners = new Set<() => void>();

/** Register this view's way of taking an asset. The call returned withdraws that placer. */
export function registerAssetPlacer(placer: AssetPlacer): () => void {
  current = placer;
  for (const fn of listeners) fn();
  return () => {
    if (current !== placer) return;
    current = null;
    for (const fn of listeners) fn();
  };
}

/** Whether anything on screen can take an asset now. */
export function canPlaceAsset(): boolean { return current !== null; }

export async function placeAsset(ref: AssetRef): Promise<PlaceResult> {
  if (!current) return { ok: false };
  try { return await current(ref); } catch { return { ok: false }; }
}

export function onAssetPlacerChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

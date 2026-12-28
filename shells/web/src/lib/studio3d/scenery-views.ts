// SPDX-License-Identifier: MPL-2.0
import type { StudioSceneV1 } from '../../../../../packages/core/src/studio3d-v1.ts';

export type Scenery = NonNullable<StudioSceneV1['scenery']>;
export type Landscape = Scenery['landscape'];

// The opening composition also sets the water pass and the scale of the camera move.
// Heights are above the water plane and positive pitch looks down.
type View = [height: number, pitch: number, water: boolean, travel?: number];
export const views: Record<Landscape, View> = {
  beach: [2.05, 3, true],
  aerial: [29, 22, true, 18],
  ocean: [2.8, 9, true],
  jungle: [2.45, 0, true],
  road: [3.03, 4, false, 3],
  country: [9.1, 12, false],
  noosa: [2.23, 4, true],
  river: [2.06, 3, true],
  everglades: [1.04, 0, true],
  city: [6.6, 1.25, true],
  southbank: [3.8, -3, true],
  riverside: [1.9, -5, true],
  wynnum: [2.5, 1.8, true, 5],
  'moreton-bay': [3.3, 2.2, true, 7],
  paddington: [10.4, 12, false],
  'red-hill': [8.6, 6, false],
  swell: [1.63, 3, true, 2.5],
  reef: [5.1, -4, false, 2.6],
  abyss: [6, 0, false, 2],
  swiss: [7.4, -6, false],
  glacier: [16.4, 7, false],
  austria: [2.1, -5, true],
  cradle: [1.8, -2, true],
  'main-beach': [2.16, 5, true, 3.4],
  sunshine: [5.8, 9, true],
  mindil: [1.3, 1, true],
  nightcliff: [2.6, 3, true],
  algarve: [3.2, 3, true],
  andalusia: [9, 8, false],
  stuart: [2.1, 2, false, 11],
  linuxcaffe: [2.35, -3.2, false, 3.2],
  calgary: [5.4, 1.4, false, 12],
  london: [4.1, -2, true],
  prague: [5.8, 2, true],
  nuremberg: [2.4, -3, true],
  guangzhou: [3.7, -4, true],
  'hong-kong': [2.6, -4, true],
  berlaymont: [1.55, -9.5, false, 6],
  timpanogos: [2.5, -9.5, false, 4],
  'data-centre': [1.52, 1.5, false, 9],
  'server-room': [1.58, 5, false, 2.6],
  office: [1.62, 3.5, false, 6],
  boardroom: [1.62, 7, false, 1.8],
};
export const isHighland = (k: Landscape) =>
  k === 'swiss' || k === 'glacier' || k === 'austria' || k === 'cradle' || k === 'timpanogos';
export const isRoom = (k: Landscape) =>
  k === 'data-centre' || k === 'server-room' || k === 'office' || k === 'boardroom';
export const isUnderwater = (k: Landscape) => k === 'reef' || k === 'abyss';
export const isCoast = (k: Landscape) =>
  k === 'sunshine' || k === 'main-beach' || k === 'mindil' || k === 'nightcliff' || k === 'algarve';
export const isBrisbane = (k: Landscape) => k === 'city' || k === 'southbank' || k === 'riverside';
export const isHarbour = (k: Landscape) => k === 'hong-kong' || k === 'guangzhou';
export const isOldTown = (k: Landscape) => k === 'prague' || k === 'nuremberg' || k === 'london';

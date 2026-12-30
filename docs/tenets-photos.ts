// SPDX-License-Identifier: MPL-2.0
/**
 * The photographs of the Tenets page, all from the Lolly Demo catalog (lolly/photos/*).
 * `crop` is the part of the photograph to show, in its own pixels: left, top and width.
 * `of` is the size of the photograph when it is not 2400 by 1600.
 * scripts/build-tenets-art.ts exports them; docs/build.ts places them.
 */
export interface TenetPhoto { id: string; photo: string; w: number; h: number; crop: [number, number, number]; of?: [number, number] }

/** One flavour for each colourway, in the order the Mantra band shows them. */
export const TENET_FLAVOURS: TenetPhoto[] = [
  { id: 'flavour-spearmint', photo: 'green-agave-rosette', w: 1000, h: 1000, crop: [320, 0, 1184], of: [1776, 1184] },
  { id: 'flavour-morning', photo: 'ferry-gangway-perspective', w: 1000, h: 1000, crop: [197, 0, 1184], of: [1578, 1184] },
  { id: 'flavour-spring', photo: 'frangipani-blossom', w: 1000, h: 1000, crop: [500, 100, 1400] },
  { id: 'flavour-beach', photo: 'turquoise-rolling-waves', w: 1000, h: 1000, crop: [130, 260, 1600], of: [1860, 1860] },
  { id: 'flavour-afternoon', photo: 'ochre-sandstone-cliff', w: 1000, h: 1000, crop: [500, 0, 1600] },
  { id: 'flavour-midnight', photo: 'bridge-traffic-light-trails', w: 1000, h: 1000, crop: [300, 0, 1600] },
];

export const TENET_PHOTOS: TenetPhoto[] = [
  { id: 'seed', photo: 'dandelion-puffballs-meadow', w: 1600, h: 1440, crop: [230, 340, 1400] },
  ...TENET_FLAVOURS,
  { id: 'anyone', photo: 'children-holding-hands', w: 1120, h: 1400, crop: [270, 0, 1280] },
  { id: 'easy', photo: 'wooden-tic-tac-toe-shadow', w: 1120, h: 1400, crop: [535, 0, 1280] },
  { id: 'honest', photo: 'gorge-cliffs-mirror-river', w: 1120, h: 1400, crop: [500, 0, 1280] },
  { id: 'sea', photo: 'two-white-boats-blue-sea', w: 2200, h: 1467, crop: [0, 0, 2400] },
  { id: 'forest', photo: 'mossy-forest-trunks', w: 2200, h: 1467, crop: [0, 0, 2400] },
];

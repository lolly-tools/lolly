// SPDX-License-Identifier: MPL-2.0
import type { IntentSurfaceUnitV1 } from './intent-v1.ts';

/** A named surface, or a design system's own output size. */
export type SizeEntryV1 = { id: string } | {
  id: string;
  label: string;
  width: number;
  height: number;
  unit: IntentSurfaceUnitV1;
  dpi?: number;
};

/** Ordered output sizes carried by the token document's extension. */
export interface SizeSetV1 {
  id: string;
  label: string;
  sizes: SizeEntryV1[];
}

export interface ResolvedSizeEntryV1 {
  id: string;
  label?: string;
  width: number;
  height: number;
  unit: IntentSurfaceUnitV1;
  dpi?: number;
}

export interface ResolvedSizeSetV1 extends Omit<SizeSetV1, 'sizes'> {
  sizes: ResolvedSizeEntryV1[];
}

// SPDX-License-Identifier: MPL-2.0
// Live terminal size - drives the responsive layout (wide = desktop two-pane,
// narrow = mobile single-column), re-rendering on resize just like a CSS breakpoint.
import { useWindowSize } from 'ink';

export interface TermSize { cols: number; rows: number }

export function useTermSize(): TermSize {
  const { columns, rows } = useWindowSize();
  return { cols: columns || 80, rows: rows || 24 };
}

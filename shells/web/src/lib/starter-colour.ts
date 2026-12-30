// SPDX-License-Identifier: MPL-2.0
/**
 * The accent colour the greeting card hands to the starter poster. The greeting loads at
 * start-up, so this is apart from the poster's own offline copy (starter-poster-fixture.ts).
 */
export const HEX_COLOUR_RE = /^#[0-9a-f]{6}$/i;

let pendingStarterColour: string | null = null;

/** Stage a one-shot accent colour chosen on the greeting card for the starter poster. */
export function setPendingStarterColour(hex: string | null): void {
  pendingStarterColour = hex && HEX_COLOUR_RE.test(hex.trim()) ? hex.trim() : null;
}

/** Peek at the staged starter colour without consuming the handoff. */
export function peekPendingStarterColour(): string | null {
  return pendingStarterColour;
}

/** Consume the one-shot accent colour staged from the greeting card. */
export function takePendingStarterColour(): string | null {
  const colour = pendingStarterColour;
  pendingStarterColour = null;
  return colour;
}

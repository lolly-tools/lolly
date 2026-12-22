// SPDX-License-Identifier: MPL-2.0
/**
 * Edge-triggered cue bindings for live output surfaces, shared by hardware
 * controllers (hid_gamepad.rs / W3C Standard Gamepad) and loopback automation.
 */

export type OutputCueAction =
  | 'hold.toggle'
  | 'lower.toggle'
  | 'scene.prev'
  | 'scene.next'
  | 'score.home.inc'
  | 'score.away.inc'
  | 'viz.nextPreset';

/** Default W3C Standard Gamepad button index -> live output cue mapping. */
export const DEFAULT_GAMEPAD_CUES: Readonly<Record<number, OutputCueAction>> = Object.freeze({
  0: 'lower.toggle',    // South / A / B
  1: 'hold.toggle',     // East / B / A
  2: 'score.home.inc',  // West / X
  3: 'score.away.inc',  // North / Y
  4: 'scene.prev',      // L1 / LB
  5: 'scene.next',      // R1 / RB
  9: 'viz.nextPreset',  // Start / Plus
});

/** Detect rising-edge button presses from a W3C Standard Gamepad bitmask. */
export function createGamepadCueDecoder(bindings: Readonly<Record<number, OutputCueAction>> = DEFAULT_GAMEPAD_CUES) {
  let prevMask = 0;
  return {
    update(mask: number): OutputCueAction[] {
      const pressed = (mask & ~prevMask) >>> 0;
      prevMask = mask >>> 0;
      const actions: OutputCueAction[] = [];
      for (const [idxStr, action] of Object.entries(bindings)) {
        const idx = Number(idxStr);
        if (Number.isInteger(idx) && idx >= 0 && idx < 32 && (pressed & (1 << idx)) !== 0) {
          actions.push(action);
        }
      }
      return actions;
    },
    reset(): void {
      prevMask = 0;
    },
  };
}

// SPDX-License-Identifier: MPL-2.0
/**
 * A design system for one tab, so two brands can be open side by side.
 *
 * The device has one active design system, a row in the profile store. A tab may use
 * another: its id is kept in sessionStorage, which belongs to the tab, survives a reload
 * and ends when the tab closes. Everything that asks which system is active asks through
 * `tabOr`, so in such a tab a piece draws, saves and is stamped with the tab's system, and
 * an edit in the studio changes that system and no other.
 *
 * What the device remembers for its next start (the pre-boot colours, the theme, Sync)
 * keeps following the device's own system.
 */
import { isDesignSystemId } from '../../../../../engine/src/design-system.ts';

export const TAB_DESIGN_SYSTEM_KEY = 'lolly:tab-design-system';

/** This tab's own design system, or null when it follows the device. */
export function tabDesignSystem(): string | null {
  try {
    const id = globalThis.sessionStorage?.getItem(TAB_DESIGN_SYSTEM_KEY);
    return id && isDesignSystemId(id) ? id : null;
  } catch { return null; }
}

export function setTabDesignSystem(id: string | null): void {
  try {
    if (id) globalThis.sessionStorage?.setItem(TAB_DESIGN_SYSTEM_KEY, id);
    else globalThis.sessionStorage?.removeItem(TAB_DESIGN_SYSTEM_KEY);
  } catch { /* storage unavailable: the tab follows the device */ }
}

/** The active id this tab sees, given what the device's own row says. */
export const tabOr = <T>(stored: T): T | string => tabDesignSystem() ?? stored;

/** localStorage for what the next start paints before the app loads. A tab with a system
 *  of its own leaves it alone, so another tab never starts in this one's colours. */
export const bootCache = {
  set(key: string, value: string): void { if (!tabDesignSystem()) localStorage.setItem(key, value); },
  remove(key: string): void { if (!tabDesignSystem()) localStorage.removeItem(key); },
};

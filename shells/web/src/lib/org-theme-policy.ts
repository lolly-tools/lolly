// SPDX-License-Identifier: MPL-2.0
import type { Theme } from '../theme.ts';

/** Theme policy stays independent of instance storage and browse views. */
export interface OrgThemePolicy {
  mode: 'user' | 'default' | 'locked';
  value?: Theme;
}

export const USER_THEME_SET_KEY = 'lolly-user-theme-set';
let policy: OrgThemePolicy = { mode: 'user' };

export function setOrgThemePolicy(value: OrgThemePolicy | undefined): void {
  policy = value && (value.mode === 'default' || value.mode === 'locked')
    && (value.value === 'light' || value.value === 'dark' || value.value === 'brand')
    ? { mode: value.mode, value: value.value } : { mode: 'user' };
}

export function orgThemePolicy(): OrgThemePolicy {
  return { ...policy };
}

export function isThemeLockedByOrg(): boolean {
  return policy.mode === 'locked';
}

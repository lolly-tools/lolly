// SPDX-License-Identifier: MPL-2.0
/**
 * Workspace-configured first-use experience state (fed from GET /api/v1/org-config
 * by org/index.ts). Dormant (null) on standalone and public builds, so zero network
 * or UI behaviour changes when no control plane configures these settings.
 */
import { getInstanceBase } from './instance.ts';
import type { DefaultView } from './default-view.ts';
import type { Theme } from '../theme.ts';

export interface OrgThemePolicy {
  mode: 'user' | 'default' | 'locked';
  value?: Theme;
}

export interface OrgDefaultViewPolicy {
  mode: 'user' | 'default' | 'locked';
  value?: DefaultView;
}

export interface OrgFeaturedToolsPolicy {
  mode: 'pack' | 'custom' | 'none';
  items?: string[];
}

export interface OrgFeaturedUtilitiesPolicy {
  mode: 'default' | 'custom' | 'none';
  items?: string[];
}

export interface OrgWelcomePolicy {
  mode: 'default' | 'custom' | 'none';
  title?: string;
  body?: string;
  ctaLabel?: string;
  ctaHref?: string;
}

export interface OrgFirstExperience {
  theme?: OrgThemePolicy;
  defaultView?: OrgDefaultViewPolicy;
  featuredTools?: OrgFeaturedToolsPolicy;
  featuredUtilities?: OrgFeaturedUtilitiesPolicy;
  welcome?: OrgWelcomePolicy;
}

export const USER_THEME_SET_KEY = 'lolly-user-theme-set';

let active: OrgFirstExperience | null = null;
const listeners = new Set<() => void>();

export function setOrgFirstExperience(next: OrgFirstExperience | null | undefined): void {
  const normalized = next && typeof next === 'object' ? next : null;
  const changed = JSON.stringify(active) !== JSON.stringify(normalized);
  active = normalized;
  if (typeof document !== 'undefined') {
    document.documentElement.toggleAttribute('data-org-theme-locked', isThemeLockedByOrg());
  }
  if (changed) {
    for (const fn of listeners) fn();
  }
}

export function getOrgFirstExperience(): OrgFirstExperience | null {
  return active;
}

export function onOrgFirstExperienceChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

export function orgThemePolicy(): OrgThemePolicy {
  const t = active?.theme;
  if (t && (t.mode === 'default' || t.mode === 'locked') && (t.value === 'light' || t.value === 'dark' || t.value === 'brand')) {
    return { mode: t.mode, value: t.value };
  }
  return { mode: 'user' };
}

export function isThemeLockedByOrg(): boolean {
  return orgThemePolicy().mode === 'locked';
}

export function orgDefaultViewPolicy(): OrgDefaultViewPolicy {
  const v = active?.defaultView;
  if (v && (v.mode === 'default' || v.mode === 'locked') && (v.value === 'tools' || v.value === 'utilities' || v.value === 'assets' || v.value === 'projects')) {
    return { mode: v.mode, value: v.value };
  }
  return { mode: 'user' };
}

export function isDefaultViewLockedByOrg(): boolean {
  return orgDefaultViewPolicy().mode === 'locked';
}

export function orgFeaturedTools(): OrgFeaturedToolsPolicy {
  const f = active?.featuredTools;
  if (!f) return { mode: 'pack' };
  if (f.mode === 'none') return { mode: 'none' };
  if (f.mode === 'custom' && Array.isArray(f.items)) {
    const items = f.items.filter((x): x is string => typeof x === 'string' && x.length > 0);
    return items.length ? { mode: 'custom', items } : { mode: 'none' };
  }
  return { mode: 'pack' };
}

export function orgFeaturedUtilities(): OrgFeaturedUtilitiesPolicy {
  const f = active?.featuredUtilities;
  if (!f) return { mode: 'default' };
  if (f.mode === 'none') return { mode: 'none' };
  if (f.mode === 'custom' && Array.isArray(f.items)) {
    const items = f.items.filter((x): x is string => typeof x === 'string' && x.length > 0);
    return items.length ? { mode: 'custom', items } : { mode: 'none' };
  }
  return { mode: 'default' };
}

export function orgWelcomeNotice(): OrgWelcomePolicy {
  const w = active?.welcome;
  if (!w) return { mode: 'default' };
  if (w.mode === 'none') return { mode: 'none' };
  if (w.mode === 'custom' && typeof w.title === 'string' && w.title.trim()) {
    return {
      mode: 'custom',
      title: w.title.trim(),
      ...(typeof w.body === 'string' && w.body.trim() ? { body: w.body.trim() } : {}),
      ...(typeof w.ctaLabel === 'string' && w.ctaLabel.trim() && typeof w.ctaHref === 'string' && w.ctaHref.trim()
        ? { ctaLabel: w.ctaLabel.trim(), ctaHref: w.ctaHref.trim() }
        : {}),
    };
  }
  return { mode: 'default' };
}

const orgWelcomeDismissKey = (): string => {
  const base = getInstanceBase() || 'same-origin';
  const title = active?.welcome?.mode === 'custom' && typeof active.welcome.title === 'string'
    ? active.welcome.title.trim()
    : '';
  return title ? `lolly:org-welcome-dismissed:${base}:${title}` : `lolly:org-welcome-dismissed:${base}`;
};

export function isOrgWelcomeDismissed(): boolean {
  try {
    return localStorage.getItem(orgWelcomeDismissKey()) === '1';
  } catch {
    return false;
  }
}

export function markOrgWelcomeDismissed(): void {
  try {
    localStorage.setItem(orgWelcomeDismissKey(), '1');
  } catch { /* best-effort */ }
}

import type { FeaturedEntry } from '../components/featured-row.ts';

export function resolveFirstRunToolIds<T extends { id: string; category?: string; featured?: { order?: number } }>(
  tools: readonly T[],
  hiddenCats: ReadonlySet<string | undefined>,
  hiddenTools: ReadonlySet<string>,
  maxItems: number,
): { ids: string[]; custom: boolean } | null {
  if (maxItems <= 0) return null;
  const org = orgFeaturedTools();
  if (org.mode === 'none') return null;
  if (org.mode === 'custom' && org.items?.length) {
    const ids = org.items.filter((id) => tools.some((t) => t.id === id && !hiddenCats.has(t.category) && !hiddenTools.has(t.id)));
    return ids.length ? { ids, custom: true } : null;
  }
  const curated = tools
    .filter((t) => t.featured?.order != null && !hiddenCats.has(t.category) && !hiddenTools.has(t.id))
    .sort((a, b) => a.featured!.order! - b.featured!.order!)
    .slice(0, maxItems);
  return curated.length ? { ids: curated.map((t) => t.id), custom: false } : null;
}

export function resolveFirstRunUtilityEntries<T extends { id: string; category?: string }>(
  defaultRefs: readonly string[],
  tools: readonly T[],
  hiddenCats: ReadonlySet<string | undefined>,
  hiddenTools: ReadonlySet<string>,
  viewEntryOf: (ref: string, order: number) => FeaturedEntry | null,
  toolEntryOf: (tool: T, order: number) => FeaturedEntry,
): FeaturedEntry[] | null {
  const org = orgFeaturedUtilities();
  if (org.mode === 'none') return null;
  const refs = org.mode === 'custom' && org.items?.length ? org.items : defaultRefs;
  const out: FeaturedEntry[] = [];
  for (const ref of refs) {
    if (hiddenTools.has(ref)) continue;
    if (ref.startsWith('view:')) {
      const v = viewEntryOf(ref, out.length);
      if (v) out.push(v);
    } else {
      const t = tools.find((x) => x.id === ref);
      if (t && !hiddenCats.has(t.category)) out.push(toolEntryOf(t, out.length));
    }
  }
  return out.length ? out : null;
}

export function _resetOrgFirstExperienceForTests(): void {
  active = null;
  listeners.clear();
  if (typeof document !== 'undefined') {
    document.documentElement.removeAttribute('data-org-theme-locked');
  }
}

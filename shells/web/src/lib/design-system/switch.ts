// SPDX-License-Identifier: MPL-2.0
/**
 * switch.ts - the one place a design-system switch happens (plans/186 section 3.4).
 *
 * A switch is a write to one key followed by the repaint the shell already
 * performs at boot, in an order that matters. It used to be done by hand in two
 * places (the profile view's backup import, the drop route's pack import), each
 * with a slightly different list; both now call this. The steps:
 *
 *   1. the pointer (registry.setActive) and the tokens bridge's caches, INCLUDING
 *      the build-lock verdict that a plain bust keeps on purpose;
 *   2. fonts: the outgoing system's faces leave document.fonts, the incoming
 *      system's are registered, and the vector-export registry is dropped;
 *   3. the instance base follows a HOSTED record (its instance becomes the base,
 *      and leaving a hosted record for one that is not clears it), with the
 *      catalog resync and the installed-tools merge that a base change needs;
 *   4. the chrome paint under its generation token, then the theme so the PWA
 *      colour follows the new background - and the record's own theme when it
 *      declares one;
 *   5. the caches that had no buster before this plan, the visualizer's schemes among them;
 *   6. the `lolly:design-system-changed` event, then a remount for the
 *      stateless views only. A mounted tool is never torn down under someone's
 *      work: the caller is told it needs a reload and shows the banner.
 *
 * Every step is best-effort after the first: a failed repaint must not leave
 * the pointer half-moved, so the pointer goes first and the rest is `catch`ed.
 */
import { tRaw } from '../../i18n.ts';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { DesignSystemRecord, DesignSystemRegistry } from './registry.ts';
import type { WebTokensAPI } from '../../bridge/tokens.ts';
import { registerUserFonts } from '../register-user-fonts.ts';
import { getInstanceBase, setInstanceBase } from '../instance.ts';
import { catalogRefused } from '../catalog-access.ts';
import { applyChromeBrandVars } from '../../brand-vars.ts';
import { applyTheme, currentTheme, hasStoredTheme } from '../../theme.ts';
import { bustLivePalette } from '../live-palette.ts';
import { invalidateVizPalette } from '../viz-palette.ts';
import { invalidateVizSchemes } from '../viz-schemes.ts';
import { bustChipPairs } from '../particles.ts';
import { setSwatches, setSwatchSource, LEADS_SWATCH_SOURCE } from '../../components/color-field.ts';
import { withoutLeadColours } from './leads.ts';
import { colourFieldOptions } from '../colour-role-swatches.ts';

/** Fired on `window` after a switch, before any remount. `detail` is the new record. */
export const DESIGN_SYSTEM_CHANGED_EVENT = 'lolly:design-system-changed';

/** The routes a switch may remount in place: they hold no work of the person's.
 *  Everything else (a tool, batch, projects) is left standing and told. */
export const REMOUNTABLE_ROUTES = new Set(['gallery', 'utilities', 'dashboard', 'profile', 'start', 'catalog']);

export interface SwitchHost extends HostV1 {
  designSystems: DesignSystemRegistry;
  tokens?: WebTokensAPI;
}

export interface SwitchResult {
  record: DesignSystemRecord;
  /** The instance base changed (a hosted record was entered or left). */
  baseChanged: boolean;
  /** The current view holds work and was not remounted; show the reload banner. */
  needsReload: boolean;
  catalogStatus: 'unchanged' | 'current' | 'cached';
}

export interface SwitchOptions {
  /** Outgoing material when an atomic local recovery already moved the pointer. */
  previous?: DesignSystemRecord;
  /** The current route name (parseRoute().name) - decides remount vs banner. */
  route?: string;
  /** Use it in this tab only. The device, its connection and its next start stay as they are. */
  tab?: boolean;
  /** Skip the remount entirely (a caller that will navigate itself). */
  noRemount?: boolean;
  /** Injected for tests: the catalog resync and the installed-tools merge. */
  resync?: (host: SwitchHost) => Promise<void>;
  /** Injected for tests: the base write (IndexedDB-backed in the shell). */
  setBase?: (url: string | null) => Promise<void>;
  /** Removal must retain the outgoing record if its connection cannot change. */
  strictConnection?: boolean;
}

/** The instance a record wants as the base: hosted, or carried by an instance
 *  pack loaded from a file. Ordinary local/file systems want none. */
export function instanceOf(record: DesignSystemRecord): string {
  // An editing copy keeps its instance: leaving a hosted system for one must not
  // disconnect the instance it is going to be sent to.
  return record.source.kind === 'hosted' ? record.source.instance
    : record.source.kind === 'file' ? record.source.instance ?? '' : record.instanceEdit?.instance ?? '';
}

/** Whether one tab can use this system: the connection to an instance is the device's. */
export async function tabMayUse(registry: Pick<DesignSystemRegistry, 'get' | 'active'> | undefined, id: string): Promise<boolean> {
  if (!registry?.active) return false;
  const [wanted, active] = await Promise.all([registry.get(id), registry.active()]).catch(() => [null, null] as const);
  return !!wanted && !!active && instanceOf(wanted) === instanceOf(active);
}

export async function switchDesignSystem(host: SwitchHost, id: string, opts: SwitchOptions = {}): Promise<SwitchResult> {
  const registry = host.designSystems;
  const previous = opts.previous ?? await registry.active();
  if (opts.tab) {
    const wanted = await registry.get(id);
    // The connection to an instance is the device's, so a tab cannot have one of its own.
    if (wanted && instanceOf(wanted) !== instanceOf(previous)) throw new Error(tRaw('This design system comes from a Lolly Work instance, so it can only be used in every tab.'));
  }
  await registry.setActive(id, { tab: !!opts.tab });
  let record = await registry.active();

  // 1. Caches, lock included: whether the ACTIVE material is read-only is a
  //    record fact now, but the build lock memo also has to be re-read because a
  //    pack import may have changed the shipped catalog's flag underneath it.
  host.tokens?.bust({ lock: true });

  // 3. The base follows hosted records, and only them: a base a person set by
  //    hand (the desktop instance sheet) is not this module's to clear.
  const from = instanceOf(previous);
  const to = instanceOf(record);
  let baseChanged = false;
  let catalogStatus: SwitchResult['catalogStatus'] = 'unchanged';
  if (to !== from && (to || from === getInstanceBase())) {
    try {
      await (opts.setBase ?? setInstanceBase)(to || null);
      baseChanged = true;
    } catch (error) {
      if (opts.strictConnection) {
        await registry.setActive(previous.id);
        throw error;
      }
    }
    if (baseChanged) {
      try { await (opts.resync ?? defaultResync)(host); catalogStatus = 'current'; }
      catch { catalogStatus = 'cached'; }
      registry.bust();
      record = await registry.active();
      host.tokens?.bust({ lock: true });
    }
  }

  // Register fonts after the catalogue has followed the connection.
  await registerUserFonts(host as unknown as Parameters<typeof registerUserFonts>[0]).catch(() => { /* faces are cosmetic to a switch */ });

  // 4. Chrome, then theme.
  await applyChromeBrandVars(host as unknown as Parameters<typeof applyChromeBrandVars>[0]).catch(() => { /* cosmetic */ });
  try {
    const theme = record.appearance?.theme;
    // A record's own theme is stored like a choice; without one the theme in force
    // stays, unstored, so the next design system's opening mode can still lead.
    if (typeof document !== 'undefined') applyTheme(theme ?? currentTheme(), false, !opts.tab && (!!theme || hasStoredTheme()));
  } catch { /* no document */ }

  // 5. The session caches nothing else busts.
  bustLivePalette(host);
  invalidateVizPalette();
  invalidateVizSchemes();
  bustChipPairs();
  // The colourway leads a leads-only colour field last read (plans/319) are the
  // outgoing system's. Dropped, so swatchName stops labelling a colour with one
  // of its colourways; a mounted field reads the incoming system's leads on open.
  setSwatchSource(LEADS_SWATCH_SOURCE, null);
  try {
    // A colourway's own colours (plans/319) are a lead's roles, never picker swatches.
    const swatches = (await host.tokens?.colors?.()) ?? [];
    const options = await colourFieldOptions(host, swatches, { wide: true, plain: withoutLeadColours });
    if (options.length) setSwatches(options);
  } catch { /* the built-in palette stands */ }

  // 6. Tell the page, then remount what may be remounted.
  let needsReload = false;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(DESIGN_SYSTEM_CHANGED_EVENT, { detail: record }));
    if (!opts.noRemount) {
      if (opts.route && REMOUNTABLE_ROUTES.has(opts.route)) window.dispatchEvent(new Event('lolly:remount'));
      else if (opts.route) needsReload = true;
    }
  }
  return { record, baseChanged, needsReload, catalogStatus };
}

/** The catalog resync a base change needs: the same pair the instance sheet and
 *  the profile's Leave button run. Dynamic imports keep this module off any
 *  boot path that only wants the event name. */
async function defaultResync(host: SwitchHost): Promise<void> {
  const { syncCatalog, networkStatus } = await import('../../catalog/sync.ts');
  await syncCatalog(host as unknown as Parameters<typeof syncCatalog>[0]);
  const { mergeInstalledToolsIntoIndex } = await import('../installed-tools.ts');
  await mergeInstalledToolsIntoIndex().catch(() => { /* no sideloads */ });
  if (networkStatus.offline) throw new Error('Catalogue refresh is offline');
  if (catalogRefused()) throw new Error('Catalogue refresh needs sign-in');
}

// SPDX-License-Identifier: MPL-2.0
/** First-use guidance can resolve before gallery cards and previews load. */
import { instanceFetch, instancePath } from '../lib/instance.ts';
import { activeDesignSystemRecord } from '../lib/design-system/active.ts';
import { taskVisit } from '../lib/arrival-intent.ts';
import { decideWelcome, isWelcomeDismissed } from '../lib/welcome-gate.ts';
import { viewingAs } from '../org/view-as.ts';
import { isWorkspaceTemplateRef, listWorkspaceTemplates, workspaceCompany, workspaceCompanySettled, workspaceGoverned, workspaceTemplateOf } from '../lib/workspace-templates.ts';
import type { AssetRef } from '@lolly-tools/core/host-v1';
// The welcome is first content on a new public visit; fetch its code and CSS with boot.
import * as welcome from '../components/welcome-dialog.ts';
import { adoptWelcomeHero, closeWelcomeHero, showWelcomeHero, welcomeHeroClosed, welcomeHeroHolding, welcomeHeroOpen, type WelcomeAudience } from '../components/welcome-hero.ts';
import { adoptOrgWelcomeCard, closeOrgWelcomeCard, orgWelcomeCardOpen, showOrgWelcomeCard } from '../components/org-welcome-card.ts';
import { isOrgWelcomeDismissed, orgWelcomeNotice } from '../lib/org-first-experience.ts';
import { ackPrivacyNotice, connectedWorkspace } from './privacy-notice.ts';
import { currentAccountScope } from '../lib/account-scope.ts';
import type { GalleryHost } from './gallery.ts';
import type { PickerHost } from './picker.ts';
import type { OneColourHost } from '../lib/design-system/one-colour.ts';
import { LOLLY_DEMO_TOKENS_ID, LOLLY_STARTER_TOKENS_ID } from '../lib/lolly-own-pack.ts';

/**
 * Whether a connected workspace published a template this person can start from. Such a
 * person (a partner, say) already has their welcome: the home shelf of those templates,
 * so "Make it yours" would only stand between them and the shelf. Exported for tests.
 */
export function hasPublishedTemplates(assets: ReadonlyArray<Partial<AssetRef>> | undefined): boolean {
  return (assets ?? []).some((asset) => {
    const tpl = workspaceTemplateOf(asset as AssetRef);
    if (tpl) return !tpl.retired;
    // A Share with rules file the workspace published is on the shelf the same way.
    const meta = (asset.meta ?? {}) as Record<string, unknown>;
    return (asset.type as string) === 'rules-tool' && isWorkspaceTemplateRef(asset.id)
      && typeof meta.toolId === 'string' && !!meta.toolId && meta.retired !== true;
  });
}

/** Whether the workspace gives this person a company with details. Exported for tests. */
export function hasCompany(): boolean {
  const c = workspaceCompany();
  return !!c && (c.revision ?? 0) > 0;
}

/** Whether this gallery visit is due the welcome. Exported for tests. */
export async function galleryNeedsWelcome(host: GalleryHost, isCurrent: () => boolean): Promise<boolean> {
  return (await galleryWelcomeAudience(host, isCurrent)) !== null;
}

/**
 * The greeting a shipped design system gets, by its tokens asset id: 'blank' on the
 * placeholder brand an unbranded install (Lolly Start) runs on, 'demo' on Lolly Demo,
 * and none on any other pack (plan 384, D1 a). "Make it yours" with Lolly's five
 * swatches belongs to Lolly's own two: a brand pack is someone's already. Exported
 * for tests.
 */
export function welcomeAudienceForTokens(tokensId: string | null | undefined): WelcomeAudience | null {
  if (tokensId === LOLLY_STARTER_TOKENS_ID) return 'blank';
  if (tokensId === LOLLY_DEMO_TOKENS_ID) return 'demo';
  return null;
}

/**
 * Who this gallery visit's welcome is for, or null when none is due: 'demo' on
 * Lolly Demo (lolly.tools), 'blank' on an install still on the placeholder brand
 * (Lolly Start), and nothing on any other shipped pack. Exported for tests.
 */
export async function galleryWelcomeAudience(host: GalleryHost, isCurrent: () => boolean): Promise<WelcomeAudience | null> {
  const due = await welcomeDue(host, isCurrent);
  return due === false ? null : due;
}

async function welcomeDue(host: GalleryHost, isCurrent: () => boolean): Promise<WelcomeAudience | false> {
  try {
    if (taskVisit() || currentAccountScope().kind === 'guest') return false;
    if (orgWelcomeNotice().mode === 'none') return false;
    if (await host.tokens?.isLocked?.()) return false;
    // Someone the workspace puts in a company opens on its shelf, which their company
    // card leads, even before anything is published to them (plans/82 M3). A first
    // visit decides before the instance has said who they are, so wait for that
    // answer (bounded) instead of offering the welcome a company does not need.
    await workspaceCompanySettled();
    if (hasCompany()) return false;
    if ((await listWorkspaceTemplates(host)).some((tpl) => !tpl.retired)) return false;
    const record = await activeDesignSystemRecord(host);
    const source = record?.source.kind ?? null;
    if (source) {
      if (source !== 'shipped') return false;
      // A workspace member's first visit has not synced what is published to them
      // yet, so ask the served index once. Offline, or with nothing published, the
      // welcome stays. A plain build has no workspace and never makes this read.
      if (workspaceGoverned() && isCurrent()) {
        const response = await instanceFetch(instancePath('/catalog/assets/index.json?paged=1')).catch(() => null);
        if (response?.ok && hasPublishedTemplates(((await response.json()) as { assets?: Array<Partial<AssetRef>> }).assets)) return false;
      }
      return welcomeAudienceForTokens(record?.headId) ?? false;
    }
    let tokensId = (await host.assets._findMetaByType('tokens'))?.id;
    if (tokensId === undefined && isCurrent()) {
      const response = await instanceFetch(instancePath('/catalog/assets/index.json?paged=1'));
      if (response.ok) {
        const index = await response.json() as { assets?: Array<Partial<AssetRef>> };
        // The same read answers for templates this device has not synced yet.
        if (hasPublishedTemplates(index.assets)) return false;
        tokensId = index.assets?.find(asset => asset.type === 'tokens')?.id;
      }
    }
    return tokensId === LOLLY_STARTER_TOKENS_ID ? 'blank' : false;
  } catch { return false; }
}

/**
 * Open the greeting. The card links to "What we store", so settling the welcome answers
 * the gallery's privacy strip too. A route change settles neither, and a connected
 * workspace keeps the strip, whose sentence says what that workspace holds.
 */
function openGreeting(root: HTMLElement | null, audience: WelcomeAudience, host: GalleryHost & PickerHost): Promise<unknown> {
  const closed = showWelcomeHero(root, { audience, profileApi: host.profile, uploadHost: host, brandHost: brandHostOf(host) });
  void closed.then(() => { if (isWelcomeDismissed() && !connectedWorkspace()) ackPrivacyNotice(); });
  return closed;
}

/** The host a colour chosen on the greeting installs through, when this shell has a design system registry. */
function brandHostOf(host: object): OneColourHost | undefined {
  return isBrandHost(host) ? host : undefined;
}
function isBrandHost(host: object): host is OneColourHost {
  return 'designSystems' in host && !!host.designSystems && 'tokens' in host && !!host.tokens;
}

/**
 * Who the last greeting was for, so a later visit that has not settled the welcome can
 * put the card in the gallery's first paint. On such a visit the gallery paints from
 * its cached index before the decision can answer, and a card added after that pushes
 * the whole gallery down. The decision still runs and takes the card away if it is no
 * longer due. Exported for tests.
 */
export const WELCOME_AUDIENCE_KEY = 'lolly-welcome-audience';

function rememberAudience(audience: WelcomeAudience | null): void {
  try {
    if (audience) localStorage.setItem(WELCOME_AUDIENCE_KEY, audience);
    else localStorage.removeItem(WELCOME_AUDIENCE_KEY);
  } catch { /* storage off: the card waits for the decision */ }
}

function rememberedAudience(): WelcomeAudience | null {
  try {
    const audience = localStorage.getItem(WELCOME_AUDIENCE_KEY);
    return audience === 'demo' || audience === 'blank' ? audience : null;
  } catch { return null; }
}

/**
 * Put the greeting in a gallery that is mounting, in the same task as the gallery's
 * markup, so the card is in its first paint. A card the decision already opened (a
 * first visit, where the decision usually comes before the gallery) moves in; failing
 * that, a visit after one that showed the greeting opens it from the remembered
 * audience. Neither waits for anything, so neither can move the gallery later.
 */
export interface GalleryWelcomePlaceOpts {
  classic?: boolean;
  /** Non-empty when on a filtered/utility view such as #/u (direct utility link). */
  only?: string;
  /** True when a higher-precedence direct task (e.g., ?tool= or ?history=) is open. */
  hasDirectTask?: boolean;
  /** True when the returning visitor already has authorised saved work for this scope. */
  hasAuthorisedWork?: boolean;
}

export function placeGalleryWelcome(root: HTMLElement | null, host: GalleryHost & PickerHost, opts: GalleryWelcomePlaceOpts = {}): void {
  try {
    if (taskVisit() || currentAccountScope().kind === 'guest' || opts.only || opts.hasDirectTask) return;
    if (orgWelcomeCardOpen()) { adoptOrgWelcomeCard(root); return; }
    const orgNotice = orgWelcomeNotice();
    if (orgNotice.mode === 'none') return;
    if (orgNotice.mode === 'custom') {
      if (!root || viewingAs() || isOrgWelcomeDismissed()) return;
      void showOrgWelcomeCard(root, orgNotice);
      return;
    }
    if (opts.hasAuthorisedWork) return;
    if (welcomeHeroOpen()) { adoptWelcomeHero(root); return; }
    if (!root || opts.classic || viewingAs() || isWelcomeDismissed()) return;
    const audience = rememberedAudience();
    if (!audience) return;
    void openGreeting(root, audience, host);
  } catch { /* keep the rest of the gallery usable if greeting creation fails */ }
}

type WelcomeModule = typeof welcome;
type WelcomeStep =
  | { unbranded: false }
  | { unbranded: true; welcome: WelcomeModule; closed: Promise<unknown> | null; inPlace: boolean };

/**
 * Keep maintenance behind the welcome decision and preserve route teardown. The
 * welcome is the greeting in place at the top of the gallery (`root`); the dialog
 * it replaced opens instead with `classic` (#/?welcome=classic), or when there is
 * no gallery to greet in.
 */
export function galleryWelcomeStep(
  host: GalleryHost & PickerHost, isCurrent: () => boolean, force = false,
  opts: GalleryWelcomePlaceOpts & { root?: () => HTMLElement | null } = {},
): Promise<WelcomeStep | null> {
  return decideWelcome(async (): Promise<WelcomeStep | null> => {
    // Viewing as a partner or arriving on a task / invited guest visit: no welcome, and nothing recorded.
    if (taskVisit() || viewingAs() || currentAccountScope().kind === 'guest') return { unbranded: false };
    // Direct utility link or deep-linked tool dialog: keep any welcome out of the way unless forced.
    if (!force && (opts.only || opts.hasDirectTask)) {
      closeOrgWelcomeCard();
      closeWelcomeHero();
      return { unbranded: false };
    }
    // Always evaluate managed Work first-experience policy BEFORE suppressing generic
    // onboarding for returning visitors, so an organisation's custom notice is never bypassed.
    const orgNotice = orgWelcomeNotice();
    if (orgNotice.mode === 'none') {
      rememberAudience(null);
      closeOrgWelcomeCard();
      closeWelcomeHero();
      return { unbranded: false };
    }
    if (orgNotice.mode === 'custom') {
      rememberAudience(null);
      closeWelcomeHero();
      const due = force || !isOrgWelcomeDismissed();
      if (!due) return { unbranded: false };
      const root = opts.root?.() ?? document.querySelector<HTMLElement>('.gallery');
      const closed = showOrgWelcomeCard(root, orgNotice);
      return { unbranded: true, welcome, closed, inPlace: true };
    }
    closeOrgWelcomeCard();
    if (!force && opts.hasAuthorisedWork) {
      closeWelcomeHero();
      return { unbranded: false };
    }
    const audience = await galleryWelcomeAudience(host, isCurrent);
    if (!audience) {
      // Not due (any more): a card opened from the last visit's answer goes, unsettled.
      // A card the person has just chosen a colour on stays: the choice is why the
      // welcome is no longer due, and the card holds Undo.
      rememberAudience(null);
      // While that card is up the visit is still a welcome visit: the gallery's banner waits.
      if (welcomeHeroHolding()) return { unbranded: true, welcome, closed: welcomeHeroClosed(), inPlace: true };
      closeWelcomeHero();
      return { unbranded: false };
    }
    if (!isCurrent()) return null;
    const due = force || !welcome.isWelcomeDismissed();
    // Every caller agrees on the form: the address says when the classic dialog is
    // asked for. The greeting goes at the top of the gallery; when main.ts asks before
    // the gallery has mounted, the card waits out of the page and the gallery's own
    // mount places it (placeGalleryWelcome), so it never shows in the loading view.
    const classic = opts.classic ?? /[?&]welcome=classic(?:&|$)/.test(globalThis.location?.hash ?? '');
    if (!due) return { unbranded: true, welcome, closed: null, inPlace: !classic };
    if (!classic) {
      rememberAudience(audience);
      const root = opts.root?.() ?? document.querySelector<HTMLElement>('.gallery');
      const closed = openGreeting(root, audience, host);
      return { unbranded: true, welcome, closed, inPlace: true };
    }
    return { unbranded: true, welcome, closed: welcome.showWelcomeDialog(host.profile, host), inPlace: false };
  }, force);
}

/** Keep the initial greeting and the later brand check on the same welcome policy. */
export async function runGalleryWelcome(
  root: HTMLElement | null,
  host: GalleryHost & PickerHost,
  opts: Omit<GalleryWelcomePlaceOpts, 'classic'> & {
    deepLink: URLSearchParams;
    revealFirstRunBanner: () => void;
    resumePreviews: () => void;
  },
): Promise<void> {
  const { deepLink, revealFirstRunBanner, resumePreviews, ...visit } = opts;
  const context = { ...visit, classic: deepLink.get('welcome') === 'classic' };
  placeGalleryWelcome(root, host, context);
  const step = await galleryWelcomeStep(host, () => !!root?.isConnected, deepLink.has('welcome'), { ...context, root: () => root });
  if (!step || !root?.isConnected) return;

  // The inline greeting lets previews run. A modal keeps them paused until dismissal.
  if (step.unbranded && step.closed) {
    if (step.inPlace) resumePreviews();
    await step.closed;
    return;
  }
  revealFirstRunBanner();
}

/** Resolve the decision once brand assets arrive, without waiting for dismissal. */
export async function showGalleryWelcome(host: GalleryHost & PickerHost, isCurrent: () => boolean): Promise<void> {
  await galleryWelcomeStep(host, isCurrent);
}

// SPDX-License-Identifier: MPL-2.0
/**
 * Module-level declarations of profile.ts that its feature modules use: the types,
 * constants and pure helpers that used to sit above mountProfile(). Moved here verbatim so
 * no feature module has to import the orchestrator file.
 *
 * The profile (settings) view: your details, the preference cards, storage and the offline manager.
 */
import type { AssetRef, AssetsAPI, HostV1, Profile, ProfileAPI } from '@lolly-tools/core/host-v1';
import { prefersReducedMotion } from '../../lib/a11y-prefs.ts';
import { isIosAppStoreShell, isTauriShell } from '../../lib/instance-choice.ts';
import { t } from '../../i18n.ts';
import type { ModalHandle } from '../../components/modal.ts';
import { showImportDialog as showSharedImportDialog, type ImportDialogOpts } from '../../components/import-dialog.ts';
import { helpTip } from '../../components/help-tip.ts';
import { escape } from '../../utils.ts';
import { icon } from '../../lib/icons.ts';
import type { SessionEntry } from '../profile-storage-model.ts';
import type { RevisionHistoryAPI } from '../../bridge/revision-history.ts';

/** The slice of the tool-previews cache this view reads. */
export interface PreviewsSlice {
  list(): Promise<Array<{ thumb?: string | null }>>;
  size?(): Promise<number>;
  clear(): Promise<unknown>;
}

export interface IdentityInfo { provider?: string; email?: string }
export interface IdentityStatus {
  enrolled?: boolean;
  identity?: IdentityInfo;
  notBefore?: string;
  notAfter?: string;
  expired?: boolean;
  managed?: boolean;
  revoked?: boolean;
  statusUnavailable?: boolean;
}
export interface IdentityAPI {
  status(): Promise<IdentityStatus>;
  enroll(provider: string, opts?: { days?: number; email?: string }): Promise<IdentityStatus>;
  forget(): Promise<unknown>;
  revoke?(): Promise<unknown>;
  completeEnrollment(token: string): Promise<IdentityStatus>;
}

export interface CaHealth { ok?: boolean; devProvider?: boolean; issuerMode?: string; defaultLifetimeSeconds?: number; maxLifetimeSeconds?: number; configured?: { github?: boolean; google?: boolean; suse?: boolean; email?: boolean } }

/**
 * The web bridge as this view drives it: HostV1 plus the host-UI-only surface
 * that isn't part of the tool-facing contract. `identity`/`previews` are the
 * concrete web-only APIs (WebHost declares them). The profile setter, the
 * user-asset helpers and `state.sizes` live on the web bridge at runtime but
 * aren't in the shared HostV1 types, so they're modelled as optional here (and
 * asserted present at the call sites, which only ever run in the web shell - 
 * this keeps main.ts's `mountProfile(view, WebHost)` call type-correct).
 */
export interface ProfileHost extends HostV1 {
  profile: ProfileAPI & {
    set?(profile: Profile): Promise<void>;
    bust?(): void;
  };
  assets: AssetsAPI & {
    _deleteUserAsset?(id: string): Promise<unknown>;
    _listUserAssets?(): Promise<AssetRef[]>;
    _uploadUserAsset?(record: Record<string, unknown>): Promise<void>;
    _blobCacheSize?(): Promise<number>;
    _userAssetsSize?(): Promise<number>;
  };
  state: {
    save(slot: string, data: object): Promise<void>;
    load(slot: string): Promise<object | null>;
    list(): Promise<SessionEntry[]>;
    delete(slot: string): Promise<void>;
    sizes?(): Promise<Record<string, number>>;
    /** Version history, where the state bridge keeps one (plan 277 P4). */
    history?: Pick<RevisionHistoryAPI, 'usage' | 'pruneAutomatic'>;
  };
  identity: IdentityAPI;
  previews: PreviewsSlice;
}

// Friendly labels for the raw profile field keys.
export const FIELD_LABELS: Record<string, string> = {
  firstname: 'First name', lastname: 'Last name', email: 'Email',
  phone: 'Phone', city: 'City', country: 'Country',
};

// Per-field input semantics - the right keyboard on mobile, native validation
// and autofill where it helps. Anything not listed falls back to a plain text
// input (autocomplete off, as before).
export const FIELD_ATTRS: Record<string, Record<string, string>> = {
  firstname: { type: 'text', autocomplete: 'given-name' },
  lastname:  { type: 'text', autocomplete: 'family-name' },
  email:     { type: 'email', inputmode: 'email', autocomplete: 'email' },
  phone:     { type: 'tel', autocomplete: 'tel' },
};
export const fieldAttrs = (f: string): string => {
  const a = FIELD_ATTRS[f] ?? { type: 'text', autocomplete: 'off' };
  return Object.entries(a).map(([k, v]) => `${k}="${escape(v)}"`).join(' ');
};

// The headshot lives in the user-assets store under one fixed id (so a new one
// overwrites the old and it only ever occupies a single slot), and is kept out
// of the "My images" library list.
export const HEADSHOT_ID = 'user/headshot';

// The default headshot when the user hasn't set one: the app mark (a vector), so
// a blank profile still reads as a real avatar. Shown as a placeholder only - the
// slot stays "empty" (Upload prompt, no Remove) until a real headshot is saved.
export const DEFAULT_HEADSHOT = '/icon.svg';

// The Storage manager's own ad-hoc mountModal dialogs (clear/hoard/keep-active/import
// gates + the user-image lightbox) - tracked here, mirroring confirm-dialog.ts's
// openDialogs, so mountProfile's _cleanup can close them on a view swap. A real
// <dialog> sits in the top layer, so an orphan left open would block the next view
// (unlike the body-level overlay divs these replaced).
export const openProfileModals = new Set<ModalHandle<any>>();

// Live "export and render everything" progress toasts. They're body-level like the
// dialogs above, so mountProfile's _cleanup drains them too - matching the Projects
// view, which has always torn its batch-export toasts down on navigate-away.
export const openProfileToasts = new Set<HTMLElement>();

// Randomised word the user must type to confirm the irreversible "clear all my
// data" action - a deliberate speed-bump against an accidental wipe.
export const CLEAR_CONFIRM_WORDS = ['lolly', 'open', 'free', 'privacy', 'choice', 'thank you', 'security', 'goodbye'];

// Playful word the user types to confirm the (heavy but SAFE) "export everything AND
// render it all" action. A speed-bump for a big job - potentially many renders + a large
// download - but the mood is celebratory data-ownership, NOT the sombre clear-data gate,
// so the two word pools never overlap. Kept short + lowercase for easy typing.
export const HOARD_CONFIRM_WORDS = ['hoard', 'mine', 'stash', 'vault', 'archive', 'homeward', 'liberate', 'agency', 'to the drive', 'own it', 'my data', 'keep it all'];

// Chevron for a nested fold inside a card: a group, a row, the sync choices and the
// feature-flag clusters (rotates 90° when open via CSS). The cards themselves are the
// collapsible section card (parts/disclosure.css), whose head draws its own caret.
// Path data lives in lib/icons.ts as 'chevronRight' - was a <polyline>, same shape as
// the (deduped) <path> chevrons in gallery.ts/projects.ts (component-audit rec 5).
export const COLLAPSE_CHEV = icon('chevronRight', { size: 16, strokeWidth: 2.5, className: 'profile-collapse-chev section-card-chev' });
// Shield-with-check - the same glyph the gallery's green Verify button uses (deduped
// against footer-nav.ts's identical NAV_ICONS.shield as 'shieldCheck').
export const VERIFY_SHIELD = icon('shieldCheck', { size: 18 });
// Jump to the Verify view - styled to match the gallery's green Verify button.
// A function (not a module const) so t() runs at render time, after the catalog loads.
export const verifyLink = (): string => `<a href="#/verify" class="btn identity-verify-link" aria-label="${escape(t('Verify Content Credentials - check any file on-device'))}">${VERIFY_SHIELD}<span>${t('Verify a file')}</span></a>`;

// The settings-view section index - one entry per card, in page order. Drives the
// left nav rail, the scroll-spy active state, and the search filter. `id` MUST match
// the `id` on the corresponding `.profile-card`/`<details>` in the render below
// (pinned by profile-nav.test.ts); `keywords` are extra (untranslated) search terms
// so a query hits a section even when its label doesn't literally contain the word
// (e.g. "dark" → Appearance). The label is passed through t() at render time;
// keywords stay as an English aid.
// EXPORTED for the spotlight settings provider (lib/search/providers/settings.ts,
// plans/99 section 2b - settings findability is first-class): every entry becomes a
// search hit deep-linking to #/profile?focus=<id>, which the handler below
// honours for ANY section here, not just the collapsibles.
export interface ProfileNavSection {
  id: string;
  icon: Parameters<typeof icon>[0];
  label: string;
  keywords: string;
}
// Order is the page order, top to bottom (plans/163 section 4.2): what goes into
// your files first (your details, then the credentials that sign them), then how
// the app dresses for you, then where your work goes, then the data and app
// plumbing. "Lolly instance" is read-only info on the web, so it sits last.
export const NAV_SECTIONS: ReadonlyArray<ProfileNavSection> = [
  { id: 'details-section', icon: 'user', label: 'Your details', keywords: 'name email headshot photo avatar personal' },
  { id: 'identity-section', icon: 'credentialShield', label: 'Content Credentials', keywords: 'c2pa credentials provenance verify signing identity certificate' },
  // The design systems on this device (plans/186 section 5) - what every tool
  // renders with, so it sits with "how the app dresses" rather than the plumbing.
  { id: 'design-systems-section', icon: 'tokens', label: 'Design systems', keywords: 'design system brand tokens colours fonts logos switch hosted instance' },
  { id: 'appearance-section', icon: 'palette', label: 'Appearance', keywords: 'theme dark light mode colour color colourway colorway sound look' },
  // The set new work starts from (plans/252). Beside Appearance because both are
  // "what my things look like", but its own card: this one reaches the documents
  // and the exports, not the app chrome.
  { id: 'emoji-pref-section', icon: 'smile', label: 'Emoji', keywords: 'emoji set pack twemoji openmoji noto glyph artwork palette treatment mono duotone skin tones flags' },
  { id: 'a11y-section', icon: 'eye', label: 'Accessibility', keywords: 'motion contrast large text previews comfort a11y reduce sound mute focus music neurospicy atmosphere' },
  // Sync across devices lives INSIDE this card (its own titled sub-block), so its
  // search keywords ride here - a query for "passphrase" or "icloud" must still land.
  { id: 'connections-section', icon: 'upload', label: 'Connected services', keywords: 'connect send drive dropbox onedrive s3 bucket nextcloud webdav providers oauth sync devices continuity snapshot backup cloud icloud across phone desktop passphrase encrypt' },
  // Plan 288: which sites Lolly may contact without asking (Sandbox demos, web page
  // boxes in Design). After the services you connect, because both say who Lolly talks to.
  { id: 'trusted-sites-section', icon: 'shieldCheck', label: 'Trusted sites', keywords: 'trusted sites domains allow block web pages iframe embed sandbox fetch inline network privacy organisation policy' },
  { id: 'renders-section', icon: 'image', label: 'Your renders', keywords: 'renders downloads library save copy export tag auto-save' },
  { id: 'storage-section', icon: 'package', label: 'Storage', keywords: 'storage data space sessions images clear export delete' },
  { id: 'offline-section', icon: 'download', label: 'Available offline', keywords: 'offline download pwa install cache built-in device ai npu 0 mb apple intelligence aicore webgpu' },
  // The rail and search omit this alongside its form outside Tauri.
  { id: 'hotfolder-section', icon: 'download', label: 'Hot folder', keywords: 'hot folder watch auto import ingest desktop drop directory' },
  { id: 'activity-section', icon: 'history', label: 'Your activity', keywords: 'activity usage metrics stats history recent' },
  { id: 'feature-flags-section', icon: 'flask', label: 'Feature flags', keywords: 'features experimental beta jelly neurospicy flags toggles' },
  // A member of an instance finds "Sign out", who is signed in and the Inbox in this card,
  // so searching for those words opens the card.
  { id: 'instance-section', icon: 'globe', label: 'Lolly instance', keywords: 'instance server source tools catalogue connect disconnect sign out log out logout account switch signed in workspace inbox messages notifications' },
];

/** Match navigation and search to the sections available in this shell. */
export function visibleProfileSections(hasWorkspace = false): ReadonlyArray<ProfileNavSection> {
  const ios = isIosAppStoreShell();
  return NAV_SECTIONS
    .filter(s => (s.id !== 'hotfolder-section' || (isTauriShell() && !ios)) && (s.id !== 'instance-section' || !ios))
    .map(s => {
      if (ios && s.id === 'feature-flags-section') return { ...s, label: 'Interface preferences' };
      return hasWorkspace && s.id === 'instance-section' ? { ...s, label: 'Workspace' } : s;
    });
}

// One collapsed card header: the section title and a short right-aligned value
// preview (plans/163 section 4.1), in the collapsible section card's head
// (parts/disclosure.css), which draws the caret. The value is what turns a page
// of folded cards into a dashboard - sections whose numbers need a lazy load
// render it empty and fill it in through setSummary() when that load returns, so
// nothing here waits on first paint.
export const summaryRow = (id: string, title: string, value = ''): string =>
  `<summary class="profile-collapse-summary section-card-summary"><h2 class="section-card-title">${title}</h2><span class="profile-summary-value section-card-value" data-summary="${id}">${value}</span></summary>`;

// One group header inside the Connected services card (Cloud storage, Posting,
// Design apps, Sync across devices): the same title, value and chevron as
// summaryRow, one heading level down, plus (for a service group) the marks of
// the services inside, shown while it is folded. views/profile-connections.ts
// builds the service groups; the shell wraps the lazily mounted #sync-body in
// the last one.
export const groupSummaryRow = (title: string, value = '', marks = ''): string =>
  `<summary class="profile-group-sum"><h3 class="profile-group-title">${title}</h3>${marks ? `<span class="profile-group-marks" aria-hidden="true">${marks}</span>` : ''}<span class="profile-group-value" data-group-value>${value}</span>${COLLAPSE_CHEV}</summary>`;

// One row of a group's list: its mark, its name, then a tag or a value, and the
// chevron. The caller builds the body. `lead` and `trail` are markup; `name` is
// already escaped or t() output.
export const rowSummaryRow = (lead: string, name: string, trail = ''): string =>
  `<summary class="profile-row-sum">${lead}<span class="profile-row-name">${name}</span>${trail}${COLLAPSE_CHEV}</summary>`;

// Stand-in for a lazy section's body until its load returns. A plain static bar,
// deliberately never animated: a shimmer would be one more thing to switch off
// under Reduce motion, and the word "Loading…" told the reader nothing.
export const skeletonRow = (): string =>
  `<div class="profile-skeleton" role="status" aria-label="${escape(t('Loading'))}"></div>`;

// A small "i" badge with a hover/focus tooltip - used beside storage headings.
// Was a bespoke .info-dot/.info-tip pair; now the shared help-tip button
// (component audit rec 13), wrapped in its own positioning host so the pop
// anchors to the badge rather than stretching to match a page-width row - 
// `.help-tip-host`'s default (`left:0;right:0`, sized to the host) assumes a
// wide host like a sidebar `.input-row`, so the pop gets an inline auto-width
// override here (same recipe as tool.css's `.block-control > .help-tip-pop`)
// to keep it exactly the compact, left-anchored badge tooltip it always was.
export const infoDot = (text: string): string => {
  const tip = helpTip(text);
  const pop = tip.pop.replace(
    'class="help-tip-pop"',
    'class="help-tip-pop" style="right:auto;width:max-content;min-width:140px;max-width:230px"',
  );
  return `<span class="help-tip-host" style="display:inline-flex;vertical-align:middle">${tip.button}${pop}</span>`;
};

// Briefly rings a #/profile?focus=<id> deep-link target (see the handler in
// mountProfile) so the link visibly delivers, not just scrolls. Full motion: two
// pulses of a soft ring (`.is-focus-pulse`, profile.css). Reduced motion: the ring
// holds static, then fades out via a plain box-shadow transition - a colour
// change only, never movement.
export function pulseHighlight(el: HTMLElement): void {
  el.classList.add('is-focus-pulse');
  if (prefersReducedMotion()) {
    setTimeout(() => {
      el.classList.add('is-focus-pulse-out');
      setTimeout(() => el.classList.remove('is-focus-pulse', 'is-focus-pulse-out'), 650);
    }, 900);
  } else {
    setTimeout(() => el.classList.remove('is-focus-pulse'), 2400);
  }
}


export function clearIdbStores(storeNames: string[]) {
  return new Promise<void>((res, rej) => {
    const req = indexedDB.open('lolly');
    req.onerror = rej;
    req.onsuccess = e => {
      const db = (e.target as IDBOpenDBRequest).result;
      const tx = db.transaction(storeNames.filter(n => [...db.objectStoreNames].includes(n)), 'readwrite');
      tx.oncomplete = () => { db.close(); res(); };
      tx.onerror    = rej;
      storeNames.forEach(n => {
        if ([...db.objectStoreNames].includes(n)) tx.objectStore(n).clear();
      });
    };
  });
}

export type { ImportDialogOpts } from '../../components/import-dialog.ts';

/** The import dialog (components/import-dialog.ts), closed with this view's other
 *  dialogs when the view is swapped out. */
export function showImportDialog(
  onConfirm: (input: { passphrase: string }) => Promise<void>,
  opts: ImportDialogOpts = {},
): Promise<boolean> {
  return showSharedImportDialog(onConfirm, opts, openProfileModals);
}

// Store the cropped square WebP in the user-assets store (one fixed id, so it
// overwrites) and record the resulting AssetRef on the profile (sans the volatile
// object URL - consumers re-resolve by id). A fresh version each time avoids the
// bridge's id:format:version object-URL cache masking the new image.
export async function saveHeadshot(host: ProfileHost, blob: Blob, opts: { vector?: boolean } = {}): Promise<AssetRef> {
  const record = opts.vector
    ? {
        id: HEADSHOT_ID, type: 'vector', format: 'svg', blob,
        version: String(Date.now()), meta: { name: 'headshot.svg', tags: ['headshot'] },
      }
    : {
        id: HEADSHOT_ID, type: 'raster', format: 'webp', blob,
        width: 512, height: 512, version: String(Date.now()),
        meta: { name: 'headshot.webp', tags: ['headshot'] },
      };
  await host.assets._uploadUserAsset!(record);
  const ref = await host.assets.get(HEADSHOT_ID);
  const { source, id, type, format, version, width, height, meta } = ref;
  const current = await host.profile.get();
  await host.profile.set!({ ...current, headshot: { source, id, type, format, version, width, height, meta } as AssetRef });
  return ref;
}

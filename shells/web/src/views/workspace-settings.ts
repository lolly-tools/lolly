// SPDX-License-Identifier: MPL-2.0
/**
 * Settings, Workspace tab: connect to a workspace, or see the one this app is
 * connected to.
 *
 * A first-time tester with an address in hand opened every card in Preferences and
 * never found where to type the address (2026-12-30): connecting was a "Change" button
 * inside the last card, and the iPhone app left the card out. So the address field is
 * on the page itself, one tap from Settings, in every shell.
 *
 * Not connected: the field and one button. In the apps the button opens the connect
 * sheet (components/instance-sheet.ts) with the check already running; in a browser,
 * which cannot repoint its own address, it opens the workspace there.
 * Connected: the workspace, who is signed in, and what they can do.
 *
 * views/profile.ts hands the route over ({@link isWorkspaceRoute}), so the view keeps
 * the `profile` route's place in navigation and the older `focus=instance-section`
 * links open here.
 */
import '../styles/parts/workspace-settings.css';
import { t, tRaw } from '../i18n.ts';
import { announce } from '../a11y.ts';
import { escape as escapeText } from '../utils.ts';
import { icon } from '../lib/icons.ts';
import { settingsNavHtml, wireSettingsNav } from '../components/settings-nav.ts';
import { backHomeHtml, mountBackPill } from '../components/back-pill.ts';
import { mountHomeFab } from '../components/home-fab.ts';
import { attachLangMenu, langFabHtml } from '../components/lang-menu.ts';
import { confirmDialog, closeConfirmDialogs } from '../components/confirm-dialog.ts';
import { exportLocalBackup, openInstanceSheet } from '../components/instance-sheet.ts';
import { syncCatalog } from '../catalog/sync.ts';
import { addressProblemText, connectTrustWarning } from '../lib/connect-trust.ts';
import { getInstanceBase, suspendedInstanceBase, toolsAreBundled } from '../lib/instance.ts';
import { extractWorkspaceInviteInput, workspaceAppUrl } from '../lib/instance-probe.ts';
import { isTauriShell } from '../lib/instance-choice.ts';
import { mountProfileSections } from '../lib/profile-sections.ts';
import { flushAddressWrites } from '../lib/url-state.ts';
import { notInThisApp, rememberedOfferedTools, workspaceToolUrl, type OfferedTool } from '../lib/workspace-tools.ts';
import { orgAdminHref, orgMemberSignedIn, orgProfileAccount, signOutEverywhereFromSettings, signOutOfInstance } from '../org/index.ts';
import type { ProfileAccount } from './profile/context.ts';
import type { ProfileHost } from './profile/shared.ts';

/** Everything the panel shows, read once per mount and passed in by tests. */
export interface WorkspacePanelState {
  account: ProfileAccount | null;
  adminHref: string | null;
  /** The address the app is connected to; '' for its own content, as in every browser. */
  instanceBase: string;
  /** The apps: they can be pointed at another workspace. */
  canChangeInstance: boolean;
  signOut: (() => Promise<boolean>) | null;
  /** Sign out on every device: 'ok', 'stayed' (kept the recovery copies) or the sentence to show. */
  signOutEverywhere: (() => Promise<string>) | null;
  /** Fills the address field: a link's `address`, or a workspace set aside at start. */
  address: string;
  /** Workspace tools this app does not hold (iOS). */
  elsewhere: OfferedTool[];
}

/** Whether a Settings route's params name this tab, by its own name or the retired card's. */
export function isWorkspaceRoute(params: string): boolean {
  const query = new URLSearchParams(params);
  if (query.get('check') === 'updates') return false; // an older app menu's "Check for updates"
  return query.get('focus') === 'instance-section' || (query.get('tab') === 'workspace' && !query.get('focus'));
}

/** "Signed in as Sam (sam@work.com)", or the plain form when the instance knows no name. */
export function signedInAs(member: { email: string; name: string }): string {
  if (member.name && member.email) return t('Signed in as {name} ({email})', { name: member.name, email: member.email });
  return member.email || member.name ? t('Signed in as {email}', { email: member.email || member.name }) : '';
}

/** The label of the Inbox button: the count when messages wait. */
export function inboxLabel(count: number): string {
  return count > 0 ? t('Inbox ({n})', { n: count }) : t('Inbox');
}

const hostOf = (base: string): string => { try { return new URL(base).host; } catch { return base; } };

function connectHtml(state: WorkspacePanelState): string {
  return `
    <section class="workspace-panel" id="instance-section" aria-labelledby="workspace-title">
      <h2 class="workspace-title" id="workspace-title">${t('Connect to your workspace')}</h2>
      <p class="workspace-lead">${t('Sign in to open shared projects, files and your organisation’s design system.')}</p>
      <form class="workspace-connect" id="workspace-connect" novalidate>
        <label class="workspace-label" for="workspace-address">${t('Workspace address')}</label>
        <div class="workspace-connect-row">
          <input type="text" class="field-input workspace-address" id="workspace-address" name="address" value="${escapeText(state.address)}" placeholder="lolly.example.com" inputmode="url" enterkeyhint="go" autocomplete="url" autocapitalize="off" autocorrect="off" spellcheck="false" aria-describedby="workspace-help workspace-error">
          <button type="submit" class="btn btn--primary workspace-go" id="instance-open-btn">${t('Connect')}</button>
        </div>
        <p class="workspace-error" id="workspace-error" role="alert" hidden></p>
        <p class="workspace-help" id="workspace-help">${t('The address you use in a browser, or an invite link.')}</p>
      </form>
      ${/* In the apps the connect sheet says this, beside the choice it is about. */''}
      ${isTauriShell() ? '' : `<p class="workspace-help">${escapeText(connectTrustWarning())}</p>
      <p class="workspace-help"><button type="button" class="btn btn--sm" id="workspace-export">${icon('download', { size: 16 })} ${t('Export local sessions to bring along')}</button> <span id="workspace-export-note" role="status"></span></p>`}
    </section>`;
}

function connectedHtml(state: WorkspacePanelState): string {
  const { account, adminHref, canChangeInstance, elsewhere, instanceBase, signOut, signOutEverywhere } = state;
  const name = account?.workspace || hostOf(instanceBase);
  const who = account?.member ? signedInAs(account.member) : '';
  const inbox = account?.member ? account.inbox : null;
  const address = instanceBase && name !== hostOf(instanceBase) ? escapeText(instanceBase) : '';
  return `
    <section class="workspace-panel" id="instance-section" aria-labelledby="instance-name">
      <h2 class="workspace-title" id="instance-name">${t('Connected to {base}.', { base: name })}</h2>
      ${address ? `<p class="workspace-lead" id="instance-address">${address}</p>` : ''}
      <div class="workspace-actions">
        ${who ? `<a class="btn btn--primary" id="instance-projects" href="#/p">${t('Shared projects')}</a>` : ''}
        ${!who && canChangeInstance ? `<button type="button" class="btn btn--primary" id="instance-signin-btn">${t('Sign in')}</button>` : ''}
        ${inbox ? `<button type="button" class="btn" id="instance-inbox-btn">${inboxLabel(inbox.count())}</button>` : ''}
        ${/* nosemgrep: lolly-href-escape-is-not-scheme-validation - orgAdminHref() joins a fixed route to the validated workspace base */ ''}
        ${adminHref ? `<a class="btn" id="instance-console-link" href="${escapeText(adminHref)}">${t('Instance console')}</a>` : ''}
        <a class="btn" id="instance-design-systems" href="#/settings?focus=design-systems-section">${t('Design-system source')}</a>
      </div>
      ${elsewhere.length ? `
      <details class="workspace-elsewhere" id="workspace-elsewhere">
        <summary>${t('Workspace tools that open in a browser: {n}', { n: elsewhere.length })}</summary>
        <p class="workspace-help">${t('These do not run in the app while a workspace is connected.')}</p>
        <ul>${elsewhere.map(tool => `<li><a href="${escapeText(workspaceToolUrl(instanceBase, tool.id))}" target="_blank" rel="noopener">${escapeText(tool.name)}</a></li>`).join('')}</ul>
      </details>` : ''}
      <div class="workspace-account" id="instance-account">
        ${signOut || account?.member ? `
        <div class="workspace-row" id="instance-account-row">
          <span class="workspace-row-text" id="instance-signed-in">${who}</span>
          <span class="workspace-row-actions">
            ${account?.member && account.securityHref ? `<a class="btn" id="instance-security-link" href="${escapeText(account.securityHref)}">${icon('lock', { size: 16 })}<span>${t('Account security')}</span></a>` : ''}
            ${account?.providerLogoutHref ? `<a class="btn" id="instance-provider-signout" href="${escapeText(account.providerLogoutHref)}">${t('Sign out of identity provider')}</a>` : ''}
            ${signOut ? `<button type="button" class="btn" id="instance-signout-btn">${t('Sign out')}</button>` : ''}
          </span>
        </div>` : ''}
        ${signOutEverywhere ? `
        <div class="workspace-row" id="instance-everywhere-row">
          <span class="workspace-row-text">${t('Signed in somewhere you no longer use? This ends every session on every device, this one included.')}</span>
          <span class="workspace-row-actions"><button type="button" class="btn" id="instance-signout-everywhere-btn">${t('Sign out everywhere')}</button></span>
        </div>` : ''}
        ${signOut || signOutEverywhere ? '<p class="workspace-error" id="instance-signout-error" role="alert" hidden></p>' : ''}
      </div>
      ${instanceBase ? `
      <div class="workspace-row">
        <span class="workspace-row-text">${t('Your own work stays on this device when you leave.')}</span>
        <span class="workspace-row-actions">
          ${canChangeInstance ? `<button type="button" class="btn" id="instance-change-btn">${t('Change')}</button>` : ''}
          <button type="button" class="btn-link-danger" id="instance-disconnect-btn">${t('Leave')}</button>
        </span>
      </div>` : ''}
    </section>`;
}

/** The panel for what this app is connected to, or the way to connect. */
export function workspacePanelHtml(state: WorkspacePanelState): string {
  return state.account || state.instanceBase ? connectedHtml(state) : connectHtml(state);
}

/** Wire the panel in `root`. Returns its teardown. */
export function wireWorkspacePanel(root: HTMLElement, host: ProfileHost, state: WorkspacePanelState, remount: () => void | Promise<void> = () => {}): () => void {
  const { account, instanceBase, signOut, signOutEverywhere } = state;
  const find = <T extends HTMLElement = HTMLButtonElement>(id: string): T | null => root.querySelector<T>(`#${id}`);

  // Cards other features add (lib/profile-sections.ts). Empty unless something registered.
  const accountEl = find<HTMLElement>('instance-account');
  if (accountEl) mountProfileSections(accountEl);

  const form = find<HTMLFormElement>('workspace-connect');
  const address = find<HTMLInputElement>('workspace-address');
  const error = find<HTMLElement>('workspace-error');
  const say = (text: string): void => {
    if (!error || !address) return;
    error.textContent = text;
    error.hidden = !text;
    address.setAttribute('aria-invalid', String(!!text));
  };
  address?.addEventListener('input', () => say(''));
  form?.addEventListener('submit', (event) => {
    event.preventDefault();
    const typed = address!.value;
    const read = extractWorkspaceInviteInput(typed);
    if (!read.ok) { say(typed.trim() ? addressProblemText(read.reason) : tRaw('Enter your workspace address.')); address!.focus(); return; }
    if (!isTauriShell()) {
      flushAddressWrites();
      location.assign(workspaceAppUrl(read.base, read.resumePathOrHash));
      return;
    }
    address!.blur(); // the phone keyboard would cover the sheet
    void openInstanceSheet(host, { start: 'connect', url: typed.trim(), check: true }).then(remount);
  });
  const exportBtn = find('workspace-export');
  exportBtn?.addEventListener('click', () => {
    const note = find<HTMLElement>('workspace-export-note');
    exportBtn.disabled = true;
    void exportLocalBackup(host).catch((e: unknown) => (e instanceof Error ? e.message : String(e)))
      .then((line) => { exportBtn.disabled = false; if (note) note.textContent = line; });
  });

  const reconnect = (): void => { void openInstanceSheet(host, { start: 'connect', url: instanceBase, check: true }).then(remount); };
  find('instance-signin-btn')?.addEventListener('click', reconnect);
  find('instance-change-btn')?.addEventListener('click', () => { void openInstanceSheet(host, { start: 'connect' }).then(remount); });
  find('instance-disconnect-btn')?.addEventListener('click', async () => {
    const { leaveInstance, countSessionsUsingInstanceTools } = await import('../lib/instance-leave.ts');
    // Sessions saved here against a tool the instance installed stay (they are the
    // person's) but go inert once the tool leaves - report it before, not after.
    const inert = await countSessionsUsingInstanceTools(host as unknown as Parameters<typeof countSessionsUsingInstanceTools>[0]).catch(() => 0);
    const ok = await confirmDialog({
      title: t('Leave this instance?'),
      message: (isTauriShell() ? t('Your work stays on this device - sessions, images, profile, and anything you installed yourself. What the organisation supplied leaves with it: its brand, its tools, its catalogue, and this device’s standing with it. Anything you saved to the instance stays there. You can reconnect any time.') : t('Your work stays in this browser - sessions, images, profile, and anything you installed yourself. What the organisation supplied leaves with it: its brand, its tools, its catalogue, and this browser’s standing with the organisation. Anything you saved to the instance stays there. You can reconnect any time.'))
        + (inert ? ' ' + t('Saved sessions that use this instance’s tools: {n}. They stay, but will not open until you reconnect.', { n: inert }) : ''),
      confirmLabel: t('Leave'),
      danger: false,
    });
    if (!ok) return;
    await leaveInstance();
    await syncCatalog(host as unknown as Parameters<typeof syncCatalog>[0]).catch(() => { /* offline - falls back to cache */ });
    window.dispatchEvent(new Event('lolly:remount')); // re-navigates the current route with the fresh (bundled) catalogue
  });

  // Inbox: the label keeps the count current while the panel is on screen.
  const inboxBtn = find('instance-inbox-btn');
  const inbox = account?.inbox;
  let inboxOff: (() => void) | null = null;
  if (inbox && inboxBtn) {
    inboxBtn.addEventListener('click', () => { inbox.open(); });
    inboxOff = inbox.onChange((n) => { inboxBtn.textContent = inboxLabel(n); });
  }

  // Sign out: the instance's own logout, then a fresh load at the app root, where boot
  // asks again who is here. A refusal or a network failure leaves the person signed in,
  // says so and reloads nothing. Back after a sign-out can bring this very page out of
  // the browser's back/forward cache, still showing the person who left; a page restored
  // that way loads afresh instead.
  const signOutBtn = find('instance-signout-btn');
  const everywhereBtn = find('instance-signout-everywhere-btn');
  const signOutErr = find<HTMLElement>('instance-signout-error');
  const showSignOutError = (text: string): void => { if (signOutErr) { signOutErr.textContent = text; signOutErr.hidden = !text; } };
  const toAppRoot = (): void => {
    window.addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
    location.replace('/');
  };
  if (signOut && signOutBtn) {
    signOutBtn.addEventListener('click', async () => {
      if (signOutBtn.disabled) return;
      signOutBtn.disabled = true;
      showSignOutError('');
      if (await signOut().catch(() => false)) { toAppRoot(); return; }
      signOutBtn.disabled = false;
      showSignOutError(tRaw('Could not sign out. Try again.'));
    });
  }
  // Sign out everywhere asks the same recovery-copy question the account menu asks, then
  // calls the instance's route; keeping the copies changes nothing.
  if (signOutEverywhere && everywhereBtn) {
    everywhereBtn.addEventListener('click', async () => {
      if (everywhereBtn.disabled) return;
      everywhereBtn.disabled = true;
      showSignOutError('');
      const outcome = await signOutEverywhere().catch(() => tRaw('Could not sign out. Try again.'));
      if (outcome === 'ok') { toAppRoot(); return; }
      everywhereBtn.disabled = false;
      if (outcome !== 'stayed') showSignOutError(outcome);
    });
  }
  return () => { inboxOff?.(); inboxOff = null; };
}

function readState(params: string): WorkspacePanelState {
  const instanceBase = getInstanceBase();
  const member = orgMemberSignedIn();
  return {
    account: orgProfileAccount(),
    adminHref: orgAdminHref(),
    instanceBase,
    canChangeInstance: isTauriShell(),
    signOut: member ? signOutOfInstance : null,
    signOutEverywhere: member ? signOutEverywhereFromSettings : null,
    address: new URLSearchParams(params).get('address') ?? hostOf(suspendedInstanceBase()),
    elsewhere: instanceBase && toolsAreBundled()
      ? notInThisApp(window.__toolIndex?.tools ?? [], rememberedOfferedTools(instanceBase)) : [],
  };
}

export async function mountWorkspaceSettings(viewEl: HTMLElement, host: ProfileHost, params = ''): Promise<void> {
  document.title = `${t('Workspace')} - Lolly`;
  const state = readState(params);
  viewEl.innerHTML = `
    ${backHomeHtml()}
    <div class="gallery-topbar profile-topbar"><div class="gallery-topright">${langFabHtml()}</div></div>
    ${settingsNavHtml('workspace')}
    <div class="workspace-layout">${workspacePanelHtml(state)}</div>`;
  wireSettingsNav(viewEl);
  attachLangMenu(viewEl.querySelector<HTMLElement>('.lang-fab'), host);
  mountBackPill(viewEl);
  mountHomeFab(viewEl);
  const live = viewEl as HTMLElement & { _cleanup?: () => void };
  const teardown = wireWorkspacePanel(viewEl, host, state, async () => {
    if (!viewEl.querySelector('.workspace-panel')) return; // the person moved on while the sheet was open
    live._cleanup?.();
    await mountWorkspaceSettings(viewEl, host, '');
    if (getInstanceBase() !== state.instanceBase) announce(tRaw('Connected to {base}.', { base: hostOf(getInstanceBase()) }));
  });
  live._cleanup = () => { teardown(); closeConfirmDialogs(); };
}

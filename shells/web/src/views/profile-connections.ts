// SPDX-License-Identifier: MPL-2.0
/**
 * Settings > Connected services (plans/129): the person's OWN accounts, one row each.
 * Opening a row shows everything that service does here: how to connect, then keeping
 * devices in step, saving every export, sending one file, and Disconnect. Sync is an
 * entry in the row of the service that carries the copy (views/profile-sync.ts), not a
 * section of its own.
 *
 * Every send is client to provider. What this page manages is only what is remembered on
 * this device:
 *
 *   - Browser sign-ins (Google Drive, Dropbox, OneDrive, LinkedIn, Mastodon): Connect runs
 *     the grant, and "Stay connected" decides whether the refresh token is stored at rest
 *     (lib/provider-connections.ts - excluded from portable backups, wiped by Disconnect
 *     and by Clear-all). Google Drive in a browser is session-only: no refresh token exists.
 *   - Credential services (S3, Nextcloud/WebDAV, Bluesky, Discord): the person's own
 *     endpoint and keys, stored device-local, testable in place.
 *   - iCloud has no connection: the iPhone or iPad is already signed in.
 *
 * A row is only offered as far as it can work in this copy of Lolly (lib/service-reach.ts).
 * A phone app that cannot sign in to a service still lists the row, because a saved export
 * reaches that service through the system Share menu. A service whose address is not
 * approved here gets no form; the closing line names them. A connection that exists always
 * keeps its row, so Disconnect stays reachable.
 *
 * A provider the user switched off in Feature flags (CONNECTOR_FLAGS) loses its row here
 * as well as its send button, with a one-line note naming what is hidden.
 */

import { t, tRaw } from '../i18n.ts';
import { escape } from '../utils.ts';
import {
  driveAvailable, connectDriveDesktop, disconnectDriveDesktop,
  connectDriveWeb, disconnectDriveWeb, driveNativeAvailable,
} from '../lib/google-drive.ts';
import { readReachFacts, serviceReach, type ReachFacts } from '../lib/service-reach.ts';
import { getSyncConfig, saveSyncConfig, type SyncConfig } from '../lib/sync-config.ts';
import { currentSyncConfig, readICloud, syncHealth, type SyncHealth } from '../lib/sync-service.ts';
import type { ICloudState } from '../lib/icloud-sync.ts';
import { confirmDialog } from '../components/confirm-dialog.ts';
import { prefersReducedMotion } from '../lib/a11y-prefs.ts';
import { icon, type IconName } from '../lib/icons.ts';
import type { SyncHost } from './profile-sync.ts';
import { MOBILE_REDIRECT_URI } from '../lib/provider-auth.ts';
import { isTauriShell, isTauriMobileShell } from '../lib/instance-choice.ts';
import { dropboxAvailable, connectDropbox, disconnectDropbox } from '../lib/dropbox-send.ts';
import {
  oneDriveAvailable, oneDriveDesktopAvailable, oneDriveMobileAvailable, connectOneDrive, connectOneDriveDesktop,
  disconnectOneDrive,
} from '../lib/onedrive-send.ts';
import { linkedInAvailable, connectLinkedIn, disconnectLinkedIn } from '../lib/linkedin-send.ts';
import { connectS3, disconnectS3, testS3, type S3Config } from '../lib/s3-send.ts';
import { connectWebdav, disconnectWebdav, testWebdav, type WebdavConfig } from '../lib/nextcloud-send.ts';
import { connectPenpot, disconnectPenpot, testPenpot } from '../lib/penpot-send.ts';
import { connectMastodon, disconnectMastodon } from '../lib/mastodon-send.ts';
import { connectBluesky, disconnectBluesky, testBluesky, type BlueskyConfig } from '../lib/bluesky-send.ts';
import { connectDiscord, disconnectDiscord, testDiscord } from '../lib/discord-send.ts';
import { listConnections, type ProviderConnection } from '../lib/provider-connections.ts';
import { isExportHomeKind } from '../lib/export-home.ts';
import { CONNECTOR_FLAGS, connectorEnabled } from '../feature-flags.ts';
import { navigateTo } from '../nav.ts';
import { serviceMark } from '../lib/service-marks.ts';
import { COLLAPSE_CHEV, groupSummaryRow, rowSummaryRow } from './profile/shared.ts';
import type { HostV1, Profile } from '@lolly-tools/core/host-v1';

type ConnHost = HostV1 & SyncHost & { profile: { get(): Promise<Profile>; set(p: Profile): Promise<void> } };

/** Show the registration steps only for a service without a built-in sign-in. */
function appSetup(label: string, title: string, steps: string[], placeholder = ''): string {
  return `${field('clientId', label, '', 'text', placeholder)}
    <details class="pconn-fold">
      <summary class="pconn-fold-sum"><span>${escape(title)}</span>${COLLAPSE_CHEV}</summary>
      <ol class="pconn-note">${steps.map(step => `<li>${escape(step)}</li>`).join('')}</ol>
    </details>`;
}

const OAUTH_ROWS: Array<{
  kind: string;
  scopesNote: () => string;
  available: () => boolean;
  connect: (persist: boolean) => Promise<string>;
  disconnect: () => Promise<void>;
  /** Extra markup inside the disconnected row - the bring-your-own-app-key form
   *  for a deploy that registered no app of its own. */
  setup?: () => string;
}> = [
  {
    // Desktop (plans/129 WP4): system-browser sign-in + refresh custody.
    // Web (plans/138 Tier D, WP-P3): the session-only popup grant, plus a
    // connection record so Drive can be the sync home, and a bring-your-own
    // client id for a deploy that registered none. The web row always exists,
    // like Dropbox's.
    kind: 'gdrive',
    scopesNote: () => (isTauriShell()
      ? t('Signs in through your own browser. Lolly can only see files it created.')
      : t('Lolly can only see files it created. In a browser the sign-in lasts for one visit.')),
    available: () => (isTauriShell() ? driveNativeAvailable() : true),
    connect: (persist) => (isTauriShell() ? connectDriveDesktop(persist) : connectDriveWeb(persist)),
    disconnect: () => (isTauriShell() ? disconnectDriveDesktop() : disconnectDriveWeb()),
    setup: () => (isTauriShell() || driveAvailable()) ? '' : appSetup(t('Client ID'), t('Get a Google client ID'), [
      t('In Google Cloud, enable the Google Drive API for your project.'),
      t('Choose External on the consent screen and add yourself as a test user.'),
      tRaw('Create a Web application client. Add {origin} as a JavaScript origin.', { origin: location.origin }),
      tRaw('Add {redirect} as a redirect URI.', { redirect: `${location.origin}/oauth-return.html` }),
      t('Paste the client ID above. Lolly keeps it with this connection in your browser.'),
    ], '…apps.googleusercontent.com'),
  },
  {
    kind: 'dropbox',
    scopesNote: () => t('Can only see the Lolly app folder in your Dropbox.'),
    // The row always exists (plans/129 WP4b). No deploy registration does NOT
    // hide it - the individuals who rely on Dropbox get no say in their deploy's
    // env - so it falls back to the bring-your-own app key below, on the desktop
    // as well as the web: Dropbox exempts localhost redirect URIs from
    // registration, so the desktop's system-browser sign-in needs nothing added
    // to the app either.
    available: () => true,
    connect: connectDropbox,
    disconnect: disconnectDropbox,
    setup: () => dropboxAvailable() ? '' : appSetup(t('App key'), t('Get a Dropbox app key'), [
      t('In the Dropbox App Console, create an app with Scoped access and App folder.'),
      t('Enable files.content.write, files.content.read and account_info.read under Permissions. Submit the changes.'),
      isTauriShell() && !isTauriMobileShell()
        ? t('On desktop, leave the redirect URI blank.')
        : tRaw('Add {redirect} as a redirect URI.', { redirect: isTauriMobileShell() ? MOBILE_REDIRECT_URI : `${location.origin}/oauth-return.html` }),
      isTauriShell() ? t('Paste the app key above. Lolly keeps it with this connection on this device.')
        : t('Paste the app key above. Lolly keeps it with this connection in your browser.'),
    ]),
  },
  {
    kind: 'o365',
    // The desktop signs in through the person's own browser (Entra refuses an
    // SPA-registered redirect from a native client), so its note says so.
    scopesNote: () => (isTauriShell()
      ? t('Signs in through your own browser. Can only see the Lolly app folder in your OneDrive.')
      : t('Can only see the Lolly app folder in your OneDrive.')),
    // Two registrations, one row: the SPA client on the web, the mobile-and-
    // desktop-platform client in Tauri (plans/129 WP4b).
    available: () => (isTauriMobileShell() ? oneDriveMobileAvailable()
      : isTauriShell() ? oneDriveDesktopAvailable() : oneDriveAvailable()),
    connect: (persist) => (isTauriShell() ? connectOneDriveDesktop(persist) : connectOneDrive(persist)),
    disconnect: disconnectOneDrive,
  },
  {
    // Desktop only (plans/129 WP4b): LinkedIn's token endpoint requires a client
    // secret and grants PKCE to partner apps only, so there is no honest web
    // shape - see lib/linkedin-send.ts. No setup form: an individual cannot
    // bring their own app here the way they can with Dropbox, because the
    // registration needs LinkedIn's product approvals.
    kind: 'linkedin',
    scopesNote: () => t('Posts to your own feed as a public post. Signs in through your own browser; Lolly reads nothing else on your LinkedIn.'),
    available: () => isTauriShell() && linkedInAvailable(),
    connect: (persist) => connectLinkedIn(persist),
    disconnect: disconnectLinkedIn,
  },
];

const field = (name: string, label: string, value = '', type: 'text' | 'password' = 'text', placeholder = ''): string => `
  <label class="pconn-field"><span>${escape(label)}</span>
    <input class="field-input" type="${type}" data-field="${escape(name)}" value="${escape(value)}"${placeholder ? ` placeholder="${escape(placeholder)}"` : ''} autocomplete="off" spellcheck="false">
  </label>`;

/** A remembered sign-in lives in this browser's storage on the web, and on the device
 *  itself in the desktop and mobile apps. Whole sentences per shell, for translation. */
const stayConnectedLabel = (): string => (isTauriShell() ? t('Stay connected on this device') : t('Stay connected in this browser'));
const staysConnectedNote = (): string => (isTauriShell() ? t('Stays connected on this device') : t('Stays connected in this browser'));

/** What a live connection remembers, shown under its account name. */
const rememberedNote = (kind: string, conn: ProviderConnection): string => (!conn.persist ? t('Connected for this session only')
  : kind === 'gdrive' && !isTauriShell() ? t('Remembered in this browser; signs in again on each visit')
    : staysConnectedNote());

const persistHtml = (kind: string): string =>
  `<label class="pconn-persist"><input type="checkbox" class="field-check" data-pconn-persist="${escape(kind)}"> ${kind === 'gdrive' && !isTauriShell() ? t('Remember this account in this browser') : stayConnectedLabel()}</label>`;
const disconnectHtml = (kind: string): string =>
  `<button type="button" class="btn-link-danger" data-pconn-disconnect="${escape(kind)}">${t('Disconnect')}</button>`;

/** One thing a service does: a glyph, its name, a line under the name, and a switch where
 *  the person decides. `name` and `note` are t() output. */
const useHtml = (glyph: IconName, name: string, note: string, control = ''): string => {
  // A switch takes a press anywhere on its line; a button is pressed by itself.
  const tag = control.startsWith('<input') ? 'label' : 'div';
  return `
  <${tag} class="pconn-use"><span class="profile-mark" aria-hidden="true">${icon(glyph)}</span>
    <span class="pconn-use-text">${name}<span class="pconn-note">${note}</span></span>${control}</${tag}>`;
};

/** Which service each standing use runs through now. */
interface Standing { exports: string | undefined; sync: string }

/** What a connected storage service does: keep devices in step (filled in by
 *  views/profile-sync.ts), take every export, and take one file from any tool. A
 *  session-only connection is gone on reload, so the first two need one that stays. */
function usesHtml(kind: string, conn: ProviderConnection, on: Standing): string {
  if (!isExportHomeKind(kind)) return '';
  const sync = conn.persist || on.sync === kind ? `<li data-service-sync="${escape(kind)}"></li>` : '';
  const every = conn.persist ? `<li>${useHtml('download', t('Save every export here'), t('Each finished export is also saved to this account.'),
    `<input type="checkbox" role="switch" class="feature-flag-input" data-pconn-home="${escape(kind)}"${on.exports === kind ? ' checked' : ''}><span class="feature-flag-switch" aria-hidden="true"></span>`)}</li>` : '';
  const stay = conn.persist ? '' : `<li>${useHtml('refresh', t('Keep my devices in step, and save every export'), t('Both need a connection that lasts longer than this visit.'),
    `<button type="button" class="btn btn--sm" data-pconn-connect="${escape(kind)}" data-pconn-stay>${kind === 'gdrive' && !isTauriShell() ? t('Remember this account') : t('Stay connected')}</button>`)}</li>`;
  return `<ul class="pconn-uses">
      ${sync}${every}${stay}
      <li>${useHtml('upload', t('Send one file, or make a share link'), t('In any tool, open Export and choose Send to.'))}</li>
    </ul>`;
}

/** The way an export reaches a service this phone app cannot sign in to. */
const shareUseHtml = (kind: string): string => `<ul class="pconn-uses"><li>${kind === 'icloud'
  ? useHtml('upload', t('Save an export to iCloud Drive'), t('When you export, choose Save to Files, then iCloud Drive.'))
  : useHtml('upload', t('Send an export to {name}', { name: kindLabel(kind) }), t('Sign in to the {name} app on this device. When you export, choose {name} in the Share menu.', { name: kindLabel(kind) }))}</li></ul>`;

/** The status a connected service shows when opened: the account, what is remembered,
 *  and what the service does. */
function statusHtml(kind: string, conn: ProviderConnection, on: Standing): string {
  return `<p class="pconn-account">${escape(conn.account)}<span class="pconn-note">${escape(rememberedNote(kind, conn))}</span></p>
        ${usesHtml(kind, conn, on)}`;
}

/** The end of a service's row; sync changes rewrite this without redrawing the row. */
const stateSlot = (kind: string, trail: string): string => `<span class="pconn-state" data-pconn-state="${escape(kind)}">${trail}</span>`;

/** One service: its mark, its name, the state at the end of the row, and a body. Every
 *  body ends in the one status line the click handler writes to. `trail` is markup. */
const serviceHtml = (kind: string, trail: string, body: string): string => `
    <details class="profile-row" data-pconn="${escape(kind)}">
      ${rowSummaryRow(serviceMark(kind), escape(kindLabel(kind)), stateSlot(kind, trail))}
      <div class="profile-row-body">
        ${body}
        <span class="pconn-status" data-pconn-status="${escape(kind)}" role="status"></span>
      </div>
    </details>`;

const descHtml = (text: string): string => `<p class="profile-row-desc">${escape(text)}</p>`;
const tagHtml = (text: string): string => `<span class="profile-row-tag">${text}</span>`;
const valueHtml = (text: string): string => `<span class="profile-row-value">${text}</span>`;

/** The state at the end of a service's row. The service that syncs says so there, and says
 *  when sync does not run: it waits for the person, or the last try failed. */
function stateText(kind: string, connected: boolean, sync: SyncConfig, health: SyncHealth): string {
  if (sync.enabled && sync.providerKind === kind) return health === 'on' ? t('Sync on') : health === 'failed' ? t('Not synced') : t('Sync paused');
  return connected ? (kind === 'icloud' ? t('Ready') : t('Connected')) : '';
}
function stateHtml(kind: string, connected: boolean, { sync, health }: Pick<RowFacts, 'sync' | 'health'>): string {
  const text = stateText(kind, connected, sync, health);
  if (text) return tagHtml(text);
  return `<span class="pconn-setup">${escape(t('Set up'))}</span>`;
}

function oauthBody(kind: string, conn: ProviderConnection | undefined, on: Standing, description: string, setup: string): string {
  if (conn) return `${statusHtml(kind, conn, on)}
        <div class="pconn-actions">${disconnectHtml(kind)}</div>`;
  return `${descHtml(description)}
        ${setup ? `<div class="pconn-form">${setup}</div>` : ''}
        ${persistHtml(kind)}
        <div class="pconn-actions"><button type="button" class="btn" data-pconn-connect="${escape(kind)}">${escape(t('Sign in with {name}', { name: kindLabel(kind) }))}</button></div>`;
}

/** A service set up with an address and keys. Once connected, its form folds
 *  behind Edit, under the status, with the saved values filled in. `note` is
 *  already t() output. */
function credentialBody(kind: string, conn: ProviderConnection | undefined, on: Standing, description: string, fields: string, note: string): string {
  const form = `
        <div class="pconn-form" id="pconn-form-${escape(kind)}"${conn ? ' hidden' : ''}>
          ${fields}
          <p class="pconn-note">${note}</p>
          <div class="pconn-actions"><button type="button" class="btn" data-pconn-save="${escape(kind)}">${t('Save & test')}</button></div>
        </div>`;
  if (!conn) return `${descHtml(description)}${form}`;
  return `${statusHtml(kind, conn, on)}
        <div class="pconn-actions">
          <button type="button" class="btn" data-pconn-edit aria-expanded="false" aria-controls="pconn-form-${escape(kind)}">${t('Edit')}</button>
          ${disconnectHtml(kind)}
        </div>${form}`;
}

/** Above the connect form of a service that sync waits for. */
const waitingHtml = (kind: string): string => `<p class="pconn-account">${t('This device syncs through {name}. Connect again to continue.', { name: kindLabel(kind) })}</p>
        <div class="pconn-actions"><button type="button" class="btn" data-pconn-sync-off>${t('Turn off sync')}</button></div>
        `;

/** Everything the rows are drawn from, read once per render. */
interface RowFacts {
  conns: Map<string, ProviderConnection>;
  home: string | undefined;
  sync: SyncConfig;
  health: SyncHealth;
  reach: ReachFacts;
  icloud: ICloudState;
}

/** Apple Account sign-in belongs to the device. Files remains a separate export route. */
function icloudHtml(facts: RowFacts): string {
  const { icloud, sync } = facts;
  if (icloud !== 'ready') {
    const paused = sync.enabled && sync.providerKind === 'icloud';
    const unsupported = icloud === 'unsupported';
    const [label, hint] = ({
      unsupported: [facts.reach.phone === 'ios' ? t('Files only') : t('Unavailable'), t('Automatic iCloud sync is unavailable in this build.')],
      'signed-out': [t('Signed out'), t('Open Settings on this device. Tap Apple Account at the top and sign in. Then return here and check again.')],
      restricted: [t('Restricted'), t('Check iCloud restrictions in Settings or ask your administrator.')],
      unavailable: [t('Unavailable'), t('Lolly could not reach iCloud. Check your connection and try again.')],
    } as const)[icloud];
    return serviceHtml('icloud', valueHtml(label), `${descHtml(hint)}
      ${unsupported && !paused ? '' : `<div class="pconn-actions">
        ${unsupported ? '' : `<button type="button" class="btn" data-pconn-icloud-check>${t('Check again')}</button>`}
        ${paused ? `<button type="button" class="btn" data-pconn-sync-off>${t('Turn off sync')}</button>` : ''}
      </div>`}${facts.reach.phone === 'ios' && icloud !== 'restricted' ? shareUseHtml('icloud') : ''}`);
  }
  return serviceHtml('icloud', stateHtml('icloud', true, facts), `${descHtml(t('Uses the Apple Account this device is signed in to. The synced copy is private to Lolly, so it does not show in iCloud Drive or Files.'))}
        <ul class="pconn-uses"><li data-service-sync="icloud"></li></ul>${shareUseHtml('icloud')}`);
}

/** Every service row this device offers, by kind, and the kinds left out because their
 *  address is not approved in this copy of Lolly. */
function serviceRows(facts: RowFacts, requested?: string | null): { rows: Map<string, string>; unapproved: string[] } {
  const { conns, home, sync, reach } = facts;
  const on: Standing = { exports: home, sync: sync.enabled ? sync.providerKind : '' };
  const rows = new Map<string, string>();
  const unapproved: string[] = [];
  // The service this device syncs through, when its sign-in is gone: sync waits, and this
  // row is the only place to bring sync back or to turn sync off.
  const waits = (kind: string): boolean => sync.enabled && sync.providerKind === kind && !conns.has(kind);
  // A kind switched off in Feature flags gets no row (the note in
  // mountConnectionsBody says where it went), and sync through that kind stops as well.
  const add = (kind: string, connectBody: string): void => {
    if (!connectorEnabled(kind)) return;
    const body = waits(kind) ? `${waitingHtml(kind)}${connectBody}` : connectBody;
    const way = conns.has(kind) ? 'connect' : serviceReach(kind, reach);
    const off = waits(kind) ? `<button type="button" class="btn" data-pconn-sync-off>${t('Turn off sync')}</button>` : '';
    if (way === 'approval' && (waits(kind) || requested === kind)) {
      rows.set(kind, serviceHtml(kind, valueHtml(waits(kind) ? t('Sync paused') : t('Needs approval')),
        descHtml(t('Ask your team to allow this service before connecting.')) +
        `<a href="#/docs/connector-origins">${t('How to set that up')}</a>` + off));
      return;
    }
    if (way === 'approval') unapproved.push(kind);
    else if (way === 'browser') rows.set(kind, serviceHtml(kind, valueHtml(t('In a browser')), descHtml(t('Sending to {name} works when Lolly is open in a browser, such as at lolly.tools. Connect there.', { name: kindLabel(kind) }))));
    else if (way === 'share') rows.set(kind, serviceHtml(kind, valueHtml(t('Through Share')), `${shareUseHtml(kind)}${off}${kind === 'dropbox' ? ownAppHtml(connectBody) : ''}`));
    else rows.set(kind, serviceHtml(kind, stateHtml(kind, conns.has(kind), facts), body));
  };
  if (reach.phone === 'ios' || requested === 'icloud' || (sync.enabled && sync.providerKind === 'icloud')) rows.set('icloud', icloudHtml(facts));
  for (const r of OAUTH_ROWS) {
    if (!reach.phone && !r.available() && !conns.has(r.kind)) {
      if (waits(r.kind)) rows.set(r.kind, serviceHtml(r.kind, valueHtml(t('Sync paused')), descHtml(t('Sign-in is unavailable in this build.')) +
        `<button type="button" class="btn" data-pconn-sync-off>${t('Turn off sync')}</button>`));
      else if (requested === r.kind && connectorEnabled(r.kind)) rows.set(r.kind, serviceHtml(r.kind, valueHtml(t('Unavailable')),
        descHtml(t('This build has no sign-in for {name}. Download the file and upload it to {name}.', { name: kindLabel(r.kind) }))));
      continue;
    }
    add(r.kind, oauthBody(r.kind, conns.get(r.kind), on, r.scopesNote(), r.setup?.() ?? ''));
  }

  const s3 = conns.get('s3');
  const s3cfg = (s3?.config ?? {}) as Partial<S3Config>;
  add('s3', credentialBody('s3', s3, on, t('Your own AWS S3, MinIO, R2 or any S3-compatible store'), `
          ${field('endpoint', t('Endpoint URL'), s3cfg.endpoint ?? '', 'text', 'https://s3.eu-central-1.amazonaws.com')}
          ${field('region', t('Region'), s3cfg.region ?? '', 'text', 'eu-central-1')}
          ${field('bucket', t('Bucket'), s3cfg.bucket ?? '')}
          ${field('accessKeyId', t('Access key id'), s3cfg.accessKeyId ?? '')}
          ${field('secretAccessKey', t('Secret access key'), s3cfg.secretAccessKey ?? '', 'password')}
          ${field('prefix', t('Key prefix (optional)'), s3cfg.prefix ?? '', 'text', 'lolly/')}
          ${field('publicBaseUrl', t('Public base URL (optional)'), s3cfg.publicBaseUrl ?? '', 'text', 'https://cdn.example.com')}`,
  isTauriShell() ? t('Keys stay on this device, never in backups. The bucket’s CORS config must allow this origin.') : t('Keys stay in this browser, never in backups. The bucket’s CORS config must allow this origin.')));

  const dav = conns.get('webdav');
  const davCfg = (dav?.config ?? {}) as Partial<WebdavConfig>;
  add('webdav', credentialBody('webdav', dav, on, t('Your own server, signed in with an app password'), `
          ${field('baseUrl', t('Server URL'), davCfg.baseUrl ?? '', 'text', 'https://cloud.example.org')}
          ${field('username', t('Username'), davCfg.username ?? '')}
          ${field('appPassword', t('App password'), davCfg.appPassword ?? '', 'password')}
          ${field('folder', t('Folder (optional)'), davCfg.folder ?? '', 'text', 'Lolly')}`,
  isTauriShell() ? t('Use a per-app password (Nextcloud: Settings → Security), never your account password. Stays on this device.') : t('Use a per-app password (Nextcloud: Settings → Security), never your account password. Stays in this browser.')));

  // Penpot (plans/178): a Personal Access Token, plus an OPTIONAL default project
  // picked from a list the token itself fetches - the connect flow is two clicks on
  // one button (Load projects → Connect), with the picker injected in place by the
  // handler so the pasted PAT survives (a re-render would drop it). The real
  // destination is chosen at send time, so this row is custody first: session-only
  // by default, at rest only by explicit choice (the Mastodon shape). The helper
  // text is deliberately honest about the pass-through - this is the one connector
  // whose bytes cross a Lolly server, because Penpot's API refuses direct browser
  // calls from other origins.
  const pen = conns.get('penpot');
  add('penpot', pen ? `${statusHtml('penpot', pen, on)}
        <div class="pconn-actions">${disconnectHtml('penpot')}</div>` : `${descHtml(t('Send renders into a Penpot project with an access token'))}
        <div class="pconn-form">
          ${field('token', t('Access token'), '', 'password')}
          <p class="pconn-note">${isTauriShell() ? t('Make a token in Penpot under Settings → Access tokens. Each send creates a new Penpot file, on the canvas with your brand tokens inside, in the project you pick at send time. It travels through lolly.tools’s pass-through, because Penpot’s API does not allow browser calls from other sites - your token is forwarded with each send, not stored server-side. What is remembered on this device is your choice below.') : t('Make a token in Penpot under Settings → Access tokens. Each send creates a new Penpot file, on the canvas with your brand tokens inside, in the project you pick at send time. It travels through lolly.tools’s pass-through, because Penpot’s API does not allow browser calls from other sites - your token is forwarded with each send, not stored server-side. What is remembered in this browser is your choice below.')}</p>
        </div>
        ${persistHtml('penpot')}
        <div class="pconn-actions"><button type="button" class="btn" data-pconn-save="penpot">${t('Load projects')}</button></div>`);

  // The publish tier (plans/129 WP5): Mastodon (per-server OAuth), Bluesky (app
  // password), Discord (webhook). These need nobody's app-review queue, so the
  // rows always exist.
  const masto = conns.get('mastodon');
  add('mastodon', masto ? `${statusHtml('mastodon', masto, on)}
        <div class="pconn-actions">${disconnectHtml('mastodon')}</div>` : `${descHtml(t('Post to any Mastodon server - no central app, your server issues the sign-in'))}
        <div class="pconn-form">${field('server', t('Your server'), '', 'text', 'mastodon.social')}</div>
        ${persistHtml('mastodon')}
        <div class="pconn-actions"><button type="button" class="btn" data-pconn-save="mastodon">${t('Sign in with Mastodon')}</button></div>`);

  const bsky = conns.get('bluesky');
  const bskyCfg = (bsky?.config ?? {}) as Partial<BlueskyConfig>;
  add('bluesky', credentialBody('bluesky', bsky, on, t('Image posts with an app password - no OAuth, revocable any time'), `
          ${field('service', t('Service URL'), bskyCfg.service ?? 'https://bsky.social')}
          ${field('identifier', t('Handle'), bskyCfg.identifier ?? '', 'text', 'you.bsky.social')}
          ${field('appPassword', t('App password'), bskyCfg.appPassword ?? '', 'password')}`,
  isTauriShell() ? t('Make an app password in Bluesky under Settings → App passwords - never your account password. Stays on this device.') : t('Make an app password in Bluesky under Settings → App passwords - never your account password. Stays in this browser.')));

  const discord = conns.get('discord');
  add('discord', credentialBody('discord', discord, on, t('Post files into a channel through its webhook - no sign-in needed'),
    field('url', t('Webhook URL'), (discord?.config?.url as string | undefined) ?? '', 'password', 'https://discord.com/api/webhooks/…'),
    isTauriShell() ? t('Channel settings → Integrations → Webhooks. Anyone holding this URL can post to the channel - it stays on this device, never in backups.') : t('Channel settings → Integrations → Webhooks. Anyone holding this URL can post to the channel - it stays in this browser, never in backups.')));
  return { rows, unapproved };
}

/** A phone app without a Dropbox app of its own still takes the person's: behind a fold,
 *  because the Share menu is the short way there. */
const ownAppHtml = (body: string): string => `<details class="pconn-fold">
        <summary class="pconn-fold-sum"><span>${t('Connect with your own Dropbox app')}</span>${COLLAPSE_CHEV}</summary>
        <div class="pconn-fold-body">${body}</div>
      </details>`;

/** The groups the services sit in, named by what they do with your work. */
const GROUPS: Array<{ id: string; title: () => string; kinds: string[] }> = [
  { id: 'storage', title: () => t('Storage and sync'), kinds: ['icloud', 'gdrive', 'dropbox', 'o365', 'webdav', 's3'] },
  { id: 'post', title: () => t('Posting'), kinds: ['linkedin', 'mastodon', 'bluesky', 'discord'] },
  { id: 'design', title: () => t('Design apps'), kinds: ['penpot'] },
];

/** The way between devices that needs no service: a backup file, in Storage. */
const fileRowHtml = (): string => `<div class="profile-row profile-app-row">${serviceMark('file')}<span class="profile-row-name">${t('A file you move yourself')}</span>
    <button type="button" class="btn btn--sm" data-pconn-storage>${t('Open Storage')}</button></div>`;

function groupsHtml(rows: Map<string, string>, live: string[]): string {
  return GROUPS.map((g) => {
    const items = g.kinds.filter((k) => rows.has(k));
    if (!items.length && g.id === 'post') return '';
    const n = items.filter((k) => live.includes(k)).length;
    return `
    <details class="profile-group" data-pconn-group="${g.id}">
      ${groupSummaryRow(g.title(), n ? t('{n} connected', { n }) : '', items.map(serviceMark).join(''))}
      <div class="profile-group-body"><div class="profile-rows">${items.map((k) => rows.get(k)).join('')}${g.id === 'storage' ? fileRowHtml() : ''}</div>${g.id === 'design' ? '<div data-creative-apps></div>' : ''}</div>
    </details>`;
  }).join('');
}

/** The name of one service, on its row and in the card's folded summary. */
const kindLabel = (kind: string): string => ({
  icloud: t('iCloud'), gdrive: t('Google Drive'), dropbox: t('Dropbox'), o365: t('OneDrive'),
  s3: t('S3 bucket'), webdav: t('Nextcloud / WebDAV'), penpot: t('Penpot'),
  mastodon: t('Mastodon'), bluesky: t('Bluesky'), discord: t('Discord'),
  linkedin: t('LinkedIn'),
} as Record<string, string>)[kind] ?? kind;

/** Unfold the service that keeps this device in step and bring that row into view. */
function openServiceRow(body: HTMLElement, kind: string): void {
  const row = kind ? body.querySelector<HTMLDetailsElement>(`[data-pconn="${CSS.escape(kind)}"]`) : null;
  if (!row) return;
  row.closest<HTMLDetailsElement>('[data-pconn-group]')!.open = true;
  row.open = true;
  const heading = row.querySelector<HTMLElement>('summary');
  // Run after the parent card's own focus and scroll, including on a cached import.
  requestAnimationFrame(() => {
    if (!row.isConnected || !row.open) return;
    heading?.focus({ preventScroll: true });
    row.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  });
}

/** Disconnecting the service that syncs also stops sync here, so that is said first. */
async function confirmDisconnect(kind: string): Promise<boolean> {
  const sync = await getSyncConfig();
  if (!sync.enabled || sync.providerKind !== kind) return true;
  const ok = await confirmDialog({
    title: tRaw('Disconnect {name}?', { name: kindLabel(kind) }),
    message: tRaw('This device stops syncing. The synced copy stays in {name}, and your work stays here.', { name: kindLabel(kind) }),
    confirmLabel: tRaw('Disconnect'),
    danger: true,
  });
  if (ok) await saveSyncConfig({ enabled: false });
  return ok;
}

export interface ConnectionsOptions {
  /** Receives the one-line "what is connected" text for the card's folded summary, on the
   *  first mount and after every change. */
  onSummary?: (text: string) => void;
  /** Open the service that keeps this device in step: a sync notice led here. */
  openSync?: boolean;
  /** An explicit service link can also lead here before sync has been set up. */
  service?: string | null;
}

/** Only the markup from the service renderers goes into this fragment. */
function servicesFragment(markup: string): DocumentFragment {
  const template = document.createElement('template');
  template.innerHTML = markup;
  return template.content;
}

/** Fill the section body and wire its controls. Re-renders itself after every change. */
export async function mountConnectionsBody(body: HTMLElement, host: ConnHost, options: ConnectionsOptions = {}): Promise<void> {
  const [saved, profile, sync, reach, icloud] = await Promise.all([
    listConnections(), host.profile.get().catch(() => ({}) as Profile), currentSyncConfig(), readReachFacts(), readICloud(),
  ]);
  const health = await syncHealth(sync);
  const conns = new Map(saved.map((c) => [c.kind, c]));
  const { rows, unapproved } = serviceRows({ conns, home: profile.exportHome, sync, health, reach, icloud }, options.service);
  // Names what a kill switch is hiding, so a vanished Drive row reads as a choice
  // the user made rather than a missing feature.
  const switchedOff = CONNECTOR_FLAGS.filter((f) => !connectorEnabled(f.connector!));
  const offNote = switchedOff.length
    ? `<p class="pconn-note">${t('Turned off in Additional options: {names}', { names: switchedOff.map((f) => t(f.label)).join(', ') })}</p>`
    : '';
  const approvalNote = unapproved.length
    ? `<p class="pconn-note">${t('{names} need a Lolly that your team sets up for them.', { names: unapproved.map(kindLabel).join(', ') })} <a href="#/docs/connector-origins">${t('How to set that up')}</a></p>`
    : '';
  // Counted from the rows, so a provider switched off in Feature flags does not count.
  const live = [...conns.keys()].filter((kind) => rows.has(kind));
  // Storage starts open, because that is what most people come for. A re-render after a
  // change keeps open what was open, so a connect shows the row's new state.
  const openKey = (d: HTMLDetailsElement): string => d.dataset.pconnGroup ?? `svc:${d.dataset.pconn ?? ''}`;
  const first = !body.querySelector('[data-pconn-group]');
  const wasOpen = new Set(first ? ['storage'] : [...body.querySelectorAll<HTMLDetailsElement>('details[open]')].map(openKey));
  body.replaceChildren(servicesFragment(`
    <p class="storage-hint-text">${t('Choose a service to set up or check its connection.')}</p>
    ${offNote}
    ${groupsHtml(rows, live)}
    ${approvalNote}`));
  // The apps on this computer are looked for only when their group opens.
  const design = body.querySelector<HTMLDetailsElement>('[data-pconn-group="design"]');
  design?.addEventListener('toggle', () => {
    const apps = design.querySelector<HTMLElement>('[data-creative-apps]:empty');
    if (design.open && apps) void import('./profile-creative-apps.ts').then(m => m.mountCreativeApps(apps, host));
  });
  body.querySelectorAll<HTMLDetailsElement>('[data-pconn-group], [data-pconn]').forEach((d) => { d.open = wasOpen.has(openKey(d)); });

  /** Row states and the card's summary follow the sync switches without a redraw. */
  const showSync = (now: SyncConfig, state: SyncHealth): void => {
    body.querySelectorAll<HTMLElement>('[data-service-sync]').forEach((entry) => {
      const kind = entry.dataset.serviceSync!;
      const slot = body.querySelector<HTMLElement>(`[data-pconn-state="${CSS.escape(kind)}"]`);
      const text = stateText(kind, true, now, state);
      const tag = Object.assign(document.createElement('span'), { className: 'profile-row-tag', textContent: text });
      slot?.replaceChildren(...(text ? [tag] : []));
    });
    // iCloud has no connection to count, so it counts while it syncs.
    const names = [...(now.enabled && now.providerKind === 'icloud' && body.querySelector('[data-service-sync="icloud"]') ? ['icloud'] : []), ...live].map(kindLabel);
    options.onSummary?.(!names.length ? t('None connected') : names.length === 1 ? names[0]!
      : tRaw('{first} + {n}', { first: names[0]!, n: names.length - 1 }));
  };
  showSync(sync, health);
  if (body.querySelector('[data-service-sync]')) {
    const { mountServiceSync } = await import('./profile-sync.ts');
    await mountServiceSync(body, host, showSync);
  }
  if (options.service && rows.has(options.service)) openServiceRow(body, options.service);
  else if (options.openSync) openServiceRow(body, sync.providerKind);

  // The Penpot token the last successful probe listed projects for (memory only,
  // never an attribute): the Connect step compares against it.
  let probedPenpotToken = '';
  const readForm = (kind: string): Record<string, string> => {
    const out: Record<string, string> = {};
    body.querySelectorAll<HTMLInputElement>(`[data-pconn="${CSS.escape(kind)}"] [data-field]`).forEach((el) => {
      out[el.dataset.field!] = el.value.trim();
    });
    return out;
  };
  const status = (kind: string, text: string): void => {
    const el = body.querySelector<HTMLElement>(`[data-pconn-status="${CSS.escape(kind)}"]`);
    if (el) el.textContent = text;
  };

  body.onclick = async (ev) => {
    const el = ev.target as HTMLElement;
    const check = el.closest<HTMLButtonElement>('[data-pconn-icloud-check]');
    if (check) {
      if (check.disabled) return;
      check.disabled = true;
      status('icloud', t('Checking…'));
      try {
        const cloud = await readICloud();
        const now = await currentSyncConfig();
        const state = await syncHealth(now);
        const row = check.closest<HTMLDetailsElement>('[data-pconn]');
        if (!row || !body.contains(row)) return;
        // Refresh only this row so a draft key in another service survives.
        const markup = icloudHtml({ conns, home: profile.exportHome, sync: now, health: state, reach, icloud: cloud });
        const next = servicesFragment(markup).querySelector<HTMLDetailsElement>('[data-pconn]')!;
        next.open = row.open;
        row.replaceWith(next);
        if (cloud === 'ready') {
          const { mountServiceSync } = await import('./profile-sync.ts');
          await mountServiceSync(body, host, showSync);
        } else showSync(now, state);
        next.querySelector<HTMLElement>('summary')?.focus({ preventScroll: true });
      } catch {
        status('icloud', t('Couldn’t check - try again'));
      } finally {
        check.disabled = false;
      }
      return;
    }
    // Edit unfolds a connected service's saved settings in place.
    const edit = el.closest<HTMLButtonElement>('[data-pconn-edit]');
    if (edit) {
      const form = body.querySelector<HTMLElement>(`#${CSS.escape(edit.getAttribute('aria-controls') ?? '')}`);
      if (!form) return;
      form.hidden = !form.hidden;
      edit.setAttribute('aria-expanded', String(!form.hidden));
      if (!form.hidden) form.querySelector<HTMLInputElement>('input')?.focus();
      return;
    }
    if (el.closest('[data-pconn-sync-off]')) {
      await saveSyncConfig({ enabled: false });
      await mountConnectionsBody(body, host, { onSummary: options.onSummary });
      return;
    }
    if (el.closest('[data-pconn-storage]')) { navigateTo('#/settings?focus=storage-section'); return; }
    const connectKind = el.closest<HTMLElement>('[data-pconn-connect]')?.dataset.pconnConnect;
    const disconnectKind = el.closest<HTMLElement>('[data-pconn-disconnect]')?.dataset.pconnDisconnect;
    const saveKind = el.closest<HTMLElement>('[data-pconn-save]')?.dataset.pconnSave;
    if (!connectKind && !disconnectKind && !saveKind) return;
    const btn = el.closest<HTMLButtonElement>('button');
    if (btn?.disabled) return;
    if (btn) btn.disabled = true;
    try {
      if (connectKind) {
        status(connectKind, t('Opening sign-in…'));
        const row = OAUTH_ROWS.find((r) => r.kind === connectKind);
        const persist = el.closest('[data-pconn-stay]') !== null
          || (body.querySelector<HTMLInputElement>(`[data-pconn-persist="${CSS.escape(connectKind)}"]`)?.checked ?? false);
        // "Stay connected" on a connection made with the person's own app keeps that app.
        const ownApp = conns.get(connectKind)?.config?.clientId;
        if (ownApp && connectKind === 'dropbox') await connectDropbox(persist, undefined, ownApp);
        else if (ownApp && connectKind === 'gdrive' && !isTauriShell()) await connectDriveWeb(persist, ownApp);
        else if (connectKind === 'dropbox' && !dropboxAvailable()) {
          // Bring-your-own app key (no deploy registration): the key rides the
          // grant and is saved with the connection.
          const key = readForm('dropbox').clientId;
          if (!key) {
            status('dropbox', t('Paste your Dropbox App key first'));
            return;
          }
          await connectDropbox(persist, undefined, key);
        } else if (connectKind === 'gdrive' && !isTauriShell() && !driveAvailable()) {
          // Bring-your-own client id (plans/138 Tier D, WP-P3), as for Dropbox.
          const id = readForm('gdrive').clientId;
          if (!id) {
            status('gdrive', t('Paste your Google Client ID first'));
            return;
          }
          await connectDriveWeb(persist, id);
        } else if (row) await row.connect(persist);
      } else if (disconnectKind) {
        if (!(await confirmDisconnect(disconnectKind))) return;
        if (disconnectKind === 's3') await disconnectS3();
        else if (disconnectKind === 'webdav') await disconnectWebdav();
        else if (disconnectKind === 'penpot') await disconnectPenpot();
        else if (disconnectKind === 'mastodon') await disconnectMastodon();
        else if (disconnectKind === 'bluesky') await disconnectBluesky();
        else if (disconnectKind === 'discord') await disconnectDiscord();
        else await OAUTH_ROWS.find((r) => r.kind === disconnectKind)?.disconnect();
      } else if (saveKind === 'penpot') {
        // Two clicks on one button: first "Load projects" (probe the PAT, inject
        // the destination picker IN PLACE - a full re-render would drop the
        // pasted token), then "Connect" once a project is chosen.
        const f = readForm('penpot');
        if (!f.token) {
          status('penpot', t('Paste your Penpot access token first'));
          return;
        }
        let picker = body.querySelector<HTMLSelectElement>('[data-penpot-project]');
        // The second click must connect the token that was PROBED. A token edited after
        // "Load projects" drops the injected picker and probes again, so an unverified
        // token is never saved on the strength of an earlier one's project list.
        if (picker && f.token !== probedPenpotToken) {
          picker.closest('label.pconn-field')?.remove();
          picker = null;
        }
        if (!picker) {
          status('penpot', t('Checking…'));
          const res = await testPenpot(f.token);
          status('penpot', res.note);
          if (!res.ok || !res.projects) return;
          probedPenpotToken = f.token;
          const label = document.createElement('label');
          label.className = 'pconn-field';
          const caption = document.createElement('span');
          caption.textContent = t('Default project');
          const select = document.createElement('select');
          select.className = 'field-input';
          select.dataset.penpotProject = '';
          // The destination is a send-time question now, so no project here is
          // a complete answer - it just means the picker opens on the first one.
          const none = document.createElement('option');
          none.value = '';
          none.textContent = t('Choose at send time');
          select.append(none);
          for (const p of res.projects) {
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = p.name;
            select.append(opt);
          }
          label.append(caption, select);
          const actions = body.querySelector('[data-pconn="penpot"] .pconn-actions');
          actions?.before(label);
          if (btn) btn.textContent = t('Connect');
          return;
        }
        const projectName = picker.selectedOptions[0]?.textContent ?? '';
        const persist = body.querySelector<HTMLInputElement>('[data-pconn-persist="penpot"]')?.checked ?? false;
        // An empty value is "Choose at send time": the token alone connects.
        await connectPenpot(persist, f.token, picker.value ? { id: picker.value, name: projectName } : undefined);
      } else if (saveKind === 'mastodon') {
        const f = readForm('mastodon');
        if (!f.server) {
          status('mastodon', t('Enter your server like mastodon.social'));
          return;
        }
        const persist = body.querySelector<HTMLInputElement>('[data-pconn-persist="mastodon"]')?.checked ?? false;
        status('mastodon', t('Opening sign-in…'));
        await connectMastodon(persist, f.server);
      } else if (saveKind === 'bluesky') {
        const f = readForm('bluesky');
        if (!f.service || !f.identifier || !f.appPassword) {
          status('bluesky', t('Service, handle and app password are required'));
          return;
        }
        const cfg: BlueskyConfig = { service: f.service, identifier: f.identifier, appPassword: f.appPassword };
        status('bluesky', t('Testing…'));
        const res = await testBluesky(cfg);
        status('bluesky', res.note);
        if (!res.ok) return;
        await connectBluesky(cfg, res.handle);
      } else if (saveKind === 'discord') {
        const f = readForm('discord');
        if (!f.url) {
          status('discord', t('Paste the channel webhook URL'));
          return;
        }
        status('discord', t('Testing…'));
        const res = await testDiscord(f.url);
        status('discord', res.note);
        if (!res.ok) return;
        await connectDiscord(f.url, res.name);
      } else if (saveKind === 's3') {
        const f = readForm('s3');
        if (!f.endpoint || !f.bucket || !f.accessKeyId || !f.secretAccessKey) {
          status('s3', t('Endpoint, bucket and both keys are required'));
          return;
        }
        const cfg: S3Config = {
          endpoint: f.endpoint, region: f.region || 'us-east-1', bucket: f.bucket,
          accessKeyId: f.accessKeyId, secretAccessKey: f.secretAccessKey,
          prefix: f.prefix, publicBaseUrl: f.publicBaseUrl,
        };
        status('s3', t('Testing…'));
        const res = await testS3(cfg);
        status('s3', res.note);
        if (!res.ok) return;
        await connectS3(cfg);
      } else if (saveKind === 'webdav') {
        const f = readForm('webdav');
        if (!f.baseUrl || !f.username || !f.appPassword) {
          status('webdav', t('Server URL, username and app password are required'));
          return;
        }
        const cfg: WebdavConfig = { baseUrl: f.baseUrl, username: f.username, appPassword: f.appPassword, folder: f.folder };
        status('webdav', t('Testing…'));
        const res = await testWebdav(cfg);
        status('webdav', res.note);
        if (!res.ok) return;
        await connectWebdav(cfg);
      }
      await mountConnectionsBody(body, host, { onSummary: options.onSummary }); // re-render with the new state
      const changed = connectKind ?? saveKind ?? disconnectKind;
      if (changed) openServiceRow(body, changed);
    } catch (err) {
      const kind = connectKind ?? disconnectKind ?? saveKind ?? '';
      const msg = String((err as Error)?.message || t('That did not work - try again'));
      status(kind, msg.length <= 140 ? msg : t('That did not work - try again'));
    } finally {
      // Also covers the validation early-returns above, which used to leave the
      // button disabled. Harmless after a success re-render (btn is detached).
      if (btn) btn.disabled = false;
    }
  };

  // "Save every export here" (plans/138 A1). Single choice: checking one sets
  // profile.exportHome to that kind; the re-render unchecks every other. Its own
  // change handler - the click handler above ignores it (no connect/disconnect/save
  // attribute), so a toggle never triggers a connect flow.
  body.onchange = async (ev) => {
    const cb = (ev.target as HTMLElement).closest<HTMLInputElement>('[data-pconn-home]');
    if (!cb) return;
    const kind = cb.dataset.pconnHome!;
    const current = await host.profile.get().catch(() => ({}) as Profile);
    const next = { ...current };
    if (cb.checked) next.exportHome = kind;
    else if (current.exportHome === kind) delete next.exportHome;
    try { await host.profile.set(next); } catch { /* storage off - non-fatal */ }
    await mountConnectionsBody(body, host, { onSummary: options.onSummary });   // re-render so the choice stays single
  };
}

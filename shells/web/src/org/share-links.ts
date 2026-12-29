// SPDX-License-Identifier: MPL-2.0
/**
 * org/share-links - the "On this instance" section of the Share dialog.
 *
 * Loaded lazily by src/org/index.ts, and only when a deployment's control plane is
 * present, so a plain (control-plane-free) deployment never touches this file. It
 * builds up to two permission-gated rows, mounted into the generic Share dialog via
 * the lib/share-sections.ts seam:
 *
 *   - Rendered link (needs can['link.create']) - mints an `embed` link whose URL
 *     serves the rendered image itself and stays current. A caller who may also
 *     render on the server (can['export.server']) may let recipients change the
 *     link's inputs: the instance then renders each new set as a new image.
 *   - Guest access (needs can['link.create-guest']) - mints a `guest-edit` link the
 *     recipient can edit for a bounded time, optionally password-protected; their
 *     saves land in the inviter's project. With `invites.links` the sharer may also
 *     let visitors create an account, up to a maximum they choose.
 *     A link that only makes accounts is in org/invite-share.ts.
 *
 * The server draws a rendered link with the instance's own tokens. On a catalog that
 * offers a second design system, the row says so and offers no link while that system is
 * active (lib/design-system/asset-scope.ts `serverDrawsOtherSystem`).
 *
 * Both go through the documented Links API (POST /api/v1/links, same-origin cookie),
 * routed via instanceFetch so a shell pointed at a remote instance mints against
 * THAT instance. Errors surface inline in the row (never an alert()).
 *
 * Comments describe a generic "instance" capability, never a specific product.
 */

import { instanceFetch, instancePath } from '../lib/instance.ts';
import { openDB } from '../bridge/db.ts';
import { serverDrawsOtherSystem } from '../lib/design-system/asset-scope.ts';
import { governedParamKeys } from '../lib/input-policy.ts';
import { getTool } from '../bridge/tool-loader.ts';
import type { ShareSectionContext } from '../lib/share-sections.ts';
import type { OrgConfig } from './index.ts';
import { t, tRaw } from '../i18n.ts';
import { escape } from '../utils.ts';
import { announce } from '../a11y.ts';
import { helpTip } from '../components/help-tip.ts';

// ── Pure helpers (exported for tests) ─────────────────────────────────────────

/** Which instance rows a caller's capabilities permit, and whether the rendered
 *  link may be opened to its recipients' inputs (the instance asks for
 *  export.server, because a link only hands on what its maker can do). Pure. */
export function instanceShareRows(can: Record<string, boolean> | undefined): { rendered: boolean; guest: boolean; open: boolean } {
  return {
    rendered: !!can?.['link.create'],
    guest: !!can?.['link.create-guest'],
    open: !!can?.['link.create'] && !!can?.['export.server'],
  };
}

/** True when at least one instance row is permitted (so the section renders). Pure. */
export function hasInstanceShareRows(can: Record<string, boolean> | undefined): boolean {
  const rows = instanceShareRows(can);
  return rows.rendered || rows.guest;
}

/**
 * Split the dialog's serialised "key=value" parts into a Links-API target: the
 * export `format` (if present) is lifted out of the params into its own field, the
 * rest become `params`. Reuses exactly the parts the Share dialog already built, so
 * a minted link carries the same state as a copied one. Pure.
 */
export function targetFromBaseParts(baseParts: readonly string[]): { params: Record<string, string>; format?: string } {
  const params: Record<string, string> = {};
  let format: string | undefined;
  for (const part of baseParts) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    // Some callers write the parts with URLSearchParams, which spells a space "+".
    // Every writer spells a real plus "%2B", so a bare one is always a space.
    const key = decodeURIComponent(part.slice(0, eq).replaceAll('+', ' '));
    const value = decodeURIComponent(part.slice(eq + 1).replaceAll('+', ' '));
    if (key === 'format') { format = value; continue; }
    params[key] = value;
  }
  return { params, format };
}

// ── Link minting ──────────────────────────────────────────────────────────────

interface MintTarget { toolId: string; params?: Record<string, string>; format?: string; open?: boolean }
interface MintBody {
  kind: 'embed' | 'share' | 'download' | 'guest-edit';
  target: MintTarget;
  ttlHours?: number;
  password?: string;
  /** Visitors may create an account from this guest link, at most `maxPeople` of them. */
  accounts?: { maxPeople: number | null };
}
interface MintResult { id: string; url: string; expiresAt?: string }

/** The target minus the params this caller's policy locks or hides (by input id
 *  or urlKey alias). The manifest names the aliases; when it cannot be read the
 *  target passes unchanged, and the instance's own refusal still stands. */
export async function withoutGovernedParams(target: MintTarget): Promise<MintTarget> {
  if (!target.params) return target;
  let inputs: ReadonlyArray<{ id: string; urlKey?: string }> = [];
  try {
    inputs = (await getTool(target.toolId)).manifest.inputs ?? [];
  } catch {
    return target;
  }
  const drop = governedParamKeys(target.toolId, inputs);
  if (!drop.size) return target;
  const params = Object.fromEntries(Object.entries(target.params).filter(([key]) => !drop.has(key)));
  return { ...target, params };
}

/** The rendered link's mint body. `open` lets recipients change its inputs: the
 *  instance renders each new set in the link's address as a new image, within
 *  the tool's policy. Pure. */
export function renderedMintBody(target: MintTarget, open: boolean): MintBody {
  return { kind: 'embed', target: open ? { ...target, open: true } : target };
}

/** The refusal a person reads in place of "Get link" while another design system is
 *  active: what the instance draws with, and how to make a link. Pure. */
export function renderedLinkHeldText(own: string): string {
  return own
    ? tRaw('This instance draws rendered links in {name}. Switch to {name} to make one.', { name: own })
    : tRaw("This instance draws rendered links in its own design system. Switch to that one to make one.");
}

/** A refusal, with the instance's own code when it gave one. */
export class MintError extends Error {
  readonly code: string;
  constructor(status: number, code: string) { super(`${status} ${code}`); this.code = code; }
}

export async function post(path: string, body: unknown): Promise<unknown> {
  const res = await instanceFetch(instancePath(path), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as { error?: { code?: unknown } } | null;
  if (!res.ok) throw new MintError(res.status, typeof data?.error?.code === 'string' ? data.error.code : '');
  return data;
}

async function mintLink(body: MintBody): Promise<MintResult> {
  const data = (await post('/api/v1/links', body)) as MintResult | null;
  if (typeof data?.url !== 'string') throw new Error('bad-response');
  return data;
}

/** How many accounts the field allows: null for an empty field, undefined for
 *  anything the instance would refuse. */
export function readMaxAccounts(field: Pick<HTMLInputElement, 'value' | 'validity'>): number | null | undefined {
  if (field.validity?.badInput) return undefined;
  const typed = field.value.trim();
  if (!typed) return null;
  const n = Number(typed);
  return Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : undefined;
}
export const maxAccountsRule = (): string => t('Enter a whole number from 1 to 10,000, or leave the maximum empty.');

/** Hold a row's controls still while its link is made, so the link that comes back is
 *  the one the row describes. Returns the release. */
export function lockWhileCreating(row: HTMLElement, btn: HTMLButtonElement): () => void {
  const held = [...row.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLButtonElement>('input,select,button')].filter((c) => !c.disabled);
  const label = btn.textContent;
  for (const c of held) c.disabled = true;
  btn.textContent = t('Creating…');
  return () => {
    for (const c of held) c.disabled = false;
    btn.textContent = label;
  };
}
export const partsChanged = (): string => t('What the link carries has changed. Create the link again.');

/** The "Maximum accounts" field a link that makes accounts offers. */
export const maxAccountsHtml = (labelStyle: string, width: string): string =>
  `<label style="${labelStyle}">${escape(t('Maximum accounts'))} ` +
    `<input type="number" data-max-accounts class="field-input field-input--sm" min="1" max="10000" step="1" inputmode="numeric" placeholder="${escape(t('No limit'))}" style="width:${width}">` +
  `</label>`;

/** What a person reads when a link that makes accounts was refused. */
export function accountLinkError(e: unknown): string {
  const code = e instanceof MintError ? e.code : '';
  if (code === 'TOOL_NOT_FOR_NEW_PEOPLE') return t('Only some groups can use this tool, so this link would not work for new people.');
  if (code === 'INVITES_NOT_ALLOWED') return t('You can no longer invite people here.');
  if (code === 'LINK_TOO_LONG') return t('A link that creates accounts cannot last that long here. Choose an earlier expiry.');
  return t('Could not create the link. Try again.');
}

// ── DOM ─────────────────────────────────────────────────────────────────────

/** A ready-to-copy URL field + copy button, hidden until a link is minted. Reuses
 *  the dialog's own row classes so it reads as native chrome. */
export function makeResultRow(copy: (text: string) => Promise<void>, failed: (msg: string) => void): { el: HTMLElement; show(url: string): void } {
  const el = document.createElement('div');
  el.className = 'share-link-row';
  el.hidden = true;
  el.style.marginTop = '.5rem';
  el.innerHTML =
    `<input type="text" class="share-link-field" readonly aria-label="${escape(t('Instance link'))}">` +
    `<button type="button" class="share-copy-btn">${escape(t('Copy'))}</button>`;
  const field = el.querySelector<HTMLInputElement>('.share-link-field')!;
  const btn = el.querySelector<HTMLButtonElement>('.share-copy-btn')!;
  btn.addEventListener('click', async () => {
    try { await copy(field.value); }
    catch {
      field.focus();
      field.select();
      failed(t('Could not copy the link. It is selected, so you can copy it by hand.'));
      return;
    }
    announce(t('Link copied'));
    const prev = btn.textContent;
    btn.textContent = t('Copied!');
    setTimeout(() => { btn.textContent = prev; }, 1500);
  });
  return {
    el,
    show(url: string) { field.value = url; el.hidden = false; field.focus(); field.select(); field.scrollLeft = 0; },
  };
}

/** A small inline error line (house style - never alert()). */
export function makeErrorLine(): { el: HTMLElement; set(msg: string): void; clear(): void } {
  const el = document.createElement('p');
  el.className = 'share-instance-error';
  el.setAttribute('role', 'status');
  el.hidden = true;
  el.style.cssText = 'margin:.4rem 0 0;color:hsl(var(--destructive-text));font-size:12px';
  return {
    el,
    set(msg: string) { el.textContent = msg; el.hidden = false; announce(msg, { assertive: true }); },
    clear() { el.hidden = true; el.textContent = ''; },
  };
}

/** The way to the console's list of invite links, for a person who can open the People view there. */
export function makeManageLine(can: Record<string, boolean> | undefined): { el: HTMLElement; show(on: boolean): void } {
  const el = document.createElement('p');
  el.style.cssText = 'margin:.4rem 0 0;font-size:13px';
  el.hidden = true;
  const link = document.createElement('a');
  link.href = instancePath('/admin#/users?tab=invitations');
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = t('See who joined or turn off the link');
  el.append(link);
  return { el, show(on) { el.hidden = !(on && can?.['user.invite']); } };
}

/** Replace the Rendered link row's offer with why it is not offered. The server renders with
 *  the instance's tokens and cannot read a design system held in this browser, so a link made
 *  now would come out in the instance's colours while the person looks at another's. */
function holdRenderedLink(row: HTMLElement, own: string, ctx: ShareSectionContext): void {
  const name = document.createElement('div');
  name.className = 'share-option';
  const strong = document.createElement('strong');
  strong.style.fontWeight = '650';
  strong.textContent = t('Rendered link');
  name.append(strong);
  const why = document.createElement('p');
  why.style.cssText = 'margin:.25rem 0 0;font-size:13px;color:hsl(var(--muted-foreground))';
  why.textContent = `${renderedLinkHeldText(own)} `;
  const link = document.createElement('a');
  link.href = '#/settings?focus=design-systems-section';
  link.textContent = t('Design systems');
  link.addEventListener('click', () => ctx.close?.());
  why.append(link);
  row.classList.add('share-instance-held');
  row.replaceChildren(name, why);
}

/**
 * Build the "On this instance" section, or null when the caller may create no
 * instance links (so the dialog adds nothing - dormant even for a signed-in member
 * without link permissions).
 */
export function buildInstanceShareSection(ctx: ShareSectionContext, config: OrgConfig, readHold: () => Promise<{ own: string } | null> = renderedLinkHold, current: () => boolean = () => true): HTMLElement | null {
  const can = (config as OrgConfig & { can?: Record<string, boolean> }).can;
  const rows = instanceShareRows(can);
  if (!current() || (!rows.rendered && !rows.guest)) return null;
  const toolId = ctx.toolId;
  if (!toolId) return null; // no tool to target - nothing to mint

  const { params, format: parsedFormat } = targetFromBaseParts(ctx.baseParts);
  const format = ctx.currentFormat || parsedFormat;
  const target: MintTarget = { toolId, params, ...(format ? { format } : {}) };
  const instanceName = config.instance?.name || '';

  const section = document.createElement('section');
  section.className = 'share-instance';
  section.style.cssText = 'margin-top:.9rem;padding-top:.8rem;border-top:1px solid hsl(var(--border))';

  const heading = instanceName
    ? tRaw('On {name}', { name: instanceName })
    : t('On this instance');
  section.innerHTML = `<h3 class="dialog-subhead">${escape(heading)}</h3>`;

  // ── Rendered link ───────────────────────────────────────────────────────────
  if (rows.rendered) {
    const tip = helpTip(t('A link that opens the rendered image directly.'));
    const row = document.createElement('div');
    row.className = 'share-instance-row';
    row.style.marginBottom = rows.guest ? '.9rem' : '0';
    // The opt-in to open the link to its recipients' inputs, only for a caller
    // the instance would let open one.
    const openTip = rows.open ? helpTip(t('Anyone with the link can change its inputs and get a new image. Locked inputs stay as set.')) : null;
    row.innerHTML =
      `<div class="share-option help-tip-host">` +
        `<strong style="font-weight:650">${escape(t('Rendered link'))}</strong>` +
        `<button type="button" class="btn btn--sm" data-act="mint-rendered">${escape(t('Get link'))}</button>` +
        tip.button + tip.pop +
      `</div>` +
      (openTip
        ? `<div class="share-option help-tip-host">` +
            `<label style="display:inline-flex;align-items:center;gap:.4rem;font-size:13px">` +
              `<input type="checkbox" data-rendered-open> ${escape(t('Recipients can change the inputs'))}` +
            `</label>` + openTip.button + openTip.pop +
          `</div>`
        : '');
    const openBox = row.querySelector<HTMLInputElement>('[data-rendered-open]');
    const err = makeErrorLine();
    const result = makeResultRow(ctx.copy, err.set);
    row.append(result.el, err.el);
    // A link already shown no longer matches a changed choice.
    openBox?.addEventListener('change', () => { result.el.hidden = true; });
    const btn = row.querySelector<HTMLButtonElement>('[data-act="mint-rendered"]')!;
    // The row reads as usual straight away, so the section mounts when it always did and a
    // catalog with one design system never changes. The read below can only replace the row.
    const held = async (): Promise<boolean> => {
      const hold = await readHold();
      if (hold) holdRenderedLink(row, hold.own, ctx);
      return !!hold;
    };
    void held();
    btn.addEventListener('click', async () => {
      // Asked again here, because the design system may have changed since the row was drawn.
      if (await held()) return;
      err.clear();
      btn.disabled = true;
      const label = btn.textContent;
      btn.textContent = t('Creating…');
      try {
        // The instance refuses any supplied locked or hidden param and bakes
        // locked values itself, so the mint carries only what the caller may set.
        const { url } = await mintLink(renderedMintBody(await withoutGovernedParams(target), !!openBox?.checked));
        result.show(url);
      } catch {
        err.set(t('Could not create the link. Try again.'));
      } finally {
        btn.disabled = false;
        btn.textContent = label;
      }
    });
    section.appendChild(row);
  }

  // ── Guest access ────────────────────────────────────────────────────────────
  if (rows.guest) {
    // Plan 75 J8's copy: a guest's work stays on their device (there is no save-back
    // yet), so the tip never promises that their saves reach the sender.
    const tip = helpTip(t('The recipient can open this tool until the link ends. Their changes stay with them.'));
    // The instance answers `links` only for someone whose links it lets make accounts.
    const accountsTip = config.invites?.links === true
      ? helpTip(tRaw('Visitors sign in with a provider that {name} accepts. They keep the account after the link ends.', { name: instanceName || t('this instance') })) : null;
    const row = document.createElement('div');
    row.className = 'share-instance-row';
    // TTL options (hours); 72h is the default per the contract.
    const ttls: Array<{ h: number; label: string }> = [
      { h: 24, label: t('24 hours') },
      { h: 72, label: t('72 hours') },
      { h: 168, label: t('7 days') },
    ];
    row.innerHTML =
      `<div class="share-option help-tip-host">` +
        `<strong style="font-weight:650">${escape(t('Guest access'))}</strong>` +
        tip.button + tip.pop +
      `</div>` +
      (accountsTip
        ? `<div class="share-option help-tip-host">` +
            `<label style="display:inline-flex;align-items:center;gap:.4rem;font-size:13px">` +
              `<input type="checkbox" data-guest-accounts> ${escape(t('Allow visitors to create an account'))}` +
            `</label>` + accountsTip.button + accountsTip.pop +
          `</div>`
        : '') +
      `<div style="display:flex;align-items:center;gap:.5rem;flex-wrap:wrap">` +
        `<label style="display:inline-flex;align-items:center;gap:.35rem;font-size:13px">${escape(t('Expires in'))} ` +
          `<select data-guest-ttl class="field-select field-select--sm field-select--auto">` +
            ttls.map(o => `<option value="${o.h}"${o.h === 72 ? ' selected' : ''}>${escape(o.label)}</option>`).join('') +
          `</select>` +
        `</label>` +
        (accountsTip ? maxAccountsHtml('display:none;align-items:center;gap:.35rem;font-size:13px', '6.5rem') : '') +
        `<button type="button" class="btn btn--sm" data-act="mint-guest">${escape(t('Create guest link'))}</button>` +
      `</div>` +
      // Box recipe from the shared .field-input primitive (styles/parts/fields.css);
      // only the row's own top gap stays local - no view sheet reaches this node.
      `<input type="password" data-guest-pw class="field-input" autocomplete="off" spellcheck="false" placeholder="${escape(t('Password (optional)'))}" aria-label="${escape(t('Password (optional)'))}" ` +
        `style="margin-top:.5rem">`;
    const err = makeErrorLine();
    const result = makeResultRow(ctx.copy, err.set);
    const manage = makeManageLine(can);
    row.append(result.el, manage.el, err.el);
    const btn = row.querySelector<HTMLButtonElement>('[data-act="mint-guest"]')!;
    const ttlSel = row.querySelector<HTMLSelectElement>('[data-guest-ttl]')!;
    const pw = row.querySelector<HTMLInputElement>('[data-guest-pw]')!;
    const accountsBox = row.querySelector<HTMLInputElement>('[data-guest-accounts]');
    const max = row.querySelector<HTMLInputElement>('[data-max-accounts]');
    const withdraw = (): void => { result.el.hidden = true; manage.show(false); };
    if (accountsBox) {
      accountsBox.addEventListener('change', () => { max!.closest('label')!.style.display = accountsBox.checked ? 'inline-flex' : 'none'; });
      // A link already shown must not lend its account rules to a changed choice.
      row.addEventListener('input', (e) => { if (!result.el.contains(e.target as Node)) withdraw(); });
    }
    let parts = 0;
    ctx.onPartsChange?.(() => { parts += 1; withdraw(); });
    // The row reads as usual straight away, so the section mounts when it always did and a
    // catalog with one design system never changes. The read below can only replace the row.
    const held = async (): Promise<boolean> => {
      const hold = await readHold();
      if (hold) holdRenderedLink(row, hold.own, ctx);
      return !!hold;
    };
    void held();
    btn.addEventListener('click', async () => {
      // Asked again here, because the design system may have changed since the row was drawn.
      if (await held()) return;
      err.clear();
      const withAccounts = !!accountsBox?.checked;
      const maxPeople = withAccounts ? readMaxAccounts(max!) : null;
      if (maxPeople === undefined) { err.set(maxAccountsRule()); max!.focus(); return; }
      const unlock = lockWhileCreating(row, btn);
      const asked = parts;
      try {
        if (!current()) throw new Error('another workspace');
        const ttlHours = Number(ttlSel.value) || 72;
        const password = pw.value.trim();
        const { url } = await mintLink({
          kind: 'guest-edit',
          // Read now, so a personal field the person ticked since is in the link.
          target: { ...target, params: targetFromBaseParts(ctx.baseParts).params },
          ttlHours,
          ...(password ? { password } : {}),
          ...(withAccounts ? { accounts: { maxPeople } } : {}),
        });
        if (asked !== parts) { err.set(partsChanged()); return; }
        result.show(url);
        manage.show(withAccounts);
      } catch (e) {
        err.set(withAccounts ? accountLinkError(e) : t('Could not create the link. Try again.'));
      } finally {
        unlock();
      }
    });
    section.appendChild(row);
  }

  return section;
}

/** What the section needs to know about the design system in use, read once per open. */
export async function renderedLinkHold(): Promise<{ own: string } | null> {
  try {
    return await serverDrawsOtherSystem(await openDB());
  } catch {
    return null;
  }
}

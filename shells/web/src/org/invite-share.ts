// SPDX-License-Identifier: MPL-2.0
/**
 * invite-share - "Invite new people" in a tool's Share dialog.
 *
 * Makes an invite link (lolly-work access/join-links.ts, POST /api/v1/invite-links):
 * one address for a whole team. Each person creates an account with a sign-in the
 * instance accepts, then this tool opens with the inputs it was shared with. The
 * instance answers `invites.links` for someone whose links may do that. Where it also
 * has guest links, the Guest access row (org/share-links.ts) offers the same choice, so
 * this section stays away and there is one way to do the job.
 *
 * Registered by org/index.ts through the lib/share-sections.ts seam, above the dialog's
 * link rows. The docked Share panel rebuilds its sections on every edit, so what the
 * person chose is kept here; a link made before the edit is not, because the edit
 * changed what the link should open.
 */
import { t } from '../i18n.ts';
import { createShareSection } from '../components/share-section.ts';
import { escape as esc } from '../utils.ts';
import type { ShareSectionContext } from '../lib/share-sections.ts';
import type { OrgConfig } from './index.ts';
import {
  accountLinkError, makeErrorLine, makeManageLine, makeResultRow, maxAccountsHtml, maxAccountsRule, post, readMaxAccounts, targetFromBaseParts,
} from './share-links.ts';

const DAY = 86_400_000;
const chosen = { days: 7, max: '' };

/** Whether this person's Share dialog offers an invite link. Pure. */
export function offersInviteLink(config: OrgConfig | null | undefined): boolean {
  return config?.invites?.links === true && config.can?.['link.create-guest'] !== true;
}

export function buildInviteShareSection(ctx: ShareSectionContext, config: OrgConfig | null): HTMLElement | null {
  const toolId = ctx.toolId;
  if (!toolId || !config || !offersInviteLink(config)) return null;
  const { section, body } = createShareSection(t('Invite new people'), 'users', { className: 'share-invite' });

  const what = document.createElement('p');
  what.style.cssText = 'margin:0 0 .6rem;font-size:13px;color:hsl(var(--muted-foreground))';
  what.textContent = t('Send one link to your whole team. Each person creates an account, then this tool opens with your settings.');

  const row = document.createElement('div');
  row.style.cssText = 'display:grid;grid-template-columns:max-content minmax(0,1fr);align-items:center;gap:.6rem .9rem;font-size:13px';
  const lasts: Array<[number, string]> = [[1, t('24 hours')], [7, t('7 days')], [30, t('30 days')], [90, t('90 days')]];
  row.innerHTML =
    `<label style="display:contents">${esc(t('Expires in'))} ` +
      `<select data-invite-days class="field-select field-select--sm" style="width:8rem">` +
        lasts.map(([d, label]) => `<option value="${d}"${d === chosen.days ? ' selected' : ''}>${esc(label)}</option>`).join('') +
      `</select>` +
    `</label>` +
    maxAccountsHtml('display:contents', '8rem') +
    `<button type="button" class="btn btn--primary btn--sm" data-act="mint-invite" style="grid-column:1/-1;justify-self:start">${esc(t('Create invite link'))}</button>`;
  const days = row.querySelector<HTMLSelectElement>('[data-invite-days]')!;
  const max = row.querySelector<HTMLInputElement>('[data-max-accounts]')!;
  const btn = row.querySelector<HTMLButtonElement>('[data-act="mint-invite"]')!;
  max.value = chosen.max;

  const result = makeResultRow(ctx.copy);
  const err = makeErrorLine();
  const manage = makeManageLine(config.can);
  body.append(what, row, result.el, manage.el, err.el);

  row.addEventListener('input', () => {
    chosen.days = Number(days.value) || 7;
    chosen.max = max.value;
    // A link already shown no longer matches a changed choice, so Create comes back.
    result.el.hidden = true;
    manage.show(false);
    btn.hidden = false;
  });
  btn.addEventListener('click', async () => {
    err.clear();
    const maxPeople = readMaxAccounts(max);
    if (maxPeople === undefined) { err.set(maxAccountsRule()); max.focus(); return; }
    btn.disabled = true;
    const label = btn.textContent;
    btn.textContent = t('Creating…');
    try {
      const { params } = targetFromBaseParts(ctx.baseParts);
      const made = (await post('/api/v1/invite-links', {
        opens: { toolId, params },
        maxPeople,
        expiresAt: new Date(Date.now() + chosen.days * DAY).toISOString(),
      })) as { link?: { url?: unknown } } | null;
      if (typeof made?.link?.url !== 'string') throw new Error('bad-response');
      result.show(made.link.url);
      manage.show(true);
      btn.hidden = true; // Copy is the next step, so it is the one button left
    } catch (e) {
      err.set(accountLinkError(e));
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
  });
  return section;
}

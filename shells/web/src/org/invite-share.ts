// SPDX-License-Identifier: MPL-2.0
/**
 * invite-share - "Invite new people" in a tool's Share dialog.
 *
 * Makes an invite link (lolly-work access/join-links.ts, POST /api/v1/invite-links):
 * one address for a whole team. Each person creates an account with a sign-in the
 * instance accepts, then this tool opens with the inputs it was shared with. The
 * instance answers `invites.links` for someone whose links may do that. A guest link
 * can offer visitors an account too (the Guest access row in org/share-links.ts).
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
  accountLinkError, lockWhileCreating, makeErrorLine, makeManageLine, makeResultRow, maxAccountsHtml, maxAccountsRule, partsChanged, post,
  readMaxAccounts, targetFromBaseParts,
} from './share-links.ts';

const DAY = 86_400_000;
const chosen = { days: 7, max: '' };

/** `current` answers whether `config` still belongs to the workspace requests go to. */
export function buildInviteShareSection(ctx: ShareSectionContext, config: OrgConfig | null, current: () => boolean = () => true): HTMLElement | null {
  const toolId = ctx.toolId;
  if (!toolId || config?.invites?.links !== true || !current()) return null;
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

  const err = makeErrorLine();
  const result = makeResultRow(ctx.copy, err.set);
  const manage = makeManageLine(config.can);
  body.append(what, row, result.el, manage.el, err.el);

  // A link already shown no longer matches a changed choice, so Create comes back.
  const withdraw = (): void => { result.el.hidden = true; manage.show(false); btn.hidden = false; };
  row.addEventListener('input', () => {
    chosen.days = Number(days.value) || 7;
    chosen.max = max.value;
    withdraw();
  });
  let parts = 0;
  ctx.onPartsChange?.(() => { parts += 1; withdraw(); });
  btn.addEventListener('click', async () => {
    err.clear();
    const maxPeople = readMaxAccounts(max);
    if (maxPeople === undefined) { err.set(maxAccountsRule()); max.focus(); return; }
    const unlock = lockWhileCreating(row, btn);
    const asked = parts;
    try {
      if (!current()) throw new Error('another workspace');
      const { params } = targetFromBaseParts(ctx.baseParts);
      const made = (await post('/api/v1/invite-links', {
        opens: { toolId, params },
        maxPeople,
        expiresAt: new Date(Date.now() + chosen.days * DAY).toISOString(),
      })) as { link?: { url?: unknown } } | null;
      if (typeof made?.link?.url !== 'string') throw new Error('bad-response');
      if (asked !== parts) { err.set(partsChanged()); return; }
      result.show(made.link.url);
      manage.show(true);
      btn.hidden = true; // Copy is the next step, so it is the one button left
    } catch (e) {
      err.set(accountLinkError(e));
    } finally {
      unlock();
    }
  });
  return section;
}

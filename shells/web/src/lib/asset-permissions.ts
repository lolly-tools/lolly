// SPDX-License-Identifier: MPL-2.0
/** Permission text for the existing asset rows, picker badge and export notice. */
import { assetUse, readAssetRightsRecord, type AssetRightsMeta } from '../../../../engine/src/asset-rights.ts';
import { t, tRaw } from '../i18n.ts';
import { escape as escapeText } from '../utils.ts';
import { formatWrittenDate } from './meta-dates.ts';
import { metaRow } from './meta-rows.ts';

export function assetPermissionRows(meta: AssetRightsMeta | undefined): string {
  const record = readAssetRightsRecord(meta?.rights);
  const holder = record?.creators.find(party => party.role === 'owner' && party.name.trim())?.name.trim();
  return (record?.grants ?? []).filter(grant => grant.kind === 'specific-permission').map(grant => {
    const permission = holder && grant.expires
      ? tRaw('Permission from {holder}, until {date}', { holder, date: formatWrittenDate(grant.expires) })
      : holder ? tRaw('Permission from {holder}', { holder }) : t('Permission recorded');
    const facts = [permission, grant.scope, ...(grant.recipients ?? []), grant.territory ?? ''];
    if (!holder && grant.expires) facts.push(formatWrittenDate(grant.expires));
    return metaRow(null, t('Permission recorded'), facts.filter(Boolean).map(escapeText).join(' · '));
  }).join('');
}

/** The shell supplies time; this text never grants or refuses access. */
export function assetTermEnded(meta: AssetRightsMeta | undefined, at: string): string {
  const use = assetUse(meta, { at });
  return use.judged && !use.usable ? t('Term ended') : '';
}

export function assetTermNotice(id: string, meta: AssetRightsMeta | undefined, at: string): string {
  const use = assetUse(meta, { at });
  if (!use.judged || use.usable) return '';
  return [t('Term ended'), id, use.until ? formatWrittenDate(use.until) : ''].filter(Boolean).join(' · ');
}

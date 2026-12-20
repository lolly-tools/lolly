// SPDX-License-Identifier: MPL-2.0
import { deriveExportFilename, matchesShowIf } from '@lolly/engine';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { mountModal } from '../components/modal.ts';
import { tRaw as t } from '../i18n.ts';
import { collisions, samples, type OutputShape } from '../lib/repeat-production.ts';
import type { BatchRow } from './batch.ts';
import { chooseFormat, getTool, isExportable } from './render-export.ts';
import { missingRowField, rowInputs } from './model.ts';
import { normalizedOutputName, statedOutputName, rowSize, toPreflightManifest } from './preflight-rows.ts';
import { onAccountScopeChange } from '../lib/account-scope.ts';
import { isBatchFile } from './file-source.ts';

export interface Candidate extends BatchRow { uid: string; templateVersion?: string; manifest: ToolManifest | null; sourceAssetId?: string }
interface Check { format?: string; changed?: boolean; uid: string; name: string; issue: string; size: string }

function outputName(row: Candidate, format: string) {
  return statedOutputName(row, format) ?? normalizedOutputName(
    (row.manifest && deriveExportFilename(row.manifest, row.values)) ?? row.toolId, row, format);
}

export async function inspect(row: Candidate, defaults: OutputShape, host: HostV1, load = getTool): Promise<Check> {
  const { uid, toolId, manifest, values } = row;
  let size = '';
  const fail = (issue: string) => ({ uid, issue, size, name: row.filename || toolId });
  if (!toolId || !manifest) return fail(t('Choose a template.'));
  try {
    const { width, height, dpi } = rowSize(row, toPreflightManifest(manifest), defaults);
    size = [width.value || t('Auto'), height.value || t('Auto')].join(' × ') + ' ' + width.unit + (width.unit !== 'px' ? ' · ' + dpi + ' DPI' : '');
    const tool = await load(toolId, row.artifactDigest);
    if (tool.manifest.version !== manifest.version || tool.artifactDigest !== row.artifactDigest) return fail(t('Template changed. Review the new version.'));
    const requested = row.format || defaults.format;
    const format = chooseFormat(manifest, requested);
    if (!isExportable(manifest) || format.replace(/^jpg$/, 'jpeg') !== requested.replace(/^jpg$/, 'jpeg')) return fail(t('Choose a supported format for this row.'));
    const inputs = rowInputs(row);
    const fields = Object.fromEntries(inputs.map(input => [input.id, values[input.id] ?? input.default]));
    for (const input of inputs) {
      if (!matchesShowIf(input.showIf, fields)) continue;
      const source = values[input.id] ?? input.default;
      if (!input.bindToProfile && missingRowField(row, input)) {
        return fail(t('Missing source') + ' · ' + (input.label || input.id));
      }
      if (!source || (input.type !== 'asset' && input.type !== 'file')) continue;
      for (const item of input.type === 'file' && input.multiple && Array.isArray(source) ? source : [source]) {
        if (input.type === 'file' && item && typeof item === 'object' && 'bytes' in item && item.bytes instanceof Uint8Array) continue;
        const id = isBatchFile(item) ? item.batchFileId : typeof item === 'string' ? item :
          item && typeof item === 'object' && 'id' in item ? item.id : null;
        if (typeof id !== 'string') return fail(t('Choose the original file again.'));
        if (!/^(https?:|data:|\/t\/)/.test(id) && !await host.assets.get(id)) return fail(t('Missing asset'));
      }
    }
    const name = outputName(row, format);
    const changed = !!row.templateVersion && row.templateVersion !== manifest.version;
    return { uid, name, size, format, changed, issue: changed ? t('Template changed. Check the preview and select to include.') : '' };
  } catch (error) {
    return fail(error instanceof Error ? error.message : t('Missing template or asset'));
  }
}

export function button(label: string, action: () => void) {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = 'btn btn--sm';
  node.textContent = label;
  node.onclick = action;
  return node;
}

export async function review<R extends Candidate>(rows: R[], defaults: OutputShape, host: HostV1, destination: string,
  preview: (uid: string) => void, edit: (uid: string) => void, connected: () => boolean, force = false, load = getTool): Promise<R[]> {
  const checks: Check[] = [];
  for (const row of rows) {
    if (!connected()) return [];
    checks.push(await inspect(row, defaults, host, load));
  }
  if (!connected()) return [];
  if (!force && rows.length === 1 && !checks[0]?.issue) return rows;
  return new Promise(resolve => {
    const title = t('Review outputs');
    const modal = mountModal<R[]>('<h2></h2><p role="status"></p><div data-samples></div><ol></ol><footer></footer>', {
      className: 'modal repeat-review', ariaLabel: title, onClose: result => { release(); resolve(result ?? []); },
    });
    const release = onAccountScopeChange(() => modal.close(undefined, { immediate: true }));
    const root = modal.el;
    root.querySelector('h2')!.textContent = title;
    const included = new Set(checks.filter(c => !c.issue).map(c => c.uid));
    const overrides = new Map<string, string>();
    const ready = () => rows.filter(row => included.has(row.uid)).map(row =>
      overrides.has(row.uid) ? { ...row, filename: overrides.get(row.uid) } : row);
    const proceed = button(t('Continue to export settings'), () => modal.close(ready()));
    const labels = checks.map((check, index) => {
      const li = document.createElement('li');
      const label = document.createElement('label');
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = included.has(check.uid);
      box.disabled = !!check.issue && !check.changed;
      box.onchange = () => {
        if (box.checked) included.add(check.uid);
        else included.delete(check.uid);
        sync();
      };
      const text = document.createElement('span');
      label.append(box, text);
      const editButton = button(t('Edit row'), () => { modal.close(undefined, { immediate: true }); edit(check.uid); });
      editButton.setAttribute('aria-label', t('Edit row') + ' · ' + check.name);
      li.append(label, editButton);
      if (check.format) {
        const format = check.format;
        const row = rows[index]!;
        const name = document.createElement('input');
        name.value = row.filename ?? '';
        name.hidden = true;
        name.setAttribute('aria-label', t('File name') + ' · ' + check.name);
        name.oninput = () => {
          overrides.set(row.uid, name.value);
          check.name = outputName({ ...row, filename: name.value }, format);
          sync();
        };
        const rename = button(t('Rename'), () => {
          name.hidden = !name.hidden;
          rename.setAttribute('aria-expanded', String(!name.hidden));
          if (!name.hidden) name.focus();
        });
        rename.setAttribute('aria-expanded', 'false');
        rename.setAttribute('aria-label', t('Rename') + ' · ' + check.name);
        li.append(rename, name);
      }
      if (check.changed) li.append(button(t('Preview changed template'), () => preview(check.uid)));
      root.querySelector('ol')!.append(li);
      return { text, check };
    });
    const byId = new Map(labels.map(entry => [entry.check.uid, entry]));
    function sync() {
      const selected = ready();
      const duplicates = collisions(checks.filter(c => included.has(c.uid)));
      let seq = 0;
      for (const { text, check } of labels) {
        const prefix = included.has(check.uid) ? String(++seq).padStart(Math.max(2, String(selected.length).length), '0') + '-' : '';
        text.textContent = [prefix + check.name, check.size, check.issue || (duplicates.has(check.uid) ? t('Duplicate name') : '')].filter(Boolean).join(' · ');
      }
      root.querySelector('p')!.textContent = t('{n} of {total} selected', { n: selected.length, total: rows.length }) +
        ' · ' + destination + (duplicates.size ? ' · ' + t('Rename or exclude duplicate files.') : '');
      root.querySelector('[data-samples]')!.replaceChildren(...samples(selected).map((row, index) =>
        button((index ? t('Preview') : t('Preview longest text')) + ' · ' + byId.get(row.uid)!.text.textContent, () => preview(row.uid))));
      proceed.disabled = !selected.length || !!duplicates.size;
    }
    root.querySelector('footer')!.append(button(t('Cancel'), () => modal.close()), proceed);
    sync();
    root.querySelector('button')?.focus();
  });
}

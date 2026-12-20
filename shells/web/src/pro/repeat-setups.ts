// SPDX-License-Identifier: MPL-2.0
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { mountModal } from '../components/modal.ts';
import { tRaw as t } from '../i18n.ts';
import { singleRun, remember, setupFor, setupHistory, type OutputShape, type Setup } from '../lib/repeat-production.ts';
import { getTool } from './render-export.ts';
import { button, type Candidate } from './repeat-review.ts';
import { chooseSourceAssetField } from './source-asset.ts';
import { currentAccountScopeKey, onAccountScopeChange } from '../lib/account-scope.ts';

export function wireSetups(root: HTMLElement, menu: HTMLElement, host: HostV1, defaults: OutputShape,
  scope: () => Candidate[], before: () => void, changed: () => void, busy: () => boolean, load = getTool) {
  const open = (shortcut = false) => {
    if (busy()) return;
    const history = setupHistory(host.state);
    const account = currentAccountScopeKey();
    const rows = scope();
    const targets = rows.filter(r => r.toolId || r.sourceAssetId);
    if (!targets.length && rows[0]) targets.push(rows[0]);
    const first = targets[0];
    const modal = mountModal('<h2></h2><p role="status"></p><section></section><div></div>', {
      className: 'modal repeat-review', ariaLabel: t('Saved setups'), onClose: () => unsubscribe(),
    });
    const unsubscribe = onAccountScopeChange(() => modal.close());
    const el = modal.el;
    el.querySelector('h2')!.textContent = t('Saved setups');
    const status = el.querySelector('p')!;
    const report = (error: unknown) => { status.textContent = String(error); };
    const list = el.querySelector('div')!;
    list.append(button(t('Close'), () => modal.close()));
    const save = el.querySelector('section')!;
    let entries: Setup[] = [];
    const apply = singleRun(async (setup: Setup) => {
      if (targets.some(row => row.toolId && row.toolId !== setup.toolId)) throw new Error(t('Select rows with the same template.'));
      const { manifest, artifactDigest } = await load(setup.toolId);
      if (manifest.version !== setup.version || artifactDigest !== setup.digest) throw new Error(t('Template changed. Review and save a new setup.'));
      if (targets.some(row => row.toolId && (row.artifactDigest !== artifactDigest || row.manifest?.version !== manifest.version))) {
        throw new Error(t('The selected rows use a different template version.'));
      }
      const patches = [];
      const { format, unit, dpi, outWidth, outHeight } = setup;
      const { settings } = setupFor(setup.name, manifest, artifactDigest, setup, setup.settings, new Set(Object.keys(setup.settings)));
      let selectedKey: string | undefined;
      for (const row of targets) {
        if (!el.open || account !== currentAccountScopeKey()) return;
        const source = row.sourceAssetId && !row.toolId ? await chooseSourceAssetField(host, row.sourceAssetId, manifest, selectedKey) : undefined;
        if (row.sourceAssetId && !row.toolId && !source) throw new Error(t('Choose a compatible source.'));
        if (source) selectedKey = source.key;
        patches.push({ row, data: { manifest, templateVersion: manifest.version, artifactDigest, toolId: setup.toolId, format, unit, dpi, outWidth, outHeight,
          values: { ...row.values, ...settings, ...(source ? { [source.key]: source.value } : {}) } } });
      }
      const current = new Set(scope());
      if (!el.open || busy() || account !== currentAccountScopeKey() || targets.some(row => !current.has(row))) return;
      before();
      for (const { row, data } of patches) {
        Object.assign(row, data);
        delete row.sourceAssetId;
      }
      changed();
      modal.close();
    });
    const shareGuided = singleRun(async (setup: Setup) => {
      const { manifest, artifactDigest } = await load(setup.toolId);
      if (manifest.version !== setup.version || artifactDigest !== setup.digest) {
        throw new Error(t('Template changed. Review and save a new setup.'));
      }
      if (!el.open || busy() || account !== currentAccountScopeKey()) return;
      const { openSetupGuidedDialog } = await import('../components/setup-guided-dialog.ts');
      if (!el.open || busy() || account !== currentAccountScopeKey()) return;
      modal.close(undefined, { immediate: true });
      openSetupGuidedDialog(setup, manifest, host, { expectedDigest: artifactDigest });
    });
    async function update(next: Setup[]) {
      await history.write(next);
      draw(next);
      status.textContent = t('Saved setups updated.');
    }
    function draw(next: Setup[]) {
      entries = next;
      list.replaceChildren();
      for (const setup of next) {
        const line = document.createElement('p');
        const guidedBtn = button(t('Share as guided form...'), () => { void shareGuided(setup).catch(report); });
        guidedBtn.setAttribute('aria-label', t('Share {name} as guided form', { name: setup.name }));
        line.append(button(t('Reopen') + ' · ' + setup.name, () => { void apply(setup).catch(report); }),
          ' ' + setup.toolId + ' · ' + setup.format + ' ',
          guidedBtn,
          ' ',
          button(setup.pinned ? t('Unpin') : t('Pin'), () => {
            try { void update(remember(entries, { ...setup, pinned: !setup.pinned })).catch(report); } catch (error) { report(error); }
          }));
        list.append(line);
      }
      if (next.some(s => !s.pinned)) list.append(button(t('Clear unpinned history'), () => { void update(entries.filter(s => s.pinned)).catch(report); }));
      if (next.length) list.append(button(t('Clear all setups'), () => { void update([]).catch(report); }));
      list.append(button(t('Close'), () => modal.close()));
    }
    if (first?.manifest) {
      const manifest = first.manifest;
      const name = document.createElement('input');
      name.maxLength = 80;
      name.placeholder = t('Setup name');
      name.setAttribute('aria-label', name.placeholder);
      const approved = new Set<string>();
      save.append(t('Save the first row’s output settings and the fields you check. Sources stay in the sheet.'), name);
      const shape = { format: first.format || defaults.format, unit: first.unit || defaults.unit, dpi: first.dpi || defaults.dpi,
        outWidth: first.outWidth, outHeight: first.outHeight };
      const available = setupFor('', manifest, first.artifactDigest, shape, first.values, new Set(Object.keys(first.values)));
      for (const key of Object.keys(available.settings)) {
        const label = document.createElement('label');
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.onchange = () => { if (box.checked) approved.add(key); else approved.delete(key); };
        label.append(box, (manifest.inputs.find(i => i.id === key)?.label || key) + ' · ' + available.settings[key]);
        save.append(label);
      }
      const submit = button(t('Save setup'), () => {
        const setup = setupFor(name.value, manifest, first.artifactDigest, shape, first.values, approved);
        if (!setup.name || entries.some(s => s.name === setup.name)) { status.textContent = t('Choose a new name.'); name.focus(); return; }
        void update(remember(entries, setup)).catch(report);
      });
      submit.disabled = true;
      save.append(submit);
      void history.read().then(items => { draw(items); submit.disabled = false; }).catch(report);
      name.focus();
    } else void history.read().then(items => {
      draw(items);
      const pin = items.find(item => item.pinned);
      if (shortcut && pin && targets.length === 1 && !first?.sourceAssetId) return apply(pin);
      list.querySelector('button')?.focus();
    }).catch(report);
    status.textContent = t('Reopen applies settings to {n} rows. Review before rendering.', { n: targets.length });
  };
  const trigger = button(t('Saved setups'), () => open());
  trigger.setAttribute('aria-keyshortcuts', 'Alt+Shift+R');
  trigger.title = t('Saved setups') + ' (Alt+Shift+R)';
  menu.append(trigger);
  root.addEventListener('keydown', event => {
    if (event.defaultPrevented || root.ownerDocument.querySelector('dialog[open], [aria-modal="true"]') ||
      (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])'))) return;
    if (event.altKey && event.shiftKey && event.code === 'KeyR' && !event.repeat) { event.preventDefault(); open(true); }
  });
}

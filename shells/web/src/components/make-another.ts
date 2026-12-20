// SPDX-License-Identifier: MPL-2.0
import { t } from '../i18n.ts';

export function makeAnother(anchor: HTMLElement, same: () => void, adapt: () => void) {
  const menu = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = t('Make another');
  menu.append(summary);
  const add = (text: string, action: () => void) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn--ghost';
    button.textContent = text;
    button.onclick = () => { menu.open = false; action(); };
    menu.append(button);
  };
  add(t('Same settings with a different file'), same);
  add(t('A different use for this piece'), adapt);
  anchor.after(menu);
  return menu;
}

export function afterExport(root: HTMLElement, anchor: HTMLElement, same: () => void, adapt: () => void) {
  root.addEventListener('lolly:export-delivered', function delivered(event) {
    const result = (event as CustomEvent).detail;
    if (!result?.ok || result.cancelled || !['requested', 'saved'].includes(result.state)) return;
    root.removeEventListener('lolly:export-delivered', delivered, true);
    const menu = makeAnother(anchor, same, adapt);
    root.addEventListener('lolly:make-another', event => {
      const cue = (event as CustomEvent<HTMLElement | null>).detail;
      if (cue) {
        if (menu.parentElement !== cue) cue.append(menu);
        event.preventDefault();
      } else if (menu.parentElement !== anchor.parentElement) {
        menu.open = false;
        anchor.after(menu);
      }
    });
  }, { capture: true });
}

export async function repeatSource(host: import('@lolly-tools/core/host-v1').HostV1,
  manifest: import('../../../../engine/src/loader.ts').ToolManifest,
  model: readonly { id: string; value: unknown }[] = []) {
  if (manifest.id === 'design') {
    const document = Object.fromEntries(model.filter(item => ['boxes', 'pages', 'textDocument'].includes(item.id))
      .map(item => [item.id, item.value]));
    if (!Array.isArray(document.boxes)) throw new Error(t('Open the design to change its images.'));
    return document;
  }
  if (!manifest.inputs.some(field => field.type === 'file' || field.type === 'asset')) return {};
  const asset = await host.assets.pick({ title: t('Choose a different file'), allowUpload: true });
  if (!asset) return null;
  const { chooseSourceAssetField } = await import('../pro/source-asset.ts');
  const field = await chooseSourceAssetField(host, asset.id, manifest);
  return field ? { [field.key]: field.value } : null;
}

// SPDX-License-Identifier: MPL-2.0
import { docsInfoHref, t } from '../i18n.ts';
import { openBatchFrame } from './row-preview-dialog.ts';

const guide = {
  matrix: ['2-matrix', 'Matrix guide'],
  calendar: ['4-calendar', 'Calendar guide'],
  exceptions: ['3-exceptions', 'Exceptions guide'],
} as const;

export function lensEmpty(doc: Document, lens: keyof typeof guide, title: string, detail: string, actions?: HTMLElement): HTMLElement {
  const section = doc.createElement('section');
  section.className = 'pro-lens-empty';
  const heading = doc.createElement('h2');
  heading.textContent = title;
  const copy = doc.createElement('p');
  copy.textContent = detail;
  const [anchor, label] = guide[lens];
  const link = doc.createElement('a');
  const slug = 'create/content-factory';
  link.href = docsInfoHref(slug) + '#' + anchor;
  link.textContent = t(label);
  link.addEventListener('click', async event => {
    if (event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    const host = link.closest('#pro-lens-host');
    const { openDocsWindow } = await import('../components/docs-window.ts');
    if (host?.isConnected && !openDocsWindow({ slug, heading: anchor, lang: null })) {
      openBatchFrame(link.href, t(label), t('Close guide'));
    }
  });
  section.append(heading, copy);
  if (actions) section.append(actions);
  section.append(link);
  return section;
}

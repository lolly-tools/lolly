// SPDX-License-Identifier: MPL-2.0
import { mountModal } from '../components/modal.ts';
import { t } from '../i18n.ts';

/** Keep the sheet mounted while the tool renders the row in an ephemeral frame. */
export function openRowPreview(route: string, title: string, onClose: () => void): () => void {
  return openBatchFrame(location.pathname + route + '&iframe', title, t('Close preview'), onClose);
}

export function openBatchFrame(src: string, title: string, closeLabel: string, onClose?: () => void): () => void {
  const dialog = mountModal('<header><h2></h2><button type="button" class="btn btn--labelled" autofocus></button></header>', {
    className: 'pro-preview-dialog',
    ariaLabel: title,
    ...(onClose ? { onClose } : {}),
  });
  dialog.el.querySelector('h2')!.textContent = title;
  const close = dialog.el.querySelector('button')!;
  close.textContent = closeLabel;
  close.addEventListener('click', () => dialog.close());
  const frame = document.createElement('iframe');
  frame.title = title;
  frame.src = src;
  frame.addEventListener('load', () => {
    frame.contentDocument?.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault();
        dialog.close();
      }
    });
  });
  dialog.el.append(frame);
  return () => dialog.close(undefined, { immediate: true });
}

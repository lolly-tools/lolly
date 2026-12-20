// SPDX-License-Identifier: MPL-2.0
import { mountModal } from '../components/modal.ts';
import { onAccountScopeChange } from '../lib/account-scope.ts';
import { t, tRaw } from '../i18n.ts';

export function previewTitle(name: string, uid: string, rows: readonly { uid: string }[],
  position = rows.findIndex(row => row.uid === uid)) {
  return position < 0 ? null : tRaw('{name}, row {n}', { name, n: position + 1 });
}

/** Keep the sheet mounted while the tool renders the row in an ephemeral frame. */
export function openRowPreview(route: string, title: string, onClose: () => void, image?: (signal: AbortSignal) => Promise<Blob>): () => void {
  return openBatchFrame(location.pathname + route + '&iframe', title, t('Close preview'), onClose, image);
}

export function openBatchFrame(src: string, title: string, closeLabel: string, onClose?: () => void, image?: (signal: AbortSignal) => Promise<Blob>): () => void {
  let imageUrl: string | undefined;
  const controller = new AbortController();
  const dialog = mountModal('<header><h2></h2><button type="button" class="btn btn--labelled" autofocus></button></header>', {
    className: 'pro-preview-dialog',
    ariaLabel: title,
    onClose() {
      unsubscribe();
      controller.abort();
      if (imageUrl) URL.revokeObjectURL(imageUrl);
      onClose?.();
    },
  });
  const unsubscribe = onAccountScopeChange(() => dialog.close(undefined, { immediate: true }));
  dialog.el.querySelector('h2')!.textContent = title;
  const close = dialog.el.querySelector('button')!;
  close.textContent = closeLabel;
  close.addEventListener('click', () => dialog.close());
  if (image) {
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.textContent = t('Rendering preview…');
    dialog.el.append(status);
    void image(controller.signal).then(blob => {
      if (controller.signal.aborted) return;
      const img = document.createElement('img');
      img.alt = title;
      imageUrl = URL.createObjectURL(blob);
      img.src = imageUrl;
      status.replaceWith(img);
    }).catch(error => {
      if (!controller.signal.aborted) status.textContent = error instanceof Error ? error.message : t('Could not render this preview.');
    });
  } else {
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
  }
  return () => dialog.close(undefined, { immediate: true });
}

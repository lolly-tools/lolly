// SPDX-License-Identifier: MPL-2.0
import type { AssetRef, ComposeAPI } from '@lolly-tools/core/host-v1';

type Render = NonNullable<ComposeAPI['renderUrl']>;

/** One render per distinct input state, even if a progressive tool reports
 * several passes. Invalidate Apply when the input changes, before the delay. */
export function createEmbedPreview(
  render: Render,
  invalidate: () => void,
  present: (ref: AssetRef | null) => void,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let current: { key: string } | undefined;
  function cancel() {
    clearTimeout(timer);
    current = undefined;
  }
  function request(url: string | null, options: Parameters<Render>[1]) {
    const key = JSON.stringify([url, options]);
    if (current?.key === key) return;
    cancel();
    const ticket = { key };
    current = ticket;
    invalidate();
    timer = setTimeout(async () => {
      const ref = url ? await render(url, options).catch(() => null) : null;
      if (current !== ticket) return;
      if (!ref) current = undefined;
      present(ref);
    }, 300);
  }
  return { request, cancel };
}

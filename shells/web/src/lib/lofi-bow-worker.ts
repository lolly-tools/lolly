// SPDX-License-Identifier: MPL-2.0
import { renderBow, type BowRequest } from './lofi-string-section.ts';

const send = postMessage as (message: unknown, transfer: Transferable[]) => void;
addEventListener('message', (event: MessageEvent<BowRequest>) => {
  const sample = renderBow(event.data);
  send(sample, [sample.data.buffer]);
});

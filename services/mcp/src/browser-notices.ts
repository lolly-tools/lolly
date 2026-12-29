// SPDX-License-Identifier: MPL-2.0
import { createHash } from 'node:crypto';
import type { Page } from 'playwright-core';
import { readInputNotices, type InputNoticeMap } from '@lolly/engine';

/** This page serves one export. Never take notices from an iframe or a different file. */
export async function observeDownloadNotices(page: Page, toolId: string, ids: ReadonlySet<string>) {
  let observed: { digest: string; notices: InputNoticeMap } | undefined;
  await page.exposeBinding('__lollyDownloadNotices', ({ frame }, tool: unknown, digest: unknown, input: unknown) => {
    if (frame !== page.mainFrame() || tool !== toolId || typeof digest !== 'string') return;
    if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).length > ids.size) return;
    if (digest === '' && Object.keys(input).length === 0) observed = { digest, notices: {} };
    else if (/^[a-f0-9]{64}$/.test(digest)) observed = { digest, notices: readInputNotices(input, ids).notices };
  });
  return (bytes: Uint8Array) => {
    if (!observed || (observed.digest && createHash('sha256').update(bytes).digest('hex') !== observed.digest)) return undefined;
    return observed.notices;
  };
}

// SPDX-License-Identifier: MPL-2.0
/**
 * The credentials panel's form reading and its "Sign all as a zip" action, for
 * Verify (views/valid.ts). Signing goes through signClaim in valid-claim-sign.ts,
 * the same call the single-file button makes.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { t, tRaw } from '../i18n.ts';
import { playSfx } from '../lib/sfx.ts';
import { CLAIM_BATCH_ZIP, claimBatchZip, signClaimBatch, type ClaimDetails } from './valid-claim-sign.ts';

/** What the person typed and chose in one credentials panel. */
export function claimDetails(panel: HTMLElement): ClaimDetails {
  const val = (name: string): string => (panel.querySelector<HTMLInputElement>(`[data-claim-${name}]`)?.value ?? '').trim();
  return {
    author: val('author'), contact: val('contact'), copyright: val('copyright'), title: val('title'),
    licence: panel.querySelector<HTMLSelectElement>('[data-claim-licence]')?.value ?? '',
    basis: panel.querySelector<HTMLSelectElement>('[data-claim-basis]')?.value ?? '',
    durable: !!panel.querySelector<HTMLInputElement>('[data-claim-durable]')?.checked,
  };
}

/** With several files open that can carry a credential, each panel also offers to sign them all. */
export function offerClaimBatch(reportEl: HTMLElement): void {
  const all = reportEl.querySelectorAll<HTMLButtonElement>('[data-claim-sign-all]');
  all.forEach((el) => {
    el.hidden = all.length < 2;
    el.textContent = t('Sign all {n} as a zip', { n: all.length });
  });
}

export interface ClaimBatchDeps {
  host: HostV1;
  reportEl: HTMLElement;
  /** The open file behind panel `i`. */
  fileAt: (i: number) => File | undefined;
  maxBytes: number;
  /** Hand the finished zip to the person. Verify owns the delivery call. */
  deliver: (zip: Blob, filename: string) => Promise<unknown>;
}

/**
 * Sign every open file that can carry a credential with this panel's details and
 * deliver one zip. A file that fails is listed by name and left out. The durable
 * mark is this panel's own choice, so a panel with no such box (a PDF, a video)
 * adds none.
 */
export async function claimSignAll(btn: HTMLButtonElement, deps: ClaimBatchDeps): Promise<void> {
  const { host, reportEl, fileAt, maxBytes, deliver } = deps;
  const panel = btn.closest<HTMLElement>('[data-claim-panel]');
  if (!panel) return;
  const statusEl = panel.querySelector<HTMLElement>('[data-claim-status]');
  const setStatus = (msg: string, cls = ''): void => { if (statusEl) { statusEl.textContent = msg; statusEl.className = `valid-claim-status ${cls}`; } };
  const panels = [...reportEl.querySelectorAll<HTMLElement>('[data-claim-panel]')];
  const files = panels.flatMap((el) => {
    const file = fileAt(Number(el.dataset.claimPanel));
    return file ? [{
      name: file.name,
      format: { key: el.dataset.claimKey ?? '', mime: el.dataset.claimMime || 'application/octet-stream', raster: el.dataset.claimRaster === '1' },
      bytes: async (): Promise<Uint8Array> => {
        if (file.size > maxBytes) throw new Error(t('File is too large to sign here.'));
        return new Uint8Array(await file.arrayBuffer());
      },
    }] : [];
  });
  btn.disabled = true;
  setStatus(t('Signing…'), 'is-busy');
  try {
    if (!host.c2pa?.sign) throw new Error(t('Signing isn’t available in this app.'));
    const { entries, failures } = await signClaimBatch(host, files, claimDetails(panel));
    const missed = failures.map((f) => `${f.name} (${tRaw(f.reason)})`).join('; ');
    if (!entries.length) throw new Error(tRaw('No file was signed: {files}', { files: missed }));
    await deliver(new Blob([claimBatchZip(entries) as BlobPart], { type: 'application/zip' }), CLAIM_BATCH_ZIP);
    playSfx('sign');
    const done = tRaw('Files signed: {n}. One zip was requested.', { n: entries.length });
    setStatus(failures.length ? `${done} ${tRaw('Not signed: {files}', { files: missed })}` : done, failures.length ? 'is-err' : '');
  } catch (err) {
    setStatus((err as Error)?.message || t('Couldn’t add credentials - try again.'), 'is-err');
    host.log('warn', 'valid: claim batch sign failed', { error: String((err as Error)?.message || err) });
  } finally {
    btn.disabled = false;
  }
}

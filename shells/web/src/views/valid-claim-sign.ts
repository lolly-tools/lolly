// SPDX-License-Identifier: MPL-2.0
/**
 * Signing a person's own credential into a file from Verify. One file and a batch
 * go through the same `signClaim`, so a batch writes what a single file gets.
 */
import { storeZip } from '@lolly/engine';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { CLAIM_BASIS } from './valid-claim-options.ts';

export interface ClaimFormat { key: string; mime: string; raster: boolean }

/** What the person typed and chose in the credentials panel. */
export interface ClaimDetails {
  author: string;
  contact: string;
  copyright: string;
  licence: string;
  basis: string;
  title: string;
  /** The durable invisible watermark, for raster images only, and only when asked for. */
  durable: boolean;
}

/**
 * The `dc:rights` line one claim writes: the copyright notice the claimant typed
 * and the licence they chose, in that order. No other text is added.
 *
 * Three distinct outcomes. No public licence declared writes no licence line at
 * all; All rights reserved writes that notice; a public licence writes its name
 * and deed URL. The profile is never a source of either field, so nobody is given
 * a licence or an ownership claim they did not make (plan 253, section 9.3).
 */
export function claimRights(copyright: string, licence: string): string {
  return [copyright, licence].map((s) => String(s || '').trim()).filter(Boolean).join(' · ');
}

/** The engine format key, MIME and whether the format takes the pixel Imprint, for a
 *  verify format string or a file name. Null when the file cannot carry a credential. */
export function claimFormatFor(format: string | null | undefined, fileName: string): ClaimFormat | null {
  const f = String(format || '').toLowerCase();
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  const is = (k: string, e?: string): boolean => f === k || (!!e && ext === e);
  if (is('jpg', 'jpg') || is('jpeg', 'jpeg') || f === 'jpeg') return { key: 'jpg', mime: 'image/jpeg', raster: true };
  if (is('png', 'png')) return { key: 'png', mime: 'image/png', raster: true };
  if (is('webp', 'webp')) return { key: 'webp', mime: 'image/webp', raster: true };
  if (is('avif', 'avif')) return { key: 'avif', mime: 'image/avif', raster: false };
  if (is('tiff', 'tiff') || ext === 'tif') return { key: 'tiff', mime: 'image/tiff', raster: false };
  if (is('gif', 'gif')) return { key: 'gif', mime: 'image/gif', raster: false };
  if (is('svg', 'svg')) return { key: 'svg', mime: 'image/svg+xml', raster: false };
  if (is('pdf', 'pdf')) return { key: 'pdf', mime: 'application/pdf', raster: false };
  if (f === 'mp4' || ext === 'mp4' || ext === 'mov' || ext === 'm4v') return { key: 'mp4', mime: 'video/mp4', raster: false };
  if (is('webm', 'webm')) return { key: 'webm', mime: 'video/webm', raster: false };
  if (ext === 'm4a' || f === 'm4a') return { key: 'm4a', mime: 'audio/mp4', raster: false };
  if (f === 'mp3' || ext === 'mp3') return { key: 'mp3', mime: 'audio/mpeg', raster: false };
  if (f === 'wav' || ext === 'wav') return { key: 'wav', mime: 'audio/wav', raster: false };
  return null;
}

type SignOpts = NonNullable<Parameters<NonNullable<HostV1['c2pa']>['sign']>[2]>;

/**
 * What the signer is asked to write. Only a field the person filled in is set.
 * An @-token in Contact becomes the author's email and a dotted token without @
 * the contact site. The title is the manifest's dc:title, the field the Claim tool used.
 */
export function claimSignOpts(details: ClaimDetails, imprinted: boolean, ingredients: readonly unknown[]): SignOpts {
  const author = details.author.trim(), title = details.title.trim();
  const tokens = details.contact.trim().split(/[\s·,;]+/).filter(Boolean);
  const email = tokens.find((s) => s.includes('@')) ?? '';
  const site = tokens.find((s) => !s.includes('@') && s.includes('.')) ?? '';
  const rights = claimRights(details.copyright, details.licence);
  const sentence = CLAIM_BASIS.find((b) => b.value === details.basis)?.sentence;
  const opts: Record<string, unknown> = { action: 'imported', imprinted };
  if (author) opts.author = { name: author, ...(email ? { email } : {}), ...(site ? { url: site } : {}) };
  if (rights) opts.rights = rights;
  if (title) opts.title = title;
  if (sentence) opts.description = sentence;
  if (ingredients.length) opts.ingredients = [...ingredients];
  return opts as SignOpts;
}

/**
 * Sign a fresh credential into one file and keep the chain the file already has as
 * ingredients. A raster image also gets the pixel Imprint under the credential.
 */
export async function signClaim(host: HostV1, bytes: Uint8Array, format: ClaimFormat, details: ClaimDetails): Promise<Uint8Array> {
  if (!host.c2pa?.sign) throw new Error('Signing isn’t available in this app.');
  // Read the chain before any pixel rewrite: the Imprint re-encode drops the embedded
  // manifest, so a read after the rewrite would find nothing.
  let ingredients: unknown[] = [];
  try { ingredients = (await host.c2pa.readIngredients?.(bytes)) ?? []; } catch { ingredients = []; }
  let stamped: Uint8Array = bytes;
  let imprinted = false;
  if (format.raster && host.export?.imprint) {
    try {
      const marked = await host.export.imprint(bytes, format.key, { durable: details.durable });
      if (marked?.length && marked !== bytes) { stamped = marked; imprinted = true; }
    } catch { /* the Imprint is best effort: sign the bytes without it */ }
  }
  return host.c2pa.sign(stamped, format.key, claimSignOpts(details, imprinted, ingredients));
}

/** Names for a zip: a repeated name gets -2, -3 before its extension, as the Claim tool's batch did. */
export function batchEntryNames(names: readonly string[]): string[] {
  const taken = new Set<string>();
  return names.map((raw, i) => {
    const base = raw || `file-${i + 1}`;
    const dot = base.lastIndexOf('.');
    let name = base;
    for (let n = 2; taken.has(name); n++) name = dot > 0 ? `${base.slice(0, dot)}-${n}${base.slice(dot)}` : `${base}-${n}`;
    taken.add(name);
    return name;
  });
}

export interface ClaimBatchFile {
  name: string;
  /** Null when the file cannot carry a credential. */
  format: ClaimFormat | null;
  bytes(): Promise<Uint8Array>;
}

export interface ClaimBatchResult {
  /** The signed files, named for the zip. */
  entries: Array<{ name: string; bytes: Uint8Array }>;
  /** Each file that was not signed, with the reason. None of these is in the zip. */
  failures: Array<{ name: string; reason: string }>;
}

/**
 * Sign every file with the same details. A file that fails is reported and left
 * out, and the others are still signed. The durable mark reaches raster images only.
 */
export async function signClaimBatch(host: HostV1, files: readonly ClaimBatchFile[], details: ClaimDetails): Promise<ClaimBatchResult> {
  const signed: Array<{ name: string; bytes: Uint8Array }> = [];
  const failures: ClaimBatchResult['failures'] = [];
  for (const file of files) {
    if (!file.format) { failures.push({ name: file.name, reason: 'This format cannot carry a credential.' }); continue; }
    try {
      signed.push({ name: file.name, bytes: await signClaim(host, await file.bytes(), file.format, details) });
    } catch (err) {
      failures.push({ name: file.name, reason: String((err as Error)?.message || err) });
    }
  }
  const names = batchEntryNames(signed.map((s) => s.name));
  return { entries: signed.map((s, i) => ({ name: names[i]!, bytes: s.bytes })), failures };
}

export const CLAIM_BATCH_ZIP = 'signed-files.zip';

/** One stored zip of the signed files. The media inside is already compressed. */
export function claimBatchZip(entries: ClaimBatchResult['entries']): Uint8Array {
  return storeZip(entries);
}

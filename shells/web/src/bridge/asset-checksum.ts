// SPDX-License-Identifier: MPL-2.0
/**
 * Checking fetched bytes against a catalog checksum. A leaf with no imports, so the
 * asset bridge and the pack font loader can both use the check without importing
 * each other.
 */

/** A catalog format. The check reads its checksum and puts its address in the message. */
export interface ChecksumSource { checksum?: string; url?: string; format?: string }

/**
 * SRI SHA-256 (`sha256-<base64>`) for a blob's bytes, byte-for-byte matching the
 * build-time format from scripts/checksum-assets.ts - there it's
 * createHash('sha256').digest('base64'); Node's base64 alphabet + `=` padding is
 * identical to btoa over the raw digest, so the strings compare equal.
 */
async function sriForBlob(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buf);
  const bytes = new Uint8Array(digest);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]!);
  return `sha256-${btoa(bin)}`;
}

/** Tampered or corrupt bytes, as distinct from an unreachable file. Its own class
 *  so a caller can tell the two apart without matching on a message: catalog/sync.ts's
 *  prefetch warns about this one and stays quiet about a fetch that simply failed,
 *  which on an offline boot is every asset in the tier. */
export class AssetChecksumError extends Error {}

/**
 * Verify freshly-fetched bytes against the catalog checksum, throwing on a real
 * mismatch (tampered/corrupt download). No-ops when the format carries no
 * checksum or the runtime lacks crypto.subtle (non-secure context) - integrity
 * is a guard, not a hard gate that should brick loading on edge runtimes. The
 * deployed catalog's checksums are kept current by validate-catalog.js (CI), so
 * this never false-positives on a correctly-published asset.
 */
export async function verifyAssetChecksum(blob: Blob, format: ChecksumSource | undefined): Promise<void> {
  if (!format?.checksum || !globalThis.crypto?.subtle) return;
  const actual = await sriForBlob(blob);
  const expected = /^[a-f0-9]{64}$/.test(format.checksum)
    ? `sha256-${btoa(String.fromCharCode(...format.checksum.match(/../g)!.map(hex => Number.parseInt(hex, 16))))}` : format.checksum;
  if (actual !== expected) {
    throw new AssetChecksumError(
      `Asset checksum mismatch for ${format.url}: expected ${format.checksum}, got ${actual}`,
    );
  }
}

// SPDX-License-Identifier: MPL-2.0
/** Recognise an image from its file header. */
export function sniffImageMime(bytes: Uint8Array | null | undefined): string | null {
  if (!bytes || bytes.length < 4) return null;
  const b = bytes;
  const u32 = (i: number): number =>
    (((b[i] ?? 0) << 24) | ((b[i + 1] ?? 0) << 16) | ((b[i + 2] ?? 0) << 8) | (b[i + 3] ?? 0)) >>> 0;

  if (u32(0) === 0x89504e47) return 'image/png';
  if ((b[0] ?? 0) === 0xff && (b[1] ?? 0) === 0xd8 && (b[2] ?? 0) === 0xff) return 'image/jpeg';
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'image/gif';
  if (b[0] === 0x42 && b[1] === 0x4d) return 'image/bmp';
  // ICO/CUR: reserved 0, type 1 or 2, little-endian.
  if (b[0] === 0 && b[1] === 0 && (b[2] === 1 || b[2] === 2) && b[3] === 0) return 'image/x-icon';

  const ascii = (from: number, len: number): string => {
    let s = '';
    for (let i = from; i < from + len && i < b.length; i++) s += String.fromCharCode(b[i] ?? 0);
    return s;
  };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') return 'image/webp';
  if (ascii(4, 4) === 'ftyp') {
    const brand = ascii(8, 4);
    if (brand === 'avif' || brand === 'avis') return 'image/avif';
    if (brand === 'heic' || brand === 'heix' || brand === 'mif1' || brand === 'msf1') return 'image/heic';
  }

  const head = ascii(0, Math.min(b.length, 512)).replace(/^\ufeff/, '').trimStart().toLowerCase();
  if (head.startsWith('<svg')) return 'image/svg+xml';
  if (head.startsWith('<?xml') || head.startsWith('<!doctype svg')) {
    return head.includes('<svg') ? 'image/svg+xml' : null;
  }
  return null;
}

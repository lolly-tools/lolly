// SPDX-License-Identifier: MPL-2.0
/**
 * Photos inside a vector screenshot, stored as photos.
 *
 * The walker embeds each picture on the page as a PNG at the size it is drawn. For a
 * photograph that is ten to twenty times larger than a JPEG that looks the same, so one
 * page of photos made a 7 MB file. An opaque PNG over the size floor is encoded again as
 * a JPEG, and the JPEG is used only when it is less than half the size. Interface
 * pictures with flat colour stay PNG, because a JPEG of them is not much smaller.
 */
import sharp from 'sharp';

const MIN_BYTES = 40_000;
const MAX_RATIO = 0.5;
const QUALITY = 82;

export async function encodeShotPhotos(svg: Uint8Array): Promise<Uint8Array> {
  let text = new TextDecoder().decode(svg);
  const found = new Set([...text.matchAll(/data:image\/png;base64,[A-Za-z0-9+/=]+/g)].map((m) => m[0]));
  let changed = false;
  for (const uri of found) {
    const png = Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64');
    if (png.length < MIN_BYTES) continue;
    const { isOpaque } = await sharp(png).stats();
    if (!isOpaque) continue;
    const jpeg = await sharp(png).flatten().jpeg({ quality: QUALITY, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer();
    if (jpeg.length > png.length * MAX_RATIO) continue;
    text = text.replaceAll(uri, `data:image/jpeg;base64,${jpeg.toString('base64')}`);
    changed = true;
  }
  return changed ? new TextEncoder().encode(text) : svg;
}

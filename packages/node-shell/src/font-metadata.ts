// SPDX-License-Identifier: MPL-2.0
import { inspectFont } from '../../../engine/src/font-inspect.ts';
import { sfntKind } from '../../../engine/src/font-convert.ts';
import { nodeWoff2Runner } from './woff2-node.ts';
import { decodeWoff2 } from './woff2.ts';

export async function fontSfnt(bytes: Uint8Array): Promise<Uint8Array> {
  return sfntKind(bytes) === 'woff2' ? decodeWoff2(bytes, { runner: nodeWoff2Runner }) : bytes;
}

/** Read catalog descriptors from the file, independent of its filename. */
export async function fontMetadata(bytes: Uint8Array) {
  const format = sfntKind(bytes);
  if (format !== 'ttf' && format !== 'otf' && format !== 'woff2') throw new Error('font format: expected ttf, otf or woff2');
  const sfnt = await fontSfnt(bytes);
  const info = inspectFont(sfnt);
  const weight = info.weight.min === info.weight.max ? String(info.weight.value) : `${info.weight.min} ${info.weight.max}`;
  const style = /oblique/i.test(info.style) ? 'oblique' : info.italic ? 'italic' : 'normal';
  return { family: info.family, weight, style, format } as const;
}

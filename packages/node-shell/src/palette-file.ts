// SPDX-License-Identifier: MPL-2.0
/**
 * Read a palette another creative app saved: a GIMP palette (`.gpl`, also what
 * Inkscape, Krita and LibreOffice write) or an Adobe Swatch Exchange file (`.ase`).
 *
 * The file is recognised by its first bytes, never by its name. Names, CMYK builds and
 * spot inks are kept, because those are what a list of hex values would lose. A file
 * that cannot be read gives null and a damaged entry is left out, so a palette is
 * never filled with guesses.
 */
import { cmykToRgbApprox, convertColor, parseColor, TOKEN_EXT } from '@lolly/engine';

export interface PaletteFileColour {
  name: string;
  /** `#rrggbb`. For a CMYK or Lab entry this is the screen reading. */
  hex: string;
  /** Percentages, 0 to 100. */
  cmyk?: [number, number, number, number];
  /** The ink's name, for an entry the file marks as a spot colour. */
  spot?: string;
}

export interface PaletteFile { name?: string; colours: PaletteFileColour[] }

/** More than any palette a person made by hand. */
const MAX_COLOURS = 1024;

const hexOf = (rgb: readonly number[]): string =>
  `#${rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
const clean = (text: string): string => text.replace(/[\p{Cc}\p{Cf}]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);

/** A GIMP palette's text, or null when the text is not one. */
export function readGpl(text: string): PaletteFile | null {
  if (!/^\uFEFF?GIMP Palette\s*(?:\r?\n|$)/.test(text)) return null;
  const colours: PaletteFileColour[] = [];
  let name: string | undefined;
  for (const line of text.split(/\r?\n/).slice(1)) {
    const title = /^Name:(.*)$/.exec(line);
    if (title && name === undefined) { name = clean(title[1]!); continue; }
    const row = /^\s*(\d{1,3})\s+(\d{1,3})\s+(\d{1,3})(?!\S)([\s\S]*)$/.exec(line);
    if (!row) continue;
    const rgb = [Number(row[1]), Number(row[2]), Number(row[3])];
    if (rgb.some(v => v > 255)) continue;
    const hex = hexOf(rgb);
    colours.push({ name: clean(row[4] ?? '').replace(/^Untitled$/i, '') || hex, hex });
    if (colours.length >= MAX_COLOURS) break;
  }
  return { ...(name ? { name } : {}), colours };
}

/** An Adobe Swatch Exchange file, or null when the bytes are not one. */
export function readAse(bytes: Uint8Array): PaletteFile | null {
  if (bytes.length < 12 || String.fromCharCode(...bytes.subarray(0, 4)) !== 'ASEF') return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const colours: PaletteFileColour[] = [];
  let at = 12;
  while (at + 6 <= bytes.length && colours.length < MAX_COLOURS) {
    const kind = view.getUint16(at);
    const end = at + 6 + view.getUint32(at + 2);
    const start = at + 6;
    if (end > bytes.length) break;
    at = end;
    if (kind !== 1 || start + 2 > end) continue; // a group's start or end
    const units = view.getUint16(start);
    const after = start + 2 + units * 2;
    if (after + 4 > end) continue;
    let text = '';
    for (let i = start + 2; i < after; i += 2) text += String.fromCharCode(view.getUint16(i));
    const model = String.fromCharCode(...bytes.subarray(after, after + 4)).trim();
    const count = { RGB: 3, CMYK: 4, LAB: 3, Gray: 1, GRAY: 1 }[model];
    const values = after + 4;
    if (!count || values + count * 4 > end) continue;
    const v = Array.from({ length: count }, (_, i) => view.getFloat32(values + i * 4));
    if (!v.every(Number.isFinite)) continue;
    const spot = values + count * 4 + 2 <= end && view.getUint16(values + count * 4) === 1;
    let hex: string;
    let cmyk: PaletteFileColour['cmyk'];
    if (model === 'CMYK') {
      const ink = v.map(n => Math.max(0, Math.min(1, n))) as [number, number, number, number];
      hex = hexOf(cmykToRgbApprox(ink).map(n => n * 255));
      cmyk = ink.map(n => Math.round(n * 1000) / 10) as [number, number, number, number];
    } else if (model === 'LAB') {
      const lab = parseColor(`lab(${v[0]! * 100}% ${v[1]} ${v[2]})`);
      if (!lab) continue;
      hex = hexOf(convertColor(lab, 'srgb').components.map(n => (n ?? 0) * 255));
    } else hex = hexOf((count === 1 ? [v[0]!, v[0]!, v[0]!] : v).map(n => n * 255));
    const name = clean(text) || hex;
    colours.push({ name, hex, ...(cmyk ? { cmyk } : {}), ...(spot ? { spot: name } : {}) });
  }
  return { colours };
}

/** Either kind, told apart by content. */
export function readPaletteFile(bytes: Uint8Array): PaletteFile | null {
  return readAse(bytes) ?? readGpl(new TextDecoder().decode(bytes.subarray(0, 1_000_000)));
}

/** The palette as a design tokens document, for the doors that take one. */
export function paletteTokens(palette: PaletteFile): Record<string, unknown> {
  const brand: Record<string, unknown> = {};
  for (const colour of palette.colours) {
    const base = colour.name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'colour';
    let key = base;
    for (let n = 2; Object.hasOwn(brand, key); n++) key = `${base}-${n}`;
    const lolly = { name: colour.name, ...(colour.cmyk ? { cmyk: colour.cmyk } : {}), ...(colour.spot ? { spot: { name: colour.spot } } : {}) };
    brand[key] = { $type: 'color', $value: colour.hex, $extensions: { [TOKEN_EXT]: lolly } };
  }
  return { color: { brand } };
}

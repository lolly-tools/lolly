// SPDX-License-Identifier: MPL-2.0
/** A colour's hue, saturation and lightness (0..360, 0..1, 0..1), or null when it is not a hex colour. */
function hslOf(colour: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(colour.trim());
  if (!m) return null;
  const hex = m[1]!.length === 3 ? [...m[1]!].map(c => c + c).join('') : m[1]!;
  const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (d === 0) return [0, 0, l];
  const sat = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, sat, l];
}

/**
 * The editor's colours from the brand's palette: its vivid colours, one hue apart, in
 * the palette's order. A palette with fewer than `want` gets more by turning the hue of
 * its first colour, so every track and section still has its own colour.
 */
export function musicPalette(colours: readonly string[], want: number): string[] {
  const picked: Array<[number, number, number]> = [];
  for (const c of colours) {
    const hsl = hslOf(c);
    if (!hsl || hsl[1] < 0.3 || hsl[2] < 0.22 || hsl[2] > 0.8) continue;
    if (picked.some(p => Math.min(Math.abs(p[0] - hsl[0]), 360 - Math.abs(p[0] - hsl[0])) < 24)) continue;
    picked.push(hsl);
  }
  const base = picked[0] ?? [330, 0.7, 0.5];
  for (let n = 1; picked.length < want; n++) picked.push([(base[0] + n * 137.5) % 360, Math.max(0.5, base[1]), Math.min(0.55, Math.max(0.42, base[2]))]);
  return picked.slice(0, want).map(([h, sat, l]) => `hsl(${Math.round(h)} ${Math.round(sat * 100)}% ${Math.round(l * 100)}%)`);
}

/** The kinds of section, in the order their colours are given out. */
export const SECTION_ORDER = ['drop', 'verse', 'build', 'break', 'intro', 'outro', 'bridge', 'feature', 'groove', 'drums'];

/**
 * A track colour's shade for one instrument, so the notes change colour where the
 * instrument changes: the hue turned and the lightness moved a little, the same for the
 * same instrument every time. Colours that are not hsl() are kept as they are.
 */
export function instrumentShade(colour: string, instrument: string): string {
  const m = /^hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\s*\)$/.exec(colour.trim());
  if (!m) return colour;
  let h = 0;
  for (let i = 0; i < instrument.length; i++) h = (h * 31 + instrument.charCodeAt(i)) >>> 0;
  const turn = [-28, -14, 0, 14, 28][h % 5]!;
  const light = [-7, 0, 7][(h >>> 3) % 3]!;
  const hue = ((Number(m[1]) + turn) % 360 + 360) % 360;
  return `hsl(${Math.round(hue)} ${m[2]}% ${Math.max(28, Math.min(68, Number(m[3]) + light))}%)`;
}

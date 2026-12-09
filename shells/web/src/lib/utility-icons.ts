// SPDX-License-Identifier: MPL-2.0
/**
 * Two-colour branded utility icons for the Utilities surface (#/u), the featured
 * hero strip, launcher folder mosaics, and utility details dialogs.
 *
 * Follows the same two-tone structure as the Etiquette icon set:
 *   - `base`   (primary ink, `--util-icon-base`): the structural frame or body.
 *   - `accent` (secondary brand accent, `--util-icon-accent`): the focal detail
 *              that carries the action or meaning.
 *
 * Both custom properties resolve dynamically from the active theme, colourway,
 * design system, and high-contrast mode in gallery.css.
 */
import { icon, type IconName, type IconOpts } from './icons.ts';

interface TwoToneSpec {
  readonly base: readonly string[];
  readonly accent: readonly string[];
  /** Draw the accent group first so a base corner or rim sits cleanly over the join. */
  readonly accentBehind?: boolean;
}

const VIEW_SPECS: Readonly<Record<string, TwoToneSpec>> = {
  music: {
    base: ['<path d="M9 18V5l12-2v13"/>'],
    accent: ['<circle cx="6" cy="18" r="3"/>', '<circle cx="18" cy="16" r="3"/>'],
  },
  compare: {
    base: ['<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>'],
    accent: ['<path d="M14 3v5h5"/>'],
  },
  convert: {
    base: ['<path d="m7 22-4-4 4-4"/>', '<path d="M21 13v1a4 4 0 0 1-4 4H3"/>'],
    accent: ['<path d="m17 2 4 4-4 4"/>', '<path d="M3 11v-1a4 4 0 0 1 4-4h14"/>'],
  },
  prepare: {
    base: ['<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'],
    accent: ['<path d="m9 12 2 2 4-4"/>'],
  },
  verify: {
    base: ['<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'],
    accent: ['<path d="m9 12 2 2 4-4"/>'],
  },
  'pdf-extract': {
    base: ['<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>'],
    accent: ['<path d="M14 3v5h5"/>'],
  },
  extract: {
    base: ['<path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2Z"/>'],
    accent: ['<path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"/>'],
  },
  rebrand: {
    base: [
      '<path d="m12 19 7-7 3 3-7 7-3-3z"/>',
      '<path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/>',
    ],
    accent: ['<path d="m2 2 7.586 7.586"/>', '<circle cx="11" cy="11" r="2"/>'],
  },
  'color-lab': {
    base: [
      '<path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>',
    ],
    accent: [
      '<circle cx="13.5" cy="6.5" r="1.15" class="util-icon-fill"/>',
      '<circle cx="17.5" cy="10.5" r="1.15" class="util-icon-fill"/>',
      '<circle cx="8.5" cy="7.5" r="1.15" class="util-icon-fill"/>',
      '<circle cx="6.5" cy="12.5" r="1.15" class="util-icon-fill"/>',
    ],
  },
  spreadsheet: {
    base: [
      '<rect x="3" y="3" width="7" height="7" rx="1.5"/>',
      '<rect x="14" y="14" width="7" height="7" rx="1.5"/>',
      '<rect x="3" y="14" width="7" height="7" rx="1.5"/>',
    ],
    accent: ['<rect x="14" y="3" width="7" height="7" rx="1.5"/>'],
  },
  'script-audio': {
    base: [
      '<path d="M8.8 20v-4.1l1.9.2a2.3 2.3 0 0 0 2.164-2.1V8.3A5.37 5.37 0 0 0 2 8.25c0 2.8.656 3.95 1 4.8a.2.2 0 0 1 .2.2v3.5"/>',
    ],
    accent: [
      '<path d="M19.8 17.8a7.5 7.5 0 0 0 .003-10.603"/>',
      '<path d="M17 15a3.5 3.5 0 0 0-.025-4.975"/>',
    ],
  },
};

const TOOL_SPECS: Readonly<Record<string, TwoToneSpec>> = {
  annotate: {
    base: ['<rect x="3" y="4" width="18" height="16" rx="2"/>', '<path d="M7.5 18h6"/>'],
    accent: ['<path d="M8 15 15 8"/>', '<path d="M10.6 8H15v4.4"/>'],
  },
  claim: {
    base: [
      '<path d="M16 12.2V4.5q0-2-2-2H4q-2 0-2 2v9q0 2 2 2h9"/>',
      '<circle cx="6.5" cy="7.3" r="1.3"/>',
      '<path d="M2.4 13.6l3.2-2.9 2.5 2.1 2.7-2.6 1.9 1.85"/>',
    ],
    accent: [
      '<path d="M18 12l4.5 1.8v2.5c0 3.1-1.9 4.8-4.5 5.7-2.6-.9-4.5-2.6-4.5-5.7v-2.5z"/>',
      '<path d="M16.2 17.2l1.5 1.55 2.8-2.9"/>',
    ],
  },
  clean: {
    base: ['<path d="M3 12h2l1.5-5 3 10 3-14 3 18 2.5-9H21"/>'],
    accent: ['<path d="m18 4 .7 1.8L21 6.5l-2.3.7L18 9l-.7-1.8L15 6.5l2.3-.7L18 4Z"/>'],
  },
  'color-palette': {
    base: [
      '<path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z"/>',
    ],
    accent: [
      '<circle cx="13.5" cy="6.5" r="1.15" class="util-icon-fill"/>',
      '<circle cx="17.5" cy="10.5" r="1.15" class="util-icon-fill"/>',
      '<circle cx="6.5" cy="12.5" r="1.15" class="util-icon-fill"/>',
      '<circle cx="8.5" cy="7.5" r="1.15" class="util-icon-fill"/>',
    ],
  },
  'compress-pdf': {
    base: [
      '<path d="M9 4.2V9m0 0H4.2M9 9 3 3"/>',
      '<path d="m15 15 6 6m-6-6v4.8m0-4.8h4.8"/>',
    ],
    accent: [
      '<path d="M15 4.2V9m0 0h4.8M15 9l6-6"/>',
      '<path d="M9 19.8V15m0 0H4.2M9 15l-6 6"/>',
    ],
  },
  'contrast-check': {
    base: [
      '<circle cx="9" cy="9" r="7"/>',
      '<path d="M9 2a7 7 0 0 1 0 14z" class="util-icon-base-fill"/>',
    ],
    accent: ['<path d="M14.5 18.5 16 20l3.5-3.5"/>'],
  },
  'convert-image': {
    base: [
      '<path d="M10.3 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6"/>',
      '<circle cx="9" cy="9" r="2"/>',
      '<path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
    ],
    accent: ['<path d="M17 13.7V22"/>', '<path d="m14 19 3 3 3-3"/>'],
  },
  'countdown-timer': {
    base: ['<line x1="10" x2="14" y1="2" y2="2"/>', '<circle cx="12" cy="14" r="8"/>'],
    accent: ['<line x1="12" x2="15" y1="14" y2="11"/>'],
  },
  'font-convert': {
    base: ['<path d="M4 6h8M8 6v10M6.3 16h3.4"/>'],
    accent: ['<path d="M13.5 16l3.5-10 3.5 10M14.9 12.3h4.2"/>'],
  },
  jump: {
    base: [
      '<rect x="4" y="3" width="16" height="4.6" rx="2.3"/>',
      '<rect x="4" y="16.4" width="16" height="4.6" rx="2.3"/>',
    ],
    accent: ['<rect x="4" y="9.7" width="16" height="4.6" rx="2.3"/>'],
  },
  pages: {
    base: [
      '<rect x="7" y="3" width="12" height="16" rx="2"/>',
      '<path d="M5 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-1"/>',
    ],
    accent: ['<path d="M10 8h6"/>', '<path d="M10 12h6"/>', '<path d="M10 16h3"/>'],
  },
  'prompt-card': {
    base: [
      '<rect width="18" height="18" x="3" y="3" rx="2"/>',
      '<path d="M7 8h4"/>',
      '<path d="M7 12h4"/>',
      '<path d="M7 16h4"/>',
    ],
    accent: ['<path d="M14 8h3"/>', '<path d="M14 12h3"/>', '<path d="M14 16h3"/>'],
  },
  'rebrand-deck': {
    base: [
      '<path d="M3 5.5A1.5 1.5 0 0 1 4.5 4h15A1.5 1.5 0 0 1 21 5.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 13.5Z"/>',
      '<path d="M12 15v2.5"/>',
      '<path d="m8.5 21 3.5-3.5L15.5 21"/>',
    ],
    accent: ['<path d="M12 6.4s-2.4 2.5-2.4 4a2.4 2.4 0 0 0 4.8 0c0-1.5-2.4-4-2.4-4Z"/>'],
  },
  redact: {
    base: [
      '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>',
      '<path d="M14 2v6h6"/>',
      '<path d="M8 18h5"/>',
    ],
    accent: ['<rect x="7.5" y="11.9" width="9" height="3.2" rx="0.7" class="util-icon-fill"/>'],
    accentBehind: true,
  },
  rondocode: {
    base: ['<path d="M7 6 3 12l4 6"/>', '<path d="M17 6l4 6-4 6"/>'],
    accent: ['<path d="M13 16.5V8l3 1"/>', '<circle cx="11.2" cy="16.6" r="1.8"/>'],
  },
  sandbox: {
    // Wide outer brackets so `<` and `>` leave generous breathing room around `/`.
    base: ['<path d="M7.5 7 2.5 12l5 5"/>', '<path d="M16.5 7l5 5-5 5"/>'],
    accent: ['<path d="M13.6 5.5 10.4 18.5"/>'],
  },
  'scan-code': {
    base: [
      '<path d="M3 7V5a2 2 0 0 1 2-2h2"/>',
      '<path d="M17 3h2a2 2 0 0 1 2 2v2"/>',
      '<path d="M21 17v2a2 2 0 0 1-2 2h-2"/>',
      '<path d="M7 21H5a2 2 0 0 1-2-2v-2"/>',
    ],
    accent: [
      '<path d="M7 8h2v2H7z"/>',
      '<path d="M14 8h3"/>',
      '<path d="M17 8v3"/>',
      '<path d="M7 14v-1"/>',
      '<path d="M11 16h-1v-1"/>',
      '<path d="M14 14h3v3h-3z"/>',
    ],
  },
  screencap: {
    base: [
      '<path d="M8 3H5a2 2 0 0 0-2 2v3"/>',
      '<path d="M16 3h3a2 2 0 0 1 2 2v3"/>',
      '<path d="M8 21H5a2 2 0 0 1-2-2v-3"/>',
      '<path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
    ],
    accent: ['<rect width="8" height="6" x="8" y="9" rx="1"/>'],
  },
  sign: {
    base: [
      '<path d="M3 17.5c2.5-5 3.8-8 5.3-8 2.2 0-1 7.5 1.2 7.5 1.5 0 2.4-4 3.8-4 1.1 0 .2 3 1.6 3 1.2 0 2.2-2 3.6-2 1 0 1.5.7 2.5 1.5M3 20h18"/>',
    ],
    accent: ['<path d="m15 5 2-2 4 4-2 2-4-4Z"/>'],
  },
  'strip-data': {
    base: [
      '<path d="M21 21H8a2 2 0 0 1-1.42-.587l-3.994-3.999a2 2 0 0 1 0-2.828l10-10a2 2 0 0 1 2.829 0l5.999 6a2 2 0 0 1 0 2.828L12.834 21"/>',
    ],
    accent: ['<path d="m5.082 11.09 8.828 8.828"/>'],
  },
  'text-helper': {
    base: ['<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1"/>'],
    accent: ['<path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1"/>'],
  },
  trim: {
    base: [
      '<path d="m8.5 8.5 11 7"/>',
      '<path d="M8.5 15.5 19.5 8"/>',
      '<path d="M12 12l-3.5-2.2"/>',
    ],
    accent: ['<circle cx="6" cy="7" r="3"/>', '<circle cx="6" cy="17" r="3"/>'],
  },
  'url-shot': {
    base: [
      '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/>',
    ],
    accent: ['<circle cx="12" cy="13" r="3"/>'],
  },
  'voice-recorder': {
    base: [
      '<rect x="9" y="2" width="6" height="12" rx="3"/>',
      '<line x1="12" y1="19" x2="12" y2="22"/>',
      '<line x1="8" y1="22" x2="16" y2="22"/>',
    ],
    accent: ['<path d="M5 10a7 7 0 0 0 14 0"/>'],
  },
  write: {
    base: [
      '<path d="M14 3H5v18h14v-9"/>',
      '<path d="M8 8h3"/>',
      '<path d="M8 12h2"/>',
      '<path d="M8 16h8"/>',
    ],
    accent: ['<path d="M14 9l6-6 2 2-6 6-3 1z"/>'],
  },
};

function renderTwoToneSvg(spec: TwoToneSpec, opts?: Pick<IconOpts, 'size' | 'className'>): string {
  const sizeAttr = opts?.size ? ` width="${opts.size}" height="${opts.size}"` : '';
  const cls = opts?.className ? `util-icon ${opts.className}` : 'util-icon';
  const baseGroup = `<g class="util-icon-base">${spec.base.join('')}</g>`;
  const accentGroup = `<g class="util-icon-accent">${spec.accent.join('')}</g>`;
  const inner = spec.accentBehind ? `${accentGroup}${baseGroup}` : `${baseGroup}${accentGroup}`;
  return `<svg xmlns="http://www.w3.org/2000/svg"${sizeAttr} viewBox="0 0 24 24" class="${cls}" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}

/** Render a two-colour branded SVG for a utility view card, falling back to `icon(fallback)`. */
export function utilityViewIcon(viewId: string, fallback: IconName, opts?: IconOpts): string {
  const spec = Object.hasOwn(VIEW_SPECS, viewId) ? VIEW_SPECS[viewId] : undefined;
  return spec ? renderTwoToneSvg(spec, opts) : icon(fallback, opts);
}

/** Render a two-colour branded SVG for a utility tool when mapped, or its raw `iconSvg`. */
export function utilityToolIcon(toolId: string, iconSvg: string | undefined, opts?: Pick<IconOpts, 'size' | 'className'>): string | undefined {
  const spec = Object.hasOwn(TOOL_SPECS, toolId) ? TOOL_SPECS[toolId] : undefined;
  return spec ? renderTwoToneSvg(spec, opts) : iconSvg;
}

// ── Per-utility ordered design-system dual-tone pairings ─────────────────────

export interface UtilityDesignSwatch {
  readonly value: string;
  readonly path?: string;
  readonly ref?: string;
  readonly group?: string | null;
}

export interface UtilityDualTonePair {
  readonly baseLight: string;
  readonly accentLight: string;
  readonly baseDark: string;
  readonly accentDark: string;
  readonly plateLight: string;
  readonly plateDark: string;
  readonly selBgLight: string;
  readonly selBaseLight: string;
  readonly selAccentLight: string;
  readonly selBgDark: string;
  readonly selBaseDark: string;
  readonly selAccentDark: string;
}

export const UTILITY_PAIR_CSS_VARS = [
  '--util-pair-base-light',
  '--util-pair-accent-light',
  '--util-pair-base-dark',
  '--util-pair-accent-dark',
  '--util-plate-bg-light',
  '--util-plate-bg-dark',
  '--util-sel-bg-light',
  '--util-sel-base-light',
  '--util-sel-accent-light',
  '--util-sel-bg-dark',
  '--util-sel-base-dark',
  '--util-sel-accent-dark',
] as const;

interface OklchColor {
  readonly l: number;
  readonly c: number;
  readonly h: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(c: number): number {
  return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
}

function parseHexToOklch(raw: string): OklchColor | null {
  let hex = raw.trim().toLowerCase();
  if (/^#[0-9a-f]{3,4}$/.test(hex)) {
    hex = `#${hex.slice(1, 4).split('').map((ch) => ch + ch).join('')}`;
  } else if (/^#[0-9a-f]{8}$/.test(hex)) {
    hex = hex.slice(0, 7);
  }
  if (!/^#[0-9a-f]{6}$/.test(hex)) return null;
  const r = srgbToLinear(Number.parseInt(hex.slice(1, 3), 16) / 255);
  const g = srgbToLinear(Number.parseInt(hex.slice(3, 5), 16) / 255);
  const b = srgbToLinear(Number.parseInt(hex.slice(5, 7), 16) / 255);
  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const l = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const bk = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;
  const c = Math.hypot(a, bk);
  const h = c < 1e-4 ? 0 : ((Math.atan2(bk, a) * 180) / Math.PI + 360) % 360;
  return { l, c, h };
}

function oklchToLinearRgb(l: number, c: number, h: number): [number, number, number] {
  const rad = (h * Math.PI) / 180;
  const a = c * Math.cos(rad);
  const b = c * Math.sin(rad);
  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;
  const l3 = l_ * l_ * l_;
  const m3 = m_ * m_ * m_;
  const s3 = s_ * s_ * s_;
  return [
    4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
    -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
    -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3,
  ];
}

function inSrgbGamut(rgb: [number, number, number]): boolean {
  const eps = 1e-4;
  return (
    rgb[0] >= -eps && rgb[0] <= 1 + eps &&
    rgb[1] >= -eps && rgb[1] <= 1 + eps &&
    rgb[2] >= -eps && rgb[2] <= 1 + eps
  );
}

function formatOklchHex(targetL: number, targetC: number, hue: number): string {
  const l = clamp(targetL, 0.02, 0.99);
  let c = Math.max(0, targetC);
  let rgb = oklchToLinearRgb(l, c, hue);
  if (!inSrgbGamut(rgb) && c > 0) {
    let lo = 0;
    let hi = c;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) * 0.5;
      const test = oklchToLinearRgb(l, mid, hue);
      if (inSrgbGamut(test)) lo = mid;
      else hi = mid;
    }
    c = lo;
    rgb = oklchToLinearRgb(l, c, hue);
  }
  const toByte = (lin: number): string =>
    Math.round(clamp(linearToSrgb(clamp(lin, 0, 1)), 0, 1) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toByte(rgb[0])}${toByte(rgb[1])}${toByte(rgb[2])}`;
}

function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

function buildPairFromHue(cSrc: number, hue: number, lightnessOffset = 0): UtilityDualTonePair {
  if (cSrc < 0.02) {
    const shift = clamp(lightnessOffset, -0.06, 0.06);
    return {
      baseLight: formatOklchHex(0.26 + shift, 0, 0),
      accentLight: formatOklchHex(0.54 + shift, 0, 0),
      baseDark: formatOklchHex(0.87 - shift, 0, 0),
      accentDark: formatOklchHex(0.62 - shift, 0, 0),
      plateLight: 'linear-gradient(155deg, #ffffffde 0%, #f1f1f1c4 100%)',
      plateDark: 'linear-gradient(155deg, #ffffff1f 0%, #262626b8 100%)',
      selBgLight: formatOklchHex(0.36, 0, 0),
      selBaseLight: formatOklchHex(0.97, 0, 0),
      selAccentLight: formatOklchHex(0.80, 0, 0),
      selBgDark: formatOklchHex(0.78, 0, 0),
      selBaseDark: formatOklchHex(0.20, 0, 0),
      selAccentDark: formatOklchHex(0.42, 0, 0),
    };
  }
  // Warm yellows (around OKLCH 70..108 deg) read muddy when pulled too dark, so
  // lift their light-mode accent slightly to preserve golden luminosity.
  const yellowLift = Math.max(0, 1 - hueDistance(hue, 88) / 28) * 0.06;
  const shift = clamp(lightnessOffset, -0.04, 0.04);
  const tintLightHex = formatOklchHex(0.92, clamp(cSrc * 0.58, 0.026, 0.056), hue);
  const tintDarkHex = formatOklchHex(0.28, clamp(cSrc * 0.78, 0.036, 0.082), hue);
  return {
    baseLight: formatOklchHex(0.33 + shift, clamp(cSrc * 0.9, 0.065, 0.145), hue),
    accentLight: formatOklchHex(0.58 + yellowLift + shift, clamp(cSrc * 1.18, 0.115, 0.195), hue),
    baseDark: formatOklchHex(0.86 - shift, clamp(cSrc * 0.55, 0.045, 0.095), hue),
    accentDark: formatOklchHex(0.67 - shift, clamp(cSrc * 1.18, 0.115, 0.195), hue),
    plateLight: `linear-gradient(155deg, #ffffffdc 0%, ${tintLightHex}c8 100%)`,
    plateDark: `linear-gradient(155deg, #ffffff1f 0%, ${tintDarkHex}bc 100%)`,
    selBgLight: formatOklchHex(0.42, clamp(cSrc * 1.18, 0.09, 0.18), hue),
    selBaseLight: formatOklchHex(0.97, clamp(cSrc * 0.18, 0.008, 0.024), hue),
    selAccentLight: formatOklchHex(0.84, clamp(cSrc * 0.78, 0.06, 0.125), hue),
    selBgDark: formatOklchHex(0.77, clamp(cSrc * 0.98, 0.072, 0.15), hue),
    selBaseDark: formatOklchHex(0.20, clamp(cSrc * 0.55, 0.025, 0.065), hue),
    selAccentDark: formatOklchHex(0.39, clamp(cSrc * 1.08, 0.085, 0.155), hue),
  };
}

/**
 * Derive an ordered sequence of per-utility dual-tone pairings from the active
 * design system's colour tokens. Each pairing uses two distinct lightness steps
 * of an ordered design-system colour (spectrum tokens first, then brand/palette
 * tokens, deduplicated across adjacent tint steps of the same hue), plus
 * light/dark selected-state foreground and plate inversion tokens.
 */
export function deriveUtilityDualTonePairings(
  swatches: readonly UtilityDesignSwatch[],
): UtilityDualTonePair[] {
  const spectrum: OklchColor[] = [];
  const palette: OklchColor[] = [];
  const fallback: OklchColor[] = [];

  for (const s of swatches) {
    const ok = parseHexToOklch(s.value);
    if (!ok) continue;
    const key = (s.path ?? s.ref ?? '').toLowerCase();
    if (/(?:^|[.{])(?:chrome)\./.test(key)) continue;
    if (/(?:^|[.{])(?:spectrum|chart|categorical|data)\./.test(key)) {
      spectrum.push(ok);
    } else if (!/(?:^|[.{])(?:semantic|role)\./.test(key)) {
      palette.push(ok);
    } else {
      fallback.push(ok);
    }
  }

  const ordered = [...spectrum, ...palette, ...fallback];
  const chromatic = ordered.filter(
    (c) => c.c >= 0.032 && (c.c >= 0.06 || (c.l >= 0.14 && c.l <= 0.93)),
  );

  if (chromatic.length === 0) {
    // Purely achromatic design system (e.g. lolly-start ink-and-paper): keep true
    // neutral dual-tone pairs varied gently across lightness offsets.
    return [-0.04, 0, 0.04, -0.02, 0.02].map((off) => buildPairFromHue(0, 0, off));
  }

  const distinct: OklchColor[] = [];
  for (const cand of chromatic) {
    if (distinct.every((d) => hueDistance(cand.h, d.h) >= 18)) {
      distinct.push(cand);
    }
  }

  if (distinct.length >= 4) {
    return distinct.map((c) => buildPairFromHue(c.c, c.h));
  }

  // Minimal 1-3 hue brand: stay faithful to its authored hues while interleaving
  // subtle tonal variants so neighbouring utilities remain visually distinct.
  const expanded: UtilityDualTonePair[] = [];
  for (const off of [0, 0.035, -0.035]) {
    for (const c of distinct) {
      expanded.push(buildPairFromHue(c.c, c.h, off));
    }
  }
  return expanded;
}

export function applyUtilityDualTonePair(el: HTMLElement, pair: UtilityDualTonePair): void {
  el.style.setProperty('--util-pair-base-light', pair.baseLight);
  el.style.setProperty('--util-pair-accent-light', pair.accentLight);
  el.style.setProperty('--util-pair-base-dark', pair.baseDark);
  el.style.setProperty('--util-pair-accent-dark', pair.accentDark);
  el.style.setProperty('--util-plate-bg-light', pair.plateLight);
  el.style.setProperty('--util-plate-bg-dark', pair.plateDark);
  el.style.setProperty('--util-sel-bg-light', pair.selBgLight);
  el.style.setProperty('--util-sel-base-light', pair.selBaseLight);
  el.style.setProperty('--util-sel-accent-light', pair.selAccentLight);
  el.style.setProperty('--util-sel-bg-dark', pair.selBgDark);
  el.style.setProperty('--util-sel-base-dark', pair.selBaseDark);
  el.style.setProperty('--util-sel-accent-dark', pair.selAccentDark);
}

/**
 * Upgrade a single-colour inline tool SVG into a two-tone `.util-icon` SVG
 * (`<g class="util-icon-base">` + `<g class="util-icon-accent">`) for Cover Flow
 * and featured placeholders. Leaves already-two-toned or complex gradient/def SVGs
 * untouched.
 */
export function twoToneSvgPlaceholder(iconSvg: string | undefined): string | undefined {
  if (!iconSvg || iconSvg.includes('util-icon')) return iconSvg;
  const match = /^\s*(<svg\b[^>]*>)([\s\S]*?)(<\/svg>)\s*$/i.exec(iconSvg);
  if (!match) return iconSvg;
  let openTag = match[1]!;
  const inner = match[2]!.trim();
  const closeTag = match[3]!;
  if (!inner || /<(?:defs|linearGradient|radialGradient|clipPath|mask|filter|style)\b/i.test(inner)) {
    return iconSvg;
  }

  const shapeRe = /<(?:path|circle|rect|line|polyline|polygon|ellipse)\b[^>]*(?:\/>|><\/(?:path|circle|rect|line|polyline|polygon|ellipse)>)/gi;
  const shapes = [...inner.matchAll(shapeRe)].map((m) => m[0]);
  if (shapes.length === 0 || shapes.join('').replace(/\s+/g, '') !== inner.replace(/\s+/g, '')) {
    return iconSvg;
  }

  let baseBody = '';
  let accentBody = '';
  if (shapes.length >= 2) {
    const splitAt = Math.ceil(shapes.length / 2);
    baseBody = shapes.slice(0, splitAt).join('');
    accentBody = shapes.slice(splitAt).join('');
  } else {
    const single = shapes[0]!;
    const dMatch = /\bd=(["'])([^"']+)\1/i.exec(single);
    const subpaths = dMatch ? dMatch[2]!.trim().split(/(?=M)/).map((s) => s.trim()).filter(Boolean) : [];
    if (dMatch && subpaths.length >= 2) {
      const splitAt = Math.ceil(subpaths.length / 2);
      const quote = dMatch[1]!;
      const baseD = subpaths.slice(0, splitAt).join(' ');
      const accentD = subpaths.slice(splitAt).join(' ');
      baseBody = single.replace(dMatch[0], `d=${quote}${baseD}${quote}`);
      accentBody = single.replace(dMatch[0], `d=${quote}${accentD}${quote}`);
    } else {
      accentBody = single;
    }
  }

  if (/\bclass=(["'])([^"']*)\1/i.test(openTag)) {
    openTag = openTag.replace(/\bclass=(["'])([^"']*)\1/i, (_all, q: string, cls: string) => `class=${q}${cls ? `${cls} ` : ''}util-icon${q}`);
  } else {
    openTag = openTag.replace(/<svg\b/i, '<svg class="util-icon"');
  }

  const baseGroup = baseBody ? `<g class="util-icon-base">${baseBody}</g>` : '';
  const accentGroup = accentBody ? `<g class="util-icon-accent">${accentBody}</g>` : '';
  return `${openTag}${baseGroup}${accentGroup}${closeTag}`;
}

export function copyUtilityDualToneVars(from: HTMLElement | undefined, to: HTMLElement): void {
  if (!from) return;
  for (const prop of UTILITY_PAIR_CSS_VARS) {
    const val = from.style.getPropertyValue(prop);
    if (val) to.style.setProperty(prop, val);
  }
}

export interface UtilityDualToneController {
  capture(masonry: ParentNode | null): void;
  stamp(): void;
  destroy(): void;
}

export function mountUtilityDualTones(
  viewEl: ParentNode,
  host: { tokens?: { colors?: () => Promise<readonly UtilityDesignSwatch[]> } } | null | undefined,
  onUpdated?: () => void,
): UtilityDualToneController {
  let destroyed = false;
  let pairs: UtilityDualTonePair[] = [];
  let capturedTiles: HTMLElement[] = [];

  const stamp = (): void => {
    if (destroyed || pairs.length === 0) return;
    const masonry = viewEl.querySelector<HTMLElement>('.tool-masonry');
    const liveInGrid = masonry ? [...masonry.querySelectorAll<HTMLElement>('.gtile:not(.gtile--group)')] : [];
    const seen = new Set<HTMLElement>(liveInGrid);
    const orderedTiles = [...liveInGrid];
    for (const tile of capturedTiles) {
      if (!seen.has(tile)) {
        seen.add(tile);
        orderedTiles.push(tile);
      }
    }
    const pairByRef = new Map<string, UtilityDualTonePair>();
    for (let i = 0; i < orderedTiles.length; i++) {
      const tile = orderedTiles[i]!;
      const pair = pairs[i % pairs.length]!;
      applyUtilityDualTonePair(tile, pair);
      const ref = tile.dataset.selectRef || tile.dataset.toolId;
      if (ref) pairByRef.set(ref, pair);
    }
    let featIdx = 0;
    const featByRef = new Map<string, UtilityDualTonePair>();
    for (const ftile of viewEl.querySelectorAll<HTMLElement>('.ftile[data-tool]')) {
      const ref = ftile.dataset.tool ?? '';
      let pair = pairByRef.get(ref) ?? featByRef.get(ref);
      if (!pair) {
        pair = pairs[featIdx % pairs.length]!;
        if (ref) featByRef.set(ref, pair);
        featIdx++;
      }
      applyUtilityDualTonePair(ftile, pair);
    }
  };

  void (async () => {
    try {
      const swatches = (await host?.tokens?.colors?.()) ?? [];
      if (destroyed) return;
      pairs = deriveUtilityDualTonePairings(swatches);
      stamp();
      onUpdated?.();
    } catch {
      /* unbranded / offline token fallback */
    }
  })();

  return {
    capture(masonry: ParentNode | null): void {
      if (!masonry) return;
      capturedTiles = [...masonry.querySelectorAll<HTMLElement>('.gtile:not(.gtile--group)')];
    },
    stamp,
    destroy(): void {
      destroyed = true;
      capturedTiles = [];
    },
  };
}

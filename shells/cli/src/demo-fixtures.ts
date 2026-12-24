// SPDX-License-Identifier: MPL-2.0
/**
 * Self-contained starter fixture for `lolly demo`.
 *
 * Ships three tiny, real Lolly tools (manifest + Handlebars template + pure-JS hook)
 * plus a W3C DTCG 2025.10 starter token document. Nothing here touches LOLLY_ROOT or
 * a brand catalog, so `lolly demo` runs straight from the content-free npm package.
 */

export interface DemoToolFixture {
  id: string;
  outFile: string;
  title: string;
  files: Record<string, string>;
}

/**
 * Sample W3C DTCG 2025.10 design tokens using `$type` and `$value` with structured
 * sRGB color objects (plus hex fallback), dimensions, and font families.
 */
export const DEMO_TOKENS_DTCG = {
  $schema: 'https://www.designtokens.org/tr/2025.10/format/',
  $description: 'Starter W3C DTCG 2025.10 tokens emitted and consumed by `lolly demo`.',
  color: {
    $type: 'color',
    ink: {
      $value: { colorSpace: 'srgb', components: [0.09, 0.11, 0.16], hex: '#171c29' },
      $description: 'Primary foreground ink.',
    },
    muted: {
      $value: { colorSpace: 'srgb', components: [0.36, 0.4, 0.48], hex: '#5c667a' },
      $description: 'Secondary caption and axis text.',
    },
    surface: {
      $value: { colorSpace: 'srgb', components: [0.98, 0.98, 0.96], hex: '#fafaf5' },
      $description: 'Paper background surface.',
    },
    card: {
      $value: { colorSpace: 'srgb', components: [1, 1, 1], hex: '#ffffff' },
      $description: 'Elevated card surface.',
    },
    border: {
      $value: { colorSpace: 'srgb', components: [0.87, 0.89, 0.92], hex: '#dee3eb' },
      $description: 'Hairline dividers and grid lines.',
    },
    primary: {
      $value: { colorSpace: 'srgb', components: [0.08, 0.47, 0.42], hex: '#14786b' },
      $description: 'Primary brand accent.',
    },
    accent: {
      $value: { colorSpace: 'srgb', components: [0.91, 0.38, 0.21], hex: '#e86136' },
      $description: 'Secondary highlight accent.',
    },
    highlight: {
      $value: { colorSpace: 'srgb', components: [0.91, 0.96, 0.95], hex: '#e8f5f2' },
      $description: 'Soft accent tint for badges.',
    },
  },
  font: {
    sans: {
      $type: 'fontFamily',
      $value: 'system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif',
    },
    mono: {
      $type: 'fontFamily',
      $value: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    },
  },
  radius: {
    $type: 'dimension',
    card: { $value: '18px' },
    bar: { $value: '6px' },
    pill: { $value: '999px' },
  },
} as const;

const CHART_MANIFEST = {
  id: 'demo-chart',
  name: 'Starter Data Chart',
  description: 'Minimal SVG bar chart rendered through the Lolly engine from DTCG 2025.10 tokens.',
  version: '1.0.0',
  engineVersion: '^1.0.0',
  status: 'official',
  render: { width: 800, height: 460, formats: ['svg'] },
  hooks: { onInit: true, onInput: true },
  inputs: [
    { id: 'title', label: 'Title', type: 'text', default: 'Quarterly Asset Output' },
    { id: 'subtitle', label: 'Subtitle', type: 'text', default: 'Generated deterministically from DTCG 2025.10 tokens' },
    { id: 'series', label: 'Data (label:value)', type: 'text', default: 'Q1:42,Q2:68,Q3:54,Q4:91' },
  ],
};

const CHART_HOOKS = `
function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function resolveColor(host, path, fallback) {
  if (!host.tokens) return fallback;
  const v = await host.tokens.resolve(path);
  if (typeof v === 'string' && v) return v;
  if (v && typeof v === 'object' && typeof v.hex === 'string') return v.hex;
  return fallback;
}

async function onInit({ model, host }) {
  return compute(model, host);
}

async function onInput({ model, host }) {
  return compute(model, host);
}

async function compute(model, host) {
  const byId = Object.fromEntries(model.map(m => [m.id, m.value]));
  const rawSeries = String(byId.series || 'Q1:42,Q2:68,Q3:54,Q4:91');
  const points = rawSeries.split(',').map(part => {
    const [label, num] = part.split(':');
    return { label: (label || '').trim(), value: Math.max(0, Number(num) || 0) };
  }).filter(p => p.label.length > 0);
  const maxVal = Math.max(10, ...points.map(p => p.value));
  const stepMax = Math.ceil(maxVal / 20) * 20;

  const ink = await resolveColor(host, 'color.ink', '#171c29');
  const muted = await resolveColor(host, 'color.muted', '#5c667a');
  const surface = await resolveColor(host, 'color.surface', '#fafaf5');
  const card = await resolveColor(host, 'color.card', '#ffffff');
  const border = await resolveColor(host, 'color.border', '#dee3eb');
  const primary = await resolveColor(host, 'color.primary', '#14786b');
  const accent = await resolveColor(host, 'color.accent', '#e86136');
  const fontSans = host.tokens ? (await host.tokens.resolve('font.sans')) || 'system-ui, sans-serif' : 'system-ui, sans-serif';
  const fontMono = host.tokens ? (await host.tokens.resolve('font.mono')) || 'ui-monospace, monospace' : 'ui-monospace, monospace';

  const plotX = 76;
  const plotY = 128;
  const plotW = 668;
  const plotH = 250;
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const grid = ticks.map(t => {
    const val = Math.round(stepMax * t);
    const y = Math.round(plotY + plotH - plotH * t);
    return { y, val };
  });

  const slotW = plotW / Math.max(1, points.length);
  const barW = Math.min(96, Math.round(slotW * 0.58));
  const bestVal = Math.max(...points.map(p => p.value));
  const bars = points.map((p, idx) => {
    const h = Math.max(2, Math.round((p.value / stepMax) * plotH));
    const x = Math.round(plotX + slotW * idx + (slotW - barW) / 2);
    const y = plotY + plotH - h;
    return {
      x,
      y,
      w: barW,
      h,
      cx: Math.round(x + barW / 2),
      labelY: plotY + plotH + 26,
      valY: y - 10,
      label: esc(p.label),
      value: String(p.value),
      fill: p.value === bestVal ? accent : primary,
    };
  });

  return {
    safeTitle: esc(byId.title || 'Quarterly Asset Output'),
    safeSubtitle: esc(byId.subtitle || ''),
    ink, muted, surface, card, border, primary, accent, fontSans, fontMono,
    plotX, plotY, plotW, plotH, plotBottom: plotY + plotH, plotRight: plotX + plotW,
    grid, bars,
  };
}
`;

const CHART_TEMPLATE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 460" width="800" height="460" role="img" aria-label="{{safeTitle}}">
  <rect x="0" y="0" width="800" height="460" fill="{{surface}}"/>
  <rect x="24" y="24" width="752" height="412" rx="18" fill="{{card}}" stroke="{{border}}" stroke-width="1.5"/>
  <text x="56" y="68" fill="{{ink}}" font-family="{{fontSans}}" font-size="24" font-weight="700">{{safeTitle}}</text>
  <text x="56" y="94" fill="{{muted}}" font-family="{{fontSans}}" font-size="13">{{safeSubtitle}}</text>
  <text x="744" y="66" text-anchor="end" fill="{{primary}}" font-family="{{fontMono}}" font-size="11" font-weight="600">DTCG 2025.10</text>
  {{#each grid}}
  <line x1="{{../plotX}}" y1="{{this.y}}" x2="{{../plotRight}}" y2="{{this.y}}" stroke="{{../border}}" stroke-width="1" stroke-dasharray="4 4"/>
  <text x="64" y="{{this.y}}" dy="4" text-anchor="end" fill="{{../muted}}" font-family="{{../fontMono}}" font-size="11">{{this.val}}</text>
  {{/each}}
  <line x1="{{plotX}}" y1="{{plotBottom}}" x2="{{plotRight}}" y2="{{plotBottom}}" stroke="{{ink}}" stroke-width="1.5"/>
  {{#each bars}}
  <rect x="{{this.x}}" y="{{this.y}}" width="{{this.w}}" height="{{this.h}}" rx="6" fill="{{this.fill}}"/>
  <text x="{{this.cx}}" y="{{this.valY}}" text-anchor="middle" fill="{{../ink}}" font-family="{{../fontMono}}" font-size="13" font-weight="700">{{this.value}}</text>
  <text x="{{this.cx}}" y="{{this.labelY}}" text-anchor="middle" fill="{{../muted}}" font-family="{{../fontSans}}" font-size="13" font-weight="600">{{this.label}}</text>
  {{/each}}
  <text x="56" y="422" fill="{{muted}}" font-family="{{fontMono}}" font-size="10">Rendered locally with @lolly-tools/cli demo</text>
</svg>`;

const QR_MANIFEST = {
  id: 'demo-qr',
  name: 'Starter QR Code',
  description: 'ISO/IEC 18004 byte-mode QR code (EC level L, versions 1 to 4) rendered as SVG.',
  version: '1.0.0',
  engineVersion: '^1.0.0',
  status: 'official',
  render: { width: 320, height: 360, formats: ['svg'] },
  hooks: { onInit: true, onInput: true },
  inputs: [
    { id: 'url', label: 'URL', type: 'text', default: 'https://lolly.tools' },
    { id: 'caption', label: 'Caption', type: 'text', default: 'lolly.tools' },
  ],
};

// Pure-JS ISO/IEC 18004 QR encoder (Byte mode, EC-L, versions 1-4, single RS block).
const QR_HOOKS = `
const VERSION_SPECS = [
  null,
  { size: 21, dataBytes: 19, ecBytes: 7, align: [] },
  { size: 25, dataBytes: 34, ecBytes: 10, align: [6, 18] },
  { size: 29, dataBytes: 55, ecBytes: 15, align: [6, 22] },
  { size: 33, dataBytes: 80, ecBytes: 20, align: [6, 26] },
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a, b) {
  return a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGenerator(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data, ecLen) {
  const gen = rsGenerator(ecLen);
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    for (let j = 0; j < ecLen - 1; j++) rem[j] = rem[j + 1];
    rem[ecLen - 1] = 0;
    for (let j = 0; j < ecLen; j++) rem[j] ^= gfMul(gen[j + 1], factor);
  }
  return rem;
}

function bchFormat(data5) {
  let v = data5 << 10;
  const g = 0x537;
  for (let bit = 14; bit >= 10; bit--) {
    if ((v >> bit) & 1) v ^= g << (bit - 10);
  }
  return ((data5 << 10) | v) ^ 0x5412;
}

function utf8Bytes(str) {
  return Array.from(new TextEncoder().encode(str));
}

function buildCodewords(bytes, spec) {
  const bits = [];
  const push = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  push(0b0100, 4);
  push(bytes.length, 8);
  for (const b of bytes) push(b, 8);
  const maxBits = spec.dataBytes * 8;
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const data = new Uint8Array(spec.dataBytes);
  for (let i = 0; i < bits.length / 8; i++) {
    let byte = 0;
    for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i * 8 + b];
    data[i] = byte;
  }
  const pads = [0xec, 0x11];
  for (let i = bits.length / 8, p = 0; i < spec.dataBytes; i++, p++) data[i] = pads[p & 1];
  const ec = rsEncode(data, spec.ecBytes);
  const all = new Uint8Array(data.length + ec.length);
  all.set(data, 0);
  all.set(ec, data.length);
  return all;
}

function makeMatrix(text) {
  const bytes = utf8Bytes(text);
  let version = 1;
  while (version < VERSION_SPECS.length && bytes.length > VERSION_SPECS[version].dataBytes - 2) version++;
  if (version >= VERSION_SPECS.length) throw new Error('Demo QR input exceeds version 4 byte capacity (78 bytes).');
  const spec = VERSION_SPECS[version];
  const n = spec.size;
  const grid = Array.from({ length: n }, () => new Int8Array(n).fill(-1));
  const reserved = Array.from({ length: n }, () => new Uint8Array(n));

  const setFn = (r, c, v) => {
    if (r < 0 || r >= n || c < 0 || c >= n) return;
    grid[r][c] = v ? 1 : 0;
    reserved[r][c] = 1;
  };

  const finder = (top, left) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const inBox = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const onOuter = r === 0 || r === 6 || c === 0 || c === 6;
        const inCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setFn(top + r, left + c, inBox && (onOuter || inCenter));
      }
    }
  };
  finder(0, 0);
  finder(0, n - 7);
  finder(n - 7, 0);

  for (let i = 8; i < n - 8; i++) {
    setFn(6, i, i % 2 === 0);
    setFn(i, 6, i % 2 === 0);
  }

  if (spec.align.length >= 2) {
    const ar = spec.align[1];
    const ac = spec.align[1];
    for (let r = -2; r <= 2; r++) {
      for (let c = -2; c <= 2; c++) {
        const d = Math.max(Math.abs(r), Math.abs(c));
        setFn(ar + r, ac + c, d === 0 || d === 2);
      }
    }
  }

  // Dark module and reserved format information slots.
  setFn(4 * version + 9, 8, true);
  for (let i = 0; i <= 8; i++) {
    if (!reserved[8][i]) setFn(8, i, false);
    if (!reserved[i][8]) setFn(i, 8, false);
  }
  for (let i = 0; i < 8; i++) {
    if (!reserved[8][n - 1 - i]) setFn(8, n - 1 - i, false);
  }
  for (let i = 0; i < 7; i++) {
    if (!reserved[n - 1 - i][8]) setFn(n - 1 - i, 8, false);
  }

  const codewords = buildCodewords(bytes, spec);
  const dataBits = [];
  for (const cw of codewords) {
    for (let i = 7; i >= 0; i--) dataBits.push((cw >> i) & 1);
  }

  let bitIdx = 0;
  let upward = true;
  for (let col = n - 1; col >= 1; col -= 2) {
    if (col === 6) col--;
    for (let i = 0; i < n; i++) {
      const r = upward ? n - 1 - i : i;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (!reserved[r][c]) {
          const bit = bitIdx < dataBits.length ? dataBits[bitIdx++] : 0;
          grid[r][c] = bit;
        }
      }
    }
    upward = !upward;
  }

  const applyMask = (mask) => {
    const out = grid.map(row => Int8Array.from(row));
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (reserved[r][c]) continue;
        let flip = false;
        if (mask === 0) flip = (r + c) % 2 === 0;
        else if (mask === 1) flip = r % 2 === 0;
        else if (mask === 2) flip = c % 3 === 0;
        else if (mask === 3) flip = (r + c) % 3 === 0;
        else if (mask === 4) flip = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
        else if (mask === 5) flip = ((r * c) % 2) + ((r * c) % 3) === 0;
        else if (mask === 6) flip = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
        else if (mask === 7) flip = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
        if (flip) out[r][c] ^= 1;
      }
    }
    const fmt = bchFormat((0b01 << 3) | mask);
    const fmtBit = i => (fmt >> i) & 1;
    // Top-left copy (LSB at (8, n-1) / (n-1, 8)).
    const tlCoords = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
    ];
    for (let i = 0; i < 15; i++) {
      const [r, c] = tlCoords[i];
      out[r][c] = fmtBit(14 - i);
    }
    for (let i = 0; i < 7; i++) out[n - 1 - i][8] = fmtBit(14 - i);
    for (let i = 0; i < 8; i++) out[8][n - 8 + i] = fmtBit(7 - i);
    return out;
  };

  const score = (m) => {
    let p = 0;
    for (let r = 0; r < n; r++) {
      let run = 1;
      for (let c = 1; c < n; c++) {
        if (m[r][c] === m[r][c - 1]) run++;
        else { if (run >= 5) p += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) p += 3 + (run - 5);
    }
    for (let c = 0; c < n; c++) {
      let run = 1;
      for (let r = 1; r < n; r++) {
        if (m[r][c] === m[r - 1][c]) run++;
        else { if (run >= 5) p += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) p += 3 + (run - 5);
    }
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n - 1; c++) {
        const v = m[r][c];
        if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) p += 3;
      }
    }
    return p;
  };

  let best = null;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const candidate = applyMask(mask);
    const s = score(candidate);
    if (s < bestScore) { bestScore = s; best = candidate; }
  }
  return { matrix: best, size: n };
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function onInit({ model, host }) {
  return compute(model, host);
}

async function onInput({ model, host }) {
  return compute(model, host);
}

async function compute(model, host) {
  const byId = Object.fromEntries(model.map(m => [m.id, m.value]));
  const url = String(byId.url || 'https://lolly.tools');
  const caption = String(byId.caption || url);
  const { matrix, size } = makeMatrix(url);
  const quiet = 4;
  const total = size + quiet * 2;
  const scale = 256 / total;
  const ox = 32;
  const oy = 32;
  const parts = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (matrix[r][c]) {
        const x = (ox + (c + quiet) * scale).toFixed(2);
        const y = (oy + (r + quiet) * scale).toFixed(2);
        const s = (scale + 0.05).toFixed(2);
        parts.push(\`M\${x} \${y}h\${s}v\${s}h-\${s}z\`);
      }
    }
  }
  const resolveColor = async (path, fallback) => {
    if (!host.tokens) return fallback;
    const v = await host.tokens.resolve(path);
    if (typeof v === 'string' && v) return v;
    if (v && typeof v === 'object' && typeof v.hex === 'string') return v.hex;
    return fallback;
  };
  const ink = await resolveColor('color.ink', '#171c29');
  const muted = await resolveColor('color.muted', '#5c667a');
  const card = await resolveColor('color.card', '#ffffff');
  const border = await resolveColor('color.border', '#dee3eb');
  const fontMono = host.tokens ? (await host.tokens.resolve('font.mono')) || 'ui-monospace, monospace' : 'ui-monospace, monospace';
  return {
    pathData: parts.join(''),
    safeUrl: esc(url),
    safeCaption: esc(caption),
    ink, muted, card, border, fontMono,
  };
}
`;

const QR_TEMPLATE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 360" width="320" height="360" role="img" aria-label="QR code for {{safeUrl}}">
  <rect x="0" y="0" width="320" height="360" rx="18" fill="{{card}}" stroke="{{border}}" stroke-width="1.5"/>
  <rect x="32" y="32" width="256" height="256" rx="8" fill="#ffffff"/>
  <path d="{{pathData}}" fill="{{ink}}"/>
  <text x="160" y="318" text-anchor="middle" fill="{{ink}}" font-family="{{fontMono}}" font-size="14" font-weight="700">{{safeCaption}}</text>
  <text x="160" y="338" text-anchor="middle" fill="{{muted}}" font-family="{{fontMono}}" font-size="10">ISO/IEC 18004 QR | EC-L</text>
</svg>`;

const SOCIAL_MANIFEST = {
  id: 'demo-social-card',
  name: 'Starter Social Card',
  description: 'Open Graph social card SVG hydrated with W3C DTCG 2025.10 tokens.',
  version: '1.0.0',
  engineVersion: '^1.0.0',
  status: 'official',
  render: { width: 1200, height: 630, formats: ['svg'] },
  hooks: { onInit: true, onInput: true },
  inputs: [
    { id: 'badge', label: 'Badge', type: 'text', default: 'LOLLY CLI DEMO' },
    { id: 'headline', label: 'Headline', type: 'text', default: 'On-brand assets from the terminal' },
    { id: 'subtitle', label: 'Subtitle', type: 'text', default: 'Deterministic SVG output powered by W3C DTCG 2025.10 tokens.' },
    { id: 'footer', label: 'Footer', type: 'text', default: 'lolly.tools  |  npx @lolly-tools/cli demo' },
  ],
};

const SOCIAL_HOOKS = `
function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

async function resolve(host, path, fallback) {
  if (!host.tokens) return fallback;
  const v = await host.tokens.resolve(path);
  if (typeof v === 'string' && v) return v;
  if (v && typeof v === 'object' && typeof v.hex === 'string') return v.hex;
  return fallback;
}

async function onInit({ model, host }) {
  return compute(model, host);
}

async function onInput({ model, host }) {
  return compute(model, host);
}

async function compute(model, host) {
  const byId = Object.fromEntries(model.map(m => [m.id, m.value]));
  const words = String(byId.headline || 'On-brand assets from the terminal').split(/\\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > 26 && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = (cur + ' ' + w).trim();
    }
  }
  if (cur) lines.push(cur);
  const headlineLines = lines.slice(0, 3).map((text, idx) => ({ text: esc(text), y: 274 + idx * 74 }));

  return {
    safeBadge: esc(byId.badge || 'LOLLY CLI DEMO'),
    headlineLines,
    safeSubtitle: esc(byId.subtitle || ''),
    safeFooter: esc(byId.footer || 'lolly.tools'),
    ink: await resolve(host, 'color.ink', '#171c29'),
    muted: await resolve(host, 'color.muted', '#5c667a'),
    surface: await resolve(host, 'color.surface', '#fafaf5'),
    card: await resolve(host, 'color.card', '#ffffff'),
    border: await resolve(host, 'color.border', '#dee3eb'),
    primary: await resolve(host, 'color.primary', '#14786b'),
    accent: await resolve(host, 'color.accent', '#e86136'),
    highlight: await resolve(host, 'color.highlight', '#e8f5f2'),
    fontSans: await resolve(host, 'font.sans', 'system-ui, sans-serif'),
    fontMono: await resolve(host, 'font.mono', 'ui-monospace, monospace'),
  };
}
`;

const SOCIAL_TEMPLATE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630" role="img" aria-label="Social card">
  <rect x="0" y="0" width="1200" height="630" fill="{{surface}}"/>
  <rect x="44" y="44" width="1112" height="542" rx="24" fill="{{card}}" stroke="{{border}}" stroke-width="2"/>
  <rect x="44" y="44" width="18" height="542" rx="9" fill="{{primary}}"/>
  <circle cx="1012" cy="186" r="142" fill="{{highlight}}"/>
  <circle cx="1046" cy="242" r="56" fill="{{accent}}" opacity="0.16"/>
  <rect x="116" y="114" width="214" height="38" rx="19" fill="{{highlight}}" stroke="{{primary}}" stroke-width="1.5"/>
  <text x="223" y="139" text-anchor="middle" fill="{{primary}}" font-family="{{fontMono}}" font-size="14" font-weight="700" letter-spacing="1.2">{{safeBadge}}</text>
  {{#each headlineLines}}
  <text x="116" y="{{this.y}}" fill="{{../ink}}" font-family="{{../fontSans}}" font-size="62" font-weight="800" letter-spacing="-1">{{this.text}}</text>
  {{/each}}
  <text x="116" y="478" fill="{{muted}}" font-family="{{fontSans}}" font-size="25">{{safeSubtitle}}</text>
  <line x1="116" y1="518" x2="1096" y2="518" stroke="{{border}}" stroke-width="1.5"/>
  <text x="116" y="556" fill="{{muted}}" font-family="{{fontMono}}" font-size="18" font-weight="600">{{safeFooter}}</text>
  <text x="1096" y="556" text-anchor="end" fill="{{primary}}" font-family="{{fontMono}}" font-size="16" font-weight="700">DTCG 2025.10</text>
</svg>`;

export const DEMO_TOOLS: readonly DemoToolFixture[] = [
  {
    id: 'demo-chart',
    outFile: 'chart.svg',
    title: 'Starter Data Chart',
    files: {
      'tool.json': `${JSON.stringify(CHART_MANIFEST, null, 2)}\n`,
      'template.html': CHART_TEMPLATE,
      'hooks.js': CHART_HOOKS,
    },
  },
  {
    id: 'demo-qr',
    outFile: 'qr-code.svg',
    title: 'Starter QR Code',
    files: {
      'tool.json': `${JSON.stringify(QR_MANIFEST, null, 2)}\n`,
      'template.html': QR_TEMPLATE,
      'hooks.js': QR_HOOKS,
    },
  },
  {
    id: 'demo-social-card',
    outFile: 'social-card.svg',
    title: 'Starter Social Card',
    files: {
      'tool.json': `${JSON.stringify(SOCIAL_MANIFEST, null, 2)}\n`,
      'template.html': SOCIAL_TEMPLATE,
      'hooks.js': SOCIAL_HOOKS,
    },
  },
];

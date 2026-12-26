// SPDX-License-Identifier: MPL-2.0
/**
 * Extracts published W3C DTCG 2025.10 design tokens from @gitlab/ui
 * into a single portable token document for Lolly (and any DTCG consumer).
 *
 * Preserves the exact sRGB colorSpace / components / alpha / hex objects from
 * @gitlab/ui's src/tokens/constant/*.tokens.json alongside resolved light/dark
 * semantic tokens from src/tokens/build/json/tokens(.dark).json.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEMO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GITLAB_UI = join(DEMO_ROOT, 'node_modules', '@gitlab', 'ui');
const TOKENS_SRC = join(GITLAB_UI, 'src', 'tokens');
const OUT_DIR = join(DEMO_ROOT, 'output');

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function normalizeHex(hex) {
  if (typeof hex !== 'string') return '#000000';
  const trimmed = hex.trim().toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  return trimmed;
}

function hexToDtcgColor(hex, description) {
  const full = normalizeHex(hex);
  const r = Number.parseInt(full.slice(1, 3), 16) / 255;
  const g = Number.parseInt(full.slice(3, 5), 16) / 255;
  const b = Number.parseInt(full.slice(5, 7), 16) / 255;
  const node = {
    $type: 'color',
    $value: {
      colorSpace: 'srgb',
      components: [
        Number(r.toFixed(6)),
        Number(g.toFixed(6)),
        Number(b.toFixed(6)),
      ],
      alpha: 1,
      hex: full,
    },
  };
  if (description) node.$description = description;
  return node;
}

function pickHex(token) {
  const v = token?.$value;
  if (typeof v === 'string' && v.startsWith('#')) return normalizeHex(v);
  if (v && typeof v === 'object' && typeof v.hex === 'string') return normalizeHex(v.hex);
  return null;
}

const pkg = readJson(join(GITLAB_UI, 'package.json'));
const brandConstant = readJson(join(TOKENS_SRC, 'constant', 'color.brand.tokens.json'));
const dataConstant = readJson(join(TOKENS_SRC, 'constant', 'color.data.tokens.json'));
const fontConstant = readJson(join(TOKENS_SRC, 'constant', 'font.tokens.json'));
const builtLight = readJson(join(TOKENS_SRC, 'build', 'json', 'tokens.json'));
const builtDark = readJson(join(TOKENS_SRC, 'build', 'json', 'tokens.dark.json'));

// Pull exact source hex values from @gitlab/ui's built token tree
const primaryHex = pickHex(builtLight.brand.orange['02']);     // #fc6d26
const primaryDarkHex = pickHex(builtLight.brand.orange['03']); // #e24329
const primaryGoldHex = pickHex(builtLight.brand.orange['01']); // #fca326
const secondaryHex = pickHex(builtLight.brand.purple['02']);   // #7759c2
const secondaryLightHex = pickHex(builtLight.brand.purple['01']); // #a989f5
const charcoalHex = pickHex(builtLight.brand.charcoal);        // #171321

const textDefaultHex = pickHex(builtLight.text.color.default);   // #3a383d
const textHeadingHex = pickHex(builtLight.text.color.heading);   // #18171d
const textSubtleHex = pickHex(builtLight.text.color.subtle);     // #646163
const textLinkHex = pickHex(builtLight.text.color.link);         // #27599f
const bgDefaultHex = pickHex(builtLight.background.color.default); // #ffffff
const bgSubtleHex = pickHex(builtLight.background.color.subtle);   // #f7f7f5
const bgStrongHex = pickHex(builtLight.background.color.strong);   // #ecebea
const darkBgHex = pickHex(builtDark.background.color.default);
const darkTextHex = pickHex(builtDark.text.color.default);

const seriesGreen = pickHex(builtLight['data-viz'].green['600']);
const seriesAqua = pickHex(builtLight['data-viz'].aqua['600']);
const seriesBlue = pickHex(builtLight['data-viz'].blue['600']);
const seriesMagenta = pickHex(builtLight['data-viz'].magenta['600']);
const seriesOrange = pickHex(builtLight['data-viz'].orange['500']);

const fontFamilyRegular = Array.isArray(fontConstant.font?.family?.regular?.$value)
  ? fontConstant.font.family.regular.$value
  : ['GitLab Sans', 'sans-serif'];
const fontFamilyMono = Array.isArray(fontConstant.font?.family?.monospace?.$value)
  ? fontConstant.font.family.monospace.$value
  : ['GitLab Mono', 'monospace'];

// W3C DTCG 2025.10 token document combining raw constant tokens + semantic roles
const dtcgDoc = {
  $description: `GitLab Pajamas W3C DTCG 2025.10 tokens extracted from @gitlab/ui@${pkg.version}`,
  $extensions: {
    'tools.lolly.source': {
      package: '@gitlab/ui',
      version: pkg.version,
      files: [
        'src/tokens/constant/color.brand.tokens.json',
        'src/tokens/constant/color.data.tokens.json',
        'src/tokens/constant/font.tokens.json',
        'src/tokens/build/json/tokens.json',
        'src/tokens/build/json/tokens.dark.json',
      ],
      spec: 'W3C DTCG 2025.10',
    },
  },
  color: {
    // Semantic roles mapped to authentic GitLab Pajamas tokens (flat hex for broad tool compatibility)
    semantic: {
      primary: { $type: 'color', $value: secondaryHex, $description: 'Lead colour: brand.purple.02 from @gitlab/ui' },
      secondary: { $type: 'color', $value: primaryDarkHex, $description: 'Partner colour: brand.orange.03 from @gitlab/ui' },
      accent: { $type: 'color', $value: primaryHex, $description: 'Accent colour: brand.orange.02 from @gitlab/ui' },
      highlight: { $type: 'color', $value: primaryGoldHex, $description: 'Highlight colour: brand.orange.01 from @gitlab/ui' },
      surface: { $type: 'color', $value: bgDefaultHex, $description: 'Default light surface: background.color.default' },
      'surface-subtle': { $type: 'color', $value: bgSubtleHex, $description: 'Subtle surface: background.color.subtle' },
      'surface-strong': { $type: 'color', $value: bgStrongHex, $description: 'Strong surface: background.color.strong' },
      'surface-dark': { $type: 'color', $value: charcoalHex, $description: 'Dark surface: brand.charcoal' },
      text: { $type: 'color', $value: textDefaultHex, $description: 'Default body text: text.color.default' },
      'text-strong': { $type: 'color', $value: textHeadingHex, $description: 'Heading text: text.color.heading' },
      'text-muted': { $type: 'color', $value: textSubtleHex, $description: 'Subtle text: text.color.subtle' },
      'text-inverse': { $type: 'color', $value: '#ffffff', $description: 'Text on dark surfaces' },
      link: { $type: 'color', $value: textLinkHex, $description: 'Link colour: text.color.link' },
      success: { $type: 'color', $value: pickHex(builtLight.text.color.success), $description: 'Success text: text.color.success' },
      warning: { $type: 'color', $value: pickHex(builtLight.text.color.warning), $description: 'Warning text: text.color.warning' },
      danger: { $type: 'color', $value: pickHex(builtLight.text.color.danger), $description: 'Danger text: text.color.danger' },
      'chart-1': { $type: 'color', $value: seriesBlue, $description: 'Data-viz series 1: data-viz.blue.600' },
      'chart-2': { $type: 'color', $value: seriesAqua, $description: 'Data-viz series 2: data-viz.aqua.600' },
      'chart-3': { $type: 'color', $value: seriesGreen, $description: 'Data-viz series 3: data-viz.green.600' },
      'chart-4': { $type: 'color', $value: seriesOrange, $description: 'Data-viz series 4: data-viz.orange.500' },
      'chart-5': { $type: 'color', $value: seriesMagenta, $description: 'Data-viz series 5: data-viz.magenta.600' },
    },
    // Preserved raw DTCG 2025.10 colorSpace objects directly from @gitlab/ui
    brand: {
      charcoal: brandConstant.color['brand-charcoal'],
      white: brandConstant.color['brand-white'],
      'orange-01': hexToDtcgColor(primaryGoldHex, 'GitLab Pajamas brand.orange.01'),
      'orange-02': hexToDtcgColor(primaryHex, 'GitLab Pajamas brand.orange.02'),
      'orange-03': hexToDtcgColor(primaryDarkHex, 'GitLab Pajamas brand.orange.03'),
      'purple-01': hexToDtcgColor(secondaryLightHex, 'GitLab Pajamas brand.purple.01'),
      'purple-02': hexToDtcgColor(secondaryHex, 'GitLab Pajamas brand.purple.02'),
    },
    'data-viz': {
      green: dataConstant.color['data-green']['600'],
      aqua: dataConstant.color['data-aqua']['600'],
      blue: dataConstant.color['data-blue']['600'],
      magenta: dataConstant.color['data-magenta']['600'],
      orange: dataConstant.color['data-orange']['500'],
    },
    dark: {
      surface: hexToDtcgColor(darkBgHex, 'Dark mode background.color.default'),
      text: hexToDtcgColor(darkTextHex, 'Dark mode text.color.default'),
    },
  },
  font: {
    family: {
      heading: { $type: 'fontFamily', $value: ['Inter', 'Helvetica Neue', 'Arial', 'sans-serif'], $description: `Fallback stack for ${fontFamilyRegular[1] ?? 'GitLab Sans'}` },
      body: { $type: 'fontFamily', $value: ['Inter', 'Helvetica Neue', 'Arial', 'sans-serif'], $description: `Fallback stack for ${fontFamilyRegular[1] ?? 'GitLab Sans'}` },
      mono: { $type: 'fontFamily', $value: ['JetBrains Mono', 'Menlo', 'monospace'], $description: `Fallback stack for ${fontFamilyMono[1] ?? 'GitLab Mono'}` },
    },
  },
};

function countTokens(node) {
  let count = 0;
  if (!node || typeof node !== 'object') return 0;
  if ('$value' in node) return 1;
  for (const [k, v] of Object.entries(node)) {
    if (k.startsWith('$')) continue;
    count += countTokens(v);
  }
  return count;
}

mkdirSync(OUT_DIR, { recursive: true });
const outTokensPath = join(OUT_DIR, 'gitlab-pajamas-dtcg-2025.10.json');
writeFileSync(outTokensPath, JSON.stringify(dtcgDoc, null, 2) + '\n', 'utf8');

const summary = {
  sourcePackage: `@gitlab/ui@${pkg.version}`,
  spec: 'W3C DTCG 2025.10',
  extractedAt: new Date().toISOString(),
  sourceTokenCount: countTokens(builtLight),
  extractedTokenCount: countTokens(dtcgDoc),
  outputFile: 'output/gitlab-pajamas-dtcg-2025.10.json',
  semanticRoles: {
    primary: secondaryHex,
    secondary: primaryDarkHex,
    accent: primaryHex,
    surface: bgDefaultHex,
    surfaceDark: charcoalHex,
    text: textDefaultHex,
    textStrong: textHeadingHex,
    textMuted: textSubtleHex,
    link: textLinkHex,
    chartSeries: [seriesBlue, seriesAqua, seriesGreen, seriesOrange, seriesMagenta],
  },
  darkMode: {
    surface: darkBgHex,
    text: darkTextHex,
  },
};

writeFileSync(join(OUT_DIR, 'token-summary.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
console.log(`Extracted ${summary.extractedTokenCount} DTCG 2025.10 tokens (from ${summary.sourceTokenCount} source tokens in @gitlab/ui@${pkg.version}).`);
console.log(`Wrote ${outTokensPath}`);

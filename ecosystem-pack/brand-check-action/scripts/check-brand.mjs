#!/usr/bin/env node
// SPDX-License-Identifier: MPL-2.0
/**
 * Deterministic brand and contrast checker for CI pull requests.
 *
 * Checks .lolly, .svg, .pptx, and W3C DTCG token JSON files for:
 *   - design.text.contrast-low (WCAG 2.1 contrast below 4.5:1 normal / 3.0:1 large)
 *   - brand.color.off-palette  (hardcoded SVG hex colours outside the token palette)
 *   - Optional full `lolly check --file=<tokens> --browser=off --json` delegation
 *     when LOLLY_ROOT is configured.
 *
 * Emits GitHub Actions ::error / ::warning workflow annotations and appends a
 * Markdown summary table to $GITHUB_STEP_SUMMARY when set.
 */
import { execFileSync } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  readdirSync,
  readFileSync,
  lstatSync,
} from 'node:fs';
import { extname, join, relative, resolve } from 'node:path';

const SUPPORTED_EXTS = new Set(['.svg', '.lolly', '.pptx', '.json']);
const IGNORE_DIRS = new Set(['node_modules', '.git', 'dist', 'build', '.worktrees']);

function parseArgs(argv) {
  let tokensPath = '';
  let strict = false;
  let jsonOut = false;
  const targets = [];

  for (const arg of argv) {
    if (arg.startsWith('--tokens=')) tokensPath = arg.slice('--tokens='.length);
    else if (arg === '--strict') strict = true;
    else if (arg === '--json') jsonOut = true;
    else if (arg === '--help' || arg === '-h') {
      console.log('Usage: check-brand.mjs [--tokens=tokens.json] [--strict] [--json] <files-or-dirs...>');
      process.exit(0);
    } else {
      targets.push(arg);
    }
  }
  return { tokensPath, strict, jsonOut, targets: targets.length ? targets : ['.'] };
}

function collectFiles(targets) {
  const files = [];
  const walk = (p) => {
    const abs = resolve(p);
    if (!existsSync(abs)) {
      throw new Error(`Path not found: ${p}`);
    }
    const st = lstatSync(abs);
    if (st.isSymbolicLink()) return;
    if (st.isDirectory()) {
      for (const entry of readdirSync(abs)) {
        if (IGNORE_DIRS.has(entry)) continue;
        walk(join(abs, entry));
      }
      return;
    }
    if (SUPPORTED_EXTS.has(extname(abs).toLowerCase())) {
      files.push(abs);
    }
  };
  for (const t of targets) walk(t);
  return files;
}

// ─── Colour & WCAG 2.1 contrast helpers ──────────────────────────────────────

const NAMED_COLORS = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  green: '#008000',
  blue: '#0000ff',
  gray: '#808080',
  grey: '#808080',
  silver: '#c0c0c0',
  lightgray: '#d3d3d3',
  lightgrey: '#d3d3d3',
  darkgray: '#a9a9a9',
  darkgrey: '#a9a9a9',
  navy: '#000080',
  teal: '#008080',
  purple: '#800080',
  orange: '#ffa500',
  yellow: '#ffff00',
};

function normalizeHex(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase();
  if (s === 'none' || s === 'transparent' || s.startsWith('url(')) return null;
  if (NAMED_COLORS[s]) return NAMED_COLORS[s];
  if (/^#[0-9a-f]{3}$/.test(s)) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  }
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{8}$/.test(s)) return s.slice(0, 7);
  const rgbMatch = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(s);
  if (rgbMatch) {
    const h = (n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
    return `#${h(rgbMatch[1])}${h(rgbMatch[2])}${h(rgbMatch[3])}`;
  }
  return null;
}

function srgbToLinear(byte) {
  const c = byte / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex) {
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

function contrastRatio(fgHex, bgHex) {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

// ─── DTCG token parsing ──────────────────────────────────────────────────────

function isDtcgTokenDoc(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
  let found = false;
  const scan = (node, depth) => {
    if (found || depth > 6 || !node || typeof node !== 'object') return;
    if ('$value' in node) {
      found = true;
      return;
    }
    for (const [k, v] of Object.entries(node)) {
      if (k.startsWith('$')) continue;
      scan(v, depth + 1);
    }
  };
  scan(obj, 0);
  return found;
}

function extractDtcgColors(doc) {
  const palette = new Set();
  const named = new Map();
  const walk = (node, pathParts) => {
    if (!node || typeof node !== 'object' || Array.isArray(node)) return;
    if ('$value' in node) {
      const v = node.$value;
      const hex = typeof v === 'string'
        ? normalizeHex(v)
        : v && typeof v === 'object' && typeof v.hex === 'string'
          ? normalizeHex(v.hex)
          : null;
      if (hex) {
        palette.add(hex);
        named.set(pathParts.join('.'), hex);
      }
      return;
    }
    for (const [k, v] of Object.entries(node)) {
      if (k.startsWith('$')) continue;
      walk(v, [...pathParts, k]);
    }
  };
  walk(doc, []);
  return { palette, named };
}

function checkTokenJson(filePath, doc) {
  const findings = [];
  const { named } = extractDtcgColors(doc);
  const rel = relative(process.cwd(), filePath) || filePath;

  const findColor = (predicates) => {
    for (const pred of predicates) {
      for (const [k, hex] of named.entries()) {
        if (pred(k.toLowerCase())) return { key: k, hex };
      }
    }
    return null;
  };

  // Detect surface tokens and check text tokens against them
  const surface = findColor([
    (k) => k === 'color.semantic.surface',
    (k) => k.endsWith('.surface') && !k.includes('dark'),
    (k) => k.endsWith('.background.color.default'),
    (k) => k.includes('background') && k.includes('default'),
    (k) => k.endsWith('.bg'),
  ]);

  if (surface) {
    for (const [key, fgHex] of named.entries()) {
      const lower = key.toLowerCase();
      if (!lower.includes('text') || lower.includes('inverse') || lower.includes('dark') || lower.includes('disabled')) {
        continue;
      }
      const ratio = contrastRatio(fgHex, surface.hex);
      if (ratio < 4.5) {
        findings.push({
          file: rel,
          line: 1,
          severity: 'error',
          code: 'design.text.contrast-low',
          message: `Token "${key}" (${fgHex}) has ${ratio.toFixed(2)}:1 contrast on "${surface.key}" (${surface.hex}); minimum is 4.5:1.`,
        });
      }
    }
  }

  // Also check explicit contrast pairs declared in $extensions["tools.lolly.pairs"] if present
  const declaredPairs = doc?.$extensions?.['tools.lolly.pairs'];
  if (Array.isArray(declaredPairs)) {
    for (const pair of declaredPairs) {
      const fg = named.get(pair.fg) ?? normalizeHex(pair.fg);
      const bg = named.get(pair.bg) ?? normalizeHex(pair.bg);
      const min = Number(pair.minRatio ?? 4.5);
      if (fg && bg) {
        const ratio = contrastRatio(fg, bg);
        if (ratio < min) {
          findings.push({
            file: rel,
            line: 1,
            severity: 'error',
            code: 'design.text.contrast-low',
            message: `Pair "${pair.name || `${pair.fg} on ${pair.bg}`}" (${fg} on ${bg}) has ${ratio.toFixed(2)}:1 contrast; minimum is ${min}:1.`,
          });
        }
      }
    }
  }

  return findings;
}

// ─── SVG contrast & palette checks ───────────────────────────────────────────

function getAttr(tag, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, 'i');
  const m = re.exec(tag);
  return m ? m[1] : null;
}

function getStyleProp(tag, prop) {
  const style = getAttr(tag, 'style');
  if (!style) return null;
  const re = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'i');
  const m = re.exec(style);
  return m ? m[1].trim() : null;
}

function lineNumberAt(content, index) {
  let line = 1;
  for (let i = 0; i < index; i += 1) {
    if (content.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function checkSvg(filePath, palette) {
  const findings = [];
  const rel = relative(process.cwd(), filePath) || filePath;
  const content = readFileSync(filePath, 'utf8');

  // Determine the SVG's primary canvas background from the first full-frame <rect>
  let bgHex = '#ffffff';
  const rectRe = /<rect\b[^>]*>/gi;
  for (const rectMatch of content.matchAll(rectRe)) {
    const tag = rectMatch[0];
    const fill = normalizeHex(getStyleProp(tag, 'fill') ?? getAttr(tag, 'fill'));
    const width = getAttr(tag, 'width') ?? '';
    const height = getAttr(tag, 'height') ?? '';
    const isCanvas =
      width === '100%' || height === '100%' ||
      (Number.parseFloat(width) >= 100 && Number.parseFloat(height) >= 60);
    if (fill && isCanvas) {
      bgHex = fill;
      break;
    }
  }

  // Check every <text> element against canvas background
  const textRe = /<text\b([^>]*)>([\s\S]*?)<\/text>/gi;
  for (const m of content.matchAll(textRe)) {
    const attrs = m[1];
    const body = m[2].replace(/<[^>]+>/g, '').trim() || '(text)';
    const line = lineNumberAt(content, m.index);
    const fill = normalizeHex(getStyleProp(`<t ${attrs}>`, 'fill') ?? getAttr(`<t ${attrs}>`, 'fill')) ?? '#000000';
    const fontSizeRaw = getStyleProp(`<t ${attrs}>`, 'font-size') ?? getAttr(`<t ${attrs}>`, 'font-size') ?? '16';
    const fontSize = Number.parseFloat(fontSizeRaw) || 16;
    const fontWeightRaw = getStyleProp(`<t ${attrs}>`, 'font-weight') ?? getAttr(`<t ${attrs}>`, 'font-weight') ?? '400';
    const isBold = fontWeightRaw === 'bold' || Number.parseInt(fontWeightRaw, 10) >= 700;
    const isLarge = fontSize >= 24 || (isBold && fontSize >= 18.66);
    const minRatio = isLarge ? 3.0 : 4.5;

    const ratio = contrastRatio(fill, bgHex);
    if (ratio < minRatio) {
      findings.push({
        file: rel,
        line,
        severity: 'error',
        code: 'design.text.contrast-low',
        message: `"${body.slice(0, 40)}" (${fill} on ${bgHex}) has ${ratio.toFixed(2)}:1 contrast; minimum is ${minRatio}:1.`,
      });
    }

    if (palette && palette.size > 0 && !palette.has(fill)) {
      findings.push({
        file: rel,
        line,
        severity: 'warn',
        code: 'brand.color.off-palette',
        message: `Text colour ${fill} in "${body.slice(0, 40)}" is outside the declared token palette.`,
      });
    }
  }

  // Check shape fills against declared token palette when available
  if (palette && palette.size > 0) {
    const shapeRe = /<(?:rect|circle|ellipse|path|polygon)\b[^>]*>/gi;
    const seenOffPalette = new Set();
    for (const sm of content.matchAll(shapeRe)) {
      const tag = sm[0];
      const fill = normalizeHex(getStyleProp(tag, 'fill') ?? getAttr(tag, 'fill'));
      if (fill && !palette.has(fill) && !seenOffPalette.has(fill)) {
        seenOffPalette.add(fill);
        findings.push({
          file: rel,
          line: lineNumberAt(content, sm.index),
          severity: 'warn',
          code: 'brand.color.off-palette',
          message: `Shape fill ${fill} is outside the declared token palette.`,
        });
      }
    }
  }

  return findings;
}

// ─── Optional Lolly CLI delegation for .lolly, .pptx, and .svg ───────────────

function findLollyCli() {
  const root = process.env.LOLLY_ROOT?.trim();
  if (root) {
    const bin = join(root, 'shells', 'cli', 'bin', 'lolly.ts');
    if (!existsSync(bin)) throw new Error(`Lolly CLI missing at ${bin}`);
    return { cmd: process.execPath, prefix: [bin] };
  }
  return null;
}

function runLollyCheck(cli, filePath, tokensPath) {
  const rel = relative(process.cwd(), filePath) || filePath;
  const args = [...cli.prefix, 'check', filePath, '--browser=off', '--json'];
  if (tokensPath) args.push(`--file=${tokensPath}`);
  try {
    const out = execFileSync(cli.cmd, args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.env,
    });
    const parsed = JSON.parse(out);
    const report = parsed?.result ?? parsed;
    return mapLollyFindings(rel, report);
  } catch (err) {
    const stdout = typeof err.stdout === 'string' ? err.stdout : '';
    try {
      const parsed = JSON.parse(stdout);
      const report = parsed?.result ?? parsed;
      return mapLollyFindings(rel, report);
    } catch {
      throw new Error(`Lolly did not return a check report for ${rel}`, { cause: err });
    }
  }
}

function mapLollyFindings(rel, report) {
  if (!Array.isArray(report?.findings)) throw new Error(`Invalid check report for ${rel}`);
  const list = [...report.findings];
  if (report.outcome === 'failed' && !list.some((f) => f.severity === 'error')) {
    const failed = Object.values(report.families ?? {}).find((family) => family.state === 'failed');
    list.push({ severity: 'error', code: 'lolly.check.failed', message: failed?.reason || 'Lolly could not check this file.' });
  }
  return list.map((f) => ({
    file: rel,
    line: 1,
    severity: f.severity === 'error' ? 'error' : f.severity === 'warn' ? 'warn' : 'info',
    code: String(f.code || 'lolly.check'),
    message: String(f.message || ''),
  }));
}

// ─── Annotation & summary output ─────────────────────────────────────────────

function escapeAnnotation(text) {
  return String(text).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

function escapeProperty(text) {
  return escapeAnnotation(text).replace(/:/g, '%3A').replace(/,/g, '%2C');
}

function emitAnnotations(findings, strict) {
  for (const f of findings) {
    const level = f.severity === 'error' || (strict && f.severity === 'warn') ? 'error' : f.severity === 'warn' ? 'warning' : 'notice';
    console.log(`::${level} file=${escapeProperty(f.file)},line=${f.line || 1},title=${escapeProperty(f.code)}::${escapeAnnotation(f.message)}`);
  }
}

function writeStepSummary(checkedCount, findings, strict) {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (!summaryPath) return;

  const lines = [
    '## Lolly Brand Check',
    '',
    `Checked **${checkedCount}** file(s) and found **${findings.length}** issue(s).`,
    '',
  ];

  if (findings.length === 0) {
    lines.push('All checks passed with no contrast or brand-rule findings.');
  } else {
    lines.push('| Severity | File | Line | Code | Message |');
    lines.push('| --- | --- | ---: | --- | --- |');
    for (const f of findings) {
      const sev = f.severity === 'error' || (strict && f.severity === 'warn') ? 'error' : f.severity;
      const msg = f.message.replace(/\|/g, '\\|');
      lines.push(`| ${sev} | \`${f.file}\` | ${f.line || 1} | \`${f.code}\` | ${msg} |`);
    }
  }
  lines.push('');
  appendFileSync(summaryPath, lines.join('\n'), 'utf8');
}

// ─── Main ────────────────────────────────────────────────────────────────────

const opts = parseArgs(process.argv.slice(2));
const files = collectFiles(opts.targets);

let palette = null;
const resolvedTokensPath = opts.tokensPath ? resolve(opts.tokensPath) : '';
if (resolvedTokensPath) {
  const doc = JSON.parse(readFileSync(resolvedTokensPath, 'utf8'));
  palette = extractDtcgColors(doc).palette;
}

const lollyCli = findLollyCli();
const allFindings = [];
let checkedCount = 0;

for (const filePath of files) {
  const ext = extname(filePath).toLowerCase();
  if (ext === '.json') {
    let parsed;
    try {
      parsed = JSON.parse(readFileSync(filePath, 'utf8'));
    } catch {
      continue;
    }
    if (!isDtcgTokenDoc(parsed)) continue;
    checkedCount += 1;
    allFindings.push(...checkTokenJson(filePath, parsed));
  } else if (ext === '.svg') {
    checkedCount += 1;
    allFindings.push(...checkSvg(filePath, palette));
    if (lollyCli) {
      allFindings.push(...runLollyCheck(lollyCli, filePath, resolvedTokensPath));
    }
  } else if (ext === '.lolly' || ext === '.pptx') {
    checkedCount += 1;
    if (lollyCli) {
      allFindings.push(...runLollyCheck(lollyCli, filePath, resolvedTokensPath));
    } else {
      const rel = relative(process.cwd(), filePath) || filePath;
      allFindings.push({
        file: rel,
        line: 1,
        severity: 'info',
        code: 'brand.check.cli-unavailable',
        message: 'Set LOLLY_ROOT to run full Lolly engine checks on .lolly and .pptx files.',
      });
    }
  }
}

const errors = allFindings.filter((f) => f.severity === 'error' || (opts.strict && f.severity === 'warn'));
const warns = allFindings.filter((f) => f.severity === 'warn' && !opts.strict);

if (opts.jsonOut) {
  console.log(JSON.stringify({
    checkedFiles: checkedCount,
    strict: opts.strict,
    totalFindings: allFindings.length,
    errorCount: errors.length,
    warningCount: warns.length,
    findings: allFindings,
  }, null, 2));
} else {
  emitAnnotations(allFindings, opts.strict);
  console.log(`Checked ${checkedCount} file(s): ${errors.length} error(s), ${warns.length} warning(s).`);
}

writeStepSummary(checkedCount, allFindings, opts.strict);

if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `findings=${allFindings.length}\nerrors=${errors.length}\n`, 'utf8');
}

process.exit(errors.length > 0 ? 1 : 0);

// SPDX-License-Identifier: MPL-2.0
/**
 * verify-tool - deterministic property-based verifier and shrinker for Lolly tools.
 *
 * Runs each tool headlessly on `createDeterministicTestHost()` (zero Chromium,
 * zero network, fixed clock, seeded PRNG) against a curated corpus of adversarial
 * inputs tailored to design craft, internationalisation, escaping and data honesty.
 * When a case violates an invariant, the shrinker reduces the failing value to the
 * smallest counterexample and emits a clickable https://lolly.tools/t/<id>?... URL.
 *
 *   node scripts/verify-tool.ts                          # pilots: qr-code quote-card chart
 *   node scripts/verify-tool.ts qr-code quote-card chart
 *   node scripts/verify-tool.ts --json                   # machine-readable report
 *   node scripts/verify-tool.ts --origin https://lolly.tools
 *
 * Scope honesty: this verifies hook execution, template hydration, escaping,
 * notices and structural invariants without a browser layout engine. It does
 * not measure font wrapping, pixel contrast or visual taste.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createDeterministicTestHost } from '../packages/core/src/deterministic-test-host.ts';
import { createRuntime, loadTool, type LoadedTool } from '../engine/src/index.ts';
import type { InputValue } from '../engine/src/inputs.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_PILOTS = ['qr-code', 'quote-card', 'chart'] as const;
const DEFAULT_ORIGIN = 'https://lolly.tools';

export interface VerifyCase {
  name: string;
  inputId: string;
  value: string;
  extra?: Record<string, InputValue>;
  /** Invariants checked on this specific case in addition to base invariants. */
  checks?: readonly ('qr-nonempty-or-notice' | 'missing-vs-zero' | 'preserves-text' | 'xss-escaped')[];
}

export interface VerifyFailure {
  toolId: string;
  caseName: string;
  inputId: string;
  code: 'hook.error' | 'render.leak' | 'render.xss' | 'chart.missing-as-zero' | 'qr.silent-empty' | 'text.dropped';
  detail: string;
  originalValue: string;
  shrunkValue: string;
  shareUrl: string;
}

export interface VerifyToolReport {
  toolId: string;
  version: string;
  casesRun: number;
  passed: number;
  failures: VerifyFailure[];
  /** Explicit limits of what was not checked in this browser-free run. */
  unverified: string[];
}

interface RenderOutcome {
  ok: boolean;
  html: string;
  notices: Record<string, { tone: string; text: string }>;
  error?: string;
}

const BAD_LEAK_PATTERNS: readonly { name: string; re: RegExp }[] = [
  { name: 'NaN', re: /(?:>|="|\s)NaN(?:<|"|\s)/ },
  { name: 'Infinity', re: /(?:>|="|\s)-?Infinity(?:<|"|\s)/ },
  { name: '[object Object]', re: /\[object Object\]/ },
  { name: 'undefined attribute or text', re: /(?:="undefined"|>undefined<)/ },
];

const UNESCAPED_SCRIPT_RE = /<script\b[^>]*>\s*alert\s*\(\s*1\s*\)/i;
const JSON_SCRIPT_RE = /<script\b[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi;

function resolveToolDir(toolId: string, root = ROOT): string | null {
  const candidates = [
    join(root, 'community', toolId),
    join(root, 'brands', 'lolly-demo', 'tools', toolId),
    join(root, 'brands', 'lolly-start', 'tools', toolId),
    join(root, 'brands', 'suse', 'tools', toolId),
  ];
  for (const dir of candidates) {
    if (existsSync(join(dir, 'tool.json'))) return dir;
  }
  return null;
}

async function loadLocalTool(toolId: string, root = ROOT): Promise<LoadedTool> {
  const dir = resolveToolDir(toolId, root);
  if (!dir) throw new Error(`Tool not found: ${toolId}`);
  const fetchLocal = async (rel: string): Promise<string> => {
    const prefix = `${toolId}/`;
    const clean = rel.startsWith(prefix) ? rel.slice(prefix.length) : rel.replace(/^\/+/, '');
    const file = join(dir, clean);
    if (!existsSync(file)) throw new Error(`Missing tool file: ${file}`);
    return readFileSync(file, 'utf8');
  };
  return loadTool(toolId, fetchLocal);
}

export function casesForTool(toolId: string): VerifyCase[] {
  if (toolId === 'qr-code') {
    return [
      { name: 'short-url', inputId: 'url', value: 'https://example.org', checks: ['qr-nonempty-or-notice'] },
      { name: 'query-amps', inputId: 'url', value: 'https://example.org/a?x=1&y=2&z=hello%20world', checks: ['qr-nonempty-or-notice'] },
      { name: 'unicode-path', inputId: 'url', value: 'https://example.org/café/日本語', checks: ['qr-nonempty-or-notice'] },
      { name: 'empty', inputId: 'url', value: '' },
      { name: 'whitespace', inputId: 'url', value: '   ' },
      { name: 'xss-probe', inputId: 'url', value: '<script>alert(1)</script>', checks: ['xss-escaped'] },
      { name: 'over-capacity', inputId: 'url', value: 'https://example.org/' + 'a'.repeat(3500), checks: ['qr-nonempty-or-notice'] },
    ];
  }
  if (toolId === 'quote-card') {
    return [
      { name: 'empty', inputId: 'quote', value: '' },
      { name: 'whitespace', inputId: 'quote', value: '   \n  ' },
      { name: 'long-german', inputId: 'quote', value: 'Donaudampfschifffahrtsgesellschaftskapitänsmütze und Qualitätssicherung', checks: ['preserves-text'] },
      { name: 'cjk', inputId: 'quote', value: 'デザインシステムと品質管理', checks: ['preserves-text'] },
      { name: 'rtl-arabic', inputId: 'quote', value: 'نظام التصميم والجودة', checks: ['preserves-text'] },
      { name: 'diacritics', inputId: 'quote', value: 'Café naïve résumé Ångström Łódź', checks: ['preserves-text'] },
      { name: 'quotes-and-amps', inputId: 'quote', value: 'A & B "quoted" \'single\'', checks: ['preserves-text'] },
      { name: 'xss-probe', inputId: 'quote', value: '<script>alert(1)</script><img src=x onerror=alert(1)>', checks: ['xss-escaped'] },
    ];
  }
  if (toolId === 'chart') {
    return [
      { name: 'empty', inputId: 'data', value: '' },
      { name: 'whitespace', inputId: 'data', value: '  \n  ' },
      { name: 'header-only', inputId: 'data', value: 'Region,Actual' },
      { name: 'missing-vs-zero', inputId: 'data', value: 'Region,Actual\nWest,0\nNorth,', extra: { chartType: 'bar' }, checks: ['missing-vs-zero'] },
      { name: 'negative-and-unicode-minus', inputId: 'data', value: 'Region,Actual\nWest,-95.75\nValley,−42.50\nEast,100' },
      { name: 'decimal-comma-semicolon', inputId: 'data', value: 'Region;Actual\nWest;12,5\nEast;34,8' },
      { name: 'parens-loss', inputId: 'data', value: 'Region,Actual\nWest,(95.75)\nEast,120.00' },
      { name: 'ragged-rows', inputId: 'data', value: 'Q,A,B\nQ1,10\nQ2,20,30,40' },
      { name: 'long-german-labels', inputId: 'data', value: 'Kategorie,Wert\nQualitätssicherungsmaßnahme,42\nVersionsverwaltung,18' },
      { name: 'cjk-rtl-labels', inputId: 'data', value: 'Label,Value\n品質管理,42\nالجودة,27' },
      { name: 'xss-probe', inputId: 'data', value: 'Region,Actual\n<script>alert(1)</script>,10', checks: ['xss-escaped'] },
    ];
  }
  const fallbackInput = 'text';
  return [
    { name: 'empty', inputId: fallbackInput, value: '' },
    { name: 'xss-probe', inputId: fallbackInput, value: '<script>alert(1)</script>', checks: ['xss-escaped'] },
  ];
}

async function renderCase(tool: LoadedTool, testCase: VerifyCase, valueOverride?: string): Promise<RenderOutcome> {
  const host = createDeterministicTestHost({
    now: '2027-01-01T00:00:00.000Z',
    seed: 0x5eed1234,
    refuseNetwork: true,
  });
  const initial: Record<string, InputValue> = {
    ...(testCase.extra ?? {}),
    [testCase.inputId]: valueOverride ?? testCase.value,
  };
  try {
    const runtime = await createRuntime(tool, host, initial);
    const html = runtime.getHydratedString(tool.template);
    const notices = runtime.getNotices?.() ?? {};
    runtime.destroy?.();
    return { ok: true, html, notices };
  } catch (err) {
    return { ok: false, html: '', notices: {}, error: err instanceof Error ? err.message : String(err) };
  }
}

export function evaluateInvariants(
  toolId: string,
  testCase: VerifyCase,
  value: string,
  outcome: RenderOutcome,
): { code: VerifyFailure['code']; detail: string } | null {
  if (!outcome.ok) return { code: 'hook.error', detail: outcome.error ?? 'unknown runtime error' };
  for (const leak of BAD_LEAK_PATTERNS) {
    if (leak.re.test(outcome.html)) {
      return { code: 'render.leak', detail: `rendered output contains ${leak.name}` };
    }
  }
  const checks = testCase.checks ?? [];
  if (checks.includes('xss-escaped')) {
    const withoutJsonIslands = outcome.html.replace(JSON_SCRIPT_RE, '');
    if (UNESCAPED_SCRIPT_RE.test(withoutJsonIslands)) {
      return { code: 'render.xss', detail: 'unescaped <script> payload reached hydrated markup' };
    }
  }
  if (checks.includes('preserves-text') && value.trim()) {
    const sample = value.trim().slice(0, 12).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
    const rawSample = value.trim().slice(0, 12);
    if (!outcome.html.includes(rawSample) && !outcome.html.includes(sample)) {
      return { code: 'text.dropped', detail: `input snippet "${rawSample}" did not appear in hydrated markup` };
    }
  }
  if (toolId === 'qr-code' && checks.includes('qr-nonempty-or-notice')) {
    const hasGeometry = /<(?:rect|path)\b/i.test(outcome.html);
    const hasNotice = Object.keys(outcome.notices).length > 0;
    if (!hasGeometry && !hasNotice) {
      return { code: 'qr.silent-empty', detail: 'QR code produced no SVG geometry and no inputNotices warning' };
    }
  }
  if (toolId === 'chart' && checks.includes('missing-vs-zero')) {
    // Look for a data label "0" specifically paired with the blank "North" row.
    const northZero = /North[\s\S]{0,120}(?:aria-label="[^"]*0[^"]*"|>0<)/i.test(outcome.html);
    const hasMissingNote = /missing|no value|null|blank|gap/i.test(outcome.html);
    if (northZero && !hasMissingNote) {
      return { code: 'chart.missing-as-zero', detail: 'blank observation "North," rendered as a zero label' };
    }
  }
  return null;
}

/**
 * Deterministic delta shrinker: trims a failing string while preserving the
 * same failure predicate, returning the smallest counterexample found.
 */
export async function shrinkString(
  initial: string,
  fails: (candidate: string) => Promise<boolean>,
  maxSteps = 24,
): Promise<string> {
  let best = initial;
  let steps = 0;

  // Try halving prefix/suffix first for fast convergence on long payloads.
  while (best.length > 4 && steps < maxSteps) {
    const mid = Math.floor(best.length / 2);
    const left = best.slice(0, mid);
    const right = best.slice(mid);
    steps++;
    if (await fails(left)) { best = left; continue; }
    steps++;
    if (await fails(right)) { best = right; continue; }
    break;
  }

  // Then try dropping individual lines (useful for multi-line CSV tables).
  const lines = best.split('\n');
  if (lines.length > 2) {
    for (let i = lines.length - 1; i >= 1 && steps < maxSteps; i--) {
      const candidate = [...lines.slice(0, i), ...lines.slice(i + 1)].join('\n');
      steps++;
      if (await fails(candidate)) {
        best = candidate;
        lines.splice(i, 1);
      }
    }
  }
  return best;
}

function buildShareUrl(tool: LoadedTool, testCase: VerifyCase, value: string, origin: string): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...(testCase.extra ?? {}), [testCase.inputId]: value })) {
    const spec = tool.manifest.inputs?.find((i) => i.id === k);
    const key = spec?.urlKey ?? k;
    params.set(key, String(v ?? ''));
  }
  const base = origin.replace(/\/+$/, '');
  const qs = params.toString();
  return `${base}/t/${tool.manifest.id}${qs ? `?${qs}` : ''}`;
}

export async function verifyTool(
  toolId: string,
  opts: { root?: string; origin?: string } = {},
): Promise<VerifyToolReport> {
  const tool = await loadLocalTool(toolId, opts.root ?? ROOT);
  const origin = opts.origin ?? DEFAULT_ORIGIN;
  const cases = casesForTool(toolId);
  const failures: VerifyFailure[] = [];

  for (const testCase of cases) {
    const outcome = await renderCase(tool, testCase);
    const hit = evaluateInvariants(toolId, testCase, testCase.value, outcome);
    if (!hit) continue;
    const shrunk = await shrinkString(testCase.value, async (candidate) => {
      const retry = await renderCase(tool, testCase, candidate);
      const retryHit = evaluateInvariants(toolId, testCase, candidate, retry);
      return retryHit?.code === hit.code;
    });
    failures.push({
      toolId,
      caseName: testCase.name,
      inputId: testCase.inputId,
      code: hit.code,
      detail: hit.detail,
      originalValue: testCase.value,
      shrunkValue: shrunk,
      shareUrl: buildShareUrl(tool, testCase, shrunk, origin),
    });
  }

  return {
    toolId,
    version: tool.manifest.version,
    casesRun: cases.length,
    passed: cases.length - failures.length,
    failures,
    unverified: [
      'font metrics and line wrapping (requires browser layout)',
      'rendered pixel contrast across colourways and themes',
      'print bleed, CMYK separations and press proof',
    ],
  };
}

export async function run(argv = process.argv.slice(2)): Promise<number> {
  const asJson = argv.includes('--json');
  const originIdx = argv.indexOf('--origin');
  const originFlag = argv.find((a) => a.startsWith('--origin='));
  const origin = originFlag
    ? originFlag.slice('--origin='.length)
    : originIdx >= 0 && argv[originIdx + 1]
      ? argv[originIdx + 1]!
      : DEFAULT_ORIGIN;
  const toolIds = argv.filter((a) => !a.startsWith('-') && a !== origin);
  const targets = toolIds.length > 0 ? toolIds : [...DEFAULT_PILOTS];

  const reports: VerifyToolReport[] = [];
  for (const id of targets) reports.push(await verifyTool(id, { origin }));

  if (asJson) {
    console.log(JSON.stringify({ origin, reports }, null, 2));
  } else {
    for (const report of reports) {
      const mark = report.failures.length === 0 ? 'PASS' : 'FAIL';
      console.log(`${mark} ${report.toolId}@${report.version} (${report.passed}/${report.casesRun} cases)`);
      for (const f of report.failures) {
        console.log(`  - [${f.code}] ${f.caseName}: ${f.detail}`);
        console.log(`    shrunk: ${JSON.stringify(f.shrunkValue)}`);
        console.log(`    repro:  ${f.shareUrl}`);
      }
    }
    console.log('\nUnverified in browser-free mode: font wrapping, pixel contrast, print separations.');
  }
  return reports.some((r) => r.failures.length > 0) ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().then((code) => { process.exitCode = code; });
}

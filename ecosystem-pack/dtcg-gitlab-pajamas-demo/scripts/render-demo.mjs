// SPDX-License-Identifier: MPL-2.0
/**
 * Pipes the extracted @gitlab/ui W3C DTCG 2025.10 tokens into the Lolly CLI
 * (using an isolated LOLLY_STATE_DIR so no global user state is modified) and
 * renders:
 *   1. output/gitlab-pajamas-deck.pptx  (multi-slide editable PowerPoint)
 *   2. output/gitlab-pajamas-chart.svg  (vector data chart)
 *   3. output/gitlab-pajamas-chart.png  (raster data chart)
 *   4. output/gitlab-pajamas-brief.pdf  (print PDF booklet)
 *
 * Then runs Lolly's deterministic `lolly check --json` plus WCAG contrast
 * verification across the semantic token pairs and writes output/verification.json.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEMO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(DEMO_ROOT, 'output');
const TOKENS_FILE = join(OUT_DIR, 'gitlab-pajamas-dtcg-2025.10.json');
const LOLLY_ROOT = process.env.LOLLY_ROOT || resolve(DEMO_ROOT, '..', '..');
const LOLLY_BIN = join(LOLLY_ROOT, 'shells', 'cli', 'bin', 'lolly.ts');
const LOLLY_PROFILE = process.env.LOLLY_PROFILE || 'lolly-start';

if (!existsSync(TOKENS_FILE)) {
  throw new Error(`Missing ${TOKENS_FILE}. Run "npm run extract" first.`);
}
if (!existsSync(LOLLY_BIN)) {
  throw new Error(`Lolly CLI not found at ${LOLLY_BIN}. Set LOLLY_ROOT=/path/to/lolly.`);
}

const stateDir = mkdtempSync(join(tmpdir(), 'lolly-pajamas-demo-'));
mkdirSync(OUT_DIR, { recursive: true });

const env = {
  ...process.env,
  LOLLY_ROOT,
  LOLLY_PROFILE,
  LOLLY_STATE_DIR: stateDir,
  LOLLY_BROWSER_CHANNEL: process.env.LOLLY_BROWSER_CHANNEL || 'chrome',
};

function runLolly(args, { allowNonZero = false } = {}) {
  try {
    const stdout = execFileSync(process.execPath, [LOLLY_BIN, ...args], {
      env,
      cwd: DEMO_ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 20 * 1024 * 1024,
    });
    return { status: 0, stdout, stderr: '' };
  } catch (err) {
    if (!allowNonZero) {
      console.error(`lolly ${args.join(' ')} failed (exit ${err.status}):\n${err.stderr || err.stdout}`);
      throw err;
    }
    return {
      status: err.status ?? 1,
      stdout: typeof err.stdout === 'string' ? err.stdout : '',
      stderr: typeof err.stderr === 'string' ? err.stderr : '',
    };
  }
}

// Pure WCAG 2.1 relative luminance & contrast ratio
function srgbChannel(hexPair) {
  const c = Number.parseInt(hexPair, 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const r = srgbChannel(full.slice(0, 2));
  const g = srgbChannel(full.slice(2, 4));
  const b = srgbChannel(full.slice(4, 6));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg, bg) {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  const light = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return Number(((light + 0.05) / (dark + 0.05)).toFixed(2));
}

try {
  // 1. Import the extracted W3C DTCG 2025.10 tokens into the isolated Lolly design system
  console.log('Importing @gitlab/ui DTCG 2025.10 tokens into Lolly...');
  const tokens = JSON.parse(readFileSync(TOKENS_FILE, 'utf8'));
  const sem = tokens.color.semantic;

  runLolly([
    'system', 'import', TOKENS_FILE,
    '--name=GitLab Pajamas (DTCG 2025.10)',
    '--map=suggested',
  ]);

  // 2. Render multi-slide editable PPTX deck via deck-studio
  console.log('Rendering multi-slide PPTX deck...');
  const deckSpec = [
    {
      layout: 'title',
      heading: 'GitLab Pajamas on Lolly',
      subtitle: 'W3C DTCG 2025.10 tokens to editable decks, charts and print PDFs',
      body: '',
      notes: 'Generated directly from published @gitlab/ui design tokens.',
    },
    {
      layout: 'content',
      heading: 'Token Pipeline',
      subtitle: 'Zero hand-copied hex values',
      body: 'Read @gitlab/ui src/tokens/constant/*.tokens.json\nPreserve sRGB colorSpace, components, alpha and hex\nImport straight into lolly system import\nRender SVG, PNG, PPTX and PDF from one source',
      notes: 'Demonstrates W3C DTCG 2025.10 interoperability.',
    },
    {
      layout: 'table',
      heading: 'Semantic Token Ratios',
      data: [
        'Role,Hex,Surface,Contrast',
        `Heading,${sem['text-strong'].$value},${sem.surface.$value},${contrastRatio(sem['text-strong'].$value, sem.surface.$value)}:1`,
        `Body,${sem.text.$value},${sem.surface.$value},${contrastRatio(sem.text.$value, sem.surface.$value)}:1`,
        `Muted,${sem['text-muted'].$value},${sem.surface.$value},${contrastRatio(sem['text-muted'].$value, sem.surface.$value)}:1`,
        `Link,${sem.link.$value},${sem.surface.$value},${contrastRatio(sem.link.$value, sem.surface.$value)}:1`,
      ].join('\n'),
      notes: 'Measured against WCAG 2.1 AA (4.5:1 normal text).',
    },
    {
      layout: 'content',
      heading: 'Deterministic Verification',
      subtitle: 'CI-ready house rules',
      body: 'Run lolly check --file=tokens.json on every output\nFlag low-contrast text with design.text.contrast-low\nKeep decks, charts and PDFs aligned in pull requests',
      notes: 'Pairs with brand-check-action for automated PR gating.',
    },
  ];

  const pptxPath = join(OUT_DIR, 'gitlab-pajamas-deck.pptx');
  runLolly([
    'run', 'deck-studio',
    `--deck=${JSON.stringify(deckSpec)}`,
    '--size=wide',
    '--pageNumbers=true',
    '--brandLogo=false',
    '--footerText=GitLab Pajamas DTCG 2025.10 Showcase',
    `--output=${pptxPath}`,
  ]);

  // 3. Render data chart SVG and PNG via chart
  console.log('Rendering data chart SVG and PNG...');
  const chartData = [
    'Quarter,Tokens,Slides,Charts,PDFs',
    'Q1,1120,24,18,12',
    'Q2,1180,31,26,19',
    'Q3,1240,42,35,28',
    'Q4,1295,58,49,39',
  ].join('\n');

  const chartSvgPath = join(OUT_DIR, 'gitlab-pajamas-chart.svg');
  const chartPngPath = join(OUT_DIR, 'gitlab-pajamas-chart.png');
  runLolly([
    'run', 'chart',
    `--data=${chartData}`,
    '--heading=DTCG Token Adoption',
    '--subheading=Published @gitlab/ui tokens rendered via Lolly',
    '--chartStyle=brand-default',
    '--missing-font=fallback',
    `--output=${chartSvgPath}`,
  ]);
  runLolly([
    'run', 'chart',
    `--data=${chartData}`,
    '--heading=DTCG Token Adoption',
    '--subheading=Published @gitlab/ui tokens rendered via Lolly',
    '--chartStyle=brand-default',
    '--missing-font=fallback',
    `--output=${chartPngPath}`,
  ]);

  // 4. Render print PDF booklet via multi-page-pdf
  console.log('Rendering print PDF...');
  const pdfPath = join(OUT_DIR, 'gitlab-pajamas-brief.pdf');
  runLolly([
    'run', 'multi-page-pdf',
    `--accent=${sem.primary.$value}`,
    '--brandLogo=false',
    '--pageSize=a4',
    '--missing-font=fallback',
    '--coverTitle=GitLab Pajamas DTCG 2025.10 Brief',
    '--coverSubtitle=Rendered on-device from @gitlab/ui published tokens',
    `--output=${pdfPath}`,
  ]);

  // 5. Run Lolly deterministic checks on each rendered artifact
  const artifacts = [
    { file: 'output/gitlab-pajamas-deck.pptx', path: pptxPath, format: 'pptx' },
    { file: 'output/gitlab-pajamas-chart.svg', path: chartSvgPath, format: 'svg' },
    { file: 'output/gitlab-pajamas-chart.png', path: chartPngPath, format: 'png' },
    { file: 'output/gitlab-pajamas-brief.pdf', path: pdfPath, format: 'pdf' },
  ];

  const artifactResults = [];
  for (const item of artifacts) {
    const sizeBytes = statSync(item.path).size;
    console.log(`Checking ${item.file} (${sizeBytes} bytes)...`);
    const res = runLolly(
      ['check', item.path, `--file=${TOKENS_FILE}`, '--browser=off', '--json'],
      { allowNonZero: true },
    );
    let report = null;
    try {
      const parsed = JSON.parse(res.stdout);
      report = parsed?.result ?? parsed;
    } catch {
      report = { rawStdout: res.stdout.slice(0, 500), rawStderr: res.stderr.slice(0, 500) };
    }
    const findings = Array.isArray(report?.findings) ? report.findings : [];
    artifactResults.push({
      file: item.file,
      format: item.format,
      sizeBytes,
      checkExitCode: res.status,
      ok: report?.ok ?? res.status === 0,
      findingCount: findings.length,
      errorCount: findings.filter((f) => f.severity === 'error').length,
      warnCount: findings.filter((f) => f.severity === 'warn').length,
      infoCount: findings.filter((f) => f.severity === 'info').length,
      contrastFindings: findings.filter((f) => String(f.code || '').includes('contrast')),
      findingsSample: findings.slice(0, 10),
    });
  }

  // 6. Deterministic WCAG 2.1 contrast check on key Pajamas semantic token pairs
  const pairs = [
    { name: 'Heading on surface', fg: sem['text-strong'].$value, bg: sem.surface.$value, minRatio: 4.5 },
    { name: 'Body text on surface', fg: sem.text.$value, bg: sem.surface.$value, minRatio: 4.5 },
    { name: 'Muted text on surface', fg: sem['text-muted'].$value, bg: sem.surface.$value, minRatio: 4.5 },
    { name: 'Link on surface', fg: sem.link.$value, bg: sem.surface.$value, minRatio: 4.5 },
    { name: 'Success text on surface', fg: sem.success.$value, bg: sem.surface.$value, minRatio: 4.5 },
    { name: 'Warning text on surface', fg: sem.warning.$value, bg: sem.surface.$value, minRatio: 4.5 },
    { name: 'Danger text on surface', fg: sem.danger.$value, bg: sem.surface.$value, minRatio: 4.5 },
    { name: 'Inverse text on brand charcoal', fg: sem['text-inverse'].$value, bg: sem['surface-dark'].$value, minRatio: 4.5 },
    { name: 'Inverse text on brand purple 02', fg: sem['text-inverse'].$value, bg: sem.primary.$value, minRatio: 4.5 },
    { name: 'Inverse text on brand orange 03 (large/UI)', fg: sem['text-inverse'].$value, bg: sem.secondary.$value, minRatio: 3.0 },
    { name: 'Body text on subtle surface', fg: sem.text.$value, bg: sem['surface-subtle'].$value, minRatio: 4.5 },
    { name: 'Dark mode text on dark surface', fg: tokens.color.dark.text.$value.hex, bg: tokens.color.dark.surface.$value.hex, minRatio: 4.5 },
  ].map((p) => {
    const ratio = contrastRatio(p.fg, p.bg);
    return {
      ...p,
      ratio,
      passes: ratio >= p.minRatio,
      code: ratio >= p.minRatio ? null : 'design.text.contrast-low',
    };
  });

  const verification = {
    generatedAt: new Date().toISOString(),
    source: tokens.$extensions?.['tools.lolly.source'] ?? {},
    lollyProfile: LOLLY_PROFILE,
    tokenFile: 'output/gitlab-pajamas-dtcg-2025.10.json',
    artifacts: artifactResults,
    contrastChecks: {
      rule: 'design.text.contrast-low',
      totalPairs: pairs.length,
      passedPairs: pairs.filter((p) => p.passes).length,
      failedPairs: pairs.filter((p) => !p.passes).length,
      pairs,
    },
  };

  const verPath = join(OUT_DIR, 'verification.json');
  writeFileSync(verPath, JSON.stringify(verification, null, 2) + '\n', 'utf8');
  console.log(`\nDone. Wrote ${verPath}`);
  for (const a of artifactResults) {
    console.log(`  - ${a.file}: ${a.sizeBytes} bytes (lolly check exit=${a.checkExitCode}, findings=${a.findingCount})`);
  }
  console.log(`Contrast pairs: ${verification.contrastChecks.passedPairs}/${verification.contrastChecks.totalPairs} passed.`);
} finally {
  rmSync(stateDir, { recursive: true, force: true });
}

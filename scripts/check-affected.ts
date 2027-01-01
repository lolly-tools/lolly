// SPDX-License-Identifier: MPL-2.0
/**
 * check-affected - map changed files to affected tests and fast static checks,
 * with an optional local content-hash verdict cache under .cache/lolly-affected/.
 *
 *   node scripts/check-affected.ts                     # plan for uncommitted changes vs HEAD
 *   node scripts/check-affected.ts --base=origin/main  # plan for branch diff vs base
 *   node scripts/check-affected.ts --json              # machine-readable plan
 *   node scripts/check-affected.ts --run               # execute affected checks and tests
 *   node scripts/check-affected.ts --run --cache       # reuse matching local verdicts
 *   node scripts/check-affected.ts -- path/a.ts path/b # explicit changed files
 *
 * Conservative fallback: changes to shared repo contracts (package.json,
 * pnpm-lock.yaml, schemas/, tsconfig*, profiles.json, run-test-suite.ts) set
 * fullRecommended=true so callers know to run the broader suite.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { REPO, discoverTests } from './run-test-suite.ts';

const CACHE_DIR = path.join(REPO, '.cache', 'lolly-affected');
const CACHE_FILE = path.join(CACHE_DIR, 'verdicts.json');
const GRAPH_ROOTS = ['engine/src', 'packages', 'services/mcp/src', 'services/mcp/test', 'shells/web/src', 'shells/cli/src', 'shells/tui/src', 'scripts', 'tests'] as const;
const SOURCE_EXT = /\.(?:ts|tsx|js|mjs|cjs)$/;
const SKIP_DIRS = new Set(['.git', 'node_modules', 'dist', 'public', 'vendor', 'target', 'fixtures']);
const IMPORT_RE = /(?:import|export)\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

const FULL_SUITE_TRIGGER: readonly { name: string; re: RegExp }[] = [
  { name: 'package manifest or lockfile', re: /^(?:package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml)$/ },
  { name: 'shared schema', re: /^schemas\// },
  { name: 'TypeScript config', re: /^tsconfig[^/]*\.json$/ },
  { name: 'content profile config', re: /^profiles\.json$/ },
  { name: 'test runner', re: /^scripts\/run-test-suite\.ts$/ },
];

export interface AffectedPlan {
  changedFiles: string[];
  tests: string[];
  checks: string[][];
  toolIds: string[];
  tsconfigs: string[];
  fullRecommended: boolean;
  fullReasons: string[];
}

interface CacheFile {
  version: 1;
  verdicts: Record<string, { ok: boolean; at: string }>;
}

const slash = (p: string): string => p.replaceAll(path.sep, '/');

function walkFiles(dir: string, repo: string, out: string[]): void {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir).sort()) {
    if (SKIP_DIRS.has(entry)) continue;
    const abs = path.join(dir, entry);
    const st = statSync(abs);
    if (st.isDirectory()) walkFiles(abs, repo, out);
    else if (SOURCE_EXT.test(entry)) out.push(slash(path.relative(repo, abs)));
  }
}

function resolveImport(fromFile: string, spec: string, known: ReadonlySet<string>): string | null {
  if (!spec.startsWith('.')) return null;
  const base = slash(path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), spec)));
  const candidates = [
    base,
    base.replace(/\.js$/, '.ts'),
    base.replace(/\.mjs$/, '.ts'),
    `${base}.ts`,
    `${base}.js`,
    `${base}/index.ts`,
    `${base}/index.js`,
  ];
  for (const c of candidates) {
    if (known.has(c)) return c;
  }
  return null;
}

export function buildReverseImportGraph(repo = REPO): Map<string, string[]> {
  const files: string[] = [];
  for (const root of GRAPH_ROOTS) walkFiles(path.join(repo, root), repo, files);
  const known = new Set(files);
  const reverse = new Map<string, Set<string>>();
  for (const file of files) {
    const abs = path.join(repo, file);
    let src: string;
    try { src = readFileSync(abs, 'utf8'); } catch { continue; }
    for (const m of src.matchAll(IMPORT_RE)) {
      const spec = m[1] ?? m[2];
      if (!spec) continue;
      const target = resolveImport(file, spec, known);
      if (!target) continue;
      let set = reverse.get(target);
      if (!set) { set = new Set(); reverse.set(target, set); }
      set.add(file);
    }
  }
  const out = new Map<string, string[]>();
  for (const [k, v] of reverse) out.set(k, [...v].sort());
  return out;
}

function extractToolId(file: string): string | null {
  const m = /^(?:community|brands\/[^/]+\/tools)\/([^/_][^/]*)\//.exec(file);
  return m ? m[1]! : null;
}

export function planAffected(
  changedFiles: readonly string[],
  repo = REPO,
  options: { testFiles?: readonly string[]; reverseGraph?: Map<string, string[]>; maxDepth?: number } = {},
): AffectedPlan {
  const normalized = [...new Set(changedFiles.map((f) => slash(f).replace(/^\.\//, '')).filter(Boolean))].sort();
  const testFiles = [...(options.testFiles ?? discoverTests(repo))];
  const testSet = new Set(testFiles);
  const reverse = options.reverseGraph ?? buildReverseImportGraph(repo);
  const maxDepth = options.maxDepth ?? 3;

  const selectedTests = new Set<string>();
  const toolIds = new Set<string>();
  const fullReasons: string[] = [];
  const checkKeys = new Map<string, string[]>();

  const addCheck = (cmd: string[]) => { checkKeys.set(cmd.join(' '), cmd); };

  for (const file of normalized) {
    for (const trigger of FULL_SUITE_TRIGGER) {
      if (trigger.re.test(file)) {
        const reason = `${file} (${trigger.name})`;
        if (!fullReasons.includes(reason)) fullReasons.push(reason);
      }
    }

    if (testSet.has(file)) selectedTests.add(file);

    const visited = new Set<string>([file]);
    const queue: Array<{ file: string; depth: number }> = [{ file, depth: 0 }];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (cur.depth >= maxDepth) continue;
      for (const dep of reverse.get(cur.file) ?? []) {
        if (visited.has(dep)) continue;
        visited.add(dep);
        if (testSet.has(dep)) selectedTests.add(dep);
        queue.push({ file: dep, depth: cur.depth + 1 });
      }
    }

    const toolId = extractToolId(file);
    if (toolId) {
      toolIds.add(toolId);
      const idRe = new RegExp(`(?:^|[-/.])${toolId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:[-/.]|$)`);
      for (const tf of testFiles) {
        if (idRe.test(tf)) selectedTests.add(tf);
      }
      addCheck([process.execPath, 'scripts/tool-effects.ts', '--impure-only']);
      addCheck([process.execPath, 'scripts/tool-requires.ts']);
    }

    if (file === 'README.md' || /^docs\/.+\.md$/.test(file)) {
      addCheck([process.execPath, 'scripts/check-docs-vernacular.ts']);
    }
    if (SOURCE_EXT.test(file) && /^(?:engine|packages|services|shells|scripts|tests)\//.test(file)) {
      addCheck([process.execPath, 'scripts/check-code-comment-vernacular.ts']);
    }
    if (SOURCE_EXT.test(file) && /^shells\/web\/src\//.test(file)) {
      addCheck([process.execPath, 'scripts/check-ui-copy-vernacular.ts']);
    }
  }

  return {
    changedFiles: normalized,
    tests: [...selectedTests].sort(),
    checks: [...checkKeys.values()],
    toolIds: [...toolIds].sort(),
    tsconfigs: mapAffectedTsconfigs([...normalized, ...selectedTests]),
    fullRecommended: fullReasons.length > 0,
    fullReasons: fullReasons.sort(),
  };
}

const TSCONFIG_MAP: readonly { prefix: RegExp; tsconfig: string }[] = [
  { prefix: /^packages\/core\//, tsconfig: 'packages/core' },
  { prefix: /^packages\/node-shell\//, tsconfig: 'packages/node-shell' },
  { prefix: /^packages\/n8n-nodes-lolly\//, tsconfig: 'packages/n8n-nodes-lolly' },
  { prefix: /^engine\//, tsconfig: 'engine' },
  { prefix: /^shells\/web\//, tsconfig: 'shells/web' },
  { prefix: /^shells\/cli\//, tsconfig: 'shells/cli' },
  { prefix: /^shells\/tui\//, tsconfig: 'shells/tui' },
  { prefix: /^shells\/tauri-shared\//, tsconfig: 'shells/tauri-shared' },
  { prefix: /^services\/mcp\//, tsconfig: 'services/mcp' },
  { prefix: /^tests\//, tsconfig: 'tests' },
  { prefix: /^scripts\//, tsconfig: 'scripts' },
];

export function mapAffectedTsconfigs(files: readonly string[]): string[] {
  const out = new Set<string>();
  for (const file of files) {
    for (const rule of TSCONFIG_MAP) {
      if (rule.prefix.test(file)) out.add(rule.tsconfig);
    }
  }
  return [...out].sort();
}

export function buildForwardImportGraph(repo = REPO): Map<string, string[]> {
  const files: string[] = [];
  for (const root of GRAPH_ROOTS) walkFiles(path.join(repo, root), repo, files);
  const known = new Set(files);
  const forward = new Map<string, string[]>();
  for (const file of files) {
    const abs = path.join(repo, file);
    let src: string;
    try { src = readFileSync(abs, 'utf8'); } catch { continue; }
    const deps = new Set<string>();
    for (const m of src.matchAll(IMPORT_RE)) {
      const spec = m[1] ?? m[2];
      if (!spec) continue;
      const target = resolveImport(file, spec, known);
      if (target) deps.add(target);
    }
    forward.set(file, [...deps].sort());
  }
  return forward;
}

export function computeVerdictKey(
  plan: AffectedPlan,
  repo = REPO,
  forwardGraph?: Map<string, string[]>,
  maxTransitiveDepth = 5,
): string {
  const hash = createHash('sha256');
  hash.update(`node:${process.version}\n`);
  hash.update(JSON.stringify({ tests: plan.tests, checks: plan.checks, tsconfigs: plan.tsconfigs }) + '\n');
  const forward = forwardGraph ?? buildForwardImportGraph(repo);
  const visited = new Set<string>();
  const queue: Array<{ file: string; depth: number }> = [];
  for (const f of [...plan.changedFiles, ...plan.tests]) {
    if (!visited.has(f)) {
      visited.add(f);
      queue.push({ file: f, depth: 0 });
    }
  }
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.depth >= maxTransitiveDepth) continue;
    for (const dep of forward.get(cur.file) ?? []) {
      if (visited.has(dep)) continue;
      visited.add(dep);
      queue.push({ file: dep, depth: cur.depth + 1 });
    }
  }
  for (const file of [...visited].sort()) {
    hash.update(`FILE:${file}\n`);
    const abs = path.join(repo, file);
    if (existsSync(abs) && statSync(abs).isFile()) {
      hash.update(readFileSync(abs));
    } else {
      hash.update('<missing>');
    }
    hash.update('\n');
  }
  return hash.digest('hex');
}

function readCache(cacheFile = CACHE_FILE): CacheFile {
  if (!existsSync(cacheFile)) return { version: 1, verdicts: {} };
  try {
    const parsed = JSON.parse(readFileSync(cacheFile, 'utf8')) as Partial<CacheFile>;
    if (parsed.version === 1 && parsed.verdicts && typeof parsed.verdicts === 'object') {
      return { version: 1, verdicts: parsed.verdicts };
    }
  } catch { /* corrupt cache is ignored */ }
  return { version: 1, verdicts: {} };
}

function writeCache(cache: CacheFile, cacheFile = CACHE_FILE): void {
  mkdirSync(path.dirname(cacheFile), { recursive: true });
  writeFileSync(cacheFile, JSON.stringify(cache, null, 2) + '\n');
}

function gitChangedFiles(base?: string): string[] {
  const args = base
    ? ['diff', '--name-only', '--diff-filter=ACMRD', `${base}...HEAD`]
    : ['diff', '--name-only', '--diff-filter=ACMRD', 'HEAD'];
  const tracked = execFileSync('git', args, { cwd: REPO, encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
  const untracked = base
    ? []
    : execFileSync('git', ['ls-files', '--others', '--exclude-standard'], { cwd: REPO, encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
  return [...new Set([...tracked, ...untracked])].sort();
}

export function main(argv = process.argv.slice(2)): number {
  if (argv.includes('--clear-cache')) {
    rmSync(CACHE_DIR, { recursive: true, force: true });
    console.log('cleared affected-check cache');
    return 0;
  }
  const sep = argv.indexOf('--');
  const flags = sep >= 0 ? argv.slice(0, sep) : argv;
  const explicit = sep >= 0 ? argv.slice(sep + 1) : [];
  const asJson = flags.includes('--json');
  const shouldRun = flags.includes('--run');
  const useCache = flags.includes('--cache');
  const baseFlag = flags.find((a) => a.startsWith('--base='));
  const base = baseFlag ? baseFlag.slice('--base='.length) : undefined;

  const changedFiles = explicit.length > 0 ? explicit : gitChangedFiles(base);
  const plan = planAffected(changedFiles, REPO);
  const key = computeVerdictKey(plan, REPO);

  if (asJson) {
    console.log(JSON.stringify({ ...plan, cacheKey: key }, null, 2));
    return 0;
  }

  if (plan.changedFiles.length === 0) {
    console.log('no changed files detected');
    return 0;
  }

  console.log(`changed: ${plan.changedFiles.length} file(s)`);
  if (plan.toolIds.length > 0) console.log(`tools: ${plan.toolIds.join(', ')}`);
  console.log(`checks: ${plan.checks.length}, tests: ${plan.tests.length}`);
  if (plan.fullRecommended) {
    console.log(`full suite recommended because: ${plan.fullReasons.join(', ')}`);
  }
  for (const cmd of plan.checks) console.log(`  check: ${cmd.map((c) => (c === process.execPath ? 'node' : c)).join(' ')}`);
  for (const tf of plan.tests) console.log(`  test:  ${tf}`);

  if (!shouldRun) return 0;

  if (useCache) {
    const cached = readCache().verdicts[key];
    if (cached) {
      console.log(`cache hit (${cached.ok ? 'pass' : 'fail'} at ${cached.at}, key ${key.slice(0, 12)})`);
      return cached.ok ? 0 : 1;
    }
  }

  let ok = true;
  for (const cmd of plan.checks) {
    const r = spawnSync(cmd[0]!, cmd.slice(1), { cwd: REPO, stdio: 'inherit' });
    if (r.status !== 0) ok = false;
  }
  if (plan.tests.length > 0) {
    const r = spawnSync(process.execPath, ['--import', './tests/css-stub.mjs', '--test', ...plan.tests], { cwd: REPO, stdio: 'inherit' });
    if (r.status !== 0) ok = false;
  }

  if (useCache) {
    const cache = readCache();
    cache.verdicts[key] = { ok, at: new Date().toISOString() };
    writeCache(cache);
  }
  return ok ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main());
}

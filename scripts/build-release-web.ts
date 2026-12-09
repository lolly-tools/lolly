#!/usr/bin/env node
// SPDX-License-Identifier: MPL-2.0
/**
 * Build a deployable web or Tauri frontend. Unlike the ordinary frontend
 * commands (unsigned local/development artifacts), this path requires catalog
 * signing material and bakes an explicit verified-only trust mode into the
 * client.
 *
 * Tauri has to be signed AFTER its target-specific Vite build: neutral mode
 * composes a different tool tree from the active profile, and each Tauri shell
 * substitutes native bridge modules. Signing the resulting dist/ binds exactly
 * the bytes the native package embeds without pretending shells/web/dist is
 * interchangeable with it.
 */

import { spawnSync } from 'node:child_process';
import { parseConnectorOrigins } from '../packages/core/src/connector-origins.ts';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertWebGpuReleaseAllowed, isWebGpuNativePlatform, webGpuReleaseProblems, type WebGpuNativePlatform, type WebGpuReleaseScope } from './webgpu-release-gate.ts';
import { announceQualificationBuild, assertQualificationAllowed, isQualificationBuild, writeMarker } from './webgpu-qualification.ts';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

export type ReleaseFrontend = 'web' | 'tauri-desktop' | 'tauri-mobile';

const TAURI_DIR: Record<Exclude<ReleaseFrontend, 'web'>, string> = {
  'tauri-desktop': 'shells/tauri-desktop',
  'tauri-mobile': 'shells/tauri-mobile',
};

/** The platforms each packaged frontend is built for, and Tauri's spelling of each. */
const TARGET_PLATFORMS: Record<Exclude<ReleaseFrontend, 'web'>, readonly WebGpuNativePlatform[]> = {
  'tauri-desktop': ['macos', 'linux', 'windows'],
  'tauri-mobile': ['ios', 'android'],
};
const TAURI_PLATFORM: Readonly<Record<string, WebGpuNativePlatform>> = { darwin: 'macos', ios: 'ios', android: 'android', linux: 'linux', windows: 'windows' };
const HOST_PLATFORM: Readonly<Record<string, WebGpuNativePlatform>> = { darwin: 'macos', linux: 'linux', win32: 'windows' };

/**
 * The WebGPU gate scope for one frontend build. Each packaged app needs only its own
 * platform's row (Andy, 2026-10-15). Tauri states the platform a package is for in
 * TAURI_ENV_PLATFORM when it runs beforeBuildCommand; a workflow that compiles the
 * frontend before Tauri runs states it in LOLLY_RELEASE_PLATFORM. When both are set
 * they must agree, and a desktop package built by Tauri must be for the machine
 * doing the build. A native build that states no platform keeps the full hold.
 */
export function releaseGateScope(target: ReleaseFrontend, env: NodeJS.ProcessEnv = process.env, host: string = process.platform): WebGpuReleaseScope {
  if (target === 'web') return 'web';
  const tauri = env.TAURI_ENV_PLATFORM;
  const fromTauri = tauri && Object.hasOwn(TAURI_PLATFORM, tauri) ? TAURI_PLATFORM[tauri] : undefined;
  if (tauri && !fromTauri) throw new Error(`Release refused: unknown TAURI_ENV_PLATFORM "${tauri}".`);
  let stated: WebGpuNativePlatform | undefined;
  if (env.LOLLY_RELEASE_PLATFORM) {
    if (!isWebGpuNativePlatform(env.LOLLY_RELEASE_PLATFORM)) throw new Error(`Release refused: unknown LOLLY_RELEASE_PLATFORM "${env.LOLLY_RELEASE_PLATFORM}".`);
    stated = env.LOLLY_RELEASE_PLATFORM;
  }
  if (fromTauri && stated && fromTauri !== stated) throw new Error(`Release refused: LOLLY_RELEASE_PLATFORM is ${stated}, but Tauri is building for ${fromTauri}.`);
  const platform = fromTauri ?? stated;
  if (!platform) return 'all';
  if (!TARGET_PLATFORMS[target].includes(platform)) throw new Error(`Release refused: ${target} is not built for ${platform} (expected ${TARGET_PLATFORMS[target].join(', ')}).`);
  if (target === 'tauri-desktop' && fromTauri && (!Object.hasOwn(HOST_PLATFORM, host) || HOST_PLATFORM[host] !== fromTauri)) throw new Error(`Release refused: Tauri reports a ${fromTauri} package on a ${host} machine.`);
  return platform;
}

export function validateReleaseEnvironment(env: NodeJS.ProcessEnv, signing = true): void {
  parseConnectorOrigins(env.VITE_CONNECTOR_ORIGINS ?? '');
  if (env.VITE_REQUIRE_AI_POLICY !== undefined && !['true', 'false'].includes(env.VITE_REQUIRE_AI_POLICY)) {
    throw new Error('VITE_REQUIRE_AI_POLICY must be true or false');
  }
  if (env.VITE_CA_ENROLLMENT_TRUST_JSON) {
    let trust: { version?: number; roots?: unknown[]; issuers?: unknown[] };
    try { trust = JSON.parse(env.VITE_CA_ENROLLMENT_TRUST_JSON); } catch { throw new Error('VITE_CA_ENROLLMENT_TRUST_JSON must be public trust JSON'); }
    if (!trust || Object.keys(trust).some(k => !['version', 'roots', 'issuers', 'providers', 'defaultLifetimeSeconds', 'maxLifetimeSeconds', 'crlMaxAgeSeconds', 'unifiedCrl'].includes(k)) || trust?.version !== 1 || !Array.isArray(trust.roots) || !trust.roots.length || !Array.isArray(trust.issuers) || !trust.issuers.length || /PRIVATE KEY/.test(env.VITE_CA_ENROLLMENT_TRUST_JSON)) throw new Error('VITE_CA_ENROLLMENT_TRUST_JSON must contain public enrollment trust');
  }
  if (signing && !env.LOLLY_CATALOG_SIGNING_KEY?.trim()) {
    throw new Error('LOLLY_CATALOG_SIGNING_KEY is required for a release web build');
  }
  const publicMaterial = env.VITE_CATALOG_PUBLIC_KEY_JWK?.trim();
  if (!publicMaterial) {
    throw new Error('VITE_CATALOG_PUBLIC_KEY_JWK is required for a release web build');
  }

  let jwk: JsonWebKey;
  try {
    jwk = JSON.parse(publicMaterial) as JsonWebKey;
  } catch {
    throw new Error('VITE_CATALOG_PUBLIC_KEY_JWK must be valid JWK JSON');
  }
  if (
    jwk.kty !== 'EC' || jwk.crv !== 'P-256' ||
    typeof jwk.x !== 'string' || !jwk.x || typeof jwk.y !== 'string' || !jwk.y
  ) {
    throw new Error('VITE_CATALOG_PUBLIC_KEY_JWK must be an EC P-256 public key');
  }
  if (typeof jwk.d === 'string' && jwk.d) {
    throw new Error('VITE_CATALOG_PUBLIC_KEY_JWK must not contain private key material');
  }
}

/** Compiler subprocesses receive public build settings and no signing credentials. */
export function releaseCompilerEnvironment(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const build = { ...env };
  for (const name of [
    'LOLLY_CATALOG_SIGNING_KEY', 'TAURI_SIGNING_PRIVATE_KEY', 'TAURI_SIGNING_PRIVATE_KEY_PASSWORD',
    'IOS_DIST_CERT_P12', 'IOS_DIST_CERT_PASSWORD', 'ASC_KEY_P8', 'ASC_KEY_ID', 'ASC_ISSUER_ID',
    'APPLE_API_KEY', 'APPLE_API_ISSUER', 'APPLE_API_KEY_PATH', 'APPLE_CERTIFICATE', 'APPLE_CERTIFICATE_PASSWORD',
    'APPLE_SIGNING_IDENTITY', 'APPLE_ID', 'APPLE_PASSWORD',
    'CA_ROOT_KEY_PEM', 'CA_SERVICE_SECRET', 'VAULT_TOKEN', 'GITHUB_CLIENT_SECRET', 'GOOGLE_CLIENT_SECRET', 'SUSE_CLIENT_SECRET', 'RESEND_API_KEY', 'LOLLY_RATE_LIMIT_REST_TOKEN',
  ]) delete build[name];
  for (const name of Object.keys(build)) if (name.startsWith('CA_') || name.startsWith('VAULT_')) delete build[name];
  return build;
}

function run(command: string, args: string[], env: NodeJS.ProcessEnv): void {
  // Windows cannot execute a .cmd shim through spawn without a shell. The
  // invoking package manager supplies its JavaScript entry point instead.
  const packageEntry = process.platform === 'win32' && command === 'pnpm.cmd'
    ? env.npm_execpath : undefined;
  if (process.platform === 'win32' && command === 'pnpm.cmd' && !packageEntry) {
    throw new Error('Run the release wrapper through pnpm on Windows.');
  }
  const result = packageEntry
    ? spawnSync(process.execPath, [packageEntry, ...args], { cwd: ROOT, env, stdio: 'inherit' })
    : spawnSync(command, args, { cwd: ROOT, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

export function parseReleaseFrontend(value: string | undefined): ReleaseFrontend {
  const target = value ?? 'web';
  if (target === 'web' || target === 'tauri-desktop' || target === 'tauri-mobile') return target;
  throw new Error(`unknown release frontend "${target}" (expected web, tauri-desktop, or tauri-mobile)`);
}

export function parseReleaseArgs(argv: readonly string[]): { target: ReleaseFrontend; platform?: string } {
  let positional: string | undefined;
  let platform: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg.startsWith('--platform=')) {
      platform = arg.slice('--platform='.length);
      if (!platform) throw new Error('--platform requires a value');
    } else if (arg === '--platform') {
      platform = argv[++i];
      if (!platform || platform.startsWith('--')) throw new Error('--platform requires a value');
    } else if (arg.startsWith('--')) {
      throw new Error(`unknown release flag "${arg}"`);
    } else if (positional === undefined) {
      positional = arg;
    } else {
      throw new Error(`unexpected argument "${arg}"`);
    }
  }
  return { target: parseReleaseFrontend(positional), ...(platform !== undefined ? { platform } : {}) };
}

function sign(env: NodeJS.ProcessEnv, extraArgs: string[] = []): void {
  run(process.execPath, ['scripts/sign-catalog.ts', ...extraArgs], {
    ...releaseCompilerEnvironment(env), LOLLY_CATALOG_SIGNING_KEY: env.LOLLY_CATALOG_SIGNING_KEY,
  });
}

/**
 * A WebGPU qualification build (scripts/webgpu-qualification.ts): the same frontend
 * build without the release gate, without signing and without the release trust mode,
 * marked not for release. It exists so plan 295 P0b can qualify the packaged webviews
 * the release gate is waiting on; it never replaces a release build.
 */
export function qualificationMain(target: ReleaseFrontend, env: NodeJS.ProcessEnv = process.env): void {
  assertQualificationAllowed(env);
  // The web frontend is what the public image and every web deployment build from,
  // so it never takes this path. The browsers P0b qualifies need no exception: the
  // ordinary `pnpm run build:web` and the dev shell are not gated.
  if (target === 'web') {
    throw new Error('Refused: a WebGPU qualification build is for the packaged apps (tauri-desktop, tauri-mobile). For browsers, qualify `pnpm run build:web` or the dev shell, which the release gate does not cover.');
  }
  const problems = webGpuReleaseProblems();
  announceQualificationBuild(problems, env);
  // Nothing downstream signs: the signing key never reaches a child process. The public
  // pin goes too, because a frontend that carries a pin trusts only signed catalogs
  // (catalog/integrity.ts), and this one is built in the unsigned development mode.
  const build = releaseCompilerEnvironment(env);
  for (const name of ['LOLLY_CATALOG_SIGNING_KEY', 'VITE_CATALOG_PUBLIC_KEY_JWK', 'LOLLY_RELEASE_BUILD', 'VITE_CATALOG_TRUST_MODE']) delete build[name];
  if (build.LOLLY_RELEASE_PLATFORM === 'ios' || build.TAURI_ENV_PLATFORM === 'ios') {
    build.VITE_LOLLY_IOS_APP_STORE = '1';
  }
  const packageManager = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
  const shellDir = TAURI_DIR[target];
  run(packageManager, ['-C', shellDir, 'run', 'build:frontend'], build);
  writeMarker(resolve(ROOT, shellDir, 'dist'), problems, env);
}

export async function main(): Promise<void> {
  const parsed = parseReleaseArgs(process.argv.slice(2));
  const target = parsed.target;
  if (parsed.platform && process.env.LOLLY_RELEASE_PLATFORM && process.env.LOLLY_RELEASE_PLATFORM !== parsed.platform) {
    throw new Error(`Release refused: --platform=${parsed.platform} disagrees with LOLLY_RELEASE_PLATFORM=${process.env.LOLLY_RELEASE_PLATFORM}.`);
  }
  if (parsed.platform) process.env.LOLLY_RELEASE_PLATFORM = parsed.platform;
  if (isQualificationBuild(process.env)) { qualificationMain(target, process.env); return; }
  assertWebGpuReleaseAllowed(ROOT, releaseGateScope(target));
  const scope = releaseGateScope(target);
  const phase = process.env.LOLLY_RELEASE_FRONTEND_PHASE ?? 'combined';
  if (!['combined', 'build', 'verified-artifact'].includes(phase)) throw new Error('Unknown release frontend phase.');
  validateReleaseEnvironment(process.env, phase === 'combined');
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    LOLLY_RELEASE_BUILD: '1',
    VITE_CATALOG_TRUST_MODE: 'verified',
    ...(scope === 'ios' ? { LOLLY_RELEASE_PLATFORM: 'ios', VITE_LOLLY_IOS_APP_STORE: '1' } : {}),
  };
  const packageManager = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
  const build = releaseCompilerEnvironment(env);
  if (phase === 'build') {
    const { verifySignedSourceCatalog } = await import('./release-frontend-receipt.ts');
    await verifySignedSourceCatalog(env.VITE_CATALOG_PUBLIC_KEY_JWK!);
  }
  if (phase === 'verified-artifact') {
    const { checkoutSource, verifyFrontendReceipt, verifySignedSourceCatalog } = await import('./release-frontend-receipt.ts');
    await verifySignedSourceCatalog(env.VITE_CATALOG_PUBLIC_KEY_JWK!);
    const directory = target === 'web' ? 'shells/web/dist' : `${TAURI_DIR[target]}/dist`;
    if (target === 'web') run(process.execPath, ['--test', 'shells/web/src/lib/ask/vectors-staleness.test.ts'], { ...build, LOLLY_ASK_INFO_DIR: 'shells/web/dist/info' });
    verifyFrontendReceipt(resolve(ROOT, directory), checkoutSource(ROOT), target, env.LOLLY_PROFILE ?? 'lolly-demo', env.VITE_CATALOG_PUBLIC_KEY_JWK!);
    run(process.execPath, ['scripts/verify-release-catalog.ts', '--root', directory], build);
    return;
  }
  if (target === 'web') {
    if (phase === 'combined') sign(env);
    run(packageManager, ['run', 'build:web'], build);
    run(process.execPath, ['--test', 'shells/web/src/lib/ask/vectors-staleness.test.ts'], { ...build, LOLLY_ASK_INFO_DIR: 'shells/web/dist/info' });
    run(process.execPath, ['scripts/build-catalog-renditions.ts', '--root', 'shells/web/dist'], build);
    if (phase === 'build') return;
    sign(env, [
      '--tools', 'shells/web/dist/tools',
      '--index', 'shells/web/dist/catalog/tools/index.json',
      '--out', 'shells/web/dist/catalog/tools/index.sig.json',
      '--materialize',
      ...(env.LOLLY_PREVIOUS_CATALOG_ENVELOPE ? ['--previous-envelope', env.LOLLY_PREVIOUS_CATALOG_ENVELOPE] : []),
    ]);
    run(process.execPath, ['scripts/verify-release-catalog.ts', '--root', 'shells/web/dist'], build);
    run(process.execPath, ['scripts/build-delivery.ts', '--root', 'shells/web/dist',
      ...(env.LOLLY_PREVIOUS_STATIC_RELEASE ? ['--previous', env.LOLLY_PREVIOUS_STATIC_RELEASE] : []),
      ...(env.VERCEL ? ['--no-compression'] : []),
    ], build);
    return;
  }

  const shellDir = TAURI_DIR[target];
  // Both Tauri configs import helpers from the web Vite config. Its release
  // guard is evaluated while loading that module, before the target-specific
  // dist directory exists, and deliberately requires the source catalogue to
  // have a valid envelope. Sign that source first; the output catalogue is
  // still signed again below so the native package is bound to the exact bytes
  // it embeds (including neutral/profile composition).
  if (phase === 'combined') sign(env);
  run(packageManager, ['-C', shellDir, 'run', 'build:frontend'], build);
  if (phase === 'build') return;
  sign(env, [
    '--tools', `${shellDir}/dist/tools`,
    '--index', `${shellDir}/dist/catalog/tools/index.json`,
    '--out', `${shellDir}/dist/catalog/tools/index.sig.json`,
    '--materialize',
    ...(env.LOLLY_PREVIOUS_CATALOG_ENVELOPE ? ['--previous-envelope', env.LOLLY_PREVIOUS_CATALOG_ENVELOPE] : []),
  ]);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await main(); } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

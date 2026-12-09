// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import { verifyCatalogEnvelope } from '../engine/src/catalog-integrity.ts';

import {
  parseReleaseFrontend,
  validateReleaseEnvironment,
} from '../scripts/build-release-web.ts';
import { REQUIRED_WEBGPU_TARGETS } from '../scripts/webgpu-release-gate.ts';

const PUBLIC_JWK = JSON.stringify({
  kty: 'EC',
  crv: 'P-256',
  x: 'test-public-x',
  y: 'test-public-y',
});

test('signed frontend entrypoints refuse before signing when WebGPU qualification is missing', (t) => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'lolly-frontend-gate-')));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'scripts'), { recursive: true });
  mkdirSync(join(dir, 'shells', 'web', 'src'), { recursive: true });
  mkdirSync(join(dir, 'docs'), { recursive: true });
  mkdirSync(join(dir, 'packages/core/src'), { recursive: true });
  writeFileSync(join(dir, 'packages/core/src/connector-origins.ts'), readFileSync(new URL('../packages/core/src/connector-origins.ts', import.meta.url)));
  for (const file of ['build-release-web.ts', 'webgpu-release-gate.ts', 'webgpu-qualification.ts']) {
    writeFileSync(join(dir, 'scripts', file), readFileSync(new URL(`../scripts/${file}`, import.meta.url)));
  }
  writeFileSync(join(dir, 'shells', 'web', 'src', 'main.ts'),
    "import { startWebGpuCheck } from './lib/webgpu/device.ts';\nvoid startWebGpuCheck();\n");
  const marker = join(dir, 'signing-reached');
  writeFileSync(join(dir, 'scripts', 'sign-catalog.ts'),
    "import { writeFileSync } from 'node:fs'; writeFileSync('signing-reached', 'yes'); process.exit(77);\n");
  const run = (target: string, extra: Record<string, string> = {}) => spawnSync(process.execPath, [join(dir, 'scripts', 'build-release-web.ts'), target], {
    cwd: dir, encoding: 'utf8', timeout: 10_000,
    env: { PATH: process.env.PATH, LOLLY_CATALOG_SIGNING_KEY: 'test-only', VITE_CATALOG_PUBLIC_KEY_JWK: PUBLIC_JWK, ...extra },
  });
  for (const target of ['web', 'tauri-desktop', 'tauri-mobile']) {
    const result = run(target);
    assert.equal(result.status, 1, target);
    assert.match(result.stderr, /Release refused[\s\S]*supported-environments\.md/, target);
    assert.equal(existsSync(marker), false, `${target} must refuse before signing`);
  }
  // A browser may publish Not supported; a packaged app's row must say Supported.
  const rows = REQUIRED_WEBGPU_TARGETS.map(({ name, app }) => `| ${name} | ${app ? 'Supported' : 'Not supported'} | none | fixture |`);
  writeFileSync(join(dir, 'docs', 'supported-environments.md'), rows.slice(1).join('\n'));
  const partial = run('web');
  assert.equal(partial.status, 1);
  assert.match(partial.stderr, /no row for Chrome and Edge/);
  assert.equal(existsSync(marker), false, 'partial qualification still refuses before signing');
  const webQualified = rows.map((row, index) => index < 3 ? row : row.replace('Supported', 'Pending: runtime not qualified'));
  writeFileSync(join(dir, 'docs', 'supported-environments.md'), webQualified.join('\n'));
  assert.equal(run('web').status, 77, 'web-only qualification reaches signing for the web artifact');
  unlinkSync(marker);
  for (const target of ['tauri-desktop', 'tauri-mobile']) {
    const held = run(target);
    assert.equal(held.status, 1, `${target} stays held with a web-only table`);
    assert.match(held.stderr, /all artifact scope[\s\S]*Pending/);
    assert.equal(existsSync(marker), false, `${target} never reaches signing`);
  }
  // Each packaged app needs only its own row (Andy, 2026-10-15): a published macOS app
  // result lets a Mac frontend reach signing while every other platform stays held.
  const macQualified = rows.map((row, index) => index < 4 ? row : row.replace('Supported', 'Pending: runtime not qualified'));
  writeFileSync(join(dir, 'docs', 'supported-environments.md'), macQualified.join('\n'));
  assert.equal(run('tauri-desktop', { LOLLY_RELEASE_PLATFORM: 'macos' }).status, 77, 'a Mac frontend reaches signing');
  unlinkSync(marker);
  for (const [target, platform] of [['tauri-desktop', 'linux'], ['tauri-desktop', 'windows'], ['tauri-mobile', 'ios'], ['tauri-mobile', 'android']] as const) {
    const held = run(target, { LOLLY_RELEASE_PLATFORM: platform });
    assert.equal(held.status, 1, `${target} for ${platform} stays held`);
    assert.match(held.stderr, new RegExp(`${platform} artifact scope[\\s\\S]*Pending`));
    assert.equal(existsSync(marker), false, `${target} for ${platform} never reaches signing`);
  }
  assert.match(run('tauri-mobile', { LOLLY_RELEASE_PLATFORM: 'macos' }).stderr, /tauri-mobile is not built for macos/);
  assert.match(run('tauri-desktop', { LOLLY_RELEASE_PLATFORM: 'macos', TAURI_ENV_PLATFORM: 'linux' }).stderr, /LOLLY_RELEASE_PLATFORM is macos, but Tauri is building for linux/);
  assert.equal(existsSync(marker), false);
  writeFileSync(join(dir, 'docs', 'supported-environments.md'), rows.join('\n'));
  assert.equal(run('web').status, 77, 'published results allow the signing stage to run');
  assert.equal(existsSync(marker), true);
});

test('release web builds require both catalog signing and verification keys', () => {
  assert.throws(() => validateReleaseEnvironment({}), /LOLLY_CATALOG_SIGNING_KEY/);
  assert.throws(
    () => validateReleaseEnvironment({ LOLLY_CATALOG_SIGNING_KEY: 'private' }),
    /VITE_CATALOG_PUBLIC_KEY_JWK/,
  );
  assert.doesNotThrow(() => validateReleaseEnvironment({
    LOLLY_CATALOG_SIGNING_KEY: 'private',
    VITE_CATALOG_PUBLIC_KEY_JWK: PUBLIC_JWK,
  }));
});

test('release public key pin must be public EC P-256 JWK material', () => {
  const base = { LOLLY_CATALOG_SIGNING_KEY: 'private' };
  assert.throws(
    () => validateReleaseEnvironment({ ...base, VITE_CATALOG_PUBLIC_KEY_JWK: '{' }),
    /valid JWK JSON/,
  );
  assert.throws(
    () => validateReleaseEnvironment({
      ...base,
      VITE_CATALOG_PUBLIC_KEY_JWK: JSON.stringify({ ...JSON.parse(PUBLIC_JWK), d: 'private' }),
    }),
    /must not contain private key material/,
  );
});

test('release frontend selection is explicit and closed', () => {
  assert.equal(parseReleaseFrontend(undefined), 'web');
  assert.equal(parseReleaseFrontend('web'), 'web');
  assert.equal(parseReleaseFrontend('tauri-desktop'), 'tauri-desktop');
  assert.equal(parseReleaseFrontend('tauri-mobile'), 'tauri-mobile');
  assert.throws(() => parseReleaseFrontend('other'), /unknown release frontend/);
});

test('managed AI release setting refuses ambiguous build values', () => {
  const env = { LOLLY_CATALOG_SIGNING_KEY: 'private', VITE_CATALOG_PUBLIC_KEY_JWK: PUBLIC_JWK };
  assert.doesNotThrow(() => validateReleaseEnvironment({ ...env, VITE_REQUIRE_AI_POLICY: 'true' }));
  for (const value of ['', 'TRUE', 'yes', '0']) {
    assert.throws(() => validateReleaseEnvironment({ ...env, VITE_REQUIRE_AI_POLICY: value }), /VITE_REQUIRE_AI_POLICY/);
  }
});

test('normal Tauri package builds use the signed release frontend hook', () => {
  for (const shell of ['tauri-desktop', 'tauri-mobile']) {
    const conf = JSON.parse(readFileSync(new URL(`../shells/${shell}/src-tauri/tauri.conf.json`, import.meta.url), 'utf8')) as {
      build: { beforeBuildCommand: string };
    };
    assert.match(conf.build.beforeBuildCommand, /build:frontend:release/);
  }
});

test('native builds refuse a missing or incomplete MilkDrop artist pack', async t => {
  const { assertDistState } = await import(new URL('../shells/tauri-shared/vite-embed.mjs', import.meta.url).href);
  const dir = mkdtempSync(join(tmpdir(), 'lolly-native-viz-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'catalog/tools'), { recursive: true });
  mkdirSync(join(dir, 'tools/qr-code'), { recursive: true });
  writeFileSync(join(dir, 'catalog/tools/index.json'), '{}');
  writeFileSync(join(dir, 'tools/qr-code/tool.json'), '{}');
  const check = assertDistState({ outDirDefault: dir, mode: 'profile' });
  assert.throws(() => check.writeBundle({}), /viz-presets\/index\.json missing/);
  mkdirSync(join(dir, 'viz-presets'));
  writeFileSync(join(dir, 'viz-presets/index.json'), '[]');
  assert.throws(() => check.writeBundle({}), /must list the bundled MilkDrop/);
  writeFileSync(join(dir, 'viz-presets/index.json'), JSON.stringify([{ id: 'geiss-collide' }]));
  assert.throws(() => check.writeBundle({}), /geiss-collide\.json missing/);
  writeFileSync(join(dir, 'viz-presets/geiss-collide.json'), '{}');
  assert.doesNotThrow(() => check.writeBundle({}));
});

test('native builds leave the docs link-preview cards out of the embedded frontend', async t => {
  const { pruneEmbeddedDownloads, assertDistState } = await import(new URL('../shells/tauri-shared/vite-embed.mjs', import.meta.url).href);
  const dir = mkdtempSync(join(tmpdir(), 'lolly-native-og-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const sub of ['catalog/tools', 'tools/qr-code', 'viz-presets', 'info/og', 'info/shots']) {
    mkdirSync(join(dir, sub), { recursive: true });
  }
  writeFileSync(join(dir, 'catalog/tools/index.json'), '{}');
  writeFileSync(join(dir, 'tools/qr-code/tool.json'), '{}');
  writeFileSync(join(dir, 'viz-presets/index.json'), JSON.stringify([{ id: 'geiss-collide' }]));
  writeFileSync(join(dir, 'viz-presets/geiss-collide.json'), '{}');
  writeFileSync(join(dir, 'info/og/about.png'), 'card');
  writeFileSync(join(dir, 'info/about.html'), '<p>page</p>');
  writeFileSync(join(dir, 'info/shots/design.svg'), '<svg/>');

  const check = assertDistState({ outDirDefault: dir, mode: 'profile' });
  assert.throws(() => check.writeBundle({}), /info\/og present/);

  mkdirSync(join(dir, 'models'));
  pruneEmbeddedDownloads({ outDirDefault: dir }).writeBundle({});
  assert.equal(existsSync(join(dir, 'info/og')), false);
  assert.equal(existsSync(join(dir, 'models')), false);
  assert.equal(existsSync(join(dir, 'info/about.html')), true, 'the docs pages still embed');
  assert.equal(existsSync(join(dir, 'info/shots/design.svg')), true, 'the docs screenshots still embed');
  assert.doesNotThrow(() => check.writeBundle({}));
});

/** A minimal neutral dist: the files assertDistState needs before it reads the
 *  embedded asset index. */
function neutralDist(dir: string, index: Record<string, unknown>): void {
  for (const sub of ['catalog/tools', 'catalog/previews', 'catalog/assets/lolly/tokens', 'tools/qr-code', 'viz-presets']) {
    mkdirSync(join(dir, sub), { recursive: true });
  }
  writeFileSync(join(dir, 'catalog/tools/index.json'), '{}');
  writeFileSync(join(dir, 'tools/qr-code/tool.json'), '{}');
  writeFileSync(join(dir, 'viz-presets/index.json'), JSON.stringify([{ id: 'geiss-collide' }]));
  writeFileSync(join(dir, 'viz-presets/geiss-collide.json'), '{}');
  writeFileSync(join(dir, 'catalog/assets/index.json'), JSON.stringify(index));
}

const tokensAsset = (id: string) => ({ id, type: 'tokens', formats: [{ url: `/catalog/assets/${id}.json` }] });

test('a neutral build embeds its seed brand tokens, and every companion is readable offline', async t => {
  const { assertDistState } = await import(new URL('../shells/tauri-shared/vite-embed.mjs', import.meta.url).href);
  const dir = mkdtempSync(join(tmpdir(), 'lolly-neutral-seed-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const check = assertDistState({ outDirDefault: dir, mode: 'neutral' });

  // The Lolly Demo seed: its own tokens are the head, the bundled starter is the companion.
  neutralDist(dir, {
    brandTokens: 'lolly/tokens/demo',
    companionDesignSystems: [{ tokens: 'lolly/tokens/brand', label: 'Lolly Starter' }],
    assets: [tokensAsset('lolly/tokens/demo')],
  });
  assert.throws(() => check.writeBundle({}), /lolly\/tokens\/demo references .* not embedded/);
  writeFileSync(join(dir, 'catalog/assets/lolly/tokens/demo.json'), '{}');
  assert.doesNotThrow(() => check.writeBundle({}), 'the starter companion needs no embedded file: every build bundles it');

  // A head that is not in the index at all is refused by name.
  neutralDist(dir, { brandTokens: 'lolly/tokens/opal', assets: [tokensAsset('lolly/tokens/demo')] });
  assert.throws(() => check.writeBundle({}), /brand tokens asset lolly\/tokens\/opal is not in the embedded index/);

  // A companion other than the starter must ride along in the seed.
  neutralDist(dir, {
    brandTokens: 'lolly/tokens/demo',
    companionDesignSystems: [{ tokens: 'lolly/tokens/opal', label: 'Opal' }],
    assets: [tokensAsset('lolly/tokens/demo')],
  });
  assert.throws(() => check.writeBundle({}), /companion design system lolly\/tokens\/opal is not in the embedded index/);

  // The Lolly Start index has no brandTokens entry, so the starter's own tokens are the head.
  neutralDist(dir, { assets: [] });
  assert.throws(() => check.writeBundle({}), /brand tokens asset lolly\/tokens\/brand is not in the embedded index/);
});

test('a neutral build seeds only a public brand', async () => {
  const { bundleRepoDirs, SEED_PROFILES } = await import(new URL('../shells/tauri-shared/vite-embed.mjs', import.meta.url).href);
  assert.deepEqual(SEED_PROFILES, ['lolly-start', 'lolly-demo']);
  const plugin = bundleRepoDirs({ outDirDefault: join(tmpdir(), 'lolly-never-written'), mode: 'neutral', seedProfile: 'suse' });
  assert.throws(() => plugin.writeBundle({}), /seedProfile must be one of lolly-start, lolly-demo, got 'suse'/);
});

test('both desktop and mobile apps ship Lolly Demo with Lolly Starter as companion', () => {
  const desktop = readFileSync(new URL('../shells/tauri-desktop/vite.config.js', import.meta.url), 'utf8');
  assert.match(desktop, /const SEED_PROFILE = 'lolly-demo';/);
  assert.match(desktop, /seedProfile: SEED_PROFILE,/);
  const mobile = readFileSync(new URL('../shells/tauri-mobile/vite.config.js', import.meta.url), 'utf8');
  assert.match(mobile, /const SEED_PROFILE = 'lolly-demo';/);
  assert.match(mobile, /seedProfile: SEED_PROFILE,/);
  // The companion that makes switching possible is declared by the seed brand itself.
  const demo = JSON.parse(readFileSync(new URL('../brands/lolly-demo/catalog/assets/index.json', import.meta.url), 'utf8')) as {
    companionDesignSystems?: Array<{ tokens: string; label: string }>;
  };
  assert.deepEqual(demo.companionDesignSystems, [{ tokens: 'lolly/tokens/brand', label: 'Lolly Starter' }]);
});

test('every desktop and mobile release workflow ships lolly-demo and never lolly-start', () => {
  const reusable = readFileSync(new URL('../.github/workflows/release-frontend.yml', import.meta.url), 'utf8');
  assert.match(reusable, /^ {6}profile:\n {8}required: false\n {8}type: string\n {8}default: lolly-demo$/m);
  assert.doesNotMatch(reusable, /lolly-start/);
  for (const workflow of ['ios-release.yml', 'desktop-extra.yml', 'linux-rpm.yml', 'flatpak.yml', 'linux-arm64.yml']) {
    const source = readFileSync(new URL(`../.github/workflows/${workflow}`, import.meta.url), 'utf8');
    assert.doesNotMatch(source, /lolly-start/, `${workflow} must not fall back to lolly-start`);
    assert.match(source, /LOLLY_PROFILE:\s*lolly-demo/, `${workflow} must set LOLLY_PROFILE: lolly-demo`);
    assert.match(source, /brands\/lolly-demo\/catalog\/tools/, `${workflow} must stage the lolly-demo signed source catalog`);
  }
});

test('hosted Tauri workflows consume an independently signed frontend', () => {
  for (const workflow of ['flatpak.yml', 'linux-arm64.yml', 'ios-release.yml']) {
    const source = readFileSync(new URL(`../.github/workflows/${workflow}`, import.meta.url), 'utf8');
    assert.match(source, /uses: \.\/\.github\/workflows\/release-frontend\.yml/);
    assert.match(source, /LOLLY_RELEASE_FRONTEND_PHASE: verified-artifact/);
    assert.doesNotMatch(source, /^ {10}LOLLY_CATALOG_SIGNING_KEY:/m);
    assert.match(source, /VITE_CATALOG_PUBLIC_KEY_JWK:\s*\$\{\{ vars\.VITE_CATALOG_PUBLIC_KEY_JWK \}\}/);
  }
});

test('sign-catalog with explicit --tools and --index never resolves the active profile', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'lolly-release-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const tools = join(dir, 'tools');
  mkdirSync(join(tools, 'demo'), { recursive: true });
  writeFileSync(join(tools, 'demo', 'tool.json'), JSON.stringify({ id: 'demo' }));
  writeFileSync(join(tools, 'demo', 'template.html'), '<svg></svg>');
  const index = join(dir, 'index.json');
  writeFileSync(index, JSON.stringify({ tools: [{ id: 'demo' }] }));
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const out = join(dir, 'index.sig.json');
  // A key-holding job carries no private pack, so the profile it names cannot resolve.
  const run = spawnSync(process.execPath, [
    fileURLToPath(new URL('../scripts/sign-catalog.ts', import.meta.url)),
    '--tools', tools, '--index', index, '--out', out,
  ], {
    encoding: 'utf8',
    env: {
      ...process.env,
      LOLLY_PROFILE: 'no-such-profile',
      LOLLY_CATALOG_SIGNING_KEY: JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey)),
      VITE_CATALOG_PUBLIC_KEY_JWK: JSON.stringify(await crypto.subtle.exportKey('jwk', pair.publicKey)),
    },
  });
  assert.equal(run.status, 0, run.stderr);
  assert.equal((await verifyCatalogEnvelope(JSON.parse(readFileSync(out, 'utf8')), readFileSync(index), pair.publicKey)).ok, true);
});

test('web container verifies signed artifacts using only public material', () => {
  const source = readFileSync(new URL('../deploy/docker/web.Dockerfile', import.meta.url), 'utf8');
  const instructions = source.replace(/^\s*#.*$/gm, '').replace(/\\\n\s*/g, ' ');
  assert.match(instructions, /node scripts\/release-frontend-receipt.ts --verify web release-frontend/);
  assert.match(instructions, /node scripts\/verify-release-catalog.ts --root release-frontend/);
  assert.match(instructions, /^ARG VITE_CATALOG_PUBLIC_KEY_JWK$/m);
  assert.doesNotMatch(instructions, /LOLLY_CATALOG_SIGNING_KEY|type=secret|pnpm|npm|build:web/);
});

test('release signing accepts the matching public pin and refuses a different deployment key', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'lolly-release-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const tools = join(dir, 'tools');
  mkdirSync(join(tools, 'demo'), { recursive: true });
  writeFileSync(join(tools, 'demo', 'tool.json'), JSON.stringify({ id: 'demo' }));
  writeFileSync(join(tools, 'demo', 'template.html'), '<svg></svg>');
  const index = join(dir, 'index.json');
  writeFileSync(index, JSON.stringify({ tools: [{ id: 'demo' }] }));
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const other = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const privateMaterial = JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey));
  const sign = async (publicKey: CryptoKey, out: string) => spawnSync(process.execPath, [
    fileURLToPath(new URL('../scripts/sign-catalog.ts', import.meta.url)),
    '--tools', tools, '--index', index, '--out', out,
  ], {
    encoding: 'utf8',
    env: {
      ...process.env,
      LOLLY_CATALOG_SIGNING_KEY: privateMaterial,
      VITE_CATALOG_PUBLIC_KEY_JWK: JSON.stringify(await crypto.subtle.exportKey('jwk', publicKey)),
    },
  });
  const accepted = join(dir, 'accepted.sig.json');
  const good = await sign(pair.publicKey, accepted);
  assert.equal(good.status, 0, good.stderr);
  assert.equal((await verifyCatalogEnvelope(JSON.parse(readFileSync(accepted, 'utf8')), readFileSync(index), pair.publicKey)).ok, true);
  const rejected = join(dir, 'rejected.sig.json');
  const bad = await sign(other.publicKey, rejected);
  assert.notEqual(bad.status, 0);
  assert.match(bad.stderr, /does not match VITE_CATALOG_PUBLIC_KEY_JWK/);
  assert.equal(existsSync(rejected), false, 'a mismatched deployment pin must produce no release envelope');
});

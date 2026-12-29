// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const ROOT = new URL('../', import.meta.url);
const shells = ['tauri-desktop', 'tauri-mobile'] as const;

function json(path: string): Record<string, unknown> {
  return JSON.parse(readFileSync(new URL(path, ROOT), 'utf8')) as Record<string, unknown>;
}

test('packaged Tauri shells enforce a non-null CSP with IPC and deny-by-default directives', async () => {
  // The policy is a <meta> tag written into the built index.html by
  // shells/tauri-shared/vite-csp.mjs, NOT tauri.conf.json's app.security.csp: with
  // that key set, Tauri's codegen re-serialises every .html asset - the signed tool
  // templates included - and no tool loads under a release build's verified-only
  // trust mode (tests/tauri-csp.test.ts pins the config side). frame-ancestors is
  // absent on purpose: a <meta> policy cannot carry it and a WebView has no ancestor.
  const { TAURI_CSP } = await import('../shells/tauri-shared/vite-csp.mjs') as { TAURI_CSP: string };
  assert.equal(typeof TAURI_CSP, 'string', 'the shells share one packaged CSP');
  for (const source of [
    "default-src 'self'",
    'connect-src',
    'ipc:',
    'http://ipc.localhost',
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ]) {
    assert.ok(TAURI_CSP.includes(source), `packaged CSP contains ${source}`);
  }
  assert.doesNotMatch(TAURI_CSP, /\shttp:(?:\s|;)/, 'packaged CSP does not allow arbitrary cleartext HTTP');
  for (const shell of shells) {
    const conf = json(`shells/${shell}/src-tauri/tauri.conf.json`);
    const security = (conf.app as { security: { csp: unknown; devCsp: unknown } }).security;
    assert.equal(security.csp ?? null, null, `${shell} leaves app.security.csp null so codegen serves every asset byte-exact`);
    assert.equal(security.devCsp ?? null, null, `${shell} leaves app.security.devCsp null for the same reason`);
  }
});

test('a shipped app has no web inspector unless a build asks for one by name', () => {
  for (const shell of shells) {
    const cargo = readFileSync(new URL(`shells/${shell}/src-tauri/Cargo.toml`, ROOT), 'utf8');
    const tauri = cargo.match(/^tauri = .*$/m)?.[0] ?? '';
    assert.ok(tauri, `${shell} declares tauri on one line`);
    assert.doesNotMatch(tauri, /devtools/, `${shell} builds tauri without devtools`);
    assert.doesNotMatch(cargo, /^default = .*devtools/m, `${shell} keeps devtools out of its default features`);
    const windows = (json(`shells/${shell}/src-tauri/tauri.conf.json`).app as { windows?: Array<{ devtools?: boolean }> }).windows ?? [];
    assert.ok(windows.every(window => window.devtools !== true), `${shell} never turns devtools on for a window`);
  }
  const workflows = new URL('.github/workflows/', ROOT);
  for (const name of readdirSync(workflows)) {
    const source = readFileSync(new URL(name, workflows), 'utf8');
    assert.doesNotMatch(source, /--features[= ]\S*devtools/, `${name} builds without devtools`);
  }
});

test('Tauri filesystem ACLs contain only used verbs and exact application-owned roots', () => {
  for (const shell of shells) {
    const caps = json(`shells/${shell}/src-tauri/capabilities/default.json`);
    const permissions = caps.permissions as Array<string | Record<string, unknown>>;
    assert.ok(!permissions.includes('fs:allow-create'), `${shell} drops unused create`);
    assert.ok(!permissions.includes('fs:allow-rename'), `${shell} drops unused rename`);
    assert.ok(!permissions.some(p => typeof p === 'string' && /^fs:scope-.*-recursive$/.test(p)),
      `${shell} has no whole-base-directory recursive scope`);
    const scope = permissions.find(p => typeof p === 'object' && p.identifier === 'fs:scope') as {
      allow: Array<{ path: string }>;
    } | undefined;
    const paths = scope?.allow.map(entry => entry.path) ?? [];
    assert.ok(paths.includes('$APPDATA/saved-state/**'), `${shell} retains saved state only`);
    assert.ok(paths.includes('$APPDATA/pack-store/**'), `${shell} retains installed packs only`);
    assert.ok(paths.includes('$DOWNLOAD/Lolly/**'), `${shell} writes only its Downloads subfolder`);
    // user-assets is the durable mirror for private uploads (plan 216 item 2), an
    // app-owned Application Support subtree exactly like saved-state and pack-store -
    // NOT the user-visible Documents/Files area (that stays exports-only, $DOCUMENT/Lolly).
    assert.ok(paths.every(value => /\/(?:saved-state|pack-store|user-assets|Lolly)(?:\/\*\*)?$/.test(value)),
      `${shell} scopes contain only known application-owned paths`);
  }
  const mobile = json('shells/tauri-mobile/src-tauri/capabilities/default.json');
  const mobileScope = (mobile.permissions as Array<string | { identifier?: string; allow?: Array<{ path: string }> }>)
    .find(p => typeof p === 'object' && p.identifier === 'fs:scope') as { allow: Array<{ path: string }> };
  assert.ok(mobileScope.allow.some(entry => entry.path === '$DOCUMENT/Lolly/**'), 'mobile retains only its iOS Files subfolder');
  assert.ok(mobileScope.allow.some(entry => entry.path === '$APPDATA/user-assets/**'), 'mobile persists user uploads durably under app data');
});

test('desktop OAuth uses a narrow native command, not generic shell-open permission', () => {
  const caps = json('shells/tauri-desktop/src-tauri/capabilities/default.json');
  assert.ok(!(caps.permissions as string[]).includes('shell:allow-open'));
  const pkg = json('shells/tauri-desktop/package.json');
  assert.ok(!('@tauri-apps/plugin-shell' in (pkg.dependencies as Record<string, string>)));
  const cargo = readFileSync(new URL('shells/tauri-desktop/src-tauri/Cargo.toml', ROOT), 'utf8');
  assert.doesNotMatch(cargo, /^tauri-plugin-shell\s*=/m);
  const auth = readFileSync(new URL('shells/web/src/lib/provider-auth.ts', ROOT), 'utf8');
  assert.match(auth, /invoke\('oauth_open', \{ raw: url \}\)/);
  assert.doesNotMatch(auth, /plugin:shell\|open/);
});

test('Tauri remote fetch is a bounded native command, not a raw HTTP plugin', () => {
  const desktopBoundary = readFileSync(new URL('shells/tauri-desktop/src-tauri/src/remote_fetch.rs', ROOT), 'utf8');
  const mobileBoundary = readFileSync(new URL('shells/tauri-mobile/src-tauri/src/remote_fetch.rs', ROOT), 'utf8');
  const sharedNetwork = new URL('shells/tauri-shared/native/public_network.rs', ROOT);
  const publicNetwork = readFileSync(existsSync(sharedNetwork) ? sharedNetwork : new URL('shells/tauri-desktop/src-tauri/src/public_network.rs', ROOT), 'utf8');
  for (const boundary of [desktopBoundary, mobileBoundary]) {
    assert.match(boundary, /allowed_origins: Option<Vec<String>>/);
    assert.equal(boundary.split('require_allowed_origin(').length - 1, 8);
  }
  for (const token of [
    'MAX_REQUEST_BYTES',
    'MAX_RESPONSE_BYTES',
    'MAX_REDIRECTS',
    'is_public_ip',
    '.resolve_to_addrs(',
    '.no_proxy()',
    'headers.remove(AUTHORIZATION)',
    'headers.remove(COOKIE)',
  ]) {
    assert.ok((desktopBoundary + publicNetwork).includes(token), `remote boundary retains ${token}`);
  }

  for (const shell of shells) {
    const caps = json(`shells/${shell}/src-tauri/capabilities/default.json`);
    const permissions = caps.permissions as Array<string | { identifier?: string }>;
    assert.ok(!permissions.some(permission => permission === 'http:default'
      || (typeof permission === 'object' && permission.identifier?.startsWith('http:'))),
    `${shell} exposes no raw HTTP permission`);
    const pkg = json(`shells/${shell}/package.json`);
    assert.ok(!('@tauri-apps/plugin-http' in (pkg.dependencies as Record<string, string>)),
      `${shell} does not ship the HTTP guest binding`);
    const cargo = readFileSync(new URL(`shells/${shell}/src-tauri/Cargo.toml`, ROOT), 'utf8');
    const lib = readFileSync(new URL(`shells/${shell}/src-tauri/src/lib.rs`, ROOT), 'utf8');
    assert.doesNotMatch(cargo, /^tauri-plugin-http\s*=/m);
    assert.doesNotMatch(lib, /tauri_plugin_http::init/);
    assert.match(lib, /remote_fetch::remote_fetch/);
  }

  const adapter = readFileSync(new URL('shells/web/src/lib/instance.ts', ROOT), 'utf8');
  assert.match(adapter, /invoke<TauriRemoteFetchResponse>\('remote_fetch'/);
  assert.doesNotMatch(adapter, /plugin:http\|fetch/);
  for (const entry of ['cli.rs', 'render_server.rs']) {
    const source = readFileSync(new URL(`shells/tauri-desktop/src-tauri/src/${entry}`, ROOT), 'utf8');
    assert.match(source, /crate::remote_fetch::remote_fetch/,
      `${entry} must support the same bounded instance fetch as the GUI`);
  }
});

test('device agents start through three scoped commands, never a shell or process plugin', () => {
  const caps = json('shells/tauri-desktop/src-tauri/capabilities/default.json');
  const permissions = (caps.permissions as Array<string | { identifier?: string }>).map(p => typeof p === 'string' ? p : p.identifier ?? '');
  assert.ok(!permissions.some(p => p.startsWith('shell:')), 'no shell plugin permission');
  // The update coordinator restarts or exits through its own native command (src-tauri/src/updates.rs), so the
  // webview needs no process plugin permission at all.
  assert.deepEqual(permissions.filter(p => p.startsWith('process:')), [], 'the webview holds no process plugin permission');
  const pkg = json('shells/tauri-desktop/package.json');
  assert.ok(!('@tauri-apps/plugin-shell' in (pkg.dependencies as Record<string, string>)));
  const cargo = readFileSync(new URL('shells/tauri-desktop/src-tauri/Cargo.toml', ROOT), 'utf8');
  assert.doesNotMatch(cargo, /^tauri-plugin-shell\s*=/m);

  const lib = readFileSync(new URL('shells/tauri-desktop/src-tauri/src/lib.rs', ROOT), 'utf8');
  for (const command of ['agents::agents_detect', 'agents::agents_run', 'agents::agents_cancel']) assert.match(lib, new RegExp(command));
  for (const entry of ['cli.rs', 'render_server.rs']) {
    const source = readFileSync(new URL(`shells/tauri-desktop/src-tauri/src/${entry}`, ROOT), 'utf8');
    assert.doesNotMatch(source, /agents_/, `${entry} is headless and never starts an agent`);
  }
  const src = (rel: string): string => readFileSync(new URL(`shells/tauri-desktop/src-tauri/src/${rel}`, ROOT), 'utf8');
  const process = src('agents/process.rs');
  assert.match(process, /cmd\.env_clear\(\)/, 'agent processes start with an empty environment');
  assert.match(process, /process_group\(0\)/, 'a cancel reaches the whole process group');
  const run = src('agents/run.rs');
  assert.match(run, /"--tools", ""/, 'Claude Code runs with no tools');
  assert.match(run, /"--sandbox", "read-only"/, 'Codex runs in its read-only sandbox');
  for (const source of [process, run, src('agents/detect.rs'), src('agents.rs')]) {
    assert.doesNotMatch(source, /Command::new\("(?:sh|bash|zsh|cmd(?:\.exe)?|powershell)"\)/, 'no shell is started to run an agent');
  }
  const web = readFileSync(new URL('shells/web/src/lib/device-agents.ts', ROOT), 'utf8');
  assert.match(web, /invoke\('agents_run', \{ agentId: agent\.id, prompt, schema: AGENT_EDIT_SCHEMA \}\)/, 'the page passes an agent id, a prompt and the schema, nothing else');
});

test('the page cannot name a path or supply code for a creative app', () => {
  const source = readFileSync(new URL('../shells/tauri-desktop/src-tauri/src/creative_apps.rs', import.meta.url), 'utf8');
  const lib = readFileSync(new URL('../shells/tauri-desktop/src-tauri/src/lib.rs', import.meta.url), 'utf8');
  const commands = [...source.matchAll(/#\[tauri::command\]\s*pub async fn (\w+)[^(]*\(([^)]*)\)/g)];
  assert.deepEqual(commands.map(m => m[1]), ['creative_apps_detect', 'creative_app_add', 'creative_app_remove']);
  for (const [, name, params] of commands) {
    assert.match(lib, new RegExp(`creative_apps::${name}\\b`), `${name} is registered`);
    const names = [...params!.matchAll(/(\w+):\s/g)].map(m => m[1]);
    assert.ok(names.every(n => ['app', 'app_id', 'brand', 'update'].includes(n!)), `${name} takes ${names.join(', ')}`);
  }
  const brand = /pub struct Brand \{([^}]*)\}/.exec(source)![1]!;
  assert.deepEqual([...brand.matchAll(/(\w+):\s/g)].map(m => m[1]), ['slug', 'palette', 'symbols', 'keep_symbols']);
  const check = /fn check_brand\([^{]*\{([^}]*)\}/.exec(source)![1]!;
  for (const part of ['check_slug', 'check_palette', 'check_symbols']) assert.ok(check.includes(part), `${part} runs before a write`);
  assert.doesNotMatch(source, /process::Command|Command::new/, 'finding and filling an app starts no program');
});

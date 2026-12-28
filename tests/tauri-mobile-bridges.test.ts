// SPDX-License-Identifier: MPL-2.0
/**
 * The native bridges of the mobile app answer the app's own page and no other frame.
 *
 * A web page can be on screen inside the app, in a frame. iOS shows every message handler
 * to every frame, and Android does the same with a JavaScript interface, so each side has
 * to tell the frames apart. The Android start script is run here as it is written in
 * PageBridges.kt. The rest needs a device, so this pins the source.
 */
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const GEN = new URL('../shells/tauri-mobile/src-tauri/gen/', import.meta.url);
const APPLE = new URL('apple/Sources/lolly-mobile/', GEN);
const ANDROID = new URL('android/app/src/main/java/tools/lolly/mobile/', GEN);
const read = (dir: URL, name: string): string => readFileSync(new URL(name, dir), 'utf8');

/** What one frame can see: the door, which knows the token, and after the script the bridges. */
function frame(top: boolean, given: string): Record<string, unknown> {
  const share = { shareFile: () => true };
  const context: Record<string, unknown> = {
    LollyBridges: { take: (token: string, name: string) => (token === 'secret' && name === 'LollyShare' ? share : null) },
  };
  context.window = context;
  context.top = top ? context : {};
  const script = read(ANDROID, 'PageBridges.kt').match(/const val START_SCRIPT = """([\s\S]*?)"""/)?.[1];
  assert.ok(script, 'PageBridges.kt holds the start script');
  vm.runInNewContext(`(${script})(${JSON.stringify(given)}, ["LollyShare","LollyOsAi"]);`, context);
  return context;
}

test('Android gives the bridges to the top frame of the app and to no other frame', () => {
  const page = frame(true, 'secret') as { LollyShare?: { shareFile(): boolean } };
  assert.equal(page.LollyShare?.shareFile(), true, 'the app page finds the bridge under its usual name');
  assert.equal('LollyOsAi' in page, false, 'a refused bridge is absent, so feature checks read it as missing');
  assert.equal('LollyShare' in frame(false, 'secret'), false, 'a frame gets nothing');
  assert.equal('LollyShare' in frame(true, 'guess'), false, 'and nothing without the token');
});

test('Android adds one object to every frame, and only the app origin gets the token', () => {
  const calls = readdirSync(ANDROID).filter(name => name.endsWith('.kt'))
    .flatMap(name => [...read(ANDROID, name).matchAll(/\.addJavascriptInterface\(([^)]*)\)/g)].map(match => `${name}: ${match[1]}`));
  assert.deepEqual(calls, ['PageBridges.kt: this, DOOR']);
  const door = read(ANDROID, 'PageBridges.kt');
  assert.match(door, /fun take\(given: String\?, name: String\?\): Any\? = if \(given == token\) bridges\[name\] else null/);
  assert.match(door, /val origins = if \(BuildConfig\.DEBUG\) setOf\("\*"\) else APP_ORIGINS/);
  assert.match(door, /APP_ORIGINS = setOf\("http:\/\/tauri\.localhost", "https:\/\/tauri\.localhost"\)/);
  const { app } = JSON.parse(readFileSync(new URL('../tauri.conf.json', GEN), 'utf8')) as { app: Record<string, unknown> };
  assert.equal('androidTauriProtocolHostname' in app, false, 'another host name for the app page has to join APP_ORIGINS');
  const rules = readFileSync(new URL('android/app/proguard-rules.pro', GEN), 'utf8');
  assert.match(rules, /-keepclassmembers class tools\.lolly\.mobile\.PageBridges \{\s+@android\.webkit\.JavascriptInterface <methods>;/);
});

test('every iOS message handler checks for the main frame before it reads the message', () => {
  let handlers = 0;
  for (const name of readdirSync(APPLE).filter(file => file.endsWith('.swift'))) {
    for (const part of read(APPLE, name).split(/didReceive message: WKScriptMessage\b/).slice(1)) {
      handlers++;
      const check = part.indexOf('message.frameInfo.isMainFrame');
      assert.ok(check >= 0 && check < part.indexOf('message.body'), `${name}: handler ${handlers} reads the message first`);
    }
  }
  assert.equal(handlers, 3);
});

test('iOS checks an image size for overflow before the size is used', () => {
  const source = read(APPLE, 'OsAiBridge.swift');
  assert.match(source, /width\.multipliedReportingOverflow\(by: height\)/);
  const decode = source.slice(source.indexOf('func decodeImage('), source.indexOf('// MARK: - 2. Vision OCR'));
  assert.equal(decode.match(/rgbaByteCount\(/g)?.length, 2, 'both the raw and the encoded picture');
  assert.doesNotMatch(decode, /w \* h/);
});

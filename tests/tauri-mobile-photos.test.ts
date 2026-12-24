// SPDX-License-Identifier: MPL-2.0
/** Exported pictures and videos reach the iOS Photos library, and nothing else does. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { savedToPhotos, PHOTOS_FILE } from '../shells/tauri-mobile/bridge-overrides/photos.ts';

const read = (path: string) => readFileSync(new URL(`../shells/tauri-mobile/${path}`, import.meta.url), 'utf8');

function shell(outcome: unknown, ios = true) {
  const calls: unknown[] = [];
  const invoke = async (command: string, args: { name: string }) => {
    calls.push([command, args.name]);
    if (outcome instanceof Error) throw outcome;
    return outcome;
  };
  return { calls, deps: { ios, invoke } };
}

test('a picture or a video on iOS is saved to Photos', async () => {
  for (const name of ['qr code.png', 'card.JPG', 'reel.mp4']) {
    const { calls, deps } = shell('saved');
    assert.equal(await savedToPhotos(name, deps), true);
    assert.deepEqual(calls, [['save_export_to_photos', name]]);
  }
});

test('other files and other systems never ask Photos', async () => {
  for (const [name, ios] of [['deck.pdf', true], ['logo.svg', true], ['work.lolly', true], ['qr.png', false]] as const) {
    const { calls, deps } = shell('saved', ios);
    assert.equal(await savedToPhotos(name, deps), false);
    assert.equal(calls.length, 0);
  }
});

test('a refusal, no permission or a failure is never reported as saved', async () => {
  for (const outcome of ['denied', 'refused', undefined, new Error('unknown command')]) {
    assert.equal(await savedToPhotos('qr.png', shell(outcome).deps), false);
  }
});

test('the page and the native command agree on the file types', () => {
  const rust = read('src-tauri/src/photos.rs');
  const arms = [...rust.matchAll(/^\s+((?:"\w+"(?: \| )?)+) => Some\((?:true|false)\)/gm)];
  const types = arms.flatMap((arm) => [...arm[1]!.matchAll(/"(\w+)"/g)].map((m) => m[1]!));
  assert.equal(types.length, 8);
  for (const type of types) assert.match(`a.${type}`, PHOTOS_FILE);
  assert.match(read('src-tauri/src/lib.rs'), /photos::save_export_to_photos/);
});

test('Lolly asks to add to the library, never to read it', () => {
  assert.match(read('src-tauri/src/photos.rs'), /requestAuthorizationForAccessLevel: ADD_ONLY/);
  const plist = read('src-tauri/gen/apple/lolly-mobile_iOS/Info.plist');
  assert.match(plist, /NSPhotoLibraryAddUsageDescription/);
  assert.doesNotMatch(plist, /NSPhotoLibraryUsageDescription/);
});

test('Send to… opens the sheet without adding to Photos', () => {
  const source = read('bridge-overrides/export.ts');
  assert.match(source, /if \(!sending && await savedToPhotos\(/);
  assert.match(source, /async share\([\s\S]*?saveToDownloads\([^)]*, host, true\)/);
});

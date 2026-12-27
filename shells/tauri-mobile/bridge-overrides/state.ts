// SPDX-License-Identifier: MPL-2.0
/**
 * Filesystem-backed state for the Tauri MOBILE shell - the platform seam only.
 *
 * Replaces the IndexedDB state bridge (shells/web/src/bridge/state.ts) at build
 * time via the resolveId override in vite.config.js. The API surface is identical
 * to the web shell and the desktop override - tools, the engine, the gallery, the
 * profile page and catalog sync never see which implementation is running, so every
 * method must be present or boot crashes.
 *
 * Storage: $APPDATA/Lolly/saved-state/<slot>.json
 *
 * The logic (slot-name codec, legacy-filename migration, record shape, asset-ref
 * collection) is shared with the desktop shell in ../../tauri-shared/bridge-overrides/state-fs.ts.
 * This file used to be a copy of the desktop one, kept separate so mobile-specific
 * behaviour could diverge later - but nothing had diverged, so every fix had to be
 * made twice with nothing enforcing it. The seam survives without the duplication:
 * mobile-specific storage (iCloud sync, Android scoped storage) goes in the `fs`
 * adapter below, or as an override on the object returned by createFsStateAPI, and
 * desktop stays untouched. This shell also owns the `@tauri-apps/plugin-fs`
 * dependency, which the parent repo cannot resolve (the Tauri shells are not npm
 * workspaces, so the plugin lives only in this shell's node_modules).
 */

import { editorWindows } from '../../web/src/lib/editor-windows.ts';
import { installEditorPeers } from './editor-peers.ts';
import { editorStorage } from './editor-storage.ts';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import {
  BaseDirectory,
  exists,
  mkdir,
  readTextFile,
  writeTextFile,
  readFile,
  writeFile,
  readDir,
  remove,
} from '@tauri-apps/plugin-fs';
import { createFsStateAPI, type StateFs } from '../../tauri-shared/bridge-overrides/state-fs.ts';
import type { StateDb, WebStateAPI } from '../../web/src/bridge/state.ts';


// Paths are relative to $APPDATA/Lolly. readDirNames flattens tauri's entry
// objects to names, which is all the shared logic reads.
const appDataFs: StateFs = {
  exists: (path) => exists(path, { baseDir: BaseDirectory.AppData }),
  mkdirRecursive: (path) => mkdir(path, { baseDir: BaseDirectory.AppData, recursive: true }),
  readTextFile: (path) => readTextFile(path, { baseDir: BaseDirectory.AppData }),
  writeTextFile: (path, text) => writeTextFile(path, text, { baseDir: BaseDirectory.AppData }),
  // Native temp-file, sync, rename: a crash mid-save keeps the previous document.
  writeDocumentAtomic: (path, text) => invoke<void>('write_document_atomic', { path, contents: text }),
  readDirNames: async (path) =>
    (await readDir(path, { baseDir: BaseDirectory.AppData })).map((entry) => entry.name),
  remove: (path) => remove(path, { baseDir: BaseDirectory.AppData }),
  // Session pictures, once each by the hash of their bytes (plan 373).
  readFile: (path) => readFile(path, { baseDir: BaseDirectory.AppData }),
  writeFile: (path, bytes) => writeFile(path, bytes, { baseDir: BaseDirectory.AppData }),
};

// createStateAPI signature matches the web shell (db param ignored - not needed here).
export function createStateAPI(_db: StateDb): WebStateAPI {
  installEditorPeers();
  const state = createFsStateAPI(appDataFs);
  return editorWindows ? editorStorage(state, editorWindows) : state;
}

// ── Instance-pack store backend (plans/132 wave 3) ────────────────────────────
// The pack store rides the SAME app-data filesystem as the state above: iOS
// purges WKWebView site data under storage pressure, so a loaded brand pack
// must not live only in IndexedDB (a purged device silently lost the brand
// until the .lolly was re-opened). Installed at module init - this override is
// on the bridge boot path, ahead of initInstanceBase()'s initPackStore(),
// which also migrates any legacy IndexedDB copy across once.
import { setPackStoreBackend } from '../../web/src/lib/pack-store.ts';
import { createFsPackDb, type PackFs } from '../../tauri-shared/bridge-overrides/pack-store-fs.ts';

const packFs: PackFs = {
  exists: (path) => exists(path, { baseDir: BaseDirectory.AppData }),
  mkdirRecursive: (path) => mkdir(path, { baseDir: BaseDirectory.AppData, recursive: true }),
  readFile: (path) => readFile(path, { baseDir: BaseDirectory.AppData }),
  writeFile: (path, bytes) => writeFile(path, bytes, { baseDir: BaseDirectory.AppData }),
  readTextFile: (path) => readTextFile(path, { baseDir: BaseDirectory.AppData }),
  writeTextFile: (path, text) => writeTextFile(path, text, { baseDir: BaseDirectory.AppData }),
  readDirNames: async (path) =>
    (await readDir(path, { baseDir: BaseDirectory.AppData })).map((entry) => entry.name),
  removeFile: (path) => remove(path, { baseDir: BaseDirectory.AppData }),
  removeDirRecursive: (path) => remove(path, { baseDir: BaseDirectory.AppData, recursive: true }),
};
setPackStoreBackend(createFsPackDb(packFs));

// Fold signal for the layout module (plan 345, P4). This module is on the bridge
// boot path, so it is where the helper starts; see fold.ts for the contract.
import { startFoldSignal } from './fold.ts';
import { registerDeviceDataClearer } from '../../web/src/lib/device-data-clearers.ts';

startFoldSignal({ invoke: (command) => invoke(command), listen: (event, handler) => listen(event, handler) });

// Wipe pinned widget cards, synced schedules and sticker files when the user runs
// "Clear all my data", then refresh Android home-screen surfaces if present.
registerDeviceDataClearer('mobile-surfaces', async () => {
  await invoke('mobile_surfaces_clear_all');
  const bridge = (globalThis as { LollySurfaces?: { refreshSurfaces?: () => void } }).LollySurfaces;
  bridge?.refreshSurfaces?.();
});

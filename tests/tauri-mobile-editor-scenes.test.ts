// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const root = new URL('../shells/tauri-mobile/src-tauri/', import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, root), 'utf8');

test('iOS accepts additional editor scenes without replacing the output display', () => {
  const plist = read('Info.ios.plist');
  assert.match(plist, /<key>UIApplicationSupportsMultipleScenes<\/key>\s*<true\s*\/>/);
  assert.match(plist, /UIWindowSceneSessionRoleApplication[\s\S]*?<string>TaoSceneDelegate<\/string>/);
  assert.match(plist, /UIWindowSceneSessionRoleExternalDisplayNonInteractive[\s\S]*?<string>LollyOutputSceneDelegate<\/string>/);
  assert.match(read('src/lib.rs'), /RunEvent::SceneRequested\s*\{\s*scene,\s*\.\.\s*\}[\s\S]*?editor_scene::connect\(app, scene\)/);
  const editor = read('src/editor_scene.rs');
  assert.match(editor, /UIWindowSceneSessionRoleApplication[\s\S]*?session\.role\(\) != application/);
  assert.match(editor, /!window_scene\.windows\(\)\.is_empty\(\)/);
  assert.match(editor, /app\.get_webview_window\(&label\)\.is_some\(\)/);
});

test('only main starts automatically and native editor windows retain the mobile bridge', () => {
  const { app } = JSON.parse(read('tauri.conf.json'));
  assert.deepEqual(app.windows.filter((w: { create?: boolean }) => w.create !== false)
    .map((w: { label: string }) => w.label), ['main']);
  const editor = read('src/editor_scene.rs');
  assert.match(editor, /session\.persistentIdentifier\(\)/);
  assert.match(editor, /"ios-editor-\{\}"/);
  assert.deepEqual(JSON.parse(read('capabilities/default.json')).windows, ['main', 'ios-editor-*']);
  assert.match(editor, /WebviewWindowBuilder::from_config\(app, &config\)\?\s*\.on_web_resource_request\(crate::embedded_assets::correct\)/);
});

test('each iOS editor owns its glass controls and reserves the edge UIKit chooses', () => {
  const glass = read('gen/apple/Sources/lolly-mobile/LiquidGlassTabs.swift');
  assert.match(glass, /weak var webView: WKWebView\?/);
  assert.match(glass, /objc_getAssociatedObject\(webView, &glassCoordinatorKey\)/);
  assert.match(glass, /objc_setAssociatedObject\(webView, &glassCoordinatorKey, created,/);
  assert.doesNotMatch(glass, /globalCoordinator/);
  assert.match(glass, /viewDidLayoutSubviews\(\)[\s\S]*?onLayout\?\(\)/);
  assert.match(glass, /webView\.convert\(items\[index\]\.accessibilityFrame, from: window\.screen\.coordinateSpace\)/);
  assert.ok(glass.includes('return target(controls[index])'));
  assert.doesNotMatch(glass, /rail\.height \/ CGFloat\(count\)/);
  assert.ok(glass.includes('root.dataset.projectsDropRect = rect'));
  assert.ok(glass.includes("root.removeAttribute('data-projects-drop-rect')"));
  assert.match(glass, /controller\.contentLayoutGuide\.layoutFrame, to: webView/);
  const tokens = read('../../web/src/styles/tokens.css');
  const inspector = read('../../web/src/styles/parts/design-inspector.css');
  for (const edge of ['left', 'right']) {
    assert.ok(glass.includes(`'--safe-${edge}-fb'`));
    assert.ok(tokens.includes(`var(--safe-${edge}-fb, 0px)`));
    assert.ok(tokens.includes(`--sheet-${edge}: calc(var(--vv-${edge}, 0px) + var(--safe-${edge}))`));
    // Keep the surface itself, including its grip, clear of the native rail.
    for (const selector of ['.fc-insp.is-compact-sheet', '.design-phone-panel', '.dpp-sheet-grip']) {
      const rule = inspector.split(`${selector} {`).slice(1)
        .map(block => block.split('}')[0]).find(block => block?.includes('position: fixed')) ?? '';
      assert.ok(rule.includes(`${edge}: var(--sheet-${edge})`), `${selector} clears the ${edge} rail`);
      assert.ok(!rule.includes(`padding-${edge}: var(--safe-${edge})`), `${selector} counts the rail once`);
    }
  }
});

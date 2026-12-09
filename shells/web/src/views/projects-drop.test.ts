// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://instance.test/#/p' });
Object.assign(globalThis, { window: dom.window, document: dom.window.document, location: dom.window.location, Element: dom.window.Element, AbortController: dom.window.AbortController });
const { projectsDropDoor, projectsDropHooks, sharedDropTarget, wireFolderTileFileDrops } = await import('./projects-drop.ts');
const { installDropHold, releaseEarlyDrops, viewLoading, viewReady } = await import('../lib/drop-early.ts');

test('the shared project and folder come from the address', () => {
  assert.deepEqual(sharedDropTarget('#/p?team=prj_1'), { projectId: 'prj_1', folderId: null });
  assert.deepEqual(sharedDropTarget('#/p?team=prj_1&folder=fld_2'), { projectId: 'prj_1', folderId: 'fld_2' });
  assert.deepEqual(sharedDropTarget('#/p?team=prj_1&tab=files'), { projectId: 'prj_1', folderId: null });
  assert.equal(sharedDropTarget('#/p?team=prj_1&tab=people'), null, 'not on the People tab');
  assert.equal(sharedDropTarget('#/p'), null);
  assert.equal(sharedDropTarget('#/p/fld_local'), null);
  assert.equal(sharedDropTarget('#/tool/design?team=prj_1'), null);
});

test('at the top of Projects, and for .lolly files, the chooser still runs', async () => {
  const hooks = projectsDropHooks({
    host: {} as never, folderTarget: () => null, addToFolder: async () => {}, refresh: async () => {}, mounted: () => true,
  });
  dom.window.location.hash = '#/p';
  assert.equal(await hooks.direct!([new dom.window.File(['x'], 'a.png') as unknown as File]), false);
  assert.equal(hooks.hint!(), '', 'the usual hint');
  const inFolder = projectsDropHooks({
    host: {} as never, folderTarget: () => 'fld_1', addToFolder: async () => {}, refresh: async () => {}, mounted: () => true,
  });
  assert.equal(await inFolder.direct!([new dom.window.File(['x'], 'pack.lolly') as unknown as File]), false);
  assert.equal(inFolder.hint!(), 'Drop to add to this folder');
});

test('the drop door holds a file dropped once Projects has mounted, until the router listens', async () => {
  const uninstall = installDropHold({ tell: () => {}, unclaimed: () => {} });
  try {
    const view = document.createElement('main');
    document.body.append(view);
    viewLoading('projects');
    projectsDropDoor(view, {
      host: {} as never, folderTarget: () => null, addToFolder: async () => {}, refresh: async () => {}, mounted: () => true,
    });
    viewReady('projects'); // the mount has settled; the router is still loading
    const notes = new dom.window.File(['x'], 'notes.txt') as unknown as File;
    const event = new dom.window.Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'], files: [notes] } });
    view.dispatchEvent(event);
    assert.equal(event.defaultPrevented, true, 'the browser does not open the file');
    const routed: File[][] = [];
    view.addEventListener('dragover', e => e.preventDefault());
    view.addEventListener('drop', e => { e.preventDefault(); routed.push([...(e as DragEvent).dataTransfer!.files]); });
    releaseEarlyDrops(view); // what the router does once it listens
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.deepEqual(routed, [[notes]], 'kept for the router');
  } finally { uninstall(); }
});

test('wireFolderTileFileDrops highlights folder tiles on external file drag and passes .lolly files through', () => {
  const root = document.createElement('div');
  root.innerHTML = `<div class="folder-tile" data-kind="folder" data-ref="fld_alpha"></div>`;
  const tile = root.querySelector<HTMLElement>('.folder-tile')!;
  const ac = wireFolderTileFileDrops(root, {
    host: {} as never, folderTarget: () => null, addToFolder: async () => {}, refresh: async () => {}, mounted: () => true,
  });
  try {
    const over = new dom.window.Event('dragover', { bubbles: true, cancelable: true });
    Object.defineProperty(over, 'dataTransfer', { value: { types: ['Files'], dropEffect: 'none' } });
    tile.dispatchEvent(over);
    assert.equal(over.defaultPrevented, true);
    assert.equal(tile.classList.contains('is-drop'), true);

    const leave = new dom.window.Event('dragleave', { bubbles: true });
    Object.defineProperty(leave, 'relatedTarget', { value: root });
    tile.dispatchEvent(leave);
    assert.equal(tile.classList.contains('is-drop'), false);

    // A .lolly pack is NOT intercepted by the folder upload handler so attachDropRouter handles it.
    const lollyFile = new dom.window.File(['x'], 'deck.lolly') as unknown as File;
    const dropLolly = new dom.window.Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(dropLolly, 'dataTransfer', { value: { types: ['Files'], files: [lollyFile] } });
    tile.dispatchEvent(dropLolly);
    assert.equal(dropLolly.defaultPrevented, false);
  } finally {
    ac.abort();
  }
});

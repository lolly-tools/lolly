// SPDX-License-Identifier: MPL-2.0
/**
 * Unit tests for the interactive gallery launcher controller, 2x2 group card,
 * spring-loaded folder popover, pointer drag/dwell grouping, keyboard shortcuts,
 * and spatial Carry Mode (`shells/web/src/views/gallery-launcher.ts`).
 *
 * Run directly:  node --test shells/web/src/views/gallery-launcher.test.ts
 */

import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { JSDOM } from 'jsdom';
import type { Profile, ToolLauncherLayoutV1 } from '@lolly-tools/core/host-v1';
import { createLauncherGroup, type LauncherProfileHost } from '../lib/launcher-store.ts';
import { createGalleryLauncher } from './gallery-launcher.ts';

interface TileFixture {
  ref: string;
  name: string;
  thumb?: string;
}

const DEFAULT_TILES: readonly TileFixture[] = [
  { ref: 'qr-code', name: 'QR Code', thumb: 'data:image/png;base64,AAA' },
  { ref: 'chart-creator', name: 'Chart Creator', thumb: 'data:image/png;base64,BBB' },
  { ref: 'street-map', name: 'Street Map' },
  { ref: 'view:verify', name: 'Verify & Inspect' },
  { ref: 'social-card', name: 'Social Card', thumb: 'data:image/png;base64,CCC' },
];

function setupDom(
  t: TestContext,
  tiles: readonly TileFixture[] = DEFAULT_TILES,
  initialLayout?: ToolLauncherLayoutV1,
  extra: Partial<Parameters<typeof createGalleryLauncher>[0]> = {},
) {
  const html =
    '<!doctype html><html><body><div id="gallery-masonry" class="tool-masonry" data-launcher-cols="2"></div></body></html>';
  const dom = new JSDOM(html, { url: 'http://localhost/' });
  const win = dom.window;
  Object.assign(globalThis, {
    window: win,
    document: win.document,
    Element: win.Element,
    HTMLElement: win.HTMLElement,
    HTMLInputElement: win.HTMLInputElement,
    MouseEvent: win.MouseEvent,
    KeyboardEvent: win.KeyboardEvent,
    CustomEvent: win.CustomEvent,
  });

  const gridEl = win.document.querySelector<HTMLElement>('#gallery-masonry')!;
  const originalNodes = new Map<string, HTMLElement>();

  for (const item of tiles) {
    const art = win.document.createElement('article');
    art.className = 'gtile';
    art.dataset.launcherRef = item.ref;
    art.dataset.selectRef = item.ref;
    const visual = item.thumb
      ? `<div class="gcar" data-tool="${item.ref}"><ol class="gcar-track"><li class="gcar-slide"><img class="gcar-img" src="${item.thumb}" alt=""></li></ol></div>`
      : `<span class="tool-card-icon"><svg id="svg-${item.ref}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/></svg></span>`;
    art.innerHTML =
      visual +
      `<div class="gtile-body"><div class="gtile-cap"><a class="gtile-name" href="#/tool/${item.ref}">${item.name}</a></div></div>`;
    gridEl.append(art);
    originalNodes.set(item.ref, art);
  }

  const profileRecord: Profile = {};
  const host: LauncherProfileHost = {
    profile: {
      async get() {
        return profileRecord;
      },
      async set(p) {
        Object.assign(profileRecord, p);
      },
    },
  };

  const launcher = createGalleryLauncher({
    gridEl,
    host,
    initialLayout,
    timers: { holdMs: 25, groupDwellMs: 25, popoverExitDwellMs: 25 },
    ...extra,
  });

  t.after(() => {
    launcher.destroy();
    win.close();
  });

  function slotSignature(): string[] {
    return [...gridEl.children].map((el) => {
      const h = el as HTMLElement;
      if (h.dataset.launcherGroup) return `group:${h.dataset.launcherGroup}`;
      return `item:${h.dataset.launcherRef ?? ''}`;
    });
  }

  return { win, gridEl, originalNodes, profileRecord, launcher, slotSignature };
}

function mockRect(el: HTMLElement, left: number, top: number, width: number, height: number): void {
  el.getBoundingClientRect = () =>
    ({
      x: left,
      y: top,
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
      toJSON: () => ({}),
    }) as DOMRect;
}

function dispatchPointer(
  win: JSDOM['window'],
  target: EventTarget,
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
  coords: { clientX: number; clientY: number; pointerType?: string; pointerId?: number; button?: number },
): void {
  const ev = new win.MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: coords.clientX,
    clientY: coords.clientY,
    button: coords.button ?? 0,
  });
  Object.defineProperty(ev, 'pointerId', { value: coords.pointerId ?? 1 });
  Object.defineProperty(ev, 'pointerType', { value: coords.pointerType ?? 'mouse' });
  target.dispatchEvent(ev);
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

test('DOM-preserving slot sync reorders tiles in place without unmounting live .gcar carousels and renders 2x2 group card mosaic', (t) => {
  const catalog = DEFAULT_TILES.map((x) => x.ref);
  const grouped = createLauncherGroup(undefined, catalog, 'street-map', 'qr-code', {
    id: 'g-pub',
    name: 'Publishing',
    now: '2026-12-08T12:00:00.000Z',
  });
  const env = setupDom(t, DEFAULT_TILES, grouped);

  // Live .gcar node on chart-creator is the exact original element instance.
  const chartTile = env.originalNodes.get('chart-creator')!;
  const chartCarBefore = chartTile.querySelector('.gcar');
  assert.ok(chartCarBefore);

  assert.deepEqual(env.slotSignature(), [
    'group:g-pub',
    'item:chart-creator',
    'item:view:verify',
    'item:social-card',
  ]);

  const groupCard = env.gridEl.querySelector<HTMLElement>('.gtile.gtile--group[data-launcher-group="g-pub"]')!;
  assert.ok(groupCard, 'renders .gtile--group card');
  assert.equal(groupCard.querySelector('.launcher-group-title')?.textContent, 'Publishing');
  assert.equal(groupCard.querySelector('.launcher-group-count')?.textContent, '2');

  const cells = [...groupCard.querySelectorAll<HTMLElement>('.launcher-group-mosaic .launcher-group-cell')];
  assert.equal(cells.length, 4, 'renders 2x2 mosaic');
  assert.ok(cells[0]?.querySelector('img.launcher-group-thumb'), 'first cell clones thumbnail');
  assert.ok(cells[1]?.querySelector('svg'), 'second cell clones inline SVG icon');
  assert.equal(cells[1]?.querySelector('[id]'), null, 'cloned SVG strips duplicate id attributes');
  assert.ok(cells[2]?.classList.contains('launcher-group-cell--empty'));
  assert.ok(cells[3]?.classList.contains('launcher-group-cell--empty'));

  // Reordering keeps exact DOM element identity on every tile.
  env.launcher.setLayout({
    order: [
      { kind: 'item', ref: 'social-card' },
      { kind: 'group', id: 'g-pub' },
      { kind: 'item', ref: 'chart-creator' },
      { kind: 'item', ref: 'view:verify' },
    ],
    groups: grouped.groups,
  });
  assert.deepEqual(env.slotSignature(), [
    'item:social-card',
    'group:g-pub',
    'item:chart-creator',
    'item:view:verify',
  ]);
  assert.equal(env.gridEl.children[2], chartTile);
  assert.equal(chartTile.querySelector('.gcar'), chartCarBefore);
});

test('folder popover opens, renames on Enter/blur, restores focus on Escape, and expands original tiles on Ungroup', (t) => {
  const catalog = DEFAULT_TILES.map((x) => x.ref);
  const grouped = createLauncherGroup(undefined, catalog, 'chart-creator', 'qr-code', {
    id: 'g-pair',
    name: 'Starter',
    now: 't0',
  });
  const env = setupDom(t, DEFAULT_TILES, grouped);

  const groupCard = env.gridEl.querySelector<HTMLElement>('[data-launcher-group="g-pair"]')!;
  groupCard.click();

  assert.equal(env.launcher.getOpenGroupId(), 'g-pair');
  const popover = env.win.document.querySelector<HTMLElement>('.launcher-folder-popover')!;
  assert.ok(popover);
  assert.equal(groupCard.getAttribute('aria-expanded'), 'true');

  // Real member tile nodes live inside the popover grid while open.
  const popTiles = [...popover.querySelectorAll<HTMLElement>('.launcher-folder-grid [data-launcher-ref]')];
  assert.deepEqual(popTiles.map((el) => el.dataset.launcherRef), ['qr-code', 'chart-creator']);
  assert.equal(popTiles[0], env.originalNodes.get('qr-code'));
  assert.equal(popTiles[1], env.originalNodes.get('chart-creator'));

  // Rename via Enter key.
  const input = popover.querySelector<HTMLInputElement>('.launcher-folder-title-input')!;
  input.focus();
  input.value = 'Brand Makers';
  input.dispatchEvent(new env.win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  assert.equal(env.launcher.getLayout().groups[0]?.name, 'Brand Makers');
  assert.equal(groupCard.querySelector('.launcher-group-title')?.textContent, 'Brand Makers');

  // Escape closes popover and restores focus cleanly to the group card.
  popover.dispatchEvent(new env.win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  assert.equal(env.launcher.getOpenGroupId(), null);
  assert.equal(env.win.document.querySelector('.launcher-folder-popover'), null);
  assert.equal(env.win.document.activeElement, groupCard);
  assert.equal(groupCard.getAttribute('aria-expanded'), 'false');

  // Reopen and click Ungroup: expands original DOM tiles back into main grid at group's slot.
  groupCard.click();
  const reopened = env.win.document.querySelector<HTMLElement>('.launcher-folder-popover')!;
  const ungroupBtn = reopened.querySelector<HTMLButtonElement>('[data-launcher-ungroup]')!;
  ungroupBtn.click();

  assert.equal(env.launcher.getOpenGroupId(), null);
  assert.equal(env.launcher.getLayout().groups.length, 0);
  assert.deepEqual(env.slotSignature(), [
    'item:qr-code',
    'item:chart-creator',
    'item:street-map',
    'item:view:verify',
    'item:social-card',
  ]);
  assert.equal(env.gridEl.children[0], env.originalNodes.get('qr-code'));
  assert.equal(env.gridEl.children[1], env.originalNodes.get('chart-creator'));
});

test('keyboard Alt+Shift+Arrow reorders instantly across columns and rows while preserving focus', (t) => {
  const env = setupDom(t);
  const firstTile = env.originalNodes.get('qr-code')!;
  const link = firstTile.querySelector<HTMLElement>('a.gtile-name')!;
  link.focus();

  // Alt+Shift+ArrowRight moves qr-code from index 0 to index 1.
  link.dispatchEvent(
    new env.win.KeyboardEvent('keydown', {
      key: 'ArrowRight',
      altKey: true,
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    }),
  );
  assert.deepEqual(env.slotSignature(), [
    'item:chart-creator',
    'item:qr-code',
    'item:street-map',
    'item:view:verify',
    'item:social-card',
  ]);
  assert.equal(env.win.document.activeElement, link);

  // data-launcher-cols="2": Alt+Shift+ArrowDown moves qr-code by +2 columns (index 1 -> index 3).
  link.dispatchEvent(
    new env.win.KeyboardEvent('keydown', {
      key: 'ArrowDown',
      altKey: true,
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    }),
  );
  assert.deepEqual(env.slotSignature(), [
    'item:chart-creator',
    'item:street-map',
    'item:view:verify',
    'item:qr-code',
    'item:social-card',
  ]);
  assert.equal(env.win.document.activeElement, link);
});

test('Carry Mode supports move, drop, Escape/B cancel rollback, and G/X group with neighbor', (t) => {
  const env = setupDom(t);

  // Start Carry Mode via Gamepad Y on 'qr-code'.
  assert.equal(env.launcher.handleGamepadButton('Y', 'qr-code'), true);
  assert.equal(env.launcher.isCarrying(), true);
  assert.equal(env.launcher.getCarriedRef(), 'qr-code');

  const hud = env.win.document.querySelector<HTMLElement>('.launcher-carry-hud');
  assert.ok(hud, 'mounts compact bottom Carry HUD bar');
  assert.match(hud.textContent ?? '', /Carry: QR Code/);

  // Move right twice with D-Pad, then press B (Cancel) -> rolls back to original order!
  env.launcher.handleGamepadButton('DPadRight');
  env.launcher.handleGamepadButton('DPadRight');
  assert.equal(env.slotSignature()[2], 'item:qr-code');

  env.launcher.handleGamepadButton('B');
  assert.equal(env.launcher.isCarrying(), false);
  assert.equal(env.win.document.querySelector('.launcher-carry-hud'), null);
  assert.deepEqual(env.slotSignature(), [
    'item:qr-code',
    'item:chart-creator',
    'item:street-map',
    'item:view:verify',
    'item:social-card',
  ]);

  // Enter Carry Mode via startCarryMode, move right once with ArrowRight, drop with Enter.
  assert.equal(env.launcher.startCarryMode('qr-code'), true);
  env.win.document.dispatchEvent(
    new env.win.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
  );
  env.win.document.dispatchEvent(
    new env.win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
  );
  assert.equal(env.launcher.isCarrying(), false);
  assert.equal(env.slotSignature()[1], 'item:qr-code');

  // Re-enter Carry Mode on 'qr-code' (index 1) and press 'G' to group with neighbor ('street-map' at index 2).
  env.launcher.startCarryMode('qr-code');
  env.win.document.dispatchEvent(
    new env.win.KeyboardEvent('keydown', { key: 'g', bubbles: true, cancelable: true }),
  );
  assert.equal(env.launcher.isCarrying(), false);
  assert.equal(env.launcher.getLayout().groups.length, 1);
  assert.ok(env.launcher.getOpenGroupId(), 'opens newly created group popover');
  assert.equal(
    env.win.document.activeElement,
    env.win.document.querySelector('.launcher-folder-title-input'),
    'focuses folder title input ready to edit',
  );
});

test('a lifted card holds previews once through the drag and releases them on every exit', (t) => {
  const events: string[] = [];
  const env = setupDom(t, DEFAULT_TILES, undefined, {
    holdPreviews: () => {
      events.push('hold');
      return () => { events.push('resume'); };
    },
  });
  const tile = env.originalNodes.get('qr-code')!;
  mockRect(tile, 0, 0, 100, 100);
  const doc = env.win.document;
  const down = () => dispatchPointer(env.win, tile, 'pointerdown', { clientX: 50, clientY: 50 });
  const point = { clientX: 75, clientY: 50 };
  down();
  dispatchPointer(env.win, doc, 'pointerup', point);
  assert.deepEqual(events, [], 'an ordinary click leaves previews alone');
  for (const exit of ['pointerup', 'pointercancel', 'Escape', 'destroy'] as const) {
    down();
    dispatchPointer(env.win, doc, 'pointermove', point);
    dispatchPointer(env.win, doc, 'pointermove', point);
    assert.deepEqual(events, ['hold']);
    if (exit === 'destroy') env.launcher.destroy();
    else if (exit === 'Escape') doc.dispatchEvent(new env.win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    else dispatchPointer(env.win, doc, exit, point);
    assert.deepEqual(events.splice(0), ['hold', 'resume'], exit);
  }
});

test('pointer drag reorders on outer 28% edge, groups on 380ms center-44% dwell, and unfiles on 420ms drag outside popover', async (t) => {
  const env = setupDom(t);
  const tiles = () => [...env.gridEl.children] as HTMLElement[];

  // Assign deterministic 100x100 horizontal rects: [0..100], [110..210], [220..320]...
  const assignGridRects = (): void => {
    tiles().forEach((el, idx) => {
      mockRect(el, idx * 110, 0, 100, 100);
    });
  };
  assignGridRects();

  // 1. Mouse drag 'qr-code' (0..100) across outer right 28% edge of 'chart-creator' (110..210 -> x=200, relX=0.90).
  const qrTile = env.originalNodes.get('qr-code')!;
  dispatchPointer(env.win, qrTile, 'pointerdown', { clientX: 50, clientY: 50 });
  dispatchPointer(env.win, env.win.document, 'pointermove', { clientX: 200, clientY: 50 });
  dispatchPointer(env.win, env.win.document, 'pointerup', { clientX: 200, clientY: 50 });

  assert.equal(env.slotSignature()[0], 'item:chart-creator');
  assert.equal(env.slotSignature()[1], 'item:qr-code');

  // 2. Center-44% dwell on 'street-map' (now index 2 -> left=220..320, center x=270, relX=0.50) creates group.
  assignGridRects();
  dispatchPointer(env.win, qrTile, 'pointerdown', { clientX: 160, clientY: 50 });
  dispatchPointer(env.win, env.win.document, 'pointermove', { clientX: 270, clientY: 50 });
  await wait(45);

  const streetTile = env.originalNodes.get('street-map')!;
  assert.ok(streetTile.classList.contains('is-launcher-drop-group'), 'highlights dwell target');

  dispatchPointer(env.win, env.win.document, 'pointerup', { clientX: 270, clientY: 50 });
  assert.equal(env.launcher.getLayout().groups.length, 1);
  assert.ok(env.launcher.getOpenGroupId(), 'opens popover on drop');

  // 3. Dragging a member tile outside the popover bounds for 420ms (configured 25ms in test) closes popover and unfiles the tile.
  const popover = env.win.document.querySelector<HTMLElement>('.launcher-folder-popover')!;
  mockRect(popover, 100, 100, 400, 300);
  // The released drag's click must not open the tool. A new tap can still open one.
  const releasedClick = new env.win.MouseEvent('click', { bubbles: true, cancelable: true });
  qrTile.dispatchEvent(releasedClick);
  assert.equal(releasedClick.defaultPrevented, true);
  dispatchPointer(env.win, qrTile, 'pointerdown', { clientX: 200, clientY: 200 });
  dispatchPointer(env.win, env.win.document, 'pointermove', { clientX: 20, clientY: 20 });
  await wait(45);
  dispatchPointer(env.win, env.win.document, 'pointerup', { clientX: 20, clientY: 20 });

  assert.equal(env.launcher.getOpenGroupId(), null, 'popover closed after outside dwell');
  assert.equal(env.launcher.getLayout().groups.length, 0, '2-item folder auto-dissolved when member dragged out');
});

test('a mouse drag past the window edge offers the card as a file, and coming back or Escape leaves the order alone', (t) => {
  const dropped: string[] = [];
  const env = setupDom(t, DEFAULT_TILES, undefined, {
    dragOut: { label: (ref) => (ref === 'street-map' ? null : `Drop to save ${ref}.lolly`), drop: (ref) => dropped.push(ref) },
  });
  const tiles = () => [...env.gridEl.children] as HTMLElement[];
  tiles().forEach((el, idx) => { mockRect(el, idx * 110, 0, 100, 100); });
  const before = env.slotSignature();
  const ghostText = () => env.win.document.querySelector('.launcher-drag-ghost > span:last-child')?.textContent;
  const outside = { clientX: env.win.innerWidth + 60, clientY: 50 };

  const qrTile = env.originalNodes.get('qr-code')!;
  dispatchPointer(env.win, qrTile, 'pointerdown', { clientX: 50, clientY: 50 });
  dispatchPointer(env.win, env.win.document, 'pointermove', { clientX: 200, clientY: 50 });
  assert.notDeepEqual(env.slotSignature(), before, 'inside the window the drag still reorders');
  dispatchPointer(env.win, env.win.document, 'pointermove', outside);
  assert.equal(ghostText(), 'Drop to save qr-code.lolly');
  // Back inside, the card reads as itself again and nothing has been saved.
  dispatchPointer(env.win, env.win.document, 'pointermove', { clientX: 60, clientY: 50 });
  assert.notEqual(ghostText(), 'Drop to save qr-code.lolly');
  dispatchPointer(env.win, env.win.document, 'pointermove', outside);
  dispatchPointer(env.win, env.win.document, 'pointerup', outside);
  assert.deepEqual(dropped, ['qr-code']);
  assert.deepEqual(env.slotSignature(), before, 'a card released outside goes back where it was');

  // Escape out there cancels: no file, same order.
  dispatchPointer(env.win, qrTile, 'pointerdown', { clientX: 50, clientY: 50 });
  dispatchPointer(env.win, env.win.document, 'pointermove', { clientX: 90, clientY: 50 });
  dispatchPointer(env.win, env.win.document, 'pointermove', outside);
  env.win.document.dispatchEvent(new env.win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  dispatchPointer(env.win, env.win.document, 'pointerup', outside);
  assert.deepEqual(dropped, ['qr-code']);
  assert.deepEqual(env.slotSignature(), before);

  // A card with no file to give, and a touch drag, behave as before.
  const street = env.originalNodes.get('street-map')!;
  dispatchPointer(env.win, street, 'pointerdown', { clientX: 250, clientY: 50 });
  dispatchPointer(env.win, env.win.document, 'pointermove', { clientX: 280, clientY: 50 });
  dispatchPointer(env.win, env.win.document, 'pointermove', outside);
  assert.equal(ghostText(), 'Street Map');
  dispatchPointer(env.win, env.win.document, 'pointerup', outside);
  assert.deepEqual(dropped, ['qr-code']);
});

test('buildLauncherMenuItems and handleMenuAction cover item and folder context menu actions', (t) => {
  const env = setupDom(t);
  const itemMenu = env.launcher.buildLauncherMenuItems('qr-code');
  assert.ok(itemMenu.some((m) => m.id === 'launcher:carry'));
  assert.ok(itemMenu.some((m) => m.id === 'launcher:group-neighbor'));

  // Group via menu action.
  assert.equal(env.launcher.handleMenuAction('launcher:group-neighbor', 'qr-code'), true);
  const grpId = env.launcher.getLayout().groups[0]?.id;
  assert.ok(grpId);
  env.launcher.closeGroup();

  // Move 'social-card' into that folder via menu action.
  const socialMenu = env.launcher.buildLauncherMenuItems('social-card');
  assert.ok(socialMenu.some((m) => m.id === `launcher:move-to-group:${grpId}`));
  assert.equal(env.launcher.handleMenuAction(`launcher:move-to-group:${grpId}`, 'social-card'), true);
  assert.equal(env.launcher.getLayout().groups[0]?.items.includes('social-card'), true);

  // Group card menu offers rename, move, and ungroup.
  const grpMenu = env.launcher.buildLauncherMenuItems(`group:${grpId}`);
  assert.deepEqual(
    grpMenu.map((m) => m.id),
    ['launcher:rename-group', 'launcher:carry', 'launcher:ungroup'],
  );
  assert.equal(env.launcher.handleMenuAction('launcher:ungroup', `group:${grpId}`), true);
  assert.equal(env.launcher.getLayout().groups.length, 0);
});

test('touch hold-drag respects scroll slop before hold timer, G key groups focused tile, and blur/backdrop save and close', async (t) => {
  const env = setupDom(t);
  const tiles = () => [...env.gridEl.children] as HTMLElement[];
  tiles().forEach((el, idx) => {
    mockRect(el, idx * 110, 0, 100, 100);
  });

  const qrTile = env.originalNodes.get('qr-code')!;

  // 1. Touch swipe BEFORE hold timer fires cancels lift so scrolling works normally.
  dispatchPointer(env.win, qrTile, 'pointerdown', {
    clientX: 50,
    clientY: 50,
    pointerType: 'touch',
  });
  dispatchPointer(env.win, env.win.document, 'pointermove', {
    clientX: 50,
    clientY: 85,
    pointerType: 'touch',
  });
  await wait(40);
  assert.equal(env.win.document.querySelector('.launcher-drag-ghost'), null);
  dispatchPointer(env.win, env.win.document, 'pointerup', {
    clientX: 50,
    clientY: 85,
    pointerType: 'touch',
  });

  // 2. Touch press-and-hold past holdMs lifts tile and reorders onto neighbor.
  dispatchPointer(env.win, qrTile, 'pointerdown', {
    clientX: 50,
    clientY: 50,
    pointerType: 'touch',
  });
  dispatchPointer(env.win, env.win.document, 'pointermove', {
    clientX: 60, clientY: 50, pointerType: 'touch',
  });
  await wait(40);
  assert.ok(env.win.document.querySelector('.launcher-drag-ghost'), 'touch hold lifts drag ghost');
  dispatchPointer(env.win, env.win.document, 'pointermove', {
    clientX: 205,
    clientY: 50,
    pointerType: 'touch',
  });
  dispatchPointer(env.win, env.win.document, 'pointerup', {
    clientX: 205,
    clientY: 50,
    pointerType: 'touch',
  });
  assert.equal(env.slotSignature()[1], 'item:qr-code');

  // 3. Pressing 'G' while focused on a loose tile groups with neighbor and opens popover.
  const link = qrTile.querySelector<HTMLElement>('a.gtile-name')!;
  link.focus();
  link.dispatchEvent(new env.win.KeyboardEvent('keydown', { key: 'G', bubbles: true, cancelable: true }));
  const groupId = env.launcher.getOpenGroupId();
  assert.ok(groupId);

  // 4. Blur saves modified title, and backdrop click closes popover and restores focus to group card.
  const input = env.win.document.querySelector<HTMLInputElement>('.launcher-folder-title-input')!;
  input.value = 'Quick Tools';
  input.dispatchEvent(new env.win.Event('blur'));
  assert.equal(env.launcher.getLayout().groups[0]?.name, 'Quick Tools');

  const backdrop = env.win.document.querySelector<HTMLElement>('.launcher-folder-backdrop')!;
  backdrop.dispatchEvent(new env.win.MouseEvent('click', { bubbles: true, cancelable: true }));
  assert.equal(env.launcher.getOpenGroupId(), null);
  assert.equal(
    env.win.document.activeElement,
    env.gridEl.querySelector(`[data-launcher-group="${groupId}"]`),
  );
});

test('groupItems groups a multi-selection in order, skips .tile-check checkmark SVGs, and updates 2x2 mosaic previews when lazy cover art loads', (t) => {
  const env = setupDom(t, [
    { ref: 'qr-code', name: 'QR Code' },
    { ref: 'street-map', name: 'Street Map' },
    { ref: 'view:verify', name: 'Verify & Inspect' },
    { ref: 'social-card', name: 'Social Card', thumb: 'data:image/png;base64,CCC' },
  ]);

  // Prepend `.tile-check` selection circles with checkmark `<svg>` first in DOM order, matching real gallery cards,
  // and give qr-code a lazy `<img class="gcar-img">` with no `src` yet.
  const qrTile = env.originalNodes.get('qr-code')!;
  qrTile.innerHTML =
    `<button type="button" class="tile-check"><svg class="check-svg" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg></button>` +
    `<div class="gcar" data-tool="qr-code"><ol class="gcar-track"><li class="gcar-slide"><img class="gcar-img" alt=""></li></ol></div>` +
    `<div class="gtile-body"><div class="gtile-cap"><span class="tool-card-icon"><svg class="real-tool-svg" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18"/></svg></span><a class="gtile-name" href="#/tool/qr-code">QR Code</a></div></div>`;

  const verifyTile = env.originalNodes.get('view:verify')!;
  verifyTile.insertAdjacentHTML(
    'afterbegin',
    `<button type="button" class="tile-check"><svg class="check-svg" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg></button>`,
  );

  // Multi-select group 3 items (`qr-code`, `view:verify`, `social-card`).
  const createdId = env.launcher.groupItems(['qr-code', 'view:verify', 'social-card'], {
    name: 'My Toolkit',
    open: true,
    editName: true,
  });
  assert.ok(createdId, 'creates group from multi-selection');
  assert.equal(env.launcher.getOpenGroupId(), createdId);
  assert.deepEqual(env.launcher.getLayout().groups[0]?.items, ['qr-code', 'view:verify', 'social-card']);

  const groupCard = env.gridEl.querySelector<HTMLElement>(`[data-launcher-group="${createdId}"]`)!;
  const cellsBefore = [...groupCard.querySelectorAll<HTMLElement>('.launcher-group-mosaic .launcher-group-cell')];
  assert.equal(cellsBefore[0]?.querySelector('svg.check-svg'), null, 'never clones .tile-check checkmark SVG');
  assert.ok(cellsBefore[0]?.querySelector('svg.real-tool-svg'), 'uses real tool icon before lazy cover arrives');
  assert.equal(cellsBefore[1]?.querySelector('svg.check-svg'), null, 'utility view cell ignores .tile-check checkmark SVG');
  assert.ok(cellsBefore[2]?.querySelector('img.launcher-group-thumb'), 'third cell shows decoded cover');

  // Now simulate lazy cover image loading on the grouped `qr-code` tile.
  const lazyImg = qrTile.querySelector<HTMLImageElement>('img.gcar-img')!;
  lazyImg.setAttribute('src', 'data:image/png;base64,LAZYCOVER');
  lazyImg.dispatchEvent(new env.win.Event('load'));

  const cellsAfter = [...groupCard.querySelectorAll<HTMLElement>('.launcher-group-mosaic .launcher-group-cell')];
  assert.equal(
    cellsAfter[0]?.querySelector<HTMLImageElement>('img.launcher-group-thumb')?.getAttribute('src'),
    'data:image/png;base64,LAZYCOVER',
    'group mosaic refreshes live as soon as grouped tool cover finishes loading',
  );
});

test('a multi-drag carries one preview and groups every selected tool on drop', t => {
  const refs = ['qr-code', 'chart-creator'];
  const env = setupDom(t, DEFAULT_TILES, undefined, {
    getSelectedRefs: () => new Set(refs),
    dragOut: { label: () => assert.fail('multi-drag must not offer a single file'), drop: () => assert.fail('unexpected file export') },
  });
  [...env.gridEl.children].forEach((el, i) => { mockRect(el as HTMLElement, i * 110, 0, 100, 100); });
  const tile = env.originalNodes.get(refs[0]!)!;
  dispatchPointer(env.win, tile, 'pointerdown', { clientX: 50, clientY: 50 });
  dispatchPointer(env.win, env.win.document, 'pointermove', { clientX: 270, clientY: 50 });
  assert.equal(env.win.document.querySelectorAll('.launcher-drag-ghost').length, 1);
  assert.equal(env.win.document.querySelector('.launcher-drag-count')?.textContent, '2');
  dispatchPointer(env.win, env.win.document, 'pointermove', { clientX: env.win.innerWidth + 60, clientY: 50 });
  dispatchPointer(env.win, env.win.document, 'pointermove', { clientX: 270, clientY: 50 });
  dispatchPointer(env.win, env.win.document, 'pointerup', { clientX: 270, clientY: 50 });
  assert.deepEqual(env.launcher.getLayout().groups[0]?.items, ['street-map', ...refs]);
});

for (const surface of ['tools', 'utilities'] as const) {
  test(`a single card dropped outside its folder immediately rejoins the ${surface} grid`, t => {
    const env = setupDom(t, DEFAULT_TILES, undefined, { surface });
    const members = ['qr-code', 'chart-creator', 'street-map'];
    const id = env.launcher.groupItems(members, { open: true });
    assert.ok(id);
    const panel = env.win.document.querySelector<HTMLElement>('.launcher-folder-popover')!;
    const tile = env.originalNodes.get('qr-code')!;
    mockRect(panel, 200, 100, 400, 320);
    mockRect(tile, 220, 130, 100, 100);
    const other = env.originalNodes.get('social-card')!;
    mockRect(other, 20, 100, 100, 100);
    dispatchPointer(env.win, tile, 'pointerdown', { clientX: 250, clientY: 150 });
    dispatchPointer(env.win, env.win.document, 'pointermove', { clientX: 245, clientY: 165 });
    dispatchPointer(env.win, env.win.document, 'pointerup', { clientX: 30, clientY: 150 });
    assert.equal(env.launcher.getOpenGroupId(), null);
    assert.deepEqual(env.launcher.getLayout().groups[0]?.items, members.slice(1));
    assert.equal(other.previousElementSibling, tile);
  });
}

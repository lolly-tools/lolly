// SPDX-License-Identifier: MPL-2.0
import type { Locator, Page } from 'playwright-core';

/** Enter selection through the checkbox, visible card actions, or the touch menu on cards without a button. */
export async function selectBrowseTile(page: Page, tile: Locator, touch: boolean): Promise<void> {
  await tile.scrollIntoViewIfNeeded();
  if (!touch) {
    await tile.hover();
    await tile.locator('.tile-check, .cat-check').click();
    return;
  }
  const actions = tile.locator('.tile-menu-btn:visible').first();
  const select = page.getByRole('menuitem', { name: 'Select', exact: true });
  if (await actions.count()) {
    await actions.tap();
    await select.tap();
    return;
  }
  const box = await tile.boundingBox();
  if (!box) throw new Error('Cannot hold a tile without a visible box');
  const input = await page.context().newCDPSession(page);
  try {
    await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [
      { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 },
    ] });
    await page.waitForTimeout(600);
  } finally {
    await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await input.detach();
  }
  await select.tap();
}

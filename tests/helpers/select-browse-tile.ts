// SPDX-License-Identifier: MPL-2.0
import type { Locator, Page } from 'playwright-core';

/** Enter selection through the visible desktop checkbox or a real touch hold menu. */
export async function selectBrowseTile(page: Page, tile: Locator, touch: boolean): Promise<void> {
  await tile.scrollIntoViewIfNeeded();
  if (!touch) {
    await tile.hover();
    await tile.locator('.tile-check, .cat-check').click();
    return;
  }
  const box = await tile.boundingBox();
  if (!box) throw new Error('Cannot hold a tile without a visible box');
  const input = await page.context().newCDPSession(page);
  try {
    await input.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [
      { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 },
    ] });
    await page.getByRole('menuitem', { name: 'Select', exact: true }).waitFor({ state: 'visible' });
  } finally {
    await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await input.detach();
  }
  await page.getByRole('menuitem', { name: 'Select', exact: true }).click();
}

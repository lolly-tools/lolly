// SPDX-License-Identifier: MPL-2.0
import type { Page, Locator } from 'playwright-core';

/** Use the search control shown at this viewport, including the header's Spotlight. */
export async function browseSearch(page: Page): Promise<Locator> {
  const inline = page.locator('.gallery-search');
  if (await inline.isVisible()) return inline;
  await page.locator('[data-spotlight-open]:visible').first().click();
  const input = page.locator('.spotlight-input');
  await input.waitFor({ state: 'visible' });
  return input;
}

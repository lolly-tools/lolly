// SPDX-License-Identifier: MPL-2.0
import type { BrowserContext, ConsoleMessage, Page } from 'playwright-core';

export function webGpuTimeout(configured = process.env.LOLLY_WEBGPU_TIMEOUT): number {
  const seconds = Number(configured);
  return Number.isFinite(seconds) && seconds > 30 && seconds <= 2_147_453 ? seconds * 1000 : 30_000;
}

export class RenderTierStartupError extends Error {
  readonly code = 'RENDER_TIER_STARTUP';
  readonly budgetMs: number;
  readonly attempts: number;
  constructor(budgetMs: number, attempts = 1, cause?: unknown) {
    super(`The browser render tier is installed and did not start in ${budgetMs / 1000} s. The machine may be busy.${attempts === 2 ? ' Tried twice.' : ''}`, { cause });
    this.name = 'RenderTierStartupError';
    this.budgetMs = budgetMs;
    this.attempts = attempts;
  }
}

export function isRenderTierStartup(error: unknown): error is RenderTierStartupError {
  return !!error && typeof error === 'object' && 'code' in error && error.code === 'RENDER_TIER_STARTUP';
}

/** A failed startup gets one new page, with the same budget and inputs. */
export async function withRenderPage<T>(
  context: Pick<BrowserContext, 'newPage'>, render: (page: Page) => Promise<T>, budgetMs = webGpuTimeout(), keepPage = false,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const page = await context.newPage();
    let failStartup: (error: Error) => void = () => {};
    const startup = new Promise<never>((_resolve, reject) => { failStartup = reject; });
    void startup.catch(() => {});
    const failed = (message: ConsoleMessage): void => {
      if (message.text().startsWith('[lolly] WebGPU is required and unavailable:')) {
        failStartup(new RenderTierStartupError(budgetMs, attempt, new Error(message.text())));
      }
    };
    let complete = false;
    page.on('console', failed);
    try {
      await page.addInitScript((budget: number) => {
        (globalThis as Record<string, unknown>).__lollyWebGpuTimeoutMs = budget;
      }, budgetMs);
      const result = await Promise.race([render(page), startup]);
      complete = true;
      return result;
    } catch (error) {
      if (!isRenderTierStartup(error)) throw error;
      if (attempt === 2) throw new RenderTierStartupError(budgetMs, attempt, error);
    } finally {
      page.off('console', failed);
      if (!complete || !keepPage) await page.close().catch(() => {});
    }
  }
}

// SPDX-License-Identifier: MPL-2.0
/**
 * The browser's own translator (plan 439): Chrome and Edge translate on the device with
 * language packs the browser downloads and keeps. Lolly sends no text anywhere, and a pack
 * is only downloaded after a person presses a button that says so.
 *
 * A managed browser needs the `reword` permission, the one that covers text written by a
 * model on the device.
 */
import { aiAllowed } from './ai-policy.ts';

/** `ready`: the pack is here. `download`: the browser can fetch the pack. `none`: this pair is not available. */
export type TranslatorState = 'ready' | 'download' | 'none';

export interface OnDeviceTranslator {
  translate(text: string): Promise<string>;
  destroy(): void;
}

interface Pair { sourceLanguage: string; targetLanguage: string }
interface Monitor { addEventListener(type: 'downloadprogress', listener: (event: { loaded: number }) => void): void }
interface TranslatorSession { translate(text: string, opts?: { signal?: AbortSignal }): Promise<string>; destroy?(): void }
interface TranslatorStatic {
  availability(pair: Pair): Promise<string>;
  create(opts: Pair & { signal?: AbortSignal; monitor?: (monitor: Monitor) => void }): Promise<TranslatorSession>;
}

const api = (): TranslatorStatic | undefined => (globalThis as { Translator?: TranslatorStatic }).Translator;
// The browser's tags where they differ from Lolly's.
const tag = (lang: string): string => (lang === 'tl' ? 'fil' : lang === 'zh-hant' ? 'zh-Hant' : lang);
const pair = (from: string, to: string): Pair => ({ sourceLanguage: tag(from), targetLanguage: tag(to) });

export async function translatorState(from: string, to: string): Promise<TranslatorState> {
  const translator = api();
  if (!translator || !aiAllowed('reword') || from === to) return 'none';
  try {
    const state = await translator.availability(pair(from, to));
    if (state === 'available') return 'ready';
    return state === 'downloadable' || state === 'downloading' ? 'download' : 'none';
  } catch {
    return 'none';
  }
}

/**
 * Opens a translator. Call it from the press itself: the browser refuses to start a
 * download without one.
 */
export async function openTranslator(
  from: string, to: string, opts: { signal?: AbortSignal; onProgress?: (fraction: number) => void } = {},
): Promise<OnDeviceTranslator> {
  const translator = api();
  if (!translator || !aiAllowed('reword')) throw new Error('No translator on this device.');
  const session = await translator.create({
    ...pair(from, to),
    ...(opts.signal ? { signal: opts.signal } : {}),
    monitor: monitor => monitor.addEventListener('downloadprogress', event => opts.onProgress?.(event.loaded)),
  });
  return {
    translate: text => {
      // Policy can end while a batch is being translated.
      if (!aiAllowed('reword')) return Promise.reject(new Error('No translator on this device.'));
      return session.translate(text, opts.signal ? { signal: opts.signal } : {});
    },
    destroy: () => session.destroy?.(),
  };
}

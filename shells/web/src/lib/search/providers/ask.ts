// SPDX-License-Identifier: MPL-2.0
/**
 * The Ask spotlight provider (plans/103 M0) - the hand-off from search to help.
 *
 * Spotlight puts this action above the matches. It carries the original
 * wording of the question to Ask Lolly when selected.
 */
import { icon } from '../../icons.ts';
import { tRaw } from '../../../i18n.ts';
import type { SearchHit, SearchProvider } from '../registry.ts';

export function createAskProvider(): SearchProvider {
  return {
    id: 'ask',
    async search(tokens, _limit, rawQuery): Promise<SearchHit[]> {
      if (!tokens.length) return [];
      const q = rawQuery?.trim() || tokens.join(' ');
      return [{
        icon: icon('aiSpark'),
        title: tRaw('Ask Lolly: {q}', { q }),
        href: `#/ask?q=${encodeURIComponent(q)}`,
        score: 1,
      }];
    },
  };
}

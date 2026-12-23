// SPDX-License-Identifier: MPL-2.0
/**
 * The Ask spotlight provider (plans/103 M0) - the hand-off from search to help.
 *
 * It emits exactly ONE hit, a constant-score row that carries the typed query
 * into the #/ask view. It is the fallback affordance: GROUP_ORDER places `ask`
 * last, so it sits under whatever concrete tool/settings/docs hits the other
 * providers found - "didn't see it? ask." Navigation-only, like every hit.
 *
 * Spotlight supplies the original wording for the question shown and sent.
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

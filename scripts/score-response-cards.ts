// SPDX-License-Identifier: MPL-2.0
/**
 * Scores the golden ResponseCardV1 fixtures against the flat contract and clutter budgets.
 *   node scripts/score-response-cards.ts
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { countVoiceWords, isCardWorthy, validateResponseCardV1, type ResponseCardV1 } from '../packages/core/src/response-card-v1.ts';

interface GoldenCase { id: string; expectCard: boolean; card: ResponseCardV1 }

const FIXTURE = new URL('../tests/fixtures/response-cards/cases.json', import.meta.url);

export function scoreResponseCards(cases: readonly GoldenCase[]) {
  const failures: string[] = [];
  for (const c of cases) {
    const errors = validateResponseCardV1(c.card);
    if (errors.length) failures.push(`${c.id}: ${errors.join(' ')}`);
    const worthy = isCardWorthy(c.card);
    if (worthy !== c.expectCard) failures.push(`${c.id}: expected card-worthy=${c.expectCard}, got ${worthy}`);
    const words = countVoiceWords(c.card.voice);
    if (words > 16) failures.push(`${c.id}: voice has ${words} words (limit 16)`);
  }
  return { total: cases.length, passed: cases.length - failures.length, failures };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const cases = JSON.parse(readFileSync(FIXTURE, 'utf8')) as GoldenCase[];
  const result = scoreResponseCards(cases);
  for (const f of result.failures) console.error(f);
  console.log(`response-cards: ${result.passed}/${result.total} passed`);
  process.exitCode = result.failures.length ? 1 : 0;
}

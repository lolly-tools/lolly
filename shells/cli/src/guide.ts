// SPDX-License-Identifier: MPL-2.0
/**
 * Offline reference cards for `lolly guide [topic]`, extracted from
 * `skills/lolly/reference/*.md` with a hard byte budget per card so both humans
 * and agents can read concise guidance without loading full docs into context.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
export const GUIDE_MAX_BYTES = 4096;

export interface GuideTopic {
  id: string;
  title: string;
  file: string;
  summary: string;
}

export const GUIDE_TOPICS: readonly GuideTopic[] = [
  { id: 'chart', title: 'Charts and data tables', file: 'skills/lolly/reference/chart.md', summary: 'CSV/TSV data, chart families, palettes and missing values.' },
  { id: 'design', title: 'Lolly Design documents', file: 'skills/lolly/reference/design.md', summary: 'Layer ids, authoring keys ($in, $style, $stack) and compose specs.' },
  { id: 'deck', title: 'Slide decks', file: 'skills/lolly/reference/deck.md', summary: 'Structured deck inputs and slide layout workflow.' },
  { id: 'diagrams', title: 'Diagrams', file: 'skills/lolly/reference/diagrams.md', summary: 'Org charts, flowcharts, timelines, Mermaid/DOT imports and review.' },
  { id: 'design-system', title: 'Design systems and tokens', file: 'skills/lolly/reference/design-system.md', summary: 'Tokens, colour roles, themes and brand pages.' },
  { id: 'motion', title: 'Motion and video', file: 'skills/lolly/reference/motion.md', summary: 'Timed Design recipes, kinetic type and clip exports.' },
  { id: 'onboard', title: 'Brand onboarding', file: 'skills/lolly/reference/onboard.md', summary: 'Bringing in brand guidelines PDFs, marks, colours and fonts.' },
  { id: 'rebrand', title: 'Rebrand decks', file: 'skills/lolly/reference/rebrand.md', summary: 'Plan, inspect and compile stages for renovating a .pptx.' },
  { id: 'recreate', title: 'Recreate decks', file: 'skills/lolly/reference/recreate.md', summary: 'Rebuild a deck on brand across light and dark themes.' },
  { id: 'surfaces', title: 'Surfaces and limits', file: 'skills/lolly/reference/surfaces.md', summary: 'URL mode, MCP, CLI, GitHub Action and Lolly Work boundaries.' },
  { id: 'tools', title: 'Tool catalogue', file: 'skills/lolly/reference/tools.md', summary: 'Every tool, its formats and when to choose it.' },
  { id: 'url-mode', title: 'URL mode contract', file: 'skills/lolly/reference/url-mode.md', summary: 'Query parameters, compact encoding, embeds and worked URLs.' },
];

export function formatGuideIndex(): string {
  const lines = [
    'Lolly offline guides (`lolly guide <topic>`, max 4 KiB per card):',
    '',
    ...GUIDE_TOPICS.map((t) => `  ${t.id.padEnd(15)} ${t.summary}`),
  ];
  return lines.join('\n') + '\n';
}

/** Trim markdown to clean section boundaries within GUIDE_MAX_BYTES. */
export function compactGuideMarkdown(source: string, topic: GuideTopic, maxBytes = GUIDE_MAX_BYTES): string {
  const header = `# ${topic.title}\n\n`;
  const normalized = source.replace(/\r\n?/g, '\n').trim();
  const full = `${header}${normalized}\n`;
  if (Buffer.byteLength(full, 'utf8') <= maxBytes) return full;

  const footer = `\n\n[Truncated to ${maxBytes} bytes. Full reference: ${topic.file}]\n`;
  const budget = Math.max(256, maxBytes - Buffer.byteLength(header, 'utf8') - Buffer.byteLength(footer, 'utf8'));
  const lines = normalized.split('\n');
  const kept: string[] = [];
  let used = 0;
  for (const line of lines) {
    const cost = Buffer.byteLength(line, 'utf8') + 1;
    if (used + cost > budget) break;
    kept.push(line);
    used += cost;
  }
  return `${header}${kept.join('\n').trimEnd()}${footer}`;
}

export function readGuideTopic(topicId: string, root = ROOT, maxBytes = GUIDE_MAX_BYTES): string | null {
  const topic = GUIDE_TOPICS.find((t) => t.id === topicId);
  if (!topic) return null;
  const fullPath = join(root, topic.file);
  if (!existsSync(fullPath)) return null;
  return compactGuideMarkdown(readFileSync(fullPath, 'utf8'), topic, maxBytes);
}

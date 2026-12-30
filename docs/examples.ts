// SPDX-License-Identifier: MPL-2.0
/**
 * The example bank: finished pieces a guide shows with `::: try <id> …`. Each entry in
 * docs/examples/bank.json gives a tool and its input values, or one of its templates. The picture beside the bank
 * (docs/examples/<id>.<format>) is that tool's own export of those values, and the link
 * opens the tool with the same values, so a picture always matches what a reader gets.
 *
 * scripts/build-docs-examples.ts exports the pictures. tests/docs-examples.test.ts checks
 * the bank against the tools and the guides.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACK_PARAM, packQuery } from '../engine/src/url-pack.ts';

export interface DocsExample {
  id: string;
  title: string;
  /** What the picture shows, for a reader who cannot see the picture. */
  alt: string;
  tool: string;
  /** The template the piece starts from, when it is one of the tool's own. */
  template?: string;
  /** The look: light or dark, then the colourway. Absent for a tool that takes neither. */
  look?: ['light' | 'dark', string];
  w: number;
  h: number;
  format: 'svg' | 'png' | 'webp';
  values: Record<string, unknown>;
}

const HERE = dirname(fileURLToPath(import.meta.url));
export const EXAMPLES_DIR = resolve(HERE, 'examples');
export const EXAMPLES: DocsExample[] = JSON.parse(readFileSync(resolve(EXAMPLES_DIR, 'bank.json'), 'utf8'));

/** One value as the link writes it: a list or an object travels as JSON, a switch as 1 or 0. */
export function exampleValue(value: unknown): string {
  if (typeof value === 'boolean') return value ? '1' : '0';
  return typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value);
}

export function exampleParams(e: DocsExample): URLSearchParams {
  const q = new URLSearchParams();
  if (e.template) q.set('template', e.template);
  for (const [key, value] of Object.entries(e.values)) q.set(key, exampleValue(value));
  if (e.look) q.set('_themes', JSON.stringify({ '': e.look[0], colourway: e.look[1] }));
  return q;
}

/** The app route. A long set of values travels packed, as the app's own share links do. */
export async function exampleHref(e: DocsExample): Promise<string> {
  const query = exampleParams(e).toString();
  const token = query.length > 600 ? await packQuery(query) : null;
  return `/#/tool/${e.tool}?${token ? `${PACK_PARAM}=${token}` : query}`;
}

export const exampleFile = (e: DocsExample): string => `${e.id}.${e.format}`;
export const exampleRendered = (e: DocsExample): boolean => existsSync(resolve(EXAMPLES_DIR, exampleFile(e)));

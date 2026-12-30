// SPDX-License-Identifier: MPL-2.0
/**
 * The one button on an answer: the tool or the place that does the job.
 *
 * When the picture is a finished example of that tool, the button opens the example.
 *
 * In order: what the everyday question names (docs/ask-questions.json), the section's own
 * "Try it in the app" link, then the tool whose guide this section is (docs/manifest.json,
 * through tool-guides.json). A tool the active catalogue does not have is never offered.
 */
import { t, tRaw } from '../../i18n.ts';
import { toolsForGuide } from '../tool-guides.ts';
import type { DocsRecord } from '../search/docs-rank.ts';
import type { AskQuestion } from './question-match.ts';

export interface AskAction { href: string; label: string; tool?: string }

/** The tool's name in the active catalogue, or '' when the catalogue has no such tool. */
function toolName(id: string): string {
  const index = (globalThis as { window?: { __toolIndex?: { tools?: Array<{ id: string; name?: unknown }> } } }).window?.__toolIndex;
  const name = index?.tools?.find((tool) => tool.id === id)?.name;
  return typeof name === 'string' ? name : '';
}

/** An action for a tool route, or null when the catalogue has no such tool. */
function toolAction(id: string, href = `#/tool/${id}`): AskAction | null {
  const name = toolName(id);
  return name ? { href, label: tRaw('Open {name}', { name }), tool: id } : null;
}

/** The link of the finished example a picture shows, or ''. */
export function exampleHref(picture: string): string {
  return /class="md-try-link" href="(#\/tool\/[^"]+)"/.exec(picture)?.[1]?.replaceAll('&amp;', '&') ?? '';
}

/** The button for one answer, or null when the guide is the only place to go. `example` is
 *  the link of the example the answer shows. */
export async function answerAction(
  rec: Pick<DocsRecord, 'p' | 'a'>,
  question: AskQuestion | null,
  tryHref: string,
  example = '',
): Promise<AskAction | null> {
  if (question?.place) return { href: question.place.href, label: tRaw('Open {name}', { name: t(question.place.label) }) };
  // A listed question has its tool in the file. One without a tool gets no button, because a "Try it"
  // link in the section only shows where its picture was taken.
  if (question && !question.tool) return null;
  const open = (id: string): AskAction | null => toolAction(id, example.startsWith(`#/tool/${id}?`) ? example : undefined);
  const [id = '', settings] = question?.tool?.split('?') ?? [];
  const listed = settings ? toolAction(id, `#/tool/${id}?${settings}`) : id ? open(id) : null;
  if (listed) return listed;
  const tried = /^#\/tool\/([\w-]+)/.exec(tryHref)?.[1];
  if (tried) {
    const action = toolAction(tried, tryHref);
    if (action) return action;
  } else if (/^#\/[\w/?=&%-]+$/.test(tryHref)) {
    return { href: tryHref, label: t('Try it in the app') };
  }
  const guided = await toolsForGuide(rec.p, rec.a);
  return guided.length === 1 ? open(guided[0]!) : null;
}

// SPDX-License-Identifier: MPL-2.0
/**
 * A guide section, laid out as an answer: one sentence, one picture, up to four steps,
 * and the rest behind Show more.
 *
 * The function moves the section's own blocks and writes nothing. Every word of the section
 * appears once, in the lead, in the steps or in the rest. A warning stays with the lead.
 *
 * Works on markup that lib/ask/doc-section.ts or render-md.ts already made safe, in a
 * document of its own, so splitting a section never starts loading its pictures.
 */
import { hasCjk } from '../search/words.ts';

/** The parts, each as markup, or '' when the section has none. */
export interface AnswerCard {
  lead: string;
  warning: string;
  picture: string;
  steps: string;
  rest: string;
  /** Where the section's own "Try it in the app" link goes. */
  tryHref: string;
}

/** The most steps an answer shows before Show more. */
export const STEPS_MAX = 4;

/** A first sentence shorter than this ("Yes.", "Open the phone.") takes the next one along,
 *  because the condition or the next step is in that one. */
const LEAD_MIN = 32;
const LEAD_MIN_CJK = 14;

/** One finished piece in an example strip. Its link opens the piece in its tool. */
const EXAMPLE = '.md-try > li';
const PICTURE = `.shot, .showcase, .docs-diagram, .docs-figure, .fl-figure, .asset-cred, ${EXAMPLE}`;
/** Pictures that belong to a set, a row or a disclosure are left where they are. */
const PICTURE_SET = '.md-pictures, .md-cols, .md-pillars, .md-cards, .md-logos, .doc-logo-block, .doc-details, .doc-note, table, li';

const words = (el: Element): string => {
  const copy = el.cloneNode(true) as Element;
  for (const node of copy.querySelectorAll('.shot-cred, style, svg')) node.remove();
  return (copy.textContent ?? '').replace(/\s+/g, ' ').trim();
};

const hasMedia = (el: Element): boolean => el.matches('img, svg, audio, video') || !!el.querySelector('img, svg, audio, video');

/** Mascots and app icons decorate a page. They are not an answer's picture. */
function isPicture(el: Element): boolean {
  const src = el.querySelector('img')?.getAttribute('src') ?? '';
  return !/\/(?:mascots|icons|mastheads)\/|\/icon\.svg$/.test(src);
}

/** The pictures that stand alone in this markup, in order. */
export function pagePictures(root: ParentNode): Element[] {
  return [...root.querySelectorAll(PICTURE)]
    .filter((el) => isPicture(el) && !el.parentElement?.closest(`${PICTURE}, ${PICTURE_SET}`));
}

/** A picture as markup. An example keeps the list it needs. */
export function pictureMarkup(el: Element): string {
  return el.matches(EXAMPLE) ? `<ul class="md-try">${el.outerHTML}</ul>` : el.outerHTML;
}

/** The first of them, or null. */
export function firstPicture(root: ParentNode): Element | null {
  return pagePictures(root)[0] ?? null;
}

/** Where each sentence of a text starts. One entry when the sentences cannot be told apart. */
function sentenceStarts(text: string, lang: string): number[] {
  try {
    return [...new Intl.Segmenter(lang, { granularity: 'sentence' }).segment(text.trimEnd())].map((s) => s.index);
  } catch { return [0]; }
}

/** Move the text before `at` out of a paragraph, with its links and emphasis. */
function takeText(doc: Document, block: Element, at: number): Element {
  const walker = doc.createTreeWalker(block, 4 /* NodeFilter.SHOW_TEXT */);
  const range = doc.createRange();
  range.setStart(block, 0);
  let left = at;
  let node = walker.nextNode();
  while (node && left > (node.nodeValue?.length ?? 0)) {
    left -= node.nodeValue?.length ?? 0;
    node = walker.nextNode();
  }
  if (node) range.setEnd(node, left);
  const out = block.cloneNode(false) as Element;
  out.removeAttribute('id');
  out.append(range.extractContents());
  return out;
}

/** The list inside a block, when the block is a list or a steps or timeline wrapper. */
function listIn(block: Element): Element | null {
  if (block.matches('ol, ul')) return block.matches('.md-pictures, .md-logos, .md-try') ? null : block;
  return block.matches('.md-steps, .md-timeline') ? block.querySelector(':scope > ol, :scope > ul') : null;
}

/** Leave the first four items in the block and return a copy that holds the others. */
function splitList(block: Element): Element | null {
  const list = listIn(block)!;
  const extra = [...list.children].slice(STEPS_MAX);
  if (!extra.length) return null;
  const copy = block.cloneNode(true) as Element;
  const rest = listIn(copy)!;
  rest.replaceChildren(...extra);
  if (rest.tagName === 'OL') {
    const start = Number(list.getAttribute('start') ?? 1) || 1;
    rest.setAttribute('start', String(start + STEPS_MAX));
  }
  return copy;
}

/** The list item or paragraph that starts with this name in bold. */
export function sectionItem(root: ParentNode, name: string): Element | undefined {
  return [...root.querySelectorAll('li, p')].find((el) => {
    const bold = el.querySelector('strong');
    return !!bold && words(bold) === name && words(el).startsWith(name);
  });
}

/** The section's nodes, in a document of their own that loads nothing. */
function parsed(html: string): HTMLElement {
  const box = document.implementation.createHTMLDocument('').createElement('div');
  box.innerHTML = html; // already sanitised by the caller
  return box;
}

/** The part of a section that a listed question is about. `row` is the bold name of one
 *  item or paragraph, which is then the whole answer. An example of `tool` comes first. */
export function focusSection(html: string, { row, tool }: { row?: string; tool?: string }): string {
  if (!row && !tool) return html;
  const box = parsed(html);
  const item = row ? sectionItem(box, row) : undefined;
  if (item) {
    const p = box.ownerDocument.createElement('p');
    p.setAttribute('data-whole', '');
    p.append(...item.childNodes);
    for (const icon of p.querySelectorAll('svg')) icon.remove();
    box.replaceChildren(p, ...box.querySelectorAll('.doc-note--warning'));
  }
  const example = tool ? box.querySelector(`.md-try-link[href^="#/tool/${tool.split('?')[0]}?"]`)?.closest(EXAMPLE) : null;
  if (example) box.querySelector('.md-try')!.prepend(example);
  return box.innerHTML;
}

const cache = new Map<string, AnswerCard>();

/** Lay one section out. `lang` is the language the section is written in. */
export function answerCard(html: string, lang = 'en'): AnswerCard {
  const key = `${lang}\n${html}`;
  const known = cache.get(key);
  if (known) return known;
  const card = layOut(html, lang);
  if (cache.size > 40) cache.clear();
  cache.set(key, card);
  return card;
}

function layOut(html: string, lang: string): AnswerCard {
  const box = parsed(html);
  const doc = box.ownerDocument;
  const take = (el: Element | null | undefined): string => {
    el?.remove();
    return el?.outerHTML ?? '';
  };

  // Anchors with no content only mark an old address.
  for (const el of [...box.children]) if (!words(el) && !hasMedia(el) && !el.matches('style')) el.remove();

  // The picture, and the link that was its caption.
  let tryHref = '';
  const own = firstPicture(box);
  const picture = own ?? [...box.querySelectorAll(`.md-pictures :is(${PICTURE})`)].find(isPicture)?.cloneNode(true) as Element | undefined;
  const holder = own?.parentElement?.closest('p') ?? null;
  const strip = own?.matches(EXAMPLE) ? own.parentElement : null;
  const pictureHtml = picture ? pictureMarkup(picture) : '';
  picture?.remove();
  if (strip && !strip.children.length) strip.remove();
  if (holder) {
    const link = holder.querySelector('.shot-try');
    if (link && words(holder) === words(link)) {
      tryHref = link.getAttribute('href') ?? '';
      holder.remove();
    } else if (!words(holder) && !hasMedia(holder)) holder.remove();
  }
  tryHref ||= box.querySelector('.shot-try')?.getAttribute('href') ?? '';

  const warning = [...box.querySelectorAll('.doc-note--warning')]
    .filter((el) => !el.parentElement?.closest('.doc-details'))
    .map((el) => take(el)).join('');

  const blocks = [...box.children].filter((el) => !el.matches('style'));
  const first = blocks[0];
  const firstText = blocks.find((el) => el.tagName === 'P' && words(el) && !hasMedia(el));
  const afterFirst = firstText ? blocks[blocks.indexOf(firstText) + 1] : undefined;

  // Numbered steps answer a "how do I" best. A bulleted list is the answer only when the
  // opening paragraph introduces that list, or the section starts with one.
  const numbered = blocks.find((el) => listIn(el) && (listIn(el)!.tagName === 'OL' || el.matches('.md-timeline')));
  const bulleted = [first, afterFirst].find((el) => el && listIn(el));
  const list = numbered ?? bulleted ?? null;

  // The lead comes before the steps. A sentence that follows them is about them.
  const leadBlock = firstText && (!list || blocks.indexOf(firstText) < blocks.indexOf(list)) ? firstText : null;
  let leadEl: Element | null = null;
  if (leadBlock) {
    const text = leadBlock.textContent ?? '';
    const least = hasCjk(text) ? LEAD_MIN_CJK : LEAD_MIN;
    const end = sentenceStarts(text, lang).find((at) => text.slice(0, at).trim().length >= least);
    leadEl = end && !leadBlock.hasAttribute('data-whole') ? takeText(doc, leadBlock, end) : leadBlock;
  }
  const lead = take(leadEl);

  let steps = '';
  if (list) {
    // "To open an earlier version:" stays with the steps it introduces.
    let intro = '';
    const before = list.previousElementSibling;
    if (before?.tagName === 'P' && /[:：]\s*$/.test(words(before))) {
      const last = sentenceStarts(before.textContent ?? '', lang).at(-1) ?? 0;
      if (last) before.before(takeText(doc, before, last));
      intro = take(before);
    }
    const more = splitList(list);
    if (more) list.after(more);
    steps = intro + take(list);
  } else if (box.firstElementChild && (leadEl ? /[:：]\s*$/.test(words(leadEl)) : !pictureHtml || box.firstElementChild.matches('.table-wrap'))) {
    // A sentence that ends in a colon needs the block it introduces, and a section that is
    // only a table or a set of cards shows its first block.
    steps = take(box.firstElementChild);
  }

  return { lead, warning, picture: pictureHtml, steps, rest: box.innerHTML.trim(), tryHref };
}

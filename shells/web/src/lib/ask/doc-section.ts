// SPDX-License-Identifier: MPL-2.0
/** Read the published section so Ask keeps the docs' finished media and captions. */
import DOMPurify from 'dompurify';
import { currentLang } from '../../i18n.ts';
import { docLanguage, fetchDocHtml, findDocFragment } from '../docs-rehost.ts';
import { toAppHref, toReaderHref } from '../docs-nav.ts';
import { docsPageAddress, docsPageFile } from '../docs-paths.ts';
import { docsBase, type DocsRecord } from '../search/docs-index.ts';
import { firstPicture, pagePictures, pictureMarkup } from './answer-card.ts';

const pages = new Map<string, Promise<string | null>>();

/** One icon in the docs' own sprite. */
const ICON = /^\/info\/docs-icons\.[0-9a-f]+\.svg#[\w-]+$/;

/** Only static documentation files may load inside an answer. */
function mediaUrl(raw: string): boolean {
  return /^\/info\/[\w/-]+(?:\.[\w-]+)+$/.test(raw);
}

/** SVG gradients and masks may reference their own ids without fetching a URL. */
function externalCss(value: string): boolean {
  return /@import/i.test(value) || [...value.matchAll(/url\s*\(\s*(['"]?)(.*?)\1\s*\)/gi)]
    .some((match) => !/^#[\w:-]+$/.test(match[2]!.trim()));
}

/** Extract exactly the indexed section, including headings nested in layout wrappers. */
export function renderDocSection(html: string, rec: Pick<DocsRecord, 'p' | 'a'>): string | null {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const content = findDocFragment(doc);
  if (!content) return null;
  // These are the same boundaries docs/build.ts indexes. Figure headings without
  // an id belong to their figure, rather than starting another answer.
  const headings = [...content.querySelectorAll('h2[id], h3[id], h4[id]')];
  const index = rec.a ? headings.findIndex((h) => h.id === rec.a) : -1;
  // A disclosure is a section too, and so is a question on the FAQ page: a fold with its
  // own id, whose text is everything but its summary.
  const fold = rec.a && index < 0 ? [...content.querySelectorAll('.doc-details[id], details.faq-item')].find((el) => el.id === rec.a) : undefined;
  if (rec.a && index < 0 && !fold) return null;
  const range = doc.createRange();
  range.selectNodeContents(fold?.querySelector('.doc-details-body') ?? fold ?? content);
  const summary = fold?.querySelector(':scope > summary');
  if (summary && range.intersectsNode(summary)) range.setStartAfter(summary);
  else if (index >= 0) range.setStartAfter(headings[index]!);
  const next = fold ? undefined : headings[index + 1];
  if (next) range.setEndBefore(next);
  const fragment = range.cloneContents();
  // An introductory guide moves its opening paragraph above the article.
  const lead = !rec.a && doc.querySelector('.guide-copy > p');
  if (lead && !content.contains(lead)) fragment.prepend(lead.cloneNode(true));
  for (const node of fragment.querySelectorAll('script, .docs-work-scope, .doc-section-moves, .docs-edition-bar, .listen-bar, .docs-strip-band, .md-section-icon, .diagram-actions, .shot-tryit, .docs-pager')) node.remove();
  // Banked figures carry their own scoped styles, just as in the docs reader.
  // Other page styles and CSS network requests have no place in an answer.
  for (const style of fragment.querySelectorAll('style')) {
    if (!style.closest('.docs-figure-art') || externalCss(style.textContent ?? '')) style.remove();
  }
  const clean = DOMPurify.sanitize(fragment, {
    RETURN_DOM_FRAGMENT: true,
    USE_PROFILES: { html: true, svg: true, svgFilters: true },
    ADD_TAGS: ['style', 'use'],
    FORBID_TAGS: ['iframe', 'object', 'embed', 'form', 'input', 'select', 'textarea', 'link', 'meta', 'foreignObject', 'animate', 'set'],
    FORBID_ATTR: ['srcset', 'autoplay'],
  });
  if (!clean) return null;
  // An icon is a symbol of the same drawing or of the docs' own sprite, and no other file.
  for (const use of clean.querySelectorAll('use')) {
    const href = use.getAttribute('href') ?? '';
    if (!(ICON.test(href) || /^#[\w:-]+$/.test(href)) || use.hasAttribute('xlink:href')) use.remove();
  }
  // Only the controls of a signed figure belong in a quoted section.
  for (const button of clean.querySelectorAll('button')) {
    if (!button.matches('.shot-cred > .shot-cred-btn, .shot-cred .shot-cred-copy') ||
        (button.matches('.shot-cred-copy') && !mediaUrl(button.dataset.copySrc ?? ''))) {
      button.remove();
      continue;
    }
    button.type = 'button';
    for (const attr of ['form', 'formaction', 'command', 'commandfor', 'popovertarget']) button.removeAttribute(attr);
  }
  for (const node of clean.querySelectorAll('*')) {
    for (const attr of ['style', 'fill', 'stroke', 'filter', 'clip-path', 'mask', 'cursor', 'marker-start', 'marker-mid', 'marker-end']) {
      const value = node.getAttribute(attr);
      if (value && externalCss(value)) node.removeAttribute(attr);
    }
  }
  for (const node of clean.querySelectorAll('[src], [poster]')) {
    for (const attr of ['src', 'poster']) {
      const value = node.getAttribute(attr);
      if (value && !mediaUrl(value)) node.removeAttribute(attr);
    }
  }
  for (const node of clean.querySelectorAll('svg [href], svg [xlink\\:href]')) {
    for (const attr of ['href', 'xlink:href']) {
      const value = node.getAttribute(attr);
      if (value && !value.startsWith('#') && !ICON.test(value) && !mediaUrl(value)) node.removeAttribute(attr);
    }
  }
  for (const link of clean.querySelectorAll<HTMLAnchorElement>('a')) {
    const href = link.getAttribute('href') ?? '';
    if (link.hasAttribute('download') && link.closest('.shot-cred') && mediaUrl(href)) continue;
    const rooted = href.startsWith('#') && !href.startsWith('#/') ? `/info/${docsPageAddress(rec.p)}${href}` : href;
    const target = toReaderHref(rooted) ?? toAppHref(rooted)
      ?? (/^(?:#\/|\/t\/|\/info\/)[\w/?#=&%.,:+~@!-]*$/.test(rooted) ? rooted : null);
    if (target) link.setAttribute('href', target);
    else link.replaceWith(...Array.from(link.childNodes));
  }
  for (const media of clean.querySelectorAll<HTMLMediaElement>('audio, video')) {
    media.controls = true;
    media.preload = 'none';
    media.removeAttribute('loop');
    if (media.tagName === 'VIDEO') media.setAttribute('playsinline', '');
  }
  for (const img of clean.querySelectorAll<HTMLImageElement>('img')) {
    img.loading = 'lazy';
    img.decoding = 'async';
    // Plain images get the same viewer affordance as screenshots and diagrams.
    // An example is already a link to its tool.
    if (!img.closest('.shot, .showcase, .docs-diagram, .docs-figure, .asset-cred, .md-try')) {
      const wrap = doc.createElement('span');
      wrap.className = 'asset-cred';
      img.replaceWith(wrap);
      wrap.append(img);
    }
  }
  const box = doc.createElement('div');
  box.append(clean);
  return box.textContent?.trim() || box.querySelector('img, svg, audio, video') ? box.innerHTML : null;
}

/** One picture for a section that has none: from the same part of the page (its h2 and
 *  everything under that heading), or from the page's introduction. The introduction
 *  itself takes the page's first screenshot or example. A picture from another part would show
 *  something the answer is not about. Never one from a set, a table or a disclosure, and
 *  never a figure made of text, which would be read as the answer. */
export function renderDocPicture(doc: Document, rec: Pick<DocsRecord, 'p' | 'a'>): string | null {
  const content = findDocFragment(doc);
  if (!content) return null;
  const pictures = pagePictures(content).filter((el) => !el.matches('.docs-figure'));
  // The h2 a node belongs to is the last one that starts before the node.
  const parts = [...content.querySelectorAll('h2[id]')];
  const partOf = (node: Element): Element | undefined =>
    parts.filter((h) => h === node || !!(h.compareDocumentPosition(node) & 4 /* DOCUMENT_POSITION_FOLLOWING */)).at(-1);
  const heading = rec.a ? content.querySelector(`[id="${rec.a.replace(/["\\]/g, '')}"]`) : null;
  const part = heading ? partOf(heading) : undefined;
  const picture = rec.a
    ? pictures.find((el) => partOf(el) === part) ?? pictures.find((el) => !partOf(el))
    : pictures.find((el) => el.matches('.shot, .md-try > li')) ?? pictures[0];
  // Read through the section path, so the picture gets the same cleaning.
  return picture ? renderDocSection(`<main class="docs-content">${pictureMarkup(picture)}</main>`, { p: rec.p, a: '' }) : null;
}

/** One section as the answer reads it: its markup, its language and, when the section has
 *  no picture of its own, one from the same page. */
export interface DocSection { html: string; lang: string; dir: string; picture: string }

/** A missing page keeps the existing Markdown or search-extract fallback. */
export async function loadDocSection(rec: DocsRecord): Promise<DocSection | null> {
  if (!/^[\w-]+(?:\/[\w-]+)*$/.test(rec.p)) return null;
  const url = `${docsBase(currentLang())}/${docsPageFile(rec.p)}`;
  let page = pages.get(url);
  if (!page) {
    page = fetchDocHtml({ urls: [url], fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(5000) }) })
      .then((result) => result.ok ? result.html : null);
    pages.set(url, page);
    void page.then((html) => { if (html === null) pages.delete(url); });
  }
  try {
    const source = await page;
    const html = source ? renderDocSection(source, rec) : null;
    if (!source || !html) return null;
    const doc = new DOMParser().parseFromString(source, 'text/html');
    const own = firstPicture(new DOMParser().parseFromString(html, 'text/html'));
    return { html, ...docLanguage(doc), picture: own ? '' : renderDocPicture(doc, rec) ?? '' };
  } catch { return null; }
}

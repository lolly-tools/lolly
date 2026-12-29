// SPDX-License-Identifier: MPL-2.0
/** Read the published section so Ask keeps the docs' finished media and captions. */
import DOMPurify from 'dompurify';
import { currentLang } from '../../i18n.ts';
import { fetchDocHtml, findDocFragment } from '../docs-rehost.ts';
import { toAppHref, toReaderHref } from '../docs-nav.ts';
import { docsPageAddress, docsPageFile } from '../docs-paths.ts';
import { docsBase, type DocsRecord } from '../search/docs-index.ts';

const pages = new Map<string, Promise<string | null>>();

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
  if (rec.a && index < 0) return null;
  const range = doc.createRange();
  range.selectNodeContents(content);
  if (index >= 0) range.setStartAfter(headings[index]!);
  const next = headings[index + 1];
  if (next) range.setEndBefore(next);
  const fragment = range.cloneContents();
  // An introductory guide moves its opening paragraph above the article.
  const lead = !rec.a && doc.querySelector('.guide-copy > p');
  if (lead && !content.contains(lead)) fragment.prepend(lead.cloneNode(true));
  for (const node of fragment.querySelectorAll('script, .docs-work-scope, .doc-section-moves, .docs-edition-bar, .listen-bar, .docs-strip-band, .md-section-icon, .diagram-actions, .shot-tryit')) node.remove();
  // Banked figures carry their own scoped styles, just as in the docs reader.
  // Other page styles and CSS network requests have no place in an answer.
  for (const style of fragment.querySelectorAll('style')) {
    if (!style.closest('.docs-figure-art') || externalCss(style.textContent ?? '')) style.remove();
  }
  const clean = DOMPurify.sanitize(fragment, {
    RETURN_DOM_FRAGMENT: true,
    USE_PROFILES: { html: true, svg: true, svgFilters: true },
    ADD_TAGS: ['style'],
    FORBID_TAGS: ['iframe', 'object', 'embed', 'form', 'input', 'select', 'textarea', 'link', 'meta', 'foreignObject', 'animate', 'set'],
    FORBID_ATTR: ['srcset', 'autoplay'],
  });
  if (!clean) return null;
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
      if (value && !value.startsWith('#') && !mediaUrl(value)) node.removeAttribute(attr);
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
    if (!img.closest('.shot, .showcase, .docs-diagram, .docs-figure, .asset-cred')) {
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

/** A missing page keeps the existing Markdown or search-extract fallback. */
export async function loadDocSection(rec: DocsRecord): Promise<string | null> {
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
    const html = await page;
    return html ? renderDocSection(html, rec) : null;
  } catch { return null; }
}

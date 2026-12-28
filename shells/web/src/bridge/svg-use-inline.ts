// SPDX-License-Identifier: MPL-2.0
/**
 * Replace each `<use>` that points inside its own document with a copy of what
 * it points at, BEFORE the SVG sanitiser runs.
 *
 * DOMPurify's SVG profile removes every `<use>`, because a `<use>` can name
 * another document. A drawing that repeats a petal, a leaf or a wheel through
 * `<use href="#petal">` then loses each repeat and keeps one stem: half the
 * picture, with no error. Generated SVG leans on `<use>` heavily, since a model
 * writes a shape once and places it many times.
 *
 * This pass does not loosen the sanitiser. It rewrites markup into plain
 * elements, and the sanitiser reads the result exactly as it reads any upload.
 * A `<use>` this pass leaves alone (another document, a `data:` URL, a missing
 * target, a cycle, a budget overrun) is still removed by the sanitiser, as before.
 *
 * What a copy keeps and loses:
 *  - geometry: `x`/`y` become a trailing `translate`, after the `<use>`'s own
 *    `transform`, which is the order the SVG specification gives;
 *  - a `<symbol>` target becomes a nested `<svg>` that carries its `viewBox`, at
 *    the `<use>`'s width and height (or 100% when it states none);
 *  - `id`s inside a copy are dropped so the document keeps one element per id.
 *    A `url(#...)` paint inside a copy still resolves to the original;
 *  - a stylesheet rule that selects `use` no longer matches. Rules that select
 *    by class still do, because the wrapper keeps the `<use>`'s attributes.
 */

/** Copies made per document. A drawing with more repeats keeps the rest as `<use>`. */
export const USE_INLINE_MAX_COPIES = 4000;
/** Elements written by all copies together, the guard against a doubling chain. */
export const USE_INLINE_MAX_NODES = 20_000;
/** How deep a `<use>` inside a copied target is followed. */
export const USE_INLINE_MAX_DEPTH = 8;
/** Markup longer than this is passed through untouched. */
export const USE_INLINE_MAX_CHARS = 4_000_000;

const SVG_NS = 'http://www.w3.org/2000/svg';
const XLINK_NS = 'http://www.w3.org/1999/xlink';
/** A plain user-unit length: `12`, `-3.5`, `1e2`, `4px`. Percentages are not rewritten. */
const PLAIN_LENGTH = /^\s*(-?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?)(?:px)?\s*$/i;

export interface UseInlineResult {
  /** The rewritten markup, or the input when nothing was rewritten. */
  markup: string;
  /** `<use>` elements replaced by a copy. */
  inlined: number;
  /** `<use>` elements left for the sanitiser to remove. */
  left: number;
}

interface DomTools {
  DOMParser: new () => { parseFromString(text: string, type: string): Document };
  XMLSerializer: new () => { serializeToString(node: Node): string };
}

function plain(value: string | null): number | null {
  if (value === null || value === '') return 0;
  const m = PLAIN_LENGTH.exec(value);
  return m ? Number(m[1]) : null;
}

function localTarget(use: Element): string | null {
  const href = use.getAttribute('href') ?? use.getAttributeNS(XLINK_NS, 'href') ?? use.getAttribute('xlink:href');
  if (href?.[0] !== '#' || href.length < 2) return null;
  return href.slice(1);
}

/**
 * Inline same-document `<use>` references. Never throws: markup this pass cannot
 * read (not well-formed XML, no DOM, over the size bound) comes back unchanged.
 */
export function inlineLocalUse(markup: string, tools?: Partial<DomTools>): UseInlineResult {
  const untouched: UseInlineResult = { markup, inlined: 0, left: 0 };
  if (markup.length > USE_INLINE_MAX_CHARS || !/<use[\s/>]/i.test(markup)) return untouched;
  const g = globalThis as Partial<DomTools>;
  const Parser = tools?.DOMParser ?? g.DOMParser;
  const Serializer = tools?.XMLSerializer ?? g.XMLSerializer;
  if (typeof Parser !== 'function' || typeof Serializer !== 'function') return untouched;

  let doc: Document;
  try {
    // An XML parse runs nothing: no script, no load, no fetch.
    doc = new Parser().parseFromString(markup, 'image/svg+xml');
  } catch {
    return untouched;
  }
  const root = doc.documentElement;
  if (root?.localName !== 'svg' || doc.getElementsByTagName('parsererror').length) return untouched;

  const byId = new Map<string, Element>();
  for (const el of Array.from(doc.getElementsByTagName('*'))) {
    const id = el.getAttribute('id');
    if (id && !byId.has(id)) byId.set(id, el);
  }

  let inlined = 0;
  let nodes = 0;
  let stopped = false;

  const expand = (use: Element, depth: number, chain: ReadonlySet<Element>): void => {
    if (stopped) return;
    const id = localTarget(use);
    const target = id === null ? undefined : byId.get(id);
    const x = plain(use.getAttribute('x'));
    const y = plain(use.getAttribute('y'));
    if (!target || x === null || y === null || chain.has(target) || target.contains(use) || depth > USE_INLINE_MAX_DEPTH) return;
    const size = target.getElementsByTagName('*').length + 2;
    if (inlined >= USE_INLINE_MAX_COPIES || nodes + size > USE_INLINE_MAX_NODES) {
      stopped = true;
      return;
    }

    const wrapper = doc.createElementNS(SVG_NS, 'g');
    for (const attr of Array.from(use.attributes)) {
      const name = attr.name;
      if (name === 'x' || name === 'y' || name === 'width' || name === 'height' || name === 'href' || name === 'xlink:href') continue;
      if (name === 'xmlns:xlink' || attr.namespaceURI === XLINK_NS) continue;
      wrapper.setAttribute(name, attr.value);
    }
    if (x !== 0 || y !== 0) {
      const own = (use.getAttribute('transform') ?? '').trim();
      wrapper.setAttribute('transform', `${own}${own ? ' ' : ''}translate(${x} ${y})`);
    }

    let copy: Element;
    if (target.localName === 'symbol') {
      copy = doc.createElementNS(SVG_NS, 'svg');
      for (const name of ['viewBox', 'preserveAspectRatio', 'class', 'style', 'fill', 'stroke', 'opacity']) {
        const v = target.getAttribute(name);
        if (v !== null) copy.setAttribute(name, v);
      }
      copy.setAttribute('width', use.getAttribute('width') ?? '100%');
      copy.setAttribute('height', use.getAttribute('height') ?? '100%');
      // A symbol clips to its viewport unless it says otherwise; so does a nested svg.
      for (const child of Array.from(target.childNodes)) copy.appendChild(child.cloneNode(true));
    } else {
      copy = target.cloneNode(true) as Element;
      if (target.localName === 'svg') {
        const w = use.getAttribute('width');
        const h = use.getAttribute('height');
        if (w !== null) copy.setAttribute('width', w);
        if (h !== null) copy.setAttribute('height', h);
      }
    }
    copy.removeAttribute('id');
    for (const el of Array.from(copy.getElementsByTagName('*'))) el.removeAttribute('id');

    wrapper.appendChild(copy);
    use.parentNode?.replaceChild(wrapper, use);
    inlined += 1;
    nodes += size;

    const next = new Set(chain);
    next.add(target);
    for (const inner of Array.from(copy.getElementsByTagName('use'))) expand(inner, depth + 1, next);
  };

  for (const use of Array.from(doc.getElementsByTagName('use'))) {
    // A `<use>` inside an earlier copy was handled with that copy.
    if (use.isConnected === false || !root.contains(use)) continue;
    expand(use, 1, new Set());
  }
  if (!inlined) return untouched;

  let out: string;
  try {
    out = new Serializer().serializeToString(root);
  } catch {
    return untouched;
  }
  return { markup: out, inlined, left: doc.getElementsByTagName('use').length };
}

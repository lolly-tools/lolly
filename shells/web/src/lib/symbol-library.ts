// SPDX-License-Identifier: MPL-2.0
/**
 * A brand's logos and icons as one file of `<symbol>` elements, the kind Inkscape and
 * Krita list in their symbol panels.
 *
 * Neither app reads a stylesheet per symbol, and two drawings may use the same class or
 * id, so each drawing is made to stand alone first: its rules become attributes and its
 * ids get a prefix. A symbol is still, so an animation is dropped and the drawing keeps
 * its resting shape. A drawing that needs more than shapes, paint and a slight blur (a
 * picture, live text) is left out, because a symbol that draws wrongly is worse than none.
 * The desktop app checks the result again before writing it anywhere (creative_apps.rs).
 */
import { inlineLocalUse } from '../bridge/svg-use-inline.ts';

export interface SymbolSource { name: string; svg: string }

const NS = 'http://www.w3.org/2000/svg';
const TAGS = new Set(['g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'defs', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'mask', 'pattern', 'filter', 'feGaussianBlur']);
/** Carried by an SVG file without changing how it draws. */
const SILENT = new Set(['title', 'desc', 'metadata', 'style']);
const PAINT = new Set(['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'opacity', 'clip-path', 'clip-rule', 'mask', 'stop-color', 'stop-opacity', 'color', 'display', 'visibility', 'filter', 'mix-blend-mode']);
const GEOMETRY = new Set(['d', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'fx', 'fy', 'width', 'height', 'points', 'transform', 'offset', 'id', 'viewBox', 'preserveAspectRatio', 'gradientUnits', 'gradientTransform', 'spreadMethod', 'clipPathUnits', 'maskUnits', 'maskContentUnits', 'patternUnits', 'patternContentUnits', 'patternTransform', 'filterUnits', 'primitiveUnits', 'stdDeviation', 'color-interpolation-filters']);
/** A blur past this share of the drawing is the drawing, and Krita shows it sharp. */
const MAX_BLUR = 0.01;
/** A drawing with more stylesheet than this is not a logo. */
const MAX_CSS = 50_000;
/** Declarations that a still drawing can lose. */
const HARMLESS = /^(-|font|text|letter|word|white|line-height|shape-|image-|color-|paint-order|isolation|enable-|overflow|cursor|pointer|transition|will-change|animation|transform-origin|transform-box)/;

type Rule = { selector: string; weight: number; body: string };

function rulesOf(css: string): Rule[] | null {
  if (css.length > MAX_CSS) return null;
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@(-\w+-)?keyframes[^{]*\{([^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  if (plain.includes('@')) return null;
  return plain.split('}').map(rule => rule.split('{')).filter(rule => rule.length === 2).flatMap(([selectors, body]) =>
    selectors!.split(',').map(one => {
      const selector = one.trim();
      const count = (re: RegExp): number => selector.match(re)?.length ?? 0;
      return { selector, weight: count(/#/g) * 100 + count(/[.[:]/g) * 10 + count(/(^|[\s>+~])[a-z]/gi), body: body! };
    }));
}

/** One drawing as the inside of a `<symbol>`, or null when it holds more than a symbol can.
 *  An id inside gets the symbol's own id and a dot, which no symbol's id has. */
function standalone(doc: Document, source: SymbolSource, id: string): Element | null {
  const parsed = new DOMParser().parseFromString(inlineLocalUse(source.svg).markup, 'image/svg+xml');
  const root = parsed.documentElement;
  if (root.localName !== 'svg' || parsed.querySelector('parsererror')) return null;

  const rules = rulesOf([...root.querySelectorAll('style')].map(el => el.textContent ?? '').join('\n'));
  if (!rules) return null;
  const set = new Map<Element, Map<string, string>>();
  const declare = (el: Element, body: string): boolean => body.split(';').every(part => {
    const at = part.indexOf(':');
    if (at < 0) return true;
    const name = part.slice(0, at).trim().toLowerCase();
    if (!PAINT.has(name)) return HARMLESS.test(name);
    const known = set.get(el) ?? new Map<string, string>();
    known.set(name, part.slice(at + 1).replace(/!important/i, '').trim());
    set.set(el, known);
    return true;
  });
  try {
    for (const rule of rules.map((r, i) => ({ ...r, i })).sort((a, b) => a.weight - b.weight || a.i - b.i)) {
      for (const el of [root, ...root.querySelectorAll('*')]) {
        if (el.matches(rule.selector) && !declare(el, rule.body)) return null;
      }
    }
  } catch { return null; }

  const box = root.getAttribute('viewBox') ?? `0 0 ${parseFloat(root.getAttribute('width') ?? '')} ${parseFloat(root.getAttribute('height') ?? '')}`;
  const view = box.trim().split(/[\s,]+/);
  if (view.length !== 4 || !view.every(one => one !== '' && Number.isFinite(Number(one)))) return null;

  const side = Math.max(...view.slice(2).map(Number));
  const value = (raw: string): string | null => {
    const text = raw.trim();
    if (/var\(|\/\/|\\|javascript:/i.test(text)) return null;
    if (!/url\(/i.test(text)) return text;
    const ref = /^url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/.exec(text);
    return ref ? `url(#${id}.${ref[1]!})` : null;
  };
  let fits = true;
  const copy = (from: Element, to: Element): void => {
    if (from !== root && !declare(from, from.getAttribute('style') ?? '')) fits = false;
    if (from === root) declare(from, from.getAttribute('style') ?? '');
    const attributes = new Map([...from.attributes].filter(a => PAINT.has(a.name) || (from !== root && GEOMETRY.has(a.name))).map(a => [a.name, a.value]));
    for (const [name, text] of set.get(from) ?? []) attributes.set(name, text);
    for (const [name, raw] of attributes) {
      const text = name === 'id' ? `${id}.${raw}` : name === 'filter' && !/^(none|url\()/.test(raw) ? null : value(raw);
      if (text === null) fits = false;
      // Read from a style only: it is a CSS property, never an SVG attribute.
      else if (name === 'mix-blend-mode') { if (/^[a-z-]+$/.test(text)) to.setAttribute('style', `mix-blend-mode:${text}`); else fits = false; }
      else to.setAttribute(name, text);
    }
    const link = from.getAttribute('href') ?? from.getAttribute('xlink:href');
    if (link && from !== root) { if (link.startsWith('#')) to.setAttribute('href', `#${id}.${link.slice(1)}`); else fits = false; }
    if (from.localName === 'feGaussianBlur' && !(parseFloat(from.getAttribute('stdDeviation') ?? '0') <= side * MAX_BLUR)) fits = false;
    for (const child of from.children) {
      if (SILENT.has(child.localName) || child.namespaceURI !== NS) continue;
      if (!TAGS.has(child.localName)) { fits = false; return; }
      copy(child, to.appendChild(doc.createElementNS(NS, child.localName)));
    }
  };
  const symbol = doc.createElementNS(NS, 'symbol');
  symbol.setAttribute('id', id);
  symbol.setAttribute('viewBox', view.join(' '));
  const title = symbol.appendChild(doc.createElementNS(NS, 'title'));
  title.textContent = source.name;
  // The root's own paint is inherited, and a symbol does not pass its own on.
  copy(root, symbol.appendChild(doc.createElementNS(NS, 'g')));
  return fits && symbol.querySelector('path, rect, circle, ellipse, line, polyline, polygon') ? symbol : null;
}

/** The library, or null when nothing in it can be a symbol. */
export function symbolLibrary(name: string, sources: readonly SymbolSource[]): string | null {
  const doc = new DOMParser().parseFromString(`<svg xmlns="${NS}"><title/><defs/></svg>`, 'image/svg+xml');
  const [title, defs] = [...doc.documentElement.children];
  title!.textContent = name;
  const used = new Set<string>();
  for (const source of sources) {
    const base = `lolly-${source.name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'symbol'}`.replace(/^lolly-lolly-/, 'lolly-');
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    const symbol = standalone(doc, source, id);
    if (!symbol) continue;
    used.add(id);
    defs!.append(symbol);
  }
  return used.size ? new XMLSerializer().serializeToString(doc.documentElement) : null;
}

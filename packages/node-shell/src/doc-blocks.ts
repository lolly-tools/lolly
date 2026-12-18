// SPDX-License-Identifier: MPL-2.0
/**
 * Shared DOM-to-DocBlock and Markdown-to-DocBlock lowering for browser and Node shells.
 *
 * `domToRichDoc` walks a rendered document DOM node (under native DOM or jsdom) and
 * produces `DocBlock[]` + `DocxMedia[]` for `writeDocx`. `markdownToRichDocx` lowers
 * Markdown prose directly into rich WordprocessingML bytes for headless `lolly write`.
 */

import {
  writeDocx,
  type DocBlock,
  type DocInline,
  type DocListItem,
  type DocTableCell,
  type DocxDoc,
  type DocxMedia,
} from '@lolly/engine';

/** One block of the flat heading/paragraph model `writeOdt` consumes. */
export interface FlatDocBlock {
  type: 'heading' | 'paragraph';
  level?: number;
  text: string;
}

/** Node types, spelled numerically so this module runs identically under jsdom. */
const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

const MAX_DEPTH = 16;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_MEDIA_BYTES = 32 * 1024 * 1024;

const clean = (s: string | null): string => (s ?? '').replace(/\s+/g, ' ').trim();
const collapse = (s: string): string => s.replace(/\s+/g, ' ');
const tagOf = (el: Element): string => el.tagName.toLowerCase();

const WRAPPERS: Record<string, 'strong' | 'em' | 'underline' | 'strike'> = {
  strong: 'strong',
  b: 'strong',
  em: 'em',
  i: 'em',
  u: 'underline',
  s: 'strike',
  strike: 'strike',
  del: 'strike',
};

function inlinesOfNodes(nodes: Node[], depth: number): DocInline[] {
  const out: DocInline[] = [];
  if (depth > MAX_DEPTH) return out;
  for (const node of nodes) {
    if (node.nodeType === TEXT_NODE) {
      const text = collapse(node.nodeValue ?? '');
      if (text) out.push({ type: 'text', text });
      continue;
    }
    if (node.nodeType !== ELEMENT_NODE) continue;
    const el = node as Element;
    const tag = tagOf(el);
    const wrap = WRAPPERS[tag];
    if (wrap) {
      const inner = inlinesOfInline(el, depth + 1);
      if (inner.length) out.push({ type: wrap, inlines: inner });
      continue;
    }
    switch (tag) {
      case 'code': {
        const text = collapse(el.textContent ?? '');
        if (text) out.push({ type: 'code', text });
        break;
      }
      case 'a': {
        const inner = inlinesOfInline(el, depth + 1);
        if (!inner.length) break;
        const href = el.getAttribute('href') ?? '';
        if (href) out.push({ type: 'link', href, inlines: inner });
        else out.push(...inner);
        break;
      }
      case 'br':
        out.push({ type: 'br' });
        break;
      case 'img':
      case 'picture':
      case 'figure':
      case 'svg':
      case 'script':
      case 'style':
        break;
      default:
        out.push(...inlinesOfInline(el, depth + 1));
    }
  }
  return out;
}

const inlinesOfInline = (el: Element, depth: number): DocInline[] =>
  inlinesOfNodes(Array.from(el.childNodes), depth);

function inlineText(nodes: DocInline[], depth = 0): string {
  if (depth > MAX_DEPTH) return '';
  let out = '';
  for (const n of nodes) {
    if (n.type === 'text' || n.type === 'code') out += n.text;
    else if (n.type === 'br') out += ' ';
    else if (n.type !== 'footnoteRef') out += inlineText(n.inlines, depth + 1);
  }
  return out;
}

const hasText = (nodes: DocInline[]): boolean => inlineText(nodes).trim().length > 0;

interface PendingImage {
  src: string;
  name: string;
  width?: number;
  height?: number;
}

const DATA_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/bmp': 'bmp',
  'image/tiff': 'tif',
  'image/svg+xml': 'svg',
};

function extOfSrc(src: string): string {
  const data = /^data:([^;,]+)/.exec(src);
  if (data) return DATA_EXT[data[1]!.toLowerCase()] ?? 'png';
  const m = /\.([a-z0-9]{1,8})$/i.exec(src.split(/[?#]/)[0] ?? '');
  return m?.[1] ? m[1].toLowerCase() : 'png';
}

function dataUrlBytes(src: string): Uint8Array | null {
  const m = /^data:[^,]*?(;base64)?,([\s\S]*)$/.exec(src);
  if (!m) return null;
  const body = m[2] ?? '';
  if (!m[1]) return new TextEncoder().encode(decodeURIComponent(body));
  const bin = atob(body);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function resolveMedia(images: PendingImage[]): Promise<DocxMedia[]> {
  const out: DocxMedia[] = [];
  let total = 0;
  for (const img of images) {
    try {
      let bytes = dataUrlBytes(img.src);
      if (!bytes) {
        const res = await fetch(img.src);
        if (!res.ok) continue;
        bytes = new Uint8Array(await res.arrayBuffer());
      }
      if (!bytes.length || bytes.length > MAX_IMAGE_BYTES || total + bytes.length > MAX_MEDIA_BYTES) continue;
      total += bytes.length;
      out.push({
        name: img.name,
        bytes,
        ...(img.width ? { width: img.width } : {}),
        ...(img.height ? { height: img.height } : {}),
      });
    } catch {
      // Unreadable external image is omitted while preserving the rest of the document.
    }
  }
  return out;
}

interface WalkCtx {
  blocks: DocBlock[];
  refs: Map<string, string>;
  images: PendingImage[];
}

const BLOCK_TAGS = /^(p|h[1-6]|ul|ol|table|pre|blockquote|figure|hr)$/;
const hasBlockChildren = (el: Element): boolean =>
  Array.from(el.children).some((c) => BLOCK_TAGS.test(tagOf(c)) || c.classList.contains('doc-table'));

function imageBlock(img: Element, ctx: WalkCtx): void {
  const src = img.getAttribute('src') ?? '';
  if (!src) return;
  let name = ctx.refs.get(src);
  if (!name) {
    name = `image${ctx.refs.size + 1}.${extOfSrc(src)}`;
    ctx.refs.set(src, name);
    const box = (img as HTMLElement).getBoundingClientRect?.();
    ctx.images.push({
      src,
      name,
      ...(box && box.width >= 1 ? { width: Math.round(box.width) } : {}),
      ...(box && box.height >= 1 ? { height: Math.round(box.height) } : {}),
    });
  }
  ctx.blocks.push({ type: 'image', ref: name, alt: img.getAttribute('alt') ?? '' });
}

function listItems(list: Element, level: number, items: DocListItem[], depth: number): void {
  for (const li of Array.from(list.children)) {
    if (tagOf(li) !== 'li') continue;
    const own = Array.from(li.childNodes).filter(
      (n) => !(n.nodeType === ELEMENT_NODE && /^(ul|ol)$/.test(tagOf(n as Element))),
    );
    const inlines = inlinesOfNodes(own, depth + 1);
    if (hasText(inlines)) items.push({ level, inlines });
    if (depth >= MAX_DEPTH) continue;
    for (const kid of Array.from(li.children)) {
      if (/^(ul|ol)$/.test(tagOf(kid))) listItems(kid, level + 1, items, depth + 1);
    }
  }
}

function cellOf(el: Element, depth: number): DocTableCell {
  const span = (attr: string): number | undefined => {
    const n = Number(el.getAttribute(attr));
    return Number.isFinite(n) && n > 1 ? Math.trunc(n) : undefined;
  };
  const colspan = span('colspan');
  const rowspan = span('rowspan');
  return {
    inlines: inlinesOfInline(el, depth + 1),
    ...(colspan ? { colspan } : {}),
    ...(rowspan ? { rowspan } : {}),
  };
}

function tableBlock(table: Element, depth: number): DocBlock | null {
  const trs = Array.from(
    table.querySelectorAll(':scope > tr, :scope > thead > tr, :scope > tbody > tr, :scope > tfoot > tr'),
  );
  const rows: DocTableCell[][] = [];
  let header: DocTableCell[] | undefined;
  let spans = false;
  for (const [i, tr] of trs.entries()) {
    const cells = Array.from(tr.querySelectorAll(':scope > th, :scope > td'));
    if (!cells.length) continue;
    const row = cells.map((c) => cellOf(c, depth));
    if (row.some((c) => c.colspan || c.rowspan)) spans = true;
    const isHead = tagOf(tr.parentElement ?? tr) === 'thead' || cells.every((c) => tagOf(c) === 'th');
    if (i === 0 && isHead && !header) header = row;
    else rows.push(row);
  }
  if (!header && !rows.length) return null;
  return { type: 'table', ...(header ? { header } : {}), rows, ...(spans ? { htmlSpans: true } : {}) };
}

function gridTableBlock(el: Element, depth: number): DocBlock | null {
  const cells = Array.from(el.querySelectorAll(':scope > .doc-cell'));
  if (!cells.length) return null;
  const cols = Math.max(1, Number(/repeat\((\d+)/.exec(el.getAttribute('style') ?? '')?.[1] ?? cells.length));
  const rows: DocTableCell[][] = [];
  for (let i = 0; i < cells.length; i += cols) {
    rows.push(cells.slice(i, i + cols).map((c) => ({ inlines: inlinesOfInline(c, depth + 1) })));
  }
  const first = cells.slice(0, cols);
  const header = first.length && first.every((c) => c.classList.contains('doc-cell-head')) ? rows.shift() : undefined;
  if (!header && !rows.length) return null;
  return { type: 'table', ...(header ? { header } : {}), rows };
}

function walkScope(scope: Element, ctx: WalkCtx, depth: number): void {
  if (depth > MAX_DEPTH) return;
  for (const el of Array.from(scope.children)) {
    const tag = tagOf(el);
    if (/^h[1-6]$/.test(tag)) {
      const inlines = inlinesOfInline(el, depth);
      if (hasText(inlines)) ctx.blocks.push({ type: 'heading', level: Number(tag[1]), inlines });
      continue;
    }
    switch (tag) {
      case 'p': {
        const inlines = inlinesOfInline(el, depth);
        if (hasText(inlines)) ctx.blocks.push({ type: 'para', inlines });
        break;
      }
      case 'ul':
      case 'ol': {
        const items: DocListItem[] = [];
        listItems(el, 0, items, depth);
        if (items.length) ctx.blocks.push({ type: 'list', ordered: tag === 'ol', items });
        break;
      }
      case 'blockquote': {
        const inlines = inlinesOfInline(el, depth);
        if (hasText(inlines)) ctx.blocks.push({ type: 'quote', inlines });
        break;
      }
      case 'pre': {
        const text = (el.querySelector(':scope > code') ?? el).textContent ?? '';
        const lang = /(?:^|\s)language-([\w+-]+)/.exec(
          el.className || el.querySelector(':scope > code')?.className || '',
        )?.[1];
        if (text.trim()) ctx.blocks.push({ type: 'code', ...(lang ? { lang } : {}), text: text.replace(/\n+$/, '') });
        break;
      }
      case 'table': {
        const block = tableBlock(el, depth);
        if (block) ctx.blocks.push(block);
        break;
      }
      case 'figure':
      case 'picture': {
        const img = el.querySelector('img');
        if (img) imageBlock(img, ctx);
        break;
      }
      case 'img':
        imageBlock(el, ctx);
        break;
      case 'hr':
      case 'script':
      case 'style':
        break;
      default: {
        if (el.classList.contains('doc-table')) {
          const block = gridTableBlock(el, depth);
          if (block) ctx.blocks.push(block);
          break;
        }
        if (hasBlockChildren(el)) {
          walkScope(el, ctx, depth + 1);
          break;
        }
        const inlines = inlinesOfInline(el, depth);
        if (hasText(inlines)) ctx.blocks.push({ type: 'para', inlines });
      }
    }
  }
}

function walk(root: Element): WalkCtx {
  const ctx: WalkCtx = { blocks: [], refs: new Map(), images: [] };
  const bodies = root.querySelectorAll('.doc-body');
  for (const scope of bodies.length ? Array.from(bodies) : [root]) walkScope(scope, ctx, 0);
  return ctx;
}

const titleOf = (blocks: DocBlock[]): string | undefined => {
  const first = blocks.find((b): b is Extract<DocBlock, { type: 'heading' }> => b.type === 'heading');
  return first ? clean(inlineText(first.inlines)) || undefined : undefined;
};

export async function domToRichDoc(
  root: Element,
): Promise<{ title?: string; blocks: DocBlock[]; media: DocxMedia[] }> {
  const ctx = walk(root);
  const title = titleOf(ctx.blocks);
  return { ...(title ? { title } : {}), blocks: ctx.blocks, media: await resolveMedia(ctx.images) };
}

function flatten(block: DocBlock): FlatDocBlock[] {
  switch (block.type) {
    case 'heading':
      return [{ type: 'heading', level: block.level, text: clean(inlineText(block.inlines)) }];
    case 'para':
    case 'quote':
      return [{ type: 'paragraph', text: clean(inlineText(block.inlines)) }];
    case 'list':
      return block.items.map((i) => ({ type: 'paragraph' as const, text: clean(inlineText(i.inlines)) }));
    case 'code':
      return [{ type: 'paragraph', text: clean(block.text) }];
    case 'table': {
      const rows = block.header ? [block.header, ...block.rows] : block.rows;
      return rows.map((r) => ({
        type: 'paragraph' as const,
        text: clean(r.map((c) => inlineText(c.inlines)).join(' ')),
      }));
    }
    default:
      return [];
  }
}

export function domToDocBlocks(root: Element): { title?: string; blocks: FlatDocBlock[] } {
  const rich = walk(root).blocks;
  const kept = rich.flatMap(flatten).filter((b) => b.text.length > 0);
  const title = kept.find((b) => b.type === 'heading')?.text;
  return { title, blocks: kept };
}

// ── Markdown → DocBlock[] → writeDocx (for headless CLI `lolly write --export=docx`) ──

const SAFE_HREF = /^(?:https?|mailto):/i;
const RE_HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const RE_HR = /^\s*([-*])(?:\s*\1){2,}\s*$/;
const RE_FENCE = /^\s*`{3,}/;
const RE_FENCE_CLOSE = /^\s*`{3,}\s*$/;
const RE_BULLET = /^(\s*)[-*+]\s+(.*)$/;
const RE_ORDERED = /^(\s*)\d+[.)]\s+(.*)$/;
const RE_QUOTE = /^\s*>\s?(.*)$/;
const RE_TABLE_SEP =
  /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$|^\s*\|(?:\s*:?-{3,}:?\s*\|)+\s*$/;

interface MdHit {
  index: number;
  length: number;
  type: 'code' | 'bold' | 'italic' | 'strike' | 'link';
  content: string;
  url?: string;
}

function firstInlineHit(src: string): MdHit | null {
  let best: MdHit | null = null;
  const consider = (hit: MdHit): void => {
    if (best === null || hit.index < best.index) best = hit;
  };
  const code = /(`+)([\s\S]*?)\1/.exec(src);
  if (code) consider({ index: code.index, length: code[0].length, type: 'code', content: code[2]!.replace(/^ | $/g, '') });
  const bs = /\*\*([\s\S]+?)\*\*/.exec(src);
  if (bs) consider({ index: bs.index, length: bs[0].length, type: 'bold', content: bs[1]! });
  const bu = /__([\s\S]+?)__/.exec(src);
  if (bu) consider({ index: bu.index, length: bu[0].length, type: 'bold', content: bu[1]! });
  const st = /~~([\s\S]+?)~~/.exec(src);
  if (st) consider({ index: st.index, length: st[0].length, type: 'strike', content: st[1]! });
  const ln = /\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/.exec(src);
  if (ln) consider({ index: ln.index, length: ln[0].length, type: 'link', content: ln[1]!, url: ln[2]! });
  const is = /(^|[^*])\*(?!\s)([^*]+?)\*(?!\*)/.exec(src);
  if (is) consider({ index: is.index + is[1]!.length, length: is[0].length - is[1]!.length, type: 'italic', content: is[2]! });
  const iu = /(^|[^_\w])_(?!\s)([^_]+?)_(?![_\w])/.exec(src);
  if (iu) consider({ index: iu.index + iu[1]!.length, length: iu[0].length - iu[1]!.length, type: 'italic', content: iu[2]! });
  return best;
}

function parseMdInlines(src: string, depth = 0): DocInline[] {
  if (depth > MAX_DEPTH || !src) return src ? [{ type: 'text', text: src }] : [];
  const out: DocInline[] = [];
  let rest = src;
  while (rest.length) {
    const hit = firstInlineHit(rest);
    if (!hit) {
      out.push({ type: 'text', text: rest });
      break;
    }
    if (hit.index > 0) out.push({ type: 'text', text: rest.slice(0, hit.index) });
    if (hit.type === 'code') out.push({ type: 'code', text: hit.content });
    else if (hit.type === 'bold') out.push({ type: 'strong', inlines: parseMdInlines(hit.content, depth + 1) });
    else if (hit.type === 'italic') out.push({ type: 'em', inlines: parseMdInlines(hit.content, depth + 1) });
    else if (hit.type === 'strike') out.push({ type: 'strike', inlines: parseMdInlines(hit.content, depth + 1) });
    else {
      const inner = parseMdInlines(hit.content, depth + 1);
      if (hit.url && SAFE_HREF.test(hit.url)) out.push({ type: 'link', href: hit.url, inlines: inner });
      else out.push(...inner);
    }
    rest = rest.slice(hit.index + hit.length);
  }
  return out;
}

function splitPipeCells(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/(?<!\\)\|$/, '');
  const cells: string[] = [];
  let cur = '';
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] === '\\' && trimmed[i + 1] === '|') {
      cur += '|';
      i++;
    } else if (trimmed[i] === '|') {
      cells.push(cur.trim());
      cur = '';
    } else cur += trimmed[i]!;
  }
  cells.push(cur.trim());
  return cells;
}

const isTableAt = (lines: string[], idx: number): boolean =>
  idx + 1 < lines.length && lines[idx]!.includes('|') && RE_TABLE_SEP.test(lines[idx + 1]!);

export function markdownToDocBlocks(markdown: string): DocBlock[] {
  const lines = String(markdown).replace(/\r\n?/g, '\n').split('\n');
  const blocks: DocBlock[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    if (!line.trim()) {
      i++;
      continue;
    }
    if (RE_FENCE.test(line)) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !RE_FENCE_CLOSE.test(lines[i]!)) {
        body.push(lines[i]!);
        i++;
      }
      i++;
      blocks.push({ type: 'code', text: body.join('\n') });
      continue;
    }
    const h = line.match(RE_HEADING);
    if (h) {
      blocks.push({ type: 'heading', level: h[1]!.length, inlines: parseMdInlines(h[2]!) });
      i++;
      continue;
    }
    if (RE_HR.test(line)) {
      blocks.push({ type: 'para', inlines: [{ type: 'text', text: '---' }] });
      i++;
      continue;
    }
    const ul = line.match(RE_BULLET);
    const ol = ul ? null : line.match(RE_ORDERED);
    if (ul || ol) {
      const ordered = !!ol;
      const items: DocListItem[] = [];
      while (i < lines.length) {
        const curLine = lines[i]!;
        const m = ordered ? curLine.match(RE_ORDERED) : curLine.match(RE_BULLET);
        if (!m) break;
        const indent = (/^[\t ]*/.exec(curLine)?.[0] ?? '').replace(/\t/g, '  ').length;
        items.push({ level: Math.floor(indent / 2), inlines: parseMdInlines(m[2]!) });
        i++;
      }
      blocks.push({ type: 'list', ordered, items });
      continue;
    }
    if (RE_QUOTE.test(line)) {
      const inner: string[] = [];
      while (i < lines.length && RE_QUOTE.test(lines[i]!)) {
        inner.push(lines[i]!.match(RE_QUOTE)![1]!);
        i++;
      }
      blocks.push({ type: 'quote', inlines: parseMdInlines(inner.join(' ').trim()) });
      continue;
    }
    if (isTableAt(lines, i)) {
      const header = splitPipeCells(line).map((c) => ({ inlines: parseMdInlines(c) }));
      i += 2;
      const rows: DocTableCell[][] = [];
      while (
        i < lines.length &&
        lines[i]!.trim() &&
        lines[i]!.includes('|') &&
        !RE_HEADING.test(lines[i]!) &&
        !RE_FENCE.test(lines[i]!) &&
        !RE_QUOTE.test(lines[i]!)
      ) {
        rows.push(splitPipeCells(lines[i]!).map((c) => ({ inlines: parseMdInlines(c) })));
        i++;
      }
      blocks.push({ type: 'table', header, rows });
      continue;
    }
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i]!.trim() &&
      !RE_HEADING.test(lines[i]!) &&
      !RE_HR.test(lines[i]!) &&
      !RE_FENCE.test(lines[i]!) &&
      !RE_BULLET.test(lines[i]!) &&
      !RE_ORDERED.test(lines[i]!) &&
      !RE_QUOTE.test(lines[i]!) &&
      !isTableAt(lines, i)
    ) {
      para.push(lines[i]!.trim());
      i++;
    }
    blocks.push({ type: 'para', inlines: parseMdInlines(para.join(' ')) });
  }
  return blocks;
}

/** Lower Markdown text directly into rich WordprocessingML `.docx` bytes. */
export function markdownToRichDocx(
  markdown: string,
  opts: { title?: string; meta?: DocxDoc['meta'] } = {},
): Uint8Array {
  const blocks = markdownToDocBlocks(markdown);
  const derivedTitle = opts.title?.trim() || titleOf(blocks);
  return writeDocx({
    ...(derivedTitle ? { title: derivedTitle } : {}),
    blocks,
    ...(opts.meta !== undefined ? { meta: opts.meta } : {}),
  });
}

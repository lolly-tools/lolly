// SPDX-License-Identifier: MPL-2.0
// ── HTML DOM → Markdown ───────────────────────────────────────────────────────
// A structural serializer (headings, nested lists, GFM tables, code, blockquote,
// hr, links, emphasis) so ANY text tool that declares the `md` format gets a
// faithful markdown export from its rendered DOM - no per-tool serializer needed.
// (Tools wanting model-derived, CLI-working output ship a template.md instead.)
//
// THIS IS THE DOM → MARKDOWN DIRECTION, and the only one of the four converters in
// the repo that reads a rendered DOM and writes markdown:
//   • engine/src/doc-md.ts mdFromBlocks takes doc-model blocks, not a DOM, and under
//     different rules: it escapes markdown punctuation in running text and prints
//     every ordered item as "1.", where the walk below escapes nothing and counts.
//     One DOM through both paths gives two different files, so they are not a pair
//     waiting to be merged.
//   • engine/src/doc-md.ts htmlFromBlocks, engine/src/template.ts's {{markdown}}
//     helper and shells/web/src/lib/markdown.ts all run the other way (model or
//     text → HTML).
//   • bridge/doc-blocks.ts lowers this same DOM to doc-model blocks for the docx and
//     odt writers. Same input, different output model, still not this path.
const mdSkip = (el: Element): boolean =>
  el.getAttribute('aria-hidden') === 'true' || el.hasAttribute('data-export-hide');
function mdFenceFor(code: string): string {
  let longest = 0, run = 0;
  for (const ch of code) { if (ch === '`') { if (++run > longest) longest = run; } else run = 0; }
  return '`'.repeat(Math.max(3, longest + 1));
}
/** Inline serialization: text + emphasis + code + links. */
function mdInlineDom(node: Node): string {
  if (node.nodeType === 3) return node.textContent ?? '';
  if (node.nodeType !== 1) return '';
  const el = node as Element;
  if (mdSkip(el)) return '';
  const tag = el.tagName.toLowerCase();
  if (tag === 'br') return '  \n';
  if (tag === 'style' || tag === 'script' || tag === 'img') return '';
  const inner = [...el.childNodes].map(mdInlineDom).join('');
  switch (tag) {
    case 'strong': case 'b': return inner.trim() ? `**${inner}**` : '';
    case 'em': case 'i': return inner.trim() ? `*${inner}*` : '';
    case 'del': case 's': return inner.trim() ? `~~${inner}~~` : '';
    case 'code': return inner ? '`' + inner + '`' : '';
    case 'a': { const h = el.getAttribute('href'); return h && /^(https?:|mailto:|#|\/)/i.test(h) ? `[${inner}](${h})` : inner; }
    default: return inner;
  }
}
function mdListDom(el: Element, ordered: boolean, depth: number): string {
  const indent = '  '.repeat(depth);
  let out = '', n = 0;
  for (const li of [...el.children]) {
    if (li.tagName.toLowerCase() !== 'li' || mdSkip(li)) continue;
    n++;
    let lead = '', nested = '';
    for (const c of [...li.childNodes]) {
      const ct = c.nodeType === 1 ? (c as Element).tagName.toLowerCase() : '';
      if (ct === 'ul' || ct === 'ol') nested += mdListDom(c as Element, ct === 'ol', depth + 1);
      else lead += mdInlineDom(c);
    }
    out += indent + (ordered ? `${n}. ` : '- ') + lead.trim() + '\n' + nested;
  }
  return out;
}
function mdTableDom(el: Element): string {
  const rows = [...el.querySelectorAll('tr')];
  if (!rows.length) return '';
  const cellsOf = (tr: Element): string[] => [...tr.children]
    .filter(c => /^(td|th)$/.test(c.tagName.toLowerCase()))
    .map(c => mdInlineDom(c).replace(/\|/g, '\\|').replace(/\n/g, ' ').trim());
  const grid = rows.map(cellsOf);
  const cols = Math.max(...grid.map(r => r.length));
  let out = '';
  grid.forEach((r, ri) => {
    while (r.length < cols) r.push('');
    out += '| ' + r.join(' | ') + ' |\n';
    if (ri === 0) out += '| ' + Array(cols).fill('---').join(' | ') + ' |\n';
  });
  return out + '\n';
}
const MD_BLOCK_TAGS = /^(h[1-6]|p|ul|ol|table|blockquote|pre|hr|div|section|article|header|footer|main|figure|figcaption|li)$/;
function mdBlockDom(node: Node, depth = 0): string {
  if (node.nodeType === 3) { const t = (node.textContent ?? '').replace(/\s+/g, ' '); return t.trim() ? t.trim() + '\n\n' : ''; }
  if (node.nodeType !== 1) return '';
  const el = node as Element;
  if (mdSkip(el)) return '';
  const tag = el.tagName.toLowerCase();
  switch (tag) {
    case 'style': case 'script': case 'img': case 'br': return '';
    case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6': {
      const t = mdInlineDom(el).trim(); return t ? '#'.repeat(+tag[1]!) + ' ' + t + '\n\n' : '';
    }
    case 'p': { const t = mdInlineDom(el).trim(); return t ? t + '\n\n' : ''; }
    case 'blockquote': {
      const inner = [...el.childNodes].map(c => mdBlockDom(c)).join('').trim();
      return inner ? inner.split('\n').map(l => l ? '> ' + l : '>').join('\n') + '\n\n' : '';
    }
    case 'pre': { const code = el.textContent ?? ''; const f = mdFenceFor(code); return f + '\n' + code.replace(/\n+$/, '') + '\n' + f + '\n\n'; }
    case 'hr': return '---\n\n';
    case 'ul': return mdListDom(el, false, depth) + (depth === 0 ? '\n' : '');
    case 'ol': return mdListDom(el, true, depth) + (depth === 0 ? '\n' : '');
    case 'table': return mdTableDom(el);
    default: {
      // A container: recurse if it holds block children, else treat it as one paragraph.
      const hasBlockChild = [...el.children].some(c => MD_BLOCK_TAGS.test(c.tagName.toLowerCase()));
      if (!hasBlockChild) { const t = mdInlineDom(el).trim(); return t ? t + '\n\n' : ''; }
      return [...el.childNodes].map(c => mdBlockDom(c, depth)).join('');
    }
  }
}
export function renderMarkdown(node: Element): Blob {
  const md = mdBlockDom(node).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return new Blob([md + '\n'], { type: 'text/markdown' });
}

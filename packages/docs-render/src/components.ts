// SPDX-License-Identifier: MPL-2.0
// Reading components (plan 277 step 3): admonitions, disclosures and the code block
// wrapper. Pure string assembly. render.ts parses the fences, renders titles and bodies
// through the shared inline/block passes and hands the finished pieces here, so this
// module needs no rendering context and imports nothing that imports it back.
//
// Authoring, allowlisted and nothing else:
//   ::: note Title          a prerequisite or scope the reader needs before acting
//   ::: warning Title       a concrete consequence of the next action
//   ::: check Title         an observable result that shows the step worked
//   ::: details Title       optional depth, closed by default
//   :::
// and the layout pieces assembled here for render.ts: the `::: logos` strip, the
// `::: steps` row, the `::: pillars` cards, the `::: try` strip of finished pieces and the
// large icon that opens a section.
// Styles: shells/web/src/styles/parts/docs-components.css. Behaviour (Copy, feedback,
// opening a disclosure from a link): docs/reader/enhance.ts.
import type { ExampleResolution } from './context.ts';
import { escAttr } from './esc.ts';

export const NOTE_KINDS = ['note', 'warning', 'check'] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];
export type ComponentKind = NoteKind | 'details';

/** Sprite keys for each glyph. An admonition opens with a large two-tone Etiquette icon
 *  (docs/etiquette-icons.ts), painted in the theme's colours like a section icon; a
 *  disclosure keeps the app's small stroke glyph (shells/web/src/lib/icons.ts). */
export const COMPONENT_GLYPH: Record<ComponentKind, string> = {
  note: 'eti-info',
  warning: 'eti-warning',
  check: 'eti-circle-check',
  details: 'adm-more',
};

/** `note Some title` → { kind, title }, or null when the label is not a component. */
export function parseComponentFence(label: string): { kind: ComponentKind; title: string } | null {
  const m = /^(note|warning|check|details)(?:\s+(.*))?$/.exec(label.trim());
  if (!m) return null;
  return { kind: m[1] as ComponentKind, title: (m[2] ?? '').trim() };
}

/** A heading inside a component body would take a positional `section-N` id in
 *  non-Latin locales that collides with the page's own, and it breaks the reading
 *  order a note or disclosure is meant to keep. Code fences are skipped. */
export function bodyHasHeading(body: string): boolean {
  let inFence = false;
  for (const line of body.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) { inFence = !inFence; continue; }
    if (!inFence && /^#{1,6}\s/.test(line)) return true;
  }
  return false;
}

export interface NoteParts {
  kind: NoteKind;
  /** The visually hidden kind word, already translated ("Note", "Warning", "Check"). */
  kindWord: string;
  titleHtml: string;
  bodyHtml: string;
  glyph: string;
}

/** An admonition. role="note" rather than <aside>: /info's article is a <main> and the
 *  app's is an <article>, and an aside would become a complementary landmark in one
 *  host only. */
export function noteBlock(p: NoteParts): string {
  return `<div class="doc-note doc-note--${p.kind}" role="note">`
    + `<span class="doc-note-glyph" aria-hidden="true">${p.glyph}</span>`
    + `<div class="doc-note-main"><div class="doc-note-title"><span class="doc-visually-hidden">${p.kindWord}: </span>${p.titleHtml}</div>`
    + `<div class="doc-note-body">${p.bodyHtml}</div></div></div>`;
}

export interface DetailsParts {
  id: string;
  titleHtml: string;
  bodyHtml: string;
  glyph: string;
  chevron: string;
}

/** A native disclosure. Expanded state stays in <details open>; no second ARIA flag. */
export function detailsBlock(p: DetailsParts): string {
  return `<details class="doc-details" id="${escAttr(p.id)}">`
    + `<summary><span class="doc-details-glyph" aria-hidden="true">${p.glyph}</span>`
    + `<span class="doc-details-title">${p.titleHtml}</span>`
    + `<span class="doc-details-chev" aria-hidden="true">${p.chevron}</span></summary>`
    + `<div class="doc-details-body">${p.bodyHtml}</div></details>`;
}

/** One mark in a `::: logos` strip: the image, already rendered with an empty alt, and its
 *  name, already escaped. */
export interface LogoMark { imgHtml: string; nameHtml: string }

/** The marks a page is about, in a row that wraps: each on a light plate, so a vendor's
 *  own colours read on every theme, followed by the mark's name. A list, so a screen
 *  reader hears each name once. */
export function logoStrip(marks: readonly LogoMark[]): string {
  return `<ul class="md-logos">${marks.map(m => `<li><span class="md-logo">${m.imgHtml}</span><span class="md-logo-name">${m.nameHtml}</span></li>`).join('')}</ul>`;
}

/** `::: steps`: an icon list in reading order. The list becomes an ordered one, so the
 *  order is in the markup and not only in the layout. */
export function stepsBlock(bodyHtml: string): string {
  const one = bodyHtml.startsWith('<ul class="icon-list">') && bodyHtml.indexOf('</ul>') === bodyHtml.length - '</ul>'.length;
  const ordered = one
    ? `<ol class="icon-list">${bodyHtml.slice('<ul class="icon-list">'.length, -'</ul>'.length)}</ol>`
    : bodyHtml;
  return `<div class="md-steps">${ordered}</div>`;
}

export interface PillarParts {
  /** The figure's inline SVG, or '' when the card has none. */
  art: string;
  /** The figure's credential mark, or ''. */
  credential: string;
  bodyHtml: string;
}

/** `::: pillars`: one row of cards, each a picture over its heading and words. A small
 *  arrow on each picture after the first joins it to the one before, so the row reads as
 *  one journey. A screen reader skips the picture and the arrow and reads the headings. */
export function pillarsBlock(cards: PillarParts[], arrow: string): string {
  return `<div class="md-pillars"><div class="md-pillars-row">${cards.map((card, n) => {
    const join = n && arrow ? `<span class="md-pillar-link" aria-hidden="true">${arrow}</span>` : '';
    const art = card.art
      ? `<div class="md-pillar-art">${join}<div class="md-pillar-pic" aria-hidden="true">${card.art}</div>${card.credential}</div>`
      : '';
    return `<div class="md-pillar">${art}<div class="md-pillar-body">${card.bodyHtml}</div></div>`;
  }).join('')}</div></div>`;
}

/** `::: try`: finished pieces, each a link that opens the tool with the same values. The
 *  pictures share one height in a row. Each item carries its picture's width to height
 *  ratio and takes that share of the row. */
export function tryStrip(items: readonly ExampleResolution[]): string {
  // One piece shown several ways needs its tool named once, by the page.
  const oneTool = items.length > 1 && items.every(e => e.tool === items[0]!.tool);
  const cards = items.map(e => {
    const ratio = (e.width / e.height).toFixed(4);
    return `<li style="--r:${ratio}"><a class="md-try-link" href="${escAttr(e.href)}">`
      + `<span class="md-try-pic"><img src="${escAttr(e.src)}" alt="${escAttr(e.alt)}" width="${e.width}" height="${e.height}" loading="lazy" decoding="async"></span>`
      + `<span class="md-try-name">${escAttr(e.title)}</span>${oneTool ? '' : `<span class="md-try-tool">${escAttr(e.tool)}</span>`}</a></li>`;
  });
  return `<ul class="md-try${items.length > 4 ? ' md-try--many' : items.length === 1 ? ' md-try--one' : ''}">${cards.join('')}</ul>`;
}

/** The large two-tone icon that opens a section (`<!--i:eti-…-->` on a line of its own,
 *  before the heading). Decoration only: the heading that follows says what the section is. */
export function sectionIcon(glyph: string): string {
  return glyph ? `<div class="md-section-icon" aria-hidden="true">${glyph}</div>` : '';
}

/** A fence info string: the first token is the language, restricted to a safe
 *  alphabet; later tokens are allowlisted flags. Anything else is dropped rather
 *  than written into a class attribute. */
export const FENCE_FLAGS = ['no-copy', 'wrap'] as const;
export function parseFenceInfo(info: string): { lang: string; flags: Set<string> } {
  const [first = '', ...rest] = info.trim().split(/\s+/).filter(Boolean);
  const lang = /^[a-z0-9+#._-]+$/i.test(first) ? first : '';
  const flags = new Set(rest.filter(f => (FENCE_FLAGS as readonly string[]).includes(f)));
  return { lang, flags };
}

/** The toolbar label for a fence language. Proper names stay as they are; the words go
 *  through the render context's t(). */
const FENCE_PROPER: Record<string, string> = {
  json: 'JSON', jsonc: 'JSON', js: 'JavaScript', ts: 'TypeScript', html: 'HTML', css: 'CSS', yaml: 'YAML',
  yml: 'YAML', xml: 'XML', svg: 'SVG', ini: 'INI', toml: 'TOML', nginx: 'nginx', dockerfile: 'Dockerfile',
  csv: 'CSV', handlebars: 'Handlebars', md: 'Markdown', markdown: 'Markdown', diff: 'Diff',
};
const FENCE_WORD: Record<string, string> = {
  bash: 'Terminal', sh: 'Terminal', shell: 'Terminal', zsh: 'Terminal',
  console: 'Terminal output', text: 'Text', output: 'Output',
};
/** Every word the components pass through the render context's t(), for the site
 *  translation corpus (scripts/translate.ts extractSiteKeys), which cannot see a call
 *  whose argument is not a literal. */
export const RENDER_WORDS: readonly string[] = [
  'Note', 'Warning', 'Check', ...new Set(Object.values(FENCE_WORD)), 'Code',
];

/** Output and plain text are read, not reused, so they carry no Copy; neither does an
 *  unlabelled fence, which in this corpus is usually a directory tree or a transcript. */
const FENCE_NO_COPY = new Set(['', 'console', 'text', 'output']);
/** Shell examples copy as commands: prompts, output and comments are left out, because a
 *  comment line pasted into zsh (the macOS default, where comments are off) is an error. */
const FENCE_SHELL = new Set(['bash', 'sh', 'shell', 'zsh']);

export function fenceLabel(lang: string, t: (en: string) => string): string {
  return FENCE_PROPER[lang] ?? t(FENCE_WORD[lang] ?? 'Code');
}
export function fenceCopies(lang: string, flags: Set<string>): boolean {
  return !flags.has('no-copy') && !FENCE_NO_COPY.has(lang);
}
/** How Copy reads a block: 'shell' copies the commands, 'exact' the text as shown. */
export function fenceCopyMode(lang: string): 'shell' | 'exact' {
  return FENCE_SHELL.has(lang) ? 'shell' : 'exact';
}

export interface CodeParts {
  lang: string;
  label: string;
  copy: boolean;
  /** 'shell' when Copy should give the commands only (see fenceCopyMode). */
  copyMode?: 'shell' | 'exact';
  wrap: boolean;
  codeHtml: string;
  /** True when codeHtml already holds the wrap tokens (shell-highlight.ts codeRunsHtml). */
  wrapped?: boolean;
}

/** A code block. The bar holds no text: its label is data, drawn by CSS, so search
 *  and the model index read the page exactly as before. The enhancer
 *  (shells/web/src/lib/docs-enhance.ts) adds Copy to blocks marked data-copy. */
export function codeBlock(p: CodeParts): string {
  const label = escAttr(p.label);
  // A wrapping block may break only between arguments: each whitespace-separated token
  // is held together, because a browser also breaks after a hyphen and would strand a
  // flag's "--" at a line end. The text, and so the copy, is unchanged.
  const codeHtml = p.wrap && !p.wrapped ? p.codeHtml.replace(/\S+/g, (tok) => `<span class="doc-code-token">${tok}</span>`) : p.codeHtml;
  const copy = p.copy ? ` data-copy="${p.copyMode === 'shell' ? 'shell' : ''}"` : '';
  return `<div class="doc-code" data-label="${label}"${copy}${p.wrap ? ' data-wrap=""' : ''}>`
    + `<div class="doc-code-bar" data-label="${label}"></div>`
    + `<pre tabindex="0" role="group" aria-label="${label}"><code${p.lang ? ` class="language-${escAttr(p.lang)}"` : ''}>${codeHtml}</code></pre></div>`;
}

/** True when rendered HTML holds a block the enhancer gives Copy, in either copy mode.
 *  The static build carries the Copy words only on such pages, so it asks this module,
 *  which writes the marker, rather than matching one spelling of the marker. */
export function hasCopyBlock(html: string): boolean {
  return /\sdata-copy="(?:shell)?"/.test(html);
}

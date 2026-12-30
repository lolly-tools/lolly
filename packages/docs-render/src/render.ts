// The shared docs body renderer: the inline pass and the block loop, plus the two
// fence handlers (::: showcase / ::: figure). Ported verbatim from docs/build.ts, with
// every impure call routed through the injected DocsRenderContext so the static build
// and the in-app docs view emit byte-identical markup. The essential bits - inline()'s
// pass order, mdToHtml's headingOrdinal locality, and the ::: fence depth counter - are
// preserved exactly. See plan this-is-a-very-sparkling-eich, M0b.

import { esc } from './esc.ts';
import { PROV_SEAL, headingId, parseCells, stripAuthoringComments } from './markdown.ts';
import { COMPONENT_GLYPH, bodyHasHeading, codeBlock, detailsBlock, fenceCopies, fenceCopyMode, fenceLabel, logoStrip, noteBlock, parseComponentFence, parseFenceInfo, pillarsBlock, sectionIcon, stepsBlock, tryStrip } from './components.ts';
import { renderCredential } from './credential.ts';
import { codeRunsHtml, isShellLang, shellRuns } from './shell-highlight.ts';
import { highlightCodeRuns } from './code-highlight.ts';
import { parseFigureFence, figureBlock } from './art.ts';
import type { DocsRenderContext } from './context.ts';

// The "Try it in the app" link that trails a shot wrapper. ctx.tryLink returns the route
// (only when the recipe opted in AND the route is domain-relative), or null.
function shotTry(file: string, ctx: DocsRenderContext): string {
  const link = ctx.tryLink(file);
  return link ? `<a class="shot-try" href="${esc(link.route)}">${esc(ctx.t('Try it in the app'))}</a>` : '';
}

// A picture-list item: an image first, then its caption. `<!--g:light|dark|brand-->`
// before the image sets the plate a mark is drawn for (a reverse mark needs a dark one),
// and `<!--g:phone|duo|cover|tablet|laptop-->` draws that device around a screenshot.
const PICTURE_GROUND = /^<!--g:(light|dark|brand|phone|duo|cover|tablet|laptop)-->\s*/;
const DEVICE = /^(?:phone|duo|cover|tablet|laptop)$/;
const PICTURE_ITEM = /^(!\[[^\]]*\]\([^)\s]+\))\s*([\s\S]*)$/;
// `::: intro <icon>`: a subject page's opening paragraph, led by the subject's doc icon.
const INTRO_FENCE = /^intro(?:\s+([a-z0-9-]+))?$/;
// `::: try <example-id> …`: finished pieces from docs/examples that open in the app.
const TRY_FENCE = /^try((?:\s+[a-z0-9][a-z0-9-]*)+)$/;
// `::: pillars <figure-id> …`: the few things a page stands on, as one row of cards.
const PILLARS_FENCE = /^pillars((?:\s+[a-z0-9][a-z0-9-]*)*)$/;

export function inline(text: string, ctx: DocsRenderContext): string {
  let s = esc(text);
  // One fact the recipe carries that the rewritten `src` cannot: the dark twin to pair
  // with. Collected in the recipe pass below and read by the wrapper pass in the same
  // call, so a plain local map is the whole mechanism.
  const darkFor = new Map<string, string>();
  // An inline code span that IS an app route becomes a link to it. Deliberately narrow:
  // the span must be a WHOLE route and nothing else, so placeholder forms stay plain text.
  s = s.replace(/`([^`]+)`/g, (_m: string, code: string) => {
    const route = /^(#\/[\w/?=&%.,+-]*|\/t\/[\w/?=&%.,+-]+)$/.test(code)
      ? (code.startsWith('#') ? `/${code}` : code)
      : null;
    return route ? `<a href="${route}"><code>${code}</code></a>` : `<code>${code}</code>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  // Screenshot recipes: an image whose URL is a url-shot tool link IS the shot's recipe;
  // the page serves the committed baseline at /info/shots/<filename>.<format>. The param
  // is `recipe`, NOT `src` - a `src` param would shadow the wrapper pass's darkFor key.
  s = s.replace(/(!\[[^\]]*\]\()(\/t\/url-shot\?[^)\s]+)(\))/g, (_m, pre: string, recipe: string, post: string) => {
    // The body is HTML-escaped by now, so the query separators read `&amp;`; restore them.
    const q = new URLSearchParams(recipe.slice(recipe.indexOf('?') + 1).replace(/&amp;/g, '&'));
    const slug = q.get('filename');
    const ext = (q.get('format') || 'svg').toLowerCase();
    if (!slug) return `${pre}${recipe}${post}`;
    const file = ctx.localizedShot(slug, ext) ?? `${slug}.${ext}`;
    const shotSrc = `/info/shots/${file}`;
    const dark = ctx.darkShot(file);
    if (dark) darkFor.set(shotSrc, `/info/shots/${dark}`);
    return `${pre}${shotSrc}${post}`;
  });

  // Provenance pills: `%entity{…}` `%sig{…}` `%act{…}` `%file{…}` `%detail{…}`. Nesting is
  // one level, resolved inner-first by re-running until the text stops changing.
  for (let pass = 0; pass < 4; pass++) {
    const next = s.replace(/%(entity|sig|act|file|detail)\{([^{}]*)\}/g,
      (_m, kind: string, txt: string) => `<span class="prov-pill prov-${kind}">${kind === 'sig' ? PROV_SEAL : ''}${txt}</span>`);
    if (next === s) break;
    s = next;
  }
  const leftover = /%(entity|sig|act|file|detail)\{/.exec(s);
  if (leftover) console.warn(`⚠  unrendered provenance marker "%${leftover[1]}{" - check for an unclosed brace or deeper nesting`);

  // Images before links, or the link regex eats `[alt](url)` and strands the `!`. The alt
  // is STRIPPED of markup first (inline code/emphasis already ran).
  s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt: string, src: string) =>
    `<img src="${src}" alt="${alt.replace(/<[^>]*>/g, '').replace(/"/g, '&quot;')}" loading="lazy">`);
  // A screenshot gets a wrapper: a positioned parent for the settle motion + credential.
  s = s.replace(/<img src="(\/info\/shots\/[^"]+)"([^>]*)>/g, (_m, src: string, rest: string) => {
    const file = src.slice('/info/shots/'.length);
    const size = ctx.shotSize(file);
    const dims = size ? ` width="${size.w}" height="${size.h}"` : '';
    // The dark twin ships as a SECOND <img> (the site's dark mode is a class the reader
    // toggles, so a `prefers-color-scheme` source would ignore that toggle).
    const explicitDark = ctx.darkShot(file);
    const darkSrc = darkFor.get(src) ?? (explicitDark ? `/info/shots/${explicitDark}` : undefined);
    let twin = '';
    if (darkSrc) {
      const dfile = darkSrc.slice('/info/shots/'.length);
      const dsize = ctx.shotSize(dfile);
      // Measured from the DARK file, never reused (the 0x0 deadlock).
      const ddims = dsize ? ` width="${dsize.w}" height="${dsize.h}"` : '';
      // Its OWN credential: the two files are separately signed.
      twin = `<img class="shot-alt" src="${darkSrc}"${ddims}${rest}>`
        + renderCredential(ctx.credential(dfile), { file: dfile, extraClass: 'shot-cred--alt', fromPresent: false }, ctx);
    }
    const cls = `shot${darkSrc ? ' shot--dual' : ''}`;
    // The size as data for the stylesheet: the frame keeps the screenshot's final size
    // before a lazy image arrives. Without it an unloaded screenshot measured 0x0, the page
    // grew under the reader as images loaded, and a link to a section stopped thousands of
    // pixels short of its heading.
    const reserve = size ? ` style="--shot-w:${size.w};--shot-h:${size.h}"` : '';
    return `<span class="${cls}" data-shot="${src}"${darkSrc ? ` data-shot-dark="${darkSrc}"` : ''}${reserve}>`
      + `<img src="${src}"${dims}${rest}>`
      + renderCredential(ctx.credential(file), { file, extraClass: '', fromPresent: false }, ctx)
      + `${twin}</span>${shotTry(file, ctx)}`;
  });
  // Diagram recipes reopen the source and look. A verify mark requires a credential
  // in the served file; the verifier decides whether its signature can be trusted.
  s = s.replace(/<img src="(\/info\/diagrams\/[^"]+\.svg)"([^>]*)>/g, (original, src: string, rest: string) => {
    const file = src.slice('/info/'.length);
    const recipe = ctx.tryLink(file);
    const facts = ctx.credential(file, { assetSrc: src });
    if (!recipe && !facts) return original;
    const size = ctx.shotSize(file, src);
    const dims = size ? ` width="${size.w}" height="${size.h}"` : '';
    const verify = facts ? `<a class="diagram-verify" href="/#/verify?src=${encodeURIComponent(src)}"`
      + ` aria-label="${esc(ctx.t('Verify this diagram'))}" title="${esc(ctx.t('Content Credentials'))}">${ctx.docIcon('imprint')}</a>` : '';
    const open = recipe ? `<a class="diagram-open" href="${esc(recipe.route)}">${esc(ctx.t('Open this in Diagram Builder'))}</a>` : '';
    // A diagram with a dark twin ships both files, like a dual screenshot: the reader's
    // theme toggle picks one, so the figure never sits as a white slab on a dark page.
    const dark = ctx.diagramDark?.(file) ?? null;
    let twin = '';
    if (dark) {
      const darkSrc = `/info/${dark}`;
      // Measured from the DARK file, never reused (the 0x0 deadlock).
      const dsize = ctx.shotSize(dark, darkSrc);
      const ddims = dsize ? ` width="${dsize.w}" height="${dsize.h}"` : '';
      twin = `<img class="diagram-alt" src="${darkSrc}"${ddims}${rest}>`;
    }
    return `<span class="docs-diagram${dark ? ' docs-diagram--dual' : ''}"><img src="${src}"${dims}${rest}>${twin}<span class="diagram-actions">${verify}${open}</span></span>`;
  });
  // Page assets with readable credentials get the standard credential wrapper.
  s = s.replace(/<img src="(\/info\/(?!shots\/)[^"]+\.(?:webp|png|jpe?g|avif))"([^>]*)>/g, (_m, src: string, rest: string) => {
    const file = src.slice('/info/'.length);
    const cred = renderCredential(ctx.credential(file, { assetSrc: src }), { file, extraClass: 'shot-cred--asset', fromPresent: true }, ctx);
    // Untouched, not re-emitted: an asset with no credential keeps the exact tag the image
    // pass produced, so this rewrite can only ever ADD a wrapper.
    if (!cred) return _m;
    const size = ctx.shotSize(file, src);
    const dims = size ? ` width="${size.w}" height="${size.h}"` : '';
    // NOT `.shot`: that class carries the screenshot settle; page artwork is not a screenshot.
    return `<span class="asset-cred" data-shot="${src}"><img src="${src}"${dims}${rest}>${cred}</span>`;
  });
  // External links (absolute http/https) open in a new tab; internal/relative links stay.
  // A same-page anchor written the way GitHub slugs a heading ("Licensing & structure"
  // becomes #licensing--structure) collapses its hyphen runs to match headingId, which
  // never emits two in a row. The README renders on GitHub and as /info/start/about, so its
  // links have to land on both. A link to a Markdown source file (the form
  // GitHub follows) goes to the page published from that file, through the context.
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, written: string) => {
    const url = ctx.sourceLink?.(written) ?? written;
    return /^https?:\/\//i.test(url)
      ? `<a href="${url}" target="_blank" rel="noopener">${label}</a>`
      : `<a href="${/^#[a-z0-9-]+$/.test(url) ? url.replace(/-{2,}/g, '-') : url}">${label}</a>`;
  });
  // Technology marks: `<!--l:helm-->` → the mark, inline. Matched POST-esc
  // (`&lt;!--l:key--&gt;`) and LAST, so the emitted <svg> path `d=` meets no further regex.
  s = s.replace(/&lt;!--l:([a-z0-9-]+)--&gt;/g, (_m, key: string) => ctx.docLogo(key));
  return s;
}

// `::: showcase` - a vector shot inlined so scroll can drive its real viewBox. Bails to a
// plain <img> screenshot (never drops the shot) when it cannot be inlined.
function buildShowcase(body: string, ctx: DocsRenderContext): string {
  const recipe = /!\[([^\]]*)\]\((\/t\/url-shot\?[^)\s]+)\)/.exec(body);
  const caption = body.replace(recipe?.[0] ?? '', '').trim();
  const bail = (why: string) => {
    console.warn(`⚠  ::: showcase - ${why}; falling back to a plain screenshot`);
    return mdToHtml(body, ctx);
  };
  if (!recipe) return bail('no url-shot recipe line inside the fence');

  const q = new URLSearchParams(recipe[2]!.slice(recipe[2]!.indexOf('?') + 1));
  const slug = q.get('filename');
  const fmt = (q.get('format') || 'svg').toLowerCase();
  if (!slug) return bail('the recipe has no filename= param');
  if (fmt !== 'svg') return bail(`${slug} is captured as ${fmt} - only a vector shot can be inlined`);

  const show = ctx.showcase(slug);
  if (!show) return bail(`docs/shots/${slug}.svg is not captured, or has no usable viewBox`);

  const alt = esc(recipe[1] ?? '');
  const dims = show.width && show.height ? ` width="${show.width}" height="${show.height}"` : '';
  return `<figure class="showcase" data-viewbox="${show.viewBox}" data-shot="${show.src}">
  <div class="showcase-stage"><img src="${show.src}" alt="${alt}"${dims} class="showcase-fallback">${renderCredential(ctx.credential(show.file), { file: show.file, extraClass: '', fromPresent: false }, ctx)}</div>
  ${caption ? `<figcaption>${mdToHtml(caption, ctx)}</figcaption>` : ''}
</figure>`;
}

// `::: figure <id>` - a banked figure inlined into the prose it supports. Unknown
// id / unreadable art → a loud warning and nothing rendered (the prose still stands alone).
function buildFigure(id: string, body: string, ctx: DocsRenderContext): string {
  const art = ctx.art('figures', id);
  if (!art) {
    console.warn(`⚠  ::: figure ${id} - no docs/figures/${id}.svg or .html (or it did not inline); nothing rendered`);
    return '';
  }
  const caption = body.trim();
  const cred = renderCredential(ctx.credential(art.file, { assetSrc: art.src, art: true }), { file: art.file, extraClass: 'shot-cred--figure', fromPresent: true }, ctx);
  if (!cred) console.warn(`⚠  ::: figure ${id} - ${art.file} carries no readable Content Credential; run 'node scripts/sign-docs-art.ts'`);
  return figureBlock({
    art: art.html,
    caption: caption ? mdToHtml(caption, ctx) : '',
    credential: cred,
    src: art.src,
  });
}

/**
 * The layout fences: each draws an ordinary Markdown body in a shape, so the markdown twin
 * and the console still read the body as written. Null for any other label.
 */
function layoutFence(label: string, body: string, ctx: DocsRenderContext): string | null {
  if (label === 'cols') {
    const parts = body.split(/\n(?=## )/).filter(p => p.trim());
    return `<div class="md-cols">${parts.map(part => `<div class="md-col">${mdToHtml(part, ctx)}</div>`).join('')}</div>`;
  }
  if (label === 'timeline') return `<div class="md-timeline">${mdToHtml(body, ctx)}</div>`;
  // An icon list drawn as a grid of cards. An item that opens with a bold link
  // makes the whole card that link (the stylesheet stretches it); the body stays
  // an ordinary list, so the markdown twin and the console read a plain list.
  if (label === 'cards') return `<div class="md-cards">${mdToHtml(body, ctx)}</div>`;
  // The same cards in reading order: a numbered row, for the few steps a page walks through.
  if (label === 'steps') return stepsBlock(mdToHtml(body, ctx));
  if (label === 'logos') return buildLogos(body, ctx);
  const tryIds = TRY_FENCE.exec(label);
  if (tryIds) return buildTry(tryIds[1]!.trim().split(/\s+/), body, ctx);
  const pillars = PILLARS_FENCE.exec(label);
  if (pillars) return buildPillars(pillars[1]!.trim().split(/\s+/).filter(Boolean), body, ctx);
  if (INTRO_FENCE.test(label)) {
    // A subject page's opening: its icon beside the paragraph that says what the
    // subject covers. The icon is decoration, so a reader without it loses nothing.
    const key = INTRO_FENCE.exec(label)![1];
    const glyph = key ? ctx.docIcon(key) : '';
    return `<div class="md-intro">${glyph ? `<span class="md-intro-icon" aria-hidden="true">${glyph}</span>` : ''}<div class="md-intro-body">${mdToHtml(body, ctx)}</div></div>`;
  }
  return null;
}

/** `::: try <example-id> …` - a strip of finished pieces. A body, when there is one, is
 *  the line under the strip. */
function buildTry(ids: string[], body: string, ctx: DocsRenderContext): string {
  const items = ids.flatMap(id => {
    const example = ctx.example?.(id) ?? null;
    if (!example) console.warn(`⚠  ::: try - no example "${id}" in docs/examples/bank.json, or its picture is missing`);
    return example ? [example] : [];
  });
  return (items.length ? tryStrip(items) : '') + (body.trim() ? mdToHtml(body, ctx) : '');
}

/**
 * `::: pillars <figure-id> …` - each `## ` section is a card, led by the banked figure
 * named at the same position on the opening line (docs/figures/<id>.svg). The ids are
 * canonical, the same in every locale copy, as a `::: figure` id is, so a translated page
 * changes only the words inside. The picture illustrates the heading below, so a screen
 * reader skips the picture; the credential mark beside the picture stays reachable.
 */
function buildPillars(ids: string[], body: string, ctx: DocsRenderContext): string {
  const parts = body.split(/\n(?=## )/).filter(p => p.trim());
  if (ids.length !== parts.length) {
    console.warn(`⚠  ::: pillars names ${ids.length} figure(s) for ${parts.length} section(s); a card without one shows no picture`);
  }
  return pillarsBlock(parts.map((part, n) => {
    const id = ids[n];
    const art = id ? ctx.art('figures', id) : null;
    if (id && !art) console.warn(`⚠  ::: pillars - no docs/figures/${id}.svg (or it did not inline); its card shows no picture`);
    const credential = art
      ? renderCredential(ctx.credential(art.file, { assetSrc: art.src, art: true }), { file: art.file, extraClass: 'shot-cred--pillar', fromPresent: true }, ctx)
      : '';
    if (art && !credential) console.warn(`⚠  ::: pillars - ${art.file} carries no readable Content Credential; run 'node scripts/sign-docs-art.ts'`);
    return { art: art?.html ?? '', credential, bodyHtml: mdToHtml(part, ctx) };
  }), ctx.docIcon('chrome-arrow'));
}

/** `::: logos` - the marks a page is about, each with its alt text as its visible name. */
function buildLogos(body: string, ctx: DocsRenderContext): string {
  const marks = [...body.matchAll(/!\[([^\]]*)\]\(([^)\s]+)\)/g)].map(m => ({
    // The name is printed beside the mark, so the image itself is silent.
    imgHtml: inline(`![](${m[2]})`, ctx),
    nameHtml: esc(m[1]!.trim()),
  }));
  if (!marks.length) {
    console.warn('⚠  ::: logos holds no images; its body renders as plain Markdown');
    return mdToHtml(body, ctx);
  }
  return logoStrip(marks);
}

/**
 * A whole line that is a block of its own: `<!--lb:kubernetes helm-->` is a row of
 * technology marks, and `<!--i:eti-flask-->` is the large icon that opens the next
 * section. Null for any other line.
 */
function markerBlock(line: string, ctx: DocsRenderContext): string | null {
  const t = line.trim();
  const lb = /^<!--lb:([a-z0-9 -]+)-->$/.exec(t);
  if (lb) return ctx.docLogoBlock(lb[1]!.trim().split(/\s+/));
  const icon = /^<!--i:([a-z-]+)-->$/.exec(t);
  if (icon) return sectionIcon(ctx.docIcon(icon[1]!));
  return null;
}

export function mdToHtml(md: string, ctx: DocsRenderContext): string {
  const lines = stripAuthoringComments(md).split('\n');
  const out: string[] = [];
  let headingOrdinal = 0;
  let detailsOrdinal = 0;
  let i = 0;

  const fenceBlock = (info: string, code: string[]): string => {
    const { lang, flags } = parseFenceInfo(info);
    // A narrate-skip fence is set as an inscription by its page (the Warde verses), not
    // as code, so it keeps the bare element that page's styles expect. The info string
    // is kept from the removed docs narration, which skipped these verses.
    if (lang === 'narrate-skip') return `<pre><code class="language-narrate-skip">${esc(code.join('\n'))}</code></pre>`;
    // Highlight shell blocks as terminals and JSON/YAML/TS/HTML blocks at build time.
    const text = code.join('\n');
    const wrap = flags.has('wrap');
    const runs = isShellLang(lang) ? shellRuns(text) : highlightCodeRuns(lang, text);
    return codeBlock({
      lang, label: fenceLabel(lang, ctx.t), copy: fenceCopies(lang, flags), copyMode: fenceCopyMode(lang), wrap,
      codeHtml: codeRunsHtml(runs, wrap), wrapped: true,
    });
  };
  /** Reads the fence opening at lines[i] and moves i past its closing line. An unindented
   *  fence closes at the next line that starts with ``` (as it always has); an indented one
   *  closes at the next ``` line at any indent, and its code loses the opener's indent. */
  const readFence = (): string => {
    const open = lines[i]!;
    const indent = open.length - open.trimStart().length;
    const code: string[] = [];
    i++;
    while (i < lines.length && !(indent ? lines[i]!.trimStart().startsWith('```') : lines[i]!.startsWith('```'))) {
      const l = lines[i]!;
      code.push(l.slice(Math.min(indent, l.length - l.trimStart().length)));
      i++;
    }
    i++;
    return fenceBlock(open.trim().slice(3), code);
  };
  /** A fence set in under a list item, directly or after blank lines, belongs to that item
   *  (CommonMark reads a list the same way). Returns the item's code blocks and moves i past them. */
  const takeItemFences = (): string => {
    let html = '';
    for (;;) {
      let j = i;
      while (j < lines.length && lines[j]!.trim() === '') j++;
      if (j >= lines.length || !/^\s+```/.test(lines[j]!)) return html;
      i = j;
      html += readFence();
    }
  };

  while (i < lines.length) {
    const line = lines[i]!;

    // `::: cols` … `:::` puts the sections inside side by side, splitting at each `## `
    // heading. Falls back to normal stacked rendering on narrow screens via CSS alone.
    if (line.trim().startsWith(':::')) {
      const label = line.trim().slice(3).trim();
      i++;
      const inner: string[] = [];
      // Depth-aware so a fence can hold another one (a timeline inside a column).
      let depth = 1;
      while (i < lines.length) {
        const t = lines[i]!.trim();
        if (t.startsWith(':::') && t.length > 3) depth++;
        else if (t === ':::') { depth--; if (!depth) break; }
        inner.push(lines[i]!); i++;
      }
      i++; // the closing fence
      const body = inner.join('\n');
      const layout = layoutFence(label, body, ctx);
      if (layout !== null) {
        out.push(layout);
      } else if (label === 'showcase') {
        out.push(buildShowcase(body, ctx));
      } else if (parseFigureFence(label)) {
        out.push(buildFigure(parseFigureFence(label)!, body, ctx));
      } else if (parseComponentFence(label)) {
        const { kind, title } = parseComponentFence(label)!;
        if (!title) throw new Error(`::: ${kind} needs a title on its opening line`);
        if (bodyHasHeading(body)) throw new Error(`::: ${kind} "${title}" contains a heading; move the heading outside the block`);
        const titleHtml = inline(title, ctx);
        const glyph = ctx.docIcon(COMPONENT_GLYPH[kind]);
        if (kind === 'details') {
          const slug = headingId(title, 0);
          const id = slug === 'section-0' ? `details-${++detailsOrdinal}` : slug;
          out.push(detailsBlock({ id, titleHtml, bodyHtml: mdToHtml(body, ctx), glyph, chevron: ctx.docIcon('adm-chevron') }));
        } else {
          const kindWord = ctx.t(kind === 'note' ? 'Note' : kind === 'warning' ? 'Warning' : 'Check');
          out.push(noteBlock({ kind, kindWord: esc(kindWord), titleHtml, bodyHtml: mdToHtml(body, ctx), glyph }));
        }
      } else {
        // An unknown label renders its body as plain Markdown, as it always has, but
        // says so: a misspelt or machine-translated keyword used to vanish silently.
        if (label) console.warn(`⚠  unknown ::: directive "${label}" - its body renders as plain Markdown`);
        out.push(mdToHtml(body, ctx));
      }
      continue;
    }

    const marker = markerBlock(line, ctx);
    if (marker !== null) {
      out.push(marker);
      i++; continue;
    }

    if (/^\s*```/.test(line)) {
      out.push(readFence());
      continue;
    }

    // Keep existing section links when a guide gives a product its full name.
    const legacyAnchor = /^\s*<a id="([a-z0-9][a-z0-9-]*)"><\/a>\s*$/.exec(line);
    if (legacyAnchor) {
      out.push(`<span id="${legacyAnchor[1]}" aria-hidden="true"></span>`);
      i++; continue;
    }

    const hm = line.match(/^(#{1,4}) (.+)/);
    if (hm) {
      const lvl = hm[1]!.length, text = hm[2]!;
      const id = headingId(text, ++headingOrdinal);
      out.push(`<h${lvl} id="${id}">${inline(text, ctx)}</h${lvl}>`);
      i++; continue;
    }

    if (line.startsWith('> ')) {
      // Join hard-wrapped quote lines into real paragraphs (a bare `>` line separates).
      const ql: string[] = [];
      while (i < lines.length && lines[i]!.startsWith('>')) { ql.push(lines[i]!.replace(/^>\s?/, '')); i++; }
      const paras = ql.join('\n').split(/\n\s*\n/).map(p => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
      out.push(`<blockquote>${paras.map(p => `<p>${inline(p, ctx)}</p>`).join('')}</blockquote>`);
      continue;
    }

    if (/^-{3,}$/.test(line.trim())) { out.push('<hr>'); i++; continue; }

    // A standalone self-closing <img …/> line (the README hero icon). All other raw HTML
    // stays escaped by design; a whitelisted attribute set is re-emitted, re-escaped.
    const im = line.trim().match(/^<img\s+([^<>]*?)\/?>$/i);
    if (im) {
      const attrs: Record<string, string> = {};
      for (const m of im[1]!.matchAll(/([a-zA-Z-]+)\s*=\s*"([^"]*)"/g)) attrs[m[1]!.toLowerCase()] = m[2]!;
      const rawSrc = attrs['src'] ?? '';
      const isHttp = /^https?:\/\//i.test(rawSrc);
      const isSchemeless = !/^[a-z][a-z+.-]*:/i.test(rawSrc); // no javascript:/data:/etc.
      if (rawSrc && (isHttp || isSchemeless)) {
        const src = isSchemeless && !rawSrc.startsWith('/') ? `/info/${rawSrc}` : rawSrc;
        const extra = (['alt', 'width', 'height'] as const)
          .filter(k => attrs[k] != null).map(k => ` ${k}="${esc(attrs[k]!)}"`).join('');
        out.push(`<p class="md-img"><img src="${esc(src)}"${extra} loading="lazy" decoding="async"></p>`);
        i++; continue;
      }
    }

    // A standalone <audio> line: a closed attribute whitelist, re-emitted re-escaped.
    // `captions` becomes a <track> (spoken words a deaf reader cannot reach are not published).
    const au = line.trim().match(/^<audio\s+([^<>]*?)\s*(?:\/>|><\/audio>)$/i);
    if (au) {
      const attrs: Record<string, string> = {};
      for (const m of au[1]!.matchAll(/([a-zA-Z-]+)\s*=\s*"([^"]*)"/g)) attrs[m[1]!.toLowerCase()] = m[2]!;
      const rawSrc = attrs['src'] ?? '';
      const rooted = (s2: string) => (!/^[a-z][a-z+.-]*:/i.test(s2) && !s2.startsWith('/') ? `/info/${s2}` : s2);
      if (rawSrc && !/^(?!https?:)[a-z][a-z+.-]*:/i.test(rawSrc)) {
        const cap = attrs['captions'] ? rooted(attrs['captions']) : '';
        const track = cap
          ? `<track kind="captions" src="${esc(cap)}" srclang="en" label="${esc(attrs['label'] ?? 'Captions')}" default>`
          : '';
        out.push(
          `<figure class="doc-audio"><audio controls preload="none" src="${esc(rooted(rawSrc))}">${track}</audio></figure>`,
        );
        i++; continue;
      }
    }

    // A standalone <video> line: the same closed-whitelist treatment as <audio>. This is
    // how a credentialed audiogram MP4 lands on a page (audio containers can't carry C2PA).
    const vid = line.trim().match(/^<video\s+([^<>]*?)\s*(?:\/>|><\/video>)$/i);
    if (vid) {
      const attrs: Record<string, string> = {};
      for (const m of vid[1]!.matchAll(/([a-zA-Z-]+)\s*=\s*"([^"]*)"/g)) attrs[m[1]!.toLowerCase()] = m[2]!;
      const rawSrc = attrs['src'] ?? '';
      const rooted = (s2: string) => (!/^[a-z][a-z+.-]*:/i.test(s2) && !s2.startsWith('/') ? `/info/${s2}` : s2);
      if (rawSrc && !/^(?!https?:)[a-z][a-z+.-]*:/i.test(rawSrc)) {
        const cap = attrs['captions'] ? rooted(attrs['captions']) : '';
        const track = cap
          ? `<track kind="captions" src="${esc(cap)}" srclang="en" label="${esc(attrs['label'] ?? 'Captions')}" default>`
          : '';
        const poster = attrs['poster'] ? ` poster="${esc(rooted(attrs['poster']))}"` : '';
        const dims = (['width', 'height'] as const)
          .filter(k => /^\d+$/.test(attrs[k] ?? '')).map(k => ` ${k}="${esc(attrs[k]!)}"`).join('');
        out.push(
          `<figure class="doc-audio doc-video"><video controls playsinline preload="none"${poster}${dims} src="${esc(rooted(rawSrc))}">${track}</video></figure>`,
        );
        i++; continue;
      }
    }

    if (line.includes('|') && i + 1 < lines.length && /^\|?[-|: ]+\|/.test(lines[i + 1]!)) {
      const headers = parseCells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i]!.trim().startsWith('|')) { rows.push(parseCells(lines[i]!)); i++; }
      out.push('<div class="table-wrap"><table>');
      out.push('<thead><tr>' + headers.map(c => `<th>${inline(c, ctx)}</th>`).join('') + '</tr></thead>');
      out.push('<tbody>' + rows.map(r => '<tr>' + r.map(c => `<td>${inline(c, ctx)}</td>`).join('') + '</tr>').join('') + '</tbody>');
      out.push('</table></div>');
      continue;
    }

    // A hard-wrapped list item continues on indented follow-up lines (lazy continuation).
    const itemContinues = () =>
      i < lines.length && /^\s+\S/.test(lines[i]!) &&
      !/^\s*[-*] /.test(lines[i]!) && !/^\s*\d+\. /.test(lines[i]!) &&
      !lines[i]!.trim().startsWith('```');

    if (/^\s*[-*] /.test(line)) {
      // Buffered so the <ul> can learn whether any item carried an icon marker, and
      // whether every item opens with a picture.
      const raw: Array<{ text: string; code: string; ground: string }> = [];
      while (i < lines.length && /^\s*[-*] /.test(lines[i]!)) {
        const item = [lines[i]!.replace(/^\s*[-*] /, '')]; i++;
        while (itemContinues()) { item.push(lines[i]!.trim()); i++; }
        const code = takeItemFences();
        let text = item.join(' ');
        // `<!--g:dark-->` sets the plate a picture sits on (invisible on GitHub).
        const gm = PICTURE_GROUND.exec(text);
        if (gm) text = text.slice(gm[0].length);
        raw.push({ text, code, ground: gm?.[1] ?? '' });
      }
      // A list whose every item opens with a picture is a picture list: each picture on
      // a plate of the same size, with the rest of the item as its caption underneath.
      // The picture keeps its own file, so a credentialed one keeps its credential.
      const pictures = raw.map(r => PICTURE_ITEM.exec(r.text));
      if (pictures.every(Boolean)) {
        const items = raw.map((r, n) => {
          const [, img = '', rest = ''] = pictures[n]!;
          const cap = rest.trim() ? `<span class="md-pic-cap">${inline(rest.trim(), ctx)}</span>` : '';
          const cls = r.ground && `md-pic-${DEVICE.test(r.ground) ? 'in' : 'on'}-${r.ground}`;
          return `<li${cls ? ` class="${cls}"` : ''}><span class="md-pic">${inline(img, ctx)}</span>${cap}${r.code}</li>`;
        });
        out.push('<ul class="md-pictures">', ...items, '</ul>'); continue;
      }
      const items: string[] = [];
      let anyIcon = false;
      for (const { text: itemText, code } of raw) {
        let text = itemText;
        // `<!--i:key-->` opens the bullet with a doc icon (invisible on GitHub).
        const im2 = /^<!--i:([a-z-]+)-->\s*/.exec(text);
        const iconSvg = im2 ? ctx.docIcon(im2[1]!) : '';
        if (im2) text = text.slice(im2[0].length);
        if (iconSvg) {
          anyIcon = true;
          items.push(`<li class="ic"><span class="li-icon">${iconSvg}</span><span>${inline(text, ctx)}${code}</span></li>`);
        } else items.push(`<li>${inline(text, ctx)}${code}</li>`);
      }
      out.push(`<ul${anyIcon ? ' class="icon-list"' : ''}>`, ...items, '</ul>'); continue;
    }

    if (/^\d+\. /.test(line)) {
      // A list that resumes after a code sample ("5. Local dev") keeps its number.
      const first = Number(/^(\d+)\./.exec(line)![1]);
      out.push(first === 1 ? '<ol>' : `<ol start="${first}">`);
      while (i < lines.length && /^\d+\. /.test(lines[i]!)) {
        const item = [lines[i]!.replace(/^\d+\. /, '')]; i++;
        while (itemContinues()) { item.push(lines[i]!.trim()); i++; }
        out.push(`<li>${inline(item.join(' '), ctx)}${takeItemFences()}</li>`);
      }
      out.push('</ol>'); continue;
    }

    if (line.trim() === '') { i++; continue; }

    const para: string[] = [];
    while (
      i < lines.length && lines[i]!.trim() !== '' &&
      !lines[i]!.startsWith('#') && !/^\s*```/.test(lines[i]!) &&
      !lines[i]!.startsWith('> ') && !/^\s*[-*] /.test(lines[i]!) &&
      !/^\d+\. /.test(lines[i]!) && !/^-{3,}$/.test(lines[i]!.trim()) &&
      !(lines[i]!.includes('|') && i + 1 < lines.length && /^\|?[-|: ]+\|/.test(lines[i + 1]!))
    ) { para.push(lines[i]!); i++; }
    if (para.length) {
      // A paragraph wholly inside underscores, such as a page's "Last checked" date, is
      // emphasis. An underscore anywhere else is text, since names in these pages use them.
      const text = para.join(' ');
      const whole = /^_([^_]+)_$/.exec(text);
      out.push(whole ? `<p><em>${inline(whole[1]!, ctx)}</em></p>` : `<p>${inline(text, ctx)}</p>`);
    }
    else i++;
  }

  return out.join('\n');
}

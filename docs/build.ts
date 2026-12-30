#!/usr/bin/env node
// SPDX-License-Identifier: MPL-2.0
import type { ProductionCopy } from './production-section.ts';
// Minimal static site generator for Lolly.
// Run: node docs/build.ts            build the /info pages once
//      node docs/build.ts --watch    rebuild on every change under docs/ (used by dev:web)
// Output: shells/web/public/info/
import { DOCS_FOOTER_MARKER } from '../shells/web/src/lib/ask/chunks.ts';
import type { AskQuestionFile } from '../shells/web/src/lib/ask/question-match.ts';
import { movedSectionLinks } from './section-moves.ts';
import { englishAttrs, localizeLinks, nearestTranslated, untranslatedNote, type LocalePage, type RailRow } from './locale-page.ts';
import { readRegistry } from './navigation.ts';
import { expandVersionTokens, readAppVersion, readVersionFacts } from './version-tokens.ts';
import { sourceDates } from './page-dates.ts';
import { HUB_SLUGS, convertHubGroups, formatHubGroups, musicHubGroups, relatedConversions, type HubGroup } from './hub-pages.ts';
import { syncDocsNavigation } from '../scripts/sync-docs-navigation.ts';
import { publicWorkMarkdown, workApplicability } from './work-pages.ts';
import { resolveSourceLink, unpublishedLinks } from './doc-links.ts';
import { createIconSprite } from './icon-sprite.ts';
import { etiquetteDocIcons } from './etiquette-icons.ts';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, cpSync, existsSync, readdirSync, rmSync, statSync, watch } from 'node:fs';
import { resolve, dirname, relative, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { discoveryImages, SHARE_ART } from './discovery-images.ts';
import { generateOgImages, type OgCard } from './og-image.ts';
import { LANGS, LANG_META, sortedLangs } from '../engine/src/lang.ts';
import { ENGINE_VERSION } from '../engine/src/version.ts';
// The one credit line Lolly's music asks for, as every file and saved tune carries the line.
import { TUNE_CREDIT as MUSIC_CREDIT } from '../engine/src/tune-provenance.ts';
import { buildAgentDocs, buildAgentInstructions, AGENT_FILES, HELM_SCHEMAS } from './agents-pages.ts';
// The document model specification (plan 276): its own web document under
// /info/spec/document-model/, built from docs/spec/document-model/*.md.
import { buildSpecPages, readSpecChapters, SPEC_BASE, SPEC_SRC_DIR, SPEC_TWIN_FILE } from './spec-pages.ts';
import { readShotProvenance } from './shot-provenance.ts';
import { diagramRecipes } from './diagram-recipes.ts';
import { scan as scanVernacular, staleAllows as staleVernacularAllows } from '../scripts/check-docs-vernacular.ts';
// Where the active profile's catalog is (plan 244): it belongs to a brand pack, not to
// a repo-root catalog/ directory. Relative import, the way this file already reaches
// engine/src and scripts/.
import { catalogFile, toolFile } from '../packages/node-shell/src/content-roots.ts';
import { siteUrl } from '../scripts/lib/site-url.ts';

// Deterministic vernacular + fingerprint-unicode gate (owner-mandated, no model
// in the loop): the build refuses to produce /info from sources that carry a
// banned phrase or character. Same scanner as tests/docs-vernacular.test.ts and
// the standalone CLI - fix the copy, never this gate.
{
  const vernacularHits = scanVernacular();
  const staleAllowEntries = staleVernacularAllows();
  if (vernacularHits.length || staleAllowEntries.length) {
    for (const v of vernacularHits) console.error(`✗ ${v.file}:${v.line} [${v.what}] ${v.excerpt}`);
    for (const st of staleAllowEntries) console.error(`✗ stale allow entry: ${st}`);
    console.error(`build:info refused: ${vernacularHits.length} vernacular/unicode violation(s), ${staleAllowEntries.length} stale allow(s) - see scripts/check-docs-vernacular.ts`);
    process.exit(1);
  }
}
// Banked docs art (plans/105 section 6). The strip/namespace + composition live in their
// own module because this one runs build() on import: a test can exercise them
// there without building the site (see tests/docs-figures.test.ts).
// parseFigureFence + figureBlock moved to @lolly-tools/docs-render (the renderer composes
// figures there); the filesystem art resolvers + the masthead band stay here.
import { resolveDocsArt, inlineDocsArt, mastheadArtBand } from './docs-art.ts';
// Page seals (plans/105 section 7): the <link rel="c2pa-manifest"> each English page
// carries, and the signing pass that runs after every page is on disk. Same
// reason as docs-art.ts for living outside this file - sealing is exercised by
// tests/docs-page-seal.test.ts, and importing build.ts would build the site.
import { pageSealLink, sealPages, type SealTarget } from './page-seal.ts';
import { type FormCopy, formLanding, guideOpening } from './form.ts';
import { DOC_LOGOS } from './logos.ts';
import { htmlToText, indexSections, type SearchRecord } from './search-records.ts';
// The example bank behind `::: try`: finished pieces a guide shows and a reader opens.
import { EXAMPLES, EXAMPLES_DIR, exampleFile, exampleHref, exampleRendered } from './examples.ts';
// The music genre pages and the background music hub: the pure page model, and the
// app's own genre list, titles, icons and taglines (all free of the DOM).
import {
  GENRE_SLUG, MUSIC_BASE, MUSIC_GROUP_TITLE, SAMPLES_DIR, genrePageSlug, isoDuration, musicFolderToClear,
  makeYourOwnHash, plainText, questionsFromMarkdown, registerProblems,
  type GenreCopy, type MusicQuestion, type MusicRegister, type SampleRecipe, type SampleSet,
} from './music-pages.ts';
import { GENRE_GROUPS, genreIconSvg, genreTitle, type GenreCategory } from '../shells/web/src/lib/genre-icons.ts';
import { genreTaglines } from '../shells/web/src/views/music-studio/genre-taglines.ts';
import type { LofiMood } from '../engine/src/lofi-compose.ts';
import { readShotAnatomy } from './shot-anatomy.ts';
// The shots pipeline's own recipe parser, reused rather than re-implemented: the
// capture params a credential wants to state are exactly the ones the capture read,
// and a second parser is a second thing to disagree with the first.
import { parseShotRecipes, type ShotDef } from '../scripts/lib/shot-compare.ts';
// The shared, DOM-free docs render layer (@lolly-tools/docs-render). Imported by
// RELATIVE path because docs/ is not an npm-workspace member (same as
// engine/src and scripts/lib above); the web shell imports the same code via the
// bare specifier through the workspace symlink. The renderer lives here so the
// static site and the in-app live docs view can never drift. `esc` here is the
// 3-char escaper the whole site relies on - never the web shell's 5-char one.
import {
  esc,
  escAttr,
  detailsBlock,
  hasCopyBlock,
  stripFrontMatter,
  unwrapFigureFences,
  unwrapComponentFences,
  unwrapTryFences,
  unwrapProvenanceMarkers,
  stripLogoMarkers,
  commentStandaloneProvenanceLines,
  mdDescription,
  renderCredential,
  PROV_SEAL,
  inline as pkgInline,
  mdToHtml as pkgMdToHtml,
  hasContents,
  contentsRailHtml,
  pageBarHtml,
  type ContentsHeading,
  type DocsRenderContext,
  type CredentialFacts,
  type ExampleResolution,
} from '../packages/docs-render/src/index.ts';
// esbuild bundles the few app modules the static pages share (covers motion, reading
// enhancer, pathways strip, agent copy). It is already in the tree as vite's
// bundler, so this adds no dependency.
import { buildSync } from 'esbuild';
// The app's icon registry: pure path data with no imports, so the static build can use
// the very glyphs the app draws (plan 277: the docs reading components).
import { icon as appIcon } from '../shells/web/src/lib/icons.ts';
import { lightboxIcons } from '../shells/web/src/lib/docs-lightbox.ts';
// The /info locale list (LOLLY_INFO_LOCALES), parsed the same way the shell reads it so
// the pages this build writes and the shell's docs links agree.
import { parseInfoLocales } from '../shells/web/src/lib/info-locales.ts';
// The format side-door page models (plan 116 workstream A). Pure transforms over
// the register, factored into their own module so a unit test can import them
// without importing build.ts (which reads the catalog + builds the site at import).
import {
  buildCapabilities,
  convertPageList,
  buildFormatPageModel,
  buildConvertPageModel,
  llmsFormatsSection,
  tokenSlug,
  METADATA_LABEL,
  type FmtMetadata,
  type FmtCatalog as SideDoorCatalog,
  type FormatPageModel,
  type ConvertPageModel,
} from './formats-pages.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const outDir = resolve(repoRoot, 'shells/web/public/info');

type Lang = (typeof LANGS)[number];

// Canonical site origin - used for absolute URLs in social/Open Graph tags.
// Social crawlers (Slack, X, Facebook, LinkedIn, iMessage) require absolute og:image URLs.
const SITE_URL = 'https://lolly.tools';
// Share tags (og:url, og:image, og:logo, twitter:image) point at the origin the
// build is served from: lolly.tools, or LOLLY_SITE_URL for an instance that serves
// its own copy of the docs (scripts/lib/site-url.ts). Canonical links, the sitemap
// and llms.txt keep SITE_URL, the public project site.
const PREVIEW_URL = siteUrl();
// The locales this build writes pages for. LOLLY_INFO_LOCALES (comma-separated codes)
// narrows it for an instance that serves its own copy of the docs (lolly.ing ships
// English only); unset, every locale is built, as lolly.tools ships them. English is
// always built. A locale left out is linked at SITE_URL, which carries every locale.
const BUILT_LANGS: readonly Lang[] = parseInfoLocales(process.env.LOLLY_INFO_LOCALES) ?? LANGS;
// LOLLY_INFO_PAGES (comma-separated slugs) redraws only those pages over an earlier full
// build, in seconds: for work on a page or its styles. The share cards, format pages,
// indexes, manifests and page seals are left as the full build wrote them, so a preview
// build is never the one to ship.
const PREVIEW_PAGES: ReadonlySet<string> = new Set((process.env.LOLLY_INFO_PAGES ?? '').split(',').map(s => s.trim()).filter(Boolean));
/** The href for `slug` in `lang` from a page of this build: this site's path when the
 *  build writes that locale, otherwise the same page on SITE_URL. */
function localeLink(lang: Lang, slug: string): string {
  return BUILT_LANGS.includes(lang) ? localeHref(lang, slug) : `${SITE_URL}${localeHref(lang, slug)}`;
}
const REPO_URL = 'https://github.com/lolly-tools/lolly';
const CODE_LICENSE_URL = 'https://www.mozilla.org/en-US/MPL/2.0/';
const CONTENT_LICENSE_URL = 'https://creativecommons.org/licenses/by-sa/4.0/';
const DOCS_LICENSE_MD = `Code ([MPL 2.0](${CODE_LICENSE_URL})) · Content ([CC BY-SA 4.0](${CONTENT_LICENSE_URL})) · [lolly.tools](${SITE_URL})`;
// "Founded by SUSE" badge - reused at the same size in the hero, the social-proof
// block, and the footer. Always links to suse.com in a new window.
const FOUNDED_BY = `<a class="founded-badge" href="https://www.suse.com" target="_blank" rel="noopener" aria-label="Founded by SUSE"><img src="/info/founded-by.svg" alt="Founded by SUSE" width="143" height="20"></a>`;
const OG_IMAGE = `${PREVIEW_URL}/og.png`;
// og:logo is machine-read metadata, and its consumers (GitHub-style scrapers) don't all
// decode SVG - so point it at the derived PNG of the mark, not the signed source icon.svg.
// It's still the one mark: icon-512.png is rasterised from icon.svg by `pnpm run icons`.
const OG_LOGO = `${PREVIEW_URL}/icons/icon-512.png`;
// What search results, link previews, llms.txt and the side-door JSON-LD say Lolly
// is (plan 341): the one-sentence definition, in the landing's own plain words.
const SITE_DESCRIPTION = 'Lolly Tools is an open-source design and rendering application with an MCP server. Reuse templates and design tokens for graphics, documents, video and print.';
const TITLE_BRAND = 'Lolly Tools';
const LANDING_TITLE = 'Lolly Tools | Open-source design and rendering with MCP';
const FAQ_JSONLD_SLUGS = new Set([
  'compare-ai-design-mcps',
  'mental-model-and-gotchas',
  'partner-portals-mcp',
]);

// Tool count for the hero badge - read from the generated catalog index so it
// tracks the real number of tools rather than drifting as a hand-edited literal.
const TOOL_COUNT = JSON.parse(
  readFileSync(catalogFile('tools/index.json'), 'utf8')
).tools.length;

type Pathway = 'quickstart' | 'builders' | 'creators' | 'managers' | 'operators' | 'trust';
const DOCS_REGISTRY = readRegistry();
// The versions %work{…} and %download{…} expand to (docs/version-tokens.ts): read once,
// so a bad value in the manifest or downloads.json stops the build before any page.
const VERSION_FACTS = readVersionFacts();
/** The Lolly release this checkout is, for the structured data. */
const APP_VERSION = readAppVersion();
syncDocsNavigation(undefined, true);

interface Page {
  slug: string;
  title: string;
  author?: string;
  src: string;
  canonicalPath?: string;
  headingId?: string;
  contentLicense?: 'CC-BY-SA-4.0' | 'MPL-2.0';
  isLanding?: boolean;
  // Which pathway this page belongs under - drives the docs sidebar + which top-nav
  // link is highlighted. Omitted only for the landing page.
  pathway?: Pathway;
  // True for the four pathway landing pages (quickstart + the three hubs).
  isHub?: boolean;
  // Social/search description. Defaults to the page's first body sentence
  // (mdDescription), which is right for most pages because it cannot drift from
  // the docs. Set this where that sentence makes a poor preview on its own: a
  // four-word opener ("A tool is a folder."), a 200-character one that platforms
  // truncate mid-clause, or an opener that describes the DOCUMENT rather than the
  // subject ("This document captures…").
  description?: string;
  // A page whose body is not markdown alone. The landing has always been special-
  // cased; `render` is the general form of the same thing, for a page that hosts a
  // COMPOSED band (the formats table, the design-import band) which markdown cannot
  // express - the band ships from one function, so the page and the landing teaser
  // can never show two different versions of it (plan 117 block 9).
  render?: (md: string, lang: Lang) => string;
  // A generated side-door page (per-format, per-conversion): no markdown source,
  // no docs-sidebar rail, and not page-sealed. It is a standalone content column
  // under the site nav, so a reader arriving from a search engine meets the same
  // header, nav, footer and theme every other page wears, without the pathway rail
  // it does not belong to. Built in build()'s per-locale loop, never in pages[].
  generated?: boolean;
  // The title in search results and share tags, for a generated page. A guide's is in
  // docs/manifest.json.
  searchTitle?: string;
  // A page that carries its OWN navigation, which stands in for the pathway rail:
  // the aside, and the same list inside the phone menu under its own heading. The
  // specification chapters (docs/spec-pages.ts) use it. A reader who has entered a
  // twelve-chapter document needs those chapters beside them; the forty links of the
  // pathway they arrived through answer a question they have stopped asking, and the
  // document is not a page of that pathway.
  rail?: { aside: string; mobile: string; mobileTitle: string };
  // A brand-experience page (What we stand for): full-bleed bands under the site
  // nav, no docs rail, no masthead, no jump nav - the landing's shape, for a page
  // that is still one markdown source with a twin. `render` supplies the bands.
  immersive?: boolean;
  // A print edition of the page, laid out in Design: a PDF file in docs/editions/,
  // served from /info/editions/ and linked in the title row of the English page.
  pdf?: string;
  // The gravitas register for a why page: sovereignty, creator rights, Lolly's stance on
  // AI and the history behind the project. Opal's share cards put these pages on the
  // stage (docs/og-opal.ts); every other page takes the house card.
  register?: 'stage';
}

// Where docs/formats.md wants the composed three-zone table dropped in. An HTML
// comment, so the markdown twin at /info/formats.md still reads as a document (the
// line is invisible) and an author can move the table by moving one line.
const FORMATS_TABLE_MARK = '<!-- the three-zone formats table renders here -->';
// Where the formats page places the "Choose the format last" proof (formatLastFigure).
const FORMAT_LAST_MARK = '<!-- the format-last figure renders here -->';

// A retired slug that now redirects to its new home. Emitted as a tiny meta-refresh
// stub so inbound links + bookmarks keep resolving after the IA rebuild.
interface Stub { slug: string; target: string; }
const stubs: Stub[] = [
  // Old front-door entry; the friendly start is now the Quickstart primary article.
  { slug: 'getting-started', target: '/info/start/quickstart.html' },
  // Retitled the same day it shipped: "labour" read as an invitation to the very
  // work Lolly exists to remove, and an agent's real surface is the tool's inputs.
  { slug: 'labour-not-impersonation', target: '/info/trust/input-not-impersonation.html' },
  // CI qualification is how this repository's own CI works, not how to use Lolly, so
  // it left /info for the contributor guide (plan 322, Andy 2026-10-23). Never translated.
  { slug: 'ci-qualification', target: 'https://github.com/lolly-tools/lolly/blob/main/CONTRIBUTING.md#7-how-ci-qualifies-a-change' },
  { slug: 'operate/ci-qualification', target: 'https://github.com/lolly-tools/lolly/blob/main/CONTRIBUTING.md#7-how-ci-qualifies-a-change' },
];

// BEGIN GENERATED DOCS pages
const pages: Page[] = [
  { slug: 'index', title: 'Lolly: information and documentation', src: 'site.md', canonicalPath: 'index', contentLicense: 'CC-BY-SA-4.0', description: 'Lolly is a free, open-source app for graphics, documents, video and print that follow your brand. Read the guides or open the app.', isLanding: true },
  { slug: 'quickstart', title: 'Start', src: 'quickstart.md', pathway: 'quickstart', canonicalPath: 'start/quickstart', contentLicense: 'CC-BY-SA-4.0', description: 'Open a finished piece, change the words and export your own. Then add your brand, bring in your files and make many from one spreadsheet. No account needed.', headingId: 'quickstart', isHub: true },
  { slug: 'examples', title: 'Examples', src: 'examples.md', pathway: 'quickstart', canonicalPath: 'start/examples', contentLicense: 'CC-BY-SA-4.0', description: 'Posters, tickets, signs, social posts, slides, charts, maps, certificates and QR codes made in Lolly. Open one, change the words and export your own.' },
  { slug: 'whats-new', title: 'What\'s new', src: 'whats-new.md', pathway: 'quickstart', canonicalPath: 'start/whats-new', contentLicense: 'CC-BY-SA-4.0', description: 'New in Lolly: 98 free photos, 41 landscapes in 3D, camera flights through a drawing, maps of any city, edits by asking and one invite link for a team.' },
  { slug: 'what-is-lolly', title: 'What is Lolly?', src: 'what-is-lolly.md', pathway: 'quickstart', canonicalPath: 'start/what-is-lolly', contentLicense: 'CC-BY-SA-4.0', description: 'Lolly saves time, attention and tokens. Keep what works as a tool and make the next graphic, document or video on your device, with or without AI.' },
  { slug: 'make-something', title: 'Make your first file', src: 'make-something.md', pathway: 'quickstart', canonicalPath: 'start/make-something', contentLicense: 'CC-BY-SA-4.0', description: 'Change a quote card, download the picture and keep a copy you can edit later. Three short steps in the browser or the app, with no account.', render: renderMakeSomethingPage },
  { slug: 'faq', title: 'Questions & answers', src: 'faq.md', pathway: 'quickstart', canonicalPath: 'start/faq', contentLicense: 'CC-BY-SA-4.0', description: 'The things people ask most: why it is free, where your files go, why everything is green, how to get the apps, what to do about WebGPU and who made Lolly.', render: renderFaqPage },
  { slug: 'install', title: 'Lolly on your device', src: 'install.md', pathway: 'quickstart', canonicalPath: 'start/install', contentLicense: 'CC-BY-SA-4.0', description: 'Use Lolly on an iPhone, iPhone Duo, iPad, Android phone, Mac, Windows or Linux computer, or open it in any browser. Get the app or start with no download.' },
  { slug: 'iphone', title: 'Lolly on iPhone', src: 'iphone.md', pathway: 'quickstart', canonicalPath: 'start/iphone', contentLicense: 'CC-BY-SA-4.0', description: 'Make posters, charts, quote cards and maps on an iPhone with a free app and no account. Gestures, Siri, Files and three designs you can open and edit.' },
  { slug: 'iphone-duo', title: 'Lolly on iPhone Duo', src: 'iphone-duo.md', pathway: 'quickstart', canonicalPath: 'start/iphone-duo', contentLicense: 'CC-BY-SA-4.0', description: 'A design app for the folding iPhone Duo: controls on one half and your work on the other, a table layout and slides with your notes below the fold.' },
  { slug: 'ipad', title: 'Lolly on iPad', src: 'ipad.md', pathway: 'quickstart', canonicalPath: 'start/ipad', contentLicense: 'CC-BY-SA-4.0', description: 'A free design app for iPad with touch, pencil drawing and keyboard shortcuts. Make posters, charts, certificates and slides in your own colours.' },
  { slug: 'android', title: 'Lolly on Android', src: 'android.md', pathway: 'quickstart', canonicalPath: 'start/android', contentLicense: 'CC-BY-SA-4.0', description: 'Make posters, charts, maps and QR codes on an Android phone or a foldable. Install Lolly from Chrome or download the APK. Free, with no account.' },
  { slug: 'mac', title: 'Lolly on Mac', src: 'mac.md', pathway: 'quickstart', canonicalPath: 'start/mac', contentLicense: 'CC-BY-SA-4.0', description: 'Download Lolly for a Mac with Apple silicon, or open it in Safari or Chrome. Quick Look, Spotlight, the menu bar icon and keyboard shortcuts.' },
  { slug: 'windows', title: 'Lolly on Windows', src: 'windows.md', pathway: 'quickstart', canonicalPath: 'start/windows', contentLicense: 'CC-BY-SA-4.0', description: 'Install Lolly on Windows from Edge or Chrome, or download the installer. Open design files from Explorer, record the screen and work offline.' },
  { slug: 'linux', title: 'Lolly on Linux', src: 'linux.md', pathway: 'quickstart', canonicalPath: 'start/linux', contentLicense: 'CC-BY-SA-4.0', description: 'Install Lolly on Linux from your browser, or get a package for openSUSE, Debian, Ubuntu or Arch, a Flatpak or an AppImage. With the commands to run.' },
  { slug: 'browser', title: 'Lolly in a browser', src: 'browser.md', pathway: 'quickstart', canonicalPath: 'start/browser', contentLicense: 'CC-BY-SA-4.0', description: 'Make graphics, charts and slides in Chrome, Edge, Firefox or Safari with nothing to install and no account. Share a piece by copying its link.' },
  { slug: 'supported-environments', title: 'Supported environments', src: 'supported-environments.md', pathway: 'quickstart', canonicalPath: 'start/supported-environments', contentLicense: 'CC-BY-SA-4.0', description: 'Where the web app\'s WebGPU check has been tested, what to try when your browser is refused and the qualification evidence behind each result.' },
  { slug: 'organisation', title: 'Use Lolly at your organisation', src: 'organisation.md', pathway: 'quickstart', canonicalPath: 'start/organisation', contentLicense: 'CC-BY-SA-4.0', description: 'Reach your organisation\'s Lolly, sign in and see what changes with Lolly Work. What stays on your device, and how to leave.' },
  { slug: 'work-status', title: 'What Lolly Work does today', src: 'work/status.md', pathway: 'quickstart', canonicalPath: 'start/what-lolly-work-does-today', contentLicense: 'MPL-2.0', description: 'Lolly Work is the self-hosted server for shared brand assets, templates, approvals and rendering. Compare it with standalone Lolly, try the demo or plan an installation.' },
  { slug: 'suse-brandfolder', title: 'How SUSE connected Brandfolder to Lolly', src: 'suse-brandfolder.md', pathway: 'quickstart', canonicalPath: 'start/suse-brandfolder', contentLicense: 'CC-BY-SA-4.0', description: 'How Brandfolder integration at SUSE supported adoption and administrator change management before a planned migration, with the evidence scope recorded.' },
  { slug: 'how-lolly-works', title: 'How Lolly works', src: 'how-lolly-works.md', pathway: 'quickstart', canonicalPath: 'start/how-lolly-works', contentLicense: 'CC-BY-SA-4.0', description: 'Who sets a tool up, the four routes from a tool to a finished file and what runs on your device or on your organisation\'s server.' },
  { slug: 'lolly-demo', title: 'Meet Lolly Demo', src: 'lolly-demo.md', pathway: 'quickstart', canonicalPath: 'start/lolly-demo', contentLicense: 'CC-BY-SA-4.0', description: 'Lolly Demo is the look lolly.tools opens with. See the Lolly mark, the Opal colours and six colourways, Crossland type, Etiquette icons and the Fauna cast.' },
  { slug: 'lolly-demo-in-use', title: 'Lolly Demo in use', src: 'lolly-demo-in-use.md', pathway: 'quickstart', canonicalPath: 'start/lolly-demo-in-use', contentLicense: 'CC-BY-SA-4.0', description: 'Where Lolly Demo shows up in the app and in the files you export, how to pick a colourway, Clinic\'s do and don\'t, and how to switch to your own design system.' },
  { slug: 'content-sovereignty', title: 'What is content sovereignty?', src: 'content-sovereignty.md', pathway: 'quickstart', canonicalPath: 'start/content-sovereignty', contentLicense: 'CC-BY-SA-4.0', description: 'Control how content is created, governed, stored and moved: local production, portable work and connected systems, with the limits of each control.' },
  { slug: 'glossary', title: 'Glossary', src: 'glossary.md', pathway: 'quickstart', canonicalPath: 'start/glossary', contentLicense: 'CC-BY-SA-4.0', description: 'The words you meet in the app, such as design system, colourway, saved session and Lolly Work, then the builder words and what each is not.' },
  { slug: 'about', title: 'About', src: '../README.md', pathway: 'quickstart', canonicalPath: 'start/about', contentLicense: 'CC-BY-SA-4.0', description: 'What Lolly is, who builds it and how the pieces fit together. The project\'s own README.' },
  { slug: 'creators', title: 'Create', src: 'creators.md', pathway: 'creators', canonicalPath: 'create/creators', contentLicense: 'CC-BY-SA-4.0', description: 'Guides for making graphics, video, print and documents in Lolly: tools, templates, design systems, motion, music and export.', headingId: 'lolly-for-creators', isHub: true },
  { slug: 'using', title: 'Using Lolly', src: 'using.md', pathway: 'creators', canonicalPath: 'create/using', contentLicense: 'CC-BY-SA-4.0', description: 'Open a tool, change what it lets you change, save the result and share it as a link or a .lolly file, then make the home screen and your library your own.' },
  { slug: 'design', title: 'Lolly Design: the free canvas', src: 'design.md', pathway: 'creators', canonicalPath: 'create/design', contentLicense: 'CC-BY-SA-4.0', description: 'Build layouts, decks and motion on Lolly Design\'s free canvas: shape boxes, draw paths, place 3D scenes and tools, add a timeline and present.' },
  { slug: 'templates', title: 'Templates', src: 'templates.md', pathway: 'creators', canonicalPath: 'create/templates', contentLicense: 'CC-BY-SA-4.0', description: 'Saved starting points for a tool: how to keep one, how to open a tool on it every time, and how yours sit beside the ones a tool ships with.' },
  { slug: 'qr-codes', title: 'Make a QR code with your logo', src: 'qr-codes.md', pathway: 'creators', canonicalPath: 'create/qr-codes', contentLicense: 'CC-BY-SA-4.0', description: 'Make a QR code in your colours with your logo in the centre. Free, with no account, no expiry and no tracking link. Download SVG, PDF or PNG.' },
  { slug: 'business-cards', title: 'Make a business card', src: 'business-cards.md', pathway: 'creators', canonicalPath: 'create/business-cards', contentLicense: 'CC-BY-SA-4.0', description: 'Make a business card with your logo and colours. Export a CMYK PDF with bleed for a print shop, or a sheet to cut at home. Free, with no account.' },
  { slug: 'chart', title: 'Lolly Chart', src: 'chart.md', pathway: 'creators', canonicalPath: 'create/chart', contentLicense: 'CC-BY-SA-4.0', description: 'Paste a table and draw it in your design system: vector charts, statistical plots, 3-D scenes and flights, from 43 templates to 20 export formats.' },
  { slug: 'diagrams', title: 'Diagrams', src: 'diagrams.md', pathway: 'creators', canonicalPath: 'create/diagrams', contentLicense: 'CC-BY-SA-4.0', description: 'Build an editable diagram from cards, text or a table. Style the cards and connections, then export a still or a video.' },
  { slug: '3d-studio', title: 'Lolly 3D Studio', src: '3d-studio.md', pathway: 'creators', canonicalPath: 'create/3d-studio', contentLicense: 'CC-BY-SA-4.0', description: 'Stage SVG artwork and meshes with materials, lighting, depth of field and transparent shadows.' },
  { slug: 'darkroom', title: 'Lolly Darkroom', src: 'darkroom.md', pathway: 'creators', canonicalPath: 'create/darkroom', contentLicense: 'CC-BY-SA-4.0', description: 'Grade photos and video with film looks, LUTs, Adobe presets and your design system colours, then reuse the look.' },
  { slug: 'utilities', title: 'Utilities', src: 'utilities.md', pathway: 'creators', canonicalPath: 'create/utilities', contentLicense: 'CC-BY-SA-4.0', description: 'Fix a file on your device: share it safely, compare two versions, change its format, get the words out or check a colour.' },
  { slug: 'pdf-tools', title: 'Compress, merge or sign a PDF', src: 'pdf-tools.md', pathway: 'creators', canonicalPath: 'create/pdf-tools', contentLicense: 'CC-BY-SA-4.0', description: 'Compress, merge, split, reorder or sign a PDF on your own device. Free, with no account and nothing uploaded.' },
  { slug: 'photo-metadata', title: 'Remove the location from a photo', src: 'photo-metadata.md', pathway: 'creators', canonicalPath: 'create/photo-metadata', contentLicense: 'CC-BY-SA-4.0', description: 'See the place, time and device a photo holds, then save a copy without them. The photo stays on your device.' },
  { slug: 'batch', title: 'Lolly Batch and Lolly Multi-edit', src: 'batch.md', pathway: 'creators', canonicalPath: 'create/batch', contentLicense: 'CC-BY-SA-4.0', description: 'Make many versions of one design from rows or a spreadsheet with Lolly Batch, or edit up to eight saved designs side by side with Lolly Multi-edit.' },
  { slug: 'content-factory', title: 'Content Matrix and Campaign Factory', src: 'content-factory.md', pathway: 'creators', canonicalPath: 'create/content-factory', contentLicense: 'CC-BY-SA-4.0', description: 'A visual first-timer guide for content teams scaling one campaign table across channels, sizes, languages and colourways, reviewing exceptions only, and scheduling signed Release Packets.' },
  { slug: 'email', title: 'Email that sends', src: 'email.md', pathway: 'creators', canonicalPath: 'create/email', contentLicense: 'CC-BY-SA-4.0', description: 'Build table-based HTML, plain-text and ZIP email exports for newsletters, offers and announcements with sender defaults from your design system.' },
  { slug: 'brand-studio', title: 'Lolly Design System Setup', src: 'brand-studio.md', pathway: 'creators', canonicalPath: 'create/brand-studio', contentLicense: 'CC-BY-SA-4.0', description: 'Make the design system yours at #/start: logo, colours, type, tokens, files and usage rules, then export it, move it between devices.' },
  { slug: 'onboard-a-brand', title: 'From brand guidelines to a design system', src: 'onboard-a-brand.md', pathway: 'creators', canonicalPath: 'create/onboard-a-brand', contentLicense: 'CC-BY-SA-4.0', description: 'Take an organisation\'s marks, colours, typefaces and rules from its standards into a Lolly design system, and check the result on a real piece.' },
  { slug: 'colourways', title: 'Colourways', src: 'colourways.md', pathway: 'creators', canonicalPath: 'create/colourways', contentLicense: 'CC-BY-SA-4.0', description: 'Keep several lead colours in one design system, choose one for each piece, and see what follows the canonical one. Lolly Demo ships six.' },
  { slug: 'brand-architectures', title: 'Brand architectures', src: 'brand-architectures.md', pathway: 'creators', canonicalPath: 'create/brand-architectures', contentLicense: 'CC-BY-SA-4.0', description: 'How masterbrands, divisions, products, endorsed brands, clients and seasons map onto design systems, colourways and logo identities in Lolly.' },
  { slug: 'partners', title: 'Working with partners', src: 'partners.md', pathway: 'creators', canonicalPath: 'create/partners', contentLicense: 'CC-BY-SA-4.0', description: 'Share your brand with a partner, work in a brand you were given, place a partner\'s logo and build a sponsor wall in Lolly, with what it does not do yet.' },
  { slug: 'brand-page', title: 'Brand pages', src: 'brand-page.md', pathway: 'creators', canonicalPath: 'create/brand-page', contentLicense: 'CC-BY-SA-4.0', description: 'Publish one folder that works as a press kit and an agent kit: logos, colours, type, rules and examples, with a list of what the rights on record hold back.' },
  { slug: 'kinds-of-communication', title: 'One brand, several kinds of communication', src: 'kinds-of-communication.md', pathway: 'creators', canonicalPath: 'create/kinds-of-communication', contentLicense: 'CC-BY-SA-4.0', description: 'Give each kind of communication its own look under one master brand: campaigns, offers, notices, local pieces and pieces made with a partner.' },
  { slug: 'fauna-mascots', title: 'Keep a design consistent across edits', src: 'fauna-mascots.md', pathway: 'creators', canonicalPath: 'create/fauna-mascots', contentLicense: 'CC-BY-SA-4.0', description: 'Try a koala or spotted quoll in Fauna Mascots. Hand off an editable design, compare six SVG exports and estimate when a shared tool pays for itself.' },
  { slug: 'design-import', title: 'Import a design', src: 'design-import.md', pathway: 'creators', canonicalPath: 'create/design-import', contentLicense: 'CC-BY-SA-4.0', description: 'Open a Figma, Penpot, Illustrator, InDesign, Photoshop or SVG file in Lolly Design as editable layers, on your device, on your design system.', render: renderDesignImportPage },
  { slug: 'rebrand', title: 'Rebrand a deck', src: 'rebrand.md', pathway: 'creators', canonicalPath: 'create/rebrand', contentLicense: 'CC-BY-SA-4.0', description: 'Move a PowerPoint or PDF deck someone else made onto your design system, on your device: review what Lolly Rebrand suggests for each slide, decide.' },
  { slug: 'integrations', title: 'Integrations', src: 'integrations.md', pathway: 'creators', canonicalPath: 'create/integrations', contentLicense: 'CC-BY-SA-4.0', description: 'The open source projects, design apps, libraries, channels and agents Lolly works with, each with a link to its guide.' },
  { slug: 'extension', title: 'Browser extension', src: 'extension.md', pathway: 'creators', canonicalPath: 'create/extension', contentLicense: 'CC-BY-SA-4.0', description: 'Screenshot web pages and read a site for Lolly Design System Setup from the Lolly web app in a Chromium-based browser, approving every request in the extension.' },
  { slug: 'dam-production', title: 'Create on-brand content from approved DAM assets', src: 'dam-production.md', pathway: 'creators', canonicalPath: 'create/dam-production', contentLicense: 'CC-BY-SA-4.0', description: 'Make an event card from a connected asset library: expose approved sources, constrain edits, produce variants, review finished bytes and check delivery.' },
  { slug: 'exporting', title: 'Export a file', src: 'exporting.md', pathway: 'creators', canonicalPath: 'create/exporting', contentLicense: 'CC-BY-SA-4.0', description: 'Pick the right format for a screen, a printer or another app, set its size and print marks, export many files at once and check what each file includes.' },
  { slug: 'formats', title: 'Formats', src: 'formats.md', pathway: 'creators', canonicalPath: 'create/formats', contentLicense: 'CC-BY-SA-4.0', description: 'Every file format Lolly reads, every format it writes and the ones it does both ways, with a plain-language card behind every chip.', render: renderFormatsPage },
  { slug: 'find-your-work', title: 'Find and recover your work', src: 'find-your-work.md', pathway: 'creators', canonicalPath: 'create/find-your-work', contentLicense: 'CC-BY-SA-4.0', description: 'Where your saved work, downloads and earlier versions are, and how to move everything to another device.' },
  { slug: 'sync', title: 'Sync your devices', src: 'sync.md', pathway: 'creators', canonicalPath: 'create/sync', contentLicense: 'CC-BY-SA-4.0', description: 'Keep your work the same on every device through storage you choose - Dropbox, Google Drive, OneDrive, your own Nextcloud or S3 - with no Lolly server.' },
  { slug: 'collaborate', title: 'Working together', src: 'collaborate.md', pathway: 'creators', canonicalPath: 'create/collaborate', contentLicense: 'CC-BY-SA-4.0', description: 'Edit a tool session with someone else: a private collab between two devices with no account or server, or a work collab through your organisation\'s Lolly Work.' },
  { slug: 'create-a-tool', title: 'Share a design with rules', src: 'create-a-tool.md', pathway: 'creators', canonicalPath: 'create/create-a-tool', contentLicense: 'CC-BY-SA-4.0', description: 'Turn a Lolly Design document into a portable tool: choose editable inputs and limits, connect names across assets, offer themes and layouts, then share it.' },
  { slug: 'collaborating-with-agents', title: 'Collaborating with agents', src: 'collaborating-with-agents.md', pathway: 'creators', canonicalPath: 'create/collaborating-with-agents', contentLicense: 'CC-BY-SA-4.0', description: 'Use the AI model you already have, on a phone, in a browser or on a computer, to draft copy, fill charts and edit designs that follow your brand.' },
  { slug: 'sequence-editor', title: 'The sequence editor', src: 'sequence-editor.md', pathway: 'creators', canonicalPath: 'create/sequence-editor', contentLicense: 'CC-BY-SA-4.0', description: 'Cut a video in Lolly Design\'s timeline: split, trim, cross-fade, mix sound, mark a range, edit Lottie animations and hand off to Premiere.' },
  { slug: 'animating', title: 'Animating: keyframes, depth and a camera', src: 'animating.md', pathway: 'creators', canonicalPath: 'create/animating', contentLicense: 'CC-BY-SA-4.0', description: 'Pose a box at one moment, lift it off the page, and fly a camera over the result - keyframes, depth, the scene camera and Lift layers, all on your device.' },
  { slug: 'presenting', title: 'Presenting with camera', src: 'presenting.md', pathway: 'creators', canonicalPath: 'create/presenting', contentLicense: 'CC-BY-SA-4.0', description: 'Prepare camera framing, a logo and captions over slides or Countdown, with private controls, saved scenes and local recording.' },
  { slug: 'agenda', title: 'Agenda screens and programmes', src: 'agenda.md', pathway: 'creators', canonicalPath: 'create/agenda', contentLicense: 'CC-BY-SA-4.0', description: 'Turn an event programme into branded screens, an interactive page, video, calendars and PowerPoint slides.' },
  { slug: 'interactive-pages', title: 'Live pages that take the clicker', src: 'interactive-pages.md', pathway: 'creators', canonicalPath: 'create/interactive-pages', contentLicense: 'CC-BY-SA-4.0', description: 'Give web pages a focus step, scroll stops and automatic movement while the presenter keeps control of the deck.' },
  { slug: 'casting', title: 'Show your work on a screen', src: 'casting.md', pathway: 'creators', canonicalPath: 'create/casting', contentLicense: 'CC-BY-SA-4.0', description: 'Put slides, a line-up or a sign on a projector, TV or live stream, with your notes on your own screen. From a computer, iPhone, iPhone Duo or iPad.' },
  { slug: 'music-generator', title: 'Music generator', src: 'music-generator.md', pathway: 'creators', canonicalPath: 'create/music-generator', contentLicense: 'CC-BY-SA-4.0', description: 'Make a track in any of Lolly\'s genres: shuffle, choose instruments, set the tune and the mix, then download an M4A or WAV file that is free to use with credit.' },
  { slug: 'background-music', title: 'Free background music generator', src: 'background-music.md', pathway: 'creators', canonicalPath: 'create/background-music', contentLicense: 'CC-BY-SA-4.0', description: 'Make free background music for videos, podcasts, streams and games in more than 50 genres, on your own device. Free for any use, even commercial, with credit.', render: renderMusicHubPage },
  { slug: 'marketing', title: 'Lolly for marketing teams', src: 'marketing.md', pathway: 'creators', canonicalPath: 'create/marketing', contentLicense: 'CC-BY-SA-4.0', description: 'Every size, every language, one source of truth: paste a spreadsheet and get one finished file per row, with routine files made by the people who need them.' },
  { slug: 'sales', title: 'Lolly for sales teams', src: 'sales.md', pathway: 'creators', canonicalPath: 'create/sales', contentLicense: 'CC-BY-SA-4.0', description: 'Walk into every meeting with exactly the file you need: move the old deck onto your design system, write a new one fast and make the one-pager on the way there.' },
  { slug: 'press', title: 'Lolly for the newsroom', src: 'press.md', pathway: 'creators', canonicalPath: 'create/press', contentLicense: 'CC-BY-SA-4.0', description: 'Build each graphic format once, then fill charts, diagrams and maps with live data in the house style, for print and screen.' },
  { slug: 'legal', title: 'Lolly for legal teams', src: 'legal.md', pathway: 'creators', canonicalPath: 'create/legal', contentLicense: 'CC-BY-SA-4.0', description: 'Redact, anonymise, strip and compress a file on your own device, check a file you were sent and read Lolly\'s licence, rights and AI marking positions.' },
  { slug: 'training-creators', title: 'Build a course', src: 'training-creators.md', pathway: 'creators', canonicalPath: 'create/training-creators', contentLicense: 'CC-BY-SA-4.0', description: 'Turn project material into a training course: arrange lessons, write text and practice quizzes, add media, preview as a learner and export a ZIP.' },
  { slug: 'training-delivery', title: 'Deliver and update a course', src: 'training-delivery.md', pathway: 'creators', canonicalPath: 'create/training-delivery', contentLicense: 'CC-BY-SA-4.0', description: 'Choose a course format for each LMS or website, publish and test the package, release new versions and fix the problems people meet most.' },
  { slug: 'positioning', title: 'How Lolly compares', src: 'positioning.md', pathway: 'creators', canonicalPath: 'create/positioning', contentLicense: 'CC-BY-SA-4.0', description: 'Where Lolly fits alongside creative apps, DAMs and storage, with content sovereignty, capability comparisons and separate deployment and maturity limits.' },
  { slug: 'compare', title: 'Lolly compared, tool by tool', src: 'compare.md', pathway: 'creators', canonicalPath: 'create/compare', contentLicense: 'CC-BY-SA-4.0', description: 'What runs on your device and what runs on a Lolly Work server, one page per product: Canva, Adobe, Figma, Penpot, brand portals, rendering APIs and converters.' },
  { slug: 'compare-canva', title: 'Lolly and Canva', src: 'compare-canva.md', pathway: 'creators', canonicalPath: 'create/compare-canva', contentLicense: 'CC-BY-SA-4.0', description: 'Making an on-brand graphic without a subscription: where Lolly and Canva overlap, and what Canva does better today.' },
  { slug: 'compare-adobe', title: 'Lolly and Adobe', src: 'compare-adobe.md', pathway: 'creators', canonicalPath: 'create/compare-adobe', contentLicense: 'CC-BY-SA-4.0', description: 'Converting, exporting and signing files without a Creative Cloud account: where Lolly and Adobe overlap.' },
  { slug: 'compare-figma', title: 'Lolly and Figma', src: 'compare-figma.md', pathway: 'creators', canonicalPath: 'create/compare-figma', contentLicense: 'CC-BY-SA-4.0', description: 'Laying out a design and turning it into a reusable output: where Lolly and Figma overlap, and what Figma does better.' },
  { slug: 'compare-penpot', title: 'Lolly and Penpot', src: 'compare-penpot.md', pathway: 'creators', canonicalPath: 'create/compare-penpot', contentLicense: 'CC-BY-SA-4.0', description: 'Two open-source answers to design work: where Lolly and Penpot overlap, what Penpot does better today, and how the two projects work together.' },
  { slug: 'compare-brand-portals', title: 'Lolly and brand portals', src: 'compare-brand-portals.md', pathway: 'creators', canonicalPath: 'create/compare-brand-portals', contentLicense: 'CC-BY-SA-4.0', description: 'Use Lolly alongside a brand portal or DAM: keep the approved library, make controlled outputs and understand where access, review and delivery sit.' },
  { slug: 'compare-render-apis', title: 'Lolly and rendering APIs', src: 'compare-render-apis.md', pathway: 'creators', canonicalPath: 'create/compare-render-apis', contentLicense: 'CC-BY-SA-4.0', description: 'Running your own image production instead of a hosted rendering API like Bannerbear or Placid: what each does better, how the jobs line up.' },
  { slug: 'compare-converters', title: 'Lolly and online file converters', src: 'compare-converters.md', pathway: 'creators', canonicalPath: 'create/compare-converters', contentLicense: 'CC-BY-SA-4.0', description: 'Turning one file format into another on your own device, without uploading it to a stranger\'s server.' },
  { slug: 'compare-ai-design-mcps', title: 'AI Design MCPs Compared', src: 'compare-ai-design-mcps.md', pathway: 'creators', canonicalPath: 'create/compare-ai-design-mcps', contentLicense: 'CC-BY-SA-4.0', description: 'Compare Lolly Tools and IMG.LY CoDesign for design file imports, print PDF, video, licensing, data handling and agent access.' },
  { slug: 'dashboard', title: 'Settings', src: 'dashboard.md', pathway: 'creators', canonicalPath: 'create/dashboard', contentLicense: 'CC-BY-SA-4.0', description: 'Every tab of Settings in one map: your details, design systems, accessibility, sound, storage, offline downloads, this device, capabilities and activity.' },
  { slug: 'profile', title: 'Profiles', src: 'profile.md', pathway: 'creators', canonicalPath: 'create/profile', contentLicense: 'CC-BY-SA-4.0', description: 'The working identity Lolly creates as - your name, role and contact details, filled into tools automatically and stored on your own device.' },
  { slug: 'search', title: 'Lolly Search', src: 'search.md', pathway: 'creators', canonicalPath: 'create/search', contentLicense: 'CC-BY-SA-4.0', description: 'Press Ctrl-Space and type to reach tools, saved work, assets, settings and the guides from the bar at the foot of the screen.' },
  { slug: 'ask', title: 'Ask Lolly', src: 'ask.md', pathway: 'creators', canonicalPath: 'create/ask', contentLicense: 'CC-BY-SA-4.0', description: 'Type a question and get the matching section of these guides, quoted and cited, with the places in the app that match. Runs on your device.' },
  { slug: 'favourites', title: 'Your favourites', src: 'favourites.md', pathway: 'creators', canonicalPath: 'create/favourites', contentLicense: 'CC-BY-SA-4.0', description: 'Star the tools you use so they lead the gallery, and choose between the drifting strip and Cover Flow.' },
  { slug: 'design-layout', title: 'Layout in Lolly Design', src: 'design-layout.md', pathway: 'creators', canonicalPath: 'create/design-layout', contentLicense: 'CC-BY-SA-4.0', description: 'Flex and grid layouts, groups, pages and precise number fields in Lolly Design.' },
  { slug: 'text-composition', title: 'Text in Lolly Design', src: 'text-composition.md', pathway: 'creators', canonicalPath: 'create/text-composition', contentLicense: 'CC-BY-SA-4.0', description: 'Edit text on canvas, flow articles through frames, compose typography and retain editable source.' },
  { slug: 'fallback-fonts', title: 'Fallback fonts', src: 'fallback-fonts.md', pathway: 'creators', canonicalPath: 'create/fallback-fonts', contentLicense: 'CC-BY-SA-4.0', description: 'Which open fonts draw the scripts a design system\'s fonts cannot, when one downloads, how the page and the export agree, and what still becomes a picture.' },
  { slug: 'hdr-editing', title: 'Wide colour and HDR editing', src: 'hdr-editing.md', pathway: 'creators', canonicalPath: 'create/hdr-editing', contentLicense: 'CC-BY-SA-4.0', description: 'Keep original image and video precision, use authored P3 brand swatches, and choose HDR or SDR output.' },
  { slug: 'generated-music', title: 'Generated music', src: 'generated-music.md', pathway: 'creators', canonicalPath: 'create/generated-music', contentLicense: 'CC-BY-SA-4.0', description: 'How a seed becomes a tune, what stays the same on every device, how each genre\'s instruments are made and measured, and what a track records.' },
  { slug: 'project-asset-transfers', title: 'Shared project assets', src: 'project-asset-transfers.md', pathway: 'creators', canonicalPath: 'create/project-asset-transfers', contentLicense: 'CC-BY-SA-4.0', description: 'With Lolly Work, browse shared project folders, copy files between projects, offer originals to the organisation library and send files to connected services.' },
  { slug: 'builders', title: 'Automate', src: 'builders.md', pathway: 'builders', canonicalPath: 'build/builders', contentLicense: 'CC-BY-SA-4.0', description: 'Make files with Lolly from a link, a script, the command line or an AI agent, and build tools and design systems of your own.', headingId: 'lolly-for-builders', isHub: true },
  { slug: 'mcp', title: 'MCP Server', src: 'mcp.md', pathway: 'builders', canonicalPath: 'build/mcp', contentLicense: 'CC-BY-SA-4.0', description: 'Connect an AI assistant to Lolly over MCP: choose an endpoint, connect a client, then render, check and rebuild decks with the tools.' },
  { slug: 'ai-agents', title: 'AI Agents', src: 'ai-agents.md', pathway: 'builders', canonicalPath: 'build/ai-agents', contentLicense: 'CC-BY-SA-4.0', description: 'Have an AI agent make on-brand files with Lolly: pick a link, the CLI, the MCP server or an open document, then make a first render.' },
  { slug: 'work-document-agents', title: 'Invite an agent', src: 'work/document-agents.md', pathway: 'builders', canonicalPath: 'build/document-agents', contentLicense: 'MPL-2.0', description: 'Let an AI agent read or edit a shared document or project under your identity, for a period you choose, with every call recorded.' },
  { slug: 'open-document-agents', title: 'Agents in an open document', src: 'open-document-agents.md', pathway: 'builders', canonicalPath: 'build/open-document-agents', contentLicense: 'CC-BY-SA-4.0', description: 'Let an AI agent join a document you have open, by invitation, the desktop app, a pairing code or browser site tools, and stay in charge.' },
  { slug: 'mental-model-and-gotchas', title: 'Mental Model and Common Gotchas', src: 'mental-model-and-gotchas.md', pathway: 'builders', canonicalPath: 'build/mental-model-and-gotchas', contentLicense: 'CC-BY-SA-4.0', description: 'Understand .lolly archives vs. design systems, --input.text= CLI flag scoping, device-wide Assets visibility, SKILL.md coverage, and empty telemetry dashboards.' },
  { slug: 'brand-skills', title: 'Brand skills', src: 'brand-skills.md', pathway: 'builders', canonicalPath: 'build/brand-skills', contentLicense: 'CC-BY-SA-4.0', description: 'A brand\'s written standards for each discipline as Agent Skills, carried with the design system and handed to any model through MCP or an exported folder.' },
  { slug: 'tool-skills', title: 'Tool skills', src: 'tool-skills.md', pathway: 'builders', canonicalPath: 'build/tool-skills', contentLicense: 'CC-BY-SA-4.0', description: 'Ship guidance with a tool so AI agents use it well: generated and authored skills, their limits, and where agents find them.' },
  { slug: 'visual-intent', title: 'Start from what the piece has to do', src: 'visual-intent.md', pathway: 'builders', canonicalPath: 'build/visual-intent', contentLicense: 'CC-BY-SA-4.0', description: 'Describe what a piece is for and where people will see it. Lolly picks the tool for each size and gives the reason, without an AI model.' },
  { slug: 'url-mode', title: 'URL Mode', src: 'url-mode.md', pathway: 'builders', canonicalPath: 'build/url-mode', contentLicense: 'CC-BY-SA-4.0', description: 'Every Lolly tool opens from a link with your choices in the address. Read a link, use it on the command line, share, embed, automate or shorten one.' },
  { slug: 'render-from-url', title: 'Draw a picture from a web address', src: 'render-from-url.md', pathway: 'builders', canonicalPath: 'build/render-from-url', contentLicense: 'CC-BY-SA-4.0', description: 'Put a tool\'s settings in an address and lolly.tools answers with an SVG or PNG. For a README, a wiki or a web page, with no account and no key.' },
  { slug: 'url-export', title: 'Links that do something on open', src: 'url-export.md', pathway: 'builders', canonicalPath: 'build/url-export', contentLicense: 'CC-BY-SA-4.0', description: 'Links that download, copy, set a print size, present a deck, embed a tool or sample a timeline the moment they open.' },
  { slug: 'url-app-links', title: 'App links and deep links', src: 'url-app-links.md', pathway: 'builders', canonicalPath: 'build/url-app-links', contentLicense: 'CC-BY-SA-4.0', description: 'Open any view of the app from a link, start the installed app with lolly:// and see what a shared link includes.' },
  { slug: 'cli', title: 'lolly CLI: create and process files', src: 'cli.md', pathway: 'builders', canonicalPath: 'build/cli', contentLicense: 'CC-BY-SA-4.0', description: 'Install the lolly command, make your first file, find tools and inputs, and set up a design system from the terminal.' },
  { slug: 'cli-rendering', title: 'Render with the CLI', src: 'cli-rendering.md', pathway: 'builders', canonicalPath: 'build/cli-rendering', contentLicense: 'CC-BY-SA-4.0', description: 'Which formats render where, print sizes, provenance, video and timelines, share links and every render flag.' },
  { slug: 'cli-files', title: 'CLI file and media utilities', src: 'cli-files.md', pathway: 'builders', canonicalPath: 'build/cli-files', contentLicense: 'CC-BY-SA-4.0', description: 'Clean, convert and redact your own files, and run speech and on-device models, from the terminal.' },
  { slug: 'cli-decks', title: 'Rebuild a deck from the terminal', src: 'cli-decks.md', pathway: 'builders', canonicalPath: 'build/cli-decks', contentLicense: 'CC-BY-SA-4.0', description: 'Renovate an old deck with lolly rebrand, or read, compose, package, check and export it in Lolly Design from a script or an agent.' },
  { slug: 'cli-automation', title: 'CLI batch and automation', src: 'cli-automation.md', pathway: 'builders', canonicalPath: 'build/cli-automation', contentLicense: 'CC-BY-SA-4.0', description: 'Render a spreadsheet of files, gate a catalog in CI, preflight print jobs and measure byte reproducibility, or hand jobs to Lolly Work.' },
  { slug: 'production-checks', title: 'Production checks', src: 'production-checks.md', pathway: 'builders', canonicalPath: 'build/production-checks', contentLicense: 'CC-BY-SA-4.0', description: 'Check a finished file against agreed requirements in Lolly Verify, the CLI or MCP, compare it with a reference and try permitted repairs.' },
  { slug: 'cli-signing', title: 'Signing from the terminal', src: 'cli-signing.md', pathway: 'builders', canonicalPath: 'build/cli-signing', contentLicense: 'CC-BY-SA-4.0', description: 'Set up a signing identity for the CLI, so a file made from the terminal has a name people can verify and not an anonymous key from the device.' },
  { slug: 'tui', title: 'TUI', src: 'tui.md', pathway: 'builders', canonicalPath: 'build/tui', contentLicense: 'CC-BY-SA-4.0', description: 'Lolly in the terminal: browse tools, edit inputs, save projects and export files from the keyboard, with the same engine as the app.' },
  { slug: 'authoring-tools', title: 'Build a tool', src: 'authoring-tools.md', pathway: 'builders', canonicalPath: 'build/authoring-tools', contentLicense: 'CC-BY-SA-4.0', description: 'Write a Lolly tool by hand: a working two-file tool, what each file in the folder does, and which guide covers each part of the manifest, template and hooks.' },
  { slug: 'tool-starters', title: 'Tool templates', src: 'tool-starters.md', pathway: 'builders', canonicalPath: 'build/tool-starters', contentLicense: 'CC-BY-SA-4.0', description: 'Ship templates and presets with a tool, understand templates people save, hide starters for a brand and add motion details to Lolly Design templates.' },
  { slug: 'tool-inputs', title: 'Tool inputs', src: 'tool-inputs.md', pathway: 'builders', canonicalPath: 'build/tool-inputs', contentLicense: 'CC-BY-SA-4.0', description: 'Choose input types and properties, show inputs conditionally, prefill from the profile, keep personal values out of links and reuse shared ids.' },
  { slug: 'tool-structured-inputs', title: 'Structured inputs and canvas controls', src: 'tool-structured-inputs.md', pathway: 'builders', canonicalPath: 'build/tool-structured-inputs', contentLicense: 'CC-BY-SA-4.0', description: 'Build repeating rows, editor canvases with connectors and timelines, groups of numbers and image framing that works the same in every tool.' },
  { slug: 'tool-rendering', title: 'Templates and rendering', src: 'tool-rendering.md', pathway: 'builders', canonicalPath: 'build/tool-rendering', contentLicense: 'CC-BY-SA-4.0', description: 'Write templates and styles that export correctly as vector, raster and print, use design system colours, and produce data formats and HTML.' },
  { slug: 'tool-files', title: 'Assets and file utilities', src: 'tool-files.md', pathway: 'builders', canonicalPath: 'build/tool-files', contentLicense: 'CC-BY-SA-4.0', description: 'Accept library assets or a person\'s own file, and return a transformed file from an on-device utility that never stores or uploads it.' },
  { slug: 'tool-hooks', title: 'Tool hooks and host capabilities', src: 'tool-hooks.md', pathway: 'builders', canonicalPath: 'build/tool-hooks', contentLicense: 'CC-BY-SA-4.0', description: 'Add logic with hooks: when each hook runs and its time budget, design system changes, camera, recording, speech to text, network access and isolation.' },
  { slug: 'tool-composition', title: 'Composition and brand overlays', src: 'tool-composition.md', pathway: 'builders', canonicalPath: 'build/tool-composition', contentLicense: 'CC-BY-SA-4.0', description: 'Embed one tool\'s render in another, pick the design system\'s logo for the background, and adjust a community tool for a brand with an overlay.' },
  { slug: 'tool-publishing', title: 'Publish and localize a tool', src: 'tool-publishing.md', pathway: 'builders', canonicalPath: 'build/tool-publishing', contentLicense: 'CC-BY-SA-4.0', description: 'Get a tool to other people: drop a zip on any Lolly, test hooks with the SDK, share a .lolly, publish to a catalog and translate its labels.' },
  { slug: 'agents-make-tools', title: 'Agents make tools', src: 'agents-make-tools.md', pathway: 'builders', canonicalPath: 'build/agents-make-tools', contentLicense: 'CC-BY-SA-4.0', description: 'Write a Lolly tool as an agent: the smallest tool in full, the input types, what a hook may return, what is refused, and the check, fix and pack loop.' },
  { slug: 'design-tokens', title: 'Design Tokens', src: 'design-tokens.md', pathway: 'builders', canonicalPath: 'build/design-tokens', contentLicense: 'CC-BY-SA-4.0', description: 'One named brand value feeds every tool, the colour picker and Penpot: where tokens come from, the DTCG format, how tools use them and how to theme the app.' },
  { slug: 'token-workflows', title: 'Token workflows', src: 'token-workflows.md', pathway: 'builders', canonicalPath: 'build/token-workflows', contentLicense: 'CC-BY-SA-4.0', description: 'For whoever looks after a design system: inspect a token, choose themes for one document, link fields, review a change and find what uses a token.' },
  { slug: 'brand-pack', title: 'Build a brand pack', src: 'brand-pack.md', pathway: 'builders', canonicalPath: 'build/brand-pack', contentLicense: 'CC-BY-SA-4.0', description: 'Write the token document, add marks with their terms, then build, validate and serve a brand pack from a source checkout, with what a new pack lacks.' },
  { slug: 'authoring-assets', title: 'Authoring assets', src: 'authoring-assets.md', pathway: 'builders', canonicalPath: 'build/authoring-assets', contentLicense: 'CC-BY-SA-4.0', description: 'Add logos, palettes, tokens and fonts that every tool\'s picker offers, from the app with no Git or as reviewed catalog entries, and record their rights.' },
  { slug: 'work-automation-api', title: 'Automate with the Lolly Work API', src: 'work/automation-api.md', pathway: 'builders', canonicalPath: 'build/work-automation-api', contentLicense: 'MPL-2.0', description: 'Render on-brand files from a script: a token, discovery, the effective schema, the document verbs, jobs, callbacks and batches.' },
  { slug: 'learning-integration', title: 'Learning integration', src: 'learning-integration.md', pathway: 'builders', canonicalPath: 'build/learning-integration', contentLicense: 'CC-BY-SA-4.0', description: 'For developers: course packages, website progress storage, the browser progress event, xAPI recovery and building course packages from the command line.' },
  { slug: 'work-resumable-uploads', title: 'Upload large files', src: 'work/resumable-uploads.md', pathway: 'builders', canonicalPath: 'build/resumable-uploads', contentLicense: 'MPL-2.0', description: 'Send large files to Lolly Work in parts that survive a dropped connection: turn scoped uploads on, use lw upload or the API, and know the limits.' },
  { slug: 'overview', title: 'Lolly architecture', src: 'overview.md', pathway: 'builders', canonicalPath: 'build/overview', contentLicense: 'CC-BY-SA-4.0', description: 'For contributors: how the engine, shells and tool packs fit, the repository layout, the ten architectural commitments and the lifecycle of one render.' },
  { slug: 'constraints', title: 'Constraints', src: 'constraints.md', pathway: 'builders', canonicalPath: 'build/constraints', contentLicense: 'CC-BY-SA-4.0', description: 'Why output comes out right: inputs declared in the manifest, logic-less templates and brand values resolved from tokens, with the tests that enforce each.' },
  { slug: 'determinism', title: 'Determinism', src: 'determinism.md', pathway: 'builders', canonicalPath: 'build/determinism', contentLicense: 'CC-BY-SA-4.0', description: 'Same inputs, same file: one render path behind every shell, what is byte-reproducible and what is not, and the receipts for both.' },
  { slug: 'reproducibility', title: 'Reproducibility', src: 'reproducibility.md', pathway: 'builders', canonicalPath: 'build/reproducibility', contentLicense: 'CC-BY-SA-4.0', description: 'A Lolly link has every input in its address, so you can draw the file again next year. What a link leaves out, and how to keep the rest.' },
  { slug: 'document-model', title: 'Document model draft', src: 'document-model.md', pathway: 'builders', canonicalPath: 'build/document-model', contentLicense: 'CC-BY-SA-4.0', description: 'A draft specification of the Lolly document model: the rules that make a complete tool portable, and what is decided, open and not yet built.' },
  { slug: 'colour-engine', title: 'Colour in the engine', src: 'colour-engine.md', pathway: 'builders', canonicalPath: 'build/colour-engine', contentLicense: 'CC-BY-SA-4.0', description: 'How Lolly reads every CSS colour, does its maths in OKLab and writes sRGB, CMYK or Rec.2100 PQ.' },
  { slug: 'design-tool-contract', title: 'Design tool contract', src: 'design-tool-contract.md', pathway: 'builders', canonicalPath: 'build/design-tool-contract', contentLicense: 'CC-BY-SA-4.0', description: 'Declarative rules, portable tool packages and immutable installed revisions.' },
  { slug: 'text-composition-engine', title: 'Authored text composition', src: '../engine/text-composition.md', pathway: 'builders', canonicalPath: 'build/text-composition-engine', contentLicense: 'CC-BY-SA-4.0', description: 'Literal text, pinned fonts, shared shaping, frame and path geometry, native editing and export receipts.' },
  { slug: 'contributing-setup', title: 'Get the source', src: 'contributing-setup.md', pathway: 'builders', canonicalPath: 'build/contributing-setup', contentLicense: 'CC-BY-SA-4.0', description: 'Clone Lolly, install what it needs and open the web app from source: the setup script, a full or partial clone and how to fix a failed setup.' },
  { slug: 'build-guide', title: 'Build Guide', src: 'build-guide.md', pathway: 'builders', canonicalPath: 'build/build-guide', contentLicense: 'CC-BY-SA-4.0', description: 'Pick the Lolly app you want to build from source: the CLI and TUI, desktop, Android, iOS, Linux packages, the web app and its container image.' },
  { slug: 'build-terminal', title: 'Build the CLI and TUI', src: 'build-terminal.md', pathway: 'builders', canonicalPath: 'build/build-terminal', contentLicense: 'CC-BY-SA-4.0', description: 'Run the CLI and TUI from a checkout, see which formats need a browser, and package the CLI for other machines.' },
  { slug: 'build-desktop', title: 'Build the desktop app', src: 'build-desktop.md', pathway: 'builders', canonicalPath: 'build/build-desktop', contentLicense: 'CC-BY-SA-4.0', description: 'Run the desktop app from source and package it for macOS, Windows and Linux, with the brand each build ships.' },
  { slug: 'build-mobile', title: 'Build the mobile apps', src: 'build-mobile.md', pathway: 'builders', canonicalPath: 'build/build-mobile', contentLicense: 'CC-BY-SA-4.0', description: 'Run the Android app on an emulator or phone and build a signed APK and AAB; iOS has its own page.' },
  { slug: 'ios-build', title: 'Building for iOS', src: 'ios-build.md', pathway: 'builders', canonicalPath: 'build/ios-build', contentLicense: 'CC-BY-SA-4.0', description: 'Run Lolly in the iPhone Simulator, sign a build for a device or TestFlight, and release through the protected App Store workflow.' },
  { slug: 'build-obs', title: 'Linux packages', src: 'build-obs.md', pathway: 'builders', canonicalPath: 'build/build-obs', contentLicense: 'CC-BY-SA-4.0', description: 'The RPM, deb, Flatpak and Arch recipes in the repository, what is in each package, how to build with no network and what the Open Build Service would add.' },
  { slug: 'tool-manifest', title: 'Tool manifests', src: 'tool-manifest.md', pathway: 'builders', canonicalPath: 'build/tool-manifest', contentLicense: 'CC-BY-SA-4.0', description: 'The field reference for tool.json: required fields, listing, host needs, the render block, openWith, colourway opt-out, examples and walkthroughs.' },
  { slug: 'host-api', title: 'Host API', src: 'host-api.md', pathway: 'builders', canonicalPath: 'build/host-api', contentLicense: 'CC-BY-SA-4.0', description: 'The host object a tool hook receives: what every shell provides, the optional APIs by job, and the rules for checking them.' },
  { slug: 'url-parameters', title: 'Reserved URL parameters', src: 'url-parameters.md', pathway: 'builders', canonicalPath: 'build/url-parameters', contentLicense: 'CC-BY-SA-4.0', description: 'Every reserved word you can put in a Lolly link, grouped by job, with where each one works and the page that explains the setting.' },
  { slug: 'url-inputs', title: 'Inputs in URLs', src: 'url-inputs.md', pathway: 'builders', canonicalPath: 'build/url-inputs', contentLicense: 'CC-BY-SA-4.0', description: 'Write each kind of input in a link: text, numbers, colours, assets, lists, tables, keyframes and the compact form.' },
  { slug: 'cli-reference', title: 'CLI reference', src: 'cli-reference.md', pathway: 'builders', canonicalPath: 'build/cli-reference', contentLicense: 'CC-BY-SA-4.0', description: 'Exit codes, the --json envelope, global flags, environment variables, file verification and where local state lives.' },
  { slug: 'work-cli', title: 'lw CLI: administer Lolly Work', src: 'work/cli.md', pathway: 'builders', canonicalPath: 'build/lw-cli', contentLicense: 'MPL-2.0', description: 'Every lw command for running a Lolly Work instance: people, sources, catalog, renders, audit and governance.' },
  { slug: 'work-api', title: 'Lolly Work API reference', src: 'work/api.md', pathway: 'builders', canonicalPath: 'build/work-api', contentLicense: 'MPL-2.0', description: 'The routes the console, the lw CLI and the apps call, grouped by job, with who may call each one.' },
  { slug: 'data-transfer', title: 'Data transfer', src: 'data-transfer.md', pathway: 'builders', canonicalPath: 'build/data-transfer', contentLicense: 'CC-BY-SA-4.0', description: 'The lolly-backup bundle format: what is in the zip, how versions are checked, how an import merges with existing work and what is tested.' },
  { slug: 'operators', title: 'Manage', src: 'operators.md', pathway: 'managers', canonicalPath: 'manage/organisation-management', contentLicense: 'CC-BY-SA-4.0', description: 'A tour of Lolly Work for the people who run it: invite a team, connect a library, approve work, set up partners, update and back up.', headingId: 'lolly-for-operators', isHub: true },
  { slug: 'work-invitations', title: 'Invite people and handle requests', src: 'work/invitations.md', pathway: 'managers', canonicalPath: 'manage/invite-people', contentLicense: 'MPL-2.0', description: 'Invite people to the workspace or a project, send invite links, set passwords from a link, and answer requests to join and for access.' },
  { slug: 'work-permissions', title: 'Roles and grants', src: 'work/permissions.md', pathway: 'managers', canonicalPath: 'manage/permissions', contentLicense: 'MPL-2.0', description: 'The seven roles, every action they carry and the deny-wins grants that adjust them, with owner-only powers and guests.' },
  { slug: 'work-governance', title: 'Policy and governance', src: 'work/governance.md', pathway: 'managers', canonicalPath: 'manage/governance', contentLicense: 'MPL-2.0', description: 'Tool overlays, input locking, profile policy, feature flags, policy-as-code.' },
  { slug: 'work-approvals', title: 'Approvals', src: 'work/approvals.md', pathway: 'managers', canonicalPath: 'manage/approvals', contentLicense: 'MPL-2.0', description: 'Approval chains, separation of duties and what an approval can gate, including review of a frozen set of source files.' },
  { slug: 'work-ai-policy', title: 'Manage organisation AI policy', src: 'work/ai-policy.md', pathway: 'managers', canonicalPath: 'manage/managed-ai', contentLicense: 'MPL-2.0', description: 'Approval ceiling, operator stop switch, execution enforcement and online policy leases.' },
  { slug: 'adoption-governance', title: 'Adoption & Governance', src: 'adoption-governance.md', pathway: 'managers', canonicalPath: 'manage/adoption-governance', contentLicense: 'CC-BY-SA-4.0', description: 'Adopting Lolly across a team: who approves tools, how brand rules become enforceable, and what changes in a creative workflow.' },
  { slug: 'work-catalog', title: 'Catalog and content', src: 'work/catalog.md', pathway: 'managers', canonicalPath: 'manage/catalog', contentLicense: 'MPL-2.0', description: 'Brand packs, member submissions, metadata fields, collections, versions, expiry and holds, and read-only DAM providers.' },
  { slug: 'work-design-system-administration', title: 'Design-system administration', src: 'work/design-system-administration.md', pathway: 'managers', canonicalPath: 'manage/design-system-administration', contentLicense: 'MPL-2.0', description: 'Choose which design system a deployment serves, preview and apply a switch or retirement, manage connect downloads and connect brand rules to tools.' },
  { slug: 'use-with-dam', title: 'Use Lolly with your existing DAM', src: 'use-with-dam.md', pathway: 'managers', canonicalPath: 'manage/use-with-dam', contentLicense: 'CC-BY-SA-4.0', description: 'Keep your DAM as the source of record while Lolly makes content from approved assets. Responsibilities, access, review, delivery and optional migration.' },
  { slug: 'dam-transition', title: 'Plan a DAM transition without disrupting content teams', src: 'dam-transition.md', pathway: 'managers', canonicalPath: 'manage/dam-transition', contentLicense: 'CC-BY-SA-4.0', description: 'Plan library inventory, approval responsibilities, coexistence, original-file checks and administrator adoption before a supported DAM cutover.' },
  { slug: 'work-offboarding', title: 'Leave a DAM', src: 'work/offboarding.md', pathway: 'managers', canonicalPath: 'manage/leave-a-dam', contentLicense: 'MPL-2.0', description: 'Choose a DAM offboarding path: self-host Lolly Work, Nextcloud or Git, or export to a hosted drive. Compare transfer steps, originals, links and recovery.' },
  { slug: 'dam-partners', title: 'Lolly for DAM vendors and implementation partners', src: 'dam-partners.md', pathway: 'managers', canonicalPath: 'manage/dam-partners', contentLicense: 'CC-BY-SA-4.0', description: 'Extend an existing DAM into governed content production: customer workflows, integration responsibilities, evaluation and the freedom to keep or change systems.' },
  { slug: 'work-file-preview', title: 'Asset previews', src: 'work/file-preview.md', pathway: 'managers', canonicalPath: 'manage/asset-previews', contentLicense: 'MPL-2.0', description: 'Disposable PDF previews of EPS, EMF and WMF files in the asset viewer, and how the render worker converts them safely.' },
  { slug: 'work-team-projects', title: 'Team projects', src: 'work/team-projects.md', pathway: 'managers', canonicalPath: 'manage/team-projects', contentLicense: 'MPL-2.0', description: 'Who sees a team project, what each project role allows, saving from Lolly, shared files and subfolders, and saving conflicts.' },
  { slug: 'work-sharing', title: 'Share renders and links', src: 'work/sharing.md', pathway: 'managers', canonicalPath: 'manage/share-renders-and-links', contentLicense: 'MPL-2.0', description: 'Signed links that expire and can be turned off, guest and password links, links to library assets and collections, server renders and provenance.' },
  { slug: 'work-renders', title: 'Render jobs and batches', src: 'work/renders.md', pathway: 'managers', canonicalPath: 'manage/render-jobs', contentLicense: 'MPL-2.0', description: 'Durable render jobs and batches that recover after a restart, file checks, execution evidence and render identity, and production still checks.' },
  { slug: 'work-delivery', title: 'Organisation delivery destinations', src: 'work/delivery.md', pathway: 'managers', canonicalPath: 'manage/organisation-delivery', contentLicense: 'MPL-2.0', description: 'Send finished exports to fixed organisation destinations: S3, WebDAV, signed HTTPS, Brandfolder or Cloudinary, with receipts, retries and optional approval.' },
  { slug: 'work-move-from-render-api', title: 'Move from a hosted render API', src: 'work/move-from-render-api.md', pathway: 'managers', canonicalPath: 'manage/move-from-render-api', contentLicense: 'MPL-2.0', description: 'Move image production from Bannerbear or Placid to your own server: read the account, import or rebuild designs and compare before you cut over.' },
  { slug: 'work-project-portability', title: 'Preview a project transfer', src: 'work/project-portability.md', pathway: 'managers', canonicalPath: 'manage/project-transfer-preview', contentLicense: 'MPL-2.0', description: 'Read-only project inventory, access mapping, file and history coverage, and preparation for moving work between instances.' },
  { slug: 'work-run-a-partner-programme', title: 'Run a partner programme', src: 'work/run-a-partner-programme.md', pathway: 'managers', canonicalPath: 'manage/run-a-partner-programme', contentLicense: 'MPL-2.0', description: 'For partner teams: what partners get and see, how a programme fits together and where to start, with a guide for each subject.' },
  { slug: 'work-partner-people', title: 'People and the partnership', src: 'work/partner-people.md', pathway: 'managers', canonicalPath: 'manage/partner-people', contentLicense: 'MPL-2.0', description: 'Create a partner programme, invite people by list or domain, then end a partnership at once or on a date with a notice, and reopen an end.' },
  { slug: 'work-partner-templates', title: 'Partner templates', src: 'work/partner-templates.md', pathway: 'managers', canonicalPath: 'manage/partner-templates', contentLicense: 'MPL-2.0', description: 'Publish ready pieces to a partner programme, fill inputs from each company\'s details, and bring out new versions or retire a template.' },
  { slug: 'work-partner-shared-assets', title: 'Shared assets and licences', src: 'work/partner-shared-assets.md', pathway: 'managers', canonicalPath: 'manage/partner-shared-assets', contentLicense: 'MPL-2.0', description: 'What reaches partners: collections, provider folders, the licence gate, files marked as your own, and the credits that travel with links.' },
  { slug: 'work-partner-co-branding', title: 'Co-branding and partner kits', src: 'work/partner-co-branding.md', pathway: 'managers', canonicalPath: 'manage/partner-co-branding', contentLicense: 'MPL-2.0', description: 'Give each partner company its details, logos for light and dark surfaces and a partner kit, and what a co-branded file records.' },
  { slug: 'work-partner-approvals', title: 'Partner approvals', src: 'work/partner-approvals.md', pathway: 'managers', canonicalPath: 'manage/partner-approvals', contentLicense: 'MPL-2.0', description: 'The reviews a team can turn on, off by default: contact edits, partner kit changes, requests from partners\' agents and one approval for a template\'s variants.' },
  { slug: 'work-partner-agents', title: 'Partners\' agents', src: 'work/partner-agents.md', pathway: 'managers', canonicalPath: 'manage/partner-agents', contentLicense: 'MPL-2.0', description: 'Give a partner\'s AI agent a token that sees what the company\'s people see: scopes, expiry, limits and usage, and the context it reads over MCP.' },
  { slug: 'partner-portals-mcp', title: 'Co-branded partner portals and agent tokens', src: 'partner-portals-mcp.md', pathway: 'managers', canonicalPath: 'manage/partner-portals-mcp', contentLicense: 'CC-BY-SA-4.0', description: 'Give each partner company a co-branded workspace and its AI agents an MCP token, with scopes, limits and what stops when access ends.' },
  { slug: 'work-provider-guides', title: 'Connect an asset source', src: 'work/providers/README.md', pathway: 'managers', canonicalPath: 'manage/provider-guides', contentLicense: 'MPL-2.0', description: 'Bring files from a drive, bucket, repository or DAM into the Lolly Work catalog: choose a source, connect it in four steps and see what each one supports.' },
  { slug: 'work-provider-webdav', title: 'WebDAV / Nextcloud', src: 'work/providers/webdav.md', pathway: 'managers', canonicalPath: 'manage/provider-webdav', contentLicense: 'MPL-2.0', description: 'Connect a self-hosted Nextcloud or WebDAV library to Lolly Work. Guided setup, original checks and a separate file-transfer route for DAM offboarding.' },
  { slug: 'work-provider-s3', title: 'S3 / S3-compatible', src: 'work/providers/s3.md', pathway: 'managers', canonicalPath: 'manage/provider-s3', contentLicense: 'MPL-2.0', description: 'AWS S3, MinIO or Ceph RGW: a private bucket federated read-only, every request freshly signed.' },
  { slug: 'work-provider-git', title: 'Git raw manifest', src: 'work/providers/git.md', pathway: 'managers', canonicalPath: 'manage/provider-git', contentLicense: 'MPL-2.0', description: 'Connect a catalog manifest and files from a Git repository, including a self-hosted forge. Review and commit a curated DAM export before connecting Lolly Work.' },
  { slug: 'work-provider-brandfolder', title: 'Brandfolder integration with Lolly', src: 'work/providers/brandfolder.md', pathway: 'managers', canonicalPath: 'manage/provider-brandfolder', contentLicense: 'MPL-2.0', description: 'Connect Brandfolder to Lolly Work: onboarding, approved assets and attachment checks, plus offboarding to self-hosted storage with S3, MinIO or Ceph.' },
  { slug: 'work-provider-optimizely-cmp', title: 'Optimizely CMP integration with Lolly', src: 'work/providers/optimizely-cmp.md', pathway: 'managers', canonicalPath: 'manage/provider-optimizely-cmp', contentLicense: 'MPL-2.0', description: 'Connect Optimizely CMP to Lolly Work with scoped onboarding and optional export publishing. Understand offboarding limits before planning S3 storage.' },
  { slug: 'work-provider-imagerelay', title: 'Image Relay integration with Lolly', src: 'work/providers/imagerelay.md', pathway: 'managers', canonicalPath: 'manage/provider-imagerelay', contentLicense: 'MPL-2.0', description: 'Connect Image Relay to Lolly Work with mapped expiry and scoped access. Plan offboarding to self-hosted S3 storage, including tenants moved to Canto.' },
  { slug: 'work-provider-canto', title: 'Canto integration with Lolly', src: 'work/providers/canto.md', pathway: 'managers', canonicalPath: 'manage/provider-canto', contentLicense: 'MPL-2.0', description: 'Connect Canto to Lolly Work: onboarding, approval and expiry checks, original-file qualification and offboarding to self-hosted S3, MinIO or Ceph storage.' },
  { slug: 'work-provider-acquia-dam', title: 'Acquia DAM / Widen integration with Lolly', src: 'work/providers/acquia-dam.md', pathway: 'managers', canonicalPath: 'manage/provider-acquia-dam', contentLicense: 'MPL-2.0', description: 'Connect Acquia DAM (Widen) to Lolly Work with approval, release and expiry checks. Plan offboarding to a self-hosted library using S3-compatible storage.' },
  { slug: 'work-provider-intelligencebank', title: 'IntelligenceBank integration with Lolly', src: 'work/providers/intelligencebank.md', pathway: 'managers', canonicalPath: 'manage/provider-intelligencebank', contentLicense: 'MPL-2.0', description: 'Connect IntelligenceBank to Lolly Work: onboarding with workflow and availability checks, then qualified offboarding to a self-hosted library with S3 storage.' },
  { slug: 'work-provider-cloudinary', title: 'Cloudinary integration with Lolly', src: 'work/providers/cloudinary.md', pathway: 'managers', canonicalPath: 'manage/provider-cloudinary', contentLicense: 'MPL-2.0', description: 'Connect Cloudinary to Lolly Work: onboarding with folder, metadata and original-file checks, plus conditional offboarding to self-hosted S3-compatible storage.' },
  { slug: 'work-provider-orange-logic', title: 'Orange Logic integration with Lolly', src: 'work/providers/orange-logic.md', pathway: 'managers', canonicalPath: 'manage/provider-orange-logic', contentLicense: 'MPL-2.0', description: 'Connect Orange Logic renditions to Lolly Work with scoped onboarding. Understand offboarding limits and S3 storage; protected originals block cutover.' },
  { slug: 'work-provider-penpot', title: 'Penpot', src: 'work/providers/penpot.md', pathway: 'managers', canonicalPath: 'manage/provider-penpot', contentLicense: 'MPL-2.0', description: 'Design tokens from a Penpot you host feed a Lolly Work design system; boards are imported one at a time.' },
  { slug: 'work-provider-dropbox', title: 'Dropbox', src: 'work/providers/dropbox.md', pathway: 'managers', canonicalPath: 'manage/provider-dropbox', contentLicense: 'MPL-2.0', description: 'Connect a Dropbox folder to Lolly Work, including files exported from a DAM. Read-only access, recursive listing and stable file identities.' },
  { slug: 'work-provider-gdrive', title: 'Google Drive', src: 'work/providers/gdrive.md', pathway: 'managers', canonicalPath: 'manage/provider-gdrive', contentLicense: 'MPL-2.0', description: 'Connect a Google Drive folder to Lolly Work, including files exported from a DAM. Guided setup, original-file checks and flat-folder limits.' },
  { slug: 'work-provider-o365', title: 'Microsoft 365 / SharePoint', src: 'work/providers/o365.md', pathway: 'managers', canonicalPath: 'manage/provider-o365', contentLicense: 'MPL-2.0', description: 'Connect OneDrive or SharePoint to Lolly Work, including a separate DAM export and upload. Check folder listing, drive-wide search and member access.' },
  { slug: 'work-provider-tenant-check', title: 'Check a source on your own tenant', src: 'work/providers/tenant-check.md', pathway: 'managers', canonicalPath: 'manage/provider-tenant-check', contentLicense: 'MPL-2.0', description: 'Before you rely on a source built from vendor documentation, confirm its fields, its original files and who sees them on your own tenant.' },
  { slug: 'work-identity', title: 'Sign-in and sessions', src: 'work/identity.md', pathway: 'managers', canonicalPath: 'manage/sign-in-and-sessions', contentLicense: 'MPL-2.0', description: 'Choose how colleagues sign in, decide who gets in, set session length and renewal, link several sign-ins to one person, and end access.' },
  { slug: 'work-account-lifecycle', title: 'Account data controls', src: 'work/account-lifecycle.md', pathway: 'managers', canonicalPath: 'manage/account-data-controls', contentLicense: 'MPL-2.0', description: 'Owner metadata exports, scoped offboarding, documented limits and review of shared content.' },
  { slug: 'configuration', title: 'Profiles, brands and tool configuration', src: 'configuration.md', pathway: 'managers', canonicalPath: 'manage/profiles-and-brands', contentLicense: 'CC-BY-SA-4.0', description: 'Set an instance\'s brand, its tools, what each tool may do on a device and which features people see, in files you can review.' },
  { slug: 'work-partner-programmes', title: 'Partner programmes', src: 'work/partner-programmes.md', pathway: 'managers', canonicalPath: 'manage/partner-programmes', contentLicense: 'MPL-2.0', description: 'The reference for partner programmes: tools and files, company details and logos, templates, licences, agent tokens, routes and audit events.' },
  { slug: 'operate', title: 'Deploy', src: 'operate.md', pathway: 'operators', canonicalPath: 'operate/index', contentLicense: 'CC-BY-SA-4.0', description: 'Choose how to run Lolly: Kubernetes and Rancher, one server, AWS, UpCloud, YunoHost or a static host, and what each one needs.', headingId: 'deploy-operate', isHub: true },
  { slug: 'work-platform-deployment', title: 'Lolly Work on Kubernetes', src: 'work/platform-deployment.md', pathway: 'operators', canonicalPath: 'operate/platform-deployment', contentLicense: 'MPL-2.0', description: 'Try Lolly Work on Kubernetes with one Helm command, then install it with PostgreSQL and single sign-on on K3s, RKE2 or Rancher.' },
  { slug: 'work-self-host', title: 'Run Lolly Work', src: 'work/self-host.md', pathway: 'operators', canonicalPath: 'operate/run-your-own-server', contentLicense: 'MPL-2.0', description: 'Pick the path that matches what you have: Kubernetes, the public demo, a trial on your computer, one Linux server or YunoHost.' },
  { slug: 'work-ready-made-package', title: 'Install the ready-made package', src: 'work/ready-made-package.md', pathway: 'operators', canonicalPath: 'operate/ready-made-package', contentLicense: 'MPL-2.0', description: 'One Docker Compose folder with Lolly Work, PostgreSQL, the matching web app and automatic HTTPS, with backup, restore and update steps.' },
  { slug: 'work-install', title: 'Install Lolly Work', src: 'work/install.md', pathway: 'operators', canonicalPath: 'operate/install-work', contentLicense: 'MPL-2.0', description: 'From a source checkout to a running instance on one server: try it locally, add PostgreSQL and secrets, then run it with Compose, systemd or YunoHost.' },
  { slug: 'work-cloud-deployment', title: 'Run Lolly Work on UpCloud or Evroc', src: 'work/cloud-deployment.md', pathway: 'operators', canonicalPath: 'operate/cloud-deployment', contentLicense: 'MPL-2.0', description: 'What the OpenTofu and Terraform modules create, how the two providers differ, moving a PostgreSQL database safely, and capacity and recovery checks.' },
  { slug: 'work-aws-compatible', title: 'Run Lolly Work on AWS or MulgaDC Spinifex', src: 'work/aws-compatible.md', pathway: 'operators', canonicalPath: 'operate/aws-compatible', contentLicense: 'MPL-2.0', description: 'Run Lolly Work on AWS or on MulgaDC Spinifex: EKS with the chart, the Lolly appliance, one VM or managed PostgreSQL and S3.' },
  { slug: 'work-customer-setup', title: 'Configure your first Lolly Work instance', src: 'work/customer-setup.md', pathway: 'operators', canonicalPath: 'operate/customer-setup', contentLicense: 'MPL-2.0', description: 'A six-step walk through Customer setup: deployment, owner identity, SCIM, assets and a checked sample, then applying the generated configuration.' },
  { slug: 'deployment', title: 'Host the Lolly web app', src: 'deployment.md', pathway: 'operators', canonicalPath: 'operate/deployment', contentLicense: 'CC-BY-SA-4.0', description: 'Serve the Lolly web app from any static host, online or air-gapped: the routes, the six headers, the design system and the optional services.' },
  { slug: 'build-kubernetes', title: 'Lolly web app on Kubernetes', src: 'build-kubernetes.md', pathway: 'operators', canonicalPath: 'operate/build-kubernetes', contentLicense: 'CC-BY-SA-4.0', description: 'Install the Lolly web app on Kubernetes with Helm: pick a signed image, add TLS, turn on MCP or the certificate service and update by digest.' },
  { slug: 'connector-origins', title: 'Configure connector origins', src: 'connector-origins.md', pathway: 'operators', canonicalPath: 'operate/connector-origins', contentLicense: 'CC-BY-SA-4.0', description: 'Exact HTTPS connector origins, deployment headers and native request policy.' },
  { slug: 'work-operations', title: 'Keep Lolly Work running', src: 'work/operations.md', pathway: 'operators', canonicalPath: 'operate/operations', contentLicense: 'MPL-2.0', description: 'Upgrades, backups and restores, secret rotation, health and storage alerts, rate limits, scan hooks, notifications and SIEM forwarding.' },
  { slug: 'work-metrics', title: 'Metrics and alerts', src: 'work/metrics.md', pathway: 'operators', canonicalPath: 'operate/metrics', contentLicense: 'MPL-2.0', description: 'Every metric Lolly Work exports on /metrics with its type and labels, the suggested Prometheus alerts and the Grafana dashboard the Helm chart can install.' },
  { slug: 'work-telemetry', title: 'Telemetry and dashboards', src: 'work/telemetry.md', pathway: 'operators', canonicalPath: 'operate/telemetry', contentLicense: 'MPL-2.0', description: 'What is recorded, what never is, and how attribution consent works.' },
  { slug: 'work-audit', title: 'Audit log', src: 'work/audit.md', pathway: 'operators', canonicalPath: 'operate/audit', contentLicense: 'MPL-2.0', description: 'The hash-chained record, verification, and anchoring the head off-box.' },
  { slug: 'work-edge-cdn', title: 'Put a CDN in front of Lolly Work', src: 'work/edge-cdn.md', pathway: 'operators', canonicalPath: 'operate/edge-cdn', contentLicense: 'MPL-2.0', description: 'Serve Lolly Work\'s public files through Bunny or Cloudflare: the per-hostname jurisdiction rule, configuration and credentials, purges and the probe.' },
  { slug: 'work-enterprise-identity', title: 'Set up enterprise identity', src: 'work/enterprise-identity.md', pathway: 'operators', canonicalPath: 'operate/enterprise-identity', contentLicense: 'MPL-2.0', description: 'Connect an enterprise identity provider with logout and optional assurance, qualify it, operate it, and mint SCIM and service tokens.' },
  { slug: 'work-identity-providers', title: 'Sign-in provider recipes', src: 'work/identity-providers.md', pathway: 'operators', canonicalPath: 'operate/sign-in-provider-recipes', contentLicense: 'MPL-2.0', description: 'Configure Google, Entra ID, Okta, Keycloak, Auth0, GitHub or a SAML broker, several providers at once, and reverse-proxy sign-in.' },
  { slug: 'work-c2pa', title: 'Configure Lolly Work export signing', src: 'work/c2pa.md', pathway: 'operators', canonicalPath: 'operate/work-export-signing', contentLicense: 'MPL-2.0', description: 'Give a deployment a signing identity so server exports carry a verifiable Content Credential: a self-made root in one command, or your organisation\'s CA.' },
  { slug: 'work-production-readiness', title: 'Check a deployment before production', src: 'work/production-readiness.md', pathway: 'operators', canonicalPath: 'operate/production-readiness', contentLicense: 'MPL-2.0', description: 'Run the read-only checker against your configuration or rendered manifests, read its results, and add the evidence only you can supply.' },
  { slug: 'work-overview', title: 'Lolly Work architecture', src: 'work/overview.md', pathway: 'operators', canonicalPath: 'operate/work-architecture', contentLicense: 'MPL-2.0', description: 'Lolly Work in one page: what stays on the device, what the server holds and serves, the two codebases and the trust model.' },
  { slug: 'work-deployment', title: 'How a Lolly Work deployment fits together', src: 'work/deployment.md', pathway: 'operators', canonicalPath: 'operate/work-deployment-options', contentLicense: 'MPL-2.0', description: 'The parts every Lolly Work deployment runs, which ones you can leave out, the two ways to render, the Helm values to know and offline operation.' },
  { slug: 'work-official-installations', title: 'Official installation routes', src: 'work/official-installations.md', pathway: 'operators', canonicalPath: 'operate/official-installations', contentLicense: 'MPL-2.0', description: 'Which project packages exist, what each has passed, how to verify release signatures, and how to mirror every download for a restricted network.' },
  { slug: 'sovereign-production', title: 'Sovereign creative production', src: 'sovereign-production.md', pathway: 'operators', canonicalPath: 'operate/sovereign-production', contentLicense: 'CC-BY-SA-4.0', description: 'Make, sign and verify files locally as one part of content sovereignty. Inspect the dependencies, optional network services and limits of the workflow.', register: 'stage' },
  { slug: 'work-wasm-deployment', title: 'WebAssembly and Kubewarden choices', src: 'work/wasm-deployment.md', pathway: 'operators', canonicalPath: 'operate/wasm-deployment', contentLicense: 'MPL-2.0', description: 'Optional WebAssembly tracks: evaluating Kubewarden admission policies and preparing a component host. A normal install needs neither.' },
  { slug: 'work-kubewarden', title: 'How Lolly uses Kubewarden', src: 'work/kubewarden.md', pathway: 'operators', canonicalPath: 'operate/kubewarden', contentLicense: 'MPL-2.0', description: 'Where Lolly uses Kubewarden, what its policies check on a Lolly Work cluster, what an administrator sees in Setup and which Kubewarden release the policy set is qualified against.' },
  { slug: 'work-admission-policy', title: 'Admission policy with Kubewarden', src: 'work/admission-policy.md', pathway: 'operators', canonicalPath: 'operate/admission-policy', contentLicense: 'MPL-2.0', description: 'What Lolly Work pods need from an admission policy, a ready Kubewarden policy set pinned by digest, a preflight check and how the set was qualified.' },
  { slug: 'work-configuration', title: 'Lolly Work instance configuration', src: 'work/configuration.md', pathway: 'operators', canonicalPath: 'operate/instance-configuration', contentLicense: 'MPL-2.0', description: 'Every instance.json key and every LW_* environment variable, with defaults.' },
  { slug: 'catalog-resource-reading', title: 'Read verified catalog resources', src: 'catalog-resource-reading.md', pathway: 'operators', canonicalPath: 'operate/catalog-resource-reading', contentLicense: 'CC-BY-SA-4.0', description: 'How a client verifies signed catalog resources before use, the read limits, and how exact source reads stay fixed in History.' },
  { slug: 'deploy-delivery', title: 'Delivery deployment', src: 'deploy-delivery.md', pathway: 'operators', canonicalPath: 'operate/deploy-delivery', contentLicense: 'CC-BY-SA-4.0', description: 'Serve public files and private workspace responses safely: signed catalog updates, retained hashed files, model integrity, optional edges and release checks.' },
  { slug: 'work-instance-pack-production', title: 'Build a verified instance pack', src: 'work/instance-pack-production.md', pathway: 'operators', canonicalPath: 'operate/instance-pack-production', contentLicense: 'MPL-2.0', description: 'Derive raw Lolly Work packs from signed releases while preserving asset addresses, renditions and release custody.' },
  { slug: 'work-shell-deployment-workflow', title: 'Shell deployment workflow', src: 'work/shell-deployment-workflow.md', pathway: 'operators', canonicalPath: 'operate/shell-deployment-workflow', contentLicense: 'MPL-2.0', description: 'Publish a qualified Lolly web app build to a private Lolly Work instance without rebuilding its image: prepare the request, then run and resume the deployment.' },
  { slug: 'work-release-1-2-0', title: 'Release 1.2.0', src: 'work/release-1-2-0.md', pathway: 'operators', canonicalPath: 'operate/release-1-2-0', contentLicense: 'MPL-2.0', description: 'Lolly Work 1.2.0 paired with Lolly 1.2.0, partner programmes, changes since 1.1.3, migrations and YunoHost packaging.' },
  { slug: 'work-release-1-1-3', title: 'Release 1.1.3', src: 'work/release-1-1-3.md', pathway: 'operators', canonicalPath: 'operate/release-1-1-3', contentLicense: 'MPL-2.0', description: 'Lolly Work 1.1.3 paired with Lolly 1.1.3, changes since 1.1.2, migrations, the first published chart and YunoHost packaging.' },
  { slug: 'work-release-1-1-2', title: 'Release 1.1.2', src: 'work/release-1-1-2.md', pathway: 'operators', canonicalPath: 'operate/release-1-1-2', contentLicense: 'MPL-2.0', description: 'Lolly Work 1.1.2 paired with Lolly 1.1.2, what Lolly 1.1.2 needs from Lolly Work, changes since 1.1.1, migrations, images and YunoHost packaging.' },
  { slug: 'work-past-releases', title: 'Past releases', src: 'work/past-releases.md', pathway: 'operators', canonicalPath: 'operate/past-releases', contentLicense: 'MPL-2.0', description: 'Lolly Work 1.1.1 and 1.1.0 kept as a record: matched components, changes, migrations, image digests and YunoHost packaging.' },
  { slug: 'trust', title: 'Trust', src: 'trust.md', pathway: 'trust', canonicalPath: 'trust/trust', contentLicense: 'CC-BY-SA-4.0', description: 'Where your content comes from, how to check it yourself, and what happens to your data. The claims on this site with the mechanism that enforces each one.', headingId: 'trust', isHub: true },
  { slug: 'privacy', title: 'Privacy Policy', src: 'privacy.md', pathway: 'trust', canonicalPath: 'trust/privacy', contentLicense: 'CC-BY-SA-4.0', description: 'What happens to your files and data: what stays on your device, every request the app can make, what the lolly.tools services keep and whom to ask.' },
  { slug: 'verify-yourself', title: 'Verify It Yourself', src: 'verify-yourself.md', pathway: 'trust', canonicalPath: 'trust/verify-yourself', contentLicense: 'CC-BY-SA-4.0', description: 'Check this site\'s claims against a real export, step by step. No account, no trust required, and nothing you cannot run yourself.' },
  { slug: 'content-credentials-identity', title: 'Content Credentials', src: 'content-credentials-identity.md', pathway: 'trust', canonicalPath: 'trust/content-credentials-identity', contentLicense: 'CC-BY-SA-4.0', description: 'What a Content Credential tells you, what each Lolly Verify verdict means, and how to put your verified name on the files you export.' },
  { slug: 'what-verify-checks', title: 'What Lolly Verify checks', src: 'what-verify-checks.md', pathway: 'trust', canonicalPath: 'trust/what-verify-checks', contentLicense: 'CC-BY-SA-4.0', description: 'Beyond the credential: the Lolly Imprint, AI declarations, makers\' watermarks, the deep scan, SEAL signatures and hidden data, and where each check runs.' },
  { slug: 'creative-rights', title: 'Creative rights and credits', src: 'creative-rights.md', pathway: 'trust', canonicalPath: 'trust/creative-rights', contentLicense: 'CC-BY-SA-4.0', description: 'How Lolly records a source licence, works out what it asks of the use you are making, writes the credit into the file, and tells you the part only you can do.', register: 'stage' },
  { slug: 'tenets', title: 'Tenets', src: 'tenets.md', pathway: 'trust', canonicalPath: 'trust/tenets', contentLicense: 'CC-BY-SA-4.0', author: 'Andy Fitzsimon', description: 'Our vision, values and mission: all potential to all mediums.', register: 'stage', immersive: true, render: renderTenetsPage },
  { slug: 'status-quo', title: 'The trade we never agreed to', src: 'status-quo.md', pathway: 'trust', canonicalPath: 'trust/status-quo', contentLicense: 'CC-BY-SA-4.0', description: 'Uploading a logo to a stranger for a resize. Artwork locked behind a lapsed plan. The frictions we all learned to accept, and what replaces them.', register: 'stage' },
  { slug: 'input-not-impersonation', title: 'Input, not impersonation', src: 'input-not-impersonation.md', pathway: 'trust', canonicalPath: 'trust/input-not-impersonation', contentLicense: 'CC-BY-SA-4.0', description: 'An AI agent may fill in the inputs and may not claim to be you. Where the line sits, how it is enforced, and what a rogue agent still cannot do.', register: 'stage' },
  { slug: 'ai-stance', title: 'Our AI Stance', src: 'ai-stance.md', pathway: 'trust', canonicalPath: 'trust/ai-stance', contentLicense: 'CC-BY-SA-4.0', description: 'AI is welcome as labour and refused as impersonation. Where Lolly stands on generated content, and the machinery that enforces each commitment.', register: 'stage' },
  { slug: 'ai-features', title: 'Generated once, rendered the same', src: 'ai-features.md', pathway: 'trust', canonicalPath: 'trust/ai-features', contentLicense: 'CC-BY-SA-4.0', description: 'Text-to-speech, upscaling and background removal: generated once, then rendered identically. Why inventing pixels is marked AI and removing them is not.' },
  { slug: 'without-ai', title: 'Lolly without AI', src: 'without-ai.md', pathway: 'trust', canonicalPath: 'trust/without-ai', contentLicense: 'CC-BY-SA-4.0', description: 'Lolly fills a template with your own words, pictures and data, the same way every time. Where a model can appear and how to keep every one of them out.' },
  { slug: 'inclusive-design', title: 'Inclusive Design', src: 'inclusive-design.md', pathway: 'trust', canonicalPath: 'trust/inclusive-design', contentLicense: 'CC-BY-SA-4.0', description: 'Accessibility settings, more than 25 languages and Lolly\'s ethical commitments, with the tests that fail the build when one is broken.' },
  { slug: 'beatrice-warde', title: 'Beatrice Warde', src: 'beatrice-warde.md', pathway: 'trust', canonicalPath: 'trust/beatrice-warde', contentLicense: 'CC-BY-SA-4.0', description: 'The typographer whose 1932 lines this project adapted, who proved that the types the whole trade called Garamond had been cut by somebody else entirely.', register: 'stage' },
  { slug: 'shoulders-of-giants', title: 'Shoulders of giants', src: 'shoulders-of-giants.md', pathway: 'trust', canonicalPath: 'trust/shoulders-of-giants', contentLicense: 'CC-BY-SA-4.0', description: 'The open source projects and people Lolly is built from, including SUSE, Penpot, Inkscape, WebAssembly, WebGPU and the open models.', pdf: 'shoulders-of-giants.pdf', register: 'stage' },
  { slug: 'security', title: 'Security & Verification', src: 'security-verification.md', pathway: 'trust', canonicalPath: 'trust/security', contentLicense: 'CC-BY-SA-4.0', description: 'The cryptography behind Lolly\'s Content Credentials, verification and encryption, summarised for a security reviewer with the limits stated as clearly as the guarantees.' },
  { slug: 'threat-model', title: 'Threat Model & Trust Boundaries', src: 'threat-model.md', pathway: 'trust', canonicalPath: 'trust/threat-model', contentLicense: 'CC-BY-SA-4.0', description: 'Every place Lolly accepts something it did not make, the code that checks it, the test that proves the check and the risk we accept.' },
  { slug: 'server-surface', title: 'Server Surface', src: 'server-surface.md', pathway: 'trust', canonicalPath: 'trust/server-surface', contentLicense: 'CC-BY-SA-4.0', description: 'Every server component a Lolly deployment can run: what each one receives, what it keeps and what stops working without it.' },
  { slug: 'work-security-platform', title: 'Lolly Work security overview', src: 'work/security-platform.md', pathway: 'trust', canonicalPath: 'trust/security-platform', contentLicense: 'MPL-2.0', description: 'Local work, connected services and the boundaries operators control.' },
  { slug: 'work-data-lifecycle', title: 'Lolly Work storage and data lifecycle', src: 'work/data-lifecycle.md', pathway: 'trust', canonicalPath: 'trust/work-data-lifecycle', contentLicense: 'MPL-2.0', description: 'Store inventory, account-erasure preview, atomic removal and rights-workflow limits.' },
  { slug: 'eu-ai-act', title: 'AI marking and the EU AI Act', src: 'eu-ai-act.md', pathway: 'trust', canonicalPath: 'trust/eu-ai-act', contentLicense: 'CC-BY-SA-4.0', description: 'How Lolly keeps the AI marks already in a file, marks its own AI steps and checks files on your device, for Article 50 of the EU AI Act.' },
  { slug: 'parser-inventory', title: 'Parser Inventory', src: 'parser-inventory.md', pathway: 'trust', canonicalPath: 'trust/parser-inventory', contentLicense: 'CC-BY-SA-4.0', description: 'Every module that reads untrusted bytes or text, grouped by family: the limits each checks, its tests and the fuzz target that reaches it.' },
  { slug: 'reading-files', title: 'How Lolly Reads Files', src: 'reading-files.md', pathway: 'trust', canonicalPath: 'trust/reading-files', contentLicense: 'CC-BY-SA-4.0', description: 'What happens when you open a file someone sent you: the limits every parser checks before reading, and the three ways a parser answers a bad file.' },
  { slug: 'verify-ai-evidence', title: 'AI evidence in Lolly Verify', src: 'verify-ai-evidence.md', pathway: 'trust', canonicalPath: 'trust/verify-ai-evidence', contentLicense: 'CC-BY-SA-4.0', description: 'Located text and visual clues, coverage, review notes and the limits of authorship probability.' },
  { slug: 'content-credentials-engineering', title: 'Content Credentials engineering', src: 'content-credentials-engineering.md', pathway: 'trust', canonicalPath: 'trust/content-credentials-engineering', contentLicense: 'CC-BY-SA-4.0', description: 'How a device key becomes a verified signer: the engine contracts for signing and verifying, the CA service and its protocol and the threat model.' },
];
// END GENERATED DOCS pages

// ── Door-structured URLs (plans/177 P1) ──────────────────────────────────────
// Every hand-authored page lives under its pathway's DOOR directory as a real
// file: /info/<door>/<slug>.html (locales: /info/<lang>/<door>/<slug>.html).
// The landing stays at /info/, and the generated side doors keep their frozen
// directory URLs (formats/…, convert/… are the adoption engine, never moved).
// Derived from the one `pages` registry so URL, nav, sidebar, search, sitemap
// and stubs cannot disagree about which door a page is behind. The old flat
// URL of every doored page gets a meta-refresh stub for one release cycle
// (appended to `stubs` below); delete that loop to end the grace period.
// BEGIN GENERATED DOCS DOOR
const DOOR: Record<Pathway, string> = {
  quickstart: 'start',
  creators: 'create',
  builders: 'build',
  managers: 'manage',
  operators: 'operate',
  trust: 'trust',
};
// END GENERATED DOCS DOOR
const DOOR_DIRS = new Set(Object.values(DOOR));
// slug → door directory, from the registry.
const PAGE_DOOR: Record<string, string> = Object.fromEntries(
  pages.filter(p => !p.isLanding && p.pathway).map(p => [p.slug, DOOR[p.pathway!]]),
);
/** The path form of a page slug: 'create/using' for doored pages, bare otherwise. */
function pathSlug(slug: string): string {
  return pages.find(page => page.slug === slug)?.canonicalPath ?? (PAGE_DOOR[slug] ? `${PAGE_DOOR[slug]}/${slug}` : slug);
}
for (const p of pages) {
  if (PAGE_DOOR[p.slug]) stubs.push({ slug: p.slug, target: `/info/${pathSlug(p.slug)}.html` });
}
// An alias with a section anchor (manifest `aliasAnchors`) opens at that section: the
// seven provider live-verify runbooks moved to the Work repository, and their old
// addresses land on the matching source in the tenant check, as the Work console does.
const aliasTarget = (page: (typeof DOCS_REGISTRY.pages)[number], alias: string): string =>
  `/info/${page.path}.html${page.aliasAnchors?.[alias] ? '#' + page.aliasAnchors[alias] : ''}`;
for (const page of DOCS_REGISTRY.pages) for (const alias of page.aliases) {
  stubs.push({ slug: alias, target: aliasTarget(page, alias) });
}
/**
 * Rewrite the flat internal links a page's rendered HTML carries (hand-authored
 * markdown cross-links, JSON content hrefs, template literals) to the doored
 * URLs, in one pass over the final document - so no source file needs its links
 * rewritten and the markdown twins stay verbatim. Locale-prefixed links keep
 * their prefix. Runs on every written page; the flat-URL stubs remain the net
 * under anything this pass cannot see (external references, bookmarks).
 */
function doorizeLinks(html: string): string {
  const langAlt = LANGS.filter(l => l !== 'en').join('|');
  const aliases = new Map(DOCS_REGISTRY.pages.flatMap(p => [[p.slug, p.path], ...p.aliases.map(alias => [alias, p.path])] as Array<[string, string]>));
  const anchors = new Map(DOCS_REGISTRY.pages.flatMap(p => Object.entries(p.aliasAnchors ?? {})));
  const re = new RegExp(`/info/((?:${langAlt})/)?([\\w/-]+)\\.(html|md)`, 'g');
  return html.replace(re, (original, langPrefix: string | undefined, path: string, extension: string, offset: number) => {
    if (!aliases.has(path)) return original;
    // A link with no section or query of its own opens at the alias's section.
    const anchor = extension === 'html' && anchors.has(path) && !/[#?]/.test(html[offset + original.length] ?? '') ? '#' + anchors.get(path) : '';
    return `/info/${langPrefix ?? ''}${aliases.get(path)}.${extension}${anchor}`;
  });
}

/**
 * Links a reader cannot follow, found in the written pages: a relative link to a `.md`
 * file (the site serves .html, so the link opened the raw Markdown twin or a 404), or a
 * link into plans/, which is gitignored and never published. Collected per page as each
 * one is written, then refused in one message that lists every page and target, with
 * the locale copies of an English page counted on its line rather than listed 26 times.
 */
const unpublished = new Map<string, { page: string; target: string; english: boolean; locales: number }>();
/** `page` is the English URL of the page written, which stands for every locale copy too. */
function auditLinks(page: string, lang: Lang, html: string): void {
  for (const target of new Set(unpublishedLinks(html))) {
    const key = `${page}\0${target}`;
    const entry = unpublished.get(key) ?? { page, target, english: false, locales: 0 };
    if (lang === 'en') entry.english = true;
    else entry.locales++;
    unpublished.set(key, entry);
  }
}
function failOnUnpublishedLinks(): void {
  if (!unpublished.size) return;
  const copies = (n: number): string => `${n} locale ${n === 1 ? 'copy' : 'copies'}`;
  const lines = [...unpublished.values()]
    .sort((a, b) => a.page.localeCompare(b.page) || a.target.localeCompare(b.target))
    .map(({ page, target, english, locales }) => english
      ? `  ${page} links ${target}${locales ? ` (and ${copies(locales)})` : ''}`
      : `  ${page}, in ${copies(locales)}, links ${target}`);
  throw new Error(`${unpublished.size} docs ${unpublished.size === 1 ? 'link points' : 'links point'} at a Markdown source or into plans/, and a reader cannot open ${unpublished.size === 1 ? 'that target' : 'those targets'}:\n${lines.join('\n')}\n`
    + 'A relative link to a .md file becomes its page when docs/manifest.json registers that source, or its GitHub URL when the file is in this repository. '
    + 'Correct a target that matches neither, and remove links into plans/, which is gitignored and never published.');
}

/**
 * Which page opens on which BANKED masthead - `slug → docs/mastheads/<id>` (plans/105 section 6).
 *
 * Empty, and that is the shipped state: the default band (the chip field behind the
 * h1, `docsMasthead` below) is every page's masthead until a real artifact is banked
 * and signed, which is Andy's hand and not a build step's. An id here overrides the
 * default for that page in ALL 27 locales at once - the table is chrome, so no .md
 * changes, no front matter, and nothing for `propagate-shot-recipes` to keep in step.
 *
 * The id is PERMANENT once banked, exactly like an asset id: the bank is a reusable
 * library, several pages may point at one artifact, and versioning lives in the
 * manifest, never in the filename.
 *
 * A mapped id with nothing behind it warns and falls back to the default band, so a
 * checkout without the bank (or a typo) never ships a page with no top.
 */
const MASTHEADS: Record<string, string> = {
  // The first banked masthead: the Sensory Mixer (Gemini artwork, Andy-directed,
  // adapted to the band contract) - the inclusive-design page's stimulation dial.
  'inclusive-design': 'inclusive-sensory',
  // Input, not impersonation: a fluid input wave forced to part around a rigid,
  // unforgeable identity seal (Gemini artwork, Andy-directed).
  'input-not-impersonation': 'input-not-impersonation',
  // Status quo ("the trade we never agreed to"): rigid tectonic slabs grinding
  // along a friction fault line (Gemini artwork, Andy-directed).
  'status-quo': 'status-quo',
  // Our AI stance ("channels, not buckets"): a flood turned to irrigation - water
  // running the channels into growth (Gemini artwork, Andy-directed).
  'ai-stance': 'ai-stance',
  // For Creators ("one seed, many lanes"): one input fanning into guard-railed
  // lanes of aligned on-brand outputs. Artwork by Claude Fable 5, directed by
  // Claude Opus 4.8 - an AI directing an AI, both disclosed in the credential.
  'creators': 'creators',
  // Verify It Yourself: opaque unverified rings vs a hard-edged green cryptographic
  // lens revealing the verified state (Gemini artwork, Andy-directed).
  'verify-yourself': 'verify-yourself',
  // Working together ("confluence"): four colour streams merging into one flow.
  // Artwork by GLM-5.2 (z.ai), Andy-directed.
  'collaborate': 'collaborate',
  // The two below: AI-directed (Claude Opus 4.8) art by Claude Fable 5 / Sonnet 5.
  'url-mode': 'url-mode',        // one encoded line resolving to an exact render (Fable 5)
  'overview': 'overview',        // one core pulsing through many distinct shells (Sonnet 5)
  // Trust pathway + MCP - AI-directed (Claude Opus 4.8) art by Claude Sonnet 5 / Fable 5.
  'privacy': 'privacy',                     // protected interior, nothing leaves (Sonnet 5)
  'ai-features': 'ai-features',             // flux crystallising to a fixed artifact (Fable 5)
  'security': 'security',                   // guilloché security engraving (Sonnet 5)
  'threat-model': 'threat-model',           // defended boundary, probes deflect (Fable 5)
  'content-credentials-identity': 'content-credentials-identity',       // anonymous mark rising through trust tiers (Sonnet 5)
  'content-credentials-engineering': 'content-credentials-engineering', // nested manifest container tree (Fable 5)
  'server-surface': 'server-surface',       // negative space, one minimal footprint (Sonnet 5)
  'parser-inventory': 'parser-inventory',   // chaotic bytes tamed into ordered rows (Fable 5)
  'beatrice-warde': 'beatrice-warde',       // the Crystal Goblet - clarity through glass (Sonnet 5)
  // What we stand for: shares the Crystal Goblet until its own masthead is banked.
  'tenets': 'beatrice-warde',
  'mcp': 'mcp',                             // one port, bidirectional call-and-return (Fable 5)
};

// The documentation sections, in the order the pathways strip shows them
// (pathwaysStrip). The inner arrays are the clusters the old top bar divided; the strip
// reads them flat. The docs front door is not a section and has no entry here.
interface NavLink {
  label: string;
  href: string;
}

// The one primary article + the pathways. Each link maps to a pathway (via
// NAV_PATHWAY below) so the hub's tab highlights on any child page, not only on the
// hub itself.
// BEGIN GENERATED DOCS NAV
const NAV: NavLink[][] = [
  [ { label: 'Start', href: '/info/quickstart.html' },
    { label: 'Create', href: '/info/creators.html' },
    { label: 'Automate', href: '/info/builders.html' },
    { label: 'Manage', href: '/info/operators.html' },
    { label: 'Deploy', href: '/info/operate.html' },
    { label: 'Trust', href: '/info/trust.html' } ],
];
// END GENERATED DOCS NAV
// href → pathway, so a child page (e.g. host-api) lights up its hub's nav link.
// BEGIN GENERATED DOCS NAV_PATHWAY
const NAV_PATHWAY: Record<string, Pathway> = {
  '/info/quickstart.html': 'quickstart',
  '/info/creators.html': 'creators',
  '/info/builders.html': 'builders',
  '/info/operators.html': 'managers',
  '/info/operate.html': 'operators',
  '/info/trust.html': 'trust',
};
// END GENERATED DOCS NAV_PATHWAY

// The docs sidebar, per pathway. Each group is a labelled cluster of links; the
// first item of the first group is the pathway hub itself. Slugs must exist in
// `pages` (or `stubs`). A page can appear in more than one pathway's sidebar
// (e.g. Content Credentials is builder + operator) - its own `pathway` only picks
// which sidebar renders when you're viewing it.
interface SideItem { slug: string; label: string; }
interface SideGroup { label: string; items: SideItem[]; }
// BEGIN GENERATED DOCS SIDEBARS
const SIDEBARS: Record<Pathway, { title: string; groups: SideGroup[] }> = {
  quickstart: { title: 'Start', groups: [
    { label: 'First steps', items: [
      { slug: 'quickstart', label: 'Start' },
      { slug: 'examples', label: 'Examples' },
      { slug: 'whats-new', label: 'What\'s new' },
      { slug: 'what-is-lolly', label: 'What is Lolly?' },
      { slug: 'make-something', label: 'Make your first file' },
      { slug: 'faq', label: 'Questions & answers' },
    ] },
    { label: 'On your device', items: [
      { slug: 'install', label: 'Lolly on your device' },
      { slug: 'iphone', label: 'Lolly on iPhone' },
      { slug: 'iphone-duo', label: 'Lolly on iPhone Duo' },
      { slug: 'ipad', label: 'Lolly on iPad' },
      { slug: 'android', label: 'Lolly on Android' },
      { slug: 'mac', label: 'Lolly on Mac' },
      { slug: 'windows', label: 'Lolly on Windows' },
      { slug: 'linux', label: 'Lolly on Linux' },
      { slug: 'browser', label: 'Lolly in a browser' },
      { slug: 'supported-environments', label: 'Supported environments' },
    ] },
    { label: 'For your organisation', items: [
      { slug: 'organisation', label: 'Use Lolly at your organisation' },
      { slug: 'work-status', label: 'What Lolly Work does today' },
      { slug: 'suse-brandfolder', label: 'How SUSE connected Brandfolder to Lolly' },
    ] },
    { label: 'About Lolly', items: [
      { slug: 'how-lolly-works', label: 'How Lolly works' },
      { slug: 'lolly-demo', label: 'Meet Lolly Demo' },
      { slug: 'lolly-demo-in-use', label: 'Lolly Demo in use' },
      { slug: 'content-sovereignty', label: 'What is content sovereignty?' },
      { slug: 'glossary', label: 'Glossary' },
      { slug: 'about', label: 'About' },
    ] },
  ] },
  creators: { title: 'Create', groups: [
    { label: 'Make something', items: [
      { slug: 'creators', label: 'Create' },
      { slug: 'using', label: 'Using Lolly' },
      { slug: 'design', label: 'Lolly Design: the free canvas' },
      { slug: 'templates', label: 'Templates' },
      { slug: 'qr-codes', label: 'Make a QR code with your logo' },
      { slug: 'business-cards', label: 'Make a business card' },
      { slug: 'chart', label: 'Lolly Chart' },
      { slug: 'diagrams', label: 'Diagrams' },
      { slug: '3d-studio', label: 'Lolly 3D Studio' },
      { slug: 'darkroom', label: 'Lolly Darkroom' },
      { slug: 'utilities', label: 'Utilities' },
      { slug: 'pdf-tools', label: 'Compress, merge or sign a PDF' },
      { slug: 'photo-metadata', label: 'Remove the location from a photo' },
      { slug: 'batch', label: 'Lolly Batch and Lolly Multi-edit' },
      { slug: 'content-factory', label: 'Content Matrix and Campaign Factory' },
      { slug: 'email', label: 'Email that sends' },
    ] },
    { label: 'Your brand', items: [
      { slug: 'brand-studio', label: 'Lolly Design System Setup' },
      { slug: 'onboard-a-brand', label: 'From brand guidelines to a design system' },
      { slug: 'colourways', label: 'Colourways' },
      { slug: 'brand-architectures', label: 'Brand architectures' },
      { slug: 'partners', label: 'Working with partners' },
      { slug: 'brand-page', label: 'Brand pages' },
      { slug: 'kinds-of-communication', label: 'One brand, several kinds of communication' },
      { slug: 'fauna-mascots', label: 'Keep a design consistent across edits' },
    ] },
    { label: 'Bring work in', items: [
      { slug: 'design-import', label: 'Import a design' },
      { slug: 'rebrand', label: 'Rebrand a deck' },
      { slug: 'integrations', label: 'Integrations' },
      { slug: 'extension', label: 'Browser extension' },
      { slug: 'dam-production', label: 'Create on-brand content from approved DAM assets' },
    ] },
    { label: 'Keep, share and export', items: [
      { slug: 'exporting', label: 'Export a file' },
      { slug: 'formats', label: 'Formats' },
      { slug: 'find-your-work', label: 'Find and recover your work' },
      { slug: 'sync', label: 'Sync your devices' },
      { slug: 'collaborate', label: 'Working together' },
      { slug: 'create-a-tool', label: 'Share a design with rules' },
      { slug: 'collaborating-with-agents', label: 'Collaborating with agents' },
    ] },
    { label: 'Motion, music and stage', items: [
      { slug: 'sequence-editor', label: 'The sequence editor' },
      { slug: 'animating', label: 'Animating: keyframes, depth and a camera' },
      { slug: 'presenting', label: 'Presenting with camera' },
      { slug: 'agenda', label: 'Agenda screens and programmes' },
      { slug: 'interactive-pages', label: 'Live pages that take the clicker' },
      { slug: 'casting', label: 'Show your work on a screen' },
      { slug: 'music-generator', label: 'Music generator' },
      { slug: 'background-music', label: 'Free background music generator' },
    ] },
    { label: 'For your team', items: [
      { slug: 'marketing', label: 'Lolly for marketing teams' },
      { slug: 'sales', label: 'Lolly for sales teams' },
      { slug: 'press', label: 'Lolly for the newsroom' },
      { slug: 'legal', label: 'Lolly for legal teams' },
      { slug: 'training-creators', label: 'Build a course' },
      { slug: 'training-delivery', label: 'Deliver and update a course' },
    ] },
    { label: 'Compare Lolly', items: [
      { slug: 'positioning', label: 'How Lolly compares' },
      { slug: 'compare', label: 'Lolly compared, tool by tool' },
      { slug: 'compare-canva', label: 'Lolly and Canva' },
      { slug: 'compare-adobe', label: 'Lolly and Adobe' },
      { slug: 'compare-figma', label: 'Lolly and Figma' },
      { slug: 'compare-penpot', label: 'Lolly and Penpot' },
      { slug: 'compare-brand-portals', label: 'Lolly and brand portals' },
      { slug: 'compare-render-apis', label: 'Lolly and rendering APIs' },
      { slug: 'compare-converters', label: 'Lolly and online file converters' },
      { slug: 'compare-ai-design-mcps', label: 'AI Design MCPs Compared' },
    ] },
    { label: 'Reference', items: [
      { slug: 'dashboard', label: 'Settings' },
      { slug: 'profile', label: 'Profiles' },
      { slug: 'search', label: 'Lolly Search' },
      { slug: 'ask', label: 'Ask Lolly' },
      { slug: 'favourites', label: 'Your favourites' },
      { slug: 'design-layout', label: 'Layout in Lolly Design' },
      { slug: 'text-composition', label: 'Text in Lolly Design' },
      { slug: 'fallback-fonts', label: 'Fallback fonts' },
      { slug: 'hdr-editing', label: 'Wide colour and HDR editing' },
      { slug: 'generated-music', label: 'Generated music' },
      { slug: 'project-asset-transfers', label: 'Shared project assets' },
    ] },
    { label: 'Also in other sections', items: [
      { slug: 'partner-portals-mcp', label: 'Co-branded partner portals and agent tokens' },
    ] },
  ] },
  builders: { title: 'Automate', groups: [
    { label: 'Connect an agent', items: [
      { slug: 'builders', label: 'Automate' },
      { slug: 'mcp', label: 'MCP Server' },
      { slug: 'ai-agents', label: 'AI Agents' },
      { slug: 'work-document-agents', label: 'Invite an agent' },
      { slug: 'open-document-agents', label: 'Agents in an open document' },
      { slug: 'mental-model-and-gotchas', label: 'Mental Model and Common Gotchas' },
      { slug: 'brand-skills', label: 'Brand skills' },
      { slug: 'tool-skills', label: 'Tool skills' },
      { slug: 'visual-intent', label: 'Start from what the piece has to do' },
    ] },
    { label: 'Links and command line', items: [
      { slug: 'url-mode', label: 'URL Mode' },
      { slug: 'render-from-url', label: 'Draw a picture from a web address' },
      { slug: 'url-export', label: 'Links that do something on open' },
      { slug: 'url-app-links', label: 'App links and deep links' },
      { slug: 'cli', label: 'lolly CLI: create and process files' },
      { slug: 'cli-rendering', label: 'Render with the CLI' },
      { slug: 'cli-files', label: 'CLI file and media utilities' },
      { slug: 'cli-decks', label: 'Rebuild a deck from the terminal' },
      { slug: 'cli-automation', label: 'CLI batch and automation' },
      { slug: 'production-checks', label: 'Production checks' },
      { slug: 'cli-signing', label: 'Signing from the terminal' },
      { slug: 'tui', label: 'TUI' },
    ] },
    { label: 'Make a tool', items: [
      { slug: 'authoring-tools', label: 'Build a tool' },
      { slug: 'tool-starters', label: 'Tool templates' },
      { slug: 'tool-inputs', label: 'Tool inputs' },
      { slug: 'tool-structured-inputs', label: 'Structured inputs and canvas controls' },
      { slug: 'tool-rendering', label: 'Templates and rendering' },
      { slug: 'tool-files', label: 'Assets and file utilities' },
      { slug: 'tool-hooks', label: 'Tool hooks and host capabilities' },
      { slug: 'tool-composition', label: 'Composition and brand overlays' },
      { slug: 'tool-publishing', label: 'Publish and localize a tool' },
      { slug: 'agents-make-tools', label: 'Agents make tools' },
    ] },
    { label: 'Design tokens and assets', items: [
      { slug: 'design-tokens', label: 'Design Tokens' },
      { slug: 'token-workflows', label: 'Token workflows' },
      { slug: 'brand-pack', label: 'Build a brand pack' },
      { slug: 'authoring-assets', label: 'Authoring assets' },
    ] },
    { label: 'Lolly Work API', items: [
      { slug: 'work-automation-api', label: 'Automate with the Lolly Work API' },
      { slug: 'learning-integration', label: 'Learning integration' },
      { slug: 'work-resumable-uploads', label: 'Upload large files' },
    ] },
    { label: 'How Lolly is built', items: [
      { slug: 'overview', label: 'Lolly architecture' },
      { slug: 'constraints', label: 'Constraints' },
      { slug: 'determinism', label: 'Determinism' },
      { slug: 'reproducibility', label: 'Reproducibility' },
      { slug: 'document-model', label: 'Document model draft' },
      { slug: 'colour-engine', label: 'Colour in the engine' },
      { slug: 'design-tool-contract', label: 'Design tool contract' },
      { slug: 'text-composition-engine', label: 'Authored text composition' },
      { slug: 'contributing-setup', label: 'Get the source' },
      { slug: 'build-guide', label: 'Build Guide' },
      { slug: 'build-terminal', label: 'Build the CLI and TUI' },
      { slug: 'build-desktop', label: 'Build the desktop app' },
      { slug: 'build-mobile', label: 'Build the mobile apps' },
      { slug: 'ios-build', label: 'Building for iOS' },
      { slug: 'build-obs', label: 'Linux packages' },
    ] },
    { label: 'Reference', items: [
      { slug: 'tool-manifest', label: 'Tool manifests' },
      { slug: 'host-api', label: 'Host API' },
      { slug: 'url-parameters', label: 'Reserved URL parameters' },
      { slug: 'url-inputs', label: 'Inputs in URLs' },
      { slug: 'cli-reference', label: 'CLI reference' },
      { slug: 'work-cli', label: 'lw CLI: administer Lolly Work' },
      { slug: 'work-api', label: 'Lolly Work API reference' },
      { slug: 'data-transfer', label: 'Data transfer' },
    ] },
    { label: 'Also in other sections', items: [
      { slug: 'content-factory', label: 'Content Matrix and Campaign Factory' },
      { slug: 'collaborating-with-agents', label: 'Collaborating with agents' },
      { slug: 'compare-ai-design-mcps', label: 'AI Design MCPs Compared' },
      { slug: 'work-renders', label: 'Render jobs and batches' },
      { slug: 'partner-portals-mcp', label: 'Co-branded partner portals and agent tokens' },
    ] },
  ] },
  managers: { title: 'Manage', groups: [
    { label: 'Start here', items: [
      { slug: 'operators', label: 'Manage' },
      { slug: 'work-invitations', label: 'Invite people and handle requests' },
      { slug: 'work-permissions', label: 'Roles and grants' },
      { slug: 'work-governance', label: 'Policy and governance' },
      { slug: 'work-approvals', label: 'Approvals' },
      { slug: 'work-ai-policy', label: 'Manage organisation AI policy' },
      { slug: 'adoption-governance', label: 'Adoption & Governance' },
    ] },
    { label: 'Library and brand', items: [
      { slug: 'work-catalog', label: 'Catalog and content' },
      { slug: 'work-design-system-administration', label: 'Design-system administration' },
      { slug: 'use-with-dam', label: 'Use Lolly with your existing DAM' },
      { slug: 'dam-transition', label: 'Plan a DAM transition without disrupting content teams' },
      { slug: 'work-offboarding', label: 'Leave a DAM' },
      { slug: 'dam-partners', label: 'Lolly for DAM vendors and implementation partners' },
      { slug: 'work-file-preview', label: 'Asset previews' },
    ] },
    { label: 'Projects and delivery', items: [
      { slug: 'work-team-projects', label: 'Team projects' },
      { slug: 'work-sharing', label: 'Share renders and links' },
      { slug: 'work-renders', label: 'Render jobs and batches' },
      { slug: 'work-delivery', label: 'Organisation delivery destinations' },
      { slug: 'work-move-from-render-api', label: 'Move from a hosted render API' },
      { slug: 'work-project-portability', label: 'Preview a project transfer' },
    ] },
    { label: 'Partners', items: [
      { slug: 'work-run-a-partner-programme', label: 'Run a partner programme' },
      { slug: 'work-partner-people', label: 'People and the partnership' },
      { slug: 'work-partner-templates', label: 'Partner templates' },
      { slug: 'work-partner-shared-assets', label: 'Shared assets and licences' },
      { slug: 'work-partner-co-branding', label: 'Co-branding and partner kits' },
      { slug: 'work-partner-approvals', label: 'Partner approvals' },
      { slug: 'work-partner-agents', label: 'Partners\' agents' },
      { slug: 'partner-portals-mcp', label: 'Co-branded partner portals and agent tokens' },
    ] },
    { label: 'Asset sources', items: [
      { slug: 'work-provider-guides', label: 'Connect an asset source' },
      { slug: 'work-provider-webdav', label: 'WebDAV / Nextcloud' },
      { slug: 'work-provider-s3', label: 'S3 / S3-compatible' },
      { slug: 'work-provider-git', label: 'Git raw manifest' },
      { slug: 'work-provider-brandfolder', label: 'Brandfolder integration with Lolly' },
      { slug: 'work-provider-optimizely-cmp', label: 'Optimizely CMP integration with Lolly' },
      { slug: 'work-provider-imagerelay', label: 'Image Relay integration with Lolly' },
      { slug: 'work-provider-canto', label: 'Canto integration with Lolly' },
      { slug: 'work-provider-acquia-dam', label: 'Acquia DAM / Widen integration with Lolly' },
      { slug: 'work-provider-intelligencebank', label: 'IntelligenceBank integration with Lolly' },
      { slug: 'work-provider-cloudinary', label: 'Cloudinary integration with Lolly' },
      { slug: 'work-provider-orange-logic', label: 'Orange Logic integration with Lolly' },
      { slug: 'work-provider-penpot', label: 'Penpot' },
      { slug: 'work-provider-dropbox', label: 'Dropbox' },
      { slug: 'work-provider-gdrive', label: 'Google Drive' },
      { slug: 'work-provider-o365', label: 'Microsoft 365 / SharePoint' },
      { slug: 'work-provider-tenant-check', label: 'Check a source on your own tenant' },
    ] },
    { label: 'Reference', items: [
      { slug: 'work-identity', label: 'Sign-in and sessions' },
      { slug: 'work-account-lifecycle', label: 'Account data controls' },
      { slug: 'configuration', label: 'Profiles, brands and tool configuration' },
      { slug: 'work-partner-programmes', label: 'Partner programmes' },
    ] },
    { label: 'Also in other sections', items: [
      { slug: 'organisation', label: 'Use Lolly at your organisation' },
      { slug: 'content-factory', label: 'Content Matrix and Campaign Factory' },
      { slug: 'kinds-of-communication', label: 'One brand, several kinds of communication' },
      { slug: 'work-document-agents', label: 'Invite an agent' },
      { slug: 'work-audit', label: 'Audit log' },
      { slug: 'work-identity-providers', label: 'Sign-in provider recipes' },
      { slug: 'work-data-lifecycle', label: 'Lolly Work storage and data lifecycle' },
    ] },
  ] },
  operators: { title: 'Deploy', groups: [
    { label: 'Lolly Work', items: [
      { slug: 'operate', label: 'Deploy' },
      { slug: 'work-platform-deployment', label: 'Lolly Work on Kubernetes' },
      { slug: 'work-self-host', label: 'Run Lolly Work' },
      { slug: 'work-ready-made-package', label: 'Install the ready-made package' },
      { slug: 'work-install', label: 'Install Lolly Work' },
      { slug: 'work-cloud-deployment', label: 'Run Lolly Work on UpCloud or Evroc' },
      { slug: 'work-aws-compatible', label: 'Run Lolly Work on AWS or MulgaDC Spinifex' },
      { slug: 'work-customer-setup', label: 'Configure your first Lolly Work instance' },
    ] },
    { label: 'The Lolly web app', items: [
      { slug: 'deployment', label: 'Host the Lolly web app' },
      { slug: 'build-kubernetes', label: 'Lolly web app on Kubernetes' },
      { slug: 'connector-origins', label: 'Configure connector origins' },
    ] },
    { label: 'Keep it running', items: [
      { slug: 'work-operations', label: 'Keep Lolly Work running' },
      { slug: 'work-metrics', label: 'Metrics and alerts' },
      { slug: 'work-telemetry', label: 'Telemetry and dashboards' },
      { slug: 'work-audit', label: 'Audit log' },
      { slug: 'work-edge-cdn', label: 'Put a CDN in front of Lolly Work' },
    ] },
    { label: 'Sign-in and signing', items: [
      { slug: 'work-enterprise-identity', label: 'Set up enterprise identity' },
      { slug: 'work-identity-providers', label: 'Sign-in provider recipes' },
      { slug: 'work-c2pa', label: 'Configure Lolly Work export signing' },
    ] },
    { label: 'Before production', items: [
      { slug: 'work-production-readiness', label: 'Check a deployment before production' },
      { slug: 'work-overview', label: 'Lolly Work architecture' },
      { slug: 'work-deployment', label: 'How a Lolly Work deployment fits together' },
      { slug: 'work-official-installations', label: 'Official installation routes' },
      { slug: 'sovereign-production', label: 'Sovereign creative production' },
      { slug: 'work-wasm-deployment', label: 'WebAssembly and Kubewarden choices' },
      { slug: 'work-kubewarden', label: 'How Lolly uses Kubewarden' },
      { slug: 'work-admission-policy', label: 'Admission policy with Kubewarden' },
    ] },
    { label: 'Reference', items: [
      { slug: 'work-configuration', label: 'Lolly Work instance configuration' },
      { slug: 'catalog-resource-reading', label: 'Read verified catalog resources' },
      { slug: 'deploy-delivery', label: 'Delivery deployment' },
      { slug: 'work-instance-pack-production', label: 'Build a verified instance pack' },
      { slug: 'work-shell-deployment-workflow', label: 'Shell deployment workflow' },
      { slug: 'work-release-1-2-0', label: 'Release 1.2.0' },
      { slug: 'work-release-1-1-3', label: 'Release 1.1.3' },
      { slug: 'work-release-1-1-2', label: 'Release 1.1.2' },
      { slug: 'work-past-releases', label: 'Past releases' },
    ] },
    { label: 'Also in other sections', items: [
      { slug: 'cli-signing', label: 'Signing from the terminal' },
      { slug: 'build-guide', label: 'Build Guide' },
      { slug: 'build-terminal', label: 'Build the CLI and TUI' },
      { slug: 'build-desktop', label: 'Build the desktop app' },
      { slug: 'build-mobile', label: 'Build the mobile apps' },
      { slug: 'build-obs', label: 'Linux packages' },
      { slug: 'work-identity', label: 'Sign-in and sessions' },
      { slug: 'work-data-lifecycle', label: 'Lolly Work storage and data lifecycle' },
    ] },
  ] },
  trust: { title: 'Trust', groups: [
    { label: 'Your files and data', items: [
      { slug: 'trust', label: 'Trust' },
      { slug: 'privacy', label: 'Privacy Policy' },
      { slug: 'verify-yourself', label: 'Verify It Yourself' },
      { slug: 'content-credentials-identity', label: 'Content Credentials' },
      { slug: 'what-verify-checks', label: 'What Lolly Verify checks' },
      { slug: 'creative-rights', label: 'Creative rights and credits' },
    ] },
    { label: 'What we believe', items: [
      { slug: 'tenets', label: 'Tenets' },
      { slug: 'status-quo', label: 'The trade we never agreed to' },
      { slug: 'input-not-impersonation', label: 'Input, not impersonation' },
      { slug: 'ai-stance', label: 'Our AI Stance' },
      { slug: 'ai-features', label: 'Generated once, rendered the same' },
      { slug: 'without-ai', label: 'Lolly without AI' },
      { slug: 'inclusive-design', label: 'Inclusive Design' },
      { slug: 'beatrice-warde', label: 'Beatrice Warde' },
      { slug: 'shoulders-of-giants', label: 'Shoulders of giants' },
    ] },
    { label: 'For a security review', items: [
      { slug: 'security', label: 'Security & Verification' },
      { slug: 'threat-model', label: 'Threat Model & Trust Boundaries' },
      { slug: 'server-surface', label: 'Server Surface' },
      { slug: 'work-security-platform', label: 'Lolly Work security overview' },
      { slug: 'work-data-lifecycle', label: 'Lolly Work storage and data lifecycle' },
      { slug: 'eu-ai-act', label: 'AI marking and the EU AI Act' },
    ] },
    { label: 'Reference', items: [
      { slug: 'parser-inventory', label: 'Parser Inventory' },
      { slug: 'reading-files', label: 'How Lolly Reads Files' },
      { slug: 'verify-ai-evidence', label: 'AI evidence in Lolly Verify' },
      { slug: 'content-credentials-engineering', label: 'Content Credentials engineering' },
    ] },
    { label: 'Also in other sections', items: [
      { slug: 'work-ai-policy', label: 'Manage organisation AI policy' },
      { slug: 'work-account-lifecycle', label: 'Account data controls' },
      { slug: 'work-telemetry', label: 'Telemetry and dashboards' },
      { slug: 'work-audit', label: 'Audit log' },
      { slug: 'work-c2pa', label: 'Configure Lolly Work export signing' },
    ] },
  ] },
};
// END GENERATED DOCS SIDEBARS

const ICONS = {
  developers:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
  marketers:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>`,
  journalists: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`,
  media:       `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><circle cx="11" cy="11" r="2"/></svg>`,
  ai:          `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>`,
  security:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  platform:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
  tool:        `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`,
  sales:       `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`,
};

// Per-bullet benefit icons
const S2 = `fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;
const BICONS = {
  repeat:       `<svg viewBox="0 0 24 24" ${S2}><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>`,
  image:        `<svg viewBox="0 0 24 24" ${S2}><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`,
  cpu:          `<svg viewBox="0 0 24 24" ${S2}><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/></svg>`,
  unlock:       `<svg viewBox="0 0 24 24" ${S2}><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>`,
  layers:       `<svg viewBox="0 0 24 24" ${S2}><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
  zap:          `<svg viewBox="0 0 24 24" ${S2}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  alertTriangle:`<svg viewBox="0 0 24 24" ${S2}><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  settings:     `<svg viewBox="0 0 24 24" ${S2}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  barChart:     `<svg viewBox="0 0 24 24" ${S2}><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
  sliders:      `<svg viewBox="0 0 24 24" ${S2}><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>`,
  download:     `<svg viewBox="0 0 24 24" ${S2}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  refreshCw:    `<svg viewBox="0 0 24 24" ${S2}><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>`,
  tool:         `<svg viewBox="0 0 24 24" ${S2}><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`,
  lock:         `<svg viewBox="0 0 24 24" ${S2}><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  star:         `<svg viewBox="0 0 24 24" ${S2}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
  checkCircle:  `<svg viewBox="0 0 24 24" ${S2}><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
  trendingDown: `<svg viewBox="0 0 24 24" ${S2}><polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/></svg>`,
  database:     `<svg viewBox="0 0 24 24" ${S2}><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>`,
  gitCommit:    `<svg viewBox="0 0 24 24" ${S2}><circle cx="12" cy="12" r="4"/><line x1="1.05" y1="12" x2="7" y2="12"/><line x1="17.01" y1="12" x2="22.96" y2="12"/></svg>`,
  server:       `<svg viewBox="0 0 24 24" ${S2}><rect x="2" y="2" width="20" height="8" rx="2" ry="2"/><rect x="2" y="14" width="20" height="8" rx="2" ry="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/></svg>`,
  minusCircle:  `<svg viewBox="0 0 24 24" ${S2}><circle cx="12" cy="12" r="10"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`,
  shield:       `<svg viewBox="0 0 24 24" ${S2}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  alertCircle:  `<svg viewBox="0 0 24 24" ${S2}><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
  arrowRight:   `<svg viewBox="0 0 24 24" ${S2}><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`,
  stopwatch:    `<svg viewBox="0 0 24 24" ${S2}><circle cx="12" cy="13" r="7"/><polyline points="12 10 12 13 14 13"/><line x1="9.5" y1="3" x2="14.5" y2="3"/><line x1="12" y1="3" x2="12" y2="6"/></svg>`,
  buildings:    `<svg viewBox="0 0 24 24" ${S2}><rect x="2" y="10" width="8" height="11"/><rect x="14" y="5" width="8" height="16"/><line x1="1" y1="21" x2="23" y2="21"/><line x1="5" y1="14" x2="5" y2="14"/><line x1="5" y1="17" x2="5" y2="17"/><line x1="17" y1="9" x2="17" y2="9"/><line x1="17" y1="13" x2="17" y2="13"/><line x1="17" y1="17" x2="17" y2="17"/></svg>`,
};

function getBulletIcon(raw: string) {
  const t = raw.toLowerCase();
  if (t.includes('real studio'))                                          return BICONS.star;
  if (t.includes('hdr') || t.includes('spot colour'))                     return BICONS.sliders;
  if (t.includes('finished work'))                                        return BICONS.image;
  if (t.includes('compliance') || t.includes('risk'))                    return BICONS.alertTriangle;
  if (t.includes('governance') || t.includes('enforce'))                  return BICONS.shield;
  if (t.includes('self-host'))                                             return BICONS.server;
  if (t.includes('never leaves') || t.includes('air-gap'))               return BICONS.lock;
  if (t.includes('lock what'))                                            return BICONS.lock;
  if (t.includes('infrastructure') || t.includes('deploy'))               return BICONS.server;
  if (t.includes('vendor') || t.includes('lock-in'))                     return BICONS.minusCircle;
  if (t.includes('data') && t.includes('visual'))                         return BICONS.barChart;
  if (t.includes('data') && (t.includes('belongs') || t.includes('directly'))) return BICONS.database;
  if (t.includes('deterministic') || t.includes('version-controlled') || t.includes('auditable')) return BICONS.gitCommit;
  if (t.includes('reproducible') || t.includes('same inputs'))            return BICONS.repeat;
  if (t.includes('source of truth') || t.includes('permutation'))         return BICONS.layers;
  if (t.includes('execute logic') || t.includes('logic inside'))          return BICONS.cpu;
  if (t.includes('codebase') || t.includes('media out'))                  return BICONS.image;
  if (t.includes('bottleneck') || t.includes('tedious') || t.includes('instantly')) return BICONS.zap;
  if (t.includes('operationalize') || t.includes('production'))           return BICONS.settings;
  if (t.includes('style') || t.includes('publication'))                   return BICONS.sliders;
  if (t.includes('print') || t.includes('screen-ready') || t.includes('format')) return BICONS.download;
  if (t.includes('reusable') || t.includes('recurring'))                  return BICONS.refreshCw;
  if (t.includes('author tool') || t.includes('not files'))               return BICONS.tool;
  if (t.includes('frontier') || t.includes('ceiling'))                    return BICONS.star;
  if (t.includes("doesn't drift") || t.includes('quality'))               return BICONS.checkCircle;
  if (t.includes('token') || t.includes('fraction'))                      return BICONS.trendingDown;
  if (t.includes('critical information') || t.includes('incident'))       return BICONS.alertCircle;
  if (t.includes('zero lock'))                                             return BICONS.unlock;
  if (t.includes('wait on nothing') || t.includes('on the road'))         return BICONS.stopwatch;
  if (t.includes('army') || t.includes('global campaign'))                return BICONS.buildings;
  return BICONS.arrowRight;
}

// Per-feature platform icons
const PICONS = {
  star:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
  devices: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`,
  offline: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="12" x2="2" y2="12"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/><line x1="6" y1="16" x2="6.01" y2="16"/><line x1="10" y1="16" x2="10.01" y2="16"/></svg>`,
  layers:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
  film:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="17" x2="22" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/></svg>`,
  zap:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  link:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17H7A5 5 0 0 1 7 7h2"/><path d="M15 7h2a5 5 0 1 1 0 10h-2"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`,
  folder:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>`,
  canvas:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m4 4 7.07 17 2.51-7.42L21 11.09z"/></svg>`,
  shield:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>`,
};

function getPlatformIcon(title: string) {
  const t = title.toLowerCase();
  // Specific feature keywords first, so a word like "free" in "Free-canvas layout"
  // doesn't shadow the more specific canvas/link/folder icons.
  if (t.includes('credential') || t.includes('authentic') || t.includes('provenance')) return PICONS.shield;
  if (t.includes('link') || t.includes('share'))       return PICONS.link;
  if (t.includes('organise') || t.includes('folder') || t.includes('bulk')) return PICONS.folder;
  if (t.includes('canvas') || t.includes('layout'))    return PICONS.canvas;
  if (t.includes('offline'))                           return PICONS.offline;
  if (t.includes('everywhere') || t.includes('works')) return PICONS.devices;
  if (t.includes('free') || t.includes('open'))        return PICONS.star;
  if (t.includes('format') || t.includes('huge'))      return PICONS.layers;
  if (t.includes('production') || t.includes('quality') || t.includes('studio')) return PICONS.film;
  return PICONS.zap;
}

function getIcon(h2: string) {
  const t = h2.toLowerCase();
  if (t.includes('develop')) return ICONS.developers;
  if (t.includes('market'))  return ICONS.marketers;
  if (t.includes('journal')) return ICONS.journalists;
  if (t.includes('media') || t.includes('creative')) return ICONS.media;
  if (t.includes('ai') || t.includes('agent'))       return ICONS.ai;
  if (t.includes('sales'))                           return ICONS.sales;
  if (t.includes('it') || t.includes('security'))    return ICONS.security;
  if (t.includes('platform')) return ICONS.platform;
  return ICONS.tool;
}

function tabLabel(h2: string) {
  const t = h2.toLowerCase();
  if (t.startsWith('ai'))                              return 'AI';
  if (t.startsWith('it') || t.includes('security'))   return 'IT & Sec';
  if (t.includes('media') || t.includes('creativ'))   return 'Creatives';
  if (t.includes('journal'))                          return 'Press';
  return h2.split(/[\s,&]+/)[0]!;
}

function toSlug(h2: string) {
  const t = h2.toLowerCase();
  if (t.includes('journal'))                          return 'press';
  if (t.includes('media') || t.includes('creativ'))  return 'creatives';
  if (t.startsWith('ai') || t.includes('agent'))     return 'ai';
  if (t.startsWith('it') || t.includes('security'))  return 'it';
  return t.split(/\W+/)[0]!;
}

// ── Markdown helpers ──────────────────────────────────────────────────────────

// PROV_SEAL, parseCells, headingId, CONTENT_TOKEN + stripAuthoringComments now live
// in @lolly-tools/docs-render (imported above) - pure helpers the in-app renderer needs too.

// inline() binds the build-time docCtx to the shared renderer (@lolly-tools/docs-render).
// The pass order, the darkFor channel and every impure-fact source now live in the package;
// this wrapper keeps build.ts's ~17 inline() call sites (buildLandingContent) unchanged.
function inline(text: string): string {
  return pkgInline(text, docCtx);
}

/**
 * Every screenshot recipe on the site, keyed by the slug it captures.
 *
 * The recipe is the shot's other half of the record: the .md holds the url-shot link
 * the pipeline captured from, so capture size, dpi and which renderer drew it are
 * facts about the file that the file itself does not carry. inline() parses that
 * query and throws it away 50 lines before the credential is emitted, and by then
 * only the resolved filename survives - so the credential reads the recipes back off
 * the pages, once, and looks its own slug up.
 *
 * Parsed by the SHOTS PIPELINE's parser (scripts/lib/shot-compare.ts), not a local
 * one: a credential that described a capture in different terms from the capture
 * would be a second opinion, and the first one is the one that ran. Recipe problems
 * are that pipeline's to report - here a slug that does not resolve simply means the
 * capture facts are left off the line.
 */
let shotRecipes: Map<string, ShotDef> | null = null;
function shotRecipe(slug: string): ShotDef | null {
  if (!shotRecipes) {
    shotRecipes = new Map();
    for (const f of readdirSync(__dirname).filter(n => n.endsWith('.md'))) {
      try {
        // Raw source, before inline()'s escaping: the parser's regex expects the
        // query's literal `&`.
        for (const r of parseShotRecipes(readFileSync(resolve(__dirname, f), 'utf-8')).recipes) {
          if (!shotRecipes.has(r.slug)) shotRecipes.set(r.slug, r);
        }
      } catch { /* an unreadable page costs its shots their capture pill, nothing more */ }
    }
  }
  return shotRecipes.get(slug) ?? null;
}

// localeNum + approxCount now live in @lolly-tools/docs-render (they take htmlLang as a
// param there); the credential assembly is the only thing that used them and it moved too.

/**
 * The credential mark a screenshot carries: a photo-credit in the corner, except
 * the credit is checkable.
 *
 * Deliberately quiet. At rest it is one small imprint glyph - the same weight a
 * photographer's byline carries in a magazine, which readers are practised at
 * skimming past. It only becomes words on hover, focus or tap, and that holds for
 * every mark on the site (page assets, figures, mastheads and mascots too). Every
 * shot on the site was made the same way, so a permanently visible line on all 155
 * would be noise repeated 155 times; the people who go looking are the people it
 * convinces.
 *
 * The facts come from the file's own manifest (docs/shot-provenance.ts), never from
 * anything hardcoded here, and the two links act on the SERVED FILE:
 *   - verify   → #/verify?src=/info/shots/<file>, the shell's same-origin verify
 *                path, which fetches those bytes and checks them on the reader's
 *                machine. The site never marks its own homework.
 *   - download → the signed file itself, so the credential can be taken elsewhere
 *                (c2patool, Content Credentials Verify) and checked independently.
 *
 * A shot whose credential will not decode gets NO line, rather than a line that
 * implies more than the file can back up.
 *
 * The anatomy facts (paths, groups, embedded images, KB) are the same idea pointed at the
 * artwork rather than at its signature: they say what the file IS. Every one of these
 * screenshots is a vector document, and the corpus lost 50% of its weight moving from
 * the print path to the walker, so "134 paths, 484 KB" is the claim in numbers a reader
 * can check against the bytes they were served. Every pill is a property of those bytes
 * - the recipe's capture viewport is NOT here, because it describes the request rather
 * than the file and disagrees with the shipped artwork on most shots; it lives in the
 * accessible label as context instead. The facts appear only in the opened card, a
 * popover anchored to the glyph, so nothing in it can move the resting glyph.
 */
// shotTryLink now lives in @lolly-tools/docs-render's render.ts (as `shotTry`, driven by
// docCtx.tryLink) - inline() moved with it, and nothing else in build.ts used it.

let credSeq = 0;
// The credential's HTML assembly now lives in @lolly-tools/docs-render's renderCredential
// (shared with the in-app docs view); the FACTS come from docCtx.credential, read off the
// served bytes. `from` names a page ASSET (mascot, hero) or banked ART; a bare shot passes
// none. This thin wrapper keeps every call site unchanged.
function shotCredential(file: string, extraClass = '', from?: { path: string; src: string; art?: boolean }): string {
  const facts = docCtx.credential(file, from ? { assetSrc: from.src, art: from.art } : undefined);
  return renderCredential(facts, { file, extraClass, fromPresent: !!from }, docCtx);
}

/**
 * A landing-page mascot wrapped with its own Content Credential - the same imprint glyph
 * + verify/download the docs screenshots carry, read from the served file. The inline()
 * asset-cred rewrite only sees markdown; the landing template emits raw HTML, so this is
 * its equivalent. `cls` is the mascot's sizing class (width / flex / drop-shadow); it moves
 * onto the WRAPPER so the img can fill it 100% and the credential can position against it.
 * Every image on the /info site becoming a live demonstration of the provenance chain is
 * the point (see plans + the mascot-provenance note): a site that argues AI should declare
 * itself should not ship undeclared stock art. A file with no readable credential still
 * renders - just as a plain img, without a line.
 */
function credentialedMascot(src: string, cls: string, alt = ''): string {
  const file = src.replace(/^\/info\//, '');
  const path = resolve(outDir, file);
  const size = shotSize(file, path);
  const dims = size ? ` width="${size.w}" height="${size.h}"` : '';
  // Rests CLOSED like every credit on the site (glyph only, opens on hover / focus /
  // tap): the "same imprint as the screenshots" the brief asked for. shot-cred--mascot
  // is a positioning hook only.
  const cred = shotCredential(file, 'shot-cred--mascot', { path, src });
  // No readable credential → the plain mascot it was before, sizing class on the img.
  if (!cred) return `<img src="${src}"${dims} alt="${esc(alt)}" class="${esc(cls)}" loading="lazy"${alt ? '' : ' aria-hidden="true"'}>`;
  // Wrapper carries the sizing class; the img fills it (mascot-cred>img is width:100%).
  return `<span class="mascot-cred ${esc(cls)}" data-shot="${src}">`
    + `<img src="${src}"${dims} alt="${esc(alt)}" loading="lazy"${alt ? '' : ' aria-hidden="true"'}>`
    + `${cred}</span>`;
}

/**
 * A screenshot's intrinsic pixel size, read straight out of the committed file.
 *
 * This is required, not a nicety. `.shot` is `width:fit-content`, so with a
 * `loading="lazy"` image that has no declared size the wrapper lays out 0×0 - and
 * a zero-area box never comes near the viewport, so the image never loads, so the
 * box never gains size. A deadlock that silently leaves every screenshot on the
 * site invisible (it did, before these attributes existed). Declaring width/height
 * also gives the reader reserved space instead of the page jumping as shots arrive.
 *
 * Cached across the 27-locale build: the same handful of files would otherwise be
 * re-read for every page in every language.
 */
const shotSizeCache = new Map<string, { w: number; h: number } | null>();
function shotSize(file: string, from?: string): { w: number; h: number } | null {
  const path = from ?? resolve(__dirname, 'shots', file);
  const hit = shotSizeCache.get(path);
  if (hit !== undefined) return hit;
  const out = (() => {
    if (!existsSync(path)) return null;
    if (file.endsWith('.svg')) {
      // The walker writes width/height in px on the root; fall back to the viewBox
      // extent, which is the same number for every shot the pipeline produces.
      const head = readFileSync(path, 'utf-8').slice(0, 2048);
      const w = Number(/<svg[^>]*\swidth="([\d.]+)"/.exec(head)?.[1]);
      const h = Number(/<svg[^>]*\sheight="([\d.]+)"/.exec(head)?.[1]);
      if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) return { w: Math.round(w), h: Math.round(h) };
      const vb = /viewBox="([\d.\-\s]+)"/.exec(head)?.[1]?.trim().split(/\s+/).map(Number);
      if (vb?.length === 4 && vb[2]! > 0 && vb[3]! > 0) return { w: Math.round(vb[2]!), h: Math.round(vb[3]!) };
      return null;
    }
    const b = readFileSync(path);
    // PNG: IHDR is always the first chunk, width/height as big-endian u32.
    if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50) {
      return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    }
    // JPEG: walk the marker segments to the first SOF (0xC0-0xCF, excluding the
    // non-frame markers C4/C8/CC) and read the frame's dimensions.
    if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
      let i = 2;
      while (i + 9 < b.length) {
        if (b[i] !== 0xff) { i++; continue; }
        const m = b[i + 1]!;
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
          return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
        }
        i += 2 + b.readUInt16BE(i + 2);
      }
    }
    // WebP: RIFF container. VP8X carries the canvas size as two 24-bit LE
    // minus-ones; the plain lossy (VP8 ) and lossless (VP8L) chunks each pack it
    // their own way. Page artwork arrives as WebP (the AI stance hero), and an
    // image with no declared size is the 0x0 deadlock described above.
    if (b.length > 30 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
      const chunk = b.toString('latin1', 12, 16);
      if (chunk === 'VP8X') return { w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1 };
      if (chunk === 'VP8L' && b[20] === 0x2f) {
        const n = b.readUInt32LE(21);
        return { w: (n & 0x3fff) + 1, h: ((n >> 14) & 0x3fff) + 1 };
      }
      if (chunk === 'VP8 ' && b.length > 30) {
        return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
      }
    }
    return null;
  })();
  shotSizeCache.set(path, out);
  if (!out) console.warn(`⚠  ${path}: could not read intrinsic size - the image will not reserve space and may not settle`);
  return out;
}

/**
 * `::: showcase` - the one screenshot on the site that is INLINED as live SVG
 * rather than served through an <img>, so scroll can drive its real `viewBox`.
 *
 * Why this exists: Blink rasterises an SVG <img> at whatever scale it is
 * composited, so the moment you zoom or pan one it goes soft - the one thing the
 * docs most want to demonstrate (that these screenshots are geometry, not pixels)
 * is exactly the thing an <img> cannot show under motion. Animating a viewBox on
 * inlined SVG is a true camera move
 * over the geometry: nothing re-rasterises, and because the captured strokes carry
 * `vector-effect="non-scaling-stroke"`, they stay hairline at every zoom the way a
 * CAD viewer does. A bitmap cannot fake either property.
 *
 * PROVENANCE - the important part. Inlining takes the FILE off the page, and a
 * C2PA hash binding covers file bytes, not DOM. Two consequences, both handled:
 *
 *  1. The manifest is STRIPPED from the inlined copy. Left in, a reader who saved
 *     the inline markup out of devtools would hold a file whose credential fails to
 *     validate - a false negative on a genuine Lolly asset, which is worse than no
 *     credential at all.
 *  2. The signed file is still served at /info/shots/<slug>.svg and the credential
 *     line points at it, so "verify" and "download" both act on the real bytes.
 *     The inline copy is presentation; the file remains the record.
 *
 * WHY THE INLINING HAPPENS AT RUNTIME, not here. Emitting the SVG into the page
 * took exporting.html from 35 KB to 285 KB gzipped - a quarter-megabyte of
 * BLOCKING markup charged to every reader, scroll that far or not, neither lazily
 * loaded nor cacheable apart from the page. So the build emits the ordinary <img>
 * and SHOWCASE_SCRIPT swaps in live SVG when the block first approaches the
 * viewport. The file was going to be fetched anyway, so the motion costs no extra
 * bytes - and the geometry being animated is then literally the signed file's own,
 * parsed from the exact bytes the credential covers.
 *
 * With no JS the <img> simply stays: the finished artwork, no motion, no penalty.
 *
 * The block wraps an ordinary url-shot recipe line, so the shot pipeline
 * (scripts/build-docs-shots.ts, which regex-scans every docs page) still captures,
 * compares and credentials it exactly like the other 154.
 */
// buildShowcase (::: showcase) now lives in @lolly-tools/docs-render's render.ts, driven by
// docCtx.showcase; mdToHtml moved with it.

// parseCells + headingId now live in @lolly-tools/docs-render (imported above).

// The search index's records (indexSections) are cut in ./search-records.ts, so a test can
// read them without running this build.

/** One page's headings in order (h2 to h4), as indexSections reads them. */
type PageHeadings = Array<{ a: string; h: string }>;
function guideHeadingList(html: string): PageHeadings {
  return [...html.matchAll(/<h([2-4])\s+id="([^"]*)"[^>]*>([\s\S]*?)<\/h\1>/g)].map(m => ({ a: m[2]!, h: htmlToText(m[3]!) }));
}

function detailIds(content: string): string[] {
  return [...content.matchAll(/<details class="doc-details(?: faq-item)?" id="([^"]+)"/g)].map(m => m[1]!);
}

/** The English section ids of a page, and the ids its translation has in the same places.
 * Headings and collapsible sections match independently, and only when their number is
 * the same in both. */
function translatedSections(content: string, english: PageHeadings, details: string[]): Map<string, string> {
  const local = guideHeadingList(content);
  const localDetails = detailIds(content);
  const anchors = new Map<string, string>();
  if (local.length === english.length) english.forEach(({ a }, i) => { anchors.set(a, local[i]!.a); });
  if (localDetails.length === details.length) details.forEach((id, i) => { anchors.set(id, localDetails[i]!); });
  return anchors;
}

/** Translated Markdown keeps English fragment links. Point them at the translated
 * sections, preserving any existing local ids. */
function translateSectionLinks(content: string, english: PageHeadings, details: string[]): string {
  if (!content.includes('href="#')) return content;
  const anchors = translatedSections(content, english, details);
  const ids = new Set([...content.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  return content.replace(/href="#([\w-]+)"/g, (link, id: string) =>
    !ids.has(id) && anchors.has(id) ? `href="#${anchors.get(id)}"` : link);
}

/** One "Read the guide" row: the page path, the section anchor ('' for the page), the
 *  page title and the section heading ('' for the page), in the locale's own words. `old`
 *  marks a translation that still teaches a different tool from the English page, so the
 *  app does not offer the row. */
export interface ToolGuideRow { p: string; a: string; t: string; h: string; old?: 1 }

/** The tools a page links to. */
function linkedTools(content: string): Set<string> {
  return new Set([...content.matchAll(/(?:#\/tool|"\/t|"\/tool)\/([a-z0-9-]+)/g)].map(m => m[1]!));
}

/**
 * The tool to docs list (plan 354 D6), from each manifest page's `tools`, for one locale.
 * A tool's whole pages come first, then its sections, each in manifest order. Headings
 * take different ids in each language (a translated slug, or section-N in a script with
 * no Latin letters), so a section is found by its position among the page's headings in
 * the English build. A locale whose page has a different number of headings keeps the
 * row on the page itself, and tests/docs-tool-guides.test.ts fails on that drift.
 */
function toolGuides(
  lang: Lang,
  headings: Map<string, PageHeadings>,
  english: Map<string, PageHeadings>,
  titles: Map<string, string>,
  tools: Map<string, Set<string>>,
  englishTools: Map<string, Set<string>>,
): Record<string, ToolGuideRow[]> {
  const entries = DOCS_REGISTRY.pages.flatMap(page => (page.tools ?? []).map(entry => {
    const [tool, anchor = ''] = entry.split('#') as [string, string?];
    return { tool, path: page.path, anchor };
  }));
  const ordered = [...entries.filter(e => !e.anchor), ...entries.filter(e => e.anchor)];
  const out: Record<string, ToolGuideRow[]> = {};
  for (const { tool, path, anchor } of ordered) {
    const title = titles.get(path);
    if (title === undefined) throw new Error(`Tool guide for ${tool} names a page this build did not write: ${path}`);
    let row: ToolGuideRow = { p: path, a: '', t: title, h: '' };
    if (!anchor && englishTools.get(path)?.has(tool) && !tools.get(path)?.has(tool)) row.old = 1;
    if (anchor) {
      const en = english.get(path) ?? [];
      const at = en.findIndex(x => x.a === anchor);
      if (at < 0) throw new Error(`Tool guide ${tool}#${anchor}: no heading with that id on the English ${path}`);
      const local = headings.get(path) ?? [];
      if (local.length === en.length) row = { ...row, a: local[at]!.a, h: local[at]!.h };
      else console.warn(`⚠  /${lang}/info/${path}: ${local.length} headings against ${en.length} in English, so the ${tool} guide row opens the page, not the section`);
    }
    const list = out[tool] ?? [];
    list.push(row);
    out[tool] = list;
  }
  return out;
}

/** The everyday questions Ask and the docs search match before ranking. */
const ASK_QUESTIONS = JSON.parse(readFileSync(resolve(__dirname, 'ask-questions.json'), 'utf8')) as AskQuestionFile;

/**
 * The questions for one locale. The wordings stay as written; each section is found by its
 * position among the page's headings, as toolGuides() does, because a translated page has
 * different heading ids. A disclosure with no match leaves the question to the ranking,
 * because the introduction of its page is no answer. scripts/check-ask-answers.ts checks
 * that every section exists.
 */
function askQuestions(headings: Map<string, PageHeadings>, english: Map<string, PageHeadings>, folds: Map<string, string[]>, englishFolds: Map<string, string[]>): AskQuestionFile {
  const placed = (list: readonly string[], from: readonly string[], anchor: string): string =>
    list.length === from.length ? list[from.indexOf(anchor)] ?? '' : '';
  const ids = (page: PageHeadings | undefined): string[] => (page ?? []).map(x => x.a);
  const questions = ASK_QUESTIONS.questions.flatMap((question) => {
    const [path, anchor = ''] = question.open.split('#') as [string, string?];
    if (!anchor) return [question];
    const fold = englishFolds.get(path)?.includes(anchor);
    const a = fold ? placed(folds.get(path) ?? [], englishFolds.get(path)!, anchor) : placed(ids(headings.get(path)), ids(english.get(path)), anchor);
    return a || !fold ? [{ ...question, open: a ? `${path}#${a}` : path }] : [];
  });
  const { version, ignore, same } = ASK_QUESTIONS;
  return { version, ignore, same, questions };
}

// CONTENT_TOKEN + stripAuthoringComments now live in @lolly-tools/docs-render (imported above).

// mdToHtml() binds the build-time docCtx to the shared block renderer
// (@lolly-tools/docs-render). The block loop, the ::: fence dispatch (cols/timeline/
// showcase/figure) and headingOrdinal locality now live in the package; this wrapper keeps
// build.ts's mdToHtml(md) call sites (page render, FAQ, opensource, landing) unchanged.
function mdToHtml(md: string): string {
  return pkgMdToHtml(md, docCtx);
}

// ── FAQ source ────────────────────────────────────────────────────────────────
// FAQs are authored in docs/faq.md so they can be maintained without touching this
// build script. Each `##` heading is a question; the lines beneath it (up to the
// next `##`) are the answer, in the same lightweight markdown the rest of the site
// uses. Everything before the first `##` (title + maintainer notes) is ignored.
function loadFaqs(lang: Lang = 'en') {
  const localized = lang !== 'en' ? resolve(__dirname, 'i18n', lang, 'faq.md') : null;
  const faqPath = localized && existsSync(localized) ? localized : resolve(__dirname, 'faq.md');
  const md = expandVersionTokens(readFileSync(faqPath, 'utf8'), VERSION_FACTS, relative(repoRoot, faqPath));
  const faqs: { q: string; a: string }[] = [];
  let cur: { q: string; a: string[] } | null = null;
  for (const line of md.split('\n')) {
    const m = line.match(/^##\s+(.+)/);
    if (m) {
      if (cur) faqs.push({ q: cur.q, a: cur.a.join('\n').trim() });
      cur = { q: m[1]!.trim(), a: [] };
    } else if (cur) {
      cur.a.push(line);
    }
  }
  if (cur) faqs.push({ q: cur.q, a: cur.a.join('\n').trim() });
  return faqs;
}

/** English questions the translated FAQs do not have yet. Ids come from the English question
 *  in the same position, so a question put in the middle moves every later id. Remove an
 *  entry once the translations have that question. */
const FAQ_ENGLISH_ONLY = new Set(['How do I change the language?', "How do I remove a photo's background?"]);

/** The English question each of `count` translated questions stands for, or none on a mismatch. */
function faqSources(count: number): string[] {
  const all = loadFaqs('en').map(f => f.q);
  const shared = all.filter(q => !FAQ_ENGLISH_ONLY.has(q));
  return count === all.length ? all : count === shared.length ? shared : [];
}

/** The questions without the notes to maintainers above the first one, for the Markdown twin. */
function withoutFaqNotes(md: string): string {
  return md.replace(/^(# .+\n)[\s\S]*?(?=^## )/m, (_, title: string) => `${title}\nAnswers to common questions about Lolly.\n\n`);
}

// ── Landing content files (docs/site/*.{json,md}) ────────────────────────────
// The landing page's copy - headings, leads, card text - lives in these files so
// editing it never touches this build script. Bespoke SVG icons/illustrations
// stay in code (SITE_ICONS below) since they're graphics, not content a
// non-developer edits; content files reference them by string key.
// Locale-aware: a `docs/i18n/<lang>/site/<name>` translation is used when present,
// else the English source at `docs/site/<name>` (fallback, not a 404 - same
// contract as resolvePageSrc/loadFaqs).
function siteContentPath(name: string, lang: Lang): string {
  if (lang !== 'en') {
    const localized = resolve(__dirname, 'i18n', lang, 'site', name);
    if (existsSync(localized)) return localized;
  }
  return resolve(__dirname, 'site', name);
}
function loadSiteJson(name: string, lang: Lang = 'en'): any {
  return JSON.parse(readFileSync(siteContentPath(name, lang), 'utf8'));
}
// `\n` in a JSON string field becomes a literal <br> - the convention every
// multi-line heading/copy field in docs/site/*.json uses.
const br = (s: string) => esc(s).replace(/\n/g, '<br>');

const SITE_ICON_S = `fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;
const SITE_ICON_S18 = `fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;

// Every bespoke icon the landing content files reference by key. Consolidates
// what used to be a dozen scattered `IC_*`/local-array consts inside
// buildLandingContent so a content file can name an icon without any code nearby.
const SITE_ICONS: Record<string, string> = {
  // why-section frustrations
  anxiety: `<svg viewBox="0 0 24 24" ${SITE_ICON_S18}><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  bottleneck: `<svg viewBox="0 0 24 24" ${SITE_ICON_S18}><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>`,
  cloudDependence: `<svg viewBox="0 0 24 24" ${SITE_ICON_S18}><path d="M17.5 19a4.5 4.5 0 0 0 .5-8.97A6 6 0 0 0 6.3 8.4"/><path d="M13 16H7a4 4 0 0 1-.9-7.9"/><line x1="2" y1="2" x2="22" y2="22"/></svg>`,
  // The third frustration became the toll gate (an account wall, a subscription that
  // outlives the job, a charge at the download) when the offline pain moved into the
  // sovereignty statement - plan 117 blocks 3 + 4. `cloudDependence` above stays: the
  // 26 locale why.json twins still name it, and an unresolved key renders nothing.
  tollGate: `<svg viewBox="0 0 24 24" ${SITE_ICON_S18}><rect x="2" y="5.5" width="20" height="13" rx="2.5"/><path d="M2 10.5h20"/><path d="M6 15h4"/></svg>`,
  // assure section
  assureCheck: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m8.5 12 2.5 2.5 4.5-5"/></svg>`,
  assureEyeOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.9 4.24A9.1 9.1 0 0 1 12 4c7 0 10 8 10 8a13.2 13.2 0 0 1-1.67 2.68"/><path d="M6.6 6.6A13.5 13.5 0 0 0 2 12s3 8 10 8a9.7 9.7 0 0 0 5.4-1.6"/><line x1="2" y1="2" x2="22" y2="22"/></svg>`,
  assureScan: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><line x1="7" y1="12" x2="17" y2="12"/></svg>`,
  assureServer: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="6" rx="2"/><rect x="2" y="15" width="20" height="6" rx="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/></svg>`,
  // import section - flow steps + points
  importFlowFile: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`,
  importFlowCanvas: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></svg>`,
  importFlowMix: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`,
  importFlowRender: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  importPointEdit: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>`,
  importPointShield: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>`,
  importPointGrid: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>`,
  // whats-a-tool features
  toolFeatureStar: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
  toolFeaturePeople: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="17 11 19 13 23 9"/></svg>`,
  toolFeatureCode: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
  toolFeatureMonitor: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`,
  toolFeatureShuffle: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><polyline points="5 9 2 12 5 15"/><polyline points="9 5 12 2 15 5"/><polyline points="15 19 12 22 9 19"/><polyline points="19 9 22 12 19 15"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="12" y1="2" x2="12" y2="22"/></svg>`,
  toolFeatureNested: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><rect x="3" y="3" width="18" height="18" rx="2"/><rect x="8" y="8" width="8" height="8" rx="1.5"/></svg>`,
  // about-section items
  aboutAnimals: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><circle cx="6" cy="7" r="3"/><circle cx="18" cy="7" r="3"/><circle cx="10" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="14" cy="12" r="1" fill="currentColor" stroke="none"/><ellipse cx="12" cy="15.5" rx="2" ry="1.5"/></svg>`,
  aboutGem: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12l4 6-10 13L2 9z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/></svg>`,
  // everywhere-section surfaces + delivery models
  surfaceWeb: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`,
  surfaceMacos: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16"/></svg>`,
  surfaceLinux: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>`,
  // Four panes - the one glyph that reads as Windows without using the logo.
  surfaceWindows: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/></svg>`,
  surfaceIos: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>`,
  surfaceAndroid: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><polyline points="9 2 9 7 15 7 15 2"/></svg>`,
  surfaceCli: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>`,
  // TUI = the CLI's terminal prompt (chevron + command line), but framed in a
  // box with a divider (title bar) - the CLI icon, drawn as a full-screen app.
  surfaceTui: `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><rect x="2" y="4" width="20" height="16" rx="2"/><line x1="2" y1="9" x2="22" y2="9"/><polyline points="7 12 10 15 7 18"/><line x1="13" y1="18" x2="17" y2="18"/></svg>`,
  modelDeploy: `<svg class="everywhere-model-icon" viewBox="0 0 24 24" ${SITE_ICON_S}><path d="M16.5 9.4 7.5 4.21"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`,
  modelServe: `<svg class="everywhere-model-icon" viewBox="0 0 24 24" ${SITE_ICON_S}><rect x="2" y="2" width="20" height="8" rx="2" ry="2"/><rect x="2" y="14" width="20" height="8" rx="2" ry="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/></svg>`,
  modelHybrid: `<svg class="everywhere-model-icon" viewBox="0 0 24 24" ${SITE_ICON_S}><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>`,
};
function siteIcon(key: string): string {
  const svg = SITE_ICONS[key];
  if (!svg) console.warn(`⚠  docs/site: unknown icon key "${key}"`);
  return svg ?? '';
}

// ── Per-bullet icons for policy/doc pages (the `<!--i:key-->` list marker) ────
// A bullet may open with an HTML-comment marker `<!--i:lock-->` - invisible on
// GitHub and in the .md twins - which mdToHtml maps to an inline SVG here and a
// `.icon-list` layout. Aliases reuse the maps above; the rest are path strings
// lifted from shells/web/src/lib/icons.ts (the app's own glyphs, so the doc and
// the product agree on iconography). All stroke currentColor → theme-safe.
const DOC_ICON_S = `fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;
const DOC_ICONS: Record<string, string> = {
  // A framed ripple - the app's "in-pixel imprint" glyph (shells/web/src/lib/icons.ts),
  // reused as the mark on every screenshot's credential line so the same symbol means
  // the same thing in the product and in the docs.
  imprint:    `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M6.5 13.5c1.8-3 3.6-3 5.5 0s3.7 3 5.5 0"/><path d="M6.5 9.5c1.8-2.4 3.6-2.4 5.5 0s3.7 2.4 5.5 0"/></svg>`,
  pause:      `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`,
  sunburst:   `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>`,
  font:       `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/></svg>`,
  // The Chart tool's own icon (community/chart/icon.svg): one glyph for the tool in
  // the gallery and on its docs page.
  chart:      `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M7 15c2.5 0 3-6 5-6s2.5 4 4.5 4 2.5-5 4.5-5"/><circle cx="7" cy="15" r="1.1" fill="currentColor" stroke="none"/><circle cx="12" cy="9" r="1.1" fill="currentColor" stroke="none"/><circle cx="16.5" cy="13" r="1.1" fill="currentColor" stroke="none"/></svg>`,
  moon:       `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`,
  neurobeat:  `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M2 12h3l2-7 4 18 3-14 2 7h6"/></svg>`,
  convert:    `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>`,
  checklist:  `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1.3 1.3L6.5 5"/><path d="m3 12 1.3 1.3 2.2-2.3"/><path d="m3 18 1.3 1.3 2.2-2.3"/></svg>`,
  palette:    `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>`,
  pentool:    `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M15.707 21.293a1 1 0 0 1-1.414 0l-1.586-1.586a1 1 0 0 1 0-1.414l5.586-5.586a1 1 0 0 1 1.414 0l1.586 1.586a1 1 0 0 1 0 1.414z"/><path d="m18 13-1.375-6.874a1 1 0 0 0-.746-.776L3.235 2.028a1 1 0 0 0-1.207 1.207L5.35 15.879a1 1 0 0 0 .776.746L13 18"/><path d="m2.3 2.3 7.286 7.286"/><circle cx="11" cy="11" r="2"/></svg>`,
  folder:     `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>`,
  hash:       `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/></svg>`,
  cpu:        `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/></svg>`,
  link:       `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M9 15 15 9"/><path d="M11 6l1-1a4 4 0 0 1 6 6l-1 1"/><path d="M13 18l-1 1a4 4 0 0 1-6-6l1-1"/></svg>`,
  wrench:     `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`,
  usercheck:  `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M14 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="8" cy="8" r="4"/><path d="M15 11.5l2.2 2.2 4.3-4.3"/></svg>`,
  photos:     `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><rect x="6" y="2" width="16" height="16" rx="2"/><path d="M18 22H4a2 2 0 0 1-2-2V6"/><circle cx="12" cy="8" r="2"/><path d="m22 13-1.3-1.3a2.4 2.4 0 0 0-3.4 0L11 18"/></svg>`,
  document:   `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M14 3v5h5"/><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg>`,
  trash:      `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>`,
  mail:       `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>`,
  seal:       `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><circle cx="12" cy="9" r="6"/><path d="M9 14.2 8 22l4-2.5 4 2.5-1-7.8"/></svg>`,
  upload:     `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M12 3v12"/><path d="m17 8-5-5-5 5"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/></svg>`,
  star:       `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
  box:        `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M3.3 7 12 12l8.7-5"/><path d="M12 22V12"/></svg>`,
  clock:      `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3.5 2"/></svg>`,
  // The same magnifier the app's own search field wears (shells/web/src/lib/icons.ts,
  // MAGNIFIER) - one glyph for the feature in the product and on the page about it.
  search:     `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
  // Home - the footer sitemap's `index` row. The one destination no sidebar lists
  // (the landing page has no rail), so it exists for the footer alone.
  home:       `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/><path d="M10 21v-6h4v6"/></svg>`,
  mappin:     `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/></svg>`,
  bell:       `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9Z"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/></svg>`,
  copy:       `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>`,
  eyeoff:     '', // aliased below
  sliders: '', lock: '', layers: '', globe: '', people: '', shieldcheck: '', check: '', code: '',
  download: '', database: '', server: '', monitor: '',
};
DOC_ICONS.eyeoff = SITE_ICONS.assureEyeOff!;
DOC_ICONS.sliders = BICONS.sliders;
DOC_ICONS.lock = BICONS.lock;
DOC_ICONS.layers = BICONS.layers;
DOC_ICONS.globe = SITE_ICONS.surfaceWeb!;
DOC_ICONS.people = SITE_ICONS.toolFeaturePeople!;
DOC_ICONS.shieldcheck = SITE_ICONS.importPointShield!;
// `shield` is what docs/profile.md (and its 26 twins) name the Verify glyph;
// the drawn glyph is `shieldcheck`. An alias here keeps the marker valid without
// editing a translated block in 27 files. It must follow the `shieldcheck`
// assignment above: copied any earlier, it copies the empty placeholder.
DOC_ICONS.shield = DOC_ICONS.shieldcheck!;
DOC_ICONS.check = SITE_ICONS.assureCheck!;
DOC_ICONS.code = SITE_ICONS.toolFeatureCode!;
DOC_ICONS.download = BICONS.download;
DOC_ICONS.database = BICONS.database;
DOC_ICONS.server = BICONS.server;
DOC_ICONS.monitor = SITE_ICONS.toolFeatureMonitor!;
// Markers that translated pages still carry from earlier English bullets
// (profile.md's offline list, exporting.md's Penpot and course steps). The app
// registry draws each one, so a translation that has not caught up shows the
// app's glyph instead of an empty slot.
DOC_ICONS.layout = appIcon('dashboard');
DOC_ICONS.image = appIcon('image');
DOC_ICONS.zap = appIcon('zap');
DOC_ICONS.play = appIcon('play');
DOC_ICONS.film = appIcon('filmStrip');
// The music pages' rail glyphs: the app's own note and headphones (the music generator's solo).
DOC_ICONS.music = appIcon('music');
DOC_ICONS.headphones = appIcon('headphones');
DOC_ICONS.file = DOC_ICONS.document!;
// The app registry has no book glyph, so this is drawn here in the same 24px
// stroke style: an open book, for the guides and documentation bullet.
DOC_ICONS.book = `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/></svg>`;
// The rail's terminal and automation row (plan 341): the app registry has a keyboard
// but no terminal window or extension piece, so those two are drawn here in the same
// 24px stroke style.
DOC_ICONS.terminal = `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><rect x="2.5" y="4" width="19" height="16" rx="2.5"/><path d="m7 9.5 3 2.5-3 2.5"/><path d="M12.5 15H17"/></svg>`;
DOC_ICONS.keyboard = appIcon('keyboard');
// The device guides (docs/install.md and the pages it opens): the four device outlines, in
// the same stroke. The app registry has none of them.
DOC_ICONS.phone = `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><rect x="6.5" y="2" width="11" height="20" rx="2.5"/><path d="M11 18.5h2"/></svg>`;
DOC_ICONS.foldable = `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><rect x="2" y="4.5" width="20" height="15" rx="2.5"/><path d="M12 4.5v15"/></svg>`;
DOC_ICONS.tablet = `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><rect x="4" y="2" width="16" height="20" rx="2.5"/><path d="M11 18.5h2"/></svg>`;
DOC_ICONS.laptop = `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><rect x="4" y="4.5" width="16" height="11" rx="2"/><path d="M2 19.5h20"/></svg>`;
DOC_ICONS.puzzle = `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z"/></svg>`;
// The AI mark. Mirrors the spark the web shell's /verify view uses for
// AI-generated content, so the same idea wears the same glyph in both places.
DOC_ICONS.sparkle = `<svg viewBox="0 0 24 24" ${DOC_ICON_S}><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"/></svg>`;
// The reading components' glyphs (packages/docs-render/src/components.ts), taken from
// the app's registry so a disclosure and Copy look the same in both readers. A note,
// warning or check draws a two-tone Etiquette icon instead, registered below.
DOC_ICONS['adm-chevron'] = appIcon('chevronRight');
DOC_ICONS['adm-more'] = appIcon('textL');
DOC_ICONS['adm-clipboard'] = appIcon('clipboard');
// The site bar's glyphs, from the same registry, so the /info chrome draws the app's
// search, arrow, menu and disclosure marks (plan 277 step 3c).
DOC_ICONS['chrome-search'] = appIcon('search');
DOC_ICONS['chrome-arrow'] = appIcon('arrowRight');
DOC_ICONS['chrome-menu'] = appIcon('menuLines');
DOC_ICONS['chrome-close'] = appIcon('close');
DOC_ICONS['chrome-folder'] = appIcon('folder');
DOC_ICONS['chrome-hash'] = appIcon('hash');
DOC_ICONS['chrome-external'] = appIcon('externalLink');
DOC_ICONS['chrome-back'] = appIcon('arrowLeft');
DOC_ICONS['chrome-settings'] = appIcon('sliders');
// Lolly Demo's two-tone Etiquette icons, as `eti-<slug>` (docs/etiquette-icons.ts): the
// partner pages' cards and subject openings, and the admonitions. Painted from
// --eti-accent and --eti-base, which the shared reading stylesheet (docs-components.css)
// sets from the theme's roles, so they follow light, dark, brand and High contrast.
Object.assign(DOC_ICONS, etiquetteDocIcons());
const DOC_ICON_SPRITE = createIconSprite(DOC_ICONS);
function docIcon(key: string): string {
  const svg = DOC_ICON_SPRITE.icon(key);
  if (!svg) { console.warn(`⚠  unknown doc bullet icon "${key}"`); return ''; }
  return svg;
}

// ── Technology marks (the `<!--l:key-->` inline marker) ──────────────────────
// A second, separate register from DOC_ICONS: those are OUR glyphs, drawn in the
// site's own hand and free to be recoloured; these are other people's marks, shipped
// verbatim from docs/logos.ts and never restyled beyond taking the text colour. The
// two never mix in one map, so "is this ours to change?" is answered by which
// registry a key lives in. An unknown key behaves exactly as docIcon's does - warn
// at build, render nothing, never a broken glyph in the reader's face.
function docLogo(key: string): string {
  const svg = DOC_LOGOS[key];
  if (!svg) { console.warn(`⚠  unknown technology mark "${key}"`); return ''; }
  return `<span class="doc-logo" data-logo="${key}">${svg}</span>`;
}

/**
 * The whole-line form: `<!--lb:kubernetes helm-->` on its own line, before a `## `
 * heading, becomes a centred row of big marks - a moment in the scroll that says
 * "this next part is about these" before a word of it is read. The row carries the
 * section's top rule, so it reads as the opening of the section below it.
 *
 * Why a block instead of marks IN the heading: a heading is a name, and a glyph
 * wedged in front of one competes with the words for the same line. Reserved for
 * MAJOR sections whose subject really is the technology. Most pages carry one at
 * most; Shoulders of giants, whose story sections are each about a set of projects,
 * carries one per story section and none in its appendix. A whole row of marks that
 * only decorates would spend the device on nothing (and the section headings are
 * what a reader scans to navigate).
 *
 * aria-hidden on the WRAPPER, not per mark: the heading underneath already names
 * every one of them, so to a screen reader this row is silence by design.
 */
function docLogoBlock(keys: string[]): string {
  const marks = keys.map(k => {
    const svg = DOC_LOGOS[k];
    if (!svg) { console.warn(`⚠  unknown technology mark "${k}" in a <!--lb:…--> block`); return ''; }
    return `<span class="doc-logo-mark" data-logo="${k}">${svg}</span>`;
  }).filter(Boolean);
  // Every key unknown → no empty box left behind, exactly as docIcon/docLogo do.
  if (!marks.length) return '';
  return `<div class="doc-logo-block" aria-hidden="true">${marks.join('')}</div>`;
}

/**
 * The verify badge on the hero lollipop.
 *
 * The mark at the top of the landing page is a signed file - /info/icon.svg carries
 * its own Content Credential - and the page's whole argument is that you should not
 * have to take that on trust. So the logo wears the app's own verify glyph (the
 * shield + tick the web shell's Verify button and profile use, SITE_ICONS
 * .importPointShield here), and it opens the real /verify view with THIS file already
 * loaded: `#/verify?src=…` fetches a same-origin path and runs it through the normal
 * on-device check (shells/web/src/views/valid.ts). Nothing is re-signed and nothing is
 * swapped to make the demonstration work - it is the same bytes the page is serving.
 *
 * A corner overlay, sized in the same clamp() family as the logo so it stays a badge
 * at every width, and positioned at 82%/82% of the slot: the mark is a circle, so its
 * bottom-right diagonal edge (50% + 35.4%) is the one place a badge sits ON the
 * artwork rather than in the empty corner of its box. It is a real <a> with its own
 * accessible name - NOT nested inside the logo's link, which would be invalid and
 * would leave the badge unreachable by keyboard: a link's name is the text it
 * contains, so a badge in there would make the logo link read as "Open Lolly -
 * browse all tools" followed by the badge's own name. It is a sibling of the logo mark
 * inside .hero-logo-slot, which is the positioned box for both.
 */
const HERO_VERIFY = (lang: Lang) => {
  const href = `${localizeHref(lang, '/')}#/verify?src=${encodeURIComponent('/info/icon.svg')}`;
  // The name says what the badge proves, not only where it goes (plan 341): the logo
  // is the page's own receipt, and a reader who hovers it learns what a Content
  // Credential is before the click.
  const label = t('This logo carries a Content Credential. Check the credential in Verify.');
  return `<a class="hero-verify" href="${esc(href)}" aria-label="${esc(label)}" title="${esc(label)}">`
    + `<span aria-hidden="true">${SITE_ICONS.importPointShield}</span></a>`;
};

// ── Landing page special renderer ─────────────────────────────────────────────

// The audience-card icons and internal slug/anchor wiring are matched from ENGLISH
// keywords (getIcon/toSlug). A translated landing page has translated headings, which
// match nothing: every card falls through to the default monitor icon, and non-Latin
// headings (CJK/Arabic) slug to empty strings that collide and break tab activation.
// The cards are authored in the same order in every locale, so key the icon + slug off
// the ENGLISH heading at the same index. The visible tab LABEL still uses the translated
// heading - only the presentational icon and the wiring are shared across locales.
let _enAudienceH2: string[] | null = null;
function englishAudienceH2s(): string[] {
  if (_enAudienceH2) return _enAudienceH2;
  try {
    const enMd = readFileSync(resolve(__dirname, 'site.md'), 'utf-8');
    _enAudienceH2 = enMd.split(/\n---\n/).slice(1, -1).map(
      s => s.split('\n').find(l => l.startsWith('## '))?.slice(3).trim() ?? '',
    );
  } catch {
    _enAudienceH2 = [];
  }
  return _enAudienceH2;
}


// ═══ LANDING COPY REGION START ═══════════════════════════════════════════════
// Everything between this marker and LANDING COPY REGION END composes the landing
// page (plus the two bands the landing shares with their own pages), and
// tests/docs-claims.test.ts reads it as SOURCE: the say-offline-once purge, the
// competitor-name rule and the banned-word list are enforced against these bytes
// (plans/117 section 6, plans/116 section 3). Sub-regions that are allowed to break one of those
// rules are marked CLAIMS-ALLOW, each with the reason on the line - and the test
// excuses exactly those, so an unmarked exception fails the build's test run.

/**
 * The download rail - the packaged builds, one tile each, in two labelled rows.
 *
 * It closed the hero from its first day (the argument then: "above the fold" was
 * the whole requirement, and a band under the hero falls off a 720px laptop the
 * moment the H1 wraps). On 2026-09-02 Andy moved it down to its own band between
 * the persona device and lolly.work: a reader meets the tiles after the pitch.
 * .downloads-section paints the hero's dark surface under it so the on-band-dark
 * tile colours still hold. On 2026-10-15 it grew from one row of six to two rows
 * of six: the apps (Mac, iPhone and iPad, Android, Windows, YunoHost) and the
 * Linux packages, each row under a short label of its own.
 *
 * Each tile carries the OTHER party's mark (docLogo, from docs/logos.ts) rather
 * than one of our own glyphs, because the reader is scanning for a mark they
 * already recognise, not reading twelve labels. Tiles that share a mark (three
 * Apple, two openSUSE) do so on purpose - the platform is the thing being
 * recognised, and the line under it is what separates one build from the next.
 * The one exception is Windows, whose mark is not ours to show (see the note in
 * docs/logos.ts): that tile takes `icon`, a glyph from DOC_ICONS, instead.
 *
 * A tile with a `file` links STRAIGHT at that file on lolli.li - the stable
 * `lolly-latest.*` alias, overwritten in place on each release, so the link never
 * rots on a version bump. The iPhone and iPad tile has a `url`: the app's App
 * Store listing, which installs and updates the app. A tile with neither (YunoHost,
 * Arch) has nothing to hand out as a single file, so it opens its section of
 * /info/install.html instead, shows an arrow rather than the download glyph, and
 * says so in its accessible name. The "more" link opens the same page for
 * everything without a tile, and the checksum step.
 *
 * The link fields (`file`, `slug`, `hash`) are read from the ENGLISH
 * docs/site/downloads.json by tile `id`, never from a translated copy, so a
 * translation can change what a tile says but never where it points.
 *
 * `version` is the one place a download's version is written: the tile's
 * accessible name and `data-version` read it here, and install.md reads the
 * same field through `%download{<id>}` (docs/version-tokens.ts). It joins the
 * name ("Apple silicon 1.1.1") so the translated label strings stay as they are.
 *
 * `rail: false` keeps a download off the landing rail while install.md still lists
 * it and reads its version: the Intel Mac build, the last one, stays downloadable
 * from the install guide without a tile on the landing.
 */
type DownloadTile = {
  id: string; logo?: string; icon?: string;
  os: string; name: string; ext: string; note: string;
  file?: string; url?: string; slug?: string; hash?: string; version?: string; rail?: boolean;
};
type DownloadsContent = {
  label: string; lead: string;
  rows: { id: string; label: string; items: DownloadTile[] }[];
  more: { label: string; slug: string };
};
function downloadsRail(lang: Lang): string {
  const d = loadSiteJson('downloads.json', lang) as DownloadsContent;
  const links = new Map((loadSiteJson('downloads.json') as DownloadsContent).rows
    .flatMap((r) => r.items).map((it) => [it.id, it]));
  const RELEASE = 'https://lolli.li';
  // aria-label rather than letting the four spans be read in DOM order: the tile's
  // visual order (mark, badge, name, meta) is a scanning order, not a sentence, and
  // "DMG macOS Apple silicon M1 and later" is what the spans read as. One composed
  // label says the same thing once, so the internals are all aria-hidden.
  const tile = (it: DownloadTile): string => {
    const link = links.get(it.id) ?? it;
    if (!link.file && !link.hash && !link.url) throw new Error(`downloads.json tile "${it.id}" has neither a file, a store address nor an install-page anchor`);
    const href = link.file ? `${RELEASE}/${link.file}` : link.url ?? `${localeHref(lang, link.slug ?? 'install')}#${link.hash}`;
    const named = link.version ? `${it.name} ${link.version}` : it.name;
    // A file-less tile opens a section of a docs page: the install guide for an app
    // store or a repository, the page's own guide for the terminal and automation row.
    // A store tile is named from the tile's own words (its note says which store), so
    // every language reads it without a new string.
    const label = link.file
      ? t('Install for {os}: {name}, {ext} file').replace('{os}', it.os).replace('{name}', named).replace('{ext}', it.ext)
      : link.url ? `${it.os}: ${named}. ${it.note}`
      : (link.slug ?? 'install') === 'install'
        ? t('{os}: {name}. Opens the install guide').replace('{os}', it.os).replace('{name}', named)
        : t('{os}: {name}. Opens the guide').replace('{os}', it.os).replace('{name}', named);
    const mark = it.logo ? docLogo(it.logo) : docIcon(it.icon ?? 'download');
    return `<a class="dl-tile" data-dl="${esc(it.logo ?? it.id)}"${link.version ? ` data-version="${esc(link.version)}"` : ''} href="${esc(href)}"${link.file ? ' download' : ''} aria-label="${esc(label)}">
          <span class="dl-top" aria-hidden="true">
            <span class="dl-mark">${mark}</span>
            <span class="dl-go">${docIcon(link.file ? 'download' : 'chrome-arrow')}</span>
            <span class="dl-ext">${esc(it.ext)}</span>
          </span>
          <span class="dl-name" aria-hidden="true">${esc(it.name)}</span>
          <span class="dl-meta" aria-hidden="true"><span class="dl-os">${esc(it.os)}</span><span class="dl-note">${esc(it.note)}</span></span>
        </a>`;
  };
  // Each row is a labelled group, so a screen reader announces "Apps" or "Linux"
  // on entering the row, the same cue the small label gives a sighted reader.
  const rows = d.rows.map((row) => `<div class="dl-row" role="group" aria-labelledby="dl-row-${esc(row.id)}">
        <span class="dl-row-label" id="dl-row-${esc(row.id)}">${esc(row.label)}</span>
        <div class="dl-grid">
        ${row.items.filter((it) => (links.get(it.id) ?? it).rail !== false).map(tile).join('\n        ')}
        </div>
      </div>`).join('\n      ');
  // On a phone the rows fold behind one switch (plan 341: the dark block was most of a
  // screen). A checkbox and its label rather than <details>, because the rows must stay
  // open on wider screens whatever the switch says, and a closed <details> hides its
  // content in browsers that cannot style ::details-content. The switch is hidden, and
  // out of the tab order, from 601px up; the in-app reader strips scripts, so no script.
  return `<div class="hero-downloads">
      <div class="dl-head">
        <span class="dl-label">${esc(d.label)}</span>
        <span class="dl-lead">${esc(d.lead)}</span>
      </div>
      <input class="dl-fold-cb" type="checkbox" id="dl-fold" aria-controls="dl-rows">
      <label class="dl-fold" for="dl-fold"><span class="dl-fold-show">${esc(t('Show every download'))}</span><span class="dl-fold-hide">${esc(t('Hide the downloads'))}</span>${docIcon('adm-chevron')}</label>
      <div class="dl-rows" id="dl-rows">
      ${rows}
      </div>
      <a class="dl-verify" href="${RELEASE}/SHA256SUMS.txt">${docIcon('shieldcheck')}<span>${esc(t('Verify downloads (SHA-256)'))}</span></a>
      <a class="dl-more" href="${esc(localeHref(lang, d.more.slug))}">${esc(d.more.label)} <span aria-hidden="true">&rarr;</span></a>
    </div>`;
}

// The landing page states positions; the docs hold the reasoning, the caveats and
// the mechanisms, and they are kept current in a way marketing copy never is. So
// the trust section ends by handing the reader over to them rather than trying to
// summarise a threat model in a card. Authored here rather than in assure.json
// because every locale's JSON would otherwise need the key before it could render.
const ASSURE_DOC_LINKS = (lang: Lang) => {
  const links: { icon: string; label: string; desc: string; href: string }[] = [
    { icon: 'shieldcheck', label: t('Trust'), href: '/info/trust.html',
      desc: t('Where content comes from, how to check it and what happens to your data.') },
    { icon: 'sparkle', label: t('Our AI Stance'), href: '/info/ai-stance.html',
      desc: t('AI as labour, never as impersonation - and the machinery that enforces it.') },
    { icon: 'convert', label: t('Why this differs'), href: '/info/status-quo.html',
      desc: t('The frictions you have been trained to accept, and what replaces them.') },
    { icon: 'lock', label: t('Security'), href: '/info/security.html',
      desc: t('The cryptography, the threat model and the limits stated as plainly as the guarantees.') },
    { icon: 'people', label: t('Inclusive Design'), href: '/info/inclusive-design.html',
      desc: t('Accessibility, language coverage and the commitments we hold ourselves to.') },
  ];
  return `<div class="assure-docs reveal reveal-3">
      <span class="assure-docs-label">${esc(t('Read the detail'))}</span>
      <div class="assure-docs-grid">
        ${links.map(l => `<a class="assure-doc" href="${esc(localizeHref(lang, l.href))}">
          <span class="assure-doc-ic">${docIcon(l.icon)}</span>
          <strong>${esc(l.label)}</strong>
          <span class="assure-doc-desc">${esc(l.desc)}</span>
        </a>`).join('\n        ')}
      </div>
    </div>`;
};

// ── Shared bands: composed here, rendered on MORE THAN ONE page ───────────────
// Plan 117 block 9: heavy reference content leaves the landing for its own page,
// and the page KEEPS the layout that made it readable. So the two bands that
// moved are functions rather than in-line template literals - one layout, two
// call sites, no second copy to drift.

/**
 * "Your design files aren't stranded" - the import band.
 *
 * Was the landing's `IMPORT_HTML`. It now opens `/info/design-import.html`, the
 * page it always linked to, in the same visual treatment (plan 117 block 9); the
 * landing keeps a one-line teaser. `cta: false` drops the "See how importing a
 * design works" row on the page that row would only point back at.
 */
function importBand(lang: Lang, opts: { cta?: boolean } = {}): string {
  const showCta = opts.cta !== false;
  const importData = loadSiteJson('import.json', lang) as {
    heading: string; lead: string;
    sources: { mono: string; name: string; fmt: string; color: string }[];
    flow: { icon: string; title: string; desc: string }[];
    points: { icon: string; title: string; desc: string }[];
    cta: string; ctaHref: string;
  };
  return `<section class="import-section">
  <div class="import-inner">
    <div class="import-lede reveal">
      ${credentialedMascot('/info/mascots/kookaburra.webp', 'import-mascot')}
      <div class="import-lede-text">
        <h2>${esc(importData.heading)}</h2>
        <p class="import-lead">${inline(importData.lead)}</p>
      </div>
    </div>
    <div class="import-sources reveal reveal-1">
      ${importData.sources.map(s => `<div class="import-source">
        <span class="import-badge" style="--b:${s.color}">${esc(s.mono)}</span>
        <strong>${esc(s.name)}</strong>
        <span class="import-fmt">${esc(s.fmt)}</span>
      </div>`).join('\n      ')}
    </div>
    <div class="import-flow reveal reveal-2">
      ${importData.flow.map((f, i) => `<div class="import-step">
        <div class="import-step-icon">${siteIcon(f.icon)}</div>
        <strong>${esc(f.title)}</strong>
        <p>${esc(f.desc)}</p>
      </div>${i < importData.flow.length - 1 ? '<span class="import-arrow" aria-hidden="true">→</span>' : ''}`).join('\n      ')}
    </div>
    <div class="import-points reveal reveal-3">
      ${importData.points.map(p => `<div class="import-point">
        <div class="import-point-icon">${siteIcon(p.icon)}</div>
        <strong>${esc(p.title)}</strong>
        <p>${esc(p.desc)}</p>
      </div>`).join('\n      ')}
    </div>
    ${showCta ? `<div class="import-cta-row reveal reveal-4">
      <a href="${esc(localizeHref(lang, importData.ctaHref))}" class="import-more">${esc(importData.cta)}</a>
    </div>` : ''}
  </div>
</section>`;
}

// ── The formats register ─────────────────────────────────────────────────────
// The structural data (tokens, direction, features, descriptions) lives in the
// English-only docs/site/formats-catalog.json - format names are not translated.
interface FmtEntry { token: string; name: string; full: string; category: string; dir: 'in' | 'out' | 'both'; features: string[]; desc: string; metadata: FmtMetadata; }
interface FmtCatalog { features: Record<string, string>; specifics?: Record<string, string[]>; unsupported?: Record<string, string[]>; formats: FmtEntry[] }
let _fmtCatalog: FmtCatalog | null = null;
function formatCatalog(): FmtCatalog {
  if (!_fmtCatalog) _fmtCatalog = loadSiteJson('formats-catalog.json') as FmtCatalog;
  return _fmtCatalog;
}
/** in / out / round-trip counts, computed from the register's `dir` fields - never hard-coded. */
function formatCounts() {
  const f = formatCatalog().formats;
  return {
    in: f.filter(x => x.dir !== 'out').length,
    out: f.filter(x => x.dir !== 'in').length,
    both: f.filter(x => x.dir === 'both').length,
    inOnly: f.filter(x => x.dir === 'in').length,
    outOnly: f.filter(x => x.dir === 'out').length,
  };
}

const FMT_IST = 'fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"';
// A large icon sits above each category label. Inline SVGs (stroke = currentColor)
// so they inherit the section's green and need no asset fetch.
const FMT_CAT_ICON: Record<string, string> = {
  Vector: `<svg viewBox="0 0 24 24" ${FMT_IST}><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18z"/><path d="M2 2l7.6 7.6"/><circle cx="11" cy="11" r="2"/></svg>`,
  Raster: `<svg viewBox="0 0 24 24" ${FMT_IST}><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>`,
  Layered: `<svg viewBox="0 0 24 24" ${FMT_IST}><path d="M12 2l9 5-9 5-9-5 9-5z"/><path d="M3 12l9 5 9-5"/><path d="M3 17l9 5 9-5"/></svg>`,
  Motion: `<svg viewBox="0 0 24 24" ${FMT_IST}><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M7 4v16M17 4v16M2 9h5M2 15h5M17 9h5M17 15h5"/></svg>`,
  Audio: `<svg viewBox="0 0 24 24" ${FMT_IST}><path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4"/></svg>`,
  Document: `<svg viewBox="0 0 24 24" ${FMT_IST}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h6"/></svg>`,
  Data: `<svg viewBox="0 0 24 24" ${FMT_IST}><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>`,
  Tokens: `<svg viewBox="0 0 24 24" ${FMT_IST}><circle cx="13.5" cy="6.5" r="1.3"/><circle cx="17" cy="10.5" r="1.3"/><circle cx="8.5" cy="7" r="1.3"/><circle cx="6.5" cy="12" r="1.3"/><path d="M12 2a10 10 0 1 0 0 20 2.5 2.5 0 0 0 2.5-2.5c0-.7-.3-1.3-.3-2a2 2 0 0 1 2-2H18a4 4 0 0 0 4-4c0-5.5-4.5-9.5-10-9.5z"/></svg>`,
  '3D': `<svg viewBox="0 0 24 24" ${FMT_IST}><path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M12 2v20M21 7l-9 5-9-5"/></svg>`,
  Bundle: `<svg viewBox="0 0 24 24" ${FMT_IST}><rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8"/><path d="M10 12h4"/></svg>`,
  Font: `<svg viewBox="0 0 24 24" ${FMT_IST}><path d="M6 4h12M12 4v16M9 20h6"/></svg>`,
};

/**
 * Every format, one group for each family: what Lolly opens and makes, what it only opens
 * and what it only makes. A format is in one line. Each one is a button that opens a dialog
 * with its full name, a plain description and the properties Lolly supports.
 *
 * `head: false` drops the section's own h2 on the page whose h1 already says it. Wherever
 * this renders, wrapPage must also ship FORMATS_DIALOG_SCRIPT.
 */
function formatsSection(lang: Lang, opts: { head?: boolean } = {}): string {
  const formats = loadSiteJson('formats.json', lang) as { heading: string; lead: string };
  const catalog = formatCatalog();
  const fmtChip = (f: FmtEntry) =>
    `<button type="button" class="fmt-chip fmt-chip--${f.dir}" data-fmt="${esc(f.token)}" aria-haspopup="dialog">${esc(f.name)}</button>`;
  const line = (label: string, list: FmtEntry[]) => list.length
    ? `<div class="fmt-line" role="group" aria-label="${esc(label)}"><span class="fmt-label" aria-hidden="true">${esc(label)}</span><span class="fmt-chips">${list.map(fmtChip).join('')}</span></div>` : '';
  const catRows = formatFamilies(catalog.formats)
    .map(({ cat, list: all }) => `<div class="fmt-family">
        <span class="fmt-cat">${FMT_CAT_ICON[cat] || ''}<b>${esc(t(cat))}</b></span>
        <div class="fmt-lines">
        ${line(t('Opens and makes'), all.filter(f => f.dir === 'both'))}
        ${line(t('Opens'), all.filter(f => f.dir === 'in'))}
        ${line(t('Makes'), all.filter(f => f.dir === 'out'))}
        </div>
      </div>`).join('\n      ');
  // Catalog data for the dialog: names, full names, feature labels and descriptions,
  // serialised into the page so the click handler has everything without a fetch.
  const catalogJson = JSON.stringify({
    features: catalog.features,
    specifics: catalog.specifics || {},
    unsupported: catalog.unsupported || {},
    catIcons: FMT_CAT_ICON,
    metaLabels: METADATA_LABEL,
    formats: Object.fromEntries(catalog.formats.map(f => [f.token, { name: f.name, full: f.full, category: f.category, dir: f.dir, features: f.features, desc: f.desc, metadata: f.metadata }])),
  }).replace(/</g, '\\u003c');
  return `<section class="formats-section" id="formats">
  <div class="formats-inner">
    ${opts.head === false ? '' : `<div class="formats-head reveal"><h2>${esc(formats.heading)}</h2></div>`}
    <div class="fmt-families reveal">
      ${catRows}
    </div>
  </div>
  <dialog class="fmt-dialog" id="fmt-dialog" aria-labelledby="fmt-dlg-name">
    <form method="dialog" class="fmt-dialog-inner">
      <button class="fmt-dialog-x" value="close" aria-label="Close">✕</button>
      <div class="fmt-dialog-head">
        <span class="fmt-dialog-icon" id="fmt-dlg-icon" aria-hidden="true"></span>
        <div class="fmt-dialog-headtext">
          <span class="fmt-dialog-dir" id="fmt-dlg-dir"></span>
          <h3 id="fmt-dlg-name"></h3>
          <p class="fmt-dialog-full" id="fmt-dlg-full"></p>
        </div>
      </div>
      <p class="fmt-dialog-desc" id="fmt-dlg-desc"></p>
      <ul class="fmt-dialog-specs" id="fmt-dlg-specs"></ul>
      <ul class="fmt-dialog-feats" id="fmt-dlg-feats"></ul>
      <p class="fmt-dialog-meta" id="fmt-dlg-meta"></p>
      <div class="fmt-dialog-unsup" id="fmt-dlg-unsup-wrap" hidden>
        <span class="fmt-dialog-unsup-label">Not yet supported</span>
        <ul class="fmt-dialog-unsup-list" id="fmt-dlg-unsup"></ul>
      </div>
    </form>
  </dialog>
  <script type="application/json" id="fmt-catalog-data">${catalogJson}</script>
</section>`;
}

// Every format in words, not only behind a chip (plan 277, decision D8): the dialog's
// descriptions live in page script data that the Markdown twin, search, a reader without
// JavaScript and a screen reader skimming the page never reach. English only, like the
// register itself; grouped the way the table is.
/** The families in the order the table and the register list them. A format whose
 *  category is not here would drop out of both without a word, so the build stops with an error. */
const FMT_CAT_ORDER = ['Vector', 'Raster', 'Layered', 'Motion', 'Audio', 'Document', 'Data', 'Font', 'Tokens', '3D', 'Bundle'];
function formatFamilies(all: FmtEntry[]): Array<{ cat: string; list: FmtEntry[] }> {
  const stray = all.filter(f => !FMT_CAT_ORDER.includes(f.category));
  if (stray.length) {
    throw new Error(`formats-catalog.json: ${stray.map(f => `${f.name} (category "${f.category}")`).join(', ')} not in FMT_CAT_ORDER; use an existing family or add one`);
  }
  return FMT_CAT_ORDER.map(cat => ({ cat, list: all.filter(f => f.category === cat) })).filter(g => g.list.length);
}
/** The table's own words for each direction. */
const FMT_DIR_WORDS: Record<FmtEntry['dir'], string> = { in: 'Import only', out: 'Export only', both: 'Both ways' };
/** An entry's lead: the name, then the full name when it says more. */
function fmtLead(f: FmtEntry): { name: string; full: string } {
  return { name: f.name, full: f.full && f.full !== f.name ? f.full : '' };
}
/** The HTML: one closed disclosure per family below the chips, every description in the page.
 *  English only, like the table, so a translated page marks it as English. */
function formatsReference(lang: Lang): string {
  const groups = formatFamilies(formatCatalog().formats).map(({ cat, list }) => detailsBlock({
    id: `formats-${cat.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    titleHtml: `${esc(cat)} (${list.length})`,
    bodyHtml: `<dl class="fmt-ref-list">${list.map(f => {
      const { name, full } = fmtLead(f);
      return `<dt><strong>${esc(name)}</strong>${full ? ` ${esc(full)}` : ''}</dt><dd>${esc(FMT_DIR_WORDS[f.dir])}. ${esc(f.desc)}</dd>`;
    }).join('')}</dl>`,
    glyph: docIcon('adm-more'),
    chevron: docIcon('adm-chevron'),
  })).join('\n');
  return `<div class="fmt-reference"${lang === 'en' ? '' : ' lang="en"'}>\n${groups}\n</div>`;
}
/** The Markdown twin's version of the same list, in place of the table mark. */
function formatsMarkdown(): string {
  return formatFamilies(formatCatalog().formats).map(({ cat, list }) =>
    `**${cat}**\n\n${list.map(f => {
      const { name, full } = fmtLead(f);
      return `- **${name}**${full ? `: ${full}` : ''}. ${FMT_DIR_WORDS[f.dir]}. ${f.desc}`;
    }).join('\n')}`).join('\n\n');
}

/** /info/design-import.html: the import band opens the page it always linked to. */
function renderDesignImportPage(md: string, lang: Lang): string {
  return `${importBand(lang, { cta: false })}\n${mdToHtml(md)}`;
}

/** /info/formats.html: the three-zone table, dropped where the source asks for it. */
function renderFormatsPage(md: string, lang: Lang): string {
  const [before, after] = md.split(FORMATS_TABLE_MARK);
  const table = `${formatsSection(lang, { head: false })}\n${formatsReference(lang)}`;
  // The opening carries the landing's own sentence, then its proof. A page without the
  // marker (a translation from before the figure) renders as it did.
  const [opening, rest] = (before ?? md).split(FORMAT_LAST_MARK);
  const head = rest === undefined ? mdToHtml(opening ?? '') : `${mdToHtml(opening ?? '')}\n${formatLastFigure()}\n${mdToHtml(rest)}`;
  return `${head}\n${table}\n${after ? mdToHtml(after) : ''}`;
}

/** A deep link INTO THE APP (not the docs): `/#/tool/…`, carrying the reader's locale. */
function appHref(lang: Lang, hash: string): string {
  return lang === 'en' ? `/${hash}` : `/?lang=${lang}${hash}`;
}

/**
 * The FAQ, its own page since plans/177 (/info/start/faq.html): the same native
 * <details> accordion the landing used to inline, plus the deep-link opener.
 * NAMED function (not an inline arrow) so scripts/check-docs-nav.ts can recover
 * the page entry with a brace-free match.
 */
function renderFaqPage(_md: string, lang: Lang): string {
  const FAQ_CHEVRON = `<svg viewBox="0 0 24 24" ${SITE_ICON_S}><polyline points="9 6 15 12 9 18"/></svg>`;
  const FAQS = loadFaqs(lang);
  // Stable per-question ids built from the ENGLISH question (same rule as markdown
  // headings, prefixed `faq-`), so one #faq-… anchor points at the same item on
  // every locale page. An empty slug (non-Latin question) becomes its 1-based
  // position; a repeat gets a document-order suffix.
  const sources = faqSources(FAQS.length);
  const slugSeen = new Map<string, number>();
  const faqSlug = (q: string, i: number) => {
    const base =
      (sources[i] ?? q).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') ||
      String(i + 1);
    const n = (slugSeen.get(base) ?? 0) + 1;
    slugSeen.set(base, n);
    return `faq-${base}${n > 1 ? `-${n}` : ''}`;
  };
  const FAQ_JS = `<script>
(function(){
  function openFaq(){
    var id = decodeURIComponent(location.hash.slice(1));
    if(!id) return;
    var el = document.getElementById(id);
    if(el && el.tagName === 'DETAILS' && el.classList.contains('faq-item')){
      el.open = true;
      requestAnimationFrame(function(){ el.scrollIntoView({behavior:'smooth', block:'start'}); });
    }
  }
  openFaq();
  window.addEventListener('hashchange', openFaq);
})();
</script>`;
  return `<section class="faq-page" id="faq">
  <div class="faq-inner">
    <h1>${esc(t('Questions & answers'))}</h1>
    <p class="faq-lead">${esc(t('Answers to common questions about Lolly.'))}</p>
    <div class="faq-list">
      ${FAQS.map((f, i) => `<details class="doc-details faq-item" id="${faqSlug(f.q, i)}">
        <summary><span class="doc-details-title">${inline(f.q)}</span><span class="doc-details-chev" aria-hidden="true">${FAQ_CHEVRON}</span></summary>
        <div class="doc-details-body">${mdToHtml(f.a)}</div>
      </details>`).join('\n      ')}
    </div>
  </div>
</section>
${FAQ_JS}`;
}

// Tenet copy stays in markdown for search, translation and the downloadable source.
// The renderer gives each tenet its own visual section.
const TENET_ORDER = ['mantra', 'values', 'mission', 'why'] as const;
const VALUE_ART = ['form-0','form-1','form-2'];
const TENET_SAMPLES = [
  { id: 'print', label: 'Print', format: 'pdf', width: 480, height: 640 },
  { id: 'screen', label: 'Screen', format: 'png', width: 800, height: 450 },
  { id: 'motion', label: 'Motion', format: 'mp4', width: 800, height: 450 },
  { id: 'vector', label: 'Vector', format: 'svg', width: 480, height: 480 },
] as const;

function tenetSamples(lang: Lang): string {
  const radios = TENET_SAMPLES.map(s => `<input class="tn-sample-radio" type="radio" name="tenet-medium" id="tenet-${s.id}"${s.id === 'motion' ? ' checked' : ''}>`).join('');
  const tabs = TENET_SAMPLES.map(s => `<label for="tenet-${s.id}">${esc(t(s.label))}</label>`).join('');
  const panels = TENET_SAMPLES.map(s => {
    const art = resolveDocsArt('figures', `tenets-${s.id === 'motion' ? 'screen' : s.id}`, { dir: __dirname, lang });
    if (!art || !docCtx.credential(art.file, { assetSrc: art.src, art: true })) {
      throw new Error(`Missing signed tenets sample: ${s.id}`);
    }
    const file = `/info/figures/tenets-${s.id}.${s.format}`;
    const inputs = JSON.parse(readFileSync(resolve(__dirname, `figures/tenets-${s.id}.inputs.json`), 'utf8'));
    const params = new URLSearchParams(Object.entries(inputs).map(([key, value]) =>
      [key, typeof value === 'string' ? value : JSON.stringify(value)]));
    const edit = appHref(lang, `#/tool/design?${params}`);
    const media = s.id === 'motion'
      ? `<video src="${file}" poster="${esc(art.src)}" width="${s.width}" height="${s.height}" controls muted playsinline preload="metadata" aria-label="${esc(t('Animated ampersand made with Lolly Design'))}"></video>`
      : `<img src="${esc(art.src)}" width="${s.width}" height="${s.height}" alt="${esc(t('The same ampersand and colour palette, composed for {medium}.').replace('{medium}', t(s.label).toLowerCase()))}">`;
    return `<figure class="tn-sample-panel tn-sample--${s.id}" data-art="${esc(art.src)}">
      <div class="tn-sample-stage">${media}</div>
      <figcaption class="tn-sample-actions">
        <a href="${esc(edit)}">${esc(t('Edit in Design'))}</a>
        <a class="tn-credential" data-nosnippet href="/#/verify?src=${encodeURIComponent(file)}&check=1" aria-label="${esc(t('Content Credentials'))}: ${s.format.toUpperCase()}">${docIcon('imprint')}</a>
        <a href="${file}" download aria-label="${esc(t('Download'))} ${s.format.toUpperCase()}">${s.format.toUpperCase()} ${docIcon('download')}</a>
      </figcaption>
    </figure>`;
  }).join('');
  return `<fieldset class="tn-samples" aria-label="${esc(t('Choose a medium'))}">${radios}<div class="tn-sample-tabs">${tabs}</div><div class="tn-sample-panels">${panels}</div></fieldset>`;
}

function tenetIllustration(id: string, cls: string, width: number, height: number): string {
  const art = resolveDocsArt('figures', id, { dir: __dirname, lang: activeLang });
  if (!art) throw new Error(`Missing tenets illustration: ${id}`);
  const facts = docCtx.credential(art.file, { assetSrc: art.src, art: true });
  if (!facts) throw new Error(`Sign the tenets illustration before building: ${id}`);
  const verify = `/#/verify?src=${encodeURIComponent(art.src)}&check=1`;
  return `<div class="tn-art tn-art--${cls}" data-art="${esc(art.src)}">
    <img src="${esc(art.src)}" width="${width}" height="${height}" alt="" aria-hidden="true">
    <span class="tn-art-credentials" data-nosnippet>
      <a class="tn-credential" href="${verify}" aria-label="${esc(t('Content Credentials'))}: ${esc(facts.generator ?? 'Lolly Design')}">${docIcon('imprint')}<span>${esc(t('Content Credentials'))}</span></a>
      <a class="tn-art-download" href="${esc(art.src)}" download aria-label="${esc(t('Get the signed file'))}">${docIcon('download')}</a>
    </span>
  </div>`;
}
function renderTenetsPage(md: string, lang: Lang): string {
  const lines = md.split('\n');
  const parts: string[][] = [[]];
  let depth = 0;
  for (const line of lines) {
    const t = line.trim();
    if (t.startsWith(':::')) depth += t.length > 3 ? 1 : -1;
    if (depth === 0 && line.startsWith('## ')) parts.push([]);
    parts[parts.length - 1]!.push(line);
  }
  const head = parts.shift()!.join('\n');
  const headHtml = mdToHtml(head);
  const h1 = /<h1[^>]*>[\s\S]*?<\/h1>/.exec(headHtml)?.[0] ?? '';
  const gloss = /<p>([\s\S]*?)<\/p>/.exec(headHtml.replace(h1, ''))?.[1] ?? '';

  const hero = `<section class="tn-band tn-band--dark tn-hero"><div class="tn-inner tn-hero-grid">
  <div class="tn-hero-copy">
    <p class="tn-label">${esc(t('Vision'))}</p>
    ${h1.replace('<h1', '<h1 class="tn-vision"').replace('to all mediums</h1>', '<span class="tn-vision-end">to all mediums</span></h1>')}
    ${gloss ? `<p class="tn-gloss">${gloss}</p>` : ''}
  </div>
  ${tenetSamples(lang)}
</div></section>`;

  const bands = parts.slice(0, TENET_ORDER.length).map((block, i) => {
    const key = TENET_ORDER[i]!;
    let html = mdToHtml(block.join('\n'));
    html = html.replace(/<h2([^>]*)>/, '<h2 class="tn-label"$1>');
    if (key === 'values') {
      let col = 0;
      html = html.replace(/<div class="md-col"><h2([^>]*)>([\s\S]*?)<\/h2>/g, (_match, attrs, title) =>
        `<div class="md-col"><span class="tn-col-icon" aria-hidden="true"><img loading="lazy" alt="" src="/info/form-media/${VALUE_ART[col++]}.svg"></span><h3${attrs}>${title}</h3>`);
    } else if (key === 'mission') {
      html = html.replace(/<p>([\s\S]*?)<\/p>/, '<h3 class="tn-mission-line">$1</h3>');
    }
    const author = key === 'mission' ? `<p class="tn-author"><a href="/#/verify?src=${encodeURIComponent(localeHref('en', 'tenets'))}&check=1">Andy Fitzsimon ${docIcon('imprint')}</a></p>` : '';
    return `<section class="tn-band tn-${key}${key === 'mission' ? ' tn-band--dark' : ''}" id="tenet-${key}"><div class="tn-inner tn-prose">${html}${author}${key === 'mission' ? tenetIllustration('tenets-infinity', 'infinity', 660, 400) : ''}</div></section>`;
  });
  void lang;
  return [hero, ...bands].join('\n');
}

/** /info/start/make-something.html is one QR lesson (plan 277, decision D6): make,
 *  download, check and save a single file. The three worked scenes stay on the landing,
 *  where they help a reader choose; above a lesson they were a second, competing start. */
function renderMakeSomethingPage(md: string, _lang: Lang): string {
  return mdToHtml(md);
}

// ── The landing's copy is DATA: docs/site/*.json (plans/177 P4) ─────────────
// One file per beat - hero-chrome (the cycle + CTAs), covers, whatwhy, persona,
// behind - documented in docs/site/README.md. build.ts is the RENDERER only.
// Every copy string is read through localizeSiteJson, which looks it up in the
// site catalogue (t(), English-as-key, identity fallback) and leaves the keys in
// LANDING_I18N_SKIP alone: routes, slugs, file names, css classes, counter
// names, icon keys and code notes are never copy. scripts/translate.ts carries the SAME
// list (its site corpus walks these files with it) and
// tests/docs-landing-i18n.test.ts pins the two lists and the file list equal,
// so a key added on one side cannot be quietly missed on the other.
const LANDING_I18N_SKIP = ['href', 'slug', 'class', 'img', 'video', 'mascot', 'id', 'count', 'note', 'icon'];
function localizeSiteJson<T>(value: T, key = ''): T {
  if (typeof value === 'string') return (LANDING_I18N_SKIP.includes(key) ? value : t(value)) as T;
  if (Array.isArray(value)) return value.map((v) => localizeSiteJson(v, key)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = localizeSiteJson(v, k);
    return out as T;
  }
  return value;
}
/** A landing beat file, localised. English-only on disk by design: no locale
 *  twin lookup here (siteContentPath is the older twin mechanism the import and
 *  formats bands still use). */
function loadLandingJson<T>(name: string): T {
  return localizeSiteJson(JSON.parse(readFileSync(resolve(__dirname, 'site', name), 'utf8')) as T);
}

const formKeys = JSON.parse(readFileSync(resolve(__dirname, 'site/form.json'), 'utf8')) as FormCopy;
function hasFormCopy(): boolean {
  return activeLang === 'en' || !!activeCatalog[formKeys.brandLine];
}

interface HeroChrome {
  lead: string;
  /** The claim that completes "Lolly ..." as the hero's standing headline. A
   *  word between asterisks is one of the things saved and takes the accent.
   *  A locale with no translation of this string keeps the cycling claim as
   *  its headline until one arrives. */
  headline?: string;
  cycle: Array<{ word: string; slug: string }>;
  ctas: Array<{ href: string; label: string; class: string }>;
}
/** `hue`: the OKLCH hue the cover was posed in (scripts/build-covers.ts) - the
 *  fan opens on the cover nearest the reader's own accent (lib/covers-flow.ts). */
interface LandingCover { img: string; video?: string; hue?: number; name: string; promise: string; href: string; alt: string }
interface CoversJson { label: string; open: string; prev: string; next: string; pick: string; caption?: string; covers: LandingCover[] }
interface WhatWhyJson {
  what: { heading: string; body: string; library?: string; more: { label: string; slug: string } };
  stats: Array<{ count: string; label: string; slug: string }>;
  why: { heading: string; statement: string; receipts: Array<{ label: string; slug: string }>; more: { label: string; slug: string } };
}
interface Lane { tab: string; pitch: string; mascot?: string; links?: Array<{ label: string; slug?: string; href?: string; note?: string }>; cta?: { label: string; href: string }; doc: { label: string; slug: string } }
interface Door { id: string; name: string; sub: string; mascot: string; lanes: Lane[] }
interface PersonaJson { title: string; doors: Door[] }
interface BehindJson { eyebrow: string; sceptic: string; links: Array<{ label: string; slug: string }>; quiet: string }
interface WorkJson { eyebrow: string; heading: string; line: string; points: Array<{ icon: string; title: string; text: string }>; links: Array<{ label: string; href: string }> }

/** An app route (`#/tool/design`) goes through appHref (carries the reader's
 *  locale); anything else is a site path through localizeHref. */
const landingCtaHref = (lang: Lang, href: string): string => (href.startsWith('#') ? appHref(lang, href) : localizeHref(lang, href));

// ── Choose the format last (the proof on the formats page) ──────────────────────
// One Lolly Demo piece, five files Lolly made from it, each drawn by the program a
// recipient would open it in. scripts/build-format-last-art.ts makes the files, runs the
// readers and signs the panels; the panels and originals sit in docs/figures/ as
// formats-last-*. The formats page shows the panels with the reader that drew each one
// and the file it came from. The landing no longer carries a band of its own (Andy,
// 2026-11-14). Copy: docs/site/format-last.json.
interface FormatLastOutput { id: string; kind: string; format: string; alt: string; drawn: string }
interface FormatLastJson {
  heading: string; line: string; label: string; outputs: FormatLastOutput[];
  outLabel: string; out: string[]; inLabel: string; in: string[];
  more: { label: string; slug: string }; caption: string; download: string;
  /** A plain line on content sovereignty, with a link to the page that defines the term. */
  control?: { text: string; label: string; slug: string };
}
/** Each panel's file and the original it came from; sizes are read off the files. The
 *  two raster panels are raster because of what they show: a video frame is pixels, and
 *  Ghostscript's separation device draws each ink plate as pixels, as a press RIP does. */
const FORMAT_LAST_PANELS: Record<string, { art: string; source: string }> = {
  slide: { art: 'formats-last-slide.svg', source: 'formats-last.pptx' },
  page: { art: 'formats-last-page.svg', source: 'formats-last.docx' },
  svg: { art: 'formats-last-svg.svg', source: 'formats-last-svg.svg' },
  video: { art: 'formats-last-video.webp', source: 'formats-last.mp4' },
  print: { art: 'formats-last-print.webp', source: 'formats-last-print.pdf' },
};
/** The originals the formats page offers beside its panels; build() copies them. */
const FORMAT_LAST_FILES = ['formats-last.pptx', 'formats-last.docx', 'formats-last.mp4', 'formats-last-print.pdf', 'formats-last-video.webp', 'formats-last-print.webp'];

function formatLastSize(id: string): { art: string; source: string; w: number; h: number } {
  const p = FORMAT_LAST_PANELS[id];
  if (!p) throw new Error(`docs/site/format-last.json: no panel for output "${id}" (one of ${Object.keys(FORMAT_LAST_PANELS).join(', ')})`);
  const size = shotSize(p.art, resolve(__dirname, 'figures', p.art));
  if (!size) throw new Error(`docs/figures/${p.art} is missing: run node scripts/build-format-last-art.ts`);
  return { ...p, ...size };
}
function formatLastPanel(o: FormatLastOutput): string {
  const p = formatLastSize(o.id);
  return `<img src="/info/figures/${p.art}" width="${p.w}" height="${p.h}" alt="${esc(o.alt)}" loading="lazy" decoding="async">`;
}

/** The formats page's proof: the same panels, each with the reader that drew it, its
 *  credential and the original file. */
function formatLastFigure(): string {
  const fl = loadLandingJson<FormatLastJson>('format-last.json');
  const panels = fl.outputs.map((o) => {
    const p = formatLastSize(o.id);
    const src = `/info/figures/${p.art}`;
    const cred = shotCredential(p.art, 'shot-cred--figure', { path: resolve(__dirname, 'figures', p.art), src, art: true });
    const ext = p.source.slice(p.source.lastIndexOf('.') + 1).toUpperCase();
    return `<figure class="fl-panel fl-panel--${esc(o.id)}">
      <div class="fl-panel-art">${formatLastPanel(o)}${cred}</div>
      <figcaption><b>${esc(o.kind)}</b> <span>${esc(o.drawn)}</span>
        <a class="fl-panel-file" href="/info/figures/${esc(p.source)}" download aria-label="${esc(fl.download)} ${esc(ext)}">${esc(ext)} ${docIcon('download')}</a></figcaption>
    </figure>`;
  }).join('\n    ');
  return `<div class="fl-figure" id="format-last-figure">
  <div class="fl-panels">
    ${panels}
  </div>
  <p class="fl-figure-caption" dir="auto">${esc(fl.caption)}</p>
</div>`;
}

/**
 * The Cover Flow motion: shells/web/src/lib/covers-flow.ts, bundled ONCE per
 * build into the landing's inline covers script. It is the very module the
 * in-app reader imports for #/docs/index (lib/docs-landing.ts), so the two
 * surfaces cannot drift - the earlier hand-kept twin (COVERS_JS here plus a
 * TypeScript copy there) is gone. esbuild is already vite's bundler.
 */
/**
 * "AI Instructions" under the hero's calls to action: one pill for the text a person
 * pastes into an agent so it can use Lolly (the open MCP server, the CLI, the skill).
 * A click on the pill copies the text; the icons to its right copy, view and download
 * it, each with a tip. The text rides on the pill as an attribute, from the same builder
 * that writes /info/agent-instructions.md, which the download icon links to when
 * scripts are off.
 */
function heroAgentHtml(): string {
  const text = buildAgentInstructions({
    url: SITE_URL,
    mcpDoc: `${SITE_URL}/info/${pathSlug('mcp')}.md`,
    cliDoc: `${SITE_URL}/info/${pathSlug('cli')}.md`,
  });
  const label = t('AI Instructions');
  const tip = (words: string): string => `data-tip="${escAttr(words)}" aria-label="${escAttr(words)}"`;
  return `<div class="hero-agent">
      <div class="agent-pill" data-agent-pill data-agent-text="${escAttr(text)}" data-copied="${escAttr(t('Copied to clipboard'))}" data-failed="${escAttr(t('Copy did not work'))}" data-title="${escAttr(label)}" data-close="${escAttr(t('Close'))}" data-close-icon="${escAttr(appIcon('close'))}" data-filename="lolly-ai-instructions.md">
        <button type="button" class="agent-pill-main" aria-label="${escAttr(t('Copy the AI instructions'))}"><span class="agent-copy-label">${esc(label)}</span></button>
        <span class="agent-pill-icons">
          <button type="button" class="agent-pill-icon" data-agent-action="copy" ${tip(t('Copy'))}>${appIcon('duplicate')}</button>
          <button type="button" class="agent-pill-icon" data-agent-action="view" aria-haspopup="dialog" ${tip(t('View'))}>${appIcon('eye')}</button>
          <a class="agent-pill-icon" data-agent-action="download" href="/info/${AGENT_FILES.instructions}" download="lolly-ai-instructions.md" ${tip(t('Download'))}>${appIcon('download')}</a>
        </span>
        <span class="agent-copy-status sr-only" aria-live="polite"></span>
      </div>
    </div>`;
}

/** The pill's behaviour: shells/web/src/lib/agent-copy.ts, the module the in-app
 *  reader calls on the landing it adopts, bundled once here. */
let _agentCopyJs: string | null = null;
function agentCopyScript(): string {
  if (_agentCopyJs === null) {
    const out = buildSync({
      entryPoints: [resolve(repoRoot, 'shells/web/src/lib/agent-copy.ts')],
      bundle: true, write: false, format: 'iife', globalName: 'LollyAgentCopy',
      minify: true, platform: 'browser', target: 'es2019', logLevel: 'silent',
    });
    _agentCopyJs = out.outputFiles[0]!.text.trim();
  }
  return `<script>\n${_agentCopyJs}\nLollyAgentCopy.wireAgentCopy(document);\n</script>`;
}

/**
 * The reading enhancer (plan 277): Copy on code blocks, its feedback, and opening a
 * closed disclosure that a #link points into. shells/web/src/lib/docs-enhance.ts is the
 * module the in-app reader imports; bundled once here, like the Cover Flow, so the two
 * readers run the same code. Its words come from the page (readingAttr), in the page's
 * language, and it writes with the browser's clipboard only, refusing when that is
 * absent rather than pretending a copy happened.
 */
let _readingJs: string | null = null;
function readingScript(): string {
  if (_readingJs === null) {
    const out = buildSync({
      entryPoints: [resolve(repoRoot, 'shells/web/src/lib/docs-enhance.ts')],
      bundle: true, write: false, format: 'iife', globalName: 'LollyDocsReading',
      minify: true, platform: 'browser', target: 'es2019', logLevel: 'silent',
    });
    _readingJs = out.outputFiles[0]!.text.trim();
  }
  return `<script>\n${_readingJs}\n(function(){var root=document.querySelector('.docs-content');if(!root)return;`
    + `var l={};try{l=JSON.parse(root.getAttribute('data-reading')||'{}')}catch(e){}`
    + `LollyDocsReading.enhanceDocsReading(root,{openOnHash:true,copyIcon:l.icon||'',`
    + `writeText:function(s){return navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(s):Promise.reject(new Error('unavailable'))},`
    + `labels:{copy:l.copy||'Copy',copied:l.copied||'Copied to clipboard',copyFailed:l.copyFailed||'Copy did not work',`
    + `help:l.help||'',select:l.select||'Select text',selected:l.selected||'',`
    + `copyNamed:function(x){return (l.copyNamed||'Copy {label}').replace('{label}',x)}}});})();\n</script>`;
}

/**
 * The pathways strip on a phone (plan 277 step 3c): shells/web/src/lib/docs-strip.ts, the
 * module the in-app reader calls on the strip it adopts, bundled once here so the two
 * readers fade the same edges and bring the current tab into view the same way.
 */
let _stripJs: string | null = null;
function stripScript(): string {
  if (_stripJs === null) {
    const out = buildSync({
      entryPoints: [resolve(repoRoot, 'shells/web/src/lib/docs-strip.ts')],
      bundle: true, write: false, format: 'iife', globalName: 'LollyDocsStrip',
      minify: true, platform: 'browser', target: 'es2019', logLevel: 'silent',
    });
    _stripJs = out.outputFiles[0]!.text.trim();
  }
  return `<script>\n${_stripJs}\n(function(){document.querySelectorAll('nav.docs-pathways').forEach(function(s){LollyDocsStrip.enhancePathwaysStrip(s);});`
    + `var rail=document.querySelector('aside.docs-sidebar');if(rail)LollyDocsStrip.revealCurrentPage(rail);})();\n</script>`;
}

/**
 * The page's contents (rail and floating button): shells/web/src/lib/docs-contents.ts, the
 * module the in-app reader imports, bundled once here so both readers mark the section
 * being read and open and close the panel the same way. No `jump`: on /info every row is
 * an ordinary #id link and the browser does the move (and the site's reduced-motion-aware
 * scroll-behavior with it). The reading line sits under the fixed bar.
 */
/**
 * The docs search ranking (plan 354 D4): shells/web/src/lib/search/docs-rank.ts, the module
 * the app's spotlight ranks docs with, bundled once here so both searches read the one
 * index the same way and put a page ahead of its sections. DOCS_SEARCH_SCRIPT calls the bundle.
 */
let _rankJs: string | null = null;
function docsRankScript(): string {
  if (_rankJs === null) {
    const out = buildSync({
      entryPoints: [resolve(repoRoot, 'shells/web/src/lib/search/docs-rank.ts')],
      bundle: true, write: false, format: 'iife', globalName: 'LollyDocsRank',
      minify: true, platform: 'browser', target: 'es2019', logLevel: 'silent',
    });
    _rankJs = out.outputFiles[0]!.text.trim();
  }
  return `<script>\n${_rankJs}\n</script>`;
}

let _contentsJs: string | null = null;
function contentsScript(): string {
  if (_contentsJs === null) {
    const out = buildSync({
      entryPoints: [resolve(repoRoot, 'shells/web/src/lib/docs-contents.ts')],
      bundle: true, write: false, format: 'iife', globalName: 'LollyDocsContents',
      minify: true, platform: 'browser', target: 'es2019', logLevel: 'silent',
    });
    _contentsJs = out.outputFiles[0]!.text.trim();
  }
  return `<script>\n${_contentsJs}\n(function(){var a=document.querySelector('main.docs-content');if(!a)return;`
    + `var bar=document.querySelector('.site-bar');`
    + `LollyDocsContents.enhanceDocsContents({article:a,root:document,readingLine:function(){return (bar?bar.getBoundingClientRect().bottom:0)+Math.round(innerHeight*0.2);}});})();\n</script>`;
}

/** The enhancer's words for this page, in its language, as one attribute on the article.
 *  Only pages with a copyable block carry it; attributes never reach the page text that
 *  search and the model index read. */
function readingAttr(content: string): string {
  if (!hasCopyBlock(content)) return '';
  const words = {
    copy: t('Copy'), copied: t('Copied to clipboard'), copyFailed: t('Copy did not work'),
    help: t('Select the text, then use your device’s copy command.'), select: t('Select text'),
    selected: t('Text selected. Use your device’s copy command.'), copyNamed: t('Copy {label}'),
    icon: docIcon('adm-clipboard'),
  };
  return ` data-reading="${escAttr(JSON.stringify(words))}"`;
}

/**
 * The picture viewer (lib/docs-lightbox.ts): a screenshot, diagram or figure opens full
 * screen to zoom into. The in-app reader imports the same module; bundled once here, like
 * the reading enhancer. Its words come from the page (lightboxAttr), in the page's
 * language. Back closes it through one same-address history entry (sameEntryBack), which
 * moves no anchor and fires no hashchange.
 */
let _lightboxJs: string | null = null;
function lightboxScript(): string {
  if (_lightboxJs === null) {
    const out = buildSync({
      entryPoints: [resolve(repoRoot, 'shells/web/src/lib/docs-lightbox.ts')],
      bundle: true, write: false, format: 'iife', globalName: 'LollyDocsLightbox',
      minify: true, platform: 'browser', target: 'es2019', logLevel: 'silent',
    });
    _lightboxJs = out.outputFiles[0]!.text.trim();
  }
  // The glyphs come from the app's own registry at build time, once for every page.
  const icons = JSON.stringify(lightboxIcons((name) => appIcon(name))).replace(/</g, '\\u003c');
  return `<script>\n${_lightboxJs}\n(function(){var root=document.querySelector('main.docs-content');if(!root)return;`
    + `var l=null;try{l=JSON.parse(root.getAttribute('data-lightbox')||'null')}catch(e){}if(!l)return;`
    + `var lang=document.documentElement.lang||undefined;function num(n){try{return Number(n).toLocaleString(lang)}catch(e){return String(n)}}`
    + `function fill(s,k,v){return String(s).split(k).join(v)}`
    + `LollyDocsLightbox.enhanceDocsLightbox(root,{back:LollyDocsLightbox.sameEntryBack(window),icons:${icons},labels:{`
    + `enlarge:function(a){return a?fill(l.enlarge||'Enlarge: {alt}','{alt}',a):(l.enlargeBare||'Enlarge picture')},`
    + `viewer:l.viewer||'Picture viewer',close:l.close||'Close',zoomIn:l.zoomIn||'Zoom in',zoomOut:l.zoomOut||'Zoom out',`
    + `fit:l.fit||'Fit to screen',previous:l.previous||'Previous picture',next:l.next||'Next picture',`
    + `position:function(n,t){return fill(fill(l.position||'{n} of {total}','{n}',num(n)),'{total}',num(t))}}});})();\n</script>`;
}

/** The viewer's words for this page, in its language, as one attribute on the article.
 *  Only pages with a picture the viewer opens carry the attribute. */
function lightboxAttr(content: string): string {
  if (!/class="(?:shot|docs-diagram)[" ]|class="(?:showcase|docs-figure|asset-cred)"/.test(content)) return '';
  const words = {
    enlarge: t('Enlarge: {alt}'), enlargeBare: t('Enlarge picture'), viewer: t('Picture viewer'),
    close: t('Close'), zoomIn: t('Zoom in'), zoomOut: t('Zoom out'), fit: t('Fit to screen'),
    previous: t('Previous picture'), next: t('Next picture'), position: t('{n} of {total}'),
  };
  return ` data-lightbox="${escAttr(JSON.stringify(words))}"`;
}

let _coversJs: string | null = null;
function coversScript(): string {
  if (_coversJs === null) {
    const out = buildSync({
      entryPoints: [resolve(repoRoot, 'shells/web/src/lib/covers-flow.ts')],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: 'LollyCoverFlow',
      minify: true,
      platform: 'browser',
      target: 'es2019',
      logLevel: 'silent',
    });
    _coversJs = out.outputFiles[0]!.text.trim();
  }
  return `<script>\n${_coversJs}\nLollyCoverFlow.mountCoverFlow(document);\n</script>`;
}

interface Integration { key: string; name: string; open: boolean }

/**
 * The rows of docs/integrations.md that carry a mark, in the page's own order. The page
 * is the one list of what Lolly works with, so the wall never promises more than the page.
 */
function integrationMarks(): Integration[] {
  const page = readFileSync(resolve(__dirname, 'integrations.md'), 'utf8');
  const [, open = '', other = ''] = page.split(/^## (?:Open source|Other apps and services)$/m);
  const rows = (part: string, isOpen: boolean): Integration[] =>
    [...part.matchAll(/^\| <!--l:([a-z0-9-]+)-->\[([^\]]+)\]/gm)].map(([, key, name]) => ({ key: key!, name: name!, open: isOpen }));
  return [...rows(open, true), ...rows(other, false)];
}

/**
 * The integrations wall: every mark in one colour, open source first and larger. Plain
 * markup with no script, so /info/ and the script-stripped #/info are the same. Each
 * mark opens the Integrations page, where every row links its own guide.
 */
function integrationsBand(lang: Lang): string {
  const all = integrationMarks();
  const page = localeHref(lang, 'integrations');
  const wall = (open: boolean): string => `<ul class="int-wall${open ? ' int-wall--open' : ''}" role="list">
      ${all.filter((one) => one.open === open).map((one) => `<li><a href="${esc(page)}#${open ? 'open-source' : 'other-apps-and-services'}"><span class="int-mark" aria-hidden="true">${DOC_LOGOS[one.key] ?? ''}</span><span class="int-name">${esc(one.name)}</span></a></li>`).join('\n      ')}
    </ul>`;
  return `<section class="integrations-section" id="integrations">
  <div class="integrations-inner reveal">
    <h2 class="int-heading">${esc(t('Open source at heart. Friends with everyone.'))}</h2>
    ${wall(true)}
    ${wall(false)}
    <p class="int-more"><a href="${esc(page)}">${esc(t('All integrations'))} <span aria-hidden="true">→</span></a></p>
  </div>
</section>`;
}

/**
 * The lolly.work band (Andy, 2026-09-02): one small beat for the organisation that
 * wants the same tools with governance around them - the control plane that lives
 * in the public lolly-work repository and the hosted sandbox at lolly.work. Copy:
 * docs/site/work.json; the two links are external, so they open in a new tab.
 * Product-level only: what it does, where the code is, where to try it.
 *
 * One line and three short points (Andy, 2026-11-14: "easy to read, simple to look
 * at"): sign-in and roles, a locked brand, audit and approvals, each led by a
 * two-tone Etiquette icon that takes the reader's theme (docs-components.css).
 */
function workBand(lang: Lang): string {
  const w = loadLandingJson<WorkJson>('work.json');
  // Source order is the reading order: the copy, the points, then the two links. The
  // stylesheet lifts the links beside the copy on a wide screen.
  return `<section class="work-section" id="work">
  <div class="work-inner reveal">
    <div class="work-copy">
      ${crumbsHtml([{ label: w.eyebrow, href: localeHref(lang, 'organisation') }], 'work-crumbs')}
      <h2 class="work-heading">${esc(w.heading)}</h2>
      <p class="work-line">${esc(w.line)}</p>
    </div>
    <ul class="work-points">
      ${w.points.map((p) => `<li class="work-point"><span class="work-point-ic">${docIcon(p.icon)}</span><span class="work-point-copy"><b>${esc(p.title)}</b> <span>${esc(p.text)}</span></span></li>`).join('\n      ')}
    </ul>
    <div class="work-links">
      ${w.links.map((l, i) => `<a class="${i === 0 ? 'hero-btn btn-primary btn-compact' : 'work-link'}" href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join('\n      ')}
    </div>
  </div>
</section>`;
}

/**
 * Block 5 - who is behind this, and why. The progressive-disclosure turn, and the
 * only block on the page where "we" is the subject. Origin and stewardship only:
 * no roadmap, no commitments, no product copy. Copy: docs/site/behind.json.
 *
 * The sceptic paragraph has three homes (behind.json, docs/faq.md, docs/trust.md)
 * and one wording; tests/docs-claims.test.ts pins the three byte-identical. It
 * stands alone since 2026-09-02 (Andy: "shorten the Who is behind this section") -
 * the SUSE assurance paragraph that used to sit beside it lives on trust.md and the
 * operators' Security lane. Public facts only, never headcounts.
 */
function whoIsBehindBlock(lang: Lang): string {
  const b = loadLandingJson<BehindJson>('behind.json');
  return `<section class="behind-section" id="behind">
  <div class="behind-inner reveal">
    <p class="behind-para behind-para--solo">${inline(b.sceptic)}</p>
    <div class="behind-foot">
      ${FOUNDED_BY}
      <div class="behind-links">
        ${b.links.map((l) => `<a href="${esc(localeHref(lang, l.slug))}">${esc(l.label)}</a>`).join('\n        <span class="behind-dot" aria-hidden="true">·</span>\n        ')}
      </div>
    </div>
    <p class="behind-quiet">${esc(b.quiet)}</p>
  </div>
</section>`;
}

// ── The landing (plans/177: five beats, top to bottom) ───────────────────────
// 1 hero ("Lolly is …" cycling its claims) · 2 covers (the studios in the
// app's own Cover Flow gesture) · 3 what/why (the counts; the offline
// statement's one home) · 4 the persona device (people doors + side tabs, CSS-only
// radios so the in-app reader rehosts it working, scripts stripped), then the Lolly
// Work band and the download rail (plan 341) · 5 who is behind this. Everything the previous landing carried beyond these lives on
// the docs page the plan's disposition table names. The copy is docs/site/*.json;
// only the hero's tagline and one-liner come from site.md.
function buildLandingContent(md: string, lang: Lang) {
  // Older site catalogues can still carry only the translated cycling hero.
  // Every shipped language has Form copy, verified in docs-landing-fragment.
  if (hasFormCopy()) {
    return formLanding(readFileSync(resolve(__dirname, 'integrations.md'), 'utf8'),
      slug => localeHref(lang, slug), LANG_META[lang], appHref(lang, ''), loadLandingJson<FormCopy>('form.json'), loadLandingJson<ProductionCopy>('production.json'), langButton(),
      id => EXAMPLE_LINKS.get(id)?.href ?? null);
  }

  const rawSections = md.split(/\n---\n/);
  const heroSection = rawSections[0]!;
  // The hero tag + one-liner: site.md section[0]'s non-heading lines. A locale
  // twin not yet re-translated still carries its old multi-line subtitle; the
  // extra lines simply render as further subtitle rows until the wave.
  const heroLines = heroSection.split('\n')
    .filter(l => l.trim() && !l.startsWith('#'))
    .map(l => esc(l.trim()));

  const hero = loadLandingJson<HeroChrome>('hero-chrome.json');
  if (hero.cycle.length < 2) throw new Error('docs/site/hero-chrome.json: the hero cycle needs at least two words');
  const cycleData = hero.cycle.map(c => ({ w: c.word, h: localeHref(lang, c.slug) }));
  const headlineKey = (JSON.parse(readFileSync(resolve(__dirname, 'site', 'hero-chrome.json'), 'utf8')) as HeroChrome).headline;
  const headline = headlineKey && t(headlineKey) !== headlineKey ? t(headlineKey) : '';
  const headlineHtml = esc(headline).replace(/\*([^*]+)\*/g, '<span class="hero-key">$1</span>');
  const cycleHtml = `<a id="heroCycle" class="cycle-word" data-cycle="${esc(JSON.stringify(cycleData)).replace(/"/g, '&quot;')}" href="${esc(localeHref(lang, hero.cycle[0]!.slug))}"><span>${esc(hero.cycle[0]!.word)}</span></a>
      <span class="sr-only">${esc(hero.cycle.slice(1).map(c => c.word).join(', '))}</span>`;

  const HERO_CYCLE_JS = `<script>
(function(){
  var a=document.getElementById('heroCycle');if(!a)return;
  var data;try{data=JSON.parse(a.getAttribute('data-cycle'))}catch(e){return}
  if(!data||data.length<2)return;
  // Reduced motion, from the OS or from the app's switch on <html>: the first word stands.
  // Asked again on every beat, so asking for less motion mid-cycle stops it where it is.
  function still(){return document.documentElement.dataset.a11yMotion==='reduce'||matchMedia('(prefers-reduced-motion: reduce)').matches;}
  if(still())return;
  var word=a.querySelector('span')||a,i=0,hold=0;
  function set(n){
    i=(n+data.length)%data.length;
    a.classList.add('is-swapping');
    setTimeout(function(){word.textContent=data[i].w;a.setAttribute('href',data[i].h);a.classList.remove('is-swapping');},240);
  }
  // Hovering or focusing the word holds the cycle so it stays clickable.
  a.addEventListener('mouseenter',function(){hold=Math.max(hold,Date.now()+6000);});
  a.addEventListener('focus',function(){hold=Math.max(hold,Date.now()+6000);});
  setInterval(function(){if(Date.now()>hold&&!document.hidden&&!still())set(i+1);},2800);
})();
</script>`;

  // ── beat 1: hero ───────────────────────────────────────────────────────────
  // The call to action into the app wears the app's arrow, the same words and glyph as
  // the bar's Launch App, so the landing shows one Launch App however it is reached.
  const heroHtml = `<section class="hero">
  <div class="hero-inner">
  <div class="hero-heading">
    <div class="hero-logo-slot"><div class="hero-logo-mark"><a href="${esc(localizeHref(lang, '/'))}" class="hero-logo-link" aria-label="Open Lolly - browse all tools"><img src="/info/icon.svg" alt="Lolly" class="hero-logo"><img src="/icons/hero-still.png" alt="" aria-hidden="true" class="hero-logo-still"></a></div>${HERO_VERIFY(lang)}</div>
  </div>
  <div class="hero-details">
    <p class="hero-blend-tag">${esc(t('MPL-2.0 · Open source'))}</p>
    ${headline
      ? `<h1 class="hero-statement hero-statement--claim"><span class="cycle-lead">${esc(hero.lead)}</span> <span class="hero-claim">${headlineHtml}</span></h1>`
      : `<h1 class="hero-statement hero-statement--cycle"><span class="cycle-lead">${esc(hero.lead)}</span>
      ${cycleHtml}</h1>`}
    <p class="subtitle">${heroLines.join('<br>')}</p>
    <div class="hero-cta">
      ${hero.ctas.map(c => `<a href="${esc(localizeHref(lang, c.href))}" class="${esc(c.class)}">${esc(c.label)}${c.href === '/' ? docIcon('chrome-arrow') : ''}</a>`).join('\n      ')}
    </div>
    ${heroAgentHtml()}
  </div>
  </div>
</section>`;

  // ── beat 2: the covers ─────────────────────────────────────────────────────
  // Ten studios in the app's own Cover Flow. Day-one images are committed docs
  // shots (/info/shots/); a cover with `video` becomes a muted loop (WebM or
  // MP4) with `img` as its poster - the posed covers drop files in and edit JSON.
  // The base layout is a scroll-snap filmstrip that swipes natively (and works
  // with scripts stripped); coversScript() upgrades it to the 3-D fan from
  // 720px up. `href` is an app route (appHref carries the reader's locale).
  const cv = loadLandingJson<CoversJson>('covers.json');
  const coverMedia = (c: LandingCover): string => c.video
    ? `<video src="/info/shots/${esc(c.video)}" poster="/info/shots/${esc(c.img)}" autoplay muted loop playsinline preload="metadata" aria-label="${esc(c.alt)}"></video>`
    : `<img src="/info/shots/${esc(c.img)}" alt="${esc(c.alt)}" loading="lazy" decoding="async">`;
  // No heading row above the fan (Andy, 2026-09-02: "remove this row of text,
  // it's not needed"). One muted caption line sits under the dots instead (plan 341,
  // Andy 2026-11-01): a first-time reader saw many different-looking products, and
  // the line says they are one app, at work and in the files it makes, in a different
  // colourway from card to card. It is outside the carousel region, so it shows in
  // the scriptless filmstrip too.
  const coversHtml = `<section class="covers-section" id="covers">
  <div class="covers-inner">
    <div class="covers" id="coversRoot" role="region" aria-roledescription="carousel" aria-label="${esc(cv.label)}" tabindex="0">
      <div class="covers-strip" id="coversStrip" data-backdrop-front>
        ${cv.covers.map((c, i) => `<a class="cover-card${i === 0 ? ' is-cur' : ''}" data-i="${i}"${typeof c.hue === 'number' ? ` data-hue="${c.hue}"` : ''} href="${esc(appHref(lang, c.href))}">
          ${coverMedia(c)}
          <span class="cover-cap"><b>${esc(c.name)}</b><i>${esc(c.promise)}</i></span>
        </a>`).join('\n        ')}
      </div>
      <a class="covers-open-btn" id="coversOpen" data-tpl="${esc(cv.open)}" href="#"><span></span> <span aria-hidden="true">→</span></a>
      <div class="covers-nav" hidden>
        <button type="button" class="covers-btn" data-covers="prev" aria-label="${esc(cv.prev)}">‹</button>
        <div class="covers-dots" role="tablist" aria-label="${esc(cv.pick)}"></div>
        <button type="button" class="covers-btn" data-covers="next" aria-label="${esc(cv.next)}">›</button>
      </div>
    </div>
    ${cv.caption ? `<p class="covers-caption">${esc(cv.caption)}</p>` : ''}
  </div>
</section>`;

  // ── beat 3: what / why ─────────────────────────────────────────────────────
  // The Why column is the home of the offline claim (plans/177 moved it here
  // from the retired standalone block; still said once) - the short form, Andy
  // 2026-09-02; the full statement lives on docs/trust.md verbatim. The counts
  // are LIVE: whatwhy.json names a counter, never a number.
  const ww = loadLandingJson<WhatWhyJson>('whatwhy.json');
  const counts = formatCounts();
  const LIVE_COUNTS: Record<string, number> = { tools: TOOL_COUNT, formatsOut: counts.out, formatsIn: counts.in, languages: LANGS.length };
  const stats = ww.stats.map((s) => {
    const n = LIVE_COUNTS[s.count];
    if (n === undefined) throw new Error(`docs/site/whatwhy.json: unknown live counter "${s.count}" (one of ${Object.keys(LIVE_COUNTS).join(', ')})`);
    return { n: String(n), label: s.label, slug: s.slug };
  });
  const whatWhyHtml = `<section class="whatwhy-section" id="why">
  <div class="whatwhy-inner">
    <div class="whatwhy-col reveal">
      <h2 class="whatwhy-big">${esc(ww.what.heading)}</h2>
      <p class="whatwhy-body">${esc(ww.what.body)}</p>
      ${ww.what.library ? `<p class="whatwhy-body">${esc(ww.what.library)}</p>` : ''}
      <div class="ww-flow" aria-hidden="true">
        <div class="ww-node ww-node--in">
          <span class="ww-kicker">${esc(t('Inputs'))}</span>
          <div class="ww-chips"><span>${esc(t('Text'))}</span><span>${esc(t('Media'))}</span><span>${esc(t('Data'))}</span></div>
        </div>
        <span class="ww-wire"><svg viewBox="0 0 28 12" fill="none"><path d="M1 6h24m-4-4 4 4-4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
        <div class="ww-node ww-node--rule">
          <span class="ww-kicker">${esc(t('Brand rules'))}</span>
          <div class="ww-swatches"><i class="ww-sw1"></i><i class="ww-sw2"></i><i class="ww-sw3"></i></div>
        </div>
        <span class="ww-wire"><svg viewBox="0 0 28 12" fill="none"><path d="M1 6h24m-4-4 4 4-4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
        <div class="ww-node ww-node--out">
          <span class="ww-kicker">${esc(t('Outputs'))}</span>
          <div class="ww-chips ww-chips--out"><span>.SVG</span><span>.PDF</span><span>.PNG</span><span>.MP4</span></div>
        </div>
      </div>
      <div class="whatwhy-stats">
        ${stats.map(s => `<a class="whatwhy-stat" href="${esc(localeHref(lang, s.slug))}"><b>${esc(s.n)}</b><span>${esc(s.label)}</span></a>`).join('\n        ')}
      </div>
      <a class="whatwhy-more" href="${esc(localeHref(lang, ww.what.more.slug))}">${esc(ww.what.more.label)} <span aria-hidden="true">→</span></a>
    </div>
    <div class="whatwhy-col reveal reveal-2">
      <h2 class="whatwhy-big">${esc(ww.why.heading)}</h2>
      <p class="whatwhy-maxim">${inline(ww.why.statement)}</p>

      <div class="whatwhy-receipts">
        ${ww.why.receipts.map((r) => `<a href="${esc(localeHref(lang, r.slug))}">${esc(r.label)}</a>`).join('\n        <span class="sovereign-dot" aria-hidden="true">·</span>\n        ')}
      </div>
      <a class="whatwhy-more" href="${esc(localeHref(lang, ww.why.more.slug))}">${esc(ww.why.more.label)} <span aria-hidden="true">→</span></a>
    </div>
  </div>
</section>`;

  // ── beat 4: the persona device ─────────────────────────────────────────────
  // Top tabs, one per kind of PERSON (plan 341, Andy 2026-11-01: Just you; A small
  // team or club; Clients and partners; Classes, events and the public; Developers
  // and agents; An organisation). The six documentation pathways keep their home in
  // the strip above the What column, so the strip and the doors do different jobs.
  // SIDE TABS hold the jobs each person comes with (Andy, 2026-09-02: detail
  // without leaving the door). CSS-ONLY,
  // the audience-strip precedent: hidden radios + labels + nth-matched pairing
  // rules in docs-landing.css, so the in-app reader (which strips scripts)
  // rehosts a fully working device. Keyboard is the native radio group. Each
  // pane's primary call to action jumps into the APP; the docs page is the
  // compromise (plans/177 CTA policy - the URLs are pinned in docs-claims).
  // Each door tab wears the mascot persona.json names. A lane with `mascot` (the
  // magpie guards Trust) shows it figure-sized beside its pane's copy, at the
  // inline end, through the same credentialed wrapper as the import band's
  // kookaburra - not on the side tab, where a 24px glyph read as an icon (Andy,
  // 2026-09-02). It is emitted BEFORE the copy so the phone stylesheet can float
  // it and wrap the copy around it; desktop `order` moves it to the end of the
  // row. Drop a credentialed .webp into shells/web/public/info/mascots/ and
  // name it in persona.json.
  const persona = loadLandingJson<PersonaJson>('persona.json');
  const lanePane = (l: Lane): string => `<div class="lane-pane">
    ${l.mascot ? credentialedMascot(`/info/mascots/${esc(l.mascot)}.webp`, 'lane-mascot') : ''}
    <div class="lane-copy">
      <h3>${esc(l.tab)}</h3>
      <p class="lane-pitch">${esc(l.pitch)}</p>
      ${l.links ? `<ul class="lane-links">${l.links.map(k => `<li><a href="${esc(k.href ? landingCtaHref(lang, k.href) : localeHref(lang, k.slug ?? 'index'))}"><span>${esc(k.label)}</span>${k.note ? `<code>${esc(k.note)}</code>` : ''}</a></li>`).join('')}</ul>` : ''}
      <div class="lane-cta">
        ${l.cta ? `<a class="hero-btn btn-primary btn-compact" href="${esc(landingCtaHref(lang, l.cta.href))}">${esc(l.cta.label)}</a>` : ''}
        <a class="lane-doc" href="${esc(localeHref(lang, l.doc.slug))}">${esc(l.doc.label)} <span aria-hidden="true">→</span></a>
      </div>
    </div>
  </div>`;
  const doorPane = (d: Door): string => `<div class="persona-pane" data-door="${esc(d.id)}">
    ${d.lanes.map((l, i) => `<input class="lane-radio" type="radio" name="lane-${esc(d.id)}" id="lane-${esc(d.id)}-${i}"${i === 0 ? ' checked' : ''} aria-label="${esc(l.tab)}">`).join('\n    ')}
    <div class="lane-cols">
      <div class="lane-tabs">
        ${d.lanes.map((l, i) => `<label class="lane-tab" for="lane-${esc(d.id)}-${i}"><span>${esc(l.tab)}</span></label>`).join('\n        ')}
      </div>
      <div class="lane-panes">
        ${d.lanes.map(lanePane).join('\n        ')}
      </div>
    </div>
  </div>`;
  const personaHtml = `<section class="persona-section" id="who">
  <div class="persona-inner">
    <h2 class="persona-title reveal">${esc(persona.title)}</h2>
    ${persona.doors.map((d, i) => `<input class="persona-radio" type="radio" name="persona-door" id="door-${esc(d.id)}"${i === 0 ? ' checked' : ''} aria-label="${esc(d.name)}">`).join('\n    ')}
    <div class="persona-tabs">
      ${persona.doors.map((d) => `<label class="persona-tab" for="door-${esc(d.id)}"><span class="persona-name">${esc(d.name)}</span><span class="persona-sub">${esc(d.sub)}</span><img class="persona-mascot" src="/info/mascots/${esc(d.mascot)}.webp" alt="" loading="lazy" decoding="async"></label>`).join('\n      ')}
    </div>
    <div class="persona-panes">
      ${persona.doors.map(doorPane).join('\n      ')}
    </div>
  </div>
</section>`;

  // ── beat 4c: get the app ───────────────────────────────────────────────────
  // The download rail closed the hero until 2026-09-02, then sat between the persona
  // device and the Lolly Work band; since plan 341 (Andy, 2026-11-01) it follows the
  // Work band, so the pitch and the organisation's offer both come before the tiles.
  // Same rail, same tile styles: the band paints the hero's dark surface under it so
  // the on-band-dark colours hold. A third row carries the terminal and automation
  // routes, and on a phone the rows fold behind one switch (downloadsRail).
  const downloadsHtml = `<section class="downloads-section" id="get-the-app">
  <div class="downloads-inner reveal">
    ${downloadsRail(lang)}
  </div>
</section>`;

  const NAV_SOLID_JS = `<script>
(function(){
  var bar=document.querySelector('.site-bar');
  var hero=document.querySelector('.hero');
  // The dark wrap holds the hero AND the covers band (one chip field behind both);
  // its gradient is sized to the hero through --hero-h so the covers stay flat.
  var wrap=document.querySelector('.hero-wrap');
  function fitHero(){if(wrap&&hero)wrap.style.setProperty('--hero-h',hero.offsetHeight+'px');}
  if(window.ResizeObserver&&hero)new ResizeObserver(fitHero).observe(hero);
  fitHero();
  // The bar floats over the whole dark wrap (hero and covers) and takes its ground only
  // once the wrap has passed wholly under it, so the translucent ground never lies over
  // a dark and a light band at once, which read as a grey stripe.
  function updateNav(){
    var heroBottom=hero?hero.getBoundingClientRect().bottom:0;
    var darkBottom=wrap?wrap.getBoundingClientRect().bottom:heroBottom;
    if(bar){bar.classList.toggle('site-bar--solid',darkBottom<=0);bar.classList.toggle('site-bar--past-hero',heroBottom<=bar.offsetHeight);}
  }
  window.addEventListener('scroll',updateNav,{passive:true});
  updateNav();
})();
</script>`;

  // The hero and the covers band share one dark surface: the wrap holds both, so
  // the chip field (#heroCanvas, absolute inset:0) runs on behind the covers
  // (Andy, 2026-09-02). The wrap's gradient is sized to the hero alone (--hero-h,
  // measured in NAV_SOLID_JS), so the covers keep the flat colour they had as a
  // band of their own.
  const darkBandHtml = `<div class="hero-wrap">
<canvas id="heroCanvas" aria-hidden="true"></canvas>
${heroHtml}
${coversHtml}
</div>`;
  // The documentation sections, in the same strip every other page opens with, placed
  // after the dark hero and its covers: the hero keeps its own opening, and the strip
  // then introduces the pages that follow.
  const stripBand = pathwaysBand(pathwaysStrip(lang, '/info/index.html', undefined, true), { flow: true, wide: true });
  return `${darkBandHtml}
${stripBand}
${whatWhyHtml}
${personaHtml}
${integrationsBand(lang)}
${workBand(lang)}
${downloadsHtml}
${whoIsBehindBlock(lang)}
${NAV_SOLID_JS}
${HERO_CYCLE_JS}
${coversScript()}`;
}

// ═══ LANDING COPY REGION END ═════════════════════════════════════════════════

// ── Format side-door pages (plan 116 workstream A) ───────────────────────────
// One generated page per register format (/info/formats/<token>/) and one per
// curated conversion (/info/convert/<in>-to-<out>/). Structurally identical
// across formats on purpose: the content is derived from the register, so a page
// can never promise more than the register lists. The page-model logic is pure
// and lives in ./formats-pages.ts; the HTML chrome below reads it and reuses the
// same wrapPage the rest of the site uses.
//
// The fixed labels below all pass through t(), so translating this small skeleton
// once localises every generated page in every locale. The format NAMES and the
// register descriptions stay English (the register says so, and the formats
// dialog already renders them English-only).

/** Shared Schema.org Organization block disambiguating Lolly Tools across its official properties. */
function organizationLd(): Record<string, unknown> {
  return {
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: 'Lolly Tools',
    url: publicPageUrl('en', 'index'),
    logo: `${SITE_URL}/icons/icon-512.png`,
    sameAs: ['https://github.com/lolly-tools'],
  };
}

// Keep the software identity on the permanent guide, independent of the demo host.
function workApplicationLd() {
  const url = publicPageUrl('en', 'work-status');
  return {
    '@type': 'SoftwareApplication', '@id': url + '#software', name: 'Lolly Work', url,
    sameAs: ['https://github.com/lolly-tools/lolly-work'],
    applicationCategory: 'BusinessApplication', operatingSystem: 'Linux', softwareVersion: VERSION_FACTS.work.version,
    license: CODE_LICENSE_URL,
    publisher: { '@id': SITE_URL + '/#organization' },
  };
}

/** A JSON-LD graph pairing Organization and SoftwareApplication (offers price 0, MPL-2.0). */
function sideDoorJsonLd(opts: { name: string; description: string; appDescription?: string; url: string; featureList?: string[]; images?: string[] }): string {
  const app: Record<string, unknown> = {
    '@type': 'SoftwareApplication',
    '@id': `${SITE_URL}/#software`,
    name: 'Lolly',
    alternateName: 'Lolly Tools',
    sameAs: [REPO_URL],
    isRelatedTo: workApplicationLd(),
    applicationCategory: 'DesignApplication',
    operatingSystem: 'Web, Windows, macOS, Linux, iOS, Android',
    softwareVersion: APP_VERSION,
    description: opts.appDescription ?? SITE_DESCRIPTION,
    url: publicPageUrl('en', 'index'),
    softwareHelp: publicPageUrl('en', 'index'),
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
    license: CODE_LICENSE_URL,
    isAccessibleForFree: true,
    publisher: { '@id': `${SITE_URL}/#organization` },
  };
  if (opts.images?.length) {
    const consoleShot = opts.images.find(src => src.endsWith('/console.svg'));
    app.screenshot = opts.images.filter(src => src !== consoleShot);
    if (consoleShot) app.isRelatedTo = { ...workApplicationLd(), screenshot: consoleShot };
  }
  if (opts.featureList?.length) app.featureList = opts.featureList;
  const data = {
    '@context': 'https://schema.org',
    '@graph': [organizationLd(), app, {
      '@type': 'WebPage', url: opts.url, name: opts.name, description: opts.description,
      ...(opts.images?.length ? { primaryImageOfPage: opts.images[0] } : {}),
      about: { '@id': app['@id'] },
    }],
  };
  // Escape the closing-tag opener so the JSON can never break out of the script.
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

/** The last lines of a format, conversion or hub page: why Lolly is free, and two pages to
 *  read next. The person arrived from a search and may not know Lolly. */
function sideDoorFoot(lang: Lang): string {
  return `<footer class="sidedoor-foot">
    <p class="sidedoor-foot-why"><strong>${esc(t('Why is this free?'))}</strong> ${esc(t('Lolly is open source and made by SUSE, who use it every day.'))}</p>
    <nav class="sidedoor-foot-links">
      <a class="sidedoor-foot-link" href="${esc(localeHref(lang, 'what-is-lolly'))}">${esc(t('What is Lolly?'))}</a>
      <a class="sidedoor-foot-link" href="${esc(localeHref(lang, 'quickstart'))}">${esc(t('Start with the quickstart'))}</a>
    </nav>
  </footer>`;
}

/** The button of a generated page, and the line below the button. */
function sideDoorAction(lang: Lang, appHash: string, label: string): string {
  return `<a class="sidedoor-cta" href="${esc(appHref(lang, appHash))}">${esc(label)} <span aria-hidden="true">→</span></a>
    <p class="sidedoor-offline">${esc(t('Free, with no account. Your file stays on your device.'))}</p>`;
}

/** A row of links to the pages of one group, each with an optional icon. */
function hubLinks(links: ReadonlyArray<{ href: string; label: string; icon?: string }>): string {
  return `<ul class="hub-links">${links.map(l => `<li><a href="${esc(l.href)}">${l.icon ?? ''}${esc(l.label)}</a></li>`).join('')}</ul>`;
}

const convertLabel = (pair: { in: { name: string }; out: { name: string } }): string =>
  fill(t('{from} to {to}'), { from: pair.in.name, to: pair.out.name });

/** The reads/writes/round-trip line, chosen by direction (fixed labels via t()). */
function sideDoorDirLine(dir: 'in' | 'out' | 'both'): string {
  const key = dir === 'both' ? 'Lolly opens and makes this format'
    : dir === 'in' ? 'Lolly opens this format'
    : 'Lolly makes this format';
  return esc(t(key));
}

/** /info/formats/<token>/ - one page per register format. */
function renderFormatSideDoor(model: FormatPageModel, catalog: SideDoorCatalog, lang: Lang): string {
  const url = publicPageUrl(lang, `formats/${model.slug}`);
  const provLine = model.provenance
    ? t('Content Credentials survive this format')
    : t('This format carries no Content Credential');
  const feats = model.featureLabels
    .map((label) => `<li>${esc(label)}</li>`).join('');
  const pairs = convertPageList(catalog).filter(p => p.inToken === model.token || p.outToken === model.token);
  const action = model.appHash === '#/convert' ? t('Open the converter') : t('Open Lolly');
  return `<article class="sidedoor page-format">
    ${crumbsHtml([{ label: t('File formats'), href: localeHref(lang, HUB_SLUGS.formats) }])}
    <h1>${esc(model.name)}</h1>
    ${model.full === model.name ? '' : `<p class="sidedoor-full">${esc(model.full)}</p>`}
    <p class="sidedoor-dir">${sideDoorDirLine(model.dir)}</p>
    <p class="sidedoor-lead">${esc(model.desc)}</p>
    ${sideDoorAction(lang, model.appHash, action)}
    <section class="sidedoor-detail">
      <h2 id="what-lolly-supports">${esc(t('What Lolly supports'))}</h2>
      ${feats ? `<ul class="sidedoor-feats">${feats}</ul>` : ''}
      <p class="sidedoor-prov">${esc(provLine)}</p>
    </section>
    ${pairs.length ? `<section class="sidedoor-detail">
      <h2 id="convert">${esc(t('Convert'))}</h2>
      ${hubLinks(pairs.map(p => ({ href: localeHref(lang, `convert/${p.slug}`), label: convertLabel(p) })))}
    </section>` : ''}
    ${sideDoorJsonLd({ name: model.name, description: model.description, url, featureList: model.featureLabels })}
    ${sideDoorFoot(lang)}
  </article>`;
}

/** The instruction on a conversion page: what to press, in order, for each place in the app
 *  that makes a conversion (ConvertRoute in ./formats-pages.ts). */
function convertSteps(model: ConvertPageModel): string {
  const names = { from: model.inName, to: model.outName, option: model.option };
  const step = (icon: string, title: string, text: string): string =>
    `- <!--i:eti-${icon}--> **${fill(t(title), names)}** ${fill(t(text), names)}`;
  const steps = model.route === 'convert' ? [
      step('upload', 'Add your {from} file', 'Open the converter. Drop the file on the page, or press **Choose files**.'),
      step('file', 'Choose {to}', 'Under **Output format**, pick **{option}**.'),
      step('download', 'Download the copy', 'Press **Create copy**, then **Download**.'),
    ]
    : model.route === 'library' ? [
      step('upload', 'Add your {from}', 'Open Assets and press **Add files**.'),
      step('checklist', 'Choose the pages', 'Each page you pick is added to your library as an {to}.'),
      step('download', 'Download the {to}', 'Open a page in your library, press **Download**, then choose **{to}**.'),
    ] : [
      step('image', 'Add your {from}', 'Open Lolly Design and drop the picture on the canvas.'),
      step('pen-tool', 'Trace the picture', 'Right-click the picture, choose **Trace image…** and pick **Logo** or **Line art**. Then press **Trace**.'),
      step('download', 'Export the {to}', 'Hide the picture under the new shapes, then export as {to}.'),
    ];
  return mdToHtml(`::: steps\n${steps.join('\n')}\n:::`);
}

/** What a reader has to know about one conversion, where there is something. */
function convertNote(model: ConvertPageModel, lang: Lang): string {
  if (model.route === 'trace') return `<p>${esc(t('Logos and line art trace well. A photograph usually has too many shapes to trace.'))}</p>`;
  if (model.outToken !== 'PDF') return '';
  return model.inToken === 'SVG'
    ? `<p>${esc(t('The PDF contains a picture of your SVG. To keep the shapes as vectors, place the SVG in Lolly Design and export a PDF from there.'))}</p>`
    : `<p>${esc(t('Each picture becomes a PDF with one page.'))} <a href="${esc(appHref(lang, '#/tool/pages'))}">${esc(t('Put several pictures in one PDF'))}</a></p>`;
}

/** /info/convert/<in>-to-<out>/ - one page per curated conversion pair. */
function renderConvertSideDoor(model: ConvertPageModel, catalog: SideDoorCatalog, lang: Lang): string {
  const url = publicPageUrl(lang, `convert/${model.slug}`);
  // The same line the converter shows for this kind of pair, so the page and the app agree
  // on what the new file keeps.
  const carry = model.carryKind === 'converter'
    ? t('The converter moves the description, author, copyright and capture date into the new file. Location stays behind unless you turn it on, and a Content Credential cannot be copied: it is bound to the original bytes.')
    : model.carryKind === 'font'
      ? t('Every table in the font, its name and licence records included, passes through untouched.')
      : t('Nothing embedded carries over: the new file is written fresh with Lolly\'s own details, and your original keeps its own.');
  const action = model.route === 'convert' ? t('Open the converter') : model.route === 'library' ? t('Open Assets') : t('Open Lolly Design');
  const pages = [
    { href: localeHref(lang, `formats/${tokenSlug(model.inToken)}`), label: fill(t('About {format}'), { format: model.inName }) },
    { href: localeHref(lang, `formats/${tokenSlug(model.outToken)}`), label: fill(t('About {format}'), { format: model.outName }) },
  ];
  return `<article class="sidedoor page-convert">
    ${crumbsHtml([{ label: t('Convert a file'), href: localeHref(lang, HUB_SLUGS.convert) }])}
    <h1>${esc(model.title)}</h1>
    ${convertSteps(model)}
    ${sideDoorAction(lang, model.appHash, action)}
    ${convertNote(model, lang)}
    <section class="sidedoor-detail">
      <h2 id="what-carries-over">${esc(t('What carries over'))}</h2>
      <p>${esc(carry)}</p>
    </section>
    <section class="sidedoor-detail">
      <h2 id="more-conversions">${esc(t('More conversions'))}</h2>
      ${hubLinks([...relatedConversions(model, catalog).map(p => ({ href: localeHref(lang, `convert/${p.slug}`), label: convertLabel(p) })), ...pages])}
    </section>
    ${sideDoorJsonLd({ name: model.title, description: model.description, url, featureList: model.outFeatureLabels })}
    ${sideDoorFoot(lang)}
  </article>`;
}

// ── The hubs over the generated pages ───────────────────────────────────────
// /info/formats/, /info/convert/ and /info/music/: the pages below each, grouped by what a
// person wants to do. The groups are pure data in ./hub-pages.ts; the look is
// shells/web/src/styles/parts/docs-hubs.css.

function hubGroupsHtml<Item>(groups: ReadonlyArray<HubGroup<Item>>, link: (item: Item) => { href: string; label: string; icon?: string }): string {
  return `<div class="hub-groups">${groups.map(g => `<section class="hub-group">
      <h2 id="${esc(g.id)}"><span class="hub-icon" aria-hidden="true">${docIcon(g.icon)}</span>${esc(t(g.title))}</h2>
      ${hubLinks(g.items.map(link))}
    </section>`).join('\n')}</div>`;
}

interface HubPage { slug: string; title: string; searchTitle: string; description: string; render: (lang: Lang) => string }

const hubPages = (catalog: SideDoorCatalog): HubPage[] => [
  {
    slug: HUB_SLUGS.formats,
    title: 'File formats',
    searchTitle: 'File formats, grouped by use',
    description: 'Find a picture, video, sound, document, design or font format. Each page has what Lolly can do with the file and what it keeps.',
    render: lang => `<p class="sidedoor-lead">${esc(t('Choose a format to see what it is for and whether Lolly opens it, makes it or does both.'))}</p>
      ${hubGroupsHtml(formatHubGroups(catalog), f => ({ href: localeHref(lang, `formats/${tokenSlug(f.token)}`), label: f.name }))}
      <p class="hub-more"><a href="${esc(localeHref(lang, 'formats'))}">${esc(t('Compare every format in one table'))}</a> <a href="${esc(localeHref(lang, HUB_SLUGS.convert))}">${esc(t('Convert a file'))}</a></p>`,
  },
  {
    slug: HUB_SLUGS.convert,
    title: 'Convert a file',
    searchTitle: 'Free file converter, on your own device',
    description: 'Convert HEIC, JPG, PNG, WebP, AVIF, TIFF, SVG, PDF and font files in your browser. Free, with no account and nothing to upload.',
    render: lang => `<p class="sidedoor-lead">${esc(t('Drop a file, pick the format you need and download the copy. You can add up to 20 pictures at once.'))}</p>
      ${sideDoorAction(lang, '#/convert', t('Open the converter'))}
      ${hubGroupsHtml(convertHubGroups(catalog), p => ({ href: localeHref(lang, `convert/${p.slug}`), label: convertLabel(p) }))}
      <p class="hub-more"><a href="${esc(localeHref(lang, 'utilities'))}#convert">${esc(t('Everything the converter takes'))}</a> <a href="${esc(localeHref(lang, HUB_SLUGS.formats))}">${esc(t('File formats'))}</a></p>`,
  },
  {
    slug: HUB_SLUGS.music,
    title: 'Background music by use',
    searchTitle: 'Free background music, by use',
    description: 'Free background music for videos, podcasts, games, shops and study. Hear a sample of each genre, then make a track of your own.',
    render: lang => {
      const shown = MUSIC_REGISTER.genres;
      const link = (mood: LofiMood): { href: string; label: string; icon: string } =>
        ({ href: localeHref(lang, genrePageSlug(mood)), label: genreTitle(mood), icon: genreIconSvg(mood, 20) });
      const all = shown.map(g => g.id).sort((a, b) => genreTitle(a).localeCompare(genreTitle(b), 'en', { sensitivity: 'base' }));
      return `<p class="sidedoor-lead">${esc(t('Choose a genre to hear a sample and make a track. The music is free, even for commercial work, with a credit to Lolly.'))}</p>
      ${hubGroupsHtml(musicHubGroups(shown), link)}
      <section class="hub-all">
        <h2 id="every-genre">${esc(t('Every genre, A to Z'))}</h2>
        ${hubLinks(all.map(link))}
      </section>
      <p class="hub-more"><a href="${esc(localeHref(lang, MUSIC_HUB))}#free-with-credit">${esc(t('How to credit the music'))}</a> <a href="${esc(localeHref(lang, MUSIC_GUIDE))}">${esc(t('How to use the music generator'))}</a></p>`;
    },
  },
];

// ── Music: the genre pages and the background music hub ─────────────────────
// One generated page per genre at /info/music/<slug>/ and the hub page
// (docs/background-music.md, slug background-music) that lists them by the genre
// picker's groups. The genre copy is docs/site/music-genres.json, the listening
// samples and their recipes are docs/music/ (scripts/build-music-samples.ts), and
// the genres, their groups, titles and icons are the app's own
// (shells/web/src/lib/genre-icons.ts). The page model is pure and lives in
// ./music-pages.ts. The shared questions every genre page repeats are the hub's own
// "Questions" section, so they have one source, which translates with the hub.
//
// The labels below pass through t(), like the format side doors' skeleton. The
// genre copy is English; a locale twin at docs/i18n/<lang>/music-genres.json
// replaces the fields it holds (musicCopy).

const MUSIC_REGISTER = JSON.parse(readFileSync(resolve(__dirname, 'site', 'music-genres.json'), 'utf8')) as MusicRegister;
const MUSIC_SAMPLES: SampleSet = existsSync(resolve(__dirname, 'music', 'samples.json'))
  ? JSON.parse(readFileSync(resolve(__dirname, 'music', 'samples.json'), 'utf8')) as SampleSet
  : { version: 1, excerpt: { seconds: 20, fadeIn: 0.5, fadeOut: 2.5, bitrate: 80_000, maxLeadIn: 2.6, warmupBars: 2 }, samples: [] };
const MUSIC_SAMPLE = new Map(MUSIC_SAMPLES.samples.map(s => [s.style, s]));
/** The hub page's slug, and where its markdown asks for the genre grid. */
const MUSIC_HUB = 'background-music';
const MUSIC_GRID_MARK = '<!-- the genre grid renders here -->';
/** The guide's section on using and crediting the music. */
const MUSIC_GUIDE = 'music-generator';
const MUSIC_CREDIT_ANCHOR = 'use-your-music';
/** The terms the music is offered under (Andy, 2026-11-15): CC BY 4.0. */
const MUSIC_LICENCE_URL = 'https://creativecommons.org/licenses/by/4.0/';
/** Every genre the picker lists, in its groups and its order, with copy to show. */
const MUSIC_GENRES: Array<{ group: GenreCategory; mood: LofiMood }> = GENRE_GROUPS.flatMap(g => g.moods.map(mood => ({ group: g.id, mood })));
{
  const problems = registerProblems(MUSIC_REGISTER, MUSIC_GENRES.map(g => g.mood));
  // A genre that arrives before its copy is left off the site with a warning rather than
  // failing the build; tests/music-pages.test.ts is the gate that asks for the copy.
  for (const p of problems) console.warn(`⚠  music pages: ${p}`);
}

const musicTwins = new Map<Lang, Map<string, Partial<GenreCopy>>>();
/** A genre's copy in `lang`: the English register, with any field a locale twin holds. */
function musicCopy(id: LofiMood, lang: Lang): GenreCopy | undefined {
  const en = MUSIC_REGISTER.genres.find(g => g.id === id);
  if (!en || lang === 'en') return en;
  if (!musicTwins.has(lang)) {
    const path = resolve(__dirname, 'i18n', lang, 'music-genres.json');
    const twin = existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as { genres: Array<Partial<GenreCopy>> }).genres : [];
    musicTwins.set(lang, new Map(twin.filter(g => g.id).map(g => [g.id!, g])));
  }
  return { ...en, ...musicTwins.get(lang)!.get(id), id: en.id, related: en.related };
}

/** The questions in the hub's markdown: its "Questions" section, under the heading's
 *  translation or the English word. */
function hubQuestions(md: string): MusicQuestion[] {
  const local = questionsFromMarkdown(md, t('Questions'));
  return local.length ? local : questionsFromMarkdown(md, 'Questions');
}
/** The hub's questions in `lang`, the ones every genre page repeats: the locale's hub
 *  where it has them, else the English hub's. */
function musicSharedQuestions(lang: Lang): MusicQuestion[] {
  const hub = pages.find(p => p.slug === MUSIC_HUB);
  if (!hub) return [];
  const read = (l: Lang): MusicQuestion[] => {
    try { return hubQuestions(readFileSync(resolvePageSrc(hub, l), 'utf8')); } catch { return []; }
  };
  const local = read(lang);
  return local.length || lang === 'en' ? local : read('en');
}

/** {name} placeholders filled in a string t() has already looked up, so a translation can
 *  move them. The literal stays inside t('...') for the site corpus (scripts/translate.ts). */
const fill = (s: string, vars: Record<string, string>): string =>
  Object.entries(vars).reduce((out, [k, v]) => out.split(`{${k}}`).join(v), s);
/** The picker's group headings, each a literal t() for the site corpus. */
const musicGroupLabel = (g: GenreCategory): string =>
  ({ chill: t('Chill'), rock: t('Rock & Roots'), soul: t('Soul & Groove'), club: t('Club'), bass: t('Bass & Synth'), world: t('World') })[g] ?? MUSIC_GROUP_TITLE[g];

const jsonLd = (data: unknown): string =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

/** The music generator as an application, for structured data. */
function musicAppLd(): Record<string, unknown> {
  return {
    '@type': 'WebApplication',
    '@id': `${SITE_URL}/#/music`,
    name: 'Lolly music generator',
    url: `${SITE_URL}/#/music`,
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Web browser',
    browserRequirements: 'Requires WebGPU',
    description: `Make background music in any of Lolly's genres on your own device: change the instruments, the tempo, the key and the mix, then download an M4A or WAV file. Music you make comes under the Creative Commons Attribution 4.0 International licence (CC BY 4.0): free for any use, including commercial use, provided you credit it as ${MUSIC_CREDIT}.`,
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
    license: CODE_LICENSE_URL,
  };
}
const faqLd = (qs: MusicQuestion[]): Record<string, unknown> => ({
  '@type': 'FAQPage',
  mainEntity: qs.map(q => ({ '@type': 'Question', name: plainText(q.q), acceptedAnswer: { '@type': 'Answer', text: plainText(q.a) } })),
});

/** A question as the page shows it: a heading and its answer. */
function musicQuestionHtml(q: MusicQuestion): string {
  return `<div class="music-q"><h3>${esc(q.q)}</h3>${mdToHtml(q.a)}</div>`;
}

/** The licence block every genre page carries, in the guide's words. */
function musicCreditHtml(lang: Lang): string {
  return `<section class="music-credit" id="free-with-credit">
    <h2>${esc(t('Free with credit'))}</h2>
    <p>${esc(t('Music you make in the music generator comes under the Creative Commons Attribution 4.0 International licence'))} (<a rel="license" href="${MUSIC_LICENCE_URL}">CC BY 4.0</a>). ${esc(t('The licence also covers the sample on this page and the tunes the Neurospicy player\'s stations compose.'))}</p>
    <p>${esc(t('The music is free for any use, including commercial use, provided you credit Lolly. Put this line wherever your credits go:'))}</p>
    <p class="music-credit-line"><code>${esc(MUSIC_CREDIT)}</code></p>
    <p><a href="${esc(localeHref(lang, MUSIC_GUIDE))}#${MUSIC_CREDIT_ANCHOR}">${esc(t('Where to put the credit'))}</a></p>
  </section>`;
}

/** A genre as a card that links to its page: the icon, the title and what you hear. */
function musicCardHtml(mood: LofiMood, lang: Lang): string {
  return `<li class="music-card"><a href="${esc(localeHref(lang, genrePageSlug(mood)))}">${genreIconSvg(mood, 24)}`
    + `<span class="music-card-text"><strong>${esc(genreTitle(mood))}</strong><span>${esc(genreTaglines()[mood] ?? '')}</span></span></a></li>`;
}

/** The sample player: a plain audio control, then what the sample is. */
function musicSampleHtml(mood: LofiMood, s: SampleRecipe | undefined): string {
  if (!s) return '';
  const cap = fill(t('A {seconds}-second sample from the {section} section: {genre}, seed {seed}, {bpm} beats a minute in {key}. Made in the music generator, with Content Credentials. Credit: {credit}.'), {
    seconds: String(MUSIC_SAMPLES.excerpt.seconds), section: s.anchorSection, genre: genreTitle(mood), seed: String(s.seed), bpm: String(s.bpm), key: s.key, credit: MUSIC_CREDIT,
  });
  return `<figure class="music-sample">
    <audio controls preload="none" src="/info/${SAMPLES_DIR}/${esc(s.file)}">${esc(t('Your browser cannot play this sample.'))} <a href="/info/${SAMPLES_DIR}/${esc(s.file)}">${esc(t('Download the sample'))}</a></audio>
    <figcaption>${esc(cap)}</figcaption>
  </figure>`;
}

/** /info/music/<slug>/ - one page per genre. */
function renderMusicGenrePage(copy: GenreCopy, group: GenreCategory, lang: Lang): string {
  const mood = copy.id;
  const slug = genrePageSlug(mood);
  const url = publicPageUrl(lang, slug);
  const hubUrl = publicPageUrl(lang, MUSIC_HUB);
  const sample = MUSIC_SAMPLE.get(mood);
  const make = appHref(lang, makeYourOwnHash(mood, sample?.seed ?? 1, sample?.bars ?? 64));
  const title = genreTitle(mood);
  const own = copy.faq ?? [];
  const shared = musicSharedQuestions(lang);
  const related = copy.related.filter(r => MUSIC_REGISTER.genres.some(g => g.id === r));
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      organizationLd(),
      musicAppLd(),
      faqLd([...own, ...shared]),
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: t('Free background music generator'), item: hubUrl },
          { '@type': 'ListItem', position: 2, name: copy.title, item: url },
        ],
      },
      ...(sample ? [{
        '@type': 'MusicRecording',
        name: `${title}: ${t('a sample from the music generator')}`,
        genre: title,
        duration: isoDuration(MUSIC_SAMPLES.excerpt.seconds),
        url,
        isAccessibleForFree: true,
        license: MUSIC_LICENCE_URL,
        creditText: MUSIC_CREDIT,
        usageInfo: `${publicPageUrl(lang, MUSIC_GUIDE)}#${MUSIC_CREDIT_ANCHOR}`,
        audio: {
          '@type': 'AudioObject',
          contentUrl: `${SITE_URL}/info/${SAMPLES_DIR}/${sample.file}`,
          encodingFormat: 'audio/mp4',
          duration: isoDuration(MUSIC_SAMPLES.excerpt.seconds),
          contentSize: `${Math.round(sample.bytes / 1024)} KB`,
        },
      }] : []),
    ],
  };
  return `<article class="sidedoor music-genre">
    ${crumbsHtml([{ label: t('Free background music'), href: localeHref(lang, MUSIC_HUB) }, { label: musicGroupLabel(group) }])}
    <h1>${esc(copy.title)}</h1>
    <p class="sidedoor-lead">${esc(copy.lead)}</p>
    ${musicSampleHtml(mood, sample)}
    <a class="sidedoor-cta" href="${esc(make)}">${esc(fill(t('Make your own {genre} track'), { genre: copy.name }))} <span aria-hidden="true">→</span></a>
    <ul class="sidedoor-promise">
      <li>${esc(t('Free with credit, even commercially'))}</li>
      <li>${esc(t('No AI, no samples'))}</li>
      <li>${esc(t('Runs on your device'))}</li>
    </ul>
    <section class="sidedoor-detail" id="sound">
      <h2>${esc(fill(t('What {genre} sounds like'), { genre: title }))}</h2>
      ${copy.sound.map(p => `<p>${esc(p)}</p>`).join('\n      ')}
      <p><a href="${esc(localeHref(lang, 'generated-music'))}#the-genres-instruments">${esc(t('Every genre\'s instruments'))}</a></p>
    </section>
    <section class="sidedoor-detail" id="uses">
      <h2>${esc(t('Good for'))}</h2>
      <ul class="sidedoor-feats">${copy.uses.map(u => `<li>${esc(u)}</li>`).join('')}</ul>
    </section>
    ${musicCreditHtml(lang)}
    <section class="sidedoor-detail music-faq" id="questions">
      <h2>${esc(t('Questions'))}</h2>
      ${[...own, ...shared].map(musicQuestionHtml).join('\n      ')}
    </section>
    <section class="sidedoor-detail" id="more-genres">
      <h2>${esc(t('Try another genre'))}</h2>
      <ul class="music-grid">${related.map(r => musicCardHtml(r, lang)).join('')}</ul>
      <p class="hub-more"><a href="${esc(localeHref(lang, HUB_SLUGS.music))}">${esc(t('Find music by use'))}</a></p>
      <p><a href="${esc(localeHref(lang, MUSIC_HUB))}">${esc(t('Every genre, with a sample of each'))}</a> · <a href="${esc(localeHref(lang, MUSIC_GUIDE))}">${esc(t('How to use the music generator'))}</a></p>
    </section>
    ${jsonLd(ld)}
  </article>`;
}

/** The hub's genre grid: a heading per picker group and a card per genre. */
function musicGridHtml(lang: Lang): string {
  const groups = GENRE_GROUPS.map(g => {
    const moods = g.moods.filter(m => MUSIC_REGISTER.genres.some(c => c.id === m));
    if (!moods.length) return '';
    return `<h3 id="genres-${g.id}">${esc(musicGroupLabel(g.id))}</h3>\n<ul class="music-grid">${moods.map(m => musicCardHtml(m, lang)).join('')}</ul>`;
  }).join('\n');
  return `<div class="music-hub-grid">${groups}</div>`;
}

/** docs/background-music.md: the markdown, the genre grid at its mark, and the hub's structured data. */
function renderMusicHubPage(md: string, lang: Lang): string {
  // Split at the mark, as the formats page does, so the grid is never inside a paragraph.
  // A translation without the mark renders as markdown alone.
  const [before, after] = md.split(MUSIC_GRID_MARK);
  const html = after === undefined ? mdToHtml(md) : `${mdToHtml(before ?? '')}\n${musicGridHtml(lang)}\n${mdToHtml(after)}`;
  const url = publicPageUrl(lang, MUSIC_HUB);
  const qs = hubQuestions(md);
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      organizationLd(),
      musicAppLd(),
      ...(qs.length ? [faqLd(qs)] : []),
      {
        '@type': 'ItemList',
        name: t('Background music genres'),
        url,
        itemListElement: MUSIC_GENRES.filter(g => MUSIC_REGISTER.genres.some(c => c.id === g.mood)).map((g, i) => ({
          '@type': 'ListItem', position: i + 1, name: genreTitle(g.mood), url: publicPageUrl(lang, genrePageSlug(g.mood)),
        })),
      },
    ],
  };
  return `${html}\n${jsonLd(ld)}`;
}

// ── HTML template ─────────────────────────────────────────────────────────────

// The app's design tokens, inlined verbatim (comments/blank lines stripped) so the docs
// share ONE source of truth with the web shell - the same [data-theme] light/dark/brand
// system, the same shadcn HSL-triple slots (--background/--foreground/--primary/--muted/
// --border/--radius/--font-brand/…), and the same a11y-contrast overrides. In the app shell
// (the in-app docs view, M2) brand-vars.ts overrides these per active brand, so the docs go
// brand-reactive for free; the static site ships the neutral values below. The DOCS_BRIDGE
// after it expresses this file's legacy token names (--text/--page/--green/…) in these slots,
// so the ~300 var() call sites across the docs stylesheet follow the app theme unchanged.
const APP_TOKENS = readFileSync(resolve(repoRoot, 'shells/web/src/styles/tokens.css'), 'utf-8')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\n\s*\n/g, '\n')
  .trim();

// The static site's own palette: Opal, Lolly's colours, washed with green. Inlined
// straight after APP_TOKENS so it replaces the app's unchosen static themes on /info
// only; tokens.css and the app's themes are untouched, and the in-app reader keeps
// following the active brand. Spearmint is the light primary and the band, Green
// Apple the green for light on dark, Avocado washes the light surfaces and Liquorice is
// the ink and the dark ground. The light ground is the landing's own warm paper, so a
// guide opens on the page the front door left; cards and controls stay white on top. The accent for words
// (--primary-text) reads 4.5:1 on each theme's surfaces and on an accent wash over them:
// the primary in light and dark (Spearmint, Green Apple), and Pandanus on Brand's
// Spearmint ground, where Green Apple on a green wash falls under. Each block sets
// the same slots, so a later block never leaves an earlier one's value behind (:root
// also matches a dark document at equal specificity). --muted and --border are left
// out because the bridge below shadows both, and the High contrast blocks in
// APP_TOKENS out-specify all three blocks, so High contrast keeps the app's values.
const INFO_OPAL_TOKENS = `:root,[data-theme="light"]{--background:48 45.5% 95.7%;--foreground:201.2 48.6% 6.9%;--card:0 0% 100%;--card-foreground:201.2 48.6% 6.9%;--popover:0 0% 100%;--popover-foreground:201.2 48.6% 6.9%;--primary:176.5 89.5% 11.2%;--primary-foreground:0 0% 100%;--primary-text:176.5 89.5% 11.2%;--secondary:84.5 55% 92.2%;--secondary-foreground:201.2 48.6% 6.9%;--accent:121.1 46.9% 77.8%;--accent-foreground:201.2 48.6% 6.9%;--muted-foreground:207.7 10.6% 24.1%;--input:88 18% 82%;--ring:176.5 89.5% 11.2%;--warn:#72251c;--lolly-coin-glow:#edf6e0}
[data-theme="dark"]{--background:201.2 48.6% 6.9%;--foreground:0 0% 100%;--card:203.3 33.3% 10.6%;--card-foreground:0 0% 100%;--popover:203.3 33.3% 10.6%;--popover-foreground:0 0% 100%;--primary:133 48.9% 53.9%;--primary-foreground:201.2 48.6% 6.9%;--primary-text:133 48.9% 53.9%;--secondary:202.1 25.3% 14.7%;--secondary-foreground:0 0% 100%;--accent:207.7 10.6% 24.1%;--accent-foreground:0 0% 100%;--muted-foreground:201.8 5.7% 76%;--input:207.7 10.6% 24.1%;--ring:133 48.9% 53.9%;--warn:#ee9138;--lolly-coin-glow:#121d24}
[data-theme="brand"]{--background:176.5 89.5% 11.2%;--foreground:84.5 55% 92.2%;--card:176.5 70% 15%;--card-foreground:84.5 55% 92.2%;--popover:176.5 70% 15%;--popover-foreground:84.5 55% 92.2%;--primary:133 48.9% 53.9%;--primary-foreground:201.2 48.6% 6.9%;--primary-text:121.1 46.9% 77.8%;--secondary:176.5 60% 18%;--secondary-foreground:84.5 55% 92.2%;--accent:176.5 55% 21%;--accent-foreground:84.5 55% 92.2%;--muted-foreground:121.1 46.9% 77.8%;--input:176.5 35% 30%;--ring:133 48.9% 53.9%;--warn:#fac044;--lolly-coin-glow:#0b413e}`;

// The landing bands, single-sourced as a real stylesheet: the static front door
// below and the in-app docs reader (plans/123 decision D2) both render the same
// bytes, so neither surface can drift from the other. Read verbatim, unlike
// APP_TOKENS above: the web shell imports this same file, and a comment stripped
// here would be a comment missing there.
const LANDING_CSS = readFileSync(resolve(repoRoot, 'shells/web/src/styles/parts/docs-landing.css'), 'utf-8');
// The hub pages and the conversion pages, shared with the in-app reader in the same way.
const HUBS_CSS = readFileSync(resolve(repoRoot, 'shells/web/src/styles/parts/docs-hubs.css'), 'utf-8');
// The credential mark on a picture, shared with the in-app reader in the same way.
const CREDENTIAL_CSS = readFileSync(resolve(repoRoot, 'shells/web/src/styles/parts/docs-credential.css'), 'utf-8');
// The reading components' stylesheet (plan 277), shared verbatim with the in-app reader
// like the landing's. Appended after every other docs rule, so at equal specificity the
// component wins over the site's base pre/code/blockquote styles.
const COMPONENTS_CSS = readFileSync(resolve(repoRoot, 'shells/web/src/styles/parts/docs-components.css'), 'utf-8');
// The app's button primitive (.btn, .btn--primary, .btn--glass), read verbatim so
// Launch App, the print edition and the home pill have one declaration on both surfaces (plan
// 277 step 3c). Its alias selectors name app-only elements and match nothing here;
// the landing's call-to-action pill is .hero-btn for that reason.
const BUTTONS_CSS = readFileSync(resolve(repoRoot, 'shells/web/src/styles/parts/buttons.css'), 'utf-8');
// The chrome both readers share: the round top-row button, the pathways strip and
// the compact navigation lists. The in-app reader imports the same file.
const CHROME_CSS = readFileSync(resolve(repoRoot, 'shells/web/src/styles/parts/docs-chrome.css'), 'utf-8');
// Shared prose blocks (cards, intros, showcase, provenance pills, music, side-door pages).
const PROSE_CSS = readFileSync(resolve(repoRoot, 'shells/web/src/styles/parts/docs-prose.css'), 'utf-8');

// The note and the EN mark on pages that have no translation yet; the in-app reader
// imports the same file.
const LANGUAGE_CSS = readFileSync(resolve(repoRoot, 'shells/web/src/styles/parts/docs-language.css'), 'utf-8');

const CSS = `
@layer base, primitives, chrome, views, overrides, a11y;
/* Self-hosted SUSE variable fonts - same-origin, no CDN egress; mirrors shells/web/src/styles/fonts.css,
   including its source ORDER: the shell copy under /fonts/ ships on every profile, the brand catalog
   under /catalog/fonts/ only under a pack that has one. Listing the catalog alone (as this did before
   2026-08-10) meant the whole docs site fell back to a system font on the neutral profile. */
@font-face{font-family:'SUSE';src:url('/fonts/SUSE[wght].woff2') format('woff2-variations'),url('/catalog/fonts/webfonts/SUSE[wght].woff2') format('woff2-variations');font-weight:100 900;font-style:normal;font-display:swap}
@font-face{font-family:'SUSE';src:url('/fonts/SUSE-Italic[wght].woff2') format('woff2-variations'),url('/catalog/fonts/webfonts/SUSE-Italic[wght].woff2') format('woff2-variations');font-weight:100 900;font-style:italic;font-display:swap}
@font-face{font-family:'SUSE Mono';src:url('/fonts/SUSEMono[wght].woff2') format('woff2-variations'),url('/catalog/fonts/webfonts/SUSEMono[wght].woff2') format('woff2-variations');font-weight:100 900;font-style:normal;font-display:swap}
@font-face{font-family:'SUSE Mono';src:url('/fonts/SUSEMono-Italic[wght].woff2') format('woff2-variations'),url('/catalog/fonts/webfonts/SUSEMono-Italic[wght].woff2') format('woff2-variations');font-weight:100 900;font-style:italic;font-display:swap}
/* Outfit (SIL OFL 1.1), Crossland's heading face, served by the shell on every profile; the latin
   subset, as shells/web/src/styles/fonts.css splits the family. Only the Lolly Demo figures set type
   in Outfit, so the browser fetches the file on those pages alone. */
@font-face{font-family:'Outfit';src:url('/fonts/Outfit-latin[wght].woff2') format('woff2-variations');font-weight:100 900;font-style:normal;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
/* The same family's Latin Extended letters, for Czech, Polish, Romanian and Turkish headings. */
@font-face{font-family:'Outfit';src:url('/fonts/Outfit-latin-ext[wght].woff2') format('woff2-variations');font-weight:100 900;font-style:normal;font-display:swap;unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF}
/* Cinzel (SIL OFL 1.1, see /info/fonts/Cinzel-OFL.txt) - Roman inscriptional capitals,
   the same source Gill drew Perpetua Titling from. Self-hosted, not fetched from
   fonts.gstatic.com: a third-party request on every docs page would contradict what
   server-surface.md tells the reader. Latin subset only, 26 KB, loaded on one page. */
@font-face{font-family:'Cinzel';src:url('/info/fonts/cinzel-latin.woff2') format('woff2-variations');font-weight:400 900;font-style:normal;font-display:swap;unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+2000-206F,U+2122,U+2212}
${APP_TOKENS}
${INFO_OPAL_TOKENS}
/* Bridge: the docs' legacy token names, expressed in the design tokens above, so the
   whole docs stylesheet follows the [data-theme] light/dark/brand system and - inside
   the app shell - the active brand. On the static site those tokens are Opal, so the
   accent (--green -> --primary) is Spearmint in light and Green Apple in dark and brand. */
:root{
  --page:hsl(var(--background));
  --text:hsl(var(--foreground));
  --muted:hsl(var(--muted-foreground));
  /* These two read their APP twin, not the app token of the same name. Both names
     exist on each side with different meanings: the app's --border and --muted are
     raw HSL triplets (an edge and a muted surface), the docs' are finished colours
     (an edge and muted TEXT). Because this block and the app tokens both land on
     :root, the name the docs define is the only one left in scope, so
     the border read itself and the pale surface wrapped a colour in hsl() again. A cycle and a nonsense value compute the same way: the whole
     declaration is dropped, which painted every table heading, footer, code block
     and the "On this page" panel with no background and no border at all. --input
     and --secondary carry the same values as --border and --muted in every shipped
     theme; the two accessibility themes tune them a shade apart on purpose, and
     there the docs take the stronger edge and the lighter surface. */
  --border:hsl(var(--input));
  --pale:hsl(var(--secondary));
  /* The app's role tokens built on those two shadowed names break here the same way:
     --ui-color-surface-muted is hsl(var(--muted)) and --ui-color-border-default reads
     --border, so on /info both computed as transparent in every theme and anything
     styled with them painted nothing. Re-point them at the same twins, so the shared
     reading components (docs-components.css) look the same here as in the app. */
  --ui-color-surface-muted:hsl(var(--secondary));
  --ui-color-border-default:hsl(var(--input));
  /* The app's type scale multiplies by the a11y text setting (parts/a11y.css). A static
     page has no switch of its own, so it reads the app's: the pre-paint script copies
     Large text from the same mirror the app writes (lolly-a11y, THEME_INIT_SCRIPT) to
     html[data-a11y-text], and the article and the chrome scale with it, as in the app. */
  --a11y-fs:1;
  --green:hsl(var(--primary));
  --dark:hsl(var(--foreground));
  --light:hsl(var(--primary)/0.4);
  --red:hsl(var(--destructive));
  /* The deep, ALWAYS-DARK marketing-band / chrome surface (nav, hero, platform, assure,
     about, everywhere, pathways). It must stay dark in EVERY theme - unlike --background/
     --card which flip light in the light theme, and unlike --primary which goes Green Apple
     in dark/brand. Opal's Spearmint, Lolly's own deep green; the in-app reader's landing
     (docs.css) carries the same value. Fixes the M1 bug where these bands used var(--dark)
     (=--foreground), which inverted to near-white text-on-band in dark mode. */
  --band-dark:176.5 89.5% 11.2%;
  /* The always-LIGHT ink that rides on --band-dark (headings, nav wordmark, nav/hero/
     platform/assure/everywhere/about/pathways copy). Paired with --band-dark so the
     always-dark chrome is fully brand-reactive: a self-hosted brand overrides BOTH the
     band surface and its on-dark ink. Defaults to white, so the neutral build renders
     byte-identical to the old hardcoded #fff. Crucially it is a dedicated token, NOT
     --primary-foreground: that one flips to BLACK under [data-a11y-contrast=high] in
     dark/brand, which would turn every band's white text black-on-dark. --on-band-dark
     stays light in every theme + contrast mode, so the a11y contract holds. */
  --on-band-dark:0 0% 100%;
  /* The always-BRIGHT accent that rides on --band-dark for CTAs and icons on the dark
     chrome (the nav "Launch App" pill, the seal, the dark bands' links). Band-invariant
     like the pair above: the band is dark in every theme, so its accent must POP in every
     theme - it can't borrow --primary, which is Spearmint in the LIGHT theme and would sink
     into the band. Opal's Green Apple, the green for light on dark: 5.9:1 on Spearmint. */
  --band-accent:133 48.9% 53.9%;
  /* The ink on the lolly.work band, which sits on a light green wash in every theme. */
  --band-primary:var(--text);
  /* The brand face. lib/docs-landing.ts reads it in the in-app reader; declared here
     too so the name resolves on both surfaces instead of computing as invalid. */
  --brand-font:var(--font-brand);
  /* Titles and section headings: Outfit, as on the landing. The in-app reader keeps the
     active design system's own face. Scripts Outfit does not draw fall to the text face. */
  --docs-display:'Outfit',var(--font-brand);
  --docs-tint-1:#9ef1c2;--docs-tint-2:#ffe196;--docs-tint-3:#a5e0ff;--docs-tint-4:#e3ceff;--docs-tint-ink:#04352f;
  --col-cap:38rem;
}
/* Outside the layers, because the value above is: a layered rule loses to it. */
html[data-a11y-text="large"]{--a11y-fs:1.2}
/* Vietnamese headings are set in SUSE. Outfit lacks most of the letters (ả, ạ, ơ, ư and
   every one with two accents), so a heading would mix two faces. An English article on a
   Vietnamese page keeps Outfit. Outside the layers, like the value above. */
html:lang(vi){--docs-display:var(--font-brand)}
html:lang(vi) [lang="en"]{--docs-display:'Outfit',var(--font-brand)}
@media(prefers-reduced-motion:no-preference){@view-transition{navigation:auto}}
@layer base {
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
body{font-family:'SUSE',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:var(--text);background:var(--page);line-height:1.65}
a{color:var(--green);text-decoration:none}
a:hover{text-decoration:underline}
/* Safety net for inline icon SVGs: every one carries only a viewBox (no width/height),
   so without a scoped size rule it balloons to the CSS default 300×150 - or stretches to
   fill a flex/grid parent - and reads as an unfinished giant glyph. Default them to a
   text-sized square; sized contexts (.icon-*, .assure-card-ic, illustrations, …) override
   this with a more specific selector. Keeps a missing/renamed rule from ever ballooning. */
svg{width:1em;height:1em;flex:none}
code{font-family:'SUSE Mono','SF Mono','Fira Code',monospace;font-size:.875em;background:color-mix(in srgb,hsl(var(--foreground)) 6%,transparent);padding:.15em .35em;border-radius:4px}
/* A long token in running text (a URL, a flag list, an env var, a link whose text is
   an address) breaks where it must rather than widening the page. break-word, not
   anywhere: it breaks only a token that would overflow and leaves table columns their
   natural width, so a wide table keeps scrolling in its own frame. Visual only: a copy
   of the text is unchanged. Code blocks keep their own rules. */
.docs-content :not(pre)>code,.docs-content a{overflow-wrap:break-word}
/* Links in running text are underlined as well as coloured. Spearmint reads 13.3:1 on
   the page but only 1.4:1 against the Liquorice body text around it, so colour alone
   cannot mark a link (WCAG 1.4.1). The in-app reader underlines the same way (docs.css).
   Classed links are left alone: the one in running text is the .shot-try caption link,
   which carries its own quiet rest state and underlines on hover. */
.docs-content :is(p,li,td,dd)>a:not([class]){text-decoration:underline;text-underline-offset:.15em}
pre{background:var(--ui-color-surface-muted);color:hsl(var(--foreground));padding:1.25rem 1.5rem;border-radius:8px;overflow-x:auto;white-space:pre-wrap;overflow-wrap:anywhere;font-size:.875rem;line-height:1.5;margin-bottom:1.25rem; box-shadow: inset 0 .2rem .4rem #0002, 0 1px #fff2}
pre code{background:none;padding:0;color:inherit;font-size:1em}
h1,h2,h3,h4{line-height:1.25;font-weight:700}
h2{font-size:2rem;letter-spacing:0;font-weight:900;text-transform:uppercase}
p{margin-bottom:1.25rem}
ul{padding-inline-start:1.25rem;margin-bottom:1rem}
li{margin-bottom:.35rem}
blockquote{border-left:0;border-radius:1.25rem;padding:1.5rem 2rem;background:var(--pale);margin:2.5rem 0}
blockquote p{margin:0}
hr{border:none;border-top:1px solid var(--border);margin:2rem 0}
strong{font-weight:600}
}

@layer primitives {
${BUTTONS_CSS}
}
${CHROME_CSS}

@layer views {
/* ── The site bar (buildNav) ──────────────────────────────────────────────────
   The app's top row on the app's canvas (plan 277 step 3c, decision D14). Every
   control is --chrome-h tall and the gutter is --chrome-inset (tokens.css), and
   the ground is the one the app's bottom bar paints (the canvas at 82%, a blur,
   one hairline) in every theme. The ground is drawn by ::before, not by the bar,
   so the bar sets no backdrop filter of its own and the search results and the
   language menu, both position:fixed inside it, still place themselves against
   the viewport. --site-bar-h is the one height everything below the bar clears:
   the sticky rail, the band, the landing's quicknav and anchor scroll margins. */
:root{--site-bar-h:calc(var(--chrome-h) + 2 * var(--sp-4) + var(--safe-top) + 1px);--site-bar-inset:var(--chrome-inset)}
.site-bar{position:fixed;inset-block-start:0;inset-inline:0;z-index:100;display:flex;align-items:center;gap:var(--sp-5);box-sizing:border-box;min-height:var(--site-bar-h);padding:calc(var(--sp-4) + var(--safe-top)) var(--site-bar-inset) calc(var(--sp-4) + 1px);color:var(--ui-color-text-default)}
.site-bar::before{content:'';position:absolute;inset:0;z-index:-1;pointer-events:none;background:color-mix(in srgb,var(--ui-color-surface-canvas) 82%,transparent);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border-bottom:1px solid var(--ui-color-border-default);transition:opacity var(--ui-motion-overlay)}
/* The landing: over its hero the bar is its controls alone, like the app's
   floating top row, and it takes its ground once the hero has scrolled away
   (NAV_SOLID_JS adds .site-bar--solid). A translucent light ground over the dark
   hero read as a grey stripe. The hero is dark in every theme, so in Light the
   home pill and Launch App take the canvas surface the round buttons already
   have: light controls on the dark hero, and the primary fill again once the
   bar has its ground. Every control carries its own surface, so the hero can
   scroll under the bar on a phone too. */
.site-bar--over-hero:not(.site-bar--solid)::before{opacity:0}
[data-theme="light"] .site-bar--over-hero:not(.site-bar--solid) :is(.site-home,.site-launch){background:color-mix(in srgb,var(--ui-color-surface-canvas) 90%,transparent);color:var(--ui-color-text-default);border-color:transparent}
/* The hero carries its own Launch App in the same words and glyph, so while the
   hero is on screen the bar's copy steps aside; it returns once the hero's buttons
   have passed under the bar (NAV_SOLID_JS adds .site-bar--past-hero). */
.site-bar--over-hero:not(.site-bar--past-hero)>.site-launch{display:none}
/* Each reduced-motion rule in this site stylesheet comes twice, like the landing's:
   under the OS query, and as an html[data-a11y-motion="reduce"] twin for the app's
   Reduce motion switch, which THEME_INIT_SCRIPT carries onto these pages from the
   app's saved copy. A motion that only runs under no-preference is stopped by a twin
   of its own. tests/docs-site-motion.test.ts fails on a rule with one form only. */
@media(prefers-reduced-motion:reduce){.site-bar::before{transition:none}}
html[data-a11y-motion="reduce"] .site-bar::before{transition:none}
/* Skip to content: the app's skip link (base.css .skip-link), hidden with a clip
   until it takes focus, then pinned to the start corner above the bar. Its fill is
   the primary, from buttons.css's alias list. It targets the page's <main>. */
.skip-link{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
/* The fixed bar would cover the article's first line after the jump. */
#docs-main{scroll-margin-top:var(--site-bar-h)}
.skip-link:focus{position:fixed;top:0;inset-inline-start:0;z-index:200;width:auto;height:auto;clip-path:none;padding:8px 16px;font-size:var(--fs-lg);font-weight:600;border-end-end-radius:var(--radius);overflow:visible;text-decoration:none}
main[tabindex="-1"]:focus{outline:none}
/* On-page quick nav - a sticky jump bar under the top bar, on the landing only. */
html{scroll-behavior:smooth}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
html[data-a11y-motion="reduce"]{scroll-behavior:auto}
section[id]{scroll-margin-top:calc(var(--site-bar-h) + 2.65rem)}
/* Home: the app's back pill (components.css .tools-home) in the shared glass
   (buttons.css .btn--glass), holding the app's mark, the name and, on English
   pages, a quiet Beta chip. It pushes the rest of the row to the inline end. */
.site-home{display:inline-flex;align-items:center;gap:var(--sp-4);flex:none;margin-inline-end:auto;box-sizing:border-box;min-height:var(--chrome-h);padding-block:0;padding-inline:var(--sp-3) var(--sp-7);border:1px solid transparent;border-radius:calc(var(--radius) * 1.5);font-size:var(--fs-md);font-weight:600;line-height:1;color:var(--ui-color-text-default);text-decoration:none;white-space:nowrap;box-shadow:inset 0 -.1em 1em 1px hsl(var(--primary) / .22),0 .1em .3em #0002}
/* The six sections in the bar's middle, where the app keeps its view tabs (plan 354 D7).
   One line: on a narrow bar the row scrolls, and lib/docs-strip.ts fades an edge with
   tabs beyond it. From 48em down the menu's sheet carries the sections instead. */
.site-tabs{flex:1 1 auto;min-width:0;display:flex;justify-content:center}
.site-tabs .docs-pathways{--strip-fade-start:0px;--strip-fade-end:0px;flex-wrap:nowrap;min-width:0;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;padding-block:2px;-webkit-mask-image:linear-gradient(to right,transparent,black var(--strip-fade-start),black calc(100% - var(--strip-fade-end)),transparent);mask-image:linear-gradient(to right,transparent,black var(--strip-fade-start),black calc(100% - var(--strip-fade-end)),transparent)}
.site-tabs .docs-pathways::-webkit-scrollbar{display:none}
.site-tabs .docs-pathways[data-strip-edges~="start"]{--strip-fade-start:2rem}
.site-tabs .docs-pathways[data-strip-edges~="end"]{--strip-fade-end:2rem}
[dir="rtl"] .site-tabs .docs-pathways{-webkit-mask-image:linear-gradient(to left,transparent,black var(--strip-fade-start),black calc(100% - var(--strip-fade-end)),transparent);mask-image:linear-gradient(to left,transparent,black var(--strip-fade-start),black calc(100% - var(--strip-fade-end)),transparent)}
.site-home:hover{background:hsl(var(--primary) / .16);box-shadow:inset 0 0 0 1px hsl(var(--primary) / .34);text-decoration:none}
.site-home:focus-visible{outline:2px solid var(--ui-color-focus-ring);outline-offset:2px}
.site-home img{display:block;width:calc(26px * var(--a11y-fs));height:calc(26px * var(--a11y-fs));border-radius:var(--radius-round)}
/* Beta: English pages only (see buildNav) and deliberately not a t() key, so it
   comes straight back out once the docs are no longer a draft. The tint the app
   gives a chosen row, not an alarm red. */
.site-beta{font-size:var(--fs-2xs);font-weight:700;letter-spacing:.04em;text-transform:uppercase;padding:2px 7px;border-radius:var(--ui-radius-pill);background:var(--ui-color-selection-surface);color:var(--ui-color-action-primary)}
:is([data-theme="dark"],[data-theme="brand"]) .site-beta{color:var(--ui-color-text-default)}
/* The round buttons are the shared .site-fab (docs-chrome.css). Language keeps
   its own glyph a little larger; Theme shows the active theme's glyph. */
.lang-fab-wrap{display:contents}
.site-fab--lang svg{width:calc(20px * var(--a11y-fs));height:calc(20px * var(--a11y-fs))}
.site-fab--theme .icon-moon,.site-fab--theme .icon-brand{display:none}
[data-theme="dark"] .site-fab--theme .icon-sun,[data-theme="brand"] .site-fab--theme .icon-sun{display:none}
[data-theme="dark"] .site-fab--theme .icon-moon,[data-theme="brand"] .site-fab--theme .icon-brand{display:block}
.site-fab--search{display:none}
/* Pressed and current states the system colours would otherwise flatten. */
@media(forced-colors:active){.site-sheet .profile-menu-seg[aria-pressed="true"]{outline:2px solid Highlight;outline-offset:-2px}.site-sheet .site-sheet-sections .docs-pathway.active{outline:2px solid Highlight;outline-offset:-2px}.docs-edition{border:1px solid ButtonText}}
/* Launch App: the app's primary button (buttons.css .btn.btn--primary, the shape
   of the bottom bar's Verify) with the app's arrow, mirrored for right-to-left. */
.site-launch{display:inline-flex;align-items:center;justify-content:center;gap:6px;flex:none;box-sizing:border-box;min-height:var(--chrome-h);font-weight:600}
.site-launch:hover{text-decoration:none}
.site-launch svg{width:calc(15px * var(--a11y-fs));height:calc(15px * var(--a11y-fs))}
[dir="rtl"] .site-launch svg{transform:scaleX(-1)}
/* The way back (ORIGIN_SCRIPT), beside Launch App: the back arrow and the name of the
   app view this tab came from, cut short with an ellipsis when it is long. Hidden
   until the script finds one. */
/* The same pill as the Lolly home button opposite (.site-home): glass, the bar's
   radius, the inset glow and the drop, so the bar's two pills read as one pair. */
.site-return{display:inline-flex;align-items:center;gap:var(--sp-3);flex:0 1 auto;min-width:0;box-sizing:border-box;min-height:var(--chrome-h);padding-inline:var(--sp-6);border:1px solid transparent;border-radius:calc(var(--radius) * 1.5);font-size:var(--fs-md);font-weight:600;line-height:1;color:var(--ui-color-text-default);text-decoration:none;white-space:nowrap;box-shadow:inset 0 -.1em 1em 1px hsl(var(--primary) / .22),0 .1em .3em #0002}
.site-return[hidden]{display:none}
.site-return:hover{text-decoration:none}
.site-return svg{flex:none;width:calc(15px * var(--a11y-fs));height:calc(15px * var(--a11y-fs))}
[dir="rtl"] .site-return svg{transform:scaleX(-1)}
.site-return-label{display:block;max-width:14em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

/* Language menu: the app's language popover (topbar.css .lang-menu, the same
   role tokens), a raised card with the sort tabs and one column of languages.
   LANG_PICKER_SCRIPT places it under whichever button opened it. */
.lang-menu{position:fixed;z-index:120;box-sizing:border-box;width:min(272px,calc(100vw - 16px));max-height:70vh;overflow:hidden;padding:6px;display:flex;flex-direction:column;gap:2px;background:var(--ui-color-surface-raised);color:var(--ui-color-text-default);border:1px solid transparent;border-radius:var(--ui-radius-card);box-shadow:var(--ui-elevation-floating)}
.lang-menu[hidden]{display:none}
@media(prefers-reduced-motion:no-preference){.lang-menu:not([hidden]){animation:site-pop-in var(--ui-motion-overlay) var(--ui-motion-standard) both}}
html[data-a11y-motion="reduce"] .lang-menu:not([hidden]){animation:none}
@keyframes site-pop-in{from{opacity:0;transform:translateY(-6px) scale(.98)}to{opacity:1;transform:none}}
.lang-sort-tabs{display:flex;gap:2px;padding:3px;margin-bottom:4px;flex:none;background:color-mix(in srgb,var(--ui-color-surface-muted) 50%,transparent);border-radius:var(--ui-radius-pill)}
.lang-sort-tab{flex:1 1 auto;white-space:nowrap;padding:4px 8px;border:0;cursor:pointer;background:transparent;color:var(--ui-color-text-muted);font-family:var(--font-mono);font-size:calc(10.5px * var(--a11y-fs));letter-spacing:.04em;border-radius:var(--ui-radius-pill);transition:background var(--ui-motion-feedback),color var(--ui-motion-feedback)}
.lang-sort-tab:hover{color:var(--ui-color-text-default)}
.lang-sort-tab[aria-selected=true]{background:var(--ui-color-surface-raised);color:var(--ui-color-text-default);font-weight:700;box-shadow:var(--ui-elevation-control)}
.lang-sort-tab:focus-visible{outline:2px solid var(--ui-color-focus-ring);outline-offset:1px}
.lang-menu-list{display:flex;flex-direction:column;gap:2px;flex:1 1 auto;min-height:0;overflow-y:auto}
.lang-menu-item{display:flex;align-items:center;gap:10px;width:100%;padding:8px 10px;border:0;border-radius:var(--ui-radius-panel);background:transparent;color:var(--ui-color-text-default);font:inherit;font-size:calc(13.5px * var(--a11y-fs));font-weight:500;text-align:start;cursor:pointer}
.lang-menu-flags{flex:0 0 auto;display:inline-flex;align-items:center;place-content:flex-end;gap:3px;min-width:4em;font-size:var(--fs-xl);line-height:1;filter:drop-shadow(0 1px 1.5px rgba(0,0,0,.35))}
.lang-menu-name{flex:1 1 auto;min-width:0}
.lang-menu-item:hover{background:var(--ui-color-surface-muted)}
.lang-menu-item:focus-visible{outline:2px solid var(--ui-color-focus-ring);outline-offset:-2px}
.lang-menu-item[aria-checked=true]{background:var(--ui-color-selection-surface);color:var(--ui-color-action-primary);font-weight:700}

/* ── The phone menu (buildNav's <details class="site-menu">) ─────────────────
   A native disclosure, so it opens without JavaScript. Its sheet is the app's
   profile menu (topbar.css .profile-menu and its rows, the same role tokens),
   navigation first: the documentation sections, then this section's pages and
   this page's headings as the shared disclosures, then the theme segment,
   Language with the current language as a badge and GitHub, and Launch App at
   the foot. Shown below 48em, where the rail folds away; between 40em and 48em
   the bar still shows the theme, Language, GitHub and Launch App, so the sheet
   leaves them out and no control appears twice. HAMBURGER_SCRIPT closes it on
   Escape, an outside tap, a link tap, or focus moving out of it. */
.site-menu{position:relative;display:none;flex:none}
.site-menu>summary{list-style:none}
.site-menu>summary::-webkit-details-marker{display:none}
.site-menu>summary::marker{content:''}
.site-menu>summary>span{display:flex}
.site-menu[open]>summary .site-menu-open,.site-menu:not([open])>summary .site-menu-close{display:none}
/* scroll-padding keeps a row that takes focus clear of the sticky Launch App
   (WCAG technique C43), so keyboard focus is never drawn under it. */
.site-sheet{position:absolute;inset-inline-end:0;top:calc(100% + var(--sp-5));z-index:110;box-sizing:border-box;width:min(340px,calc(100vw - 24px));max-height:calc(100vh - var(--site-bar-h) - 16px);max-height:calc(100dvh - var(--site-bar-h) - 16px);overflow-y:auto;overscroll-behavior:contain;scroll-padding-block-end:calc(var(--chrome-h) + 1.5rem);padding:8px;display:flex;flex-direction:column;gap:4px;background:var(--ui-color-surface-raised);color:var(--ui-color-text-default);border:1px solid transparent;border-radius:var(--ui-radius-card);box-shadow:var(--ui-elevation-floating)}
@media(prefers-reduced-motion:no-preference){.site-menu[open] .site-sheet{animation:site-pop-in var(--ui-motion-overlay) var(--ui-motion-standard) both;transform-origin:top right}[dir="rtl"] .site-menu[open] .site-sheet{transform-origin:top left}}
html[data-a11y-motion="reduce"] .site-menu[open] .site-sheet{animation:none}
.site-sheet .profile-menu-theme{display:flex;gap:2px;padding:3px;margin-bottom:4px;border:1px solid transparent;border-radius:var(--ui-radius-pill);background:var(--ui-color-surface-muted)}
.site-sheet .profile-menu-seg{flex:1;display:flex;align-items:center;justify-content:center;padding:8px 6px;border:0;border-radius:var(--ui-radius-pill);background:transparent;color:var(--ui-color-text-muted);font:inherit;line-height:1.2;cursor:pointer;transition:background var(--ui-motion-feedback),color var(--ui-motion-feedback)}
.site-sheet .profile-menu-seg svg{width:calc(18px * var(--a11y-fs));height:calc(18px * var(--a11y-fs))}
.site-sheet .profile-menu-seg:hover{color:var(--ui-color-text-default)}
.site-sheet .profile-menu-seg[aria-pressed="true"]{background:var(--ui-color-surface-raised);color:var(--ui-color-text-default);box-shadow:var(--ui-elevation-control)}
.site-sheet .profile-menu-seg:focus-visible{outline:2px solid var(--ui-color-focus-ring);outline-offset:2px}
.site-sheet .profile-menu-item{display:flex;align-items:center;justify-content:space-between;gap:12px;box-sizing:border-box;width:100%;min-height:var(--ui-size-target);padding:11px 12px;border:0;border-radius:var(--ui-radius-panel);background:transparent;color:var(--ui-color-text-default);font:inherit;font-size:var(--fs-lg);font-weight:500;line-height:1.3;text-align:start;text-decoration:none;cursor:pointer}
.site-sheet .profile-menu-item:hover{background:var(--ui-color-surface-muted);text-decoration:none}
.site-sheet .profile-menu-item:focus-visible{outline:2px solid var(--ui-color-focus-ring);outline-offset:-2px}
.site-sheet .profile-menu-item svg{flex:none;width:calc(15px * var(--a11y-fs));height:calc(15px * var(--a11y-fs));color:var(--ui-color-text-muted)}
[dir="rtl"] .site-sheet .profile-menu-item svg{transform:scaleX(-1)}
.site-sheet .profile-menu-count{min-width:calc(20px * var(--a11y-fs));height:calc(18px * var(--a11y-fs));padding:0 6px;display:inline-flex;align-items:center;justify-content:center;font-size:var(--fs-xs);font-weight:700;line-height:1;color:var(--ui-color-action-on-primary);background:var(--ui-color-action-primary);border-radius:var(--ui-radius-panel);white-space:nowrap}
.site-sheet-rule{border:0;border-top:1px solid var(--ui-color-border-default);margin:4px}
.site-sheet .docs-compact-nav{display:grid;gap:4px}
.site-sheet .docs-compact-nav .doc-details{margin:0}
.site-sheet .docs-compact-nav .doc-details-body{padding-block:0 8px;padding-inline:8px}
/* The sections open the sheet, as rows: the chosen tint behind the current one
   and a 2px primary line under its label (under the words, not an edge on the
   rounded row). The label keeps the text colour, for contrast on every theme. */
.site-sheet-sections{display:flex;flex-direction:column;gap:2px}
.site-sheet .docs-pathway{display:flex;align-items:center;min-height:40px;padding:.35rem .75rem;border:0;border-radius:var(--ui-radius-control);color:var(--ui-color-text-default);font-weight:500}
.site-sheet .docs-pathway:hover{background:var(--ui-color-surface-muted)}
.site-sheet .docs-pathway.active{background:var(--ui-color-selection-surface);font-weight:600;text-decoration:underline 2px var(--ui-color-action-primary);text-underline-offset:.4em}
.site-sheet-tools{display:flex;flex-direction:column;gap:4px}
/* Launch App closes the sheet and stays in reach at its foot while a long page
   list scrolls under it, with a band of the sheet's own surface around it. */
.site-sheet .site-launch{position:sticky;bottom:0;z-index:1;width:100%;margin-block-start:4px;box-shadow:var(--ui-effect-bevel),var(--ui-elevation-control),0 0 0 8px var(--ui-color-surface-raised)}
/* A short window (a phone on its side, 400% zoom): a pinned footer would take too
   much of it, so Launch App scrolls with the list. */
@media(max-height:500px){.site-sheet{scroll-padding-block-end:0}.site-sheet .site-launch{position:static}}

/* The row folds the app's way, in three steps: the search field becomes a round
   button, the menu arrives as the rail goes, then the theme, Language, GitHub and
   Launch App move into the menu and the Beta chip goes. The mark goes last. The
   steps are in em (62.5, 48, 40 and 22.5em are 1000, 768, 640 and 360px at the
   default text size), so a reader who raised the browser's text size gets the
   folded row early instead of a row that runs past the window. */
@media(max-width:62.5em){
  .site-bar .docs-search{display:none}
  .site-fab--search{display:inline-flex}
  .site-bar.is-searching .docs-search{display:flex;position:absolute;inset-inline:var(--site-bar-inset);inset-block:calc(var(--sp-4) + var(--safe-top)) calc(var(--sp-4) + 1px);z-index:2}
  .site-bar.is-searching .docs-search-input{inline-size:100%}
}
/* The same fold when the sections need the field's room (DOCS_SEARCH_SCRIPT sets
   .site-bar--tight from the sections' own width). */
.site-bar--tight .docs-search{display:none}
.site-bar--tight .site-fab--search{display:inline-flex}
.site-bar--tight.is-searching .docs-search{display:flex;position:absolute;inset-inline:var(--site-bar-inset);inset-block:calc(var(--sp-4) + var(--safe-top)) calc(var(--sp-4) + 1px);z-index:2}
.site-bar--tight.is-searching .docs-search-input{inline-size:100%}
@media(max-width:48em){.site-menu{display:block}.site-tabs{display:none}}
@media(min-width:40.0625em){.site-sheet-tools,.site-sheet .site-launch{display:none}}
@media(max-width:40em){
  :root{--site-bar-inset:var(--sp-6)}
  .site-bar{gap:var(--sp-4)}
  .site-fab--theme,.site-fab--lang,.site-fab--github,.site-bar>.site-launch,.site-beta{display:none}
  /* A reader who came from the app keeps the way back in the bar on a phone: one
     press, not the menu. Launch App waits in the menu. */
  .site-return{padding-inline:var(--sp-5)}
  .site-return-label{max-width:8em}
}
@media(max-width:22.5em){.site-home img{display:none}.site-home{padding-inline:var(--sp-7)}}

/* Docs layout */
.docs-wrap{display:grid;grid-template-columns:13.75rem 1fr;max-width:73.75rem;margin:0 auto;min-height:calc(100vh - 3.5rem - 60px)}
.docs-sidebar{padding:2rem 1.25rem;position:sticky;top:var(--site-bar-h);height:calc(100vh - var(--site-bar-h));overflow-y:auto}
/* The rail has three tiers and they have to be told apart at a glance: the
   PATHWAY is a name (18px, the display face, full ink), a GROUP LABEL is the words
   as written over a run of links (13px, semibold, muted), and a LINK is the thing
   you click (14px, regular). Space and weight tell them apart, with no rules, frames
   or capitals. See buildSidebar for the other
   half of this: a first group whose label only repeats the pathway is dropped. */
.sidebar-label{font-size:.8125rem;color:var(--muted);font-weight:600;line-height:1.35;margin:2rem 0 .5rem}
.sidebar-label:first-child{margin-top:0}
/* The rail's folds (buildSidebar): each group is a native disclosure whose summary is
   the group's eyebrow, open where the current page is. The summary keeps the eyebrow's
   type and gains the chevron the sitemap uses; the gap above it is the group break. */
.sidebar-group{margin-top:1rem}
.sidebar-group>summary.sidebar-label{display:flex;align-items:center;justify-content:space-between;gap:.5rem;min-height:32px;margin:0 0 .25rem;padding:0 .5rem;border-radius:5px;cursor:pointer;list-style:none}
.sidebar-group>summary::-webkit-details-marker{display:none}
.sidebar-group>summary:hover{background:var(--pale);color:var(--text)}
.sidebar-group>summary:focus-visible{outline:2px solid var(--ui-color-focus-ring);outline-offset:2px}
.sidebar-chev{display:inline-flex;flex:none;width:1em;height:1em;transform:rotate(90deg);transition:transform var(--ui-motion-feedback)}
.sidebar-chev svg{width:100%;height:100%}
.sidebar-group[open]>summary .sidebar-chev{transform:rotate(270deg)}
@media(prefers-reduced-motion:reduce){.sidebar-chev{transition:none}}
html[data-a11y-motion="reduce"] .sidebar-chev{transition:none}
@media(pointer:coarse){.sidebar-group>summary.sidebar-label{min-height:var(--ui-size-target)}}
/* Docs search - in the TOPBAR, not the rail. It sits with the other whole-site
   controls (language, theme, launch) because it acts on the whole site: the rail
   answers "what is there", the box answers "where is the thing I already know I
   want", and that second question does not belong inside the first question's list.
   It is also where readers look for it.

   Logical properties throughout so the Arabic build mirrors without a second rule
   set. The field is the app's own search field (gallery.css .gallery-search: its
   padding, type size, canvas fill, hairline and focus colour, and its magnifier),
   as tall as every other control in the bar. Below 1000px it folds into a round
   button that opens it over the bar (the site bar block above, DOCS_SEARCH_SCRIPT). */
.docs-search{position:relative;flex:none;display:flex;align-items:center}
.docs-search-icon{position:absolute;inset-inline-start:11px;top:50%;transform:translateY(-50%);display:flex;color:var(--ui-color-text-muted);pointer-events:none}
.docs-search-icon svg{width:var(--fs-xl);height:var(--fs-xl)}
.docs-search-input{inline-size:15rem;box-sizing:border-box;min-height:var(--chrome-h);padding:8px 34px;font:inherit;font-size:var(--fs-md);
  color:var(--ui-color-text-default);background:var(--ui-color-surface-canvas);border:1px solid var(--ui-color-border-default);border-radius:var(--radius);
  outline:none;transition:border-color var(--ui-motion-feedback)}
.docs-search-input::placeholder{color:var(--ui-color-text-muted);opacity:1}
.docs-search-input:focus{border-color:var(--ui-color-focus-ring)}
/* The app restores a 2px ring on its own field for keyboard readers (a11y.css:
   the tinted 1px border alone is too faint), and so does this one. */
.docs-search-input:focus-visible{outline:2px solid var(--ui-color-focus-ring);outline-offset:2px}
/* The app's clear control (gallery.css .gallery-search-clear) in place of the
   browser's own glyph. Below 1000px, with the field open over the bar, it stays
   visible and closes the field when there is nothing to clear. */
.docs-search-input::-webkit-search-cancel-button{-webkit-appearance:none;appearance:none;display:none}
.docs-search-clear{position:absolute;inset-inline-end:6px;top:50%;transform:translateY(-50%);width:calc(24px * var(--a11y-fs));height:calc(24px * var(--a11y-fs));display:inline-flex;align-items:center;justify-content:center;padding:0;border:0;border-radius:var(--radius-round);background:transparent;color:var(--ui-color-text-muted);font:inherit;font-size:var(--fs-md);line-height:1;cursor:pointer;transition:background var(--ui-motion-feedback),color var(--ui-motion-feedback)}
.docs-search-clear[hidden]{display:none}
.docs-search-clear:hover{background:var(--ui-color-surface-muted);color:var(--ui-color-text-default)}
.docs-search-clear:focus-visible{outline:2px solid var(--ui-color-focus-ring);outline-offset:1px}
/* FIXED, not absolute, so the panel is never clipped by the bar and can be wider
   than the field it hangs from. Fixed escapes the bar because nothing on the
   ancestor chain establishes a containing block (no transform, no filter, and the
   bar's blur is drawn by its ::before, not by the bar), and the script positions
   it from the input's rect on scroll and resize.

   Width: wide enough for a result to read as three lines of prose rather than a
   column of single words. It is a floating overlay anchored to the field, so it is
   free to be wider than whatever it hangs from. */
.docs-search-results{position:fixed;z-index:110;inline-size:min(30rem,calc(100vw - 2rem));max-height:min(60vh,28rem);overflow-y:auto;background:hsl(var(--popover));border:1px solid transparent;border-radius:10px;box-shadow:0 10px 34px #00000026;padding:.25rem}
/* A hit is explicitly a flex COLUMN rather than a block. It used to be a block that
   had to out-specify the rail's .docs-sidebar a{display:flex} - and when that
   fight was lost the three spans became flex items in a ROW, so every result was
   three narrow columns of one-word-per-line text. The panel no longer lives in the
   rail, but declaring the axis means the layout cannot be decided by whichever
   ancestor rule happens to win a specificity contest later. */
.docs-search-hit{display:flex;flex-direction:column;align-items:stretch;padding:.5rem .6rem;border-radius:7px;color:var(--text)}
.docs-search-hit .hit-h{font-size:.875rem;font-weight:600;color:var(--dark);line-height:1.35}
.docs-search-hit .hit-c{font-size:.6875rem;color:var(--green);margin-top:.1rem}
.docs-search-hit .hit-x{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:.8125rem;color:var(--muted);margin-top:.25rem;line-height:1.45}
/* A page that is still in English has the same small EN as its sidebar row
   (docs-language.css), at the end of the result's first line. */
.docs-search-hit[hreflang="en"]{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:.75rem}
.docs-search-hit[hreflang="en"]>span{grid-column:1}
.docs-search-hit[hreflang="en"]::after{content:"EN";content:"EN" / var(--docs-english,"English");grid-area:1/2;align-self:center;color:var(--muted);font-size:.6875rem}
.docs-search-hit:hover,.docs-search-hit.is-active{background:var(--pale);text-decoration:none}
.docs-search-empty{padding:.6rem .55rem;font-size:.8125rem;color:var(--muted)}
[data-theme="dark"] .docs-search-results{background:hsl(var(--popover));box-shadow:0 10px 34px #0000008c}
/* --dark is NOT remapped by the [data-theme="dark"] theme (it overrides --text/--muted/--border
   /--pale only), so every var(--dark) foreground is near-black on the dark panel.
   The docs headings solve it the same way one block up: repoint to --text. */
[data-theme="dark"] .docs-search-hit .hit-h{color:var(--text)}
/* The specification rail (docs/spec-pages.ts): the chapter list a reader gets in
   place of the pathway rail, and the current chapter's headings under it. It wears
   .docs-sidebar, so everything but the number column and the heading list is
   already settled by the rules above and below. */
.spec-rail .spec-n{flex:none;width:1.5em;font-size:.75rem;font-variant-numeric:tabular-nums;color:var(--muted);padding-top:.15em}
.spec-rail a.active .spec-n{color:inherit;opacity:.8}
.spec-heads{list-style:none;margin-block:.15rem .6rem;margin-inline:1.25rem 0;padding-inline-start:.6rem}
.spec-heads a{font-size:.8125rem;color:var(--muted);padding:.2rem .5rem}
.spec-heads a.is-sub{padding-inline-start:1.1rem}
.sidebar-pathway{font:560 1.125rem/1.3 var(--docs-display);color:var(--dark);margin-top:2rem;margin-bottom:.5rem;padding-bottom:.25rem}
/* The heading is the section's hub page, a link (plan 354); out-specify the rail's row rule. */
.docs-sidebar a.sidebar-pathway{display:block;margin-top:0;padding:0 .5rem .25rem;border-radius:0;font-size:1.125rem;color:var(--dark)}
.docs-sidebar a.sidebar-pathway:hover{color:var(--green);background:none}
.docs-sidebar a.sidebar-pathway.active{color:var(--green);background:none}
.docs-sidebar a{display:flex;align-items:flex-start;gap:.5rem;padding:.35rem .5rem;font-size:.875rem;color:var(--text);border-radius:var(--radius-md,8px)}
.docs-sidebar a:hover{color:var(--green);background:var(--pale);text-decoration:none}
.docs-sidebar a.active{color:var(--green);font-weight:600;background:hsl(var(--card))}
/* Sidebar glyphs. Quiet by default so the LABEL still leads and the icon is the
   second cue rather than a competing one; they take the link's colour on hover and
   when active, so the row reads as one object. Fixed 1.05em box + flex-start keeps
   a two-line label aligned to the glyph's first line, not centred against it. */
.docs-sidebar a .sidebar-ic{flex:none;width:1.05em;height:1.05em;margin-top:.12em;color:var(--muted);opacity:.75}
.docs-sidebar a .sidebar-ic svg{width:100%;height:100%;display:block}
.docs-sidebar a:hover .sidebar-ic,.docs-sidebar a.active .sidebar-ic{color:inherit;opacity:1}
/* Two pages keep a hue of their own (see buildSidebar): AI and Inclusive Design.
   It is carried by a SOFT TINTED ROW, not a bright glyph - a saturated purple or
   pink sitting next to the site green read as two brands arguing rather than one
   system with an accent. The tint does the signalling, the glyph just picks it up,
   and both hues are desaturated toward the palette's own muted register so the
   column still reads green-first. Same landmark, no fight. */
.docs-sidebar a:has(.sidebar-ic.is-ai){background:#f5f2fd}
.docs-sidebar a:has(.sidebar-ic.is-inclusive){background:#fdf1f7}
.docs-sidebar a .sidebar-ic.is-ai{color:#6f5cc6;opacity:1}
.docs-sidebar a .sidebar-ic.is-inclusive{color:#c14b83;opacity:1}
/* Hover and active keep the row in its own hue instead of snapping to green -
   a landmark that changes colour when you touch it stops being a landmark. */
.docs-sidebar a:hover:has(.sidebar-ic.is-ai),.docs-sidebar a.active:has(.sidebar-ic.is-ai){background:#ece6fb;color:#5b4aab}
.docs-sidebar a:hover:has(.sidebar-ic.is-inclusive),.docs-sidebar a.active:has(.sidebar-ic.is-inclusive){background:#fbe3ef;color:#a83c6f}
.docs-sidebar a:hover .sidebar-ic.is-ai,.docs-sidebar a.active .sidebar-ic.is-ai{color:#5b4aab}
.docs-sidebar a:hover .sidebar-ic.is-inclusive,.docs-sidebar a.active .sidebar-ic.is-inclusive{color:#a83c6f}
/* Dark mode: a tint, not a fill - low-alpha over the near-black page so the row
   glows rather than becoming a slab, and the glyph lifts to stay legible. */
/* AI/inclusive sidebar chips: the base rules paint a light lilac/pink chip with
   dark ink, which on a dark ground (dark AND brand) would be light-link-text on
   a light chip. Brand has no overrides of its own, so it takes the dark chip
   treatment too. */
[data-theme="dark"] .docs-sidebar a:has(.sidebar-ic.is-ai),[data-theme="brand"] .docs-sidebar a:has(.sidebar-ic.is-ai){background:rgba(139,124,246,.13)}
[data-theme="dark"] .docs-sidebar a:has(.sidebar-ic.is-inclusive),[data-theme="brand"] .docs-sidebar a:has(.sidebar-ic.is-inclusive){background:rgba(244,114,182,.12)}
[data-theme="dark"] .docs-sidebar a .sidebar-ic.is-ai,[data-theme="brand"] .docs-sidebar a .sidebar-ic.is-ai{color:#b9a8f7}
[data-theme="dark"] .docs-sidebar a .sidebar-ic.is-inclusive,[data-theme="brand"] .docs-sidebar a .sidebar-ic.is-inclusive{color:#f2a9c9}
[data-theme="dark"] .docs-sidebar a:hover:has(.sidebar-ic.is-ai),[data-theme="dark"] .docs-sidebar a.active:has(.sidebar-ic.is-ai),[data-theme="brand"] .docs-sidebar a:hover:has(.sidebar-ic.is-ai),[data-theme="brand"] .docs-sidebar a.active:has(.sidebar-ic.is-ai){background:rgba(139,124,246,.2);color:#cbbdff}
[data-theme="dark"] .docs-sidebar a:hover:has(.sidebar-ic.is-inclusive),[data-theme="dark"] .docs-sidebar a.active:has(.sidebar-ic.is-inclusive),[data-theme="brand"] .docs-sidebar a:hover:has(.sidebar-ic.is-inclusive),[data-theme="brand"] .docs-sidebar a.active:has(.sidebar-ic.is-inclusive){background:rgba(244,114,182,.19);color:#ffc2dd}
[data-theme="dark"] .docs-sidebar a:hover .sidebar-ic.is-ai,[data-theme="dark"] .docs-sidebar a.active .sidebar-ic.is-ai,[data-theme="brand"] .docs-sidebar a:hover .sidebar-ic.is-ai,[data-theme="brand"] .docs-sidebar a.active .sidebar-ic.is-ai{color:#cbbdff}
[data-theme="dark"] .docs-sidebar a:hover .sidebar-ic.is-inclusive,[data-theme="dark"] .docs-sidebar a.active .sidebar-ic.is-inclusive,[data-theme="brand"] .docs-sidebar a:hover .sidebar-ic.is-inclusive,[data-theme="brand"] .docs-sidebar a.active .sidebar-ic.is-inclusive{color:#ffc2dd}
/* Icon bullet lists (the <!--i:key--> md marker - policy pages). Logical
   properties so the Arabic build mirrors correctly. */
.docs-content ul.icon-list{list-style:none;padding-inline-start:0;display:flex;flex-direction:column;gap:.9rem}
.docs-content ul.icon-list>li.ic{display:flex;align-items:flex-start;gap:.75rem}
/* The text column may shrink below its longest word, so a long link or code token
   breaks instead of pushing the page sideways (a flex item keeps its min-content). */
.docs-content ul.icon-list>li.ic>span:not(.li-icon){min-width:0}
/* Technology marks (the <!--l:key--> md marker - docs/logos.ts). Sized in em so a
   mark tracks whatever text it sits in, capped so it cannot become an illustration,
   and nudged onto the baseline the way an inline image needs to be. Muted by default
   at the same weight the sidebar glyphs use: these are landmarks for the eye, not a
   second reading of the sentence. Slightly OVER 1em (1.1) on purpose - these marks
   are dense little pictures, and at exactly the type size they read as smudges.

   HEADINGS CARRY NO MARKS. A heading is the page's own name for a section and the
   thing a reader scans to navigate by; a glyph in front of it competes for that job.
   Where a section really is about a technology, the marks go ABOVE it as a block
   (.doc-logo-block) instead, and the heading keeps its line to itself.

   Colour is deliberately just currentColor at reduced opacity - no per-brand fills.
   The site colours exactly two glyph families on purpose (the AI and inclusive-design
   sidebar rows); twenty brand palettes down a build page would be a carnival, and
   every mark here is someone else's trademark, which is not ours to restyle. If one
   ever earns its colour, it is one rule against [data-logo="key"]. */
.doc-logo{display:inline-block;width:1.1em;height:1.1em;max-width:1.35em;max-height:1.35em;vertical-align:-.18em;margin-inline-end:.3em;opacity:.75}
.doc-logo svg{width:100%;height:100%;display:block}
/* A mark inside a table cell carries the row, so it keeps full presence. */
.docs-content td .doc-logo{opacity:.85}
/* The block form (<!--lb:a b--> on its own line, before a major heading): the same
   marks given air and scale, so scrolling past one reads as arriving somewhere.
   Centred, generous margin above and below, and still monochrome - the size is what
   makes it an event, not colour. Sized in px rather than em: this row belongs to the
   PAGE's rhythm, not to the type around it, and every block should be the same size
   on every page. */
.doc-logo-block{display:flex;justify-content:center;align-items:center;gap:1.5rem;margin:3rem 0 1rem;padding-top:1.5rem;color:var(--muted)}
.doc-logo-block>.doc-logo-mark{opacity:.55}
/* The row opens its section, with the heading directly beneath it. */
.docs-content .doc-logo-block+h2{border-top:0;padding-top:0;margin-top:0;text-align:center}
.doc-logo-mark{display:block;width:44px;height:44px}
.doc-logo-mark svg{width:100%;height:100%;display:block}
@media(max-width:600px){.doc-logo-block{gap:1.1rem;margin:2rem 0 1.25rem;padding-top:2rem}.doc-logo-mark{width:36px;height:36px}}
/* Two columns from a ::: cols fence. The pairing IS the argument on
   /info/status-quo - what happened on the left, what it cost on the right - so the
   two read together rather than one after the other. Below 900px they stack, which
   keeps the reading order intact because the source order is already correct. */
.md-cols{display:grid;grid-template-columns:1fr 1fr;gap:1.75rem 3rem;margin:2rem 0 2.5rem}
/* A long code line scrolls inside its column rather than widening the page. */
.md-cols>*{min-width:0}
.md-cols .md-col>h2:first-child{margin-top:0;font-size:1.25rem}
.md-cols .md-col>ul{margin-bottom:0}
.md-cols .md-col li{font-size:.9375rem}
@media(max-width:900px){.md-cols{grid-template-columns:1fr;gap:2.25rem}}
/* A ::: timeline fence draws its icon list as a sequence: a rail joining each step,
   the way the change history in Verify draws a file's steps. Same visual grammar for
   the same idea - things that happened, in order. Used for the frictions we all
   accumulated, and for the rogue-agent scenario walked step by step. Sequences only:
   a set of causes or commitments stays a plain icon list, because a rail between
   unordered things says something untrue about them. */
.md-timeline .icon-list{position:relative;gap:1.35rem}
.md-timeline .icon-list>li.ic{position:relative;padding-bottom:.1rem}
.md-timeline .icon-list>li.ic .li-icon{position:relative;z-index:1;
  width:2rem;height:2rem;flex:none;display:grid;place-items:center;border-radius:999px;
  background:var(--pale);color:var(--text)}
.md-timeline .icon-list>li.ic .li-icon svg{width:1rem;height:1rem}
/* The rail: drawn from each item down to the next, so it stops cleanly at the last
   one instead of trailing into whitespace. */
.md-timeline .icon-list>li.ic:not(:last-child)::before{content:'';position:absolute;
  inset-inline-start:1rem;top:2rem;bottom:-1.35rem;width:1.5px;background:var(--border)}
@media(max-width:640px){.md-timeline .icon-list>li.ic .li-icon{width:1.75rem;height:1.75rem}
  .md-timeline .icon-list>li.ic:not(:last-child)::before{inset-inline-start:.875rem;top:1.75rem}}
.li-icon{flex-shrink:0;width:1.35rem;height:1.35rem;margin-top:.2rem;color:var(--green)}
.li-icon svg{width:100%;height:100%;display:block}
/* Etiquette icons (eti-<slug>, docs/etiquette-icons.ts) take their two colours from the
   reading stylesheet (docs-components.css), which both readers share, so an icon on /info
   and the same icon in the app follow the theme the same way. */
/* The terminal's colours (docs-components.css) read the app's syntax roles. On Opal's light
   theme the primary is Spearmint, which on the Avocado code panel sits a shade from the ink,
   so flags, variables and placeholder tints take Spearmint lifted toward Green Apple (5.3:1
   on the panel) and comments and punctuation a lighter grey (5.1:1). The command keeps
   Spearmint, in bold. Dark and Brand keep their roles, and High contrast keeps the app's. */
html:not([data-theme="dark"]):not([data-theme="brand"]):not([data-a11y-contrast="high"]){--ui-color-syntax-type:color-mix(in oklab,hsl(var(--primary)) 55%,hsl(var(--band-accent)));--ui-color-syntax-number:var(--ui-color-syntax-type);--ui-color-syntax-comment:color-mix(in oklab,var(--muted) 75%,var(--pale));--ui-color-syntax-operator:var(--ui-color-syntax-comment)}
.docs-content{padding:2rem 3.5rem 7rem;min-width:0;position:relative}
/* No band (a page with no h1 at all): the column clears the fixed bar by itself. */
.docs-content.no-mast{padding-top:calc(var(--site-bar-h) + 2.25rem)}
/* ── Article masthead (docsMasthead) ──────────────────────────────────────────
   The section strip and the page's own h1, FULL VIEWPORT WIDTH: the band is a sibling
   of .docs-wrap, so the sidebar rail and the article both begin underneath it. That
   is the landing page's own grammar (its hero spans the window and the content
   starts below), and a band inset to one column would have read as an illustration
   inside the article rather than as the top of the page.

   The heading is left-aligned ON THE CONTENT GRID rather than centred: the landing
   hero sets its h1 to text-align:start inside a centred max-width box, and lining
   this one up with the column the article is about to start in makes the band feel
   structural instead of pasted on. Logical padding, so an RTL locale mirrors it.

   It holds words only (no chip field since 2026-11-06), so it is as tall as its two
   rows and the article starts right under the title. A banked masthead (MASTHEADS,
   docs-art.ts) brings its own art and height. */
.docs-masthead{position:relative;isolation:isolate;overflow:hidden;padding:calc(var(--site-bar-h) + 2.75rem) 0 1.5rem;display:flex;flex-direction:column;justify-content:flex-end;background:linear-gradient(168deg,color-mix(in srgb,var(--page),#efc66d 10%),var(--page) 82%)}
/* In dark the band is a plate a couple of green steps up from the page; the
   gradient's last stop reaches the page colour, so the band ends where the article
   begins. */
[data-theme="dark"] .docs-masthead,[data-theme="dark"] .docs-strip-band:not(.docs-strip-band--flow){background:linear-gradient(180deg,#052927 0%,var(--page) 100%)}
/* Same box as .docs-wrap, then indented past the rail: the h1 starts exactly where
   the article's text will. Below 768px the rail is gone and so is the indent. It
   holds two rows (plan 277 step 3c): the pathways strip, then the title row. */
.docs-mast-inner{position:relative;z-index:2;max-width:73.75rem;width:100%;margin:0 auto;padding-inline:calc(13.75rem + 3.5rem) 3.5rem;display:flex;flex-direction:column;gap:1.4rem}
/* Banked art fades in only below the bar and the pathways strip, which carry words.
   --mast-clear sits on the band: MAST_CLEAR_SCRIPT sets it to the strip's own
   foot, which moves with the band's height and the title's length; the values here
   are the estimate a reader without JavaScript gets. */
.docs-masthead{--mast-clear:calc(var(--site-bar-h) + 5rem)}
@media(max-width:768px){.docs-masthead{--mast-clear:calc(var(--site-bar-h) + 4rem)}}

/* Dark reuses the landing's own recipe (color-dodge over a dark plate); light gets
   a normal blend, because dodging on a near-white band blows the chips out to
   invisible white. Blend and opacity live here rather than in the JS: they are how
   the field MEETS the page, and the page's own theme rules already know that. */
/* Two scrims, both above the canvas and below the h1 (::before/::after are z-index 1,
   the heading is 2). The first is legibility insurance - the heading is currentColor,
   so decoration must never be allowed to eat its contrast; the second melts the band
   into the page it sits on, which at full bleed is the whole difference between a
   masthead and a banner. */
.docs-masthead::before{content:'';position:absolute;inset:0;z-index:1;pointer-events:none;background:radial-gradient(ellipse 70% 60% at 30% 88%,var(--mast-scrim) 0%,transparent 72%)}
[dir="rtl"] .docs-masthead::before{background:radial-gradient(ellipse 70% 60% at 70% 88%,var(--mast-scrim) 0%,transparent 72%)}
.docs-masthead::after{content:'';position:absolute;left:0;right:0;bottom:0;height:50%;z-index:1;pointer-events:none;background:linear-gradient(180deg,transparent 0%,var(--page) 94%)}
:root{--mast-scrim:rgba(255,255,255,.82)}
[data-theme="dark"]{--mast-scrim:rgba(9,20,26,.72)}
/* Brand theme is a dark Spearmint ground: without an override it fell back to the white
   :root scrim, washing the glow white. Ride the brand primary so the halo is the
   active brand's own colour (Green Apple on /info, the mounted brand's primary in the app). */
[data-theme="brand"]{--mast-scrim:hsl(var(--primary) / .4)}
/* Qualified with .docs-content (0,2,1) on purpose: the article rule .docs-content h1
   is (0,1,1) and gives every page heading a bottom rule and 2rem of padding. Inside a
   band that rule is a second horizontal line under a heading that already sits on
   one, so it has to be out-specified rather than tied with. */
.docs-masthead h1{margin:0;padding:0;border-bottom:0;color:var(--dark);font:560 calc(clamp(2.35rem,4.4vw,3.75rem) * var(--a11y-fs))/1.06 var(--docs-display);text-wrap:balance}
/* The title row: the page's h1 (the in-app reader's title size and weight) with
   a page's print edition beside it as an app button, on the title's last line
   rather than over the article's first. On a phone the button wraps under the title. */
.mast-title{display:flex;align-items:flex-end;justify-content:space-between;flex-wrap:wrap;gap:1rem 2rem}
/* The trail over the title (pageWayfinding): a row of the band's own. It keeps a
   clear gap from the title, because it is a way back up and not a label for the heading. */
.docs-mast-inner .docs-crumbs{margin-bottom:-.5rem}
/* A page with no trail keeps the trail's row, so the title sits at one height on every
   page and a decorated band keeps its art clear of the title. The trail is hidden below
   1100px, so the row is kept only at that width and wider. */
@media(min-width:1100px){.docs-mast-inner>.mast-title:first-child{margin-top:calc(var(--fs-md) * 1.4 + .9rem)}}
.mast-title h1{flex:1 1 18rem;min-width:0}
.mast-title .docs-edition-bar{margin:0 0 .35rem}
/* The pathways strip at the top of the band (docs-chrome.css, which also makes it
   one scrolling line on a phone, with its edge fades). */
.docs-mast-inner .docs-pathways{margin:0}
@media(max-width:640px){
  .mast-title{gap:.75rem}
  .mast-title .docs-edition-bar{margin:0}
}
/* ── The strip band (wrapPage, pathwaysBand) ─────────────────────────────────
   A page with no masthead (a format or conversion page, a specification chapter,
   an immersive page, the landing) still opens its documentation sections with the
   same strip: a slim band with the masthead's ground and no art or title. At the
   top of a page it clears the fixed bar; on the landing it sits between the dark
   hero and the first light band, where it does not compete with the hero. */
.docs-strip-band{position:relative;padding:calc(var(--site-bar-h) + 1.75rem) 0 1.25rem;background:linear-gradient(180deg,var(--pale) 0%,var(--page) 100%)}
.docs-strip-band .docs-pathways{margin:0}
.docs-strip-band .docs-mast-inner{flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.75rem 2rem}
.docs-strip-band .docs-pathways{flex:1 1 auto;min-width:0}
.docs-strip-band .docs-edition-bar{margin:0}
.docs-strip-band--flow{padding-block:1.75rem .5rem;background:var(--page)}
.docs-strip-band--wide .docs-mast-inner{max-width:calc(1120px + 3rem);padding-inline:1.5rem}
@media(max-width:768px){.docs-strip-band{padding-top:calc(var(--site-bar-h) + 1.25rem)}.docs-strip-band--flow{padding-top:1.25rem}}
.docs-strip-band--note{padding-block:0 .5rem}
/* A format, conversion or genre page has text as wide as its column. */
.docs-strip-band--full .docs-mast-inner>.docs-untranslated{margin-inline:0}
/* The article under a strip band no longer clears the bar by itself. */
.docs-strip-band+.docs-wrap .docs-content.no-mast{padding-top:2rem}
[data-theme="dark"] .docs-masthead h1{color:var(--text)}
@media(max-width:768px){.docs-masthead{padding:calc(var(--site-bar-h) + 1.5rem) 0 1.5rem;min-height:9rem}.docs-mast-inner{padding-inline:1.5rem}}
/* ── Banked masthead art (MASTHEADS + docs-art.ts) ────────────────────────────
   A signed artifact inlined in place of the chip canvas. SAME BAND: same padding,
   min-height, scrims and hoisted h1 - the only thing that changes is what is painted
   behind the heading, so a page that gains banked art does not also silently gain a
   different top. The art takes the canvas's z-index (0), under both scrims, so the
   heading's contrast is protected by the same two layers whatever the artwork does.

   width/height 100% on an SVG artifact's root rather than its own attributes: the
   band's height is the band's decision (it is furniture on a page, not a picture), and
   an SVG that keeps its own preserveAspectRatio then fills it the way it was drawn to.
   A fragment (markup + script) sizes ITSELF inside this box - it brought its own CSS,
   and a blanket rule here would fight it. */
.docs-mast-art{position:absolute;inset:0;z-index:0;overflow:hidden;pointer-events:none}
.docs-mast-art>svg{display:block;width:100%;height:100%}
/* The credential is a mark on the ARTWORK, so it hangs off the band's own corner like a
   screenshot's does - but the band is full-bleed, so it is inset to the same gutter the
   footer and nav use rather than sitting against the window edge. Above both scrims
   (z-index 3) or the melt gradient would fade the glyph. Its card opens upward into the
   band. On a phone the fixed site bar covers the band's top, so the card opens below
   the glyph instead, past the band's foot: while a mark is open the band stops
   clipping and lifts above the article, or the card would be cut off at the band's
   edge. The art keeps its own clip (.docs-mast-art), so nothing else spills. */
.docs-masthead--art .shot-cred--mast{inset-block-end:.8rem;inset-inline-end:1.2rem;z-index:3}
.docs-masthead--art:has(.shot-cred:hover,.shot-cred:focus-within,.shot-cred[data-open]){overflow:visible;z-index:4}
/* ── Figures (::: figure - a banked artifact in the text flow) ────────────────
   Content, not decoration: it sits in the column with the prose that argues with it,
   and its caption is a real caption (the showcase's, which this deliberately matches -
   two inlined-vector blocks that read differently would be two grammars for one idea). */
.docs-figure{position:relative;margin:2.5rem auto;max-width:100%;min-width:0}
.docs-figure-art{position:relative;border-radius:1.2em;overflow:hidden}
.docs-figure-art>svg{display:block;width:100%;height:auto}
.docs-figure figcaption{margin-top:.9rem;font-size:.8125rem;color:var(--muted);text-align:center}
.docs-figure figcaption p{margin:0}
/* The credential rides INSIDE the caption, after its last word, the way a photo credit
   ends a caption: a figure's provenance is part of what the caption says. The last
   paragraph runs inline so the glyph can trail it. The glyph is in the flow (static
   insets, not the corner anchor a screenshot uses) and its card is the same popover as
   everywhere else, so a closed mark takes no more room than the glyph itself. The
   glyph is a little taller than the caption's line, so a small negative block margin
   keeps it from opening up the last line's leading; the glyph does not move. */
.docs-figure figcaption>p:last-of-type{display:inline}
.docs-figure figcaption .shot-cred{position:relative;inset:auto;display:inline-flex;vertical-align:-.4em;margin-inline-start:.45em;margin-block:-.2rem}
/* A ::: pillars picture keeps its mark in the top right corner, where every drawing
   leaves room, and the card opens downward over the picture it describes. The drawings
   are not mirrored for a right-to-left page, so the corner is physical, not logical.
   The card grows to the side the document never scrolls to, as in docs-credential.css. */
.md-pillar-art .shot-cred{inset:.55rem .7rem auto auto}
.md-pillar-art .shot-cred .shot-cred-line{inset-block-end:auto;inset-block-start:calc(100% + .4rem);left:auto;right:0;transform:translateY(-.25rem)}
:where(html[dir="rtl"]) .md-pillar-art .shot-cred .shot-cred-line{left:0;right:auto}
.md-pillar-art .shot-cred .shot-cred-line::after{inset-block-start:auto;inset-block-end:100%}
.docs-content img{height:auto;    max-width: min(100%, 40em);    height: auto;   margin: 0 auto; display: block;}
/* App screenshots (docs/shots.json captures) read at full column width, framed like a window. */
.docs-content img[src*="/info/shots/"]{max-width:100%;min-width:50%;border-radius:1.2em;background-color:color-mix(in oklab, var(--ui-color-surface-muted) 60%, var(--ui-color-surface-canvas));
  /* The <img> carries hardcoded width/height attrs to reserve layout space (no
     settle shift). Let CSS win over them so a tall PORTRAIT shot (the mobile
     /verify captures) is bounded by HEIGHT and shrinks its width to match, rather
     than filling the column and running metres down the page. object-fit keeps the
     aspect ratio while width/height are auto. */
  object-fit:contain;width:auto;height:auto;max-height:50em;
  box-shadow: 0 2px 5px #0000000f, 0 8px 2em #0000000f}
[data-theme="dark"] .docs-content img[src*="/info/shots/"]{box-shadow:0 3px 8px #00000073,0 6px 2em #0000004d}
/* A picture with no dark twin was drawn for a light page, and some have no ground of
   their own, so on a dark theme it keeps a white sheet and its dark words stay readable. */
:is([data-theme="dark"],[data-theme="brand"]) .docs-content .shot:not(.shot--dual)>img[src*="/info/shots/"]{background-color:#fff}

/* ── Screenshot settle ──────────────────────────────────────────────────────
   Every shot enters lifted, with a wide diffuse shadow, then lands: the shadow
   tightens under it as it rises the last 30px into place. Read as a sheet being
   set down on the page.

   fit-content, not 100%: the wrapper must hug the IMAGE, because the credential
   line is positioned against this box. A portrait shot in a wide column would
   otherwise strand its credential in the empty margin.

   NO scale, on purpose: an <img> of an SVG is rasterised by Blink at the
   composited scale, so a transform-SCALED shot goes soft DURING the motion and
   snaps crisp only at rest. Since the whole point of these shots is that they are
   vector - razor-sharp at any size - the settle only translates and fades; it
   never scales, so the artwork stays crisp through the entire motion. The
   showcase block below makes the vector argument outright (it animates real
   geometry). */
.shot{display:block;position:relative;width:fit-content;max-width:100%;margin:0 auto}
/* The frame takes its screenshot's final size before the image loads: the width the
   image will have (its own width, capped by the column and by the 50em height limit at
   its ratio), from the size the renderer records on the wrapper. The image then fills
   it. The screenshot rule's width:auto gave an unloaded image no size at all, so pages
   grew as images arrived and section links landed far short of their heading. */
.shot[style*="--shot-w"]{width:min(calc(var(--shot-w) * 1px),100%,calc(50em * var(--shot-w) / var(--shot-h)))}
.shot[style*="--shot-w"]>img{width:100%}
.shot>img{margin:0}
/* The hidden start state is gated on .shots-motion, which the pre-paint script in
   <head> adds. A shot must NEVER be able to strand itself at opacity 0: with no
   JS (or a script that failed to parse) the class is absent, no rule below
   matches, and every screenshot is simply visible. The gate is set before first
   paint rather than by the observer at end-of-body, or a long page would paint
   the shots once and then blink them out to animate them back in. */
@media(prefers-reduced-motion:no-preference){
  .shots-motion .shot{opacity:0;transform:translateY(30px);
    transition:opacity .5s ease,transform .75s cubic-bezier(.16,.84,.3,1)}
  /* Every rule that undoes the start state carries the SAME .shots-motion
     qualifier, so it matches the (0,2,0) above. A bare .shot--in here is
     (0,1,0) and loses to the hidden state - which would leave every screenshot
     on the site invisible forever. */
  .shots-motion .shot--in{opacity:1;transform:none}
  .shots-motion .shot>img{transition:box-shadow .75s cubic-bezier(.16,.84,.3,1)}
  .shots-motion .shot:not(.shot--in)>img{box-shadow:0 28px 60px #00000030}
  [data-theme="dark"] .shots-motion .shot:not(.shot--in)>img{box-shadow:0 28px 60px #00000073}
}

${CREDENTIAL_CSS}/* The "try it" offer under a shot. In the FLOW and OUTSIDE the .shot wrapper, not in
   the overlay: the credential is a mark on the artwork, this is a line of the page, and
   they must not compete. Outside matters structurally too - .shot-cred is anchored to
   the wrapper's bottom edge, so a link inside it pushes that edge down and the mark
   lifts off the artwork's corner onto the caption. Centred under the picture (the shot
   itself is a centred fit-content box), quiet until approached. */
.shot-try{display:block;margin-block-start:.5rem;text-align:center;
  font-size:.8125rem;font-weight:600;color:var(--muted)}
.shot-try::after{content:' →'}
.shot-try:hover,.shot-try:focus-visible{color:var(--green);text-decoration:underline}
.docs-diagram{display:block;max-width:40em;margin:1.5em auto}
.diagram-actions{text-align:center; width:100%;display:flex;align-items:center;justify-content:center;gap:.35rem;margin-top:.5rem; font-size:var(--ui-type-help)}
.docs-diagram>img{border-radius: var(--radius-lg);    box-shadow: var(--shadow-3);display:block;max-width:100%;height:auto;margin:0 auto}
.diagram-actions{display:flex;align-items:center;justify-content:center;gap:.35rem;margin-top:.5rem; font-size:.8125rem;font-weight:600;color:var(--muted)}
.diagram-actions a{color:inherit}
.diagram-verify{display:grid;place-items:center;flex:none;width:2.25rem;height:2.25rem;border-radius:50%}
.diagram-verify svg{width:1.1rem;height:1.1rem}
.diagram-open{padding:.5rem .25rem}
.diagram-open::after{content:' →'}
/* A diagram with a dark twin (.docs-diagram--dual) carries both files, and the
   reader's own theme picks one, the same way a dual screenshot does. */
.docs-diagram--dual>img.diagram-alt{display:none}
[data-theme="dark"] .docs-diagram--dual>img:not(.diagram-alt),[data-theme="brand"] .docs-diagram--dual>img:not(.diagram-alt){display:none}
[data-theme="dark"] .docs-diagram--dual>img.diagram-alt,[data-theme="brand"] .docs-diagram--dual>img.diagram-alt{display:block}
.diagram-actions a:hover{color:var(--green)}
.diagram-actions a:focus-visible{outline:2px solid var(--green);outline-offset:3px}
/* Full column width, and nothing else: page artwork sizes itself (the hero is
   width:100% a few rules down), so the wrapper only has to be a positioned box the
   mark can hang off. An image that wants 100% of a fit-content parent resolves to
   zero, which is the other reason this is not a .shot. */
.asset-cred{display:block;position:relative;width:100%}
.asset-cred>img{display:block;width:100%;height:auto;margin:1em auto}
/* not-a-pipe keeps the DEFAULT centred, 40em-capped image (see .docs-content img above),
   so its .asset-cred wrapper is the full column - wider than the picture - and a mark
   anchored to the wrapper's edge hangs off into the margin. Hug the wrapper to the same cap
   so the credential aligns to the artwork's real edge. (the-flood escapes this only because
   it overrides its image to width:100% further down, filling the wrapper.) */
.asset-cred[data-shot="/info/not-a-pipe.webp"]{max-width:min(100%,40em);margin-inline:auto}
/* Its caption "Ceci n'est pas une pipe" runs along the bottom edge, and that writing is the
   whole point of the picture - so this hero's mark sits mid-height rather than in the bottom
   corner where it would cover the words it is arguing about. */
.asset-cred[data-shot="/info/not-a-pipe.webp"] .shot-cred{inset-block-end:50%}

/* ── Theme twin: two committed files, one shown ────────────────────────────
   A "dark=1" recipe ships a second baseline captured with the app pinned dark, and
   the reader's own toggle decides which one is on screen. NOT a <picture> with a
   prefers-color-scheme source: the site's dark mode is a CLASS the reader flips,
   so a media-query source would follow the OS and contradict the toggle.

   Ungated (no .shots-motion, no media query) so it holds with JS off, and scoped
   to .shot--dual so a shot with no twin is byte-identical to before. Each twin
   carries its OWN credential line - two separately signed files. */
/* Every img rule here is qualified with the ELEMENT as well as the class: the base
   .docs-content img rule sets display:block at (0,1,1), so a bare .shot-alt (0,1,0)
   loses and BOTH twins render, one under the other. */
.shot--dual>img.shot-alt,.shot--dual .shot-cred--alt{display:none}
[data-theme="dark"] .shot--dual>img:not(.shot-alt),[data-theme="dark"] .shot--dual .shot-cred:not(.shot-cred--alt){display:none}
[data-theme="dark"] .shot--dual>img.shot-alt{display:block}
[data-theme="dark"] .shot--dual .shot-cred--alt{display:flex}

/* The AI-stance hero photo carries a three-manifest C2PA chain (Google's two as
   ingredients, Lolly's own on top) that readers are invited to verify, so its
   bytes are exactly what Lolly exported - never re-encode it in a build step.
   Full column width: it is the page's one image and the argument's evidence. */
.docs-content img[src*="/info/form-media/new-"]{width:100%;max-width:100%;border-radius:var(--ui-radius-card, 1.2em)}
.docs-content img[src*="the-flood"]{width:100%;max-width:100%;border-radius:1.2em;box-shadow:0 3px 6px #0002, 0 6px 2em #0001}
.docs-content{font-size:calc(1rem * var(--a11y-fs))}
/* ── Reading at every size ──────────────────────────────────────────────────
   A wide screen reads the same page larger rather than as a small island in the
   middle: from 1600px the root size steps up with the window, so the type, the
   rail, the contents and the grid's own widths (all in rem) grow together, up to
   1.45 times on the widest. Each step also asks for half its width in height, so
   a short ultrawide (3440 by 1440) stops where its height does and a line never
   outgrows what fits on screen. Steps of 160px read as one smooth curve. The
   breakpoints below are in em, which media queries take from the browser's own
   size, so they do not move with the zoom. Large text multiplies on top. */
:root{--docs-zoom:1}
@media(min-width:1600px) and (min-height:800px){:root{--docs-zoom:1.04}}
@media(min-width:1760px) and (min-height:880px){:root{--docs-zoom:1.09}}
@media(min-width:1920px) and (min-height:960px){:root{--docs-zoom:1.13}}
@media(min-width:2080px) and (min-height:1040px){:root{--docs-zoom:1.17}}
@media(min-width:2240px) and (min-height:1120px){:root{--docs-zoom:1.21}}
@media(min-width:2400px) and (min-height:1200px){:root{--docs-zoom:1.26}}
@media(min-width:2560px) and (min-height:1280px){:root{--docs-zoom:1.3}}
@media(min-width:2720px) and (min-height:1360px){:root{--docs-zoom:1.34}}
@media(min-width:2880px) and (min-height:1440px){:root{--docs-zoom:1.39}}
@media(min-width:3040px) and (min-height:1520px){:root{--docs-zoom:1.43}}
@media(min-width:3200px) and (min-height:1600px){:root{--docs-zoom:1.45}}
html{font-size:calc(100% * var(--docs-zoom))}
/* The app's chrome sizes are pixels (tokens.css); on the site they are the same
   sizes in rem, so the bar, the rail and the menus grow with the page. */
:root{--fs-2xs:calc(.625rem * var(--a11y-fs));--fs-xs:calc(.6875rem * var(--a11y-fs));--fs-sm:calc(.75rem * var(--a11y-fs));--fs-md:calc(.8125rem * var(--a11y-fs));--fs-lg:calc(.875rem * var(--a11y-fs));--fs-xl:calc(1rem * var(--a11y-fs))}
/* One centre line. Running text keeps its measure (68ch, docs-components.css), and
   the rest of the reading flow (headings and their icons, notes, disclosures, steps,
   the pager) takes the same measure, centred in the column, so every line of the
   page starts and ends on the same two edges instead of the text hugging the left
   of a wider column. The wide pieces (tables, code, figures, screenshots, the
   column, card, picture and logo layouts) take the whole column, centred on the
   same line. Doubled class for weight over the components' own margin shorthands. */
:root{--measure:calc(40.8rem * var(--a11y-fs))}
main.docs-content.docs-content>*{margin-inline:max(0px,calc((100% - var(--measure)) / 2))}
main.docs-content.docs-content>:is(.table-wrap,.doc-code,pre,figure,.md-cols,.md-pillars,.md-cards,.md-pictures,.md-try:not(.md-try--one),.md-logos,.md-img,.fl-figure,.fmt-reference,section,article,.doc-details[open]:has(>.doc-details-body>.table-wrap)),
main.docs-content.docs-content>p:has(>img,>a>img,>picture){margin-inline:0;max-width:none}
/* The band over the article (the eyebrow, the title, the pathways strip) is as wide as
   the article's own box at every size, so the same margins put its words on the
   same left edge as the text under it. */
.docs-masthead .docs-mast-inner>*,.docs-strip-band .docs-mast-inner>*{margin-inline:max(0px,calc((100% - var(--measure)) / 2))}
.faq-inner{max-width:var(--measure);margin-inline:auto}
/* Old section addresses forward by script; the list is for a reader with no script. */
.doc-section-moves:not(:has(:target)){display:none}
.docs-content h2{font:560 calc(clamp(1.6rem,2.4vw,2.05rem) * var(--a11y-fs))/1.15 var(--docs-display);letter-spacing:normal;text-transform:none;text-wrap:balance;border:0;padding-top:0;margin-top:4rem;margin-bottom:1.1rem;color:var(--dark)}
.docs-content h2:first-of-type{border-top:none;padding-top:0}
.docs-content h2:first-of-type:nth-child(-n+2){margin-top:0}
.docs-content h3{font:560 calc(1.3rem * var(--a11y-fs))/1.25 var(--docs-display);margin-top:2.25rem;margin-bottom:.6rem;color:var(--dark)}
.docs-content h4{font-size:calc(1rem * var(--a11y-fs));margin-top:1.25rem;margin-bottom:.35rem;color:var(--muted)}
/* Type for scripts the rules above do not fit. :lang() reads the text's own language, so
   an English article inside one of these pages keeps the English setting.
   Urdu: Nastaliq letters step down across a word, so lines need more height.
   Japanese: a heading breaks between phrases, and Korean text breaks between words. */
.guide-opening .guide-copy h1:lang(vi){font-family:var(--docs-display)}
:is(.docs-content,.docs-masthead) :is(h1,h2,h3,h4):lang(ur),.guide-opening .guide-copy h1:lang(ur){line-height:1.75}
:is(main.docs-content.docs-content,.docs-masthead) :is(p,li,dd,td,th,summary):lang(ur){line-height:2.1}
:is(h1,h2,h3,h4):lang(ja){word-break:auto-phrase}
html:lang(ko) body{word-break:keep-all;overflow-wrap:break-word}
/* The top bar is fixed, so a heading reached by an #anchor (the page's contents, a
   search result, a shared deep link) would otherwise sit UNDER it. Same idea as
   section[id] on the landing page, with room for the heading's rule. */
.docs-content h2[id],.docs-content h3[id],.docs-content h4[id]{scroll-margin-top:calc(var(--site-bar-h) + 1.75rem)}
.docs-content ul,.docs-content ol{margin-bottom:1rem}
/* The first paragraph says what the page is for, so it reads a step larger. */
main.docs-content>p:first-child,main.docs-content>.docs-crumbs:first-child+p{font-size:calc(1.1875rem * var(--a11y-fs));line-height:1.55}
/* ── The page's contents: where they sit on /info (their look is docs-chrome.css's) ──
   From 1100px the rail is a third column beside the article, sticky under the bar,
   and the wrap and the masthead widen by its width so the article keeps its place
   under the title. Below 1100px the page bar takes over: sticky under the site bar,
   its sheet holding the sections, the headings and the pages. It sits before the
   band, so the band no longer clears the site bar itself; on a phone the band's own
   strip goes, because the bar's sheet carries the sections. */
.docs-onpage{display:none}
.doc-pagebar{top:var(--site-bar-h);margin-top:var(--site-bar-h);z-index:90;padding-inline:max(1rem,calc((100% - 46rem) / 2))}
@media(max-width:1099px){
  .doc-pagebar+.docs-masthead{padding-top:1.5rem}
  .doc-pagebar+.docs-strip-band{padding-top:1.25rem}
}
@media(max-width:768px){.doc-pagebar+.docs-masthead{padding-top:1rem;min-height:0}}
@media(max-width:640px){
  .doc-pagebar+.docs-masthead .docs-pathways{display:none}
  .doc-pagebar+.docs-strip-band:not(:has(.docs-edition-bar,.docs-untranslated)){display:none}
  .doc-pagebar+.docs-strip-band .docs-pathways{display:none}
  .doc-pagebar+.docs-masthead{padding-bottom:1rem}
  .doc-pagebar+.docs-masthead .docs-mast-inner{gap:0}
  .doc-pagebar+.docs-masthead h1{font-size:calc(2.35rem * var(--a11y-fs))}
  .doc-pagebar~.docs-wrap .docs-content{padding-top:1rem}
}
@media(min-width:1100px){
  .doc-pagebar{display:none}
  .docs-wrap--rail{grid-template-columns:13.75rem minmax(0,1fr) 14rem;max-width:calc(73.75rem + 14rem)}
  .docs-wrap--rail .docs-content{padding-inline-end:2rem}
  .docs-wrap--rail .docs-onpage{display:block;position:sticky;top:var(--site-bar-h);align-self:start;max-height:calc(100vh - var(--site-bar-h));max-height:calc(100dvh - var(--site-bar-h));overflow-y:auto;overscroll-behavior:contain;padding:2.75rem 1.25rem 2rem 0;box-sizing:border-box}
  .page-has-rail .docs-masthead .docs-mast-inner,.page-has-rail .docs-strip-band .docs-mast-inner{max-width:calc(73.75rem + 14rem);padding-inline-end:calc(14rem + 2rem)}
}
@media print{.doc-pagebar,.docs-onpage{display:none!important}}
.docs-content h1{font:560 calc(3rem * var(--a11y-fs))/1.08 var(--docs-display);color:var(--dark);margin-bottom:2rem;padding-bottom:2rem}

/* Table */
.table-wrap{max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;margin:1.5rem 0 2rem}
table{border-collapse:separate;border-spacing:0;width:100%;font-size:calc(.90625rem * var(--a11y-fs));line-height:1.55}
th,td{padding:.8rem 1rem;text-align:start;vertical-align:top}
th{font-weight:600}
/* Ensure layered reading-component spacing beats the unlayered page reset on /info */
.docs-content .doc-note{margin:1.75rem 0;padding:1.25rem 1.5rem}
.docs-content .doc-note-body ul{margin:.5rem 0 0;padding-inline-start:1.2rem}
.docs-content .doc-note-body li+li{margin-top:.3rem}
.docs-content .md-steps{margin:2.25rem 0 3rem}
.docs-content .md-cards{margin:2rem 0 2.75rem}
.docs-content .md-cards ul.icon-list>li.ic{padding:1.5rem}
@media(max-width:640px){th,td{padding:.625rem .75rem;font-size:calc(.84375rem * var(--a11y-fs))}.docs-content .doc-note{padding:1rem 1.125rem}.docs-content .md-cards ul.icon-list>li.ic{padding:1.25rem}}

/* Mascots */
.social-proof-mascot{position:absolute;right:4%;top:50%;transform:translateY(-50%);width:clamp(90px,12vw,180px);pointer-events:none;filter:drop-shadow(0 8px 20px rgba(3,54,51,.18))}
.footer-inner{display:flex;align-items:center;justify-content:center;gap:1rem}
.footer-mascot{width:2.75rem;flex-shrink:0;filter:drop-shadow(0 2px 6px rgba(0,0,0,.18))}
@media(max-width:768px){
  .social-proof-mascot{display:none}
}

/* Social proof */
.social-proof{padding:4rem 0 3rem;background:hsl(var(--background));overflow:hidden;position:relative}
.social-proof-inner{text-align:center;padding:0 1.5rem 2.5rem;max-width:50rem;margin:0 auto}
.social-proof h2{font-size:2rem;color:var(--dark);margin-bottom:.375rem}
.social-proof-date{font-size:.8125rem;color:var(--green);font-weight:600;margin-bottom:.625rem;letter-spacing:.02em;text-transform:uppercase}
.social-proof-desc{color:var(--muted);font-size:.9375rem;line-height:1.6}
/* "Founded by SUSE" badge - same size everywhere it appears (hero, social proof, footer) */
.social-proof-founded{margin:1.5rem 0 0;text-align:center}
.social-proof-credit{text-align:center;color:var(--muted);font-size:.875rem;margin-top:1.75rem;padding:0 1.5rem}
.social-proof-credit a{color:var(--green);font-weight:600;text-decoration:none}
.social-proof-credit a:hover{text-decoration:underline}

.opensource-section{padding:5rem 2rem;background:var(--pale);text-align:center}
.opensource-inner{max-width:720px;margin:0 auto}
.opensource-section h2{margin-bottom:1.25rem}
.opensource-section p{color:var(--muted);font-size:1.0625rem;line-height:1.8}

.quokka{max-width:320px;}
@media(max-width:768px){.quokka{max-height:260px;width:auto;max-width:60vw}}
/* Footer */
footer{padding:2.5rem 1.5rem;text-align:center;color:var(--muted);font-size:.8125rem;background:var(--pale)}
footer a{color:var(--muted);text-decoration:underline}
footer a:hover{color:var(--dark)}
footer .founded-badge{margin-top:.5rem}
.docs-license{margin:.5rem 0 0;font-size:.6875rem;font-weight:300;line-height:1.6}
/* Shared site map layout and controls live in docs-chrome.css. */
.footer-sitemap{max-width:73.75rem;margin:0 auto 2rem;text-align:start}

/* Mobile */
@media(max-width:900px){
  .platform-whats-wrap{flex-direction:column}
  .whats-label{display:none}
  .platform-section{padding:4rem 2rem}
  .whats-a-tool{padding:4rem 2rem}
  .platform-inner,.whats-inner{max-width:760px;margin:0 auto}
  .tool-lead{max-width:640px;margin:0 auto 2rem}
  .tool-anatomy{max-width:720px;margin:0 auto 2rem}
  .platform-features{grid-template-columns:repeat(2,1fr)}
}
@media(max-width:768px){
  .docs-wrap{grid-template-columns:1fr}
  /* The rail goes away rather than stacking above the article: as a static block it
     put a screenful of nav in front of the first sentence of every short page. Its
     links reappear inside the phone menu (.site-menu), which the same breakpoint
     shows. */
  .docs-sidebar{display:none}
  /* Top padding must still clear the FIXED bar - collapsing it with the side
     padding slid every page's h1 underneath the bar on phones. */
  .docs-content{padding:2rem 1.5rem 4rem}
  .docs-content.no-mast{padding-top:calc(var(--site-bar-h) + 1.5rem)}
  .audience-card{
    --aud-card-display:flex;
    display:flex;flex-direction:column;
    gap:2rem;padding:2.5rem 1.25rem;
  }
  .audience-header{padding:3rem 1rem 1.25rem}
  .audience-title{font-size:1.875rem}
  .audience-tabs{gap:.375rem;padding:.625rem .75rem .875rem}
  .audience-tab{padding:.4rem .7rem}
  .tool-anatomy{gap:.5rem}
  .tool-plus{display:none}
  .tool-part{min-width:110px}
}
@media(max-width:480px){
  .platform-features{grid-template-columns:1fr}
  .tool-features{grid-template-columns:1fr}
  .card-benefits{grid-template-columns:1fr}
  .try-now-callout{position:static;transform:none;width:auto;margin-top:1.75rem;flex-direction:column;align-items:stretch}
  .try-now-callout .hero-btn{text-align:center;justify-content:center}
}



/* Dark mode. The token redefinitions that used to live here are gone: the DOCS_BRIDGE
   above maps --text/--muted/--border/--pale/--page onto the app's [data-theme]-driven
   slots, so dark mode falls out of tokens.css. The component rules below only restyle
   the few places that carry a hardcoded colour of their own. */
[data-theme="dark"] body{background:var(--page)}
[data-theme="dark"] .social-proof{background:hsl(var(--background))}
[data-theme="dark"] .social-proof h2{color:var(--text)}
[data-theme="dark"] .social-proof-desc{color:var(--muted)}
[data-theme="dark"] footer{border-top-color:var(--border)}
[data-theme="dark"] .docs-content h1,[data-theme="dark"] .docs-content h2,[data-theme="dark"] .docs-content h3{color:var(--text)}
[data-theme="dark"] th{color:var(--text)}
/* Code on a dark ground (dark AND brand - brand is a dark Spearmint theme with no
   [data-theme="brand"] overrides of its own, so it inherits the base rules; the
   base pre now uses hsl(var(--foreground)) so it is already legible, and these
   add the dark box + border for parity). Give inline code a dark surface + light
   text, and the pre block a dark box. The last rule keeps code inside pre
   background-free - [data-theme="dark"] .docs-content code would otherwise
   out-specify the base "pre code background none" reset. */
/* The Warde page sets its two verse blocks as an inscription rather than as code.
   Scoped to the page so no other fenced block is touched. Centred and letterspaced
   because that is what the 1932 broadside and the 1940 bronze both do - the poem was
   cut in capitals for a titling face, and reading it as a listing loses the shape. */
.page-beatrice-warde .docs-content pre{font-family:'Cinzel',Georgia,serif;font-size:1.0625rem;line-height:2.05;letter-spacing:.055em;text-align:center;background:linear-gradient(#fbfaf7,#f4f2ec);color:#25313a;padding:2.5rem 1.5rem;border-radius:10px;box-shadow:inset 0 0 0 1px #0000000f,0 1px 2px #0000000a;white-space:pre-wrap;text-wrap:balance}
.page-beatrice-warde .docs-content pre code{font-family:inherit;font-size:inherit;background:none;padding:0}
[data-theme="dark"] .page-beatrice-warde .docs-content pre,[data-theme="brand"] .page-beatrice-warde .docs-content pre{background:linear-gradient(#12271d,#0d2016);color:#e8f0ea;box-shadow:inset 0 0 0 1px #ffffff14}
/* Shoulders of giants reads as a long editorial piece. Prose keeps a measure near
   seventy characters; the Newton epigraph stands unboxed over a standfirst with a drop
   cap; the Jefferson quotation keeps the house quotation style; the closing motto is
   set in Cinzel, as Warde's own broadside is on its page; and the appendix of credits
   drops to a quieter size. Figures keep the width they were drawn at, and on a phone
   they show at that size in a sideways scroll rather than shrinking their labels
   below reading size. */
.page-shoulders-of-giants .docs-content>:is(p,ul,h2,h3,blockquote,.doc-logo-block){max-width:38rem;margin-inline:auto}
.page-shoulders-of-giants .docs-content p,.page-shoulders-of-giants .docs-content li{text-wrap:pretty}
.page-shoulders-of-giants .docs-content blockquote p{font-size:1.1875rem;line-height:1.6;text-wrap:balance}
.page-shoulders-of-giants .docs-content blockquote p+p{font-size:.875rem;line-height:1.5;color:var(--muted);margin-top:.9rem;letter-spacing:.01em;text-wrap:pretty}
.page-shoulders-of-giants .docs-content blockquote:first-of-type{background:none;box-shadow:none;transform:none;border-radius:0;padding:0;margin:.5rem auto 2.75rem;max-width:30rem;text-align:center}
.page-shoulders-of-giants .docs-content blockquote:first-of-type p{font-size:1.375rem;line-height:1.45;font-style:italic}
.page-shoulders-of-giants .docs-content blockquote:first-of-type p+p{font-style:normal;font-size:.75rem;letter-spacing:.08em;text-transform:uppercase;margin-top:.8rem}
.page-shoulders-of-giants .docs-content blockquote:first-of-type+p{font-size:1.1875rem;line-height:1.7}
.page-shoulders-of-giants .docs-content blockquote:first-of-type+p::first-letter{float:left;font-size:3.35em;line-height:.86;font-weight:800;margin:.06em .1em 0 0;color:var(--green)}
.page-shoulders-of-giants .docs-content blockquote:last-of-type{background:none;box-shadow:none;transform:none;border-radius:0;padding:0;margin:3rem auto 4.5rem;text-align:center}
.page-shoulders-of-giants .docs-content blockquote:last-of-type::before{content:'';display:block;width:3rem;height:1px;background:var(--border);margin:0 auto 2.25rem}
.page-shoulders-of-giants .docs-content blockquote:last-of-type p{font-family:'Cinzel',Georgia,serif;font-size:1.75rem;font-weight:500;letter-spacing:.05em;line-height:1.35;color:var(--dark)}
.page-shoulders-of-giants .docs-content .docs-diagram{margin:3.5rem auto}
.page-shoulders-of-giants .docs-content #everyone-else-inside-lolly~:is(p,ul){font-size:.9375rem;line-height:1.6}
.page-shoulders-of-giants .docs-content #everyone-else-inside-lolly~ul li+li{margin-top:.45rem}
@media(max-width:640px){
  .page-shoulders-of-giants .docs-content blockquote{transform:none;margin:2.5rem 0}
  .page-shoulders-of-giants .docs-content blockquote:last-of-type p{font-size:1.375rem}
  .page-shoulders-of-giants .docs-content .docs-diagram{overflow-x:auto;overscroll-behavior-x:contain;margin-inline:-16px;padding:0 16px 12px}
  .page-shoulders-of-giants .docs-content .docs-diagram>img{max-width:none}
}
.docs-immersive{padding:0;margin:0}
.doc-audio{margin:0 0 .5rem;padding:0}
.doc-audio audio{width:100%;height:40px;display:block}
/* An audiogram MP4 is square (1080²) and would swamp the column at full width -
   cap it and centre it, letting its own aspect ratio set the height. The dark
   fill matches the audiogram's own background so the poster-load gap isn't black. */
.doc-video{margin:0 auto 1rem;max-width:min(420px,100%)}
.doc-video video{width:100%;height:auto;display:block;border-radius:10px;background:#0d1f17}
[data-theme="dark"] .docs-content pre code{background:none;color:inherit}
}

/* RTL correctness (Arabic pages get dir="rtl" on <html>): code is Latin and
   always reads LTR - isolate it so surrounding RTL prose doesn't scramble
   leading/trailing punctuation. Mirrors the SPA's parts/rtl.css. */
@layer a11y {
[dir="rtl"] pre,[dir="rtl"] code,[dir="rtl"] kbd,[dir="rtl"] samp{direction:ltr;text-align:left;unicode-bidi:isolate}
}
`.trim();

// The three theme glyphs are the app's (shells/web/src/theme.ts THEME_ICONS): sun,
// crescent moon, and a painter's palette for the mid-toned, palette-driven 'brand'
// chrome, so the three read at a glance and match the app's own switch.
const THEME_SVG_MOON = `<svg class="icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
const THEME_SVG_SUN  = `<svg class="icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
const THEME_SVG_BRAND = `<svg class="icon-brand" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22a10 10 0 1 1 10-10c0 2.5-2 3-3.5 3H16a2 2 0 0 0-1 3.75A1.3 1.3 0 0 1 12 22z"/><circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/></svg>`;
// Icon-only cycle button showing the ACTIVE theme's glyph (CSS picks which, off
// [data-theme]) - matching the app's createThemeToggle. Clicking steps
// light → dark → brand → light (THEME_INTERACT_SCRIPT).
const THEME_TOGGLE   = `<button type="button" class="site-fab site-fab--theme" aria-label="Switch theme (light, dark, brand)" title="Switch theme - light / dark / brand">${THEME_SVG_SUN}${THEME_SVG_MOON}${THEME_SVG_BRAND}</button>`;
// The source, next to the theme switch. The GitHub mark is a proper noun's glyph, so the
// label is not a t() key (the site corpus would otherwise ask 26 translators for "GitHub").
const GITHUB_LINK    = `<a class="site-fab site-fab--github" href="https://github.com/lolly-tools/lolly" aria-label="Lolly on GitHub" title="GitHub" rel="noopener" target="_blank"><svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg></a>`;

// The theme lives on [data-theme] (the app's mechanism, so the inlined tokens.css themes),
// and the legacy `.dark` CLASS is kept in lock-step with it - purely so the banked masthead
// canvases (docs/mastheads/*.html), which detect dark via classList.contains('dark') + a
// MutationObserver on the class attribute, keep theme-switching without being re-signed. The
// 'brand' theme is a DARK ground (tokens.css [data-theme="brand"] declares color-scheme:dark),
// so it carries the `.dark` class too - the mastheads render their dark palette under it. New
// mastheads read [data-theme] per plans/212-docs-masthead-gemini-prompt.md; once the bank is
// re-baked on that prompt this class shim can go.
//
// The same script carries the app's Reduce motion switch onto these pages. The app
// keeps a copy of its accessibility choices in localStorage under 'lolly-a11y'
// (written by shells/web/src/lib/a11y-prefs.ts, read before paint by
// shells/web/index.html), and /info shares the app's origin, so a reader who turned
// motion down in the app gets html[data-a11y-motion="reduce"] here too, read in the
// same format and with the same truthy check. That attribute is what the twins in
// docs-landing.css, the chip field and the hero's cycling word answer to; the static
// pages never load the app's base.css. The read has its own try, so a damaged copy
// cannot cost the reader the theme. tests/docs-landing-motion.test.ts runs this script
// against the copy the app's own writer produces.
const THEME_INIT_SCRIPT = `<script>(function(){var c=localStorage.getItem('theme'),s=window.matchMedia('(prefers-color-scheme:dark)').matches;var t=(c==='light'||c==='dark'||c==='brand')?c:(s?'dark':'light');var r=document.documentElement;r.dataset.theme=t;r.classList.toggle('dark',t==='dark'||t==='brand');try{var ax=JSON.parse(localStorage.getItem('lolly-a11y')||'null');if(ax&&ax.reduceMotion)r.dataset.a11yMotion='reduce';if(ax&&ax.largeText)r.dataset.a11yText='large';}catch(e){}})();</script>`;

// Pre-paint, beside the theme flag and for the same reason: it decides how the
// first frame is painted. It only ARMS the screenshot motion - SHOT_MOTION_SCRIPT
// at end-of-body is what lands each shot. Without JS neither runs, the class is
// absent, and the shots are plain visible images.
// Without JavaScript the phone menu still opens (it is a native <details>), but search,
// the language menu and the theme choice cannot run. Hide those controls rather than
// leave dead ones in the bar and the menu; every link stays. The landing's bar keeps its
// Launch App, which otherwise waits for the script to see the hero pass.
const NOSCRIPT_NAV = `<noscript><style>.docs-search,.site-fab--search,.site-fab--lang,.site-fab--theme,.site-sheet .profile-menu-theme,.site-lang-row{display:none!important}@media(min-width:40.0625em){.site-bar--over-hero>.site-launch{display:inline-flex!important}}</style></noscript>`;

// It leaves the motion unarmed for a reader who turned motion down in the app: it runs
// after THEME_INIT_SCRIPT in the same blocking file (DOCS_INIT_JS), so the attribute
// is already on <html>. The OS preference needs no check here, as the stylesheet only
// moves a shot under no-preference.
const SHOT_MOTION_INIT = `<script>if(document.documentElement.dataset.a11yMotion!=='reduce')document.documentElement.classList.add('shots-motion');</script>`;

// A banked masthead's art stays out of the pathways
// strip's row: it may only appear from the strip's foot down. That foot moves with the
// band's height and the title's length, so it is measured here and kept current as the
// band resizes; the stylesheet's --mast-clear is the estimate without JavaScript.
const MAST_CLEAR_SCRIPT = `<script>(function(){
var band=document.querySelector('.docs-masthead'),strip=band&&band.querySelector('.docs-pathways');if(!strip)return;
function fit(){var b=band.getBoundingClientRect(),r=strip.getBoundingClientRect();band.style.setProperty('--mast-clear',Math.round(r.bottom-b.top+8)+'px');}
fit();if(window.ResizeObserver)new ResizeObserver(fit).observe(band);
})();</script>`;

// The formats table's educational dialog: click a chip → open a <dialog> naming the
// format in full, describing it, and listing the properties Lolly supports. The whole
// catalog is embedded as JSON so there's no fetch; text goes in via textContent (safe).
const FORMATS_DIALOG_SCRIPT = `<script>(function(){
  var el=document.getElementById('fmt-catalog-data'),dlg=document.getElementById('fmt-dialog');
  if(!el||!dlg)return;var data;try{data=JSON.parse(el.textContent);}catch(e){return;}
  var DIR={in:'Reads · import only',out:'Writes · export only',both:'Reads & writes · round-trip'};
  var q=function(id){return dlg.querySelector(id);};
  function open(tok){var f=data.formats[tok];if(!f)return;
    q('#fmt-dlg-icon').innerHTML=(data.catIcons&&data.catIcons[f.category])||'';
    q('#fmt-dlg-dir').textContent=DIR[f.dir]||'';
    q('#fmt-dlg-name').textContent=f.name;
    q('#fmt-dlg-full').textContent=f.full+' · '+f.category;
    q('#fmt-dlg-desc').textContent=f.desc;
    var us=q('#fmt-dlg-specs');us.textContent='';
    ((data.specifics&&data.specifics[tok])||[]).forEach(function(s){var li=document.createElement('li');li.textContent=s;us.appendChild(li);});
    var ul=q('#fmt-dlg-feats');ul.textContent='';
    (f.features||[]).forEach(function(k){var li=document.createElement('li');li.textContent=(data.features&&data.features[k])||k;ul.appendChild(li);});
    var md=f.metadata||null,mEl=q('#fmt-dlg-meta');
    var names=function(v){return (v&&v.length?v:[]).map(function(k){return (data.metaLabels&&data.metaLabels[k])||k;}).join(', ')||'nothing';};
    mEl.textContent=md?('Metadata: reads '+names(md.reads)+' · writes '+names(md.writes)+' · round trip '+md.preserves+'.'+(md.note?' '+md.note:'')):'';
    var un=q('#fmt-dlg-unsup'),unWrap=q('#fmt-dlg-unsup-wrap');un.textContent='';
    var gaps=(data.unsupported&&data.unsupported[tok])||[];
    gaps.forEach(function(s){var li=document.createElement('li');li.textContent=s;un.appendChild(li);});
    unWrap.hidden=gaps.length===0;
    if(typeof dlg.showModal==='function')dlg.showModal();else dlg.setAttribute('open','');
  }
  document.addEventListener('click',function(e){
    var chip=e.target.closest&&e.target.closest('.fmt-chip');
    if(chip){e.preventDefault();open(chip.getAttribute('data-fmt'));return;}
    if(e.target===dlg)dlg.close();
  });
})();</script>`;
// The theme: the bar's cycle button and the phone menu's three-way segment set the same
// [data-theme] and the same 'theme' key the app reads, and the segment's pressed state
// follows whichever changed it (or the OS, while no choice is stored).
const THEME_INTERACT_SCRIPT = `<script>(function(){var order=['light','dark','brand'];var r=document.documentElement;function sync(){var cur=r.dataset.theme||'light';document.querySelectorAll('[data-theme-set]').forEach(function(b){b.setAttribute('aria-pressed',String(b.getAttribute('data-theme-set')===cur));});}function apply(t){r.dataset.theme=t;r.classList.toggle('dark',t==='dark'||t==='brand');try{localStorage.setItem('theme',t);}catch(e){}sync();}var btn=document.querySelector('.site-fab--theme');if(btn)btn.addEventListener('click',function(){var cur=r.dataset.theme||'light';var i=order.indexOf(cur);apply(order[i<0?0:(i+1)%order.length]);});document.addEventListener('click',function(e){var s=e.target.closest&&e.target.closest('[data-theme-set]');if(s)apply(s.getAttribute('data-theme-set'));});window.matchMedia('(prefers-color-scheme:dark)').addEventListener('change',function(e){var stored=null;try{stored=localStorage.getItem('theme');}catch(err){}if(!stored){r.dataset.theme=e.matches?'dark':'light';r.classList.toggle('dark',e.matches);sync();}});sync();})();</script>`;

/**
 * Screenshot settle. Its own observer rather than a `.reveal` class on each shot,
 * because a shot has a second condition the text blocks don't: it waits for the
 * image to actually decode. Shots are `loading="lazy"`, so reusing `.reveal`
 * would animate an empty box and then pop the pixels in afterwards.
 */
const SHOT_MOTION_SCRIPT = `<script>(function(){
  var els=document.querySelectorAll('.shot');if(!els.length)return;
  if(!('IntersectionObserver' in window)){els.forEach(function(el){el.classList.add('shot--in');});return;}
  function land(el){
    // The RENDERED image, which on a dual shot in dark mode is the second one.
    // Blink fetches display:none images too, so keying off the first would happen
    // to work - and would be landing the motion on the wrong file's decode.
    var imgs=el.querySelectorAll('img'),img=imgs[0];
    for(var k=0;k<imgs.length;k++){if(getComputedStyle(imgs[k]).display!=='none'){img=imgs[k];break;}}
    // Decoded already (cache) → settle now. Otherwise settle on load, so the
    // motion always carries real pixels. A failed image still lands, or the shot
    // would be stuck invisible at opacity 0.
    if(!img||img.complete){el.classList.add('shot--in');return;}
    var go=function(){el.classList.add('shot--in');};
    img.addEventListener('load',go,{once:true});
    img.addEventListener('error',go,{once:true});
  }
  var io=new IntersectionObserver(function(entries){
    entries.forEach(function(e){if(e.isIntersecting){io.unobserve(e.target);land(e.target);}});
  },{threshold:0,rootMargin:'0px 0px -8% 0px'});
  els.forEach(function(el){io.observe(el);});
})();</script>`;

/**
 * The showcase camera. Maps the block's travel through the viewport onto --p, and
 * lerps the inlined SVG's viewBox from a centre crop out to full extent.
 *
 * The zoom crop is derived from the shot's own viewBox and keeps its aspect ratio,
 * so preserveAspectRatio never letterboxes mid-flight (which would read as the
 * artwork jumping rather than the camera moving).
 *
 * Everything is rAF-coalesced: a scroll event only marks the frame dirty. Writing
 * the viewBox attribute directly in the scroll handler would force layout on every
 * event, on the one element on the page that is expensive to lay out.
 */
const SHOWCASE_SCRIPT = `<script>(function(){
  var els=document.querySelectorAll('.showcase');if(!els.length)return;
  // Reduced motion, from the OS or the app's switch on <html>: the <img> is already the finished state.
  if(document.documentElement.dataset.a11yMotion==='reduce'||window.matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  var ZOOM=0.22;   // p=0 shows this fraction of each axis, centred - deep in the streets
  var items=[];

  // Swap the <img> for live SVG parsed from the same file. Only ever an upgrade:
  // any failure (offline, 404, unparseable, no <svg> root) leaves the image alone,
  // so the worst case is a still screenshot rather than a broken one.
  function upgrade(fig,done){
    var src=fig.getAttribute('data-shot');if(!src)return;
    fetch(src,{credentials:'same-origin'}).then(function(r){
      if(!r.ok)throw new Error(r.status);return r.text();
    }).then(function(text){
      // Strip the credential from the DOM copy: a manifest whose hash binding no
      // longer matches its bytes is a FALSE NEGATIVE waiting to happen if anyone
      // saves this markup out. The file keeps its credential; the credential line
      // on this block points at the file.
      text=text.replace(/<metadata>[\\s\\S]*?<\\/metadata>/g,'').replace(/<\\?xml[^>]*\\?>/g,'');
      // An inline SVG joins the PAGE's id space, so namespace anything it defines
      // before it can collide with another asset's clipPath or filter.
      text=text.replace(/\\bid="([^"]+)"/g,'id="sc-$1"')
               .replace(/url\\(#([^)]+)\\)/g,'url(#sc-$1)')
               .replace(/\\bhref="#([^"]+)"/g,'href="#sc-$1"');
      var doc=new DOMParser().parseFromString(text,'image/svg+xml');
      var svg=doc.documentElement;
      if(!svg||svg.nodeName!=='svg'||doc.querySelector('parsererror'))throw new Error('unparseable');
      svg.setAttribute('class','showcase-art');
      svg.setAttribute('aria-hidden','true');
      svg.setAttribute('focusable','false');
      // The figure is fit-content, so the art's intrinsic width sizes it. An SVG with
      // no width of its own falls back to the caption's width and the block shrinks
      // under the reader, moving every heading below it: carry the image's size over.
      var img=fig.querySelector('.showcase-fallback');
      svg.removeAttribute('width');svg.removeAttribute('height');
      if(img&&img.getAttribute('width')&&img.getAttribute('height')){svg.setAttribute('width',img.getAttribute('width'));svg.setAttribute('height',img.getAttribute('height'));}
      var stage=fig.querySelector('.showcase-stage');
      if(!stage)return;
      // The image carried the accessible description; the live SVG is decorative,
      // so the description moves to the stage rather than being lost in the swap.
      if(img){stage.setAttribute('role','img');stage.setAttribute('aria-label',img.getAttribute('alt')||'');}
      stage.appendChild(document.importNode(svg,true));
      if(img)img.remove();
      done(fig,stage.querySelector('.showcase-art'));
    }).catch(function(){/* keep the <img> */});
  }

  function activate(fig,svg){
    var vb=(fig.getAttribute('data-viewbox')||'').split(/\\s+/).map(Number);
    if(!svg||vb.length!==4||vb.some(function(n){return !isFinite(n);}))return;
    // Index the leaves in paint order for the stagger. Leaves only: a <g> wrapping
    // half the drawing would otherwise fade as one lump and swallow the layering.
    var leaves=svg.querySelectorAll('path,rect,circle,ellipse,line,polyline,polygon,image,text,use');
    for(var i=0;i<leaves.length;i++){leaves[i].setAttribute('data-sc-i','');leaves[i].style.setProperty('--i',i);}
    svg.style.setProperty('--n',leaves.length||1);
    items.push({fig:fig,svg:svg,vb:vb});
    fig.classList.add('showcase--live');
    mark();
  }

  // Fetch when the block is within a screen of the viewport, not on load: this is
  // the one shot on the site worth a few hundred KB, and only for a reader who is
  // actually heading towards it.
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){
      es.forEach(function(e){if(e.isIntersecting){io.unobserve(e.target);upgrade(e.target,activate);}});
    },{rootMargin:'100% 0px'});
    els.forEach(function(el){io.observe(el);});
  }else{
    els.forEach(function(el){upgrade(el,activate);});
  }

  var dirty=false;
  function frame(){
    dirty=false;
    var vh=window.innerHeight||document.documentElement.clientHeight;
    items.forEach(function(it){
      var r=it.fig.getBoundingClientRect();
      // 0 when the block's top is still near the fold, 1 by the time its middle
      // has risen to just above centre. Clamped, so scrolling past holds the end.
      var p=(vh*0.9-r.top)/Math.max(1,(vh*0.55+r.height*0.35));
      p=p<0?0:p>1?1:p;
      it.fig.style.setProperty('--p',p.toFixed(4));
      var e=1-Math.pow(1-p,3);                       // ease-out: the camera decelerates into the wide shot
      var f=ZOOM+(1-ZOOM)*e;                         // fraction of each axis on show
      var w=it.vb[2]*f,h=it.vb[3]*f;
      var x=it.vb[0]+(it.vb[2]-w)/2,y=it.vb[1]+(it.vb[3]-h)/2;
      it.svg.setAttribute('viewBox',x.toFixed(2)+' '+y.toFixed(2)+' '+w.toFixed(2)+' '+h.toFixed(2));
    });
  }
  function mark(){if(!dirty){dirty=true;requestAnimationFrame(frame);}}
  addEventListener('scroll',mark,{passive:true});
  addEventListener('resize',mark);
  frame();
})();</script>`;

/**
 * Tap-to-open for the credential card, Escape and a click outside to close it, keeping
 * an opened card on screen, and keeping aria-expanded true to what the reader sees.
 *
 * Everything else about the reveal is CSS (:hover / :focus-within), so this script
 * exists ONLY for what CSS cannot do: a touch device has no hover, a reader who
 * opened the card by tapping needs a way out, a card near a window edge has to be
 * measured to be moved, and only one card may show at a time. Every mark rests closed
 * with aria-expanded="false"; the script turns it true whenever the card shows,
 * whether a hover, the keyboard focus or a tap opened the card.
 */
const SHOT_CRED_SCRIPT = `<script>(function(){
  // "Copy signed source" - the banked art's third action (plans/105 section 6). Fetches the
  // SAME file the other two actions point at and puts its text on the clipboard, so a
  // reader can paste it straight into /verify's box and check the credential without
  // downloading anything. Wired first, and independently of the reveal below.
  var copies=document.querySelectorAll('.shot-cred-copy');
  for(var ci=0;ci<copies.length;ci++)(function(btn){
    var label=btn.querySelector('.shot-cred-copy-label')||btn;
    var rest=label.textContent,timer=null;
    function say(word){
      clearTimeout(timer);
      label.textContent=word;
      // Long enough to read, short enough that the button is honest about its label
      // again before anyone tries a second copy.
      timer=setTimeout(function(){label.textContent=rest;},2400);
    }
    btn.addEventListener('click',function(){
      var src=btn.getAttribute('data-copy-src');if(!src)return;
      fetch(src,{credentials:'same-origin'}).then(function(r){
        if(!r.ok)throw new Error(r.status);return r.text();
      }).then(function(text){
        // No clipboard (an insecure origin, an old browser, a denied permission) is
        // a refusal to pretend: the button says so rather than reporting a copy that
        // never happened. The file is still one link away.
        if(!navigator.clipboard||!navigator.clipboard.writeText)throw new Error('no clipboard');
        return navigator.clipboard.writeText(text);
      }).then(function(){
        say(btn.getAttribute('data-copied')||'Copied');
      }).catch(function(){
        say(btn.getAttribute('data-copy-failed')||'Copy failed');
      });
    });
  })(copies[ci]);
  var creds=document.querySelectorAll('.shot-cred');if(!creds.length)return;
  // Each mark keeps two flags the CSS reads as :hover and :focus-within: h while the
  // pointer is on it, f while the focus is inside it. A card shows while a tap pins it
  // (data-open), or while it is hovered or focused and not shut (data-shut).
  function shown(c){return c.hasAttribute('data-open')||(!c.hasAttribute('data-shut')&&!!(c._h||c._f));}
  // aria-expanded follows what the reader sees, however the card opened.
  function sync(){creds.forEach(function(c){var b=c.querySelector('.shot-cred-btn');if(b)b.setAttribute('aria-expanded',shown(c)?'true':'false');});}
  function close(c){c.removeAttribute('data-open');}
  // Keep an opened card inside the viewport. It opens above the glyph and grows toward
  // inline-start, so measure it: open it below the glyph when the fixed site bar would
  // cover its top (and there is room below), and slide it back by any sideways
  // overshoot past either window edge (plus an 8px margin).
  function clamp(c){
    var line=c.querySelector('.shot-cred-line');if(!line)return;
    c.removeAttribute('data-below');
    line.style.setProperty('--cred-shift','0px');
    var r=line.getBoundingClientRect(),edge=8,w=document.documentElement.clientWidth;
    var bar=document.querySelector('.site-bar'),top=(bar?bar.getBoundingClientRect().bottom:0)+edge;
    if(r.top<top&&c.getBoundingClientRect().bottom+r.height+edge*2<window.innerHeight)c.setAttribute('data-below','');
    var shift=r.left<edge?edge-r.left:(r.right>w-edge?w-edge-r.right:0);
    if(shift)line.style.setProperty('--cred-shift',Math.round(shift)+'px');
  }
  creds.forEach(function(c){
    var btn=c.querySelector('.shot-cred-btn');if(!btn)return;
    // Reaching one mark closes every other: a pinned card unpins, and a card still held
    // open by the focus or a resting pointer is shut, so one card shows at a time.
    function arrive(){
      creds.forEach(function(o){if(o===c)return;close(o);if(o._h||o._f)o.setAttribute('data-shut','');});
      clamp(c);sync();
    }
    c.addEventListener('mouseenter',function(){c._h=true;c.removeAttribute('data-shut');arrive();});
    // A shut that only the pointer was holding (Escape on a hovered card) ends when the
    // pointer leaves, so a later visit by keyboard opens the card again.
    c.addEventListener('mouseleave',function(){c._h=false;if(!c._f)c.removeAttribute('data-shut');sync();});
    // Focus arriving from outside the mark is a new visit and opens the card. A move
    // inside the mark (Escape returning focus to the glyph) keeps a shut card shut.
    c.addEventListener('focusin',function(e){
      if(!c.contains(e.relatedTarget)){c._f=true;c.removeAttribute('data-shut');}
      arrive();
    });
    // Focus moving on to another control closes a pinned card too, so a card opened
    // from the keyboard does not stay over the page once the reader has tabbed past.
    // A null relatedTarget (a click on the page, the window losing focus) leaves that
    // to the click handler below.
    c.addEventListener('focusout',function(e){
      if(c.contains(e.relatedTarget))return;
      c._f=false;
      if(!c._h)c.removeAttribute('data-shut');
      if(e.relatedTarget)close(c);
      sync();
    });
    btn.addEventListener('click',function(e){
      e.preventDefault();
      var open=!c.hasAttribute('data-open');
      creds.forEach(function(o){if(o!==c)close(o);});
      if(open){c.removeAttribute('data-shut');clamp(c);c.setAttribute('data-open','');}
      // A second tap closes the card even though the pointer and focus are still on the glyph.
      else{close(c);c.setAttribute('data-shut','');}
      sync();
    });
  });
  // Keep a shown card on screen while the page moves under it: a resize, or a scroll
  // that would carry it under the fixed site bar. Once per frame at most.
  var queued=false;
  function reclamp(){
    if(queued)return;queued=true;
    requestAnimationFrame(function(){queued=false;creds.forEach(function(c){if(shown(c))clamp(c);});});
  }
  window.addEventListener('resize',reclamp);
  window.addEventListener('scroll',reclamp,{passive:true});
  // Escape closes the card the reader is on: the one holding focus, else the one that
  // shows. Focus returns to the glyph only when it was inside that mark already, so an
  // Escape pressed anywhere else (the search box, say) never pulls the reader back up
  // the page. data-shut keeps the card closed while focus sits on its glyph.
  document.addEventListener('keydown',function(e){
    if(e.key!=='Escape')return;
    var a=document.activeElement,mine=a&&a.closest?a.closest('.shot-cred'):null,open=mine;
    if(!open)creds.forEach(function(c){if(!open&&shown(c))open=c;});
    if(!open||!shown(open))return;
    close(open);open.setAttribute('data-shut','');
    if(mine){var b=open.querySelector('.shot-cred-btn');if(b)b.focus();}
    sync();
  });
  document.addEventListener('click',function(e){
    if(e.target.closest&&e.target.closest('.shot-cred'))return;
    creds.forEach(close);sync();
  });
})();</script>`;

const SCROLL_REVEAL_SCRIPT = `<script>(function(){var els=document.querySelectorAll('.reveal');if(!els.length)return;
  // Pre-reveal on BOTH widths (plans/168 WP-3). Desktop used to wait for 10% of a band
  // to be inside the viewport minus 32px, which on this page's tall bands meant a
  // normally-paced scroller met an empty screen before the content faded in - the
  // un-revealed band still holds its layout space, so the gap is real, not perceived.
  // A positive bottom rootMargin starts the fade while the band is still below the fold.
  var opts={threshold:0,rootMargin:window.matchMedia('(max-width:768px)').matches
    ?'0px 0px 20% 0px'
    :'0px 0px 25% 0px'};
  var io=new IntersectionObserver(function(entries){entries.forEach(function(e){if(e.isIntersecting){e.target.classList.add('visible');io.unobserve(e.target);}});},opts);
  els.forEach(function(el){io.observe(el);});})();</script>`;

const LIQUID_GLASS_SCRIPT = `<script>(function(){
  // Adapted from shuding/liquid-glass (https://github.com/shuding/liquid-glass)
  var ns='http://www.w3.org/2000/svg';
  var xl='http://www.w3.org/1999/xlink';

  function smoothStep(a,b,t){t=Math.max(0,Math.min(1,(t-a)/(b-a)));return t*t*(3-2*t);}
  function len(x,y){return Math.sqrt(x*x+y*y);}
  function rrSDF(x,y,w,h,r){var qx=Math.abs(x)-w+r,qy=Math.abs(y)-h+r;return Math.min(Math.max(qx,qy),0)+len(Math.max(qx,0),Math.max(qy,0))-r;}

  function buildGlass(btn,idx){
    var rect=btn.getBoundingClientRect();
    var W=Math.round(rect.width)||180,H=Math.round(rect.height)||48;
    var id='lg'+idx;

    var canvas=document.createElement('canvas');
    canvas.width=W;canvas.height=H;
    var ctx=canvas.getContext('2d');
    var n=W*H,raw=new Float32Array(n*2),maxS=0;

    for(var i=0;i<n;i++){
      var px=i%W,py=Math.floor(i/W);
      var ux=(px+0.5)/W-0.5,uy=(py+0.5)/H-0.5;
      var d=rrSDF(ux,uy,0.3,0.2,0.55);
      var disp=smoothStep(0.8,0,d-0.15);
      var sc=smoothStep(0,1,disp);
      var dx=ux*sc-ux,dy=uy*sc-uy;
      raw[i*2]=dx;raw[i*2+1]=dy;
      if(Math.abs(dx)>maxS)maxS=Math.abs(dx);
      if(Math.abs(dy)>maxS)maxS=Math.abs(dy);
    }
    maxS=(maxS*0.5)||0.01;

    var img=new Uint8ClampedArray(n*4);
    for(var i=0;i<n;i++){
      img[i*4]  =Math.round((raw[i*2]  /maxS+0.5)*255);
      img[i*4+1]=Math.round((raw[i*2+1]/maxS+0.5)*255);
      img[i*4+2]=0;img[i*4+3]=255;
    }
    ctx.putImageData(new ImageData(img,W,H),0,0);

    var svg=document.createElementNS(ns,'svg');
    svg.setAttribute('width','0');svg.setAttribute('height','0');
    svg.setAttribute('aria-hidden','true');
    svg.setAttribute('class','lg-svg');
    svg.style.cssText='position:absolute;top:0;left:0;pointer-events:none;overflow:hidden';

    var defs=document.createElementNS(ns,'defs');
    var filter=document.createElementNS(ns,'filter');
    filter.setAttribute('id',id);
    filter.setAttribute('filterUnits','userSpaceOnUse');
    filter.setAttribute('color-interpolation-filters','sRGB');
    filter.setAttribute('x','0');filter.setAttribute('y','0');
    filter.setAttribute('width',String(W));filter.setAttribute('height',String(H));

    var feImg=document.createElementNS(ns,'feImage');
    feImg.setAttribute('result','map');
    feImg.setAttribute('x','0');feImg.setAttribute('y','0');
    feImg.setAttribute('width',String(W));feImg.setAttribute('height',String(H));
    feImg.setAttribute('preserveAspectRatio','none');
    var mapUrl=canvas.toDataURL();
    feImg.setAttribute('href',mapUrl);            // modern feImage href
    feImg.setAttributeNS(xl,'href',mapUrl);       // legacy xlink fallback (older engines)

    var feDisp=document.createElementNS(ns,'feDisplacementMap');
    feDisp.setAttribute('in','SourceGraphic');feDisp.setAttribute('in2','map');
    feDisp.setAttribute('xChannelSelector','R');feDisp.setAttribute('yChannelSelector','G');
    // 2x displacement so the refraction visibly bends whatever passes behind the
    // button (format chips, the lollipop) instead of only whispering at the edge.
    var REFRACTION_BOOST=2;
    feDisp.setAttribute('scale',String((maxS*2*W*REFRACTION_BOOST).toFixed(2)));

    filter.appendChild(feImg);filter.appendChild(feDisp);
    defs.appendChild(filter);svg.appendChild(defs);
    document.body.appendChild(svg);

    var bf='url(#'+id+') blur(0.4px) contrast(1.15) brightness(1.07) saturate(1.2)';
    // Apply synchronously. The filter auto-re-renders when its feImage map finishes
    // loading, so there's no need to defer - and NOT via img.decode(), which never
    // resolves in a hidden/throttled tab and would leave the glass unapplied.
    btn.style.backdropFilter=bf;
    btn.style.webkitBackdropFilter=bf;
  }

  function paint(){
    // Clear any filters from a previous pass so a re-run (e.g. after webfonts change
    // the button size) rebuilds cleanly instead of stacking duplicate-id filters.
    document.querySelectorAll('svg.lg-svg').forEach(function(s){ s.remove(); });
    // PRIMARY only. The displacement backdrop paints the button blank in some
    // renderers (Chromium at rest, recovering only on the hover transform), which
    // is a nuisance under the primary's black-on-white label and a blank white
    // box under the secondary's white-on-glass one - so the secondary keeps the
    // stylesheet's plain blur and never takes the SVG filter. .btn-compact (the
    // persona lanes, plans/177) opts out for the same reason over the pane's flat
    // ground; small utility buttons keep their plain fill.
    document.querySelectorAll('.btn-primary:not(.btn-compact)').forEach(function(btn,i){
      try{ buildGlass(btn,i); }catch(e){ if(window.console)console.warn('liquid-glass failed',e); }
    });
  }
  // Two rAFs so layout has settled and the buttons have their final size; re-run once
  // on full load as a belt-and-braces guard for a cold image cache.
  requestAnimationFrame(function(){ requestAnimationFrame(paint); });
  window.addEventListener('load', paint);
})();</script>`;

/**
 * The chip labels: every format the platform can WRITE, read from the same catalog
 * the /info formats table is built from (docs/site/formats-catalog.json, whose own
 * header says the counts are computed here rather than hand-maintained).
 *
 * `dir` is in|out|both - anything but "in" is exportable, so that is the whole test.
 * A token with a space in it ("CMYK PDF", "Animated WebP", "CSS variables") is a
 * LABEL, not an extension: those are skipped rather than mangled into one, and every
 * one of them but Radiance HDR already shares its extension with an entry that stays.
 * Skipping is the rule because the alternative - a lookup table of "what file
 * extension does this really use" - is exactly the hand-maintained list this replaces.
 */
function chipExtensions(): string[] {
  const catalog = loadSiteJson('formats-catalog.json') as { formats: Array<{ token?: string; dir?: string }> };
  const exts: string[] = [];
  for (const f of catalog.formats ?? []) {
    if (f.dir === 'in') continue;
    const token = String(f.token ?? '').trim();
    if (!token || /\s/.test(token)) continue;
    const ext = `.${token.toUpperCase()}`;
    if (!exts.includes(ext)) exts.push(ext);
  }
  return exts;
}

/**
 * The floating-format chip field - the landing hero's ambient effect, and (since
 * plans/105) the default masthead behind every article page's h1.
 *
 * ONE engine, two instances, because they are the same idea seen twice: Lolly's
 * output formats drifting up past whatever the page is about. What differs is not
 * the motion but the manners - the landing is a front door and may play (chips burst
 * where you tap, the loop never stops); a docs masthead is furniture on a page
 * someone came to READ, so it holds still when asked, stops when scrolled past, and
 * never reacts to a click.
 *
 * The engine takes those as options rather than branching on which page it is on:
 *
 *   palette()      → {fill,label} read at BAKE time, so a theme flip can re-bake the
 *                    existing chips in place (docs) instead of resetting the field.
 *   burst          → click/tap scatters a ring of chips (landing only).
 *   pause          → run only while the band is on screen and the tab is visible.
 *   reduceMotion   → on unless a caller passes false. When the reader asks for less
 *                    motion (the OS preference, or the app's Reduce motion switch that
 *                    THEME_INIT_SCRIPT mirrors onto <html> as data-a11y-motion), paint
 *                    ONE frame: no loop, and no burst.
 *
 * Defaults reproduce the landing (landing palette, no pausing, the loop started
 * immediately). Reduced motion is a default as well: the landing passes only
 * {burst:true}, and while the option was opt-in that left its field moving for a
 * reader who had asked for less motion.
 */
const CHIP_FIELD_JS = `
window.__lollyChipField=function(canvas,opt){
  opt=opt||{};
  var ctx=canvas.getContext('2d');
  // GENERATED at build time from docs/site/formats-catalog.json (chipExtensions()) -
  // every format the catalog says Lolly can WRITE. Not a hand list: the last one was
  // written when Lolly exported 27 formats and was still claiming 27 long after the
  // real answer had passed 40, because nothing failed when it fell behind.
  var exts=${JSON.stringify(chipExtensions())};
  // Headline formats appear ~2x as often as the rest: listing them again weights
  // them double in the pick pool (each favored ext is in the pool twice).
  var extPool=exts.concat(['.PDF','.SVG','.PNG','.MP4','.PPTX']);
  var floaters=[], fragments=[];
  // The chip colours, resolved at bake time. Two fields only: the box and its label.
  var defaultPal=function(){return{fill:'#0a4744',label:'#50c369'};};
  var palette=opt.palette||defaultPal;
  var pal=palette();
  // Ambient chip population scales with canvas width so wide heroes aren't sparse
  // and narrow/mobile ones aren't crowded - and with height past a hero's worth,
  // since the landing's field runs on behind the covers band: twice the height at
  // the same count would be half the density. Short mastheads are unaffected.
  function targetFloaters(){ return Math.max(5, Math.min(22, Math.round(cw/100*Math.max(1, ch/600)))); }
  // Logical (CSS-pixel) canvas size. The backing store is scaled by devicePixelRatio
  // so the animation stays crisp on HiDPI/Retina displays instead of being a 1x
  // bitmap the browser upscales; all motion math below stays in these logical units.
  var dpr=Math.max(1, window.devicePixelRatio||1);
  var cw=800, ch=400;

  function resize(){
    dpr=Math.max(1, window.devicePixelRatio||1);
    cw=canvas.parentElement.offsetWidth||800;
    ch=canvas.parentElement.offsetHeight||400;
    canvas.width=Math.round(cw*dpr);
    canvas.height=Math.round(ch*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    if(still) paintOnce();
  }
  function rand(a,b){return a+Math.random()*(b-a);}

  // Bake one chip (filled box + label) into an offscreen sprite. Both the ambient
  // floaters and the click-burst fragments reuse this, so the chip look lives in
  // one place; callers add their own motion fields. Pre-compositing also lets a
  // chip fade as a single group instead of each layer fading over the bg.
  // ext/fs are passed back out so a palette change can re-bake the SAME chip
  // rather than replacing it with a different word at a different size.
  function makeChip(ext,fs){
    ext=ext||extPool[Math.floor(Math.random()*extPool.length)];
    fs=fs||rand(10,22);
    var weight='700';
    ctx.font=weight+' '+fs+'px SUSE,sans-serif';
    var tw=ctx.measureText(ext).width;
    var px=fs*0.75,py=fs*0.75;
    var w=tw+px*2, h=fs+py*2, r=Math.round(fs*0.38);
    var spr=document.createElement('canvas');
    spr.width=Math.ceil(w*dpr); spr.height=Math.ceil(h*dpr);
    var sx=spr.getContext('2d');
    sx.scale(dpr,dpr);
    sx.lineJoin='round';
    rr(sx,0,0,w,h,r);
    // Borderless: a solid fill (hero background) so overlapping chips occlude each
    // other cleanly instead of letting labels behind them bleed through. The chips
    // read apart via the soft drop shadow cast at blit time (see drawChip).
    sx.fillStyle=pal.fill; sx.fill();
    sx.fillStyle=pal.label;
    sx.font=weight+' '+fs+'px SUSE,sans-serif';
    // Centre on the actual glyph box, not the em box: these labels are all-caps
    // with no descenders, so a 'middle' baseline leaves them riding high with a
    // gap at the bottom. Offset the baseline by half the ink height to balance.
    sx.textAlign='center'; sx.textBaseline='alphabetic';
    var m=sx.measureText(ext);
    var asc=m.actualBoundingBoxAscent||fs*0.7, desc=m.actualBoundingBoxDescent||0;
    sx.fillText(ext,w/2,h/2+(asc-desc)/2);
    return{spr:spr,w:w,h:h,ext:ext,fs:fs};
  }

  // Ambient chip: drifts up from below the canvas, anti-gravity, with a gentle
  // leaf-like sway. The tilt tracks the horizontal sway so it reads as floating,
  // not spinning. initial=true spreads the first batch across the full height so
  // the hero isn't empty on load; otherwise it starts just below the bottom edge.
  function makeFloater(initial){
    var c=makeChip();
    var x=rand(c.w*0.6, cw-c.w*0.6);
    var y=initial ? rand(-c.h, ch) : ch+c.h+rand(0,ch*0.35);
    return{
      spr:c.spr, w:c.w, h:c.h, ext:c.ext, fs:c.fs,
      baseX:x, x:x, y:y, vy:rand(-0.95,-0.45),
      swayPhase:rand(0,Math.PI*2), swayFreq:rand(0.006,0.016), swayAmp:rand(6,20),
      rot:0, tilt:rand(0.18,0.79)
    };
  }

  // Click burst: a chip flung outward from (x,y); drag + gravity + fade in tick().
  function makeFragment(x,y,angle){
    var c=makeChip();
    var spd=rand(4.5,11.0);
    return{
      spr:c.spr, w:c.w, h:c.h,
      x:x,y:y,
      vx:Math.cos(angle)*spd, vy:Math.sin(angle)*spd,
      rot:rand(-0.5,0.5), vrot:rand(-0.022,0.022),
      alpha:rand(0.8,1.0), life:1
    };
  }

  function explodeAt(x,y){
    var count=Math.floor(rand(12,18));
    for(var i=0;i<count;i++){
      var angle=(i/count)*Math.PI*2+rand(-0.3,0.3);
      var f=makeFragment(x,y,angle);
      f.vx*=1.5; f.vy*=1.5;
      fragments.push(f);
    }
  }

  function rr(c,x,y,w,h,r){
    c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);
    c.arcTo(x+w,y,x+w,y+r,r);c.lineTo(x+w,y+h-r);
    c.arcTo(x+w,y+h,x+w-r,y+h,r);c.lineTo(x+r,y+h);
    c.arcTo(x,y+h,x,y+h-r,r);c.lineTo(x,y+r);
    c.arcTo(x,y,x+r,y,r);c.closePath();
  }

  // Blit a chip sprite. No drop shadow: per-frame shadowBlur forces a separate blur
  // pass on every chip every frame, which dominated the hero's render cost. The
  // chips' solid fill already occludes cleanly, so overlapping chips still read apart.
  function drawChip(c,alpha){
    ctx.save();
    ctx.translate(c.x,c.y); ctx.rotate(c.rot); ctx.globalAlpha=alpha;
    ctx.drawImage(c.spr,-c.w/2,-c.h/2,c.w,c.h);
    ctx.restore();
  }

  function tick(){
    ctx.clearRect(0,0,cw,ch);

    // Fragments: drag + gravity, fade out
    for(var i=fragments.length-1;i>=0;i--){
      var f=fragments[i];
      f.vx*=0.972; f.vy=f.vy*0.972+0.03;
      f.x+=f.vx; f.y+=f.vy; f.rot+=f.vrot;
      f.life-=0.0045;
      if(f.life<=0){fragments.splice(i,1);continue;}
      // Hold the chip at full opacity for most of its life, then fall off a cliff
      // over the last ~18%. A linear fade leaves chips semi-transparent the whole
      // time, so their solid fill goes translucent and overlapping chips bleed
      // through (muddy). Squaring the tail makes the late drop bite harder.
      var t=f.life/0.18, fade=t>=1?1:t*t;
      drawChip(f, f.alpha*fade);
    }

    // Floaters: drift up, sway, fade at the top/bottom edges, recycle off-top.
    for(var i=floaters.length-1;i>=0;i--){
      var fl=floaters[i];
      fl.swayPhase+=fl.swayFreq;
      fl.y+=fl.vy;
      fl.x=fl.baseX+Math.sin(fl.swayPhase)*fl.swayAmp;
      fl.rot=Math.sin(fl.swayPhase)*fl.tilt;
      // No fade: chips ride in fully opaque from below the bottom edge, and the
      // canvas edge simply clips them as they pass the top. Drop once fully above.
      if(fl.y<-fl.h){ floaters.splice(i,1); continue; }
      drawChip(fl, 1);
    }

    // Replenish to the responsive target (also restocks after a resize grows it).
    while(floaters.length<targetFloaters()) floaters.push(makeFloater(false));

    if(running) requestAnimationFrame(tick);
  }

  // One frame, no loop - the reduced-motion rendering. The field still SAYS what it
  // says (formats, drifting); it just doesn't move while saying it.
  function paintOnce(){
    fill(true);
    ctx.clearRect(0,0,cw,ch);
    for(var i=0;i<floaters.length;i++) drawChip(floaters[i],1);
  }
  function fill(initial){
    while(floaters.length<targetFloaters()) floaters.push(makeFloater(initial));
  }

  // Read once, before the first frame. The attribute is the app's own switch, which
  // these pages pick up from its saved copy (THEME_INIT_SCRIPT), beside the OS query.
  var still=opt.reduceMotion!==false && (document.documentElement.dataset.a11yMotion==='reduce' || window.matchMedia('(prefers-reduced-motion:reduce)').matches);
  var running=false;
  function start(){
    if(running||still)return;
    running=true; requestAnimationFrame(tick);
  }
  function stop(){ running=false; }
  // Re-bake every chip in the current palette, in place: same word, same size, same
  // position, new colours. A theme flip should recolour the field, not restart it.
  function rebake(){
    pal=palette();
    for(var i=0;i<floaters.length;i++){
      var fl=floaters[i], c=makeChip(fl.ext,fl.fs);
      fl.spr=c.spr; fl.w=c.w; fl.h=c.h;
    }
    if(still) paintOnce();
  }

  new ResizeObserver(resize).observe(canvas.parentElement);
  resize();
  if(opt.burst){
    // Click/tap over the band bursts a ring of chips from the point. The canvas is
    // pointer-events:none, so we listen on the document and gate on its parent (the
    // .hero-wrap on the landing, the masthead band on an article); coords are mapped
    // into the canvas box, which covers the whole parent.
    var band=canvas.parentElement;
    var burstAt=function(e){
      if(!band.contains(e.target))return;
      if(still)return;               // a band that holds still holds still when clicked
      var rect=canvas.getBoundingClientRect();
      explodeAt(e.clientX-rect.left,e.clientY-rect.top);
    };
    if(opt.burstGuard){
      // On a page of prose the band contains real text and may later contain real
      // controls, so the effect yields to both: no burst from a link/button, and none
      // when the pointer was dragged (a text selection) rather than clicked. Fires on
      // pointerUP for exactly that reason - at pointerdown a drag is indistinguishable
      // from a tap.
      var dx=0,dy=0,downT=0;
      band.addEventListener('pointerdown',function(e){ dx=e.clientX; dy=e.clientY; downT=Date.now(); });
      band.addEventListener('pointerup',function(e){
        if(e.button!==0)return;
        if(e.target.closest('a,button,input,select,textarea,label,summary,[role="button"],[contenteditable]'))return;
        if(Math.abs(e.clientX-dx)>6||Math.abs(e.clientY-dy)>6)return;   // dragged: a selection
        if(Date.now()-downT>600)return;                                 // held: not a tap
        var sel=window.getSelection&&window.getSelection();
        if(sel&&!sel.isCollapsed)return;                                // text is selected
        burstAt(e);
      });
    }else{
      document.addEventListener('pointerdown',burstAt);
    }
  }
  fill(true);
  if(still){
    paintOnce();
  }else if(opt.pause){
    // Two gates, both cheap and both about not animating for nobody: off screen
    // (the reader has scrolled into the article) and hidden tab.
    var onScreen=true;
    var sync=function(){ if(onScreen && !document.hidden) start(); else stop(); };
    if(window.IntersectionObserver){
      new IntersectionObserver(function(es){ onScreen=es[0].isIntersecting; sync(); }).observe(canvas.parentElement);
    }
    document.addEventListener('visibilitychange',sync);
    sync();
  }else{
    start();
  }
  return {rebake:rebake,start:start,stop:stop};
};
`;

const HERO_CANVAS_SCRIPT = `<script>(function(){
  var canvas=document.getElementById('heroCanvas');
  if(!canvas)return;
  // The landing hero: default palette, running from the start, and it bursts when
  // tapped. Under reduced motion the engine's default paints one still frame instead.
  window.__lollyChipField(canvas,{burst:true});
})();</script>`;


// The way back to the app. The app notes the view a tab leaves it from (sessionStorage
// lolly:leftApp, shells/web/src/lib/back-nav.ts rememberViewOnLeave): same tab, same
// origin, read here and never sent anywhere. The served pages carry Referrer-Policy:
// no-referrer, so that note is the only way this static page can know where the reader
// was. When it is there, the return pill beside Launch App shows "<- <that view>" and
// points at its exact address; across /info pages the note stays, so the way back
// survives any number of hops. It is a plain link: Back stays Back. The address must be
// a path on this origin outside /info, and the name is set as text.
const ORIGIN_SCRIPT = `<script>(function(){
  var raw=null;try{raw=sessionStorage.getItem('lolly:leftApp');}catch(e){}
  if(!raw)return;
  var v=null;try{v=JSON.parse(raw);}catch(e){return;}
  if(!v||typeof v.href!=='string'||typeof v.label!=='string'||!v.label)return;
  if(!/^\\/(?!\\/)\\S*$/.test(v.href)||/^\\/info(\\/|$)/.test(v.href))return;
  var name=v.label.slice(0,80);
  document.querySelectorAll('a.site-return').forEach(function(a){
    a.setAttribute('href',v.href);
    var l=a.querySelector('.site-return-label');if(l)l.textContent=name;
    a.setAttribute('aria-label',(a.getAttribute('data-back-label')||'Back to {view}').replace('{view}',name));
    a.hidden=false;
  });
})();</script>`;

// Links into the app's /verify view open as a POPOUT WINDOW, not a tab - the
// whole point of the link is dragging an image from THIS page into that drop
// zone, which needs both windows visible side by side. Plain target=_blank
// backgrounds the docs page and the reader loses the image they meant to drag.
// The href stays a real link (middle-click / ctrl-click / no-JS all still work).
const VERIFY_POPOUT_SCRIPT = `<script>(function(){document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[href$="/verify"]');if(!a||e.metaKey||e.ctrlKey||e.shiftKey||e.button!==0)return;e.preventDefault();var w=Math.min(1100,screen.availWidth*.8),h=Math.min(850,screen.availHeight*.9);window.open(a.href,'lolly-verify','popup,width='+w+',height='+h+',left='+((screen.availWidth-w)/2)+',top='+((screen.availHeight-h)/2));});})();</script>`;

// Docs search. The index is fetched on first interaction, never on load, so a
// reader who doesn't search pays nothing. Results are built with DOM calls rather
// than innerHTML: the records are plain text lifted out of rendered pages, and
// code samples in them legitimately contain < and &.
const DOCS_SEARCH_SCRIPT = `<script>(function(){
var wrap=document.querySelector('.docs-search');if(!wrap)return;
var input=document.getElementById('docs-search');
var out=document.getElementById('docs-search-results');
var base=wrap.getAttribute('data-search-base')||'/info';
var records=null,pending=null,book=null,active=-1,timer;

// Folding and ranking are LollyDocsRank (docsRankScript, the app's own docs-rank.ts):
// case and diacritics fold, every term must match (adding a word narrows), and a page
// matched in its title leads its sections. An everyday question (ask-questions.json) opens
// its own section first; without that file the ranking works alone.
function get(name,none){return fetch(base+'/'+name).then(function(r){return r.ok?r.json():none;}).catch(function(){return none;});}
function load(){
  if(records)return Promise.resolve(records);
  if(!pending)pending=Promise.all([get('search-index.json',[]),get('ask-questions.json',null)])
    .then(function(j){
      try{if(j[1])book=LollyDocsRank.prepareQuestions(j[1]);}catch(e){book=null;}
      records=LollyDocsRank.prepareRecords(j[0]);return records;
    });
  return pending;
}

function close(){out.hidden=true;out.textContent='';active=-1;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');}

// Below 1000px the field folds into a round button (.site-fab--search). Pressing it
// opens the field over the bar and moves focus there; Escape on an empty field, or a
// tap anywhere else, folds it again and returns focus to the button.
var fab=document.querySelector('.site-fab--search'),bar=wrap.closest('.site-bar');
// The clear control: shown while there is text to clear, and also while the folded field
// is open over the bar, where it is the visible way to close the field again. Its name
// says which it will do.
var clearBtn=wrap.querySelector('.docs-search-clear');
function syncClear(){if(!clearBtn)return;var open=!!bar&&bar.classList.contains('is-searching');clearBtn.hidden=!input.value&&!open;clearBtn.setAttribute('aria-label',input.value?(clearBtn.getAttribute('data-clear')||'Clear search'):(clearBtn.getAttribute('data-close')||'Close'));}
function openField(){if(!bar)return;bar.classList.add('is-searching');fab.setAttribute('aria-expanded','true');input.focus();load();syncClear();}
function foldField(focusFab){if(!bar||!bar.classList.contains('is-searching'))return;bar.classList.remove('is-searching');if(fab){fab.setAttribute('aria-expanded','false');if(focusFab)fab.focus();}syncClear();}
if(fab)fab.addEventListener('click',openField);

// The sections share the bar with the field (plan 354 D7). When they do not fit beside
// it (a narrower window, or a language with long section names) the field folds into
// its round button, as below 1000px, and opens again once both fit. The fold remembers
// the room it freed, so the bar does not flip back and forth at the edge.
var tabRow=bar&&bar.querySelector('.site-tabs'),tabNav=tabRow&&tabRow.querySelector('.docs-pathways');
if(tabNav&&window.ResizeObserver){
  var freed=0;
  var roomy=function(){
    var spare=tabRow.clientWidth-tabNav.scrollWidth;
    if(!bar.classList.contains('site-bar--tight')){if(spare<0){freed=wrap.offsetWidth-(fab?fab.offsetWidth:0);bar.classList.add('site-bar--tight');}}
    else if(spare>freed+16&&!bar.classList.contains('is-searching'))bar.classList.remove('site-bar--tight');
  };
  new ResizeObserver(roomy).observe(bar);roomy();
}
if(clearBtn)clearBtn.addEventListener('click',function(){if(input.value){input.value='';close();syncClear();input.focus();}else foldField(true);});
input.addEventListener('input',syncClear);

// The panel is position:fixed to escape the sidebar's scroll clipping, so it has
// to be told where the input is - and told again whenever that moves. Clamped so
// a narrow window can't push it off the inline edge.
function place(){
  if(out.hidden)return;
  var r=input.getBoundingClientRect();
  var w=out.offsetWidth||340;
  var x=Math.max(8,Math.min(r.left,document.documentElement.clientWidth-w-8));
  out.style.top=(r.bottom+6)+'px';
  out.style.left=x+'px';
}

function render(list){
  out.textContent='';active=-1;input.removeAttribute('aria-activedescendant');
  if(!list.length){
    var e=document.createElement('div');
    e.className='docs-search-empty';
    e.textContent=out.getAttribute('data-empty')||'No matches';
    out.appendChild(e);
  }else{
    list.forEach(function(r,n){
      var a=document.createElement('a');
      a.className='docs-search-hit';a.id='docs-hit-'+n;a.setAttribute('role','option');
      a.href=base+'/'+LollyDocsRank.docsRecordAddress(r);
      if(r.e)a.hreflang='en';                 // the page is English in this language's index
      var h=document.createElement('span');h.className='hit-h';h.textContent=r.h||r.t;if(r.e&&r.h)h.lang='en';a.appendChild(h);
      if(r.h){var c=document.createElement('span');c.className='hit-c';c.textContent=r.t;a.appendChild(c);}
      if(r.x){var x=document.createElement('span');x.className='hit-x';x.textContent=r.x;if(r.e)x.lang='en';a.appendChild(x);}
      out.appendChild(a);
    });
  }
  out.hidden=false;input.setAttribute('aria-expanded','true');place();
}

function run(){
  var q=input.value.trim();
  if(!q){close();return;}
  load().then(function(rs){
    if(input.value.trim()!==q)return;   // a later keystroke already won
    var hits=LollyDocsRank.rankDocs(rs,LollyDocsRank.tokenize(q)).map(function(x){return x.rec;});
    var known=book&&LollyDocsRank.matchQuestion(book,q);
    var first=known&&rs.find(function(x){return x.rec.p+(x.rec.a?'#'+x.rec.a:'')===known.open;});
    if(first)hits=[first.rec].concat(hits.filter(function(r){return r!==first.rec;}));
    render(hits.slice(0,12));
  });
}

function move(d){
  var links=out.querySelectorAll('.docs-search-hit');if(!links.length)return;
  active=(active+d+links.length)%links.length;
  for(var i=0;i<links.length;i++)links[i].classList.toggle('is-active',i===active);
  input.setAttribute('aria-activedescendant',links[active].id);
  links[active].scrollIntoView({block:'nearest'});
}

input.addEventListener('input',function(){clearTimeout(timer);timer=setTimeout(run,90);});
input.addEventListener('focus',load);
input.addEventListener('keydown',function(e){
  if(e.key==='ArrowDown'){e.preventDefault();move(1);}
  else if(e.key==='ArrowUp'){e.preventDefault();move(-1);}
  else if(e.key==='Enter'){var l=out.querySelector('.docs-search-hit.is-active');if(l){e.preventDefault();l.click();}}
  else if(e.key==='Escape'){if(input.value){input.value='';close();syncClear();}else if(bar&&bar.classList.contains('is-searching')){foldField(true);}else{input.blur();}}
});
document.addEventListener('keydown',function(e){
  if((e.metaKey||e.ctrlKey)&&!e.altKey&&e.key&&e.key.toLowerCase()==='k'){
    e.preventDefault();
    if(fab&&getComputedStyle(fab).display!=='none'){openField();}
    else{input.focus();input.select();load();}
  }
});
document.addEventListener('click',function(e){if(!wrap.contains(e.target)&&!out.contains(e.target)){close();if(!fab||!fab.contains(e.target))foldField(false);}});
addEventListener('resize',place);
addEventListener('scroll',place,true);   // capture: the rail scrolls, not the window
})();</script>`;

// The phone menu is a native <details>, so it opens and closes with no script at all.
// This adds what a disclosure lacks as an overlay. Focus moving out of the menu closes
// it (the WAI-ARIA disclosure navigation pattern), so the next control a keyboard
// reader reaches is never hidden under the open sheet (WCAG 2.4.11). Escape closes the
// menu too: focus returns to the menu button when it was inside the menu, and stays
// where it is otherwise. A tap outside the menu, or on one of its links, also closes the menu.
const HAMBURGER_SCRIPT = `<script>(function(){
var menu=document.querySelector('.site-menu');if(!menu)return;var sum=menu.querySelector('summary');
function close(focus){if(!menu.open)return;menu.open=false;if(focus&&sum)sum.focus();}
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&menu.open){e.preventDefault();close(menu.contains(document.activeElement));}});
document.addEventListener('pointerdown',function(e){if(menu.open&&!menu.contains(e.target))close(false);});
menu.addEventListener('focusout',function(e){if(menu.open&&e.relatedTarget&&!menu.contains(e.relatedTarget))close(false);});
menu.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('.site-sheet a[href]'))close(false);});
})();</script>`;


// ── i18n: site chrome (nav/sidebar/footer labels) + per-locale page sources ──
//
// A flat {EnglishSource: Translated} catalog per language (docs/i18n/<lang>/
// site.json), generated by `pnpm run translate --corpus site` (see
// plans/38-localize.md section 8) - the same English-as-key, identity-fallback contract
// as the SPA's i18n.ts. Page BODY content follows the same fallback: a
// docs/i18n/<lang>/<slug>.md sidecar is used when present, else the page ships
// in English inside the localized chrome rather than 404ing.
function loadSiteCatalog(lang: Lang): Record<string, string> {
  if (lang === 'en') return {};
  const p = resolve(__dirname, 'i18n', lang, 'site.json');
  if (!existsSync(p)) return {};
  try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return {}; }
}
// Set once per locale pass in build(); read by every t() call during that pass.
let activeCatalog: Record<string, string> = {};
function t(s: string): string { return activeCatalog[s] ?? s; }

// The locale of the page currently being rendered (mirrors activeCatalog). Read by
// inline()'s screenshot rewrite so a translated page can point at a localized shot
// (<slug>.<lang>.<ext>, captured with ?lang= injected) when one exists, else the
// English baseline. Set in build()'s per-locale loop.
let activeLang: Lang = 'en';
// The registry source of the page being rendered (`create-a-tool.md`, `work/catalog.md`,
// `../README.md`), so a link to a Markdown file resolves from that page's own
// directory. A locale page keeps its English source here, because a translation keeps
// the English link targets. Empty outside a page render, which resolves from docs/.
let activeSrc = '';
/** A `<slug>.<lang>.<ext>` localized shot exists on disk (docs/shots/) for this pass? */
function localizedShot(slug: string, ext: string): string | null {
  if (activeLang === 'en') return null;
  const name = `${slug}.${activeLang}.${ext}`;
  return existsSync(resolve(__dirname, 'shots', name)) ? name : null;
}

/**
 * The dark-theme twin of an already-resolved shot filename, if the pipeline
 * captured one (`dark=1` on the recipe → `<slug>[.<lang>].dark.<ext>`).
 *
 * Derived from the file the locale resolver just chose, never from the slug: a
 * translated page must pair its own translated light shot with its own translated
 * dark shot. Falling back to the English dark file would make the reader's theme
 * toggle change the LANGUAGE of the picture.
 */
function darkShot(file: string): string | null {
  const name = file.replace(/\.(\w+)$/, '.dark.$1');
  return existsSync(resolve(__dirname, 'shots', name)) ? name : null;
}

// The example bank (docs/examples.ts), as the strip in a guide needs each piece: its name,
// the tool's own name, the picture's measured size and the link that opens the same values.
const TOOL_NAMES = new Map<string, string>(JSON.parse(readFileSync(catalogFile('tools/index.json'), 'utf8'))
  .tools.map((tool: { id: string; name: string }) => [tool.id, tool.name]));
/** The tool's name as the app shows it in the page's language, from the tool's own i18n file. */
function localToolName(id: string): string | null {
  if (activeLang === 'en') return null;
  const file = toolFile(id, `i18n/${activeLang}.json`);
  return file && existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as { name?: string }).name ?? null : null;
}
const EXAMPLE_LINKS = new Map<string, ExampleResolution>();
for (const e of EXAMPLES.filter(exampleRendered)) {
  const size = shotSize(exampleFile(e), resolve(EXAMPLES_DIR, exampleFile(e)));
  EXAMPLE_LINKS.set(e.id, {
    title: e.title, alt: e.alt, tool: TOOL_NAMES.get(e.tool) ?? e.tool,
    src: `/info/examples/${exampleFile(e)}`, width: size?.w ?? e.w, height: size?.h ?? e.h, href: await exampleHref(e),
  });
}

// The build-time DocsRenderContext: the adapter the shared renderer
// (@lolly-tools/docs-render) calls into. It reads facts from the filesystem + C2PA
// manifests here; the in-app docs view (M2) will implement the same surface over a
// shipped docs-manifest.json. lang/htmlLang/t are GETTERS so this single const reflects
// the live per-locale module state (activeLang/activeCatalog); nextCredId shares the one
// process-global credSeq counter across every page and locale, so ids stay byte-identical.
const docCtx: DocsRenderContext = {
  get lang() { return activeLang; },
  get htmlLang() { return LANG_META[activeLang]?.htmlLang ?? activeLang; },
  t: (s) => t(s),
  docIcon: (k) => docIcon(k),
  docLogo: (k) => docLogo(k),
  docLogoBlock: (ks) => docLogoBlock(ks),
  nextCredId: () => `shot-cred-${++credSeq}`,
  localizedShot: (slug, ext) => localizedShot(slug, ext),
  darkShot: (f) => darkShot(f),
  diagramDark: (file) => {
    const name = file.replace(/\.svg$/, '.dark.svg');
    return name !== file && existsSync(resolve(__dirname, name)) ? name : null;
  },
  // The contract's second arg is a served /info/ URL (a page asset), which this impl
  // resolves to its built path; a bare shot (no assetSrc) reads from docs/shots/<file>.
  shotSize: (f, assetSrc) => shotSize(f, assetSrc ? resolve(outDir, assetSrc.replace(/^\/info\//, '')) : undefined),
  sourceLink: (url) => resolveSourceLink(url, activeSrc, {
    pages: DOCS_REGISTRY.pages,
    repoFile: (path) => existsSync(resolve(repoRoot, path)),
  }),
  tryLink: (file) => {
    if (file.startsWith('diagrams/')) return diagramRecipes()[file.replace(/\.svg$/, '')] ?? null;
    const def = shotRecipe(file.split('.')[0] ?? '');
    return def?.tryIt && def.route.startsWith('/') ? { route: def.route } : null;
  },
  // The credential FACTS, read off the served bytes. Path reconstruction reproduces
  // exactly what each shotCredential call site used to pass as `from.path`: a bare shot
  // reads docs/shots/<file>; a page asset/mascot reads outDir/<rel>; banked art (art:true)
  // reads docs/<bank>/<file>. `file` (the ext/basename/recipe-slug) and `rel` (the read
  // path) can differ for banked art, and each is used where the original used it.
  credential: (file, opts): CredentialFacts | null => {
    const art = !!opts?.art;
    let path: string;
    let src: string;
    if (!opts) {
      path = resolve(__dirname, 'shots', file);
      src = `/info/shots/${file}`;
    } else {
      src = opts.assetSrc ?? `/info/shots/${file}`;
      const rel = src.replace(/^\/info\//, '');
      path = art ? resolve(__dirname, rel) : resolve(outDir, rel);
    }
    const p = readShotProvenance(path);
    if (!p) return null;
    const anat = readShotAnatomy(path);
    const def = art ? null : shotRecipe(file.split('.')[0] ?? '');
    return {
      signer: p.signer,
      generator: p.generator,
      when: p.when,
      dimensions: p.dimensions,
      ai: p.ai,
      model: p.model,
      oversight: p.oversight,
      anat: anat
        ? { kind: anat.kind, paths: anat.paths, nodes: anat.nodes, groups: anat.groups, images: anat.images, elements: anat.elements, bytes: anat.bytes }
        : null,
      recipe: def ? { width: def.width, height: def.height, dpi: def.dpi, walker: def.walker } : null,
      src,
      canCopySource: art,
    };
  },
  example: (id) => {
    const e = EXAMPLE_LINKS.get(id);
    const tool = EXAMPLES.find(x => x.id === id)?.tool ?? '';
    return e ? { ...e, title: t(e.title), alt: t(e.alt), tool: localToolName(tool) ?? e.tool } : null;
  },
  showcase: (slug) => {
    const file = `${slug}.svg`;
    const path = resolve(__dirname, 'shots', file);
    if (!existsSync(path)) return null;
    const vb = /viewBox="([\d.\-\s]+)"/.exec(readFileSync(path, 'utf-8'))?.[1]?.trim().split(/\s+/).map(Number);
    if (!vb || vb.length !== 4 || vb.some((n) => !Number.isFinite(n))) return null;
    const size = shotSize(file);
    return { viewBox: vb.join(' '), file, src: `/info/shots/${file}`, width: size?.w, height: size?.h };
  },
  art: (bank, id) => {
    const resolved = resolveDocsArt(bank, id, { dir: __dirname, lang: activeLang });
    if (!resolved) return null;
    const inlined = inlineDocsArt(resolved);
    if ('error' in inlined) return null;
    return { html: inlined.html, file: resolved.file, src: resolved.src };
  },
};

function resolvePageSrc(page: Page, lang: Lang): string {
  if (lang !== 'en') {
    const localized = resolve(__dirname, 'i18n', lang, `${page.slug}.md`);
    if (existsSync(localized)) return localized;
  }
  return resolve(__dirname, page.src);
}

// English lives at /info/<door>/<slug>.html (the landing at /info/); every
// other locale mirrors the tree under /info/<lang>/… (plans/177 P1).
function localeHref(lang: Lang, slug: string): string {
  // A generated side-door page carries a directory-style slug (formats/svg,
  // convert/heic-to-jpg) and is served from its own folder as .../index.html,
  // so its URL is the directory, not a .html file. No hand-authored page slug
  // has a slash, so this branch only ever fires for the generated pages.
  // A hub's slug is its folder's index (formats/index), and its URL is the folder.
  if (slug.includes('/')) return (lang === 'en' ? `/info/${slug}/` : `/info/${lang}/${slug}/`).replace(/\/index\/$/, '/');
  const file = slug === 'index' ? 'index.html' : `${pathSlug(slug)}.html`;
  return lang === 'en' ? `/info/${file}` : `/info/${lang}/${file}`;
}
// A translated navigation bar does not make an English article a translation.
// Keep language switching available everywhere. Only advertise versions with
// their own content, including translations built by the landing renderer.
const discoveryLocales = new Map<string, readonly Lang[]>();
function indexedLanguages(slug: string): readonly Lang[] {
  const cached = discoveryLocales.get(slug);
  if (cached) return cached;
  const page = pages.find(p => p.slug === slug);
  const genre = MUSIC_GENRES.find(g => genrePageSlug(g.mood) === slug);
  const languages = LANGS.filter(lang => {
    if (lang === 'en' || slug === 'index') return true;
    if (page) return resolvePageSrc(page, lang) !== resolvePageSrc(page, 'en');
    if (genre) return musicCopy(genre.mood, lang)?.description !== musicCopy(genre.mood, 'en')?.description;
    // The specification, format descriptions and conversion instructions
    // are English even where the navigation and some labels are translated.
    return false;
  });
  discoveryLocales.set(slug, languages);
  return languages;
}

/** True when `slug` has no translation, so its page in `lang` has an English article. */
function inEnglish(lang: Lang, slug: string): boolean {
  return lang !== 'en' && !indexedLanguages(slug).includes(lang);
}
/** lang and dir for an English label on a page in another language, or ''. */
const enAttrs = (s: string): string => (activeLang === 'en' ? '' : englishAttrs(s, t));
/** The word for English in a page's own language. CSS uses it as the spoken name of the
 *  EN mark beside a link to an English page (docs-language.css). */
function englishWord(lang: Lang): string {
  return new Intl.DisplayNames([LANG_META[lang].htmlLang], { type: 'language' }).of('en') ?? 'English';
}

function publicPageUrl(lang: Lang, slug: string): string {
  // Specification chapters are files. The other generated pages use directories.
  if (slug.startsWith(SPEC_BASE + '/')) return `${SITE_URL}/info/${slug}.html`;
  const path = localeHref(indexedLanguages(slug).includes(lang) ? lang : 'en', slug);
  return SITE_URL + (slug === 'index' ? path.replace(/index\.html$/, '') : path);
}

function hrefToSlug(href: string): string {
  const bare = href.replace(/^\/info\//, '').replace(/\.html$/, '');
  const m = bare.match(/^([\w-]+)\/([\w-]+)$/);
  return m && DOOR_DIRS.has(m[1]!) ? m[2]! : bare;
}

/** Every address a page has under /info/ (its path, its slug and its older names), with
 *  the section an older name opens at. */
let addresses: Map<string, { page: Page; anchor?: string }> | undefined;
function pagesByAddress(): Map<string, { page: Page; anchor?: string }> {
  if (addresses) return addresses;
  addresses = new Map();
  for (const entry of DOCS_REGISTRY.pages) {
    const page = pages.find((p) => p.slug === entry.slug);
    if (!page) continue;
    for (const alias of entry.aliases) addresses.set(alias, { page, ...(entry.aliasAnchors?.[alias] ? { anchor: entry.aliasAnchors[alias]! } : {}) });
  }
  for (const page of pages) { addresses.set(page.slug, { page }); addresses.set(pathSlug(page.slug), { page }); }
  return addresses;
}

// Rewrite an href authored in the (always-English) landing-page JSON content -
// either "/" (the app root) or an internal "/info/<slug>.html" page - to the
// equivalent URL for `lang`, so a Spanish landing page's CTAs/links don't dump
// the visitor back into English. The app root gets a `?lang=` query override
// (a session-only override the SPA's initI18n reads at the top of its
// precedence chain - see shells/web/src/main.ts/i18n.ts) since, unlike /info,
// it has no per-locale path to link to instead.
function localizeHref(lang: Lang, href: string): string {
  if (href === '/') return lang === 'en' ? '/' : `/?lang=${lang}`;
  // Accept both the flat authored form (/info/<slug>.html - content JSON keeps
  // writing this; localeHref doorizes it) and an already-doored href.
  const m = href.match(/^\/info\/(?:([\w-]+)\/)?([\w-]+)\.html$/);
  if (!m) return href;
  if (m[1] && !DOOR_DIRS.has(m[1])) return href;
  return localeHref(lang, m[2]!);
}

// Language-switcher indicator (~/Build/language-icon.svg), inlined with
// fill="currentColor" so it themes with the surrounding nav text. Same markup
// as shells/web/src/i18n.ts's LANG_ICON_SVG - duplicated (not imported) since
// this static-site generator has no shared module boundary with the SPA.
const LANG_ICON_SVG = `<svg class="lang-switch-icon" viewBox="0 0 440.332 510.236" fill="currentColor" aria-hidden="true"><path d="m311.768 445.719 12.531 20.615c-31.404 20.067-66.19 30.034-103.148 33.127h-16.436c-3.287 0-19.54-2.008-20.088-2.008-6.026-.913-12.235-2.009-17.896-3.287q-15.34-3.562-30.68-9.315c-7.487-2.739-15.34-6.391-22.28-9.86-3.469-1.644-6.573-3.287-9.86-5.296-1.096-.548-6.94-4.748-9.862-4.748-3.287 0-5.297 2.556-5.297 5.295 0 1.644.184 3.106 2.375 4.566 12.418 8.218 25.566 14.426 38.166 19.174 6.94 2.74 14.063 5.296 21.367 7.305 4.2 1.278 8.948 2.558 13.33 3.47 5.662 1.279 11.689 2.375 17.35 3.288 6.392.913 13.15 1.643 19.541 2.191 36.8 0 80.597-5.566 122.537-30.498 1.721-1.243 4.493-2.286 6.744-3.758l11.428 18.801 15.725-45.576z"/><path d="m639.838 180.403-40.768-12.976V48.363c0-3.47-2.557-5.843-5.844-5.843-2.556 0-84.917 28.306-91.492 30.68-22.334 7.444-86.798 29.733-86.798 29.733-1.034.297-2.638.787-4.741 1.449L252.855 48.85a1.826 1.826 0 0 0-2.435 1.722v106.724c-24.405 8.17-41.808 14.02-42.701 14.335-1.644.548-4.2.913-5.662 2.922-.73.73-.913 2.009-1.278 2.922v306.982c0 .365.183.547.183.73 1.095 2.374 3.104 3.835 5.296 3.835 2.739 0 208.367-69.03 212.933-70.856.215-.072.458-.24.697-.438L638.73 487.48a1.826 1.826 0 0 0 2.38-1.74V182.143c0-.795-.514-1.5-1.272-1.74M410.973 409.4l-199.054 66.29V182.04l199.054-66.29ZM587.93 55.668v108.213l-164.492-52.354Zm-20.243 329.6-10.52-38.43-60.517-18.341-13.013 31.304-29.292-8.886 62.178-152.587 28.508 8.636 51.939 187.188zm-183.723-51.715c-1.658-.602-35.965-14.814-40.828-17.142-3.98-1.914-13.737-6.04-18.328-7.913 12.931-19.938 21.094-34.984 22.18-37.276 2.012-4.193 15.699-30.976 16.018-32.625.31-1.67.7-7.843.399-9.31-.302-1.495-5.32 1.38-12.134 3.69-6.824 2.3-19.794 10.735-24.803 11.793-5.027 1.048-21.094 7.135-29.316 9.863s-23.773 7.475-30.17 9.202c-6.406 1.728-11.998 1.865-15.581 2.951 0 0 .477 5.019 1.428 6.523.94 1.505 4.33 5.194 8.27 6.224 3.942 1.037 10.465.62 13.436-.058 2.97-.69 8.114-3.204 8.804-4.301.698-1.116-.36-4.553.814-5.592 1.186-1.028 16.843-4.688 22.755-6.474 5.911-1.817 28.54-9.61 31.607-9.213-.971 3.223-19.173 39.276-25.035 50.032-5.864 10.755-39.926 58.07-47.177 66.408-5.505 6.338-18.843 22.558-23.463 26.218 1.165.322 9.425-.387 10.93-1.318 9.377-5.777 24.996-25.22 30.026-31.142 14.949-17.532 28.083-35.947 38.497-51.75h.011c2.03.845 18.434 14.21 22.714 17.173 4.281 2.96 21.173 12.385 24.833 13.948 3.66 1.583 17.725 8.068 18.317 5.873.591-2.213-2.544-15.154-4.204-15.784m-106.167-120.33c-1.118-1.098 1.455 8.968 5.036 12.59 6.35 6.405 11.31 7.23 13.95 7.337 5.844.233 13.056-1.456 17.338-3.25 4.144-1.769 11.405-5.476 14.153-10.883.583-1.156 2.173-3.097 1.174-7.893-.757-3.689-3.106-4.98-5.97-4.775-2.863.193-11.532 2.505-15.725 3.794-4.194 1.273-12.834 3.903-16.6 4.72-3.756.814-12.038-.379-13.356-1.64" transform="translate(-200.78 -42.52)"/><path d="m529.556 247.883-21.718 52.496 39.929 12.104z" transform="translate(-200.78 -42.52)"/></svg>`;


// The persistent, combined language picker - same control, same options, on
// every /info page and (via the shared `lang` localStorage key - see i18n.ts's
// initI18n) on the app itself. Renders as a FAB button that opens a menu, matching
// the app's UX. The menu lists all languages with flags and native names, defaulting
// to most-spoken-first order (total speakers, largest first) with an A–Z toggle at the top - the
// choice is shared with the app's lang menu via the same-origin 'langSort'
// localStorage key. Clicking a language navigates to that locale's version
// of the current page and saves the choice to localStorage.
function langPickerHtml(lang: Lang, slug: string, menuOnly = false): string {
  const flags = (code: Lang): string => {
    const flagCodes = LANG_META[code].flags ?? [];
    if (!flagCodes.length) return '';
    const flagEmoji = (cc: string): string => {
      const s = String(cc ?? '').trim().toUpperCase();
      if (!/^[A-Z]{2}$/.test(s)) return '';
      if (s === 'AU') return '🐨';
      const RI = 0x1f1e6;
      const A = 'A'.charCodeAt(0);
      return String.fromCodePoint(RI + s.charCodeAt(0) - A, RI + s.charCodeAt(1) - A);
    };
    return `<span class="lang-menu-flags" aria-hidden="true">${flagCodes.map(flagEmoji).join('')}</span>`;
  };
  // data-idx = position in the server-rendered speakers order - the client's
  // speakers re-sort tie-breaks on it so an az→speakers round trip restores THIS
  // exact order (equal-speakers pairs would otherwise settle in az-relative order).
  const options = sortedLangs('speakers').map((l, i) =>
    `<button type="button" class="lang-menu-item" data-lang="${l}" data-href="${esc(localeLink(l, slug))}" data-name="${esc(LANG_META[l].nativeName)}" data-speakers="${LANG_META[l].speakers}" data-idx="${i}" role="menuitemradio" aria-checked="${l === lang}" lang="${LANG_META[l].htmlLang}" dir="${LANG_META[l].dir ?? 'ltr'}">${flags(l)}<span class="lang-menu-name">${esc(LANG_META[l].nativeName)}</span></button>`,
  ).join('');
  const sortTabs = `<div class="lang-sort-tabs" role="tablist" aria-label="${esc(t('Sort languages'))}"><button type="button" class="lang-sort-tab" role="tab" data-sort="speakers" aria-selected="true">№ ${esc(t('Speakers'))}</button><button type="button" class="lang-sort-tab" role="tab" data-sort="az" aria-selected="false">A–Z</button></div>`;
  const menu = `<div class="lang-menu" role="group" aria-label="${esc(t('Language'))}" data-nosnippet hidden>${sortTabs}<div class="lang-menu-list" role="menu" aria-label="${esc(t('Language'))}">${options}</div></div>`;
  // The reader adopts the landing header and wires its own language menu.
  // Keep the static popover outside the article and its stacking context.
  return menuOnly ? menu : `<div class="lang-fab-wrap">${langButton()}${menu}</div>`;
}
function langButton(): string {
  return `<button type="button" class="site-fab site-fab--lang" aria-label="${esc(t('Language'))}" aria-haspopup="menu" aria-expanded="false" title="${esc(t('Language'))}">${LANG_ICON_SVG}</button>`;
}
const LANG_PICKER_SCRIPT = `<script>
(function(){
  // Two ways in: the round Language button in the bar, and the Language row in the
  // phone menu. The row closes the menu first, so the language menu then hangs from the
  // menu's own button, which is where focus returns when it closes.
  const triggers = [...document.querySelectorAll('.site-fab--lang, .site-lang-row')];
  const menu = document.querySelector('.lang-menu');
  if (!triggers.length || !menu) return;
  let anchor = triggers[0];
  const list = menu.querySelector('.lang-menu-list');
  const sortTabs = [...menu.querySelectorAll('.lang-sort-tab')];
  // Reorder the menu in place: speakers (descending data-speakers) or A–Z
  // (data-name). The choice persists via the 'langSort' localStorage key,
  // shared same-origin with the app's language menu.
  function applySort(mode, persist) {
    sortTabs.forEach(tab => tab.setAttribute('aria-selected', String(tab.dataset.sort === mode)));
    const items = [...list.querySelectorAll('.lang-menu-item')];
    items.sort((a, b) => mode === 'az'
      ? a.dataset.name.localeCompare(b.dataset.name, 'en')
      : (Number(b.dataset.speakers) - Number(a.dataset.speakers)) || (Number(a.dataset.idx) - Number(b.dataset.idx)));
    items.forEach(item => list.appendChild(item));
    if (persist) { try { localStorage.setItem('langSort', mode); } catch (err) {} }
  }
  try { if (localStorage.getItem('langSort') === 'az') applySort('az', false); } catch (err) {}
  let isOpen = false;
  // Under the button it hangs from, its inline-end edge on the button's, held 8px
  // inside the window either way and no taller than the room below.
  function positionMenu() {
    const rect = anchor.getBoundingClientRect();
    if (rect.bottom <= 0) { close(false); return; }
    const vw = document.documentElement.clientWidth;
    const w = menu.offsetWidth;
    menu.style.top = (rect.bottom + 8) + 'px';
    menu.style.maxHeight = Math.max(160, window.innerHeight - rect.bottom - 24) + 'px';
    if (document.documentElement.dir === 'rtl') {
      menu.style.right = 'auto';
      menu.style.left = Math.max(8, Math.min(rect.left, vw - w - 8)) + 'px';
    } else {
      menu.style.left = 'auto';
      menu.style.right = Math.max(8, Math.min(vw - rect.right, vw - w - 8)) + 'px';
    }
  }
  function close(returnFocus) {
    if (!isOpen) return;
    menu.hidden = true;
    triggers.forEach(t => t.setAttribute('aria-expanded', 'false'));
    isOpen = false;
    document.removeEventListener('pointerdown', onOutside);
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', positionMenu);
    window.removeEventListener('scroll', positionMenu);
    if (returnFocus && anchor) anchor.focus();
  }
  function open(from) {
    if (isOpen) return;
    const sheet = from.closest('details');
    if (sheet) { sheet.open = false; anchor = sheet.querySelector('summary') || from; } else anchor = from;
    menu.hidden = false;
    from.setAttribute('aria-expanded', 'true');
    isOpen = true;
    positionMenu();
    const current = menu.querySelector('.lang-menu-item[aria-checked="true"]') || menu.querySelector('.lang-menu-item');
    if (current) current.focus();
    setTimeout(() => document.addEventListener('pointerdown', onOutside), 0);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', positionMenu);
    if (anchor.closest('.form-page')) window.addEventListener('scroll', positionMenu, { passive: true });
  }
  function onOutside(e) {
    if (!menu.contains(e.target) && !triggers.some(t => t.contains(e.target))) close(false);
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.stopPropagation(); close(true); return; }
    if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return;
    const items = [...menu.querySelectorAll('.lang-menu-item')];
    const i = items.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    const step = e.key === 'ArrowDown' ? 1 : -1;
    items[(i + step + items.length) % items.length].focus();
  }
  triggers.forEach(t => t.addEventListener('click', () => isOpen ? close(true) : open(t)));
  // Focus moving on out of the open list closes it, so the control that takes focus
  // next is never hidden beneath the list (WCAG 2.4.11). Back onto its own button is
  // not leaving: the list hangs from there.
  menu.addEventListener('focusout', e => {
    const to = e.relatedTarget;
    if (isOpen && to && !menu.contains(to) && !triggers.includes(to)) close(false);
  });
  menu.addEventListener('click', e => {
    const tab = e.target.closest('.lang-sort-tab');
    if (tab) {
      if (tab.getAttribute('aria-selected') === 'true') return;
      applySort(tab.dataset.sort === 'az' ? 'az' : 'speakers', true);
      // Re-appending items blurs a focused one to <body> in browsers that don't
      // focus buttons on click - keep focus inside the open menu.
      if (!menu.contains(document.activeElement)) tab.focus();
      return;
    }
    const btn = e.target.closest('.lang-menu-item');
    if (!btn) return;
    try { localStorage.setItem('lang', btn.dataset.lang); } catch(err) {}
    const target = new URL(btn.dataset.href, location.href);
    if (target.origin === location.origin && anchor.closest('.form-page')) {
      target.search = location.search;
      target.hash = location.hash;
      target.searchParams.delete('lang');
      // English has no locale prefix. Honour a manual switch even when
      // the browser blocks storage on the next page.
      if (btn.dataset.lang === 'en') target.searchParams.set('lang', 'en');
    }
    location.href = target.href;
  });
})();
</script>`;

/**
 * The pathways strip: the documentation sections, as
 * text tabs (plan 277 step 3c, decision D15). The in-app reader adopts this very
 * element from the fetched page (lib/docs-nav.ts extractPathways), so both readers
 * show one strip rather than two copies built apart. The current section is
 * `.active`; `aria-current` says "page" on the section's own hub and "true" on a page
 * within that section. A page with a masthead carries the strip at the top of its
 * band; a page with none carries it in a slim band of its own (pathwaysBand).
 *
 * The phone menu opens with the same links as rows (`inSheet`): a plain group there,
 * not a second navigation landmark of the same name, and not a `nav.docs-pathways`,
 * so the in-app reader always adopts the page's own strip.
 */
function pathwaysStrip(lang: Lang, activeHref: string, activePathway: Pathway | undefined, isLanding: boolean, inSheet: boolean | 'links' = false): string {
  const tab = (href: string, label: string, current: '' | 'page' | 'true'): string =>
    `<a class="docs-pathway${current ? ' active' : ''}" href="${localeHref(lang, hrefToSlug(href))}"${current ? ` aria-current="${current}"` : ''}>${esc(label)}</a>`;
  // The sections only. The docs front door is not a section: the bar's Lolly pill goes
  // there on /info, and the app's bottom bar calls it Docs (Andy, 2026-11-06, plan 354
  // D2: "Docs" everywhere, and "Welcome" leaves the section tabs).
  const links = NAV.flat().map((n) => {
    const current = isLanding ? '' : n.href === activeHref ? 'page' : NAV_PATHWAY[n.href] === activePathway ? 'true' : '';
    return tab(n.href, t(n.label), current);
  }).join('');
  if (inSheet === 'links') return links;
  return inSheet
    ? `<div class="site-sheet-sections" role="group" aria-label="${esc(t('Documentation sections'))}">${links}</div>`
    : `<nav class="docs-pathways" aria-label="${esc(t('Documentation sections'))}">${links}</nav>`;
}

/** The strip in a slim band of its own, for a page with no masthead: at the top of the
 *  page (clearing the bar), or `flow` inside a page whose opening is its own (the
 *  landing's hero). `wide` aligns it to a page without a rail. `note` is the line about
 *  an English article, close under the title it belongs to. `full` starts at the edge of
 *  the column, where a generated page's text does. */
function pathwaysBand(strip: string, opts: { flow?: boolean; wide?: boolean; note?: boolean; full?: boolean } = {}): string {
  const cls = `docs-strip-band${opts.flow ? ' docs-strip-band--flow' : ''}${opts.wide ? ' docs-strip-band--wide' : ''}${opts.note ? ' docs-strip-band--note' : ''}${opts.full ? ' docs-strip-band--full' : ''}`;
  return `<div class="${cls}"><div class="docs-mast-inner">${strip}</div></div>`;
}

/** One of the phone menu's disclosures: the shared reading component's markup
 *  (packages/docs-render detailsBlock), without an id, since two sit in every page. */
function sheetDisclosure(title: string, glyph: string, body: string, open: boolean): string {
  return `<details class="doc-details"${open ? ' open' : ''}>`
    + `<summary><span class="doc-details-glyph" aria-hidden="true">${glyph}</span>`
    + `<span class="doc-details-title">${esc(title)}</span>`
    + `<span class="doc-details-chev" aria-hidden="true">${docIcon('adm-chevron')}</span></summary>`
    + `<div class="doc-details-body">${body}</div></details>`;
}

/** What the phone menu lists besides its fixed rows, for one page. */
interface SheetParts {
  /** This section's pages (the rail's links), or a page's own list (Page.rail). */
  pages: { title: string; body: string } | null;
  /** This page's h2 headings, for "On this page". */
  headings: Array<{ id: string; text: string }>;
  /** The documentation sections as rows, which open the sheet on every page. */
  sections: string;
}

/**
 * The site bar: the app's top row (decision D14). The home pill on the inline start;
 * the six sections in the middle, where the app keeps its view tabs (plan 354 D7: the
 * pathways strip moved here from the masthead); then search, Language, Theme, GitHub
 * and Launch App; and, below 48em, the menu button whose sheet is the app's profile
 * menu and carries the sections instead. The landing keeps its strip in the page under
 * the hero, so its bar has none. The landing's bar starts transparent over its hero
 * (NAV_SOLID_JS adds the ground once the hero has scrolled away).
 *
 * The sheet puts navigation first (the sections, this section's pages, this page's
 * headings), then the tools (theme, Language, GitHub), then Launch App. The tools and
 * Launch App show only below 40em, where they have left the bar.
 */
function buildNav(lang: Lang, slug: string, isLanding: boolean | undefined, sheet: SheetParts, strip: string) {
  const launchHref = esc(localizeHref(lang, '/'));
  const launch = `<a href="${launchHref}" class="btn btn--primary site-launch">${esc(t('Launch App'))}${docIcon('chrome-arrow')}</a>`;
  // The way back, beside Launch App rather than in its place (plan 354 D7): hidden until
  // the origin script (ORIGIN_SCRIPT) finds the app view this tab came from, then it
  // names that view and points at its exact address, so it reads "<- QR Code".
  const back = `<a href="${launchHref}" class="btn--glass site-return" data-back-label="${esc(t('Back to {view}'))}" hidden>${docIcon('chrome-back')}<span class="site-return-label"></span></a>`;
  const settingsRow = `<a class="profile-menu-item" href="${esc(`${localizeHref(lang, '/')}#/settings`)}"><span>${esc(t('Settings'))}</span>${docIcon('chrome-settings')}</a>`;
  // Beta: English only, and deliberately not run through t() - it must not enter the
  // translation corpora, because it is meant to come straight back out again once the
  // docs are no longer a draft.
  const beta = lang === 'en' ? '<span class="site-beta">Beta</span>' : '';
  const home = `<a href="${localeHref(lang, 'index')}" class="btn--glass site-home"><img src="/icons/icon-192.png" alt="" width="26" height="26"><span>Lolly</span>${beta ? ` ${beta}` : ''}</a>`;
  const themeLabel: Record<string, string> = { light: t('Light'), dark: t('Dark'), brand: t('Brand') };
  const themeGlyph: Record<string, string> = { light: THEME_SVG_SUN, dark: THEME_SVG_MOON, brand: THEME_SVG_BRAND };
  const themeSeg = `<div class="profile-menu-theme" role="group" aria-label="${esc(t('Theme'))}">${['light', 'dark', 'brand'].map((th) =>
    `<button type="button" class="profile-menu-seg" data-theme-set="${th}" aria-pressed="${th === 'light'}" aria-label="${esc(themeLabel[th]!)}" title="${esc(themeLabel[th]!)}">${themeGlyph[th]}</button>`).join('')}</div>`;
  const langRow = `<button type="button" class="profile-menu-item site-lang-row" aria-haspopup="menu" aria-expanded="false"><span>${esc(t('Language'))}</span><span class="profile-menu-count">${esc(LANG_META[lang].nativeName)}</span></button>`;
  const githubRow = `<a class="profile-menu-item" href="${REPO_URL}" rel="noopener" target="_blank"><span>GitHub</span>${docIcon('chrome-external')}</a>`;
  const pages = sheet.pages ? sheetDisclosure(sheet.pages.title, docIcon('chrome-folder'), sheet.pages.body, true) : '';
  const onPage = sheet.headings.length >= 2
    ? sheetDisclosure(t('On this page'), docIcon('chrome-hash'),
      `<nav class="docs-compact-list" aria-label="${esc(t('On this page'))}"><ul class="docs-toc-list">${sheet.headings.map((h) =>
        `<li><a class="docs-toc-link is-h2" href="#${esc(h.id)}">${esc(h.text)}</a></li>`).join('')}</ul></nav>`, false)
    : '';
  const disclosures = pages || onPage ? `<div class="docs-compact-nav">${pages}${onPage}</div>` : '';
  const menu = `<details class="site-menu"><summary class="site-fab" aria-label="${esc(t('Menu'))}" title="${esc(t('Menu'))}">`
    + `<span class="site-menu-open">${docIcon('chrome-menu')}</span><span class="site-menu-close">${docIcon('chrome-close')}</span></summary>`
    + `<div class="site-sheet" data-nosnippet>${sheet.sections}${disclosures}<div class="site-sheet-tools"><hr class="site-sheet-rule">${themeSeg}${langRow}${settingsRow}${githubRow}</div>${launch}</div></details>`;
  // Search sits first in the cluster of whole-site controls. Docs pages only - there is
  // no index behind the landing page, and a box that returns nothing is worse than no box.
  const tabs = isLanding ? '' : `<div class="site-tabs">${strip}</div>`;
  return `<header class="site-bar${isLanding ? ' site-bar--over-hero' : ''}">${home}${tabs}${isLanding ? '' : searchBox(lang)}${langPickerHtml(lang, slug)}${THEME_TOGGLE}${GITHUB_LINK}${back}${launch}${menu}</header>`;
}

/**
 * The pathway hub each footer column's HEADING points at. Every pathway has one - 
 * the `isHub` page of the same name - so the heading is always a real destination
 * and never decoration a reader tries to click.
 */
// BEGIN GENERATED DOCS PATHWAY_HUB
const PATHWAY_HUB: Record<Pathway, string> = {
  quickstart: 'quickstart',
  creators: 'creators',
  builders: 'builders',
  managers: 'operators',
  operators: 'operate',
  trust: 'trust',
};
// END GENERATED DOCS PATHWAY_HUB
/**
 * The full site map has one column per pathway, with expandable topic groups.
 * Groups follow the sidebar labels and order. Shared pages have one owner here,
 * so each destination appears once while every pathway keeps its overview link.
 * Home and comparisons sit under Quickstart, before a reader chooses a pathway.
 */
interface SitemapSection { hub: Pathway; label: string; slugs: string[] }
// BEGIN GENERATED DOCS FOOTER_SECTIONS
const FOOTER_SECTIONS: SitemapSection[] = [
  { hub: 'quickstart', label: 'First steps', slugs: ['index', 'examples', 'whats-new', 'what-is-lolly', 'make-something', 'faq'] },
  { hub: 'quickstart', label: 'On your device', slugs: ['install', 'iphone', 'iphone-duo', 'ipad', 'android', 'mac', 'windows', 'linux', 'browser', 'supported-environments'] },
  { hub: 'quickstart', label: 'For your organisation', slugs: ['organisation', 'work-status', 'suse-brandfolder'] },
  { hub: 'quickstart', label: 'About Lolly', slugs: ['how-lolly-works', 'lolly-demo', 'lolly-demo-in-use', 'content-sovereignty', 'glossary', 'about'] },
  { hub: 'creators', label: 'Make something', slugs: ['using', 'design', 'templates', 'qr-codes', 'business-cards', 'chart', 'diagrams', '3d-studio', 'darkroom', 'utilities', 'pdf-tools', 'photo-metadata', 'batch', 'content-factory', 'email'] },
  { hub: 'creators', label: 'Your brand', slugs: ['brand-studio', 'onboard-a-brand', 'colourways', 'brand-architectures', 'partners', 'brand-page', 'kinds-of-communication', 'fauna-mascots'] },
  { hub: 'creators', label: 'Bring work in', slugs: ['design-import', 'rebrand', 'integrations', 'extension', 'dam-production'] },
  { hub: 'creators', label: 'Keep, share and export', slugs: ['exporting', 'formats', 'find-your-work', 'sync', 'collaborate', 'create-a-tool', 'collaborating-with-agents'] },
  { hub: 'creators', label: 'Motion, music and stage', slugs: ['sequence-editor', 'animating', 'presenting', 'agenda', 'interactive-pages', 'casting', 'music-generator', 'background-music'] },
  { hub: 'creators', label: 'For your team', slugs: ['marketing', 'sales', 'press', 'legal', 'training-creators', 'training-delivery'] },
  { hub: 'creators', label: 'Compare Lolly', slugs: ['positioning', 'compare', 'compare-canva', 'compare-adobe', 'compare-figma', 'compare-penpot', 'compare-brand-portals', 'compare-render-apis', 'compare-converters', 'compare-ai-design-mcps'] },
  { hub: 'creators', label: 'Reference', slugs: ['dashboard', 'profile', 'search', 'ask', 'favourites', 'design-layout', 'text-composition', 'fallback-fonts', 'hdr-editing', 'generated-music', 'project-asset-transfers'] },
  { hub: 'builders', label: 'Connect an agent', slugs: ['mcp', 'ai-agents', 'work-document-agents', 'open-document-agents', 'mental-model-and-gotchas', 'brand-skills', 'tool-skills', 'visual-intent'] },
  { hub: 'builders', label: 'Links and command line', slugs: ['url-mode', 'render-from-url', 'url-export', 'url-app-links', 'cli', 'cli-rendering', 'cli-files', 'cli-decks', 'cli-automation', 'production-checks', 'cli-signing', 'tui'] },
  { hub: 'builders', label: 'Make a tool', slugs: ['authoring-tools', 'tool-starters', 'tool-inputs', 'tool-structured-inputs', 'tool-rendering', 'tool-files', 'tool-hooks', 'tool-composition', 'tool-publishing', 'agents-make-tools'] },
  { hub: 'builders', label: 'Design tokens and assets', slugs: ['design-tokens', 'token-workflows', 'brand-pack', 'authoring-assets'] },
  { hub: 'builders', label: 'Lolly Work API', slugs: ['work-automation-api', 'learning-integration', 'work-resumable-uploads'] },
  { hub: 'builders', label: 'How Lolly is built', slugs: ['overview', 'constraints', 'determinism', 'reproducibility', 'document-model', 'colour-engine', 'design-tool-contract', 'text-composition-engine', 'contributing-setup', 'build-guide', 'build-terminal', 'build-desktop', 'build-mobile', 'ios-build', 'build-obs'] },
  { hub: 'builders', label: 'Reference', slugs: ['tool-manifest', 'host-api', 'url-parameters', 'url-inputs', 'cli-reference', 'work-cli', 'work-api', 'data-transfer'] },
  { hub: 'managers', label: 'Start here', slugs: ['work-invitations', 'work-permissions', 'work-governance', 'work-approvals', 'work-ai-policy', 'adoption-governance'] },
  { hub: 'managers', label: 'Library and brand', slugs: ['work-catalog', 'work-design-system-administration', 'use-with-dam', 'dam-transition', 'work-offboarding', 'dam-partners', 'work-file-preview'] },
  { hub: 'managers', label: 'Projects and delivery', slugs: ['work-team-projects', 'work-sharing', 'work-renders', 'work-delivery', 'work-move-from-render-api', 'work-project-portability'] },
  { hub: 'managers', label: 'Partners', slugs: ['work-run-a-partner-programme', 'work-partner-people', 'work-partner-templates', 'work-partner-shared-assets', 'work-partner-co-branding', 'work-partner-approvals', 'work-partner-agents', 'partner-portals-mcp'] },
  { hub: 'managers', label: 'Asset sources', slugs: ['work-provider-guides', 'work-provider-webdav', 'work-provider-s3', 'work-provider-git', 'work-provider-brandfolder', 'work-provider-optimizely-cmp', 'work-provider-imagerelay', 'work-provider-canto', 'work-provider-acquia-dam', 'work-provider-intelligencebank', 'work-provider-cloudinary', 'work-provider-orange-logic', 'work-provider-penpot', 'work-provider-dropbox', 'work-provider-gdrive', 'work-provider-o365', 'work-provider-tenant-check'] },
  { hub: 'managers', label: 'Reference', slugs: ['work-identity', 'work-account-lifecycle', 'configuration', 'work-partner-programmes'] },
  { hub: 'operators', label: 'Lolly Work', slugs: ['work-platform-deployment', 'work-self-host', 'work-ready-made-package', 'work-install', 'work-cloud-deployment', 'work-aws-compatible', 'work-customer-setup'] },
  { hub: 'operators', label: 'The Lolly web app', slugs: ['deployment', 'build-kubernetes', 'connector-origins'] },
  { hub: 'operators', label: 'Keep it running', slugs: ['work-operations', 'work-metrics', 'work-telemetry', 'work-audit', 'work-edge-cdn'] },
  { hub: 'operators', label: 'Sign-in and signing', slugs: ['work-enterprise-identity', 'work-identity-providers', 'work-c2pa'] },
  { hub: 'operators', label: 'Before production', slugs: ['work-production-readiness', 'work-overview', 'work-deployment', 'work-official-installations', 'sovereign-production', 'work-wasm-deployment', 'work-kubewarden', 'work-admission-policy'] },
  { hub: 'operators', label: 'Reference', slugs: ['work-configuration', 'catalog-resource-reading', 'deploy-delivery', 'work-instance-pack-production', 'work-shell-deployment-workflow', 'work-release-1-2-0', 'work-release-1-1-3', 'work-release-1-1-2', 'work-past-releases'] },
  { hub: 'trust', label: 'Your files and data', slugs: ['privacy', 'verify-yourself', 'content-credentials-identity', 'what-verify-checks', 'creative-rights'] },
  { hub: 'trust', label: 'What we believe', slugs: ['tenets', 'status-quo', 'input-not-impersonation', 'ai-stance', 'ai-features', 'without-ai', 'inclusive-design', 'beatrice-warde', 'shoulders-of-giants'] },
  { hub: 'trust', label: 'For a security review', slugs: ['security', 'threat-model', 'server-surface', 'work-security-platform', 'work-data-lifecycle', 'eu-ai-act'] },
  { hub: 'trust', label: 'Reference', slugs: ['parser-inventory', 'reading-files', 'verify-ai-evidence', 'content-credentials-engineering'] },
];
// END GENERATED DOCS FOOTER_SECTIONS
// The guard that makes "full site map" a property of the build rather than a claim in
// a comment: every page is listed exactly once, every listed slug is a real page, and
// every pathway hub heads at least one column. Adding a page to `pages` without giving
// it a home here fails the build - which is the point, since the failure mode being
// prevented is a page nobody can find.
{
  const listed = new Map<string, number>();
  for (const sec of FOOTER_SECTIONS) {
    for (const s of sec.slugs) {
      if (!pages.some(p => p.slug === s)) throw new Error(`FOOTER_SECTIONS "${sec.label}" names "${s}", which is not a page`);
      listed.set(s, (listed.get(s) ?? 0) + 1);
    }
  }
  const dupes = [...listed].filter(([, n]) => n > 1).map(([s]) => s);
  if (dupes.length) throw new Error(`FOOTER_SECTIONS lists these twice: ${dupes.join(', ')}`);
  // Hubs are headings, never rows - that is the space the full enumeration spends.
  const hubs = new Set(Object.values(PATHWAY_HUB));
  for (const s of hubs) {
    if (listed.has(s)) throw new Error(`FOOTER_SECTIONS lists "${s}" as a row, but it is a pathway hub and already heads a column`);
  }
  const missing = pages.filter(p => !hubs.has(p.slug) && !listed.has(p.slug)).map(p => p.slug);
  if (missing.length) throw new Error(`FOOTER_SECTIONS omits ${missing.length} page(s): ${missing.join(', ')}. The footer is a full site map - give each one a column.`);
  const headed = new Set(FOOTER_SECTIONS.map(s => s.hub));
  for (const pw of Object.keys(SIDEBARS) as Pathway[]) {
    if (!headed.has(pw)) throw new Error(`No footer column heads the "${pw}" pathway`);
  }
}

/**
 * The link text for one sitemap row.
 *
 * Prefers the label its own rail already gives it, so the footer and the sidebar
 * never call the same page two different things; falls back to the page title.
 * `index` is the exception - its title is the wordmark ("Lolly"), which is not a
 * useful thing to read in a list of destinations.
 */
function sitemapLabel(slug: string, hub: Pathway): string {
  if (slug === 'index') return 'Home';
  for (const g of SIDEBARS[hub].groups) for (const it of g.items) if (it.slug === slug) return it.label;
  for (const pw of Object.keys(SIDEBARS) as Pathway[]) {
    for (const g of SIDEBARS[pw].groups) for (const it of g.items) if (it.slug === slug) return it.label;
  }
  return pages.find(p => p.slug === slug)?.title ?? slug;
}

function footerSitemap(lang: Lang): string {
  // Each link opens with the SAME glyph the docs sidebar gives that page - 
  // SIDEBAR_ICON is the one page→icon mapping, shared, so the footer and the rail
  // can never disagree about what a destination looks like (headings included:
  // they link to the pathway hubs, which are sidebar pages too). Decorative here - 
  // the label is the link - so aria-hidden, sized by the stylesheet's .sitemap-ic
  // rule to the footer's own text scale. A missing entry throws at build (the
  // guard beside SIDEBAR_ICON), never renders blank.
  const ic = (slug: string) => `<span class="sitemap-ic" aria-hidden="true">${docIcon(SIDEBAR_ICON[slug]!)}</span>`;
  const chevron = `<span class="sitemap-chevron" aria-hidden="true">${docIcon('adm-chevron')}</span>`;
  const cols = (Object.keys(SIDEBARS) as Pathway[]).map(hub => {
    const sections = FOOTER_SECTIONS.filter(sec => sec.hub === hub).map(sec => {
      const links = sec.slugs
        .map(s => `<a href="${localeHref(lang, s)}">${ic(s)}<span>${esc(t(sitemapLabel(s, hub)))}</span></a>`)
        .join('');
      return `<details class="sitemap-section"><summary><span>${esc(t(sec.label))}</span>${chevron}</summary><div class="sitemap-links">${links}</div></details>`;
    }).join('');
    return `<div class="sitemap-col">`
      + `<a class="sitemap-title" href="${localeHref(lang, PATHWAY_HUB[hub])}">${ic(PATHWAY_HUB[hub])}<span>${esc(t(SIDEBARS[hub].title))}</span></a>`
      + `${sections}</div>`;
  }).join('');
  // A <div role="navigation">, not a <nav>: the stylesheet once styled the bare `nav`
  // element as the fixed top bar, which pinned any second <nav> over the real one.
  // The bar has its own class now; the div keeps the same landmark semantics.
  const label = esc(t('Site map'));
  const body = `<details class="sitemap-disclosure"><summary><span>${label}</span>${chevron}</summary><div class="sitemap-expanded">${cols}</div></details>`;
  return `<div role="navigation" class="footer-sitemap" aria-label="${label}" data-nosnippet>${body}</div>`;
}

const FOOTER = (lang: Lang, page?: Page) => `<footer data-nosnippet>${footerSitemap(lang)}<p>Lolly - <a href="${REPO_URL}">${esc(t('Open Source'))}</a> · <a href="${localeHref(lang, 'privacy')}">${esc(t('Privacy Policy'))}</a> · <a href="${localeHref(lang, 'inclusive-design')}">${esc(t('Inclusive Design'))}</a> · <a href="${localeHref(lang, 'shoulders-of-giants')}">${esc(t('Provenance'))}</a> · <a href="${localeHref(lang, 'faq')}">${esc(t('FAQ'))}</a></p><p>${esc(t('Questions? Contact Andy Fitzsimon -'))} <a href="mailto:fitzy@suse.com">fitzy@suse.com</a></p>${page?.isLanding ? '' : FOUNDED_BY}<p class="docs-license">${esc(t('Code'))} (<a href="${CODE_LICENSE_URL}">MPL 2.0</a>) · ${esc(t('Content'))} (<a rel="license" href="${page?.contentLicense === 'MPL-2.0' ? CODE_LICENSE_URL : CONTENT_LICENSE_URL}">${page?.contentLicense === 'MPL-2.0' ? 'MPL 2.0' : 'CC BY-SA 4.0'}</a>) · <a href="${SITE_URL}">lolly.tools</a></p></footer>`;

// Docs sidebar for a page, driven by its pathway. Falls back to the builders
// sidebar for any non-landing page without an explicit pathway.

// Sidebar glyphs, keyed by slug so a page wears the SAME icon in every sidebar
// that lists it (several pages appear in two pathways). This is an accessibility
// feature before it is a decorative one: a wall of same-length link text is hard
// to scan, and a stable picture per destination gives a second, non-verbal way to
// find a page - the recognition is instant where reading the label is not. That
// makes it part of the inclusive-design commitment in docs/inclusive-design.md,
// not styling; keep the mapping meaningful (what the page is ABOUT) rather than
// picking whatever glyph is unused. The footer sitemap renders this SAME mapping
// (footerSitemap above), so a destination wears one landmark everywhere it is
// listed - which is why `index` lives here despite no sidebar listing it: it is
// the footer's Home row.
// BEGIN GENERATED DOCS SIDEBAR_ICON
const SIDEBAR_ICON: Record<string, string> = {
  'index': 'home',
  'quickstart': 'star',
  'examples': 'photos',
  'whats-new': 'star',
  'what-is-lolly': 'layers',
  'make-something': 'pentool',
  'faq': 'document',
  'install': 'phone',
  'iphone': 'phone',
  'iphone-duo': 'foldable',
  'ipad': 'tablet',
  'android': 'phone',
  'mac': 'laptop',
  'windows': 'laptop',
  'linux': 'terminal',
  'browser': 'globe',
  'supported-environments': 'check',
  'organisation': 'people',
  'work-status': 'document',
  'suse-brandfolder': 'layers',
  'how-lolly-works': 'cpu',
  'lolly-demo': 'palette',
  'lolly-demo-in-use': 'photos',
  'content-sovereignty': 'layers',
  'glossary': 'document',
  'about': 'document',
  'creators': 'palette',
  'using': 'pentool',
  'design': 'pentool',
  'templates': 'folder',
  'qr-codes': 'photos',
  'business-cards': 'document',
  'chart': 'chart',
  'diagrams': 'layers',
  '3d-studio': 'layers',
  'darkroom': 'photos',
  'utilities': 'wrench',
  'pdf-tools': 'document',
  'photo-metadata': 'photos',
  'batch': 'layers',
  'content-factory': 'layers',
  'email': 'mail',
  'brand-studio': 'palette',
  'onboard-a-brand': 'upload',
  'colourways': 'palette',
  'brand-architectures': 'layers',
  'partners': 'people',
  'brand-page': 'document',
  'kinds-of-communication': 'layers',
  'fauna-mascots': 'photos',
  'design-import': 'upload',
  'rebrand': 'convert',
  'integrations': 'link',
  'extension': 'globe',
  'dam-production': 'layers',
  'exporting': 'download',
  'formats': 'convert',
  'find-your-work': 'folder',
  'sync': 'convert',
  'collaborate': 'people',
  'create-a-tool': 'pentool',
  'collaborating-with-agents': 'sparkle',
  'sequence-editor': 'clock',
  'animating': 'layers',
  'presenting': 'monitor',
  'agenda': 'checklist',
  'interactive-pages': 'globe',
  'casting': 'monitor',
  'music-generator': 'music',
  'background-music': 'headphones',
  'marketing': 'photos',
  'sales': 'people',
  'press': 'document',
  'legal': 'lock',
  'training-creators': 'folder',
  'training-delivery': 'upload',
  'positioning': 'sliders',
  'compare': 'checklist',
  'compare-canva': 'checklist',
  'compare-adobe': 'checklist',
  'compare-figma': 'checklist',
  'compare-penpot': 'checklist',
  'compare-brand-portals': 'checklist',
  'compare-render-apis': 'checklist',
  'compare-converters': 'checklist',
  'compare-ai-design-mcps': 'checklist',
  'dashboard': 'monitor',
  'profile': 'usercheck',
  'search': 'search',
  'ask': 'sparkle',
  'favourites': 'star',
  'design-layout': 'layers',
  'text-composition': 'document',
  'fallback-fonts': 'document',
  'hdr-editing': 'sliders',
  'generated-music': 'neurobeat',
  'project-asset-transfers': 'folder',
  'builders': 'wrench',
  'mcp': 'server',
  'ai-agents': 'sparkle',
  'work-document-agents': 'document',
  'open-document-agents': 'sparkle',
  'mental-model-and-gotchas': 'checklist',
  'brand-skills': 'document',
  'tool-skills': 'wrench',
  'visual-intent': 'document',
  'url-mode': 'link',
  'render-from-url': 'link',
  'url-export': 'link',
  'url-app-links': 'link',
  'cli': 'code',
  'cli-rendering': 'code',
  'cli-files': 'code',
  'cli-decks': 'layers',
  'cli-automation': 'code',
  'production-checks': 'check',
  'cli-signing': 'seal',
  'tui': 'monitor',
  'authoring-tools': 'wrench',
  'tool-starters': 'wrench',
  'tool-inputs': 'wrench',
  'tool-structured-inputs': 'wrench',
  'tool-rendering': 'wrench',
  'tool-files': 'wrench',
  'tool-hooks': 'wrench',
  'tool-composition': 'wrench',
  'tool-publishing': 'wrench',
  'agents-make-tools': 'sparkle',
  'design-tokens': 'hash',
  'token-workflows': 'hash',
  'brand-pack': 'box',
  'authoring-assets': 'photos',
  'work-automation-api': 'document',
  'learning-integration': 'convert',
  'work-resumable-uploads': 'upload',
  'overview': 'layers',
  'constraints': 'lock',
  'determinism': 'check',
  'reproducibility': 'link',
  'document-model': 'layers',
  'colour-engine': 'palette',
  'design-tool-contract': 'convert',
  'text-composition-engine': 'code',
  'contributing-setup': 'download',
  'build-guide': 'box',
  'build-terminal': 'box',
  'build-desktop': 'box',
  'build-mobile': 'box',
  'ios-build': 'box',
  'build-obs': 'box',
  'tool-manifest': 'wrench',
  'host-api': 'code',
  'url-parameters': 'link',
  'url-inputs': 'link',
  'cli-reference': 'code',
  'work-cli': 'document',
  'work-api': 'document',
  'data-transfer': 'convert',
  'operators': 'checklist',
  'work-invitations': 'usercheck',
  'work-permissions': 'usercheck',
  'work-governance': 'document',
  'work-approvals': 'document',
  'work-ai-policy': 'document',
  'adoption-governance': 'people',
  'work-catalog': 'document',
  'work-design-system-administration': 'document',
  'use-with-dam': 'layers',
  'dam-transition': 'layers',
  'work-offboarding': 'document',
  'dam-partners': 'layers',
  'work-file-preview': 'document',
  'work-team-projects': 'folder',
  'work-sharing': 'document',
  'work-renders': 'document',
  'work-delivery': 'document',
  'work-move-from-render-api': 'document',
  'work-project-portability': 'document',
  'work-run-a-partner-programme': 'usercheck',
  'work-partner-people': 'people',
  'work-partner-templates': 'document',
  'work-partner-shared-assets': 'folder',
  'work-partner-co-branding': 'palette',
  'work-partner-approvals': 'checklist',
  'work-partner-agents': 'sparkle',
  'partner-portals-mcp': 'people',
  'work-provider-guides': 'globe',
  'work-provider-webdav': 'globe',
  'work-provider-s3': 'globe',
  'work-provider-git': 'globe',
  'work-provider-brandfolder': 'globe',
  'work-provider-optimizely-cmp': 'globe',
  'work-provider-imagerelay': 'globe',
  'work-provider-canto': 'globe',
  'work-provider-acquia-dam': 'globe',
  'work-provider-intelligencebank': 'globe',
  'work-provider-cloudinary': 'globe',
  'work-provider-orange-logic': 'globe',
  'work-provider-penpot': 'globe',
  'work-provider-dropbox': 'globe',
  'work-provider-gdrive': 'globe',
  'work-provider-o365': 'globe',
  'work-provider-tenant-check': 'globe',
  'work-identity': 'usercheck',
  'work-account-lifecycle': 'document',
  'configuration': 'sliders',
  'work-partner-programmes': 'usercheck',
  'operate': 'server',
  'work-platform-deployment': 'document',
  'work-self-host': 'server',
  'work-ready-made-package': 'server',
  'work-install': 'server',
  'work-cloud-deployment': 'document',
  'work-aws-compatible': 'document',
  'work-customer-setup': 'document',
  'deployment': 'upload',
  'build-kubernetes': 'box',
  'connector-origins': 'globe',
  'work-operations': 'server',
  'work-metrics': 'server',
  'work-telemetry': 'document',
  'work-audit': 'document',
  'work-edge-cdn': 'document',
  'work-enterprise-identity': 'usercheck',
  'work-identity-providers': 'usercheck',
  'work-c2pa': 'document',
  'work-production-readiness': 'document',
  'work-overview': 'server',
  'work-deployment': 'server',
  'work-official-installations': 'document',
  'sovereign-production': 'server',
  'work-wasm-deployment': 'document',
  'work-kubewarden': 'shieldcheck',
  'work-admission-policy': 'document',
  'work-configuration': 'document',
  'catalog-resource-reading': 'shieldcheck',
  'deploy-delivery': 'download',
  'work-instance-pack-production': 'document',
  'work-shell-deployment-workflow': 'document',
  'work-release-1-2-0': 'document',
  'work-release-1-1-3': 'document',
  'work-release-1-1-2': 'document',
  'work-past-releases': 'document',
  'trust': 'shieldcheck',
  'privacy': 'eyeoff',
  'verify-yourself': 'check',
  'content-credentials-identity': 'seal',
  'what-verify-checks': 'checklist',
  'creative-rights': 'people',
  'tenets': 'star',
  'status-quo': 'convert',
  'input-not-impersonation': 'usercheck',
  'ai-stance': 'sparkle',
  'ai-features': 'sparkle',
  'without-ai': 'check',
  'inclusive-design': 'people',
  'beatrice-warde': 'font',
  'shoulders-of-giants': 'people',
  'security': 'shieldcheck',
  'threat-model': 'lock',
  'server-surface': 'server',
  'work-security-platform': 'document',
  'work-data-lifecycle': 'document',
  'eu-ai-act': 'document',
  'parser-inventory': 'code',
  'reading-files': 'document',
  'verify-ai-evidence': 'check',
  'content-credentials-engineering': 'cpu',
};
// END GENERATED DOCS SIDEBAR_ICON
// The footer sitemap reuses the mapping above, so its completeness is enforced the
// same way FOOTER_SECTIONS' own enumeration is - at build, loudly. Without this,
// a footer slug with no entry degrades to docIcon()'s console.warn and an empty
// string: a blank where a landmark should be, invisible in a log nobody reads.
// (Lives here rather than in the FOOTER_SECTIONS guard because SIDEBAR_ICON is
// declared after that block runs.)
{
  const bare = [...new Set([...Object.values(PATHWAY_HUB), ...FOOTER_SECTIONS.flatMap(s => s.slugs)])]
    .filter(s => !SIDEBAR_ICON[s]);
  if (bare.length) throw new Error(`SIDEBAR_ICON is missing footer sitemap entries for ${bare.join(', ')} - every footer link carries the page's sidebar glyph`);
}

/**
 * One rail link. Shared by the desktop sidebar and the hamburger panel's page-nav
 * section, so the narrow-screen list cannot drift from the wide-screen one - they
 * are the same links rendered twice, not two lists that happen to agree today.
 * `icon` is off in the hamburger panel: rows there sit on a dark sheet where the
 * glyph tint is a different design problem, and the panel is already long.
 */
function sidebarLinkHtml(lang: Lang, it: SideItem, activeHref: string, icon: boolean) {
  const href = `/info/${it.slug}.html`; // logical (English) href - identity only
  // The AI pages are the ONE purple in an otherwise green sidebar. AI is the
  // subject the docs treat as categorically different, so it is the one thing
  // worth spending a second hue on; more colours would flatten that signal.
  // Two pages keep their own hue in every state, so "which page is this?" is
  // answerable from the corner of your eye without reading a word: AI (the
  // subject the docs treat as categorically different) and Inclusive Design
  // (the page whose whole subject is making things findable for everyone).
  // Only two - a third colour would flatten the signal back into
  // decoration. See docs/inclusive-design.md.
  const hue = it.slug === 'ai-stance' || it.slug === 'ai-agents' || it.slug === 'collaborating-with-agents' || it.slug === 'agents-make-tools' ? ' is-ai'
    : it.slug === 'inclusive-design' ? ' is-inclusive' : '';
  const glyph = icon ? SIDEBAR_ICON[it.slug] : undefined;
  const ic = glyph ? `<span class="sidebar-ic${hue}" aria-hidden="true">${docIcon(glyph)}</span>` : '';
  // hreflang marks a link to a page that is still in English; CSS shows it as a small EN.
  const english = inEnglish(lang, it.slug) ? ' hreflang="en"' : '';
  return `<a href="${localeHref(lang, it.slug)}"${english}${href === activeHref ? ' class="active"' : ''}>${ic}<span${enAttrs(it.label)}>${esc(t(it.label))}</span></a>`;
}

/**
 * Does this group's heading just say the pathway's name again?
 *
 * Four of the five rails open with a group named after the rail: "For Creators"
 * over "CREATORS", "Trust" over "TRUST". The reader gets the same word twice in
 * two type sizes before a single link, which reads as a stutter and costs the
 * eyebrow tier its meaning - an eyebrow that repeats the heading above it is not
 * naming a group, it is decoration.
 *
 * Compared on the SOURCE strings, not on `t()` output: the "For " prefix is a
 * fact about the English data, and whether a translation preserves it is not
 * something this rule should depend on. The mobile rail used to compare the
 * translated pair with `===`, which caught Trust and missed the three "For X"
 * rails in every language.
 */
function repeatsPathwayTitle(groupLabel: string, pathwayTitle: string): boolean {
  const bare = (v: string): string => v.replace(/^For\s+/i, '').trim().toLowerCase();
  return bare(groupLabel) === bare(pathwayTitle);
}

/**
 * The page's place in its section and the next step for reading (plan 354 D3): the trail over the
 * title ("Create > Collaborate and export") and Previous and Next at the article's end,
 * both generated from the manifest's rail order and never written into page text. The
 * search index and the Markdown twins read the page before this chrome is added, so
 * neither carries the trail or the pager. A page outside its section's own rail (a
 * borrowed or loose page) gets neither.
 *
 * The trail is a breadcrumb, so it holds the steps ABOVE the page and never the page's
 * own name. A section's own page gets no trail: its title is the section, and a line
 * that says the title again over the title is decoration, not wayfinding. The section
 * is a link to its page. A group is a heading in the rail with no page of its own, so it
 * is text.
 */
/** The one breadcrumb trail: the steps above a page, each a link where the step has a page
 *  of its own and plain text where it does not. Never the page's own name. */
function crumbsHtml(steps: ReadonlyArray<{ label: string; href?: string; attrs?: string }>, extraClass = ''): string {
  if (!steps.length) return '';
  const items = steps.map((s) => `<li>${s.href ? `<a href="${esc(s.href)}"${s.attrs ?? ''}>${esc(s.label)}</a>`
    : s.attrs ? `<span${s.attrs}>${esc(s.label)}</span>` : esc(s.label)}</li>`).join('');
  return `<ol class="docs-crumbs${extraClass ? ` ${extraClass}` : ''}">${items}</ol>`;
}

/** The page's place in the site, for a search result: the guides, the section or the hub it
 *  is in, and the page. The genre pages have their own list in their structured data. */
function breadcrumbLd(lang: Lang, page: Page): string {
  if (page.isLanding || page.slug.startsWith(`${MUSIC_BASE}/`) && page.slug !== HUB_SLUGS.music) return '';
  const steps: Array<{ name: string; slug: string }> = [{ name: t('Documentation'), slug: 'index' }];
  const folder = page.slug.split('/')[0];
  if (page.slug.startsWith(`${SPEC_BASE}/`)) steps.push({ name: t('Document model'), slug: 'document-model' });
  else if (folder === 'formats' && page.generated && page.slug !== HUB_SLUGS.formats) steps.push({ name: t('File formats'), slug: HUB_SLUGS.formats });
  else if (folder === 'convert' && page.slug !== HUB_SLUGS.convert) steps.push({ name: t('Convert a file'), slug: HUB_SLUGS.convert });
  else if (page.pathway && PATHWAY_HUB[page.pathway] !== page.slug) steps.push({ name: t(SIDEBARS[page.pathway].title), slug: PATHWAY_HUB[page.pathway] });
  steps.push({ name: t(page.title), slug: page.slug });
  return jsonLd({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: steps.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.name, item: publicPageUrl(lang, s.slug) })),
  });
}

/** A section's own rows in reading order: the hub, then every row of its groups. */
function railOrder(pathway: Pathway): RailRow[] {
  const sb = SIDEBARS[pathway];
  const hub = PATHWAY_HUB[pathway];
  const order: RailRow[] = [{ slug: hub, label: sb.title, group: '' }];
  for (const g of sb.groups) {
    if (g.label === 'Also in other sections') continue;
    for (const it of g.items) if (it.slug !== hub) order.push({ slug: it.slug, label: it.label, group: g.label });
  }
  return order;
}

/** The note over an article that is still in English, with a link to a translated page.
 *  '' on every other page. */
function untranslatedNoteHtml(lang: Lang, page: Page, withSummary = true): string {
  if (!inEnglish(lang, page.slug)) return '';
  const pathway = page.pathway ?? 'builders';
  // A section with no translated page offers the front page, which every language has.
  const near = nearestTranslated(railOrder(pathway), page.slug, (slug) => !inEnglish(lang, slug)) ?? { slug: 'index', label: 'Documentation' };
  return untranslatedNote(LANG_META[lang].htmlLang, t, {
    ...(withSummary && page.description ? { description: page.description } : {}),
    near: { href: localeHref(lang, near.slug), label: near.label },
  });
}

function pageWayfinding(lang: Lang, page: Page): { trail: string; pager: string } {
  const pathway = page.pathway;
  if (!pathway) return { trail: '', pager: '' };
  const sb = SIDEBARS[pathway];
  const hub = PATHWAY_HUB[pathway];
  const order = railOrder(pathway);
  const at = order.findIndex((it) => it.slug === page.slug);
  if (at < 0) return { trail: '', pager: '' };
  const group = order[at]!.group;
  const says = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();
  const repeatsPage = (label: string): boolean => says(label, page.title) || says(label, order[at]!.label);
  const groupLabel = group && !repeatsPathwayTitle(group, sb.title) && !repeatsPage(group) ? group : '';
  const trail = page.slug === hub || repeatsPage(sb.title)
    ? ''
    : crumbsHtml([{ label: t(sb.title), href: localeHref(lang, hub), attrs: enAttrs(sb.title) }, ...(groupLabel ? [{ label: t(groupLabel), attrs: enAttrs(groupLabel) }] : [])]);
  const link = (it: { slug: string; label: string } | undefined, dir: 'prev' | 'next'): string => it
    ? `<a class="docs-pager-link docs-pager-${dir}" href="${localeHref(lang, it.slug)}" rel="${dir}"${inEnglish(lang, it.slug) ? ' hreflang="en"' : ''}><span class="docs-pager-dir">${esc(t(dir === 'prev' ? 'Previous' : 'Next'))}</span><span class="docs-pager-title"${enAttrs(it.label)}>${esc(t(it.label))}</span></a>`
    : '<span class="docs-pager-link docs-pager-empty" aria-hidden="true"></span>';
  const prev = order[at - 1];
  const next = order[at + 1];
  const pager = prev || next
    // The pager sits inside <main>, which is marked as English on an English article.
    ? `<nav class="docs-pager"${inEnglish(lang, page.slug) ? ` lang="${LANG_META[lang].htmlLang}" dir="${LANG_META[lang].dir ?? 'ltr'}"` : ''} aria-label="${esc(t('Previous and next pages'))}">${link(prev, 'prev')}${link(next, 'next')}</nav>`
    : '';
  return { trail, pager };
}

function buildSidebar(lang: Lang, page: Page, activeHref: string) {
  const pathway: Pathway = page.pathway ?? 'builders';
  const sb = SIDEBARS[pathway];
  // The section's hub is the rail's heading, a link (plan 354), so it is not a row too.
  const hub = PATHWAY_HUB[pathway];
  const hubHref = `/info/${hub}.html`;
  const holds = (g: SideGroup): boolean => g.items.some((it) => `/info/${it.slug}.html` === activeHref);
  const anyOpen = sb.groups.some(holds);
  const groups = sb.groups.map((g, i) => {
    const items = g.items.filter((it) => it.slug !== hub);
    if (!items.length) return '';
    const links = items.map(it => sidebarLinkHtml(lang, it, activeHref, true)).join('\n    ');
    // The first group's links hang straight off the heading when its own label would
    // only say the heading again. Every later group is a fold: open where the current
    // page is (or the first one, on the hub), closed elsewhere, so a rail of fifty pages
    // reads as a handful of names until a reader opens one.
    if (i === 0 && repeatsPathwayTitle(g.label, sb.title)) return `<div class="sidebar-lead">${links}</div>`;
    const open = holds(g) || (!anyOpen && i === 0);
    return `<details class="sidebar-group"${open ? ' open' : ''}><summary class="sidebar-label"><span${enAttrs(g.label)}>${esc(t(g.label))}</span>`
      + `<span class="sidebar-chev" aria-hidden="true">${docIcon('adm-chevron')}</span></summary>${links}</details>`;
  }).join('\n    ');
  const current = hubHref === activeHref ? ' aria-current="page"' : '';
  return `<aside class="docs-sidebar" data-nosnippet>
    <a href="${localeHref(lang, hub)}" class="sidebar-pathway${current ? ' active' : ''}"${current}>${esc(t(sb.title))}</a>
    ${groups}
  </aside>`;
}

/**
 * The pathway rail again, this time inside the phone menu, for screens where the rail
 * itself is hidden (<=768px). Stacked above the article the rail cost a reader a whole
 * screenful of nav before the first word of a short page, so below that width the page
 * nav lives in the menu, in a disclosure headed with the pathway's name.
 *
 * The group labels come across with it: a flat list of thirty links loses the one thing
 * the rail was giving a reader, which is its groups. `repeatsPathwayTitle` decides the
 * first group's label, so the rail and this list answer the same question the same way.
 */
function sheetPagesHtml(lang: Lang, pathway: Pathway, activeHref: string): { title: string; body: string } {
  const sb = SIDEBARS[pathway];
  const hub = PATHWAY_HUB[pathway];
  const groups = sb.groups.map((g, i) => {
    const items = g.items.filter((it) => it.slug !== hub);
    if (!items.length) return '';
    return (i === 0 && repeatsPathwayTitle(g.label, sb.title)
      ? ''
      : `<div class="sidebar-label"${enAttrs(g.label)}>${esc(t(g.label))}</div>`)
      + items.map(it => sidebarLinkHtml(lang, it, activeHref, true)).join('');
  }).join('');
  return { title: t(sb.title), body: `<div class="docs-compact-list">${groups}</div>` };
}

/**
 * The docs search field, for the topbar (docs pages only - the landing page has no
 * search index behind it).
 *
 * A combobox rather than a bare input so the arrow-key walk through results is
 * announced; `data-search-base` carries the locale prefix so the inline script stays
 * locale-agnostic.
 *
 * Deliberately NO global "press / to search" shortcut, though every docs site has
 * one: `/` is Firefox's own quick-find, and not fighting the browser's defaults
 * outranks saving a click. Tab and click both reach the field.
 */
function searchBox(lang: Lang): string {
  return `<div class="docs-search" data-search-base="${lang === 'en' ? '/info' : `/info/${lang}`}">
      <span class="docs-search-icon" aria-hidden="true">${docIcon('chrome-search')}</span>
      <input type="search" id="docs-search" class="docs-search-input" autocomplete="off" spellcheck="false"
             role="combobox" aria-expanded="false" aria-controls="docs-search-results" aria-autocomplete="list"
             placeholder="${esc(t('Search the docs…'))}" aria-label="${esc(t('Search the docs'))}">
      <button type="button" class="docs-search-clear" aria-label="${esc(t('Clear search'))}" data-clear="${esc(t('Clear search'))}" data-close="${esc(t('Close'))}" hidden>✕</button>
      <div id="docs-search-results" class="docs-search-results" role="listbox" hidden
           data-empty="${esc(t('No matches'))}"></div>
    </div>
    <button type="button" class="site-fab site-fab--search" aria-label="${esc(t('Search the docs'))}" title="${esc(t('Search the docs'))}" aria-controls="docs-search" aria-expanded="false">${docIcon('chrome-search')}</button>`;
}

// ── Print edition ────────────────────────────────────────────────────────────
// A page may name a print edition (`pdf:` on its pages entry), a second way to take
// the page away. The PDF is English, so only the English page links it. Its size is on
// the chip because a laid-out edition is megabytes, not kilobytes. The chip sits in a
// small bar: in the masthead's title row, at the top of <main> on a page without a
// masthead, or beside the strip on an immersive page.
const EDITION_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>`;

// Shipped in the site stylesheet (DOCS_CSS). The chip is the app's button (buttons.css
// aliases .docs-edition onto .btn: canvas fill, bevel, control elevation, panel radius,
// body type), finger-sized, with the app's glyph and the size in the muted ink.
const EDITION_CSS = `
@layer views {
.docs-edition-bar{display:flex;justify-content:flex-end;gap:8px;margin:0 0 -8px}
.docs-edition{display:inline-flex;align-items:center;gap:7px;min-height:var(--ui-size-target);box-sizing:border-box;font-weight:600;line-height:1.2}
.docs-edition:hover{background:var(--ui-color-surface-muted);text-decoration:none}
.docs-edition:focus-visible{outline:2px solid var(--ui-color-focus-ring);outline-offset:2px}
.docs-edition svg{width:16px;height:16px}
.docs-edition .docs-edition-size{font-weight:400;color:var(--ui-color-text-muted)}
}
`;

function editionChipHtml(page: Page): string {
  if (!page.pdf) return '';
  const file = resolve(__dirname, 'editions', page.pdf);
  if (!existsSync(file)) throw new Error(`${page.slug}: print edition docs/editions/${page.pdf} is missing`);
  const mb = statSync(file).size / (1024 * 1024);
  const size = `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
  return `<a class="docs-edition" href="/info/editions/${esc(page.pdf)}" target="_blank" rel="noopener" type="application/pdf" aria-label="${esc(`${page.title}, print edition (PDF, ${size})`)}">${EDITION_ICON}<span>PDF</span><span class="docs-edition-size">${esc(size)}</span></a>`;
}

/** The bar that carries a page's print edition, or nothing when it has none. */
function editionBarHtml(page: Page, lang: Lang): string {
  const chip = lang === 'en' ? editionChipHtml(page) : '';
  return chip ? `<div class="docs-edition-bar">${chip}</div>` : '';
}

// ── The page's contents and the page bar ─────────────────────────────────────────
// Two forms of one list (packages/docs-render contents.ts): a rail beside the article
// from 1100px, and below that the page bar ("Create v Export a file"), whose one sheet
// holds the sections, this page's headings and this section's pages, so every way
// around is one press away from any point in the page, also on a phone. The headings
// are plain #id links; the bundled lib/docs-contents.ts marks the section being read
// and opens and closes the sheet.

/** A page's h2 headings, in order, as the ids mdToHtml stamped and their text. The jump
 *  nav and the phone menu's "On this page" list both read them. */
function pageHeadings(content: string): Array<{ id: string; text: string }> {
  const items: Array<{ id: string; text: string }> = [];
  for (const m of content.matchAll(/<h2\s+id="([^"]*)"[^>]*>([\s\S]*?)<\/h2>/g)) {
    const id = m[1]!;
    const text = htmlToText(m[2]!);
    if (id && text) items.push({ id, text });
  }
  return items;
}

/** A page's sections and subsections, as the rail lists them. */
function pageContents(content: string): ContentsHeading[] {
  const items: ContentsHeading[] = [];
  for (const m of content.matchAll(/<h([23])\s+id="([^"]*)"[^>]*>([\s\S]*?)<\/h\1>/g)) {
    const id = m[2]!;
    const text = htmlToText(m[3]!);
    if (id && text) items.push({ id, text, level: m[1] === '3' ? 3 : 2 });
  }
  return items;
}

/** The rail (two sections or more) and the page bar for one page. The bar's sheet holds
 *  the sections, this page's headings and this section's pages (`pages`, the same list
 *  the rail shows, or a generated page's own). A generated page keeps its one column,
 *  so it gets the bar and no rail. */
function pageNavParts(lang: Lang, page: Page, activeHref: string, content: string, pages: { title: string; body: string } | null): { rail: string; bar: string } {
  const headings = pageContents(content);
  const labels = { title: t('On this page'), english: inEnglish(lang, page.slug) };
  const rail = !page.generated && hasContents(headings) ? `<div class="docs-onpage">${contentsRailHtml(headings, labels)}</div>` : '';
  const hub = NAV.flat().find((n) => NAV_PATHWAY[n.href] === page.pathway);
  const bar = pageBarHtml({
    section: hub ? t(hub.label) : t('Docs'),
    page: t(page.title),
    pageEnglish: enAttrs(page.title) !== '',
    headings,
    labels: { ...labels, sections: t('Documentation sections') },
    sectionsHtml: pathwaysStrip(lang, activeHref, page.pathway, false, 'links'),
    pages: pages ? { title: pages.title, html: pages.body } : null,
    chevron: docIcon('adm-chevron'),
  });
  return { rail, bar };
}

/**
 * Hoist a page's own h1 into a masthead band, under the pathways strip.
 *
 * The band used to carry the landing's drifting file-format chips behind the title
 * (plans/105). Andy removed them from article pages on 2026-11-06: a reader came for
 * the text, the site bar already says which site this is, and the chips sat behind
 * the section tabs. The landing hero keeps its field. A page mapped in MASTHEADS
 * still gets its banked art in the same band.
 *
 * THE H1 MOVES BUT ITS IDENTITY DOES NOT. The element is re-emitted verbatim, id
 * and all, because that id is a published anchor - deep links, the search index's
 * page record, and anything a reader has bookmarked. Rebuilding the heading from
 * page.title instead would have quietly renamed every one of them.
 */
function docsMasthead(content: string, page: Page, top: { strip: string; edition: string; trail?: string }): { band: string; rest: string; canvas: boolean } | null {
  const { slug } = page;
  const m = /<h1(\s[^>]*)?>([\s\S]*?)<\/h1>/.exec(content);
  if (!m) return null; // a page with no h1 keeps its plain top
  const rest = content.slice(0, m.index) + content.slice(m.index + m[0].length);
  // An English article in another language takes the page's translated title, on the same
  // element and id. With no translated title the heading is marked as English.
  const english = inEnglish(activeLang, slug);
  const local = english && t(page.title) !== page.title;
  const h1 = local ? `<h1${m[1] ?? ''}>${esc(t(page.title))}</h1>`
    : english ? `<h1${m[1] ?? ''} lang="en" dir="ltr">${m[2]}</h1>` : m[0];
  // The band's two rows (plan 277 step 3c, decisions D15 and D16): the pathways strip,
  // then the title row, where the h1 keeps its element and id and a print edition sits beside the heading.
  const heading = `${top.strip}${top.trail ?? ''}<div class="mast-title">${h1}${top.edition}</div>`;
  if (slug === 'what-is-lolly' || slug === 'quickstart') {
    const copy = loadLandingJson<FormCopy>('form.json');
    const start = slug === 'quickstart';
    const first = /^\s*<p>[\s\S]*?<\/p>/.exec(rest)?.[0];
    const introHtml = `<p>${esc(copy.intro)}</p>`;
    // The title and, on What is Lolly, the first paragraph are strings of form.json, so
    // they can have a translation when the article has none.
    const firstEnglish = english && first?.trim() !== (enAttrs(formKeys.intro) ? '' : introHtml);
    const lead = (first && firstEnglish ? first.replace('<p>', '<p lang="en" dir="ltr">') : first) ?? introHtml;
    const name = start ? 'start' : 'what';
    const title = heading.replace(h1, () => `<h1${m[1] ?? ''}${enAttrs(formKeys[name])}>${esc(copy[name])}</h1>`);
    const band = guideOpening(start, title, lead, id => localeHref(activeLang, id), appHref(activeLang, ''), copy);
    return { band, rest: first ? rest.slice(first.length) : rest, canvas: false };
  }
  const art = mastheadArt(slug, heading);
  if (art) return { band: art, rest, canvas: false };
  // The band carries words only: the sections and the title. Its drifting chip field
  // went on 2026-11-06 (Andy: no chips on article pages; the landing hero keeps its
  // decoration), so a reader opens every page on the title, not on motion behind it.
  const band = `<div class="docs-masthead">`
    + `<div class="docs-mast-inner">${heading}</div></div>`;
  return { band, rest, canvas: false };
}

/**
 * A page's BANKED masthead, when `MASTHEADS` maps its slug to one - the artifact
 * replacing the default chip canvas, in the same band, behind the same h1.
 *
 * Returns '' for a page with no mapping (the common case, and today every case),
 * and warns + falls back to the default band when a mapped id cannot be resolved
 * or inlined. A missing artifact is a bank problem, not a reason to ship a page
 * with no top.
 */
function mastheadArt(slug: string, heading: string): string {
  const id = MASTHEADS[slug];
  if (!id) return '';
  const art = resolveDocsArt('mastheads', id, { dir: __dirname, lang: activeLang });
  if (!art) {
    console.warn(`⚠  masthead: /${slug} maps to '${id}', which is not in docs/mastheads/ - the page keeps the default band`);
    return '';
  }
  const inlined = inlineDocsArt(art);
  if ('error' in inlined) {
    console.warn(`⚠  masthead ${id}: ${inlined.error} - the page keeps the default band`);
    return '';
  }
  // Read from the SAME file that was just inlined (art.path), pointed at the same
  // file's served URL (art.src). The presentation copy on the page and the record
  // the line describes are two views of one artifact - never the id resolved twice.
  const cred = shotCredential(art.file, 'shot-cred--mast', { path: art.path, src: art.src, art: true });
  // Renders anyway (art with no line is still art), but never silently: an unsigned
  // artifact in a bank whose whole premise is "banked art is credentialed art" is a
  // sign step that did not run, and the page gives the reader no way to notice.
  if (!cred) console.warn(`⚠  masthead ${art.file}: no readable Content Credential - run 'node scripts/sign-docs-art.ts'`);
  return mastheadArtBand({ art: inlined.html, heading, credential: cred });
}

// buildFigure (::: figure <id>) now lives in @lolly-tools/docs-render's render.ts, driven by
// docCtx.art + the package's figureBlock; mdToHtml moved with it.

// ── Shared chrome CSS + JS, shipped once (plan 131 B.1) ───────────────────────────
// CSS and the body scripts are byte-identical on every page and every locale, so they
// ship as two fingerprinted files linked per page instead of ~185 KB inlined into each
// one. A locale tree goes ~43 MB -> ~13 MB raw; across 27 locales + root, /info drops
// from ~361 MB to ~85 MB in the binary, and the web deploy caches one stylesheet
// instead of re-downloading 153 KB per page view.
//
// Every body script is already its own `(function(){...})();` and self-guards
// (`if(!el)return`), so one always-loaded bundle is safe - each no-ops when its DOM
// target is absent. CHIP_FIELD_JS assigns `window.__lollyChipField` and is included
// ONCE here (its two consumers, HERO/MASTHEAD, dropped their inline copies above).
// LIQUID_GLASS_SCRIPT is the one without an early-return; it only touches
// `.btn-primary`, which exists on the landing page alone today, so on every other
// page its querySelectorAll is an empty-set no-op. The theme and shot initialisers
// share a blocking script in <head>, before the stylesheet and first paint.
// The print-edition styles share the stylesheet. CSP allows both 'self'
// and 'unsafe-inline' for script/style, so external same-origin + the head inits both
// load. The seals (sealPages, run tail) re-hash whole-document bytes, so every English
// page re-signs once when this first rebuilds - the intended self-healing churn.
const stripScriptTags = (s: string): string =>
  s.replace(/^\s*<script>/, '').replace(/<\/script>\s*$/, '');
const DOCS_JS = [
  CHIP_FIELD_JS,
  FORMATS_DIALOG_SCRIPT, THEME_INTERACT_SCRIPT, SHOT_MOTION_SCRIPT, SHOWCASE_SCRIPT,
  SHOT_CRED_SCRIPT, SCROLL_REVEAL_SCRIPT, LIQUID_GLASS_SCRIPT, HERO_CANVAS_SCRIPT,
  VERIFY_POPOUT_SCRIPT, docsRankScript(), DOCS_SEARCH_SCRIPT, HAMBURGER_SCRIPT,
  LANG_PICKER_SCRIPT, ORIGIN_SCRIPT, readingScript(), stripScript(), contentsScript(), agentCopyScript(), MAST_CLEAR_SCRIPT,
  lightboxScript(),
].map(stripScriptTags).join('\n;\n');
const fingerprint = (s: string): string =>
  createHash('sha256').update(s).digest('base64url').slice(0, 16);
function minifyCss(css: string): string {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s+/gm, '')
    .replace(/\s+$/gm, '')
    .replace(/\n{2,}/g, '\n')
    .trim();
}
const DOCS_CSS = minifyCss(CSS + '\n' + PROSE_CSS + '\n' + HUBS_CSS + '\n' + EDITION_CSS + '\n' + COMPONENTS_CSS + '\n' + LANGUAGE_CSS);
const DOCS_CSS_FILE = `docs.${fingerprint(DOCS_CSS)}.css`;
const DOCS_LANDING_CSS = minifyCss('@layer base, primitives, chrome, views, overrides, a11y;\n' + LANDING_CSS + '\n@layer views { .hero-wrap{--green:hsl(var(--band-accent));--hero-cta-ink:#09141a} }');
const FORM_CSS = minifyCss(['info-form', 'info-tenets'].map(name =>
  readFileSync(resolve(repoRoot, 'shells/web/src/styles/parts', name + '.css'), 'utf8')).join('\n'));
const FORM_CSS_FILE = `form.${fingerprint(FORM_CSS)}.css`;
const LANGUAGE_INIT = buildSync({
  entryPoints: [resolve(__dirname, 'landing-language.ts')], bundle: true, write: false,
  format: 'iife', minify: true, platform: 'browser', target: 'es2019',
}).outputFiles[0]!.text;
const LANGUAGE_FILE = `docs.${fingerprint(LANGUAGE_INIT)}.js`;
const FORM_CLIENT = buildSync({
  entryPoints: [resolve(repoRoot, 'shells/web/src/lib/form-landing.ts')], bundle: true, write: false,
  format: 'iife', globalName: 'LollyForm', minify: true, platform: 'browser', target: 'es2019',
  footer: { js: 'LollyForm.mountForm(document, el => { el.showModal(); return { el, close: () => el.close() }; });' },
}).outputFiles[0]!.text;
const FORM_JS_FILE = `form.${fingerprint(FORM_CLIENT)}.js`;
const DOCS_LANDING_CSS_FILE = `docs-landing.${fingerprint(DOCS_LANDING_CSS)}.css`;
const DOCS_JS_FILE = `docs.${fingerprint(DOCS_JS)}.js`;
const DOCS_INIT_JS = [THEME_INIT_SCRIPT, SHOT_MOTION_INIT].map(stripScriptTags).join('\n;\n');
const DOCS_INIT_FILE = `docs.${fingerprint(DOCS_INIT_JS)}.js`;
const DOCS_INIT_TAG = `<script src="/info/${DOCS_INIT_FILE}"></script>`;
const DOCS_CSS_LINK = `<link rel="stylesheet" href="/info/${DOCS_CSS_FILE}">`;
const DOCS_LANDING_CSS_LINK = `<link rel="stylesheet" href="/info/${DOCS_LANDING_CSS_FILE}">`;
const DOCS_JS_TAG = `<script src="/info/${DOCS_JS_FILE}" defer></script>`;

const NAV_ICON_SPRITE = createIconSprite({
  language: LANG_ICON_SVG, sun: THEME_SVG_SUN, moon: THEME_SVG_MOON, brand: THEME_SVG_BRAND,
  seal: PROV_SEAL, edition: EDITION_ICON,
  ...Object.fromEntries([...GITHUB_LINK.matchAll(/<svg\b[\s\S]*?<\/svg>/g)].map((match, i) => [`nav-${i}`, match[0]])),
  ...Object.fromEntries(Object.entries(SITE_ICONS).map(([key, svg]) => [`site-${key}`, svg])),
  ...Object.fromEntries(Object.entries(FMT_CAT_ICON).map(([key, svg]) => [`format-${key}`, svg])),
  ...Object.fromEntries(Object.entries(ICONS).map(([key, svg]) => [`audience-${key}`, svg])),
  ...Object.fromEntries(Object.entries(BICONS).map(([key, svg]) => [`benefit-${key}`, svg])),
  ...Object.fromEntries(Object.entries(PICONS).map(([key, svg]) => [`platform-${key}`, svg])),
  ...Object.fromEntries(Object.entries(DOC_ICONS).map(([key, svg]) => [`doc-${key}`, svg])),
});

const MONTH_INDEX: Record<string, string> = {
  january: '01', february: '02', march: '03', april: '04', may: '05', june: '06',
  july: '07', august: '08', september: '09', october: '10', november: '11', december: '12',
};

/** The description in a finished page's head, as a reader sees the text. */
const descriptionOf = (html: string): string =>
  htmlToText(/<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? '');

/** Extract an explicit ISO date from English frontmatter or verification lines. */
function lastCheckedIso(md: string): string | undefined {
  const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(md)?.[1] ?? '';
  const iso = /^(?:lastChecked|dateModified):\s*['"]?(\d{4}-\d{2}-\d{2})['"]?\s*$/m.exec(fm)?.[1];
  const dmy = /_Last checked:\s*(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\._/.exec(md)
    ?? /^Checked\s+(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\b/m.exec(md);
  let candidate = iso;
  if (!candidate && dmy) {
    const month = MONTH_INDEX[dmy[2]!.toLowerCase()];
    if (month) candidate = `${dmy[3]}-${month}-${dmy[1]!.padStart(2, '0')}`;
  }
  if (!candidate) return undefined;
  const dt = new Date(`${candidate}T00:00:00Z`);
  return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === candidate ? candidate : undefined;
}

/** The page's title in a search result, a browser tab and a shared link: the manifest's
 *  `searchTitle` where it has one. A language without a translation of that line keeps the
 *  translated page title. */
function searchTitle(page: Page): string {
  const line = page.searchTitle ?? DOCS_REGISTRY.pages.find(p => p.slug === page.slug)?.searchTitle;
  return line && (activeLang === 'en' || t(line) !== line) ? t(line) : t(page.title);
}

function wrapPage(lang: Lang, page: Page, content: string, ogSlugs: Set<string>, md = '', images: string[] = [], dateModified?: string) {
  const activeHref = page.slug === 'index' ? '/info/index.html' : `/info/${page.slug}.html`; // logical (English) - identity only
  const isLanding  = page.isLanding;
  const isForm = isLanding && hasFormCopy();
  // A generated page's slug carries a slash (formats/svg); a class name cannot, so
  // the body/main class uses a slash-free form. A normal slug has no slash, so this
  // is a no-op there and the existing page-<slug> classes stay byte-identical.
  const slugClass  = page.slug.replace(/\//g, '-');

  // Keep the site fallback when the build has no matching card.
  // OG cards are generated once, in English, and shared across locales (see build()).
  const preview = PREVIEW_URL === SITE_URL && Object.hasOwn(SHARE_ART, page.slug);
  const ogImage = preview ? `${SITE_URL}/info/share/${page.slug}.png`
    : (!isLanding && ogSlugs.has(page.slug)) ? `${PREVIEW_URL}/info/og/${page.slug}.png` : OG_IMAGE;
  const ogImageAlt = isLanding ? t(LANDING_TITLE) : `Lolly - ${t(page.title)}`;
  // What a shared link says about itself. Every page had the same site-wide
  // sentence, so forty links previewed identically and told a reader nothing
  // about where they were going. Order: an explicit description, else the page's
  // own first sentence, else the site line for the landing page.
  const production = isForm ? loadLandingJson<ProductionCopy>('production.json') : null;
  const description = production
    ? (lang === 'en' && page.description) || loadLandingJson<FormCopy>('form.json').intro
    : (lang !== 'en' && !page.generated && resolvePageSrc(page, lang) !== resolvePageSrc(page, 'en')
      && (!page.description || t(page.description) === page.description) && mdDescription(md))
      || t(page.description || mdDescription(md) || SITE_DESCRIPTION);

  // The print edition, on the English page that names one (empty everywhere else).
  const edition = editionBarHtml(page, lang);

  // Docs pages only: the landing page already carries its own sticky quicknav, and
  // a second on-page nav would be two answers to one question. A generated side-door
  // page and an immersive page are built as bands, not sections, so they skip it too.

  // The masthead band, and the article body with its h1 lifted out of it. The band
  // opens with the pathways strip and carries the print edition in the title row beside
  // the h1, so neither sits over the article's first line any more. A generated page has no
  // banked masthead, so it gets none; the landing and the immersive pages have their
  // own designed openings. A page without a masthead still opens with the strip, in a
  // slim band of its own (pathwaysBand); the landing carries that band after its hero
  // (buildLandingContent). The print edition stays at the top of such a page's <main>,
  // or beside the strip on an immersive page, whose own bands begin at once.
  const strip = pathwaysStrip(lang, activeHref, page.pathway, !!isLanding);
  const nav = (isLanding || page.generated || page.immersive) ? { trail: '', pager: '' } : pageWayfinding(lang, page);
  const mast = (isLanding || page.generated || page.immersive) ? null : docsMasthead(content, page, { strip: '', edition, trail: nav.trail });
  const article = mast ? mast.rest : content;
  const lead = mast ? '' : edition;
  const reading = readingAttr(content) + lightboxAttr(content);
  const sectionPages = isLanding ? null
    : page.rail ? { title: page.rail.mobileTitle, body: page.rail.mobile }
    : sheetPagesHtml(lang, page.pathway ?? 'builders', activeHref);
  // The page bar and the rail. The landing and an immersive page are built as bands,
  // not sections: the landing has its own quicknav, and both keep the phone menu's
  // sections instead of a bar.
  const contents = (isLanding || page.immersive) ? { rail: '', bar: '' } : pageNavParts(lang, page, activeHref, article, sectionPages);
  const wrapClass = contents.rail ? 'docs-wrap docs-wrap--rail' : 'docs-wrap';
  // Where the bar is, it holds the sections, the pages and the headings, so the phone
  // menu keeps only the site's own controls (plan 354).
  const sheet: SheetParts = contents.bar ? { pages: null, headings: [], sections: '' } : {
    pages: sectionPages,
    headings: (isLanding || page.immersive) ? [] : pageHeadings(article),
    sections: pathwaysStrip(lang, activeHref, page.pathway, !!isLanding, true),
  };
  // The page's <main> is the skip link's target (buildNav); the in-app reader keeps only
  // its classes when it rehosts the fragment, so the id stays on /info.
  const languages = indexedLanguages(page.slug);
  const canonicalLang = languages.includes(lang) ? lang : 'en';
  const mainAttrs = ' id="docs-main" tabindex="-1"' + (lang !== canonicalLang ? ' lang="en" dir="ltr"' : '');

  // The note on a page that is still in English: under the masthead, or in the strip band
  // of a page that has none. It stays outside the masthead, whose art is as tall as its
  // words, and outside <main>, which is marked as English. What is Lolly has a translated
  // first paragraph in its opening, and a generated page opens with its own summary.
  const note = isLanding ? '' : untranslatedNoteHtml(lang, page, !page.generated && page.slug !== 'what-is-lolly');
  const opening = mast ? mast.band + (note ? pathwaysBand(note, { flow: true, note: true }) : '') : pathwaysBand(note, { full: !!page.generated });

  // The band is a SIBLING of .docs-wrap, not something inside the content column:
  // full viewport width, with the rail and the article both starting underneath it.
  // A generated page renders as a single column (no rail) under the same nav.
  // The landing wraps in a <main> the in-app reader can extract (plans/123 step 1).
  // The class is docs-landing, NOT docs-content: the article-typography rules scoped
  // to .docs-content sit at (0,1,1) and would out-specify every band rule at (0,1,0),
  // restyling all of the landing headings.
  const body = isLanding ? `<main class="docs-landing page-${slugClass}"${mainAttrs}>${edition}${content}</main>`
    : page.immersive ? `${note ? pathwaysBand(note, { wide: true }) : ''}<main class="docs-landing docs-immersive page-${slugClass}"${mainAttrs}>${pathwaysBand(edition, { wide: true })}${content}</main>`
    : page.generated ? `
${contents.bar}
${opening}
<div class="docs-wrap">
  ${page.rail?.aside ?? buildSidebar(lang, page, activeHref)}
  <main class="docs-content no-mast page-${slugClass}"${mainAttrs}${reading}>
    ${lead}
    ${article}
  </main>
</div>`
    : `
${contents.bar}
${opening}
<div class="${wrapClass}">
  ${page.rail?.aside ?? buildSidebar(lang, page, activeHref)}
  <main class="docs-content${mast ? '' : ' no-mast'} page-${slugClass}"${mainAttrs}${reading}>
    ${lead}
    ${article}
    ${nav.pager}
  </main>
  ${contents.rail}
</div>`;

  const localeUrl = publicPageUrl(lang, page.slug);
  const shareUrl = PREVIEW_URL + localeUrl.slice(SITE_URL.length);
  const pageTitle = isLanding ? t(LANDING_TITLE) : `${searchTitle(page)} - ${TITLE_BRAND}`;
  const pageFaqQs = page.slug === 'faq' ? loadFaqs(lang) : FAQ_JSONLD_SLUGS.has(page.slug) ? hubQuestions(md) : [];
  const pageJsonLd = production
    ? sideDoorJsonLd({
        name: pageTitle, description, url: localeUrl,
        appDescription: loadLandingJson<FormCopy>('form.json').intro + ' ' + production.intro,
        featureList: [production.title, production.plan, 'MCP'], images,
      })
    : (!page.generated && page.slug !== MUSIC_HUB)
      ? jsonLd({
          '@context': 'https://schema.org',
          '@type': 'TechArticle',
          ...(images.length ? { image: images } : {}),
          headline: canonicalLang === 'en' ? page.title : t(page.title),
          url: localeUrl, inLanguage: LANG_META[canonicalLang].htmlLang, description,
          ...(dateModified ? { dateModified } : {}),
          author: page.author ? { '@type': 'Person', name: page.author } : { '@type': 'Organization', name: 'Lolly Tools', url: SITE_URL },
          publisher: organizationLd(),
          about: page.slug.startsWith('work-') ? workApplicationLd()
            : { '@type': 'SoftwareApplication', '@id': `${SITE_URL}/#software`, name: 'Lolly Tools', url: publicPageUrl('en', 'index') },
        })
      : '';
  const faqJsonLd = pageFaqQs.length
    ? jsonLd({ '@context': 'https://schema.org', ...faqLd(pageFaqQs) })
    : '';
  const alternates = languages.map(l =>
    `<link rel="alternate" hreflang="${LANG_META[l].htmlLang}" href="${esc(publicPageUrl(l, page.slug))}">`,
  ).join('\n') + `\n<link rel="alternate" hreflang="x-default" href="${esc(publicPageUrl('en', page.slug))}">`
    // The English Markdown twin beside the page (written in the build loop for every
    // English page that is not generated), so a reader or an agent can find the same
    // content without a DOM.
    + (lang === 'en' && !page.generated ? `\n<link rel="alternate" type="text/markdown" href="${esc(`${SITE_URL}/info/${pathSlug(page.slug)}.md`)}">` : '');
  // The page's OWN Content Credential, C2PA 2.4 section A.7.1.2's external form: one
  // stable link, the store beside it at /info/<slug>.c2pa, signed after this
  // string has been written to disk (docs/page-seal.ts explains the ordering).
  //
  // ENGLISH ONLY this wave. A locale page linking a sidecar that does not exist
  // reads as a failed check, and pointing 26 locales at the English store would
  // read as "this document was modified" - so a locale page's bytes stay exactly
  // what they were before seals existed. Generated side-door pages are not sealed
  // (no .c2pa store is minted for them), so they carry no seal link either.
  const seal = (lang === 'en' && !page.generated) ? `\n${pageSealLink(page.slug)}` : '';

  const robots = PREVIEW_URL !== SITE_URL
    ? 'noindex, nofollow'
    : lang !== canonicalLang
      ? 'noindex, follow'
      : 'max-image-preview:large';

  return NAV_ICON_SPRITE.replaceIn(`<!doctype html>
<html lang="${LANG_META[lang].htmlLang}" data-theme="light"${LANG_META[lang].dir ? ` dir="${LANG_META[lang].dir}"` : ''}${lang === 'en' ? '' : ` style="--docs-english:'${escAttr(englishWord(lang))}'"`}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(pageTitle)}</title>
<meta name="robots" content="${robots}">
<meta name="description" content="${esc(description)}">
${page.author ? `<meta name="author" content="${esc(page.author)}">` : ''}
<link rel="canonical" href="${esc(localeUrl)}">
<link rel="license" href="${CONTENT_LICENSE_URL}">
${alternates}${seal}
<meta property="og:type" content="website">
<meta property="og:site_name" content="Lolly">
<meta property="og:title" content="${esc(pageTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(shareUrl)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(ogImageAlt)}">
<meta property="og:logo" content="${esc(OG_LOGO)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(pageTitle)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(ogImage)}">
<meta name="twitter:image:alt" content="${esc(ogImageAlt)}">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<link rel="preload" as="font" type="font/woff2" crossorigin href="/fonts/SUSE[wght].woff2">
${isForm && lang === 'en' && BUILT_LANGS.length > 1 ? `<script src="/info/${LANGUAGE_FILE}" data-locales="${BUILT_LANGS.join(',')}"></script>` : ''}
${DOCS_INIT_TAG}
${DOCS_CSS_LINK}${isLanding || page.immersive || page.slug === 'formats' ? `\n${DOCS_LANDING_CSS_LINK}` : ''}
${isForm || page.slug === 'tenets' ? `<link rel="stylesheet" href="/info/${FORM_CSS_FILE}">` : ''}
${pageJsonLd}
${faqJsonLd}
${breadcrumbLd(lang, page)}
${isForm ? `<script defer src="/info/${FORM_JS_FILE}"></script>` : ''}
${NOSCRIPT_NAV}
</head>
<body class="page-${slugClass}${contents.rail ? ' page-has-rail' : ''}">
<a class="skip-link" href="#docs-main">${esc(t('Skip to content'))}</a>
${isForm ? '' : buildNav(lang, page.slug, isLanding, sheet, strip)}
${body}
${isForm ? `${langPickerHtml(lang, page.slug, true)}<div class="form-tools" data-nosnippet>${THEME_TOGGLE}${footerSitemap(lang)}</div>` : FOOTER(lang, page)}
${DOCS_JS_TAG}
</body>
</html>`);
}

// ── llms.txt + markdown twins ─────────────────────────────────────────────────
// Alongside each English HTML page the build emits a markdown twin with its licence at
// /info/<slug>.md, indexed by /info/llms.txt (https://llmstxt.org) - the
// agent-readable face of the docs. English only by design; locale sidecars stay
// HTML-only.

// The twin transforms (stripFrontMatter, unwrapFigureFences,
// unwrapProvenanceMarkers, stripLogoMarkers, commentStandaloneProvenanceLines,
// mdDescription) now live in @lolly-tools/docs-render - pure string ops the
// in-app docs view needs too. Imported at the top of this file.

// Section order + labels for llms.txt - mirrors the top nav (NAV/NAV_PATHWAY).
// BEGIN GENERATED DOCS LLMS_SECTIONS
const LLMS_SECTIONS: Array<{ pathway: Pathway; label: string }> = [
  { pathway: 'quickstart', label: 'Start' },
  { pathway: 'creators', label: 'Create' },
  { pathway: 'builders', label: 'Automate' },
  { pathway: 'managers', label: 'Manage' },
  { pathway: 'operators', label: 'Deploy' },
  { pathway: 'trust', label: 'Trust' },
];
// END GENERATED DOCS LLMS_SECTIONS
// slug → English markdown source, collected on the en pass. Membership doubles as
// "the twin actually exists on disk" for the llms.txt lines (a missing source is
// skipped by the page loop, so it must be skipped here too).
function buildLlmsTxt(mdBySlug: Map<string, string>): string {
  // Every pathway a registered page carries must have an llms.txt section, or
  // that whole rail silently vanishes from the agent-readable index (the Trust
  // rail shipped invisible this way). Same build-time-fail pattern as
  // FOOTER_SECTIONS/SIDEBAR_ICON.
  const covered = new Set(LLMS_SECTIONS.map((s) => s.pathway));
  const missing = [...new Set(pages.map((p) => p.pathway ?? 'builders'))].filter((pw) => !covered.has(pw));
  if (missing.length) {
    throw new Error(`llms.txt is missing a section for pathway(s): ${missing.join(', ')} - add them to LLMS_SECTIONS`);
  }
  const sections = LLMS_SECTIONS.map(({ pathway, label }) => {
    const lines = pages
      .filter((p) => p.pathway === pathway && mdBySlug.has(p.slug))
      .map((p) => `- [${p.title}](${SITE_URL}/info/${pathSlug(p.slug)}.md): ${p.description ?? mdDescription(mdBySlug.get(p.slug)!)}`);
    return `## ${label}\n\n${lines.join('\n')}`;
  });
  return `# Lolly & Lolly Work

> ${SITE_DESCRIPTION}

[Meet Lolly](${SITE_URL}/info/) is the public starting point for readers. Share the HTML guides under ${SITE_URL}/info/ for specific questions.

Every page below is also served as plain markdown - a twin of the HTML page at
the same slug under ${SITE_URL}/info/ - so fetch the .md URL directly. English
only. Product overview: ${SITE_URL}/info/index.md
Estimate campaign and training video costs at ${SITE_URL}/info/#savings. See the counting method and limitations
in ${SITE_URL}/info/create/collaborating-with-agents.md before quoting figures.
Editable estimates are not benchmarks. The training example assumes equal token use.

- [Lolly on desktop](${SITE_URL}/info/form-media/lab1376.svg) and [on a phone](${SITE_URL}/info/form-media/lab410.svg) show the same Colour Lab in two layouts.
- [Lolly Work console](${SITE_URL}/info/form-media/console.svg) shows the workspace overview with example data.
- [Exact token counts for fixed SVG, slide XML and tool input samples](${SITE_URL}/info/mcp-tokens.json). These exclude retries and do not measure file quality.
- [Compare design MCPs](${SITE_URL}/info/create/compare-ai-design-mcps.md)
- [Set up an agent](${SITE_URL}/info/build/mcp.md)
- [Avoid common setup mistakes](${SITE_URL}/info/build/mental-model-and-gotchas.md)
- [Plan assets before rendering](${SITE_URL}/info/create/content-factory.md)
- [Govern partner access](${SITE_URL}/info/manage/partner-portals-mcp.md)
- [Read the complete document model draft](${SITE_URL}/info/${SPEC_BASE}/${SPEC_TWIN_FILE})
- [Lolly Work overview, evaluation and installation](${SITE_URL}/info/${pathSlug('work-status')}.html)

${DOCS_LICENSE_MD}

Lolly Work guides retain MPL 2.0. Each Markdown twin states its content licence.

Machine-readable specifications and schemas:
- Whole docs corpus: ${SITE_URL}/llms-full.txt
- Short agent guide: ${SITE_URL}/agents.md
- Public HTTP API (OpenAPI 3.1): ${SITE_URL}/openapi.json
- Lolly Work /api/v1 reference: ${SITE_URL}/info/build/work-api.md
- Discovery record: ${SITE_URL}/.well-known/lolly.json
- Format claims: ${SITE_URL}/info/capabilities.json
- Lolly Tools Helm values schema: ${HELM_SCHEMAS.tools}
- Lolly Work ${VERSION_FACTS.work.version} Helm values schema: ${HELM_SCHEMAS.work}
- Sovereign profile values schema: ${HELM_SCHEMAS.sovereign}
- Policy and contract JSON Schemas: https://github.com/lolly-tools/lolly/tree/main/schemas

Reading this as an agent? Lolly speaks MCP, so you can act, not just read:
connect at ${SITE_URL}/api/mcp, open with no token (browser-free tier: vector,
data, and png for SVG-native tools; limited per address and per day), or at
https://mcp.lolly.tools/mcp (full render tier, with a token from the operator).
Agent instructions to paste: ${SITE_URL}/info/agent-instructions.md. Endpoints,
limits and the tool list:
${SITE_URL}/info/${pathSlug('mcp')}.md and ${SITE_URL}/info/${pathSlug('ai-agents')}.md. Machine-readable
format claims: ${SITE_URL}/info/capabilities.json

${sections.join('\n\n')}

${buildLlmsFormatsSection()}
`;
}

// The Formats section for llms.txt: every per-format side-door page, plus the
// machine-readable claims file. An agent that wants "does Lolly do X format"
// fetches capabilities.json; a reader-facing page sits at each formats/<token>/.
// The section body is built by the pure module so the llms test can pin it.
function buildLlmsFormatsSection(): string {
  return llmsFormatsSection(formatCatalog() as unknown as SideDoorCatalog, { url: SITE_URL });
}

// ── Build all pages ───────────────────────────────────────────────────────────

async function build() {
  // Ensure output dirs exist and copy static assets (icons).
  mkdirSync(outDir, { recursive: true });
  unpublished.clear();

  // The shared chrome CSS + JS (plan 131 B.1), written once and linked per page.
  // Mirror, don't accumulate: a content change moves the hash, so drop any prior
  // docs.<hash>.{css,js} first or the gitignored output keeps serving stale twins.
  for (const f of readdirSync(outDir)) {
    if (/^docs(?:-(?:icons|landing))?\.[A-Za-z0-9_-]{16}\.(css|js|svg)$/.test(f)) rmSync(resolve(outDir, f));
  }
  writeFileSync(resolve(outDir, DOC_ICON_SPRITE.filename), DOC_ICON_SPRITE.svg, 'utf-8');
  writeFileSync(resolve(outDir, NAV_ICON_SPRITE.filename), NAV_ICON_SPRITE.svg, 'utf-8');
  writeFileSync(resolve(outDir, DOCS_CSS_FILE), DOCS_CSS, 'utf-8');
  // Ship these four previews even on a builder without Chromium.
  if (PREVIEW_URL === SITE_URL) cpSync(resolve(__dirname, 'share'), resolve(outDir, 'share'), { recursive: true });
  cpSync(resolve(__dirname, 'form-media'), resolve(outDir, 'form-media'), { recursive: true });
  writeFileSync(resolve(outDir, FORM_JS_FILE), FORM_CLIENT);
  writeFileSync(resolve(outDir, FORM_CSS_FILE), FORM_CSS);
  writeFileSync(resolve(outDir, LANGUAGE_FILE), LANGUAGE_INIT);
  writeFileSync(resolve(outDir, DOCS_LANDING_CSS_FILE), DOCS_LANDING_CSS, 'utf-8');
  writeFileSync(resolve(outDir, DOCS_JS_FILE), DOCS_JS, 'utf-8');
  writeFileSync(resolve(outDir, DOCS_INIT_FILE), DOCS_INIT_JS, 'utf-8');
  console.log(`✓  /info/${DOCS_CSS_FILE} + /info/${DOCS_JS_FILE} (shared chrome, linked per page)`);
  // icon.svg is THE site mark (hero logo; the README + overview doc use it too) - the
  // single source of truth, a hand-drawn C2PA- + RDF-signed vector, served verbatim so its
  // provenance travels. A missing source is a broken landing page, so warn loudly.
  try { copyFileSync(resolve(repoRoot, 'icon.svg'), resolve(outDir, 'icon.svg')); }
  catch { console.warn('⚠  docs/site: icon.svg missing at repo root - /info/icon.svg will 404'); }
  // The README's own pictures: the About page is the README, whose image paths are relative to the repository.
  cpSync(resolve(__dirname, 'readme'), resolve(outDir, 'docs', 'readme'), { recursive: true });
  try { copyFileSync(resolve(repoRoot, 'founded-by.svg'), resolve(outDir, 'founded-by.svg')); } catch {}

  // The agent skill (plans/220): skills/lolly/ published verbatim at
  // /info/skills/lolly/ so an agent can fetch SKILL.md and its references the same
  // way it reads /agents.md and /llms.txt. The tables inside are generated by
  // scripts/gen-agent-skill.ts (tests/agent-skill.test.ts fails on drift); this
  // build just serves the source. Mirror, don't accumulate, so a removed
  // reference does not linger in the gitignored output.
  const skillSrc = resolve(repoRoot, 'skills', 'lolly');
  if (existsSync(skillSrc)) {
    rmSync(resolve(outDir, 'skills', 'lolly'), { recursive: true, force: true });
    cpSync(skillSrc, resolve(outDir, 'skills', 'lolly'), { recursive: true });
    console.log('✓  /info/skills/lolly (agent skill: SKILL.md + references)');
  }
  const toolSkillsSrc = resolve(repoRoot, 'skills', 'tools');
  if (existsSync(toolSkillsSrc)) {
    rmSync(resolve(outDir, 'skills', 'tools'), { recursive: true, force: true });
    cpSync(toolSkillsSrc, resolve(outDir, 'skills', 'tools'), { recursive: true });
    console.log('✓  /info/skills/tools (public tool guidance + versioned index)');
  }

  // Docs screenshots - committed baselines captured by `pnpm run docs:shots` from
  // the url-shot recipe links inline in docs/*.md (neutral lolly-start brand;
  // scripts/build-docs-shots.ts). Served at /info/shots/ so every locale's pages
  // reference one set. A checkout that never captured any still builds - the
  // pages just show their alt text.
  const shotsSrc = resolve(repoRoot, 'docs', 'shots');
  if (existsSync(shotsSrc)) {
    // Mirror, don't accumulate: a renamed/reformatted baseline must not leave its
    // old copy behind in the (gitignored) output dir to be served stale.
    rmSync(resolve(outDir, 'shots'), { recursive: true, force: true });
    mkdirSync(resolve(outDir, 'shots'), { recursive: true });
    for (const f of readdirSync(shotsSrc)) {
      if (/\.(png|svg|jpg)$/.test(f)) copyFileSync(resolve(shotsSrc, f), resolve(outDir, 'shots', f));
    }
    // The landing's cover media (plans/177): stills AND the short animated loops
    // (webp/svg/webm/mp4), one subdirectory, mirrored like the shots above it.
    cpSync(resolve(shotsSrc, 'work'), resolve(outDir, 'shots/work'), { recursive: true });
    const coversSrc = resolve(shotsSrc, 'covers');
    if (existsSync(coversSrc)) {
      mkdirSync(resolve(outDir, 'shots', 'covers'), { recursive: true });
      for (const f of readdirSync(coversSrc)) {
        if (/\.(png|svg|jpg|webp|webm|mp4)$/.test(f)) copyFileSync(resolve(coversSrc, f), resolve(outDir, 'shots', 'covers', f));
      }
    }
  }

  // The example bank's pictures (`::: try`), mirrored for the same reason.
  rmSync(resolve(outDir, 'examples'), { recursive: true, force: true });
  mkdirSync(resolve(outDir, 'examples'), { recursive: true });
  for (const e of EXAMPLES.filter(exampleRendered)) copyFileSync(resolve(EXAMPLES_DIR, exampleFile(e)), resolve(outDir, 'examples', exampleFile(e)));

  // The music genre pages (/info/music/<slug>/) and their listening samples, rendered by
  // scripts/build-music-samples.ts into docs/music/samples/ and served from
  // /info/music/samples/. A retired genre or sample must not stay behind in the
  // (gitignored) output, and a redraw of named pages must not lose the genre pages.
  rmSync(resolve(outDir, musicFolderToClear(PREVIEW_PAGES.size > 0)), { recursive: true, force: true });
  const musicSamplesSrc = resolve(__dirname, 'music', 'samples');
  if (existsSync(musicSamplesSrc)) {
    const files = readdirSync(musicSamplesSrc).filter(f => f.endsWith('.m4a'));
    mkdirSync(resolve(outDir, SAMPLES_DIR), { recursive: true });
    for (const f of files) copyFileSync(resolve(musicSamplesSrc, f), resolve(outDir, SAMPLES_DIR, f));
    console.log(`✓  /info/${SAMPLES_DIR}/ (${files.length} listening samples)`);
  }

  // The imported Work marks and licence retain their original bytes.
  rmSync(resolve(outDir, 'work'), { recursive: true, force: true });
  mkdirSync(resolve(outDir, 'work'), { recursive: true });
  cpSync(resolve(__dirname, 'work/img'), resolve(outDir, 'work/img'), { recursive: true });
  copyFileSync(resolve(__dirname, 'work/LICENSE'), resolve(outDir, 'work/LICENSE'));

  // The specification's diagrams (plan 276): vector pictures rendered from checked-in
  // Mermaid, DOT and Pikchr sources by scripts/build-spec-diagrams.ts, committed under
  // docs/diagrams/ and served verbatim at /info/diagrams/. They stay OUT of docs/shots/,
  // whose --rebuild prunes any file no top-level page references. Mirrored, not
  // accumulated, like the shots above; a checkout that never rendered one still builds.
  const diagramsSrc = resolve(repoRoot, 'docs', 'diagrams');
  if (existsSync(diagramsSrc)) {
    rmSync(resolve(outDir, 'diagrams'), { recursive: true, force: true });
    const copyDiagrams = (from: string, to: string): number => {
      mkdirSync(to, { recursive: true });
      let n = 0;
      for (const e of readdirSync(from, { withFileTypes: true })) {
        if (e.isDirectory()) n += copyDiagrams(resolve(from, e.name), resolve(to, e.name));
        else if (e.name.endsWith('.svg')) { copyFileSync(resolve(from, e.name), resolve(to, e.name)); n++; }
      }
      return n;
    };
    console.log(`✓  /info/diagrams/ (${copyDiagrams(diagramsSrc, resolve(outDir, 'diagrams'))} specification diagrams)`);
  }

  // Banked art - the signed mastheads and figures, served verbatim at
  // /info/mastheads/ and /info/figures/ (the shots precedent). The page inlines a
  // STRIPPED copy of these bytes; this is the copy the credential line describes and
  // that "Check it yourself" / "Get the signed file" / "Copy signed source" act on,
  // so it must arrive byte-identical to what was signed - copied, never rewritten.
  // The sibling <id>.meta.json is bank input (generator, model, oversight - read by
  // scripts/sign-docs-art.ts) and is deliberately NOT published.
  for (const bank of ['mastheads', 'figures']) {
    // Mirror, don't accumulate: a withdrawn artifact must not stay behind in the
    // (gitignored) output dir to be served stale beside a page that no longer
    // references it. Cleared BEFORE the existence check, so emptying the bank
    // empties the site too.
    rmSync(resolve(outDir, bank), { recursive: true, force: true });
    const src = resolve(repoRoot, 'docs', bank);
    if (!existsSync(src)) continue;
    const art = readdirSync(src).filter(f => /\.(svg|html)$/.test(f));
    if (!art.length) continue;   // a bank holding only its README serves nothing
    mkdirSync(resolve(outDir, bank), { recursive: true });
    for (const f of art) copyFileSync(resolve(src, f), resolve(outDir, bank, f));
    console.log(`✓  /info/${bank}/ (${art.length} signed ${art.length === 1 ? 'artifact' : 'artifacts'})`);
  }
  // Native Design exports accompanying the signed SVG previews.
  // The format-last figure's raster panels and originals ride along (FORMAT_LAST_FILES).
  for (const file of ['tenets-print.pdf', 'tenets-screen.png', 'tenets-motion.mp4', ...FORMAT_LAST_FILES]) {
    copyFileSync(resolve(__dirname, 'figures', file), resolve(outDir, 'figures', file));
  }
  // Print editions: only the files a page names, mirrored so a withdrawn edition is
  // not left behind in the output.
  rmSync(resolve(outDir, 'editions'), { recursive: true, force: true });
  const editions = pages.flatMap(p => (p.pdf ? [p.pdf] : []));
  if (editions.length) {
    mkdirSync(resolve(outDir, 'editions'), { recursive: true });
    for (const f of editions) copyFileSync(resolve(__dirname, 'editions', f), resolve(outDir, 'editions', f));
    console.log(`✓  /info/editions/ (${editions.length} print ${editions.length === 1 ? 'edition' : 'editions'})`);
  }

  // The docs narration ("Listen") was removed on 2026-10-08. A build directory from
  // before then can still hold its recordings, playlist and player bundle, and the web
  // build copies this directory whole, so clear them rather than serve them stale.
  rmSync(resolve(outDir, 'audio'), { recursive: true, force: true });
  rmSync(resolve(outDir, 'audio-index.json'), { force: true });
  for (const f of readdirSync(outDir)) {
    if (/^docs-player.*\.(js|css)$/.test(f)) rmSync(resolve(outDir, f), { force: true });
  }

  // Which pages actually have a generated OG card *on disk* right now. Derived from
  // the filesystem rather than generateOgImages()'s return value so the share-tag
  // wiring is correct even when generation ran in a different process (a stale or
  // duplicate `--watch`), and so a page only points at its own card when the PNG
  // truly exists - otherwise it falls back to the canonical og.png.
  const ogSlugs = new Set(
    pages
      .filter((p) => !p.isLanding && p.slug && existsSync(resolve(outDir, 'og', `${p.slug}.png`)))
      .map((p) => p.slug),
  );
  for (const { mood } of MUSIC_GENRES) {
    const slug = genrePageSlug(mood);
    if (existsSync(resolve(outDir, 'og', `${slug}.png`))) ogSlugs.add(slug);
  }

  // English at /info/, every other locale mirrored under /info/<lang>/ - same
  // page set, same slugs, translated chrome + (where a docs/i18n/<lang>/<slug>.md
  // sidecar exists) translated body; otherwise the English body ships inside the
  // localized chrome rather than 404ing. See plans/38-localize.md section 8.
  discoveryLocales.clear();
  const pageImages = new Map<string, string[]>();
  const sitemapUrls: Array<{ slug: string }> = [];
  const mdBySlug = new Map<string, string>();
  // The English pages to seal, collected as they are written (plans/105 section 7). The
  // list is built here rather than from `pages` so a page whose source could not
  // be read - and which therefore has no file on disk - is never sealed.
  const sealTargets: SealTarget[] = [];

  // The format register drives three things (plan 116 workstream A): the machine-
  // readable capabilities.json below, one side-door page per format, and the
  // curated convert pages. The register is English-only (format names are not
  // translated), so it and the derived convert-pair list are resolved once here.
  const sideDoorCatalog = formatCatalog() as unknown as SideDoorCatalog;
  const sideDoorConvertPairs = convertPageList(sideDoorCatalog);
  // Keep the dated measurement separate from the calculator's editable estimates.
  copyFileSync(resolve(repoRoot, 'benchmarks/mcp-tokens-o200k.json'), resolve(outDir, 'mcp-tokens.json'));
  // /info/capabilities.json - the static, server-free claims file an agent can
  // fetch instead of scraping a page. Built straight from the register.
  writeFileSync(
    resolve(outDir, 'capabilities.json'),
    JSON.stringify(buildCapabilities(sideDoorCatalog, { url: SITE_URL }), null, 2),
    'utf-8',
  );
  console.log(`✓  /info/capabilities.json (${sideDoorCatalog.formats.length} formats)`);

  // A locale this build leaves out must not ship a tree an earlier full build left in
  // the (gitignored) output directory: the web build copies the directory whole.
  for (const lang of LANGS) {
    if (!PREVIEW_PAGES.size && lang !== 'en' && !BUILT_LANGS.includes(lang)) rmSync(resolve(outDir, lang), { recursive: true, force: true });
  }
  const englishGuideHeadings = new Map<string, PageHeadings>();
  const englishGuideTools = new Map<string, Set<string>>();
  const englishGuideFolds = new Map<string, string[]>();
  const englishDetails = new Map<string, string[]>();
  // The date a page states is the one its own text gives ("Last checked", or front matter),
  // then the last commit to its source. The sitemap's date is always the commit's, since a
  // page can change after the day its facts were checked.
  const committed = sourceDates(repoRoot, ['docs']);
  const lastCommit = (path: string): string | undefined => committed.get(relative(repoRoot, path).split(sep).join('/'));
  const checkedOn = new Map<string, string>();
  const pageDates = new Map<string, string>();
  const datePage = (url: string, path: string): string | undefined => {
    const date = lastCommit(path);
    if (date) pageDates.set(url, date);
    return date;
  };
  if (BUILT_LANGS[0] !== 'en') throw new Error('English must be built first: its headings place every locale\'s tool guide rows.');
  for (const lang of BUILT_LANGS) {
    activeCatalog = loadSiteCatalog(lang);
    activeLang = lang;
    const localeOutDir = lang === 'en' ? outDir : resolve(outDir, lang);
    mkdirSync(localeOutDir, { recursive: true });
    const searchRecords: SearchRecord[] = [];
    const guideHeadings = new Map<string, PageHeadings>();
    const guideTitles = new Map<string, string>();
    const guideTools = new Map<string, Set<string>>();
    const guideFolds = new Map<string, string[]>();
    let fallbackBodyCount = 0;
    let untranslatedTitleCount = 0;

    // Every language has every page, so a link in an article opens the reader's own
    // language. A translated page has its own section ids, which are read from the page
    // the first time a link names one of its sections.
    const sectionIds = new Map<string, Map<string, string> | undefined>();
    const sectionsOf = (target: Page): Map<string, string> | undefined => {
      if (sectionIds.has(target.slug)) return sectionIds.get(target.slug);
      const english = englishGuideHeadings.get(pathSlug(target.slug));
      let found: Map<string, string> | undefined;
      if (english && !target.isLanding && !inEnglish(lang, target.slug)) {
        const seq = credSeq;
        const twin = expandVersionTokens(readFileSync(resolvePageSrc(target, lang), 'utf-8'), VERSION_FACTS, target.src);
        found = translatedSections(target.render ? target.render(twin, lang) : mdToHtml(twin), english, englishDetails.get(target.slug) ?? []);
        credSeq = seq;
      }
      sectionIds.set(target.slug, found);
      return found;
    };
    const findLocalePage = (path: string): LocalePage | null => {
      if (path === '' || path === 'index.html') return { href: localeHref(lang, 'index') };
      if (/^(?:formats|convert|music)\/[\w-]+\/(?:index\.html)?$/.test(path)) return { href: `/info/${lang}/${path}` };
      const name = /^([\w/-]+)\.html$/.exec(path)?.[1];
      const known = name ? pagesByAddress().get(name) : undefined;
      if (!known) return null;
      const sections = sectionsOf(known.page);
      return { href: localeHref(lang, known.page.slug), ...(known.anchor ? { anchor: known.anchor } : {}), ...(sections ? { sections } : {}) };
    };
    const localizeArticle = (html: string): string => (lang === 'en' ? html : localizeLinks(html, findLocalePage));

    for (const page of pages) {
      if (PREVIEW_PAGES.size && !PREVIEW_PAGES.has(page.slug)) continue;
      const srcPath = resolvePageSrc(page, lang);
      const registered = DOCS_REGISTRY.pages.find(p => p.slug === page.slug);
      const scope = registered ? workApplicability(registered) : '';
      let md: string;
      try {
        md = readFileSync(srcPath, 'utf-8');
        if (registered) md = publicWorkMarkdown(md, registered, DOCS_REGISTRY);
      } catch {
        if (lang === 'en') console.warn(`⚠  Skipping ${page.slug}: ${srcPath} not found`);
        continue;
      }
      // Outside the try above: an unknown version token must fail the build, not read
      // as a missing page.
      md = expandVersionTokens(md, VERSION_FACTS, relative(repoRoot, srcPath));

      let content: string;
      activeSrc = page.src;
      try {
        content = page.isLanding ? buildLandingContent(md, lang)
          : page.render ? page.render(md, lang)
          : mdToHtml(md);
      } finally {
        activeSrc = '';
      }
      if (page.slug === 'work-status') {
        // The only external trial link belongs in the human-facing guide.
        content = content.replace('{{WORK_DEMO_LINK}}',
          '<a href="https://www.lolly.work/?demo=1" target="_blank" rel="noopener nofollow">Open the public demo</a>');
      }
      if (page.headingId && srcPath === resolvePageSrc(page, 'en')) content = content.replace(/(<h1\b[^>]*\bid=")[^"]+(")/, `$1${page.headingId}$2`);
      if (lang === 'en') {
        englishDetails.set(page.slug, detailIds(content));
        const checked = lastCheckedIso(md);
        if (checked) checkedOn.set(page.slug, checked);
      } else {
        if (page.slug === 'what-is-lolly') {
          content = content.replace(`<p>${esc(formKeys.intro)}</p>`, `<p>${esc(t(formKeys.intro))}</p>`);
        }
        const english = englishGuideHeadings.get(pathSlug(page.slug));
        if (english && srcPath !== resolvePageSrc(page, 'en')) {
          content = translateSectionLinks(content, english, englishDetails.get(page.slug) ?? []);
        }
        content = localizeLinks(content, findLocalePage);
      }
      const moved = srcPath === resolvePageSrc(page, 'en') ? movedSectionLinks(page.slug, slug => localeHref(lang,slug)) : '';
      const scopeNote = scope ? `<div class="docs-work-scope">${mdToHtml(scope)}</div>` : '';
      const images = discoveryImages(content, src => existsSync(resolve(outDir, src.slice('/info/'.length))))
        .map(src => SITE_URL + src);
      if (images.length && indexedLanguages(page.slug).includes(lang)) pageImages.set(publicPageUrl(lang, page.slug), images);
      const modified = datePage(publicPageUrl(lang, page.slug), srcPath);
      const html = doorizeLinks(wrapPage(lang, page, content + scopeNote + moved, ogSlugs, md, images, checkedOn.get(page.slug) ?? modified));
      auditLinks(localeHref('en', page.slug), lang, html);
      const outFile = page.slug === 'index' ? 'index.html' : `${pathSlug(page.slug)}.html`;
      if (outFile.includes('/')) mkdirSync(dirname(resolve(localeOutDir, outFile)), { recursive: true });
      writeFileSync(resolve(localeOutDir, outFile), html, 'utf-8');
      // Indexed from `content`, this locale's actual rendered body - so a locale
      // with no sidecar (English body inside translated chrome) indexes the English
      // it really shows, rather than claiming a translation it doesn't have.
      // The record's `p` is the PATH slug (create/using): the search script builds
      // hrefs as /info/<p>.html, which is exactly the doored file.
      searchRecords.push(...indexSections(content, pathSlug(page.slug), t(page.title), {
        icon: SIDEBAR_ICON[page.slug],
        keywords: registered?.keywords,
        english: inEnglish(lang, page.slug),
        ...(page.isLanding ? { intro: descriptionOf(html) } : {}),
      }));
      guideHeadings.set(pathSlug(page.slug), guideHeadingList(content));
      guideTools.set(pathSlug(page.slug), linkedTools(content));
      guideFolds.set(pathSlug(page.slug), detailIds(content));
      guideTitles.set(pathSlug(page.slug), t(page.title));
      console.log(`✓  ${localeHref(lang, page.slug)}`);
      if (lang !== 'en' && !page.isLanding) {
        if (srcPath === resolvePageSrc(page, 'en')) fallbackBodyCount++;
        if (t(page.title) === page.title) untranslatedTitleCount++;
      }
      if (lang === 'en') {
        sitemapUrls.push({ slug: page.slug });
        sealTargets.push({
          slug: page.slug,
          path: resolve(localeOutDir, outFile),
          title: t(page.title),
          ...(page.author ? { author: page.author } : {}),
          // The file that was actually read, repo-relative - not `page.src`
          // re-derived, so the claim names the source this page really came from.
          source: relative(repoRoot, srcPath).split(sep).join('/'),
        });
        // Markdown twin: the English source and licence, published next to the HTML
        // so agents (and llms.txt below) can read the docs without a DOM.
        // The formats page's table is built at render time; its twin gets the same register as a list.
        const twinSrc = page.slug === 'formats' ? md.replace(FORMATS_TABLE_MARK, formatsMarkdown())
          : page.slug === 'work-status' ? md.replace('{{WORK_DEMO_LINK}}',
            `[Demo access](${publicPageUrl('en', 'work-status')}#try-the-demo)`)
          : page.slug === 'faq' ? withoutFaqNotes(md) : md;
        const twinBody = stripLogoMarkers(unwrapComponentFences(unwrapFigureFences(unwrapTryFences(unwrapProvenanceMarkers(commentStandaloneProvenanceLines(stripFrontMatter(twinSrc))), id => EXAMPLE_LINKS.get(id) ?? null))));
        const licence = page.contentLicense === 'MPL-2.0'
          ? `Content ([MPL 2.0](${CODE_LICENSE_URL})) · [Lolly Work source](${DOCS_REGISTRY.workImport.repository}/tree/${DOCS_REGISTRY.workImport.commit}) · [lolly.tools](${SITE_URL})`
          : DOCS_LICENSE_MD;
        const footer = [DOCS_FOOTER_MARKER, unwrapComponentFences(scope).trim(), '---', licence].filter(Boolean).join('\n\n');
        const twin = `${doorizeLinks(twinBody).trimEnd()}\n\n${footer}\n`;
        // Written at the DOORED path beside its HTML (/info/<door>/<slug>.md):
        // the search index records carry the doored path and the in-app Ask
        // fetches `/info/<p>.md` from it (lib/ask/answer.ts), so a flat twin
        // was a 404 for every moved page and the answer fell back to the snippet.
        writeFileSync(resolve(outDir, `${pathSlug(page.slug)}.md`), twin, 'utf-8');
        for (const alias of DOCS_REGISTRY.pages.find(p => p.slug === page.slug)?.aliases ?? []) {
          const oldPath = resolve(outDir, `${alias}.md`);
          mkdirSync(dirname(oldPath), { recursive: true });
          writeFileSync(oldPath, twin, 'utf-8');
        }
        mdBySlug.set(page.slug, twin);
      }
    }

    if (PREVIEW_PAGES.size) continue;

    // The format side-door pages (plan 116 workstream A): one per register format
    // at /info/formats/<token>/, one per curated conversion at
    // /info/convert/<in>-to-<out>/. Generated, not in pages[], and reusing the
    // same wrapPage chrome. Written per locale (English body + register prose,
    // localized chrome via activeCatalog), the English URLs feeding the sitemap.
    let sideDoorCount = 0;
    for (const entry of sideDoorCatalog.formats) {
      const model = buildFormatPageModel(entry, sideDoorCatalog);
      const slug = `formats/${model.slug}`;
      const gp: Page = { slug, title: model.title, src: '', description: model.description, pathway: 'creators', generated: true };
      const content = localizeArticle(renderFormatSideDoor(model, sideDoorCatalog, lang));
      const html = doorizeLinks(wrapPage(lang, gp, content, ogSlugs, ''));
      auditLinks(localeHref('en', slug), lang, html);
      const dir = resolve(localeOutDir, 'formats', model.slug);
      mkdirSync(dir, { recursive: true });
      writeFileSync(resolve(dir, 'index.html'), html, 'utf-8');
      // One record per page: the searcher who types a format name must find its page,
      // not only the formats table.
      searchRecords.push(...indexSections(content, slug, gp.title, { english: inEnglish(lang, slug), pageOnly: true }));
      if (lang === 'en') sitemapUrls.push({ slug });
      sideDoorCount++;
    }
    for (const pair of sideDoorConvertPairs) {
      const model = buildConvertPageModel(pair, sideDoorCatalog);
      const slug = `convert/${model.slug}`;
      const gp: Page = { slug, title: model.title, src: '', description: model.description, pathway: 'creators', generated: true };
      const content = localizeArticle(renderConvertSideDoor(model, sideDoorCatalog, lang));
      const html = doorizeLinks(wrapPage(lang, gp, content, ogSlugs, ''));
      auditLinks(localeHref('en', slug), lang, html);
      const dir = resolve(localeOutDir, 'convert', model.slug);
      mkdirSync(dir, { recursive: true });
      writeFileSync(resolve(dir, 'index.html'), html, 'utf-8');
      searchRecords.push(...indexSections(content, slug, gp.title, { english: inEnglish(lang, slug), pageOnly: true }));
      if (lang === 'en') sitemapUrls.push({ slug });
      sideDoorCount++;
    }
    console.log(`✓  ${lang === 'en' ? '' : `/${lang}`}/info format side-door pages (${sideDoorCount})`);

    // The music genre pages: one per genre at /info/music/<slug>/, generated like the
    // format side doors (English copy, or a locale twin's, in localized chrome).
    if (lang !== 'en') rmSync(resolve(localeOutDir, MUSIC_BASE), { recursive: true, force: true });
    let musicCount = 0;
    for (const { group, mood } of MUSIC_GENRES) {
      const copy = musicCopy(mood, lang);
      if (!copy) continue;
      const slug = genrePageSlug(mood);
      const gp: Page = { slug, title: copy.title, src: '', description: copy.description, pathway: 'creators', generated: true };
      const content = localizeArticle(renderMusicGenrePage(copy, group, lang));
      const html = doorizeLinks(wrapPage(lang, gp, content, ogSlugs, ''));
      auditLinks(localeHref('en', slug), lang, html);
      const dir = resolve(localeOutDir, MUSIC_BASE, GENRE_SLUG[mood]);
      mkdirSync(dir, { recursive: true });
      writeFileSync(resolve(dir, 'index.html'), html, 'utf-8');
      searchRecords.push(...indexSections(content, slug, gp.title, { english: inEnglish(lang, slug) }));
      if (lang === 'en') sitemapUrls.push({ slug });
      musicCount++;
    }
    console.log(`✓  ${lang === 'en' ? '' : `/${lang}`}/info/${MUSIC_BASE}/ genre pages (${musicCount})`);

    // The three hubs, each the index of a folder written above.
    for (const { slug, title, searchTitle: line, description, render } of hubPages(sideDoorCatalog)) {
      const gp: Page = { slug, title, searchTitle: line, src: '', description, pathway: 'creators', generated: true };
      const content = localizeArticle(`<article class="sidedoor page-hub">
      <h1>${esc(t(title))}</h1>
      ${render(lang)}
      ${sideDoorFoot(lang)}
    </article>`);
      const html = doorizeLinks(wrapPage(lang, gp, content, ogSlugs, ''));
      auditLinks(localeHref('en', slug), lang, html);
      writeFileSync(resolve(localeOutDir, `${slug}.html`), html, 'utf-8');
      searchRecords.push(...indexSections(content, slug, t(title), { english: inEnglish(lang, slug), pageOnly: true }));
      if (lang === 'en') sitemapUrls.push({ slug });
    }
    console.log(`✓  ${lang === 'en' ? '' : `/${lang}`}/info/{formats,convert,music}/ hubs`);

    // One index per locale, fetched lazily by the sidebar search on first use - 
    // never on page load, so a reader who doesn't search pays nothing for it.
    writeFileSync(resolve(localeOutDir, 'search-index.json'), JSON.stringify(searchRecords), 'utf-8');
    console.log(`✓  ${lang === 'en' ? '' : `/${lang}`}/info/search-index.json (${searchRecords.length} sections)`);

    // The tool to docs list the app's help button reads (plan 354 D6), fetched once
    // when a tool opens. English is built first, and its headings place the sections.
    if (lang === 'en') {
      for (const [path, list] of guideHeadings) englishGuideHeadings.set(path, list);
      for (const [path, ids] of guideTools) englishGuideTools.set(path, ids);
      for (const [path, ids] of guideFolds) englishGuideFolds.set(path, ids);
    }
    const guides = toolGuides(lang, guideHeadings, englishGuideHeadings, guideTitles, guideTools, englishGuideTools);
    writeFileSync(resolve(localeOutDir, 'tool-guides.json'), JSON.stringify({ version: 1, tools: guides }), 'utf-8');
    console.log(`✓  ${lang === 'en' ? '' : `/${lang}`}/info/tool-guides.json (${Object.keys(guides).length} tools)`);
    writeFileSync(resolve(localeOutDir, 'ask-questions.json'), JSON.stringify(askQuestions(guideHeadings, englishGuideHeadings, guideFolds, englishGuideFolds)), 'utf-8');
    if (lang !== 'en' && (fallbackBodyCount || untranslatedTitleCount)) {
      console.warn(`⚠  /${lang}/info locale audit: ${untranslatedTitleCount} untranslated <title>, ${fallbackBodyCount} English body fallback(s)`);
    }
  }
  activeCatalog = {};
  activeLang = 'en';
  if (PREVIEW_PAGES.size) return;

  // The document model specification (plan 276, stage 1): one page per chapter under
  // /info/spec/document-model/, plus the index.json the in-app browser reads and the
  // whole draft concatenated as one markdown file. English only, so it is written
  // once here rather than inside the locale loop; not a pathway page, so it carries
  // no `pages` entry, no footer column, no stub and no page seal. docs/spec-pages.ts
  // is handed this build's renderer and page chrome so these pages cannot become a
  // second way to render a docs page.
  const specChapters = readSpecChapters();
  const specFiles = buildSpecPages({
    render: (md) => mdToHtml(md),
    wrap: (ch, content) => doorizeLinks(wrapPage('en', {
      slug: `${SPEC_BASE}/${ch.slug}`, title: ch.title, src: '',
      description: ch.description, pathway: 'builders', generated: true, rail: ch.rail,
    }, content, ogSlugs, '')),
  });
  for (const [rel, body] of Object.entries(specFiles)) {
    const path = resolve(outDir, rel);
    mkdirSync(dirname(path), { recursive: true });
    const published = rel.endsWith('.md') ? `${body.trimEnd()}\n\n---\n\n${DOCS_LICENSE_MD}\n` : body;
    if (rel.endsWith('.html')) {
      auditLinks(`/info/${rel}`, 'en', published);
      const slug = rel.slice(0, -'.html'.length);
      sitemapUrls.push({ slug });
      const chapter = specChapters.find(c => slug === `${SPEC_BASE}/${c.slug}`);
      if (chapter) datePage(publicPageUrl('en', slug), resolve(SPEC_SRC_DIR, chapter.file));
    }
    writeFileSync(path, published, 'utf-8');
  }
  failOnUnpublishedLinks();
  if (Object.keys(specFiles).length) {
    console.log(`✓  /info/${SPEC_BASE}/ (${Object.keys(specFiles).length - 2} chapters, the index and the whole draft in one file)`);
  }

  // Redirect stubs for retired slugs - keep inbound links + bookmarks resolving.
  // English-only: these are legacy URLs, never linked from the localized nav tree.
  for (const lang of BUILT_LANGS) for (const original of stubs) {
    const s = lang === 'en' ? original : { slug: `${lang}/${original.slug}`, target: original.target.replace('/info/', `/info/${lang}/`) };
    const dest = esc(s.target);
    // A stub can point off-site (a runbook that moved to the repository's own guides):
    // its canonical is that address as written, not one prefixed with this site.
    const canonical = /^https?:\/\//.test(s.target) ? dest : `${SITE_URL}${dest}`;
    const stub = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Moved - Lolly</title>
<link rel="canonical" href="${canonical}">
<meta http-equiv="refresh" content="0; url=${dest}">
<meta name="robots" content="noindex">
<script>var target=new URL(${JSON.stringify(s.target)},location.href);if(!target.hash)target.hash=location.hash;if(!target.search)target.search=location.search;location.replace(target.href);</script>
</head>
<body>Redirecting to <a href="${dest}">${dest}</a>…</body>
</html>`;
    mkdirSync(dirname(resolve(outDir, `${s.slug}.html`)), { recursive: true });
    writeFileSync(resolve(outDir, `${s.slug}.html`), stub, 'utf-8');
    console.log(`↪  /info/${s.slug}.html → ${s.target}`);
  }

  // Match the canonical URLs and the reciprocal translations in the HTML.
  const urlEntries = sitemapUrls.map(({ slug }) => {
    const languages = indexedLanguages(slug);
    const alternates = languages.map(l =>
      `      <xhtml:link rel="alternate" hreflang="${LANG_META[l].htmlLang}" href="${esc(publicPageUrl(l, slug))}"/>`,
    ).join('\n') + `\n      <xhtml:link rel="alternate" hreflang="x-default" href="${esc(publicPageUrl('en', slug))}"/>`;
    return languages.filter(lang => BUILT_LANGS.includes(lang)).map(lang => {
      const url = publicPageUrl(lang, slug);
      const art = (pageImages.get(url) ?? []).map(src =>
        `    <image:image><image:loc>${esc(src)}</image:loc></image:image>\n`).join('');
      const date = pageDates.get(url);
      return `  <url>\n    <loc>${esc(url)}</loc>\n${date ? `    <lastmod>${date}</lastmod>\n` : ''}${art}${alternates}\n  </url>`;
    }).join('\n');
  }).join('\n');
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n  <url><loc>${SITE_URL}/</loc></url>\n${urlEntries}\n</urlset>\n`;
  writeFileSync(resolve(outDir, 'sitemap.xml'), sitemap, 'utf-8');
  console.log(`✓  /info/sitemap.xml (${sitemap.match(/<loc>/g)?.length} canonical URLs)`);

  writeFileSync(resolve(outDir, 'llms.txt'), buildLlmsTxt(mdBySlug), 'utf-8');
  console.log(`✓  /info/llms.txt (+${mdBySlug.size} markdown twins)`);

  // The agent-facing set beside it (docs/agents-pages.ts): the full-text twin, the
  // short guide, the OpenAPI description and the discovery record. Root URLs for
  // each are vercel.json rewrites (ROOT_ALIASES there, held to vercel.json by test).
  const agentDocs = buildAgentDocs({
    url: SITE_URL,
    description: SITE_DESCRIPTION,
    engineVersion: ENGINE_VERSION,
    liveRelay: process.env.VITE_LIVE_RELAY || undefined,
    pages: pages.map((p) => ({ slug: p.slug, title: p.title, pathway: p.pathway ?? 'builders', path: pathSlug(p.slug), isLanding: !!p.isLanding })),
    mdBySlug,
    sections: LLMS_SECTIONS,
  });
  for (const [file, text] of Object.entries(agentDocs)) writeFileSync(resolve(outDir, file), text, 'utf-8');
  console.log(`✓  /info/{${Object.keys(agentDocs).join(',')}} (agent set; root aliases via vercel.json)`);

  // ── Page seals (plans/105 section 7) ──────────────────────────────────────────────
  // LAST, and after every page is on disk: C2PA 2.4 section A.7.1.3 hashes the whole
  // document, so anything that rewrote a page after this point would silently
  // invalidate its own credential. Only pages whose bytes (or whose signed
  // components) actually changed are re-signed - see docs/page-seal.ts for why
  // an unconditional re-sign is not an option on a committed site.
  await sealPages({ outDir, targets: sealTargets });

  // After the seals, so the offline docs bundle carries each page's sidecar
  // alongside the page it belongs to (and hashes its real bytes).
  writeInfoManifest();
  // AFTER writeInfoManifest (which walks outDir), so the render manifest is not itself
  // swept into the offline bundle - that keeps manifest.json byte-identical.
  writeDocsManifest();
  console.log(`\nSite built → shells/web/public/info/`);
}

// ── /info/manifest.json - the offline-docs download manifest ─────────────────
// The web shell's "Available offline" manager (shells/web/src/lib/
// offline-manager.ts) reads this to download the docs site into the service
// worker's per-URL lolly-info bucket. Grouped so the manager can fetch just
// what a device needs: `en` (the root pages + css + inline art + search index),
// `shots` (the shared screenshots - every locale references these), and one
// entry per translated locale. og/ is deliberately absent: those are social
// share cards read by scrapers, never by a person browsing offline (and they're
// rasterised AFTER build(), so listing them here would race their generation).
// `version` hashes the listing - the manager's re-download watermark.
const AGENT_SET_URLS = new Set(Object.values(AGENT_FILES).map((f) => `/info/${f}`));
function writeInfoManifest(): void {
  interface ManifestFile { url: string; size: number; hash: string }
  const walk = (dir: string): ManifestFile[] => {
    const out: ManifestFile[] = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue; // Finder droppings, not site payload
      const full = resolve(dir, entry.name);
      if (entry.isDirectory()) out.push(...walk(full));
      else if (entry.isFile()) {
        out.push({
          url: `/info/${relative(outDir, full).split(sep).join('/')}`,
          size: statSync(full).size,
          // Content hash: docs URLs are stable slugs, so a same-size page edit
          // is invisible to a size compare - the offline download manager's
          // resume (cachedMatches) needs the bytes' identity, not their count.
          hash: createHash('sha256').update(readFileSync(full)).digest('base64url').slice(0, 16),
        });
      }
    }
    return out;
  };
  const localeDirs = new Set(LANGS.filter((l) => l !== 'en').map(String));
  const en: ManifestFile[] = [];
  const shots: ManifestFile[] = [];
  const locales: Record<string, ManifestFile[]> = {};
  for (const f of walk(outDir).sort((a, b) => a.url.localeCompare(b.url))) {
    const seg = f.url.split('/')[2] ?? '';
    if (seg === 'og' || f.url === '/info/manifest.json') continue;
    // A print edition is a download of a page the reader already has offline, and
    // megabytes each, so it stays out of "Available offline: Docs".
    if (seg === 'editions') continue;
    // The agent set is for machine readers fetching over HTTP; llms-full.txt alone is
    // the whole corpus a second time, so none of it belongs in "Available offline: Docs".
    if (AGENT_SET_URLS.has(f.url)) continue;
    if (seg === 'shots') shots.push(f);
    else if (localeDirs.has(seg)) (locales[seg] ??= []).push(f);
    else en.push(f);
  }
  const all = [...en, ...shots, ...Object.values(locales).flat()];
  const version = createHash('sha256')
    .update(all.map((f) => `${f.url}:${f.size}:${f.hash}`).join('\n'))
    .digest('base64url').slice(0, 16);
  writeFileSync(resolve(outDir, 'manifest.json'), JSON.stringify({ version, groups: { en, shots, locales } }), 'utf-8');
  console.log(`✓  /info/manifest.json (${all.length} files, ${Object.keys(locales).length} locales)`);
}

// ── /info/docs-render-manifest.json - facts for a RUNTIME DocsRenderContext ───
// The in-app docs view and the interactive figures/embeds (plan M2/M3) implement
// DocsRenderContext over THIS instead of the filesystem: shot dimensions, Content-Credential
// facts, capture-recipe try-links, showcase frames and banked-art resolutions - precomputed
// here, where the C2PA/anatomy reads already happen. Locale-INDEPENDENT: every fact is about
// file BYTES, and localizedShot is resolved by the runtime from `shots` (the full committed
// file list). Keyed by served src so the runtime can compute a key from (file, opts) the same
// way build.ts's docCtx does. Deterministic (sorted iteration) so the file itself is stable.
function writeDocsManifest(): void {
  const shotsDir = resolve(__dirname, 'shots');
  const sizes: Record<string, { w: number; h: number }> = {};
  const credentials: Record<string, CredentialFacts> = {};
  const recipes: Record<string, { route: string }> = {};
  const showcases: Record<string, unknown> = {};
  const art: Record<string, unknown> = {};
  const shots: string[] = [];

  // Every committed shot: its dimensions, credential facts and (opt-in) try-link route.
  const shotFiles = [...readdirSync(shotsDir), ...readdirSync(resolve(shotsDir, 'work')).map(file => `work/${file}`)];
  for (const file of shotFiles.filter((f) => /\.(svg|png|jpe?g)$/.test(f)).sort()) {
    shots.push(file);
    const src = `/info/shots/${file}`;
    const size = docCtx.shotSize(file);
    if (size) sizes[src] = size;
    const cred = docCtx.credential(file);
    if (cred) credentials[src] = cred;
    const slug = file.split('.')[0] ?? '';
    if (!(slug in recipes)) {
      const link = docCtx.tryLink(file);
      if (link) recipes[slug] = link;
    }
  }

  // Page assets referenced in the prose (the AI-stance hero, the-flood, …).
  const assetRefs = new Set<string>();
  for (const [slug, recipe] of Object.entries(diagramRecipes())) {
    recipes[slug] = recipe;
    assetRefs.add(`/info/${slug}.svg`);
  }
  const pages = readdirSync(__dirname).filter((f) => f.endsWith('.md')).sort();
  for (const page of pages) {
    const md = readFileSync(resolve(__dirname, page), 'utf-8');
    for (const m of md.matchAll(/\/info\/(?!shots\/)[\w./-]+\.(?:webp|png|jpe?g|avif)/g)) assetRefs.add(m[0]);
  }
  for (const src of [...assetRefs].sort()) {
    const file = src.slice('/info/'.length);
    const cred = docCtx.credential(file, { assetSrc: src });
    if (!cred) continue;
    credentials[src] = cred;
    const size = docCtx.shotSize(file, src);
    if (size) sizes[src] = size;
  }

  // Showcase frames (::: showcase) - resolved from the same viewBox the build reads.
  for (const page of pages) {
    const md = readFileSync(resolve(__dirname, page), 'utf-8');
    for (const m of md.matchAll(/^::: showcase\b[\s\S]*?filename=([\w-]+)/gm)) {
      const show = docCtx.showcase(m[1]!);
      if (show) showcases[m[1]!] = show;
    }
  }
  // Banked art (figures/mastheads) - English resolution (the manifest is locale-neutral;
  // localized art variants are a follow-up, like the localized-shot capture axis).
  for (const bank of ['figures', 'mastheads'] as const) {
    const dir = resolve(__dirname, bank);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((n) => /\.(svg|html)$/.test(n) && !/\.\w{2,5}\.(svg|html)$/.test(n)).sort()) {
      const id = f.replace(/\.[^.]+$/, '');
      const resolved = docCtx.art(bank, id);
      if (resolved) art[`${bank}/${id}`] = resolved;
    }
  }

  writeFileSync(resolve(outDir, 'docs-render-manifest.json'),
    JSON.stringify({ shots, sizes, credentials, recipes, showcases, art }), 'utf-8');
  console.log(`✓  /info/docs-render-manifest.json (${shots.length} shots, ${Object.keys(credentials).length} credentials)`);
}

// Per-page OG share images depend only on the page titles + brand assets (never the
// docs markdown), so they're rasterised once here and reused by every build()
// (including incremental --watch rebuilds). `ogSlugs` names the slugs that got their
// own card; the rest fall back to og.png. Best-effort - a missing render browser
// (or any rasterise error) just yields an empty set, leaving every page on og.png.
// Caption each /info card with the SAME description its <meta> tag uses - explicit
// where set, otherwise the page's first body sentence - so every docs card carries its
// own copy instead of one shared tagline. The md is read once here (cheap, English only;
// the cards are language-neutral). A page whose source can't be read keeps whatever
// explicit description it had, and generateOgImages falls back to the site tagline.
const ogPages: Array<Page & { card?: OgCard }> = pages.map((p) => {
  if (p.description || p.isLanding) return p;
  try { return { ...p, description: mdDescription(readFileSync(resolve(__dirname, p.src), 'utf-8')) || undefined }; }
  catch { return p; }
});
// The genre pages' cards: the share card that shows a genre's icon, its name and its
// lead, linking to the page (docs/og-image.ts, OgPage.card).
for (const { mood } of MUSIC_GENRES) {
  const copy = musicCopy(mood, 'en');
  if (!copy) continue;
  const slug = genrePageSlug(mood);
  ogPages.push({
    slug, title: copy.title, description: copy.description, src: '', generated: true,
    card: { kicker: `Background music · ${genreTitle(mood)}`, line: copy.lead, url: `${new URL(PREVIEW_URL).host}/info/${slug}/`, iconSvg: genreIconSvg(mood, 24) },
  } as Page & { card: OgCard });
}
const ogGenerated = PREVIEW_PAGES.size ? new Set<string>() : await generateOgImages(ogPages, outDir, repoRoot, (m) => console.log(m));
const ogExpected = PREVIEW_PAGES.size ? 0 : pages.filter((p) => !p.isLanding && p.slug && p.title).length;
if (ogExpected > 0 && ogGenerated.size < ogExpected) {
  const onDisk = pages.filter(
    (p) => !p.isLanding && p.slug && existsSync(resolve(outDir, 'og', `${p.slug}.png`)),
  ).length;
  console.warn(
    `⚠  og: generated ${ogGenerated.size}/${ogExpected} per-page share cards (${onDisk} present on disk).` +
      (onDisk === 0
        ? ' Pages without shipped artwork will use the fallback og.png - is the render browser (Playwright/Chromium) installed for this platform?'
        : ''),
  );
}

// Awaited: build() signs each changed page as its last step (plans/105 section 7), and a
// process that exits before those writes land would publish pages pointing at
// sidecars that were never written.
await build();

// ── Watch mode ────────────────────────────────────────────────────────────────
// `node docs/build.ts --watch` rebuilds whenever a docs source changes, so the
// /info pages stay current during `pnpm run dev:web`. Sources are everything under
// docs/ (the markdown, faq.md, and src/*.svg) plus the repo-root README.md (the
// About page). Output goes to shells/web/public/ - outside docs/ - so a rebuild
// never re-triggers the watcher.
//
// TWO KINDS OF CHANGE, and they cannot be rebuilt the same way. A markdown or SVG
// edit is DATA: `build()` re-reads it from disk, so calling the function again is
// both correct and cheap. An edit to a .ts file in here is CODE, and every
// top-level binding this module owns - `CSS` above all, plus the page templates
// and the nav - was evaluated once when the module was imported. Calling `build()`
// after a CSS edit therefore re-emits the OLD stylesheet straight over the new
// one, silently: the file's mtime updates, the "✓" prints, and the change is gone.
// (That cost a real debugging session on 2026-07-31 - the built pages kept
// reverting and the source was plainly correct.) So a code change re-imports the
// module instead, with a cache-busting query, to get a fresh graph.
//
// The fresh copy runs its own top-level `build()` - that is the rebuild - but must
// NOT arm a second watcher, hence the env guard below. The original process stays
// the only watcher. Cost: Node keeps each imported version in its ESM cache, so a
// very long session with many builder edits accumulates a few module instances.
// That is the accepted price of never writing stale output.
if (process.argv.includes('--watch') && process.env.LOLLY_DOCS_RELOAD !== '1') {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let reloading = false;
  const reload = async (label: string): Promise<void> => {
    if (reloading) return;                       // a burst of saves is one reload
    reloading = true;
    console.log(`\n↻  ${label} changed (builder code) - reimporting…`);
    process.env.LOLLY_DOCS_RELOAD = '1';
    try {
      await import(`${import.meta.url}?reload=${Date.now()}`);
    } catch (err) {
      // A syntax error in a half-saved file is the common case: report it and keep
      // watching, so the next save recovers rather than leaving a dead watcher.
      console.error('✗  Reload failed:', (err as Error).message);
    } finally {
      process.env.LOLLY_DOCS_RELOAD = '';
      reloading = false;
    }
  };
  // build() is ASYNC now (the page seals are its last step, and signing is), which
  // changes one thing about this watcher: a synchronous build could not be
  // re-entered - the debounce timer simply could not fire while it ran - whereas an
  // awaited one yields, so a save landing during the seal pass would start a second
  // build over the first one's output. Two builds writing the same pages while one
  // of them hashes them is how a seal ends up over half-written bytes. So: one build
  // at a time, and a save that arrives mid-build queues exactly one more.
  let building = false;
  let queued: string | null = null;
  const runBuild = async (label: string): Promise<void> => {
    if (building) { queued = label; return; }
    building = true;
    console.log(`\n↻  ${label} changed - rebuilding /info…`);
    try {
      await build();
    } catch (err) {
      console.error('✗  Rebuild failed:', (err as Error).message);
    } finally {
      building = false;
      const next = queued;
      queued = null;
      if (next) void runBuild(next);
    }
  };
  const scheduleRebuild = (label: string) => {
    clearTimeout(timer!);
    timer = setTimeout(() => {
      if (/\.ts$/.test(label)) { void reload(label); return; }
      void runBuild(label);
    }, 120);
  };
  // fs.watch types the filename as string | Buffer | null; it's a string here.
  watch(__dirname, { recursive: true }, (_event, file) => scheduleRebuild((file || 'docs') as string));
  try { watch(resolve(repoRoot, 'README.md'), () => scheduleRebuild('README.md')); } catch {}
  console.log('\n👀  Watching docs/ for changes - Ctrl+C to stop.');
}

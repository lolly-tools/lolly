// @lolly-tools/docs-render - the shared, DOM-free docs render layer.
//
// Consumed by BOTH docs/build.ts (the static site generator) and the in-app live
// docs view (shells/web) so the two rendering paths can never drift. Everything
// here is string-in / string-out with no filesystem, DOM, or module-global state;
// build-time vs runtime differences are injected via DocsRenderContext (added in
// M0b). See plans: docs-in-app "one shared renderer, two consumers".

export { esc, escAttr } from './esc.ts';
export {
  stripFrontMatter,
  unwrapFigureFences,
  unwrapProvenanceMarkers,
  stripLogoMarkers,
  commentStandaloneProvenanceLines,
  mdDescription,
  unwrapComponentFences,
  unwrapTryFences,
} from './twin.ts';
export type {
  DocsRenderContext,
  CredentialFacts,
  CredentialAnatomy,
  CredentialRecipe,
  ShotResolution,
  ArtResolution,
  ShowcaseResolution,
  ExampleResolution,
} from './context.ts';
export {
  PROV_SEAL,
  parseCells,
  headingId,
  CONTENT_TOKEN,
  stripAuthoringComments,
  localeNum,
  approxCount,
} from './markdown.ts';
export { renderCredential, type CredentialRenderOpts } from './credential.ts';
export { inline, mdToHtml } from './render.ts';
export { parseFigureFence, figureBlock } from './art.ts';
export { shellRuns, codeRunsHtml, isShellLang, type CodeRun, type ShellKind } from './shell-highlight.ts';
export { highlightCodeRuns, isHighlightedCodeLang } from './code-highlight.ts';
export {
  NOTE_KINDS, COMPONENT_GLYPH, FENCE_FLAGS, parseComponentFence, parseFenceInfo, bodyHasHeading, noteBlock, detailsBlock,
  codeBlock, hasCopyBlock, fenceLabel, fenceCopies, fenceCopyMode, RENDER_WORDS, logoStrip, stepsBlock, pillarsBlock, sectionIcon,
  type NoteKind, type ComponentKind, type NoteParts, type DetailsParts, type CodeParts, type LogoMark, type PillarParts,
} from './components.ts';
export {
  hasContents, contentsRailHtml, pageBarHtml,
  type ContentsHeading, type ContentsLabels, type PageBarOpts,
} from './contents.ts';

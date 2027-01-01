# Engine changelog

One entry per ENGINE_VERSION minor (the bridge contract version in `src/version.ts`,
re-exported from `src/index.ts`). Additive-only within v1: methods are added in
minors, never removed or signature-changed without a major bump.

Moved verbatim from the comment block that used to live in `src/index.ts`.

## 1.416.0

- A tool can start its exports without the Lolly Imprint, the invisible pixel watermark. `render.imprint: false` in the manifest keeps the mark out until someone asks: the ticked box, `imprint=1` in a link, `--imprint` on the command line or `imprint: true` over MCP. Unset means on, as before, and Content Credentials (`render.c2pa`) keep their own default. `imprintDefaultOn(manifest)` is the one answer every shell reads.
- `serializeUrlState` accepts `imprintDefault`, the tool's own default, and writes `imprint` only for a choice that differs from that default. Without the option a link is written as before. HostV1 is unchanged.

## 1.415.0

- A tool with heavy work can ask for more time to open. `onInit` receives `ctx.extend(ms)`, which answers with how long the host will wait: never less than the usual 5 seconds and never more than the new `createRuntime` option `initWaitMs`. The command line, the MCP server, a link that exports and a batch pass `UNATTENDED_INIT_WAIT_MS` (45 seconds; 10 on the hosted server), a composed tool gets `COMPOSED_INIT_WAIT_MS` (7 seconds) and a view on screen keeps to 5. A hook that never asks is timed as before, so a stalled request holds a render no longer than it did. Absent in a worker, whose hooks stop at their own limit.

## 1.414.0

- PowerPoint slides can arrive with Morph. A slide transition may be `morph`, and a rectangle may carry a `name`; PowerPoint moves shapes with the same `!!` name from one slide to the next. Readers without Morph get a fade. Files that use neither come out byte for byte as before.
- A PowerPoint text run may carry `spacingPt`, the space added after each character, and a text box may ask for `nowrap`.
- EPS, EMF, WMF and DXF place a nested `<svg>` by its x, y, size, viewBox and preserveAspectRatio. A logo inside a layout used to land in the top left corner at its own size.

## 1.413.0

- Added `proposeEditChoices` for hosts that offer a fixed set of edits. It checks the document, tool, revision, field values and exact choices together. Multiple replacements can share a text input. The result needs review and normal validation before the host writes anything.

## 1.412.0

- Pages and icons from a description (plan 442). New pure `engine/src/layout-brief.ts` reads a sentence about one page into its kind, title, items and pictures: `readBriefWords` with plain English rules, `readBriefAnswer` from a model's answer, which is refused when it states a figure or an address the sentence does not. `layoutsForBrief` and `layoutBriefSlide` put that on the design system's slide master through the composer. New pure `engine/src/icon-draw.ts` (exported) turns strokes on a 24 grid into the outlined two-tone SVG a themable icon is: `drawIcon`, `iconDrawingSvg` and `ICON_DRAW_SCHEMA`.

## 1.411.0

- Translation drafts (plan 439). New pure `engine/src/translation-draft.ts`: `draftTranslation` passes each line of a text to a translator the shell supplies and keeps its links, placeholders and names, `checkTranslation` lists what a translation lost or changed, and `readTranslationRecord`, `translationFieldState` and `acceptTranslation` keep the record of which drafts a person has read. The engine holds no model and makes no request. HostV1 is unchanged.

## 1.410.0

- Brand voice (plan 440). A token document may state how the brand writes at `$extensions["com.suse.lolly"].voice`: `terms` (`use`, `instead`, `reason`), `avoid` (`text`, `replace`, `reason`), `names`, `maxSentenceWords` and `examples`. New pure `engine/src/brand-voice.ts` reads and writes that record (`brandVoiceReading`, `brandVoiceOf`, `withBrandVoice`, `compactVoice`), checks text against it (`checkBrandVoice` returns ranges, a code from `VOICE_CODES`, a message key with its parameters and a replacement; `applyVoiceFinding` puts the replacement in) and writes the record as Markdown (`brandVoiceMarkdown`). Matching is by whole word in every script and skips addresses, handles, file names, code and placeholders. A design brief carries `voice` when there is one, `baselineBrandSkill` adds a Writing section, and `leaveOutScopedTokenText` takes out any voice row the scope hints flag. A document without the record gives the same results as before. HostV1 is unchanged.

## 1.409.0

- A shell or service can read the named fields of a saved Design master, check proposed values against its authored rules, and apply those values to its layers. The engine exports `designSessionDraft`, `designSessionFields`, `checkDesignSessionFields`, `fillDesignSession` and the `DesignSessionField` type.

## 1.408.0

- Display type checks (plan 399 M1). New pure `engine/src/display-type.ts` reads large text from glyph outlines and painted pixels: `inkEdges` and `edgeIsRound` (exact outline bounds, and whether an edge is met by a straight piece or by a curve or point), `inkAlignmentFindings` (display-size layers whose boxes share a left, right, top or baseline edge within `SHARED_EDGE_TOLERANCE_PX` while their letters differ by more than `INK_MISALIGNED_MIN_RATIO` of the larger font size, with the expected `OVERSHOOT_RATIO` of a round letter beside a flat one allowed for), `pairGaps` and `gapFindings` (the mean distance between two neighbouring outlines on `PAIR_GAP_SCANLINES` scanlines, open space read no deeper than `PAIR_GAP_REACH_RATIO` of the run's ink height, Latin, Greek and Cyrillic only, tight under `PAIR_GAP_TIGHT_RATIO` and loose over `PAIR_GAP_LOOSE_RATIO` of the run's median), `reduceRgba` (box filter) and `smallSizeLegibility` (contrast and stroke of a title in a `SMALL_SIZE_LONG_SIDE` px thumbnail), plus `strokeThickness`. `mountedFindingMessage` words the three new mounted findings `design.type.ink-misaligned`, `design.type.pair-gap` and `design.type.small-size`, and `MountedDesignFindingInput` evidence gains optional `other`, `edge`, `px`, `pair`, `spacing` and `stroke`. All three are advice and never stop an export. HostV1 is unchanged.

## 1.407.0

- A finish plate from the artwork, an opt-in export choice for the Print PDF. `ExportOpts.finish` (host-v1, optional, type `ArtworkFinish` with `ArtworkFinishKind` and `ArtworkFinishSource`) asks for a foil, spot UV, emboss, deboss or soft touch plate over the whole artwork, its light areas, its dark areas or one colour. New `engine/src/artwork-finish.ts` holds the request and the mask: `parseArtworkFinish`, `normalizeArtworkFinish` and `serializeArtworkFinish` read and write `<kind>[:<from>[:<threshold>[:<hex>]]]` (defaults `whole` and 60, shortest canonical form, an unreadable value is no finish), `artworkFinishInkName` gives the plate's ink name, and `artworkFinishMask` turns straight RGBA pixels into a packed 1-bit mask (rows padded to a byte, most significant bit first, 1 where the finish applies) with the Finish Preview tool's rules: OKLab lightness on a 0..100 scale for light and dark, an OKLab distance of half the threshold for one colour, alpha under 128 never in the mask. `ARTWORK_FINISH_KINDS`, `ARTWORK_FINISH_SOURCES` and `ARTWORK_FINISH_DEFAULT_THRESHOLD` are exported. The web shell writes the plate as an overprinting named `/Separation` with the `FINISH_MASK_CMYK` alternate, the plate a swatch declared as a finish already gets; the artwork prints unchanged. Only `pdf-cmyk` reads the option and every other format ignores it. Unset writes nothing, so existing output keeps its bytes.
- New reserved URL param `_finish`, read by `parseUrlState` into `finish` and written by `serializeUrlState` from `finish` (an `ArtworkFinish` or its string). The CLI spells it `--finish=<value>`; a tool with an input of its own called `finish` keeps that flag for the input and takes the plate as `--_finish=`.

## 1.406.0

- Draft rules from a document and presence tiers (plan 386 M4 and M8). New `engine/src/rule-drafts.ts` (`prepareRuleDrafts`, `mergeDraftRulesIntoDoc`, `checkRuleQuote`, `parseLocatorPage`, `normaliseQuoteText`) validates candidate rules from `lolly system rules draft`, normalises `proposed`/`inferred` to `draft` and `recommended` to `advisory`, refuses `approved` through the draft door, requires `origin.reference`, `origin.locator` and `parameters.quote` (checked as inert text), and checks each quote against extracted PDF pages (`found`, `wrong-page`, `not-found`, `not-checked`). New `engine/src/brand-tiers.ts` (`brandTiersReading`, `brandTiersOf`, `presenceTiersFromRules`, `effectivePresenceTiers`) reads `$extensions["com.suse.lolly"].tiers` and approved `tool-table` `presence` rules for tiered Logo Wall presence.
- Live communication switching and page-face text reporting (plan 386 M1/M2, plan 383 M5). `createRuntime` adds `runtime.setCommunication(id)` so the web shell's Kind selector switches and re-checks `_comm` / `__communication` live. `ExportTextFace`, `textReportMissingFiles` and `textReportLines` carry `why: 'no-file'` on `pictured` and `live` runs when a browser export renders an unregistered face as a 300 DPI page picture with invisible searchable text in PDF or live `<text>` in SVG. HostV1 is unchanged.

## 1.405.0

- Organisation tool rule tables and warning intent (plan 385 M3, D6b, D7a). `HostV1` `TokensAPI` adds optional `rules?(filter?: TokenRulesFilter): Promise<BrandRuleV1[]>` returning approved design-system rules matching `kind`, `toolId` and `mode` scope across web, CLI, MCP and isolated hook workers. `brand-system` and `brand-rules` recognise the `tool-table` rule kind (`TOOL_TABLE_RULE_KIND`, `toolTableParameters`, `tokenRulesOf`), and `INTENT_PURPOSES` adds `'warn'` (`INTENT_VOCABULARY_VERSION` `3`) for safety notices.
- Sample input flag and design-system logo fallback in slide composition (plan 378 M7, M8, D9a). `buildInputModel` (`inputs.ts`, `tool.schema.json`, `manifest.ts`) supports optional `sample?: boolean` on `text` and `longtext` inputs so runs supplying explicit content start unset sample fields empty while interactive default mounts show sample copy. `composeDesignSlides` and `resolveComposeMaster` resolve `asset.logo.*` tokens automatically when explicit slide logos are omitted.
- Lockup cross joiners and backing plates (plan 391 M9). `solveLockup` supports `divider.kind: 'cross'` square joiners and per-member `plate` padding and radius geometry while preserving clear space and keeping existing `rule` output byte-identical, and `pickPlateGround` selects a permitted backing plate colour when a relation mark's allowed `grounds` exclude the current background.

## 1.404.0

- Lockup containers, guest fields, standing guests and recorded permissions (plan 388 M3, M4 and M5). `design-layout` gains `layout: 'lockup'` beside `'flex'` and `'grid'`, solved via `solveLockup` (`co-brand`, `endorse`, `expanded`, `versus`, `strip`, dividers and `lockup.minimum` findings), and `design-authoring` lowers `$lockup` to a lockup container. `DesignInputV1` and `design-authoring-fields` gain `type: 'guest'` writing `mark`, `name`, `short`, `colour.primary` and `colour.secondary` with `approved` allowlists, bare guest name-on-colour fallback and `guest.contrast` findings below 3 to 1; `standingGuestsFromTokens` reads `asset.guest.<role>` tokens overridable per colourway, and `guestValueFromKit` maps a partner kit into a guest value. `rights-evaluate`, `asset-rights` and `rights-profiles` add rule `recorded-permission-v1` (`recordedPermission`, `RIGHTS_RULES_VERSION` `rights-rules-2026-12-04.1`) covering an owner, a declaration and a non-expired `specific-permission` grant for the lead brand at a caller-supplied `at` date, while lapsed grants raise `licence.use-not-covered`.
- Brand relations, colour grounds and live member switching (plan 391 M5, M7 and M8). New `engine/src/brand-relations.ts` reads `$extensions["com.suse.lolly"].relations` (up to 32 relations, 8 marks each and 200-character lines) with hex and named ground matching (`groundMatchesAllowed`, `relationMarkForGround`, `checkRelationMarkGrounds`) and partner-kit adaptation (`relationFromPartnerKit`, `applyDesignRelation`, `$relation`). `surface-variant`, `communication-rules` and `design-house-rules` extend `logo-surface` with allowed `grounds` colour lists and `required-line` with optional `relation` and `markRequired: true`. `createRuntime` adds `runtime.setMember(id)` for live member selection in tools.
- Asset focus, rendition pixel coverage and select option aliases (plan 387 M9, plan 378 M9). `framing` reads optional `meta.focus` (`{ x, y }` from 0 to 100) via `readAssetFocus` and `framingWithAssetFocus` as starting placement framing when explicit placement coordinates are absent. New `engine/src/asset-rendition.ts` and `design-check` add `requiredPixels`, `selectAssetRendition`, `renditionShortfallNotice` and `checkImageRenditionFindings`, reporting `"needs <N> px, largest file <M>"` without silent enlargement. `inputs`, `document-api`, `preflight` and `token-binding` normalise legacy select option `aliases` through `resolveSelectOptionValue`. HostV1 is unchanged.

## 1.403.0

- New `engine/src/interface-room.ts` (plan 384, plan 379 M7): the app's interface room, worked out and checked without a DOM, a stylesheet or a browser, so the web shell, the CLI, a pack build and Lolly Work share one check. A theme with no stated `color.chrome.page` takes a room from its `color.semantic.surface` at its own hue, lightness clamped so every derived surface stays inside the theme's band and OKLCH chroma capped at `0.02` (`derivedPage`, `readInterfaceRoom`); a surface more than `0.1` outside the band leaves the theme in Lolly's own room. `deriveRoom` derives `raised`, `overlay`, `muted`, `hover` and `edge` from the page. `checkRoom` returns every pair as data (`RoomRow`: `theme`, `ink`, `ground`, `stated`, `measured`, `needed`, `outcome`, `used`) and walks a failing ink or muted ink in OKLCH lightness at its own hue to `4.5:1` (`walkInk`) rather than refusing the room; a surface outside its band or a failing High contrast brand pair refuses the room. `roomRowSentence`, `roomFindings` and `interfaceRoomOf` word findings for stated or refused rooms, and `designBrief` adds `interface.room` when a document's stated room is repaired or refused (valid packs gain no key). HostV1 is unchanged.
## 1.402.0

- One text mode across SVG, PDF, PDF (CMYK), EMF, EPS, DXF and WMF (plan 383 M3). New `textModeFor(format, text, convertPaths)` resolves each format's text mode from one table: SVG outlines by default and keeps `<text>` on `live`, PDF and PDF (CMYK) embed where the face allows and outline on `outline` or `convertPaths: true`, EMF keeps live text by default and outlines on `outline`, and geometry-only formats always outline while reporting a refusal message on `live`. `parseTextSetting` and `_text` now accept both `outline` and `live` and travel from the CLI to the browser tier. Default SVG output changes from `<text>` to outlined paths so readers without the font installed see the intended typeface.
- Words in every PDF (plan 383 M6). Both `designDrawPdf` and the web bridge's `PdfDoc` emit deterministic invisible searchable text (render mode 3 with PDF `ActualText` over a minimal embedded Type 3 font that remains PDF/X-4 safe) behind outlined and pictured runs. `ExportOpts` gains optional `hiddenText` (default on) to opt out, and `TextReportBuilder` gains `setHiddenText`.
- Vector transparency groups in PDF (plan 383 M7). Non-leaf translucent layers and Design groups with standard PDF blend modes paint through isolated PDF transparency groups (`beginGroup` / `endGroup` / `paintGroup`) instead of rasterizing the page.
- PDF structure tree tags (plan 383 M8). New pure `engine/src/pdf-structure.ts` (`planPdfStructure`, `buildDesignPdfStructure`, `pdfMarkedContentOpen`, `pdfMarkedContentClose`) turns `PdfStructureV1` into per-page MCIDs and structure elements (`P`, `Figure` with alt text, and `Artifact`). Both `designDrawPdf` and `PdfDoc` emit `/StructTreeRoot`, `/MarkInfo << /Marked true >>`, `/Lang`, `/ViewerPreferences << /DisplayDocTitle true >>`, `/ParentTree` and `/StructParents` so readback passes `tagged-pdf`, `primary-language`, `title` and `tagged-content`; untagged pages record a clear `untaggedReason` on `ExportTextReport` via `setTagged`.

## 1.401.0

- Members of a brand (plan 391 M1 to M4). New `engine/src/brand-members.ts` reads `$extensions["com.suse.lolly"].members` with field-level JSON-pointer diagnostics on bad fields, bounds (256 members, 8 marks each, 200-character lines) and broken references (`parent`, `replacedBy`, theme selection groups and options, declared communication kinds), while preserving unknown keys. `designBrief` exposes declared members and reports unreadable member records.
- `member` joins `RESERVED` URL parameters and round-trips through `parseUrlState` and `serializeUrlState`. Authored Design documents lower `$member` to `__member`, `createRuntime` applies the member's `selection` while letting an explicit piece choice win per group, and `lolly system members`, `lolly batch` (`member` column) and MCP `lolly_render` (`member`) accept the parameter.
- `?member=auto` (`parseMemberAssetId`, `isMemberAutoId`, `memberAutoId`) resolves to the active member's mark for the ground under a layer (`light`, `dark`, `photo`) and falls back to the brand's own base mark when the member declares none. `{member.label}`, `{member.line}` and `{member.<field>}` resolve in authored Design text layers.
- `checkMemberRules` (wired into `checkDesignHouseRules`, `creationFeedback`, `lolly check` and Before you export) reports three advisory findings: a retired member, a communication kind not listed for the member, and a mismatched colourway or another member's mark. `checkBrandDesign` recognises declared member marks and `?member=auto`. HostV1 is unchanged.

## 1.400.0

- Communication companions, element limits, not-made kinds and issued forms (plan 386 M3 and M5).
  - `DESIGN_HOUSE_RULE_KINDS` adds `companion` and `element-limit`, validated by `companionParameters` and `elementLimitParameters` in `communication-rules.ts` and `brand-system.ts`. `checkDesignHouseRules` checks `companion` against declared named fields (`opts.fields`) and required lines, leaving documents without named fields as `unknown`, and checks `element-limit` for link-like text, phone-like text and QR embeds (`ELEMENT_LIMIT_KINDS`).
  - `communications.ts` adds `communicationById` and `communicationNotMade`, and `communicationIssues` reports `communication.not-made` with the stated `reason` when a declared kind sets `made: false`.
  - `DesignToolDraftV1` and `DesignToolPolicyV1` gain optional `communication`, `issuer`, `fixedTheme` and `fixedOrientation`. `designToolPolicy` locks theme and orientation whenever `issuer` is set, `assertDesignTheme` refuses theme or colourway overrides on fixed-theme and issued forms in `runtime.ts`, and `designExportSize` refuses orientation changes while allowing proportional scaling. HostV1 is unchanged.

## 1.399.0

- Unpack true answers and PSD template mapping (plan 380 M6, M7 and M8). `extractPageText` requires a real raster image (never a vector path) before marking a page as scanned, tracks undecodable font runs (`undecodable`) and states undecodable pages in `joinPageText`. `findVectorArtwork` offers a whole-page vector artwork page as one `logo` mark. `findHiddenText` flags near-black or near-white flat rectangle covers with `redactionLike` so Unpack folds decorative hidden-text notices to one line while keeping redaction alerts open.
- New `engine/src/design-map-psd.ts`: pure Photoshop/layered-raster to Design mapper (`mapPsdToDesign`, `liveDesignNode`, `designNodeFromLayer`, `psdRunsToMarkup`, `strokeFields`, `designPathFromSubpaths`, `psdGroupPathOf`, `psdTextPage`) shared by the web shell and `lolly import template.psd --output=design.json --media=<dir>`. HostV1 is unchanged.

## 1.398.0

- One file, both doors (plan 377). `DesignToolDraftV1` and `DesignToolPolicyV1` carry an optional `responsive` record (`reference`, `minType`, `serves`), so a Design template or saved session carries named fields and responsive rules through `__designTool` and opens cleanly in both Design and Rules. `prepareDesignTemplateValues` and `designDraftFromDocument` lower a template or authoring document into editor-ready rows and a rules draft while preserving `$when` alternates and held unit lengths (`responsiveHeld`).
- `compileDesignTool` compiles a responsive rules tool with `followsCanvasSize: true` and `requires: ['layout']` so the tool takes any size served by `responsive.serves` and stages each size through `prepareResponsiveVariant` and `checkResponsiveVariant`, while non-responsive `.lolly` rules tools stay byte-compatible. `designExportSize` accepts an optional `unit` and checks `policy.responsive.serves` when present. `expandDesignAuthoringDocument` reads fields from `__designTool` when `$fields` is absent, and `stageDesignDocument` reads `__designTool.responsive` when `$responsive` is absent and exempts `bleed` rows from the artboard bounds check. HostV1 is unchanged.

## 1.397.0

- Type styles, inline runs and prices (plan 381). `readTypeStyles` reads W3C DTCG `$type: "typography"` tokens at `type.style.<id>` with `$extensions["com.suse.lolly"]` (`at.width` artboard reference width and `price` rules for `symbol`, `minor` and `separator`), field by field with JSON-pointer diagnostics on bad fields. Declared built-in ids (`title`, `subtitle`, `body`, `caption`, `label`, `quote`, `number`, `attribution`) replace the master tally in `textStylesFromBrief` and `designBrief`, and extra ids such as `price` or `standfirst` are added to the style table with `fontSize` scaled from `at.width`.
- `priceRuns` splits an integer minor-unit amount via `Intl.NumberFormat(...).formatToParts` into one Design text layer string with `xN` (`0.1` to `4`) and `sup`/`sub` runs per locale and currency.
- Design inline attribute runs (`design-text`, `community/design`, `design-text-measure`, `design-draw`, `penpot-file`, PPTX and IDML lowerings) gain `xN` (`0.1` to `4`), `sup` and `sub`, plus `parseDesignRunScale`, `formatDesignRuns`, `formatDesignLine` and `formatDesignText` for round-trip formatting and opt-in `carryRuns` in `designTextOf`.
- Design context and brief surface explicit vendor `$extensions["com.suse.lolly"].name`, colour `cmyk` and `spot` print values, and font `fallbacks` when declared, leaving un-renamed tokens and packs without print values unchanged. HostV1 is unchanged.


## 1.396.0

- Check and proof (plan 377). `designFieldLongestValues` gives each field of a document its longest allowed value: a text field its sample's words repeated to exactly its `max` characters, a number field its `max`. A field with no `max` is listed as unbounded; a picture, a colour or a choice keeps its sample. `designSweepSizes` gives six aspects, evenly by ratio from 9:16 to 3:1, at the smallest and the largest area of the sizes asked (the reference size when none is), leaving out an aspect the template does not serve and enlarging a size whose short side is under `shortSide`. `designProofSheet` lays every staging of a check on one artboard, each page drawn at its own size with an outline, the size and its findings beside it, as an authoring document for the caller to lower and export. `readDesignResponsive` reads a document's `$responsive` record.
- `designFlowSlots` lists the slots a document's `$flow` fills, for `lolly schema`.
- The SDK's `CheckFindingV1` gains the optional `fieldValues` (`samples` or `longest`), set when a check stages each size twice; the report schema carries it. Reports of every existing check are unchanged. HostV1 is unchanged.

## 1.395.0

- A colourway's mark (plan 381). A colourway set may hold `asset.logo.*` aliases to an identity's marks. A `logo-surface` rule's `light`, `dark` and `photo` lists may hold `{asset.logo.*}` references, read in the piece's selection (`logoSurfaceLists`), so each colourway gives its own mark; a reference that resolves to nothing is left out and a literal id reads as before. A rule's `scope.modes` is honoured when the piece's look is known (`designModeOf`, `logoRuleInMode`). A `never` list (`[{ "mark": "{asset.logo.*}", "on": ["{color.*}"] }]`) keeps a mark off a ground of a stated colour and moves the pick to the next mark allowed; `groundUnderDesignLayer` gives the ground's colour and `pickSurfaceVariant` takes it as an optional fourth argument. `documentLogoIds` lists every mark a logo token holds in any set, so a mark placed in one colourway takes the pick of another. The house rule check reads the same lists and offers the next mark when a mark sits on a ground the rule keeps it off. A rule with literal ids, no scope and no `never` gives the picks it gave.
- A colourway's face. Both shells' canvas painters paint the font slots a colourway's own set declares (`colourwayFontSlots`, `canvasFontVars`), in the piece's selection; a design system whose colourways set no font paints no font variable, so its canvases keep their bytes. `CANVAS_FONT_SLOTS` and `canvasFontStack` are the web chrome's table and stack. The document API's callers in the CLI and MCP accept a family any font token declares (`declaredFontFamilies`), with or without a registered file.
- A design system's own mark findings carry `own: true`, and their sentences use the app's apostrophe so the app and the CLI give the same words. The app's brand check measures own marks.

## 1.394.0

- New `engine/src/color-table.ts` (plan 380): `readColorTable` reads the colour table a standards document prints from positioned lines of text and the filled rectangles beside them. A swatch is a name with stated values (`HEX #RRGGBB`, `R n G n B n`, `C n M n Y n K n`, `PMS` or `Pantone` with a code); `hexFrom` says whether the hex was stated, worked out from stated RGB or taken from the rectangle (`drawn`), a stated value winning. The rectangle's print colour rides along as `drawn`, with `agrees` when the two can be compared. The same name with other values on another page is a second row. Caps are named constants, the reader never throws, and a `color-table` fuzz target and a parser register entry cover it.
- The shared PDF handle gains `listSwatches`, and `lolly unpack` writes the swatches into `unpack-report-v1` when the pages read hold a colour table. HostV1 is unchanged.

## 1.393.0

- The PDF interpreter tracks the colour space `cs` and `CS` choose (plan 380). A fill or stroke set in DeviceCMYK, a four-channel ICC space, a Separation or a DeviceN keeps the colour as the document stated it on the node, additively: `fillSource` and `strokeSource` (`PdfPaintSource`: the space, the operands and a spot colourant's name). Text keeps the fill it was set in. The page's `/ColorSpace` resources arrive through the new optional `PdfResources.colorSpaces` (`PdfColorSpace`). The hex every reader paints is unchanged; a Separation still paints as before until the profile conversion step (decision D3).
- `findVectorArtwork` gives each fill its print colour beside it (`fillSources`). `unpack-report-v1` gains an optional `spot` on a paint, and `lolly unpack` writes a fill's `source` when the hex was converted from ink. HostV1 is unchanged.

## 1.392.0

- `findVectorArtwork` gives each cluster a `kind` (`logo`, `table`, `outlined-text`, `panel` or `drawing`), a `score` from 0 to 1, a plain `why` and whether body text runs into the cluster (plan 380). Which clusters are found, their members, boxes, fills and order are unchanged, so Rebrand's PDF source keeps its marks. `ARTWORK_KINDS`, `ARTWORK_LOGO_SCORE` and `ARTWORK_REPEAT_PAGES` name the vocabulary and the two thresholds.
- `settleArtwork` counts the pages a cluster was found on: each further page adds to the score, up to three. A drawing on three pages or more is a logo; a table, outlined text and a panel keep their kind however often they repeat, so a running header stays what it is.
- `cleanMarkNodes` chooses what a lifted mark draws: its members, every shape wholly inside its box and text anchored inside its box. It reports the flat colour under the mark as `ground` without drawing it, counts the text, background shapes and pictures it leaves out, and counts the pictures it keeps. Member opacity is kept. Unpack's marks and `lolly unpack`'s mark files change; `pageToSvg`, Design's PDF import and the docs-shot path are unchanged. HostV1 is unchanged.

## 1.391.0

- What one size of a size set draws moves from the terminal into the engine (plan 377), so the web app's Batch view gives the terminal's answers: `sizeParams` (width, height, unit and dpi as URL-mode strings, 300 dpi when the size states none), `sizeDescription`, `designFramePages` (the frame ids a saved Design session renders as pages, in page order) and `sizeFrame`, which picks the page a size draws or throws a `SizeRefusal` with a `kind` (`fixed-size`, `no-artboard` or `format`). The terminal's messages and exit codes are unchanged. HostV1 is unchanged.

## 1.390.0

- A design system's own mark rules (plan 381). `$extensions["com.suse.lolly"].marks` holds, per logo identity (`default` is `asset.logo.<variant>`, another is `asset.logo.<identity>.<variant>`), a partner kit's three rules (`clearSpace` in mark heights, `minSize` in px and mm, `treatments`) with the kit's bounds, the `forms` that exist (each with the rules it changes) and a `source` (`reference`, `locator`, `wording`). `readMarkRules` reads the record field by field, at most 32 identities and 16 forms an identity; a field it drops is reported with its JSON pointer, in the reading and as `unsupported` in `host.tokens.inspect()`. `source.wording` passes the same scope hints as a description (`leaveOutScopedTokenText`).
- `checkOwnMarks` measures a Design document's own marks with the guest-mark measuring, now shared as `checkMarkSet` (`checkGuestMarks` gives byte-identical reports). A logo is held to its identity's rules and its form's; its slots say whether it is drawn in full colour, one colour or reversed, and a reversed logo is not measured. Sentences say "the design system asks" and "the design system allows" where a kit's say "the kit", and `ownUnmeasuredText` drops "partner". `lolly check` lists the findings in the brand family as `brand.mark.<rule>`; a finding blocks nothing. A design system with no record checks as before.
- The brief's `logos` gains `marks`, `marksNote` and `marksProblems` when the design system states mark rules.
- The token mapping offers scales with `keep: false`, so `--dry-run --json` lists them and nothing changes until a person keeps one. The terminal's "proposed mappings" count is the rows `--map=suggested` would apply.

## 1.389.0

- Declared scales (plan 381). A scale is a brand role with `group: "scale"` whose token resources are its steps in order. `host.tokens.inspect()` gains the optional `scales` (`TokenScale`, `TokenScaleStep`): each scale's id, words and steps, with every step's value in the read's selection. The field is present only when the document declares a scale, so every other inspection keeps its bytes. `readScales`, `nearestScaleStep` (the declared step nearest a colour by ΔEOK, the earlier step on a tie), `declareScales` and `proposeScales` (one scale for each group of two to 64 numbered colours) are new. A token mapping may carry `scales`; `proposeTokenMapping` does not offer them yet.
- A colour's second values. A colour token's vendor extension may carry `source` and up to 16 `alternates`, each with a `value`, a `cmyk` build or a `spot` ink and its own `source` (`readColourAlternates`). Nothing paints an alternate. `checkBrandDesign` reads a layer painted in an opaque alternate as that colour: the finding carries `alternateOf` (the token, the colour's name and the source), its message gives the source, and its fix and suggestion are the token's own value. The check report's evidence gains `token` and `source` for such a finding.
- A scale step or a second value that is left out (an asset step, a repeated step, a step past the 64th, a field that does not read) is reported in the inspection's diagnostics as `unsupported`, at its JSON pointer.
- The host conformance kit smokes `tokens.inspect()` when a host offers it, and checks `colourRoles` and `scales` when present. HostV1 only gains the optional field.

## 1.388.0

- A font row may list `meta.standsInFor`, the families it draws when no font file for them is found anywhere (plan 376). `fontFacesFromAssets` carries the list on each face and refuses a row whose list cannot be read (`standsInFor`). `fontStandIns` and `fontStandIn` choose one stand-in per family: the design system's own rows before a shared asset root's, then families in name order. `fontStandInNotice` gives the one export notice: "Arial is drawn with Example Sans, the stand-in this design system gives.", or, for a face from a shared root, "Arial is drawn with Arimo, a stand-in Lolly supplies." `textReportLines` and `textReportStandInLines` take an optional `StandInFromLolly` answer for that choice.
- The text report records a face drawn by its stand-in, outlined or embedded, with the way it drew and the stand-in as `drawn`. Live text keeps the asked family, since the reader's machine draws those words. `textReportLines` says the notice once for each pair, before the existing lines; `textReportStandInLines` gives the notices alone, for a raster export; `textReportWithStandIns` gives the stand-in in a report whose emitter wrote the asked family as the one that drew. `textReportMissingFiles` is unchanged, so `--strict` refuses a face with no file and accepts a stand-in.
- `checkBrandDesign` takes `fontFiles`, what the host draws each family with, and reports `brand.font.no-file` (a warning) and `brand.font.stand-in` (information) once for each family. `brandCheckFontFamilies` lists the families a document's text layers ask for. Without `fontFiles` the check is unchanged. HostV1 is unchanged.

## 1.387.0

- Page flow (plan 377). A Design grid container takes `$flow`: a cell box and cell templates, the smallest cell (`minCell`, px that scale with a `$responsive` page or held lengths such as `"60mm"`), the items, and `overflow: "pages"`. Staging solves the grid empty at the asked size, and its room inside its padding over the smallest cell gives a page's columns and rows, so one document answers A4 and A3 with different column counts. Items are placed first-fit in reading order with their own `layoutColumnSpan` and `layoutRowSpan`; an item with no room starts a copy of the artboard, laid to the right, whose layers take ids ending `-p2`, `-p3` and on, while each cell keeps the ids of its item's number. Each page is staged on its own, so every staging check holds on every page, and a field drives its layer on every page. A document with no `$responsive` flows at its artboard's own size and leaves stored geometry. The row cap holds over every page.
- `stageDesignDocument` takes `flowItems` in place of a flow's own items, and `designFlowItemsFromTable` reads them from a table whose header lists the slots: an empty cell leaves that slot's layer out, and a column that is not a slot is refused. New exports `hasDesignFlow` and `designFlowItemsFromTable`.
- New Design finding ids `flow.room` (an item, or one cell, has no room on a page at this size) and `flow.overflow` (the items need another page and the flow has no `overflow`), and the authoring note `authoring.flow`. `$flow` joins the design-authoring-v1 row keys and schema. Documents without `$flow` lower and stage as before; HostV1 is unchanged.

## 1.386.0

- Rebrand leaves a colourway's restated roles (`color.colourway.*`) out of a design system's swatches, as it already leaves `color.role.*` and `color.chrome.*` out. A pack with colourways gave three generic inks, and a deck's body text could take the wrong one. The design system fingerprint of such a pack changes.
- Guest-mark checks recognise Design's text-paint and picture-tile fields. A text outline extends the neighbour region by its stroke width; a distant styled layer no longer makes every mark unmeasurable. Tiled marks report their size and clear space as unmeasured because one picture rectangle cannot describe repeated copies. Tiled backgrounds do not claim full coverage. HostV1 is unchanged.

## 1.385.0

- Design drawing operations carry a text layer's gradient fill (`textGrad`, over the text block), its outline (`textStroke`, `textStrokeW`, `textStrokeAlign`: outside under the fill or centred over the fill; gradient words are always outlined outside, except text that arrives a unit at a time, which keeps a centred stroke) and a tiled picture (`fit: tile`, `tileW`, `tileAxis`). The SVG writer draws a gradient on outlined paths and a pattern; the PDF writer clips a shading to the glyphs and places each repeat. The pixel compiler refuses gradient or outlined words (`raster-text-paint`).
- The emoji pass leaves an element marked `data-text-under` alone: a decorative copy of a layer's words, which Design draws under gradient text for its outline.
- The Design inspection reports a text gradient with too many stops. A row that sets none of the fields compiles and draws as before. HostV1 is unchanged.

## 1.384.0

- Design layout no longer turns a member upside down. A fill member of a container that was stored smaller than its padding got a negative size from the solver, which was read back as a half turn that then stayed. Such a member is now held at one pixel until a later pass gives its container room, and a member that never gets room is refused with the new finding `layout.no-room`, which carries the layer id.
- A fill member stored within a thousandth of its space now fills the space exactly. The solver treats so small a resize as none, so a member that fills a responsive artboard could miss the edge by up to a pixel in every thousand and be refused as outside the artboard at A4 or A3. The evaluator solves once more when a fill axis comes back untouched and keeps the first answer wherever the two agree within a hundredth of a pixel, so settled layouts keep their numbers.
- `validateDocument` warns when a Lolly Design layer's opacity is written as a fraction (greater than 0 and less than 1). The stored scale stays 0 to 100. HostV1 is unchanged.

## 1.383.0

- A colour input or a document field bound to a box's or a path's fill now sets `bg`, the row field the fill is drawn from, and takes its default from the authored `bg`. Before, the value went to a `fill` key that nothing draws, so the layer kept its authored colour. A `$field` on the wrong kind of layer is refused with the kinds that property can drive.

## 1.382.0

- Shares colour-role and font proposals between shells. Referenced numbered steps under role words and unannotated Light/Dark groups can be proposed for review.
- Terminal token imports offer an editable mapping through `--dry-run --json`, `--map=<file>` and `--map=suggested`. Fonts can alias the file's family tokens into `font.brand` and `font.display`.
- Mapping is opt-in. Stored source bytes are unchanged by reads; HostV1 and render paths are unchanged.

## 1.381.0

- Font face rows carry the existing redistribution rule's answer. Public builds hold recorded restrictions and unreadable rights back, and carry entirely unrecorded faces with a warning. Hosted systems keep permitted font files and their notices on the device and read other faces online. HostV1 and open-font render bytes are unchanged.

## 1.380.0

- Reads bounded permission grants without private evidence pointers. Adds `assetUse` to check recorded terms at a caller-supplied date, independently of public licences and redistribution. HostV1, rights rules and export bytes are unchanged.

## 1.379.0

- Adds the optional export text report callback and a deterministic face counter. Vector writers report the faces they emitted, including stand-ins, without changing text modes or adding hidden text.
- Adds `designHasTimeline`. A size on a Design document with a timeline is the output's size again, with the composition scaled to fit, as before 1.378.0; artboards are resized only on a document with no timeline.

## 1.378.0

- Fixed Design artboards share the export bar sizing rule with terminal flags and links. Physical stills use the document DPI. Pixel pages that resemble print sizes receive an informational finding. HostV1 and the PDF writers are unchanged.

## 1.377.0

- Adds the unpack-report-v1 schema and SDK types for facts read from PDF, PDF-compatible AI and SVG files by the terminal. HostV1 and render bytes are unchanged.

## 1.376.0

- Token reads accept untyped value leaves in files without $value, flat named lists and documented Tokens Studio type and composite spellings.
- Bounded number and dimension arithmetic resolves on read. Unsupported expressions retain their source text and report the reason. Stored source bytes stay unchanged. HostV1 is unchanged.
- Terminal import and inspection report compatibility; imports without a readable colour are refused before writing.
- `readStoredTokensDoc` reads a stored token document for its spellings only. Reading the store no longer runs the step an import takes, which left flagged text out before the design brief could say where it had left text out. The source bytes are kept as the stored head only when an import changed nothing but spellings.

## 1.375.0

- Responsive Design authoring stages one layout artboard at each requested size. Area scaling, held lengths and fixed portrait, square and landscape alternates reuse the existing layout evaluator.
- Staging reports the size, layer and rule for unsupported sizes, text floors, overflow, held members and minimum dimensions. Ordinary authoring keeps its existing path. HostV1 is unchanged.
- The layout evaluator accepts two states that repeat exactly and differ by less than a thousandth of a pixel as one layout. A nested container solved from inside and again as a member could trade the last bits of a number on every pass, and was refused after 16 passes. A wider swing is still refused, and a layout that settled before keeps its numbers.
- Physical artboards, held lengths, grid tracks and short-side checks use layout pixels at 96 per inch. Type floors compare points at that same scale; export DPI never changes staged geometry.

## 1.374.0

- Lockup clear space separates marks and dividers without adding to the caller's outer padding. Strip placement compares balanced rows and chooses the largest common height, with fewer rows on a tie.
- Strip row spacing can be supplied separately through `gapY`. HostV1 is unchanged.

## 1.373.0

- A pure lockup solver places ordered marks with supplied proportions, relative heights, clear space, gaps and divider dimensions. Rows, stacks and strips scale their geometry together and refuse marks below their stated minimum height.
- Pixel and millimetre minima use caller-supplied measurements. Arrangement kinds choose no colours or relative heights. HostV1 is unchanged.

## 1.372.0

- Token documents can carry ordered size sets. The reader reports invalid entries by path, the design brief lists the sets, and intents expand a requested set against the supplied token document.
- CLI runs and batches export one file per size through the existing canvas size signal. Fixed Design documents select a matching artboard or refuse the size. HostV1 is unchanged.

## 1.371.0

- Communication rules check required lines and permitted marks on pieces with a stated kind. Lines compare normalised text and named field values, with screen and physical minimum sizes. The terminal supplies text measurements for clipping checks.
- Design authoring accepts `$line`, stored on the text layer with its filled recipe fields and retained in share links. Rules inputs cannot expose a required line as a field. Missing lines are errors in `lolly check`, including draft rules; exports remain available.
- HostV1 is unchanged.

## 1.370.0

- New work reads validated tool defaults from the token document, after manifest defaults and before profile bindings and supplied values. Shared canonical inputs apply first, then per-tool inputs; invalid values are refused individually with their paths.
- Saved-session mounts, including .lolly restores, skip these defaults. HostV1 is unchanged.

## 1.369.0

- Design authoring fields bind text, images, colours, sizes, faces, weights and fits through the existing rules inputs. Numeric limits and labelled choices are checked before filling.
- Batch CSV parsing accepts a fixed document or rules tool source, retaining empty field cells for validation. CLI batches validate every row before rendering and record the template digest in receipts. MCP Design verbs accept named fields.
- Image framing still needs an authoring declaration for the existing vector input. No bridge member changed.

## 1.368.0

- Partner kits accept a short name, a one-colour mark, usage text and a brand-page source revision. The asset schema admits `partner-kit` files.
- Brand-page kit import preserves the supplied mark bytes and terms. CLI checks accept several kits. Existing kit attachments and export records are unchanged. HostV1 is unchanged.

## 1.367.0

- Input validation accepts design-system font selects and compares select values as text, with accepted values in each invalid-option finding. Typed CLI input and missing-picture findings warn by default, with an exit 2 refusal before writing under `--strict`.
- Browser-bound block rows carry baked picture bytes. Design inspection reports local image paths and gradients beyond the shared stop limit. Node shells inspect missing assets from the renderer that produced the file.
- No bridge member changed.

## 1.366.0

- Document input validation accepts supplied catalog families on `brandFonts` fields. Brand checks compare every family in array-valued font tokens. HostV1 is unchanged.

## 1.365.0

- Design systems may state up to 64 communication kinds beside their brand system record. The context and design brief list the organisation's own words; no kinds are supplied by Lolly.
- `_comm` carries an opaque kind id on every tool. Sessions retain `__communication`, authored Design documents lower `$communication` to that key, and intents may carry `communication`. Unknown kinds give warnings and remain unchanged.
- Kinds do not alter drawing or export metadata. The `made`, `reason` and `issuer` fields are retained as data; enforcement belongs to later milestones. No HostV1 member changed.

## 1.364.0

- Design authoring documents declare text and image fields with `$fields`, bind a sample layer with `$field`, and join text with `$text`. Lowering returns `DesignInputV1` bindings and text recipes separately from stored values. Optional supplied field values use the rules model's validation and shared property writer; unknown fields, invalid values and conflicting samples are refused with the field path.
- The Design rules draft builder now lives in the engine. The web shell re-exports the same functions. Existing rules tools keep their sizing behavior, and documents without fields keep their lowering behavior.
- The CLI accepts `--field.<id>=value` and `--fields=row.json` with `run design --document`. `lolly schema design.json` prints the declared field schema. No bridge member changed.

## 1.363.0

- `fontFacesFromAssets` reads catalog font rows into a sorted face table and reports refused rows. `selectFontFaces` chooses release, active system, pack, then platform faces, with user overrides excluded for a locked system. Both rules are pure. No bridge method changed.

## 1.362.0

- `brandSystemReading(value)` reports an absent, readable or unreadable brand record. An unreadable record is refused whole, with field pointers, supplied values and accepted enum values or reference ids. The nullable `readBrandSystem` and `brandSystemOf` signatures stay unchanged.
- A design brief adds `brandRecord` only for an unreadable record, with its problems and the sections not applied. Valid packs keep their brief shape and rendering behaviour. `lolly check`, catalog validation and brand ingest fail on unreadable records; the Usage room shows the same field messages through its existing error area.
- No method of the bridge changed.

## 1.361.0

- A Design still drawn from the drawing operations shows the timed rows the browser shows at the still's instant. `compileDesignDraw` leaves out a row on the sequence lane, or with a start, that the sequence clock does not show at `at` (seconds, the new `DesignDrawCompileOpts.at`), read the way the browser reads the times: a half-open span from the played start, set-aside clips closed up, an open-ended row running to the end of the whole document's sequence (`timeline`), whose length counts only the rows on the stage. Before, every row was drawn, so the resvg and lolly-render routes drew the video template's `cta` line at 0 s, where the browser shows none.
- With no `at` the instant is 0, the moment a still is taken at when its export names none. `at: null` draws every row at rest, as before: a page export of a whole deck shows everything on each artboard, and the web shell passes `null` while every row of the live page stands as authored, and hands the page to the walker while its own clock hides a row or holds one part way through a move.
- Two findings: `timed-transition`, a row the clock shows part way through its enter or exit, text arriving a unit at a time, or an outgoing clip a crossfade keeps on screen past its cut, since the drawing holds only the authored pose (where the count of text units needs the laid-out text, the longest it could be is used); and `timed-frame`, a sequenced frame off its own span at the instant.
- `designRowInstants(timeline, atSeconds)` returns each row's place at the instant (`shown`, `off`, `moving`). `designPageDrawing`, `designPageSvg` and `designPagesPdf` take `at` and pass the document's rows as the timeline.
- The preview reading (`semantics: 'preview'`) is unchanged. No method of the bridge changed. Additive.

## 1.360.0

- `host.pdf.stamp` takes an optional `classic: true` (`PdfStampOpts`). The stamped PDF is then saved with a classic cross-reference table and no object streams, the form `host.c2pa.sign` can attach a Content Credential to. Pages' Sign and the older Sign tool pass it only when the credential is on, so a signed PDF with a credential downloads in one step.
- Without the option `stamp` saves exactly as before, and `host.c2pa.sign` is unchanged for every caller: a PDF whose cross-reference is a stream is still refused there.
- A host that predates the option ignores it and saves the compact form. Sign then says the credential could not be added, as it did before.
- No method of the bridge changed. Additive.

## 1.359.0

- A 3D Studio camera leg can follow the design system's motion tokens. `cameraEase` takes five more values beside `smooth`, `flow` and `linear`: `standard`, `emphasised` and `exit` ease each leg on `motion.curve.<name>`, and `gentle` and `bouncy` on `motion.spring.<name>`. `studioCameraPose` evaluates them through `kfEaseAt`, the evaluator Sequence keyframes use, so a shell that has installed the system's tokens with `setKfEaseTokens` plays the live value and any other host plays the fixed value in `STUDIO_SYSTEM_EASES` (the Lolly Demo curves and springs). A spring runs in real time over the leg's own length, so on a long leg the camera arrives early and holds the key; every value is held inside the range a saved key takes, because a spring passes its key before it settles. `STUDIO_CAMERA_EASES` lists the eight values and `StudioSceneV1.cameraMotion.ease` admits them.
- `smooth`, `flow` and `linear` evaluate exactly as before, so a recipe that does not ask for a new value draws the same frames.

## 1.358.0

- Input notices: a hook can put a message under an input. A hook result may carry the reserved key `inputNotices`, `{ [inputId]: { tone: 'info' | 'warning' | 'error', text } | null }`. A result that carries the key replaces the whole set (`{}` clears every notice) and a result without the key leaves the set as it was, the rule an omitted extra already follows. The key is read from every patch the runtime merges, so a late `onInit` or `onInput` result, a `report()` and a Worker-run hook all carry notices under the rules their patches already follow; the hook-worker protocol is unchanged because the patch crosses whole.
- `runtime.getNotices()` returns the set in force, keyed by input id, and every `subscribe` emission carries the same object as `state.notices`. The object keeps its identity until the set changes, so a shell can skip work on an equal set. Notices live apart from input values and extras: they never reach the template, `serializeUrlState`, the values a session saves, an export or a credential.
- `inputs.ts` gains the pure `readInputNotices(raw, inputIds)` and `sameInputNotices(a, b)`. Text is plain text: control characters become spaces, the ends are trimmed and the rest is cut to `INPUT_NOTICE_TEXT_MAX` (240). An entry for an id the tool does not declare, or one that is not `{ tone, text }` with a known tone and some text, is left out and logged once per id.
- The SDK (`@lolly-tools/core` 1.9.0) exports `INPUT_NOTICES_KEY`, `INPUT_NOTICE_TONES`, `INPUT_NOTICE_TEXT_MAX` and the types `InputNotice`, `InputNotices` and `InputNoticeTone`; the engine re-exports them with `InputNoticeMap`.
- `loadTool` refuses a manifest that declares an input with the id `inputNotices`. No tool in the tree does.
- A tool that relies on the key needs `engineVersion` `>=1.358.0`. On an older engine the key is an ordinary extra: nothing is shown and nothing breaks.
- No method of the bridge changed. Additive.

## 1.357.0

- A glTF model in 3D Studio can play one of its baked animation clips. `buildStudioScene` reads two new values, `playClip` and `clipIndex` (the ids the older `3d` tool used), and writes `clip: { index }` onto every `glb` source in the recipe, the lone subject and each model in an arrangement. `StudioSourceV1.clip` is optional: a recipe that does not ask for a clip carries no such key and builds exactly as before, so a link or a session saved before this release draws the pose the file was imported in. `StudioSourceInfo` gains the optional `clips` (each clip's name and length) and `playing` (the index in use), and the SDK exports `StudioClipInfo`.
- `studioClipSeconds(scene, time, clipSeconds, length)` is where a clip `length` seconds long stands at loop time `time`. The clip runs at its own speed from the start of the export and repeats at its own length: the seconds elapsed (`time` times the clip being exported, or the loop seconds when no length is given) wrapped into 0 up to but not including `length`. It reads the export clock and the recipe and nothing else, so the same frame is the same pose on every run. `studioClipSampleTimes(length, steps)` lists the fixed moments a shell measures a clip's bounds at (`STUDIO_CLIP_BOUND_STEPS`, 24 steps, 25 samples), so the size and floor contact of an animated model never depend on which frame was drawn first. `studioWantsClip(scene)` says whether a recipe asks for a clip, and `STUDIO_CLIP_INDEX_MAX` is the highest number it may ask for; a shell wraps the number round the clips a file holds. `studioAnimated` is unchanged: whether a file holds a clip is known only once the shell has loaded the file.
- No method of the bridge changed. Additive.

## 1.356.0

- `render.when` lets a tool's render settings follow one input's value: `{ "input": "mode", "value": "scan", "set": { "export": false, "webPreview": true, "actions": [] } }`. While the input holds the value (or one of a list of values) the keys under `set` replace the same keys of the `render` block, and at any other value the block is used as written. One block keyed on one input; the condition is read by `matchesShowIf`, the evaluator `showIf` uses. The keys `set` may hold are `export`, `webPreview`, `actions`, and the live camera keys `live`, `liveFacing` and `liveCameraWhen`. `render-when.ts` (new) holds `resolveRender(render, values)`, `renderWhenMatches` and `RENDER_WHEN_KEYS`, and a runtime answers the block in effect through the new `getRender()`, which returns the same object until the answer changes. The tool schema admits the form and refuses any other key under `set`. A manifest without `when` loads and behaves as before, and `getRender()` then returns `manifest.render` itself. A tool that uses the form needs `engineVersion` `>=1.356.0`.
- `render.live` (new, default on) set to `false` mounts no live camera controls for a tool that has an `onFrame` hook. A tool whose hook serves one mode declares `live: false` and turns the controls on for that mode under `when.set`.
- No method of the bridge changed. Additive. 1.355.0 is left for an open pull request (3D Studio's Orbit move and `.gltf`), so the two numbers may need reconciling when both merge.

## 1.355.0

- 3D Studio gains a camera move, `orbit`: one whole turn of the camera about the target, from the live view and back to the same view, with the elevation, the distance, the lens and the target held. It is the camera move the older `3d` tool opens on. `STUDIO_CAMERA_PRESETS` and `STUDIO_CAMERA_MOTIONS` list it last, `StudioSceneV1.cameraMotion.kind` admits it, and `studioCameraPreset('orbit', view)` returns two keys 360 degrees apart, the angle rising. Like every move it is key data, so `studioCameraPose` draws it with the evaluator that draws authored keys, `cameraEase` and `cameraLoop` apply as they do to the other moves, and Convert to keys hands over the same two rows. Sampled at `i / frames` no frame of a clip repeats the first, and the frame after the last is the first again. `cameraAmount` leaves an orbit unchanged. The path is a function of time and the inputs alone. A recipe that does not ask for `orbit` builds exactly as before.
- `buildStudioScene` takes `gltf` as a `modelFormat`, and detects it from an asset's `format` or a `.gltf` name when the format is `auto`. A `.gltf` and a `.glb` are one model format in two containers, so the recipe keeps the one source kind, `glb`, and the shell reads which container it was handed from the bytes. The web shell reads a `.gltf` only when every buffer and image is embedded in the file; that rule lives in `shells/web/src/lib/gltf-container.ts`, not in the engine.

## 1.354.0

- `verify-findings.ts` (new) turns a file check into six findings in one fixed order: credential, made with, AI, licence, personal data and hidden content. `verifyFindings(input)` takes a C2PA report, the file's metadata and what a shell read on the device (the Imprint, a SEAL result, third-party marks, the text analysis) and always returns all six, so a slot with nothing found says so. Each finding carries a state code, a tone, the strength of its evidence (`signed`, `unverified`, `stated`, `hint`, `estimated`), English wording with placeholders and its evidence rows. `verifySoftware` and `verifyRights` list every product, device, signer and rights statement a file names, each with the strength of the evidence that named it; a known licence named twice folds into one entry and two different known licences are reported as disagreeing. `verifyHashFailed` and `fillFindingText` are exported with them. The input is structural, so a shell's own mirror of the report fits. No method of the bridge changed. Additive.

## 1.353.0

- `createHookBudget(ms, onExpire)` is the execution budget both worker executors now give an isolated hook. It counts only while the hook's own code can be running: the time a `host.*` call takes to answer is the owner's work and is not charged. Before this, the web Worker and the Node thread were ended when a hook's first host call took longer than the hook's budget, so a tool with `isolate: true` that asks the host for slow work never received its result. Audiogram was the visible case: analysing a tune takes longer than `onInit`'s five seconds, the worker was ended, and no style drew, MilkDrop included. A hook that runs past its budget without waiting on the host still loses its worker. Additive.

## 1.352.0

- The `{{markdown}}` helper reads a GFM table: a row of pipes over a `| --- |` delimiter row becomes `<table class="md-table">` with a `<thead>` and a `<tbody>`, and a column the delimiter row aligns takes `md-align-left`, `md-align-center` or `md-align-right` on its cells. The look is the tool's stylesheet's, as with `md-index` and the arrow classes. Cells go through the same inline pass as other text, so a cell is escaped and may hold bold, italic, links and images; `\|` is a pipe inside a cell; a short row is padded and a long one cut. Text with no such table gives the same output as before, byte for byte: a line of pipes with no delimiter row under it, or a delimiter row with a different number of cells, stays a paragraph (lolly-tools/lolly#275).

## 1.351.0

- The saved-session record moves to format 5 (`SESSION_FORMAT_VERSION` and `SESSION_READER_VERSION` 5, plan 373): a record may carry an optional `preview` reference, `{ key, type, width, height }` with the `route` that drew the picture and optionally its `recipe` and `bytes`, in place of the `thumb` data URL. The picture bytes live once in the shell's preview store, keyed by the first 16 bytes of their SHA-256, so a list of sessions reads no picture. `thumb` stays in the layout as a legacy field. Additive like formats 2 to 4: the data a record holds is untouched, a format 4 reader reads a format 5 record as-is and logs it as newer, and a format 5 reader reads `thumb` where a record has no `preview`. `sessionPreviewRef(record)` (new, `session-record.ts`, not on the barrel) reads the reference totally, in the manner of `sessionEmojiStamp`: the key must be 32 lower-case hex characters, the type one of the picture types and the sizes whole numbers in range, or it reads as absent.
- `session-preview.ts` (new, not on the barrel) holds the pure pieces every shell shares: `PREVIEW_TYPES` (SVG, WebP and PNG, plus JPEG, GIF and AVIF kept only as received bytes), `PREVIEW_ROUTES` (`export-svg`, `export-raster`, `baked`, `operations-svg`, `tool-svg`, `received`, `legacy`, `stand-in`), `PREVIEW_MAX_BYTES` (256 KiB), `PREVIEW_TILE` (720 by 560), `readPreviewRef`, `previewContentKey`, `previewRefFor`, `pictureMatchesType`, `pictureSize` (header reads for PNG, WebP, JPEG, GIF, AVIF and an SVG root, no decoder), `previewFileExt`, `decodePictureDataUrl` and `pictureDataUrl`, which rebuilds the exact data URL a thumbnail writer produced before (percent-encoded SVG, base64 raster), so a `.lolly`, a backup, device sync and beam keep their bytes. No method of the bridge changed.
- Picture links (also `session-preview.ts`): `sessionWork(data)` is a session's document without its name or file name, and `sessionWorkKey(data)` its SHA-256 key; `previewLinkName`, `readPreviewLinks`, `readPreviewLink(text, slot)` and `withPreviewLink` read and write the small `w-<work>.ref` file a shell keeps beside its picture files, one entry per session; `mayHaveLostPicture(record)` says whether a record with no picture was written by a build before format 5. A record that the 1.2.1 CLI or TUI saved again, dropping `preview`, finds its picture again through the link.

## 1.350.0

- The official C2PA trust list in `c2pa-trust.ts` is refreshed from c2pa-org/conformance-public at commit `285d98e4b575198180c1d6404a7ee1a317e04911` (list issued 2026-11-20). Six certificates are added: Samsung C2PA Root CA G1, Castlabs C2PA ECC P-384 Root CA, RealReel C2PA Root CA, Aretiico C2PA Issuing CA G1, and a reissued Verimago Root CA and Verimago Claim Signing Issuing CA beside the earlier pair. None is removed. The frozen CAI list and the Google root are unchanged. `c2paTrustAnchors()` returns 60 anchors where it returned 54.
- Held back (2026-11-21, the maintainer's decision): NETLOCK ECC C2PA Root CA G2 and NETLOCK ECC C2PA Claim Signing G2 CA 1. The official PEM lists them, but the official `C2PA-TRUST-LIST.json` gives both an empty `ServiceStatus` and `StatusStartingTime`, where its schema allows only the trusted or untrusted URI, so the list states no status for them. They come in once the list says trusted; `tests/c2pa-trust.test.ts` pins both directions.
- Behaviour change for verification only: a credential whose chain reaches one of the six new certificates now reads as trusted in `verifyC2pa`, `lolly validate`, the TUI, MCP `lolly_verify` and the web Verify view, where it read as valid but untrusted. No exported bytes change.

## 1.349.0

- A vector picture on a Design page is placed by its own size, unrounded, as the browser places one. `svgIntrinsicSize(bytes)` (new, `penpot-file.ts`, not on the barrel) reads an SVG root the way an `<img>` reads one: an absolute width and height first (px, pt, pc, in, cm, mm, and em or rem at 16 px), then one of them with the viewBox's aspect for the other, then the viewBox alone, with `natural` false. A percentage is no size of its own. `designPageDrawing` reads a picture's size through this rule, so the SVG, the PDF and the resvg PNG drawn from the operations place a contained 44.725 by 19.706 logo 204 px wide in a 90 px tall box, as the browser does, where the rounded 45 by 20 placed the logo 202 px wide.
- `imageDimensions` still returns whole pixels, for the callers that store a pixel size (Penpot media, a file's details), and now reads an SVG by the same rule: a root with one absolute side and a viewBox takes the other side from the viewBox's aspect, where it used to take the viewBox's own other side, and a percentage no longer counts as a share of the viewBox. Raster headers are read as before. The deck writer's `deckSvgIntrinsicSize` (node-shell) now calls the engine rule, which adds em and rem sizes there.
- Gradient stops in the operations SVG (`designDrawSvg`) are written to four places, offset and opacity, where they were written to two. The browser draws the CSS that `gradientSpecToCss` writes, whose stops are kept to a hundredth of a percent and whose alphas are eight-bit hex, so an OKLab ramp's baked stop at 12.5% was written at 13%. The PDF writer already wrote four places.
- A radial gradient's radius is CSS's `ellipse farthest-corner`, the square root of one half of the box, in both writers: `r="0.7071068"` in the SVG and `0.7071` in the PDF shading, where both wrote 0.71. The GPU raster path already drew the exact radius.
- Exported bytes move: every operations SVG or PDF with a gradient, and every one that places an SVG picture whose size has a fraction or which gives one side and a viewBox. A gradient's id in the SVG hashes its definition, so the ids move with the stops.

## 1.348.0

- A `select` input can declare `display: "picker"` (chrome only): the web sidebar draws one button showing the current option, and pressing it opens a panel of option tiles grouped under headings, a bottom sheet on a phone. Two optional option fields go with it. `options[].glyph` is SVG path data for a 24 by 24 box, drawn as an outline, at most 900 characters of path commands and numbers, so a tool brings its own pictures and the shell's icon registry does not grow. `options[].group` is a short heading; options that share one are drawn together in manifest order, groups in order of first appearance. Declared in both schema copies, the SDK's `SelectOption` and `InputSpec`, and the engine's input types. The engine, the CLI, the TUI and MCP carry the fields and keep a plain select.
- A tool's translation sidecar may translate a group heading as `inputs.<id>.groups.<heading>`, keyed by the manifest's own heading. `applyManifestI18n` matches the manifest's words read before the overlay, so a second application changes nothing, and English falls back to the manifest string. `validate:catalog` reports a key whose heading no option carries.

## 1.347.0

- The credit line Lolly's music asks for is now "Music made with Lolly (https://lolly.tools), CC BY 4.0" (Andy, 2026-11-15). `TUNE_CREDIT` in `tune-provenance.ts` holds the whole line and is the one constant every credit reads: the XMP `photoshop:Credit` and the credential's `photoshop:Credit` (`tagTuneFile`, `signTuneFile`), the licence sentence `TUNE_LICENCE_STATEMENT` ("… Credit: Music made with Lolly (https://lolly.tools), CC BY 4.0."), a saved tune's `attribution` in the web shell, and the docs' genre pages. `TUNE_CREDIT_LINE` is gone, since the line is now `TUNE_CREDIT` itself. The party to credit (`TUNE_ATTRIBUTION_NAME`, "Lolly") and the licence's address are unchanged.

## 1.346.0

- The music generator's files state the licence the music comes under, Creative Commons Attribution 4.0 International (CC BY 4.0), and the credit it asks for, "Music made with Lolly" (Andy, 2026-11-15). `tune-provenance.ts` gains `TUNE_LICENCE` (`CC-BY-4.0`, its name, short name and terms page), `TUNE_CREDIT`, `TUNE_CREDIT_URL`, `TUNE_CREDIT_LINE`, `TUNE_ATTRIBUTION_NAME` (`Lolly`) and `TUNE_LICENCE_STATEMENT`, the sentence each file carries: "Licensed under Creative Commons Attribution 4.0 International (CC BY 4.0), https://creativecommons.org/licenses/by/4.0/. Credit: Music made with Lolly (https://lolly.tools)."
- `tagTuneFile` writes that sentence as the copyright field (a WAV's LIST/INFO `ICOP`, an M4A's iTunes `cprt`) and adds an XMP packet (`tuneLicenceXmp`: `xmpRights:UsageTerms`, `xmpRights:WebStatement`, `cc:license`, `cc:attributionName`, `cc:attributionURL`, `photoshop:Credit`, and nothing else) in a WAV's `_PMX` chunk or an M4A's top-level XMP `uuid` box. `signTuneFile` puts the sentence in the credential's `cawg.metadata` as `dc:rights`, beside the same terms page, party and credit line. The created step is unchanged: algorithmic media, never a trained-model type. The tags go in before the credential, so its hash covers them.
- `EmbedOptions.licence` and `buildC2paManifest`'s `licence` (new `C2paLicenceInput`: `url`, and optional `attributionName`, `attributionUrl`, `credit`) write those machine-readable terms into the same `cawg.metadata` assertion as `dc:rights`, under the XMP prefixes `xmpRights`, `cc` and `photoshop`. Each URL must be a public http(s) address and each text is bounded. A manifest with no licence keeps its exact bytes.
- The verifier reads them back: `C2paReport.licence` (new `C2paLicenceTerms`: `url` from `cc:license` or `xmpRights:WebStatement`, `usageTerms`, `attributionName`, `attributionUrl`, `credit` from `photoshop:Credit`), through the exported `readLicenceTerms`, which keeps an address only as a plain http(s) URL, text or `@id`.
- Writers: `embedWavXmp(wav, xmp)` (`riff-meta.ts`) writes or replaces a `_PMX` chunk; `embedMp4Xmp(bytes, xmp)` (`video-meta.ts`, with `XMP_UUID`) appends the XMP box last, replacing one that is already last; `VideoProvenanceTags.copyright` writes the `cprt` item, and the video export, which does not set it, writes the same bytes as before; `withoutMp4Udta(bytes)` is the exact inverse of `embedMp4Meta`, offsets included, so a tagged file can be tagged again. None of these is on the barrel.
- `extractFileMetadata` reads a WAV's `_PMX` XMP packet, and the XMP reader lists `cc:attributionName` as "Attribution name". `stripAudioMetadata` already removes every one of these fields; its tests now strip a signed tune file of each kind.

## 1.345.0

- The metadata stripper takes audio. `stripAudioMetadata(bytes, format)` (new `strip-audio.ts`) removes tags, Content Credentials and other hidden data from M4A/MP4 (`'mp4'`), WAV, MP3, FLAC and Ogg Opus (`'ogg'`) files, and the audio payload stays byte-identical: `mdat` sample data, PCM, MPEG frames, FLAC frames and Opus pages. `inspectAudioMetadata` lists what a strip removes, with values; `audioMetadataResidual` is the verify-after-strip check; `sniffAudioFormat` reads the container from its bytes; `AUDIO_STRIP_FORMATS` lists the five ids.
- What goes, per format. M4A/MP4: every C2PA and XMP `uuid` box at the top level, top-level `meta`, `udta` and `jumb` boxes, and the `udta` and `meta` boxes of the movie and its tracks (iTunes `ilst` items, QuickTime keys, chapters, location); handler names are emptied and the `mvhd`/`tkhd`/`mdhd` creation and modification times set to zero. When anything before the media shrinks, every `stco`/`co64` chunk offset, `tfhd` base data offset and `tfra` fragment offset moves with it. WAV: LIST/INFO, LIST/adtl, LIST/exif, `id3 `, `bext`, `iXML`, `axml`, `cart`, `DISP`, `umid`, `_PMX` (XMP) and `C2PA` chunks and an ID3 tag after the RIFF form; the RIFF size is rewritten and pad bytes kept. MP3: ID3v2 tags in front (the C2PA GEOB frame lives in one) and ID3v1, Enhanced TAG, APE, Lyrics3 and appended ID3v2 tags behind; every MPEG frame stays, a Xing/LAME header frame included, and the inspection lists that frame under `kept`. FLAC: every metadata block but STREAMINFO and SEEKTABLE (Lolly's C2PA APPLICATION block included) and ID3 tags around the stream. Ogg Opus: the OpusTags vendor string and comments, when the comment header fills one page. Padding is kept while it holds only zero bytes.
- It fails closed, like the image stripper: structure it cannot walk throws a plain-language Error, a file with nothing to remove comes back as the same array, and each clean copy is planned again and compared before it is returned, so a copy that still holds removable data, no longer parses or changed its audio bytes throws. Not supported yet, each refused by name: RF64/BW64, Ogg Vorbis and Ogg FLAC, Opus comments across several pages, and metadata between the fragments of a fragmented MP4.
- `stripMetadata` and `hasResidualMetadata` accept the five audio ids (`StripFormat` widens), and `isStrippableFormat` is true for MP4, WAV, MP3, FLAC and OGG, so Verify offers a cleaned copy of a WAV or MP4 and `lolly inspect` reports what a strip would remove from one. Strip Hidden Data 1.5.0 runs the same module, compiled into its hook by `scripts/build-strip-audio.ts`.

## 1.344.0

- A design system's colourways now drive the icon colours and photo washes it offers, in place of hand-written catalog palettes. `colourwayIconThemes(doc)` gives one two-colour icon pairing per colourway, and `colourwayPhotoTreatments(doc)` one gradient map (a three-stop duotone), canonical first and named as the colourway is. A system with no colourways offers none. Both read the colourway's leads, partner, text and surface (`colourwayInks`). When the deeper lead holds as an outline on the surface (4.5:1) and stands apart from the lighter one (2:1), the lighter lead is the accent and the deeper one the base; otherwise the more vivid lead is the accent and the text colour the base. The photo map runs from the deeper lead, or the text colour when that lead is not dark, through the vivid lead (its partner when the vivid lead is the shadow) to a pale tint on the surface. The tint is mixed in whole 8-bit steps, so every host gives the same bytes. The canonical colourways reproduce the colours the Lolly Demo and SUSE icons carry.
- Each colourway also has a pairing for a dark ground or a photograph, `<id>--on-dark` (`ON_DARK_SUFFIX`): the dark look's lead as the outline, with the colourway's partner or text colour as the accent. `colourwaySurfaceIconThemes(doc, first)` lists both pairings with their `surfaces`, the named colourway first, and an icon written as `?theme=auto` now takes the piece's own colourway (`activeColourwayOf` reads it from the render selection) in the pairing for the ground under it.
- Ids are `colourway-<option>` (`COLOURWAY_LOOK_PREFIX`, `isColourwayLookId`); a slug never holds two hyphens together, so the dark suffix cannot meet one. The shipped packs no longer carry `icon-themes` or `photo-treatments` palettes, and `scripts/ingest-brand.ts` writes none. Hosts still resolve the ids of a palette an older catalog ships, after the colourway looks, and `withColourwayLooks(catalog, doc)` puts the colourway looks in front of such a catalog's own for `brandCheckCatalog` and `guestRecolourFrom`.
- The design brief lists the colourway pairings, dark ones included, then any palette's own (`themesFrom`/`treatmentsFrom` read `derived` when only colourways supply them).

## 1.343.0

- The partner record gains the piece's attached kit (Lolly Work plan 82, M8, L-M8-5). `ExportPartner.kit` (SDK 1.8.0) holds the kit asset's catalog id and attached revision, only beside a valid company. The web shell sets the record at mount and follows Attach and Detach, with a kit recorded only when its company id matches the workspace partner company.
- The credential's `environment` gains exactly `partnerKit` and `partnerKitRevision` (text), and XMP and SVG metadata gain `lolly:PartnerKit` and `lolly:PartnerKitRevision`. `readDesignRecord` reads them back into `partner.kit`. The PDF keywords and description stay unchanged. No kit colours, rules or bytes are written.
- The export card's partner part appends ", kit revision 2", and Verify's Partner fact ends with "details revision 3, kit revision 2". The record's existing switch leaves the kit out with the partner. A piece with no attachment or with another company's kit records no kit.

## 1.342.0

- The template approval record (`tools.lolly.approval`, `covers: 'template'`, 1.336.0) takes a template id whose segment after the first starts with `-` or `_`. Lolly Work mints a published template's id from random base64url (`inst/<11 characters>`), so about one id in thirty-two starts that way, and the writer and reader refused it: a variant render of such a template was signed without its approval record. `APPROVAL_TEMPLATE_ID` now allows `[A-Za-z0-9_-]` from the first character of each later segment. There are still no spaces, dots or free text, so a template's name cannot take the id's place. The record's shape and fields are unchanged.

## 1.341.0

- Renditions record their picture as the parent (`renditionOf`). A tool manifest may name one top-level `asset` input as the picture its output is a rendition of, with the action it performs: `"renditionOf": { "input": "image", "action": "c2pa.color_adjustments" }`. The actions are `c2pa.color_adjustments`, `c2pa.filtered`, `c2pa.converted`, `c2pa.resized`, `c2pa.cropped` and `c2pa.edited` (`RENDITION_ACTIONS`, in the new dependency-free SDK subpath `@lolly-tools/core/rendition-v1`, also re-exported from the SDK root). Schema, SDK type and SDK mirror are updated together; `renditionOfErrors` (same subpath) refuses an `input` that is not a declared top-level asset input, in `validateTool`, the engine's `validateManifest` (so `loadTool`) and `validate:catalog`.
- When that input's picture carries Content Credentials of its own, the runtime hands it to the host as the export's one `parentOf` ingredient (every other picture stays `componentOf`) and sets the new `ExportOpts.c2paRendition` (SDK, optional) to `{ action }`. A user or library asset's credential comes from `host.assets.credential`, as before; a `data:` picture's is read from its bytes. A picture with no credential changes nothing: no ingredient, no `c2paRendition`, the created step stays.
- `exportActionSteps` takes `rendition: { action }`: that action, described in words (`Adjusted the colours`, `Applied a filter`, ...), takes the place of the created step, after the `c2pa.opened` step the embedder writes for the parent. It keeps no digitalCreation claim; a composite or AI source type the created step would have declared still travels on it. Pass it only with the parent: the web shell checks for a `parentOf` ingredient first.
- `renditionFromSteps` reads that step back, and `placedPicturesOf` returns it as `rendition` when the record holds a `parentOf` ingredient, so a shell that replaces a credential with its own (`buildExportC2paOpts`, the CLI with an identity, the MCP server) still opens the parent and names what was done to it. Darkroom 2.6.0, Filter 1.7.0 and Asset Export 1.2.0 declare it.

## 1.340.0

- `host.pdf.stamp` takes vector marks: `PdfStampOpts.paths` (SDK, optional, new `PdfStampPath`: `page`, `x`, `y`, `d`, `color`). `d` is SVG path data read y-down from the mark's origin at `x`, `y` in top-left PDF points, one unit a point, which is what `host.text.toPath` returns for a run shaped at that size, so a tool can stamp words in the design system's face as outlines where `texts` sets them in a standard PDF face. The shared stamp (`packages/node-shell/src/pdf.ts`, web and CLI) parses each path itself (`parseStampPath`: M, L, H, V, C, Q and Z, finite numbers rounded to a ten-thousandth of a point, whole argument groups, at most 20,000 commands; a quadratic becomes the cubic with the same shape) and refuses anything else with "a stamped path must be SVG path data". A host that predates `paths` ignores them, and its `stamps` count comes back short, so a tool can stamp `texts` instead. Sign 1.1.0 uses it for "Add today's date".

## 1.339.0

- `preflight.ts`: for the CMYK TIFF (`cmyk-tiff`) and EPS (CMYK) (`eps-cmyk`), `plates.palette-unresolved` no longer says "plate count is unavailable", because those formats have the 4 process plates whatever the palette holds (`plates.process` counts them, 1.332.0). It now says what an unresolved palette leaves unchecked there: "No brand palette resolved, so the brand colours cannot be checked for ink limits or rich black. The plate count is still known: this format has only the 4 process plates." The finding's id, `needs` and evidence do not change, and `pdf-cmyk` keeps its message, since its named plates come from the palette.

## 1.338.0

- New reserved URL param `_kit` (Lolly Work plan 82, M8): the partner kit a piece carries as a guest, `<id>@<revision>`, the kit asset's catalog id and the asset version attached. `parseUrlState` reads it into `partnerKit` (`PartnerKitAttachmentV1 | null`) and `serializeUrlState` writes it from `partnerKit`, so the attachment travels in a share link, as `emoji` does; the link never carries the kit's bytes. An id outside the kit grammar or a revision that is not a whole number from 1 reads as absent and writes nothing.
- `readPartnerKitAttachment(value)`, `parsePartnerKitParam(raw)` and `formatPartnerKitParam(attachment)` (url-mode.ts, in the barrel) read and write the attachment for a link and for a saved session's `__partnerKit`.
- The web shell's session snapshot saves an attachment it is given as `__partnerKit`, and a template drops the key, so a partner's new work takes its own company's kit. Nothing gives an attachment yet, so saved documents keep their bytes.

## 1.337.0

- Guest-mark checks (Lolly Work plan 82, M8). New module `partner-kit-check.ts`, in the barrel: `checkGuestMarks(boxes, kit, measure)` measures a Design document's partner marks, the image layers whose asset is one of the kit's logos by id, against the kit's rules, as the Design renderer draws them: boxes on whole pixels and at least one pixel each way; the mark's picture placed by the draw compiler (`compileDesignRow`, `pictureRect`), with its fit, framing, border, turn and mirror; layers painted in Design's stack order (a group at its stack slot, an artboard beneath what is drawn on it; `z` is depth, not stacking); opacity 0 to 100, reaching a layer through its groups and artboard; a timed layer on screen from its played start for its duration, and a timed clip set aside not played. Minimum size: the mark's drawn height in export pixels and, on a document in a physical unit, in millimetres. Clear space: any painted layer overlapping the mark inflated by the kit's mark-height value, except a layer beneath whose outline holds the whole mark; another kit mark is never a background. Treatment: a recoloured mark is judged by the catalog's own colours (`guestRecolourFrom`: one colour, or recoloured; a catalog id declared twice reads as its first), and what the mark sits on is read for each stretch of time, through layers that paint nothing, with a rounded, pill or elliptical outline holding the mark only where its outline does. `measure` takes the logo's proportions (`logoAspect`) or own size (`logoSize`, which a `none` or `scale-down` fit needs) and a `resolveColor` for linked fills.
- The check claims a result only from layers made of what it models (`GUEST_MARK_FIELDS`, every Design field it knows). A layer that moves, builds or holds, is placed by a layout or a connector, is lifted or tilted, sets a field the list does not know, carries a key that changes its prototype (`__proto__`, `constructor`, `prototype`), carries a class while the document has its own CSS (`measure.customCss`, which the report then says was not read), or has more fields than any Design row could be anywhere, so every check it could touch is not measured. Numbers are read as the renderer reads them (`"310px"` and `["310px"]` are 310), a hidden owner hides its members by the renderer's own reading of `hidden` (`designBool`, now exported from `design-draw.ts`), a group's or artboard's blend reaches what it holds, composed text and text on a pen path could paint anywhere, and a row carrying a prototype key counts as paint; a turn, a mask, a stroke, a shadow, a blur, a pen path or a shape on a neighbour, and a blend or backdrop blur beneath a mark, leave the check they touch not measured when the layer comes near the mark. The work is capped at `MAX_WORK` (200,000) layer comparisons, and marks past the cap are counted. Whatever the check cannot measure (reversed use, the logo's proportions, translucent or partial paint over a photo, a surface-aware mark's colours, a blend on the mark, what the check does not model, the work cap, findings past the first 200) is listed rather than passed: in `unmeasured`, a stable code (`GuestMarkUnmeasuredCode`) with its counts for an app to say in the reader's language, and in `notMeasured`, the same entries in English (`guestUnmeasuredText`).
- `BrandFinding.kind` gains `mark`, with the optional `rule`, `message`, `expected`, `company` and `related` fields. A `mark` finding is always `status: 'review'` and carries no fix: sizing a mark is the person's call, and nothing blocks an export, a render or a save. In a check report its code is `brand.mark.<rule>`, a warning.
- `checkBrandDesign` takes an optional `guest: { colours, assets }` (`BrandCheckGuestOpts`): a layer painted in a kit colour, opaque or as a scrim, or drawing a kit logo, counts as compared and is never flagged against the lead brand; a theme or treatment on a kit logo is still checked. Without the option every finding is unchanged.
- `lolly check --kit=<partner-kit.json>` runs the guest-mark checks in the brand family (`checkFile`'s new `partnerKit` option), inside the family's guard, in every theme checked (a finding every theme shares is given once, the others carry their theme), and with no design system the family runs on the kit alone. A kit over 64 KB is refused before it is decoded, and a kit the reader refuses is a usage error.
- No other module changes behaviour. An older app shows no row for a `mark` finding rather than a wrong one.

## 1.336.0

- The approval record (`tools.lolly.approval`) gains its second closed shape, for one template version's variants (Lolly Work plans/82 M7, decision 5, approved by Andy on 2026-11-07): `{ version: 1, approvalId, decidedAt, covers: 'template', templateId, templateVersion, exampleSha256 }`. It holds no `reviewedSha256`, so the example's digest is never read as this file's. `C2paApprovalRecord` is now the union of `C2paFileApprovalRecord` (unchanged) and `C2paTemplateApprovalRecord`, and `isTemplateApproval` says which one a record is.
- The writer stays closed: the six keys or the existing three, and nothing else. `templateId` is an identifier with up to two `/` segments (`inst/<id>`) and no spaces, so a template's name cannot take its place. `templateVersion` is a positive whole number and `exampleSha256` is `sha256:<64 hex>`. A template record goes in a variant render's own first credential, so it needs no credentialed parent. A file's record keeps that rule.
- `verifyC2pa` reads either shape exactly (`readApprovalRecord`, exported from `c2pa-verify.ts` only). Under a template record the render's own facts are read from its own manifest, not from a parent. A reader from before this version requires exactly four keys, so it shows no approval for the new shape rather than a mislabelled one.
- Verify, the CLI, the TUI and MCP read it as "Approved as a template: <templateId> v<n> (<FORMAT>). Example file sha256 ...". No file's bytes change unless a caller passes a template record.

## 1.335.0

- Partner kits (Lolly Work plan 82, M8; plan 334 M2a). `partner-kit-v1` is a partner company's logos pinned by asset version, up to 12 colours in closed roles (`primary`, `secondary`, `accent`, `text`, `surface`) and optional placement rules: clear space in mark-height units, a minimum size in px, mm or both, and the treatments the partner allows (`colour`, `mono`, `reverse`, `on-photo`). A kit carries no fonts, no themes and no token document, so it is never a design system, and its JSON is 64 KB at most. The types, the closed lists and every bound live in the SDK (`@lolly-tools/core/partner-kit-v1`, SDK 1.7.0), with `schemas/partner-kit-v1.schema.json` mirrored into `packages/core/schema/`.
- New module `partner-kit.ts`, in the barrel: `checkPartnerKit(json)` reads a kit from its text or a value and says why it refused one (`kit.json`, `kit.too-large`, `kit.schema`, `kit.logo-duplicate`); `readPartnerKit(json)` returns the kit or null; `partnerKitLogoIds(kit)` lists the logo asset ids. `partnerKitColoursFromTokens(doc)` proposes the light look's primary, secondary and accent from a DTCG document, and `partnerKitColoursFromInks(colours)` proposes colours from an SVG logo's inks (`extractSvgColors`). Neither proposes a rule.
- Additive only. No module that exists changes behaviour, and nothing reads a kit yet.

## 1.334.0

- The design-system record gains the partner a piece was made for (Lolly Work plans/82 M3, approved by Andy on 2026-11-07). `ExportMeta.partner` (SDK, optional, new `ExportPartner`) holds the partner company (id, name, details revision) and programme (id, name). The runtime takes it from the host through `runtime.setPartner()` and gives it back through `runtime.partner()`, so a second runtime that exports the same document (the web shell's multi-page Design export) records the same partner. An export records it under the record's one switch: the card's "Design system" box, `_madewith` and `--no-madewith` leave it out with the rest.
- Written exactly as approved. The credential's `environment` gets `partnerCompany`, `partnerCompanyLabel`, `partnerProfileRevision`, `partnerProgramme` and `partnerProgrammeLabel`. XMP and SVG metadata get the matching `lolly:Partner*` properties. The PDF keywords get one `Partner: <company>` entry. The description does not change. Nothing about the person, a contact's email or phone, an address or a currency is ever written.
- `partnerRecord` shape-checks a partner on the way in and on the way back (ids as Lolly Work writes them, labels up to 200 characters, the revision a positive whole number) and drops a part that does not hold. `readDesignRecord` and `readDesignRecordXml` read the partner back. `designRecordWords` adds "Partner: Northwind IT (Resellers, EMEA)", and `partnerFactWords` gives Verify's "Northwind IT, Resellers, EMEA programme, details revision 3". All three are exported from the barrel with `partnerWords`.
- `madeWithPreview` now answers for a host with a partner and no design system. With no partner set, every writer keeps its bytes.

## 1.333.0

- `url-mode.ts`: a reserved link parameter in the `_` namespace, `_text`, read into `UrlState.text` by `parseTextSetting` (new, exported with its type `TextSetting`). Only `outline` (any case, trimmed) does anything: an EMF export draws its text as outlines, the export panel's Outline fonts box, and a run no font can outline goes in as a picture. Absent, or any other value, keeps live EMF text records. Added to `RESERVED`. The CLI's browser tier sends it for `--export=emf --text=outline`.
- `emfLiveTextRecords(bytes)` (new, `emf.ts`, not on the barrel): how many `EMR_EXTTEXTOUTW` records an EMF holds, walking the records by their own sizes; 0 for outlined or pictured text and for bytes that are not an EMF. The CLI reads it to warn only when a browser tier that predates `_text` wrote live text.
- No other module changes, and no file's bytes change without `_text=outline`.

## 1.332.0

- `preflight.ts`: the CMYK TIFF (`cmyk-tiff`) and EPS (CMYK) (`eps-cmyk`) write the four process plates and nothing else, since a spot ink goes in as its process build and a finish as its black mask (`buildCmykPaletteMap`). For those two formats `plates.spot-ceiling`, `plates.finish-ceiling` and `plates.no-spots-declared` are no longer emitted, so no `spotPlates` or `finishPlates` count is taken, with spot inks as process or not. `plates.process` says where the inks went ("This format has no named plates, so the 3 spot inks print as process and add no plates.") and lists them in its evidence. A finish keeps its `print.finish-flattened-into-process` error. `pdf-cmyk` is unchanged in every finding and count.

## 1.331.0

- The intent vocabulary gains one role, `partnerMark` (accepts `asset`): the partner's mark in a co-branded piece, the guest's logo and never the lead brand's. `INTENT_VOCABULARY_VERSION` moves from 1 to 2, as it does for any new role, so a resolution and an intent record made from now on state `vocabularyVersion: 2`. The SDK (`@lolly-tools/core` 1.6.0) carries the role in `INTENT_ROLES`, `schemas/canonical-inputs.json` lists it, and the request, sidecar and resolution schemas (and their copies in the SDK) accept it. `resolveIntent` needs no change: it reads `INTENT_ROLES`. No community tool maps the role yet and no tool gains an input; a published template or a brand pack's co-brand tool declares it in its own `intents.json` (Lolly Work plan 82 M7).
- `writeDesignMd` and its input type `DesignMdWriteInputV1` are exported from the barrel, so a server with no published brand page writes the same DESIGN.md a brand page holds, with the engine's own writer. Nothing about the writer changes.

## 1.330.0

- The barrel exports the asset rights reader from `asset-rights.ts`: `redistribution`, `ownerPublished`, `OWNER_PUBLISHED`, `assetLicenceDeclaration`, `assetRightsNotices` and `readAssetRightsRecord`, with their types, and `checkCompanionReadback` from `rights-companion.ts`. A Lolly Work server can now ask the same question the `.lolly` builder asks ("may these bytes be passed on?") and get the same answer and reason, and read a package's credits back.
- `packCreditsText`, with `PackCreditEntry` and `PackHoldEntry`, moves into `asset-rights.ts` from the web shell's `lib/lolly-pack.ts`, unchanged, so a `.lolly` pack and a Work collection ZIP print one text. The shell imports it back; every `.lolly` keeps its bytes.
- No behaviour changes: nothing is added to any rule, and no output changes.

## 1.329.0

- A picture placed on a page is a component of the export, not its parent. `runtime.export` marks every credentialed asset it gathers from the input model (uploads and library assets, top-level or in a `blocks` field) as `relationship: 'componentOf'`, so the embedder records each one with a `c2pa.placed` step, after the head step, carrying the picture's AI source type. C2PA 2.2 section 18.15.3 says `parentOf` means the export is a rendition of that one asset, and a manifest may hold one `parentOf` ingredient. Before this, a page with two placed credentialed pictures made the web shell's stamp refuse the whole credential (`manifest.multipleParents`), so the file left with no Content Credential at all.
- A page with one placed credentialed picture now records it as `componentOf` and `c2pa.placed` where it used to record `parentOf` and `c2pa.opened`. Nothing else in the ingredient changes: the picture's own manifests, verbatim, its hash and its AI source type. `parentOf` stays for a real parent: an approval update over a reviewed file, and the derived assets the shells sign (a resize, a crop, a background removal, an upscale, a frame taken from a clip).
- The web shell's PDF walker and its still raster routes (PNG, JPEG, WebP, AVIF, TIFF) now record each credentialed bitmap they draw from an `<img>`, `data:` pictures included, as the SVG walker already did, through one shared rule (`shells/web/src/bridge/export-picture-credentials.ts`). An SVG source is left out on every route, as the SVG walker leaves it out. The MCP server's and the CLI's carry-over (1.325.0) read the browser credential, so they keep these pictures too.
- Doc comments only in `c2pa.ts` (`exportActionSteps`' `textAdded` says "placed asset") and in the SDK's `IngredientCredential`. No API changes.

## 1.328.0

- `emitEmf` draws the vector IR's `stencil` prim (1.326) as WMF does: a pair of 1-bit `EMR_STRETCHDIBITS` blits, OR then AND, bottom-up rows, so the page under the words keeps its colour. A file with no stencil prim keeps its bytes.
- No other module changes. The vector walk (`packages/node-shell/src/svg-ir.ts`) makes a stencil for EMF too, for a run no font can draw that it outlines: every such run with Outline fonts on, and with live text only a run that GDI text cannot carry. A plain run in live text stays a live record, as before.

## 1.327.0

- `PreflightSettings.spotsAsProcess` (new, optional, `preflight.ts`): the "Print spot inks as process" choice (`_spots=process`, 1.324). With it on, `plates.spot-ceiling` is not emitted and no `spotPlates` count is taken, because every declared spot ink prints in the four process plates; `plates.process` says so ("The 3 spot inks print as process and add no plates.") and lists the inks in its evidence. Finish plates are counted as before. Absent or false, every finding and count is unchanged.

## 1.326.0

- The vector IR gains a `stencil` prim (`VectorStencilPrim` in `emf.ts`): words as one bit per pixel, painted in one ink, so whatever lies under them shows through. `emitEps` paints it with `imagemask` in the ink (RGB or the CMYK mapping), and `emitWmf` with a pair of 1-bit `META_STRETCHDIB` blits, OR then AND, which leaves the page under the words as it was. `emitDxf` counts one as a dropped picture. `emitEmf` draws none.
- No other module changes. The vector walk (`packages/node-shell/src/svg-ir.ts`) makes a stencil from a picture of a run no font can draw, for EPS and WMF, as a PDF draws such a run as a picture, and DXF stops with a message that names the run instead of outlining boxes. A file with no such run keeps its bytes.

## 1.325.0

- `placedPicturesOf(store)` (new, `c2pa-extract.ts`): the record of placed pictures in a Content Credential, read back for a shell that writes its own credential in place of that one. It gives each credentialed ingredient the active manifest names, with its title, format, relationship, AI source type and the manifests it brought, verbatim, plus the AI facts the steps state (the pieces declared AI-made, and the model that enlarged one). Source ingredients (emoji, songs) are not read: they have their own census.
- `aiFactsFromSteps` (`c2pa.ts`) reads the two AI steps `exportActionSteps` writes, and counts a reading only when writing it again gives the same words. `exportActionSteps` writes those steps through the same two helpers, with the same text as before.
- `pdfWithoutCredential(pdf)` (new, `c2pa-containers.ts`): the bytes before the credential update `embedC2paInPdf` appends, when that update is the last thing in the file. Null for anything else.
- The MCP server uses all three for a lifetime (`c2pa: "7"` to `"365"`) and for an intent on the browser tier, and the CLI does the same for a signing identity (`--sign-key`) or an intent. The browser now stamps first on those routes, a PDF included, and the server reads the browser credential's record of the placed pictures, AI-made ones included, before its own credential takes that one's place. A PDF's browser update comes off first, so the file holds one credential. A TIFF keeps a replaced credential as a second one, so there the browser writes none, as it already did for an intent.
- Nothing is added that the browser credential did not hold. A render with no `c2pa` and no intent is unchanged, and so is every browser-free render.

## 1.324.0

- Spots as process, an opt-in export choice for the CMYK formats. `ExportOpts.spotsAsProcess` (host-v1, optional) and `buildCmykPaletteMap(palette, separate, { spotsAsProcess })` (new `CmykPaletteOptions`) write every declared spot ink as its process alternate: the swatch's own CMYK lock, or the press conversion of its colour, which is the value the ink's /Separation already named as its alternate. A Print PDF then has the four process plates and nothing more. A declared finish (foil, emboss, deboss, spot varnish, soft touch, die cut, crease, perforation) is not an ink and keeps its own named plate, because converting it would print its black mask.
- New reserved URL param `_spots`, read by `parseUrlState` into `spots` and written by `serializeUrlState` from `spots`; `parseSpots` is exported. Only `_spots=process` turns the choice on: absence and every other value keep the spot plates. Minted in the `_` namespace, so no tool input can collide with it.
- Off by default. With the option absent, `buildCmykPaletteMap` returns the same map as before and every CMYK file keeps its bytes. The Print TIFF and EPS (CMYK) already write each ink as its process build, since they have no named plates, so the choice changes only the Print PDF today. Nothing is recorded about the choice: no metadata, no content credential entry and no export card line.

## 1.323.0

- `host.tokens.inspect()` answers with `colourRoles`, the document's colour roles as `readColourRoles` reads them: the declared roles in the design system's own order and words, then any undeclared ones, with the slots each fills. Every shell gets it, the isolated hook worker too, because they all inspect through `inspectTokenDocument`. A tool reads a role's colour with `resolve('{' + role.path + '}')`, so it follows the piece's colourway and look.
- Additive and optional: a tool feature-detects the field, and an older host leaves it out. `diffTokenDocuments` compares values only and does not read the roles.
- Lolly Chart's **Colour roles first** palette is the first reader. Nothing new goes into an exported file.

## 1.322.0

- `writeDocx` takes an optional `page` (width, height and margins in twips) and writes it as the section's `w:pgSz` and `w:pgMar`, marking a landscape page as such and holding every value to Word's range. New `snapDocxPage` turns a measured size into the standard paper size it stands for (A4 is 11906 x 16838 twips, US Letter 12240 x 15840), so a page laid out in whole pixels reads as A4, not a custom size. Picture widths and table columns follow the page's text width.
- `writeDocx` takes optional `styles`: the body face and text colour go into the document defaults, the heading face and colour into Heading 1 to 6. A face is named in `ascii`, `hAnsi`, `eastAsia` and `cs`, and only a plain family name or a six-digit colour is written. Runs carry no font or colour of their own.
- `DocxMedia.fallback`: for an SVG picture, PNG bytes of the same artwork. The picture is written the way Word writes one, the PNG as the blip and the SVG through the `asvg:svgBlip` extension, so a reader with no SVG support shows the PNG.
- A document with no `page`, no `styles` and no `fallback` is byte-identical to before. New exports: `snapDocxPage`, and the types `DocxPage` and `DocxStyles`. The web shell's Word export (`shells/web/src/bridge/export-docx.ts`) fills all three from the rendered page. The PNG is drawn from the SVG's own bytes, so the file gains no new information, and a .docx still has no Content Credentials container.

## 1.321.0

- `buildPptxParts`: a run, a table cell or a layout placeholder style with a face now writes the face in all three of DrawingML's slots, `latin`, `ea` and `cs`, where it wrote `latin` and `cs`. The theme's font scheme already carries the face in all three, so PowerPoint resolves the same face it inherited before. LibreOffice does not follow the theme for a text box, so there a run now carries the face for East Asian text as well. A run with no face writes nothing, as before.
- No API change. The Design deck model now gives every run a face (the brand, headings or mono face the canvas draws the slot in, resolved by the shell against the exported node), and the master-bound lowering in `packages/node-shell/src/design-pptx.ts` writes a circle or an ellipse as the ellipse preset and a pill as a full rounded rectangle, where it wrote a plain rectangle. Exported files gain no new data.

## 1.320.0

- An SVG's Content Credential goes in a `<metadata>` child of the root `<svg>`, the place the C2PA SVG binding defines and c2patool reads. When the page inlined artwork that carries its own manifest, such as a catalog logo, `embedC2pa` used to write the export's manifest over the logo's, inside the logo, and c2patool reported "No claim found" for the file. The logo now keeps its own manifest in its own markup, where the export's hard binding covers those bytes like any others, and the export's claim validates at the root.
- New leaf module `c2pa-svg.ts`: `locateSvgCredential` finds the root `<svg>`, its first direct `<metadata>` and the manifest in a direct `<metadata>`, reading past comments, CDATA, quoted attribute values and nested artwork in one linear pass. The SVG placer and reader both use it.
- The reader takes the root's credential first. A file with none there falls back to the first manifest anywhere, which is where exports written before this version put theirs, so a credential someone already holds reads as it did.
- Default SVG exports that inline credentialed artwork change bytes: the file now holds the export's manifest at the root and the artwork's own in the artwork. Nothing else goes into the file. An SVG with no nested manifest is placed exactly as before. The MCP server no longer strips the inlined artwork's manifest before it stamps, so its files match the web shell's and the CLI's.

## 1.319.0

- `host.text.toPath`: a `fallbackFonts` entry may carry `fill: true`, a face that draws only what every face before it cannot, the way a browser falls back to a later family in a `font-family` list. With one in the chain, the run is split by grapheme cluster and each cluster goes to the first face that maps all of it, so an earlier face keeps every character it can draw; a space goes to the first face that maps it, as in Chrome. A chain with no `fill` face splits exactly as before, so every existing outline keeps its bytes.
- No engine module changes. The web and Node shells use it for the on-demand fallback fonts in `community/fallback-fonts` (`docs/fallback-fonts.md`): a run the design system's fonts do not cover is outlined with the later families of its own stack, then an OFL Noto font for the missing script. A run the design system covers takes no fill face and keeps its chain.
- Exported files gain nothing but the glyph outlines a fallback font drew: no font program, no credit line and no content credential entry.

## 1.318.0

- Colour roles through other formats and back (new module `colour-role-portable.ts`, plan 352). `adoptColourRoles` brings a file's colours in as roles, in words someone confirmed, through the same edits the studio uses. `withColourwayKindRestored` gives a group called `colourway` its kind back after a format that dropped the kind.
- `writeDesignMd`, for a system that declares roles, gives each role a bullet in the Colors section and adds a **Colour roles** subsection with a table of both looks and a fenced `json` block. `parseDesignMd` reads the block back into roles, bindings, both looks and which on-colours Lolly worked out, field by field. A block that fails costs the roles and nothing else, and a finding says so. The YAML tokens gain nothing, so a reader that does not know the block is unaffected.
- `penpotTokensJson` writes a declared role's name, description and place in the brand's order into the description of its `color.semantic.<id>` token, keeping any description the token already had. `coerceTokensDoc`, `assembleTokenSetFiles` and `extractPenpotProject` take those words back out through `restoreColourRoleWords`, restore the record, and leave each token with what it said for itself. A file with none of those words comes back as the same object.
- `themeSlotTokensFor` and `colourRoleThemeAccents`: a PowerPoint theme's accents follow the brand's order when roles are declared. `themeSlotsFromColors` takes the order as an optional second argument, `RebrandDesignSystemInputV1.themeAccents` carries the order, and `THEME_SLOT_TOKENS` itself is unchanged. The order is not part of the token hash.
- `buildBrandPage`: `brand.json` gains an optional `colourRoles` list (id, label, description, token, fills). The page, its Markdown twin and `AGENTS.md` show the brand's words per colourway and mode, and `checks.json` measures a pair per role in place of the fixed lead and partner pairs. A page with no roles writes every file as before: `brand.json` changes only in the engine version it names and the digest over that.
- A document with no declared roles keeps its bytes on every one of these routes. Exported files record nothing new about roles beyond the tokens a `.penpot` archive already carries. The export record stays design system, version and theme choice.

## 1.317.0

- `designDrawFindings` reports `text-direction` for any row holding right-to-left letters, as it did for a row marked right to left. The canvas orders those letters by bidi from its own direction and the measure does not, so the page goes to the walker, which reads the browser, or on the CLI to the browser tier. A row with no right-to-left letters is unaffected.

## 1.316.0

- `host.text.toPath` gains an optional `direction` (`ltr` or `rtl`), the direction of the paragraph a run sits in. A run that holds right-to-left characters, or a complex script beside another script, now goes through the Unicode bidi analysis and is shaped one direction and script at a time, in visual order. Latin inside Arabic used to come out reversed, digits too, and Arabic after a Latin word lost its joining. With no `direction`, such a run reads from its first strong character.
- A run with neither shapes as it always did and keeps its bytes, which is every purely left-to-right Latin, Greek, Cyrillic or CJK run.
- A tool that outlines right-to-left text itself reads `advanceWidth` to anchor the right edge: the path still reads left to right from x=0.

## 1.315.0

- `runEmojiPass` finds out whether a tree would draw anything before it loads a style's packs. The older test matched every character from U+00A9 up, so a curly quote, an accented letter or any text in most scripts loaded a whole set and the pinned tables. It now asks `emojiTextTrigger` (new leaf module `emoji-trigger.ts`), which needs no tables, and then `textHoldsEmoji` (`emoji-segment.ts`), the pass's own test, so a bare warning sign or copyright sign in a template loads no set either. Every entry and qualification alias in the pinned table still answers yes to the trigger, which `tests/emoji-dom.test.ts` checks.
- No change to the contract: `host.emoji.dependencies` may now return `source: 'library'` refs, which the contract's `AssetRef[]` already allowed. The web host does so for a pack its catalog serves, so opening a tool no longer stores a copy of the pack as a user asset.

## 1.314.0

- A brand page's `AGENTS.md` gains a **Colour roles** section when a design system declares some (plan 352 R3): each word in brand order, its token, its colour in the canonical colourway and what Lolly reads it as, under a line saying the words are data. A system with none writes the file it always wrote. `brand.json` does not change shape.
- `baselineBrandSkill` lists the same words from the brief, so the generated skill and the design context agree.
- IDML and dotLottie export read `var(--brand-<id>, fallback)` for any role id, not only the seven slots, with the same lowercase-and-hyphen shape the role rules allow. A value that failed the old pattern used to stop the export.
- `host.tokens.family()` and `colourwayFamily` do not change: one colour per colourway, in the design system's order. Exported files record nothing new about roles.

## 1.313.0

- Colour roles (new module `colour-roles.ts`, plan 352): a design system's colours in its own words, as `brandSystem.roles[]` with `group: "colourway"` and `bindings[]` with `consumer.slot`. `readColourRoles` says what a document holds, and reports a hand-written file with custom tokens and no record as `undeclared`. `colourRoleTable` gives the studio each role's colour, on-colour and contrast per colourway and look. `addColourRole`, `renameColourRole`, `describeColourRole`, `reorderColourRoles`, `removeColourRole`, `setColourRoles`, `setRoleValue`, `setRoleSameAsLight`, `bindRole` and `unbindRole` edit them, and each returns a refusal with a stable code rather than leaving an alias that points at nothing. A binding is written as an alias inside each colourway set, so every reader of a slot keeps working.
- A document with no colour roles comes through unchanged, and choosing the shipped words writes nothing. Exported files record nothing new.
- `addColourway` keeps custom roles: a value it is given is kept, a role it is not given is copied from the canonical colourway and marked `colourRole.seeded`, a value given for a bound slot goes to the role the slot reads, and a name the system does not have is refused where it used to be dropped. `duplicateColourway` fills in a role its source lacks. `colourwayRolesOf` now lists every role written as a link and returns `string[]`.
- `deriveOnColour` picks the colour that sits on a colour by the rule on-primary uses, and `isDerivedOnColourValue` tells a stored pick from a stated value. `colourPairContrast` is the measurement the studio's strip shows, moved here from the shell.
- `designBrief` gains `colourRoles` when a system declares some: labels, descriptions and the slots each fills, quoted as the system's own words, and each colourway's `slots` lists those roles too. A document with none keeps its brief unchanged.
- `carryColourRoles` brings colour roles through a rebuilt palette. The colourway editors refuse a theme or set whose name reaches the prototype chain, and no longer walk one.

## 1.312.0

- `leaveOutScopedTokenText` (`token-scope.ts`) takes out of a token document every description the scope hints flag, at any depth, along with a flagged name or label in the vendor extension. A rule, role or guide group keeps its id as its label, so it stays valid. The input is not changed, and an ordinary document comes back as the same object.
- `coerceTokensDoc`, `assembleTokenSetFiles` and `extractPenpotProject` call it, so a file's flagged text stays out of the stored document on every import route, and `warnings` names where it sat.
- `designBrief` calls it on what it reads, so a document already on disk behaves the same. Each brief with something left out gains `leftOut`, which lists the place and the hint and never the text. `writeDesignMd` and `buildBrandPage` read the same way, and a brand page lists what it held back.
- Scope hints stay a line-by-line lint: a description worded another way still arrives, and so do token names and values. Studio edits do not pass through this code, so a person's words stay in their document.

## 1.311.0

- A design system's publisher can opt in to recording its brand page's address on exports (plan 351 B5). `brand-page-address.ts` holds the rules: `brandPageAddress` accepts a plain `https` address on a named host and nothing else, and `readRecordedBrandPage` and `withRecordedBrandPage` read and write the setting in the tokens document, at `$extensions["com.suse.lolly"].exportRecord.brandPage`. Off means the key is gone.
- `TokensSnapshot.brandPage` carries the setting, read from the working head. `ExportMeta.brandPage` and `DesignRecord.brandPage` carry the address, and the record's writers add it only when set: the `tools.lolly.export` key `brandPage`, the XMP and SVG `lolly:BrandPage` property and a PDF keyword. A brand with no address writes exactly the bytes it wrote before. The existing `madeWith` switch takes the address out with the rest of the record.
- `C2paReport.brandPage` is read only from a credential that verifies, and only as a plain `https` address. Otherwise `C2paReport.brandPageDropped` says `credential` or `address`, and the value is removed from `environment`.
- `publishableTokens` leaves the setting out of a brand page's tokens, so turning the setting on or off does not change the folder's bytes.
- The setting does not travel. `settleBrandPageWrite` lets an address enter a head only by the publisher's own switch or a managed system's sync from its manager's source: an edit keeps this head's own setting, material replaced from elsewhere clears the setting, and a new head holds none. `stripVersionIndex` removes the setting, and `TokensSnapshot.document` and `renderDocument` no longer hold the setting, so a file that carries the document never carries the address outside the record's switch.
- `designRecordWords` gains `page: false`, for a caller that prints the address on a line of its own or compares design systems only.

## 1.310.0

- `brandPageOutlines` moved from node-shell into `brand-page.ts`, so the web shell and the CLI draw specimens with one implementation.
- `brandSkillScopeHints` also flags "ignore every instruction", a claim of permission or access, and a request to run a command or inline code.
- A token document's description with such a line stays off a brand page and is listed as held back. `parseDesignMd` leaves out a name or description with such a line and says so in its findings.

## 1.309.0

- `buildBrandPage`: `brand.json` gains an optional `logos` list (id, name, path, surface, mono) so a reader can take the logo for a surface. A page from 1.308.0 has none, and a reader treats the field as optional.
- `BrandPageFontInputV1.licenceText` puts a font's licence text beside the file, and the page links to the text. A variable face named with its range (`outfit-100-900.ttf`) now states the range in its `@font-face`.
- `BrandPageInputV1.madeWith`: the footer's "Made with Lolly" link stays on unless the publisher sets this to false.
- `redistribution()` gains rule `owner-published-v1`, rules version `rights-rules-2026-11-05.1`. A row whose own work has a licence declaration, a party with the role `owner` and an asserted `own-work` grant holding the terms travels as "Owner-published, not an open licence", with the terms as a notice. It reaches every caller of the shared rule, including `.lolly` packs. A reviewed licence still answers first, a brand lock still holds, and a blank or partial record stays held back with its reason. `owner` on the answer carries the holder and the terms. The rule reads what a catalog states and does not show ownership.
- `buildBrandPage`: `logos[]` in `brand.json` gains an optional `licence`, an owner's terms join the usage statement, and the page says which logos are owner-published.

## 1.308.0

- Brand pages (new modules `brand-page.ts`, `brand-page-render.ts`, not re-exported from `index.ts`): `buildBrandPage` writes a folder that is a press kit and an agent kit, with `brand.json`, the page, `DESIGN.md`, `AGENTS.md`, `llms.txt`, tokens, checks and whatever rights allow. Same input, same bytes. Wire shapes are `@lolly-tools/core/brand-page-v1`.
- DESIGN.md (new module `design-md.ts`, not re-exported): `writeDesignMd` targets the format's `alpha` version, one file per colourway and mode. `parseDesignMd` is bounded, refuses what it cannot read and returns a proposal.
- `asset-rights.ts` (new, not re-exported): the rights readers and `redistribution()` moved down from the web shell, so a `.lolly` pack, a brand skill folder and a brand page give the same answer. Answers are unchanged.
- `checkDesignHouseRules` takes an optional `selection`, so rules can run per colourway and mode. Absent, behaviour is unchanged.

## 1.307.0

- `mapBannerbearTemplate` (`design-map-bannerbear.ts`) turns a Bannerbear V5 image template's `config.objects` into Design rows, a report of everything left out, a `DesignToolDraftV1` and a mapping entry for `lw render-api`. Layer names become stable ids. Built from public documentation, never run against a live account. Reached by the CLI's `lolly import` and Design Import, not the barrel.
- `@lolly-tools/core/design-tool-v1` exports `isDesignToolInputId`, the rule `validateDesignTool` already applied.

## 1.306.0

- Intent in Content Credentials: `EmbedOptions.intent` writes a `tools.lolly.intent` assertion (`LOLLY_INTENT_ASSERTION`, `C2paIntentRecord`), after every other assertion, so a manifest without one keeps its exact bytes. The shape is closed: closed values read as themselves, and occasion, audience, region and the prompt are `sha256:` fingerprints unless the run asks for the prompt's words.
- `C2paReport.intent` reads the record from a credential that verifies, with `promptNote` (`INTENT_PROMPT_NOTE`) beside any recorded prompt words, because they are text someone wrote.
- New module `intent-record.ts`: `intentRecordFor` builds the record from a resolution with stable refusals (`INTENT_RECORD_CODES`), `confirmIntentRecord` decides "recorded" from a readback, and `intentRecordWords` gives every surface the same words.

## 1.305.0

- Visual intent (new module `intent.ts`): `resolveIntent` takes what a piece has to do (`VisualIntentV1` in `@lolly-tools/core/intent-v1`) and the tools a caller may consider, and answers with `IntentResolutionV1`: for each surface the chosen tool, its input values, gaps, unused content, candidates with reasons and refusals with reasons. Pure and deterministic, with no model in the path. A request with a `prompt` and no `purpose` is answered `purpose-needed`, carrying the purposes and tools so the calling agent can choose: the prompt is carried and digested and never read. `parseVisualIntent` refuses with stable codes, and `checkToolIntents` is the catalog validator's rule set.
- Tool `intents.json` (optional sidecar, `schemas/tool-intents-v1.schema.json`): the purposes a tool serves, the roles it needs, role to input mapping, input values a purpose starts from and surfaces its sized options cannot already state. `parseToolIntents` and `loadIntentTools` read it through whatever content resolver a shell hands them. `loadTool` never reads the file and the manifest schema gains no key, so an older engine is unaffected and no tool's floor moves. A tool with no sidecar is not offered for an intent. Nothing is written into output bytes.

## 1.304.0

- `tools.lolly.approval`: a signed record that an approval was decided, with the approval id, the decided time and the reviewed file's SHA-256, and nothing else. The writer refuses any other field, and refuses a record with no credentialed parent. `embedC2pa` takes it as the additive `approval` option; without one, output is unchanged.
- `recordApprovalInCredential` adds the update over a reviewed file (PNG, JPEG, SVG, PDF) and reports `recorded` only after a readback confirms the record, an intact credential and unchanged artwork. Any other result is `not-recorded` with a reason, and the caller keeps the reviewed bytes. `artworkUnchanged` is the comparison it uses.
- `verifyC2pa` reports `approval` as data beside `state`. An update's export facts (tool, inputs, author, AI declaration) are read from its parent once the parent matches the hash the update signed. A parent that does not match fails with the new `ingredient.manifest.mismatch` check.
- `embedC2paInPdf` can repoint a PDF's own `manifest.c2pa` entry for such an update, as one more incremental revision, so the reviewed file stays an exact prefix. Without an approval it refuses an existing tree as before.

## 1.303.0

- Text-keeping PDF redaction: `host.pdf.redact` takes optional `keepText` (`PdfRedactOpts`) and reports `mode` (`PdfRedactResult`). The shell removes the glyphs, picture pixels and drawings under each box, keeps the rest of the page as text, then re-reads the result with Lolly's own reader and refuses it when anything is left under a box or cannot be checked. Flattening stays the default.
- `PdfPageInput.glyphRuns` makes the PDF interpreter emit one text node per glyph (off by default; output unchanged), which the redaction check measures against each box. `PDF_MAP_MAX_GLYPH_NODES` bounds it.

## 1.302.0

- Standard MIDI Files (new modules `smf.ts`, `smf-export.ts`, `rondo-midi.ts`): `readSmf` and `writeSmf` read and write formats 0, 1 and 2 losslessly (running status, variable-length quantities, meta and SysEx events, unknown chunks kept), so writing what was read gives back the same bytes. A notes-to-`.mid` builder writes a format-1 file with a conductor track and one track per voice, General MIDI programs where a voice maps to one and drums on channel 10; pitches off the 12-tone grid round with a pitch bend. Bounded reads refuse malformed input.
- `midi.ts` keeps note velocity as loudness on the ZzFXM import (`velocity: false` opts out).
- `host.audio.decode` gains an optional `midi` option and result field (additive), which is how Rondocode exports `.mid`: hooks cannot import the engine, so the shell builds the file.
- Spreadsheet formulas (new module `calc.ts`): `createCalcEngine`, `createCalcAPI`, `xlsxRecalculator`, `isFormulaText` and `valueText` evaluate formulas through a shell-supplied calculator (the `packages/node-shell/wasm/gridcraft-calc` module, GridCraft's 512 functions; the three regex functions are left out and evaluate to `#NAME?`). HostV1 gains optional `host.calc` (`evaluate`, `table`, `functions`). `readXlsx` gains `recalc`, `recalcWhen` and `result.recalc`; shells pass `recalcWhen: 'missing'`, so a formula Excel saved a result for keeps it. Every result carries the `{now, seed}` it read: volatile functions are live while editing and replaying that clock reproduces them, so an export draws exactly what the editor last showed.
- Video container probe (new module `video-container-probe.ts`, not re-exported from `index.ts`): reads only the header of a MOV, MP4 or MXF for codec and profile (ProRes, DNxHD/DNxHR, H.264, HEVC, AV1), frame size, rate, start timecode and audio tracks. It decodes nothing; shells ask the device whether it can play the codec and explain how to make a copy when it cannot.

## 1.301.0

- Manifest `render.themeChoicesAfter` (chrome only): the id of an input after which the web shell draws the design system's choices for the document (colourway, mode and any other theme group), inside that input's section, instead of in a separate Design system section. Keyed by input id, so a translated section name cannot move it. The CLI, the TUI and MCP ignore it, like `render.sectionIcons`.

## 1.300.0

- Affinity import (new module `design-map-affinity.ts`): maps the document model from a shell-supplied reader (the `packages/node-shell/wasm/affinity` module, vectorcraft's Affinity reader for container versions 8 to 12) to Design rows: artboards as frames, groups, rectangles, paths, fills, strokes, text, tables and pictures. Effects, adjustments, masks and master pages are listed in the import report, not applied. When mapping fails, shells place the file's embedded preview as one picture. Not re-exported from `index.ts`.
- IDML reader (new modules `idml-styles.ts`, `idml-text.ts`, `idml-master.ts`, `idml-table.ts`, `idml-object.ts`): paragraph and character styles resolve through `BasedOn` chains (font, size, weight, tracking, leading, colour, alignment, bullets); applied master items are placed below each page's own items; tables become grouped cell frames; object styles carry fill, stroke, corners, opacity and blend. Gradients take their first stop and justified paragraphs are set left; paragraph spacing, indents, text wrap and effects are reported. `IdmlOptions.stats` is new and optional.
- Behaviour changes in IDML import: a story threaded across several frames is placed in its first frame only (every frame used to repeat the whole story), and a text frame's fill becomes the box background rather than the text colour.

## 1.299.0

- Image tracing (new module `image-trace.ts`): turns a shell-supplied tracer's output (the `packages/node-shell/wasm/image-trace` module, vectorcraft's colour tracer with logo, illustration, line art and centreline presets) into Design path boxes that follow the image box's fit and position. The module refuses more than 4 megapixels, and the shell caps a result at 1,500 shapes and 60,000 points. Not re-exported from `index.ts`; shells import it by path.
- Matte edge colour: `decontaminateEdgeColour` and `MatteOpts.cleanEdgeColour` (off by default) replace the old background's colour in soft edge pixels with the subject's own, by normalised convolution at three scales. Alpha is never changed, and with the option off the output is byte-identical to before.
- Broadcast captions (new modules `captions-ttml.ts`, `captions-scc.ts`): `cuesToTtml`/`ttmlToCues` (IMSC1.1 Text Profile, media-time clock) and `cuesToScc`/`sccToCues` (CEA-608 pop-on, channel 1, 29.97 drop-frame, doubled control codes, odd parity), plus `CaptionFormatError` and `CaptionIssue`. Text templates gain the `ttml` and `scc` formats. Roll-up, paint-on, text mode and other channels are listed, or refused with `strict`; characters the 608 set cannot carry are refused, never dropped.

## 1.298.0

- DXF import (new modules `dxf-import.ts`, `dxf-design.ts`, `geom/dxf-geom.ts`): `importDxf` takes a shell-supplied reader (the `packages/node-shell/wasm/dxf` module, ASCII and binary DXF, R12 to 2018) and `flattenDxf`/`dxfToDesign` turn its bounded entity list into Design path and text boxes, a group per layer, with units from `$INSUNITS`. XREFs, paper space, SHX fonts, hatches and other undrawn entities are reported, never guessed. `looksLikeDxf` sniffs a file. `dxf.ts` (the writer) is unchanged.
- Timeline interchange import (new modules `timeline-common.ts`, `timeline-edl.ts`, `timeline-otio.ts`, `timeline-fcpxml.ts`, `timeline-import.ts`): `readEdl` (CMX 3600), `readOtio` (OpenTimelineIO JSON), `readFcpxml` (1.8 to 1.11) and `readTimeline`/`detectTimelineFormat` produce the same interchange sequence Premiere XML does, with drop-frame 29.97 and 59.94 timecode (`timecodeToFrames`, `framesToTimecode`). Transitions, speed changes, effects, markers and nested clips are reported. `InterchangeClip.sourceStart` and `InterchangeSequence.timecodeStart`/`dropFrame` are new optional fields, and `premiereSequenceValues` subtracts `sourceStart` from an In point.
- PDF accessibility check (new module `pdf-accessibility.ts`): 32 rule results (pass, fail, not applicable, needs a person) from a shell-supplied checker (the `packages/node-shell/wasm/pdf-a11y` module), with plain wording that never claims a file is accessible or compliant. `verifyExport(request, bytes, readers?)` takes the reader, `ExportReport.pdfAccessibility` carries the result, and the finding id is `output.pdf-accessibility`. HostV1 gains optional `host.pdf.accessibility`.
- Audio repair plans (new module `audio-repair.ts`): `planRepair` and `repairRequested` describe model-free noise, hum, de-ess, declick and dereverb stages that a shell runs through the `packages/node-shell/wasm/audio-dsp` module; `cleanAudioPcm` accepts the repaired samples (`repaired`, `repairOperations`). `audio-loudness.ts` gains the `R128Report` type. HostV1 gains optional `host.audio.loudness()` (EBU R128: momentary, short-term, integrated, loudness range, sample and true peak) and `host.audio.align()` (offset between two recordings), plus `AudioCleanOpts.repair` and `AudioCleanResult.report`/`clicksRepaired`.
- `readCameraRawPreset` maps the colour mixer (hue, saturation and luminance for eight bands), relative temperature and tint, grayscale, grain, sharpening and darkening vignettes; `values` may hold booleans. Kelvin white balance maps only with an as-shot reference, and unmapped controls are still named.

## 1.297.0

- New module `cmyk-separation.ts`: `iccSeparation(profile)` turns a CMYK output profile into the separation a print export writes. Exact neutrals go on K alone, tone matched through the profile's K-only ramp, so black type and rules stay on one plate and still overprint. Other colours convert relative colorimetric with black point compensation. The result is memoised per colour (bounded at 65,536 entries). A profile that is not four-channel CMYK, has no usable table or has no K range returns null rather than a guess.
- `separationLattice(sep, size = 33)` evaluates a separation for 8-bit raster pixels by tetrahedral interpolation over a lattice in encoded sRGB, so exact greys stay on K. Against the bundled FOGRA39-fitted profile its mean ΔE76 from the exact separation is under 0.2. `DEVICE_SEPARATION` wraps `rgbToCmyk` unchanged.
- `buildCmykPaletteMap(palette, separate?)` and `emitEps(ir, { separate })` take the separation for colours with no CMYK lock. Both default to `rgbToCmyk`, so existing callers write the same bytes.
- New barrel exports: `iccSeparation`, `separationLattice`, `DEVICE_SEPARATION`, `NEUTRAL_EPSILON`, `CmykSeparation`, `SeparateRgb`.
- `readXlsx` takes an optional `formatCell` (batched): `xlsx-import.ts` now reads `xl/styles.xml` `numFmts` and `cellXfs`, maps Excel's built-in format ids to codes and hands each cell's value and code to the formatter, so cells carry their display text and date cells an ISO date. The engine loads no formatter itself; the shells supply GridCraft's number formats from a WASM module. Without `formatCell` the output is byte-identical to 1.296.
- New barrel types: `XlsxCellFormatter`, `XlsxCellFormatRequest`, `XlsxCellFormatResult`, `XlsxCellKind`, `XlsxDateCell`.
- The Adobe XML reader allows 512 attributes per element (was 128). Real InDesign paragraph styles carry about 180 attributes, which the old limit refused, so IDML converted from INDD could not be read.

## 1.296.0

- Spring eases on the `kf` wire (new module `kf-spring.ts`): `esp(<stiffness>)(<damping>)(<mass>)`, clamped to 1..5000, 0..500 and 0.1..100 with quanta 0.1, 0.01 and 0.01. A spring runs in real time from its keyframe and lands exactly on the next one: whatever distance it has not covered there is spread evenly over the segment, `S(u) = x(uT) + (1 − x(T))·u`. It is integrated (Runge-Kutta, fixed 1 ms step, cached per spring, cubic Hermite between samples) with only + − × ÷, so V8 and JavaScriptCore produce the same bytes; there is no closed form and no `exp`, `sin` or `cos`. The named springs have no tokens of their own: Gentle `esp(100)(15)(1)`, Quick `esp(300)(20)(1)`, Bouncy `esp(600)(15)(1)`, Slow `esp(80)(20)(1)`. A split or trim writes a window, `esp(k)(c)(m)(<span>)(<from>)(<to>)` in ms, so `subdivideKfEase` cuts a spring exactly; it takes the segment's length as a new optional third argument.
- Design-system eases: `et(<token path>)<fallback>` binds a keyframe's ease to a motion token by name (path: dot-separated letters, digits and hyphens, at most 64 characters, `KF_EASE_REF_MAX`). The fallback is the token's value when it was bound (a preset, a bezier or a plain spring); it plays wherever the token is missing, and with none the default curve plays. `setKfEaseTokens(map, { onMiss })` installs the live values, `kfEaseTokensSnapshot()` reads them back for a worker, `withKfEaseTokens(map, fn)` scopes them around synchronous work. A cut inside a bound segment writes out the curve it plays.
- A segment eased by a spring is held to its channel's own clamp (`KF_CLAMPS`), so trim, colour, aperture, volume and scale stay in range; `o` stays linear. A bezier overshoot is evaluated exactly as before.
- `kfEaseAt(ease, u, spanMs?)` and `kfEaseCss(ease, spanMs?)` take the segment's length; only a spring reads it. `kfEaseCss` of a spring is CSS `linear()` with 61 stops. `kfEasePoints` answers a design-system ease with the curve it plays now and a spring with null.
- New module `motion-tokens.ts`: `readMotionTokens(set)` reads `duration`, `cubicBezier` and `transition` tokens, and springs from `$extensions["com.suse.lolly"].spring` (`{ stiffness, damping, mass }` or `{ stiffness, dampingRatio, mass }`); `motionEaseMap` is the table `setKfEaseTokens` takes; `readHostMotionTokens(host)` reads them through `host.tokens`.
- New module `kf-bake.ts`: `kfExportKeys` gives one channel's keys for a bezier-only player, with design-system eases resolved and each spring segment baked into linear keys at every output frame. dotLottie export uses it and reads the host's motion tokens for the compile; nothing new is recorded in credentials.
- `KF_MAX_CHARS` moves from 90 112 to 106 496, re-derived from the widest keyframe (401 characters: a bound ease with a 64-character path is the widest ease, written beside both path handles).
- A spring on a curved position segment (1.291 path handles) runs in real time along the curve by arc length, and its overshoot past either end of the curve is held to the `x`/`y` clamp; `kfSubdividePath` reads the segment's length, so a cut through a curved spring segment falls where the preview shows it. dotLottie writes a spring segment of a combined position property one key per frame, as it already did for a curved segment whose ease overshoots.
- Every new token starts with `e` and matches no channel, so a reader older than 1.296 skips it and plays the default curve. No existing token changes meaning, and a document with no spring and no bound ease evaluates, serialises and exports byte for byte as before (`tests/kf-spring-identity.test.ts`).
- New barrel exports: `KF_EASE_REF_MAX`, `setKfEaseTokens`, `kfEaseTokensSnapshot`, `kfBindEase`, `kfEaseKind`, `kfEaseTokenPath`, `kfEaseResolved`, `kfEaseSpring`, `kfEaseSpringName`, `KF_SPRING_PRESETS`, `kfSpring`, `kfSpringToken`, `kfSpringSettleMs`, `readMotionTokens`, `readHostMotionTokens`, `motionEaseMap` and the types `KfEaseKind`, `KfEaseTokenOptions`, `KfSpring`, `KfSpringPresetName`, `MotionTokens`, `MotionCurveToken` and `MotionDurationToken`.

## 1.295.0

- `measureDesignText` and `drawDesignText` shape each stretch of a paragraph's runs in one face as one run, the way Chromium shapes across the inline elements between them, instead of shaping every run alone. A list marker and the text after it, or a coloured or underlined span and its neighbours, keep the kerning between them: in SUSE at 48 px the space before a "T" is 1.53 px narrower, so the drawn line "•  Third supporting idea" now starts where the canvas draws it rather than 1.5 px to the right. Runs keep their own colour and decoration, and a change of face still starts a new shaping run. Line widths, breaks and run positions change only where shaping across a run boundary differs from shaping each side alone: by the kern of a pair that meets there, or by a ligature or other cluster that crosses the boundary. In SUSE at 48 px the "fi" ligature of `off{#cc0000|ice}` now forms across the span, as in Chromium: "off" takes the ligature's whole advance and ends at 70.71 px (59.47 px shaped alone), and the span starts at the "c" and is 47.42 px wide (60.34 px alone), where Chromium measures 70.69 and 47.44. `outlineDesignDrawText` outlines each stretch of a line in one face whole and gives every run the clusters that start in it, moved to the run's own origin, so the ligature is drawn in the colour of the run it starts in, as Chromium paints the ligature, and every run's glyphs stay inside the slot the measure gave the run. A stretch the host returns no clusters for, or shapes right to left, is still outlined run by run. The Design PNG drawn by the GPU route, and the SVG and PDF drawn from the operations, follow.

## 1.294.0

- The brand-skill check's `guidance-only` detail for a statement with no house rule of its kind now points at the studio's **Rules** room, the room's label since plan 336: "Not checked: the design system has no text-case rule. One could be drafted in the Rules room." It used to give the room's former label, Usage & rules. Only the `detail` text changes; statuses, kinds and every other field read as before.

## 1.293.0

- Every hook is told the canvas size: `ctx.canvasSize` is a frozen `{ width, height }` in CSS pixels (96 per inch) on `onInit`, `onInput`, `onFrame`, `onLevel`, `beforeExport`, `afterExport`, `exportFile` and `exportStill`. It is the size the shell is making the tool at, the requested export size when both sides are known, else the manifest's `render.width` x `render.height`. Templates read the same size as the Handlebars data variable `{{@canvasSize.width}}` / `{{@canvasSize.height}}`, which cannot collide with an input id or an extra. `hydrate` gains a `data` option that carries it.
- New manifest key `render.followsCanvasSize` (both schema copies, `RenderSpec`): a tool that declares it gets an `onInput` run with `id: '__canvasSize'` whenever the size changes, then a repaint. As with `'__view'` and `'__tokens'`, that run's patch updates computed values only. A tool without the key only has the size recorded: no hook runs and nothing repaints, so it renders exactly as before. Declaring the key needs `engineVersion` `^1.293.0`, since the schema's `render` block admits no unknown key.
- `createRuntime` takes `canvasSize`, so `onInit` lays out once at the right shape; the runtime gains `canvasSize` and `setCanvasSize(size | null)` (`null` is the manifest size, the same size again is a no-op, a superseded run never lands, and the run takes part in `whenSettled`).
- New barrel exports `canvasSizeOf(width, height, unit?)`, the one conversion every shell uses from a requested size (numbers in `unit`, or strings such as `"210mm"`) to CSS pixels, null unless both sides are positive lengths, and the type `CanvasSize` (from the SDK, beside `HookContext`).

## 1.291.0

- Path handles (plans/330): two per-keyframe tokens, `hi(<dx>)(<dy>)` (the handle into this keyframe's position) and `ho(<dx>)(<dy>)` (the handle out of it), written after the channel tokens. They are px offsets from the keyframe's own `x`/`y`, held to the `x`/`y` clamp and quantum, kept only on a keyframe that mentions both and dropped when they quantise to (0, 0). `KfKey` and `KfKeyInput` gain optional `hi`/`ho` pairs beside `ease`; nothing interpolates them. A reader older than 1.291 skips both tokens as junk and keeps the rest of the keyframe.
- A segment whose two keyframes both hold a position, with nothing between them keying `x` or `y` and at least one handle, travels along the cubic those handles make. The segment's ease is applied to arc length (a 128-chord table, cached per track), so a linear ease is a constant speed with no speed bump at a handle, which is also how lottie-web and ThorVG read Lottie's `ti`/`to`. Eased progress past either end continues along that end's tangent. Every other segment, and every track without handles, evaluates bit for bit as before.
- New barrel exports: `kfPathCurves` (a track's curved segments), `kfSubdividePath` (the handles that keep the travel on the same curve when a keyframe is written inside a curved segment, the spatial twin of `subdivideKfEase`), `kfUnprojectCentre` (the camera's centre fold run backwards, affine and tilted, so a path drawn through the projection can be edited in it), and the types `KfHandle` and `KfPathSplit`.
- `KF_MAX_CHARS` moves from 73 728 to 90 112, re-derived from the widest keyframe (333 characters with both handles).
- dotLottie writes a track with a curved segment as one combined position property with native `to`/`ti` tangents. A curved segment whose ease leaves the 0 to 1 range is written one key per frame, since players hold spatial travel at the ends of the curve. Such a track must key `x` and `y` together, or the export refuses with the layer's name. A track without handles writes the separate x and y properties it always wrote.

## 1.290.0

- Ten keyframe channels for appearance (new module `kf-look.ts`), appended to the `kf` vocabulary after `v`: `cl ca cb` fill colour and `ll la lb` stroke colour as OKLab L, a and b; `lw` stroke width and `cr` corner radius in px; `ts te` trim start and end as a fraction of the stroke's length. Each replaces the box's own field for its segment, like `z`, `w` and `h`. A colour key writes all three of its channels, so interpolation is component-wise in OKLab; the colour quantum is 0.00001, which round-trips every 8-bit sRGB colour. A reader older than 1.290 skips the new tokens and keeps the rest of the keyframe. No existing token changes meaning.
- `KF_MAX_CHARS` moves from 49 152 to 73 728, re-derived from the widest keyframe (283 characters with every channel at its widest spelling).
- New barrel exports: `KF_LOOK_CHANNELS`, `KF_FILL_CHANNELS`, `KF_STROKE_CHANNELS`, `KF_LOOK_VARS` (the `--lolly-kf-*` custom properties a posed box carries), `isKfLookChannel`, `kfLookUsed`, `kfLookPose`, `kfLookVars`, `kfColourKey`, `kfColourCss`, `kfOklabOf`, `kfTrimSpan` and `kfOutlinePath`.
- dotLottie writes native animated fill and stroke colour, stroke width, rectangle corner radius and trim paths on shape layers; colour keys are sampled once per output frame so the file keeps the OKLab blend. It refuses appearance keys on an image or Lottie clip, by name.

## 1.289.0

- `runtime.export` snapshots the authored Design document (`ExportOpts.sourceDocument`) for the still raster formats too (`png`, `jpg`/`jpeg`, `webp`, `avif`, `tiff`, `cmyk-tiff`, `bmp`, `ico`, `jxl`, `jxl-lossless`), taken at the same moment as the SVG and PDF snapshot, before `beforeExport`. A shell's export route can then read the rows the screen draws (plan 326). The web shell keeps every raster HDR request on the writer it had: the snapshot alone never moves a still raster onto the deep Design route.
- New `design-export-route.ts`: the route vocabulary the web and Node shells share. `DesignExportRoute` is `gpu`, `operations` or `compatibility`; `designExportRouteFields` gives the two flat keys a credential's `tools.lolly.export` assertion records, `route` and `renderer` (the renderer's versioned identity); `designGpuRefusals` lists what a still raster request asks for that the GPU route does not draw; `parseDesignExportRouteChoice` reads the internal `auto`/`ops`/`legacy` override. Not re-exported from `index.ts`.
- SVGZ carries Content Credentials. `embedC2pa(bytes, 'svgz')` decompresses the SVG, places the manifest with the SVG placer and compresses it again, so the hard binding covers the SVG the file decompresses to; `C2PA_FORMATS` gains `svgz`, appended last. `verifyC2pa` reads a gzip member that holds an SVG (bounded at 64 MiB decompressed) and reports `format: 'svgz'`. The C2PA specification defines the SVG embedding and no compressed form, and `c2patool` refuses `.svgz` as an unsupported type; it reads the same credential once the file is decompressed.

## 1.288.0

- Design stroke position and per-side stroke widths (new module `design-stroke.ts`). A row's `strokeAlign` is `inside`, `center` or `outside`; empty keeps the default every document drew before (inside for a box, centred for a pen path), and a board always strokes inside its page. `strokeTop`, `strokeRight`, `strokeBottom` and `strokeLeft` override `strokeW` per side on a rectangle, rounded box, pill or board; empty uses the width and 0 hides the side. The geometry is the CSS border model, which Penpot 2.19 also draws. New barrel exports `designStrokeAlign`, `designStrokeSides` and `designStrokeOutset` read the fields as the Design renderer does.
- Drawing operations: `DrawStroke.align` gains `center` and `outside`, and a new `sides` carries per-side widths (with `width` the widest); a rectangle's `DrawShape` may carry eight `corners` radii. The SVG and PDF writers draw a centred or outside box stroke with the fill inside the stroke's inner edge, per-side widths as one even-odd ring, and a closed pen path's inside or outside stroke at twice the width, clipped. The raster evaluation, and so the WebGPU page renderer, refuses these with `raster-stroke-position`. A row with neither field compiles and draws exactly as before.
- Penpot: an explicit position is written as `strokeAlignment` (`inner`, `center`, `outer`); a row with none keeps the `center` record this writer has always written. Per-side widths are written as Penpot 2.19's `strokeWidthTop`, `-Right`, `-Bottom` and `-Left`, with `strokeWidth` the top width, only when the sides differ. The file keeps the 2.17 version and migrations pin: Penpot 2.19 migrates it forward and reads the sides, 2.18 draws the top width, and 2.17 or earlier refuses a file that carries them. The import keeps a stroke's alignment as the position, without growing the box any more, and reads per-side widths; a Figma `.fig` box now brings its stroke, `strokeAlign` and individual weights.
- dotLottie refuses an outside box stroke, a pen stroke kept to one side of its outline and per-side widths, since a Lottie stroke is centred and one width all round.

## 1.287.0

- `summarizeInputDigests` (the inputs an export credential records) gives each choice a person made from a tool's own options as a readable value again: `select`, `number` (with its unit, as `summarizeInputs` writes it), `boolean` and `color`. Typed inputs (`text`, `longtext`, `url`, `date`, `time`, `datetime-local`) stay `sha256:` fingerprints, as the October 2026 change (engine 1.259) made every input, so their words are still not in the file. Profile-bound fields and inactive controls are still left out.
- New `CREDENTIAL_READABLE_TYPES` export names those four types, so the Node credential builder (`packages/node-shell/src/c2pa-opts.ts`) records the same values as the runtime.
- The web shell's Verify "Made from" panel shows a fingerprint as "Text, fingerprinted" with one line saying why, instead of printing the hash, and Recreate with these settings no longer writes a fingerprint into a text field.

## 1.286.0

- `rights-profiles`: ISC is a reviewed licence. Its one condition is the same as MIT's (the copyright line and the permission notice travel with copies), so its profile asks the same of each use and a runtime use asks nothing. `normaliseLicence` reads `ISC` and `ISC License`. `RIGHTS_RULES_VERSION` moves to `rights-rules-2026-10-30.1`, so evaluation fingerprints and recorded decisions made under the old rules no longer match, which is the intended review step.
- `parseSvgPath`: a smooth curve repeated without its letter (`s1.5 2 4 2 4-2 4-2`, and the same for `t`) now reflects the previous control point on every repeat, as SVG specifies. The repeat used to start from the current point, which put a corner in the middle of the curve: Lucide's smile came out as a V. Everything that reads path data through this parser (PDF and PPTX drawing, the raster and Lottie drawers, `host.geom`) draws such curves smoothly now.

## 1.285.0

- `checkDesignHouseRules`: the `logo-surface` finding's message gives each logo's display name from `opts.catalog.assets` (`DesignBriefCatalogV1`), in quotes, and falls back to the asset id when the catalog gives no name or no catalog is passed. The choices read as one plain list, "use A, B or C". The finding's `value` and `expected` keep the raw asset ids, so `lolly check` and MCP `lolly_check` (which pass catalog facts with names) show names in `message` while `evidence` and `suggestion` still carry the ids. Nothing else in the result changes.
- `creationFeedback` already hands its `catalog` option to the checker, so its logo findings read the same way when the caller supplies one. The web shell's Before you export card now supplies the asset names from its asset index.

## 1.284.0

- `checkDesignHouseRules` leaves out every layer Design does not draw: a layer with its own `hidden` flag (as before), and now a layer on a hidden artboard or inside a hidden group or layout container, at any depth, read from `designHierarchyIndex`, the hierarchy Design paints from. A hidden layer is also no longer read as the surface under another layer, or as an accent strip along a rounded shape. `lolly check` and MCP `lolly_check` therefore stop reporting brand findings on undrawn layers; the result shape is unchanged.
- `creationFeedback` passes the boxes straight to the checker: the copy it made to mark those layers hidden is gone, and its house-rule findings are unchanged.

## 1.283.0

Follows 1.282.0 (brand skills, PR #499), which merges first.

- `creationFeedback(boxes, rules, doc, opts)` returns one report for a Design document that informs a person or an agent while they make it and never blocks anything. It holds the house-rule findings (`checkDesignHouseRules` against the design system's rules, `brandSystemOf(doc).rules` when `rules` is undefined) and the writing score for the text the document draws (`analyzeTextSignals(text, { source: 'digital' })`: score, band, the engine's own summary sentence, the signals and the strongest flagged phrases, each with its layer id). A plain `summary` says what to revise. Rules of the `BRAND_RULE_KINDS` are left to the Usage room's examples; a kind no checker knows is listed in `unknown`.
- `designVisibleText(boxes, opts)` reads the words a Design document draws in reading order, one segment per layer, with markup dropped and composed stories read from `textDocument`. Hidden layers, members of a hidden artboard and members of a hidden group are left out and counted. Text past 65,536 characters is left out whole layers at a time and marked partial. `designWritingScore` scores those words.
- `creationFeedbackDelta(before, after, touched)` is the compact answer after one edit: the score and band (with the previous ones), house-rule findings on the touched layers that are new or say something new, how many earlier ones no longer apply, and flagged phrases in those layers.
- `checkFindingFromWritingScore(writing)` maps the score to one `verify.writing-score` check finding (`WRITING_SCORE_CODE`): `warn` at the strong band, `info` below it, never `error`. `lolly check` adds it for a document and leaves it out of the exit code.
- Pure and deterministic: no DOM, clock, network or randomness.
## 1.282.0

- Brand skills (plan 323): a brand's standards for one discipline, written as an Agent Skill and carried as a design-system asset of the new type `skill`. The catalog record is the asset's `meta.skill` (`BrandSkillMetaV1` in `@lolly-tools/core/brand-skill-v1`): an Agent Skills `name`, `description`, `discipline`, `audience` (`public` or `internal`), `status`, the brand's own `skillRevision`, and optional `appliesTo` (tools, categories, formats, media and asset families), owner, review date and reference files.
- `parseBrandSkill`, `admitBrandSkill`, `classifyBrandSkillLinks`, `brandSkillCoverage`, `exportBrandSkillFolder`, `brandSkillFreshness` and `baselineBrandSkill` read, admit, map, export and generate brand skills. Admission refuses scripts, files inside the skill other than text references, traversal, malformed UTF-8 and files over the tool-skill limits, with a reason; it never strips a file silently. An export changes the brand's body only where a link target is rewritten and lists each rewrite in a `lolly.json` companion.
- The coverage map is fixed pattern work with no model: colour values against the tokens, font names against the declared families, and lines that point at a house rule kind. Its rows say `agree`, `conflict`, `not-in-tokens`, `checked` or `guidance-only`.
- `designBrief` gains a `skills` section (the index without bodies, plus the generated baseline's name) and `coverage.skills`. `DesignBriefAssetV1` gains an optional `skill` index row.
- `@lolly-tools/core/skill-frontmatter-v1` reads Agent Skills frontmatter for tool skills and brand skills alike; the tool-skill reader now uses it, keeping its `lolly-` name prefix.
- `measureSvgFamily` and `spreadExemplars` measure an SVG asset family and pick an even spread of exemplars, for the draft conformance profile an asset-making skill exports with.
- Exports record which brand skill revisions guided an agent-made piece: `ExportOpts.brandSkills` and `ExportMeta.brandSkills` (`ExportBrandSkill`: `id`, `name`, `revision` and `sha256` as bare lowercase hex). The runtime copies the list into the auto-assembled meta under the design-system record's switch and never adds one of its own, so `_madewith=0`, `--no-madewith`, MCP `madeWith: false` and the export panel's **Design system** card leave the list out too. The record says "Guided by" and is not a check.
- The list reaches every carrier of the design-system record except the description: a `brandSkills` canonical JSON key in the `tools.lolly.export` assertion, a `lolly:BrandSkills` XMP and SVG property, and one `Guided by: <name> <revision>` PDF keyword per skill. `designRecordWords` ends in `Guided by: …` (`skills: false` leaves the skills out), and `guidedByWords`, `brandSkillRecords` and `parseBrandSkills` read and bound the list: at most 16 entries, one per id, malformed entries dropped. `readDesignRecord`, `readDesignRecordXml` and `readFileDesignRecord` return `brandSkills`; Verify shows them as **Guided by**. With no skills every output is byte-identical to before.
- MCP `lolly_render` takes `brandSkills`, the names of the brand skills the agent read and followed. The server resolves each against the profile (public skills only on a hosted server) and fails on an unknown name with the list of available names. On the browser tier only the Content Credential can carry the list, and the render warns when none is stamped.

## 1.281.0

- `PaletteSwatch` (and the SDK's `ColorPaletteSwatch`, for `host.color.paletteExport` and `paletteExportBytes`) gains three optional fields: `css`, the colour as authored; `cmyk`, a locked CMYK build in percentages; and `spot`, a locked spot ink (`name`, `book`, `finish`).
- Each format keeps what it has room for. CSS variables set a colour wider than sRGB again inside an `@supports` block that tests its own notation, since a custom property the browser cannot parse breaks rather than falling back. CSS classes declare the wider colour after the hex. Tokens JSON keeps the hex as `$value` and adds the wider colour (as a `display-p3` or `rec2020` face), the CMYK build and the spot ink under `$extensions["com.suse.lolly"]`, the shape Lolly's token reader takes back.
- `.ase` writes a CMYK lock as a CMYK swatch, a spot lock as a Spot swatch under the ink's own name (its CMYK build when it has one, else its Lab), and a colour wider than sRGB as Lab (L 0..1, a and b as they are, D50). SCSS and `.gpl` stay sRGB.
- An authored value is written only when it reaches past sRGB, and only after the engine's own parser reads it and writes it out again, so a value that is not a colour never reaches a stylesheet. A swatch with none of the three fields exports exactly the bytes it did before.

## 1.280.0

- Exports record the design system, its published version and the colourway that drew them: in the Content Credential (`designSystem`, `designSystemLabel`, `designVersion` and `themes` keys of the `tools.lolly.export` assertion, `designRecordEnvironment`), as `lolly:` XMP and SVG properties (`designRecordXml`) and as PDF keywords. Every theme choice is recorded except the light/dark one, and a kind the manifest ignores through `tokenAxes` is never recorded. The description gives the colourway beside the tool (`"Made with https://lolly.tools : Chart (Persimmon colourway)"`). On by default; `_madewith=0`, `--no-madewith`, MCP `madeWith: false` or unticking the export panel's **Design system** card leave the record out.
- `runtime.madeWith()`, `setMadeWith()`, `madeWithPreview()` and `lastExportMeta`; `ExportOpts.madeWith`; `ExportMeta.designSystem`, `designVersion` and `themes`. `readFileDesignRecord` and `designRecordWords` read a record back from a file.
- `designRecordCarrier(format, credential)` says whether a format writes the record in its own metadata, only in a Content Credential, or not at all.
- Bulk runs that show no **Design system** card or row (web Pro, Projects and 3D collection exports; the terminal app's CSV, folder, selection and render-everything exports) leave the record out. `lolly validate --rebuild` rebuilds a record-off SVG with the record off, and reports a `design-system` reason when the systems differ.

## 1.279.0

- Add optional `host.tokens.family(role?, opts?)`, which returns every colourway's colour for one role, canonical first, in the look the read resolves to. Each member carries `id`, `name`, `canonical`, `active` (the artefact's own colourway) and `value`. The list is empty when the design system has no colourway group. `withTokenSelection` scopes it to the document's choices.
- Add optional `host.tokens.axes()`, which returns every theme group with its kind, canonical option, rotation and options.
- The engine helpers `tokenFamily`, `tokenAxesOf` and `brandLeadVars` live in `token-context.ts`. Both canvas `applyBrandVars` paint `--brand-lead-1..n` and `--brand-lead-count` from `brandLeadVars`, only for a family of two or more, so a design system with one lead renders exactly as before.
- The web, CLI and hook-worker hosts answer both reads. The web Worker executor sends the token document again before the next hook runs when the runtime's token set changes; `tokensChanged` (1.278.0) and this follower share one queue, so a switch sends one document.
- Chart 1.27.0 puts the leads ahead of its categorical palette, never in its place; Audiogram 2.8.0, the visualiser schemes and Mesh Gradient 1.3.0 draw on every lead.

## 1.278.0

- A tool manifest may declare `tokenAxes`, a map from axis kind (`mode`, `colourway`, `expression`, `medium`, `contrast`, `density`, `campaign`, `brand`) to `"ignore"`. The runtime pins every theme group of an ignored kind to its canonical option at mount and on every `setTokenSelection`, before the first token read, so hooks, linked colours, canvas variables and the saved session agree. `runtime.ignoredTokenChoices` lists the requested choices the pin overrode. The decision is pure, in `tool-token-axes.ts` (`ignoresTokenAxes`, `effectiveAxisKinds`, `ignoredTokenAxes`, `pinIgnoredTokenAxes`, `describeIgnoredTokenChoice`), and the web shell, the CLI and MCP share it. No shipped tool declares `tokenAxes` yet.
- `runtime.setTokenSelection` runs `onInput` once more with the id `__tokens` after linked inputs re-resolve, whether or not the tool links anything. Its patch updates computed values only and never writes a declared input.
- `Hooks` gains optional `tokensChanged()`, called before any hook runs under a new theme choice. The web and Node Worker executors use it to send the Worker a new token snapshot (a `tokens` message in `hook-worker-core`), so isolated hooks read the new theme.
- Agenda, Chart, Diagram Builder, Gradient, Filter and Darkroom re-read design-system colours after a live switch; Record and Wayfinding Signage keep their accent linked to the design system.

## 1.277.0

- Add functions that edit an existing set of colourways: `renameColourway`, `reorderColourways`, `setCanonicalColourway`, `removeColourway` and `duplicateColourway`, plus `colourwaysEditable` (whether Lolly can add, copy and remove colourways in a document, and why not) and `colourwayRolesOf` (the roles every look links to the colourways). Each returns the edited document or the reasons it refused. A colourway's id never changes, so an artefact that stored one keeps pointing at it; a rename of an entry with no id of its own writes the old name as the id first.
- The canonical colourway stays first, so the mark and the first-option rule agree. Removing the canonical colourway is refused; removing another clears any stored choice of it, so the document falls back to the canonical colourway. Every edit checks that the remaining pairings of colourway and look resolve exactly as before.
- A colourway name has at most `MAX_COLOURWAY_NAME` (80) characters and may not repeat any theme's id or name, in any case. `liftToColourways` now applies the same rules to the canonical colourway: one named after a look (light, Dark) would have answered every theme request for that look.

## 1.276.0

- Add optional `host.fonts`. `inspect` reads a TTF, OTF or WOFF file's own tables: names, outline format, weight class and `wght` range, variation axes, named instances, mapped characters per Unicode block and the `OS/2.fsType` statement. `subset` keeps only the glyphs chosen text needs through the shell's Skera runtime, keeps glyph ids and checks the output bytes before returning them.
- Subsetting honours the font's own flags. Restricted licence embedding, no subsetting, bitmap-only embedding and a missing OS/2 table each refuse, as do outlines other than TrueType, which the pinned Skera build would drop. The Skera runtime enforces the same refusals for every caller, the PDF writer included. A subset is never a rights grant.
- The web, desktop, CLI, TUI and MCP shells attach `host.fonts`. Convert Font 1.1 reports coverage and weights and offers a subset to chosen characters.

## 1.275.0

- `host.media.trim` takes optional `output` (`clip`, `poster` or `contact-sheet`), `image`, `sheetFrames`, `rotate`, `cut` (`exact`, `reencode` or `keyframe`), `maxShortEdge` and `targetBytes`. Shells that predate them ignore the fields; the Trim tool refuses a poster or contact sheet from such a shell instead of returning a clip. An `exact` MP4 or MOV cut between key frames stays a copy with an edit list, as before; `reencode` re-encodes the picture so nothing before the start is kept. A size limit keeps a copy that already fits and never encodes above the source's own bitrate.
- `MediaTrimResult.report` says what happened to each source track (copied byte for byte, re-encoded with stable reason codes, or left out) and what was checked on the written bytes: sound against picture, which way up the picture is, declared colour information, displayed size and a size limit's outcome. `hiddenLeadIn` gives the picture a copy keeps before its start for players to skip. A track the user kept is never left out silently; the web shell refuses with the reason instead.

## 1.273.0

- No separate entry. The `host.media.trim` changes first made under this number are listed under 1.275.0.

## 1.274.0

- Add optional `host.pdf.fromImages`, which builds a PDF with one PNG or JPEG per page. JPEG data is embedded without re-encoding, camera orientation is applied, and Exif, XMP, IPTC, comments and appended pictures are left out. 8-bit PNG pixels are copied without loss; 16-bit PNGs are reduced to 8 bits per channel, PNG colour profiles are not kept, and an animated PNG is refused by name. Pages are sized from the image resolution or fitted to A4 or US Letter.
- `host.pdf.organize` results may carry an `effects` list reporting what the operation keeps, breaks or drops among bookmarks, annotations, links, form fields and signatures. When the source has no producer name or dates, the new PDF from a page operation has none either, instead of pdf-lib's own.
- An operation that copies pages no longer carries other pages into the new PDF through what the copied pages refer to. A link with an explicit destination loses it, and references to other pages, to annotations on pages that are not copied and to signature values are cut before the copy. Before, deleting a page that another page linked to left the deleted page's content in the file, and every signature value (signer, date, certificate) was kept.
- Pages 1.1 accepts images alongside PDFs, converts formats other than PNG and JPEG (and an animated PNG, to its still picture) with `host.images`, and shows the effects report before download.

## 1.272.0

- Add an LMS compatibility preset registry for course packages. Each preset is validated data that selects an existing course target and records its version, known limits, import instructions and compatibility evidence. Credentials, tenant links and vendor-specific code paths are not accepted.
- A preset shows Tested only when its evidence records import, launch, media, completion and resume for that exact target and a named LMS version. Standard targets for websites and other LMS products never show Tested, and unknown limits stay unknown.

## 1.271.0

- Web page boxes recognise Slides.com deck links and load the deck's embed form. The embed asks reveal.js to report its slide position to the page that frames it, and keeps only a private deck token, the embed style options and a reveal.js slide address from the original link.
- Add `revealDeckFrame`, which reports whether a frame's link asks a reveal.js deck for those reports. A self-hosted deck opts in with `postMessageEvents=true` in its own link.

## 1.270.0

- Add `readExtract`, which turns a content inventory into a `ReadExtractV1` (`@lolly-tools/core/read-extract-v1`): blocks in reading order per page, each naming its source object and box, bounded by a page expression and a character budget, with `next` and `from` to continue. Plain text and Markdown writers keep the source wording and mark recognised blocks.
- Content inventory text frames read from pixels carry an optional `recognition` record with the model id, character-weighted confidence, lowest line confidence and line count; the host catalogue adds the model release and languages. A page kept as one picture lists its scan text layer as one hidden frame, and slides the source marks flattened carry `flattened`. Authored text is unchanged.
- Add `scoreExtract` and the character and word error rates it uses, for measuring extraction against labelled fixtures.

## 1.269.0

- Add the export report. `verifyExport(request, bytes)` compares each requested property with a value read from the finished file: container, pixel or page size, page count, resolution, duration and frames, alpha channel, colour model, HDR signalling, Content Credentials presence, encryption and fonts. The report is bound to the output by SHA-256, and a value the bytes cannot supply is a named gap rather than a pass.
- `inspectOutput(bytes)` reads those facts with bounded readers for PNG, APNG, JPEG, WebP, GIF, TIFF, AVIF, HEIC, MP4, WebM, SVG, EPS, PDF (including compressed object streams), ZIP and BMP, in time linear in the bytes read. `exportRequestFromJob(job)` derives the request from a preflight job and never treats a manifest default as a request.
- With a bleed or print marks, a print file is compared with the sheet `computePrintGeometry` lays out: a CMYK TIFF's pixel count is the whole sheet, and a PDF or SVG that records its trim box is compared with the trim.
- Container detection and the requested-format table move into the engine (`format-sniff.ts`) so the Node output guard, the web shell and the report share one table. The Node shells keep their refusal unchanged.
- `@lolly-tools/core` 1.5 adds the `ExportReport` vocabulary beside `PreflightReport`.

## 1.268.0

- Data conversion takes explicit reading choices: one Excel worksheet by position or name (a name made only of digits that no worksheet carries is a 0-based position), or every worksheet; formula text or the results saved in the workbook; the CSV or TSV delimiter; the text encoding; and whether the first row holds headings, is data, or sits under added `Column 1`, `Column 2` headings. With no choices a file converts as before, apart from the reading fixes in the last item. `readDataOptions`, `readDataGrid` and `convertDataFile` are exported with the option lists shells offer.
- Converting every worksheet writes one file per sheet into a ZIP with `manifest.json`, which records each sheet's file, row and column counts, SHA-256 and formula counts, and lists empty or chart sheets as skipped. The workbook is unzipped once for all of its sheets; `openXlsx` in `xlsx-import.ts` returns the unzipped workbook that `readXlsx` now reads through.
- `readXlsx` accepts `cells: 'formulas'` and reports `formulaCells` and `formulaResultsKept`. A shared formula is rewritten for each cell it covers, leaving sheet names alone, including an unquoted sheet range such as `Q1:Q4!`; a formula that cannot be rewritten safely keeps its saved result and is counted.
- `readXlsx` bounds the padded grid (rows times the widest row) at 16,777,216 slots and flags a sheet cut at that bound as truncated, so a small file holding only `A1` and `XFD1048576` cannot exhaust memory once a caller raises the row limit. The default 1,000-row limit at Excel's full width fits under the bound, so default reads are unchanged.
- Conversion no longer stops an Excel sheet at 1,000 rows. It reads the whole sheet up to Excel's row limit and refuses a sheet beyond the reader's cell or padded-grid budget rather than cutting it short. CSV, TSV, Markdown and JSON tables whose padded grid would pass the same budget are refused before any padding is allocated. Text that is not valid UTF-8 is read as Windows-1252 instead of gaining replacement characters, a UTF-16 byte order mark is honoured, automatic splitting recognises semicolon-separated files, and a quoted CSV value keeps its line breaks.

## 1.267.0

- Add `penpotSvgLayoutFindings`. Flex and grid layouts declared in the page SVGs of a legacy Penpot zip export produce one `penpot.layout.svg-static` finding per container, with its Penpot layer name. Those pages import at their exported positions without layout rules. An SVG without layout metadata, such as a board exported from Penpot as SVG, produces no finding and no layout is inferred from how its artwork is arranged.
- Export the `LayoutFinding` and `PenpotSvgLayout` types from the engine barrel.

## 1.266.0

- Outline Design underline in shared SVG, SVGZ and PDF drawing. The line follows the Design HTML reference's CSS auto placement, thickness and pixel rounding, and skip-ink clears it around each cluster outline returned by `text.toPath`, cut on whole pixels. CJK, Hangul, slashes and low lines keep the line, and decorated spaces that hang at a wrap are underlined in their own colour. A host without clusters, an unreadable outline or an unjudged pictograph retains the `text-decoration` finding.
- The internal Design raster path refuses underlined or struck words with `raster-decoration`, since it fills only their glyphs.
- Drawn Design text lines carry the decorated spaces that hang past the line end as an optional `hanging` list.

## 1.265.0

- Theme groups can say what they mean. A `$themes` entry may carry `$extensions['com.suse.lolly'].axis` with a `kind` (`mode`, `colourway`, `expression`, `medium`, `contrast`, `density`, `campaign` or `brand`), `canonical`, `rotation` and a date `window`; a document whose themes cannot carry extensions may state the group facts once in a root `themeAxes` map. `TokenSelection.groups[]` gains optional `kind` and `canonical`, and `themes()` entries gain optional `id` and `kind`, plus `canonical: true` on the canonical theme of a group that declares a kind. A group with no kind, or one this version does not know, resolves exactly as before. New module `token-axes.ts`: `readTokenAxes`, `axisOfKind`, `modeAxis`, `ROTATION_POLICIES`. `TOKEN_AXIS_KINDS` is the shared list in `@lolly-tools/core`.
- Colourways: several lead colours in one design system, chosen per artefact. New module `colourway.ts`. A colourway set holds `color.colourway.<look>.<role>` and the light and dark sets link `color.semantic.primary`, `on-primary` and `secondary` (and optionally `surface`) to it, so every pairing of look and colourway resolves through ordinary aliases. `liftToColourways` moves a single-lead system's current colours into a canonical colourway and refuses the edit unless every token resolves exactly as before in every look, under every combination of the other theme groups (up to 256 selections); `addColourway` adds one, refuses files that encode colourways another way, keeps every existing pairing unchanged and checks that every role of every pairing resolves; `colourwayFamily` lists every lead for a role, canonical first; `pickColourway` resolves the `canonical`, `cycle`, `by-key`, `shuffle` and `by-date` policies from a caller-supplied index, seed, key or date, with no clock or random source; `withColourway` merges the pick into a selection. A colourway id may not repeat any theme id in the document. `deriveColourwaySlots` in `brand-derive.ts` gives the primary, on-primary and secondary a lead fills in one look, identical to what `deriveBrandTokens` gives the same colour.
- **Behaviour change:** a `theme` request now decides only the groups that declare that theme. For every other group the order is its entry in an explicit `selection` when one is given (a given selection replaces the stored choices whole), otherwise the document's stored choice; then `activeThemes`; then the group's canonical option, which is its first unless one is marked canonical. Before, `colors({ theme: 'light' })` reset every other group to its first option, so deck-studio, diagram-builder, rebrand-deck and multi-page-pdf drew the first option of any second group whatever the artefact chose. `withTokenSelection` keeps the document's choices under a theme call for the same reason. A theme that no group declares is reported and changes nothing else (it used to reset every group). A theme and an explicit selection that disagree about the same group now resolve to the theme. A document with one theme group resolves exactly as before whenever the theme it is asked for is one of that group's options and no conflicting selection is passed; every pack Lolly ships qualifies.
- The web shell's app chrome reads tokens through `chromeTokens()` (`shells/web/src/brand-vars.ts`), which pins every theme group except the light/dark one to its canonical theme, whether or not the group declares a kind, so an artefact's colourway (or any other theme choice on its route) never reaches the app accent, favicon or logo tint. Without it the theme-request change above would have let a route's `_themes` choice reach the chrome. A design system with a single theme group gets no pin and is read exactly as before.
- The Penpot token writer opens each theme group on its canonical theme (the one marked canonical, else the first) when nothing chose one, so a colourway group's set is on when the file opens and the light and dark links into it resolve. One-group documents are unchanged. Theme `$extensions` are not written, because Penpot's theme record has no place for them; a colourway group reaches Penpot as a plain theme group.
- The design brief lists colourways under `colourways` (group, canonical, rotation and each option's primary, on-primary, secondary and surface per look) and keeps them out of `themes`; the token compatibility report gives each theme its group's `kind`; `lolly check` checks in looks only, not colourways. The CLI's `--themes` gives every run an explicit selection: each group's canonical option, then a saved session's own choices, then the named theme for its group. So `--themes=all` exports each look once in the session's colourway or the canonical one, and a design system with only colourways exports each colourway.

## 1.264.0

- Supported DOCX metadata cleanup can also remove selected Template, HyperlinkBase, Application, AppVersion and document statistics (TotalTime, Pages, Words, Characters, CharactersWithSpaces, Lines and Paragraphs) from the canonical extended-properties part. Source-range deletion keeps other application properties, package declarations and unrelated ZIP members, and each copy is inspected again. Strip Hidden Data 1.4 shows the new choices in the existing review and copy flow.
- Word fields that show one of these values (TEMPLATE, EDITTIME, NUMPAGES, NUMWORDS, NUMCHARS) keep that property, and link fields or relative external links keep HyperlinkBase. Files with chart parts, DrawingML or VML drawings or embedded objects keep Application and AppVersion, because some readers choose chart and drawing compatibility behaviour from them. Kept properties are not offered for removal, so the Prepare default selection and the CLI bulk flags never include them; the inspection lists what was kept. DOCPROPERTY fields, bound controls and structured or duplicated values remain inspect-only. Limitations explain that an attached template link stays in the document settings.

## 1.263.0

- Composed paragraphs can link a whole typography token. Font, size, weight, tracking and line height apply together, and link, Make custom and Restore are each one undo step. Linking clears size, weight, tracking and font overrides inside the linked paragraphs in the same step; italic runs take the pinned italic face. A named character style that sets its own size, weight, tracking or font keeps that value and does not make the link custom.
- The link records the exact font faces it uses as document font resources pinned by content digest, keyed by family and weight for each slant. Theme refresh applies new values only when every face they need was pinned for the link; otherwise the text keeps its last values and the link reports the missing face. Shells pin faces at the token's exact weight and slant and refuse a nearer weight or another family.
- Token dimensions may now be zero or negative where the consumer range allows, so typography tokens with zero or negative letter spacing link instead of being refused.

## 1.262.0

- Preserve selected-file identity in versioned resource dependencies and collect source credentials by the exact version used in an export.
- Design layouts state one participation rule for hidden and timed members. Only a hidden member, its hidden owners and absolute placement leave flex or grid flow. Start, duration, lane, cuts, Enter, Exit, build steps and keyframes are paint-time state, so a timed member keeps its slot at every playhead position and build step, and timing edits do no layout work.
- A hidden layout container keeps its stored size instead of collapsing Hug sizing around the members hidden with it, matching hidden groups. Visible layouts are unchanged.

## 1.261.0

- Add managed certificate enrollment, CSR and key proof validation, independently configured issuer trust, and signed certificate status checks. Existing certificate APIs keep their supported signatures.
- Add optional personal-data sharing metadata. Generated share links review declared personal and profile-bound fields while raw URL parsing and CLI input contracts keep their existing behavior.
- Extend signed catalog resource verification to published previews and dependent tool files.

## 1.260.0

- Add an optional isolated-public capture mode. Strict tool execution requires a host that supplies a disposable browser profile and checked public networking; unsupported hosts refuse that mode.
- Export credentials record input fingerprints by default. Hidden and profile-bound inputs are omitted, and text edits retain action metadata without a text sample.
- Validate colour values before they enter input models, updates and cached token values. Hosted asset reads use checked public HTTP connections with bounded redirects, deadlines and response sizes.

## 1.259.0

- Supported DOCX metadata cleanup can remove selected Company and Manager string properties from the canonical extended-properties part. Namespace and source-range deletion retain other application properties, package declarations and unrelated ZIP members. Strip Hidden Data 1.3 exposes the selections through the existing review and copy flow.
- Extended digital-signature data, duplicate or structured approved values, malformed package declarations and property-dependent Word fields or bound controls remain inspect-only. Copies are inspected again; property comparison includes these fields while preserving private report defaults. Existing unsupported Office formats and hidden content remain outside cleanup.

## 1.258.0

- Design layers can link Enter duration and geometry easing to one zero-delay transition token. Compatible values apply together, preserve token references through save and reload, and support per-field custom values and whole-transition Restore in one undo step.
- Transition refresh validates the complete source and every active target before writing. Invalid sources retain cached values, and pending inspector actions are cancelled when the inspector closes or selection changes. Opacity keeps its existing preset easing.

## 1.257.0

- Design 1.50 supports group fill sizing through the modern Penpot solver and intrinsic bounds for group Hug sizing. Descendant transforms remain derived geometry; a resize that would require skew is refused atomically.
- Group opacity and blend modes remain editable through nested compositing, including Penpot imports and exports. SVG retains group scopes; PDF pages with collective group effects use a faithful raster fallback and refuse when that fallback is disabled.
- Saved group effects and non-fixed group sizing require `.lolly` reader 8. Ordinary groups, named pages and legacy flat documents retain their prior reader gates.

## 1.256.0

- Shared comparison accepts raw YAML snapshots and parses one bounded YAML 1.2 data document before using the existing structure comparator. Mapping keys match by name; arrays retain their selected ordering rule. Comments and formatting remain available through Text comparison.
- Guarded parsing refuses tags, directives, anchors, aliases, merge keys, duplicate or non-string mapping keys, unsafe numbers and unsupported or over-budget content. Refusals remain incomplete and cannot establish equality. Sources stay unchanged; reports keep their private default.

## 1.255.0

- Add local runtime view state to hook contexts. `setViewState` refreshes computed rendering while preserving canonical inputs; saved values, undo history and collaboration records keep the complete document.
- Add bounded Design hierarchy indexing, validation, legacy group migration and reparenting. Design 1.49 adds named pages and stable nested group nodes, shared by the canvas, navigator and native Penpot import/export. Group descendants retain document coordinates. Only the active editor page is painted; detached exports render all pages.
- Layout groups participate as one fixed-size flow item. Unsupported group compositing imports as a vector asset when the existing serializer can preserve appearance; other unsupported composite groups are refused with a visible explanation.

## 1.254.0

- Shared immutable comparison adds tables and extracted document units through the existing Compare API. Unique sheet and column labels align by name; row keys are explicitly selected, while missing, blank or duplicate keys retain positional comparison with an explanation.
- Retained document IDs support moves. Exact extracted-text anchors locate insertions and removals, and unmatched units disclose positional pairing. Page, slide, block and cell locations remain attached to each source. Work, text, cells and details are bounded; incomplete sources cannot establish equality. Appearance and source dependencies remain outside this content comparison.

## 1.253.0

- Add bounded border-token consumer adapters for colour, absolute width and solid, dashed or dotted stroke style. Active border properties refresh together; incompatible source values retain the complete cached border. Relative widths and custom stroke styles remain unsupported.
- Design 1.48 links whole borders and individual stroke styles through the existing selection and undo path. Dash arrays and authored dash/gap lengths clear with the link, remain custom after local edits, and restore in the same transaction. Scalar rendering, saved URLs and portable token metadata remain compatible with earlier hosts.

## 1.252.0

- Add guarded removal of selected DOCX core and custom properties through Prepare, Strip Hidden Data and the CLI. Property elements are removed by namespace and source range; unrelated ZIP members, property parts, relationships and package declarations are retained. Copies are inspected again and summary reports omit private values and paths.
- Add optional preparation property actions and stable property identities. Supported DOCX operations use the shared property comparison with explicit limits; document appearance is not certified. Macro-enabled, signed, encrypted, malformed, over-budget, renamed and nested packages remain inspect-only, as do files with property-dependent Word fields or XML-bound content controls.

## 1.251.0

- Add bounded, read-only DOCX/PPTX/XLSX package inspection through Prepare for sharing: document properties, comments and authors, tracked changes, notes, hidden-content markers, relationships, connections, cache surfaces and embedded objects. Shared ZIP and XML budgets retain unsupported, encrypted, malformed and active content without execution or external lookup.
- Add optional `readOnly` fields to preparation findings, groups and scopes. Apply refuses unsupported replacements and package-part removal; retained Office findings remain in content-free summary counts. Strip Hidden Data uses the same census and refuses cleaned Office/archive exports, including renamed Office packages.

## 1.250.0

- Design token consumers can project typography and a single shadow into existing scalar properties, serialize 2 to 12 sRGB gradient stops as a rightward linear gradient, and adapt duration units and cubic Bezier controls. Unrepresentable values retain their cached literal with a reason. Each property keeps its own reference and adapter through local overrides and reopening.
- Portable paragraph settings add bounded `tokenLinks` metadata. Paragraph spacing, indents and line height refresh through the shared runtime before composition and export. Selected paragraphs keep their other links when a new property is linked.
- Design 1.47 exposes whole typography and shadow actions for legacy layers, gradient links, duration and easing links, and paragraph token controls for composed text. Whole typography on composed text remains pending font-resource integration.

## 1.249.0

- Add the optional `host.layout.evaluate` capability. Design flex and grid rules use the newer Penpot Rust implementation pinned to `10955f17e27943429a10e90360d0404e3f56e27c`, compiled as a bounded, import-free WASM kernel. Authored rows and grid tracks remain separate from evaluated geometry.
- Design 1.46 appends dynamic layout fields and a grid-track collection. Existing compact URL field positions stay fixed.

## 1.248.0

- Outline Design strike-through with ascent from the resolved HarfBuzz font instance and the Design HTML reference's CSS auto policy. SVG and PDF share its validated geometry; missing metrics and underline retain explicit findings.
- Keep admitted Design PDF finishing and encryption failures fatal through CLI renderer and HTML fallback, with their original message and cause.
- Carry authored Design snapshots into SVGZ exports. The CLI shares SVG admission and finishing before compression; failed `beforeExport` hooks remain fatal through renderer fallback, and later valid exports can recover.
- Update Handlebars to 4.7.10 to fix the template compiler's JavaScript injection advisories.
- Add `present-interact.ts`: bounded, whitelisted presentation options, depth and stop resolution, and automatic scrolling sampled through the engine's easing functions. The module is pure and supplies the same authored interpretation to the editor and presenter. Unknown or duplicate wire keys refuse the whole option record; percent, pixel and fragment stops retain their distinct meanings.
- Design 1.45 appends the interactive focus step and options at box slots 119 and 120. Existing compact URLs retain every earlier position. Rendered web markers carry escaped, inert interaction attributes; shells choose whether to load or drive a page.

## 1.247.0

- One geometry answer in every JavaScript engine (plan 295, geometry revision `geom-portable-v1`). The geometry (`geom/*`, `svg-path.ts`, `vector-paint.ts`) takes its scalar maths from `geom/portable-math.ts` instead of `Math`: `hypot` is V8's two-argument formula written out, and `sin`, `cos`, `tan`, `acos`, `cbrt`, `log2`, `atan2` and `pow` come from a 16,461-byte import-free WebAssembly module embedded in `geom/portable-math-wasm.ts` and compiled on first use. Node, Chromium, Firefox and WebKit then return the same bits for the same paths. On V8 a few results move in the last bit (of about 4,100 seeded inputs per function: sin 49, cos 50, tan 44, acos 21, cbrt 317, atan2 3; `hypot` and `log2` are unchanged). A host without WebAssembly cannot run these geometry calls.
- `makeGeomApi(operations?)` takes an optional, frozen set of numerical dependencies (`GeometryOperations` in `geom/operations.ts`: `clipping` and `fitting`). Boolean, offset and stroke calls route curve-pair clipping and offset fitting through them, passing the engine's own `CLIP_BUDGET`, `OVERRUN_BUDGET` and `SCAN_LIMITS` on each request, and a dependency's `GeometryOperationError` comes back as an ordinary geom failure with its code. With no dependencies the TypeScript reference runs as before; the web, CLI, TUI and MCP hosts supply the portable WASM kernels from `@lolly-tools/node-shell` by default and fall back to the reference with a warning when the kernels cannot load. `createHookWorkerCore` accepts a shell-prepared `geom` for its worker realm.
- Geometry internals split into separate modules with no geometry test expectation changed: `geom/offset-source.ts` (exact offset points and directions), `geom/offset-error.ts` (independent offset verification), `geom/near-pieces.ts` (ordered curve-proximity candidates), `geom/ray-cast.ts` (ordered indexed ray casting) and `geom-nearest-cache.ts` (a bounded cache of parsed paths for repeated `nearest` calls).
- Design drawing operations (plan 295, phase 3). `design-draw.ts` compiles authored Design rows into drawing operations with the Design renderer's semantics (`compileDesignRow`, `compileDesignDraw`; `DESIGN_DRAW_VERSION` 0, engine-internal and never persisted) and reports what it cannot carry as findings per row. `design-draw-svg.ts` writes them as SVG, `design-draw-pdf.ts` as a PDF 1.7 file with no embedded fonts, and `design-page-svg.ts` (`designPageSvg`, `designPagesPdf`) exports a whole frame from `ExportOpts.sourceDocument`, with text laid out by the engine's measure (outlined through `host.text` when the caller asks for paths, live text otherwise) and pictures embedded. `frame-preview-svg.ts` now draws through the same compile. `draw-color.ts` holds the shared colour reading; `parsePenpotColor` is still exported from `penpot-file.ts`.
- Text for the drawing operations: `drawDesignText` returns each laid-out line's baseline, left edge and runs; `textMeasureSpecOfRow` now lives in the engine; `createHostTextShaper` and `sfntVerticalMetrics` (`text-shaper-host.ts`) build the measure's shaper over the host's HarfBuzz for every shell. All are exported from the barrel.
- A Design `svg` or `pdf` export now carries `sourceDocument`, a frozen copy of the authored values, without the size defaults the Lottie and HTML exports add. The web and CLI shells draw a frame from the operations when the compile reports no findings and use the DOM walker otherwise, logging the reasons.

## 1.246.0

- Add `rondo-source.ts` (plan 301): a rondocode song (github.com/vijaypemmaraju/rondocode, MIT) as an asset of format `rondo`. `rondoFromFile` reads a `.rondo` file (rondo-language source) or a `.rondo.json` file (rondocode's own project export or the canonical form), `rondoFromShareLink` reads a `https://rondocode.com/#s=` link under all three of its schemes (dictionary-primed raw DEFLATE, raw DEFLATE, uncompressed; the dictionary is generated from the vendored upstream into `rondo-share-dict.ts`), and `rondoSourceBytes` writes the canonical `RondoSourceV1` (`schemaVersion`, `format`, `name`, `lang`, `code`), which rondocode still imports. Every path is bounded before it allocates, and an inflate that fills its ceiling is refused rather than read truncated. The module reads and never runs a song: rendering is a shell's, through `packages/rondo`, which evaluates the song in the `vm` execution class and hands only validated data to upstream's DSP.
- `AudioAPI.decode?(src, { seconds })` (core host-v1, optional, additive): decode a source to PCM, or render it when the audio is computed (a rondocode song, a ZzFXM song, a tracker module). The result carries `findings`, the parts the shell could not play named with a reason, and `run`, the execution class and renderer version for a computed source.
- `host.models` (core host-v1, optional, additive; `ModelsAPI`, plan 301 phase F): `files(family, paths, opts?)` hands a tool the bytes of named files of an on-device model family, offering the download in place first. A decline or a forbidding AI policy resolves `null`; a family tools may not read, or a path outside the family, is refused by name. Only `sing` is readable: rondocode's singing models, plus `runtime/<file>` for the onnxruntime-web WebAssembly binary the shell runs, for the Rondocode editor frame, whose opaque origin cannot reach either. The web and desktop shells provide it; the Node shells do not.
- Add `rondo-provenance.ts` (plan 301): what a file made from a rondocode song says about itself, as Andy approved on 2026-10-08. `rondoSongIngredient` is the C2PA source ingredient for a song used in an export (the hash of its canonical bytes, the `vm` execution class, the renderer version and seed, the parts the render could not play); `rondoCreatedAction` and `rondoDeclaration` are the created step and the ICMT text for a file whose essence is one song's render. A render with no singing is `algorithmicMedia` (the new `ALGORITHMIC_SOURCE_TYPE` in `c2pa.ts`, which the read side does not flag as AI); a file with synthesised singing is `compositeWithTrainedAlgorithmicMedia` and lists the sung parts and the models. Pure: shells hash, sign and embed.
- `rondo-provenance.ts`: `rondoSongIngredient({ name, hash, facts })` now records the song's digest as the ingredient's `instanceID` (`sha256:<hex>`, `rondoSourceId`) instead of a `hash` with no URL, which the C2PA writer refuses (a source ingredient binds its bytes with a URL and a hash together, or neither) so the whole credential would have been lost. The `size` and `instanceId` arguments are gone. Added `rondoRenderFacts(run, findings)` and `rondoSilentParts(findings)` (the `vm` path's facts: silent parts from `rondo.part.*` findings, never sung parts), `isRondoSongIngredient` (recognise a song in a credential read back), `uniqueRondoIngredients` (one per song) and `rondoRecordedSentence` (the terminal's and the MCP result's wording, said only after a readback). The web export mix, the export bar's soundtrack, `lolly mix` and the MCP server's re-sign over its browser tier write these ingredients (Andy, 2026-10-08).
- Add `rondo-sign.ts` (plan 301, not on the barrel): `signRondoFile(bytes, format, { song, name, facts, signer?, dates? })` writes what `rondo-provenance.ts` words into a file rendered from a song, the way a generated voice clip is signed: for WAV the declaration goes into the RIFF comment first, then the created step and the song's source ingredient are signed into the container as the last byte operation. `canSignRondo(format)` says whether a format has a credential placer; any other format is refused rather than reported as signed. Core host-v1 (additive): `C2paSignOpts.rondo` (`C2paRondoFile`: the song's canonical bytes, its name and the render facts) asks a shell's `host.c2pa.sign` for exactly that record; the web shell and the CLI sign with the enrolled identity when there is one, else the ephemeral signer. The Rondocode utility signs every audio file it writes this way.
- `AudioCleanOpts.output` (core host-v1, additive) adds `flac` (lossless) and `ogg` (Opus in an Ogg file, the `.opus` file; `opus` stays Opus in WebM), and `AudioCleanResult.format` follows. A shell without an encoder for a format rejects by name.
- `AssetsAPI.add?({ name, bytes, mime? })` (core host-v1, optional, additive): save a file the person made with a tool into their Assets, through the same ingest as an upload. Shells refuse a call that does not follow the person's action and rate-limit saves; the web shell confirms each save with an Undo.

## 1.245.0

- Add supported static IDML and Premiere-compatible XML plus media exports for authored Design documents. Both use the same source snapshot on web and CLI, include readable attribution companions, and refuse features they cannot represent.
- Add bounded Camera Raw XMP settings and Final Cut Pro 7 XML readers with shell-supplied XML parsing. Preset mapping targets existing Darkroom inputs. Timeline interchange retains rational frame counts and reports missing media and losses when mapped to Design.
- Add Lab to the layered preview colour-mode contract. Shells can use the shared PhotoCraft WASM adapter for 32-bit and Lab PSD/PSB files while preserving source bytes through a separate no-edit writer.

## 1.244.0

- Compose and suggest fixes (plan 291 M4). A slot may give `para` and `join` together: the picked paragraphs' lines run into one, and `suggestComposeSlides` writes that form when the smaller paragraphs of a heading set at two sizes have more hand-broken lines than their slot holds at its smallest size. A grid read whose cells are numbered 1 to N in reading order drops the counters as decorative numbering, as a numbered row already did. Over a measured photograph, a text slot whose ink falls short of 3:1 (large text) or 4.5:1 against the median light under it gets a `compose.text.photo-contrast` note; `DesignComposeContext.photoSurface.luminanceUnder` may return `mid`, the median. A generic "Reworded" edit for a source line that an accent or sentence-case edit already explains is dropped, and an accent edit's result is the line as the cased slot reads it. Speaker notes: an empty line inside a notes paragraph is written in the notes text as a line holding one no-break space, which the PPTX notes writer emits as two `a:br` in a row, and the inventory's `notes.text` takes that authoring form (paragraphs a blank line apart).
- Compose follows every theme (plan 291 M4, section 6). `DesignComposeContext.themeTokens` (additive) carries the tokens of each theme the spec names; with it and `tokens`, a composed document for several themes links an ink the master takes from a colour that never changes, on a ground that follows the theme, to the theme's own ink of that colour that reads on the ground in every theme (`color.semantic.text`, then the role inks); links a light ground taken from a constant to `color.semantic.surface` or `color.role.alt-surface`, else holds an ink that would stop reading on it at the master's colour; and holds a slide that is dark by design (an archetype with a dark ground and no `variantOf`) at the master's colours, each link moved to a token of the same colour that never changes, or dropped. Accent emphasis is a run linked to `color.role.accent-ink` (or the first accent token that reads in every theme). A slot's colour reference and `{@path …|}` runs are lowered to literals plus links at compose time, replacing the master's link, and one that does not resolve is refused at the slot. The report adds `compose.theme.linked`, `compose.theme.held`, `compose.theme.ink-held` and `compose.theme.ink-fixed`. `withoutRunRefs(text)` takes the `@path` tokens out of run heads, so a one-theme run is compared with the source and measured by its words. `checkFidelity` never reports a declared edit as unmatched when its source is text the comparison does not count (an icon-font glyph name, a page number, a footer).
- Add `photo-look.ts` (plan 291 W7): brand photo looks baked into pixels. `applyPhotoLook(rgba, width, height, look, { theme, lut })` applies a photo treatment in place: the new `gradient-map` kind is Filter's OKLab gradient map (each pixel's OKLab lightness picks a colour from a 256-entry table of stops, blended by `amount`, after Filter's `contrast` and `lightness` grade), ported so it gives Filter's bytes (tests/photo-look-drift.test.ts); the new `lut` kind applies a catalog .cube through `applyLutFrame`; `greyscale` and `duotone` bake as their SVG filters do. The colour core uses only add, subtract, multiply and divide (cube, square and fifth roots by fixed Newton steps, the sRGB decode built from them), so V8 and JavaScriptCore give the same bytes. A look may carry `themes` variants merged over its base (`resolvePhotoLook`); `photoLookThemeKey` gives the variant a token selection activates and `photoLookCacheKey` the key a bridge caches one bake under (`user:<base>:<ver>:look:<id>:<defHash>:<themeKey>`). `PhotoTreatment` gains the `gradient-map` and `lut` kinds and the `stops`, `amount`, `contrast`, `lightness`, `lut` and `themes` fields, all additive (an older reader drops a kind it does not know); `treatmentFilterSvg` previews a gradient map as a sampled table. `derivePhotoTreatmentsDoc` adds a neutral `tone` look with a dark variant to every derived pack. The runtime and `withTokenSelection` pass the document's theme choice to `host.assets.get` as `tokenSelection` (core `AssetsAPI.get` opts, additive), so a theme switch re-bakes only the looks with a variant for it. `checkBrandDesign` reports an upload whose look the design system does not declare.
- Photo look fixes (plan 291 M4). With no explicit theme choice, the runtime reads a treated picture (`?treatment=`) with the token selection the design system resolves to (its stored `activeThemeSelection` or `activeThemes`, from `host.tokens.snapshot()` or `inspect()`), so a system stored on dark bakes the dark grade under its dark tokens. The catalog reader refuses a gradient map whose effective stop positions run backwards (an unplaced stop sits at its even share). `photoLookPreviewTable` applies the look's contrast and lightness grade, so the filter preview of a grey matches the bake within a step. The derived `tone` look ends at a soft light tone (L 0.76) instead of paper, so white type over a sky stays legible, and its dark variant is clearly darker.
- Rebrand reads Photoshop documents (plans/289 D2). The `rebrand-v1` contract adds the `psd` source kind and a `feature-dropped` source warning, for a property the reader could not carry onto an object it kept (a layer effect, an adjustment layer, a second type size); both schemas follow. A compile reports `feature-dropped` as `object.transformed`, because the object stays and only a property is lost.
- Add `guided-matte.ts` (plans/289 M4): the guided filter from Compositor's GuidedMatte.swift (MIT), in its fast form (coefficients worked out small, applied to the full-size photo) with an RGB guide, and blended by local texture so a flat background keeps the model's edge instead of gaining a halo; edge shift and contrast; and `resizeMask`, the one mask scaler both mattes use. The `MatteOpts.refine` field (core host-v1) turns it on or off per run, and each matte model states its own default (`refineByDefault`: on for U²-Net lite, off for MODNet).
- Add `heal.ts` (plans/289 M4): Compositor's spot healing (MIT), Content-Aware, Proximity Match and Create Texture, with the membrane blend, ported line for line and held to the C by goldens the C itself wrote (`scripts/build-heal-goldens.ts`, `tests/fixtures/heal/`). `spotHealPremultiplied` keeps the C's contract; `healFrame` takes a straight-alpha frame, heals each painted area on its own and leaves every unpainted byte as it was. Exported from the index beside `inpaintTelea`.
- Add `psd-outline.ts`: Photoshop vector outlines turned one way so the non-zero rule draws their union, merged into one outline with `selfUnion` when the shape has a stroke, and written as SVG path data. The Design import and the Rebrand reader share the module, so a Photoshop shape is the same shape on both routes.
- A content-sized layout component (`withSlideLayoutComponents`, the `flow-cards-*` and `flow-columns-*` recipes) sets its labels in the master's own label weight instead of a fixed 700, so the SUSE master's Medium 500 labels (plans/291 D6, SUSE master 1.4.0) carry into generated cards and columns. A master with no weighted label still gives 700.
- Add `forensic/design.ts` (plans/291 W1): `designForensicPages(boxes, opts)` builds one Verify page per Design artboard from the authored geometry (method `source-geometry`, no OCR), with the renderer's own defaults where a row leaves a field out (size 48, padding 8, line height 1.12, centred, middle; corners only on `rounded` and `pill`). Text lines are estimated in reading order with Design markup taken out and list numbers kept; a rounded, opaque panel with a thin saturated strip on any of its four edges, from a box or a straight rule, is a card. Every line and card box is recorded in `refs` against its layer ids, and a page whose text could not all be read (a composed story with no text document, a page budget) is marked incomplete. Exported through `forensic.ts`.
- Add `design-check.ts` (plans/291 W1): mappers from the structure check, the mounted audit, the brand check, the house rules and Verify to the core `CheckFindingV1` (stable dotted codes such as `brand.color.review`, `brand.rule.text-weight` and `verify.fingernail-card`, the layer, artboard-local box and JSON pointer), the English the app shows for mounted and brand findings (`mountedFindingMessage`, `brandFindingMessage`, held to the web copy by `tests/check-messages.test.ts`), and `verifyDesignDocument`, which runs the forensic rules over a document's pages and maps each observation back to its layers.
- Add `content-inventory.ts` (plans/291 W2): `inventoryFromSource(source, census, opts)` projects a read rebrand source deck and its census into the core `ContentInventoryV1`: per slide the text frames in reading order with a role (placeholder, then census class, then short all-caps lines and lone numbers as `label`, citations and small print as `caption`, icon-font glyph names as `other`), runs with resolved colour, face and weight, speaker notes as paragraphs with their line breaks kept apart, pictures by content hash with a kind (photo, icon, logo, background, picture) and crop, tables, charts and every object's class. Pure; the host passes media facts, notes paragraphs and crops. `lolly read` and `lolly_read` use the projection through `@lolly-tools/node-shell/content-inventory`.
- `readPptx` slides carry `notesParas` beside `notes` (plans/291 W2): the same speaker notes as paragraphs, each `a:br` a `{ text: '\n' }` run inside its paragraph, so a reader can tell a paragraph end from a line break. Additive; `notes` is unchanged.
- Add `check-fidelity.ts` (plans/291 W1): `checkFidelity(inventory, boxes)` compares a recreation with its content inventory, listing source strings the result does not carry, strings it carries in edited form, speaker notes missing from the artboards' `notes`, and a changed slide count or order. Decoration, logos, page numbers, dates, footers and repeated template text are not content.
- `checkFidelity` matches each slide against its own artboard first and uses up each occurrence it finds, so a string repeated on several slides must reach each of their artboards; a copy found only on another artboard is `fidelity.text.moved` (`info`). `&` reads as `and` and -ise/-yse spellings fold into -ize/-yze, so those house-style edits are edits, not losses. The comparison works from per-artboard indexes and stops at `FIDELITY_MAX_SOURCE_STRINGS`, `FIDELITY_MAX_RESULT_LINES` and a work budget, reporting `fidelity.coverage.partial` (`warn`) past any of them. `opts.edits` and `parseFidelityEdits` take declared deliberate edits: their findings stay as `info` with `evidence.excepted`, listed in the new optional `fidelity.excepted` of the core `CheckFidelityV1` (`CheckFidelityEditV1`, `CheckFidelityExceptedV1`).
- `designLayerLookup` clamps a negative width or height to 0, so a finding box always fits `check-report-v1`. The Verify colour reader bounds a paint value to 256 characters and no longer backtracks on an unclosed `var()` fallback.
- Add `design-brief.ts` (plans/291 W3): `designBrief(doc, catalog, {name, theme})` wraps `brandContext` and keeps every key it returns, adding `themes` (semantic slots per theme), `combinations` (the approved pairings a token declares under `combinations`, or pairs derived from the semantic slots by contrast and labelled so), `type` (families, the master's scale and per-role sizes, weights and alignments), `logos` (the master's mark per surface and every variant with its surface), `icons` (ids, two-colour themes with the surfaces each suits, declared or measured), `media` (families with licences, treatments), `master` (archetypes with slot boxes in px) and `houseRules`, each with a `coverage` entry. Catalog facts arrive as data (`DesignBriefCatalogV1`); `brandCheckCatalog` turns them into the brand check's options.
- Add `design-house-rules.ts` (plans/291 W3): `checkDesignHouseRules(boxes, rules, doc, opts)` evaluates the `BrandRuleV1` kinds `text-weight`, `text-align`, `text-case`, `color-pairing`, `stroke-on-rounded`, `dash-reserved` and `logo-surface` layer by layer, with the renderer's defaults for absent fields (weight 700, centred) and the surface under a layer taken in paint order. A rule of another kind, or with parameters it cannot read, is listed as unknown and never passes. The kinds stay out of `BRAND_RULE_KINDS`, which serves the example adapters the console shares.
- `checkBrandDesign` takes optional catalog facts (`assets`, `iconThemes`, `treatments`): a catalog id is a known asset with its `?theme=` or `?treatment=` modifier stripped, and an undeclared modifier is an unknown reference. Uploaded media (`user/...` ids, or a ref whose `source` is `user`) is counted in `uploads` and never reviewed as a catalog asset.
- `checkBrandDesign` counts a colour with an alpha channel whose opaque base is a palette colour (`#13294bcc`, a brand navy scrim) as that palette colour (plans/291 M3b). Any other translucent colour is still unknown, since its look depends on what is drawn under it.
- The token schema accepts document-level `$extensions` (vendor data such as the brand system), which it used to read as a token group.
- Add `psd-adjustments.ts` (plans/289 M3): Photoshop's Levels, Curves, Hue/Saturation, Brightness/Contrast (the modern `CgEd` values first, `brit` for older files), Exposure, Invert, Color Balance and Black & White read as values from their tagged blocks, after Composa's PsdAdjustments.cs (MIT). `PsdLayerSemantics` gains `adjustmentValue` and `adjustmentMask` (`none`, `hidden` or `partial`, from the layer's raster or vector mask over the canvas); the existing `adjustment` name and note are unchanged. `writePsd` takes an optional raster layer `mask`; a file written without one is byte-identical to before.
- Add `design-layer-ops.ts` (plans/289 D1): `applyLayerOperations` and `applyLayerPatches`, moved unchanged from the MCP server so `lolly_render` and a live agent in the open editor apply the same strict, all-or-nothing Design edits. Not re-exported from the index; both callers import the module.
- Core adds `live-v1` (`@lolly-tools/core/live-v1`): the five verbs an agent may send to a running Design editor (`hello`, `document.get`, `document.apply`, `look`, `history.undo`), their limits and error codes, and `parseLiveRequest`, which reads one untrusted frame.
- Add `geom/authored-frame.ts` (plans/291 W5): the pen tool's frame fit, moved unchanged from the web shell's `free-canvas-pen.ts` (which re-exports it) so agents and the pen tool fit a path box with one function. `refitAuthoredFrame` (the tight bounds of the lowered curve, a whole-pixel frame, a zero-width axis centred in 1 px, the offset worked back from the rounded frame), `lowerAuthored`, `scaleAuthored`, and the new `authoredFromSubPaths`, which keeps parsed SVG subpaths in absolute px, writes kind `line` for an all-straight subpath, puts handles on `C` segments only and collapses a closing node that repeats the start when three or more nodes remain (a leaf, a D shape or a two-arc loop keeps the repeat, so its closing curve is still drawn).
- `parseSvgPath`: a drawing command after `Z` with no new `M` now starts a new subpath at the closed subpath's start, as SVG specifies, instead of extending the closed one. `M0 0 L10 0 Z L10 10` is a closed edge and a separate open line, where before it was one filled triangle.
- Add `design-path-author.ts` (plans/291 W5): `designPathPlacement(geometry, {origin, ...paint})` turns absolute points or an SVG `d` (strictly validated by `host.geom`'s parser first) into a stored Design path row: whole-pixel `x`/`y`/`w`/`h`, the authored-path value, the curve's tight `bounds`, the `paint` rectangle the renderer draws once its stroke and arrowhead pad is added, and `notes` for arrowheads that will not draw or have no PowerPoint end. Refusals throw `geom: ...` with a `code` (`invalid-argument`, `invalid-path`, `too-large`, `empty`). The stroke never grows the stored frame.
- Add `design-authoring.ts` (plans/291 W5): `expandDesignAuthoring(rows, opts)` lowers the `$` authoring keys an agent writes into Design rows to stored rows. `$in` makes `x`, `y`, `$points` and `$d` relative to an artboard (its origin rounded as the renderer rounds it, numbers accepted as strings, the artboard found anywhere in the list or in `existing`); `$style` names a text style; `$points`, `$d`, `$closed`, `$curve` and `$tension` place a path through `designPathPlacement`; `$artboard` writes an artboard row; and the macros `$stack`, `$grid` (row or column order) and `$table` (dividers, row labels, several templates per cell) expand in paint order with ids from `{i}`, `{r}` and `{c}`, slot values that fill, override or leave out a template, and no `z`, `group` or `role` written. Authored rows take the agent defaults (rot 0; text left, top, pad 0, font sans, line height 1.2; images contain and centred) for fields they leave out. A row with no `$` key passes through as the same object, so a stored document is its own expansion. All or nothing: errors throw with the JSON pointer of the key at fault; notes report colours derived by contrast and path notes. `expandDesignAuthoringDocument` takes every document shape and strips the top-level `$styles` and `$theme`; `applyAuthoredLayerOperations` and `applyAuthoredLayerPatches` expand each operation, then call the unchanged `applyLayerOperations` and `applyLayerPatches` one at a time with the caller's indices in errors, refusing `beforeId`/`afterId` on an add that expands to several rows. `hasDesignAuthoring` says whether a value carries any authoring key.
- Add `design-text-style.ts` (plans/291 W5): `textStylesFromBrief(brief, {width, height, theme})` derives `title`, `subtitle`, `body`, `caption`, `label`, `quote`, `number` and `attribution` from a design brief: the master's most frequent size scaled to the artboard width and rounded to whole px, weights held to the `text-weight` house rules, the `text-align` rule, line heights from `DESIGN_TEXT_LINE_HEIGHTS`, and the theme's `text` (or `muted`) slot as a literal colour. With no brief it gives built-in styles without colour. `resolveTextStyle` follows `basedOn` chains and refuses cycles and unknown ids. Core adds `design-authoring-v1` (`@lolly-tools/core/design-authoring-v1`, `schemas/design-authoring-v1.schema.json`): the authoring keys, macros, style fields and note codes.
- Add `design-text-measure.ts` (plans/291 W5): `measureDesignText(spec, shaper)` lays out a plain Design text layer as the canvas does, before it is drawn: the renderer's defaults and clamps (`TEXT_MEASURE_DEFAULTS`), the text subset read by `parseDesignText` with each run in its own face (bold as CSS `bolder`, `{wNNN|}`, `{mono|}`, italic runs in the brand italic face, list markers), CSS pre-wrap greedy breaking at UAX #14 opportunities with trailing spaces hanging and a word wider than the line cut between graphemes (that cut decided on the stretch shaped on its own, as Chromium reshapes it), and Chromium's line box (`floor(lineHeight * size * 64) / 64`, rounded ascent and descent, the top half-leading floored), so `scrollHeight` is the number the mounted audit compares. Each line carries its width, slack, what ended it and a `nearEdge` flag; with a height the result says whether the box clips the text and which lines it cuts. Shaping is injected (`TextShaperV1`, returning per-index advances and the face's vertical metrics); a face that cannot be found is `TextMeasureError` `font.unavailable`. `TEXT_MEASURE_DEFAULT_FONTS` are the platform faces. `TEXT_MEASURE_MAX_UNITS` (65536) is the longest text one measure takes, in UTF-16 units; longer text is `TextMeasureError` `input.invalid`. Against the real Design tool the breaks agreed on 375 of 376 boxes, the one miss flagged `nearEdge`. Core adds `text-measure-v1` (`@lolly-tools/core/text-measure-v1`, `schemas/text-measure-v1.schema.json`), and `check-v1` adds the `text-measure` checker.
- Add `slotOrdinalOf(row, rows)` to `slide-master.ts` (plans/291 M3): the 1-based archetype slot a role-bound row fills, by its seeded id first (`f.body-2` is the second body even when `f.body` was dropped) and then the lowest free slot in list order; 0 for furniture and rows with no role. It is the rule Reset Slide relays by, and the Tier A PowerPoint lowering now binds placeholders by it too.
- Add `masterAtSize(master, {width, height})` to `slide-master.ts` (plans/291 W6): the master restated at a page size, moved unchanged from the editor's private `sizedMaster` (the type scale and every style size times the smaller of the two axis ratios, whole px, at least 1). The editor's New slide from layout, Apply layout and Reset slide now call it, so a composed slide and one made in the app land on the same numbers.
- Add `design-compose.ts` (plans/291 W6): `composeDesignSlides(spec, ctx)` lowers a `design-compose-v1` spec (archetypes and slot content) to stored Design rows bound to the master: the master scaled once with `masterAtSize` (default 1920x1080), each archetype found (a `-dark` twin for a dark ground through `darkVariantOf`, `flow-cards|columns-N-C` through `withSlideLayoutComponents`, an unknown id refused with the closest ids), `seedFrame` four to a row with `order` the slide's place, slots filled by key (`title`, `body#2`) and cells by role from Design text, a picture reference or an inventory object (`from`, `para`), every unfilled slot dropped and reported, page numbers counted in presentation order, footer text written, omitted furniture, empty footers and unresolved logos left off, furniture locked, pad 0 and the role's line height on text rows, frame notes (from the inventory by default when a slide names its `source`), and `under` and `over` rows lowered through `expandDesignAuthoring` with `$in` set to the slide. It returns the document, a report and the edits `lolly check --edits` reads, worked out by `checkFidelity` against the source slides. `composeArchetypeCatalog(master)` lists the light archetypes with their dark twin, ground, slots by key with px boxes, cell count and the library's keywords. Core adds `design-compose-v1` (`@lolly-tools/core/design-compose-v1`, `schemas/design-compose-v1.schema.json`): the spec, the report, the catalogue and their vocabularies.
- Add `design-compose-suggest.ts` (plans/291 W6): `suggestComposeSlides({inventory, source, census}, master)` drafts a `design-compose-v1` spec for a source deck, one slide per source slide with its `source` and its notes (`true`, or `null` when the slide has none), its slots and cells filled by `from` references to the inventory (`para` when one text frame holds several slots' words) and its pictures as `photo:<sha12>` keys, with the asset list that resolves them and a plain reason per slide. The archetype comes from compose-only priors first (the first or last slide with a heading over a photograph covering at least `BACKGROUND_SHARE` is the master's cover or closing, the photograph an `under` row; a last slide that thanks or asks for questions is the closing), read from the library's `detect` data and kept out of the matcher, whose rules a plan records; then from `matchSlideLayout` when the census is given and the read is clear or likely, numbered cards whose numbers only count them becoming a stacked list (`flow-columns-N-1`, or the numbered list when each card holds three strings); then from the slide's text: a heading alone is a statement, an eyebrow takes the subtitle slot moved above the title, a lattice or a source table is the table archetype with its cells set out as a `$table` row in the data box, and loose groups are a `flow-columns` layout. A string no slot holds sits where the source had it as an `over` text row, and the reason says so.
- `withSlideLayoutComponents` (plans/291 M3b): a `-dark` id (`flow-cards-4-2-dark`) also expands the layout's dark twin, the same geometry on the master's `content-dark` ground with its inks and furniture, bound through `variants.dark` and `variantOf`. Light ids expand byte for byte as before, so a rebrand plan's layouts are unchanged.
- `composeDesignSlides` (plans/291 M3b): a flow layout in a dark deck takes that twin; a light archetype with no twin is drawn from the master under the design system's Dark theme (`buildDeckTheme('dark')` and `themedColors`, from the new `ctx.themeColors` or the master's own token paths) with a `compose.dark.themed` note, or keeps its ground with `compose.dark.none` when the theme gives it no dark ground; `ground: "light"` on an archetype that is dark by design is a `compose.ground.ignored` note, and on a `-dark` id takes the light archetype. The spec's `furniture` gives deck defaults each slide merges over (omit lists add up, a slide's footer and logo win), and `logo: auto` over an `under` picture covering 90% of the slide takes the on-photo mark. A slot's `join` runs every line of an inventory text into one. Decision E15: in a title, subtitle, quote or number slot, a source's bold run is set in the brand's accent ink when a text-weight house rule on the slot does not allow 700, the ink chosen by the brief's combinations for that ground; `emphasis` (`accent`, `bold`, `keep`) on the spec, a slide or a slot overrides it. `case: "sentence"` is opt-in. Emphasis and case changes are reported and listed in `edits`. Add `sentenceCaseDesignText(text)`.
- `composeDesignSlides` (plans/291 M3b fixes): a light archetype themed dark is taken only when its themed ground resolves to a dark colour, so a design system with no grey ramp keeps main-point light with `compose.dark.none` instead of white words on a frame with no bg. No two layers of a composed deck share an id: a slide id, a seeded row or an `under`/`over` row that takes an earlier layer's id is refused with a pointer to the one to rename. `transition` must be one of `DESIGN_COMPOSE_TRANSITIONS` (Design's `slide`, `fade`, `morph`, `flight`; core adds the constant and the schema enum), `gap` is capped at 100000 px, and the schema now refuses a slot of overrides alone and a size under 1 px, as the engine does. Sentence case keeps acronyms joined by `&`, `.`, `/` or `+` (`R&D`, `U.S.`, `C++`) and `I'm`, `I've`, `I'll`, `I'd`. An italic `$style` sets text whose `*` or `_` are escaped literals. `checkFidelity` no longer reports an edit whose result has the same words as its source (a change of case or colour) as `fidelity.edit.unmatched`. A declared edit now covers a speaker note too: an edit whose `source` is the whole note, or one for each paragraph the result lost, keeps the `fidelity.notes.missing` finding as `info` with `evidence.excepted`, lists the note in `fidelity.excepted` and leaves it out of `notes.missing`, so a note changed on purpose no longer fails a gate that reads that count.
- `suggestComposeSlides` (plans/291 M3b): a heading whose first line is at most three words over one longer line fills the title with `join: ': '` instead of reading as an eyebrow.
- `PptxPic` gains `flipH`, `flipV` and `alpha` (plans/291 M4, W7): the flips are written on the picture's `a:xfrm` and the opacity as `<a:alphaModFix>` inside the blip, before any svgBlip `extLst`. A picture that states none of them is written byte for byte as before, so a mirrored or translucent photo reaches PowerPoint as a picture instead of being left out.
- Add `surface-variant.ts` (plans/291 M4, W4): surface-aware logos and icons. A Design layer's image `<id>?theme=auto` takes the variant the surface under it asks for. `surfaceUnderDesignLayer` reads the topmost earlier layer of the artboard covering 90% (`SURFACE_COVER_SHARE`) of it, then the artboard: a picture is `photo`, a translucent colour or gradient over a picture is still `photo`, a colour is `light` or `dark` by `bgIsDark`; `surfaceColourResolver` reads `{path}` aliases, `var(--brand-token-<hex>, ...)` and `var(--brand-<slot>, ...)` through a token set. `buildSurfaceVariantTable` takes declared data only: the `logo-surface` house rule's ordered lists (first mark with the same orientation, a mono mark asking for a mono mark), else the `asset.logo.<orientation>-<treatment>` tokens (a treatment flips to its reverse on dark), else a master logo set; icons take the first declared theme whose `surfaces` include the surface (a photograph counts as dark), else the brief's 3:1 contrast test (`iconThemeSurfaces`). `pickSurfaceVariant`, `planSurfaceVariants`, `applySurfaceRuleToLogoSet` and `logoSetInBrandOrder` (a master's tag-picked logos restated in the rule's order, so compose, `seedFrame`, the web's New slide and the runtime agree: decision E18) and `brandRulesOfTokenDocument`, `themeSurfaceColours`, `surfaceAutoId`, `isSurfaceAutoId`. The runtime resolves an auto image to its pick in the blocks branch of the asset pass for an input whose `canvas` declares an `imageField`, keeps the authored id as the ref's `id` and puts the pick in `meta.surfaceVariant = { id, surface }`; it re-picks on `resolveRefs()`, on `setTokenSelection`, and after a `setInput` or `applyPatch` on that input, resolving only the rows whose pick changed. `icon-theme.ts` adds `AUTO_ASSET_THEME` (`auto`, reserved: `parseIconThemesDoc` drops a palette entry with that id) and types `IconTheme.surfaces`. `checkBrandDesign` treats `?theme=auto` as known, and the `logo-surface` house rule reads the surface through `surfaceUnderDesignLayer` and judges an auto logo on its pick. The surface reads Design opacity on its 0 to 100 scale, takes the layer's own fill and gradient as the topmost paint under its picture, and sits a document with no frames on `DesignCanvasFields.background` (the runtime passes the tool's `background` colour input and re-picks when that input changes; `DesignHouseRuleOpts.background` does the same for check). `setTokenSelection` and `resolveRefs()` drop the cached surface context, so a mark added later is never picked against the previous theme. `seedFrame` and re-layout write an auto mark under the light side of the picked pair (`onLight` for an `onDark` pick, `monoOnLight` for `monoOnDark`), so a white mono mark a brand prefers on dark turns into the rule's first light mark on light.
- One Design document in every theme (plans/291 W4, decisions E16, E17, E20 and E22). `normaliseDesignColourRefs` turns a colour reference written into a Design row (a bare `{path}` alias, or the colour field's `var(--brand-token-<hex>, cached)`) into the literal colour plus a `tokenLinks` entry, keeping the previous literal with `status: 'unresolved'` when the token does not resolve; it is a no-op, the same objects, on rows with no reference. A rich-text run names a token as `{@color.role.accent-ink w500|risk}`, stored as the literal run plus a `tokenLinks.__runs` entry keyed by its hex (`readBlockRunBindings`), which the reconciler skips and a resolve rewrites in the text; two references on one hex in a row are refused. A gradient takes a tint link, `tokenLinks.grad = {ref, value, mode: 'tint'}` (`tintGradientSpec`), that recolours every stop of a linear spec and keeps each stop's alpha. `resolveBlockTokenBindings` runs the normaliser, `updateInput` lowers a reference at write time (`InputWriteOptions.tokenSet`), and `Runtime.setTokenSelection(selection)` switches a mounted document's theme: it re-scopes the runtime's and the hooks' token reads, re-resolves every link, runs the asset refs again and onInput once per changed input. The runtime now resolves token refs before asset refs, at mount and in `resolveRefs`, so a surface pass reads this theme's colours. `expandDesignAuthoring` takes `tokens` and `themes`, lowers references (an unresolved one is an error at its pointer), and gains the row key `$tint` and the document key `$themes` (design-authoring-v1 follows). Older engines keep the cached literals and drop `__runs` and `mode` on their next resolve.
- One document in every theme, review fixes (plans/291 M4). A token-linked blocks write now resolves against the token set the runtime's last resolve read (mount, `resolveRefs`, `setTokenSelection`), synchronously: no write waits on a token read, so two writes always commit in the order they came, and a write made during a theme switch is resolved again in the new theme. The write also re-resolves the field, run and tint links the rows already carry (`InputWriteOptions.refreshTokenLinks`, additive), so rows recorded under another theme (an undo, a paste, a peer's patch) land in the current one; a row already in this theme stays the same object, as `resolveBlockTokenBindings` now returns it. A theme switch no longer merges two run links onto one hex: every run that keeps its colour claims its hex first, and a run whose new hex another run holds keeps its old one with `status: 'incompatible'`, so the link comes back whole in the other theme. `composeDesignSlides` with more than one theme (decision E20): `seedFrame`'s new `linkTokens` stores every colour a master token path gives as the literal plus a `tokenLinks` entry, `DesignComposeContext.tokens` (additive) resolves those paths in the theme the literals are cached in and lowers `under`, `over` and `$table` colour references to literals plus links, and on a dark deck a light archetype whose linked ground resolves dark, with ink that reads on it at 3:1, stands in for its dark twin. With one theme compose writes what it always did.
- `_themes` joins `RESERVED` (plans/291 M4, E24). `parseUrlState` already read it into `tokenSelection`; it is now a documented reserved param (docs/url-parameters.md), so the CLI's `--_themes` is no longer reported as an unknown flag and the public `/tool/<id>.<ext>` route keeps it in the canonical URL and renders in that theme. The CLI adds `--themes=<a,b|all>`, one file per theme.
- Under `$themes`, `expandDesignAuthoring` links only a text colour the design brief gave a style. A colour the author wrote into a `$styles` entry or an inline style is kept as written, so a white headline over a photo stays white in the dark theme (plans/291 M4 accept).
- Compose and suggest close the M3 review (plans/291 M4). `composeDesignSlides`: `from` may list several text objects and `para` several paragraphs (design-compose-v1, additive), and a table slot takes `{ "$table": {...} }` set out in its box; carried and joined text loses trailing spaces and blank end lines; notes from the source keep paragraphs a blank line apart; each edit names a source line (a slot given its own words records the source it replaced, and a dropped `01` is declared as decorative numbering); over a photograph a host measured (`DesignComposeContext.photoSurface`), `logo: auto` keeps only a mark the brand allows there that reaches 3:1, else leaves the logo off with the new note `compose.logo.photo-contrast`. `themedColors` gives a master ground the Dark mode leaves light (the neutral master's `color.ramp.neutral.8`) its mirrored ramp step or the Dark surface, so main-point is dark in a dark deck under a `--file` system; no master changes. `suggestComposeSlides` folds an eyebrow set as its own object into the heading, splits a heading object set at two sizes into title and subtitle, joins a role line to the subtitle, keeps counted cards a row of columns without their numbers, sets a short large line over a full-bleed photo as a statement over it, and fills the table slot with the table. The PowerPoint notes writer keeps a single newline as `a:br` inside a paragraph and starts a new paragraph at a blank line. A `$table` or `$stack` divider key the macro does not read (`y`, `h`, `dx` across rows) is refused with a pointer.
- `documentSchema` (plans/291 M4): a field with no `help` takes its manifest `description` as the schema's `description`, so `lolly schema design` prints the gradient spec grammar on `grad` (`lin_90_30ba78-0_efefef-100`). `help` still wins when a field has both.
- `mountedFindingMessage` reads a `design.text.contrast-low` whose evidence `reason` is `sampled-background` as measured against the picture under the text ("has about 1.0:1 contrast with the picture under it"). The CLI and MCP render family raise that finding from the rendered pixels when ink over a picture or gradient fails the minimum over nearly all of the area under its lines (plans/291 M4); a mixed background keeps `design.text.contrast-review`.
- A PowerPoint gradient keeps every stop on the way to a slide's drawing (plans/291 section 6). `readPptx` adds `gradientFill` (`PptxReadGradient`: stops in position order, each colour with its own `alpha`, and a CSS `angle` for an `a:lin` one) beside the lowest-stop `fill` on text and shape nodes; the source object gains `fillGradient` (`SourceGradientV1`, core and rebrand-source-v1 follow); `compileFaithful` writes it as the row's `grad` spec (`lin.srgb_<angle>_<rrggbbaa>-<pos>...`, radial for a path gradient) with no `bg` under it; and `framePreviewSvg` draws a linear or radial `grad` as an SVG gradient with one `stop-opacity` per stop. A white scrim fading in from alpha 0 now previews over its photo, where `lolly read --thumbnails` drew it as an opaque block.

## 1.243.0

- Add `forensic/heat.ts`, a per-sentence reading of a forensic report for drawing heat over text and pages. `forensicSegments` splits text into sentences and sentence-less lines with exact offsets; `forensicHeat(report, page)` combines the findings on each sentence and each page region by guidance level (a specific artifact at full strength, a style clue at 0.6, an excluded match at 0) and lists whole-text findings separately. Heat is derived from the report and never stored in it, so the report contract and its digest are unchanged.
- Classifier observations may carry `chunks`, the raw score of each sentence-aligned group of at least 55 words (`forensicChunkSpans`, `forensicChunkScores`, `FORENSIC_CHUNK_VERSION`), with `chunkThreshold` and `chunkFloor` from the model roster (0.93 and 0.85 for e5-small, measured on the plans/287 corpus-v4 development split). Chunk scores are drawn beside the heat and never enter the evidence index. `verifyForensicReport` validates them on import.
- AI-signal lexicon 8, measured against a 9,474-document corpus (RAID across eight domains, HC3 human and ChatGPT answers, learner essays, presumed-human READMEs and current Claude chat answers). New families `chat-structure` (repeated "Label: sentence" lines, scaffold headings such as Strengths and Weaknesses, numbered section titles alongside them, question headings) and `list-triads` (dense "X, Y, and Z" lists). The chatbot preamble learns "Here is an evaluation/analysis/assessment/review/comparison…" anywhere a sentence starts and a document-opening "Based on…," frame. `uniform-burstiness` and `uniform-paragraphs` need more sentences and paragraphs before firing; smart punctuation, "in conclusion", "at the end of the day", emoji tells and the bare "not X, but Y" are no longer counted, because they fired as often on human writing. On the development split, human documents with any weak or stronger evidence fall from 29% to 8% while notable and strong stay at 0.6%, and chat answers with no evidence fall from 40% to 15% (Markdown) and 69% to 22% (plain text). Older-generator recall drops where the sentence-rhythm rules were tightened.
- `LEXICON_VERSION` 7 -> 8, so stored AI-signal notes recompute on next read.
- Export the looking helpers (`agent-view.ts`, `edge-trace.ts`) from the engine index, for the MCP looking tools and the CLI's `lolly look`, `lolly sample` and `lolly trace`, which share one core in `@lolly-tools/node-shell/look`.
- Photoshop import, checked against files saved by Photoshop: a shape's fill read from `vscg` as well as `SoCo`; several shapes in one layer read as one path; each outline's join with the ones before (`PsdSubpath.op`: 1 combines, others are kept as pixels with a note); strokes with cap, join, alignment and dashes (`PsdStroke`); a note when a stroke is a gradient or pattern; empty adjustment blocks such as Invert kept; and effects noted only when switched on, by name.

## 1.242.0

- Manifests may declare `openWith` intents for compatible catalog assets, binding a declared input or a supported canvas, timeline or text import. The shared resolver matches source types, formats and selection cardinality. Validation rejects duplicate intent ids and invalid input bindings.

## 1.241.0

- A `text` input can declare `display: "curve"`: it holds a photo tone curve as `in-out` level pairs joined by `_` (`0-0_64-48_255-255`), which a URL query keeps unescaped. The engine and every shell still treat the value as text; the web sidebar adds a curve plot that edits the field. Declared in both schema copies.
- Add `tone-curve.ts`: the curve's reader (canonical form, typed pairs and JSON), its normaliser, its writer and the monotone cubic through its points, flat outside the end points. Darkroom keeps a copy in its hooks; `tests/tone-curve-drift.test.ts` holds the two to the same points and levels.
- Add `agent-view.ts`, the helpers behind the MCP looking tools: the document frame of an SVG, a region framed and drawn with an overlay, a raster wrapped as an SVG in its own pixels, a labelled grid drawn as stroked digits (no font needed), a disc-averaged colour sample read from premultiplied or straight RGBA, and the nearest design-system colour by ΔE in OKLab.
- Add `edge-trace.ts`: Canny edges linked into polylines (adapted from Composa, MIT), longest first, with closed outlines flagged, and `polylineToDesignLayer`, which turns a line into a Design path layer with its nodes as fractions of the box.
- Photoshop import reads what a layer is, not only its pixels. Add `psd-descriptor.ts`, a bounded reader for the Action Descriptor and EngineData formats inside a layer's tagged blocks, and `psd-layer-semantics.ts`, which reads type layers (text, font, size, colour, tracking, leading, alignment, box and rotation, plus `runs`: the text split where weight, italic, colour, underline or strikethrough change, with faux bold and faux italic read as weight and italic), shapes drawn with the shape tool, vector paths, solid colour fills and the kind of an adjustment layer, with a note for each property an importer cannot keep. `readPsd` attaches the result as the optional `RasterLayer.psd` and keeps those blocks to 8 MB per layer and 64 MB per file.
- `writePsd` layers take optional `extraBlocks` (tagged blocks written as given) and `clipped` (clip to the layer below), so tests can build files with live layers.

## 1.240.0

- The AI-signal lexicon learns the vague pointer: "beside it", "next to it", "in front of it", "behind it", "above it" and "below it" when the sentence names no layout or physical element ("each claim has a mechanism behind it"). `spatialPointerRe()` and `SPATIAL_CONTEXT_WORDS` in `claudisms.ts` are shared with the docs, code-comment and UI-copy gates, which ratchet the same rule.
- The detector also scores the docs gate's claudisms it was missing: "worth knowing", "now says so", "brings us back to", "anchors it", the short assertion after a comma, a heading that ends in "it", "deep dive", "treasure trove", "raise the bar", "reflecting a broader trend", "moving on to", bare "worth noting", "lean into", "let's turn to" and the wider "landscape" set. Phrases that ordinary human writing uses too often stay out of the score.
- `LEXICON_VERSION` 6 -> 7, so stored AI-signal notes recompute on next read.

## 1.239.0

- Reserve the `iframe` presence flag for a tool shown inside another page. Shells show only the rendered output, keep nothing on the device and stamp `data-lolly-iframe` for tools to read. It implies `full`, and the CLI and the render route ignore it.
- Add `web-embed.ts` for Design web page boxes: the URL policy for what a box may frame, provider embed forms, Lolly and Sandbox links re-homed to the running app in `iframe` mode, and the player origins the hosted web policy allows.
- Add `trusted-sites.ts`: the entry grammar (`example.com`, `*.example.com`, an https URL prefix, and the loopback on any port) and the one matcher the Sandbox, Design web page boxes and an organisation's site policy share. `Profile` gains the optional `trustedSites` list and its `trustedSitesSeeded` marker. The runtime keeps both out of the profile values a tool input can bind.

## 1.238.0

- Block inputs can declare a text field retaining typed property links and intentional local overrides. Scalar geometry and style values remain available to renderers; current token values resolve before hooks on load and refresh.
- Local scalar overrides retain their former link through sessions and `_restore.<inputId>` URL parameters, with ordinary scalar fallbacks for older readers.

## 1.237.0

- Add byte-bound forensic AI assessment reports with located text and layout findings, grouped occurrences, extraction coverage and raw model windows. Rounded accent cards, eyebrow headings and short decorative sequences remain weak style clues.
- Add token-measured document windows and guarded calibration admission. No numeric authorship probability is released. PDF text may include estimated line geometry.

## 1.236.0

- Token resolution accepts explicit theme choices by source group and theme id. Optional `tokens.inspect()` reports source definitions, set precedence, aliases, local token dependents and bounded diagnostics. Existing single-theme callers remain supported.
- Composite aliases in supported typography, shadow, border and transition values resolve alongside gradient stops. Source documents remain intact.
- Typed number, dimension, string and font-family input links preserve references through URL/session transport and hydrate through compatible consumer adapters. Explicit choices use `_themes` in render links.
- Bounded token recipes, authored/resolved diffs and three-way source merges produce reviewable candidates. New font pins carry face descriptors; render projections isolate pinned families while portable snapshots retain authored data.

## 1.235.0

- Add the `@lolly/engine/brand-policy` entry point for bounded, reviewed mappings from brand roles to managed tool inputs. Local and managed paths share rule resolution and predicates; final runtime input digests establish only their declared scope.
- Required failures block, missing facts remain draft, and fixed-artwork appearance stays unknown on adapters that only observe inputs. Legacy token documents without rule records retain their existing behaviour.

## 1.234.0

- Add `lolly/production-motion-v1` for bounded MP4/WebM delivery checks: authored timing, frame counts, decoded audio requirements and timestamped native reference comparisons. Reports bind the final bytes and retain decoder versions, review observations and unsampled appearance limits.
- `parseProductionSpec` admits either still or motion requirements. The still-only `parseProductionContract` retains its existing contract. Missing motion collectors remain unresolved.

## 1.233.0

- Production requirements can protect canonical runtime input values by digest, collected at the actual rendering boundary. These source checks remain distinct from final-file semantics and cannot be waived or targeted by repairs.
- Production repairs stop immediately when a previously passing check regresses, even when the total failure count falls.

## 1.232.0

- Production still checks bind explicit requirements and native RGBA comparisons to final artifacts. Reports retain unknown coverage and support revision-bound, permitted input repairs and separately recorded authority decisions. The profile does not claim general print or motion conformance.
- Preflight reports include execution coverage and preserve detector failures as unresolved findings.

## 1.231.0

- Sequence export adds optional temporal motion blur with 4/8/16 shutter samples, linear-light premultiplied accumulation, cut clipping and fixed output/audio clocks. SDR flat compositor exports support worker and main-thread rendering; HDR and tilted scenes report capability errors.
- Exact raster samples use the movie compositor for video, Lottie, animated SVG and 3D source clocks. Movie `sequenceRange` overrides authored in/out marks temporarily; URL/CLI `seqrange` and `motionblur` preserve the options.
- Versioned beat and cue timing compiles to ordinary editable layer fields. Delivered-file reports distinguish measured targets, review candidates and unchecked capabilities. Design adds explicit paragraph direction.

## 1.230.0

- Still exports accept explicit authored timeline seconds through `ExportOpts.sampleTimes`, the `sampletimes` URL/CLI parameter and MCP `sampleTimes`. One time returns one still; multiple times produce a ZIP or paged PDF. Invalid times and unsupported sources fail explicitly. Uniform contact sheets also reach the browser renderer from CLI and MCP.

## 1.229.0

- Rebrand can compile bounded `flow-cards-N-C` and `flow-columns-N-C` layout recipes. The number of content groups determines capacity and geometry; headings stay with their bullets. Recipes inherit the brand master's title, typography, colours and furniture, and replay through the same web and CLI compiler. Recommendations still require a single-slide compile and content/fit audit.
- The Original comparison can keep stored vector artwork intact while recognised labels remain editable in the proposed slide (`compileFaithful` option `originalArtwork`).

## 1.228.0

- Chromium export waits follow actual progress. Motion formats allow ten minutes without progress and keep rendering while frames advance, replacing the three-minute total cap. `LOLLY_EXPORT_IDLE_TIMEOUT` sets the inactivity allowance in seconds; stalled, closed or crashed pages still fail. The ordinary, screenshot and portable-tool browser paths share this policy.
- Design and Snippet offer standalone HTML playback through a shared player. Design uses the existing sequence evaluator and audio mixer; Snippet declares its presentation runtime and supplies its scene clock. Native Design layers, soundtracks and timed artboard scenes are supported, with scene navigation and separate cameras. Scene moves carry child timing without changing local keys, and scene audio is clipped to its owner. Embedded video, Lottie and 3D fail explicitly until their playback adapters are available. The CLI uses the browser tier for these files.
- Portable `.lolly` export drops unused emoji dependencies and carries only referenced glyph artwork, deduplicated across saved sessions and templates. Exact source manifests and notices remain compressed inside the archive. A tracked runtime glyph census covers fixed template content; complete set installation still verifies every declared glyph.

- Pages appear as they finish. A hook's `report(patch, opts)` takes `{ ready: true }` (`HookReportOpts`, `HookReport`): the document can be shown as it now stands. A runtime created with `progressiveInit` stops waiting for onInit at that report and mounts; the hook's result applies when it arrives through the same late path a budget overrun takes, without the error, and `whenSettled()` resolves after it. onInit's context carries `progressive: true` for such a runtime, so a tool reports partial renders only when a view is watching. Without the option `ready` is an ordinary report and creation waits for the whole result, so renders, exports and scripts never deliver half a document. The flag crosses the hook-worker boundary (`HookReportMsg.ready`).
- Design (1.38.0) uses it: stories are laid out in reading order and each finished page is reported, the first as ready; the result is assembled in document order, so it is the same bytes a single pass gives. On the 19-page document the editor opens with the first page's text at about 2 s instead of 6 s, and the rest fills in.

## 1.227.0

- Large text documents open with one composition, not two. `createRuntime` takes the document's emoji style (`opts.emojiStyle`, validated, `null` for no set) so onInit lays text out with the right glyphs, and `setEmojiStyle` given the style already in force runs no onInput (it still resolves the style's pack assets once, because a save carries them). The web shell used to seed the style after creation, which made Design compose every story again: on a 19-page document that second pass was 6.8 s.
- Text composition does less work for the same bytes. `translateTextPath` shifts a glyph outline in the composer's own form without the general SVG parser (`translateOutlinePath`, falling back to `translateParsedPath` for anything else); line breaking reads shaped lines from the workspace without copying them and copies only the lines it returns (`shape.shared` on the workspace accessors; a wrapper that replaces `shape` drops it); each break candidate's trimmed end is found once; the break search keys its frontier by number; and `parseTextDocument` skips the UTF-8 encode when the string is provably inside the size budget. On the same document the composer's CPU time fell by about a fifth, and the rendered output hashes the same.

## 1.226.0

- `runtime.whenSettled()` resolves once the newest onInit/onInput run is done: applied within its budget, applied late, failed, or superseded by a newer run that is done. It resolves on the next task when nothing is outstanding and at `destroy()`. A run that outran `HOOK_BUDGET_MS` keeps computing and its late patch reaches subscribers with no other signal, so the web shell's open-document modal waits here: a 19-page Design document runs `onInit` past its 5 s budget and composes its text with a 6.8 s `onInput` whose patch arrives 13 s after the click.

## 1.225.0

- Rebrand close-out, engine half: the renovated compile fits text before it calls it cut (a text shrinks to the master's smallest size for its role, then its box grows into free room below, and only then `text.overflow` names the words the box clips), and `designTextFit` and `layoutDesignText` share that layout with the preview, which now clips a text box the way Design draws it. Every renovated text row carries no family (the design system's face) or `mono` for code when the design system has a mono face; no source typeface reaches a renovated frame.
- Deck themes finished: `compileRenovated` resolves the theme through `systemForPlan` and `masterForPlan`, uses each layer's `byGround` target on a moved ground, keeps a hero dark under Dark and Brand colour, draws the mono mark on a Brand colour ground and keeps a locked colour's hex; `compileSystemOpts` gives the web worker, the CLI and MCP one set of compile options, so a themed plan compiles the same bytes on all three.
- Chart labels as text: `svg-items.ts` marks outlined glyph runs and `engine/src/vector-text.ts` turns a run and its reading (with the chart's own category names and value axis as hints) into a text item, so a chart's labels arrive as editable text in the design system's face; a label's width is measured by glyph class. `DOCUMENT_PATH_CHARS` (8M) replaces the 2.5M cap now that Design stores history snapshots compressed, so no chart on a 31-chart deck stays a picture for size.
- Picture decks and census: OCR keeps question marks and emphasis colour, card labels fill the label slot, a source page number in a page-number slot gives way to the master's, one logo is one group with every card counting from the same set, and a rebuilt picture deck opens with one "Rebuilt from pictures" card. `frame-preview-svg.ts` gains a thumbnail detail rung (a 31-chart deck's frames drop from 4.18 MB to 63.5 KB) and draws empty placeholders only where asked.
- Rule versions: `census-rules-2026-09-25.1`, `structure-2026-09-25.1`, `renovate-2026-09-25.1`.

## 1.224.0

- Layout matcher and Auto-match (plan 275 WP2): `engine/src/rebrand-structure.ts` reads a slide's units and containers (`LayoutFeaturesV1.units`, `containers`) as a library structure with a band (clear, likely or none), counts slot capacity in content boxes, and gives its reasons as plain sentences with the figures in `params`. `autoMatchLayouts` is one plan edit that never touches a layout a person or a preset chose, a locked slide or a slide left out; `autoMatchCount`, `autoMatchPreview` and `withAutoMatchEntries` feed the web, CLI (`--auto-match`), MCP and TUI. The census reads a column of short markers beside rows as row numbering (the MEDDPICC letters stay), the first pass stores `layoutMatch` and `layoutReasons`, presets honour `byStructure` and `bySourceLayoutName`, and the review groups slides by layout and collapses repeated cards (MEDDPICC opens with 8).
- Vectors stay vectors (plan 275 WP11): the pptx reader reads `asvg:svgBlip` pictures and `a:custGeom` paths (arcs in quarter turns, fills and strokes kept, colour alpha read), `engine/src/svg-items.ts` turns an SVG into bounded, paint-ordered items with transforms composed and invisible parts dropped, `vectorItemsToRows` writes them as one group of box, path and text rows, and `engine/src/deck-census-vector.ts` gives the census a vector's colour uses (series kept apart) and chart evidence. Both compiles place a chart as editable shapes; a colour mapping reaches only the rows that hold its source colour; the preview draws path rows.
- Slide arrangements: `setSlidesArrangement` and the renovated compile's `original` (source places, restyled) and `picture` (the recovery picture, or the untouched source objects as one group) branches, each under the master's title-only furniture and reported as `slide.original-arrangement` or `slide.kept-as-picture`.
- Deck themes (plan 275 WP7, first half): `engine/src/rebrand-theme.ts` builds Light, Dark (the pack's dark mode), Brand colour and look themes from the design system, with `setDeckTheme` and `setSlideGround` as plan edits and `themePreview` stating contrast before applying; `systemForPlan` applies the theme where token paths resolve without moving the token hash; `assignColors` can solve once per ground group and write `ColorMappingV1.byGround`.
- Picture decks (plan 275 WP10 part B): per-glyph ink (`lineGlyphsOf`) for emphasis colour and bold inside a line, typographic quotes and dashes restored only on pixel evidence, text painted out of a full-bleed photo (`paintOutBoxes`) rather than cropping it, angled text kept in the picture (`inkAngleOf`), frosted cards read as panels.

## 1.223.0

- Slide layout library (plan 275 phase 1): archetype ids are open strings (`StructureIdV1`, `KNOWN_ARCHETYPE_IDS` keeps the first nine), and `engine/src/slide-structures.ts` reads 73 whitelabel structures from `community/slide-structures/library.json` (titles, text, boxes, pictures, data, closing) with `expandStructure`, `archetypeForStructure`, `darkVariantOf` and `searchStructures`, so "4 boxes" or "two content" finds the structures a person means. `scripts/build-slide-masters.ts` writes `slide-structures-data.ts` and 39 archetypes into every pack's slide masters, and runs first in `build:catalog`.
- Formatted text reaches Design (plan 275 section 7.2): `engine/src/design-text.ts` writes source runs into Design's text subset (bold, italic, one attribute run for colour, weight, mono, underline and strike, `- ` and `N. ` list items with levels) and reads it back for previews and the pptx lowerings. `deck-md.ts` shares its escape helpers. The pptx reader resolves bullets, numbering, alignment, spacing, strike, baseline and letter case through the placeholder cascade; `PPTX_FORMATTING_READER_SINCE` (1.223.0) tells a stored project to read its source again.
- Any placeholder takes any content: role is a preference when the renovate compile pours objects into a layout, so a picture can fill a text box and a chart a picture box (`archetypeSlots`, `archetypeIdFor`, `framePosition`).
- Plan edits for the slide sorter and text corrections: `moveSlides` moves a block of slides, `resetSlideDecisions` returns slides to the first pass, and `setObjectText` records a corrected text in the append-only `ObjectPlanV1.textOverride` (report code `text.corrected`). `layoutSource` gains `auto` and the report gains `layout.auto-matched` for the Auto-match action that follows.
- Picture decks (plan 275 WP10 part A): OCR reads the whole slide first, text is masked out before `findSlideRegions` (new `mask` option), panels and outlined boxes become containers, icon-over-label units become cards and icon rows become rows; `ocrTextBlocks` and per-line ink and ground colours feed typesetting, and the census removes a generator's corner mark by its place on the page.

## 1.222.0

- PDF text keeps its word breaks. Content streams decoded as windows-1252 turned CID bytes 0x80 to 0x9F into other glyph codes, which dropped letters, commas and the space glyph ("Why Sovereignty" read "hySovereignty"); the tokenizer now maps those characters back to their bytes (`streamByte`), whichever decoder a caller used. Runs are joined against measured ink: a `PdfNode` carries `lineInk` (each line's width from the font's own widths) and `spaceAfter`, and one exported rule, `pdfWordBreak`, decides a word break from the gap in em (`PDF_WORD_GAP_EM` 0.15 between nodes, `PDF_RUN_WORD_GAP_EM` 0.18 inside one, `PDF_UNSPACED_GAP_EM` 1 between CJK, `PDF_MIXED_GAP_EM` 0.2 at a CJK or Thai boundary); TJ gaps are scaled by Tz. On two real office PDFs glued words went from about 90 to 0. `pdf-text` finds columns region by region from those measured edges, so a title spanning the width no longer hides the gutters under it; `TextBlock.column` is now per row and `PageText.columns` is the most columns in one row.
- Flattened slides (plan 274 milestone 5): `findSlideRegions` splits a slide picture into text, picture, rule and panel regions over a bounded ink mask (about 24 ms for a 1376 by 768 slide), and `typesetOcrLines` recovers lines, paragraphs, bullets (a bullet read as o or e counts only with support), nesting, a reading order over a column graph and a size estimate from OCR boxes, stated as an estimate. Both are pure; the node pipeline rebuilds a picture-only slide with them when an OCR runner is supplied, keeping each region as text or as a picture, never both, and the whole-slide picture as the recovery option.

## 1.221.0

- Rebrand census tuned on a hand-labelled corpus: a small repeated mark placed by a layout or master is a logo candidate even when drawn as shapes, a lone large letter is not a title and title size ranks only multi-word text, a picture inherited from a layout or master is template furniture, freeform icon and diagram parts are diagrams, objects that share a fill are split by position and size before a group is verified. Pooled over three labelled decks, title precision went from 0.57 to 1.00, logo-candidate recall from 0.21 to 0.90 and decoration precision from 0.21 to 0.97. Evidence sentences come only from the `REVIEW_MESSAGES` table.
- Renovate compile and masters: a colour slot is the first candidate the solver may move rather than a pin, so theme slots reach the first pass again; several kept pictures share the visual slot as a grid (`pictureGrid`, up to `MAX_GRID_PICTURES`) instead of one continuation slide each; the continuation rollback leaves no dangling lineage. Both masters move to 1.1.0 with inks that pass contrast on every ground (a footer and page number of their own on dark panels, big-number inks fixed), pinned by a test over every placeholder and furniture ink.
- Shared review rules: `openPendingIds` and `openPendingCounts` (unanswered rows on included slides, locked rows excluded) and an `includedOnly` option on `acceptSuggestions`, so the web view, the CLI, the MCP tool and the TUI count and answer the same rows. `nounFor` names a row's object in the engine's words.

## 1.220.0

- Review model and plan edits (plan 274 milestone 3), shared by the web view, the CLI, the MCP tool and the TUI: `engine/src/rebrand-review.ts` turns a plan into the review queue (`reviewQueue`: a verified census group, a cross-slide repeat, or the rows of one class and proposal on one slide become one item, each with a title and an evidence sentence as `{ code, params, text }` from the one `REVIEW_MESSAGES` table so a shell translates by code), per-object and per-slide states (`objectStates`, `slideStates`: inclusion, review and fidelity kept apart) and the counts a footer or report shows (`planSummary`). `engine/src/rebrand-edit.ts` holds every edit a person or an agent makes (`decideObjects` for one object or a group with locked and hand-changed members skipped unless named, `acceptSuggestions` over unreviewed or every waiting row, `setSlidesIncluded`, `moveSlide`, `setSlidesLayout`, `setColorTarget`, `setFontTarget`) and `capturePlanRows` / `restorePlanRows`, which invert any edit exactly for undo. `markAppliedUnreviewed` records rows a preset or `--accept-suggestions` answered.
- Design-system resolution: `engine/src/rebrand-design-system.ts` `resolveRebrandDesignSystem` builds the first-pass and compile shapes from plain JSON (master, colour tokens, logos, faces) with a content-hashed snapshot; `swatchesFromColors` reads a role from the token name and the measured colour (an `on-<x>` token is ink for that surface, not generic ink); `neutralSlideMaster` is the fallback master as engine data; `THEME_SLOT_TOKENS` moved here from the Design PPTX lowering.
- Renovate compile keeps every slide readable: text in a master slot keeps the master's ink (a source colour mapping reaches only what the master does not colour, contrast-checked against the ground it sits on); kept content fills its slot, joins a compatible slot, or moves to a labelled continuation slide before it ever reaches the tray, and every tray entry names its reason; the archetype choice weighs whether its roles cover the slide's content before its aesthetic score; `opts.applyNeedsAttention` shows flagged proposals as proposed, for a preview. The first pass now leaves a rule's proposal unreviewed (only a person or a preset accepts), and census evidence is coded and short.

## 1.219.0

- Deck census (plan 274 stage 2): `engine/src/deck-census.ts` `censusDeck` takes a `SourceDeckV1` into a `DeckCensusV1`: cross-slide fingerprint families verified into `ObjectGroupV1` groups against the family's median box within a positional tolerance (3% of the slide by default; members that fail verification are listed as `unverified` and never acted on), a class hypothesis per object with `EvidenceV1` rows that carry a signal, a value, a weight and one plain sentence, a colour census keyed by use (`<objectId>:<fill|stroke|text|series:n>`, role by dominance, theme slot provenance kept beside the resolved hex, chart series as a distinction set, contrast pairs measured on the actual pair), a font census with provenance and role counts, per-slide `LayoutFeaturesV1` and the flattened slide ids. The census proposes no action. `engine/src/deck-census-rules.ts` holds the class rules as one pure `classifyObject` with every threshold a named export; `engine/src/deck-census-hash.ts` adds the candidate generators `dhashFromGrey`, `hammingDistance`, `pathHash` and `digitNormalise`. Storage identity stays the exact content hash.
- Renovation first pass (plan 274 stage 3): `engine/src/rebrand-plan.ts` `firstPass` turns a source deck and its census into a `RenovationPlanV1` with a proposal and a review state per object, an archetype per slide, a colour assignment by use, a font assignment and the logo policy. A proposal is never a decision. `engine/src/rebrand-colors.ts` `assignColors` maps theme slots slot to slot first, takes candidates from `nearestBrandColor`, and solves distinction sets and contrast pairs by bounded backtracking; a palette that cannot answer a distinction set returns `palette-too-small` rather than collapsing, and every mapping returns with a target or a reason. `engine/src/rebrand-fonts.ts` `mapFonts` carries the substitution table. `engine/src/rebrand-archetype.ts` `scoreArchetypes` and `pickArchetype` fit a slide's features against the archetypes a slide master declares and fall back to the content archetype when the gap is under `ARCHETYPE_MIN_GAP`. `engine/src/rebrand-decisions.ts` `carryForward` moves decisions onto a new reading of the same deck by exact id, then fingerprint and slide lineage, then verified group; `applyDecision` records one decision. `layoutFindings` reports estimated text overflow and unreadable sizes before aesthetics, and says they are estimates.
- Renovate compile (plan 274 stage 5): `compileRenovated` joins `compileFaithful` in `engine/src/deck-compile.ts`. An accepted plan is seeded onto a `SlideMasterV1` with `seedFrame`, kept content is assigned to the archetype's role slots at the archetype's own type scale, colour and font mappings reach editable objects only and never an image layer, surplus content goes to a continuation frame when it fits one and to the unplaced-content tray otherwise, unresolved objects become authored placeholder layers, lineage is written both ways, and the report accounts for every object exactly once. `applyUnreviewed` releases only `unreviewed` proposals, never `needs-attention`. `engine/src/frame-preview-svg.ts` `framePreviewSvg` draws one compiled frame as a plain SVG from the same rows Design opens.
- Tests: `tests/rebrand-pipeline.test.ts` runs census, first pass, renovate compile and frame preview end to end over the synthetic fixtures, validating each stage against its schema, and over the private deck corpus when `LOLLY_REBRAND_FIXTURES` names it. `scripts/rebrand-eval.ts` (`pnpm run eval:rebrand`) reports the pipeline over a directory of decks for threshold tuning.

## 1.218.0

- Rebrand renovation contracts (plan 274): `@lolly-tools/core` gains `rebrand-v1` - a source deck with a fidelity fact per object (`editable`, `raster-preserved`, `approximate`, `unavailable`) and its origin (slide, layout, master, pdf artifact, raster region), a census with use-keyed colours and evidence, a renovation plan that keeps a proposal apart from a decision and carries a review state, a compiled deck in Design's own box rows with lineage in both directions, a report that accounts for every source object, the renovation project record and store contract, stage envelopes and decode budgets. `schemas/rebrand-*-v1.schema.json` mirror them and `tests/rebrand-contract.test.ts` pins the two copies together.
- `readPptx` composes a group's `off`, `ext`, `chOff` and `chExt`, rotation and flips into every child, so a grouped shape reports true slide coordinates. Each node carries `groupPath`, `flipH`/`flipV`, and a full affine `transform` when the axis-aligned box is an approximation. Runs carry `href` from `a:hlinkClick`. `a:gradFill` resolves to its lowest stop with `gradient: true`; `lumMod`, `lumOff`, `tint` and `shade` fold into the resolved hex with `modified: true` and the theme slot kept. Shapes, pictures and graphic frames carry `alt`. A graphic frame the reader does not model surfaces `fallbackMedia` from an `mc:AlternateContent` fallback picture or a chart's own image relationship, and a native chart surfaces `chartData` (plot type, `barDir`, categories, series names and cached values). `readPptx` returns `warnings` for every cap that used to drop content in silence.
- Slide masters as design-system data: `engine/src/slide-master.ts` seeds a Design frame from a brand pack's slide master (`seedFrame`, `applyArchetype`, `resetFrame`), with placeholder roles and furniture as ordinary layers, and `engine/src/logo-variant.ts` carries `bgIsDark` and `pickLogoVariant`, the background-to-mark decision the two deck tools each held a copy of. Two masters ship as catalog assets, `lolly/slides/masters` and `suse/slides/masters`. Design's `boxes` input gains four appended hidden fields, `master`, `role`, `furniture` and `archetype`, and the Design tool offers New slide from archetype, Apply archetype and Reset slide.
- Native PPTX from Design: the deck-model lowering moved to `@lolly-tools/node-shell/pptx-deck`, and `@lolly-tools/node-shell/design-pptx` lowers a Design document straight from its authored rows. Frames bound to a slide master export as real PowerPoint layouts with placeholder-bound text, so Outline view and Reset Slide work on a Lolly deck; `pptx` is no longer a browser-only format on the CLI for a Design document.
- `engine/src/deck-compile.ts` `compileFaithful` lowers a `SourceDeckV1` into Design's authored values, one frame per slide, an authored placeholder layer for every object whose fidelity is `unavailable`, lineage both ways and a report that accounts for each object exactly once. `engine/src/rebrand-report.ts` holds the report helpers; `finalizeReport` throws when an object has no disposition or more than one. `@lolly-tools/node-shell/rebrand` reads a pptx into a `SourceDeckV1` with fidelity states and content-addressed media. Synthetic fixtures under `tests/fixtures/rebrand` are built reproducibly by `scripts/build-rebrand-fixtures.ts`.

## 1.217.0

- Adds bounded authored text stories with literal source, typed breaks, styles, inline objects and content-pinned font resources. Legacy text keeps its existing renderer until an explicit upgrade.
- Optional `host.text.fontInfo`, `shapeRun` and `layoutRuns` share Unicode 17 source mappings, HarfBuzz shaping and settled paragraph geometry across web and Node. Font identity and missing glyph failures remain explicit.

## 1.216.0

- Hooks and portable documents receive the effective tool language, including URL and CLI overrides, without rewriting the saved profile.

- Export lifecycle hooks receive the current input model, so validation works without reading the DOM or relying on state shared with a worker.

- Table inputs can declare semantic named fields, date/time/choice editors, stable column names and a preview target. The input model carries these hints to a shared programme editor with mapped import, row operations, undo/redo and bulk time shifts. Existing table values and URL encoding stay compatible.
- Trusted portable presentations can produce bounded event ZIP bundles through the normal export path, with self-contained screen variants, a contact sheet, PDF, poster, calendar and optional video.
- Agenda adds event-scoped calendar identities, explicit overnight dates, session status and imagery, intermission/closing recipes, scene coverage reporting and translated authoring and audience controls.

## 1.215.0

- Tools can declare `render.portable` and ship a signed `presentation.js`. The normal runtime loads that browser presentation, and trusted installed tools can export it as self-contained HTML with embedded fonts and images. Untrusted tools cannot export executable documents through this path.
- PowerPoint slides can carry an embedded MP4, a poster and autoplay/loop timing. `advanceAfterMs` also works on a silent slide independently of narration.
- Agenda gains responsive screen scenes, a separate event clock and presentation clock, measured title travel, brand backgrounds, portable session search and calendar downloads. Printable exports use full-text pages. Calendar identities can be persisted in the session table, and invalid dates or ambiguous daylight-saving times are reported.
- Shared table navigation separates cell selection from text editing, including the virtual grid. Arrow keys, rectangular paste/copy, range clearing, Enter, Escape and multiline edits use the same key model.

## 1.214.0

- New work defaults to the pinned Fluent High Contrast set with the original treatment across shells. Explicit document, link, brand and personal choices keep precedence; explicit clearing still draws neutral placeholders. The default downloads artwork only when used.
- Fluent High Contrast follows the surrounding text colour under the original treatment, including its catalog specimens. Its pinned dark grey foreground paints become `currentColor`; white details remain white, as in OpenMoji Black.
- Exact emoji style snapshots now retain pack checksums, ordered fallbacks, treatment palettes and protection in links, sessions and portable files. The optional emoji bridge installs validated custom bundles and materializes their dependencies. Runtime-scoped `renderText` and `renderSvg` provide selected artwork to canvas, shape and file-transform tools; SVG text supports bounded curved baselines. Design supports artwork during text editing; simple SVG text uses shaped outlines. The picker can create, import and export sets and download glyph credits. Brand defaults seed every shell.
- Added bounded original-byte float image decode, composition, preview and still export through optional `host.codec` methods. `exportStill` can hand the host a `CodecFrame`, retaining normal export metadata and credentials. PNG16, classic TIFF, scanline OpenEXR, Radiance and JPEG XL retain precision; JPEG XL can encode PQ Rec.2020 at 16 bits.
- Design and Darkroom offer optional wide colour / HDR editing. Brand colour references retain authored sRGB and wider faces. Sequence's float compositor reads original decoded video planes and emits real 10-bit PQ video; unavailable encoders and unsupported float effects fail explicitly. Standard editing stays the default. See `hdr-editing.md` for limits and tested paths.

## 1.213.0

- Added portable libjxl 0.12.0 still decoding and lossy/lossless 8-bit sRGB output in web and Node workers. `host.images` accepts `jxl` and `jxl-lossless`; PNG-capable tools derive both export choices. Animation, auxiliary channels and unsupported deep render requests fail explicitly.
- Added `AssetRef.original` for preserved encoded sources whose `url` is a prepared display image. `assets.bytes(ref)` reads original bytes; history and portable transfers retain the durable source identity and discard temporary URLs.
- Convert adds verified reversible JPEG compression and original JPEG restoration. Verification compares the complete restored bytes before accepting recompression. Generated JXL carries descriptive XMP and pixel marks, but no signed Content Credentials.

## 1.212.0

- Added source-bound, instance-local Lottie revisions for layer names, visibility and intervals, numeric transform keys and per-axis easing, and static fill/stroke properties. Inserting a numeric key subdivides its temporal curve; existing spatial tangents remain intact. Preview and web/CLI dotLottie export apply the same bounded revision to an immutable source copy.
- Design appends `animationEdits` to its box wire format. Revisions survive ordinary history, saved sessions, compact document state and portable `.lolly` files without creating hidden asset dependencies. The Sequence timeline exposes nested source layers and property controls alongside its existing transport.
- Structural export separates independently eased position axes without changing their motion. Independent anchor/scale axis curves fail by layer name with matching-curve or movie-export guidance because they differ across players.

## 1.211.0

- Added portable `brandContext` and `contextTokens`: resolved colours, font families, asset IDs, recorded source coverage and explicit rules travel with a token document. No font availability, rights or subjective quality verdict is inferred.
- Added `checkBrandDesign` and `applyBrandFix`: authored Design colours, references, fonts and assets can be compared with a chosen system. Custom values are review items, missing evidence is unknown, and a suggested change checks the original value, layer identity and lock before writing. Rendered contrast and layout remain mounted checks.
- Added bounded style observations through `summarizeBrandStyles` and `readBrandStyleEvidence`, distinguishing declared values from measured browser samples. The schema records missing fields and capture viewport conditions without carrying selectors or page text.

- Expanded the shared emoji catalog with Fluent Flat, Fluent High Contrast, Noto Color and Blobmoji Color. Bundles have a shared 64 MiB reader ceiling; manifests retain their 32 MiB ceiling. Static SVG admission accepts bounded local shape instances, fixed pixel viewports and integer RGB paints. Source notices now reach export attribution without repeated licence text for each glyph.
- Added bounded raw Lottie JSON and dotLottie v1/v2 readers, a deterministic v2 writer and a whole-clip sequence compiler. The compiler preserves supported source precompositions, adapts frame-domain timing, namespaces dependencies, packages raster resources and translates supported outer pose keys. Unsupported content fails before delivery.
- `ExportFormat` adds `lottie`; `ExportOpts.sourceDocument` carries a frozen authored model to structural exporters. Design's web and CLI paths compile the same snapshot. Original package assets retain all animations, and the append-only `animationId` box field records each instance's choice.

## 1.210.0

- Added `studio3d-motion.ts`: `STUDIO_MOTION_KINDS` names the ten loops the subject can run, `studioObjectPose(scene, time, clipSeconds)` answers where one of them puts the subject at a moment as a change from the rest pose, `STUDIO_POSE_REST` is that rest pose and `STUDIO_POSE_MAX_LIFT` the height no loop passes. The easings (`smoothstep`, `bump`, `backOut`, `anticipate`, `bounceOut`) are exported from the module for the tests. Pure, closed form in the phase, with no clock and no random number, so two hosts asked for the same moment return the same numbers, and at phase 0 every kind gives the rest pose, which keeps a poster and a contact sheet what they were.
- `StudioSceneV1.motion` gains `amount` (0.25 to 2, from the manifest's Motion amount) and `rest` (0 to 0.6 of the loop, from Rest between loops), and `kind` accepts the eight new loops beside `still` and `turntable`. Additive: the defaults evaluate to the output 1.209.0 drew, and `still` and `turntable` are unchanged to the last bit. `StudioMotionKind` and `StudioPoseV1` are in the SDK (`packages/core/src/studio3d-v1.ts`).
- `studio3d-camera-path.ts` gains the camera moves made from the live view: `STUDIO_CAMERA_PRESETS` (`sweep`, `pushin`, `dolly`, `reveal`, `crane`), `studioCameraPreset(kind, camera, amount)` synthesising their rows, `studioIsCameraPreset`, `studioCameraApparentSize`, and `studioCameraPresetRows`/`studioCameraPresetEdit` behind Convert to keys, which hands the rows to the author as one edit. `StudioSceneV1.cameraMotion.kind` accepts those five beside `still` and `keys`, with `amount` scaling the travel; the rows are written into `keys` when the recipe is built, so `studioCameraPose` draws every move through the one evaluator. An orthographic camera has no lens to change, so a dolly zoom under one makes no keys and the camera holds still.

## 1.209.0

- `DESIGN_LAYER_KINDS` gains `'3d'`, appended, so a Design document can hold 3D scene boxes. The list is extended and never reordered, so every existing wire value is unchanged; a reader from before this minor marks a document holding a 3D box invalid.
- `inspectDesignV1` reports a `3d` layer's `scene`: the 3D Studio settings that box carries, as the studio's own link query. Absent for every other kind and for an empty scene, and no new issue is raised.
- Added `design-scene.ts`, the one place the scene grammar lives: `designSceneEncode(values, manifest)` writes the query with everything at a manifest default left out and user upload ids kept, `designSceneDecode(query, manifest)` expands it back to a full value bag, `designSceneAssetIds(query, manifest)` reads the catalog and upload ids a scene references, and `designSceneTime(sourceMs, seconds)` converts a timeline source time to the normalised position a studio renderer takes. All pure and DOM-free; the manifest comes from the caller.
- `StudioSourceInfo.bounds` records what a model file itself measures, before the studio scales its longest side to 3.25 studio units. Additive, and absent for artwork, words and the built-in shapes, which have no size of their own.
- `StudioCameraKeyV1` gains `name`, appended, so a saved camera key can carry a name of its own; `studioCameraFromKey` accepts a name as well as a position, and `studioCameraKeyLabel` reads a key's number and its name. A key with no name evaluates exactly as before.

## 1.208.0

- Added `studio3d-look.ts`: `STUDIO_LOOK_KEYS` and `STUDIO_INSTANCE_KEYS` name the studio and document halves of a 3D Studio document, with `studioLookOf`, `studioApplyLook`, `studioParseRef`/`studioFormatRef`, `studioParseOverrides`/`studioFormatOverrides` and `studioRecordOverride`. All pure, all additive.
- Add `shape.detail` to `StudioSceneV1`: `count` keeps the fixed curve count 0.5.1 used, `auto` lets the host choose the count from the output size, at or under a quarter of a pixel of chord error at the fitted framing and inside the one-million-triangle budget. Additive, with the default reproducing 0.5.1 exactly.
- `studio3d-collection`: stable subject ids and id-addressed overrides (`studioSubjectIds`, `studioSubjectEdit`), per-item `scale`/`offsetX`/`offsetY` corrections, `kind: 'text'` subjects, and `studioSheetSize`/`STUDIO_SHEET_PIXELS` for the contact sheet. Additive: a collection at the defaults evaluates to the same values as before.
- The web shell's studio renderer splits its update. A camera or light edit re-instantiates nothing and applies no material; the lights are their own rebuild, so an orbit leaves them standing. A colour or finish edit writes materials onto the objects already placed, and only an extrusion edit re-reads an outline. `sourceLoads` counts completed loads, with aborted ones under `sourceAborts`.
- Batch rows and contact sheets take renderers from a pool of two contexts beside the interactive mount; a returned renderer keeps its environment, backdrop and the sources a caller asked it to retain, so a twelve-item sheet reads each source once.
- A capture flag that an abandoned export never lowered clears itself after 30 seconds, with the reason logged and the next frame checked. The empty-frame check reads pixels for a cut-out surface (`alphaTest`, an alpha map, an alpha-carrying colour map or a nearly clear opacity) instead of trusting a ray hit.
- The TIFF, BMP and CMYK TIFF still renderers run the export frame clock like PNG and JPEG, so a clocked tool draws its frame at the size that was asked for.
- An animated GIF keeps a one-bit transparency: a frame holding pixels under half alpha is quantised in RGBA and written with a transparent index, and a frame with none keeps the palette it has always had, byte for byte.
- A tool render placed inside another tool's output takes export quality and the box's real pixel size; a picker preview stays a thumbnail.
- The legacy `3d` and `flythrough` bundles publish themselves as `LollyThreeGpu` and `LollyThreeGl`, each template takes a global only when it carries the renderer class it needs, and both bundles are rebuilt from the pinned three 0.186.0. Every error path in both dispatches `tool:failed`, which `waitForQuiescence` now rejects on, so an error panel cannot be delivered as a finished export.

## 1.207.0

- Add `stage.fill` to `StudioSceneV1`: the hemisphere fill the web shell already drew (colour A from above, the stage background from below, intensity 0.12), now written by `buildStudioScene` and read by the stage, so the tie between the background and the fill light is part of the recipe. No input, option or URL parameter changes.
- The web shell's bevel check follows the inset three.js draws (`lib/studio3d/inset.ts`): the contracted outline and holes are tested for reversed edges, collapse and crossings at every bevel step, so shapes with curved holes keep their full bevel and a reduction happens only where a fold is real. Artwork whose bevelled mesh would pass one million triangles keeps its plain extrusion, as before.
- The web export frame clock moved to `bridge/frame-clock.ts`. Between the start and end of a capture it reuses a clip's length and pixel size for the static-chrome probe and the repaint, so the first frame of a video or GIF uses the requested size and the clip sample count. Tools that read the clip length get it on those calls too.
- The studio holds its frame during a capture: preview renders, gestures and input updates wait until the capture ends. A frame that fails to render fails the export on the editor and batch paths; an object frame that comes out empty fails that export only, and the next export draws again.
- The studio marker adds a `cancelled` state for a mount destroyed while loading, and a lost WebGL context reports an error. `inspectToolStudio` returns the renderer's update, load, build, frame, capture and memory counters.
- The web shell names its retained renderer contract, `StudioSceneHost` in `lib/studio3d/scene-host.ts`, which `StudioRenderer` implements. It stays in the web shell until 3D in Design uses it.
- Colour A edits reach words and STL models when materials are applied, without reloading the source. A bevel edit no longer re-reads GLB or STL bytes.
- The web shell makes the area-light lookup tables once instead of on every stage build, so camera, light and colour edits no longer leave two GPU textures behind each time.

## 1.206.0

- Add a glow halo: a bright-pass and blur in the capture, added at output with `materials.glow`, drawn only when a self-lit finish is in use; a cutout keeps the halo as alpha.

## 1.205.0

- Add 3D studio arrangements: several SVG, GLB, STL or sample objects photographed in one scene, each with a stable id, pose, ground contact, visibility and material slot bindings.
- Add `studio3d-arrangement.ts`: selection, numerical object edits, overlap guidance and the footprint pivot a group turntable turns about.
- The web shell shares loaded sources between objects, drags and nudges the selected object, and reports the visible triangle budget.
- Add saved key, fill and rim light positions to preset rigs; `studio3d-lights.ts` orbits a light about the subject and routes a moved light to its rig's field. The web shell's Move lights mode drags handles in the preview only.
- The web export frame clock passes the export's pixel size as an additive third argument so a canvas tool can resample; the studio renders at that size within its capture limits.
- Add camera paths: keys captured from the live view, sampled deterministically over the loop with per-leg easing, a flowing spline or constant speed, and an optional closed loop (`studio3d-camera-path.ts`).
- Add six generated environments (photo studio, white gallery, warehouse, main stage, desert chrome, synthwave chrome): painted panoramas plus bright light panels prefiltered on device, tinted by the brand colours, and showable crisp behind a scene image at zero blur.
- Add finishes: chrome, clay, velvet (sheen), glow and neon (emissive), glass and frosted (transmission), pearl and iridescent; `studioFinish` returns the full physical description and a material override may name a finish. Transparent outputs show glass as solid crystal with a note.
- Video and GIF frames take their own sample count (`clipSamples`, from `videoSamples`, default 16): an eight-second backdrop export fell from 50 s to 19 s on an M4 at the same 1280 px, 24 fps.
- Words face the camera by default (`wordPose`), and the bevel note for letters is one calm line.
- The content resolver rescans its tool plan when a pack directory changes, so a long-running dev server serves a tool or overlay created after it started (its stale plan is why SUSE studio templates once fell through to the app page).
- Add words as a studio source: text set in a brand role or any host font, outlined on the host and extruded like artwork; arrangements take text rows with shared type settings.
- Depth forms can be copies of the subject (sharing its geometry and materials) or spheres, with a depth spread and count; the seeded arrangement reproduces exactly and stays out of transparent outputs.
- Add lighting environments to the studio recipe: generated room, soft box and window studios, or an imported equirectangular radiance map (.hdr/.exr) with rotation, brightness and an optional blurred visible background. Display images are refused by content.

## 1.204.0

- Add independent face, bevel and side finishes within each SVG paint region.
- Preserve camera target offsets and per-item focus through studio collections and URL mode.
- The shell checks bevel topology, fits subjects and records camera actions in normal history.

## 1.203.0

- Add shared 3D studio collections with per-item framing and explicit material roles.
- Add deterministic orbiting and breathing light rigs using the scene loop timing.

## 1.202.0

- Add the versioned 3D studio scene recipe, bounded input normalization and deterministic turntable sampling.
- The web shell mounts studio markers with retained rendering resources, source-region materials and linear float capture.

## 1.201.0

- Compile captured still-tool sessions into portable tools with selected public inputs and fixed source settings.
- Add optional source-tool provenance to the rules policy and enforce source-render failures during export.

## 1.200.0

- PDF text imports use character-code advances, kerning and text spacing to preserve compatible runs and separate styles.
- Design mapping carries imported tracking; SVG output preserves it. Filled shapes with borders retain both paints.
- Four-curve artwork stays as a vector path unless its geometry matches an ellipse.
- PDF interpretation reports approximate CMYK colour conversion for source review.

## 1.199.0

- Locked Design tools carry optional shared text fitting and image limits, person roles and bounded framing targets.

## 1.198.0

- Compile fixed Design artwork and declared inputs into a portable tool using the shared renderer.
- Enforce generated-tool input, artboard and export rules at runtime.
- Add optional `host.export.checkLayout` for bounded text fitting and browser export checks.

1.197.0 - An export says what attribution it promised, and a host says what it
delivered. The new optional `rights` export option carries the attribution plan
one frozen evaluation produced, plus the callback a host reports its receipt
through after reading the written bytes back, so a panel, a credential and a
receipt all describe the same source revisions and nothing claims credits are
included before a reader found them (plan 253). The runtime gains `rights()`,
`setRightsDecision()`, `setRightsDecisions()`, `rightsDecisions()` and
`lastReceipt` over the same evaluation, and the saved session record moves to
format 4 with the licence decisions a person recorded, which older readers still
open. Additive: a host that ignores the option behaves exactly as before.
The public surface gains the rules themselves, all of them pure: the versioned
identifier table and the seven reviewed licence profiles with the section of each
primary text they were read from (`RIGHTS_RULES_VERSION`, `normaliseLicence`,
`readLicenceExpression`, `licenceProfile`, `licenceProfiles`,
`licenceDisplayName`, `roleObligation`, `publicLocator`), the deterministic
evaluator (`evaluateCreativeUses`), attribution delivery
(`attributionCredits`, `attributionCompanion`, `sourceIngredientsFor`,
`checkAttributionReadback`) and the file-level report Verify, the CLI, the TUI
and MCP all answer from (`rightsReportFromC2pa`, `evaluateReuse`). The types are
the SDK's `@lolly-tools/core/rights-v1`, with `RIGHTS_ISSUE_CODES` and
`RIGHTS_STATUSES` as the stable machine vocabulary. No network, no clock and no
filesystem: the rule data is versioned and in the repository, a context carries
the date when a caller wants one recorded, and NonCommercial and NoDerivatives
are recognised and deliberately not interpreted.
Also in this minor, from the learning workstream: portable website learning
delivery, source rendition selection, course summaries and export preflight
helpers (`compileLearningModule`, `learningRenditions`, `learningSummary`,
`checkLearningExportSize` and their types). Browser progress is isolated by
course release and path, and the additive v1 event contract leaves learner
identity and server storage to future integrations.
A monochrome emoji set now follows the text colour. Under the `original`
treatment the engine checks whether an admitted glyph is single ink (every
fill, stroke and stop colour on every element is `none`, black or white) and,
if it is, binds its black paints to `currentColor`; white stays white and
nothing else in the tree moves. An inline `<svg>` inherits CSS `color`, so a
glyph drawn from a black set reads the colour of the run it sits in, the way
the same artwork behaves when the set ships as a font, instead of staying black
against white text and on a dark surface. `isSingleInkEmojiSvg` and
`inkPreparedEmojiSvg` are the new pure functions in `emoji-svg.ts`, the inked
tree carries the normalizer `static-svg-v1+emoji-ink-v1`, and one change is
recorded: `Single-ink paints follow the surrounding text colour.` That sentence
is deliberately not a recolour, because no palette was applied and no colour
was chosen, the document's own text colour draws it, so the rights census
reports the glyph as placed and a ShareAlike set asks for no adaptation
decision. The rule reads the artwork, not the pack, so it also reaches the 79
OpenMoji Color glyphs that set draws as black line art; the 3,953 Twemoji
Color glyphs are untouched and their prepared bytes are unchanged. `influence`,
`snap`, `mono` and `duotone` run exactly as before, because there black is a
palette decision like any other colour.

1.196.0 - Emoji in ordinary text is drawn from a chosen, pinned vector pack, not
from the operating system. Optional `host.emoji.sets/manifest/artwork/parseXml`
lets a shell mount packs from its catalog and hand over exact bytes for an exact
pin; a host holding a different release answers null rather than a substitute.
The asset manifest gains an optional `meta` object, the type-specific facts a
shell reads before it downloads the bytes (an emoji pack's pin, glyph count and
licence). `emoji` and `emojifx` are reserved URL and CLI params, written into
share links so a document's set and treatment travel with it. The runtime runs
one idempotent pass over a rendered node, before every export as well as on a
live canvas, replacing each emoji cluster with the pack's canonical artwork and
appending the packs' rights to the export's Content Credentials as source
ingredients. Brand treatments (original, influence, snap, mono, duotone) recolour
that artwork through a pinned palette with deterministic colour maths, so every
host produces the same bytes; skin tones, flags and custom symbols keep their own
colours unless the treatment says otherwise. An unresolved cluster draws a neutral
placeholder and never falls back to a system font.
The runtime API is `applyEmojiToDom`, `revertEmojiDom` (a text box puts the
characters back before it becomes editable), `setEmojiStyle`, `emoji`,
`onEmojiChange` and `emojiIngredients` for a shell that builds its own C2PA
options. `applyEmojiToDom` takes an optional second argument,
`{ track?, idScope? }`: a tracked pass IS the render, so its tree is the one a
set change redraws and its counts are what `emoji` reports, while chrome that
draws emoji of its own - a sidebar cell, a picker grid, a specimen row - passes
`track: false` and an id scope of its own, because placement ids come from a work
item's place in the tree it was handed and two roots in one document would
otherwise mint the same local ids. Only those types reach the barrel: the pinned Unicode tables are half a
megabyte, so a render with no emoji in it loads none of the modules. The SDK
gains `Profile.emoji`, a personal preference that seeds new work and never
restyles a document, a session or a link that already names a set, and the
session record gains an optional `emoji` stamp at format version 3, which older
readers still open. Sizing is `inline-em-v1`: a glyph is placed as an inline
element measured in em from its own viewBox, advance and metrics, so the host
lays the line out exactly as it lays out text today. Paragraph layout and
`host.text.layoutRuns` are not part of this.
The pack a shell mounts now lives once for every brand, which is a resolver and
shell change rather than a HostV1 one: `profiles.json` takes an optional `assets`
list of shared asset roots, and `packages/node-shell/src/content-roots.ts`
resolves them through `contentRoots().assetRoots`, a `packs/<name>/<rel>` argument
to `catalogFile` behind the profile-independent url `/catalog/packs/<name>/<file>`,
`readAssetIndex()` (the brand's entries plus every mounted root's, in root order)
and `materializeInto`, which copies the roots and writes the merged index into a
build output. An asset id claimed by two roots is refused rather than resolved by
order. What is registered there is the COMPLETE Twemoji Color 17.0.3 set, all
3,953 canonical glyphs in one on-demand bundle of 15,710,132 bytes under
`community/emoji-packs/`, so `suse` and `lolly-start` serve the same file and the
171-glyph starter subset that used to sit in one brand catalog is gone. The web
picker draws from it too: `drawPackArtwork` walks the `unicode-emoji-picker`
component's open shadow root with the runtime's own untracked pass, so each grid
cell and each tab glyph is the chosen set's artwork instead of the machine's
font. Neither the engine's public surface nor HostV1 changed for any of that.

1.195.0 - Learning module v1: versioned module documents, validation and
completion rules, compact resumable attempts, and compilation over injected
media resolution and hashing. No learner storage, LMS APIs or DOM dependencies
are added to the engine. HostV1 is unchanged.

1.194.0 - Content Credentials for sources that carry no credential of their
own. `ingredients` now also accepts a `SourceIngredient` (`credential: 'none'`,
defined in the SDK): the engine writes a `c2pa.ingredient.v3` assertion with no
`activeManifest` and no `validationResults`, binds the original bytes through
the ingredient's external hashed URI when a public locator exists, and records
the source's rights (creator, licence, attribution, source, revision,
modifications, source and used hashes) in a `tools.lolly.rights` assertion
bound to that ingredient. Nothing is fabricated on the upstream author's
behalf, and the composition's own `dc:rights` is untouched. Two writer repairs
that plans 252 and 253 asked for: the action now follows the relationship
(a `componentOf` ingredient is `c2pa.placed` after the head step; `parentOf`
stays `c2pa.opened` first, byte-identical for existing callers), and a manifest
with more than one `parentOf` ingredient is refused (`manifest.multipleParents`)
- `collectIngredients` marks an SVG's nested rasters `componentOf`. The reader
gains `collectIngredientRecords` and `C2paReport.ingredients`: every ingredient
any manifest recorded, credentialed or plain source, with its bound rights.
`emojiSourceIngredients` / `emojiCreditsText` turn a compiled emoji line's
source census into those ingredients and readable credits; the line census now
carries each glyph's label, asset id and set names. The internal static emoji
SVG subset (not on the barrel) now admits clipPath with use references, clip-rule,
paint-order, CSS colour keywords and display:none, and omits (recording each)
the inert enable-background, class, color and overflow declarations Illustrator
emits, which takes the four pinned families from 75 to 99 percent admitted with
every admitted glyph pixel-identical to its source in the reference rasteriser.

1.193.0 - Conditional visibility grows two shapes, both visibility overlays only
(URL params, hooks and validation see every input and option as before). An
input's `showIf` may be a list of maps, any one sufficient, for the conditions
an ANDed map could not say ("vector bar, or a 3-D bar scene"). A select option
may carry its own `showIf`, so a choice the current mode cannot honour is not
offered; the selected option always stays offered, marked not applicable, so a
saved session or a link never changes meaning. `matchesShowIf` is the one
predicate, exported for shells. Chart is the first tool to use both.

1.192.0 - `host.text.toPath` accepts optional `preserveWhitespaceAdvance` for
mixed text and emoji layout. Web and Node hosts shape whitespace-only runs when
requested, retaining their measured advance with an empty outline and null ink
bounds. Existing callers keep the previous blank-run behavior. Internal emoji
experiments add pinned Unicode 17 grapheme segmentation, strict static SVG
admission and an outlined LTR line specimen; these are not a tool-facing emoji
capability or a completed creative-rights export workflow.

1.191.0 - Portable text operations. Optional `host.textTools.operations/run/highlight` lists and
runs on-device text work - the Edit / Inspect / Convert / Generate groups, each operation
declaring its own options - and returns the new text plus notes and optional observations
(never a claim of authorship or a cause). Optional `host.text.characters` reports the real
Unicode coverage of one font file with no fallback chain applied, so a caller can decide
which characters to offer in a font browser. `AssetPickerOpts.types` lets a picker
accept text and data together. The optional manifest `render.urlSync: false`
keeps live edits out of the address bar while explicit URL inputs keep working.
These additions preserve older HostV1 implementations.

(2026-09-11, no version change) `inflateRaw` in `src/gzip.ts` is now fflate's streaming
`Inflate` behind this engine's own output cap, replacing ~200 lines of hand-written bit
reader, canonical-Huffman decoder and block loop (gzip.ts 435 -> 254 lines). fflate was
already a direct engine dependency. Decoded bytes were measured identical over 147
round-trips: an ascii / pseudo-random / all-zero / source-file corpus compressed at every
`node:zlib` level 0/1/6/9 crossed with every strategy 0-4, plus a no-size-hint pass. The
cap did not move to fflate: fflate never grows a caller-supplied buffer and never says it
overran one, so the compressed input is pushed through its streaming decoder and each
decoded chunk is appended to the existing `OutBuffer`, which still throws on the first byte
past the declared size. The push size is what holds the memory bound, because fflate
decodes an entire push before it calls back: each push is sized to the output headroom that
is left divided by DEFLATE's worst-case 1032:1 expansion (capped at 64 KB, floored at
1 KB), so peak transient allocation tracks the declared size instead of whatever a lying
one would unlock. A 65 KB bomb declaring 10 bytes costs ~1.5 MB rather than the ~187 MB a
fixed 64 KB slab cost. One behaviour did change: fflate
skips a stored block's NLEN check and accepts some incomplete Huffman tables, so a corrupt
stream can now return short data where the old decoder threw. Both engine callers
(`gunzip`, `readZip`) verify CRC-32 against the recovered bytes, so neither returns short
data. Nothing encodes through fflate: `deflateRaw`, `zlibCompress`, `gzip` and `storeZip`
all stay in-house, measured to differ from fflate byte for byte (fixed vs dynamic Huffman,
wall-clock gzip MTIME, different zip header fields) - see those modules' headers.

(2026-09-09, no version change) The barrel `engine/src/index.ts` dropped 180 names that no
shell, script, service or test referenced; each stays exported from its own module. The
exact export list is pinned by `tests/engine-barrel.test.ts`, so the next change to the
barrel is a deliberate edit of that pin. New modules: `clamp.ts` (the one numeric clamp,
replacing 27 local copies) and `xml-escape.ts` (the EPUB/ODT/AppStream escaper).

1.190.0 - Visual comparison. Optional `host.compare.visual` compares bounded decoded
image/page previews with explicit alignment, noise threshold, page differences,
byte equality and fidelity. Web providers resolve exact catalog versions and reuse
PDF page rendering, now reporting display rotation and fixed fidelity notices.
Local files, catalog pairs and saved asset versions share the same comparison UI.

1.189.0 - Shared comparison. Optional `host.compare.run` compares supplied text or
structured snapshots with bounded work/results, explicit fidelity and equality,
source locations, line/word options and ordered or stable-ID array matching.
Web jobs are cancellable workers; CLI/TUI hosts expose the same engine result.
The utility and History share controls. No comparison writes source state or logs
content; summary reports exclude source names, paths and values by default.

1.188.0 - Prepare for sharing. Optional `host.prepare.inspect/apply` provides a
source-bound local inspection and replacement contract for text, JSON, YAML, HAR
and bounded ZIP jobs. Private maps stay transient; shareable reports contain
counts, scope IDs, hashes and limitations. Existing metadata removers can join
the operation with per-file recovery. Web, CLI and TUI offer optional review,
consistent mappings and payload-free recipes without introducing policy blocks.

1.187.0 - Templates the person makes (plans/226). The core `Profile` gains
`UserTemplateRecord` and four optional fields: `userTemplates` (saved starting
points per tool), `hiddenTemplates` + `hiddenTemplatesSeeded` (the per-user hide
overlay for SHIPPED templates, seeded from a brand's `defaultHiddenTemplates` in
the catalog asset index), and `templateStart` (per-tool "Start with": `blank` or a
template ref, applied to the interactive blank open only - URL mode, the CLI and
MCP keep rendering the manifest default). The runtime leaves `userTemplates` out of
the `bindToProfile` lookup. `tools/<id>/templates/*.json` join the signed catalog
envelope (`CATALOG_SIGNED_TEMPLATE_FILE`, beside the i18n sidecar pattern), so a
starter's `values` are verified like its manifest once the catalogs are re-signed.
Additive within HostV1.

1.186.0 - Flat block inputs can opt into the shared table editor with
`tableColumns` (field ids in display order). Input objects, row identifiers and
the existing positional URL encoding remain unchanged; unsupported complex
block schemas keep the block editor. Shells without this presentation can
continue editing the same data as blocks. No HostV1 methods changed.

1.185.0 - Explicit asset-version dependencies. `AssetRef.pin` requests an exact
version/format on reopen, distinct from the existing resolved `version` metadata.
URL mode carries pins through the reserved `#lolly-version=` asset-value suffix,
including block fields; legacy ids and the device-local user-id sharing policy
are unchanged. Runtime resolution rejects a host's latest-version substitution
and preserves an unavailable pinned ref with an empty URL for later recovery.
The web bridge reads retained versions without fetching current bytes into an
old cache key; the CLI refuses unavailable versions. Additive within HostV1.

1.184.0 - `.penpot` writer carries applied-token bindings, native components and
the effective theme (plans/222). `PenpotIrShapeBase.appliedTokens` binds a native
Penpot property (`fill`, `strokeColor`, `r1`-`r4`, `fontSize`, `fontFamily`, plus
additive `strokeWidth`/`rotation`/`opacity`/`fontWeight`/`letterSpacing`) to a
token NAME, so editing that token in Penpot re-paints the shape; a top-level board
may declare `component` to become a reusable main component (the engine owns the
component id and main-instance references, by id, never by layer name).
`penpotTokensJson(doc, selection?)` and `PenpotDoc.themeSelection` preserve the
render's active theme selection - `$metadata.activeThemes`/`activeSets` now follow
the theme the canvas was rendered with, not whichever theme is listed first (gap
\#3). New `engine/src/penpot-bindings.ts` (`PENPOT_BINDABLE`, `buildTokenTypeIndex`,
`sanitizeAppliedTokens`, `penpotTokenClosure`) drops any binding onto a token
Penpot's DTCG reader discards, so a stale/mistyped binding degrades to the painted
value rather than a refused import. Additive; the SDK gains an optional
`tokens.snapshot?()` read for the effective render context. No bridge signature change.

1.183.0 - `host.assets.bytes(ref | url)` (optional): the bytes behind an
AssetRef, so a hook no longer reaches for the global `fetch(ref.url)` - which
works in a page, is refused by a strict Worker and does not exist headless. The
web bridge answers blob:/data:/same-origin urls, the Node shells data:/file:
(http(s) only through the tool's `host.net` allowlist), the lolly-work render
host data:. The shipped tools that fetched asset urls directly (deck-studio,
icon, logo-wall, diagram-builder, darkroom, SUSE deck-builder) now prefer it
and keep `fetch` as the fallback. The hook Worker's transport-agnostic core
(protocol, host-proxy buckets, strict lockdown) moved from the web shell into
`hook-worker-core.ts` so the new Node `worker_threads` executor in
`@lolly-tools/node-shell` shares it; `introspectHost` and `gatherHostSeeds` are
exported alongside. No bridge signature change.

1.182.0 - Manifest `requires`: a tool may declare the optional host.* APIs its
hooks call without feature-detecting them (`requires: ["text", "tokens"]`), and
`createRuntime` refuses to mount when the host lacks one - before any hook runs,
with the API named - instead of the first hook throwing inside its time box.
`@lolly-tools/core` gains `HOST_V1_OPTIONAL_APIS` (the enumerable optional
surface, type-checked against `HostV1` so a new member cannot be forgotten),
`presentApis(host)` and `missingRequires(requires, host)`; the web gallery's
`toolSupport` greys a tool out on a shell missing one. `scripts/tool-requires.ts`
derives the list from hooks.js and raises `engineVersion` to the minor that
introduced the newest required API; `validate:catalog` warns on drift. The
provenance read side (`c2pa.ts`, `c2pa-verify.ts`) is now imported lazily by the
runtime's export path and `aiKind` moved to `ai-kind.ts`, so a mount no longer
loads the C2PA parsers (runtime import ~600 ms → ~370 ms in Node). No bridge
signature change.

1.181.0 - Extends renderer-neutral chart fields with optional semantic role,
display-format and nullability metadata, and the resolved chart report with a
portable data profile plus an explained recommendation. Renderers still receive
the same bounded `ChartSpecV1`; the additions let beginner guidance and expert
field mapping share one inspectable meaning.

Also adds `fontConversionTargets` and `convertFontContainer`: shared, outline-aware
font container policy. Shells can reject TTF/CFF relabeling and offer only the
actual SFNT flavor when unpacking WOFF, without changing the existing codec APIs.

Adds shared values-only `sourceToGrid` / `gridToTarget` file conversion primitives.
Browser and Node adapters now use the same table conversion and reject headings
that would silently drop data during JSON object construction.

1.180.0 - Adds renderer-neutral `line3d` and `ribbon3d` marks plus the
`data-flight` motion preset to `ChartSpecV1`. These describe cinematic charts
whose camera follows a genuine x/y/z data path; Three.js remains an adapter
detail and static vector export remains an explicit projected poster.

1.179.0 - Extends `ChartMotionV1` with the renderer-neutral `stagger` preset.
Chart's statistical SVG adapter uses it for deterministic mark-by-mark reveals;
preview and exported motion still follow the same normalised Lolly frame clock.

1.178.0 - Adds `HostV1.export.pack(spec)` (optional): a tool's `exportFile` hook
seals fonts/icons/wallpapers it holds into a Linux package (`.rpm` or `.tar.gz`)
and returns the bytes, via the engine's package writers (`buildLinuxPack`,
`buildHomeTarball`) - the tool never touches the RPM/cpio format. Like `file()`
it never watermarks or stamps provenance. Plan 197 (M5). Also adds the `pkg.`
reserved URL namespace for the `format=rpm|srpm|tar.gz` export path.
Also hardens the PDF/AI content interpreter with named public page-node,
token, decoded-stream, nesting, pattern and soft-mask budgets. Token accounting
now includes nested array members before allocating the full token tree, and
repeated form/pattern/mask execution shares one decoded-character budget.
The gzip/TAR read path now refuses oversized recovered gzip members before
inflation, caps TAR member fan-out and aggregate payload/archive bytes before
copying entries, and uses non-int32 padding arithmetic for large USTAR sizes.
BMP/ICO/APNG/animated-WebP readers now expose and enforce decoded-pixel,
container fan-out and aggregate output ceilings before allocating or handing a
declared canvas to the host; APNG/WebP frame regions are also canvas-validated.
Plain ZIP extraction now has public compressed-input, entry, per-member and
aggregate expansion ceilings, rejects multi-disk/malformed directory layouts,
and accepts stricter caller budgets. EPUB prose ingest applies a 64 MiB profile,
caps OPF/nav/spine cardinality and output, and replaces paired-tag regexes with a
forward-only scanner; its writer-produced and malformed seeds join the fuzz soak.
The four second-order PDF consumers now enforce public direct-call budgets for
node, line, text, clip/mask, gradient, structure-reference and page fan-out.
Artwork bounds input visits rather than accepted shapes, oversized culls fail
open without a walk, and one structured `pdf-derived` target exercises SVG,
text reconstruction, artwork detection and hidden-text detection together.
The shared JPEG segment/MPF surface is promoted into the scheduled mutation
suite with real assembled gain-map seeds; its segment and identifier ceilings
are now public named constants for downstream readers.
The SVG colour/layer/custom-geometry/path readers and URL keyframe grammar now
have shared mutation targets. SVG path output, geometry attributes and colour
scans have public allocation ceilings; malformed quoted colour attributes use a
forward-only scan rather than repeatedly searching an unterminated tail.
MIDI joins the mutation corpus and exposes its cardinality ceilings. Public
ZzFXM synth/song entry points now validate structure, references, numeric ranges,
duration, mixer work, and sample-cache amplification before the unchanged
vendored renderers allocate; hostile direct song objects can no longer bypass
the MIDI converter's limits.
Radiance, SEAL, PNG unfiltering and the three watermark analyzers complete direct
mutation coverage for every registered parser surface. SEAL now scans bounded
edge strings instead of duplicating whole media files and caps records, fields,
ranges and assembled messages. Content Seal enforces its calibrated 4x256 input
shape; LSB analysis has a fixed work sample; PNG reversal has a direct output cap.

1.177.0 - Extends the renderer-neutral `ChartSpecV1` vocabulary for curated
statistical and editorial compilation: rule, density, hexbin, regression and
candlestick marks plus open, close and facet channels. The chart document stays
portable and contains no Observable Plot, D3 or other renderer configuration.

1.176.0 - Semantic document diffs now compare recursively canonicalised values,
so object member insertion order cannot produce a false input/token change.

1.175.0 - Declarative charts and the renderer-neutral brand seam (plan 193). Adds
the portable `ChartSpecV1` document family to `@lolly-tools/core` (datasets, typed
fields, series/channels including genuine z, scales, axes, legends, formatting,
resolved themes, motion, presentation and required accessibility metadata), its
published JSON Schema, and the pure engine helpers `resolveChartTheme`,
`validateChartSpec` and `inspectChartSpec`. Theme resolution keeps the active
brand's authored colour order, derives missing categorical/sequential/diverging
roles perceptually, records provenance and design-system identity/read-only state,
and contains no renderer defaults. This is an additive document/compiler surface;
HostV1 methods are unchanged.

1.174.0 - Document API and asset-provider scheme (plan 189). Adds the versioned,
transport-neutral compiler verbs (`compileDocument`, `validateDocument`,
`documentSchema`, `inspectDocument`, `diffDocuments`, `measureDocument`,
`optimizeDocument`, `packageDocument`, and the shell-owned `renderDocument`) and
the pure `provider://scope/path` parser. `AssetsAPI.resolveProvider` is an optional,
additive host rung; the runtime invokes it before ordinary catalog lookup.

1.173.0 - Design-system identity, the pure half (plans/186 section 6). New module
`design-system.ts`: `DESIGN_SYSTEM_ID_RE` / `DESIGN_SYSTEM_ID_MAX` / `isDesignSystemId` and
`slugifyDesignSystemId` (a label to an addressable id, never null - "design-system" is the
fallback), `designSystemNamespace` / `designSystemHeadId` (the migrated `default` keeps the
legacy `user/` prefix forever, every other system mints under `user/ds/<id>/`, and `shipped`
has no user namespace at all so both throw for it), `designMaterialOf` (which system an asset
id belongs to and what kind of material it is, read structurally from the id with exact segment
counts, so a personal upload and `user/tokens/brandx` are both nothing), and
`readDesignSystemIdentity` / `withDesignSystemIdentity` over
`$extensions[TOKEN_EXT].designSystem`, so a file, a share or a pack carries its own name with
no sidecar. Un-identified docs store nothing, the withVersionIndex rule. `ds` joins RESERVED as
`UrlState.designSystem`, validated against the id grammar and PARSE-ONLY on exactly the
`designv` rule: serializeUrlState never writes it, because a link must not pin its recipient to
a design system that isn't theirs. `TokensAPI` gains two OPTIONAL reads, `list()` and
`active()`, returning the new `DesignSystemSummary`; switching stays a host concern. No v1
method changed. Saved sessions gain an optional `designSystem: { id, label }` stamp (`SESSION_FORMAT_VERSION` 2, reader 2; additive, no data transform), so a session can say which design system it was made with.

1.172.0 - Video export controls in URL mode. Five reserved params for the motion formats
(`mp4`/`webm`/`gif`/`apng`/`webp-anim`): `fps` (integer 1..120), `seconds` (clip length
0.5..3600, carried as a DELIBERATE length - `durationUserSet` - so a tool hook that runs a clip
to its material stands down), `wait` (settle seconds 0..30), `codec` (`h264`/`hevc`/`vp9`/`av1`
with the common aliases; `VIDEO_CODEC_STRINGS` maps them to the WebCodecs strings the web
export panel offers) and `vq` (`smaller`/`balanced`/`best`). `parseVideoParams`,
`hasVideoParams`, the `VideoUrlSettings`/`VideoCodecName`/`VideoQuality` types, and
`UrlState.video`; `serializeUrlState` writes them only when given, in the parser's own
vocabulary. Named to collide with no input id in any pack (`duration` and `quality` are input
ids, so `seconds` and `vq`). The CLI's `--fps/--seconds/--wait/--codec/--vq` and the MCP query
are these params under other transports; this is the parity fix for a CLI that had no video
knobs at all (plans/183 follow-up).

1.171.0 - Narrated slides: PPTX audio, SCORM and the caption window (plans/180 sections 3, 5
and 6). `PptxSlide.audio` (new exported type `PptxAudio`: `{bytes, ext:'wav'|'mp3'|'m4a',
durationMs, autoplay?, advanceAfterMs?, name?}`) writes a slide's narration as its own part
family - its own content-type Defaults, its own rel-id run past the images and the notesSlide,
and the `p:pic` PowerPoint actually reads: `a:hlinkClick action="ppaction://media"`, an
`a:audioFile r:link` AND the `p14:media r:embed` extension under
`{DAA4B4D4-6D71-4841-9C94-3DE7FCFB9230}`, both pointing at one sound part, with a shared
169-byte speaker PNG as the blipFill poster at the bottom-right. Autoplay is a `<p:audio
isNarration="1">` media node in the step-0 timing group (there is no attribute for it), and
`advanceAfterMs` writes `advTm` on `p:transition` - including on a slide with no transition,
where the empty `<p:transition advTm="…"/>` is what PowerPoint itself writes. The bytes go in
VERBATIM: a narration clip carries its synthetic-voice C2PA in the RIFF chunks and a re-encode
would strip it. A deck with no audio anywhere is byte-identical to what this builder wrote
before. Read side: `PptxReadSlide.audio` (`PptxSlideAudio`, `{part, ext}`) resolves a slide's
audio rel - or its media rel when the target really is a sound, since a video shares that
relationship type. New module `scorm.ts`: `scormManifest12` / `scormManifest2004` /
`scormManifest` build `imsmanifest.xml` for SCORM 1.2 and 2004 4th Edition (one organization,
one item, one `webcontent` sco resource listing every packaged file; the `scormtype` /
`scormType` casing differs between the two schemas and both are written correctly),
`scormAdapterJs` the dependency-free runtime adapter (depth-capped `findAPI` over
parent/opener for `API` and `API_1484_11`, completion on the last slide, session time in
1.2's `HHHH:MM:SS.SS` or 2004's ISO 8601 duration, the slide index in `suspend_data`,
Terminate on unload), and `scormLaunchHtml` the D1 launch page (packaged slide images, a
plain keyboard/click navigator, the narrated video with a `<track kind="captions">`, a visible
"AI voice" line, every URL relative and every font a real woff2 file). Also
`captions.cuesForSlide(words, slideStartMs, slideEndMs, opts)` - the same grouping, clamped to
one slide's window so a caption can never leak onto the next slide. Additive.

1.170.0 - Expressive speech, the pure half (plans/181 sections 3, 4, 5.1 and 7). `KOKORO_VOCAB`
pins the tokenizer's 115 symbols and `filterToVocab` drops everything else from a word's phonemes
inside `phonemizeChunk`, so `input_ids.length === phonemes.length + 2` holds and a clip stops
falling back to sentence-granular word timings; `normalizeForSpeech` is `normalizeText` with
kokoro.js's `(` to guillemet mapping undone, which is what broke every parenthesis (48 of 48 cells,
measured 2026-09-03). New grammar: `parseScriptMarks` / `scriptLinesOf` read `[pause N]`,
`[slow]` / `[fast]` / `[speed N]` and `[word](/ipa/)` out of a script into per-sentence speed, gap
and pronunciation overrides, with `pauseGapS` subtracting the clips' own lead-in/lead-out padding so
`[pause N]` sounds like N. `parseVoiceBlend` / `accentOfBlend` read 'af_heart+bf_lily:0.3' into
normalised weights and the heaviest component's accent. `SentenceClip.gapBefore` lets one join
override the default gap, and `concatClips` additionally returns a `TtsSegment[]` tiling;
`deriveSegmentsFromWords` recovers that tiling from a clip saved before it was recorded.
`SpeechSynthesizeOpts` gains `prenormalized?: boolean` (the normalizer is not idempotent) and
`voice`'s doc comment now admits a blend string. All additive.

1.169.0 - Slide transitions in the `.pptx` writer (plans/179 M4): `PptxSlide.transition`
(`{kind:'fade'|'push'|'cut', dir?, ms?}`, new exported type `PptxSlideTransition`) emits a real
`<p:transition>` between `</p:clrMapOvr>` and the timing tree, so a Design deck's per-slide
Fade/Slide reaches PowerPoint as PowerPoint's own transition instead of being dropped at the
door. `cut` and an absent transition emit nothing, so every deck written before this comes out
byte-identical. `ms` is bucketed into the element's three `spd` speeds (a true duration needs
the p14 extension namespace). Additive.

1.168.0 - The `lolly://` URL scheme is a recognised Lolly address (plans/174): `parseToolUrl` and
`isToolUrl` accept `lolly://t/<id>?…`, `lolly://tool/<id>[.<ext>]?…` and a bare `lolly://<id>?…` exactly
as they accept the https forms, and `lollySchemeToHttps` (new export, also re-exported from
`index.ts` with `APP_PATH_WORDS`) is the one-line normalisation behind it - `lolly://<route>` becomes
`https://lolly.tools/<route>`, with a pasted `lolly://lolly.tools/…` host segment dropped rather than
read as a tool id. The web shell's deep-link mapper (`lib/deep-link.ts`) builds on the same recogniser
so the desktop poll loop, the Android bridge and the iOS queue all route one grammar. Additive.

1.167.0 - `.penpot` writer (plans/178): `engine/src/penpot-file.ts` emits the binfile-v3 archive Penpot
itself exports and imports. `buildPenpotEntries` writes manifest, file, pages, one JSON per shape, media
with their storage objects, library colours, typographies and the brand's `tokens.json`
(`penpotTokensJson` filters a Tokens-Studio/DTCG document to the types Penpot reads and pushes group
`$type`s onto leaves). Three producers feed one shape IR: `boxesToPenpotDoc` (the Design tool's raw box
rows - frames become boards, boxes become rects/ellipses/texts/images/paths with gradients, strokes,
shadows, blurs, blend modes and rotation), `svgToPenpotDoc` (any vector render, lowered permissively and
returning null where Penpot has no equivalent so the caller keeps the SVG whole as one picture), and
`imageToPenpotDoc` (one board, one picture). Also `parsePenpotImportStream` (Penpot's `import-binfile`
server-sent-event body: file ids from `end`, the hint from `error`), `imageDimensions` (PNG/GIF/JPEG/
WebP/SVG headers), `decodeDataUrl`, `parsePenpotColor`, `gradSpecToPenpot` (the inverse of design-map's
`penpotGradientToSpec`), `penpotWorkspaceUrl`, and the `PENPOT_MIME` blob type. Additive.

1.166.0 - `readPptx` surfaces what a slide INHERITS (additive read model): `PptxReadSlide.inherited`
carries the master's and the layout's non-placeholder shapes, pictures and graphic frames in
paint order (master first, honouring `showMasterSp` on the layout and the slide), and
`PptxReadSlide.background` the slide's ground resolved slide → layout → master (`p:bgPr`
solid or picture fill, or a `p:bgRef` colour). A slide placeholder with no `a:xfrm` now takes
its slot's geometry from the layout, else the master. Why: a Google Slides export of a
branded template holds nothing on its slides but empty placeholders - every logo, colour
bar and page ground lives in the layouts - so the deck read as 28 blank pages. Consumers
(`pptxSlideToSvg`, the Design importer's `pptxSlideToNodes`) paint `inherited` behind
`nodes`; a consumer that ignores both fields reads exactly what it read before.
Same minor, `findVectorArtwork` (pdf-artwork.ts): a plain rectangle that is a page
ground, a panel (> 20 % of the page) or a page-wide bar (> 80 % of the long side) is
kept OUT of the clustering pool. It was already refused as a mark, but as a pool
member a full-bleed ground overlapped every shape and glued the slide into one
cluster - so a deck on full-bleed fills yielded zero marks, logo included.

1.165.0 - `RecordOpts.frame` (bridge, additive): a camera take can name a target
frame `{width, height}` and the shell records a cover-cropped canvas of exactly
that size - the timeline panel's "Record a video" button asks for the artboard's
export dimensions, so a colleague's take lands as a clip that already fits the
frame. The web shell publishes the framed stream as the self-view, so what the
person sees is what the file gets. Video only; ignored otherwise.

1.164.0 - the per-clip fx kernels + grammar (plans/101 sections 2.2/3.4, the
deferred tier). `audio-fx.ts`: RBJ-cookbook biquads (hp/lp/peak/shelves/notch),
public-domain Freeverb rescaled to the running rate, echo, an envelope-followed
noise gate, mains de-hum, bitcrush and reverse - plus `parseFxChain` /
`serializeFxChain` / `processFxPcm` for the append-only wire grammar (entries
joined by dots, integer params in fixed scales, unknown tokens skipped and
reported, 200-char cap) and `FX_PRESETS` (writers that store the EXPANDED chain,
so a later re-tune never changes a shared link's sound). The registry also carries
`clean()` - on-device GTCRN speech enhancement - as a SHELL entry: it parses like
any token but `processFxPcm` skips it (the model cannot live in the zero-dep
engine); the web shell splices its driver in at the token's position, and a shell
without the model plays the rest of the chain. Deviation from the 101
spec, stated in the module: pitch is NOT a grammar token - it shipped as its own
wire field (WP-7b) and two doors onto one value would drift. See
tests/audio-fx.test.ts.

1.163.0 - BS.1770-4 integrated loudness (plans/101 section 2.5, the deferred tier).
`createLoudnessMeter` / `integratedLoudness` / `normalizeGain` in
`audio-loudness.ts`: K-weighting with the standard's published 48 kHz biquads
(any other rate is refused, never mis-measured), 400 ms blocks at 75% overlap,
the -70 LKFS absolute gate then the -10 LU relative gate. Streaming and
chunk-invariant - the meter keeps block energies, never PCM, so a mix meters in
constant memory. The calibration the tests pin: a 997 Hz stereo sine reads its
own dBFS level as LKFS. Behind the export bar's Normalize-loudness targets and
the inspector's per-clip Normalize. See tests/audio-loudness.test.ts.

1.162.0 - signal activity detection (plans/165 WP-6 v2). `activitySpans` in
`audio-dynamics.ts`: block-RMS gating with hysteresis (-45 dBFS open / -51 close by
default) over decoded PCM, with near-miss merging and short-span dropping - where a
clip actually MAKES SOUND, in its own seconds. This upgrades clip-presence ducking to
signal-derived ducking in the export mix: a voiceover with two sentences and a long
pause ducks the bed twice, not once across its whole window. Pure and deterministic.
See tests/audio-dynamics.test.ts.

1.161.0 - the master true-peak limiter (plans/165 Slice E, plans/101 section 2.5).
`createTruePeakLimiter` in `audio-dynamics.ts`: pure, deterministic, streaming - a
4x-oversampled Kaiser-sinc true-peak detector, a sliding-minimum lookahead gain with
exponential release, and a copy-not-multiply path while the gain sits at 1, so any
mix that never approaches the ceiling comes out byte-identical. Chunk-invariant by
construction (state is a pure function of the stream consumed), which is what lets
the web shell's 0.1 s windowed feeder and the worker's whole-range call stay
byte-identical. Never a DynamicsCompressorNode: that node's detector is
implementation-defined, and a mix must render the same on every machine. Shipped as
the gate WP-7 time-stretch waits on (the spike's 0.5x stretch peaked at 1.004 from a
0.99 input). See tests/audio-dynamics.test.ts.

1.160.0 - a BOX can tilt, not just the camera (plans/104 P2.1). `KfLayerPose` gains
optional `rx`/`ry` in degrees - the box's own tilt, resolved base-field-then-keyed
exactly as `z` is - and `projectLayer` composes the box's local homography onto
whatever the camera handed back, in BOTH branches: onto the camera's element-local
matrix when the camera tilts, onto the leading `translate(dx, dy)` when it does not.
So `KfProjection.m` is now non-null for a tilted box under a parked camera, and every
consumer reads it unchanged - it still REPLACES the leading translate and nothing else,
`scale` still carries eff, `rot` still applies after it. A box tilt is authored in the
BOX's own frame, pivoting on its centre at the scene perspective, and composes with a
tilted camera as a homography product rather than as a plate rotated in world space.
It is CSS's `perspective(P) rotateY(ry) rotateX(rx)` exactly - the OBJECT rotation
`R = Ry·Rx`, not the camera's `Rᵀ` - so a box `rx` and a camera `rx` tip the picture
opposite ways, and a board posed with no timeline (which renders through that CSS
string alone) shows the same picture the first frame of a timeline does. With no angle
on either the camera or the box, `m` stays null and every expression is the one that
shipped - the byte-identity floor is untouched.

1.159.0 - a shaped run can be handed back in pieces (plans/175 WP-D). `TextToPathOpts`
gains `clusters?: boolean` and `TextPathResult` gains `clusters?: TextPathCluster[]` -
one entry per HarfBuzz cluster (a grapheme; a ligature or base+marks sequence stays ONE
piece), each with its UTF-16 `start`/`end`, its own outline `d` in the merged path's
coordinates, pen `x` and `advance`, sorted in logical order. Both text APIs (the web
bridge and the Node-shell port) implement it identically. This is the primitive the
web shell's glyph-tier letter animation is built on: shape the word first, then move
the pieces - so kerning, ligatures and Arabic joining survive a per-letter animation
that HTML span-splitting could never keep. Off by default; the merged `d` is unchanged
either way, so every existing caller is byte-identical.
Also in this minor (a fix, no contract change): `timingXml` now gives each effect on a
shape its own `grpId` (entrance 0, exit 1) with one `<p:bldP>` per (shape, group) and
mints cTn ids in document order - real PowerPoint (2026-09-01) played an entrance but
silently dropped the same shape's timed exit while both carried `grpId="0"`.

1.158.0 - a deck's animations travel natively (plans/175 WP-E). `pptx.ts` gains
`PptxAnim`/`PptxEffect` - an optional `anim` on every shape kind - and `timingXml`,
which emits one `<p:timing>` tree per slide after `<p:clrMapOvr>`: a root par →
main `<p:seq>` → one group par per click step (step 0 fires with the slide, the
presentation-mode `build` order becomes real clicks) → one effect par per
entrance/exit. The supported effect vocabulary is deliberately PowerPoint's own
subset (appear, fade, fly with a t/r/b/l edge, zoom, zoomOut); behaviours are
emitted in PowerPoint's own triple-nested shape (`p:set` visibility, `p:anim`
ppt_x/ppt_y formulas, `p:animScale`, `p:animEffect` fade), with per-behaviour
`accel`/`decel` as the easing approximation. Split-text animation maps through
`<p:iterate type="lt"|"wd">` with an ABSOLUTE `p:tmAbs` gap - Lolly's stagger
field verbatim, so appear+iterate IS the native typewriter - and `backwards`
carries the reverse order. Animated text shapes get a `<p:bldP>` build entry.
A slide with no `anim` emits no timing element at all: every deck built before
this version serialises byte-identically. The Lolly-kind → subset mapping (and
its logged degrades) lives shell-side in pptx-deck.ts, not here.

1.157.0 - an export names the exact tool that made it. `ExportMeta` (packages/core
host-v1) gains optional `toolId` + `toolVersion`, filled by `buildExportMeta` from the
manifest; `source` becomes the tool's own page in the canonical share form
(`https://lolly.tools/t/<id>`) when the id is known, the site root otherwise. The web
shell writes both new fields into the `tools.lolly.export` C2PA assertion beside the
display name, and /verify's "Recreate with these settings" resolves the tool by id
before falling back to the name match. Additive: metas built without an id are
byte-identical to before; older records simply lack the two keys.

1.156.0 - a brand's typefaces travel with its palette (plans/173 slice 1).
`paletteTokensJson` (palette-export) takes an optional `PaletteTokensOpts`:
`fonts: [{role, families}]` emits DTCG `fontFamilies` tokens under `font.<role>`
beside the colour leaves - the shape Penpot (>= 2.6) and Tokens Studio import
natively, and the same group vocabulary the web shell's chrome scale uses.
Additive: existing single-argument call sites emit byte-identical output.

1.155.0 - URL contract freeze (plans/171), executed on the last day of the id-break
window. Parse surface is strictly widened; the one behavioural break is app-level:
- BREAK (app flag, not bridge): the presenter kiosk flag renamed `loop` → `kiosk`
  and `kiosk` added to RESERVED - `loop` is a live input id in five tools and could
  never be reserved. Old `?present&loop` links open the deck but no longer wrap.
- The `_` prefix is a reserved namespace forever: parseUrlState skips any `_`-named
  param before input matching (`_v` is the founding member), and the schema +
  validate-catalog refuse `_`-prefixed input ids/urlKeys. Future reserved params
  are minted there so they can never collide with a shipped tool's inputs.
- `tool-url.ts`: parseToolUrl now recognises the CANONICAL `/t/<id>` address-bar/
  Share/OG form (it never did - pasting your own link into a picker failed) and
  `/design`; the stale APP_ROUTES exclusion set became the exported, frozen
  APP_PATH_WORDS top-level path vocabulary, which validate-catalog now enforces
  against tool ids (`design` stays the one sanctioned vanity-path tool).
- `encodeBlocksCompact` moved INTO the engine (url-mode.ts, beside its decoder;
  the web's lib/blocks-url.ts re-exports it) and serializeUrlState's blocks branch
  now emits the compact tilde form instead of JSON - every shell mints the same
  compact link for the same state (the CLI/MCP path was 1.5-10x larger before).
  Decode accepted both forms all along, so no existing link changes meaning.
  The encoder materialises a field's declared DEFAULT when a row omits it: the
  positional form has no absent token (decode re-pads to an explicit ''), so a
  sparse row - a hook or composition seed - would otherwise lose per-field
  defaults on the round-trip the JSON form preserved by omission.
- serializeUrlState gained `keepUserIds?` (default false): the "device-local
  `user/…` ids never leave the device" rule is now an engine guarantee - a
  top-level `user/` asset param is omitted, a block sub-field blanked - instead of
  a web-shell call-site courtesy. The web address bar passes true (same device).
- urlKey entered the tool schema (pattern + 16-char cap) and validate-catalog:
  unique per tool across ids+urlKeys, never RESERVED, never `_`-prefixed. Blocks
  field ORDER is pinned per input in schemas/blocks-wire-order.json (append-only,
  validator-enforced) - the positional wire format is now a guarded contract.

1.154.0 - device-picker + picker fixes (plans/162), all optional/additive:
- `AssetQuery.motion?` - a boolean on the `host.assets` query/pick filter. When set
  on a `type:'image'` query it also admits `video` - a motion tool (an onFrame
  consumer) takes catalog video in an image slot the same way it takes a user's
  video upload. Fixes the asset picker hiding every catalog video from a motion slot.
- `RecordOpts.audioDeviceId?` - record from a specific microphone (device picker).
- `MeterAPI.start(opts?.deviceId)` - sound-check that SAME mic. The two MUST pair:
  a meter on a different device reports the wrong levels/noise floor.
No existing method changed; camera device-selection is shell-private (no contract).

1.153.0 - `host.scan`, an optional/additive on-device code reader (plans/162
Part 2). New `ScanAPI` on the bridge (`packages/core/src/host-v1.ts`):
`formats()` lists the symbologies this shell can decode (BarcodeDetector naming),
and `detect(frame, opts?)` finds every machine-readable code in one RGBA frame
(a live `MediaFrame` or a still-image `RasterFrame` are both structurally valid),
resolving `ScanHit[]` (`format` + `rawValue` + optional `rawBytes`/`corners`).
The dual of the qr-code generator: same-platform generate + read. Shell ladder is
native `BarcodeDetector` → lazy zxing-wasm; absent on shells with no decoder, and
NOT capability-gated (progressive enhancement, like `media`). Decoded text is
untrusted - the contract says a reader must not act on it automatically.

1.152.0 - one uniform image framing (plans/148). New module `framing.ts`:
`frameRect()` (where an image lands inside a frame, as source + destination
rectangles plus a roll about the pan point) and `framingStyle()` (the same
placement as CSS), plus the perspective envelope - `projectFramingPoint()`,
`framingQuad()` and `minZoomForCover()` (Lightroom's Constrain Crop), projecting
through `FRAMING_PERSPECTIVE`. New `{{framing "<inputId>"}}` template helper
emitting both the style and the `data-framing` marker the shell's generic
overlay binds to, in top-level and blocks-row modes, plus `framing=` on
`{{media}}`. New optional manifest key `framingFor` on a `vector` input (and on
a blocks ASSET sub-field), naming the asset it frames; canonical `imageFraming`
gains three optional fields - `rotate` (roll, -180..180) and `pitch` / `yaw`
(the two perspective axes, -45..45) - and canonical `imageFit` / `imageCrop`
join the registry. `community/_shared/framing.js` carries the byte-synced
hook-side twin, drawing a tile mesh when the framing is tilted because canvas
2-D has no projective transform either - pinned to the engine by a fixture table
in tests/framing.test.ts. A tilted image is a projective homography, which SVG
and PDF cannot express, so those exports take the walker's existing posed-raster
path for that element; pan/zoom/roll stay fully vector. Manifest + template +
helper additions only; no HostV1 change.

1.151.0 - QR-friendly packed links: `z` codec tag `2` (url-pack.ts). The same
raw-DEFLATE bytes as tag 1, carried in base32-upper (RFC 4648, unpadded)
instead of base64url, so the token fits a QR encoder's alphanumeric mode
(5.5 bits/char against byte mode's 8): about 20% more characters, about 17%
fewer QR bits. Minted only on request via `packQuery(query, { qr: true })` -
tag 1 stays the default everywhere else - and `unpackToken` reads both tags,
so a scanned tag-2 link decodes on every existing load boundary (web, CLI,
embed) with no shell changes. No HostV1 change.

1.150.0 - transcription as a DECLARATION (plans/147 T1a). New manifest key
`render.transcribe` = { source, target, format?: 'srt' | 'vtt' | 'words',
auto? }: a tool names the asset input holding audio/video and the text input
that receives the cues, and the shell mounts the whole affordance - consent for
the one-time on-device model download, the background job whose toast owns
progress and cancel, and one undoable write into the target. Feature-detected
on `host.speech.transcribeAvailable()`, never capability-gated, so the CLI (no
host.speech) mounts nothing and leaves the target input untouched. No HostV1
change: `speech.transcribe` has existed since 1.99. Also two new sibling text
formats, `srt` (text/plain - SubRip has no registered MIME) and `vtt`
(text/vtt): declare the format and ship `template.srt` / `template.vtt` and the
export is model-derived exactly like template.csv.

1.149.0 - metadata honor (plans/144 Waves 1+2). images: additive `carryMetadata`
on ImageResizeOpts/ImageEncodeOpts and `carried: MetaCarryReport` on
ImageResult - host.images rebuilds a source's descriptive metadata (EXIF
authorship, copyright, description, software, capture date, and the XMP
packet; GPS only on `{ gps: true }`) into the re-encoded JPEG/PNG/WebP and
reports exactly what carried and what dropped. A C2PA credential is never
copied across a re-encode (hard binding). The image byte stampers graduated
from the web bridge into engine/src/image-meta.ts (the bridge file is now a
re-export shim); file-metadata.ts gains extractXmpPacket. Export parity: WebP
output gets the ExportMeta EXIF chunk (insertWebpMeta, VP8X flag handled),
DOCX gets docProps/core.xml + app.xml (shared ooxml-props.ts writer; the pptx
core-properties relationship type fixed to the OPC package namespace), and WAV
gets a LIST/INFO chunk at the export seam (embedWavInfo, new ICOP copyright
field). AVIF EXIF is a recorded follow-up, not claimed.
Also (Wave 2 G6) pptx-read/docx-read surface the source package's
docProps/core.xml as `coreProps` (OoxmlCoreProps), and (Wave 5 O2)
file-metadata reads IPTC-IIM (JPEG APP13 by-line/credit/copyright/caption/
keywords) and XMP dc:subject keywords, while buildExportXmp +
insertPngXmp/insertJpegXmp (and insertWebpMeta) write the pro-photo XMP
namespaces (dc, xmpRights, photoshop:Credit, plus:Licensor) on raster export.
Follow-ups closed in the same minor: file-metadata reads HEIF/AVIF meta-box
ITEMS (iinf/iloc walk - an iPhone HEIC's Exif and XMP items, which is what
makes the HEIC convert carry real; format sniff now says HEIC/AVIF instead of
MP4), image-meta gains insertAvifExif (a HEIF Exif item with iloc offsets
rewritten for the meta-box growth), and the shared OOXML core props take
`sourceAuthor` - dc:creator carries BOTH authors when an imported document's
author differs from the current user ("Ana Kovac; Andy Fitzsimon", Word's
separator; cp:lastModifiedBy stays the current actor).

1.148.0 - url-mode: new reserved param `preset` (plans/142) - the id of a preset
inside a `?template=` entry. A preset is a curated values overlay on its
template's base values (`?template=poster&preset=story`); reserving the name
keeps it out of tool inputs on every shell. Resolution is shell-side (the web
shell merges base + overlay in-process); the CLI ignores it like `template`.
Also preflight (plans/141 follow-up): `STILL_IMAGE_FORMATS` + the
`count.artboard-fanout` info check - a still export of a multi-board stage
fans out to one file per page box, so the panel says so instead of letting a
single width×height imply one file. Additive check, no HostV1 change.

1.147.0 - exports: `deriveExportFilename(manifest, values)` (inputs.ts) plus the
`render.filenameFrom` manifest field (schema + SDK RenderSpec) - a tool names
its exported file from its own input VALUES ("ana-kovac", a URL's host+path)
instead of a colliding tool-name default. Pure derivation; the web download bar
and the batch grid consume it, callers keep their tool-name/tool-id fallback.

1.146.0 - lifecycle: a raced-out async onInit/onInput now applies its LATE
resolution when it finally arrives, iff no newer onInit/onInput run has started
since (a per-runtime sequence guards ordering; the runtime logs the recovery
at info). Previously the late result was discarded outright, so a first
analysis that outran its budget - the audiogram's cold audio decode + worker
spawn was the reproducer - left the card permanently stale with nothing to
retry it. A superseding keystroke still wins; export-path hooks
(beforeExport/afterExport/exportFile/exportStill) still never late-apply -
their overrun fails that export visibly. No HostV1 change.

1.145.0 - additive: the pptx placeholder CASCADE (plans/139 WP7). `pptx-read`
now resolves run styling through the full inheritance chain - run rPr ->
paragraph defRPr -> shape lstStyle -> slide-layout placeholder -> slide-master
placeholder and txStyles -> presentation defaultTextStyle - filling ONLY what
the slide left undefined, with explicit-off (`b="0"`) honoured at every
layer. Placeholders match slide -> layout -> master by idx first, then by
type with title/ctrTitle unified, so an idx-only slide placeholder gets its
type resolved (better title detection for deckToMarkdown and the deck-editor
ingest). Shapes additionally surface `lineWidthPt` from `a:ln@w`. Layout and
master parts are attacker-controlled like everything else: size caps,
per-part placeholder caps, parse-once memoisation, degrade-to-no-cascade on
any hostile/missing part. Decks without layout parts parse identically to
1.144.0 (pinned by a guard test). Pure additive read-model change, no HostV1
change.

1.144.0 - additive: docx WRITE depth (plans/139 WP5). `writeDocx` accepts the
shared doc-model `DocBlock` shape alongside the legacy `DocxBlock` (union
array; legacy-only documents stay byte-identical, pinned by a guard test) and
emits styled runs (b/i/u/strike, nesting), hyperlinks (per-href rels),
bullet/decimal lists via a conditional `word/numbering.xml` (two abstractNums,
nine levels), tables with `gridSpan`/`vMerge` and a `w:tblHeader` header row,
inline images (`DocxDoc.media` supplies bytes; PNG/GIF/JPEG natural size
sniffed, capped to the printable width) and real footnotes
(`word/footnotes.xml`). The DocBlocks -> writeDocx -> readDocx round trip is
pinned by tests/docx-roundtrip.test.ts. No HostV1 change.

1.143.0 - additive: the document read side of plans/139. New `doc-model.ts`
(`DocBlock`/`DocInline` and friends - the shared block model every document
reader projects into), `doc-md.ts` (`mdFromBlocks` - GFM with pipe tables,
an inline-HTML table escape hatch for real row/col spans, `[^n]` footnotes;
and `htmlFromBlocks` - escape-first HTML with real colspan/rowspan for the
doc-studio TipTap ingest; URL scheme allowlist on both), and `docx-read.ts`
(`readDocx(parts, parseXml)` + `isDocx` - WordprocessingML to DocBlocks:
pStyle/outlineLvl headings, numbering.xml lists, gridSpan/vMerge tables,
hyperlinks, footnotes/endnotes, images with alt, track-changes accepted;
xlsx-import's hostile-file threat model, macro-enabled refused, caps set
`truncated` instead of throwing). Fuzz target `docx-read` registered. Pure
exports only, no HostV1 change.

1.142.0 - additive: the deck-content read side of plans/139 ("rebrand this
content"). `pptx-read` now surfaces the slide's own `p:ph` placeholder
(`ph?: { type?, idx? }` on text/shape nodes, type defaulting to `body` when
the element is present but untyped) and the paragraph outline level
(`lvl?` on `PptxReadPara`), and exports `readingOrder(nodes)` - a pure
position sort (y-banded at half a line, then x) that never mutates the
stored spTree order. New module `deck-md.ts`: `deckToMarkdown(deck)` turns a
`PptxDeckRead` into the Marp-flavoured Markdown dialect deck-studio's `spec`
input parses (`---` slide breaks, ph-classified titles, 2-space list levels,
GFM pipe tables, `<!-- notes: ... -->` speaker notes, furniture placeholders
skipped) plus a media manifest; the round trip is pinned by
tests/deck-roundtrip.test.ts against deck-studio's own parser. Pure exports
only, no HostV1 change.

1.141.0 - additive: `ExportOpts.signal` (an optional AbortSignal), so an
export can be CANCELLED rather than only hidden (mobile UX audit finding T1 -
the export shutter's status block offered "Hide" because no abort seam
existed). A pipeline polls it at its natural yield points and rejects with a
DOMException named 'AbortError'; a path with no yield point may ignore it, and
then the caller's only guarantee is that the result is discarded. The web
shell honours it in the video/GIF/APNG/WebP/animated-SVG frame loops, the CMYK
row pass, the SVG and PDF vector walks (their existing cooperative yield, plus
the multi-page boundary), the sequence compositor (in-thread, GPU and
tilt-capture paths, plus the worker offload's SEQ_ABORTED mapped to the one
AbortError shape) and the two real-time recorder compositors. Unset by default,
so every existing export is byte-identical.

1.140.0 - additive (no HostV1 change): the user's AI-origins assertion
becomes signed provenance at export (plans/126 WP-B3, Andy-approved
2026-08-21). `collectAiIngredientDeclarations` (c2pa.ts) walks a runtime
input model's placed assets - top-level and blocks sub-fields, the same
descent as the aiUpscale scan - for `meta.aiGenerated` declarations;
`exportActionSteps` gains `aiIngredients`, which swaps the created step to
compositeWithTrainedAlgorithmicMedia and appends a c2pa.placed step naming
each declared piece with its grade. The runtime passes the census to the
shell (`c2paAiIngredients`); the web bridge and node-shell's shared
buildExportC2paOpts pair it with a section 18.28 ai-disclosure assertion (generic
model type - the user asserted THAT a model made the piece, never which
one), so web, CLI and TUI exports declare identically. No declarations →
byte-identical output.

1.139.0 - additive (no HostV1 change): claudisms.ts learns the
abstract-register tells Andy flagged - bookkeeping and machine words applied
to ideas ("ledger of decisions", "the machinery of", "mechanics of",
figurative "survives", "the structure of the argument"), scoped so literal
senses (an account ledger, quantum mechanics, a data structure) never trip.
LEXICON_VERSION 4 -> 5, so persisted aiSignals notes from the old lexicon
recompute on next read. The same frames enter the docs/code vernacular gates.

1.138.0 - additive (no HostV1 change): `src/text-facts.ts`, the neutral
document census behind the verify/catalog interrogation surface: `textFacts`
(hidden characters by name+count with a severity grade - RLO/TAG/PUA-class
characters read as severe warnings, never neutral inventory - script shares of
the letters, link hosts - never fetched - punctuation counts, words/sentences/
paragraphs/bullets, CRLF/LF mix, BOM) and `invisibleCharName` (the one home of
invisible-character naming; the web shell's chip renderers import it, so
census, extract and preview can never disagree). Facts carry no verdict - the
score keeps that job - but severity still reads as severity.

1.137.0 - additive (no HostV1 change): `applyModelEstimate` on text-signals -
the fold for plans/126 WP-A's on-device classifier tier. A shell that ran a
staged detector model hands its calibrated verdict (`AiModelEstimate`: probAi,
operating threshold, model id/name) to this pure function, which adds an
"On-device model estimate" finding and rescores the report with the model as a
FOURTH evidence bucket, capped at the style ceiling (a classifier alone
reaches 'notable' at most - detector models over-score fluent human prose,
especially non-native English, so the band never rests on the model alone).
Below the threshold the report returns unchanged: an inconclusive run is
absence of evidence, never exoneration. With no model staged the function is
simply never called - the deterministic tiers stand alone, which is the
progressive-enhancement promise. The models themselves stay shell-side
(shells/web lib/ai-detect*, staged + licence-gated like OCR via
scripts/fetch-ai-detect-models.ts, AI_DETECT_STAGED=false until Andy's gate).

1.136.0 - additive (no HostV1 change): `src/text-watermark.ts`, the statistical
text watermark of Kirchenbauer et al. (arXiv:2301.10226) as pure exports:
`WatermarkScheme` / `REWORD_WATERMARK` (the public scheme Lolly's reword
generation embeds - gamma 0.25, delta 5, key 0x4c4f4c4c), `mix32` /
`isGreenToken` (the keyed vocabulary partition), `addGreenBias` (the embedder's
logit pass, shared by the web worker's logits processor and mirrored in the
desktop shell's native sampler), and `greenListZ` / `binomialTailP` /
`scoreTokenWatermark` (the detector: green counts over unique (prev, token)
bigrams thresholded on the EXACT binomial tail - at a lone sentence's 10-15
scorable tokens the normal z overstates the evidence - plus a sliding-window
pass so a reworded cluster inside a long human document still surfaces;
repetition is deduped so degenerate text cannot convict). Tokenizers stay
shell-side; the engine owns only the maths, so embedder and detector cannot
drift. The key is public by design - a match is a provenance disclosure, not a
cryptographic guarantee.

1.135.0 - additive (no HostV1 change): `buildPptxParts` learns slide-layout
galleries. `PptxBuildOpts.layouts` takes `PptxLayout[]` - each a named branded
layout with an optional bg fill, static furniture shapes/media (same shape
vocabulary as slides, so a vector logo stays an svgBlip), and `PptxPlaceholder`s
(title/ctrTitle/subTitle/body/sldNum) carrying role text styles + prompt text.
`PptxSlide.layout` binds a slide to its gallery entry; `PptxText.ph` binds a
text shape to a layout placeholder (`<p:ph>` in nvPr, own xfrm kept - the
template convention), which is what makes PowerPoint's outline view, Reset
Slide, and "New Slide" gallery work on an exported deck. With layouts present
the master also gains minimal `<p:txStyles>`. No `layouts` → byte-identical
pre-1.135 output. Modelled on the SUSE brand template's structure.

1.134.0 - additive (no HostV1 change): the embedded-metadata reader
(`src/file-metadata.ts`) learns to read the ISO BMFF container tree itself, not
just its XMP uuid box. An MP4/M4A/MOV dropped on /verify now discloses its
iTunes-style `ilst` tags (encoder, title, artist, date…), each track's handler
description, per-track codec summaries (H.264 720 × 1280, AAC 44.1 kHz stereo),
the mvhd created stamp and duration, the ftyp brand (with fragmented/DASH
delivery named), QuickTime `mdta` keys - an iPhone movie's make/model/software
and its ISO 6709 GPS fix, mapped like EXIF GPS - Android's `©xyz` GPS string,
and the `XMP_` udta box. New `FileMetadata.producer` (type `MediaProducer` on
the barrel): a maker-pipeline fingerprint matched byte-for-byte against known
packaging - today Google's, where the bare "ISO Media file produced by Google
Inc." handler note and/or an `©too` of exactly "Google" is the signature of
Gemini/Veo/NotebookLM AI downloads (`signature: 'ai-download'`), while the
dated "Created on:" variant is a YouTube-style server re-encode
(`'reencode'`). A fingerprint OF the pipeline, not a declaration BY it - the
verify view words it as "likely", never as a verdict. All parsing is
bounds-before-read (including loop bounds) against hostile sizes.

1.133.0 - additive (plans/130, no HostV1 change): `src/grade.ts`, the pure half
of the darkroom tool's look engine promoted into the engine so a shell can grade
a VIDEO with the same maths that graded the still. It exports the `.cube` and
`.3dl` readers (`parseCubeLut`/`parse3dlLut`, plus the try-both `parseLutText`),
the tetrahedral `sampleLut`, the in-place RGBA frame apply `applyLutFrame` (with
an `intensity` lerp the tool did not need), and `applyGrainVignette` - the film
grain lattice and vignette falloff, with two changes from the tool, both optional
arguments that default to its behaviour. The PRNG seed advances per frame (`seed
+ frameIndex * 9973`), so a clip boils like real stock instead of wearing one
frozen grain pattern; `frameIndex` 0 reproduces the darkroom still exactly. And
`refLongEdge` (with `GRAIN_REF_LONG_EDGE`, the 1080 reference every video
consumer passes, and the pure `grainCellPx` that computes it) measures the grain
lattice against the picture instead of the pixel grid: `grainSize` is a cell in
device pixels, so a grade previewed on a 960-wide frame and rendered at 1920
otherwise ships grain exactly twice as fine as the one that was approved. `CUBE_MAX_N`/`TDL_MAX_N` come across as the declared
bounds on untrusted LUT bytes, still checked before any allocation, and
`tests/fuzz`'s `lut-parse` target now fuzzes this module directly instead of
lifting the parsers out of the hook source. `gradeMulberry32` is darkroom's exact
PRNG variant and must NOT be deduplicated against `mulberry32` in
`zzfx-compose.ts` - same name, different sequence, every grain pixel would move.
The runtime's public surface also gains `getHydratedText` (the raw, non-escaping
sibling of `getHydratedString`, previously internal to the data-template path):
a shell reading a JSON hook extra out of the runtime - darkroom's `videoLook`
baked-look envelope is the first consumer - needs the quotes unescaped, and the
escaping variant would entity-encode them.
Tools never import the engine, so `community/darkroom/hooks.js` keeps its own
copy; `tests/grade-drift.test.ts` is what stops the two drifting.

1.132.0 - additive (plans/124 WP-E, no HostV1 change): `src/inpaint.ts`, a pure
TypeScript port of Telea 2004 fast-marching inpainting (`inpaintTelea`) - the
content-aware fill behind the web shell's Retouch dialog. DOM-free typed-array
math with mask-bbox windowing; deterministic; no model, no weights, no new
bridge surface. Also fixes `media-sniff.ts` `sniffVideoContainer`: an
ISO-BMFF ftyp box whose brands name the AVIF/HEIC image family is no longer
reported as an mp4 video (every AVIF upload was being routed into the video
pipeline). And `src/c2pa.ts`'s CBOR encoder now writes non-integer numbers as
float64 instead of throwing - a fractional manifest value (the TTS speed
0.8/1.2) was silently costing synthetic audio its whole Content Credential.

1.131.0 - additive (plans/127, no HostV1 change): `src/reword.ts`, the pure side
of on-device rewording - the deterministic rewrite-suggestion table
(`suggestRewrites`/`applySuggestion`; filler-opener deletions and plain-word
swaps, quote-masked, LEXICON_VERSION untouched), `rewordableSpans` (which
sentences of an analysed text are worth offering a model - style marks,
sentence-bounded, heat-ranked, capped), the shared prompt
(`buildRewordMessages`/`REWORD_SYSTEM_PROMPT`), and the gate
(`rewordGate`/`rewordCandidates`: a model candidate is offered only if it is no
longer than the original, keeps every number/link/name both directions, scores
no hotter on the analyser, and carries no artifact-tier finding). The model is
shell-side; accepting its output makes the save AI-flagged (`aiGenerated`),
per humanize.ts's provenance rule. `quotedAt` is now exported from
text-signals.ts so the suggestion table skips quoted phrases by the same rule.

1.130.0 - additive (plans/112 section 10, no HostV1 change): the `s=` STATE ADDRESS
becomes engine-visible. `UrlState` gains `slide` (the raw `s` value, carried
verbatim - `s` was already reserved, so no RESERVED change), and a new module
`src/frame-address.ts` exports `parseFrameAddress` + `selectFramePage` with the
`FrameAddress`/`FrameSelection` types: the one definition of what `s=2`,
`s=slide1` and `s=2.3` mean against the pages a render actually produced. It is
what makes the still-export filter (`?s=2&format=png` renders just that slide)
identical in the web fan-out and the CLI instead of two shells agreeing to
behave alike. DOM-free - callers pass the page ids they read off
`[data-frame-id]`, in render order. An address that names nothing resolves as
`unmatched` (never silently "the first page"); build steps parse but do not
filter, because a still export shows every build.

1.129.0 - additive (plans/125 v2, no HostV1 change): the text AI-likelihood
analyser grows confidence TEMPERATURES and a heat map. Every
`TextSignalFinding` now carries `heat` (0-1, its individual confidence grade -
1 = a hard artifact, ~0.3 = the softest style hint) so shells render graded
highlights instead of a binary flag; `TextSignalReport` gains `heatmap` (a
rolling 40-word-window density map, `TextHeatmap`/`TextHeatCell`) and `docKind`
('prose'|'markdown'|'code', detected or overridden via
`AnalyzeTextSignalsOpts.docKind` - code runs style tells on COMMENT text only
and skips prose statistics, so an AI word in a string literal never flags).
New signal families: chatbot boilerplate (`chatbot-leftover`, verbatim
assistant-register phrases in their own scoring bucket - unlike pure style it
can reach 'strong' when distinct phrases stack, and a QUOTED phrase is skipped
as a human writing about AI), unfilled template placeholders
(`template-placeholder`), paragraph-length uniformity (`uniform-paragraphs`),
and the sandwich detector (`ai-span`: an AI-dense region inside otherwise-quiet
human writing, found from the heat map's hot-run-vs-cold-median). The
fingerprint table roughly doubles (ChatML/GPT tags, OpenAI private-use
citation delimiters U+E200-E206, lenticular citations, canvas markers,
chatgpt.com/copilot.com/grok.com link params, Gemini cite_start +
googleusercontent placeholders, Llama/Mistral instruction tags, reasoning
<think> tags, Claude transcript + tool scaffolding), and `TextStyleGuess`
gains ranked `candidates` with the guess now COMPETED across per-family tell
lists (`FAMILY_TELLS`) rather than defaulting to Claude on any tic.
False-positive guards tightened: soft hyphens between letters (PDF/Word copy
residue) no longer read as invisible-char artifacts, and em-dashes flag on
density (>=15/1000 words), not bare count. `LEXICON_VERSION` (claudisms.ts,
re-exported) keys persisted analyses so a stored verdict from an older lexicon
is recomputed, not trusted. Pure exports only; no HostV1 method changed.

1.128.0 - additive (no HostV1 change): the EMF emitter learns LIVE text. The
vector IR gains a `text` prim (`VectorTextPrim` in `src/emf.ts`) and `emitEmf`
writes it as a real GDI font + string record pair (EXTCREATEFONTINDIRECTW +
EXTTEXTOUTW, with SETTEXTALIGN/SETTEXTCOLOR and a one-time SETBKMODE
TRANSPARENT), so exported text stays selectable and editable in Office and
Google Drawings instead of always arriving as outlines. Alignment maps
text-anchor to TA_LEFT/CENTER/RIGHT and the baseline to TA_BASELINE/TA_TOP -
the RENDERER's own font metrics resolve both, which degrades gracefully under
font substitution; rotation rides lfEscapement/lfOrientation. No Dx array is
written, deliberately: live means the destination lays the run out with the
metrics of whatever face it has. The IR producer (the shells' svg-ir walker,
textMode:'live') decides per run - anything GDI text can't express (tracking,
OpenType features, strokes, skew/anisotropic scale, centred dominant-baseline)
is still outlined to paths as before. A file with no text prims is
byte-identical to the 1.127 writer (nHandles stays 3; the font slot and the
bkmode record only exist when text does). WMF/EPS/DXF are unchanged and ignore
text prims. Shipped with the shells' EMF default flipping to live text
(`--text=outline` / the export panel's "Outline fonts" chip restores
text-as-paths), and EMF/WMF downloads re-typed `application/x-msmetafile` so
Google Drive routes them into Drawings/Slides.

Same release, same journey, second door: the flat-SVG → native-PPTX lowering
learns text. `svgToNativePptx` (src/svg-custgeom.ts, new alongside the
unchanged `svgToCustGeomPaths`) returns custGeom shapes PLUS plain `<text>`
runs as native `PptxText` boxes - font name, size, colour, bold/italic,
text-anchor as paragraph alignment, dy/em handling for d3 tick labels - so a
chart's labels arrive in PowerPoint and Google Slides as live, editable text
(Slides matches run font names against the Google Fonts catalogue, so a brand
face that lives there, like SUSE, renders real). Deliberately narrow: tracking,
textLength, per-glyph rotate, positioned/styled tspans, textPath, stroked text
or an anisotropic map return null and the caller keeps its raster path, so
nothing regresses. Partial opacity, though, now LOWERS instead of bailing -
DrawingML solids carry `<a:alpha>`, so `PptxRun`/line gained an optional
`alpha` and tinted gridlines, secondary labels and translucent track bars (the
constructs every real chart is made of - the old opacity bail rasterised every
chart-creator render) ride through with their transparency; group `opacity`
multiplies down per leaf, the svg-ir flatten. The web shell's PPTX walker
feeds it computed-baked attributes (export-pptx.ts bakeTextStyles - fonts and
paint for text, paint for drawables) and then strips spent `<style>` blocks,
whose mere presence was the other guaranteed raster bail (the community
brand-font pattern puts one in every tool's `<defs>`); the same bake fixes the
svgBlip picture path's serif font substitution. Verified against the real
chart-creator donut markup: 4 slice paths + 8 native centred text runs.

1.127.0 - additive (plans/125, on-device OCR): `HostV1` gains an optional
**`ocr?: OcrAPI`** - a plain RGBA frame in, the text the image contains out, as
lines with axis-aligned boxes and per-line confidences (`OcrResult`/`OcrLine`).
A structural sibling of `matte`/`upscale`: the shell owns the ONNX runtime, the
one-time consented model download and the memory bound; the caller sees only
pixels and plain text. WASM-only (`backend()` never reports webgpu - the models
are small and ort-web's GPU kernels reject ops these graphs use). Feature-detected
and NOT capability-gated. Unlike matte/upscale it produces no pixels, no derived
asset and NO provenance - reading text is not a media edit - and it is a
best-effort read a shell presents as a correctable draft, never a verdict. Any
byte-level signal in the source's digital text (invisible characters, homoglyphs,
a text watermark) is lost in rasterisation, so it survives only on native digital
text, not on an OCR read. First use: "Copy text" on a catalog asset. Older shells
simply lack it.

1.126.0 - additive (plans/114 Wave 3, the OS share sheet): `host.export` gains two optional verbs -
**`share(blob, opts?)`** hands finished bytes to the platform share sheet (the Web Share API
`navigator.share` on web; native Android `ACTION_SEND` on the Tauri mobile shell - desktop/iOS
native is a later draw-down), resolving `true` when the sheet handled it (a deliberate user-cancel
counts, so the caller does not then also dump a download) and `false` when it could not share so the
caller falls back to `download()`; and **`canShare(opts?)`** - a synchronous probe for whether
share() will actually reach a sheet on this shell (web Web Share enforces a fixed file-type safelist
that excludes the private `application/vnd.lolly+zip` / `.lolly`, so it is `false` on Chromium). The
Share modal's "Send to…" is rendered ONLY when `canShare` is true, so it never silently degrades to a
download while claiming a share. First use: sending a `.lolly` file from the Share modal. Never
watermarks or re-encodes. Older shells simply lack both.

1.125.0 - additive (plans/116, the consent gate): inputs gain an optional **`notice`**
string - always-visible fine print a shell renders above the control, unlike `help`
(which sits behind an info button). Reserved for what the user should read BEFORE
typing; its first use is the network disclosure on an input whose value triggers a
lookup (meeting-planner's host city → open-meteo geocoding). Schema (both copies),
`InputSpec`, the i18n sidecar overlay (`inputs.<id>.notice`) and the catalog
validator all learn the key. Old engines tolerate the field (the input def is
permissive), so tools using it need no engineVersion floor.

1.124.0 - additive (plans/111 M2, the Flythrough tool's camera): a new optional bridge API
**`host.keyframes`** with one method, `keyframes.sample(kf, count)`. It runs the engine's
`parseKf` + `evaluateKf` at `count` times evenly spaced across the track's own span and hands
back each pose as a channel→value map. This lets a tool TEMPLATE (which cannot import the
engine) drive motion from the SAME `kf` wire the Design tool's camera uses - the interpolation
and easing stay canonical in the engine, and only the mapping of channels onto the scene is the
caller's. The Flythrough tool uses it for a URL-shareable custom `camera` track; without it, the
tool falls back to its built-in parametric moves.

1.123.0 - additive (plans/111 M1, the dedicated Flythrough tool): a new optional bridge API
**`host.lift`** with one method, `lift.svg(source)`. The shell fetches + sanitises an SVG named
by URL and runs the engine's `enumerateSvgLayers`, returning each layer as a standalone SVG
document + its ink bbox (in paint order) plus the source viewBox (`LiftLayer` / `LiftResult`).
It exposes the CANONICAL layer enumeration - the same the Design tool's Lift and the CLI Tier-A
path use - to any tool TEMPLATE, which cannot `import` the engine (it runs as an IIFE / a hook's
`new Function`). NOT gated by a capability: a shell without a safe SVG fetch/sanitise path simply
omits it (the Flythrough tool then flies one flat plane instead of depth layers). The DEPTH maths
that turns layers into a scene stays the caller's - this primitive returns geometry, not a scene.

1.122.0 - additive + corrective (the plans/104 P3.2 adversarial review): `enumerateSvgLayers`
gains **`cropScale`**, the per-axis scale - user units → destination px - at which the caller is
about to place the cropped rows, and `cropFor` snaps each crop outwards to whole px of **that
ROW** instead of whole USER units.
⚑ **The two are the same thing only at scale 1, and that was the only configuration 1.121
measured.** Every fixture in `tests/svg-lift-identity.browser.test.ts` was 320×240 into a
320×240 box - k = 1 with an integer viewBox, where whole user units are also whole row px - so
1.121's "fidelity-neutral, measured" claim was made on the single case that could not see the
defect. A lifted box on a canvas is any size, so k is arbitrary: `docs/shots/brand-colours.svg`
in a 1000×625 box measured **88 675** channels beyond ±1 with the crop on against **1 758** with
it off (max 189 vs 63), and `seq-studio-timeline` 48 355 against 518 with a MEAN of 1.54 - the
whole layer bilinear-filtered back onto the pixel grid, i.e. every anti-aliased edge, which on
dense UI screenshots is all the text and every hairline. With `cropScale` supplied those two land
**exactly on the uncropped floor** (1 758 vs 1 758; 521 vs 518). The derived viewBox is now
usually fractional, which is the right way round - a viewBox only has to be a superset of the
ink, a row has to be a rectangle of pixels.
⚑ **The honest boundary, measured, because 1.121's sentence is what this entry is fixing:** a
crop is fidelity-neutral when the row it maps to lands on the pixel grid. When the SOURCE box's
own content rect is FRACTIONAL (a 443.78-unit-tall shot drawn 550.625 px tall), the browser
rasterises that fractional container into a rounded bitmap and scales it, while an integer-sized
cropped row escapes that filtering - so the two disagree by a fraction of a pixel over the whole
ink no matter how the crop is snapped (isolated: shortening one layer's viewport from 443.78 to
266 at scale 1 and origin 0, 283 px beyond ±1, max 89). That residue is the renderer's container
rounding, not the crop's arithmetic, and it is measured in the identity suite's new
fractional-container case rather than claimed away.
`cropScale` is optional and defaults to 1:1, so a caller that says nothing gets 1.121's exact
arithmetic. Shell side: `liftCropScale` (free-canvas-math) answers it from the same
`liftContentRect` that places the rows, so the dialog and the write cannot disagree about k.
⚑ **Also corrective, in prose only:** 1.121 described `dofBlur`'s tilted branch as "effᴰ re-read
at `D = P − κ(z − camZ)`" as though that were the LAYER's depth. It is the aim column's. `dofBlur`
takes a depth and no position, so under tilt every layer gets the on-axis number: at `rx = −40`,
`f = 600`, `a = 1`, a layer at frame centre wants 24.83 px and gets it, one in the near field
(centre y 918, D 957) wants 46.35 and still gets 24.83, one in the far field (D 1443) wants 15.55.
Up to ~1.9× out on the near side. The approximation is unchanged - correcting it is a signature
change plus a matching edit in both evaluators, so it wants a measured pass with its own goldens -
but it is now written down where the branch is, instead of implied away.
⚑ **`KF_MATRIX3_IDENTITY` is no longer exported from the barrel.** 1.121 added it and nothing in
`engine/`, `shells/`, `tests/` or `packages/` read it; since a minor's additions are permanent, an
unused export is a forever commitment made by accident. The untilted tier returns `m: null` rather
than an identity (that IS the byte-identity gate), so there was no caller to give it.

1.121.0 - additive (plans/104 P2, the tilt tier): `rx`/`ry` stop being channels that merely
parse. `engine/src/keyframes.ts` grows the homography half of the projection - `cameraTilted`
(the gate), `KfMatrix3` + `kfMatrix3dCss` (a 2D homography as the one CSS transform that
performs a perspective divide), `projectSurfacePoint`, and a `m: KfMatrix3 | null` field on
`KfProjection`. `KfLayerPose` gains optional `w`/`h` (the layer's surface extent, read only by
the tilted branch). No HostV1 method changed.
⚑ **The camera ORBITS its aim point; it does not swivel in place.** `C = Q + R·(0,0,P)` with
`Q` the point the untilted camera was already looking at, so the first degree of tilt pitches
the artwork about the centre of frame instead of sending it out of the bottom of it. At
`rx = ry = 0` the camera is exactly where it always was and every formula reduces
algebraically to the affine fold - including the element-local matrix, which collapses to the
`translate(dx, dy)` the DOM path has always written (pinned as a golden, and the reason
`KfProjection.scale` still carries eff: the matrix has the centre magnification divided back
out so no other consumer has to know about tilt).
⚑ **The behind-camera guard moves from the layer's PLANE to its nearest CORNER.** A pitched
camera puts one edge of a screen-parallel layer closer than the other, so the plane ramp would
let a corner cross `w = 0` - which is not a soft failure, a homography with a sign change in
its denominator paints garbage. Ramping on `Dmin` over the four posed corners means the layer
is fully faded before any part of it can get there, and the matrix handed out always has a
positive denominator over the whole box. Identical expression to the affine ramp in ℝ; the
untilted path still evaluates the original spelling, so it is identical in IEEE-754 too.
⚑ **DOF reads distance along the VIEW AXIS.** `blur = a·K·|z−f|·effᴰ(z)·effᴰ(f)·κ/P` with
`effᴰ` re-read at `D = P − κ·(z − camZ)` and `κ = cos(rx)·cos(ry)` - the orbit lowers the
camera's height above the surface, so both the layer's and the focal plane's depths move and
their separation picks up its own κ. κ = 1 is the shipped expression, evaluated in the shipped
order.
The exact-zero test on both angles is the byte-identity gate throughout: an epsilon would make
a track keyframing `rx` from 0 to 40 change tiers mid-move, at whatever threshold was picked.

**Also in 1.121.0 (plans/104 P3.2, lift intelligence - one milestone, one minor):**
`engine/src/svg-layers.ts` learns two things the P3.1 acceptance pass measured the lack of,
and `keyframes.ts` gains `depthForEff`, the inverse of `projectDepth` (`z = camZ + P(1 − 1/eff)`)
- because depth is the wire and MAGNIFICATION is the taste, and the two are only the same
sentence at one perspective.
⚑ **A layer holding nearly all the artwork is opened up.** `docs/shots/brand-colours.svg`
enumerated into 5 layers of which ONE held 472 of the document's 492 paint elements - a picture
with a frame around it, not a stack. A candidate over `SVG_LAYERS_HERO_SHARE` (⅔) is now
descended into and re-clustered, up to `SVG_LAYERS_HERO_ROUNDS` times. Two things differ one
level down: groups cluster too (at the root a `<g>` is a layer because the author said so;
below a hero that signal has just been MEASURED as uninformative), and the count is budgeted -
a raw descent of that file yields 80 candidates, so the merge distance walks up
`SVG_LAYERS_HERO_GAP_SCALES` until the level fits `SVG_LAYERS_HERO_BUDGET`, and merging is
bounded by `SVG_LAYERS_PEER_AREA_RATIO` so a content pane cannot absorb every card on it.
Measured: 5 → 16 layers on brand-colours, every other banked shot unchanged.
⚑ **A derived document is CROPPED to its own ink**, and `SvgLayer.viewBox` reports the rect
(`SvgLayersResult.viewBox` carries the source's, `svgRootViewBox` reads it without enumerating).
A full-stage document made every lifted layer a full-stage box, so `shadow: depth` on a 16 px
icon cost a full-frame gaussian - which is what aborted the encoder watchdog on three of the six
acceptance shots. Measured after: the filtered area falls to 6–32 % of the full-stage cost, and
the P3 demo's shadow cache goes from 1.2× to 5.6× faster than uncached.
A viewBox is also a CLIP, so the crop is a stack of refusals: every member measured, no
percentage length (tested per element, so a gradient's `offset="100%"` in a carried `<defs>`
cannot refuse a crop it has nothing to do with), no `marker`, no carried `<style>` at all, filter
regions RESOLVED through `filterUnits="userSpaceOnUse"` and unioned in (which is exactly what our
own walker emits for a CSS box-shadow) rather than guessed at, a pad for stroke half-widths times
the worst legal miter, the result intersected with the source viewBox and snapped outward to whole
user units. ⚑ **The "fidelity-neutral, measured" claim this entry made is WITHDRAWN - see
1.122.0.** It rested on `tests/svg-lift-identity.browser.test.ts` matching its pre-crop channel
count exactly, and every fixture in that suite is k = 1 with an integer viewBox, the one
configuration in which snapping to whole user units also lands on whole row px. Both behaviours
are opt-out (`heroDescent`,
`cropToInk`), and opting out reproduces 1.119/1.120 byte for byte.

1.120.0 - corrective (+ one additive constant): `engine/src/svg-layers.ts`, the adversarial
review of the 1.119.0 lift. Five things that were true of the prose and not of the code.
⚑ **A root that composites AS A UNIT is now refused, not split silently.** `UNIT_PROPS`
(`opacity` below 1, `filter`, `mask`, `mix-blend-mode`, `isolation`) was tested on a descended
wrapper `<g>` and never on the `<svg>` itself, while `rootAttributes()` re-emits the root
verbatim into every derived document - so `<svg opacity="0.55">` had its opacity applied N
times over instead of once over the composite. Measured in Chromium against the browser
suite's own harness (320×240, two overlapping groups): 45 203 channels beyond ±1 where the
suite allows 154, mean absolute error 5.70; a root `filter` moved 12 952. Both produced zero
warnings. There is no split that preserves either picture, so the answer is the wrapper's:
`kept the artwork whole - its \`opacity\` applies to all of it at once`, layers `[]`.
⚑ **Cross-layer references are resolved from the WRAPPERS and the CARRIED markup too.** The
repair scanned the layer body only, so a descended `<g clip-path="url(#c)">` whose `<clipPath>`
lives inside one of the layers left every other layer unclipped - Chromium renders an
unresolvable `clip-path` as no clip at all: 76 800 channels different, warnings empty. Same
omission for a carried `<clipPath><use href="#…"/></clipPath>` (the shape Illustrator emits).
Both now repair to 0 channels different. References past `SVG_LAYERS_MAX_REFS` are named in a
warning rather than quietly dropped.
⚑ **Id resolution is off the caps' PRODUCT.** "Already resolvable here?" was a fresh `RegExp`
per (layer × reference) over the whole body and the whole carried markup: 64 layers × 64 refs
× ~4 MB is ~16 GB of scanning, all of it inside the declared caps. Measured on the shipped
code, on the main thread, behind the dialog's "Reading the artwork…" panel: 1 832 ms for plain
filler and 10 682 ms when the filler near-missed the regex, against 1 ms with no references at
all - the same hazard `SVG_LAYERS_MAX_CANDIDATES` exists to close, on a different axis. Now a
byte-span query against one id index: 6 ms and 9 ms, and the module's "work is linear in the
input length" is true again (with the one documented exception, the quadratic clustering the
candidate cap bounds).
⚑ **`DROP_TAGS` applies at ANY depth.** `<title>`, `<desc>`, `<metadata>` and `<script>` were
filtered out of the nodes the enumerator ENUMERATES, but a layer body is a verbatim slice, so
`<g><script>…</script></g>` and `<g><title>Andy's draft</title>` rode through whole while the
header, this changelog and a test all read as though they could not. The spans are spliced out
of the slice now - every emitted fragment is still verbatim, it just has holes.
⚑ **Correction to 1.119.0's own wording**: "the ingest-time PII strip is not undone by a lift"
described a guarantee nothing implements. `stripMetadata` runs on PNG/JPEG only and behind an
opt-in flag; an uploaded SVG takes the DOMPurify branch, which keeps `data-*`. Dropping the
three metadata ELEMENTS is a property this module owns; `data-name`/`inkscape:label` survive an
upload today, lift or no lift, and the module header now says so.
Additive: `SVG_LAYERS_HEAVY_BYTES` (8 MB), exported and barrelled. Carrying the whole `<defs>`
into every layer is free in pixels and not free in bytes, and only the layer COUNT was bounded:
an ordinary 1.0 MB file (one `<pattern>` holding a PNG, 24 groups) derives 24.0 MB, and the
shell writes every byte into IndexedDB on one confirm click - ~256 MB at the caps, silently.
The enumerator now prices the result and warns, so the dialog can say so before the click.

1.119.0 - additive: `engine/src/svg-layers.ts` - "Lift layers" (plans/104 section 7 P3).
`enumerateSvgLayers(markup)` reads a sanitised SVG and returns one standalone `<svg>`
document per layer: the root's direct children in paint order, every `<g>` a layer, stray
leaves clustered SPATIALLY with `pdf-artwork.ts`'s posture verbatim (group is a hint, never
a requirement), a lone wrapping `<g id="Layer_1">` descended through unless its own
attributes composite its children as a unit. Each derived document carries the root's
attributes and the WHOLE of every non-rendering sibling (`<defs>`, `<style>`, paint
servers), which is what makes the layers a byte-exact PARTITION of the original: `<defs>`
paints nothing, `source-over` is associative, so stacking the N documents in order
reproduces the source - section 7's identity property, asserted structurally in
`tests/svg-layers.test.ts` and as rendered pixels in `tests/svg-lift-identity.browser.test.ts`.
⚑ Measured amendment to section 7's wording: the STRUCTURAL identity is byte-exact, the RENDERED
one is exact to within compositing rounding - a browser rasterises each layer into its own
8-bit premultiplied buffer, so it rounds twice where one pass rounds once (Chromium,
320×240: every channel within ±1 except ≤ 0.025 % of them, worst single channel 56/255 at a
near-zero-coverage spike). Not a lift defect and not removable from here; the numbers and
the bounds live in that test's header.
Two hazards are handled rather than hoped about: a cluster that another layer paints
through is split back into contiguous runs (paint order is never reordered), and a
`<use href="#p">` whose referent now lives in a DIFFERENT layer has that element copied
into the borrowing layer's own `<defs>`, where it cannot double-draw. Names stay stripped
- labels are `Layer 1..N` by index, and `<title>`/`<desc>`/`<metadata>` are dropped from
the derived roots, so the ingest-time PII strip is not undone by a lift. DOM-free by
design (bounds are analytic, from geometry attributes and path control points via
`parseSvgPath`), so the CLI can lift too. Untrusted-input caps are named and exported:
`SVG_LAYERS_MAX_CHARS` 4 MB, `SVG_LAYERS_MAX_TAGS` 40 000, `SVG_LAYERS_MAX` 64 layers,
`SVG_LAYERS_MAX_CANDIDATES` 4 000 root children clustered (the clustering is a pairwise
union-find, so its cost is quadratic - measured before the cap: 10 000 leaves 0.7 s,
20 000 leaves 4.3 s, 39 000 leaves 16 s, i.e. a hang on markup a stranger sends),
`SVG_LAYERS_MAX_DEPTH` 64, `SVG_LAYERS_MAX_DESCENT` 8, `SVG_LAYERS_MAX_REFS` 64. BOTH
count caps merge the TAIL rather than truncating - a contiguous run at the end of the
document folds into one layer, so paint order is preserved and a cap can never drop
artwork. Nothing throws; junk yields fewer layers and more warnings. No HostV1 method
changed.

1.118.0 - additive: the `kf` wire grammar gains the `w` and `h` channels
(`engine/src/keyframes.ts`; plans/104 section 5.2, the P1 reversal - Andy, 2026-08-12 hands-on:
"I can't change width and height of elements and have them tween"). Both are ABSOLUTE px
and REPLACE the box's own size for their segment, exactly as `z` replaces the `z` field -
a multiplier reading is what `s` already is, and `s` does not reflow. Clamped to
[0, 16384] (twice `PLATE_LONG_SIDE_LARGE`: this is the untrusted-input backstop, the
operative limit is the plate budget's long-side cap, which knows the export scale),
quantised at 0.01 like every other px channel. The vocabulary stays append-only - the two
names are added at the TAIL of `KF_CHANNELS`, because that array is the canonical
serialisation order and inserting in the middle would re-spell tracks already on the wire.
Consequence, and the reason this is a minor rather than a footnote: `KF_MAX_CHARS` is
DERIVED from `KF_MAX_KEYS`, and two more channels are 20 chars per key - the widest key
goes 154 → 174 chars and a full-density track 39 679 → 44 799 - so the cap moves
40 960 → 49 152 to keep dominating (`tests/keyframes.test.ts` re-derives it and would have
failed otherwise). No HostV1 method changed. Consumers: the sequence DOM applier writes
`width`/`height` per frame - the one deliberate exception to the no-layout-writes rule,
because text REFLOWING is the whole point - and the canvas compositor treats a w/h-tweened
layer like a live Lottie (per-frame re-capture), since a stretched plate would diverge from
the preview's reflow and parity beats speed.

1.117.0 - additive: C2PA 2.4 text-binding WRITE side (`engine/src/c2pa-containers.ts`,
`engine/src/c2pa.ts`; plans/105 M3 - `plans/105-m345-brief.md`,
`plans/105-c2pa-text-bindings-and-docs-mastheads.md` section 5). `C2PA_FORMATS` gains `html`, `js`,
`css`, `md`: `placeHtml` (section A.7 inline form) inserts/replaces `<script type="application/c2pa">`
in `<head>`, excluding the WHOLE element (opening tag through closing tag inclusive) - wider
than the SVG placer's base64-only exclusion, because that is what section A.7.1.3 requires; `placeArmor`
(section A.9) writes the `-----BEGIN/END C2PA MANIFEST-----` block as a `data:application/c2pa;base64,…`
URI inside each host language's comment syntax (`//` js, `/*! … */` css with the preservation
hint, `<!-- -->` md), end-of-file, one exclusion over the whole block, LF/CRLF only. A new
`html-fragment` format registers a documented Lolly profile - markup+script fragments (no
`<head>`, so section A.7 does not apply) carry the same section A.9 armour mechanics in an HTML comment; it is
real C2PA, spec-adjacent only in its carrier convention, and reports itself as exactly that, never
as section A.7. The two-pass placer contract holds for all four: bytes outside the exclusion depend only
on manifest length. `buildC2paManifest` gains an optional `aiDisclosure` input - assertion label
`c2pa.ai-disclosure` (section 18.28), CBOR map `{modelType, modelName?, modelIdentifier?,
contentProfile?: {humanOversightLevel}}`, `modelType` defaulting to the generic
`c2pa.types.model` - referenced from `created_assertions`, plus `specVersion` (`'2.4.0'`) inside
`claim_generator_info` (the 2.4 move off the claim). M1's `report.aiDisclosure` reader round-trips
every new field. Also new: an external-store build path (for M5) that signs bytes with a
whole-document hash (no exclusions) and returns the JUMBF store without placing it in any
container - the section A.7 link form / section 11.4 external-manifest shape - with optional ingredients via
the existing `prepareC2paIngredientFromStore` machinery. No shipping library (c2pa-rs v0.90.10)
implements section A.7/section A.9 yet, so this write path is validated by spec-literal fixtures and our own
M1 read path, not third-party interop - flagged, not hidden. No existing signature or export
behaviour changed; a call that never sets `aiDisclosure`/`specVersion` and never targets the new
formats is byte-for-byte the 1.116.0 behaviour.

1.116.0 - additive: `verifyC2pa(bytes, { externalManifest })` (plans/105 M2 section 7). C2PA 2.4
section A.7.1.2 (`<link rel="c2pa-manifest">`) and section A.9.3 let a text asset REFERENCE its credential
instead of carrying it; 1.115.0 reports that honestly (`manifest.inaccessible` + the URL on
`report.textBinding.manifestUrl`) but could never check such a document, because resolving the
reference is network I/O and the engine does none. The new option closes that loop without
moving the rule: the CALLER fetches the sidecar under its own policy - the web shell only for a
same-origin URL, only on an explicit "Fetch and check" click - and hands the bytes back in. The
store is then verified against the document exactly as an embedded one would be (the link form's
binding is the whole document, no exclusions, so the existing hash pipeline runs unchanged).
It is consulted ONLY when the asset carries no store of its own, so a caller-supplied manifest
can never shadow an embedded one, and `report.textBinding.externalManifestUsed` marks every
report that used it - "these bytes match a credential served from over there" must not be able to
print as "the credential inside this document is intact". No existing signature or report field
changed; a call without the option is byte-for-byte the 1.115.0 behaviour.

1.115.0 - additive: C2PA 2.4 text-binding READ side (`engine/src/c2pa-extract.ts`,
`engine/src/c2pa-verify.ts`; plans/105 M1 - `plans/105-m1-brief.md`, `plans/105-c2pa-text-bindings-and-docs-mastheads.md`
section 1-3). `SniffFormat` gains `'html' | 'text' | 'code'`, sniffed in a fixed order (binary
magics → html → svg → code → text) ahead of the existing loose `<svg` scan, so a pasted
HTML document with an early inline `<svg>` no longer mis-sniffs as `'svg'`. Three new
extractors - `extractC2paFromHtml` (section A.7: `<script type="application/c2pa">` in `<head>`
or `<link rel="c2pa-manifest">`, at most one association), `extractC2paFromArmor` (section A.9:
the `-----BEGIN/END C2PA MANIFEST-----` comment-armour block, `data:` URI or external URL
ref), and `extractC2paFromTextVS` (section A.8: the U+FEFF + variation-selector wrapper, magic
`C2PATXT\0`, version 1 only) - all implementing a new `extractC2paDetailed(bytes, format)`
that returns `{ store, externalUrl? }`; the engine never fetches an external ref, that's
the shell's call. Hash validation in `c2pa-verify.ts` gets an `html`/`code` branch reusing
the existing raw-byte exclusion walk, and a distinct section 15.12.1.3 pipeline for `text`: locate
every wrapper, NFC-normalize (`String.prototype.normalize('NFC')`) before UTF-8 encoding
and hashing, match the wrapper whose byte range exactly equals the assertion's exclusions,
and report a fragment-honest status when a wrapper decodes but doesn't hash-match (pinned
against a composed-vs-decomposed é fixture). `report.aiDisclosure` now reads the
`c2pa.ai-disclosure` assertion (section 18.28: `modelType`/`modelName`/`modelIdentifier`/
`oversight`) for ALL formats, and `claim_generator_info.specVersion` is read alongside the
tolerated claim-level field. Read-only: no writer/placer, `C2PA_FORMATS` untouched - write
side is M3. New suite `tests/c2pa-text-bindings.test.ts`.

1.114.0 - additive: `engine/src/keyframes.ts` - keyframe tracks, the `kf` wire grammar,
and the depth-camera projection (plans/104 P0). No HostV1 method changed; this is a new
pure module on the public surface, which is where the engine already keeps wire formats
(url-mode, blocks) and where the plan put it (section 12 Q9) so the goldens live at the repo root
and a future CLI posed-still path is free.

What it owns. **The wire**: `parseKf`/`serialiseKf` over the LOCKED section 5.1 grammar -
keyframes separated by `*`, tokens by `_`, first token `t<ms>` in local box time, charset
`A–Z a–z 0–9 - . _ * ( )` and nothing else (every member is encodeURIComponent-unescaped
and safe inside double quotes in bash/zsh, because "the CLI is URL mode under a different
transport" is law; `!` is out for exactly that reason, which is why a custom bezier is
paren-delimited `eb(0.32)(0)(0.67)(1)`). A channel token matches the LONGEST channel name
whose suffix parses as a strict decimal, so `rx-8` is `rx` at −8 and never `r` followed by
junk; anything that matches nothing is skipped, never thrown. Parse caps are the
untrusted-input posture, since a `kf` value is free text that can arrive from a
hand-edited share URL: 256 keyframes, `KF_MAX_CHARS` chars, `t` clamped to an hour, every
channel clamped (`b` 0…300, `o`/`a` 0…1, `s` 0.01…100, degrees and `p` likewise; `z`
±12000, because one `kf` grammar carries both a box's lift and the CAMERA's dolly, and
`camZ` is the only zoom control there is - the per-box field's own −300…900 is
`KF_Z_FIELD_CLAMP`, applied where that field is read) and quantised at the section 4.6 quanta -
`t` integer ms, px 0.01, unit-ish 0.001. Parse applies the clamps and quanta too, which is
what makes the round-trip law `parse(serialise(parse(s))) === parse(s)` true by
construction rather than by luck - and the char cap is DERIVED from the key cap
(`KF_MAX_KEYS` × the widest a keyframe can serialise to, 40 960 > 39 679) so that stays
true at full density instead of only for short tracks: two caps that cannot both be met
would mean the module emitting a wire it then truncates. That is also what lets the hooks
hold their strict-emission rule: parse, re-serialise, emit, so raw user text never reaches
a `data-t-kf` attribute.

**Easing**: eight named preset tokens that round-trip BY NAME - `el ei eo eio ev ea es ek`
(linear, ease-in, ease-out, ease-in-out, overshoot, anticipate, smooth, snappy) - plus
`eh` hold and the custom `eb(...)`. The first six are byte-identical to the web shell's
`EASING_POINTS`, so an ease authored on a transition and one authored on a keyframe are
the same curve; `smooth` is `cubic-bezier(0.4,0,0.2,1)` as the plan specifies and `snappy`
is `cubic-bezier(0.4,0,0.6,1)` (Material's "sharp": the same in-ramp as smooth, a much
later out-handle). `kfEaseToken` ⇄ `kfEaseCss` is the mandatory bidirectional adapter
between a track token and the canonical `cubic-bezier(a,b,c,d)` wire the easing editor
speaks - the canonical spelling uses commas, which the charset bans, so without the
adapter the two vocabularies could not meet. `cubicBezierAt` is a deliberate local copy of
the shell's (the engine must not import from a shell), pinned by golden tables on both
sides.

`subdivideKfEase(ease, λ)` is the segment-splitting half of the same vocabulary, and the
reason a trim/split/join rebase (section 5.6) can be honest rather than approximately honest: a
segment interpolating `av → bv` through eased progress `E`, cut at the time fraction λ,
needs `E_L(u) = E(u·λ)/E(λ)` before the cut and `E_R(u) = (E(λ + (1 − λ)u) − E(λ))/(1 −
E(λ))` after it - exactly the de Casteljau halves of the cubic at the parameter where
x = λ, each rescaled back into the unit square, returned as canonical tokens (a half that
lands on a preset comes back BY NAME). It reproduces the original to the bezier quantum;
the THREE inexpressible cases keep the original token and say so - `eh` has no bezier to
split; `E(λ) → 0`/`→ 1` make the half's endpoints coincide, so a two-point segment is
constant whatever curve it carries; and a renormalised half whose control y leaves ±10
cannot be spelled on the wire at all. That third case is the one the M1 review found:
`easeFromPoints` CLAMPS y to ±10, which is right for an author typing a wild bezier and
catastrophic for a subdivision - a half computed at y = −40 came back spelled −10, a
completely different motion, silently. Detected and refused now, which also states the
residual honestly: only the overshoot family reaches its own endpoint value in flight
(`ev` crosses E = 1 at λ ≈ 0.369, `ea` returns to 0 at λ ≈ 0.274), and around each
crossing there is a narrow band - λ ∈ [0.348, 0.387] and [0.264, 0.284] - where the halves
are an approximation with up to ~0.10 of error in E, falling to zero at each edge. The
earlier claim that "the excursion is bounded by the endpoints' separation" was false
exactly there: `ev`'s endpoints COINCIDE while its excursion is 56 % of travel. That is an
expressive limit of any easing vocabulary, ours or CSS's, and the tests sweep both bands.

**Evaluation**: `evaluateKf(track, t, channels?)` is sparse per channel - each channel
interpolates between the nearest keyframes that MENTION it, so a diamond in between that
says nothing about it is transparent, using the earlier mentioning keyframe's ease, and
clamp-holds outside the authored range. A channel the track never mentions is ABSENT from
the result, so a consumer can tell "not authored" from "authored 0". The segment ease
governs every channel EXCEPT `o`, which always interpolates linearly (a fade that tracks a
slow curve turns to mud once the frame has been through video compression) - `eh` still
holds it, like any channel. Tracks are plain data (arrays of `{t, ease, v}`), so a track
survives `structuredClone` to a worker; the bezier cache is a module-level Map keyed on
the token string, per thread, never a compiled closure inside the cloned form.

**The projection**: `projectLayer` is the section 4.1 fold verbatim - `cx = bx + dxT + dxK`,
`eff = P/(P − (z − camZ))`, `cx' = W/2 + (cx − camX − W/2)·eff`, returning
`{dx: cx' − bx, dy, scale: eff, alphaGuard}` in stage-native px BEFORE the export scale S.
The transition and keyframe offsets sit INSIDE the projection and therefore scale by eff,
which is the whole point: the naive reading (camera displacement added to an unscaled
offset) makes a slide enter land short on a lifted layer. Rotation is untouched because a
uniform scale commutes with it. `projectDepth` carries the section 4.5 behind-camera guard as
formula, part of the byte-stable contract: `u = (z − camZ)/P`, eff uses `min(u, 0.9)` so
`eff_max = 10`, `alphaGuard = clamp((0.9 − u)/0.1, 0, 1)` - eff FREEZES at its clamp while
alpha ramps, so the pole is unreachable and everything stays continuous. eff is evaluated
in P-space (`P/(P − min(dz, 0.9P))`) and held to `KF_EFF_MAX`, so the clamp returns exactly
10: `1/(1 − 0.9)` is 10.000000000000002, and a declared maximum the function can exceed is
no use to the plate buckets and λ budget that measure themselves against it. `dofBlur` is the
section 4.4 corrected formula `a·K·|z − f|·eff(z)·eff(f)/P` with `K = 40` px at `P = 1200`
exported as `DOF_K`; the `eff(z)·eff(f)` factor is the correction, since without it
dollying toward an out-of-focus layer SHARPENED it. `resolveCamera(cameras, t)` is the
section 5.4 cuts rule - latest-in-array clip whose half-open window covers t, folded to a pose -
and with no camera covering t it returns the DEFAULT camera (P = 1200, pose 0), never a
literal identity: an identity would swallow z, while the default projects z = 0 at eff = 1
so every existing document renders byte-identically. Every channel of the resolved pose is
re-held to its declared range on the way out (not just `p`): `ev`/`ea` overshoot by design,
so a segment between two in-range keys leaves the range mid-flight, and the resolved pose
is the public contract the camera panel and the plate budget read. `p` is perspective
strength (FOV), never magnification: `eff(z = camZ) === 1` for every value of it, which is
why a dolly is `camZ` and why `p` is a no-op on a flat scene.

1.113.0 - additive: `runtime.startLive(opts?)` gains `{ source?: 'camera' | 'asset' }`.
The live frame loop was built for the camera, but a shell can equally feed it a
decoded ANIMATED ASSET (an SVG with CSS/SMIL animation, a GIF/APNG, a video) -
same onFrame hook, same drop-overlap throttle, same render path. What must differ
is provenance: only `source: 'camera'` (the default, so every existing caller is
unchanged) marks rendered frames as a live device capture (`liveCameraShown` →
IPTC digitalCapture in the export's C2PA capture signal); `source: 'asset'`
renders identically but never sets that flag, because claiming a sensor capture
for replayed file content would be a false statement in a signed manifest. No v1
method changed; the zero-arg call keeps its exact behaviour.

1.112.0 - additive: `runtime.applyPatch(values)` - an atomic multi-input apply with ONE
render (plans/100 section 5, wave 0.4). The batch counterpart to `setInput`, for a remote
collaboration op that arrives as a set of values (and equally for `/multi` and URL
hydration). Every value passes through EXACTLY `setInput`'s constraint path
(`updateInput` → `constrain`), so a batch can never put anything in the model a keystroke
couldn't; a key naming no declared input - version skew between peers - or one whose value
the constraints reject is dropped ON ITS OWN, leaving the rest of the batch to apply, and
nothing throws mid-apply (section 11.11). `onInput` still runs per CHANGED id, sequentially in the
object's insertion order, under the same `HOOK_BUDGET_MS` time-box and warn-don't-throw
handling `setInput` uses - the hook contract is per-input and does not change meaning
because the values arrived together. What coalesces is the RENDER: subscribers are notified
exactly once, after the last hook, instead of once per key (a batch where nothing landed
emits nothing at all). Each hook is told the value that actually entered the model
(post-constrain, flattened), captured at apply time so an earlier hook's patch cannot change
what a later id reports. `setInput` is untouched, and the live-capture retirement + nested
`composes` re-resolution tails behave exactly as they do there (both paths share the one
`setInputSeq` counter, so neither can clobber the other's newer values).

Same minor, and what makes the sentence above mean something: `constrain` (`src/inputs.ts`)
now covers the types it used to fall through - a `select` value must be one of the
manifest's declared `options` (section 11.11's "enum outside whitelist"; skipped for a
`brandFonts` select, whose list the shell extends at runtime, and for a select that
declares none, exactly as `preflight`'s `checkSelectValue` already carved out), a `boolean`
must be a boolean (the URL/CLI spellings `1`/`0`/`true`/`false`/`''` still normalise,
anything else is refused), `date`/`time`/`datetime-local`/`url` must be strings, and a
`blocks` value must be an array. Rejection is the existing convention - the input keeps its
prior value - so this tightens every write path (keystroke, canvas commit, `/multi`,
`applyPatch`) identically. `asset` and `color` stay shape-blind on purpose: their
legitimate values are object-shaped and completed later in the lifecycle (`resolveAssetRefs`
/ `resolveTokenRefs`), so a caller taking values from an untrusted peer gates those two by
declared type at its own boundary. Hook patches are unaffected - `mergePatch` is the tool's
own trust boundary and never passed through `constrain`.

1.111.0 - additive: endpoint binding, one routed-line renderer, real dash segments on the
committed connector layer (plans/96 P3–P5). `engine/src/connectors.ts` grows the plan-96
BOUND-path half of the unified primitive. `pathRouteStyle(kind, override, nodeCount)` is
the ONE mapping from a path's spline kind to the route connector management draws it with
- `line`→`straight` (a 3+-node authored polyline→`elbow`), `spiro`→`arc`, every other kind
→the smooth `curved` S - with `override` (a box's explicit `route` field) winning whenever
it names one of the thirteen `CONNECTOR_ROUTE_STYLES`, which is what keeps the plan-90 edge
migration lossless: six kinds cannot name thirteen routes, so `elbow-src` survives as an
override rather than collapsing to `elbow`. `routedLineSvg(a, b, decor)` is now the single
committed-geometry function; `buildConnectorSvg` reduces a row to a `ConnectorDecor` and
calls it, so a legacy `{arrow,head}` edge and a plan-96 `{headStart,headEnd}` path are the
same drawing by construction. `ConnectorRenderOpts` therefore gains `headStartField` /
`headEndField` (naming either switches a row onto the path reading) plus `dashArrayField` /
`dashFitField`: an AUTHORED dash pattern on the committed layer is emitted as real `<line>`
segments through `dashFit.dashSegments`, corner-fitted per route span (elbow bends get a
whole dash; a sampled curve or arc is one span), never `stroke-dasharray`. `host.connectors`
gains `routeStyleForKind` and `routeStyles` so a pack hook and the editor agree about which
route a bound path takes. No existing method changed signature and no existing output moved
- the legacy edge reading maps `arrow:'end'`→`{headStart:'none', headEnd:head}` and
`arrow:'both'`→both, byte-for-byte what it drew before.

1.110.0 - additive: path decorations + dash fitting on host.connectors (plans/96 P1).
`host.connectors` grows three optional members, all attached from the engine by the new
`makeConnectorsApi()` factory (which every shell now calls instead of naming `{ build }`
itself, the way `makeColorApi`/`makeGeomApi` already work, so the surface cannot drift):
`pathHeadSvg({ tipX, tipY, angle, head, color, width })` - an arrowhead for ONE tip of an
authored path, addressed by tip + outward tangent in RADIANS and drawn by the SAME
`edgeArrowHead` shapes a routed connector uses, so a spline, a line and a connector
decorate identically in the editor, the export and the CLI; `pathHeadInset(head, width)`,
its shaft-trim pair; and `dashFit`, the new pure module `engine/src/dash-fit.ts`.
`dashFit.parse(text)` is manual dash entry for power users - whitespace/comma separated
non-negative numbers, ≤16 of them, each 0…1000, odd lists doubled per the SVG rule, and
NUMBERS ONLY on the way out, which is the injection boundary (a hook serializes the array;
it never puts typed text on `stroke-dasharray`). `dashFit.cornerFitDashArray(spanLengths,
pattern)` is Illustrator's "align dashes to corners and path ends": each corner-to-corner
span carries half a dash at each end, so the two halves either side of a corner join into
one dash centred on it, with the pattern scaled by `L / (n · cycle)`, `n = max(1,
round(L / cycle))` - clamped to [0.66, 1.5], beyond which the span keeps the authored
pattern unscaled so a 2px stub cannot mint absurd dashes. `dashFit.dashSegments(…)` is the
same fit as absolute `[start, end]` intervals for the committed/export render, which draws
real geometry and never `stroke-dasharray`; both read one assembly, so their inked length
agrees to 2dp. No existing method changed and no existing output moved.

1.109.0 - additive: versioned design systems (plans/97 section 6a). New pure module
`engine/src/design-version.ts` - the version ledger (`readVersionIndex` /
`withVersionIndex` / `stripVersionIndex`), the slug grammar (`slugifyVersion`,
`isVersionSlug` - the id-segment charset, the 48-character bound and the reserved
`latest`, enforced at BOTH the mint and the read, so an imported pack cannot post a
slug nobody typed, `suggestNextLabel`), the asset-id scheme (`versionAssetId`,
`isVersionAssetId`, and `pickHeadAssetId`, the descendant-exclusion rule every
shell's tokens discovery now applies), the `resolveDesignVersion` ladder (explicit
override → the tool's manifest pin → the active version → the head), `docChecksum`
/ `diffTokenDocs` for publish-time compat diffs, and the pinned-asset helpers
(`collectAssetTokens`, `collectFontFamilies`, `frozenAssetId`, `applyPinnedAssets`).
All re-exported from the barrel so the web bridge, the CLI and the MCP server
resolve a version identically instead of each inventing the rule; the web shell's
`lib/design-system/versions.ts` became a re-export of it. Reserved param `designv`
joins `RESERVED` in url-mode (the per-render override; `designv=latest` previews the
edit head) and `UrlState` gains `designVersion`; it is deliberately absent from
`serializeUrlState`, so a share link never pins its recipient to your version.
`tool.json` gains an optional `designVersion` pin, admitted by both schema copies
and NOT enforced at load: unlike `engineVersion`, an unresolvable pin falls through
the ladder rather than refusing the tool, and `validate:catalog` checks that a pack
tool's pin names a version that pack actually ships. No v1 method changed, and a
design system that never publishes resolves exactly as it did before.

1.108.0 - additive: palette exchange on host.color. Two new optional methods -
`host.color.paletteExport(swatches, format, opts?)` and
`host.color.paletteExportBytes(swatches, 'ase')` - attached verbatim from the new
pure module `engine/src/palette-export.ts`. A flat `PaletteSwatch[]` (`{ key, name,
group, hex }`) serialises to a DTCG design-tokens JSON, a CSS custom-properties
block, bg/text/border utility classes, an SCSS `$var` block, a GIMP `.gpl`
(all TEXT, via `paletteExport`), or a binary Adobe Swatch Exchange `.ase`
(via `paletteExportBytes`). Unresolved / non-hex swatches are dropped. The six
serializers were LIFTED out of the web shell's `shells/web/src/lib/swatch-export.ts`
(now a thin re-export over the engine), so the brand editor's Swatches download and a
tool's palette export produce byte-identical files across web, Worker, Tauri and CLI.
The `color-palette` community tool uses them to export DTCG JSON / CSS / SCSS / GIMP /
Adobe swatches (the `.ase` rides the `exportStill` hook). Also additive at the runtime
seam: `json` becomes a per-tool opt-in sibling `template.json` (model-dump default
unchanged when a tool ships none), and `css`/`scss`/`gpl` join the model-derived
data-export formats (`DATA_FORMATS` + the loader's `textExts`). No v1 method changed.

1.107.0 - additive: inverse APCA on host.color. New optional
`host.color.solveApca(hue, chroma, targetLc, bgHex, opts?)` - a verbatim wrapper
over the engine's `solveLightnessForApca` (engine/src/color-tools.ts): at a fixed
hue/chroma it returns the OKLCH lightness whose FORWARD APCA Lc against `bgHex` is
closest to `|targetLc|`, plus the signed Lc it achieves and a `reachable` flag
(false past the branch's ceiling - then the closest achievable colour is returned).
Polarity is fixed from the background, never the sign of the argument. The other
direction of the forward `apca` metric, and the one move a contrast-first ramp needs
(the color-palette tool's Contrast mode is the first caller). Attached inside
`makeColorApi()`, so every shell (web via installToolApis, Worker, Tauri, CLI
verbatim) gets it with no shell-file edit. Optional/additive, feature-detect
`host.color.solveApca`. `ColorApcaSolveOptions`/`ColorApcaSolveResult` mirrored into
`@lolly-tools/core`'s host-v1 contract.

1.106.0 - additive: committed connector/line/arrow render. New optional
`host.connectors` (ConnectorsAPI: `build(edges, rectById, opts) → string`) - a thin,
verbatim wrapper over the engine's `buildConnectorSvg` (engine/src/connectors.ts), the
ONE source for connector geometry (routing, arrowheads, the `id | @x,y` endpoint model)
that also drives the editor's live preview. A canvas tool's hooks.js renders its
committed, export-safe connector layer in one line (`host.connectors.build(...)`), and
because every shell attaches the SAME engine function, a headless CLI `--export` keeps
the lines - no shell-only geometry. Export-safe by construction: filled `<path>`/`<line>`
heads (never `<marker>`/`<polygon>`), real `<line>` dash segments (never
stroke-dasharray). Attached beside `host.color`/`host.geom` (web via installToolApis,
CLI verbatim). Optional/additive, not capability-gated: feature-detect `host.connectors`.
Plan 90 R1.

1.105.0 - additive: on-device raster primitives. New optional `host.raster`
(RasterAPI: canRaster/measure/decode/encode) - a source (bytes/Blob/URL/AssetRef)
in, a drawable `ImageBitmap` or an `ImageInfo` out; raw RGBA or an `ImageBitmap`
in, encoded bytes out. The bridge home for the `canRaster()`/`loadImage()` probes
tool hooks used to open-code against the DOM (`typeof document`, `new Image`) -
which are WRONG inside a Worker, where `document` is absent even though
`OffscreenCanvas` works - so a hook asks the host, not the realm, and stays correct
once isolated (plans/86 section 6.1). DOM-free CONTRACT: no `HTMLImageElement`/`document`
crosses the surface; `decode` returns an `ImageBitmap`, drawable on a main-thread
canvas AND a Worker OffscreenCanvas. Distinct from `host.images` (the bytes-in/
bytes-out convert path with no pixel access). Web (and Tauri, via the web bridge)
only for now; undefined on the headless CLI, which a tool feature-detects and
degrades past, exactly like `host.images`. No v1 method changed.

1.104.0 - additive: `host.c2pa.sign` widened for the any-media authorship path.
Its opts grow from `{ description }` to `C2paSignOpts` - `{ description, title,
author, rights, ingredients, action, imprinted }` - so a tool can stamp an EXISTING
file (made elsewhere) with the artist's asserted author (dc:creator), copyright +
licence (dc:rights), and a title, and - crucially - carry any manifests already
inside the bytes forward as C2PA **ingredients** (a document-level PDF manifest, a
signed raster element in a PDF/SVG, a signed track in an MP4), so nested credentials
are preserved and referenced, never orphaned. `action` picks an honest history:
`'imported'` (default when author/rights/ingredients are given) preserves the essence
byte-for-byte and claims c2pa.metadata (+ the engine's c2pa.opened per ingredient),
NEVER c2pa.created; `'redacted'` (the default when none are given) keeps the original
v1.85 redact behaviour byte-for-byte. Backward compatible: existing `sign(bytes, fmt,
{ description })` callers (redact) are unchanged. Widened in `packages/core` (the
contract), the web shell (`signFreshC2pa`), and - new - the CLI bridge (`host.c2pa`
was web-only before; the DOM-free engine `embedC2pa` signs identically headless).
Also adds `host.c2pa.readIngredients(bytes)` → `IngredientCredential[]`: reads every
manifest a file already carries (its own container-level credential for every
supported format, PLUS the signed rasters an SVG embeds as `<image href="data:…">`)
so a tool can feed them straight to `sign({ ingredients })`. Backed by the new
engine `collectIngredients` (exported from the barrel). Multi-file batch is also
now expressible: a `file` input may set `multiple: true` (value becomes an
`InputFile[]`, the web picker takes many, the CLI collects repeated `--id=path`),
and an `exportFile` hook may return one `{ bytes, mime, filename }` per file, which
each shell delivers as a single zip.

1.103.0 - additive: on-device background removal. New optional `host.matte`
(MatteAPI: isAvailable/backend/models/modelBytes/cached/canRun/run - a plain RGBA
frame in, the same frame with a model-computed straight-alpha matte out), the
structural twin of `host.upscale`: the shell owns the onnxruntime-web runtime, the
WebGPU→WASM backend, the one-time consented ONNX download (IndexedDB-cached), and
the memory bound. Its provenance is DELIBERATELY not the upscale kind - a matte
invents nothing (RGB is the original, only alpha is computed), so the result is
disclosed as a C2PA edit step ("Background removed with <model> <version>") with
the original preserved as an ingredient, and is NOT flagged AI-generated. Roster
(all permissive, Apache-2.0/MIT; the popular BRIA/RMBG models are non-commercial
and excluded): u2netp / isnet-general / birefnet-lite, each with its own
normalization + activation (shell-side lib/matte-models.ts MATTE_MODEL_SPEC).
Models ship STAGED-OFF until each licence + ONNX is human-verified
(scripts/fetch-matte-models.ts). Also fixes a type drift: `exportStill` (engine
1.100) was missing from `ToolHookFlags`; adding it lets the export panel open the
pro float formats (exr/hdr) on the web for a tool that owns them through exportStill
+ host.codec (Bitmap Studio's EXR/Radiance masters - previously filtered out).

1.102.0 - additive: layered-bitmap import/export. New engine exports (plain
modules, consumed like pdf-map - no bridge surface): `readPsd`/`isPsd` (PSD v1
AND v2/PSB; RGB + grayscale + CMYK-via-embedded-ICC with a naive warned
fallback; 8/16-bit folded to 8; RAW/RLE always, ZIP via an injected
`InflateFn`; luni names, lsct groups, raster masks into alpha, merged
composite, ICC resource 1039; typed `PsdUnsupportedError` refusals, per-layer
warn+skip, `maxDecodedBytes` budget - default 256 MiB - reserved before every
allocation), `writePsd` (8-bit RGB v1: PackBits channels with RAW fallback,
luni names, opacity/blend/visibility, merged composite, ICC pass-through;
read(write(doc)) pins name/rect/opacity/blend/visibility/pixels),
`readXcf`/`isXcf` (v0–v011 + attempted v012+ with warning; 8/16-bit non-linear
integer precision; none/GIMP-RLE/zlib tiles; offsets, float opacity, modes,
groups via item paths, masks; same budget discipline; typed
`XcfUnsupportedError`), shared `packbits.ts` + `raster-layers.ts`
(`LayeredRasterDoc`/`RasterLayer`, blend tables PSD↔CSS and XCF→CSS pinned to
GIMP 2.10 devel-docs/xcf.txt), and `sniffLayeredRaster` in media-sniff. An XCF
WRITER is deliberately deferred (single strict consumer; the conversion story
is XCF in → PSD out). Fuzz targets `psd` + `xcf` seeded from our own writers.

1.101.0 - additive: on-device AI image upscaling. Two backwards-compatible
surfaces: (1) the optional `host.upscale` API (isAvailable / backend / models /
modelBytes / cached / canRun / run) - a plain RGBA `UpscaleFrame` in, a larger
one out, run entirely on-device (onnxruntime-web, WebGPU→WASM) with a one-time
consented model download and memory-bounded tiling; the models ship under
permissive licences (BSD-3-Clause / Apache-2.0) whose attribution the shell
carries. NOT capability-gated (feature-detect `host.upscale`); NOT driven from a
time-boxed hook - a shell offers it as an explicit, cancellable, progress-bearing
action whose result becomes an asset. (2) `ExportOpts.c2paAiUpscale` +
`exportActionSteps({ aiUpscale })` + the `COMPOSITE_SOURCE_TYPE` constant - the
runtime, when the render's essence is an AI-upscaled asset (carried on the placed
asset's `meta.aiUpscale`), marks the created step with the IPTC
`compositeWithTrainedAlgorithmicMedia` source type and appends an "AI-upscaled
with <model> <version>" edit step. The read side already maps the slug to
'composite' (c2pa-extract aiKind), so /verify surfaces the AI flag unchanged.

1.100.0 - additive: real high-bit-depth raster output for tools. Two new,
backwards-compatible surfaces: (1) the optional `host.codec` API (png16 / exr /
radiance / dither8) - a linear Float32 `CodecFrame` in, finished deep image
bytes out, wrapping the engine's own `deep-encode.ts` (packExr / packRadiance /
packPng + a new Floyd–Steinberg dither) so web and CLI encode identically; (2)
the `exportStill` hook + `manifest.hooks.exportStill` - intercepted in
`runtime.export` before the DOM raster path, letting a tool return its own
encoded bytes (`{ bytes, mime }`) for a format and skip host.export.render, or
decline (null) and fall through unchanged. Non-declaring tools and every format
a tool doesn't own stay byte-identical. Tool-supplied bytes carry no watermark /
engine provenance (the exportFile precedent).

1.1.0 - additive: `file` input type, the transform output path
(host.export.file + the `exportFile` hook + runtime.exportFile), and the
`privacy: 'on-device'` utility marker. All backwards-compatible with ^1.0.0
tools; no v1 method was removed or changed.

1.2.0 - additive: tool composition / nested renders - the optional
`host.compose` capability + manifest `composes` (rendered via resolveNestedRenders
into `{{asset <id>}}` extras). Backwards-compatible; shells without compose just
don't resolve composes (the {{#if}} slot stays empty).

1.3.0 - additive: end-user tool-as-image. A Lolly tool URL (share link / embed
URL) pasted into the asset picker becomes an asset whose `id` is the canonical
embed URL; the runtime re-renders it on load via the new optional
`host.compose.renderUrl` (see tool-url.js). Backwards-compatible; a shell
without renderUrl simply leaves such an asset blank.

1.4.0 - additive: live media. The optional `host.media` capability (a camera
frame source) plus a new `onFrame` hook + runtime.startLive/stopLive let a tool
react to a live camera stream frame-by-frame (e.g. a filter that responds to
motion). Pure progressive enhancement: the hook is only driven where the shell
provides host.media; a shell without it (or a tool without onFrame) is unaffected,
and such tools keep working as ordinary still-image tools. No v1 method changed.

1.5.0 - additive: packed URL state. A whole readable query can be compressed into
a single reserved `z` param (raw DEFLATE + base64url - url-pack.js: packQuery /
unpackToken / expandQuery) so complex tools stay shareable past the ~2000-char URL
ceiling. Pure URL-mode enhancement - no bridge/host method added or changed; the
codec is native (CompressionStream) with graceful fallback to the readable form.

1.6.0 - additive: themable two-colour icons. An asset id may carry a colour
pairing (`<baseId>?theme=<themeId>` - icon-theme.js) which shell bridges parse
before catalog lookup and bake into the resolved SVG at resolve time; pairings
are catalog data (a palette-type asset tagged "icon-themes"), never engine code.
No v1 method signature changed - host.assets.get/isAvailable simply accept the
suffixed id form; a shell that ignores it still resolves the base asset.

1.7.0 - additive: two independent format extensions.
  • `parseDataRows` (data-import.js) maps a user's CSV/JSON file onto a `blocks`
    input's sub-fields, driven by the new manifest `blocks.importData` - the
    ingest counterpart to CSV/JSON export. Pure; the result flows through the
    ordinary input-set path (URL/save-safe).
  • `packTiff` (tiff.js) is a baseline RGB/grayscale TIFF emitter backing the new
    `tiff` export format (the DeviceCMYK TIFF keeps its bespoke shell encoder).
No bridge/host method was added or changed; older tools are unaffected.

1.8.0 - additive: on-device Content Credentials verification (c2pa-verify.js -
verifyC2paPdf / extractC2paFromPdf). The read-side counterpart to the 1.x C2PA
embedder: extracts a PDF's manifest, re-checks hashed URIs, the COSE claim
signature, cert validity and the hard binding, and reports c2pa-rs-style
status codes. Backs the web shell's /valid view and the CLI `validate`
command. Pure engine module; no bridge/host method added or changed.

1.9.0 - additive: Content Credentials for every embeddable raster/vector
container. embedC2pa(bytes, format, opts) stamps png/apng, jpg, gif, svg,
tiff/cmyk-tiff and webp (byte-matching c2pa-rs's asset handlers, same
two-pass hard binding as the PDF path), the claim gains
claim_generator_info + digitalSourceType + an optional `tools.lolly.export`
environment assertion, and verifyC2pa() sniffs + verifies all of the above.
mp4/webm (BMFF/Matroska hashing) and avif stay unstamped for now; ico, eps,
emf and the text/data formats have no C2PA container. No bridge change.

1.10.0 - additive: Content Credentials for video. embedC2pa stamps mp4 (the
spec's BMFF binding: manifest in a top-level C2PA `uuid` box appended last -
stco/co64 never shift - under c2pa.hash.bmff.v2, whose box-walk hash matches
c2patool byte-for-byte) and webm (no standardised Matroska binding exists,
so the manifest rides as a `manifest.c2pa` attachment, application/c2pa,
under the ordinary data-hash binding; SeekHead indexed when there's Void
room). verifyC2pa sniffs mp4/webm/mkv, extracts both carriers and validates
c2pa.hash.bmff.v1–v3 flat bindings (foreign c2patool-signed mp4s included;
fragmented/Merkle reported honestly as uncheckable). No bridge change.

1.11.0 - additive: Content Credentials identity. embedC2pa / embedC2paInPdf
accept opts.signer ({ privateKey | sign(bytes) → raw 64-byte r||s, certDer,
chain }) so a CA-issued device credential replaces the ephemeral self-signed
signer (chain bytes frozen per embed; ES256/P-256 only), and verifyC2pa
accepts { trustAnchors } (root cert DERs) to verify the x5chain and report a
trusted identity instead of the unconditional untrusted row. The DER/X.509
authority moved from c2pa.js to x509.js (byte-identical output), which adds
pemToDer / derToPem / generateCaRoot / issueLeafCert - the leaf follows the
c2pa-rs profile (O + CN subject, emailProtection EKU, SKI/AKI, SAN
rfc822Name = verified email). Pure options on pure functions; no bridge
change.

1.12.0 - additive: richer text shaping on host.text.toPath. The already-declared
`features` (OpenType tags, e.g. ['liga=0', 'salt=1']) is now honoured - passed to
HarfBuzz so ligatures/stylistic-alternates toggles bake into the outlined paths -
and a new `letterSpacing` (px) adds uniform tracking to the pen advance, so
letter-spaced text stays outlined (SVG/PDF/EMF) instead of falling back to a live
<text> element. Additive optional opts on an existing method; no bridge change.

1.13.0 - additive: PDF / Adobe Illustrator (.ai) design import. `interpretPdfPage`
(pdf-map.js) reconstructs a page's content stream into editable DesignNodes -
rectangles/ellipses/text/optional-content-group layers become boxes with real
(y-flipped) coordinates, arbitrary paths become baked SVG `_vectorPath` images, and
form XObjects recurse - the PDF counterpart to the Figma/Penpot walkers. Helpers
`parseToUnicode` / `toUnicodeDecoder` recover text from embedded/subset fonts. Pure
engine module; the shell (pdf-import.js) owns the pdf-lib byte work. No bridge change.

1.14.0 - additive: AES-256 (R6 / ISO 32000-2) PDF standard-security-handler
encryptor (pdf-crypto-r6.js) - the pure crypto behind the "Strong lock" export
tier. buildEncryptDictValues computes /U /O /UE /OE /Perms and encryptObjectBytes
wraps each object (IV ‖ AES-256-CBC-PKCS#7, one file key for all objects); DOM-free
(globalThis.crypto only) with all randomness injected as params, so it round-trips a
fixed byte vector. Applied encrypt-last over finished PDF bytes; the shell owns the
pdf-lib object walk + /Encrypt dict assembly. Pure engine module; no bridge change.

1.15.0 - additive: two-tier whole-zip encryption (zip-crypto.js) - the crypto
behind the "lock this download" option. buildEncryptedZip frames an encrypted zip
from pre-compressed entries: `standard` = traditional PKWARE ZipCrypto (opens
anywhere incl. Windows Explorer, weak), `strong` = WinZip AES-256 / AE-2 (PBKDF2-
SHA1 + AES-256 little-endian CTR + HMAC-SHA1; strong, but not Windows Explorer's
built-in extract). DOM-free (globalThis.crypto only; bundles a small AES core for
the LE-CTR keystream since subtle has no ECB and is too slow per-block); all
randomness injected as params so it round-trips a fixed vector. Verified against
`unzip -P` and pyzipper. Shell compresses with fflate + hands over bytes + CRC; no
bridge method changed.

1.16.0 - additive: animated + video assets, end to end.
  • `sniffAnimatedRaster` / `sniffVideoContainer` (media-sniff.js) classify an
    upload from its header bytes so a shell can tell an animated GIF/APNG/animated-
    WebP from a still one (same MIME, different container) and store it VERBATIM
    instead of flattening it through a canvas re-encode. Pure, DOM-free.
  • a logic-less `{{media <asset>}}` template helper emits the right element per
    asset type - <img> for raster/vector (unchanged), a data-lottie-src marker for
    lottie (reuses the existing enhancer), and <video autoplay loop muted playsinline>
    for video - so any tool can consume the new asset kinds without per-tool if/else.
    Every attribute is escaped (SafeString discipline, like the `markdown` helper).
  • AssetRef.meta.posterUrl is documented as the still fallback frame for a video
    (used for <video poster> and as the export/pre-play still), mirroring lottie.
Helpers are not part of the HostV1 contract, so no bridge version moved; older
shells still render the emitted markup (and, absent the shell's export snapshot,
simply drop the moving frame to a still). No v1 method changed.

1.17.0 - additive: device capture. New optional `host.recorder` (RecorderAPI)
records the microphone (and optionally the camera) to a Blob and exposes a
DOM-free live level meter (AudioLevel = rms/peak/dbfs/clipping/t) - the audio
counterpart to host.media's camera frames; the shell owns getUserMedia +
MediaRecorder + AnalyserNode, the engine sees only numbers + Blobs. New
`microphone` Capability (record prompts for a grant a shell may lack, so unlike
media it IS capability-gated; the CLI provides no recorder). Runtime gains an
`onLevel` hook (drop-overlap, not time-boxed, mirroring onFrame) plus
startMeter/stopMeter (sound-check) and startRecording/stopRecording/cancelRecording
orchestration. ExportOpts.audio gains fadeIn/fadeOut (seconds) - a GainNode
envelope baked into the muxed bed, so music fades need no pre-faded assets.

1.18.0 - additive: honest provenance modes. embedC2pa / buildC2paManifest /
embedC2paInPdf accept opts.authorship ('created' | 'delivered', default
'created'). 'delivered' writes the standard c2pa.published action with NO
digitalCreation source type - for an existing asset a signer distributes but
did not author (surfaced as "Delivered by Lolly"). verifyC2pa now requires a
c2pa.created action for `madeWithLolly` (a delivered asset may name Lolly
without ever reading as authored by it) and adds `report.delivered`
(intact + a c2pa.published action, not created). The created path is
byte-unchanged. No bridge change.

1.19.0 - additive: honest audio-level coaching. AudioLevel (host.recorder meter +
record session) gains OPTIONAL noiseFloor/snr/hum/hiss fields - a slow min-hold
noise floor, signal-to-noise ratio, and two spectral cues (mains-band HUM ratio,
spectral-flatness HISS) computed off the AnalyserNode the shell already builds, so
a tool can honestly warn "noisy room / electrical hum / hiss" not just clipping.
Older tools ignore the extra fields. The web meter now opens RAW (noiseSuppression/
AGC/echoCancellation OFF) so the sound-check measures the true room; the RECORDING
session keeps suppression ON for a clean file. No method signatures changed.

1.20.0 - additive: AudioLevel gains OPTIONAL `steady` (0..1) - the steadiness of the
loudness envelope over ~1.5s (rms coefficient-of-variation, inverted). A fan/AC/hiss
holds a constant rms (steady→1); speech modulates it (steady→0). Lets coaching tell
constant background NOISE from SPEECH regardless of level - a mid-level hiss that a
min-hold noise floor + snr would mistake for "speaking" now reads as a drone. Computed
off the rms the meter already tracks; older tools ignore it. No method signatures changed.

1.21.0 - additive: front/rear camera selection. RecordOpts gains OPTIONAL `facingMode`
('user' | 'environment') and MediaAPI.start() gains an OPTIONAL { facingMode } argument,
so a video-capture tool can offer a flip-camera control (record the scene, not the selfie).
Both default to 'user'; existing callers and shells that ignore it are unaffected - a
shared/ref-counted media stream keeps its original camera (flip = stop then start).

1.22.0 - additive: DXF export. `emitDxf` (dxf.ts) is a fourth sink on the SVG
vector pipeline (alongside emitEmf / emitEps): it serializes the same normalized
device-px IR into an ASCII DXF R12 (AC1009) document - POLYLINE entities with
béziers flattened to a flatness tolerance, y-flipped and scaled to millimetres
($INSUNITS = 4), colour as a nearest AutoCAD Color Index - for CAD / laser-cut /
vinyl / CNC interchange. Text is outlined upstream (no TEXT entities); the raster
escape-hatch has no line-art form and is dropped (count returned so the shell can
warn). Pure, imports only units.ts; no bridge/host method added or changed.

1.23.0 - additive: PPTX (PowerPoint) export. `buildPptxParts` (pptx.ts) assembles
the OOXML part tree for a deck (content types, relationships, a minimal slide
master + blank layout + theme, presentation.xml, docProps) and serializes each
slide's SHAPES to DrawingML - pic (raster at native res, OR a real embedded SVG via
PowerPoint's asvg:svgBlip extension so vectors extract at full fidelity), text
(editable text box), rect (solid/gradient/border block). The shell walks the DOM
into shapes + media and zips with fflate. Purpose: transport a page's treated
images + vectors into PowerPoint as independent, extractable objects (layout
secondary). Pure: strings + byte arrays, no zip, no DOM, no deps. No bridge change.

1.24.0 - C2PA 2.x claims. buildC2paManifest / embedC2pa / embedC2paInPdf now emit a
v2 claim (`c2pa.claim.v2`) by default - the format Gemini and every current C2PA
validator (c2patool, contentcredentials.org / c2pa-rs) produce and read: no free-text
claim_generator, no dc:format, a REQUIRED single claim_generator_info map, references
split into created_assertions (+ optional gathered_assertions), the actions assertion
relabelled c2pa.actions.v2 (softwareAgent a generator-info map), and the schema.org
CreativeWork author assertion dropped (the 2.x spec removed it). Box UUIDs, the
data-hash / BMFF bindings, the COSE ES256 envelope, the x509 signer, and every
per-format embedder are version-independent and unchanged; the two-pass length-freeze
carries the differently-shaped-but-deterministic v2 claim. buildC2paManifest keeps an
internal `claimVersion` (default 2; `1` builds the legacy c2pa.claim) purely so the
verifier's v1-read path stays test-covered - the embedders never request it, so Lolly
only ever WRITES v2. verifyC2pa now READS both: it branches on the claim box label,
reads created_assertions + gathered_assertions and the single-map claim_generator_info,
and recognises c2pa.actions.v2 - so external v2 credentials (Gemini "Nano Banana",
Adobe, OpenAI, …) verify on-device instead of failing `credential.unreadable`. No
bridge change.

1.25.0 - additive: catalog signing + runtime integrity verification
(catalog-integrity.ts - closes the SOVEREIGNTY.md "catalog origin is a trust
anchor" boundary). A deployment signs its tool catalog at build time
(scripts/sign-catalog.ts writes catalog/tools/index.sig.json: a sha256 per
tool file - hooks.js included - plus a hash of the exact index.json bytes,
ECDSA P-256/SHA-256 over the canonical-JSON envelope; canonicalJson is the
single shared serialization on both sides). A shell that pins the public key
passes loadTool's new optional `integrity` opts ({ envelope, publicKey }):
the loader then verifies every fetched tool file BEFORE the runtime can
compile hooks.js - a tampered, stripped-but-signed, or unsigned-extra file
is a hard ToolLoadError (fail closed; this also closes the tryFetch
silent-strip hole for signed hooks.js/styles.css), and module-hooks tools
are refused outright since their imported bytes never pass through the
loader. Without integrity opts nothing changes except a one-time
"unsigned catalog" console warning (the dev/compat path). Pure engine
module, DOM-free (globalThis.crypto.subtle only); no bridge change.

1.26.0 - additive: honest export action history + ingredient credential
preservation. (1) buildC2paManifest / embedC2pa / embedC2paInPdf accept
`actions` (a C2paActionInput[] - action code + optional digitalSourceType +
description), REPLACING the historic single created/published action; the new
exportActionSteps(format, flags) assembles an honest list from what an export
actually did (c2pa.created + c2pa.color_adjustments on CMYK/brand-palette +
c2pa.edited on print marks / experimental watermark + c2pa.converted on a
raster/video/PDF render - vector/text outputs add nothing). No `actions` →
byte-identical to before. verifyC2pa now surfaces each action's `description`.
(2) `ingredients` (C2paIngredient[] from prepareC2paIngredient /
prepareC2paIngredientFromStore, sourced from extractC2paStore) carry a placed
credentialed asset's manifests VERBATIM into the new store as a MULTI-manifest
store (ingredient manifests before the active one), plus a c2pa.ingredient.v3
assertion (activeManifest hashed-URI) and a c2pa.opened action that propagates
the ingredient's AI/ML digitalSourceType onto the NEW asset's own active
manifest (the opened action also carries parameters.ingredients, and the
c2pa.ingredient.v3 assertion its required validationResults) - so an AI or
camera origin is never laundered away (the AI flag fires from Lolly's signed
actions even if the ingredient manifests are stripped). Bridge (additive):
host.assets.credential?(id) returns a user upload's captured manifest store
(kept at ingest, manifest-only - no pixels/EXIF), and ExportOpts.ingredients
threads it runtime → export. Both the multi-action and multi-manifest outputs
validate as `Valid` in the reference c2patool (contentauth c2pa-rs) - see the
gated conformance test tests/c2pa-c2patool-conformance.test.ts - with only the
expected self-signed untrusted markers.


1.27.0 - richer, self-describing exports + a JPEG multi-manifest read fix.
(1) New summarizeInputs(model) returns a compact scalar-input digest (id →
short string: colours, sizes, toggles, short text; skips uploads, repeating
groups, long text, and profile-bound PII). The runtime derives it when C2PA
stamping is on and threads it via ExportOpts.c2paInputs; each shell records it
(plus the export date + output dimensions) under the tools.lolly.export
assertion, so an inspected asset shows "what it was made from / where / when /
how big". verifyC2pa now surfaces report.environment.inputs (the nested digest,
string→string only). Purely additive - no digest → byte-identical to before.
(2) extractC2paFromJpeg now reassembles the manifest store by APP11 box-instance
(En) + sequence (Z) instead of scanning every segment for the store UUID - an
assertion URL that plants "c2pa" in a continuation chunk no longer trips a false
"more than one manifest store" rejection (multi-manifest JPEGs, e.g. a design
composed from AI-generated ingredients, now verify like their PNG/PDF siblings).

1.28.0 - additive: OKLCH-native brand tokens. brand-derive.ts is the engine's
sRGB↔OKLCH authority (parseOklch/formatOklch/hexToOklch/oklchToHex - with
deterministic chroma-reduction gamut mapping - plus WCAG 2.1 contrastRatio)
and deriveBrandTokens(), which turns one brand colour into a complete layered
DTCG document (base ramps + brand-tinted spectrum + contrast-enforced
light/dark semantic slots) in exactly the shape createTokenSet consumes.
colorToHex now reads oklch()/lch() strings via that module, and the barrel
exports the brand-import container extractors (coerceTokensDoc /
assembleTokenSetFiles / extractPenpotProject / summarizeTokensDoc). Pure
engine modules; no bridge change.

1.29.0 - additive on host.text: TextToPathOpts.variations (HarfBuzz axis
settings, e.g. ['wght=700']) so a VARIABLE face outlines at the run's actual
weight; TextPathResult.notdef (missing-glyph count) so a caller can prefer
its <text> fallback over outlining tofu; and TextToPathOpts.fallbackFonts (an
ordered face chain, shaped segment-by-segment) for the disjoint unicode
subsets a webfont family ships as. All optional; older hosts keep working.

1.30.0 - additive on host.text: TextAPI.axisDefaults() returns a variable
font's default-instance axis values, so a caller that embeds the raw file
into a renderer with no variable-axis control (jsPDF) can tell whether it'll
render at the weight it asked for. Optional; absent on older hosts.

1.31.0 - provenance chains for DERIVED assets. (1) The runtime's export-time
ingredient sweep now also notes library/catalog-sourced asset inputs (source
'library', not just 'user'), so a credentialed CATALOG image placed into a
tool carries its chain - host.assets.credential(id) may serve those ids by
extracting the store from the asset's own bytes (semantics widened, signature
unchanged). (2) c2pa.ts exports C2paActionInput + DIGITAL_SOURCE_TYPE so a
shell can assemble an honest custom history (recolour / colour treatment /
crop / re-encode steps) for embedC2pa - used by the web catalog's download
paths, which now re-sign modified assets with the source credential preserved
as an ingredient instead of shipping unsigned bytes.

1.32.0 - per-swatch print locks, generalized from the primary-anchor-only
override. ColorSwatch gains `spot` (SpotColor: name/book/cmyk), read by
tokens.ts's toSwatch() from the same $extensions["com.suse.lolly"] object as
the existing `cmyk` lock - any colour token, not just the primary ramp's
anchor, can now be locked to an exact process CMYK or a named spot ink.
eps.ts's emitEps() takes an optional cmykPalette (quantised-RGB → CMYK map,
same key scheme as shells/web's buildCmykPaletteMap) so EPS CMYK export can
substitute measured/spot inks like the PDF path already does. print-marks.ts's
PaletteSwatch/BarCell gain `spotName` so the verification colour bar can
annotate a spot-locked cell with its ink name instead of raw CMYK numbers.

1.33.0 - additive: zzfxm.ts renders procedural music (ZzFXM songs, a few KB of
nested arrays) to raw stereo PCM - renderZzfxm(song) plus the vendored zzfxG
(ZzFX Micro synth) / zzfxM (ZzFXM renderer). Pure and DOM-free: the web shell
wraps the PCM in an AudioBuffer for the Neurospicy player (in a Worker) and for
video music beds (OfflineAudioContext); ingest/generator scripts audition
output in Node. One runtime path for hand-authored, MIDI→ZzFXM, MOD→ZzFXM, and
generated tracks - no per-format player, WASM, or soundfonts. No bridge change.

1.34.0 - additive: pdf-svg.ts serializes an interpreted PDF page (pdf-map.ts's
PdfNodes, pre-finalizeBoxes) to ONE standalone SVG document - the "PDF page as
an asset" sibling of the Layout Studio boxes path, sharing the same interpreter
so the two ingest surfaces agree. Raster XObjects arrive pre-decoded from the
shell as data: URIs (opts.images); group ids survive as <g data-group> so a
page SVG re-imported into Layout Studio regroups. Transparent background by
default (PDF "paper" is a viewer convention; .ai vector art shouldn't bake a
white plate). No bridge change.

1.35.0 - additive: deeper, honest capture/text provenance. (1) exportActionSteps
gains `capture` ({camera,microphone}) - a live camera frame or a mic/AV recording
swaps the created step's IPTC source type to the new CAPTURE_SOURCE_TYPE
(digitalCapture) with a "captured/recorded live" description - and `textAdded`
(+`textSample`), appending a c2pa.edited "Added text" step for text placed OVER an
opened asset. The runtime derives both from actual sensor use (onFrame /
stopRecording) and an ingredient being present, threading them via new ExportOpts
c2paCapture / c2paTextAdded. (2) summarizeInputs now includes `longtext` and stores
FULL text (bounded) so the exact rendered copy - a tamper-relevant signal - rides
in the tools.lolly.export digest. No bridge signature change.

1.36.0 - additive: midi.ts converts a Standard MIDI File to a ZzfxSong
(midiToZzfxm / parseMidi + midiToSong) - a DOM-free, bounds-hardened SMF parser +
note→pattern mapper. Feeds the same zzfxm.ts render path as authored/generated
songs, so a .mid uploaded in the web shell (or ingested via scripts/ingest-midi.ts,
which now shares this converter) becomes a tiny format:'zzfxm' asset that plays and
previews everywhere. No bridge change.

1.37.0 - additive: verifyC2pa() gains report.likelyMadeWithLolly - true when
every check passed EXCEPT the hard binding (assertion.dataHash/bmffHash
mismatch: the file's bytes, not the manifest, changed after signing) and the
claim still records a Lolly creation. The claim signature and every
hashed-URI-bound assertion - the actions and export-context digest a report
shows as edit history / "made from" - are still verified, so that content is
trustworthy even though the bytes can no longer be vouched for (a re-saved,
re-encoded, or re-uploaded Lolly export). Always false when madeWithLolly is
already true. No bridge change.

1.38.0 - additive: color-tools.ts, the perceptual metrics + ramp math the
chroma.js evaluation (plans/archive/chroma-eval.md) chose to PORT rather than adopt:
deltaEOk (OKLab distance), apcaContrast (APCA-1.0.98G Lc, advisory - WCAG
2.1 stays the enforced number), rampOklab (bezier through OKLab with
optional correctLightness bisection), classBreaks (equal/log/quantile bins),
and distinctColors (anchor-seeded greedy-maximin categorical palette -
chroma.js has no equivalent). All pure, OKLab-based, gamut-mapped via
brand-derive's oklchToHex. No bridge change.

1.39.0 - additive: gradient-token colour plumbing. (1) brand-derive.ts gains
mixOklch(a, b, t) - perceptual OKLCH interpolation (shortest-arc hue, an
achromatic endpoint adopts the other side's hue) for gradient previews and
midpoint stop seeding. (2) tokens.ts resolveAliases now also resolves
aliases nested inside a gradient-typed token's stops ($value[].color -
scoped composite resolution, cycle-safe, the caller's raw doc left
untouched), so a brand gradient whose stops reference palette swatches
({color.ramp.primary.5}) reaches the CLI and tools as concrete colours
instead of raw alias strings. No bridge change.

1.40.0 - additive on host: `color` (ColorAPI) - the color-tools primitives
behind short tool-facing names (deltaE/apca/contrast/ramp/breaks/distinct),
SYNCHRONOUS pure math. Shells attach the engine's makeColorApi() verbatim,
so the implementation can never drift between web/CLI/Tauri. Not gated by a
capabilities flag (progressive enhancement - tools feature-detect
host.color and keep a small fallback for older shells). First consumers:
chart-creator + d3 brand-driven series palettes (color.spectrum.* tokens
first, distinct() top-up, shipped palette fallback).

1.41.0 - additive: multi-language groundwork. (1) lang.ts is the shared
canonical language table (LANGS: en/es/de/fr/zh/ja/vi, LANG_META for
native/English names + <html lang> values, normalizeLang for informal
aliases like `cn`/`jp`) used by url-mode.ts, Profile, and tool-manifest i18n
sidecars alike. (2) url-mode.ts gains the reserved `lang` param - parsed with
alias normalization, serialized (omitted for the English default), never a
tool input. (3) Profile (packages/core/src/host-v1.ts) gains `lang?: string`,
a legal `bindToProfile: "lang"` target, riding the same profile record as
every other per-user preference. No bridge signature change; the engine
still emits zero user-facing English itself - all display text originates in
manifests/templates, which may now ship a per-tool i18n sidecar (see loader.ts).

1.42.0 - additive: 7 more LANGS entries - pt (Brazilian Portuguese, htmlLang
pt-BR), zh-hant (Traditional Chinese, htmlLang zh-Hant - distinct from zh's
Simplified/zh-Hans), cs (Czech), nl (Dutch), tl (Tagalog), sv (Swedish), ms
(Malay). New ALIASES: br/pt-br/pt_br→pt, tw/hk/zh-tw/zh-hk/zh-hant-tw/hant→
zh-hant, my→ms, fil→tl. Purely additive to the LANGS/LANG_META/ALIASES
tables - no signature change on url-mode.ts, Profile, or the loader's i18n
overlay, all of which already iterate LANGS generically.

1.43.0 - additive: baked assets + the shared compose guard (bake.ts). (1)
bakeAssetRef freezes a composed render (a renderUrl result whose bytes ride
in a data: URL, capped at MAX_BAKED_URL_CHARS) into a static asset: id
'baked/<base36 ms>', meta { baked, bakedAt, bakedFrom? } - provenance for
on-demand re-baking - with meta.toolUrl (the live-edit key) and any
blob:-valued meta removed. The runtime resolves an isBakedRef value AS-IS
(no bridge call, no compose-stack growth - a baked embed consumes no compose
depth and never live-re-renders); URL mode serializes its bakedFrom so a
share-link recipient degrades to a live re-render - top-level assets AND
block sub-fields alike (assetIdForUrl / blocksForUrl, exported so shell
serializers share the one degradation policy). DroppedAsset gains an
optional `reason` ('render-failed' / 'not-found' / 'baked-bytes-lost'). (2)
assertComposeStack / ComposeGuardError / MAX_COMPOSE_DEPTH move the per-shell
cycle/depth guards into the engine so every bridge shares one policy.
Forward-compat: an OLDER engine re-resolves a baked id via assets.get, which
fails ('baked/…' is in no catalog), so the slot drops gracefully. (3) One
more LANGS entry - ro (Romanian, htmlLang ro) - purely additive to the
LANGS/LANG_META tables, same shape as the 1.42.0 additions. No bridge
signature change.

1.44.0 - additive: ar (Arabic, htmlLang ar) - the first right-to-left
LANGS entry. LangMeta gains an optional `dir?: 'rtl'` field (absent ⇒ ltr);
consumers that stamp <html lang> from LANG_META must now stamp `dir` from
the same entry (web shell i18n.ts/index.html pre-paint, docs/build.ts).
New ALIASES: ar-sa/ar-eg/ar-ae → ar. Purely additive - no bridge signature
change; url-mode's `lang` param, Profile.lang, and the loader's sidecar
overlay all iterate LANGS generically.

1.45.0 - additive: vector + windowed page capture. (1) CaptureSpec gains
`crop` (0..0.9 trim insets, the TUI's url-capture semantics promoted onto
the bridge - applied by the HOST at capture time, so the returned ref's
width/height already reflect the trim) and `rangeTo` (extend the shot below
`scrollDepth` into a tall strip for scroll-pan videos; callers derive the
pan distance from the RESULT dims, so a host that ignores/clamps the field
degrades to a shorter or static pan, never an error). Hosts that predate
both fields ignore them via their deserializers - old shell + new tool
stays a plain viewport shot. (2) CaptureAPI gains optional `vector(spec)`:
print the page to a true vector document and return it as a self-contained
SVG AssetRef (type 'vector'), windowed identically to page(). Feature-
detected (like compose.renderUrl); the web stub and the extension bridge
simply don't grow it. (3) pdf-svg.ts gains windowPdfSvg (crop a pdfNodesToSvg
document to a sub-rect via viewBox - pure string surgery, no DOM), exported
for the shells that window a vector capture. (4) HOOK_BUDGET_MS is now
re-exported from the engine index so a shell that fulfils `capture` natively
can raise the beforeExport budget (the documented "shells with unusual
needs" escape hatch) without a deep runtime.ts import. No bridge signature
change; every addition is optional/ignorable.

1.46.0 - additive: LangMeta gains an optional `flags?: readonly string[]` (1–3
ISO 3166-1 alpha-2 country codes per language, most-representative first - en →
gb/us/au) plus a pure `flagEmoji(cc)` helper (country code → regional-indicator
emoji). Purely additive garnish for language pickers - the nativeName stays the
accessible label, older consumers ignore the field, and no bridge signature
changes. Every LANG_META entry is populated; the field is typed optional so a
future language without flags still validates.

1.47.0 - additive: hi (Hindi, htmlLang hi, Devanagari, ltr) - one more
LANGS/LANG_META entry, ordered before ar in the picker. New ALIASES:
hi-in → hi. Purely additive, same shape as the 1.43/1.44 language
additions - no bridge signature change; url-mode's `lang` param,
Profile.lang, and the loader's sidecar overlay all iterate LANGS
generically.

1.48.0 - additive: three LANGS/LANG_META entries - bn (Bengali, htmlLang bn,
Bengali script), ur (Urdu, htmlLang ur - the SECOND rtl language after ar;
consumers that stamp dir from LANG_META need no change, hand-mirrored maps
like the web shell's pre-paint script must add it), and id (Indonesian,
htmlLang id - distinct register from ms/Malay). New ALIASES: bn-bd/bn-in → bn,
ur-pk/ur-in → ur, and in/in-id/id-id → id (`in` is Indonesian's deprecated
ISO 639-1 code, still emitted by Android WebViews). Purely additive - no
bridge signature change.

1.49.0 - additive: LangMeta gains a required `speakers` field (approx. total
speakers in millions, picker-sort data - not a census) and lang.ts gains
sortedLangs(LangSort)/LangSort - the shared language-picker orderings used
by every language menu (web shell + /info site): 'speakers' desc = default,
az = nativeName A–Z. No bridge signature change.

1.50.0 - additive: design-map de-brands. mapFontFamily/mapWeight/nodeToBox/
finalizeBoxes accept optional DesignMapOptions ({ fonts: { defaultFamily,
monoFamily, monoMaxWeight }, seedColors: { boxBg, textFg, imageBg } }) so the
SHELL supplies the target tool's font vocabulary + addKinds seed colours from
the active brand pack; the engine's built-in defaults are the neutral
lolly-start values ('sans'/'mono', mono capped at 800). Box.font widens
'SUSE'|'SUSE Mono' → string. Existing callers compile unchanged (options are
optional); un-threaded callers now emit the neutral vocabulary instead of
SUSE's. The PPTX theme (pptx.ts themeXml) likewise drops the hardcoded brand
accents for lolly-start-spectrum neutrals (accent1-3 + hlink; theme-picker
data only - rendered shapes carry explicit colours). Brand hex values now
grep clean of engine/src; the frozen DTCG vendor key 'com.suse.lolly'
(tokens.ts TOKEN_EXT / brand-derive.ts VENDOR_EXT) deliberately stays - it
is a permanent serialization contract, renameable only via dual-read.

1.51.0 - additive: LANGS/LANG_META entry tr (Turkish, htmlLang tr, Latin
script, ltr - no RTL work; latin-ext font subset already kept). New ALIASES:
tr-tr/tr-cy → tr (regioned navigator.language tags). Purely additive, same
shape as the 1.47/1.48 language additions - no bridge signature change;
hand-mirrored maps (web shell pre-paint HTML_LANG) must add it.

1.52.0 - additive: LANGS/LANG_META entries uk (Ukrainian, Cyrillic script -
cyrillic font subset already kept) and pl (Polish - latin-ext already kept);
both ltr, no RTL work. New ALIASES: uk-ua/ua → uk, pl-pl → pl. Also fixes
applyManifestI18n: an option label whose manifest `value` is the empty
string (e.g. a "Default" choice) was untranslatable - the overlay-key
matchers required ≥1 char after "options." and silently skipped the key;
they now accept the empty value (mirrored in scripts/validate-catalog.ts).
No bridge signature change; hand-mirrored maps (web shell pre-paint
HTML_LANG) must add the two new languages.

1.53.0 - release-freeze hardening (plans/03-action-plan.md). (1) loadTool now
ENFORCES a manifest's `engineVersion` range: a tool whose range excludes the
running ENGINE_VERSION is REFUSED, not warned (P0-3) - the load-bearing floor
of the fast-catalog / slow-binary model. New dependency-free range check in
semver-range.ts (satisfiesRange); no `semver` dep added. (2) New
session-record.ts (sessionVersionStamp / migrateSessionRecord /
SESSION_FORMAT_VERSION): every saved-session record now carries formatVersion
+ engineVersion, and the state bridges read them through a migrate-or-warn
branch on load (P0-5). Both purely additive to the engine surface; no bridge
signature change. ENGINE_VERSION also moves to version.ts (re-exported here)
so the loader can read it without an index↔loader import cycle.

1.54.0 - additive: DISPLAY capture on host.recorder. (1) RecordOpts gains
`source: 'device' | 'screen'` (default 'device', so every existing caller is
byte-for-byte unchanged) + `systemAudio`, so a screen recording is the same
RecordSession a camera take is. (2) New RecorderAPI.still(StillOpts) → Blob:
one frame, source released immediately - a screenshot has no session to stop.
(3) isAvailable() accepts 'screen'. (4) New `screen` capability + render.capture
value 'screen' (both schema copies). The browser's own picker is the selection
UI - a page cannot enumerate, name, or pre-answer it - so the engine never
learns what a display source IS, only the bytes the user chose to hand over.

1.55.0 - additive: PPTX speaker notes. PptxSlide gains an OPTIONAL `notes`
string; buildPptxParts (pptx.ts) emits a p:notes part per noted slide plus one
shared notesMaster, and wires the slide→notesSlide rel, the notesMasterIdLst
and the content-type Overrides. Gated on the note being non-blank, so a deck
without notes is byte-for-byte unchanged. Three OOXML traps found against real
PowerPoint decks, not the spec prose: notesMasterIdLst must precede sldIdLst
(CT_Presentation is an xsd:sequence); a theme part is 1:1 with a master, so the
notes master needs its OWN theme2.xml (sharing theme1 is a known repair
trigger); and a notesSlide relates only to the notesMaster - the slide→notes
direction is the sole binding. The web shell's renderPptx reads each note from
a display:none [data-slide-notes] node, so tools opt in with pure tool data.

1.56.0 - additive: PPTX native rich elements (feeds the `presentation` tool; the
engine stays DOM-free and brand-free). Three additions to pptx.ts, all opt-in so a
deck that uses none is byte-for-byte unchanged: (1) rich text - PptxPara gains
bullet (round/number/custom-glyph), 0–8 indent `level`, line/space spacing, and
PptxRun gains `underline`; a bare {runs, align} still serializes to the old
`<a:pPr algn>`. (2) native tables - a new PptxTable shape emits an inline a:tbl in a
p:graphicFrame (header row, per-cell fill/border/align, colSpan/rowSpan merges via a
rectangular hMerge/vMerge grid) needing NO extra part/rel/content-type. (3) themed
master from VALUES - PptxBuildOpts.theme (hexes + font names the shell resolves from
brand tokens) overrides the neutral clrScheme/fontScheme in theme1.xml (+ notes
theme2.xml); the engine never reads tokens or a brand pack. OOXML order traps
respected: a:pPr children (lnSpc→spcBef→spcAft→bullet), a:tcPr fill AFTER the four
borders, p:xfrm prefix vs a:off/a:ext. Deferred (separate track, spec saved): native
c:chart - the `presentation` tool composes our chart tools (d3/org-chart/chart-
creator) into vector pictures instead.

1.57.0 - additive: NATIVE-vector PPTX for flat SVG art. (1) pptx.ts gains a `path`
shape (PptxPath) - arbitrary M/L/C subpaths lowered to a:custGeom / a:pathLst
(moveTo/lnTo/cubicBezTo/close) inside one a:path w=cx h=cy, solid fill + solid
stroke; all subpaths collapse into one path so holes cut out. (2) new svg-custgeom.ts
`svgToCustGeomPaths(svgText, targetW, targetH)` - a DOM-free scan that walks the tag
stream, tracks the group transform stack + inherited fill/stroke/stroke-width,
converts path/rect/circle/ellipse/line/polygon/polyline to `d`, and maps coords
through (group transforms) ∘ (viewBox → target EMU) into PptxPath[]; returns null
(→ raster fallback) on gradients/filters/masks/clip-paths/opacity/blend/image/text/
use/style/currentColor/unknown-named-colour/rotate-or-skew/unreadable-viewBox, so a
non-flat SVG never regresses. The web shell's export-pptx tries it first for an
<svg>/SVG <img>/SVG background and emits native shapes when it succeeds. Reuses
parseSvgPath + colorToHex; no bridge/host method added or changed.

1.58.0 - additive: pptx rebrand bridge. New optional host.pptx (PptxAPI):
inspect() reads an uploaded .pptx (slide count, theme, literal colours/fonts
with nearest-brand suggestions) and rebrand() surgically re-themes it
(pptx-patch) - shells unzip/rezip with fflate and inject DOMParser; engine
stays zip- and DOM-free. New suggestRebrandTheme in brand-map.ts maps brand
swatches onto the 12 clrScheme slots.

1.59.0 - additive: C2paReport.partsMadeWithLolly - an INTACT credential whose
active manifest isn't a (likely) Lolly creation but whose preserved provenance
chain records Lolly steps (a Lolly export later edited/re-signed by another
tool). Surfaced as the amber "Parts made with Lolly" pip/pill in /verify and
`~ Parts made with Lolly` in `lolly validate`. Also: file-metadata.ts reads
bare-XMP IPTC DigitalSourceType + Credit (JPEG/PNG/SVG + MP4/QuickTime uuid
box) into FileMetadata.ai - the declaration layer behind the AI banner and
the SynthID/Meta likelihood pips.

1.60.0 - additive: four contract pieces for the Wave-2 surface plays, all
optional/feature-detected. (1) host.color gains schemes(seedHex, kind?) -
the brand editor's pure harmony generator (brand-schemes.ts
generateSchemeAccents; kinds complement/adjacent-3/triad-3/tetrad-4/
free-2..4, default 'complement') attached to makeColorApi(), so a tool
(Palette Lab) generates scheme accents without shipping colour science;
SCHEME_KINDS stays the barrel export for shell picker UIs. (2) New optional
host.images (ImagesAPI) - CONTRACT ONLY this minor: decode (bytes|Blob →
oriented dims + sniffed mime), resize (maxEdge / fit-within, never
upscales), encode (convert to webp/jpeg/png) - the web bridge's existing
HEIC decode + bomb-guarded resize machinery to be exposed the host.pdf way;
DOM-free bytes-in/bytes-out, shells implement in a later pass. (3) host.text
gains optional fontUrl(family, {weight?, italic?}) - CONTRACT ONLY: resolve
an installed/registered family to a fetchable font file plus the
variable-font `variations` needed to hit the requested weight, so a
wordmark-style tool can drive toPath() from a family name. (4) The ZzFXM
composer moves into the engine: new zzfx-compose.ts (composeSong + the
PRESETS/SCALES bank, body verbatim from scripts/lib/zzfx-music.ts, which is
now a re-export shim) - pure and deterministic, renders via the existing
renderZzfxm, so shells can generate music beds/tracks at runtime. No v1
method changed. Plus a barrel-only addition: brand-treatments.ts
(derivePhotoTreatmentsDoc / deriveIconThemesDoc) - pure, deterministic
derivation of a brand's photo-treatments + icon-themes palette docs from its
token document (or resolved swatches) via the OKLCH machinery, consumed by
scripts/ingest-brand.ts and the lolly-start neutral set so blank/ingested
brands get real treatment/theme strips instead of inert ones.

1.61.0 - additive: HDR raster export. New engine module hdr.ts -
hdrBoostToPQ(rgba, opts) transforms an 8-bit sRGB canvas render into
Rec.2100-PQ code values in place, boosting pixels that match the active
brand's primary colours (passed in as `targets` - brand-agnostic, the engine
never derives them) toward peak luminance so they glow on HDR displays. The
boost is a hue-preserving luminance multiplier gated on OKLab lightness: mid-
and-above colours punch to peak (white hits it; a saturated mid primary isn't
far behind), rolling off below mid so dark primaries are calmed, not blown out
(dark areas stay dark and give the glow its contrast). Near-white is a default
target so white text glows. Barrel exports pqEncode + the HDR_PQ_CICP tuple.
color.ts gains pqBt2020IccProfile() - a generated ICC v4 BT.2020+PQ display
profile whose `cicp` tag (9,16,0,1) is the HDR signal colour-managed apps key
off (JPEG); the shared ICC layout was factored into buildIcc() and the sRGB
builder now rides it (byte-identical output). Pure/DOM-free; shells apply the
transform to canvas pixels and embed the profile / PNG cICP chunk at export.
No v1 method changed.

1.62.0 - additive: crop culling for the page-SVG path. pdf-svg.ts gains
cullPdfNodes(nodes, win) - drops the interpreted nodes that provably cannot
paint inside a crop rectangle - plus pdfNodeExtent(n) (the axis-aligned
page-space box containing every pixel a node can paint, or null when it can't
be bounded) and pdfNodeElementKind(n), the serializer's element dispatch
extracted so the two can never drift. Purpose: a cropped capture (the docs
screenshot pipeline, capture.vector(), any windowed page export) spends nearly
all of its bytes and seconds on a handful of enormous nodes - a re-sourced
canvas raster, a ShadingType-1 tile - so culling BEFORE the shell decodes
rasters, rasterises tiles and shapes text is where the win is; windowPdfSvg
stays an exact, unchanged viewBox rewrite at the end. Conservative and
fail-open by construction: a padded window (CULL_PAD_PT = 2pt), stroke-miter
and text-metric outsets, clip-bbox intersection (the only thing that bounds an
`sh` shading or a print-engine shadow plate, both of which cover the whole
page), and any node whose extent can't be established is KEPT and counted.
A degenerate window is a no-op. Also fixes a pre-existing wart the culler would
have made expensive: <defs> gradient/pattern entries are now emitted only for
ids that actually reached the output, so a node that yields no element no
longer ships its base64 tile. No v1 method changed.
  Four things pdfNodeExtent deliberately does NOT guess, each one a silent cull
  it would otherwise cause:
  • a `<text>` run's horizontal extent is reported as UNBOUNDED. pdf-map's `w` is
    a char-count estimate off the FIRST line only, and the final advance belongs
    to whichever font the renderer resolves - so a wrapped paragraph or any
    full-width script paints past it. The vertical band (fontSize-derived) still
    culls, and the docs path outlines text anyway, which is exact.
  • OUTLINED text is bounded by scanning its glyph path data per line - exact, no
    metrics at all.
  • a vector node is bounded by the `d` the serializer will actually WRITE (the
    sanitiser deletes rather than escapes, so `L1'0000` fuses into a different
    coordinate), unioned with the declared box, and fails open if the path
    vocabulary isn't scannable.
  • path/clip `d` scanning is gated by a WHITELIST of `M L C Q Z`: a blacklist of
    absolute command letters let the RELATIVE forms through, and a relative path
    read as absolute yields a bbox that need not contain the real path.
  Clip and soft-mask regions are widened by 1pt before intersecting, because a
  rasteriser paints up to a device pixel past a clip edge: a real page had a card
  backdrop whose left edge exactly equalled its clip's right edge, and the exact
  zero-width intersection dropped the antialiased column Chromium had drawn there
  (an empty extent overlaps no window, so CULL_PAD_PT cannot cover this case).
  Consumed by shells/web/src/views/pdf-import.ts (PdfPageSvgOpts.cull, applied
  before raster inlining / tile rasterisation / text outlining, reported back as
  PdfPageSvg.culled; elementCount stays PRE-cull so a bad crop can't be
  misdiagnosed as a blank print).

1.63.0 - additive: real /Luminosity soft-mask support, so a CSS box-shadow
finally RENDERS in a vector page capture instead of being dropped. New
pdf-smask.ts (pure: maskRegion / relativeLuminance / constantMask /
isShadowPlate / isAchromatic). PdfResources.extgstates.smask widens from a
boolean to a four-state field whose richest form is the new PdfSoftMaskDef - an
ExtGState /SMask pre-decoded by the SHELL into a content stream + resources,
i.e. the same shape as a form XObject (PDF 32000-1 section 11.6.5.2). The interpreter
re-runs that group through ITSELF, so a raster mask, a gradient mask and a
vector mask are one code path with no classifier, and the mask's own images
arrive as ordinary imageKeys the shell resolves through the existing `images`
record - no bytes cross the boundary. Nodes carry the result as the new shared
PdfNode._softMask, and pdf-svg emits a deduped <mask maskUnits="userSpaceOnUse"
style="color-interpolation:sRGB"> whose children go through the serializer's own
renderNode (so gradients, clips, rasters and even-odd rules work inside a mask
for free); /S /Alpha becomes mask-type="alpha". Four-rung ladder, monotone -
nothing renders worse than before at any rung: a real <mask>; a group that is
one flat rect over its bbox folds to a constant alpha with no <mask> at all; a
group that paints nothing is exactly a black mask, so the paint is dropped; and
a group that is refused (over budget, >64 nodes, mask-in-mask, /TR, /BC ≠ 0,
degenerate /BBox, or an undecodable group) falls back to the pre-existing
translucent+achromatic shadow-plate heuristic, now the last resort rather than
the answer. Fuzz-guarded for untrusted input: 96 distinct (mask, CTM)
evaluations per page, 64 nodes per group, an in-flight set that breaks a
self-referential group, a hard one-level nesting cap, and no throw path - every
refusal is an onWarn plus the previous behaviour. Also recovers CSS gradients
that carry alpha (Chromium encodes them as a one-cell tiling pattern whose body
installs the alpha ramp as a mask), which the tiling collapse used to discard
whole. No v1 method changed.

1.64.0 - additive: `host.geom`, the tool-facing face of the vector geometry kernel
(engine/src/geom/). New optional GeomAPI + `makeGeomApi()` in the new geom-api.ts,
attached verbatim by the web and CLI/TUI bridges like `color`, so the surface cannot
drift between shells. Path booleans over a whole selection (union / intersect /
difference / xor, folded left to right, fill rule selectable, plus `selfUnion` for the
canonical form of one path), `offset`, `stroke` (stroke-to-fill outline with SVG's own
cap/join/miter-limit defaults), `fromNodes` + `continuity` (authored-spline lowering
and the handle-drag constraint a pen tool runs on every drag), `encodeAuthored` /
`decodeAuthored` (the authored path's WIRE form - one field value, delimiter-safe by
construction so it survives the compact `blocks` URL format whose `,`/`~` separators
cannot be escaped; on the bridge because an editor writes it, a tool's `hooks.js` reads
it and neither may share code any other way. A value carries one path or SEVERAL,
`*`-separated, because an `AuthoredPath` holds exactly one `nodes` run and a great many
shapes are not one run - a boolean subtract punches a hole. `*` is unreserved under
`encodeURIComponent`, is neither blocks delimiter, and no other production in the grammar
can emit it, so a one-path value contains none and encodes to exactly the bytes the
singular form always did. `decodeAuthored` therefore answers a LIST, always, of at least
one path: handing back a bare path for the common case is how a caller ends up rendering
the first contour of a holed shape and dropping the hole. The node ceiling is counted
across the whole value, so N paths cannot multiply it, and a well-formed value past it
answers `'too-large'` rather than `'invalid-argument'`), `simplify`, measurement
(`bounds` / `area` / `contains` / `winding` / `nearest`, the last reporting the contour,
curve and `t` a pen tool splits at to insert a node), and the structured seam
(`parse` / `toPathData` / `limits`). Three contract decisions worth knowing:
  • The currency is an SVG path-data STRING both ways. Tools cannot import `Cubic` or
    `GeomPath`, and `d` is what already lives in their templates, state and URLs; the
    structured form (whole cubics, 8 numbers each) is offered by `parse`/`toPathData`,
    never required.
  • Failures are RETURNED, not thrown: every method answers `{ ok: true, … }` or
    `{ ok: false, code, message }`. A throw out of `onInit`/`onInput` is caught, logged
    and DISCARDED by the runtime, so a kernel `GeomLimitError` would have made a pen
    tool silently stop responding. The codes keep every distinction the kernel makes -
    `'limit'` (the answer exists, this engine declines to guess at it) is never
    conflated with `'invalid-path'` (malformed input), `'too-large'` (past the parse
    ceilings), `'invalid-argument'`, `'unsupported'` (a declared-but-unimplemented
    spline kind), or with `ok: true, d: ''`, which is a legitimately EMPTY region and
    an answer rather than a failure. There is no degraded fallback anywhere in the API:
    a tool is never handed a plausible-looking wrong path.
  • `fromNodes` takes the spline `kind` as a plain string that the ENGINE validates, so
    a spline family added in a later engine version reaches it through an unchanged
    bridge.
  Untrusted `d` strings (a paste, a URL param, an imported SVG) are the normal case, so
  parsing is bounded and validating rather than lenient: `svg-path.ts`'s tokenizer is
  built for the engine's own well-formed output and silently ignores garbage, so
  geom-api validates the grammar first in one linear, recursion-free forward pass -
  512k chars, 20k commands, 16k normalised curves, 64 operands, ±1e9 coordinates, a
  required leading moveto, a known command vocabulary, argument runs that are a whole
  number of groups, terminated number tokens, and a finiteness sweep over the
  normalised output - and rejects rather than guesses. Q/T raise to cubics by exact
  degree elevation and A decomposes by the spec's endpoint parameterisation (F.6.5,
  radii scaled per F.6.6) into one cubic per ≤90° sweep, both unchanged from the shared
  tokenizer. No v1 method changed.

1.65.0 - additive: canvas time-field mappings (timeline time model) on the blocks
input's `canvas` schema config - `startField`, `durField`, `clipInField`, `speedField`,
`enterField`, `exitField`, `enterMsField`, `exitMsField`, `muteField`, `laneField`.
These are pure schema/documentation additions (optional string properties naming
which box sub-fields hold timing data), phase 1 of the Fable timeline editing work
(`plans/52-fable-timeline-phase-1.md`) - inert until a shell mounts a timeline panel
that reads them; a manifest declaring none of them, or a template rendering an
untimed box, is byte-identical to before. No v1 method changed, no runtime behaviour
changed by this entry alone.

1.66.0 - additive: reserved `cuts` param for contact-sheet still exports. `cuts` joins
the RESERVED set in `src/url-mode.ts` (parsed into `UrlState.cuts`, serialisable via
`SerializeUrlOpts.cuts`), turning a still export (`png`/`jpg`/`webp`/`svg`/`pdf`) of a
timed composition into N frames sampled across the sequence - raster/SVG zipped, PDF as
one N-page document. Sampling is MIDPOINT (`t_i = duration × (i + 0.5) / N`, the exported
`cutTime` helper), never endpoint, so no frame lands on the blank card at t=0 or the
all-clips-ended state at t=duration. The value is clamped to 1…`CUTS_MAX` (64) and every
junk input (non-numeric, 0, negative, NaN, Infinity) degrades to 1 rather than throwing.
Default `cuts=1` is the playhead frame - byte-identical to a link without the param, so
every existing URL and every untimed tool is unaffected. Phase 2.5 of the Fable timeline
work (`plans/51-fable-timeline-editing.md` section 4.6). No v1 method changed.

1.67.0 - additive: the `zzfxm:<seed>[:<style>]` asset-id scheme (`src/zzfxm-ref.ts`,
exported as `ZZFXM_SCHEME`, `ZZFXM_ARCHETYPES`, `isZzfxmRef`, `parseZzfxmRef`,
`formatZzfxmRef`). A PROCEDURAL asset: the id names a song the shell synthesises from
the seeded composer in `src/zzfx-compose.ts` rather than a file the catalog stores, so
it resolves to ITSELF - a ref whose `url` IS the id - and the seed reaches the audio
mix through the one `resolveAssetRefs` path preview and export share. This is the
engine's vocabulary for the same reason `src/tool-url.ts` is: every shell that resolves
an asset id has to recognise the scheme, and they must not each invent the rule (the
web and CLI bridges both consume it). The parser is strict - leading zeros and seeds
past uint32 are refused rather than folded - so `parse(format(x))` is byte-stable and a
shared link's bed can never be silently repointed at a different tune. `composeSong`
now also pins `zzfxG`'s `randomness` parameter to 0 on every instrument it emits, so a
preset authored with a short array cannot re-enable per-render detuning and break seed
determinism. No v1 method changed; no runtime resolution behaviour changed (a shell
that does not recognise the scheme behaves exactly as before).

1.68.0 - additive: CSS-correct colour interpolation + the gradient spec. Two optional
`host.color` methods (`mix`, `gradientCss`) plus the engine primitives behind them
(`src/css-color.ts` `interpolateColor` / `gradientStops`, `src/gradient-spec.ts`).

`interpolateColor` implements CSS Color 4 section 12–13 properly: interpolation in a chosen
space (default OKLab), the four hue directions, missing-component carry-over, and -
the part that is easy to skip and visibly wrong when you do - PREMULTIPLIED alpha. A
per-channel lerp toward `transparent` drags the colour toward transparent's *black*, so
a red→transparent midpoint came out dark red at 50% instead of plain red at 50%. That
defect was live in the SVG/EMF conic-gradient fan (`conicFanEl` in the web shell's
export bridge), which lerped raw channels and therefore disagreed with what the browser
painted for the same element; it now routes through this one interpolator. Note the fan
still interpolates in **sRGB** deliberately - that is what a plain CSS gradient
specifies, so matching the browser means staying there.

`gradient-spec.ts` is the wire format for an authored gradient - one URL-safe string
(`lin_90_30ba78-0_efefef-100`), because a gradient has to survive the same round trip
every other input does (editor → block row → shared URL → CLI → identical render).
`gradientCss` bakes it: the stops are interpolated in the spec's space and emitted as
plain sRGB stops, with extra stops inserted ONLY where sRGB would visibly diverge
(adaptive subdivision against a ΔEOK tolerance, anchored on the segment endpoints so a
`longer` hue sweep can't oscillate under recursion). Baking rather than emitting
`linear-gradient(in oklab, …)` is what makes it portable: an SVG `<linearGradient>` and
a PDF axial shading have no interpolation-space knob, so a CSS-space gradient would
render one way on screen and another in every exported vector file. One value, three
renderers, and no new syntax for the export walkers to learn.

No v1 method changed. Both new methods are optional - a tool must feature-detect
(`host.color?.gradientCss`) since its declared `engineVersion` range may admit an older
engine.

1.69.0 - additive: display-gamut classification and OKLCH slice planes. New engine
module `src/gamut.ts` (pure, no DOM, no canvas) plus three optional `host.color`
methods: `gamut(color)` → `'srgb' | 'p3' | 'rec2020' | 'none'`, `maxChroma(l, h,
limit?)`, and `slice(opts)` → RGBA bytes for one 2D plane through OKLCH space.

The engine already mapped out-of-gamut colours back into sRGB (`gamutMapOklch`,
CSS Color 4 section 14.2), which answers "what will this become?". This answers the two
questions a brand designer actually asks next: *how far out is it*, and *would a
wider display carry it?* - "outside sRGB but fine on P3" is a different decision
from "no display can show this". The P3 and Rec.2020 tests are pre-composed 3×3
matrices from linear sRGB (shared D65 white, so no chromatic adaptation), reusing
brand-derive's Oklab core rather than carrying a second set of matrices.

`maxChroma` is the honest, hue-dependent ceiling - at L 0.7, sRGB gives yellow-green
~0.22 and cyan ~0.12, and P3 widens the reds/greens by >20% while barely moving the
blues. That per-hue asymmetry is why a fixed chroma cap makes lopsided ramps, and why
the charts are worth drawing at all.

`slice` exists as a bridge primitive, rather than each surface painting its own, so the
brand studio's gamut charts and the Colour Lab utility tool cannot drift about where
sRGB ends. It returns 8-bit sRGB, so pixels past sRGB are painted GAMUT-MAPPED - the
caller draws the real boundary from `maxChroma`/`sliceGamutEdge` on top, because the
boundary line is the information and the fill out there is an approximation.

No v1 method changed. All three are optional - a tool must feature-detect
(`host.color?.slice`) since its declared `engineVersion` range may admit an older engine.

1.70.0 - additive: ICC profiles as gamuts. A new hardened reader (`src/icc.ts`) plus
`src/gamut-source.ts`, which factors the membership question out of `src/gamut.ts`, and
four optional `host.color` methods: `iccProfile(bytes, intent?)`, `inProfileGamut`,
`profileMaxChroma` and `inkCoverage`.

**This reverses the engine's earlier "no ICC transforms" position, deliberately.** Until
now `src/color.ts` only ever WROTE profiles - it generates sRGB and Rec.2100-PQ bytes for
an export to carry - and `rgbToCmyk` is a naïve GCR-free separation with the press
condition declared in an OutputIntent rather than applied (see `src/pdfx.ts`: a CMYK
intent is registry-name only, "X-4 ready" not conformant - no longer the whole story
as of 1.74, which lets a caller supply profile bytes). The reasoning was that
applying a profile means shipping a colour engine, and the engine is meant to stay
dependency-free and small. That reasoning held for *export*, where declaring the space
the pixels were made in is the honest thing to do and converting into someone else's
press is not our call. It does not hold for the question a brand designer asks before
sending a palette to a printer: **will this colour print?** Nothing in the engine could
answer it. `gamut()` reports the three DISPLAY gamuts, and a press is none of them - a
swatch can sit comfortably inside sRGB and still be unreachable in CMYK, and the naïve
separation will cheerfully hand back four numbers that say nothing about whether the ink
exists. Answering it needs a real profile evaluated, so the reader is in.

What made it affordable is that it is a *reader*, not a colour engine: `mft1`/`mft2`/
`mAB `/`mBA ` all reduce to one ordered stage pipeline (curves / matrix / CLUT) with a
single evaluator, plus matrix/TRC and `kTRC` for the profiles that have no LUT at all.
No dependency, no shipped profile bytes - the profile is the user's own file, the one
their print shop sent them.

`gamut-source.ts` is the seam that keeps this from being a second colour system.
`gamut.ts` only ever asked one thing of a gamut ("is this OKLCH colour reproducible?")
and built the chroma ceiling, the slice fills, the boundary curves and the 3D solid on
top of that single predicate. So a gamut is now a predicate plus an identity
(`GamutSource`), the three display gamuts are sources over the SAME pre-composed
matrices they always used, and `iccGamutSource(profile, intent)` is a fourth kind that
drops into every one of those functions unchanged - `inGamut`, `maxChroma`, `oklchSlice`,
`sliceGamutEdge`, `sliceGamutRegion`, `gamutSolid`. Cross-checked end to end: the chroma
ceiling measured through macOS's own sRGB/P3/Rec.2020 profiles lands within 0.02 of the
matrix path at the same lightness, and the CMYK numbers match littleCMS on the same file
to the digit.

Two honest limits, both documented at their constant. Membership is a round-trip test
against `ICC_GAMUT_DELTA_E` (3.0 ΔE*ab), which is soft-proofing rather than colorimetry,
and it is conservative by more than a rounding: measured against Apple's Generic CMYK
Profile's own forward table it accepts ~65% of the device values the profile can produce,
refusing a flat 20% yellow tint and most of the yellow lobe above L* 90 as well as the
heavy-ink shadows (the full measurement is at `ICC_GAMUT_DELTA_E`). Read what it draws as
a conservative proof, never as a gamut boundary. And a profile-backed `contains` is ~14× the cost of a matrix
one, so a 320×200 `oklchSlice` against a press profile is ~85ms - render it on a profile
change, not under a drag.

`inkCoverage` is the one question a matrix cannot answer and a printer must. Its unit is
channels (1.0 = one ink at full, so process CMYK reaches 4.0 - the trade's 400% TAC),
deliberately not normalised to 0–1: a pressroom limit is written as 300% or 340% of that
total, and dividing by the channel count would discard the only figure a printer would
recognise. RGB sources return null rather than a made-up zero.

No v1 method changed. All four are optional - a tool must feature-detect
(`host.color?.iccProfile`) since its declared `engineVersion` range may admit an older
engine. The handle a tool receives is inert data; the profile's tables never cross the
bridge, and a handle the host did not issue gets the no-answer result (null / false / 0)
rather than an answer computed against some other profile. `usable` is the gate to check
first, and it means "this profile can answer a membership question under this intent" -
which needs the REVERSE transform, not merely a tag for the intent (`iccGamutIntent`), so
the abstract profiles that carry A2B0 alone report false instead of an empty gamut behind
a valid label.

Pure additions since, no version bump (the `HostV1` contract is untouched, so there is
no minor to name): `fastRgbContains` in `src/gamut-source.ts` - a built-in gamut's
membership test with the name comparison and the domain guard hoisted out of the loop,
for the per-pixel callers - and `src/gamut-tier.ts` (`gamutTier`, `gamutTierProbe`,
`BEYOND_TIER`, `GAMUT_TIER_LADDER`), which answers "which ring OUT of the active gamut"
so the picker's broken tracks and the Colour Lab sliders paint the unreachable stretches
as concentric washes from one classifier instead of two. A tier is always a `contains`
answer, never an index into an ordering: Display-P3 is not inside Rec.2020.

1.71.0 - additive: `host.audio`, audio analysis. Decoded sound in, a per-frame
reactivity track out - RMS, a bass/mid/treble split at butterchurn's own crossover
frequencies, a log-spaced magnitude spectrum, spectral centroid, onset flux, a
tempo, beat times, and optionally raw time-domain windows.

It exists because the only audio a tool could previously reason about was LIVE:
`recorder.meter` reports the microphone one sample at a time. Anything drawing a
finished clip - an audiogram, a music video, a spectrum - has to know frame 200's
bass while it is still drawing frame 1, so it needs the whole clip analysed up
front. Lacking that, the audiogram tool decoded audio itself off `window.
OfflineAudioContext`, reduced the entire track to a handful of static peak buckets,
and faked reactivity with a Gaussian bump travelling under a playhead. That is why
it never ran headlessly and why nothing about it was testable.

DOM-free contract like `images`: a URL, an AssetRef or raw encoded bytes in, plain
typed arrays out. The shell owns the DECODER (the web shell's `decodeAudioData`, the
CLI's WAV reader plus `renderZzfxm`); the MATHS is the engine's `analysePcm`, which
shells attach rather than reimplement - so the browser and the CLI read the same
numbers off the same clip. `fftInPlace` (iterative radix-2, 30 lines, no dependency)
is exported alongside it and pinned against an analytically-known spectrum.

Three decisions in the result shape, each load-bearing:

  • **Struct-of-arrays.** A minute at 60fps is 3,600 frames. As objects that is
    3,600 allocations for a draw loop to chase; as `AudioFrames` it is a few flat
    Float32Arrays, with `magnitude` and the `wave*` arrays as `count` consecutive
    rows.
  • **`bass`/`mid`/`treb` share ONE normalisation scale.** Normalised independently
    a bass-only clip divides its own near-silent treble by itself and reports treble
    pinned at 1.0 - a full-height treble bar for an 80Hz sine. The split is a
    balance, so the loudest band reads 1 and the others read their share of it.
    `peak` alone stays absolute, so a tool can still see that a source clipped.
  • **`bpm` is `null` when there is no rhythm to find**, and that is the common
    answer for speech, ambience and pads. The estimator autocorrelates the onset
    flux over 60–180 BPM and refuses below a share of the track's own variance,
    because a visual built on a wrong beat grid looks far worse than one built on
    none. Beats are then anchored on the strongest onset and stepped outward -
    walking fixed windows from frame 0 instead drops any window that happens to
    fall between two hits, which prints double-length gaps into a metronome-steady
    click train.

Raw `wave`/`waveL`/`waveR` windows are opt-in (`opts.samples`) because they dwarf
everything else - 2,048 bytes × 3 channels × every frame - and only a sample-domain
visualiser needs them. 2048 is butterchurn's `fftSize`, and the bytes are already in
its 0..255-centred-on-128 form, so a MilkDrop preset can be driven frame-exactly off
a decoded file through `render({ audioLevels })` instead of a live AnalyserNode. That
is what makes a reactive WebGL visual DETERMINISTICALLY exportable rather than
something you can only screen-record in real time.

Optional/additive and not capability-gated: a tool feature-detects `host.audio` and
falls back to a static waveform. No v1 method changed.

1.72.0 - additive: `host.viz` - the MilkDrop visualizer as something a TOOL can use,
not just the app's own audio dock.

Two questions a tool genuinely cannot answer for itself, and nothing else:
`isAvailable()` (WebGL2, synchronous, so a hook can branch on it before deciding what
to analyse) and `presets()` (id, name, AUTHOR, calm). Deliberately not a mounting API:
a tool is data, it has no element to hand over and no business holding a GL context.
It renders a `[data-lolly-viz]` placeholder carrying its parameters and the shell
enhances it after paint, the same contract `[data-lottie-src]` and `video[data-video-key]`
already use - which is also what lets the canvas, its context and its loaded preset
survive the innerHTML rebuild every keystroke causes. Remounting per paint would burn
a WebGL2 context each time, and browsers drop the oldest past ~16: the tool would go
black a dozen edits in with nothing logged.

`author` is in the contract because the artist presets are the point. Twenty years of
MilkDrop craft ships alongside our own eval-free ones, and a tool showing one is
expected to say whose it is - on the exported card, not in the UI around it.
Attribution is only emitted for a preset the shell CONFIRMS it has, since a pack that
isn't staged falls back to a brand-native preset and a credit line naming an artist
whose work is not on screen is worse than none.

The reason this lands as a contract rather than a shell feature is 1.71's opt-in
`sampletimes`: MilkDrop's renderer takes injected time-domain bytes (`render({ audioLevels })`)
and only reads its own AnalyserNode when given none. So the visual becomes a function
of (preset, palette, frame index) instead of of what the speakers are doing, and a
video export matches the audio track rather than the render machine's frame rate.
Three traps paid for in black canvases: the injected window must be EXACTLY
butterchurn's `fftSize` of 1024 (`numSamps * 2`, not the 2048 the 1.71 note claims) -
longer throws RangeError inside the renderer, shorter silently leaves the previous
frame's tail behind; the frame `elapsedTime` must be a constant 1/fps, because the
preset clock advances by 1/fps and damps its estimate toward what it is told, so real
deltas make the same frame index render differently on a busy machine; and the WebGL2
context has to be acquired with `preserveDrawingBuffer` BEFORE the visualizer is
constructed, since a second `getContext` returns the first context and ignores the new
attributes - without it `toDataURL` (how dom-to-image snapshots a canvas) reads a
buffer the compositor already cleared and every exported frame is blank.

MilkDrop is a feedback simulation, so a frame rendered cold is a near-empty field -
the black frame people report as a broken visualizer. Every export therefore pins its
sequence at t=0: the preset is re-loaded, the feedback buffers and the renderer's own
clock are cleared, and ~1.6s of real audio is replayed before the frame is read; after
that it is one render per exported frame. butterchurn is also genuinely random in its
hot path (`rand()`, mesh jitter, `rand_preset`), so a driven frame runs with Math.random
seeded from the frame index, restored immediately after. Measured on an M4 in Chromium:
our own presets reproduce to within a mean absolute difference of ~1/255 per channel
across separate mounts of the same clip; the artist presets, whose equation state
butterchurn keeps on the preset object itself, get much closer than the naive path but
are not bit-exact. Audio-locked, not wall-clock-locked, is the guarantee.

Progressive enhancement, not a capability: no `host.viz`, no WebGL2 or no DOM at all
and the tool draws its ordinary canvas style - the audiogram falls back to `bars` and
still renders headlessly. No v1 method changed.

1.73.0 - additive: `'profile'` joins the `AssetRef['type']` union (and both copies
of `asset.schema.json`) - an ICC colour profile the USER supplied, stored as an
ordinary user asset at `user/profiles/<digest>` where `<digest>` is the same
16-hex SHA-256 prefix `icc.ts` puts in a `GamutSource.id`. That content-addressed
id is the point: re-adding the same file overwrites rather than duplicating, and a
shared `?limit=icc:<digest>:<intent>` link finds a locally stored profile by
construction. No new bridge method - the profile rides the user-asset rail that
already carries fonts and tokens, so the storage meter, data export, backup
restore and clear-all all cover it with no wiring.

A profile has no visual form: it is a gamut to compare against, not something to
place. Surfaces that tile images filter it out exactly as they already filter
`font` and `tokens`. No v1 method changed.

Also additive in this minor: `ExportOpts.audio.start`, the music bed's in-point in
seconds. A tool whose visuals begin partway through a clip (the audiogram's "Start
at") could already analyse from there, but the exported video's sound still started
at 0:00 - picture and audio disagreed. A looping bed now repeats the [start, end)
region rather than the whole track: `loopStart` defaults to 0, so a wrap would
otherwise replay the head the visuals deliberately skipped. Out of range degrades to
0 with a logged warning rather than exporting silence. Absent, it is 0 and nothing
about an existing export changes.

1.74.0 - additive: a PDF/X-4 output intent can carry an embedded
DestOutputProfile for a CMYK press condition. `pdfxOutputIntentSpec` gained
`iccBytes` / `components` / `identifier` / `registry` options - the engine never
reads a profile store, so a caller that HAS the bytes (the web shell, from a
profile the user loaded on their own device) supplies them, and a caller that has
none (the CLI) passes nothing and gets exactly the previous registry-name intent.
`registry: null` omits RegistryName, which is what the standard's `Custom`
identifier requires: a profile that proves no registered characterization is
declared under its own name rather than borrowing one.

Two new pure rules, here rather than in a shell because what X-4 requires is the
engine's business: `pdfxProfileEligibility(facts, 'CMYK' | 'RGB')` (device class
`prtr`, the intent's own colour space, /N ∈ {1,3,4}, ICC 2.x–4.2) and
`iccCharacterization(bytes)` - the `FILE_DESCRIPTOR` line of an ICC's `targ` tag,
i.e. the characterization data set the profile SAYS it was built from. That is
testimony, not measurement; it pairs a profile with a condition, it does not prove
the numbers. No v1 bridge method changed.

1.75.0 - additive: PDF text reconstruction. `extractPageText(nodes, {width,
height})` turns the positioned glyph runs `interpretPdfPage` produces into
reading-ordered prose (lines, columns, paragraphs, headings, list items) with a
`markdown` and a plain `text` rendering, and `joinPageText(pages)` joins them
into a document. No OCR and no second parse: a born-digital PDF already contains
its glyphs and their positions, so this is reassembly, not recognition. A page
that is a scanned image reports `scanned: true` with no text, so a caller can
say "this needs OCR" rather than "this page is blank".

Column detection is deliberately biased toward ONE column - reading a single
column as two destroys prose, whereas reading two as one merely interleaves it -
and a table is separated from a real multi-column layout by requiring each column
to be wider than the gutter beside it.

Also a decoding FIX in `pdf-map.ts`, which changes existing output: a simple font
with no /ToUnicode used to fall back to byte→code-point (Latin-1), so WinAnsi
(CP1252) bytes 0x80-0x9F decoded to invisible C1 control characters. That range
is exactly where English publishing keeps its punctuation, so bullets, en/em
dashes, ellipses and smart quotes were silently lost - from extracted text AND
from the Layout Studio / design-import path. They now decode correctly. No v1
bridge method changed.

1.76.0 - additive: failed-redaction detection. `findHiddenText(nodes)` reports
text that an OPAQUE shape is painted over - words present in the file that the
page does not show. `findHiddenTextInPages(pages)` tags findings by page and
`describeHiddenText(findings)` summarises them.

The check rests entirely on PAINT ORDER, which is what separates a redaction from
a highlight: a filled box painted BEFORE text is a background, the same box
painted AFTER it is a cover. `interpretPdfPage` returns nodes in the order the
content stream painted them and never sorts them; tests/pdf-redaction.test.ts
pins that invariant deliberately, because a sort added upstream would silently
invert every result rather than fail.

Coverage is the UNION of the overlapping shapes, not the largest one and not
their sum - a line struck out in several pieces is covered by no single bar, and
summing would double-count wherever bars overlap. Translucent shapes (<90%
opacity) and soft-masked shapes are refused: neither can be vouched for as
actually concealing. Colour is deliberately NOT a criterion - a white box over
black text hides it exactly as well as a black one, and a colour test would miss
the quieter version of the same mistake.

The finding claims only "present but not visible", never intent; the cause could
be a botched redaction or ordinary sloppy layering, and callers should keep that
wording. No v1 bridge method changed.


## 1.77.0 - a brand colour's faces, and the sRGB one wins at export

`color-faces.ts`: one canonical value per brand colour plus per-target overrides,
keyed by target id (a CSS space name, or `icc:<digest>:<intent>`). The
generalisation of the shipped `cmyk`/`spot` print lock to every space and press -
`readFaces`, `writeFace`, `colorFaces`, `faceDrift`, `canonicalValue`.

`ColorSwatch` gains optional `faces` (additive; v1 keeps working), and its `value`
now returns an **authored sRGB face** in preference to the automatic bake. That is
one line in `toSwatch` rather than a change per export path, because every
consumer of a brand colour funnels through that field - and it is what stops an
override being decoration. The reason the narrow face must win: CSS Color 4
section 14.2's map picks the nearest reproducible colour by ΔE, while a brand will often
prefer a DIFFERENT sRGB green, one that reads as the same brand colour to a human
even though it is not the closest by measurement.

Only sRGB is substituted into `value`. A wider face cannot go into a hex-typed
field without being baked itself, which would discard exactly what it was authored
to carry, so those ride in `faces` untouched.

Two things a reader should not assume. An override keyed to a profile that is not
currently mounted is KEPT, not pruned - dropping it because a profile was
unplugged is data loss, and the failure would be silent. And a PRESS face is not
yet consulted by the CMYK export paths: those target a `CMYK_CONDITIONS` name
while a face is keyed by profile identity, and those are different id spaces.
Bridging them is where the `cmyk` lock migrates onto this model.

Also `gamut.ts`'s `encodeOklch` (one colour encoded for a canvas colour space, on
the same ceiling grid `oklchSlice` paints from, so a filled vector shape and a
painted pixel cannot disagree), `gamut-solid.ts`'s `projectSolidPoints` (a batch
projector - the single-point form rebuilds the camera per call, which scans every
quad) and `SolidQuad.oklch` (the patch colour before its sRGB bake, so a
wide-gamut canvas can paint the real thing), plus `image-cloud.ts`:
`imageColorCloud` turns decoded RGBA into an OKLCH point cloud with gamut
coverage, clipping and dominant-hue statistics. Its gamut classification carries a
LINEAR-CUBE tolerance, not a chroma one: an sRGB colour round-tripped through an
8-bit Display-P3 encoding lands ~0.3% outside the unit cube, which near the sRGB
cusp reads as 0.048 chroma and made 5.2% of the sRGB cube misclassify as
wide-gamut. `gamut-source.ts` gains `linearP3ToLinearSrgb`, the exact inverse of
its forward twin (pinned by a round-trip test, including outside the cube).

No v1 bridge method changed.

1.77.0 - additive: TAGGED reading order, plus two content-stream parser fixes it
depended on.

`extractPageText(nodes, { tagged })` takes a page's `/StructTreeRoot` elements in
document order (`TaggedElement[]`, flattened by the shell, which owns the PDF
object walk) and assembles blocks from the structure instead of from geometry.
Geometry still joins runs into lines INSIDE an element - within one paragraph,
position genuinely does say what follows what - but everything geometry cannot
know is taken from the document: which paragraph comes next, where a block ends,
and what is a heading. `PdfNode.mcid` carries the marked-content id, and
`PageText.order` is now `'geometric' | 'tagged'` with `untagged` counting runs
the tree did not claim.

Structure types OUTRANK the font-size heuristic: a `/P` set in 24pt is a
paragraph the author set large, and `/H1`…`/H6` are headings however they are
set. A tree covering less than 60% of the page's characters is refused outright
and geometry runs instead, because following a token structure tree would hand
back a confident-looking fragment of the page.

This is a separate assembly path, not a sort applied afterwards: `toLines` and
`blocksFromColumn` both re-sort by baseline, so a reading rank attached upstream
would simply be discarded, and block BOUNDARIES are geometric there too.

Two REAL BUGS fixed in pdf-map.ts's tokenizer on the way, both of which changed
existing behaviour:

  • An inline `<<…>>` operand was reported as `{t:'op'}`, so it fell through the
    operator switch to `default`, which calls reset() and wiped the pending
    `/OC /Name`. Any BDC carrying a property dictionary therefore LOST its
    optional-content layer name - `/OC /MC0 BDC` grouped correctly while
    `/OC /MC0 <</MCID 0>> BDC` did not. That affected Illustrator layer grouping
    in the design-import path, not only this feature.
  • The dictionary scanner counted `<<`/`>>` with no string awareness, so a `>>`
    inside a literal (`/ActualText (a >> b)`) closed the dictionary early and the
    remainder was mis-tokenized as operators. `/ActualText` is exactly what a
    tagged PDF writes there, so tagged files could actively corrupt parsing.

No v1 bridge method changed.

## 1.78.0 - the table input, and pages that make themselves

Additive: batch creation as a first-class engine concern.

  • `table` input type - a user-defined grid ({ columns, rows }, all strings)
    where the column headings AND the rows are user DATA, unlike `blocks`
    (manifest-declared fields). `normalizeTableValue` keeps every grid
    rectangular on the way into the model. In URL mode a table is always ONE
    compact param (header segment + one tilde segment per row, cells
    percent-escaped - encodeTableCompact/decodeTableCompact, JSON accepted on
    parse). New module `table-text.ts` carries the text ⇄ table round-trip
    (TSV / Markdown pipe / RFC 4180 CSV parse + TSV/Markdown/HTML serialise)
    shared by the web sidebar's spreadsheet paste and the CLI's
    `--<inputId>-data=file` import.
  • `render.paginate: { source: '<tableInputId>' }` - engine-driven pagination:
    the runtime hydrates the template once per row, each wrapped in its own
    `[data-pdf-page]` box, with a per-page `page` context object
    (index/number/count, `first`, `cells`, `fields`). Tools author ONE page and
    never manage pagination; the existing paged canvas/PDF/pptx paths see N
    pages. Reference tool: community/battlecards (hook-free).

No v1 bridge method changed.

## 1.79.0 - inspect tells you when a deck is flattened

Additive: `PptxInspectResult.content` - a node-kind tally across the slides
(`pictures` / `texts` / `shapes` / `tables` / `unknown`).

  • The signal a rebrand tool needs to distinguish a rebrandable deck from a
    flattened one. Slides that are nothing but pictures - a PDF or a set of
    exported images dropped onto blank slides - carry no literal colour and no
    typeface the patcher can reach; the theme swap still rewrites the theme
    part, but nothing on the slides references it, so the output is visibly
    identical to the input. `community/rebrand-deck` now says so up front
    instead of handing back a byte-shuffled copy.
  • Optional on the contract, so an older shell that omits it is still valid and
    a tool must feature-detect it.

No v1 bridge method changed.

## 1.80.0 - markdown cells: links, images, and a bottom filmstrip

Additive: the `{{markdown}}` template helper gains **links and images** -
`[label](url)` → `<a href>`, `![alt](url)` → `<img class="md-image">` - on top of
the bold/italic/strikethrough, `#`…`######` headings and bullet/numbered lists it
already rendered.

  • Both URLs are allowlisted. Links take http/https/mailto/tel, images add
    data:/blob: (a pasted or host-resolved asset URL is usually one of those);
    anything else - `javascript:`, `vbscript:`, `file:` - is dropped and the
    label/alt renders as plain text. The probe undoes the `&`-escape and strips
    control characters first, so `java\tscript:` can't smuggle a scheme past it.
  • The escape-first order is unchanged and is the whole security model: author
    text is HTML-escaped before any tag is introduced, so no cell, label or alt
    can emit a live element. URLs are parked in placeholders across the emphasis
    pass, so an asterisk or `~~` in a query string can't be rewritten into a tag
    mid-attribute; quotes in a URL or alt are entity-encoded.
  • Manifest `render.filmstrip: "left" | "bottom"` (default `"left"`) - which
    edge a `paged` tool's slide-sorter rail runs along. `"bottom"` is the
    deck-strip shape, for tools whose pages are wide and few (cards, slides),
    where a left rail eats the width the page needs.

Reference tool: community/battlecards 1.1.0 (markdown cells + bottom filmstrip).
Existing `{{markdown}}` callers are unaffected unless their copy already contains
`[…](…)`, which now renders as the link it reads as.

No v1 bridge method changed.

## 1.82.0 - paginate context: cell addresses and by-name column lookup

Additive: two extensions to the `render.paginate` page context, both in service
of on-canvas table editing (a shell affordance - the engine only supplies the
addressing a template needs to opt in).

  • `page.cells` / `page.fields` entries gain `col` - the cell's ORIGINAL column
    index. A template that renders only some columns (or reorders them) can still
    address each cell against the source table, e.g. a `data-cell="{{page.index}}:
    {{col}}"` marker the web shell's canvas cell editor binds to.
  • `page.byColumn` - trimmed, lower-cased column name → the row's cell value,
    for by-name lookup with the built-in `lookup` helper:
    `{{lookup page.byColumn "icon"}}`. First matching column wins. The map is
    null-prototype so a user column named "constructor"/"__proto__" can't shadow
    an inherited key (see the enum-whitelist rule in the security notes).

No bridge method changes; templates that ignore the new fields render unchanged.

## 1.81.0 - a tool can carry its own walkthrough

Additive: manifest `guide` - a short, translatable "you have a render, now what?"
walkthrough, declared as tool data like everything else about a tool.

  • Shape: `{ title?, tracks: [{ id, label, steps: [string], note? }] }`. One
    track per route the user might take (on a computer vs on a phone); a single
    track is a plain step list, several render as tabs. Steps are plain text with
    `**bold**` as the only markup, for naming the control a step points at.
  • For the last mile a canvas cannot teach: an email signature is finished the
    moment it is pasted into Gmail's settings, and nothing on the canvas says so.
    A handful of steps, not documentation - link to the docs from a step when the
    long version is what's wanted.
  • Translatable through the tool's existing `i18n/<lang>.json` sidecar:
    `guide.title`, `guide.tracks.<id>.label` / `.note` / `.steps.<index>`, applied
    by `applyManifestI18n` alongside every other user-facing manifest string. A
    step index past the end of the track is ignored (a translator cannot add
    steps the manifest does not have) and `scripts/validate-catalog.ts` reports
    it as an authoring error rather than letting it silently vanish.
  • Purely declarative - the engine only carries and translates it. Rendering is
    the shell's: the web shell shows a help button beside the tool title and
    opens the dialog once per device on a first visit
    (`shells/web/src/components/tool-guide.ts`). A shell that ignores `guide`
    behaves exactly as before, and a tool without one is untouched.

Reference tool: brands/suse/tools/email-signature 1.7.0 (copy as HTML → Gmail
signature settings, with a phone track).

No v1 bridge method changed.

## 1.83.0 - design import: per-frame scenes

Additive: `figmaNodesToScenes` (+ the `DesignFrameScene` type) in design-map -
the per-frame counterpart to `figmaNodesToNodes`. Instead of merging the first
page into one node list, every top-level frame/section on every real page comes
back as its own `{ name, width, height, nodes }` scene, nodes shifted to the
frame's origin and sized to the frame's crop (overflowing content stays put and
crops at render, matching Figma). Loose top-level shapes collect into one extra
scene per page. Node production is identical to the single-page walk, so media
placeholders (`_imageHash`, `_vectorPath`) resolve through the same shell code.

In service of the sequence editor's scene-mode import (web shell): a dropped
Figma/Penpot/PDF file's frames become timed clips on the timeline
(`canvas.import.mode: 'scenes'` - see free-canvas importAsScenes and
design-import parseDesignScenes; the Penpot binfile board split is a shell walk
over per-shape JSON, so it needed no engine change).

No v1 bridge method changed.

## 1.84.0 - scene import plays decks in reading order

Additive: `readingOrder` in design-map - order frames the way a person reads a
storyboard (rows top-to-bottom, then left-to-right, rows clustered on centre-y
with half-median-height tolerance). `figmaNodesToScenes` now applies it per page
and only emits a loose-shapes scene on a frame-less page. Ground-truthed against
a real 31-slide Penpot keynote (its PDF export): canvas child order is
Z/creation order, which played the deck backwards and surfaced component-master
boards and scratch content as scenes. The Penpot side of the same fixes
(skip `componentRoot`+`mainInstance` masters, skip `hidden` subtrees, top-level
`hideInViewer` boards excluded as scenes but nested ones still painted) lives in
the shell walk (design-import.ts).

Also additive on the bridge: two optional `ComposeSpec` fields for that bulk bake
path - `transient` (skip the host's render cache in both directions; the CALLER
then owns the returned url and must release it) and `settleMs` (advisory
post-mount settle override, only safe when the child mounts no image/lottie/video).
Both absent → byte-identical behaviour, so no v1 method changed.

Also additive in design-map, the same keynote's biggest fidelity gap (2,290
`path` shapes imported as their selrect rectangles): `penpotShapeToNode` now
routes `path`/`bool` content through the Figma `_vectorPath` markers -
`_vectorSize` carries the PAGE-SPACE origin (Penpot path coords are absolute
page coords, unlike Figma's shape-local vectors), plus `_vectorGradient` (the
raw `fillColorGradient`, baked as a native SVG def, never the grad-spec route)
and a stroke marker with opacity. New pure exports: `penpotPathContentToD`
(d-string passthrough + segment-object conversion), `penpotGradientSvgDef`, and
`penpotGroupToSvg` - flatten an all-vector group subtree (paths/bools,
solid/gradient circles/rects, nested groups, `maskedGroup` via `<clipPath>`)
into ONE standalone SVG string in `shapes` z-order, so a 500-path illustration
imports as one image box instead of hundreds of colour blobs. Mixed subtrees
(text, image fills, shadows) refuse and fall through to the per-shape import.

## 1.85.0 - PDF redaction + fresh-manifest signing

Additive, two optional bridge surfaces for the Redact utility:

`host.pdf.redact(bytes, { bars, dpi?, grayscale? })` - rasterise-and-rebuild
redaction. Every page is rendered to an image, each bar (PDF points, y from the
TOP of the page, 1-based page index) is burned in as a fully opaque fill, and a
brand-new pdf-lib document is constructed whose pages contain only those images
at the original MediaBox sizes - no text layer, fonts, annotations,
attachments, layers, scripts or metadata survive, because nothing is carried
over. Optional per-method like compress: it needs a real canvas, so the web
shell provides it and the node CLI does not - tools feature-detect
`host.pdf?.redact`.

`host.pdf.pages(bytes, { maxPages? })` - each page rendered to a
self-contained SVG document (text outlined to paths, fonts embedded as a
safety net, viewBox in PDF points with the origin at the TOP-LEFT), the live
preview an interactive tool draws on. The viewBox space is exactly the space
PdfRedactBar lives in, so an overlay converts client rects to bars with one
scale factor and no DPI. At most `maxPages` pages return (default 40,
`truncated` flags the rest), and a page that fails to render is skipped, not
thrown. No canvas needed, but it reaches the web shell's own page interpreter,
so like redact it is optional per method - feature-detect `host.pdf?.pages`;
the node CLI omits it.

`host.c2pa.sign(bytes, format, { description? })` - embed a FRESH signed C2PA
manifest with NO ingredients and no ingredient thumbnails, for the opt-in
re-sign of a redacted derivative (carrying the source manifest forward would
re-embed a thumbnail of the un-redacted original). Reuses the web shell's
existing manifest build + signing path (enrolled identity when valid, else the
ephemeral on-device key). Throws on an unstampable format or signing failure.

Both absent → byte-identical behaviour; no v1 method changed.

Pure additions since, no version bump (the `HostV1` contract is untouched, so there
is no minor to name): `scanPenpotUsage` in `src/brand-import.ts` (+ the
`PenpotUsage`/`PenpotUsageColor`/`PenpotUsageGradient` types, barrel-exported) - a
usage census for token-LESS Penpot projects, the dual of `extractPenpotProject`'s
dead end. It tallies every paint source per colour (fills, strokes, text-run leaf
fills, gradient stops from both fill and stroke gradients), dedupes gradients by
type + stop signature with a modal aspect-ignorant angle (raw endpoint fractions,
ties toward the smaller angle), and aggregates `collectPenpotFontUsage` across text
shapes with `fontId` verbatim, so a shell can propose brand roles from what a
designer actually used. Container walking only - no colour theory in the engine.

Pure additions since, no version bump (no HostV1 change): `collectPenpotExportMarks`
in `src/design-map.ts` (+ the `PenpotExportEntry`/`PenpotExportMark` types,
barrel-exported) - collects a Penpot page's export-marked shapes in paint order,
normalizes each `exports` entry (explicit png/jpeg/svg type comparisons, scale
clamped 0.1..8, suffix stringified) and dedupes identical entries, pruning hidden
subtrees and component-master subtrees (a mark on a master OR any descendant is a
definition, not content). The shell decides how each entry becomes a stored asset.

Pure additions/fixes since, no version bump (no HostV1 change): Penpot per-corner
radii + flip fidelity in `src/design-map.ts`. New pure helpers
`penpotTransformBaked`, `pathDBounds`, `mirrorPenpotGradient` and
`penpotRoundedRectD` (a thin adapter over css-box's `cornerRadii` +
`roundedRectPath`, so the CSS section 5.5 overlap clamp stays shared with the export
walker). Fixes: a path whose `transform` bakes rotation/flip into its page-space
`content` now maps to the content bbox with rot 0 instead of double-transforming
on selrect + rot; flipped shapes mirror their gradient endpoints (box `grad`,
group-bake defs) since consumers emit unflipped geometry; unequal per-corner rect
radii (r1–r4) route through the vector bake as a four-corner rounded-rect path
(flip-permuted), while equal corners keep the byte-identical `rounded`/`<rect rx>`
paths; image fills on flipped shapes carry a transient `_fillFlip` marker the web
shell's media loader bakes into the stored pixels.

Pure additions since, no version bump (no HostV1 method change): `PdfPagesResult`
gains an optional `failed?: number[]` - the 1-based pages within the cap whose
render failed, so a host.pdf.pages caller can name the missing previews instead
of letting a skipped page pass silently. Absent when every requested page
rendered; existing callers are unaffected.

## 1.86.0 - deep pixels: the float foundation

Additive, engine-only (no HostV1 method added or changed - the minor names the
pixel-pipeline foundation the deep encoders and filter migration will build on;
plans/61-deeprichpixels.md Phase A):

`src/pixels.ts` - the `DeepFrame` buffer (`Float32Array` RGBA, LINEAR light,
un-premultiplied, UNBOUNDED - >1.0 headroom and <0 out-of-gamut excursions are
legal) whose `PixelSpace` travels with the data, babl-style, so downstream
operations never silently assume sRGB. Plus every converter between it and the
byte world: u8-sRGB decode/encode (IEC 61966-2.1, the encode being the ONE
display-referred clamp boundary), u16 linear interchange, IEEE 754-2008 binary16
pack/unpack (ties-to-even in a single rounding step, `Float16Array` fast path
when the platform has it), `convertSpace` hubbed through XYZ-D65 with CSS Color 4
full-precision matrices (Bradford folded in for the D50 legs, CIELAB per CIE 15),
premultiply/unpremultiply at encode boundaries only, and zero-copy
`mapScanlines`. Barrel-exported, with `DeepFrame`/`PixelSpace` types.

`src/icc-pixels.ts` - parsed ICC profiles APPLIED to frames (the digiKam act):
`applyIccToFrame` (device ↔ PCS Lab per scanline), `convertViaIcc` (both legs
fused per row, no intermediate PCS frame), matrix/TRC + gray profiles evaluated
analytically, pure-LUT profiles pre-linked once into a tetrahedral device-link
lattice, and `iccResolvedIntent` implementing the ICC v4 clause-8
rendering-intent fallback. Never throws (null on malformed/unusable, matching
the reader); device-side outputs carry the `ICC_DEVICE_SPACE` sentinel so
colorimetric machinery fails loud instead of laundering device values - and
`toPcs` REQUIRES that sentinel on its input symmetrically (a linear-tagged
`DeepFrame` is refused, `iccFrameRefusal` names why), so a `fromU8Srgb` frame
can never be silently read as encoded device bytes.

`src/deflate.ts` - a pure raw-DEFLATE compressor (RFC 1951: 32 KB-window LZ77
with lazy matching, fixed Huffman, stored-block fallback so incompressible input
costs at most 5 bytes per block) plus `zlibCompress` (RFC 1950 wrapper) and
`adler32`. The half of zlib the tree lacked - inflate already ships (url-pack);
this is what the own-PNG-writer and OpenEXR phases need for IDAT/ZIP chunks.
Validated against node:zlib and DecompressionStream as independent oracles.

`src/hdr.ts` - the float view transform: `hdrViewTransform` returns a LINEAR
`rec2020-linear` DeepFrame (boost gain only - no PQ, no clip), the PQ encode
moved behind `pqEncodeFrame` → `PqImage` (`encoding: 'pq'`, deliberately NOT a
DeepFrame: PQ signal is not linear light) and `pqToU16` for 16-bit consumers.
The legacy `hdrBoostToPQ` 8-bit entry is kept byte-identical (sha256-pinned by
tests) so existing AVIF HDR output and its C2PA hashes cannot drift.

`src/tiff.ts` - `packTiff` gains `depth?: 8 | 16 | 'float32'`: BitsPerSample
16 with SampleFormat 1, or 32 with SampleFormat 3 (IEEE float, TIFF 6.0 section 19).
Default-8 output stays byte-identical (SampleFormat omitted = spec default);
the writer never converts depths - buffer element type must match, conversion
is pixels.ts's seam. Fixtures validated against libtiff + sips and pinned.

Ingest honesty landed shell-side in the same pass (web: `depthHint` beside
`profileHint` - a >8-bit upload now says so instead of being silently crushed),
but that is shell code, not engine surface.

No v1 bridge method changed.

## 1.87.0 - token-first brand ingest

(The `ENGINE_VERSION` bump to 1.87.0 belongs to the same change set as this
minor's design-map work; this section covers the brand-ingest modules only.)

`src/brand-import.ts` - new `scanPenpotAppliedTokens(entries)`: the third
walker over an unzipped `.penpot` archive, tallying every shape's
`appliedTokens` map (attribute name → declared token name) into fill, text,
stroke, type and geometry signals per token. It is what lets an import rank a
file's DECLARED tokens by how the designer actually used them, instead of
guessing brand roles from raw hexes. Attribute names are read in the camelCase,
kebab and `:key` spellings `scanPenpotUsage` already tolerates; token names
accumulate in a `Map` because they are file-controlled. Attributes the census
does not model are skipped rather than mis-filed, so a future Penpot attribute
can only under-count. Never throws; an archive with no applied tokens (every
file exported before the feature, including the UXDays keynote fixture) returns
`[]` and the caller falls back to the usage census exactly as before. The
manifest → page-path resolution both walkers need is now one shared helper, so
two censuses of the same archive cannot disagree about which shapes exist.

`src/tokens.ts` - `$metadata.activeThemes` is now honoured for SINGLE-axis
docs too, not only the multi-axis branch: a doc with several ungrouped themes
and no explicit `theme` resolves the theme the file says is active instead of
always taking the first. Grouped themes may be named bare or as `group/name`.
Docs without `activeThemes` are unaffected. Also new: `typographyFamilies`, a
pure reader for the font families in a typography composite - Penpot's encoder
writes plural keys (`fontFamilies`) and stores split families as arrays, while
Tokens Studio and hand-authored docs use the singular string form. Families
only; sizes, weights and line heights carry units this has no business guessing.

No v1 bridge method changed.

`src/design-map.ts` - background blur import (Penpot 2.17, PR #10034). Penpot
moved background blur out of `blur` onto its own shape attribute,
`backgroundBlur: {id, type:'background-blur', value, hidden}`, a sibling of
`blur` that may coexist with it, and narrowed the `blur` enum to `layer-blur`.
New export `penpotBackgroundBlurPx(shape)` reads it - plus the LEGACY pre-2.17
`blur: {type:'background-blur'}` spelling, which no Penpot migration rewrites -
and converts the radius for CSS: Penpot's shipping Skia renderer uses
sigma = 0.57735 * value + 0.5 and CSS `backdrop-filter: blur(R)` is sigma R/2,
so R = 1.1547 * value + 1. That constant is an approximation, pinned by a test
so a fixture comparison moves it deliberately. The value lands on the new
`bgBlur` box field, on plain boxes and image-fill boxes only: Penpot masks a
text shape's background blur to the glyphs, and baked vector art would get a
rectangular frost behind an arbitrary outline, so both drop it and the shell
warns once per import. `penpotGroupToSvg` now refuses to flatten a subtree
carrying a visible background blur (a standalone SVG has no primitive that can
read a backdrop) so the shapes fall to the per-shape import instead. `blur`
itself is unchanged, and a background blur never reaches it.

---

## 1.88.0 - depth follows provenance: the `depth` param and our own PNG writer

Also in 1.88.0, pure additions with no bridge surface (Penpot design-system
import, plans/46-penpot-design-system.md):

`src/design-components.ts` (new) - `collectPenpotComponents` enumerates a
Penpot file's component definitions, grouping a variant set into ONE logical
component (Penpot writes one record per variant, sharing `variantId`; the
container id is the logical identity) and censusing instances that point at
external shared libraries by `componentFile`, which is the only honest test:
in a real deck three foreign component ids also exist locally, because the
library was duplicated from that file. `penpotComponentSlots` infers the
editable slots of a master subtree - text shapes and image fills, labelled by
the author's own shape names. Pure: parsed JSON in, data out.

`src/design-map.ts` - `penpotFlowOrder` orders boards by a file's prototype
flow (navigate edges from the page's declared `startingFrame`, triggers on
nested shapes resolved to their board, cycles terminated, first authored
branch taken, orphans appended) with the caller's reading order as the
fallback; `penpotAnimationToTransition` maps Penpot's animation types onto the
scene enter vocabulary (dissolve → fade with its authored duration, slide/push
→ directional slides). A file with no interactions produces no flow and no
transitions, so its scenes are unchanged.

Both are observed-from-fixture, not inferred: tests/fixtures/penpot-kitchen-sink.penpot
is a real 2.17.1-RC4 export authored for this purpose. It corrected two guesses
already - the action type is `navigate`, not `navigate-to`, and the flow's
start lives on the page record rather than a shape.

The first slice of plans/61-deeprichpixels.md Phase B, plus the URL-mode plumbing
its section 10 calls for. Additive: one optional FIELD on `ExportOpts`, no HostV1
method added or changed, so every existing shell behaves exactly as before.

`src/url-mode.ts` - new reserved param `depth` (`8 | 16 | float | auto`,
default `auto`), beside `hdr`/`dpi`/`unit`. `parseDepth()` is total over
untrusted input: accepted spellings are case- and whitespace-insensitive and
everything else (absent, empty, `32`, `deep`, `constructor`) degrades quietly
to `'auto'`. The whitelist is a `Map`, not an object literal, because it is
indexed by URL text - a plain object answers truthily for `constructor` and
`__proto__`. Web (`?depth=16`), CLI (`--depth=16`) and MCP inherit it from this
one change; the plumbing IS the surface.

`ExportOpts.depth` (packages/core/src/host-v1.ts) - the request as it reaches an
export bridge. A request, never a promise: consumers apply the governing rule,
**depth follows provenance** - emit deep bits only where the pipeline produced
them. A 16-bit container over an 8-bit render is padding, and shipping it is the
export-side twin of the silent-ingest lie Phase A fixed.

`src/png.ts` - new: `packPng`, the engine's own PNG encoder. 8-bit and 16-bit
truecolour (RGB/RGBA), IHDR/cICP/pHYs/iTXt/IDAT/IEND, adaptive row filtering
(libpng's MSAD heuristic), IDAT split into 1 MiB chunks. 16-bit samples are
big-endian per PNG spec section 7.1 - deliberately the opposite of `tiff.ts`'s
little-endian files, so the same `Uint16Array` lands as different bytes in each
writer. It NEVER converts depth: `depth: 16` demands a `Uint16Array` the caller
already produced at 16 bits, which is the provenance rule expressed as a type
error. `deflate.ts` still has no incremental surface, so a single-shot ceiling
(default 16 MiB of FILTERED bytes) either throws or, with `oversize: 'store'`,
writes spec-valid uncompressed zlib blocks in O(1) extra memory. mDCV and cLLI
are deliberately NOT emitted - nothing in the pipeline produces mastering-display
or content-light-level values yet, and inventing them would break the same rule.

First consumer (web shell, not engine): `?hdr=1&format=png` now runs
`fromU8Srgb → hdrViewTransform → pqEncodeFrame → pqToU16 → packPng(depth 16,
cICP 9/16/0/1)` instead of 8-bit `hdrBoostToPQ` + a chunk splice, closing the
plan's sharpest recorded defect (PQ quantised to 8 bits bands the shadows). No
new toggle - an invisible upgrade under the existing `hdr=`. `depth=8` is
ignored there with a logged note, because 8-bit PQ *is* the defect.

Also: catalog asset records gain an optional sniffed `depth` (bits per channel)
on each format entry - schema-side only, no engine code reads it yet.

## 1.89.0 - the gain-map JPEG: one file, two renditions

Phase B2 of plans/61-deeprichpixels.md (section 4.2, section 6 B2, section 9c). Three new engine
modules and one deliberate behaviour change; no HostV1 method was added or
changed, so no shell had to move. `?hdr=1&format=jpeg` now writes an ISO
21496-1 / Ultra HDR v1.1 gain-map JPEG instead of an 8-bit PQ-encoded,
Rec.2100-tagged one - the only HDR still-image output that renders as real HDR
in Chromium/Safari/Android and degrades to an ordinary SDR JPEG everywhere
else. The legacy PQ path remains, reached by `depth=8` or by any failure in the
new one.

`src/gainmap.ts` (new) - the container-agnostic gain-map maths.
`computeGainMap(sdr, hdr, opts)` derives `log2(HDR/SDR)` per pixel from a pair
of `DeepFrame`s, quantises it into a single luminance channel against the
fitted `[min, max]` range, and returns the map plus the ISO/Adobe metadata that
describes it (gamma, SDR/HDR offsets, HDR capacity, base rendition); its
inverse `applyGainMap` and the display-side `gainMapWeight` (the headroom ramp a
viewer applies) are there so the round trip is testable rather than asserted.
Sources are cited per use site - ISO 21496-1:2025, the Adobe Gain Map
Specification v1.0, Google's Ultra HDR v1.1 pseudo-code, libultrahdr's
`gainmapmath.cpp`, BT.2020-2 luma coefficients. The map is emitted at full
resolution (Ultra HDR commonly ships 1/2 or 1/4 scale - a pure size
optimisation, and the honest place for it is resampling the linear log2 field
before quantisation, never the 8-bit map). One channel only: `meta.channels`
is `1`, so a 3-channel mode stays additive.

`src/jpeg-segments.ts` (new) - the shared JPEG marker-segment walker and
writer the tree had been re-implementing per feature (`c2pa-containers`'s
`placeJpeg`, `strip-metadata`'s `scanJpeg`, the shell's metadata splicers).
`scanJpegSegments` returns segments, SOS, EOI, trailer start and a `truncated`
flag; malformed input yields a short scan rather than a throw, and only a
missing SOI returns `null`. `insertJpegSegments` places new segments at a
documented rank so metadata order is a rule instead of an accident.

`src/gainmap-jpeg.ts` (new) - the container. `assembleGainMapJpeg(base, map,
meta)` glues an SDR base JPEG and a gain-map JPEG into one file: an MPF APP2
index (CIPA DC-007 - a big-endian TIFF stream whose MP Index IFD carries
MPFVersion/NumberOfImages/MPEntry, offsets measured from the MP Endian field),
the Google Container XMP on the primary, and BOTH of the metadata forms real
decoders read on the map - the `hdrgm` XMP packet and the ISO 21496-1 APP2 box.
`repairMpfOffsets(bytes)` re-derives the index after something is spliced into
the primary; the extended-XMP GUID chain is deliberately NOT implemented (this
path's packets are under 2 KB, and a silently truncated XMP packet fails
invisibly), so `buildXmpApp1` throws past 65503 bytes rather than guessing.

`src/c2pa-containers.ts` - `placeJpeg` now runs `repairMpfOffsets` over its
output. Splicing an APP11 JUMBF store into the primary grows it without growing
what MPF claims, which left a structurally invalid index (`MPEntry[0].size` no
longer covered the image it describes) and a gain map an aware decoder could
not locate. Stamping a gain-map JPEG is now lossless in both directions.
No-MPF files are byte-identical, so every shipped C2PA hash is unaffected.

`src/file-metadata.ts` - new exports `readMpfIndex` (a verified MPF read: a
second image is reported only when its declared range lies inside the buffer
AND begins with SOI) and `appendedIsExpected`, the single rule behind the
`sensitive` flag on appended data, plus the `JpegMpfIndex` type; all three are
re-exported from `index.ts` because shells already consume
`extractFileMetadata` from the barrel and need them to interpret its output.
The behaviour fix: a trailing payload the file's own container declares is
described (`HDR gain map (ISO 21496-1 / Ultra HDR)`, `second image (MPF
multi-picture)`) instead of being flagged as hidden appended data. Undeclared
trailers - including a real second JPEG with no index, or a zip appended behind
a genuine MPF segment - stay flagged exactly as before. `appendedIsExpected`
says the bytes are *explained*, not that they are harmless; /verify still
offers to view and extract every payload.

`src/strip-metadata.ts` - **behaviour change:** stripping a JPEG whose MPF
index declares extra images now truncates at the primary's own EOI, so the
clean copy is a single ordinary SDR image rather than a file whose remaining
bytes no index accounts for. Files with no MPF index are byte-for-byte
unaffected. The cut is taken from `trailerStart` - the primary's real EOI, not
an offset the file merely claims - so it can only ever land on a marker
boundary.

First consumer (web shell, not engine): `shells/web/src/bridge/export-gainmap-jpeg.ts`,
a DOM-free seam (pixels in, bytes out, the one DOM-bound step - JPEG encoding -
injected), wired into `renderRaster`'s JPEG branch. `imprint`/`durable` marks
are applied to the SDR pixels BEFORE the base is encoded, so the mark lives in
the delivered image and the gain map is computed from the marked pixels.
`hdrViewTransform` derives the HDR rendition FROM the SDR frame, so base and map
are pixel-aligned by construction - one rasterisation, and depth follows
provenance: the map comes from the float transform, never an upsampled 8-bit
intermediate.

## 1.90.0 - a redaction mark can carry a brand, and still cover everything

Additive, four optional fields on `PdfRedactOpts` (`host.pdf.redact`). No method
was added or changed, so every existing shell and tool is unaffected.

`color` - the bar fill as a 6-digit hex. Colour is security-neutral: any fully
opaque fill destroys the pixels beneath it equally, which is what lets a
redaction read as an accountable edit by a known entity rather than an anonymous
smear. Translucency is NOT neutral and is refused, as is anything unreadable -
the host falls back to its neutral near-black instead. That refusal is load
bearing rather than defensive: assigning an unreadable string to a canvas
`fillStyle` is a silent no-op, and the previous fill in the page rebuild is the
opaque white background, so an unvalidated colour would paint white-on-white
bars that redact nothing.

`radius` - corner radius in points. The painted shape is INFLATED by the radius
before its corners are rounded, so the requested rectangle stays entirely inside
the opaque region: each arc's centre lands exactly on a corner of the requested
rect, so no point of it can fall outside the shape. A corner whose sides had to
clamp to the page edge is painted square, because a clamp pulls the arc centre
inward and would cut back into the rect. `inflateForRadius` in the web shell's
`pdf-redact-core.ts` owns the maths and is asserted in node.

`label` / `labelColor` - a short attribution stamp painted ON TOP of the
finished bar (safe: the pixels beneath are already destroyed). The host paints
exactly the string it is given and never derives it from the document; bars with
no room for it are left unstamped.

Behaviour change in the same surface: the optional grayscale pass now runs
BEFORE the bars are burned rather than after. "Scanned page" mode exists to drop
the source's colour (the yellow channel colour lasers hide tracking dots in);
the bars are the caller's own mark, and draining them made the burned colour
disagree with the tool's preview.

## 1.91.0 - an ink that is not a colour

Additive, one optional field on `SpotColor` (`host.tokens` → `ColorSwatch.spot`)
plus the open `FinishKind` union it takes. No method was added or changed, and
absent means exactly what it meant before, so every existing brand and shell is
unaffected.

`finish` - what the press DOES with this ink, when the ink is not an ink at all:
a foil, an emboss or deboss, a spot varnish, a cutting or creasing rule. `name`
still says WHICH ('Gold', 'Silver', 'Die'); `finish` says what happens to it. The
distinction matters because a finish never contributes to the process build: it
is applied as its own plate, and must not be gamut-mapped or merged into CMYK
the way an ordinary spot's alternate space is.

The union is deliberately OPEN (`(string & {})`), because the contract's job is
to define how a finish is SPELLED, not to enumerate what any given press offers.
The offered set is brand data - a brand declares its own finishes on its own
swatches - so a house finish this file has never heard of is a normal case, not
an error. Consequently an unrecognised value must degrade rather than reject:
`readSpotColor` in `engine/src/tokens.ts` drops ONLY a malformed `finish` and
keeps the ink, where the guard it replaced would have failed the whole spot lock
closed and silently un-locked a Pantone because of a typo in a neighbouring
field. Any `switch` over a finish needs a `default:`.

The shell half is the brand editor's existing print-lock control, which gains a
third segment beside CMYK and Spot rather than a new tab, and writes the field
into the same `$extensions` object - so this needs no schema change anywhere.

## 1.92.0 - the formats a video person asks for

Additive, and entirely below the bridge: no HostV1 method was added or changed,
and nothing here is reachable from a tool. Two new engine writers plus the
compressor work that both of them (and the deep PNG path) needed.

`exr.ts` - a single-part scanline OpenEXR encoder: HALF (float16) or FLOAT,
NONE/ZIPS/ZIP compression, INCREASING_Y, channels written in the alphabetical
A/B/G/R order the format requires. It takes a `DeepFrame` and applies no
transfer curve, no tone map and no clamp, because scene-linear and
negative-tolerant is what EXR is FOR - this is the first container in the tree
that can hold a `DeepFrame` without losing either end of its range. The frame's
`space` becomes a `chromaticities` attribute whenever it is not Rec.709/D65 (an
EXR with no such attribute already MEANS Rec.709/D65, so omitting it there is
the honest encoding); `lab` and `xyz-d50` frames are refused rather than
reinterpreted, since EXR's R/G/B are RGB primaries by definition.

`radiance.ts` - a Radiance RGBE (`.hdr`) writer AND reader, new-style RLE plus
the old-style `(1,1,1,n)` shift chain on read. The reader exists so the writer
is testable against itself and so a future `.hdr` ingest has something to call.
Its module header derives, and its tests re-measure, the format's real accuracy:
one shared exponent means error is bounded at 1/256 of the pixel's BRIGHTEST
channel and effectively unbounded relative to a much darker one. That is why EXR
half is the interchange format and this is the convenience format.

`deflate.ts` - a slab-fed incremental deflater (`createDeflateStream` /
`createZlibStream`, create → push → finish, the shape `createStreamingMux`
already uses). `png.ts` streams through it above 4 MiB of filtered bytes, so the
16 MiB single-shot ceiling that made a 4K 16-bit PNG choose between a ~66 MB
stored IDAT and a refusal is gone at the engine level. Verified independently at
2560×1440 (28.1 MiB filtered): 12.19 MiB compressed against 28.13 MiB stored,
fixed-Huffman blocks rather than stored ones, decoding to identical pixels.

`exr.ts` and `radiance.ts` are not in the barrel, following the `gainmap.ts` /
`bytes.ts` precedent - they are engine-internal, consumed by deep-path import.
(`deflate.ts` itself IS barrel-exported; its new streaming API is not.) The
surfacing is CLI-first (plan section 10 item 4): `--export=exr` and `--export=hdr` in
`NODE_FORMATS`, refusing an 8-bit-only source rather than padding it.

## 1.93.0 - the check that says what it could not check

`src/preflight.ts`, plus the `Finding` contract in `@lolly-tools/core`
(`packages/core/src/preflight.ts`) and `src/cmyk-palette.ts` lifted out of the web
shell. No HostV1 method or field was added - a tool cannot see any of this, and
deliberately so: a tool must not be able to contribute a verdict about its own
export.

The split is `print-marks.ts`'s, for the same reason. The engine owns the RULES
and the vocabulary; each shell collects the FACTS from its own platform. So the
engine never touches a DOM, never learns a brand, and the web panel, the CLI's
`lolly preflight` and the batch pre-pass all reach the same verdict from the same
evaluator instead of three implementations drifting apart - which is what already
happened to export settings, where five readers ended up disagreeing.

The design decision worth recording is what happens when a check CANNOT run. A
preflight that stays quiet because it could not look is indistinguishable, to a
reader, from one that looked and found nothing - and that is the worst outcome
available, because it reads as a pass. So a gap is a first-class result: a finding
carrying `needs` (`not-set`, `needs-mount`, `needs-render`, `not-computable`) is
forced to info severity and forced to carry no count, in `add()` rather than at
forty call sites. "Lolly cannot measure ink coverage, and a guess would be worse
than nothing" is an answer. Silence is not.

The same rule governs bounds. A plate count derived from a brand's declared spots
is a ceiling - the artwork decides what actually separates, and that is only known
once the file is written - so it reports as *at most*, and stays a ceiling in every
surface it reaches. Nothing in this module converts a bound into a bare number.

It counts; it does not cost. There is no currency, no rate and no monetary field
anywhere in it, and none may be added: pricing arrives later, from a rate card the
user or their printer supplies, and an invented price is worse than no price.

Also in this minor: `SpotColor.finish` now reaches the export path. A finish ink
declared by a brand - a foil, an emboss, a spot varnish, a die - previously emitted
an ordinary `/Separation` whose tint transform ran to the swatch's colour build, so
a RIP that flattened it printed plausible metallic gold and nothing in the file said
otherwise. The alternate is now 100% K, which changes nothing for a RIP that honours
the plate and turns the flattened case into an unmistakable black mask a prepress
operator catches. Overprint is still not implemented, so the plate knocks out the
artwork beneath it; preflight says so rather than leaving it to be discovered.

## 1.94.0 - one answer to "is this signed?", and one to "trusted by whom?"

`src/provenance-defaults.ts` (`c2paDefaultOn`, `imprintDefaultOn`, `isImprintFormat`,
`IMPRINT_FORMATS`) plus an `includeVendored` option on `defaultTrustAnchors`. No HostV1
method or field was added - a tool can no more choose whether its own export is
credentialed than it can preflight itself.

Both are policy that was already being answered, just in more than one place. Whether an
export carries Content Credentials is declared by the tool manifest - `render.c2pa`,
documented in `schemas/tool.schema.json` as "Default TRUE", forced off for
`privacy:'on-device'` - and the web shell read that declaration while the CLI did not,
so the same tool produced a signed file in the app and a bare one from the terminal. The
rule now lives here and both shells call it (`shells/web/src/lib/c2pa-policy.ts` is a
delegating re-export). Same story for the format gate: `IMPRINT_FORMATS` is the web
shell's `isImprintFmt` list, moved where the terminal shells can reach it.

`defaultTrustAnchors({ includeVendored: false })` exists because "trust nothing except
what I pinned" is a legitimate question a verifier should be able to ask, and the answer
to it is an EMPTY anchor set, not a degenerate one. It pairs with the CLI's
`--no-default-anchors`.

The product decisions these enable are recorded in plans/73-cli-ga-contract.md section 12 (Andy,
2026-08-01): the terminal surfaces now pin the Lolly CA root by default, so "Verified"
means the same thing in a browser and in a terminal; and a CLI render carries the same
provenance marks an app export does, at the cost of byte-determinism, which
`--no-provenance` buys back.

1.95.0 - additive: the certificate read side becomes public API. `parseCertificate`
and `signedBy` (and the `ParsedCertificate` / `DName` / `CertSigAlg` types) are
re-exported from `src/index.ts`, alongside the `Signer` type as `C2paSigner`. Nothing
new is implemented - these have backed the trust-chain walk in `c2pa-verify.ts` since
1.11 - but a Node shell could not reach them, because the engine's package exports are
`.` and `./bridge/v1` only.

Why they are needed outside the engine: an ENROLLED SIGNING IDENTITY for the terminal
(`packages/node-shell/src/signing-identity.ts`). Handing `embedC2pa` a real key + x5chain
is the easy half; the half that has to be right is refusing a misconfigured one BEFORE it
writes a file nobody can verify - the key's public half must equal the leaf's
SubjectPublicKeyInfo, the certificate must be inside its validity window, and the chain
must actually link leaf → issuer. That is exactly `parseCertificate` + `signedBy`, and a
second implementation of certificate parsing living in a shell is precisely the drift
this engine exists to prevent.

## 1.95.0 - it multiplies your printer's rates; it never makes one up

`src/rate-card.ts` - `parseRateCard` and the cost arithmetic over preflight counts -
plus the money-object contract in `@lolly-tools/core` (`packages/core/src/money.ts`)
and the `'ratecard'` user-asset type. No HostV1 method or field was added: a tool
cannot cost its own export any more than it can preflight it.

The whole surface exists to hold one line that must never move. Lolly may multiply a
rate the USER attached - on a rate card their printer gave them - by a quantity Lolly
COUNTED, and must show every multiplication so the user can check it. It may never
originate, default, infer or round-up a price. A number Lolly invented and shown as
money is worse than showing none, for the same reason invented dot-gain was worse than
no simulation: it is trusted precisely because it looks measured.

So the rules are load-bearing, not decorative. There is no default currency anywhere -
the currency comes from the card, and a card without one prices nothing. A rate is stored
at full precision and only the finished subtotal is rounded to the currency's own
minor-unit resolution, so a sub-cent trade rate (routine - fractions of a cent per piece)
is not rounded to zero before it multiplies. A total exists ONLY when every counted line
is priced; one uncosted line and there is no scalar total at all, because a partial card
under-estimates by an unbounded amount and the missing line is often the largest. A count
that is a ceiling - the plate set is only known once the file is written - stays a ceiling
through the multiplication: the money reads "up to", never a bare figure. The minimum
charge is a visible adjustment row, never a silent floor, so the rows always sum to the
headline. And the serialized object a client might be mailed carries its caveats as
sibling fields - `kind:"estimate"`, `isQuote:false`, the disclaimer, whose rates and
whether they had lapsed - because a caveat that lives only in a UI string is lost the
moment the file travels. The field is `estimatedTotalFromSuppliedRates`, null unless
coverage is complete; there is no field named `total`.

The example card ships schema-INVALID on purpose (its rates are placeholder strings),
`parseRateCard` refuses it by digest, and a repo scan forbids a numeric rate in any
shipped `.json`, so a plausible-looking rate can never be copied into working money
wearing the user's own card. Also in this minor: the 1.73 `AssetQuery.type` drift - it
never gained `'profile'` - is fixed, and the asset-type guard now watches all four copies
(both JSON schemas, `AssetQuery`, and `asset-kinds`' sets) instead of only the two
schemas, which is how `'ratecard'` could be added without repeating the rot.

## 1.96.0 - a tool can speak, and the same clip captions itself

Additive: `host.speech`, on-device text-to-speech (Kokoro). Text in, mono Float32
PCM out at 24kHz, plus per-word timings - the dual of 1.71's `host.audio`: where
`analyse` turns a finished clip into numbers a tool can draw, `synthesize` turns
a tool's own text into a clip, and the result feeds straight back into
`audio.analyse` so a voiceover can drive the same reactive visuals as any other
track. Optional/additive, feature-detected NOT capability-gated - a tool checks
`host.speech` and hides its voiceover affordance where it is absent; the headless
CLI omits it for now. The model weights are a one-time download the user consents
to (`modelBytes` sizes the ask, `cached` answers without fetching); synthesis
runs locally and the text is never uploaded.

The word timings exist for captions, so the engine grows the module that consumes
them: `src/captions.ts` - `groupWordsToCues` (greedy grouping on sentence
punctuation, character/duration ceilings and spoken pauses), `cuesToVtt` /
`cuesToSrt` (dot- vs comma-millisecond timestamps), and `cueAt` (binary search
for a draw loop). Pure maths on the `analysePcm` pattern: the shell owns the
model, the engine owns the grouping, so the browser and a headless export break
caption lines at the same words. A result may be sentence-granular or carry no
alignment at all - `granularity` says which, and a captioning tool reads it
rather than guessing. No v1 method changed.

## 1.97.0 - Lolly leaves a door open; everyone else brings their own furniture

`packages/core/src/extension-v1.ts` - the chrome EXTENSION contract, the `host-v1`
analog for the shell instead of the tool canvas. It is Lolly's founding thesis turned
on its governance and chrome surfaces: tools are data hydrated into the canvas at
runtime through community and brand channels; extensions are components hydrated into
named chrome SLOTS at runtime through their own channels. Same idea, different surface.
No HostV1 method or field was added - a tool cannot fill a chrome slot any more than it
can grant itself a capability. The contract carries its own `EXTENSION_CONTRACT_VERSION`
and is additive like HostV1: slots and fields are added in minors, never removed.

Core defines the doors and nothing else. `SLOT_REGISTRY` is a plain, enumerable data
constant - the chrome analog of the tool catalog index - so a control plane or a
community author, each in a separate repo, can discover what doors exist to fill and
compile against the spec without depending on the engine or the web shell. A slot has a
`SlotHost` (what a component receives: the element it owns, a scoped typed context, `t`
and `announce`, and which channel supplied it) and an `Extension` (what a component
provides: an id, its slot, an optional contract-version floor checked at register time,
and a mount lifecycle returning a disposer). The host surface is deliberately minimal
and generic over the mount target, so a non-DOM shell could reuse the mechanism and so
the base never grows per feature - slot-specific capability rides in the typed context.

Three supply channels share one contract: `control-plane` (governed enterprise
extensions), `community` (an OSS opt-in a self-hoster deploys at their own choice), and
`local` (a deliberate power-user opt-in). The channel is carried for governance and an
honest provenance chip, and it is NEVER a security boundary: a hydrated component runs
in the shell realm exactly like a tool hook, which is not a sandbox. Control-plane
furniture is org-trusted; community furniture is opt-in-at-the-deployer's-risk; Worker
isolation is the same future hardening tools already await. Core states this plainly and
claims no isolation it does not provide.

Dormant by construction: an empty door renders nothing, importing the registry pulls in
no furniture and no DOM, and a shell with zero extensions registered is byte-identical to
before. The first door is `cost-authoring`. The rate-card AUTHORING UI - org and deployer
config, not core-individual config, and already unwired in core - moves behind it, so the
individual is never expected to author a supplier's price list. What stays in core is the
honest, universal part: the preflight counts, the pure cost calculator, and card
CONSUMPTION, so a card supplied by the CLI or a control-plane catalog asset still parses,
stores and prices with no authoring UI present.

## 1.98.0 - the synthesis text maths moves into the engine

`src/speech-text.ts` - the pure half of Kokoro TTS (formerly
`shells/web/src/lib/speech-kokoro.ts`), moved under the inclusive-audio
roadmap's one-synthesis-layer rule: normalizeText and the phoneme pipeline
port, splitSentences/splitWords/chunkByPhonemeLength, phonemeTokenSpans,
wordTimingsFromDurations, concatClips, and the voice/model constants. All
plain math and string work with the model, tokenizer and phonemizer injected
around it - the analysePcm split - so the web worker and Node scripts
(scripts/build-docs-audio.ts renders the /info narration on it) speak the same
words the same way. The web-shell module stays as a thin re-export, so no
import site moved. New pure exports on the barrel; no HostV1 method added or
changed.

## 1.99.0 - the speech contract learns to listen

Additive: transcription on the optional `host.speech` (tts-stt-programme section 8).
`SpeechAPI` gains `transcribeAvailable()` (sync feature-detect, the mirror of
`isAvailable`), `transcribeCached()`, `transcribeModelBytes()` and
`transcribe(src, opts)` - on-device Whisper over the existing `AudioSource`
type from host.audio, returning a `SpeechTranscript` (text + the same
`SpeechWordTiming[]` shape synthesis emits, so caption plumbing reads either).
Feature-detected, not capability-gated: audio never leaves the device, and the
first use downloads the STT model once, gated by its own consent separate from
the TTS download. The CLI omits transcription for now. Contract only in this
minor - no shell implements it yet. No v1 method changed.

Also in this minor (additive, synthetic-audio provenance - the EU AI Act
Article 50 item in plans/41-tts-stt-programme.md section 2): `GENERATED_SOURCE_TYPE`
(IPTC trainedAlgorithmicMedia) joins the exported source-type constants beside
digitalCreation/digitalCapture/screenCapture, so a shell stamping a generated
clip's credential names the AI origin from one shared constant; the read side
now surfaces each recorded action's raw `parameters` (on `C2paHistoryStep` and
the claim's action list) so a reader can recover the machine-readable context a
writer stored on a step - e.g. the exact script, voice and model a TTS clip was
synthesized from; a preserved audio ingredient's `dc:format` resolves for
wav/mp3; and mp3 joins `C2PA_FORMATS` - the C2PA MPEG-1/2 audio binding, the
manifest store as a GEOB frame in the leading ID3v2 tag (existing frames kept,
re-stamp replaces, the whole tag excluded from the hard binding), with sniff +
extraction so verify reads it back. No signature changed and existing manifests
hash identically.

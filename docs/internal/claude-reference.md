# Engineering reference notes

Detailed technical notes moved out of root `CLAUDE.md` so the always-loaded agent guide stays under 20 KB. Rules, commands, and invariants remain in `CLAUDE.md`; this file holds the deeper feature mechanics, historical context, and authoring traps.

For published reader guides, check:

- `engine/lottie.md` (Lottie clips, internal editing, and structural `.lottie` export)
- `engine/emoji.md` (Unicode 17 emoji packs, deterministic treatment core, rendered pass, and rights census)
- `docs/creative-rights.md` (creative rights, licence profiles, `AttributionPlanV1`, and owner-published marks)
- `engine/README.md` and `shells/web/src/README.md` (generated module and large-file maps)

## Folded repository history (2026-09-11)

Content is mounted as packs inside this repository instead of separate repositories: `community/` (brand-agnostic tools) and `brands/lolly-start/` (blank starter brand) are plain directories here alongside `docs/`, `services/mcp`, `services/ca`, and every `shells/*`. Only `brands/suse/` remains a private submodule (`suse-lolly`, `update = none` in `.gitmodules`), so public clones and CI never fetch the submodule and fall back to `lolly-start`.

The ten folded repositories (`lolly-tools`, `lolly-docs`, `lolly-web`, `lolly-cli`, `lolly-tui`, `lolly-mcp-server`, `lolly-ca`, `lolly-desktop`, `lolly-mobile`, `lolly-chrome-extension`) are archived on GitHub with a redirect notice; their history came across with `git subtree add` and is browseable via `git log --follow`. The retired `lolly-suse-tools` and `lolly-suse-catalog` repositories were archived separately (2026-08-22); `lolly-suse-catalog` was also made private to remove the PremiumBeat music from the public internet ahead of the 2026-08-29 deadline.

## Capability bridge details

The canonical `HostV1` definition lives in `packages/core/src/host-v1.ts`; `engine/src/bridge/host-v1.ts` is a type re-export. `ENGINE_VERSION` is defined in `engine/src/version.ts` and tracked in `engine/CHANGELOG.md`.

- `text`: text-to-path via HarfBuzz WASM. v1.29 added `variations` (variable-font weights) and `fallbackFonts` (disjoint webfont subsets); `notdef` reports uncovered glyphs so callers can keep a `<text>` fallback; v1.30 added `axisDefaults` so jsPDF-embed callers know the default variable-font weight.
- `compose`: nested tool renders. `render()` serves authored `composes`; `renderUrl()` (v1.3) renders pasted Lolly tool links as images (the asset id is the canonical embed URL, re-rendered on load; see `engine/src/tool-url.ts`).
- `audio` (v1.71): analyses a finished clip into a per-frame reactivity track (RMS, bass/mid/treble split, log-spaced spectrum, onset flux, tempo/beats, opt-in raw time-domain windows). The shell owns decoding; `analysePcm` in the engine owns the maths so web and CLI produce identical numbers. `bpm` is `null` when there is no rhythm; never substitute 120.
- `media` (v1.4): live camera frame source producing DOM-free RGBA frames for `onFrame` (e.g. `filter-*` "Go live" mode). Progressive enhancement, not gated by the `camera` capability flag; runtime owns the loop via `startLive()`/`stopLive()`.
- `recorder` (v1.17): mic/AV capture plus a DOM-free audio-level meter for `onLevel`, gated by `microphone`/`camera` capabilities.
- `export`: `render()` (rasterise DOM node), `download()`, and `file()` (v1.1 on-device file-in to bytes-out transform path that never watermarks or embeds provenance).
- `localStorage`: forbidden for tool state (always use `host.state`). The web shell uses `localStorage` only for chrome preferences, FOUC mirrors, dismissed-tip flags, feature flags, and catalog ETag caches across prefixes `lolly-`, `lolly.`, and `lolly:`.

## Runtime hooks and worker isolation

Async hook results are time-boxed by `HOOK_BUDGET_MS` in `engine/src/runtime.ts` (exported mutable for tests): `onInit` 5s, `onInput` 2s, `beforeExport`/`afterExport` 5s, `exportFile` 10s, `exportStill` 10s. A timeout abandons the wait and applies no patch immediately, though the hook keeps running; as of v1.146 a raced-out `onInit`/`onInput` still applies late if no newer `onInit`/`onInput` run started since (export hooks never late-apply). Synchronous runaway code cannot be preempted in-realm, so overruns only log a warning. `onInit`/`onInput` errors are logged; `beforeExport`/`exportFile` errors (including timeouts) fail the export visibly; `afterExport` runs in `finally` and is caught and logged so render errors are never masked. `onFrame` and `onLevel` are not time-boxed; overlapping frames drop to self-throttle.

Worker isolation runs in the web Worker executor (`shells/web/src/bridge/hook-worker.ts`) and the Node `worker_threads` executor (`packages/node-shell/src/hook-worker.ts`, enabled with `LOLLY_HOOK_WORKER=1` on CLI), sharing `engine/src/hook-worker-core.ts` (co-located color/geom/tokens; remaining APIs proxied over RPC; sync feature-detects seeded). Tools opt in via manifest `isolate: true`, set by `scripts/tool-isolation.ts` from evidence (no realm-bound globals plus byte-identical `lolly smoke` render in-realm vs worker, via `--verify --write` or `--write --from=<realmDir>,<workerDir>`), with in-realm fallback if a Worker cannot start. Sideloaded and remote tools always get the strict, fail-closed executor.

## Web shell closure-split architecture (2026-09-09)

The largest web views used to be single large closures (`initFreeCanvas` was 15,600 lines with 474 nested functions). They are now an orchestrator file plus a directory of feature modules sharing one explicit context object:

- `views/free-canvas.ts` + `views/free-canvas/` (`fc: FcCtx`)
- `views/timeline-panel.ts` + `views/timeline-panel/` (`tp: TpCtx`)
- `views/assets.ts` + `views/assets/` (`cat: CatCtx`)
- `views/tool.ts` + `views/tool/` (`tview: ToolViewCtx`)
- `views/tool-actions.ts` + `views/tool-actions/` (`ta: ActionsCtx`)
- `lib/brand-editor.ts` + `lib/brand-editor/` (`bedit: BrandEditorCtx`)
- `views/profile.ts` + `views/profile/` (`pv: ProfileViewCtx`, PR #56)
- `views/start.ts` + `views/start/` (`start: StartCtx`, split 2026-09-14)

Conventions enforced by the generator:

- `<dir>/context.ts` declares every former closure variable as a property (let-like state reads/writes as `fc.x`; constants alias at entry via `const { cfg } = fc;`) plus one namespace per module (`fc.pen.enterPen()`), each an `<name>Ops(fc)` factory of bound wrappers. Cross-module calls and function-as-value references (event listeners) go through the namespace so no feature module imports another. The only allowed edges are module to context and module to `<dir>/shared.ts` (moved verbatim from the original closure).
- Every module function takes the context first: `export function commit(fc: FcCtx, boxes: Box[])`. Same-module calls are direct (`commit(fc, boxes)`); cross-module calls go through `fc.select.commit(boxes)`.
- Mount-time statement runs became `export function wireX(ctx)` blocks called in order from the orchestrator (e.g. `await tview.setup.templatePick();`).
- Reproduce or split the next maintainability hotspot with `scripts/split-closure.ts <plan.json> [--apply]` using plans in `scripts/data/closure-splits/`. The script is checker-resolved and refuses to run when the context name already exists inside the closure or a block name shadows an import.
- A module that is itself a closure splits again in place by setting `"outDir"` to the feature directory and `"prefix"` (e.g. `assets/details.ts` to `assets/details-{context,shared,panels,inline-modes,sheet}.ts`, context `dt`), receiving the parent context (`cat`) as a published parameter. Context creation is emitted after block removals so an opening block cannot swallow that declaration; optional parameter context fields are `T | undefined`.
- Tests that pin source text must concatenate `views/<name>.ts` with `views/<name>/*.ts` (see `tool-template-mount.test.ts`, `design-units-contract.test.ts`, `primitive-guards.test.ts`). Expect moved functions to read `x(fc, ...)` or `fc.<module>.x(...)`.

## Tauri typecheck details

Tauri `bridge-overrides/` are `.ts` and typechecked by `scripts/typecheck-tauri.ts` (`pnpm run typecheck:tauri`), not by a bare `tsc -p`, because they import `@tauri-apps/*` and the two Tauri shells are separate pnpm projects whose `node_modules` are absent after a root `pnpm install --frozen-lockfile`. On a plain clone the script skips with a logged reason; CI installs both shells `--omit=dev` and runs `--strict` so skips fail. Run locally after `pnpm -C shells/tauri-desktop install --frozen-lockfile --prod`. Shared logic (`shells/tauri-shared/bridge-overrides/state-fs.ts`) needs no Tauri packages (inverted via an `fs` adapter), has its own tsconfig, and returns the web bridge's `WebStateAPI` type directly to enforce API surface parity.

## Feature notes

### Lottie clips and structural export

See `engine/lottie.md`. Engine 1.212 reads bounded raw Lottie JSON and dotLottie v1/v2 packages; original uploads retain every animation while each Design box's append-only `animationId` chooses the instance. The shared `exportDesignLottie` compiler consumes `ExportOpts.sourceDocument`, a frozen authored snapshot, on web and CLI to produce one dotLottie v2 animation. Append-only `animationEdits` holds a bounded source-bound revision applied identically to preview and export via `lottie-edit.ts`. Unsupported features fail explicitly. Package credits are read back; signed C2PA is not claimed for `.lottie`.

### Emoji

See `engine/emoji.md` for full coverage, licences, notices, admission evidence, and known gaps. Seven shared `tier: on-demand` packs live in `community/emoji-packs/` (served from `/catalog/packs/emoji-packs/`): Twemoji Color 17.0.3 (CC BY 4.0), OpenMoji Color/Black 17.0.0 (CC BY-SA 4.0), Fluent Flat/High Contrast 2026.8.24 (MIT), Noto Color 2.51.0 (upstream 2.051, Apache 2.0), and Blobmoji Color 2023.6.25 (Apache 2.0). SDK bundle limit is 64 MiB; individual manifests remain capped at 32 MiB. Two Noto and four Blobmoji glyphs that crash pinned resvg stay withheld. Fluent Color is audited but unregistered because most artwork uses unsupported filters, masks, or blends.

Key rules:

- Treatment (`original`, `influence`, `snap`, `mono`, `duotone`) carries its own colour core with a pinned sRGB table and no `pow`/`cbrt`/`exp`/`log` (V8 and JavaScriptCore disagree on those). Skin tones, flags, and custom symbols keep their own colours by default.
- Do not fall back to system emoji fonts inside this feature, and do not treat a pack manifest as proof of rights (rights travel separately as a `SourceIngredient`).
- Chrome rendering its own emoji (sidebar table cell, picker cell, specimen) calls `runtime.applyEmojiToDom(node, { track: false, idScope })`: tracked passes represent the render itself and rewrite counts/redraw targets; separate `idScope` values prevent placement-id collisions across roots.
- Text inside an `<svg>` root (18 community tools listed in `engine/emoji.md`, pinned by `tests/emoji-dom.test.ts`) and native `<input>`/`<textarea>` keep operating-system glyphs. Paragraph layout is not built; `compileEmojiLine` is one LTR specimen and `host.text.layoutRuns` does not exist.
- Fixtures live in `tests/fixtures/emoji`, regenerated by `scripts/build-emoji-specimens.ts`, `scripts/import-emoji-pack.ts` (sparse clones under `dist/emoji-sources`), and `scripts/emoji-replay-linux.sh`.

### Creative rights and attribution

See `docs/creative-rights.md`. Four pure engine modules carry the rules: `engine/src/rights-profiles.ts` (`RIGHTS_RULES_VERSION` `rights-rules-2026-11-05.1`, alias table, minimal SPDX expression reader, eight reviewed profiles citing legal text sections, CC compatible-licences data), `rights-evaluate.ts` (deterministic `AttributionPlanV1`, stable codes in `packages/core/src/rights-v1.ts`), `rights-attribution.ts` (readable credits, `CREDITS.txt`/`credits.json`, `SourceIngredient`s, readback receipt), and `rights-report.ts` (Verify's three questions). Engine 1.197 passes `rights` to hosts and takes `onReceipt` back; session format moved to 4. NC and ND report `licence.unknown` without automatic pass or ban; decisions bind to a facts fingerprint.

Wording rules (enforced by review and tests):

- Never write "copyright verified", "legally safe", "fully cleared", "rights cleared", or "royalty-free therefore unrestricted".
- Never show a single green licence shield, and never treat a licence with conditions as an error state.
- Never claim credits are included before delivered-byte readback confirms inclusion (earlier state: `"Source credits will be included."`).

Behaviour rules:

- Owner-published marks (`owner-published-v1` in `engine/src/asset-rights.ts`): a row with a licence declaration, an `owner` party, and an asserted `own-work` grant holding terms travels as `"Owner-published, not an open licence"`, beside the terms. Blank/partial records stay held back; reviewed licences answer first; brand locks hold.
- `.lolly` packs hold back catalog bytes whose recorded licence is not yet interpreted (house `LicenseRef`, NC, ND) via `views/tool-lolly-vehicle.ts` `redistribution()`, unless `includeLicensed` is explicitly chosen.
- Bytes with nothing recorded at all (no licence, no rights record, no attribution naming a rights holder) travel with a warning (`unrecorded`, `lib/redistribution.ts` `packRights()`, `lib/unrecorded-notice.ts`, plus a `check:` line in `CREDITS.txt`). Unreadable records stay held back (`UNREADABLE_RECORD`). Brand pages and brand skill folders read `redistribution()` directly and still hold unknown cases back.
- Not on this path yet: catalog download, bulk ZIP, Send and Copy image routes, native IPTC/XMP per-source credit fields, and organisation policy composition.

### Font upload

Users add fonts in the web shell's brand editor Fonts tab (`shells/web/src/lib/brand-editor.ts`) by uploading TTF/OTF/WOFF files or picking a Google Font fetched once and kept on-device (`shells/web/src/lib/google-fonts.ts`). `shells/web/src/lib/font-utils.ts` validates faces and parses family/weight/style metadata; `shells/web/src/user-fonts.ts` stores them in IndexedDB. For vector export, `shells/web/src/bridge/font-registry.ts` resolves computed `font-family` stacks to fetchable files: brand catalog statics first, then user fonts (decompressing woff2 to sfnt on-device since HarfBuzz cannot read woff2), then shell-served platform faces (SUSE upright and italic, plus Outfit). It returns an ordered fallback chain for disjoint Google-font unicode subsets.

Tests: `tests/font-upload-edge-cases.test.ts` (real variable-font Outfit sfnt cases #7-#7d and #8-#8c, plus corrupt/synthetic buffers; other families, static instances, and WOFF containers remain synthetic-only), `shells/web/src/bridge/font-registry.test.ts`, and `shells/web/src/user-fonts.test.ts`.

### Smooth gradients

Smooth gradients use perceptual OKLab interpolation instead of linear-RGB blends. Math lives in `rampOklab` (`engine/src/color-tools.ts`, re-exported by `engine/src/index.ts`) and OKLCH conversions in `engine/src/brand-derive.ts`. Gradient token entries (`type: 'gradient'`) resolve through `engine/src/tokens.ts`; brand palette gradients are authored in `shells/web/src/lib/brand-editor.ts`. The Mesh Gradient tool (`community/gradient/`) is data-only: its `hooks.js` builds stacked `<radialGradient>`s over a base fill (no `<meshpatch>` exists in this codebase).

Tests: `tests/gradient-round-trip.test.ts`, `tests/color-ramp.test.ts`, and `tests/svg-colors.test.ts`.

### Docs screenshots are vector

Every `/info` screenshot is an SVG unless it physically cannot be. Recipes live inline in `docs/*.md` as `url-shot` links; `scripts/build-docs-shots.ts` captures them using `walker=1&format=svg` (the web shell's DOM-to-SVG walker, `renderSvgFromHtml`) first, not print and never raster.

The raster allowlist is `RASTER_ALLOWED` in `tests/docs-shots-vector.test.ts`, failing both ways: an unlisted `format=png` recipe, and a listed slug that is no longer raster. Never add a raster without a written reason, and remove entries once a shot goes vector.

Authoring a shot with app content (e.g. `design`): author state in the live app and lift the `?z=` token (`'1'` + base64url of raw-DEFLATEd query; round-trips via `zlib.inflateRawSync`/`deflateRawSync`). Never type text on the canvas while authoring because bare keystrokes are tool shortcuts (`V`, `P`, `N`, `Shift+H`/`Shift+V`, see `design-shortcuts.ts`); hand-edit the decoded query instead. Image boxes accept composed-tool embed URLs (`https://lolly.tools/tool/<id>.svg?...`) or bare catalog asset ids (`lolly/logo/primary`).

Three traps:

1. Captures pin the `lolly-demo` profile; SUSE tools and assets must never reach the public docs repo.
2. `[data-export-hide]` editor chrome (`.fc-toolbar-dock`, etc.) is detached from every walker render by design, so a shot showing that chrome must be `format=png` with a reasoned `RASTER_ALLOWED` entry (`design` is the precedent).
3. `dpi=192` halves the CSS viewport, so width must keep the viewport above the 640px breakpoint where free-canvas drops the toolbar dock (e.g. `1360x850@192` gives 680 CSS px).

Additional rules:

- Captures always frame the filmstrip, never Cover Flow (`captureNeutralPinned()` in `views/gallery.ts`), because Cover Flow's 3-D `rotateY` breaks `parseCssMatrix` and its rAF loop prevents settling.
- Vector baselines compare exactly, so `tolerance=` is inert (and warns). `lib/capture-neutral.ts` forces reduced motion, hydrates example strips up front, and `settleForCapture()` stamps `data-shots-settled` for `waitSelector=`.
- `cropSelector` frames the box (`min(element box, recipe frame)`), never walking the whole subtree.
- After any recipe edit, run `scripts/propagate-shot-recipes.ts` (syncs all 26 locale copies; `docs/build.ts` reads `format=` from each locale page), then `scripts/build-docs-shots.ts --only=<slug> --accept`.

### Text outline export

On vector export (SVG/PDF), the web shell converts HTML text runs to `<path>` outlines via `renderSvgFromHtml` (`shells/web/src/bridge/export-svg-walker.ts`; `export.ts` holds format renderers, `export-shared.ts` is the leaf both import), delegating inline HTML text to `bridge/export-text.ts`. Each line shapes via `host.text.toPath` (HarfBuzz WASM in `shells/web/src/bridge/text.ts`). Helpers live in `shells/web/src/bridge/text-svg.ts` (SUSE font-file resolution, baseline placement, font-feature/letter-spacing parsing) and `shells/web/src/bridge/font-registry.ts` (font file plus fallback chain). Unresolvable runs fall back to SVG `<text>`.

Right-to-left runs follow the browser (`runBidi` in `export-text.ts`; kept `<text>` sets `direction="rtl"` at the right edge; `toPath` itemises via `packages/node-shell/src/text-bidi.ts`). PDF has no fallback, so uncovered runs enter as pictures from the browser renderer (`export-pdf-text-picture.ts`), with scripts listed in the export notice; `canSetText` in `export-pdf-doc.ts` keeps those runs away from base-14 faces. Shaped scripts outline even with Convert paths off.

Tests: `shells/web/src/bridge/text-svg.test.ts`, `font-registry.test.ts`, `text-outline-golden.test.ts`, and `shells/web/src/bridge/export-text-emission.test.ts` (requires Playwright Chromium via `chromiumOrSkip`; a green run without Chromium skips by name rather than exercising the test).

### Accessibility preferences

Four opt-in prefs (`reduceMotion`, `highContrast`, `largeText`, `hidePreviews`) are set in `/profile` and stored canonically on `Profile.a11y` (`packages/core/src/host-v1.ts`). `localStorage` (`lolly-a11y`) is only the FOUC mirror read by the pre-paint script in `shells/web/index.html`. Live attributes on `<html>`: `data-a11y-motion="reduce"`, `data-a11y-contrast="high"`, `data-a11y-text="large"`, `data-a11y-previews="hidden"`.

- Canonical API: `shells/web/src/lib/a11y-prefs.ts` (`applyA11yPrefs`/`hydrateA11yPrefs`, `setA11yPref`, `prefersReducedMotion()` ORing OS query and app pref).
- `hidePreviews` (migrated from `lolly-hide-previews` at boot) collapses gallery/utilities cards and featured strip to icon + text (`styles/parts/gallery.css`; utility tiles keep their absolute cluster), while Projects/session thumbnails use `filter: saturate(.5) contrast(.5)` (`styles/parts/folders.css`).
- Blocks sit beside the OS preference they extend: `html[data-a11y-motion="reduce"]` in `styles/parts/base.css`; contrast overrides **unlayered** in `styles/tokens.css` (must out-specify runtime brand block at `(0,1,0)`); type scale in `styles/parts/a11y.css` (`a11y` layer, last).
- `largeText` uses pure CSS multiplier `:root { --a11y-fs: 1 }`, `html[data-a11y-text="large"] { --a11y-fs: 1.2 }`, scaling chrome font sizes and chrome icons (`lib/jelly.ts` shadow-DOM tokens included) via `calc(Npx * var(--a11y-fs))`. Leave `lib/icons.ts` inline `width`/`height` attributes and root `font-size` untouched so `rem`-based tools render identically.
- Never use CSS `zoom`: Chrome M128+ scales `getBoundingClientRect()` while inline `left:Npx` resolves in zoomed space, mispositioning popovers, float panels, and canvas handles.
- Prefs are chrome-only and never reach inside `.tool-canvas`/`#tool-content`/`#tool-canvas` or export stages.
- Tests: `shells/web/src/lib/a11y-prefs.test.ts` and `a11y-prefs-contract.test.ts`. Knowingly excluded: JS-painted canvas text (`lib/particles.ts`) and baked images (`thumb.png`, OG cards, preview SVGs, `docs/shots`). Real-browser checking of full-height (`vh`/`dvh`) sheets and fixed-height control clipping at 1.2 remains unverified.

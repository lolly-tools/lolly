# CLAUDE.md

Guidance for coding agents working in `lolly` (`AGENTS.md` symlinks to this file). Deep mechanics and feature notes live in [`docs/internal/claude-reference.md`](docs/internal/claude-reference.md); the root directory map lives in [`CONTRIBUTING.md`](CONTRIBUTING.md#5-where-does-this-code-live).

## What this is

Vocabulary first: `docs/glossary.md` (published at `/info/build/glossary.html`) defines engine, shell, bridge, tool, brand pack, content profile, view, catalog, session, utility, and collab with exact meanings.

Lolly is a constraint-first, template-driven platform for generating on-brand creative assets (PNG/SVG/PDF/video/etc.) from simple inputs. One platform-agnostic **engine** runs the same render path across multiple **shells** (web PWA, Tauri desktop/mobile, CLI, TUI). Tools are **data, not bundled code** (manifest + template + optional hooks) synced to clients so new tools ship without app updates.

## Commands

```bash
# Public clones need no submodule step. brands/suse/ is a private submodule
# (update = none). SUSE devs opt in:
git submodule update --init --checkout brands/suse

# Install the pinned package manager once (or use Corepack).
npm install --global pnpm@11.26.0
pnpm install

# Content profiles (profiles.json) resolve at runtime via
# packages/node-shell/src/content-roots.ts (LOLLY_PROFILE or --profile=<name>;
# public clones fall back to lolly-start). No tools/ or catalog/ view is written
# to disk. Optional `assets` entries mount additive shared roots (e.g.
# community/emoji-packs) served from /catalog/packs/<rootName>/.
pnpm run profile
pnpm run ingest:brand <src> --name <brand> [--register|--activate]

pnpm run dev:web              # Vite web shell + docs/build.ts --watch
pnpm run build:web            # builds /info first, then web shell production build
pnpm run build:info           # build docs/info once (shells/web/public/info/)

# Headless CLI (jsdom + same engine path as web)
pnpm run cli
pnpm run cli qr-code
pnpm run cli qr-code --url=https://suse.com --output=./qr.svg
pnpm run cli qr-code --url=https://suse.com --export=png > qr.png

# Catalog build & validation
pnpm run validate:catalog     # active profile only
pnpm run build:catalog        # active profile only
# After ANY community tool.json edit, use the :all forms (index.json is per brand):
pnpm run build:catalog:all
pnpm run validate:catalog:all
# Required after changing any design system token document:
pnpm run build:gallery-covers --profile=<name>   # or --all
```

### Tests, lint, typecheck, and wording gates

- **Tests:** `pnpm test` runs `tests/` plus co-located suites (`TEST_ROOTS` in `scripts/run-test-suite.ts`; see `tests/README.md`). For the root suite alone, always quote the glob: `node --test "tests/**/*.test.ts"` (bare `tests/` fails on current Node).
- **TypeScript:** `pnpm run typecheck` checks every TS project (Node runs `.ts` directly via native type-stripping; only tool `hooks.js`, vite configs, `shells/web/public/sw.js`, chrome-extension, generated `api/` bundles, and vendored `lib/*.min.js` stay `.js`). Tauri `bridge-overrides/` are checked by `pnpm run typecheck:tauri` (skips without Tauri `node_modules`; CI passes `--strict`; see `docs/internal/claude-reference.md`).
- **Lint:** Biome (`pnpm run lint` / `pnpm run lint:fix`). CI runs a ratcheting gate (`pnpm run lint:changed --all` against `security/lint-baseline.json`). Never make a touched file worse; do not chase the pre-existing backlog.
- **Wording gates (CI failures):** `check:code-comments`, `check:ui-copy`, and `tests/docs-vernacular.test.ts` match literal banned characters (em dash, section sign, hidden unicode) and phrases (`scripts/README.md`, "Vernacular gates"). Comment/UI gates ratchet via `scripts/vernacular-*-baseline.json`; docs gate hard-bans headings ending in "it" and ratchets sentences ending in "it". Reword in plain English; never widen the list.

## Branches and worktrees

Many agent runs share this checkout. Follow these rules strictly:

- One branch per PR, in its own worktree under `.worktrees/<name>` at the top of the main checkout: `git worktree add --no-track -b <branch> .worktrees/<name> origin/main`, then `git push -u origin <branch>` on first push. Never create worktrees under `/tmp`, `/private/tmp`, `$TMPDIR`, `plans/`, or another worktree. Run `git submodule update --init --checkout brands/suse` inside a worktree before SUSE catalog work such as `build:catalog:all`.
- Commit and push work to its branch before finishing unless told otherwise. Never park work uncommitted in the main checkout.
- The main checkout stays on `main`. If you find it on another branch or holding uncommitted files, report that; never switch, stash, reset, or restore that checkout.
- After a PR merges, review its branches and worktree for cleanup. Lock any worktree still referenced by deployment helpers, recovery evidence, or config (`git worktree lock <path>`). Delete a local branch only after checking its exact sha and confirming no worktree has it checked out.
- No `backup/*`, `scratch/*`, `deploy/*`, or `integrate/*` branches on the remote. Never merge a snapshot or backup branch into `main` wholesale. Keep superseded work as an `archive/*` tag.
- Before ending a long run, run `pnpm run branch:hygiene` (pass `.` and the `lolly-work` checkout path). Default mode reports only (`IN_MAIN`, `OPEN_PR`, `UNIQUE`). Use `--prune` only when cleanup was requested and coordinated: it only deletes remote branches that are ancestors of live `main` with no open PR/protection, only removes clean unlocked idle `IN_MAIN` worktrees with no active process or ignored files, never forces removal or deletes local branches, and logs each sha under `plans/worktree-notes/`.

## Architecture

### Three-layer separation

```
engine/     ← platform-agnostic core. No brand, DOM, storage, or network knowledge.
shells/     ← host implementations supplying the capability bridge.
community/  ← brand-agnostic tool definitions (manifest + template + hooks). Data, not code.
brands/     ← brand packs: suse/ (private submodule), lolly-demo/ (public demo), lolly-start/ (blank starter).
```

- `engine/` depends only on `handlebars`, `ajv`, `fflate`, and `@lolly-tools/core`. Never add SUSE-specific or DOM-specific logic to `engine/`.
- **Tools never import from `engine/`** and never touch the DOM, filesystem, or network directly; they call `host.*`.
- **Single repo, one private submodule:** `packages/node-shell/src/content-roots.ts` resolves tool, catalog, and shared asset root paths (`catalogFile('packs/<name>/<rel>')` -> `/catalog/packs/<name>/<rel>`) straight from `profiles.json`. Editing a SUSE tool takes one commit in `brands/suse` plus a pointer commit here. Folded-repo history lives in `docs/internal/claude-reference.md`.

### Capability bridge (`engine/src/bridge/host-v1.ts`)

Canonical contract lives in `packages/core/src/host-v1.ts` (`@lolly-tools/core`); `engine/src/bridge/host-v1.ts` is a type re-export. `ENGINE_VERSION` lives in `engine/src/version.ts` (tracked in `engine/CHANGELOG.md`), and `loadTool` enforces manifest `engineVersion` ranges.

Required APIs: `profile`, `assets`, `state`, `clipboard`, `export`, `log`. Optional additive APIs: `net`, `tokens`, `text`, `pdf`, `capture`, `compose`, `audio`, `media`, `recorder` (details in `docs/internal/claude-reference.md`).

Rules:
- Add methods only in minor versions; never remove or change signatures without a major bump.
- No platform-specific methods on the bridge; put host-specific abilities behind `capabilities` in `tool.json`.
- Tool storage always goes through `host.state` (IndexedDB, filesystem, or memory). Never use `localStorage` for tool state.

### Runtime lifecycle (`engine/src/runtime.ts`)

`createRuntime(tool, host, initialState)` runs load -> build input model -> resolve asset refs -> `onInit` -> hydrate template -> export.

- **Input model** (`engine/src/inputs.ts`) is the single source of truth; shells render it generically.
- **Hook patch semantics:** returned keys matching an input `id` update that input; other keys land in `extras`. Reserved key `inputNotices` (`{ [inputId]: { tone, text } | null }`) replaces the notice set when present (leaving it unchanged when absent); see `docs/tool-hooks.md`.
- **Hooks are not sandboxed** in-realm (`new Function('host', ...)` is closure injection only). Async hooks are time-boxed by `HOOK_BUDGET_MS`; worker isolation (`isolate: true`, set via `scripts/tool-isolation.ts`) runs via Web Worker / Node `worker_threads` sharing `engine/src/hook-worker-core.ts`, and sideloaded/remote tools always use the strict fail-closed executor. See `docs/internal/claude-reference.md`.
- **Experimental watermarks:** `export()` defaults to `watermark: opts.watermark ?? (isExperimental && !isOnDevice)`.

### Web shell views, templates, and URL mode

- **Closure-split views:** large views (`free-canvas`, `timeline-panel`, `assets`, `tool`, `tool-actions`, `brand-editor`, `profile`, `start`) are an orchestrator plus feature modules sharing `<dir>/context.ts` and `<dir>/shared.ts` with no cross-module imports. Use `scripts/split-closure.ts <plan.json> [--apply]`; source-pinning tests must concatenate `views/<name>.ts` with `views/<name>/*.ts`. Full rules in `docs/internal/claude-reference.md`.
- **Templates** (`engine/src/template.ts`): Handlebars (`{{x}}` escapes; `{{{x}}}` is raw, so hooks must escape output via the `_shared` `esc` helper). Helpers: `default`, `upper`, `lower`, `eq`, `markdown`, `asset`, `framing`, `media`, `icsStamp`, `rfcText`, `csvCell`, `arrow`.
- **URL mode** (`engine/src/url-mode.ts`): every input is expressible as URL params; the CLI is URL mode over argv. Reserved params live in `RESERVED` (asserted in `tests/engine.test.ts`). Physical units (`px`, `mm`, `cm`, `in`, `pt` + `dpi`) resolve through `engine/src/units.ts`.

## Tools: anatomy and invariants

Each tool directory holds required `tool.json` (validated against `schemas/tool.schema.json`) and `template.html`, plus optional `styles.css`, `hooks.js`, `intents.json`, `thumb.png`, and `assets/`.

- Input types: `text`, `longtext`, `number`, `boolean`, `color`, `select`, `asset`, `date`, `time`, `datetime-local`, `url`, `blocks`, `vector`, `table`, `file`. Inputs can set `bindToProfile`.
- `requires` lists optional `host.*` APIs called unguarded (`packages/core/src/host-v1/apis.ts`); generate with `node scripts/tool-requires.ts --write` (do not hand-edit). `capabilities` lists device abilities.
- **Tool `id` and asset `id` are permanent contracts.** Version in the manifest, never the path.
- After editing any `tool.json` or asset, run `pnpm run build:catalog` / `validate:catalog` (or `:all` for community tools). Full authoring guide: `docs/authoring-tools.md`, `docs/url-mode.md`.

## Repository layout

Full root directory map: [`CONTRIBUTING.md`](CONTRIBUTING.md#5-where-does-this-code-live). Key notes for daily work:

- `engine/README.md` holds the generated engine module table (`node scripts/gen-engine-modules.ts`); `shells/web/src/README.md` lists web source files of 2,500+ lines (`pnpm run build:web-src-readme`). Commit updates only when CI or pre-push flags a row.
- `api/` holds **generated** esbuild bundles for the optional Vercel deployment target (`scripts/build-mcp-fn.ts`, `scripts/build-ca-fn.ts`); never hand-edit them. Production hosting runs from `deploy/` (Helm, Docker, and Caddy on UpCloud).
- `brands/lolly-demo/` ships on `lolly.tools` and in every mobile/desktop app build and release workflow (never ship blank `lolly-start`).
- `plans/` is **gitignored, local to the maintainer**. Treat `plans/NN-...` comments as citations you cannot follow. Never `git add -f` anything there (`scripts/check-pushed-plans.ts` and `tests/no-tracked-plans.test.ts` enforce this). Store local validation exports, corpora, and scratch reports under `plans/`.

## Features

Full notes live in [`docs/internal/claude-reference.md`](docs/internal/claude-reference.md) and the linked guides:

- **Lottie clips and structural export:** read `engine/lottie.md` before changing `dotlottie.ts`, `lottie-edit.ts`, or `exportDesignLottie`. Original uploads keep all animations; signed C2PA is not claimed for `.lottie`.
- **Emoji:** read `engine/emoji.md`. Seven shared on-demand packs live in `community/emoji-packs/`. No transcendental math (`pow`/`cbrt`/`exp`/`log`) in the treatment core, no system emoji fallback, and chrome calls `runtime.applyEmojiToDom(node, { track: false, idScope })`. `<svg>` roots and native `<input>`/`<textarea>` keep OS glyphs.
- **Creative rights and attribution:** read `docs/creative-rights.md`. Four pure engine modules (`rights-*.ts`). Never write "copyright verified", "legally safe", "fully cleared", "rights cleared", or "royalty-free therefore unrestricted"; never claim credits are included before readback. Unrecorded catalog bytes travel with a warning in `.lolly` packs (`unrecorded`); unreadable or un-interpreted licences stay held back; owner-published marks (`owner-published-v1`) travel with their stated terms.
- **Font upload:** brand editor Fonts tab -> IndexedDB -> `font-registry.ts` (catalog statics, user fonts with woff2 decompression, platform faces). See `docs/internal/claude-reference.md`.
- **Smooth gradients:** OKLab interpolation via `rampOklab` (`engine/src/color-tools.ts`). Mesh Gradient tool is stacked `<radialGradient>`s, not `<meshpatch>`. See `docs/internal/claude-reference.md`.
- **Text outline export:** `export-svg-walker.ts` + `export-text.ts` + HarfBuzz `host.text.toPath`, with RTL bidi and PDF picture fallback (`export-pdf-text-picture.ts`). See `docs/internal/claude-reference.md`.
- **Accessibility preferences:** chrome-only (`reduceMotion`, `highContrast`, `largeText`, `hidePreviews`) via `Profile.a11y` and `--a11y-fs`. Never use CSS `zoom`; never reach inside `.tool-canvas` or export stages. See `docs/internal/claude-reference.md`.

### Docs screenshots are vector

Every `/info` screenshot is an SVG (`walker=1&format=svg`) unless listed with a written reason in `RASTER_ALLOWED` (`tests/docs-shots-vector.test.ts`, which fails both ways). Capture pins `lolly-demo`, frames filmstrip (never Cover Flow), and compares vector baselines exactly (`tolerance=` is inert). After any recipe edit, run `scripts/propagate-shot-recipes.ts` (syncs all 26 locales) and `scripts/build-docs-shots.ts --only=<slug> --accept`. Authoring traps (`?z=` tokens, `[data-export-hide]`, `dpi=192` breakpoint) are in `docs/internal/claude-reference.md`.

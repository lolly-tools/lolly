// SPDX-License-Identifier: MPL-2.0
/**
 * argv → flags + positionals, and the frozen vocabulary around them
 * (plans/73-cli-ga-contract.md section 1.1–section 1.3).
 *
 * The parser is deliberately tiny and deliberately FROZEN: `--k=v`; a bare `--k` is
 * "1"; `--k=0|false|off|no` is false; values may span newlines (a multiline longtext
 * input is one argv element and must survive intact, matching URL mode's %0A); no short
 * flags other than -h/-v; `--` ends option parsing; a repeated flag keeps the last
 * occurrence EXCEPT for the documented repeatable set, which accumulates.
 *
 * Two things that are new at GA and cannot be added later without breaking someone:
 *   • `--` - without it a longtext value beginning with `--` can never be passed.
 *   • the bare-value-flag refusal - `--output` (no `=`) parsed to "1" and wrote a file
 *     literally named `1`. Every value-taking flag refuses the bare form with a message instead.
 */

import { usageError } from './exit-codes.ts';

export interface ParsedArgs {
  /** Last-wins flags, minus the repeatable ones. */
  flags: Record<string, string>;
  /** Repeatable flags, in order (currently only --trust-anchor). */
  repeated: Record<string, string[]>;
  /** Non-flag arguments, in order, including everything after `--`. */
  positionals: string[];
}

/** Flags that ACCUMULATE rather than last-wins. Frozen: adding one is additive. */
export const REPEATABLE = new Set(['trust-anchor']);

/**
 * Flags that must carry a value. A bare form is a usage error rather than "1".
 *
 * The list is the value-taking reserved/CLI flags a user can plausibly type. Tool
 * inputs are NOT here: a bare `--dark` meaning true is the documented boolean form.
 */
export const VALUE_FLAGS = new Set([
  'root', 'jobs', 'journal', 'pages', 'max-marks', 'rows', 'diff-rows', 'expect-plan', 'input-format',
  'output', 'export', 'format', 'width', 'height', 'unit', 'dpi', 'depth',
  'bleed', 'marks', 'cuts', 'samples', 'sampletimes', 'motionblur', 'seqrange', 'lang', 'filename', 'slot', 'z', 'zx',
  // `s` is the deck STATE ADDRESS (plan 112): `--s=2` / `--s=slide1` renders that one
  // slide. A bare `--s` parsing to "1" would silently export slide one of a deck the
  // caller never addressed - the exact class of guess this list exists to refuse.
  's',
  // `designv` takes a published version's slug or `latest`. A bare form parsing to
  // "1" would name no version, fall silently through the resolution ladder, and
  // render against a different design system under the name the author asked for.
  'designv',
  // `profile` is listed BESIDE `press-profile` because it is its frozen alias (section B1),
  // and a flag's two spellings must refuse the same things. Without it a bare
  // `--profile` parsed to "1" and handed the CMYK export a press condition literally
  // named "1", while `--press-profile` alone exited 2. Same flag, opposite answers.
  'press-profile', 'profile', 'user-profile', 'link-password', 'text', 'trust-anchor',
  // `missing-font` takes fail or fallback: a bare form parsing to "1" is neither.
  'missing-font',
  // NOTE: no bare `out`. `preflight --out=` was removed before GA (section 1.4) - one shell,
  // one spelling for "where output goes" per shape: `--output` for a single file,
  // `--out-dir` for a directory of them. Leaving `out` here also made a bare `--out`
  // a usage error on EVERY command, so a tool declaring a boolean input `out` could
  // never be set with the documented bare-flag form.
  'out-dir', 'only', 'type', 'require', 'template', 'password', 'inputs', 'fields', 'q', 'limit',
  // The video export controls (url-mode `fps`/`seconds`/`wait`/`codec`/`vq`): a bare
  // `--fps` parsing to "1" would ask for a one-frame-per-second clip nobody meant.
  'fps', 'seconds', 'wait', 'codec', 'vq',
  // `rebuild` takes the path of the `.lolly` session to re-render. A bare form parsing
  // to "1" would report an unreadable session file literally named "1".
  'rebuild',
  // The emoji pair. `--emoji` names a set as `id@version` and `--emojifx` a treatment;
  // a bare form parsing to "1" names neither, so the render would quietly draw a
  // placeholder for every emoji and say only that a param was ignored.
  'emoji', 'emojifx', 'emojistyle',
  // `--spots=process` (engine 1.324). A bare `--spots` parsing to "1" would ask for no
  // known value, so it is refused here like every other value flag.
  'spots',
  // The signing identity. Both take a PATH, and a bare form must never parse to the
  // string "1" and then be reported as an unreadable file called "1". There is
  // deliberately no flag that takes the KEY or its passphrase: argv is visible in `ps`
  // to every user on the machine, kept in shell history, and echoed into CI logs.
  'production', 'production-reference', 'production-report', 'production-repairs', 'sign-key', 'sign-cert', 'recipe', 'rules', 'review-file', 'choices', 'save-recipe', 'report',
  // `--export-report` takes the path the requested-versus-actual report is written to
  // (`-` for stderr). A bare form parsing to "1" would write a file literally named "1".
  'export-report',
  // `--rights=private` states that this render is not being delivered to anyone.
  // A bare form parsing to "1" would be a value the reader refuses anyway, but
  // refusing it here names the one spelling instead of reporting an odd value.
  'rights',
  // `--themes=light,dark` lists the themes to export (plan 291 M4). A bare form parsing
  // to "1" would name a theme no design system declares.
  'themes', 'theme',
]);

/** Subcommand words a tool id may never take (contract section 1.1). `completion` is reserved
 *  now so the deferred `lolly completion <shell>` can land additively later. */
export const RESERVED_SUBCOMMANDS = [
  'learning', 'prepare', 'files', 'start', 'system', 'kit', 'unpack', 'list', 'describe', 'run', 'compile', 'schema', 'inspect', 'diff', 'measure', 'optimize', 'package', 'assets', 'batch', 'smoke', 'validate', 'preflight',
  'install-browser', 'completion', 'help', 'version',
  // `intent` answers what a piece has to do with a tool per surface (plan 350 W4).
  'intent',
  // `guide` prints compact offline reference cards (plan 463).
  'guide',
  // `bom` plans and executes a multi-step Campaign Bill of Materials (plan 396).
  'bom',
  // The on-device model surface (plans/183): `models` owns the one command that
  // downloads a model, `speak` and `transcribe` are host.speech's two directions.
  'models', 'speak', 'transcribe',
  // `moments` ranks the passages of a recording worth sharing (plan 437).
  'moments',
  // `mix` writes a design timeline's soundtrack with no browser (plans/183 WS3).
  'mix',
  // `music` writes a music generator tune to a file through the web shell.
  'music',
  // The on-device ML utilities (plans/183 WS2). Three are HostV1 members
  // (upscale, matte, ocr); the other three have no bridge member and exist only
  // as these commands. All six are reserved so a brand pack's tool id can never
  // shadow one.
  'upscale', 'matte', 'ocr', 'detect-ai', 'reword', 'depth',
  // Linux packaging (plans/197): `icons` builds a hicolor icon RPM, `pack`
  // builds a font (etc.) package. Reserved so a brand tool id can't shadow them.
  'icons', 'pack',
  // `tui` starts the interactive terminal shell (plans/202 WP1.4). One install, five
  // doors: nobody should have to learn that the interactive one is a second binary.
  'reports', 'projects', 'tui',
  // `rebrand` renovates a deck in three stages, plan, compile and inspect (plan 274).
  'rebrand',
  // Looking at a picture in its own coordinates, as the MCP looking tools do
  // (plans/289 D5): a region with a grid, colours by design-system name, edges.
  'look', 'sample', 'trace',
  // `read` hands an agent what a deck says, slide by slide: text, notes, pictures (plan 291 W2).
  'read',
  // `check` runs every check for a Design document, a .lolly or an export in one call (plan 291 W1).
  'check',
  // `compose` lays slides out from the slide master's archetypes as a Design document (plan 291 W6).
  'compose',
  // `tool` checks and packs one tool that is in no catalog.
  'tool',
  // `app` serves a built web app locally and opens it in the installed browser.
  'app',
  // `demo` renders a self-contained 3-tool starter set with no catalog required.
  'demo',
] as const;

/** The six on-device ML subcommands, named here rather than in src/ml-cli.ts so
 *  the entry point can dispatch on them without importing that module (and the
 *  six model runners behind it) on every invocation. */
export const ML_SUBCOMMANDS = ['upscale', 'matte', 'ocr', 'detect-ai', 'reword', 'depth'] as const;
export type MlSubcommand = (typeof ML_SUBCOMMANDS)[number];

export function isMlSubcommand(cmd: string | undefined): cmd is MlSubcommand {
  return (ML_SUBCOMMANDS as readonly string[]).includes(cmd ?? '');
}

/** `lolly rebrand`'s three stages, in the order a person runs them, then `presets`,
 *  which lists the renovation presets that resolve here. Named here rather than in
 *  src/rebrand.ts so shell completion can read them without importing that module
 *  and the renovation pipeline behind it. */
export const REBRAND_STAGES = ['plan', 'compile', 'inspect', 'presets'] as const;
/** Rebrand flags that take a value. A bare form of one of them is refused in bin/lolly.ts. */
export const REBRAND_VALUE_FLAGS = ['plan-out', 'plan', 'preset', 'out-dir', 'export', 'slide', 'page', 'limit', 'source', 'jobs'] as const;
/** Rebrand flags whose value is a path, for completion. */
export const REBRAND_PATH_FLAGS = ['plan-out', 'plan', 'preset', 'out-dir', 'source'] as const;
/** Rebrand's on/off flags. `accept-suggestions` also takes `=all`, `auto-match` also takes a band; `ocr` reads the text in slides that are pictures. */
export const REBRAND_BOOL_FLAGS = ['accept-suggestions', 'auto-match', 'dry-run', 'keep-going', 'offline', 'force', 'resume', 'recursive', 'ocr'] as const;
/**
 * `lolly read` flags that take a value. A bare form is refused in bin/lolly.ts: a bare
 * `--media` parsing to "1" would write the pictures into a folder called "1", and a bare
 * `--pages` would read page 1 alone. `media` is a folder for `read` only, so it stays
 * off the global VALUE_FLAGS list. `pages`, `max-chars` and `from` bound `--extract`.
 */
export const READ_VALUE_FLAGS = ['media', 'pages', 'max-chars', 'from'] as const;
/**
 * `lolly check` flags that take a value, refused bare in bin/lolly.ts. `page-cap` is
 * here because a bare one parsing to "1" would read one page and call the rest clean;
 * `file` because a bare one would read a design system from a file called "1", and
 * `kit` because a bare one would read a partner kit from a file called "1".
 */
export const CHECK_VALUE_FLAGS = ['source', 'file', 'theme', 'browser', 'page-cap', 'edits', 'themes', 'kit', 'size', 'sizes', 'proof'] as const;
/**
 * `lolly read`'s on/off flags: `force` overwrites pictures, `thumbnails` draws each slide
 * beside them, `extract` writes blocks in reading order instead of the inventory,
 * `markdown` writes that extract as Markdown, and `ocr` reads the text of pages that
 * are pictures with the cached model.
 */
export const READ_BOOL_FLAGS = ['force', 'thumbnails', 'extract', 'markdown', 'ocr'] as const;
/**
 * `lolly check`'s on/off flags: `ocr` lets Verify read the text in pictures; `limits`
 * stages each size again with every field at its longest value, and `sweep` adds six
 * aspects (plan 377).
 */
export const CHECK_BOOL_FLAGS = ['ocr', 'limits', 'sweep'] as const;
/**
 * `lolly package` flags that take a value, on a Design document (plan 291 W8). A bare
 * form is refused in src/package.ts: a bare `--asset` parsing to "1" would name no
 * picture. `asset` repeats, one `KEY=PATH` per picture. A compiled document keeps the
 * flags it always took.
 */
export const PACKAGE_VALUE_FLAGS = ['asset', 'asset-dir', 'source', 'label', 'theme', 'file', 'output'] as const;
/** `lolly package`'s on/off flags: `force` replaces the output, `allow-missing-media` writes unresolved pictures as references. */
export const PACKAGE_BOOL_FLAGS = ['force', 'allow-missing-media'] as const;
/** `lolly package` flags whose value is a path, for completion. */
export const PACKAGE_PATH_FLAGS = ['asset-dir', 'source', 'file', 'output'] as const;
/**
 * `lolly measure --text` and `--text-layers` flags that take a value (plan 291 W5),
 * refused bare in bin/lolly.ts. `width` and `height` are the text box in px on these
 * branches only; `layer` repeats, one layer id each.
 */
export const MEASURE_VALUE_FLAGS = ['text', 'font', 'weight', 'size', 'width', 'height', 'line-height', 'pad', 'tracking', 'valign', 'style', 'artboard-width', 'file', 'theme', 'layer'] as const;
/** `lolly measure`'s text on/off flags: `italic` sets every run in emphasis (`*...*`), `text-layers` measures a document's plain text layers. */
export const MEASURE_BOOL_FLAGS = ['italic', 'text-layers'] as const;
/**
 * `lolly compose` flags that take a value (plan 291 W6), refused bare in bin/lolly.ts:
 * a bare `--master` parsing to "1" would read a master from a file called "1", and a
 * bare `--size` would name no size. `size` is WIDTHxHEIGHT, `theme` light or dark.
 */
export const COMPOSE_VALUE_FLAGS = ['inventory', 'source', 'size', 'theme', 'themes', 'file', 'master', 'fit', 'output', 'edits-out', 'asset'] as const;
/** `lolly compose`'s on/off flags: `list` prints the archetypes, `suggest` a first spec for a deck, `force` replaces the outputs. */
export const COMPOSE_BOOL_FLAGS = ['list', 'suggest', 'force'] as const;
/** `lolly compose` flags whose value is a path, for completion. */
export const COMPOSE_PATH_FLAGS = ['inventory', 'source', 'file', 'master', 'output', 'edits-out'] as const;
/** `lolly intent` flags that take a value (plan 350 W4). `out-dir` is where `--render` writes, `c2pa` is URL mode's credential setting. */
export const INTENT_VALUE_FLAGS = ['out-dir', 'c2pa'] as const;
/** `lolly intent`'s on/off flags: `render` makes the files as well as the answer, and the other two say what goes in their credentials. */
export const INTENT_BOOL_FLAGS = ['render', 'no-record-intent', 'record-prompt'] as const;
/** `lolly bom` flags that take a value (plan 396). */
export const BOM_VALUE_FLAGS = ['rows', 'sheet', 'diff-rows', 'out-dir', 'output', 'c2pa'] as const;
/** `lolly bom`'s on/off flags. */
export const BOM_BOOL_FLAGS = ['changed-only', 'keep-going', 'writeback'] as const;
/** The `--fit` values `lolly compose` takes, for its own check and for completion. */
export const COMPOSE_FIT_VALUES = ['report', 'shrink'] as const;
/** The `--browser` values `lolly check` takes, for its own check and for completion. */
export const CHECK_BROWSER_VALUES = ['auto', 'off', 'require'] as const;
/** The global on/off flags every command takes (contract section 1.2). */
export const GLOBAL_BOOL_FLAGS = ['json', 'quiet', 'verbose', 'strict'] as const;

/**
 * Refuse a flag `verb` does not take (exit 2, `UNKNOWN_FLAG`), as `lolly rebrand`
 * does: a misspelled `--srouce` or `--brower=require` would otherwise be dropped in
 * silence and a CI run would pass without the check it asked for.
 */
export function refuseUnknownFlags(verb: string, flags: Record<string, string>, own: readonly string[]): void {
  const allowed = new Set<string>([...own, ...GLOBAL_BOOL_FLAGS]);
  const unknown = Object.keys(flags).find(key => !allowed.has(key));
  if (unknown === undefined) return;
  throw usageError(`--${unknown} is not a flag of lolly ${verb}. It takes: ${own.map(f => `--${f}`).join(' ')}.`, 'UNKNOWN_FLAG');
}

/** Global flags valid on every command (contract section 1.2). */
export interface GlobalFlags {
  json: boolean;
  quiet: boolean;
  verbose: boolean;
  strict: boolean;
}

/** A bare `--flag` parses to '1'; `--flag=false|0|off|no` turns it back off. */
export function isOn(v: string | undefined): boolean {
  return v !== undefined && !/^(0|false|off|no)$/i.test(v);
}

/**
 * Parse an argv slice.
 *
 * `strictValues` gates the bare-value-flag refusal; the URL-merge path passes false,
 * because there the flags have already been through this parser once.
 */
export function parseArgs(argv: readonly string[], opts: { strictValues?: boolean } = {}): ParsedArgs {
  const flags: Record<string, string> = {};
  const repeated: Record<string, string[]> = {};
  const positionals: string[] = [];
  let optionsEnded = false;

  for (const a of argv) {
    if (optionsEnded) { positionals.push(a); continue; }
    if (a === '--') { optionsEnded = true; continue; }
    // [\s\S] (not .) so a value may span newlines.
    const m = /^--([^=]+)(?:=([\s\S]*))?$/.exec(a);
    if (!m) { positionals.push(a); continue; }
    const key = m[1]!;
    const value = m[2];
    if (opts.strictValues !== false && value === undefined && (VALUE_FLAGS.has(key) || key.startsWith('field.'))) {
      throw usageError(
        `--${key} needs a value: write --${key}=<value>. A bare --${key} used to parse as the string "1" ` +
        `(which is how --output alone wrote a file called "1").`,
        'MISSING_FLAG_VALUE',
      );
    }
    if (REPEATABLE.has(key)) {
      (repeated[key] ??= []).push(value ?? '1');
      continue;
    }
    // Any OTHER flag that appears 2+ times also accumulates its full list in
    // `repeated` (seeded with the first occurrence), so a `multiple` tool input
    // (--files=a --files=b) keeps every value. `flags` still holds the last, so
    // single-valued callers are unaffected.
    if (key in flags) (repeated[key] ??= [flags[key]!]).push(value ?? '1');
    flags[key] = value ?? '1';
  }
  return { flags, repeated, positionals };
}

/** Read the global flags out of a parsed set (they are also left in `flags`, so a
 *  programmatic caller sees exactly what was typed). */
export function globalFlags(flags: Record<string, string>): GlobalFlags {
  return {
    json: isOn(flags.json),
    quiet: isOn(flags.quiet),
    verbose: isOn(flags.verbose) || Boolean(process.env.DEBUG),
    strict: isOn(flags.strict),
  };
}

/**
 * `--text=outline|live` (contract section 1.3/section 6a). Anything else is a usage error rather than
 * a silent "outline", because the whole point of the flag is knowing which you got.
 */
export function textMode(v: string | undefined): 'outline' | 'live' | undefined {
  if (v === undefined) return undefined;
  const s = v.trim().toLowerCase();
  if (s === 'outline' || s === '1') return 'outline';
  if (s === 'live') return 'live';
  throw usageError(`--text must be "outline" or "live" (got "${v}").`, 'BAD_FLAG_VALUE');
}

/**
 * `--rights=private` (plan 253): this render is for the person running the
 * command and is not being delivered to anyone, so no condition that applies on
 * sharing applies here and the run records no delivery claim.
 *
 * It is NOT an ignore flag and there is deliberately no spelling for one. A
 * licence condition is not a lint rule to switch off; saying "private" is a
 * statement about the use, which the evaluator then answers for. Anything else
 * is a usage error rather than a silent "carry on".
 */
export function rightsMode(v: string | undefined): 'private' | undefined {
  if (v === undefined) return undefined;
  const s = v.trim().toLowerCase();
  if (s === 'private') return 'private';
  throw usageError(
    `--rights only takes "private" (got "${v}"), which states that this render is not being delivered to anyone. `
    + 'There is no flag for ignoring a licence condition.',
    'BAD_FLAG_VALUE',
  );
}

/**
 * `--password-stdin` (Docker's convention, contract B15): read the password from stdin
 * so it never appears in `ps` output or a shell history file. `--password=` stays and is
 * frozen; the two together are a usage error, because guessing which one you meant is
 * exactly the class of guess this CLI does not make.
 */
export async function resolvePassword(
  flags: Record<string, string>,
  readStdin: () => Promise<Buffer>,
): Promise<string | undefined> {
  const fromStdin = isOn(flags['password-stdin']);
  if (!fromStdin) return flags.password;
  if (flags.password !== undefined) {
    throw usageError('--password and --password-stdin cannot both be given.', 'CONFLICTING_FLAGS');
  }
  const buf = await readStdin();
  const pw = buf.toString('utf8').replace(/\r?\n$/, '');
  if (!pw) throw usageError('--password-stdin was given but stdin was empty.', 'EMPTY_STDIN');
  return pw;
}

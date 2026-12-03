// SPDX-License-Identifier: MPL-2.0
/**
 * `--themes=<a,b|all>` on both `lolly run` forms (plan 291 M4, E24): one document,
 * exported once per theme its design system declares, to `<stem>-<theme>.<ext>`.
 *
 * A theme name becomes the URL-mode `_themes` choice (`{"<group>":"<theme id>"}`) the
 * way the engine resolves a legacy theme name (`resolveTokenSelection(doc, {theme})`),
 * so `--themes=dark` and `--_themes={"":"dark"}` render the same file.
 */
import { basename, dirname, extname, join } from 'node:path';
import { resolveTokenSelection } from '@lolly/engine';
import { usageError, exitCodeFor, errorKind, CliError } from './exit-codes.ts';
import { strictExitCode } from './output.ts';

/** One export of a `--themes` run: the name the file is called by, and the choice it renders in. */
export interface ThemeRun {
  theme: string;
  selection: Record<string, string>;
}

/** A theme name as one file-name segment. */
function fileSegment(theme: string): string {
  return theme.replace(/[^\w.-]+/g, '-').replace(/^[.-]+|[.-]+$/g, '') || 'theme';
}

/** `<stem>-<theme>.<ext>` beside `path`: `deck.pptx` and `dark` give `deck-dark.pptx`. */
export function themedOutputPath(path: string, theme: string): string {
  const ext = extname(path);
  const stem = basename(path, ext);
  const leaf = `${stem}-${fileSegment(theme)}${ext}`;
  const dir = dirname(path);
  return dir === '.' && !path.startsWith('./') ? leaf : join(dir, leaf);
}

/** The themes a token document declares, as `{name, group}` in document order. */
function declaredThemes(doc: unknown): Array<{ name: string; id: string; group: string }> {
  const raw = doc && typeof doc === 'object' && Array.isArray((doc as { $themes?: unknown }).$themes) ? (doc as { $themes: unknown[] }).$themes : [];
  const out: Array<{ name: string; id: string; group: string }> = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const t = entry as { id?: unknown; name?: unknown; group?: unknown };
    const id = typeof t.id === 'string' ? t.id : typeof t.name === 'string' ? t.name : '';
    if (!id) continue;
    out.push({ id, name: typeof t.name === 'string' ? t.name : id, group: typeof t.group === 'string' ? t.group : '' });
  }
  return out;
}

/**
 * The exports a `--themes` value asks for, in the order given. `all` is every theme the
 * design system declares except its colourways (plans/319): a colourway is which lead
 * fills the primary role, not a look, so `all` exports light and dark. A design system
 * whose only themes are colourways exports each colourway instead. A named colourway
 * exports in that colourway. A name the design system does not declare is a usage
 * error that lists the ones it does, so a typo never exports the default theme under
 * the typo's name.
 *
 * Each run's selection is explicit, so the design system's own stored choice never
 * leaks in: every group starts on its canonical option, then `base` (a saved
 * session's own `__tokenSelection`) applies, then the named theme decides its group.
 * A session saved in Persimmon therefore exports light and dark in Persimmon, and a
 * tool run exports them in the canonical colourway.
 */
export function themeRuns(doc: unknown, spec: string, base?: Readonly<Record<string, string>>, held?: string): ThemeRun[] {
  if (held !== undefined) {
    // `--theme` beside `--themes`: the held theme decides its own group in every file,
    // so the two flags must choose from different groups.
    const groupsOf = (name: string): string[] => declaredThemes(doc).filter((t) => [t.name, t.id, `${t.group}/${t.name}`, `${t.group}/${t.id}`].includes(name)).map((t) => t.group);
    const kept = themeRuns(doc, held, base)[0]!.selection;
    const runs = themeRuns(doc, spec, kept);
    const clash = runs.find((run) => groupsOf(run.theme).some((group) => groupsOf(held).includes(group)));
    if (clash) {
      throw usageError(
        `--theme=${held} and --themes=${spec} both choose ${clash.theme === held ? `"${held}"` : `between "${held}" and "${clash.theme}"`}. Use one of them: ` +
          `--themes=${spec} writes a file per theme, and --theme=${held} writes one file. ` +
          `--theme can stay beside --themes when it picks from another group, such as a colourway beside light and dark. For one file with a choice in several groups, write --_themes='${JSON.stringify(kept)}' with the id you want in each group.`,
        'CONFLICTING_FLAGS',
      );
    }
    return runs;
  }
  const declared = declaredThemes(doc);
  const groups = resolveTokenSelection(doc).groups;
  const colourwayGroups = new Set(groups.filter((g) => g.kind === 'colourway').map((g) => g.id));
  const start: Record<string, string> = Object.fromEntries(groups.map((g) => [g.id, g.canonical ?? g.options[0]?.id ?? '']));
  const ids = new Map(groups.map((g) => [g.id, new Set(g.options.map((o) => o.id))]));
  for (const [group, id] of Object.entries(base ?? {})) if (ids.get(group)?.has(id)) start[group] = id;
  const names = [...new Set(spec.split(',').map((s) => s.trim()).filter(Boolean))];
  if (!names.length) throw usageError('--themes needs at least one theme name, or `all`.', 'BAD_FLAG_VALUE');
  if (!declared.length) {
    throw usageError('--themes needs a design system that declares themes, and the active one declares none. Drop --themes to export once.', 'BAD_FLAG_VALUE');
  }
  const looks = declared.some((t) => !colourwayGroups.has(t.group)) ? declared.filter((t) => !colourwayGroups.has(t.group)) : declared;
  const list = names.includes('all') ? looks.map((t) => (declared.filter((o) => o.name === t.name).length > 1 && t.group ? `${t.group}/${t.name}` : t.name)) : names;
  const known = new Set(declared.flatMap((t) => [t.name, t.id, `${t.group}/${t.name}`, `${t.group}/${t.id}`]));
  const unknown = list.filter((name) => !known.has(name));
  if (unknown.length) {
    throw usageError(
      `--themes names ${unknown.length === 1 ? 'a theme' : 'themes'} the design system does not declare: ${unknown.join(', ')}. ` +
        `Its themes are ${[...new Set(declared.map((t) => t.name))].join(', ')} (or pass --themes=all).`,
      'BAD_FLAG_VALUE',
    );
  }
  return [...new Set(list)].map((theme) => ({ theme, selection: resolveTokenSelection(doc, { theme, selection: start }).choices }));
}

/**
 * The `--themes` and `--_themes` pair, checked before anything renders. Both name the
 * theme, so giving both is a conflict; `--themes` without an output path is refused,
 * because one stream cannot hold several files.
 */
export function themesPlan(flags: Record<string, string>, outputPath: string | undefined): string | null {
  const spec = flags.themes;
  if (spec === undefined) return null;
  if (flags._themes !== undefined) {
    throw usageError('--themes and --_themes both choose the theme. Use --themes=<names> for one file per theme, or --_themes=<json> for one file.', 'CONFLICTING_FLAGS');
  }
  if (!outputPath || outputPath === '-') {
    throw usageError('--themes writes one file per theme, named <stem>-<theme>.<ext> after --output, so it needs --output=<file>. Nothing was written.', 'MISSING_ARGUMENT');
  }
  return spec;
}

/**
 * The theme flags of one run, read together. `--theme` beside `--themes` is the held
 * theme: every file of the `--themes` run keeps that choice, and `themeRuns` refuses the
 * pair when both pick from one group.
 */
export function themeFlags(flags: Record<string, string>, outputPath: string | undefined): { themes: string | null; held?: string; one: { theme?: string; selection?: Record<string, string> } } {
  const themes = themesPlan(flags, outputPath);
  if (themes !== null && flags.theme !== undefined) return { themes, held: singleThemeChoice({ theme: flags.theme }, false).theme!, one: {} };
  return { themes, one: singleThemeChoice(flags, themes !== null) };
}

/**
 * One theme for one file (`--theme=<name>` or `--_themes=<json>`), written to --output as
 * given or to stdout. `--themes` is the many-files form and gives each file its theme's
 * name, so `--themes=light --output=light.pptx` writes light-light.pptx; `--theme=light`
 * writes light.pptx.
 */
export function singleThemeChoice(flags: Record<string, string>, many: boolean): { theme?: string; selection?: Record<string, string> } {
  const theme = flags.theme?.trim();
  const json = flags._themes;
  if (theme === undefined && json === undefined) return {};
  if (many) throw usageError(`--themes writes one file per theme; --${theme !== undefined ? 'theme' : '_themes'} picks the theme of one file. Use one of them.`, 'CONFLICTING_FLAGS');
  if (theme !== undefined && json !== undefined) throw usageError('--theme and --_themes both choose the theme. Use --theme=<name>, or --_themes=<json> for a choice per token group.', 'CONFLICTING_FLAGS');
  if (theme !== undefined) {
    if (!theme || theme === 'all' || theme.includes(',')) throw usageError(`--theme takes one theme name (got "${flags.theme}"). For a file per theme, use --themes=<a,b|all> with --output.`, 'BAD_FLAG_VALUE');
    return { theme };
  }
  let parsed: unknown;
  try { parsed = JSON.parse(json!); } catch { parsed = null; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || Object.values(parsed).some((v) => typeof v !== 'string')) {
    throw usageError(`--_themes takes a JSON object of token group to theme id, such as {"":"dark"} (got ${json}).`, 'BAD_FLAG_VALUE');
  }
  return { selection: parsed as Record<string, string> };
}

/** Finish every theme, then report all failures with the worst exit code. */
export async function runAllThemes<T extends { theme: string }>(runs: readonly T[], run: (item: T) => Promise<void>): Promise<void> {
  const failures: Array<{ theme: string; error: unknown }> = [];
  for (const item of runs) {
    try { await run(item); } catch (error) { failures.push({ theme: item.theme, error }); }
  }
  if (!failures.length) return;
  const worst = failures.reduce((a, b) => exitCodeFor(a.error) >= exitCodeFor(b.error) ? a : b);
  throw new CliError(failures.map(({ theme, error }) => `${theme}: ${error instanceof Error ? error.message : String(error)}`).join('\n'),
    Math.max(exitCodeFor(worst.error), strictExitCode() ?? 0), errorKind(worst.error));
}

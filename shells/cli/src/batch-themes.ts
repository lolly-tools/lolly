// SPDX-License-Identifier: MPL-2.0
/**
 * The design system choice of a batch: colourway, light or dark, and any other theme
 * group. The whole run states one with `--theme=<name>` or `--_themes=<json>`, and a row
 * states its own in a `theme` or `_themes` column, each spelled as `lolly run` spells
 * the flag. A row's choice is laid over the run's group by group, so a run in one
 * colourway can still have a dark row.
 */
import { usageError } from './exit-codes.ts';
import { singleThemeChoice, themeRuns } from './themes.ts';

/** The two spellings of one file's choice, as flags and as CSV columns. */
export const BATCH_THEME_KEYS: readonly string[] = ['theme', '_themes'];
/** Member column and flag carried through batch runs (plan 391). */
export const BATCH_MEMBER_KEY = 'member';

/** `--themes` writes a file per theme, which a batch row cannot be: refuse and say what to type. */
export function refuseBatchThemes(flags: Record<string, string>): void {
  if (flags.themes === undefined) return;
  throw usageError(
    '--themes writes one file per theme, and a batch writes one file per row. Use --theme=<name> or --_themes=<json> for every row, or a theme column (or a _themes column) for a choice per row.',
    'CONFLICTING_FLAGS',
  );
}

/**
 * The command's flags that reach every row. `--export` and `--format` both state the
 * format of a `--document` or `--tool` batch, and a row's own `format` cell still wins.
 * A flag that this kind of batch cannot honour is refused, so none is dropped unread.
 */
export function batchRenderFlags(flags: Record<string, string>): Record<string, string> | undefined {
  refuseBatchThemes(flags);
  const format = flags.export ?? flags.format;
  if (flags.export !== undefined && flags.format !== undefined && flags.export !== flags.format)
    throw usageError(`--export=${flags.export} and --format=${flags.format} both state the format. Use one of them.`, 'CONFLICTING_FLAGS');
  if (format !== undefined && flags.document === undefined && flags.tool === undefined)
    throw usageError(`--${flags.export !== undefined ? 'export' : 'format'} sets the format of a --document or --tool batch. In a tool CSV, state each row's format in a format column.`, 'UNSUPPORTED_FLAG');
  if (flags.tool !== undefined && BATCH_THEME_KEYS.some((key) => flags[key] !== undefined))
    throw usageError('A rules tool draws in the design system it was published with, so --theme and --_themes do not apply to --tool. Leave the flag out, or batch the Design document with --document.', 'UNSUPPORTED_FLAG');
  const wide = !!(flags.document || flags.sizes);
  const keys = wide
    ? ['s', 'text', 'width', 'height', 'unit', 'dpi', 'no-provenance', BATCH_MEMBER_KEY, ...BATCH_THEME_KEYS, ...(flags.sizes !== undefined ? ['file'] : [])]
    : [BATCH_MEMBER_KEY, ...BATCH_THEME_KEYS];
  const picked = Object.fromEntries(Object.entries(flags).filter(([key]) => keys.includes(key)));
  if (format !== undefined) picked.format = format;
  return wide || Object.keys(picked).length ? picked : undefined;
}

const stated = (values: Record<string, string> | undefined): Record<string, string> =>
  Object.fromEntries(BATCH_THEME_KEYS.flatMap((key) => (values?.[key]?.trim() ? [[key, values[key]!]] : [])));

/**
 * The params of one row with the run's choice and the row's own merged into one
 * `_themes` value. A row that states nothing keeps the run's flags as given, and a run
 * that states nothing keeps the row's cells as given, so `lolly run` reads either the
 * way it always has.
 */
export async function batchThemeParams(
  params: Record<string, string>,
  run: Record<string, string> | undefined,
  row: Record<string, string>,
): Promise<Record<string, string>> {
  const whole = stated(run), own = stated(row);
  if (!Object.keys(whole).length || !Object.keys(own).length) return params;
  const runChoice = singleThemeChoice(whole, false), rowChoice = singleThemeChoice(own, false);
  let selection = runChoice.selection ?? {};
  if (runChoice.theme !== undefined || rowChoice.theme !== undefined) {
    const { briefSource } = await import('./system.ts');
    const doc = (await briefSource(params.file ? { file: params.file } : {})).doc ?? null;
    if (runChoice.theme !== undefined) selection = themeRuns(doc, runChoice.theme)[0]!.selection;
    if (rowChoice.theme !== undefined) selection = themeRuns(doc, rowChoice.theme, selection)[0]!.selection;
  }
  if (rowChoice.selection) selection = { ...selection, ...rowChoice.selection };
  const { theme: _theme, ...rest } = params;
  return { ...rest, _themes: JSON.stringify(selection) };
}

/**
 * Check a row's choice before anything is drawn: an unknown theme name or a `_themes`
 * cell that is not a JSON object stops the batch with its row number.
 */
export async function checkBatchTheme(params: Record<string, string>): Promise<void> {
  const choice = singleThemeChoice(stated(params), false);
  if (choice.theme === undefined) return;
  const { briefSource } = await import('./system.ts');
  themeRuns((await briefSource(params.file ? { file: params.file } : {})).doc ?? null, choice.theme);
}

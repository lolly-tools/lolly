// SPDX-License-Identifier: MPL-2.0
/**
 * Pro / Batch mode - translated copies of rows (plan 439). No DOM.
 *
 * A translated row is an ordinary row with a `locale` and a record of its drafts among its
 * values (`__translation`, engine/src/translation-draft.ts), so a saved batch keeps which
 * texts nobody has read yet.
 */
import {
  checkTranslation, detectDelimiter, draftTranslation, isTokenValue, normalizeLang, parseDelimited, readTranslationRecord, toCSV,
  translationFieldState,
} from '@lolly/engine';
import type { Translate, TranslationIssue, TranslationRecordV1 } from '@lolly/engine';
import { flattenValue, type InputSpec, type InputValue } from '../../../../engine/src/inputs.ts';
import { rowInputs, SOCIAL_SCHEDULE_KEY_SET } from './model.ts';

export const TRANSLATION_KEY = '__translation';

export interface TranslatableRow {
  uid: string;
  toolId: string;
  manifest: Parameters<typeof rowInputs>[0]['manifest'];
  values: Record<string, unknown>;
  filename?: string;
  kitOutputId?: string;
}

export interface RowText { key: string; label: string; text: string; maxLength?: number }

/** Post wording that belongs to a row but not to its tool. */
const POST_TEXT: ReadonlyArray<[key: string, label: string]> = [
  ['postCopy', 'Post copy'], ['caption', 'Caption'], ['altText', 'Alt text'], ['ctaLabel', 'Button label'], ['firstComment', 'First comment'],
];
/** What a copy must not inherit: the source row's delivery, results and campaign cell. */
const DELIVERY_KEYS = ['status', 'publishedUrl', 'deliveryState', 'results', 'workCampaignId', 'workCellKey'];
const LANGUAGE_INPUTS = ['language', 'lang'];
/** Fields that hold a name: kept as they are, and kept inside the other texts of the row. */
const NAME_FIELD = /^(?:(?:first|last|full|display|company|brand|site|person|speaker|author|guest|customer|recipient|presenter)[_-]?names?|names?|author|speaker|presenter|company|customer|recipient|organi[sz]ation|publication)$/i;
/** Fields that hold a code, an address or a secret, not wording. */
const NOT_WORDING = /(?:password|passcode|passphrase|secret|token|key|ssid|email|phone|serial|handle|username)$/i;
const isPersonal = (input: { bindToProfile?: string; sharePrivacy?: string }): boolean => !!input.bindToProfile || input.sharePrivacy === 'personal';
const HAS_LETTER = /\p{L}/u;

const inputsOf = (row: TranslatableRow): InputSpec[] => rowInputs(row as Parameters<typeof rowInputs>[0]) as InputSpec[];

/** The text a row shows for a key: its own value, else the template's. */
export function rowText(row: TranslatableRow, key: string): string {
  let value = row.values[key] ?? inputsOf(row).find(input => input.id === key)?.default;
  if (isTokenValue(value)) value = flattenValue(value as InputValue);
  return typeof value === 'string' ? value : '';
}

/**
 * The texts of a row that have words to translate. A template's own wording counts only
 * when it is a phrase: a single word there is often a setting.
 */
export function rowTexts(row: TranslatableRow): RowText[] {
  const inputs = inputsOf(row);
  const own = inputs.filter(input => input.type === 'text' || input.type === 'longtext').flatMap(input => {
    if (LANGUAGE_INPUTS.includes(input.id) || NAME_FIELD.test(input.id) || NOT_WORDING.test(input.id) || isPersonal(input)) return [];
    const text = rowText(row, input.id);
    if (!HAS_LETTER.test(text)) return [];
    if (row.values[input.id] === undefined && !/\S\s+\S/.test(text)) return [];
    return [{ key: input.id, label: input.label ?? input.id, text, ...(input.maxLength !== undefined ? { maxLength: input.maxLength } : {}) }];
  });
  const taken = new Set(inputs.map(input => input.id));
  const post = POST_TEXT.flatMap(([key, label]) => {
    const text = row.values[key];
    return !taken.has(key) && SOCIAL_SCHEDULE_KEY_SET.has(key) && typeof text === 'string' && HAS_LETTER.test(text) ? [{ key, label, text }] : [];
  });
  return [...own, ...post];
}

/** What a row holds in its name fields. */
export function rowNames(row: TranslatableRow): string[] {
  return inputsOf(row).filter(input => NAME_FIELD.test(input.id)).map(input => rowText(row, input.id).trim()).filter(name => name.length > 1);
}

export function rowTranslation(row: { values: Record<string, unknown> }): TranslationRecordV1 | null {
  return readTranslationRecord(row.values[TRANSLATION_KEY]);
}

/** The language a row is written in, when it says so. */
export function rowLang(row: { values: Record<string, unknown> }): string | null {
  const record = rowTranslation(row);
  if (record) return record.to;
  for (const key of ['locale', ...LANGUAGE_INPUTS]) {
    const value = row.values[key];
    const lang = typeof value === 'string' ? normalizeLang(value.replace('_', '-')) ?? normalizeLang(value.split(/[-_]/)[0]) : null;
    if (lang) return lang;
  }
  return null;
}

/** A copy of a row in another language. Its texts are still the source texts. */
export function translatedCopy<R extends TranslatableRow>(row: R, from: string, to: string, uid: string, id: string): R {
  const values = structuredClone(row.values);
  for (const key of DELIVERY_KEYS) delete values[key];
  values.locale = to;
  const language = inputsOf(row).find(input => LANGUAGE_INPUTS.includes(input.id));
  const choices = language?.options?.map(option => (typeof option === 'string' ? option : option.value));
  if (language && (!choices || choices.includes(to))) values[language.id] = to;
  const texts = rowTexts(row);
  const record: TranslationRecordV1 = { v: 1, id, from, to, fields: Object.fromEntries(texts.map(({ key, text }) => [key, { source: text }])) };
  values[TRANSLATION_KEY] = record;
  const copy: R = { ...row, uid, values, ...(row.filename?.trim() ? { filename: `${row.filename.trim().replace(/\.[a-z0-9]{2,5}$/i, '')}-${to}` } : {}) };
  delete copy.kitOutputId;
  return copy;
}

/**
 * Writes a machine draft into every text of a copy. The same sentence in many rows is
 * translated once: `memo` is shared by the rows of one language.
 */
export async function draftRow(
  row: TranslatableRow, translate: Translate, opts: { names?: readonly string[]; memo?: Map<string, Promise<string>> } = {},
): Promise<void> {
  const record = rowTranslation(row);
  if (!record) return;
  const memo = opts.memo ?? new Map<string, Promise<string>>();
  const names = [...(opts.names ?? []), ...rowNames(row)];
  for (const [key, field] of Object.entries(record.fields)) {
    const inText = names.filter(name => field.source.includes(name));
    const at = JSON.stringify([field.source, inText]);
    let pending = memo.get(at);
    if (!pending) {
      pending = draftTranslation(field.source, translate, { names: inText });
      memo.set(at, pending);
    }
    const draft = await pending;
    if (!draft.trim()) continue;
    // Kept with its text, so a stop at a later field cannot leave a draft that looks read.
    field.draft = draft;
    row.values[key] = draft;
    row.values[TRANSLATION_KEY] = record;
  }
}

export interface TextToReview {
  key: string;
  label: string;
  state: 'untranslated' | 'draft' | 'reviewed';
  issues: TranslationIssue[];
}

/** Each text of a translated row that still needs a person, or that fails a check. */
export function textsToReview(row: TranslatableRow, names: readonly string[] = []): TextToReview[] {
  const record = rowTranslation(row);
  if (!record) return [];
  const allNames = [...names, ...rowNames(row)];
  const inputs = new Map(inputsOf(row).map(input => [input.id, input]));
  const labels = new Map(POST_TEXT);
  return Object.entries(record.fields).flatMap(([key, field]) => {
    const text = rowText(row, key);
    const state = translationFieldState(field, text);
    const issues = state === 'untranslated' || field.accepted === text
      ? [] : checkTranslation(field.source, text, { names: allNames, maxLength: inputs.get(key)?.maxLength });
    if (state === 'reviewed' && !issues.length) return [];
    return [{ key, label: inputs.get(key)?.label ?? labels.get(key) ?? key, state, issues }];
  });
}

const SHEET = ['id', 'field', 'language', 'source', 'translation'] as const;

// A spreadsheet runs a cell that starts like a formula. The added quote mark is taken off
// again when the file comes back.
const FORMULA = /^[=+\-@\t\r]/;
const guardCell = (text: string): string => (FORMULA.test(text) ? `'${text}` : text);
const openCell = (text: string): string => (text.startsWith("'") && FORMULA.test(text.slice(1)) ? text.slice(1) : text);

/** One line for each text, for a translator to fill in and send back. */
export function translatorSheet(rows: readonly TranslatableRow[]): string {
  const records = rows.flatMap(row => {
    const record = rowTranslation(row);
    if (!record) return [];
    return Object.entries(record.fields).map(([key, field]) => ({
      id: record.id, field: key, language: record.to, source: guardCell(field.source),
      translation: translationFieldState(field, rowText(row, key)) === 'untranslated' ? '' : guardCell(rowText(row, key)),
    }));
  });
  return toCSV([...SHEET], records);
}

/** Records what a file was written with, so an older file cannot undo a later edit. */
export function markSent(rows: readonly TranslatableRow[]): void {
  for (const row of rows) {
    const record = rowTranslation(row);
    if (!record) continue;
    for (const [key, field] of Object.entries(record.fields)) field.sent = rowText(row, key);
    row.values[TRANSLATION_KEY] = record;
  }
}

export interface SheetResult { updated: number; changedSource: number; changedHere: number; unknown: number }

/**
 * Puts a translator's file back into its rows. A line is used only when its row, field,
 * language and source text all still match, and a returned text counts as read by a
 * person. A text edited here after the file was written keeps the edit. Returns null when
 * the file is not one of these sheets. `beforeWrite` runs once, before the first change.
 */
export function readTranslatorSheet(text: string, rows: readonly TranslatableRow[], beforeWrite?: () => void): SheetResult | null {
  // An odd number of quote marks means one cell has swallowed the next lines.
  if (((text.match(/"/g) ?? []).length) % 2) return null;
  const table = parseDelimited(text, detectDelimiter(text));
  const header = (table[0] ?? []).map(cell => cell.trim().toLowerCase().replace(/^\ufeff/, ''));
  const at = SHEET.map(name => header.indexOf(name));
  if (at.some(index => index < 0)) return null;
  const byId = new Map(rows.flatMap(row => {
    const record = rowTranslation(row);
    return record ? [[record.id, { row, record }] as const] : [];
  }));
  const result: SheetResult = { updated: 0, changedSource: 0, changedHere: 0, unknown: 0 };
  const width = table[0]!.length;
  for (const line of table.slice(1)) {
    // More cells than the header: a comma without quote marks has split a text.
    if (line.slice(width).some(cell => cell.trim())) { result.unknown++; continue; }
    const [id, key, language, source, translation] = at.map(index => line[index] ?? '') as [string, string, string, string, string];
    if (!translation.trim()) continue;
    const hit = byId.get(id.trim());
    const field = hit && Object.hasOwn(hit.record.fields, key) ? hit.record.fields[key] : undefined;
    if (!hit || !field || hit.record.to !== language.trim()) { result.unknown++; continue; }
    // A spreadsheet may change line endings and outer spaces.
    const plain = (value: string): string => value.replace(/\r\n?/g, '\n').trim();
    if (plain(openCell(source)) !== plain(field.source)) { result.changedSource++; continue; }
    const next = openCell(translation).replace(/\r\n?/g, '\n');
    const current = rowText(hit.row, key);
    if (field.sent !== undefined && plain(current) !== plain(field.sent) && plain(current) !== plain(next)) { result.changedHere++; continue; }
    if (!result.updated) beforeWrite?.();
    field.accepted = next;
    field.sent = next;
    hit.row.values[key] = next;
    hit.row.values[TRANSLATION_KEY] = hit.record;
    result.updated++;
  }
  return result;
}

/** The same row with its source wording, for a fair comparison of fit. */
export function sourceVersion<R extends TranslatableRow>(row: R): R {
  const record = rowTranslation(row);
  if (!record) return row;
  return { ...row, values: { ...row.values, ...Object.fromEntries(Object.entries(record.fields).map(([key, field]) => [key, field.source])) } };
}

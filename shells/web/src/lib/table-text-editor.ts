// SPDX-License-Identifier: MPL-2.0
/**
 * Delimiter-preserving parser and serializer for longtext inputs that offer a
 * Table / Text mode switcher (for example Chart's `data` field).
 *
 * Pure string logic with zero DOM access so URL mode, CLI, MCP and saved
 * sessions keep the exact same CSV/TSV/semicolon/pipe string contract while
 * the web shell gives users an aligned grid to locate and edit cells fast.
 * Blank cells stay '' (never coerced to '0').
 */
import type { TableValue } from '../../../../engine/src/inputs.ts';

export type TableDelimiter = ',' | '\t' | ';' | '|';
export type DelimiterHint = 'auto' | 'comma' | 'tab' | 'semicolon' | 'pipe' | undefined;

export interface ParsedDelimitedTable {
  table: TableValue;
  delimiter: TableDelimiter;
  markdownPipe: boolean;
  raggedRows: number;
  hasUnclosedQuote: boolean;
  /** True when `hasHeader` was false, so `columns` are synthetic labels not serialized. */
  syntheticHeaders: boolean;
}

const HINT_MAP: Record<Exclude<DelimiterHint, 'auto' | undefined>, TableDelimiter> = {
  comma: ',',
  tab: '\t',
  semicolon: ';',
  pipe: '|',
};

const MARKDOWN_SEP_RE = /^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?\s*$/;
const NUMERIC_CELL_RE =
  /^\s*(?:\([+−\-€$£¥\d.,\s%]+\)|[+−-]?\s*(?:[€$£¥]|EUR|USD|GBP|AUD|CHF)?\s*\d(?:[\d.,\s\u00a0]*\d)?\s*%?)\s*$/i;

/** Human label for the compact status strip in Text and Table modes. */
export function delimiterLabel(delimiter: TableDelimiter, markdownPipe = false): string {
  if (markdownPipe) return 'Markdown';
  switch (delimiter) {
    case '\t': return 'Tab';
    case ';': return 'Semicolon';
    case '|': return 'Pipe';
    default: return 'Comma';
  }
}

/** Count unquoted occurrences of a delimiter on one logical line. */
function countUnquoted(line: string, delim: TableDelimiter): number {
  let count = 0;
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') i++;
      else inQuotes = !inQuotes;
    } else if (!inQuotes && ch === delim) {
      count++;
    }
  }
  return count;
}

function isMarkdownPipeText(normalized: string): boolean {
  const lines = normalized.split('\n').filter((l) => l.trim() !== '');
  if (lines.length < 2) return false;
  return /^\s*\|.*\|\s*$/.test(lines[0]!) && (MARKDOWN_SEP_RE.test(lines[1]!) || lines.every((l) => /^\s*\|.*\|\s*$/.test(l)));
}

/** Detect the delimiter to parse with, honouring an explicit tool hint when set. */
export function detectTableDelimiter(
  raw: string,
  hint?: DelimiterHint,
): { delimiter: TableDelimiter; markdownPipe: boolean } {
  const text = raw.replace(/\r\n?/g, '\n').replace(/\n+$/, '');
  if (hint && hint !== 'auto') {
    const delimiter = HINT_MAP[hint];
    return { delimiter, markdownPipe: delimiter === '|' && isMarkdownPipeText(text) };
  }
  if (!text.trim()) return { delimiter: ',', markdownPipe: false };
  if (isMarkdownPipeText(text)) return { delimiter: '|', markdownPipe: true };

  const sample = text.split('\n').filter((l) => l.trim() !== '').slice(0, 12);
  const candidates: TableDelimiter[] = ['\t', ';', '|', ','];
  let best: TableDelimiter = ',';
  let bestScore = -1;
  for (const delim of candidates) {
    const counts = sample.map((line) => countUnquoted(line, delim));
    const max = Math.max(...counts, 0);
    if (max === 0) continue;
    const min = Math.min(...counts);
    const consistency = min === max ? 2 : counts.filter((c) => c === max).length / counts.length;
    // Slight preference for tabs and semicolons when counts tie consistently
    // (European decimals often use commas inside semicolon-separated exports).
    const tieBias = delim === '\t' ? 0.3 : delim === ';' ? 0.2 : delim === '|' ? 0.1 : 0;
    const score = consistency * 10 + Math.min(max, 8) + tieBias;
    if (score > bestScore) {
      bestScore = score;
      best = delim;
    }
  }
  return { delimiter: best, markdownPipe: false };
}

/** Parse RFC-4180-style delimited text supporting quoted delimiters, "" and newlines. */
function parseRecords(text: string, delim: TableDelimiter): { rows: string[][]; hasUnclosedQuote: boolean } {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  let fieldStart = true;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"' && fieldStart) {
      inQuotes = true;
      fieldStart = false;
      continue;
    }
    if (ch === delim) {
      row.push(cell);
      cell = '';
      fieldStart = true;
      continue;
    }
    if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      fieldStart = true;
      continue;
    }
    cell += ch;
    fieldStart = false;
  }

  row.push(cell);
  rows.push(row);
  return { rows, hasUnclosedQuote: inQuotes };
}

function parseMarkdownPipeRows(text: string): string[][] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !MARKDOWN_SEP_RE.test(line))
    .map((line) => line.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim()));
}

/** Parse a longtext chart value into a TableValue plus lossless formatting metadata. */
export function parseDelimitedTable(
  raw: string,
  opts: { delimiterHint?: DelimiterHint; hasHeader?: boolean } = {},
): ParsedDelimitedTable {
  const normalized = (raw ?? '').replace(/\r\n?/g, '\n').replace(/\n+$/, '');
  const { delimiter, markdownPipe } = detectTableDelimiter(normalized, opts.delimiterHint);
  const hasHeader = opts.hasHeader !== false;

  if (!normalized.trim()) {
    return {
      table: { columns: [], rows: [] },
      delimiter,
      markdownPipe,
      raggedRows: 0,
      hasUnclosedQuote: false,
      syntheticHeaders: !hasHeader,
    };
  }

  let grid: string[][];
  let hasUnclosedQuote = false;
  if (markdownPipe) {
    grid = parseMarkdownPipeRows(normalized);
  } else {
    const parsed = parseRecords(normalized, delimiter);
    grid = parsed.rows;
    hasUnclosedQuote = parsed.hasUnclosedQuote;
  }

  const width = Math.max(...grid.map((r) => r.length), 0);
  const raggedRows = grid.filter((r) => r.length !== width).length;
  const padded = grid.map((r) => (r.length < width ? [...r, ...Array<string>(width - r.length).fill('')] : r));

  if (!hasHeader) {
    return {
      table: {
        columns: Array.from({ length: width }, (_, i) => `Col ${i + 1}`),
        rows: padded,
      },
      delimiter,
      markdownPipe,
      raggedRows,
      hasUnclosedQuote,
      syntheticHeaders: true,
    };
  }

  const [columns = [], ...rows] = padded;
  return {
    table: { columns, rows },
    delimiter,
    markdownPipe,
    raggedRows,
    hasUnclosedQuote,
    syntheticHeaders: false,
  };
}

function escapeField(value: string, delim: TableDelimiter): string {
  const text = value ?? '';
  if (text.includes(delim) || text.includes('"') || text.includes('\n') || text.includes('\r')) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/** Serialize a TableValue back to delimited text without altering blank cells or delimiter choice. */
export function serializeDelimitedTable(
  table: TableValue,
  delimiter: TableDelimiter = ',',
  opts: { markdownPipe?: boolean; includeHeaders?: boolean } = {},
): string {
  const width = Math.max(table.columns.length, ...table.rows.map((r) => r.length), 0);
  if (width === 0) return '';
  const padRow = (row: readonly string[]): string[] =>
    row.length < width ? [...row, ...Array<string>(width - row.length).fill('')] : [...row];
  const includeHeaders = opts.includeHeaders !== false;
  const lines = includeHeaders ? [padRow(table.columns), ...table.rows.map(padRow)] : table.rows.map(padRow);

  if (opts.markdownPipe) {
    const clean = (s: string) => (s ?? '').replace(/[\r\n]+/g, ' ').replace(/\|/g, '\\|');
    const out: string[] = [];
    if (includeHeaders) {
      out.push(`| ${padRow(table.columns).map(clean).join(' | ')} |`);
      out.push(`| ${Array<string>(width).fill('---').join(' | ')} |`);
    }
    for (const row of table.rows) out.push(`| ${padRow(row).map(clean).join(' | ')} |`);
    return out.join('\n');
  }

  return lines.map((row) => row.map((cell) => escapeField(cell, delimiter)).join(delimiter)).join('\n');
}

/**
 * True when a column contains at least one non-empty cell and every non-empty
 * cell looks like a chart number (including negatives, parentheses losses,
 * currency prefixes, decimal commas and percentages). Used for right alignment
 * and tabular numerals in Table mode.
 */
export function isNumericColumn(rows: readonly (readonly string[])[], colIndex: number): boolean {
  let seen = 0;
  for (const row of rows) {
    const cell = (row[colIndex] ?? '').trim();
    if (!cell) continue;
    if (!NUMERIC_CELL_RE.test(cell)) return false;
    seen++;
  }
  return seen > 0;
}

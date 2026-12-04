// SPDX-License-Identifier: MPL-2.0
/** `lolly system rules draft <file> [--source=<pdf>] [--dry-run]` (plan 386 M4). */
import { readFile, stat } from 'node:fs/promises';
import { basename } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import {
  activeNodeDesignSystem, readActiveDesignSystemTokens, writeNodeDesignSystemTokens,
} from '@lolly-tools/node-shell/design-systems';
import { NODE_PDF_IMAGE_CODEC } from '@lolly-tools/node-shell/pdf-read';
import { makeHandle } from '@lolly-tools/node-shell/pdf-unpack';
import { brandSystemOf } from '../../../engine/src/brand-system.ts';
import {
  mergeDraftRulesIntoDoc, prepareRuleDrafts,
  type DraftAliasChange, type DraftQuoteCheck, type ExtractedPageText,
} from '../../../engine/src/rule-drafts.ts';
import { emitResult } from './envelope.ts';
import { authError, usageError } from './exit-codes.ts';
import { writeOut } from './output.ts';

type Flags = Record<string, string>;
const MAX_SOURCE_BYTES = 120 * 1024 * 1024;

async function readLocalFile(path: string): Promise<Uint8Array> {
  const info = await stat(path).catch(() => null);
  if (!info || !info.isFile()) throw usageError(`${path} is not a readable file.`, 'BAD_SYSTEM_FILE');
  if (info.size > MAX_SOURCE_BYTES) throw usageError(`${basename(path)} exceeds the 120 MB local limit.`, 'SYSTEM_FILE_TOO_LARGE');
  return new Uint8Array(await readFile(path));
}

async function extractPdfPages(pdfPath: string): Promise<ExtractedPageText[]> {
  const bytes = await readLocalFile(pdfPath);
  let pdf: PDFDocument;
  try {
    pdf = await PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: true });
  } catch {
    throw usageError(`Could not read ${basename(pdfPath)} as a PDF.`, 'BAD_PDF');
  }
  if (pdf.isEncrypted) {
    throw authError('This PDF is encrypted. Supply an unencrypted copy to check rule quotes.', 'UNPACK_PASSWORD');
  }
  const handle = makeHandle(pdf, NODE_PDF_IMAGE_CODEC);
  const pages: ExtractedPageText[] = [];
  for (let i = 0; i < handle.pageCount; i++) {
    try {
      const reading = handle.pageToText!(i);
      pages.push({ page: i + 1, text: reading.scanned ? '' : reading.text });
    } catch {
      pages.push({ page: i + 1, text: '' });
    }
  }
  return pages;
}

function formatAliasChange(change: DraftAliasChange): string {
  return `  mapped ${change.ruleId} ${change.field}: ${JSON.stringify(change.from)} -> ${JSON.stringify(change.to)}`;
}

function formatQuoteCheck(check: DraftQuoteCheck): string {
  if (check.status === 'found') return `  quote ${check.ruleId}: found (${check.locator})`;
  if (check.status === 'wrong-page') {
    const pages = check.actualPages.join(', ');
    return `  quote ${check.ruleId}: wrong-page (stated ${check.locator}; found on page ${pages})`;
  }
  if (check.status === 'not-found') return `  quote ${check.ruleId}: not-found (${check.locator})`;
  return `  quote ${check.ruleId}: not-checked (${check.locator})`;
}

export async function rulesCommand(positionals: string[], flags: Flags, json: boolean): Promise<void> {
  const sub = positionals[1];
  const file = positionals[2];
  if (sub !== 'draft' || !file) {
    throw usageError('usage: lolly system rules draft <file> [--source=<pdf>] [--dry-run]', 'MISSING_ARGUMENT');
  }
  if (flags.source === '1') throw usageError('--source needs a PDF path.', 'MISSING_FLAG_VALUE');

  const rawBytes = await readLocalFile(file);
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(rawBytes).toString('utf8'));
  } catch {
    throw usageError(`${basename(file)} is not valid JSON.`, 'BAD_RULE_DRAFTS');
  }

  const dryRun = flags['dry-run'] === '1';
  const active = await activeNodeDesignSystem();
  const activeDoc = active ? await readActiveDesignSystemTokens() : null;
  if (!dryRun && (!active || !activeDoc)) {
    throw usageError('No active terminal design system with tokens. Run `lolly system init` or `lolly system import` first, or pass --dry-run.', 'NO_TOKENS');
  }

  const pages = flags.source ? await extractPdfPages(flags.source) : undefined;
  const existingRoles = activeDoc ? brandSystemOf(activeDoc)?.roles : undefined;
  const prepared = prepareRuleDrafts(parsed, { ...(pages ? { pages } : {}), ...(existingRoles ? { existingRoles } : {}) });

  if (!prepared.ok) {
    const summary = prepared.problems.slice(0, 5).map(p => p.message).join(' ');
    throw usageError(`Draft rules refused: ${summary}`, prepared.problems[0]?.code ?? 'INVALID_RULE_DRAFTS');
  }

  if (!dryRun && active && activeDoc) {
    const updated = mergeDraftRulesIntoDoc(activeDoc as Record<string, unknown>, prepared.rules, active.label);
    await writeNodeDesignSystemTokens({ id: active.id, tokens: updated, source: active.source });
  }

  const payload = {
    dryRun,
    saved: !dryRun,
    count: prepared.rules.length,
    rules: prepared.rules,
    aliasChanges: prepared.aliasChanges,
    quoteChecks: prepared.quoteChecks,
    warnings: prepared.warnings,
  };

  const lines: string[] = [];
  if (prepared.aliasChanges.length) {
    lines.push('Normalised fields:');
    for (const change of prepared.aliasChanges) lines.push(formatAliasChange(change));
  }
  if (prepared.quoteChecks.length) {
    lines.push('Quote checks:');
    for (const check of prepared.quoteChecks) lines.push(formatQuoteCheck(check));
  }
  for (const warning of prepared.warnings) lines.push(`Note: ${warning}`);
  lines.push(dryRun
    ? `Checked ${prepared.rules.length} draft rule${prepared.rules.length === 1 ? '' : 's'} from ${basename(file)}. Nothing was changed.`
    : `Saved ${prepared.rules.length} draft rule${prepared.rules.length === 1 ? '' : 's'} to ${active?.label ?? 'active design system'}.`);

  const human = `${lines.join('\n')}\n`;
  if (json) await emitResult(payload);
  else await writeOut(human);
}

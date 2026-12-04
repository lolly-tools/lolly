// SPDX-License-Identifier: MPL-2.0
/**
 * Design authoring keys on the CLI (plan 291 W5, design-authoring-v1): the one place
 * `lolly run design --document`, `lolly compile design --inputs` and
 * `lolly validate design --inputs` lower `$in`, `$style`, `$points`, `$stack` and the
 * rest to stored rows before anything else reads the document.
 *
 * Text styles take their sizes and colours from the design system the other verbs
 * use: `--file`, then the terminal's active system, then the content profile's own
 * (`briefSource`, the ladder `lolly check` and `lolly package` follow). The brief is
 * read only when the document carries an authoring key, so a stored document costs
 * nothing extra and comes back as it was.
 */
import { designBrief, expandDesignAuthoringDocument, hasDesignAuthoring, hasDesignFlow, hasDesignResponsive, stageDesignDocument, createDesignLayoutEvaluator, createDesignLayoutMeasurer, measureDesignText, textMeasureSpecOfRow, type DesignAuthoringNote } from '@lolly/engine';
import type { ResolvedSizeEntryV1 } from '@lolly-tools/core/size-sets-v1';
import type { DesignInputV1, DesignTextRecipeV1 } from '@lolly-tools/core/design-tool-v1';
import { readFile } from 'node:fs/promises';
import { refused } from './exit-codes.ts';

export interface LoweredDocumentV1 {
  /** Every input value the document carries, `boxes` lowered and `$styles` / `$theme` taken off. */
  values: Record<string, unknown>;
  rows: Record<string, unknown>[];
  notes: DesignAuthoringNote[];
  /** False when the document carried no authoring key: `values` is then the document's own. */
  expanded: boolean;
  inputs: DesignInputV1[];
  recipes: DesignTextRecipeV1[];
}

/** The design brief authored text styles resolve in, or null when no design system is found. */
export async function authoringBrief(flags: { file?: string; theme?: string }): Promise<unknown | null> {
  const { briefSource } = await import('./system.ts');
  const { readBriefCatalogFor } = await import('@lolly-tools/node-shell/design-brief');
  const { doc, origin } = await briefSource(flags as never);
  if (!doc) return null;
  return designBrief(doc, readBriefCatalogFor(origin?.kind, doc), flags.theme ? { theme: flags.theme } : {});
}

/**
 * A Design document in any accepted shape (a rows array, `{boxes}`, `{values: {boxes}}`,
 * a saved session) with its authoring lowered. A key that cannot be lowered is refused
 * (exit 4, `AUTHORING_INVALID`) with its JSON pointer, as `lolly package` refuses such a key.
 */
export async function lowerDesignDocument(
  doc: unknown,
  opts: { file?: string; theme?: string; member?: string; relation?: string; relationKit?: unknown; what?: string; fields?: Record<string, unknown>; size?: ResolvedSizeEntryV1; samplesOnly?: boolean; flowItems?: Record<string, unknown>[] } = {},
): Promise<LoweredDocumentV1> {
  const brief = hasDesignAuthoring(doc) ? await authoringBrief(opts) : null;
  try {
    // A `$flow` grid is staged too, with or without `$responsive`: its page decides its columns.
    if (hasDesignResponsive(doc) || hasDesignFlow(doc)) {
      const { loadLayoutKernel } = await import('@lolly-tools/node-shell/layout-kernel-node');
      const { createNodeTextShaper, measureFontsFromBrief } = await import('@lolly-tools/node-shell/text-measure');
      const fonts = measureFontsFromBrief(brief), shaper = createNodeTextShaper();
      const evaluate = createDesignLayoutEvaluator(await loadLayoutKernel(), createDesignLayoutMeasurer(shaper, fonts, JSON.stringify(fonts), undefined, true));
      const result = await stageDesignDocument(doc, opts.size, {
        brief, fields: opts.fields, ...(opts.theme ? { theme: opts.theme } : {}), ...(opts.flowItems ? { flowItems: opts.flowItems } : {}),
        layout: { evaluate: request => evaluate(request.boxes, request.tracks) },
        measure: row => measureDesignText(textMeasureSpecOfRow(row, fonts), shaper),
      });
      if (result.findings.length && !opts.samplesOnly) throw refused(result.findings.map(finding => `Size ${finding.size}, layer ${finding.id}, ${finding.code}: ${finding.message}`).join('\n'), 'SIZE_REFUSED');
      return result;
    }
    return expandDesignAuthoringDocument(doc, {
      brief,
      fields: opts.fields,
      ...(opts.theme ? { theme: opts.theme } : {}),
      ...(opts.member ? { member: opts.member } : {}),
      ...(opts.relation ? { relation: opts.relation } : {}),
      ...(opts.relationKit !== undefined ? { relationKit: opts.relationKit } : {}),
    });
  } catch (err) {
    throw refused(`${opts.what ? `${opts.what}: ` : ''}${authoringErrorMessage(err)}`, 'AUTHORING_INVALID');
  }
}

/** Keep the app's retained-value notice out of terminal refusals. */
export function authoringErrorMessage(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).replace(/ The full value has been kept\./g, '');
}

/** Explicit field flags override values from the JSON row, before validation. */
export async function designFieldValues(flags: Record<string, string>, inputs: DesignInputV1[] = []): Promise<Record<string, unknown> | undefined> {
  const pairs = Object.entries(flags).filter(([key]) => key.startsWith('field.'));
  if (flags.fields === undefined && !pairs.length) return undefined;
  let values: Record<string, unknown> = {};
  if (flags.fields !== undefined) {
    let parsed: unknown;
    try { parsed = JSON.parse(await readFile(flags.fields, 'utf8')); }
    catch (error) { throw refused(`--fields: ${error instanceof Error ? error.message : String(error)}`, 'AUTHORING_INVALID'); }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw refused('--fields: expected an object of field values.', 'AUTHORING_INVALID');
    values = { ...parsed };
  }
  return Object.fromEntries([...Object.entries(values), ...pairs.map(([key, value]) => [key.slice('field.'.length), inputs.some(field => field.input.id === key.slice('field.'.length) && field.input.type === 'number') && value.trim() !== '' ? Number(value) : value])]);
}

/** One line per authoring note, for stderr. */
export function authoringNoteLines(notes: readonly DesignAuthoringNote[]): string[] {
  return notes.map((n) => `ℹ ${n.path || '/'}: ${n.message}`);
}

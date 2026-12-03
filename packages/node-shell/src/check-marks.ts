// SPDX-License-Identifier: MPL-2.0
/**
 * Marks measured in every theme a check covers: a partner kit's marks against its rules
 * (plans/82 M8) and a design system's own marks against its mark rules (plan 381). A
 * finding the same in every theme is listed once; one that differs says its theme.
 * Findings are reviews and block nothing.
 */
import { checkFindingFromBrand, checkOwnMarks, guestRecolourFrom } from '@lolly/engine';
import type { DesignBriefCatalogV1, GuestMarkMeasure, GuestMarkReport, designLayerLookup } from '@lolly/engine';
import type { CheckFindingV1 } from '@lolly-tools/core/check-v1';

/** One theme a document is checked in, with its boxes and how it paints a linked colour. */
export interface MarkThemeRun {
  theme: string | undefined;
  boxes: unknown;
  resolveColor?: ((value: string) => string | null) | undefined;
}

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
const RULE_WORDS = { 'min-size': 'minimum size', 'clear-space': 'clear space', treatment: 'treatments' } as const;

/** How a check measures a mark in this document: its unit, resolution and CSS, and the catalog's recolourings. */
export function markMeasureOf(values: Record<string, unknown>, catalog: DesignBriefCatalogV1 | null | undefined, guestLogoIds: readonly string[]): GuestMarkMeasure {
  const unit = typeof values.documentUnit === 'string' ? values.documentUnit : 'px';
  // A finite number, or a string of one: anything else in the file is read as absent.
  const rawDpi = values.documentDpi;
  const dpi = typeof rawDpi === 'number' ? rawDpi : typeof rawDpi === 'string' && rawDpi.trim() !== '' ? Number(rawDpi) : Number.NaN;
  return {
    guestLogoIds,
    unit,
    ...(Number.isFinite(dpi) && dpi > 0 ? { dpi } : {}),
    // A recoloured mark is judged by the catalog's own theme and treatment colours.
    recolour: guestRecolourFrom(catalog ?? null),
    // The document's own CSS can restyle a layer, so the check is told the document has some.
    ...(typeof values.customCss === 'string' ? { customCss: values.customCss } : {}),
  };
}

/** The findings and the not-measured sentences of one check run in several themes. */
export function markRunFindings(
  runs: ReadonlyArray<{ theme: string | undefined; report: GuestMarkReport }>,
  lookup: ReturnType<typeof designLayerLookup>,
): { findings: CheckFindingV1[]; notMeasured: string[] } {
  const several = runs.length > 1;
  const inEvery = (has: (report: GuestMarkReport) => boolean): boolean => runs.every((run) => has(run.report));
  const findings: CheckFindingV1[] = [];
  const notMeasured: string[] = [];
  for (const [n, run] of runs.entries()) {
    for (const f of run.report.findings) {
      const shared = inEvery((r) => r.findings.some((g) => g.id === f.id));
      const finding = checkFindingFromBrand(f, lookup);
      if (!shared) findings.push(several && run.theme ? { ...finding, theme: run.theme } : finding);
      else if (n === 0) findings.push(finding);
    }
    for (const note of run.report.notMeasured) {
      const shared = inEvery((r) => r.notMeasured.includes(note));
      if (!shared) notMeasured.push(several && run.theme ? `in the ${run.theme} theme, ${note}` : note);
      else if (n === 0) notMeasured.push(note);
    }
  }
  return { findings, notMeasured };
}

/** "against its minimum size and clear space", or ", which states no rules". */
export function markRuleText(rules: GuestMarkReport['checked']['rules']): string {
  const words = rules.map((r) => RULE_WORDS[r]);
  return words.length ? ` against its ${words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0]}` : ', which states no rules';
}

/**
 * The design system's own marks against its mark rules, in every theme checked. Null when the
 * design system states no mark rules for any of its logos, so a check of any other design
 * system reads as it did.
 */
export function ownMarkFindings(
  values: Record<string, unknown>,
  designSystem: unknown,
  lookup: ReturnType<typeof designLayerLookup>,
  catalog: DesignBriefCatalogV1 | null | undefined,
  themes: readonly MarkThemeRun[],
  guestLogoIds: readonly string[],
): { findings: CheckFindingV1[]; note: string } | null {
  const measure = markMeasureOf(values, catalog, guestLogoIds);
  const runs: Array<{ theme: string | undefined; report: GuestMarkReport }> = [];
  let label = '';
  for (const { theme, boxes, resolveColor } of themes) {
    const report = checkOwnMarks(boxes, designSystem, { ...measure, ...(theme ? { theme } : {}), ...(resolveColor ? { resolveColor } : {}) });
    if (!report) return null;
    label ||= report.label;
    runs.push({ theme, report });
  }
  const first = runs[0]?.report;
  if (!first) return null;
  const { findings, notMeasured } = markRunFindings(runs, lookup);
  const notes = [`Mark rules of ${label}: measured ${plural(first.checked.marks, 'mark')}${markRuleText(first.checked.rules)}.`];
  if (notMeasured.length) notes.push(`Not measured: ${notMeasured.join('; ')}.`);
  return { findings, note: notes.join(' ') };
}

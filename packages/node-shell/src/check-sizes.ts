// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly check` on a responsive Design document (`$responsive`, `$when`). The stored
 * layers such a document describes depend on the size asked for, so the document is
 * staged first (`stageDesignDocument`, the staging `lolly run design --size` runs) and
 * each staged document is then checked by every family, as a fixed document is.
 *
 * The sizes are the ones the caller gives, else the document's own reference size.
 * Every finding carries `size`, the id of the size its layers were staged at. A size
 * the template refuses (outside what the template serves, text with no room) gives
 * the staging's own findings as errors for that size, and the other sizes are still
 * checked.
 */
import {
  createDesignLayoutEvaluator,
  createDesignLayoutMeasurer,
  createTokenSet,
  designBrief,
  hasDesignFlow,
  hasDesignResponsive,
  measureDesignText,
  stageDesignDocument,
  textMeasureSpecOfRow,
} from '@lolly/engine';
import type { ResolvedSizeEntryV1 } from '@lolly-tools/core/size-sets-v1';
import type { CheckExitCodeV1, CheckFamily, CheckFamilyStateV1, CheckFindingV1, CheckOutcomeV1, CheckReportV1 } from '@lolly-tools/core/check-v1';
import type { CheckFileOptionsV1 } from './check.ts';

type Row = Record<string, unknown>;
const record = (value: unknown): value is Row => !!value && typeof value === 'object' && !Array.isArray(value);
const FAMILIES: readonly CheckFamily[] = ['structure', 'render', 'brand', 'verify', 'fidelity'];
/** The worst outcome first: a crash, a missing browser tier, a refusal, a review, clean. */
const WORST_FIRST: readonly CheckExitCodeV1[] = [1, 3, 4, 5, 0];

/**
 * The document when the bytes are JSON that carries `$responsive`, or a `$flow` grid
 * (plan 377, whose pages are known only once it is staged), else null.
 */
export function responsiveDocumentOf(bytes: Uint8Array): Row | null {
  // Cheap refusal first: most documents checked are not responsive.
  let text: string;
  try { text = new TextDecoder().decode(bytes); } catch { return null; }
  if (!text.includes('$responsive') && !text.includes('$flow')) return null;
  let doc: unknown;
  try { doc = JSON.parse(text); } catch { return null; }
  return record(doc) && (hasDesignResponsive(doc) || hasDesignFlow(doc)) ? doc : null;
}

/** The label a size is reported under: its id, as a staging refusal gives. */
function referenceLabel(doc: Row): string {
  const holder = record(doc.values) ? doc.values : doc;
  if (!hasDesignResponsive(doc)) {
    // A flowing document with no `$responsive` is checked at its artboard's own size.
    const boxes = Array.isArray(holder.boxes) ? holder.boxes.filter(record) : [];
    const frame: Row = boxes.find(row => row.$artboard === true || row.kind === 'frame') ?? {};
    return `${Math.round(Number(frame.w) * 100) / 100}x${Math.round(Number(frame.h) * 100) / 100}`;
  }
  const responsive = record(holder.$responsive) ? holder.$responsive : record(doc.$responsive) ? doc.$responsive : {};
  const reference = Array.isArray(responsive.reference) ? responsive.reference : [];
  return `${Number(reference[0])}x${Number(reference[1])}`;
}

/** A staging code in the form a check code takes: `responsive.minType` as `responsive.min-type`. */
const kebab = (code: string): string => code.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);

interface SizedReport { label: string; report?: CheckReportV1; refused?: CheckFindingV1[] }

/** The staged values as a document the check reads, with the theme choice the source was saved in. */
function stagedBytes(doc: Row, values: Row): Uint8Array {
  const holder = record(doc.values) ? doc.values : doc;
  const selection = holder.__tokenSelection ?? doc.__tokenSelection;
  return new TextEncoder().encode(JSON.stringify({ values: { ...(selection !== undefined ? { __tokenSelection: selection } : {}), ...values } }));
}

/**
 * Check a responsive document at each size. `check` is `checkFile` itself, called on
 * each staged document with no sizes.
 */
export async function checkResponsiveDocument(
  doc: Row,
  bytes: Uint8Array,
  name: string,
  opts: CheckFileOptionsV1,
  check: (bytes: Uint8Array, name: string, opts: CheckFileOptionsV1) => Promise<CheckReportV1>,
  sha256: (bytes: Uint8Array) => string,
): Promise<CheckReportV1> {
  const { sizes: _sizes, ...rest } = opts;
  const ds = opts.designSystem ?? null;
  const firstTheme = opts.theme ?? (Array.isArray(opts.themes) ? opts.themes[0] : undefined);
  let brief: unknown = null;
  let tokens: ReturnType<typeof createTokenSet> | null = null;
  if (ds) {
    try { brief = designBrief(ds.doc, opts.catalog ?? null, firstTheme ? { theme: firstTheme } : {}); } catch { brief = null; }
    try { tokens = createTokenSet(ds.doc, firstTheme ? { theme: firstTheme } : {}); } catch { tokens = null; }
  }
  const { loadLayoutKernel } = await import('./layout-kernel-node.ts');
  const { createNodeTextShaper, measureFontsFromBrief } = await import('./text-measure.ts');
  const fonts = measureFontsFromBrief(brief), shaper = createNodeTextShaper();
  const evaluate = createDesignLayoutEvaluator(await loadLayoutKernel(), createDesignLayoutMeasurer(shaper, fonts, JSON.stringify(fonts), undefined, true));
  const asked: Array<ResolvedSizeEntryV1 | undefined> = opts.sizes?.length ? [...opts.sizes] : [undefined];
  const runs: SizedReport[] = [];
  for (const size of asked) {
    const label = size?.id ?? referenceLabel(doc);
    let staged: Awaited<ReturnType<typeof stageDesignDocument>>;
    try {
      staged = await stageDesignDocument(doc, size, {
        brief,
        ...(firstTheme ? { theme: firstTheme } : {}),
        ...(tokens ? { tokens } : {}),
        ...(opts.themes !== undefined ? { themes: opts.themes } : {}),
        layout: { evaluate: request => evaluate(request.boxes, request.tracks) },
        measure: row => measureDesignText(textMeasureSpecOfRow(row, fonts), shaper),
      });
    } catch (error) {
      // Keys that cannot be read are the same at every size: the plain check reports their path once.
      return check(bytes, name, { ...rest, stagingError: error instanceof Error ? error.message : String(error) });
    }
    if (staged.findings.length) {
      runs.push({
        label,
        refused: staged.findings.map((finding): CheckFindingV1 => ({
          code: `design.${kebab(finding.code)}`,
          family: 'structure',
          severity: 'error',
          message: finding.message,
          ...(finding.id ? { layerId: finding.id } : {}),
          size: label,
          suggestion: 'Change the template so the layer has room at this size, or leave the size out of what the template serves.',
          origin: { checker: 'design-authoring', id: kebab(finding.code) },
        })),
      });
      continue;
    }
    const report = await check(stagedBytes(doc, staged.values), name, rest);
    const notes = staged.notes.map((note): CheckFindingV1 => ({
      code: `design.${note.code}`, family: 'structure', severity: 'info', message: note.message,
      path: note.path.replace(/^\/values(?=\/|$)/, '') || '/', origin: { checker: 'design-authoring', id: note.code },
    }));
    runs.push({ label, report: { ...report, findings: [...notes, ...report.findings].map(finding => ({ ...finding, size: label })) } });
  }

  const findings = runs.flatMap(run => run.refused ?? run.report!.findings);
  const families = {} as Record<CheckFamily, CheckFamilyStateV1>;
  for (const family of FAMILIES) {
    const states = runs.map(run => run.report?.families[family]);
    const ran = states.filter((state): state is CheckFamilyStateV1 => !!state);
    const state: CheckFamilyStateV1['state'] =
      ran.find(s => s.state === 'failed')?.state ?? ran.find(s => s.state === 'ran')?.state ?? ran[0]?.state ??
      (family === 'structure' ? 'ran' : 'skipped');
    const reason = runs.map((run, index) => {
      const own = states[index];
      if (!own) return `At ${run.label}: ${family === 'structure' ? 'the template could not be staged.' : 'not checked, because the template could not be staged at this size.'}`;
      return `At ${run.label}: ${own.reason ?? own.state}`;
    }).join(' ');
    const count = (severity: 'error' | 'warn' | 'info'): number => findings.filter(f => f.family === family && f.severity === severity).length;
    families[family] = { state, reason, error: count('error'), warn: count('warn'), info: count('info') };
  }
  const outcomes: Array<{ outcome: CheckOutcomeV1; exitCode: CheckExitCodeV1 }> = runs.map(run =>
    run.report ? { outcome: run.report.outcome, exitCode: run.report.exitCode } : { outcome: 'refused', exitCode: 4 });
  const worst = WORST_FIRST.map(code => outcomes.find(o => o.exitCode === code)).find(Boolean) ?? outcomes[0]!;
  const first = runs.find(run => run.report)?.report;
  const summary = {
    error: findings.filter(f => f.severity === 'error').length,
    warn: findings.filter(f => f.severity === 'warn').length,
    info: findings.filter(f => f.severity === 'info').length,
  };
  return {
    format: 'lolly-check',
    version: 1,
    input: { ...(first?.input ?? { kind: 'design', name }), sha256: sha256(bytes) },
    outcome: worst.outcome,
    exitCode: worst.exitCode,
    strict: opts.strict === true,
    families,
    summary,
    findings,
    ...(first?.fidelity ? { fidelity: first.fidelity } : {}),
    ...(first && first.designSystem !== undefined
      ? { designSystem: first.designSystem }
      : { designSystem: ds ? { origin: ds.origin, ...(ds.profile ? { profile: ds.profile } : {}), ...(ds.tokensAsset ? { tokensAsset: ds.tokensAsset } : {}) } : null }),
  };
}

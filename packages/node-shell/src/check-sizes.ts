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
  designFieldLongestValues,
  designSweepSizes,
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
 * Stages a responsive or flowing document at a size, in the design system and theme a
 * check reads, as `lolly check` does: shared with the MCP looking tools.
 */
export async function designStager(
  doc: Row,
  opts: Pick<CheckFileOptionsV1, 'designSystem' | 'catalog' | 'theme' | 'themes'>,
): Promise<(size: ResolvedSizeEntryV1 | undefined, fields?: Record<string, unknown>) => ReturnType<typeof stageDesignDocument>> {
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
  return (size, fields) => stageDesignDocument(doc, size, {
    brief,
    ...(firstTheme ? { theme: firstTheme } : {}),
    ...(tokens ? { tokens } : {}),
    ...(opts.themes !== undefined ? { themes: opts.themes } : {}),
    ...(fields ? { fields } : {}),
    layout: { evaluate: request => evaluate(request.boxes, request.tracks) },
    measure: row => measureDesignText(textMeasureSpecOfRow(row, fonts), shaper),
  });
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
  const { sizes: _sizes, limits: _limits, sweep: _sweep, onStaged: _onStaged, ...rest } = opts;
  const ds = opts.designSystem ?? null;
  const stage = await designStager(doc, opts);
  // Plan 377: the sweep's sizes follow the sizes asked, and `--limits` stages each size twice.
  const sweep = opts.sweep ? designSweepSizes(doc, opts.sizes ?? []) : null;
  const asked: Array<ResolvedSizeEntryV1 | undefined> = [...(opts.sizes?.length ? opts.sizes : [undefined]), ...(sweep?.sizes ?? [])];
  const marked = (fieldValues: 'samples' | 'longest') => (finding: CheckFindingV1): CheckFindingV1 => (opts.limits ? { ...finding, fieldValues } : finding);
  const refusals = (findings: Awaited<ReturnType<typeof stage>>['findings'], label: string, fieldValues: 'samples' | 'longest'): CheckFindingV1[] =>
    findings.map((finding): CheckFindingV1 => marked(fieldValues)({
      code: `design.${kebab(finding.code)}`,
      family: 'structure',
      severity: 'error',
      message: finding.message,
      ...(finding.id ? { layerId: finding.id } : {}),
      size: label,
      suggestion: fieldValues === 'longest'
        ? 'Change the template so the layer has room for the longest value its field allows, or lower the field\'s max.'
        : 'Change the template so the layer has room at this size, or leave the size out of what the template serves.',
      origin: { checker: 'design-authoring', id: kebab(finding.code) },
    }));
  const runs: SizedReport[] = [];
  const extra: CheckFindingV1[] = [];
  if (sweep?.unserved.length) {
    extra.push({
      code: 'design.sweep.unserved', family: 'structure', severity: 'info',
      message: `The sweep left out ${sweep.unserved.map(aspect => `${Math.round(aspect * 100) / 100}:1`).join(' and ')}, which this template does not serve.`,
      origin: { checker: 'design-authoring', id: 'sweep.unserved' },
    });
  }
  for (const [index, size] of asked.entries()) {
    const label = size?.id ?? referenceLabel(doc);
    let staged: Awaited<ReturnType<typeof stage>>;
    try {
      staged = await stage(size);
    } catch (error) {
      // Keys that cannot be read are the same at every size: the plain check reports their path once.
      return check(bytes, name, { ...rest, stagingError: error instanceof Error ? error.message : String(error) });
    }
    const longest = opts.limits ? designFieldLongestValues(staged.inputs) : null;
    if (longest && index === 0) {
      for (const id of longest.unbounded) extra.push(marked('longest')({
        code: 'design.field.unbounded', family: 'structure', severity: 'info',
        message: `Field "${id}" has no max, so it has no longest value; it was checked with its sample only.`,
        suggestion: 'Give the field a max in $fields, so a check can stage its longest value.',
        origin: { checker: 'design-authoring', id: 'field.unbounded' },
      }));
    }
    if (staged.findings.length) {
      const refused = refusals(staged.findings, label, 'samples');
      runs.push({ label, refused });
      opts.onStaged?.({ label, ...(size ? { size } : {}), fieldValues: 'samples', values: staged.values, findings: refused });
    } else {
      const report = await check(stagedBytes(doc, staged.values), name, rest);
      const notes = staged.notes.map((note): CheckFindingV1 => ({
        code: `design.${note.code}`, family: 'structure', severity: 'info', message: note.message,
        path: note.path.replace(/^\/values(?=\/|$)/, '') || '/', origin: { checker: 'design-authoring', id: note.code },
      }));
      const findings = [...notes, ...report.findings].map(finding => marked('samples')({ ...finding, size: label }));
      runs.push({ label, report: { ...report, findings } });
      opts.onStaged?.({ label, ...(size ? { size } : {}), fieldValues: 'samples', values: staged.values, findings });
    }
    // A size the template does not serve is refused the same way with any values.
    if (!longest || !Object.keys(longest.values).length || staged.findings.some(finding => finding.code.startsWith('responsive.serves'))) continue;
    let filled: Awaited<ReturnType<typeof stage>>;
    try {
      filled = await stage(size, longest.values);
    } catch (error) {
      extra.push(marked('longest')({
        code: 'design.authoring.invalid', family: 'structure', severity: 'error', size: label,
        message: error instanceof Error ? error.message : String(error), origin: { checker: 'design-authoring', id: 'authoring.invalid' },
      }));
      continue;
    }
    const found = refusals(filled.findings, label, 'longest');
    extra.push(...found);
    opts.onStaged?.({ label, ...(size ? { size } : {}), fieldValues: 'longest', values: filled.values, findings: found });
  }

  const findings = [...runs.flatMap(run => run.refused ?? run.report!.findings), ...extra];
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
  // A longest value that has no room refuses the template as a size would.
  if (extra.some(finding => finding.severity === 'error')) outcomes.push({ outcome: 'refused', exitCode: 4 });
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

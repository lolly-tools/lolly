// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly check <template.json> --proof=proof.pdf` (plan 377): every size the check
 * staged, drawn on one sheet with its findings beside it (`designProofSheet`), then
 * exported as any Design document is, in the design system the check used. The file's
 * extension gives the format: PDF, SVG or PNG.
 */
import type { CheckStagedSizeV1 } from '@lolly-tools/node-shell/check';
import { refused, usageError } from './exit-codes.ts';

const FORMATS = ['pdf', 'svg', 'png'];
/** Findings that mean staging stopped before a layout, so there is nothing staged to draw. */
const NOT_LAID_OUT = /^design\.(responsive\.serves|layout|flow)\./;

/** The format of a proof path, refused before the check runs when it is not one a proof is written in. */
export function proofFormat(path: string): string {
  if (!path || path === '1' || path === 'true') throw usageError('--proof needs a file: write --proof=proof.pdf.', 'MISSING_FLAG_VALUE');
  if (path === '-') throw usageError('--proof writes a file, not standard output.', 'BAD_FLAG_VALUE');
  const format = /\.([a-z]+)$/i.exec(path)?.[1]?.toLowerCase() ?? '';
  if (!FORMATS.includes(format)) throw usageError(`--proof writes ${FORMATS.join(', ')}; give the file one of those extensions.`, 'BAD_FLAG_VALUE');
  return format;
}

function px(value: number, unit: string): number {
  const perInch: Record<string, number> = { px: 96, in: 1, mm: 25.4, cm: 2.54, pt: 72, pc: 6 };
  return unit === 'px' ? value : (value / (perInch[unit] ?? 96)) * 96;
}

/**
 * A picture drawn by another Lolly tool (a code, a chart) baked to a data URL, as
 * `lolly run design --document` bakes one for a staged document: the export that draws
 * the sheet without a browser reads only pictures it has the bytes of.
 */
async function bakeToolImages(rows: Array<Record<string, unknown>>): Promise<void> {
  const { isToolUrl } = await import('@lolly/engine');
  const ref = (row: Record<string, unknown>): string | undefined => {
    const image = typeof row.image === 'string' ? row.image : row.image && typeof row.image === 'object' ? (row.image as { id?: unknown }).id : undefined;
    return typeof image === 'string' && isToolUrl(image) ? image : undefined;
  };
  const drawn = rows.filter(row => ref(row));
  if (!drawn.length) return;
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><html><body><div id="canvas"></div></body></html>');
  const g = globalThis as Record<string, unknown>;
  const prev = { window: g.window, document: g.document, Element: g.Element };
  g.window = dom.window; g.document = dom.window.document; g.Element = dom.window.Element;
  try {
    const { createCliBridge } = await import('./bridge.ts');
    const { readProfile } = await import('./run.ts');
    const host = await createCliBridge({ dom: dom as never, profile: await readProfile(undefined) });
    const baked = new Map<string, string>();
    for (const row of drawn) {
      const url = ref(row)!;
      if (!baked.has(url)) {
        const rendered = await host.compose?.renderUrl?.(url, { _stack: ['design'] });
        if (!rendered?.url?.startsWith('data:')) throw refused(`--proof: layer ${String(row.id)}: the tool image could not be rendered.`, 'PROOF_UNWRITTEN');
        baked.set(url, rendered.url);
      }
      row.image = baked.get(url);
    }
  } finally {
    g.window = prev.window; g.document = prev.document; g.Element = prev.Element;
    dom.window.close();
  }
}

/** Write the proof sheet for the stagings a check made. */
export async function writeProof(path: string, staged: readonly CheckStagedSizeV1[], flags: Record<string, string>): Promise<void> {
  if (!staged.length) throw usageError('--proof draws the sizes a responsive or flowing Design document was staged at, and nothing was staged.', 'UNSUPPORTED_FLAG');
  const { designProofSheet } = await import('@lolly/engine');
  const sheet = designProofSheet(staged.map(run => {
    const size = run.size;
    const drawn = !run.findings.some(finding => NOT_LAID_OUT.test(finding.code));
    const [w, h] = /^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/.exec(run.label)?.slice(1).map(Number) ?? [0, 0];
    const dims = size ? `${size.width} x ${size.height} ${size.unit}` : `${w} x ${h} px`;
    const name = size?.label ? `${size.label} (${run.label})` : /^[\d.]+x[\d.]+$/.test(run.label) ? '' : run.label;
    return {
      label: run.label,
      title: [name, dims, run.fieldValues === 'longest' ? 'longest values' : ''].filter(Boolean).join(', '),
      values: drawn ? run.values : null,
      width: size ? px(size.width, size.unit) : w!,
      height: size ? px(size.height, size.unit) : h!,
      findings: run.findings.filter(finding => finding.severity !== 'info').map(finding => ({
        severity: finding.severity === 'warn' ? 'review' : finding.severity, code: finding.code, message: finding.message,
        ...(finding.layerId ? { layerId: finding.layerId } : {}),
      })),
    };
  }));
  const { lowerDesignDocument } = await import('./authoring.ts');
  const lowered = await lowerDesignDocument(sheet, { what: '--proof', ...(flags.file ? { file: flags.file } : {}), ...(flags.theme ? { theme: flags.theme } : {}) });
  await bakeToolImages(lowered.rows);
  const { runToolCli } = await import('./run.ts');
  try {
    await runToolCli({ toolId: 'design', params: { ...(flags.file ? { file: flags.file } : {}) }, inputValues: lowered.values, outputPath: path, format: proofFormat(path), text: 'outline' });
  } catch (error) {
    throw refused(`--proof: ${(error as Error).message}`, 'PROOF_UNWRITTEN');
  }
}

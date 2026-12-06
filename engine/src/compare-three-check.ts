// SPDX-License-Identifier: MPL-2.0
/**
 * Calibrated three-check still-image comparator for Step 5 (`R9`, `C8`).
 *
 * Combines whole-image fuzz bands, fixture-declared region structural checks
 * (non-background ink coverage, mean channel delta, and ink centroid shift),
 * and semantic artifact checks that fail closed when `equality === 'undetermined'`.
 */

import type {
  ComparisonOptions,
  ComparisonResult,
  ComparisonSource,
} from '@lolly-tools/core/host-v1';
import { compareSources } from './compare.ts';

export interface RgbaImageInput {
  width: number;
  height: number;
  data: Uint8Array | Uint8ClampedArray;
}

export interface WholeImageFuzzBand {
  /** Per-channel tolerance in [0, 255] treated as identical at a pixel (default 0). */
  maxChannelDelta?: number;
  /** Minimum differing-pixel fraction in [0, 1] (default 0). */
  minDiffRatio?: number;
  /** Maximum differing-pixel fraction in [0, 1]. */
  maxDiffRatio: number;
  /** Optional cap on raw count of differing pixels. */
  maxDiffPixels?: number;
}

export interface DeclaredRegionSpec {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Background RGBA8 colour to measure ink against (defaults to fixture background or white). */
  backgroundRgba?: readonly [number, number, number, number];
  /** Per-channel distance above background to classify a pixel as ink (default 16). */
  inkThreshold?: number;
  /** Minimum non-background ink coverage fraction in [0, 1] inside the region. */
  minInkRatio?: number;
  /** Maximum non-background ink coverage fraction in [0, 1] inside the region. */
  maxInkRatio?: number;
  /** Maximum mean per-channel absolute delta in [0, 255] inside the region. */
  maxMeanDelta?: number;
  /** Maximum Euclidean shift in pixels between expected and actual ink centroids. */
  maxCentroidShiftPx?: number;
}

export type CompareInput =
  | ComparisonSource
  | string
  | {
      kind: 'text';
      text: string;
      id?: string;
      label?: string;
      bytes?: Uint8Array;
      fidelity?: ComparisonSource['fidelity'];
    }
  | {
      kind: 'structure';
      value: unknown;
      id?: string;
      label?: string;
      bytes?: Uint8Array;
      fidelity?: ComparisonSource['fidelity'];
    }
  | {
      kind: 'yaml';
      text: string;
      id?: string;
      label?: string;
      bytes?: Uint8Array;
      fidelity?: ComparisonSource['fidelity'];
    };

export interface ThreeCheckSemanticSpec {
  options?: ComparisonOptions;
  /** Optional structural/artifact predicate evaluated alongside `compareSources`. */
  predicate?: (actual: CompareInput, expected: CompareInput) => boolean | { ok: boolean; message?: string };
  /** Require `artifactSource` or `predicate` to be supplied, failing closed when absent. */
  required?: boolean;
  /** Explicit reason when semantic comparison does not apply to a fixture. */
  skipReason?: string;
}

export interface ThreeCheckFixtureSpec {
  id: string;
  band: WholeImageFuzzBand;
  regions: readonly DeclaredRegionSpec[];
  backgroundRgba?: readonly [number, number, number, number];
  /** Explicit reason if `regions` is intentionally empty (`C8`). */
  regionsSkipReason?: string;
  semantic?: ThreeCheckSemanticSpec;
}

export interface WholeImageCheckResult {
  passed: boolean;
  diffPixels: number;
  totalPixels: number;
  diffRatio: number;
  maxObservedChannelDelta: number;
  message?: string;
}

export interface RegionCheckMeasurement {
  id: string;
  passed: boolean;
  inkRatio: number;
  expectedInkRatio: number;
  meanDelta: number;
  expectedCentroid: { cx: number; cy: number } | null;
  actualCentroid: { cx: number; cy: number } | null;
  centroidShiftPx: number | null;
  failures: string[];
}

export interface RegionsCheckResult {
  passed: boolean;
  ran: boolean;
  regions: RegionCheckMeasurement[];
  message?: string;
}

export interface SemanticCheckResult {
  passed: boolean;
  ran: boolean;
  equality?: ComparisonResult['equality'];
  comparison?: ComparisonResult;
  message?: string;
}

export interface ThreeCheckVerdict {
  fixtureId: string;
  passed: boolean;
  wholeImage: WholeImageCheckResult;
  regions: RegionsCheckResult;
  semantic: SemanticCheckResult;
  untestedChecks: Array<'regions' | 'semantic'>;
  failures: string[];
}

const DEFAULT_BG: readonly [number, number, number, number] = [255, 255, 255, 255];

function isComparisonSource(input: CompareInput): input is ComparisonSource {
  return (
    typeof input === 'object'
    && input !== null
    && 'identity' in input
    && 'content' in input
    && typeof (input as ComparisonSource).identity?.id === 'string'
  );
}

function toComparisonSource(input: CompareInput, role: 'expected' | 'actual'): ComparisonSource {
  if (isComparisonSource(input)) return input;
  if (typeof input === 'string') {
    return {
      identity: { id: role, kind: 'text', label: role },
      content: { kind: 'text', text: input },
    };
  }
  const identity = {
    id: input.id ?? role,
    kind: 'file' as const,
    label: input.label ?? role,
  };
  if (input.kind === 'text') {
    return {
      identity,
      content: { kind: 'text', text: input.text },
      ...(input.bytes ? { bytes: input.bytes } : {}),
      ...(input.fidelity ? { fidelity: input.fidelity } : {}),
    };
  }
  if (input.kind === 'yaml') {
    return {
      identity,
      content: { kind: 'yaml', text: input.text },
      ...(input.bytes ? { bytes: input.bytes } : {}),
      ...(input.fidelity ? { fidelity: input.fidelity } : {}),
    };
  }
  return {
    identity,
    content: { kind: 'structure', value: input.value },
    ...(input.bytes ? { bytes: input.bytes } : {}),
    ...(input.fidelity ? { fidelity: input.fidelity } : {}),
  };
}

function validImage(img: RgbaImageInput): boolean {
  return (
    Boolean(img)
    && Number.isInteger(img.width)
    && Number.isInteger(img.height)
    && img.width > 0
    && img.height > 0
    && (img.data instanceof Uint8Array || img.data instanceof Uint8ClampedArray)
    && img.data.length === img.width * img.height * 4
  );
}

function evaluateWholeImage(
  band: WholeImageFuzzBand,
  expected: RgbaImageInput,
  actual: RgbaImageInput,
): WholeImageCheckResult {
  if (!validImage(expected) || !validImage(actual)) {
    return {
      passed: false,
      diffPixels: 0,
      totalPixels: 0,
      diffRatio: 1,
      maxObservedChannelDelta: 255,
      message: 'Expected and actual RGBA buffers must have positive integer dimensions and width * height * 4 bytes.',
    };
  }
  if (expected.width !== actual.width || expected.height !== actual.height) {
    return {
      passed: false,
      diffPixels: expected.width * expected.height,
      totalPixels: expected.width * expected.height,
      diffRatio: 1,
      maxObservedChannelDelta: 255,
      message: `Image dimensions differ: expected ${expected.width}x${expected.height}, got ${actual.width}x${actual.height}.`,
    };
  }

  const minRatio = band.minDiffRatio ?? 0;
  const maxRatio = band.maxDiffRatio;
  if (!Number.isFinite(minRatio) || !Number.isFinite(maxRatio) || minRatio < 0 || maxRatio < minRatio || maxRatio > 1) {
    return {
      passed: false,
      diffPixels: 0,
      totalPixels: expected.width * expected.height,
      diffRatio: 0,
      maxObservedChannelDelta: 0,
      message: 'Invalid whole-image fuzz band bounds.',
    };
  }

  const channelTol = band.maxChannelDelta ?? 0;
  const totalPixels = expected.width * expected.height;
  const eData = expected.data;
  const aData = actual.data;
  let diffPixels = 0;
  let maxObserved = 0;

  for (let p = 0; p < totalPixels; p++) {
    const off = p * 4;
    const dr = Math.abs(eData[off]! - aData[off]!);
    const dg = Math.abs(eData[off + 1]! - aData[off + 1]!);
    const db = Math.abs(eData[off + 2]! - aData[off + 2]!);
    const da = Math.abs(eData[off + 3]! - aData[off + 3]!);
    const dMax = Math.max(dr, dg, db, da);
    if (dMax > maxObserved) maxObserved = dMax;
    if (dMax > channelTol) diffPixels++;
  }

  const diffRatio = diffPixels / totalPixels;
  const withinRatio = diffRatio >= minRatio && diffRatio <= maxRatio;
  const withinCount = band.maxDiffPixels === undefined || diffPixels <= band.maxDiffPixels;
  const passed = withinRatio && withinCount;

  return {
    passed,
    diffPixels,
    totalPixels,
    diffRatio,
    maxObservedChannelDelta: maxObserved,
    ...(passed
      ? {}
      : {
          message: `Whole-image diffRatio ${diffRatio.toFixed(6)} (${diffPixels}/${totalPixels} px) outside band [${minRatio}, ${maxRatio}]${band.maxDiffPixels !== undefined ? ` (maxDiffPixels ${band.maxDiffPixels})` : ''}.`,
        }),
  };
}

function measureRegion(
  spec: DeclaredRegionSpec,
  defaultBg: readonly [number, number, number, number],
  expected: RgbaImageInput,
  actual: RgbaImageInput,
): RegionCheckMeasurement {
  const failures: string[] = [];
  const { x, y, w, h } = spec;
  if (
    !spec.id
    || !Number.isInteger(x)
    || !Number.isInteger(y)
    || !Number.isInteger(w)
    || !Number.isInteger(h)
    || x < 0
    || y < 0
    || w <= 0
    || h <= 0
    || x + w > expected.width
    || y + h > expected.height
  ) {
    return {
      id: spec.id || '<unnamed>',
      passed: false,
      inkRatio: 0,
      expectedInkRatio: 0,
      meanDelta: 255,
      expectedCentroid: null,
      actualCentroid: null,
      centroidShiftPx: null,
      failures: [`Region "${spec.id || '<unnamed>'}" has out-of-bounds or invalid integer coordinates.`],
    };
  }

  const bg = spec.backgroundRgba ?? defaultBg;
  const inkThreshold = spec.inkThreshold ?? 16;
  const area = w * h;
  const stride = expected.width * 4;
  const eData = expected.data;
  const aData = actual.data;

  let expInkCount = 0;
  let actInkCount = 0;
  let expSumX = 0;
  let expSumY = 0;
  let actSumX = 0;
  let actSumY = 0;
  let channelDeltaSum = 0;

  for (let ry = 0; ry < h; ry++) {
    const rowBase = (y + ry) * stride + x * 4;
    for (let rx = 0; rx < w; rx++) {
      const off = rowBase + rx * 4;
      const er = eData[off]!;
      const eg = eData[off + 1]!;
      const eb = eData[off + 2]!;
      const ea = eData[off + 3]!;
      const ar = aData[off]!;
      const ag = aData[off + 1]!;
      const ab = aData[off + 2]!;
      const aa = aData[off + 3]!;

      channelDeltaSum += Math.abs(er - ar) + Math.abs(eg - ag) + Math.abs(eb - ab) + Math.abs(ea - aa);

      const eBgDist = Math.max(
        Math.abs(er - bg[0]),
        Math.abs(eg - bg[1]),
        Math.abs(eb - bg[2]),
        Math.abs(ea - bg[3]),
      );
      if (eBgDist > inkThreshold) {
        expInkCount++;
        expSumX += rx + 0.5;
        expSumY += ry + 0.5;
      }

      const aBgDist = Math.max(
        Math.abs(ar - bg[0]),
        Math.abs(ag - bg[1]),
        Math.abs(ab - bg[2]),
        Math.abs(aa - bg[3]),
      );
      if (aBgDist > inkThreshold) {
        actInkCount++;
        actSumX += rx + 0.5;
        actSumY += ry + 0.5;
      }
    }
  }

  const expectedInkRatio = expInkCount / area;
  const inkRatio = actInkCount / area;
  const meanDelta = channelDeltaSum / (area * 4);
  const expectedCentroid = expInkCount > 0 ? { cx: expSumX / expInkCount, cy: expSumY / expInkCount } : null;
  const actualCentroid = actInkCount > 0 ? { cx: actSumX / actInkCount, cy: actSumY / actInkCount } : null;
  const centroidShiftPx =
    expectedCentroid && actualCentroid
      ? Math.hypot(actualCentroid.cx - expectedCentroid.cx, actualCentroid.cy - expectedCentroid.cy)
      : null;

  if (spec.minInkRatio !== undefined && inkRatio < spec.minInkRatio) {
    failures.push(`Region "${spec.id}" inkRatio ${inkRatio.toFixed(4)} is below minInkRatio ${spec.minInkRatio}.`);
  }
  if (spec.maxInkRatio !== undefined && inkRatio > spec.maxInkRatio) {
    failures.push(`Region "${spec.id}" inkRatio ${inkRatio.toFixed(4)} exceeds maxInkRatio ${spec.maxInkRatio}.`);
  }
  if (spec.maxMeanDelta !== undefined && meanDelta > spec.maxMeanDelta) {
    failures.push(`Region "${spec.id}" meanDelta ${meanDelta.toFixed(4)} exceeds maxMeanDelta ${spec.maxMeanDelta}.`);
  }
  if (spec.maxCentroidShiftPx !== undefined) {
    if (expectedCentroid === null && actualCentroid === null) {
      // Both blank inside region; centroid shift is zero.
    } else if (centroidShiftPx === null) {
      failures.push(`Region "${spec.id}" lost or gained all ink, leaving centroid comparison undefined.`);
    } else if (centroidShiftPx > spec.maxCentroidShiftPx) {
      failures.push(
        `Region "${spec.id}" centroid shift ${centroidShiftPx.toFixed(4)} px exceeds maxCentroidShiftPx ${spec.maxCentroidShiftPx} px.`,
      );
    }
  }

  return {
    id: spec.id,
    passed: failures.length === 0,
    inkRatio,
    expectedInkRatio,
    meanDelta,
    expectedCentroid,
    actualCentroid,
    centroidShiftPx,
    failures,
  };
}

/**
 * Evaluates all three still-image fidelity checks (`R9`, `C8`):
 * 1. Whole-image fuzz band (`[minDiffRatio ?? 0, maxDiffRatio]`).
 * 2. Fixture-declared region structural checks (ink coverage, mean channel delta, centroid shift).
 * 3. Semantic artifact check via `compareSources` + optional predicate, failing closed on `undetermined`.
 */
export function compareThreeChecks(
  fixture: ThreeCheckFixtureSpec,
  expectedRgba: RgbaImageInput,
  actualRgba: RgbaImageInput,
  artifactSource?: { expected: CompareInput; actual: CompareInput },
): ThreeCheckVerdict {
  const failures: string[] = [];
  const untestedChecks: Array<'regions' | 'semantic'> = [];

  // Check 1: Whole-image fuzz band
  const wholeImage = evaluateWholeImage(fixture.band, expectedRgba, actualRgba);
  if (!wholeImage.passed && wholeImage.message) {
    failures.push(wholeImage.message);
  }

  // Check 2: Declared region structural checks
  let regionsResult: RegionsCheckResult;
  if (!validImage(expectedRgba) || !validImage(actualRgba) || expectedRgba.width !== actualRgba.width || expectedRgba.height !== actualRgba.height) {
    regionsResult = {
      passed: false,
      ran: false,
      regions: [],
      message: 'Region checks could not run because RGBA inputs were invalid or mismatched in size.',
    };
    failures.push(regionsResult.message!);
  } else if (fixture.regions.length === 0) {
    untestedChecks.push('regions');
    if (fixture.regionsSkipReason && fixture.regionsSkipReason.trim().length > 0) {
      regionsResult = {
        passed: true,
        ran: false,
        regions: [],
        message: fixture.regionsSkipReason,
      };
    } else {
      regionsResult = {
        passed: false,
        ran: false,
        regions: [],
        message: 'Fixture declared zero regions without a regionsSkipReason.',
      };
      failures.push(regionsResult.message!);
    }
  } else {
    const defaultBg = fixture.backgroundRgba ?? DEFAULT_BG;
    const measured = fixture.regions.map((r) => measureRegion(r, defaultBg, expectedRgba, actualRgba));
    const regionFailures = measured.flatMap((m) => m.failures);
    failures.push(...regionFailures);
    regionsResult = {
      passed: regionFailures.length === 0,
      ran: true,
      regions: measured,
      ...(regionFailures.length > 0 ? { message: regionFailures.join(' ') } : {}),
    };
  }

  // Check 3: Semantic artifact check (fails closed on equality === 'undetermined')
  let semanticResult: SemanticCheckResult;
  const hasArtifactSource = Boolean(artifactSource);
  const hasPredicate = typeof fixture.semantic?.predicate === 'function';

  if (!hasArtifactSource && !hasPredicate) {
    untestedChecks.push('semantic');
    if (fixture.semantic?.required) {
      semanticResult = {
        passed: false,
        ran: false,
        message: 'Fixture requires a semantic artifact check, and no artifactSource or predicate was supplied.',
      };
      failures.push(semanticResult.message!);
    } else {
      semanticResult = {
        passed: true,
        ran: false,
        ...(fixture.semantic?.skipReason ? { message: fixture.semantic.skipReason } : {}),
      };
    }
  } else {
    let passed = true;
    const semFailures: string[] = [];
    let comparison: ComparisonResult | undefined;

    if (artifactSource) {
      comparison = compareSources({
        version: 1,
        before: toComparisonSource(artifactSource.expected, 'expected'),
        after: toComparisonSource(artifactSource.actual, 'actual'),
        ...(fixture.semantic?.options ? { options: fixture.semantic.options } : {}),
      });
      if (comparison.equality === 'undetermined') {
        passed = false;
        semFailures.push(
          `Semantic artifact check returned equality "undetermined" and fails closed (${comparison.limitations.join('; ') || 'incomplete comparison'}).`,
        );
      } else if (comparison.equality === 'different') {
        passed = false;
        semFailures.push(
          `Semantic artifact check found ${comparison.summary.total} difference(s) between expected and actual output.`,
        );
      }
    }

    if (hasPredicate && artifactSource) {
      const predOut = fixture.semantic!.predicate!(artifactSource.actual, artifactSource.expected);
      if (predOut === false) {
        passed = false;
        semFailures.push('Semantic artifact predicate returned false.');
      } else if (typeof predOut === 'object' && !predOut.ok) {
        passed = false;
        semFailures.push(predOut.message ?? 'Semantic artifact predicate failed.');
      }
    }

    failures.push(...semFailures);
    semanticResult = {
      passed,
      ran: true,
      ...(comparison ? { equality: comparison.equality, comparison } : {}),
      ...(semFailures.length > 0 ? { message: semFailures.join(' ') } : {}),
    };
  }

  return {
    fixtureId: fixture.id,
    passed: wholeImage.passed && regionsResult.passed && semanticResult.passed,
    wholeImage,
    regions: regionsResult,
    semantic: semanticResult,
    untestedChecks,
    failures,
  };
}

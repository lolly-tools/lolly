// SPDX-License-Identifier: MPL-2.0
import { designSelection, validateDesignValues } from '@lolly-tools/core/design-tool-v1';
import type { DesignToolPolicyV1 } from '@lolly-tools/core/design-tool-v1';
import { parseDimension, toCssPx } from '../units.ts';

export function assertDesignValues(policy: DesignToolPolicyV1, values: Record<string, unknown>, required = false): void {
  const issues = validateDesignValues(policy, values, required);
  if (issues.length) throw new Error(issues.map(i => i.message).join('\n'));
}

/** Refuse theme or colourway overrides on a fixed-theme or issued form (plan 386 M5). */
export function assertDesignTheme(
  policy: DesignToolPolicyV1,
  selection?: Record<string, string> | null,
  theme?: string | null,
): void {
  if (!policy.fixedTheme && !policy.issuer) return;
  const hasTheme = typeof theme === 'string' && theme.trim().length > 0;
  const hasSelection = !!selection && Object.keys(selection).length > 0;
  if (!hasTheme && !hasSelection) return;
  throw new Error(
    policy.issuer
      ? `This form is issued by ${policy.issuer.name}; its theme and colourway cannot be changed.`
      : 'This template has a fixed theme; its theme and colourway cannot be changed.',
  );
}

function orientationOf(width: number, height: number): 'landscape' | 'portrait' | 'square' {
  if (Math.abs(width - height) <= 0.001) return 'square';
  return width > height ? 'landscape' : 'portrait';
}

function sideToPx(value: number | string | undefined, unit: string): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return NaN;
    if (!unit || unit === 'px') return value;
    const dim = parseDimension(String(value), unit);
    return dim ? toCssPx(dim) : NaN;
  }
  const dim = parseDimension(value, unit);
  return dim ? toCssPx(dim) : NaN;
}

export function designExportSize(
  policy: DesignToolPolicyV1,
  values: Record<string, unknown>,
  format: string,
  width?: number | string,
  height?: number | string,
  unit = 'px',
): { width: number; height: number } {
  assertDesignValues(policy, values, true);
  if (!policy.formats.includes(format as 'png' | 'svg' | 'pdf')) throw new Error('This format is not enabled by the designer.');
  const selected = designSelection(policy, values);
  const variant = policy.variants.find(v => v.id === selected.variantId);
  if (!variant) throw new Error('The selected artboard is unavailable.');
  const reqW = sideToPx(width, unit);
  const reqH = sideToPx(height, unit);
  const w = reqW ?? (reqH === undefined ? variant.width : reqH * variant.width / variant.height);
  const h = reqH ?? w * variant.height / variant.width;
  if (![w, h].every(n => Number.isFinite(n) && n > 0)) throw new Error('Keep the artboard proportions chosen by the designer.');
  if ((policy.fixedOrientation || policy.issuer) && orientationOf(w, h) !== orientationOf(variant.width, variant.height)) {
    throw new Error(
      policy.issuer
        ? `This form is issued by ${policy.issuer.name} and refuses a different orientation.`
        : 'This template refuses a different orientation.',
    );
  }
  if (policy.responsive) {
    const [minAspect, maxAspect] = policy.responsive.serves.aspect;
    const aspect = w / h;
    if (aspect + 1e-6 < minAspect || aspect - 1e-6 > maxAspect) {
      throw new Error(`This template serves aspect ratios from ${minAspect} to ${maxAspect}; ${Math.round(aspect * 100) / 100} is outside that range.`);
    }
    if (Math.min(w, h) + 1e-6 < policy.responsive.serves.shortSide) {
      throw new Error(`This template needs a short side of at least ${policy.responsive.serves.shortSide}px.`);
    }
    return { width: w, height: h };
  }
  if (Math.abs(w / h - variant.width / variant.height) > 0.001) throw new Error('Keep the artboard proportions chosen by the designer.');
  return { width: w, height: h };
}

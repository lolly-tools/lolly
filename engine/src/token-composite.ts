// SPDX-License-Identifier: MPL-2.0
/** Supported DTCG composite fields. Unknown properties remain source data. */
export const TOKEN_COMPOSITE_FIELDS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  typography: { fontFamily: 'fontFamily', fontSize: 'dimension', fontWeight: 'fontWeight', letterSpacing: 'dimension', lineHeight: 'number' },
  shadow: { color: 'color', offsetX: 'dimension', offsetY: 'dimension', blur: 'dimension', spread: 'dimension' },
  border: { color: 'color', width: 'dimension', style: 'strokeStyle' },
  transition: { duration: 'duration', delay: 'duration', timingFunction: 'cubicBezier' },
  gradientStop: { color: 'color', position: 'number' },
  strokeStyle: { dashArray: 'dimension', lineCap: 'string' },
};

export const compositeElementType = (type: string | null): string | null => type === 'gradient' ? 'gradientStop' : type;

// Type spellings in tests/fixtures/tokens/tokens-studio/default-preset.json.
// Sizing follows https://docs.tokens.studio/manage-tokens/token-types/dimension/sizing.
const STUDIO_TYPES: Readonly<Record<string, string>> = {
  fontFamilies: 'fontFamily', fontWeights: 'fontWeight', fontSizes: 'dimension',
  lineHeights: 'number', letterSpacing: 'dimension', borderRadius: 'dimension',
  spacing: 'dimension', sizing: 'dimension', boxShadow: 'shadow',
  paragraphSpacing: 'dimension', borderWidth: 'dimension', opacity: 'number',
};
export const canonicalTokenType = (type: string | null): string | null =>
  type && Object.hasOwn(STUDIO_TYPES, type) ? STUDIO_TYPES[type]! : type;

/** A read projection; unknown fields and the caller's objects stay unchanged. */
export function canonicalCompositeValue(value: unknown, type: string | null, budget = { nodes: 0 }, depth = 0): unknown {
  if (++budget.nodes > 4096 || depth > 32) return value;
  if (type !== 'typography' && type !== 'shadow') return value;
  if (Array.isArray(value)) return value.map(v => canonicalCompositeValue(v, type, budget, depth + 1));
  if (!value || typeof value !== 'object') return value;
  const source = value as Record<string, unknown>;
  // Typography properties: https://docs.tokens.studio/manage-tokens/token-types/.
  // Family and size spellings also appear in tests/tokens.test.ts.
  const keys: Record<string, string> = type === 'typography'
    ? { fontFamilies: 'fontFamily', fontWeights: 'fontWeight', fontSizes: 'fontSize', lineHeights: 'lineHeight' }
    : { x: 'offsetX', y: 'offsetY' };
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(source)) {
    const next = Object.hasOwn(keys, key) ? keys[key]! : key;
    if (next !== key && Object.hasOwn(source, next)) continue;
    Object.defineProperty(out, next, { value: v, enumerable: true, configurable: true, writable: true });
  }
  if (type === 'shadow' && (source.type === 'innerShadow' || source.type === 'dropShadow') && !Object.hasOwn(source, 'inset')) {
    out.inset = source.type === 'innerShadow';
    delete out.type;
  }
  return out;
}

/** Reference expectations share the resolver's bounded field walk. */
export function tokenReferenceUses(value: unknown, type: string | null): { path: string; type: string | null }[] {
  const refs: { path: string; type: string | null }[] = [];
  let nodes = 0;
  function walk(v: unknown, expected: string | null, depth: number): void {
    if (++nodes > 4096 || depth > 32) return;
    if (typeof v === 'string' && /^\{[^{}]+\}$/.test(v)) refs.push({ path: v.slice(1, -1), type: expected });
    else if (Array.isArray(v)) for (const child of v) walk(child, compositeElementType(expected), depth + 1);
    else if (v && typeof v === 'object') for (const [key, child] of Object.entries(v)) {
      if (!key.startsWith('$')) walk(child, TOKEN_COMPOSITE_FIELDS[expected ?? '']?.[key] ?? null, depth + 1);
    }
  }
  walk(value, type, 0);
  return refs;
}

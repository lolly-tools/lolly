// SPDX-License-Identifier: MPL-2.0
/** Bounded arithmetic over token values. Source strings are never rewritten. */
export const TOKEN_MATH_LIMITS = Object.freeze({ length: 4096, nesting: 32, operands: 128, aliases: 32 });
export type TokenMathReason = 'length' | 'nesting' | 'operands' | 'alias-depth' | 'cycle' | 'missing-alias' | 'non-numeric-alias' | 'mixed-units' | 'division-by-zero' | 'non-finite' | 'syntax';
export type TokenMathResult = { ok: true; value: number | string } | { ok: false; reason: TokenMathReason };
type Unit = '' | 'px' | 'rem' | 'em' | '%';
type Quantity = { n: number; unit: Unit };
export type TokenMathLookup = (path: string) => { value: unknown; type: string | null } | undefined;
const numeric = (type: string | null): boolean => type === null || type === 'number' || type === 'dimension' || type === 'fontWeight';

/** Untyped values need an alias and arithmetic characters outside the braces. */
export function isTokenMath(value: unknown, type: string | null): value is string {
  if (typeof value !== 'string' || !numeric(type)) return false;
  const outside = value.replace(/\{[^{}]+\}/g, '');
  if (!/[+*/-]/.test(outside)) return false;
  if (type !== null) return true;
  return outside !== value && !/[^\d\s.+*/()%-]/.test(outside.replace(/px|rem|em/g, ''));
}

/** No evaluation of code, functions, conversions, powers or compound units. */
export function readTokenMath(value: unknown, lookup: TokenMathLookup = () => undefined): TokenMathResult {
  let operands = 0;
  let reason: TokenMathReason | undefined;
  const active = new Set<string>();
  const fail = (why: TokenMathReason): null => { reason ??= why; return null; };
  const operand = (): boolean => ++operands <= TOKEN_MATH_LIMITS.operands;
  const finite = (q: Quantity): Quantity | null => Number.isFinite(q.n) ? q : fail('non-finite');
  function read(raw: unknown, aliasDepth: number, nesting: number): Quantity | null {
    if (typeof raw === 'number') return operand() ? finite({ n: raw, unit: '' }) : fail('operands');
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const dim = raw as Record<string, unknown>;
      if (typeof dim.value === 'number' && ['px', 'rem', 'em', '%'].includes(String(dim.unit))) {
        return operand() ? finite({ n: dim.value, unit: dim.unit as Unit }) : fail('operands');
      }
    }
    if (typeof raw !== 'string') return fail('syntax');
    if (raw.length > TOKEN_MATH_LIMITS.length) return fail('length');
    const expression = raw;
    let pos = 0;
    const space = (): void => { while (pos < expression.length && !expression[pos]!.trim()) pos++; };
    const digit = (): boolean => pos < expression.length && expression[pos]! >= '0' && expression[pos]! <= '9';
    function primary(depth: number): Quantity | null {
      if (depth > TOKEN_MATH_LIMITS.nesting) return fail('nesting');
      space();
      const ch = expression[pos];
      if (ch === '+' || ch === '-') {
        pos++;
        const q = primary(depth + 1);
        return q ? { ...q, n: ch === '-' ? -q.n : q.n } : null;
      }
      if (ch === '(') {
        pos++;
        const q = sum(depth + 1);
        space();
        if (expression[pos++] !== ')') return fail('syntax');
        return q;
      }
      if (!operand()) return fail('operands');
      if (ch === '{') {
        const start = ++pos;
        while (pos < expression.length && expression[pos] !== '}' && expression[pos] !== '{') pos++;
        if (expression[pos] !== '}' || pos === start) return fail('syntax');
        const path = expression.slice(start, pos++);
        if (active.has(path)) return fail('cycle');
        if (aliasDepth >= TOKEN_MATH_LIMITS.aliases) return fail('alias-depth');
        const target = lookup(path);
        if (!target) return fail('missing-alias');
        if (!numeric(target.type)) return fail('non-numeric-alias');
        active.add(path);
        const result = read(target.value, aliasDepth + 1, depth);
        active.delete(path);
        return result;
      }
      const start = pos;
      while (digit()) pos++;
      if (expression[pos] === '.') { pos++; while (digit()) pos++; }
      if (pos === start || (pos === start + 1 && expression[start] === '.')) return fail('syntax');
      if (expression[pos] === 'e' || expression[pos] === 'E') {
        // An em unit is not an exponent.
        if (expression[pos + 1] !== 'm') {
          pos++;
          if (expression[pos] === '+' || expression[pos] === '-') pos++;
          if (!digit()) return fail('syntax');
          while (digit()) pos++;
        }
      }
      const n = Number(expression.slice(start, pos));
      let unit: Unit = '';
      for (const candidate of ['px', 'rem', 'em', '%'] as const) {
        if (expression.startsWith(candidate, pos)) { unit = candidate; pos += candidate.length; break; }
      }
      return finite({ n, unit });
    }
    function combine(a: Quantity, b: Quantity, op: string): Quantity | null {
      if (op === '+' || op === '-') {
        if (a.unit !== b.unit) return fail('mixed-units');
        return finite({ n: op === '+' ? a.n + b.n : a.n - b.n, unit: a.unit });
      }
      if (op === '*') {
        if (a.unit && b.unit) return fail('mixed-units');
        return finite({ n: a.n * b.n, unit: a.unit || b.unit });
      }
      if (b.n === 0) return fail('division-by-zero');
      if (b.unit && a.unit !== b.unit) return fail('mixed-units');
      return finite({ n: a.n / b.n, unit: b.unit ? '' : a.unit });
    }
    function product(depth: number): Quantity | null {
      let left = primary(depth);
      while (left) {
        space();
        const op = expression[pos];
        if (op !== '*' && op !== '/') break;
        pos++;
        const right = primary(depth);
        if (!right) return null;
        left = combine(left, right, op);
      }
      return left;
    }
    function sum(depth: number): Quantity | null {
      let left = product(depth);
      while (left) {
        space();
        const op = expression[pos];
        if (op !== '+' && op !== '-') break;
        pos++;
        const right = product(depth);
        if (!right) return null;
        left = combine(left, right, op);
      }
      return left;
    }
    const result = sum(nesting);
    space();
    return pos === expression.length ? result : fail('syntax');
  }
  const result = read(value, 0, 0);
  return result && !reason ? { ok: true, value: result.unit ? `${result.n}${result.unit}` : result.n } : { ok: false, reason: reason ?? 'syntax' };
}

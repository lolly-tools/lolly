// SPDX-License-Identifier: MPL-2.0
/**
 * Static reads of a tool's hooks.js, shared by the catalog scripts and `lolly tool check`.
 *
 * `analyseIsolation` lists the realm-bound globals the hooks reference, which a Worker
 * lacks. `analyseRequires` lists the optional host.* APIs the hooks call without
 * feature-detecting them, which is what a manifest's `requires` must list.
 * `analyseEffects` lists ambient nondeterminism, storage, network and dynamic-code
 * reaches so checks and future cache locks know whether a tool is statically pure.
 * All three read text only, so they run on a tool folder that is in no catalog.
 */
import { HOST_V1_OPTIONAL_APIS, type HostApiName } from '../../core/src/host-v1/apis.ts';

/** Globals a hook may touch in the page realm that a Worker does not have (or
 *  has with different semantics). Matched as identifiers, not substrings. */
export const REALM_BOUND_GLOBALS = [
  'document', 'window', 'DOMParser', 'XMLSerializer', 'Image', 'HTMLElement', 'HTMLCanvasElement',
  'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'localStorage', 'sessionStorage',
  'navigator', 'location', 'history', 'MutationObserver', 'ResizeObserver', 'IntersectionObserver',
  'CanvasRenderingContext2D', 'FontFace', 'matchMedia', 'devicePixelRatio', 'screen',
] as const;

export interface IsolationAnalysis {
  /** Realm-bound globals the hooks reference, with the first line each appears on. */
  realmBound: { name: string; line: number }[];
  clean: boolean;
}

/** Strip comments and string literals so a mention in prose is not a use. */
function codeOnly(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:\\])\/\/[^\n]*/g, (_m, pre) => pre)
    .replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g, (m) => m.replace(/[^\n]/g, ' '));
}

export function analyseIsolation(hooksSource: string | null | undefined): IsolationAnalysis {
  const src = codeOnly(hooksSource ?? '');
  const realmBound: { name: string; line: number }[] = [];
  for (const name of REALM_BOUND_GLOBALS) {
    // A bare identifier, not a property (`host.window`, `foo.document`), not an
    // object literal key (`{ screen: 1 }`), and not a `typeof`-guarded probe.
    const re = new RegExp(`(?<![\\w$.])${name}(?![\\w$]|\\s*:(?!:))`);
    const m = re.exec(src);
    if (!m) continue;
    const before = src.slice(Math.max(0, m.index - 12), m.index);
    if (/typeof\s+$/.test(before)) {
      // `typeof document !== 'undefined'` alone is a guard; count it only when
      // the same name is also used unguarded elsewhere.
      const again = new RegExp(`(?<![\\w$.])${name}(?![\\w$]|\\s*:(?!:))`, 'g');
      let unguarded = false;
      for (const mm of src.matchAll(again)) {
        if (!/typeof\s+$/.test(src.slice(Math.max(0, mm.index - 12), mm.index))) { unguarded = true; break; }
      }
      if (!unguarded) continue;
    }
    realmBound.push({ name, line: src.slice(0, m.index).split('\n').length });
  }
  return { realmBound, clean: realmBound.length === 0 };
}

export interface RequiresAnalysis {
  /** Every optional API the hooks mention at all. */
  used: HostApiName[];
  /** The subset the hooks feature-detect somewhere. */
  guarded: HostApiName[];
  /** used minus guarded - what `requires` should say. */
  required: HostApiName[];
}

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Static read of one hooks.js: which optional host APIs it uses, and which it guards. */
/**
 * Comments are prose, not calls. A hooks.js header that explains "host.text.toPath
 * emits absolute segments" must not count as a reach into host.text - it is exactly
 * how the first pass of this analyser over-listed nine tools (2026-09-06). Block
 * comments go first; a line comment is one that starts a line or follows code, so a
 * `//` inside a URL string (`'https://…'`) is left alone.
 */
export function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
}

export function analyseRequires(hooksSource: string | null | undefined): RequiresAnalysis {
  const src = stripComments(hooksSource ?? '');
  const used: HostApiName[] = [];
  const guarded: HostApiName[] = [];
  for (const api of HOST_V1_OPTIONAL_APIS) {
    const a = escapeRe(api);
    // A real use reaches INTO the API (a member access or call), not a bare mention.
    const use = new RegExp(`\\bhost\\.${a}\\s*(\\?\\.|[.(\\[])`);
    if (!use.test(src)) continue;
    used.push(api);
    // A guard is any place the bare API, with no member access, is read as a
    // value: tested, compared, typeof'd, optional-chained, or assigned to a local
    // that the hooks then check. `host && host.tokens ? host.tokens : null` and
    // `if (typeof host !== 'undefined' && host && host.tokens) {` are the two
    // shapes the shipped tools actually use.
    const bare = `\\bhost\\.${a}\\b(?!\\s*[.(\\[])`;
    const guards = [
      `\\bhost\\.${a}\\s*\\?\\.`,                 // host.text?.toPath
      `\\btypeof\\s+host\\.${a}\\b`,              // typeof host.text
      `\\bif\\s*\\(\\s*!?\\s*host\\.${a}\\s*[)&|]`, // if (host.text) / if (!host.text) / if (host.text && …)
      `${bare}\\s*(&&|\\|\\||\\?\\?|\\?|\\)|:|,|;|$)`, // host.text && … / host.text ? … / … && host.text) …
      `!\\s*${bare}`,                                // !host.text
      `['"]${a}['"]\\s+in\\s+host\\b`,            // 'text' in host
      `\\bhost\\.${a}\\s*(===|!==|==|!=)`,        // host.text === undefined
      `=\\s*${bare}`,                                // const text = host.text (then checked)
    ];
    if (guards.some((g) => new RegExp(g, 'm').test(src))) guarded.push(api);
  }
  return { used, guarded, required: used.filter((u) => !guarded.includes(u)) };
}

export const EFFECT_CATEGORIES = [
  'clock',
  'random',
  'network',
  'hostNet',
  'storage',
  'dynamicCode',
] as const;
export type EffectCategory = (typeof EFFECT_CATEGORIES)[number];

export interface EffectHit {
  category: EffectCategory;
  name: string;
  line: number;
}

export interface EffectsAnalysis {
  /** Ambient effect reaches found in code (comments and strings excluded). */
  effects: EffectHit[];
  /** Unique categories present, in EFFECT_CATEGORIES order. */
  categories: EffectCategory[];
  /** Realm-bound globals reported by analyseIsolation. */
  realmBound: { name: string; line: number }[];
  /** True when neither ambient effects nor realm-bound globals were found. */
  pureStatic: boolean;
}

// `new Date(...)` is flagged conservatively because an optional argument can
// still read the wall clock; Date.parse and Date.UTC stay pure.
const EFFECT_PATTERNS: readonly { category: EffectCategory; name: string; re: RegExp }[] = [
  { category: 'clock', name: 'Date.now', re: /(?<![\w$.])Date\.now\s*\(/ },
  { category: 'clock', name: 'new Date', re: /\bnew\s+Date\s*\(/ },
  { category: 'clock', name: 'Date()', re: /(?<![\w$.])Date\s*\(/ },
  { category: 'clock', name: 'performance.now', re: /(?<![\w$.])performance\.now\s*\(/ },
  { category: 'random', name: 'Math.random', re: /(?<![\w$.])Math\.random\s*\(/ },
  { category: 'random', name: 'crypto.randomUUID', re: /(?<![\w$.])crypto\.randomUUID\s*\(/ },
  { category: 'random', name: 'crypto.getRandomValues', re: /(?<![\w$.])crypto\.getRandomValues\s*\(/ },
  { category: 'network', name: 'fetch', re: /(?<![\w$.])fetch\s*\(/ },
  { category: 'network', name: 'XMLHttpRequest', re: /(?<![\w$.])XMLHttpRequest\b/ },
  { category: 'network', name: 'WebSocket', re: /(?<![\w$.])WebSocket\b/ },
  { category: 'network', name: 'EventSource', re: /(?<![\w$.])EventSource\b/ },
  { category: 'hostNet', name: 'host.net', re: /\bhost\.net\s*(?:\?\.|[.([])/ },
  { category: 'storage', name: 'localStorage', re: /(?<![\w$.])localStorage\b/ },
  { category: 'storage', name: 'sessionStorage', re: /(?<![\w$.])sessionStorage\b/ },
  { category: 'storage', name: 'indexedDB', re: /(?<![\w$.])indexedDB\b/ },
  { category: 'dynamicCode', name: 'eval', re: /(?<![\w$.])eval\s*\(/ },
  { category: 'dynamicCode', name: 'new Function', re: /\bnew\s+Function\s*\(/ },
  { category: 'dynamicCode', name: 'import()', re: /(?<![\w$.])import\s*\(/ },
  { category: 'dynamicCode', name: 'require()', re: /(?<![\w$.])require\s*\(/ },
];

/**
 * Static read of one hooks.js for ambient effects (clock, randomness, network,
 * host.net, browser storage, dynamic code) alongside realm-bound globals.
 */
export function analyseEffects(hooksSource: string | null | undefined): EffectsAnalysis {
  const src = codeOnly(hooksSource ?? '');
  const effects: EffectHit[] = [];
  const categorySet = new Set<EffectCategory>();
  for (const rule of EFFECT_PATTERNS) {
    const match = rule.re.exec(src);
    if (!match) continue;
    categorySet.add(rule.category);
    effects.push({
      category: rule.category,
      name: rule.name,
      line: src.slice(0, match.index).split('\n').length,
    });
  }
  const isolation = analyseIsolation(hooksSource);
  const categories = EFFECT_CATEGORIES.filter((cat) => categorySet.has(cat));
  return {
    effects,
    categories,
    realmBound: isolation.realmBound,
    pureStatic: categories.length === 0 && isolation.clean,
  };
}

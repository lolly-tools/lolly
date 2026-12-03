// SPDX-License-Identifier: MPL-2.0
// Zero-dependency build-time syntax scanner for JSON, YAML, TypeScript/JavaScript
// and HTML/XML/SVG fences. Emits the same CodeRun token stream (ShellKind -> .sh-*)
// that shell-highlight.ts produces, so docs-components.css paints every language
// with one shared palette and runs always join back to the exact source string.

import type { CodeRun, ShellKind } from './shell-highlight.ts';

const JSON_LANGS = new Set(['json', 'jsonc', 'json5']);
const YAML_LANGS = new Set(['yaml', 'yml']);
const TS_LANGS = new Set(['ts', 'typescript', 'js', 'javascript', 'mjs', 'cjs', 'tsx', 'jsx']);
const HTML_LANGS = new Set(['html', 'xml', 'svg', 'xhtml']);

const TS_KEYWORDS = new Set([
  'as', 'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue',
  'default', 'delete', 'do', 'else', 'enum', 'export', 'extends', 'false', 'finally',
  'for', 'from', 'function', 'if', 'implements', 'import', 'in', 'instanceof',
  'interface', 'let', 'new', 'null', 'of', 'private', 'protected', 'public',
  'readonly', 'return', 'static', 'super', 'switch', 'this', 'throw', 'true',
  'try', 'type', 'typeof', 'undefined', 'var', 'void', 'while', 'yield',
]);

const YAML_LITERALS = new Set(['true', 'false', 'null', 'yes', 'no', 'on', 'off', '~']);

function pushRun(runs: CodeRun[], kind: ShellKind, text: string): void {
  if (!text) return;
  const last = runs[runs.length - 1];
  if (last && last.kind === kind) last.text += text;
  else runs.push({ kind, text });
}

function readQuoted(src: string, start: number, quote: string): number {
  let i = start + 1;
  while (i < src.length) {
    const ch = src[i]!;
    if (ch === '\\' && i + 1 < src.length) { i += 2; continue; }
    if (ch === quote) return i + 1;
    if (ch === '\n' && quote !== '`') return i;
    i++;
  }
  return src.length;
}

function scanJson(src: string): CodeRun[] {
  const runs: CodeRun[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i]!;
    if (ch === '/' && src[i + 1] === '/') {
      const nl = src.indexOf('\n', i);
      const end = nl === -1 ? src.length : nl;
      pushRun(runs, 'com', src.slice(i, end));
      i = end;
      continue;
    }
    if (ch === '/' && src[i + 1] === '*') {
      const close = src.indexOf('*/', i + 2);
      const end = close === -1 ? src.length : close + 2;
      pushRun(runs, 'com', src.slice(i, end));
      i = end;
      continue;
    }
    if (ch === '"') {
      const end = readQuoted(src, i, '"');
      let j = end;
      while (j < src.length && (src[j] === ' ' || src[j] === '\t')) j++;
      pushRun(runs, src[j] === ':' ? 'key' : 'str', src.slice(i, end));
      i = end;
      continue;
    }
    if (/[{}\[\]:,]/.test(ch)) {
      pushRun(runs, 'op', ch);
      i++;
      continue;
    }
    const num = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(src.slice(i));
    if (num && (ch === '-' || (ch >= '0' && ch <= '9'))) {
      pushRun(runs, 'flag', num[0]);
      i += num[0].length;
      continue;
    }
    const lit = /^(?:true|false|null)\b/.exec(src.slice(i));
    if (lit) {
      pushRun(runs, 'cmd', lit[0]);
      i += lit[0].length;
      continue;
    }
    pushRun(runs, '', ch);
    i++;
  }
  return runs;
}

function scanYamlValue(runs: CodeRun[], val: string): void {
  let i = 0;
  while (i < val.length) {
    const ch = val[i]!;
    if (ch === '#' && (i === 0 || /\s/.test(val[i - 1]!))) {
      pushRun(runs, 'com', val.slice(i));
      return;
    }
    if (ch === '"' || ch === "'") {
      const end = readQuoted(val, i, ch);
      pushRun(runs, 'str', val.slice(i, end));
      i = end;
      continue;
    }
    if (/[{}\[\],]/.test(ch)) {
      pushRun(runs, 'op', ch);
      i++;
      continue;
    }
    if (/[A-Za-z0-9_.~+-]/.test(ch)) {
      const m = /^[A-Za-z0-9_.~+-]+/.exec(val.slice(i))!;
      const tok = m[0];
      if (YAML_LITERALS.has(tok.toLowerCase())) pushRun(runs, 'cmd', tok);
      else if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(tok)) pushRun(runs, 'flag', tok);
      else pushRun(runs, 'str', tok);
      i += tok.length;
      continue;
    }
    pushRun(runs, '', ch);
    i++;
  }
}

function scanYaml(src: string): CodeRun[] {
  const runs: CodeRun[] = [];
  const lines = src.split('\n');
  for (let idx = 0; idx < lines.length; idx++) {
    if (idx > 0) pushRun(runs, '', '\n');
    const line = lines[idx]!;
    if (/^[ \t]*#/.test(line)) { pushRun(runs, 'com', line); continue; }
    if (/^[ \t]*(?:---|\.\.\.)[ \t]*$/.test(line)) { pushRun(runs, 'op', line); continue; }
    const kv = /^([ \t]*)(?:(- )([ \t]*))?([A-Za-z0-9_."'-]+)(:)([ \t]*)(.*)$/.exec(line);
    if (kv) {
      pushRun(runs, '', kv[1]!);
      if (kv[2]) pushRun(runs, 'op', kv[2]);
      if (kv[3]) pushRun(runs, '', kv[3]);
      pushRun(runs, 'key', kv[4]!);
      pushRun(runs, 'op', kv[5]!);
      pushRun(runs, '', kv[6]!);
      if (kv[7]) scanYamlValue(runs, kv[7]);
      continue;
    }
    const item = /^([ \t]*)(-)([ \t]+)(.*)$/.exec(line);
    if (item) {
      pushRun(runs, '', item[1]!);
      pushRun(runs, 'op', item[2]!);
      pushRun(runs, '', item[3]!);
      scanYamlValue(runs, item[4]!);
      continue;
    }
    pushRun(runs, '', line);
  }
  return runs;
}

function scanTs(src: string): CodeRun[] {
  const runs: CodeRun[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i]!;
    if (ch === '/' && src[i + 1] === '/') {
      const nl = src.indexOf('\n', i);
      const end = nl === -1 ? src.length : nl;
      pushRun(runs, 'com', src.slice(i, end));
      i = end;
      continue;
    }
    if (ch === '/' && src[i + 1] === '*') {
      const close = src.indexOf('*/', i + 2);
      const end = close === -1 ? src.length : close + 2;
      pushRun(runs, 'com', src.slice(i, end));
      i = end;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      const end = readQuoted(src, i, ch);
      pushRun(runs, 'str', src.slice(i, end));
      i = end;
      continue;
    }
    if (ch >= '0' && ch <= '9') {
      const m = /^(?:0x[0-9a-fA-F_]+|\d[\d_]*(?:\.[\d_]+)?(?:[eE][+-]?\d+)?)/.exec(src.slice(i))!;
      pushRun(runs, 'flag', m[0]);
      i += m[0].length;
      continue;
    }
    if (/[A-Za-z_$]/.test(ch)) {
      const m = /^[A-Za-z_$][A-Za-z0-9_$]*/.exec(src.slice(i))!;
      const word = m[0];
      const next = src[i + word.length];
      if (TS_KEYWORDS.has(word)) pushRun(runs, 'cmd', word);
      else if (next === '(') pushRun(runs, 'key', word);
      else if (/^[A-Z]/.test(word)) pushRun(runs, 'flag', word);
      else pushRun(runs, '', word);
      i += word.length;
      continue;
    }
    if (/[{}()\[\].,:;?!=<>+\-*/%&|^~]/.test(ch)) {
      pushRun(runs, 'op', ch);
      i++;
      continue;
    }
    pushRun(runs, '', ch);
    i++;
  }
  return runs;
}

function scanHtml(src: string): CodeRun[] {
  const runs: CodeRun[] = [];
  let i = 0;
  while (i < src.length) {
    if (src.startsWith('<!--', i)) {
      const close = src.indexOf('-->', i + 4);
      const end = close === -1 ? src.length : close + 3;
      pushRun(runs, 'com', src.slice(i, end));
      i = end;
      continue;
    }
    if (src[i] === '<') {
      const tagOpen = /^(<\/?)([A-Za-z!][A-Za-z0-9:_-]*)/.exec(src.slice(i));
      if (tagOpen) {
        pushRun(runs, 'op', tagOpen[1]!);
        pushRun(runs, 'cmd', tagOpen[2]!);
        i += tagOpen[0].length;
        while (i < src.length && src[i] !== '>') {
          const ch = src[i]!;
          if (ch === '/' && src[i + 1] === '>') { pushRun(runs, 'op', '/>'); i += 2; break; }
          if (ch === '"' || ch === "'") {
            const end = readQuoted(src, i, ch);
            pushRun(runs, 'str', src.slice(i, end));
            i = end;
            continue;
          }
          if (ch === '=') { pushRun(runs, 'op', '='); i++; continue; }
          if (/[A-Za-z_:@-]/.test(ch)) {
            const attr = /^[A-Za-z_:@-][A-Za-z0-9_.:@-]*/.exec(src.slice(i))!;
            pushRun(runs, 'flag', attr[0]);
            i += attr[0].length;
            continue;
          }
          pushRun(runs, '', ch);
          i++;
        }
        if (i < src.length && src[i] === '>') { pushRun(runs, 'op', '>'); i++; }
        continue;
      }
    }
    const nextLt = src.indexOf('<', i + 1);
    const end = nextLt === -1 ? src.length : nextLt;
    pushRun(runs, '', src.slice(i, end));
    i = end;
  }
  return runs;
}

/** True for non-shell languages this scanner highlights at build time. */
export function isHighlightedCodeLang(lang: string): boolean {
  const k = lang.toLowerCase();
  return JSON_LANGS.has(k) || YAML_LANGS.has(k) || TS_LANGS.has(k) || HTML_LANGS.has(k);
}

/** Scan a non-shell code block into syntax runs; unknown languages stay plain. */
export function highlightCodeRuns(lang: string, src: string): CodeRun[] {
  const k = lang.toLowerCase();
  if (JSON_LANGS.has(k)) return scanJson(src);
  if (YAML_LANGS.has(k)) return scanYaml(src);
  if (TS_LANGS.has(k)) return scanTs(src);
  if (HTML_LANGS.has(k)) return scanHtml(src);
  return [{ kind: '', text: src }];
}

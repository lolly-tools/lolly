// SPDX-License-Identifier: MPL-2.0
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';
import { colorToHexString, parseColor } from '../../engine/src/css-color.ts';
import type { InputValue } from '../../engine/src/inputs.ts';
import { loadTool } from '../../engine/src/loader.ts';
import {
  createRuntime,
  inRealmHookExecutor,
  type HookExecutor,
  type Runtime,
} from '../../engine/src/runtime.ts';
import { colorToHex, createTokenSet } from '../../engine/src/tokens.ts';
import { createCliBridge } from '../../shells/cli/src/bridge.ts';

type Document = Record<string, unknown>;
export const COMMUNITY = new URL('../../community/', import.meta.url);
export const TOOL_IDS = readdirSync(COMMUNITY)
  .filter((id) => existsSync(new URL(`${id}/tool.json`, COMMUNITY)))
  .sort();

const color = (value: string) => ({ $type: 'color', $value: value });
export const TWO_COLOUR: Document = {
  $description: 'Northwind, an invented two-colour design system for the census.',
  color: {
    brand: { ink: color('#24364b'), paper: color('#f2e8cf') },
    semantic: Object.fromEntries(
      ['primary', 'on-primary', 'secondary', 'surface', 'text', 'muted', 'edge'].map(
        (slot) => [slot, color(`{color.brand.${['on-primary', 'surface'].includes(slot) ? 'paper' : 'ink'}}`)]
      )
    ),
  },
};

export const SYSTEMS = {
  demo: JSON.parse(readFileSync(new URL('../../brands/lolly-demo/catalog/assets/lolly/tokens/demo.json', import.meta.url), 'utf8')) as Document,
  northwind: TWO_COLOUR,
};
export type SystemId = keyof typeof SYSTEMS;

/** Compare paint values at sRGB byte precision, retaining nonzero alpha. */
export function normalizeColour(value: string): string | null {
  const parsed = parseColor(value);
  if (!parsed || parsed.alpha === 0) return null;
  return colorToHexString(parsed).toLowerCase();
}

export interface ColourUse {
  colour: string;
  path: string;
}

const PAINT_PROPERTY = /^(?:--[\w-]+|(?:background|border|outline)(?:-[\w-]+)?|color|fill|stroke|stop-color|flood-color|lighting-color|box-shadow|text-shadow|filter|text-decoration-color|caret-color|accent-color)$/i;

/** Read returned values, nested records, JSON, inline CSS and generated markup.
 * Text nodes, selectors, URL fragments and scripts are not paint declarations.
 * This does not execute template scripts, decode raster pixels or composite alpha.
 */
export function collectColours(value: unknown, path = '$'): ColourUse[] {
  const uses: ColourUse[] = [];
  const seen = new Set<object>();
  const add = (raw: string, at: string) => {
    const colour = normalizeColour(raw);
    if (colour) uses.push({ colour, path: at });
  };
  const cssValue = (raw: string, at: string) => {
    const clean = raw.replace(/url\([^)]*\)/gi, '')
      .replace(/var\(\s*--[\w-]+/gi, 'var(')
      .replace(/(["'])(?:\\.|(?!\1).)*?\1/g, '');
    const candidates = clean.match(/#[\da-f]{3,8}\b|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\)|\b[a-z]+\b/gi) ?? [];
    for (const candidate of candidates) add(candidate, at);
  };
  const css = (raw: string, at: string) => {
    for (const match of raw.matchAll(/(?:^|[;{])\s*([\w-]+)\s*:\s*([^;}]+)/g)) {
      if (PAINT_PROPERTY.test(match[1]!)) cssValue(match[2]!, `${at}.${match[1]}`);
    }
  };
  const visit = (entry: unknown, at: string): void => {
    if (typeof entry === 'string') {
      const raw = entry.trim();
      if (!raw) return;
      if (normalizeColour(raw)) { add(raw, at); return; }
      if (/^(?:repeating-)?(?:linear|radial|conic)-gradient\(/i.test(raw)) {
        cssValue(raw, at);
        return;
      }
      if (/^data:image\/svg\+xml[;,]/i.test(raw)) {
        const comma = raw.indexOf(',');
        const body = raw.slice(comma + 1);
        visit(raw.slice(0, comma).endsWith(';base64') ? Buffer.from(body, 'base64').toString() : decodeURIComponent(body), at);
        return;
      }
      if (/^[{[]/.test(raw)) {
        try { visit(JSON.parse(raw), at); return; } catch { /* May be a CSS block. */ }
      }
      if (/<[a-z][\s\S]*>/i.test(raw)) {
        const body = new JSDOM(`<body>${raw}</body>`).window.document.body;
        for (const element of body.querySelectorAll('*')) {
          for (const attribute of element.attributes) {
            if (attribute.name === 'style') css(attribute.value, at);
            else if (/^(?:fill|stroke|stop-color|flood-color|lighting-color|color|bgcolor)$/i.test(attribute.name)) {
              cssValue(attribute.value, `${at}@${attribute.name}`);
            }
          }
          if (element.localName === 'style') css(element.textContent ?? '', at);
        }
        return;
      }
      css(raw, at);
    } else if (entry && typeof entry === 'object' && !seen.has(entry)) {
      seen.add(entry);
      if (ArrayBuffer.isView(entry) || entry instanceof ArrayBuffer || entry instanceof Blob) return;
      if ('colorSpace' in entry && 'components' in entry) {
        const hex = colorToHex(entry);
        if (hex) add(hex, at);
        return;
      }
      for (const [key, child] of Object.entries(entry)) visit(child, `${at}.${key}`);
    }
  };
  visit(value, path);
  return uses;
}

export function paletteOf(doc: Document): Set<string> {
  const base = createTokenSet(doc);
  const sets = [base, ...base.themes().map((theme) => createTokenSet(doc, {
    selection: { [theme.group ?? '']: theme.id ?? theme.name },
  }))];
  return new Set(sets.flatMap((set) => set.colors()).flatMap((swatch) => {
    const colour = normalizeColour(swatch.css ?? swatch.value);
    return colour ? [colour] : [];
  }));
}

export interface CensusRow {
  id: string;
  system: SystemId;
  outside: (ColourUse & { source: string })[];
  errors: string[];
  warnings: string[];
  init: boolean;
  returned: boolean;
  hydrated: string;
  notices: ReturnType<Runtime['getNotices']>;
}

const TRACE = 'palette-census:shared';
const TRACE_SHARED = `
;if (typeof toolSurface === 'function') {
  const censusSurface = toolSurface;
  toolSurface = async function (...args) {
    const result = await censusSurface(...args);
    host.log('debug', '${TRACE}', { region: 'tool-surface', result });
    return result;
  };
}
if (typeof cvdSimulateHex === 'function') {
  const censusSimulate = cvdSimulateHex;
  cvdSimulateHex = function (...args) {
    const result = censusSimulate(...args);
    host.log('debug', '${TRACE}', { region: 'cvd', result });
    return result;
  };
}
if (typeof cvdGreyscaleHex === 'function') {
  const censusGrey = cvdGreyscaleHex;
  cvdGreyscaleHex = function (...args) {
    const result = censusGrey(...args);
    host.log('debug', '${TRACE}', { region: 'cvd', result });
    return result;
  };
}
`;

/** Smoke's loadTool -> CLI bridge -> createRuntime mount, with an optional input seed.
 * A wrapper observes patches without changing them. The in-memory copies of
 * shared colour helpers are wrapped, to attribute colours in returned CSS strings.
 * Assets, network and AI are empty so the census depends only on repository data.
 */
export async function censusTool(id: string, system: SystemId, traceShared = true, initial: Record<string, InputValue> = {}, source = COMMUNITY, inspect?: (runtime: Runtime) => Promise<void>, tokensDocument = SYSTEMS[system]): Promise<CensusRow> {
  const dom = new JSDOM('<!DOCTYPE html><html><body><div id="canvas"></div></body></html>', {
    virtualConsole: new VirtualConsole(),
  });
  const saved = new Map<string, PropertyDescriptor | undefined>();
  const globals: Record<string, unknown> = {
    window: dom.window,
    document: dom.window.document,
    Element: dom.window.Element,
    fetch: async () => { throw new Error('Network is disabled in the palette census.'); },
  };
  for (const [key, value] of Object.entries(globals)) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  }
  const row: CensusRow = { id, system, outside: [], errors: [], warnings: [], init: false, returned: false, hydrated: '', notices: {} };
  let runtime: Runtime | undefined;
  try {
    const tool = await loadTool(id, async (path) => readFileSync(new URL(path, source), 'utf8'));
    const host = await createCliBridge({ dom: dom as never, profile: {}, tokensDocument, catalogAssets: [], networkAllowlist: [], aiEnabled: false, geometryBackend: 'typescript' });
    const patches: ColourUse[] = [];
    const shared = new Map<string, string>();
    host.log = (level, message, context) => {
      if (message === TRACE) {
        const trace = context as { region: string; result: unknown };
        for (const use of collectColours(trace.result)) shared.set(use.colour, trace.region);
      } else if (level === 'warn' || level === 'error') row.warnings.push(message);
    };
    const executor: HookExecutor = async (loaded, bridge) => {
      const hooks = await inRealmHookExecutor(traceShared
        ? { ...loaded, hooksSource: loaded.hooksSource + TRACE_SHARED } : loaded, bridge);
      const onInit = hooks.onInit;
      row.init = !!onInit;
      if (onInit) hooks.onInit = async (context) => {
        const result = await onInit({ ...context, report: (patch, options) => {
          patches.push(...collectColours(patch));
          context.report?.(patch, options);
        } });
        row.returned = true;
        patches.push(...collectColours(result));
        return result;
      };
      return hooks;
    };
    runtime = await createRuntime(tool, host, initial, { hookExecutor: executor });
    if (inspect) await inspect(runtime);
    row.hydrated = runtime.getHydrated();
    row.notices = runtime.getNotices();
    row.errors = runtime.hookErrors.map(({ hook, message }) => `${hook}: ${message}`);
    const palette = paletteOf(tokensDocument);
    const otherShared = [...(tool.hooksSource ?? '').matchAll(/lolly:shared ([\w-]+) -/g)]
      .some((match) => ![
        'tool-surface', 'cvd', 'brand-logo', 'brandFonts', 'certificate-i18n',
        'agenda-i18n', 'agenda-clock', 'clamp', 'esc', 'safeColor',
        'canRaster', 'loadImage', 'rasterCanvas',
      ].includes(match[1]!));
    row.outside = patches.filter((use) => !palette.has(use.colour)).map((use) => ({
      ...use,
      source: shared.has(use.colour) ? `shared ${shared.get(use.colour)} (returned value match)`
        : otherShared ? 'hooks (shared origin not traced)' : 'tool hooks',
    }));
    row.outside = [...new Map(row.outside.map((use) => [`${use.path}:${use.colour}`, use])).values()];
    return row;
  } finally {
    runtime?.destroy();
    dom.window.close();
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
}

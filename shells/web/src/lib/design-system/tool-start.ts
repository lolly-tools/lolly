// SPDX-License-Identifier: MPL-2.0
/**
 * The colour treatment a design system starts its tools on: the `ground` value under
 * `toolDefaults.all` in the token document's Lolly extension.
 *
 * The engine reads the whole block (engine/src/tool-defaults.ts) and applies the value
 * to new work in every shell. These two functions are the app's read and write of that
 * one value. They leave everything else in the block as written, including per-tool
 * values and shared values this control does not show.
 */
import { TOKEN_EXT } from '../../../../../engine/src/token-ext.ts';

/** The treatments a tool's Colour treatment input takes, in the order the tools list them. */
export const TOOL_START_GROUNDS = ['tint', 'lead', 'ink', 'surface'] as const;
export type ToolStartGround = (typeof TOOL_START_GROUNDS)[number];

type Rec = Record<string, unknown>;
const record = (value: unknown): value is Rec => !!value && typeof value === 'object' && !Array.isArray(value);
const isGround = (value: unknown): value is ToolStartGround => (TOOL_START_GROUNDS as readonly unknown[]).includes(value);

function block(doc: unknown): { vendor: Rec | null; defaults: unknown } {
  const ext = record(doc) && record(doc.$extensions) ? doc.$extensions[TOKEN_EXT] : undefined;
  if (!record(ext)) return { vendor: null, defaults: undefined };
  return { vendor: ext, defaults: Object.hasOwn(ext, 'toolDefaults') ? ext.toolDefaults : undefined };
}

/**
 * Whether this control may write the block. A block in a shape this version does not
 * read (another schema version, or not an object) is left alone: writing a value beside
 * content the engine refuses would state something no tool applies.
 */
export function toolStartEditable(doc: unknown): boolean {
  const { defaults } = block(doc);
  if (defaults === undefined) return true;
  if (!record(defaults) || defaults.schemaVersion !== 1) return false;
  return !Object.hasOwn(defaults, 'all') || record(defaults.all);
}

/** The stated treatment, or null when the design system leaves each tool on its own. */
export function readToolStart(doc: unknown): ToolStartGround | null {
  if (!toolStartEditable(doc)) return null;
  const { defaults } = block(doc);
  const all = record(defaults) && record(defaults.all) ? defaults.all : null;
  return all && isGround(all.ground) ? all.ground : null;
}

/**
 * A copy of `doc` with the treatment stated, or with the statement removed for null.
 * Removing the last value also removes the emptied `all` and an emptied block, so a
 * design system that states nothing holds nothing.
 */
export function withToolStart(doc: Rec, ground: ToolStartGround | null): Rec {
  const next = structuredClone(doc);
  if (!toolStartEditable(next) || (ground !== null && !isGround(ground))) return next;
  if (ground === null) {
    const { vendor, defaults } = block(next);
    if (!vendor || !record(defaults)) return next;
    if (record(defaults.all)) {
      delete defaults.all.ground;
      if (!Object.keys(defaults.all).length) delete defaults.all;
    }
    if (Object.keys(defaults).every((key) => key === 'schemaVersion')) delete vendor.toolDefaults;
    return next;
  }
  if (!record(next.$extensions)) next.$extensions = {};
  const ext = next.$extensions as Rec;
  if (!record(ext[TOKEN_EXT])) ext[TOKEN_EXT] = {};
  const vendor = ext[TOKEN_EXT] as Rec;
  if (!record(vendor.toolDefaults)) vendor.toolDefaults = { schemaVersion: 1 };
  const defaults = vendor.toolDefaults as Rec;
  if (!record(defaults.all)) defaults.all = {};
  (defaults.all as Rec).ground = ground;
  return next;
}

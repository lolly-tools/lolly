// SPDX-License-Identifier: MPL-2.0
/**
 * Builds a runtime input model from a tool manifest.
 *
 * The manifest declares inputs abstractly ({ id, type, ... }). This module
 * resolves defaults, applies profile bindings, and produces a model the host
 * UI can render generically. Same model regardless of shell.
 *
 * IMPORTANT: This is the ONLY place input semantics live. Shells render the
 * model; they do not interpret manifest declarations themselves. That's how
 * we keep behaviour consistent across web/Tauri/CLI.
 */

import { isTokenValue, isAlias, aliasPath } from './tokens.ts';
import type { TokenValue } from './tokens.ts';
import type { AssetRef, InputFile, TokenSet } from './bridge/host-v1.ts';
import { parseColor } from './css-color.ts';
import { INPUT_NOTICE_TONES, INPUT_NOTICE_TEXT_MAX } from '@lolly-tools/core';
import type { InputNotice, InputNoticeTone } from '@lolly-tools/core';
import { sha256Hex } from './bytes.ts';
import { blockColourFields, normaliseDesignColourRefs, reconcileBlockTokenBindings, resolveBlockTokenBindings } from './token-block-bindings.ts';

/** An input's declared type (schemas/tool.schema.json `$defs/input.type`). */
export type InputType =
  | 'text' | 'longtext' | 'number' | 'boolean' | 'color' | 'select' | 'asset'
  | 'date' | 'time' | 'datetime-local' | 'url' | 'blocks'
  | 'vector' | 'file' | 'table';

/** The control a shell should render for a model item (see pickControl). */
export type InputControl =
  | 'slider' | 'textarea' | 'select' | 'asset-picker' | 'palette-picker'
  | 'color-picker' | 'checkbox' | 'time-input' | 'datetime-local-input'
  | 'blocks' | 'vector' | 'file-picker' | 'table' | 'text-input';

/** A vector input's compound value: one number per declared field id. */
export type VectorValue = Record<string, number>;

/**
 * A `table` input's value: user-defined column headings plus rows of plain-string
 * cells. Both dimensions are user DATA (unlike `blocks`, whose fields are declared
 * in the manifest) - that's what lets one tool render any table. Rows are kept
 * rectangular: normalizeTableValue pads/folds every row to `columns.length`.
 */
export type TableValue = {
  columns: string[];
  rows: string[][];
};

/**
 * The editor a shell offers for one `table` column (schema `columnEditors`).
 * 'text' is a plain cell, 'url' a plain cell with a URL keyboard, 'emoji' a
 * button that opens an emoji picker. Cells stay plain strings in every case.
 */
export type TableColumnEditor = 'text' | 'url' | 'emoji';

/**
 * Any value an input can hold in the model (and the shapes URL/saved-state
 * initial values arrive in). Structured members cover: token-linked colours
 * ({ ref, value }), loaded files, asset refs, vector compounds, blocks lists,
 * and free-form JSON-ish objects (blocks items, unresolved file refs, …).
 */
export type InputValue =
  | string
  | number
  | boolean
  | null
  | Uint8Array
  | TokenValue
  | InputFile
  | AssetRef
  | InputValue[]
  | { [key: string]: InputValue | undefined };

/**
 * A visibility condition on an input or a select option. A map is every pair
 * required: the named input's current value must be the value, or one of the
 * listed values. A list of maps is any one map sufficient (an OR of ANDs).
 */
export type ShowIf = Record<string, InputValue> | Array<Record<string, InputValue>>;

/**
 * Whether a condition holds against the current model values. Undefined holds
 * (nothing declared, always shown); an empty map holds; an empty list does not.
 * A visibility overlay only: it never decides what a value may be.
 */
export function matchesShowIf(showIf: ShowIf | undefined, values: Record<string, unknown>): boolean {
  if (!showIf) return true;
  const matchesMap = (map: Record<string, InputValue>): boolean =>
    Object.entries(map).every(([k, v]) =>
      Array.isArray(v) ? (v as unknown[]).includes(values[k]) : values[k] === v
    );
  return Array.isArray(showIf) ? showIf.some(matchesMap) : matchesMap(showIf);
}

/** One `select` option (may carry an export size the shell applies). */
export interface SelectOption {
  value: string;
  label?: string;
  /** Legacy option values accepted on input and normalized to `value` (plan 378 M9). */
  aliases?: string[];
  /** Offer this option only while the model matches (same shape and semantics as
   *  an input's showIf). A visibility overlay: the option that is currently
   *  selected stays offered whatever this says, so a saved session or a link never
   *  changes meaning, and validation still runs against the whole option set. */
  showIf?: ShowIf;
  width?: number;
  height?: number;
  unit?: string;
  /** Icon name (shells/web/src/lib/icons.ts) shown instead of the label when the
   *  input renders as `display: 'icon-toggle'`. The engine only carries it. */
  icon?: string;
  /** SVG path data for a 24 by 24 box, drawn as an outline in the web shell's
   *  `display: 'picker'` tiles and trigger. It is tool data: a tool brings its
   *  own pictures, and the schema allows path commands and numbers only. The
   *  engine passes the value through. */
  glyph?: string;
  /** A short heading. A `display: 'picker'` select draws options that share one
   *  under that heading, in manifest order, with groups in order of first
   *  appearance. Translatable as `inputs.<id>.groups.<heading>`. The engine
   *  passes the value through. */
  group?: string;
  /** Short pill shown beside this option's label. Any option carrying a badge
   *  switches the select to a badged picker in the web shell (a radiogroup of
   *  labelled pills). A discovery hint, e.g. 'vector' / 'raster'. Engine only carries it. */
  badge?: string;
  /** Export formats to offer while THIS option is selected - a subset of
   *  render.formats. Lets a select (e.g. an effect picker) drive the export bar.
   *  Engine only carries it; the web shell intersects it with render.formats. */
  formats?: string[];
}

/** One field of a `vector` compound input. */
export interface VectorFieldSpec {
  id: string;
  label?: string;
  default?: number;
  min?: number;
  max?: number;
  step?: number;
}

/** One option of a select-typed block sub-field (schemas/tool.schema.json). */
export interface BlockFieldOption {
  value: string;
  label?: string;
  /** Lets the add-menu offer this option more than once. */
  repeatable?: boolean;
}

/**
 * One field of a `blocks` row - a superset of VectorFieldSpec: blocks declare
 * richer field objects (typed like inputs, with optional short URL aliases).
 * The engine itself reads only `type`/`urlKey` (plus the VectorFieldSpec
 * members); the rest mirror the schema for shells and tests that read the
 * manifest through the loader's ToolManifest type.
 */
export interface BlockFieldSpec extends VectorFieldSpec {
  type?: string;
  urlKey?: string;
  placeholder?: string;
  help?: string;
  /** Single character shown inside a vector field as its scrub handle. */
  symbol?: string;
  /** Render this field only for rows whose discriminator value is listed. */
  showFor?: string[];
  /** Render this field only when sibling-field / top-level values match. */
  showIf?: Record<string, unknown>;
  /** Choices for a select sub-field. */
  options?: BlockFieldOption[];
  display?: 'input' | 'slider';
  assetType?: string;
  allowUpload?: boolean;
  filter?: { tags?: string[]; namespace?: string };
  /** Reference-picker sourcing (rows of another blocks input). */
  optionsFrom?: Record<string, unknown>;
  /** For a `select` sub-field: append the user's installed brand-font families as
   *  extra options. The engine ignores it (fonts are a shell concept); the web
   *  shell fills the list from user-fonts.ts. */
  brandFonts?: boolean;
  /** Multi-line text entry for these discriminator values; `rows` sets its height. */
  multilineFor?: string[];
  rows?: number;
  /** Icon name (shells/web/src/lib/icons.ts) shown inline to the left of this field's
   *  control instead of a stacked text label (on a `labelledFields` block). The engine
   *  only carries it; the web shell resolves + renders the glyph. */
  icon?: string;
  /** On an ASSET sub-field: the shared PREFIX of the row's framing numbers -
   *  <prefix>Zoom / <prefix>X / <prefix>Y / <prefix>Rotate / <prefix>Pitch /
   *  <prefix>Yaw - declaring that those siblings frame THIS image (plans/148). A
   *  block sub-field cannot be a `vector`, so a row spells the values out; naming
   *  the prefix here is what lets the shell's framing overlay bind a block row.
   *  Normally the field's own id; a different prefix only where the numbers
   *  already ship under one (color-block's bgImage + bgX/bgY/bgZoom), since those
   *  ids are permanent URL contracts. */
  framingFor?: string;
}

/** Typed "+ Add" menu on a blocks input (one sub-field is the discriminator). */
export interface BlocksAddMenu {
  field: string;
  label?: string;
}

/** Tree presentation of a blocks array (schema `nesting`): the data stays a
 * flat reference-by-id array; only the sidebar presentation is tree-shaped. */
export interface BlocksNesting {
  parentField: string;
  keyField?: string;
  labelField?: string;
  prefix?: string;
  activeWhen?: Record<string, unknown>;
}

/** Drop-to-add on a blocks input (schema `dropToAdd`). */
export interface BlocksDropToAdd {
  field: string;
  accept?: string;
}

/** One declared input from the tool manifest (schemas/tool.schema.json). */
export interface InputSpec {
  id: string;
  type: InputType;
  /** Short URL param alias (compact URL encoding), e.g. "textColor" → "tc". */
  urlKey?: string;
  /** Alternative names for edit requests. Never keys in links or saved state. */
  editAliases?: string[];
  label?: string;
  help?: string;
  /** Always-visible fine print rendered above the control (unlike `help`, which
   *  sits behind an info button). For what the user should read BEFORE typing - 
   *  e.g. the consent disclosure on an input whose value triggers a network
   *  lookup. */
  notice?: string;
  required?: boolean;
  default?: InputValue;
  bindToProfile?: string;
  /** Personal content omitted from generated links until reviewed for sharing. */
  sharePrivacy?: 'personal';
  /** Embed this input's value into the export's provenance metadata under the named
   *  field (EXIF/XMP/PNG text + the C2PA manifest), overriding the profile-derived
   *  default. 'copyright'/'license' are USER-ASSERTED IP fields with no profile
   *  source. See engine/src/metadata.ts (buildExportMeta) and the claim
   *  tool. Carried onto InputModelItem via this extends. */
  bindToMeta?: 'author' | 'contact' | 'description' | 'copyright' | 'license';
  /** For an `asset`/`file` input: the export format DEFAULTS to this input's uploaded
   *  format (a dropped JPEG defaults the export to jpg) until the user picks a format
   *  themselves. The uploaded format must be one the tool offers. Read by the web
   *  shell's renderActions; see the claim tool. */
  matchExportFormat?: boolean;
  group?: string;
  /** Render only while the model matches: one map of input id to an accepted
   *  value (or list of values), every pair required; or a list of such maps, any
   *  one sufficient. See matchesShowIf. */
  showIf?: ShowIf;
  // text / longtext
  maxLength?: number;
  minLength?: number;
  pattern?: string;
  rows?: number;
  /** Marks the default as illustrative sample copy (Plan 378 D9a). */
  sample?: boolean;
  // number
  min?: number;
  max?: number;
  step?: number;
  /** `slider` is a number-input variant; `icon-toggle` is a select variant (a
   *  compact button that cycles its options, labelled by each option's `icon`);
   *  `pill` is a boolean variant rendered as an inline chip toggle (the web shell
   *  flows consecutive pill booleans into one wrapped chip bar); `segmented`
   *  renders a select as labelled tabs (a radiogroup of pills); `picker`
   *  renders a select as one button that opens a grid of option tiles under
   *  their `group` headings (web shell only; other shells draw a plain select);
   *  `curve` is a text variant holding a tone curve (engine/src/tone-curve.ts) -
   *  still a plain text input to the engine and every shell, with a curve plot
   *  beside it in the web sidebar. */
  display?: 'input' | 'slider' | 'select' | 'icon-toggle' | 'pill' | 'segmented' | 'picker' | 'curve';
  // color
  palette?: string;
  swatchesOnly?: boolean;
  // select
  options?: SelectOption[];
  /** For a `select` input: append the user's installed brand-font families as extra
   *  options. The engine ignores it (fonts are a shell concept); the web shell fills
   *  the list from user-fonts.ts. Mirrors the same member on a block sub-field. */
  brandFonts?: boolean;
  // asset
  assetType?: string;
  filter?: Record<string, unknown>;
  allowUpload?: boolean;
  // vector (blocks declares richer field objects; the engine only reads these)
  fields?: BlockFieldSpec[];
  /** A declared text sub-field retaining property links and override state on each row. */
  tokenBindingsField?: string;
  // file
  accept?: string[];
  maxSize?: number;
  /** A `file` input that accepts MANY files at once (batch tools). The value
   *  becomes an `InputFile[]` (empty `[]` when none) instead of a single
   *  `InputFile | null`, and an `exportFile` hook may return one result per file.
   *  The web file-picker sets the `multiple` attribute; the CLI collects repeated
   *  `--<id>=path` occurrences. See the embed-track tool. */
  multiple?: boolean;
  // Presentation members the web shell reads (the engine only carries them - 
  // they mirror schemas/tool.schema.json, same as the block sub-field members).
  /** Sidebar section (collapsible group) this input renders under. */
  section?: string;
  /** Render this input's control INSIDE the named sibling input's control row
   *  (leading), instead of on its own labelled row - for a compact modifier that
   *  belongs to another control, e.g. a fit toggle on an asset slot. It stays an
   *  ordinary input everywhere else (URL params, hooks, state, undo). The engine
   *  only carries it; the web shell places it. */
  attachTo?: string;
  /** On a `vector` input holding image framing ({ zoom, x, y, rotate? }): the id of
   *  the asset input whose content it frames (plans/148). Declares this as THE
   *  framing control for that image - the web shell mounts its generic on-canvas
   *  pan/zoom/rotate overlay on it and offers "Use as a new image". The engine only
   *  carries it; the placement maths is framing.ts and the gestures are shell code. */
  framingFor?: string;
  placeholder?: string;
  /** Unit label shown beside a slider value (e.g. "mm"). */
  unit?: string;
  suffix?: string;
  // table presentation
  /** On a `table` input: which editor each COLUMN uses, matched to the columns by
   *  position (a column with no entry edits as plain text). The engine only carries
   *  it - the stored TableValue is the same strings whichever editor wrote them, so
   *  URL mode and the CLI are unaffected. See schema `columnEditors`. */
  columnEditors?: TableColumnEditor[];
  tableEditor?: import('@lolly-tools/core').TableEditorSpec;
  /** On flat scalar `blocks`: edit rows in the shared table, in this field order.
   * Unlisted fields follow in declaration order. Stored objects and URL field order
   * stay unchanged; shells without the presentation can keep their block editor. */
  tableColumns?: string[];
  // blocks presentation/behaviour
  addMenu?: BlocksAddMenu;
  labelledFields?: boolean;
  /** Adds copy / paste / clear buttons to each block's header (next to collapse +
   *  remove) - copy a row's values, paste them onto another row to make the two
   *  match, or clear a row to its field defaults. The engine only carries it; the
   *  web shell renders + wires it. See schema `rowActions`. */
  rowActions?: boolean;
  nesting?: BlocksNesting;
  dropToAdd?: BlocksDropToAdd;
  /** Adds a "Paste Markdown" button to the blocks toolbar (splits clipboard
   *  Markdown into one block per heading). See schema `mdPaste`. */
  mdPaste?: boolean;
  /** Adds a unified "Add data" affordance: pick a file (csv/json/txt/md/xlsx) or a
   *  catalog text/boilerplate asset, and its content fills the field. See schema
   *  `dataSource` and plan 87. `tags` selects which catalog text assets to offer.
   *  `tableView` adds a Table / Text switcher on a delimited longtext input while
   *  keeping the stored value as plain delimited text. */
  dataSource?: { tags?: string[]; accept?: string; tableView?: boolean; defaultView?: 'table' | 'text' };
  /** Marks a blocks array as the editor-layout canvas (schema `canvas`). */
  canvas?: Record<string, unknown>;
}

/** One entry of the runtime input model: the spec plus its live value. */
export interface InputModelItem extends InputSpec {
  value: InputValue;
  isDirty: boolean;
  control: InputControl;
  /** Previous link retained when this field becomes a local scalar override. */
  restoreTokenRef?: string;
}

/** The manifest slice this module reads. */
export interface InputManifest {
  designTool?: import('@lolly-tools/core/design-tool-v1').DesignToolPolicyV1;
  inputs?: InputSpec[];
  render?: {
    transparentBg?: boolean;
    convertPaths?: boolean;
    formats?: string[];
  };
}

/**
 * Backstop size cap for `file` inputs whose manifest omits `maxSize`. Shells
 * enforce `input.maxSize ?? DEFAULT_FILE_MAX_BYTES` at pick/drop time so an
 * undeclared cap never means an *unbounded* read into memory - file bytes are
 * held in RAM (and some downstream parsers make byte-transparent string copies),
 * so a multi-GB pick would OOM the tab long before any hook could run. Tools
 * with a real need above this declare their own `maxSize`.
 */
export const DEFAULT_FILE_MAX_BYTES = 100 * 1024 * 1024;

/** Profile fields readable via bindToProfile, keyed by field name. */
export type ProfileValues = Record<string, InputValue | undefined>;

/**
 * A loaded FileRef: carries actual bytes (the shell resolved it). An
 * unresolved {__file, path} URL/CLI ref or a stray string does not qualify.
 */
export function isFileValue(v: unknown): v is InputFile {
  return (
    typeof v === 'object' && v !== null &&
    '__file' in v && Boolean(v.__file) &&
    'bytes' in v && Boolean(v.bytes)
  );
}

/** A well-formed value for a `multiple` file input: an array of loaded FileRefs.
 *  Stray non-file entries are not tolerated - the whole value must be clean. */
export function isFileArrayValue(v: unknown): v is InputFile[] {
  return Array.isArray(v) && v.every(isFileValue);
}

/**
 * Coerce any candidate value into a well-formed {@link TableValue}, or null when
 * it isn't table-shaped at all. Cells and headings become trimmed-of-nothing plain
 * strings (numbers/booleans stringify; objects/arrays are rejected per-cell to '');
 * every row is padded with '' or truncated to `columns.length`, so downstream
 * consumers (template pagination, the URL codec, shells) can index cells by column
 * position without guarding ragged data.
 */
export function normalizeTableValue(v: unknown): TableValue | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const o = v as { columns?: unknown; rows?: unknown };
  if (!Array.isArray(o.columns) || !Array.isArray(o.rows)) return null;
  const cell = (c: unknown): string =>
    typeof c === 'string' ? c
    : (typeof c === 'number' || typeof c === 'boolean') ? String(c)
    : '';
  const columns = o.columns.map(cell);
  const rows = o.rows
    .filter((r): r is unknown[] => Array.isArray(r))
    .map(r => {
      const out = r.slice(0, columns.length).map(cell);
      while (out.length < columns.length) out.push('');
      return out;
    });
  return { columns, rows };
}

// Any non-null object value - the shape vector compounds (and the JSON-ish
// initial values they merge) take. Arrays pass too, mirroring the original
// `typeof v === 'object'` checks (a string-keyed read on one is undefined).
function isObjectValue(v: InputValue | null | undefined): v is { [key: string]: InputValue | undefined } {
  return typeof v === 'object' && v !== null;
}

/**
 * Render-level options surfaced as synthetic boolean inputs, so hooks can react to them
 * (onInit/onInput) and URL mode can set them - without a tool redeclaring them. Shared by
 * buildInputModel (the model) and parseUrlState (URL/CLI params): if only buildInputModel
 * knew about these, `?transparentBg=true` would be silently dropped on load, which is
 * exactly the bug this centralises away.
 */
export function syntheticInputs(manifest: InputManifest): InputSpec[] {
  if (manifest.designTool) return [];
  const declared = manifest.inputs ?? [];
  const synthetic: InputSpec[] = [];
  if (
    manifest.render?.transparentBg !== undefined &&
    !declared.some(i => i.id === 'transparentBg')
  ) {
    // A sidebar input, NOT group:'export': the background is a creative choice the
    // user makes alongside colour/theme, and they rarely open the export panel where
    // it used to hide. (convertPaths below stays in the export group - it only ever
    // affects the exported vector file, not the on-canvas result.)
    synthetic.push({
      id: 'transparentBg',
      label: 'Transparent background',
      type: 'boolean',
      default: Boolean(manifest.render.transparentBg),
      help: 'Remove the background fill so alpha-supporting formats (PNG/WebP/SVG) keep transparency.',
    });
  }

  // 'Convert paths' - auto-injected for any tool that exports a vector format.
  // Outlines text to paths in SVG/PDF so output renders identically without the
  // fonts installed. Off by default to keep live text; the export bridge reads its value as
  // opts.convertPaths. A tool can set render.convertPaths:false to suppress the
  // toggle entirely (e.g. capture tools, where text-outlining doesn't apply).
  const VECTOR_FORMATS = ['svg', 'emf', 'eps', 'eps-cmyk', 'pdf', 'pdf-cmyk'];
  if (
    manifest.render?.convertPaths !== false &&
    (manifest.render?.formats ?? []).some(f => VECTOR_FORMATS.includes(f)) &&
    !declared.some(i => i.id === 'convertPaths')
  ) {
    synthetic.push({
      id: 'convertPaths',
      label: 'Convert paths',
      type: 'boolean',
      default: false,
      group: 'export',
      help: 'Outline text as vector paths so SVG/PDF render identically without the fonts installed. Turn off to keep selectable, editable text.',
    });
  }
  return synthetic;
}

/**
 * @param manifest the tool manifest (inputs + render option slice)
 * @param opts.profile  user profile, for bindToProfile resolution
 * @param opts.initial  initial values (from saved state or URL)
 * @param opts.defaults  validated design-system defaults, below profile and initial values
 */
const CONTENT_INPUT_TYPES = new Set<InputType>([
  'text', 'longtext', 'url', 'table', 'blocks', 'asset', 'file', 'date', 'datetime-local',
]);

export function buildInputModel(
  manifest: InputManifest,
  { profile = {}, initial = {}, defaults = {} }: { profile?: ProfileValues; initial?: Record<string, InputValue>; defaults?: Record<string, InputValue> } = {},
): InputModelItem[] {
  const declared = manifest.inputs ?? [];
  const synthetic = syntheticInputs(manifest);
  const hasExplicitContent = declared.some(
    input => Object.hasOwn(initial, input.id) && initial[input.id] !== undefined && CONTENT_INPUT_TYPES.has(input.type),
  );

  return [...declared, ...synthetic].map(input => {
    const useDefault = !Object.hasOwn(initial, input.id) && Object.hasOwn(defaults, input.id)
      && !(input.bindToProfile && profile[input.bindToProfile] !== undefined);
    const blankSample = hasExplicitContent
      && input.sample === true
      && (input.type === 'text' || input.type === 'longtext')
      && !Object.hasOwn(initial, input.id)
      && !useDefault
      && !(input.bindToProfile && profile[input.bindToProfile] !== undefined);
    let value = blankSample
      ? ''
      : resolveInitialValue(input, profile, useDefault ? { ...initial, [input.id]: defaults[input.id]! } : initial);
    if (input.type === 'color' || input.type === 'blocks') {
      const fallback = defaultForType(input.type);
      const base = { ...input, value: fallback, isDirty: false, control: pickControl(input) };
      base.value = constrain(base, input.default ?? fallback);
      value = constrain(base, value);
    }
    const savedLinks = initial.__tokenLinks;
    const previous = savedLinks && typeof savedLinks === 'object' && !Array.isArray(savedLinks) && Object.hasOwn(savedLinks, input.id) ? (savedLinks as Record<string, InputValue>)[input.id] : undefined;
    return {
      ...input,
      value,
      isDirty: input.id in initial || useDefault,
      control: pickControl(input),
      ...(!isTokenValue(value) && ['color', 'number', 'text', 'longtext', 'select'].includes(input.type) && isAlias(previous) && previous.length <= 1024 ? { restoreTokenRef: previous } : {}),
    };
  });
}

/**
 * Resolve a select input value against declared options and their legacy
 * `aliases` (plan 378 M9). Returns the canonical `option.value` when matched,
 * or null when no option or alias matches.
 */
export function resolveSelectOptionValue(
  options: readonly SelectOption[] | undefined,
  value: unknown,
): string | null {
  if (!Array.isArray(options) || options.length === 0) return null;
  if (typeof value === 'object' && value !== null) return null;
  const raw = String(value);
  for (const option of options) {
    if (String(option?.value) === raw) return option.value;
  }
  for (const option of options) {
    if (Array.isArray(option?.aliases) && option.aliases.some((alias: string) => String(alias) === raw)) {
      return option.value;
    }
  }
  return null;
}

function resolveInitialValue(
  input: InputSpec,
  profile: ProfileValues,
  initial: Record<string, InputValue>,
): InputValue {
  // Vector holds a compound { fieldId: number }; merge any initial (URL/saved)
  // over the per-field defaults, clamped to each field's range.
  if (input.type === 'vector') return resolveVectorValue(input, initial[input.id]);
  // A file input only ever holds a loaded FileRef (bytes + metadata). URL/CLI
  // can carry an unresolved {__file, path} ref or a stray string - accept only a
  // ref that actually carries bytes (the shell loaded it); otherwise start blank.
  // (The CLI resolves path→bytes before createRuntime; the web picker provides the
  // bytes directly. Binary content is never expressible in a shareable URL.)
  if (input.type === 'file') {
    const v = initial[input.id];
    // A `multiple` file input holds an array of loaded FileRefs (empty when none);
    // a single one holds one ref or null. Accept only clean values so the model
    // never carries an unresolved {__file, path} ref or a stray string.
    if (input.multiple) return isFileArrayValue(v) ? v : (isFileValue(v) ? [v] : []);
    return isFileValue(v) ? v : null;
  }
  // A table initial (URL/saved state) is normalized on the way in so the model
  // never holds a ragged or non-string grid; unparseable → declared default.
  if (input.type === 'table') {
    const v = normalizeTableValue(initial[input.id]);
    if (v) return v;
    return normalizeTableValue(input.default) ?? { columns: [], rows: [] };
  }
  if (input.id in initial) {
    const raw = initial[input.id] ?? null;
    if (input.type === 'select' && input.options?.length && !input.brandFonts && raw !== null && !isTokenValue(raw)) {
      const canonical = resolveSelectOptionValue(input.options, raw);
      if (canonical !== null) return canonical;
    }
    return raw;
  }
  const bound = input.bindToProfile ? profile[input.bindToProfile] : undefined;
  if (input.bindToProfile && bound !== undefined) {
    return bound;
  }
  return input.default ?? defaultForType(input.type);
}

function resolveVectorValue(input: InputSpec, initial: InputValue | undefined): VectorValue {
  const fields = input.fields ?? [];
  const out: VectorValue = {};
  for (const f of fields) {
    let n = f.default ?? 0;
    const raw = isObjectValue(initial) ? initial[f.id] : undefined;
    if (raw !== undefined && raw !== null && raw !== '') {
      const parsed = Number(raw);
      if (!Number.isNaN(parsed)) n = parsed;
    }
    if (f.min !== undefined && n < f.min) n = f.min;
    if (f.max !== undefined && n > f.max) n = f.max;
    out[f.id] = n;
  }
  return out;
}

function defaultForType(type: InputType): InputValue {
  switch (type) {
    case 'text':
    case 'longtext':
    case 'url':
      return '';
    case 'number':
      return 0;
    case 'boolean':
      return false;
    case 'color':
      return '#000000';
    case 'select':
      return null;
    case 'asset':
      return null;
    case 'time':
    case 'datetime-local':
      return '';
    case 'blocks':
      return [];
    case 'vector':
      return {};
    case 'file':
      return null;
    case 'table':
      return { columns: [], rows: [] };
    default:
      return null;
  }
}

function pickControl(input: InputSpec): InputControl {
  if (input.type === 'number' && input.display === 'slider') return 'slider';
  if (input.type === 'longtext') return 'textarea';
  if (input.type === 'select') return 'select';
  if (input.type === 'asset') return 'asset-picker';
  if (input.type === 'color' && input.palette) return 'palette-picker';
  if (input.type === 'color') return 'color-picker';
  if (input.type === 'boolean') return 'checkbox';
  if (input.type === 'time') return 'time-input';
  if (input.type === 'datetime-local') return 'datetime-local-input';
  if (input.type === 'blocks') return input.tableColumns?.length &&
    !input.nesting && !input.addMenu && input.fields?.every(f =>
      !f.showIf && !f.showFor && ['text', 'url', 'color', 'boolean', 'number', 'select'].includes(f.type ?? 'text')
    ) ? 'table' : 'blocks';
  if (input.type === 'vector') return 'vector';
  if (input.type === 'file') return 'file-picker';
  if (input.type === 'table') return 'table';
  return 'text-input';
}

/**
 * Apply user input changes back to the model, with constraint enforcement.
 * Returns a new model array - caller passes it to the renderer.
 */
export interface InputWriteOptions {
  /** Explicit restoration metadata when replaying an authored edit. Null clears a previous link. */
  restoreTokenRefs?: Record<string, string | null>;
  /**
   * The token set a colour reference written into a blocks input with a
   * `tokenBindingsField` resolves against (plan 291 W4). A `{path}` alias or a
   * `var(--brand-token-…)` in a colour sub-field, and a `{@path …|}` text run, are
   * stored as the literal plus a link; with no set, as the previous literal plus an
   * unresolved link that the runtime's next resolve completes. Never the raw alias.
   */
  tokenSet?: TokenSet;
  /** The colour face a link stores: sRGB (default) or the wide-gamut one. */
  colorTarget?: 'srgb' | 'rec2020';
  /**
   * With `tokenSet`: also re-resolve the links the written rows already carry (field,
   * run and gradient tint links), so rows saved under another theme (an undo, a paste,
   * a peer's rows) land in the document's current one. A row already in this theme is
   * kept as the same object. The runtime passes it with the set of the theme in force.
   */
  refreshTokenLinks?: boolean;
}

export function updateInput(model: InputModelItem[], id: string, value: InputValue, options?: InputWriteOptions): InputModelItem[] {
  return model.map(input => {
    if (input.id !== id) return input;
    const constrained = constrain(input, value, options);
    const requested = options?.restoreTokenRefs;
    const previous = requested && Object.hasOwn(requested, id) ? requested[id] : isTokenValue(input.value) ? input.value.ref : input.restoreTokenRef;
    const restoreTokenRef = !isTokenValue(constrained) && isAlias(previous) && previous.length <= 1024 ? previous : undefined;
    return { ...input, value: constrained, isDirty: true, ...(restoreTokenRef ? { restoreTokenRef } : input.restoreTokenRef ? { restoreTokenRef: undefined } : {}) };
  });
}

/**
 * The input model's value gate - every write through `updateInput` (a keystroke, a
 * canvas commit, a `/multi` fan-out, `runtime.applyPatch`) passes here, and a value
 * the declared constraints reject keeps the input's PRIOR value rather than entering
 * the model. That "rejection = the old value" convention is what lets applyPatch
 * detect a rejected key (plans/100 section 11.11) without a second validation pass.
 *
 * NOT a policy engine: it enforces what the manifest DECLARES (an enum's options, a
 * number's range, a string's maxLength) and the value SHAPE each type is defined to
 * hold. Assets retain their reference shapes until resolveAssetRefs completes.
 * Colours accept supported paint syntax and token references with valid caches.
 *
 * Hook patches do NOT come through here (runtime.ts's mergePatch is the tool's own
 * trust boundary - a hook may compute anything for its own tool).
 */
function constrain(input: InputModelItem, value: InputValue, options?: InputWriteOptions): InputValue {
  if (input.type === 'color') return constrainColour(value, input.value);
  if (['number', 'text', 'longtext', 'select'].includes(input.type) && isTokenValue(value)) return value;
  if (input.type === 'number' && isAlias(value)) return value;
  if (input.type === 'select') {
    // The enum whitelist (plans/100 section 11.11's first named case). Only when the
    // manifest actually declares the options AND does not extend them at runtime:
    // a `brandFonts` select is appended to by the shell with the user's installed
    // families, so its declared list is not the whole truth - the same carve-out
    // engine/src/preflight.ts's checkSelectValue makes. Compared as strings because
    // a shell's select control hands back the option's value as text.
    const options = input.options;
    if (!Array.isArray(options) || options.length === 0 || input.brandFonts === true) return value;
    if (typeof value === 'object' && value !== null) return input.value;   // never an object
    return resolveSelectOptionValue(options, value) ?? input.value;
  }
  if (input.type === 'boolean') {
    if (typeof value === 'boolean') return value;
    // The canonical wire spellings a URL/CLI param carries (`?flag=1`), normalised
    // rather than rejected so those transports keep working. Anything else - an
    // object, an array, an arbitrary string - is not a boolean and is refused.
    if (value === 1 || value === '1' || value === 'true') return true;
    if (value === 0 || value === '0' || value === 'false' || value === '' || value === null) return false;
    return input.value;
  }
  if (input.type === 'date' || input.type === 'time' || input.type === 'datetime-local' || input.type === 'url') {
    // Plain-string types: the format is the control's business (and the tool's), but
    // an object or an array in one of them is garbage no writer legitimately sends.
    // `null` passes as the shell's "cleared" marker (a clear button hands it to every
    // type), and hydrates as empty exactly as it did before this gate existed.
    return typeof value === 'string' || value === null ? value : input.value;
  }
  if (input.type === 'blocks') {
    // A repeating field group is an ARRAY of rows, always. A non-array would break
    // every consumer that iterates it (template `{{#each}}`, the sidebar panel, the
    // collab row projection), so it keeps the prior value.
    if (!Array.isArray(value)) return input.value;
    let rows = value;
    if (input.tokenBindingsField) {
      if (options?.tokenSet && options.refreshTokenLinks) rows = resolveBlockTokenBindings(rows, input.tokenBindingsField, input.fields ?? [], options.tokenSet, options.colorTarget ?? 'srgb');
      else {
        const reconciled = reconcileBlockTokenBindings(rows, input.tokenBindingsField);
        rows = normaliseDesignColourRefs(reconciled, blockColourFields(input.fields ?? []), options?.tokenSet, options?.colorTarget ?? 'srgb', { metadataField: input.tokenBindingsField, refresh: false });
      }
    }
    return constrainBlockColours(input, rows);
  }
  if (input.type === 'text' || input.type === 'longtext') {
    if (
      input.type === 'longtext'
      && input.default
      && typeof input.default === 'object'
      && !Array.isArray(input.default)
      && value
      && typeof value === 'object'
      && !Array.isArray(value)
    ) {
      return value;
    }
    if (typeof value !== 'string') return input.value;
    if (input.maxLength && value.length > input.maxLength) {
      return value.slice(0, input.maxLength);
    }
    return value;
  }
  if (input.type === 'number') {
    const n = Number(value);
    if (Number.isNaN(n)) return input.value;
    if (input.min !== undefined && n < input.min) return input.min;
    if (input.max !== undefined && n > input.max) return input.max;
    return n;
  }
  if (input.type === 'file') {
    // A `multiple` input holds an array of FileRefs; keep only clean file entries
    // (empty array when cleared), never garbage.
    if (input.multiple) {
      if (isFileArrayValue(value)) return value;
      if (Array.isArray(value)) return value.filter(isFileValue);
      if (value === null) return [];
      return input.value;
    }
    // A picked file is a FileRef object (bytes + metadata) or null (cleared).
    // Reject anything else (e.g. a stray string) so the model can't hold garbage.
    if (value === null) return null;
    if (value && typeof value === 'object') return value;
    return input.value;
  }
  if (input.type === 'table') {
    // Only a well-formed grid may enter the model; anything else keeps the
    // current value (mirrors the file/vector garbage rejection).
    return normalizeTableValue(value) ?? input.value;
  }
  if (input.type === 'vector') {
    if (!isObjectValue(value)) return input.value;
    const fields = input.fields ?? [];
    const out: { [key: string]: InputValue | undefined } =
      { ...(isObjectValue(input.value) ? input.value : {}) };
    for (const f of fields) {
      if (value[f.id] === undefined) continue;
      let n = Number(value[f.id]);
      if (Number.isNaN(n)) continue;
      if (f.min !== undefined && n < f.min) n = f.min;
      if (f.max !== undefined && n > f.max) n = f.max;
      out[f.id] = n;
    }
    return out;
  }
  return value;
}

function colourLiteral(value: unknown, depth = 0): string | null {
  if (typeof value !== 'string' || value.length > 1024 || /[<>"'&;\\\p{Cc}]/u.test(value)) return null;
  const text = value.trim();
  if (text === '' || /^(?:none|currentcolor)$/i.test(text)) return text;
  if (/^(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(text)) return '#' + text;
  if (parseColor(text)) return text;
  const variable = /^var\(\s*--[a-z0-9_-]+\s*(?:,\s*([\s\S]+))?\)$/i.exec(text);
  return variable && depth < 4 && (variable[1] === undefined || colourLiteral(variable[1], depth + 1) !== null) ? text : null;
}

function constrainColour(value: InputValue, fallback: InputValue): InputValue {
  if (value === null) return null;
  if (isTokenValue(value)) {
    if (!value.ref || value.ref.length > 1024) return fallback;
    if (value.value === undefined || value.value === null) return value;
    const cached = colourLiteral(value.value);
    return cached !== null ? cached === value.value ? value : { ...value, value: cached } : { ...value, value: undefined };
  }
  if (isAlias(value) && value.length <= 1024) return { ref: value };
  return colourLiteral(value) ?? fallback;
}

function constrainBlockColours(input: InputModelItem, rows: InputValue[]): InputValue[] {
  const fields = blockColourFields(input.fields ?? []);
  if (!fields.length) return rows;
  const previous = Array.isArray(input.value) ? input.value : [];
  let changed = false;
  const next = rows.map((row, index) => {
    if (!isObjectValue(row) || Array.isArray(row)) return row;
    let result = row;
    const old = previous[index];
    for (const field of fields) {
      if (row[field] === undefined) continue;
      const prior = isObjectValue(old) && !Array.isArray(old) ? colourLiteral(flattenValue(old[field] ?? '')) ?? '' : '';
      const colour = constrainColour(row[field]!, prior);
      if (colour === row[field]) continue;
      if (result === row) result = { ...row };
      result[field] = colour;
      changed = true;
    }
    return result;
  });
  return changed ? next : rows;
}

/** Flatten the model into a plain { id: value } object for template hydration.
 * A direct loop (vs Object.fromEntries(map(...))) avoids the intermediate pair-array
 * allocations on this per-keystroke hot path. Input ids are schema-constrained to
 * `^[a-zA-Z][a-zA-Z0-9_]*$`, so no `__proto__` key is possible. */
export function modelToValues(model: InputModelItem[]): Record<string, InputValue> {
  const out: Record<string, InputValue> = {};
  for (const i of model) out[i.id] = flattenValue(i.value);
  return out;
}

/** Portable restoration hints, separate from the local values a renderer consumes. */
export function tokenRestoreRefsOf(model: readonly InputModelItem[]): Record<string, string> {
  return Object.fromEntries(model.filter(input => !isTokenValue(input.value) && isAlias(input.restoreTokenRef)).map(input => [input.id, input.restoreTokenRef!]));
}

// Scalar types available to local summaries and export fingerprints.
const SUMMARISABLE_TYPES = new Set<string>([
  'text', 'longtext', 'number', 'boolean', 'color', 'select', 'url', 'date', 'time', 'datetime-local',
]);
// Text/longtext are kept in FULL (not truncated to the scalar sample length) so the
// verifiable copy matches what the asset shows - capped only against a pathological
// manifest. Non-text scalars keep the short `maxValueLen` sample.
const TEXT_VALUE_CAP = 4000;

/**
 * A compact, human-readable digest of a tool's scalar inputs - id → short string
 * for local display, so a summary answers "what was this made from": the
 * colours, sizes, toggles and short text it was rendered with.
 *
 * Privacy-aware: skips uploads and repeating groups (see {@link SUMMARISABLE_TYPES})
 * and profile-bound inputs, so a user's pre-filled name/email never rides along
 * unless they opted into authorship separately; drops empties; appends a number's
 * unit ("12 mm"). Text and longtext are recorded IN FULL (bounded by TEXT_VALUE_CAP)
 * - the exact rendered copy is a tamper-relevant signal - while other scalars keep a
 * short sample. Bounded by `maxEntries`. Never throws - enrichment must not fail an export.
 */
export function summarizeInputs(
  model: readonly InputModelItem[],
  { maxValueLen = 48, maxEntries = 24 }: { maxValueLen?: number; maxEntries?: number } = {},
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const item of model) {
    if (Object.keys(out).length >= maxEntries) break;
    if (!item || !SUMMARISABLE_TYPES.has(item.type) || item.bindToProfile) continue;
    const v = flattenValue(item.value);
    if (typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') continue;
    let s = String(v).trim();
    if (!s) continue;
    if (item.unit && typeof v === 'number') s += ` ${item.unit}`;
    // Text keeps its full copy (bounded); other scalars keep the short sample.
    const cap = (item.type === 'text' || item.type === 'longtext') ? TEXT_VALUE_CAP : maxValueLen;
    if (s.length > cap) s = s.slice(0, Math.max(1, cap - 1)) + '…';
    out[item.id] = s;
  }
  return out;
}

/**
 * The model as hooks should see it: token-backed colour values flattened to their
 * resolved hex string, matching what templates (and CLI/JSON export) receive. The
 * `{ ref, value }` shape is an engine implementation detail for keeping a colour
 * linked to a token; leaking it to hooks breaks the common `(inputs.x || '').trim()`
 * pattern. Other values (incl. AssetRefs, which carry no `ref`) pass through.
 */
export function modelForHooks(model: InputModelItem[]): InputModelItem[] {
  return model.map(i => {
    const v = flattenValue(i.value);
    return v === i.value ? i : { ...i, value: v };
  });
}

/**
 * The input types an export credential records as readable values: choices a
 * person made from the tool's own options (menus, numbers, switches, colours).
 * Every other recorded type is free text a person typed (titles, names, notes,
 * links, dates), and those travel only as a fingerprint.
 */
export const CREDENTIAL_READABLE_TYPES: ReadonlySet<string> = new Set(['select', 'number', 'boolean', 'color']);

/**
 * The active scalar inputs for an export credential: a readable value for each
 * choice (see CREDENTIAL_READABLE_TYPES, formatted as summarizeInputs does, a
 * number with its unit) and a `sha256:` fingerprint of everything typed, so the
 * text itself never rides in the file. Profile-bound fields and inactive
 * controls are left out.
 */
export async function summarizeInputDigests(
  model: readonly InputModelItem[],
  { maxEntries = 24 }: { maxEntries?: number } = {},
): Promise<Record<string, string>> {
  const values = modelToValues([...model]);
  const eligible = model.filter(item => item && SUMMARISABLE_TYPES.has(item.type)
    && !item.bindToProfile && matchesShowIf(item.showIf, values));
  const readable = summarizeInputs(eligible.filter(item => CREDENTIAL_READABLE_TYPES.has(item.type)), { maxEntries: Infinity });
  const out: Record<string, string> = {};
  for (const item of eligible) {
    if (Object.keys(out).length >= maxEntries) break;
    const value = flattenValue(item.value);
    if (!['string', 'number', 'boolean'].includes(typeof value) || !String(value).trim()) continue;
    if (CREDENTIAL_READABLE_TYPES.has(item.type)) {
      if (readable[item.id] !== undefined) out[item.id] = readable[item.id]!;
      continue;
    }
    try {
      out[item.id] = `sha256:${await sha256Hex(new TextEncoder().encode(JSON.stringify([item.type, value, item.unit ?? ''])))}`;
    } catch { /* optional enrichment */ }
  }
  return out;
}

// A token-backed value hydrates from its resolved or cached scalar.
// the template (and CLI/JSON export) only ever sees a plain colour string. The
// runtime refreshes `.value` from the live token set before this; the cached hex
// is the fallback. Plain values (incl. AssetRefs, which carry no `ref`) pass through.
export function flattenValue(v: InputValue): InputValue {
  if (!isTokenValue(v)) return v;
  // Unsupported composite caches and missing values hydrate as empty text.
  return typeof v.value === 'string' || typeof v.value === 'number' ? v.value : '';
}

/**
 * Input id → the dotted token path it inherits, for every input still carrying a
 * `{ref, value}` after `resolveTokenRefs` (a token-linked colour) (plans/222). The
 * source that `flattenValue`/`modelToValues` erase on the way to the template - the
 * runtime feeds this to `resolvePaintBindings` so an inherited colour survives into
 * the `.penpot` export as an applied-token binding. Empty when no input is
 * token-linked, which is most renders.
 */
export function tokenBindingsOf(model: InputModelItem[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const input of model) {
    const v = input.value;
    if (!isTokenValue(v)) continue;
    const path = aliasPath(v.ref) ?? v.ref.replace(/^\{|\}$/g, '');
    if (path) out[input.id] = path;
  }
  return out;
}

/**
 * Content-derived export filename (plans/140 S1). `render.filenameFrom` names
 * input ids whose VALUES name the exported file - "ana-kovac", not a fifth
 * "Event Name Badge.pdf". Returns the slug of the listed values in order, or
 * null when the manifest opts out or every listed value is empty (callers keep
 * their existing fallback, the tool name). A URL value contributes its host and
 * path ("https://suse.com/events" - "suse-com-events") so link tools name by
 * destination. Pure string derivation shared by the web export bar and the
 * batch grid, so both produce the same name for the same values.
 */
export function deriveExportFilename(
  manifest: { render?: { filenameFrom?: unknown } },
  values: Record<string, unknown>,
): string | null {
  const ids = manifest.render?.filenameFrom;
  if (!Array.isArray(ids) || ids.length === 0) return null;
  const parts: string[] = [];
  for (const id of ids) {
    const v = flattenValue(values[String(id)] as InputValue);
    if (v == null || v === '' || typeof v === 'object') continue;
    let s = String(v);
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) {
      try { const u = new URL(s); s = `${u.hostname}${u.pathname}`; } catch { /* keep the raw string */ }
    }
    const slug = s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 40).replace(/-+$/, '');
    if (slug) parts.push(slug);
  }
  return parts.length ? parts.join('-').slice(0, 80).replace(/-+$/, '') : null;
}

/** The notices in force, keyed by input id. Only inputs that have one appear. */
export type InputNoticeMap = Readonly<Record<string, InputNotice>>;

const NO_NOTICES: InputNoticeMap = Object.freeze({});

/**
 * Read the `inputNotices` value of a hook result (v1.358) into the set a shell
 * shows. A hook is tool code, so everything is checked: an entry for an id the
 * tool does not declare is left out and listed in `unknown`; an entry that is
 * not `{ tone, text }` with a known tone and some text is left out and listed in
 * `invalid`; `null` means no notice. Text is plain text: control characters
 * become spaces, the ends are trimmed and the rest is cut to
 * INPUT_NOTICE_TEXT_MAX. Anything but a plain object reads as the empty set.
 */
export function readInputNotices(
  raw: unknown,
  inputIds: ReadonlySet<string>,
): { notices: InputNoticeMap; unknown: string[]; invalid: string[] } {
  const unknown: string[] = [];
  const invalid: string[] = [];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { notices: NO_NOTICES, unknown, invalid };
  const out: Record<string, InputNotice> = {};
  let any = false;
  for (const id of Object.keys(raw as Record<string, unknown>).sort()) {
    const entry = (raw as Record<string, unknown>)[id];
    if (entry == null) continue;
    if (!inputIds.has(id)) { unknown.push(id); continue; }
    const { tone, text } = (typeof entry === 'object' ? entry : {}) as { tone?: unknown; text?: unknown };
    if (typeof text !== 'string' || !(INPUT_NOTICE_TONES as readonly unknown[]).includes(tone)) { invalid.push(id); continue; }
    // biome-ignore lint/suspicious/noControlCharactersInRegex: control characters are what this removes
    let clean = text.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').trim();
    if (clean.length > INPUT_NOTICE_TEXT_MAX) {
      clean = clean.slice(0, INPUT_NOTICE_TEXT_MAX);
      // Never end on half of a surrogate pair.
      const last = clean.charCodeAt(clean.length - 1);
      if (last >= 0xd800 && last <= 0xdbff) clean = clean.slice(0, -1);
    }
    if (!clean) { invalid.push(id); continue; }
    out[id] = Object.freeze({ tone: tone as InputNoticeTone, text: clean });
    any = true;
  }
  return { notices: any ? Object.freeze(out) : NO_NOTICES, unknown, invalid };
}

/** Whether two notice sets say the same thing. */
export function sameInputNotices(a: InputNoticeMap, b: InputNoticeMap): boolean {
  if (a === b) return true;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every(id => b[id] !== undefined && b[id]!.tone === a[id]!.tone && b[id]!.text === a[id]!.text);
}

interface ChatSelection {
  chatInputs?: readonly string[];
  lockedInputs?: readonly string[];
}

/** Later selections replace the order. Locks accumulate across every layer. */
export function resolveChatInputs(model: InputModelItem[], ...layers: ChatSelection[]) {
  const values = modelToValues(model);
  const locked = new Set(layers.flatMap(layer => layer.lockedInputs ?? []));
  const ids = layers.findLast(layer => layer.chatInputs)?.chatInputs ?? [];
  return ids.flatMap(id => {
    const input = model.find(item => item.id === id);
    return input ? [{ ...input, label: input.label ?? id, visible: matchesShowIf(input.showIf, values), locked: locked.has(id) }] : [];
  });
}

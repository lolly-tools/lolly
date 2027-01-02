// SPDX-License-Identifier: MPL-2.0
/**
 * Tool manifest - authoring types (`tool.json`).
 *
 * The AUTHORITATIVE contract for a manifest is the JSON Schema shipped alongside
 * this package (`@lolly-tools/core/schema/tool.schema.json`), enforced by
 * {@link validateTool} and by Lolly's catalog CI. These TypeScript types are an
 * authoring CONVENIENCE. They give editor autocomplete and type-checking when you
 * write your manifest as a typed object via {@link defineTool}. They intentionally
 * mirror the schema; where the two ever disagree the SCHEMA wins (and the repo's
 * drift-guard test fails). Type-specific input members (blocks sub-fields, vector
 * field specs, and so on) are deliberately left to the schema. {@link InputSpec}
 * carries an index signature so those extra members type-check while the schema
 * validates them.
 */
import type { Capability, ExportFormat, TokenAxisKind } from './host-v1.ts';
import type { HostApiName } from './host-v1/apis.ts';
import type { RenditionOf } from './rendition-v1.ts';

/**
 * What a tool does with one kind of theme group. `ignore` is the only behaviour
 * today; a later one is an additive member here and in the schema's enum.
 */
export type ToolTokenAxisBehaviour = 'ignore';

/**
 * A manifest's `tokenAxes` map (plans/319): axis kind to behaviour, for a tool
 * whose colours are its content.
 *
 * ```json
 * "tokenAxes": { "colourway": "ignore" }
 * ```
 *
 * An ignored kind renders in that group's canonical option for this tool
 * (the option marked `canonical`, else the first one authored), whatever a link,
 * a saved session or the design system's own stored choice asks for, and the
 * web shell hides that group's control in this tool. For `mode`, the ungrouped
 * light and dark group counts when no group declares the kind. The CLI and MCP
 * report a choice the tool ignored instead of dropping it silently.
 */
export type ToolTokenAxes = Partial<Record<TokenAxisKind, ToolTokenAxisBehaviour>>;

/** The kinds of input a tool can declare. Mirrors the schema's `inputs[].type` enum. */
export type InputType =
  | 'text'
  | 'longtext'
  | 'number'
  | 'boolean'
  | 'color'
  | 'select'
  | 'asset'
  | 'date'
  | 'time'
  | 'datetime-local'
  | 'url'
  | 'blocks'
  | 'vector'
  | 'file'
  | 'table';

/** One choice in a `select` input. */
export interface SelectOption {
  value: string;
  label?: string;
  /** Legacy option values accepted on input and normalized to `value` (plan 378 M9). */
  aliases?: string[];
  /** Offer this option only while the model matches: one map of input id to an
   *  accepted value (or list of values), every pair required, or a list of such
   *  maps, any one sufficient. The selected option always stays offered. */
  showIf?: Record<string, unknown> | Array<Record<string, unknown>>;
  /** Short pill shown beside the option (e.g. 'vector'/'raster'). Any option with a
   *  badge switches the select to a badged picker in the web shell. */
  badge?: string;
  /** Export formats offered while this option is selected: a subset of
   *  render.formats, letting the option drive the export format bar. */
  formats?: string[];
  /** Icon name from the web shell's registry, shown by `icon-toggle` and badged
   *  pickers, and by a `picker` tile with no `glyph`. */
  icon?: string;
  /** SVG path data for a 24 by 24 box, drawn as an outline on a `picker` tile
   *  and its trigger. At most 900 characters of path commands and numbers. */
  glyph?: string;
  /** A short heading. A `picker` select draws options that share one under that
   *  heading, in manifest order, with groups in order of first appearance. */
  group?: string;
}

/**
 * One declared input - the tool's public control surface. The shell renders every
 * input generically from this declaration and each is expressible as a URL param.
 * Only the members common to the built-in input types are named here; richer,
 * type-specific members are validated by the schema and accepted via the index
 * signature.
 */
export interface TableFieldSpec {
  key: string;
  label: string;
  /** Stable stored column heading, independent of the translated label. */
  column?: string;
  aliases?: string[];
  editor?: 'text' | 'date' | 'time' | 'choice' | 'url';
  choices?: string[];
  primary?: boolean;
  required?: boolean;
  identity?: boolean;
  /** Key of the date field paired with this time for bulk shifting. */
  dateField?: string;
}

export interface TableEditorSpec {
  title: string;
  fields: TableFieldSpec[];
  /** A tool-computed list of row/message diagnostics. */
  diagnostics?: string;
  preview?: { date: string; time: string; input: string };
}

export interface InputSpec {
  id: string;
  type: InputType;
  /** Alternative names for edit requests. Never keys in links or saved state. */
  editAliases?: string[];
  label?: string;
  help?: string;
  /** Always-visible fine print above the control (help hides behind an info
   *  button), e.g. the consent disclosure on a network-triggering input. */
  notice?: string;
  required?: boolean;
  default?: unknown;
  /** Pre-fill from the user profile, e.g. `"firstname"`. */
  bindToProfile?: string;
  /** Personal content omitted from generated links until reviewed for sharing. */
  sharePrivacy?: 'personal';
  /** Short URL-param alias for compact links, e.g. `"textColor"` → `"tc"`. */
  urlKey?: string;
  /** Collapsible sidebar section this control renders under. */
  section?: string;
  group?: string;
  /** Show this input only while the named inputs hold the given values: one map
   *  (every pair required; a value may be a list of accepted values) or a list of
   *  maps (any one sufficient). */
  showIf?: Record<string, unknown> | Array<Record<string, unknown>>;
  // text / longtext
  maxLength?: number;
  minLength?: number;
  pattern?: string;
  rows?: number;
  placeholder?: string;
  /** Marks the default as illustrative sample copy (Plan 378 D9a). */
  sample?: boolean;
  // number
  min?: number;
  max?: number;
  step?: number;
  display?: 'input' | 'slider' | 'select' | 'icon-toggle' | 'pill' | 'segmented' | 'picker' | 'curve';
  unit?: string;
  suffix?: string;
  /** Named columns and optional form controls for a string-valued table. */
  tableEditor?: TableEditorSpec;
  // color
  palette?: string;
  swatchesOnly?: boolean;
  // select
  options?: SelectOption[];
  // asset
  assetType?: string;
  allowUpload?: boolean;
  filter?: Record<string, unknown>;
  // file
  accept?: string[];
  maxSize?: number;
  /** Type-specific members (blocks/vector/…) are validated by the schema. */
  [key: string]: unknown;
}

/**
 * The `render` block - canvas size, output formats, and layout behaviour.
 * `formats` entries are validated against the schema's format enum.
 */
export interface RenderSpec {
  /** Load presentation.js as the tool's portable browser runtime. */
  portable?: boolean;
  width: number;
  height: number;
  formats: string[];
  layout?: string;
  export?: boolean;
  /** `false` suppresses the left-panel input sidebar even though the tool declares
   *  inputs: they ride the synced input model (URL / collaboration / saved sessions /
   *  CLI), but the tool's own template owns their editing UI (e.g. Run Web Code's code
   *  panes). A full-bleed tool that still exports keeps its export pill and canvas.
   *  The declared inputs are a pure DATA channel the template must NOT reference. */
  sidebar?: boolean;
  /** Keep live edits out of the address bar; explicit URL inputs remain supported. */
  urlSync?: boolean;
  dims?: boolean;
  /** Set false to offer pixels only. The download bar hides the physical-unit
   *  selector and DPI field, so an on-screen pixel is an exported pixel. */
  units?: boolean;
  paged?: boolean;
  /** Which edge a paged tool's slide-sorter filmstrip runs along. `'left'` (the
   *  default) is a vertical rail beside the canvas, or right for tall documents.
   *  `'bottom'` is the deck-strip shape, for tools whose pages are wide and few
   *  (cards, slides), where a left rail eats the width the page needs. */
  filmstrip?: 'left' | 'bottom';
  /** `false` hides the 'Print marks & bleed' card (multi-page tools). `true`
   *  DECLARES PRINT INTENT: the card's master toggle defaults ON for every
   *  print-capable format. Unset: card offered, but marks/bleed default OFF for
   *  the RGB vector formats (pdf/svg/eps) and ON only for the separating press
   *  formats (pdf-cmyk/cmyk-tiff/eps-cmyk). */
  printMarks?: boolean;
  transparentBg?: boolean;
  /** The tool lays itself out for the canvas size (engine 1.293). When the size
   *  changes, the runtime runs `onInput` with `id: '__canvasSize'` and repaints;
   *  hooks read the size as `ctx.canvasSize`, templates as `@canvasSize`. Without
   *  it the runtime only records the size. */
  followsCanvasSize?: boolean;
  c2pa?: boolean;
  /** `false` starts this tool's exports without the Lolly Imprint, the invisible
   *  pixel watermark (engine 1.416). Unset means on. Someone can still ask for the
   *  mark on one export, and Content Credentials (`c2pa`) are not affected. */
  imprint?: boolean;
  /** Marks a device-recording tool (requires `host.recorder` + the matching
   *  `'microphone'`/`'camera'` capability): which record affordance the shell
   *  mounts. `'screen'` is display capture via `host.recorder`. */
  capture?: 'audio' | 'video' | 'av' | 'screen';
  /** Speech to text, declared instead of built (v1.150). `source` names the asset
   *  input holding the audio/video, `target` the text input the cues are written
   *  into (one write, so one undo step), `format` what is written ('srt' default,
   *  'vtt', or 'words' - the plain spoken text). `auto` names a boolean input:
   *  while it is true a newly recorded or picked source transcribes with no click.
   *  Feature-detected on `host.speech.transcribeAvailable()`, never capability-
   *  gated - a shell without it mounts nothing and leaves the target untouched. */
  transcribe?: { source: string; target: string; format?: 'srt' | 'vtt' | 'words'; auto?: string };
  /** `false` mounts no live camera controls although the tool has an `onFrame` hook
   *  (engine 1.356). For a tool whose hook serves one mode: `when.set` turns the
   *  controls on for that mode. Unset means on, as before. */
  live?: boolean;
  /** Requested longest edge (px) for live-camera frames (see `MediaAPI`). */
  liveMaxEdge?: number;
  /** id of a number input whose value overrides `liveMaxEdge`: a user-facing
   *  resolution control. The runtime reads it at go-live and re-applies to the live
   *  stream whenever it changes, so the camera resolution follows a slider. */
  liveMaxEdgeInput?: string;
  convertPaths?: boolean;
  /** Multi-page ("carousel") editor config; names the number-input ids driving page count/size. */
  pages?: { count: string; width: string; height: string; gap?: number; min?: number; max?: number };
  /** Engine-driven pagination: `source` names a `table` input whose rows each
   *  produce one page. The runtime hydrates the template once per row, with a
   *  `page` context object ({ index, number, count, first, cells, fields }),
   *  and wraps each hydration in its own `[data-pdf-page]` box, so the tool
   *  authors ONE page and never manages pagination itself. Pair with
   *  `paged: true` for the scrolling all-pages canvas. */
  paginate?: { source: string };
  aspectWarning?: { min?: number; max?: number; message?: string };
  /** Input ids whose VALUES name the exported file (slugified, in order) - the
   *  download bar and the batch grid fall back to the tool name / tool id when
   *  absent or when every listed value is empty. See the engine's
   *  deriveExportFilename. */
  filenameFrom?: string[];
  preview?: Record<string, unknown>;
  video?: Record<string, unknown>;
  actions?: unknown[];
  /** Render settings that follow one input's value (engine 1.356). See {@link RenderWhen}. */
  when?: RenderWhen;
  [key: string]: unknown;
}

/**
 * `render.when`: while the input `input` holds `value` (or one of a list of values),
 * the keys under `set` replace the same keys of the `render` block. At any other
 * value the block is used as written. The engine's `resolveRender` reads it, and a
 * runtime answers the block in effect through `getRender()`.
 */
export interface RenderWhen {
  /** Id of a declared input. */
  input: string;
  /** The value, or the values, at which `set` applies. */
  value: string | number | boolean | Array<string | number | boolean>;
  set: {
    export?: boolean;
    webPreview?: boolean;
    actions?: Array<'copy' | 'download' | 'save' | 'share'>;
    live?: boolean;
    liveFacing?: 'user' | 'environment';
    liveCameraWhen?: { input: string; value: string };
  };
}

/** A `composes` entry - a nested render exposed to the template as `{{asset <id>}}`. */
export interface ComposeEntry {
  /** Name the composed asset is exposed under. */
  id?: string;
  /** id of the tool to render. */
  tool?: string;
  /** Child inputs; string values are Handlebars-bound to the parent context. */
  inputs?: Record<string, unknown>;
  format?: ExportFormat;
  width?: number;
  height?: number;
}

/**
 * Which lifecycle hooks a tool's `hooks.js` declares. Mirrors the schema's `hooks`
 * block exactly (`additionalProperties: false`). Declaring a hook here tells the
 * host to wire that lifecycle point to your module's matching export.
 */
export interface ToolHookFlags {
  onInit?: boolean;
  onInput?: boolean;
  onFrame?: boolean;
  onLevel?: boolean;
  beforeExport?: boolean;
  afterExport?: boolean;
  exportFile?: boolean;
  /**
   * The tool owns a raster still export at a bit depth the 8-bit DOM raster
   * cannot originate (16-bit/HDR PNG, OpenEXR, Radiance). The runtime (engine
   * 1.100+) calls it before host.export.render with { node, format, opts, host };
   * returning { bytes, mime } short-circuits the export to those bytes (computed
   * in float via host.codec), returning null declines and falls through. The
   * export panel opens the pro float formats (exr/hdr) for a tool that declares
   * this and has host.codec. See shells/web/src/views/tool-actions.ts.
   *
   * The bytes need not be a raster: the hook may own any tool-authored format for
   * a declared `format`. For example, color-palette returns an Adobe `.ase` swatch file
   * (host.color.paletteExportBytes) for `format === 'ase'` and declines the rest.
   */
  exportStill?: boolean;
}

/** One route through a tool's {@link ToolGuide}, e.g. "on a computer" vs "on a phone". */
export interface ToolGuideTrack {
  /** Stable key; the i18n sidecar path (`guide.tracks.<id>.…`) is built from it. */
  id: string;
  /** Tab label, one or two words. */
  label: string;
  /** Ordered steps. Plain text; `**bold**` is the only markup. */
  steps: string[];
  /** Optional closing caveat under the steps. */
  note?: string;
}

/**
 * A short walkthrough for the last mile a render can't teach on its own: where
 * the export goes and what to do with it there. The web shell shows it as a
 * dialog behind a help button beside the tool title, opened once automatically
 * on a device's first visit to the tool. A handful of steps, not documentation.
 */
export interface ToolGuide {
  /** Dialog heading; the shell falls back to a generic one when omitted. */
  title?: string;
  /** One or more routes. A single track renders as a plain list; several as tabs. */
  tracks: ToolGuideTrack[];
}

/**
 * One curated variant inside a template: a `values` overlay merged over the
 * template's base values, shallow and per input id, the preset winning. A blocks
 * input therefore carries its FULL replacement array, never a fragment. Deep-linked
 * as `?template=<tid>&preset=<pid>`.
 */
export interface TemplatePreset {
  chatInputs?: string[];
  lockedInputs?: string[];
  /** Stable id, unique within the template's `presets`. Permanent, like a tool id. */
  id: string;
  /** Display name shown on the chip. */
  name: string;
  description?: string;
  /** `size` and `pace` show as chips on the template. `retired` keeps an old `?preset=` link working and shows nowhere. */
  kind?: 'size' | 'pace' | 'retired';
  /** The overlay. Lives in the external template file; the synced index strips it. */
  values?: Record<string, unknown>;
}

/**
 * One named starting point for the "New from template" chooser.
 *
 * Two shapes satisfy this type, which is why `values` is optional: the EXTERNAL
 * file `tools/<id>/templates/<tid>.json`, which carries the seed, and the
 * metadata-only entry the synced catalog index carries, which strips it (and each
 * preset's) so templates cost nothing at rest however large a seed grows.
 */
export interface TemplateVariant {
  chatInputs?: string[];
  lockedInputs?: string[];
  /** Lead the tools gallery with this editable template. At most one per theme. */
  galleryCover?: boolean;
  /** Choose suitable ink for transparent artwork; dark also serves the brand theme. */
  galleryTheme?: 'light' | 'dark';
  /** Stable id, equal to the file basename. The `?template=<id>` address. */
  id: string;
  /** Display name shown on the chooser tile. */
  name: string;
  description?: string;
  /** Optional grouping label; tiles sharing one are grouped in the chooser. */
  category?: string;
  /** Optional thumbnail: a tool-relative asset path or data URI. */
  thumb?: string;
  /** Optional curated motion metadata (Design). */
  motion?: Record<string, unknown>;
  /** The full input seed a fresh session opens with. */
  values?: Record<string, unknown>;
  presets?: TemplatePreset[];
}

/**
 * A parsed tool manifest. Author it with {@link defineTool} for type-checking, then
 * validate with {@link validateTool} before shipping (Lolly's catalog CI does the
 * same). `id` is a permanent contract: never rename or reuse it.
 */
export interface ToolManifest {
  chatInputs?: string[];
  lockedInputs?: string[];
  openWith?: import('./asset-open-v1.ts').AssetOpenIntentV1[];
  designTool?: import('./design-tool-v1.ts').DesignToolPolicyV1;
  id: string;
  name: string;
  version: string;
  engineVersion: string;
  /**
   * Optional design-system version this tool renders against (plans/97 section 6a): a
   * published version's slug, or `'latest'` for the edit head. Author-controlled
   * stability: a pinned tool keeps rendering against its version whatever gets
   * republished.
   *
   * Unlike {@link ToolManifest.engineVersion} this is NOT enforced at load. A pin
   * naming a version the device does not have falls through to the active version
   * and then to the head, so a tool always draws; a render can override it with
   * `?designv=`. On a device that never published a version it has no effect.
   */
  designVersion?: string;
  /**
   * How this tool treats each kind of theme group a design system declares
   * (plans/319). See {@link ToolTokenAxes}.
   */
  tokenAxes?: ToolTokenAxes;
  status: 'official' | 'community' | 'experimental';
  render: RenderSpec;
  inputs: InputSpec[];
  description?: string;
  /** Handlebars template for the canvas's accessible label. */
  a11yLabel?: string;
  category?: string;
  new?: boolean;
  listed?: boolean;
  /** Use an icon when personal media or a capture is needed before a useful output exists. */
  galleryArt?: 'render' | 'icon';
  /** Open directly on a fresh start while keeping New from template available. */
  startInEditor?: boolean;
  /** The tool assumes it is the ONLY instance on the page - it parks a mutable handle
   *  on `window` and disposes the previous instance when a new one mounts, and/or holds
   *  a WebGL context (capped ~16/tab), so N live copies can't coexist. Multi-edit renders
   *  such a tool's cells as sequential still previews rather than N live instances (which
   *  would dispose each other). Default false: an ordinary tool runs live in every cell. */
  singleInstance?: boolean;
  /** `'on-device'` marks a privacy utility: never watermarked, no embedded provenance. */
  privacy?: 'on-device';
  tags?: string[];
  /** Marks this tool for the gallery's "Featured" hero row. Its presence (even
   *  `{}`) includes the tool. `blurb` is the one-line hook shown over the hero
   *  tile; `order` an ascending sort key; `variants` a DEPRECATED alias for
   *  top-level `examples` (which wins when both are present). */
  featured?: { blurb?: string; order?: number; variants?: unknown[] };
  examples?: unknown[];
  /** Named starting points for the web shell's "New from template" chooser (shown
   *  only on a blank fresh open). The source of truth is one file per template in
   *  `tools/<id>/templates/<tid>.json`; this inline field is the fallback for a tool
   *  that prefers its metadata in the manifest. `values` is a full input seed read
   *  in-process (never packed into the URL), and the reserved `?template=<id>` param
   *  launches one directly, skipping the chooser. Additive: a tool without it is
   *  unchanged, and the manifest `default` composition still renders on
   *  URL-mode/CLI/deep-link opens. */
  templates?: TemplateVariant[];
  capabilities?: Capability[];
  /**
   * Optional HostV1 APIs this tool calls without feature-detecting them
   * (`host.text`, `host.pdf`, …). The runtime refuses to mount on a shell that
   * lacks one, before any hook runs, and a gallery can grey the tool out there.
   * Names are the optional members of `HostV1` (`HOST_V1_OPTIONAL_APIS`).
   */
  requires?: HostApiName[];
  /**
   * The tool's output is a rendition of one picture the person gives it (a colour
   * grade, a filter, a format conversion). When that input's picture carries Content
   * Credentials of its own, a stamped export records it as the export's `parentOf`
   * ingredient, opened first, and writes `action` where a new file writes
   * `c2pa.created` (C2PA 2.2 section 18.15.3). Every other picture stays a component.
   * An input whose picture has no credential changes nothing and adds no
   * ingredient. `input` is the id of a top-level `asset` input (engine 1.341).
   */
  renditionOf?: RenditionOf;
  /** `'network'`-capability config: the https URL allowlist the host builds `host.net`
   *  from. A trailing `*` on an entry is a prefix wildcard; otherwise it permits that
   *  exact URL. Absent ⇒ every `host.net` fetch rejects. */
  network?: { allowlist: string[] };
  composes?: ComposeEntry[];
  /** Optional "now what?" walkthrough shown by the shell (see {@link ToolGuide}). */
  guide?: ToolGuide;
  hooks?: ToolHookFlags;
  /**
   * Request Worker execution for a verified built-in tool's hooks (engine
   * 1.105+, plans/86-worker-isolation-hooks.md M2) instead of the default
   * in-realm `new Function` path. Set only once hooks.js is verified never to
   * touch DOM globals (document/window/Image/canvas). The receiving shell owns
   * the actual trust decision: sideloaded/remote hooks are forced into strict
   * isolation and fail closed when it is unavailable, regardless of this hint.
   */
  isolate?: boolean;
}

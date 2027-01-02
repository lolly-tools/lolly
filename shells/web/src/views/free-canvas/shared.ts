// SPDX-License-Identifier: MPL-2.0
/**
 * Module-level declarations of free-canvas.ts that its feature modules use: the types,
 * constants and pure helpers that used to sit above initFreeCanvas(). Moved here verbatim so
 * no feature module has to import the orchestrator file. The design tool (free canvas) view.
 */
import type { Box, CanvasSnapIndex } from '../free-canvas-math.ts';
import type { DesignChromeOpts } from '../design-ports.ts';
import type { SplineKind, SplineNode } from '@lolly/engine';

// ── local types ───────────────────────────────────────────────────────────────
// `Box` (a flat per-tool record, field names configured via cfg.*Field) is imported from
// free-canvas-math.ts so the overlay and the pure geometry share one honest type
// (`{ [key: string]: InputValue | undefined }`).
export interface Point {
  x: number;
  y: number;
}
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
  rot?: number;
}
export interface AABB {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  w?: number;
  h?: number;
}
export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}
export interface Canvas {
  w: number;
  h: number;
}
export interface Metrics {
  cr: DOMRect;
  sr: DOMRect;
  scale: number;
}
/** The painted canvas by id (stage.ts, `canvasIndex`). */
export interface CanvasIndex {
  /** The first `.lolly-box[data-box-id]` per id, in document order: what `querySelector` returns. */
  boxes: Map<string, HTMLElement>;
  /** The first `.lolly-frame-page[data-frame-id]` per id. */
  frames: Map<string, HTMLElement>;
  /** Every `.lolly-box[data-box-id]` in document order, for the accessibility stamps' walk. */
  list: HTMLElement[];
  /** Further boxes that repeat an id already in `boxes`, so a stamp reaches every one. */
  repeats: Map<string, HTMLElement[]>;
  /** Ids the selectors were asked for since the build and did not find (a group row has
   *  no element), so a miss scans once per paint rather than once per frame. */
  noBox: Set<string>;
  noFrame: Set<string>;
  /** One element of the build. A paint that threw part way replaces the canvas with no
   *  paint signal; this leaving the document is how the index notices. */
  probe: HTMLElement | null;
}
export type HandleName = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

/** One entry of a `canvas.addKinds` list - a "kind" the add-box menu can create. */
export interface AddKind {
  id: string;
  label?: string;
  seed?: Box;
}

/** The subset of a blocks-field declaration the editor reads: the font select's
 *  declared options drive the typography menus, so the editor writes exactly the
 *  wire values the tool's hooks.js understands (e.g. 'SUSE'/'SUSE Mono' on the
 *  SUSE profile, 'sans'/'mono' on lolly-start). */
export interface BlockFieldDef {
  id: string;
  default?: unknown;
  options?: Array<{ value?: unknown; label?: string }>;
  /** A number field's manifest bounds, read into `fc.boxFieldBounds` for Scale's clamps. */
  min?: unknown;
  max?: unknown;
}
export interface FontOption {
  value: string;
  label: string;
}

/** The free-form per-tool `canvas` schema block (from the manifest). */
export interface CanvasCfg {
  idField?: string;
  xField?: string;
  yField?: string;
  wField?: string;
  hField?: string;
  rotationField?: string;
  fillField?: string;
  gradField?: string;
  opacityField?: string;
  shapeField?: string;
  radiusField?: string;
  imageField?: string;
  fitField?: string;
  imgPosField?: string;
  blendField?: string;
  textField?: string;
  textDocumentInput?: string;
  textStoryField?: string;
  textFrameField?: string;
  textColorField?: string;
  fontSizeField?: string;
  alignField?: string;
  valignField?: string;
  weightField?: string;
  fontField?: string;
  lineHeightField?: string;
  trackingField?: string;
  ligaturesField?: string;
  alternatesField?: string;
  padField?: string;
  fitTextField?: string;
  groupField?: string;
  clipField?: string;
  shadowField?: string;
  shadowColorField?: string;
  shadowXField?: string;
  shadowYField?: string;
  shadowBlurField?: string;
  /** Vector sub-fields (the `boxes` fields Stage C appends: an authored path plus its
   *  stroke paint and fill rule). `pathField` is the FEATURE FLAG for the whole
   *  vector-operations section of the context menu - a tool that declares no path
   *  sub-field has nowhere to put a boolean result, so it is not offered one. Every
   *  entry degrades to "absent", never to "throws", on a manifest that predates them. */
  pathField?: string;
  strokeField?: string;
  strokeWField?: string;
  fillRuleField?: string;
  /** Stroke DECORATION sub-fields (appended after the timeline block): a dash-style
   *  keyword plus the line cap and join. Keywords, not authored dash arrays - see the
   *  hook's `dashArrayFor` for why the compact URL form cannot carry a comma. */
  strokeDashField?: string;
  strokeCapField?: string;
  strokeJoinField?: string;
  /** Power-user dash sub-fields (plan 96 P0). `strokeDashArrayField` holds the AUTHORED
   *  pattern as a SPACE-separated numeric string ("6 4") - a string, not a list, because a
   *  block sub-field is one scalar and space is the one separator the compact blocks URL
   *  survives (see lib/blocks-url.ts; a comma would split the row). It WINS over the
   *  keyword style when set. `dashFitField` is the boolean "fit the pattern to the path's
   *  corners" (Illustrator's corner-aligned dashes), applied by the tool's hook. */
  strokeDashArrayField?: string;
  dashFitField?: string;
  /** PATH DECORATION sub-fields (plan 96 P0 - the unified path primitive). An arrowhead
   *  shape at each end of an authored path, drawn at its end tangents: none · triangle ·
   *  open · circle · diamond · bar, the same vocabulary the connector heads use, because
   *  a spline, a line and a connector are one primitive that carries one decoration set. */
  headStartField?: string;
  headEndField?: string;
  /** PATH ENDPOINT BINDING (plan 96 P0). The id of the box each end is attached to, `''`
   *  for a free end. Model only at this stage: nothing reads them yet - P3 adds the bind
   *  gesture and hands a bound path to connector routing. Declared now so the fields ship
   *  in the manifests' wire order before anything depends on them. */
  bindStartField?: string;
  bindEndField?: string;
  /** PATH ROUTE OVERRIDE (plan 96 P3). A bound path's route is normally read off its own
   *  spline kind; six kinds cannot name the engine's thirteen routes, so this field carries
   *  the explicit one (elbow-src, curved-v, arc-wide …). '' = auto. It is also what makes
   *  the plan-90 edge migration lossless. */
  routeField?: string;
  /** The class the tool's hook puts on its committed BOUND-PATH `<svg>` (plan 96 P5) -
   *  hidden for the duration of a drag so the live overlay does not double up with the
   *  stale committed one. Named here for the same reason `canvas.connect.layerClass` was:
   *  only the manifest knows what its own hook emits. */
  pathLayerClass?: string;
  /** Timeline time-model sub-fields (phase 1: schema/manifest only - inert until a
   *  timeline panel mounts and reads them; see engine 1.65.0 CHANGELOG entry). */
  startField?: string;
  durField?: string;
  clipInField?: string;
  speedField?: string;
  enterField?: string;
  exitField?: string;
  enterMsField?: string;
  exitMsField?: string;
  muteField?: string;
  laneField?: string;
  /** OPTIONAL time sub-field: the A/V link (detached audio). Absent on a tool that does
   *  not offer detach - the ten-field time check below does NOT include it. */
  linkField?: string;
  gainField?: string;
  panField?: string;
  duckField?: string;
  pitchField?: string;
  varispeedField?: string;
  fxField?: string;
  /** OPTIONAL: the reversible-cut / strikethrough flag (plans/174). Machine-written
   *  by the speech-to-text panel; a tool without it never offers strikethrough. */
  ignoredField?: string;
  /** OPTIONAL: the user's own clip name (timeline rename). Editor metadata only -
   *  nothing renders it; the panel's labelFor prefers it over the derived label. */
  labelField?: string;
  /** OPTIONAL time sub-fields: the authored geometry curve for each preset. Absent
   *  leaves every preset on its built-in curve, so they sit outside that same check. */
  enterEaseField?: string;
  exitEaseField?: string;
  /** OPTIONAL, same terms (plans/175 WP-A): split-text animation - tier, unit gap
   *  (ms) and dealt order. Absent means no text-animation rows anywhere. */
  splitField?: string;
  staggerField?: string;
  splitOrderField?: string;
  /** OPTIONAL, same terms (plans/175 WP-B): the while-on-screen hold effect and
   *  its rate. Absent means no hold rows anywhere. */
  holdField?: string;
  holdRateField?: string;
  /** OPTIONAL, same terms: the box's KEYFRAME TRACK (plans/104 section 5.1). Absent means the
   *  tool is not keyframable - and, in `timeline-math`, that a split/trim/join has no
   *  track to rebase. */
  kfField?: string;
  /** OPTIONAL, same terms: the box's DEPTH (plans/104 section 5.3, px above the surface).
   *  Not a timing field - named alongside them because a keyframe's `z` channel
   *  replaces it for its segment, so every writer that carries one carries the other. */
  zField?: string;
  /** OPTIONAL, same terms: the box's own TILT in degrees - pitch and yaw about its own
   *  centre (plans/104 P2.1). Named here beside `zField` rather than on FieldCfg for
   *  `zField`'s stated reason, and for its second reason too: a keyframe's `rx`/`ry`
   *  channel replaces the field for its segment, so a writer that carries one carries
   *  all three. Absent means the tool has no tilt to offer, and the More panel's
   *  "Perspective tilt" rows are simply not drawn. */
  rxField?: string;
  ryField?: string;
  minSize?: number;
  addKinds?: AddKind[];
  import?: unknown;
  /** Opt-in: a SECOND blocks input holding connector edges between boxes, plus a
   *  "Connect" rail mode to author them (click a source card, then targets). The
   *  overlay only reads/writes this array + draws a live preview; the tool's hooks.js
   *  turns {from,to} into the actual routed lines. Absent for Design / Carousel,
   *  so their toolbars are unchanged. */
  connect?: ConnectCfg;
  /** Opt-in: snap box positions to a fixed grid (with a rail toggle). */
  grid?: { size?: number; default?: boolean };
  /** Opt-in: the canvas is a fixed size (no resize control). Connector tools set this
   *  so the connector <svg>'s viewBox stays 1:1 with box coordinates. */
  fixedCanvas?: boolean;
}

/**
 * The tool the rail says is live. One value, so entering a tool IS leaving every other one.
 *
 * These four are the modes that change what a canvas press MEANS. Point editing is not one
 * of them (it is a sub-state of `'select'`, like a live text edit), and neither is the
 * timeline: the docked panel is a second surface alongside the canvas, not a different
 * reading of a canvas press, so it stays a plain toggle and outlives any tool change.
 */
export type EditorMode = 'select' | 'create' | 'pen' | 'line' | 'pencil';

/** `canvas.connect` - how the editor authors + stores connector edges. */
export interface ConnectCfg {
  input: string; // input id of the connectors blocks array
  fromField?: string; // edge field holding the source box id (default 'from')
  toField?: string; // edge field holding the target box id (default 'to')
  styleField?: string;
  arrowField?: string;
  headField?: string; // edge field for the arrowhead SHAPE (triangle/open/circle/diamond/bar)
  colorField?: string;
  dashField?: string;
  widthField?: string;
  layerClass?: string; // class of the tool's rendered connector <svg> (hidden mid-drag)
  defaultStyle?: string;
  defaultArrow?: string;
  defaultHead?: string;
  defaultColor?: string;
  defaultWidth?: number;
}

/** The resolved field-name config this module drives the DOM/model with. Fields the
 *  manifest may omit are typed as string but can be `undefined` at runtime; every
 *  read/write is guarded (setField no-ops on a falsy field), so this stays faithful. */
export interface FieldCfg {
  idField: string;
  xField: string;
  yField: string;
  wField: string;
  hField: string;
  rotationField: string;
  fillField: string;
  gradField: string;
  opacityField: string;
  shapeField: string;
  radiusField: string;
  imageField: string;
  fitField: string;
  imgPosField: string;
  blendField: string;
  textField: string;
  textColorField: string;
  fontSizeField: string;
  alignField: string;
  valignField: string;
  weightField: string;
  fontField: string;
  lineHeightField: string;
  trackingField: string;
  ligaturesField: string;
  alternatesField: string;
  padField: string;
  fitTextField: string;
  groupField: string;
  clipField: string;
  shadowField: string;
  shadowColorField: string;
  shadowXField: string;
  shadowYField: string;
  shadowBlurField: string;
  kindField: string;
  pathField: string;
  strokeField: string;
  strokeWField: string;
  fillRuleField: string;
  strokeDashField: string;
  strokeCapField: string;
  strokeJoinField: string;
  strokeDashArrayField: string;
  dashFitField: string;
  headStartField: string;
  headEndField: string;
  bindStartField: string;
  bindEndField: string;
  routeField: string;
}

export interface ModelItem {
  id: string;
  value: any;
}
export interface RuntimeApi {
  getHydratedText?(str: string): string;
  peekTextLayout?(request: import('@lolly-tools/core').TextLayoutRequestV1): import('@lolly/engine').TextLayoutReceipt | null;
  layoutText?(request: import('@lolly-tools/core').TextLayoutRequestV1): Promise<import('@lolly-tools/core').TextLayoutV1>;
  getModel(): ModelItem[];
  setInput(id: string, value: any): void;
  applyPatch?(values: Record<string, unknown>): Promise<void>;
  /** Resolve asset and token refs in values applied after mount (the engine's own pass). */
  resolveRefs?(): Promise<void>;
  subscribe(fn: () => void): (() => void) | undefined;
  /** Feature-detected (engine 1.196): the emoji pass, so a clone of the page (an artboard
   *  thumbnail) draws the chosen set's artwork and never the machine's own emoji font. */
  applyEmojiToDom?(node: unknown): Promise<unknown>;
}
export interface HostApi {
  compose?: import('@lolly-tools/core/host-v1').HostV1['compose'];
  assets?: { pick(opts: any): Promise<any> };
  /** Feature-detected (plan 96): the engine's dash-fit primitives, once the running
   *  engine carries them. `parse` is the AUTHORITY on what the Dash array field accepts,
   *  so the panel prefers it and falls back to free-canvas-math's own `parseDashArray`
   *  (the same contract) on an engine that predates it. */
  connectors?: { dashFit?: { parse?(text: string): number[] | null } };
}
export interface DocInfo {
  getFilename?(): string;
  setFilename?(name: string): void;
  lastEdited?(): string | Promise<string> | null | undefined;
  /** The tool's manifest id. Read by the import panel's templates pass, which
   *  mints saved sessions that must resume into THIS tool. */
  id?: string;
  name?: string;
  version?: string;
  status?: string;
  formats?: string[];
  // Export provenance: a READ-ONLY view of the name/contact that gets baked into an
  // export's file metadata, plus an opt in/out toggle. The fields themselves are
  // edited in the profile (editHref) - never here.
  provenance?: {
    editHref?: string;
    get(): Promise<{ optedIn: boolean; author: string; contact: string }>;
    setOptIn(on: boolean): Promise<void>;
  };
  /**
   * The design-system record an export writes (plans/319), as the export panel's
   * Design system card shows it: whether it is on, the words it writes and the
   * description as it will read. Null when there is nothing to record. Read-only
   * here; the card in the export panel is the switch.
   */
  madeWith?(): Promise<{ on: boolean; words: string; description: string } | null>;
}
export interface HistoryApi {
  undo(): void;
  redo(): void;
  register(cb: (canUndo: boolean, canRedo: boolean) => void): void;
  commit?(values: Record<string, unknown>, label: string, typingGroup?: string): Promise<void>;
  endGesture?(): void;
  /** Automatic history's change signal, for a user action that writes through
   *  `applyPatch` and so goes round the tool view's setInput wrapper (plan 277 P4). */
  changed?(): void;
  /** The entry the next undo would take, by identity (plans/289 D1: an agent undoes only its own). */
  top?(): object | null;
  /** Run one plain input write whose undo step is called `label`. Without a name the
   *  history describes the rows that changed, and a Scale (sizes and content at once)
   *  reads as no single gesture. The write keeps setInput's undo, which reverts only
   *  this edit's fields when someone else edited the rows since. */
  named?(label: string, write: () => void): void;
}

/**
 * One-shot EDITOR state a link can carry (docs/url-mode.md "On a tool route"): the
 * `_ui` object param and its `_sel` / `_t` / `_panel` shorthands (lib/editor-state.ts),
 * read once at mount and reapplied at runtime through the handle's `applyUi`. Editor state, never document
 * state - nothing here is written back to the model, and syncUrl drops the params on
 * the first edit. What it buys: a link that opens on a picture (a docs screenshot, a
 * bug report, "look at this frame") without a script of clicks to get there.
 */
export interface DeepLinkState {
  /** Box ids to select; unknown ids are ignored. */
  select?: string[];
  page?: string;
  timeline?: boolean;
  /** Playhead position in seconds - opens the timeline and parks the playhead there. */
  playhead?: number;
  /** A panel to open over the selection: `choreograph` today. */
  panel?: string;
}

export interface InitFreeCanvasOpts {
  viewEl: HTMLElement;
  stageEl: HTMLElement;
  canvasEl: HTMLElement;
  runtime: RuntimeApi;
  deepLink?: DeepLinkState;
  host: HostApi;
  input: { id: string; canvas?: CanvasCfg; fields?: BlockFieldDef[] };
  nativeW: number;
  nativeH: number;
  rulesWorkspace?: { fit(): void; preserve(): (() => void) | undefined };
  onDirty?(id: string): void;
  /** Current document authority; absent for an ordinary device document. */
  canEdit?(): boolean;
  /** Active Design page; absent keeps the complete canvas interactive. */
  getActivePage?(): string | undefined;
  getDesignPages?(): import('@lolly/engine').DesignPage[];
  editTool?(url: string, mode?: string, rebake?: boolean): Promise<any>;
  setCanvasSize?(w: number, h: number, unit?: string): void;
  /** Keeps Design's persisted document unit/DPI and the export bar in lockstep. */
  setDocumentSettings?(settings: {
    unit: string;
    dpi: number;
    width?: number;
    height?: number;
  }): void;
  info?: DocInfo;
  history?: HistoryApi;
  actions?: ToolbarActions;
  /** Multi-page ("carousel") mode. When present, the box array spans a horizontal
   *  strip of N same-size page frames (each rendered as a `[data-pdf-page]` by the
   *  tool). Box coords stay GLOBAL across the strip; the overlay only needs to (a)
   *  translate a box's on-screen position by its frame's DOM offset during a live
   *  gesture, (b) un-clip frames mid-drag, and (c) expose a page-count + page-size
   *  control on the rail. Values name the number-input ids the geometry is read
   *  from / written to via runtime. Absent for single-page editors (Design). */
  pages?: PagesCfg;
  /**
   * Chrome the TOOL VIEW owns and lends back (plans/179 M1). Its presence is also the
   * signal that a Design top bar is mounted: the mark menu then drops every row the bar
   * now carries (Export, Save, Copy, Share, Undo, Redo, Slide transition, Present) and
   * grows the ones only a menu can hold (Theme, Interface sounds). Absent - Org Chart and
   * every other editor tool with no top bar - the menu is byte-identical to today's.
   */
  chrome?: DesignChromeOpts;
  /** Frame-primitive mode (plan 93 F1b). When present, the box array may include
   *  `kind === frameKind` boxes that render as free-placed `[data-pdf-page]` pages
   *  (the tool's hook emits them at authored x/y). The overlay then (a) drives live
   *  gestures in frame-local space via each frame's DOM offset - the same math the
   *  carousel uses, and (b) re-buckets a moved/created/resized box into the frame its
   *  centre ends up in, on drop. Absent for tools whose canvas declares no `frameField`,
   *  so every frame-aware path below is dead for them (no-frames byte-identity). */
  frame?: FrameCfg;
}

export interface PagesCfg {
  countField: string; // input id: page count
  widthField: string; // input id: page width (px)
  heightField: string; // input id: page height (px)
  min: number;
  max: number;
}

/** `canvas.frameField`/… - the frame-primitive field names (plan 93). `frameKind`
 *  is the `kind` value that marks a box as a page container; `frameField` is where a
 *  member box stores its owning frame id. order/clip are read by the hook, not yet by
 *  the overlay (cascade + clip toggles are later F1b slices). */
export interface FrameCfg {
  frameField: string;
  frameKind: string;
  orderField?: string;
  clipChildrenField?: string;
  /** `canvas.frameTransitionField` - the FRAME sub-field holding this slide's own
   *  transition to the next one (plans/179 M4). Absent = every slide uses the
   *  document's, and "Place in order" derives nothing per frame. */
  transitionField?: string;
  /** `canvas.hiddenField` - the boolean sub-field marking a layer HIDDEN. The tool's
   *  hook already leaves a hidden row out of the render; this name is what lets the
   *  overlay keep it out of the model paths too (nothing to pick, nothing to snap to). */
  hiddenField?: string;
  /** `canvas.lockedField` - the boolean sub-field marking a layer LOCKED: it draws
   *  exactly as before, but no pointer gesture may acquire it. Absent = no lock. */
  lockedField?: string;
}

/** Primary tool actions surfaced as prominent icons in the editor rail (chromeless
 *  layout has no bottom pill). Callbacks delegate to the tool's existing handlers. */
export interface ToolbarActions {
  export(): void;
  save(): void;
  copy(): void;
  share(): void;
  /** Open the frames as a fullscreen deck (plan 112); absent = not a frame tool. The
   *  optional id starts the deck ON that artboard (plans/179 M2's "Present from here"). */
  present?(atFrameId?: string): void;
  newFromTemplate?(): void; // re-open the Start template chooser mid-session (plans/142 WP-1); absent = the tool has no templates, shipped or the person's own (plans/226 WP-1)
  bulk?(): void; // hand this template to /batch (plans/147 M1); absent = the batch can't run this tool
  agent?(): void; // Connect an AI agent (plans/289 D1); absent = this tool takes no live agent
  askAgent?(): void; // Ask an agent on this device (desktop only); absent = not offered here
  askAgentShown?(): boolean; // read when the menu opens: policy can change, and a detection that found nothing hides the row
  guide?(): void; // "Read the guide": the tool's steps and its docs pages (plan 354 D6, components/tool-guide.ts)
  guideShown?(): boolean; // read when the menu opens: the docs list arrives after the editor mounts
  canSave?: boolean; // omit the Save icon for tools that don't persist a session
  dirtyRef?: HTMLElement | null; // element whose `is-unsaved` class the Save icon mirrors
}

export interface EditingState {
  composed?: { editor: import('../../lib/text-editor-session.ts').ComposedTextEditor; cancel(): void; destroy(): void; position(): void };
  disposeEmojiDisplay?: () => void;
  id: string;
  el: HTMLElement;
  boxEl: HTMLElement | null;
  prevHtml: string;
  prevSource: string;
  prevRichText: string;
  prevStyle: string;
  prevBoxStyle: string;
  pending: Record<string, any>;
  colorRange?: [number, number];
  weightRange?: [number, number];
}

export interface FmtRefs {
  align: Record<string, HTMLButtonElement>;
  valign: Record<string, HTMLButtonElement>;
  font?: HTMLSelectElement;
  weight?: HTMLSelectElement;
  clear?: HTMLButtonElement;
  b?: HTMLButtonElement;
  i?: HTMLButtonElement;
  bullet?: HTMLButtonElement;
  numbers?: HTMLButtonElement;
  lig?: HTMLButtonElement;
  alt?: HTMLButtonElement;
  emoji?: HTMLButtonElement;
}
export type FmtBar = HTMLDivElement & { _refs?: FmtRefs };

// Popover item shapes (separator / icon-grid / action row).
export interface PopGridItem {
  label: string;
  icon?: string;
  run(): void;
  disabled?: boolean;
  danger?: boolean;
  keepOpen?: boolean;
}
export interface PopSep {
  sep: true;
  grid?: undefined;
}
export interface PopGrid {
  sep?: undefined;
  grid: PopGridItem[];
  cols?: number;
}
// `key` tags the rendered row with `data-pop="<key>"` so a long-lived menu can be
// refreshed in place - the undo/redo pair stays open while you step back, and its
// enabled state has to follow the history stack rather than the moment it opened.
// `on` makes a row a RADIO rather than a command - set it (even to false) and the row
// reports `aria-checked` and paints its current state. Used by the pen's spline-type menu,
// where the point of opening it is to see which type you are already on. `check` with
// `on` makes the row a CHECKBOX instead: a setting that is on or off on its own, such as
// "Large grab areas", rather than one choice of several.
export interface PopAction {
  sep?: undefined;
  grid?: undefined;
  label: string;
  icon?: string;
  run(): void;
  disabled?: boolean;
  danger?: boolean;
  keepOpen?: boolean;
  key?: string;
  on?: boolean;
  check?: boolean;
}
export type PopItem = PopSep | PopGrid | PopAction;

// ── rail slots ────────────────────────────────────────────────────────────────
// A rail slot is one button that holds two tools, as Figma's Move and Scale share one
// toolbar slot: the pointer and Scale (scale-mode.ts), the Pen and the Pencil (pencil.ts).
// The slot carries a glyph for each tool and editor.css draws the one its `data-variant`
// names. A click picks the tool the slot shows, and a hold or a right-click (toolBtn's
// `hold`) opens the slot's menu, which offers both. One button per slot is what keeps the
// rail at ten buttons, so the navigator's tool grid fills whole rows.
/** A slot's glyphs: one `<g class="fc-slot-glyph fc-slot-<variant>">` per tool, in order. */
export function slotGlyphs(glyphs: Record<string, string>): string {
  return Object.entries(glyphs)
    .map(([variant, svg]) => `<g class="fc-slot-glyph fc-slot-${variant}">${svg}</g>`)
    .join('');
}
/** Show one of a slot's tools, written in place (the rail is built once): its glyph,
 *  through `data-variant`, and its name as the slot's label and tooltip. */
export function showSlotTool(slot: HTMLElement, variant: string, label: string): void {
  slot.dataset.variant = variant;
  slot.setAttribute('aria-label', label);
  slot.setAttribute('data-tip', label);
}

/** The fields of a pointer event a gesture frame reads. A modifier key pressed or
 *  released mid-drag re-runs the last frame with the new modifier state, so this is
 *  also what that replay builds. */
export type GesturePointer = Pick<PointerEvent, 'pointerId' | 'clientX' | 'clientY' | 'shiftKey' | 'altKey' | 'metaKey' | 'ctrlKey'>;
// Gesture state - filled in by beginGesture with pointerId/startClient.
export interface GestureBase {
  pointerId: number;
  startClient: Point;
  snapIndex?: CanvasSnapIndex | null;
  origin?: Point;
  /** The last pointer frame applied, replayed when a modifier key changes. */
  lastMove?: GesturePointer;
}
export interface TapGesture extends GestureBase {
  type: 'tap';
}
export interface MarqueeGesture extends GestureBase {
  type: 'marquee';
  origin: Point;
  additive: boolean;
}
/**
 * CAMERA PAN (plans/104 section 8) - a drag on the EMPTY stage while a camera is selected and
 * running. It takes the gesture the marquee would otherwise have had, which is the
 * whole idea of "camera mode is entered by selection": there is no mode to turn on,
 * and clicking any box leaves it by ordinary selection semantics.
 *
 * `client` is the last pointer position in CLIENT px (what a pointer event carries);
 * `dx`/`dy` are the accumulated displacement in NATIVE px, converted through
 * `clientToNative` on every move exactly as every other drag in this canvas does. The
 * invariant is direct manipulation: the picture keeps up with the hand at any canvas
 * zoom, which needs a fixed MODEL displacement per SCREEN px - i.e. the client delta
 * divided by the zoom. Writing client px straight into the model instead made the same
 * drag move the shot half as far at 50 % and twice as far at 200 %.
 */
export interface CamPanGesture extends GestureBase {
  type: 'campan';
  client: Point;
  dx: number;
  dy: number;
}
/**
 * The CAMERA TILT drag (plans/104 section 8, P2): shift + empty-stage drag, the chord section 8
 * reserved at M2.5 ("shift-drag reserved for tilt (P2)") and P2 finally spends.
 *
 * CLIENT px, and deliberately NOT native ones - the opposite of its `campan` sibling,
 * for the same reason that one converts. A pan writes a MODEL DISPLACEMENT, so it must
 * track the hand through the canvas zoom; a tilt writes an ANGLE, which has no length
 * in stage space at all. Converting here would make the same wrist movement turn the
 * camera four times as far at 25 % zoom as at 100 %, which is a dial whose gearing
 * depends on how far you happen to be zoomed out.
 */
export interface CamTiltGesture extends GestureBase {
  type: 'camtilt';
  client: Point;
  dx: number;
  dy: number;
}
export interface CreateGesture extends GestureBase {
  type: 'create';
  origin: Point;
  seed: Box;
  others: AABB[];
  corner?: Point;
}
// Line tool - one drag draws a TWO-NODE authored path (plan 96 P2; it made a connector
// edge under plan 90). Both ends are plain canvas points: a line is a path box like any
// pen shape, and attaching an end to a box is P3's bind gesture, not a side effect of
// releasing over one.
export interface LineGesture extends GestureBase {
  type: 'line';
  origin: Point;
  to?: Point;
}
// `narrow` is plan 179 C4: a plain click on a member of a multi-selection means "just this
// one", but the very same press also starts the drag of the WHOLE selection - so the answer
// cannot be given until the pointer comes up without having moved. The ids under the click
// ride along until then; a real drag drops them untouched.
export interface MoveGesture extends GestureBase {
  type: 'move';
  start: Map<number, Rect>;
  sel: number[];
  selAABB: AABB | null;
  others: AABB[];
  moveDelta?: { dx: number; dy: number };
  narrow?: string[];
}
export interface ResizeGesture extends GestureBase {
  type: 'resize';
  index: number;
  handle: HandleName;
  startRect: Rect;
  others: AABB[];
  liveRect?: Rect;
  /** Scale mode at the press: the aspect is forced and the content scales by `k`. */
  content?: boolean;
  /** The live uniform factor of a Scale, for the commit and the readouts. */
  k?: number;
  /** The row at the press, which a Scale's content is computed from. */
  startBox?: Box;
}
export interface RotateGesture extends GestureBase {
  type: 'rotate';
  index: number;
  startRect: Rect;
  centerClient: Point;
  pointerStartDeg: number;
  liveRect?: Rect;
}
/**
 * A selection-level resize or scale, from one of the selection's 8 handles. `origin` is
 * the PRESS in native px and every frame reads the pointer's travel from it, so nothing
 * changes at the press, wherever inside the handle it was. `aabb` (the authored start
 * bounds) is rebuilt by a collaboration rebase from the rebased `startBoxes`; the point
 * a frame holds still (the opposite corner or edge midpoint, or the centre with Alt)
 * follows from `aabb` and `handle` each frame (free-canvas-transform.ts
 * `transformSelection`), so it is not stored.
 */
export interface GScaleGesture extends GestureBase {
  type: 'gscale';
  sel: number[];
  startBoxes: Box[];
  handle: HandleName;
  aabb: Bounds;
  origin: Point;
  /** Snap targets: every row outside the set, as a move and a resize take them. */
  others: AABB[];
  /** The live factor, for the commit's zero-delta guard and a readout. */
  k?: number;
  liveBoxes?: Box[];
  /** Scale mode at the press: every member's content scales by `k` as well. */
  content?: boolean;
  /** A Resize of a set that can only keep its proportions (a group row or a circle in it,
   *  or a member turned off a quarter turn): one factor drives both axes, and the readout
   *  says so. Decided at the press and again by a collaboration rebase. */
  proportional?: boolean;
}
/**
 * A selection-level rotation about `centre`. Angles are measured in NATIVE px from
 * the press (`origin`), so a pan mid-drag or a rebased centre keeps one pivot for the
 * pointer and the boxes alike.
 */
export interface GRotateGesture extends GestureBase {
  type: 'grotate';
  sel: number[];
  startBoxes: Box[];
  centre: Point;
  origin: Point;
  pointerStartDeg: number;
  /** The live turn in degrees, for the commit's zero-delta guard. */
  deg?: number;
  liveBoxes?: Box[];
}
/**
 * Two fingers on the selection (plan 311): the spread scales it, a twist turns it and
 * the midpoint carries it, in one undo step (pinch.ts). `pointerId` is the second
 * finger, whose press claimed the pair, and `pointerA` the first; both are captured
 * and the gesture ends when either lifts. The start points are native px, so a
 * collaboration rebase needs only the rows: every frame derives from `startBoxes`.
 */
export interface PinchGesture extends GestureBase {
  type: 'pinch';
  pointerA: number;
  /** The rows the pinch scales and carries: Scale mode's widened set, as gscale takes. */
  sel: number[];
  /** Which of `sel` turn, by position: never an artboard, nor a row Scale mode added. */
  turns: boolean[];
  startBoxes: Box[];
  /** Each finger where the pinch began, native px. */
  startA: Point;
  startB: Point;
  /** Each finger's latest client point, applied once a frame. */
  curA: Point;
  curB: Point;
  /** Scale mode at the claim: the content scales by `k` as well. */
  content?: boolean;
  /** pinchTransform's engage state, fed back on every finger move. */
  scaleEngaged?: boolean;
  engagedAt?: number | null;
  travelEngaged?: boolean;
  /** Both fingers (client px) when the preview began, once the pair could no longer be a
   *  tap, and what had engaged by then: those parts ease in from here (pinch.ts). */
  shownFrom?: [Point, Point];
  early?: { scale: boolean; turn: boolean; travel: boolean };
  /** Both fingers (client px) at the last frame, held back or shown. */
  lastFrame?: [Point, Point];
  /** A scale or a travel that engaged after the preview began: both fingers (client px)
   *  where it began to show, which it eases in from, and what it owes, its whole change
   *  at the last frame before it engaged (the factor's change from 1, native px). */
  scaleFrom?: [Point, Point];
  scaleOwed?: number;
  travelFrom?: [Point, Point];
  travelOwed?: Point;
  /** How far each eased part has caught up, 0 to 1; never goes back. */
  ease?: { from: number; scale: number; travel: number };
  /** The live factor and turn: the commit scales the content by `k`, and both name the
   *  preview kind peers are shown. */
  k?: number;
  deg?: number;
  liveBoxes?: Box[];
}
// Pen tool (Stage D). Drawing is `pendraw` - one gesture per NODE, not one per path, since
// the path itself is a draft that outlives any single press (see `penDraft`). The other
// three belong to node-edit mode on an already-committed path box.
export interface PenDrawGesture extends GestureBase {
  type: 'pendraw';
  origin: Point;
  index: number;
}
export interface PenNodeGesture extends GestureBase {
  type: 'pennode';
  origin: Point;
  indices: number[];
  start: SplineNode[];
  moved?: boolean;
  /** plan 96 P3 - which END of the path is being dragged, when exactly one END node is.
   *  Set at press; drives the bind affordance during the drag and the write on drop. */
  bindEnd?: 'start' | 'end';
  /** The node under the press: the one that snaps and that Shift steps, while the
   *  rest of `indices` follow it by the same delta. */
  anchor?: number;
}
export interface PenHandleGesture extends GestureBase {
  type: 'penhandle';
  origin: Point;
  index: number;
  which: 'in' | 'out';
  moved?: boolean;
}
// Pencil - one drag records a freehand stroke (in `fc.pencilStroke`), fitted and committed
// as a path box on release.
export interface PencilGesture extends GestureBase {
  type: 'pencil';
  origin: Point;
}
export interface PenMarqueeGesture extends GestureBase {
  type: 'penmarquee';
  origin: Point;
  additive: boolean;
}
/** One contour's slice of the combined node-edit path: how many nodes it owns, and the
 *  kind + closed flag to restore when the flat run is split back into real contours. */
export interface PenPart {
  count: number;
  kind: SplineKind;
  closed: boolean;
}
export type Gesture =
  | TapGesture
  | MarqueeGesture
  | CamPanGesture
  | CamTiltGesture
  | CreateGesture
  | MoveGesture
  | ResizeGesture
  | RotateGesture
  | GScaleGesture
  | GRotateGesture
  | PenDrawGesture
  | PenNodeGesture
  | PenHandleGesture
  | PenMarqueeGesture
  | PencilGesture
  | LineGesture
  | PinchGesture;
export type FilledBaseFields = 'pointerId' | 'startClient';
export type GestureInit =
  | Omit<TapGesture, FilledBaseFields>
  | Omit<MarqueeGesture, FilledBaseFields>
  | Omit<CamPanGesture, FilledBaseFields>
  | Omit<CamTiltGesture, FilledBaseFields>
  | Omit<CreateGesture, FilledBaseFields>
  | Omit<MoveGesture, FilledBaseFields>
  | Omit<ResizeGesture, FilledBaseFields>
  | Omit<RotateGesture, FilledBaseFields>
  | Omit<GScaleGesture, FilledBaseFields>
  | Omit<GRotateGesture, FilledBaseFields>
  | Omit<PenDrawGesture, FilledBaseFields>
  | Omit<PenNodeGesture, FilledBaseFields>
  | Omit<PenHandleGesture, FilledBaseFields>
  | Omit<PenMarqueeGesture, FilledBaseFields>
  | Omit<PencilGesture, FilledBaseFields>
  | Omit<LineGesture, FilledBaseFields>
  | Omit<PinchGesture, FilledBaseFields>;

/** The pointers a gesture follows: its own, and a pinch's first finger as well. */
export const gesturePointers = (g: Gesture): number[] => (g.type === 'pinch' ? [g.pointerId, g.pointerA] : [g.pointerId]);
/** Does this pointer's move or release belong to the gesture? */
export const ownsPointer = (g: Gesture, pointerId: number): boolean => pointerId === g.pointerId || (g.type === 'pinch' && pointerId === g.pointerA);

export const HANDLES: HandleName[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
export const SNAP_PX = 6;

// ── the floating rail's position ──────────────────────────────────────────────

/**
 * Where the detached tool rail may sit, in stage-relative px. Pure numbers so the
 * clamp is honestly testable without a browser - the caller does the measuring.
 *
 * `reserveBottom` is the band at the foot of the stage the rail must never cover
 * (the export pill, wherever a host still shows one). It comes off the TRAVEL range,
 * not off the stage, so a rail taller than the room that is left parks at the top
 * edge rather than at a negative offset.
 *
 * `reserveLeft` is the same promise on the other axis: the left band a docked column
 * holds (the Design navigator, plans/179 M2). The rail is `pointer-events: none` but
 * the toolbar inside it is not, so a rail parked over that column both hides its rows
 * and eats the clicks meant for them.
 */
export function clampRailPos(
  want: { left: number; top: number },
  rail: { w: number; h: number },
  stage: { w: number; h: number },
  o: { pad?: number; reserveBottom?: number; reserveLeft?: number } = {}
): { left: number; top: number } {
  const pad = o.pad ?? 8;
  // An unmeasurable stage (a not-yet-laid-out ResizeObserver delivery, a stage that has
  // gone display:none on navigation) must not be clamped against: every axis would
  // collapse to `pad` and the remembered position would be silently lost. Hand the
  // wanted position straight back - placePopover guards the same way.
  if (!(stage.w > 0) || !(stage.h > 0))
    return { left: Math.round(want.left), top: Math.round(want.top) };
  const minLeft = pad + Math.max(0, o.reserveLeft ?? 0);
  const maxLeft = Math.max(minLeft, stage.w - rail.w - pad);
  const maxTop = Math.max(pad, stage.h - rail.h - pad - Math.max(0, o.reserveBottom ?? 0));
  return {
    left: Math.round(Math.min(Math.max(want.left, minLeft), maxLeft)),
    top: Math.round(Math.min(Math.max(want.top, pad), maxTop)),
  };
}

// ── the contextual bar's position ─────────────────────────────────────────────

/** A stage-relative box, in stage px. */
export interface StageBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** The top-chrome-row band the contextual bar is pinned into, in stage-relative px. */
export interface CtxTopBand {
  lo: number;
  hi: number;
  top: number;
}

/**
 * The free horizontal band on the top-chrome row where the contextual bar is placed.
 *
 * The bar used to float ABOVE (or inside) the selection, which put it right over the very
 * artwork the user was looking at - the thing they were dragging or resizing. So it is
 * pinned to the TOP now, on the same line as the back pill (top-left) and the zoom HUD
 * (top-right): the band runs from the right edge of the left-corner chrome to the left
 * edge of the right-corner chrome, so all three read as one row at every width and none
 * can overlap another - the "layout harmony" the narrow mobile top row needs.
 *
 * `blockers` are that fixed chrome in stage coordinates, measured by the caller (so this
 * stays pure numbers and honestly testable without a browser - the same bargain
 * clampRailPos makes). A blocker whose centre is left of the stage centre bounds the band
 * on the left (the back pill); one to the right bounds it on the right (the zoom HUD). The
 * shared `top` aligns the bar with that chrome so the three sit on one line.
 *
 * The caller caps the bar to `hi - lo` and lets it scroll inside that width (see the
 * `.fc-ctxbar` overflow), so a bar too wide for the band - a phone - becomes a scrolling
 * strip on the row rather than a bar that drops down over the canvas.
 */
/**
 * The chrome elements that are actually in the way, in STAGE coordinates - the input
 * `ctxTopBand` bounds its band against.
 *
 * Two rules, and both of them were bugs:
 *   • ABOVE the stage is not in the way. In editor layout the back pill moves into the
 *     Design top bar, which sits over the stage's own reserved top band, so its rect is
 *     outside the stage box entirely and counting it narrowed the band to nothing on a
 *     narrow viewport. The bar's height is already handled by `--stage-reserve-top`.
 *   • an element that cannot be measured (hidden, detached, no layout) is not a blocker,
 *     because a zero box would otherwise clamp the band to the stage's left edge.
 *
 * Pure over the rects the caller hands in, so the left/right split is testable without a
 * browser - the same bargain `ctxTopBand` and `clampRailPos` make.
 */
export function stageBlockers(els: Array<HTMLElement | null | undefined>, sr: DOMRect): StageBox[] {
  const out: StageBox[] = [];
  for (const el of els) {
    if (!el || el.hidden || !el.getClientRects?.().length) continue;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    if (r.bottom <= sr.top) continue;
    out.push({
      left: r.left - sr.left,
      top: r.top - sr.top,
      right: r.right - sr.left,
      bottom: r.bottom - sr.top,
    });
  }
  return out;
}

export function ctxTopBand(
  stage: { w: number; h: number },
  blockers: StageBox[] = [],
  o: { pad?: number; gap?: number; reserve?: { top?: number; left?: number; right?: number } } = {}
): CtxTopBand {
  const pad = o.pad ?? 6;
  const gap = o.gap ?? 8;
  // The stage's reserved bands: the Design top bar across the top, the navigator on the
  // left, a right column. They are the row's EDGES, not chrome to align to - the bar
  // used to pin to y=6 under the top bar, which covered it whole (Andy, 2026-09-03:
  // "there is no way to edit the fill / colour of any object").
  const rt = Math.max(0, o.reserve?.top ?? 0);
  const rl = Math.max(0, o.reserve?.left ?? 0);
  const rr = Math.max(0, o.reserve?.right ?? 0);
  // An unmeasurable stage (display:none, a pre-layout ResizeObserver delivery, jsdom)
  // gives nothing to bound against - hand back a padded strip at the top rather than
  // inventing a band from zeroes, exactly as clampRailPos and placePopover do.
  if (!(stage.w > 0)) return { lo: pad, hi: pad, top: rt + pad };
  // Chrome standing wholly inside the top reserve (the top bar's own controls) is not
  // in this row at all.
  const live = blockers.filter((b) => b.right > b.left && b.bottom > b.top && b.bottom > rt);
  let lo = rl + pad;
  let hi = Math.max(lo, stage.w - rr - pad);
  // Align the bar's top with the chrome row (its topmost blocker); with no chrome to
  // align to, the plain pad below the top reserve.
  const top = live.length ? Math.max(rt + pad, Math.min(...live.map((b) => b.top))) : rt + pad;
  const cx = stage.w / 2;
  for (const b of live) {
    if ((b.left + b.right) / 2 <= cx)
      lo = Math.max(lo, b.right + gap); // back pill, left
    else hi = Math.min(hi, b.left - gap); // zoom HUD, right
  }
  return { lo, hi: Math.max(lo, hi), top };
}

/**
 * Centre a bar of width `bw` in the band. A bar wider than the band pins to `lo` - its
 * own `overflow-x` scrolls the rest of its controls into reach - so it never pushes past
 * `hi` into the chrome on the right.
 */
export function centreCtxBar(bw: number, band: CtxTopBand): { left: number; top: number } {
  const room = band.hi - band.lo;
  const left = bw >= room ? band.lo : band.lo + (room - bw) / 2;
  return { left: Math.round(left), top: Math.round(band.top) };
}

/**
 * The dragged rail position - CHROME state, exactly like zoom and pan. It lives in
 * the module for the life of the page and deliberately reaches neither the URL, the
 * box model, nor a saved session; a reload puts the rail back on its docked edge.
 * Shared by every free-canvas tool: one editor, one remembered spot for its tools.
 */
export let railSession: { left: number; top: number } | null = null;

// Weight menu (shared by the Text panel and the in-edit format bar). Mono cuts
// rarely ship a Black - their variable axes top out at 800 - so the mono menu
// stops at Extrabold (both profiles' hooks.js + the vector exporter cap it the
// same way; mono detection lives in isMonoFont inside initFreeCanvas).
export const WEIGHT_CHOICES: Array<[string, string]> = [
  ['100', 'Thin'],
  ['200', 'Extra light'],
  ['300', 'Light'],
  ['400', 'Regular'],
  ['500', 'Medium'],
  ['600', 'Semibold'],
  ['700', 'Bold'],
  ['800', 'Extrabold'],
  ['900', 'Black'],
];
// Live-preview font stacks - kept byte-for-byte in step with the shipped
// design hooks.js FONTS maps (SUSE profile: 'SUSE'/'SUSE Mono';
// lolly-start: 'sans'/'mono') so the in-edit preview matches the committed
// render and the vector export exactly. Wire values not listed here derive a
// stack from the value itself (fontStackFor inside initFreeCanvas).
export const FONT_STACK: Record<string, string> = {
  'SUSE Mono': "'SUSE Mono', ui-monospace, SFMono-Regular, monospace",
  SUSE: "'SUSE', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  mono: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  sans: "var(--font-brand, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif)",
};
/**
 * The arrowhead vocabulary (plan 96 P1) - EXACTLY the strings `edgeArrowHead` in
 * engine/src/connectors.ts branches on, and in its order, because a spline, a line and a
 * connector are one primitive and must not offer two different sets of heads. Anything
 * outside this list falls through to the engine's triangle, which is why the menu is
 * closed rather than free text.
 */
export const HEAD_CHOICES: Array<[string, string]> = [
  ['none', 'None'],
  ['triangle', 'Arrow'],
  ['open', 'Open arrow'],
  ['circle', 'Circle'],
  ['diamond', 'Diamond'],
  ['bar', 'Bar'],
];
/**
 * The route choices a BOUND path offers (plan 96 P3), in the engine's own order. '' is
 * "auto", i.e. read the route off the spline kind - which is what an unbound path has
 * always done and what a bound one does until someone says otherwise. The other thirteen
 * are `CONNECTOR_ROUTE_STYLES`, spelled with their labels here because six spline kinds
 * cannot name thirteen routes.
 */
export const ROUTE_CHOICES: Array<[string, string]> = [
  ['', 'Auto, from the spline type'],
  ['straight', 'Straight'],
  ['elbow', 'Elbow, auto'],
  ['elbow-v', 'Elbow, vertical'],
  ['elbow-h', 'Elbow, horizontal'],
  ['elbow-src', 'Elbow, bend at the start'],
  ['elbow-tgt', 'Elbow, bend at the end'],
  ['curved', 'Curved, auto S'],
  ['curved-v', 'Curved, vertical S'],
  ['curved-h', 'Curved, horizontal S'],
  ['arc', 'Arc, bow'],
  ['arc-wide', 'Arc, wide bow'],
  ['arc-flip', 'Arc, reverse bow'],
  ['arc-flip-wide', 'Arc, wide reverse bow'],
];

/**
 * The per-box tilt CONTROL range, degrees (plans/104 P2.1) - what the More panel's
 * "Perspective tilt" sliders span.
 *
 * A hand-copied `KF_TILT_CONTROL` (views/timeline-panel.ts), on `CHOREO_SHOWCASES`'
 * terms: this module reaches that chunk only through a dynamic import, so a static
 * import for a two-number tuple would pull a whole view into the canvas bundle. The two
 * are held equal by a drift test in free-canvas-choreo.test.ts, which is the only thing
 * that can hold them equal.
 */
export const FC_TILT: readonly [number, number] = Object.freeze([-75, 75] as const);

/** Is a dash pattern relevant to this box? A dash keyword is on, OR an array is already
 *  authored - the second half is what stops a stored pattern becoming unreachable the
 *  moment someone flips the keyword back to Solid. */
export function dashRowOn(styleVal: string, arrVal: string): boolean {
  return styleVal === 'dashed' || styleVal === 'dotted' || String(arrVal).trim() !== '';
}
// ligatures default ON (off → disable liga/clig); alternates default OFF (on → salt).
export function featureSettings(ligOn: boolean, altOn: boolean): string {
  const feat: string[] = [];
  if (!ligOn) feat.push('"liga" 0', '"clig" 0');
  if (altOn) feat.push('"salt" 1');
  return feat.join(', '); // '' = browser default (ligatures on, no alternates)
}
// A short, unambiguous marker for layout objects copied INSIDE the editor. The
// serialized boxes ride the OS clipboard behind it, so ⌘V pastes (duplicates)
// them - even across a reload - while ordinary copied text still ends up as a new
// text box. Kept in-memory too, in case a browser blocks the clipboard read.
export const FC_CLIP_PREFIX = 'lolly/layout-boxes:';
// Coerce a manifest/model boolean (real boolean or "true"/"1"/"on" string) - mirrors
// hooks.js boolVal so the editor previews match the render.
export function boolOf(v: any, dflt: boolean): boolean {
  if (v === true || v === false) return v;
  if (v == null || v === '') return dflt;
  const s = String(v).toLowerCase();
  if (s === 'true' || s === '1' || s === 'yes' || s === 'on') return true;
  if (s === 'false' || s === '0' || s === 'no' || s === 'off') return false;
  return dflt;
}
// Flex mappings for the align/valign live preview - must mirror hooks.js boxCss.
export const H_JUSTIFY: Record<string, string> = {
  left: 'flex-start',
  center: 'center',
  right: 'flex-end',
};
export const V_ALIGN: Record<string, string> = { top: 'flex-start', middle: 'center', bottom: 'flex-end' };
export type ImportMode = 'board' | 'artboards' | 'scenes';

// ── onion skin: the ghost layer, lazily mounted, never in an export ──────────
// The whole feature is off unless the panel says otherwise, so the module, its
// stylesheet and every DOM node it makes cost exactly nothing to an editor that never
// turns it on. The layer itself lives inside `overlay` - a stage SIBLING of
// #tool-canvas carrying [data-export-hide] - so no export path can reach it; see
// onion-skin.ts's module doc for the three independent guarantees.
export interface OnionTimeDetail {
  playing?: unknown;
  mode?: unknown;
  past?: unknown;
  future?: unknown;
  opacity?: unknown;
  activeIds?: unknown;
}

// ── one-number prompt ─────────────────────────────────────────────────────────
// A couple of menu actions need a number before they can run. There is no prompt() in
// this app and no dialog light enough for a menu item, so this is the same `fc-panel`
// recipe the size and dimensions panels already use - a labelled number field
// committed by Enter or by the button - positioned at the point the menu was opened
// from. It rides `morePanel`, so an outside click or Escape dismisses it like the rest.
export interface NumberAsk {
  at: Point;
  title: string;
  hint?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  confirm: string;
  apply(value: number): void;
}

// ── are-you-sure ──────────────────────────────────────────────────────────────
// One action in this overlay destroys authored work rather than moving it: switching a
// path's spline kind to one that solves its own handles. There is no confirm dialog here
// and a modal would be far too much furniture for a control on the object bar, so this is
// the SAME `fc-panel` recipe as askNumber - a titled panel with a sentence and one
// primary button - riding `morePanel`, so an outside click or Escape dismisses it and
// that dismissal means "no".
export interface ConfirmAsk {
  at: Point;
  title: string;
  hint: string;
  confirm: string;
  apply(): void;
  cancel?(): void;
}

/** What this file needs from an engine `SvgLayer` - structural, so no runtime import. */
export interface SvgLayerPlan {
  markup: string;
  nodes: number;
  boxId?: string;
  /** The crop the engine cropped this layer's document to (section P3.2), in source user units. */
  viewBox?: { x: number; y: number; w: number; h: number };
  /** The layer's measured ink extent - what decides which rows are peers. */
  bbox?: { x: number; y: number; w: number; h: number } | null;
}
/** The source document's own viewBox - the denominator for those crops. */
export type SvgSourceBox = { x: number; y: number; w: number; h: number } | null;

export interface RunVectorOpts {
  /** simplifyBoxes returns one box PER OPERAND, each of which keeps its own place in
   *  the stack - so the result is applied operand by operand instead of as one swap. */
  each?: boolean;
  /** Mention boxes the operation left alone (text/image have no outline). */
  skipNote?: boolean;
  /** Override the `empty-result` sentence for this operation. */
  empty?: string;
} // SCREEN px, per finger
export interface TouchPt {
  x: number;
  y: number;
  moved: number;
  /** Where the finger is now: a pinch starts there, and the stage takes a finger back from there. */
  cx: number;
  cy: number;
  /** A finger, not a pen: only a finger is handed to the stage's pinch and pan. */
  touch: boolean;
}
/** railSession is an ES module binding now: importers read it live and write it through here. */
export function setRailSession(value: { left: number; top: number } | null): void { railSession = value; }

export type LayoutClipboard = Box[] | { version: 2; boxes: Box[]; textDocument: string; layoutTracks?: Array<Record<string, unknown>> };

/** Evaluated grid tracks carry the newer layout solver's world-space anchors. */
export interface GridProjection {
  id: string;
  columns: number[][];
  rows: number[][];
  cells?: Array<{ id: string; row: number; column: number; rowSpan: number; columnSpan: number }>;
}
const on = (value: unknown): boolean => value === true || value === 'true' || value === 1 || value === '1';
const scalar = (value: unknown): number => Number(value || 0);
const key = (row: Box): string => String(row.id || '');
const isContainer = (row: Box | undefined): boolean => row?.layout === 'flex' || row?.layout === 'grid';
const ownership = (row: Box): string => String(row.layoutOwner || row.frame || '');
/** A child's NW point expressed in its parent's rotated axes. */
export function relativePlacement(
  child: Box,
  parent: Box
): { layoutX: number; layoutY: number; layoutAngle: number } {
  const p = basis(parent),
    c = basis(child);
  const dx = c.x - p.x,
    dy = c.y - p.y;
  return {
    layoutX: dx * p.ux + dy * p.uy,
    layoutY: dx * p.vx + dy * p.vy,
    layoutAngle: scalar(child.rot) - scalar(parent.rot),
  };
}
export function basis(row: Box) {
  const angle = (scalar(row.rot) * Math.PI) / 180,
    ux = Math.cos(angle),
    uy = Math.sin(angle),
    vx = -uy,
    vy = ux;
  const w = scalar(row.w),
    h = scalar(row.h);
  return {
    x: scalar(row.x) + w / 2 - (ux * w) / 2 - (vx * h) / 2,
    y: scalar(row.y) + h / 2 - (uy * w) / 2 - (vy * h) / 2,
    ux,
    uy,
    vx,
    vy,
  };
}
export function localPoint(parent: Box, x: number, y: number): { x: number; y: number } {
  const p = basis(parent),
    dx = x - p.x,
    dy = y - p.y;
  return { x: dx * p.ux + dy * p.uy, y: dx * p.vx + dy * p.vy };
}
export function worldPoint(parent: Box, x: number, y: number): { x: number; y: number } {
  const p = basis(parent);
  return { x: p.x + x * p.ux + y * p.vx, y: p.y + x * p.uy + y * p.vy };
}
function nearestTrack(
  parent: Box,
  tracks: number[][],
  axis: 'x' | 'y',
  x: number,
  y: number
): number {
  const point = localPoint(parent, x, y)[axis];
  let result = 0,
    distance = Infinity;
  tracks.forEach((track, index) => {
    const start = localPoint(parent, track[0]!, track[1]!)[axis],
      end = localPoint(parent, track[2]!, track[3]!)[axis];
    const d = point < start ? start - point : point > end ? point - end : 0;
    if (d < distance) {
      result = index + 1;
      distance = d;
    }
  });
  return result;
}
export function gridCellAt(
  parent: Box,
  grid: GridProjection,
  x: number,
  y: number
): { layoutRow: number; layoutColumn: number } {
  return {
    layoutColumn: nearestTrack(parent, grid.columns, 'x', x, y),
    layoutRow: nearestTrack(parent, grid.rows, 'y', x, y),
  };
}
export function gridCellPolygon(
  parent: Box,
  grid: GridProjection,
  row: number,
  column: number
): Array<{ x: number; y: number }> {
  const c = grid.columns[column - 1],
    r = grid.rows[row - 1];
  if (!c || !r) return [];
  const x1 = localPoint(parent, c[0]!, c[1]!).x,
    x2 = localPoint(parent, c[2]!, c[3]!).x;
  const y1 = localPoint(parent, r[0]!, r[1]!).y,
    y2 = localPoint(parent, r[2]!, r[3]!).y;
  return [
    [x1, y1],
    [x2, y1],
    [x2, y2],
    [x1, y2],
  ].map(([x, y]) => worldPoint(parent, x!, y!));
}

/** Delete only dynamic scopes. Static artboards retain their established rehome behavior. */
export function dynamicScope(boxes: Box[], selected: ReadonlySet<string>): Set<string> {
  const byId = new Map(boxes.map((b) => [key(b), b])),
    result = new Set(selected),
    pending = [...selected];
  for (let n = 0; n < pending.length; n++) {
    const parent = pending[n]!;
    if (!isContainer(byId.get(parent))) continue;
    for (const child of boxes)
      if (ownership(child) === parent && !result.has(key(child))) {
        result.add(key(child));
        pending.push(key(child));
      }
  }
  return result;
}
export function containingFrame(row: Box, boxes: Map<string, Box>): string {
  let id = ownership(row);
  const visited = new Set<string>();
  while (id && !visited.has(id)) {
    visited.add(id);
    const parent = boxes.get(id);
    if (!parent) return '';
    if (parent.kind === 'frame') return id;
    id = ownership(parent);
  }
  return '';
}
export function materialize(row: Box, shown: Box | undefined, frame: string): Box {
  return {
    ...row,
    x: shown?.x ?? row.x,
    y: shown?.y ?? row.y,
    w: shown?.w ?? row.w,
    h: shown?.h ?? row.h,
    rot: shown?.rot ?? row.rot,
    layoutOwner: '',
    frame,
  };
}

/** Infer a flow insertion from the moved item's center, in the container's axes. */
export function flowOrder(
  boxes: Box[],
  parent: Box,
  moving: ReadonlySet<string>,
  at: Box
): Map<string, number> {
  const vertical = String(parent.layoutDirection || 'row').startsWith('column'),
    reverse = String(parent.layoutDirection).endsWith('reverse');
  const center = localPoint(
    parent,
    scalar(at.x) + scalar(at.w) / 2,
    scalar(at.y) + scalar(at.h) / 2
  );
  const siblings = boxes.filter(
    (r) => ownership(r) === key(parent) && !on(r.layoutAbsolute) && !on(r.hidden)
  );
  const stable = siblings
    .map((r, i) => ({ r, i }))
    .sort((a, b) => scalar(a.r.layoutOrder ?? a.i) - scalar(b.r.layoutOrder ?? b.i) || a.i - b.i)
    .map((p) => p.r);
  const kept = stable.filter((r) => !moving.has(key(r))),
    moved = stable.filter((r) => moving.has(key(r)));
  const point = (r: Box) =>
    localPoint(parent, scalar(r.x) + scalar(r.w) / 2, scalar(r.y) + scalar(r.h) / 2);
  let atIndex = kept.findIndex((r) => {
    const p = point(r),
      main = vertical ? 'y' : 'x',
      cross = vertical ? 'x' : 'y';
    if (
      on(parent.layoutWrap) &&
      Math.abs(center[cross] - p[cross]) > (vertical ? scalar(r.w) : scalar(r.h)) / 2
    )
      return center[cross] < p[cross];
    return reverse ? center[main] > p[main] : center[main] < p[main];
  });
  if (atIndex < 0) atIndex = kept.length;
  kept.splice(atIndex, 0, ...moved);
  return new Map(kept.map((r, n) => [key(r), n]));
}


/** Preview the same insertion routing the eventual flex commit will use. */
export function flowDropMarker(parent: Box, boxes: Box[], moving: ReadonlySet<string>, at: Box): Point[] {
  const order = flowOrder(boxes, parent, moving, at), slot = order.get(String(at.id));
  if (slot == null) return [];
  const siblings = boxes.filter(row => order.has(key(row)) && !moving.has(key(row))).sort((a, b) => order.get(key(a))! - order.get(key(b))!);
  const next = siblings.find(row => order.get(key(row))! > slot), target = next || siblings.at(-1);
  if (!target) return [];
  const vertical = String(parent.layoutDirection || 'row').startsWith('column'), reverse = String(parent.layoutDirection).endsWith('reverse');
  const points = [[0, 0], [scalar(target.w), 0], [scalar(target.w), scalar(target.h)], [0, scalar(target.h)]].map(([x, y]) => {
    const world = worldPoint(target, x!, y!); return localPoint(parent, world.x, world.y);
  });
  const xs = points.map(point => point.x), ys = points.map(point => point.y);
  const main = vertical ? ys : xs, cross = vertical ? xs : ys;
  const before = Boolean(next) !== reverse, edge = before ? Math.min(...main) : Math.max(...main);
  const gap = scalar(parent[vertical ? 'layoutGapY' : 'layoutGapX']) / 2;
  const coordinate = edge + (before ? -gap : gap);
  return [Math.min(...cross), Math.max(...cross)].map(value => vertical ? worldPoint(parent, value, coordinate) : worldPoint(parent, coordinate, value));
}

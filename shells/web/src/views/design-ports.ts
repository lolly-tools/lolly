/**
 * Ports the Design tool's side columns (navigator, inspector) and top bar use to talk to
 * the free-canvas overlay and the tool view - plan 179, milestones M1 to M3.
 *
 * These are STRUCTURAL contracts: free-canvas.ts satisfies them from its existing
 * internals (the selection notifier behind `paintChrome`, `emitActiveArtboard`, the
 * frame thumbnail cloner), and the new modules depend only on this file, so they can be
 * built and jsdom-tested against fakes before the overlay grows the methods.
 *
 * Nothing here reaches the model directly. Every write goes through the injected
 * `commit`/`setField`, which is the tool view's undo-coalescing `runtime.setInput`
 * wrapper - never `setInputNoHistory`.
 */
import type { Box, BoxFieldConfig } from './free-canvas-math.ts';
import type { TextCharacterV1, TextFrameV1, TextParagraphStyleV1 } from '@lolly-tools/core';
import type { TextStyleCommand, TextSpanPatch } from '@lolly/engine';
import type { TextStyleControlState } from '../lib/text-style-controls.ts';
export interface TextPropertyState {
  scope: 'caret' | 'range' | 'story';
  storyIds: string[];
  character: TextCharacterV1;
  mixed: string[];
  paragraph: TextParagraphStyleV1;
  paragraphTokenSelection?: string;
  paragraphTokenMixed?: string[];
  paragraphTokenActive?: Record<string, import('../../../../engine/src/token-block-bindings.ts').BlockTokenBinding>;
  paragraphTokenRestores?: Record<string, string>;
  paragraphTypography?: { active?: import('../../../../engine/src/token-block-bindings.ts').BlockTokenBinding; mixed: boolean; restoreRef?: string };
  frame: TextFrameV1;
  family: string;
  styles: TextStyleControlState;
  linked: boolean;
  appliedScale: number;
}
export type TextPropertyCommand = { kind: 'paragraph-token'; field: string; value?: import('../../../../engine/src/tokens.ts').TokenValue } | { kind: 'character'; value: TextCharacterV1 } | { kind: 'paragraph'; value: TextParagraphStyleV1 } | { kind: 'style'; value: TextStyleCommand } | { kind: 'span'; value: TextSpanPatch } |
  { kind: 'frame'; value: Partial<TextFrameV1> } | {kind:'style-definition';value:import('@lolly-tools/core').TextNamedStyleV1} | { kind: 'font'; family?: string; weight?: number; italic?: boolean };
export interface TextPropertyPort {
  typography?(ids:string[]):import('../lib/text-typography-controls.ts').TextTypographyPort;
  read(ids: string[]): TextPropertyState | null;
  apply(ids: string[], command: TextPropertyCommand, label: string): void;
  /** Whole typography on composed paragraphs; rejects with a reason, such as a missing face. */
  typographyToken?(ids: string[], link?: import('../../../../engine/src/text-token-bindings.ts').TextTypographyLink): Promise<void>;
  subscribe(listener: () => void): () => void;
}

/** An authoring line through a document-space point, rotated clockwise from horizontal. */
export interface DesignGuide {
  id: string;
  x: number;
  y: number;
  rotation: number;
  /** Empty uses the editor's guide colour. */
  color: string;
  snap: boolean;
}

export interface DesignGuidePort {
  selected(): DesignGuide | null;
  select(id: string | null): void;
  update(id: string, patch: Partial<Omit<DesignGuide, 'id'>>): void;
  remove(id: string): void;
  onChange(cb: () => void): () => void;
}

/** Selection as the overlay sees it: ids of the selected `boxes` rows. */
export interface SelectionPort {
  get(): string[];
  /** Replace the selection and repaint the overlay chrome. */
  set(ids: string[]): void;
  /** Fires once per selection change with the new ids; returns the unsubscribe. */
  onChange(cb: (ids: string[]) => void): () => void;
}

/** The artboard (frame) the editor is "on": the one containing the selection, else the primary. */
export interface ArtboardPort {
  /** The active frame id, or '' when the document has no frames. */
  active(): string;
  /** Pan/zoom the stage so the frame is framed (the `fc-focus-rect` path). */
  focus(id: string): void;
  /** Update the active frame marker without panning or resetting zoom. */
  setActive?(id: string): void;
  /** Fires when the active frame changes; returns the unsubscribe. */
  onChange(cb: (id: string) => void): () => void;
}

/** A page owns an independent canvas within one saved Design session. */
export interface DesignPage {
  id: string;
  name: string;
  order?: number;
}

/** Document writes are atomic; the active page is the viewer's local editor state. */
export interface DesignPagePort {
  get(): DesignPage[];
  active(): string;
  setActive(id: string): void;
  /** Full document, including inactive pages. */
  getBoxes(): Box[];
  commit(pages: DesignPage[], boxes: Box[], label?: string): void;
  /** Clone/remove related timeline, layout and text records in the same document write. */
  duplicate(id: string): void;
  remove(id: string): void;
  onChange(cb: () => void): () => void;
  canEdit?(): boolean;
}

/** The frame-primitive field map the Design manifest declares (`canvas.frameField` etc.). */
export interface FramePort {
  frameField: string;
  frameKind: string;
  orderField: string;
  clipChildrenField?: string;
  /** The row's human name field (`canvas.labelField`, 'name' for Design). */
  labelField?: string;
  /** `canvas.frameTransitionField` - the FRAME sub-field holding this slide's own
   *  transition into the next one (plans/179 M4, `slideTransition` for Design). Absent
   *  = the tool has no per-frame transition, so nothing derives one and no column
   *  offers to set one. */
  transitionField?: string;
}

/** Model access the columns are handed: read the rows, commit a whole new array (one undo step). */
export interface ModelPort {
  /** Collection identity for collaborator focus on inspector properties. */
  collection?: string;
  blockId: string;
  cfg: BoxFieldConfig;
  frame: FramePort | null;
  getBoxes(): Box[];
  commit(next: Box[], patch?: Record<string, unknown>, label?: string): void;
  /** Write one field across the given ids in a single commit. */
  setField(ids: string[], field: string, value: unknown): void;
  /** Subscribe to model changes (the runtime's subscribe); returns the unsubscribe. */
  subscribe(cb: () => void): () => void;
  /** Top-level (non-blocks) inputs, e.g. the doc-level `transition` select and `autoAdvance`. */
  getInput(id: string): unknown;
  setInput(id: string, value: unknown): void;
}

/** A frame thumbnail cloned from the live canvas page, scaled into maxW x maxH. */
export type FrameThumb = (frameBox: Box, maxW: number, maxH: number) => HTMLElement;

/** Verbs the navigator delegates to the overlay (it owns no model surgery beyond rename and reorder). */
export interface NavigatorActions {
  enterGroup?(id: string): void;
  duplicateFrame(id: string): void;
  deleteFrame(id: string): void;
  /** Delete one layer (and what it contains) through the canvas's own delete. */
  deleteLayer?(id: string): void;
  addArtboardAfter(id: string): void;
  present?(fromFrameId: string): void;
  /** Reorder the z-stack of the active frame's children: ids in new paint order (first paints first). */
  reorderChildren?(frameId: string, orderedIds: string[]): void;
  /**
   * A new artboard drawn around loose boxes, which it then contains (plans/184 R15) -
   * how a timeline document with no artboards gets its first one from the navigator.
   * Absent, the navigator offers no such verb.
   */
  makeArtboard?(ids: string[]): void;
  /** Seed a new slide from a master archetype, optionally slotted right after `afterId`. */
  addSlideFromArchetype?(archetypeId: string, afterId?: string): Promise<string | null> | string | null;
  /** Open the visual slide layout chooser anchored to `anchor`. */
  openSlideLayoutPicker?(anchor: HTMLElement, afterId?: string): void;
  /** Compose slides from Markdown text using the active design system's slide master. */
  slidesFromMarkdown?(markdown: string): Promise<{ slides: number; notes: string[] } | null>;
}

/**
 * The field diamonds in the inspector (plans/328): per-property keyframing, answered by
 * the timeline, which owns the playhead. Every method is a no-op answer (null, 'base')
 * while the timeline is closed, because the playhead is the arm and has to be visible.
 */
export interface InspectorKeysPort {
  /** The diamond on `prop` of box `id`, or null when none is shown (timeline closed, box not keyframable). */
  state(id: string, prop: import('./kf-props.ts').KfProp): { state: import('./kf-props.ts').KfPropState; label: string; disabled: boolean } | null;
  /** Press the diamond on every id: one commit. */
  toggle(ids: string[], prop: import('./kf-props.ts').KfProp): void;
  /**
   * Route a field edit. 'base' (the property is not animated) lets the caller write the
   * field as always; 'key' means it went into the keyframe at the playhead; 'locked'
   * means the property is animated and the playhead is on no keyframe, so nothing was
   * written and the caller says so.
   */
  route(ids: string[], prop: import('./kf-props.ts').KfProp, value: unknown): 'key' | 'base' | 'locked';
  /** The value the property shows at the playhead when animated (a CSS colour or a number), else null. */
  shown(id: string, prop: import('./kf-props.ts').KfProp): string | number | null;
  /** `cb` runs when what the diamonds show may have changed. Returns the unsubscribe. */
  subscribe(cb: () => void): () => void;
}

/** Verbs the inspector delegates to the overlay. */
export interface InspectorActions {
  /** Field diamonds (plans/328), present when the tool has a timeline. */
  keys?: InspectorKeysPort;
  useAsInput?(ids: string[], property?: 'text' | 'image' | 'fg' | 'fill'): void;
  text?: TextPropertyPort;
  editText?(id: string): void;
  /** For text that is not a story: whether all of it is bold ('b'), italic ('i') or
   *  underlined ('u'), as 'on', 'off' or 'mixed'; null when the boxes hold no such text. */
  wholeTextStyle?(ids: string[], flag: 'b' | 'i' | 'u'): 'on' | 'off' | 'mixed' | null;
  /** Toggle that flag on all of the text of the boxes, as one undo step. */
  styleWholeText?(ids: string[], flag: 'b' | 'i' | 'u'): void;
  openDocumentSize?(anchor: HTMLElement): void;
  pickImage(ids: string[]): void;
  /** `text` opens the editor on a text layer's gradient (its words); otherwise on the fill's. */
  openGradient(ids: string[], target?: 'fill' | 'text'): void;
  /** Align / distribute / z-order verbs, by the overlay's existing op names. */
  arrange(op: string): void;
  /** Scale the selection by `k` about its centre, content included, as one undo step (the Scale popover's commit). False when nothing was written. */
  scaleSelection?(k: number): boolean;
  /** Open the timeline panel on the given box's inspector group ('time' | 'animate' | 'keyframes'). */
  openTimeline(group: string, id: string): void;
  /**
   * Open the 3D Studio on the first given box's scene, and write the edited scene back
   * (plan 265 milestone 3). The one door a `kind: '3d'` box has. The overlay runs the
   * same tool-link round trip an image box's "from <tool>" badge runs, so there is no
   * second scene editor to keep in step, and the return is ONE `setField`, which is one
   * undo step. Cancelling writes nothing at all.
   */
  openStudio(ids: string[]): void;
  /** A web page box's poster from its tool's own render (plan 288). */
  refreshWebPoster?(ids: string[], onlyComposed?: boolean): void;
  /** Edit a Lolly or Sandbox web box's tool in place, writing back its link and poster. */
  editWebTool?(ids: string[]): void;
  useWebPage?(ids: string[]): void;
  editWebCss?(ids: string[]): void;
  /**
   * Mount the placed tool's own inputs for the box `id` (an image box whose picture is
   * a Lolly tool render) into `slot`: the Tool section's body. Every settled change
   * re-renders the tool and writes the new picture to the box, one undo step each, so
   * the canvas follows the panel live. Resolves null when the box holds no tool render
   * this shell can open. The column keeps the handle across its own rebuilds (moving
   * `el` into each fresh slot) and destroys it when the box leaves the selection.
   */
  mountToolSettings?(slot: HTMLElement, id: string): Promise<ToolSettingsHandle | null>;
  /** Replace a box's picture through the picker, skipping the edit-or-replace question
   *  a tool render otherwise asks first (the inspector's Tool section is the edit). */
  replaceImage?(ids: string[]): void;
}

/** A mounted Tool section panel (see InspectorActions.mountToolSettings). */
export interface ToolSettingsHandle {
  el: HTMLElement;
  /** The tool link the panel is showing, to tell its own writes from an undo. */
  url(): string;
  /** Working in the panel right now: the column holds its rebuild until it settles. */
  busy(): boolean;
  destroy(): void;
}

/**
 * What one slide's narration is, as the columns paint it (plans/180 section 8).
 *
 * Four answers, and the fourth is the one that matters: `stale` says the notes were
 * edited after the voice was made, so re-generating is the author's decision rather
 * than something that happens on every keystroke.
 *
 *   none    - the slide has no speaker notes, so there is nothing to say
 *   pending - it has notes and no narration yet
 *   current - narrated, and the notes have not moved since
 *   stale   - narrated, but the notes changed after
 */
export type NarrationStatus = 'none' | 'pending' | 'current' | 'stale';

/**
 * Notes to voice, as the top bar, the navigator and the inspector reach it (plans/180
 * M-A). OPTIONAL on the ports: a host with no speech bridge passes nothing and no
 * column grows a control for it, rather than offering a button that cannot work.
 *
 * Both verbs are fire-and-forget - the overlay owns the consent sheet, the serial heavy
 * queue and the progress toast - and both are idempotent by the `narration:<frameId>`
 * group contract, so running one twice replaces a slide's clips instead of stacking them.
 */
export interface NarrationActions {
  /** Narrate every slide that carries speaker notes, in page order. */
  narrateAll(): void;
  /** Narrate (or re-narrate) one slide. */
  narrateFrame(frameId: string): void;
  /** This slide's status right now - a live read, never a snapshot. */
  status(frameId: string): NarrationStatus;
  /** Is there anything to narrate at all (any slide with notes), and is nothing already
   *  running? What greys the deck-wide row. Absent = the row is offered whenever the
   *  document has frames. */
  ready?(): boolean;
  /** Why the row is greyed, in one short sentence. A greyed control with no reason is
   *  what a sighted user reads as broken and a screen-reader user never meets at all. */
  reason?(): string;
}

/** Font choices the inspector's Text section offers: [value, label] pairs. */
export interface FontsPort {
  options(): Array<[string, string]>;
  weights(font: string): Array<[string, string]>;
}

/**
 * A rectangle in CLIENT pixels (getBoundingClientRect space, the same frame the stage-nav
 * fit and the `fc-query-rect` seam use), NOT canvas-native units: the consumers are the
 * zoom cluster and the focus/fit paths, which measure against the stage rect.
 */
export interface CanvasRect { x: number; y: number; w: number; h: number }

/**
 * Everything the tool view needs from the free-canvas overlay to mount the Design
 * chrome (plan 179 M1 to M3). `initFreeCanvas` returns it as `handle.design`; the
 * tool view hands the pieces to `mountDesignTopbar`, `initDesignNavigator` and
 * `initDesignInspector`. Every member is live: it reads the overlay's current state
 * when called, never a snapshot taken at mount.
 */
export interface DesignCanvasPorts {
  selection: SelectionPort;
  pages?: DesignPagePort;
  guides?: DesignGuidePort;
  artboard: ArtboardPort;
  thumb: FrameThumb;
  /** Model access bound to the overlay's own `getBoxes`/`commit`/`setField` (one undo step per call). */
  model: ModelPort;
  navigatorActions: NavigatorActions;
  inspectorActions: InspectorActions;
  /** Notes to voice (plans/180). Absent on a host with no speech bridge - see NarrationActions. */
  narrationActions?: NarrationActions;
  fonts: FontsPort;
  /** The manifest's `boxes` field definitions (select options for shape, blend, fit, align...). */
  fields: unknown[];
  /** The active frame id ('' without frames) and its rect in client pixels. */
  activeFrameId(): string;
  activeFrameRect(): CanvasRect | null;
  /** Union of every frame page in client pixels, or null without frames. */
  contentRect(): CanvasRect | null;
  /** The selection's bounding box in client pixels, or null when nothing is selected. */
  selectionRect(): CanvasRect | null;
  /** Open the Lolly mark popover anchored to the given element (the trimmed document menu). */
  openLollyMenu(anchor: HTMLElement): void;
  openAddMenu?(anchor: HTMLElement): void;
  finishTextEditing?(): void;
  finishDrawing?(): void;
  toggleTimeline(): void;
  isTimelineOpen(): boolean;
  /** The legacy Artboards filmstrip (the navigator's mobile skin host). */
  toggleFramesPanel(): void;
  isFramesPanelOpen(): boolean;
  /**
   * The one writer of `--stage-reserve-left` / `--stage-reserve-right`: the columns report
   * their widths here and the overlay adds the docked-rail allowance itself.
   */
  setColumnWidths(left: number, right: number): void;
  /**
   * Register the mounted inspector so the object bar's Text / More / Dims / Stroke buttons
   * reveal its sections instead of opening the one-slot panels; null restores the panels.
   */
  setInspector(inspector: { reveal(section: 'document' | 'artboard' | 'object' | 'text' | 'image' | 'tool' | 'scene' | 'web' | 'motion' | 'present' | 'guide'): void } | null): void;
  /** Recipient field count and 1-click recipient preview opener when Design rules are mounted. */
  recipientPreview?: {
    count(): number;
    open(): void;
    subscribe(cb: () => void): () => void;
  };
}

/** Chrome the tool view already owns and lends to the overlay's mark menu (theme, sounds, profile). */
export interface DesignChromeOpts {
  themeToggle?: HTMLElement;
  soundToggle?: HTMLElement;
  profileEl?: HTMLElement;
  /** "Save as…" - the save dialog (the render pill's save), when the tool can save. */
  saveToLibrary?(): void;
  /** The same dialog opened on its template card ("Save as a template…", plans/226). */
  saveAsTemplate?(): void;
}

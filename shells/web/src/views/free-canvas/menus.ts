// SPDX-License-Identifier: MPL-2.0
/**
 * free-canvas: popovers, the import panel, the context menu, add and arrange menus.
 *
 * Every function takes the shared `fc: FcCtx` first (see context.ts). Sibling
 * calls in this file are direct; anything in another module, and any function used as
 * a value (an event listener), goes through `fc.<module>.<fn>`. Extracted verbatim
 * from initFreeCanvas() by scripts/split-closure.ts.
 */
import { boxRect, layoutArtboards, num, rectCentre, reorderZ, resolveFrame, rotateVec } from '../free-canvas-math.ts';
import type { Box } from '../free-canvas-math.ts';
import { booleanBoxes, boxOutlineKind, simplifyBoxes } from '../vector-ops.ts';
import type { BooleanOpName } from '../vector-ops.ts';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { LayoutFinding } from '@lolly/engine';
import type { InputValue } from '../../../../../engine/src/inputs.ts';
import { mountEditorPanel, placeAtPoint, placeEditorPanel, placePanelBeside, positionEditorPopover, stageFoot } from '../free-canvas-popover.ts';
import { escape as escapeText } from '../../utils.ts';
import { wireSheetDismiss } from '../../lib/sheet-dismiss.ts';
import { t, tRaw } from '../../i18n.ts';
import { SVG, icon } from '../free-canvas-icons.ts';
import { icon as uiIcon } from '../../lib/icons.ts';
import { slideMasterMenuCopy } from './slide-masters.ts';
import { attachRequiredLineAddItem } from '../design-required-line.ts';
import { boolOf, type ImportMode, type PopGridItem, type PopItem } from './shared.ts';
import { bindOp, type FcCtx } from './context.ts';

/** The `data-pop` keys the chooser rows carry, so `run` can find its own row. */
const NEW_SLIDE_KEY = 'slide-archetype-new';
const APPLY_ARCHETYPE_KEY = 'slide-archetype-apply';
const SELECT_LAYER_KEY = 'select-layer';

const LOCK_SVG =
  '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>';
const UNLOCK_SVG =
  '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.4-2"/>';
const LAYERS_SVG =
  '<path d="m12 3 9 4.5-9 4.5-9-4.5z"/><path d="m3 12 9 4.5 9-4.5"/><path d="m3 16.5 9 4.5 9-4.5"/>';

function isCoarsePointer(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches
  );
}

/** Expand hover-only icon grids into labeled menu rows on coarse-pointer touch screens. */
function flattenCoarseGrids(items: PopItem[]): PopItem[] {
  if (!isCoarsePointer()) return items;
  const out: PopItem[] = [];
  for (const item of items) {
    if (item.grid) {
      for (const gi of item.grid) {
        out.push({
          label: gi.label,
          icon: gi.icon,
          run: gi.run,
          disabled: gi.disabled,
          danger: gi.danger,
          keepOpen: gi.keepOpen,
        });
      }
    } else {
      out.push(item);
    }
  }
  return out;
}

function layerFriendlyName(fc: FcCtx, box: Box, index: number): string {
  const named = String(box[fc.nameField || 'name'] ?? '').trim();
  if (named) return named;
  if (fc.cfg.textField) {
    const text = String(box[fc.cfg.textField] ?? '').replace(/\s+/g, ' ').trim();
    if (text) return text.length > 28 ? `${text.slice(0, 27)}…` : text;
  }
  const kind = String(box[fc.cfg.kindField] ?? '');
  if (fc.frameCfg && kind === fc.frameCfg.frameKind) return t('Artboard');
  if (kind === 'text') return t('Text');
  if (kind === 'image') return t('Image');
  if (kind === 'path') return t('Path');
  if (kind === 'group') return t('Group');
  return `${t('Layer')} ${index + 1}`;
}

function overlappingLayersAt(fc: FcCtx, boxes: Box[], px: number, py: number): number[] {
  const { cfg, frameCfg, timeCfg } = fc;
  const hideF = frameCfg?.hiddenField;
  const fk = frameCfg?.frameKind;
  const nonFrames: number[] = [];
  const frames: number[] = [];
  for (let i = boxes.length - 1; i >= 0; i--) {
    const b = boxes[i];
    if (!b) continue;
    const id = fc.select.idOf(b, i);
    if (fc.hierarchy?.enabled()) {
      if (!fc.hierarchy.selectable(boxes, id) || fc.hierarchy.isGroup(b)) continue;
    }
    if (hideF && boolOf(b[hideF], false)) continue;
    if (timeCfg && (String(b[cfg.kindField] ?? '') === 'camera' || fc.select.seqHiddenId(id))) continue;
    const r = boxRect(b, cfg);
    const c = rectCentre(r);
    const l = rotateVec(px - c.x, py - c.y, -r.rot);
    if (Math.abs(l.x) <= r.w / 2 && Math.abs(l.y) <= r.h / 2) {
      if (fk && String(b[cfg.kindField]) === fk) frames.push(i);
      else nonFrames.push(i);
    }
  }
  return [...nonFrames, ...frames];
}

function lockMenuItems(fc: FcCtx, boxes: Box[], nat: { x: number; y: number }): PopItem[] {
  const lockF = fc.frameCfg?.lockedField || (fc.declaredBoxFields?.has('locked') ? 'locked' : '');
  if (!lockF) return [];
  const lockedHit = fc.select.lockedHitAt?.(boxes, nat.x, nat.y) ?? -1;
  if (lockedHit >= 0) {
    const lockedBox = boxes[lockedHit];
    if (fc.select.isRuleLocked?.(lockedBox)) {
      return [{ label: t('Locked by design rules'), icon: icon(LOCK_SVG), disabled: true, run: () => {} }];
    }
    const lockedId = fc.select.idOf(lockedBox, lockedHit);
    return [{ label: t('Unlock'), icon: icon(UNLOCK_SVG), run: () => fc.select.unlockBox(lockedId) }];
  }
  const selIdx = fc.selection.size ? fc.select.selIndices(boxes) : [];
  if (!selIdx.length) {
    return [{ label: t('Lock'), icon: icon(LOCK_SVG), disabled: true, run: () => {} }];
  }
  const anyLocked = selIdx.some((i) => boolOf(boxes[i]?.[lockF], false));
  if (anyLocked) {
    return [
      {
        label: t('Unlock'),
        icon: icon(UNLOCK_SVG),
        run: () => {
          const cur = fc.select.getBoxes();
          const selSet = new Set(fc.select.selIndices(cur));
          const next = cur.map((b, i) => (selSet.has(i) ? { ...b, [lockF]: false } : b));
          fc.select.commit(next, {}, t('Unlock layer'));
          fc.chromeSync.renderChrome();
        },
      },
    ];
  }
  return [
    {
      label: t('Lock'),
      icon: icon(LOCK_SVG),
      run: () => {
        const cur = fc.select.getBoxes();
        const selSet = new Set(fc.select.selIndices(cur));
        const next = cur.map((b, i) => (selSet.has(i) ? { ...b, [lockF]: true } : b));
        fc.selection = new Set<string>();
        fc.ctxSelKey = null;
        fc.select.commit(next, {}, t('Lock layer'));
        fc.chromeSync.renderChrome();
      },
    },
  ];
}

function selectLayerMenuItems(fc: FcCtx, boxes: Box[], nat: { x: number; y: number }): PopItem[] {
  const hits = overlappingLayersAt(fc, boxes, nat.x, nat.y);
  const lockF = fc.frameCfg?.lockedField || 'locked';
  return [
    {
      key: SELECT_LAYER_KEY,
      label: t('Select layer'),
      icon: icon(LAYERS_SVG),
      disabled: hits.length < 2,
      keepOpen: true,
      run: () => {
        if (hits.length < 2) return;
        const currentBoxes = fc.select.getBoxes();
        const layerItems: PopItem[] = hits
          .map((i): PopItem | null => {
            const box = currentBoxes[i];
            if (!box) return null;
            const id = fc.select.idOf(box, i);
            const name = layerFriendlyName(fc, box, i);
            const locked = boolOf(box[lockF], false);
            const ruleLocked = locked && !!fc.select.isRuleLocked?.(box);
            return {
              label: escapeText(locked ? `${name} (${t('Locked')})` : name),
              on: fc.selection.has(id),
              disabled: ruleLocked,
              run: () => {
                if (locked) {
                  fc.select.unlockBox(id);
                } else {
                  fc.selection = new Set([id]);
                  fc.ctxSelKey = null;
                  fc.chromeSync.renderChrome();
                }
              },
            };
          })
          .filter((item): item is PopItem => item !== null);
        if (layerItems.length) {
          spawnPopover(fc, menuRow(fc, SELECT_LAYER_KEY) ?? fc.stageEl, layerItems);
        }
      },
    },
  ];
}

/**
 * The rendered menu row for one `key`, which is what the archetype chooser opens beside.
 *
 * `key` is already the way a row is found again after it is drawn (`fillPopover` writes
 * it as `data-pop`), and a row's `run` is called while the menu is still up, so this
 * hands the chooser the row that was pressed instead of the whole canvas. The canvas was
 * the old anchor, and it put the panel in the bottom-left corner of the stage however far
 * away the right-click had been. A menu that somehow is not there falls back to the
 * caller's own element, which is the behaviour this replaces.
 */
function menuRow(fc: FcCtx, key: string): HTMLElement | null {
  return fc.popover?.querySelector<HTMLElement>(`[data-pop="${key}"]`) ?? null;
}

export function spawnPopover(fc: FcCtx, anchor: HTMLElement, items: PopItem[]): void {
  const { stageEl } = fc;
  const prevSheetEl = anchor.closest<HTMLElement>('.fc-popover--bottom-sheet');
  const prevSheetTab = prevSheetEl?.dataset.designSheet ?? '';
  const prevSheetTitle = prevSheetEl?.querySelector<HTMLElement>('.fc-sheet-title')?.textContent?.trim() ?? '';
  const compactBtn = anchor.closest<HTMLElement>('.design-compact-actions [data-design-tab]');
  const inCompactBar = Boolean(anchor.closest('.design-compact-actions') || prevSheetEl);
  const isBottomSheet = stageEl.dataset.designLayout === 'compact' && inCompactBar;
  const sheetTab = compactBtn?.dataset.designTab ?? prevSheetTab;

  // One sheet replacing another does not fall and rise again: the old one goes at once
  // and the new one appears in its place.
  const leaving = stageEl.ownerDocument.querySelectorAll<HTMLElement>('.fc-popover--bottom-sheet.is-leaving');
  const replacingSheet = isBottomSheet && (!!fc.popover?.classList.contains('fc-popover--bottom-sheet') || leaving.length > 0);
  if (replacingSheet && fc.popover) fc.popover.dataset.instantClose = '1';
  for (const gone of leaving) gone.remove();
  fc.toolbox.closePopover();
  fc.popover = document.createElement('div');
  fc.popover.className = isBottomSheet ? 'fc-popover fc-popover--bottom-sheet' : 'fc-popover';
  if (isBottomSheet && sheetTab) {
    fc.popover.dataset.designSheet = sheetTab;
  }
  if (replacingSheet) fc.popover.dataset.noEnter = '';
  // A MENU, and one the keyboard can actually use. The popover is appended to the
  // STAGE (it has to be, to position itself absolutely inside it), so it is after
  // every bar and rail control in DOM order: a Tab from the trigger walked the whole
  // top bar before reaching the rows. Moving focus INTO it on open, with Escape and
  // Tab handing focus back to the trigger, is what closes that gap - the same
  // contract design-topbar's own menus keep.
  fc.popover.setAttribute('role', 'menu');
  const named =
    anchor.getAttribute('aria-label') ||
    compactBtn?.querySelector('span')?.textContent?.trim() ||
    prevSheetTitle;
  if (named) fc.popover.setAttribute('aria-label', named);

  if (isBottomSheet) {
    const head = document.createElement('div');
    head.className = 'fc-sheet-head';
    const titleEl = document.createElement('span');
    titleEl.className = 'fc-sheet-title';
    titleEl.textContent = named || (sheetTab === 'design_add' ? t('Add') : t('More'));
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'fc-sheet-close';
    closeBtn.setAttribute('aria-label', t('Close'));
    const Parser = document.defaultView?.DOMParser ?? (globalThis as { DOMParser?: typeof DOMParser }).DOMParser;
    if (Parser) {
      const svg = new Parser().parseFromString(uiIcon('chevronDown', { size: 18 }), 'image/svg+xml').documentElement;
      if (svg?.tagName.toLowerCase() === 'svg') closeBtn.append(document.importNode(svg, true));
    }
    head.addEventListener('click', () => fc.toolbox.closePopover(true));
    head.append(titleEl, closeBtn);
    wireSheetDismiss(head, fc.popover, () => fc.toolbox.closePopover(true));

    const gridBody = document.createElement('div');
    gridBody.className = 'fc-sheet-grid';
    fc.toolbox.fillPopover(gridBody, flattenCoarseGrids(items));
    fc.popover.append(head, gridBody);
  } else {
    fc.toolbox.fillPopover(fc.popover, flattenCoarseGrids(items));
  }
  fc.popover.addEventListener('pointerdown', (e) => e.stopPropagation());
  fc.popover.addEventListener('keydown', fc.menus.onPopoverKey);
  positionEditorPopover(fc.popover, anchor, stageEl);
  if (isBottomSheet) {
    // Keep the top bar and canvas out of the hit test until the tap ends.
    // The bottom tabs stay reachable to switch sheets in one tap.
    const scrim = document.createElement('div');
    scrim.className = 'fc-sheet-scrim';
    scrim.setAttribute('aria-hidden', 'true');
    scrim.addEventListener('click', () => fc.toolbox.closePopover(true));
    fc.popover.before(scrim);
    fc.popover.addEventListener('lolly:popover-close', () => scrim.remove(), { once: true });
  }
  fc.popoverAnchor = anchor;
  if (anchor.hasAttribute('aria-haspopup')) anchor.setAttribute('aria-expanded', 'true');
  popoverItems(fc)[0]?.focus();
}
/** The popover's focusable rows, in order - grid cells included, disabled skipped. */
export function popoverItems(fc: FcCtx): HTMLButtonElement[] {
  if (!fc.popover) return [];
  return [...fc.popover.querySelectorAll<HTMLButtonElement>('.fc-pop-item, .fc-pop-gitem')].filter(
    (b) => !b.disabled
  );
}
/**
 * Menu keys, the APG way: arrows roam, Home/End jump, Escape closes and Tab closes
 * and lets the browser move on - both handing focus back to the trigger, because a
 * menu removed with focus still inside it drops the keyboard onto `<body>` and the
 * next Tab restarts at the top of the page.
 */
export function onPopoverKey(fc: FcCtx, e: KeyboardEvent): void {
  if (!fc.popover) return;
  const list = popoverItems(fc);
  const at = list.indexOf(document.activeElement as HTMLButtonElement);
  if (e.key === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    fc.toolbox.closePopover(true);
    return;
  }
  if (e.key === 'Tab') {
    fc.toolbox.closePopover(true);
    return;
  }
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    list[(at + 1 + list.length) % list.length]?.focus();
    return;
  }
  if (e.key === 'ArrowUp') {
    e.preventDefault();
    list[(at - 1 + list.length) % list.length]?.focus();
    return;
  }
  if (e.key === 'Home') {
    e.preventDefault();
    list[0]?.focus();
    return;
  }
  if (e.key === 'End') {
    e.preventDefault();
    list[list.length - 1]?.focus();
    return;
  }
  // Everything else the canvas would have answered - a bare letter is a tool
  // shortcut, Delete deletes the selection - stops at the menu.
  if (!(e.metaKey || e.ctrlKey)) e.stopPropagation();
}
// Sequence editors (timeCfg) import a design file as SCENES instead: every
// frame/board/page becomes a stored vector asset placed as one full-canvas clip
// in the main sequence, appended after the existing timing so nothing the user
// authored moves. One commit → one undo step; the timeline opens to show the
// play-through. Returns the number of scenes added.
export async function importAsScenes(fc: FcCtx, f: File | Blob, setStatus: (m: string) => void): Promise<number> {
  const { cfg, host, importMap, timeCfg } = fc;
  const { parseDesignScenes } = await import('../design-import.ts');
  const { DEFAULT_CLIP_S } = await import('../timeline-math.ts');
  const res = await parseDesignScenes(f, {
    host: host as any,
    log: setStatus,
    interactive: true,
    map: importMap,
  });
  const scenes = res.scenes;
  if (!scenes.length) throw new Error(t('Nothing importable was found in that file.'));
  const tc = timeCfg!;
  const { w: cw, h: ch } = fc.helpers.canvasWH();
  const all = [...fc.select.getBoxes()];
  // Append after the current sequence's end - never disturb existing timing.
  let at = 0;
  for (const b of all) {
    if (String(b[tc.laneField] ?? '') !== 'seq') continue;
    const s = num(b[tc.startField], NaN);
    if (!Number.isFinite(s)) continue;
    const d = num(b[tc.durField], NaN);
    at = Math.max(at, s + (Number.isFinite(d) && d > 0 ? d : DEFAULT_CLIP_S));
  }
  for (const sc of scenes) {
    const id = fc.select.freshId(all);
    all.push({
      [cfg.idField]: id,
      [cfg.kindField]: 'image',
      [cfg.xField]: 0,
      [cfg.yField]: 0,
      [cfg.wField]: cw,
      [cfg.hField]: ch,
      ...(cfg.imageField ? { [cfg.imageField]: sc.asset } : {}),
      ...(cfg.fitField ? { [cfg.fitField]: 'contain' } : {}),
      [tc.laneField]: 'seq',
      [tc.startField]: at,
      [tc.durField]: DEFAULT_CLIP_S,
      // A Penpot prototype flow carries the authored transition INTO each board;
      // scenes from a file without interactions carry neither key, so the box is
      // written exactly as it always was (enter defaults to 'none' - a cut).
      ...(sc.enter ? { [tc.enterField]: sc.enter } : {}),
      ...(sc.enterMs !== undefined ? { [tc.enterMsField]: sc.enterMs } : {}),
    } as unknown as Box);
    at += DEFAULT_CLIP_S;
  }
  if (fc.disposed) return 0;
  fc.selection = new Set<string>();
  fc.select.commit(all);
  fc.timeline.openTimeline();
  const { attachImportFidelity } = await import('./import-fidelity-bridge.ts');
  await attachImportFidelity(fc, {
    file: f,
    boxes: fc.select.getBoxes(),
    flattenedPreviewOnly: true,
    flattenedReason: t('Timed scenes were baked as still frames for timeline playback rather than editable layers.'),
  });
  return scenes.length;
}
/**
 * Import a document's pages as ARTBOARDS: one frame per page / slide / board, laid
 * out left to right, every page's parts inside it as editable boxes - the deck
 * import (Andy, 2026-09-02: "artboards for slides or frames for animation"). It
 * replaces the board (as a single-page import does), sizes the export frame to the
 * first page, and leaves the pages UNTIMED on purpose: the "play these in order"
 * prompt that follows any fresh set of artboards is how they become a slideshow, so
 * deck-or-animation stays the user's call after the import as well as before it.
 * Returns the number of artboards laid down.
 */
export async function importAsArtboards(fc: FcCtx,
  f: File | Blob | null,
  setStatus: (m: string) => void,
  opts: ArtboardImportOpts = {}
): Promise<number> {
  const { FRAME_NOTES_FIELD, addKinds, cfg, frameCfg, host, importMap, setCanvasSize } = fc;
  if (!frameCfg) throw new Error(t('This tool has no artboards.'));
  let frames: ArtboardFrameInput[];
  let background: string | undefined;
  let layoutNote = '';
  let layoutFindings: LayoutFinding[] = [];
  let flattenedPreviewOnly = false;
  if (opts.frames) {
    // Pages a caller already holds as authored rows (the renovation handoff). No file
    // is read and no picker opens: everything below is the same layout the file path runs.
    frames = opts.frames;
    background = opts.background;
  } else {
    if (!f) throw new Error(t('Nothing importable was found in that file.'));
    const { parseDesignArtboards, layoutFindingsNote } = await import('../design-import.ts');
    const pages = fc.pendingImport?.rules ? await (await import('../design-rules-pages.ts')).chooseRulesPages(f) : undefined;
    const res = await parseDesignArtboards(f, {
      host: host as any,
      log: setStatus,
      interactive: !fc.pendingImport?.rules,
      pages,
      map: fc.pendingImport?.rules ? { ...importMap, fonts: { ...importMap?.fonts, preserveSource: true } } : importMap,
    });
    frames = res.frames;
    background = res.background;
    layoutFindings = res.frames.flatMap((frame) => frame.layoutFindings ?? []);
    layoutNote = layoutFindingsNote(layoutFindings);
    flattenedPreviewOnly = res.flattenedPreviewOnly === true;
  }
  // A caller that handed over its own pages did not choose a file, so it is not told
  // about one.
  if (!frames.length)
    throw new Error(opts.frames ? t('This file has no pages to add.') : t('Nothing importable was found in that file.'));
  const fk = frameCfg.frameKind;
  const frameAddKind = addKinds.find(
    (k) => k.id === 'frame' || (k.seed != null && String(k.seed[cfg.kindField]) === fk)
  );
  // The pages the layout keeps, in its own order, so a kept-id queue and the per-page
  // extra fields line up with the rows that come back.
  const laid = frames.filter((p) => p && p.width > 0 && p.height > 0);
  // The geometry config carries no name field; the tool's `canvas.labelField` is
  // `fc.nameField`, and without it every page arrives as "Artboard N".
  const layoutCfg = fc.nameField ? { ...cfg, labelField: fc.nameField } : cfg;
  const rows = layoutArtboards(
    frames.map((fr) => ({
      name: fr.name,
      width: fr.width,
      height: fr.height,
      boxes: fr.boxes as Box[],
      ...(fr.background ? { background: fr.background } : {}),
      // plans/179 P2 - a .pptx's speaker notes are parsed, normalised and capped by
      // pptx-import, and used to stop here: the re-projection dropped the field, so
      // "Speaker notes…" was empty on every imported slide and a re-export to PowerPoint
      // (which P1 just fixed) had nothing to put back.
      ...(fr.notes ? { notes: fr.notes } : {}),
    })),
    {
      cfg: layoutCfg,
      frameField: frameCfg.frameField,
      frameKind: fk,
      orderField: frameCfg.orderField,
      frameSeed: (frameAddKind?.seed || {}) as Box,
      mintId: artboardMinter(fc, laid, cfg.idField, opts),
      background,
      notesField: FRAME_NOTES_FIELD,
    }
  );
  applyFrameExtras(rows, laid, layoutCfg, frameCfg.frameField, frameCfg.orderField, FRAME_NOTES_FIELD);
  // Each imported page has its own source IDs. The positioned rows use fresh IDs,
  // so nested owners and track owners must use that page's same identity map.
  const layoutTracks: Array<Record<string, unknown>> = [];
  let rowAt = 0;
  for (const page of laid) {
    rowAt++; // The artboard wrapper is followed by this page's members.
    const members = (Array.isArray(page.boxes) ? page.boxes : []).filter(
      (box): box is Box => !!box && typeof box === 'object'
    );
    const mapped = new Map(members.map((box, n) => [String(box[cfg.idField]), String(rows[rowAt + n]![cfg.idField])]));
    members.forEach((box, n) => {
      for (const field of [cfg.groupField, ...fc.ops.dupRefFields()]) {
        const value = String(box[field] || '');
        if (mapped.has(value)) rows[rowAt + n]![field] = mapped.get(value);
      }
      if (!box.layoutOwner) return;
      const owner = mapped.get(String(box.layoutOwner));
      if (!owner) throw new Error(t('An imported layout references a missing container.'));
      rows[rowAt + n]!.layoutOwner = owner;
      rows[rowAt + n]![frameCfg.frameField] = '';
    });
    for (const track of page.layoutTracks || []) {
      const container = mapped.get(String(track.container));
      if (!container) throw new Error(t('An imported grid track references a missing container.'));
      const id = fc.select.freshId([...rows, ...layoutTracks] as Box[]);
      layoutTracks.push({ ...track, id, container });
    }
    rowAt += members.length;
  }
  if (fc.disposed) return 0;
  fc.selection = new Set<string>();
  fc.select.commit(rows, { layoutTracks }, 'Import artboards');
  focusLaidPage(fc, rows, laid, opts.focusFrameId ?? laid.find((p) => p.focus)?.id, frameCfg.frameKind);
  const first = frames[0]!;
  if (setCanvasSize && first.width > 0 && first.height > 0)
    setCanvasSize(first.width, first.height, 'px');
  // What the layout kept, not what it was handed: a page with no size is left out, so
  // counting the pages would tell the caller about an artboard that is not there.
  const missing = frames.length - laid.length;
  if (missing > 0)
    opts.onWarning?.(
      missing === 1
        ? t('1 page had no size, so it was left out.')
        : t('{n} pages had no size, so they were left out.', { n: missing })
    );
  if (layoutNote) opts.onLayoutNote?.(layoutNote);
  if (f && !fc.disposed) {
    const { attachImportFidelity } = await import('./import-fidelity-bridge.ts');
    await attachImportFidelity(fc, {
      file: f,
      boxes: typeof fc.select?.getBoxes === 'function' ? fc.select.getBoxes() : rows,
      layoutFindings,
      flattenedPreviewOnly,
    });
  }
  return laid.length;
}
/**
 * Pan the stage onto the artboard laid for the page `pageId` names, once the canvas has
 * drawn it (the frame rows are laid in the pages' order, so the nth frame row is the
 * nth page even when the ids were minted fresh). Nothing happens for an unknown page.
 */
function focusLaidPage(fc: FcCtx, rows: Box[], laid: ArtboardFrameInput[], pageId: string | undefined, frameKind: string): void {
  if (!pageId) return;
  const at = laid.findIndex((page) => page.id === pageId);
  if (at < 0) return;
  const frameRows = rows.filter((row) => row && String(row[fc.cfg.kindField]) === frameKind);
  const row = frameRows[at];
  if (!row) return;
  const id = String(row[fc.cfg.idField] ?? '');
  if (!id) return;
  const pan = (): void => {
    if (!fc.disposed) fc.document.focusArtboard(id);
  };
  // The artboard is in the DOM only after the next paint.
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => requestAnimationFrame(pan));
  else setTimeout(pan, 0);
}
/**
 * One page ready to become an artboard, handed over by a caller rather than read out
 * of a file. The fields `parseDesignArtboards` produces, plus the two a caller holding
 * authored rows needs: the frame's own id, and extra fields for the frame row (a
 * compiled deck's archetype, its master, the transition the slide carries).
 */
export interface ArtboardFrameInput {
  id?: string;
  name: string;
  width: number;
  height: number;
  boxes: unknown[];
  layoutTracks?: Array<Record<string, unknown>>;
  background?: string;
  notes?: string;
  extra?: Record<string, string | number | boolean | null>;
  /**
   * The page the view opens on once the pages are laid (a renovated deck opened on one
   * slide, plan 275 section 5.1). Read by the import, never written to the frame row.
   */
  focus?: boolean;
}
/** What `importAsArtboards` will do differently. With none of it, the file path is unchanged. */
export interface ArtboardImportOpts {
  /** Pages to lay down instead of reading the file. */
  frames?: ArtboardFrameInput[];
  /** The ground under every frame that has none of its own, for supplied pages. */
  background?: string;
  /** Keep the ids the pages and their boxes carry (see `artboardMinter`). */
  keepIds?: boolean;
  /** Told about anything that could not be honoured. */
  onWarning?: (message: string) => void;
  /**
   * Told, once the pages are laid, the sentence to show after the result when the
   * file's Penpot layouts came in as fixed positions. Not called when none did.
   */
  onLayoutNote?: (note: string) => void;
  /**
   * Told once, when `keepIds` was asked for, whether the rows kept their own ids. A
   * caller whose records name those ids needs that as a fact, not as a message it has
   * to read: with false, every id on the canvas is a fresh one.
   */
  onIdsKept?: (kept: boolean) => void;
  /**
   * The id of the page to open the view on, among `frames` (plan 275 section 5.1). A
   * page with `focus: true` names it too. The stage pans to that artboard once it has
   * drawn, the way a filmstrip cell's click does; nothing is selected.
   */
  focusFrameId?: string;
}
/**
 * Which id each row gets. Without `keepIds` this is the shell's own minter, which is
 * what every file import has always used. With it, and when every supplied id is
 * there and used once, the rows keep the ids the caller gave them: `layoutArtboards`
 * asks for one id per page and then one per box of that page, in order, so the queue
 * answers in that order and the clip and group references are rewritten through it as
 * usual. An id that repeats or is missing falls back to minting for the WHOLE import
 * and reports that - a half-kept set of ids is worse than none, because the lineage that
 * names them would then be right about some rows and wrong about others.
 */
function artboardMinter(
  fc: FcCtx,
  laid: ArtboardFrameInput[],
  idField: string,
  opts: ArtboardImportOpts
): (used: Box[]) => string {
  const mint = (used: Box[]): string => fc.select.freshId(used);
  if (!opts.keepIds) return mint;
  const queue: string[] = [];
  const seen = new Set<string>();
  let usable = true;
  let repeated = false;
  for (const page of laid) {
    const boxes = (Array.isArray(page.boxes) ? page.boxes : []).filter(
      (b): b is Box => !!b && typeof b === 'object'
    );
    for (const id of [page.id ?? '', ...boxes.map((b) => (b[idField] == null ? '' : String(b[idField])))]) {
      if (!id || seen.has(id)) {
        usable = false;
        repeated = !!id;
        break;
      }
      seen.add(id);
      queue.push(id);
    }
    if (!usable) break;
  }
  opts.onIdsKept?.(usable);
  if (!usable) {
    // Two different things to fix, so two different sentences: a collision means two
    // rows claim one id, a missing id means a row brought none at all.
    opts.onWarning?.(
      repeated
        ? t('Some layers in this document share an id, so every layer was given a fresh one.')
        : t('Some layers in this document have no id, so every layer was given a fresh one.')
    );
    return mint;
  }
  let at = 0;
  return (used: Box[]) => queue[at++] ?? mint(used);
}
/**
 * Write each page's extra fields onto its frame row. The layout owns identity,
 * position, size, rotation, kind, order, the frame link, and everything it takes off
 * the page itself - the name, the ground and the speaker notes - so a key naming one
 * of those is skipped: a caller adds what the layout has no opinion about, never a
 * field it has just set. Frame rows are the ones with an empty frame field - a frame
 * never nests.
 */
function applyFrameExtras(
  rows: Box[],
  laid: ArtboardFrameInput[],
  // The same view of the fields `layoutArtboards` takes: a tool that names its rows
  // declares a label field, and one that does not simply has none.
  cfg: FcCtx['cfg'] & { labelField?: string },
  frameField: string,
  orderField?: string,
  notesField?: string
): void {
  if (!laid.some((p) => p.extra)) return;
  const owned = new Set(
    [
      cfg.idField,
      cfg.xField,
      cfg.yField,
      cfg.wField,
      cfg.hField,
      cfg.kindField,
      cfg.labelField,
      cfg.fillField,
      cfg.rotationField,
      frameField,
      orderField,
      notesField,
    ].filter((k): k is string => !!k)
  );
  let at = 0;
  for (const row of rows) {
    if (row[frameField] !== '') continue;
    const extra = laid[at++]?.extra;
    if (!extra) continue;
    for (const [key, value] of Object.entries(extra)) if (!owned.has(key)) row[key] = value;
  }
}
// Import a design file (Figma SVG / Penpot). The heavy DOM parser is lazy-loaded so it
// only ships to sessions that actually import. On success we REPLACE the whole boxes
// array (through the normal commit path) and resize the artboard to the file's frame.
// On a sequence editor the same panel imports frames as scenes (importAsScenes).
export function openImportPanel(fc: FcCtx, anchor: HTMLElement): void {
  const { host, importArtboardCapable, importSceneCapable, info, input, setCanvasSize, stageEl } = fc;
  fc.toolbox.closePopover();
  const panel = document.createElement('div');
  panel.className = 'fc-popover fc-import-panel';
  // The section 337 choice, per-import: scenes-capable tools (Design) let the user pick
  // between replacing the board and laying the frames out as timed scenes. Default
  // follows the manifest (importScenesMode) - false for Design, so it replaces.
  let importMode: ImportMode = fc.helpers.defaultImportMode();
  // Class-styled, not inline: this panel used to carry its whole look in `style=`
  // attributes (and a HARD-CODED brand green on the choose button, which never themed
  // or respected dark mode). The chrome now lives in `.fc-import-*` in editor.css and
  // the button is the standard `.btn .btn--primary`, so it follows the active brand.
  panel.innerHTML =
    `<div class="fc-import-title">${t('Import a design')}</div>` +
    '<p class="fc-import-hint">' +
    t(
      'Drop a Figma <b>.fig</b> / SVG, a Penpot <b>.penpot</b>, a Photoshop <b>.psd</b> or <b>.psb</b>, an Illustrator <b>.ai</b> or <b>.pdf</b>, a PowerPoint <b>.pptx</b>, or an InDesign <b>.idml</b> (File → Export → InDesign Markup). For a Premiere-compatible <b>.xml</b> or XML + media ZIP, choose Replace the board. (For editable text from a Figma <b>SVG</b>, uncheck “Outline text” on export.)'
    ) +
    '</p>' +
    // A Markdown deck is words, not a drawing: it comes in as slides laid out by the
    // design system's own layouts (slide-masters.ts slidesFromMarkdown), whatever the
    // choice below says.
    (importArtboardCapable
      ? `<p class="fc-import-hint">${t('A Markdown <b>.md</b> deck comes in as slides, after what is on the canvas.')}</p>`
      : '') +
    // The per-import choice (plans/104 section 337, widened 2026-09-02): one page onto
    // the board, every page as an artboard, or every frame as a timed scene. Each
    // option is present only where the tool can honour it; a tool with neither
    // capability gets no radiogroup at all.
    (importSceneCapable || importArtboardCapable
      ? `<div class="fc-import-mode" role="radiogroup" aria-label="${t('Import as')}">` +
        `<label class="fc-import-mode-opt"><input type="radio" name="fc-imp-mode" value="board"${importMode === 'board' ? ' checked' : ''}>${t('Replace the board')}</label>` +
        (importArtboardCapable
          ? `<label class="fc-import-mode-opt"><input type="radio" name="fc-imp-mode" value="artboards"${importMode === 'artboards' ? ' checked' : ''}>${t('As artboards')}</label>`
          : '') +
        (importSceneCapable
          ? `<label class="fc-import-mode-opt"><input type="radio" name="fc-imp-mode" value="scenes"${importMode === 'scenes' ? ' checked' : ''}>${t('As timed scenes')}</label>`
          : '') +
        '</div>' +
        `<p class="fc-import-scenes-hint" data-import-hint>${escapeText(fc.helpers.importHint(importMode))}</p>`
      : '') +
    `<button type="button" class="btn btn--primary fc-import-choose">${t('Choose file…')}</button>` +
    // Components-as-templates: revealed once the chosen file turns out to
    // define components (countPenpotComponents peeks the zip), so a file
    // without a design system never shows a control that would do nothing.
    '<label class="fc-import-templates" hidden>' +
    '<input type="checkbox" class="field-check" checked><span></span></label>' +
    '<div class="fc-import-status" role="status" aria-live="polite"></div>';
  panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  mountEditorPanel(panel, anchor, stageEl);
  // Beside its trigger and kept above the phone layout's bottom bar, the size panel's
  // placement: a More menu at the foot of the screen used to open this below the screen.
  const ar = anchor.getBoundingClientRect();
  const sr = stageEl.getBoundingClientRect();
  const at = placePanelBeside(
    { right: ar.right - sr.left, top: ar.top - sr.top },
    { w: panel.offsetWidth, h: panel.offsetHeight },
    { w: sr.width },
    stageFoot(stageEl, sr)
  );
  placeEditorPanel(panel, stageEl, at);
  if (at.maxHeight != null) panel.style.maxHeight = `${at.maxHeight}px`;
  fc.popover = panel;

  const status = panel.querySelector<HTMLElement>('.fc-import-status')!;
  const chooseBtn = panel.querySelector<HTMLButtonElement>('.fc-import-choose')!;
  const tplRow = panel.querySelector<HTMLElement>('.fc-import-templates')!;
  const tplBox = tplRow.querySelector<HTMLInputElement>('input')!;
  const tplLabel = tplRow.querySelector<HTMLElement>('span')!;
  // Wire the board / artboards / scenes choice (present only where a mode is offered).
  const modeHint = panel.querySelector<HTMLElement>('[data-import-hint]');
  panel
    .querySelectorAll<HTMLInputElement>('.fc-import-mode input[name="fc-imp-mode"]')
    .forEach((r) => {
      r.addEventListener('change', () => {
        if (!r.checked) return;
        importMode =
          r.value === 'scenes' ? 'scenes' : r.value === 'artboards' ? 'artboards' : 'board';
        if (modeHint) modeHint.textContent = fc.helpers.importHint(importMode);
      });
    });
  const fileEl = document.createElement('input');
  fileEl.type = 'file';
  fileEl.accept =
    '.md,.markdown,text/markdown,.fig,.svg,.penpot,.zip,.psd,.psb,.ai,.pdf,.pptx,.idml,.indd,.af,.afdesign,.afphoto,.afpub,.aftemplate,.dxf,.xml,.fcpxml,.otio,.edl,.json,image/svg+xml,application/zip,application/pdf,application/illustrator,application/vnd.openxmlformats-officedocument.presentationml.presentation';
  fileEl.style.display = 'none';
  panel.appendChild(fileEl);
  chooseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    fileEl.click();
  });
  fileEl.addEventListener('change', async () => {
  const { importMap } = fc;
    const f = fileEl.files?.[0];
    fileEl.value = '';
    if (!f) return;
    status.classList.remove('is-ok', 'is-err');
    status.textContent = t('Importing…');
    // Re-hide the components offer for the NEW file. One handler serves every pick and
    // the panel survives a failed import (the auto-close is the last statement of the
    // try), so without this a Penpot file's "Also save 6 components as templates" row
    // stays on screen - checked - while a plain SVG is imported, offering something
    // that can never happen (componentCount is re-derived per file, and is 0).
    tplRow.hidden = true;
    tplLabel.textContent = '';
    tplBox.checked = true;
    chooseBtn.disabled = true;
    try {
      if (importArtboardCapable && /\.(md|markdown)$/i.test(f.name)) {
        const made = await fc.slideMasters.slidesFromMarkdown(await f.text());
        if (!made) throw new Error(t('This design system has no slide layouts, so a Markdown deck cannot be laid out.'));
        if (!made.slides) throw new Error(t('No slides were found in this file.'));
        status.classList.add('is-ok');
        status.textContent = [made.slides === 1 ? t('Added 1 slide.') : t('Added {n} slides.', { n: made.slides }), ...made.notes].join(' ');
        // The panel closes in a moment; what did not come across stays on the stage.
        if (made.notes.length) fc.stage.flash(made.notes.join(' '));
      } else if (importMode === 'scenes') {
        // The user chose "As timed scenes": frames become timed scenes (importAsScenes above).
        const n = await importAsScenes(fc, f, (m: string) => {
          status.textContent = m;
        });
        status.classList.add('is-ok');
        status.textContent = n === 1 ? t('Added 1 scene.') : t('Added {n} scenes.', { n });
      } else if (importMode === 'artboards') {
        // "As artboards": one frame per page, the parts editable (importAsArtboards above).
        let layoutNote = '';
        const n = await importAsArtboards(fc, f, (m: string) => {
          status.textContent = m;
        }, { onLayoutNote: (note: string) => { layoutNote = ` ${note}`; } });
        status.classList.add('is-ok');
        status.textContent = (n === 1 ? t('Added 1 artboard.') : t('Added {n} artboards.', { n })) + layoutNote;
      } else {
        const { parseDesignFile, countPenpotComponents, parseDesignTemplates, layoutFindingsNote } = await import(
          '../design-import.ts'
        );
        // A design system's component masters can also be saved as reusable
        // templates. The offer appears as soon as the chosen file turns out to
        // define components (a cheap peek at the zip's component records), and
        // the pass itself runs after the board import so the canvas is never
        // kept waiting on it. Needs the tool's identity to mint sessions with.
        const templateToolId = info?.id || '';
        let componentCount = 0;
        if (templateToolId) {
          componentCount = await countPenpotComponents(f);
          if (componentCount > 0) {
            tplLabel.textContent =
              componentCount === 1
                ? t('Also save 1 component as a template')
                : t('Also save {n} components as templates', { n: componentCount });
            tplRow.hidden = false;
          }
        }
        // interactive: a multi-page PDF/.ai asks which page (shared page-picker dialog)
        // instead of silently importing the first. `map` carries this tool's font
        // vocabulary + seed colours (importMap above) into the engine's box mapper.
        const res = await parseDesignFile(f, {
          host: host as any,
          log: (m: string) => {
            status.textContent = m;
          },
          interactive: true,
          preserveHierarchy: !!fc.opts.getDesignPages,
          map: importMap,
        });
        const boxes = (Array.isArray(res.boxes) ? res.boxes : []) as Box[];
        if (!boxes.length) throw new Error(t('Nothing importable was found in that file.'));
        if (res.sequenceValues && !fc.timeCfg) throw new Error(t('Open this timeline in Design to retain clip timing.'));
        fc.selection = new Set<string>();
        fc.select.commit(boxes, { layoutTracks: res.layoutTracks || [], ...(res.pages ? { pages: res.pages } : {}), ...(res.sequenceValues ? { projectFps: res.sequenceValues.projectFps } : {}) }, t('Import design'));
        fc.hierarchyScope = '';
        fc.hierarchy?.syncScopeCrumb?.();
        if (res.sequenceValues) {
          fc.timeline.openTimeline();
        }
        if (setCanvasSize && res.width > 0 && res.height > 0)
          setCanvasSize(res.width, res.height, 'px');
        status.classList.add('is-ok');
        // Penpot layouts that came in as fixed positions are counted after the result,
        // which the template pass below keeps as the start of each message.
        const layoutNote = layoutFindingsNote(res.layoutFindings);
        const imported =
          (boxes.length === 1
            ? t('Imported 1 object.')
            : t('Imported {n} objects.', { n: boxes.length })) + (layoutNote ? ` ${layoutNote}` : '');
        status.textContent = imported;
        const { showImportedFontNotice } = await import('../design-import-text.ts');
        await showImportedFontNotice(res.fontSubstitutions, fc.canvasEl);
        const { attachImportFidelity } = await import('./import-fidelity-bridge.ts');
        await attachImportFidelity(fc, {
          file: f,
          boxes: fc.select.getBoxes(),
          fontSubstitutions: res.fontSubstitutions,
          layoutFindings: res.layoutFindings,
          flattenedPreviewOnly: res.flattenedPreviewOnly,
        });
        if (componentCount > 0 && tplBox.checked) {
          // Never let the extra pass fail an import that already succeeded.
          try {
            status.textContent = `${imported} ${t('Saving templates…')}`;
            const { templates } = await parseDesignTemplates(f, {
              host: host as any,
              log: (m: string) => {
                status.textContent = `${imported} ${m}`;
              },
              // res.map carries the deck's own font families, already resolved
              // by the board import, so nothing is fetched or warned twice.
              map: res.map ?? importMap,
            });
            if (templates.length) {
              const { fileTemplatesAsSessions } = await import('../../lib/design-templates.ts');
              const filed = await fileTemplatesAsSessions(host as any, templates, {
                fileName: (f as File).name,
                toolId: templateToolId,
                toolVersion: info?.version,
                boxesField: input.id,
                format: info?.formats?.[0],
                warn: (m: string) => {
                  status.textContent = `${imported} ${m}`;
                },
              });
              status.textContent = `${imported} ${
                  filed.saved === 1
                    ? tRaw('Saved 1 template in “{folder}”.', { folder: filed.folderName })
                    : tRaw('Saved {n} templates in “{folder}”.', {
                        n: filed.saved,
                        folder: filed.folderName,
                      })
                }`;
            } else {
              status.textContent = `${imported} ${t('No components could be saved as templates.')}`;
            }
          } catch (_e) {
            status.textContent = `${imported} ${t('The components couldn’t be saved as templates.')}`;
          }
        }
      }
      setTimeout(() => {
        if (fc.popover === panel) fc.toolbox.closePopover();
      }, 1400);
    } catch (err) {
      status.classList.add('is-err');
      status.textContent = ((err as any) && (err as any).message) || t('Import failed.');
    } finally {
      chooseBtn.disabled = false;
    }
  });
}
// Right-click context menu at the cursor (desktop): a consolidated list of the
// arrange / align / group / clip / edit actions.
function groupMenuItems(fc: FcCtx, at: {x:number;y:number}, multi: boolean): PopItem[] {
  return [
    { sep: true },
    { label: t('Group'), icon: icon(SVG.group), run: () => fc.objects.groupSelection(), disabled: !multi },
    {
      label: t('Ungroup'),
      icon: icon(SVG.ungroup),
      run: () => fc.objects.ungroupSelection(),
      disabled: !fc.objects.canUngroup(),
    },
    ...(fc.cfg.pathField ? [{label:t('Unpack SVG layers'),icon:icon(SVG.ungroup),run:()=>void fc.objects.unpackSvgPaths(at),disabled:!fc.objects.canUnpackSvgPaths()}] : []),
    {
      label: t('Clip to bottom shape'),
      icon: icon(SVG.clip),
      run: () => fc.objects.clipSelection(),
      disabled: !multi,
    },
    {
      label: t('Release clip'),
      icon: icon(SVG.unclip),
      run: () => fc.objects.releaseClip(),
      disabled: !fc.objects.selHasClip(),
    },
  ];
}
export function openContextMenu(fc: FcCtx, clientX: number, clientY: number): void {
  const { canFlip, cfg, frameCfg, host, stageEl, styleFields, timeCfg, vectorCfg, viewEl } = fc;
  fc.toolbox.closePopover();
  const has = fc.selection.size > 0;
  const multi = fc.selection.size >= 2;
  const menuBoxes = fc.select.getBoxes();
  const menuNat = fc.stage.clientToNative(clientX, clientY);
  const stackItems = selectLayerMenuItems(fc, menuBoxes, menuNat);
  const lockItems = lockMenuItems(fc, menuBoxes, menuNat);
  // Outline text is the primary action on a selected text box, so it sits high in
  // the menu (right under Delete) rather than buried at the end of the vector-ops
  // section - where, for a text selection, every other entry is disabled and the
  // whole menu can run past the bottom of the screen. Shown only when there's an
  // outlinable text box in the selection AND the tool can store the result
  // (vectorCfg = pathField declared) AND host.text is present.
  const canOutlineText = Boolean(vectorCfg && cfg.textField && (host as unknown as HostV1).text);
  const outlinableCount = canOutlineText ? fc.ops.countSelected(fc.objects.isOutlinableTextBox) : 0;
  // SLIDE actions for a selected frame (Frame state / Speaker notes / Stack),
  // collected here and spliced in right under Delete - the Outline-text
  // precedent: a frame IS a slide, so its slide verbs are the primary actions,
  // not row 23 of a menu that scrolls (Andy, 2026-09-02, after finding the
  // stack item below the fold).
  const slideItems: PopItem[] = [];
  const items: PopItem[] = [
    ...(stackItems.length || lockItems.length ? [...stackItems, ...lockItems, { sep: true } as PopItem] : []),
    ...(fc.rules && menuBoxes.some(b => fc.selection.has(String(b.id)) && (b.kind === 'text' || b.kind === 'image' || b.text || b.image)) ? [{
      label: t('Use as input'), icon: icon(SVG.exportUp), run: () => fc.rules?.expose(),
    }] : []),
    {
      label: t('Duplicate'),
      icon: icon(SVG.dup),
      run: () => fc.ops.duplicateSelection(),
      disabled: !has,
    },
    {
      label: t('Cut'),
      icon: icon(SVG.scissors),
      run: () => fc.modes.cutSelection(),
      disabled: !has,
    },
    {
      label: t('Copy style'),
      icon: icon(SVG.dup),
      run: () => fc.modes.copySelectionStyle(),
      disabled: !has || !styleFields.length,
    },
    {
      label: t('Paste style'),
      icon: icon(SVG.pencil),
      run: () => fc.modes.pasteSelectionStyle(),
      disabled: !has || !fc.styleClipboard,
    },
    {
      label: t('Delete'),
      icon: icon(SVG.trash),
      run: () => fc.ops.deleteSelection(),
      disabled: !has,
      danger: true,
    },
    { sep: true },
    ...(isCoarsePointer() && has
      ? [{ label: fc.multiTapMode ? t('Done selecting') : t('Select multiple'), icon: icon(SVG.add), run: () => { fc.multiTapMode = !fc.multiTapMode; fc.ctxSelKey = ''; fc.chromeSync.renderChrome(); } } as PopItem]
      : []),
    ...(fc.storyText?.available() && fc.selection.size === 1 && fc.select.getBoxes().some(box => box[cfg.idField] === [...fc.selection][0] && box[cfg.textField] && !box[fc.cv.textStoryField!])
      ? [{ label: t('Upgrade text'), icon: icon(SVG.pencil), run: () => { void fc.storyText.upgrade([...fc.selection][0]!); } }]
      : []),
    ...(fc.storyText?.available() && fc.selection.size===1 && fc.select.getBoxes().some(box=>box[cfg.idField]===[...fc.selection][0] && box[fc.cv.textStoryField!]) ? [
      ...(fc.storyPath.frame([...fc.selection][0]!)?.path?[{label:t('Path options'),keepOpen:true,run:()=>fc.storyPathUi.open(fc.stage.liveBoxEl([...fc.selection][0]!)??stageEl,[...fc.selection][0]!)}]:[]),
      {label:t('Adjust type'),keepOpen:true,run:()=>{void fc.storyType.open(fc.stage.liveBoxEl([...fc.selection][0]!)??stageEl,[...fc.selection][0]!);}},
      {label:t('Scale text and frame'),keepOpen:true,run:()=>{void fc.storyType.open(fc.stage.liveBoxEl([...fc.selection][0]!)??stageEl,[...fc.selection][0]!,undefined,true);}},
      {label:t('Continue text'),keepOpen:true,run:()=>fc.storyFlowUi.open(fc.stage.liveBoxEl([...fc.selection][0]!) ?? stageEl,[...fc.selection][0]!)},
      {label:t('Frame options'),keepOpen:true,run:()=>fc.storyFlowUi.open(fc.stage.liveBoxEl([...fc.selection][0]!) ?? stageEl,[...fc.selection][0]!,true)},
    ] : []),
    ...(fc.selection.size===1&&fc.storyWrap.eligible([...fc.selection][0]!)?[{label:t('Text wrap'),keepOpen:true,run:()=>fc.storyWrap.open(fc.stage.liveBoxEl([...fc.selection][0]!)??stageEl,[...fc.selection][0]!)}]:[]),
    ...(fc.storyText.available()&&fc.storyPath.selection()?[{label:t('Attach text to path'),keepOpen:true,run:()=>fc.storyPathUi.open(fc.stage.liveBoxEl([...fc.selection][0]!)??stageEl,undefined,true)}]:[]),
    ...(outlinableCount
      ? [
          {
            label: t('Convert to paths'),
            keepOpen: true,
            icon: icon(SVG.outlineText),
            run: () => void fc.objects.outlineTextOnSelection(),
          },
          { sep: true } as PopItem,
        ]
      : []),
    // Flip (mirror) - primary direct-manipulation actions on the selection, so they sit
    // high in the menu. Present only for a tool that declares the flip sub-fields
    // (`canFlip`), disabled with nothing selected like every action above.
    ...(canFlip
      ? [
          {
            label: t('Flip horizontal'),
            icon: icon(SVG.flipH),
            run: () => fc.objects.applyFlip('h'),
            disabled: !has,
          } as PopItem,
          {
            label: t('Flip vertical'),
            icon: icon(SVG.flipV),
            run: () => fc.objects.applyFlip('v'),
            disabled: !has,
          } as PopItem,
          { sep: true } as PopItem,
        ]
      : []),
    // Stacking order - icons only, 2×2: columns are magnitude (one step │ all the
    // way), rows are direction (up = forward/front, down = backward/back).
    {
      grid: [
        {
          label: t('Bring forward'),
          icon: icon(SVG.forward),
          run: () => fc.objects.applyZ('forward'),
          disabled: !has,
        },
        {
          label: t('Bring to front'),
          icon: icon(SVG.front),
          run: () => fc.objects.applyZ('front'),
          disabled: !has,
        },
        {
          label: t('Send backward'),
          icon: icon(SVG.backward),
          run: () => fc.objects.applyZ('backward'),
          disabled: !has,
        },
        {
          label: t('Send to back'),
          icon: icon(SVG.back),
          run: () => fc.objects.applyZ('back'),
          disabled: !has,
        },
      ],
      cols: 2,
    },
    { sep: true },
    // Align - icons only, 3 across × 2 rows (L/C/R then T/M/B).
    {
      grid: [
        {
          label: t('Align left'),
          icon: icon(SVG.alignL),
          run: () => fc.objects.applyAlign('left'),
          disabled: !has,
        },
        {
          label: t('Align centre'),
          icon: icon(SVG.alignC),
          run: () => fc.objects.applyAlign('hcentre'),
          disabled: !has,
        },
        {
          label: t('Align right'),
          icon: icon(SVG.alignR),
          run: () => fc.objects.applyAlign('right'),
          disabled: !has,
        },
        {
          label: t('Align top'),
          icon: icon(SVG.alignT),
          run: () => fc.objects.applyAlign('top'),
          disabled: !has,
        },
        {
          label: t('Align middle'),
          icon: icon(SVG.alignM),
          run: () => fc.objects.applyAlign('vcentre'),
          disabled: !has,
        },
        {
          label: t('Align bottom'),
          icon: icon(SVG.alignB),
          run: () => fc.objects.applyAlign('bottom'),
          disabled: !has,
        },
      ],
      cols: 3,
    },
    // Distribute - icons only, one row of 2 (needs 3+ boxes).
    {
      grid: [
        {
          label: t('Distribute horizontally'),
          icon: icon(SVG.distH),
          run: () => fc.objects.applyDistribute('h'),
          disabled: fc.selection.size < 3,
        },
        {
          label: t('Distribute vertically'),
          icon: icon(SVG.distV),
          run: () => fc.objects.applyDistribute('v'),
          disabled: fc.selection.size < 3,
        },
      ],
      cols: 2,
    },
    ...groupMenuItems(fc, {x:clientX,y:clientY}, multi),
  ];
  // ── timeline ───────────────────────────────────────────────────────────────
  // Right-click parity with the panel's own timing toggle. Present for any
  // time-capable tool - `timeCfg` is null on Carousel Maker, Org Chart and Record, so
  // their menu is byte-for-byte what it was. It deliberately does NOT also require a
  // MOUNTED panel: a Design composition that has never opened its timeline is
  // exactly the user who needs to discover this, and a menu whose height changes
  // between two right-clicks on the same object is the thing the section above avoids.
  // So the panel is loaded on demand and the writer runs once it exists.
  // The two writers live in timeline-panel.ts (promote composes moveOverlay +
  // setDuration in ONE commit; demote clears to '' and repacks a seq row) and are
  // called, never reimplemented. Timing is per-box, so the items act on a single
  // selection and disable rather than hide, like Ungroup above.
  if (timeCfg) {
    const rows = fc.select.getBoxes();
    const i = fc.selection.size === 1 ? rows.findIndex((b, n) => fc.selection.has(fc.select.idOf(b, n))) : -1;
    const one = i >= 0 ? rows[i]! : null;
    const oneId = one ? fc.select.idOf(one, i) : '';
    const timed = !!one && fc.timeline.isTimedBox(one);
    // Open (loading the chunk if this is the first time), THEN write - `ensureTimeline`
    // resolves only once `timelinePanel` is assigned, and bails silently if the module
    // failed to load, so a broken chunk means no write rather than a half-written box.
    const withPanel = (fn: (p: NonNullable<typeof fc.timelinePanel>) => void) => () => {
      void fc.timeline.ensureTimeline(true).then(() => {
        if (fc.timelinePanel) fn(fc.timelinePanel);
      });
    };
    items.push({ sep: true });
    items.push({
      label: t('Add to the timeline'),
      icon: icon(SVG.timeline),
      run: withPanel((p) => p.promote(oneId)),
      disabled: !one || timed,
    });
    items.push({
      label: t('Make always on'),
      icon: icon(SVG.boxKind),
      run: withPanel((p) => p.demote(oneId)),
      disabled: !timed,
    });
  }
  // ── presentation (plan 112) ─────────────────────────────────────────────────
  // Per-box authoring for present mode, on a frame-capable tool: the audio opt-in and
  // the build (reveal) step. Shown ONLY for a single selected non-frame box, so a
  // multi-select, a frame, or a non-frame tool leaves the menu byte-for-byte unchanged.
  if (frameCfg && fc.selection.size === 1) {
    const rows = fc.select.getBoxes();
    const si = fc.select.selIndices(rows);
    const one = si.length === 1 ? rows[si[0]!]! : null;
    const isFrame = !!one && String(one[cfg.kindField]) === frameCfg.frameKind;
    if (one && !isFrame) {
      const img = one.image as { url?: string; type?: string } | undefined;
      const hasImage = !!img?.url;
      const isVid =
        img?.type === 'video' || /\.(mp4|m4v|mov|webm)($|\?|#)/i.test(String(img?.url ?? ''));
      const curBuild = Number(one.build);
      const frameBoxesNow = rows.filter((b) => String(b[cfg.kindField]) === frameCfg.frameKind);
      const bgFrameId = String(one.frame ?? '') || resolveFrame(one, frameBoxesNow);
      const setField = (field: string, value: InputValue): void => {
        const bs = fc.select.getBoxes();
        const idx = new Set(fc.select.selIndices(bs));
        fc.select.commit(bs.map((b, i) => (idx.has(i) ? { ...b, [field]: value } : b)));
      };
      items.push({ sep: true });
      // Set as background: fill the box's frame, cover-fit, adopt membership, and send it
      // behind its siblings - the one-click cover image/video backdrop (plan section 8). Any
      // image/video box that resolves to a frame; disabled otherwise so the row is stable.
      items.push({
        label: t('Set as slide background'),
        icon: icon(SVG.image),
        disabled: !(hasImage && bgFrameId),
        run: () => {
          const bs = fc.select.getBoxes();
          const idx = fc.select.selIndices(bs);
          const fbs = bs.filter((b) => String(b[cfg.kindField]) === frameCfg.frameKind);
          const fid = String(bs[idx[0]!]?.frame ?? '') || resolveFrame(bs[idx[0]!], fbs);
          const fb = bs.find((b) => String(b.id ?? '') === fid);
          if (!fb || idx.length !== 1) return;
          const filled = bs.map((b, i) =>
            i === idx[0]
              ? { ...b, x: fb.x, y: fb.y, w: fb.w, h: fb.h, fit: 'cover', frame: fid }
              : b
          );
          fc.select.commit(reorderZ(filled, idx, 'back'));
        },
      });
      items.push({
        label: t('Play sound when presenting'),
        icon: icon(SVG.video),
        on: one.presentAudio === true,
        disabled: !isVid,
        run: () => setField('presentAudio', one.presentAudio !== true),
      });
      // Reveal step (build): "Always visible" + steps 1–3 as radios (equal numbers
      // reveal together; a box hidden until its step is advanced to in present mode).
      items.push({
        label: t('Always visible'),
        icon: icon(SVG.present),
        on: !(curBuild >= 1),
        run: () => setField('build', ''),
      });
      for (const n of [1, 2, 3]) {
        items.push({
          label: `${t('Reveal at step')} ${n}`,
          on: curBuild === n,
          run: () => setField('build', n),
        });
      }
      // Morph match (plan 112 M5's last gap): the explicit pairing tag the morph
      // transition prefers over its implicit text/image matching.
      items.push({
        label: t('Morph match…'),
        icon: icon(SVG.present),
        run: () => fc.fieldPanels.openMorphMatchPanel(viewEl, si[0]!),
      });
    } else if (one && isFrame) {
      // A selected FRAME: set its present-mode `state` tokens (per-slide theming) and
      // its speaker `notes` (shown only in the speaker view, never on the slide).
      // These go into slideItems, which the tail splices in under Delete.
      slideItems.push({
        label: t('Frame state (present)…'),
        icon: icon(SVG.present),
        run: () => fc.fieldPanels.openFrameStatePanel(viewEl, si[0]!),
      });
      slideItems.push({
        label: t('Speaker notes…'),
        icon: icon(SVG.notes),
        run: () => fc.fieldPanels.openSpeakerNotesPanel(viewEl, si[0]!),
      });
      // Slide masters (plan 274 section 3.4): a frame seeded from a slide master can be
      // re-laid into a different archetype, or put back the way the master states it,
      // both keeping what the placeholders hold. A frame nobody seeded gets neither row.
      if (fc.slideMasters.frameIsSeeded(String(one[cfg.idField] ?? ''))) {
        const frameId = String(one[cfg.idField] ?? '');
        const copy = slideMasterMenuCopy();
        slideItems.push({
          key: APPLY_ARCHETYPE_KEY,
          label: copy.applyLayout,
          icon: icon(SVG.templates),
          run: () =>
            fc.slideMasters.openArchetypePanel(
              menuRow(fc, APPLY_ARCHETYPE_KEY) ?? viewEl,
              'apply',
              frameId
            ),
        });
        slideItems.push({
          label: copy.resetSlide,
          icon: icon(SVG.undo),
          run: () => fc.slideMasters.resetSlide(frameId),
        });
      }
      // Sub-slide stacks (plan 112 M5): structure disposes. Stacking writes the
      // previous COLUMN HEAD's id into stackOf; unstacking clears it. Present
      // order is the hook's own (order asc, x asc), so "previous" here is
      // exactly the slide to this one's left in the deck.
      {
        const bs2 = fc.select.getBoxes();
        const fbs = bs2
          .map((b, i2) => ({ b, i2 }))
          .filter((e) => String(e.b[cfg.kindField]) === frameCfg?.frameKind)
          .sort(
            (p, q) =>
              (Number(p.b.order) || 0) - (Number(q.b.order) || 0) ||
              (Number(p.b.x) || 0) - (Number(q.b.x) || 0)
          );
        const at = fbs.findIndex((e) => e.i2 === si[0]);
        const stacked = String(bs2[si[0]!]?.stackOf ?? '') !== '';
        const prevHead =
          at > 0
            ? fbs
                .slice(0, at)
                .reverse()
                .find((e) => String(e.b.stackOf ?? '') === '')
            : undefined;
        if (stacked) {
          slideItems.push({
            label: t('Unstack this slide'),
            icon: icon(SVG.present),
            run: () => fc.fieldPanels.setField('stackOf', ''),
          });
        } else if (prevHead) {
          const headId = String(prevHead.b.id ?? '');
          if (headId) {
            slideItems.push({
              label: t('Stack under the previous slide'),
              icon: icon(SVG.present),
              run: () => fc.fieldPanels.setField('stackOf', headId),
            });
          }
        }
      }
    }
    // Per-box CSS class names (plan 112 M4) - the companion to doc-level Custom CSS,
    // for ANY single box, frame included: a rule can then say `.callout { … }` instead
    // of addressing a machine-minted id. Not a present-only field (the class rides the
    // canvas and every export), so it sits at the end of the section rather than inside
    // either branch.
    if (one) {
      items.push({
        label: t('CSS class…'),
        icon: icon(SVG.code),
        run: () => fc.fieldPanels.openBoxClassPanel(viewEl, si[0]!),
      });
    }
  }
  // Slide masters (plan 274 section 3.4): a new slide seeded from one of the design
  // system's archetypes, on every frame-capable canvas whatever is selected. The words
  // are slide-masters.ts's own, so the module that does the thing names it. A design
  // system with no master leaves the row disabled and silent: `slideMasterMenuCopy`
  // holds the one sentence it would say, and `PopAction` has nowhere to put it.
  if (frameCfg) {
    const hasMaster = fc.slideMasters.masterStatus() !== 'none';
    items.push({ sep: true });
    items.push({
      key: NEW_SLIDE_KEY,
      label: slideMasterMenuCopy().newSlide,
      icon: icon(SVG.pages),
      run: () => fc.slideMasters.openArchetypePanel(menuRow(fc, NEW_SLIDE_KEY) ?? viewEl, 'new'),
      disabled: !hasMaster,
    });
  }
  // ── vector operations ──────────────────────────────────────────────────────
  // Present only for tools whose manifest declares `canvas.pathField` (there is
  // nowhere to store a result otherwise); WITHIN the section every entry disables
  // rather than hides, like Ungroup / Release clip above, so the menu keeps the same
  // height between right-clicks.
  if (vectorCfg) {
    const regions = fc.ops.countSelected((b) => boxOutlineKind(b, vectorCfg) !== 'none');
    const paths = fc.ops.countSelected((b) => boxOutlineKind(b, vectorCfg) === 'path');
    // A boolean needs two operands that actually bound a region - two text boxes are
    // two selected boxes and no shapes at all.
    const boolItem = (op: BooleanOpName, label: string, ic: string): PopGridItem => ({
      label,
      icon: icon(ic),
      disabled: regions < 2,
      run: () =>
        fc.ops.runVectorOp((ops, id, operations) => booleanBoxes(ops, op, { cfg: vectorCfg, id, operations }), {
          skipNote: true,
          empty: fc.ops.boolEmptyMessage(op),
        }),
    });
    items.push({ sep: true });
    items.push({
      cols: 4,
      grid: [
        boolItem('union', t('Union - merge into one shape'), SVG.boolUnion),
        // Operand order is vector-ops' documented convention and Illustrator's/Figma's:
        // the BOTTOMMOST selected shape is the base and everything above is taken away.
        boolItem(
          'difference',
          t('Subtract - remove the shapes above from the bottom one'),
          SVG.boolSubtract
        ),
        boolItem('intersect', t('Intersect - keep only where they overlap'), SVG.boolIntersect),
        boolItem('xor', t('Exclude - keep everything but the overlap'), SVG.boolExclude),
      ],
    });
    items.push({
      label: t('Outline stroke…'),
      icon: icon(SVG.outlineStroke),
      disabled: !regions,
      run: () => fc.ops.askOutlineStroke(),
    });
    items.push({
      label: t('Offset path…'),
      icon: icon(SVG.offsetPath),
      disabled: !regions,
      run: () => fc.ops.askOffsetPath(),
    });
    items.push({
      label: t('Simplify'),
      icon: icon(SVG.simplify),
      disabled: !paths,
      run: () =>
        fc.ops.runVectorOp((ops, id) => { const { SIMPLIFY_TOL } = fc; return simplifyBoxes(ops, SIMPLIFY_TOL, { cfg: vectorCfg, id }); }, {
          each: true,
        }),
    });
    // NOTE: "Outline text" lives near the TOP of this menu (just under Delete), not
    // here - see the canOutlineText block at the head of openContextMenu. It is the
    // gateway INTO vector editing for a text box, so it must not sit below a wall of
    // path-only ops that are all disabled while text is selected.
  }
  // ── remove background ──────────────────────────────────────────────────────
  // Present for any tool with an image field (somewhere to store the cutout)
  // once the on-device matte capability has a STAGED model - otherwise absent,
  // like the timeline/vector sections. Acts on ONE selected image box and, like
  // Ungroup / the vector ops, disables rather than hides so the menu keeps a
  // constant height between right-clicks.
  const matteApi = (host as unknown as HostV1).matte;
  if (cfg.imageField && matteApi?.isAvailable() === true && matteApi.models().length > 0) {
    const rows = fc.select.getBoxes();
    const idxs = fc.select.selIndices(rows);
    const one = idxs.length === 1 ? rows[idxs[0]!]! : null;
    const img = one
      ? (one[cfg.imageField] as { id?: string; url?: string } | undefined)
      : undefined;
    items.push({ sep: true });
    items.push({
      label: t('Remove background'),
      icon: icon(SVG.scissors),
      run: () => void fc.objects.removeBackgroundOnSelection(),
      disabled: !(img?.id || img?.url),
    });
  }
  // ── trace image ──────────────────────────────────────────────────────────────
  // Needs a vector-capable tool (somewhere to put the paths) and an image field.
  // Disables rather than hides, like Remove background above.
  if (cfg.imageField && fc.vectorCfg) {
    items.push({
      label: t('Trace image…'),
      icon: icon(SVG.simplify),
      run: () => fc.traceImage.askTraceImage(),
      disabled: !fc.traceImage.canTraceImage(),
    });
  }
  // ── lift layers (plans/104 section 7) ─────────────────────────────────────────────
  // Present for any tool with an image field (somewhere to put the derived
  // documents) - absent entirely otherwise, like the timeline/vector/matte
  // sections. WITHIN the section it disables rather than hides, so the menu keeps
  // the same height between right-clicks: the entry is what tells someone the
  // action exists at all, and an entry that appears only once you have already
  // selected the right kind of box teaches nobody anything.
  if (fc.dialogs.canLift()) {
    items.push({ sep: true });
    items.push({
      label: t('Lift layers'),
      icon: icon(SVG.liftLayers),
      run: () => fc.dialogs.askLiftLayers(),
      disabled: fc.dialogs.liftTargetIndex(fc.select.getBoxes()) < 0,
    });
  }
  // ── choreograph (plans/104 P4) ────────────────────────────────────────────────────
  // Lift's own section, and its posture verbatim: present for any tool that can hold
  // keyframes at all, absent otherwise, and WITHIN the section disabled rather than
  // hidden so the menu keeps a constant height. The separator is Lift's when Lift is
  // here; a keyframe-capable tool with no image field opens the section itself.
  if (fc.dialogs.canChoreograph()) {
    if (!fc.dialogs.canLift()) items.push({ sep: true });
    items.push({
      label: t('Choreograph…'),
      icon: icon(SVG.choreo),
      run: () => fc.dialogs.askChoreograph(),
      disabled: !fc.dialogs.canChoreographNow(),
    });
  }
  fc.lastMenuAt = { x: clientX, y: clientY };
  // The slide splice: index 3 is the slot right after Duplicate, Delete and
  // their separator - the same slot Outline text takes for a text selection
  // (a frame selection never has one, so the two can't collide).
  if (slideItems.length) {
    const deleteIdx = items.findIndex((item) => 'danger' in item && item.danger);
    const spliceAt = deleteIdx >= 0 ? deleteIdx + 2 : 3;
    items.splice(spliceAt, 0, ...slideItems, { sep: true });
  }
  fc.popover = document.createElement('div');
  fc.popover.className = 'fc-popover fc-context-menu';
  // The rows carry `role="menuitem"`, so the container has to say `menu` - an orphan
  // menuitem tells a screen reader less than a plain button would.
  fc.popover.setAttribute('role', 'menu');
  fc.toolbox.fillPopover(fc.popover, flattenCoarseGrids(items));
  fc.popover.addEventListener('pointerdown', (e) => e.stopPropagation());
  fc.popover.addEventListener('keydown', fc.menus.onPopoverKey);
  mountEditorPanel(fc.popover, null, stageEl);
  placeAtPoint(fc.popover, stageEl, clientX, clientY);
}
// Open the menu at a point, selecting whatever is under it first (a right-click on an
// unselected box acts on THAT box, not on the stale selection). Shared by the desktop
// `contextmenu` event and the touch two-finger tap below, so both behave identically.
export function contextMenuAt(fc: FcCtx, clientX: number, clientY: number, soloBox: boolean): void {
  if (fc.editing) fc.textEdit.commitTextEdit();
  // While node editing, right-click is a NODE menu (align/distribute/continuity/delete),
  // not the object menu - and it must not re-select boxes underneath.
  if (fc.penEdit) {
    fc.penTool.openPenNodeMenu(clientX, clientY);
    return;
  }
  const nat = fc.stage.clientToNative(clientX, clientY);
  const boxes = fc.select.getBoxes();
  const hit = fc.select.selectHit(boxes, nat.x, nat.y); // artboard-aware: child over frame; frame on empty area
  // Plan 179 C4, both halves. An UNSELECTED box is SELECTED - `new Set`, replacing what
  // was there, never adding to it: a menu that acts on "this and whatever was selected
  // before" is a menu whose verbs are aimed at something the user cannot see. A box that
  // IS in the selection leaves the selection exactly as it stands, so right-clicking one
  // member of a group of five still means all five.
  if (hit >= 0 && !fc.selection.has(fc.select.idOf(boxes[hit], hit))) {
    fc.selection = new Set(fc.select.selectionForHit(boxes, hit, soloBox));
    fc.ctxSelKey = null; // the object bar re-gates for the new kind
    fc.chromeSync.renderChrome();
  }
  openContextMenu(fc, clientX, clientY);
}
export function onContextMenu(fc: FcCtx, e: MouseEvent): void {
  e.preventDefault();
  contextMenuAt(fc, e.clientX, e.clientY, e.altKey);
}
export function openAddMenu(fc: FcCtx, anchor: HTMLElement): void {
  const { ADD_KIND_ICON, addKinds } = fc;
  // The compact layout hides the tool rail, so the rail's drawing tools are offered here.
  // A menu row is one word and the rail's own glyph. The rail's tooltip also lists a
  // shortcut and a hold gesture, and neither exists on a phone.
  const drawingItems: PopItem[] = fc.stageEl.dataset.designLayout === 'compact' && fc.cv.pathField ? [
    { sep: true },
    { label: t('Line'), icon: icon(SVG.line), key: 'line', run: () => fc.modes.setMode('line') },
    { label: t('Pen'), icon: icon(SVG.pen), key: 'pen', run: () => fc.modes.setMode('pen') },
    { label: t('Pencil'), icon: icon(SVG.freehand), key: 'pencil', run: () => fc.modes.setMode('pencil') },
  ] : [];
  spawnPopover(fc, 
    anchor,
    [...addKinds.filter(k => !fc.timeCfg || k.id !== 'camera').flatMap((k) => [{
      label: k.label ? t(k.label) : k.id,
      icon: icon(ADD_KIND_ICON[k.id] || SVG.add),
      run: () => fc.modes.setMode('create', { kind: k }),
    }, ...(k.id === 'text' && fc.storyText?.available() ? [{
      label: t('Text frame'), icon: icon(ADD_KIND_ICON.text || SVG.add),
      run: () => fc.modes.setMode('create', { kind: { ...k, id: 'text-frame', label: t('Text frame'), seed: { ...k.seed, [fc.cv.textFrameField!]: 'fixed' } } }),
    },{label:t('Text on a circle'),icon:icon(ADD_KIND_ICON.text || SVG.add),run:()=>fc.storyPath.circle()},
      {label:t('Text on a path'),keepOpen:true,icon:icon(ADD_KIND_ICON.text || SVG.add),run:()=>fc.storyPathUi.open(anchor)}] : [])]), ...(fc.storyText.available() && fc.storyText.read().document.stories.some(story=>!story.frameIds.length) ? [{label:t('Place text'),keepOpen:true,icon:icon(SVG.add),run:()=>fc.storyRecovery.unplaced(anchor)}] : []), ...drawingItems]
  );
  attachRequiredLineAddItem({
    popover: fc.popover,
    anchor,
    host: fc.host as Pick<HostV1, 'tokens'>,
    communication: (fc.runtime as { communication?: string } | undefined)?.communication,
    iconHtml: icon(ADD_KIND_ICON.text || SVG.add),
    getBoxes: () => fc.select.getBoxes(),
    getSelection: () => fc.selection,
    frameFields: () => fc.select.frameFields(),
    getDocumentUnit: () => String(fc.runtime?.getModel().find(i => i.id === 'documentUnit')?.value ?? 'px'),
    commitBox: (box) => {
      const next = [...fc.select.getBoxes(), box];
      fc.select.commit(next, {}, t('Insert required line'));
      fc.selection.clear();
      fc.selection.add(String(box.id));
      fc.select.notifySelection();
    },
    spawnSubmenu: (subAnchor, items) => spawnPopover(fc, subAnchor, items),
    closePopover: () => fc.toolbox.closePopover(),
  });
}
export function openArrangeMenu(fc: FcCtx): void {
  const has = fc.selection.size > 0;
  const multi = fc.selection.size >= 2;
  const canDist = fc.selection.size >= 3;
  spawnPopover(fc, fc.arrangeBtn!, [
    // Align - a compact 3×2 icon grid (left/centre/right · top/middle/bottom).
    {
      cols: 3,
      grid: [
        { label: t('Align left'), icon: icon(SVG.alignL), run: () => fc.objects.applyAlign('left') },
        { label: t('Align centre'), icon: icon(SVG.alignC), run: () => fc.objects.applyAlign('hcentre') },
        { label: t('Align right'), icon: icon(SVG.alignR), run: () => fc.objects.applyAlign('right') },
        { label: t('Align top'), icon: icon(SVG.alignT), run: () => fc.objects.applyAlign('top') },
        { label: t('Align middle'), icon: icon(SVG.alignM), run: () => fc.objects.applyAlign('vcentre') },
        { label: t('Align bottom'), icon: icon(SVG.alignB), run: () => fc.objects.applyAlign('bottom') },
      ],
    },
    // Distribute - needs 3+ selected, so disabled otherwise.
    {
      cols: 2,
      grid: [
        {
          label: t('Distribute horizontally'),
          icon: icon(SVG.distH),
          run: () => fc.objects.applyDistribute('h'),
          disabled: !canDist,
        },
        {
          label: t('Distribute vertically'),
          icon: icon(SVG.distV),
          run: () => fc.objects.applyDistribute('v'),
          disabled: !canDist,
        },
      ],
    },
    { sep: true },
    { label: t('Bring to front'), icon: icon(SVG.front), run: () => has && fc.objects.applyZ('front') },
    { label: t('Bring forward'), icon: icon(SVG.forward), run: () => has && fc.objects.applyZ('forward') },
    { label: t('Send backward'), icon: icon(SVG.backward), run: () => has && fc.objects.applyZ('backward') },
    { label: t('Send to back'), icon: icon(SVG.back), run: () => has && fc.objects.applyZ('back') },
    { sep: true },
    { label: t('Group'), icon: icon(SVG.group), run: () => multi && fc.objects.groupSelection() },
    { label: t('Ungroup'), icon: icon(SVG.ungroup), run: () => fc.objects.ungroupSelection() },
    { sep: true },
    {
      label: t('Clip to bottom shape'),
      icon: icon(SVG.clip),
      run: () => multi && fc.objects.clipSelection(),
    },
    { label: t('Release clip'), icon: icon(SVG.unclip), run: () => fc.objects.releaseClip() },
  ]);
}
export function menusOps(fc: FcCtx) {
  return {
    spawnPopover: bindOp(fc, spawnPopover),
    popoverItems: bindOp(fc, popoverItems),
    onPopoverKey: bindOp(fc, onPopoverKey),
    importAsScenes: bindOp(fc, importAsScenes),
    importAsArtboards: bindOp(fc, importAsArtboards),
    openImportPanel: bindOp(fc, openImportPanel),
    openContextMenu: bindOp(fc, openContextMenu),
    contextMenuAt: bindOp(fc, contextMenuAt),
    onContextMenu: bindOp(fc, onContextMenu),
    openAddMenu: bindOp(fc, openAddMenu),
    openArrangeMenu: bindOp(fc, openArrangeMenu),
  };
}

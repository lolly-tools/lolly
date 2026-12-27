// SPDX-License-Identifier: MPL-2.0
/** Chat edits on a Design document: the layers of the open artboard, described and written as one commit. */
import type { ChatAction, ChatAsset, ChatDesign, ChatLayer } from '../../../../../engine/src/chat-edits.ts';
import { parseColor, colorToHexString } from '../../../../../engine/src/css-color.ts';
import { designHierarchyIndex, designHierarchyPageBoxes } from '../../../../../engine/src/design-hierarchy.ts';
import { collectDocumentConstraints, validateConstraints } from '../../../../../engine/src/what-stays.ts';
import { t, tRaw } from '../../i18n.ts';
import type { ChatEditSurface, UndoEdit } from '../../lib/chat-edits/surface.ts';
import { designColorValue, designInputColorValue } from '../../lib/design-color.ts';
import { managedRulesFromRuntime, parseDesignBoxes } from '../../lib/what-stays-gate.ts';
import { layerDefaultName, layerTextLabel } from '../design-navigator.ts';
import type { DesignCanvasPorts } from '../design-ports.ts';
import type { Box } from '../free-canvas-math.ts';
import { brandColours, captureTool, colourValue, lockedPiece, stillAllowed, undoOf, type BrandColour } from './chat-edits.ts';
import type { ToolViewCtx } from './context.ts';
import { effectiveLockedIds } from './contextual-actions-mount.ts';

/** The page's own colour, when the document has no artboard. */
const GROUND = '@background';
const NAME_MAX = 28;
/** A headline is this much larger than every other text. */
const HEADLINE = 1.2;

const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const on = (v: unknown): boolean => v === true || v === 'true' || v === 1;

/** `var(--token, #112233)`, a hex or a stored link, as `#rrggbb`. */
function hexOf(v: unknown): string | undefined {
  const raw = v && typeof v === 'object' && 'value' in v ? str(v.value) : str(v);
  const inner = /^var\([^,]+,\s*(.+)\)$/.exec(raw.trim())?.[1] ?? raw;
  const parsed = inner ? parseColor(inner) : null;
  return parsed ? colorToHexString(parsed).slice(0, 7).toLowerCase() : undefined;
}

export function designChatEdits(tview: ToolViewCtx, design: DesignCanvasPorts): ChatEditSurface {
  const { model } = design;
  const cfg: Record<string, string | undefined> = { ...model.cfg };
  const F = {
    id: model.cfg.idField, kind: cfg.kindField ?? 'kind', text: cfg.textField ?? 'text', ink: cfg.textColorField ?? 'fg', fill: cfg.fillField ?? 'bg',
    grad: cfg.gradField ?? 'grad', size: cfg.fontSizeField ?? 'fontSize', align: cfg.alignField ?? 'align', image: cfg.imageField ?? 'image',
    group: cfg.groupField ?? 'group', name: model.frame?.labelField ?? 'name', frame: model.frame?.frameField ?? 'frame',
  };
  const frameKind = model.frame?.frameKind ?? 'frame';
  let colours: BrandColour[] = [];
  let logos: ChatAsset[] | null = null;
  let typeScale: number[] = [];

  async function readTypeScale(): Promise<number[]> {
    const tokens = await tview.host.tokens?.get?.().catch(() => null);
    const sizes = new Set<number>();
    for (const token of tokens?.query() ?? []) {
      let size = token.value;
      if (token.type === 'typography' && size && typeof size === 'object') {
        const style = size as Record<string, unknown>;
        size = style.fontSize ?? style.fontSizes;
      } else if (token.type !== 'fontSize' && token.type !== 'fontSizes') continue;
      if (size && typeof size === 'object' && 'unit' in size && size.unit === 'px' && 'value' in size) size = size.value;
      if (typeof size === 'string' && /^\d+(?:\.\d+)?px$/.test(size)) size = Number.parseFloat(size);
      if (typeof size === 'number' && Number.isFinite(size) && size > 0) sizes.add(size);
    }
    return [...sizes];
  }

  const idOf = (b: Box, i: number): string => String(b[F.id] ?? i);
  const isFrame = (b: Box): boolean => b[F.kind] === frameKind;

  /** Other versions of the marks already in use, and the rest of the design system's logos. */
  async function brandMarks(): Promise<ChatAsset[]> {
    if (logos) return logos;
    const found = await tview.host.assets.query({}).catch(() => []);
    logos = found.filter(a => /(?:^|\/)logos?\//.test(a.id)).slice(0, 200).map(a => ({ id: a.id, name: String(a.meta?.name ?? a.id.split('/').slice(1).join(' ')) }));
    return logos;
  }

  function describeLayer(b: Box, i: number, locked: ReadonlySet<string>): ChatLayer {
    const id = idOf(b, i);
    const kind = str(b[F.kind]) || 'box';
    const text = str(b[F.text]);
    // A linked story has its words in the text document, which these edits do not write.
    const story = str(b.textStory) !== '';
    const isText = kind === 'text' && !story;
    const shape = kind === 'box' || kind === 'path';
    const holdsWords = isText || (kind === 'box' && text !== '' && !story);
    const image = b[F.image];
    const asset = image && typeof image === 'object' && 'id' in image ? str(image.id) : str(image);
    const isImage = kind === 'image' || (kind === 'box' && !!asset);
    const role = str(b.role);
    return {
      id, kind: isText ? 'text' : isImage ? 'image' : shape ? 'shape' : 'other',
      name: str(b[F.name]).trim() || layerTextLabel(text, NAME_MAX) || layerDefaultName(b, kind, frameKind, model.cfg.wField, model.cfg.hField),
      aliases: [role, ...(asset.includes('/logo/') ? ['logo'] : [])].filter(Boolean),
      visible: !on(b.hidden),
      ...(hexOf(isText ? b[F.ink] : b[F.fill]) ? { fill: hexOf(isText ? b[F.ink] : b[F.fill]) } : {}),
      ...(holdsWords ? { text, size: Number(b[F.size]) || undefined, align: (str(b[F.align]) || 'center') as ChatLayer['align'] } : {}),
      ...(isImage && asset ? { asset } : {}),
      ...(locked.has(id) || on(b.ruleLocked) ? { locked: true as const } : {}),
    };
  }

  /** Text with neither a name nor a role: the one clearly larger than the rest is the heading. */
  function nameHeadline(layers: ChatLayer[], boxes: readonly Box[]): void {
    const texts = layers.filter(l => l.kind === 'text' && l.visible).sort((a, b) => (b.size ?? 0) - (a.size ?? 0));
    const top = texts[0];
    if (!top || layers.some(l => l.aliases?.includes('title') || /title|head/i.test(str(boxes.find((b, i) => idOf(b, i) === l.id)?.[F.name])))) return;
    if ((top.size ?? 0) >= (texts[1]?.size ?? 0) * HEADLINE) top.aliases = [...(top.aliases ?? []), 'title'];
  }

  function reorder(boxes: Box[], id: string, to: 'front' | 'back' | 'forward' | 'backward'): Box[] {
    const at = boxes.findIndex((b, i) => idOf(b, i) === id);
    const me = boxes[at]!;
    // Array order is paint order. Only the layer's own siblings trade places.
    const slots = boxes.flatMap((b, i) => (!isFrame(b) && str(b[F.frame]) === str(me[F.frame]) && str(b[F.group]) === str(me[F.group]) && str(b.pageId) === str(me.pageId) ? [i] : []));
    const order = slots.filter(i => i !== at);
    const was = slots.indexOf(at);
    const place = to === 'front' ? order.length : to === 'back' ? 0 : Math.max(0, Math.min(order.length, was + (to === 'forward' ? 1 : -1)));
    order.splice(place, 0, at);
    const next = boxes.slice();
    slots.forEach((slot, k) => { next[slot] = boxes[order[k]!]!; });
    return next;
  }

  function describeNow(assets: ChatAsset[]): ChatDesign {
    const boxes = model.getBoxes();
    const whole = lockedPiece(tview);
    const locked = effectiveLockedIds(boxes, design.pages?.get() ?? [], model.frame ? cfg.lockedField ?? 'locked' : 'locked', F.id);
    const board = design.artboard.active();
    const page = design.pages?.active();
    const onPage = page ? new Set(designHierarchyPageBoxes(designHierarchyIndex(boxes, design.pages?.get() ?? []), page)) : null;
    const here = boxes.map((b, i) => ({ b, i })).filter(({ b }) => !isFrame(b) && (!onPage || onPage.has(b)) && (!board || str(b[F.frame]) === board));
    const layers = here.map(({ b, i }) => describeLayer(b, i, locked));
    nameHeadline(layers, boxes);
    const frame = boxes.find((b, i) => isFrame(b) && idOf(b, i) === board);
    const fill = hexOf(frame ? frame[F.fill] : model.getInput('background'));
    layers.unshift({ id: frame ? board : GROUND, name: tRaw('Background'), aliases: ['background'], kind: 'shape', visible: true, ground: true, ...(fill ? { fill } : {}), ...(frame && locked.has(board) ? { locked: true as const } : {}) });
    if (whole) for (const l of layers) l.locked = whole;
    const selected = design.selection.get().map(String).filter(id => layers.some(l => l.id === id));
    return { kind: 'design', layers, selected, palette: colours, assets, ...(typeScale.length ? { typeScale } : {}) };
  }

  return {
    capture(actions = []) {
      const current = captureTool(tview);
      const page = design.pages?.active(), board = design.artboard.active();
      const ids = new Set(actions.flatMap(a => 'layer' in a ? [a.layer] : []));
      const target = () => {
        if (!ids.size) return '';
        const { selected, layers } = describeNow([]);
        return JSON.stringify([selected, layers.filter(layer => ids.has(layer.id))]);
      };
      const snapshot = target();
      return () => current() && page === design.pages?.active() && board === design.artboard.active() && target() === snapshot;
    },
    async describe(): Promise<ChatDesign> {
      [colours, typeScale] = await Promise.all([brandColours(tview.host), readTypeScale()]);
      return describeNow(await brandMarks());
    },

    async apply(actions: readonly ChatAction[], label: string, current?: () => boolean): Promise<UndoEdit | null> {
      // Everything awaited comes first, so the layers read next are the ones written.
      const pictures = new Map<string, unknown>();
      for (const a of actions) if (a.type === 'set_asset') pictures.set(a.asset, await tview.host.assets.get(a.asset));
      if (current && !current()) return null;
      stillAllowed(describeNow(logos ?? []), actions);
      const before = model.getBoxes();
      let next = before.slice();
      const patch: Record<string, unknown> = {};
      const range = model.getInput('editingRange');
      const write = (id: string, fields: Record<string, unknown>): void => {
        next = next.map((b, i) => (idOf(b, i) === id ? { ...b, ...fields } as Box : b));
      };
      for (const a of actions) {
        if (!('layer' in a)) continue;
        const box = next.find((b, i) => idOf(b, i) === a.layer);
        switch (a.type) {
          case 'set_colour': {
            const value = colourValue(a.colour, colours);
            if (a.layer === GROUND) { patch.background = designInputColorValue(value, range); break; }
            const ink = a.part === 'text' || box?.[F.kind] === 'text';
            // A gradient is drawn over a flat colour, so a new colour replaces the gradient.
            write(a.layer, ink ? { [F.ink]: designColorValue(value, range), ...(box?.textGrad ? { textGrad: '' } : {}) } : { [F.fill]: designColorValue(value, range), ...(box?.[F.grad] ? { [F.grad]: '' } : {}) });
            break;
          }
          case 'set_text': write(a.layer, { [F.text]: a.text }); break;
          case 'set_size': write(a.layer, { [F.size]: a.size }); break;
          case 'scale': write(a.layer, { [F.size]: Math.max(4, Math.round((Number(box?.[F.size]) || 16) * (a.direction === 'bigger' ? 1.25 : 0.8))) }); break;
          case 'set_align': write(a.layer, { [F.align]: a.align }); break;
          case 'set_visible': write(a.layer, { hidden: !a.visible }); break;
          case 'reorder': next = reorder(next, a.layer, a.to); break;
          case 'set_asset': write(a.layer, { [F.image]: pictures.get(a.asset) }); break;
          case 'select': break;
        }
      }
      const chosen = actions.flatMap(a => (a.type === 'select' ? [a.layer] : []));
      if (chosen.length === actions.length) { design.selection.set(chosen); return () => false; }

      const was = parseDesignBoxes(before) ?? [];
      const rules = collectDocumentConstraints(was, managedRulesFromRuntime(tview.runtime));
      if (rules.constraints.length) {
        const check = validateConstraints(parseDesignBoxes(next) ?? [], rules, { stage: 'variation', beforeObjects: was, textDocument: model.getInput('textDocument') });
        if (!check.valid) throw new Error(t('Locked by What stays'));
      }
      const undo = undoOf(tview, () => {
        // Its own step, whatever was typed or dragged just before.
        tview.inputHistory.endGesture();
        model.commit(next, Object.keys(patch).length ? patch : undefined, label);
        tview.inputHistory.endGesture();
      });
      if (chosen.length) design.selection.set(chosen);
      return undo;
    },
    canUndo: () => tview.inputHistory.canUndo(),
    undo: () => tview.history.undoHistory(),
  };
}

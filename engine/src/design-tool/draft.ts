// SPDX-License-Identifier: MPL-2.0
/** Builds a rules draft from Design layers: one input per bound property, and artboard choices. Shared by the app and by document fields. */
import type { DesignToolDraftV1, ArtboardVariantV1, DesignInputV1, DesignResponsiveV1 } from '@lolly-tools/core/design-tool-v1';
import { designHierarchyAncestors, designHierarchyIndex } from '../design-hierarchy.ts';
import { hasDesignLayout } from '../design-layout.ts';
import { parseTextDocument } from '../text-story-document.ts';
import { textStyleResolver } from '../text-styles.ts';
import { expandDesignAuthoringDocument } from '../design-authoring.ts';
import { hasDesignResponsive, readDesignResponsive } from '../design-stage.ts';
import { parseDimension, toCssPx } from '../units.ts';

const RESPONSIVE_LENGTH_KEYS = new Set([
  'x', 'y', 'w', 'h', 'fontSize', 'pad', 'radius', 'strokeW', 'strokeTop', 'strokeRight', 'strokeBottom', 'strokeLeft', 'rx', 'ry', 'shadowX', 'shadowY',
  'layoutGapX', 'layoutGapY', 'layoutPadTop', 'layoutPadRight', 'layoutPadBottom', 'layoutPadLeft',
  'layoutMarginTop', 'layoutMarginRight', 'layoutMarginBottom', 'layoutMarginLeft',
  'layoutMinW', 'layoutMinH', 'layoutMaxW', 'layoutMaxH', 'layoutX', 'layoutY',
]);
const UNIT_LENGTH = /^(-?)(\d+(?:\.\d*)?|\.\d+)\s*(px|pt|pc|mm|cm|in)$/;

function heldUnitToPx(value: string): number | null {
  const match = UNIT_LENGTH.exec(value.trim());
  if (!match) return null;
  if (Number(match[2]) === 0) return 0;
  const dim = parseDimension(`${match[2]}${match[3]}`);
  return dim ? (match[1] ? -1 : 1) * toCssPx(dim) : null;
}

function recordOf(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function designVariants(boxes: Array<Record<string, unknown>>, width: number, height: number, background: string, textDocument?:unknown, layoutTracks?:unknown): ArtboardVariantV1[] {
  if (hasDesignLayout(boxes)) {
    const tracks = Array.isArray(layoutTracks) ? layoutTracks : [];
    // Keep the authored ownership tree, including layout-bearing artboards.
    return [{id:'layout-document',label:'Layout document',width,height,background,boxes:structuredClone(boxes),layoutTracks:structuredClone(tracks),...(textDocument?{textDocument:parseTextDocument(textDocument)}:{})}];
  }
  const parsed=textDocument?parseTextDocument(textDocument):undefined;
  const attach=(variant:ArtboardVariantV1):ArtboardVariantV1=>{if(!parsed)return variant;const ids=new Set(variant.boxes.map(box=>String(box.id))),stories=parsed.stories.filter(story=>story.frameIds.some(id=>ids.has(id)));return {...variant,textDocument:{...structuredClone(parsed),stories:structuredClone(stories)}};};
  const hierarchy = boxes.some(box => box.group || box.layoutOwner) ? designHierarchyIndex(boxes) : undefined;
  const artboardOf = new Map<string, string>();
  for (const box of boxes) {
    const id = String(box.id);
    const frame = hierarchy && (box.group || box.layoutOwner)
      ? designHierarchyAncestors(hierarchy, id).find(parent => hierarchy.byId.get(parent)?.kind === 'frame')
      : undefined;
    artboardOf.set(id, frame || String(box.frame || ''));
  }
  const linkedArtboards = parsed?.stories.some(story => new Set(story.frameIds.map(id => artboardOf.get(id) || '')).size > 1);
  if(linkedArtboards)return [attach({id:'linked-artboards',label:'Linked artboards',width:Math.max(width,...boxes.map(box=>Number(box.x||0)+Number(box.w||0))),height:Math.max(height,...boxes.map(box=>Number(box.y||0)+Number(box.h||0))),background,boxes:structuredClone(boxes)})];
  const frames = boxes.filter(b => b.kind === 'frame' && !b.hidden);
  if (!frames.length) return [attach({ id: 'artboard', label: 'Artboard', width, height, background, boxes: structuredClone(boxes) })];
  return frames.map((frame, i) => attach({
    id: String(frame.id), label: String(frame.name || `Artboard ${i + 1}`), width: Number(frame.w), height: Number(frame.h), background: String(frame.bg || background),
    boxes: boxes.filter(b => b.kind !== 'frame' && artboardOf.get(String(b.id)) === String(frame.id)).map(b => ({ ...structuredClone(b), x: Number(b.x || 0) - Number(frame.x || 0), y: Number(b.y || 0) - Number(frame.y || 0), frame: '' })),
  }));
}
export function newDesignToolDraft(variants: ArtboardVariantV1[], name = 'Untitled tool'): DesignToolDraftV1 {
  return { schemaVersion: 1, id: `design-${crypto.randomUUID().slice(0, 12)}`, name, version: '1.0.0', presentation: 'sidebar', formats: ['png', 'svg', 'pdf'], inputs: [], variants, defaultVariant: variants[0]!.id, choices: [], recipes: [] };
}
export function makeDesignInput(draft: DesignToolDraftV1, layerId: string, property: 'text' | 'image' | 'fg' | 'fill', opts: { recipe?: boolean } = {}): DesignInputV1 | null {
  const v = draft.variants.find(v => v.boxes.some(b => b.id === layerId));
  const b = v?.boxes.find(b => b.id === layerId);
  if (!v || !b) return null;
  if (typeof b.line === 'string' && b.line && !opts.recipe) return null;
  const existing = draft.inputs.find(f => f.targets.some(t => t.layerId === layerId && t.property === property));
  if (existing) return existing;
  const colour = property === 'fg' || property === 'fill';
  const base = String(b.name || (property === 'text' ? 'Text' : property === 'image' ? 'Image' : 'Object')) + (colour ? ' colour' : '');
  let id = base.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/_$/, '') || 'content';
  if (!/^[a-z]/.test(id) || ['image', 'text', 'font', 'background'].includes(id)) id = `editable_${id}`;
  const ids = new Set(draft.inputs.map(f => f.input.id));
  while (ids.has(id)) id += '_2';
  const story=v.textDocument?.stories.find(story=>story.id===b.textStory),character=story?textStyleResolver(v.textDocument!).character(story,story.paragraphs[0]!,0):undefined;
  const size = character?.size ?? (Number(b.fontSize) || 32);
  const value = property === 'text' && story ? story.source : (property === 'fill' ? b.bg : undefined) ?? b[property] ?? (colour ? '#000000' : property === 'image' ? null : '');
  const multiline = property === 'text' && (String(value ?? '').includes('\n') || String(value ?? '').length > 100);
  const shrink = property === 'text' && (b.fitText === true || b.fitText === 'true' || b.fitText === 1) && (!story || story.frameIds.length === 1);
  const minSize = shrink ? Math.min(size, Math.max(8, Math.round(size * 0.5))) : size;
  const f: DesignInputV1 = {
    input: { id, label: base, type: colour ? 'color' : property === 'text' ? multiline ? 'longtext' : 'text' : 'asset', default: value, ...(property === 'image' ? { assetType: 'image', allowUpload: true } : property === 'text' ? { maxLength: Math.max(200, String(value ?? '').length), ...(multiline ? { rows: 3 } : {}) } : {}) },
    targets: [{ variantId: v.id, layerId, property }],
    ...(property === 'text' ? { text: { mode: shrink ? 'shrink' as const : 'fixed' as const, min: minSize, max: size, wrap: true } } : {}),
  };
  draft.inputs.push(f);
  return f;
}

export function addArtboardChoice(draft: DesignToolDraftV1): void {
  if (draft.choices.some(c => c.options.some(o => o.variantId))) return;
  const options = draft.variants.map(v => ({ value: v.id, label: v.label }));
  draft.inputs.unshift({ input: { id: 'layout', label: 'Layout', type: 'select', default: draft.defaultVariant, options }, targets: [] });
  draft.choices.push({ inputId: 'layout', options: draft.variants.map(v => ({ value: v.id, label: v.label, variantId: v.id, writes: [] })) });
}

function variantForLayer(variants: readonly ArtboardVariantV1[], layerId: string): string {
  return variants.find(v => v.boxes.some(b => b.id === layerId))?.id ?? variants[0]?.id ?? 'artboard';
}

/**
 * Lower a Design template or authoring document into editor-ready values and a
 * rules draft when it carries `$fields`, `$responsive`, or `__designTool`.
 * Preserves `$when` alternates and held unit lengths (`responsiveHeld`) so both
 * the Design canvas and Rules can open the same file.
 */
export function prepareDesignTemplateValues(
  doc: unknown,
  name?: string,
): { values: Record<string, unknown>; draft: DesignToolDraftV1 | null } {
  if (!recordOf(doc)) return { values: {}, draft: null };
  const wrapped = recordOf(doc.values);
  const holder = structuredClone(wrapped ? doc.values : doc) as Record<string, unknown>;
  for (const key of ['$fields', '$responsive', '$styles', '$theme', '$themes', '$communication', '__designTool'] as const) {
    if (wrapped && Object.hasOwn(doc, key) && !Object.hasOwn(holder, key)) {
      holder[key] = structuredClone(doc[key]);
    }
  }
  const responsive: DesignResponsiveV1 | null = hasDesignResponsive(holder) ? readDesignResponsive(holder) : null;
  delete holder.$responsive;
  const whenById = new Map<string, unknown>();
  const heldById = new Map<string, string[]>();
  const rawBoxes = Array.isArray(holder.boxes) ? holder.boxes : [];
  for (const raw of rawBoxes) {
    if (!recordOf(raw)) continue;
    const id = typeof raw.id === 'string' ? raw.id : '';
    if (id && Object.hasOwn(raw, '$when')) {
      whenById.set(id, structuredClone(raw.$when));
      delete raw.$when;
    }
    if (responsive) {
      const held = new Set<string>(Array.isArray(raw.responsiveHeld) ? raw.responsiveHeld.filter((k): k is string => typeof k === 'string') : []);
      for (const key of RESPONSIVE_LENGTH_KEYS) {
        if (typeof raw[key] === 'string') {
          const px = heldUnitToPx(raw[key]);
          if (px !== null) {
            raw[key] = px;
            held.add(key);
          }
        }
      }
      if (id && held.size) heldById.set(id, [...held]);
    }
  }
  const lowered = expandDesignAuthoringDocument(holder);
  const outValues: Record<string, unknown> = { ...lowered.values };
  const boxes = Array.isArray(outValues.boxes)
    ? (outValues.boxes as Array<Record<string, unknown>>).map(row => {
        const id = typeof row.id === 'string' ? row.id : '';
        const next = { ...row };
        if (id && whenById.has(id)) next.$when = structuredClone(whenById.get(id));
        if (id && heldById.has(id)) next.responsiveHeld = heldById.get(id);
        return next;
      })
    : [];
  outValues.boxes = boxes;
  if (responsive) outValues.$responsive = structuredClone(responsive);

  const existingDraft = recordOf(holder.__designTool) && holder.__designTool.schemaVersion === 1 && !holder.__designTool.sourceTool
    ? (structuredClone(holder.__designTool) as unknown as DesignToolDraftV1)
    : null;
  const firstFrame = boxes.find(b => b.kind === 'frame' && !b.hidden);
  const width = responsive?.reference[0] ?? Number(firstFrame?.w ?? outValues.__export_width ?? 1920) ?? 1920;
  const height = responsive?.reference[1] ?? Number(firstFrame?.h ?? outValues.__export_height ?? 1080) ?? 1080;
  const background = String(outValues.background ?? firstFrame?.bg ?? '#ffffff');
  const variants = designVariants(boxes, width, height, background, outValues.textDocument, outValues.layoutTracks);

  let draft: DesignToolDraftV1 | null = null;
  if (existingDraft) {
    draft = {
      ...existingDraft,
      variants,
      defaultVariant: variants.some(v => v.id === existingDraft.defaultVariant) ? existingDraft.defaultVariant : variants[0]!.id,
      ...(responsive ? { responsive: structuredClone(responsive) } : {}),
    };
  } else if (lowered.inputs.length || lowered.recipes.length || responsive) {
    const templateName = name || (typeof doc.name === 'string' && doc.name.trim()) || 'Untitled tool';
    draft = newDesignToolDraft(variants, templateName);
    draft.inputs = lowered.inputs.map(input => ({
      ...structuredClone(input),
      targets: input.targets.map(target => ({ ...target, variantId: variantForLayer(variants, target.layerId) })),
    }));
    draft.recipes = lowered.recipes.map(recipe => ({
      ...structuredClone(recipe),
      target: { ...recipe.target, variantId: variantForLayer(variants, recipe.target.layerId) },
    }));
    if (responsive) draft.responsive = structuredClone(responsive);
  }
  if (draft) outValues.__designTool = structuredClone(draft);
  return { values: outValues, draft };
}

/** Build a rules draft directly from a Design template or authoring document. */
export function designDraftFromDocument(doc: unknown, name?: string): DesignToolDraftV1 | null {
  return prepareDesignTemplateValues(doc, name).draft;
}

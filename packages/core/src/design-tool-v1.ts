// SPDX-License-Identifier: MPL-2.0
/** Portable rules for a Design document published as one ordinary tool. */
import type { TextDocumentV1 } from './text-v1.ts';
import { writeDesignText } from './design-tool-text.ts';
import type { InputSpec } from './manifest.ts';

export type DesignPropertyV1 = 'text' | 'image' | 'fontSize' | 'font' | 'weight' | 'fg' | 'fill' | 'fit' | 'imageFraming';
export type DesignGuestPartV1 = 'mark' | 'name' | 'short' | 'colour.primary' | 'colour.secondary';
export const DESIGN_GUEST_PARTS: readonly DesignGuestPartV1[] = ['mark', 'name', 'short', 'colour.primary', 'colour.secondary'];
export interface DesignGuestRuleV1 {
  role?: string;
  surface?: 'light' | 'dark' | 'square' | 'mono';
}
export interface DesignGuestValueV1 {
  id?: string;
  name?: string;
  short?: string;
  mark?: unknown;
  colour?: { primary?: string; secondary?: string };
  bare?: boolean;
}
export interface DesignTargetV1 {
  variantId: string;
  layerId: string;
  property: DesignPropertyV1;
  text?: DesignTextRuleV1;
  guest?: DesignGuestPartV1;
}
export interface CommonInputBindingV1 {
  key: 'firstname' | 'lastname' | 'email' | 'heading' | 'subheading' | 'body' | 'eventName' | 'organization' | 'headshot';
  subject: 'person' | 'recipient' | 'presenter' | 'event' | 'content';
  source: 'brief' | 'profile';
}
export interface DesignTextRuleV1 {
  mode: 'fixed' | 'shrink';
  min: number;
  max: number;
  maxLines?: number;
  wrap: boolean;
  sharedSize?: boolean;
}
export interface DesignImageRuleV1 { minWidth?: number; minHeight?: number; formats?: Array<'png' | 'jpeg' | 'webp' | 'avif' | 'svg'> }
export interface DesignInputV1 {
  input: InputSpec;
  targets: DesignTargetV1[];
  common?: CommonInputBindingV1;
  image?: DesignImageRuleV1;
  text?: DesignTextRuleV1;
  guest?: DesignGuestRuleV1;
  /** Approved asset ids, font families, colours or guest kit ids, enforced independently of UI. */
  approved?: string[];
}
export interface DesignWriteV1 extends DesignTargetV1 { value: unknown }
export interface DesignChoiceV1 {
  inputId: string;
  options: Array<{
    value: string;
    label: string;
    variantId?: string;
    thumbnail?: string;
    writes: DesignWriteV1[];
    /** Defaults apply only to fields the reader has not supplied. */
    defaults?: Record<string, unknown>;
    fixedInputs?: string[];
  }>;
}
export interface DesignTextRecipeV1 {
  target: DesignTargetV1;
  parts: Array<{ inputId: string } | { literal: string }>;
  text?: DesignTextRuleV1;
}
export interface ArtboardVariantV1 {
  id: string;
  label: string;
  width: number;
  height: number;
  background: string;
  boxes: Array<Record<string, unknown>>;
  textDocument?: TextDocumentV1;
  layoutTracks?: Array<Record<string, unknown>>;
}
/** A captured tool renderer, with public fields mapped to its original inputs. */
export interface DesignSourceToolV1 { id: string; version: string; inputs: Record<string, string> }
/** Responsive staging contract carried by a one-artboard Design template or rules tool. */
export interface DesignResponsiveV1 {
  reference: [number, number];
  minType: string;
  serves: { aspect: [number, number]; shortSide: number };
}
/** Another body that issues a fixed form (plan 386 M5). */
export interface DesignToolIssuerV1 { name: string }
export interface DesignToolDraftV1 {
  schemaVersion: 1;
  id: string;
  name: string;
  description?: string;
  version: string;
  presentation: 'sidebar' | 'on-canvas';
  formats: Array<'png' | 'svg' | 'pdf'>;
  inputs: DesignInputV1[];
  variants: ArtboardVariantV1[];
  defaultVariant: string;
  choices: DesignChoiceV1[];
  recipes: DesignTextRecipeV1[];
  sourceTool?: DesignSourceToolV1;
  responsive?: DesignResponsiveV1;
  communication?: string;
  issuer?: DesignToolIssuerV1;
  fixedTheme?: boolean;
  fixedOrientation?: boolean;
}
export interface DesignToolDefinitionV1 extends DesignToolDraftV1 {
  compilerVersion: 1;
  rendererDigest: string;
  /** Scoped, resolved tokens and font declarations. Never applied to shell chrome. */
  css: string;
  dependencies: Array<{ path: string; digest: string; credit?: string }>;
}
export interface DesignToolFindingV1 {
  code: string;
  message: string;
  inputId?: string;
  layerId?: string;
}
/** The runtime sees policy, not the private source document. */
export interface DesignToolPolicyV1 {
  schemaVersion: 1;
  presentation: 'sidebar' | 'on-canvas';
  inputs: DesignInputV1[];
  choices: DesignChoiceV1[];
  variants: Array<Omit<ArtboardVariantV1, 'boxes' | 'background' | 'textDocument' | 'layoutTracks'>>;
  defaultVariant: string;
  formats: Array<'png' | 'svg' | 'pdf'>;
  sourceTool?: DesignSourceToolV1;
  responsive?: DesignResponsiveV1;
  communication?: string;
  issuer?: DesignToolIssuerV1;
  fixedTheme?: boolean;
  fixedOrientation?: boolean;
}

export const DESIGN_PROPERTY_INPUT_TYPES: Record<DesignPropertyV1, string[]> = {
  text: ['text', 'longtext', 'select'], image: ['asset'], fontSize: ['number'], font: ['select'],
  weight: ['select', 'number'], fg: ['color', 'select'], fill: ['color', 'select'],
  fit: ['select'], imageFraming: ['vector'],
};
const badKeys = new Set(['__proto__', 'prototype', 'constructor']);
const internal = new Set(['boxes', 'layoutTracks', 'layoutReceipt', 'layoutBoxesJson', 'layoutSourceJson', 'layoutGridsJson', 'textDocument', 'exportVisibleText', 'customCss', 'background', 'transparentBg', 'font', 'fontSize', 'boxStyle', 'textStyle', 'mediaHtml', 'textHtml', 'designRows', 'designWidth', 'designHeight', 'designBackground', 'designIssues']);
const idPattern = /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/;
/** Whether an id can name a tool input. Importers use this to choose ids a tool can publish. */
export function isDesignToolInputId(id: string, reserved: readonly string[] = []): boolean {
  return idPattern.test(id) && !badKeys.has(id) && !internal.has(id) && !reserved.includes(id) && !id.startsWith('__');
}
const own = (o: object, k: string): boolean => Object.hasOwn(o, k);
const keyOf = (t: DesignTargetV1): string => `${t.variantId}/${t.layerId}/${t.property}`;

export function designToolPolicy(d: DesignToolDraftV1): DesignToolPolicyV1 {
  return {
    schemaVersion: 1, presentation: d.presentation, inputs: d.inputs, choices: d.choices,
    variants: d.variants.map(({ id, label, width, height }) => ({ id, label, width, height })),
    defaultVariant: d.defaultVariant, formats: d.formats,
    ...(d.sourceTool ? {sourceTool:d.sourceTool} : {}),
    ...(d.responsive ? {responsive:structuredClone(d.responsive)} : {}),
    ...(d.communication ? { communication: d.communication } : {}),
    ...(d.issuer ? { issuer: { name: d.issuer.name } } : {}),
    ...(d.fixedTheme || d.issuer ? { fixedTheme: true } : {}),
    ...(d.fixedOrientation || d.issuer ? { fixedOrientation: true } : {}),
  };
}

export function validateDesignTool(d: DesignToolDraftV1, reserved: readonly string[] = []): DesignToolFindingV1[] {
  const issues: DesignToolFindingV1[] = [];
  const add = (code: string, message: string, inputId?: string, layerId?: string): void => { issues.push({ code, message, inputId, layerId }); };
  if (d.schemaVersion !== 1) add('version', 'This rules version is not supported.');
  if (!/^[a-z0-9][a-z0-9-]{2,95}$/.test(d.id)) add('identity', 'Use a valid permanent tool id.');
  if (!d.name.trim() || !/^\d+\.\d+\.\d+$/.test(d.version)) add('identity', 'Add a name and a three-part version.');
  if (d.description !== undefined && (typeof d.description !== 'string' || d.description.length > 2000)) add('description', 'Keep the instructions within 2000 characters.');
  if (!['sidebar', 'on-canvas'].includes(d.presentation)) add('presentation', 'Choose Sidebar or On-canvas.');
  if (!d.formats.length || d.formats.some(f => !['png', 'svg', 'pdf'].includes(f))) add('formats', 'Choose PNG, SVG or PDF.');
  if (!d.variants.length || d.variants.length > 24 || d.inputs.length > 64 || d.choices.length > 4 || d.recipes.length > 64) add('limits', 'Use up to 24 artboards, 64 inputs and four choices.');
  const variants = new Map(d.variants.map(v => [v.id, v]));
  if (variants.size !== d.variants.length || !variants.has(d.defaultVariant)) add('artboards', 'Choose a valid default artboard and unique artboard ids.');
  for (const v of d.variants) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(v.id) || ![v.width, v.height].every(n => Number.isFinite(n) && n >= 1 && n <= 16384)) add('artboard-size', 'Artboards need a size between 1 and 16384 pixels.');
    if (v.boxes.length > 1000 || new Set(v.boxes.map(b => b.id)).size !== v.boxes.length) add('layers', 'Layers need unique, permanent ids.');
  }
  if (d.responsive !== undefined) {
    const r = d.responsive;
    const pair = (v: unknown): v is [number, number] => Array.isArray(v) && v.length === 2 && v.every(n => typeof n === 'number' && Number.isFinite(n) && n > 0);
    const minPx = r && typeof r.minType === 'string' ? heldCssPx(r.minType) : null;
    if (!r || typeof r !== 'object' || !pair(r.reference) || minPx === null || minPx <= 0 || !r.serves || !pair(r.serves.aspect) || r.serves.aspect[0] > r.serves.aspect[1] || !(typeof r.serves.shortSide === 'number' && Number.isFinite(r.serves.shortSide) && r.serves.shortSide > 0)) {
      add('responsive', 'Set valid reference dimensions, a minimum type size with a unit, and served proportions.');
    } else if (d.sourceTool || d.variants.length !== 1 || d.variants[0]!.width !== r.reference[0] || d.variants[0]!.height !== r.reference[1] || d.variants[0]!.boxes.filter(b => b.kind === 'frame' && (b.layout === 'flex' || b.layout === 'grid')).length !== 1) {
      add('responsive', 'A responsive rules tool needs one layout artboard at its reference size.');
    }
  }
  if (d.communication !== undefined && (typeof d.communication !== 'string' || !d.communication.trim() || [...d.communication].length > 160)) {
    add('communication', 'Use a valid communication kind id.');
  }
  const orientationOf = (w: number, h: number): 'landscape' | 'portrait' | 'square' =>
    Math.abs(w - h) <= 0.001 ? 'square' : w > h ? 'landscape' : 'portrait';
  if (d.issuer !== undefined) {
    if (!d.issuer || typeof d.issuer !== 'object' || typeof d.issuer.name !== 'string' || !d.issuer.name.trim() || [...d.issuer.name].length > 500) {
      add('issuer', 'Name the body that issues this form.');
    }
    if (d.responsive !== undefined) add('issuer-responsive', 'An issued form scales in proportion and cannot use responsive staging.');
  }
  if ((d.issuer !== undefined || d.fixedOrientation) && d.variants.length > 1) {
    const firstOrientation = orientationOf(d.variants[0]!.width, d.variants[0]!.height);
    if (d.variants.some(v => orientationOf(v.width, v.height) !== firstOrientation)) {
      add('orientation', 'Keep one orientation across all artboards when orientation is fixed.');
    }
  }
  const fields = new Map(d.inputs.map(f => [f.input.id, f]));
  const choiceIds = new Set(d.choices.map(c => c.inputId));
  if (fields.size !== d.inputs.length || choiceIds.size !== d.choices.length) add('duplicate-id', 'Each input and choice needs a unique id.');
  const owners = new Map<string, string>();
  const choiceOwners = new Map<string, string>();
  const defaultOwners = new Map<string, string>();
  const guestPartMatches = (part: DesignGuestPartV1, property: DesignPropertyV1): boolean =>
    part === 'mark' ? property === 'image'
      : part === 'name' || part === 'short' ? property === 'text'
        : property === 'fill' || property === 'fg';
  const checkTarget = (t: DesignTargetV1, owner: string, type?: string, guest = false): void => {
    if (!own(DESIGN_PROPERTY_INPUT_TYPES, t.property)) { add('property', 'This property cannot be made editable.', owner, t.layerId); return; }
    const layer = variants.get(t.variantId)?.boxes.find(b => b.id === t.layerId);
    if (!layer) add('missing-layer', 'The linked object was removed. Relink this input.', owner, t.layerId);
    if (typeof layer?.line === 'string' && layer.line && !owner.startsWith('recipe:')) add('required-line', 'A required line cannot be an editable field.', owner, t.layerId);
    if (guest) {
      if (!t.guest || !DESIGN_GUEST_PARTS.includes(t.guest) || !guestPartMatches(t.guest, t.property))
        add('type', 'The guest target does not match its layer property.', owner, t.layerId);
    } else if (type && !DESIGN_PROPERTY_INPUT_TYPES[t.property].includes(type)) {
      add('type', 'The input type does not match its property.', owner, t.layerId);
    }
    const prior = owners.get(keyOf(t));
    if (prior && prior !== owner) add('ownership', 'Two controls change the same property. Choose one owner.', owner, t.layerId);
    owners.set(keyOf(t), owner);
  };
  for (const f of d.inputs) {
    const i = f.input;
    if (!isDesignToolInputId(i.id, reserved)) add('input-id', 'Use a unique input id that is not a reserved setting.', i.id);
    if (!['text', 'longtext', 'number', 'select', 'color', 'asset', 'vector', ...(d.sourceTool ? ['boolean','url','date','time','datetime-local'] : [])].includes(i.type)) add('input-type', 'This input type is not supported in a locked tool.', i.id);
    if (i.type === 'select' && (!i.options?.length || i.options.some(o => !o.value || !o.label) || new Set(i.options.map(o => o.value)).size !== i.options.length)) add('options', 'Give each option a label and a unique value.', i.id);
    if (i.type === 'number' && (![i.min, i.max, i.step, i.default].every(n => typeof n === 'number' && Number.isFinite(n)) || Number(i.min) > Number(i.max) || Number(i.step) <= 0)) add('range', 'Set a finite minimum, maximum, default and positive step.', i.id);
    if (i.type === 'asset' && i.assetType !== 'image') add('media', 'Editable images must use the image asset type.', i.id);
    if (i.type === 'vector') {
      const axes = i.fields as Array<{ id: string; min: number; max: number; step: number }> | undefined;
      if (!axes?.length || axes.length > 3 || new Set(axes.map(a => a.id)).size !== axes.length || axes.some(a => !['x', 'y', 'zoom'].includes(a.id) || ![a.min, a.max, a.step].every(Number.isFinite) || a.min > a.max || a.step <= 0 || a.min < (a.id === 'zoom' ? 1 : 0) || a.max > (a.id === 'zoom' ? 1000 : 100))) add('framing-range', 'Set valid X/Y percentages and a bounded zoom range.', i.id);
    }
    if (!f.targets.length && !d.sourceTool?.inputs[i.id] && !choiceIds.has(i.id) && !d.recipes.some(r => r.parts.some(p => 'inputId' in p && p.inputId === i.id))) add('unlinked', 'Link this input to an object.', i.id);
    if (f.common && (f.common.key === 'headshot' ? i.type !== 'asset' : !['text', 'longtext'].includes(i.type))) add('common-type', 'Use an image for a headshot and text for other common fields.', i.id);
    if (f.image && (i.type !== 'asset' || [f.image.minWidth, f.image.minHeight].some(n => n !== undefined && (!Number.isInteger(n) || n < 1 || n > 32768)) || f.image.formats && (!f.image.formats.length || f.image.formats.some(format => !['png','jpeg','webp','avif','svg'].includes(format))))) add('image-rule', 'Choose image formats and positive minimum pixel dimensions.', i.id);
    if (f.common?.source === 'profile' && (!['person', 'recipient', 'presenter'].includes(f.common.subject) || !['firstname', 'lastname', 'email'].includes(f.common.key))) add('profile', 'Profile prefill is only available for a person’s name or email.', i.id);
    for (const target of f.targets) {
      checkTarget(target, i.id, i.type, !!f.guest);
      if (target.text && (!(target.text.min > 0) || !Number.isFinite(target.text.max) || target.text.max < target.text.min)) add('text-fit','Review this object’s font-size range.',i.id,target.layerId);
    }
    if (f.text && (!(f.text.min > 0) || !Number.isFinite(f.text.max) || f.text.min > f.text.max || (f.text.maxLines !== undefined && (!Number.isInteger(f.text.maxLines) || f.text.maxLines < 1)))) add('text-fit', 'Set a valid font-size range and line limit.', i.id);
  }
  if(d.sourceTool) {
    const entries=Object.entries(d.sourceTool.inputs);
    if(!d.sourceTool.id || !d.sourceTool.version || entries.length!==d.inputs.length || new Set(entries.map(([,id])=>id)).size!==entries.length || entries.some(([id,source])=>!fields.has(id)||!source||badKeys.has(source)||source.startsWith('__')))
      add('source-inputs','Choose distinct inputs from the source tool.');
  }
  let combinations = 1;
  let artboardSelectors = 0;
  for (const c of d.choices) {
    const field = fields.get(c.inputId);
    if (field?.input.type !== 'select' || field.targets.length) add('choice', 'A choice needs its own select input.', c.inputId);
    combinations *= c.options.length;
    if (!c.options.length || new Set(c.options.map(o => o.value)).size !== c.options.length) add('choice-options', 'Give each choice option a unique value.', c.inputId);
    if (c.options.some(o => o.variantId)) artboardSelectors++;
    const choiceTargets = new Set<string>();
    for (const o of c.options) {
      if (!field?.input.options?.some(p => p.value === o.value)) add('choice-option', 'Declare each choice option in the input.', c.inputId);
      if (o.variantId && !variants.has(o.variantId)) add('choice-artboard', 'Choose an existing artboard.', c.inputId);
      for (const id of new Set([...(o.fixedInputs ?? []), ...Object.keys(o.defaults ?? {})])) {
        const target = fields.get(id);
        if (!target || choiceIds.has(id)) add('choice-field', 'Choose an existing content input.', c.inputId);
        const prior = defaultOwners.get(id);
        if (prior && prior !== c.inputId) add('ownership', 'Two choices set the same input. Choose one owner.', id);
        defaultOwners.set(id,c.inputId);
        if (target && own(o.defaults || {},id)) for (const issue of validateDesignValues({...designToolPolicy(d), choices:[], inputs:[target]}, {[id]:o.defaults![id]})) issues.push(issue);
      }
      const writes = new Set<string>();
      for (const w of o.writes) {
        const k = keyOf(w);
        const choiceOwner = choiceOwners.get(k);
        if (choiceOwner && choiceOwner !== c.inputId) add('ownership', 'Two choices control the same property.', c.inputId, w.layerId);
        choiceOwners.set(k, c.inputId);
        if (writes.has(k)) add('choice-write', 'An option cannot write the same property twice.', c.inputId, w.layerId);
        writes.add(k);
        const reader = owners.get(k);
        if (reader && reader !== c.inputId && !(o.fixedInputs ?? []).includes(reader)) add('ownership', 'This option and a reader input both control this property.', reader, w.layerId);
        if (!reader) checkTarget(w, c.inputId);
        choiceTargets.add(k);
      }
    }
  }
  if (combinations > 128 || artboardSelectors > 1) add('choice-limits', 'Use one artboard choice and up to 128 option combinations.');
  for (const r of d.recipes) {
    if (r.target.property !== 'text' || !r.parts.length || r.parts.length > 16) add('recipe', 'Joined text needs a text target and up to 16 parts.');
    checkTarget(r.target, `recipe:${keyOf(r.target)}`, 'text');
    for (const p of r.parts) if ('inputId' in p && !['text', 'longtext'].includes(fields.get(p.inputId)?.input.type ?? '')) add('recipe-input', 'Joined text can use only declared text inputs.', p.inputId);
  }
  for (const issue of validateDesignValues(designToolPolicy(d), {}, true)) issues.push(issue);
  return issues;
}

export function designSelection(p: DesignToolPolicyV1, values: Record<string, unknown>): { variantId: string; fixed: Set<string>; defaults: Record<string, unknown>; writes: DesignWriteV1[] } {
  let variantId = p.defaultVariant;
  const fixed = new Set<string>();
  const defaults: Record<string, unknown> = {};
  const writes: DesignWriteV1[] = [];
  for (const c of p.choices) {
    const value = own(values, c.inputId) ? values[c.inputId] : p.inputs.find(f => f.input.id === c.inputId)?.input.default;
    const option = c.options.find(o => o.value === value);
    if (!option) continue;
    if (option.variantId) variantId = option.variantId;
    for (const id of option.fixedInputs ?? []) fixed.add(id);
    Object.assign(defaults, option.defaults);
    writes.push(...option.writes);
  }
  return { variantId, fixed, defaults, writes };
}

/** Reject invalid raw content before ordinary input normalization can truncate it. */
export function validateDesignValues(p: DesignToolPolicyV1, values: Record<string, unknown>, required = false): DesignToolFindingV1[] {
  const result: DesignToolFindingV1[] = [];
  const selection = designSelection(p, values);
  for (const f of p.inputs) {
    const i = f.input;
    if (selection.fixed.has(i.id)) continue;
    const v = own(values, i.id) ? values[i.id] : own(selection.defaults, i.id) ? selection.defaults[i.id] : i.default;
    const bad = (message: string): void => { result.push({ code: 'value', message: `${i.label || i.id}: ${message}`, inputId: i.id }); };
    if (v === undefined || v === null || v === '') { if (required && i.required) bad('add a value.'); continue; }
    if (f.guest) {
      if (typeof v !== 'string' && (!v || typeof v !== 'object' || Array.isArray(v))) {
        bad('choose a guest kit or supply guest values.');
      } else if (typeof v === 'object') {
        const g = v as DesignGuestValueV1;
        if (g.colour?.primary !== undefined && (typeof g.colour.primary !== 'string' || !/^#[\da-f]{3,8}$/i.test(g.colour.primary)))
          bad('choose a valid primary guest colour.');
        if (g.colour?.secondary !== undefined && (typeof g.colour.secondary !== 'string' || !/^#[\da-f]{3,8}$/i.test(g.colour.secondary)))
          bad('choose a valid secondary guest colour.');
      }
      const guestId = typeof v === 'string' ? v : typeof v === 'object' && v && 'id' in v && typeof v.id === 'string' ? v.id : '';
      if (f.approved?.length && (!guestId || !f.approved.includes(guestId))) bad('choose a designer-approved value.');
      continue;
    }
    if (['text','longtext','url','date','time','datetime-local'].includes(i.type)) {
      if (typeof v !== 'string') bad('enter text.');
      else if (i.maxLength !== undefined && v.length > i.maxLength) bad(`use up to ${i.maxLength} characters. The full value has been kept.`);
    } else if(i.type === 'boolean') { if(typeof v!=='boolean') bad('choose on or off.');
    } else if (i.type === 'number') {
      const n = Number(v);
      const origin = i.min ?? 0;
      if (!['number', 'string'].includes(typeof v) || !Number.isFinite(n) ||
        (i.min !== undefined && n < i.min) || (i.max !== undefined && n > i.max) ||
        (i.step !== undefined && Math.abs((n - origin) / i.step - Math.round((n - origin) / i.step)) > 1e-7))
        bad(`use a number${i.min === undefined ? '' : ` from ${i.min}`}${i.max === undefined ? '' : ` up to ${i.max}`}${i.step === undefined ? '' : `, in steps of ${i.step}`}.`);
    } else if (i.type === 'select' && !i.options?.some(o => o.value === v)) bad('choose an approved option.');
    else if (i.type === 'color' && (typeof v !== 'string' || !/^#[\da-f]{3,8}$/i.test(v))) bad('choose a valid colour.');
    else if (i.type === 'asset' && typeof v === 'object' && 'type' in v && (!['raster', 'vector'].includes(String(v.type)) || 'format' in v && ['gif', 'apng', 'html'].includes(String(v.format)))) bad('choose a still image.');
    else if (i.type === 'vector') {
      const fields = i.fields as Array<{ id: string; min: number; max: number; step?: number }> | undefined;
      if (!v || typeof v !== 'object' || !fields?.length) bad('set valid image positioning.');
      else for (const field of fields) {
        const n = Number((v as Record<string, unknown>)[field.id] ?? (i.default as Record<string, unknown> | undefined)?.[field.id]);
        if (!Number.isFinite(n) || n < field.min || n > field.max || field.step && Math.abs((n - field.min) / field.step - Math.round((n - field.min) / field.step)) > 1e-7) bad(`${field.id} must be between ${field.min} and ${field.max}, using its declared step.`);
      }
    }
    const assetId = typeof v === 'object' && v && 'id' in v ? String(v.id) : String(v);
    if (f.approved?.length && !f.approved.includes(assetId)) bad('choose a designer-approved value.');
  }
  return result;
}

function parseHexRgb(raw: unknown): [number, number, number] | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  const m6 = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})(?:ff)?$/i.exec(s);
  if (m6) return [parseInt(m6[1]!, 16), parseInt(m6[2]!, 16), parseInt(m6[3]!, 16)];
  const m3 = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(s);
  if (m3) return [parseInt(m3[1]! + m3[1]!, 16), parseInt(m3[2]! + m3[2]!, 16), parseInt(m3[3]! + m3[3]!, 16)];
  return null;
}

function relativeLuminance(rgb: [number, number, number]): number {
  const lin = (c: number) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
}

/** WCAG 2.1 contrast ratio between two opaque hex colours, or null if either is unreadable. */
export function guestContrastRatio(a: unknown, b: unknown): number | null {
  const ra = parseHexRgb(a), rb = parseHexRgb(b);
  if (!ra || !rb) return null;
  const la = relativeLuminance(ra), lb = relativeLuminance(rb);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function legibleInkOn(bg: unknown): string {
  const r = guestContrastRatio('#000000', bg);
  const w = guestContrastRatio('#ffffff', bg);
  return r !== null && w !== null && r >= w ? '#000000' : '#ffffff';
}

function groundForLayer(variant: ArtboardVariantV1, box: Record<string, unknown>, property: DesignPropertyV1): string | null {
  if (property === 'fg' && parseHexRgb(box.bg)) return String(box.bg);
  const frameId = typeof box.frame === 'string' ? box.frame : typeof box.layoutOwner === 'string' ? box.layoutOwner : '';
  const parent = frameId ? variant.boxes.find(b => b.id === frameId) : undefined;
  if (parent && parseHexRgb(parent.bg)) return String(parent.bg);
  if (parseHexRgb(variant.background)) return variant.background;
  return null;
}

/** Write one guest target onto a cloned variant and report a contrast finding below 3:1. */
export function writeGuestValue(
  variant: ArtboardVariantV1,
  target: DesignTargetV1,
  value: unknown,
  opts: { inputId: string; label?: string; findings?: DesignToolFindingV1[] },
): void {
  if (target.variantId !== variant.id || !target.guest) return;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  const guest = value as DesignGuestValueV1;
  const box = variant.boxes.find(b => b.id === target.layerId);
  if (!box) return;
  const part = target.guest;
  if (part === 'mark') {
    if (guest.mark !== undefined && guest.mark !== null && guest.mark !== '') {
      writeDesignValue(variant, target, guest.mark);
    } else if (guest.bare || guest.name || guest.short) {
      const label = guest.short || guest.name || '';
      const bg = guest.colour?.primary || (typeof box.bg === 'string' && box.bg ? box.bg : '#e2e8f0');
      box.kind = 'text';
      box.text = label;
      box.plainText = true;
      box.bg = bg;
      box.fg = legibleInkOn(bg);
      box.align = 'center';
      box.valign = 'middle';
      delete box.image;
    }
    return;
  }
  if (part === 'name') {
    if (guest.name !== undefined) writeDesignValue(variant, target, guest.name);
    return;
  }
  if (part === 'short') {
    const text = guest.short ?? guest.name;
    if (text !== undefined) writeDesignValue(variant, target, text);
    return;
  }
  const colour = part === 'colour.primary' ? guest.colour?.primary : guest.colour?.secondary;
  if (!colour) return;
  writeDesignValue(variant, target, colour);
  const ground = groundForLayer(variant, box, target.property);
  const ratio = ground ? guestContrastRatio(colour, ground) : null;
  if (ratio !== null && ratio < 3 && opts.findings) {
    opts.findings.push({
      code: 'guest.contrast',
      inputId: opts.inputId,
      layerId: target.layerId,
      message: `${opts.label || opts.inputId}: guest colour ${colour} has ${ratio.toFixed(2)}:1 contrast against ${ground} (minimum 3:1).`,
    });
  }
}

/** Write one bound property in a cloned variant, shared by rules and document fields. */
export function writeDesignValue(variant: ArtboardVariantV1, target: DesignTargetV1, value: unknown): void {
  if (target.variantId !== variant.id) return;
  const box = variant.boxes.find(b => b.id === target.layerId);
  if (box && own(DESIGN_PROPERTY_INPUT_TYPES, target.property)) {
    if(box.textStory&&variant.textDocument&&writeDesignText(variant.textDocument,box,target.property,value))return;
    box[target.property] = value;
    // A box or a path draws its fill from `bg`, so a fill target sets that field too.
    if (target.property === 'fill') box.bg = value;
    if (target.property === 'text') box.plainText = true;
  }
}

export function evaluateDesignTool(d: DesignToolDraftV1, supplied: Record<string, unknown>): { variant: ArtboardVariantV1; values: Record<string, unknown>; findings: DesignToolFindingV1[]; textRules: Record<string, DesignTextRuleV1>; inputMap: Record<string, string>; framingMap: Record<string, string>; fitGroups: Record<string, string>; imageRules: Record<string, DesignImageRuleV1> } {
  const policy = designToolPolicy(d);
  const selection = designSelection(policy, supplied);
  const source = d.variants.find(v => v.id === selection.variantId);
  if (!source) throw new Error('The selected artboard is unavailable.');
  const variant = JSON.parse(JSON.stringify(source)) as ArtboardVariantV1;
  const values: Record<string, unknown> = {};
  const textRules: Record<string, DesignTextRuleV1> = {};
  const inputMap: Record<string, string> = {};
  const framingMap: Record<string, string> = {};
  const fitGroups: Record<string, string> = {};
  const imageRules: Record<string, DesignImageRuleV1> = {};
  const findings = validateDesignValues(policy, supplied, true);
  const invalid = new Set(findings.map(f => f.inputId));
  const write = (target: DesignTargetV1, value: unknown): void => writeDesignValue(variant, target, value);
  for (const f of d.inputs) {
    const i = f.input;
    const value = !invalid.has(i.id) && own(supplied, i.id) ? supplied[i.id] : own(selection.defaults, i.id) ? selection.defaults[i.id] : i.default;
    values[i.id] = selection.fixed.has(i.id) ? (selection.defaults[i.id] ?? i.default) : value;
    if (selection.fixed.has(i.id)) continue;
    for (const target of f.targets) {
      if (f.guest && target.guest) writeGuestValue(variant, target, value, { inputId: i.id, label: i.label, findings });
      else write(target, value);
      if (target.variantId === variant.id) {
        inputMap[target.layerId] ??= i.id;
        if (target.property === 'imageFraming') framingMap[target.layerId] = i.id;
        if (target.property === 'image' && f.image) imageRules[target.layerId] = f.image;
        if (target.property === 'text' && f.text?.sharedSize) fitGroups[target.layerId] = i.id;
        if (f.text && target.property === 'text') textRules[target.layerId] = target.text || f.text;
      }
    }
  }
  for (const recipe of d.recipes) {
    write(recipe.target, recipe.parts.map(p => 'literal' in p ? p.literal : String(values[p.inputId] ?? '')).join(''));
    if (recipe.target.variantId === variant.id) {
      const line = variant.boxes.find(box => box.id === recipe.target.layerId);
      if (typeof line?.line === 'string' && line.line) line.lineFields = Object.fromEntries(recipe.parts.flatMap(part => 'inputId' in part ? [[part.inputId, values[part.inputId]]] : []));
      const first = recipe.parts.find(p => 'inputId' in p);
      if (first && 'inputId' in first) inputMap[recipe.target.layerId] = first.inputId;
      if (recipe.text) textRules[recipe.target.layerId] = recipe.text;
    }
  }
  for (const w of selection.writes) write(w, w.value);
  for (const f of d.inputs) if (f.input.type === 'number' && !selection.fixed.has(f.input.id)) {
    for (const target of f.targets) if (target.variantId === variant.id && target.property === 'fontSize' && textRules[target.layerId]) textRules[target.layerId] = {...textRules[target.layerId]!,min:Number(f.input.min),max:Number(f.input.max)};
  }
  for (const box of variant.boxes) {
    const rule = textRules[String(box.id)];
    box.fitText = false;
    if(box.textStory&&variant.textDocument&&rule){const frame=JSON.parse(String(box.textFrame));if(rule.mode==='shrink'){const story=variant.textDocument.stories.find(story=>story.id===box.textStory)!;if(story.frameIds.length!==1)throw new Error('A linked story cannot shrink to fit. Use a fixed text rule.');frame.shrink={minSize:rule.min};}else delete frame.shrink;box.textFrame=JSON.stringify(frame);continue;}
    if (rule) box.fontSize = Math.min(rule.max, Math.max(rule.min, Number(box.fontSize) || rule.max));
  }
  return { variant, values, findings, textRules, inputMap, framingMap, fitGroups, imageRules };
}

const RESPONSIVE_LENGTHS = new Set([
  'x', 'y', 'w', 'h', 'fontSize', 'pad', 'radius', 'strokeW', 'strokeTop', 'strokeRight', 'strokeBottom', 'strokeLeft', 'rx', 'ry', 'shadowX', 'shadowY',
  'layoutGapX', 'layoutGapY', 'layoutPadTop', 'layoutPadRight', 'layoutPadBottom', 'layoutPadLeft',
  'layoutMarginTop', 'layoutMarginRight', 'layoutMarginBottom', 'layoutMarginLeft',
  'layoutMinW', 'layoutMinH', 'layoutMaxW', 'layoutMaxH', 'layoutX', 'layoutY',
]);
const UNIT_PX: Record<string, number> = { px: 1, pt: 96 / 72, pc: 16, in: 96, cm: 96 / 2.54, mm: 96 / 25.4 };
const HELD_LENGTH_RE = /^(-?)(\d+(?:\.\d*)?|\.\d+)\s*(px|pt|pc|mm|cm|in)$/;
const round2 = (v: number): string => String(Math.round(v * 100) / 100);
const truthy = (v: unknown): boolean => v === true || v === 'true' || v === 1 || v === '1';

function heldCssPx(raw: string): number | null {
  const m = HELD_LENGTH_RE.exec(raw.trim());
  if (!m) return null;
  const n = Number(m[2]);
  if (n === 0) return 0;
  return (m[1] ? -1 : 1) * n * UNIT_PX[m[3]!]!;
}

/** Scale and orient a responsive variant for a requested canvas size before layout evaluation. */
export function prepareResponsiveVariant(
  source: ArtboardVariantV1,
  responsive: DesignResponsiveV1,
  size?: { width: number; height: number } | null,
  textRules: Record<string, DesignTextRuleV1> = {},
): {
  variant: ArtboardVariantV1;
  scaledBoxes: Array<Record<string, unknown>>;
  heldBoxes: Record<string, string[]>;
  textRules: Record<string, DesignTextRuleV1>;
  findings: DesignToolFindingV1[];
  minTypePx: number;
  frameId: string;
} {
  const width = size && size.width > 0 ? size.width : responsive.reference[0];
  const height = size && size.height > 0 ? size.height : responsive.reference[1];
  const aspect = width / height;
  const orientation: 'portrait' | 'square' | 'landscape' = aspect < 0.9 ? 'portrait' : aspect > 1.1 ? 'landscape' : 'square';
  const k = Math.sqrt((width * height) / (responsive.reference[0] * responsive.reference[1]));
  const minTypePx = heldCssPx(responsive.minType) ?? 0;
  const findings: DesignToolFindingV1[] = [];
  const variant = JSON.parse(JSON.stringify(source)) as ArtboardVariantV1;
  const frame = variant.boxes.find(b => b.kind === 'frame') ?? variant.boxes[0]!;
  const frameId = String(frame?.id ?? '');
  if (aspect < responsive.serves.aspect[0] || aspect > responsive.serves.aspect[1]) {
    findings.push({ code: 'responsive.serves.aspect', layerId: frameId, message: `A width to height ratio of ${round2(aspect)} is outside the ${responsive.serves.aspect.join(' to ')} this template serves.` });
  }
  if (Math.min(width, height) < responsive.serves.shortSide) {
    findings.push({ code: 'responsive.serves.shortSide', layerId: frameId, message: `A short side of ${round2(Math.min(width, height))}px is below the ${responsive.serves.shortSide}px this template serves.` });
  }
  const heldBoxes: Record<string, string[]> = {};
  const originX = Number(frame?.x ?? 0), originY = Number(frame?.y ?? 0);
  const original = new Map<string, Record<string, unknown>>();
  for (const row of variant.boxes) {
    const id = String(row.id);
    if (row.$when && typeof row.$when === 'object' && !Array.isArray(row.$when)) {
      const alt = (row.$when as Record<string, unknown>)[orientation];
      if (alt && typeof alt === 'object' && !Array.isArray(alt)) Object.assign(row, alt);
      delete row.$when;
    }
    original.set(id, { ...row });
  }
  const scaledBoxes = variant.boxes.map(row => {
    const id = String(row.id);
    const base = original.get(id)!;
    const heldMap = base.responsiveHeld && typeof base.responsiveHeld === 'object' && !Array.isArray(base.responsiveHeld) ? base.responsiveHeld as Record<string, unknown> : undefined;
    const next: Record<string, unknown> = { ...row };
    delete next.responsiveHeld;
    const heldDims: string[] = [];
    for (const key of RESPONSIVE_LENGTHS) {
      const heldRaw = typeof heldMap?.[key] === 'string' ? heldMap[key] as string : typeof base[key] === 'string' && HELD_LENGTH_RE.test((base[key] as string).trim()) ? base[key] as string : null;
      if (heldRaw !== null) {
        const px = heldCssPx(heldRaw);
        if (px !== null) {
          next[key] = px;
          if (key === 'w' || key === 'h') heldDims.push(key);
          continue;
        }
      }
      if (next[key] !== undefined && next[key] !== '') {
        const n = Number(next[key]);
        if (Number.isFinite(n)) next[key] = n * k;
      }
    }
    if (heldDims.length) heldBoxes[id] = heldDims;
    next.x = (Number(base.x ?? 0) - originX) * k;
    next.y = (Number(base.y ?? 0) - originY) * k;
    if (id === frameId) {
      Object.assign(next, { x: 0, y: 0, w: width, h: height, layoutW: 'fixed', layoutH: 'fixed' });
    } else {
      const owner = original.get(String(base.layoutOwner || base.frame || ''));
      if (truthy(base.layoutAbsolute) || !owner || !['flex', 'grid', 'lockup'].includes(String(owner.layout))) {
        for (const [axis, extent, asked, origin] of [['x', 'w', width, originX], ['y', 'h', height, originY]] as const) {
          const ref = responsive.reference[axis === 'x' ? 0 : 1];
          const heldRaw = typeof heldMap?.[extent] === 'string' ? heldMap[extent] as string : typeof base[extent] === 'string' && HELD_LENGTH_RE.test((base[extent] as string).trim()) ? base[extent] as string : null;
          const refExtent = heldRaw !== null ? (heldCssPx(heldRaw) ?? 0) : Number(base[extent] ?? 0);
          const center = Number(base[axis] ?? 0) - origin + refExtent / 2;
          const anchor = Math.max(0, Math.min(2, Math.round((center / ref) * 2))) / 2;
          next[axis] = anchor * asked + (center - anchor * ref) * k - Number(next[extent] ?? 0) / 2;
        }
        if (truthy(next.layoutAbsolute)) { delete next.layoutX; delete next.layoutY; }
      }
    }
    return next;
  });
  const tracks = (variant.layoutTracks ?? []).map(track => ({
    ...track,
    ...(typeof track.track === 'number' ? { track: `${track.track * k}px` }
      : typeof track.track === 'string' && HELD_LENGTH_RE.test(track.track.trim()) ? { track: `${heldCssPx(track.track) ?? 0}px` } : {}),
  }));
  const scaledRules: Record<string, DesignTextRuleV1> = {};
  for (const [layerId, rule] of Object.entries(textRules)) {
    const min = Math.max(minTypePx, rule.min * k);
    const max = Math.max(min, rule.max * k);
    scaledRules[layerId] = { ...rule, min, max };
  }
  return {
    variant: { ...variant, width, height, boxes: scaledBoxes, layoutTracks: tracks },
    scaledBoxes,
    heldBoxes,
    textRules: scaledRules,
    findings,
    minTypePx,
    frameId,
  };
}

/** Check solved responsive layout geometry against minimums, held lengths, bounds and type floor. */
export function checkResponsiveVariant(
  evaluatedBoxes: ReadonlyArray<Record<string, unknown>>,
  scaledBoxes: ReadonlyArray<Record<string, unknown>>,
  heldBoxes: Readonly<Record<string, readonly string[]>>,
  responsive: DesignResponsiveV1,
  width: number,
  height: number,
  frameId: string,
): DesignToolFindingV1[] {
  const findings: DesignToolFindingV1[] = [];
  const floorPt = ((heldCssPx(responsive.minType) ?? 0) * 72) / 96;
  for (const row of evaluatedBoxes) {
    const id = String(row.id ?? '');
    if (truthy(row.hidden) || id === frameId) continue;
    const w = Number(row.w ?? 0), h = Number(row.h ?? 0);
    const expected = scaledBoxes.find(c => String(c.id) === id);
    if (expected) {
      for (const [axis, extent] of [['W', w], ['H', h]] as const) {
        if (extent + 0.02 < Number(expected[`layoutMin${axis}`] ?? 0)) findings.push({ code: 'responsive.minimum', layerId: id, message: `${axis} is below layoutMin${axis}.` });
        const key = axis.toLowerCase();
        if (heldBoxes[id]?.includes(key) && Math.abs(extent - Number(expected[key])) > 0.02) findings.push({ code: 'responsive.held', layerId: id, message: `The held ${key} has no room.` });
      }
    }
    if (!truthy(row.bleed)) {
      const angle = (Number(row.rot ?? 0) * Math.PI) / 180;
      const halfW = (Math.abs(w * Math.cos(angle)) + Math.abs(h * Math.sin(angle))) / 2;
      const halfH = (Math.abs(w * Math.sin(angle)) + Math.abs(h * Math.cos(angle))) / 2;
      const cx = Number(row.x ?? 0) + w / 2, cy = Number(row.y ?? 0) + h / 2;
      if (cx - halfW < -0.02 || cy - halfH < -0.02 || cx + halfW > width + 0.02 || cy + halfH > height + 0.02) {
        findings.push({ code: heldBoxes[id]?.length ? 'responsive.held' : 'responsive.bounds', layerId: id, message: 'Content extends outside the artboard.' });
        if (expected && (Number(expected.layoutMinW ?? 0) > 0 || Number(expected.layoutMinH ?? 0) > 0)) {
          findings.push({ code: 'responsive.minimum', layerId: id, message: 'The member minimum has no room inside the artboard.' });
        }
      }
    }
    if ((row.kind === 'text' || row.text) && String(row.text ?? '')) {
      const typePt = (Number(row.fontSize) * 72) / 96;
      if (typePt + 0.001 < floorPt) findings.push({ code: 'responsive.minType', layerId: id, message: `Type at ${round2(typePt)}pt is below the template's smallest size, ${responsive.minType}.` });
    }
  }
  return findings;
}

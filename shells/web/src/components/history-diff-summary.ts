// SPDX-License-Identifier: MPL-2.0
import type { ComparisonChange, ComparisonResult } from '@lolly-tools/core/host-v1';
import { t, tn, tRaw } from '../i18n.ts';

export type DiffCategory = 'text' | 'items' | 'layout' | 'style' | 'canvas' | 'settings';

export interface HistoryDiffItem {
  category: DiffCategory;
  text: string;
}

export interface HistoryDiffSummary {
  statusText: string;
  items: HistoryDiffItem[];
  warnings: string[];
}

const CONTAINER_KEYS = new Set(['boxes', 'objects', 'elements', 'layers', 'frames', 'pages', 'slides']);
const TEXT_PROPS = new Set(['text', 'content', 'html', 'title', 'subtitle', 'headline', 'caption', 'markdown', 'body', 'textDocument']);
const NAME_PROPS = new Set(['name', 'label']);
const MOVE_PROPS = new Set(['x', 'y', 'rot', 'rotation', 'angle', 'order', 'z', 'zIndex', 'flipX', 'flipY']);
const RESIZE_PROPS = new Set(['w', 'h', 'width', 'height', 'scale', 'scaleX', 'scaleY', 'radius', 'rx', 'ry', 'padding']);
const COLOUR_PROPS = new Set(['bg', 'fg', 'fill', 'stroke', 'color', 'colour', 'strokeColor', 'borderColor', 'backgroundColor', 'gradient', 'accent', 'tint']);
const TYPO_PROPS = new Set(['font', 'fontFamily', 'fontSize', 'weight', 'fontWeight', 'align', 'valign', 'lineHeight', 'letterSpacing', 'italic', 'underline', 'textTransform']);
const OPACITY_PROPS = new Set(['opacity', 'alpha']);
const STYLE_PROPS = new Set(['visible', 'hidden', 'blend', 'blendMode', 'shadow', 'blur', 'filter', 'strokeWidth', 'borderRadius', 'shape', 'style']);
const BG_PROPS = new Set(['background', 'bgColor', 'canvasBg']);
const CANVAS_PROPS = new Set(['canvasWidth', 'canvasHeight', 'documentUnit', 'documentDpi', 'width', 'height', 'size', 'aspect', 'aspectRatio', 'orientation']);
const FPS_PROPS = new Set(['projectFps', 'fps', 'frameRate']);
const TIMING_PROPS = new Set(['sequenceTiming', 'sequenceMarks', 'sequenceMotionBlur', 'autoAdvance', 'transition', 'narrationSpeed', 'narrationLeadInMs', 'narrationTailMs']);
const ACRONYMS = new Set(['url', 'id', 'dpi', 'fps', 'rgb', 'cmyk', 'svg', 'qr', 'css', 'pdf', 'html', 'bg', 'fg']);
const MAX_SUMMARY_ITEMS = 8;

type RecordObj = Record<string, unknown>;

function isRecord(value: unknown): value is RecordObj {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readPath(root: unknown, path: readonly (string | number)[]): unknown {
  let cur: unknown = root;
  for (const seg of path) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string | number, unknown>)[seg];
  }
  return cur;
}

/** Check whether either snapshot contains any array of objects with unique non-empty string IDs. */
export function hasIdKeyedCollections(beforeVal: unknown, afterVal: unknown): boolean {
  const inspect = (node: unknown, depth = 0): boolean => {
    if (depth > 3 || node == null || typeof node !== 'object') return false;
    if (Array.isArray(node)) {
      if (node.length > 0) {
        const ids = new Set<string>();
        let allUniqueIds = true;
        for (const item of node) {
          if (!isRecord(item) || typeof item.id !== 'string' || !item.id.trim() || ids.has(item.id)) {
            allUniqueIds = false;
            break;
          }
          ids.add(item.id);
        }
        if (allUniqueIds) return true;
      }
      for (const el of node) if (inspect(el, depth + 1)) return true;
      return false;
    }
    for (const [key, val] of Object.entries(node)) {
      if (key.startsWith('__')) continue;
      if (inspect(val, depth + 1)) return true;
    }
    return false;
  };
  return inspect(beforeVal) || inspect(afterVal);
}

/** Turn a camelCase, snake_case or kebab-case key into a readable field label. */
export function humanizeFieldKey(key: string): string {
  const spaced = key
    .replace(/^_+/, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();
  if (!spaced) return t('Setting');
  const words = spaced.split(/\s+/).map((word, index) => {
    const lower = word.toLowerCase();
    if (ACRONYMS.has(lower)) return lower.toUpperCase();
    if (index === 0) return lower.charAt(0).toUpperCase() + lower.slice(1);
    return lower;
  });
  return words.join(' ');
}

interface Noun {
  singular: string;
  plural: string;
}

function itemNoun(container: string, item: unknown): Noun {
  if (container === 'pages') return { singular: 'page', plural: 'pages' };
  if (container === 'slides') return { singular: 'slide', plural: 'slides' };
  if (container === 'frames') return { singular: 'frame', plural: 'frames' };
  const kind = isRecord(item) ? String(item.kind ?? item.type ?? '').toLowerCase() : '';
  if (kind === 'text') return { singular: 'text layer', plural: 'text layers' };
  if (kind === 'image' || kind === 'photo') return { singular: 'image', plural: 'images' };
  if (kind === 'box' || kind === 'shape' || kind === 'rect' || kind === 'ellipse' || kind === 'path' || kind === 'svg') {
    return { singular: 'shape', plural: 'shapes' };
  }
  if (kind === 'frame' || kind === 'artboard') return { singular: 'frame', plural: 'frames' };
  if (kind === 'video') return { singular: 'video', plural: 'videos' };
  if (kind === 'audio') return { singular: 'audio clip', plural: 'audio clips' };
  if (kind === 'chart') return { singular: 'chart', plural: 'charts' };
  if (kind === 'group') return { singular: 'group', plural: 'groups' };
  return { singular: 'item', plural: 'items' };
}

interface ItemMatch {
  container: string;
  itemPath: (string | number)[];
  prop: string | null;
}

function findContainerMatch(path: readonly (string | number)[]): ItemMatch | null {
  for (let i = path.length - 1; i >= 0; i--) {
    const seg = path[i];
    if (typeof seg !== 'string' || !CONTAINER_KEYS.has(seg)) continue;
    const next = path[i + 1];
    if (typeof next !== 'number' && typeof next !== 'string') continue;
    const itemPath = path.slice(0, i + 2);
    const tail = path.slice(i + 2);
    const prop = tail.length ? String(tail[tail.length - 1]) : null;
    return { container: seg, itemPath, prop };
  }
  return null;
}

interface Buckets {
  addedItems: Map<string, Noun & { count: number }>;
  removedItems: Map<string, Noun & { count: number }>;
  textTargets: Set<string>;
  renamedTargets: Set<string>;
  movedTargets: Map<string, Noun>;
  resizedTargets: Map<string, Noun>;
  flags: Set<string>;
  fields: Map<string, { category: DiffCategory; text: string }>;
}

function bumpNoun(map: Map<string, Noun & { count: number }>, noun: Noun): void {
  const existing = map.get(noun.singular);
  if (existing) existing.count++;
  else map.set(noun.singular, { ...noun, count: 1 });
}

function classifyPropChange(prop: string, targetKey: string, noun: Noun, buckets: Buckets): void {
  if (TEXT_PROPS.has(prop)) { buckets.textTargets.add(targetKey); return; }
  if (NAME_PROPS.has(prop)) { buckets.renamedTargets.add(targetKey); return; }
  if (MOVE_PROPS.has(prop)) { buckets.movedTargets.set(targetKey, noun); return; }
  if (RESIZE_PROPS.has(prop)) { buckets.resizedTargets.set(targetKey, noun); return; }
  if (BG_PROPS.has(prop)) { buckets.flags.add('background'); return; }
  if (COLOUR_PROPS.has(prop)) { buckets.flags.add('colour'); return; }
  if (TYPO_PROPS.has(prop)) { buckets.flags.add('typography'); return; }
  if (OPACITY_PROPS.has(prop)) { buckets.flags.add('opacity'); return; }
  if (STYLE_PROPS.has(prop)) { buckets.flags.add('style'); return; }
  if (FPS_PROPS.has(prop)) { buckets.flags.add('fps'); return; }
  if (TIMING_PROPS.has(prop)) { buckets.flags.add('timing'); return; }
  buckets.flags.add('details');
}

function classifyFlatField(path: readonly (string | number)[], kind: ComparisonChange['kind'], buckets: Buckets): void {
  const first = String(path[0] ?? '');
  if (!first || first.startsWith('__')) return;
  if (BG_PROPS.has(first)) { buckets.flags.add('background'); return; }
  if (FPS_PROPS.has(first)) { buckets.flags.add('fps'); return; }
  if (TIMING_PROPS.has(first)) { buckets.flags.add('timing'); return; }
  if (CANVAS_PROPS.has(first)) { buckets.flags.add('canvas'); return; }
  const label = humanizeFieldKey(first);
  const lower = first.toLowerCase();
  const category: DiffCategory = TEXT_PROPS.has(first) || lower.includes('text') || lower.includes('title') || lower.includes('headline') || lower.includes('url')
    ? 'text'
    : COLOUR_PROPS.has(first) || TYPO_PROPS.has(first) || lower.includes('color') || lower.includes('colour') || lower.includes('font')
      ? 'style'
      : lower.includes('width') || lower.includes('height') || lower.includes('size')
        ? 'canvas'
        : 'settings';
  const verb = kind === 'added' ? tRaw('{label} added', { label })
    : kind === 'removed' ? tRaw('{label} removed', { label })
      : kind === 'moved' ? tRaw('{label} moved', { label })
        : tRaw('{label} changed', { label });
  buckets.fields.set(first, { category, text: verb });
}

function formatMovedOrResized(map: ReadonlyMap<string, Noun>, verb: 'Moved' | 'Resized'): string | null {
  if (!map.size) return null;
  if (map.size === 1) {
    const noun = [...map.values()][0]!;
    return verb === 'Moved'
      ? tRaw('Moved 1 {label}', { label: noun.singular })
      : tRaw('Resized 1 {label}', { label: noun.singular });
  }
  return verb === 'Moved'
    ? tRaw('Moved {count} items', { count: map.size })
    : tRaw('Resized {count} items', { count: map.size });
}

function collectSummaryItems(buckets: Buckets): HistoryDiffItem[] {
  const out: HistoryDiffItem[] = [];
  if (buckets.textTargets.size === 1) {
    out.push({ category: 'text', text: t('Text changed') });
  } else if (buckets.textTargets.size > 1) {
    out.push({ category: 'text', text: tRaw('Text changed in {count} layers', { count: buckets.textTargets.size }) });
  }

  for (const noun of buckets.addedItems.values()) {
    const label = noun.count === 1 ? noun.singular : noun.plural;
    out.push({ category: 'items', text: tRaw('Added {count} {label}', { count: noun.count, label }) });
  }
  for (const noun of buckets.removedItems.values()) {
    const label = noun.count === 1 ? noun.singular : noun.plural;
    out.push({ category: 'items', text: tRaw('Removed {count} {label}', { count: noun.count, label }) });
  }

  if (buckets.renamedTargets.size === 1) {
    out.push({ category: 'items', text: t('Layer renamed') });
  } else if (buckets.renamedTargets.size > 1) {
    out.push({ category: 'items', text: tRaw('Renamed {count} layers', { count: buckets.renamedTargets.size }) });
  }

  const movedLine = formatMovedOrResized(buckets.movedTargets, 'Moved');
  if (movedLine) out.push({ category: 'layout', text: movedLine });

  const resizedLine = formatMovedOrResized(buckets.resizedTargets, 'Resized');
  if (resizedLine) out.push({ category: 'layout', text: resizedLine });

  if (buckets.flags.has('background')) out.push({ category: 'style', text: t('Background changed') });
  if (buckets.flags.has('colour')) out.push({ category: 'style', text: t('Colour updated') });
  if (buckets.flags.has('typography')) out.push({ category: 'style', text: t('Typography changed') });
  if (buckets.flags.has('opacity')) out.push({ category: 'style', text: t('Opacity adjusted') });
  if (buckets.flags.has('style')) out.push({ category: 'style', text: t('Style updated') });
  if (buckets.flags.has('canvas')) out.push({ category: 'canvas', text: t('Canvas size changed') });
  if (buckets.flags.has('fps')) out.push({ category: 'settings', text: t('Frame rate changed') });
  if (buckets.flags.has('timing')) out.push({ category: 'settings', text: t('Timing updated') });
  if (buckets.flags.has('details')) out.push({ category: 'settings', text: t('Details updated') });

  for (const field of buckets.fields.values()) out.push(field);

  if (out.length <= MAX_SUMMARY_ITEMS) return out;
  const hidden = out.length - (MAX_SUMMARY_ITEMS - 1);
  return [
    ...out.slice(0, MAX_SUMMARY_ITEMS - 1),
    { category: 'settings', text: hidden === 1 ? t('and 1 more change') : t('and {n} more changes', { n: hidden }) },
  ];
}

function collectWarnings(result: ComparisonResult): string[] {
  const warnings: string[] = [];
  if (result.completeness === 'partial' || result.detailsTruncated) {
    warnings.push(t('Only part of the comparison is shown. Unlisted content may differ.'));
  }
  for (const message of result.limitations) {
    if (message) warnings.push(t(message));
  }
  return warnings;
}

/** Turn a structured ComparisonResult into a calm, designer-readable summary.
 *  Never exposes confidential values or user-authored layer names before opt-in disclosure. */
export function summarizeHistoryDiff(beforeVal: unknown, afterVal: unknown, result: ComparisonResult): HistoryDiffSummary {
  const statusText = result.equality === 'different'
    ? tn('1 change found', '{n} changes found', { n: result.summary.total })
    : result.equality === 'identical-bytes' || result.equality === 'equivalent-content'
      ? t('No differences found')
      : t('Comparison incomplete');
  const warnings = collectWarnings(result);

  if (result.equality !== 'different' || !result.changes.length) {
    return { statusText, items: [], warnings };
  }

  const buckets: Buckets = {
    addedItems: new Map(),
    removedItems: new Map(),
    textTargets: new Set(),
    renamedTargets: new Set(),
    movedTargets: new Map(),
    resizedTargets: new Map(),
    flags: new Set(),
    fields: new Map(),
  };

  for (const change of result.changes) {
    const path = change.after?.path ?? change.before?.path ?? [];
    if (!path.length) continue;
    const match = findContainerMatch(path);
    if (match) {
      const targetObj = change.kind === 'removed'
        ? (readPath(beforeVal, match.itemPath) ?? readPath(afterVal, match.itemPath))
        : (readPath(afterVal, match.itemPath) ?? readPath(beforeVal, match.itemPath));
      const noun = itemNoun(match.container, targetObj);
      const key = `path:${match.itemPath.join('.')}`;
      if (!match.prop && (change.kind === 'added' || change.kind === 'removed')) {
        bumpNoun(change.kind === 'added' ? buckets.addedItems : buckets.removedItems, noun);
      } else if (!match.prop && change.kind === 'moved') {
        buckets.movedTargets.set(key, noun);
      } else if (match.prop) {
        classifyPropChange(match.prop, key, noun, buckets);
      }
      continue;
    }
    classifyFlatField(path, change.kind, buckets);
  }

  const items = collectSummaryItems(buckets);
  return { statusText, items, warnings };
}

// SPDX-License-Identifier: MPL-2.0
/**
 * The starting points a gallery card can offer (plans/226 section 4.5).
 *
 * Two overlays sit between the catalog index and every browse surface: the shipped
 * templates this person hid, and the templates they saved themselves. A hidden one
 * leaves the card's count, the About dialog's tiles and the search haystack while its
 * `?template=` link keeps working; their own join the count beside the shipped ones.
 * Both are read from the ONE profile record the gallery mount already awaits, so
 * nothing here delays the first paint.
 *
 * Every function takes the context first (the mount builds it once with
 * galleryTemplates()), so the gallery closure calls each of these in a single line
 * and no state has to be threaded through it a second time.
 */
import { t, tRaw } from '../i18n.ts';
import { defaultHiddenTemplateRefs } from '../catalog/sync.ts';
import { loadHiddenTemplates } from '../lib/hidden-templates.ts';
import { loadTemplateStart, START_BLANK } from '../lib/template-start.ts';
import { parseTemplateRef, shippedTemplateRef } from '../lib/template-ref.ts';
import type { UserTemplate } from '../lib/user-templates.ts';
import type { Profile } from '@lolly-tools/core/host-v1';
import type { GalleryHost, GalleryTool } from './gallery.ts';
import { templateChipLabel, type TemplateChip } from './gallery-tiles.ts';

/**
 * What the About dialog needs to list a tool's starting points and let the person pick
 * the one it opens with: the shipped templates they have NOT hidden, the ones they saved
 * themselves, and the live "Start with" setting. The mount owns all four, so the dialog
 * only renders them.
 */
export interface InfoTemplates {
  shipped: NonNullable<GalleryTool['templates']>;
  mine: readonly UserTemplate[];
  /** The stored setting: a TemplateRef, 'blank', or null for "ask me". */
  start: () => string | null;
  /** The setting's display name, or null when nothing is set (or it no longer resolves). */
  startName: () => string | null;
  setStart: (value: string | null) => Promise<void>;
}

export const NO_INFO_TEMPLATES: InfoTemplates = {
  shipped: [], mine: [], start: () => null, startName: () => null, setStart: async () => {},
};

/** The mount's template state: both overlays, plus what the surfaces read them against. */
export interface GalleryTemplates {
  readonly host: GalleryHost;
  /** The LIVE profile object the mount awaited; the shared handlers mutate it in place. */
  readonly profile: Profile;
  readonly own: readonly UserTemplate[];
  readonly ownByTool: Map<string, UserTemplate[]>;
  readonly hidden: Set<string>;
  readonly toolById: Map<string, GalleryTool>;
  /** The mounted view element, so a card's line can be repainted in place. */
  readonly root: HTMLElement;
}

/** Build the context once per mount, from the profile and template list already read. */
export function galleryTemplates(
  host: GalleryHost,
  profile: Profile,
  own: readonly UserTemplate[],
  toolById: Map<string, GalleryTool>,
  root: HTMLElement,
): GalleryTemplates {
  const hiddenTemplates = loadHiddenTemplates(profile, defaultHiddenTemplateRefs());
  const ownByTool = new Map<string, UserTemplate[]>();
  for (const tpl of own) {
    const list = ownByTool.get(tpl.toolId);
    if (list) list.push(tpl); else ownByTool.set(tpl.toolId, [tpl]);
  }
  return { host, profile, own, ownByTool, hidden: hiddenTemplates, toolById, root };
}

/** This tool's shipped templates, minus the ones this person hid. */
export function shippedTemplatesOf(gt: GalleryTemplates, tool: GalleryTool): NonNullable<GalleryTool['templates']> {
  return (tool.templates ?? []).filter(tp => !gt.hidden.has(shippedTemplateRef(tool.id, tp.id)));
}

export function myTemplatesOf(gt: GalleryTemplates, toolId: string): readonly UserTemplate[] {
  return gt.ownByTool.get(toolId) ?? [];
}

/**
 * The name of this tool's "Start with", or null for "ask me". Reads the LIVE profile
 * object (saveTemplateStart mutates the cached record), so the About dialog's chip and
 * the card line agree the moment either changes one. A setting whose template no longer
 * resolves reads as null here, and the card falls back to its count. The fresh-open
 * ladder clears the stale pointer for real the next time the tool opens.
 */
export function startWithName(gt: GalleryTemplates, toolId: string): string | null {
  const start = loadTemplateStart(gt.profile, toolId);
  if (!start) return null;
  if (start === START_BLANK) return t('Blank');
  const ref = parseTemplateRef(start, { toolId });
  if (ref?.kind === 'user') return gt.own.find(x => x.id === ref.id)?.name ?? null;
  if (ref?.kind === 'shipped') {
    return gt.toolById.get(ref.toolId)?.templates?.find(tp => tp.id === ref.id)?.name ?? null;
  }
  return null;
}

/** The card's quiet starting-point line: what it starts with, else how many there are.
 *  This is the full wording; the card shows it short (templateChip) and reads it whole. */
export function templateLine(gt: GalleryTemplates, tool: GalleryTool): string {
  const name = startWithName(gt, tool.id);
  if (name) return tRaw('Starts with {name}', { name });
  const n = shippedTemplatesOf(gt, tool).length + myTemplatesOf(gt, tool.id).length;
  return n === 0 ? '' : n === 1 ? t('1 template') : tRaw('{n} templates', { n });
}

/**
 * The card's starting-point chip: a document glyph and the short form of the line, the
 * template's name when the person set a "Start with", else the count. `label` is the
 * whole line, for the tooltip and the accessible name. Null when the line says nothing.
 */
export function templateChip(gt: GalleryTemplates, tool: GalleryTool): TemplateChip | null {
  const label = templateLine(gt, tool);
  if (!label) return null;
  const name = startWithName(gt, tool.id);
  return { short: name ?? String(shippedTemplatesOf(gt, tool).length + myTemplatesOf(gt, tool.id).length), label };
}

/** Repaint one card's chip in place after a "Start with" changes under the About dialog. */
export function refreshTemplateLine(gt: GalleryTemplates, toolId: string): void {
  const tool = gt.toolById.get(toolId);
  if (!tool) return;
  const sel = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(toolId) : toolId;
  const card = gt.root.querySelector<HTMLElement>(`.gtile[data-tool-id="${sel}"]`);
  // Every available tool card carries the chip, hidden when it has nothing to say.
  const el = card?.querySelector<HTMLElement>('.gtile-cap > .gtile-tpl');
  if (!el) return;
  const chip = templateChip(gt, tool);
  el.hidden = !chip;
  if (!chip) { el.removeAttribute('title'); el.removeAttribute('aria-label'); return; }
  // Set as TEXT: a template name is the person's own words.
  el.querySelector<HTMLElement>('.gtile-tpl-n')!.textContent = chip.short;
  el.title = chip.label;
  el.setAttribute('aria-label', templateChipLabel(tool, chip));
}

/**
 * The About dialog's view of one tool, built at open time. `setStart` writes through the
 * shared handler (lib/template-actions.ts) and repaints the card behind the dialog.
 */
export function infoTemplates(gt: GalleryTemplates, toolId: string): InfoTemplates {
  const tool = gt.toolById.get(toolId);
  return {
    shipped: tool ? shippedTemplatesOf(gt, tool) : [],
    mine: myTemplatesOf(gt, toolId),
    start: () => loadTemplateStart(gt.profile, toolId),
    startName: () => startWithName(gt, toolId),
    async setStart(value) {
      const { setStartWith } = await import('../lib/template-actions.ts');
      await setStartWith(gt.host, toolId, value);
      refreshTemplateLine(gt, toolId);
    },
  };
}

/** One mount's arm of the gallery motion previews: re-armed on every full paint. */
export interface TemplateMotionHandle {
  /** Arm the motion previews in a freshly painted grid (a null grid arms nothing). */
  arm: (grid: HTMLElement | null) => void;
  /** Stop any active preview playback immediately without tearing down the arm. */
  stop: () => void;
  destroy: () => void;
}

/**
 * Motion previews for the gallery grid (plan 420). Uses the dedicated
 * gallery-motion-player module with one active player per visible shell,
 * desktop hover dwell, explicit Play/Pause/Replay/Open controls, and lazy
 * template loading only on playback intent.
 */
export function templateMotionPreviews(
  host: GalleryHost,
  openExample?: (toolId: string, exIndex: number, tile?: HTMLElement | null) => Promise<void>,
): TemplateMotionHandle {
  let handle: import('./gallery-motion-player.ts').GalleryMotionHandle | undefined;
  let epoch = 0;
  const onOpenExample = openExample
    ? (href: string, slide: HTMLElement): void => {
        const tile = slide.closest<HTMLElement>('.gtile');
        const raw = slide.dataset.exIndex;
        if (tile?.dataset.toolId && raw !== undefined && !Number.isNaN(Number(raw))) {
          void openExample(tile.dataset.toolId, Number(raw), tile);
        } else {
          window.location.hash = href;
        }
      }
    : undefined;
  return {
    arm(grid) {
      handle?.destroy();
      handle = undefined;
      const mine = ++epoch;
      if (!grid?.querySelector('[data-motion-template], [data-motion]')) return;
      const root = grid;
      void import('./gallery-motion-player.ts').then(({ armGalleryMotion }) => {
        if (!root.isConnected || mine !== epoch) return;
        handle = armGalleryMotion(root, {
          host,
          toolId: 'design',
          onOpenExample,
          async loadTemplate(id) {
            const { fetchTemplateFile } = await import('./template-chooser.ts');
            const file = await fetchTemplateFile('design', id);
            return file?.motion ? { values: file.values, motion: file.motion } : null;
          },
        });
      });
    },
    stop() { handle?.stop(); },
    destroy() { epoch++; handle?.destroy(); handle = undefined; },
  };
}

/**
 * The template side of a tool's search haystack. Search-only, like tags: a shipped
 * template this person hid drops out of it with the tile, and the templates they saved
 * themselves are in it, so "quarterly" finds Chart through their own Quarterly template.
 * A template's presets (plans/142) carry their names in too.
 */
export function templateSearchTerms(gt: GalleryTemplates, tool: GalleryTool): Array<string | undefined> {
  return [
    ...shippedTemplatesOf(gt, tool).flatMap(tp => [tp.name, tp.category, tp.description,
      ...(tp.presets ?? []).map(p => p.name)]),
    ...myTemplatesOf(gt, tool.id).flatMap(tp => [tp.name, tp.description]),
  ];
}

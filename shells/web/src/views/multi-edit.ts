// SPDX-License-Identifier: MPL-2.0
/**
 * Multi-edit - 2–8 saved sessions edited side by side (#/multi?s=slot,slot…).
 *
 * The batch grid (/pro) stays the power path for large render queues; this view
 * is the *editing* counterpart for a small, manageable selection: a grid of live
 * canvases (one engine runtime per session - the same createRuntime → hydrate →
 * paint path as the single-tool view) and ONE combined sidebar:
 *
 *   • "Shared" - a collapsible card of every input declared (same id, same type,
 *     same constraints - the /pro column-merge rule) by 2+ of the selected
 *     sessions. Editing a shared control fans the value out to every session
 *     that declares the input, live.
 *   • One collapsed card per session with ALL of its own inputs - rendered by
 *     the SAME renderInputs/syncInputs the tool sidebar uses (full fidelity:
 *     asset pickers, blocks, colour fields) - plus a condensed export block
 *     (format + width/height/unit/dpi + download; no copy/save/share tiers), with
 *     the design system's own sizes above the size fields when it lists any.
 *   • A search field that filters controls across every card.
 *
 * Under 900 px the sidebar is a bottom sheet and the header keeps one row: the
 * title shortens with an ellipsis, Save all and Download all draw as icons, and the
 * other header actions move into one More menu.
 *
 * Clicking a canvas opens + scrolls to that session's card. "Save all" writes
 * every session back to its slot; "Download all" renders each through the same
 * offscreen export path the batch grid uses (pro/render-export.renderRowToBlob).
 *
 * Reuse, not reinvention: controls come from tool-inputs.ts, canvas lifecycle
 * from render-lifecycle/scope-css/embed, session storage from bridge/state, and
 * the shared-input rule from pro/model.constraintSignature.
 *
 * Each session keeps its own theme choices (`__tokenSelection`: light or dark, a
 * colourway). The seed hands them to that cell's runtime and Save writes them back
 * (lib/multi-edit-lazy.ts). The cell's brand variables are painted from a host scoped
 * to them, as the tool view paints its canvas, composed children inherit them, and
 * Send to Print Sheet carries them (plans/319 A6). Before, every cell's canvas drew
 * in the app's own colours whatever its session was saved in.
 */
import { rowPicture } from '../lib/session-picture.ts';
import { previewImg, type PictureSource } from '../components/preview-image.ts';
import type { SessionPreviewRef } from '../bridge/preview-store.ts';
import { updateRouteParams } from '../lib/url-state.ts';
import '../styles/parts/tool.css';        // .tool-inputs control styles (shared chunk with the tool view)
import '../styles/parts/multi-edit.css';
import { UNITS, annotateTemplate, buildInputModel, savedCommunication } from '@lolly/engine';
import { resolveCanvasAnnotations } from '../lib/canvas-annotations.ts';
import { mountMultiEditPages } from '../lib/multi-edit-pages.ts';
import { mountMultiEditFocus, type MultiEditFocusController } from './multi-edit-focus.ts';
import { mountMultiEditMedia } from './multi-edit-media.ts';
import { mountMultiEditPresence, type MultiEditPresenceController } from './multi-edit-presence.ts';
import { setPendingToolSeed } from '../lib/drop-router.ts';
import { navigateTo } from '../nav.ts';
import { createToolRuntime as createRuntime } from '../lib/mount-runtime.ts';
import { getTool, chooseFormat, isExportable } from '../bridge/tool-loader.ts';
import { createNetAPI } from '../bridge/net.ts';
import { neutralizeEmbeds, hydrateEmbeds } from '../bridge/embed.ts';
import { namespaceInlinedSvgIds } from '../bridge/svg-inline-ids.ts';
import { runTemplateScripts } from '../lib/render-lifecycle.ts';
import { attachCanvasCommit } from '../lib/canvas-commit.ts';
import { scopeCss, scopeTemplateStyles } from '../lib/scope-css.ts';
import { syncInputs } from './tool-inputs.ts';
import { escape } from '../utils.ts';
import { announce } from '../a11y.ts';
import { t, tRaw, tn } from '../i18n.ts';
import { fold, tokenize, scoreHaystack } from '../lib/search/match.ts';
import { langFabHtml, attachLangMenu } from '../components/lang-menu.ts';
import { mountProfileFab } from '../components/profile-menu.ts';
import { mountZoomHud } from '../components/zoom-hud.ts';
import { startBatchExport } from '../lib/batch-job.ts';
import { MULTI_EDIT_MIN, MULTI_EDIT_MAX } from '../lib/multi-edit-limits.ts';
import { memberSaveValues, applySharedEdit, memberSelection, runtimeSaveValues, sessionSaveData, sessionSeedValues } from '../lib/multi-edit-lazy.ts';
import { applySharedDesignFieldEdit, findSharedDesignFields, memberDesignFields, sharedDesignFieldModel } from '../lib/multi-edit-design-fields.ts';
import { createSinglePreviewer } from '../lib/multi-edit-single.ts';
import { printSheetCellUrl } from '../lib/print-sheet-cell.ts';
import { setupMobileSheet } from '../lib/mobile-sheet.ts';
import { mountMemberTokenActions, mountSharedTokenActions } from '../lib/multi-edit-token-links.ts';
import { mountBodyPopover } from '../components/body-popover.ts';
import { icon } from '../lib/icons.ts';
import { brandSizeGroups, type BrandSizeOption } from '../lib/brand-sizes.ts';

import type { WebToolHost, PanelEl } from './tool.ts';
import type { InputModelItem, InputValue, InputSpec } from '../../../../engine/src/inputs.js';
import type { LoadedTool } from '../../../../engine/src/loader.js';
import type { Runtime } from '../../../../engine/src/runtime.js';
import type { Unit } from '../../../../engine/src/units.js';
import type { SavedStateData, WebStateAPI } from '../bridge/state.ts';
import { backPillHtml, mountBackPill } from '../components/back-pill.ts';
import { mountEmoji } from './emoji-mount.ts';
import { getInputPolicy, notifyToolInputMount } from '../lib/input-policy.ts';
import { applyBrandVars } from '../brand-vars.ts';
import { themedHost } from '../lib/document-theme.ts';
import { withComposeSelection } from '../lib/theme-choices.ts';

interface ViewElement extends HTMLElement { _cleanup?: () => void; }

/** One mounted session: its record, tool, runtime and per-cell paint state. */
interface Member {
  slot: string;
  label: string;
  toolName: string;
  tool: LoadedTool;
  /** Created LAZILY - null until this cell nears the viewport (or its card opens, or
   *  it leads a shared input). `values` stays the authoritative session state until
   *  then, so a cell whose runtime is never built still saves/exports correctly. */
  runtime: Runtime | null;
  /** In-flight createRuntime, so concurrent ensureRuntime() calls dedupe to one. */
  creating: Promise<Runtime> | null;
  data: SavedStateData;
  /** The session's live input values: the createRuntime seed, and - while a cell is
   *  un-created - the buffer a fanned-out shared edit writes into so it is present when
   *  the runtime is finally built. Once the runtime exists, IT is authoritative. */
  values: Record<string, InputValue>;
  /** The session's stored picture (a reference, or a legacy data URL), kept as it
   *  is when this view saves the session. */
  picture: SessionPreviewRef | string | null;
  /** The list row the picture is read from (components/preview-image.ts). */
  pictureRow: PictureSource;
  canvasEl: HTMLElement;
  /** Rescale this cell's canvas to its freshly-rendered aspect (set in the cell loop). */
  fit: () => void;
  /** The stored-thumbnail placeholder, dropped once the live canvas has real content. */
  thumbEl: HTMLElement | null;
  panelEl: PanelEl;
  panelModel: InputModelItem[] | null;
  lastPainted: string | null;
  paintRaf: number;
  renderGen: number;
  dirty: boolean;
  /** Within the IntersectionObserver's margin - live paints only while true; a far
   *  cell freezes on its last frame and repaints on approach (needsPaint). */
  near: boolean;
  /** The runtime emitted while this cell was frozen far off-screen - repaint on approach. */
  needsPaint: boolean;
}

const MIN_SEL = MULTI_EDIT_MIN;
const MAX_SEL = MULTI_EDIT_MAX;

// Preview-zoom bounds. Card width is a single CSS var on the grid; auto-fill
// reflows the columns to fit. Each press multiplies/divides by ZOOM_STEP ("a few
// factors"); "Fit" jumps to the largest size at which every design still fits the
// viewport. Persisted per-browser so a chosen size survives revisits.
const ZOOM_MIN = 160;
const ZOOM_MAX = 1100;
const ZOOM_STEP = 1.25;
const ZOOM_KEY = 'me-zoom-cardw';

const svg = (inner: string): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
const ZOOM_OUT_ICON = svg('<line x1="5" y1="12" x2="19" y2="12"/>');
const ZOOM_IN_ICON = svg('<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>');
const FIT_ICON = svg('<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>');

const num = (v: unknown): number | undefined => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : undefined;
};

export async function mountMultiEdit(viewEl: ViewElement, host: WebToolHost, params: string): Promise<void> {
  // Titles the tab AND labels this view for the next view's back pill (lib/back-nav.ts).
  document.title = tRaw('{name} - Lolly', { name: t('Multi-edit') });
  const slots = (new URLSearchParams(params).get('s') ?? '')
    .split(',').map(s => decodeURIComponent(s.trim())).filter(Boolean);
  // The Projects folder this multi-edit was opened from (`#/multi?s=…&from=<id>`),
  // the "Save all" project picker's default. Absent when opened from the Tools gallery
  // ("Make copies…"), where the copies are loose and there IS no current project - the
  // case this picker exists to solve.
  const originFolderId = new URLSearchParams(params).get('from') || null;

  const fail = (msg: string): void => {
    viewEl.innerHTML = `
      <div class="me-error">
        <p>${escape(msg)}</p>
        <a class="btn" href="#/p">${escape(t('Back to Projects'))}</a>
      </div>`;
  };
  if (slots.length < MIN_SEL || slots.length > MAX_SEL) {
    // Say HOW to get here, not just the constraint (plans/142 W5): this view is
    // reached from a Projects selection, and a bare/bookmarked #/multi was a
    // dead end that named a rule with no door.
    const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    fail(coarse
      ? tRaw('Multi-edit works on {min}–{max} saved sessions. In Projects, press and hold a session to select, tap more sessions, then choose “Edit together”.', { min: MIN_SEL, max: MAX_SEL })
      : tRaw('Multi-edit works on {min}–{max} saved sessions - got {count}. In Projects, select the sessions (Cmd/Ctrl-click), then choose “Edit together”.', { min: MIN_SEL, max: MAX_SEL, count: slots.length }));
    return;
  }

  // ── Load sessions + tools (NO runtimes yet) ────────────────────────────────
  // The web shell's state surface (list() with thumbs, typed load()) - HostV1's
  // StateAPI is the narrow portable contract, this view is web-only.
  //
  // Deliberately cheap: this resolves each session's record + tool manifest only.
  // createRuntime is the expensive half (it runs the tool's onInit hook and resolves
  // its asset refs - real network for photos/logos), so it's deferred until AFTER the
  // grid is on screen; doing it here left the whole view blank for the length of the
  // loop, which scales with the selection (up to 8). Each session's stored thumbnail
  // carries first paint instead - see cellHtml + the hydrate loop below.
  const state = host.state as unknown as WebStateAPI;
  const entries = await state.list();
  const bySlot = new Map(entries.map(e => [e.slot, e]));
  const loadedRecords = await Promise.all(
    slots.map(async (slot) => ({ slot, entry: bySlot.get(slot), data: await state.load(slot) })),
  );
  // Deduplicate tool loads and clone before annotating so the shared getTool() cache
  // is never mutated across members or revisits.
  const toolCache = new Map<string, Promise<LoadedTool>>();
  const loadAnnotatedTool = (toolId: string): Promise<LoadedTool> => {
    const cached = toolCache.get(toolId);
    if (cached) return cached;
    const p = getTool(toolId).then((base) => ({
      ...base,
      template: annotateTemplate(base.template, (base.manifest.inputs ?? []).map(inp => inp.id)),
    }));
    toolCache.set(toolId, p);
    return p;
  };
  const members: Member[] = [];
  for (const { slot, entry, data } of loadedRecords) {
    if (!entry || !data) { fail('A selected session no longer exists.'); return; }
    const toolId = String(data.__toolId ?? entry.toolId ?? '');
    let tool: LoadedTool;
    try { tool = await loadAnnotatedTool(toolId); }
    catch { fail(`The tool "${toolId}" for one session isn't in this catalog.`); return; }
    // Inputs plus the token context, so each session renders in its own theme choices.
    const values = sessionSeedValues(data);
    members.push({
      slot,
      label: String(entry.label || data.__label || tool.manifest.name || toolId),
      toolName: tool.manifest.name ?? toolId,
      tool, data, values,
      // Runtime is built lazily (ensureRuntime) - never eagerly for all cells.
      runtime: null,
      creating: null,
      picture: rowPicture(entry),
      pictureRow: { preview: entry.preview, thumb: entry.thumb, slot, toolId },
      canvasEl: null as unknown as HTMLElement,
      fit: () => { /* set in the cell loop */ },
      thumbEl: null,
      panelEl: null as unknown as PanelEl,
      panelModel: null,
      lastPainted: null,
      paintRaf: 0,
      renderGen: 0,
      dirty: false,
      near: false,
      needsPaint: false,
    });
  }
  // Announce the mount to the generic input-policy seam, as the tool view does:
  // a governed instance installs every tool's policy on that signal, so each
  // card's sidebar (and the shared panel, when every card is one tool) reads it.
  if (members[0]) notifyToolInputMount(members[0].tool.manifest.id);
  // The shared panel edits every card at once, so it is governed only when the
  // cards are all one tool; a mixed selection keeps the shared panel ungoverned
  // and each card's own panel governed by its own tool.
  const sharedToolId = new Set(members.map((m) => m.tool.manifest.id)).size === 1 ? members[0]?.tool.manifest.id : undefined;

  // ── Shared inputs: same id + same type + same constraints on 2+ sessions ───
  // The /pro grid's column-merge rule (pro/model.deriveColumns), recomputed per
  // SESSION rather than per tool so two sessions of the same tool still share.
  const { constraintSignature } = await import('../pro/model.ts');
  interface SharedEntry { id: string; lead: Member; count: number; }
  const shared: SharedEntry[] = [];
  {
    const byId = new Map<string, { decl: InputSpec; members: Member[]; sigs: Set<string> }>();
    for (const m of members) {
      for (const input of (m.tool.manifest.inputs ?? []) as InputSpec[]) {
        if (!input || typeof input.id !== 'string') continue;
        if ((input as { group?: string }).group === 'export') continue; // sheet-owned, not sidebar inputs
        const cur = byId.get(input.id);
        if (!cur) byId.set(input.id, { decl: input, members: [m], sigs: new Set([constraintSignature(input)]) });
        else { cur.members.push(m); cur.sigs.add(constraintSignature(input)); }
      }
    }
    for (const [id, col] of byId) {
      if (col.members.length < 2) continue;
      if (new Set(col.members.map(m => (m.tool.manifest.inputs ?? []).find(i => i.id === id)?.type)).size !== 1) continue;
      if (col.sigs.size !== 1) continue;
      shared.push({ id, lead: col.members[0]!, count: col.members.length });
    }
  }
  const sharedMembersOf = (id: string): Member[] =>
    members.filter(m => (m.tool.manifest.inputs ?? []).some(i => i.id === id));
  const sharedDesign = findSharedDesignFields(members, new Set(shared.map(s => s.id)));
  const sharedCount = shared.length + sharedDesign.length;

  // ── Markup ──────────────────────────────────────────────────────────────────
  const cellHtml = (m: Member, i: number): string => {
    const w = m.tool.manifest.render?.width ?? 800;
    const h = m.tool.manifest.render?.height ?? 600;
    const single = !!m.tool.manifest.singleInstance;
    return `
      <figure class="me-cell${single ? ' is-single' : ''}" data-me-cell="${i}" tabindex="0" role="button"
        aria-label="${escape(single ? tRaw('Show the inputs for {label}, or click the preview to interact with it', { label: m.label }) : tRaw('Show the inputs for {label}', { label: m.label }))}">
        <div class="me-stage" style="aspect-ratio:${w} / ${h}">
          ${previewImg(m.pictureRow, `class="me-thumb" data-me-thumb="${i}" alt="" aria-hidden="true"`)}
          <div class="me-scale" data-me-scale="${i}" style="width:${w}px;height:${h}px">
            <div class="me-canvas" id="me-c${i}"></div>
          </div>
          ${single ? `<span class="me-live-hint" aria-hidden="true">${escape(t('Click to interact'))}</span>` : ''}
        </div>
        <figcaption class="me-cap">
          <span class="me-cap-label"><span class="me-dirty-dot" data-me-dirty-cell="${i}" hidden aria-label="${escape(t('Unsaved changes'))}" title="${escape(t('Unsaved changes'))}"></span>${escape(m.label)}</span>
          <span class="me-cap-tool">${escape(m.toolName)}</span>
        </figcaption>
      </figure>`;
  };

  const exportBlockHtml = (m: Member, i: number): string => {
    const formats = (m.tool.manifest.render?.formats ?? []).filter(f => f !== 'html');
    const fmt = chooseFormat(m.tool.manifest, String(m.data.__export_format ?? '') || undefined);
    const w = String(m.data.__export_width ?? '');
    const h = String(m.data.__export_height ?? '');
    const unit = String(m.data.__export_unit ?? 'px');
    const dpi = String(m.data.__export_dpi ?? '');
    if (!isExportable(m.tool.manifest)) {
      return `<div class="me-export me-export--readonly" data-me-export="${i}">
        <span class="me-export-note">${t('This tool is render-only - it has no file export.')}</span>
        <button type="button" class="btn me-open-full" data-me-open="${i}" title="${escape(t('Open this design in its full editor'))}">${t('Open')}</button>
      </div>`;
    }
    // The design system's sizes, the same select and words as the single tool's export
    // panel (views/tool-actions/markup.ts). Hidden until a size set is read (the sizes
    // block further down), and absent for a tool whose size is not the person's to set.
    const sizes = m.tool.manifest.render?.dims === false ? '' : `
        <label class="me-exp-field me-exp-sizes" data-me-sizes hidden>${t('Sizes')}
          <select class="field-select field-select--sm" data-me-size="${i}" aria-label="${escape(t('Sizes from the design system'))}"><option value="">${escape(t('Choose a size'))}</option></select>
        </label>`;
    return `
      <div class="me-export" data-me-export="${i}">
        <span class="me-export-label">${t('Export')}</span>${sizes}
        <label class="me-exp-field">${t('Format')}
          <select class="field-select field-select--sm field-select--auto" data-me-fmt="${i}">${formats.map(f => `<option value="${escape(f)}"${f === fmt ? ' selected' : ''}>${escape(f.toUpperCase())}</option>`).join('')}</select>
        </label>
        <label class="me-exp-field">${t('W')} <input type="number" class="field-input field-input--sm" min="1" inputmode="numeric" placeholder="${escape(t('auto'))}" data-me-w="${i}" value="${escape(w)}"></label>
        <label class="me-exp-field">${t('H')} <input type="number" class="field-input field-input--sm" min="1" inputmode="numeric" placeholder="${escape(t('auto'))}" data-me-h="${i}" value="${escape(h)}"></label>
        <label class="me-exp-field">${t('Unit')}
          <select class="field-select field-select--sm field-select--auto" data-me-unit="${i}">${UNITS.map(u => `<option value="${u}"${u === unit ? ' selected' : ''}>${u}</option>`).join('')}</select>
        </label>
        <label class="me-exp-field me-exp-dpi" ${unit === 'px' ? 'hidden' : ''}>${t('DPI')} <input type="number" class="field-input field-input--sm" min="1" inputmode="numeric" placeholder="300" data-me-dpi="${i}" value="${escape(dpi)}"></label>
        <button type="button" class="btn me-open-full" data-me-open="${i}" title="${escape(t('Open this design in its full editor'))}">${t('Open')}</button>
        <button type="button" class="btn me-download" data-me-download="${i}" data-sfx="whoosh">${t('Download')}</button>
      </div>`;
  };

  // Header actions: Save all and Download all carry an icon beside their label span.
  // The wide header draws the label and no icon; the phone header draws the icon and
  // keeps the label for assistive tech, and the More button, drawn on a phone only,
  // lists the actions the phone header leaves out (multi-edit.css).
  viewEl.innerHTML = `
    <div class="me-layout">
      <header class="me-head">
        ${backPillHtml({ class: 'me-back', iconOnly: true })}
        <h1 class="me-title">${t('Multi-edit')} <span class="me-count">${t('{n} designs', { n: members.length })}</span></h1>
        <div class="me-head-actions">
          <button type="button" class="btn" data-me-saveall data-sfx="save" aria-label="${escape(t('Save all'))}">${icon('save')}<span class="me-head-label">${t('Save all')}</span></button>
          <button type="button" class="btn" data-me-tosheet data-sfx="whoosh" title="${escape(t('Lay every design out on a printable sheet, n-up, to cut apart'))}">${t('Send to Print Sheet')}</button>
          <button type="button" class="btn" data-me-tobatch data-sfx="whoosh" title="${escape(t('Save your edits, then open every design as a row in the batch sheet'))}">${t('Batch grid')}</button>
          <button type="button" class="btn me-primary" data-me-downloadall data-sfx="whoosh" aria-label="${escape(t('Download all'))}">${icon('download')}<span class="me-head-label">${t('Download all')}</span></button>
          <button type="button" class="btn me-more" data-me-more aria-haspopup="menu" aria-expanded="false"
            aria-label="${escape(t('More actions'))}" title="${escape(t('More actions'))}">${icon('menuDots')}</button>
          ${langFabHtml()}
        </div>
      </header>
      <div class="me-body">
        <aside class="me-sidebar" aria-label="${escape(t('Combined inputs'))}">
          <button type="button" class="me-sheet-grip" aria-label="${escape(t('Drag to resize the inputs, tap to expand'))}"></button>
          <div class="me-search">
            <input type="search" placeholder="${escape(t('Filter inputs…'))}" aria-label="${escape(t('Filter inputs'))}" data-me-search>
          </div>
          <details class="me-card me-card--shared" data-me-shared-card ${sharedCount ? 'open' : ''} ${sharedCount ? '' : 'hidden'}>
            <summary><span class="me-card-title">${t('Shared')}</span><span class="me-card-count">${tn('1 input · applies to every design', '{n} inputs · applies to every design', { n: sharedCount })}</span></summary>
            <div class="tool-inputs me-inputs" data-me-shared-panel></div>
          </details>
          ${members.map((m, i) => `
          <details class="me-card" data-me-card="${i}">
            <summary><span class="me-card-title"><span class="me-dirty-dot" data-me-dirty-card="${i}" hidden aria-label="${escape(t('Unsaved changes'))}" title="${escape(t('Unsaved changes'))}"></span>${escape(m.label)}</span><span class="me-card-count">${escape(m.toolName)}</span></summary>
            <div class="tool-inputs me-inputs" data-me-panel="${i}"></div>
            ${exportBlockHtml(m, i)}
          </details>`).join('')}
        </aside>
        <div class="me-gridwrap">
          <div class="me-gridbar">
            <div class="me-zoom" data-me-zoom></div>
          </div>
          <div class="me-grid" data-me-grid>
            ${members.map(cellHtml).join('')}
          </div>
        </div>
      </div>
    </div>`;

  const cleanups: Array<() => void> = [];

  // singleInstance tools (WebGL / window-global) can't run N live copies in one document
  // (the later cell's script disposes the earlier ones). Their cells render sequential
  // still previews through the export path instead of live canvases.
  const previewer = createSinglePreviewer(host);
  cleanups.push(() => previewer.dispose());

  cleanups.push(attachLangMenu(viewEl.querySelector<HTMLElement>('.lang-fab'), host));
  // The profile FAB every other nav-less view carries (dashboard, convert, valid…);
  // it supersedes the header's lang fab (overrides.css hides .lang-fab beside it).
  mountProfileFab(viewEl.querySelector('.me-head-actions'), host);
  mountBackPill(viewEl);

  // The header's real height as --me-head-h, for what sticks below it on a phone
  // (multi-edit.css). Measured, not assumed: the row follows the touch target and
  // the type size, so a fixed offset let the zoom bar slide under the header.
  {
    const layoutEl = viewEl.querySelector<HTMLElement>('.me-layout');
    const headEl = viewEl.querySelector<HTMLElement>('.me-head');
    if (layoutEl && headEl) {
      const measureHead = (): void => { layoutEl.style.setProperty('--me-head-h', `${headEl.offsetHeight}px`); };
      const headRO = new ResizeObserver(measureHead);
      headRO.observe(headEl, { box: 'border-box' });
      measureHead();
      cleanups.push(() => headRO.disconnect());
    }
  }

  // The phone header's More menu: the header actions that are offered but not drawn
  // (multi-edit.css leaves them out under 900 px), each pressing the real button so
  // it keeps its one click path below. The same pattern as Design System Setup's More
  // menu (views/start/bar.ts), on the shared body popover.
  {
    const trigger = viewEl.querySelector<HTMLButtonElement>('[data-me-more]');
    const actions = viewEl.querySelector<HTMLElement>('.me-head-actions');
    if (trigger && actions) {
      const menu = mountBodyPopover(trigger, (el, popover) => {
        el.replaceChildren();
        let first: HTMLElement | null = null;
        for (const btn of actions.querySelectorAll<HTMLButtonElement>('button.btn:not([data-me-more])')) {
          if (btn.hidden || getComputedStyle(btn).display !== 'none') continue;
          const row = document.createElement('button');
          row.type = 'button';
          row.className = 'profile-menu-item';
          row.setAttribute('role', 'menuitem');
          row.textContent = btn.textContent?.trim() ?? '';
          row.addEventListener('click', () => { popover.close(true); btn.click(); });
          el.append(row);
          first ??= row;
        }
        return first;
      }, { className: 'profile-menu me-more-menu', role: 'menu', ariaLabel: t('More actions'), menuNavigation: true });
      const onMore = (): void => { if (menu.isOpen()) menu.close(true); else menu.open(); };
      trigger.addEventListener('click', onMore);
      // Widening past the phone layout takes the More button away; its menu goes too.
      const phone = window.matchMedia('(max-width: 900px)');
      const onPhone = (): void => { if (!phone.matches) menu.close(); };
      phone.addEventListener('change', onPhone);
      cleanups.push(() => { trigger.removeEventListener('click', onMore); phone.removeEventListener('change', onPhone); menu.close(); });
    }
  }

  // Mobile: the inputs become a bottom sheet dragged over the grid (the same
  // draggable split the tool view uses - lib/mobile-sheet), so the list can be
  // pulled up to fill the screen or down to a peek strip. Desktop is untouched:
  // the grip is display:none and the sheet vars are only read under the media query.
  {
    const meBody = viewEl.querySelector<HTMLElement>('.me-body');
    const meSidebar = viewEl.querySelector<HTMLElement>('.me-sidebar');
    const meGrip = viewEl.querySelector<HTMLElement>('.me-sheet-grip');
    if (meBody && meSidebar && meGrip) {
      const sheet = setupMobileSheet(meBody, meSidebar, meGrip, {
        anchor: 'bottom', mq: '(max-width: 900px)', initial: 'half',
        names: { heightVar: '--me-sheet-h', stateAttr: 'data-me-sheet', peekVar: '--me-peek-h', draggingClass: 'is-me-sheet-dragging', headerSel: '.me-sheet-grip' },
      });
      cleanups.push(() => sheet.teardown());
    }
  }

  // Declared ahead of everything: runtime.subscribe emits synchronously, so
  // scheduleSidebar (hoisted fn) runs before the sidebar block below is reached.
  let sidebarRaf = 0;
  let presenceCtl: MultiEditPresenceController | null = null;
  const syncDirtyUi = (): void => {
    const dirtySlots: string[] = [];
    members.forEach((m, i) => {
      if (m.dirty) dirtySlots.push(m.slot);
      viewEl.querySelector<HTMLElement>(`[data-me-dirty-cell="${i}"]`)?.toggleAttribute('hidden', !m.dirty);
      viewEl.querySelector<HTMLElement>(`[data-me-dirty-card="${i}"]`)?.toggleAttribute('hidden', !m.dirty);
    });
    const saveLabel = viewEl.querySelector<HTMLElement>('[data-me-saveall] .me-head-label');
    if (saveLabel) {
      saveLabel.textContent = dirtySlots.length
        ? tRaw('Save all · {n} unsaved', { n: dirtySlots.length })
        : t('Save all');
    }
    presenceCtl?.setDirtySlots(dirtySlots);
  };
  const onBeforeUnload = (e: BeforeUnloadEvent): void => {
    if (members.some(m => m.dirty)) {
      e.preventDefault();
      e.returnValue = '';
    }
  };
  window.addEventListener('beforeunload', onBeforeUnload);
  cleanups.push(() => window.removeEventListener('beforeunload', onBeforeUnload));

  // ── Lazy runtimes + viewport-gated paint ────────────────────────────────────
  // Runtimes are NOT created up front. createRuntime runs the tool's onInit and
  // resolves its asset refs (real network), so building all N eagerly - as this view
  // used to (capped at 8) - put the whole selection's boot on the critical path and
  // its memory in play at once. Instead each cell's runtime is built the moment the
  // cell nears the viewport (ensureRuntime, via the IntersectionObserver below); a
  // cell far off-screen stays a stored thumbnail until then, and once painted it
  // FREEZES on its last frame (needsPaint) and repaints only on approach. This is
  // what lets the grid hold many designs (MULTI_EDIT_MAX) at a paint cost that tracks
  // what's on screen, not the selection size. `m.values` stays authoritative until a
  // runtime exists, so a never-created cell still saves/exports correctly.

  // The ONE singleInstance cell currently LIVE (real interactive canvas), or null (all
  // still previews). They share window globals + the WebGL context cap, so at most one
  // holds live tool DOM at a time; every other cell is an id-free <img> still, which is
  // what lets an activated cell's getElementById find only its own freshly-painted DOM.
  let activeSingle: number | null = null;
  let activeSingleReady = false;
  let focusCtl: MultiEditFocusController | null = null;
  const pagesCtl = mountMultiEditPages({
    viewEl,
    members,
    onAspectChanged: () => { /* aspect tracked for fitCardW */ },
  });
  const mediaCtl = mountMultiEditMedia({
    viewEl,
    host,
    members,
    onPausedChanged: (paused) => pagesCtl.setMotionPaused(paused),
  });
  cleanups.push(() => {
    for (const m of members) m.renderGen++;
    mediaCtl.dispose();
    pagesCtl.dispose();
  });
  const retireThumb = (m: Member) => (): void => { m.thumbEl?.remove(); m.thumbEl = null; };

  // paint(m,i): rewrite this cell to its runtime's latest hydrated output.
  const paint = (m: Member, i: number): void => {
    m.paintRaf = 0;
    m.needsPaint = false;
    const rt = m.runtime;
    if (!rt) return;
    const hydrated = rt.getHydrated();
    if (hydrated === m.lastPainted) return;
    const gen = ++m.renderGen;
    try {
      mediaCtl.beforePaint(i);
      m.canvasEl.innerHTML = neutralizeEmbeds(hydrated);
      // Same containment as the single-tool view: a template <style> is unscoped and
      // unlayered as authored, so it would beat every app layer and leak across panes.
      scopeTemplateStyles(m.canvasEl, `#me-c${i}`);
      resolveCanvasAnnotations(m.canvasEl, (id) => {
        const mode = getInputPolicy(m.tool.manifest.id, id.split(':')[0] ?? '')?.mode;
        return mode === 'hidden' || mode === 'locked';
      });
      runTemplateScripts(m.canvasEl);
      // Namespace this cell's SVG def ids (gradients, filters, clipPaths, masks,
      // markers, <use href>) when this tool is DUPLICATED in the grid. Every cell renders
      // into ONE document, so N copies of the same tool otherwise define the same `id` N
      // times and every `url(#id)` binds to the FIRST cell's def - a diverged copy
      // silently paints the first cell's gradient (or blanks). A per-cell prefix (mc0,
      // mc1, …) makes each cell self-contained. After the template script, so a script's
      // own getElementById still sees originals.
      // …but NOT a singleInstance tool: it only ever paints as the SOLE live cell (all
      // its siblings are id-free stills), so there is no collision to fix, and renaming
      // its ids would break a script that re-queries by id in a pointer handler.
      // Namespace SVG def ids (gradients, filters, clipPaths, masks, markers, <use href>)
      // on EVERY non-singleInstance cell so even mixed-tool selections that reuse common
      // ids like "g" or "bg" never cross-bind inside one document.
      if (!m.tool.manifest.singleInstance) namespaceInlinedSvgIds(m.canvasEl, `mc${i}`);
      // A tool link in the cell draws in the session's theme choices, as the cell does.
      void hydrateEmbeds(m.canvasEl, { host: withComposeSelection(host, () => memberSelection(m)), isCurrent: () => gen === m.renderGen });
      // Emoji from the chosen set, exactly as the single-tool canvas draws them, so
      // a cell of this grid is not the one place a system glyph could appear.
      void mountEmoji(m.canvasEl, { isCurrent: () => gen === m.renderGen, runtime: rt })
        .catch((err) => console.warn('multi-edit emoji mount failed:', err));
      mediaCtl.afterPaint(i, gen);
      m.fit();   // re-fit to the freshly-rendered aspect (width/height/pages may have changed)
      m.lastPainted = hydrated;
      m.thumbEl?.remove();
      m.thumbEl = null;
    } catch (err) {
      console.warn('multi-edit paint failed:', err);
    }
  };
  // Live paint only for a near cell; a far cell records needsPaint and freezes on
  // its last frame until it scrolls back into range (the IntersectionObserver below).
  const schedulePaint = (m: Member, i: number): void => {
    if (!m.runtime) return;
    if (!m.near) { m.needsPaint = true; return; }
    // singleInstance tools: the ACTIVE cell live-paints (interactive canvas); every other
    // is a still. A non-active cell's still auto-updates ONLY while nothing is live -
    // rendering one otherwise (renderRowToBlob mounts an instance) would dispose the live
    // cell through the shared window globals, so it just marks itself stale and refreshes
    // when it is next activated or the live cell is released.
    if (m.tool.manifest.singleInstance) {
      if (activeSingle === i) {
        if (activeSingleReady && !m.paintRaf) m.paintRaf = requestAnimationFrame(() => paint(m, i));
        else m.needsPaint = true;
        return;
      }
      if (activeSingle === null) { previewer.schedule(m.slot, m.tool.manifest.id, memberSaveValues(m, runtimeSaveValues), m.canvasEl, retireThumb(m)); return; }
      m.needsPaint = true;
      return;
    }
    if (!m.paintRaf) m.paintRaf = requestAnimationFrame(() => paint(m, i));
  };

  // ── singleInstance live activation ──────────────────────────────────────────
  // Snapshot cell i's live canvas to an id-free <img> still (so the next activated cell's
  // getElementById can't grab it). Synchronous: a WebGL canvas is captured in-place via
  // toDataURL after forcing one frame (the tool's own export-frame hook); a non-canvas
  // tool (or a capture failure) falls back to the last still we rendered, else blank.
  const freezeSingle = (i: number): void => {
    const m = members[i];
    if (!m) return;
    if (m.paintRaf) { cancelAnimationFrame(m.paintRaf); m.paintRaf = 0; }
    const canvas = m.canvasEl.querySelector<HTMLCanvasElement>('canvas');
    let url: string | null = null;
    if (canvas) {
      try {
        (canvas as { __lollyFrameRender?: (t: number) => void }).__lollyFrameRender?.(0);
        url = canvas.toDataURL('image/png');
      } catch { url = null; }
    }
    if (!url) url = previewer.lastUrl(m.slot);
    m.renderGen++;
    mediaCtl.beforePaint(i);
    m.canvasEl.textContent = '';   // drop the live tool DOM + its ids NOW
    m.lastPainted = null;
    if (url) {
      const img = document.createElement('img');
      img.className = 'me-preview'; img.alt = ''; img.src = url;
      m.canvasEl.appendChild(img);
    }
  };
  // Make cell i the sole live singleInstance cell: freeze the outgoing one, then live-paint i.
  const activateSingle = (i: number): void => {
    if (activeSingle === i) return;
    const m = members[i];
    if (!m) return;
    if (activeSingle !== null) freezeSingle(activeSingle);
    activeSingle = i;
    updateRouteParams({ _active: m.slot });
    activeSingleReady = false;
    for (const member of members) if (member.tool.manifest.singleInstance) member.needsPaint = true;
    void previewer.pause().then(async () => {
      if (activeSingle !== i || !m.canvasEl.isConnected) return;
      await ensureRuntime(m, i);
      if (activeSingle === i && m.canvasEl.isConnected) { activeSingleReady = true; paint(m, i); }
    });
  };
  // Release the live cell back to a still, and let any stale siblings refresh now that
  // nothing is live (a shared edit made while a cell was live left them frozen).
  const deactivateSingle = (): void => {
    if (activeSingle === null) return;
    freezeSingle(activeSingle);
    activeSingle = null;
    updateRouteParams({ _active: null });
    activeSingleReady = false;
    previewer.resume();
    members.forEach((m, j) => { if (m.tool.manifest.singleInstance && m.needsPaint && m.near) schedulePaint(m, j); });
  };

  // Build one cell's runtime on demand (dedupes concurrent calls), wire its live
  // paint + sidebar sync, and paint it once. Seeded from m.values, which carries any
  // shared edit buffered while the cell was un-created. Same allowlist rule as
  // views/tool.ts: a manifest `network.allowlist` gives THIS mount a host clone whose
  // `net` enforces exactly that list; the shared boot host keeps its fail-closed empty
  // allowlist (bridge methods are closures, not `this`-bound, so a shallow spread is
  // safe). Per member - the grid can mix tools with different (or no) allowlists.
  const ensureRuntime = (m: Member, i: number): Promise<Runtime> => {
    if (m.runtime) return Promise.resolve(m.runtime);
    if (m.creating) return m.creating;
    m.creating = (async () => {
      const netHost = m.tool.manifest.network?.allowlist?.length
        ? { ...host, net: createNetAPI({ allowlist: m.tool.manifest.network.allowlist }) }
        : host;
      // A tool link inside this session draws in the session's theme choices too.
      const mountHost = withComposeSelection(netHost, () => memberSelection(m));
      // The kind of communication the session was made as goes in by name, as the tool
      // view passes it (views/tool/setup.ts); the seed carries it too (lib/multi-edit-lazy).
      try {
        const rt = await createRuntime(m.tool, mountHost, m.values, { savedSession: true, communication: savedCommunication(m.values) });
        m.runtime = rt;
        // The cell's brand variables, from a host scoped to the session's choices, the
        // way the tool view paints its canvas (views/tool/stage-layout.ts). Without them
        // a cell inherited the app's own `--brand-*` from :root. Painted on the cell
        // element, which every repaint keeps, and before the first paint so the cell
        // never flashes in the app's colours. Cosmetic: a failure leaves the inherited ones.
        await applyBrandVars(m.canvasEl, themedHost(host, rt.tokenSelection)).catch(() => { /* cosmetic */ });
        // Bind this canvas to ITS OWN runtime: an interactive tool (gradient dots,
        // street-map pan) commits 1:1 to this session, never through the shared/fan
        // sidebar control that a global data-input-id query would hit.
        attachCanvasCommit(m.canvasEl, rt);
        cleanups.push(rt.subscribe(() => { schedulePaint(m, i); scheduleSidebar(); }));
        m.canvasEl.closest('.me-stage')?.querySelector('.me-cell-error')?.remove();
        schedulePaint(m, i);   // first paint (near by construction - we only create on approach/open)
        scheduleSidebar();     // its card may be open, waiting on the model
        return rt;
      } catch (err) {
        m.creating = null;
        console.warn('[multi-edit] runtime boot failed:', m.tool.manifest.id, err);
        const stage = m.canvasEl.closest<HTMLElement>('.me-stage');
        if (stage && !stage.querySelector('.me-cell-error')) {
          const note = document.createElement('div');
          note.className = 'me-cell-error';
          note.setAttribute('role', 'alert');
          const msg = document.createElement('span');
          msg.textContent = t('Could not load this design preview.');
          const retry = document.createElement('button');
          retry.type = 'button';
          retry.className = 'btn btn--sm';
          retry.textContent = t('Try again');
          retry.addEventListener('click', (ev) => {
            ev.stopPropagation();
            note.remove();
            void ensureRuntime(m, i).catch(() => { /* reported inline */ });
          });
          note.append(msg, retry);
          stage.append(note);
        }
        throw err;
      }
    })();
    return m.creating;
  };

  // ── Canvas cells: scoped styles + fit (runtime + paint arrive lazily) ───────
  members.forEach((m, i) => {
    m.canvasEl = viewEl.querySelector<HTMLElement>(`#me-c${i}`)!;
    m.panelEl = viewEl.querySelector<PanelEl>(`[data-me-panel="${i}"]`)!;
    if (m.tool.styles) {
      const styleEl = document.createElement('style');
      styleEl.textContent = scopeCss(m.tool.styles, `#me-c${i}`);
      m.canvasEl.before(styleEl);
    }
    // Scale the native-size canvas to the cell (transform, so tool layout math sees its
    // true pixel size). Fit the WHOLE tool into its cell rather than cropping a tall one:
    // the cell adopts the tool's real aspect (read off the hydrated SVG's viewBox), so a
    // portrait chart gets its full frame. Canvas tools with no viewBox keep the manifest box.
    const scaleHost = viewEl.querySelector<HTMLElement>(`[data-me-scale="${i}"]`)!;
    const stage = scaleHost.parentElement!;
    m.fit = (): void => {
      pagesCtl.fitCard(i);
    };
    const ro = new ResizeObserver(m.fit);
    ro.observe(stage);
    cleanups.push(() => ro.disconnect());
    // The stored thumbnail carrying this cell's first paint (cellHtml), retired once the
    // live canvas has real content. Left in place on a paint failure - a still beats blank.
    m.thumbEl = viewEl.querySelector<HTMLElement>(`[data-me-thumb="${i}"]`);
  });
  cleanups.push(() => { for (const m of members) if (m.paintRaf) cancelAnimationFrame(m.paintRaf); });

  // ── Viewport gating: create + live-update cells near the viewport, freeze the rest.
  // The margin pre-warms roughly a screen above/below so a scroll reveals a live (not
  // blank) cell. Once created a runtime STAYS alive on scroll-away - cheap at tens of
  // cells, keeps interactive edits, and avoids re-running onInit; only the DOM paint is
  // gated. ponytail: fixed 600px lead; widen if very tall cells scroll in still-blank.
  const NEAR_MARGIN = 600;
  // Whether a cell is within the live band RIGHT NOW - computed synchronously so the
  // first paint never waits on IntersectionObserver's async first callback. (IO's first
  // delivery is a frame or two out, and is paused entirely while the tab is hidden - so
  // gating the initial paint on it left visible cells blank; the observer below only
  // needs to catch CHANGES as the user scrolls.)
  const isNear = (cell: Element): boolean => {
    const r = cell.getBoundingClientRect();
    return r.bottom > -NEAR_MARGIN && r.top < window.innerHeight + NEAR_MARGIN;
  };
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const i = Number((e.target as HTMLElement).dataset.meCell);
      const m = members[i];
      if (!m) continue;
      m.near = e.isIntersecting;
      if (e.isIntersecting) void ensureRuntime(m, i).then(() => { if (m.needsPaint) schedulePaint(m, i); }).catch(() => { /* shown inline on cell */ });
    }
  }, { rootMargin: `${NEAR_MARGIN}px 0px` });
  members.forEach((m, i) => {
    const cell = viewEl.querySelector(`[data-me-cell="${i}"]`);
    if (!cell) return;
    io.observe(cell);
    // Initial live band: mark + build the cells on screen now, so they paint on the
    // first frame instead of waiting for the observer.
    if (isNear(cell)) { m.near = true; void ensureRuntime(m, i).catch(() => { /* shown inline on cell */ }); }
  });
  cleanups.push(() => io.disconnect());

  // Shared-input LEADS must be live so the Shared card can read (and fan out from) a
  // real model - create just those up front (usually member 0, already built above if
  // it's on screen). Everything else waits for its cell to scroll into range.
  for (const s of shared) void ensureRuntime(s.lead, members.indexOf(s.lead)).catch(() => { /* shown inline on cell */ });

  // ── The combined sidebar ────────────────────────────────────────────────────
  // Shared card: a fan-out "runtime". renderInputs drives it through setInput,
  // getModel AND `manifest` - the dense-sections density hint reads
  // runtime.manifest.render, and a bare { setInput, getModel } adapter (its original
  // contract) threw "Cannot read properties of undefined (reading 'render')" and took
  // the whole /multi view down whenever 2+ sessions shared an input. Any member's
  // manifest satisfies it: the density hint is tool-level and copies share a tool.
  // setInput writes to every session that declares the input.
  const sharedPanel = viewEl.querySelector<PanelEl>('[data-me-shared-panel]');
  let sharedModelPrev: InputModelItem[] | null = null;
  const sharedModel = (): InputModelItem[] => [
    ...shared.flatMap(({ id, lead }) => {
      // Lead runtimes are created up front, but createRuntime is async - a first
      // syncSidebar can run before it resolves. Skip until it does; ensureRuntime
      // re-runs scheduleSidebar on completion, so the item appears a frame later.
      const item = lead.runtime?.getModel().find(it => it.id === id);
      // showIf deps may live outside the shared set - always show shared items.
      return item ? [{ ...item, showIf: undefined }] : [];
    }),
    ...sharedDesignFieldModel(members, sharedDesign),
  ];
  const fanRuntime = {
    manifest: members[0]?.tool.manifest,
    async setInput(id: string, value: InputValue): Promise<void> {
      const designField = sharedDesign.find(f => f.id === id);
      if (designField) {
        const res = await applySharedDesignFieldEdit(members, designField, value);
        if (!res.ok && res.error) announce(res.error, { assertive: true });
        syncDirtyUi();
        scheduleSidebar();
        return;
      }
      // A live cell applies the edit through its runtime (re-render → paint if near); a
      // still-frozen cell buffers it into m.values, so createRuntime seeds it when the
      // cell is finally built (lib/multi-edit-lazy.applySharedEdit, unit-tested).
      await Promise.all(sharedMembersOf(id).map(m => applySharedEdit(m, id, value)));
      syncDirtyUi();
    },
    getModel: () => sharedModel(),
  } as unknown as Runtime;

  // Per-panel sync with a focus guard: a rebuild of one card must never steal
  // focus from the control being typed in inside ANOTHER card (renderInputs
  // restores focus by data-input-id, and ids repeat across cards).
  const syncGuarded = (fn: () => void): void => {
    const before = document.activeElement as HTMLElement | null;
    fn();
    const after = document.activeElement as HTMLElement | null;
    if (before && before.isConnected && after !== before) before.focus({ preventScroll: true });
  };

  function syncSidebar(): void {
    sidebarRaf = 0;
    if (sharedPanel && sharedCount) {
      syncGuarded(() => { sharedModelPrev = syncInputs(sharedPanel, sharedModel(), sharedModelPrev, fanRuntime, host, () => { /* dirty set in fan-out */ }, sharedToolId); });
    }
    members.forEach((m, i) => {
      const card = viewEl.querySelector<HTMLDetailsElement>(`details[data-me-card="${i}"]`);
      if (!card?.open) { m.panelModel = null; return; } // sync lazily on open
      // An opened card needs a live runtime for its model; build it if the cell was
      // still frozen, and re-sync once it arrives (ensureRuntime calls scheduleSidebar).
      const rt = m.runtime;
      if (!rt) { void ensureRuntime(m, i).catch(() => { /* shown inline on cell */ }); return; }
      const model = rt.getModel();
      syncGuarded(() => { m.panelModel = syncInputs(m.panelEl, model, m.panelModel, rt, host, () => { m.dirty = true; syncDirtyUi(); }, m.tool.manifest.id); });
    });
    focusCtl?.syncDesignPanels();
  }
  function scheduleSidebar(): void { if (!sidebarRaf) sidebarRaf = requestAnimationFrame(syncSidebar); }
  focusCtl = mountMultiEditFocus({
    viewEl,
    host,
    members,
    sharedPanel,
    sharedDesignFieldIds: new Set(sharedDesign.map(f => f.id)),
    syncInputs,
    isActiveSingle: (idx) => activeSingle === idx,
    ensureRuntime: (idx) => ensureRuntime(members[idx]!, idx),
    syncSidebar,
    scheduleSidebar,
    onSelectCell: (idx) => {
      viewEl.querySelectorAll('.me-cell').forEach((c, ci) => { c.classList.toggle('is-active', ci === idx); });
      if (members[idx]?.tool.manifest.singleInstance) activateSingle(idx);
    },
    onBlockFocused: (memberIdx, _inputId, blockIdx) => pagesCtl.setCardPage(memberIdx, blockIdx),
  });
  cleanups.push(() => focusCtl?.dispose());
  syncSidebar();
  cleanups.push(() => { if (sidebarRaf) cancelAnimationFrame(sidebarRaf); });
  // renderInputs parks document-level capture dismissers (+ any flatpickr calendars)
  // on EVERY panel it renders - the shared card and each session card. Without these
  // disposer calls every visit to /multi stacked up to three document listeners per
  // panel for the life of the app. Lazily-skipped panels never rendered simply have
  // no disposer to call.
  cleanups.push(() => {
    sharedPanel?._inputsDispose?.();
    members.forEach(m => m.panelEl._inputsDispose?.());
  });

  // Token links: each session card acts on its own runtime; the Shared card plans a
  // link across every session that declares the input and reviews it first
  // (lib/multi-edit-token-links.ts). A built runtime repaints through its own
  // subscription; an unbuilt one only needs the sidebar to read its seed again.
  if (sharedPanel) cleanups.push(mountSharedTokenActions(sharedPanel, host, sharedMembersOf, scheduleSidebar));
  for (const m of members) cleanups.push(mountMemberTokenActions(m.panelEl, m, host, scheduleSidebar));

  // Opening a collapsed card renders its (lazily-skipped) panel.
  viewEl.querySelectorAll<HTMLDetailsElement>('details[data-me-card]').forEach(card => {
    card.addEventListener('toggle', () => { if (card.open) scheduleSidebar(); });
  });

  // ── Grid → sidebar: click a canvas, open + scroll to its card ──────────────
  // For a singleInstance cell the click also brings it LIVE (the still becomes an
  // interactive canvas - rotate a 3D model, pan a flythrough); re-clicking the live cell
  // (e.g. the click that ends a rotate-drag) is a no-op and must not re-scroll/flash.
  const activateCell = (i: number): void => {
    const wasActive = !!viewEl.querySelector(`.me-cell[data-me-cell="${i}"]`)?.classList.contains('is-active');
    viewEl.querySelectorAll('.me-cell').forEach((c, ci) => c.classList.toggle('is-active', ci === i));
    if (members[i]?.tool.manifest.singleInstance) activateSingle(i);
    const card = viewEl.querySelector<HTMLDetailsElement>(`details[data-me-card="${i}"]`);
    if (members[i]) presenceCtl?.setActive(members[i]!.slot, null);
    if (!card || wasActive) return;
    card.open = true;
    scheduleSidebar();
    card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    card.classList.remove('me-flash'); void card.offsetWidth; card.classList.add('me-flash');
  };
  presenceCtl = mountMultiEditPresence({
    viewEl,
    gridBar: viewEl.querySelector<HTMLElement>('.me-gridbar'),
    members: members.map(m => ({ slot: m.slot, label: m.label })),
    projectId: originFolderId,
    localName: t('Teammate'),
    onJumpToCell: (idx) => activateCell(idx),
    onReloadRequested: () => { window.dispatchEvent(new Event('lolly:remount')); },
  });
  cleanups.push(() => presenceCtl?.dispose());
  void host.profile.get().then((prof) => {
    const p = prof as { name?: string; displayName?: string; id?: string } | null;
    const name = String(p?.displayName || p?.name || '').trim();
    if (name) presenceCtl?.setIdentity(name, p?.id);
  }).catch(() => { /* keep default label */ });
  const onCellNav = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 's') {
      e.preventDefault();
      const dirtyCount = members.filter(m => m.dirty).length;
      if (!dirtyCount) { announce(t('All changes are already saved.')); return; }
      void saveAll({ onlyDirty: true }).then(() => {
        announce(tn('Saved 1 design.', 'Saved {n} designs.', { n: dirtyCount }));
      }).catch((err) => {
        console.warn('multi-edit save shortcut failed:', err);
        announce(t("Couldn't save your edits."));
      });
      return;
    }
    // Leave Option/Alt+Arrow untouched inside text controls so word navigation still works.
    if (target?.matches?.('input, textarea, select, [contenteditable="true"]')) return;
    if (!e.altKey || (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft')) return;
    const active = Number(viewEl.querySelector<HTMLElement>('.me-cell.is-active')?.dataset.meCell ?? -1);
    const step = e.key === 'ArrowRight' ? 1 : -1;
    const next = (active + step + members.length) % members.length;
    e.preventDefault();
    activateCell(next);
    viewEl.querySelector<HTMLElement>(`.me-cell[data-me-cell="${next}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  document.addEventListener('keydown', onCellNav);
  cleanups.push(() => document.removeEventListener('keydown', onCellNav));
  viewEl.querySelectorAll<HTMLElement>('[data-me-cell]').forEach(cell => {
    const i = Number(cell.dataset.meCell);
    cell.addEventListener('click', () => activateCell(i));
    cell.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activateCell(i); } });
  });
  // Escape releases a live singleInstance cell back to a still (and lets stale siblings
  // catch up on any shared edit made while it was live). [[escape-to-close-overlays]]
  const linkedActive = new URLSearchParams(params).get('_active');
  const linkedIndex = members.findIndex(member => member.slot === linkedActive);
  if (linkedIndex >= 0 && members[linkedIndex]?.tool.manifest.singleInstance) activateSingle(linkedIndex);
  const onEsc = (e: KeyboardEvent): void => { if (e.key === 'Escape' && activeSingle !== null) deactivateSingle(); };
  document.addEventListener('keydown', onEsc);
  cleanups.push(() => document.removeEventListener('keydown', onEsc));

  // ── Preview zoom: scale every card up (scroll to inspect) or down (fit more on
  //    screen). One --me-card-w on the grid drives an auto-fill layout; each cell's
  //    ResizeObserver (above) rescales its canvas to whatever width results. ───────
  const gridEl = viewEl.querySelector<HTMLElement>('[data-me-grid]')!;
  const clampZoom = (w: number): number => Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, Math.round(w)));
  // Native aspect ratio per member - the fit calc needs each card's real height.
  const aspects = members.map(m => (m.tool.manifest.render?.width ?? 800) / (m.tool.manifest.render?.height ?? 600));

  // Live column count (auto-fill resolves 1fr tracks to px, space-separated).
  const gridCols = (): number => getComputedStyle(gridEl).gridTemplateColumns.split(' ').filter(Boolean).length || 1;

  /** The largest card width at which every design still clears the viewport height
   * - i.e. the fewest columns whose stacked rows fit without scrolling. */
  function fitCardW(): number {
    const cs = getComputedStyle(gridEl);
    const innerW = gridEl.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    const gap = parseFloat(cs.rowGap) || 16;
    const availH = window.innerHeight - gridEl.getBoundingClientRect().top - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
    if (!(innerW > 0) || !(availH > 0)) return clampZoom(340); // pre-layout fallback
    const CAP = 44; // caption strip + borders, approx px
    for (let cols = 1; cols <= members.length; cols++) {
      const colW = (innerW - (cols - 1) * gap) / cols;
      if (colW <= 0) continue;
      let total = 0;
      for (let r = 0; r * cols < members.length; r++) {
        let rowH = 0;
        for (let c = 0; c < cols && r * cols + c < members.length; c++) rowH = Math.max(rowH, colW / (pagesCtl.aspectOf(r * cols + c) || aspects[r * cols + c]!) + CAP);
        total += rowH;
      }
      total += (Math.ceil(members.length / cols) - 1) * gap;
      // fewest cols that fits → biggest cards. The −1px bias keeps auto-fill from
      // rounding a hair down to one FEWER column (which would overflow the fit).
      if (total <= availH) return clampZoom(Math.floor(colW) - 1);
    }
    // Even at max columns the rows overflow - use the tightest (smallest) width.
    return clampZoom(Math.floor((innerW - (members.length - 1) * gap) / members.length) - 1);
  }

  let cardW: number;
  try { const saved = Number(localStorage.getItem(ZOOM_KEY)); cardW = saved >= ZOOM_MIN && saved <= ZOOM_MAX ? saved : fitCardW(); }
  catch { cardW = fitCardW(); }

  // The zoom HUD: Fit first, then −/read/+ (multi-edit's long-standing order - 
  // unlike the tool stage's Fit-last stage-nav). The readout stays a plain,
  // announced-only span (never a control) - clicking a card's readout to fit
  // isn't a gesture anyone's asked for here, so parity keeps it inert.
  const zoomHud = mountZoomHud(viewEl.querySelector<HTMLElement>('[data-me-zoom]')!, {
    ariaLabel: t('Preview size'),
    classes: { btn: 'me-zoom-btn', pct: 'me-zoom-read', fit: 'me-zoom-fit' },
    fitPosition: 'start',
    pctInteractive: false,
    pctAriaLive: 'polite',
    onZoom: (dir) => { cardW = dir > 0 ? cardW * ZOOM_STEP : cardW / ZOOM_STEP; applyZoom(); },
    onFit: () => { cardW = fitCardW(); applyZoom(); },
    outContent: ZOOM_OUT_ICON,
    inContent: ZOOM_IN_ICON,
    fitContent: FIT_ICON,
    outAriaLabel: t('Smaller previews'),
    inAriaLabel: t('Larger previews'),
    fitAriaLabel: t('Fit all on screen'),
    fitTitle: t('Fit all on screen'),
    min: ZOOM_MIN,
    max: ZOOM_MAX,
  });
  cleanups.push(() => zoomHud.destroy());

  const updateReadout = (): void => zoomHud.setReadout(t('{n} across', { n: gridCols() }));
  function applyZoom(): void {
    cardW = clampZoom(cardW);
    gridEl.style.setProperty('--me-card-w', `${cardW}px`);
    try { localStorage.setItem(ZOOM_KEY, String(cardW)); } catch { /* private mode */ }
    zoomHud.setValue(cardW);
    updateReadout();
  }
  applyZoom();

  // Keep "N across" honest as the window resizes (auto-fill reflows columns).
  const zoomRO = new ResizeObserver(() => updateReadout());
  zoomRO.observe(gridEl);
  cleanups.push(() => zoomRO.disconnect());

  // ── Search: filter controls across every card ───────────────────────────────
  const searchEl = viewEl.querySelector<HTMLInputElement>('[data-me-search]');
  searchEl?.addEventListener('input', () => {
    const q = searchEl.value.trim();
    // lib/search matching (plans/99 M3): fold both sides, AND across tokens - 
    // "café" finds "cafe", and "logo width" finds a row carrying both words in
    // any order. Tokenized once per keystroke, not per row.
    const tokens = tokenize(q);
    const hitText = (text: string): boolean =>
      !tokens.length || scoreHaystack([{ text: fold(text), weight: 1 }], tokens) > 0;
    viewEl.querySelectorAll<HTMLDetailsElement>('.me-card').forEach(card => {
      const cardIdx = card.dataset.meCard;
      const member = cardIdx !== undefined ? members[Number(cardIdx)] : undefined;
      const title = card.querySelector('.me-card-title')?.textContent ?? '';
      const titleHit = tokens.length > 0 && hitText(title);
      if (card.open) {
        let hits = 0;
        // Filter whole control ROWS - the label text lives on .input-row; the
        // [data-input-id] attribute rides the control element inside it.
        card.querySelectorAll<HTMLElement>('.me-inputs .input-row').forEach(row => {
          const id = row.dataset.designFieldId ?? row.querySelector<HTMLElement>('[data-input-id]')?.dataset.inputId ?? '';
          const hit = hitText(`${id} ${row.textContent ?? ''}`);
          row.hidden = !hit;
          if (hit) hits++;
        });
        if (titleHit) { card.querySelectorAll<HTMLElement>('.me-inputs .input-row').forEach(r => { r.hidden = false; }); hits++; }
        card.classList.toggle('me-card--nomatch', q !== '' && hits === 0);
      } else if (member && q) {
        // Match against declared manifest metadata and named Design fields so searching
        // never forces every collapsed off-screen cell to boot a runtime.
        const manifestHit = titleHit
          || (member.tool.manifest.inputs ?? []).some((inp) =>
            hitText(`${inp.id ?? ''} ${(inp as { label?: string }).label ?? ''} ${(inp as { group?: string }).group ?? ''} ${(inp as { description?: string }).description ?? ''}`))
          || memberDesignFields(member).some((f) =>
            hitText(`${f.id} ${(f.input as { label?: string }).label ?? ''} ${(f.input as { description?: string }).description ?? ''}`));
        card.classList.toggle('me-card--nomatch', !manifestHit);
      } else {
        card.classList.toggle('me-card--nomatch', q !== '' && !titleHit);
      }
    });
    if (!q) {
      // Restore the resting state: everything visible, no dimmed cards.
      viewEl.querySelectorAll<HTMLElement>('.me-card .me-inputs .input-row').forEach(r => { r.hidden = false; });
      viewEl.querySelectorAll<HTMLDetailsElement>('.me-card').forEach(c => c.classList.remove('me-card--nomatch'));
    }
  });

  // ── Condensed export blocks + downloads ─────────────────────────────────────
  const exportOpts = (i: number): { format?: string; width?: number; height?: number; unit?: Unit; dpi?: number } => ({
    format: viewEl.querySelector<HTMLSelectElement>(`[data-me-fmt="${i}"]`)?.value,
    width: num(viewEl.querySelector<HTMLInputElement>(`[data-me-w="${i}"]`)?.value),
    height: num(viewEl.querySelector<HTMLInputElement>(`[data-me-h="${i}"]`)?.value),
    unit: (viewEl.querySelector<HTMLSelectElement>(`[data-me-unit="${i}"]`)?.value ?? 'px') as Unit,
    dpi: num(viewEl.querySelector<HTMLInputElement>(`[data-me-dpi="${i}"]`)?.value),
  });
  viewEl.querySelectorAll<HTMLSelectElement>('select[data-me-unit]').forEach(sel => {
    sel.addEventListener('change', () => {
      sel.closest('.me-export')?.querySelector<HTMLElement>('.me-exp-dpi')?.toggleAttribute('hidden', sel.value === 'px');
    });
  });

  // The design system's sizes in each card's export block, as the single tool's export
  // panel offers them (views/tool-actions/brand-sizes.ts): one select, a group for each
  // set, shown only when the design system lists at least one size. Choosing a size
  // fills this card's width, height, unit and DPI the way typing them would. The fields
  // stay the truth: the choice is not saved, and a field edited by hand returns the
  // select to its prompt.
  const sizeByValue = new Map<string, BrandSizeOption>();
  viewEl.querySelectorAll<HTMLSelectElement>('select[data-me-size]').forEach(select => {
    const i = select.dataset.meSize;
    const field = <E extends HTMLElement>(attr: string): E | null => viewEl.querySelector<E>(`[${attr}="${i}"]`);
    select.addEventListener('change', () => {
      const size = sizeByValue.get(select.value);
      if (!size) return;
      const w = field<HTMLInputElement>('data-me-w');
      const h = field<HTMLInputElement>('data-me-h');
      const unit = field<HTMLSelectElement>('data-me-unit');
      const dpi = field<HTMLInputElement>('data-me-dpi');
      if (w) w.value = String(size.width);
      if (h) h.value = String(size.height);
      if (unit && (UNITS as readonly string[]).includes(size.unit)) {
        unit.value = size.unit;
        select.closest('.me-export')?.querySelector<HTMLElement>('.me-exp-dpi')?.toggleAttribute('hidden', size.unit === 'px');
      }
      if (dpi && size.dpi) dpi.value = String(size.dpi);
    });
    // A size typed by hand is no longer the chosen one.
    for (const attr of ['data-me-w', 'data-me-h', 'data-me-unit', 'data-me-dpi']) {
      field(attr)?.addEventListener('input', () => { select.value = ''; });
    }
  });
  const tokenApi = host.tokens;
  if (tokenApi?.snapshot && viewEl.querySelector('[data-me-sizes]')) {
    void (async () => {
      let doc: unknown;
      try { doc = (await tokenApi.snapshot?.())?.document; } catch { return; }
      const groups = brandSizeGroups(doc);
      if (!groups.length) return;
      for (const group of groups) for (const size of group.options) sizeByValue.set(size.value, size);
      viewEl.querySelectorAll<HTMLElement>('[data-me-sizes]').forEach(row => {
        const select = row.querySelector<HTMLSelectElement>('select[data-me-size]');
        if (!select?.isConnected) return;
        for (const group of groups) {
          const optgroup = document.createElement('optgroup');
          optgroup.label = group.label;
          for (const size of group.options) {
            const option = document.createElement('option');
            option.value = size.value;
            option.textContent = size.label;
            optgroup.append(option);
          }
          select.append(optgroup);
        }
        row.hidden = false;
      });
    })();
  }

  // Save one session back to its slot: current model values + this card's export
  // settings, preserving markers this view doesn't edit (profile/bleed/marks…).
  // The thumb is kept as-is; the tool view refreshes it on its own saves.
  async function saveOne(i: number): Promise<void> {
    const m = members[i]!;
    const exportable = isExportable(m.tool.manifest);
    const opts = exportable ? exportOpts(i) : null;
    // A live cell's runtime is authoritative; a never-created cell saves the values it
    // was seeded with plus any shared edits buffered into m.values (lib/multi-edit-lazy).
    // The token context comes from those values alone (lib/multi-edit-lazy sessionSaveData).
    // Render-only tools omit the export controls, so preserve any stored export metadata.
    const data: SavedStateData = {
      ...sessionSaveData(m.data, memberSaveValues(m, runtimeSaveValues)),
      __toolId: m.tool.manifest.id,
      __toolVersion: m.tool.manifest.version,
      ...(opts ? {
        __export_format: opts.format ?? '',
        __export_width: opts.width != null ? String(opts.width) : '',
        __export_height: opts.height != null ? String(opts.height) : '',
        __export_unit: opts.unit ?? 'px',
        __export_dpi: opts.dpi != null ? String(opts.dpi) : '',
      } : {}),
    };
    await state.save(m.slot, data, m.picture);
    m.data = data;
    m.dirty = false;
    presenceCtl?.notifySaved(m.slot);
    syncDirtyUi();
  }
  async function saveAll(opts: { onlyDirty?: boolean } = {}): Promise<void> {
    const idxs = members
      .map((m, i) => (!opts.onlyDirty || m.dirty ? i : -1))
      .filter(i => i >= 0);
    const conflicts = idxs
      .map(i => ({ label: members[i]!.label, names: presenceCtl?.conflictingNames(members[i]!.slot) ?? [] }))
      .filter(c => c.names.length > 0);
    if (conflicts.length) {
      announce(tRaw('Also being edited by {names}.', { names: [...new Set(conflicts.flatMap(c => c.names))].join(', ') }));
    }
    await Promise.all(idxs.map(i => saveOne(i)));
  }

  // Send every design to Print Sheet as a live tool link - NO render is baked here.
  // Each cell holds the member's canonical embed URL (createRuntime → serializeUrlState
  // → buildEmbedUrl, the same recipe the asset picker's "embed a saved session" uses),
  // which print-sheet re-renders through host.compose.renderUrl on every mount. So the
  // sheet stays live: edit a design later and its cell follows. The seed is handed to
  // print-sheet's mount directly (setPendingToolSeed → the tool view's `seededDirect`
  // path), so N links never have to survive a URL. `once` lays each design out a single
  // time and paginates; the drop-in order is the members' order.
  function toSheet(): void {
    const cells: { art: { id: string } }[] = [];
    for (const m of members) {
      // Prefer the live runtime model (captures unsaved edits); fall back to the
      // seed values for a cell whose runtime was never built.
      const model = m.runtime ? m.runtime.getModel() : buildInputModel(m.tool.manifest, { initial: m.values });
      // Vector where the tool offers it, and `_themes` rides in the link, so each cell of
      // the sheet draws its design in the light or dark and the colourway that design
      // was made in (lib/print-sheet-cell.ts).
      const url = printSheetCellUrl(m.tool.manifest, model, { tokenSelection: memberSelection(m) });
      // The cell's artwork must be a REF OBJECT ({id}), not a bare string - the runtime's
      // assetRefId reads .id off an object and ignores bare strings, so a bare URL renders
      // an empty grid. The id is the canonical embed URL; resolveAssetRefs re-renders it.
      if (url) cells.push({ art: { id: url } });
    }
    if (!cells.length) { announce(t('Nothing to send.')); return; }
    setPendingToolSeed('print-sheet', { cells, fill: 'once' });
    navigateTo('#/tool/print-sheet');
  }

  // "Batch grid": persist every design's current edits to its slot, then open them all in
  // the batch sheet - one editable row per session (#/batch?s=…, the same selection route
  // Projects' "Edit as sheet" uses). Saving first is what carries the edits: the batch view
  // reads the SAVED sessions. The origin folder rides along so a save there returns home.
  async function toBatch(): Promise<void> {
    try { await saveAll(); }
    catch (err) { console.warn('multi-edit → batch save failed:', err); announce(t("Couldn't save your edits.")); return; }
    const s = slots.map(encodeURIComponent).join(',');
    navigateTo(`#/batch?s=${s}${originFolderId ? `&from=${encodeURIComponent(originFolderId)}` : ''}`);
  }

  // "Save all" opens the shared Save dialog's "Add to a project" picker (the same one
  // the tool view uses), so the sessions LAND somewhere the user can find them - the
  // fix for "Save all does nothing" when multi-edit was reached from the Tools gallery
  // ("Make copies…"), where the copies are loose and there is no current project. The
  // picker defaults to the folder we were opened from, else the folder these sessions
  // already share; "Save" persists every edit AND files every session into the choice.
  async function saveToProject(): Promise<void> {
    const [{ openSaveDialog }, { createFolderStore }] = await Promise.all([
      import('../lib/save-dialog.ts'),
      import('../folders.ts'),
    ]);
    const store = createFolderStore(host as unknown as Parameters<typeof createFolderStore>[0]);
    const folders = await store.list().catch(() => []);
    // Preselect where a re-save should go: our origin folder, else the one folder these
    // sessions already share (null when they're loose or spread across folders).
    const shared = new Set(members.map(m => store.folderOfRef(folders, m.slot)));
    const common = shared.size === 1 ? [...shared][0]! : null;
    openSaveDialog({
      toolName: t('these designs'),
      // No template card here: a template is one document's starting point, and this
      // save is N sessions at once (plans/226 WP-1).
      canSaveTemplate: false,
      currentFolderId: originFolderId ?? common,
      listFolders: async () => (await store.list()).map(f => ({ id: f.id, name: f.name })),
      createFolder: async (name) => { const f = await store.create(name, null); return { id: f.id, name: f.name }; },
      saveToLibrary: async (folderId) => {
        await saveAll();
        for (const m of members) await store.moveItem(m.slot, folderId, 'session');
        return true;
      },
      saveTemplate: async () => { /* not offered for a multi-edit save */ },
      announce: (msg) => announce(msg),
      t: (s) => t(s),
    });
  }

  const authorForExport = async () => {
    const profile = await host.profile.get().catch(() => null);
    return (profile as { useDetails?: boolean } | null)?.useDetails ? profile : null;
  };

  // Renders run as a WP-F background job - the same path the Projects view uses
  // (lib/batch-job.ts). The global job toast owns progress, cancel and failure, and the
  // run is deliberately NOT registered in `cleanups`: leaving this view must not kill an
  // export that is already rendering. `exporting` guards only the click, not the run.
  let exporting = false;
  // On #view, which the next page keeps, so it goes with this one.
  const clicks = new AbortController();
  cleanups.push(() => clicks.abort());
  viewEl.addEventListener('click', async (e) => {
    const target = e.target as HTMLElement; // not `t` - that's the i18n lookup
    // Send to Print Sheet navigates away with an in-memory seed - no render, no async
    // work, so it sits before the export busy-guard below.
    if (target.closest<HTMLElement>('[data-me-tosheet]')) { toSheet(); return; }
    if (target.closest<HTMLElement>('[data-me-tobatch]')) { void toBatch(); return; }
    const openBtn = target.closest<HTMLElement>('[data-me-open]');
    if (openBtn) {
      const i = Number(openBtn.dataset.meOpen);
      const m = members[i];
      if (!m) return;
      if (m.dirty) await saveOne(i).catch(() => { /* still open the slot */ });
      navigateTo(`#/tool/${encodeURIComponent(m.tool.manifest.id)}?_session=${encodeURIComponent(m.slot)}`);
      return;
    }
    const one = target.closest<HTMLElement>('[data-me-download]');
    const all = target.closest<HTMLElement>('[data-me-downloadall]');
    const save = target.closest<HTMLElement>('[data-me-saveall]');
    if (!one && !all && !save) return;
    if (exporting) return;
    exporting = true;
    const busy = (one ?? all ?? save)!;
    busy.setAttribute('aria-busy', 'true');
    try {
      if (one) {
        // Save first so the standard session-export path (which reads the SAVED
        // slot - same code the Projects tile menu runs) renders what's on screen,
        // with the tool's own filename/format and Content Credentials intact.
        const i = Number(one.dataset.meDownload);
        await saveOne(i);
        const author = await authorForExport();
        startBatchExport(tRaw('Rendering {name}', { name: members[i]!.label }), async (job) => {
          const { renderSessionToFile } = await import('../pro/folder-export.ts');
          return renderSessionToFile(host, members[i]!.slot, { job, author });
        });
      } else if (all) {
        // One nested, C2PA-signed zip via the SAME pipeline as the Projects
        // "Render selection" action - with the optional AES-256 export lock.
        await saveAll();
        const { askExportLock } = await import('../lib/export-lock.ts');
        const { ok, strongPassword, zipLock } = await askExportLock('these designs', true);
        if (!ok) return;
        const author = await authorForExport();
        startBatchExport(t('Rendering these designs'), async (job) => {
          const { exportSelectionAsBatch } = await import('../pro/folder-export.ts');
          return exportSelectionAsBatch(host, {
            label: 'Multi-edit', sessionRefs: members.map(m => m.slot), folderIds: [], allFolders: [],
            job, author, strongPassword, zipLock,
          });
        });
      } else if (save) {
        await saveToProject();
      }
    } catch (err) {
      console.warn('multi-edit action failed:', err);
      announce(t('Something went wrong - see the console.'));
    } finally {
      busy.removeAttribute('aria-busy');
      exporting = false;
    }
  }, { signal: clicks.signal });

  viewEl._cleanup = () => { cleanups.forEach(fn => { try { fn(); } catch { /* teardown */ } }); };
}

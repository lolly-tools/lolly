// SPDX-License-Identifier: MPL-2.0
/**
 * start: rooms.
 *
 * Every function takes the shared `start: StartCtx` first (see context.ts). Sibling
 * calls in this file are direct; a call into another module, and every use of a
 * function as a value (an event listener), goes through `start.<module>.<fn>`. Extracted verbatim
 * from mountStart() by scripts/split-closure.ts.
 */
import { updateRouteParams, bindDisclosureUrl, routeParams } from '../../lib/url-state.ts';
import { boardState, mountOverviewRoom, readOverview } from '../../lib/design-system/rooms/overview.ts';
import { mountSoundRoom } from '../../lib/design-system/rooms/sound.ts';
import { mountVoiceRoom } from '../../lib/design-system/rooms/voice.ts';
import { mountUsageRoom } from '../../lib/design-system/rooms/usage.ts';
import { mountSkillsRoom } from '../../lib/design-system/rooms/skills.ts';
import { isStartArea } from '../../lib/design-system/start-route.ts';
import type { StartArea } from '../../lib/design-system/start-route.ts';
import { playSfx } from '../../lib/sfx.ts';
import { mountPaletteSheet } from '../../lib/design-system/palette-sheet.ts';
import { bindOp, type StartCtx } from './context.ts';
import { soundWashes } from './shared.ts';
import { splitFits } from '../../lib/split-panes.ts';
import { runViewTransition } from '../../lib/view-transition.ts';

/** Two rooms side by side need about a phone's width each. */
export const STUDIO_SPLIT_MIN = 720;
/** Whether the Board and the open room share the window. */
export const studioTwoPanes = (): boolean => splitFits(STUDIO_SPLIT_MIN);
/** Tell styles/parts/split.css when a window it would divide is kept whole. Returns
 *  whether that changed, so the caller can show the right rooms. */
export const syncPanes = (viewEl: HTMLElement): boolean => {
  const root = viewEl.querySelector<HTMLElement>('.start--studio');
  const whole = !studioTwoPanes();
  if (!root || root.hasAttribute('data-one-pane') === whole) return false;
  root.toggleAttribute('data-one-pane', whole);
  return true;
};

export const syncPaletteSheet = (start: StartCtx): void => {
  const { editorRoot, shell } = start;
  // Single owner of the phone's bottom edge: the tray and the palette sheet are
  // both fixed sheets there, and two of them stacked is one of them unreachable.
  // The tray is the transient one, so it wins while it is open and the palette
  // mirror comes back the moment it closes (onOpenChange calls this).
  //
  // Beat 0 has nothing to mirror (plan 182 section 3a): the room holds no
  // colour of its own, so a sheet there would peek an empty strip and eat the
  // bottom of the one screen the first pick has to fit in. The editor answers
  // the beat, and every commit re-asks through onPalette below.
  const want =
    start.activeArea === 'color' &&
    start.editor !== null &&
    !!editorRoot &&
    (start.editor.colourBeat?.() ?? 2) > 0 &&
    !(start.trayUi?.isOpen() ?? false);
  if (want && !start.paletteSheet) start.paletteSheet = mountPaletteSheet(shell, start.editor!, editorRoot!);
  else if (!want && start.paletteSheet) {
    start.paletteSheet.teardown();
    start.paletteSheet = null;
  }
};
export const syncVersionsEntry = (start: StartCtx): void => {
  const { versionsBtn, versionsLink } = start;
  if (start.activeArea === 'versions') start.versionsOffered = true;
  if (versionsBtn && versionsBtn.hidden === start.versionsOffered) {
    versionsBtn.hidden = !start.versionsOffered;
    start.bar.syncStrip(true); // the strip gained a room, so the ink re-measures
  }
  // The first publish has to stay one press away, so a system worth exporting
  // that has never published gets the quiet entry instead of the rail one - and
  // drops it again as soon as the rail entry latches on.
  if (versionsLink) versionsLink.hidden = start.versionsOffered || !start.worthExporting;
};
/** Re-read the room's signals and reveal what each of the two latches owes.
 *  Called from the two paths the studio already refreshes on - every room
 *  change and every committed edit - so a studio that grows mid-session
 *  reveals them without a reload, whichever room the edit was made in. */
/** "Fonts for Linux (.rpm)" packs the design system's own font files, so the row
 *  waits for one: with none it could only answer "No fonts to package yet" (plan
 *  320 S10). Re-read on every refresh, so adding a face reveals the row. The test
 *  is the export handler's own (exporting.ts). */
const syncFontPackage = (start: StartCtx): void => {
  const btn = start.shell.querySelector<HTMLElement>('[data-start-get-on-device]');
  if (!btn || !start.worthExporting) return;
  const assets: { _listUserAssets?: () => Promise<Array<{ id?: string; type?: string }>> } = start.host.assets as typeof start.host.assets & { _listUserAssets?: () => Promise<Array<{ id?: string; type?: string }>> };
  void assets._listUserAssets?.().then((list) => {
    btn.hidden = !list.some(a => a.type === 'font' && typeof a.id === 'string' && a.id.startsWith('user/fonts/'));
  }, () => { /* the row stays as it is */ });
};
/** Restore needs something to restore to: a furnished system with no checkpoint
 *  yet would open an empty dialog. Asked on every refresh until the door shows,
 *  including after Export has latched, because the first checkpoint is usually
 *  written later than that (an import's "Before import", a palette replace). */
const syncRecovery = (start: StartCtx, furnished: boolean): void => {
  const { shell } = start;
  const recovery = shell.querySelector<HTMLElement>('[data-start-recovery]');
  if (!furnished || !recovery?.hidden) return;
  void start.studio.listCheckpoints().then((list) => {
    if (shell.isConnected && list.length > 0) recovery.hidden = false;
  }, () => { /* no checkpoints readable, no door */ });
};
export const refreshFurnished = (start: StartCtx): void => {
  const { host } = start;
  // The harder latch is set, so both are, and a system worth exporting is furnished.
  if (start.worthExporting) { syncRecovery(start, true); syncFontPackage(start); }
  // Ownership is the other thing read here (the bar's emphasis follows it), and
  // it latches on `owned`: nothing in a session takes a system back. With both
  // latches set there is nothing left to read.
  if (start.worthExporting && start.boardState === 'owned') return;
  void readOverview(host as unknown as Parameters<typeof readOverview>[0])
    .then((model) => {
    const { furnishedOnly, shell } = start;
      if (!shell.isConnected) return;
      // Whose system this is decides the bar's filled action (plan 346, change
      // 1). Add from… only duplicates a door while the doors are up (plans/163
      // F2), and while Make it yours holds it in its menu.
      if (start.boardState !== 'owned') {
        start.boardState = boardState(model);
        start.bar?.applyEmphasis();
      }
      if (start.worthExporting) return;
      syncRecovery(start, model.furnished);
      if (!model.worthExporting) return;
      start.worthExporting = true;
      for (const el of furnishedOnly) if (!el.matches('[data-start-get-on-device]')) el.hidden = false;
      syncFontPackage(start);
      syncVersionsEntry(start);
    })
    .catch(() => {
      /* undiscoverable storage - the actions stay out of the way */
    });
};
export const selectRoom = (start: StartCtx, asked: StartArea, opts: { focus?: boolean; sfx?: boolean } = {}): void => {
  const { editorRoot, overviewPanel, roomBtns, versionsPanel } = start;
  // In two panes (lib/layout-posture.ts) the Board is the control pane and stays in
  // view, and the other pane is a room's work: asking for the Board there opens the
  // room that was last open beside the Board. On a first visit nothing has been, and the
  // other pane is the Board's own live column, the In context specimen (plan 346,
  // change 15): the doors in one pane and the specimen in the other.
  const split = studioTwoPanes();
  const area: StartArea = split && asked === 'overview' ? (start.lastRoom ?? 'overview') : asked;
  const changedArea = start.activeArea !== area;
  if (area !== 'overview') start.lastRoom = area;
  start.activeArea = area;
  start.editor?.closeOverlays(); // a popover anchored in the outgoing room must not linger
  if (!opts.sfx || start.boardState === null) refreshFurnished(start); // the install path runs through here too (selectRoom('color'))
  syncVersionsEntry(start); // before the focus loop: a hidden button cannot take it
  for (const btn of roomBtns) {
    const on = btn.dataset.dsRoom === area;
    if (on) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
    if (on && opts.focus) btn.focus();
  }
  start.bar.syncStrip();
  const applyPanels = (): void => {
    overviewPanel.hidden = !split && area !== 'overview';
    // The live column goes with the Board: beside it on a desk, under it on a
    // phone, the other pane in two panes until a room takes that pane.
    start.livePanel.hidden = area !== 'overview';
    start.soundPanel.hidden = area !== 'sound';
    if (area === 'sound') {
      if (start.sound) void start.sound.refresh();
      else start.sound = mountSoundRoom(start.soundPanel, { host: start.host, studio: start.studio, washes: soundWashes(start.host), changed: () => { start.rooms.refreshFurnished(); start.brand.wireRegistry(); } });
    } else start.sound?.suspend();
    start.voicePanel.hidden = area !== 'voice';
    if (area === 'voice') {
      if (start.voice) void start.voice.refresh();
      else start.voice = mountVoiceRoom(start.voicePanel, { host: start.host, studio: start.studio, changed: () => { start.rooms.refreshFurnished(); start.brand.wireRegistry(); } });
    } else start.voice?.suspend();
    start.usagePanel.hidden = area !== 'usage';
    if (area === 'usage') {
      if (start.usage) void start.usage.refresh();
      else start.usage = mountUsageRoom(start.usagePanel, { host: start.host, studio: start.studio, changed: () => { start.rooms.refreshFurnished(); start.brand.wireRegistry(); } });
    } else start.usage?.suspend();
    // Skills (plan 323): mounted on first open, like Rules, so a studio that
    // never opens the room never reads a skill.
    start.skillsPanel.hidden = area !== 'skills';
    if (area === 'skills') {
      if (start.skills) void start.skills.refresh();
      else start.skills = mountSkillsRoom(start.skillsPanel, { host: start.host });
    } else start.skills?.suspend();
    versionsPanel.hidden = area !== 'versions';
    editorRoot?.setAttribute('data-active-tab', area);
    if (area === 'overview' || split) start.overview?.refresh();
    if (area === 'versions') start.openVersions();
    syncPaletteSheet(start);
  };
  if (opts.sfx && changedArea) runViewTransition(applyPanels);
  else applyPanels();
  // Room navigation consumes import actions and keeps the current workspace.
  updateRouteParams({ area, tab: null, focus: area === 'color' ? routeParams().get('focus') : null, wheel: null, import: null, source: null, seed: null });
  if (opts.sfx) playSfx('click');
};
/**
 * Open what a `?focus=` (or an Overview door) asked for, in the room it
 * belongs to. One table for both, so a door and a link can never disagree.
 *
 * Every opener is optional on the handle and answers false when its room did
 * not render, which is how a locked or degraded studio degrades: the room
 * opens, the control does not, nothing throws. None of them writes - `pick`
 * and `stage` put a decision in front of the person and wait for it.
 */
export function openFocus(start: StartCtx, area: StartArea, focus: string): void {
  updateRouteParams({ focus });
  if (focus === 'looks') { void start.looks.openLooks(); return; }
  if (area === 'type') {
    if (focus === 'stage') start.editor?.openTypeStage?.('brand');
    return;
  }
  if (area !== 'color') return;
  if (focus === 'pick') {
    start.editor?.openPickCard?.();
    return;
  }
  if (focus === 'chart') {
    start.editor?.openColorChart();
    return;
  }
  if (focus === 'generate' || focus === 'curves' || focus === 'contrast' || focus === 'print') {
    start.editor?.openWing?.(focus);
  }
}
export function wireEditorPanels(start: StartCtx): void {
  const { editorRoot, shell } = start;
  // The bar (and on a desk the room strip under it) pins to the top of the page,
  // and on a phone the rooms sit in a bar fixed to the bottom edge. Keyboard focus
  // and a jump inside a room (the Tokens room's tiles, a skill on a phone) have to
  // land clear of both (WCAG 2.4.11). --ds-sticky-top and --ds-sticky-bottom are
  // their heights plus a breath, and the page reads them as its scroll padding
  // (styles/parts/start-bar.css). They sit on the root because the root is the
  // scroller, and they leave with the studio. Measured on every resize of either
  // block: the window, the type size, the phone's room bar stepping aside.
  const docEl = document.documentElement;
  const top = shell.querySelector<HTMLElement>('.ds-top');
  const roomBar = shell.querySelector<HTMLElement>('.ds-room-nav');
  let observer: ResizeObserver | null = null;
  const stopStickyTop = (): void => {
    window.removeEventListener('resize', syncStickyTop);
    observer?.disconnect();
    observer = null;
    docEl.style.removeProperty('--ds-sticky-top');
    docEl.style.removeProperty('--ds-sticky-bottom');
  };
  const syncStickyTop = (): void => {
    if (!top?.isConnected) { stopStickyTop(); return; }
    docEl.style.setProperty('--ds-sticky-top', `${Math.ceil(top.getBoundingClientRect().height) + 8}px`);
    // Only a room bar fixed to the edge covers the page; on a desk it is part of
    // the pinned block above.
    const navStyle = roomBar ? getComputedStyle(roomBar) : null;
    const below = roomBar && navStyle?.position === 'fixed' && navStyle.visibility !== 'hidden' ? roomBar.getBoundingClientRect().height : 0;
    if (below > 0) docEl.style.setProperty('--ds-sticky-bottom', `${Math.ceil(below) + 8}px`);
    else docEl.style.removeProperty('--ds-sticky-bottom');
  };
  syncStickyTop();
  window.addEventListener('resize', syncStickyTop);
  if (typeof ResizeObserver === 'function') {
    observer = new ResizeObserver(() => syncStickyTop());
    for (const el of [top, roomBar]) if (el) observer.observe(el);
  }
  start.unsubStickyTop = stopStickyTop;
  // Name each editor panel after the rail item that opens it (the editor renders
  // the panels; only this view knows what navigates to them).
  editorRoot?.querySelectorAll<HTMLElement>('[data-be-tab-panel]').forEach((panel) => {
    const key = panel.dataset.beTabPanel!;
    panel.id = `start-panel-${key}`;
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-labelledby', `ds-room-${key}`);
  });
}

export function wireRooms(start: StartCtx): void {
  const { host, marksArriving, overviewPanel, railEl, versionsLink } = start;
  railEl.addEventListener('click', (e) => {
    const area =
      (e.target as HTMLElement).closest<HTMLElement>('[data-ds-room]')?.dataset.dsRoom ?? '';
    if (isStartArea(area)) start.rooms.selectRoom(area, { sfx: true });
  });
  // The quiet first-publish entry opens the same panel. Focus goes with it: the
  // press hides the control that was made (syncVersionsEntry latches the rail
  // entry on), so a keyboard user needs somewhere to land.
  versionsLink?.addEventListener('click', () => start.rooms.selectRoom('versions', { focus: true, sfx: true }));

  // The room is selected BEFORE the Overview room mounts, so the panel's hidden
  // state is already true/false when the room takes its first reading (and the
  // arrival doesn't read the design system twice).
  //
  // Marks arriving from a hand-off take the focus with them. The send navigates
  // (or remounts), which destroys the control that was pressed along with the
  // dialog that restored focus to it, so without this a keyboard user is
  // returned to the top of the document. The rail item is the landing: it is a
  // real control, it names the room the marks arrive in, and the queue is the
  // next stop from there.
  start.rooms.selectRoom(start.activeArea, { focus: marksArriving });
  start.overview = mountOverviewRoom(overviewPanel, {
    host: host as unknown as Parameters<typeof mountOverviewRoom>[1]['host'],
    editor: () => start.editor,
    live: start.livePanel,
    goto: (area, focus) => {
      if (!isStartArea(area)) return;
      start.rooms.selectRoom(area, { focus: true, sfx: true });
      // A door names the room AND the control it wants open there - the same
      // pair `?focus=` carries, routed through the same openers, so the door and
      // the link can never land in different places.
      if (focus) start.rooms.openFocus(area, focus);
    },
    // The Overview's "Start from a file" door means exactly that, so it skips the
    // source list and opens on the file stage. OverviewCtx.openImport stays a
    // bare `() => void` - the room never learns the picker has stages.
    // Same picker, same first stage as the rail's "Add from…" (Andy, 2026-09-04: two
    // buttons, two different modals - unify). The door used to skip to the file stage.
    openLooks: start.looks.openLooks,
    openImport: () => {
      start.sources.openImport();
      playSfx('click');
    },
  });
}

export function wireFocusRoute(start: StartCtx): void {
  const { route } = start;
  // Deep-link: `#/start?area=color&focus=<wing>` opens that wing of the Colours
  // room (`chart` is the colour chart, the same target as `?wheel`). Same
  // consume-on-mount, no-op-when-degraded contract as the wheel flag.
  // `?seed=<hex>` primes the Generate wing's primary FIRST, so the wing opens
  // already showing ramps built from the carried colour (audit 167 F-A12 - the
  // added-chip's "Generate your palette from this colour" finally means it).
  if (route.focus) {
    if (start.activeArea === 'color' && route.seed) start.editor?.setGeneratePrimary?.(route.seed);
    start.rooms.openFocus(start.activeArea, route.focus);
  }

  // Deep-link: `#/start?area=color&group=<name>` reveals one INHERITED colour
  // group in the pane, folded and tagged Starter (plan 182 section 12) - minted
  // by the Tokens room's "Open" beside the starter neutrals, and the one thing
  // that ever draws a starter tile. Same consume-on-mount, no-op-when-degraded
  // contract as the wing flags above.
  if (start.activeArea === 'color' && route.group) start.editor?.openStarterGroup?.(route.group);
  start.editorRoot?.querySelectorAll<HTMLElement>('[data-be-wing]').forEach(wing => { wing.id = `start-wing-${wing.dataset.beWing}`; });
  if (start.editorRoot) bindDisclosureUrl(start.editorRoot);
}

export function roomsOps(start: StartCtx) {
  return {
    syncPaletteSheet: bindOp(start, syncPaletteSheet),
    syncVersionsEntry: bindOp(start, syncVersionsEntry),
    refreshFurnished: bindOp(start, refreshFurnished),
    selectRoom: bindOp(start, selectRoom),
    openFocus: bindOp(start, openFocus),
    wireEditorPanels: bindOp(start, wireEditorPanels),
    wireRooms: bindOp(start, wireRooms),
    wireFocusRoute: bindOp(start, wireFocusRoute),
  };
}

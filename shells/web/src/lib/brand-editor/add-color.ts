// SPDX-License-Identifier: MPL-2.0
/**
 * brand editor: adding colours and the post-add chip.
 *
 * Every function takes the shared `bedit: BrandEditorCtx` first (see context.ts). Sibling
 * calls in this file are direct; anything in another module, and any function used as
 * a value (an event listener), goes through `bedit.<module>.<fn>`. Extracted verbatim
 * from mountBrandEditor() by scripts/split-closure.ts.
 */
import { nameColor } from '../color-namer.ts';
import { addSwatch, setSwatchCmykLock, setSwatchSpotLock, walkSwatches } from '../brand-doc.ts';
import { serializeColor, storageFormatOf } from '../color-formats.ts';
import { t, tRaw } from '../../i18n.ts';
import { announce } from '../../a11y.ts';
import { playSfx } from '../sfx.ts';
import { COLOR_NOTATION_EXAMPLES, mountAddColor } from '../design-system/add-color.ts';
import { COLOUR_ENTRIES_EVENT } from '../design-system/add-color.ts';
import type { ColorEntry, PaletteFileEntries } from '../design-system/add-color.ts';
import { assignRole, roleLabel, roleWords } from '../design-system/roles.ts';
import { bindOp, type BrandEditorCtx } from './context.ts';

/** Put the chip away. Called by the next add, by Dismiss, by either action
 *  once it has run, and by the host on a room change (closeOverlays). */
export const clearAddedChip = (bedit: BrandEditorCtx): void => {
  const { addedEl } = bedit;
  bedit.addedSwatch = null;
  if (addedEl) addedEl.hidden = true;
};
/** Hand focus back to the field the add came from. Both actions retire the
 *  chip that holds the pressed button, so without this a keyboard user
 *  restarts from the top of the page (the same hand-off handBackPalFocus
 *  makes for the bulk bar). */
export const focusAddField = (bedit: BrandEditorCtx): void => {
  const { root } = bedit;
  root.querySelector<HTMLElement>('[data-ds-addc-input]')?.focus();
};
/**
 * The chip in its "this colour now has the primary role" state - what a press
 * of "Use as primary?" leaves behind, and what the very first colour of all
 * shows straight away (it becomes the primary on arrival, plan 182 section
 * 5.2). One action is left, Fine-tune, and the ✕.
 *
 * The generate handover is NOT here any more. It was a link on this chip,
 * which a dismiss took away with it; it is the `.be-generate-cta` panel now,
 * which is on screen for the whole of beat 1.
 */
export const showPrimarySetChip = (bedit: BrandEditorCtx, name: string): void => {
  const { addedNameEl, addedPrimaryBtn, addedTuneBtn } = bedit;
  if (addedPrimaryBtn) addedPrimaryBtn.hidden = true;
  if (addedTuneBtn) addedTuneBtn.hidden = false;
  if (addedNameEl) addedNameEl.textContent = tRaw('{role} is now {name}', { role: roleLabel('primary', roleWords(bedit.doc)), name });
  addedTuneBtn?.focus();
};
export const showAddedChip = (bedit: BrandEditorCtx, one: { path: string[]; name: string; hex: string }, primarySet = false): void => {
  const { addedEl, addedNameEl, addedPrimaryBtn, addedSw, addedTuneBtn } = bedit;
  if (!addedEl || !addedNameEl) return;
  bedit.addedSwatch = { path: one.path, name: one.name };
  addedNameEl.textContent = one.name;
  // A previous chip may have ended in the primary-set state (the offer button
  // hidden) - a fresh add starts with both actions back.
  if (addedPrimaryBtn) {
    addedPrimaryBtn.hidden = false;
    const words = roleWords(bedit.doc);
    addedPrimaryBtn.textContent = words.size ? tRaw('Use as {role}?', { role: roleLabel('primary', words) }) : t('Use as primary?');
  }
  if (addedTuneBtn) addedTuneBtn.hidden = false;
  addedSw?.style.setProperty('--sw', one.hex || 'transparent');
  addedEl.hidden = false;
  if (primarySet) showPrimarySetChip(bedit, one.name);
  else addedPrimaryBtn?.focus();
};
// ── Level 0: Add a colour ───────────────────────────────────────────────────
// The module parses; this callback is the only thing that writes. One colour
// in, one addSwatch out - nothing derived, nothing suggested-into (plan 97 section 3
// principle 1). Notation is preserved as typed: storageFormatOf maps `#…`→hex,
// `rgb(…)`→rgb, `hsl(…)`→hsl and everything else to the app's LCH default.
/**
 * The room's write for "here are n colours" - one `addSwatch` each, one
 * persist for the batch. Returns how many arrived.
 *
 * Exposed on the handle as `addColors` (plan 97 section 2b) because it writes into
 * the doc THIS editor is holding. A caller that keeps its own snapshot of the
 * installed document and writes into that instead would reinstall the snapshot
 * - silently reverting every edit made in the room since it was taken. There
 * is one live document; this is the way in.
 *
 * `reveal` is the room's own affordance (confirm the new swatch, announce it)
 * and belongs to a press made IN the room. A tray add announces for itself
 * from the panel the press happened in, and must not put a chip in the Add
 * hero for a colour that was added somewhere else.
 */
export const addColorEntries = (bedit: BrandEditorCtx, entries: ColorEntry[], reveal = false, group?: string): number => {
  if (entries.length) bedit.state.pushUndo(entries.length === 1 ? t('Add colour') : t('Add colours'));
  // Was this room empty of the person's own colour before the add? That is
  // what makes the next line the FIRST colour, and the first colour becomes
  // the primary (plan 182 section 5.2) - it is what nine people in ten mean
  // by it, and asking would be asking about a decision already made.
  const wasEmpty = bedit.ramps.ownColorCount() === 0;
  const added: Array<{ path: string[]; name: string; hex: string }> = [];
  for (const e of entries) {
    // The picker card names the colour it committed; a scan of pasted text
    // has no name to report, so the room's own namer answers for those.
    const name = e.name?.trim() || nameColor(e.hex);
    const path = addSwatch(bedit.doc, 'custom', name, serializeColor(e.hex, storageFormatOf(e.value)), group ? { displayGroup: group } : {});
    if (path) {
      if (e.cmyk) setSwatchCmykLock(bedit.doc, path, e.cmyk);
      if (e.spot) setSwatchSpotLock(bedit.doc, path, { name: e.spot });
      added.push({ path, name, hex: e.hex });
    }
  }
  if (!added.length) return 0;
  // Deliberately UNSCOPED (no context), for the reason the chip's own "Use as
  // primary?" is: a colour someone names as their primary is the primary in
  // both themes, unlike surface and text, which each theme inverts. With
  // colourways, unscoped means the canonical lead in both modes: the other
  // leads keep their own primaries.
  const first = added[0]!;
  const firstKey = walkSwatches(bedit.doc, bedit.state.editContext())
    .find(s => s.path.length === first.path.length && s.path.every((seg, i) => seg === first.path[i]))?.key;
  const tookPrimary = !!(wasEmpty && added.length === 1 && firstKey && assignRole(bedit.doc, 'primary', firstKey));
  bedit.ramps.repaintPalette(); bedit.state.persist(true); playSfx('click');
  if (reveal) {
    clearAddedChip(bedit);   // one chip at a time: the previous add has had its answer
    if (added.length === 1) {
      showAddedChip(bedit, first, tookPrimary);
      announce(tookPrimary
        ? tRaw('{role} is now {name}', { role: roleLabel('primary', roleWords(bedit.doc)), name: first.name })
        : tRaw('{name} added', { name: first.name }));
    } else {
      announce(tRaw('{n} colours added', { n: added.length }));
    }
  }
  return added.length;
};
/** The add row's field, the one place the pick card writes its live value. */
export const addField = (bedit: BrandEditorCtx): HTMLInputElement | null => { const { root } = bedit; return root.querySelector<HTMLInputElement>('[data-ds-addc-input]'); };
/**
 * Beat 0 spells the notations out in full under the add area's own title; the
 * compact one-row field (plan 346, a system with colours of its own) has no
 * title, so its placeholder carries the area's name instead. The example values
 * stay untranslated (they are values, not prose).
 */
export function syncAddPlaceholder(bedit: BrandEditorCtx): void {
  const field = addField(bedit);
  if (!field) return;
  field.placeholder = bedit.beat === 0
    ? `${t('Paste a colour')} · ${COLOR_NOTATION_EXAMPLES}`
    : t('Paste colours or use an image');
}
// Role reads and writes from the strip take `bedit.state.editContext()`: the
// mode the strip is reading, and therefore the ONE it may write, plus the lead.
// A derived doc's light and dark roles are deliberately inverted (surface is the
// lightest neutral in one and the darkest in the other), so an unscoped write
// from the strip would overwrite dark mode with the light theme's choices.
export function wireAddedChip(bedit: BrandEditorCtx): void {
  const { addedEl } = bedit;
  addedEl?.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (target.closest('[data-be-added-dismiss]')) { bedit.addColor.clearAddedChip(); bedit.addColor.focusAddField(); return; }
    if (target.closest('[data-be-added-tune]')) {
      const path = bedit.addedSwatch?.path ?? null;
      bedit.addColor.clearAddedChip();       // before the popover opens - it takes focus itself
      bedit.swatchEditor.openSwatchAt(path);
      return;
    }
    if (!target.closest('[data-be-added-primary]') || !bedit.addedSwatch) return;
    // Deliberately UNSCOPED (no context), as for a logo's main colour (see
    // setLogoRoles in logos.ts): a colour someone names as their primary is the
    // brand's primary in both themes, unlike surface and text, which each theme
    // inverts. With colourways, that is the canonical lead in both modes.
    const path = bedit.addedSwatch.path;
    const name = bedit.addedSwatch.name;
    const key = bedit.swatches.find(s => s.path.length === path.length && s.path.every((seg, i) => seg === path[i]))?.key;
    if (!key || !assignRole(bedit.doc, 'primary', key)) { bedit.addColor.clearAddedChip(); bedit.addColor.focusAddField(); return; }
    bedit.ramps.repaintPalette(); bedit.state.persist(true); playSfx('click');
    // The chip STAYS as a confirmation (plans/163 F3 - retiring the whole row
    // here used to destroy the only handover to Generate). The handover is the
    // `.be-generate-cta` panel now, which the same repaint has just re-titled
    // after this colour, so the chip's remaining job is to say what happened.
    bedit.addColor.showPrimarySetChip(name);
    announce(tRaw('{role} is now {name}', { role: roleLabel('primary', roleWords(bedit.doc)), name }));
  });
}

export function wireAddColorMount(bedit: BrandEditorCtx): void {
  const { cleanups, opts } = bedit;
  const addColorMount = bedit.ramps.$('[data-be-addcolor]') as HTMLElement | null; bedit.addColorMount = addColorMount as BrandEditorCtx['addColorMount'];
  if (addColorMount) {
    const teardownAdd = mountAddColor(addColorMount, {
      t: (source, params) => (params ? tRaw(source, params) : t(source)),
      onAdd: (entries: ColorEntry[]) => { bedit.addColor.addColorEntries(entries, true); },
      // The chip opens the studio's OWN swatch card in pick mode (plan 182
      // section 5.1) - the same OKLCH picker a tile opens, with Add colour as
      // its footer instead of Delete/Save. One picker in the room, not two.
      onOpenPicker: (anchor, current) => { bedit.swatchEditor.openPickCard(anchor, current); },
      // "From an image" is the studio's existing image source, reached through
      // the host rather than re-implemented: sample → colour cloud → census →
      // tray, exactly as the source picker's image tile does it. Without a host
      // that offers it, the button is not rendered at all.
      onImageFile: opts.scanImage ? (file: File) => { opts.scanImage?.(file); } : undefined,
    });
    cleanups.push(teardownAdd);
  }
  wireAddColorDrop(bedit);
}

/** Text files whose colours are worth reading straight into the add row: a
 *  stylesheet, a token file, a plain list. */
const COLOUR_TEXT = /\.(?:css|scss|less|json|txt|svg)$/i;
/** Palettes other apps save. Read as files, so names, CMYK and spot inks stay. */
const PALETTE_FILE = /\.(?:gpl|ase)$/i;
/** More than enough for any palette; the parser stops at its own cap anyway. */
const DROP_TEXT_LIMIT = 1_000_000;

/**
 * The add area is a drop area (plan 346 change 18): drop an image and the
 * studio's own image source reads it (the same door as the image button), drop
 * a colour list or a stylesheet and its text goes into the field, where the row
 * parses the text as if it had been pasted. Nothing is added by the drop itself:
 * one colour still waits for Add, several for Add all or Add selected.
 */
export function wireAddColorDrop(bedit: BrandEditorCtx): void {
  const { cleanups, opts } = bedit;
  const zone = bedit.ramps.$('[data-be-addcolor-drop]') as HTMLElement | null;
  if (!zone) return;
  const carries = (e: DragEvent): boolean => {
    const types = e.dataTransfer?.types ?? [];
    return types.includes('Files') || types.includes('text/plain');
  };
  const fill = (text: string): void => {
    const field = bedit.addColor.addField();
    if (!field || !text.trim()) return;
    field.value = text.slice(0, DROP_TEXT_LIMIT);
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.focus();
  };
  const readPalette = async (file: File): Promise<void> => {
    const { readPaletteFile } = await import('@lolly-tools/node-shell/palette-file');
    const read = file.size > DROP_TEXT_LIMIT ? null : readPaletteFile(new Uint8Array(await file.arrayBuffer()));
    const detail: PaletteFileEntries = { found: (read?.colours ?? []).map(c => ({ ...c, value: c.hex })), filename: file.name };
    zone.querySelector('[data-be-addcolor]')?.dispatchEvent(new CustomEvent(COLOUR_ENTRIES_EVENT, { detail }));
  };
  const onOver = (e: DragEvent): void => {
    if (!carries(e)) return;
    e.preventDefault(); e.stopPropagation();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    zone.classList.add('is-dragover');
  };
  const onLeave = (e: DragEvent): void => {
    if (!e.relatedTarget || !zone.contains(e.relatedTarget as Node)) zone.classList.remove('is-dragover');
  };
  const onDrop = (e: DragEvent): void => {
    if (!carries(e)) return;
    e.preventDefault(); e.stopPropagation();
    zone.classList.remove('is-dragover');
    const files = [...(e.dataTransfer?.files ?? [])];
    const image = files.find(f => f.type.startsWith('image/') && f.type !== 'image/svg+xml');
    if (image) { opts.scanImage?.(image); return; }
    const palette = files.find(f => PALETTE_FILE.test(f.name));
    if (palette) { void readPalette(palette); return; }
    const text = files.find(f => f.type.startsWith('text/') || COLOUR_TEXT.test(f.name));
    if (text) { void text.slice(0, DROP_TEXT_LIMIT).text().then(fill, () => {}); return; }
    fill(e.dataTransfer?.getData('text/plain') ?? '');
  };
  // Once the system has colours the field is shut (brand-studio.css). The palette's
  // button opens and shuts the field, and a drag over the palette opens the field.
  const panel = zone.parentElement;
  const setOpen = (open: boolean): void => {
    zone.toggleAttribute('data-open', open);
    panel?.querySelector('[data-be-paste]')?.setAttribute('aria-expanded', String(open));
  };
  const onPaste = (e: Event): void => {
    if (!(e.target as HTMLElement).closest('[data-be-paste]')) return;
    setOpen(!zone.hasAttribute('data-open'));
    if (zone.hasAttribute('data-open')) bedit.addColor.addField()?.focus();
  };
  const onEnter = (e: DragEvent): void => { if (carries(e)) setOpen(true); };
  panel?.addEventListener('click', onPaste);
  panel?.addEventListener('dragenter', onEnter);
  // A repaint redraws the button, so its state is set again from the field's.
  bedit.paletteHooks.push(() => { panel?.querySelector('[data-be-paste]')?.setAttribute('aria-expanded', String(zone.hasAttribute('data-open'))); });
  zone.addEventListener('dragover', onOver);
  zone.addEventListener('dragleave', onLeave);
  zone.addEventListener('drop', onDrop);
  cleanups.push(() => {
    panel?.removeEventListener('click', onPaste);
    panel?.removeEventListener('dragenter', onEnter);
    zone.removeEventListener('dragover', onOver);
    zone.removeEventListener('dragleave', onLeave);
    zone.removeEventListener('drop', onDrop);
  });
}

export function addColorOps(bedit: BrandEditorCtx) {
  return {
    clearAddedChip: bindOp(bedit, clearAddedChip),
    focusAddField: bindOp(bedit, focusAddField),
    showPrimarySetChip: bindOp(bedit, showPrimarySetChip),
    showAddedChip: bindOp(bedit, showAddedChip),
    addColorEntries: bindOp(bedit, addColorEntries),
    addField: bindOp(bedit, addField),
    syncAddPlaceholder: bindOp(bedit, syncAddPlaceholder),
    wireAddedChip: bindOp(bedit, wireAddedChip),
    wireAddColorMount: bindOp(bedit, wireAddColorMount),
    wireAddColorDrop: bindOp(bedit, wireAddColorDrop),
  };
}

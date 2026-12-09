// SPDX-License-Identifier: MPL-2.0
/** A catalog preview of every glyph in one set, including brand styling and SVG download. */
import type { ClipboardAPI, EmojiAPI, ExportAPI, TokensAPI } from '@lolly-tools/core/host-v1';
import type { EmojiPackPinV1, EmojiPaletteEntryV1 } from '@lolly-tools/core/emoji-v1';
import { expandEmojiHex } from '../../../../engine/src/emoji-treatment.ts';
import { applyEmojiCategories, filterEmojiSet, loadEmojiSet } from '../lib/emoji-set.ts';
import type { EmojiRenderStyle, EmojiSetArt, EmojiSetArtwork, EmojiSetEntry } from '../lib/emoji-set.ts';
import { EMOJI_CATEGORY_IDS, EMOJI_CATEGORY_LABELS, emojiCategoryIndex, emojiCategoryValue } from '../lib/emoji-categories.ts';
import { zipAsync } from '../lib/zip.ts';
import { tRaw as t } from '../i18n.ts';
import { mountColorField, setSwatchSource, type ColorSwatchOption } from './color-field.ts';
import './emoji-set-browser.css';

let customColorSeq = 0;

export interface EmojiSetBrowserSwatch {
  id: string;
  label: string;
  hex: string;
  group?: string;
}

export interface EmojiSetBrowserOptions {
  packName?: string;
  license?: string;
  attribution?: string;
  palette?: readonly EmojiSetBrowserSwatch[];
}

interface BrowserHost {
  emoji?: EmojiAPI;
  clipboard: Pick<ClipboardAPI, 'writeText'>;
  tokens?: Pick<TokensAPI, 'colors'>;
  export?: Pick<ExportAPI, 'download'>;
}

const FALLBACK_SWATCHES: readonly EmojiSetBrowserSwatch[] = [
  { id: 'brand-pine', label: 'Pine', hex: '#0c322c' },
  { id: 'brand-mint', label: 'Mint', hex: '#30ba78' },
  { id: 'brand-coral', label: 'Coral', hex: '#fe7c3f' },
  { id: 'brand-blue', label: 'Blue', hex: '#2453ff' },
  { id: 'brand-violet', label: 'Violet', hex: '#7c3aed' },
  { id: 'brand-amber', label: 'Amber', hex: '#d97706' },
  { id: 'brand-ink', label: 'Ink', hex: '#111827' },
];

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

/** An element in the SVG namespace, checked by namespace so a node from another window still counts. */
function isSvgElement(node: Element): node is SVGElement {
  return node.namespaceURI === 'http://www.w3.org/2000/svg';
}

/** Parse one admitted emoji SVG into a node this document can hold, or null if the
 *  parser refuses it. Never HTML: an XML document cannot carry markup of its own. */
function parseInlineSvg(markup: string): SVGElement | null {
  try {
    const parsed = new DOMParser().parseFromString(markup, 'image/svg+xml');
    const root = parsed.documentElement;
    if (root?.nodeName !== 'svg' || parsed.querySelector('parsererror')) return null;
    const node = document.importNode(root, true);
    if (!isSvgElement(node)) return null;
    node.setAttribute('aria-hidden', 'true');
    node.setAttribute('focusable', 'false');
    return node;
  } catch { return null; }
}

function button(text: string, className = 'btn'): HTMLButtonElement {
  const el = element('button', className, text);
  el.type = 'button';
  return el;
}

function slugPart(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'emoji';
}

function normalizeSwatches(raw: readonly EmojiSetBrowserSwatch[]): {
  brandPalette: EmojiPaletteEntryV1[];
  chips: EmojiSetBrowserSwatch[];
  pickerSwatches: ColorSwatchOption[];
} {
  const normalized: EmojiSetBrowserSwatch[] = [];
  for (const item of raw) {
    const hex = expandEmojiHex(item.hex);
    if (!hex) continue;
    normalized.push({ id: item.id || hex, label: item.label || hex, hex, group: item.group });
  }
  const source = normalized.length ? normalized : FALLBACK_SWATCHES.map(item => ({ ...item }));
  const nonSpectrum = source.filter(item => item.group !== 'spectrum');
  const brandSource = nonSpectrum.length ? nonSpectrum : source;
  const brandPalette: EmojiPaletteEntryV1[] = brandSource.map((item, idx) => ({
    id: `${idx}-${item.id}`,
    hex: item.hex,
  }));
  const pickerSwatches: ColorSwatchOption[] = brandSource.map(item => ({
    value: item.hex,
    label: item.label,
    group: item.group ?? null,
    ref: null,
  }));

  // Pick a compact, distinct swatch row: named brand colours and mid-ramp steps first.
  const core = brandSource.filter(item => !item.group && !/\s[1-46-9]$/.test(item.label));
  const candidates = [...core, ...brandSource, ...source];
  const seenHex = new Set<string>();
  const chips: EmojiSetBrowserSwatch[] = [];
  for (const item of candidates) {
    if (seenHex.has(item.hex)) continue;
    seenHex.add(item.hex);
    chips.push(item);
    if (chips.length >= 8) break;
  }
  return { brandPalette, chips, pickerSwatches };
}

class EmojiSetBrowser {
  readonly root = element('section', 'emoji-set-browser');
  readonly search = element('input');
  readonly selectToggle = button(t('Select'), 'btn emoji-set-select-btn');
  readonly filter = element('select');
  readonly categories = element('optgroup');
  readonly count = element('p', 'emoji-set-count');
  readonly styleBar = element('div', 'emoji-set-style-bar');
  readonly modeGroup = element('div', 'emoji-style-modes');
  readonly influenceWrap = element('label', 'emoji-style-influence');
  readonly influenceInput = element('input');
  readonly influenceOut = element('output');
  readonly swatchesWrap = element('div', 'emoji-style-swatches');
  readonly customWrap = element('div', 'emoji-swatch-custom');
  readonly grid = element('div', 'emoji-set-grid');
  readonly empty = element('p', 'emoji-set-empty');
  readonly detail = element('div', 'emoji-set-detail');
  readonly large = element('span', 'emoji-set-large');
  readonly label = element('strong');
  readonly code = element('code');
  readonly copy = button(t('Copy emoji'));
  readonly downloadSvg = button(t('Download SVG'), 'btn btn--primary emoji-set-download-btn');
  readonly copySvg = button(t('Copy SVG'));
  readonly clearPicked = button(t('Clear'));
  readonly message = element('span', 'emoji-set-message');
  readonly ready: Promise<void>;

  private host: BrowserHost;
  private pin: EmojiPackPinV1;
  private opts: EmojiSetBrowserOptions;
  private stopped = false;
  private set: EmojiSetArtwork | null = null;
  private singleInkSet = false;
  private styleMode: 'original' | 'brand' | 'mono' = 'original';
  private strengthPct = 65;
  private monoHex: string | null = null;
  private brandPalette: EmojiPaletteEntryV1[] = [];
  private swatchChips: EmojiSetBrowserSwatch[] = [];
  private readonly colorFieldId = `emoji-mono-${++customColorSeq}`;
  private selectMode = false;
  private picked = new Map<string, EmojiSetEntry>();
  private selected: EmojiSetEntry | null = null;
  private selectedButton: HTMLButtonElement | null = null;
  private focused: HTMLButtonElement | null = null;
  private observer: IntersectionObserver | null = null;
  private cells = new Map<HTMLButtonElement, EmojiSetEntry>();
  private pending = new Set<HTMLButtonElement>();
  private drawing = false;
  private styleGeneration = 0;
  private influenceTimer: ReturnType<typeof setTimeout> | null = null;
  private customColorTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(container: HTMLElement, host: BrowserHost, pin: EmojiPackPinV1, opts: EmojiSetBrowserOptions = {}) {
    this.host = host;
    this.pin = pin;
    this.opts = opts;
    const initialPalette = normalizeSwatches(opts.palette ?? []);
    this.brandPalette = initialPalette.brandPalette;
    this.swatchChips = initialPalette.chips;
    setSwatchSource(this.colorFieldId, initialPalette.pickerSwatches);
    this.build();
    container.replaceChildren(this.root);
    this.ready = this.load();
    if (!opts.palette?.length && host.tokens?.colors) {
      void this.loadBrandTokens();
    }
  }

  private async loadBrandTokens(): Promise<void> {
    try {
      const colors = await this.host.tokens?.colors();
      if (this.stopped || !colors?.length) return;
      const mapped: EmojiSetBrowserSwatch[] = colors.map(swatch => ({
        id: swatch.ref,
        label: swatch.name ?? swatch.ref,
        hex: swatch.value,
      }));
      const next = normalizeSwatches(mapped);
      this.brandPalette = next.brandPalette;
      this.swatchChips = next.chips;
      setSwatchSource(this.colorFieldId, next.pickerSwatches);
      this.rebuildSwatchControls();
      if (this.styleMode === 'brand') this.refreshStyle();
    } catch {
      /* starter fallback swatches remain ready */
    }
  }

  private build(): void {
    this.root.setAttribute('aria-label', t('Browse emoji set'));

    this.search.type = 'search';
    this.search.placeholder = t('Search by name, emoji or code');
    this.search.setAttribute('aria-label', t('Search emoji set'));
    this.search.autocomplete = 'off';
    this.search.addEventListener('input', () => this.render());

    this.selectToggle.dataset.emojiSelectMode = '';
    this.selectToggle.setAttribute('aria-pressed', 'false');
    this.selectToggle.addEventListener('click', () => this.toggleSelectMode());

    const topRow = element('div', 'emoji-set-top-row');
    topRow.append(this.search, this.selectToggle);

    this.filter.setAttribute('aria-label', t('Show'));
    const kinds = element('optgroup');
    kinds.label = t('Glyph type');
    for (const [value, label] of [
      ['all', t('All glyphs')],
      ['emoji', t('Emoji without skin tones')],
      ['tones', t('Skin tones')],
      ['custom', t('Custom symbols')],
    ]) {
      const option = element('option', '', label);
      option.value = value!;
      kinds.append(option);
    }
    this.categories.label = t('Category');
    this.categories.disabled = true;
    for (const id of EMOJI_CATEGORY_IDS) {
      const option = element('option', '', t(EMOJI_CATEGORY_LABELS[id]));
      option.value = emojiCategoryValue(id);
      this.categories.append(option);
    }
    this.filter.append(kinds, this.categories);
    this.filter.addEventListener('change', () => this.render());

    this.count.setAttribute('role', 'status');
    const controls = element('div', 'emoji-set-controls');
    controls.append(this.filter, this.count);

    this.buildStyleBar();

    const header = element('div', 'emoji-set-header');
    header.append(topRow, controls, this.styleBar);

    this.grid.setAttribute('role', 'group');
    this.grid.setAttribute('aria-label', t('Glyphs'));
    this.grid.addEventListener('keydown', event => this.navigate(event));
    this.grid.addEventListener('click', event => {
      const cell = (event.target as Element).closest<HTMLButtonElement>('button');
      if (!cell || !this.cells.has(cell)) return;
      const additive = this.selectMode || event.shiftKey || event.metaKey || event.ctrlKey;
      if (additive) this.togglePick(cell);
      this.select(cell);
    });
    this.grid.addEventListener('focusin', event => {
      const cell = event.target as HTMLButtonElement;
      if (!this.cells.has(cell)) return;
      if (this.focused) this.focused.tabIndex = -1;
      cell.tabIndex = 0;
      this.focused = cell;
      this.queue(cell);
    });

    // Arrow keys and touch browsing belong to this surface, not asset paging.
    this.root.addEventListener('keydown', event => {
      if (event.key.startsWith('Arrow') || event.key === 'Home' || event.key === 'End') event.stopPropagation();
    });
    this.root.addEventListener('touchstart', event => event.stopPropagation(), { passive: true });
    this.empty.setAttribute('role', 'status');

    const metaLine = element('div', 'emoji-set-meta-line');
    metaLine.append(this.label, this.code);

    this.downloadSvg.dataset.emojiDownload = '';
    this.copySvg.dataset.emojiCopySvg = '';
    this.clearPicked.dataset.emojiClearPicked = '';
    this.clearPicked.hidden = true;

    // Keep `this.copy` as the first button inside `.emoji-set-info`.
    const info = element('div', 'emoji-set-info');
    info.append(metaLine, this.copy, this.downloadSvg, this.copySvg, this.clearPicked, this.message);
    this.message.setAttribute('role', 'status');

    this.copy.addEventListener('click', () => { void this.copySelected(); });
    this.downloadSvg.addEventListener('click', () => { void this.downloadSelectedSvgs(); });
    this.copySvg.addEventListener('click', () => { void this.copySelectedSvg(); });
    this.clearPicked.addEventListener('click', () => this.clearSelection());

    this.detail.append(this.large, info);
    this.detail.hidden = true;

    const scroll = element('div', 'emoji-set-scroll');
    scroll.append(this.grid, this.empty);
    this.root.append(header, scroll, this.detail);

    if (typeof IntersectionObserver !== 'undefined') {
      this.observer = new IntersectionObserver(entries => {
        for (const entry of entries) if (entry.isIntersecting) this.queue(entry.target as HTMLButtonElement);
      }, { root: scroll, rootMargin: '120px' });
    }
  }

  private buildStyleBar(): void {
    this.modeGroup.setAttribute('role', 'group');
    this.modeGroup.setAttribute('aria-label', t('Colour style'));
    for (const [mode, text] of [
      ['original', t('Original')],
      ['brand', t('Brand')],
      ['mono', t('Mono')],
    ] as const) {
      const btn = element('button', 'emoji-style-mode-btn', text);
      btn.type = 'button';
      btn.dataset.styleMode = mode;
      btn.setAttribute('aria-pressed', String(mode === this.styleMode));
      btn.addEventListener('click', () => this.setStyleMode(mode));
      this.modeGroup.append(btn);
    }

    const infText = element('span', '', t('Brand influence'));
    this.influenceInput.type = 'range';
    this.influenceInput.min = '0';
    this.influenceInput.max = '100';
    this.influenceInput.step = '5';
    this.influenceInput.value = String(this.strengthPct);
    this.influenceInput.dataset.brandInfluence = '';
    this.influenceInput.setAttribute('aria-label', t('Brand influence'));
    this.influenceOut.textContent = `${this.strengthPct}%`;
    this.influenceInput.addEventListener('input', () => {
      this.strengthPct = Number(this.influenceInput.value) || 0;
      this.influenceOut.textContent = `${this.strengthPct}%`;
      if (this.influenceTimer) clearTimeout(this.influenceTimer);
      this.influenceTimer = setTimeout(() => {
        this.influenceTimer = null;
        this.refreshStyle();
      }, 45);
    });
    this.influenceWrap.append(infText, this.influenceInput, this.influenceOut);
    this.influenceWrap.hidden = true;

    this.swatchesWrap.setAttribute('role', 'group');
    this.swatchesWrap.setAttribute('aria-label', t('Mono colour'));
    this.swatchesWrap.hidden = true;
    this.rebuildSwatchControls();

    this.styleBar.append(this.modeGroup, this.influenceWrap, this.swatchesWrap);
  }

  private closeOpenCustomPopover(): void {
    const openPopover = this.customWrap.querySelector<HTMLElement>('.color-popover:not([hidden])');
    if (openPopover) {
      this.customWrap.querySelector<HTMLButtonElement>('.color-trigger')?.click();
    }
  }

  private mountCustomColorPicker(): void {
    this.closeOpenCustomPopover();
    const seed = this.monoHex ?? this.swatchChips[0]?.hex ?? '#0c322c';
    const field = mountColorField(this.customWrap, this.colorFieldId, {
      value: seed,
      onChange: (raw) => this.onCustomColorChange(raw),
    });
    field.dataset.swatchSource = this.colorFieldId;
    field.dataset.colorLabel = t('Custom colour');
    const fine = field.querySelector<HTMLElement>('[data-color-fine]');
    const fineToggle = field.querySelector<HTMLElement>('[data-color-fine-toggle]');
    if (fine) fine.hidden = false;
    if (fineToggle) fineToggle.setAttribute('aria-expanded', 'true');
    const trigger = field.querySelector<HTMLButtonElement>('.color-trigger');
    if (trigger) {
      trigger.dataset.monoCustom = '';
      trigger.title = t('Custom colour');
      trigger.setAttribute('aria-label', t('Custom colour'));
    }
  }

  private syncSwatchSelection(): void {
    const chipHexes = new Set<string>(this.swatchChips.map(chip => chip.hex));
    for (const btn of this.swatchesWrap.querySelectorAll<HTMLButtonElement>('[data-mono-hex]')) {
      const val = btn.dataset.monoHex || null;
      btn.setAttribute('aria-pressed', String(this.monoHex === val));
    }
    const customActive = Boolean(this.monoHex && !chipHexes.has(this.monoHex));
    this.customWrap.dataset.active = String(customActive);
  }

  private onCustomColorChange(raw: string): void {
    const candidate = raw.startsWith('#') && raw.length === 9 ? raw.slice(0, 7) : raw;
    const hex = expandEmojiHex(candidate);
    if (!hex || this.stopped) return;
    this.monoHex = hex;
    this.styleMode = 'mono';
    this.syncSwatchSelection();
    if (this.customColorTimer) clearTimeout(this.customColorTimer);
    this.customColorTimer = setTimeout(() => {
      this.customColorTimer = null;
      this.refreshStyle();
    }, 35);
  }

  private rebuildSwatchControls(): void {
    this.closeOpenCustomPopover();
    this.swatchesWrap.replaceChildren();
    if (this.singleInkSet) {
      const caption = element('span', 'emoji-swatch-label', t('Colour'));
      const autoBtn = element('button', 'emoji-swatch-auto', t('Auto'));
      autoBtn.type = 'button';
      autoBtn.dataset.monoHex = '';
      autoBtn.setAttribute('aria-pressed', String(this.monoHex === null));
      autoBtn.addEventListener('click', () => this.setMonoHex(null));
      this.swatchesWrap.append(caption, autoBtn);
    }
    for (const chip of this.swatchChips) {
      const dot = element('button', 'emoji-swatch-dot');
      dot.type = 'button';
      dot.dataset.monoHex = chip.hex;
      dot.style.setProperty('--swatch', chip.hex);
      dot.title = `${chip.label} (${chip.hex})`;
      dot.setAttribute('aria-label', `${chip.label} ${chip.hex}`);
      dot.setAttribute('aria-pressed', String(this.monoHex === chip.hex));
      dot.addEventListener('click', () => this.setMonoHex(chip.hex));
      this.swatchesWrap.append(dot);
    }
    this.mountCustomColorPicker();
    this.swatchesWrap.append(this.customWrap);
    this.syncSwatchSelection();
  }

  private applySetMode(singleInk: boolean): void {
    if (this.stopped) return;
    this.singleInkSet = singleInk;
    if (singleInk) {
      this.modeGroup.hidden = true;
      this.influenceWrap.hidden = true;
      this.swatchesWrap.hidden = false;
      this.styleMode = this.monoHex ? 'mono' : 'original';
      this.rebuildSwatchControls();
    } else {
      this.modeGroup.hidden = false;
      this.syncStyleBarVisibility();
    }
  }

  private setStyleMode(mode: 'original' | 'brand' | 'mono'): void {
    if (this.styleMode === mode) return;
    this.styleMode = mode;
    if (mode === 'mono' && !this.monoHex) {
      this.monoHex = this.swatchChips[0]?.hex ?? '#0c322c';
    }
    for (const btn of this.modeGroup.querySelectorAll<HTMLButtonElement>('[data-style-mode]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.styleMode === mode));
    }
    this.syncStyleBarVisibility();
    this.rebuildSwatchControls();
    this.refreshStyle();
  }

  private setMonoHex(hex: string | null): void {
    this.monoHex = hex;
    if (this.singleInkSet) {
      this.styleMode = hex ? 'mono' : 'original';
    } else {
      this.styleMode = 'mono';
    }
    this.mountCustomColorPicker();
    this.syncSwatchSelection();
    this.refreshStyle();
  }

  private syncStyleBarVisibility(): void {
    if (this.singleInkSet) {
      this.modeGroup.hidden = true;
      this.influenceWrap.hidden = true;
      this.swatchesWrap.hidden = false;
      return;
    }
    this.influenceWrap.hidden = this.styleMode !== 'brand';
    this.swatchesWrap.hidden = this.styleMode !== 'mono';
  }

  private currentStyle(): EmojiRenderStyle {
    if (this.singleInkSet) {
      return this.monoHex ? { mode: 'mono', monoHex: this.monoHex } : { mode: 'original' };
    }
    if (this.styleMode === 'brand') {
      return {
        mode: 'brand',
        strengthBps: Math.round(this.strengthPct * 100),
        palette: this.brandPalette,
      };
    }
    if (this.styleMode === 'mono') {
      return { mode: 'mono', monoHex: this.monoHex ?? this.swatchChips[0]?.hex ?? '#0c322c' };
    }
    return { mode: 'original' };
  }

  private refreshStyle(): void {
    if (!this.set || this.stopped) return;
    this.styleGeneration++;
    const gen = this.styleGeneration;
    this.pending.clear();
    for (const cell of this.cells.keys()) {
      const wasRevealed = Boolean(cell.dataset.drawn || cell.dataset.revealed);
      delete cell.dataset.drawn;
      if (wasRevealed) this.queue(cell);
      else this.observer?.observe(cell);
    }
    if (this.selected) {
      const active = this.selected;
      void this.set.art(active, this.currentStyle()).then(art => {
        if (!this.stopped && this.styleGeneration === gen && this.selected === active) {
          this.paint(this.large, art);
        }
      });
    }
  }

  private toggleSelectMode(): void {
    this.selectMode = !this.selectMode;
    this.selectToggle.setAttribute('aria-pressed', String(this.selectMode));
    this.selectToggle.classList.toggle('btn--primary', this.selectMode);
    this.syncSelectionUi();
  }

  private togglePick(cell: HTMLButtonElement): void {
    const entry = this.cells.get(cell);
    if (!entry) return;
    if (this.picked.has(entry.key)) {
      this.picked.delete(entry.key);
      delete cell.dataset.picked;
    } else {
      this.picked.set(entry.key, entry);
      cell.dataset.picked = 'true';
    }
    this.syncSelectionUi();
  }

  private clearSelection(): void {
    this.picked.clear();
    for (const cell of this.cells.keys()) delete cell.dataset.picked;
    this.syncSelectionUi();
  }

  private syncSelectionUi(): void {
    const count = this.picked.size;
    this.selectToggle.textContent = count > 0
      ? t('Select ({n})', { n: String(count) })
      : this.selectMode ? t('Done') : t('Select');
    this.clearPicked.hidden = count === 0;
    if (count > 1) {
      this.downloadSvg.textContent = t('Download {n} SVGs', { n: String(count) });
    } else {
      this.downloadSvg.textContent = t('Download SVG');
    }
  }

  private async load(): Promise<void> {
    this.root.setAttribute('aria-busy', 'true');
    this.empty.replaceChildren(document.createTextNode(t('Loading the full emoji set…')));
    this.search.disabled = this.filter.disabled = true;
    try {
      const set = await loadEmojiSet(this.host.emoji, this.pin);
      if (this.stopped) { set.destroy(); return; }
      this.set = set;
      this.search.disabled = this.filter.disabled = false;
      for (const option of [...this.filter.options].filter(o => o.parentElement !== this.categories)) {
        option.hidden = option.value !== 'all' && !set.entries.some(entry => entry.kind === option.value);
      }
      this.render();
      void set.isSingleInkSet().then(single => {
        if (!this.stopped && this.set === set) this.applySetMode(single);
      });
      void this.loadCategories(set);
    } catch {
      if (this.stopped) return;
      const retry = button(t('Try again'));
      retry.addEventListener('click', () => { void this.load(); });
      this.empty.replaceChildren(document.createTextNode(t('This set could not be loaded. Check your connection and try again.')), retry);
    } finally {
      if (!this.stopped) this.root.setAttribute('aria-busy', 'false');
    }
  }

  private async loadCategories(set: EmojiSetArtwork): Promise<void> {
    const lookup = await emojiCategoryIndex();
    if (this.stopped || this.set !== set || !lookup.size) return;
    applyEmojiCategories(set.entries, lookup);
    const present = new Set(set.entries.map(entry => entry.category));
    for (const option of [...this.categories.children] as HTMLOptionElement[]) {
      option.hidden = !present.has(option.value.slice(6) as never);
    }
    this.categories.disabled = [...this.categories.children].every(o => (o as HTMLOptionElement).hidden);
  }

  private render(): void {
    if (!this.set || this.stopped) return;
    const matches = filterEmojiSet(this.set.entries, this.search.value, this.filter.value);
    this.count.textContent = t('{shown} of {total} glyphs', { shown: matches.length.toLocaleString(), total: this.set.entries.length.toLocaleString() });
    this.observer?.disconnect();
    this.pending.clear();
    this.cells.clear();
    this.focused = this.selectedButton = null;
    const fragment = document.createDocumentFragment();
    for (const entry of matches) {
      const cell = button('');
      cell.className = 'emoji-set-cell btn';
      cell.setAttribute('aria-label', entry.glyph.label);
      cell.title = entry.glyph.label;
      cell.setAttribute('aria-pressed', String(entry === this.selected));
      if (this.picked.has(entry.key)) cell.dataset.picked = 'true';
      cell.tabIndex = -1;
      cell.dataset.key = entry.key;
      if (entry === this.selected) this.selectedButton = cell;
      this.cells.set(cell, entry);
      fragment.append(cell);
    }
    this.grid.replaceChildren(fragment);
    this.grid.parentElement!.scrollTop = 0;
    this.empty.textContent = t('No glyphs match your search.');
    this.empty.hidden = matches.length > 0;
    this.focused = this.selectedButton ?? this.cells.keys().next().value ?? null;
    if (this.focused) this.focused.tabIndex = 0;
    for (const cell of this.cells.keys()) {
      if (this.observer) this.observer.observe(cell);
      else this.queue(cell);
    }
    if (!this.selectedButton) {
      this.selected = null;
      this.detail.hidden = this.picked.size === 0;
      if (this.focused) this.select(this.focused);
    }
    this.syncSelectionUi();
  }

  private queue(cell: HTMLButtonElement): void {
    this.observer?.unobserve(cell);
    if (cell.dataset.drawn || !this.cells.has(cell) || this.stopped) return;
    cell.dataset.revealed = 'true';
    this.pending.add(cell);
    void this.draw();
  }

  private async draw(): Promise<void> {
    if (this.drawing || !this.set) return;
    this.drawing = true;
    try {
      while (this.pending.size && !this.stopped) {
        const gen = this.styleGeneration;
        const style = this.currentStyle();
        const batch = [...this.pending].slice(0, 8);
        await Promise.all(batch.map(async cell => {
          this.pending.delete(cell);
          const entry = this.cells.get(cell);
          if (!entry) return;
          const art = await this.set!.art(entry, style);
          if (this.stopped || this.styleGeneration !== gen || !this.cells.has(cell)) return;
          this.paint(cell, art);
          cell.dataset.drawn = 'true';
        }));
        if (this.pending.size) await new Promise(resolve => setTimeout(resolve, 0));
      }
    } finally {
      this.drawing = false;
      if (this.pending.size && !this.stopped) void this.draw();
    }
  }

  private paint(target: HTMLElement, art: EmojiSetArt | null): void {
    const inline = art?.ink ? parseInlineSvg(art.ink) : null;
    target.classList.toggle('is-ink', !!inline);
    if (inline) {
      target.replaceChildren(inline);
    } else if (art) {
      const img = element('img');
      img.alt = ''; img.src = art.url; img.draggable = false;
      target.replaceChildren(img);
    } else {
      const missing = element('span', 'emoji-set-missing', t('Preview unavailable'));
      target.replaceChildren(missing);
    }
  }

  private select(cell: HTMLButtonElement): void {
    const entry = this.cells.get(cell);
    if (!entry || !this.set) return;
    this.selectedButton?.setAttribute('aria-pressed', 'false');
    this.selected = entry;
    this.selectedButton = cell;
    cell.setAttribute('aria-pressed', 'true');
    this.detail.hidden = false;
    this.label.textContent = entry.glyph.label;
    this.code.textContent = entry.text ? entry.key.split('-').map(hex => `U+${hex.toUpperCase()}`).join(' ') : entry.key;
    this.copy.textContent = entry.text ? t('Copy emoji') : t('Copy symbol ID');
    this.message.textContent = '';
    this.large.replaceChildren();
    this.large.setAttribute('role', 'img');
    this.large.setAttribute('aria-label', entry.glyph.label);
    const gen = this.styleGeneration;
    this.queue(cell);
    void this.set.art(entry, this.currentStyle()).then(art => {
      if (!this.stopped && this.styleGeneration === gen && this.selected === entry) this.paint(this.large, art);
    });
  }

  private async copySelected(): Promise<void> {
    const entry = this.selected;
    if (!entry) return;
    try {
      await this.host.clipboard.writeText(entry.text || entry.key);
      if (!this.stopped && this.selected === entry) this.message.textContent = t('Copied');
    } catch {
      if (!this.stopped && this.selected === entry) this.message.textContent = t('Could not copy. Try again.');
    }
  }

  private async copySelectedSvg(): Promise<void> {
    const entry = this.selected;
    if (!entry || !this.set) return;
    try {
      const markup = await this.set.svgMarkup(entry, this.currentStyle());
      if (!markup) throw new Error('SVG unavailable');
      await this.host.clipboard.writeText(markup);
      if (!this.stopped && this.selected === entry) this.message.textContent = t('Copied SVG');
    } catch {
      if (!this.stopped && this.selected === entry) this.message.textContent = t('Could not copy. Try again.');
    }
  }

  private async deliverDownload(blob: Blob, filename: string): Promise<void> {
    if (!this.host.export?.download) throw new Error('Download unavailable');
    await this.host.export.download(blob, filename);
  }

  private async downloadSelectedSvgs(): Promise<void> {
    if (!this.set) return;
    const targets = this.picked.size > 0
      ? [...this.picked.values()]
      : this.selected ? [this.selected] : [];
    if (!targets.length) return;
    const style = this.currentStyle();
    const packSlug = slugPart(this.opts.packName || this.pin.id.split('/').slice(-2).join('-'));
    this.downloadSvg.disabled = true;
    try {
      if (targets.length === 1) {
        const entry = targets[0]!;
        const markup = await this.set.svgMarkup(entry, style);
        if (!markup) throw new Error('SVG unavailable');
        const creditParts = [
          this.opts.packName ? `${this.opts.packName} (${this.pin.pin.version})` : '',
          this.opts.license ? `Licence: ${this.opts.license}` : '',
          this.opts.attribution ?? '',
        ].filter(Boolean).map(part => part.replace(/--+/g, '-'));
        const creditHeader = creditParts.length ? `<!-- ${creditParts.join(' | ')} -->\n` : '';
        const filename = `${packSlug}-${slugPart(entry.glyph.label || entry.key)}.svg`;
        await this.deliverDownload(new Blob([creditHeader + markup], { type: 'image/svg+xml;charset=utf-8' }), filename);
        if (!this.stopped) this.message.textContent = t('Downloaded SVG');
        return;
      }
      const files: Record<string, Uint8Array> = {};
      const encoder = new TextEncoder();
      const usedNames = new Set<string>();
      for (const entry of targets) {
        const markup = await this.set.svgMarkup(entry, style);
        if (!markup) continue;
        const base = `${slugPart(entry.glyph.label)}-${slugPart(entry.key)}`;
        let candidate = `${base}.svg`;
        let suffix = 2;
        while (usedNames.has(candidate)) {
          candidate = `${base}-${suffix++}.svg`;
        }
        usedNames.add(candidate);
        files[candidate] = encoder.encode(markup);
      }
      const noticeLines = [
        this.opts.packName ? `Emoji set: ${this.opts.packName} (${this.pin.pin.version})` : `Emoji set: ${this.pin.id} (${this.pin.pin.version})`,
        this.opts.license ? `Licence: ${this.opts.license}` : '',
        this.opts.attribution ? `Attribution: ${this.opts.attribution}` : '',
        style.mode === 'brand'
          ? `Style: Brand influence (${this.strengthPct}%)`
          : style.mode === 'mono' && style.monoHex
            ? `Style: Mono (${style.monoHex})`
            : 'Style: Original',
        `Exported glyphs: ${Object.keys(files).length}`,
      ].filter(Boolean);
      files['ATTRIBUTION.txt'] = encoder.encode(`${noticeLines.join('\n')}\n`);
      const archive = await zipAsync(files);
      const filename = `${packSlug}-${targets.length}-svgs.zip`;
      await this.deliverDownload(new Blob([archive], { type: 'application/zip' }), filename);
      if (!this.stopped) this.message.textContent = t('Downloaded {n} SVGs', { n: String(targets.length) });
    } catch {
      if (!this.stopped) this.message.textContent = t('Download failed. Try again.');
    } finally {
      if (!this.stopped) this.downloadSvg.disabled = false;
    }
  }

  private navigate(event: KeyboardEvent): void {
    const cell = event.target as HTMLButtonElement;
    if (!this.cells.has(cell)) return;
    const cells = [...this.cells.keys()];
    const current = cells.indexOf(cell);
    const columns = Math.max(1, getComputedStyle(this.grid).gridTemplateColumns.split(/\s+/).length);
    const rtl = getComputedStyle(this.grid).direction === 'rtl';
    const step: Record<string, number> = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1, ArrowUp: -columns, ArrowDown: columns };
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? cells.length - 1
      : step[event.key] !== undefined ? Math.max(0, Math.min(cells.length - 1, current + step[event.key]!)) : null;
    if (index === null) return;
    event.preventDefault();
    const target = cells[index]!;
    target.focus();
    this.select(target);
  }

  destroy(): void {
    this.stopped = true;
    if (this.influenceTimer) {
      clearTimeout(this.influenceTimer);
      this.influenceTimer = null;
    }
    if (this.customColorTimer) {
      clearTimeout(this.customColorTimer);
      this.customColorTimer = null;
    }
    this.closeOpenCustomPopover();
    setSwatchSource(this.colorFieldId, null);
    this.observer?.disconnect();
    this.pending.clear();
    this.cells.clear();
    this.picked.clear();
    this.set?.destroy();
    this.root.remove();
  }
}

export function mountEmojiSetBrowser(
  container: HTMLElement,
  host: BrowserHost,
  pin: EmojiPackPinV1,
  opts?: EmojiSetBrowserOptions,
): { ready: Promise<void>; destroy(): void } {
  return new EmojiSetBrowser(container, host, pin, opts);
}

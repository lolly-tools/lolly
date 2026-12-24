// SPDX-License-Identifier: MPL-2.0
/**
 * Visual emoji set selector for Settings (/settings): shows three large example
 * characters on both the selected value button and every set option in the menu.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { EmojiSetInfoV1 } from '@lolly-tools/core/emoji-v1';
import { exampleGlyphNodesForSet, threeExampleGlyphNodes } from '../lib/emoji-specimen.ts';
import { tRaw } from '../i18n.ts';

export interface VisualEmojiSetPickerOpts {
  host: HostV1;
  sets: readonly EmojiSetInfoV1[];
  selectedKey: string;
  absent: boolean;
  open: boolean;
  specimens: ReadonlyMap<string, Readonly<Record<string, string>>>;
  licenceLabel(declaration: string): string;
  isCurrent(): boolean;
  onToggle(open: boolean): void;
  onPick(setKey: string): void;
}

function makePlaceholderDots(count = 3): DocumentFragment {
  const frag = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('span');
    dot.className = 'emoji-set-placeholder-dot';
    dot.setAttribute('aria-hidden', 'true');
    frag.appendChild(dot);
  }
  return frag;
}

function makeChevronSvg(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M4 6L8 10L12 6');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.6');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(path);
  return svg;
}

function makeCheckSvg(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M3.5 8.5L6.5 11.5L12.5 4.5');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.8');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(path);
  return svg;
}

function fillSetGlyphSlot(
  slot: HTMLElement,
  info: EmojiSetInfoV1 | undefined,
  opts: VisualEmojiSetPickerOpts,
): void {
  if (!info) {
    slot.replaceChildren(makePlaceholderDots(3));
    return;
  }
  const key = `${info.pin.id}@${info.pin.pin.version}`;
  const specimen = opts.specimens.get(key);
  const baked = threeExampleGlyphNodes(specimen, 3);
  if (baked.length) {
    slot.replaceChildren(...baked);
    return;
  }
  slot.replaceChildren(makePlaceholderDots(3));
  void exampleGlyphNodesForSet(opts.host, info.pin, specimen).then((nodes) => {
    if (!opts.isCurrent() || !slot.isConnected || !nodes.length) return;
    slot.replaceChildren(...nodes);
  });
}

function metaLine(info: EmojiSetInfoV1, licenceLabel: (d: string) => string): string {
  const glyphs = tRaw('{n} glyphs', { n: info.glyphs });
  return `${glyphs} · ${licenceLabel(info.license)}`;
}

export function mountVisualEmojiSetPicker(
  container: HTMLElement,
  opts: VisualEmojiSetPickerOpts,
): () => void {
  const root = document.createElement('div');
  root.className = opts.open ? 'emoji-set-picker is-open' : 'emoji-set-picker';
  root.dataset.emojiSetPicker = '';

  const selectedInfo = opts.sets.find((s) => `${s.pin.id}@${s.pin.pin.version}` === opts.selectedKey);

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'emoji-set-trigger';
  trigger.dataset.emojiSetTrigger = '';
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', opts.open ? 'true' : 'false');
  trigger.setAttribute('aria-label', tRaw('Emoji set'));

  const selectedGlyphs = document.createElement('span');
  selectedGlyphs.className = 'emoji-set-glyphs emoji-set-glyphs--selected';
  selectedGlyphs.dataset.emojiSelectedGlyphs = '';
  selectedGlyphs.setAttribute('aria-hidden', 'true');
  fillSetGlyphSlot(selectedGlyphs, selectedInfo, opts);

  const selectedCopy = document.createElement('span');
  selectedCopy.className = 'emoji-set-copy';
  const selectedTitle = document.createElement('span');
  selectedTitle.className = 'emoji-set-title';
  selectedTitle.textContent = selectedInfo
    ? selectedInfo.label
    : opts.absent
      ? `${opts.selectedKey} (${tRaw('Unavailable')})`
      : tRaw('Choose an emoji set');
  const selectedMeta = document.createElement('span');
  selectedMeta.className = 'emoji-set-meta';
  selectedMeta.textContent = selectedInfo
    ? metaLine(selectedInfo, opts.licenceLabel)
    : tRaw('No set chosen');
  selectedCopy.append(selectedTitle, selectedMeta);

  const caret = document.createElement('span');
  caret.className = 'emoji-set-caret';
  caret.setAttribute('aria-hidden', 'true');
  caret.appendChild(makeChevronSvg());

  trigger.append(selectedGlyphs, selectedCopy, caret);

  const listbox = document.createElement('div');
  listbox.className = 'emoji-set-listbox';
  listbox.dataset.emojiSetListbox = '';
  listbox.setAttribute('role', 'listbox');
  listbox.setAttribute('aria-label', tRaw('Emoji set'));
  listbox.hidden = !opts.open;

  const setOpen = (nextOpen: boolean, focusTarget?: 'trigger' | 'activeOption'): void => {
    root.classList.toggle('is-open', nextOpen);
    trigger.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
    listbox.hidden = !nextOpen;
    opts.onToggle(nextOpen);
    if (focusTarget === 'trigger') {
      trigger.focus();
    } else if (focusTarget === 'activeOption' && nextOpen) {
      const target = listbox.querySelector<HTMLButtonElement>('[aria-selected="true"]')
        ?? listbox.querySelector<HTMLButtonElement>('[data-emoji-set-option]');
      target?.focus();
    }
  };

  const buildOption = (
    optionKey: string,
    titleText: string,
    metaText: string,
    info?: EmojiSetInfoV1,
  ): HTMLButtonElement => {
    const active = optionKey === opts.selectedKey;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = active ? 'emoji-set-option is-selected' : 'emoji-set-option';
    btn.dataset.emojiSetOption = optionKey;
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-selected', active ? 'true' : 'false');

    const glyphs = document.createElement('span');
    glyphs.className = 'emoji-set-glyphs emoji-set-glyphs--option';
    glyphs.dataset.emojiOptionGlyphs = '';
    glyphs.setAttribute('aria-hidden', 'true');
    fillSetGlyphSlot(glyphs, info, opts);

    const copy = document.createElement('span');
    copy.className = 'emoji-set-copy';
    const title = document.createElement('span');
    title.className = 'emoji-set-title';
    title.textContent = titleText;
    copy.appendChild(title);
    if (metaText) {
      const meta = document.createElement('span');
      meta.className = 'emoji-set-meta';
      meta.textContent = metaText;
      copy.appendChild(meta);
    }

    const check = document.createElement('span');
    check.className = 'emoji-set-check';
    check.setAttribute('aria-hidden', 'true');
    if (active) check.appendChild(makeCheckSvg());

    btn.append(glyphs, copy, check);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      setOpen(false);
      opts.onPick(optionKey);
    });
    return btn;
  };

  listbox.appendChild(buildOption('', tRaw('No set chosen'), '', undefined));
  for (const info of opts.sets) {
    const key = `${info.pin.id}@${info.pin.pin.version}`;
    listbox.appendChild(buildOption(key, info.label, metaLine(info, opts.licenceLabel), info));
  }

  trigger.addEventListener('click', () => {
    const nextOpen = !!listbox.hidden;
    setOpen(nextOpen, nextOpen ? 'activeOption' : 'trigger');
  });

  trigger.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true, 'activeOption');
    } else if (e.key === 'Escape' && !listbox.hidden) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false, 'trigger');
    }
  });

  listbox.addEventListener('keydown', (e) => {
    const items = [...listbox.querySelectorAll<HTMLButtonElement>('[data-emoji-set-option]')];
    if (!items.length) return;
    const idx = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false, 'trigger');
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(idx + 1 + items.length) % items.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(idx - 1 + items.length) % items.length]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      items[items.length - 1]?.focus();
    }
  });

  const onDocPointerDown = (e: Event): void => {
    if (listbox.hidden) return;
    const target = e.target as Node | null;
    if (target && !root.contains(target)) setOpen(false);
  };
  document.addEventListener('pointerdown', onDocPointerDown);

  root.append(trigger, listbox);
  container.appendChild(root);

  return () => {
    document.removeEventListener('pointerdown', onDocPointerDown);
  };
}

// SPDX-License-Identifier: MPL-2.0
/**
 * Side-by-side Colourway and Mode compare sheet for rapid visual iteration.
 *
 * Tiles every multi-option group offered by the active document's
 * `DocumentThemePort` (Colourway swatches, Light/Dark modes, and custom token
 * axes) with real WYSIWYG thumbnails of the open artwork in each look so a
 * person can compare and adopt any option with one click.
 */
import './theme-compare-sheet.css';
import {
  canonicalThemeSelectionKey,
  withThemeChoice,
  type DocumentThemeGroup,
  type DocumentThemeOption,
  type DocumentThemePort,
} from '../lib/document-theme.ts';
import { t } from '../i18n.ts';
import { closeButton } from '../lib/close-button.ts';
import { mountModal } from './modal.ts';

const HEX = /^#[0-9a-f]{6}$/i;

/** True when the port exposes at least one theme group with two or more choices to compare. */
export function canCompareDocumentThemes(port: DocumentThemePort | undefined): boolean {
  if (!port) return false;
  return port.groups().some((g) => g.options.length > 1);
}

function paintSwatchColors(
  el: HTMLElement,
  group: DocumentThemeGroup,
  option: DocumentThemeOption,
  modePrefix: 'theme-compare-preview' | 'theme-compare-swatch',
): void {
  const swatch = option.swatch;
  if (swatch && HEX.test(swatch.lead)) {
    el.style.setProperty('--compare-lead', swatch.lead);
    el.style.setProperty(
      '--compare-partner',
      swatch.partner && HEX.test(swatch.partner) ? swatch.partner : swatch.lead,
    );
    return;
  }
  if (group.kind === 'mode') {
    const lower = `${option.id} ${option.label}`.toLowerCase();
    if (lower.includes('dark')) {
      el.classList.add(`${modePrefix}--mode-dark`);
    } else {
      el.classList.add(`${modePrefix}--mode-light`);
    }
  }
}

function clampStageAspect(ratio: number | undefined): string | null {
  if (typeof ratio !== 'number' || !Number.isFinite(ratio) || ratio <= 0) return null;
  const clamped = Math.min(1.85, Math.max(0.75, ratio));
  return String(Math.round(clamped * 1000) / 1000);
}

function groupsSignature(groups: readonly DocumentThemeGroup[]): string {
  return JSON.stringify(
    groups.map((g) => [
      g.id,
      g.label,
      g.kind,
      g.active,
      g.options.map((o) => [o.id, o.label, o.swatch?.lead ?? null, o.swatch?.partner ?? null]),
    ]),
  );
}

interface CachedThumb {
  url: string;
  aspectRatio?: number;
}

export interface OpenThemeCompareOpts {
  /** Element to return focus to when the compare sheet closes. */
  trigger?: HTMLElement | null;
  /** Document to mount the dialog into (defaults to global `document`). */
  doc?: Document;
  /** Called after a theme choice settles or fails so the caller can repaint if needed. */
  onChosen?: () => void;
}

/** Open the modal Compare sheet for a document's Colourway and Mode groups. */
export function openThemeCompareSheet(
  theme: DocumentThemePort,
  opts: OpenThemeCompareOpts = {},
): HTMLDialogElement | null {
  const port = theme.comparison?.() ?? theme;
  const doc = opts.doc ?? document;
  const groups = port.groups().filter((g) => g.options.length > 1);
  if (groups.length === 0) return null;

  const existing = doc.querySelector<HTMLDialogElement>('dialog.theme-compare-dialog');
  if (existing) {
    existing.dispatchEvent(new Event('close'));
    existing.remove();
  }

  const cache = new Map<string, CachedThumb>();
  let cycleAbort: AbortController | null = null;
  let closed = false;
  let knownAspect: string | null = null;
  let renderedSignature = '';
  let off: (() => void) | undefined;

  const cleanupSession = (): void => {
    if (closed) return;
    closed = true;
    cycleAbort?.abort();
    cycleAbort = null;
    off?.();
    off = undefined;
    for (const entry of cache.values()) {
      URL.revokeObjectURL(entry.url);
    }
    cache.clear();
  };

  const handle = mountModal('', {
    className: 'theme-compare-dialog',
    container: doc.body,
    onClose: () => {
      cleanupSession();
      opts.trigger?.focus?.();
    },
  });
  const dialog = handle.el;
  dialog.setAttribute('aria-labelledby', 'theme-compare-heading');

  const shell = doc.createElement('div');
  shell.className = 'theme-compare-shell';

  const head = doc.createElement('div');
  head.className = 'theme-compare-head';

  const titleWrap = doc.createElement('div');
  titleWrap.className = 'theme-compare-title-wrap';

  const title = doc.createElement('h2');
  title.id = 'theme-compare-heading';
  title.className = 'theme-compare-title';
  title.textContent = t('Compare looks');

  const sub = doc.createElement('p');
  sub.className = 'theme-compare-sub';
  sub.textContent = t('Pick any colourway or mode to preview it live on the canvas.');
  titleWrap.append(title, sub);

  const closeBtn = closeButton({ label: t('Close') }, doc);
  closeBtn.addEventListener('click', () => {
    cycleAbort?.abort();
    handle.close();
  });
  head.append(titleWrap, closeBtn);

  const body = doc.createElement('div');
  body.className = 'theme-compare-body';

  function selectionKeyFor(
    liveGroups: readonly DocumentThemeGroup[],
    groupId: string,
    optionId: string,
  ): string {
    const fromPort = port.previewKey?.(groupId, optionId);
    if (fromPort) return fromPort;
    return canonicalThemeSelectionKey(withThemeChoice(liveGroups, groupId, optionId));
  }

  function renderBody(): void {
    if (closed) return;
    const liveGroups = port.groups().filter((g) => g.options.length > 1);
    const nextSignature = groupsSignature(liveGroups);
    if (nextSignature === renderedSignature) return;
    renderedSignature = nextSignature;

    cycleAbort?.abort();
    const ac = new AbortController();
    cycleAbort = ac;
    const signal = ac.signal;
    const inflight = new Map<string, Promise<CachedThumb | null>>();
    const previewFn = port.preview ? port.preview.bind(port) : null;

    body.replaceChildren();
    if (knownAspect) body.style.setProperty('--compare-aspect', knownAspect);

    for (const group of liveGroups) {
      const sec = doc.createElement('section');
      sec.className = 'theme-compare-group';

      const heading = doc.createElement('h3');
      heading.className = 'theme-compare-group-title';
      heading.textContent = group.label;
      sec.append(heading);

      const grid = doc.createElement('div');
      grid.className = 'theme-compare-grid';
      grid.setAttribute('role', 'group');
      grid.setAttribute('aria-label', group.label);

      for (const option of group.options) {
        const isCurrent = option.id === group.active;
        const card = doc.createElement('button');
        card.type = 'button';
        card.className = 'theme-compare-card';
        card.dataset.compareGroup = group.id;
        card.dataset.compareOption = option.id;
        card.setAttribute('aria-pressed', isCurrent ? 'true' : 'false');

        const preview = doc.createElement('div');
        preview.className = 'theme-compare-preview';
        preview.setAttribute('aria-hidden', 'true');
        paintSwatchColors(preview, group, option, 'theme-compare-preview');

        const meta = doc.createElement('div');
        meta.className = 'theme-compare-meta';

        const metaMain = doc.createElement('span');
        metaMain.className = 'theme-compare-meta-main';

        let swatchDot: HTMLSpanElement | null = null;
        if (previewFn) {
          swatchDot = doc.createElement('span');
          swatchDot.className = 'theme-compare-swatch';
          swatchDot.setAttribute('aria-hidden', 'true');
          paintSwatchColors(swatchDot, group, option, 'theme-compare-swatch');
          metaMain.append(swatchDot);
        }

        const label = doc.createElement('span');
        label.className = 'theme-compare-label';
        label.textContent = option.label;
        metaMain.append(label);
        meta.append(metaMain);

        if (isCurrent) {
          const badge = doc.createElement('span');
          badge.className = 'theme-compare-active';
          badge.textContent = t('Active');
          meta.append(badge);
        }

        if (previewFn) {
          preview.classList.add('theme-compare-preview--artwork');
          const key = selectionKeyFor(liveGroups, group.id, option.id);
          const applyThumb = (entry: CachedThumb): void => {
            const ar = clampStageAspect(entry.aspectRatio);
            if (ar && ar !== knownAspect) {
              knownAspect = ar;
              body.style.setProperty('--compare-aspect', ar);
            }
            preview.classList.remove('is-loading');
            const img = doc.createElement('img');
            img.className = 'theme-compare-thumb';
            img.alt = '';
            img.decoding = 'async';
            img.src = entry.url;
            preview.replaceChildren(img);
          };
          const applyFallback = (): void => {
            preview.classList.remove('theme-compare-preview--artwork', 'is-loading');
            preview.replaceChildren();
            if (swatchDot) swatchDot.hidden = true;
          };

          const hit = cache.get(key);
          if (hit) {
            applyThumb(hit);
          } else {
            preview.classList.add('is-loading');
            let pending = inflight.get(key);
            if (!pending) {
              pending = previewFn(group.id, option.id, signal)
                .then((res): CachedThumb | null => {
                  if (closed || signal.aborted || !res) return null;
                  const cached = cache.get(key);
                  if (cached) return cached;
                  const created: CachedThumb = {
                    url: URL.createObjectURL(res.blob),
                    ...(res.aspectRatio ? { aspectRatio: res.aspectRatio } : {}),
                  };
                  cache.set(key, created);
                  return created;
                })
                .catch((): null => null)
                .finally(() => {
                  inflight.delete(key);
                });
              inflight.set(key, pending);
            }
            void pending.then((entry) => {
              if (closed || signal.aborted || !preview.isConnected) return;
              if (entry) applyThumb(entry);
              else applyFallback();
            });
          }
        }

        card.append(preview, meta);
        card.addEventListener('click', () => {
          if (option.id === group.active) return;
          void port
            .choose(group.id, option.id)
            .then(() => {
              if (dialog.isConnected) renderBody();
              opts.onChosen?.();
            })
            .catch(() => {
              if (dialog.isConnected) renderBody();
              opts.onChosen?.();
            });
        });
        grid.append(card);
      }

      sec.append(grid);
      body.append(sec);
    }
  }

  renderBody();
  shell.append(head, body);
  dialog.replaceChildren(shell);

  off = port.subscribe?.(() => {
    if (dialog.isConnected) renderBody();
  });

  return dialog;
}

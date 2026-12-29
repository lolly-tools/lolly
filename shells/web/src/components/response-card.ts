// SPDX-License-Identifier: MPL-2.0
/**
 * Pure native DOM renderer for flat `ResponseCardV1` turns inside Ask Lolly (plan 448).
 * Uses createElement + textContent only; zero innerHTML sinks, zero iframe AT barrier.
 */
import type { ChoiceItemV1, CardActionV1, ResponseBlockV1, ResponseCardV1 } from '@lolly-tools/core';
import { isSafeCardHref } from '@lolly-tools/core';
import { tRaw } from '../i18n.ts';

export interface RenderCardHandlers {
  live?: boolean;
  onAction?(id: string, action: CardActionV1): void;
  onChoice?(id: string, choice: ChoiceItemV1): void;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

function renderBlock(block: ResponseBlockV1, handlers: RenderCardHandlers): HTMLElement {
  const live = handlers.live !== false;
  switch (block.type) {
    case 'preview': {
      const wrap = el('div', 'rc-preview');
      if (block.swatch) {
        const pair = el('span', 'rc-swatches');
        const dot = el('span', 'rc-swatch');
        dot.style.background = block.swatch;
        dot.setAttribute('aria-hidden', 'true');
        pair.append(dot);
        if (block.swatchTo) {
          pair.append(el('span', 'rc-arrow', '→'));
          const to = el('span', 'rc-swatch');
          to.style.background = block.swatchTo;
          to.setAttribute('aria-hidden', 'true');
          pair.append(to);
        }
        wrap.append(pair);
      }
      if (block.caption) wrap.append(el('span', 'rc-caption', block.caption));
      return wrap;
    }
    case 'facts': {
      const dl = el('dl', 'rc-facts');
      for (const row of block.rows) {
        const dt = el('dt', 'rc-fact-k', row.label);
        const dd = el('dd', `rc-fact-v${row.tone ? ` is-${row.tone}` : ''}`);
        dd.textContent = row.untrustedData ? `“${row.value}”` : row.value;
        if (row.untrustedData) dd.dataset.untrusted = '1';
        dl.append(dt, dd);
      }
      return dl;
    }
    case 'notices': {
      const ul = el('ul', 'rc-notices');
      for (const item of block.items) {
        const li = el('li', `rc-notice is-${item.severity}`, item.untrustedData ? `“${item.message}”` : item.message);
        ul.append(li);
      }
      return ul;
    }
    case 'choices': {
      const wrap = el('div', `rc-choices is-${block.mode}`);
      if (block.prompt) wrap.append(el('p', 'rc-prompt', block.prompt));
      for (const item of block.items) {
        const btn = el('button', 'btn btn-link rc-choice');
        btn.type = 'button';
        btn.dataset.cardChoice = item.id;
        if (item.swatch) {
          const sw = el('span', 'rc-swatch');
          sw.style.background = item.swatch;
          sw.setAttribute('aria-hidden', 'true');
          btn.append(sw);
        }
        const text = el('span', 'rc-choice-text');
        text.append(el('span', 'rc-choice-label', item.label));
        if (item.detail) text.append(el('span', 'rc-choice-detail', item.detail));
        btn.append(text);
        if (!live || item.locked) btn.disabled = true;
        if (handlers.onChoice) btn.addEventListener('click', () => handlers.onChoice!(item.id, item));
        wrap.append(btn);
      }
      return wrap;
    }
    case 'actions': {
      const row = el('div', 'rc-actions');
      for (const item of block.items) {
        if (item.kind === 'open-link' && item.href && isSafeCardHref(item.href) && live && item.enabled) {
          const a = el('a', `btn${item.primary ? '' : ' btn-link'} rc-action`, item.label);
          a.href = item.href;
          row.append(a);
          continue;
        }
        if (!live && !item.disabledReason) continue;
        const btn = el('button', `btn${item.primary ? '' : ' btn-link'} rc-action`, item.label);
        btn.type = 'button';
        btn.dataset.cardAction = item.id;
        if (live && item.enabled) btn.dataset.editPress = item.id;
        const disabled = !live || !item.enabled;
        btn.disabled = disabled;
        if (disabled && item.disabledReason) btn.title = item.disabledReason;
        if (handlers.onAction) btn.addEventListener('click', () => handlers.onAction!(item.id, item));
        row.append(btn);
      }
      return row;
    }
    case 'controls': {
      return el('div', 'rc-controls');
    }
  }
}

export function renderResponseCard(card: ResponseCardV1, handlers: RenderCardHandlers = {}): HTMLElement {
  const root = el('div', 'rc-card');
  root.setAttribute('role', 'group');
  root.dataset.status = card.status;
  root.append(el('p', 'rc-voice', card.voice));
  const main: ResponseBlockV1[] = [];
  const extra: ResponseBlockV1[] = [];
  for (const b of card.blocks) (b.details ? extra : main).push(b);
  for (const b of main) root.append(renderBlock(b, handlers));
  if (extra.length) {
    const details = el('details', 'rc-details');
    details.append(el('summary', 'rc-summary', tRaw('Details')));
    for (const b of extra) details.append(renderBlock(b, handlers));
    root.append(details);
  }
  return root;
}

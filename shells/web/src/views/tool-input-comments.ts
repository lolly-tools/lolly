// SPDX-License-Identifier: MPL-2.0
/**
 * Universal sidebar input & block comment pins (`{ kind: 'input' }`) plus
 * anchor jump-and-highlight for any mounted tool view.
 */
import '../styles/parts/workspace-threads.css';
import type { CommentThread } from '@lolly-tools/core/canvas-review-v1';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { tRaw } from '../i18n.ts';
import { iconNode } from '../lib/icon-node.ts';
import {
  openUnifiedThreadsDrawer,
  registerAnchorJumper,
  registerWorkContextReader,
} from '../lib/workspace-social.ts';
import { mountWorkspacePill } from '../components/workspace-pill.ts';

export interface ToolInputCommentsOptions {
  toolId: string;
  toolName: string;
  inputsEl: HTMLElement | null;
  stageEl: HTMLElement | null;
  collaborating: boolean;
  host: Pick<HostV1, 'log'>;
  sessionId?: () => string | null;
}

function readInputLabel(row: HTMLElement, fallbackId: string): string {
  const labelEl = row.querySelector<HTMLElement>('.input-label, .field-label, label, summary, .block-title');
  const raw = labelEl?.textContent?.trim() ?? '';
  return (raw || fallbackId).slice(0, 120);
}

function decorateInputRows(inputsEl: HTMLElement, toolId: string, getSessionId?: () => string | null): void {
  const doc = inputsEl.ownerDocument;
  const rows = inputsEl.querySelectorAll<HTMLElement>('.input-row, .block-item[data-block-index]');

  for (const row of rows) {
    if (row.querySelector(':scope > .tool-input-comment-pin, :scope > label > .tool-input-comment-pin, :scope > .input-label > .tool-input-comment-pin, :scope > .block-head > .tool-input-comment-pin')) {
      continue;
    }
    const isBlockItem = row.classList.contains('block-item');
    const control = isBlockItem
      ? row.closest<HTMLElement>('[data-input-id]')
      : (row.matches('[data-input-id]') ? row : row.querySelector<HTMLElement>('[data-input-id]'));
    const inputId = control?.dataset.inputId;
    if (!inputId) continue;

    const blockIndex = isBlockItem ? row.dataset.blockIndex : undefined;
    const labelText = readInputLabel(row, blockIndex !== undefined ? `${inputId} #${Number(blockIndex) + 1}` : inputId);

    const pinBtn = doc.createElement('button');
    pinBtn.type = 'button';
    pinBtn.className = 'tool-input-comment-pin';
    pinBtn.dataset.commentPin = inputId;
    if (blockIndex !== undefined) pinBtn.dataset.commentBlock = blockIndex;
    const tip = tRaw('Comment on {label}', { label: labelText });
    pinBtn.title = tip;
    pinBtn.setAttribute('aria-label', tip);
    const ic = iconNode('pin', doc);
    if (ic) pinBtn.append(ic);

    pinBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const sid = getSessionId?.() ?? undefined;
      openUnifiedThreadsDrawer({
        filter: 'anchored',
        ...(sid ? { sessionId: sid, draftSubjectKind: 'session', draftSubjectId: sid } : {}),
        draftAnchor: {
          kind: 'input',
          surface: toolId,
          inputId,
          ...(blockIndex !== undefined ? { blockId: blockIndex } : {}),
          label: labelText,
        },
      });
    });

    const hostSlot = row.querySelector<HTMLElement>(':scope > .block-head, :scope > .input-label, :scope > label');
    if (hostSlot) hostSlot.append(pinBtn);
    else row.append(pinBtn);
  }
}

function revealInputAnchor(inputsEl: HTMLElement | null, thread: CommentThread): boolean {
  if (!inputsEl || thread.anchor.kind !== 'input') return false;
  const { inputId, blockId } = thread.anchor;
  const control = inputsEl.querySelector<HTMLElement>(`[data-input-id="${CSS.escape(inputId)}"]`);
  if (!control) return false;

  const details = control.closest('details');
  if (details && !details.open) details.open = true;

  let target: HTMLElement = control.closest<HTMLElement>('.input-row') ?? control;
  if (blockId !== undefined) {
    const block = control.querySelector<HTMLElement>(`.block-item[data-block-index="${CSS.escape(blockId)}"]`);
    if (block) {
      block.classList.remove('is-collapsed');
      target = block;
    }
  }

  target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  target.classList.add('is-anchor-highlighted');
  setTimeout(() => target.classList.remove('is-anchor-highlighted'), 2200);
  const focusable = target.matches('input, textarea, select, button')
    ? target
    : target.querySelector<HTMLElement>('input, textarea, select, [tabindex]:not([tabindex="-1"])');
  focusable?.focus({ preventScroll: true });
  return true;
}

export function mountToolInputComments(opts: ToolInputCommentsOptions): () => void {
  const cleanups: Array<() => void> = [];

  if (opts.inputsEl) {
    const inputsEl = opts.inputsEl;
    const sync = (): void => decorateInputRows(inputsEl, opts.toolId, opts.sessionId);
    sync();
    if (typeof MutationObserver === 'function') {
      const obs = new MutationObserver(sync);
      obs.observe(inputsEl, { childList: true, subtree: true });
      cleanups.push(() => obs.disconnect());
    }
  }

  if (!opts.collaborating && opts.stageEl) {
    const pill = mountWorkspacePill(opts.stageEl, opts.host, { className: 'workspace-pill--stage' });
    if (pill) cleanups.push(() => pill.destroy());
  }

  cleanups.push(registerWorkContextReader(() => {
    const sid = opts.sessionId?.();
    if (sid) {
      return {
        kind: 'session',
        id: sid,
        label: opts.toolName,
        routeHash: `#/team/${encodeURIComponent(sid)}`,
      };
    }
    return {
      kind: 'tool',
      id: opts.toolId,
      label: opts.toolName,
      routeHash: typeof location !== 'undefined' && location.hash ? location.hash : `#/tool/${encodeURIComponent(opts.toolId)}`,
    };
  }));

  const jumpHandler = (thread: CommentThread): boolean => revealInputAnchor(opts.inputsEl, thread);
  cleanups.push(registerAnchorJumper(jumpHandler));

  const onWindowJump = (ev: Event): void => {
    const detail = (ev as CustomEvent<CommentThread>).detail;
    if (detail) revealInputAnchor(opts.inputsEl, detail);
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('lolly:jump-anchor', onWindowJump);
    cleanups.push(() => window.removeEventListener('lolly:jump-anchor', onWindowJump));
  }

  return () => {
    for (const fn of cleanups.splice(0)) fn();
  };
}

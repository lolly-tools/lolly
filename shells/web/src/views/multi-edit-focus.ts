// SPDX-License-Identifier: MPL-2.0
/**
 * Interactive click-to-focus, per-session Design named fields, and cross-variation
 * localization navigation for Multi-edit (`#/multi`).
 */
import { buildInputModel } from '@lolly/engine';
import type { InputModelItem, InputValue } from '../../../../engine/src/inputs.ts';
import type { LoadedTool } from '../../../../engine/src/loader.ts';
import type { Runtime } from '../../../../engine/src/runtime.ts';
import { announce } from '../a11y.ts';
import { t, tRaw } from '../i18n.ts';
import { prefersReducedMotion } from '../lib/a11y-prefs.ts';
import {
  applyMemberDesignFieldEdit,
  designFieldForLayerId,
  memberDesignFieldModel,
  type MultiEditDesignMember,
} from '../lib/multi-edit-design-fields.ts';
import { focusSidebarBlock, scrollToControl } from '../lib/sidebar-focus.ts';
import type { syncInputs as SyncInputsFn } from './tool-inputs.ts';
import type { PanelEl, WebToolHost } from './tool.ts';
import { canvasControl } from './tool/canvas-objects.ts';

export interface FocusableMember extends MultiEditDesignMember {
  label: string;
  tool: LoadedTool;
  runtime: Runtime | null;
  canvasEl: HTMLElement;
  panelEl: PanelEl;
}

export type CanvasFocusHit =
  | { kind: 'design-field'; fieldId: string; highlightEl: Element }
  | { kind: 'canvas-input'; ref: string; highlightEl: Element };

export type FocusedFieldDescriptor =
  | { kind: 'design-field'; fieldId: string }
  | { kind: 'block-field'; inputId: string; blockIndex: number; fieldRef: string | null }
  | { kind: 'input'; inputId: string };

const PAGE_BLOCK_IDS = new Set(['slides', 'pages', 'content', 'deck']);

function cssEscape(value: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') return CSS.escape(value);
  return value.replace(/(["\\#.:[\]()>+~*^$|=])/g, '\\$1');
}

function modelForMember(member: FocusableMember): InputModelItem[] {
  if (member.runtime) return member.runtime.getModel();
  return buildInputModel(member.tool.manifest, { initial: member.values });
}

/**
 * Resolve an event target inside a variation's `.me-canvas` to either a `__designTool`
 * named field, a declared `data-canvas-input` control/block, or a `.ds-slide[data-block-index]`
 * slide section.
 */
export function resolveMultiEditCanvasHit(
  member: FocusableMember,
  canvasEl: HTMLElement,
  eventTarget: EventTarget | null,
): CanvasFocusHit | null {
  if (!(eventTarget instanceof Element) || !canvasEl.contains(eventTarget)) return null;
  if (eventTarget.closest('[data-me-card-pages], [data-export-hide]')) return null;

  const model = modelForMember(member);
  const toolId = member.tool.manifest.id;

  // 1. Design layers carrying [data-box-id] map first to authored __designTool named fields or recipes.
  if (toolId === 'design') {
    const boxEl = eventTarget.closest('[data-box-id]');
    if (boxEl && canvasEl.contains(boxEl)) {
      const layerId = boxEl.getAttribute('data-box-id') ?? '';
      const designFieldId = designFieldForLayerId(member, layerId);
      if (designFieldId) {
        return { kind: 'design-field', fieldId: designFieldId, highlightEl: boxEl };
      }
    }
  }

  // 2. Annotated [data-canvas-input] elements (scalar inputs, asset helpers, or blocks id:index[:field]).
  let cursor: Element | null = eventTarget;
  while (cursor && cursor !== canvasEl && canvasEl.contains(cursor)) {
    const hit: Element | null = cursor.closest('[data-canvas-input]');
    if (!hit || !canvasEl.contains(hit)) break;
    if (!hit.hasAttribute('data-canvas-fixed')) {
      const ref = hit.getAttribute('data-canvas-input') ?? '';
      if (ref && canvasControl(model, ref, toolId)) {
        return { kind: 'canvas-input', ref, highlightEl: hit };
      }
    }
    cursor = hit.parentElement;
  }

  // 3. Slide sections carrying [data-block-index] (e.g. deck-studio .ds-slide).
  const slideEl = eventTarget.closest('.ds-slide[data-block-index], [data-pdf-page][data-block-index]');
  if (slideEl && canvasEl.contains(slideEl)) {
    const rawIdx = slideEl.getAttribute('data-block-index') ?? '';
    if (/^\d+$/.test(rawIdx)) {
      const blocksInput =
        model.find((item) => item.type === 'blocks' && PAGE_BLOCK_IDS.has(item.id)) ??
        model.find((item) => item.type === 'blocks');
      if (blocksInput) {
        const ref = `${blocksInput.id}:${rawIdx}`;
        if (canvasControl(model, ref, toolId)) {
          return { kind: 'canvas-input', ref, highlightEl: slideEl };
        }
      }
    }
  }

  return null;
}

/** Read a portable descriptor of the currently focused input inside a variation card. */
export function describeFocusedControl(
  target: Element | null,
  cardEl: Element,
): FocusedFieldDescriptor | null {
  if (!target || !cardEl.contains(target)) return null;

  const designHolder = target.closest<HTMLElement>('[data-design-field-id]');
  if (designHolder && cardEl.contains(designHolder)) {
    const fieldId = designHolder.dataset.designFieldId;
    if (fieldId) return { kind: 'design-field', fieldId };
  }

  const blockItem = target.closest<HTMLElement>('.block-item[data-block-index]');
  const blocksWrap = blockItem?.closest<HTMLElement>('[data-input-id]');
  if (blockItem && blocksWrap && cardEl.contains(blocksWrap)) {
    const inputId = blocksWrap.dataset.inputId;
    const rawIdx = blockItem.dataset.blockIndex;
    if (inputId && rawIdx !== undefined && /^\d+$/.test(rawIdx)) {
      const fieldHolder = target.closest<HTMLElement>('[data-field-id], [data-block-field]');
      const fieldRef =
        fieldHolder && blockItem.contains(fieldHolder)
          ? (fieldHolder.dataset.fieldId ?? fieldHolder.dataset.blockField ?? null)
          : null;
      return {
        kind: 'block-field',
        inputId,
        blockIndex: Number(rawIdx),
        fieldRef,
      };
    }
  }

  const direct = target.closest<HTMLElement>('[data-input-id]');
  if (direct && cardEl.contains(direct) && direct.dataset.inputId) {
    return { kind: 'input', inputId: direct.dataset.inputId };
  }

  const row = target.closest<HTMLElement>('.input-row');
  const rowInput = row?.querySelector<HTMLElement>('[data-input-id]');
  if (row && cardEl.contains(row) && rowInput?.dataset.inputId) {
    return { kind: 'input', inputId: rowInput.dataset.inputId };
  }

  return null;
}

function focusEditableElement(root: HTMLElement): HTMLElement {
  const focusable = root.matches('input, textarea, select, button')
    ? root
    : root.querySelector<HTMLElement>(
        'input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), [tabindex="0"]',
      );
  const el = focusable ?? root;
  el.focus({ preventScroll: true });
  if (el instanceof HTMLInputElement) {
    try {
      const selectable = new Set(['text', 'search', 'url', 'tel', 'password', 'email']);
      if (selectable.has(el.type)) el.select();
    } catch {
      /* non-selectable input type */
    }
  } else if (el instanceof HTMLTextAreaElement) {
    const end = el.value.length;
    try {
      el.setSelectionRange(end, end);
    } catch {
      /* ignore */
    }
  }
  return el;
}

function stampDesignFieldAttrs(panel: HTMLElement, fieldIds: ReadonlySet<string>): void {
  for (const el of panel.querySelectorAll<HTMLElement>('[data-input-id]')) {
    const id = el.dataset.inputId ?? '';
    if (!fieldIds.has(id)) continue;
    el.dataset.designFieldId = id;
    const row = el.closest<HTMLElement>('.input-row');
    if (row) row.dataset.designFieldId = id;
  }
}

export interface MultiEditFocusOptions {
  viewEl: HTMLElement;
  host: WebToolHost;
  members: FocusableMember[];
  sharedPanel: PanelEl | null;
  sharedDesignFieldIds: ReadonlySet<string>;
  syncInputs?: typeof SyncInputsFn;
  isActiveSingle: (index: number) => boolean;
  ensureRuntime: (index: number) => Promise<Runtime>;
  syncSidebar: () => void;
  scheduleSidebar: () => void;
  onSelectCell: (index: number) => void;
  onBlockFocused?: (memberIndex: number, inputId: string, blockIndex: number) => void;
}

export interface MultiEditFocusController {
  /** Render/sync per-card `__designTool` named fields and stamp `data-design-field-id`. */
  syncDesignPanels(): void;
  /** Focus a specific variation and field programmatically. */
  jumpToVariation(targetIndex: number, descriptor: FocusedFieldDescriptor | null): Promise<boolean>;
  dispose(): void;
}

export function mountMultiEditFocus(opts: MultiEditFocusOptions): MultiEditFocusController {
  const {
    viewEl,
    host,
    members,
    sharedPanel,
    sharedDesignFieldIds,
    syncInputs,
    isActiveSingle,
    ensureRuntime,
    syncSidebar,
    scheduleSidebar,
    onSelectCell,
    onBlockFocused,
  } = opts;

  const doc = viewEl.ownerDocument;
  const designPanels: Array<PanelEl | null> = [];
  const designPrevModels: Array<InputModelItem[] | null> = members.map(() => null);
  const lastFieldByCard = new Map<number, FocusedFieldDescriptor>();

  // Mount per-card Design named-fields container + header variation steppers (`‹` / `›`).
  members.forEach((member, i) => {
    const card = viewEl.querySelector<HTMLDetailsElement>(`details[data-me-card="${i}"]`);
    if (!card) {
      designPanels.push(null);
      return;
    }

    if (member.tool.manifest.id === 'design') {
      const panel = doc.createElement('div') as PanelEl;
      panel.className = 'tool-inputs me-inputs me-design-fields';
      panel.dataset.meDesignPanel = String(i);
      panel.hidden = true;
      card.insertBefore(panel, member.panelEl);
      designPanels.push(panel);
    } else {
      designPanels.push(null);
    }

    const summary = card.querySelector('summary');
    if (summary && members.length > 1) {
      const nav = doc.createElement('span');
      nav.className = 'me-card-step';
      nav.dataset.meCardStep = String(i);

      const mkStep = (delta: -1 | 1, symbol: string, label: string): HTMLButtonElement => {
        const btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'me-step-btn';
        btn.dataset.meVarStep = String(delta);
        btn.textContent = symbol;
        btn.setAttribute('aria-label', label);
        btn.title = label;
        btn.disabled = i + delta < 0 || i + delta >= members.length;
        btn.addEventListener('click', (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          const targetIdx = i + delta;
          if (targetIdx < 0 || targetIdx >= members.length) return;
          const desc =
            describeFocusedControl(doc.activeElement, card) ?? lastFieldByCard.get(i) ?? null;
          void jumpToVariation(targetIdx, desc);
        });
        return btn;
      };

      nav.append(
        mkStep(-1, '‹', t('Previous variation')),
        mkStep(1, '›', t('Next variation')),
      );
      summary.append(nav);
    }
  });

  function syncDesignPanels(): void {
    if (sharedPanel && sharedDesignFieldIds.size > 0) {
      stampDesignFieldAttrs(sharedPanel, sharedDesignFieldIds);
    }
    members.forEach((member, i) => {
      const designPanel = designPanels[i];
      if (!designPanel) return;
      const card = viewEl.querySelector<HTMLDetailsElement>(`details[data-me-card="${i}"]`);
      if (!card?.open) {
        designPrevModels[i] = null;
        return;
      }
      const rt = member.runtime;
      if (!rt || !syncInputs) return;
      const model = memberDesignFieldModel(member);
      if (!model.length) {
        designPanel.hidden = true;
        designPrevModels[i] = null;
        return;
      }
      designPanel.hidden = false;
      const fieldIds = new Set(model.map((item) => item.id));
      const designRuntime: Runtime = {
        ...rt,
        getModel: () => memberDesignFieldModel(member),
        setInput: async (id: string, value: InputValue) => {
          const res = await applyMemberDesignFieldEdit(member, id, value);
          if (!res.ok && res.error) announce(res.error, { assertive: true });
          scheduleSidebar();
        },
      };
      const before = doc.activeElement as HTMLElement | null;
      designPrevModels[i] = syncInputs(
        designPanel,
        model,
        designPrevModels[i],
        designRuntime,
        host,
        () => {
          member.dirty = true;
        },
        undefined,
      );
      stampDesignFieldAttrs(designPanel, fieldIds);
      const after = doc.activeElement as HTMLElement | null;
      if (before?.isConnected && after !== before) {
        before.focus({ preventScroll: true });
      }
    });
  }

  function focusDescriptorInContainer(
    container: HTMLElement,
    memberIndex: number | null,
    descriptor: FocusedFieldDescriptor,
  ): boolean {
    if (descriptor.kind === 'design-field') {
      const holder = container.querySelector<HTMLElement>(
        `[data-design-field-id="${cssEscape(descriptor.fieldId)}"]`,
      );
      if (!holder) return false;
      holder.closest('details.input-section')?.setAttribute('open', '');
      focusEditableElement(holder);
      scrollToControl(holder, { pulse: true });
      return true;
    }

    if (descriptor.kind === 'block-field') {
      const control = container.querySelector<HTMLElement>(
        `[data-input-id="${cssEscape(descriptor.inputId)}"]`,
      );
      if (!control) return false;
      control.closest('details.input-section')?.setAttribute('open', '');
      focusSidebarBlock(control, descriptor.blockIndex);
      const row = control.querySelector<HTMLElement>(
        `[data-block-index="${descriptor.blockIndex}"].block-item`,
      );
      const specific = descriptor.fieldRef
        ? row?.querySelector<HTMLElement>(
            `[data-field-id="${cssEscape(descriptor.fieldRef)}"], [data-block-field="${cssEscape(descriptor.fieldRef)}"], [data-input-id="${cssEscape(descriptor.fieldRef)}"]`,
          )
        : null;
      const target = specific ?? row ?? control;
      focusEditableElement(target);
      scrollToControl(target, { pulse: true });
      if (memberIndex !== null && PAGE_BLOCK_IDS.has(descriptor.inputId)) {
        onBlockFocused?.(memberIndex, descriptor.inputId, descriptor.blockIndex);
      }
      return true;
    }

    const control = container.querySelector<HTMLElement>(
      `[data-input-id="${cssEscape(descriptor.inputId)}"]`,
    );
    if (!control) return false;
    control.closest('details.input-section')?.setAttribute('open', '');
    focusEditableElement(control);
    scrollToControl(control, { pulse: true });
    return true;
  }

  function tryFocusInShared(hit: CanvasFocusHit): boolean {
    const sharedCard = viewEl.querySelector<HTMLDetailsElement>('[data-me-shared-card]');
    if (!sharedCard || sharedCard.hidden || !sharedPanel) return false;

    if (hit.kind === 'design-field') {
      if (!sharedDesignFieldIds.has(hit.fieldId)) return false;
      sharedCard.open = true;
      syncSidebar();
      syncDesignPanels();
      return focusDescriptorInContainer(sharedPanel, null, {
        kind: 'design-field',
        fieldId: hit.fieldId,
      });
    }

    const [baseId, rawIdx, rawField] = hit.ref.split(':');
    if (!baseId) return false;
    sharedCard.open = true;
    syncSidebar();
    const exists = sharedPanel.querySelector(`[data-input-id="${cssEscape(baseId)}"]`);
    if (!exists) return false;
    if (rawIdx !== undefined && /^\d+$/.test(rawIdx)) {
      return focusDescriptorInContainer(sharedPanel, null, {
        kind: 'block-field',
        inputId: baseId,
        blockIndex: Number(rawIdx),
        fieldRef: rawField ? hit.ref : null,
      });
    }
    return focusDescriptorInContainer(sharedPanel, null, {
      kind: 'input',
      inputId: baseId,
    });
  }

  function descriptorFromCanvasHit(
    member: FocusableMember,
    hit: CanvasFocusHit,
  ): FocusedFieldDescriptor | null {
    if (hit.kind === 'design-field') {
      return { kind: 'design-field', fieldId: hit.fieldId };
    }
    const resolved = canvasControl(modelForMember(member), hit.ref, member.tool.manifest.id);
    if (!resolved) return null;
    if (resolved.index !== null) {
      return {
        kind: 'block-field',
        inputId: resolved.input.id,
        blockIndex: resolved.index,
        fieldRef: resolved.field ? hit.ref : null,
      };
    }
    return { kind: 'input', inputId: resolved.input.id };
  }

  async function openAndFocusMember(
    index: number,
    descriptor: FocusedFieldDescriptor | null,
    scrollPreview: boolean,
  ): Promise<boolean> {
    const member = members[index];
    if (!member) return false;
    const card = viewEl.querySelector<HTMLDetailsElement>(`details[data-me-card="${index}"]`);
    if (!card) return false;

    onSelectCell(index);
    if (!member.runtime) {
      await ensureRuntime(index);
    }
    card.open = true;
    syncSidebar();
    syncDesignPanels();

    if (scrollPreview) {
      const cell = viewEl.querySelector<HTMLElement>(`[data-me-cell="${index}"]`);
      cell?.scrollIntoView({
        block: 'nearest',
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
    }

    if (descriptor && focusDescriptorInContainer(card, index, descriptor)) {
      lastFieldByCard.set(index, descriptor);
      return true;
    }

    // Fallback when jumping cards without a prior focused field: focus first control in card.
    const firstRow = card.querySelector<HTMLElement>(
      '.me-design-fields:not([hidden]) .input-row, .me-inputs .input-row',
    );
    if (firstRow) {
      focusEditableElement(firstRow);
      scrollToControl(firstRow, { pulse: true });
      return true;
    }
    card.scrollIntoView({
      block: 'nearest',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
    return false;
  }

  async function jumpToVariation(
    targetIndex: number,
    descriptor: FocusedFieldDescriptor | null,
  ): Promise<boolean> {
    if (targetIndex < 0 || targetIndex >= members.length) return false;
    const ok = await openAndFocusMember(targetIndex, descriptor, true);
    if (ok && members[targetIndex]) {
      announce(tRaw('Editing {label}', { label: members[targetIndex]!.label }));
    }
    return ok;
  }

  // ── Hover highlight on mapped interactive canvas targets ─────────────────────
  let hoveredTarget: Element | null = null;
  const setHovered = (next: Element | null): void => {
    if (hoveredTarget === next) return;
    hoveredTarget?.classList.remove('is-me-focus-hover');
    hoveredTarget = next;
    hoveredTarget?.classList.add('is-me-focus-hover');
  };

  const onGridMouseMove = (ev: Event): void => {
    const target = ev.target;
    if (!(target instanceof Element)) {
      setHovered(null);
      return;
    }
    const cell = target.closest<HTMLElement>('[data-me-cell]');
    if (!cell) {
      setHovered(null);
      return;
    }
    const idx = Number(cell.dataset.meCell);
    const member = members[idx];
    if (!member || (member.tool.manifest.singleInstance && !isActiveSingle(idx))) {
      setHovered(null);
      return;
    }
    const hit = resolveMultiEditCanvasHit(member, member.canvasEl, target);
    setHovered(hit?.highlightEl ?? null);
  };

  const onGridMouseLeave = (): void => setHovered(null);

  const gridEl = viewEl.querySelector<HTMLElement>('[data-me-grid]');
  gridEl?.addEventListener('mouseover', onGridMouseMove);
  gridEl?.addEventListener('mousemove', onGridMouseMove);
  gridEl?.addEventListener('mouseleave', onGridMouseLeave);

  // ── Click on preview -> focus matching sidebar input (or Alt+Click -> Shared) ─
  const onGridClick = (ev: MouseEvent): void => {
    if (ev.defaultPrevented) return;
    const target = ev.target;
    if (!(target instanceof Element)) return;
    if (target.closest('[data-me-card-pages]')) return;
    const cell = target.closest<HTMLElement>('[data-me-cell]');
    if (!cell) return;
    const idx = Number(cell.dataset.meCell);
    const member = members[idx];
    if (!member) return;
    // Inactive singleInstance cells activate their live canvas on first click.
    if (member.tool.manifest.singleInstance && !isActiveSingle(idx)) return;

    const hit = resolveMultiEditCanvasHit(member, member.canvasEl, target);
    if (!hit) return;

    ev.stopPropagation();
    if (ev.altKey && tryFocusInShared(hit)) return;

    const descriptor = descriptorFromCanvasHit(member, hit);
    void openAndFocusMember(idx, descriptor, false);
  };
  // Capture before the cell's generic card-open click handler when a mapped element is hit.
  gridEl?.addEventListener('click', onGridClick, true);

  // ── Track active field per card + sync active page on block focus + Alt+Up/Down
  const sidebarEl = viewEl.querySelector<HTMLElement>('.me-sidebar');

  const onSidebarFocusIn = (ev: FocusEvent): void => {
    const target = ev.target instanceof Element ? ev.target : null;
    const card = target?.closest<HTMLDetailsElement>('details[data-me-card]');
    if (!target || !card) return;
    const idx = Number(card.dataset.meCard);
    if (!Number.isFinite(idx)) return;
    const desc = describeFocusedControl(target, card);
    if (desc) {
      lastFieldByCard.set(idx, desc);
      if (desc.kind === 'block-field' && PAGE_BLOCK_IDS.has(desc.inputId)) {
        onBlockFocused?.(idx, desc.inputId, desc.blockIndex);
      }
    }
  };

  const onSidebarClick = (ev: MouseEvent): void => {
    const target = ev.target instanceof Element ? ev.target : null;
    const blockItem = target?.closest<HTMLElement>('.block-item[data-block-index]');
    const blocksWrap = blockItem?.closest<HTMLElement>('[data-input-id]');
    const card = blockItem?.closest<HTMLDetailsElement>('details[data-me-card]');
    if (!blockItem || !blocksWrap || !card) return;
    const idx = Number(card.dataset.meCard);
    const inputId = blocksWrap.dataset.inputId ?? '';
    const blockIdx = Number(blockItem.dataset.blockIndex);
    if (Number.isFinite(idx) && PAGE_BLOCK_IDS.has(inputId) && Number.isFinite(blockIdx)) {
      onBlockFocused?.(idx, inputId, blockIdx);
    }
  };

  const onSidebarKeyDown = (ev: KeyboardEvent): void => {
    if (!ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
    const target = ev.target instanceof Element ? ev.target : null;
    const card = target?.closest<HTMLDetailsElement>('details[data-me-card]');
    if (!target || !card) return;
    const idx = Number(card.dataset.meCard);
    if (!Number.isFinite(idx)) return;
    const desc = describeFocusedControl(target, card);
    if (!desc) return;

    const delta = ev.key === 'ArrowDown' ? 1 : -1;
    const nextIdx = idx + delta;
    ev.preventDefault();
    ev.stopPropagation();
    if (nextIdx < 0 || nextIdx >= members.length) return;
    void jumpToVariation(nextIdx, desc);
  };

  sidebarEl?.addEventListener('focusin', onSidebarFocusIn);
  sidebarEl?.addEventListener('click', onSidebarClick);
  sidebarEl?.addEventListener('keydown', onSidebarKeyDown, true);

  return {
    syncDesignPanels,
    jumpToVariation,
    dispose() {
      setHovered(null);
      gridEl?.removeEventListener('mouseover', onGridMouseMove);
      gridEl?.removeEventListener('mousemove', onGridMouseMove);
      gridEl?.removeEventListener('mouseleave', onGridMouseLeave);
      gridEl?.removeEventListener('click', onGridClick, true);
      sidebarEl?.removeEventListener('focusin', onSidebarFocusIn);
      sidebarEl?.removeEventListener('click', onSidebarClick);
      sidebarEl?.removeEventListener('keydown', onSidebarKeyDown, true);
      for (const panel of designPanels) panel?._inputsDispose?.();
    },
  };
}

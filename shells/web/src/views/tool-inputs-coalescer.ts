// SPDX-License-Identifier: MPL-2.0
/**
 * Per-panel animation-frame input coalescer for views/tool-inputs.ts.
 *
 * High-rate slider, drag, scrub, text, and table input ticks are coalesced to
 * at most one runtime.setInput() per animation frame, while discrete changes
 * (checkboxes, selects) and commit edges (change, blur, pointerup, rebuild)
 * flush synchronously so undo and test semantics hold.
 */
import type { InputValue } from '../../../../engine/src/inputs.ts';

export interface InputCoalescer {
  schedule(id: string, commit: () => void): void;
  flush(id?: string): void;
  drop(id: string): void;
}

const panelCoalescers = new WeakMap<HTMLElement, InputCoalescer>();

function createInputCoalescer(): InputCoalescer {
  const pending = new Map<string, () => void>();
  let raf = 0;
  const runAll = (): void => {
    raf = 0;
    const fns = [...pending.values()];
    pending.clear();
    for (const fn of fns) fn();
  };
  return {
    schedule(id, commit) {
      if (typeof requestAnimationFrame !== 'function') {
        commit();
        return;
      }
      pending.set(id, commit);
      if (!raf) raf = requestAnimationFrame(runAll);
    },
    flush(id) {
      if (id !== undefined) {
        const fn = pending.get(id);
        if (!fn) return;
        pending.delete(id);
        if (!pending.size && raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
        fn();
        return;
      }
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      runAll();
    },
    drop(id) {
      pending.delete(id);
      if (!pending.size && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
  };
}

/** Flush any pending ticks on a rebuilt panel and attach a fresh coalescer. */
export function resetPanelCoalescer(panelEl: HTMLElement): InputCoalescer {
  panelCoalescers.get(panelEl)?.flush();
  const coalescer = createInputCoalescer();
  panelCoalescers.set(panelEl, coalescer);
  return coalescer;
}

/** Flush a coalesced input key on change/blur (and pointerup/cancel for range inputs). */
export function bindCoalescedFlush(
  el: HTMLElement,
  coalescer: InputCoalescer,
  id: string,
  opts?: { selfOnly?: boolean; range?: boolean },
): void {
  el.addEventListener('change', (e) => {
    if (!opts?.selfOnly || e.target === el) coalescer.flush(id);
  });
  el.addEventListener('blur', () => coalescer.flush(id));
  if (opts?.range) {
    el.addEventListener('pointerup', () => coalescer.flush(id));
    el.addEventListener('pointercancel', () => coalescer.flush(id));
  }
}

/** A prefix like "2" in "250" can fall outside a field's range. Leave it
 * in the editor until the number is complete, keeping valid previews live. */
export function wireVectorNumber(
  field: HTMLInputElement,
  coalescer: InputCoalescer,
  id: string,
  commit: () => void,
  current: () => number,
): void {
  field.addEventListener('input', () => {
    if (!Number.isFinite(field.valueAsNumber) || field.validity.rangeUnderflow || field.validity.rangeOverflow) {
      coalescer.drop(id);
    } else {
      coalescer.schedule(id, commit);
    }
  });
  const finish = () => {
    if (!Number.isFinite(field.valueAsNumber)) {
      field.value = String(current());
    } else if (field.validity.rangeUnderflow || field.validity.rangeOverflow) {
      field.value = field.validity.rangeUnderflow ? field.min : field.max;
      if (field.valueAsNumber !== current()) coalescer.schedule(id, commit);
    }
    coalescer.flush(id);
  };
  field.addEventListener('change', finish);
  field.addEventListener('blur', finish);
  field.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      field.blur();
    }
  });
}

/** Wire a native input/select/textarea control through the panel coalescer. */
export function wireCoalescedNativeControl(
  control: HTMLElement,
  id: string,
  setInput: (id: string, value: InputValue) => void,
  coalescer: InputCoalescer,
): void {
  control.addEventListener('input', (e) => {
    if (e.target !== control) return;
    const ctl = control as HTMLInputElement;
    const value = ctl.type === 'checkbox' ? ctl.checked : ctl.value;
    if (ctl.type === 'checkbox' || control.tagName === 'SELECT') {
      coalescer.drop(id);
      setInput(id, value);
    } else {
      coalescer.schedule(id, () => setInput(id, value));
    }
  });
  bindCoalescedFlush(control, coalescer, id, {
    selfOnly: true,
    range: (control as HTMLInputElement).type === 'range',
  });
}

/** Wire a block-field input/select/switch through the panel coalescer. */
export function wireCoalescedBlockField(
  field: HTMLInputElement,
  blockId: string,
  isJellySwitch: boolean,
  coalescer: InputCoalescer,
  commit: () => void,
): void {
  field.addEventListener(isJellySwitch ? 'change' : 'input', () => {
    if (!isJellySwitch && field.validity?.badInput) return;
    if (isJellySwitch || field.type === 'checkbox' || field.tagName === 'SELECT') {
      coalescer.drop(blockId);
      commit();
    } else {
      coalescer.schedule(blockId, commit);
    }
  });
  if (!isJellySwitch) {
    bindCoalescedFlush(field, coalescer, blockId, { range: field.type === 'range' });
  }
}

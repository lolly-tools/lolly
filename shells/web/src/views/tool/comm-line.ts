// SPDX-License-Identifier: MPL-2.0
/**
 * The tool sidebar's Kind selector (plan 386): offered in the Design system section
 * when the active design system declares `communications`, mirroring how Member and
 * Colourway are offered. Selecting a kind updates runtime `communication` state,
 * which persists as `__communication` in sessions and `_comm` in share links.
 * Kinds marked `made: false` are never offered for new selection; if a loaded piece
 * carries one, its refusal reason is shown cleanly until the person changes the kind.
 */
import type { CommunicationV1 } from '@lolly-tools/core/brand-system-v1';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { communicationsOf } from '../../../../../engine/src/communications.ts';
import { t, tRaw } from '../../i18n.ts';

export interface CommLineRuntime {
  readonly communication?: string;
  setCommunication?(communication: string | null | undefined): void;
}

export interface CommLineOpts {
  root: ParentNode;
  host: Pick<HostV1, 'tokens'>;
  runtime: CommLineRuntime;
  markDirty(): void;
  refreshSection?(): void;
}

export interface CommLine {
  visible(): boolean;
  destroy(): void;
}

export function mountCommLine(opts: CommLineOpts): CommLine {
  const { root, host, runtime } = opts;
  let destroyed = false;
  let kinds: CommunicationV1[] = [];

  const section = root.querySelector<HTMLDetailsElement>('#theme-section');
  const body = root.querySelector<HTMLElement>('#theme-section-body');
  const node = section && body ? body.ownerDocument.createElement('div') : null;
  let firstShow = true;
  if (node && body) {
    node.className = 'input-section-body comm-line';
    node.hidden = true;
    body.before(node);
  }

  const render = (): void => {
    if (destroyed || !node || !section) return;
    const selectable = kinds.filter(kind => kind.made !== false);
    const activeId = runtime.communication ?? '';
    const notMadeActive = activeId ? kinds.find(kind => kind.id === activeId && kind.made === false) : undefined;
    if (!selectable.length && !notMadeActive) {
      node.replaceChildren();
      node.hidden = true;
      opts.refreshSection?.();
      return;
    }

    const doc = node.ownerDocument;
    const labelText = t('Kind');
    const wrap = doc.createElement('label');
    wrap.className = 'input-row comm-line-row';
    const caption = doc.createElement('span');
    caption.className = 'input-label';
    caption.textContent = labelText;
    const select = doc.createElement('select');
    select.className = 'field-select';
    select.dataset.commSelect = '1';
    select.setAttribute('aria-label', labelText);

    const noneOpt = doc.createElement('option');
    noneOpt.value = '';
    noneOpt.textContent = t('None');
    select.append(noneOpt);

    if (notMadeActive) {
      const currentOpt = doc.createElement('option');
      currentOpt.value = notMadeActive.id;
      currentOpt.textContent = `${notMadeActive.label} (${t('not made')})`;
      currentOpt.disabled = true;
      currentOpt.selected = true;
      select.append(currentOpt);
    }

    for (const kind of selectable) {
      const opt = doc.createElement('option');
      opt.value = kind.id;
      opt.textContent = kind.label;
      if (kind.id === activeId) opt.selected = true;
      select.append(opt);
    }

    select.addEventListener('change', () => {
      const nextId = select.value || null;
      runtime.setCommunication?.(nextId);
      opts.markDirty();
      render();
    });

    wrap.append(caption, select);
    const nodes: HTMLElement[] = [wrap];
    if (notMadeActive) {
      const notice = doc.createElement('p');
      notice.className = 'comm-line-notice';
      notice.setAttribute('role', 'status');
      notice.dataset.commNotice = '1';
      const reason = notMadeActive.reason?.trim();
      notice.textContent = reason
        ? tRaw('{label} is not made in Lolly: {reason}', { label: notMadeActive.label, reason })
        : tRaw('{label} is not made in Lolly.', { label: notMadeActive.label });
      nodes.push(notice);
    }

    node.replaceChildren(...nodes);
    node.hidden = false;
    section.hidden = false;
    if (firstShow) {
      firstShow = false;
      section.open = true;
    }
    opts.refreshSection?.();
  };

  const load = async (): Promise<void> => {
    try {
      const tokenApi = host.tokens as { raw?(): Promise<unknown>; snapshot?(): Promise<{ document: unknown }> } | undefined;
      const doc = tokenApi?.raw ? await tokenApi.raw() : tokenApi?.snapshot ? (await tokenApi.snapshot()).document : null;
      if (destroyed) return;
      const reading = communicationsOf(doc);
      kinds = reading.state === 'readable' ? reading.communications : [];
      render();
    } catch {
      if (!destroyed) { kinds = []; render(); }
    }
  };
  void load();

  return {
    visible: () => !!node && !node.hidden,
    destroy() {
      destroyed = true;
      node?.remove();
    },
  };
}

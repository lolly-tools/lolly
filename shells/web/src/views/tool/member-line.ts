// SPDX-License-Identifier: MPL-2.0
/**
 * The tool sidebar's Member selector (plan 391 M5, D1): offered in the Design system
 * section when the active design system declares `members`, mirroring how Colourway
 * is offered. Selecting a member updates runtime `member` state and applies the
 * member's declared theme selection (e.g. colourway) through DocumentThemeController.
 */
import type { BrandMemberV1 } from '@lolly-tools/core/brand-system-v1';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { brandMembersOf, memberHeadingLabel } from '../../../../../engine/src/brand-members.ts';
import type { DocumentThemeController } from '../../lib/document-theme.ts';
import { t } from '../../i18n.ts';

export interface MemberLineRuntime {
  readonly member?: string;
  setMember?(member: string | null | undefined): void;
}

export interface MemberLineOpts {
  root: ParentNode;
  host: Pick<HostV1, 'tokens'>;
  runtime: MemberLineRuntime;
  documentTheme?: Pick<DocumentThemeController, 'choose'>;
  markDirty(): void;
  refreshSection?(): void;
}

export interface MemberLine {
  visible(): boolean;
  destroy(): void;
}

function singularHeading(members: readonly BrandMemberV1[]): string {
  const kinds = new Set(members.map(m => (typeof m.kind === 'string' ? m.kind.trim().toLowerCase() : '')).filter(Boolean));
  if (kinds.size === 1 && members.every(m => !!m.kind?.trim())) {
    const raw = [...kinds][0]!;
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }
  const plural = memberHeadingLabel(members);
  return plural === 'Members' ? 'Member' : plural;
}

export function mountMemberLine(opts: MemberLineOpts): MemberLine {
  const { root, host, runtime, documentTheme } = opts;
  let destroyed = false;
  let members: BrandMemberV1[] = [];

  const section = root.querySelector<HTMLDetailsElement>('#theme-section');
  const body = root.querySelector<HTMLElement>('#theme-section-body');
  const node = section && body ? body.ownerDocument.createElement('div') : null;
  let firstShow = true;
  if (node && body) {
    node.className = 'input-section-body member-line';
    node.hidden = true;
    body.before(node);
  }

  const render = (): void => {
    if (destroyed || !node || !section) return;
    if (!members.length) {
      node.replaceChildren();
      node.hidden = true;
      opts.refreshSection?.();
      return;
    }
    const doc = node.ownerDocument;
    const labelText = singularHeading(members);
    const wrap = doc.createElement('label');
    wrap.className = 'input-row member-line-row';
    const caption = doc.createElement('span');
    caption.className = 'input-label';
    caption.textContent = labelText;
    const select = doc.createElement('select');
    select.className = 'field-select';
    select.dataset.memberSelect = '1';
    select.setAttribute('aria-label', labelText);

    const noneOpt = doc.createElement('option');
    noneOpt.value = '';
    noneOpt.textContent = t('None');
    select.append(noneOpt);

    const activeId = runtime.member ?? '';
    for (const member of members) {
      const opt = doc.createElement('option');
      opt.value = member.id;
      const suffix = member.state === 'retired'
        ? ` (${t('retired')})`
        : member.state === 'planned'
          ? ` (${t('planned')})`
          : '';
      opt.textContent = `${member.label}${suffix}`;
      if (member.id === activeId) opt.selected = true;
      select.append(opt);
    }

    select.addEventListener('change', () => {
      const nextId = select.value || null;
      runtime.setMember?.(nextId);
      if (nextId && documentTheme) {
        const chosen = members.find(m => m.id === nextId);
        if (chosen?.selection) {
          for (const [group, choice] of Object.entries(chosen.selection)) {
            void documentTheme.choose(group, choice);
          }
        }
      }
      opts.markDirty();
      opts.refreshSection?.();
    });

    wrap.append(caption, select);
    node.replaceChildren(wrap);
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
      const reading = brandMembersOf(doc);
      members = reading.state === 'readable' ? reading.members : [];
      render();
    } catch {
      if (!destroyed) { members = []; render(); }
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

// SPDX-License-Identifier: MPL-2.0
/** A workspace can explicitly feature one starter template on an empty Tools gallery. */
import { toolSupport } from '../capabilities.ts';
import { t } from '../i18n.ts';
import { orgFirstPiece, type OrgFirstPiecePolicy } from '../lib/org-first-experience.ts';
import { isProgrammeMember } from '../lib/workspace-templates.ts';
import { escape as escapeHtml, safeHref } from '../utils.ts';
import type { GalleryTool } from './gallery.ts';
import { shippedTemplatesOf, type GalleryTemplates } from './gallery-templates.ts';

export interface FirstMinutePiece {
  tool: GalleryTool;
  templateId?: string;
  title: string;
  href: string;
}

export interface ResolveFirstMinuteArgs {
  only?: string;
  savedCount: number;
  userTemplateCount: number;
  tools: readonly GalleryTool[];
  hiddenTools: ReadonlySet<string>;
  capabilities: readonly string[] | undefined;
  gtpl?: GalleryTemplates;
  policy?: OrgFirstPiecePolicy;
  programmeMember?: boolean;
}

export function resolveFirstMinutePiece(args: ResolveFirstMinuteArgs): FirstMinutePiece | null {
  if (args.only) return null;
  if (args.savedCount > 0 || args.userTemplateCount > 0) return null;
  if (args.programmeMember ?? isProgrammeMember()) return null;

  const policy = args.policy ?? orgFirstPiece();
  if (policy.mode !== 'custom' || !policy.toolId) return null;

  const chosenTool = args.tools.find(tool => tool.id === policy.toolId);
  if (!chosenTool || chosenTool.category === 'utility' || args.hiddenTools.has(chosenTool.id)) return null;
  if (toolSupport(chosenTool, args.capabilities).status !== 'ok') return null;

  const shipped = args.gtpl ? shippedTemplatesOf(args.gtpl, chosenTool) : (chosenTool.templates ?? []);
  const template = policy.templateId ? shipped.find(tp => tp.id === policy.templateId) : shipped[0];
  if (policy.templateId && !template) return null;
  const templateId = template?.id;
  const href = `#/tool/${encodeURIComponent(chosenTool.id)}${templateId ? `?template=${encodeURIComponent(templateId)}` : ''}`;

  return {
    tool: chosenTool,
    ...(templateId ? { templateId } : {}),
    title: template?.name || chosenTool.name,
    href,
  };
}

export function firstMinuteCardMarkup(piece: FirstMinutePiece): string {
  if (!safeHref(piece.href)) return '';
  const href = escapeHtml(piece.href);
  const iconMarkup = piece.tool.icon
    ? `<span class="tool-card-icon" aria-hidden="true">${piece.tool.icon}</span>`
    : '';

  return `
    <aside class="first-minute-card" data-first-minute="${escapeHtml(piece.tool.id)}">
      <a class="first-minute-link" href="${href}">
        ${iconMarkup}
        <span class="first-minute-meta">
          <span class="first-minute-title">${escapeHtml(piece.title)}</span>
          <span class="first-minute-sub">${escapeHtml(t('Swap the mark, change the words, export.'))}</span>
        </span>
      </a>
    </aside>`;
}

export function renderFirstMinuteMarkup(args: ResolveFirstMinuteArgs): string {
  const piece = resolveFirstMinutePiece(args);
  return piece ? firstMinuteCardMarkup(piece) : '';
}

export function syncFirstMinuteVisibility(root: ParentNode, hide: boolean): void {
  const el = root.querySelector<HTMLElement>('[data-first-minute]');
  if (!el) return;
  el.hidden = hide;
}


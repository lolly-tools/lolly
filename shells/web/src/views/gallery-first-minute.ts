// SPDX-License-Identifier: MPL-2.0
/**
 * First-minute ready piece at the head of the Tools gallery (plan 397 M6).
 *
 * Shown only on a first visit when nothing has been saved yet (savedCount === 0
 * and userTemplateCount === 0). Disappears immediately after the first save and
 * never returns. Instance administrators can choose a custom tool/template or
 * turn the tile off via OrgFirstExperience.firstPiece.
 */
import { toolSupport } from '../capabilities.ts';
import { t } from '../i18n.ts';
import { LEAD_TOOL_ORDER } from '../lib/lead-tools.ts';
import { orgFirstPiece, type OrgFirstPiecePolicy } from '../lib/org-first-experience.ts';
import { isProgrammeMember } from '../lib/workspace-templates.ts';
import { escape as escapeHtml, safeHref } from '../utils.ts';
import type { GalleryTool } from './gallery.ts';
import { shippedTemplatesOf, type GalleryTemplates } from './gallery-templates.ts';
import { galleryExampleLooks } from './gallery-tiles.ts';

export interface FirstMinutePiece {
  tool: GalleryTool;
  templateId?: string;
  title: string;
  exampleIndex: number;
  href: string;
}

export interface ResolveFirstMinuteArgs {
  only?: string;
  savedCount: number;
  userTemplateCount: number;
  tools: readonly GalleryTool[];
  hiddenTools: ReadonlySet<string>;
  capabilities: readonly string[] | undefined;
  darkTheme: boolean;
  gtpl?: GalleryTemplates;
  policy?: OrgFirstPiecePolicy;
  programmeMember?: boolean;
}

export function resolveFirstMinutePiece(args: ResolveFirstMinuteArgs): FirstMinutePiece | null {
  if (args.only) return null;
  if (args.savedCount > 0 || args.userTemplateCount > 0) return null;
  if (args.programmeMember ?? isProgrammeMember()) return null;

  const policy = args.policy ?? orgFirstPiece();
  if (policy.mode === 'off') return null;

  const byId = new Map(args.tools.map((tool) => [tool.id, tool]));
  const eligible = (tool: GalleryTool | undefined): tool is GalleryTool => {
    if (!tool || tool.category === 'utility') return false;
    if (args.hiddenTools.has(tool.id)) return false;
    return toolSupport(tool, args.capabilities).status === 'ok';
  };

  let chosenTool: GalleryTool | undefined;
  let requestedTemplateId: string | undefined;

  if (policy.mode === 'custom' && policy.toolId) {
    const candidate = byId.get(policy.toolId);
    if (eligible(candidate)) {
      chosenTool = candidate;
      requestedTemplateId = policy.templateId;
    }
  }

  if (!chosenTool) {
    for (const id of LEAD_TOOL_ORDER) {
      const candidate = byId.get(id);
      if (eligible(candidate) && (candidate.templates?.length ?? 0) > 0) {
        chosenTool = candidate;
        break;
      }
    }
  }
  if (!chosenTool) {
    chosenTool = args.tools.find((tool) => eligible(tool) && (tool.templates?.length ?? 0) > 0)
      ?? args.tools.find((tool) => eligible(tool));
  }
  if (!chosenTool) return null;

  const shipped = args.gtpl ? shippedTemplatesOf(args.gtpl, chosenTool) : (chosenTool.templates ?? []);
  const template = requestedTemplateId
    ? shipped.find((tp) => tp.id === requestedTemplateId) ?? shipped[0]
    : shipped[0];

  const looks = galleryExampleLooks(chosenTool, args.darkTheme);
  const matchingLook = template
    ? looks.find(({ v }) => v.templateId === template.id) ?? looks[0]
    : looks[0];
  const exampleIndex = matchingLook ? matchingLook.i : 0;
  const templateId = template?.id;
  const href = `#/tool/${encodeURIComponent(chosenTool.id)}${templateId ? `?template=${encodeURIComponent(templateId)}` : ''}`;

  return {
    tool: chosenTool,
    ...(templateId ? { templateId } : {}),
    title: template?.name || chosenTool.name,
    exampleIndex,
    href,
  };
}

export function firstMinuteCardMarkup(piece: FirstMinutePiece, _darkTheme = false): string {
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
  return piece ? firstMinuteCardMarkup(piece, args.darkTheme) : '';
}

export function syncFirstMinuteVisibility(root: ParentNode, hide: boolean): void {
  const el = root.querySelector<HTMLElement>('[data-first-minute]');
  if (!el) return;
  el.hidden = hide;
}


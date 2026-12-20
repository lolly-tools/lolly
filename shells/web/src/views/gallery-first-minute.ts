// SPDX-License-Identifier: MPL-2.0
/** A workspace can explicitly feature one starter template on an empty Tools gallery. */
import { toolSupport } from '../capabilities.ts';
import { t } from '../i18n.ts';
import { currentAccountScope, isAccountScopeAuthorised, type AccountScopeIdentity } from '../lib/account-scope.ts';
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

export interface ResumeEntryLike {
  slot: string;
  toolId: string;
  label?: string | null;
  filename?: string | null;
  thumb?: string | null;
  updatedAt?: string;
  openedAt?: string;
  accountScope?: string;
}

export interface ResumePiece {
  slot: string;
  toolId: string;
  toolName: string;
  title: string;
  href: string;
  /** Preview data URL only when the entry is authorised for the active scope. */
  thumb: string | null;
  icon?: string;
}

export interface ResolveResumeArgs {
  only?: string;
  hasDirectTask?: boolean;
  programmeMember?: boolean;
  savedEntries: readonly ResumeEntryLike[];
  tools: readonly GalleryTool[];
  hiddenTools: ReadonlySet<string>;
  capabilities: readonly string[] | undefined;
  scope?: AccountScopeIdentity;
}

function safePreviewSrc(src: string | null | undefined): string | null {
  if (typeof src !== 'string') return null;
  const trimmed = src.trim();
  if (!trimmed) return null;
  if (/^(?:data:image\/|blob:|\/)/i.test(trimmed)) return trimmed;
  return null;
}

function recencyOf(entry: ResumeEntryLike): string {
  const opened = typeof entry.openedAt === 'string' ? entry.openedAt : '';
  const updated = typeof entry.updatedAt === 'string' ? entry.updatedAt : '';
  return opened > updated ? opened : updated;
}

/**
 * Pick the most recent authorised saved piece for the active account/org scope.
 * Never returns a session or preview belonging to a different account, org, or
 * invited guest session (Plan 423).
 */
export function resolveResumePiece(args: ResolveResumeArgs): ResumePiece | null {
  if (args.only || args.hasDirectTask) return null;
  if (args.programmeMember ?? isProgrammeMember()) return null;

  const scope = args.scope ?? currentAccountScope();
  if (scope.kind === 'guest') return null;

  const byId = new Map(args.tools.map((tool) => [tool.id, tool]));
  const authorised = args.savedEntries
    .filter((entry) => {
      if (!entry || typeof entry.slot !== 'string' || !entry.slot) return false;
      if (entry.slot.startsWith('batch:')) return false;
      if (!isAccountScopeAuthorised(entry.accountScope, scope)) return false;
      const tool = byId.get(entry.toolId);
      if (!tool || tool.category === 'utility' || args.hiddenTools.has(tool.id)) return false;
      return toolSupport(tool, args.capabilities).status === 'ok';
    })
    .sort((a, b) => recencyOf(b).localeCompare(recencyOf(a)));

  const latest = authorised[0];
  if (!latest) return null;
  const tool = byId.get(latest.toolId)!;
  const title = (latest.label || latest.filename || '').trim() || tool.name;
  const href = `#/tool/${encodeURIComponent(tool.id)}?slot=${encodeURIComponent(latest.slot)}`;

  return {
    slot: latest.slot,
    toolId: tool.id,
    toolName: tool.name,
    title,
    href,
    thumb: safePreviewSrc(latest.thumb),
    ...(tool.icon ? { icon: tool.icon } : {}),
  };
}

export function resumeCardMarkup(piece: ResumePiece): string {
  if (!safeHref(piece.href)) return '';
  const href = escapeHtml(piece.href);
  const thumbMarkup = piece.thumb
    ? `<img class="resume-card-thumb" src="${escapeHtml(piece.thumb)}" alt="" decoding="async">`
    : '';
  const iconMarkup = piece.icon
    ? `<span class="tool-card-icon resume-card-icon" aria-hidden="true">${piece.icon}</span>`
    : '';
  const artMarkup = `${thumbMarkup}${iconMarkup}`;

  return `
    <aside class="first-minute-card resume-card" data-resume-card data-resume-slot="${escapeHtml(piece.slot)}" aria-label="${escapeHtml(t('Continue your last piece'))}">
      <div class="resume-card-inner">
        ${artMarkup}
        <span class="first-minute-meta">
          <span class="first-minute-title">${escapeHtml(piece.title)}</span>
          <span class="first-minute-sub">${escapeHtml(piece.toolName)}</span>
        </span>
        <span class="resume-card-actions">
          <a class="btn btn--primary btn--sm resume-card-go" href="${href}" data-resume-piece data-resume="${escapeHtml(piece.toolId)}" data-slot="${escapeHtml(piece.slot)}">${escapeHtml(t('Resume'))}</a>
          <button type="button" class="btn btn--ghost btn--sm resume-card-browse" data-browse-gallery>${escapeHtml(t('Browse'))}</button>
        </span>
      </div>
    </aside>`;
}

export function renderResumeMarkup(args: ResolveResumeArgs): string {
  try {
    const piece = resolveResumePiece(args);
    return piece ? resumeCardMarkup(piece) : '';
  } catch {
    return '';
  }
}

export function syncFirstMinuteVisibility(root: ParentNode, hide: boolean): void {
  const el = root.querySelector<HTMLElement>('[data-first-minute]');
  if (!el) return;
  el.hidden = hide;
}

export function syncResumeVisibility(root: ParentNode, hide: boolean): void {
  const resume = root.querySelector<HTMLElement>('[data-resume-card]');
  if (!resume) return;
  resume.hidden = hide;
}

/** Build either the returning-visitor Resume card or the configured first-minute card. */
export function renderGalleryEntryMarkup(
  resumeArgs: ResolveResumeArgs,
  firstMinuteArgs: ResolveFirstMinuteArgs,
): { hasResume: boolean; html: string } {
  const piece = resolveResumePiece(resumeArgs);
  if (piece) return { hasResume: true, html: resumeCardMarkup(piece) };
  return { hasResume: false, html: renderFirstMinuteMarkup(firstMinuteArgs) };
}

/** Wire Resume + Browse controls on a mounted gallery without bloating mountGallery. */
export function wireResumeCard(
  viewEl: HTMLElement,
  masonry: HTMLElement | null,
  onResume: (el: HTMLElement) => void,
): void {
  const resumeLink = viewEl.querySelector<HTMLElement>('[data-resume-piece]');
  resumeLink?.addEventListener('click', (e) => {
    e.preventDefault();
    onResume(resumeLink);
  });
  viewEl.querySelector<HTMLElement>('[data-browse-gallery]')?.addEventListener('click', () => {
    const target = masonry?.querySelector<HTMLElement>('.gtile a, .gtile [tabindex], .gtile') ?? masonry;
    target?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    target?.focus?.({ preventScroll: true });
  });
}


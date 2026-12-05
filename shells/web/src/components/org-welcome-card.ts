// SPDX-License-Identifier: MPL-2.0
/**
 * Custom workspace welcome card rendered at the top of the gallery when an
 * administrator configures `firstExperience.welcome.mode === 'custom'`.
 * Plain text only (written via textContent) and safeHref-validated CTA link.
 */
import '../styles/parts/welcome-hero.css';
import { t } from '../i18n.ts';
import { closeButton } from '../lib/close-button.ts';
import { safeHref } from '../utils.ts';
import { markOrgWelcomeDismissed, type OrgWelcomePolicy } from '../lib/org-first-experience.ts';
import { viewingAs } from '../org/view-as.ts';

let currentCard: { el: HTMLElement; close: () => void } | null = null;

export function orgWelcomeCardOpen(): boolean {
  return !!currentCard;
}

export function adoptOrgWelcomeCard(root: HTMLElement | null): void {
  if (!currentCard || !root) return;
  if (currentCard.el.parentElement !== root) {
    root.insertBefore(currentCard.el, root.firstChild);
  }
}

export function closeOrgWelcomeCard(recordDismiss = false): void {
  if (!currentCard) return;
  const { el } = currentCard;
  currentCard = null;
  if (recordDismiss && !viewingAs()) markOrgWelcomeDismissed();
  el.remove();
}

export function showOrgWelcomeCard(root: HTMLElement | null, notice: OrgWelcomePolicy): Promise<void> {
  if (notice.mode !== 'custom' || !notice.title) return Promise.resolve();
  if (currentCard) {
    adoptOrgWelcomeCard(root);
    return Promise.resolve();
  }
  const doc = root?.ownerDocument ?? document;
  const section = doc.createElement('section');
  section.className = 'welcome-hero org-welcome-card';
  section.setAttribute('aria-label', notice.title);

  const inner = doc.createElement('div');
  inner.className = 'welcome-hero-card';
  inner.style.cssText = 'position:relative;display:flex;flex-direction:column;gap:10px;padding:20px 24px';

  const closeBtn = closeButton({ label: t('Dismiss'), className: 'welcome-hero-close' }, doc);

  const heading = doc.createElement('h2');
  heading.className = 'welcome-hero-title';
  heading.style.margin = '0';
  heading.textContent = notice.title;

  inner.append(closeBtn, heading);

  if (notice.body) {
    const body = doc.createElement('p');
    body.className = 'welcome-hero-sub';
    body.style.margin = '0';
    body.textContent = notice.body;
    inner.append(body);
  }

  let resolveClosed!: () => void;
  const closed = new Promise<void>((res) => { resolveClosed = res; });

  const dismiss = () => {
    doc.removeEventListener('keydown', onKey);
    closeOrgWelcomeCard(true);
    resolveClosed();
  };

  if (notice.ctaLabel && notice.ctaHref && safeHref(notice.ctaHref)) {
    const actions = doc.createElement('div');
    actions.className = 'welcome-hero-actions';
    const cta = doc.createElement('a');
    cta.className = 'btn btn-primary btn-sm';
    cta.href = notice.ctaHref;
    if (/^https?:\/\//i.test(notice.ctaHref)) {
      cta.target = '_blank';
      cta.rel = 'noopener noreferrer';
    }
    cta.textContent = notice.ctaLabel;
    cta.addEventListener('click', () => {
      if (!viewingAs()) markOrgWelcomeDismissed();
    });
    actions.append(cta);
    inner.append(actions);
  }

  closeBtn.addEventListener('click', dismiss);
  const onKey = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape') dismiss();
  };
  doc.addEventListener('keydown', onKey);

  section.append(inner);
  currentCard = {
    el: section,
    close: () => {
      doc.removeEventListener('keydown', onKey);
      resolveClosed();
    },
  };
  if (root) root.insertBefore(section, root.firstChild);
  return closed;
}

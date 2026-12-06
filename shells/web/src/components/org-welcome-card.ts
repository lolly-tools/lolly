// SPDX-License-Identifier: MPL-2.0
/**
 * Custom workspace welcome card rendered at the top of the gallery when an
 * administrator configures `firstExperience.welcome.mode === 'custom'`.
 * Plain text only (written via textContent) and safeHref-validated CTA link.
 */
import '../styles/parts/welcome-hero.css';
import { t } from '../i18n.ts';
import { prefersReducedMotion } from '../lib/a11y-prefs.ts';
import { closeButton } from '../lib/close-button.ts';
import { safeHref } from '../utils.ts';
import {
  isOrgWelcomeDismissed,
  markOrgWelcomeDismissed,
  onOrgFirstExperienceChange,
  orgWelcomeNotice,
  type OrgWelcomePolicy,
} from '../lib/org-first-experience.ts';
import { viewingAs } from '../org/view-as.ts';

const LEAVE_MAX_MS = 900;
const SWIPE_SHARE = 0.3;
const SWIPE_FLICK = 0.6;

let currentCard: {
  el: HTMLElement;
  close: (animate?: boolean) => void;
  update: (notice: OrgWelcomePolicy) => void;
} | null = null;

function leaveCard(el: HTMLElement, animate: boolean): void {
  if (!animate || !el.isConnected || prefersReducedMotion()) {
    el.remove();
    return;
  }
  el.style.setProperty('--wh-h', `${el.offsetHeight}px`);
  el.className = 'welcome-hero-leaving';
  const done = (): void => {
    clearTimeout(timer);
    el.remove();
  };
  const timer = setTimeout(done, LEAVE_MAX_MS);
  el.addEventListener('animationend', (ev) => {
    if (ev.target === el) done();
  });
}

function wireSwipe(card: HTMLElement, dismiss: () => void): void {
  let id: number | null = null;
  let x0 = 0;
  let y0 = 0;
  let t0 = 0;
  let dx = 0;
  let dragging = false;
  const reset = (): void => {
    id = null;
    dragging = false;
    dx = 0;
  };
  card.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || id !== null) return;
    id = e.pointerId;
    x0 = e.clientX;
    y0 = e.clientY;
    t0 = e.timeStamp;
    dx = 0;
    dragging = false;
  });
  card.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const mx = e.clientX - x0;
    const my = e.clientY - y0;
    if (!dragging) {
      if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) {
        reset();
        return;
      }
      if (Math.abs(mx) < 10) return;
      dragging = true;
      card.classList.remove('is-settling');
      card.setPointerCapture?.(e.pointerId);
    }
    dx = mx;
    card.style.translate = `${dx}px 0`;
    card.style.opacity = String(Math.max(0.2, 1 - Math.abs(dx) / Math.max(1, card.offsetWidth)));
  });
  const end = (e: PointerEvent): void => {
    if (e.pointerId !== id) return;
    const wasDragging = dragging;
    const speed = Math.abs(dx) / Math.max(1, e.timeStamp - t0);
    const out = wasDragging && e.type === 'pointerup'
      && (Math.abs(dx) > card.offsetWidth * SWIPE_SHARE || speed > SWIPE_FLICK);
    const sign = Math.sign(dx) || 1;
    reset();
    if (!wasDragging) return;
    const swallow = (c: Event): void => {
      c.stopPropagation();
      c.preventDefault();
    };
    card.addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => card.removeEventListener('click', swallow, { capture: true }), 0);
    card.classList.add('is-settling');
    if (out) {
      card.classList.add('is-flung');
      card.style.translate = `${sign * 110}% 0`;
      card.style.opacity = '0';
      dismiss();
    } else {
      card.style.translate = '';
      card.style.opacity = '';
    }
  };
  card.addEventListener('pointerup', end);
  card.addEventListener('pointercancel', end);
}

export function orgWelcomeCardOpen(): boolean {
  return !!currentCard;
}

export function adoptOrgWelcomeCard(root: HTMLElement | null): void {
  if (!currentCard || !root) return;
  if (currentCard.el.parentElement !== root) {
    root.insertBefore(currentCard.el, root.firstChild);
  }
}

export function closeOrgWelcomeCard(recordDismiss = false, animate = false): void {
  if (!currentCard) return;
  const active = currentCard;
  currentCard = null;
  if (recordDismiss && !viewingAs()) markOrgWelcomeDismissed();
  active.close(animate);
}

export function showOrgWelcomeCard(root: HTMLElement | null, notice: OrgWelcomePolicy): Promise<void> {
  if (notice.mode !== 'custom' || !notice.title) return Promise.resolve();
  if (currentCard) {
    currentCard.update(notice);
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

  let resolveClosed!: () => void;
  const closed = new Promise<void>((res) => { resolveClosed = res; });

  const dismiss = () => {
    closeOrgWelcomeCard(true, true);
  };

  const paintContent = (next: OrgWelcomePolicy): void => {
    inner.replaceChildren();
    section.setAttribute('aria-label', next.title ?? '');
    const closeBtn = closeButton({ label: t('Dismiss'), className: 'welcome-hero-close' }, doc);
    closeBtn.addEventListener('click', dismiss);

    const heading = doc.createElement('h2');
    heading.className = 'welcome-hero-title';
    heading.style.margin = '0';
    heading.textContent = next.title ?? '';

    inner.append(closeBtn, heading);

    if (next.body) {
      const body = doc.createElement('p');
      body.className = 'welcome-hero-sub';
      body.style.margin = '0';
      body.textContent = next.body;
      inner.append(body);
    }

    if (next.ctaLabel && next.ctaHref && safeHref(next.ctaHref)) {
      const actions = doc.createElement('div');
      actions.className = 'welcome-hero-actions';
      const cta = doc.createElement('a');
      cta.className = 'btn btn-primary btn-sm';
      cta.href = next.ctaHref;
      if (/^https?:\/\//i.test(next.ctaHref)) {
        cta.target = '_blank';
        cta.rel = 'noopener noreferrer';
      }
      cta.textContent = next.ctaLabel;
      cta.addEventListener('click', () => {
        if (!viewingAs()) markOrgWelcomeDismissed();
      });
      actions.append(cta);
      inner.append(actions);
    }
  };

  paintContent(notice);
  wireSwipe(inner, dismiss);

  const onKey = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape') dismiss();
  };
  doc.addEventListener('keydown', onKey);

  const offOrg = onOrgFirstExperienceChange(() => {
    const latest = orgWelcomeNotice();
    if (latest.mode !== 'custom' || !latest.title || (!viewingAs() && isOrgWelcomeDismissed())) {
      closeOrgWelcomeCard(false, false);
      return;
    }
    paintContent(latest);
  });

  section.append(inner);
  currentCard = {
    el: section,
    close: (animate = false) => {
      offOrg();
      doc.removeEventListener('keydown', onKey);
      leaveCard(section, animate);
      resolveClosed();
    },
    update: paintContent,
  };
  if (root) root.insertBefore(section, root.firstChild);
  return closed;
}

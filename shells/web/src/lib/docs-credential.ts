// SPDX-License-Identifier: MPL-2.0
/**
 * The credential mark on a docs picture, for the in-app reader (views/docs.ts).
 *
 * The card opens on hover and on keyboard focus with no script at all
 * (styles/parts/docs-credential.css). This adds what CSS cannot: a tap that pins the
 * card open, a second tap or Escape that closes the card, a click elsewhere that
 * closes every card, aria-expanded kept in step with what shows, and a card that
 * stays inside the window. /info runs the same behaviour from the page script in
 * docs/build.ts; the two follow the same attributes (data-open, data-shut,
 * data-below, --cred-shift), so one stylesheet serves both.
 */

export interface DocsCredentialOptions {
  /** The bottom edge of whatever is fixed over the top of the page, in viewport px. */
  topInset?: () => number;
  /** Resolves only when the text is on the clipboard; rejects otherwise. */
  writeText?: (text: string) => Promise<void>;
}

interface Mark { el: HTMLElement; btn: HTMLElement; line: HTMLElement; hover: boolean; focus: boolean }

const EDGE = 8;

/** Bind every credential mark under `root`. The returned function releases them. */
export function enhanceDocsCredentials(root: HTMLElement, opts: DocsCredentialOptions = {}): () => void {
  const marks: Mark[] = [];
  for (const el of Array.from(root.querySelectorAll<HTMLElement>('.shot-cred'))) {
    const btn = el.querySelector<HTMLElement>('.shot-cred-btn');
    const line = el.querySelector<HTMLElement>('.shot-cred-line');
    if (btn && line) marks.push({ el, btn, line, hover: false, focus: false });
  }
  if (!marks.length) return () => {};
  const off = new AbortController();
  const on = { signal: off.signal };

  const shown = (m: Mark): boolean => m.el.hasAttribute('data-open') || (!m.el.hasAttribute('data-shut') && (m.hover || m.focus));
  const sync = (): void => { for (const m of marks) m.btn.setAttribute('aria-expanded', shown(m) ? 'true' : 'false'); };
  const close = (m: Mark): void => m.el.removeAttribute('data-open');

  // The card opens above the glyph and grows toward the start of the line. Open it
  // below when the app's top row would cover the card and there is room, and slide
  // the card back by whatever reaches past either window edge.
  const clamp = (m: Mark): void => {
    m.el.removeAttribute('data-below');
    m.line.style.setProperty('--cred-shift', '0px');
    const r = m.line.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const top = (opts.topInset?.() ?? 0) + EDGE;
    if (r.top < top && m.el.getBoundingClientRect().bottom + r.height + EDGE * 2 < window.innerHeight) m.el.setAttribute('data-below', '');
    const shift = r.left < EDGE ? EDGE - r.left : r.right > width - EDGE ? width - EDGE - r.right : 0;
    if (shift) m.line.style.setProperty('--cred-shift', `${Math.round(shift)}px`);
  };

  // Reaching one mark closes every other, so one card shows at a time.
  const arrive = (m: Mark): void => {
    for (const o of marks) {
      if (o === m) continue;
      close(o);
      if (o.hover || o.focus) o.el.setAttribute('data-shut', '');
    }
    clamp(m);
    sync();
  };

  for (const m of marks) {
    m.el.addEventListener('mouseenter', () => { m.hover = true; m.el.removeAttribute('data-shut'); arrive(m); }, on);
    m.el.addEventListener('mouseleave', () => { m.hover = false; if (!m.focus) m.el.removeAttribute('data-shut'); sync(); }, on);
    // Focus arriving from outside is a new visit and opens the card. A move inside
    // the mark (Escape returning focus to the glyph) keeps a shut card shut.
    m.el.addEventListener('focusin', (e) => {
      if (!m.el.contains(e.relatedTarget as Node | null)) { m.focus = true; m.el.removeAttribute('data-shut'); }
      arrive(m);
    }, on);
    m.el.addEventListener('focusout', (e) => {
      const next = e.relatedTarget as Node | null;
      if (m.el.contains(next)) return;
      m.focus = false;
      if (!m.hover) m.el.removeAttribute('data-shut');
      if (next) close(m);
      sync();
    }, on);
    m.btn.addEventListener('click', (e) => {
      e.preventDefault();
      const open = !m.el.hasAttribute('data-open');
      for (const o of marks) if (o !== m) close(o);
      if (open) { m.el.removeAttribute('data-shut'); clamp(m); m.el.setAttribute('data-open', ''); }
      else { close(m); m.el.setAttribute('data-shut', ''); }
      sync();
    }, on);
    const copy = m.el.querySelector<HTMLButtonElement>('.shot-cred-copy');
    if (copy) copy.addEventListener('click', () => { void copySource(copy, opts.writeText); }, on);
  }

  let queued = false;
  const reclamp = (): void => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; for (const m of marks) if (shown(m)) clamp(m); });
  };
  window.addEventListener('resize', reclamp, on);
  window.addEventListener('scroll', reclamp, { passive: true, signal: off.signal });

  // Escape closes the card the reader is on. Focus returns to the glyph only when it
  // was inside that mark already.
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const active = document.activeElement;
    const mine = marks.find((m) => m.el.contains(active));
    const open = mine ?? marks.find(shown);
    if (!open || !shown(open)) return;
    close(open);
    open.el.setAttribute('data-shut', '');
    if (mine) mine.btn.focus();
    sync();
  }, on);
  document.addEventListener('click', (e) => {
    if ((e.target as Element | null)?.closest?.('.shot-cred')) return;
    for (const m of marks) close(m);
    sync();
  }, on);

  return () => off.abort();
}

/** Copy the signed source a mark points at, and say whether the copy happened. */
async function copySource(btn: HTMLButtonElement, writeText: DocsCredentialOptions['writeText']): Promise<void> {
  const label = btn.querySelector<HTMLElement>('.shot-cred-copy-label') ?? btn;
  const rest = label.textContent ?? '';
  const say = (text: string): void => {
    label.textContent = text;
    window.setTimeout(() => { label.textContent = rest; }, 1800);
  };
  try {
    const src = btn.dataset.copySrc;
    if (!src || !writeText) throw new Error('no source or no clipboard');
    const res = await fetch(src);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    await writeText(await res.text());
    say(btn.dataset.copied ?? 'Copied');
  } catch {
    say(btn.dataset.copyFailed ?? 'Copy failed');
  }
}

// SPDX-License-Identifier: MPL-2.0
/**
 * The Ask Lolly conversation: transcript, the matching-model offer, the agent
 * setup button and the composer. One panel for both places Ask appears, the
 * routed view (views/ask.ts) and the dockable reader window
 * (components/docs-window.ts), so an answer reads the same in each.
 *
 * Questions lead with the cited guide. Lookups lead with matching assets or
 * places, and requests to make something lead with tools. The
 * transcript is session memory (lib/ask/session.ts), shared by every mount.
 *
 * With a piece open, a plain instruction ("make the heading green") changes that piece
 * instead: one line and Undo, from lib/chat-edits. Questions never do.
 */
import '../styles/parts/ask.css';
import '../styles/parts/response-card.css';
import '../styles/parts/docs.css';
import '../styles/parts/docs-components.css';
import '../styles/parts/docs-credential-app.css';
import { enhanceDocsCredentials } from '../lib/docs-credential.ts';
import { escape as esc, safeHref } from '../utils.ts';
import { icon } from '../lib/icons.ts';
import { t, tRaw, docsAppHref } from '../i18n.ts';
import { LOLLY_MARK_SVG } from '../lib/lolly-mark.ts';
import { GROUP_LABELS, type SearchGroupId } from '../lib/search/registry.ts';
import { docsIconName } from '../lib/search/providers/docs.ts';
import { docsAppHrefFor } from '../lib/search/docs-index.ts';
import { askContext, askSession, pushTurn, setAskContext, type AskTurn } from '../lib/ask/session.ts';
import { refineDocsQuery } from '../lib/ask/follow-up.ts';
import { tokenize } from '../lib/search/match.ts';
import { chatEditSource } from '../lib/chat-edits/surface.ts';
import type { EditTurn } from '../lib/chat-edits/turn.ts';
import type { EditContinuation } from '../lib/chat-edits/run.ts';
import { answerQuestion, type AskAnswer } from '../lib/ask/answer.ts';
import { renderResponseCard } from './response-card.ts';
import { enhanceDocsLightbox, lightboxIcons } from '../lib/docs-lightbox.ts';
import { registerOverlay } from '../lib/overlay-back.ts';
import { orgAccountAgentInvitesEnabled } from '../org/document-agent-config.ts';

/** A question long enough to be worth answering (mirrors MIN_QUERY_LENGTH). */
const MIN_LEN = 2;

/** Session memory for the M1 consent chip - a dismissal holds until reload,
 *  like the transcript itself. */
let embedConsentDismissed = false;

/** The answer HTML for one turn - reused for the live "thinking" placeholder. */
function answerCardHtml(answer: AskAnswer): string {
  const parts: string[] = [];

  if (answer.primary) {
    const { html, citation, href, fromSnippet, fromPage } = answer.primary;
    const cite = citation.heading
      ? `${esc(citation.pageTitle)} › ${esc(citation.heading)}`
      : esc(citation.pageTitle);
    const openDocs = safeHref(href)
      // nosemgrep: lolly-href-escape-is-not-scheme-validation - safeHref()-gated above; an unsafe doc href drops the link and keeps the bare citation
      ? ` · <a href="${esc(href)}" class="ask-cite-link">${t('Open in docs')}</a>`
      : '';
    parts.push(`<div class="ask-answer-body${fromSnippet ? ' is-snippet' : ''}">
        <div class="ask-section" data-section><div class="ask-section-content${fromPage ? ' docs-content' : ''}">${html}</div></div>
        <button type="button" class="ask-more" data-more hidden>${t('Show more')}</button>
        <p class="ask-cite">${cite}${openDocs}</p>
      </div>`);
  }

  // The page the answer already came from - related sections ON that page don't
  // need the page-title subtitle (it just repeats), and its bare page-intro row
  // is redundant with the "Open in docs" link above. The page name is kept only
  // where a related section lives on a DIFFERENT page, where it is real context.
  const primaryPage = answer.primary?.citation.page ?? null;
  const relatedRecs = answer.related.filter((rec) => !(rec.p === primaryPage && rec.h === ''));
  if (relatedRecs.length) {
    const rows = relatedRecs.map((rec) => {
      const label = rec.h || rec.t;
      const samePage = rec.p === primaryPage;
      const sub = rec.h && !samePage ? ` <span class="ask-related-sub">${esc(rec.t)}</span>` : '';
      // Route to the in-app reader (#/docs/<slug>?h=<anchor>) - same-app hash nav,
      // not the /info share page; the anchor rides ?h= (a second '#' can't).
      const href = docsAppHrefFor(rec);
      // nosemgrep: lolly-href-escape-is-not-scheme-validation - fixed-prefix in-app route ('#/docs/…'); esc() here only neutralises attribute quotes
      return `<li><a href="${esc(href)}" class="ask-related-link"><span class="ask-related-icon" aria-hidden="true">${icon(docsIconName(rec.i))}</span><span>${esc(label)}${sub}</span></a></li>`;
    }).join('');
    parts.push(`<div class="ask-related"><p class="ask-group-label">${t('More in the docs')}</p><ul>${rows}</ul></div>`);
  }

  const leading: string[] = [];
  for (const group of answer.toolHits) {
    const label = t(GROUP_LABELS[group.group as SearchGroupId]);
    const rows = group.hits.filter((hit) => safeHref(hit.href)).map((hit) => {
      const visual = hit.preview
        ? `<img class="ask-asset-thumb${hit.preview.onDark ? ' on-dark' : ''}" loading="lazy" decoding="async" src="${esc(hit.preview.src)}" alt="">`
        : hit.icon;
      const sub = hit.subtitle ? `<span class="ask-hit-sub">${esc(hit.subtitle)}</span>` : '';
      // nosemgrep: lolly-href-escape-is-not-scheme-validation - safeHref()-gated by the .filter() above; an unsafe hit href is dropped, never painted
      return `<a href="${esc(hit.href)}" class="ask-hit" data-sfx="navigate">
          <span class="ask-hit-icon" aria-hidden="true">${visual}</span>
          <span class="ask-hit-text"><span class="ask-hit-title">${esc(hit.title)}</span>${sub}</span>
        </a>`;
    }).join('');
    if (!rows) continue;
    const section = `<div class="ask-hits"><p class="ask-group-label">${esc(label)}</p><div class="ask-hit-list">${rows}</div></div>`;
    if (answer.intent === 'find' && group.group === 'catalog') leading.unshift(section);
    else if ((answer.intent === 'find' && group.group !== 'docs')
      || (answer.intent === 'make' && (group.group === 'tools' || group.group === 'utilities'))) leading.push(section);
    else parts.push(section);
  }
  parts.unshift(...leading);

  if (!parts.length) {
    parts.push(`<p class="ask-empty">${t('I could not find anything for that. Try rephrasing, or browse the documentation.')}
      <a href="${docsAppHref('index')}" class="ask-cite-link">${t('Open the docs')}</a></p>`);
  }

  return `<div class="ask-answer" role="group">${parts.join('')}</div>`;
}

/** One transcript turn → HTML (a question bubble or an answer card). */
function turnHtml(turn: AskTurn): string {
  if (turn.role === 'user') {
    return `<div class="ask-turn ask-turn-user"><p class="ask-q">${esc(turn.q)}</p></div>`;
  }
  if (turn.role === 'edit') {
    const refined = turn.edit.refined
      ? `<p class="ask-refined"><span>${t('Refining previous turn')}</span> · <button type="button" class="btn btn-link" data-ask-fresh>${t('Ask fresh')}</button></p>`
      : '';
    if (turn.edit.card) return `<div class="ask-turn ask-turn-answer" data-edit-card>${refined}</div>`;
    const buttons = turn.edit.live() ? turn.edit.buttons : [];
    return `<div class="ask-turn ask-turn-answer">${refined}<div class="ask-edit" role="group"><p class="ask-edit-text">${esc(turn.edit.text)}</p>${
      buttons.map((b, i) => `<button type="button" class="btn btn-link" data-edit-press="${i}">${esc(b.label)}</button>`).join('')}</div></div>`;
  }
  const refined = turn.answer.refinedFrom
    ? `<p class="ask-refined"><span>${t('Refining previous turn')}</span> · <button type="button" class="btn btn-link" data-ask-fresh>${t('Ask fresh')}</button></p>`
    : '';
  return `<div class="ask-turn ask-turn-answer">${refined}${answerCardHtml(turn.answer)}</div>`;
}

export interface AskPanel {
  /** Ask a question as if it had been typed and sent. */
  ask(q: string): void;
  focus(): void;
  destroy(): void;
}

export interface AskPanelOptions {
  /** A question to ask once on mount, unless the transcript already holds that question. */
  seed?: string;
  /** Arm the retrieval timing logs (plans/103 section 5) for this mount only. */
  bench?: boolean;
}

/** The seams a test replaces. */
export const askPanelSeams = {
  answer: (q: string, opts?: { refinedFrom?: string; rawQuery?: string }): Promise<AskAnswer> => answerQuestion(q, opts),
  /** A change to the open piece, when the words are an instruction for one. */
  edit: async (q: string, context?: EditContinuation | null): Promise<EditTurn | null> => (await import('../lib/chat-edits/turn.ts')).editTurn(q, context),
  /** A connected instance that offers account invitations: the person's agent, with their permissions. */
  accountInvites: (): boolean => orgAccountAgentInvitesEnabled(),
  inviteAccountAgent: async (): Promise<void> => {
    const dialog = await import('../org/document-agents.ts');
    await dialog.openAgentInvites(null, () => true);
  },
  /** Anywhere else: paste-ready setup for the public server and the design system's AGENTS.md. */
  openConnectAgent: async (host: unknown): Promise<void> => {
    const sheet = await import('../lib/design-system/connect-agent-sheet.ts');
    await sheet.openConnectAgentSheet(host as Parameters<typeof sheet.openConnectAgentSheet>[0]);
  },
};

/**
 * Mount the conversation into `root`, which becomes a flex column: the transcript
 * takes the room and the composer stays at the foot. `host` goes to the search
 * providers and to the agent setup sheet.
 */
export async function mountAskPanel(root: HTMLElement, host: unknown, opts: AskPanelOptions = {}): Promise<AskPanel> {
  // The spotlight registers its providers lazily on its first query, which may not
  // have happened yet. registerProvider is id-idempotent, so a second call is safe.
  try {
    const { registerDefaultProviders } = await import('../lib/search/providers/index.ts');
    registerDefaultProviders(host);
  } catch { /* provider chunk failed: no tool hits, docs answers still work */ }

  root.classList.add('ask-panel');
  root.insertAdjacentHTML('beforeend', `
      <div class="ask-transcript" data-transcript aria-live="polite"></div>
      <div class="ask-agent"><button type="button" class="btn btn-link ask-agent-open" data-agent-open>${icon('aiSpark', { size: 16 })}<span>${t('Invite agent')}</span></button></div>
      <form class="ask-composer" data-composer>
        <textarea rows="2" class="field-input ask-input" data-input autocomplete="off"
          aria-label="${esc(t('Your question'))}"
          placeholder="${esc(t('How do I export a transparent PNG?'))}"></textarea>
        <button type="submit" class="ask-send" data-send>
          <span class="ask-send-mark" aria-hidden="true">${LOLLY_MARK_SVG}</span>
          <span class="ask-send-label">${t('Ask')}</span>
        </button>
      </form>`);
  const transcriptEl = root.querySelector<HTMLElement>('[data-transcript]')!;
  const inputEl = root.querySelector<HTMLTextAreaElement>('[data-input]')!;
  const formEl = root.querySelector<HTMLFormElement>('[data-composer]')!;
  const owned = [transcriptEl, root.querySelector<HTMLElement>('.ask-agent')!, formEl];

  // On an instance that offers account invitations the button invites the person's
  // own agent, with their permissions across the instance. Anywhere else it opens the
  // sheet the Brand Studio opens: setup for the common MCP clients and AGENTS.md.
  // Decided on the press, since signing in or out changes the answer.
  root.querySelector('[data-agent-open]')!.addEventListener('click', () => {
    const opening = askPanelSeams.accountInvites() ? askPanelSeams.inviteAccountAgent() : askPanelSeams.openConnectAgent(host);
    void opening.catch(() => { /* each surface reports its own failures */ });
  });

  const benchOn = !!opts.bench;
  if (benchOn) (globalThis as Record<string, unknown>).__lollyAskBench = true;

  // ── M1 consent chip - "better matching" is a ~23 MB opt-in, never implicit ──
  // Offered under the transcript once at least one answer exists, when the
  // model host serves the embed model and it is not on-device yet. All three facts
  // are probed lazily so Tier 0 pays nothing.
  const consentEl = document.createElement('div');
  consentEl.className = 'ask-consent';
  consentEl.hidden = true;
  transcriptEl.insertAdjacentElement('afterend', consentEl);
  let consentBusy = false;
  /** Unsubscribes this view from the download job's progress fan-out. */
  let detachDownload: (() => void) | null = null;
  const offerConsent = async (): Promise<void> => {
    if (embedConsentDismissed || consentBusy || !askSession().length) return;
    try {
      const { cachedEmbedModel } = await import('../lib/ask/embed.ts');
      const { downloadEmbedModel, embedDownloadActive } = await import('../lib/ask/embed-download.ts');
      const { embedModelOffer } = await import('../lib/ask/embed-offer.ts');
      const { fmtBytes } = await import('../lib/format.ts');
      // Allowed, served by the model host and not here yet: the same facts the
      // Profile row reads, with or without a precache.json.
      const offer = await embedModelOffer();
      if (!root.isConnected || !offer || (await cachedEmbedModel())) return;
      const precache = offer.manifest;
      if (consentEl.dataset.wired) { consentEl.hidden = false; return; }
      consentEl.dataset.wired = '1';
      // The size Profile's Ask matching model row states (model plus runtime), or
      // none when it is unknown.
      const chipText = offer.bytes
        ? tRaw('Better matching: a small model ({size}) helps match your question to the right guide. It stays on this device.', { size: fmtBytes(offer.bytes) })
        : t('Better matching: a small model helps match your question to the right guide. It stays on this device.');
      consentEl.innerHTML = `
        <span class="ask-consent-text">${esc(chipText)}</span>
        <button type="button" class="btn ask-consent-get" data-consent-get>${t('Download')}</button>
        <button type="button" class="btn btn-link ask-consent-no" data-consent-no>${t('Not now')}</button>`;
      consentEl.hidden = false;
      consentEl.querySelector('[data-consent-no]')?.addEventListener('click', () => {
        embedConsentDismissed = true;
        consentEl.hidden = true;
      });
      // The chip is now a MIRROR, not the owner: lib/ask/embed-download.ts runs
      // the ~23 MB fetch as a WP-F job, so it keeps going (and stays visible in
      // the global toast, with a working ✕) after this view is torn down. Every
      // callback here checks isConnected, because by then it may be writing into
      // a detached node.
      const mirror = (text: HTMLElement): (() => void) => {
        const { detach } = downloadEmbedModel(precache, {
          onProgress: (loaded, total) => {
            if (!root.isConnected) return;
            const pct = total ? Math.round((loaded / total) * 100) : 0;
            text.textContent = tRaw('Downloading the matching model, {n}%', { n: pct });
          },
          onDone: () => {
            consentBusy = false;
            if (!root.isConnected) return;
            text.textContent = t('Ready. Your next question uses it.');
            setTimeout(() => { consentEl.hidden = true; }, 4000);
          },
          onError: () => {
            consentBusy = false;
            if (!root.isConnected) return;
            text.textContent = t('The download did not finish. Answers keep working without it.');
            setTimeout(() => { consentEl.hidden = true; }, 4000);
          },
        });
        return detach;
      };
      /** Put the chip in its downloading state and attach it to the job. */
      const showDownloading = (): void => {
        consentBusy = true;
        const text = consentEl.querySelector<HTMLElement>('.ask-consent-text')!;
        for (const b of consentEl.querySelectorAll('button')) (b as HTMLButtonElement).hidden = true;
        detachDownload?.();
        detachDownload = mirror(text);
      };
      consentEl.querySelector('[data-consent-get]')?.addEventListener('click', () => {
        if (consentBusy) return;
        showDownloading();
      });
      // Coming back to #/ask mid-download: the model is still uncached, so the
      // chip re-offers itself. Attach to the running job instead of starting a
      // second download of the same bytes.
      if (embedDownloadActive()) showDownloading();
    } catch { /* the chip is an enhancement - its absence is never an error */ }
  };

  // Cap long sections and reveal the "Show more" control only where it overflows.
  const wireExpanders = (): void => {
    for (const body of transcriptEl.querySelectorAll<HTMLElement>('.ask-answer-body')) {
      const section = body.querySelector<HTMLElement>('[data-section]');
      const more = body.querySelector<HTMLButtonElement>('[data-more]');
      if (!section || !more) continue;
      more.hidden = section.classList.contains('is-open') || section.scrollHeight <= section.clientHeight + 4;
    }
  };

  // Images decode after the first paint; resizing the reader also changes wrapping.
  const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(wireExpanders);
  let disposeMarks: (() => void) | undefined;
  let disposePictures: (() => void) | undefined;
  transcriptEl.addEventListener('load', wireExpanders, true);
  transcriptEl.addEventListener('error', wireExpanders, true);

  const render = (pending?: string): void => {
    disposePictures?.();
    disposeMarks?.();
    resize?.disconnect();
    const turns = askSession().map(turnHtml).join('');
    const thinking = pending !== undefined
      ? `<div class="ask-turn ask-turn-user"><p class="ask-q">${esc(pending)}</p></div>
         <div class="ask-turn ask-turn-answer"><div class="ask-answer ask-thinking">${t('Looking through the docs…')}</div></div>`
      : '';
    transcriptEl.innerHTML = turns + thinking;
    const allTurns = askSession();
    const domTurns = transcriptEl.querySelectorAll<HTMLElement>('.ask-turn');
    for (let i = 0; i < allTurns.length; i++) {
      const turn = allTurns[i];
      const slot = domTurns[i];
      if (turn?.role !== 'edit' || !turn.edit.card || !slot) continue;
      const runPress = (press?: () => Promise<EditTurn>): void => {
        if (!press || busy) return;
        busy = true;
        void press().then((next) => {
          turn.edit = next;
          setAskContext(next.context ? { kind: 'edit', ...next.context } : null);
          if (next.prefill) inputEl.value = next.prefill;
        }).finally(() => {
          busy = false;
          if (root.isConnected) { render(); inputEl.focus({ preventScroll: true }); }
        });
      };
      slot.append(renderResponseCard(turn.edit.card, {
        live: turn.edit.live(),
        onAction: (id) => runPress(turn.edit.pressById?.[id]),
        onChoice: (id) => runPress(turn.edit.pressById?.[id]),
      }));
    }
    disposeMarks = enhanceDocsCredentials(transcriptEl, { writeText: text => navigator.clipboard.writeText(text) });
    disposePictures = enhanceDocsLightbox(transcriptEl, {
      includePictureLists: true,
      labels: {
        enlarge: (alt) => alt ? tRaw('Enlarge: {alt}', { alt }) : tRaw('Enlarge picture'),
        viewer: tRaw('Picture viewer'), close: tRaw('Close'),
        zoomIn: tRaw('Zoom in'), zoomOut: tRaw('Zoom out'), fit: tRaw('Fit to screen'),
        previous: tRaw('Previous picture'), next: tRaw('Next picture'),
        position: (n, total) => tRaw('{n} of {total}', { n, total }),
      },
      icons: lightboxIcons((name) => icon(name)),
      back: (dismiss) => {
        const entry = registerOverlay({
          nav: () => { entry.disown(); dismiss(); },
          pop: () => { entry.disown(); dismiss(); },
        });
        return () => entry.release();
      },
    });
    for (const content of transcriptEl.querySelectorAll('.ask-section-content')) resize?.observe(content);
    wireExpanders();
    const latest = [...transcriptEl.querySelectorAll('.ask-turn-user')].at(-1);
    if (latest) {
      const inset = parseFloat(window.getComputedStyle(transcriptEl).paddingTop) || 0;
      transcriptEl.scrollTop += latest.getBoundingClientRect().top - transcriptEl.getBoundingClientRect().top - inset;
    }
  };
  render();

  let busy = false;
  const ask = async (raw: string, opts?: { fresh?: boolean }): Promise<void> => {
    const q = raw.trim();
    if (busy || q.length < MIN_LEN) return;
    busy = true;
    try {
      const ctx = opts?.fresh ? null : askContext();
      setAskContext(null);
      const editCtx = ctx?.kind === 'edit' ? ctx : null;
      const edit = !opts?.fresh && chatEditSource() ? await askPanelSeams.edit(q, editCtx).catch(() => null) : null;
      if (edit && !edit.docs) {
        pushTurn({ role: 'user', q });
        pushTurn({ role: 'edit', edit });
        if (edit.context) setAskContext({ kind: 'edit', ...edit.context });
        if (edit.prefill && root.isConnected) inputEl.value = edit.prefill;
        return;
      }
      if (!root.isConnected) return;
      render(q); // question + a "thinking" placeholder
      const follow = !opts?.fresh && ctx?.kind === 'docs' ? refineDocsQuery(q, ctx) : null;
      const answer = await askPanelSeams.answer(
        follow ? follow.query : q,
        follow ? { refinedFrom: follow.refinedFrom, rawQuery: q } : undefined,
      );
      if (!root.isConnected) return;
      pushTurn({ role: 'user', q });
      if (edit) pushTurn({ role: 'edit', edit });
      pushTurn({ role: 'answer', answer });
      if (answer.primary || answer.toolHits.length) {
        const nextQuery = follow ? follow.query : q;
        setAskContext({ kind: 'docs', q: nextQuery, tokens: tokenize(nextQuery) });
      }
    } finally {
      busy = false;
      if (root.isConnected) { render(); void offerConsent(); }
    }
  };
  if (askSession().length) void offerConsent();

  inputEl.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    formEl.requestSubmit();
  });
  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = inputEl.value;
    if (busy || q.trim().length < MIN_LEN) return;
    inputEl.value = '';
    void ask(q);
  });

  // Undo, Apply or an answer: the line it stands beside says what happened, and typing goes on.
  transcriptEl.addEventListener('click', (e) => {
    const fresh = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-ask-fresh]');
    if (fresh) {
      if (busy) return;
      const at = [...transcriptEl.querySelectorAll('.ask-turn')].indexOf(fresh.closest('.ask-turn')!);
      const selected = askSession()[at];
      setAskContext(null);
      if (selected?.role === 'answer' && selected.answer.rawQuery) void ask(selected.answer.rawQuery, { fresh: true });
      else { fresh.closest('.ask-refined')?.remove(); inputEl.focus(); }
      return;
    }
    const button = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-edit-press]');
    const at = button ? [...transcriptEl.querySelectorAll('.ask-turn')].indexOf(button.closest('.ask-turn')!) : -1;
    const turn = askSession()[at];
    if (busy || turn?.role !== 'edit' || turn.edit.card) return;
    busy = true;
    void turn.edit.buttons[Number(button!.dataset.editPress)]!.press().then((next) => {
      turn.edit = next;
      setAskContext(next.context ? { kind: 'edit', ...next.context } : null);
      if (next.prefill) inputEl.value = next.prefill;
    }).finally(() => {
      busy = false;
      if (root.isConnected) { render(); inputEl.focus({ preventScroll: true }); }
    });
  });

  // "Show more" toggles a section open (event delegation - the transcript is
  // re-rendered wholesale, so per-button listeners would leak).
  transcriptEl.addEventListener('click', (e) => {
    const more = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-more]');
    if (!more) return;
    const body = more.closest('.ask-answer-body');
    body?.querySelector('[data-section]')?.classList.add('is-open');
    more.hidden = true;
  });

  // The seed is asked once. One already in the transcript (a Back into the view,
  // the window opened again on the same question) never asks twice.
  const seed = opts.seed?.trim() ?? '';
  const alreadyAsked = askSession().some((turn) => turn.role === 'user' && turn.q === seed);
  if (seed.length >= MIN_LEN && !alreadyAsked) void ask(seed);

  return {
    ask: (q) => { void ask(q); },
    focus: () => inputEl.focus(),
    destroy: () => {
      busy = false;
      disposePictures?.();
      disposeMarks?.();
      resize?.disconnect();
      transcriptEl.removeEventListener('load', wireExpanders, true);
      transcriptEl.removeEventListener('error', wireExpanders, true);
      // Detach the chip's mirror only. The download job carries on, and the toast
      // still shows the download.
      detachDownload?.();
      detachDownload = null;
      if (benchOn) delete (globalThis as Record<string, unknown>).__lollyAskBench;
      for (const node of [...owned, consentEl]) node.remove();
      root.classList.remove('ask-panel');
    },
  };
}

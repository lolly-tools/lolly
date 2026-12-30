// SPDX-License-Identifier: MPL-2.0
/**
 * The Ask Lolly conversation: transcript, the matching-model offer, the agent
 * setup button and the composer. One panel for both places Ask appears, the
 * routed view (views/ask.ts) and the dockable reader window
 * (components/docs-window.ts), so an answer reads the same in each.
 *
 * Each answer is a card from the guide (components/ask-answer.ts). Lookups lead with
 * matching assets or places, and requests to make something lead with tools. The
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
import { enhanceDocsReading } from '../lib/docs-enhance.ts';
import { docsCopyLabels } from '../lib/docs-clipboard.ts';
import { enhanceDocsPictures } from '../lib/docs-pictures.ts';
import { escape as esc } from '../utils.ts';
import { icon } from '../lib/icons.ts';
import { t, tRaw } from '../i18n.ts';
import { LOLLY_MARK_SVG } from '../lib/lolly-mark.ts';
import { answerHtml } from './ask-answer.ts';
import { askContext, askSession, pushTurn, setAskContext, type AskTurn } from '../lib/ask/session.ts';
import { refineDocsQuery } from '../lib/ask/follow-up.ts';
import { tokenize } from '../lib/search/match.ts';
import { chatEditSource } from '../lib/chat-edits/surface.ts';
import type { EditTurn } from '../lib/chat-edits/turn.ts';
import type { EditContinuation } from '../lib/chat-edits/run.ts';
import { answerQuestion, type AskAnswer } from '../lib/ask/answer.ts';
import { renderResponseCard } from './response-card.ts';
import { orgAccountAgentInvitesEnabled } from '../org/document-agent-config.ts';

/** A question long enough to be worth answering (mirrors MIN_QUERY_LENGTH). */
const MIN_LEN = 2;

/** Answers whose Show more is open, kept while the transcript is drawn again. */
const opened = new WeakSet<AskAnswer>();

/** The model offer is made once on a device. Settings lists the model after that. */
const OFFER_KEY = 'lolly-ask-model-offered';
const offerMade = (): boolean => { try { return localStorage.getItem(OFFER_KEY) === '1'; } catch { return false; } };
const rememberOffer = (): void => { try { localStorage.setItem(OFFER_KEY, '1'); } catch { /* storage is off: the offer may come back */ } };

/** One transcript turn → HTML (a question bubble or an answer card). */
function turnHtml(turn: AskTurn, index: number): string {
  if (turn.role === 'user') {
    return `<div class="ask-turn ask-turn-user"><p class="ask-q" dir="auto">${esc(turn.q)}</p></div>`;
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
  return `<div class="ask-turn ask-turn-answer">${refined}${answerHtml(turn.answer, `ask-rest-${index}`, opened.has(turn.answer))}</div>`;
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
  /** Where Invite agent goes: a header's row of buttons, and that row's button class.
   *  Without one the button stands above the composer. */
  agent?: { slot: HTMLElement; className: string };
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
      <div class="ask-agent"><button type="button" data-agent-open title="${esc(t('Invite agent'))}" aria-label="${esc(t('Invite agent'))}">${icon('aiSpark', { size: 16 })}<span>${t('Invite agent')}</span></button></div>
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
  const agentRow = root.querySelector<HTMLElement>('.ask-agent')!;
  const agentBtn = agentRow.querySelector<HTMLButtonElement>('[data-agent-open]')!;
  agentBtn.className = `${opts.agent?.className ?? 'btn btn-link'} ask-agent-open`;
  if (opts.agent) { opts.agent.slot.prepend(agentBtn); agentRow.remove(); }
  const owned = [transcriptEl, agentRow, agentBtn, formEl];

  // On an instance that offers account invitations the button invites the person's
  // own agent, with their permissions across the instance. Anywhere else it opens the
  // sheet the Brand Studio opens: setup for the common MCP clients and AGENTS.md.
  // Decided on the press, since signing in or out changes the answer.
  agentBtn.addEventListener('click', () => {
    const opening = askPanelSeams.accountInvites() ? askPanelSeams.inviteAccountAgent() : askPanelSeams.openConnectAgent(host);
    void opening.catch(() => { /* each surface reports its own failures */ });
  });

  const benchOn = !!opts.bench;
  if (benchOn) (globalThis as Record<string, unknown>).__lollyAskBench = true;

  // ── The model offer - "better matching" is a ~23 MB opt-in, never implicit ──
  // One line under the first answer, once on a device, when the model host serves the
  // embed model and it is not here yet. All three facts are probed lazily, so a person
  // who never asks pays nothing.
  const consentEl = document.createElement('div');
  consentEl.className = 'ask-consent';
  consentEl.hidden = true;
  let consentBusy = false;
  /** Unsubscribes this view from the download job's progress fan-out. */
  let detachDownload: (() => void) | null = null;
  const offerConsent = async (): Promise<void> => {
    if (consentBusy || !askSession().length) return;
    try {
      const { downloadEmbedModel, embedDownloadActive } = await import('../lib/ask/embed-download.ts');
      // A download that is already running keeps its line, whatever was offered before.
      if (offerMade() && !embedDownloadActive()) return;
      const { cachedEmbedModel } = await import('../lib/ask/embed.ts');
      const { embedModelOffer } = await import('../lib/ask/embed-offer.ts');
      const { fmtBytes } = await import('../lib/format.ts');
      // Allowed, served by the model host and not here yet: the same facts the
      // Profile row reads, with or without a precache.json.
      const offer = await embedModelOffer();
      if (!root.isConnected || !offer || (await cachedEmbedModel())) return;
      const precache = offer.manifest;
      rememberOffer();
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
      transcriptEl.append(consentEl);
      consentEl.querySelector('[data-consent-no]')?.addEventListener('click', () => { consentEl.hidden = true; });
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

  let disposeAnswers: (() => void) | undefined;

  const render = (pending?: string): void => {
    disposeAnswers?.();
    const turns = askSession().map(turnHtml).join('');
    const thinking = pending !== undefined
      ? `<div class="ask-turn ask-turn-user"><p class="ask-q" dir="auto">${esc(pending)}</p></div>
         <div class="ask-turn ask-turn-answer"><div class="ask-answer ask-thinking">${t('Looking through the docs…')}</div></div>`
      : '';
    transcriptEl.innerHTML = turns + thinking;
    const started = !!(turns || thinking);
    root.classList.toggle('has-turns', started);
    // The example has done its work, and a short prompt keeps the composer to one line.
    if (started) inputEl.placeholder = tRaw('Your question');
    if (consentBusy) transcriptEl.append(consentEl);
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
    const writeText = (text: string): Promise<void> => navigator.clipboard.writeText(text);
    const disposers = [
      enhanceDocsReading(transcriptEl, { writeText, labels: docsCopyLabels(), copyIcon: icon('clipboard') }),
      enhanceDocsCredentials(transcriptEl, { writeText }),
      enhanceDocsPictures(transcriptEl, { includePictureLists: true }),
    ];
    disposeAnswers = () => { for (const dispose of disposers) dispose(); };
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
    // A touch keyboard covers half the answer, so it goes down with the question.
    if (window.matchMedia?.('(pointer: coarse)').matches) inputEl.blur();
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

  // Show more opens the rest of the section and closes it again. One listener, because the
  // transcript is drawn again with every question.
  transcriptEl.addEventListener('click', (e) => {
    const more = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-more]');
    const rest = more?.closest('.ask-answer-body')?.querySelector<HTMLElement>('.ask-rest');
    const turn = more && askSession()[[...transcriptEl.querySelectorAll('.ask-turn')].indexOf(more.closest('.ask-turn')!)];
    if (!more || !rest || turn?.role !== 'answer') return;
    const open = rest.hidden;
    rest.hidden = !open;
    more.setAttribute('aria-expanded', String(open));
    more.textContent = open ? tRaw('Show less') : tRaw('Show more');
    if (open) opened.add(turn.answer); else opened.delete(turn.answer);
  });

  // A picture that does not load, as offline, leaves the answer to its words. The copy for the
  // other theme is not on show, so that one failing changes nothing.
  transcriptEl.addEventListener('error', (e) => {
    const img = e.target as HTMLElement;
    const picture = img.closest('.ask-picture');
    if (!picture || img.checkVisibility?.() === false) return;
    picture.closest('.ask-card')?.classList.remove('has-picture');
    picture.remove();
  }, true);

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
      disposeAnswers?.();
      // Detach the chip's mirror only. The download job carries on, and the toast
      // still shows the download.
      detachDownload?.();
      detachDownload = null;
      if (benchOn) delete (globalThis as Record<string, unknown>).__lollyAskBench;
      for (const node of [...owned, consentEl]) node.remove();
      root.classList.remove('ask-panel', 'has-turns');
    },
  };
}

// SPDX-License-Identifier: MPL-2.0
/**
 * "Start from a recording" in Batch: pick a file, hear it on this device, keep the
 * moments worth sharing and add them as rows (recording-rows.ts).
 *
 * The recording is held for the tab, outside the dialog: hearing a long file takes
 * minutes, and closing the dialog or leaving Batch must not lose the result. It is dropped when
 * another file is chosen or the account changes. The ranking is the engine's
 * (engine/src/recording-moments.ts); nothing here writes or changes a quote.
 */
import './recording.css';
import '../styles/parts/job-toast.css';
import { momentSpan, recordingMoments, type MomentSpan } from '../../../../engine/src/recording-moments.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import type { SpeechAPI } from '@lolly-tools/core/host-v1';
import { mountModal, type ModalHandle } from '../components/modal.ts';
import { t } from '../i18n.ts';
import { onAccountScopeChange } from '../lib/account-scope.ts';
import { closeButtonHtml } from '../lib/close-button.ts';
import { fmtBytes } from '../lib/device-info.ts';
import { extractAudioSizeRefusal } from '../lib/extract-audio.ts';
import { icon } from '../lib/icons.ts';
import { cancelJob, quietJob, subscribe } from '../lib/jobs.ts';
import { startTranscribeJob } from '../lib/stt-job.ts';
import { escapeHtml as esc } from '../lib/util/escape.ts';
import { momentCut, momentRows, recordingName, type MomentRow, type Recording, type RecordingHost } from './recording-rows.ts';

interface Pick { span: MomentSpan; kept: boolean }

interface Session extends Recording {
  url: string;
  picks: Pick[];
  state: 'consent' | 'listening' | 'heard' | 'failed';
  jobId?: string;
  /** Rows are being made. Held here, so a reopened dialog cannot start the same work twice. */
  adding?: boolean;
  message?: string;
}

type Host = RecordingHost & { speech?: SpeechAPI; log?(level: string, msg: string): void };

let session: Session | null = null;
/** The open dialog's repaint, so a run that ends after a reopen reaches the dialog on screen. */
let repaint: (() => void) | null = null;
/** The same for the Add button alone, which leaves the list and its focus as they are. */
let repaintAdd: ((s: Session) => void) | null = null;

function drop(): void {
  if (!session) return;
  if (session.jobId && session.state === 'listening') cancelJob(session.jobId);
  URL.revokeObjectURL(session.url);
  session = null;
}
onAccountScopeChange(drop);

function listen(host: Host, s: Session): void {
  s.state = 'listening';
  const live = (): boolean => session === s;
  s.jobId = startTranscribeJob(host as Parameters<typeof startTranscribeJob>[0], { src: s.url, title: t('Finding moments') }, {
    onComplete: (words, { granularity }) => {
      if (!live()) return true;
      s.words = words;
      s.granularity = granularity;
      s.picks = recordingMoments(words, { limit: 12 })
        .map(({ from, to, start, end, duration, quote }) => ({ span: { from, to, start, end, duration, quote }, kept: false }));
      s.state = 'heard';
      return true;
    },
    onError: () => { s.state = 'failed'; s.message = t('Could not find moments'); },
    // A cancelled run reaches neither of the two above.
    onSettled: () => { if (live() && s.state === 'listening') drop(); repaint?.(); },
  }).id;
}

/** 75.4 as `1:15.4`. */
function clock(seconds: number): string {
  const tenths = Math.round(seconds * 10);
  const h = Math.floor(tenths / 36000);
  const m = Math.floor(tenths / 600) % 60;
  const s = ((tenths % 600) / 10).toFixed(1).padStart(4, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

const nudge = (edge: 'start' | 'end', by: -1 | 1, label: string): string =>
  `<button type="button" class="btn--icon rec-nudge" data-edge="${edge}" data-by="${by}" aria-label="${label}" title="${label}">${icon(by < 0 ? 'chevronLeft' : 'chevronRight', { size: 14 })}</button>`;

function momentHtml(pick: Pick, i: number): string {
  return `<li data-moment="${i}">
    <input type="checkbox" class="field-check" id="rec-keep-${i}"${pick.kept ? ' checked' : ''}>
    <label for="rec-keep-${i}" class="rec-quote">${esc(pick.span.quote)}</label>
    <button type="button" class="btn--icon rec-play" aria-label="${t('Play')}">${icon('play', { size: 16 })}</button>
    <div class="rec-times">
      ${nudge('start', -1, t('Start earlier'))}<span data-start></span>${nudge('start', 1, t('Start later'))}
      <span class="rec-dash">–</span>
      ${nudge('end', -1, t('End earlier'))}<span data-end></span>${nudge('end', 1, t('End later'))}
      <span data-length></span>
    </div>
  </li>`;
}

export interface RecordingDeps<R extends MomentRow> {
  newRow(): R;
  loadManifest(id: string): Promise<ToolManifest>;
  add(rows: R[]): void;
  /** Is this Batch still on screen? */
  open?(): boolean;
}

function openDialog<R extends MomentRow>(host: Host, deps: RecordingDeps<R>, chooseFile: () => void): void {
  const modal: ModalHandle<void> = mountModal<void>(`
    <header class="rec-head"><h2 class="modal-title" id="rec-title" tabindex="-1"></h2>
      <button type="button" class="btn--icon" data-choose aria-label="${t('Choose another file')}" title="${t('Choose another file')}">${icon('upload', { size: 16 })}</button>
      ${closeButtonHtml({ attrs: { 'data-close': true } })}</header>
    <p class="rec-status" role="status"></p>
    <span class="rec-say" role="status"></span>
    <div data-body></div>
    <audio preload="metadata" hidden></audio>`, {
    className: 'modal rec-dialog', ariaLabelledBy: 'rec-title',
    initialFocus: (el) => el.querySelector<HTMLElement>('#rec-title'),
    onClose: () => {
      player.pause(); unwatch(); release();
      if (repaint === paint) { repaint = null; repaintAdd = null; }
      if (session?.state === 'listening') quietJob(session.jobId!, false);
    },
  });
  const root = modal.el;
  const body = root.querySelector<HTMLElement>('[data-body]')!;
  const status = root.querySelector<HTMLElement>('.rec-status')!;
  const say = root.querySelector<HTMLElement>('.rec-say')!;
  const player = root.querySelector('audio')!;
  let playing = -1, stopAt = 0;
  const want = { quotes: true, audiograms: !!host.media?.trim, credentials: true };

  const row = (i: number): HTMLElement | null => body.querySelector(`[data-moment="${i}"]`);
  const markPlaying = (i: number): void => {
    for (const [at, on] of [[playing, false], [i, true]] as const) {
      const button = row(at)?.querySelector<HTMLElement>('.rec-play');
      if (!button) continue;
      button.innerHTML = icon(on ? 'pause' : 'play', { size: 16 });
      button.setAttribute('aria-label', on ? t('Pause') : t('Play'));
      row(at)!.classList.toggle('is-playing', on);
    }
    playing = i;
  };
  const stop = (): void => { player.pause(); markPlaying(-1); };
  const play = async (s: Session, i: number): Promise<void> => {
    if (playing === i) { stop(); return; }
    const cut = momentCut(s.words, s.picks[i]!.span);
    stopAt = cut.end;
    markPlaying(i);
    if (player.src !== s.url) player.src = s.url;
    player.currentTime = cut.start;
    try { await player.play(); } catch (err) { if ((err as Error).name !== 'AbortError') { stop(); status.textContent = t('This file cannot be played here.'); } }
  };
  // `timeupdate` comes about four times a second, too coarse to end on a word.
  const watchEnd = (): void => {
    if (player.paused) return;
    if (player.currentTime >= stopAt) stop(); else requestAnimationFrame(watchEnd);
  };
  player.addEventListener('playing', watchEnd);
  player.addEventListener('timeupdate', () => { if (playing >= 0 && player.currentTime >= stopAt) stop(); });
  player.addEventListener('ended', stop);

  const paintTimes = (s: Session, i: number): void => {
    const li = row(i)!, { span } = s.picks[i]!;
    li.querySelector('.rec-quote')!.textContent = span.quote;
    li.querySelector('[data-start]')!.textContent = clock(span.start);
    li.querySelector('[data-end]')!.textContent = clock(span.end);
    li.querySelector('[data-length]')!.textContent = t('{n} s', { n: String(Math.round(span.duration)) });
    for (const button of li.querySelectorAll<HTMLElement>('.rec-nudge')) {
      button.setAttribute('aria-disabled', String(!moved(s, i, button)));
    }
  };
  const moved = (s: Session, i: number, button: HTMLElement): MomentSpan | null => {
    const { from, to } = s.picks[i]!.span, by = Number(button.dataset.by);
    const [a, b] = button.dataset.edge === 'start' ? [from + by, to] : [from, to + by];
    return a < 0 || b >= s.words.length || a > b ? null : momentSpan(s.words, a, b);
  };
  const paintAdd = (s: Session): void => {
    const kept = s.picks.filter((p) => p.kept).length;
    const n = kept * (Number(want.quotes) + Number(want.audiograms));
    const button = body.querySelector<HTMLButtonElement>('[data-add]')!;
    button.disabled = !n || !!s.adding;
    // Only a sound clip carries one.
    const credentials = body.querySelector<HTMLElement>('[data-want="credentials"]')?.parentElement;
    if (credentials) credentials.hidden = !want.audiograms;
    button.textContent = s.adding ? t('Adding…') : n ? t('Add {n}', { n: String(n) }) : t('Add');
  };

  const paintHeard = (s: Session): void => {
    if (!s.picks.length) { status.textContent = s.words.length ? t('No moments found') : t('No speech found'); return; }
    status.textContent = '';
    const output = (id: keyof typeof want, label: string): string =>
      `<label><input type="checkbox" class="field-check" data-want="${id}"${want[id] ? ' checked' : ''}> ${label}</label>`;
    body.innerHTML = `<ol class="rec-moments" aria-label="${t('Moments')}">${s.picks.map(momentHtml).join('')}</ol>
      <footer class="rec-foot">${output('quotes', t('Quotes'))}${host.media?.trim ? output('audiograms', t('Audiograms')) + output('credentials', t('Content Credentials')) : ''}
        <button type="button" class="btn btn--primary" data-add></button></footer>`;
    for (const i of s.picks.keys()) paintTimes(s, i);
    paintAdd(s);
  };

  function paint(): void {
    const s = session;
    if (!s) { modal.close(); return; }
    stop();
    // The dialog shows the run itself, so the toast waits until the dialog closes.
    if (s.jobId) quietJob(s.jobId, true);
    root.dataset.state = s.state;
    root.querySelector('#rec-title')!.textContent = recordingName(s.file);
    if (s.state === 'heard') { body.innerHTML = ''; paintHeard(s); return; }
    let html = '';
    if (s.state === 'failed') {
      status.textContent = s.message ?? '';
      if (s.jobId) html = `<footer class="rec-foot"><button type="button" class="btn" data-listen>${t('Try again')}</button></footer>`;
    } else if (s.state === 'consent') {
      status.textContent = t('Speech model, {size}', { size: fmtBytes(host.speech!.transcribeModelBytes()) });
      html = `<footer class="rec-foot"><button type="button" class="btn btn--primary" data-listen>${t('Download')}</button></footer>`;
    } else {
      html = `<div class="job-bar job-bar--indef" role="progressbar" aria-labelledby="rec-title"><span class="job-bar-fill"></span></div>
        <footer class="rec-foot"><button type="button" class="btn" data-cancel>${t('Cancel')}</button></footer>`;
    }
    body.innerHTML = html;
  }
  const unwatch = subscribe((jobs) => {
    const job = jobs.find((j) => j.id === session?.jobId);
    const bar = body.querySelector<HTMLElement>('.job-bar');
    if (!job || !bar) return;
    const known = !!job.progress && job.progress.total > 0;
    const pct = known ? Math.round((job.progress!.done / job.progress!.total) * 100) : 0;
    bar.classList.toggle('job-bar--indef', !known);
    bar.querySelector<HTMLElement>('.job-bar-fill')!.style.width = known ? `${pct}%` : '';
    if (known) bar.setAttribute('aria-valuenow', String(pct)); else bar.removeAttribute('aria-valuenow');
    const note = job.status === 'queued' ? t('Waiting for other work to finish…') : job.progress?.note ?? '';
    if (status.textContent !== note) status.textContent = note;
  });
  const release = onAccountScopeChange(() => modal.close(undefined, { immediate: true }));

  const add = async (s: Session): Promise<void> => {
    if (s.adding) return;
    s.adding = true;
    stop();
    paintAdd(s);
    const live = (): boolean => session === s && (deps.open?.() ?? true);
    const picked = s.picks.filter((p) => p.kept).map((pick) => ({ pick, span: pick.span }));
    try {
      const rows = await momentRows(s, picked.map((p) => p.span), { ...want }, {
        host, newRow: deps.newRow, loadManifest: deps.loadManifest, live,
      });
      if (!live()) return;
      // Added once, so those are unticked. One ticked or moved meanwhile is still to add.
      for (const { pick, span } of picked) if (pick.span === span) pick.kept = false;
      modal.close();
      deps.add(rows);
    } catch (err) {
      if (live()) status.textContent = err instanceof Error ? err.message : String(err);
    } finally {
      s.adding = false;
      if (session === s) repaintAdd?.(s);
    }
  };

  root.addEventListener('click', (e) => {
    const button = (e.target as HTMLElement).closest('button');
    const s = session;
    if (!button || !s) return;
    const li = button.closest<HTMLElement>('[data-moment]'), i = Number(li?.dataset.moment);
    if (li) for (const other of li.parentElement!.children) other.classList.toggle('is-active', other === li);
    if (button.matches('[data-close]')) modal.close();
    else if (button.matches('[data-choose]')) chooseFile();
    else if (button.matches('[data-cancel]')) cancelJob(s.jobId!);
    else if (button.matches('[data-listen]')) { listen(host, s); paint(); }
    else if (button.matches('[data-add]')) void add(s);
    else if (button.matches('.rec-play')) void play(s, i);
    else if (button.matches('.rec-nudge')) {
      const span = moved(s, i, button);
      if (!span) return;
      stop();
      s.picks[i]!.span = span;
      paintTimes(s, i);
      say.textContent = `${clock(span.start)} – ${clock(span.end)}`;
    }
  });
  root.addEventListener('change', (e) => {
    const box = e.target as HTMLInputElement, s = session;
    if (!s) return;
    if (box.dataset.want) want[box.dataset.want as keyof typeof want] = box.checked;
    else s.picks[Number(box.closest<HTMLElement>('[data-moment]')?.dataset.moment)]!.kept = box.checked;
    paintAdd(s);
  });

  repaint = paint;
  repaintAdd = (s) => {
    for (const [i, pick] of s.picks.entries()) body.querySelector<HTMLInputElement>(`#rec-keep-${i}`)!.checked = pick.kept;
    paintAdd(s);
  };
  paint();
}

/** Wire Batch's "Start from a recording" button. It goes away where this device cannot hear speech. */
export function mountRecording<R extends MomentRow>(viewEl: HTMLElement, host: Host, deps: RecordingDeps<R>): void {
  const button = viewEl.querySelector<HTMLButtonElement>('#pro-recording')!;
  if (!host.speech?.transcribeAvailable()) { button.remove(); return; }
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'audio/*,video/*';
  const chooseFile = (): void => input.click();
  input.addEventListener('change', () => void (async () => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    drop();
    const message = extractAudioSizeRefusal(file.size) ?? undefined;
    const s: Session = { file, url: URL.createObjectURL(file), words: [], granularity: 'word', picks: [], state: message ? 'failed' : 'consent', ...(message ? { message } : {}) };
    session = s;
    const ready = !message && await host.speech!.transcribeCached().catch(() => false);
    // Another file, or another account, took its place while the model was looked for.
    if (session !== s) return;
    if (ready) listen(host, s);
    if (repaint) repaint(); else openDialog(host, deps, chooseFile);
  })());
  button.addEventListener('click', () => { if (session) openDialog(host, deps, chooseFile); else chooseFile(); });
}

// SPDX-License-Identifier: MPL-2.0
/**
 * One-tap inline audio audition on Assets browse tiles (grid, card and list).
 *
 * Uses one shared session at a time so tapping a second track stops the first,
 * opening the details sheet hands playback cleanly to the sheet player, and
 * route transitions tear down playback immediately.
 */
import type { AssetRef } from '@lolly-tools/core/host-v1';
import { t, tRaw } from '../i18n.ts';
import { NAV_EVENTS } from '../utils.ts';
import { icon } from './icons.ts';
import { unlockAudioMeterContext } from './audio-meter.ts';
import { isModuleFormat, modUrlToWavBlobUrl } from './mod-render.ts';
import { songUrlToWavBlobUrl } from './zzfxm-render.ts';
import type { TunePreview } from './tune-preview.ts';

interface ActiveAudition {
  id: string;
  root: ParentNode;
  audio: HTMLAudioElement;
  tune: TunePreview | null;
  wavBlob: string | null;
  cleanup(): void;
}

const PLAY_SVG = icon('play', { size: 15, filled: true });
const PAUSE_SVG = icon('pause', { size: 15, filled: true });

let active: ActiveAudition | null = null;

let playSvgNode: Element | null = null;
let pauseSvgNode: Element | null = null;

function cloneAuditionIcon(on: boolean): Node {
  const cached = on ? pauseSvgNode : playSvgNode;
  if (cached) return document.importNode(cached, true);
  const parsed = new DOMParser().parseFromString(on ? PAUSE_SVG : PLAY_SVG, 'image/svg+xml').documentElement;
  if (on) pauseSvgNode = parsed;
  else playSvgNode = parsed;
  return document.importNode(parsed, true);
}

function syncButtons(root: ParentNode, playingId: string | null): void {
  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-audio-play]')) {
    const id = btn.dataset.audioPlay ?? '';
    const on = playingId !== null && id === playingId;
    btn.setAttribute('aria-pressed', String(on));
    btn.classList.toggle('is-playing', on);
    btn.replaceChildren(cloneAuditionIcon(on));
    const tile = btn.closest<HTMLElement>('.cat-tile');
    tile?.classList.toggle('is-auditioning', on);
    const name = tile?.querySelector('.cat-tile-name')?.textContent?.trim() ?? '';
    const label = on
      ? (name ? tRaw('Pause {name}', { name }) : t('Pause'))
      : (name ? tRaw('Play {name}', { name }) : t('Play'));
    btn.title = on ? t('Pause') : t('Play');
    btn.setAttribute('aria-label', label);
  }
}

export function stopTileAudition(): void {
  const cur = active;
  if (!cur) return;
  active = null;
  cur.cleanup();
  syncButtons(cur.root, null);
}

export function toggleTileAudition(root: ParentNode, ref: AssetRef): void {
  if (active?.id === ref.id) {
    stopTileAudition();
    return;
  }
  stopTileAudition();

  const audio = document.createElement('audio');
  audio.preload = 'auto';
  audio.setAttribute('playsinline', '');
  let disposed = false;
  let tune: TunePreview | null = null;
  let wavBlob: string | null = null;

  const onNav = (): void => stopTileAudition();
  const onEnded = (): void => { if (active?.audio === audio) stopTileAudition(); };
  audio.addEventListener('ended', onEnded);
  for (const ev of NAV_EVENTS) window.addEventListener(ev, onNav);

  const session: ActiveAudition = {
    id: ref.id,
    root,
    audio,
    tune: null,
    wavBlob: null,
    cleanup() {
      if (disposed) return;
      disposed = true;
      audio.removeEventListener('ended', onEnded);
      for (const ev of NAV_EVENTS) window.removeEventListener(ev, onNav);
      tune?.dispose();
      try { audio.pause(); } catch { /* ignore */ }
      audio.srcObject = null;
      audio.removeAttribute('src');
      if (wavBlob) URL.revokeObjectURL(wavBlob);
    },
  };
  active = session;
  syncButtons(root, ref.id);

  if (ref.format === 'lofi') {
    // Unlock Web Audio synchronously in the click gesture for iOS Safari / WKWebView.
    unlockAudioMeterContext();
    void import('./tune-preview.ts').then((m) => {
      if (disposed || active !== session) return;
      tune = m.attachTunePreview(audio, ref.url, () => stopTileAudition());
      session.tune = tune;
      tune.source.prime?.();
      void audio.play().catch(() => stopTileAudition());
    }).catch(() => stopTileAudition());
    return;
  }

  unlockAudioMeterContext();

  if (ref.format === 'zzfxm' || isModuleFormat(ref.format)) {
    const render = ref.format === 'zzfxm' ? songUrlToWavBlobUrl(ref.url) : modUrlToWavBlobUrl(ref.url);
    void render.then((wav) => {
      if (disposed || active !== session) { URL.revokeObjectURL(wav); return; }
      wavBlob = wav;
      session.wavBlob = wav;
      audio.src = wav;
      void audio.play().catch(() => stopTileAudition());
    }).catch(() => stopTileAudition());
    return;
  }

  if (ref.format === 'rondo') {
    void (async () => {
      const r = await import('./rondo-render.ts');
      const res = await fetch(ref.url);
      if (!res.ok) throw new Error(String(res.status));
      const src = r.sourceFromBytes(new Uint8Array(await res.arrayBuffer()));
      if (!src) throw new Error('invalid rondo');
      const { url } = await r.renderRondoToWavUrl({ code: src.code, lang: src.lang, name: src.name });
      if (disposed || active !== session) { URL.revokeObjectURL(url); return; }
      wavBlob = url;
      session.wavBlob = url;
      audio.src = url;
      await audio.play();
    })().catch(() => stopTileAudition());
    return;
  }

  audio.src = ref.url;
  void audio.play().catch(() => stopTileAudition());
}

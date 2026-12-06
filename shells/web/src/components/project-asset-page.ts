// SPDX-License-Identifier: MPL-2.0
import '../styles/parts/team-projects.css';
import type { AssetRef, HostV1 } from '@lolly-tools/core/host-v1';
import type { AssetFormatViewerHandle } from './asset-format-viewer.ts';
import { mountAssetFileList } from './asset-file-list.ts';
import { instanceFetch } from '../lib/instance.ts';
import { setInstanceImage } from '../lib/instance-image.ts';
import { assetViewerKind } from '../lib/asset-viewer-source.ts';
import type { CommentThread } from '@lolly-tools/core/canvas-review-v1';
import { openUnifiedThreadsDrawer } from '../lib/workspace-social.ts';
/** The same asset page for local folders and shared projects. */
import { tRaw } from '../i18n.ts';

export interface AssetPreviewHandle { ready: Promise<void>; destroy(): void; }

export interface ProjectAssetPage extends HTMLElement { dispose(): void; }

export interface ProjectAssetPageOptions {
  asset?: AssetRef; host?: HostV1;
  name: string; url: string; contentType: string; backHref: string; metadata?: string;
  download(): Promise<void>;
  actions?: readonly { label: string; run(): void }[];
  downloadError?(error: unknown): string;
  preview?: { open(onClose: (ref: AssetRef) => void): AssetPreviewHandle; link(ref: AssetRef): string };
}

export function buildProjectAssetPage(opts: ProjectAssetPageOptions): ProjectAssetPage {
  let selectedAsset = opts.asset;
  const panel = document.createElement('section') as ProjectAssetPage; panel.className = 'team-project-asset project-asset-page';
  const back = document.createElement('a'); back.className = 'btn btn--ghost'; back.href = opts.backHref; back.textContent = tRaw('Back to project');
  const heading = document.createElement('h3'); heading.textContent = opts.name;
  const meta = document.createElement('p'); meta.className = 'team-project-notice'; meta.textContent = opts.metadata ?? '';
  const preview = document.createElement('div'); preview.className = 'team-project-asset-preview';
  if (!opts.preview && opts.contentType.startsWith('image/')) {
    const image = document.createElement('img'); image.alt = opts.name; preview.append(image); setInstanceImage(image, opts.url);
  } else if (!opts.preview && (opts.contentType.startsWith('video/') || opts.contentType.startsWith('audio/'))) {
    const media = document.createElement(opts.contentType.startsWith('video/') ? 'video' : 'audio'); media.src = opts.url; media.controls = true; media.preload = 'none'; preview.append(media);
  }
  const download = document.createElement('button'); download.type = 'button'; download.className = 'btn btn--primary'; download.textContent = tRaw('Download');
  const status = document.createElement('p'); status.className = 'team-project-notice'; status.setAttribute('role', 'status');
  download.addEventListener('click', () => { void (async () => {
    download.disabled = true; status.textContent = tRaw('Downloading…');
    try {
      if (opts.host && selectedAsset && selectedAsset.url !== opts.asset?.url) { const response = await instanceFetch(selectedAsset.url); if (!response.ok) throw new Error('Asset file is unavailable'); await opts.host.export.download(await response.blob(), String(selectedAsset.meta?.name ?? opts.name)); }
      else await opts.download();
      if (panel.isConnected) status.textContent = ''; }
    catch (error) { status.textContent = opts.downloadError?.(error) ?? tRaw('Could not download this asset. Try again.'); }
    finally { download.disabled = false; }
  })(); });
  let previewHandle: AssetPreviewHandle | undefined;
  let disposed = false;
  let handle: AssetFormatViewerHandle | undefined, revision = 0;
  let observer: MutationObserver | undefined;
  const onAnchorJump = (ev: Event): void => {
    const thread = (ev as CustomEvent<CommentThread>).detail;
    if (thread?.anchor.kind !== 'file') return;
    if (typeof thread.anchor.timeSec === 'number') {
      const media = preview.querySelector<HTMLMediaElement>('video, audio');
      if (media) media.currentTime = thread.anchor.timeSec;
    }
    preview.classList.add('is-anchor-highlighted');
    setTimeout(() => preview.classList.remove('is-anchor-highlighted'), 1800);
  };
  if (typeof window !== 'undefined') window.addEventListener('lolly:jump-anchor', onAnchorJump);
  panel.dispose = () => {
    if (disposed) return;
    disposed = true;
    revision++;
    if (typeof window !== 'undefined') window.removeEventListener('lolly:jump-anchor', onAnchorJump);
    previewHandle?.destroy();
    handle?.destroy();
    observer?.disconnect();
  };
  if (opts.preview) {
    preview.dataset.assetPreview = '';
    const open = document.createElement('button'); open.type = 'button'; open.className = 'btn'; open.textContent = tRaw('Preview');
    const show = () => {
      if (disposed || !panel.isConnected || previewHandle) return;
      status.textContent = '';
      open.disabled = true;
      previewHandle = opts.preview!.open(ref => {
        if (!disposed && panel.isConnected && window.location.hash === opts.preview!.link(ref)) window.location.hash = opts.backHref;
      });
      void previewHandle.ready.catch(error => {
        previewHandle?.destroy(); previewHandle = undefined;
        if (!disposed && panel.isConnected) status.textContent = opts.downloadError?.(error) ?? tRaw('Could not open the preview. Try again.');
      }).finally(() => { open.disabled = false; });
    };
    open.addEventListener('click', show);
    preview.append(open);
    queueMicrotask(show);
  }
  if (!opts.preview) {
    const format = opts.asset?.format ?? opts.name.split('.').pop()?.toLowerCase() ?? '';
    const kind = opts.asset?.type === 'font' ? 'font' : opts.contentType === 'application/pdf' ? 'pdf' : opts.contentType.startsWith('font/') ? 'font' : assetViewerKind(format);
    const open = async (ref: AssetRef) => {
      const version = ++revision; selectedAsset = ref; heading.textContent = String(ref.meta?.name ?? opts.name); meta.textContent = ref.format; handle?.destroy(); handle = undefined;
      if (ref.type === 'raster') { const image = document.createElement('img'); image.alt = heading.textContent; preview.replaceChildren(image); setInstanceImage(image, ref.url); return; }
      const module = await import('./asset-format-viewer.ts'); if (disposed || version !== revision || !panel.isConnected) return;
      handle = module.mountAssetFormatViewer(preview, ref, opts.host);
    };
    if (kind === 'pdf' || kind === 'font' || kind === 'converted' || (opts.asset?.meta?.assetFiles as unknown[] | undefined)?.length) {
      const ref = opts.asset ?? { id: opts.url, source: 'user' as const, type: kind === 'font' ? 'font' as const : 'data' as const, format: kind === 'pdf' ? 'pdf' : format, url: opts.url, meta: { name: opts.name } };
      let mounted = false;
      observer = new MutationObserver(() => {
        if (panel.isConnected && !mounted) { mounted = true; if (kind === 'pdf' || kind === 'font' || kind === 'converted') void open(ref); }
        else if (mounted && !panel.isConnected) panel.dispose();
      });
      observer.observe(document.body, { childList: true, subtree: true });
      if (opts.asset) mountAssetFileList(panel, ref, selected => { void open(selected); });
    }
  }
  const commentBtn = document.createElement('button');
  commentBtn.type = 'button';
  commentBtn.className = 'btn btn--ghost';
  commentBtn.dataset.act = 'comment-on-file';
  commentBtn.textContent = tRaw('Comment');
  commentBtn.addEventListener('click', () => {
    const activeName = String(selectedAsset?.meta?.name ?? opts.name);
    const activeId = String(selectedAsset?.id ?? opts.name);
    const media = preview.querySelector<HTMLMediaElement>('video, audio');
    const timeSec = media && Number.isFinite(media.currentTime) ? Math.round(media.currentTime * 10) / 10 : undefined;
    const pageEl = preview.querySelector<HTMLElement>('[data-pdf-page]');
    const pageNum = pageEl ? Number(pageEl.dataset.pdfPage) : NaN;
    const page = Number.isSafeInteger(pageNum) && pageNum >= 1 ? pageNum : undefined;
    openUnifiedThreadsDrawer({
      filter: 'anchored',
      draftSubjectKind: 'file',
      draftSubjectId: activeId,
      draftAnchor: {
        kind: 'file',
        surface: activeName,
        ...(page !== undefined ? { page } : {}),
        ...(timeSec !== undefined ? { timeSec } : {}),
      },
      draftWorkRef: {
        kind: 'file',
        id: activeId,
        label: activeName,
        ...(typeof location !== 'undefined' && location.hash.startsWith('#/') ? { routeHash: location.hash } : {}),
      },
    });
  });
  const actionsBar = document.createElement('div');
  actionsBar.className = 'project-asset-actions';
  actionsBar.append(download, commentBtn);
  for (const action of opts.actions ?? []) { const button = document.createElement('button'); button.type = 'button'; button.className = 'btn'; button.textContent = action.label; button.addEventListener('click', action.run); actionsBar.append(button); }
  panel.append(back, heading, meta, preview, actionsBar, status); return panel;
}

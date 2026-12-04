// SPDX-License-Identifier: MPL-2.0
/**
 * start: organisation library source (plan 387 M2).
 *
 * Shown as the 7th source tile only when connected to an instance. Lets a brand
 * owner pick a guidelines PDF, a vector mark, a font file or an image directly
 * from the organisation library without downloading the file first.
 */
import type { AssetRef, HostV1 } from '@lolly-tools/core/host-v1';
import { assetUse, type AssetRightsMeta } from '../../../../../engine/src/asset-rights.ts';
import { bustFontRegistry } from '../../bridge/font-registry.ts';
import { t, tRaw } from '../../i18n.ts';
import { logoCandidatesFromMarks } from '../../lib/design-system/tray.ts';
import { playSfx } from '../../lib/sfx.ts';
import { installFontFromBytes } from '../../user-fonts.ts';
import { workspaceTemplateOf } from '../../lib/workspace-templates.ts';
import { bindOp, type StartCtx } from './context.ts';

type LibraryAssetsSlice = Partial<Pick<HostV1['assets'], 'query' | 'bytes'>>;

function assetsOf(start: StartCtx): LibraryAssetsSlice | undefined {
  return start.host.assets as LibraryAssetsSlice | undefined;
}

export type LibraryPickKind = 'pdf' | 'logo' | 'font' | 'image';

const PDF_FORMATS = new Set(['pdf', 'ai']);
const FONT_FORMATS = new Set(['ttf', 'otf', 'woff', 'woff2']);
const IMAGE_FORMATS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'bmp']);

/** Classify a catalog asset for Design System Setup intake, or null if unsupported. */
export function libraryPickKind(ref: AssetRef): LibraryPickKind | null {
  if (workspaceTemplateOf(ref)) return null;
  const fmt = (ref.original?.format ?? ref.format ?? '').toLowerCase();
  if (PDF_FORMATS.has(fmt)) return 'pdf';
  if (fmt === 'svg') return 'logo';
  if (ref.type === 'font' || FONT_FORMATS.has(fmt)) return 'font';
  if (ref.type === 'raster' && IMAGE_FORMATS.has(fmt)) return 'image';
  return null;
}

/** Display name for a library asset row. */
export function libraryAssetLabel(ref: AssetRef): string {
  const name = typeof ref.meta?.name === 'string' ? ref.meta.name.trim() : '';
  return name || ref.id.split('/').pop() || ref.id;
}

/** Build a File from library asset bytes with an extension matching `ref`. */
function fileFromLibraryBytes(ref: AssetRef, bytes: Uint8Array): File {
  const fmt = (ref.original?.format ?? ref.format ?? 'bin').toLowerCase();
  const base = libraryAssetLabel(ref);
  const name = base.toLowerCase().endsWith(`.${fmt}`) ? base : `${base}.${fmt}`;
  const mime = fmt === 'pdf' ? 'application/pdf'
    : fmt === 'svg' ? 'image/svg+xml'
      : fmt === 'png' ? 'image/png'
        : fmt === 'jpg' || fmt === 'jpeg' ? 'image/jpeg'
          : 'application/octet-stream';
  return new File([bytes.slice().buffer as ArrayBuffer], name, { type: mime });
}

/** Filter and route a chosen library asset into the matching Design System Setup flow. */
export async function importLibraryAsset(
  start: StartCtx,
  ref: AssetRef,
  note?: (msg: string, isError?: boolean) => void,
): Promise<LibraryPickKind | null> {
  const kind = libraryPickKind(ref);
  if (!kind) {
    note?.(t('That file kind cannot be brought into Design System Setup.'), true);
    return null;
  }
  const use = assetUse(ref.meta as AssetRightsMeta | undefined, { at: new Date().toISOString().slice(0, 10) });
  if (!use.usable) {
    note?.(t('Term ended. Ask your administrator before bringing this file in.'), true);
    return null;
  }
  const assets = assetsOf(start);
  if (!assets?.bytes) {
    note?.(t('This shell cannot read original asset files.'), true);
    return null;
  }
  const label = libraryAssetLabel(ref);
  note?.(tRaw('Reading {name} from the library…', { name: label }));
  const bytes = await assets.bytes(ref);

  if (kind === 'pdf') {
    start.sources.showStage('pdf');
    await start.pdf.scanPdfFile(fileFromLibraryBytes(ref, bytes), note);
    return 'pdf';
  }
  if (kind === 'logo') {
    const svg = new TextDecoder().decode(bytes);
    const candidates = logoCandidatesFromMarks([{ svg, name: label, assetId: ref.id }], label, 'library');
    if (!candidates.length) {
      note?.(tRaw('{name} could not be kept in the tray.', { name: label }), true);
      return null;
    }
    const added = await start.tray.add(candidates);
    start.trayUi?.open();
    start.candidates.syncTrayToggle();
    note?.(added > 0 ? tRaw('{name} added to the tray.', { name: label }) : t('Already in the tray.'));
    playSfx('land');
    return 'logo';
  }
  if (kind === 'font') {
    const installed = await installFontFromBytes(start.host, bytes, { filename: label });
    if (!installed) {
      note?.(tRaw('{name} could not be installed as a font.', { name: label }), true);
      return null;
    }
    bustFontRegistry();
    start.sources.closeImport();
    start.rooms.selectRoom('type', { focus: true });
    start.editor?.openTypeStage?.('brand');
    start.exporting.showNote(tRaw('{family} added to Type.', { family: installed.family }));
    playSfx('save');
    return 'font';
  }
  start.sources.showStage('image');
  await start.images.scanImageFile(fileFromLibraryBytes(ref, bytes), note);
  return 'image';
}

function noteNode(text: string): HTMLElement {
  const p = document.createElement('p');
  p.className = 'ds-src-stage-note';
  p.textContent = text;
  return p;
}

/** Populate the organisation library picker list inside the open source modal. */
export async function loadLibraryStage(start: StartCtx, query = ''): Promise<void> {
  const modal = start.importModal?.el;
  const listEl = modal?.querySelector<HTMLElement>('[data-ds-library-list]');
  if (!listEl) return;
  const assets = assetsOf(start);
  if (!assets?.query) {
    listEl.replaceChildren(noteNode(t('No library assets are available here.')));
    return;
  }
  listEl.replaceChildren(noteNode(t('Loading library…')));
  const all = await assets.query({}).catch(() => [] as AssetRef[]);
  if (start.importModal?.el !== modal) return;
  const needle = query.trim().toLowerCase();
  const picks = all
    .filter((ref: AssetRef) => {
      if (libraryPickKind(ref) === null) return false;
      if (!needle) return true;
      return libraryAssetLabel(ref).toLowerCase().includes(needle) || ref.id.toLowerCase().includes(needle);
    })
    .slice(0, 60);
  start.libraryPicks = picks;
  if (!picks.length) {
    listEl.replaceChildren(noteNode(t('No marks, PDFs, fonts or images matched.')));
    return;
  }
  const ul = document.createElement('ul');
  ul.className = 'ds-src-tiles';
  ul.setAttribute('role', 'list');
  picks.forEach((ref: AssetRef, i: number) => {
    const kind = libraryPickKind(ref)!;
    const fmt = (ref.original?.format ?? ref.format ?? '').toUpperCase();
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ds-src-tile';
    btn.dataset.dsLibraryPick = String(i);
    const nameSpan = document.createElement('span');
    nameSpan.className = 'ds-src-tile-name';
    nameSpan.textContent = libraryAssetLabel(ref);
    const noteSpan = document.createElement('span');
    noteSpan.className = 'ds-src-tile-note';
    noteSpan.textContent = `${kind} · ${fmt}`;
    btn.append(nameSpan, noteSpan);
    li.append(btn);
    ul.append(li);
  });
  listEl.replaceChildren(ul);
}

export const libraryOps = (start: StartCtx) => ({
  loadLibraryStage: bindOp(start, loadLibraryStage),
  importLibraryAsset: bindOp(start, importLibraryAsset),
});

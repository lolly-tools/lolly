// SPDX-License-Identifier: MPL-2.0
/**
 * Mobile surfaces sync bridge for iOS WidgetKit, Control Center, iMessage
 * stickers and Android AppWidgets, Quick Settings Tile and Sticker Drawer.
 *
 * Talks exclusively to the Rust `mobile_surfaces_*` commands over the Tauri
 * `invoke` global from `nearby-boot.ts`, then notifies Android's `LollySurfaces`
 * JavaScript interface when present so widgets, tiles and shortcuts reload.
 */

import { deepLinkToHash, toLollyAppLink } from './deep-link.ts';
import { isTauriMobileShell } from './native-shell.ts';
import { tauriInvoke, type TauriInvoke } from './nearby-boot.ts';

export const MOBILE_SURFACES_SCHEMA = 'lolly/mobile-surfaces-v1';
export const MOBILE_SURFACES_VERSION = 1;

export const MAX_PINNED_CARD_BYTES = 2 * 1024 * 1024;
export const MAX_STICKER_BYTES = 500 * 1024;
export const MAX_STICKERS = 24;
export const MAX_QUICK_CREATE_ITEMS = 8;
export const MAX_SCHEDULE_ITEMS = 12;
export const MOBILE_SCHEDULE_CACHE_KEY = 'lolly:mobile-schedule-v1';

const MAX_DEEP_LINK_LEN = 4096;
const MAX_TITLE_LEN = 120;
const MAX_SUBTITLE_LEN = 160;
const MAX_ID_LEN = 64;
const MAX_STICKER_ID_LEN = 48;

const TOOL_ID_RE = /^[a-z0-9][a-z0-9-]*[a-z0-9]$/;
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

export interface PinnedCardSurfaceV1 {
  title: string;
  subtitle?: string;
  imageFile: string;
  deepLink: string;
  webUrl?: string;
  toolId?: string;
  width?: number;
  height?: number;
  pinnedAt: number;
}

export interface QuickCreateSurfaceItemV1 {
  id: string;
  label: string;
  subtitle?: string;
  icon?: string;
  deepLink: string;
  favourite: boolean;
}

export interface ScheduleSurfaceItemV1 {
  id: string;
  title: string;
  toolId?: string;
  channel: string;
  locale?: string;
  publishAt: string;
  format?: string;
  size?: string;
  hasWarning: boolean;
  warningText?: string;
  deepLink: string;
}

export interface StickerSurfaceItemV1 {
  id: string;
  label: string;
  imageFile: string;
  deepLink?: string;
  webUrl?: string;
  width?: number;
  height?: number;
  addedAt: number;
}

export interface MobileSurfacesStateV1 {
  schema: string;
  version: number;
  updatedAt: number;
  pinnedCard: PinnedCardSurfaceV1 | null;
  quickCreate: QuickCreateSurfaceItemV1[];
  schedule: ScheduleSurfaceItemV1[];
  stickers: StickerSurfaceItemV1[];
}

export interface PinCardPayload {
  title: string;
  subtitle?: string;
  deepLink: string;
  webUrl?: string;
  toolId?: string;
  imageBytes: Uint8Array;
  width?: number;
  height?: number;
}

export interface AddStickerPayload {
  id: string;
  label: string;
  deepLink?: string;
  webUrl?: string;
  imageBytes: Uint8Array;
  width?: number;
  height?: number;
}

export interface ScheduleSourceEntry {
  id: string;
  title: string;
  toolId?: string;
  channel?: string;
  locale?: string;
  publishAt?: string;
  format?: string;
  size?: string;
  hasWarning?: boolean;
  warningText?: string;
  deepLink?: string;
}

function replaceControlCharsWithSpace(raw: string): string {
  let out = '';
  for (const ch of raw) {
    const code = ch.codePointAt(0) ?? 0;
    out += code <= 0x1f || code === 0x7f ? ' ' : ch;
  }
  return out.replace(/\s+/g, ' ').trim();
}

function clampText(raw: string, maxChars: number, fallback: string): string {
  const cleaned = Array.from(replaceControlCharsWithSpace(raw));
  if (cleaned.length === 0) return fallback;
  return cleaned.slice(0, maxChars).join('');
}

function optionalText(raw: string | undefined, maxChars: number): string | undefined {
  if (!raw) return undefined;
  const cleaned = Array.from(replaceControlCharsWithSpace(raw));
  if (cleaned.length === 0) return undefined;
  return cleaned.slice(0, maxChars).join('');
}

function sanitizeItemId(raw: string, fallback: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9._:-]+/g, '-')
    .replace(/^\.+/, '')
    .replace(/\.\.+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_ID_LEN);
  return cleaned || fallback;
}

/** Build a lowercase sticker identifier matching the Rust store grammar. */
export function slugifyStickerId(raw: string, fallbackPrefix = 'sticker'): string {
  const slug = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, MAX_STICKER_ID_LEN);
  if (slug && /^[a-z0-9]/.test(slug)) return slug;
  const safeFallback = fallbackPrefix
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '')
    .replace(/^[-_]+/, '') || 'sticker';
  return safeFallback.slice(0, MAX_STICKER_ID_LEN);
}

/** Check PNG (`\x89PNG\r\n\x1a\n`) or WebP (`RIFF....WEBP`) magic bytes. */
export function hasValidSurfaceImageMagic(bytes: Uint8Array): boolean {
  if (bytes.byteLength >= 24) {
    let pngMatch = true;
    for (let i = 0; i < PNG_MAGIC.length; i++) {
      if (bytes[i] !== PNG_MAGIC[i]) {
        pngMatch = false;
        break;
      }
    }
    if (pngMatch) return true;
  }
  if (
    bytes.byteLength >= 16
    && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
    && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    const chunk = String.fromCharCode(bytes[12]!, bytes[13]!, bytes[14]!, bytes[15]!);
    return chunk === 'VP8 ' || chunk === 'VP8L' || chunk === 'VP8X';
  }
  return false;
}

function readPngDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.byteLength < 24) return null;
  for (let i = 0; i < PNG_MAGIC.length; i++) {
    if (bytes[i] !== PNG_MAGIC[i]) return null;
  }
  const tag = String.fromCharCode(bytes[12]!, bytes[13]!, bytes[14]!, bytes[15]!);
  if (tag !== 'IHDR') return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16, false);
  const height = view.getUint32(20, false);
  if (width < 1 || height < 1 || width > 8192 || height > 8192) return null;
  return { width, height };
}

/** Encode raw bytes as standard RFC-4648 base64 for Tauri JSON IPC. */
export function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}

/** Validate or convert a link into a bounded `lolly://` deep link. */
export function normalizeLollyDeepLink(link: string, fallback = 'lolly://tools'): string {
  const trimmed = link.trim();
  if (trimmed && trimmed.length <= MAX_DEEP_LINK_LEN) {
    if (/^lolly:\/\//i.test(trimmed) && deepLinkToHash(trimmed)) {
      return trimmed.replace(/^lolly:\/\//i, 'lolly://');
    }
    const converted = toLollyAppLink(trimmed);
    if (converted && converted.length <= MAX_DEEP_LINK_LEN) return converted;
  }
  return fallback;
}

/** Validate an optional public `https://lolly.tools/...` share URL. */
export function normalizeLollyWebUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > MAX_DEEP_LINK_LEN || /[\s<>"'\\]/.test(trimmed)) return undefined;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (parsed.protocol === 'https:' && (host === 'lolly.tools' || host === 'www.lolly.tools')) {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function notifyAndroidSurfacesRefresh(): void {
  try {
    const bridge = (globalThis as { LollySurfaces?: { refreshSurfaces?: () => void } }).LollySurfaces;
    bridge?.refreshSurfaces?.();
  } catch {
    /* Android bridge absent or unavailable */
  }
}

function resolveInvoke(invokeOverride?: TauriInvoke): TauriInvoke | null {
  if (invokeOverride) return invokeOverride;
  if (!isTauriMobileShell()) return null;
  return tauriInvoke();
}

function humanizeToolId(toolId: string): string {
  return toolId
    .split('-')
    .filter(Boolean)
    .map(part => (part === 'qr' ? 'QR' : part[0]!.toUpperCase() + part.slice(1)))
    .join(' ');
}

/**
 * Build the Quick Create action list from the three core actions plus the
 * person's starred tool ids, capped at 8 items.
 */
export function buildQuickCreateItems(
  favouriteToolIds: Iterable<string>,
  toolNames?: ReadonlyMap<string, string>,
): QuickCreateSurfaceItemV1[] {
  const favList: string[] = [];
  const favSet = new Set<string>();
  for (const raw of favouriteToolIds) {
    if (typeof raw !== 'string') continue;
    const id = raw.trim().toLowerCase();
    if (!TOOL_ID_RE.test(id) || favSet.has(id)) continue;
    favSet.add(id);
    favList.push(id);
  }

  const out: QuickCreateSurfaceItemV1[] = [
    {
      id: 'new-design',
      label: 'New Design',
      subtitle: 'Canvas & slides',
      icon: 'design',
      deepLink: 'lolly://tool/design',
      favourite: favSet.has('design'),
    },
    {
      id: 'qr-code',
      label: 'QR Code',
      subtitle: 'Scannable link',
      icon: 'qr',
      deepLink: 'lolly://tool/qr-code',
      favourite: favSet.has('qr-code'),
    },
    {
      id: 'verify',
      label: 'Verify',
      subtitle: 'Check provenance',
      icon: 'shield',
      deepLink: 'lolly://verify',
      favourite: false,
    },
  ];

  for (const toolId of favList) {
    if (out.length >= MAX_QUICK_CREATE_ITEMS) break;
    if (toolId === 'design' || toolId === 'qr-code') continue;
    const label = clampText(toolNames?.get(toolId) ?? humanizeToolId(toolId), MAX_TITLE_LEN, toolId);
    out.push({
      id: sanitizeItemId(`fav-${toolId}`, toolId),
      label,
      subtitle: 'Starred tool',
      icon: 'star',
      deepLink: `lolly://tool/${toolId}`,
      favourite: true,
    });
  }
  return out;
}

/**
 * Convert scheduled batch deliverables into sorted, bounded widget items
 * (maximum 12 entries).
 */
export function buildScheduleSurfaceItems(entries: readonly ScheduleSourceEntry[]): ScheduleSurfaceItemV1[] {
  const valid = entries.filter(entry => typeof entry.publishAt === 'string' && entry.publishAt.trim().length > 0);
  const sorted = [...valid].sort((a, b) => (a.publishAt ?? '').localeCompare(b.publishAt ?? ''));
  const out: ScheduleSurfaceItemV1[] = [];

  for (let i = 0; i < sorted.length && out.length < MAX_SCHEDULE_ITEMS; i++) {
    const item = sorted[i]!;
    const publishAt = clampText(item.publishAt!, MAX_ID_LEN, '');
    if (!publishAt) continue;
    const id = sanitizeItemId(item.id || `slot-${i + 1}`, `slot-${i + 1}`);
    const title = clampText(item.title || id, MAX_TITLE_LEN, 'Scheduled item');
    const channel = clampText(item.channel || 'general', MAX_ID_LEN, 'general');
    const toolId = item.toolId && TOOL_ID_RE.test(item.toolId) ? item.toolId : undefined;
    const locale = optionalText(item.locale, MAX_ID_LEN);
    const format = optionalText(item.format, 24);
    const size = optionalText(item.size, MAX_ID_LEN);
    const warningText = optionalText(item.warningText, MAX_SUBTITLE_LEN);
    const hasWarning = Boolean(item.hasWarning || warningText);
    const deepLink = normalizeLollyDeepLink(item.deepLink ?? 'lolly://batch', 'lolly://batch');

    out.push({
      id,
      title,
      ...(toolId ? { toolId } : {}),
      channel,
      ...(locale ? { locale } : {}),
      publishAt,
      ...(format ? { format } : {}),
      ...(size ? { size } : {}),
      hasWarning,
      ...(warningText ? { warningText } : {}),
      deepLink,
    });
  }
  return out;
}

async function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob | null> {
  return new Promise(resolve => {
    canvas.toBlob(blob => resolve(blob), mime, quality);
  });
}

async function decodeImageForCanvas(blob: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close?: () => void }> {
  if (typeof createImageBitmap === 'function' && blob.type !== 'image/svg+xml') {
    const bmp = await createImageBitmap(blob);
    return {
      source: bmp,
      width: bmp.width || 512,
      height: bmp.height || 512,
      close: () => bmp.close(),
    };
  }
  if (typeof Image === 'undefined' || typeof URL.createObjectURL !== 'function') {
    throw new Error('Image decoding is unavailable in this environment.');
  }
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image asset could not be decoded.'));
      el.src = objectUrl;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width || 512,
      height: img.naturalHeight || img.height || 512,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Convert an exported or library `Blob` into validated PNG or WebP bytes under
 * `maxBytes`. Valid PNG/WebP blobs already within the byte cap pass straight
 * through without re-encoding.
 */
export async function blobToSurfaceImageBytes(
  blob: Blob,
  opts: { maxBytes?: number; maxSide?: number } = {},
): Promise<{ bytes: Uint8Array; width?: number; height?: number }> {
  const maxBytes = opts.maxBytes ?? MAX_PINNED_CARD_BYTES;
  const maxSide = opts.maxSide ?? 1200;
  const raw = new Uint8Array(await blob.arrayBuffer());

  if (raw.byteLength > 0 && raw.byteLength <= maxBytes && hasValidSurfaceImageMagic(raw)) {
    const dims = readPngDimensions(raw);
    return {
      bytes: raw,
      ...(dims ? { width: dims.width, height: dims.height } : {}),
    };
  }

  if (typeof document === 'undefined') {
    throw new Error('Surface image exceeds the byte budget or uses an unsupported format.');
  }

  const decoded = await decodeImageForCanvas(blob);
  try {
    const scale = Math.min(1, maxSide / Math.max(decoded.width, decoded.height, 1));
    let targetW = Math.max(1, Math.round(decoded.width * scale));
    let targetH = Math.max(1, Math.round(decoded.height * scale));

    const attempts: Array<{ mime: string; quality?: number; shrink: number }> = [
      { mime: 'image/png', shrink: 1 },
      { mime: 'image/webp', quality: 0.86, shrink: 1 },
      { mime: 'image/webp', quality: 0.74, shrink: 0.75 },
      { mime: 'image/png', shrink: 0.6 },
    ];

    for (const attempt of attempts) {
      const w = Math.max(1, Math.round(targetW * attempt.shrink));
      const h = Math.max(1, Math.round(targetH * attempt.shrink));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) break;
      ctx.drawImage(decoded.source, 0, 0, w, h);
      const encoded = await canvasToBlob(canvas, attempt.mime, attempt.quality);
      if (!encoded) continue;
      const bytes = new Uint8Array(await encoded.arrayBuffer());
      if (bytes.byteLength > 0 && bytes.byteLength <= maxBytes && hasValidSurfaceImageMagic(bytes)) {
        targetW = w;
        targetH = h;
        return { bytes, width: targetW, height: targetH };
      }
    }
  } finally {
    decoded.close?.();
  }

  throw new Error('Surface image could not be encoded within the mobile widget byte limit.');
}

function assertSurfaceBytes(bytes: Uint8Array, maxBytes: number, label: string): void {
  if (bytes.byteLength === 0) {
    throw new Error(`${label} image is empty.`);
  }
  if (bytes.byteLength > maxBytes) {
    throw new Error(`${label} image exceeds ${maxBytes} bytes.`);
  }
  if (!hasValidSurfaceImageMagic(bytes)) {
    throw new Error(`${label} image must be PNG or WebP.`);
  }
}

/** Read the current shared mobile surfaces state, or null off mobile Tauri. */
export async function getMobileSurfacesState(invokeOverride?: TauriInvoke): Promise<MobileSurfacesStateV1 | null> {
  const invoke = resolveInvoke(invokeOverride);
  if (!invoke) return null;
  return (await invoke('mobile_surfaces_get_state')) as MobileSurfacesStateV1;
}

/** Pin or clear (`null`) the featured card shown in the Pinned Card widget. */
export async function pinCardToMobileWidget(
  payload: PinCardPayload | null,
  invokeOverride?: TauriInvoke,
): Promise<MobileSurfacesStateV1 | null> {
  const invoke = resolveInvoke(invokeOverride);
  if (!invoke) return null;
  if (payload === null) {
    const state = (await invoke('mobile_surfaces_pin_card', { input: null })) as MobileSurfacesStateV1;
    notifyAndroidSurfacesRefresh();
    return state;
  }
  assertSurfaceBytes(payload.imageBytes, MAX_PINNED_CARD_BYTES, 'Pinned card');
  const title = clampText(payload.title, MAX_TITLE_LEN, 'Pinned Lolly card');
  const subtitle = optionalText(payload.subtitle, MAX_SUBTITLE_LEN);
  const deepLink = normalizeLollyDeepLink(payload.deepLink, 'lolly://tools');
  const webUrl = normalizeLollyWebUrl(payload.webUrl);
  const toolId = payload.toolId && TOOL_ID_RE.test(payload.toolId) ? payload.toolId : undefined;
  const dims = (payload.width && payload.height)
    ? { width: Math.round(payload.width), height: Math.round(payload.height) }
    : readPngDimensions(payload.imageBytes);

  const state = (await invoke('mobile_surfaces_pin_card', {
    input: {
      title,
      ...(subtitle ? { subtitle } : {}),
      deepLink,
      ...(webUrl ? { webUrl } : {}),
      ...(toolId ? { toolId } : {}),
      imageBase64: bytesToBase64(payload.imageBytes),
      ...(dims ? { width: dims.width, height: dims.height } : {}),
    },
  })) as MobileSurfacesStateV1;
  notifyAndroidSurfacesRefresh();
  return state;
}

/** Add or replace a sticker in the iMessage / Android Sticker Drawer pack. */
export async function addMobileSticker(
  payload: AddStickerPayload,
  invokeOverride?: TauriInvoke,
): Promise<MobileSurfacesStateV1 | null> {
  const invoke = resolveInvoke(invokeOverride);
  if (!invoke) return null;
  assertSurfaceBytes(payload.imageBytes, MAX_STICKER_BYTES, 'Sticker');
  const id = slugifyStickerId(payload.id || payload.label);
  const label = clampText(payload.label, MAX_TITLE_LEN, id);
  const deepLink = payload.deepLink ? normalizeLollyDeepLink(payload.deepLink, 'lolly://tools') : undefined;
  const webUrl = normalizeLollyWebUrl(payload.webUrl);
  const dims = (payload.width && payload.height)
    ? { width: Math.round(payload.width), height: Math.round(payload.height) }
    : readPngDimensions(payload.imageBytes);

  const state = (await invoke('mobile_surfaces_add_sticker', {
    input: {
      id,
      label,
      ...(deepLink ? { deepLink } : {}),
      ...(webUrl ? { webUrl } : {}),
      imageBase64: bytesToBase64(payload.imageBytes),
      ...(dims ? { width: dims.width, height: dims.height } : {}),
    },
  })) as MobileSurfacesStateV1;
  notifyAndroidSurfacesRefresh();
  return state;
}

/** Remove one sticker by identifier from the mobile sticker pack. */
export async function removeMobileSticker(
  id: string,
  invokeOverride?: TauriInvoke,
): Promise<MobileSurfacesStateV1 | null> {
  const invoke = resolveInvoke(invokeOverride);
  if (!invoke) return null;
  const cleanId = slugifyStickerId(id);
  const state = (await invoke('mobile_surfaces_remove_sticker', { id: cleanId })) as MobileSurfacesStateV1;
  notifyAndroidSurfacesRefresh();
  return state;
}

/** Sync Quick Create widget and launcher shortcuts. */
export async function syncMobileQuickCreate(
  items: readonly QuickCreateSurfaceItemV1[],
  invokeOverride?: TauriInvoke,
): Promise<MobileSurfacesStateV1 | null> {
  const invoke = resolveInvoke(invokeOverride);
  if (!invoke) return null;
  const bounded = items.slice(0, MAX_QUICK_CREATE_ITEMS);
  const state = (await invoke('mobile_surfaces_sync_quick_create', { items: bounded })) as MobileSurfacesStateV1;
  notifyAndroidSurfacesRefresh();
  return state;
}

/** Sync upcoming scheduled campaign deliverables to the Schedule widget. */
export async function syncMobileSchedule(
  items: readonly ScheduleSurfaceItemV1[],
  invokeOverride?: TauriInvoke,
): Promise<MobileSurfacesStateV1 | null> {
  const invoke = resolveInvoke(invokeOverride);
  if (!invoke) return null;
  const bounded = items.slice(0, MAX_SCHEDULE_ITEMS);
  const state = (await invoke('mobile_surfaces_sync_schedule', { items: bounded })) as MobileSurfacesStateV1;
  notifyAndroidSurfacesRefresh();
  return state;
}

/** Cache schedule entries locally and push them to the mobile Schedule widget. */
export async function cacheAndSyncMobileSchedule(
  entries: readonly ScheduleSourceEntry[],
  invokeOverride?: TauriInvoke,
): Promise<MobileSurfacesStateV1 | null> {
  const items = buildScheduleSurfaceItems(entries);
  try {
    globalThis.localStorage?.setItem(MOBILE_SCHEDULE_CACHE_KEY, JSON.stringify(items));
  } catch {
    /* storage unavailable or quota reached */
  }
  return syncMobileSchedule(items, invokeOverride);
}

/** Wipe all mobile widget and sticker files on device reset. */
export async function clearMobileSurfaces(invokeOverride?: TauriInvoke): Promise<void> {
  try {
    globalThis.localStorage?.removeItem(MOBILE_SCHEDULE_CACHE_KEY);
  } catch {
    /* storage unavailable */
  }
  const invoke = resolveInvoke(invokeOverride);
  if (!invoke) return;
  await invoke('mobile_surfaces_clear_all');
  notifyAndroidSurfacesRefresh();
}

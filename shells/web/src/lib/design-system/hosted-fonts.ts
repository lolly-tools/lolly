// SPDX-License-Identifier: MPL-2.0
import { restoreAssetRecord } from '../../bridge/user-asset-storage.ts';
import { fontFacesFromAssets, fontFromSharedRoot } from '../../../../../engine/src/font-assets.ts';
import { readAssetRightsRecord } from '../../../../../engine/src/asset-rights.ts';
import { verifyAssetChecksum } from '../../bridge/asset-checksum.ts';
import type { HostedHost } from './hosted.ts';
import type { DesignSystemRecord } from './registry.ts';

const object = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
const localId = (ns: string, id: string): string => `${ns}fonts/catalog/${id}`;

/** Copy permitted files with their notices; all other rows keep their online address. */
export async function copyHostedFonts(host: HostedHost, base: string, system: DesignSystemRecord, rows: readonly unknown[], read: (url: string) => Promise<Response>): Promise<unknown[]> {
  const { faces, refused } = fontFacesFromAssets(rows);
  for (const refusal of refused) host.log?.('warn', 'Pack font row refused', { reason: refusal.reason });
  const byId = new Map(rows.flatMap(row => { const item = object(row); return item ? [[item.id, item] as const] : []; }));
  // A shared root's stand-in faces stay online: each is fetched the first time a document
  // asks for a family it stands in for, never copied ahead (plan 376).
  const copied = (face: (typeof faces)[number]): boolean => !!face.redistribution?.travels && !fontFromSharedRoot(face);
  const keep = new Set(faces.filter(copied).map(face => localId(system.ns, face.id)));
  for (const stored of await host.assets._exportUserAssets()) {
    if (stored.id.startsWith(`${system.ns}fonts/catalog/`) && !keep.has(stored.id)) await host.assets._deleteUserAsset(stored.id);
  }
  const online: unknown[] = [];
  for (const face of faces) {
    const row = byId.get(face.id)!;
    const url = new URL(face.url, `${base}/`).href;
    online.push({ ...row, formats: [{ format: face.format, url, checksum: face.checksum }] });
    if (!copied(face)) continue;
    const resp = await read(url);
    if (!resp.ok) throw new Error(`Pack font fetch failed: ${face.id} (${resp.status})`);
    const blob = await resp.blob();
    await verifyAssetChecksum(blob, face);
    const notices = [...(face.redistribution?.notices ?? [])];
    if (face.licenceFile) {
      const notice = await read(new URL(face.licenceFile, `${base}/`).href);
      if (!notice.ok) throw new Error(`Pack font notice fetch failed: ${face.id} (${notice.status})`);
      notices.push(await notice.text());
    }
    const rights = readAssetRightsRecord(row.rights);
    const evidence = rights?.rights ?? [];
    const declaration = face.license ?? evidence[0]?.declaration ?? '';
    const original = object(row.rights);
    const works = original?.works;
    const work = { ...object(Array.isArray(works) ? works[0] : original), id: face.id, creators: rights?.creators ?? [],
      rights: [...evidence, { declaration, status: 'parsed', assertedBy: 'catalog', evidence: 'notice-file', notices }] };
    await host.assets._uploadUserAsset({
      id: localId(system.ns, face.id), type: 'font', format: face.format, blob,
      meta: {
        ...object(row.meta), license: declaration, attribution: row.attribution,
        source: 'hosted-font', from: face.id, checksum: face.checksum,
        rights: Array.isArray(works) ? { ...original, works: [work, ...works.slice(1)] } : work,
      },
    });
  }
  return online;
}

interface FontDb {
  get(store: string, key: IDBValidKey): Promise<unknown>;
}

/** A hosted snapshot answers offline too, without mixing in the last active catalog. */
export async function hostedPackFonts(db: FontDb): Promise<{ rows: unknown[]; local: Map<string, Blob> } | null> {
  const active = await db.get('profile', 'active-design-system');
  if (typeof active !== 'string') return null;
  const system = await db.get('design-systems', active) as DesignSystemRecord | undefined;
  if (system?.source.kind !== 'hosted' || !Array.isArray(system.source.fontAssets)) return null;
  const rows = system.source.fontAssets;
  const local = new Map<string, Blob>();
  for (const face of fontFacesFromAssets(rows).faces) {
    if (!face.redistribution?.travels) continue;
    const stored = object(restoreAssetRecord(await db.get('user-assets', localId(system.ns, face.id))));
    if (stored?.blob instanceof Blob && object(stored.meta)?.checksum === face.checksum) local.set(face.id, stored.blob);
  }
  return { rows, local };
}

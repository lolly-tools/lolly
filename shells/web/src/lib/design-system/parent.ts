// SPDX-License-Identifier: MPL-2.0
/**
 * parent.ts - a design system that follows another one on this device.
 *
 * A linked copy keeps the parent document it last took on its record. When the parent
 * changes, the Design systems card says how many changes are waiting and takes them on one
 * press. A value the copy changed itself stays (engine/src/brand-parent.ts).
 *
 * Logos are compared by their bytes. Each system draws logos from its own rows
 * (logo-ownership.ts), so the same mark has one id in the parent and another in the copy,
 * and a mark replaced in the same slot keeps its id. For the comparison every logo id is
 * swapped for a fingerprint of its bytes, then swapped back for the row that holds them.
 *
 * DOM-free. The card loads this module only when a record has a parent or the person asks
 * for a linked copy.
 */
import { parentUpdate, parentView, type ParentUpdate } from '../../../../../engine/src/brand-parent.ts';
import { designMaterialOf } from '../../../../../engine/src/design-system.ts';
import { sha256Hex } from '../../../../../engine/src/design-version.ts';
import { installUserTokens, type InstallTokensHost } from '../../bridge/tokens.ts';
import { ownLogosOf, withLogoHeadLock } from './logo-ownership.ts';
import { createDesignSystem, type ManageHost } from './manage.ts';
import { rewriteAssetRefs } from './namespace.ts';
import type { DesignSystemRecord } from './registry.ts';

type Rec = Record<string, unknown>;
const MARK = 'lolly-logo:';

/** A logo's fingerprint, and the rows on this device that hold those bytes. */
interface Marks { of: Map<string, string>; rows: Map<string, string> }

async function headDoc(host: ManageHost, record: DesignSystemRecord): Promise<Rec | null> {
  const blob = record.headId ? await host.assets._getBlob(record.headId).catch(() => null) : null;
  if (!blob) return null;
  try {
    const doc: unknown = JSON.parse(await blob.text());
    return doc && typeof doc === 'object' && !Array.isArray(doc) ? doc as Rec : null;
  } catch { return null; }
}

/** `doc` with each logo id swapped for its fingerprint. A row that cannot be read keeps its id. */
async function fingerprinted(host: ManageHost, doc: Rec, marks: Marks): Promise<Rec> {
  const ids = new Set<string>();
  rewriteAssetRefs(doc, (id) => { if (designMaterialOf(id)?.kind === 'logo') ids.add(id); return id; });
  for (const id of ids) {
    if (marks.of.has(id)) continue;
    const blob = await host.assets._getBlob(id).catch(() => null);
    if (!blob) continue;
    const print = MARK + await sha256Hex(new Uint8Array(await blob.arrayBuffer()));
    marks.of.set(id, print);
    // The first system read wins, so a mark the copy already holds stays on the copy's own row.
    if (!marks.rows.has(print)) marks.rows.set(print, id);
  }
  return rewriteAssetRefs(doc, (id) => marks.of.get(id) ?? id) as Rec;
}

const newMarks = (): Marks => ({ of: new Map(), rows: new Map() });

/** Make a copy that follows `parentId`. `follow` narrows the link to those token groups. */
export async function createLinkedCopy(
  host: ManageHost, parentId: string, opts: { label: string; follow?: readonly string[] },
): Promise<DesignSystemRecord> {
  const parent = await host.designSystems.get(parentId);
  const doc = parent ? await headDoc(host, parent) : null;
  if (!parent || !doc) throw new Error(`design systems: nothing to follow (“${parentId}”)`);
  const base = parentView(await fingerprinted(host, doc, newMarks()));
  const copy = await createDesignSystem(host, { label: opts.label, seedFrom: parentId });
  const record: DesignSystemRecord = {
    ...(await host.designSystems.get(copy.id) ?? copy),
    parent: { id: parent.id, label: parent.label, ...(opts.follow ? { follow: [...opts.follow] } : {}), base, takenAt: Date.now() },
  };
  await host.designSystems.put(record);
  return record;
}

/** What the parent has for this copy. Null when it follows nothing, or its parent is gone. */
export async function pendingParentUpdate(host: ManageHost, record: DesignSystemRecord): Promise<ParentUpdate | null> {
  if (!record.parent) return null;
  const parent = await host.designSystems.get(record.parent.id);
  const [local, incoming] = await Promise.all([headDoc(host, record), parent ? headDoc(host, parent) : null]);
  if (!local || !incoming) return null;
  const marks = newMarks();
  const own = await fingerprinted(host, local, marks);
  const update = parentUpdate({ base: record.parent.base, local: own, parent: await fingerprinted(host, incoming, marks), follow: record.parent.follow });
  return { ...update, document: rewriteAssetRefs(update.document, (id) => marks.rows.get(id) ?? id) as Rec };
}

/** Take everything waiting. Returns what was taken, or null when there was nothing. */
export async function takeParentUpdate(host: ManageHost & InstallTokensHost, id: string): Promise<ParentUpdate | null> {
  const taken = await withLogoHeadLock(async () => {
    const record = await host.designSystems.get(id);
    const update = record ? await pendingParentUpdate(host, record) : null;
    if (!record?.parent || !update || update.state === 'current') return null;
    // The document goes first. If the record write then fails, the next look compares again and finds nothing new.
    await installUserTokens(host, update.document, { system: id });
    const now = await host.designSystems.get(id) ?? record;
    const parent = await host.designSystems.get(record.parent.id);
    await host.designSystems.put({ ...now, parent: { ...record.parent, label: parent?.label ?? record.parent.label, base: update.base, takenAt: Date.now() } });
    return { record, update };
  });
  if (!taken) return null;
  // A new mark arrives on the parent's row. The copy gets a row of its own, as it did when it was made.
  await ownLogosOf(host, taken.record).catch(() => 0);
  return taken.update;
}

/** Stop following. The copy keeps every value it has. */
export async function stopFollowing(host: ManageHost, id: string): Promise<void> {
  const record = await host.designSystems.get(id);
  if (!record?.parent) return;
  const { parent: _parent, ...rest } = record;
  await host.designSystems.put(rest);
}

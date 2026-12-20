// SPDX-License-Identifier: MPL-2.0
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { buildInputModel, matchesShowIf } from '../../../../engine/src/inputs.ts';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { typeMatches } from '../bridge/assets.ts';
import { acceptsAssetFile, assetFileDetails, acceptedInputFile } from '../lib/asset-open-handoff.ts';
import { tRaw } from '../i18n.ts';
import { choiceDialog } from '../components/confirm-dialog.ts';

/** Resolve a loose Projects file against the asset fields available on a new Batch row. */
export async function chooseSourceAssetField(host: HostV1, sourceId: string, manifest: ToolManifest, selectedKey?: string) {
  const ref = await host.assets.get(sourceId);
  const fields = buildInputModel(manifest);
  const defaults = Object.fromEntries(fields.map(field => [field.id, field.value]));
  const eligible = [];
  for (const field of fields) {
    if (!matchesShowIf(field.showIf, defaults)) continue;
    if (field.type === 'file' && host.assets.bytes && acceptsAssetFile(assetFileDetails(ref), field)) eligible.push(field);
    if (field.type !== 'asset') continue;
    if (!typeMatches(ref.type, field.assetType === 'any' ? undefined : field.assetType)) continue;
    if (field.filter) {
      const matches = await host.assets.query({ ...field.filter, type: ref.type });
      if (!matches.some(asset => asset.id === sourceId)) continue;
    }
    eligible.push(field);
  }
  const name = String(ref.meta?.name || ref.id);
  if (!eligible.length) throw new Error(tRaw('Choose a template with a field that accepts {name}.', { name }));
  const key = selectedKey ?? (eligible.length === 1 ? eligible[0]!.id : await choiceDialog({
    title: tRaw('Choose a field'),
    message: tRaw('Where should {name} appear?', { name }),
    choices: eligible.map(field => ({ id: field.id, label: field.label || field.id })),
  }));
  const field = eligible.find(candidate => candidate.id === key);
  if (!field) return null;
  if (field.type === 'file') {
    const file = await acceptedInputFile(host, ref, field);
    return { key: field.id, value: { batchFileId: sourceId, name: file.name }, name: file.name };
  }
  return { key: field.id, value: ref, name };
}

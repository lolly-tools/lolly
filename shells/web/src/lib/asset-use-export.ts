// SPDX-License-Identifier: MPL-2.0
/** Term notices use the export card's existing sink and never enter the output bytes. */
import type { Runtime } from '../../../../engine/src/runtime.ts';
import type { InputModelItem } from '../../../../engine/src/inputs.ts';
import type { AssetRightsMeta } from '../../../../engine/src/asset-rights.ts';
import { _exportNotice } from '../bridge/export-notice.ts';
import { assetTermNotice } from './asset-permissions.ts';

/** The same asset inputs and block fields used by the runtime's source-credential walk. */
export function assetUseNotices(model: readonly InputModelItem[], at: string): string[] {
  const notices = new Map<string, string>();
  const note = (value: unknown): void => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return;
    const ref = value as { id?: unknown; meta?: AssetRightsMeta };
    if (typeof ref.id !== 'string') return;
    const text = assetTermNotice(ref.id, ref.meta, at);
    if (text) notices.set(ref.id, text);
  };
  for (const input of model) {
    if (input.type === 'asset') note(input.value);
    if (input.type !== 'blocks' || !Array.isArray(input.value)) continue;
    const fields = (input.fields ?? []).filter(field => field.type === 'asset');
    for (const row of input.value) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
      for (const field of fields) note((row as Record<string, unknown>)[field.id]);
    }
  }
  return [...notices.values()];
}

/** Keep permission reporting outside the engine's licence and credential paths. */
export function withAssetUseNotices<T extends Pick<Runtime, 'export' | 'getModel'>>(runtime: T, at: () => string = () => new Date().toISOString()): T {
  const render = runtime.export.bind(runtime);
  runtime.export = async (...args) => {
    for (const notice of assetUseNotices(runtime.getModel(), at())) _exportNotice(notice);
    return render(...args);
  };
  return runtime;
}

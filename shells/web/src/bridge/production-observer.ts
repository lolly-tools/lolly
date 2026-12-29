// SPDX-License-Identifier: MPL-2.0
import { productionInputFacts, sha256Hex, type InputNoticeMap } from '@lolly/engine';
import type { HostV1 } from '@lolly-tools/core/host-v1';

type ProductionWindow = Window & {
  __lollyDownloadNotices?: (toolId: string, digest: string, input: InputNoticeMap) => Promise<void>;
  __lollyProductionInputIds?: unknown;
  __lollyProductionEvidence?: (value: unknown) => Promise<void>;
};
/** Only an automated download observer receives field notices. Never send the model. */
function observeNotices(host: HostV1, toolId: string, read: () => InputNoticeMap): void {
  const sink = (window as ProductionWindow).__lollyDownloadNotices;
  if (typeof sink !== 'function') return;
  const download = host.export.download.bind(host.export);
  host.export.download = async (blob, filename) => {
    try {
      const input = read();
      const digest = Object.keys(input).length ? await sha256Hex(new Uint8Array(await blob.arrayBuffer())) : '';
      await sink(toolId, digest, input);
    } catch { /* A disconnected observer must not prevent the download. */ }
    return download(blob, filename);
  };
}

/** An opted-in render driver receives hashes of selected runtime inputs only. */
export function observeProductionExport(host: HostV1, toolId: string, model: () => readonly { id: string; value: unknown }[], notices?: () => InputNoticeMap): void {
  if (notices) observeNotices(host, toolId, notices);
  const { __lollyProductionInputIds: ids, __lollyProductionEvidence: sink } = window as ProductionWindow;
  if (!Array.isArray(ids) || ids.length > 128 || ids.some(id => typeof id !== 'string' || !id || id.length > 4096) || typeof sink !== 'function') return;
  const requirements = ids.map((id: string) => ({ id, kind: 'input' as const, location: id, expected: '0'.repeat(64) }));
  const render = host.export.render.bind(host.export);
  host.export.render = async (...args) => {
    const inputs = productionInputFacts(model(), { requirements });
    const blob = await render(...args);
    try {
      await sink({ version: 1, toolId, artifactSha256: await sha256Hex(new Uint8Array(await blob.arrayBuffer())), inputs: await inputs });
    } catch { /* A lost observation leaves the required input check unresolved. */ }
    return blob;
  };
}

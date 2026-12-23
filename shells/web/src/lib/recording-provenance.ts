// SPDX-License-Identifier: MPL-2.0
/**
 * What a sound clip cut from a person's recording says about that recording, and what
 * an export that plays such a clip says before and after the export is made.
 *
 * The clip's Content Credential opens the recording and records one edit: the start and
 * end of the cut and the SHA-256 of the recording's bytes. It carries the recording's
 * file name and never its words, its speakers or its folder. The origin of a recording
 * is unknown here, so no digital source type is stated. The speech model that
 * found the passage is not recorded either: that model reads sound and makes
 * none (docs/ai-features.md, "Reading is not making").
 *
 * A credential the recording already has travels whole, as the opened ingredient. One
 * that does not check out is not passed on as good, and the ingredient records the failure.
 */
import type { IngredientCredential, SourceIngredient } from '@lolly-tools/core/host-v1';
import { tRaw } from '../i18n.ts';

const MAX_NAME = 200;
/** Marks a cut step, for the reader below. */
const CUT_SOURCE = 'lolly-recording-cut';

export interface RecordingSource {
  name: string;
  sha256: string;
  ingredient: IngredientCredential | SourceIngredient;
}

/** The file's own name: a folder a File carries in its name is private. */
export function recordingFileName(file: { name: string }): string {
  return (file.name.split(/[\\/]/).pop()?.trim() || 'Recording').slice(0, MAX_NAME);
}

/** Read a recording once, for all of the clips cut from that file. */
export async function recordingSource(file: { name: string; type: string }, bytes: Uint8Array): Promise<RecordingSource> {
  const [{ verifyC2pa, prepareC2paIngredient }, { isExpiredOnly }] = await Promise.all([
    import('../../../../engine/src/c2pa-verify.ts'), import('../../../../engine/src/c2pa-verdict.ts'),
  ]);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource));
  const sha256 = Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
  const name = recordingFileName(file);
  const report = await verifyC2pa(bytes);
  // Lolly's own on-device certificates last days, so an old one is still a good record.
  // The same check fails for a certificate that has not started, and that one is no record.
  const lapsed = isExpiredOnly(report) && Date.parse(report.signer?.notAfter ?? '') < Date.now();
  const own = report.state === 'valid' || lapsed ? prepareC2paIngredient(bytes) : null;
  if (own) return { name, sha256, ingredient: { ...own, title: own.title || name, relationship: 'parentOf' } };
  return { name, sha256, ingredient: {
    credential: 'none', title: name, relationship: 'parentOf', instanceId: `sha256:${sha256}`,
    ...(/^(audio|video)\/[\w.+-]+$/.test(file.type) ? { format: file.type } : {}),
    ...(report.found ? { description: 'This recording has a Content Credential that did not pass the check.' } : {}),
  } };
}

/** The edit step a clip records. */
export function recordingCutStep(source: RecordingSource, cut: { start: number; end: number }): { action: string; description: string; parameters: Record<string, unknown> } {
  const startMs = Math.round(cut.start * 1000), endMs = Math.round(cut.end * 1000);
  const seconds = (ms: number): string => (ms / 1000).toFixed(1);
  return {
    action: 'c2pa.edited',
    description: `Cut from ${source.name}, ${seconds(startMs)} s to ${seconds(endMs)} s`,
    parameters: { source: CUT_SOURCE, recording: source.name, sha256: source.sha256, startMs, endMs },
  };
}

/** The recordings in the cut steps of a credential, each once. */
export function recordingsCut(steps: readonly { parameters?: unknown }[] | undefined): string[] {
  const names = new Set<string>();
  for (const { parameters } of steps ?? []) {
    const read = (key: string): unknown => (parameters instanceof Map ? parameters.get(key) : (parameters as Record<string, unknown> | null | undefined)?.[key]);
    const name = read('recording');
    if (read('source') === CUT_SOURCE && typeof name === 'string' && name) names.add(name.slice(0, MAX_NAME));
  }
  return [...names];
}

/** The recordings in an asset's stored credential. */
export async function recordingsOfAsset(host: { assets: { credential?(id: string): Promise<{ store: Uint8Array } | null | undefined> } }, id: string): Promise<string[]> {
  const held = await host.assets.credential?.(id);
  return held ? recordingsCut((await import('../../../../engine/src/c2pa-extract.ts')).collectActionChain(held.store)) : [];
}

const quoted = (names: readonly string[]): string => names.map((n) => `“${n}”`).join(', ');

export const recordingNoteLine = (names: readonly string[]): string =>
  tRaw('Content Credentials will record {names} as a source.', { names: quoted(names) });

/** What the delivered file was found to record, and what it was not. */
export function recordingRecordLines(promised: readonly string[], recorded: readonly string[]): { found: string | null; missing: string | null } {
  const found = promised.filter((n) => recorded.includes(n)), missing = promised.filter((n) => !recorded.includes(n));
  return {
    found: found.length ? tRaw('Content Credentials record {names} as a source.', { names: quoted(found) }) : null,
    missing: missing.length ? tRaw('Content Credentials do not record {names}.', { names: quoted(missing) }) : null,
  };
}

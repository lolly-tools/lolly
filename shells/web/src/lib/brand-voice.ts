// SPDX-License-Identifier: MPL-2.0
/**
 * The active design system's voice, for the surfaces that show suggestions (plan 440):
 * the tool sidebar and the batch sheet. A design system without one costs a read of the
 * token document and nothing else: the checker is fetched only when there is a voice.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import type { VoiceFinding, VoiceInputSpec } from '../../../../engine/src/brand-voice.ts';
import { TOKEN_EXT } from '../../../../engine/src/token-ext.ts';
import { tRaw } from '../i18n.ts';

export interface VoiceChecker {
  /** Findings for one value, or none when the field does not hold writing. */
  check(spec: VoiceInputSpec, value: unknown): VoiceFinding[];
  apply(text: string, finding: VoiceFinding): string | null;
  /** Names written one way in every language. */
  names: readonly string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

export async function loadVoiceChecker(host: Pick<HostV1, 'tokens'>): Promise<VoiceChecker | null> {
  try {
    const doc = (await host.tokens?.snapshot?.())?.document;
    const vendor = isRecord(doc) && isRecord(doc.$extensions) ? doc.$extensions[TOKEN_EXT] : undefined;
    if (!isRecord(vendor) || vendor.voice === undefined) return null;
    const engine = await import('../../../../engine/src/brand-voice.ts');
    const { voice } = engine.brandVoiceOf(doc);
    if (!voice) return null;
    return {
      check: (spec, value) => (engine.voiceReads(spec, value) ? engine.checkBrandVoice(value, voice) : []),
      apply: (text, finding) => engine.applyVoiceFinding(text, finding, voice),
      names: voice.names ?? [],
    };
  } catch {
    return null; // A suggestion is never worth an error.
  }
}

/** The finding in a few words: “login → sign in”. The design system's reason is in `reason`. */
export function voiceText({ messageKey, params }: VoiceFinding): string {
  return messageKey === 'avoid' ? tRaw('Avoid “{found}”', params)
    : messageKey === 'sentence' ? tRaw('{count} words, limit {max}', params)
      : `${params.found} → ${params.use}`;
}

type VoiceInput = VoiceInputSpec & { id: string; fields?: unknown };

/** A block field's declaration with the text its row opened with, which is sample text like a single field's default. What is personal about the block is personal in each field. */
export function blockFieldSpec(input: VoiceInputSpec, index: number, field: Record<string, unknown>): VoiceInputSpec {
  const row: unknown = Array.isArray(input.default) ? input.default[index] : undefined;
  return {
    ...field, sharePrivacy: field.sharePrivacy ?? input.sharePrivacy, bindToProfile: field.bindToProfile ?? input.bindToProfile,
    default: isRecord(row) ? row[String(field.id)] ?? field.default : field.default,
  };
}

/** Every finding in a set of input values, once per wording. Block rows are read field by field. */
export function voiceFindingsIn(checker: VoiceChecker, inputs: readonly VoiceInput[], values: Readonly<Record<string, unknown>>): VoiceFinding[] {
  const found = new Map<string, VoiceFinding>();
  const read = (spec: VoiceInputSpec, value: unknown): void => {
    for (const finding of checker.check(spec, value)) {
      const key = `${finding.code} ${voiceText(finding)}`;
      if (!found.has(key)) found.set(key, finding);
    }
  };
  for (const input of inputs) {
    const value = values[input.id];
    if (input.type === 'text' || input.type === 'longtext') read(input, value);
    if (input.type !== 'blocks' || !Array.isArray(value) || !Array.isArray(input.fields)) continue;
    value.forEach((row, index) => {
      if (isRecord(row)) for (const field of input.fields as unknown[]) if (isRecord(field)) read(blockFieldSpec(input, index, field), row[String(field.id)]);
    });
  }
  return [...found.values()];
}

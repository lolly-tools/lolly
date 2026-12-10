// SPDX-License-Identifier: MPL-2.0
// A tool as a file: the gallery hands one over when a card is carried out of the window.
import { ENGINE_VERSION } from '@lolly/engine';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { LOLLY_EXT, lollyFileStem } from './lolly-file-type.ts';
import { t, tRaw } from '../i18n.ts';

/** The name the file will carry, known before anything is packed. */
export function toolLollyFilename(name: string): string {
  return `${lollyFileStem(name)}${LOLLY_EXT}`;
}

/**
 * Pack one catalog tool as a `.lolly` that carries its own files, so the file opens on
 * a device that lacks the tool. Built by the same packer as every other `.lolly`.
 */
export async function buildToolLolly(host: HostV1, toolId: string, name?: string): Promise<{ blob: Blob; filename: string }> {
  const [{ getTool }, { resolveToolBundle }, { buildLollyFile, creatorFromProfile }] = await Promise.all([
    import('../bridge/tool-loader.ts'), import('./tool-bundle.ts'), import('./lolly-pack.ts'),
  ]);
  const { manifest } = await getTool(toolId);
  const tool = await resolveToolBundle(toolId, manifest);
  if (!tool) throw new Error('tool-not-found');
  const appVersion = `Lolly ${ENGINE_VERSION}`;
  const profile = await host.profile.get().catch(() => null);
  const { blob, filename } = await buildLollyFile({
    kind: 'tool',
    session: null,
    toolId,
    toolVersion: manifest.version != null ? String(manifest.version) : undefined,
    name: name || String((manifest as { name?: unknown }).name ?? toolId),
    userAssets: [],
    tool,
    creator: creatorFromProfile(profile, { appVersion }),
    appVersion,
    engineVersion: ENGINE_VERSION,
  });
  return { blob, filename };
}

/** Pack the tool and hand the file to the shell's ordinary save path. */
export async function saveToolLolly(host: HostV1, toolId: string, name?: string): Promise<string> {
  const { blob, filename } = await buildToolLolly(host, toolId, name);
  await host.export.download(blob, filename);
  return filename;
}

/**
 * What a browse grid offers when a card is carried out of the window: the line the card
 * shows out there, and the save that follows a release. `nameOf` answers undefined for
 * a card with no file to give. Both strings reach text sinks only.
 */
export function toolDragOut(host: HostV1, nameOf: (ref: string) => string | undefined, announce: (message: string) => void) {
  return {
    label(ref: string): string | null {
      const name = nameOf(ref);
      return name ? tRaw('Drop to save {file}', { file: toolLollyFilename(name) }) : null;
    },
    drop(ref: string): void {
      void saveToolLolly(host, ref, nameOf(ref))
        .then((file) => announce(tRaw('Saved {file}', { file })), () => announce(t('Could not save the file')));
    },
  };
}

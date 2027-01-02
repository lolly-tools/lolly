// SPDX-License-Identifier: MPL-2.0
import { onPreviewReset } from './preview-scope.ts';
/**
 * Covers baked at build time, so a first visit paints without rendering anything.
 *
 * `scripts/build-gallery-covers.ts` runs each profile's gallery and saves the first cover
 * of every tool, per theme, with a hash of the exact context it drew them in. A visitor in
 * that same context (the pack's design system, no colourway, no personal details) gets the
 * file. Anyone else, a stale tool version, or a missing file falls through to the live
 * render, so this can only change the timing, never what a cover shows.
 */
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { instanceFetch, instancePath } from './instance.ts';
import { decodeInstanceImage } from './instance-image.ts';
import { previewDeadline } from './preview-deadline.ts';
import { previewContextDigest } from './preview-recipe.ts';
import { newWorkTokenSelection, type ColourwaySeedHost } from './colourway-seed.ts';

export const COVERS_MANIFEST_PATH = '/catalog/previews/covers.json';

interface BakedCoverFile { templateId?: string; file: string }

export interface BakedCoverManifest {
  v: 1;
  /** What the bake was drawn from, for scripts/validate-catalog.ts. The gallery does not read this. */
  source?: { fingerprint: string };
  /** Context hash to the theme it was baked in. */
  contexts: Record<string, string>;
  covers: Record<string, { version: string } & Record<string, BakedCoverFile | string>>;
}

/** The file for this tool's first look in this context, or null to render it live. */
export function pickBakedCover(
  manifest: BakedCoverManifest | null | undefined,
  contextHash: string,
  tool: { id: string; version?: string },
  index: number,
  templateId?: string,
): string | null {
  if (manifest?.v !== 1) return null;
  const theme = manifest.contexts?.[contextHash];
  const entry = theme ? manifest.covers?.[tool.id] : undefined;
  if (!theme || !entry || entry.version !== tool.version) return null;
  const baked = entry[theme];
  if (!baked || typeof baked === 'string') return null;
  // A theme can hide earlier looks, so a template is matched by id. A default look has no id.
  return templateId ? (baked.templateId === templateId ? baked.file : null) : (index === 0 && !baked.templateId ? baked.file : null);
}

/** A short hash of the context signature, so the manifest never carries the tokens. */
export async function coverContextHash(signature: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(signature));
  return [...new Uint8Array(digest)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('');
}

let manifestPromise: Promise<BakedCoverManifest | null> | null = null;
onPreviewReset(() => { manifestPromise = null; });
function loadManifest(): Promise<BakedCoverManifest | null> {
  if (!manifestPromise) {
    const attempt = instanceFetch(instancePath(COVERS_MANIFEST_PATH))
      .then((r) => (r.ok ? r.json() as Promise<BakedCoverManifest> : null))
      .catch(() => null);
    manifestPromise = attempt;
    void attempt.then((value) => {
      if (!value && manifestPromise === attempt) manifestPromise = null;
    });
  }
  return manifestPromise;
}

/** Decoded before it is offered, so a missing file falls back to a live render. */
async function decodes(url: string): Promise<boolean> {
  try {
    await previewDeadline(decodeInstanceImage(new Image(), url), 15_000);
    return true;
  } catch {
    return false;
  }
}

/** The build script reads the context from here, and skips any file already baked. */
declare global {
  // Set by scripts/build-gallery-covers.ts, which needs the hash a bake is drawn under.
  var __lollyBakeCovers: boolean | undefined;
  var __lollyCoverContext: string | undefined;
}

/** The baked files that fit one visitor's context, read once for a whole gallery paint. */
export interface BakedCoverSet {
  /** Neutral artwork for this same pack while a personal picture is pending. */
  standIn?: boolean;
  /** The address of this look's baked file, or null to render the look live. */
  fileFor(tool: { id: string; version?: string }, index: number, templateId?: string): string | null;
}

/**
 * Resolve the visitor's context once: one token read, one hash and one manifest. A gallery
 * paint asks this before it queues any render, so a baked cover is a plain image the
 * browser loads by itself and never waits its turn behind a live render. A gallery may
 * also ask for a temporary cover. Only personal details and the user's choice of
 * colourway may differ. The design system, its tokens and the theme must still match.
 * A recipe lookup never opts in, so the stand-in cannot become a final cache entry.
 */
export async function bakedCoverSet(host: Pick<HostV1, 'tokens' | 'profile'>, allowStandIn = false): Promise<BakedCoverSet | null> {
  if (typeof Image === 'undefined' || typeof crypto === 'undefined' || !crypto.subtle) return null;
  try {
    const colourway = await newWorkTokenSelection(host as ColourwaySeedHost);
    if (colourway && !allowStandIn) return null;
    // The same digest the preview store keys live renders by (lib/preview-recipe.ts),
    // computed once per token set: coverContextHash(previewContextSignature(host)).
    let hash = await previewContextDigest(host);
    if (globalThis.__lollyBakeCovers) { globalThis.__lollyCoverContext = hash; return null; }
    const manifest = await loadManifest();
    if (manifest?.v !== 1) return null;
    const standIn = !!colourway || !manifest.contexts?.[hash];
    if (standIn) {
      if (!allowStandIn) return null;
      hash = await previewContextDigest({ tokens: host.tokens });
      if (!manifest.contexts?.[hash]) return null;
    }
    return {
      standIn,
      fileFor(tool, index, templateId) {
        const file = pickBakedCover(manifest, hash, tool, index, templateId);
        return file ? instancePath(file) : null;
      },
    };
  } catch {
    return null;
  }
}

export async function bakedCover(
  host: Pick<HostV1, 'tokens' | 'profile'>,
  tool: { id: string; version?: string },
  index: number,
  templateId?: string,
): Promise<string | null> {
  const url = (await bakedCoverSet(host))?.fileFor(tool, index, templateId);
  return url && await decodes(url) ? url : null;
}

// SPDX-License-Identifier: MPL-2.0
/** Read and save the files for one pin. Load this code only when pinning or refreshing. */
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import { currentLang } from '../i18n.ts';
import { instanceFetch, instancePath } from './instance.ts';
import { looksLikeHtmlDocumentBytes } from '../bridge/tool-file-guard.ts';

/** Sibling text templates the loader fetches per declared data format. */
const TEXT_TEMPLATE_EXTS = ['ics', 'vcf', 'csv', 'md'] as const;

/**
 * Catalog asset ids a manifest references statically: asset-input defaults,
 * colour-input palettes, and block asset-field defaults/entries. User uploads
 * (user/…) already live on-device; presentation modifiers (?theme= / ?treatment=)
 * resolve from the base asset's bytes, so only the base id is collected. Assets
 * picked at runtime (picker queries) or held in saved sessions are covered by
 * the session-refs prune path instead.
 */
export function collectManifestAssetIds(manifest: ToolManifest): string[] {
  const ids = new Set<string>();
  const add = (v: unknown): void => {
    if (typeof v !== 'string' || !v || v.startsWith('user/')) return;
    const base = v.split('?')[0];
    if (base) ids.add(base);
  };
  for (const input of manifest.inputs ?? []) {
    if (input.type === 'asset') add(input.default);
    if (input.type === 'color') add(input.palette);
    if (input.type === 'blocks') {
      const assetFields = (input.fields ?? []).filter(f => f.type === 'asset');
      for (const f of assetFields) add((f as { default?: unknown }).default);
      if (Array.isArray(input.default)) {
        for (const block of input.default) {
          if (!block || typeof block !== 'object') continue;
          for (const f of assetFields) add((block as Record<string, unknown>)[f.id]);
        }
      }
    }
  }
  return [...ids];
}

/** Fetch one tool file into the pin cache. Returns its byte size; 0 when the
 *  file doesn't exist (optional files); throws when a `required` file fails.
 *  With a remote instance base set (lib/instance.ts) both the fetch AND the
 *  cache key go through instancePath: a remote pin caches the remote bytes
 *  under the remote URL, never poisoning the same-origin keys sw.js serves as
 *  its PIN_CACHE fallback - the trade-off being that remote pins are not
 *  offline-servable (the SW ignores cross-origin requests entirely). */
async function pinFile(cache: Cache, url: string, required: boolean): Promise<number> {
  const fetchUrl = instancePath(url);
  let resp: Response | null = null;
  try { resp = await instanceFetch(fetchUrl); } catch { /* network failure - treated as missing below */ }
  // SPA-fallback guard (same as the tool loader's fetchFile): an HTML body for a
  // non-.html path means the server served the app shell for a missing file. It is
  // decided on CONTENT, never the Content-Type header - Tauri labels unknown-extension
  // text (.md/.ics/.vcf sibling templates) `text/html`, which would refuse to pin them
  // (bridge/tool-file-guard.ts).
  if (!resp?.ok) {
    if (required) throw new Error(`offline pin: failed to fetch ${fetchUrl}`);
    return 0;
  }
  const blob = await resp.blob();
  if (!url.endsWith('.html') && looksLikeHtmlDocumentBytes(new Uint8Array(await blob.slice(0, 512).arrayBuffer()))) {
    if (required) throw new Error(`offline pin: failed to fetch ${fetchUrl}`);
    return 0;
  }
  await cache.put(fetchUrl, new Response(blob, { status: resp.status, statusText: resp.statusText, headers: resp.headers }));
  return blob.size;
}

/** Literal /tools/<id>/assets/… and /tools/<id>/lib/… references in the tool's
 *  own sources. lib/ matters for the tools that ship vendored libraries (d3's
 *  d3.min.js, street-map's leaflet bundle) - before it was matched those pins
 *  only worked offline if the runtime /tools/ cache happened to hold the lib
 *  from an online open. Computed paths (e.g. 3d's '…/assets/' + model + '.glb')
 *  can't be enumerated from the client, so those tools stay partially pinned. */
export function localAssetPaths(toolId: string, sources: Array<string | null>): string[] {
  const ownRe = new RegExp(`/tools/${toolId}/(?:assets|lib)/[\\w./-]+`, 'g');
  const sharedLibRe = /\/tools\/[a-z0-9-]+\/lib\/[\w./-]+/g;
  const found = new Set<string>();
  for (const src of sources) {
    for (const m of src?.match(ownRe) ?? []) found.add(m);
    for (const m of src?.match(sharedLibRe) ?? []) found.add(m);
  }
  return [...found];
}

/** A baked cover is just a picture. Pin the editable starting point behind
 *  the first card in each theme, even if the tool has never been opened. */
export function galleryPinPaths(templates: unknown): string[] {
  if (!Array.isArray(templates)) return [];
  const paths = new Set<string>();
  for (const theme of ['light', 'dark']) {
    const visible = templates.filter(t => t?.id && (!t.galleryTheme || t.galleryTheme === theme));
    const cover = visible.find(t => t.galleryCover === true) ?? visible[0];
    if (typeof cover?.id === 'string' && /^[a-zA-Z0-9_-]+$/.test(cover.id) && !cover.values) {
      paths.add(`templates/${cover.id}.json`);
    }
  }
  return [...paths];
}

export async function pinToolFiles(cache: Cache, toolId: string) {
  const base = `/tools/${toolId}`;

  // The manifest lists which files to save.
  const resp = await instanceFetch(instancePath(`${base}/tool.json`));
  if (!resp.ok || (resp.headers.get('content-type') ?? '').includes('text/html')) {
    throw new Error(`offline pin: no manifest for "${toolId}"`);
  }
  const manifestBlob = await resp.blob();
  await cache.put(instancePath(`${base}/tool.json`), new Response(manifestBlob, { status: resp.status, statusText: resp.statusText, headers: resp.headers }));
  const manifest = JSON.parse(await manifestBlob.text()) as ToolManifest;

  const declared = manifest.render?.formats ?? [];
  const lang = currentLang();
  const wants: Array<[path: string, required: boolean]> = [
    ['template.html', true],
    ['styles.css', false],
    ['SKILL.md', false],
    ['skill.json', false],
  ];
  // A tool that declares hooks and loses them renders wrong output - for a pin
  // that's a hard failure, unlike the loader's silent tryFetch degrade.
  if (manifest.hooks && (manifest.hooks as { module?: boolean }).module !== true) wants.push(['hooks.js', true]);
  for (const ext of TEXT_TEMPLATE_EXTS) {
    if (declared.includes(ext)) wants.push([`template.${ext}`, false]);
  }
  if (lang !== 'en') wants.push([`i18n/${lang}.json`, false]);

  const templates = window.__toolIndex?.tools.find(t => t.id === toolId)?.templates;
  for (const path of galleryPinPaths(templates)) wants.push([path, true]);
  const sizes = await Promise.all(wants.map(([path, required]) => pinFile(cache, `${base}/${path}`, required)));
  let bytes = manifestBlob.size + sizes.reduce((n, s) => n + s, 0);
  let files = 1 + sizes.filter(s => s > 0).length;

  // Tool-local assets referenced literally from the just-pinned sources.
  const readBack = async (path: string): Promise<string | null> => {
    const r = await cache.match(instancePath(`${base}/${path}`));
    return r ? r.text() : null;
  };
  const sources = await Promise.all([readBack('template.html'), readBack('styles.css'), readBack('hooks.js')]);
  const skillSource = await readBack('skill.json');
  if (skillSource) {
    try {
      const { isToolSkillReference } = await import('@lolly-tools/core/tool-skill-v1');
      const references = JSON.parse(skillSource).references;
      if (Array.isArray(references) && references.length <= 16) {
        for (const path of references) {
          if (typeof path !== 'string' || !isToolSkillReference(path)) continue;
          const size = await pinFile(cache, `${base}/${path}`, true);
          bytes += size;
          if (size > 0) files++;
        }
      }
    } catch { /* optional guidance can be generated from the pinned manifest */ }
  }
  const localSizes = await Promise.all(localAssetPaths(toolId, sources).map(url => pinFile(cache, url, false)));
  bytes += localSizes.reduce((n, s) => n + s, 0);
  files += localSizes.filter(s => s > 0).length;

  const assetIds = collectManifestAssetIds(manifest);
  return { manifest, bytes, files, assetIds };
}

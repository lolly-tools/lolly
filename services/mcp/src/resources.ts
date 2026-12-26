// SPDX-License-Identifier: MPL-2.0
/**
 * MCP resources - read-only brand context so an agent can be on-brand instead of
 * guessing: the catalog, per-tool docs, brand assets, and design tokens.
 * See plans/77-mcp-server.md section 3.2.
 */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { designBrief } from '../../../engine/src/design-brief.ts';
import { colourRolesBrief, type BriefColourRoles } from '../../../engine/src/colour-roles.ts';
import type { ColorSwatch } from '@lolly-tools/core/host-v1';
import { briefCatalogSummary, readProfileBriefCatalog, readProfileTokenDocument } from '@lolly-tools/node-shell/design-brief';
import { exportProfileBrandSkill, listProfileBrandSkills, profileBrandSkillCoverage, readProfileBrandSkill } from '@lolly-tools/node-shell/brand-skills';
import { isHostedServer } from './rebrand.ts';
import { isPublicBrandSkillAsset } from '@lolly-tools/core/brand-skill-v1';
import { createTokenSet, pickHeadAssetId } from '@lolly/engine';
import { assetIndex, contentUrl, REPO_ROOT } from './paths.ts';
import { loadIndex, loadToolCached } from './catalog.ts';
import { toolInputSchema } from './schema.ts';
import { cardResource, resultCardResource } from './chat-card.ts';
import { withHost } from './host.ts';

export interface ResourceContent {
  uri: string;
  mimeType?: string;
  text?: string;
  blob?: string;
}

export const RESOURCES = [
  { uri: cardResource.uri, name: 'Edit in Lolly', mimeType: cardResource.mimeType, _meta: cardResource._meta },
  { uri: resultCardResource.uri, name: 'Lolly Result', mimeType: resultCardResource.mimeType, _meta: resultCardResource._meta },
  { uri: 'lolly://skill', name: 'Lolly skill', description: 'Shared Lolly workflows and design-system setup. Tool guidance is available through lolly://tool/{id}/skill.', mimeType: 'text/markdown' },
  { uri: 'lolly://catalog', name: 'Tool catalog', description: 'The full generated Lolly tool index.', mimeType: 'application/json' },
  { uri: 'lolly://assets', name: 'Brand asset listing', description: 'Every catalog asset id with its type, name, tags and formats - the ids lolly://asset/{id} resolves.', mimeType: 'application/json' },
  { uri: 'lolly://design-context', name: 'Design context', description: 'The effective design system with resolved tokens, recorded source observations, coverage and explicit brand rules, plus the brief: the system\'s own colour words and what each is bound to, approved colour pairings, type per role, logos per surface, icons and their themes, media families, the slide master and machine-checkable house rules. Read-only.', mimeType: 'application/json' },
  { uri: 'lolly://design-system/skills', name: 'Brand skills', description: "The brand's own guidance per discipline (overall brand, photography, motion, iconography and more) as Agent Skills: the index without bodies, plus the baseline Lolly generates from the design brief. Read the overall brand skill before composing. Skills are guidance for brand intent only; house rules are what Lolly checks.", mimeType: 'application/json' },
  { uri: 'lolly://tokens', name: 'Brand design tokens', description: "On-brand colour swatches (DTCG) with names and CMYK, plus the system's own colour words where it declares them, from the design system's edit head - never one of its published versions.", mimeType: 'application/json' },
];

export const RESOURCE_TEMPLATES = [
  { uriTemplate: 'lolly://skill/{path}', name: 'Shared skill reference', description: 'A Markdown or JSON reference from the overall Lolly skill.', mimeType: 'text/markdown' },
  { uriTemplate: 'lolly://tool/{id}/skill', name: 'Tool skill', description: 'Compatible guidance for the actual tool revision in this server profile, including references and version metadata.', mimeType: 'application/json' },
  { uriTemplate: 'lolly://design-system/skill/{name}', name: 'Brand skill', description: "One brand skill as SKILL.md. The brand's body is unchanged; frontmatter metadata says which asset, revision and checksum it is.", mimeType: 'text/markdown' },
  { uriTemplate: 'lolly://design-system/skill/{name}/{path}', name: 'Brand skill file', description: 'A reference of one brand skill, its lolly.json companion, or coverage.json: what the skill says against what Lolly checks.', mimeType: 'application/json' },
  { uriTemplate: 'lolly://tool/{id}', name: 'Tool details', description: 'A tool manifest summary + input JSON Schema + examples.', mimeType: 'application/json' },
  { uriTemplate: 'lolly://tool/{id}/preview', name: 'Tool preview', description: "The tool's committed gallery preview, where one exists: SVG text, or a WebP or PNG blob for a tool whose preview is a picture." },
  { uriTemplate: 'lolly://asset/{id}', name: 'Brand asset', description: 'A catalog asset (logo, palette, font) resolved to bytes.', mimeType: 'application/octet-stream' },
];

interface AssetIndex {
  assets: { id: string; type: string; name?: string; tags?: string[]; formats: { format: string; url: string }[] }[];
}

/**
 * The catalog's HEAD design system: the one `type:'tokens'` asset that is not a
 * published version of another (plans/97 section 6a).
 *
 * A version ships as a child id (`<head>/<slug>`), so the old `.find(a => a.type
 * === 'tokens')` could hand an agent a frozen snapshot as "the brand" purely on
 * index order. The rule comes from the engine, not from here: the web bridge and
 * the CLI apply the same predicate, and an agent that reads different tokens from
 * the ones a render uses is worse than one that reads none.
 *
 * Exported for the MCP suite - the fixture this needs is a two-asset index, which
 * the real catalog (one tokens asset, and thus byte-identical to the old `.find`)
 * cannot supply.
 */
export function headTokensAsset<T extends { id: string; type: string }>(assets: readonly T[]): T | undefined {
  const tokens = assets.filter(a => a.type === 'tokens');
  const headId = pickHeadAssetId(tokens.map(a => a.id));
  return tokens.find(a => a.id === headId);
}

async function tokensResource(uri: string): Promise<ResourceContent> {
  const idx = assetIndex<AssetIndex>();
  const tokenAsset = headTokensAsset(idx.assets);
  if (!tokenAsset) return { uri, mimeType: 'application/json', text: JSON.stringify({ colors: [], note: 'No tokens asset in catalog.' }) };
  const tokenUrl = tokenAsset.formats[0]!.url;
  const tokenPath = contentUrl(tokenUrl);
  if (!tokenPath) throw new Error(`Tokens asset ${tokenAsset.id}: ${tokenUrl} is not in this profile's catalog.`);
  const doc = JSON.parse(await readFile(tokenPath, 'utf8'));
  return { uri, mimeType: 'application/json', text: JSON.stringify(tokensListing(doc), null, 2) };
}

/** What lolly://tokens lists: the swatches, and beside them the design system's own colour words, quoted as data, when it declares some. */
export function tokensListing(doc: unknown): { colors: ColorSwatch[]; colourRoles?: BriefColourRoles } {
  const colourRoles = colourRolesBrief(doc);
  return { colors: createTokenSet(doc).colors(), ...(colourRoles ? { colourRoles } : {}) };
}

function parseDataUrl(url: string): { mime: string; base64: string } | null {
  const m = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(url);
  if (!m) return null;
  return { mime: m[1] || 'application/octet-stream', base64: m[2] ? m[3]! : Buffer.from(decodeURIComponent(m[3]!)).toString('base64') };
}

/** The catalog listing an agent needs to pick a REAL asset id instead of hallucinating one. */
async function assetsListing(uri: string): Promise<ResourceContent> {
  const idx = assetIndex<AssetIndex>();
  // Same listing shape host.assets.query resolves (id/type/name/tags), minus bytes;
  // fetch an individual asset via lolly://asset/{id}.
  // A hosted server never lists an internal brand skill (plan 323).
  const assets = idx.assets.filter(a => !isHostedServer() || isPublicBrandSkillAsset(a)).map(a => ({
    id: a.id, type: a.type,
    ...(a.name ? { name: a.name } : {}),
    tags: a.tags ?? [],
    formats: (a.formats ?? []).map(f => f.format),
  }));
  return { uri, mimeType: 'application/json', text: JSON.stringify({ count: assets.length, assets }, null, 2) };
}

/** The picture types a committed preview takes, and the MIME type each is served as. */
const PREVIEW_TYPES: Record<string, string> = { svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png' };

/**
 * The addresses a tool's committed preview may have, in the order the resource tries them.
 * First the index's own `preview`, which is what the gallery and the picker show: the
 * tool's `card.svg` or `card.png`, or one of the catalog files. Then the catalog's
 * `<id>.svg`, `<id>.webp` and `<id>.png`. The index value counts only when it equals one of
 * those addresses, so nothing read from the index can point the read anywhere else. An
 * HTML card is a page, not a picture, so the catalog file stands in for the card.
 *
 * A signed build (materialize-catalog-delivery.ts) rewrites the index to hashed copies,
 * `/tools/<id>@<hash>/card.svg` and `/catalog/previews/<id>.<hash>.svg`, and keeps the
 * plain files beside them. A hashed value is read as its plain address, which then has
 * to pass the same check.
 */
export function previewCandidates(id: string, indexed: unknown): string[] {
  const catalog = Object.keys(PREVIEW_TYPES).map(ext => `/catalog/previews/${id}.${ext}`);
  const cards = ['svg', 'png'].map(ext => `/tools/${id}/card.${ext}`);
  const plain = typeof indexed === 'string'
    ? indexed
      .replace(/^\/tools\/([a-z0-9-]+)@[0-9a-f]{16}\//, '/tools/$1/')
      .replace(/^(\/catalog\/previews\/[a-z0-9-]+)\.[0-9a-f]{16}(\.[a-z]+)$/, '$1$2')
    : null;
  const first = plain !== null && [...cards, ...catalog].includes(plain) ? [plain] : [];
  return [...new Set([...first, ...catalog])];
}

/** The tool's committed gallery preview, as text for SVG and as base64 for WebP or PNG. */
async function previewResource(uri: string, id: string): Promise<ResourceContent> {
  const entry = (await loadIndex().catch(() => null))?.tools.find(t => t.id === id);
  for (const url of previewCandidates(id, entry?.preview)) {
    // The resolver answers from the profile's catalog and tool roots only.
    const file = contentUrl(url);
    if (!file) continue;
    const mimeType = PREVIEW_TYPES[url.slice(url.lastIndexOf('.') + 1)]!;
    try {
      const bytes = await readFile(file);
      return mimeType === 'image/svg+xml'
        ? { uri, mimeType, text: bytes.toString('utf8') }
        : { uri, mimeType, blob: bytes.toString('base64') };
    } catch { /* try the next candidate */ }
  }
  throw new Error(`No preview for tool: ${id}`);
}

async function assetResource(uri: string, id: string): Promise<ResourceContent> {
  if (isHostedServer() && !isPublicBrandSkillAsset(assetIndex<AssetIndex>().assets.find(a => a.id === id))) throw new Error(`Asset not found: ${id}`);
  return withHost({}, async (_dom, host) => {
    const ref = await host.assets.get(id);
    const parsed = parseDataUrl(ref.url);
    if (!parsed) return { uri, mimeType: 'application/json', text: JSON.stringify({ id: ref.id, type: ref.type, format: ref.format, meta: ref.meta }) };
    if (parsed.mime.startsWith('image/svg') || parsed.mime.startsWith('text/') || parsed.mime === 'application/json') {
      return { uri, mimeType: parsed.mime, text: Buffer.from(parsed.base64, 'base64').toString('utf8') };
    }
    return { uri, mimeType: parsed.mime, blob: parsed.base64 };
  });
}

/**
 * lolly://design-context: the brief `lolly system context --json` prints, built the same
 * way from the same design system `lolly_check` checks against, the content profile's
 * head tokens asset. The CLI's ladder also tries `--file` and the terminal's active
 * system first; this server reads neither, so its `origin` is always the profile (or null
 * when the profile ships no tokens). The raw token document goes in, as the CLI's does:
 * no render-time theme selection is projected into `tokens.$metadata`.
 */
export function designContextResource(uri = 'lolly://design-context'): ResourceContent {
  const tokens = readProfileTokenDocument();
  const catalog = readProfileBriefCatalog({ skillAudience: isHostedServer() ? 'public' : 'all' });
  const origin = tokens ? { kind: 'profile' as const, profile: tokens.profile, tokensAsset: tokens.tokensAsset } : null;
  const brief = designBrief(tokens?.doc ?? null, catalog, { ...(tokens?.label ? { name: tokens.label } : {}), theme: undefined });
  const result = { ...brief, origin, catalog: briefCatalogSummary(catalog) };
  return { uri, mimeType: 'application/json', text: JSON.stringify(result, null, 2) };
}

/**
 * Brand skills (plan 323) from the content profile. A hosted server serves public skills
 * only; a server on the person's own machine reads their pack on disk and serves all of
 * them. Links point at LOLLY_MCP_PUBLIC_ORIGIN when it is set.
 */
async function brandSkillResource(uri: string): Promise<ResourceContent | null> {
  const audience = isHostedServer() ? 'public' as const : 'all' as const;
  if (uri === 'lolly://design-system/skills') {
    const list = listProfileBrandSkills({ audience });
    return { uri, mimeType: 'application/json', text: JSON.stringify(list ?? { skills: [], note: 'No content profile answers.' }, null, 2) };
  }
  const m = /^lolly:\/\/design-system\/skill\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\/(lolly\.json|coverage\.json|references\/[A-Za-z0-9_.-]+))?$/.exec(uri);
  if (!m) return null;
  const name = m[1]!;
  const file = m[2];
  if (file === 'coverage.json') {
    const skill = await readProfileBrandSkill(name, { audience });
    if (!skill) throw new Error(`No brand skill named ${name}.`);
    return { uri, mimeType: 'application/json', text: JSON.stringify({ skill: skill.entry, coverage: profileBrandSkillCoverage(skill), findings: skill.skill.parsed.findings }, null, 2) };
  }
  const origin = process.env.LOLLY_MCP_PUBLIC_ORIGIN?.trim();
  const exported = await exportProfileBrandSkill(name, { audience, mode: 'linked', ...(origin ? { origin } : {}) });
  if (!exported) throw new Error(`No brand skill named ${name}.`);
  const path = file ?? 'SKILL.md';
  const contents = exported.files[path];
  if (typeof contents !== 'string') throw new Error(`The brand skill ${name} has no ${path}.`);
  return { uri, mimeType: path.endsWith('.md') ? 'text/markdown' : path.endsWith('.json') ? 'application/json' : 'text/plain', text: contents };
}

export async function readResource(uri: string): Promise<ResourceContent> {
  if (uri === cardResource.uri) return cardResource;
  if (uri === resultCardResource.uri) return resultCardResource;
  if (uri.startsWith('lolly://design-system/')) {
    const skill = await brandSkillResource(uri);
    if (skill) return skill;
  }
  if (uri === 'lolly://skill') return { uri, mimeType: 'text/markdown', text: await readFile(join(REPO_ROOT, 'skills/lolly/SKILL.md'), 'utf8') };
  const sharedSkillMatch = /^lolly:\/\/skill\/((?:reference|examples)\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.(?:md|json))$/.exec(uri);
  if (sharedSkillMatch) return { uri, mimeType: uri.endsWith('.json') ? 'application/json' : 'text/markdown',
    text: await readFile(join(REPO_ROOT, 'skills/lolly', sharedSkillMatch[1]!), 'utf8') };
  const skillMatch = /^lolly:\/\/tool\/([a-z0-9-]+)\/skill$/.exec(uri);
  if (skillMatch) {
    const tool = await loadToolCached(skillMatch[1]!);
    const skill = await tool.readSkill!();
    return { uri, mimeType: 'application/json', text: JSON.stringify(skill, null, 2) };
  }
  if (uri === 'lolly://catalog') {
    const idx = await loadIndex();
    return { uri, mimeType: 'application/json', text: JSON.stringify(idx, null, 2) };
  }
  if (uri === 'lolly://assets') return assetsListing(uri);
  if (uri === 'lolly://tokens') return tokensResource(uri);
  if (uri === 'lolly://design-context') return designContextResource(uri);

  const previewMatch = /^lolly:\/\/tool\/([a-z0-9-]+)\/preview$/.exec(uri);
  if (previewMatch) return previewResource(uri, previewMatch[1]!);

  const toolMatch = /^lolly:\/\/tool\/([a-z0-9-]+)$/.exec(uri);
  if (toolMatch) {
    const tool = await loadToolCached(toolMatch[1]!).catch(() => null);
    if (!tool) throw new Error(`Tool not found: ${toolMatch[1]}`);
    const m = tool.manifest;
    return {
      uri, mimeType: 'application/json',
      text: JSON.stringify({ id: m.id, name: m.name, description: m.description, status: m.status, formats: m.render.formats, width: m.render.width, height: m.render.height, inputSchema: toolInputSchema(m) }, null, 2),
    };
  }

  const assetMatch = /^lolly:\/\/asset\/(.+)$/.exec(uri);
  if (assetMatch) return assetResource(uri, decodeURIComponent(assetMatch[1]!));

  throw new Error(`Unknown resource: ${uri}`);
}

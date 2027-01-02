// SPDX-License-Identifier: MPL-2.0
/**
 * The agent-facing set beside /info/llms.txt - pure builders, wired in docs/build.ts
 * and pinned by tests/docs-agents.test.ts without building the site:
 *
 *   llms-full.txt          every English docs page in one file, in llms.txt order
 *   agents.md              the short guide for a machine reader: entry points, the URL
 *                          grammar, the three ways to get bytes, the rules that save a
 *                          round trip
 *   openapi.json           the HTTP surface in OpenAPI 3.1: the public GET render route
 *                          with its refusals, the catalog and manifest reads, the MCP
 *                          endpoint's transport and the OAuth discovery documents
 *   well-known-lolly.json  the discovery record, served as /.well-known/lolly.json
 *
 * Each is written under /info/ (the build's one output dir) and aliased to the site
 * root by vercel.json rewrites (ROOT_ALIASES, which the test checks against the real
 * vercel.json). The render-route facts here mirror services/mcp/src/render-get.ts and
 * render.ts; the test holds the format and MIME lists to those modules so the
 * description cannot drift from the code that answers the requests.
 */
import { PENPOT_MIME } from '../engine/src/penpot-file.ts';
import { readLiveRelay } from '../packages/core/src/live-invite-v1.ts';
import { readVersionFacts } from './version-tokens.ts';

export type { Pathway } from './navigation.ts';
import type { Pathway } from './navigation.ts';

export interface AgentPage {
  slug: string;
  title: string;
  pathway: Pathway;
  /** The doored path under /info/ without extension, e.g. `build/ai-agents`. */
  path: string;
  isLanding?: boolean;
}

export interface AgentDocsOpts {
  url: string;
  description: string;
  engineVersion: string;
  pages: AgentPage[];
  /** slug → the page's markdown twin, for every page that has one. */
  mdBySlug: Map<string, string>;
  /** llms.txt section order + labels (the top nav). */
  sections: Array<{ pathway: Pathway; label: string }>;
  /** The full-tier MCP endpoint (a headless browser behind it). */
  mcpFull?: string;
  /** The document collaboration relay offered by this shell build. */
  liveRelay?: string;
}

/** Output filenames under /info/. */
export const AGENT_FILES = {
  llmsFull: 'llms-full.txt',
  agents: 'agents.md',
  openapi: 'openapi.json',
  wellKnown: 'well-known-lolly.json',
  mcpServerCard: 'mcp-server-card.json',
  agentCard: 'agent-card.json',
  instructions: 'agent-instructions.md',
} as const;

/** Root URLs → the /info/ file each serves. vercel.json must carry each as a rewrite. */
export const ROOT_ALIASES: ReadonlyArray<{ source: string; destination: string }> = [
  { source: '/agents.md', destination: `/info/${AGENT_FILES.agents}` },
  { source: '/llms.txt', destination: '/info/llms.txt' },
  { source: '/llms-full.txt', destination: `/info/${AGENT_FILES.llmsFull}` },
  { source: '/openapi.json', destination: `/info/${AGENT_FILES.openapi}` },
  { source: '/.well-known/lolly.json', destination: `/info/${AGENT_FILES.wellKnown}` },
  { source: '/.well-known/mcp/server-card.json', destination: `/info/${AGENT_FILES.mcpServerCard}` },
  { source: '/.well-known/agent-card.json', destination: `/info/${AGENT_FILES.agentCard}` },
  { source: '/.well-known/agent.json', destination: `/info/${AGENT_FILES.agentCard}` },
];

const MCP_FULL_DEFAULT = 'https://mcp.lolly.tools/mcp';
/** The open endpoint's limits, in one sentence, as services/mcp enforces them
 *  (gateway.ts LOLLY_MCP_RPM, usage-budget.ts, render.ts HOSTED_MAX_RASTER_PIXELS). */
const MCP_OPEN_LIMITS = '60 calls a minute per address; a daily compute and data-transfer budget for the whole endpoint (503 with Retry-After to 00:00 UTC once spent); png up to 1600 x 1600 pixels of area; 4.4 MB per answer; rebrand decks up to 100 slides.';
const SOURCE_URL = 'https://github.com/lolly-tools/lolly';

/** The Lolly Work release the docs describe (docs/manifest.json, workImport). */
export const WORK_VERSION = readVersionFacts().work.version;

// The Work and Tools charts have different settings. Pin the Work schema to that release
// so a client validating against it always gets the same contract.
export const HELM_SCHEMAS = {
  tools: 'https://raw.githubusercontent.com/lolly-tools/lolly/main/deploy/helm/values.schema.json',
  sovereign: 'https://raw.githubusercontent.com/lolly-tools/lolly/main/deploy/helm/profiles/sovereign/values.schema.json',
  work: `https://raw.githubusercontent.com/lolly-tools/lolly-work/v${WORK_VERSION}/deploy/helm/values.schema.json`,
} as const;

/**
 * The browser-free formats the public GET render route serves - TIER_A in
 * services/mcp/src/render.ts, plus png for SVG-native tools. Held to that set by the
 * test.
 */
export const RENDER_GET_FORMATS: readonly string[] = [
  'svg', 'emf', 'eps', 'eps-cmyk', 'dxf', 'exr', 'hdr', 'penpot',
  'html', 'md', 'txt', 'json', 'csv', 'ics', 'vcf',
  'srt', 'vtt', 'ttml', 'scc', 'css', 'scss', 'gpl', 'png',
];

/** Content-Type per format - mimeForFormat in services/mcp/src/render.ts (test-pinned). */
export const RENDER_GET_MIME: Readonly<Record<string, string>> = {
  svg: 'image/svg+xml',
  emf: 'application/x-msmetafile',
  eps: 'application/postscript',
  'eps-cmyk': 'application/postscript',
  dxf: 'image/vnd.dxf',
  exr: 'image/x-exr',
  hdr: 'image/vnd.radiance',
  penpot: PENPOT_MIME,
  html: 'text/html',
  md: 'text/markdown',
  txt: 'text/plain',
  json: 'application/json',
  csv: 'text/csv',
  ics: 'text/calendar',
  vcf: 'text/vcard',
  srt: 'text/plain',
  vtt: 'text/vtt',
  ttml: 'application/ttml+xml',
  scc: 'text/plain',
  css: 'text/css',
  scss: 'text/x-scss',
  gpl: 'text/plain',
  png: 'image/png',
};

/** Served with `; charset=utf-8` - isTextFormat in services/mcp/src/render.ts (test-pinned). */
export const RENDER_GET_TEXT: readonly string[] = [
  'svg', 'html', 'md', 'txt', 'json', 'csv', 'ics', 'vcf', 'eps', 'eps-cmyk', 'dxf',
  'srt', 'vtt', 'ttml', 'scc', 'css', 'scss', 'gpl',
];

/**
 * Byte-stable on the render route - the set docs/mcp.md "Reproducibility" promises.
 * Not on the list: ics (a required DTSTAMP), penpot (the archive records its creation
 * time), and exr/hdr/html, which are deterministic in content but not promised byte
 * for byte.
 */
export const RENDER_GET_BYTE_STABLE: readonly string[] = ['svg', 'emf', 'eps', 'eps-cmyk', 'dxf', 'md', 'txt', 'json', 'csv', 'vcf', 'png'];

export const MCP_TOOLS: readonly string[] = [
  'lolly_compile', 'lolly_inspect', 'lolly_measure', 'lolly_validate', 'lolly_diff', 'lolly_package',
  'lolly_list_tools', 'lolly_describe_tool', 'lolly_build_url', 'lolly_render',
  'lolly_transform', 'lolly_rebrand', 'lolly_read', 'lolly_check', 'lolly_measure_text', 'lolly_compose', 'lolly_inspect_tokens', 'lolly_resolve_intent', 'lolly_bom', 'lolly_unpack',
  'lolly_scaffold_tool', 'lolly_check_tool', 'lolly_make_tool', 'lolly_draw_icon', 'lolly_redact', 'lolly_verify',
  'lolly_chat_edit', 'lolly_look', 'lolly_sample_color', 'lolly_trace_edges',
];

export const MCP_RESOURCES: readonly string[] = [
  'ui://lolly/chat-edit.html', 'ui://lolly/card.html', 'lolly://catalog', 'lolly://assets', 'lolly://tokens', 'lolly://design-context',
  'lolly://skill', 'lolly://skill/{path}', 'lolly://tool/{id}/skill',
  'lolly://tool/{id}', 'lolly://tool/{id}/preview', 'lolly://asset/{id}',
  'lolly://design-system/skills', 'lolly://design-system/skill/{name}', 'lolly://design-system/skill/{name}/{path}',
];

/** The reserved query keys an agent meets first; the whole set is documented in url-mode. */
const RESERVED_SHORTLIST = [
  'format', 'export', 'copy', 'width', 'w', 'height', 'h', 'unit', 'dpi', 'profile',
  'bleed', 'marks', 'password', 'filename', 'output', '_v', 'slot', 'full', 'lang', 'z',
];

function pagePath(o: AgentDocsOpts, slug: string): string {
  return o.pages.find((p) => p.slug === slug)?.path ?? slug;
}

/** https://host/info/<path>.md for a docs page. */
function twinUrl(o: AgentDocsOpts, slug: string): string {
  return `${o.url}/info/${pagePath(o, slug)}.md`;
}

// ── llms-full.txt ─────────────────────────────────────────────────────────────

export function buildLlmsFullTxt(o: AgentDocsOpts): string {
  const ordered: AgentPage[] = [];
  const landing = o.pages.find((p) => p.isLanding && o.mdBySlug.has(p.slug));
  if (landing) ordered.push(landing);
  for (const { pathway } of o.sections) {
    for (const p of o.pages) {
      if (p.isLanding || p.pathway !== pathway || !o.mdBySlug.has(p.slug)) continue;
      ordered.push(p);
    }
  }
  const body = ordered.map((p) => {
    const md = o.mdBySlug.get(p.slug)!.trimEnd();
    // A twin opens with its own H1 (the page title); only a twin without one gets
    // the title added, so no page is headed twice.
    const heading = /^#\s/.test(md) ? [] : [`# ${p.title}`, ''];
    return [
      `Source: ${twinUrl(o, p.slug)}`,
      `Page: ${o.url}/info/${p.path}.html`,
      '',
      ...heading,
      md,
      '',
    ].join('\n');
  });
  return [
    '# Lolly & Lolly Work - full documentation',
    '',
    `> ${o.description}`,
    '',
    `Every English docs page in one file, in the order ${o.url}/llms.txt lists them.`,
    'Each section opens with the page title, the URL of its markdown twin and the URL of',
    `the HTML page. Engine ${o.engineVersion}. The short guide for agents is ${o.url}/agents.md.`,
    '',
    '---',
    '',
    body.join('\n---\n\n'),
  ].join('\n');
}

// ── agents.md ─────────────────────────────────────────────────────────────────

export function buildAgentsMd(o: AgentDocsOpts): string {
  const u = o.url;
  const mcpFull = o.mcpFull ?? MCP_FULL_DEFAULT;
  const formats = RENDER_GET_FORMATS.filter((f) => f !== 'png').map((f) => `\`${f}\``).join(', ');
  return `# Lolly for agents

Lolly turns a URL into a finished, on-brand file. A tool is a manifest, a template and
optional hooks - data, not code - and every input a tool takes is a query parameter.
Build the URL and you have built the asset: the same parameters render the same file in
the browser, on the desktop, in the terminal and over MCP. Engine ${o.engineVersion}.

This page is the short version for a machine reader. The full docs live at ${u}/info/
and every page there has a markdown twin at the same path with \`.md\` in place of \`.html\`.

## Entry points

| What | Where |
|---|---|
| Introduce Lolly to people | ${u}/info/ |
| This page | ${u}/agents.md |
| Docs index (llms.txt) | ${u}/llms.txt |
| Every docs page in one file | ${u}/llms-full.txt |
| Discovery record (JSON) | ${u}/.well-known/lolly.json |
| MCP server card (JSON) | ${u}/.well-known/mcp/server-card.json |
| A2A agent card (JSON) | ${u}/.well-known/agent-card.json |
| Legacy A2A agent card alias | ${u}/.well-known/agent.json |
| Agent skill (SKILL.md) | ${u}/info/skills/lolly/SKILL.md |
| HTTP surface (OpenAPI 3.1) | ${u}/openapi.json |
| Lolly Work overview and evaluation | ${twinUrl(o, 'work-status')} |
| Lolly Work /api/v1 reference | ${twinUrl(o, 'work-api')} |
| Fixed token counts and reproduction steps | ${u}/info/mcp-tokens.json |
| Lolly Work ${WORK_VERSION} Helm values schema | ${HELM_SCHEMAS.work} |
| Lolly Tools Helm values schema | ${HELM_SCHEMAS.tools} |
| Sovereign profile values schema | ${HELM_SCHEMAS.sovereign} |
| Policy and contract JSON Schemas | ${SOURCE_URL}/tree/main/schemas |
| Format claims | ${u}/info/capabilities.json |
| Tool catalog (generated index) | ${u}/catalog/tools/index.json |
| One tool's manifest | ${u}/tools/{id}/tool.json |
| Sitemap | ${u}/info/sitemap.xml |

Fetch the catalog index once to learn the tool ids, then a manifest for the inputs.
Do not guess parameter names.

## Choose the right surface

The canonical entrance for Lolly and Lolly Work is ${u}/info. The six sections cover
getting started, creation, automation, organisation management, operations and trust.

- Use the public render MCP and the \`lolly\` creative CLI to make files from tools.
- A Work document invitation grants scoped access to a document on the inviter's instance:
  ${twinUrl(o, 'work-document-agents')}. It does not grant infrastructure access.
- The \`lw\` CLI administers a Lolly Work instance with its own authenticated permissions:
  ${twinUrl(o, 'work-cli')}. Instance setup: ${twinUrl(o, 'work-install')}.
- Content profiles and brand configuration: ${twinUrl(o, 'configuration')}.
  Lolly Work server configuration: ${twinUrl(o, 'work-configuration')}.
- Packaged Work help is pinned to that installation's selected documentation revision.
  Check the installed server version before applying instructions from a newer guide.

## A URL is the API

\`\`\`
${u}/#/tool/{id}?{input}={value}&{input}={value}&format={ext}&export
\`\`\`

- Every key that is not reserved is a tool input, named by its manifest \`id\` (or its
  shorter \`urlKey\`).
- Reserved keys control output: ${RESERVED_SHORTLIST.map((k) => `\`${k}\``).join(', ')}.
  \`export\` and \`copy\` are presence flags (download or copy on load), \`_v\` pins the
  tool version and \`z\` is a packed query. The complete set with meanings:
  ${twinUrl(o, 'url-mode')}
- Unknown keys are ignored and bad values fall back to defaults, so validate against the
  manifest before you emit a link.

## Getting bytes

1. **Hot-link render, no auth.** \`GET ${u}/tool/{id}.{ext}?{inputs}\` answers with the
   file for the browser-free formats - ${formats} - plus \`png\` for SVG-native tools.
   Tools with status \`official\` or \`community\` only; Content Credentials are off so the
   bytes are cacheable (a strong ETag, a day at the CDN); renders are rate-limited per
   address. The route is per deployment and live on lolly.tools; an operator
   switches it off with \`LOLLY_DISABLE_RENDER_GET=1\`. A \`404\` means the tool
   is not public there or the route is off; a
   \`400\` gives the reason (a browser-tier format, an output bound, a query over 4096
   characters). Full contract: ${u}/openapi.json
2. **MCP.** \`${u}/api/mcp\` is open to anyone with no token: the browser-free tier
   (vector, data, and \`png\` for SVG-native tools), limited to 60 calls a minute per
   address and by a daily budget for the whole endpoint (\`503\` with \`Retry-After\` to
   00:00 UTC once spent). \`${mcpFull}\` renders every format a tool declares (a
   headless browser sits behind it) and takes a bearer token from the operator, or an
   OAuth 2.1 flow with dynamic client registration. For HTML-layout tools, large files
   or heavy automation, run the CLI from ${SOURCE_URL}. Tools:
   ${MCP_TOOLS.map((t) => `\`${t}\``).join(', ')}. Resources:
   ${MCP_RESOURCES.map((r) => `\`${r}\``).join(', ')}. The intended flow is list, describe,
   render, and verify when you need to prove a file is an untouched export.
3. **CLI.** \`lolly {id} --{input}={value} --export={ext} --output={file}\` is the same
   parameter table with \`--\` in front; in a source checkout, \`pnpm run cli {id} ...\`.
   Vector and data formats need nothing installed. Raster, PDF and video run in a scoped
   headless browser (\`lolly install-browser\`), one render path with the app.

## Rules that save a round trip

- Read the manifest. Formats are per tool; only request one the tool declares.
- Asset inputs take catalog ids. Read \`lolly://assets\` (or the catalog index) first and
  never invent an id.
- Pin \`_v\` in automation so a tool update cannot change your output.
- Byte-stable: ${RENDER_GET_BYTE_STABLE.filter((f) => f !== 'png').map((f) => `\`${f}\``).join(', ')} and
  \`png\` from an SVG-native tool. Not byte-stable: \`pdf\` (creation dates), \`ics\` (a
  required DTSTAMP), \`penpot\` (the archive records its creation time), everything the browser tier paints (\`jpg\`, \`webp\`, HTML-layout
  \`png\`, \`gif\`, \`apng\`, \`webm\`, \`mp4\`) and anything carrying a Content Credential,
  which is signed with a fresh timestamp each time.
- Exports from the app and from \`lolly_render\` carry Content Credentials (C2PA) by
  default; the hot-link route never does. \`lolly_verify\` and \`lolly validate --json\`
  read them back with one shared verdict vocabulary.
- Tools with status \`experimental\` watermark their exports.
- To rebuild a deck in Design, read \`lolly://design-context\` for the brief, call
  \`lolly_read\` for the source deck's text, notes and pictures, lay the slides out
  from the slide master with \`lolly_compose\` (\`mode: "suggest"\` drafts the spec),
  and finish with \`lolly_check\`: one findings list, each finding with a stable code
  and a layer id. Composed slides keep their master bindings, so their PowerPoint
  export has real slide layouts and placeholders.
- Design rows may carry authoring keys (\`$in\` for artboard coordinates, \`$style\` for
  the brief's text styles, \`$points\` or \`$d\` for paths, \`$stack\`, \`$grid\` and
  \`$table\` for layouts), lowered to plain layers before anything runs.
  \`lolly_measure_text\` says where a text box's lines break before you place the box,
  and \`lolly_package\` writes a \`.lolly\` the app reopens with its pictures.
- A link's inputs are public by construction. Put no secrets in one.
- Uploads never travel in a URL. Device-local files are for the app, \`lolly_transform\`
  and the CLI.

## Read next

- Driving Lolly from an agent: ${twinUrl(o, 'ai-agents')}
- Collaborating with agents (for creators and teams): ${twinUrl(o, 'collaborating-with-agents')}
- Writing a tool as an agent: ${twinUrl(o, 'agents-make-tools')}
- The MCP server: ${twinUrl(o, 'mcp')}
- URL mode, the whole parameter table: ${twinUrl(o, 'url-mode')}
- The CLI: ${twinUrl(o, 'cli')}
- File formats, one page each: ${u}/info/formats/
- File conversions, one page each: ${u}/info/convert/
- Author a tool: ${twinUrl(o, 'authoring-tools')}
- Source: ${SOURCE_URL} (MPL-2.0)
`;
}

// ── openapi.json ──────────────────────────────────────────────────────────────

export function buildOpenApi(o: AgentDocsOpts): Record<string, unknown> {
  const u = o.url;
  const mcpFull = o.mcpFull ?? MCP_FULL_DEFAULT;
  const renderContent: Record<string, unknown> = {};
  for (const f of RENDER_GET_FORMATS) {
    const mime = RENDER_GET_MIME[f]!;
    renderContent[mime] ??= { schema: RENDER_GET_TEXT.includes(f) ? { type: 'string' } : { type: 'string', format: 'binary' } };
  }
  const errorResponse = (description: string) => ({
    description,
    content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
  });
  const dim = (name: string, description: string) => ({
    name, in: 'query', required: false, description, schema: { type: 'number', exclusiveMinimum: 0 },
  });
  const renderParameters = [
    { name: 'id', in: 'path', required: true, description: 'The tool id, as listed in /catalog/tools/index.json.', schema: { type: 'string', pattern: '^[a-z0-9][a-z0-9-]*[a-z0-9]$' } },
    { name: 'ext', in: 'path', required: true, description: 'The output format. png is served for SVG-native tools only.', schema: { type: 'string', enum: [...RENDER_GET_FORMATS] } },
    dim('width', 'Output width in `unit` (alias `w`). Physical units convert at `dpi`; the result may not exceed 10000 px.'),
    dim('height', 'Output height in `unit` (alias `h`).'),
    { name: 'unit', in: 'query', required: false, description: 'The unit width and height are given in.', schema: { type: 'string', enum: ['px', 'mm', 'cm', 'in', 'pt'], default: 'px' } },
    { name: 'dpi', in: 'query', required: false, description: 'Raster resolution for physical units.', schema: { type: 'number', minimum: 1, maximum: 1200, default: 300 } },
    { name: 'profile', in: 'query', required: false, description: 'Colour profile: `srgb`, `none` or a CMYK press condition such as `fogra39`.', schema: { type: 'string' } },
    { name: '_v', in: 'query', required: false, description: 'Pin the tool version so a tool update cannot change the output.', schema: { type: 'string' } },
    { name: 'lang', in: 'query', required: false, description: 'Locale for a tool that localises its output.', schema: { type: 'string' } },
    { name: 'z', in: 'query', required: false, description: 'A packed query (the compressed form the app mints for long links). Expanded server-side before the other keys are read.', schema: { type: 'string' } },
  ];
  return {
    openapi: '3.1.0',
    info: {
      title: 'Lolly',
      version: o.engineVersion,
      summary: 'Render on-brand files from URL parameters.',
      description: `${o.description}\n\nEvery key that is not reserved is a tool input, named by its manifest id. Read the manifest at /tools/{id}/tool.json (or call lolly_describe_tool over MCP) before building a request; the whole reserved set is documented at ${twinUrl(o, 'url-mode')}. Short guide: ${u}/agents.md`,
      license: { name: 'MPL-2.0', identifier: 'MPL-2.0' },
      contact: { url: SOURCE_URL },
    },
    externalDocs: { description: 'The docs, as markdown twins', url: `${u}/llms.txt` },
    servers: [
      { url: u, description: 'The reference instance. The hot-link render route is live here.' },
    ],
    tags: [
      { name: 'render', description: 'Files from URL parameters' },
      { name: 'catalog', description: 'What this deployment offers' },
      { name: 'mcp', description: 'The Model Context Protocol endpoint and its OAuth discovery' },
    ],
    paths: {
      '/tool/{id}.{ext}': {
        get: {
          tags: ['render'],
          operationId: 'renderTool',
          summary: 'Render a tool to a file (browser-free formats, no auth)',
          description: 'The canonical embed URL served for real: the query is the tool\'s inputs plus the reserved output keys. Public tool and catalog data only, nothing stored per request. Content Credentials are always off here, which is what makes the response deterministic for its URL and therefore cacheable; a credentialed render is one lolly_render call away. Self-hosters disable the route with LOLLY_DISABLE_RENDER_GET=1, after which every such URL returns 404.',
          parameters: renderParameters,
          'x-lolly-inputs': 'Any other query key is a tool input by manifest id (or urlKey); see /tools/{id}/tool.json.',
          responses: {
            '200': {
              description: 'The rendered file. Text formats carry `; charset=utf-8`.',
              headers: {
                ETag: { description: 'Strong: engine version, catalog build and the canonical URL.', schema: { type: 'string' } },
                'Cache-Control': { description: 'public, s-maxage=86400, stale-while-revalidate=604800', schema: { type: 'string' } },
                'Content-Security-Policy': { description: 'Always `sandbox`, so tool-authored markup never executes in the origin when navigated to directly.', schema: { type: 'string' } },
                'Content-Disposition': { description: 'inline; filename="{id}.{ext}"', schema: { type: 'string' } },
                'X-Robots-Tag': { description: 'noindex', schema: { type: 'string' } },
              },
              content: renderContent,
            },
            '304': { description: 'If-None-Match matched the ETag.' },
            '400': errorResponse('A format that needs the browser tier, png for a tool that is not SVG-native, an output bound exceeded (10000 px edge, dpi 1..1200) or a query over 4096 characters. The body gives the reason.'),
            '404': errorResponse('Unknown tool, a tool whose status is not official or community, or a deployment with the route switched off. The same answer for all three.'),
            '429': { description: 'Too many renders from this address.', headers: { 'Retry-After': { schema: { type: 'integer' } } }, content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
            '500': errorResponse('The render failed.'),
          },
        },
        head: {
          tags: ['render'],
          operationId: 'renderToolHead',
          summary: 'Headers only, same status codes as GET',
          parameters: renderParameters,
          responses: { '200': { description: 'Headers as for GET, no body.' }, '304': { description: 'Not modified.' }, '400': { description: 'See GET.' }, '404': { description: 'See GET.' }, '429': { description: 'See GET.' } },
        },
      },
      '/catalog/tools/index.json': {
        get: { tags: ['catalog'], operationId: 'listTools', summary: 'The generated tool index for this deployment', responses: { '200': { description: 'Every tool with id, name, status, formats and version.', content: { 'application/json': { schema: { type: 'object' } } } } } },
      },
      '/tools/{id}/tool.json': {
        get: { tags: ['catalog'], operationId: 'getToolManifest', summary: "One tool's manifest: inputs, defaults, formats, canvas size", parameters: [renderParameters[0]], responses: { '200': { description: 'The manifest, validated against schemas/tool.schema.json.', content: { 'application/json': { schema: { type: 'object' } } } }, '404': { description: 'No such tool.' } } },
      },
      '/info/mcp-tokens.json': {
        get: {
          tags: ['catalog'],
          operationId: 'getTokenMeasurements',
          summary: 'Fixed text sample counts and reproduction steps',
          responses: { '200': {
            description: 'Counts for markup, tool inputs and setup. Excludes model runs and delivery checks.',
            content: { 'application/json': { schema: { type: 'object' } } },
          } },
        },
      },
      '/info/capabilities.json': {
        get: { tags: ['catalog'], operationId: 'getCapabilities', summary: 'Format claims: reads, writes, round trips and metadata per format', responses: { '200': { description: 'The claims file.', content: { 'application/json': { schema: { type: 'object' } } } } } },
      },
      '/.well-known/lolly.json': {
        get: { tags: ['catalog'], operationId: 'getDiscovery', summary: "This deployment's discovery record", responses: { '200': { description: 'Where the catalog, manifests, render route, MCP endpoints and agent files live.', content: { 'application/json': { schema: { type: 'object' } } } } } },
      },
      '/api/mcp': {
        post: {
          tags: ['mcp'],
          operationId: 'mcp',
          summary: 'MCP over Streamable HTTP (JSON-RPC 2.0, POST)',
          description: `The browser-free tier, open to anyone with no token. Limits: ${MCP_OPEN_LIMITS} The full tier, with a headless browser behind it, is ${mcpFull}; same tools, and it takes an access token (bearer, or OAuth 2.1 with discovery on that host). Tools: ${MCP_TOOLS.join(', ')}. Resources: ${MCP_RESOURCES.join(', ')}. Notifications are answered 202 with no body.`,
          security: [],
          requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/JsonRpcRequest' } } } },
          responses: {
            '200': { description: 'A JSON-RPC response. A result over 4.4 MB comes back as a tool error that says so.', content: { 'application/json': { schema: { type: 'object' } } } },
            '202': { description: 'A notification was accepted.' },
            '404': { description: 'MCP is not configured on this deployment.' },
            '429': { description: 'Over 60 calls a minute from this address.', headers: { 'Retry-After': { schema: { type: 'integer' } } } },
            '503': { description: 'The daily budget is spent (error: daily_budget_reached), or admission is briefly unavailable.', headers: { 'Retry-After': { schema: { type: 'integer' } } } },
          },
        },
      },
    },
    components: {
      schemas: {
        Error: { type: 'object', required: ['error'], properties: { error: { type: 'string' } } },
        JsonRpcRequest: { type: 'object', required: ['jsonrpc', 'method'], properties: { jsonrpc: { type: 'string', const: '2.0' }, id: { oneOf: [{ type: 'string' }, { type: 'number' }, { type: 'null' }] }, method: { type: 'string' }, params: { type: 'object' } } },
      },
    },
  };
}

// ── well-known-lolly.json ─────────────────────────────────────────────────────

export function buildWellKnown(o: AgentDocsOpts): Record<string, unknown> {
  const u = o.url;
  const liveRelay = readLiveRelay(o.liveRelay, u);
  return {
    name: 'Lolly',
    description: o.description,
    url: u,
    homepage: `${u}/info/`,
    license: 'MPL-2.0',
    engine: o.engineVersion,
    source: SOURCE_URL,
    agents: `${u}/agents.md`,
    llms: `${u}/llms.txt`,
    llms_full: `${u}/llms-full.txt`,
    openapi: `${u}/openapi.json`,
    mcp_server_card: `${u}/.well-known/mcp/server-card.json`,
    agent_card: `${u}/.well-known/agent-card.json`,
    agent_card_legacy: `${u}/.well-known/agent.json`,
    work_overview: `${u}/info/${pagePath(o, 'work-status')}.html`,
    work_api_docs: `${u}/info/build/work-api.md`,
    helm_values_schema: HELM_SCHEMAS.tools,
    work_helm_values_schema: HELM_SCHEMAS.work,
    token_measurements: `${u}/info/mcp-tokens.json`,
    sovereign_values_schema: HELM_SCHEMAS.sovereign,
    schemas: `${SOURCE_URL}/tree/main/schemas`,
    docs: `${u}/info/`,
    docs_markdown: `${u}/info/{path}.md`,
    sitemap: `${u}/info/sitemap.xml`,
    capabilities: `${u}/info/capabilities.json`,
    catalog: `${u}/catalog/tools/index.json`,
    tool_manifest: `${u}/tools/{id}/tool.json`,
    app: `${u}/#/tool/{id}?{query}`,
    render: {
      url: `${u}/tool/{id}.{ext}?{query}`,
      auth: 'none',
      formats: [...RENDER_GET_FORMATS],
      content_credentials: false,
      note: 'Per deployment: live on lolly.tools; 404 where an operator switches it off (LOLLY_DISABLE_RENDER_GET=1). png only for SVG-native tools.',
    },
    mcp: {
      full: o.mcpFull ?? MCP_FULL_DEFAULT,
      light: `${u}/api/mcp`,
      auth: { light: 'none', full: ['bearer', 'oauth2.1'] },
      light_limits: MCP_OPEN_LIMITS,
      full_oauth_authorization_server: `${new URL(o.mcpFull ?? MCP_FULL_DEFAULT).origin}/.well-known/oauth-authorization-server`,
      tools: [...MCP_TOOLS],
      resources: [...MCP_RESOURCES],
      collaboration: {
        enabled: !!liveRelay,
        connector: `${u}/api/mcp/agents`,
        connector_auth: 'document invitation on every tool call',
        ...(liveRelay ? { relay: liveRelay, invite: 'Share > Invite an agent' } : {}),
        local_stdio: true,
        tools: ['lolly_live_connect', 'lolly_live_status', 'lolly_live_context', 'lolly_live_find', 'lolly_live_document', 'lolly_live_apply', 'lolly_live_look', 'lolly_live_undo', 'lolly_live_disconnect'],
        scope: 'one invited open document',
      },
    },
  };
}

// ── agent-instructions.md ─────────────────────────────────────────────────────

export interface AgentInstructionsOpts {
  url: string;
  /** The full-tier MCP endpoint, with a headless browser behind its renders. */
  mcpFull?: string;
  /** Markdown twin URLs of the MCP and CLI pages. */
  mcpDoc: string;
  cliDoc: string;
}

/**
 * The text the "Copy agent instructions" button puts on the clipboard, also served
 * as /info/agent-instructions.md: what a person pastes into an agent so it can use
 * Lolly. Three routes, in the order an agent should try them: the open MCP server,
 * the CLI for work that server does not take, and the skill for the full contract.
 */
export function buildAgentInstructions(o: AgentInstructionsOpts): string {
  const u = o.url;
  const mcpFull = o.mcpFull ?? MCP_FULL_DEFAULT;
  return `# Lolly: instructions for AI agents

Lolly makes on-brand files (SVG, PNG, PDF, PPTX, video and more) from tool templates and plain inputs: charts, QR codes, posters, badges, social cards, decks and print files. Use it when the user wants one of those as a file, rather than drawing or generating the image yourself. Every result comes with an editable ${u} link.

For a product overview, share ${u}/info/. Link readers to the public HTML guides under ${u}/info/ and use app links to open editable work.

## 1. The MCP server: start here

- URL: ${u}/api/mcp (MCP over Streamable HTTP, JSON-RPC 2.0 over POST).
- Access: open to anyone. No token, no account, no sign-in.
- Add it in Claude Code: \`claude mcp add --transport http lolly ${u}/api/mcp\`
- Any other client: \`{"mcpServers":{"lolly":{"type":"http","url":"${u}/api/mcp"}}}\`
- For known simple inputs call \`lolly_render\` directly. For a link alone use \`lolly_build_url\`.
- Find unfamiliar tools with \`lolly_list_tools\` using a focused \`q\` and small \`limit\`. Use \`lolly_describe_tool\` for unfamiliar fields and \`lolly_validate\` for structured inputs.
- Read notices and warnings before delivery. Explain unresolved issues. Only claim checks that ran.
- This endpoint has no browser. It renders vector (\`svg\`, \`emf\`, \`eps\`, \`dxf\`), data and text formats, and \`png\` for SVG-native tools. HTML-layout tools such as \`design\` and \`chart\`, and \`pdf\`, \`jpg\`, \`webp\` or video, need the CLI (section 2).
- Limits: ${MCP_OPEN_LIMITS}
- Full reference: ${o.mcpDoc}
- ${mcpFull} is the same server with a browser tier for every format; it needs an access token from its operator.

## 2. The CLI: for larger work

For every format, large files, batches and heavy automation, run Lolly on the user's own machine, with no limits. It needs pnpm and Node.js 22.23.4 or later on Node 22, 24.22.1 or later on Node 24, or 26.12.1 or later.

\`\`\`bash
git clone ${SOURCE_URL}.git
cd lolly && pnpm install
pnpm run cli                       # list the tools
pnpm run cli qr-code               # show one tool's inputs
pnpm run cli qr-code --url=https://example.com --output=qr.svg
\`\`\`

Same tools and the same inputs as the MCP server. When a format needs the browser tier, the CLI says so and names the one-time setup (\`pnpm run cli install-browser\`). The MCP server itself also runs locally over stdio. Full reference: ${o.cliDoc}

## 3. The Lolly skill

For the full parameter contract, the tool table and worked examples, load the skill:

- ${u}/info/skills/lolly/SKILL.md, which lists its reference files, such as ${u}/info/skills/lolly/reference/tools.md
- In the repository: \`skills/lolly/\`
- Tool guidance: ${u}/info/skills/tools/<id>/SKILL.md and metadata.json; discover public coverage in ${u}/info/skills/tools/index.json.
- MCP: \`lolly://skill\` and \`lolly://tool/{id}/skill\` resolve shared and current-profile guidance. A document invitation embeds the actual loaded tool's guidance and supplies access separately.

## 4. Web chats without custom MCP

When a chat client cannot connect to MCP (such as a Gemini Gem on a locked-down account, \`chat.z.ai\`, or a mobile chat app), build editable Lolly links instead of hand-coding SVG:

- Editable link (renders locally in the user's browser): \`${u}/t/{id}?{url-encoded-inputs}\`
- Direct SVG-native render URL (no auth, no Content Credentials; never put private data in query strings): \`${u}/tool/{id}.svg?{url-encoded-inputs}\`
- Check tool ids and inputs first in \`${u}/catalog/tools/index.json\` and \`${u}/tools/{id}/tool.json\`.
`;
}

/** Machine-readable MCP Server Card served at /.well-known/mcp/server-card.json. */
export function buildMcpServerCard(o: AgentDocsOpts): Record<string, unknown> {
  const u = o.url;
  return {
    serverInfo: {
      name: 'io.github.lolly-tools/lolly',
      title: 'Lolly',
      version: o.engineVersion,
      description: o.description,
      websiteUrl: `${u}/info/build/mcp.html`,
    },
    transport: {
      type: 'streamable-http',
      url: `${u}/api/mcp`,
      authentication: 'none',
    },
    capabilities: {
      tools: [...MCP_TOOLS],
      resources: [...MCP_RESOURCES],
      prompts: [],
    },
    documentation: `${u}/info/build/mcp.html`,
    skill: `${u}/info/skills/lolly/SKILL.md`,
    discovery: `${u}/.well-known/lolly.json`,
  };
}

/** Machine-readable A2A Agent Card served at /.well-known/agent-card.json and /.well-known/agent.json. */
export function buildAgentCard(o: AgentDocsOpts): Record<string, unknown> {
  const u = o.url;
  return {
    name: 'Lolly',
    description: o.description,
    url: `${u}/api/mcp`,
    documentationUrl: `${u}/info/build/ai-agents.html`,
    version: o.engineVersion,
    provider: {
      organization: 'Lolly Tools',
      url: `${u}/info/`,
    },
    capabilities: {
      streaming: false,
      pushNotifications: false,
      stateTransitionHistory: false,
    },
    authentication: {
      schemes: ['none'],
    },
    defaultInputModes: ['text/plain', 'application/json'],
    defaultOutputModes: ['image/svg+xml', 'image/png', 'application/json', 'text/plain'],
    skills: [
      {
        id: 'render-brand-asset',
        name: 'Render deterministic brand asset',
        description: 'List tools, inspect schemas, validate inputs and render editable brand assets over MCP or direct URLs.',
        tags: ['design', 'svg', 'qr-code', 'charts', 'mcp', 'deterministic'],
        examples: [
          'Render a brand QR code SVG for https://lolly.tools',
          'Describe the chart tool inputs and validate a dataset',
        ],
      },
    ],
    links: {
      mcpServerCard: `${u}/.well-known/mcp/server-card.json`,
      discovery: `${u}/.well-known/lolly.json`,
      llmsTxt: `${u}/llms.txt`,
      agentsGuide: `${u}/agents.md`,
      skill: `${u}/info/skills/lolly/SKILL.md`,
    },
  };
}

/** Every agent file, filename → text, ready to write under /info/. */
export function buildAgentDocs(o: AgentDocsOpts): Record<string, string> {
  return {
    [AGENT_FILES.llmsFull]: buildLlmsFullTxt(o),
    [AGENT_FILES.agents]: buildAgentsMd(o),
    [AGENT_FILES.openapi]: JSON.stringify(buildOpenApi(o), null, 2) + '\n',
    [AGENT_FILES.wellKnown]: JSON.stringify(buildWellKnown(o), null, 2) + '\n',
    [AGENT_FILES.mcpServerCard]: JSON.stringify(buildMcpServerCard(o), null, 2) + '\n',
    [AGENT_FILES.agentCard]: JSON.stringify(buildAgentCard(o), null, 2) + '\n',
    [AGENT_FILES.instructions]: buildAgentInstructions({ url: o.url, mcpFull: o.mcpFull, mcpDoc: twinUrl(o, 'mcp'), cliDoc: twinUrl(o, 'cli') }),
  };
}

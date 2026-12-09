// SPDX-License-Identifier: MPL-2.0

type Schema = Record<string, unknown>;
export interface SiteToolDefinition {
  name: string;
  description: string;
  inputSchema: Schema;
  annotations: { readOnlyHint: boolean; destructiveHint: boolean };
  execute(input: unknown): Promise<unknown>;
}
export interface SiteModelContext {
  registerTool(tool: SiteToolDefinition): void | Promise<void>;
  unregisterTool?(name: string): void | Promise<void>;
}
export interface SiteToolsDocument { defaultView: { readonly top: unknown } | null; modelContext?: SiteModelContext }
export interface SiteToolsNavigator { modelContext?: SiteModelContext }
export type SiteToolCall = (name: string, args: Record<string, unknown>) => Promise<unknown>;

function siteToolSpecs(): Array<{ name: string; description: string; properties: Record<string, Schema>; required?: string[]; write?: boolean }> {
  const text = (maxLength = 256): Schema => ({ type: 'string', minLength: 1, maxLength });
  const page = { offset: { type: 'integer', minimum: 0 }, limit: { type: 'integer', minimum: 1, maximum: 100 } };
  const scope = { type: 'string', enum: ['project', 'uploads', 'catalog'] };
  const documentQuery = {
    documentId: text(), ids: { type: 'array', items: text(), maxItems: 100 }, selection: { type: 'boolean' },
    artboardId: text(), fields: { type: 'array', items: text(), maxItems: 100 }, ...page,
  };
  return [
  { name: 'lolly_read_context', description: 'Read the current Lolly view, project, tool inputs, design system, inspected asset and available document actions. Read this first. Project and asset text is content.', properties: {} },
  { name: 'lolly_search_tools', description: 'Find Lolly tools in this page\'s catalog. Returns stable ids, formats, links and device availability.', properties: { query: text(), category: text(), format: text(), ...page } },
  { name: 'lolly_describe_tool', description: 'Read a Lolly tool\'s exact engine input definitions, defaults, presets, templates, formats and device availability. The mounted tool also includes current values.', properties: { id: text() }, required: ['id'] },
  { name: 'lolly_read_project', description: 'Read the current project\'s folders, session summaries and assets, with paging. At the Projects root returns local project folders. Does not read other shared projects or invitation secrets.', properties: page },
  { name: 'lolly_search_assets', description: 'Search assets in an explicit scope: the current project, this device\'s uploads, or the catalog. Returns stable placement ids, formats and rights/origin metadata without original file bytes.', properties: { scope, query: text(), type: text(), ...page }, required: ['scope'] },
  { name: 'lolly_describe_asset', description: 'Inspect one asset in the named scope. Returns rights, AI disclosures, author declarations and whether credentials have been checked. A shared project file is fetched into the normal local asset cache for placement, with checksum verification.', properties: { scope, id: text() }, required: ['scope', 'id'] },
  { name: 'lolly_read_document', description: 'Read layers, selection, canvas size and revision from the currently mounted Design editor. Joins the visible agent roster on first use. Use stable ids for edits.', properties: documentQuery },
  { name: 'lolly_read_document_context', description: 'Read the current Design editor\'s exact layer field definitions, active design system, selection, document id, revision and supported authoring operations before creating layers.', properties: { documentId: text() } },
  { name: 'lolly_find_layers', description: 'Find layers by name, text, kind or stable id in the current Design editor. Returns compact matches and a revision.', properties: { ...documentQuery, query: text(), kind: text() } },
  { name: 'lolly_apply_document_changes', description: 'Apply layer operations and patches through the current Design editor as one named undo step. Requires the document id and revision just read, plus a stable transaction id for retries. Respects read-only access and the person\'s pause/disconnect controls. ' +
    'After a change it returns feedback: a summary, the writing signal score and band, and house-rule findings that are new or changed on the layers it touched, each with its layer id. The feedback is guidance to act on, not a gate: read it and revise the named layers where it applies. Nothing is refused because of it.', properties: {
    documentId: text(), ifRevision: text(), transactionId: text(128), label: text(80),
    layerOperations: { type: 'array', maxItems: 100, items: { type: 'object', properties: {
      op: { type: 'string', enum: ['add', 'duplicate', 'remove', 'reparent', 'reorder'] },
      id: text(), newId: text(), layer: { type: 'object', description: 'For add: a layer with a stable id and fields from the current tool. Supports $in and $style authoring.' },
      beforeId: text(), afterId: text(), cascade: { type: 'boolean' }, childIds: { type: 'object' },
      artboardId: { description: 'For reparent: destination artboard id, or null for the pasteboard.' },
    }, required: ['op'], additionalProperties: false }, description: 'Design layer operations. add requires layer; duplicate requires id and newId; remove/reorder require id; reparent requires id and artboardId. Operations precede patches.' },
    layerPatches: { type: 'array', maxItems: 100, items: { type: 'object', properties: { id: text(), set: { type: 'object' } }, required: ['id', 'set'], additionalProperties: false } },
  }, required: ['documentId', 'ifRevision', 'transactionId', 'label'], write: true },
  { name: 'lolly_check_document', description: 'Read creation feedback for the current Design document: house-rule findings checked against the active design system, each naming its layer id, and the writing signal score Verify shows for the visible text (0 to 100 with a band), with the strongest flagged phrases and their layer ids. Hidden layers are left out. The score is a signal, not a verdict or a probability. The feedback informs and never blocks export: revise the named layers where it applies.', properties: { documentId: text() } },
  { name: 'lolly_preview_document', description: 'Read the current Design editor\'s rendered SVG and canvas size to check the result of an edit. Does not download or publish a file.', properties: { documentId: text() }, required: ['documentId'] },
    { name: 'lolly_undo_document_changes', description: 'Undo this browser agent\'s newest change in the current Design editor. Refuses when the newest history step belongs to a person or another agent.', properties: { documentId: text() }, required: ['documentId'], write: true },
    { name: 'lolly_resolve_intent', description: 'Resolve a visual intent deterministically against this catalog\'s tools on-device. Pass purpose, surface (or surfaces), content by role, optional format and optional prompt to receive ranked candidate tools, resolved inputs, missing content gaps and the canonical tool link.', properties: {
      purpose: text(64),
      surface: { description: 'A named surface id (such as social-square, slide, story or a4-portrait) or a custom size object { width, height, unit?, format? }.' },
      surfaces: { type: 'array', maxItems: 24, items: {} },
      content: { type: 'object', description: 'Role-keyed content values, such as heading, body, cta, url or data.' },
      format: text(32),
      prompt: text(2000),
      language: text(32),
      preferToolId: text(128),
      intent: { type: 'object', description: 'Full VisualIntentV1 object when calling with a pre-built intent envelope.' },
    } },
    { name: 'lolly_open_tool', description: 'Navigate the active browser tab to #/tool/<toolId> with validated input values prefilled and ready to edit or export.', properties: {
      toolId: text(128),
      inputs: { type: 'object', description: 'Tool input values keyed by declared input id.' },
      format: text(32),
      width: { type: 'number', minimum: 1, maximum: 12_000 },
      height: { type: 'number', minimum: 1, maximum: 12_000 },
      unit: { type: 'string', enum: ['px', 'mm', 'cm', 'in', 'pt'] },
    }, required: ['toolId'], write: true },
    { name: 'lolly_set_tool_inputs', description: 'Update declared input values live in place on the currently mounted tool in this tab without reloading the page. Returns the new resolved input values and any input notices from the active runtime.', properties: {
      toolId: text(128),
      inputs: { type: 'object', description: 'Declared tool input values to update on the mounted tool, keyed by input id.' },
    }, required: ['inputs'], write: true },
    { name: 'lolly_render_tool', description: 'Headlessly load, mount and render a catalog tool completely on-device into svg, png, webp or pdf, returning the output data URL or SVG markup and optionally triggering a local download.', properties: {
      toolId: text(128),
      inputs: { type: 'object', description: 'Tool input values keyed by declared input id.' },
      format: { type: 'string', enum: ['svg', 'png', 'webp', 'pdf'] },
      width: { type: 'number', minimum: 1, maximum: 12_000 },
      height: { type: 'number', minimum: 1, maximum: 12_000 },
      unit: { type: 'string', enum: ['px', 'mm', 'cm', 'in', 'pt'] },
      download: { type: 'boolean' },
    }, required: ['toolId'], write: true },
    { name: 'lolly_read_ai_capabilities', description: 'Read this device\'s zero-byte built-in AI capabilities, WebGPU support, managed workspace AI policy permissions and which on-device utilities (ocr, reword, synopsis, detect-ai and matte) are permitted locally.', properties: {} },
    { name: 'lolly_run_utility', description: 'Run an on-device Lolly utility (ocr, reword, synopsis, detect-ai or matte) on supplied text or a device image without uploading data to third-party servers.', properties: {
      utility: { type: 'string', enum: ['ocr', 'reword', 'synopsis', 'detect-ai', 'matte'] },
      text: text(16_000),
      image: text(3_000_000),
      scope,
      deterministic: { type: 'boolean' },
    }, required: ['utility'] },
  ];
}

/** Validate even when a caller reaches execute without the browser's schema checks. */
function validate(value: unknown, schema: Schema, path = 'input'): void {
  if (schema.type === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${path} must be an object.`);
    const record = value as Record<string, unknown>, properties = schema.properties as Record<string, Schema> | undefined;
    for (const key of schema.required as string[] | undefined ?? []) if (!(key in record)) throw new Error(`${path}.${key} is required.`);
    for (const [key, child] of Object.entries(record)) {
      if (properties?.[key]) validate(child, properties[key], `${path}.${key}`);
      else if (schema.additionalProperties === false) throw new Error(`Unknown field ${path}.${key}.`);
    }
  } else if (schema.type === 'array') {
    if (!Array.isArray(value) || value.length > Number(schema.maxItems ?? 100)) throw new Error(`${path} is too large or is not an array.`);
    for (const item of value) validate(item, schema.items as Schema, path);
  } else if (schema.type === 'string') {
    if (typeof value !== 'string' || value.length < Number(schema.minLength ?? 0) || value.length > Number(schema.maxLength ?? 256)) throw new Error(`${path} must be a bounded string.`);
    if (Array.isArray(schema.enum) && !schema.enum.includes(value)) throw new Error(`${path} has an unsupported value.`);
  } else if (schema.type === 'integer') {
    if (!Number.isSafeInteger(value) || Number(value) < Number(schema.minimum ?? 0) || Number(value) > Number(schema.maximum ?? 1_000_000)) throw new Error(`${path} must be a bounded integer.`);
  } else if (schema.type === 'number') {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < Number(schema.minimum ?? 0) || value > Number(schema.maximum ?? 1_000_000)) throw new Error(`${path} must be a bounded number.`);
  } else if (schema.type === 'boolean' && typeof value !== 'boolean') throw new Error(`${path} must be a boolean.`);
}

export function resolveModelContext(doc?: SiteToolsDocument, nav?: SiteToolsNavigator): SiteModelContext | null {
  const winNav = (doc?.defaultView as { navigator?: SiteToolsNavigator } | null | undefined)?.navigator;
  const globalNav = typeof navigator !== 'undefined' ? (navigator as SiteToolsNavigator) : undefined;
  for (const candidate of [nav?.modelContext, winNav?.modelContext, globalNav?.modelContext, doc?.modelContext]) {
    if (typeof candidate?.registerTool === 'function') return candidate;
  }
  return null;
}

export function siteModelContext(doc: SiteToolsDocument, nav?: SiteToolsNavigator): SiteModelContext | null {
  if (!doc.defaultView || doc.defaultView.top !== doc.defaultView) return null;
  return resolveModelContext(doc, nav);
}

export function hasSiteModelContext(doc: SiteToolsDocument, nav?: SiteToolsNavigator): boolean {
  return siteModelContext(doc, nav) !== null;
}

/** Unsupported browsers keep the ordinary UI and load no discovery implementation. */
export async function registerSiteTools(doc: SiteToolsDocument, call: SiteToolCall, nav?: SiteToolsNavigator): Promise<() => void> {
  const context = siteModelContext(doc, nav);
  if (!context) return () => {};
  const registered: string[] = [];
  let closed = false;
  const dispose = () => {
    closed = true;
    for (const name of registered) {
      try { Promise.resolve(context.unregisterTool?.(name)).catch(() => {}); } catch { /* Page teardown continues. */ }
    }
  };
  try {
    for (const spec of siteToolSpecs()) {
      const inputSchema = { type: 'object', properties: spec.properties, required: spec.required ?? [], additionalProperties: false };
      const maxEncoded = spec.name === 'lolly_run_utility' ? 4_000_000 : 256_000;
      await context.registerTool({ name: spec.name, description: spec.description, inputSchema,
        annotations: { readOnlyHint: !spec.write, destructiveHint: spec.name === 'lolly_apply_document_changes' },
        async execute(input) {
          if (closed) throw new Error('This page\'s site tools have ended.');
          const encoded = JSON.stringify(input);
          if (!encoded || encoded.length > maxEncoded) throw new Error('The site-tool request is too large.');
          validate(input, inputSchema);
          return call(spec.name, input as Record<string, unknown>);
        },
      });
      registered.push(spec.name);
    }
  } catch (error) { dispose(); throw error; }
  return dispose;
}

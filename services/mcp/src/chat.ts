// SPDX-License-Identifier: MPL-2.0
import { randomUUID } from 'node:crypto';
import { buildInputModel, createTokenSet, resolveColorValue, resolveChatInputs, serializeUrlState, updateInput } from '@lolly/engine';
import type { InputValue } from '../../../engine/src/inputs.ts';
import { readProfileTokenDocument } from '@lolly-tools/node-shell/design-brief';
import { loadTemplateSeed, loadToolCached } from './catalog.ts';
import { cardResource } from './chat-card.ts';
import { callLookTool, type LookRender } from './look.ts';
import { object } from './negotiation.ts';
import { CHAT_EDIT_OUTPUT_SCHEMA } from './output-schemas.ts';
import type { ToolCallResult } from './protocol.ts';
import type { McpToolDef } from './tools.ts';

const chatProperties = {
  toolId: { type: 'string', description: 'Public tool to start. Defaults to qr-code.' },
  templateId: { type: 'string', description: 'Built-in template for a new public draft.' },
  presetId: { type: 'string', description: 'Preset of the starting template.' },
  draftId: { type: 'string', description: 'Reference returned by the previous edit on this instance.' },
  patch: { type: 'object', maxProperties: 4, description: 'Only changed controls, keyed by input id.' },
  format: { type: 'string', enum: ['png', 'svg'], description: 'Preview format switch without changing values.' },
  undo: { type: 'boolean', description: 'Step back to the previous draft revision.' },
  textOnly: { type: 'boolean', description: 'Omit the PNG for text clients.' },
};
export const chatTool: McpToolDef = {
  name: 'lolly_chat_edit', title: 'Edit a Lolly draft',
  description: 'Update a short-lived interactive chat draft (default qr-code link) and return its live preview and editor link without saving the master. Never place private data in public links; public drafts expire after 30 minutes (max 256 per process). Do not use to export final print/PNG/SVG files (use lolly_render instead) or to build a stateless link with full export options (use lolly_build_url).',
  inputSchema: { type: 'object', properties: chatProperties, additionalProperties: false },
  outputSchema: CHAT_EDIT_OUTPUT_SCHEMA,
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  _meta: { ui: { resourceUri: cardResource.uri } },
};

type Values = Record<string, unknown>;
interface DraftSnapshot {
  values: Values;
  format: 'png' | 'svg';
}
interface Draft {
  draftId: string;
  toolId: string;
  templateId?: string;
  presetId?: string;
  values: Values;
  format?: 'png' | 'svg';
  history?: DraftSnapshot[];
  expiresAt: number;
  revision: number;
}

/** Owned by the authenticated instance. The editor resolves editorPath to this
 * same draft. The preview callback runs there with its private asset resolver. */
export interface WorkChat extends Draft {
  origin: string;
  editorPath: string;
  designSystem: string;
  allowedInputs: readonly string[];
  lockedInputs: readonly string[];
  chatInputs?: readonly string[];
  resolveColor?(ref: string): unknown;
  palette?: readonly { name: string; value: string }[];
  preview(values: Values, designSystem: string): Promise<Uint8Array>;
}

// Public sessions are short-lived bearer references. Only the public route
// writes this cache. Work sessions stay on their originating instance.
const publicDrafts = new Map<string, Draft>();
const chatFailure = (text: string): ToolCallResult => ({ isError: true, content: [{ type: 'text', text }] });
const expired = (draft: Draft) => !Number.isFinite(draft.expiresAt) || draft.expiresAt <= Date.now();

function standalone(args: Values): Draft | undefined {
  for (const [key, draft] of publicDrafts) if (expired(draft)) publicDrafts.delete(key);
  if (typeof args.draftId === 'string') return publicDrafts.get(args.draftId);
  const { toolId = 'qr-code', templateId, presetId } = args;
  if (typeof toolId !== 'string' || !/^[a-z0-9-]+$/.test(toolId) || (presetId && !templateId)) return;
  return { draftId: randomUUID(), toolId, templateId: templateId as string | undefined, presetId: presetId as string | undefined,
    expiresAt: Date.now() + 30 * 60_000, revision: 0, values: {} };
}

function workLink(work: WorkChat) {
  const url = new URL(work.editorPath, work.origin);
  if (url.origin !== work.origin || !/^https?:$/.test(url.protocol) || url.username || url.password || url.search || url.hash.includes('?')) throw new Error('Invalid draft link');
  return url.href;
}

function allowedValue(field: ReturnType<typeof resolveChatInputs>[number], value: unknown): value is string | boolean | number {
  if (field.type === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (field.type === 'boolean') return typeof value === 'boolean';
  if (typeof value !== 'string' || value.length > 4096 || (field.required && !value.trim())) return false;
  if (field.pattern && !new RegExp(field.pattern).test(value)) return false;
  if (field.type === 'color') return /^#[0-9a-f]{6}$/i.test(value);
  if (field.type !== 'url') return true;
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return /^https?:$/.test(url.protocol) && !url.username && !url.password;
}

export async function editChat(args: Values, render: LookRender, base: string, work?: WorkChat): Promise<ToolCallResult> {
  try {
    const patch = args.patch === undefined ? {} : args.patch;
    if (!object(patch) || Object.keys(patch).length > 4 || Object.keys(args).some(key => !Object.hasOwn(chatProperties, key))
      || ['toolId', 'templateId', 'presetId', 'draftId'].some(key => key in args && (typeof args[key] !== 'string' || !args[key]))
      || ('textOnly' in args && typeof args.textOnly !== 'boolean')
      || ('undo' in args && typeof args.undo !== 'boolean')
      || ('format' in args && args.format !== 'png' && args.format !== 'svg')
      || (args.undo === true && Object.keys(patch).length > 0)
      || ((work || args.draftId) && (args.toolId || args.templateId || args.presetId))) return chatFailure('Invalid draft request.');
    const draft = work ?? standalone(args);
    if (!draft || expired(draft) || (args.draftId && draft.draftId !== args.draftId)) return chatFailure('Invitation or draft unavailable or expired.');
    const { toolId, templateId, presetId, revision, draftId } = draft;
    const { manifest } = await loadToolCached(toolId);
    const availableFormats = (['png', 'svg'] as const).filter(fmt => manifest.render.formats.includes(fmt));
    const currentFormat: 'png' | 'svg' = draft.format ?? (availableFormats[0] ?? 'png');
    if (args.format !== undefined && !availableFormats.includes(args.format as 'png' | 'svg')) return chatFailure('Preview format unavailable.');
    let nextFormat: 'png' | 'svg' = (args.format as 'png' | 'svg' | undefined) ?? currentFormat;
    const seed = templateId ? await loadTemplateSeed(toolId, templateId, presetId) : undefined;
    const inline = templateId ? manifest.templates?.find(t => t.id === templateId) : undefined;
    const preset = inline?.presets?.find(p => p.id === presetId);
    const layers = [manifest, inline ?? {}, seed?.template ?? {}, preset ?? {}, seed?.preset ?? {}, work ?? {}];
    const priorValues = { ...seed?.inputs, ...draft.values };
    const restored = args.undo === true ? draft.history?.at(-1) : undefined;
    if (args.undo === true && !restored) return chatFailure('Nothing to undo.');
    const values = restored ? structuredClone(restored.values) : priorValues;
    if (restored) nextFormat = restored.format;
    // The public QR pilot edits links. A different payload can carry credentials.
    if (!work && toolId === 'qr-code' && (values.payload ?? 'url') !== 'url') return chatFailure('Choose a URL template.');
    const initial = values as Record<string, InputValue>;
    let model = buildInputModel(manifest, { initial });
    const fields = () => resolveChatInputs(model, ...layers).filter(f => f.visible && !f.locked && !f.sharePrivacy
      && !f.bindToProfile && ['url', 'color', 'text', 'longtext', 'select', 'boolean', 'number'].includes(f.type)
      && (!work || work.allowedInputs.includes(f.id)));
    const scope = fields();
    if (!scope.length) return chatFailure('No editable chat inputs.');
    for (const [id, value] of Object.entries(patch)) {
      const field = scope.find(f => f.id === id);
      if (!field || !allowedValue(field, value)) return chatFailure('Field unavailable or invalid.');
      model = updateInput(model, id, value);
      if (model.find(f => f.id === id)?.value !== value) return chatFailure('Invalid input.');
      values[id] = value;
    }
    const current = fields();
    if (Object.keys(patch).some(id => !current.some(f => f.id === id))) return chatFailure('Field unavailable.');
    if (toolId === 'qr-code' && current.some(f => f.id === 'url' && !f.value)) return chatFailure('Provide a QR destination.');
    const tokens = work ? null : readProfileTokenDocument();
    const palette = work?.resolveColor ? { resolve: work.resolveColor.bind(work) } : tokens && createTokenSet(tokens.doc);
    const publicSwatches = work
      ? (work.palette ?? []).slice(0, 8)
      : tokens && palette && 'colors' in palette
        ? palette.colors().filter((c: { name: string; value: string }) => /^#[0-9a-f]{6}$/i.test(c.value)).slice(0, 8).map((c: { name: string; value: string }) => ({ name: c.name, value: c.value.toLowerCase() }))
        : [];
    const controls = current.map(({ id, type, label, value, options, required, pattern, min, max, step, maxLength }) => ({
      id, type, label, required, pattern, min, max, step, maxLength,
      options: options?.map(o => ({ label: o.label, value: o.value })),
      ...(type === 'color' && publicSwatches.length ? { palette: publicSwatches } : {}),
      value: type === 'color' ? resolveColorValue(palette, value) ?? ''
        : typeof value === 'object' ? '' : value,
    }));
    const applied = Object.fromEntries(controls.map(f => [f.id, f.value]));
    let openUrl: string;
    if (work) openUrl = workLink(work);
    else {
      // A web link with explicit inputs skips template seeding. Include only
      // public template settings and explicit edits, never the whole model.
      const publicFields = buildInputModel(manifest, { initial }).filter(f => Object.hasOwn(values, f.id) && !f.bindToProfile && !f.sharePrivacy
        && !['asset', 'file', 'blocks', 'table'].includes(f.type));
      const query = new URLSearchParams(serializeUrlState(publicFields));
      if (templateId) query.set('template', templateId);
      if (presetId) query.set('preset', presetId);
      openUrl = base + '/#/tool/' + toolId + '?' + query;
    }
    const content: ToolCallResult['content'] = [{ type: 'text', text: `${toolId} draft ready (rev ${draft.revision + 1}). Open in Lolly: ${openUrl}` }];
    if (!args.textOnly) {
      if (work) {
        const png = await work.preview(structuredClone(values), work.designSystem);
        if (!Buffer.from(png.subarray(0, 8)).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return chatFailure('Preview unavailable.');
        content.push({ type: 'image', mimeType: 'image/png', data: Buffer.from(png).toString('base64') });
      } else {
        const result = await callLookTool('lolly_look', { toolId, inputs: values, grid: false, maxSide: 320 }, render);
        const image = result.content.find(c => c.type === 'image');
        if (!image) return chatFailure('Preview failed. The draft is unchanged.');
        content.push(image);
      }
    }
    const permitted = new Set(fields().map(field => field.id));
    if (expired(draft) || draft.revision !== revision || current.some(f => !permitted.has(f.id)))
      return chatFailure('Draft changed or invitation expired. Refresh before editing.');
    const mutated = args.undo === true || Object.keys(patch).length > 0 || args.format !== undefined;
    if (args.undo === true) {
      draft.history = (draft.history ?? []).slice(0, -1);
      draft.values = values;
      draft.format = nextFormat;
      draft.revision++;
    } else if (!work || mutated) {
      if (mutated && draft.revision > 0) {
        draft.history = [...(draft.history ?? []), { values: structuredClone(draft.values), format: currentFormat }].slice(-5);
      }
      draft.values = values;
      draft.format = nextFormat;
      draft.revision++;
    }
    if (!work) {
      publicDrafts.set(draftId, draft);
      if (publicDrafts.size > 256) publicDrafts.delete(publicDrafts.keys().next().value!);
    }
    return {
      content,
      structuredContent: {
        draftId, toolId, revision: draft.revision, format: nextFormat,
        availableFormats: [...availableFormats],
        canUndo: (draft.history?.length ?? 0) > 0,
        controls, applied, openUrl, explicitPreview: toolId !== 'qr-code',
      },
    };
  } catch {
    return chatFailure('Unable to edit this draft. Check the inputs and invitation.');
  }
}

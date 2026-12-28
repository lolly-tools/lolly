// SPDX-License-Identifier: MPL-2.0
import { randomUUID } from 'node:crypto';
import { satisfiesRange } from '../../../engine/src/semver-range.ts';
import { type ToolManifest, validateManifest, ENGINE_VERSION, matchesShowIf, buildInputModel, createTokenSet, resolveColorValue, resolveChatInputs, serializeUrlState, updateInput } from '@lolly/engine';
import type { InputNoticeMap, InputValue } from '../../../engine/src/inputs.ts';
import { readProfileTokenDocument } from '@lolly-tools/node-shell/design-brief';
import { loadTemplateSeed, loadToolCached } from './catalog.ts';
import { cardResource } from './chat-card.ts';
import { callLookTool, type LookRender } from './look.ts';
import { InputMatchError, matchInputs } from './input-matches.ts';
import { object } from './negotiation.ts';
import { CHAT_EDIT_OUTPUT_SCHEMA } from './output-schemas.ts';
import type { ToolCallResult } from './protocol.ts';
import type { McpToolDef } from './tools.ts';

const chatProperties = {
  toolId: { type: 'string', description: 'New public draft only. Omit for QR codes and all follow-ups.' },
  templateId: { type: 'string', description: 'Built-in template for a new public draft.' },
  presetId: { type: 'string', description: 'Preset of the starting template.' },
  draftId: { type: 'string', description: 'Omit on creation. Copy the exact ID from the last result.' },
  patch: { type: 'object', maxProperties: 4, description: 'Only changed inputs. QR uses url for the destination and color for the ink (#rrggbb or a palette colour name).' },
  revision: { type: 'integer', minimum: 0, description: 'Last revision displayed. Pass with edits and Undo to reject stale requests.' },
  format: { type: 'string', enum: ['png'], description: 'Preview images are PNG. Use lolly_render for SVG files.' },
  undo: { type: 'boolean', description: 'Step back to the previous draft revision.' },
  textOnly: { type: 'boolean', description: 'Omit the PNG for text clients.' },
};
export const chatTool: McpToolDef = {
  name: 'lolly_chat_edit', title: 'Edit a Lolly draft',
  description: 'Create or edit a temporary draft. Start a public QR with {"patch":{"url":"https://example.org","color":"#112233"}}. For the next edit send only draftId, revision and patch. Returns a PNG and editor link. Never put private data in public links. Public drafts expire after 30 minutes (max 256 per process). Use lolly_render for final files or lolly_build_url for a stateless link.',
  inputSchema: { type: 'object', properties: chatProperties, additionalProperties: false },
  outputSchema: CHAT_EDIT_OUTPUT_SCHEMA,
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  _meta: { ui: { resourceUri: cardResource.uri } },
};

type Values = Record<string, unknown>;
interface DraftSnapshot {
  values: Values;
  fields: string[];
}
interface Draft {
  draftId: string;
  toolId: string;
  templateId?: string;
  presetId?: string;
  values: Values;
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
  /** Optional instance-owned definition for a tool outside this server's
   * catalog. Work supplies the resolved draft and renders the preview. */
  manifest?: ToolManifest;
  allowedInputs: readonly string[];
  lockedInputs: readonly string[];
  chatInputs?: readonly string[];
  resolveColor?(ref: string): unknown;
  palette?: readonly { name: string; value: string }[];
  /** An explicit colour constraint. A palette on its own just offers suggestions. */
  brandOnly?: boolean;
  preview(values: Values, designSystem: string): Promise<Uint8Array | { png: Uint8Array; inputNotices: InputNoticeMap }>;
}

// Public sessions are short-lived bearer references. Only the public route
// writes this cache. Work sessions stay on their originating instance.
const publicDrafts = new Map<string, Draft>();
const chatFailure = (text: string): ToolCallResult => ({ isError: true, content: [{ type: 'text', text }] });
const changedDraft = (): ToolCallResult => ({
  ...chatFailure('Draft changed. Refresh before editing.'),
  _meta: { 'lolly.tools/draftChanged': true },
});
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

type ChatNotice = { inputId?: string; severity: 'info' | 'warn' | 'error'; message: string };

function visibleNotices(input: InputNoticeMap | undefined, allowed: Set<string>, qr: boolean): ChatNotice[] {
  if (!input) return qr ? [{ severity: 'warn', message: 'Scan checks unavailable. Check this QR code in Lolly.' }] : [];
  const notices: ChatNotice[] = [];
  let hidden = false;
  for (const [inputId, notice] of Object.entries(input)) {
    if (!allowed.has(inputId)) { hidden = true; continue; }
    notices.push({ inputId, severity: notice.tone === 'warning' ? 'warn' : notice.tone, message: notice.text.slice(0, 512) });
  }
  if (hidden) notices.push({ severity: 'warn', message: 'Another field needs attention. Review the draft in Lolly.' });
  const rank = { error: 0, warn: 1, info: 2 };
  return notices.sort((a, b) => rank[a.severity] - rank[b.severity]);
}

export async function editChat(args: Values, render: LookRender, base: string, work?: WorkChat): Promise<ToolCallResult> {
  try {
    if (!work && Object.hasOwn(args, 'inputs') && !Object.hasOwn(args, 'patch')) {
      const { inputs, ...rest } = args;
      args = { ...rest, patch: inputs };
    }
    if (args.format === 'PNG') args = { ...args, format: 'png' };
    if (args.format === 'svg') return chatFailure('Previews are PNG. Use lolly_render for an SVG file.');
    const patch = args.patch === undefined ? {} : args.patch;
    if (Object.keys(args).some(key => !Object.hasOwn(chatProperties, key))) {
      return chatFailure('Unsupported draft option. Use toolId only when starting a public draft. Send changes in patch. PNG is included by default. For edits include draftId and revision.');
    }
    if (!object(patch) || Object.keys(patch).length > 4
      || ['toolId', 'templateId', 'presetId', 'draftId'].some(key => key in args && (typeof args[key] !== 'string' || !args[key]))
      || ('textOnly' in args && typeof args.textOnly !== 'boolean')
      || ('undo' in args && typeof args.undo !== 'boolean')
      || ('revision' in args && (!Number.isSafeInteger(args.revision) || Number(args.revision) < 0 || (!args.draftId && !work)))
      || ('format' in args && args.format !== 'png')
      || (args.undo === true && Object.keys(patch).length > 0)
      || (work && (args.toolId || args.templateId || args.presetId))) return chatFailure('Invalid draft request.');
    if (!work && args.presetId && !args.templateId) {
      return chatFailure('A presetId requires a templateId. To start a new tool use toolId and patch. Omit presetId.');
    }
    const draft = work ?? standalone(args);
    if (!draft || expired(draft) || (args.draftId && draft.draftId !== args.draftId)) {
      if (!work && args.draftId) return chatFailure('Draft unavailable or expired. For a new public draft omit draftId and revision. For an existing edit use the exact handle on the original server.');
      return chatFailure('Invitation or draft unavailable or expired.');
    }
    const { toolId, templateId, presetId, revision, draftId } = draft;
    if (args.revision !== undefined && args.revision !== revision) return changedDraft();
    if (!work && args.draftId && ((args.toolId && args.toolId !== toolId) || args.templateId || args.presetId)) {
      return chatFailure('Use the existing draftId and revision. Remove toolId, templateId and presetId.');
    }
    // A private definition belongs to the authenticated host. Neither the
    // public catalog nor a model may supply its template, hooks or values.
    const owned = work?.manifest;
    const system = work?.designSystem;
    if (owned && (templateId || presetId || owned.id !== toolId || !validateManifest(owned).valid
      || !satisfiesRange(ENGINE_VERSION, owned.engineVersion))) return chatFailure('Invalid instance tool definition.');
    const manifest = owned ?? (await loadToolCached(toolId)).manifest;
    const seed = templateId ? await loadTemplateSeed(toolId, templateId, presetId) : undefined;
    const inline = templateId ? manifest.templates?.find(t => t.id === templateId) : undefined;
    const preset = inline?.presets?.find(p => p.id === presetId);
    const layers = [manifest, inline ?? {}, seed?.template ?? {}, preset ?? {}, seed?.preset ?? {}, work ?? {}];
    const priorValues = { ...seed?.inputs, ...draft.values };
    const restored = args.undo === true ? draft.history?.at(-1) : undefined;
    if (args.undo === true && !restored) return chatFailure('Nothing to undo.');
    const values: Values = { ...priorValues };
    // The public QR pilot edits links. A different payload can carry credentials.
    if (!work && toolId === 'qr-code' && (values.payload ?? 'url') !== 'url') return chatFailure('Choose a URL template.');
    const initial = values as Record<string, InputValue>;
    let model = buildInputModel(manifest, { initial });
    const fields = () => resolveChatInputs(model, ...layers).filter(f => f.visible && !f.locked && !f.sharePrivacy
      && !f.bindToProfile && ['url', 'color', 'text', 'longtext', 'select', 'boolean', 'number'].includes(f.type)
      && !(f.swatchesOnly && f.palette === 'colourway-leads')
      && (!work || work.allowedInputs.includes(f.id)));
    const scope = fields();
    if (!scope.length) return chatFailure('No editable chat inputs.');
    const tokens = work ? null : readProfileTokenDocument();
    const palette = work?.resolveColor ? { resolve: work.resolveColor.bind(work) } : tokens && createTokenSet(tokens.doc);
    const swatches = work
      ? (work.palette ?? []).filter(p => /^#[0-9a-f]{6}$/i.test(p.value))
      : tokens && palette && 'colors' in palette
        ? palette.colors().filter((c: { name: string; value: string }) => /^#[0-9a-f]{6}$/i.test(c.value)).map((c: { name: string; value: string }) => ({ name: c.name, value: c.value.toLowerCase() }))
        : [];
    const matched = matchInputs(model, patch, swatches, new Set(scope.map(f => f.id)));
    const changed = restored ? restored.fields : Object.keys(matched.inputs);
    if (restored) {
      if (!changed?.length || changed.some(id => !scope.some(f => f.id === id))) return chatFailure('Undo unavailable for these fields.');
      for (const id of changed) {
        if (Object.hasOwn(restored.values, id)) values[id] = restored.values[id];
        else delete values[id];
      }
      model = buildInputModel(manifest, { initial });
    }
    for (const [id, value] of Object.entries(matched.inputs)) {
      const field = scope.find(f => f.id === id);
      if (!field || !allowedValue(field, value)) return chatFailure('Field unavailable or invalid.');
      model = updateInput(model, id, value);
      if (model.find(f => f.id === id)?.value !== value) return chatFailure('Invalid input.');
      values[id] = value;
    }
    const after = Object.fromEntries(model.map(f => [f.id, f.value]));
    const current = fields().map(field => ({
      ...field, options: field.options?.filter(o => matchesShowIf(o.showIf, after)),
    }));
    if (current.some(f => f.type === 'select' && changed.includes(f.id)
      && !f.options?.some(o => o.value === f.value))) return chatFailure('Option unavailable.');
    if (changed.some(id => !current.some(f => f.id === id))) return chatFailure('Field unavailable.');
    if (toolId === 'qr-code' && current.some(f => f.id === 'url' && !f.value)) return chatFailure('Provide a QR destination in patch.url.');
    const cardPalette = (value: unknown) => {
      const resolved = resolveColorValue(palette, value);
      const hex = typeof resolved === 'string' ? resolved.toLowerCase() : undefined;
      const selected = swatches.findIndex(p => p.value.toLowerCase() === hex);
      return selected < 8 ? swatches.slice(0, 8) : [...swatches.slice(0, 7), swatches[selected]!];
    };
    const coloursAllowed = () => current.every(field => {
      if (!work?.brandOnly && !field.swatchesOnly) return true;
      if (field.type !== 'color' || !changed.includes(field.id)) return true;
      const hex = resolveColorValue(palette, field.value);
      const approved = work ? work.palette : swatches;
      return typeof hex === 'string' && approved?.some(p => p.value.toLowerCase() === hex.toLowerCase());
    });
    if (!coloursAllowed()) return chatFailure('Choose an approved colour.');
    const controls = current.map(({ id, type, label, value, options, required, pattern, min, max, step, maxLength, swatchesOnly }) => ({
      id, type, label, required, pattern, min, max, step, maxLength,
      options: options?.map(o => ({ label: o.label, value: o.value })),
      ...(type === 'color' && swatches.length ? { palette: cardPalette(value) } : {}),
      ...(type === 'color' && (swatchesOnly || work?.brandOnly) ? { brandOnly: true } : {}),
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
    const content: ToolCallResult['content'] = [];
    let inputNotices: InputNoticeMap | undefined;
    if (!args.textOnly) {
      if (work) {
        const rendered = await work.preview(structuredClone(values), work.designSystem);
        const png = rendered instanceof Uint8Array ? rendered : rendered.png;
        if (!(rendered instanceof Uint8Array)) inputNotices = rendered.inputNotices;
        if (!Buffer.from(png.subarray(0, 8)).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return chatFailure('Preview unavailable.');
        content.push({ type: 'image', mimeType: 'image/png', data: Buffer.from(png).toString('base64') });
      } else {
        const result = await callLookTool('lolly_look', { toolId, inputs: values, grid: false, maxSide: 320 }, async request => {
          const rendered = await render(request);
          if ('inputNotices' in rendered) inputNotices = rendered.inputNotices;
          return rendered;
        });
        const image = result.content.find(c => c.type === 'image');
        if (!image) return chatFailure('Preview failed. The draft is unchanged.');
        content.push(image);
      }
    }
    const permitted = new Set(fields().map(field => field.id));
    if (expired(draft)) return chatFailure('Invitation or draft unavailable or expired.');
    if (work?.designSystem !== system || work?.manifest !== owned || draft.toolId !== toolId || draft.revision !== revision || !coloursAllowed() || current.some(f => !permitted.has(f.id))) return changedDraft();
    const notices = visibleNotices(inputNotices, permitted, toolId === 'qr-code');
    if (matched.matches.length && notices.length < 5) {
      notices.push({ severity: 'info', message: matched.matches.map(m => m.message).join(' ').slice(0, 512) });
    }
    const writes = changed.filter(id => values[id] !== priorValues[id]);
    if (restored) draft.history = (draft.history ?? []).slice(0, -1);
    else if (writes.length && (revision > 0 || work)) {
      const previous = Object.fromEntries(writes.filter(id => Object.hasOwn(priorValues, id)).map(id => [id, priorValues[id]]));
      draft.history = [...(draft.history ?? []), { values: structuredClone(previous), fields: writes }].slice(-5);
    }
    if (restored || writes.length || (!work && !revision)) {
      draft.values = values;
      draft.revision++;
    }
    const note = notices.map(n => n.message).join(' ');
    // Some clients expose only content. Keep the public edit handle out of
    // the shareable URL and never add an invitation handle to Work text.
    const followUp = work ? ` Revision ${draft.revision}.` : ` Edit with draftId ${draftId}, revision ${draft.revision} and a patch.`;
    content.unshift({ type: 'text', text: (note || toolId + ' draft ready.') + followUp + ' Open in Lolly: ' + openUrl });
    if (!work) {
      publicDrafts.set(draftId, draft);
      if (publicDrafts.size > 256) publicDrafts.delete(publicDrafts.keys().next().value!);
    }
    return {
      content,
      structuredContent: {
        draftId, toolId, revision: draft.revision, format: 'png', availableFormats: ['png'],
        ...(notices.length ? { notices } : {}),
        canUndo: draft.history?.at(-1)?.fields?.every(id => permitted.has(id)) ?? false,
        controls, applied, openUrl, explicitPreview: toolId !== 'qr-code',
      },
    };
  } catch (e) {
    if (e instanceof InputMatchError) return chatFailure(e.message);
    return chatFailure('Unable to edit this draft. Check the inputs and invitation.');
  }
}

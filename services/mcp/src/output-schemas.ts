// SPDX-License-Identifier: MPL-2.0
/**
 * Output schemas for the MCP tools whose definitions predate `structured.ts`.
 * Every declared property carries a concise description so clients know the
 * return shape without repeating field docs inside tool descriptions.
 */

import { BOOL, INT, STR, type Schema } from './structured.ts';

const desc = (schema: Schema, description: string): Schema => ({ ...schema, description });

const NOTICES = desc({
  type: 'array', maxItems: 5, items: {
    type: 'object', additionalProperties: false, required: ['severity', 'message'],
    properties: {
      inputId: desc(STR, 'Control that needs attention, when visible.'),
      severity: desc({ type: 'string', enum: ['info', 'warn', 'error'] }, 'How urgent the notice is.'),
      message: desc({ type: 'string', maxLength: 512 }, 'Guidance for this result.'),
    },
  },
}, 'Warnings and checks for this result.');

const ISSUE_SCHEMA: Schema = {
  type: 'object',
  description: 'A single validation or Design structure finding.',
  properties: {
    path: desc(STR, 'JSON path or input id where the issue occurred.'),
    message: desc(STR, 'Human-readable description of the issue.'),
    id: desc(STR, 'Optional stable finding code.'),
    layerId: desc(STR, 'Optional Design layer id.'),
    artboardId: desc(STR, 'Optional Design artboard id.'),
  },
  required: ['path', 'message'],
  additionalProperties: true,
};

const CHANGE_SET_SCHEMA: Schema = {
  type: 'object',
  description: 'Added, removed and modified entries for one document section.',
  additionalProperties: true,
};

export const COMPILE_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  description: 'Compiled Lolly document plus input validation results.',
  properties: {
    document: desc({ type: 'object', additionalProperties: true }, 'Compiled Lolly document payload for lolly_inspect, lolly_measure, lolly_diff or lolly_package.'),
    model: desc({ type: 'array', items: { type: 'object', additionalProperties: true } }, 'Resolved input model items with defaults and values.'),
    warnings: desc({ type: 'array', items: STR }, 'Hook or asset warnings emitted during compilation.'),
    notices: NOTICES,
    validation: desc({ type: 'object', additionalProperties: true }, 'Validation report produced for the resolved inputs.'),
    designVersion: desc(STR, 'Optional Design schema version.'),
    motion: desc({ type: 'object', additionalProperties: true }, 'Optional compiled motion cue timing summary.'),
    template: desc({ type: 'object', additionalProperties: true }, 'Optional template and preset metadata applied before compilation.'),
    authoring: desc({ type: 'object', additionalProperties: true }, 'Optional Design authoring lowering notes.'),
  },
  required: ['document', 'model', 'warnings', 'validation'],
  additionalProperties: true,
};

export const INSPECT_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  description: 'Document summary, file metadata inspection, forensic report, production contract report or motion report.',
  anyOf: [
    {
      type: 'object',
      description: 'Compiled Lolly document inspection summary.',
      properties: {
        toolId: desc(STR, 'Tool id that produced the document.'),
        toolVersion: desc(STR, 'Tool manifest version.'),
        inputs: desc({ type: 'array', items: STR }, 'Input ids present in the document.'),
        assets: desc({ type: 'array', items: STR }, 'Asset ids referenced by the document.'),
        bytes: desc(INT, 'Approximate serialized document size in bytes.'),
        designVersion: desc(STR, 'Optional Design schema version.'),
        design: desc({ type: 'object', additionalProperties: true }, 'Optional Design layer structure summary.'),
      },
      required: ['toolId', 'toolVersion', 'inputs', 'assets', 'bytes'],
      additionalProperties: true,
    },
    {
      type: 'object',
      description: 'Raw file bytes inspection summary.',
      properties: {
        bytes: desc(INT, 'Decoded file size in bytes.'),
        metadata: desc({ type: ['object', 'null'], additionalProperties: true }, 'Extracted file metadata (EXIF/XMP/PNG/PDF) or null.'),
      },
      required: ['bytes', 'metadata'],
      additionalProperties: true,
    },
    {
      type: 'object',
      description: 'Motion, production or forensic bytes inspection report.',
      properties: {
        version: desc({ type: 'number' }, 'Report format version when present.'),
        ok: desc({ type: ['boolean', 'null'] }, 'Overall pass/fail verdict when determined, or null.'),
        checks: desc({ type: 'array', items: { type: 'object', additionalProperties: true } }, 'Per-check results when present.'),
      },
      additionalProperties: true,
    },
  ],
};

export const MEASURE_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  description: 'Physical dimensions, box count, asset byte sizes and optional gamut summary for a compiled document.',
  properties: {
    width: desc({ type: 'number' }, 'Document width in `unit`.'),
    height: desc({ type: 'number' }, 'Document height in `unit`.'),
    unit: desc(STR, 'Measurement unit (px, mm, cm, in or pt).'),
    dpi: desc({ type: 'number' }, 'Dots per inch used for physical conversions.'),
    boxes: desc(INT, 'Number of Design boxes or layout elements.'),
    assets: desc({ type: 'array', items: { type: 'object', additionalProperties: true } }, 'Referenced assets and their resolved byte counts.'),
    bytes: desc(INT, 'Serialized document size in bytes.'),
    assetBytes: desc(INT, 'Total bytes across resolved assets.'),
    gamut: desc(STR, 'Optional colour gamut summary.'),
  },
  required: ['width', 'height', 'unit', 'dpi', 'boxes', 'assets', 'bytes', 'assetBytes'],
  additionalProperties: true,
};

export const VALIDATE_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  description: 'Input validation and Design structure report.',
  properties: {
    ok: desc(BOOL, 'True when there are no blocking errors.'),
    errors: desc({ type: 'array', items: ISSUE_SCHEMA }, 'Blocking validation errors to fix before rendering.'),
    warnings: desc({ type: 'array', items: ISSUE_SCHEMA }, 'Non-blocking warnings.'),
    info: desc({ type: 'array', items: ISSUE_SCHEMA }, 'Informational notes.'),
    design: desc({ type: 'object', additionalProperties: true }, 'Optional Design structure inspection findings.'),
    template: desc({ type: 'object', additionalProperties: true }, 'Optional template and preset metadata applied.'),
    authoring: desc({ type: 'object', additionalProperties: true }, 'Optional Design authoring lowering notes.'),
  },
  required: ['ok', 'errors', 'warnings', 'info'],
  additionalProperties: true,
};

export const DIFF_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  description: 'Semantic diff grouped by document section.',
  properties: {
    inputs: desc(CHANGE_SET_SCHEMA, 'Changed input values between a and b.'),
    boxes: desc(CHANGE_SET_SCHEMA, 'Changed Design layer boxes between a and b.'),
    tokens: desc(CHANGE_SET_SCHEMA, 'Changed design token references between a and b.'),
    assets: desc(CHANGE_SET_SCHEMA, 'Changed asset references between a and b.'),
    designVersion: desc(CHANGE_SET_SCHEMA, 'Design schema version difference, if any.'),
  },
  required: ['inputs', 'boxes', 'tokens', 'assets', 'designVersion'],
  additionalProperties: true,
};

export const LIST_TOOLS_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  description: 'Matching tools from the active catalog.',
  properties: {
    count: desc(INT, 'Number of matching tools returned.'),
    suggestion: desc({
      type: 'object',
      properties: { id: desc(STR, 'Tool id to check.'), name: desc(STR, 'Tool display name.') },
      required: ['id', 'name'],
      additionalProperties: false,
    }, 'Possible name match when no tool matched all search words. Check before use.'),
    tools: desc({
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: desc(STR, 'Unique tool slug to pass to lolly_describe_tool or lolly_render.'),
          name: desc(STR, 'Display name of the tool.'),
          description: desc(STR, 'Short summary of what the tool generates.'),
          status: desc({ type: 'string', enum: ['official', 'community', 'experimental'] }, 'Release status; experimental exports are watermarked by default.'),
          formats: desc({ type: 'array', items: STR }, 'Supported export formats.'),
          width: desc({ type: 'number' }, 'Default canvas width in px.'),
          height: desc({ type: 'number' }, 'Default canvas height in px.'),
          exportable: desc(BOOL, 'Whether the tool can export rendered files.'),
        },
        required: ['id', 'name', 'status'],
        additionalProperties: true,
      },
    }, 'Matching catalog tool entries.'),
  },
  required: ['count', 'tools'],
  additionalProperties: false,
};

export const DESCRIBE_TOOL_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  description: 'Complete manifest contract and input schema for one catalog tool.',
  properties: {
    id: desc(STR, 'Unique tool slug.'),
    name: desc(STR, 'Display name of the tool.'),
    description: desc(STR, 'Tool description from the manifest.'),
    status: desc({ type: 'string', enum: ['official', 'community', 'experimental'] }, 'Release status.'),
    version: desc(STR, 'Tool manifest version.'),
    formats: desc({ type: 'array', items: STR }, 'Supported output formats.'),
    width: desc({ type: 'number' }, 'Default canvas width in px.'),
    height: desc({ type: 'number' }, 'Default canvas height in px.'),
    transform: desc(BOOL, 'True when this is a file-in/bytes-out utility for lolly_transform.'),
    note: desc(STR, 'Optional status caveat, e.g. experimental watermarking.'),
    inputSchema: desc({ type: 'object', additionalProperties: true }, 'JSON Schema accepted under `inputs` in lolly_render, lolly_validate and lolly_build_url.'),
    examples: desc({ type: 'array', items: { type: 'object', additionalProperties: true } }, 'Sample input sets showing typical usage.'),
    templates: desc({ type: 'array', items: { type: 'object', additionalProperties: true } }, 'Built-in templates and presets.'),
    emojiSets: desc({ type: 'array', items: { type: 'object', additionalProperties: true } }, 'Registered emoji set ids and licences accepted by `emoji`.'),
    workflow: desc(STR, 'Recommended call sequence for this tool.'),
  },
  required: ['id', 'name', 'status', 'version', 'formats', 'width', 'height', 'transform', 'inputSchema', 'examples', 'templates', 'emojiSets', 'workflow'],
  additionalProperties: true,
};

export const BUILD_URL_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  description: 'Shareable editor URL and raw render URL built from validated inputs.',
  properties: {
    editUrl: desc(STR, 'Editable lolly.tools URL reproducing these inputs and export controls.'),
    renderUrl: desc({ type: ['string', 'null'] }, 'Direct render URL, or null when unavailable for this configuration.'),
    query: desc(STR, 'Serialized URL query string.'),
    designWarnings: desc(INT, 'Number of Design validation warnings, when Design checks ran.'),
  },
  required: ['editUrl', 'renderUrl', 'query'],
  additionalProperties: false,
};

export const RENDER_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  description: 'Rendered asset metadata, provenance summary and editable link. Image/file bytes travel in content blocks.',
  properties: {
    toolId: desc(STR, 'Rendered tool id.'),
    format: desc(STR, 'Actual emitted output format.'),
    mime: desc(STR, 'MIME type of the rendered bytes.'),
    bytes: desc(INT, 'Byte length of the rendered file.'),
    tier: desc(STR, 'Render tier used (e.g. A or B).'),
    editUrl: desc(STR, 'Editable lolly.tools link when link is not false.'),
    renderUrl: desc({ type: ['string', 'null'] }, 'Direct render URL when available.'),
    watermarked: desc(BOOL, 'True when the tool applied Lolly experimental watermarking.'),
    warnings: desc({ type: 'array', items: STR }, 'Non-fatal render warnings.'),
    notices: NOTICES,
    designWarnings: desc(INT, 'Number of Design validation warnings, when present.'),
    delivered: desc({ type: 'string', enum: ['inline', 'resource_link'] }, 'Whether bytes are attached inline or as a private download link.'),
    rights: desc({ type: 'object', additionalProperties: true }, 'Optional creative source attribution and licence notes.'),
    designRecord: desc({ type: 'object', additionalProperties: true }, 'Optional design-system provenance record read back from the file.'),
    intentRecord: desc({ type: 'object', additionalProperties: true }, 'Optional intent record read back from the file.'),
    credential: desc({ type: 'object', additionalProperties: true }, 'Optional C2PA credential outcome read back from the file.'),
    lock: desc({ type: 'object', additionalProperties: true }, 'Optional PDF/ZIP open-password outcome read back from the file.'),
    textReport: desc({ type: 'object', additionalProperties: true }, 'Optional text shaping/overflow report.'),
    production: desc({ type: 'object', additionalProperties: true }, 'Optional production contract check report.'),
    productionAttempts: desc(INT, 'Number of production repair attempts executed.'),
  },
  required: ['toolId', 'format', 'mime', 'bytes', 'tier', 'watermarked', 'warnings', 'delivered'],
  additionalProperties: true,
};

export const TRANSFORM_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  description: 'Transformed file metadata. Output bytes travel in the attached resource or download link.',
  properties: {
    toolId: desc(STR, 'Transform tool id executed.'),
    warnings: desc({ type: 'array', items: STR }, 'Input warnings for this file.'),
    notices: NOTICES,
    filename: desc(STR, 'Output filename.'),
    mime: desc(STR, 'Output MIME type.'),
    bytes: desc(INT, 'Output byte length.'),
    tier: desc(STR, 'Execution tier used.'),
    watermarked: desc(BOOL, 'Always false for on-device transforms.'),
    provenanceAdded: desc(BOOL, 'Always false for on-device transforms.'),
    delivered: desc({ type: 'string', enum: ['inline', 'resource_link'] }, 'Whether bytes are attached inline or as a private download link.'),
  },
  required: ['toolId', 'filename', 'mime', 'bytes', 'tier', 'watermarked', 'provenanceAdded', 'delivered'],
  additionalProperties: false,
};

export const REDACT_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  description: 'Redacted copy metadata. Rebuilt file bytes travel in the attached resource or download link.',
  properties: {
    notices: NOTICES,
    warnings: desc({ type: 'array', items: STR }, 'Input warnings for this file.'),
    filename: desc(STR, 'Output filename for the redacted copy.'),
    mime: desc(STR, 'Output MIME type.'),
    bytes: desc(INT, 'Byte length of the redacted copy.'),
    tier: desc(STR, 'Execution tier used.'),
    barsApplied: desc(INT, 'Number of redaction bars applied and verified.'),
    resigned: desc(BOOL, 'True when a fresh Content Credential was stamped on the redacted copy.'),
    watermarked: desc(BOOL, 'Always false for on-device redaction.'),
    delivered: desc({ type: 'string', enum: ['inline', 'resource_link'] }, 'Whether bytes are attached inline or as a private download link.'),
  },
  required: ['filename', 'mime', 'bytes', 'tier', 'barsApplied', 'resigned', 'watermarked', 'delivered'],
  additionalProperties: false,
};

export const VERIFY_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  description: 'Content Credentials (C2PA) verification verdict, metadata, creative sources and six fixed findings.',
  properties: {
    verdict: desc(STR, 'Legacy verdict slug (e.g. made-with-lolly, credential-intact, no-credential).'),
    resolved: desc({ type: 'object', additionalProperties: true }, 'Engine-resolved verdict state, tone and flags.'),
    report: desc({ type: 'object', additionalProperties: true }, 'Full C2PA verification report including signer, history and checks.'),
    metadata: desc({ type: ['object', 'null'], additionalProperties: true }, 'Embedded file metadata (EXIF/XMP/format) or null.'),
    rights: desc({ type: 'object', additionalProperties: true }, 'Optional creative source attribution and licence block.'),
    findings: desc({
      type: 'array',
      items: { type: 'object', additionalProperties: true },
    }, 'Six ordered findings: credential, made-with, ai, licence, personal and hidden.'),
  },
  required: ['verdict', 'resolved', 'report', 'metadata', 'findings'],
  additionalProperties: false,
};

export const CHAT_EDIT_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  description: 'Updated chat draft state, resolved control definitions and editor link.',
  properties: {
    draftId: desc(STR, 'Draft reference to pass on follow-up edits.'),
    toolId: desc(STR, 'Active tool id for this draft.'),
    revision: desc(INT, 'Monotonic draft revision counter.'),
    format: desc({ type: 'string', enum: ['png'] }, 'Active preview format.'),
    availableFormats: desc({ type: 'array', items: { type: 'string', enum: ['png'] } }, 'Preview formats allowed for this tool.'),
    notices: NOTICES,
    canUndo: desc(BOOL, 'True when the draft has a previous snapshot to restore.'),
    controls: desc({ type: 'array', items: { type: 'object', additionalProperties: true } }, 'Editable controls exposed for this draft with current values and constraints.'),
    applied: desc({ type: 'object', additionalProperties: true }, 'Map of control id to active value.'),
    openUrl: desc(STR, 'Editor URL opening this draft.'),
    explicitPreview: desc(BOOL, 'True when the preview comes from a tool other than qr-code.'),
  },
  required: ['draftId', 'revision', 'controls', 'applied', 'openUrl', 'explicitPreview'],
  additionalProperties: false,
};

export const LOOK_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  description: 'Metadata describing each rendered look preview attached as image content.',
  properties: {
    looks: desc({
      type: 'array',
      items: {
        type: 'object',
        properties: {
          sizeId: desc(STR, 'Responsive size id when staging with size/sizes.'),
          refused: desc(BOOL, 'True when the responsive template refused this size.'),
          message: desc(STR, 'Refusal message when refused is true.'),
          label: desc(STR, 'Source label shown.'),
          frame: desc({ type: 'object', additionalProperties: true }, 'Full document coordinate frame (x, y, w, h).'),
          region: desc({ type: 'object', additionalProperties: true }, 'Displayed region in document units.'),
          whole: desc(BOOL, 'True when the full document is shown.'),
          width: desc(INT, 'Returned PNG width in pixels.'),
          height: desc(INT, 'Returned PNG height in pixels.'),
          pxPerUnit: desc({ type: 'number' }, 'Scale factor in pixels per document unit.'),
          spacing: desc({ type: 'number' }, 'Grid spacing in document units (0 when disabled).'),
          units: desc(STR, 'Description of the coordinate unit system.'),
          warnings: desc({ type: 'array', items: STR }, 'Non-fatal render warnings.'),
        },
        additionalProperties: true,
      },
    }, 'One entry per returned look or refused responsive size.'),
  },
  required: ['looks'],
  additionalProperties: false,
};

export const SAMPLE_COLOR_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  description: 'Sampled colours in document units with nearest active design-system colour and OKLab delta-E.',
  properties: {
    warnings: desc({ type: 'array', items: STR }, 'Warnings from drawing the source.'),
    frame: desc({ type: 'object', additionalProperties: true }, 'Full document coordinate frame.'),
    units: desc(STR, 'Coordinate unit explanation.'),
    radius: desc({ type: 'number' }, 'Averaging disc radius in document units.'),
    samples: desc({ type: 'array', items: { type: 'object', additionalProperties: true } }, 'Per-point colour readings and nearest brand swatch matches.'),
  },
  required: ['frame', 'units', 'radius', 'samples'],
  additionalProperties: false,
};

export const TRACE_EDGES_OUTPUT_SCHEMA: Schema = {
  type: 'object',
  description: 'Detected edge polylines in document units, longest first.',
  properties: {
    warnings: desc({ type: 'array', items: STR }, 'Warnings from drawing the source.'),
    frame: desc({ type: 'object', additionalProperties: true }, 'Full document coordinate frame.'),
    region: desc({ type: 'object', additionalProperties: true }, 'Searched region in document units.'),
    units: desc(STR, 'Coordinate unit explanation.'),
    lines: desc({ type: 'array', items: { type: 'object', additionalProperties: true } }, 'Traced polylines with optional ready Design path layers.'),
  },
  required: ['frame', 'region', 'units', 'lines'],
  additionalProperties: false,
};

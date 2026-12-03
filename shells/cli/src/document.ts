// SPDX-License-Identifier: MPL-2.0
/** CLI transport for the document API. JSON goes to stdout; package bytes may
 * go to a file. */
import { readFile, writeFile } from 'node:fs/promises';
import { compileDocument, diffDocuments, documentSchema, inspectDocument, measureDocument, optimizeDocument, packageDocument, validateDocument } from '@lolly/engine';
import { createCliBridge } from './bridge.ts';
import { loadToolOrThrow, readProfile, readToolFile } from './run.ts';
import { declaredRunFontFamilies, readNodeFontTable } from '@lolly-tools/node-shell/pack-fonts';
import { inspectPath } from '@lolly-tools/node-shell/inspect';
import { note } from './output.ts';
import { VALIDATION_NOT_CHECKED, VALIDATION_SCOPE } from './validation-scope.ts';

const jsonFile = async (path: string): Promise<any> => JSON.parse(await readFile(path, 'utf8'));

/**
 * `--inputs` for Design with its authoring keys (`$in`, `$style`, `$stack` and the rest,
 * plan 291 W5) lowered to stored rows first; any other tool's inputs, and Design inputs
 * with no authoring key, are returned as they were.
 */
async function toolInputs(toolId: string, inputsPath: string | undefined): Promise<Record<string, unknown>> {
  const inputs = inputsPath ? await jsonFile(inputsPath) : {};
  if (toolId !== 'design') return inputs;
  const { hasDesignAuthoring } = await import('@lolly/engine');
  if (!hasDesignAuthoring(inputs)) return inputs;
  const { lowerDesignDocument } = await import('./authoring.ts');
  return (await lowerDesignDocument(inputs, { what: '--inputs' })).values;
}

async function compile(toolId: string, inputsPath?: string, profilePath?: string) {
  const { JSDOM } = await import('jsdom');
  const dom = new JSDOM('<!doctype html><html><body><div id="canvas"></div></body></html>');
  const g = globalThis as Record<string, unknown>; const prev = { window: g.window, document: g.document, Element: g.Element };
  g.window = dom.window; g.document = dom.window.document; g.Element = dom.window.Element;
  try {
    const tool = await loadToolOrThrow(toolId, readToolFile);
    const host = await createCliBridge({ dom: dom as never, profile: await readProfile(profilePath), networkAllowlist: tool.manifest.network?.allowlist });
    return compileDocument(tool, await toolInputs(toolId, inputsPath) as Parameters<typeof compileDocument>[1], { host });
  } finally { g.window = prev.window; g.document = prev.document; g.Element = prev.Element; dom.window.close(); }
}

export async function documentCli(command: string, positionals: string[], flags: Record<string, string>): Promise<void> {
  if (command === 'inspect' && flags['production-reference'] && !flags.production) throw new Error('--production-reference requires --production.');
  let value: unknown;
  if (command === 'compile') {
    if (!positionals[0]) throw new Error('usage: lolly compile <tool-id> [--inputs=file.json]');
    value = await compile(positionals[0], flags.inputs, flags['user-profile']);
  } else if (command === 'schema') {
    if (!positionals[0]) throw new Error('usage: lolly schema <tool-id>');
    if (positionals[0].toLowerCase().endsWith('.json')) {
      const { lowerDesignDocument } = await import('./authoring.ts');
      const doc = await jsonFile(positionals[0]);
      const lowered = await lowerDesignDocument(doc, { what: 'schema', file: flags.file });
      const tool = await loadToolOrThrow('design', readToolFile);
      value = documentSchema({ ...tool.manifest, inputs: lowered.inputs.map(field => field.input) as typeof tool.manifest.inputs });
      const properties = (value as { properties: Record<string, Record<string, unknown>> }).properties;
      for (const { input } of lowered.inputs) {
        const property = properties[input.id]!;
        if (input.step !== undefined) property.step = input.step;
        if (input.options) property.oneOf = input.options.map(option => ({ const: option.value, title: option.label }));
      }
      // Plan 377: the rows a `$flow` grid takes (`--rows`), one object a row, keyed by slot.
      const { designFlowSlots } = await import('@lolly/engine');
      const flow = designFlowSlots(doc);
      if (flow) {
        const schema = value as Record<string, unknown>;
        schema.$defs = {
          ...(schema.$defs && typeof schema.$defs === 'object' ? schema.$defs : {}),
          rows: {
            type: 'array',
            description: `The rows --rows reads into the $flow grid "${flow.grid}": a CSV or TSV whose first row lists these slots. An empty cell leaves that layer out.`,
            items: {
              type: 'object',
              properties: {
                ...Object.fromEntries(flow.slots.map(({ slot, kind }) => [slot, { type: ['string', 'null'], description: `Fills the ${kind} layer.` }])),
                ...Object.fromEntries(flow.spans.map(span => [span, { type: 'integer', minimum: 1 }])),
              },
              additionalProperties: false,
            },
          },
        };
      }
    } else value = documentSchema(await loadToolOrThrow(positionals[0], readToolFile));
  } else if (command === 'diff') {
    if (!positionals[0] || !positionals[1]) throw new Error('usage: lolly diff <a.json> <b.json>');
    value = diffDocuments(await jsonFile(positionals[0]), await jsonFile(positionals[1]));
  } else if (command === 'validate') {
    if (!positionals[0]) throw new Error('usage: lolly validate <document.json|tool-id> --document [--inputs=file.json]');
    let result: ReturnType<typeof validateDocument>;
    if (positionals[0].toLowerCase().endsWith('.json') && !flags.inputs) {
      result = validateDocument({ kind: 'document', value: await jsonFile(positionals[0]) });
    } else {
      const tool = await loadToolOrThrow(positionals[0], readToolFile);
      const fonts = await readNodeFontTable();
      result = validateDocument({ kind: 'inputs', manifest: tool.manifest, value: await toolInputs(positionals[0], flags.inputs) }, { fontFamilies: [...[...fonts.system, ...fonts.pack].map(face => face.family), ...await declaredRunFontFamilies()] });
    }
    // Standard output is the JSON document it has always been, with what was not checked
    // added. The same facts go to standard error as sentences for a person reading along.
    value = { ...result, notChecked: VALIDATION_NOT_CHECKED };
    note(VALIDATION_SCOPE);
  } else {
    if (!positionals[0]) throw new Error(`usage: lolly ${command} <document.json>`);
    const isJsonDocument = positionals[0].toLowerCase().endsWith('.json');
    const document = isJsonDocument ? await jsonFile(positionals[0]) : null;
    if (command === 'inspect' && flags.forensic) {
      if (flags.production || flags.motion) throw new Error('--forensic requires a separate assessment from production and motion checks.');
      const { inspectForensicBytes } = await import('@lolly-tools/node-shell/forensic');
      value = await inspectForensicBytes(new Uint8Array(await readFile(positionals[0])), positionals[0], { pageCap: flags['page-cap'] ? Number(flags['page-cap']) : undefined });
    } else if (command === 'inspect' && flags.production) {
      const { inspectProductionBytes, productionContractFile, productionFile } = await import('@lolly-tools/node-shell/production');
      const contract = await productionContractFile(flags.production);
      value = await inspectProductionBytes(await productionFile(positionals[0], 32 * 1024 * 1024), contract, flags['production-reference'] ? await productionFile(flags['production-reference'], 32 * 1024 * 1024) : undefined);
    } else if (command === 'inspect') value = document && document.toolId && document.hydrated ? inspectDocument(document) : await inspectPath(positionals[0]);
    else if (command === 'measure') {
      if (!document) throw new Error('measure requires a compiled document JSON file');
      value = measureDocument(document, { width: flags.width, height: flags.height, unit: flags.unit, dpi: flags.dpi ? Number(flags.dpi) : undefined });
    }
    else if (command === 'optimize') {
      if (document) value = await optimizeDocument(document);
      else {
        const format = (flags.format ?? positionals[0].split('.').pop()?.replace('jpg', 'jpeg')) as 'jpeg' | 'png' | 'svg';
        const optimized = await optimizeDocument(new Uint8Array(await readFile(positionals[0])), { format });
        if (flags.output && flags.output !== '-') { await writeFile(flags.output, optimized.value); value = { output: flags.output, savedBytes: optimized.savedBytes, stages: optimized.stages }; }
        else { process.stdout.write(optimized.value); return; }
      }
    }
    else if (command === 'package') {
      const packed = await packageDocument(document);
      if (flags.output && flags.output !== '-') { await writeFile(flags.output, packed.bytes); value = { ...packed.manifest, output: flags.output, bytes: packed.bytes.byteLength }; }
      else { process.stdout.write(packed.bytes); return; }
    } else throw new Error(`unknown document verb: ${command}`);
  }
  process.stdout.write(JSON.stringify(value, null, 2) + '\n');
}

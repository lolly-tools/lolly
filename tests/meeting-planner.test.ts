// SPDX-License-Identifier: MPL-2.0
/**
 * Meeting Planner (community/meeting-planner) - viewport decoding and fallback alignment.
 *
 * Loads the shipped tool files and executes the real hooks and template zoom parser
 * against URL-encoded, literal-comma, empty, and malformed mapZoom values.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { baseHost } from './helpers/host.ts';

const COMMUNITY = join(dirname(fileURLToPath(import.meta.url)), '..', 'community');
const TOOL_DIR = join(COMMUNITY, 'meeting-planner');
const SKIP = !existsSync(TOOL_DIR) && 'community/meeting-planner not mounted';
const fetchFile = (path: string) => readFile(join(COMMUNITY, path), 'utf8');

const tool: any = SKIP ? null : await loadTool('meeting-planner', fetchFile);
const TEMPLATE = SKIP ? '' : readFileSync(join(TOOL_DIR, 'template.html'), 'utf8');

/** Extract and run the template's exact restoreT IIFE for a given mapZoomIn value. */
function parseZoom(mapZoomIn: string): { k: number; x: number; y: number } | null {
  const match = /var restoreT = window\.__mpZoom \|\| \(function\(\) \{([\s\S]*?)\n {4}\}\)\(\);/.exec(TEMPLATE);
  assert.ok(match, 'restoreT block must exist in template.html');
  const d3 = {
    zoomIdentity: {
      translate(x: number, y: number) {
        return {
          scale(k: number) {
            return { k, x, y };
          },
        };
      },
    },
  };
  return vm.runInNewContext(`(function() {${match[1]}\n})()`, { mapZoomIn, d3 }) as { k: number; x: number; y: number } | null;
}

test('mapZoom decodes URL-encoded defaults and literal comma viewports', { skip: SKIP }, async () => {
  const rt = await createRuntime(tool, baseHost(), {});
  const defaultZoom = String(rt.getHydratedString('{{_mapZoom}}'));
  assert.equal(defaultZoom, '2.2511%2C-348.76%2C-147.81');
  assert.deepEqual(parseZoom(defaultZoom), { k: 2.2511, x: -348.76, y: -147.81 });
  assert.deepEqual(parseZoom('2.2511,-348.76,-147.81'), { k: 2.2511, x: -348.76, y: -147.81 });
  assert.equal(parseZoom(''), null);
  assert.equal(parseZoom('2.2511%2C%2C-147.81'), null);
  assert.equal(parseZoom('100%ZZ'), null);
  assert.equal(parseZoom('0,10,20'), null);
  assert.equal(parseZoom('1.5,NaN,20'), null);
});

test('hooks.js fallbacks for theme and projection match tool.json defaults', { skip: SKIP }, () => {
  const byId = new Map<string, any>(tool.manifest.inputs.map((i: any) => [i.id, i]));
  const result = new Function('host', `${tool.hooksSource}\nreturn compute({});`)(baseHost());
  assert.equal(result.theme, byId.get('theme').default);
  assert.equal(result._theme, byId.get('theme').default);
  assert.equal(result.projection, byId.get('projection').default);
  assert.equal(result._projection, byId.get('projection').default);
});

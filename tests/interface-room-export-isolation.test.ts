// SPDX-License-Identifier: MPL-2.0
/**
 * Interface-room export isolation (plan 384 section 6).
 *
 * No interface-room leaf (`color.chrome.*` or `lolly.ui.*`) may reach a tool
 * canvas or an exported file. Exporting representative tools under each of the
 * four interface-room fixtures, with and without its `color.chrome.*` and
 * `lolly.ui.*` leaves, must produce byte-identical output.
 *
 *   node --test tests/interface-room-export-isolation.test.ts
 */
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createNodeDesignSystem } from '../packages/node-shell/src/design-systems.ts';
import { configureOutput, resetOutput } from '../shells/cli/src/output.ts';
import { runToolCli } from '../shells/cli/src/run.ts';

process.env.LOLLY_PROFILE = 'lolly-demo';

const FIXTURES_DIR = fileURLToPath(new URL('./fixtures/interface-rooms', import.meta.url));
const FIXTURE_NAMES = ['bright-lead', 'dark-first', 'square-flat', 'warm-paper'] as const;

type Rec = Record<string, unknown>;

const isRecord = (v: unknown): v is Rec => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Remove `color.chrome` and `lolly.ui` branches from every token set in a DTCG document. */
function stripInterfaceLeaves(doc: Rec): Rec {
  const clone = structuredClone(doc) as Rec;
  for (const [key, set] of Object.entries(clone)) {
    if (key.startsWith('$') || !isRecord(set)) continue;
    if (isRecord(set.color) && 'chrome' in set.color) {
      delete set.color.chrome;
    }
    if (isRecord(set.lolly)) {
      delete set.lolly.ui;
      if (Object.keys(set.lolly).length === 0) delete set.lolly;
    }
  }
  return clone;
}

/** Ensure a fixture carries explicit `color.chrome.*` and `lolly.ui.*` leaves so
 *  the comparison always exercises both namespaces even on derived-room fixtures. */
function withExplicitInterfaceLeaves(doc: Rec): Rec {
  const clone = structuredClone(doc) as Rec;
  if (!isRecord(clone.base)) clone.base = {};
  const base = clone.base as Rec;
  if (!isRecord(base.lolly)) base.lolly = {};
  const lolly = base.lolly as Rec;
  if (!isRecord(lolly.ui)) lolly.ui = {};
  const ui = lolly.ui as Rec;
  ui.mode ??= { $type: 'string', $value: 'dark' };
  ui.depth ??= { $type: 'string', $value: 'flat' };
  for (const theme of ['light', 'dark'] as const) {
    const set = clone[theme];
    if (!isRecord(set)) continue;
    if (!isRecord(set.color)) set.color = { $type: 'color' };
    const color = set.color as Rec;
    if (!isRecord(color.chrome)) color.chrome = {};
    const chrome = color.chrome as Rec;
    chrome.page ??= { $value: theme === 'dark' ? '#14171f' : '#f7f3eb' };
    chrome.accent ??= { $value: theme === 'dark' ? '#ffb547' : '#0d7f73' };
  }
  return clone;
}

const DESIGN_BOXES = JSON.stringify([
  { id: 'frame', kind: 'frame', x: 0, y: 0, w: 400, h: 200, bg: '{color.semantic.surface}' },
  { id: 'lead', kind: 'box', x: 16, y: 16, w: 120, h: 168, frame: 'frame', bg: '{color.semantic.primary}' },
  { id: 'copy', kind: 'text', x: 152, y: 40, w: 220, h: 80, frame: 'frame', text: 'Harbour Press', color: '{color.semantic.text}' },
]);

const TOOLS: ReadonlyArray<{ id: string; params: Record<string, string> }> = [
  { id: 'qr-code', params: { url: 'https://lolly.tools', color: '{color.semantic.primary}', 'no-provenance': '1' } },
  { id: 'design', params: { boxes: DESIGN_BOXES, s: '1', 'no-provenance': '1' } },
  { id: 'wordmark', params: { 'input.text': 'Harbour', 'no-provenance': '1' } },
];

async function renderAll(stateDir: string, doc: Rec, outDir: string, suffix: string): Promise<Map<string, Buffer>> {
  const prevState = process.env.LOLLY_STATE_DIR;
  process.env.LOLLY_STATE_DIR = stateDir;
  resetOutput();
  configureOutput({ quiet: true });
  try {
    await createNodeDesignSystem({ label: 'Harbour', tokens: doc });
    const results = new Map<string, Buffer>();
    for (const tool of TOOLS) {
      const outputPath = join(outDir, `${tool.id}.${suffix}.svg`);
      await runToolCli({ toolId: tool.id, params: { ...tool.params }, outputPath, format: 'svg' });
      results.set(tool.id, readFileSync(outputPath));
    }
    return results;
  } finally {
    if (prevState === undefined) delete process.env.LOLLY_STATE_DIR;
    else process.env.LOLLY_STATE_DIR = prevState;
  }
}

for (const fixtureName of FIXTURE_NAMES) {
  test(`${fixtureName}: exports are byte-identical with and without color.chrome.* and lolly.ui.* leaves`, { timeout: 120_000 }, async () => {
    const dir = mkdtempSync(join(tmpdir(), `lolly-iface-iso-${fixtureName}-`));
    try {
      const raw = JSON.parse(readFileSync(join(FIXTURES_DIR, `${fixtureName}.json`), 'utf8')) as Rec;
      const withDoc = withExplicitInterfaceLeaves(raw);
      const withoutDoc = stripInterfaceLeaves(withDoc);

      const withBytes = await renderAll(join(dir, 'state-with'), withDoc, dir, 'with');
      const withoutBytes = await renderAll(join(dir, 'state-without'), withoutDoc, dir, 'without');

      for (const tool of TOOLS) {
        const a = withBytes.get(tool.id)!;
        const b = withoutBytes.get(tool.id)!;
        assert.ok(a.length > 0, `${fixtureName}/${tool.id} produced non-empty SVG`);
        assert.equal(
          Buffer.compare(a, b),
          0,
          `${fixtureName}/${tool.id} output must be byte-identical with and without interface-room leaves`,
        );
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

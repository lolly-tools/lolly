// SPDX-License-Identifier: MPL-2.0
/**
 * `lolly demo` - zero-setup quickstart that renders three starter SVG assets plus
 * W3C DTCG 2025.10 tokens straight through the real Lolly engine, with no catalog
 * and no LOLLY_ROOT required.
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { createMockHost } from '@lolly-tools/core/mock-host';
import { createRuntime, createTokenSet, loadTool } from '@lolly/engine';
import { DEMO_TOKENS_DTCG, DEMO_TOOLS } from './demo-fixtures.ts';
import { emitResult } from './envelope.ts';
import { writeOut } from './output.ts';

export interface DemoOutputFile {
  id: string;
  title: string;
  path: string;
  bytes: number;
  durationMs: number;
}

export interface DemoResult {
  outDir: string;
  tokensFile: string;
  tokensFormat: 'W3C DTCG 2025.10';
  totalMs: number;
  outputs: DemoOutputFile[];
  nextSteps: {
    catalog: string;
    designSystem: string;
    mcp: string;
  };
}

function createDemoHost(): HostV1 {
  const base = createMockHost({ shell: 'cli' });
  const tokenSet = createTokenSet(DEMO_TOKENS_DTCG);
  const tokensApi: NonNullable<HostV1['tokens']> = {
    async get() { return tokenSet; },
    async colors() { return tokenSet.colors(); },
    async resolve(ref: string) { return tokenSet.resolve(ref); },
    async themes() { return tokenSet.themes(); },
  };
  return { ...base, tokens: tokensApi };
}

function toStandaloneSvg(markup: string): string {
  const trimmed = markup.trim();
  if (/^<\?xml\b/i.test(trimmed)) return `${trimmed}\n`;
  return `<?xml version="1.0" encoding="UTF-8"?>\n${trimmed}\n`;
}

export async function demoCli(_args: string[], flags: Record<string, string>, json = false): Promise<void> {
  const started = performance.now();
  const outDir = resolve(process.cwd(), flags.output ?? flags['out-dir'] ?? 'lolly-demo-out');
  await mkdir(outDir, { recursive: true });

  const tokensFile = join(outDir, 'tokens.dtcg.json');
  const tokensBytes = `${JSON.stringify(DEMO_TOKENS_DTCG, null, 2)}\n`;
  await writeFile(tokensFile, tokensBytes, 'utf8');

  const host = createDemoHost();
  const outputs: DemoOutputFile[] = [];

  for (const fixture of DEMO_TOOLS) {
    const t0 = performance.now();
    const fetchFile = async (relPath: string): Promise<string> => {
      const prefix = `${fixture.id}/`;
      const name = relPath.startsWith(prefix) ? relPath.slice(prefix.length) : relPath;
      const content = fixture.files[name];
      if (content === undefined) throw new Error(`Missing demo fixture file: ${relPath}`);
      return content;
    };
    const tool = await loadTool(fixture.id, fetchFile, { trustClass: 'development-unsigned' });
    const runtime = await createRuntime(tool, host);
    const hydrated = runtime.getHydrated();
    const svg = toStandaloneSvg(hydrated);
    if (!/<svg\b/i.test(svg)) {
      throw new Error(`Demo tool "${fixture.id}" did not produce an SVG document.`);
    }
    const outPath = join(outDir, fixture.outFile);
    const buf = Buffer.from(svg, 'utf8');
    await writeFile(outPath, buf);
    runtime.destroy?.();
    outputs.push({
      id: fixture.id,
      title: fixture.title,
      path: outPath,
      bytes: buf.byteLength,
      durationMs: Math.round((performance.now() - t0) * 10) / 10,
    });
  }

  const totalMs = Math.round((performance.now() - started) * 10) / 10;
  const result: DemoResult = {
    outDir,
    tokensFile,
    tokensFormat: 'W3C DTCG 2025.10',
    totalMs,
    outputs,
    nextSteps: {
      catalog: 'LOLLY_ROOT=/path/to/lolly lolly list',
      designSystem: 'lolly system import <pack.lolly>',
      mcp: 'https://lolly.tools/api/mcp',
    },
  };

  if (json) {
    await emitResult(result);
    return;
  }

  const lines = [
    `Lolly demo rendered ${outputs.length} SVG assets in ${totalMs.toFixed(0)} ms (no catalog required):`,
    '',
    `  tokens  ${tokensFile} (${Buffer.byteLength(tokensBytes, 'utf8')} bytes, W3C DTCG 2025.10)`,
    ...outputs.map(o => `  svg     ${o.path} (${o.bytes} bytes, ${o.durationMs.toFixed(0)} ms)`),
    '',
    'Next steps:',
    `  1. Connect a full tool catalog:  ${result.nextSteps.catalog}`,
    `  2. Import your design system:    ${result.nextSteps.designSystem}`,
    `  3. Connect Lolly MCP (agents):   ${result.nextSteps.mcp}`,
    '',
  ];
  await writeOut(lines.join('\n'));
}

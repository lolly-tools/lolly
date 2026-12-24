// SPDX-License-Identifier: MPL-2.0
/**
 * Tests for the zero-setup `lolly demo` command.
 *
 * Verifies that `lolly demo` runs straight from the CLI with no LOLLY_ROOT and no
 * catalog above the working directory, completes well under 10 seconds, emits valid
 * W3C DTCG 2025.10 tokens plus three well-formed SVG outputs (including a scannable
 * QR code), and supports `--output=<dir>` and `--json`.
 *
 * Run with: node --test tests/cli-demo.test.ts
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { RESERVED_SUBCOMMANDS } from '../shells/cli/src/args.ts';
import { CONTENT_FREE_COMMANDS } from '../shells/cli/src/content-root.ts';

const REPO = resolve(fileURLToPath(new URL('..', import.meta.url)));
const LOLLY_BIN = join(REPO, 'shells', 'cli', 'bin', 'lolly.ts');

function runCli(args: string[], cwd: string) {
  const start = performance.now();
  const res = spawnSync(process.execPath, [LOLLY_BIN, ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, LOLLY_ROOT: '' },
  });
  return { ...res, elapsedMs: performance.now() - start };
}

test('demo is a reserved, content-free CLI verb', () => {
  assert.ok((RESERVED_SUBCOMMANDS as readonly string[]).includes('demo'));
  assert.ok(CONTENT_FREE_COMMANDS.has('demo'));
});

test('lolly demo renders 3 SVGs + DTCG 2025.10 tokens in under 10s with no LOLLY_ROOT', async () => {
  const work = mkdtempSync(join(tmpdir(), 'lolly-demo-test-'));
  try {
    const run = runCli(['demo'], work);
    assert.equal(run.status, 0, `expected exit 0, got ${run.status}: ${run.stderr}`);
    assert.ok(run.elapsedMs < 10_000, `expected <10s, took ${Math.round(run.elapsedMs)} ms`);

    const outDir = join(work, 'lolly-demo-out');
    for (const file of ['chart.svg', 'qr-code.svg', 'social-card.svg', 'tokens.dtcg.json']) {
      assert.ok(existsSync(join(outDir, file)), `missing ${file}`);
    }

    for (const file of ['chart.svg', 'qr-code.svg', 'social-card.svg']) {
      const svg = readFileSync(join(outDir, file), 'utf8');
      assert.match(svg, /^\s*<\?xml[^>]*\?>\s*<svg\b/);
      assert.match(svg, /<\/svg>\s*$/);
      assert.equal(svg.includes('[object Object]'), false, `${file} leaked [object Object]`);
    }

    // Verify DTCG 2025.10 token document structure.
    const tokens = JSON.parse(readFileSync(join(outDir, 'tokens.dtcg.json'), 'utf8')) as {
      $schema: string;
      color: { $type: string; ink: { $value: { colorSpace: string; hex: string } } };
    };
    assert.match(tokens.$schema, /2025\.10/);
    assert.equal(tokens.color.$type, 'color');
    assert.equal(tokens.color.ink.$value.colorSpace, 'srgb');
    assert.equal(tokens.color.ink.$value.hex, '#171c29');

    // Verify chart SVG uses resolved DTCG hex colors.
    const chartSvg = readFileSync(join(outDir, 'chart.svg'), 'utf8');
    assert.match(chartSvg, /#14786b/);
    assert.match(chartSvg, /#e86136/);

    // Verify QR code SVG actually decodes back to https://lolly.tools.
    const qrSvg = readFileSync(join(outDir, 'qr-code.svg'), 'utf8');
    const { Resvg } = await import('@resvg/resvg-js');
    const { readBarcodesFromImageData } = await import('zxing-wasm/reader');
    const rendered = new Resvg(qrSvg, { fitTo: { mode: 'width', value: 640 } }).render();
    const decoded = await readBarcodesFromImageData({
      data: new Uint8ClampedArray(rendered.pixels),
      width: rendered.width,
      height: rendered.height,
      colorSpace: 'srgb',
    });
    assert.equal(decoded.length, 1, 'expected one decoded QR symbol');
    assert.equal(decoded[0]?.text, 'https://lolly.tools');

    // Verify CLI output reports timing, paths, and next-step commands.
    assert.match(run.stdout, /\bms\b/);
    assert.match(run.stdout, /chart\.svg/);
    assert.match(run.stdout, /qr-code\.svg/);
    assert.match(run.stdout, /social-card\.svg/);
    assert.match(run.stdout, /LOLLY_ROOT=/);
    assert.match(run.stdout, /https:\/\/lolly\.tools\/api\/mcp/);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

test('lolly demo honors --output=<dir> and --json envelope', () => {
  const work = mkdtempSync(join(tmpdir(), 'lolly-demo-json-'));
  const customOut = join(work, 'custom-dir');
  try {
    const run = runCli(['demo', `--output=${customOut}`, '--json'], work);
    assert.equal(run.status, 0, `expected exit 0, got ${run.status}: ${run.stderr}`);
    const envelope = JSON.parse(run.stdout) as {
      ok: boolean;
      result: {
        outDir: string;
        tokensFormat: string;
        totalMs: number;
        outputs: Array<{ id: string; path: string; bytes: number }>;
        nextSteps: { catalog: string; mcp: string };
      };
    };
    assert.equal(envelope.ok, true);
    assert.equal(envelope.result.outDir, customOut);
    assert.equal(envelope.result.tokensFormat, 'W3C DTCG 2025.10');
    assert.equal(envelope.result.outputs.length, 3);
    assert.ok(envelope.result.totalMs < 10_000);
    assert.equal(envelope.result.nextSteps.mcp, 'https://lolly.tools/api/mcp');
    for (const item of envelope.result.outputs) {
      assert.ok(existsSync(item.path));
      assert.ok(item.bytes > 200);
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});

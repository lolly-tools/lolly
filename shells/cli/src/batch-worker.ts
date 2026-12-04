// SPDX-License-Identifier: MPL-2.0
import { readFile } from 'node:fs/promises';
import { runBatchCli } from './batch.ts';
import { keepConsoleOffStdout, configureOutput, strictExitCode } from './output.ts';
import { sizeParams } from './size-sets.ts';
import { loadBatchSource, sourceBatchRows } from './batch-source.ts';
import { emitResult, beginCommand } from './envelope.ts';
import { closeBrowser } from '@lolly-tools/node-shell/browsers';
import { closeWebShell } from '@lolly-tools/node-shell/webshell-render';

async function close(): Promise<void> {
  await Promise.all([closeBrowser(), closeWebShell()]);
}
process.once('SIGTERM', () => {
  void close().finally(() => process.exit(143));
});
keepConsoleOffStdout();
configureOutput({ strict: process.argv.includes('--strict') });
try {
  const renderFlags = process.argv.find(arg => arg.startsWith('--render-flags='))?.slice('--render-flags='.length);
  const sizeJson = process.argv.find(arg => arg.startsWith('--size-entry='))?.slice('--size-entry='.length);
  const options = { sizeEntry: sizeJson ? JSON.parse(sizeJson) as import('@lolly-tools/core/size-sets-v1').ResolvedSizeEntryV1 : undefined, document: process.argv.find(arg => arg.startsWith('--document='))?.slice(11), tool: process.argv.find(arg => arg.startsWith('--tool='))?.slice(7), trustTool: process.argv.includes('--trust-tool'), renderFlags: renderFlags ? JSON.parse(renderFlags) as Record<string, string> : undefined };
  if (process.argv[4] === '--preflight') {
    beginCommand('preflight', true);
    const source = await loadBatchSource(options);
    const row = sourceBatchRows(await readFile(process.argv[2]!, 'utf8'), source)[0]!;
    if (source) {
      await source.prepare?.([row]);
      source.validate(row);
      await emitResult({ ok: true, template: source.receipt });
      process.exitCode = 0;
    } else {
    const flags: Record<string, string> = {
      ...options.renderFlags, ...row.params,
      ...(options.sizeEntry ? sizeParams(options.sizeEntry) : {}),
      json: '1',
      ...(process.argv.includes('--strict') ? { strict: '1' } : {}),
    };
    if (row.format) flags.export = row.format;
    for (const key of ['width', 'height', 'unit', 'dpi'] as const)
      if (row[key] !== undefined) flags[key] = String(row[key]);
    if (flags.c2pa === undefined && flags.imprint === undefined && flags.durable === undefined)
      flags['no-provenance'] = '1';
    const { preflightCli } = await import('./preflight.ts');
    process.exitCode = await preflightCli([row.toolId], flags);
    }
  } else {
    beginCommand('batch', true);
    process.exitCode = await runBatchCli(process.argv[2]!, {
      ...options, receipt: false,
      outDir: process.argv[3]!,
      json: true,
    });
  }
  process.exitCode = strictExitCode() ?? process.exitCode;
} finally {
  await close();
}

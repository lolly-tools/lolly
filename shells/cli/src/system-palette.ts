// SPDX-License-Identifier: MPL-2.0
/** `lolly system palette`: the brand's colours as a file other creative apps open. */
import { writeFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { paletteAse, paletteGpl } from '@lolly/engine';
import { roleColourTest } from '@lolly-tools/node-shell/brand-colours';
import { createCliBridge } from './bridge.ts';
import { usageError } from './exit-codes.ts';
import { readProfile } from './run.ts';

export async function systemPaletteCli(flags: Record<string, string | undefined>, json: boolean): Promise<void> {
  if (flags.output === '1') throw usageError('--output needs a path.', 'MISSING_FLAG_VALUE');
  const ext = flags.output ? extname(flags.output).toLowerCase() : '.gpl';
  if (!['.gpl', '.ase', '.zip'].includes(ext)) throw usageError('Write a .gpl (GIMP, Inkscape, Krita, LibreOffice, Scribus), .ase (Adobe apps, Affinity) or .zip (Blender) file.', 'UNSUPPORTED_FORMAT');
  const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
  try {
    const host = await createCliBridge({ dom: dom as never, profile: await readProfile(flags['user-profile']) });
    const colours = (await host.tokens?.colors?.()) ?? [];
    const name = ((await host.tokens?.snapshot?.().catch(() => null))?.system?.label ?? '').replace(/\s+/g, ' ').trim() || 'Lolly';
    const isRole = roleColourTest();
    const rows = colours.filter(c => !isRole({ path: c.path, name: c.name, hex: c.value })).map(c => ({ key: c.path, name: c.name, group: c.group ?? 'Brand', hex: c.value, css: c.css ?? null, cmyk: c.cmyk, spot: c.spot }));
    const gpl = paletteGpl(rows, name);
    const count = gpl.trimEnd().split('\n').length - 4;
    if (count < 1) throw usageError('This design system has no colours yet.', 'NO_COLOUR');
    if (!flags.output) {
      if (json) { const { emitResult } = await import('./envelope.ts'); await emitResult({ name, colours: count, palette: gpl }); }
      else process.stdout.write(gpl);
      return;
    }
    const path = resolve(flags.output);
    const bytes = ext === '.gpl' ? gpl
      : ext === '.ase' ? paletteAse(rows)
      : (await import('@lolly-tools/node-shell/blender-extension')).blenderExtension(gpl);
    await writeFile(path, bytes);
    if (json) { const { emitResult } = await import('./envelope.ts'); await emitResult({ name, colours: count, output: path }); }
    else process.stdout.write(`${path} - ${count} colours from ${name}\n`);
  } finally {
    dom.window.close();
  }
}

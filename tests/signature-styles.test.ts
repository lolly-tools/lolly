// SPDX-License-Identifier: MPL-2.0
/**
 * Signature (community/signature) - nib styles, ink presets, and endorsement lockups.
 *
 * Run with: node --test tests/signature-styles.test.ts
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { makeGeomApi } from '../engine/src/geom-api.ts';
import { analyseIsolation } from '../scripts/tool-isolation.ts';
import { baseHost } from './helpers/host.ts';

const COMMUNITY = join(dirname(fileURLToPath(import.meta.url)), '..', 'community');
const fetchFile = (path: string) => readFile(join(COMMUNITY, path), 'utf8');
const SKIP = !existsSync(join(COMMUNITY, 'signature', 'tool.json')) && 'community/signature not mounted';

const tool: any = SKIP ? null : await loadTool('signature', fetchFile);
const POLY = 'M150,240L197,200L259,211L337,265L415,213L470,188L540,259L618,296L688,226L766,257L852,333L930,233';
const CURSIVE = 'm4 13q23 0 39-3m-42 12q2 0 6-7q7-13 11-13c3 0-13 28-6 20';

function makeHost(tokens?: Record<string, string>) {
  return baseHost({
    geom: makeGeomApi(),
    ...(tokens ? { tokens: { resolve: async (ref: string) => tokens[ref] } } : {}),
  });
}

async function mount(values: Record<string, any> = {}, tokens?: Record<string, string>) {
  const rt = await createRuntime(tool, makeHost(tokens), values);
  return { rt, html: rt.getHydrated() as string };
}

test('manifest declares version 1.1.0, sections, icons, denseSections, and stays isolate-clean', { skip: SKIP }, () => {
  assert.equal(tool.manifest.version, '1.1.0');
  assert.deepEqual(tool.manifest.render.denseSections, ['Pen', 'Endorsement']);
  assert.equal(tool.manifest.render.sectionIcons.Pen, 'penTool');
  assert.equal(tool.manifest.render.sectionIcons.Endorsement, 'stamp');
  assert.equal(tool.manifest.render.sectionIcons.Export, 'download');
  assert.ok(tool.manifest.isolate);
  assert.ok(analyseIsolation(tool.hooksSource!).clean, 'signature hooks must stay isolate-clean');
});

test('defaults stay backward compatible (monoline, custom, transparent)', { skip: SKIP }, async () => {
  const { rt, html } = await mount();
  try {
    assert.deepEqual(rt.hookErrors, []);
    assert.match(html, /data-pen-style="monoline"/);
    assert.match(html, /data-ink-tone="custom"/);
    assert.match(html, /data-presentation="transparent"/);
    assert.doesNotMatch(html, /sg-rule/);
    assert.doesNotMatch(html, /sg-meta/);
    assert.doesNotMatch(html, /sg-stamp-head/);
    assert.doesNotMatch(html, /class="sg-wrap"[^>]*style="color:/);
  } finally {
    rt.destroy();
  }
});

test('all nib styles render deterministically for polylines and curves', { skip: SKIP }, async () => {
  for (const penStyle of ['monoline', 'fountain', 'brush', 'fine']) {
    const a = await mount({ strokes: POLY, penStyle, penWidth: 6, smoothing: 40 });
    const b = await mount({ strokes: POLY, penStyle, penWidth: 6, smoothing: 40 });
    try {
      assert.deepEqual(a.rt.hookErrors, []);
      assert.equal(a.html, b.html, `${penStyle}: output must be deterministic`);
      assert.match(a.html, new RegExp(`data-pen-style="${penStyle}"`));
      if (penStyle === 'fountain' || penStyle === 'brush') {
        assert.match(a.html, /fill="currentColor"/, `${penStyle}: polyline should emit filled ribbon`);
        assert.match(a.html, /Z"/, `${penStyle}: ribbon path should be closed`);
      } else if (penStyle === 'fine') {
        assert.match(a.html, /stroke-width="3\.3"/, 'fine should thin penWidth 6 to 3.3');
      } else {
        assert.match(a.html, /fill="none" stroke="currentColor" stroke-width="6"/);
      }
    } finally {
      a.rt.destroy();
      b.rt.destroy();
    }

    const rich = await mount({ strokes: CURSIVE, penStyle, penWidth: 2 });
    try {
      assert.deepEqual(rich.rt.hookErrors, []);
      assert.ok(rich.html.includes(`d="${CURSIVE}"`), `${penStyle}: curved path preserved verbatim`);
      assert.ok(!/not readable/.test(rich.html));
    } finally {
      rich.rt.destroy();
    }
  }

  const fallback = await mount({ strokes: POLY, penStyle: 'quill-unknown' });
  try {
    assert.match(fallback.html, /data-pen-style="monoline"/);
  } finally {
    fallback.rt.destroy();
  }
});

test('ink presets resolve expected archival tones and brand primary token', { skip: SKIP }, async () => {
  const cases: Array<[string, string]> = [
    ['black', '#111111'],
    ['midnight', '#1e3a5f'],
    ['charcoal', '#374151'],
  ];
  for (const [inkTone, expected] of cases) {
    const { rt, html } = await mount({ inkTone, color: '#ff0000' });
    try {
      assert.match(html, new RegExp(`data-ink="${expected}"`));
      assert.match(html, new RegExp(`style="color:${expected}"`));
    } finally {
      rt.destroy();
    }
  }

  const brand = await mount({ inkTone: 'brand' }, { '{color.semantic.primary}': '#334155' });
  try {
    assert.match(brand.html, /data-ink="#334155"/);
    assert.match(brand.html, /style="color:#334155"/);
  } finally {
    brand.rt.destroy();
  }

  const brandFallback = await mount({ inkTone: 'brand' });
  try {
    assert.match(brandFallback.html, /data-ink="#1f2937"/);
  } finally {
    brandFallback.rt.destroy();
  }
});

test('presentation lockups render baseline, endorsement, and archival stamp', { skip: SKIP }, async () => {
  const base = await mount({ presentation: 'baseline' });
  try {
    assert.match(base.html, /sg-rule-row/);
    assert.match(base.html, /sg-sign-mark/);
    assert.doesNotMatch(base.html, /sg-meta/);
  } finally {
    base.rt.destroy();
  }

  const endorse = await mount({
    presentation: 'endorsement',
    signerName: 'Clara Vance',
    signerTitle: 'Managing Partner',
    signedDate: '2026-04-14',
  });
  try {
    assert.match(endorse.html, /sg-rule-row/);
    assert.match(endorse.html, /sg-meta/);
    assert.ok(endorse.html.includes('Clara Vance'));
    assert.ok(endorse.html.includes('Managing Partner'));
    assert.ok(endorse.html.includes('2026-04-14'));
    assert.doesNotMatch(endorse.html, /sg-stamp-head/);
  } finally {
    endorse.rt.destroy();
  }

  const stamp = await mount({
    presentation: 'stamp',
    signerName: 'A. Fournier',
    signerTitle: 'Approved for Press',
    signedDate: '2026-09-02',
  });
  try {
    assert.match(stamp.html, /sg-stamp-head/);
    assert.ok(stamp.html.includes('Signed'));
    assert.ok(stamp.html.includes('A. Fournier'));
    assert.ok(stamp.html.includes('Approved for Press'));
    assert.ok(stamp.html.includes('2026-09-02'));
  } finally {
    stamp.rt.destroy();
  }

  const unknown = await mount({ presentation: 'ribbon' });
  try {
    assert.match(unknown.html, /data-presentation="transparent"/);
    assert.doesNotMatch(unknown.html, /sg-rule/);
  } finally {
    unknown.rt.destroy();
  }
});

test('every example hydrates cleanly with no warnings or errors', { skip: SKIP }, async () => {
  const examples = tool.manifest.examples ?? [];
  assert.ok(examples.length >= 4, 'expected curated examples covering nib and lockup styles');
  for (const ex of examples) {
    const { rt, html } = await mount(ex.values);
    try {
      assert.deepEqual(rt.hookErrors, [], ex.label);
      assert.ok(!/sg-note/.test(html), `example "${ex.label}" emitted a warning`);
      assert.ok(html.includes('sg-svg'), `example "${ex.label}" rendered no SVG`);
    } finally {
      rt.destroy();
    }
  }
});

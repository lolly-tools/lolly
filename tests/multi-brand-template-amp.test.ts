// SPDX-License-Identifier: MPL-2.0
/**
 * Multi-brand template amplification and stage-kit continuity contract tests.
 * Verifies flagship brand-templated tools handle balanced headings, brand corner
 * radii, overflow wrapping, and light/dark brand token sets, and that PDF/hygiene/
 * media-post empty states share stage-kit dropzone tokens and dragover highlights.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadTool, createRuntime } from '@lolly/engine';
import { baseHost } from './helpers/host.ts';

const COMMUNITY = join(process.cwd(), 'community');
const fetchFile = (p: string) => readFile(join(COMMUNITY, p), 'utf8');

function brandHost(palette: 'light' | 'dark') {
  const h: any = baseHost();
  const colors = palette === 'dark'
    ? [
      { value: '#0c1117', name: 'Surface', path: 'color.semantic.surface' },
      { value: '#f2f6fa', name: 'Text', path: 'color.semantic.text' },
      { value: '#38bdf8', name: 'Primary', path: 'color.semantic.primary' },
      { value: '#0c1117', name: 'On Primary', path: 'color.semantic.onPrimary' },
    ]
    : [
      { value: '#ffffff', name: 'Surface', path: 'color.semantic.surface' },
      { value: '#111827', name: 'Text', path: 'color.semantic.text' },
      { value: '#0f766e', name: 'Primary', path: 'color.semantic.primary' },
      { value: '#ffffff', name: 'On Primary', path: 'color.semantic.onPrimary' },
    ];
  h.tokens = {
    colors: async () => colors,
    get: async (ref: string) => {
      if (ref.includes('surface')) return colors[0]!.value;
      if (ref.includes('text')) return colors[1]!.value;
      if (ref.includes('primary')) return colors[2]!.value;
      if (ref.includes('onPrimary')) return colors[3]!.value;
      return null;
    },
  };
  return h;
}

test('flagship brand-templated tools balance display headings and wrap long copy safely', async () => {
  const sheets = [
    'quote/styles.css',
    'link-card/styles.css',
    'agenda/styles.css',
    'certificate/styles.css',
    'stationery/styles.css',
    'wayfinding-signage/styles.css',
  ];
  for (const rel of sheets) {
    const css = await readFile(join(COMMUNITY, rel), 'utf8');
    assert.match(css, /text-wrap:\s*balance/, `${rel} should balance display headings`);
    assert.match(css, /overflow-wrap:\s*(anywhere|break-word)/, `${rel} should guard long words against overflow`);
  }
  const linkCard = await readFile(join(COMMUNITY, 'link-card/styles.css'), 'utf8');
  assert.match(linkCard, /var\(--brand-radius,/, 'link-card honors --brand-radius');
  assert.match(linkCard, /@container\s*\(max-aspect-ratio:/, 'link-card stacks split layout on portrait ratios');
  const wayfinding = await readFile(join(COMMUNITY, 'wayfinding-signage/styles.css'), 'utf8');
  assert.match(wayfinding, /var\(--brand-radius,/, 'wayfinding-signage honors --brand-radius');
  const workAvatar = await readFile(join(COMMUNITY, 'work-avatar/styles.css'), 'utf8');
  assert.match(workAvatar, /var\(--brand-radius,/, 'work-avatar honors --brand-radius');
});

test('flagship brand-templated tools render cleanly under both light-only and dark-first palettes', async () => {
  const tools = ['quote', 'link-card', 'agenda', 'certificate', 'stationery', 'wayfinding-signage', 'work-avatar'];
  for (const id of tools) {
    const tool = await loadTool(id, fetchFile);
    for (const polarity of ['light', 'dark'] as const) {
      const rt = await createRuntime(tool, brandHost(polarity), {});
      const html = rt.getHydrated();
      rt.destroy();
      assert.ok(html.length > 100, `${id} renders non-empty output under ${polarity} palette`);
    }
  }
});

test('diagram tools expose focus-visible affordances and PDF/hygiene/media dropzones share stage-kit tokens', async () => {
  for (const rel of ['diagram-builder/styles.css', 'org-chart/styles.css']) {
    const css = await readFile(join(COMMUNITY, rel), 'utf8');
    assert.match(css, /:focus-visible/, `${rel} exposes keyboard focus-visible affordance`);
  }
  for (const rel of [
    'pages/styles.css',
    'redact/styles.css',
    'convert-image/styles.css',
    'claim/styles.css',
    'clean/styles.css',
    'trim/styles.css',
  ]) {
    const css = await readFile(join(COMMUNITY, rel), 'utf8');
    assert.match(css, /\.is-file-dragover\s+\./, `${rel} highlights dropzone on file dragover`);
    assert.match(css, /text-wrap:\s*balance/, `${rel} balances dropzone heading`);
  }
  const booklet = JSON.parse(await readFile(join(COMMUNITY, 'multi-page-pdf/tool.json'), 'utf8')) as { description: string };
  assert.match(booklet.description, /Doc Studio/, 'Booklet guides rich document authoring to Doc Studio');
  const legacy3d = JSON.parse(await readFile(join(COMMUNITY, '3d/tool.json'), 'utf8')) as { replacedBy?: string; listed?: boolean };
  assert.equal(legacy3d.replacedBy, '3d-studio');
  assert.equal(legacy3d.listed, false);
});

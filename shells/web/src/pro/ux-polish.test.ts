// SPDX-License-Identifier: MPL-2.0
/**
 * Unit and DOM tests for 1.2.5 UX simplification and discovery polish:
 *  - 1-click starter empty states in `/pro` Matrix and Calendar (`Load sample campaign`,
 *    `Import campaign plan (.json)`, `Connect sheet or Airtable`) + Campaign plan (BOM) tooltip
 *  - Progressive disclosure on `.pro-wrap[data-has-rows]`
 *  - Single-tool Export panel `Make many versions` (`lolly:batch-seed-v1`) bridge into `/pro`
 *  - Liquid Glass active lens tint and label opacity choreography in `gallery.css`
 *
 * Run:
 *   node --import ./tests/css-stub.mjs --test shells/web/src/pro/ux-polish.test.ts
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import type { InputModelItem } from '../../../../engine/src/inputs.ts';
import type { ActionsCtx } from '../views/tool-actions/context.ts';

registerHooks({
  resolve(spec: string, ctx: { parentURL?: string }, next: (s: string, c: unknown) => unknown) {
    if (spec.endsWith('.js') && spec.startsWith('.') && ctx.parentURL) {
      const js = new URL(spec, ctx.parentURL);
      if (!existsSync(fileURLToPath(js))) {
        const ts = new URL(spec.replace(/\.js$/, '.ts'), ctx.parentURL);
        if (existsSync(fileURLToPath(ts))) {
          return { url: ts.href, format: 'module-typescript', shortCircuit: true };
        }
      }
    }
    return next(spec, ctx);
  },
  load(url: string, ctx: unknown, next: (u: string, c: unknown) => unknown) {
    if (url.endsWith('.css')) {
      return { format: 'module', shortCircuit: true, source: 'export default {};' };
    }
    return next(url, ctx);
  },
} as Parameters<typeof registerHooks>[0]);

const { batchChrome, syncProHasRows } = await import('./chrome.ts');
const {
  BATCH_SEED_MAX_BYTES,
  BATCH_SEED_STORAGE_KEY,
  applyBatchSeedToRow,
  consumeBatchSeed,
} = await import('./batch-seed.ts');
const {
  buildSampleCampaignRows,
  mountFactoryLenses,
} = await import('./factory-lenses.ts');
type LensRowShape = import('./factory-lenses.ts').LensRowShape;
const { stashToolBatchSeed } = await import('../views/tool-actions/wiring.ts');
const { buildFormatOptions, paintBar } = await import('../views/tool-actions/markup.ts');

const CARD_MANIFEST = {
  id: 'card',
  name: 'Card',
  version: '1.0.1',
  inputs: [
    { id: 'kind', label: 'Kind', type: 'select', default: 'message' },
    { id: 'size', label: 'Size', type: 'select', default: 'og-horizontal' },
    { id: 'heading', label: 'Heading', type: 'text', default: 'Default heading' },
    { id: 'url', label: 'URL', type: 'url', default: 'https://lolly.tools' },
  ],
  render: {
    width: 1200,
    height: 630,
    formats: ['png', 'svg', 'webp'],
    actions: ['copy', 'download', 'save'],
  },
} as unknown as ToolManifest;

function makeMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    clear() { map.clear(); },
    getItem(key: string) { return map.get(key) ?? null; },
    key(index: number) { return [...map.keys()][index] ?? null; },
    removeItem(key: string) { map.delete(key); },
    setItem(key: string, value: string) { map.set(key, String(value)); },
  };
}

describe('shells/web/pro ux-polish', () => {
  it('labels #pro-import-bom clearly and syncs data-has-rows on .pro-wrap without hiding toolbar controls', () => {
    const { window } = new JSDOM('<!doctype html><html><body><div id="host"></div></body></html>', {
      url: 'https://lolly.tools/#/pro',
    });
    const prevWindow = (globalThis as Record<string, unknown>).window;
    const prevDocument = (globalThis as Record<string, unknown>).document;
    (globalThis as Record<string, unknown>).window = window;
    (globalThis as Record<string, unknown>).document = window.document;
    try {
      const host = window.document.getElementById('host')!;
      host.innerHTML = batchChrome({ format: 'png', unit: 'px', dpi: 300 }, ['png', 'svg'], ['px', 'mm']);

      const wrap = host.querySelector<HTMLElement>('.pro-wrap')!;
      assert.equal(wrap.getAttribute('data-has-rows'), 'false');

      const bomBtn = host.querySelector<HTMLButtonElement>('#pro-import-bom')!;
      assert.equal(bomBtn.getAttribute('title'), 'Campaign plan (BOM) - expand channels, sizes, and locales');
      assert.match(bomBtn.textContent ?? '', /Campaign plan \(BOM\)/);

      for (const sel of ['[data-export-csv]', '#pro-tosheet', '#pro-common-inputs']) {
        const btn = host.querySelector<HTMLButtonElement>(sel);
        assert.ok(btn, `Expected ${sel} to remain mounted and clickable`);
        assert.equal(btn.hidden, false);
      }

      assert.equal(syncProHasRows(host, [{ toolId: '' }]), false);
      assert.equal(wrap.getAttribute('data-has-rows'), 'false');

      assert.equal(syncProHasRows(host, [{ toolId: 'card' }]), true);
      assert.equal(wrap.getAttribute('data-has-rows'), 'true');

      const proCss = readFileSync(new URL('./pro.css', import.meta.url), 'utf8');
      assert.match(proCss, /\.pro-wrap\[data-has-rows="false"\][\s\S]*?opacity:\s*0\.58/);
    } finally {
      (globalThis as Record<string, unknown>).window = prevWindow;
      (globalThis as Record<string, unknown>).document = prevDocument;
    }
  });

  it('builds a 4-slot multi-channel starter campaign starting tomorrow with postCopy, hashtags, and utmUrl', async () => {
    const fixedNow = Date.UTC(2027, 4, 10, 15, 0, 0); // 2027-05-10
    let seq = 0;
    const rows = await buildSampleCampaignRows(
      {
        newRow: (): LensRowShape => ({ uid: `r${++seq}`, toolId: '', manifest: null, values: {} }),
        loadManifest: async (id) => (id === 'card' ? CARD_MANIFEST : null),
      },
      fixedNow,
    );

    assert.equal(rows.length, 4);
    assert.deepEqual(
      rows.map((r) => `${r.values.channel}:${r.values.locale}`),
      ['linkedin:en', 'linkedin:de', 'bluesky:en', 'bluesky:de'],
    );
    assert.equal(rows[0]!.toolId, 'card');
    assert.ok(String(rows[0]!.values.publishAt).startsWith('2027-05-11T'));
    assert.ok(String(rows[2]!.values.publishAt).startsWith('2027-05-12T'));
    for (const row of rows) {
      assert.ok(typeof row.values.postCopy === 'string' && row.values.postCopy.length > 10);
      assert.ok(Array.isArray(row.values.hashtags) && row.values.hashtags.length >= 2);
      assert.match(String(row.values.utmUrl), /^https:\/\/lolly\.tools\/\?utm_source=/);
    }
  });

  it('renders 1-click empty starters in Matrix and Calendar and populates views on Load sample campaign', async () => {
    const { window } = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
      url: 'https://lolly.tools/#/pro',
    });
    const prevWindow = (globalThis as Record<string, unknown>).window;
    const prevDocument = (globalThis as Record<string, unknown>).document;
    (globalThis as Record<string, unknown>).window = window;
    (globalThis as Record<string, unknown>).document = window.document;

    try {
      const root = window.document.getElementById('root')!;
      root.innerHTML = batchChrome({ format: 'png', unit: 'px', dpi: 300 }, ['png', 'svg'], ['px', 'mm']);

      let seq = 0;
      let replacedCount = 0;
      let bomClicked = 0;
      root.querySelector<HTMLButtonElement>('#pro-import-bom')!.addEventListener('click', () => {
        bomClicked++;
      });

      const state: {
        rows: LensRowShape[];
        format: string;
        unit: string;
        dpi: number;
        profile: string;
        bleed: string;
        marks: string;
        zipName: string;
        running: boolean;
      } = {
        rows: [{ uid: 'blank1', toolId: '', manifest: null, values: {} }],
        format: 'png',
        unit: 'px',
        dpi: 300,
        profile: '',
        bleed: '',
        marks: '',
        zipName: '',
        running: false,
      };

      const ctl = mountFactoryLenses(root, {} as never, state, {
        newRow: () => ({ uid: `s${++seq}`, toolId: '', manifest: null, values: {} }),
        loadManifest: async (id) => (id === 'card' ? CARD_MANIFEST : null),
        getSizeSets: () => [],
        onRowsReplaced: () => { replacedCount++; },
        onFocusRow: () => {},
        onStatusMessage: () => {},
      });

      const wrap = root.querySelector<HTMLElement>('.pro-wrap')!;
      const lensHost = root.querySelector<HTMLElement>('#pro-lens-host')!;
      assert.equal(wrap.getAttribute('data-has-rows'), 'false');

      // Matrix empty state renders .pro-empty-starters with all 3 fast-start actions
      ctl.setLens('matrix');
      await new Promise((r) => setTimeout(r, 15));
      assert.ok(lensHost.querySelector('.pro-empty-starters'), 'Matrix empty state renders .pro-empty-starters');
      lensHost.querySelector<HTMLButtonElement>('[data-starter-act="import-bom"]')!.click();
      assert.equal(bomClicked, 1);

      const sourceHost = root.querySelector<HTMLElement>('#pro-source-host')!;
      assert.equal(sourceHost.hidden, true);
      lensHost.querySelector<HTMLButtonElement>('[data-starter-act="connect-source"]')!.click();
      assert.equal(sourceHost.hidden, false);

      // Calendar empty state also renders .pro-empty-starters and loads sample campaign in 1 click
      ctl.setLens('calendar');
      await new Promise((r) => setTimeout(r, 15));
      const calSampleBtn = lensHost.querySelector<HTMLButtonElement>('.pro-empty-starters [data-starter-act="sample-campaign"]');
      assert.ok(calSampleBtn, 'Calendar empty state renders Load sample campaign button');

      calSampleBtn.click();
      await new Promise((r) => setTimeout(r, 25));

      assert.equal(state.rows.length, 4);
      assert.equal(replacedCount, 1);
      assert.equal(wrap.getAttribute('data-has-rows'), 'true');
      assert.equal(lensHost.querySelectorAll('.pro-calendar-day').length, 2);

      const status = lensHost.querySelector<HTMLSelectElement>('[data-cal-filter="status"]')!;
      status.value = 'published';
      status.dispatchEvent(new window.Event('change'));
      assert.equal(lensHost.querySelector('.pro-lens-empty h2')?.textContent, 'No matching rows');
      lensHost.querySelector<HTMLButtonElement>('.pro-lens-empty button')!.click();
      assert.equal(lensHost.querySelectorAll('.pro-calendar-day').length, 2);
      assert.equal(lensHost.querySelector('.pro-lens-empty'), null);

      // Switching to Matrix shows the 2x2 channel x locale pivot table immediately
      ctl.setLens('matrix');
      await new Promise((r) => setTimeout(r, 15));
      assert.equal(lensHost.querySelectorAll('.pro-matrix-cell').length, 4);

      ctl.dispose();
    } finally {
      (globalThis as Record<string, unknown>).window = prevWindow;
      (globalThis as Record<string, unknown>).document = prevDocument;
    }
  });

  it('stashes bounded lolly:batch-seed-v1 from Make many versions and seeds Row 1 in /pro', () => {
    const { window } = new JSDOM('<!doctype html><html><body><div id="panel"></div></body></html>');
    const panel = window.document.getElementById('panel')!;
    const storage = makeMemoryStorage();

    // Verify markup renders [data-action="open-in-batch"] for batchable tools and omits it for non-exportable utilities
    const makeCtx = (manifest: ToolManifest): ActionsCtx => {
      const ta = {
        el: panel,
        manifest,
        host: { capabilities: ['network', 'clipboard'] },
        runtime: {
          getModel: (): InputModelItem[] => [
            { id: 'heading', type: 'text', label: 'Heading', value: 'Launch Day' } as InputModelItem,
            { id: 'url', type: 'url', label: 'URL', value: 'https://lolly.tools/launch' } as InputModelItem,
          ],
          subscribe: () => () => {},
          onEmojiChange: () => () => {},
        },
        actions: ['download', 'save', 'copy'],
        formats: manifest.render.formats ?? ['png'],
        initialFmt: 'svg',
        exportDefaults: { filename: 'launch-card', width: 1200, height: 630, unit: 'px', dpi: 300 },
        exportOpts: [],
        canPackage: false,
        c2paInitOn: false,
        c2paInitDays: 30,
        ICON_W: '',
        ICON_H: '',
        experience: {},
        formatRules: { autoFilename: () => 'card' },
        saving: { saveBtnHtml: () => '<button type="button" data-action="save">Save</button>' },
        notes: { fillIngredientNote: async () => {}, fillSongNote: async () => {}, wireMadeWith: () => {} },
        rights: { rowHtml: () => '' },
        copyUrlBtn: '',
        audioRow: '',
        loudnessRow: '',
        hdrRow: '',
        printRow: '',
        protectionRow: '',
        timingRow: '',
        videoQualityRow: '',
      } as unknown as ActionsCtx;
      buildFormatOptions(ta);
      ta.copyBtn = '';
      ta.saveBtn = '<button type="button" data-action="save">Save</button>';
      ta.secondaryRow = '<div class="export-action-buttons"></div>';
      ta.downloadBtn = '<button type="button" data-action="download">Download</button>';
      ta.downloadRow = '<div class="export-action-buttons"><button type="button" data-action="download">Download</button></div>';
      ta.affordance = 'download';
      ta.initialExperience = {};
      paintBar(ta);
      return ta;
    };

    const cardTa = makeCtx(CARD_MANIFEST);
    const openBatchBtn = panel.querySelector<HTMLButtonElement>('[data-action="open-in-batch"]');
    assert.ok(openBatchBtn, 'Batchable creative tool renders Make many versions button');
    assert.match(openBatchBtn.textContent ?? '', /Make many versions/);

    const route = stashToolBatchSeed(cardTa, storage);
    assert.equal(route, '#/pro?tool=card&seed=1');
    const raw = storage.getItem(BATCH_SEED_STORAGE_KEY);
    assert.ok(raw, 'Expected lolly:batch-seed-v1 to be written to sessionStorage');
    assert.ok(new TextEncoder().encode(raw).byteLength <= BATCH_SEED_MAX_BYTES);

    // Consume seed for matching tool & seed=1 query, and verify one-shot removal
    const consumed = consumeBatchSeed('card', { storage, hash: '#/pro?tool=card&seed=1' });
    assert.ok(consumed);
    assert.equal(storage.getItem(BATCH_SEED_STORAGE_KEY), null, 'Seed is removed immediately on consume');

    const collapsed = new Set(['__width', '__height', 'heading', 'url']);
    const targetRow = {
      toolId: 'card',
      manifest: CARD_MANIFEST,
      values: { heading: 'Default heading', kind: 'message' } as Record<string, unknown>,
    };
    assert.equal(applyBatchSeedToRow(targetRow, consumed, collapsed), true);
    assert.equal(targetRow.values.heading, 'Launch Day');
    assert.equal(targetRow.values.url, 'https://lolly.tools/launch');
    assert.equal(collapsed.has('heading'), false, 'Seeded column is expanded into view');
    assert.equal(collapsed.has('url'), false, 'Seeded column is expanded into view');

    // Oversized field (> 64 KiB) is trimmed so the stashed JSON never exceeds 64 KiB
    const hugeText = 'x'.repeat(80_000);
    const hugeTa = {
      ...cardTa,
      runtime: {
        ...cardTa.runtime,
        getModel: (): InputModelItem[] => [
          { id: 'heading', type: 'text', label: 'Heading', value: 'Fits' } as InputModelItem,
          { id: 'url', type: 'url', label: 'URL', value: hugeText } as InputModelItem,
        ],
      },
    };
    stashToolBatchSeed(hugeTa, storage);
    const trimmedRaw = storage.getItem(BATCH_SEED_STORAGE_KEY)!;
    assert.ok(new TextEncoder().encode(trimmedRaw).byteLength <= BATCH_SEED_MAX_BYTES);
    const trimmedSeed = consumeBatchSeed('card', { storage, hash: '#/pro?tool=card&seed=1' })!;
    assert.equal(trimmedSeed.values.heading, 'Fits');
    assert.equal(trimmedSeed.values.url, undefined);

    const design = { ...cardTa, manifest: { ...cardTa.manifest, id: 'design' }, runtime: {
      ...cardTa.runtime, getModel: () => [{ id: 'author', type: 'select', bindToMeta: 'author', value: 'private' } as InputModelItem],
    } };
    const boxes = [{ id: 'headline', text: 'Poster' }];
    stashToolBatchSeed(design, storage, { boxes });
    const poster = consumeBatchSeed('design', { storage, hash: '#/pro?tool=design&seed=1' })!;
    assert.deepEqual(poster.values, { boxes });
    assert.throws(() => stashToolBatchSeed(design, storage, { boxes: [{ text: hugeText }] }), /too large/);

    // Utility manifest with render.export = false omits Make many versions
    const utilityManifest = {
      ...CARD_MANIFEST,
      id: 'convert-image',
      render: { ...CARD_MANIFEST.render, export: false },
    } as unknown as ToolManifest;
    makeCtx(utilityManifest);
    assert.equal(panel.querySelector('[data-action="open-in-batch"]'), null);
  });

  it('applies 7% --accent light-mode tint and reduced-motion opacity choreography in gallery.css', () => {
    const galleryCss = readFileSync(new URL('../styles/parts/gallery.css', import.meta.url), 'utf8');
    assert.match(galleryCss, /hsl\(var\(--accent\)\s*\/\s*0\.07\)/);
    assert.match(galleryCss, /\.view-seg-label\s*\{[\s\S]*?transition:\s*opacity\s+var\(--ui-motion-fast/);
    assert.match(galleryCss, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.view-seg-label/);
    assert.match(galleryCss, /html\[data-a11y-motion="reduce"\]\s+\.view-seg-label/);
  });
});

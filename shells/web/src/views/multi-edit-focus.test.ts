// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { JSDOM } from 'jsdom';
import { buildInputModel } from '@lolly/engine';
import type { DesignToolDraftV1 } from '@lolly-tools/core/design-tool-v1';
import type { LoadedTool, ToolManifest } from '../../../../engine/src/loader.ts';
import type { Runtime } from '../../../../engine/src/runtime.ts';
import type { PanelEl, WebToolHost } from './tool.ts';
import {
  describeFocusedControl,
  mountMultiEditFocus,
  resolveMultiEditCanvasHit,
  type FocusableMember,
} from './multi-edit-focus.ts';

function installDom(html: string): { dom: JSDOM; cleanup: () => void } {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, {
    pretendToBeVisual: true,
    url: 'http://localhost:5189/#/multi',
  });
  const saved = {
    window: globalThis.window,
    document: globalThis.document,
    Element: globalThis.Element,
    HTMLElement: globalThis.HTMLElement,
    HTMLInputElement: globalThis.HTMLInputElement,
    HTMLTextAreaElement: globalThis.HTMLTextAreaElement,
    HTMLSelectElement: globalThis.HTMLSelectElement,
    HTMLDetailsElement: globalThis.HTMLDetailsElement,
    MouseEvent: globalThis.MouseEvent,
    KeyboardEvent: globalThis.KeyboardEvent,
    FocusEvent: globalThis.FocusEvent,
    Event: globalThis.Event,
    CSS: globalThis.CSS,
    requestAnimationFrame: globalThis.requestAnimationFrame,
  };

  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    Element: dom.window.Element,
    HTMLElement: dom.window.HTMLElement,
    HTMLInputElement: dom.window.HTMLInputElement,
    HTMLTextAreaElement: dom.window.HTMLTextAreaElement,
    HTMLSelectElement: dom.window.HTMLSelectElement,
    HTMLDetailsElement: dom.window.HTMLDetailsElement,
    MouseEvent: dom.window.MouseEvent,
    KeyboardEvent: dom.window.KeyboardEvent,
    FocusEvent: dom.window.FocusEvent,
    Event: dom.window.Event,
    requestAnimationFrame: (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    },
  });
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};

  return {
    dom,
    cleanup: () => {
      Object.assign(globalThis, saved);
      dom.window.close();
    },
  };
}

function makeFakeRuntime(manifest: ToolManifest, initial: Record<string, unknown>): Runtime {
  let values = { ...initial };
  const base = {
    manifest,
    canvasSize: { width: manifest.render.width, height: manifest.render.height },
    communicationIssues: [],
    memberIssues: [],
    styles: null,
    droppedAssets: [],
    hookErrors: [],
    hasExportFile: false,
    hasExportStill: false,
    hasLiveMedia: false,
    hasLevelMeter: false,
    isLive: false,
    isRecording: false,
    getModel: () => buildInputModel(manifest, { initial: values as Record<string, never> }),
    getHydrated: () => '',
    getHydratedText: () => '',
    getNotices: () => ({}),
    setInput: async (id: string, val: unknown) => {
      values = { ...values, [id]: val };
    },
    applyPatch: async (patch: Record<string, unknown>) => {
      values = { ...values, ...patch };
    },
    resolveRefs: async () => {},
    setTokenSelection: async () => {},
    setCanvasSize: async () => {},
    subscribe: () => () => {},
    whenIdle: async () => {},
    refresh: () => {},
    resetToDefaults: async () => {},
    export: async () => new Blob(),
    exportFile: async () => ({ bytes: new Uint8Array() }),
    startLive: async () => {},
    stopLive: () => {},
    startRecording: async () => {},
    stopRecording: async () => ({ blob: new Blob(), mimeType: 'audio/webm' }),
    emojiState: () => ({ present: false, replaced: 0, unresolved: 0, style: null }),
    setEmojiStyle: async () => {},
    applyEmojiToDom: async () => ({ present: false, replaced: 0, unresolved: 0 }),
    evaluateRights: async () => ({ status: 'clear', reasons: [], attributions: [] }),
  };
  return base as unknown as Runtime;
}

function makeLoadedTool(manifest: ToolManifest): LoadedTool {
  return {
    trustClass: 'development-unsigned',
    manifest,
    template: '',
    styles: null,
    hooksSource: null,
    hooksUrl: null,
    textTemplates: {},
    textTemplateErrors: {},
  };
}

describe('multi-edit-focus', () => {
  it('resolves scalar data-canvas-input, blocks id:index, ds-slide, and Design __designTool data-box-id', () => {
    const { dom, cleanup } = installDom('<div id="c0"></div><div id="c1"></div>');
    try {
      const cardManifest: ToolManifest = {
        id: 'promo-card',
        name: 'Promo Card',
        version: '1.0.0',
        engineVersion: '^1.0.0',
        status: 'community',
        description: '',
        render: { width: 800, height: 600, formats: ['png'] },
        inputs: [
          { id: 'headline', label: 'Headline', type: 'text', default: 'Hello' },
          {
            id: 'slides',
            label: 'Slides',
            type: 'blocks',
            fields: [{ id: 'title', label: 'Title', type: 'text' }],
            default: [{ title: 'First' }, { title: 'Second' }],
          },
        ],
      };

      const c0 = dom.window.document.getElementById('c0')!;
      const h1 = dom.window.document.createElement('h1');
      h1.dataset.canvasInput = 'headline';
      h1.textContent = 'Spring Sale';
      const slide = dom.window.document.createElement('section');
      slide.className = 'ds-slide';
      slide.dataset.blockIndex = '1';
      const slideSpan = dom.window.document.createElement('span');
      slideSpan.textContent = 'Slide body';
      slide.append(slideSpan);
      c0.append(h1, slide);

      const member0: FocusableMember = {
        label: 'Card EN',
        tool: makeLoadedTool(cardManifest),
        data: {},
        values: { headline: 'Spring Sale', slides: [{ title: 'First' }, { title: 'Second' }] },
        runtime: makeFakeRuntime(cardManifest, {
          headline: 'Spring Sale',
          slides: [{ title: 'First' }, { title: 'Second' }],
        }),
        dirty: false,
        canvasEl: c0,
        panelEl: dom.window.document.createElement('div') as PanelEl,
      };

      const hitScalar = resolveMultiEditCanvasHit(member0, c0, h1);
      assert.deepEqual(hitScalar, { kind: 'canvas-input', ref: 'headline', highlightEl: h1 });

      const hitSlide = resolveMultiEditCanvasHit(member0, c0, slideSpan);
      assert.deepEqual(hitSlide, { kind: 'canvas-input', ref: 'slides:1', highlightEl: slide });

      // Design session with __designTool named field + fallback unmapped box
      const designManifest: ToolManifest = {
        id: 'design',
        name: 'Design',
        version: '1.0.0',
        engineVersion: '^1.0.0',
        status: 'community',
        description: '',
        render: { width: 1080, height: 1080, formats: ['png'] },
        inputs: [
          {
            id: 'boxes',
            label: 'Layers',
            type: 'blocks',
            fields: [{ id: 'text', label: 'Text', type: 'text' }],
            default: [],
          },
        ],
      };
      const boxes = [
        { id: 'price-box', kind: 'text', text: '$99' },
        { id: 'raw-box', kind: 'text', text: 'Raw note' },
      ];
      const draft: DesignToolDraftV1 = {
        schemaVersion: 1,
        id: 'price-tpl',
        name: 'Price Tpl',
        version: '1.0.0',
        presentation: 'sidebar',
        formats: ['png'],
        defaultVariant: 'v1',
        variants: [{ id: 'v1', label: 'Main', width: 1080, height: 1080, background: '#fff', boxes: [] }],
        inputs: [
          {
            input: { id: 'price', label: 'Price', type: 'text', default: '$99' },
            targets: [{ variantId: 'v1', layerId: 'price-box', property: 'text' }],
          },
        ],
        choices: [],
        recipes: [],
      };
      const c1 = dom.window.document.getElementById('c1')!;
      const priceDiv = dom.window.document.createElement('div');
      priceDiv.dataset.boxId = 'price-box';
      priceDiv.dataset.canvasInput = 'boxes:0';
      const rawDiv = dom.window.document.createElement('div');
      rawDiv.dataset.boxId = 'raw-box';
      rawDiv.dataset.canvasInput = 'boxes:1';
      c1.append(priceDiv, rawDiv);

      const member1: FocusableMember = {
        label: 'Design EN',
        tool: makeLoadedTool(designManifest),
        data: { boxes, __designTool: draft },
        values: { boxes: boxes as never },
        runtime: makeFakeRuntime(designManifest, { boxes }),
        dirty: false,
        canvasEl: c1,
        panelEl: dom.window.document.createElement('div') as PanelEl,
      };

      const hitDesignNamed = resolveMultiEditCanvasHit(member1, c1, priceDiv);
      assert.deepEqual(hitDesignNamed, {
        kind: 'design-field',
        fieldId: 'price',
        highlightEl: priceDiv,
      });

      const hitDesignFallback = resolveMultiEditCanvasHit(member1, c1, rawDiv);
      assert.deepEqual(hitDesignFallback, {
        kind: 'canvas-input',
        ref: 'boxes:1',
        highlightEl: rawDiv,
      });
    } finally {
      cleanup();
    }
  });

  it('clicks on preview to open and focus the variation control, and Alt+ArrowDown/Up jumps across variations', async () => {
    const { dom, cleanup } = installDom(`
      <div id="view">
        <aside class="me-sidebar">
          <details class="me-card me-card--shared" data-me-shared-card open>
            <summary>Shared</summary>
            <div class="tool-inputs me-inputs" data-me-shared-panel>
              <div class="input-row"><input type="text" data-input-id="headline" value="Shared Headline"></div>
            </div>
          </details>
          <details class="me-card" data-me-card="0">
            <summary><span class="me-card-title">EN</span></summary>
            <div class="tool-inputs me-inputs" data-me-panel="0">
              <div class="input-row"><input type="text" data-input-id="headline" value="EN Headline"></div>
              <div class="input-row"><input type="text" data-input-id="price" value="$49"></div>
            </div>
          </details>
          <details class="me-card" data-me-card="1">
            <summary><span class="me-card-title">DE</span></summary>
            <div class="tool-inputs me-inputs" data-me-panel="1">
              <div class="input-row"><input type="text" data-input-id="headline" value="DE Headline"></div>
              <div class="input-row"><input type="text" data-input-id="price" value="45 EUR"></div>
            </div>
          </details>
        </aside>
        <div data-me-grid>
          <figure class="me-cell" data-me-cell="0">
            <div class="me-canvas" id="me-c0"><span id="p0" data-canvas-input="price">$49</span><h1 id="h0" data-canvas-input="headline">EN Headline</h1></div>
          </figure>
          <figure class="me-cell" data-me-cell="1">
            <div class="me-canvas" id="me-c1"><span id="p1" data-canvas-input="price">45 EUR</span><h1 id="h1" data-canvas-input="headline">DE Headline</h1></div>
          </figure>
        </div>
      </div>
    `);
    try {
      const doc = dom.window.document;
      const viewEl = doc.getElementById('view')!;
      const manifest: ToolManifest = {
        id: 'promo',
        name: 'Promo',
        version: '1.0.0',
        engineVersion: '^1.0.0',
        status: 'community',
        description: '',
        render: { width: 800, height: 600, formats: ['png'] },
        inputs: [
          { id: 'headline', label: 'Headline', type: 'text', default: '' },
          { id: 'price', label: 'Price', type: 'text', default: '' },
        ],
      };

      const members: FocusableMember[] = [0, 1].map((i) => ({
        label: i === 0 ? 'EN' : 'DE',
        tool: makeLoadedTool(manifest),
        data: {},
        values: { headline: i === 0 ? 'EN Headline' : 'DE Headline', price: i === 0 ? '$49' : '45 EUR' },
        runtime: makeFakeRuntime(manifest, {
          headline: i === 0 ? 'EN Headline' : 'DE Headline',
          price: i === 0 ? '$49' : '45 EUR',
        }),
        dirty: false,
        canvasEl: doc.getElementById(`me-c${i}`)!,
        panelEl: doc.querySelector<PanelEl>(`[data-me-panel="${i}"]`)!,
      }));

      let selectedCell = -1;
      const ctl = mountMultiEditFocus({
        viewEl,
        host: {} as WebToolHost,
        members,
        sharedPanel: doc.querySelector<PanelEl>('[data-me-shared-panel]'),
        sharedDesignFieldIds: new Set(),
        isActiveSingle: () => false,
        ensureRuntime: async (idx) => members[idx]!.runtime!,
        syncSidebar: () => {},
        scheduleSidebar: () => {},
        onSelectCell: (idx) => {
          selectedCell = idx;
        },
      });

      // Click price on card 0 -> opens card 0 and focuses card 0's price input
      const p0 = doc.getElementById('p0')!;
      p0.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
      const card0 = doc.querySelector<HTMLDetailsElement>('details[data-me-card="0"]')!;
      const card1 = doc.querySelector<HTMLDetailsElement>('details[data-me-card="1"]')!;
      const priceInput0 = card0.querySelector<HTMLInputElement>('[data-input-id="price"]')!;
      const priceInput1 = card1.querySelector<HTMLInputElement>('[data-input-id="price"]')!;

      assert.equal(card0.open, true);
      assert.equal(selectedCell, 0);
      assert.equal(doc.activeElement, priceInput0);
      assert.deepEqual(describeFocusedControl(priceInput0, card0), {
        kind: 'input',
        inputId: 'price',
      });

      // Press Alt+ArrowDown inside priceInput0 -> opens card 1 and focuses priceInput1!
      priceInput0.dispatchEvent(
        new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true }),
      );
      await Promise.resolve();
      assert.equal(card1.open, true);
      assert.equal(selectedCell, 1);
      assert.equal(doc.activeElement, priceInput1);

      // Press Alt+ArrowUp inside priceInput1 -> jumps back to priceInput0 on card 0!
      priceInput1.dispatchEvent(
        new dom.window.KeyboardEvent('keydown', { key: 'ArrowUp', altKey: true, bubbles: true }),
      );
      await Promise.resolve();
      assert.equal(selectedCell, 0);
      assert.equal(doc.activeElement, priceInput0);

      // Alt+Click on headline -> focuses Shared card's headline input!
      const h1 = doc.getElementById('h1')!;
      h1.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, altKey: true }));
      const sharedHeadline = doc.querySelector<HTMLInputElement>(
        '[data-me-shared-panel] [data-input-id="headline"]',
      )!;
      assert.equal(doc.activeElement, sharedHeadline);

      ctl.dispose();
    } finally {
      cleanup();
    }
  });
});

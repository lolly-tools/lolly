// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { JSDOM } from 'jsdom';
import type { ToolManifest } from '../../../../engine/src/loader.ts';
import {
  frameMemberCanvas,
  mountMultiEditPages,
  type PageableMember,
} from './multi-edit-pages.ts';

function makeManifest(overrides: Partial<ToolManifest> = {}): ToolManifest {
  return {
    id: 'test-tool',
    name: 'Test Tool',
    version: '1.0.0',
    engineVersion: '^1.0.0',
    status: 'community',
    description: '',
    render: { width: 1200, height: 630, formats: ['png'] },
    inputs: [],
    ...overrides,
  };
}

describe('multi-edit-pages', () => {
  it('uses root :scope > svg viewBox and ignores inner 24x24 icon SVGs inside HTML templates', () => {
    const dom = new JSDOM(`<!doctype html>
      <div class="me-stage" id="stage0">
        <div class="me-scale" id="scale0"><div class="me-canvas" id="c0">
          <div class="card"><svg viewBox="0 0 24 24"><path d="M0 0h24v24z"/></svg><span>Hello</span></div>
        </div></div>
      </div>
      <div class="me-stage" id="stage1">
        <div class="me-scale" id="scale1"><div class="me-canvas" id="c1">
          <svg id="rootsvg"></svg>
        </div></div>
      </div>
    `);
    const doc = dom.window.document;
    const stage0 = doc.getElementById('stage0')!;
    const scale0 = doc.getElementById('scale0')!;
    const c0 = doc.getElementById('c0')!;
    Object.defineProperty(stage0, 'clientWidth', { value: 600 });
    const innerIcon = c0.querySelector('svg')!;
    Object.defineProperty(innerIcon, 'viewBox', {
      value: { baseVal: { width: 24, height: 24 } },
    });

    const m0: PageableMember = {
      tool: { manifest: makeManifest({ render: { width: 1200, height: 630, formats: ['png'] } }) },
      data: {},
      values: {},
      runtime: null,
      canvasEl: c0,
    };
    const res0 = frameMemberCanvas({
      member: m0,
      scaleHost: scale0,
      stage: stage0,
      requestedPage: 0,
      pagePinned: false,
      motionPaused: false,
    });
    assert.equal(res0.width, 1200);
    assert.equal(res0.height, 630);
    assert.equal(stage0.style.aspectRatio, '1200 / 630');
    assert.equal(scale0.style.transform, 'scale(0.5)');

    // True root SVG adopts its viewBox (e.g. 800x1000 portrait chart)
    const stage1 = doc.getElementById('stage1')!;
    const scale1 = doc.getElementById('scale1')!;
    const c1 = doc.getElementById('c1')!;
    Object.defineProperty(stage1, 'clientWidth', { value: 400 });
    const rootSvg = doc.getElementById('rootsvg')!;
    Object.defineProperty(rootSvg, 'viewBox', {
      value: { baseVal: { width: 800, height: 1000 } },
    });
    const m1: PageableMember = {
      tool: { manifest: makeManifest({ render: { width: 1200, height: 630, formats: ['svg'] } }) },
      data: {},
      values: {},
      runtime: null,
      canvasEl: c1,
    };
    const res1 = frameMemberCanvas({
      member: m1,
      scaleHost: scale1,
      stage: stage1,
      requestedPage: 0,
      pagePinned: false,
      motionPaused: false,
    });
    assert.equal(res1.width, 800);
    assert.equal(res1.height, 1000);
    assert.equal(stage1.style.aspectRatio, '800 / 1000');
    assert.equal(scale1.style.transform, 'scale(0.5)');
  });

  it('frames Design multi-frame .lolly-frame-page artboards edge-to-edge with scale + translate', () => {
    const dom = new JSDOM(`<!doctype html>
      <div class="me-stage" id="stage">
        <div class="me-scale" id="scale"><div class="me-canvas" id="canvas">
          <div class="lolly-frames">
            <div class="lolly-frame-page" id="f0" data-pdf-page style="position:absolute;left:0px;top:0px;width:1200px;height:628px;"></div>
            <div class="lolly-frame-page" id="f1" data-pdf-page style="position:absolute;left:1400px;top:240px;width:1080px;height:1920px;"></div>
            <div class="lolly-box" id="scratch" style="position:absolute;left:-200px;top:0px;width:100px;height:100px;"></div>
          </div>
        </div></div>
      </div>
    `);
    const doc = dom.window.document;
    const stage = doc.getElementById('stage')!;
    const scale = doc.getElementById('scale')!;
    const canvas = doc.getElementById('canvas')!;
    Object.defineProperty(stage, 'clientWidth', { value: 540 });

    const member: PageableMember = {
      tool: { manifest: makeManifest({ id: 'design', render: { width: 1920, height: 1080, formats: ['png'] } }) },
      data: {},
      values: {},
      runtime: null,
      canvasEl: canvas,
    };

    const res = frameMemberCanvas({
      member,
      scaleHost: scale,
      stage,
      requestedPage: 1,
      pagePinned: true,
      motionPaused: false,
    });

    assert.equal(res.pageCount, 2);
    assert.equal(res.activePage, 1);
    assert.equal(res.width, 1080);
    assert.equal(res.height, 1920);
    assert.equal(stage.style.aspectRatio, '1080 / 1920');
    assert.equal(scale.style.transform, 'scale(0.5) translate(-1400px, -240px)');

    const f0 = doc.getElementById('f0')!;
    const f1 = doc.getElementById('f1')!;
    const scratch = doc.getElementById('scratch')!;
    assert.equal(f0.style.visibility, 'hidden');
    assert.equal(f0.style.pointerEvents, 'none');
    assert.equal(f1.style.visibility, 'visible');
    assert.equal(f1.style.pointerEvents, 'auto');
    assert.equal(scratch.style.visibility, 'hidden');
  });

  it('switches stacked [data-pdf-page] pages and syncs per-card and gridbar steppers', () => {
    const dom = new JSDOM(`<!doctype html>
      <div id="view">
        <div class="me-gridbar"><div data-me-zoom></div></div>
        <div data-me-grid>
          <figure class="me-cell" data-me-cell="0">
            <div class="me-stage">
              <div class="me-scale" data-me-scale="0"><div class="me-canvas" id="c0">
                <section class="ds-slide" data-pdf-page style="width:1280px;height:720px;">Slide 1</section>
                <section class="ds-slide" data-pdf-page style="width:1280px;height:720px;">Slide 2</section>
                <section class="ds-slide" data-pdf-page style="width:1280px;height:720px;">Slide 3</section>
              </div></div>
            </div>
          </figure>
          <figure class="me-cell" data-me-cell="1">
            <div class="me-stage">
              <div class="me-scale" data-me-scale="1"><div class="me-canvas" id="c1">
                <div class="slides">
                  <div class="slide" data-pdf-page style="position:absolute;width:1920px;height:1080px;">Deck A</div>
                  <div class="slide" data-pdf-page style="position:absolute;width:1920px;height:1080px;">Deck B</div>
                </div>
              </div></div>
            </div>
          </figure>
        </div>
      </div>
    `);
    const doc = dom.window.document;
    const viewEl = doc.getElementById('view')!;
    const c0 = doc.getElementById('c0')!;
    const c1 = doc.getElementById('c1')!;

    const members: PageableMember[] = [
      {
        tool: { manifest: makeManifest({ id: 'deck-studio', render: { width: 1280, height: 720, paged: true, formats: ['pdf'] } }) },
        data: {},
        values: {},
        runtime: null,
        canvasEl: c0,
      },
      {
        tool: { manifest: makeManifest({ id: 'deck-builder', render: { width: 1920, height: 1080, formats: ['pdf'] } }) },
        data: {},
        values: {},
        runtime: null,
        canvasEl: c1,
      },
    ];

    const ctl = mountMultiEditPages({ viewEl, members });
    ctl.fitAll();

    // Synced gridbar page bar reveals because maxPages === 3
    const pageBar = viewEl.querySelector<HTMLElement>('[data-me-page-bar]')!;
    assert.equal(pageBar.hidden, false);
    assert.equal(
      pageBar.querySelector('[data-me-sync-page-read]')?.textContent,
      '1 / 3',
    );

    // Card 0 is stacked paged: slide 0 visible, slides 1 & 2 carry data-me-page-hidden="1"
    const slides0 = [...c0.querySelectorAll<HTMLElement>('[data-pdf-page]')];
    assert.equal(c0.classList.contains('is-paged-stage'), true);
    assert.equal(slides0[0]!.hasAttribute('data-me-page-hidden'), false);
    assert.equal(slides0[1]!.getAttribute('data-me-page-hidden'), '1');
    assert.equal(slides0[2]!.getAttribute('data-me-page-hidden'), '1');

    // Step synced gridbar to page 2 (index 1) -> updates both cards!
    const nextBtn = pageBar.querySelector<HTMLButtonElement>('[data-me-sync-page-dir="1"]')!;
    nextBtn.click();

    assert.equal(
      pageBar.querySelector('[data-me-sync-page-read]')?.textContent,
      '2 / 3',
    );
    assert.equal(slides0[0]!.getAttribute('data-me-page-hidden'), '1');
    assert.equal(slides0[1]!.hasAttribute('data-me-page-hidden'), false);

    // Card 1 (co-located CSS-animated slides) pins slide 1 active with opacity: 1 !important; animation: none !important
    const slides1 = [...c1.querySelectorAll<HTMLElement>('[data-pdf-page]')];
    assert.equal(slides1[0]!.getAttribute('data-me-slide-hidden'), '1');
    assert.equal(slides1[0]!.style.opacity, '0');
    assert.equal(slides1[1]!.getAttribute('data-me-slide-active'), '1');
    assert.equal(slides1[1]!.style.opacity, '1');
    assert.equal(slides1[1]!.style.animation, 'none');

    // Per-card pill on card 0 advances to page 3 / 3 without clamping card 1 past 2 / 2
    const card0Next = viewEl.querySelector<HTMLButtonElement>(
      '[data-me-card-pages="0"] [data-me-page-dir="1"]',
    )!;
    card0Next.click();
    assert.equal(
      viewEl.querySelector('[data-me-card-pages="0"] [data-me-page-read]')?.textContent,
      '3 / 3',
    );
    assert.equal(slides0[2]!.hasAttribute('data-me-page-hidden'), false);

    ctl.dispose();
  });
});

// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addressedFramePage, fansOutPerPage, pageExportSize, stagePages } from './export-target.ts';

/** Three artboards as the canvas renders them: [data-pdf-page] with their frame ids. */
function canvasOf(ids: string[]) {
  const pages = ids.map((id, i) => ({ id, i, getAttribute: (name: string) => (name === 'data-frame-id' ? id : null) }));
  return { querySelectorAll: (sel: string) => (sel === '[data-pdf-page]' ? pages : []) } as unknown as ParentNode;
}

test('a deep link s= picks the artboard it names, by position or by frame id', () => {
  const root = canvasOf(['s01', 's02', 's09']);
  assert.equal((addressedFramePage(root, 'png', '3') as unknown as { id: string }).id, 's09');
  assert.equal((addressedFramePage(root, 'jpg', 's02') as unknown as { id: string }).id, 's02');
});

test('no address, a whole-deck or motion format, or a miss leaves the export whole', () => {
  const root = canvasOf(['s01', 's02']);
  assert.equal(addressedFramePage(root, 'png', null), null);
  assert.equal(addressedFramePage(root, 'pdf', '2'), null, 'a PDF carries every slide');
  assert.equal(addressedFramePage(root, 'pptx', '2'), null);
  assert.equal(addressedFramePage(root, 'mp4', '2'), null, 'a timeline is addressed by time, not slide');
  assert.equal(addressedFramePage(root, 'png', '7'), null, 'an address that names nothing is not slide 1');
  assert.equal(addressedFramePage(null, 'png', '1'), null);
});

test('a paged document fans its stills out per page, as a page strip and Design frames do', () => {
  assert.deepEqual(stagePages({ paged: true }, false), { frames: false, paged: true });
  assert.deepEqual(stagePages({ pages: { count: 'frames' } }, false), { frames: true, paged: false });
  assert.deepEqual(stagePages({}, true), { frames: true, paged: false });
  // Record declares both: the page strip's rule is the one it already had.
  assert.deepEqual(stagePages({ pages: { count: 'frames' }, paged: true }, false), { frames: true, paged: false });
  assert.equal(stagePages({}, false), null, 'a tool without page boxes keeps one file');
  assert.equal(stagePages({ paged: false }, false), null);
});

test('single pictures fan out; whole documents, motion and a paged document\'s text do not', () => {
  const paged = { frames: false, paged: true };
  const frames = { frames: true, paged: false };
  for (const fmt of ['png', 'jpg', 'webp', 'avif', 'svg', 'tiff', 'cmyk-tiff', 'emf', 'pdf-cmyk']) {
    assert.equal(fansOutPerPage(fmt, false, paged), true, `${fmt} is written per page`);
    assert.equal(fansOutPerPage(fmt, false, frames), true, `${fmt} per frame, as before`);
  }
  for (const fmt of ['pdf', 'zip', 'html', 'pptx', 'penpot', 'rpm', 'tar.gz']) {
    assert.equal(fansOutPerPage(fmt, false, paged), false, `${fmt} holds every page`);
    assert.equal(fansOutPerPage(fmt, false, frames), false);
  }
  assert.equal(fansOutPerPage('gif', true, paged), false, 'motion is a timeline');
  for (const fmt of ['md', 'docx', 'odt', 'txt', 'json', 'csv']) {
    assert.equal(fansOutPerPage(fmt, false, paged), false, `a paged document's ${fmt} stays whole`);
  }
  // A page strip or Design frames keep the rule they had for these (Record's sidecars).
  assert.equal(fansOutPerPage('srt', false, frames), true);
  assert.equal(fansOutPerPage('vtt', false, frames), true);
});

test("a paged document's page keeps the panel's size, unit and DPI; a frame keeps its own box", () => {
  const paged = { frames: false, paged: true };
  const frames = { frames: true, paged: false };
  const a4 = { offsetWidth: 794, offsetHeight: 1123 };
  const panel = { width: '210mm', height: '297mm', dpi: 300 };
  assert.deepEqual(pageExportSize(a4, panel, paged), panel, 'an A4 sheet at 300 DPI stays one');
  assert.deepEqual(pageExportSize(a4, panel, frames), { width: 794, height: 1123 }, 'frames: their own box, as before');
  assert.deepEqual(pageExportSize({ offsetWidth: 1200, offsetHeight: 900 }, { width: 1200, height: 900 }, paged), { width: 1200, height: 900 });
  // A page that is not the panel's size keeps its own, in the panel's unit.
  assert.deepEqual(pageExportSize({ offsetWidth: 1123, offsetHeight: 794 }, panel, paged), { width: '297.127mm', height: '210.079mm', dpi: 300 });
  assert.deepEqual(pageExportSize({ offsetWidth: 600, offsetHeight: 400 }, { width: 1200, height: 900 }, paged), { width: 600, height: 400 });
});

test('size flags target the addressed artboard or every equally sized artboard', async () => {
  const { resizeDesignArtboards } = await import('../../../../engine/src/design-page-size.ts');
  const rows = [
    { id: 'a', name: 'First', kind: 'frame', x: 0, w: 800, h: 600 },
    { id: 'b', name: 'Second', kind: 'frame', x: 900, w: 800, h: 600 },
    { id: 'child', kind: 'box', frame: 'a', x: 30, y: 20, w: 100, h: 80 },
  ];
  const request = { width: 210, height: 297, unit: 'mm' };
  const all = resizeDesignArtboards(rows, request);
  assert.equal(all[0]!.w, 793.7);
  assert.equal(all[1]!.h, 1122.52);
  assert.equal(all[2], rows[2], 'children keep their geometry');
  assert.equal(rows[0]!.w, 800, 'source document is unchanged');
  for (const slide of ['b', '2', '2.3']) {
    const one = resizeDesignArtboards(rows, { ...request, slide });
    assert.equal(one[0], rows[0]);
    assert.equal(one[1]!.w, 793.7);
  }
  const mixed = [rows[0]!, { ...rows[1], w: 1000 }];
  // The refusal lists what --s accepts: each id, with the artboard's name beside the id.
  assert.throws(() => resizeDesignArtboards(mixed, request), /different sizes.*--s.*a \(First\), b \(Second\)/);
  assert.throws(() => resizeDesignArtboards(mixed, { ...request, slide: 'missing' }), /No artboard matches --s=missing\. Use an id or a position counted from 1\. Artboards: a \(First\), b \(Second\)\./);
  assert.equal(resizeDesignArtboards(rows, { width: 300, slide: 'a' })[0]!.h, 600);
  assert.equal(resizeDesignArtboards(rows, { unit: 'mm' })[0]!.w, 800);
  assert.deepEqual(resizeDesignArtboards(mixed, {}), mixed);
});

test('a physical Design still keeps fractional artboard dimensions and its document density', async () => {
  const { designFrameExportSize } = await import('./export-target.ts');
  const page = { offsetWidth: 794, offsetHeight: 1123, getAttribute: () => 'page' } as unknown as HTMLElement;
  const values = { documentUnit: 'mm', documentDpi: 200, boxes: [{ id: 'page', w: 793.7, h: 1122.52 }] };
  const out = designFrameExportSize(page, values, 'png');
  assert.equal(out.width, `${793.7 / 96}in`);
  assert.equal(out.height, `${1122.52 / 96}in`);
  assert.equal(out.dpi, 200);
  assert.equal(designFrameExportSize(page, values, 'png', 300).dpi, 300);
  assert.deepEqual(designFrameExportSize(page, values, 'svg'), { width: 794, height: 1123 });
  assert.deepEqual(designFrameExportSize(page, { ...values, documentUnit: 'px' }, 'png'), { width: 794, height: 1123 });
});

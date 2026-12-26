// SPDX-License-Identifier: MPL-2.0
// node --import ./tests/css-stub.mjs --test shells/web/src/views/data.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import { writeXlsx, readXlsx } from '@lolly/engine';
import type { HostV1 } from '@lolly-tools/core/host-v1';

function workbook(): Uint8Array {
  const parts = unzipSync(writeXlsx({ name: 'First', rows: [['Name'], ['original']] }));
  parts['xl/workbook.xml'] = strToU8(strFromU8(parts['xl/workbook.xml']!).replace('</sheets>', '<sheet name="Second" sheetId="2" r:id="rId4"/></sheets>'));
  parts['xl/_rels/workbook.xml.rels'] = strToU8(strFromU8(parts['xl/_rels/workbook.xml.rels']!).replace('</Relationships>', '<Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/></Relationships>'));
  parts['[Content_Types].xml'] = strToU8(strFromU8(parts['[Content_Types].xml']!).replace('</Types>', '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'));
  parts['xl/worksheets/sheet2.xml'] = parts['xl/worksheets/sheet1.xml']!;
  return zipSync(parts);
}

const tick = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 10));

test('Spreadsheet preserves edits and file ownership through tab switches, failures and competing reads', async (suite) => {
  const dom = new JSDOM('<!doctype html><body><div id="view"></div></body>', { url: 'http://localhost/#/data', pretendToBeVisual: true });
  const original = new Map<string, PropertyDescriptor | undefined>();
  const globals = globalThis as unknown as Record<string, unknown>;
  const set = (key: string, value: unknown): void => {
    original.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
  };
  for (const key of ['window', 'document', 'HTMLElement', 'HTMLInputElement', 'HTMLSelectElement', 'Element', 'Node', 'getComputedStyle', 'location', 'localStorage', 'sessionStorage', 'CustomEvent', 'MutationObserver', 'Event', 'navigator', 'history', 'requestAnimationFrame', 'cancelAnimationFrame']) set(key, (dom.window as unknown as Record<string, unknown>)[key]);
  set('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  set('ResizeObserver', undefined);
  Object.defineProperty(dom.window.HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 280 });
  // jsdom has the element without its methods.
  Object.assign(dom.window.HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) { this.setAttribute('open', ''); },
    close(this: HTMLDialogElement) { this.removeAttribute('open'); this.dispatchEvent(new dom.window.Event('close')); },
  });
  const delivered: { blob: Blob; name: string }[] = [];
  const uploads: { id: string }[] = [];
  let rejectDownload = false;
  const host = {
    profile: { get: async () => ({}) }, state: { get: async () => null, set: async () => {} }, log() {},
    export: { download: async (blob: Blob, name: string) => {
      if (rejectDownload) throw new Error('Storage refused');
      delivered.push({ blob, name });
    } },
    assets: { _uploadUserAsset: async (asset: { id: string }) => { uploads.push(asset); } },
  } as unknown as HostV1;
  const view = document.querySelector<HTMLElement>('#view')! as HTMLElement & { _cleanup?: () => void; _beforeLeave?: () => Promise<boolean> };
  try {
    const { mountDataView } = await import('./data.ts');
    await mountDataView(view, host);
    const fileInput = view.querySelector<HTMLInputElement>('[data-file]')!;
    const open = (file: File): void => {
      Object.defineProperty(fileInput, 'files', { configurable: true, value: [file] });
      fileInput.dispatchEvent(new dom.window.Event('change'));
    };
    const button = (selector: string): HTMLButtonElement => view.querySelector<HTMLButtonElement>(selector)!;
    const edit = (text: string): void => {
      const cell = view.querySelector<HTMLElement>('.dg-cell[data-row="0"][data-col="0"]')!;
      cell.dispatchEvent(new dom.window.MouseEvent('dblclick', { bubbles: true }));
      const input = view.querySelector<HTMLInputElement>('.dg-editor')!;
      input.value = text;
      input.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    };
    const download = async (format = 'csv'): Promise<{ blob: Blob; name: string }> => {
      button(`[data-dl="${format}"]`).click(); await tick(); return delivered.at(-1)!;
    };

    await suite.test('keyboard opens picker once and shared worksheet tabs preserve independently edited sheets', async () => {
      let picks = 0;
      fileInput.addEventListener('click', e => { e.preventDefault(); picks++; });
      view.querySelector('[data-drop]')!.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      assert.equal(picks, 1);
      open(new File([workbook() as BlobPart], 'book.xlsx')); await tick();
      assert.equal(view.dataset.dirty, undefined);
      edit('edited first');
      assert.equal(view.dataset.dirty, 'true');
      const unloadEv = new dom.window.Event('beforeunload', { cancelable: true });
      window.dispatchEvent(unloadEv);
      assert.equal(unloadEv.defaultPrevented, true, 'dirty workbook warns before unload');
      const first = button('[data-sheet="0"]'); first.focus();
      first.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      assert.equal(document.activeElement, button('[data-sheet="1"]'));
      assert.equal(button('[data-sheet="0"]').tabIndex, -1);
      edit('edited second');
      button('[data-sheet="0"]').click();
      assert.match(await (await download()).blob.text(), /edited first/);
      assert.equal(view.dataset.dirty, 'true', 'a CSV holds one sheet, so the workbook is still unsaved');
      button('[data-sheet="1"]').click();
      const saved = await download('xlsx');
      assert.equal(view.dataset.dirty, undefined, 'an Excel file holds every sheet');
      const savedBytes = new Uint8Array(await saved.blob.arrayBuffer());
      assert.deepEqual(readXlsx(savedBytes, { sheet: 0 }).rows, [['Name'], ['edited first']]);
      assert.deepEqual(readXlsx(savedBytes, { sheet: 1 }).rows, [['Name'], ['edited second']]);
      assert.match(view.querySelector('[data-status]')!.textContent!, /File ready/);
      assert.doesNotMatch(view.querySelector('[data-status]')!.textContent!, /Downloaded/);
    });

    await suite.test('live formula recalculation computes =SUM(A2:A4) and preserves formulas across multi-sheet xlsx export', async () => {
      const { readFileSync } = await import('node:fs');
      const { compileGridcraftCalc, createGridcraftCalcRunner } = await import('@lolly-tools/node-shell/gridcraft-calc');
      const { createCalcEngine } = await import('../../../../engine/src/calc.ts');
      const { applyWorkbookGridEdit, buildWorkbookXlsxBytes, createSingleSheetState } = await import('../lib/data-workbook.ts');
      const wasmBytes = new Uint8Array(readFileSync(new URL('../../../../packages/node-shell/wasm/gridcraft-calc/gridcraft-calc.wasm', import.meta.url)));
      const mod = await compileGridcraftCalc(wasmBytes);
      const engine = createCalcEngine(createGridcraftCalcRunner(mod), () => ({ now: 1_700_000_000_000, seed: 42 }));

      const s0 = createSingleSheetState('Revenue', [['Amount'], ['10'], ['20'], ['30'], ['']], engine);
      const s1 = createSingleSheetState('Notes', [['Item'], ['Kept untouched']], engine);
      const map = new Map([[0, s0], [1, s1]]);
      const changed = applyWorkbookGridEdit(
        map,
        ['Revenue', 'Notes'],
        0,
        { columns: ['Amount'], rows: [['10'], ['20'], ['30'], ['=SUM(A2:A4)']] },
        undefined,
        engine,
      );
      assert.equal(changed, true);
      assert.equal(s0.value.rows[3]![0], '60');
      assert.equal(s0.formulas[3]![0], 'SUM(A2:A4)');

      const outXlsx = buildWorkbookXlsxBytes(['Revenue', 'Notes'], (i) => map.get(i));
      assert.deepEqual(readXlsx(outXlsx, { sheet: 'Revenue', cells: 'cached' }).rows, [
        ['Amount'], ['10'], ['20'], ['30'], ['60'],
      ]);
      assert.deepEqual(readXlsx(outXlsx, { sheet: 'Revenue', cells: 'formulas' }).rows, [
        ['Amount'], ['10'], ['20'], ['30'], ['=SUM(A2:A4)'],
      ]);
      assert.deepEqual(readXlsx(outXlsx, { sheet: 'Notes' }).rows, [
        ['Item'], ['Kept untouched'],
      ]);
    });

    await suite.test('invalid replacement preserves the old edited workbook and its filename', async () => {
      open(new File(['bad archive'], 'broken.xlsx')); await tick();
      assert.ok(view.querySelector('[data-status]')!.textContent);
      const saved = await download();
      assert.equal(saved.name, 'book.csv');
      assert.match(await saved.blob.text(), /edited second/);
      button('[data-sheet="0"]').click();
      assert.match(await (await download()).blob.text(), /edited first/);
    });

    await suite.test('later file selection wins over a slower earlier read', async () => {
      let release!: (bytes: ArrayBuffer) => void;
      const slow = new File(['Name\nold'], 'slow.csv');
      Object.defineProperty(slow, 'arrayBuffer', { value: () => new Promise<ArrayBuffer>(resolve => { release = resolve; }) });
      open(slow);
      open(new File(['Name\nnew'], 'latest.csv')); await tick();
      release(new TextEncoder().encode('Name\nold').buffer); await tick();
      const saved = await download();
      assert.equal(saved.name, 'latest.csv');
      assert.match(await saved.blob.text(), /new/);
      assert.equal(view.querySelector<HTMLElement>('[data-tabs]')!.hidden, true);
    });

    await suite.test('download refusal is visible and permits retry', async () => {
      edit('kept after a refusal');
      rejectDownload = true; button('[data-dl="csv"]').click(); await tick();
      assert.match(view.querySelector('[data-status]')!.textContent!, /Storage refused/);
      assert.equal(view.dataset.dirty, 'true', 'a refused download saves nothing');
      assert.equal(button('[data-dl="csv"]').disabled, false);
      rejectDownload = false;
      assert.equal((await download()).name, 'latest.csv');
      assert.equal(view.dataset.dirty, undefined);
    });

    await suite.test('an edit made while a save is running still counts as unsaved', async () => {
      let finish!: () => void;
      const assets = host.assets as unknown as { _uploadUserAsset: (asset: { id: string }) => Promise<void> };
      const store = assets._uploadUserAsset;
      assets._uploadUserAsset = () => new Promise<void>(resolve => { finish = resolve; });
      edit('in the file'); button('[data-save-library]').click(); await tick();
      edit('after the copy'); finish(); await tick();
      assert.equal(view.dataset.dirty, 'true');
      assets._uploadUserAsset = store;
    });

    await suite.test('leaving or opening another file asks first, and each answer is kept', async () => {
      const answer = async (act: string): Promise<void> => {
        await new Promise(resolve => setTimeout(resolve, 80));
        const choice = document.querySelectorAll<HTMLElement>(`.unsaved-dialog [data-act="${act}"]`);
        assert.equal(choice.length, 1, `one prompt offers ${act}`);
        choice[0]!.click(); await new Promise(resolve => setTimeout(resolve, 400));
      };
      const mine = location.href;
      const leave = async (): Promise<boolean> => {
        history.pushState(null, '', '#/projects');
        const now = await view._beforeLeave!();
        assert.equal(location.href, mine, 'the address stays with the page while it asks');
        return now;
      };
      assert.equal(await leave(), false);
      assert.equal(await leave(), false, 'Back reports two changes, and only one prompt opens');
      await answer('cancel');
      assert.equal(location.href, mine);
      assert.equal(view.dataset.dirty, 'true');

      open(new File(['Name\nother'], 'other.csv')); await answer('cancel');
      assert.match(await (await download()).blob.text(), /after the copy/);
      assert.equal(await view._beforeLeave!(), true, 'nothing left to ask about');

      edit('saved on the way out');
      const before = uploads.length, guard = view._beforeLeave;
      assert.equal(await leave(), false);
      await answer('save');
      assert.equal(uploads.length, before + 1);
      assert.equal(location.hash, '#/projects', 'saving goes on to where the person was heading');

      history.replaceState(null, '', mine); view._beforeLeave = guard;
      edit('given up');
      assert.equal(await leave(), false);
      await answer('leave');
      assert.equal(uploads.length, before + 1);
      assert.equal(location.hash, '#/projects');
    });

    await suite.test('leaving releases the grid and ignores pending reads', async () => {
      let release!: (bytes: ArrayBuffer) => void;
      const slow = new File([], 'after-leave.csv');
      Object.defineProperty(slow, 'arrayBuffer', { value: () => new Promise<ArrayBuffer>(resolve => { release = resolve; }) });
      button('[data-dl="xlsx"]').click(); await tick();
      open(slow); await tick(); view._cleanup?.();
      release(new TextEncoder().encode('Name\nlate').buffer); await tick();
      assert.equal(view.querySelector('[data-grid]')!.getAttribute('role'), null);
      assert.equal(view.querySelector('.dg-cell'), null);
    });
  } finally {
    view._cleanup?.(); dom.window.close();
    for (const [key, descriptor] of original) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globals[key];
    }
  }
});

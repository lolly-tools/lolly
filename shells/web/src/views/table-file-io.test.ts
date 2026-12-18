// SPDX-License-Identifier: MPL-2.0
// node --import ./tests/css-stub.mjs --test shells/web/src/views/table-file-io.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { buildInputModel, readXlsx, writeXlsxWorkbook, type TableValue } from '@lolly/engine';
import { tableInputHtml } from './table-input-html.ts';
import {
  buildTableExportPayload,
  importTableFromFile,
  wireTableFileIo,
} from './table-file-io.ts';

test('tableInputHtml renders Import and Export .xlsx / .csv controls on regular and summary tables', () => {
  const regular = buildInputModel({
    inputs: [{ id: 'data', type: 'table', default: { columns: ['Plan', 'Price'], rows: [['Pro', '29']] } }],
  })[0]!;
  const regularHtml = tableInputHtml(regular);
  assert.match(regularHtml, /data-table-import/);
  assert.match(regularHtml, /data-table-export/);
  assert.match(regularHtml, /data-table-file/);

  const summary = buildInputModel({
    inputs: [{
      id: 'sessions',
      type: 'table',
      default: { columns: ['Title'], rows: [['Keynote']] },
      tableEditor: {
        title: 'Edit programme',
        fields: [{ key: 'title', label: 'Title', primary: true, editor: 'text' }],
      },
    }],
  })[0]!;
  const summaryHtml = tableInputHtml(summary);
  assert.match(summaryHtml, /data-table-import/);
  assert.match(summaryHtml, /data-table-export/);
});

test('importTableFromFile and buildTableExportPayload round-trip multi-sheet .xlsx and .csv', async () => {
  const book = writeXlsxWorkbook([
    { name: 'Summary', rows: [['Metric', 'Value'], ['MRR', 42000]] },
    { name: 'Pricing', rows: [['Feature', 'Starter', 'Enterprise'], ['SSO', 'no', 'yes'], ['Seats', 5, 500]] },
  ]);
  const xlsxFile = new File([book as BlobPart], 'plans.xlsx');
  const imported = await importTableFromFile(xlsxFile, { sheet: 'Pricing' });
  assert.deepEqual(imported, {
    columns: ['Feature', 'Starter', 'Enterprise'],
    rows: [
      ['SSO', 'no', 'yes'],
      ['Seats', '5', '500'],
    ],
  });

  const exportedXlsx = buildTableExportPayload(imported!, 'xlsx', 'Plans and features');
  assert.equal(exportedXlsx.filename, 'plans-and-features.xlsx');
  const roundTrip = readXlsx(new Uint8Array(await exportedXlsx.blob.arrayBuffer()));
  assert.deepEqual(roundTrip.rows, [
    ['Feature', 'Starter', 'Enterprise'],
    ['SSO', 'no', 'yes'],
    ['Seats', '5', '500'],
  ]);

  const exportedCsv = buildTableExportPayload(imported!, 'csv', 'Plans and features');
  assert.equal(exportedCsv.filename, 'plans-and-features.csv');
  assert.equal(await exportedCsv.blob.text(), 'Feature,Starter,Enterprise\nSSO,no,yes\nSeats,5,500');
});

test('wireTableFileIo handles drag-and-drop .xlsx import and explicit .xlsx export on a table input', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'https://lolly.tools/',
    pretendToBeVisual: true,
  });
  const savedGlobals = new Map<string, PropertyDescriptor | undefined>();
  for (const key of [
    'window',
    'document',
    'HTMLElement',
    'HTMLInputElement',
    'HTMLButtonElement',
    'Element',
    'Node',
    'Event',
    'requestAnimationFrame',
    'cancelAnimationFrame',
  ]) {
    savedGlobals.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value: Reflect.get(dom.window, key),
    });
  }
  try {
    let current: TableValue = { columns: ['Item', 'Qty'], rows: [['Old', '1']] };
    const modelItem = () =>
      buildInputModel({
        inputs: [{ id: 'lines', label: 'Line items', type: 'table', default: current }],
      })[0]!;

    const hostEl = document.createElement('div');
    hostEl.innerHTML = tableInputHtml(modelItem());
    const wrap = hostEl.querySelector<HTMLElement>('.table-input')!;
    const exportBtn = wrap.querySelector<HTMLButtonElement>('[data-table-export]')!;
    exportBtn.dataset.tableExport = 'xlsx';

    const downloads: Array<{ blob: Blob; filename: string }> = [];
    wireTableFileIo(wrap, {
      host: {
        export: {
          download: async (blob: Blob, filename: string) => {
            downloads.push({ blob, filename });
          },
        },
      } as unknown as Parameters<typeof wireTableFileIo>[1]['host'],
      read: () => current,
      commit: (next) => {
        current = next;
      },
      input: modelItem,
    });

    const incomingBytes = writeXlsxWorkbook([
      { name: 'Lines', rows: [['Item', 'Qty'], ['Subscription', 12], ['Support', 4]] },
    ]);
    const incomingFile = new File([incomingBytes as BlobPart], 'quote.xlsx');
    const dropEvent = new dom.window.Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(dropEvent, 'dataTransfer', {
      value: {
        types: ['Files'],
        files: [incomingFile],
        items: [{ kind: 'file' }],
      },
    });
    wrap.dispatchEvent(dropEvent);
    await new Promise((r) => setTimeout(r, 25));

    assert.deepEqual(current, {
      columns: ['Item', 'Qty'],
      rows: [
        ['Subscription', '12'],
        ['Support', '4'],
      ],
    });

    exportBtn.click();
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(downloads.length, 1);
    assert.equal(downloads[0]!.filename, 'line-items.xlsx');
    assert.deepEqual(readXlsx(new Uint8Array(await downloads[0]!.blob.arrayBuffer())).rows, [
      ['Item', 'Qty'],
      ['Subscription', '12'],
      ['Support', '4'],
    ]);
  } finally {
    dom.window.close();
    for (const [key, desc] of savedGlobals) {
      if (desc) Object.defineProperty(globalThis, key, desc);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});

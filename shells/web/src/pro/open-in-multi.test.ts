// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { JSDOM } from 'jsdom';
import type { HostV1 } from '@lolly-tools/core/host-v1';
import { batchChrome } from './chrome.ts';
import { mountFactoryLenses, type LensRowShape } from './factory-lenses.ts';
import {
  canOpenInMultiEdit,
  deriveMultiRowLabel,
  openRowsInMultiEdit,
} from './open-in-multi.ts';

function createMemoryState(seed: Record<string, Record<string, unknown>> = {}) {
  const store = new Map<string, Record<string, unknown>>(Object.entries(seed));
  return {
    store,
    api: {
      async save(slot: string, data: Record<string, unknown>) {
        store.set(slot, structuredClone(data));
      },
      async load(slot: string) {
        return store.get(slot) ?? null;
      },
      async delete(slot: string) {
        store.delete(slot);
      },
      async list() {
        return [...store.entries()].map(([slot, data]) => ({
          slot,
          toolId: String(data.__toolId ?? ''),
          label: String(data.__label ?? ''),
          updatedAt: '2026-12-18T00:00:00.000Z',
        }));
      },
    },
  };
}

describe('pro/open-in-multi', () => {
  it('enforces 2..50 row bounds and builds readable locale-aware labels', async () => {
    assert.equal(canOpenInMultiEdit([{ toolId: 'qr-code' }]), false);
    assert.equal(canOpenInMultiEdit([{ toolId: 'qr-code' }, { toolId: '' }]), false);
    assert.equal(canOpenInMultiEdit([{ toolId: 'qr-code' }, { toolId: 'qr-code' }]), true);

    assert.equal(
      deriveMultiRowLabel(
        { toolId: 'card', note: 'Holiday Hero', values: { locale: 'de-DE', headline: 'Ignored' } },
        0,
      ),
      'Holiday Hero (de-DE)',
    );
    assert.equal(
      deriveMultiRowLabel(
        { toolId: 'card', values: { headline: 'Spring Pricing', lang: 'fr' } },
        1,
      ),
      'Spring Pricing (fr)',
    );

    const { api } = createMemoryState();
    const tooFew = await openRowsInMultiEdit([{ toolId: 'qr-code', values: {} }], api, {
      navigate: () => {},
    });
    assert.equal(tooFew, null);
  });

  it('reuses sourceSlot in place and mints new timestamped slots preserving values, tokenSelection, and tokenLinks', async () => {
    const { store, api } = createMemoryState({
      'card:existing-en': {
        __toolId: 'card',
        __label: 'Launch Card (EN)',
        __communication: 'social-post',
        headline: 'Old Headline',
      },
    });

    let navigated = '';
    const rows = [
      {
        toolId: 'card',
        sourceSlot: 'card:existing-en',
        format: 'png',
        outWidth: 1200,
        outHeight: 628,
        values: {
          headline: 'Updated EN Headline',
          price: '$49',
          locale: 'en-US',
          __tokenSelection: { mode: 'dark' },
          __tokenLinks: { accent: 'color.brand.primary' },
        },
      },
      {
        toolId: 'card',
        format: 'webp',
        values: {
          headline: 'Startpreis Angebot',
          price: '45 EUR',
          locale: 'de-DE',
          __tokenSelection: { mode: 'light' },
        },
      },
    ];

    const res = await openRowsInMultiEdit(rows, api, {
      now: () => 1700000000000,
      originFolderId: 'campaign-q4',
      navigate: (hash) => {
        navigated = hash;
      },
    });

    assert.ok(res);
    assert.deepEqual(res.slots, ['card:existing-en', 'card:1700000000001']);
    assert.equal(
      navigated,
      '#/multi?s=card%3Aexisting-en,card%3A1700000000001&from=campaign-q4',
    );
    // Newly minted slot is written back onto row.sourceSlot for round-trip reuse
    assert.equal(rows[1]!.sourceSlot, 'card:1700000000001');

    const saved0 = store.get('card:existing-en')!;
    assert.equal(saved0.headline, 'Updated EN Headline');
    assert.equal(saved0.price, '$49');
    assert.equal(saved0.__label, 'Launch Card (EN)');
    assert.equal(saved0.__communication, 'social-post');
    assert.deepEqual(saved0.__tokenSelection, { mode: 'dark' });
    assert.deepEqual(saved0.__tokenLinks, { accent: 'color.brand.primary' });

    const saved1 = store.get('card:1700000000001')!;
    assert.equal(saved1.headline, 'Startpreis Angebot');
    assert.equal(saved1.__label, 'Startpreis Angebot (de-DE)');
    assert.equal(saved1.__export_format, 'webp');
    assert.deepEqual(saved1.__tokenSelection, { mode: 'light' });
  });

  it('wires Edit side by side in Matrix lens for 2..50 locale variations of a row', async () => {
    const dom = new JSDOM('<!doctype html><html><body></body></html>', {
      url: 'http://localhost:5189/#/batch',
    });
    const prevWin = globalThis.window;
    const prevLoc = globalThis.location;
    const prevHist = globalThis.history;
    const prevDoc = globalThis.document;
    const prevEv = globalThis.Event;
    const prevCustomEv = globalThis.CustomEvent;
    Object.assign(globalThis, {
      window: dom.window,
      location: dom.window.location,
      history: dom.window.history,
      document: dom.window.document,
      Event: dom.window.Event,
      CustomEvent: dom.window.CustomEvent,
    });
    dom.window.document.body.innerHTML = batchChrome({ format: 'png', unit: 'px', dpi: 300 }, ['png', 'svg'], ['px']);
    try {
      const root = dom.window.document.body.firstElementChild as HTMLElement;
      const { store, api } = createMemoryState();
      const rows: LensRowShape[] = [
        {
          uid: 'u1',
          toolId: 'card',
          manifest: null,
          values: { headline: 'Hello', channel: 'linkedin', locale: 'en' },
        },
        {
          uid: 'u2',
          toolId: 'card',
          manifest: null,
          values: { headline: 'Hallo', channel: 'linkedin', locale: 'de' },
        },
      ];

      const hostStub = { state: api } as unknown as HostV1;
      const ctl = mountFactoryLenses(
        root,
        hostStub,
        {
          rows,
          format: 'png',
          unit: 'px',
          dpi: 300,
          profile: '',
          bleed: '',
          marks: '',
          zipName: '',
          running: false,
        },
        {
          newRow: () => ({ uid: 'new', toolId: '', manifest: null, values: {} }),
          loadManifest: async () => null,
          getSizeSets: () => [],
          onRowsReplaced: () => {},
          onFocusRow: () => {},
          onStatusMessage: () => {},
        },
      );

      ctl.setLens('matrix');
      const rowBtn = root.querySelector<HTMLButtonElement>(
        '[data-action="open-matrix-row-multi"][data-matrix-row="linkedin"]',
      );
      assert.ok(rowBtn, 'Matrix row with 2 locales should render Edit side by side button');
      rowBtn.click();
      await new Promise((r) => setTimeout(r, 20));

      assert.equal(store.size, 2);
      assert.match(dom.window.location.hash, /^#\/multi\?s=/);
      ctl.dispose();
    } finally {
      Object.assign(globalThis, {
        window: prevWin,
        location: prevLoc,
        history: prevHist,
        document: prevDoc,
        Event: prevEv,
        CustomEvent: prevCustomEv,
      });
      dom.window.close();
    }
  });
});

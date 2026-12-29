// SPDX-License-Identifier: MPL-2.0
/**
 * theme-compare-sheet - side-by-side Colourway and Mode compare sheet.
 *
 * Run with: node --import ./tests/css-stub.mjs --test shells/web/src/components/theme-compare-sheet.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><button id="trigger">Compare</button></body></html>', {
  url: 'https://lolly.tools/',
});
for (const k of [
  'window',
  'document',
  'HTMLElement',
  'HTMLButtonElement',
  'HTMLDialogElement',
  'HTMLImageElement',
  'Element',
  'Node',
  'Event',
  'MouseEvent',
]) {
  Reflect.set(globalThis, k, Reflect.get(dom.window, k));
}
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '');
  };
}
if (!HTMLDialogElement.prototype.close) {
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open');
  };
}

const { COLOURWAY, MODE, fakeThemeController } = await import('../views/__fixtures__/theme-groups.ts');
const {
  canonicalThemeSelectionKey,
  createDocumentThemeController,
  withThemeChoice,
} = await import('../lib/document-theme.ts');
const { pickThemeCompareFormat } = await import('../lib/theme-compare-preview.ts');
const { canCompareDocumentThemes, openThemeCompareSheet } = await import('./theme-compare-sheet.ts');

const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

function trackObjectUrls(): {
  created: string[];
  revoked: string[];
  restore(): void;
} {
  const origCreate = URL.createObjectURL;
  const origRevoke = URL.revokeObjectURL;
  const created: string[] = [];
  const revoked: string[] = [];
  let seq = 0;
  URL.createObjectURL = () => {
    const u = `blob:https://lolly.tools/compare-test-${++seq}`;
    created.push(u);
    return u;
  };
  URL.revokeObjectURL = (u: string) => {
    revoked.push(u);
  };
  return {
    created,
    revoked,
    restore() {
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
    },
  };
}

test('canCompareDocumentThemes requires at least one multi-option theme group', () => {
  assert.equal(canCompareDocumentThemes(undefined), false);
  assert.equal(canCompareDocumentThemes(fakeThemeController([]).controller), false);
  assert.equal(canCompareDocumentThemes(fakeThemeController([MODE, COLOURWAY]).controller), true);
});

test('fallback swatch rendering works when port.preview is omitted', async () => {
  const f = fakeThemeController([COLOURWAY, MODE]);
  const trigger = document.getElementById('trigger') as HTMLButtonElement;
  let chosenCalls = 0;

  const dialog = openThemeCompareSheet(f.controller, {
    trigger,
    doc: document,
    onChosen: () => {
      chosenCalls++;
    },
  });
  assert.ok(dialog, 'compare dialog mounts');
  const cards = [...dialog.querySelectorAll<HTMLButtonElement>('.theme-compare-card')];
  assert.equal(cards.length, COLOURWAY.options.length + MODE.options.length);
  assert.equal(dialog.querySelectorAll('img.theme-compare-thumb').length, 0, 'no thumbnail img without port.preview');
  assert.equal(
    dialog.querySelector<HTMLElement>('.theme-compare-card[data-compare-option="pine"] .theme-compare-preview')?.style.getPropertyValue('--compare-lead'),
    '#0c322c',
  );
  assert.equal(
    dialog
      .querySelector<HTMLElement>('.theme-compare-card[data-compare-option="dark"] .theme-compare-preview')
      ?.classList.contains('theme-compare-preview--mode-dark'),
    true,
  );

  // Pick a non-active colourway card and confirm the controller records the choice and active state updates.
  const inactive = cards.find((c) => c.getAttribute('aria-pressed') === 'false' && c.dataset.compareGroup === COLOURWAY.id)!;
  assert.ok(inactive);
  inactive.click();
  await flush();

  assert.equal(chosenCalls, 1);
  const updated = dialog.querySelector<HTMLButtonElement>(
    `.theme-compare-card[data-compare-group="${COLOURWAY.id}"][data-compare-option="${inactive.dataset.compareOption}"]`,
  );
  assert.equal(updated?.getAttribute('aria-pressed'), 'true');

  // Closing removes the dialog and unsubscribes its listener.
  const closeBtn = dialog.querySelector<HTMLButtonElement>('.theme-compare-head button')!;
  closeBtn.click();
  assert.equal(document.querySelector('dialog.theme-compare-dialog'), null);
  assert.equal(f.listeners.size, 0);
});

test('renders WYSIWYG thumbnails, re-renders updated combined selections on Mode switch, and memoises unchanged looks', async () => {
  const urls = trackObjectUrls();
  try {
    const f = fakeThemeController([COLOURWAY, MODE]);
    const previewCalls: string[] = [];
    const port = {
      ...f.controller,
      async preview(group: string, option: string, signal?: AbortSignal) {
        if (signal?.aborted) return null;
        const selection = withThemeChoice(f.controller.groups(), group, option);
        const key = canonicalThemeSelectionKey(selection);
        previewCalls.push(key);
        return {
          blob: new Blob([`img:${key}`], { type: 'image/png' }),
          format: 'png',
          aspectRatio: 16 / 9,
        };
      },
    };

    const dialog = openThemeCompareSheet(port, { doc: document });
    assert.ok(dialog);
    await flush();
    await flush();

    // Every Colourway and Mode card gets a real <img class="theme-compare-thumb"> and swatch dot.
    const totalCards = COLOURWAY.options.length + MODE.options.length;
    const thumbs = [...dialog.querySelectorAll<HTMLImageElement>('img.theme-compare-thumb')];
    assert.equal(thumbs.length, totalCards);
    assert.equal(dialog.querySelectorAll('.theme-compare-swatch').length, totalCards);
    for (const img of thumbs) {
      assert.match(img.src, /^blob:https:\/\/lolly\.tools\/compare-test-\d+$/);
    }

    // Active Pine and active Light resolve to the exact same selection, so only 4 unique renders ran for 5 cards.
    assert.equal(previewCalls.length, 4);
    assert.equal(urls.created.length, 4);

    const lightPersimmonSrc = dialog.querySelector<HTMLImageElement>(
      '.theme-compare-card[data-compare-group="colourway"][data-compare-option="persimmon"] img.theme-compare-thumb',
    )?.src;
    assert.ok(lightPersimmonSrc);

    // Switch Mode from Light to Dark: Colourway previews now resolve with Mode=dark.
    const darkCard = dialog.querySelector<HTMLButtonElement>(
      '.theme-compare-card[data-compare-group=""][data-compare-option="dark"]',
    )!;
    darkCard.click();
    await flush();
    await flush();

    // Dark + Pine and Light + Pine were already cached from the initial render;
    // only Dark + Persimmon and Dark + Waterhole needed new preview renders.
    assert.equal(previewCalls.length, 6);
    assert.equal(urls.created.length, 6);

    const darkPersimmonSrc = dialog.querySelector<HTMLImageElement>(
      '.theme-compare-card[data-compare-group="colourway"][data-compare-option="persimmon"] img.theme-compare-thumb',
    )?.src;
    assert.ok(darkPersimmonSrc);
    assert.notEqual(darkPersimmonSrc, lightPersimmonSrc, 'switching Mode updates Colourway thumbnail URLs');

    // Close dialog and verify every created object URL is revoked.
    const closeBtn = dialog.querySelector<HTMLButtonElement>('.theme-compare-head button')!;
    closeBtn.click();
    assert.equal(urls.revoked.length, urls.created.length);
    assert.deepEqual(new Set(urls.revoked), new Set(urls.created));
  } finally {
    urls.restore();
  }
});

test('closing the dialog aborts in-flight preview renders and leaks zero object URLs', async () => {
  const urls = trackObjectUrls();
  try {
    const f = fakeThemeController([COLOURWAY, MODE]);
    const signals: AbortSignal[] = [];
    const resolvers: Array<() => void> = [];

    const port = {
      ...f.controller,
      preview(_group: string, _option: string, signal?: AbortSignal) {
        if (signal) signals.push(signal);
        return new Promise<{ blob: Blob; format: string } | null>((resolve) => {
          resolvers.push(() => resolve({ blob: new Blob(['late'], { type: 'image/png' }), format: 'png' }));
        });
      },
    };

    const dialog = openThemeCompareSheet(port, { doc: document });
    assert.ok(dialog);
    assert.ok(signals.length > 0, 'in-flight preview signals registered');
    assert.equal(signals.every((s) => !s.aborted), true);

    // Close before any preview settles.
    const closeBtn = dialog.querySelector<HTMLButtonElement>('.theme-compare-head button')!;
    closeBtn.click();

    assert.equal(signals.every((s) => s.aborted), true, 'closing aborts every in-flight preview');

    // Settle late promises after close and confirm no late object URL is allocated or leaked.
    for (const finish of resolvers) finish();
    await flush();
    assert.equal(urls.created.length, 0);
    assert.equal(urls.revoked.length, 0);
  } finally {
    urls.restore();
  }
});

test('createDocumentThemeController wires previewSelection with full resolved ThemeSelection and pickThemeCompareFormat handles manifests', async () => {
  assert.equal(
    pickThemeCompareFormat({ id: 'util', name: 'Util', version: '1.0.0', status: 'community', engineVersion: '^1.0.0', inputs: [], render: { width: 800, height: 600, export: false, formats: ['png'] } }),
    null,
  );
  assert.equal(
    pickThemeCompareFormat({ id: 'card', name: 'Card', version: '1.0.0', status: 'community', engineVersion: '^1.0.0', inputs: [], render: { width: 800, height: 600, formats: ['svg', 'png'] } }),
    'png',
  );
  assert.equal(
    pickThemeCompareFormat({ id: 'doc', name: 'Doc', version: '1.0.0', status: 'community', engineVersion: '^1.0.0', inputs: [], render: { width: 800, height: 600, formats: ['pdf', 'svg'] } }),
    'svg',
  );

  const tokenDoc = {
    color: {
      semantic: {
        primary: { $type: 'color', $value: '#0c322c' },
      },
    },
    $themes: [
      { id: 'light', name: 'Light', selectedTokenSets: {} },
      { id: 'dark', name: 'Dark', selectedTokenSets: {}, $extensions: { 'tools.lolly.overrides': { 'color.semantic.primary': '#30ba78' } } },
      { id: 'pine', name: 'Pine', group: 'colourway', $extensions: { 'com.suse.lolly': { axis: { kind: 'colourway' } } }, selectedTokenSets: {} },
      { id: 'persimmon', name: 'Persimmon', group: 'colourway', $extensions: { 'com.suse.lolly': { axis: { kind: 'colourway' } }, 'tools.lolly.overrides': { 'color.semantic.primary': '#c2410c' } }, selectedTokenSets: {} },
    ],
  };

  let currentSelection: Record<string, string> | undefined = { '': 'dark', colourway: 'pine' };
  const previewedSelections: Array<Record<string, string>> = [];

  const controller = createDocumentThemeController({
    runtime: {
      get tokenSelection() {
        return currentSelection;
      },
      async setTokenSelection(next) {
        currentSelection = { ...next };
      },
    },
    host: {} as Parameters<typeof createDocumentThemeController>[0]['host'],
    canvas: () => null,
    markDirty: () => {},
    writeRoute: () => {},
    readSnapshot: async () => null,
    readDocument: async () => tokenDoc,
    previewSelection: async (selection) => {
      previewedSelections.push(selection);
      return { blob: new Blob(['ok'], { type: 'image/png' }), format: 'png' };
    },
  });
  await controller.ready;

  assert.equal(typeof controller.preview, 'function');
  assert.equal(typeof controller.previewKey, 'function');
  assert.equal(controller.previewKey?.('colourway', 'persimmon'), '{"":"dark","colourway":"persimmon"}');
  const res = await controller.preview?.('colourway', 'persimmon');
  assert.ok(res);
  assert.deepEqual(previewedSelections, [{ '': 'dark', colourway: 'persimmon' }]);
  controller.setUsage({ paths: ['color.semantic.surface'], prefixes: [], any: false, all: false });
  assert.deepEqual(controller.groups(), []);
  const dialog = openThemeCompareSheet(controller);
  assert.ok(dialog);
  const sections = [...dialog.querySelectorAll('section')];
  assert.deepEqual(sections.map(section => section.querySelector('h3')?.textContent), ['Pine', 'Persimmon']);
  for (const section of sections) {
    assert.deepEqual([...section.querySelectorAll('.theme-compare-label')].map(el => el.textContent), ['Light BG', 'Dark BG']);
  }
  assert.equal(dialog.querySelectorAll('[aria-pressed="true"]').length, 1);
  assert.equal(sections[0]?.querySelector('[aria-pressed="true"]')?.getAttribute('data-compare-option'), 'dark');
  const newLook = sections[1]?.querySelector<HTMLButtonElement>('[data-compare-option="light"]');
  assert.ok(newLook);
  newLook.click();
  await flush();
  assert.deepEqual(currentSelection, { '': 'light', colourway: 'persimmon' });
  assert.equal(dialog.querySelectorAll('[aria-pressed="true"]').length, 1);
  assert.ok(previewedSelections.some(selection => selection[''] === 'light' && selection.colourway === 'persimmon'));
  dialog.querySelector<HTMLButtonElement>('.theme-compare-head button')?.click();
  controller.dispose();
});

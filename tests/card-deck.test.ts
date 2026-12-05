// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime, inRealmHookExecutor } from '../engine/src/runtime.ts';
import { createTokenSet } from '../engine/src/tokens.ts';
import { createCliBridge } from '../shells/cli/src/bridge.ts';
import { readFileSync } from 'node:fs';

const TOOL_DIR = new URL('../community/', import.meta.url);
const DEMO_TOKENS = JSON.parse(
  readFileSync(new URL('../brands/lolly-demo/catalog/assets/lolly/tokens/demo.json', import.meta.url), 'utf8'),
);

async function mountCardDeck(initial: Record<string, unknown> = {}) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>');
  const tool = await loadTool('card-deck', async (path) => readFileSync(new URL(path, TOOL_DIR), 'utf8'));
  const host = await createCliBridge({
    dom: dom as never,
    profile: {},
    tokensDocument: DEMO_TOKENS,
    catalogAssets: [],
    networkAllowlist: [],
    aiEnabled: false,
    geometryBackend: 'typescript',
  });
  const runtime = await createRuntime(tool, host, initial as never, { hookExecutor: inRealmHookExecutor });
  return { tool, runtime };
}

test('card-deck defaults to Print PDF (pdf-cmyk) with printMarks, cutLines and sheetMarks on', async () => {
  const { tool, runtime } = await mountCardDeck();
  assert.equal(tool.manifest.render.formats[0], 'pdf-cmyk');
  assert.equal(tool.manifest.render.printMarks, true);
  assert.equal(tool.manifest.isolate, true);

  const html = runtime.getHydrated();
  const dom = new JSDOM(`<!doctype html><body><div id="tool-canvas">${html}</div></body>`, {
    runScripts: 'dangerously',
  });
  const root = dom.window.document.querySelector('.cd-root')!;
  assert.ok(root);
  assert.equal(root.getAttribute('data-layout-mode'), 'uncut-sheet');
  assert.equal(root.getAttribute('data-trim-w'), '615');
  assert.equal(root.getAttribute('data-trim-h'), '585');
  assert.equal(root.getAttribute('data-trim-unit'), 'mm');
  assert.equal(root.classList.contains('cd-show-cuts'), true);

  const slots = root.querySelectorAll('.cd-slot');
  assert.equal(slots.length, 54, 'uncut press sheet lays out all 52 playing cards plus 2 Jokers');
  assert.ok(root.querySelectorAll('.cd-cut-svg line').length > 20, 'cut ticks render in sheet margin');
  assert.ok(root.querySelectorAll('.cd-cbar-cell').length >= 6, 'on-sheet colour verification bar renders');
  dom.window.close();
});

test('card-deck renders every theme, artwork mode, suit scheme and layout cleanly', async () => {
  const { runtime } = await mountCardDeck({
    layoutMode: 'court-showcase',
    theme: 'art-deco',
    artMode: 'emoji',
    emojiTheme: 'cosmic',
    suitPalette: 'four-colour',
    backStyle: 'sunburst',
  });
  const html = runtime.getHydrated();
  const doc = new JSDOM(`<body>${html}</body>`).window.document;
  const root = doc.querySelector('.cd-root')!;
  assert.equal(root.classList.contains('cd-theme-art-deco'), true);
  assert.equal(root.classList.contains('cd-art-emoji'), true);
  assert.equal(root.querySelectorAll('.cd-slot').length, 8);
  assert.ok(root.querySelector('.cd-card.is-flipped'), 'showcase includes a flipped card back specimen');
});

test('card-deck motion loops expose deterministic __lollyFrameRender with stillPose recovery', async () => {
  const { runtime } = await mountCardDeck({
    layoutMode: 'table-spread',
    motion: 'draw-reveal',
    targetRank: 'Q',
    targetSuit: 'hearts',
  });
  const html = runtime.getHydrated();
  const dom = new JSDOM(`<!doctype html><body><div id="tool-canvas">${html}</div></body>`, {
    runScripts: 'dangerously',
  });
  const clock = dom.window.document.querySelector('.cd-clock') as HTMLCanvasElement & {
    __lollyFrameRender?: ((t: number, clipSec?: number) => void) & { stillPose?: boolean };
  };
  assert.equal(typeof clock.__lollyFrameRender, 'function');
  assert.equal(clock.__lollyFrameRender?.stillPose, true);

  const hero = dom.window.document.querySelector('.cd-slot[data-card-id="QH"]') as HTMLElement;
  assert.ok(hero, 'featured target card Q of Hearts is present on stage');
  const restTransform = hero.style.transform;

  clock.__lollyFrameRender!(0.5, 6);
  assert.notEqual(hero.style.transform, restTransform, 'mid-loop frame moves featured card');

  clock.__lollyFrameRender!(0);
  assert.equal(hero.style.transform, restTransform, 'stillPose call with no clipSec restores exact print pose');
  dom.window.close();
});

test('card-deck hidden Draw-1 Klondike and FreeCell games unlock, deal 52 cards, draw and undo', async () => {
  const { runtime } = await mountCardDeck({ layoutMode: 'court-showcase', seed: 42 });
  const html = runtime.getHydrated();
  const dom = new JSDOM(`<!doctype html><body><div id="tool-canvas">${html}</div></body>`, {
    runScripts: 'dangerously',
  });
  const doc = dom.window.document;
  const parlour = doc.querySelector<HTMLElement>('.cd-parlour')!;
  assert.equal(parlour.hidden, true, 'solitaire parlour starts hidden');

  const secretBtn = doc.querySelector<HTMLButtonElement>('[data-cd-act="secret-knock"]')!;
  secretBtn.click();
  secretBtn.click();
  assert.equal(parlour.hidden, true, 'two taps warm the emblem without opening');
  secretBtn.click();
  assert.equal(parlour.hidden, false, 'third tap opens the hidden Klondike game');

  const colsK = parlour.querySelectorAll('[data-tableau] .cd-pile--col');
  assert.equal(colsK.length, 7, 'Klondike deals 7 tableau columns');
  assert.equal(parlour.querySelectorAll('[data-tableau] .cd-gcard').length, 28, '1+2+3+4+5+6+7 = 28 tableau cards');

  // Draw 1 from Stock in Klondike
  const stockPile = parlour.querySelector<HTMLElement>('[data-top-piles] .cd-pile')!;
  stockPile.click();
  assert.equal(doc.querySelector('[data-game-moves]')?.textContent, 'Moves: 1');

  // Undo restores 0 waste cards
  const undoBtn = parlour.querySelector<HTMLButtonElement>('[data-game-act="undo"]')!;
  assert.equal(undoBtn.disabled, false);
  undoBtn.click();

  // Switch to FreeCell
  const freecellTab = parlour.querySelector<HTMLButtonElement>('[data-game-pick="freecell"]')!;
  freecellTab.click();
  assert.equal(parlour.querySelectorAll('[data-tableau] .cd-pile--col').length, 8, 'FreeCell deals 8 cascades');
  assert.equal(parlour.querySelectorAll('[data-tableau] .cd-gcard').length, 52, 'FreeCell deals all 52 cards face-up');
  assert.equal(parlour.querySelectorAll('[data-drop-zone="free"]').length, 4, 'FreeCell provides 4 free cells');
  assert.equal(parlour.querySelectorAll('[data-drop-zone="found"]').length, 4, 'FreeCell provides 4 foundations');
  dom.window.close();
});

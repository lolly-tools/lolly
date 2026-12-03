// SPDX-License-Identifier: MPL-2.0
/**
 * Multi-edit on a phone, its design system sizes and its kind of communication, read
 * from the source. Mounting /multi needs the whole session and host stack (the reason
 * multi-edit-crash-guard.test.ts scans too), so these pin the wiring and the
 * stylesheet; lib/multi-edit-lazy.test.ts runs the seed and save logic for real.
 *
 *   1. The phone header keeps one row: the title shortens, Save all and Download all
 *      draw as icons with their labels kept, and the rest go into one More menu on the
 *      shared body popover. Nothing of it reaches the wide header.
 *   2. What sticks below the header on a phone reads the header's measured height.
 *   3. In the phone sheet the search field and the export controls reach the finger
 *      target, and a focused field scrolls clear of the sticky grip.
 *   4. Each card's export block offers the design system's sizes with the single
 *      tool's words, hidden until a size set is read.
 *   5. A runtime is built with the session's kind of communication.
 *
 * Run directly:  node --test shells/web/src/views/multi-edit-phone.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const VIEWS = import.meta.dirname;
const VIEW = readFileSync(resolve(VIEWS, 'multi-edit.ts'), 'utf8');
const CSS = readFileSync(resolve(VIEWS, '..', 'styles', 'parts', 'multi-edit.css'), 'utf8');
const TOOL_SIZES = readFileSync(resolve(VIEWS, 'tool-actions', 'markup.ts'), 'utf8');

const PHONE = '@media (max-width: 900px)';

/** The bodies of every phone media block, and the sheet with those blocks taken out. */
function splitPhone(css: string): { phone: string; wide: string } {
  let phone = '', wide = '', at = 0;
  for (;;) {
    const start = css.indexOf(PHONE, at);
    if (start < 0) { wide += css.slice(at); break; }
    wide += css.slice(at, start);
    let depth = 0, i = css.indexOf('{', start);
    const open = i;
    for (; i < css.length; i++) {
      if (css[i] === '{') depth++;
      else if (css[i] === '}' && --depth === 0) break;
    }
    phone += css.slice(open + 1, i) + '\n';
    at = i + 1;
  }
  return { phone, wide };
}
const { phone, wide } = splitPhone(CSS.replace(/\/\*[\s\S]*?\*\//g, ''));
/** The declarations of the first rule whose selector is exactly `selector`. */
const rule = (css: string, selector: string): string => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return css.match(new RegExp(`(?:^|[}\\s])${escaped}\\s*\\{([^}]*)\\}`))?.[1] ?? '';
};

test('the phone header: icons with labels, a More button, and a title that shortens', () => {
  assert.match(VIEW, /data-me-saveall[^>]*aria-label="\$\{escape\(t\('Save all'\)\)\}">\$\{icon\('save'\)\}<span class="me-head-label">\$\{t\('Save all'\)\}<\/span>/);
  assert.match(VIEW, /data-me-downloadall[^>]*aria-label="\$\{escape\(t\('Download all'\)\)\}">\$\{icon\('download'\)\}<span class="me-head-label">\$\{t\('Download all'\)\}<\/span>/);
  assert.match(VIEW, /class="btn me-more" data-me-more aria-haspopup="menu" aria-expanded="false"\s+aria-label="\$\{escape\(t\('More actions'\)\)\}"/);
  assert.match(rule(phone, '.me-title'), /min-width:\s*0/);
  assert.match(rule(phone, '.me-title'), /text-overflow:\s*ellipsis/);
  assert.match(rule(phone, '.me-title'), /white-space:\s*nowrap/);
  assert.match(rule(phone, '.me-head-actions .btn:is([data-me-tosheet], [data-me-tobatch])'), /display:\s*none/, 'the two quieter actions leave the phone row');
  assert.match(rule(phone, '.me-head-actions .btn'), /height:\s*var\(--chrome-h\)/, 'the icon buttons stand on the row\'s shared height');
  assert.match(rule(phone, '.me-head-label'), /clip-path:\s*inset\(50%\)/, 'a label is hidden from sight, not from assistive tech');
});

test('nothing of the phone header reaches the wide header', () => {
  assert.match(rule(wide, '.me-more'), /display:\s*none/, 'the More button is drawn on a phone only');
  assert.match(rule(wide, '.me-head-actions .btn > svg'), /display:\s*none/, 'the wide header draws labels, not icons');
  for (const phoneOnly of ['.me-head-label', '.me-head-actions .btn:is(', '--me-head-h', '--ui-size-target', 'scroll-padding']) {
    assert.equal(wide.includes(phoneOnly), false, `${phoneOnly} is used outside the phone block`);
  }
  // The wide header's offsets are as they were.
  assert.match(rule(wide, '.me-sidebar'), /top:\s*56px/);
  assert.match(rule(wide, '.me-gridbar'), /top:\s*56px/);
});

test('the More menu lists what the phone header does not draw and presses the real button', () => {
  const block = VIEW.match(/const menu = mountBodyPopover\(trigger,[\s\S]*?\{ className: '([^']*)'[^}]*\}\);/);
  assert.ok(block, 'the More menu is built on the shared body popover');
  assert.match(block[1]!, /\bprofile-menu\b/, 'on the profile menu surface beside it');
  assert.match(block[0], /getComputedStyle\(btn\)\.display !== 'none'\) continue/, 'it lists only the actions the stylesheet leaves out');
  assert.match(block[0], /row\.className = 'profile-menu-item'/);
  assert.match(block[0], /role', 'menuitem'/);
  assert.match(block[0], /popover\.close\(true\); btn\.click\(\);/, 'a row presses the real button, so its click path is the one');
  assert.match(block[0], /ariaLabel: t\('More actions'\), menuNavigation: true/);
  assert.match(VIEW, /matchMedia\('\(max-width: 900px\)'\)[\s\S]{0,200}menu\.close\(\)/, 'leaving the phone layout closes the menu');
});

test('what sticks below the header on a phone reads its measured height', () => {
  assert.match(VIEW, /new ResizeObserver\(measureHead\)/);
  assert.match(VIEW, /setProperty\('--me-head-h', `\$\{headEl\.offsetHeight\}px`\)/);
  assert.match(rule(phone, '.me-gridbar'), /top:\s*var\(--me-head-h,/);
  assert.equal(/top:\s*56px/.test(phone), false, 'no assumed header height on a phone');
});

test('the phone sheet: finger-sized search and export controls, no sideways scroll, focus clear of the grip', () => {
  const touch = phone.match(/\.me-search input,\s*\.me-export :is\(\.field-input, \.field-select, \.btn\)\s*\{([^}]*)\}/);
  assert.ok(touch, 'the search field and every export control share one touch rule');
  assert.match(touch[1]!, /min-height:\s*var\(--ui-size-target\)/);
  const sheet = rule(phone, '.me-sidebar');
  assert.match(sheet, /grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(sheet, /scroll-padding-block-start:\s*var\(--me-peek-h,/);
  // The keyboard lift the sheet already had (lib/mobile-sheet.ts, the tool view's pattern).
  assert.match(sheet, /bottom:\s*var\(--vv-bottom,/);
  assert.match(phone, /\[data-me-sheet="full"\]\s*\{\s*--me-sheet-h:\s*min\(88dvh,\s*calc\(100dvh - var\(--vv-bottom, 0px\)/);
});

test('each card offers the design system\'s sizes with the single tool\'s words', () => {
  for (const words of ["t('Sizes')", "t('Sizes from the design system')", "t('Choose a size')"]) {
    assert.ok(TOOL_SIZES.includes(words), `the tool view still says ${words}`);
    assert.ok(VIEW.includes(words), `multi-edit says ${words} too`);
  }
  assert.match(VIEW, /<label class="me-exp-field me-exp-sizes" data-me-sizes hidden>/, 'hidden until a size set is read');
  assert.match(VIEW, /const groups = brandSizeGroups\(doc\);\s*if \(!groups\.length\) return;/, 'the same reading of the design system, and nothing shown without a size');
  assert.match(VIEW, /m\.tool\.manifest\.render\?\.dims === false \? ''/, 'no sizes for a tool whose size is not the person\'s to set');
  for (const fill of ['w.value = String(size.width)', 'h.value = String(size.height)', 'unit.value = size.unit', 'dpi.value = String(size.dpi)']) {
    assert.ok(VIEW.includes(fill), `choosing a size fills the card: ${fill}`);
  }
  assert.match(VIEW, /addEventListener\('input', \(\) => \{ select\.value = ''; \}\)/, 'a field edited by hand returns the select to its prompt');
  // Hidden by the attribute alone: a11y.css's [hidden] rule beats the row's grid display.
  assert.equal(/\.me-exp-sizes[^{]*\{[^}]*display:/.test(CSS), false, 'the sizes row sets no display that [hidden] would have to fight');
});

test('a runtime is built with the session\'s kind of communication', () => {
  assert.match(VIEW, /createRuntime\(m\.tool, mountHost, m\.values, \{ savedSession: true, communication: savedCommunication\(m\.values\) \}\)/);
});

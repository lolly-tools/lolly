// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  _resetOrgFirstExperienceForTests,
  isDefaultViewLockedByOrg,
  isOrgWelcomeDismissed,
  isThemeLockedByOrg,
  orgFeaturedTools,
  orgFeaturedUtilities,
  orgThemePolicy,
  orgWelcomeNotice,
  setOrgFirstExperience,
} from './org-first-experience.ts';
import { currentDefaultView, DEFAULT_VIEW_KEY, setDefaultView } from './default-view.ts';
import { closeOrgWelcomeCard, orgWelcomeCardOpen, showOrgWelcomeCard } from '../components/org-welcome-card.ts';
import { openingTheme } from '../theme.ts';
import { createThemeToggle, themeSegmentHtml } from '../components/theme-toggle.ts';
import { USER_THEME_SET_KEY } from './org-first-experience.ts';

function withDom(fn: (dom: JSDOM) => Promise<void> | void): Promise<void> {
  const dom = new JSDOM('<!doctype html><html><body><div class="gallery"></div></body></html>', {
    url: 'https://work.example.test/#/',
  });
  const g = globalThis as Record<string, unknown>;
  const prevDoc = g.document;
  const prevWin = g.window;
  const prevLs = g.localStorage;
  g.document = dom.window.document;
  g.window = dom.window;
  g.localStorage = dom.window.localStorage;
  return Promise.resolve()
    .then(() => fn(dom))
    .finally(() => {
      closeOrgWelcomeCard();
      _resetOrgFirstExperienceForTests();
      g.document = prevDoc;
      g.window = prevWin;
      g.localStorage = prevLs;
      dom.window.close();
    });
}

test('defaultView honours workspace default until user chooses, and locks when locked', () => withDom(() => {
  assert.equal(currentDefaultView(), 'tools');

  // Workspace default: 'projects' applies until user chooses otherwise
  setOrgFirstExperience({ defaultView: { mode: 'default', value: 'projects' } });
  assert.equal(currentDefaultView(), 'projects');
  assert.equal(isDefaultViewLockedByOrg(), false);

  // User explicitly picks 'tools', overriding the workspace default of 'projects'
  setDefaultView('tools');
  assert.equal(localStorage.getItem(DEFAULT_VIEW_KEY), 'tools');
  assert.equal(currentDefaultView(), 'tools');

  // Workspace lock overrides stored personal preference and blocks writes
  setOrgFirstExperience({ defaultView: { mode: 'locked', value: 'assets' } });
  assert.equal(isDefaultViewLockedByOrg(), true);
  assert.equal(currentDefaultView(), 'assets');
  setDefaultView('utilities');
  assert.equal(localStorage.getItem(DEFAULT_VIEW_KEY), 'tools');
}));

test('theme and featured shelves expose validated workspace choices', () => withDom(() => {
  setOrgFirstExperience({
    theme: { mode: 'locked', value: 'brand' },
    featuredTools: { mode: 'custom', items: ['qr', 'design'] },
    featuredUtilities: { mode: 'none' },
  });
  assert.deepEqual(orgThemePolicy(), { mode: 'locked', value: 'brand' });
  assert.equal(isThemeLockedByOrg(), true);
  assert.deepEqual(orgFeaturedTools(), { mode: 'custom', items: ['qr', 'design'] });
  assert.deepEqual(orgFeaturedUtilities(), { mode: 'none' });
}));

test('showOrgWelcomeCard renders plain text, safe CTA, and records dismissal on close', () => withDom(async (dom) => {
  setOrgFirstExperience({
    welcome: {
      mode: 'custom',
      title: 'Welcome to SUSE Studio',
      body: 'Everything here follows the brand system.',
      ctaLabel: 'Getting started',
      ctaHref: '#/docs/getting-started',
    },
  });
  const notice = orgWelcomeNotice();
  const root = dom.window.document.querySelector<HTMLElement>('.gallery')!;
  const closed = showOrgWelcomeCard(root, notice);
  assert.equal(orgWelcomeCardOpen(), true);
  assert.equal(root.querySelector('.welcome-hero-title')?.textContent, 'Welcome to SUSE Studio');
  assert.equal(root.querySelector<HTMLAnchorElement>('.welcome-hero-actions a')?.getAttribute('href'), '#/docs/getting-started');
  assert.equal(isOrgWelcomeDismissed(), false);

  root.querySelector<HTMLButtonElement>('.welcome-hero-close')!.click();
  await closed;
  assert.equal(orgWelcomeCardOpen(), false);
  assert.equal(isOrgWelcomeDismissed(), true);

  // Publishing a new notice with a new title surfaces the updated notice once
  setOrgFirstExperience({
    welcome: {
      mode: 'custom',
      title: 'Autumn Campaign Kit Ready',
    },
  });
  assert.equal(isOrgWelcomeDismissed(), false);
}));

test('openingTheme and theme controls honour workspace default and lock', () => withDom((dom) => {
  localStorage.setItem('theme', 'light');
  setOrgFirstExperience({ theme: { mode: 'default', value: 'dark' } });
  // Without an explicit user theme flag, workspace default wins over stale localStorage mirror
  assert.equal(openingTheme(), 'dark');

  // Once the user explicitly chooses a theme, their choice overrides workspace default
  localStorage.setItem(USER_THEME_SET_KEY, '1');
  assert.equal(openingTheme(), 'light');

  // Workspace lock overrides user choice, stamps html[data-org-theme-locked], and hides theme controls
  const btn = createThemeToggle({ profile: { async get() { return {}; } } });
  assert.equal(btn.hidden, false);
  setOrgFirstExperience({ theme: { mode: 'locked', value: 'brand' } });
  assert.equal(openingTheme(), 'brand');
  assert.equal(dom.window.document.documentElement.hasAttribute('data-org-theme-locked'), true);
  assert.equal(btn.hidden, true);
  assert.equal(themeSegmentHtml(), '');
}));

test('a fresh mobile app uses the device scheme until a personal theme is saved', () => withDom(dom => {
  const marker = dom.window.document.createElement('meta');
  marker.name = 'lolly-device-appearance';
  dom.window.document.head.prepend(marker);
  const original = Object.getOwnPropertyDescriptor(globalThis, 'matchMedia');
  try {
    for (const dark of [false, true]) {
      Object.defineProperty(globalThis, 'matchMedia', { configurable: true, value: () => ({ matches: dark }) });
      localStorage.setItem('brand-mode', dark ? 'light' : 'dark');
      assert.equal(openingTheme(), dark ? 'dark' : 'light');
      assert.equal(localStorage.getItem('theme'), null);
    }
    localStorage.setItem('theme', 'brand');
    assert.equal(openingTheme(), 'brand');
  } finally {
    if (original) Object.defineProperty(globalThis, 'matchMedia', original);
    else Reflect.deleteProperty(globalThis, 'matchMedia');
  }
}));

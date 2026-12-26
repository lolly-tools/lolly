// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import test from 'node:test';
import { browserLanguage } from '../../../../engine/src/lang.ts';

test('match the first available browser preference and keep Chinese script distinctions', () => {
  assert.equal(browserLanguage(['fi-FI', 'fr-CA', 'en-AU']), 'fr');
  assert.equal(browserLanguage(['zh-TW']), 'zh-hant');
  assert.equal(browserLanguage(['zh-Hant-HK-u-nu-hanidec']), 'zh-hant');
  assert.equal(browserLanguage(['zh-Hans-SG']), 'zh');
  assert.equal(browserLanguage(['fil-PH']), 'tl');
  assert.equal(browserLanguage(['nb-NO']), 'no');
  assert.equal(browserLanguage(['ar-MA']), 'ar');
  assert.equal(browserLanguage(['en-GB', 'ja']), 'en');
});

test('ignore unsupported languages and country shortcuts, and respect the installed locales', () => {
  assert.equal(browserLanguage(['br-FR', 'my-MM', 'kr', 'de-AT']), 'de');
  assert.equal(browserLanguage(['es-ES', 'fr-FR'], ['en', 'fr']), 'fr');
  assert.equal(browserLanguage(['ja-JP'], ['en']), null);
  assert.equal(browserLanguage([]), null);
});

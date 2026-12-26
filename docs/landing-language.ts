// SPDX-License-Identifier: MPL-2.0
import { isLang, normalizeLang } from '../engine/src/lang.ts';
import { browserLanguage } from '../shells/web/src/lib/browser-language.ts';

// Only the unprefixed landing page loads this script. Keep explicit locale
// links and articles stable, including when a build ships fewer languages.
const available = (document.currentScript?.getAttribute('data-locales') ?? '').split(',').filter(isLang);
const url = new URL(location.href);
let saved = null;
try { saved = normalizeLang(localStorage.getItem('lang')); } catch { /* Private browsing */ }
const lang = normalizeLang(url.searchParams.get('lang')) ?? saved ??
  browserLanguage(navigator.languages?.length ? navigator.languages : [navigator.language], available);
if (lang && lang !== 'en' && available.includes(lang)) {
  url.pathname = '/info/' + lang + '/';
  location.replace(url.href);
}

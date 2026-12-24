#!/usr/bin/env -S node
// SPDX-License-Identifier: MPL-2.0
/**
 * Audit non-English docs locales for untranslated <title> and <h1> fallbacks.
 *
 * Works in two modes:
 *   1. Source mode (always available): checks docs/manifest.json, docs/i18n/<lang>/site.json,
 *      and docs/i18n/<lang>/<slug>.md against English sources.
 *   2. Built mode (when shells/web/public/info/<lang>/ exists): also checks the actual
 *      <title> and <h1> tags inside generated HTML files.
 *
 * Usage:
 *   node scripts/audit-docs-locale-titles.ts
 *   node scripts/audit-docs-locale-titles.ts --json
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST = JSON.parse(readFileSync(resolve(ROOT, 'docs/manifest.json'), 'utf8')) as {
  pages: Array<{ slug: string; title: string; src: string; path: string; isLanding?: boolean }>;
};
const BUILT_DIR = resolve(ROOT, 'shells/web/public/info');
const I18N_DIR = resolve(ROOT, 'docs/i18n');
const JSON_MODE = process.argv.includes('--json');

function firstMarkdownH1(md: string): string {
  const m = /^#\s+(.+)$/m.exec(md);
  return m ? m[1]!.replace(/<!--.*?-->/g, '').trim() : '';
}

function htmlTagText(html: string, tag: 'title' | 'h1'): string {
  const m = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'i').exec(html);
  if (!m) return '';
  return m[1]!
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export interface LocaleAuditRow {
  lang: string;
  totalPages: number;
  untranslatedTitles: number;
  missingBodySidecars: number;
  translatedBodyCount: number;
  untranslatedH1InTranslatedSidecars: number;
  untranslatedTitleExamples: string[];
  untranslatedH1Examples: string[];
  builtHtmlChecked: number;
  builtUntranslatedTitles: number;
  builtUntranslatedH1: number;
}

export function auditLocaleTitles(): { totalPages: number; locales: LocaleAuditRow[] } {
  const pages = MANIFEST.pages.filter((p) => !p.isLanding);
  const enH1 = new Map<string, string>();
  for (const p of pages) {
    const srcPath = resolve(ROOT, 'docs', p.src);
    if (existsSync(srcPath)) enH1.set(p.slug, firstMarkdownH1(readFileSync(srcPath, 'utf8')));
  }

  const langs = readdirSync(I18N_DIR)
    .filter((d) => statSync(join(I18N_DIR, d)).isDirectory())
    .sort();

  const locales: LocaleAuditRow[] = [];
  for (const lang of langs) {
    const sitePath = join(I18N_DIR, lang, 'site.json');
    const site = existsSync(sitePath)
      ? (JSON.parse(readFileSync(sitePath, 'utf8')) as Record<string, string>)
      : {};

    const untranslatedTitleExamples: string[] = [];
    const untranslatedH1Examples: string[] = [];
    let untranslatedTitles = 0;
    let missingBodySidecars = 0;
    let translatedBodyCount = 0;
    let untranslatedH1InTranslatedSidecars = 0;
    let builtHtmlChecked = 0;
    let builtUntranslatedTitles = 0;
    let builtUntranslatedH1 = 0;

    for (const p of pages) {
      const translatedTitle = site[p.title];
      if (!translatedTitle || translatedTitle === p.title) {
        untranslatedTitles++;
        if (untranslatedTitleExamples.length < 5) untranslatedTitleExamples.push(`${p.slug} (${p.title})`);
      }

      // Matches docs/build.ts resolvePageSrc: flat docs/i18n/<lang>/<slug>.md
      const sidecar = join(I18N_DIR, lang, `${p.slug}.md`);
      const enHeading = enH1.get(p.slug) ?? '';
      if (!existsSync(sidecar)) {
        missingBodySidecars++;
      } else {
        translatedBodyCount++;
        const loHeading = firstMarkdownH1(readFileSync(sidecar, 'utf8'));
        if (enHeading && loHeading === enHeading) {
          untranslatedH1InTranslatedSidecars++;
          if (untranslatedH1Examples.length < 5) untranslatedH1Examples.push(`${p.slug} ("${loHeading}")`);
        }
      }

      const enHtmlPath = join(BUILT_DIR, `${p.path}.html`);
      const loHtmlPath = join(BUILT_DIR, lang, `${p.path}.html`);
      if (existsSync(enHtmlPath) && existsSync(loHtmlPath)) {
        builtHtmlChecked++;
        const enHtml = readFileSync(enHtmlPath, 'utf8');
        const loHtml = readFileSync(loHtmlPath, 'utf8');
        const enTitle = htmlTagText(enHtml, 'title');
        const loTitle = htmlTagText(loHtml, 'title');
        const enH1Tag = htmlTagText(enHtml, 'h1');
        const loH1Tag = htmlTagText(loHtml, 'h1');
        if (enTitle && loTitle === enTitle) builtUntranslatedTitles++;
        if (enH1Tag && loH1Tag === enH1Tag) builtUntranslatedH1++;
      }
    }

    locales.push({
      lang,
      totalPages: pages.length,
      untranslatedTitles,
      missingBodySidecars,
      translatedBodyCount,
      untranslatedH1InTranslatedSidecars,
      untranslatedTitleExamples,
      untranslatedH1Examples,
      builtHtmlChecked,
      builtUntranslatedTitles,
      builtUntranslatedH1,
    });
  }

  return { totalPages: pages.length, locales };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = auditLocaleTitles();
  if (JSON_MODE) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`Locale <title> and <h1> audit (${report.totalPages} non-landing registered pages, ${report.locales.length} locales)\n`);
    console.log('lang      | untrans <title> | missing body | translated | untrans <h1> in translated | built html | built untrans title | built untrans h1');
    console.log('----------|-----------------|--------------|------------|----------------------------|------------|---------------------|-----------------');
    for (const r of report.locales) {
      console.log(
        `${r.lang.padEnd(9)} | ${String(r.untranslatedTitles).padStart(15)} | ${String(r.missingBodySidecars).padStart(12)} | ${String(r.translatedBodyCount).padStart(10)} | ${String(r.untranslatedH1InTranslatedSidecars).padStart(26)} | ${String(r.builtHtmlChecked).padStart(10)} | ${String(r.builtUntranslatedTitles).padStart(19)} | ${String(r.builtUntranslatedH1).padStart(16)}`,
      );
    }
    console.log('\nSample untranslated <h1> inside translated sidecars:');
    for (const r of report.locales.filter((x) => x.untranslatedH1Examples.length > 0)) {
      console.log(`  ${r.lang}: ${r.untranslatedH1Examples.join(', ')}`);
    }
  }
}

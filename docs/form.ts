// SPDX-License-Identifier: MPL-2.0
// Static first frame for /info and the in-app reader. The city, gallery and
// company directory work from the same markup in both hosts.
import { productionSection, campaignSection, type ProductionCopy } from './production-section.ts';
import type { LangMeta } from '../engine/src/lang.ts';
import { DOC_LOGOS } from './logos.ts';
export type FormCopy = typeof import('./site/form.json');
type Canonical = (slug: string) => string;

const icon = (d: string, w = 22) =>
  `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const arrow = icon('M4 12h16m-7-7 7 7-7 7', 20),
  up = icon('M5 19 19 5M6 5h13v13', 17);
const mark =
  '<svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">' +
  Array.from(
    { length: 12 },
    (_, i) => `<ellipse cx="50" cy="24" rx="7" ry="23" transform="rotate(${30 * i} 50 50)rotate(25 50 24)"/>`,
  ).join('') +
  '</svg>';
const bars = Array.from({ length: 60 }, (_, i) => {
  const h = 6 + (1.1 + Math.cos(i * 0.31)) * 9 + (1 + Math.sin(i * 1.6)) * 9;
  return `<i style="--b:${h.toFixed(2)}%;--d:-${(i * 0.057).toFixed(2)}s"></i>`;
}).join('');
const logo = (app: string) =>
  `<a href="${app}" class="brand" aria-label="Lolly"><img class="swirl" width="40" height="40" alt="" src="/info/form-media/logo-primary.svg"><img class="logotype" alt="Lolly" width="73" src="/info/form-media/logo-horizontal.svg"></a>`;
function hero(c: FormCopy, href: Canonical, app: string, p: ProductionCopy, picker: string) {
  return `
<header class="wrap">${logo(app)}<nav aria-label="${c.info}" data-nosnippet><a href="#work">Lolly Work</a>
<details class="guides"><summary>${c.guides} ${icon('m6 9 6 6 6-6', 14)}</summary><div>
<a href="${href('what-is-lolly')}">${c.what}</a>
<a href="${href('quickstart')}">${c.start}</a>
<a href="${href('examples')}">${c.examples}</a>
<a href="${href('collaborate')}">${c.project}</a>
<a href="${href('integrations')}">${c.integrations}</a>
<a href="${href('brand-studio')}">${c.brand}</a>
<a href="${href('mcp')}">MCP</a>
<a href="${href('ai-agents')}">${c.agents}</a>
<a href="${href('operators')}">${c.manage}</a>
<a href="${href('work-deployment')}">${c.deploy}</a>
<a href="${href('trust')}">${c.trustPrivacy}</a>
</div></details>${picker}</nav></header>
<section class="paper split wrap form-hero">
<div class="copy"><h1>${c.brandLine}<br><span>${c.mediaLine}</span></h1>
<p class="saves">${p.saves}</p>
<div class="actions">
<a href="${app}" class="primary open-lolly">${c.open.replace('{name}', 'Lolly')} ${arrow}</a>
<a href="${app}#/tool/design" class="primary try-design">${c.try.replace('{name}', c.design)} ${arrow}</a>
<a href="https://apps.apple.com/app/id6836763603" class="appstore"><img width="132" height="44" alt="${c.store}" src="/info/form-media/store.svg"></a>
</div>
<a class="ed-jump" href="#savings">${p.compare} ${arrow}</a></div>
<div class="proof">
<div class="mount"><div class="campaign" role="img" aria-label="Form festival poster, radio clip and ticket for Brisbane, 17 July 2027" lang="en" dir="ltr">
<div class="print"><div class="postertop"><span class="form-name">Form</span><b>27</b></div><div class="sculpt"><img src="/info/form-media/form-0.svg" alt="" fetchpriority="high"></div><div class="posterfoot"><span class="p-city">Brisbane</span><span class="p-date">17.07.27</span></div></div>
<div class="sound"><div class="soundhead">${mark}<span><bdi class="form-name">Form</bdi><br><span class="radio-label">Radio</span></span><div class="sig">01</div></div><div class="waves">${bars}</div><div class="playline"><b>▶</b><i></i><span>00:24</span></div></div>
<div class="pass"><div class="passmain"><div><b class="form-name">Form</b><span class="access-label">ALL ACCESS</span></div><div><strong dir="ltr" class="p-code">BNE</strong><span class="p-city">Brisbane</span><span class="p-day">17 JUL</span></div></div><div class="stub"><div></div></div></div>
</div></div>
<div class="cities segments enhanced" role="group" dir="ltr" aria-label="${c.language}"></div>
</div></section>`;
}

// The last field is the id of the example a tile opens, or empty for a tool with no example.
const tunes = [
  ['map', 'street-map', 'City guide', 'N° 01', '#ff8b81', '#630e2b', 'brisbane-map'],
  ['signage', 'wayfinding-signage', 'Studio B', 'Level 03', '#ffaf5e', '#652501', 'studio-door-sign'],
  ['agenda', 'agenda', 'Lineup', 'Doors 16.00', '#fbd453', '#573000', 'lineup-screen'],
  ['chart', 'chart', 'In numbers', 'Attendance', '#e0f05c', '#324707', 'attendance-bars'],
  ['gradient', 'gradient', 'Dawn', 'Light study', '#a8f986', '#034c2b', 'dawn-gradient'],
  ['design', 'design', 'Form', 'Festival of sound', '#5ee898', '#053932', 'festival-poster'],
  ['audiogram', 'audiogram', 'Listen', 'Radio 01', '#50e2d2', '#023e4b', 'radio-clip'],
  ['diagrams', 'diagram-builder', 'Signal', 'Sound system', '#82d6ff', '#063785', 'signal-path'],
  ['deck', 'deck-studio', 'Impact', 'Year in review', '#8cb6ff', '#182a80', 'year-in-review-deck'],
  ['studio', '3d-studio', 'Orbit', 'Sculpture', '#b69aff', '#341668', ''],
  ['filter', 'filter', 'Echo', 'Print series', '#dc95fd', '#541c60', 'halftone-photo'],
  ['motion', 'design', 'Encore', 'Live titles', '#ff91c5', '#61073d', ''],
] as const;

function gallery(c: FormCopy, app: string, href: Canonical, filled: (id: string) => string | null) {
  const cards = tunes
    .map(([name, route, title, tag, paper, ink, example], i) => {
      const file =
        i === 0
          ? '/info/shots/ov2-street-map-poster.svg'
          : '/info/form-media/' + (i === 11 ? 'design-motion' : route) + '.svg';
      const art =
        route === 'agenda'
          ? '<div class="running-order">' +
            ['Alba', 'Drift', 'Phase', 'Onda']
              .map((a, j) => `<div>${a}<small>${17 + j}.00</small></div>`)
              .join('') +
            '</div>'
          : `<img src="${file}" alt="" loading="lazy">`;
      const open = filled(example)?.replace(/^\//, app) ?? `${app}#/tool/${route}`;
      return `<a href="${encodeHtml(open)}" class="tile" aria-label="${c.open.replace('{name}', c[name])}" style="--bg:${paper};--fg:${ink}">
 <div class="cardTop" lang="en" dir="ltr"><span>${mark}<bdi class="form-name">Form</bdi></span><small>27</small></div>
 <div class="figure">${art}</div>
 <div class="cardFoot" lang="en" dir="ltr"><span>${title}</span><small>${tag}</small></div></a>`;
    })
    .join('');
  return `<section class="rain"><div class="wrap lead"><h2>${c.potential}</h2><a class="ed-jump" href="${href('examples')}">${c.examples} ${arrow}</a></div>
 <div role="region" tabindex="0" aria-label="${c.examples}" class="rail"><div class="tiles">${cards}</div></div>
 <div class="fan-nav enhanced"><button aria-label="${c.previous}">${arrow}</button><a class="take" href="${app}#/tool/design"><span aria-live="polite">${c.open.replace('{name}', c.design)}</span>${up}</a><button aria-label="${c.next}">${arrow}</button></div></section>`;
}
const studio = (c: FormCopy) => `<section class="studio"><div class="split wrap"><div class="copy"><h2>${c.anywhere}</h2><p>${c.join}</p></div>
<div class="screens"><div class="pair">
<a class="desktop" href="/info/form-media/lab1376.svg"><img loading="lazy" alt="${c.desktop} · ${c.lab}" src="/info/form-media/lab1376.svg"></a>
<a class="phone" href="/info/form-media/lab410.svg"><img loading="lazy" alt="${c.phone} · ${c.lab}" src="/info/form-media/lab410.svg"></a></div>
<div class="modes segments enhanced" role="group" aria-label="${c.screens}"><button aria-pressed="true">${c.lab}</button><button aria-pressed="false">${c.music}</button></div></div></div></section>`;

const types: Record<string, string> = {
  Design: 'Design',
  'Design apps': 'Design',
  'Files and libraries': 'Libraries',
  'Storage and brand libraries': 'Libraries',
  'Publishing and teaching': 'Publishing',
  Publishing: 'Publishing',
  'Agents and models': 'Automation',
  'Agents and automation': 'Automation',
  Data: 'Automation',
  'Running Lolly': 'Platform',
};
const encodeHtml = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
// Use the guide's actual destinations. A provider with no licensed mark
// is still reachable through the heading's link to the full directory.
function directory(source: string, canonical: Canonical, c: FormCopy) {
  const categories: Record<string, string> = {
    All: c.all, Design: c.design, Libraries: c.libraries,
    Publishing: c.publishing, Automation: c.automation, Platform: c.platform,
  };
  const groups = new Map<string, string[]>(Array.from(new Set(Object.values(types)), (k) => [k, []]));
  let heading = '';
  for (const line of source.split('\n')) {
    if (line.startsWith('### ')) heading = line.slice(4);
    const row = /^\| <!--l:([a-z0-9-]+)-->\[([^\]]+)\]\(([^)]+)\)/.exec(line);
    if (!row) continue;
    const [, key, name, href] = row;
    if (!key || !name || !href) throw Error('Invalid integration row');
    const group =
      heading === 'Screens and sign-in'
        ? key === 'airplay' || key === 'googlecast'
          ? 'Publishing'
          : 'Platform'
        : types[heading];
    const links = group && groups.get(group);
    if (!links || !DOC_LOGOS[key] || !/^\/info\/|^https:\/\//.test(href)) throw Error('Check integration ' + key);
    const url = href.replace(/^\/info\/([\w-]+)\.html/, (_, slug: string) => canonical(slug));
    links.push(
      `<li data-group="${group}"><a href="${encodeHtml(url)}" aria-label="${encodeHtml(name)}">${DOC_LOGOS[key]}<span class="caption">${encodeHtml(name)} ↗</span></a></li>`,
    );
  }
  return `<section id="integrations" class="connections wrap" aria-label="${c.works}"><h2><a href="${canonical('integrations')}">${c.works} ${up}</a></h2>
 <div class="filters enhanced" role="group" aria-label="${c.integrations}">${['All', ...groups.keys()].map((x) => `<button data-group="${x}" aria-pressed="${x === 'All'}">${categories[x]}</button>`).join('')}</div>
 <a class="skip-wall" href="#work">${c.skip}</a><ul class="constellation" aria-label="${c.integrations}">${[...groups.values()].flat().join('')}</ul><span data-tap="${c.tap}" role="status" class="sr"></span></section>`;
}
const close = (c: FormCopy, href: Canonical, app: string, production: ProductionCopy) => `<section class="constraint wrap"><h2>${c.question}</h2></section>
<section id="work" tabindex="-1"><div class="team"><div class="workbody">
<h2>Lolly Work</h2><p>${c.workPitch}</p>
<div class="links"><a href="${href('work-status')}#try-the-demo">${c.try.replace('{name}', 'Lolly Work')} ${arrow}</a><a href="${href('work-deployment')}">${c.deployment} ${arrow}</a></div></div>
<a class="approvals" href="/info/form-media/console.svg"><img loading="lazy" alt="${c.overview} · Lolly Work" src="/info/form-media/console.svg"></a></div>
${campaignSection(production, href)}</section>
<div class="form-footer wrap" data-nosnippet>${logo(app)}<div><a href="${href('about')}">${c.about}</a><a href="/brand/">${c.brand}</a><a href="${href('tenets')}">${c.tenets}</a><a href="${href('trust')}">${c.trust}</a><a href="${href('install')}">${c.download}</a><a href="https://github.com/lolly-tools/lolly">${c.source} ${up}</a></div>
<p class="contact">${c.contact.replace(/\s+[-\u2013\u2014]$/, '')} <a href="mailto:fitzy@suse.com">fitzy@suse.com</a></p></div>
<dialog class="lens" aria-label="${c.screens}"><div class="lensmenu"><button class="big-screen">${c.desktop}</button><button class="little-screen">${c.phone}</button><button class="close" aria-label="${c.close}">${icon('M5 5l14 14M19 5 5 19')}</button></div><div class="zoom"><img alt=""></div></dialog>`;

export function formLanding(integrations: string, canonical: Canonical, locale: LangMeta, app: string, copy: FormCopy, production: ProductionCopy, picker = '', filled: (id: string) => string | null = () => null): string {
  const p = Object.fromEntries(Object.entries(production).map(([k,v])=>[k,encodeHtml(v)])) as ProductionCopy;
  const c = Object.fromEntries(Object.entries(copy).map(([k, v]) => [k, encodeHtml(v)])) as FormCopy;
  return `<div class="form-page" lang="${locale.htmlLang}" dir="${locale.dir ?? 'ltr'}">${hero(c, canonical, app, p, picker)}${productionSection(p, canonical,locale.htmlLang)}${gallery({...c,potential:p.potential}, app, canonical, filled)}${studio(c)}${directory(integrations, canonical, c)}${close(c, canonical, app, p)}</div>`;
}

/** An article keeps its published heading and its print link in both readers.
 * Each link offers a different way to start. */
export function guideOpening(start: boolean, heading: string, lead: string, href: Canonical, app: string, copy: FormCopy): string {
  const pieces = start ? ['gradient', 'design', 'chart'] : ['chart', 'form-0', 'audiogram'];
  const samples = pieces.map((art, i) =>
    `<div class="guide-print"><div>${mark}<span>${start && i === 1 ? 'Aa' : 'Form'}</span></div><img alt="" width="400" height="400" src="/info/form-media/${art}.svg"></div>`,
  ).join('');
  return `<div class="docs-masthead guide-band">
  <div class="guide-opening">
    <div class="guide-copy">${heading}${lead}
      <div class="guide-links">
        <a href="${start ? app : href('quickstart')}">${encodeHtml(start ? copy.open.replace('{name}', 'Lolly') : copy.start)} ${arrow}</a>
        <a href="${href('collaborate')}">${encodeHtml(copy.project)} ${arrow}</a>
      </div>
    </div>
    <div class="guide-samples${start ? ' guide-swatches' : ''}" dir="ltr" aria-hidden="true">${samples}</div>
  </div>
</div>`;
}

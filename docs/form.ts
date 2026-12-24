// SPDX-License-Identifier: MPL-2.0
// Static first frame for /info and the in-app reader. The city, gallery and
// company directory work from the same markup in both hosts.
import { productionSection, campaignSection } from './production-section.ts';
import { DOC_LOGOS } from './logos.ts';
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
const logo =
  '<a href="/" class="brand"><img class="swirl" width="40" height="40" alt="" src="/info/form-media/logo-primary.svg"><img class="logotype" alt="Lolly" width="73" src="/info/form-media/logo-horizontal.svg"></a>';
const hero = `
<header class="wrap">${logo}<nav aria-label="Info"><a href="#work">Lolly Work</a>
<details class="guides"><summary>Guides ${icon('m6 9 6 6 6-6', 14)}</summary><div>
<a href="/info/start/quickstart.html">Get started</a>
<a href="/info/create/collaborate.html">Join a project</a>
<a href="/info/create/integrations.html">Integrations</a>
<a href="#savings">Production calculator</a>
<a href="#on-demand">On-demand campaigns</a>
<a href="/info/create/brand-studio.html">Brand leads</a>
<a href="/info/build/mcp.html">Connect an agent</a>
<a href="/info/build/mcp.html#install-lolly-in-chatgpt">Use ChatGPT</a>
<a href="/info/manage/run-a-partner-programme.html">Partner programmes</a>
<a href="/info/build/ai-agents.html">AI agents</a>
<a href="/info/manage/organisation-management.html">Manage a team</a>
<a href="/info/operate/work-deployment-options.html">Deploy Work</a>
<a href="/info/trust/trust.html">Trust &amp; privacy</a>
</div></details></nav></header>
<section class="paper split wrap form-hero">
<div class="copy"><h1>One brand.<br><span>Every medium.</span></h1>
<p class="saves">Set the type, colours and layout once. Make the next version <strong>without another AI call.</strong></p>
<div class="actions">
<a href="/" class="primary open-lolly">Open Lolly ${arrow}</a>
<a href="/#/tool/design" class="primary try-design">Try Design ${arrow}</a>
<a href="https://apps.apple.com/app/id6836763603" class="appstore"><img width="132" height="44" alt="Download on the App Store" src="/info/form-media/store.svg"></a>
</div>
<a class="ed-jump" href="#savings">Calculate time and token savings ${arrow}</a></div>
<div class="proof">
<div class="mount"><div class="campaign" role="img" aria-label="Form festival poster, radio clip and ticket for Brisbane, 17 July 2027" lang="en">
<div class="print"><div class="postertop"><span class="form-name">Form</span><b>27</b></div><div class="sculpt"><img src="/info/form-media/form-0.svg" alt="" fetchpriority="high"></div><div class="posterfoot"><span class="p-city">Brisbane</span><span class="p-date">17.07.27</span></div></div>
<div class="sound"><div class="soundhead">${mark}<span><bdi class="form-name">Form</bdi><br><span class="radio-label">Radio</span></span><div class="sig">01</div></div><div class="waves">${bars}</div><div class="playline"><b>▶</b><i></i><span>00:24</span></div></div>
<div class="pass"><div class="passmain"><div><b class="form-name">Form</b><span class="access-label">ALL ACCESS</span></div><div><strong dir="ltr" class="p-code">BNE</strong><span class="p-city">Brisbane</span><span class="p-day">17 JUL</span></div></div><div class="stub"><div></div></div></div>
</div></div>
<div class="cities segments enhanced" role="group" aria-label="Campaign language"></div>
</div></section>`;

const tunes = [
  ['Street map', 'street-map', 'City guide', 'N° 01', '#ff8b81', '#630e2b'],
  ['Signage', 'wayfinding-signage', 'Studio B', 'Level 03', '#ffaf5e', '#652501'],
  ['Agenda', 'agenda', 'Lineup', 'Doors 16.00', '#fbd453', '#573000'],
  ['Chart', 'chart', 'In numbers', 'Attendance', '#e0f05c', '#324707'],
  ['Gradient', 'gradient', 'Dawn', 'Light study', '#a8f986', '#034c2b'],
  ['Design', 'design', 'Form', 'Festival of sound', '#5ee898', '#053932'],
  ['Audiogram', 'audiogram', 'Listen', 'Radio 01', '#50e2d2', '#023e4b'],
  ['Diagrams', 'diagram-builder', 'Signal', 'Sound system', '#82d6ff', '#063785'],
  ['Deck', 'deck-studio', 'Impact', 'Year in review', '#8cb6ff', '#182a80'],
  ['3D Studio', '3d-studio', 'Orbit', 'Sculpture', '#b69aff', '#341668'],
  ['Filter', 'filter', 'Echo', 'Print series', '#dc95fd', '#541c60'],
  ['Motion', 'design', 'Encore', 'Live titles', '#ff91c5', '#61073d'],
] as const;

function gallery() {
  const cards = tunes
    .map(([name, route, title, tag, paper, ink], i) => {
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
      return `<a href="/#/tool/${route}" class="tile" aria-label="Open ${name}" style="--bg:${paper};--fg:${ink}">
 <div class="cardTop"><span>${mark}<bdi class="form-name">Form</bdi></span><small>27</small></div>
 <div class="figure">${art}</div>
 <div class="cardFoot"><span>${title}</span><small>${tag}</small></div></a>`;
    })
    .join('');
  return `<section class="rain"><div class="wrap lead"><h2>One festival. Twelve ways to tell it.</h2></div>
 <div role="region" tabindex="0" aria-label="Form campaign examples. Use the left and right arrows to browse." class="rail"><div class="tiles">${cards}</div></div>
 <div class="fan-nav enhanced"><button aria-label="Previous example">${arrow}</button><a class="take" href="/#/tool/design"><span aria-live="polite">Open Design</span>${up}</a><button aria-label="Next example">${arrow}</button></div></section>`;
}
const studio = `<section class="studio"><div class="split wrap"><div class="copy"><h2>Start anywhere.</h2><p>Join a project or start your own.</p></div>
<div class="screens"><div class="pair">
<a class="desktop" href="/info/form-media/lab1376.svg"><img loading="lazy" alt="Desktop view of Colour Lab" src="/info/form-media/lab1376.svg"></a>
<a class="phone" href="/info/form-media/lab410.svg"><img loading="lazy" alt="Phone view of Colour Lab" src="/info/form-media/lab410.svg"></a></div>
<div class="modes segments enhanced" role="group" aria-label="App screenshots"><button aria-pressed="true">Colour Lab</button><button aria-pressed="false">Music</button></div></div></div></section>`;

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
function directory(source: string, canonical: (slug: string) => string) {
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
  return `<section id="integrations" class="connections wrap" aria-label="Works with"><h2><a href="/info/create/integrations.html">Works with ${up}</a></h2>
 <div class="filters enhanced" role="group" aria-label="Filter integrations">${['All', ...groups.keys()].map((x) => `<button aria-pressed="${x === 'All'}">${x}</button>`).join('')}</div>
 <a class="skip-wall" href="#work">Skip integrations</a><ul class="constellation" aria-label="Integrations">${[...groups.values()].flat().join('')}</ul><span role="status" class="sr"></span></section>`;
}
const close = `<section class="constraint wrap"><h2>What must stay so everything else can change?</h2></section>
<section id="work" tabindex="-1"><div class="team"><div class="workbody">
<h2>Lolly Work</h2><p>Set brand rules. Share templates.<br>Host on your own infrastructure.</p>
<div class="links"><a href="https://lolly.work">Try Lolly Work ${up}</a><a href="/info/operate/work-deployment-options.html">Deployment ${arrow}</a></div></div>
<a class="approvals" href="/info/form-media/console.svg"><img loading="lazy" alt="Lolly Work overview with sidebar, quick actions and team activity" src="/info/form-media/console.svg"></a></div></section>
<div class="form-footer wrap">${logo}<div><a href="/info/start/about.html">About</a><a href="/brand/">Brand</a><a href="/info/trust/tenets.html">Tenets</a><a href="/info/trust/trust.html">Trust</a><a href="/info/start/install.html">Downloads</a><a href="https://github.com/lolly-tools/lolly">Open source ${up}</a></div>
<p class="contact">Questions? Contact Andy Fitzsimon <a href="mailto:fitzy@suse.com">fitzy@suse.com</a></p></div>
<dialog class="lens" aria-label="Inspect Lolly screenshots"><div class="lensmenu"><button class="big-screen">Desktop</button><button class="little-screen">Phone</button><button class="close" aria-label="Close screenshot">${icon('M5 5l14 14M19 5 5 19')}</button></div><div class="zoom"><img alt=""></div></dialog>`;
export function formLanding(integrations: string, canonical: (slug: string) => string): string {
  return `<div class="form-page" lang="en">${hero}${productionSection}${gallery()}${campaignSection}${studio}${directory(integrations, canonical)}${close}</div>`;
}

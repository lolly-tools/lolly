// SPDX-License-Identifier: MPL-2.0
import { fields, rows, formats } from '../shells/web/src/lib/production-estimate.ts';

function number(name: string, label: string, value: number, min = 0, id = '') {
  const whole = ['people', 'stories', 'languages', 'pages', 'sizes', 'duration'].includes(name);
  const max = name.startsWith('pass') ? 100 : whole ? 10000 : 10000000;
  return `<input ${id ? `id="${id}"` : ''} type="number" inputmode="${whole ? 'numeric' : 'decimal'}" name="${name}" aria-label="${label}" value="${value}" min="${min}" max="${max}" step="${whole ? 1 : 'any'}" required>`;
}
const icon = (path: string) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
const solo = icon('M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4.5 21a7.5 7.5 0 1 1 15 0');
const team = icon(
  'M13 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M2 20a7.5 7.5 0 1 1 15 0M16 5a3.5 3.5 0 0 1 0 6.5M18 14q4 1 4 6',
);
const work = icon('M3 21h18M5 21V4h10v17M15 10h4v11M9 8h2M9 12h2M9 16h2');
const tune = icon('M3 7h5m4 0h9M3 17h10m4 0h4M8 4v6h4V4zM13 14v6h4v-6z');
const reset = icon('M4 5v5h5M4 10a8 8 0 1 1 1 7');
const save = icon('M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5');
const clock = icon('M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2');
const check = icon('M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6');

function scrub(name: string, label: string, value: number, min: number, max: number) {
  return `<div class="ed-scrub" data-scrub="${name}" ${name === 'people' ? 'hidden' : ''}>
    <div class="ed-line"><label for="ed-${name}">${label}</label>
    <div class="ed-steps"><button type="button" aria-label="− ${label}" data-step="-1">−</button>
    ${number(name, label, value, min, 'ed-' + name)}
    <button type="button" aria-label="+ ${label}" data-step="1">+</button></div></div>
    <input type="range" aria-label="${label}" value="${value}" min="${min}" max="${max}" step="1">
  </div>`;
}
const choose = (key: string, options: string[]) =>
  options
    .map(
      (label, i) =>
        `<label><input type="radio" name="${key}" value="${i}" ${i === 0 ? 'checked' : ''}><span>${label}</span></label>`,
    )
    .join('');
const pair = (key: string, label: string) =>
  `<tr><th scope="row">${label}</th><td data-result="a-${key}"></td><td data-result="b-${key}"></td></tr>`;

// Rotated petals echo the Form pass. A radial mask reveals the share saved.
const rosette = `<svg viewBox="-51 -51 102 102" aria-hidden="true" fill="none" stroke="currentColor" stroke-width=".85">${Array.from(
  { length: 60 },
  (_, i) => `<ellipse rx="6.5" ry="16" cy="-35" transform="rotate(${i * 6}) rotate(34 0 -35)"/>`,
).join('')}</svg>`;

export type ProductionCopy = typeof import('./site/production.json');
type Route = (slug: string) => string;
export function productionSection(c: ProductionCopy, href: Route, lang: string) {
  const english = lang === 'en';
  const f: Record<keyof typeof fields, string> = {
    people: c.people,
    stories: c.cases,
    languages: c.languages,
    duration: c.duration,
    pages: c.pages + ' / PDF',
    sizes: c.sizes,
    setup: c.setup + ' (h)',
    admin: c.admin + ' (h / ' + c.month + ')',
    inputPrice: c.input + ' (USD / 1M)',
    outputPrice: c.output + ' (USD / 1M)',
    rate: c.rate + ' (USD)',
    hosting: c.hosting + ' (USD / ' + c.month + ')',
  };
  const field = (name: keyof typeof fields) =>
    `<label>${f[name]}${number(name, f[name], fields[name][1], fields[name][2])}</label>`;
  const labels: Record<keyof typeof rows, string> = {
    input: c.input + ' / ' + c.call,
    output: c.output + ' / ' + c.call,
    calls: c.call + ' / ' + c.draft,
    retries: c.retry + ' / ' + c.draft,
    context: c.extra + ' · ' + c.input + ' / ' + c.month,
    minutes: c.production + ' (min / ' + c.file + ')',
    pageMinutes: english ? 'Extra min / PDF page' : c.extra + ' (min / PDF · ' + c.pages + ')',
    review: c.review + ' (min / ' + c.file + ')',
    pass: c.accepted + ' (%)',
    fees: c.other + ' (USD / ' + c.month + ')',
    translation: c.translation,
    voice: c.voice,
    edit: c.edit + ' + ' + c.sync,
    videoReview: c.review,
  };
  const formatNames = { pdf: 'PDF', social: c.social, deck: c.deck, banner: c.banner };
  const guide = href('collaborating-with-agents');
  return `<div class="edition"><div class="wrap">
<details class="ed-fold" id="savings">
${foldTitle('edition-title', c.title, rosette)}
<div class="ed-calculator">
<form class="ed-form" hidden autocomplete="off" data-locale="${lang}" data-words="${JSON.stringify(c).replaceAll('"', '&quot;')}" data-nosnippet>
<div class="ed-controls" data-nosnippet>
<div class="ed-switch ed-kind" role="radiogroup" aria-label="${c.title}">${choose('kind', [c.cases, c.videos])}</div>
<div class="ed-switch" role="radiogroup" aria-label="${c.people}">${choose('audience', [solo + c.solo, team + c.team, work + 'Lolly Work'])}</div>
<div class="ed-switch ed-work" role="radiogroup" aria-label="Lolly Work" hidden>${choose('instance', [c.existing, c.fresh])}</div>
${scrub('people', c.people, 1, 1, 50)}
${scrub('stories', c.cases + ' / ' + c.month, 10, 1, 50)}
${scrub('languages', c.languages, 8, 1, 30)}
<div data-kind="video" hidden>
${scrub('duration', c.duration, 5, 1, 30)}
${scrub('videoRate', c.rate + ' (USD)', 60, 0, 200)}
<div class="ed-film">
<div class="ed-still" aria-hidden="true"><i>▶</i></div>
<div><b>${c.reuse}</b> ${c.image} · ${c.music}<br><b>${c.change}</b> ${c.text} · ${c.voice}</div>
</div></div>
<div data-kind="story">
<div class="ed-line ed-mix"><span>${c.outputs}</span><b data-result="outputs"></b></div>
<div class="ed-formats" role="group" aria-label="${c.outputs}">
${formats
  .map(
    ([key, , , description]) => `<label title="${english ? description : formatNames[key]}">
<input type="checkbox" name="${key}" checked aria-label="${english ? description : formatNames[key]}">
<span class="ed-art ed-${key}" aria-hidden="true"><i></i><i></i><i></i></span>
<span>${formatNames[key]}${key === 'pdf' || key === 'social' ? `<span data-result="${key}"></span>` : ''}</span></label>`,
  )
  .join('')}</div></div>
<div class="ed-options">
<button type="button" aria-expanded="false" aria-controls="ed-settings">${tune} ${c.adjust}</button>
<button type="reset">${reset} ${c.reset}</button>
</div></div>
<div class="ed-sheet" data-nosnippet>
<div class="ed-print">
<div class="ed-line"><span class="ed-kicker">${c.monthly}</span>
<button type="button" data-report aria-label="${c.download}" title="${c.download}">${save}</button></div>
<div class="ed-equation" role="status"><span data-result="factors"></span> <b data-result="volume"></b><small data-result="detail"></small></div>
<div class="ed-numeral" role="status">
<div><strong class="ed-big" data-result="delta" dir="ltr"></strong><span data-result="label"></span></div>
<div class="ed-dial">${rosette}<b data-result="ratio" dir="ltr"></b></div></div>
<div class="ed-bars">${[0, 1].map((i) => `<div><div class="ed-line"><span data-caption="${i}"></span><b data-result="total${i}"></b></div><div class="ed-track"><div></div></div></div>`).join('')}</div>
<p data-result="scope"></p></div>
<div class="ed-stub">
<div>${clock}<b data-result="effort"></b><span data-result="effortLabel"></span></div>
<div>${tune}<b data-result="setup"></b><span>${c.setup}</span></div>
<div>${check}<b data-result="quality"></b><span>${c.accepted}</span></div></div>
<p class="ed-money" data-result="money" hidden></p></div>
<div id="ed-settings" hidden data-nosnippet>
<div class="ed-tweak"><h3>${c.tokens} · ${c.review}</h3>
<table><thead><tr><th scope="col">${c.production}</th><th scope="col">${c.today}</th><th scope="col">Lolly</th></tr></thead>
<tbody><tr data-kind="story"><th scope="row">${c.draft} /</th>${['A', 'B'].map((id, i) => `<td><select name="unit${id}" aria-label="${i ? 'Lolly' : c.today} · ${c.draft}"><option value="file">${c.file}</option><option value="localized" ${i ? 'selected' : ''}>${c.story}</option></select></td>`).join('')}</tr>
${Object.entries(rows)
  .map(([key, [, a, b]]) => {
    const group = ['translation', 'voice', 'edit', 'videoReview'].includes(key)
      ? 'video'
      : ['minutes', 'pageMinutes', 'review'].includes(key)
        ? 'story'
        : '';
    const label = labels[key as keyof typeof rows];
    return (
      (key === 'translation'
        ? `<tr data-kind="video" hidden><th colspan="3">${c.time} (min) / 1 min ${c.videos}</th></tr>`
        : '') +
      `<tr ${group ? `data-kind="${group}"` : ''}><th scope="row">${label}</th><td>${number(key + 'A', c.today + ' · ' + label, a)}</td><td>${number(key + 'B', 'Lolly · ' + label, b)}</td></tr>`
    );
  })
  .join('')}</tbody></table>
</div>
<div class="ed-tweak"><h3>${c.time} · ${c.cost}</h3>
<div class="ed-fields"><div data-kind="story">${field('pages')}</div><div data-kind="story">${field('sizes')}</div>${field('setup')}${field('admin')}${field('inputPrice')}${field('outputPrice')}<div data-kind="story">${field('rate')}</div>${field('hosting')}</div>
<p data-result="scenario"></p></div>
<div class="ed-tweak ed-breakdown">
<h3>${c.monthly}</h3>
<table><thead><tr><th scope="col">${c.production}</th><th scope="col">${c.today}</th><th scope="col">Lolly</th></tr></thead>
<tbody>${pair('hours', c.time + ' (h)')}${pair('accepted', c.accepted)}${pair('tokens', c.tokens)}${pair('perFile', c.tokens + ' / ' + c.accepted)}${pair('modelCost', c.cost + ' · ' + c.tokens)}${pair('cost', c.cost)}${pair('unitCost', c.cost + ' / ' + c.accepted)}</tbody></table>
<p>${c.limit}</p></div></div></form>
<div class="ed-notes">
<a href="${guide}${english ? '#how-many-tokens-can-you-save' : ''}">${c.method} ↗</a>
<a href="#proofs">${c.quality} ↓</a>
</div></div></details>
${qualityChecks(c, href('exporting'), english)}
</div></div>`;
}

function foldTitle(id: string, title: string, art: string) {
  return `<summary><h2 id="${id}"><span class="ed-mark" aria-hidden="true">${art}</span>${title}</h2></summary>`;
}

const registration = `<svg viewBox="0 0 48 48" aria-hidden="true">
<circle cx="24" cy="16" r="14" fill="#50e2d2"/><circle cx="16" cy="30" r="14" fill="#ff91c5"/>
<circle cx="32" cy="30" r="14" fill="#fbd453"/></svg>`;

function qualityChecks(c: ProductionCopy, guide: string, english: boolean) {
  const checks = [
    [c.image, 'SVG', c.imageCheck, '', 'M3 4h18v16H3zM3 16l5-5 5 5 3-3 5 5M15 8h1'],
    [c.print, 'A4 · CMYK', c.printCheck, 'print', 'M7 7h10v10H7zM3 7h1M7 3v1M17 3v1M20 7h1M3 17h1M7 20v1M17 20v1M20 17h1'],
    [c.videos, '4K · 60 fps', c.videoCheck, 'video', 'M2 5h20v14H2zM10 9l5 3-5 3z'],
    [c.sound, '48 kHz · WAV', c.soundCheck, 'audio', 'M3 10v4m3-8v12m3-15v18m3-13v8m3-11v14m3-12v10m3-7v4'],
    [c.deck, 'PPTX', c.deckCheck, 'powerpoint-pptx', 'M2 4h20v13H2zM12 17v4M8 21h8M6 9h7M6 12h4'],
  ] as const;
  return `<details class="ed-fold ed-proof" id="proofs">
${foldTitle('proof-title', c.quality, registration)}
<div class="ed-list">${checks.map(([name, spec, action, anchor, path]) =>
    `<a href="${guide}${english && anchor ? '#' + anchor : ''}">${icon(path)}
    <strong>${name}&nbsp;${icon('M5 19 19 5M6 5h13v13')}</strong><b>${spec}</b><span>${action}</span></a>`,
  ).join('')}</div></details>`;
}

const matrix = `<svg viewBox="0 0 40 40" aria-hidden="true">${Array.from({ length: 16 }, (_, i) =>
  `<rect x="${1 + 10 * (i % 4)}" y="${1 + 10 * Math.floor(i / 4)}" width="8" height="8" rx="1.5" fill="currentColor" opacity="${[0, 3, 5, 6, 8, 11, 14].includes(i) ? 1 : .25}"/>`,
).join('')}</svg>`;

export function campaignSection(c: ProductionCopy, href: Route) {
  return `<details class="ed-fold ed-campaign wrap" id="on-demand">
${foldTitle('ed-plan-title', c.plan, matrix)}
<noscript><p>${c.onNote} <a href="${href('content-factory')}">${c.method} ↗</a></p></noscript>
<div class="ed-plan" hidden data-nosnippet>
<div class="ed-illustration">
<div class="ed-grid" aria-hidden="true"></div>
<div role="status">${[c.planned, c.requested, c.deferred].map(label => `<span><b></b>${label}</span>`).join('')}</div>
</div>
<div class="ed-demand">
<p>${c.onNote} <a href="${href('content-factory')}">${c.method} ↗</a></p>
${[
  [c.venue, 10, 20],
  [c.slot, 12, 20],
  [c.requested, 12, 120],
]
  .map(
    ([label, val, max], i) =>
      `<label><span>${label} <b></b></span><input type="range" aria-label="${label}" min="${i === 2 ? 0 : 1}" max="${max}" value="${val}"></label>`,
  )
  .join('')}
<details class="ed-download">
<summary>${save} ${c.download} · BOM / URLs</summary>
<label>${c.public}<input data-address type="url" autocomplete="off" spellcheck="false" maxlength="320" value="https://example.org/form/"></label>
<small>${c.privacy}</small>
<p role="alert" data-address-error hidden>${c.invalid} · https://example.org/form/</p>
<div class="ed-line"><button type="button" data-bom>BOM ↓</button><button type="button" data-paths>Work URLs ↓</button></div></details>
</div></div></details>`;
}

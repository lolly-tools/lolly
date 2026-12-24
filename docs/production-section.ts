// SPDX-License-Identifier: MPL-2.0
import { fields, rows, formats } from '../shells/web/src/lib/production-estimate.ts';

const proofs = [
  [
    'Graphic',
    'City series',
    'batch.html',
    'Check the longest headline at final size.',
    'Compare type, colours and spacing with the approved design.',
    'Open every variant and check for clipping.',
  ],
  [
    'Print',
    'A4 · CMYK',
    'exporting.html#print',
    'Agree the press profile with the printer.',
    'Confirm trim, 3 mm bleed and artwork beyond the edge.',
    'Preflight the separations, type and overprint.',
  ],
  [
    'Motion',
    '4K · 60 fps',
    'exporting.html#video',
    'Inspect the encoded size (3840 × 2160) and frame timing.',
    'For ten seconds, count 600 frames and watch for duplicates in motion.',
    'Listen for sync drift. The browser or encoder may reduce the rate.',
  ],
  [
    'Audio',
    '48 kHz · WAV',
    'exporting.html#audio',
    'Start with a stereo 48 kHz source.',
    'Check sample rate and channel layout in the exported WAV.',
    'Listen for clipping and clicks at both cuts.',
  ],
  [
    'Deck',
    'Editable · PPTX',
    'exporting.html#powerpoint-pptx',
    'Open the deck in the recipient’s app.',
    'Check editable text and font substitution.',
    'Review overflow and contrast on each slide.',
  ],
] as const;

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
  const genres = [c.image, c.print, c.videos, c.sound, c.deck];
  const checks = [
    c.text + ' · ' + c.image,
    'ICC · CMYK · 3 mm',
    c.videoNote,
    c.voice + ' · ' + c.music + ' · ' + c.sync,
    c.text + ' · ' + c.image,
  ];
  return `<section class="edition" id="savings" aria-labelledby="edition-title"><div class="wrap">
<div class="ed-heading"><span class="ed-kicker">${c.title}</span>
<h2 id="edition-title">${c.heading}</h2></div>
<form class="ed-form" hidden autocomplete="off" data-locale="${lang}" data-words="${JSON.stringify(c).replaceAll('"', '&quot;')}">
<div class="ed-controls">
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
<div id="ed-settings" hidden>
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
<p><a href="#proofs">${c.quality}</a></p></div>
<div class="ed-tweak"><h3>${c.time} · ${c.cost}</h3>
<div class="ed-fields"><div data-kind="story">${field('pages')}</div><div data-kind="story">${field('sizes')}</div>${field('setup')}${field('admin')}${field('inputPrice')}${field('outputPrice')}<div data-kind="story">${field('rate')}</div>${field('hosting')}</div>
<p data-result="scenario"></p></div>
<div class="ed-tweak ed-breakdown">
<h3>${c.monthly}</h3>
<table><thead><tr><th scope="col">${c.production}</th><th scope="col">${c.today}</th><th scope="col">Lolly</th></tr></thead>
<tbody>${pair('hours', c.time + ' (h)')}${pair('accepted', c.accepted)}${pair('tokens', c.tokens)}${pair('perFile', c.tokens + ' / ' + c.accepted)}${pair('modelCost', c.cost + ' · ' + c.tokens)}${pair('cost', c.cost)}${pair('unitCost', c.cost + ' / ' + c.accepted)}</tbody></table>
<p>${c.limit}</p></div></div></form>
<details class="ed-method"><summary>${c.method}</summary>
<p>${c.limit} ${c.storyNote}</p><p>${c.videoNote}</p>
${
  english
    ? `<p>Each language gets a multi-page PDF, three social sizes, a deck and a banner by default. One PDF counts as one file. Compare a draft per file with a draft per localised story. Both start at 1,000 output tokens per call. Set calls and retries to zero for supplied copy.</p>
<p>Training starts with an approved lesson. Both workflows budget one draft per target language per lesson. Adjust translation, narration, editing and review per finished minute. Charge external services under other costs. No savings are assumed for translation, narration or review. <a href="${guide}#how-much-does-it-cost-to-localise-a-training-video">Check the video example</a></p>
<p>Time includes monthly administration. Changing team type resets setup and admin. Year one deducts setup once. Only entered rates count. <a href="${guide}#how-many-tokens-can-you-save">See a separate measured SVG example</a></p>`
    : ''
}
<p><a href="${guide}">${c.compare} ↗</a></p></details></div></section>
<section class="ed-proof wrap" id="proofs" aria-labelledby="proof-title">
<div><span class="ed-kicker">${c.production}</span><h2 id="proof-title">${english ? 'Would you<br>ship it?' : c.quality}</h2>
<p>${c.videoNote}</p></div>
<div class="ed-list">${proofs.map(([, spec, url, ...steps], i) => `<details name="delivery-brief" ${i === 0 ? 'open' : ''}><summary><span>${genres[i]}</span><small>${i === 0 ? 'SVG' : i === 4 ? 'PPTX' : spec}</small></summary>${english ? `<ol>${steps.map((s) => `<li>${s}</li>`).join('')}</ol>` : `<p>${checks[i]}</p>`}<a href="${href('exporting')}${english && url.includes('#') ? '#' + url.split('#')[1] : ''}">${c.output} ↗</a></details>`).join('')}</div></section>`;
}

export function campaignSection(c: ProductionCopy, href: Route) {
  return `<section class="ed-campaign" id="on-demand" aria-labelledby="ed-plan-title"><div class="wrap">
<div><span class="ed-kicker">Lolly Work</span><h2 id="ed-plan-title">${c.plan}</h2>
<p>${c.onNote}</p><p><a href="${href('content-factory')}">${c.method} ↗</a></p></div>
<div class="ed-plan" hidden>
<div class="ed-grid" aria-hidden="true"></div>
<div role="status" data-plan="${c.planned}" data-request="${c.requested}" data-defer="${c.deferred}"></div>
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
<label>${c.public}<input data-address type="url" autocomplete="off" spellcheck="false" maxlength="320" value="https://example.org/form/"></label>
<p role="alert" data-address-error hidden>${c.invalid} · https://example.org/form/</p>
<div class="ed-line"><button type="button" data-bom>${c.download} BOM ↓</button><button type="button" data-paths>Work URLs ↓</button></div></div>
</div></section>`;
}

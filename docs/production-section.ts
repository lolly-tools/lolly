// SPDX-License-Identifier: MPL-2.0
import { fields, rows, formats } from '../shells/web/src/lib/production-estimate.ts';

const guide = '/info/create/collaborating-with-agents.html';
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
  const whole = ['people', 'stories', 'languages', 'pages', 'sizes'].includes(name);
  const max = name.startsWith('pass') ? 100 : whole ? 10000 : 10000000;
  return `<input ${id ? `id="${id}"` : ''} type="number" inputmode="${whole ? 'numeric' : 'decimal'}" name="${name}" aria-label="${label}" value="${value}" min="${min}" max="${max}" step="${whole ? 1 : 'any'}" required>`;
}
const field = (name: keyof typeof fields) =>
  `<label>${fields[name][0]}${number(name, fields[name][0], fields[name][1], fields[name][2])}</label>`;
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
    <div class="ed-steps"><button type="button" aria-label="Decrease ${label}" data-step="-1">−</button>
    ${number(name, label, value, min, 'ed-' + name)}
    <button type="button" aria-label="Increase ${label}" data-step="1">+</button></div></div>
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

export const productionSection = `
<section class="edition" id="savings" aria-labelledby="edition-title"><div class="wrap">
<div class="ed-heading"><span class="ed-kicker">Production calculator</span>
<h2 id="edition-title">Scale a <em>campaign.</em></h2></div>
<form class="ed-form" hidden autocomplete="off">
<div class="ed-controls">
<div class="ed-switch" role="radiogroup" aria-label="Who’s making it?">${choose('audience', [solo + 'Solo', team + 'Team', work + 'Lolly Work'])}</div>
<div class="ed-switch ed-work" role="radiogroup" aria-label="Lolly Work instance" hidden>${choose('instance', ['Existing instance', 'New instance'])}</div>
${scrub('people', 'People', 1, 1, 50)}
${scrub('stories', 'Customer stories / month', 10, 1, 50)}
${scrub('languages', 'Languages', 8, 1, 30)}
<div class="ed-line ed-mix"><span>Outputs per language</span><b data-result="outputs"></b></div>
<div class="ed-formats" role="group" aria-label="Outputs per language">
${formats
  .map(
    ([key, label, , description]) => `<label title="${description}">
<input type="checkbox" name="${key}" checked aria-label="${description}">
<span class="ed-art ed-${key}" aria-hidden="true"><i></i><i></i><i></i></span>
<span>${label}${key === 'pdf' || key === 'social' ? `<span data-result="${key}"></span>` : ''}</span></label>`,
  )
  .join('')}</div>
<div class="ed-options">
<button type="button" aria-expanded="false" aria-controls="ed-settings">${tune} Adjust assumptions</button>
<button type="reset">${reset} Reset</button>
</div>
</div>
<div class="ed-sheet" data-nosnippet>
<div class="ed-print">
<div class="ed-line"><span class="ed-kicker">Monthly estimate</span>
<button type="button" data-report aria-label="Download estimate" title="Download estimate">${save}</button></div>
<div class="ed-equation" role="status"><span data-result="factors"></span> <b data-result="volume"></b><small data-result="detail"></small></div>
<div class="ed-numeral" role="status">
<div><strong class="ed-big" data-result="delta"></strong><span data-result="label"></span></div>
<div class="ed-dial">${rosette}<b data-result="ratio"></b></div></div>
<div class="ed-bars">${['Draft per file', 'Lolly · Reuse copy'].map((name, i) => `<div><div class="ed-line"><span data-caption="${i}">${name}</span><b data-result="total${i}"></b></div><div class="ed-track"><div></div></div></div>`).join('')}</div>
<p data-result="scope"></p></div>
<div class="ed-stub">
<div>${clock}<b data-result="effort"></b><span data-result="effortLabel"></span></div>
<div>${tune}<b data-result="setup"></b><span>Setup</span></div>
<div>${check}<b data-result="quality"></b><span>Accepted</span></div>
</div>
<p class="ed-money" data-result="money" hidden></p>
</div>
<div id="ed-settings" hidden>
<div class="ed-tweak">
<h3>AI &amp; review</h3>
<table><thead><tr><th scope="col">Workflow</th><th scope="col">Today</th><th scope="col">Lolly</th></tr></thead>
<tbody><tr><th scope="row">Draft per</th>${['A', 'B'].map((id, i) => `<td><select name="unit${id}" aria-label="${i ? 'Lolly' : 'Today'} draft per"><option value="file">File</option><option value="localized" ${i ? 'selected' : ''}>Story</option></select></td>`).join('')}</tr>${Object.entries(
  rows,
)
  .map(
    ([key, [label, a, b]]) =>
      `<tr><th scope="row">${label}</th><td>${number(key + 'A', 'Today · ' + label, a)}</td><td>${number(key + 'B', 'Lolly · ' + label, b)}</td></tr>`,
  )
  .join('')}</tbody></table>
<p>A story gets one draft per language. Set calls and retries to zero for supplied copy. <a href="#proofs">Check quality</a></p>
</div>
<div class="ed-tweak">
<h3>Outputs, time &amp; rates</h3>
<div class="ed-fields">${field('pages')}${field('sizes')}${field('setup')}${field('admin')}${field('inputPrice')}${field('outputPrice')}${field('rate')}${field('hosting')}</div>
<p data-result="scenario"></p>
</div>
<div class="ed-tweak ed-breakdown">
<h3>Monthly totals</h3>
<table><thead><tr><th scope="col">Estimate</th><th scope="col">Today</th><th scope="col">Lolly</th></tr></thead>
<tbody>${pair('hours', 'Person-hours')}${pair('accepted', 'Accepted files')}${pair('perFile', 'Tokens / accepted file')}${pair('modelCost', 'AI token cost')}${pair('cost', 'Total cost')}${pair('unitCost', 'Cost / accepted file')}</tbody></table>
<p>Only entered costs count. Add rates for annual savings and payback.</p>
</div>
</div>
</form>
<details class="ed-method"><summary>How we calculate savings</summary>
<p>Ten customer stories × eight languages × six outputs = 480 files. Each language gets a multi-page PDF, three social sizes, a deck and a banner. Reuse the copy from one story template across the six layouts. A 12-page PDF counts as one file.</p>
<p>Example only. Compare one AI draft per file with one per localised story, reused across formats. Both start at 1,000 output tokens per draft. Add inputs, retries and overhead, or choose the same drafting method for both if you already reuse copy. <a href="${guide}#how-many-tokens-can-you-save">See a separate measured SVG example</a></p>
<p>Time covers production and review after copy approval, plus extra minutes for each PDF page. Setup, admin and pass rates are editable estimates. Changing team type resets setup and admin. Unit costs use accepted files. Year one deducts setup once. <a href="${guide}#how-many-tokens-does-a-finished-file-take">Check your own run</a></p></details>
</div></section>
<section class="ed-proof wrap" id="proofs" aria-labelledby="proof-title">
<div><span class="ed-kicker">Production checks</span><h2 id="proof-title">Would you<br>ship it?</h2>
<p>Compare finished files against the same brief. Enter both pass rates in the <a href="#savings">calculator</a>.</p></div>
<div class="ed-list">${proofs.map(([medium, spec, url, ...steps], i) => `<details name="delivery-brief" ${i === 0 ? 'open' : ''}><summary><span>${medium}</span><small>${spec}</small></summary><ol>${steps.map((s) => `<li>${s}</li>`).join('')}</ol><a href="/info/create/${url}">Explore ${medium.toLowerCase()} exports ↗</a></details>`).join('')}</div>
</section>`;

export const campaignSection = `
<section class="ed-campaign" id="on-demand" aria-labelledby="ed-plan-title"><div class="wrap">
<div><span class="ed-kicker">Lolly Work · On demand</span>
<h2 id="ed-plan-title">Plan the tour.<br>Render on demand.</h2>
<p>Plan 120 QR codes. Request 12. Leave 108 unrendered while the campaign evolves.</p>
<p><a href="/info/create/content-factory.html#plan-before-rendering">How the campaign plan works ↗</a></p>
</div>
<div class="ed-plan" hidden>
<div class="ed-grid" aria-hidden="true"></div>
<div role="status"></div>
${[
  ['Venues', 10, 20],
  ['Placements per venue', 12, 20],
  ['Distinct variants requested', 12, 120],
]
  .map(
    ([label, val, max], i) =>
      `<label><span>${label} <b></b></span><input type="range" aria-label="${label}" min="${i === 2 ? 0 : 1}" max="${max}" value="${val}"></label>`,
  )
  .join('')}
<label>Public venue URL prefix<input data-address type="url" autocomplete="off" spellcheck="false" maxlength="320" value="https://example.org/form/" aria-describedby="ed-address-help"></label>
<p role="alert" data-address-error hidden>Use a public HTTPS address without credentials, query parameters or a fragment.</p>
<div class="ed-line"><button type="button" data-bom>Download BOM ↓</button><button type="button" data-paths>Work URL paths ↓</button></div>
<p id="ed-address-help">Full plan · one path per venue and placement. Only requests trigger rendering. Keep private data out of URLs.</p></div>
</div></section>`;

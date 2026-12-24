// SPDX-License-Identifier: MPL-2.0
import { fields, rows, scenarios } from '../shells/web/src/lib/production-estimate.ts';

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

function number(name: string, label: string, value: number, min = 0) {
  const whole = name === 'people' || name === 'files';
  const max = name.startsWith('pass') ? 100 : whole ? 10000 : 10000000;
  return `<input type="number" inputmode="${whole ? 'numeric' : 'decimal'}" name="${name}" aria-label="${label}" value="${value}" min="${min}" max="${max}" step="${whole ? 1 : 'any'}" required>`;
}
const field = (name: keyof typeof fields) =>
  `<label>${fields[name][0]}${number(name, fields[name][0], fields[name][1], fields[name][2])}</label>`;
// A small engraved version of the festival motif on the estimate.
const seal =
  '<svg class="ed-seal" viewBox="-50 -50 100 100" aria-hidden="true" fill="none" stroke="currentColor" stroke-width=".8">' +
  Array.from(
    { length: 36 },
    (_, i) => `<ellipse rx="18" ry="32" cy="-15" transform="rotate(${i * 10}) rotate(29 0 -15)"/>`,
  ).join('') +
  '</svg>';
const pair = (key: string, label: string) =>
  `<tr><th scope="row">${label}</th><td data-result="a-${key}"></td><td data-result="b-${key}"></td></tr>`;

export const productionSection = `
<section class="edition" id="savings" aria-labelledby="edition-title"><div class="wrap">
<div class="ed-head">
<div><span class="ed-kicker">Production calculator</span>
<h2 id="edition-title">What does a<br>finished file cost?</h2></div>
<p>For ten city cards, a model could write ten complete SVGs or just ten headlines. We counted <strong>720 vs 40 output tokens</strong> in those sample texts. Lolly can render supplied copy without a model call. <a href="${guide}#how-many-tokens-can-you-save">Check the count</a></p>
</div>
<form class="ed-form" data-nosnippet hidden autocomplete="off">
<div class="ed-controls">
<label class="ed-scenario">Who’s making it?
<select name="scenario">${scenarios.map(([name], i) => `<option value="${i}">${name}</option>`).join('')}</select></label>
<p data-result="scenario"></p>
<div class="ed-fields">${field('people')}${field('files')}${field('setup')}${field('admin')}</div>
<p class="ed-note">Example hours for the whole team. Switching scenario resets people, setup and admin. Work changes who manages the design. Rendering uses the same engine. <a href="#on-demand">Plan on-demand variants</a>.</p>
<div class="ed-fields ed-accept"><label>Pass rate today (%)${number('passA', 'Pass rate today (%)', 100)}</label><label>With Lolly (%)${number('passB', 'Pass rate with Lolly (%)', 100)}</label></div>
<p>What share meets the brief after all attempts? <a href="#proofs">See quality checks</a></p>
<details id="ed-calls"><summary>Calls, retries &amp; review</summary>
<p>Sample text only. Add prompts, tool results and overhead from your logs. Use average calls including fractions for batches, or zero for existing copy. Include time for corrections.</p>
<table><thead><tr><th scope="col">Monthly run</th><th scope="col">Today</th><th scope="col">Lolly</th></tr></thead>
<tbody>${Object.entries(rows)
  .filter(([key]) => key !== 'pass')
  .map(
    ([key, [label, a, b]]) =>
      `<tr><th scope="row">${label}</th><td>${number(key + 'A', 'Today · ' + label, a)}</td><td>${number(key + 'B', 'Lolly · ' + label, b)}</td></tr>`,
  )
  .join('')}</tbody></table>
<p>Include rendering or subscription charges under other fees. Avoid double counting bundled tokens.</p></details>
<details><summary>Rates &amp; hosting</summary>
<div class="ed-fields">${field('inputPrice')}${field('outputPrice')}${field('rate')}${field('hosting')}</div>
<p>Use the same effective rates for both workflows. All prices start at zero. Enter only additional hosting for Lolly.</p></details>
</div>
<div class="ed-sheet">
<div class="ed-line"><span class="ed-kicker">Monthly estimate</span><button type="reset">Reset</button></div>
<div class="ed-numeral" role="status">${seal}<strong class="ed-big" data-result="delta"></strong><span data-result="label"></span></div>
<div class="ed-bars">${['Today', 'Lolly'].map((name, i) => `<div><div class="ed-line">${name}<b data-result="total${i}"></b></div><div class="ed-track"><div></div></div></div>`).join('')}</div>
<p data-result="scope"></p>
<table><thead><tr><th scope="col">Monthly totals</th><th scope="col">Today</th><th scope="col">Lolly</th></tr></thead>
<tbody>${pair('hours', 'Person-hours')}${pair('accepted', 'Accepted files')}${pair('perFile', 'Tokens / accepted file')}${pair('modelCost', 'AI token cost')}${pair('cost', 'Total cost')}${pair('unitCost', 'Cost / accepted file')}</tbody></table>
<p class="ed-verdict" data-result="effort"></p>
<p data-result="money"></p>
<div class="ed-line"><button type="button" data-report>Download estimate ↓</button><a href="#proofs">Check quality ↓</a></div>
</div>
</form>
<details class="ed-method"><summary>How the calculator works</summary>
<p>People × files per person gives monthly volume. Multiply by first calls plus extra calls per file, then by average input and output tokens. Add monthly input overhead. Divide by accepted files for a fairer comparison. A dash means no accepted files or no price supplied.</p>
<p>Monthly cost includes token charges, making and review time, recurring admin, hosting and other fees. First-year savings deduct setup hours at your hourly rate once. Payback assumes a steady workload. Compare equivalent deliverables. The card example measures text lengths with o200k_base. It excludes prompt costs and says nothing about real-world model accuracy or the cost of video, audio or print.</p>
<a href="${guide}#how-many-tokens-does-a-finished-file-take">Run your own comparison</a></details>
</div></section>
<section class="ed-proof wrap" id="proofs" aria-labelledby="proof-title">
<div><span class="ed-kicker">Production checks</span><h2 id="proof-title">Would you<br>ship it?</h2>
<p>Judge both workflows against the same brief. Inspect the file, then enter the share that passed in the <a href="#savings">calculator</a>.</p>
<p>These are sample targets. Check what your tool and device can export. Your token counts stay the same until you edit them.</p></div>
<div class="ed-list">${proofs.map(([medium, spec, url, ...steps], i) => `<details name="delivery-brief" ${i === 0 ? 'open' : ''}><summary><span>${medium}</span><small>${spec}</small></summary><ol>${steps.map((s) => `<li>${s}</li>`).join('')}</ol><a href="/info/create/${url}">Explore ${medium.toLowerCase()} exports ↗</a></details>`).join('')}</div>
</section>`;

export const campaignSection = `
<section class="ed-campaign" id="on-demand" aria-labelledby="ed-plan-title"><div class="wrap">
<div><span class="ed-kicker">Lolly Work · On demand</span>
<h2 id="ed-plan-title">Plan the tour.<br>Render on demand.</h2>
<p>Ten venues. Twelve placements each. Prepare 120 QR code URLs, then request just the 12 you need today. The other 108 can stay on the plan while the campaign evolves.</p>
<p>Keep the recipe in a <a href="/info/create/content-factory.html#plan-before-rendering">campaign bill of materials</a> (BOM). Generating paths here makes no files on the server. Fetching one asks Work for the asset, subject to permissions and caching.</p>
<p>These are deferred variants, separate from AI token savings. Previews and automated requests can also trigger a render.</p>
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
<p id="ed-address-help">We append /1, /2 and so on. Both downloads cover the full plan. Paths are relative to your Work instance. Update both after edits. Keep private data out of URLs.</p></div>
</div></section>`;

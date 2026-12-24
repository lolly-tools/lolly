// SPDX-License-Identifier: MPL-2.0
import {
  estimate,
  outputMix,
  fields,
  rows,
  scenarios,
  formats,
  type Budget,
  type Workflow,
} from './production-estimate.ts';
import { mountCampaign, downloadText } from './campaign-example.ts';

const fmt = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
const usd = new Intl.NumberFormat('en', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 });
function show(n: number) {
  return Math.abs(n) < 0.005 && n !== 0 ? n.toPrecision(2) : fmt.format(n);
}
function money(n: number) {
  return Math.abs(n) < 0.00005 && n !== 0 ? '$' + n.toExponential(2) : usd.format(n);
}
function duration(hours: number) {
  return hours > 0 && hours < 1 ? show(hours * 60) + ' min' : show(hours) + ' h';
}

// The range handles everyday quantities. Exact input extends beyond the slider's initial scale.
function scrubber(el: HTMLElement, update: () => void) {
  const input = el.querySelector<HTMLInputElement>('input[type=number]')!;
  const range = el.querySelector<HTMLInputElement>('input[type=range]')!;
  const start = Number(range.max);
  const buttons = el.querySelectorAll<HTMLButtonElement>('button[data-step]');
  function sync() {
    if (!input.validity.valid) return;
    const n = input.valueAsNumber;
    range.max = String(Math.max(start, n, Number(range.max)));
    range.value = String(n);
    range.style.setProperty(
      '--progress',
      ((n - Number(range.min)) / (Number(range.max) - Number(range.min))) * 100 + '%',
    );
    for (const button of buttons)
      button.disabled = button.dataset.step === '-1' ? n <= Number(input.min) : n >= Number(input.max);
  }
  input.oninput = sync;
  range.oninput = () => {
    input.value = range.value;
    sync();
  };
  for (const button of buttons)
    button.onclick = () => {
      const n = input.valueAsNumber || 0;
      input.value = String(
        Math.max(Number(input.min), Math.min(Number(input.max), Math.round(n + Number(button.dataset.step)))),
      );
      sync();
      update();
    };
  return () => {
    range.max = String(start);
    sync();
  };
}

export function mountCalculator(root: HTMLElement) {
  mountCampaign(root);
  const form = root.querySelector<HTMLFormElement>('.ed-form');
  if (!form) return;
  const control = (key: string) => form.querySelector<HTMLInputElement>(`[name="${key}"]`)!;
  const output = (key: string) => form.querySelector<HTMLElement>(`[data-result="${key}"]`)!;
  const put = (key: string, value: string) => {
    output(key).textContent = value;
  };
  const sheet = form.querySelector<HTMLElement>('.ed-sheet')!;
  const report = form.querySelector<HTMLButtonElement>('[data-report]')!;
  const toggle = form.querySelector<HTMLButtonElement>('[aria-controls="ed-settings"]')!;
  const settings = form.querySelector<HTMLElement>('#ed-settings')!;
  const dial = form.querySelector<HTMLElement>('.ed-dial')!;
  const read = (schema: object, suffix = '') =>
    Object.fromEntries(Object.keys(schema).map((key) => [key, control(key + suffix).valueAsNumber]));
  const selected = (name: string) =>
    Number(form.querySelector<HTMLInputElement>(`[name="${name}"]:checked`)!.value);
  const mode = () => (selected('audience') === 2 ? 2 + selected('instance') : selected('audience'));

  function update() {
    if (!form) return;
    const active = formats.filter(([key]) => control(key).checked);
    const b = read(fields) as Budget;
    const mix = outputMix(b, active);
    const { outputs } = mix;
    put('social', Number.isFinite(b.sizes) ? ' ×' + show(b.sizes) : '');
    put('pdf', Number.isFinite(b.pages) ? ' · ' + show(b.pages) + 'p' : '');
    put('outputs', Number.isFinite(outputs) ? show(outputs) : '—');
    const valid = outputs > 0 && form.checkValidity();
    sheet.classList.toggle('ed-invalid', !valid);
    report.disabled = !valid;
    form.querySelector<HTMLElement>('.ed-breakdown')!.hidden = !valid;
    if (!valid) {
      put('delta', '—');
      put('label', active.length ? 'Check highlighted inputs' : 'Select an output');
      put('factors', '');
      put('detail', '');
      put('volume', 'Incomplete');
      return;
    }
    const a = read(rows, 'A') as Workflow;
    const z = read(rows, 'B') as Workflow;
    const reuse = ['A', 'B'].map((id) => control('unit' + id).value === 'localized');
    const { before, after, tokens, volume, pages, pdfs, comparable, hours, year, payback } = estimate(
      b,
      a,
      z,
      mix,
      reuse,
    );
    put(
      'detail',
      pdfs
        ? show(pdfs) +
            (pdfs === 1 ? ' PDF' : ' PDFs') +
            ' · ' +
            show(pages) +
            (pages === 1 ? ' page' : ' pages') +
            (volume > pdfs
              ? ' · ' + show(volume - pdfs) + ' supporting ' + (volume - pdfs === 1 ? 'asset' : 'assets')
              : '')
        : '',
    );
    const priced = !!(b.inputPrice || b.outputPrice || b.rate || b.hosting || a.fees || z.fees);
    const modelPriced = !!(b.inputPrice || b.outputPrice);
    const share = before.tokens ? (Math.abs(tokens) / before.tokens) * 100 : 0;
    const delta = show(Math.abs(tokens));
    const ratio = before.tokens ? (tokens < 0 ? '+' : '') + show(Number(share.toFixed(1))) + '%' : '—';
    put(
      'factors',
      show(b.people * b.stories) +
        (b.people * b.stories === 1 ? ' story' : ' stories') +
        ' × ' +
        show(b.languages) +
        (b.languages === 1 ? ' language' : ' languages') +
        ' × ' +
        outputs +
        ' =',
    );
    put('volume', show(volume) + (volume === 1 ? ' file' : ' files'));
    sheet.toggleAttribute('data-extra', tokens < 0);
    output('delta').dataset.length =
      delta.length > 11 ? 'huge' : delta.length > 7 ? 'long' : delta.length > 5 ? 'medium' : 'short';
    put('delta', delta);
    put('label', tokens > 0 ? 'AI tokens saved' : tokens < 0 ? 'Extra AI tokens' : 'Change in AI tokens');
    put('ratio', ratio);
    dial.hidden = !before.tokens || ratio.length > 7;
    dial.style.setProperty('--share', Math.min(100, share) + '%');
    const captions = form.querySelectorAll<HTMLElement>('[data-caption]');
    const bars = form.querySelectorAll<HTMLElement>('.ed-track div');
    captions.forEach((caption, i) => {
      const w = i ? z : a;
      const name = i ? 'Lolly' : 'Today';
      caption.textContent =
        name +
        ' · ' +
        (w.calls + w.retries === 0 ? 'Supplied copy' : reuse[i] ? 'Shared draft' : 'Draft per file');
    });
    [before, after].forEach((v, i) => {
      const side = i ? 'b-' : 'a-';
      put('total' + i, show(v.tokens));
      bars[i]!.style.width = (v.tokens / (Math.max(before.tokens, after.tokens) || 1)) * 100 + '%';
      put(side + 'hours', show(v.hours));
      put(side + 'accepted', show(v.accepted));
      put(side + 'perFile', v.perFile === null ? '—' : show(v.perFile));
      put(side + 'modelCost', modelPriced ? money(v.modelCost) : '—');
      put(side + 'cost', priced ? money(v.cost) : '—');
      put(side + 'unitCost', priced && v.unitCost !== null ? money(v.unitCost) : '—');
    });
    put(
      'scope',
      !comparable
        ? 'Unequal or zero accepted output. Check unit costs.'
        : a.output === 1000 && z.output === 1000 && !before.input && !after.input
          ? 'Example · 1,000 output tokens per call'
          : before.input || after.input
            ? 'Estimate · input + output tokens'
            : 'Estimate · output tokens only',
    );
    put('effort', duration(Math.abs(hours)));
    put('effortLabel', hours > 0 ? 'Time saved' : hours < 0 ? 'Extra time' : 'Time change');
    put('setup', duration(b.setup));
    put('quality', show(after.accepted) + ' / ' + show(volume));
    output('money').hidden = !priced;
    put(
      'money',
      !priced
        ? ''
        : !comparable
          ? 'No like-for-like cost estimate.'
          : (year < 0 ? 'Year one extra cost ' : 'Year one savings ') +
            money(Math.abs(year)) +
            (payback === null
              ? ' · No recurring saving'
              : payback === 0
                ? ''
                : ' · Payback ' + show(payback) + ' mo'),
    );
  }
  const sync = Array.from(form.querySelectorAll<HTMLElement>('.ed-scrub'), (el) => scrubber(el, update));
  function preset() {
    if (!form) return;
    const scenario = mode();
    const [, people, setup, admin, text] = scenarios[scenario]!;
    const peopleInput = control('people');
    const wasSolo = peopleInput.closest<HTMLElement>('.ed-scrub')!.hidden;
    if (!scenario || wasSolo) peopleInput.value = String(people);
    peopleInput.closest<HTMLElement>('.ed-scrub')!.hidden = scenario === 0;
    form.querySelector<HTMLElement>('.ed-work')!.hidden = scenario < 2;
    const fileLabel = scenario ? 'Stories / person / month' : 'Customer stories / month';
    form.querySelector('label[for="ed-stories"]')!.textContent = fileLabel;
    const slider = control('stories').closest('.ed-scrub')!;
    for (const input of slider.querySelectorAll('input')) input.setAttribute('aria-label', fileLabel);
    for (const button of slider.querySelectorAll('button')) {
      button.setAttribute(
        'aria-label',
        (button.dataset.step === '-1' ? 'Decrease ' : 'Increase ') + fileLabel,
      );
    }
    control('setup').value = String(setup);
    control('admin').value = String(admin);
    put('scenario', text);
    for (const resetRange of sync) resetRange();
    update();
  }
  form.oninput = (e) => {
    if (e.target instanceof form.ownerDocument.defaultView!.HTMLInputElement && e.target.type === 'radio')
      preset();
    else update();
  };
  form.onreset = () => setTimeout(preset, 0);
  form.onsubmit = (e) => e.preventDefault();
  toggle.onclick = () => {
    if (!settings.hidden && !form.reportValidity()) return;
    settings.hidden = !settings.hidden;
    toggle.setAttribute('aria-expanded', String(!settings.hidden));
    if (!settings.hidden) settings.scrollIntoView({ block: 'nearest' });
  };
  report.onclick = () => {
    const lines = [
      'Lolly · monthly production estimate',
      'Illustrative inputs. Verify delivery quality separately.',
      'https://lolly.tools/info/#savings',
      'Scenario: ' + scenarios[mode()]![0],
    ];
    for (const [key, [name]] of Object.entries(fields)) lines.push(name + ': ' + control(key).value);
    lines.push(
      'Outputs: ' +
        formats
          .filter(([key]) => control(key).checked)
          .map(([, label]) => label)
          .join(', '),
      output('factors').textContent + ' ' + output('volume').textContent,
      output('detail').textContent!,
      'Today / Lolly',
      'Draft per: ' +
        ['A', 'B']
          .map((id) => (control('unit' + id).value === 'localized' ? 'localised story' : 'file'))
          .join(' / '),
    );
    for (const [key, [name]] of Object.entries(rows))
      lines.push(name + ': ' + control(key + 'A').value + ' / ' + control(key + 'B').value);
    lines.push(
      'Monthly estimate',
      output('label').textContent + ': ' + output('delta').textContent,
      'Today / Lolly tokens: ' + output('total0').textContent + ' / ' + output('total1').textContent,
      output('scope').textContent!,
    );
    for (const row of settings.querySelectorAll('.ed-breakdown tbody tr'))
      lines.push(Array.from(row.children, (c) => c.textContent).join(' / '));
    lines.push(
      output('effortLabel').textContent + ': ' + output('effort').textContent,
      output('money').textContent!,
      '',
      'Each language gets its own story draft when copy is shared. A PDF counts as one file.',
      'Time includes production, review, extra time per PDF page and monthly administration.',
      'Setup is separate. Year one deducts setup once. Only entered costs count.',
    );
    downloadText('lolly-estimate.txt', lines.join('\n'));
  };
  preset();
  form.hidden = false;
}

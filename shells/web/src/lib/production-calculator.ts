// SPDX-License-Identifier: MPL-2.0
import { estimate, fields, rows, scenarios, type Budget, type Workflow } from './production-estimate.ts';

import { mountCampaign, downloadText } from './campaign-example.ts';
const fmt = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
const usd = new Intl.NumberFormat('en', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 });
function show(n: number) {
  return Math.abs(n) < 0.005 && n !== 0 ? n.toPrecision(2) : fmt.format(n);
}
function money(n: number) {
  return Math.abs(n) < 0.00005 && n !== 0 ? '$' + n.toExponential(2) : usd.format(n);
}

export function mountCalculator(root: HTMLElement) {
  mountCampaign(root);
  const form = root.querySelector<HTMLFormElement>('.ed-form');
  if (!form) return;
  const control = (key: string) => form.querySelector<HTMLInputElement>(`[name="${key}"]`)!;
  const put = (key: string, text: string) => {
    form.querySelector<HTMLElement>(`[data-result="${key}"]`)!.textContent = text;
  };
  const sheet = form.querySelector<HTMLElement>('.ed-sheet')!;
  const report = form.querySelector<HTMLButtonElement>('[data-report]')!;
  const read = (schema: object, suffix = '') =>
    Object.fromEntries(Object.keys(schema).map((key) => [key, control(key + suffix).valueAsNumber]));

  function update() {
    if (!form) return;
    const valid = form.checkValidity();
    sheet.classList.toggle('ed-invalid', !valid);
    report.disabled = !valid;
    if (!valid) {
      put('delta', '—');
      put('label', 'Check the highlighted values to update your estimate.');
      return;
    }
    const b = read(fields) as Budget;
    const a = read(rows, 'A') as Workflow;
    const z = read(rows, 'B') as Workflow;
    const result = estimate(b, a, z);
    const { before, after, tokens, volume, comparable, hours, year, payback } = result;
    const priced = !!(b.inputPrice || b.outputPrice || b.rate || b.hosting || a.fees || z.fees);
    const modelPriced = !!(b.inputPrice || b.outputPrice);
    sheet.querySelector('.ed-big')!.toggleAttribute('data-long', show(Math.abs(tokens)).length > 5);
    put('delta', show(Math.abs(tokens)));
    put(
      'label',
      (tokens > 0 ? 'fewer tokens' : tokens < 0 ? 'more tokens' : 'change in tokens') +
        ' for ' +
        show(volume) +
        (volume === 1 ? ' file' : ' files') +
        (before.tokens && tokens ? ' (' + show((Math.abs(tokens) / before.tokens) * 100) + '%)' : ''),
    );
    const bars = form.querySelectorAll<HTMLElement>('.ed-track div');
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
      (before.input || after.input
        ? 'Includes entered input tokens.'
        : 'Output only. Prompts and tools excluded.') +
        (comparable
          ? ' Based on your assumptions.'
          : ' Acceptance differs or is zero. Compare cost per accepted file before claiming savings.'),
    );
    put(
      'effort',
      show(b.setup) +
        ' h to set up. ' +
        (hours === 0
          ? 'Same monthly effort.'
          : show(Math.abs(hours)) + (hours > 0 ? ' fewer' : ' more') + ' person-hours per month.'),
    );
    put(
      'money',
      !priced
        ? 'Add your rates to see costs and payback.'
        : !comparable
          ? 'Yearly savings withheld until accepted volumes match.'
          : (year < 0 ? 'Extra cost' : 'Saving') +
            ' in year one: ' +
            money(Math.abs(year)) +
            (payback === null
              ? '. No recurring saving.'
              : payback === 0
                ? '. No priced setup.'
                : '. Payback in ' + show(payback) + (payback === 1 ? ' month.' : ' months.')) +
            ' Only entered costs count.',
    );
  }
  function preset() {
    const [, people, setup, admin, text] = scenarios[Number(control('scenario').value)]!;
    control('people').value = String(people);
    control('setup').value = String(setup);
    control('admin').value = String(admin);
    control('people').readOnly = control('scenario').value === '0';
    put('scenario', text);
    update();
  }
  control('scenario').onchange = preset;
  form.oninput = update;
  form.onreset = () => setTimeout(preset, 0);
  form.onsubmit = (e) => e.preventDefault();
  report.onclick = () => {
    const lines = [
      'Lolly · monthly production estimate',
      'Illustrative inputs. Verify delivery quality separately.',
      'https://lolly.tools/info/#savings',
      'Scenario: ' + scenarios[Number(control('scenario').value)]![0],
    ];
    for (const [key, [name]] of Object.entries(fields)) lines.push(name + ': ' + control(key).value);
    lines.push('Today / Lolly');
    for (const [key, [name]] of Object.entries(rows))
      lines.push(name + ': ' + control(key + 'A').value + ' / ' + control(key + 'B').value);
    lines.push('Monthly estimate');
    for (const item of sheet.querySelectorAll<HTMLElement>('[data-result]')) {
      const key = item.dataset.result!;
      const row = item.closest('tr');
      const title = row
        ? row.querySelector('th')!.textContent + (key.startsWith('a-') ? ' (today)' : ' (Lolly)')
        : key === 'total0'
          ? 'Tokens today'
          : key === 'total1'
            ? 'Tokens with Lolly'
            : '';
      lines.push((title ? title + ': ' : '') + item.textContent);
    }
    lines.push(root.querySelector('.ed-method')!.textContent!.trim());
    downloadText('lolly-estimate.txt', lines.join('\n'));
  };
  preset();
  form.hidden = false;
}

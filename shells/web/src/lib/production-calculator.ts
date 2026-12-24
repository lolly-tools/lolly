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

  const c = JSON.parse(form.dataset.words!) as typeof import('../../../../docs/site/production.json');
  const locale = form.dataset.locale || 'en';
  const english = locale === 'en';
  const video = () => selected('kind') === 1;
  const fmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const usd = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 4 });
  function show(n: number) {
    return Math.abs(n) < 0.005 && n !== 0 ? n.toPrecision(2) : fmt.format(n);
  }
  function money(n: number) {
    return Math.abs(n) < 0.00005 && n !== 0 ? '$' + n.toExponential(2) : usd.format(n);
  }
  function duration(hours: number) {
    return hours > 0 && hours < 1 ? show(hours * 60) + ' min' : show(hours) + ' h';
  }

  function update() {
    if (!form) return;
    const training = video();
    const active = formats.filter(([key]) => control(key).checked);
    const b = read(fields) as Budget;
    if (training) b.rate = control('videoRate').valueAsNumber;
    const mix = outputMix(b, active);
    const { outputs } = mix;
    put('social', Number.isFinite(b.sizes) ? ' ×' + show(b.sizes) : '');
    put('pdf', Number.isFinite(b.pages) ? ' · ' + show(b.pages) + (english ? 'p' : '') : '');
    put('outputs', Number.isFinite(outputs) ? show(outputs) : '—');
    const valid = (training || outputs > 0) && form.checkValidity();
    sheet.classList.toggle('ed-invalid', !valid);
    report.disabled = !valid;
    form.querySelector<HTMLElement>('.ed-breakdown')!.hidden = !valid;
    if (!valid) {
      put('delta', '—');
      put('label', training || active.length ? c.invalid : c.choose);
      for (const key of ['factors', 'detail', 'volume']) put(key, '');
      return;
    }
    const a = read(rows, 'A') as Workflow;
    const z = read(rows, 'B') as Workflow;
    const reuse = ['A', 'B'].map((id) => control('unit' + id).value === 'localized');
    const {
      before,
      after,
      tokens,
      volume,
      pages,
      pdfs,
      videoMinutes,
      comparable,
      hours,
      year,
      payback,
      net,
    } = estimate(b, a, z, mix, reuse, training);
    const priced = !!(b.inputPrice || b.outputPrice || b.rate || b.hosting || a.fees || z.fees);
    const modelPriced = !!(b.inputPrice || b.outputPrice);
    const change = training ? hours : tokens;
    const unit = training ? c.time : c.tokens;
    const base = training ? before.hours : before.tokens;
    const share = base ? (Math.abs(change) / base) * 100 : 0;
    const delta = show(Math.abs(change));
    const ratio = (change < 0 ? '+' : '') + show(Number(share.toFixed(1))) + '%';
    const n = b.people * b.stories;
    const plural = (count: number, one: string, many: string, local: string) =>
      show(count) + ' ' + (english ? (count === 1 ? one : many) : local);
    const stories = training
      ? plural(n, 'lesson', 'lessons', c.lesson)
      : plural(n, 'story', 'stories', c.cases);
    put(
      'factors',
      stories +
        ' × ' +
        plural(b.languages, 'language', 'languages', c.languages) +
        (training ? '' : ' × ' + show(outputs)) +
        ' =',
    );
    put(
      'volume',
      training ? plural(volume, 'video', 'videos', c.videos) : plural(volume, 'file', 'files', c.files),
    );
    put(
      'detail',
      training
        ? show(videoMinutes) + ' min · ' + c.tokens + ' ' + show(before.tokens) + ' → ' + show(after.tokens)
        : pdfs
          ? plural(pdfs, 'PDF', 'PDFs', 'PDF') +
            ' · ' +
            plural(pages, 'page', 'pages', c.pages) +
            (volume > pdfs
              ? ' · ' + plural(volume - pdfs, 'supporting asset', 'supporting assets', c.support)
              : '')
          : '',
    );
    sheet.toggleAttribute('data-extra', change < 0);
    output('delta').dataset.length =
      delta.length > 11 ? 'huge' : delta.length > 7 ? 'long' : delta.length > 5 ? 'medium' : 'short';
    put('delta', delta);
    const direction = (v: number) => (v > 0 ? c.saved : v < 0 ? c.extra : 'Δ');
    put(
      'label',
      english
        ? training
          ? hours > 0
            ? 'Hours saved'
            : hours < 0
              ? 'Extra hours'
              : 'Change in hours'
          : tokens > 0
            ? 'AI tokens saved'
            : tokens < 0
              ? 'Extra AI tokens'
              : 'Change in AI tokens'
        : unit + (training ? ' (h)' : '') + ' · ' + direction(change),
    );
    put('ratio', ratio);
    dial.hidden = !base || ratio.length > 7;
    dial.style.setProperty('--share', Math.min(100, share) + '%');
    const captions = form.querySelectorAll<HTMLElement>('[data-caption]');
    const bars = form.querySelectorAll<HTMLElement>('.ed-track div');
    const metrics = [before, after].map((v) => (training ? v.hours : v.tokens));
    [before, after].forEach((v, i) => {
      const w = i ? z : a;
      const side = i ? 'b-' : 'a-';
      const name = i ? 'Lolly' : c.today;
      captions[i]!.textContent =
        name +
        ' · ' +
        (training
          ? duration(v.hours)
          : w.calls + w.retries === 0
            ? '0 × ' + c.call
            : reuse[i]
              ? c.shared
              : c.perFile);
      put('total' + i, training ? (priced ? money(v.cost) : '') : show(v.tokens));
      bars[i]!.style.width = (metrics[i]! / (Math.max(...metrics) || 1)) * 100 + '%';
      put(side + 'hours', show(v.hours));
      put(side + 'tokens', show(v.tokens));
      put(side + 'accepted', show(v.accepted));
      put(side + 'perFile', v.perFile === null ? '—' : show(v.perFile));
      put(side + 'modelCost', modelPriced ? money(v.modelCost) : '—');
      put(side + 'cost', priced ? money(v.cost) : '—');
      put(side + 'unitCost', priced && v.unitCost !== null ? money(v.unitCost) : '—');
    });
    put(
      'scope',
      !comparable
        ? c.unequal
        : training
          ? c.example +
            ' · ' +
            c.edit +
            ' + ' +
            c.sync +
            ' ' +
            show(a.edit) +
            ' → ' +
            show(z.edit) +
            ' min/min'
          : c.example +
            ' · ' +
            (a.output === z.output && !before.input && !after.input
              ? show(a.output) + ' ' + (english ? 'output tokens' : c.output) + ' / ' + c.call
              : c.input + ' + ' + c.output),
    );
    put('effort', training && priced && comparable ? money(Math.abs(net)) : duration(Math.abs(hours)));
    put(
      'effortLabel',
      training && priced && comparable ? direction(net) + ' / ' + c.month : c.time + ' · ' + direction(hours),
    );
    put('setup', duration(b.setup));
    put('quality', show(after.accepted) + ' / ' + show(volume));
    output('money').hidden = !priced || !comparable;
    put(
      'money',
      !priced || !comparable
        ? ''
        : c.year +
            ' · ' +
            direction(year) +
            ' ' +
            money(Math.abs(year)) +
            (payback && payback > 0
              ? ' · ' + c.payback + ' ' + show(payback) + ' ' + (english ? 'mo' : c.month)
              : ''),
    );
  }

  const sync = Array.from(form.querySelectorAll<HTMLElement>('.ed-scrub'), (el) => scrubber(el, update));
  function preset(resetSetup = true) {
    if (!form) return;
    const scenario = mode();
    const training = video();
    const [, people, setup, admin, text] = scenarios[scenario]!;
    const group = control('people').closest<HTMLElement>('.ed-scrub')!;
    if (!scenario || group.hidden) control('people').value = String(people);
    group.hidden = scenario === 0;
    form.querySelector<HTMLElement>('.ed-work')!.hidden = scenario < 2;
    for (const block of form.querySelectorAll<HTMLElement>('[data-kind]')) {
      block.hidden = block.dataset.kind !== (training ? 'video' : 'story');
      for (const el of block.querySelectorAll<HTMLInputElement>('input,select,button'))
        el.disabled = block.hidden;
    }
    root.querySelector('#edition-title')!.textContent = training ? c.videoTitle : c.heading;
    for (const [name, label] of [
      [
        'stories',
        (training ? (english ? 'Lessons' : c.lesson) : c.cases) +
          (scenario ? ' / ' + (english ? 'person' : c.people) : '') +
          ' / ' +
          c.month,
      ],
      ['languages', training ? c.targets : c.languages],
    ] as const) {
      const slider = control(name).closest('.ed-scrub')!;
      slider.querySelector('label')!.textContent = label;
      for (const input of slider.querySelectorAll('input')) input.setAttribute('aria-label', label);
      for (const btn of slider.querySelectorAll('button'))
        btn.setAttribute('aria-label', (btn.dataset.step === '-1' ? '− ' : '+ ') + label);
    }
    if (resetSetup) {
      control('setup').value = String(setup);
      control('admin').value = String(admin);
    }
    put('scenario', english ? text : c.limit);
    for (const resetRange of sync) resetRange();
    update();
  }
  form.oninput = (e) => {
    if (e.target instanceof form.ownerDocument.defaultView!.HTMLInputElement && e.target.type === 'radio')
      preset(e.target.name !== 'kind');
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
      'Lolly · ' + c.monthly,
      c.limit,
      video() ? c.videoNote : c.storyNote,
      'https://lolly.tools/info/#savings',
      ...Array.from(form.querySelectorAll<HTMLInputElement>('input[type=radio]:checked'))
        .filter((el) => el.name !== 'instance' || mode() >= 2)
        .map((el) => el.parentElement!.textContent!),
    ];
    for (const el of form.querySelectorAll<HTMLInputElement>('input[type=number]:enabled')) {
      lines.push(el.getAttribute('aria-label') + ' · ' + el.value);
    }
    if (!video()) {
      lines.push(
        c.outputs +
          ' · ' +
          Array.from(form.querySelectorAll('.ed-formats input:checked'), (el) =>
            el.parentElement!.textContent!.trim(),
          ).join(', '),
      );
      lines.push(
        c.draft +
          ' · ' +
          Array.from(form.querySelectorAll('select'), (el) => el.selectedOptions[0]!.textContent).join(' / '),
      );
    }
    lines.push(
      output('factors').textContent + ' ' + output('volume').textContent,
      output('detail').textContent!,
      output('label').textContent + ' · ' + output('delta').textContent,
      c.today + ' / Lolly',
    );
    for (const row of settings.querySelectorAll('.ed-breakdown tbody tr'))
      lines.push(Array.from(row.children, (el) => el.textContent).join(' / '));
    lines.push(
      output('effortLabel').textContent + ' · ' + output('effort').textContent,
      output('money').textContent!,
    );
    downloadText('lolly-estimate.txt', lines.join('\n'));
  };
  preset();
  form.hidden = false;
}

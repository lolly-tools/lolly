// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { formLanding } from '../docs/form.ts';
import { LANG_META } from '../engine/src/lang.ts';
import { productionSection } from '../docs/production-section.ts';
import { mountCalculator } from '../shells/web/src/lib/production-calculator.ts';
import { expandCampaignBom } from '../engine/src/campaign-bom.ts';
import { festivalPlan } from '../shells/web/src/lib/campaign-example.ts';
import {
  estimate,
  fields,
  formats,
  outputMix,
  rows,
  type Budget,
  type Workflow,
} from '../shells/web/src/lib/production-estimate.ts';

const campaign = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v[1]])) as Budget;
const budget = { ...campaign, languages: 1 };
const workflow = (i: 1 | 2) =>
  Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, v[i]])) as Workflow;
const a = { ...workflow(1), output: 72 },
  b = { ...workflow(2), output: 4 };

test('count whole deliverables separately from localised drafts', () => {
  const formatsPerStory = outputMix(campaign, [...formats]);
  const result = estimate(campaign, workflow(1), workflow(2), formatsPerStory);
  assert.equal(result.volume, 480);
  assert.equal(result.before.tokens, 480000);
  assert.equal(result.after.tokens, 80000);
  assert.equal(estimate(campaign, workflow(1), workflow(2), formatsPerStory, [true, true]).tokens, 0);
  const onlyPDF = estimate(budget, workflow(1), workflow(2), outputMix(budget, [formats[0]]));
  assert.equal(onlyPDF.volume, 10);
  assert.equal(onlyPDF.tokens, 0);
  assert.equal(onlyPDF.pages, 120);
  assert.equal(onlyPDF.hours, 4.5);
  assert.equal(result.pages, 960);
  assert.equal(result.pdfs, 80);
  assert.equal(result.hours, 56);
  const social = outputMix({ ...campaign, sizes: 12 }, [formats[1]]);
  assert.deepEqual(social, { outputs: 12, pagesPerStory: 0 });
});

test('the ten-card example compares output only and permits a zero-call baseline', () => {
  const result = estimate(budget, a, b);
  assert.equal(result.before.tokens, 720);
  assert.equal(result.after.tokens, 40);
  assert.equal(result.hours, 0.5);
  assert.equal(result.tokens, 680);
  assert.equal(estimate(budget, { ...a, calls: 0 }, b).tokens, -40);
  assert.equal(estimate(budget, { ...a, calls: 0 }, { ...b, calls: 0 }).tokens, 0);
});

test('count failed attempts, fixed overhead and partial batch calls without crediting rejected files', () => {
  const r = estimate(budget, a, { ...b, input: 30, context: 10, calls: 0.2, retries: 0.1, pass: 50 });
  assert.ok(Math.abs(r.after.tokens - 112) < 1e-8);
  assert.ok(Math.abs(r.after.perFile! - 22.4) < 1e-8);
  assert.equal(r.comparable, false);
  const failed = estimate(budget, a, { ...b, pass: 0 });
  assert.equal(failed.after.perFile, null);
  assert.equal(failed.after.unitCost, null);
});

test('one-time costs stay separate and Work provisioning does not affect token usage', () => {
  const r = estimate({ ...budget, rate: 60, hosting: 10, people: 4, admin: 1 }, a, b);
  assert.equal(r.net, 50);
  assert.equal(r.year, 570);
  assert.equal(r.payback, 0.6);
  assert.equal(r.tokens, 4 * 680);
  assert.equal(estimate({ ...budget, hosting: 10 }, a, b).payback, null);
  assert.equal(
    estimate({ ...budget, inputPrice: 1, outputPrice: 2 }, { ...a, input: 10 }, b).before.modelCost,
    1540 / 1e6,
  );
});

test('every downloadable Work path matches its actual BOM cell, without rendering', async () => {
  for (const [v, n] of [
    [1, 1],
    [10, 12],
    [20, 20],
  ] as const) {
    const { bom, paths } = festivalPlan(v, n);
    const { cells } = await expandCampaignBom(bom);
    assert.equal(cells.length, v * n);
    assert.equal(new Set(paths).size, cells.length);
    assert.deepEqual(
      paths,
      cells.map((c) => '/render/qr-code.svg?' + new URLSearchParams({ url: String(c.values.url) })),
    );
  }
});

test('the campaign guide contains an executable two-cell example', async () => {
  const guide = readFileSync(new URL('../docs/content-factory.md', import.meta.url), 'utf8');
  const sample = guide.split('### Plan before rendering')[1]!.split('```json')[1]!.split('```')[0]!;
  const { cells } = await expandCampaignBom(JSON.parse(sample));
  assert.equal(cells.length, 2);
  assert.match(String(cells[1]!.values.url), /utm_source=ticket/);
});

test('landing tools start closed and the on-demand planner belongs to Lolly Work', () => {
  const { window } = new JSDOM(
    formLanding(
      '',
      (slug) => slug,
      LANG_META.en,
      '/',
      JSON.parse(readFileSync(new URL('../docs/site/form.json', import.meta.url), 'utf8')),
      JSON.parse(readFileSync(new URL('../docs/site/production.json', import.meta.url), 'utf8')),
    ),
  );
  const root = window.document.querySelector<HTMLElement>('.form-page')!;
  const planner = root.querySelector<HTMLDetailsElement>('#work details#on-demand')!;
  const savings = root.querySelector<HTMLDetailsElement>('details#savings')!;
  const checks = root.querySelector<HTMLDetailsElement>('details#proofs')!;
  mountCalculator(root);
  // Search records and existing inbound links target these heading IDs.
  assert.deepEqual(
    [savings, checks, planner].map((fold) => fold.querySelector('summary h2')?.id),
    ['edition-title', 'proof-title', 'ed-plan-title'],
  );
  for (const fold of [planner, savings, checks]) assert.equal(fold.open, false);
  assert.equal(root.querySelectorAll('#on-demand').length, 1);
  const toggle = () => planner.querySelector('summary')!.click();
  toggle();
  const counts = () => Array.from(planner.querySelectorAll('[role=status] b'), (el) => el.textContent);
  assert.deepEqual(counts(), ['120', '12', '108']);
  const demand = planner.querySelector<HTMLInputElement>('input[type=range][min="0"]')!;
  demand.value = '35';
  demand.dispatchEvent(new window.Event('input'));
  toggle();
  assert.equal(planner.open, false);
  toggle();
  assert.deepEqual(counts(), ['120', '35', '85']);
  assert.equal(planner.querySelectorAll('.printed').length, 35);
  assert.ok(planner.open && !savings.open && !checks.open);
  window.close();
});

test('calculator controls keep volume, time and token use independent across scenarios', async () => {
  const { window } = new JSDOM(
    productionSection(
      JSON.parse(readFileSync(new URL('../docs/site/production.json', import.meta.url), 'utf8')),
      (slug) => slug,
      'en',
    ),
  );
  const root = window.document.body;
  mountCalculator(root);
  const form = root.querySelector('form')!;
  const input = (name: string) => form.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
  const set = (name: string, value: string) => {
    input(name).value = value;
    input(name).dispatchEvent(new window.Event('input', { bubbles: true }));
  };
  const result = (name: string) => form.querySelector(`[data-result="${name}"]`)!.textContent;
  const report = form.querySelector<HTMLButtonElement>('[data-report]')!;
  assert.equal(form.hidden, false);
  assert.equal(result('detail'), '80 PDFs · 960 pages · 400 supporting assets');
  assert.equal(result('delta'), '400,000');
  set('languages', '1');
  for (const key of ['social', 'deck', 'banner']) input(key).click();
  assert.equal(result('detail'), '10 PDFs · 120 pages');
  assert.equal(result('delta'), '0');
  set('pages', '24');
  assert.equal(result('detail'), '10 PDFs · 240 pages');
  assert.equal(result('effort'), '8.5 h');
  input('pdf').click();
  assert.equal(report.disabled, true);
  form.reset();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(report.disabled, false);
  assert.equal(result('volume'), '480 files');
  form.querySelector<HTMLInputElement>('input[name=audience][value="2"]')!.click();
  assert.equal(result('volume'), '2,400 files');
  assert.equal(result('setup'), '2 h');
  form.querySelector<HTMLInputElement>('input[name=instance][value="1"]')!.click();
  assert.equal(result('setup'), '16 h');
  set('unitA', 'localized');
  assert.equal(result('delta'), '0');
  set('callsA', '0');
  assert.equal(result('label'), 'Extra AI tokens');
  form.querySelector<HTMLInputElement>('input[name=kind][value="1"]')!.click();
  assert.equal(result('volume'), '400 videos');
  assert.match(result('detail')!, /2,000 min/);
  assert.equal(result('setup'), '16 h');
  set('editB', '8');
  assert.equal(result('label'), 'Extra hours');
  set('passB', '101');
  assert.equal(report.disabled, true);
  window.close();
});

test('localising approved lessons can save editing time with equal AI use', () => {
  const run = (edit: number) =>
    estimate(
      { ...campaign, rate: 60 },
      workflow(1),
      { ...workflow(2), edit },
      outputMix(campaign, []),
      [false, true],
      true,
    );
  const v = run(3);
  assert.equal(v.volume, 80);
  assert.equal(v.pages, 0);
  assert.equal(v.videoMinutes, 400);
  assert.equal(v.before.tokens, 80000);
  assert.equal(v.tokens, 0);
  assert.equal(v.before.hours, 100);
  assert.equal(Math.round(v.hours * 60), 2000);
  assert.equal(Math.round(v.net), 2000);
  assert.equal(Math.round(v.year), 23970);
  assert.equal(run(8).hours, 0);
  assert.equal(run(8).net, 0);
  assert.ok(run(10).net < 0);
});

// SPDX-License-Identifier: MPL-2.0
// Both the static landing page and the browser read these examples.
export const scenarios = [
  ['Individual', 1, 0.5, 0, 'Pick a design, check one proof and reuse it in Batch. No account needed.'],
  [
    'Team without Work',
    5,
    2,
    1,
    'Share the template and design system. Agree who circulates changes and checks versions.',
  ],
  [
    'Existing Lolly Work',
    5,
    2,
    1,
    'Use your existing instance. Assign access, publish the template and agree who approves exceptions.',
  ],
  [
    'New Lolly Work',
    5,
    16,
    3,
    'Include installation, identity, storage and a restore test. Budget for ongoing operations and upgrades.',
  ],
] as const;

export const fields = {
  people: ['People', 1, 1],
  stories: ['Customer stories per person each month', 10, 1],
  languages: ['Languages', 8, 1],
  duration: ['Minutes per lesson', 5, 1],
  pages: ['Pages per PDF', 12, 1],
  sizes: ['Social sizes', 3, 1],
  setup: ['One-off setup hours', 0.5, 0],
  admin: ['Admin hours / month', 0, 0],
  inputPrice: ['USD / million input tokens', 0, 0],
  outputPrice: ['USD / million output tokens', 0, 0],
  rate: ['USD / person-hour', 0, 0],
  hosting: ['Extra hosting USD / month', 0, 0],
} as const;
export const rows = {
  input: ['Input tokens / call', 0, 0],
  output: ['Output tokens / call', 1000, 1000],
  calls: ['First calls / draft', 1, 1],
  retries: ['Extra calls / draft', 0, 0],
  context: ['Extra input tokens / month', 0, 0],
  translation: ['Translation min / video min', 3, 3],
  voice: ['Narration min / video min', 2, 2],
  edit: ['Editing and timing min / video min', 8, 3],
  videoReview: ['Review min / video min', 2, 2],
  minutes: ['Production min / file', 5, 2],
  pageMinutes: ['Extra min / PDF page', 3, 1],
  review: ['Review minutes / file', 1, 1],
  pass: ['Accepted files (%)', 100, 100],
  fees: ['Other fees USD / month', 0, 0],
} as const;
export type Budget = Record<keyof typeof fields, number>;
export type Workflow = Record<keyof typeof rows, number>;

export const formats = [
  ['pdf', 'PDF', 1, 'Multi-page customer reference PDF'],
  ['social', 'Social', fields.sizes[1], 'Social graphics in multiple sizes'],
  ['deck', 'Deck', 1, 'Presentation deck'],
  ['banner', 'Banner', 1, 'Email banner'],
] as const;

export function outputMix(b: Budget, active: (typeof formats)[number][]) {
  const outputs = active.reduce((sum, [key, , count]) => sum + (key === 'social' ? b.sizes : count), 0);
  const pagesPerStory = active.some(([key]) => key === 'pdf') ? b.pages : 0;
  return { outputs, pagesPerStory };
}

export function estimate(
  b: Budget,
  current: Workflow,
  proposed: Workflow,
  { outputs, pagesPerStory } = { outputs: 1, pagesPerStory: 0 },
  draftOnce = [false, true],
  training = false,
) {
  const localized = b.people * b.stories * b.languages;
  const volume = localized * (training ? 1 : outputs);
  const pages = training ? 0 : localized * pagesPerStory;
  const videoMinutes = training ? localized * b.duration : 0;
  const calculate = (w: Workflow, admin: number, hosting: number, reuse: boolean) => {
    const calls = (reuse ? localized : volume) * (w.calls + w.retries);
    const input = calls * w.input + w.context;
    const output = calls * w.output;
    const tokens = input + output;
    const accepted = (volume * w.pass) / 100;
    // Both paths start from an approved master. Count localisation and QA on every cut.
    const labourMinutes = training
      ? videoMinutes * (w.translation + w.voice + w.edit + w.videoReview)
      : volume * (w.minutes + w.review) + pages * w.pageMinutes;
    const hours = labourMinutes / 60 + admin;
    const modelCost = (input * b.inputPrice + output * b.outputPrice) / 1e6;
    const cost = modelCost + hours * b.rate + hosting + w.fees;
    return {
      input,
      output,
      tokens,
      accepted,
      hours,
      modelCost,
      cost,
      perFile: accepted ? tokens / accepted : null,
      unitCost: accepted ? cost / accepted : null,
    };
  };
  const before = calculate(current, 0, 0, draftOnce[0]!);
  const after = calculate(proposed, b.admin, b.hosting, draftOnce[1]!);
  const hours = before.hours - after.hours;
  const net = before.cost - after.cost;
  const investment = b.setup * b.rate;
  return {
    volume,
    pages,
    videoMinutes,
    pdfs: pages ? localized : 0,
    before,
    after,
    hours,
    net,
    year: 12 * net - investment,
    payback: net > 0 ? investment / net : null,
    tokens: before.tokens - after.tokens,
    comparable: before.accepted === after.accepted && after.accepted > 0,
  };
}

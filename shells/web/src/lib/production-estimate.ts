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
  files: ['Files per person each month', 10, 1],
  setup: ['One-off setup hours', 0.5, 0],
  admin: ['Admin hours / month', 0, 0],
  inputPrice: ['USD / million input tokens', 0, 0],
  outputPrice: ['USD / million output tokens', 0, 0],
  rate: ['USD / person-hour', 0, 0],
  hosting: ['Extra hosting USD / month', 0, 0],
} as const;
export const rows = {
  input: ['Input tokens / call', 0, 0],
  output: ['Output tokens / call', 72, 4],
  calls: ['First calls / file', 1, 1],
  retries: ['Extra calls / file', 0, 0],
  context: ['Extra input tokens / month', 0, 0],
  minutes: ['Making minutes / file', 5, 2],
  review: ['Review minutes / file', 1, 1],
  pass: ['Accepted files (%)', 100, 100],
  fees: ['Other fees USD / month', 0, 0],
} as const;
export type Budget = Record<keyof typeof fields, number>;
export type Workflow = Record<keyof typeof rows, number>;

export function estimate(b: Budget, current: Workflow, proposed: Workflow) {
  const volume = b.people * b.files;
  const calculate = (w: Workflow, admin: number, hosting: number) => {
    const calls = volume * (w.calls + w.retries);
    const input = calls * w.input + w.context;
    const output = calls * w.output;
    const tokens = input + output;
    const accepted = (volume * w.pass) / 100;
    const hours = (volume * (w.minutes + w.review)) / 60 + admin;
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
  const before = calculate(current, 0, 0);
  const after = calculate(proposed, b.admin, b.hosting);
  const hours = before.hours - after.hours;
  const net = before.cost - after.cost;
  const investment = b.setup * b.rate;
  return {
    volume,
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

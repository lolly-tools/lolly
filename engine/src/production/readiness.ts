// SPDX-License-Identifier: MPL-2.0
/** Destination checks for a specific rendition, with separate author observations and reversible layout previews. */
import { extractObjectText, validateConstraints, validateOperations, type ConstrainedObject, type ProtectionConstraintV1 } from '../what-stays.ts';
import type { ProductionReport } from './types.ts';

export type Target = 'print' | 'story' | 'document';
export type Remedy = 'contrast' | 'rtl';
export interface Observation {
  rule: string;
  objectId?: string;
  evidence: string;
  pass?: boolean;
  mandatory?: boolean;
  remedy?: Remedy;
}
export interface ReadinessFinding {
  revision: string;
  target: Target;
  objectId: string;
  objectName: string;
  rule: string;
  severity: 'error' | 'warn' | 'info';
  category: 'policy-block' | 'advice' | 'check-not-run';
  source: 'machine' | 'human-review';
  evidence: string;
  remedies: Remedy[];
}
export interface Rendition {
  revision: string;
  target: Target;
  boxes?: ConstrainedObject[];
  textDocument?: unknown;
  observations?: Observation[];
  inheritedRequired?: readonly ProtectionConstraintV1[];
  policy?: ProductionReport;
  disabled?: readonly Remedy[];
  audio?: 'silent' | 'speech';
  captions?: boolean;
  transcript?: boolean;
  reducedMotion?: boolean;
  readingOrder?: string[];
  safe?: Record<string, boolean>;
}

const patches = {
  contrast: { fg: '#000000', bg: '#ffffff' },
  rtl: { textDirection: 'rtl' },
};

export function layoutPreview(input: Rendition, id: string, remedy: Remedy) {
  const boxes = input.boxes ?? [];
  const matches = boxes.filter(b => b.id === id);
  const box = matches[0];
  if (!id || !box || matches.length !== 1 || box.locked || box.hidden || box.kind !== 'text'
    || input.disabled?.includes(remedy)) return;
  const patch = patches[remedy];
  if (Object.entries(patch).every(([key, value]) => box[key] === value)) return;
  const result = validateOperations(boxes, [{ objectId: id, opId: remedy, action: 'update', patch }],
    { textDocument: input.textDocument, inheritedRequired: input.inheritedRequired });
  if (!result.valid || result.blockedOperations.length) return;
  return boxes.map(b => b === box ? { ...box, ...patch } : b);
}

export function readiness(input: Rendition) {
  const { target, revision, boxes, textDocument, policy } = input;
  if (!revision.trim()) throw new Error('Choose a revision before checking.');
  const machine: ReadinessFinding[] = [];
  const passed: string[] = [];
  const visible = boxes?.filter(b => !b.hidden) ?? [];
  const names = new Map(visible.map(b => [b.id, b.name || b.id]));
  let blocked = false;
  function check({ rule, objectId = '', evidence, mandatory, pass, remedy }: Observation) {
    if (pass === true) { passed.push(objectId ? rule + ' / ' + objectId : rule); return; }
    if (mandatory) blocked = true;
    const unknown = pass !== false;
    const supported = !unknown && remedy && !input.disabled?.includes(remedy)
      && layoutPreview(input, objectId, remedy);
    machine.push({ target, revision, objectId, objectName: names.get(objectId) || objectId || 'Output',
      rule, evidence, source: 'machine', remedies: supported && remedy ? [remedy] : [],
      severity: mandatory ? 'error' : unknown ? 'info' : 'warn',
      category: unknown ? 'check-not-run' : mandatory ? 'policy-block' : 'advice' });
  }
  for (const c of policy?.checks ?? []) check({ rule: c.id, objectId: c.location, mandatory: true,
    pass: c.state === 'undetermined' ? undefined : c.state === 'pass', evidence: c.reason });
  for (const o of input.observations ?? []) check(o);
  if (!boxes) check({ rule: 'layers', evidence: 'Layer data unavailable.' });
  else {
    const constraints = validateConstraints(boxes, input.inheritedRequired, { stage: 'render', textDocument });
    for (const f of constraints.findings) check({ rule: f.code, objectId: f.objectId,
      evidence: f.message, mandatory: f.code === 'unknown-preserved' ? f.tier === 'required' : f.blocking,
      pass: f.code === 'unknown-preserved' ? undefined : false });
  }
  if (target === 'print') {
    for (const rule of ['bleed', 'image DPI', 'fonts', 'overflow']) {
      if (!input.observations?.some(o => o.rule === rule)) check({ rule, evidence: 'No measurement available.' });
    }
  }
  if (target === 'story') {
    for (const b of visible.filter(b => b.kind === 'text' || b.role === 'logo')) {
      check({ rule: 'safe area', objectId: b.id, pass: Object.hasOwn(input.safe ?? {}, b.id) ? input.safe?.[b.id] : undefined,
        evidence: 'Keep important content inside the story guides to avoid player controls.' });
    }
    if (!input.audio) check({ rule: 'speech', evidence: 'Speech unknown. Check captions and transcript.' });
    if (input.audio === 'silent') passed.push('No speech captions required for silent content');
    if (input.audio === 'speech') {
      check({ rule: 'captions', pass: input.captions, evidence: 'Provide timed captions for speech.' });
      check({ rule: 'transcript', pass: input.transcript, evidence: 'Include a transcript for readers.' });
    }
    check({ rule: 'reduced motion', pass: input.reducedMotion, evidence: 'Offer a still reading version.' });
  }
  if (target === 'document') {
    const content = visible.filter(b => ['text', 'image'].includes(b.kind ?? ''));
    const order = input.readingOrder;
    const ids = new Set(order);
    const heading = content.find(b => ['title', 'heading'].includes(b.role ?? ''));
    const body = content.find(b => b.role === 'body');
    if (order && heading && body && ids.has(heading.id) && ids.has(body.id)) {
      check({ rule: 'heading order', objectId: heading.id, pass: order.indexOf(heading.id) < order.indexOf(body.id),
        evidence: 'The body comes before the heading. Check the reading sequence.' });
    }
    check({ rule: 'reading order', pass: !order || !content.length ? undefined :
      order.length === content.length && ids.size === order.length && content.every(b => ids.has(b.id)) && new Set(content.map(b => b.id)).size === content.length,
      evidence: 'Check that each layer occurs once and headings precede related text.' });
    if (!input.observations?.some(o => o.rule === 'contrast')) check({ rule: 'contrast', evidence: 'No colour measurement available.' });
    for (const b of content) {
      if (b.kind === 'image') check({ rule: 'alternative text', objectId: b.id,
        pass: Boolean([b.altText, b.alt].some(value => typeof value === 'string' && value.trim())) || b.decorative === true,
        evidence: 'Describe the image or confirm that the image is decorative.' });
      if (b.kind === 'text' && ['title', 'heading', 'subtitle'].includes(b.role ?? '') &&
        /^[^\p{L}]*[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(extractObjectText(b, textDocument))) {
        check({ rule: 'RTL heading', objectId: b.id, pass: b.textDirection === 'rtl',
          evidence: 'Check right-to-left punctuation and number placement.', remedy: 'rtl' });
      }
    }
  }
  return { revision, target, blocked, machine, passed, reportSha256: policy?.reportSha256,
    human: [] as ReadinessFinding[] };
}

// SPDX-License-Identifier: MPL-2.0
/**
 * Chat edits: one plain instruction ("make the heading Bunyapine") read against a
 * description of the open piece, giving typed actions, one short question or a refusal.
 *
 * There is no model here and nothing is applied. The caller describes the piece, applies
 * the actions as one undo step and says what changed. The action list is closed and
 * holds no path and no free-form edit. A command of several parts gives every action or
 * none. The grammar is English; the names of layers, inputs, options and colours are
 * whatever the caller passes, so names in another language match, and a sentence in
 * another language is not understood and changes nothing.
 */
import { editNames, type EditName, type NameMatch } from './edit-names.ts';
import { hexToOklch } from './brand-derive.ts';
import { nearestBrandColor } from './brand-map.ts';
import { designClause } from './chat-edits-design.ts';
import { toolClause } from './chat-edits-tool.ts';
import { FILLER, PRONOUNS, canon, findColour, isDate, isPartNoun, isQuestion, nameWords, say, stem, stripCourtesy, tokenise, wordsOf } from './chat-edits-words.ts';
import type { ChatToken } from './chat-edits-words.ts';
import { NAMED_COLORS } from './css-color.ts';

export interface ChatColour {
  name: string;
  /** `#rrggbb`. */
  value: string;
  /** What a person calls the colour, when `name` is only its value. */
  spoken?: string;
}
export interface ChatAsset { id: string; name: string }
export type ChatAlign = 'left' | 'center' | 'right';

export interface ChatLayer {
  id: string;
  name: string;
  /** Other words for the layer: its role, its kind. */
  aliases?: string[];
  kind: 'text' | 'image' | 'shape' | 'other';
  /** A shape's fill or a text layer's own colour, `#rrggbb`. */
  fill?: string;
  /** The words, for a text layer and for a shape that holds text. */
  text?: string;
  size?: number;
  align?: ChatAlign;
  visible: boolean;
  asset?: string;
  /** Why the layer may not change; true when no reason is known. */
  locked?: string | true;
  /** Set for the page's own ground, which has a colour and nothing else. */
  ground?: boolean;
}
export interface ChatDesign {
  kind: 'design';
  layers: ChatLayer[];
  selected: string[];
  palette: ChatColour[];
  assets?: ChatAsset[];
  /** Colours outside the design system are not offered here. */
  brandOnly?: boolean;
  /** Optional brand type-scale sizes (px) offered by translate on out-of-range sizes. */
  typeScale?: number[];
}

export type ChatInputType = 'text' | 'longtext' | 'url' | 'number' | 'boolean' | 'select' | 'color' | 'date';
export interface ChatInput {
  id: string;
  label: string;
  /** The label in English, when `label` is in another language. */
  aliases?: string[];
  type: ChatInputType;
  value: unknown;
  options?: { value: string; label: string; aliases?: string[] }[];
  /** Profile and personal controls stay out of model suggestions. */
  personal?: boolean;
  min?: number;
  max?: number;
  maxLength?: number;
  locked?: string | true;
  brandOnly?: boolean;
}
export interface ChatTool {
  kind: 'tool';
  inputs: ChatInput[];
  palette: ChatColour[];
  /** Names outside the current scope prevent accidental retargeting.
   * Never include their values or put them in a prompt. */
  reserved?: EditName[];
}
export type ChatPiece = ChatDesign | ChatTool;

export type ChatAction =
  | { type: 'undo' }
  /** `part: 'text'` is the words of a shape that holds text; otherwise a shape's fill or a text layer's words. */
  | { type: 'set_colour'; layer: string; colour: string; part?: 'text' }
  | { type: 'set_text'; layer: string; text: string }
  | { type: 'set_size'; layer: string; size: number }
  | { type: 'scale'; layer: string; direction: 'bigger' | 'smaller' }
  | { type: 'set_align'; layer: string; align: ChatAlign }
  | { type: 'set_visible'; layer: string; visible: boolean }
  | { type: 'reorder'; layer: string; to: 'front' | 'back' | 'forward' | 'backward' }
  | { type: 'set_asset'; layer: string; asset: string }
  | { type: 'select'; layer: string }
  | { type: 'set_input'; input: string; value: string | number | boolean };

export interface ChatOption { id: string; label: string; detail?: string }
export interface ChatTranslateOffer {
  label: string;
  actions: ChatAction[];
  note?: string;
  far?: boolean;
}
export interface ChatEditContext {
  targetIds: string[];
  lastAction?: ChatAction;
}
export interface ChatQuestion {
  /** The id of this question, so an answer can be passed back in `answers`. */
  slot: string;
  code: 'which-one' | 'which-colour' | 'which-option' | 'which-words' | 'which-number' | 'which-meaning' | 'which-align' | 'which-asset' | 'part-of-text';
  /** The layer or input the question is about, or the word that was not found. */
  subject?: string;
  /** Set when the instruction named a part this piece does not have. */
  missing?: boolean;
  options: ChatOption[];
  /** For words or a number to type: the start of the instruction to finish. */
  prefill?: string;
}
export interface ChatRefusal {
  code: 'locked' | 'cannot' | 'not-here' | 'already' | 'range' | 'nothing' | 'everything' | 'negative' | 'too-long';
  subject?: string;
  reason?: string;
  min?: number;
  max?: number;
  translate?: ChatTranslateOffer[];
}
export type ChatPlan =
  /** `direct` is true for a plain instruction; "honey heading" alone could also be a search. */
  | { kind: 'actions'; actions: ChatAction[]; direct: boolean }
  | { kind: 'question'; question: ChatQuestion }
  | { kind: 'refusal'; refusal: ChatRefusal }
  /** Not read. `about` is true when it looks like an instruction about this piece. */
  | { kind: 'none'; about: boolean };

/** What one clause gives. `free` marks open-ended words, which may run past an "and". */
export type ClauseResult =
  | { actions: ChatAction[]; free?: boolean }
  | { question: ChatQuestion }
  | { refusal: ChatRefusal }
  | null;

/** What a clause knows of the one before. */
export interface ClauseContext {
  findInput?: (raw: string) => NameMatch<EditName>;
  src: string;
  answers: Readonly<Record<string, string>>;
  /** The layers or inputs the previous clause changed: what "it" means next. */
  last: string[];
  /** The previous action, repeated by a bare name in a list. Null after open-ended words. */
  repeat: ChatAction | null;
  /** Count one more reading of a part; false when the instruction has had enough. */
  spend(): boolean;
}

export const CHAT_TEXT_MAX = 4000;
export const CHAT_ACTIONS_MAX = 24;
export const MODEL_ACTIONS_MAX = 4;
const COMMAND_MAX = 2000;
const READINGS_MAX = 400;

const UNDO = /^(?:undo(?: (?:that|it|this|please|the last (?:change|edit|one|thing)|last (?:change|edit)|my last (?:change|edit)))?|(?:go|step) back(?: one)?|put (?:it|that|things|everything) back(?: (?:how|the way|as|like) it was)?|revert(?: (?:that|it|this|(?:the )?last (?:change|edit)))?|take (?:that|it) back)$/;
const NEGATIVE = /^(?:don't|dont|do not|never|please don't|stop)\b/;
const CANNOT = new Set(['export', 'download', 'save', 'print', 'send', 'email', 'mail', 'share', 'publish', 'post', 'upload', 'translate', 'draw', 'generate', 'duplicate', 'copy', 'crop', 'rotate', 'flip', 'record', 'schedule', 'import', 'open', 'add', 'insert']);
/** Parts of a piece that no action here adds or takes away. */
const STRUCTURE = new Set(['column', 'row', 'series', 'slide', 'page', 'layer', 'bullet', 'paragraph', 'section', 'artboard']);
const VERBS = new Set(['make', 'set', 'change', 'turn', 'switch', 'use', 'put', 'move', 'bring', 'hide', 'show', 'remove', 'delete', 'add', 'update', 'edit', 'replace', 'swap', 'paint', 'colour', 'recolour', 'align', 'centre', 'enlarge', 'shrink', 'increase', 'decrease', 'reduce', 'grow', 'write', 'rename', 'select', 'give', 'fill', 'bold', 'underline', 'animate', 'resize', 'sort', 'stack', 'emphasis', 'call', 'title', 'fix', 'take', 'get', 'drop', 'have']);
const COMPARES = new Set(['bigger', 'larger', 'smaller', 'wider', 'narrower', 'thicker', 'thinner', 'taller']);
const TELLING = new Set([...COMPARES, 'should', 'to', ':', '=', 'is', 'hidden', 'off', 'without', 'no', 'lose', 'unhide', 'reveal', 'centered', 'centred']);
const JOIN = new Set([',', ';', '.', 'and', 'then', 'also', 'plus', 'but', '&']);

/** Every layer or input an action list touches. */
export const touchedIds = (actions: readonly ChatAction[]): string[] =>
  [...new Set(actions.flatMap(a => ('layer' in a ? [a.layer] : 'input' in a ? [a.input] : [])))];

export function planChatEdit(command: string, piece: ChatPiece, answers: Readonly<Record<string, string>> = {}): ChatPlan {
  const none: ChatPlan = { kind: 'none', about: false };
  if (!command.trim() || command.length > COMMAND_MAX || isQuestion(command)) return none;
  const src = stripCourtesy(command.normalize('NFC'));
  const tokens = tokenise(src);
  while (tokens.at(-1)?.t === '.') tokens.pop();
  if (!tokens.length) return none;
  const all = say(tokens);
  if (UNDO.test(all)) return { kind: 'actions', actions: [{ type: 'undo' }], direct: true };
  const about = isAbout(tokens, piece);
  const direct = isInstruction(tokens);
  if (NEGATIVE.test(all)) return about ? { kind: 'refusal', refusal: { code: 'negative' } } : none;

  // Every "and" may end a clause, so an odd instruction has many readings. It stops rather than stall.
  let left = READINGS_MAX;
  const spend = (): boolean => left-- > 0;
  const clause = (part: ChatToken[], ctx: ClauseContext): ClauseResult => {
    if (!spend()) return null;
    return piece.kind === 'design' ? designClause(part, piece, ctx) : toolClause(part, piece, ctx);
  };
  const findInput = piece.kind === 'tool' ? editNames([...piece.inputs, ...(piece.reserved ?? [])]) : undefined;
  const read = sequence(tokens, 0, { src, answers, last: [], repeat: null, spend, findInput }, clause);
  if (left <= 0) return { kind: 'none', about };
  if (read && 'actions' in read) {
    // "make the heading red and blue" gives one thing two values.
    if (clashes(read.actions)) return { kind: 'none', about: true };
    const refusal = checkChatActions(piece, read.actions);
    if (refusal) {
      if (!direct) return none;
      const translate = translateRefusal(piece, read.actions, refusal);
      return { kind: 'refusal', refusal: translate.length ? { ...refusal, translate } : refusal };
    }
    return { kind: 'actions', actions: read.actions, direct };
  }
  if (!direct) return none;
  if (read && 'question' in read) return { kind: 'question', question: read.question };
  if (read) return { kind: 'refusal', refusal: read.refusal };
  if (about && CANNOT.has(tokens[0]!.t)) return { kind: 'refusal', refusal: { code: 'cannot' } };
  return { kind: 'none', about: about && isVerb(tokens[0]!.t) };
}

const isVerb = (w: string): boolean => VERBS.has(w) || VERBS.has(stem(w));

/** An instruction starts with a verb, compares, or says what something should be. */
const isInstruction = (tokens: readonly ChatToken[]): boolean =>
  isVerb(tokens[0]!.t) || CANNOT.has(tokens[0]!.t) || tokens.some((k, i) => TELLING.has(k.t) && (i > 0 || COMPARES.has(k.t) || k.t === 'no' || k.t === 'without' || k.t === 'lose' || k.t === 'unhide' || k.t === 'reveal'));

/** Whether the words name a part of this piece or point at one. */
function isAbout(tokens: readonly ChatToken[], piece: ChatPiece): boolean {
  const words = tokens.map(k => k.t);
  if (words.some(w => PRONOUNS.has(w) || w === 'everything' || STRUCTURE.has(stem(w)))) return true;
  const present = new Set<string>();
  for (const thing of piece.kind === 'design' ? piece.layers : piece.inputs) {
    const names = 'label' in thing ? [thing.label, ...(thing.aliases ?? [])] : [thing.name, ...(thing.aliases ?? [])];
    for (const n of names) for (const w of nameWords(n)) if (w.length > 2 && !FILLER.has(w)) present.add(canon(w));
  }
  return words.some(w => present.has(canon(w)));
}

/**
 * Read the instruction as clauses joined by a comma, "and" or "then". Open-ended words
 * run up to a join only when all that follows reads as further changes, so "Make it work,
 * then make it beautiful" stays one quotation.
 */
function sequence(tokens: ChatToken[], from: number, ctx: ClauseContext, clause: (part: ChatToken[], ctx: ClauseContext) => ClauseResult): ClauseResult {
  let start = from;
  while (start < tokens.length && JOIN.has(tokens[start]!.t)) start++;
  if (start >= tokens.length) return null;
  let doubt: { end: number } | null = null;
  let second: ClauseResult = null;
  // A question or refusal about the first part stands only when no longer reading works.
  let fallback: ClauseResult = null;
  for (let end = start + 1; end <= tokens.length; end++) {
    if (end < tokens.length && !JOIN.has(tokens[end]!.t)) continue;
    const here = clause(tokens.slice(start, end), ctx);
    if (!here) continue;
    if (end === tokens.length) {
      if (doubt && 'actions' in here && here.free) {
        const slot = `part-of-text@${start}`;
        const answer = ctx.answers[slot];
        if (answer === 'text') return here;
        const rest = wordsOf(ctx.src, tokens.slice(doubt.end));
        if (answer !== 'more') return { question: { slot, code: 'part-of-text', subject: rest, options: [{ id: 'text', label: rest }, { id: 'more', label: rest }] } };
        return second;
      }
      return here;
    }
    const isText = 'actions' in here && !!here.free;
    const done = 'actions' in here ? here.actions : [];
    const after = sequence(tokens, end, {
      ...ctx,
      last: done.length ? touchedIds(done) : ctx.last,
      repeat: isText ? null : done.at(-1) ?? null,
    }, clause);
    if (!after) continue;
    if (!('actions' in here)) { fallback ??= here; continue; }
    if ('actions' in after) return { actions: [...here.actions, ...after.actions], ...(after.free ? { free: true } : {}) };
    if (!isText) { fallback ??= after; continue; }
    if (!doubt) { doubt = { end }; second = after; }
  }
  return fallback;
}

/** Two different values for one property of one thing. */
function clashes(actions: readonly ChatAction[]): boolean {
  const seen = new Map<string, string>();
  return actions.some(a => {
    if (a.type === 'scale' || a.type === 'select') return false;
    const key = JSON.stringify([a.type, 'layer' in a ? a.layer : 'input' in a ? a.input : '', 'part' in a ? a.part : '']);
    const before = seen.get(key);
    seen.set(key, JSON.stringify(a));
    return before !== undefined && before !== JSON.stringify(a);
  });
}

const HEX6 = /^#[0-9a-f]{6}$/;

/**
 * The gate every action list passes, from the grammar or from a model: known targets,
 * values each one takes, nothing locked, and at least one real change.
 */
export function checkChatActions(piece: ChatPiece, actions: readonly ChatAction[]): ChatRefusal | null {
  if (!actions.length) return { code: 'nothing' };
  if (actions.length > CHAT_ACTIONS_MAX) return { code: 'too-long' };
  if (actions.length > 1 && actions.some(a => a.type === 'undo')) return { code: 'cannot', subject: 'undo' };
  const colourOk = (c: unknown, brandOnly: boolean | undefined): boolean =>
    typeof c === 'string' && (piece.palette.some(p => p.name === c) || (!brandOnly && HEX6.test(c)));
  let changes = 0;
  let subject: string | undefined;
  for (const a of actions) {
    if (a.type === 'undo') { changes++; continue; }
    if (a.type === 'set_input') {
      const input = piece.kind === 'tool' ? piece.inputs.find(i => i.id === a.input) : undefined;
      if (!input) return { code: 'not-here', subject: String(a.input) };
      if (input.locked) return { code: 'locked', subject: input.label, ...(input.locked === true ? {} : { reason: input.locked }) };
      const bad = checkValue(input, a.value, colourOk(a.value, input.brandOnly));
      if (bad) return bad;
      subject ??= input.label;
      const value = input.type === 'color' ? piece.palette.find(p => p.name === a.value)?.value ?? a.value : a.value;
      if (String(input.value ?? '').toLowerCase() !== String(value).toLowerCase() || (input.type !== 'color' && input.value !== value)) changes++;
      continue;
    }
    const layer = piece.kind === 'design' ? piece.layers.find(l => l.id === a.layer) : undefined;
    if (!layer) return { code: 'not-here', subject: String(a.layer) };
    if (a.type === 'select') { changes++; continue; }
    if (layer.locked) return { code: 'locked', subject: layer.name, ...(layer.locked === true ? {} : { reason: layer.locked }) };
    const cannot: ChatRefusal = { code: 'cannot', subject: layer.name };
    if (layer.ground && a.type !== 'set_colour') return cannot;
    subject ??= layer.name;
    switch (a.type) {
      case 'set_colour':
        if (layer.kind === 'image' || layer.kind === 'other' || !colourOk(a.colour, piece.kind === 'design' && piece.brandOnly)) return cannot;
        if (a.part !== undefined && (a.part !== 'text' || layer.text === undefined)) return cannot;
        changes++;
        break;
      case 'set_text':
        if (layer.text === undefined || typeof a.text !== 'string') return cannot;
        if (a.text.length > CHAT_TEXT_MAX) return { code: 'too-long' };
        if (a.text !== layer.text) changes++;
        break;
      case 'set_size':
        if (layer.text === undefined || !Number.isFinite(a.size)) return cannot;
        if (a.size < 4 || a.size > 800) return { code: 'range', subject: layer.name, min: 4, max: 800 };
        if (a.size !== layer.size) changes++;
        break;
      case 'scale':
        if (layer.text === undefined || (a.direction !== 'bigger' && a.direction !== 'smaller')) return cannot;
        changes++;
        break;
      case 'set_align':
        if (layer.text === undefined || !['left', 'center', 'right'].includes(a.align)) return cannot;
        if (a.align !== layer.align) changes++;
        break;
      case 'set_visible':
        if (typeof a.visible !== 'boolean') return cannot;
        if (a.visible !== layer.visible) changes++;
        break;
      case 'reorder':
        if (!['front', 'back', 'forward', 'backward'].includes(a.to)) return cannot;
        changes++;
        break;
      case 'set_asset':
        if (layer.kind !== 'image' || piece.kind !== 'design' || !piece.assets?.some(x => x.id === a.asset)) return cannot;
        if (a.asset !== layer.asset) changes++;
        break;
      default:
        return { code: 'cannot' };
    }
  }
  return changes ? null : { code: 'already', ...(subject === undefined ? {} : { subject }) };
}

function checkValue(input: ChatInput, value: unknown, colourFits: boolean): ChatRefusal | null {
  const bad: ChatRefusal = { code: 'cannot', subject: input.label };
  switch (input.type) {
    case 'boolean': return typeof value === 'boolean' ? null : bad;
    case 'select': return input.options?.some(o => o.value === value) ? null : bad;
    case 'color': return colourFits ? null : bad;
    case 'date': return typeof value === 'string' && isDate(value) ? null : bad;
    case 'number':
      if (typeof value !== 'number' || !Number.isFinite(value)) return bad;
      return value < (input.min ?? -Infinity) || value > (input.max ?? Infinity)
        ? { code: 'range', subject: input.label, ...(input.min === undefined ? {} : { min: input.min }), ...(input.max === undefined ? {} : { max: input.max }) } : null;
    case 'url': return typeof value === 'string' && /^https?:\/\/\S+$/i.test(value) && value.length <= CHAT_TEXT_MAX ? null : bad;
    default:
      if (typeof value !== 'string') return bad;
      return value.length > (input.maxLength ?? CHAT_TEXT_MAX) ? { code: 'too-long', subject: input.label } : null;
  }
}

/**
 * The JSON Schema a model is held to: the same closed list, limited to this piece's own
 * ids, options, colours and pictures. What comes back still passes `readChatActions`.
 */
export function chatActionSchema(piece: ChatPiece): Record<string, unknown> {
  const obj = (type: string, properties: Record<string, unknown> = {}) =>
    ({ type: 'object', properties: { type: { const: type }, ...properties }, required: ['type', ...Object.keys(properties)], additionalProperties: false });
  const oneOf = (values: readonly string[]) => ({ type: 'string', enum: [...values] });
  const colour = oneOf(piece.palette.map(p => p.name));
  const kinds: unknown[] = [];
  if (piece.kind === 'design') {
    const open = piece.layers.filter(l => !l.locked);
    const add = (layers: ChatLayer[], type: string, properties: Record<string, unknown>) => {
      if (layers.length) kinds.push(obj(type, { layer: oneOf(layers.map(l => l.id)), ...properties }));
    };
    const texts = open.filter(l => l.text !== undefined);
    const free = open.filter(l => !l.ground);
    if (piece.palette.length) add(open.filter(l => l.kind === 'text' || l.kind === 'shape'), 'set_colour', { colour });
    add(texts, 'set_text', { text: { type: 'string', maxLength: CHAT_TEXT_MAX } });
    add(texts, 'set_size', { size: { type: 'number', minimum: 4, maximum: 800 } });
    add(texts, 'scale', { direction: oneOf(['bigger', 'smaller']) });
    add(texts, 'set_align', { align: oneOf(['left', 'center', 'right']) });
    add(free, 'set_visible', { visible: { type: 'boolean' } });
    add(free, 'reorder', { to: oneOf(['front', 'back', 'forward', 'backward']) });
    if (piece.assets?.length) add(open.filter(l => l.kind === 'image'), 'set_asset', { asset: oneOf(piece.assets.map(x => x.id)) });
  } else {
    for (const i of piece.inputs) {
      if (i.locked || i.personal || (i.type === 'color' && !piece.palette.length)) continue;
      const value = i.type === 'select' ? oneOf((i.options ?? []).map(o => o.value))
        : i.type === 'boolean' ? { type: 'boolean' }
          : i.type === 'number' ? { type: 'number', ...(i.min === undefined ? {} : { minimum: i.min }), ...(i.max === undefined ? {} : { maximum: i.max }) }
            : i.type === 'color' ? colour : { type: 'string', maxLength: i.maxLength ?? CHAT_TEXT_MAX };
      kinds.push(obj('set_input', { input: { const: i.id }, value }));
    }
  }
  return {
    type: 'object',
    properties: { actions: { type: 'array', minItems: 0, maxItems: MODEL_ACTIONS_MAX, items: { anyOf: kinds } } },
    required: ['actions'],
    additionalProperties: false,
  };
}

const SHAPES: Record<string, readonly string[]> = {
  set_colour: ['layer', 'colour'], set_text: ['layer', 'text'], set_size: ['layer', 'size'], scale: ['layer', 'direction'],
  set_align: ['layer', 'align'], set_visible: ['layer', 'visible'], reorder: ['layer', 'to'], set_asset: ['layer', 'asset'], set_input: ['input', 'value'],
};

/** Actions from outside the grammar, or null when any part is not on the closed list. */
export function readChatActions(piece: ChatPiece, raw: unknown): ChatAction[] | null {
  if (!raw || typeof raw !== 'object' || !('actions' in raw) || Object.keys(raw).length !== 1 || !Object.hasOwn(raw, 'actions')) return null;
  const list = raw.actions;
  if (!Array.isArray(list) || !list.length || list.length > MODEL_ACTIONS_MAX) return null;
  const seen = new Set<string>();
  for (const a of list) {
    if (!a || typeof a !== 'object' || typeof a.type !== 'string') return null;
    const type = a.type;
    if (!Object.hasOwn(SHAPES, type)) return null;
    const allowed = ['type', ...SHAPES[type]!];
    const keys = Object.keys(a);
    if (keys.length !== allowed.length || keys.some(k => !allowed.includes(k))) return null;
    if (type === 'set_input' && piece.kind === 'tool' && piece.inputs.some(i => i.id === a.input && i.personal)) return null;
    const id = type === 'set_input' ? a.input : a.layer;
    if (typeof id !== 'string') return null;
    const target = JSON.stringify([type, id]);
    if (seen.has(target)) return null;
    seen.add(target);
  }
  const actions = list as ChatAction[];
  return checkChatActions(piece, actions) ? null : actions;
}

/** Whether a word is a part a piece could have, for "there is no photo here". */
export const namesAPart = (words: readonly string[]): string | null => words.find(isPartNoun) ?? null;

function cssHexOf(raw: string): string | null {
  const s = raw.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s)) return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  const packed = Object.hasOwn(NAMED_COLORS, s) && !['text', 'link', 'transparent'].includes(s) ? NAMED_COLORS[s] : undefined;
  return packed === undefined ? null : `#${packed.toString(16).padStart(6, '0')}`;
}

/** Nearest palette colour to a CSS name or hex using OKLab delta-E (brand-map.ts). */
export function nearestPaletteColour(raw: string, palette: readonly ChatColour[]): { colour: ChatColour; deltaE: number; far: boolean } | null {
  const hex = cssHexOf(raw);
  if (!hex || !palette.length) return null;
  const near = nearestBrandColor(hex, palette.map(p => ({ name: p.name, hex: p.value })));
  if (!near) return null;
  const colour = palette.find(p => p.name === near.name || p.value.toLowerCase() === near.hex.toLowerCase());
  return colour ? { colour, deltaE: near.deltaE, far: near.review } : null;
}

/** Turn a hard range or brand-only colour refusal into up to 2 explicit translate offers. */
export function translateRefusal(piece: ChatPiece, actions: readonly ChatAction[], refusal: ChatRefusal): ChatTranslateOffer[] {
  if (actions.length !== 1) return [];
  const a = actions[0]!;
  if (refusal.code === 'range' && a.type === 'set_size' && piece.kind === 'design') {
    const min = refusal.min ?? 4;
    const max = refusal.max ?? 800;
    const clamped = a.size < min ? min : max;
    const offers: ChatTranslateOffer[] = [{ label: `Use ${clamped}`, actions: [{ ...a, size: clamped }] }];
    const scale = (piece.typeScale ?? []).filter(n => n >= min && n <= max && n !== clamped).sort((x, y) => x - y);
    const pick = a.size < min ? scale[0] : scale.at(-1);
    if (pick !== undefined) offers.push({ label: `Use ${pick}`, actions: [{ ...a, size: pick }] });
    return offers.slice(0, 2);
  }
  if (refusal.code === 'range' && a.type === 'set_input' && piece.kind === 'tool' && typeof a.value === 'number') {
    const input = piece.inputs.find(i => i.id === a.input);
    if (!input) return [];
    const clamped = input.min !== undefined && a.value < input.min ? input.min : input.max;
    if (clamped === undefined || clamped === a.value) return [];
    return [{ label: `Use ${clamped}`, actions: [{ ...a, value: clamped }] }];
  }
  if (refusal.code === 'cannot' && a.type === 'set_colour' && piece.kind === 'design' && piece.brandOnly) {
    const near = nearestPaletteColour(a.colour, piece.palette);
    if (!near) return [];
    return [{ label: `Use ${near.colour.name}`, actions: [{ ...a, colour: near.colour.name }], ...(near.far ? { note: 'Far from brand', far: true } : {}) }];
  }
  if (refusal.code === 'cannot' && a.type === 'set_input' && piece.kind === 'tool') {
    const input = piece.inputs.find(i => i.id === a.input);
    if (!input?.brandOnly || input.type !== 'color' || typeof a.value !== 'string') return [];
    const near = nearestPaletteColour(a.value, piece.palette);
    if (!near) return [];
    return [{ label: `Use ${near.colour.name}`, actions: [{ ...a, value: near.colour.name }], ...(near.far ? { note: 'Far from brand', far: true } : {}) }];
  }
  return [];
}

function stepPaletteLuminance(currentHex: string | undefined, palette: readonly ChatColour[], darker: boolean): ChatColour | null {
  const from = currentHex ? hexToOklch(currentHex) : null;
  if (!from) return null;
  let best: { p: ChatColour; score: number } | null = null;
  for (const p of palette) {
    const c = hexToOklch(p.value);
    if (!c) continue;
    const dl = darker ? from.l - c.l : c.l - from.l;
    if (dl < 0.06) continue;
    const dC = Math.abs(c.c - from.c);
    const score = dl + dC * 0.8;
    if (!best || score < best.score) best = { p, score };
  }
  return best?.p ?? null;
}

const FOLLOW_SHADE = /^(?:make (?:it|that|this) )?(?:(?:a )?(?:bit|little|touch|slightly) )?(?<d>darker|lighter)$/;
const FOLLOW_TRY = /^(?:try|use|now|make it|change it to|switch to) (?<v>.+?)(?: instead)?$/;
const FOLLOW_ALIGN = /^(?:align (?:it )?)?(?<a>left|center|centre|right)$/;

/**
 * Deterministic single-turn follow-up against the previous edit target (plan 448).
 * Returns null when the input is not a clear refinement, so normal parsing or docs run.
 */
export function followUpEdit(command: string, piece: ChatPiece, last: ChatEditContext): ChatPlan | null {
  if (last.targetIds.length !== 1 || !command.trim() || command.length > 120 || isQuestion(command)) return null;
  const s = say(tokenise(stripCourtesy(command.normalize('NFC')))).replace(/\.$/, '').trim();
  if (!s) return null;
  if (UNDO.test(s)) return { kind: 'actions', actions: [{ type: 'undo' }], direct: true };
  const targetId = last.targetIds[0]!;

  const previous = last.lastAction;
  const colour = previous?.type === 'set_colour' ? previous : undefined;
  const part = colour?.part ? { part: colour.part } : {};
  const compatible = piece.kind === 'design'
    ? !previous || colour?.layer === targetId
    : piece.inputs.some(i => i.id === targetId && !i.locked && i.type === 'color')
      && (!previous || (previous.type === 'set_input' && previous.input === targetId));
  const shade = FOLLOW_SHADE.exec(s);
  if (shade && compatible) {
    const darker = shade.groups!.d === 'darker';
    if (piece.kind === 'design') {
      const layer = piece.layers.find(l => l.id === targetId && !l.locked && (l.kind === 'text' || l.kind === 'shape'));
      if (!layer) return null;
      const ink = colour?.part === 'text'
        ? piece.palette.find(p => p.name === colour.colour)?.value ?? cssHexOf(colour.colour)
        : layer.fill;
      const next = stepPaletteLuminance(ink ?? undefined, piece.palette, darker);
      if (!next) return { kind: 'refusal', refusal: { code: 'range', subject: layer.name } };
      const actions: ChatAction[] = [{ type: 'set_colour', layer: layer.id, colour: next.name, ...part }];
      const refusal = checkChatActions(piece, actions);
      return refusal ? { kind: 'refusal', refusal } : { kind: 'actions', actions, direct: true };
    }
    const input = piece.inputs.find(i => i.id === targetId && !i.locked && i.type === 'color');
    if (!input) return null;
    const current = typeof input.value === 'string' ? cssHexOf(input.value) ?? piece.palette.find(p => p.name === input.value)?.value : undefined;
    const next = stepPaletteLuminance(current, piece.palette, darker);
    if (!next) return { kind: 'refusal', refusal: { code: 'range', subject: input.label } };
    const actions: ChatAction[] = [{ type: 'set_input', input: input.id, value: next.name }];
    const refusal = checkChatActions(piece, actions);
    return refusal ? { kind: 'refusal', refusal } : { kind: 'actions', actions, direct: true };
  }

  const align = FOLLOW_ALIGN.exec(s);
  if (align && piece.kind === 'design' && (!previous || (previous.type === 'set_align' && previous.layer === targetId))) {
    const a = align.groups!.a === 'centre' ? 'center' : align.groups!.a as ChatAlign;
    const actions: ChatAction[] = [{ type: 'set_align', layer: targetId, align: a }];
    return checkChatActions(piece, actions) ? null : { kind: 'actions', actions, direct: true };
  }

  const tried = FOLLOW_TRY.exec(s);
  if (tried && compatible) {
    const words = tried.groups!.v!.split(' ');
    const brandOnly = piece.kind === 'design' ? piece.brandOnly : piece.inputs.find(i => i.id === targetId)?.brandOnly;
    const match = findColour(words, piece.palette, brandOnly);
    if (match?.kind === 'one') {
      const actions: ChatAction[] = piece.kind === 'design'
        ? [{ type: 'set_colour', layer: targetId, colour: match.colour, ...part }]
        : [{ type: 'set_input', input: targetId, value: match.colour }];
      const refusal = checkChatActions(piece, actions);
      return refusal ? { kind: 'refusal', refusal } : { kind: 'actions', actions, direct: true };
    }
    if (!match && brandOnly) {
      const raw = tried.groups!.v!;
      const near = nearestPaletteColour(raw, piece.palette);
      if (near) {
        const subject = piece.kind === 'design' ? piece.layers.find(l => l.id === targetId)?.name : piece.inputs.find(i => i.id === targetId)?.label;
        const action: ChatAction = piece.kind === 'design'
          ? { type: 'set_colour', layer: targetId, colour: near.colour.name, ...part }
          : { type: 'set_input', input: targetId, value: near.colour.name };
        return { kind: 'refusal', refusal: { code: 'cannot', ...(subject ? { subject } : {}), translate: [{ label: `Use ${near.colour.name}`, actions: [action], ...(near.far ? { note: 'Far from brand', far: true } : {}) }] } };
      }
    }
  }
  return null;
}

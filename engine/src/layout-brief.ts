// SPDX-License-Identifier: MPL-2.0
/**
 * A page from a sentence (plan 442): "Three reasons to join: fair prices, local growers,
 * no waste" becomes a page laid out by the design system's own slide master.
 *
 * Reading and laying out are apart. A reader says what the content is (a list of three, a
 * quote, a comparison) and nothing about how it looks; `layoutBriefSlide` then picks the
 * master's layout for that content and number of items, and the composer
 * (`design-compose.ts`) sets that out. Small models read well and fill slots badly, which is
 * why the split sits here.
 *
 * There are two readers behind one check. `readBriefWords` is a set of plain English
 * rules and needs no model. `readBriefAnswer` takes a model's answer in a closed format,
 * puts right what the brief itself settles and refuses figures the brief does not hold.
 *
 * Pure: no DOM, no clock, no network, no filesystem, no randomness.
 */
import { escapeMarkup } from './design-text.ts';
import type { ComposeSlideV1, ComposeSlotValueV1, SlideMasterV1 } from '@lolly-tools/core';

export const LAYOUT_KINDS = ['cover', 'section', 'statement', 'text', 'list', 'steps', 'timeline', 'agenda', 'number', 'numbers', 'quote', 'compare', 'pictures', 'chart', 'table', 'thanks'] as const;
export type LayoutKind = (typeof LAYOUT_KINDS)[number];
export interface LayoutItem { label: string; text: string }
export interface LayoutBrief {
  kind: LayoutKind;
  title: string;
  /** The one paragraph, quote, date line or contact that belongs to the whole page. */
  text: string;
  items: LayoutItem[];
  /** Photos the page keeps a place for. */
  pictures: number;
}

export const LAYOUT_BRIEF_MAX = 600;
/** Characters in a short item, and how much larger one is set. */
const SHORT = 42, SHORT_SCALE = { label: 1.3, body: 1.5 };
const MAX_ITEMS = 6, MAX_PICTURES = 4;

// ── a model's answer ─────────────────────────────────────────────────────────

const text = (maxLength: number) => ({ type: 'string', maxLength });
export const LAYOUT_BRIEF_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['kind', 'title', 'text', 'items', 'pictures'],
  properties: {
    kind: { enum: LAYOUT_KINDS }, title: text(80), text: text(240),
    items: { type: 'array', maxItems: MAX_ITEMS, items: { type: 'object', additionalProperties: false, required: ['label', 'text'], properties: { label: text(40), text: text(160) } } },
    pictures: { type: 'integer', minimum: 0, maximum: MAX_PICTURES },
  },
} as const;

const KIND_USES: Record<LayoutKind, string> = {
  cover: 'the first page: a name, with a date or place', section: 'starts a new part', statement: 'one thing to remember or announce',
  text: 'a title and a short paragraph', list: 'separate things of equal weight: reasons, values, services, rules', steps: 'things to do in order',
  timeline: 'dates or years in order', agenda: 'the parts of a meeting or day', number: 'one figure', numbers: 'two or more figures',
  quote: 'words somebody said', compare: 'two sides: old and new, for and against', pictures: 'only pictures', chart: 'a chart', table: 'a table',
  thanks: 'the last page: thank you, contact',
};

/** The instructions and the brief, for any model that can answer with JSON. */
export function layoutBriefPrompt(brief: string): string {
  return [
    'You sort the words of a brief for one page. Reply with JSON only. You do not design; you say what the content is.',
    `kind, one of:\n${LAYOUT_KINDS.map(k => `- ${k}: ${KIND_USES[k]}`).join('\n')}`,
    'title: the heading, at most eight words. For quote, who said it.',
    'text: the one paragraph, quote, date line, contact or explanation that belongs to the whole page, or "".',
    'items: one entry for each separate thing, in order, or []. label is its name, year or figure. text is what the brief says about it, or "". Never repeat an entry.',
    'pictures: how many photos the brief asks for, or 0.',
    'Use only what the brief says: its facts, names, dates and numbers, exactly. Add nothing. Do not repeat the instructions in the brief ("show", "a slide that").',
    'Examples:',
    '"Two reasons to walk: it is free, it clears your head" -> {"kind":"list","title":"Two reasons to walk","text":"","items":[{"label":"It is free","text":""},{"label":"It clears your head","text":""}],"pictures":0}',
    '"Show that 60% of lunches are eaten at a desk" -> {"kind":"number","title":"60%","text":"of lunches are eaten at a desk","items":[],"pictures":0}',
    '"Compare tea and coffee. Tea: 40 mg caffeine. Coffee: 95 mg caffeine." -> {"kind":"compare","title":"Tea and coffee","text":"","items":[{"label":"Tea","text":"40 mg caffeine"},{"label":"Coffee","text":"95 mg caffeine"}],"pictures":0}',
    '"The boat: launched 1902, sold 1930" -> {"kind":"timeline","title":"The boat","text":"","items":[{"label":"1902","text":"Launched"},{"label":"1930","text":"Sold"}],"pictures":0}',
    `The brief: ${JSON.stringify(brief.slice(0, LAYOUT_BRIEF_MAX))}`,
  ].join('\n');
}

const clean = (v: unknown, max: number): string => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
const UNIT = '%|million|billion|thousand|bn|kg|mg|lbs?|tons?|tonnes?|grams?|km|cm|mm|ml|metres?|meters?|miles?|litres?|liters?|seconds?|mins?|minutes?|hours?|days?|weeks?|months?|years?|degrees?|times|am|pm|[kmbglx]';
const FIGURES = new RegExp(`(?<![\\p{L}\\p{N}.,])([-−]?)([£$€]?)(\\d+(?:[.,]\\d+)*|\\.\\d+)(?:[\\s-]?(${UNIT})(?![\\p{L}\\p{N}]))?`, 'giu');
/** Each figure with its sign, currency, decimals and unit, so 1.5% is not 15% and 5 kg is not 5 tonnes. */
const figuresIn = (s: string): string[] => [...s.matchAll(FIGURES)]
  .map(m => `${m[1] ? '-' : ''}${m[2]}${m[3]!.replace(/,(?=\d{3}(?!\d))/g, '').replace(/^\./, '0.')}${(m[4] ?? '').toLowerCase().replace(/(?<=..)s$/, '')}`);
const addressesIn = (s: string): string[] => s.split(/[\s,;()<>"“”]+|:(?!\/\/)/).filter(w => /.@.|^https?:|^www\./i.test(w)).map(w => w.replace(/[.!?]+$/, ''));
/** Anything that reads as an address or a site's name, with or without a scheme. */
const sitesIn = (s: string): string[] => [...addressesIn(s), ...(s.match(/[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu) ?? []).filter(w => /\.\p{L}{2,}$/u.test(w))];
const wordsIn = (s: string): string[] => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
/** "1. warm the milk 2. stir" counts its own list; "1 coach, 2 players" counts people. */
const countsItsList = (brief: string): boolean => /(?:^|\s)1[.)]\s/.test(brief) || !/[,;]\s*(?:and\s+)?2\s/.test(brief);
const same = (a: string, b: string): boolean => a.localeCompare(b, 'en', { sensitivity: 'base' }) === 0;

/**
 * A model's answer, or null when it is unreadable, states a figure or an address the
 * brief does not hold, or says nothing.
 */
export function readBriefAnswer(raw: unknown, brief: string): LayoutBrief | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const o = raw as Record<string, unknown>;
  const kind = LAYOUT_KINDS.find(k => k === o.kind);
  if (!kind) return null;
  const items: LayoutItem[] = [];
  for (const entry of Array.isArray(o.items) ? o.items.slice(0, MAX_ITEMS) : []) {
    const item = { label: clean(entry?.label, 80), text: clean(entry?.text, 240) };
    if (!item.label && !item.text) continue;
    if (same(item.label, item.text)) item.text = '';
    if (!items.some(i => same(i.label, item.label) && same(i.text, item.text))) items.push(item);
  }
  const pictures = typeof o.pictures === 'number' && Number.isInteger(o.pictures) ? Math.max(0, Math.min(MAX_PICTURES, o.pictures)) : 0;
  const read: LayoutBrief = { kind, title: clean(o.title, 120), text: clean(o.text, LAYOUT_BRIEF_MAX), items, pictures };
  if (same(read.title, read.text)) read.text = '';
  const known = new Set(figuresIn(brief));
  const words = [read.title, read.text, ...items.flatMap(i => [i.label, i.text])].join(' ');
  if (figuresIn(words).some(n => !known.has(n))) return null;
  if (sitesIn(words).some(a => !brief.includes(a))) return null;
  return settle(read, brief);
}

// ── what the content itself settles, whoever read it ─────────────────────────

const SIDES = /^(?:old|new|before|after|pros?|cons?|for|against|then|now|with|without|do|don['’]t)\b/i;
const FIGURE = /^[-−]?[£$€]?\d[\d,.]*\s?(?:%|[kKmMbB]\b)?\+?/;
const TIME = /^\d{1,2}(?:[:.]\d{2}\s?(?:am|pm)?|\s?(?:am|pm))\b/i;
const YEAR = /^(?:c\.?\s?)?[12]\d{3}$/;

/** "12 schools" as its figure and what it counts. */
function splitFigure(item: LayoutItem): LayoutItem | null {
  const m = FIGURE.exec(item.label);
  if (!m) return null;
  const rest = item.label.slice(m[0].length).trim();
  return { label: m[0].trim(), text: [rest, item.text].filter(Boolean).join(' ') };
}

function settle(b: LayoutBrief, brief: string): LayoutBrief | null {
  let { kind, items } = b;
  // An agenda or a row of steps that kept the brief's own numbering: "1 roll call".
  if (items.length > 1 && countsItsList(brief) && items.every((i, n) => new RegExp(`^${n + 1}[.):]?\\s+\\D`).test(i.label))) {
    items = items.map(i => ({ ...i, label: i.label.replace(/^\d+[.):]?\s+/, '') }));
  }
  const figures = items.map(splitFigure);
  const years = items.length > 1 && items.every(i => YEAR.test(i.label));
  if (years) kind = 'timeline';
  else if (items.length > 1 && items.every(i => TIME.test(i.label))) kind = 'agenda';
  else if (kind === 'numbers' || (kind === 'list' && items.length > 1 && figures.every(Boolean))) {
    if (figures.every(Boolean)) { items = figures as LayoutItem[]; kind = 'numbers'; } else kind = 'list';
  } else if (kind === 'list' && items.length === 2 && items.every(i => SIDES.test(i.label) && i.text)) kind = 'compare';
  if (kind === 'compare' && items.length !== 2) kind = 'list';
  if (['list', 'steps', 'timeline', 'agenda', 'numbers', 'compare'].includes(kind) && items.length < 2) {
    kind = 'text';
  }
  // These have no place for a list, so its words join the paragraph.
  if (['cover', 'section', 'statement', 'text', 'number', 'quote', 'thanks', 'pictures'].includes(kind) && items.length) {
    const said = b.text.toLowerCase();
    const more = items.map(i => [i.label, i.text].filter(Boolean).join(': ')).filter(s => !s.toLowerCase().split(': ').every(p => said.includes(p)));
    b = { ...b, text: [b.text, ...(kind === 'pictures' ? [] : more)].filter(Boolean).join('\n') };
    items = [];
  }
  // Design reads a leading dash or "1." as a list marker, which would take a minus sign away.
  if ([b.title, b.text, ...items.flatMap(i => [i.label, i.text])].some(v => /^(?:[-•*]|\d+[.)])\s/.test(v))) return null;
  let { title, text: body } = b;
  if (!title && body) { title = body; body = ''; }
  if (kind === 'quote' && !body) return null;
  if (!title && kind !== 'pictures') return null;
  const cap = (s: string): string => s && brief.includes(s) ? s[0]!.toUpperCase() + s.slice(1) : s;
  return { kind, title: cap(title), text: body, items: items.map(i => ({ label: cap(i.label), text: i.text })), pictures: kind === 'pictures' ? Math.max(1, b.pictures) : b.pictures };
}

// ── plain rules, no model ────────────────────────────────────────────────────

const COUNTS: Record<string, number> = { one: 1, a: 1, an: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
/** Words that tell Lolly what to do and are not part of the page. */
const LEAD = /^(?:please\s+)?(?:(?:make|create|add|show|write|do|give me|i need|i want|set out|lay out|draw)\s+)?(?:(?:me|us)\s+)?(?:(?:a|an|the|one)\s+)?(?:(?:opening|first|title|cover|last|closing|final|next|new|big|huge|single|full)\s+)*(?:slide|page|poster|flyer|card|layout|sheet|screen)s?\b\s*(?:(?:(?:for|about|with|that says|saying|which says|to say|on|of|called)\b|:|,)\s*)?/i;
const VERB = /^(?:please\s+)?(?:show|say|announce|explain|tell people|list|compare)\s+(?:that\s+)?/i;

function splitList(s: string): string[] {
  const by = /[;\n]/.test(s) ? /\s*[;\n]\s*/ : /,(?!\d{3}\b)\s*/;
  return s.replace(/[.\s]+$/, '').split(by).map(p => p.replace(/^(?:and|or)\s+/i, '').trim()).filter(Boolean)
    .flatMap((p, i, all) => i === all.length - 1 && all.length > 1 && !/[;\n]/.test(s) ? p.split(/\s+and\s+/i) : [p]);
}

/**
 * Read a brief with rules alone. Null when they do not cover it, so a model, or the
 * person's own choice of layout, answers instead. A reading that would drop a word of
 * the page's own does not count. English only.
 */
export function readBriefWords(raw: string): LayoutBrief | null {
  const brief = raw.replace(/[^\S\n]+/g, ' ').replace(/ ?\n[ \n]*/g, '\n').trim();
  if (!brief || brief.length > LAYOUT_BRIEF_MAX) return null;
  const read = byRule(brief);
  if (read) return read;
  // One short sentence the rules would have cut goes on the page as it is.
  const plain = !LEAD.test(brief) && !VERB.test(brief) && !/[?:;\n]|[.!]\s/.test(brief) && !/^\d[.)]?\s/.test(brief) && !/\b(?:photo|picture|image)s?\b/i.test(brief);
  return plain && brief.length <= 90 && splitList(brief).length <= 3 && wordsIn(brief).length > 2
    ? settle({ kind: 'statement', title: brief.replace(/\.$/, ''), text: '', items: [], pictures: 0 }, brief) : null;
}

function byRule(brief: string): LayoutBrief | null {
  const lead = LEAD.exec(brief)?.[0] ?? '';
  const rest = brief.slice(lead.length).replace(VERB, '').trim();
  /** `drop` matches the words a rule may leave out besides the joining ones. */
  const done = (kind: LayoutKind, title: string, body = '', items: LayoutItem[] = [], pictures = 0, drop?: RegExp, over = rest): LayoutBrief | null => {
    const b = settle({ kind, title: clean(title, LAYOUT_BRIEF_MAX).replace(/[.:,;]$/, ''), text: clean(body, LAYOUT_BRIEF_MAX), items, pictures }, brief);
    if (!b) return null;
    const kept = new Set(wordsIn([b.title, b.text, ...b.items.flatMap(i => [i.label, i.text])].join(' ')));
    return wordsIn(over).every(w => kept.has(w) || /^(?:and|or|a|an|the|our)$/.test(w) || drop?.test(w)) ? b : null;
  };

  // Pictures and nothing else.
  const photos = /\b(one|two|three|four|a|full page|full screen)\s+(?:photo|picture|image)s?\b/i.exec(brief);
  const count = photos ? COUNTS[photos[1]!.toLowerCase()] ?? 1 : 0;
  if (photos && (count > 1 || /\b(?:no text|only|full (?:page|screen))\b/i.test(brief)) && !/:/.test(brief)) {
    return done('pictures', count > 1 ? brief.slice(0, photos.index + photos[0].length) + brief.slice(photos.index + photos[0].length).replace(/\s*(?:side by side|in a grid|in a row),?/i, '') : '', '', [], count, /^(?:side|by|in|grid|row|photos?|pictures?|images?|full|page|screen|no|text|only)$/);
  }

  // Quote from Mina Okafor, head gardener: The soil tells you.
  const quote = /^(?:(?:a|the)\s+)?(?:quote|testimonial)\s+(?:from|by)\s+([^:]+):\s*["“]?([\s\S]+?)["”]?$/i.exec(brief)
    ?? /^["“]([\s\S]+?)["”]\s*(?:[-–,]|by|said)\s*(.+)$/i.exec(brief)?.map((v, i, m) => i === 1 ? m[2]! : i === 2 ? m[1]! : v);
  if (quote) return done('quote', quote[1]!, quote[2]!, [], 0, /^(?:quote|testimonial|from|by|said)$/);

  // Title and text given by name.
  const named = /\btitle:\s*(.+?)(?:\.\s+|\n)([\s\S]*)$/i.exec(brief);
  if (named) return done(/\b(?:opening|first|cover|title)\s+(?:slide|page)/i.test(brief) ? 'cover' : 'text', named[1]!, named[2]!, [], 0, /^title$/);
  if (/^(?:.{0,40}\bsays?\s+)?thank(?:s| you)\b/i.test(rest)) {
    const plain = done('thanks', 'Thank you', addressesIn(brief)[0] ?? '', [], 0, /^(?:thanks|says?|that|has|with|give|end|address|email|contact)$/);
    if (plain) return plain;
    if (!/^thank/i.test(rest)) return null;
    const [first = '', ...more] = rest.split(/,\s+|(?<=[.!])\s+/);
    return done('thanks', first, more.join(', '));
  }
  if (!rest) return null;

  // Photo of the team, and a few words: We are eight people.
  const captioned = /^(?:an?\s+|the\s+|our\s+|one\s+)?(?:photo|picture|image)\b[^:]*:\s*([\s\S]+)$/i.exec(rest) ?? /^(?:an?\s+|the\s+|one\s+)?(?:photo|picture|image)\b.*?\bwith the (?:words|text|title|line)\s+([\s\S]+)$/i.exec(rest);
  if (captioned) return done('statement', captioned[1]!, '', [], 1, undefined, captioned[1]);
  if (count) return null;
  const chart = /^(?:an?\s+)?((?:bar|line|pie|area|column)\s+chart|chart|graph|table)\s+(?:of|for|showing)\s+([^:]+?)(?:,?\s+(?:with|and)\s+(?:a|one)\s+(?:line|sentence|note)\s+about\b.*)?$/i.exec(rest);
  if (chart) return done(/table/i.test(chart[1]!) ? 'table' : 'chart', chart[2]!, '', [], 0, undefined, chart[2]);

  // Two named sides: "Old: 42 minutes. New: 25 minutes."
  const parted = rest.split(/;\s*|\.\s+|\n/).filter(Boolean);
  const sides = parted.map(p => /^([\p{L}][\p{L} '’-]{0,30}):\s*(.+)$/u.exec(p));
  const start = sides.findIndex(Boolean);
  if (start >= 0 && start <= 1 && sides.length - start >= 2 && sides.slice(start).every(Boolean)) {
    const items = sides.slice(start).map(m => ({ label: m![1]!.trim(), text: m![2]!.trim().replace(/\.$/, '') }));
    const title = start ? parted[0]! : items.map(i => i.label).join(' and ');
    return done(items.length === 2 ? 'compare' : 'list', title.replace(/^compare\s+/i, ''), '', items, 0, /^compare$/);
  }

  // First warm the milk. Then add the culture.
  const sentences = rest.split(/(?<=[.!?])\s+(?=\S)/).map(x => x.trim()).filter(Boolean);
  const from = sentences.findIndex(x => /^first(?:ly)?\b/i.test(x));
  if (from >= 0 && from <= 1 && sentences.length - from >= 2 && sentences.slice(from + 1).every(x => /^(?:then|next|second|third|after that|last|lastly|finally)\b/i.test(x))) {
    const items = sentences.slice(from).map(x => ({ label: x.replace(/^[\p{L} ]*?(?:firstly|first|then|next|second|third|after that|lastly|last|finally),?\s+/iu, '').replace(/\.$/, ''), text: '' }));
    return from ? done('steps', sentences[0]!, '', items, 0, /^(?:first(?:ly)?|then|next|second|third|after|that|last(?:ly)?|finally)$/) : null;
  }

  // A heading, a colon, and a list.
  const colon = /^([^:]{2,120}):\s+([\s\S]+)$/.exec(rest);
  if (colon) {
    const title = colon[1]!, tail = colon[2]!;
    const numbered = tail.split(/^1[.)]\s/.test(tail) ? /\s+(?=\d[.)]\s)/ : /\s+(?=\d\s)/).map(p => /^(\d)[.)]?\s+(.+)$/.exec(p));
    const inOrder = numbered.length > 1 && countsItsList(tail) && numbered.every((m, i) => Number(m?.[1]) === i + 1);
    const parts = inOrder ? numbered.map(m => m![2]!.trim().replace(/[.,;]$/, '')) : splitList(tail);
    const digits = inOrder ? /^[1-9]$/ : undefined;
    if (parts.length > MAX_ITEMS) return null;
    if (parts.length < 2) {
      if (/^(?:(?:one|a)\s+)?(?:(?:huge|big|single|large)\s+)?(?:number|figure)$/i.test(title)) return byRule(tail);
      const point = /^(?:the\s+)?(?:one|only|main|key)\s+(?:thing|point|message|idea|takeaway|fact)\b/i.test(title);
      return done('statement', point ? tail : title, point ? '' : tail, [], 0, point ? /^(?:one|only|main|key|thing|point|message|idea|takeaway|fact|to|remember|know|is|for|you|everyone)$/ : undefined);
    }
    const dated = parts.map(p => /^(.*?)\s*\b((?:c\.?\s?)?[12]\d{3})\b\s*(.*)$/.exec(p));
    if (dated.every(Boolean)) return done('timeline', title.replace(/^timeline (?:of|for)\s+/i, ''), '', dated.map(m => ({ label: m![2]!, text: [m![1], m![3]].filter(Boolean).join(' ') })), 0, /^(?:timeline|of|for)$/);
    const items = parts.map(label => ({ label, text: '' }));
    if (/\bagenda\b/i.test(brief)) return done('agenda', title, '', items, 0, digits);
    if (/\bsteps?\b|\bhow to\b/i.test(title)) return done('steps', title, '', items, 0, digits);
    const headed = /^(?:one|two|three|four|five|six)\s+(\w+)\s+in a (?:grid|row)$/i.exec(title);
    return done('list', headed ? headed[1]! : title, '', items, 0, headed ? /^(?:one|two|three|four|five|six|in|grid|row)$/ : digits);
  }

  // One figure and what it counts.
  const asks = /,?\s+with (?:a|one) (?:line|sentence) about\b.*$/i;
  const said = rest.replace(asks, '');
  const figure = /^((?:[£$€]\d[\d,.]*(?:\s?(?:million|billion|[km]\b))?|\d[\d,.]*\s?%|\d+ (?:in|out of) (?:every )?\d+))\s+([\s\S]+)$/i.exec(said);
  if (figure) return done('number', figure[1]!, figure[2]!, [], 0, undefined, said);
  if (/\b(?:slide|page)\s+that starts|\b(?:new|next)\s+(?:part|section|chapter)\b/i.test(brief)) {
    const called = /\b(?:called|titled|named)\s+["“]?(.+?)["”]?$/i.exec(brief);
    return called ? done('section', called[1]!, '', [], 0, undefined, called[1]) : null;
  }

  // We have 14 staff, 3 vans and 220 customers.
  const counted = splitList(rest.replace(/^(?:.{0,30}?\s)?(?=[-−]?[£$€]?\d)/, ''));
  if (counted.length > 1 && counted.length <= MAX_ITEMS && counted.every(p => /^[-−]?[£$€]?\d[\d,.]*\s*[%\p{L}]/u.test(p) && !TIME.test(p))) {
    const title = /^(\D{1,29}[^\d\s-])\s+(?=[-−]?[£$€]?\d)/.exec(rest)?.[1] ?? '';
    return title ? done('numbers', title, '', counted.map(label => ({ label, text: '' }))) : null;
  }
  // Poster for the Winter Concert, 12 December, St Mark's Hall.
  if (/\b(?:poster|flyer|cover|opening|title)\b/i.test(lead)) {
    const [name = '', ...facts] = rest.split(/,\s*/);
    return name.length <= 80 ? done('cover', name.replace(/^(?:the|our|a|an)\s+/i, ''), facts.join(', ')) : null;
  }
  // The person's own sentence, large. "Explain composting" asks for writing, which rules cannot do.
  if (brief.slice(lead.length) !== rest || lead || /\?/.test(rest)) return null;
  if (/^welcome\b/i.test(rest) && rest.length <= 80) return done('cover', rest);
  if (/^\d[.)]?\s/.test(rest) || splitList(rest).length > 3) return null;
  if (sentences.length === 1 && rest.length <= 90 && !/;/.test(rest)) return done('statement', rest);
  if (sentences.length > 1 && sentences[0]!.length <= 70) return done('text', sentences[0]!, sentences.slice(1).join(' '));
  return null;
}

// ── content to layout ────────────────────────────────────────────────────────

/** Library layouts that suit a kind and its number of items, best first. */
function wanted(b: LayoutBrief): string[] {
  const n = b.items.length;
  const columns = n === 2 ? ['columns-2'] : n === 3 ? ['columns-3'] : n === 4 ? ['grid-2x2', 'columns-4'] : ['grid-3x2'];
  const photo = b.pictures > 0;
  const several = b.pictures > 1 ? [b.pictures === 2 ? 'images-2' : b.pictures === 3 ? 'images-3' : 'image-grid-2x2'] : [];
  switch (b.kind) {
    case 'cover': return [...(photo ? ['cover-title-image'] : []), 'title'];
    case 'section': return ['section', 'title-only'];
    case 'statement': return photo ? [...several, 'image-and-text', 'split'] : ['main-point', 'section', 'title-only'];
    case 'text': return photo ? [...several, 'image-and-text', 'split'] : ['content'];
    case 'list': return columns;
    case 'steps': return n <= 4 ? [`steps-${n}`, 'numbered-rows', ...columns] : columns;
    case 'timeline': return n === 5 ? ['timeline', ...columns] : n === 4 ? ['columns-4', 'timeline'] : n === 3 ? ['columns-3', 'timeline'] : columns;
    case 'agenda': return n <= 5 ? ['agenda-numbered', 'agenda'] : ['agenda'];
    case 'number': return ['big-number', 'main-point'];
    case 'numbers': return [`stats-${n}`, ...columns];
    case 'quote': return ['quote'];
    case 'compare': return ['comparison', 'columns-2'];
    case 'pictures': return b.pictures === 1 ? (b.title ? ['visual', 'image-caption'] : ['full-image-plain', 'image-caption']) : several;
    case 'chart': return b.text ? ['chart-and-callout', 'chart'] : ['chart'];
    case 'table': return ['table'];
    case 'thanks': return ['closing-thanks', 'section'];
  }
}

/** The layouts of this master that suit a brief, best first. Empty when it has none. */
export function layoutsForBrief(b: LayoutBrief, master: SlideMasterV1): string[] {
  const plain = b.items.length ? ['numbered-rows', 'content'] : b.kind === 'pictures' || b.kind === 'chart' || b.kind === 'table' ? [] : ['content'];
  return [...new Set([...wanted(b), ...plain])].filter(id => master.archetypes.some(a => a.id === id));
}

/** The slot key of the n-th place of a role, as the composer reads keys. */
const key = (role: string, n: number): string => n ? `${role}#${n + 1}` : role;

export interface LayoutSlide {
  slide: ComposeSlideV1;
  /** Words the layout has no place for. They are in the slide's notes. */
  moved: boolean;
  /** Places kept for the person's own pictures, a chart or a table. */
  open: number;
}

/** Lay a read brief out on a master, in the layout that suits it best or the one
   chosen, for a slide of `width`. Null when the master has no fitting layout. */
export function layoutBriefSlide(b: LayoutBrief, master: SlideMasterV1, id: string, chosen?: string, width: number = master.size.width): LayoutSlide | null {
  const layout = chosen ?? layoutsForBrief(b, master)[0];
  const archetype = master.archetypes.find(a => a.id === layout);
  // Design's own run format has no escape, so words typed in that format are left to the person.
  if (!archetype || /\{[^|{}]*\|/.test([b.title, b.text, ...b.items.flatMap(i => [i.label, i.text])].join(' '))) return null;
  const has = (role: string, n = 0): boolean => archetype.placeholders.filter(p => p.role === role).length > n;
  const slots: Record<string, ComposeSlotValueV1> = {}, orphans: string[] = [];
  const short = b.items.length > 0 && b.items.every(i => i.label.length <= SHORT && i.text.length <= SHORT);
  const put = (value: string, ...places: [role: string, n?: number][]): void => {
    if (!value) return;
    const at = places.find(([role, n = 0]) => has(role, n) && !(key(role, n) in slots));
    if (at) slots[key(at[0], at[1] ?? 0)] = escapeMarkup(value, 'design'); else orphans.push(value);
  };
  if (b.kind === 'quote') {
    put(b.text, ['quote'], ['body'], ['title']);
    put(b.title, ['attribution'], ['subtitle'], ['body']);
  } else if (b.kind === 'number' && has('number')) {
    put(b.title, ['number']);
    put(b.text, ['caption'], ['body']);
  } else {
    put(b.title, ['title'], ['caption']);
    const cells = Math.max(...['body', 'label', 'number'].map(role => archetype.placeholders.filter(p => p.role === role).length));
    if (b.items.length && cells < b.items.length) {
      put(b.items.map(i => [i.label, i.text].filter(Boolean).join(': ')).join('\n'), ['body']);
    } else b.items.forEach((item, n) => {
      if (b.kind === 'numbers') { put(item.label, ['number', n], ['label', n]); put(item.text, ['label', n], ['body', n]); return; }
      if (has('number', n)) slots[key('number', n)] = String(n + 1);
      if (has('label', n) && item.text) { put(item.label, ['label', n]); put(item.text, ['body', n]); }
      else put([item.label, item.text].filter(Boolean).join(': '), ...(short ? [['label', n], ['body', n]] : [['body', n], ['label', n]]) as [string, number][]);
    });
    put(b.text, ['subtitle'], ...(b.items.length ? [] : [['body'] as [string]]), ['caption']);
  }
  // A master sizes these places for a paragraph. A few words take a larger size, as far
  // as the longest word allows.
  if (short) for (const role of ['label', 'body'] as const) archetype.placeholders.filter(p => p.role === role).forEach((p, n) => {
    const value = slots[key(role, n)];
    if (typeof value !== 'string' || value.includes('\n')) return;
    const base = p.style?.fontSize ?? master.typeScale[role] ?? 0, longest = Math.max(...value.split(/\s+/).map(w => w.length));
    const size = Math.min(base * SHORT_SCALE[role], (p.box.w * master.size.width) / (longest * 0.62));
    if (size > base) slots[key(role, n)] = { text: value, fontSize: Math.round(size * width / master.size.width) };
  });
  const open = archetype.placeholders.filter(p => p.role === 'visual' || p.role === 'data').length;
  return { slide: { archetype: archetype.id, id, ...(b.title ? { name: b.title.slice(0, 80) } : {}), slots, notes: orphans.join('\n') || null }, moved: orphans.length > 0, open };
}

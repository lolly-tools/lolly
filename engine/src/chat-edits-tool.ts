// SPDX-License-Identifier: MPL-2.0
/** Chat edits for a tool's inputs: finding an input by its label or an option by its name, and reading one clause at a time. */
import { editOption } from './edit-rules.ts';
import { FILLER, PRONOUNS, canon, compact, findColour, isPartNoun, nameWords, nearest, say, stem, wordsOf } from './chat-edits-words.ts';
import type { ChatToken } from './chat-edits-words.ts';
import type { ChatAction, ChatInput, ChatQuestion, ChatTool, ClauseContext, ClauseResult } from './chat-edits.ts';
import { nearestPaletteColour } from './chat-edits.ts';

const OPTIONS_MAX = 8;
const SMALL = new Set([...FILLER, 'to', 'in', 'into', 'with', 'for', 'by', 'as', 'is', 'be', 'and', 'on', 'at', 'it', 'this', 'me', 'one', 'version', 'setting', 'option', 'some']);
const LEAD = new Set(['make', 'set', 'change', 'turn', 'switch', 'use', 'show', 'have', 'give', 'pick', 'choose', 'select', 'put', 'go', 'try', 'want', 'add', 'update']);
/** Words in a label that say how the switch reads, not what it is for. */
const SWITCH = new Set(['show', 'display', 'include', 'enable', 'use', 'add', 'the', 'and', 'or', 'a', 'to', 'of', 'for']);
const OFF_LABEL = new Set(['hide', 'hidden', 'disable', 'without', 'no', 'mute', 'skip', 'remove']);
const SCALE_WORDS = new Set(['size', 'scale', 'width', 'weight', 'height']);
const NONE = new Set(['none', 'off', 'no', 'nothing']);
const YES: Record<string, boolean> = { on: true, yes: true, true: true, off: false, no: false, false: false };
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

const namesOf = (i: ChatInput): string[] => [i.label, ...(i.aliases ?? []), i.id];
const labelWords = (name: string): string[] => nameWords(name).filter(w => !SWITCH.has(w));
const sameSet = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every(w => b.includes(w));
const isWords = (i: ChatInput): boolean => i.type === 'text' || i.type === 'longtext';
const picks = (i: ChatInput): i is ChatInput & { options: { value: string; label: string }[] } => i.type === 'select' && !!i.options;

interface Hit { inputs: ChatInput[]; level: number; blocked?: boolean }

/** Inputs whose label answers to these words, best kind of match first. */
function byLabel(inputs: readonly ChatInput[], lookup: ClauseContext['findInput'], phrase: readonly string[]): Hit {
  const spoken = phrase.filter(w => !FILLER.has(w));
  const match = lookup?.(phrase.join(' '));
  const named = match?.kind === 'unknown' ? lookup?.(spoken.join(' ')) : match;
  const hit = named?.kind === 'unknown' ? lookup?.(spoken.filter(w => !SWITCH.has(w)).join(' ')) : named;
  if (hit && hit.kind !== 'unknown') {
    const names = hit.kind === 'matched' ? [hit.item] : hit.items;
    const found = inputs.filter(i => names.includes(i));
    if (found.length !== names.length || (names.length > 1 && found.some(i => i.locked || i.personal))) {
      return { inputs: [], level: 9, blocked: true };
    }
    return { inputs: found, level: hit.kind === 'matched' && hit.rule === 'typo' ? 4 : 0 };
  }
  const joined = spoken.map(compact).join('');
  const words = spoken.map(stem).filter(w => !SWITCH.has(w));
  if (!joined || !words.length) return { inputs: [], level: 9 };
  const heads = words.map(canon);
  const levels: ((i: ChatInput) => boolean)[] = [
    i => namesOf(i).some(n => compact(n) === joined),
    i => namesOf(i).some(n => sameSet(labelWords(n), words)),
    i => namesOf(i).some(n => sameSet(labelWords(n).map(canon), heads)),
    i => namesOf(i).slice(0, -1).some(n => { const have = labelWords(n).map(canon); return heads.every(w => have.includes(w)); }),
  ];
  for (let level = 0; level < levels.length; level++) {
    const found = inputs.filter(levels[level]!);
    if (found.length) return { inputs: found, level };
  }
  const names = inputs.flatMap(i => namesOf(i).slice(0, -1).map(n => ({ i, n: compact(n) })));
  return { inputs: [...new Set(nearest(joined, names, x => x.n).map(x => x.i))], level: 4 };
}

interface Choice { input: ChatInput; value: string | number | boolean; named: boolean }

export function toolClause(tokens: ChatToken[], tool: ChatTool, ctx: ClauseContext): ClauseResult {
  return new ToolClause(tokens, tool, ctx).read();
}

class ToolClause {
  private readonly tokens: ChatToken[];
  private readonly tool: ChatTool;
  private readonly ctx: ClauseContext;
  private readonly f: string;
  private readonly slot: string;

  constructor(tokens: ChatToken[], tool: ChatTool, ctx: ClauseContext) {
    this.tokens = tokens;
    this.tool = tool;
    this.ctx = ctx;
    this.f = say(tokens);
    this.slot = String(tokens[0]!.start);
  }

  read(): ClauseResult {
    return this.dimensions() ?? this.address() ?? this.switched() ?? this.choices() ?? this.scaled()
      ?? this.coloured() ?? this.called() ?? this.assigned() ?? this.bare() ?? this.run() ?? this.unfinished();
  }

  private ask(code: ChatQuestion['code'], subject: string | undefined, options: ChatQuestion['options'], more: Partial<ChatQuestion> = {}): ClauseResult {
    return { question: { slot: `${code}@${this.slot}`, code, ...(subject === undefined ? {} : { subject }), options: options.slice(0, OPTIONS_MAX), ...more } };
  }
  private answer(code: ChatQuestion['code']): string | undefined { return this.ctx.answers[`${code}@${this.slot}`]; }
  private set(input: ChatInput, value: string | number | boolean, free = false): ClauseResult {
    return { actions: [{ type: 'set_input', input: input.id, value }], ...(free ? { free } : {}) };
  }
  /** One input out of several: the only one, the one chosen, or a question. */
  private one(all: readonly ChatInput[], then: (i: ChatInput) => ClauseResult): ClauseResult {
    const open = all.filter(i => !i.locked);
    const single = all.length === 1 ? all[0] : open.length === 1 ? open[0] : open.find(i => i.id === this.answer('which-one'));
    if (single) return then(single);
    return open.length ? this.ask('which-one', undefined, open.map(i => ({ id: i.id, label: i.label }))) : null;
  }
  /** The input a phrase names. "it" is what the clause before changed. */
  private named(phrase: string): Hit {
    const words = phrase.split(' ').filter(Boolean);
    if (PRONOUNS.has(words.join(' '))) {
      const last = this.tool.inputs.filter(i => this.ctx.last.includes(i.id));
      if (!last.length) return { inputs: [], level: 9 };
      const kin = labelWords(last[0]!.label).map(canon);
      return { inputs: this.tool.inputs.filter(i => labelWords(i.label).map(canon).some(w => kin.includes(w))), level: 3 };
    }
    return byLabel(this.tool.inputs, this.ctx.findInput, words);
  }

  /** "make it 1920 by 1080" */
  private dimensions(): ClauseResult {
    const m = /^(?:(?:make|set|change|resize) )?(?:(?:it|this|the size|size|the \w+|\w+) )?(?:to |at |: )?(\d+)(?: ?(?:by|x|×) ?)(\d+)(?: ?(?:px|pixels))?$/.exec(this.f);
    const width = this.tool.inputs.find(i => i.type === 'number' && i.id === 'width');
    const height = this.tool.inputs.find(i => i.type === 'number' && i.id === 'height');
    if (!m || !width || !height) return null;
    return { actions: [{ type: 'set_input', input: width.id, value: Number(m[1]) }, { type: 'set_input', input: height.id, value: Number(m[2]) }] };
  }

  /** A web address goes to the input that takes one. */
  private address(): ClauseResult {
    const links = this.tokens.filter(k => /^https?:/.test(k.t));
    if (links.length !== 1 || this.tokens.at(-1) !== links[0]) return null;
    const rest = this.tokens.slice(0, -1).map(k => k.t).filter(w => !SMALL.has(w) && !LEAD.has(w) && !['link', 'point', 'send', ':', '='].includes(w));
    const url = this.ctx.src.slice(links[0]!.start, links[0]!.end);
    const takes = this.tool.inputs.filter(i => i.type === 'url');
    if (!rest.length) return this.one(takes, i => this.set(i, url));
    const hit = byLabel(this.tool.inputs, this.ctx.findInput, rest);
    return this.one(hit.inputs.filter(i => i.type === 'url' || isWords(i)), i => this.set(i, url));
  }

  /** On and off, for a switch, and for a choice that has a "none". */
  private switched(): ClauseResult {
    const m = /^(?:(?<off>hide|remove|delete|get rid of|(?:turn|switch) off|disable|without|no|drop|take (?:off|away|out))|(?<on>show|(?:turn|switch) on|enable|add|display|include|with)) (?<t>.+)$/.exec(this.f)
      ?? /^(?:(?:turn|switch|set|make) )?(?<t>.+?)(?: to| :)? (?:(?<on>on|visible)|(?<off>off|hidden|invisible))$/.exec(this.f);
    if (m) {
      const on = m.groups!.on !== undefined;
      const hit = this.named(m.groups!.t!);
      const flips = hit.inputs.filter(i => i.type === 'boolean');
      if (flips.length) return this.one(flips, i => this.set(i, nameWords(i.label).some(w => OFF_LABEL.has(w)) ? !on : on));
      if (!on) {
        const none = hit.inputs.flatMap(i => (picks(i) ? i.options.filter(o => NONE.has(compact(o.value))).map(o => ({ i, o })) : []));
        if (none.length) return this.one(none.map(x => x.i), i => this.set(i, none.find(x => x.i === i)!.o.value));
      }
      if (hit.level < 3 && hit.inputs.length === 1 && !(on && picks(hit.inputs[0]!))) return { refusal: { code: 'cannot', subject: hit.inputs[0]!.label } };
    }
    // "make the background transparent" is the switch Transparent background.
    const words = this.content();
    const all = this.tool.inputs.filter(i => i.type === 'boolean' && words.length > 1 && namesOf(i).some(n => sameSet(labelWords(n), words)));
    const not = this.tokens.some(k => k.t === 'not' || k.t === 'no');
    return all.length === 1 ? this.set(all[0]!, !not) : null;
  }

  /** The words that carry meaning, without the verb in front. */
  private content(): string[] {
    const list = this.tokens.map(k => k.t);
    const body = LEAD.has(list[0]!) ? list.slice(1) : list;
    return body.filter(w => !SMALL.has(w) && w !== 'not' && w !== 'no').map(stem);
  }

  /** "dark theme in Copenhagen", "make it a line chart": every word belongs to an option or to its label. */
  private choices(): ClauseResult {
    const list = this.tokens.map(k => k.t);
    const hasVerb = LEAD.has(list[0]!);
    const words = (hasVerb ? list.slice(1) : list).filter(w => !SMALL.has(w));
    if (!words.length || words.length > 10) return null;
    const read = this.cover(words);
    if (!read || (!hasVerb && !read.some(r => r.some(c => c.named)))) return null;
    const actions: ChatAction[] = [];
    for (const choices of read) {
      if (choices.length === 1) { actions.push({ type: 'set_input', input: choices[0]!.input.id, value: choices[0]!.value }); continue; }
      const chosen = choices.find(c => c.input.id === this.answer('which-one'));
      if (!chosen) return this.ask('which-one', undefined, choices.map(c => ({ id: c.input.id, label: c.input.label })));
      actions.push({ type: 'set_input', input: chosen.input.id, value: chosen.value });
    }
    return { actions };
  }
  /** Split the words into runs that each name one choice, longest first; null when a word is left over. */
  private cover(words: readonly string[]): Choice[][] | null {
    if (!words.length) return [];
    for (let n = Math.min(words.length, 6); n > 0; n--) {
      const here = this.choice(words.slice(0, n));
      if (!here.length) continue;
      const rest = this.cover(words.slice(n));
      if (rest) return [here, ...rest];
    }
    return null;
  }
  private choice(words: readonly string[]): Choice[] {
    const found: Choice[] = [];
    const stems = words.map(stem);
    if (words[0] === 'no' && words.length > 1) {
      return byLabel(this.tool.inputs, this.ctx.findInput, words.slice(1)).inputs.filter(i => i.type === 'boolean').map(input => ({ input, value: false, named: true }));
    }
    for (const input of this.tool.inputs) {
      if (!picks(input) || input.locked) continue;
      const label = new Set(namesOf(input).slice(0, input.aliases ? 2 : 1).flatMap(labelWords));
      const ways = input.options.flatMap(o => [...new Set([nameWords(o.label).join(' '), nameWords(o.value).join(' ')])].map(name => ({ o, name: name.split(' ') })));
      const hits = ways.filter(w => w.name.every(x => stems.includes(x)) && stems.every(x => w.name.includes(x) || label.has(x)));
      if (!hits.length) continue;
      const most = Math.max(...hits.map(h => h.name.length));
      const best = [...new Set(hits.filter(h => h.name.length === most).map(h => h.o))];
      const named = stems.some(x => label.has(x) && !best[0]!.label.toLowerCase().includes(x));
      if (best.length === 1) found.push({ input, value: best[0]!.value, named });
    }
    const byName = found.filter(c => c.named);
    return byName.length ? byName : found;
  }

  /** "bigger title": the input that is a size of the thing named, one step up or down. */
  private scaled(): ClauseResult {
    const m = /^(?:(?:make|have|get) )?(?<t>.+?)(?: (?:a|bit|little|lot|touch|much|way|even|slightly|size))* (?<v>bigger|larger|smaller|wider|narrower|thicker|thinner|taller)$/.exec(this.f)
      ?? /^(?<v>bigger|larger|smaller|wider|narrower|thicker|thinner|enlarge|increase|decrease|reduce|shrink|grow)(?: (?<t>.+?))?$/.exec(this.f);
    if (!m) return null;
    const up = /big|larg|wide|thick|tall|increase|grow/.test(m.groups!.v!);
    const phrase = m.groups!.t ?? 'it';
    const named = this.named(phrase).inputs;
    const near = named.length ? named : PRONOUNS.has(phrase) ? this.tool.inputs : [];
    const isSize = (i: ChatInput): boolean => (i.type === 'number' || picks(i)) && nameWords(i.label).some(w => SCALE_WORDS.has(w));
    const direct = near.filter(isSize);
    const sizes = direct.length || PRONOUNS.has(phrase) ? direct : this.kin(phrase, isSize);
    if (!sizes.length) return named.length === 1 ? { refusal: { code: 'cannot', subject: named[0]!.label } } : null;
    const step = (i: ChatInput): ClauseResult => {
      if (picks(i)) {
        const at = i.options.findIndex(o => o.value === i.value);
        const next = i.options[at + (up ? 1 : -1)];
        return at >= 0 && next ? this.set(i, next.value) : { refusal: { code: 'range', subject: i.label } };
      }
      const from = Number(i.value) || 0;
      const to = Math.round(from * (up ? 1.25 : 0.8) * 10) / 10;
      return this.set(i, Math.min(i.max ?? Infinity, Math.max(i.min ?? -Infinity, from >= 8 ? Math.round(to) : to)));
    };
    // "it" with nothing before could be any size here, even when there is only one.
    if (PRONOUNS.has(phrase) && !this.ctx.last.length) {
      const chosen = sizes.find(i => i.id === this.answer('which-one'));
      return chosen ? step(chosen) : this.ask('which-one', undefined, sizes.filter(i => !i.locked).map(i => ({ id: i.id, label: i.label })));
    }
    return this.one(sizes, step);
  }

  /** Inputs of one kind for the thing a phrase names: "title" reaches Title colour. */
  private kin(phrase: string, takes: (i: ChatInput) => boolean): ChatInput[] {
    const words = phrase.split(' ').filter(w => !FILLER.has(w) && !SWITCH.has(w)).map(canon);
    const all = this.tool.inputs.filter(takes);
    const near = words.length ? all.filter(i => namesOf(i).slice(0, -1).some(n => { const have = labelWords(n).map(canon); return words.every(w => have.includes(w)); })) : [];
    // The shortest label is the thing itself: Title colour before Title rule colour.
    const least = Math.min(...near.map(i => labelWords(i.label).length));
    return near.filter(i => labelWords(i.label).length === least);
  }

  private hue(words: readonly string[], input?: ChatInput) { return findColour(words, this.tool.palette, input?.brandOnly); }

  /** "module colour spearmint", "make the roads bark", "make it green" */
  private coloured(): ClauseResult {
    const m = /^(?:(?<v>make|turn|paint|colou?r|recolou?r|set|change|have|fill|give|tint) )?(?<r>.+)$/.exec(this.f);
    const list = (m?.groups?.r ?? '').split(' ').filter(w => !FILLER.has(w));
    const inks = this.tool.inputs.filter(i => i.type === 'color');
    let refused: ClauseResult = null;
    for (let i = 1; i < list.length && list.length <= 14; i++) {
      for (const [who, what] of [[list.slice(0, i), list.slice(i)], [list.slice(i), list.slice(0, i)]] as const) {
        const compare = (what[0] === 'more' && what[1] === 'like') || (what[0] === 'closer' && what[1] === 'to');
        const colourWords = (compare ? what.slice(2) : what).filter(w => !['to', 'in', 'into', 'with', 'as', 'is', 'be', 'should', ':', '=', 'colour', 'color'].includes(w));
        const c = this.hue(colourWords);
        const target = who.filter(w => !['to', 'in', 'into', 'with', 'as', 'is', 'be', 'should', ':', '='].includes(w));
        if (!target.length) continue;
        if (!c) {
          const hit = this.named(target.join(' ')).inputs.filter(x => x.type === 'color' && x.brandOnly);
          const off = hit.length === 1 ? findColour(colourWords, this.tool.palette, false) : null;
          if (off?.kind === 'one' && nearestPaletteColour(off.colour, this.tool.palette)) return this.set(hit[0]!, off.colour);
          continue;
        }
        const it = PRONOUNS.has(target.join(' ')) && !this.ctx.last.length;
        const named = it ? undefined : this.named(target.join(' '));
        if (named?.blocked) continue;
        const hit = named?.inputs ?? inks;
        const inked = hit.filter(x => x.type === 'color');
        const takes = inked.length || it ? inked : this.kin(target.join(' '), x => x.type === 'color');
        if (!takes.length) {
          const only = hit.length === 1 && c.kind === 'one' && c.exact && m!.groups!.v && !isWords(hit[0]!) ? hit[0] : undefined;
          const plain = hit.length > 0 && m!.groups!.v === 'make' && c.kind === 'one' ? hit[0] : only;
          refused ??= plain ? { refusal: { code: 'cannot', subject: plain.label } } : it && m!.groups!.v ? { refusal: { code: 'nothing' } } : null;
          continue;
        }
        const paint = (input: ChatInput): ClauseResult => {
          if (compare && (c.kind !== 'one' || !c.exact || colourWords.some(w => w.startsWith('#')))) return null;
          // A named CSS colour can have a close brand alternative. Offer both
          // before writing. Explicit hex and exact palette matches stay direct.
          if (!input.locked && !input.brandOnly && c.kind === 'one' && c.exact && c.colour.startsWith('#')
            && !colourWords.some(w => w.startsWith('#')) && !this.tool.palette.some(p => p.name === c.colour)) {
            const near = nearestPaletteColour(c.colour, this.tool.palette);
            if (near && !near.far && near.colour.value.toLowerCase() !== c.colour) {
              const answer = this.answer('which-colour');
              if (answer === c.colour || answer === near.colour.name) return this.set(input, answer);
              return this.ask('which-colour', input.label, [
                { id: near.colour.name, label: near.colour.name, detail: near.colour.value },
                { id: c.colour, label: c.colour },
              ]);
            }
          }
          if (compare && c.kind === 'one' && !input.locked && (!input.brandOnly || this.tool.palette.some(p => p.name === c.colour))) {
            if (this.answer('which-colour') === c.colour) return this.set(input, c.colour);
            return this.ask('which-colour', input.label, [{ id: c.colour, label: c.colour }]);
          }
          const chosen = this.tool.palette.find(p => p.name === this.answer('which-colour'))?.name;
          const colour = c.kind === 'one' ? c.colour : chosen;
          return colour ? this.set(input, colour) : this.askColour(input, c.kind === 'many' ? c.colours : undefined);
        };
        if (it) {
          const chosen = takes.find(x => x.id === this.answer('which-one'));
          return chosen ? paint(chosen) : this.ask('which-one', undefined, takes.filter(x => !x.locked).map(x => ({ id: x.id, label: x.label })));
        }
        const off = !c && takes.length === 1 && takes[0]!.brandOnly ? findColour(what.filter(w => !['to', 'in', 'into', 'with', 'as', 'is', 'be', 'should', ':', '=', 'colour', 'color'].includes(w)), this.tool.palette, false) : null;
        if (off?.kind === 'one' && nearestPaletteColour(off.colour, this.tool.palette)) {
          return this.set(takes[0]!, off.colour);
        }
        return this.one(takes, paint);
      }
    }
    return refused;
  }
  private askColour(input: ChatInput, some?: readonly { name: string }[]): ClauseResult {
    return this.ask('which-colour', input.label, (some ?? this.tool.palette).map(p => ({ id: p.name, label: p.name })));
  }

  /** "title it Drinks", "call the chart Visitors by month" */
  private called(): ClauseResult {
    const m = /^(?:title|call|name|head) (?:it|this|the \w+) (?<x>.+)$/.exec(this.f);
    if (!m) return null;
    const words = this.tail(m.groups!.x!);
    for (const name of ['title', 'headline', 'name']) {
      const takes = this.tool.inputs.filter(i => isWords(i) && namesOf(i).some(n => sameSet(nameWords(n).map(canon), [canon(name)])));
      if (takes.length) return this.one(takes, i => this.set(i, wordsOf(this.ctx.src, words), words[0]!.quote === undefined));
    }
    return null;
  }
  private tail(text: string): ChatToken[] {
    let at = 0;
    const from = this.f.length - text.length;
    return this.tokens.filter(k => { const here = at; at += k.t.length + 1; return here >= from; });
  }

  /** "change the quote to …", "name is …", "city: Dublin" */
  private assigned(): ClauseResult {
    const m = /^(?:(?<v>change|set|update|edit|make|turn|switch|rename|rewrite|replace|increase|decrease|raise|lower|reduce|put|have) )?(?<r>.+)$/.exec(this.f);
    if (!m) return null;
    const body = this.tail(m.groups!.r!);
    const seps = /^(?:to|is|are|as|with|:|=|say|says|read|reads|at)$/;
    for (let i = 1; i < body.length; i++) {
      if (!seps.test(body[i]!.t) && !(body[i]!.t === 'should' && /^(?:say|read|be)$/.test(body[i + 1]?.t ?? ''))) continue;
      const phrase = body.slice(0, i).map(k => k.t).join(' ').replace(/ (?:text|words)$/, x => (this.named(body.slice(0, i).map(k => k.t).join(' ')).level < 3 ? x : ''));
      const hit = this.named(phrase);
      // A different reading must never convert a protected name into a write.
      if (hit.blocked) return { refusal: { code: 'nothing' } };
      if (!hit.inputs.length || (hit.level > 3 && !m.groups!.v)) continue;
      let from = i + 1;
      while (from < body.length - 1 && /^(?:say|read|be|:|to)$/.test(body[from]!.t)) from++;
      const value = body.slice(from);
      if (!value.length) return null;
      return this.give(hit, value);
    }
    // "make it 40", "make the title 40"
    const n = body.at(-1)!;
    if (m.groups!.v && /^-?\d+(?:\.\d+)?$/.test(n.t) && body.length > 1) {
      const takes = this.named(body.slice(0, -1).map(k => k.t).join(' ')).inputs.filter(i => i.type === 'number');
      if (takes.length) return this.one(takes, i => this.set(i, Number(n.t)));
    }
    return null;
  }
  /** Give an input the value typed for it, when the value suits that input. */
  private give(hit: Hit, value: ChatToken[]): ClauseResult {
    const words = value.map(k => k.t);
    const fits = hit.inputs.map(input => ({ input, value: this.fit(input, value) })).filter(x => x.value !== null);
    // A loose name has to leave one input that takes the value.
    const good = hit.level < 3 && hit.inputs.length === 1 ? fits : fits.filter(x => !isWords(x.input)).length ? fits.filter(x => !isWords(x.input)) : fits;
    if (good.length) {
      const done = this.one(good.map(x => x.input), i => this.set(i, good.find(x => x.input === i)!.value!, isWords(i) && value[0]!.quote === undefined));
      return done && 'actions' in done ? this.run(done, value) ?? done : done;
    }
    if (hit.inputs.length !== 1) return null;
    const input = hit.inputs[0]!;
    if (picks(input) && words.length <= 4) return this.askOption(input);
    if (input.type === 'color' && words.length <= 4) return this.askColour(input, (c => (c?.kind === 'many' ? c.colours : undefined))(this.hue(words, input)));
    return words.length <= 4 && input.type !== 'boolean' ? { refusal: { code: 'cannot', subject: input.label } } : null;
  }
  private askOption(input: ChatInput): ClauseResult {
    const chosen = input.options!.find(o => o.value === this.answer('which-option'));
    return chosen ? this.set(input, chosen.value) : this.ask('which-option', input.label, input.options!.map(o => ({ id: o.value, label: o.label })));
  }
  private fit(input: ChatInput, value: ChatToken[]): string | number | boolean | null {
    const words = value.map(k => k.t);
    const text = wordsOf(this.ctx.src, value);
    switch (input.type) {
      case 'number': {
        const m = /^(-?\d+(?:\.\d+)?) ?(?:px|pixels?|%|°|deg|degrees)?$/.exec(words.join(' '));
        return m ? Number(m[1]) : null;
      }
      case 'boolean': return words.length === 1 && Object.hasOwn(YES, words[0]!) ? YES[words[0]!]! : null;
      case 'select': {
        const match = editOption(input, text);
        if (match.kind === 'matched') return match.item.id;
        if (match.kind === 'ambiguous') return null;
        const want = compact(text);
        const label = labelWords(input.label);
        const bare = value.filter(k => !label.includes(stem(k.t)) && !FILLER.has(k.t)).map(k => compact(k.t)).join('');
        const all = input.options ?? [];
        const exact = all.filter(o => [compact(o.label), compact(o.value)].some(n => n === want || (bare && n === bare)));
        const close = exact.length ? exact : [...new Set(nearest(want, all.flatMap(o => [{ o, n: compact(o.label) }, { o, n: compact(o.value) }]), x => x.n).map(x => x.o))];
        return close.length === 1 ? close[0]!.value : null;
      }
      case 'color': { const c = this.hue(words, input); return c?.kind === 'one' ? c.colour : null; }
      case 'url': return value.length === 1 && /^https?:/.test(words[0]!) ? text : null;
      case 'date': return isoDate(words);
      default: return text || null;
    }
  }

  /** "role Industrial designer": a label, then its value, with nothing between. */
  private bare(): ClauseResult {
    const verb = /^(?:make|set|have)$/.test(this.tokens[0]!.t);
    const list = verb ? this.tokens.slice(1) : this.tokens;
    for (let n = Math.min(list.length - 1, 6); n > 0; n--) {
      const head = list.slice(0, n).map(k => k.t);
      const hit = byLabel(this.tool.inputs, this.ctx.findInput, head.filter(w => w !== 'the'));
      if (hit.level > 2 || hit.inputs.length !== 1) continue;
      const input = hit.inputs[0]!;
      const value = list.slice(n);
      if (!isWords(input)) {
        const fits = this.fit(input, value);
        return fits === null ? null : this.set(input, fits);
      }
      const first = value[0]!;
      const typed = this.ctx.src.slice(first.start, first.start + 1);
      const text = wordsOf(this.ctx.src, value);
      // "date format" is as likely a search; a capital, a number or a longer label is not.
      const sure = labelWords(input.label).length > 1 || first.quote !== undefined || /[\p{Lu}\d]/u.test(typed) || (verb && this.tokens[0]!.t === 'set');
      if (!sure) return null;
      return this.run(this.set(input, text, first.quote === undefined), value) ?? this.set(input, text, first.quote === undefined);
    }
    return null;
  }

  /**
   * Open-ended words that go on to name another input, with no "and" between:
   * "network name Cafe Guest password flatwhite22". Two readings, so it asks, unless
   * the other label has several words and sits in the same label-then-value shape.
   */
  private run(done?: ClauseResult, value?: ChatToken[]): ClauseResult {
    if (!done || !value || !('actions' in done) || !done.free) return null;
    const own = done.actions[0]!;
    if (own.type !== 'set_input') return null;
    for (let i = 1; i < value.length - 1; i++) {
      for (let n = Math.min(4, value.length - 1 - i); n > 0; n--) {
        const label = value.slice(i, i + n);
        const hit = byLabel(this.tool.inputs, this.ctx.findInput, label.map(k => k.t));
        if (hit.level > 1 || hit.inputs.length !== 1 || hit.inputs[0]!.id === own.input) continue;
        if (labelWords(hit.inputs[0]!.label).length !== label.length) continue;
        const next = value[i + n]!.t;
        const joined = /^(?:is|to|:|=)$/.test(next);
        if (label.length === 1 && !joined) continue;
        if (!this.ctx.spend()) return null;
        const rest = new ToolClause(value.slice(i), this.tool, { ...this.ctx, last: [own.input], repeat: null }).read();
        if (!rest || !('actions' in rest)) continue;
        const both: ClauseResult = { actions: [{ ...own, value: wordsOf(this.ctx.src, value.slice(0, i)) }, ...rest.actions], free: true };
        const startsBare = byLabel(this.tool.inputs, this.ctx.findInput, this.tokens.slice(0, this.tokens.length - value.length).map(k => k.t)).level < 2;
        if (label.length > 1 && startsBare && !joined) return both;
        const chosen = this.ctx.answers[`part-of-text@${this.slot}`];
        if (chosen === 'more') return both;
        if (chosen === 'text') return done;
        const text = wordsOf(this.ctx.src, value.slice(i));
        return this.ask('part-of-text', text, [{ id: 'text', label: text }, { id: 'more', label: text }]);
      }
    }
    return null;
  }

  /** An input is named and its value is missing or unknown: ask for the value. */
  private unfinished(): ClauseResult {
    const list = this.tokens.map(k => k.t);
    const verb = LEAD.has(list[0]!) || ['edit', 'rewrite', 'rename', 'replace', 'recolour', 'recolor'].includes(list[0]!);
    const body = (verb ? list.slice(1) : list).filter(w => !FILLER.has(w));
    if (!body.length) return null;
    const colourOnly = body.every(w => stem(w) === 'colour');
    if (verb && colourOnly) {
      const inks = this.tool.inputs.filter(i => i.type === 'color');
      if (!inks.length) return { refusal: { code: 'nothing' } };
      const chosen = inks.find(i => i.id === this.answer('which-one'));
      return chosen ? this.pickColour(chosen) : this.ask('which-one', undefined, inks.filter(i => !i.locked).map(i => ({ id: i.id, label: i.label })));
    }
    const hit = verb ? byLabel(this.tool.inputs, this.ctx.findInput, body) : { inputs: [], level: 9 };
    if (hit.inputs.length && hit.level < 4) return this.one(hit.inputs, i => this.askValue(i));
    // "use the highest error correction": the label is there, the option is not known.
    const picksHere = this.tool.inputs.filter(i => picks(i) && namesOf(i).slice(0, -1).some(n => { const l = labelWords(n); return l.length > 0 && l.every(w => body.map(stem).includes(w)); }));
    if ((verb || picksHere.some(i => labelWords(i.label).join() === stem(body[0]!))) && picksHere.length === 1 && body.length <= 6) return this.askOption(picksHere[0]!);
    const noun = body.at(-1)!;
    return verb && list[0] !== 'add' && body.length <= 2 && isPartNoun(noun) && !this.tool.inputs.some(i => nameWords(i.label).map(canon).includes(canon(noun)))
      ? { refusal: { code: 'not-here', subject: noun } } : null;
  }
  private pickColour(input: ChatInput): ClauseResult {
    const chosen = this.tool.palette.find(p => p.name === this.answer('which-colour'));
    return chosen ? this.set(input, chosen.name) : this.askColour(input);
  }
  private askValue(input: ChatInput): ClauseResult {
    if (picks(input)) return this.askOption(input);
    if (input.type === 'color') return this.pickColour(input);
    if (input.type === 'boolean') return this.set(input, input.value !== true);
    const start = `${wordsOf(this.ctx.src, this.tokens)} to `;
    return this.ask(input.type === 'number' ? 'which-number' : 'which-words', input.label, [], { prefill: start });
  }
}

/** `2026-06-03`, "3 June 2026" or "June 3 2026". A date without its year is not enough. */
function isoDate(words: readonly string[]): string | null {
  const text = words.filter(w => w !== ',' && w !== 'of' && w !== 'the').join(' ');
  const plain = /^\d{4}-\d{2}-\d{2}$/.exec(text)?.[0];
  if (plain) return plain;
  const m = /^(\d{1,2})(?:st|nd|rd|th)? ([a-z]+) (\d{4})$/.exec(text) ?? /^([a-z]+) (\d{1,2})(?:st|nd|rd|th)? (\d{4})$/.exec(text);
  if (!m) return null;
  const [day, month] = /^\d/.test(m[1]!) ? [Number(m[1]), m[2]!] : [Number(m[2]), m[1]!];
  const at = MONTHS.findIndex(x => x === month || (month.length >= 3 && x.startsWith(month)));
  return at >= 0 && day >= 1 && day <= 31 ? `${m[3]}-${String(at + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}` : null;
}

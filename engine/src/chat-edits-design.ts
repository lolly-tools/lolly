// SPDX-License-Identifier: MPL-2.0
/** Chat edits for a layered document: finding layers by what a person calls them, and reading one clause at a time. */
import { FILLER, PRONOUNS, QUOTED, canon, compact, editDistance, findColour, isPartNoun, nameWords, nearest, slack, stem } from './chat-edits-words.ts';
import type { ChatToken, ColourMatch } from './chat-edits-words.ts';
import { say, wordsOf } from './chat-edits-words.ts';
import type { ChatAction, ChatAlign, ChatAsset, ChatDesign, ChatLayer, ChatOption, ChatQuestion, ClauseContext, ClauseResult } from './chat-edits.ts';
import { nearestPaletteColour } from './chat-edits.ts';

const ORDINALS: Record<string, number> = { first: 1, '1st': 1, second: 2, '2nd': 2, third: 3, '3rd': 3, fourth: 4, '4th': 4, fifth: 5, '5th': 5, last: -1 };
const COUNTS: Record<string, number> = { both: 2, two: 2, three: 3, four: 4, five: 5, six: 6 };
const ALL = new Set(['all', 'every', 'both', 'each']);
const TEXT_NOUNS = new Set(['text', 'word', 'wording', 'copy', 'label', 'lettering']);
const EVERYTHING = new Set(['everything', 'all', 'all of it', 'all layers', 'everything else', 'the lot', 'the whole thing']);
const ALIGNS: Record<string, ChatAlign> = { left: 'left', right: 'right', centre: 'center', center: 'center', middle: 'center', centred: 'center', centered: 'center' };
const USUAL = ['title', 'heading', 'headline', 'subtitle', 'subheading', 'background', 'photo', 'picture', 'button', 'footer', 'caption'];
const OPTIONS_MAX = 8;

type Fit = (l: ChatLayer) => boolean;
type Found =
  | { layers: ChatLayer[] }
  /** Several layers answer to the name; none when the words only point at something. */
  | { many: ChatLayer[] }
  | { missing: string }
  /** The one layer named does not take this change. */
  | { unfit: ChatLayer }
  | null;

const hasText: Fit = l => l.text !== undefined;
const hasColour: Fit = l => l.kind === 'text' || l.kind === 'shape';
const isImage: Fit = l => l.kind === 'image';
const anyLayer: Fit = l => !l.ground;
const namesOf = (l: ChatLayer): string[] => [l.name, ...(l.aliases ?? [])];
const sameWords = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every(w => b.includes(w));

/** The layer with a shape's words when the shape has none: Button, and Button text. */
function companion(doc: ChatDesign, shape: ChatLayer, fit: Fit): ChatLayer | null {
  const own = nameWords(shape.name);
  const found = doc.layers.filter(l => {
    const have = nameWords(l.name);
    return l !== shape && fit(l) && have.length > own.length && own.every(w => have.includes(w));
  });
  return found.length === 1 ? found[0]! : null;
}

/** Layers whose name answers to these words, best kind of match first. */
function byName(doc: ChatDesign, words: string[]): ChatLayer[] {
  if (!words.length) return [];
  const joined = words.map(compact).join('');
  const levels: Fit[] = [
    l => compact(l.name) === joined || compact(l.id) === joined,
    l => namesOf(l).some(n => compact(n) === joined),
    l => namesOf(l).some(n => sameWords(nameWords(n), words.map(stem))),
    l => namesOf(l).some(n => sameWords(nameWords(n).map(canon), words.map(canon))),
    l => namesOf(l).some(n => { const have = nameWords(n).map(canon); return words.every(w => have.includes(canon(w))); }),
  ];
  for (const level of levels) {
    const found = doc.layers.filter(level);
    if (found.length) return found;
  }
  if (words.length > 3) return [];
  const names = doc.layers.flatMap(l => namesOf(l).map(n => ({ l, n: compact(n) })));
  const close = nearest(joined, names, x => x.n).map(x => x.l);
  if (close.length) return [...new Set(close)];
  // A misspelt usual name, "headr", for a layer called Title.
  const usual = words.length === 1 && slack(words[0]!.length) ? USUAL.filter(w => editDistance(words[0]!, w) === 1) : [];
  return usual.length === 1 ? doc.layers.filter(l => namesOf(l).some(n => nameWords(n).map(canon).includes(canon(usual[0]!)))) : [];
}

/** Find the layers a phrase names, for a change that only some layers take. */
function findLayers(doc: ChatDesign, phrase: string, ctx: ClauseContext, fit: Fit): Found {
  const settled = (found: ChatLayer[]): Found => {
    const fits = found.filter(fit);
    if (fits.length) return { layers: fits };
    const partner = found.length === 1 ? companion(doc, found[0]!, fit) : null;
    return partner ? { layers: [partner] } : { unfit: found[0]! };
  };
  const spoken = phrase.split(' ').filter(Boolean);
  if (spoken.includes(QUOTED) || spoken.length > 24) return null;
  if (!spoken.length || PRONOUNS.has(spoken.filter(w => w !== 'the').join(' '))) {
    const ids = ctx.last.length ? ctx.last : doc.selected;
    const here = ids.flatMap(id => doc.layers.filter(l => l.id === id));
    return here.length ? settled(here) : { many: [] };
  }
  // "both the heading and the subhead", "the strip or the photo"
  const either = spoken.includes('or');
  const parts = phrase.split(/ (?:and|or|,) (?:the )?/).map(p => p.replace(/^(?:both|all|either) /, ''));
  if (parts.length > 1) {
    const found: ChatLayer[] = [];
    for (const one of parts) {
      const layer = findLayers(doc, one, ctx, fit);
      if (!layer || !('layers' in layer)) return layer;
      found.push(...layer.layers);
    }
    return either ? { many: [...new Set(found)] } : { layers: [...new Set(found)] };
  }
  let words = spoken.filter(w => !FILLER.has(w)).map(w => w.replace(/'s$/, ''));
  let every = false;
  let count = 0;
  const called = doc.layers.some(l => compact(l.name) === words.map(compact).join(''));
  while (!called && words.length > 1 && (ALL.has(words[0]!) || Object.hasOwn(COUNTS, words[0]!))) { every = true; count = COUNTS[words[0]!] ?? count; words = words.slice(1); }
  let ordinal = 0;
  if (words.length > 1 && Object.hasOwn(ORDINALS, words[0]!)) { ordinal = ORDINALS[words[0]!]!; words = words.slice(1); }
  if (!words.length || words.length > 6) return null;
  const last = words.at(-1)!;
  const plural = /[^s]s$/.test(last) && stem(last) !== last;

  const pick = (all: ChatLayer[]): Found => {
    if (ordinal) {
      const one = ordinal < 0 ? all.at(-1) : all.find(l => new RegExp(`(?:^|\\D)${ordinal}$`).test(l.name)) ?? all[ordinal - 1];
      return one ? settled([one]) : { missing: last };
    }
    const fits = all.filter(fit);
    // "two photos" out of five does not say which two.
    if (count && fits.length !== count) return null;
    if (all.length === 1 || every || plural) return settled(all);
    return fits.length === 1 ? { layers: fits } : { many: fits };
  };

  // "text" alone is every text layer, not the one called Button text.
  let found = words.length === 1 && TEXT_NOUNS.has(stem(last)) ? doc.layers.filter(l => l.kind === 'text' && compact(l.name) === compact(last)) : byName(doc, words);
  if (!found.length && words.length > 1 && TEXT_NOUNS.has(stem(last))) {
    const base = byName(doc, words.slice(0, -1));
    if (base.length === 1 && !hasText(base[0]!) && !companion(doc, base[0]!, hasText)) return { unfit: base[0]! };
    if (base.length) return pick(base);
  }
  if (!found.length && words.length === 1) {
    if (TEXT_NOUNS.has(stem(last))) found = doc.layers.filter(l => l.kind === 'text');
    // A picture with a name of its own, such as Logo or Chart, is not "the photo".
    else if (canon(last) === 'photo') found = doc.layers.filter(l => isImage(l) && !nameWords(l.name).some(w => isPartNoun(w)));
    else if (stem(last) === 'shape' || stem(last) === 'box') found = doc.layers.filter(l => l.kind === 'shape' && !l.ground);
  }
  if (!found.length) found = doc.layers.filter(l => l.text && compact(l.text) === words.map(compact).join(''));
  if (!found.length) return words.length <= 2 && isPartNoun(last) ? { missing: last } : null;
  return pick(found);
}

function assetWords(a: ChatAsset): string[] {
  return [...new Set([...nameWords(a.name), ...nameWords(a.id.split('/').slice(1).join(' '))])];
}

const folder = (id: string | undefined): string => (id ?? '').split('/').slice(0, -1).join('/');

/** Pictures by name: every word has to belong, and the closest name wins. */
function findAssets(assets: readonly ChatAsset[], phrase: string, like: string | undefined): ChatAsset[] {
  const words = phrase.split(' ').filter(w => !FILLER.has(w) && !['one', 'version', 'variant', 'file', 'instead'].includes(w)).map(stem);
  if (!words.length) return [];
  const hits = assets.filter(a => words.every(w => assetWords(a).includes(w)))
    .map(a => ({ a, extra: assetWords(a).filter(w => !words.includes(w) && w !== 'logo').length + (like && folder(a.id) !== folder(like) ? 10 : 0) }));
  const best = Math.min(...hits.map(h => h.extra));
  return hits.filter(h => h.extra === best).map(h => h.a);
}

const MANY = '(?: (?:a|bit|little|lot|touch|much|way|far|even|slightly|some|tiny))*';
const SET = '(?:change|set|update|edit|make|turn|switch|rewrite|rename|give|have|get)';
const RE = {
  hide: /^(?:hide|remove|delete|get rid of|take (?:out|away|off)|(?:turn|switch) off|drop|lose|without|no) (?<t>.+)$/,
  show: /^(?:show|unhide|reveal|bring back|(?:turn|switch) on|display|restore|add)(?: back)? (?<t>.+?)(?: again| back)?$/,
  onOff: /^(?:(?:turn|switch|take|make|set) )?(?<t>.+?) (?<v>on|off|hidden|invisible|visible)$/,
  toEnd: /^(?:(?:bring|send|move|put|push|pull|place) )?(?<t>.+?) (?:to|at|in|on) (?:the )?(?:very )?(?<v>front|back|top|bottom)(?: layer| of everything| of the (?:stack|pile))?$/,
  byOne: /^(?:bring|send|move|push|pull) (?<t>.+?) (?<v>forward|forwards|backward|backwards)(?: (?:one|by one|a (?:step|layer|level|bit)|one (?:step|layer|level)))?$/,
  back: /^(?:bring|send|move|push) (?<t>.+?) back$/,
  around: /^(?:bring|send|move|put|push|pull|place) (?<t>.+?) (?<v>behind|below|under|beneath|above|in front of|on top of|over) (?:everything|everything else|all|all of it|the rest)$/,
  select: /^(?:select|pick|choose|click(?: on)?|highlight) (?<t>.+)$/,
  align: /^(?:align|justify) (?<t>.+?) (?:to |on |in )?(?:the )?(?<v>left|right|centre|center|middle)$/,
  alignLead: /^(?:(?<v>left|right|centre|center) (?:align|justify)|(?<w>centre|center|middle)) (?<t>.+)$/,
  aligned: /^(?:(?:make|set|have|get) )?(?<t>.+?) (?:is |be |to be )?(?:(?<v>left|right|centre|center) aligned|(?<w>centred|centered)|aligned (?:to the )?(?<x>left|right|centre|center))$/,
  alignMove: /^(?:move|put|set) (?<t>.+ (?:text|words)) (?:to|in|on) (?:the )?(?<v>left|right|centre|center|middle)$/,
  alignBare: /^(?:align|justify)(?: (?<t>.+))?$/,
  scale: new RegExp(`^(?:(?:make|have|get|set) )?(?<t>.+?)(?: (?:is|be|to be|needs to be|should be|text|size))?${MANY} (?<v>bigger|larger|smaller|tinier)$`),
  scaleLead: /^(?<v>bigger|larger|smaller|enlarge|grow|shrink|reduce|increase|decrease|scale up|scale down)(?: the size of)?(?: (?<t>.+?))?(?: (?:text )?size)?$/,
  size: new RegExp(`^(?:(?:${SET}|increase|decrease|reduce) )?(?<t>.*?) ?(?<s>(?:(?:font|text|type) )?size)?(?: (?:to|at|is|be|=|:|should be))* (?<n>\\d+(?:\\.\\d+)?) ?(?<u>px|pixel|pixels|pt|point|points)?$`),
  sizeOf: /^(?:(?:change|set|make) )?(?:the )?(?:(?:font|text|type) )?(?<s>size) (?:of|for) (?<t>.+?) (?:to|at|=|:) (?<n>\d+(?:\.\d+)?) ?(?<u>px|pixels?|pt|points?)?$/,
  colourOf: new RegExp(`^(?:(?:${SET}|paint) )?(?:the )?(?:colou?r|fill|shade)(?: (?:of|on|for) (?<t>.+?))?(?: (?:to|as|into|:|=|be|is) (?<c>.+))?$`),
  colourAfter: new RegExp(`^(?:${SET} )?(?<t>.+?)(?<p> text)? (?:colou?r|fill)(?: (?:to|in|into|as|:|=|be|is|should be))*(?: (?<c>.+))?$`),
  colourAs: /^(?:(?:make|paint|colou?r|turn|set|give) )?(?<t>.+?) (?:the |be the |is the |to the |in the )?same (?:colou?r )?as (?:the )?(?<o>.+)$/,
  recolour: /^(?:recolou?r|colou?r|paint|tint)(?: (?<t>.+))?$/,
  colourVerb: /^(?<v>make|turn|paint|colou?r|recolou?r|fill|tint|have|give|want|change|set|update|switch) (?<r>.+)$/,
  textOf: /^(?:change|set|update|edit|rewrite|replace|make) (?:the )?(?:text|words|wording|copy)(?: (?:of|in|on|for) (?<t>.+?))? (?:to|:|as|with|say) (?<x>.+)$/,
  textSay: new RegExp(`^(?:${SET} )?(?<t>.+?) (?:to say|to read|so it (?:says|reads)|should (?:say|read)|must (?:say|read)|says?|reads?|saying)(?: :)? (?<x>.+)$`),
  textTo: /^(?<v>change|set|update|edit|rename|rewrite|replace|swap|make) (?<t>.+?) (?:to|as|with|by|for|:|=) (?<x>.+)$/,
  textColon: /^(?<t>[^:]+?) : (?<x>.+)$/,
  textWrite: /^(?:write|type|enter|put|add) (?<x>.+) (?:on|in|into) (?<t>.+)$/,
  textBare: /^(?:change|edit|update|rewrite|rename|replace|set) (?<t>.+)$/,
  swapWords: /^(?:change|replace|swap) (?<a>.+?) (?:to|with|for|by) (?<b>.+?)(?: (?:on|in) (?<t>[^~]+))?$/,
  asset: /^(?:swap|change|switch|replace|set) (?<t>.+?) (?:for|to|with|by) (?<a>.+)$/,
  assetUse: /^(?:use|switch to|swap in|put in) (?<a>.+)$/,
};

export function designClause(tokens: ChatToken[], doc: ChatDesign, ctx: ClauseContext): ClauseResult {
  return new DesignClause(tokens, doc, ctx).read() ?? afterOther(tokens, doc, ctx);
}

const layerOption = (l: ChatLayer): ChatOption => {
  const snippet = l.text?.trim().replace(/\s+/g, ' ');
  const detail = snippet ? `${l.kind} · “${snippet.length > 24 ? `${snippet.slice(0, 23).trimEnd()}…` : snippet}”` : l.aliases?.[0] ? `${l.kind} · ${l.aliases[0]}` : l.kind;
  return { id: l.id, label: l.name, detail };
};

/** What a clause means only after an earlier clause: ", the photo", "and centred". */
function afterOther(tokens: ChatToken[], doc: ChatDesign, ctx: ClauseContext): ClauseResult {
  const same = ctx.repeat;
  if (!same || !('layer' in same) || same.type === 'set_text' || same.type === 'set_asset') return null;
  const phrase = say(tokens);
  const found = PRONOUNS.has(phrase) ? null : findLayers(doc, phrase, { ...ctx, last: [] }, anyLayer);
  if (found && 'layers' in found) return { actions: found.layers.map(l => ({ ...same, layer: l.id })) };
  const it: ChatToken = { t: 'it', start: tokens[0]!.start, end: tokens[0]!.start };
  return new DesignClause([it, ...tokens], doc, ctx).read();
}

/** One clause of an instruction, read against the document. */
class DesignClause {
  private readonly tokens: ChatToken[];
  private readonly doc: ChatDesign;
  private readonly ctx: ClauseContext;
  /** The clause folded to one line, for the patterns. */
  private readonly f: string;
  private readonly slot: string;

  constructor(tokens: ChatToken[], doc: ChatDesign, ctx: ClauseContext) {
    this.tokens = tokens;
    this.doc = doc;
    this.ctx = ctx;
    this.f = say(tokens);
    this.slot = String(tokens[0]!.start);
  }

  read(): ClauseResult {
    return this.order() ?? this.visibility() ?? this.pick() ?? this.align() ?? this.size() ?? this.colour()
      ?? this.swapWords() ?? this.picture() ?? this.words() ?? this.unfinished();
  }

  /** The first of these patterns that both matches and names something. */
  private first(patterns: readonly RegExp[], use: (g: Record<string, string | undefined>, m: RegExpExecArray) => ClauseResult): ClauseResult {
    for (const re of patterns) {
      const m = re.exec(this.f);
      const done = m ? use(m.groups ?? {}, m) : null;
      if (done) return done;
    }
    return null;
  }

  /** The tokens a folded run of words covers, counted from `from`. */
  private tokensAt(from: number, length: number): ChatToken[] {
    let at = 0;
    return this.tokens.filter(k => { const here = at; at += k.t.length + 1; return here >= from && here < from + length; });
  }
  /** The end of the clause as typed: open-ended words come last in their pattern. */
  private tail(text: string): ChatToken[] { return this.tokensAt(this.f.length - text.length, text.length); }

  private ask(code: ChatQuestion['code'], subject: string | undefined, options: ChatQuestion['options'], more: Partial<ChatQuestion> = {}): ChatQuestion {
    return { slot: `${code}@${this.slot}`, code, ...(subject === undefined ? {} : { subject }), options: options.slice(0, OPTIONS_MAX), ...more };
  }
  private answer(code: ChatQuestion['code']): string | undefined { return this.ctx.answers[`${code}@${this.slot}`]; }

  /** Resolve who is meant, then make the change; or say what is missing. */
  private on(phrase: string | undefined, fit: Fit, act: (l: ChatLayer) => ChatAction | ChatQuestion): ClauseResult {
    const open: Fit = l => fit(l) && !l.locked;
    let found = findLayers(this.doc, phrase ?? '', this.ctx, fit);
    if (!found) return null;
    if ('unfit' in found) return { refusal: { code: 'cannot', subject: found.unfit.name } };
    if (!('layers' in found)) {
      const chosen = this.doc.layers.find(l => l.id === this.answer('which-one') && open(l));
      if (!chosen) {
        const some = 'many' in found && found.many.length ? found.many.filter(open) : this.doc.layers.filter(l => open(l) && l.visible);
        if (!some.length) return { refusal: { code: 'nothing' } };
        return { question: this.ask('which-one', 'missing' in found ? found.missing : undefined, some.map(layerOption), 'missing' in found ? { missing: true } : {}) };
      }
      found = { layers: [chosen] };
    }
    const actions: ChatAction[] = [];
    for (const l of found.layers) {
      const done = act(l);
      if ('slot' in done) return { question: done };
      actions.push(done);
    }
    return { actions };
  }

  private order(): ClauseResult {
    return this.first([RE.around], g => this.on(g.t, anyLayer, l => ({ type: 'reorder', layer: l.id, to: /above|front|top|over/.test(g.v!) ? 'front' : 'back' })))
      ?? this.first([RE.toEnd], g => this.on(g.t, anyLayer, l => ({ type: 'reorder', layer: l.id, to: /front|top/.test(g.v!) ? 'front' : 'back' })))
      ?? this.first([RE.byOne], g => this.on(g.t, anyLayer, l => ({ type: 'reorder', layer: l.id, to: g.v!.startsWith('f') ? 'forward' : 'backward' })))
      ?? this.first([RE.back], g => this.on(g.t, anyLayer, l => {
        const to = this.answer('which-meaning');
        return to === 'back' || to === 'backward' ? { type: 'reorder', layer: l.id, to }
          : this.ask('which-meaning', l.name, [{ id: 'backward', label: l.name }, { id: 'back', label: l.name }]);
      }));
  }

  private visibility(): ClauseResult {
    const set = (phrase: string | undefined, visible: boolean) => this.on(phrase, anyLayer, l => ({ type: 'set_visible', layer: l.id, visible }));
    return this.first([RE.hide], g => (EVERYTHING.has(g.t!) ? { refusal: { code: 'everything' } } : set(g.t, false)))
      ?? this.first([RE.show], g => set(g.t, true))
      ?? this.first([RE.onOff], g => set(g.t, g.v === 'on' || g.v === 'visible'));
  }

  private pick(): ClauseResult {
    return this.first([RE.select], g => this.on(g.t, anyLayer, l => ({ type: 'select', layer: l.id })));
  }

  private align(): ClauseResult {
    const set = (phrase: string | undefined, align: ChatAlign) => this.on(phrase, hasText, l => ({ type: 'set_align', layer: l.id, align }));
    return this.first([RE.align, RE.aligned, RE.alignLead, RE.alignMove], g => set(g.t, ALIGNS[(g.v ?? g.w ?? g.x)!]!))
      ?? this.first([RE.alignBare], g => {
        const chosen = ALIGNS[this.answer('which-align') ?? ''];
        return chosen ? set(g.t, chosen) : this.on(g.t, hasText, l => this.ask('which-align', l.name, ['left', 'center', 'right'].map(id => ({ id, label: id }))));
      });
  }

  private size(): ClauseResult {
    return this.first([RE.sizeOf, RE.size], g => {
      const size = Number(g.n);
      const set = () => this.on(g.t, hasText, l => ({ type: 'set_size', layer: l.id, size }));
      if (g.s || g.u) return set();
      // "set the price to 12" could be its size or its words.
      if (!/^(?:make|set|change)\b/.test(this.f)) return null;
      const chosen = this.answer('which-meaning');
      if (chosen === 'size') return set();
      return this.on(g.t, hasText, l => (chosen === 'words' ? { type: 'set_text', layer: l.id, text: String(size) }
        : this.ask('which-meaning', l.name, [{ id: 'words', label: String(size) }, { id: 'size', label: String(size) }])));
    }) ?? this.first([RE.scaleLead, RE.scale], g => this.on(g.t, hasText, l => ({ type: 'scale', layer: l.id, direction: /big|larg|grow|increase|up/.test(g.v!) ? 'bigger' : 'smaller' })));
  }

  private named(phrase: string | undefined): ColourMatch {
    return phrase ? findColour(phrase.split(' '), this.doc.palette, this.doc.brandOnly) : null;
  }
  /** `onWords` colours the words of a shape that has its own. */
  private paint(phrase: string | undefined, c: ColourMatch, onWords = false, rawColour?: string): ClauseResult {
    const chosen = this.doc.palette.find(p => p.name === this.answer('which-colour'))?.name;
    return this.on(phrase, onWords ? hasText : hasColour, l => {
      const colour = c?.kind === 'one' ? c.colour : chosen;
      if (colour) return { type: 'set_colour', layer: l.id, colour, ...(onWords && l.kind === 'shape' ? { part: 'text' as const } : {}) };
      if (!c && this.doc.brandOnly && rawColour) {
        const off = findColour(rawColour.split(' '), this.doc.palette, false);
        if (off?.kind === 'one' && nearestPaletteColour(off.colour, this.doc.palette)) {
          return { type: 'set_colour', layer: l.id, colour: off.colour, ...(onWords && l.kind === 'shape' ? { part: 'text' as const } : {}) };
        }
      }
      return this.ask('which-colour', l.name, (c?.kind === 'many' ? c.colours : this.doc.palette).map(p => ({ id: p.name, label: p.name })));
    });
  }
  private colour(): ClauseResult {
    return this.first([RE.colourAs], g => {
      const from = findLayers(this.doc, g.o!, this.ctx, l => l.fill !== undefined);
      const fill = from && 'layers' in from && from.layers.length === 1 ? from.layers[0]!.fill?.toLowerCase() : undefined;
      if (!fill) return null;
      return this.paint(g.t, { kind: 'one', colour: this.doc.palette.find(p => p.value.toLowerCase() === fill)?.name ?? fill, exact: true });
    }) ?? this.first([RE.colourOf, RE.colourAfter], g => this.paint(g.t, this.named(g.c), !!g.p, g.c))
      ?? this.first([RE.colourVerb], g => (/^(?:change|set|update|switch)$/.test(g.v!) ? null : this.colourSplit(g.r!)))
      ?? this.first([RE.recolour], g => this.paint(g.t, null));
  }
  /** "heading honey", "honey heading", "heading in honey": some split fits both. */
  private colourSplit(rest: string): ClauseResult {
    const list = rest.split(' ');
    if (list.length > 14) return null;
    let asked: ClauseResult = null;
    let offBrand: ClauseResult = null;
    for (let i = 1; i < list.length; i++) {
      const orders = [[list.slice(0, i), list.slice(i)], [list.slice(i), list.slice(0, i)]] as const;
      for (const [who, what] of orders) {
        const colourWords = what.join(' ').replace(/^(?:(?:to|should) be|to|in|into|with|is|be|as|:|=) /, '');
        const c = this.named(colourWords);
        const target = who.join(' ').replace(/ (?:to be|should be|to|in|into|with|is|be|:|=)$/, '');
        const shape = / (?:text|words)$/.test(target) ? byName(this.doc, target.split(' ').slice(0, -1).filter(w => !FILLER.has(w))) : [];
        const onWords = shape.length === 1 && shape[0]!.kind === 'shape' && hasText(shape[0]!);
        if (!c) {
          if (this.doc.brandOnly && !offBrand) {
            const off = findColour(colourWords.split(' '), this.doc.palette, false);
            if (off?.kind === 'one' && nearestPaletteColour(off.colour, this.doc.palette)) {
              const maybe = this.on(target, onWords ? hasText : hasColour, l => ({ type: 'set_colour', layer: l.id, colour: off.colour, ...(onWords ? { part: 'text' as const } : {}) }));
              if (maybe && 'actions' in maybe) offBrand = maybe;
            }
          }
          continue;
        }
        const done = this.paint(target, c, onWords, colourWords);
        if (done && 'actions' in done) return done;
        asked ??= done;
      }
    }
    return asked ?? offBrand;
  }

  /** Words between quotation marks, or a layer's own words, replaced where they stand. */
  private swapWords(): ClauseResult {
    return this.first([RE.swapWords], (g, m) => {
      const a = this.tokensAt(this.f.indexOf(g.a!, m[0].indexOf(' ')), g.a!.length);
      const from = wordsOf(this.ctx.src, a);
      const quoted = a.length === 1 && a[0]!.quote !== undefined;
      const whole = (l: ChatLayer): boolean => l.text?.toLowerCase() === from.toLowerCase();
      if (!quoted && !this.doc.layers.some(whole)) {
        const named = findLayers(this.doc, g.a!, this.ctx, anyLayer);
        if (named) return null;
      }
      const inside = new RegExp(`(?<![\\p{L}\\p{N}])${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu');
      let holders = this.doc.layers.filter(l => !!l.text && inside.test(l.text));
      const afterA = this.tokens.slice(this.tokens.indexOf(a.at(-1)!) + 2);
      let b = afterA;
      const place = g.t ? findLayers(this.doc, g.t, this.ctx, hasText) : null;
      if (place && 'layers' in place) {
        holders = holders.filter(l => place.layers.includes(l));
        b = afterA.slice(0, g.b!.split(' ').length);
      }
      if (!holders.length || !b.length) return null;
      const one = holders.length === 1 ? holders[0]! : holders.find(l => l.id === this.answer('which-one'));
      if (!one) return { question: this.ask('which-one', undefined, holders.map(layerOption)) };
      const hit = inside.exec(one.text!)!;
      const text = one.text!.slice(0, hit.index) + wordsOf(this.ctx.src, b) + one.text!.slice(hit.index + hit[0].length);
      return { actions: [{ type: 'set_text', layer: one.id, text }], free: b.at(-1)!.quote === undefined && b === afterA };
    });
  }

  private picture(): ClauseResult {
    const { assets, layers } = this.doc;
    if (!assets?.length) return null;
    const place = (l: ChatLayer, hits: ChatAsset[]): ChatAction | ChatQuestion => {
      const one = hits.length === 1 ? hits[0] : hits.find(a => a.id === this.answer('which-asset'));
      return one ? { type: 'set_asset', layer: l.id, asset: one.id } : this.ask('which-asset', l.name, hits.map(a => ({ id: a.id, label: a.name })));
    };
    return this.first([RE.assetUse], g => {
      const hits = findAssets(assets, g.a!, undefined);
      if (!hits.length) return null;
      const kin = layers.filter(l => isImage(l) && l.asset && hits.some(a => folder(a.id) === folder(l.asset)));
      if (kin.length !== 1) return this.on('photo', isImage, l => place(l, hits));
      const done = place(kin[0]!, hits);
      return 'slot' in done ? { question: done } : { actions: [done] };
    }) ?? this.first([RE.asset], g => {
      const found = findLayers(this.doc, g.t!, this.ctx, isImage);
      const target = found && 'layers' in found && found.layers.length === 1 ? found.layers[0]! : null;
      const hits = target ? findAssets(assets, g.a!, target.asset) : [];
      return target && hits.length ? this.on(g.t, isImage, l => place(l, hits)) : null;
    });
  }

  private write(phrase: string | undefined, x: ChatToken[]): ClauseResult {
    const text = wordsOf(this.ctx.src, x);
    if (!text) return null;
    const done = this.on(phrase, hasText, l => ({ type: 'set_text', layer: l.id, text }));
    return done && 'actions' in done ? { ...done, free: x.length > 1 || x[0]!.quote === undefined } : done;
  }
  private words(): ClauseResult {
    return this.first([RE.textSay, RE.textOf], g => this.write(g.t, this.tail(g.x!)))
      ?? this.first([RE.textTo, RE.textColon], g => this.wordsOrColour(g.t!, g.x!))
      ?? this.first([RE.textWrite], (g, m) => this.write(g.t, this.tokensAt(m[0].indexOf(' ') + 1, g.x!.length)))
      ?? (RE.colourVerb.test(this.f) ? null : this.colourSplit(this.f));
  }
  /** "change the heading to Sky" is its words or its colour, and only one of those for most layers. */
  private wordsOrColour(phrase: string, value: string): ClauseResult {
    const x = this.tail(value);
    const c = x.length === 1 && x[0]!.quote !== undefined ? null : this.named(value);
    const found = findLayers(this.doc, phrase, this.ctx, l => hasText(l) || hasColour(l));
    if (found && 'layers' in found) {
      const first = found.layers[0]!;
      const holdsWords = found.layers.some(l => hasText(l) || !!companion(this.doc, l, hasText));
      if (!holdsWords && first.kind === 'shape') return this.paint(phrase, c);
      if (c && holdsWords && (c.kind === 'many' || c.exact)) {
        if (value.startsWith('#')) return this.paint(phrase, c);
        const chosen = this.answer('which-meaning');
        if (chosen === 'colour') return this.paint(phrase, c);
        if (chosen !== 'words') return { question: this.ask('which-meaning', first.name, [{ id: 'colour', label: c.kind === 'one' ? c.colour : value }, { id: 'words', label: wordsOf(this.ctx.src, x) }]) };
      }
    }
    return this.write(phrase, x);
  }

  /** "change the wording", with nothing to change it to. */
  private unfinished(): ClauseResult {
    return this.first([RE.textBare], g => this.on(g.t, hasText, l => this.ask('which-words', l.name, [], { prefill: `${wordsOf(this.ctx.src, this.tokens)} to ` })));
  }
}

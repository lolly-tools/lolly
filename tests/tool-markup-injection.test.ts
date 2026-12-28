// SPDX-License-Identifier: MPL-2.0
/**
 * Text a person or a shared link supplies stays text in every community tool.
 *
 * A template may print a value raw (`{{{x}}}`) when its hook has escaped the value, so
 * the escaping lives in many files. This suite mounts each tool through the CLI bridge,
 * puts hostile text into every input, sub-field and table cell, in turn with each choice
 * the tool offers, and parses what the tool would paint. No event handler, no address
 * that runs code and no executable script may come from the text.
 *
 * Template scripts do not run here. What they build from the inputs is out of reach.
 *
 * Run with: node --test tests/tool-markup-injection.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import ts from 'typescript';
import { createCliBridge } from '../shells/cli/src/bridge.ts';
import { loadTool } from '../engine/src/loader.ts';
import { createRuntime } from '../engine/src/runtime.ts';
import { createTextStory } from '../engine/src/text-story-document.ts';

const COMMUNITY = new URL('../community/', import.meta.url);
const ids = readdirSync(COMMUNITY).filter((id) => existsSync(new URL(`${id}/tool.json`, COMMUNITY))).sort();
const only = process.env.LOLLY_INJECT_TOOL;

/** One text per place a value can be printed: an attribute, a tag, a script, a sheet, a comment, an address, Markdown. */
const HOSTILE = [
  `"><img src=x onerror=hostile()><b title="`,
  `'><svg onload=hostile()></svg><b title='`,
  `x onmouseover=hostile() y=`,
  `</script></style></title></textarea>--><img src=x onerror=hostile()>`,
  `javascript:hostile()`,
  `![ [x](data:,) y](onerror=hostile()//) [a](javascript:hostile())`,
  `*/hostile();//'+hostile()+'"+hostile()+"\${hostile()}`,
];
/** Every text at once, for the many choices a tool offers. */
const ALL = HOSTILE.join(' ');
const TEXT = new Set(['text', 'longtext', 'url', 'date', 'time', 'datetime-local']);
const URL_ATTR = /^(?:.*:)?(?:href|src|action|formaction|data|poster|srcdoc)$/;

/** Fields that hold a machine's own format or name another row, and refuse any other text.
 *  A refusal stops the hook, so each keeps the tool's value here and gets the text on its own. */
const STRICT: Record<string, string[]> = { design: ['textDocument', 'textStory', 'group', 'frame', 'layoutOwner', 'pageId'], 'text-helper': ['operation', 'settings'] };
/** Choices a hook refuses beside other values, so it stops on purpose. */
const REFUSED = new Set(['boxes.kind=group']);
/** A shorter run of the work these tools do before they draw. The text goes through the same code. */
const QUICK: Record<string, Values> = { growth: { steps: 20 } };
/** Hooks that need a page, which this suite does not give them. */
const NEEDS_PAGE = new Set(['darkroom']);

interface Field { id: string; type?: string; options?: Array<{ value: unknown }>; default?: unknown; fields?: Field[]; columns?: unknown }
type Values = Record<string, unknown>;

/** Hostile text in every text field; the tool's own value in the rest. */
function fill(field: Field, text: string): unknown {
  if (TEXT.has(field.type ?? 'text')) return text;
  if (field.type === 'table') {
    const own = field.default as { columns?: string[]; rows?: string[][] } | undefined;
    const columns = own?.columns?.length ? own.columns : ['A', 'B', 'C'];
    return { columns, rows: [columns.map(() => text), columns.map(() => text), ...(own?.rows ?? []).slice(0, 2)] };
  }
  if (field.type === 'blocks') {
    const fields = field.fields ?? [];
    // An id has to be short, and the tool's own rows keep theirs because other rows name them.
    const texts = Object.fromEntries(fields.filter((f) => TEXT.has(f.type ?? 'text')).map((f) => [f.id, /id$/i.test(f.id) ? text.slice(0, 120) : text]));
    const rest = Object.fromEntries(fields.filter((f) => !TEXT.has(f.type ?? 'text') && f.type !== 'asset').map((f) => [f.id, f.default ?? '']));
    const own = Array.isArray(field.default) ? (field.default as Values[]).slice(0, 2) : [];
    return [{ ...rest, ...texts }, ...own.map((row) => ({ ...row, ...texts, ...Object.fromEntries(Object.entries(row).filter(([key]) => /id$/i.test(key))) }))];
  }
  return undefined;
}

/** A Design text box whose words come from a story in the text document. */
function designStory(text: string): Values {
  const story = createTextStory('story', text, (index) => `p${index}`);
  story.frameIds = ['box'];
  story.defaultStyle = 'body';
  const styles = [{ id: 'body', name: 'Body', kind: 'paragraph', paragraph: { character: { font: 'font', size: 48, weight: 400, color: '#163a42' } } }];
  const fonts = [{ id: 'font', family: 'SUSE', sha256: createHash('sha256').update(readFileSync(new URL('../shells/web/public/fonts/SUSE[wght].ttf', import.meta.url))).digest('hex'), faceIndex: 0, source: { kind: 'bundled', path: '/fonts/SUSE[wght].ttf' } }];
  return {
    textDocument: JSON.stringify({ version: 1, stories: [story], styles, fonts }),
    boxes: [{ id: 'box', kind: 'text', text: '', textStory: 'story', textFrame: JSON.stringify({ mode: 'auto-height', inset: { top: 8, right: 8, bottom: 8, left: 8 }, columns: { count: 1, gutter: 0, balance: false }, verticalAlign: 'top' }), x: 10, y: 10, w: 700, h: 200, rotate: 0 }],
  };
}

/** One strict sub-field holding the text, on the tool's own rows. */
function inBlocks(inputs: Field[], field: string): Values {
  const input = inputs.find((i) => i.fields?.some((f) => f.id === field))!;
  return { [input.id]: ((input.default ?? []) as Values[]).map((row) => ({ ...row, [field]: ALL })) };
}

function filled(inputs: Field[], text: string): Values {
  const out: Values = {};
  for (const input of inputs) { const v = fill(input, text); if (v !== undefined) out[input.id] = v; }
  return out;
}

/** The value sets to mount: each text alone, all of them beside each choice, and each typed input holding them. */
function* variants(inputs: Field[]): Generator<[string, Values]> {
  for (const text of HOSTILE) yield [text, filled(inputs, text)];
  const text = ALL, base = filled(inputs, ALL);
  for (const input of inputs) {
    for (const option of input.type === 'select' ? input.options ?? [] : []) yield [`${input.id}=${option.value}`, { ...base, [input.id]: option.value }];
    if (input.type === 'boolean') yield [`${input.id} flipped`, { ...base, [input.id]: !input.default }];
    if (input.type === 'select' || input.type === 'color' || input.type === 'number' || input.type === 'boolean') yield [`${input.id} hostile`, { ...base, [input.id]: text }];
    for (const field of input.type === 'blocks' ? input.fields ?? [] : []) {
      const with_ = (value: unknown): Values => ({ ...base, [input.id]: (base[input.id] as Values[]).map((row) => ({ ...row, [field.id]: value })) });
      for (const option of field.type === 'select' ? field.options ?? [] : []) yield [`${input.id}.${field.id}=${option.value}`, with_(option.value)];
      if (!TEXT.has(field.type ?? 'text') && field.type !== 'asset') yield [`${input.id}.${field.id} hostile`, with_(text)];
    }
  }
}

/** Whether the text has left its string or comment and become code. */
function runsHostile(script: string): boolean {
  if (!script.includes('hostile')) return false;
  let found = false;
  const visit = (node: ts.Node): void => {
    if (ts.isIdentifier(node) && node.text === 'hostile') found = true;
    else ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile('template.js', script, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS));
  return found;
}

const page = new JSDOM('<!doctype html><body></body>').window.document;
/** What in this markup would run `hostile()`. */
function live(html: string): string[] {
  const found: string[] = [];
  if (!html.includes('hostile')) return found;
  const box = page.createElement('div');
  box.innerHTML = html.replace(/;base64,[\w+/=]{99,}/g, ';base64,'); // picture bytes hold no text and are slow to parse
  for (const el of box.querySelectorAll('*')) {
    for (const attr of el.attributes) {
      if (/^on/i.test(attr.name) && attr.value.includes('hostile')) found.push(`<${el.localName} ${attr.name}="${attr.value.slice(0, 40)}">`);
      if (URL_ATTR.test(attr.name) && /^\s*javascript:/i.test(attr.value.replace(/[\s\p{Cc}]+/gu, ''))) found.push(`<${el.localName} ${attr.name}="${attr.value.slice(0, 40)}">`);
    }
    if (el.localName === 'script' && !/json/i.test(el.getAttribute('type') ?? '') && runsHostile(el.textContent!)) found.push('script text');
  }
  return found;
}

test('the check itself sees each kind of breakout', () => {
  assert.equal(live('<img src=x onerror=hostile()>').length, 1);
  assert.equal(live('<svg><a xlink:href=" java\nscript:hostile()"></a></svg>').length, 1);
  assert.equal(live('<script>hostile()</script>').length, 1);
  assert.equal(live(`<script>var a = ''+hostile()+'';</script>`).length, 1);
  assert.deepEqual(live(`<script>var a = '"+hostile()+"'; // hostile()\n</script>`), []);
  assert.deepEqual(live(`<p title="onerror=hostile()">${HOSTILE[0]!.replace(/[<>"]/g, '')}</p><script type="application/json">"hostile()"</script>`), []);
});

for (const id of ids.filter((x) => !only || only.split(',').includes(x))) {
  test(`${id}: hostile text stays text`, { timeout: 240_000 }, async (t) => {
    const dom = new JSDOM('<!doctype html><body><div id="canvas"></div></body>');
    const host = await createCliBridge({ dom: dom as never });
    host.log = () => {};
    const tool = await loadTool(id, (async (path: string) => readFileSync(new URL(path, COMMUNITY), 'utf8')) as never);
    const problems = new Map<string, string>();
    const refused = new Set<string>();
    const inputs = (tool.manifest.inputs ?? []) as Field[], strict = STRICT[id] ?? [];
    const cases = [...variants(inputs.filter((i) => !strict.includes(i.id)).map((i) => (i.fields ? { ...i, fields: i.fields.filter((f) => !strict.includes(f.id)) } : i))), ...strict.map((field): [string, Values] => [`${field} strict`, inputs.some((i) => i.id === field) ? { [field]: ALL } : inBlocks(inputs, field)]),
      ...(id === 'design' ? HOSTILE.map((text): [string, Values] => ['a text story', designStory(text)]) : [])];
    let mounts = 0;
    for (const [name, values] of cases) {
      let runtime: Awaited<ReturnType<typeof createRuntime>> | null = null;
      try {
        runtime = await createRuntime(tool, host, structuredClone({ ...QUICK[id], ...values }) as never);
        mounts++;
        // A hook that stopped has drawn nothing from the text, which would pass unseen.
        const stopped = runtime.hookErrors.map((e) => e.message);
        if (stopped.length && !name.endsWith(' strict') && !name.endsWith(' hostile') && !REFUSED.has(name) && !NEEDS_PAGE.has(id)) problems.set(`the hook stopped: ${stopped[0]}`, name);
        for (const hit of live(runtime.getHydrated())) if (!problems.has(hit)) problems.set(hit, name);
      } catch (e) {
        // A tool may refuse a value it cannot use. A refusal paints nothing.
        refused.add(String((e as Error).message).slice(0, 100));
      } finally { runtime?.destroy?.(); }
    }
    if (refused.size) t.diagnostic(`refused: ${[...refused].join(' | ')}`);
    assert.ok(mounts > 0, 'the tool mounted at least once');
    assert.deepEqual([...problems].map(([hit, from]) => `${hit} from ${from}`), []);
  });
}

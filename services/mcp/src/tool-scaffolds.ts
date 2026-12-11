// SPDX-License-Identifier: MPL-2.0
/**
 * The starting files `lolly_scaffold_tool` returns: one small working tool per kind.
 *
 * Each is a place to start and nothing more: an `<svg>` root so the check draws it with
 * no browser, inputs with defaults that draw a finished piece, and one example. Two
 * kinds calculate (the badge's initials, the chart's bars), so they carry a `hooks.js`
 * written the way a shared tool's hooks must be: the values and nothing else.
 * `services/mcp/test/make-tool.test.ts` holds every kind to a clean check.
 */

export const TOOL_SCAFFOLD_KINDS = ['badge', 'card', 'label', 'chart', 'poster'] as const;
export type ToolScaffoldKind = (typeof TOOL_SCAFFOLD_KINDS)[number];

export interface ScaffoldFile { path: string; text: string }

/** The part of the id after `my-`: lower case words joined by hyphens, at most 40 characters. */
export function scaffoldSlug(name: string): string {
  const slug = name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return slug.replace(/^my-/, '').slice(0, 40).replace(/-+$/, '');
}

interface Scaffold {
  description: string;
  width: number;
  height: number;
  hooks?: string;
  inputs: unknown[];
  examples: unknown[];
  template: string;
}

const SVG = (w: number, h: number, body: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">\n${body}\n</svg>\n`;

const VALUES = `  // The model is a list of inputs, each with an id and a value.
  var values = Object.fromEntries(model.map((input) => [input.id, input.value]));`;

const RUN = `
function onInit({ model }) {
  return derive(model);
}

function onInput({ model }) {
  return derive(model);
}
`;

const SCAFFOLDS: Record<ToolScaffoldKind, Scaffold> = {
  badge: {
    description: 'A badge for an event: a name, a role and the initials in a circle.',
    width: 900,
    height: 560,
    inputs: [
      { id: 'name', type: 'text', label: 'Name', default: 'Sam Carter' },
      { id: 'role', type: 'text', label: 'Role', default: 'Attendee' },
      { id: 'accent', type: 'color', label: 'Accent', default: '#2a1a5e' },
    ],
    examples: [{ label: 'Speaker', values: { name: 'Ada Lovelace', role: 'Speaker', accent: '#0f766e' } }],
    template: SVG(900, 560, `  <rect width="900" height="560" rx="32" fill="#ffffff"/>
  <rect width="900" height="150" rx="32" fill="{{accent}}"/>
  <rect y="118" width="900" height="32" fill="{{accent}}"/>
  <circle cx="450" cy="150" r="84" fill="#ffffff" stroke="{{accent}}" stroke-width="8"/>
  <text x="450" y="174" text-anchor="middle" font-size="68" font-weight="700"
        font-family="sans-serif" fill="{{accent}}">{{initials}}</text>
  <text x="450" y="350" text-anchor="middle" font-size="{{nameSize}}" font-weight="700"
        font-family="sans-serif" fill="#1a1a1a">{{name}}</text>
  <text x="450" y="430" text-anchor="middle" font-size="40"
        font-family="sans-serif" fill="#555555">{{role}}</text>`),
    hooks: `// Works out what the template cannot: the initials, and a name size that fits the badge.
function derive(model) {
${VALUES}
  var name = String(values.name || '').trim();
  var words = name.split(/\\s+/).filter(Boolean);
  var initials = words.slice(0, 2).map((word) => word[0].toUpperCase()).join('');
  var nameSize = Math.max(44, Math.min(84, Math.floor(1500 / Math.max(name.length, 1))));
  return { initials: initials, nameSize: nameSize };
}
${RUN}`,
  },
  card: {
    description: 'A wide card for sharing: a heading and a line under it on a colour.',
    width: 1200,
    height: 630,
    inputs: [
      { id: 'heading', type: 'text', label: 'Heading', default: 'Hello' },
      { id: 'line', type: 'text', label: 'Line', default: 'One line that says what this is about' },
      { id: 'background', type: 'color', label: 'Background', default: '#2a1a5e' },
      { id: 'ink', type: 'color', label: 'Text', default: '#ffffff' },
    ],
    examples: [{ label: 'Light', values: { heading: 'Open day', line: 'Saturday from ten', background: '#f4f1ea', ink: '#1a1a1a' } }],
    template: SVG(1200, 630, `  <rect width="1200" height="630" fill="{{background}}"/>
  <text x="80" y="330" font-size="96" font-weight="700"
        font-family="sans-serif" fill="{{ink}}">{{heading}}</text>
  <text x="80" y="410" font-size="40"
        font-family="sans-serif" fill="{{ink}}">{{line}}</text>`),
  },
  label: {
    description: 'A small label: a product name, one detail and a code.',
    width: 600,
    height: 400,
    inputs: [
      { id: 'product', type: 'text', label: 'Product', default: 'Sea salt' },
      { id: 'detail', type: 'text', label: 'Detail', default: '250 g' },
      { id: 'code', type: 'text', label: 'Code', default: 'LOT 0142' },
      { id: 'accent', type: 'color', label: 'Accent', default: '#0f766e' },
    ],
    examples: [{ label: 'Second product', values: { product: 'Smoked paprika', detail: '80 g', code: 'LOT 0207', accent: '#b45309' } }],
    template: SVG(600, 400, `  <rect width="600" height="400" rx="24" fill="#ffffff"/>
  <rect x="12" y="12" width="576" height="376" rx="16" fill="none" stroke="{{accent}}" stroke-width="6"/>
  <text x="300" y="180" text-anchor="middle" font-size="64" font-weight="700"
        font-family="sans-serif" fill="#1a1a1a">{{product}}</text>
  <text x="300" y="250" text-anchor="middle" font-size="40"
        font-family="sans-serif" fill="{{accent}}">{{detail}}</text>
  <text x="300" y="340" text-anchor="middle" font-size="26" letter-spacing="4"
        font-family="monospace" fill="#555555">{{code}}</text>`),
  },
  chart: {
    description: 'A bar chart from a few rows: a label and a number each.',
    width: 1200,
    height: 800,
    inputs: [
      { id: 'title', type: 'text', label: 'Title', default: 'Visitors by day' },
      {
        id: 'rows', type: 'blocks', label: 'Bars',
        fields: [{ id: 'label', label: 'Label' }, { id: 'value', label: 'Value' }],
        default: [{ label: 'Mon', value: '12' }, { label: 'Tue', value: '18' }, { label: 'Wed', value: '9' }, { label: 'Thu', value: '22' }],
      },
      { id: 'accent', type: 'color', label: 'Bars', default: '#2a1a5e' },
    ],
    examples: [{ label: 'Two bars', values: { title: 'Before and after', rows: [{ label: 'Before', value: '40' }, { label: 'After', value: '65' }], accent: '#0f766e' } }],
    template: SVG(1200, 800, `  <rect width="1200" height="800" fill="#ffffff"/>
  <text x="80" y="110" font-size="56" font-weight="700"
        font-family="sans-serif" fill="#1a1a1a">{{title}}</text>
  <line x1="80" y1="680" x2="1120" y2="680" stroke="#1a1a1a" stroke-width="2"/>
  {{{bars}}}`),
    hooks: `// Turns the rows into bars. The template prints the result raw, so every piece of
// text is escaped here first.
function esc(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function derive(model) {
${VALUES}
  var rows = (Array.isArray(values.rows) ? values.rows : []).slice(0, 12).map((row) => {
    var value = Number(row && row.value);
    return { label: String((row && row.label) || ''), value: Number.isFinite(value) && value > 0 ? value : 0 };
  });
  var accent = /^#[0-9a-fA-F]{3,8}$/.test(String(values.accent)) ? String(values.accent) : '#2a1a5e';
  var top = Math.max(1, ...rows.map((row) => row.value));
  var slot = 1040 / Math.max(rows.length, 1);
  var width = Math.min(160, slot * 0.6);
  var bars = rows.map((row, index) => {
    var height = Math.round((row.value / top) * 480);
    var x = Math.round(80 + slot * index + (slot - width) / 2);
    var middle = Math.round(x + width / 2);
    return '<rect x="' + x + '" y="' + (680 - height) + '" width="' + Math.round(width) + '" height="' + height + '" rx="6" fill="' + accent + '"/>'
      + '<text x="' + middle + '" y="' + (664 - height) + '" text-anchor="middle" font-size="28" font-family="sans-serif" fill="#1a1a1a">' + esc(row.value) + '</text>'
      + '<text x="' + middle + '" y="724" text-anchor="middle" font-size="28" font-family="sans-serif" fill="#555555">' + esc(row.label) + '</text>';
  }).join('');
  return { bars: bars };
}
${RUN}`,
  },
  poster: {
    description: 'A tall poster: a headline, a date and a place.',
    width: 1080,
    height: 1528,
    inputs: [
      { id: 'headline', type: 'text', label: 'Headline', default: 'Summer fair' },
      { id: 'date', type: 'text', label: 'Date', default: 'Saturday 14 June' },
      { id: 'place', type: 'text', label: 'Place', default: 'The village green' },
      { id: 'background', type: 'color', label: 'Background', default: '#0f766e' },
      { id: 'ink', type: 'color', label: 'Text', default: '#ffffff' },
    ],
    examples: [{ label: 'Evening', values: { headline: 'Night market', date: 'Friday 3 October', place: 'Harbour car park', background: '#1a1a2e', ink: '#f4d35e' } }],
    template: SVG(1080, 1528, `  <rect width="1080" height="1528" fill="{{background}}"/>
  <rect x="60" y="60" width="960" height="1408" fill="none" stroke="{{ink}}" stroke-width="6"/>
  <text x="540" y="700" text-anchor="middle" font-size="130" font-weight="700"
        font-family="sans-serif" fill="{{ink}}">{{headline}}</text>
  <text x="540" y="1240" text-anchor="middle" font-size="56"
        font-family="sans-serif" fill="{{ink}}">{{date}}</text>
  <text x="540" y="1320" text-anchor="middle" font-size="44"
        font-family="sans-serif" fill="{{ink}}">{{place}}</text>`),
  },
};

/** The files of one kind, with the id and the name the caller chose. */
export function scaffoldFiles(kind: ToolScaffoldKind, id: string, name: string): ScaffoldFile[] {
  const scaffold = SCAFFOLDS[kind];
  const manifest = {
    id,
    name,
    description: scaffold.description,
    version: '1.0.0',
    engineVersion: '^1.0.0',
    status: 'community',
    ...(scaffold.hooks ? { hooks: { onInit: true, onInput: true } } : {}),
    render: { width: scaffold.width, height: scaffold.height, formats: ['svg', 'png', 'pdf'] },
    examples: scaffold.examples,
    inputs: scaffold.inputs,
  };
  return [
    { path: 'tool.json', text: `${JSON.stringify(manifest, null, 2)}\n` },
    { path: 'template.html', text: scaffold.template },
    ...(scaffold.hooks ? [{ path: 'hooks.js', text: scaffold.hooks }] : []),
  ];
}

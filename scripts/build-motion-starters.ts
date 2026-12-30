// SPDX-License-Identifier: MPL-2.0
/** Build editable motion starters with the same recipes as the canvas picker. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { choreograph } from '../shells/web/src/views/choreograph.ts';
import type { LaunchRecipe } from '../shells/web/src/views/launch-choreograph.ts';
import { serialiseKf } from '../engine/src/keyframes.ts';
import { authoredFromSubPaths } from '../engine/src/geom/authored-frame.ts';
import { encodeAuthoredPaths } from '../engine/src/geom/authored-url.ts';
import { parseSvgPath } from '../engine/src/svg-path.ts';

type Row = Record<string, string | number | boolean | object>;
const root = new URL('../community/', import.meta.url);
const looks = [
  { id: 'motion-warm', name: 'Motion · Warm editorial', description: 'Soft highlights and warm colour, with grain off for repeating clips.', values: { filmLook: 'portrait', temperature: 4, contrast: 8, highlights: -12, shadows: 8, saturation: 95, grain: 0, vignette: 0 } },
  { id: 'motion-clean', name: 'Motion · Clean colour', description: 'A small contrast lift and clear colour for product clips.', values: { filmLook: 'none', contrast: 6, highlights: -8, shadows: 4, saturation: 105, grain: 0, vignette: 0 } },
  { id: 'motion-mono', name: 'Motion · Editorial mono', description: 'Black and white with open shadows and no moving grain.', values: { filmLook: 'bw', contrast: 12, highlights: -10, shadows: 10, saturation: 100, grain: 0, vignette: 0 } },
];
const photoUrl = 'https://lolly.tools/tool/darkroom.png?' + new URLSearchParams(Object.entries(looks[0]!.values).map(([k, v]) => [k, String(v)])).toString();
const text = (id: string, x: number, y: number, w: number, h: number, size: number, copy: string): Row => ({ id, kind: 'text', x, y, w, h, text: copy, font: 'display', fontSize: size, weight: '500', fg: 'var(--brand-text, #17201c)', bg: 'transparent', align: 'left', fitText: true, lineHeight: 1.05, pad: 0 });
const PRIMARY = 'var(--brand-primary, #286447)', ON_PRIMARY = 'var(--brand-on-primary, #ffffff)', SECONDARY = 'var(--brand-secondary, #a6c5ad)', SURFACE = 'var(--brand-surface, #f4f3ee)', TEXT = 'var(--brand-text, #17201c)';
const box = (id: string, name: string, x: number, y: number, w: number, h: number, bg: string, more: Row = {}): Row => ({ id, name, kind: 'box', x, y, w, h, shape: 'rect', bg, ...more });
const words = (id: string, name: string, x: number, y: number, w: number, h: number, size: number, copy: string, fg: string, more: Row = {}): Row => ({ id, name, kind: 'text', x, y, w, h, text: copy, font: 'display', fontSize: size, weight: '600', fg, bg: 'transparent', align: 'left', valign: 'top', fitText: true, lineHeight: 1.05, pad: 0, ...more });
/** An SVG path in canvas px, kept as an editable path layer inside the given frame. */
const drawing = (id: string, name: string, d: string, [x, y, w, h]: [number, number, number, number], bg: string, more: Row = {}): Row => {
  const paths = authoredFromSubPaths(parseSvgPath(d));
  for (const part of paths) for (const node of part.nodes) {
    node.x = (node.x - x) / w; node.y = (node.y - y) / h;
    if (node.hInX != null) node.hInX /= w;
    if (node.hOutX != null) node.hOutX /= w;
    if (node.hInY != null) node.hInY /= h;
    if (node.hOutY != null) node.hOutY /= h;
  }
  return { id, name, kind: 'path', x, y, w, h, path: encodeAuthoredPaths(paths), bg, ...more };
};
const at = (cx: number, cy: number, turn: number, along: number, across = 0): string => {
  const a = turn * Math.PI / 180;
  return `${(cx + along * Math.cos(a) - across * Math.sin(a)).toFixed(1)} ${(cy + along * Math.sin(a) + across * Math.cos(a)).toFixed(1)}`;
};
const disc = (cx: number, cy: number, r: number): string => {
  const k = r * .5522847;
  return `M${cx - r} ${cy}C${cx - r} ${cy - k} ${cx - k} ${cy - r} ${cx} ${cy - r}C${cx + k} ${cy - r} ${cx + r} ${cy - k} ${cx + r} ${cy}C${cx + r} ${cy + k} ${cx + k} ${cy + r} ${cx} ${cy + r}C${cx - k} ${cy + r} ${cx - r} ${cy + k} ${cx - r} ${cy}Z`;
};

// A radio schedule: the frequency runs up the side, the evening's shows run down the page.
const shows = [['18:00', 'Kitchen Table', 'Ama Fofanah'], ['20:00', 'Vinyl Hour', 'Piet Lindqvist'], ['22:00', 'Night Shift', 'Benno Achterberg']] as const;
const radio: Row[] = [
  { ...box('ground', 'Paper', 0, 0, 1920, 1080, SURFACE), locked: true },
  box('band', 'Colour band', 0, -40, 560, 1160, PRIMARY),
  words('headline', 'Frequency', -340, 230, 1240, 620, 580, '94.2', ON_PRIMARY, { rot: -90, align: 'center', valign: 'middle', lineHeight: 1, weight: '700', tracking: -12 }),
  words('station', 'Station name', 660, 70, 1160, 130, 116, 'Low Tide Radio', TEXT, { tracking: -1 }),
  ...shows.flatMap(([time, show, host], i): Row[] => [
    words(`time-${i}`, `Show ${i + 1}, time`, 664, 330 + i * 230, 280, 70, 54, time, PRIMARY, { font: 'mono', weight: '500', group: `show-${i}` }),
    words(`show-${i}`, `Show ${i + 1}, title`, 660, 392 + i * 230, 800, 90, 76, show, TEXT, { group: `show-${i}` }),
    words(`host-${i}`, `Show ${i + 1}, host`, 664, 478 + i * 230, 700, 50, 38, `with ${host}`, TEXT, { font: 'sans', weight: '400', group: `show-${i}` }),
  ]),
  { id: 'animal', name: 'Animal', kind: 'image', x: 1180, y: 300, w: 740, h: 849, shape: 'rect', image: { id: 'lolly/demo/sample-character' }, fit: 'contain' },
];

// A seed library: three flat panels, one plant drawn large on each.
const sunflower = Array.from({ length: 16 }, (_, i) => {
  const p = (along: number, across = 0) => at(320, 560, i * 22.5, along, across);
  return `M${p(84)}C${p(120, -44)} ${p(186, -44)} ${p(226)}C${p(186, 44)} ${p(120, 44)} ${p(84)}Z`;
}).join('');
const poppy = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => disc(960 + sx! * 92, 560 + sy! * 92, 132));
const pod = `M${at(1600, 560, -38, -262)}C${at(1600, 560, -38, -150, 128)} ${at(1600, 560, -38, 150, 128)} ${at(1600, 560, -38, 262)}C${at(1600, 560, -38, 150, -128)} ${at(1600, 560, -38, -150, -128)} ${at(1600, 560, -38, -262)}Z`;
const peas = [-138, -46, 46, 138].map(along => { const [x, y] = at(1600, 560, -38, along).split(' ').map(Number); return disc(x!, y!, Math.abs(along) > 100 ? 34 : 43); }).join('');
const ring = Array.from({ length: 12 }, (_, i) => { const [x, y] = at(960, 560, i * 30, 78).split(' ').map(Number); return disc(x!, y!, 9); }).join('');
const packet = (i: number, plant: string, sow: string, height: string, ground: string, ink: string, art: Row[]): Row[] => {
  const x = i * 640, group = `packet-${i}`;
  return [
    box(`panel-${i}`, `${plant}, panel`, x, 296, 640, 800, ground),
    ...art.map(row => ({ ...row, y: Number(row.y) + 22, group })),
    words(`plant-${i}`, `${plant}, name`, x + 64, 852, 540, 90, 76, plant, ink, { group }),
    words(`sow-${i}`, `${plant}, when to sow`, x + 66, 948, 540, 100, 36, `${sow}\n${height}`, ink, { font: 'sans', weight: '400', lineHeight: 1.3, group }),
  ];
};
const seeds: Row[] = [
  { ...box('ground', 'Paper', 0, 0, 1920, 1080, SURFACE), locked: true },
  words('headline', 'Headline', 54, 8, 1830, 280, 240, 'Free seeds in April', TEXT, { lineHeight: 1.1, tracking: -3 }),
  ...packet(0, 'Sunflower', 'Sow outdoors from mid April', 'Grows to 2 metres', PRIMARY, ON_PRIMARY, [
    drawing('sunflower', 'Sunflower, petals', sunflower, [94, 334, 452, 452], ON_PRIMARY),
    drawing('sunflower-eye', 'Sunflower, centre', disc(320, 560, 88), [232, 472, 176, 176], SECONDARY, { stroke: ON_PRIMARY, strokeW: 12 }),
  ]),
  ...packet(1, 'Poppy', 'Scatter where they will flower', 'Grows to 60 centimetres', SURFACE, TEXT, [
    ...poppy.map((d, n) => drawing(`poppy-${n}`, `Poppy, petal ${n + 1}`, d, [n === 0 || n === 3 ? 736 : 920, n < 2 ? 336 : 520, 264, 264], PRIMARY, { stroke: SURFACE, strokeW: 12 })),
    drawing('poppy-eye', 'Poppy, centre', disc(960, 560, 52), [908, 508, 104, 104], SURFACE),
    drawing('poppy-seeds', 'Poppy, seeds', ring, [873, 473, 174, 174], SURFACE),
  ]),
  ...packet(2, 'Garden pea', 'Sow 5 centimetres apart', 'Pick from late June', TEXT, SURFACE, [
    drawing('pod', 'Garden pea, pod', pod, [1360, 320, 480, 480], SURFACE),
    drawing('peas', 'Garden pea, peas', peas, [1440, 420, 320, 280], PRIMARY),
  ]),
];
const photo: Row[] = [
  { id: 'ground', kind: 'box', x: 0, y: 0, w: 1920, h: 1080, bg: 'var(--brand-surface, #ffffff)', locked: true },
  { id: 'photo', kind: 'image', x: 1060, y: 80, w: 780, h: 920, image: { id: photoUrl }, fit: 'cover' },
  text('eyebrow', 100, 120, 840, 64, 32, 'In the frame'),
  text('headline', 100, 320, 860, 380, 144, 'A look worth\nkeeping.'),
  text('support', 100, 820, 800, 110, 40, 'Change the image. Keep the rhythm.'),
  { id: 'rule', kind: 'box', x: 100, y: 245, w: 120, h: 12, bg: 'var(--brand-primary, #286447)', shape: 'pill' },
];
const starters: Array<{ id: string; name: string; description: string; recipe: LaunchRecipe; rows: Row[]; still?: string[]; beats: string[] }> = [
  { id: 'motion-editorial-loop', name: 'Motion · Radio schedule', description: 'An evening of radio shows beside the station frequency. Everything drifts gently.', recipe: 'drift-loop', rows: radio, still: ['band', 'headline', 'station'], beats: ['Read the schedule', 'Shows and animal drift gently', 'Return to the opening pose'] },
  { id: 'motion-feature-loop', name: 'Motion · Seed packets', description: 'Three plants and their sowing notes arrive on colour panels, hold and leave.', recipe: 'assemble-loop', rows: seeds, still: ['headline', 'panel-0', 'panel-1', 'panel-2'], beats: ['Three colour panels', 'Plants and sowing notes arrive in turn', 'Hold, then unwind and repeat'] },
  { id: 'motion-photo-loop', name: 'Motion · Photo title', description: 'A graded Darkroom image beside editable type. Replace the image with your own photo or a Darkroom share link.', recipe: 'drift-loop', rows: photo, beats: ['Show the photograph', 'Keep the title readable', 'Return and repeat'] },
];
for (const entry of starters) {
  const values = (ms: number) => {
    // A still layer keeps its place and gets a clip as long as the loop, with no track.
    const still = new Set(entry.still), clip = { lane: 'seq', start: 0, dur: ms / 1000 };
    const moving = entry.rows.filter(row => !row.locked && !still.has(String(row.id)));
    const plan = choreograph(moving.map(row => ({ id: String(row.id), group: String(row.group ?? ''), z: Number(row.z) || 0, cx: Number(row.x) + Number(row.w) / 2, cy: Number(row.y) + Number(row.h) / 2, w: Number(row.w), h: Number(row.h) })), { w: 1920, h: 1080 }, { showcase: entry.recipe, durationMs: ms, camera: false, float: false });
    const tracks = new Map(plan.boxes.map(row => [row.id, serialiseKf(row.keys)]));
    return { background: '{color.semantic.surface}', projectFps: '30', boxes: entry.rows.map(row => tracks.has(String(row.id)) ? { ...row, ...clip, kf: tracks.get(String(row.id)) } : still.has(String(row.id)) ? { ...row, ...clip } : row) };
  };
  writeFileSync(new URL(`design/templates/${entry.id}.json`, root), JSON.stringify({ id: entry.id, name: entry.name, category: 'Motion', description: entry.description, motion: { collection: 'Motion', recipe: entry.recipe, durationMs: 6000, posterMs: 3000, beats: entry.beats }, values: values(6000), presets: [{ id: 'short', name: '4 second loop', values: values(4000), kind: 'pace' }, { id: 'long', name: '8 second loop', values: values(8000), kind: 'pace' }] }, null, 2) + '\n');
}
mkdirSync(fileURLToPath(new URL('darkroom/templates/', root)), { recursive: true });
// The sample is a portrait, so each look opens on its upper part.
const imageFraming = { zoom: 100, x: 50, y: 10 };
for (const look of looks) writeFileSync(new URL(`darkroom/templates/${look.id}.json`, root), JSON.stringify({ ...look, values: { ...look.values, imageFraming }, category: 'Motion looks' }, null, 2) + '\n');
console.log('Built three motion layouts and three reusable photo looks.');

// SPDX-License-Identifier: MPL-2.0
/**
 * Page flow (plan 377). A grid container's `$flow` repeats one cell for each item and,
 * with `overflow: "pages"`, carries the items a page has no room for onto copies of
 * the grid's artboard.
 *
 * The page size sets the grid. The document is first staged with the grid empty, at
 * the asked size, and the grid's room inside its padding over the smallest cell
 * (`minCell`) gives the columns and rows of a page, each track `1fr`. Items are placed
 * first-fit in reading order with their own spans (`layoutColumnSpan` and
 * `layoutRowSpan`, the stored grid's fields). An item with no room on its page starts
 * the next one, and no item goes back to an earlier page.
 *
 * Each page is then staged on its own, so every check staging runs holds on every
 * page. The pages sit left to right: on page n a copy of a layer of the artboard takes
 * the id `<id>-p<n>`, while a cell and its layers keep ids from their item's number. A
 * size where an item has no room, or where the items need a second page and the flow
 * has no `overflow`, gives a finding instead of pages. The row cap holds over every
 * page together.
 *
 * Pure: rows in, rows out, through the page stager and layout evaluator the caller gives.
 */
import type { ResolvedSizeEntryV1 } from '@lolly-tools/core/size-sets-v1';
import type { DesignInputV1, DesignTextRecipeV1 } from '@lolly-tools/core/design-tool-v1';
import { checkRowPart, itemValues, slotRows, templatesAt } from './design-authoring.ts';
import type { DesignStageFinding, DesignStageOptions, DesignStageResult, DesignStagedPage } from './design-stage.ts';
import { parseDimension, toCssPx } from './units.ts';

type Row = Record<string, unknown>;
type StagePage = (doc: unknown, size: ResolvedSizeEntryV1 | undefined, opts: DesignStageOptions, solved?: boolean) => Promise<DesignStagedPage>;

/** The stored grid fields an item may give for its own cell. */
const SPANS = ['layoutColumnSpan', 'layoutRowSpan'];
const FLOW_KEYS = ['minCell', 'overflow', 'box', 'cell', 'items'];
/** Fields a cell or its layers take from the flow, never from a template. */
const PLACED = ['x', 'y', 'at', 'layoutOwner', 'layoutAbsolute', 'layoutRow', 'layoutColumn', 'layoutRowSpan', 'layoutColumnSpan', 'layoutArea'];
/** Row fields that hold another layer's id, rewritten on a page's copies. */
const REFERENCES = ['frame', 'group', 'layoutOwner', 'linkOf', 'stackOf'];
const MAX_ROWS = 5000;
/** The solver's own bounds on one grid (design-layout.ts). */
const MAX_TRACKS = 1024;
const MAX_CELLS = 65536;
const HELD = /^(\d+(?:\.\d*)?|\.\d+)\s*(px|pt|pc|mm|cm|in)$/;

const record = (value: unknown): value is Row => !!value && typeof value === 'object' && !Array.isArray(value);
const num = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};
/** A number as a person reads it in a message: two decimal places at most. */
const round = (value: number): string => String(Math.round(value * 100) / 100);
const count = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;
const seg = (key: string): string => key.replace(/~/g, '~0').replace(/\//g, '~1');
const unseg = (key: string): string => key.replace(/~1/g, '/').replace(/~0/g, '~');

function heldPx(value: string): number {
  const match = HELD.exec(value.trim());
  const dimension = match ? parseDimension(`${match[1]}${match[2]}`) : null;
  return dimension ? toCssPx(dimension) : Number.NaN;
}

interface Flow {
  /** The document as an object; a rows array becomes `{ boxes }`. */
  doc: Row;
  /** The record that holds `boxes`: the document, or its `values`. */
  holder: Row;
  /** '' or '/values'. */
  at: string;
  /** The authored rows, with `$flow` taken off the grid. */
  boxes: Row[];
  tracks: Row[];
  /** The grid's index in `boxes`. */
  index: number;
  /** JSON pointer of `$flow`. */
  pointer: string;
  grid: string;
  artboard: string;
  minCell: [number | string, number | string];
  pages: boolean;
  box: Row;
  cell: Row[];
  items: unknown[];
}

function boxesOf(doc: unknown): { doc: Row; holder: Row; at: string; boxes: unknown } | null {
  const object = Array.isArray(doc) ? { boxes: doc } : doc;
  if (!record(object)) return null;
  const holder = record(object.values) ? object.values : object;
  return { doc: object, holder, at: holder === object ? '' : '/values', boxes: holder.boxes };
}

/** True when a document's rows hold a `$flow`, malformed or not. */
export function hasDesignFlow(doc: unknown): boolean {
  const found = boxesOf(doc);
  let boxes = found?.boxes;
  if (typeof boxes === 'string') {
    if (!boxes.includes('$flow')) return false;
    try { boxes = JSON.parse(boxes); } catch { return false; }
  }
  return Array.isArray(boxes) && boxes.some(row => record(row) && Object.hasOwn(row, '$flow'));
}

/** The artboard a row sits in, through `$in`, `frame`, `layoutOwner` and `group`. */
function artboardOf(row: Row, byId: ReadonlyMap<unknown, Row>): string | null {
  let current: Row | undefined = row;
  for (let depth = 0; current && depth < 64; depth++) {
    if (current.kind === 'frame' || current.$artboard === true) return typeof current.id === 'string' ? current.id : null;
    const next = current.$in ?? current.frame ?? current.layoutOwner ?? current.group;
    if (typeof next !== 'string' || !next) return null;
    current = byId.get(next);
  }
  return null;
}

/** The ids of an artboard and of every layer inside that artboard. */
function membersOf(rows: readonly Row[], artboard: string): Set<string> {
  const inside = new Set([artboard]);
  for (let grown = true, pass = 0; grown && pass < 64; pass++) {
    grown = false;
    for (const row of rows) {
      const id = typeof row.id === 'string' ? row.id : '';
      if (!id || inside.has(id)) continue;
      if (['frame', 'layoutOwner', 'group', '$in'].some(key => typeof row[key] === 'string' && inside.has(row[key] as string))) {
        inside.add(id);
        grown = true;
      }
    }
  }
  return inside;
}

function readTracks(value: unknown, pointer: string): Row[] {
  let tracks: unknown = value ?? [];
  if (typeof tracks === 'string') {
    try { tracks = JSON.parse(tracks || '[]'); } catch { throw new Error(`${pointer}: the tracks text is not JSON.`); }
  }
  if (!Array.isArray(tracks)) throw new Error(`${pointer}: expected an array of tracks.`);
  return tracks.filter(record);
}

function readFlow(doc: unknown): Flow {
  const found = boxesOf(doc);
  if (!found) throw new Error('/: a Design document is a rows array, an object with boxes, or Design input values.');
  const { at } = found;
  let raw = found.boxes;
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw); } catch { throw new Error(`${at}/boxes: the boxes text is not JSON.`); }
  }
  if (!Array.isArray(raw)) throw new Error(`${at}/boxes: a Design document needs a boxes array.`);
  const indexes = raw.flatMap((row, i) => (record(row) && Object.hasOwn(row, '$flow') ? [i] : []));
  if (!indexes.length) throw new Error(`${at}/boxes: no grid in the document has a $flow.`);
  if (indexes.length > 1) throw new Error(`${at}/boxes/${indexes[1]}/$flow: a document flows one grid; ${at}/boxes/${indexes[0]} already has a $flow.`);
  const index = indexes[0]!;
  const row = raw[index] as Row;
  const rowPointer = `${at}/boxes/${index}`;
  const p = `${rowPointer}/$flow`;
  if (row.layout !== 'grid') throw new Error(`${p}: $flow belongs on a grid container; give the row layout "grid".`);
  const grid = row.id;
  if (typeof grid !== 'string' || !grid) throw new Error(`${rowPointer}/id: a flowing grid needs an id.`);
  for (const axis of ['layoutW', 'layoutH']) {
    if (row[axis] === 'hug') throw new Error(`${rowPointer}/${axis}: a flowing grid takes its size from the page, so it cannot hug its cells; use fill or fixed.`);
  }
  const flow = row.$flow;
  if (!record(flow)) throw new Error(`${p}: expected an object.`);
  for (const key of Object.keys(flow)) {
    if (!FLOW_KEYS.includes(key)) throw new Error(`${p}/${seg(key)}: unknown setting; expected one of ${FLOW_KEYS.join(', ')}.`);
  }
  const minCell = flow.minCell;
  const length = (value: unknown): boolean =>
    (typeof value === 'number' && Number.isFinite(value) && value > 0) || (typeof value === 'string' && heldPx(value) > 0);
  if (!Array.isArray(minCell) || minCell.length !== 2 || !minCell.every(length))
    throw new Error(`${p}/minCell: expected the smallest cell as [width, height], each a positive number of px or a length with a unit, such as "60mm".`);
  if (flow.overflow !== undefined && flow.overflow !== 'pages') throw new Error(`${p}/overflow: expected "pages".`);
  const box = flow.box ?? {};
  if (!record(box)) throw new Error(`${p}/box: expected an object of row fields.`);
  checkRowPart(box, `${p}/box`, 'the cell box');
  for (const key of Object.keys(box)) {
    if (key.startsWith('$') && key !== '$when') throw new Error(`${p}/box/${seg(key)}: the cell box takes row fields and $when.`);
    if (PLACED.includes(key)) throw new Error(`${p}/box/${key}: a cell takes its place from the flow.`);
  }
  if (box.kind !== undefined && box.kind !== 'box') throw new Error(`${p}/box/kind: a cell is kind box.`);
  if (box.id !== undefined && (typeof box.id !== 'string' || !box.id.includes('{i}')))
    throw new Error(`${p}/box/id: expected an id with {i}, the item's number, so each cell gets its own.`);
  const cell = templatesAt(flow.cell, `${p}/cell`);
  cell.forEach((template, k) => {
    for (const key of [...PLACED, '$field', '$text', '$line']) {
      if (template[key] === undefined) continue;
      throw new Error(key.startsWith('$')
        ? `${p}/cell/${k}/${key}: an item fills its cell; declare document fields on layers outside the flow.`
        : `${p}/cell/${k}/${key}: the cell lays out its layers, so ${key} does not apply.`);
    }
    if (typeof template.slot === 'string' && SPANS.includes(template.slot))
      throw new Error(`${p}/cell/${k}/slot: "${template.slot}" is the item's span; give the slot another name.`);
  });
  if (flow.items !== undefined && !Array.isArray(flow.items)) throw new Error(`${p}/items: expected an array of items.`);
  const tracks = readTracks(found.holder.layoutTracks, `${at}/layoutTracks`);
  tracks.forEach((track, i) => {
    if (track.container === grid) throw new Error(`${at}/layoutTracks/${i}: a flowing grid takes its tracks from the page; leave this track out.`);
  });
  const rows = raw.filter(record);
  const byId = new Map<unknown, Row>(rows.map((r): [unknown, Row] => [r.id, r]));
  const artboard = artboardOf(row, byId);
  if (!artboard) throw new Error(`${rowPointer}: a flowing grid sits in an artboard; give it $in, or a layoutOwner inside one.`);
  const members = membersOf(rows, artboard);
  raw.forEach((other, i) => {
    if (record(other) && typeof other.id === 'string' && members.has(other.id) && other.textStory)
      throw new Error(`${at}/boxes/${i}/textStory: a page copy cannot continue a threaded story; keep the story off the flowing artboard.`);
  });
  const { $flow: _flow, ...plain } = row;
  return {
    doc: found.doc, holder: found.holder, at, boxes: raw.map((r, i) => (i === index ? plain : r)) as Row[], tracks, index,
    pointer: p, grid, artboard, minCell: minCell as [number | string, number | string], pages: flow.overflow === 'pages',
    box, cell, items: (flow.items as unknown[] | undefined) ?? [],
  };
}

/**
 * The slots a document's `$flow` fills, each with the kind of layer its value fills, and
 * the span fields an item may give. Null for a document with no `$flow`.
 */
export function designFlowSlots(doc: unknown): { grid: string; slots: Array<{ slot: string; kind: string }>; spans: string[] } | null {
  if (!hasDesignFlow(doc)) return null;
  const flow = readFlow(doc);
  const slots = flow.cell.flatMap(template => (typeof template.slot === 'string'
    ? [{ slot: template.slot, kind: typeof template.kind === 'string' && template.kind ? template.kind : template.$style !== undefined || template.text !== undefined ? 'text' : template.image !== undefined ? 'image' : template.$d !== undefined || template.$points !== undefined ? 'path' : 'box' }]
    : []));
  return { grid: flow.grid, slots, spans: [...SPANS] };
}

/**
 * Items for a document's `$flow` from a table whose first row lists the slots, as a
 * CSV of rows reads. A column may also be `layoutColumnSpan` or `layoutRowSpan`. An
 * empty cell leaves that slot's layer out of the item; a slot with no column keeps the
 * template's authored value. Throws with the column or row it is about.
 */
export function designFlowItemsFromTable(doc: unknown, table: readonly (readonly string[])[]): Row[] {
  const flow = readFlow(doc);
  const slots = flow.cell.map(template => template.slot).filter((slot): slot is string => typeof slot === 'string');
  const [header, ...body] = table;
  if (!header?.length) throw new Error('The rows have no header; the first row lists the slots of the flow.');
  const keys = header.map(name => name.trim());
  keys.forEach((key, column) => {
    if (!key) throw new Error(`Column ${column + 1} has no name; name it after a slot: ${slots.join(', ')}.`);
    if (keys.indexOf(key) !== column) throw new Error(`Column "${key}" is named twice.`);
    if (!slots.includes(key) && !SPANS.includes(key))
      throw new Error(`Column "${key}" is not a slot of the flow. Its slots are ${slots.join(', ') || 'none (give each cell template a slot)'}, and a row may also give ${SPANS.join(' or ')}.`);
  });
  return body.filter(cells => cells.some(cell => cell.trim() !== '')).map((cells, r) => {
    if (cells.slice(keys.length).some(cell => cell.trim() !== '')) throw new Error(`Row ${r + 1} has more cells than the header has columns.`);
    const item: Row = {};
    keys.forEach((key, column) => {
      const cell = (cells[column] ?? '').trim();
      if (SPANS.includes(key)) { if (cell) item[key] = cell; }
      else item[key] = cell === '' ? null : cell;
    });
    return item;
  });
}

interface Span { item: unknown; columns: number; rows: number }

function spanOf(item: unknown, pointer: string): Span {
  if (!record(item)) return { item, columns: 1, rows: 1 };
  const rest: Row = {};
  const span = { columns: 1, rows: 1 };
  for (const [key, value] of Object.entries(item)) {
    if (!SPANS.includes(key)) { rest[key] = value; continue; }
    const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() ? Number(value) : Number.NaN;
    if (!Number.isInteger(n) || n < 1 || n > MAX_TRACKS) throw new Error(`${pointer}/${key}: expected a whole number from 1 to ${MAX_TRACKS}.`);
    span[key === 'layoutColumnSpan' ? 'columns' : 'rows'] = n;
  }
  return { item: rest, ...span };
}

interface Placed { item: number; page: number; row: number; column: number; rows: number; columns: number }

/** First-fit in reading order, page by page. Every span must fit an empty page. */
function placeItems(spans: readonly Span[], columns: number, rows: number): Placed[] {
  const placed: Placed[] = [];
  let page = 0;
  let taken = new Set<number>();
  let cursor = 0;
  const fits = (at: number, span: Span): boolean => {
    const row = Math.floor(at / columns), column = at % columns;
    if (column + span.columns > columns || row + span.rows > rows) return false;
    for (let y = row; y < row + span.rows; y++) for (let x = column; x < column + span.columns; x++) if (taken.has(y * columns + x)) return false;
    return true;
  };
  const first = (span: Span): number => {
    for (let at = cursor; at < columns * rows; at++) if (fits(at, span)) return at;
    return -1;
  };
  spans.forEach((span, item) => {
    let at = first(span);
    if (at < 0) {
      page += 1;
      taken = new Set();
      cursor = 0;
      at = first(span);
    }
    const row = Math.floor(at / columns), column = at % columns;
    for (let y = row; y < row + span.rows; y++) for (let x = column; x < column + span.columns; x++) taken.add(y * columns + x);
    while (taken.has(cursor)) cursor++;
    placed.push({ item, page, row, column, rows: span.rows, columns: span.columns });
  });
  return placed;
}

/** One page's authored cells, each followed by its layers, with where each key came from. */
interface PageCells { rows: Row[]; keyAt: Array<(key: string) => string> }

function pageCells(flow: Flow, placed: readonly Placed[], spans: readonly Span[], itemsPointer: string): PageCells {
  const out: PageCells = { rows: [], keyAt: [] };
  const { id: boxId, ...boxFields } = flow.box;
  for (const place of placed) {
    const id = (typeof boxId === 'string' ? boxId : `${flow.grid}-cell{i}`).replace(/\{i\}/g, String(place.item));
    out.rows.push({
      kind: 'box', bg: 'transparent', layout: 'flex', layoutDirection: 'column', layoutW: 'fill', layoutH: 'fill',
      ...boxFields, id,
      ...(flow.grid === flow.artboard ? { $in: flow.artboard } : { layoutOwner: flow.grid }),
      layoutRow: place.row + 1, layoutColumn: place.column + 1, layoutRowSpan: place.rows, layoutColumnSpan: place.columns,
    });
    out.keyAt.push(key => (Object.hasOwn(flow.box, key) ? `${flow.pointer}/box/${seg(key)}` : `${flow.pointer}/box`));
    const values = itemValues(flow.cell, spans[place.item]!.item, `${itemsPointer}/${place.item}`);
    const made = slotRows(flow.cell, k => `${flow.pointer}/cell/${k}`, values, { i: place.item }, flow.grid, undefined, { x: 0, y: 0 }, undefined);
    for (const generated of made) {
      const keyAt = generated.keyAt ?? ((key: string): string => `${generated.pointer}/${seg(key)}`);
      for (const key of PLACED) {
        if (generated.row[key] !== undefined) throw new Error(`${keyAt(key)}: the cell lays out its layers, so ${key} does not apply.`);
      }
      out.rows.push({ ...generated.row, layoutOwner: id });
      out.keyAt.push(keyAt);
    }
  }
  return out;
}

function flowTracks(grid: string, columns: number, rows: number): Row[] {
  const tracks = (axis: 'column' | 'row', n: number): Row[] =>
    Array.from({ length: n }, (_, j) => ({ id: `${grid}-flow-${axis}${j + 1}`, container: grid, axis, order: j, track: '1fr' }));
  return [...tracks('column', columns), ...tracks('row', rows)];
}

/** The document for one page: the grid's cells after the grid, and the page's tracks. */
function pageDocument(flow: Flow, cells: readonly Row[], tracks: readonly Row[]): Row {
  const boxes = [...flow.boxes.slice(0, flow.index + 1), ...cells, ...flow.boxes.slice(flow.index + 1)];
  const holder: Row = { ...flow.holder, boxes };
  if (tracks.length || flow.holder.layoutTracks !== undefined) holder.layoutTracks = [...flow.tracks, ...tracks];
  return flow.holder === flow.doc ? holder : { ...flow.doc, values: holder };
}

/** An error from a page's staging, with a pointer into a cell moved to the `$flow` key it came from. */
function relocate(error: unknown, flow: Flow, cells: PageCells): Error {
  const message = error instanceof Error ? error.message : String(error);
  const moved = pointerIn(message, flow, cells);
  return moved === message && error instanceof Error ? error : new Error(moved);
}

/** A page document's pointer at the start of `text`, as the authored document's. */
function pointerIn(text: string, flow: Flow, cells: PageCells): string {
  const match = /^((?:\/values)?\/boxes\/)(\d+)((?:\/[^/:\s]+)*)/.exec(text);
  if (!match) return text;
  const n = Number(match[2]);
  const rest = match[3] ?? '';
  let pointer: string;
  if (n <= flow.index) return text;
  if (n > flow.index + cells.rows.length) pointer = `${match[1]}${n - cells.rows.length}${rest}`;
  else {
    const keyAt = cells.keyAt[n - flow.index - 1]!;
    const [key, ...more] = rest.split('/').slice(1);
    pointer = key === undefined ? keyAt('').replace(/\/$/, '') : keyAt(unseg(key)) + more.map(part => `/${part}`).join('');
  }
  return pointer + text.slice(match[0].length);
}

/**
 * Stage a document whose grid carries `$flow`. `stagePage` stages one page and, with
 * `solved`, keeps the solver's layout fields so the grid's room can be read.
 */
export async function stageDesignFlow(doc: unknown, size: ResolvedSizeEntryV1 | undefined, opts: DesignStageOptions, stagePage: StagePage): Promise<DesignStageResult> {
  const flow = readFlow(doc);
  const { flowItems, ...pageOpts } = opts;
  const items = flowItems ? [...flowItems] : flow.items;
  const itemsPointer = flowItems ? '/rows' : `${flow.pointer}/items`;
  const spans = items.map((item, i) => spanOf(item, `${itemsPointer}/${i}`));
  const responsive = Object.hasOwn(flow.holder, '$responsive') || Object.hasOwn(flow.doc, '$responsive');
  const strip = ({ scale: _scale, ...result }: DesignStagedPage): DesignStageResult => result;

  // The grid's room at this size, staged with no cells.
  const empty = await stagePage(pageDocument(flow, [], []), size, pageOpts, true);
  if (empty.findings.length) return strip(empty);
  let solved = empty.rows;
  const sized = empty.rows.find(row => row.id === flow.artboard);
  const label = (responsive ? size?.id : undefined) ?? `${round(num(sized?.w))}x${round(num(sized?.h))}`;
  if (!responsive) {
    if (!opts.layout) throw new Error('Page flow needs the Design layout evaluator.');
    const evaluated = await opts.layout.evaluate({ boxes: empty.rows, tracks: readTracks(empty.values.layoutTracks, '/layoutTracks') });
    if (evaluated.findings.length) {
      return {
        ...strip(empty),
        findings: evaluated.findings.map(finding => ({
          size: label, id: finding.id || flow.grid, message: finding.message,
          code: finding.code.startsWith('layout.') ? finding.code as `layout.${string}` : 'layout.evaluation',
        })),
      };
    }
    solved = evaluated.boxes;
  }
  const grid = solved.find(row => row.id === flow.grid);
  if (!grid) throw new Error(`${flow.pointer}: the grid was not staged.`);
  const scale = empty.scale;
  const [cellW, cellH] = flow.minCell.map(value => (typeof value === 'number' ? value * scale : heldPx(value))) as [number, number];
  const innerW = num(grid.w) - num(grid.layoutPadLeft) - num(grid.layoutPadRight);
  const innerH = num(grid.h) - num(grid.layoutPadTop) - num(grid.layoutPadBottom);
  const gapX = num(grid.layoutGapX), gapY = num(grid.layoutGapY);
  const columns = Math.max(0, Math.floor((innerW + gapX) / (cellW + gapX) + 1e-6));
  const rows = Math.max(0, Math.floor((innerH + gapY) / (cellH + gapY) + 1e-6));
  const refuse = (code: 'flow.room' | 'flow.overflow', message: string): DesignStageResult => ({ ...strip(empty), findings: [{ size: label, id: flow.grid, code, message }] });
  if (columns < 1 || rows < 1)
    return refuse('flow.room', `The grid has ${round(innerW)} by ${round(innerH)}px inside its padding, less than one cell of ${round(cellW)} by ${round(cellH)}px.`);
  if (columns > MAX_TRACKS || rows > MAX_TRACKS || columns * rows > MAX_CELLS)
    throw new Error(`${flow.pointer}/minCell: at this size a page would hold ${columns} by ${rows} cells, more than a grid lays out (${MAX_TRACKS} a side, ${MAX_CELLS} in all).`);
  const wide = spans.findIndex(span => span.columns > columns || span.rows > rows);
  if (wide >= 0) {
    const span = spans[wide]!;
    return refuse('flow.room', `Item ${wide + 1} spans ${count(span.columns, 'column')} and ${count(span.rows, 'row')}; at this size a page holds ${count(columns, 'column')} and ${count(rows, 'row')}.`);
  }
  const placed = placeItems(spans, columns, rows);
  const pages = (placed.at(-1)?.page ?? 0) + 1;
  if (pages > 1 && !flow.pages)
    return refuse('flow.overflow', `The ${count(items.length, 'item')} need ${pages} pages at this size, and the flow fills one. Give the $flow "overflow": "pages" to continue on copies of the artboard.`);

  const cells = Array.from({ length: pages }, (_, page) => pageCells(flow, placed.filter(place => place.page === page), spans, itemsPointer));
  const copied = membersOf(empty.rows, flow.artboard);
  const max = opts.maxRows ?? MAX_ROWS;
  const total = empty.rows.length + (pages - 1) * copied.size + cells.reduce((sum, page) => sum + page.rows.length, 0);
  if (total > max) throw new Error(`${flow.pointer}: ${count(items.length, 'item')} on ${count(pages, 'page')} give ${total} rows, more than the cap of ${max}.`);

  const tracks = flowTracks(flow.grid, columns, rows);
  const staged: DesignStagedPage[] = [];
  for (const page of cells) {
    try {
      staged.push(await stagePage(pageDocument(flow, page.rows, tracks), size, pageOpts));
    } catch (error) {
      throw relocate(error, flow, page);
    }
  }

  // Lay the pages left to right, after the document's last artboard.
  const first = staged[0]!;
  const artboard = first.rows.find(row => row.id === flow.artboard);
  if (!artboard) throw new Error(`${flow.pointer}: the artboard was not staged.`);
  const width = num(artboard.w);
  const gap = Math.round(width * 0.08);
  const frames = first.rows.filter(row => row.kind === 'frame');
  const right = Math.max(...frames.map(frame => num(frame.x) + num(frame.w)));
  const out = [...first.rows];
  const outTracks = readTracks(first.values.layoutTracks, '/layoutTracks');
  const findings: DesignStageFinding[] = [...first.findings];
  const renames: Array<Map<string, string>> = [];
  staged.slice(1).forEach((result, n) => {
    const page = n + 2;
    const own = new Set(cells[n + 1]!.rows.map(row => String(row.id)));
    const inside = membersOf(result.rows, flow.artboard);
    const rename = new Map<string, string>([...inside].filter(id => !own.has(id)).map((id): [string, string] => [id, `${id}-p${page}`]));
    renames.push(rename);
    const dx = right + gap + (page - 2) * (width + gap) - num(artboard.x);
    for (const row of result.rows) {
      if (typeof row.id !== 'string' || !inside.has(row.id)) continue;
      const next: Row = { ...row, id: rename.get(row.id) ?? row.id };
      for (const key of REFERENCES) if (typeof row[key] === 'string' && rename.has(row[key] as string)) next[key] = rename.get(row[key] as string);
      if (row.x !== undefined && row.x !== '') next.x = num(row.x) + dx;
      out.push(next);
    }
    for (const track of readTracks(result.values.layoutTracks, '/layoutTracks')) {
      if (rename.has(String(track.container))) outTracks.push({ ...track, id: `${String(track.id)}-p${page}`, container: rename.get(String(track.container)) });
    }
    for (const finding of result.findings) findings.push({ ...finding, id: rename.get(finding.id) ?? finding.id });
  });
  // With other artboards in the document, every page states its place in the order.
  if (pages > 1 && frames.length > 1) {
    const sequence = frames.slice().sort((a, b) => num(a.order) - num(b.order) || num(a.x) - num(b.x)).flatMap(frame =>
      frame.id === flow.artboard ? [String(frame.id), ...renames.map(rename => rename.get(flow.artboard)!)] : [String(frame.id)]);
    const order = new Map<string, number>(sequence.map((id, i): [string, number] => [id, i]));
    out.forEach((row, i) => { if (row.kind === 'frame' && order.has(String(row.id))) out[i] = { ...row, order: order.get(String(row.id)) }; });
  }

  // A document with no `$responsive` is solved here, every page at once, so it leaves as
  // stored geometry as a staged one does.
  let rowsOut = out;
  if (!responsive) {
    const evaluated = await opts.layout!.evaluate({ boxes: out, tracks: outTracks });
    for (const finding of evaluated.findings) {
      findings.push({ size: label, id: finding.id || flow.grid, message: finding.message, code: finding.code.startsWith('layout.') ? finding.code as `layout.${string}` : 'layout.evaluation' });
    }
    if (!evaluated.findings.length) {
      rowsOut = evaluated.boxes.map(row => Object.fromEntries(Object.entries(row).filter(([key]) => !key.startsWith('layout'))));
      outTracks.length = 0;
    }
  }

  // A field drives its layer on every page.
  const inputs: DesignInputV1[] = first.inputs.map(input => ({
    ...input,
    targets: [...input.targets, ...renames.flatMap(rename => input.targets.flatMap(target => (rename.has(target.layerId) ? [{ ...target, layerId: rename.get(target.layerId)! }] : [])))],
  }));
  const recipes: DesignTextRecipeV1[] = [...first.recipes, ...renames.flatMap(rename => first.recipes
    .filter(recipe => rename.has(recipe.target.layerId)).map(recipe => ({ ...recipe, target: { ...recipe.target, layerId: rename.get(recipe.target.layerId)! } })))];
  const seen = new Set<string>();
  const notes = staged.flatMap((result, page) => result.notes.map(note => ({ ...note, path: pointerIn(note.path, flow, cells[page]!) }))).filter(note => {
    const key = JSON.stringify([note.path, note.code, note.message]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  notes.push({ path: flow.pointer, code: 'authoring.flow', message: `${count(items.length, 'item')} flowed onto ${count(pages, 'page')} of ${count(columns, 'column')} and ${count(rows, 'row')}.` });
  const values: Row = { ...first.values, boxes: rowsOut };
  if (first.values.layoutTracks !== undefined || outTracks.length) values.layoutTracks = outTracks;
  return { values, rows: rowsOut, notes, expanded: true, inputs, recipes, findings, ...(first.orientation ? { orientation: first.orientation } : {}) };
}

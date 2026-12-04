// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createDesignLayoutEvaluator,
  designLayoutSourceEdit,
  parseLayoutTrack,
  validateDesignLayout,
} from '../engine/src/design-layout.ts';
import { loadLayoutKernel } from '../packages/node-shell/src/layout-kernel-node.ts';
import { ReferenceCanvasDoc } from '../packages/core/src/canvas-op-v1.ts';
const solve = await loadLayoutKernel();
const box = (
  id: string,
  patch: Record<string, unknown> = {}
): Record<string, unknown> & { id: string } => ({
  id,
  kind: 'box',
  x: 0,
  y: 0,
  w: 100,
  h: 40,
  rot: 0,
  ...patch,
});
const root = (patch: Record<string, unknown> = {}) =>
  box('root', { w: 400, h: 200, layout: 'flex', ...patch });
const child = (id: string, patch: Record<string, unknown> = {}) =>
  box(id, { layoutOwner: 'root', ...patch });
const near = (actual: unknown, wanted: number) =>
  assert.ok(Math.abs(Number(actual) - wanted) < 0.03, `${actual} != ${wanted}`);
const good = async (rows: ReturnType<typeof box>[], tracks: Record<string, unknown>[] = []) =>
  await createDesignLayoutEvaluator(solve)(rows, tracks);
test('modern flex: padding, gaps, fill limits, reverse direction, hidden and absolute members', async () => {
  const r = await good([
    root({ layoutPadLeft: 10, layoutGapX: 12 }),
    child('a'),
    child('b', { layoutW: 'fill', layoutMaxW: 180 }),
    child('hidden', { hidden: true }),
    child('badge', { layoutAbsolute: true, x: 360, y: 150 }),
  ]);
  assert.deepEqual(r.findings, []);
  near(r.boxes[1]!.x, 10);
  near(r.boxes[2]!.x, 122);
  near(r.boxes[2]!.w, 180);
  near(r.boxes[4]!.x, 360);
  const rev = await good([root({ layoutDirection: 'row-reverse' }), child('a'), child('b')]);
  assert.deepEqual(rev.findings, []);
  near(rev.boxes[1]!.x, 100);
  near(rev.boxes[2]!.x, 0);
});
test('modern flex wraps and hugs without mutating source', async () => {
  const source = [
    root({ w: 230, layoutWrap: true, layoutGapX: 10, layoutGapY: 8, layoutH: 'hug' }),
    child('a'),
    child('b'),
    child('c'),
  ];
  const before = JSON.stringify(source),
    r = await good(source);
  assert.deepEqual(r.findings, []);
  near(r.boxes[3]!.y, 48);
  near(r.boxes[0]!.h, 88);
  assert.equal(JSON.stringify(source), before);
});
test('empty nontext fields on imported containers do not request intrinsic fonts', async () => {
  const result = await good([
    root(),
    child('card', { layout: 'flex', layoutH: 'hug', text: '' }),
    box('leaf', { layoutOwner: 'card', text: '', h: 30 }),
  ]);
  assert.deepEqual(result.findings, []);
  near(result.boxes[1]!.h, 30);
});
test('modern grid: fixed, percentage, fractional tracks and column span', async () => {
  const tracks = ['100px', '25%', '1fr'].map((track, n) => ({
    id: `t${n}`,
    container: 'root',
    axis: 'column',
    order: n,
    track,
  }));
  tracks.push({ id: 'row', container: 'root', axis: 'row', order: 0, track: 'auto' });
  const r = await good(
    [
      root({ layout: 'grid' }),
      child('a', { layoutW: 'fill', layoutColumn: 1, layoutRow: 1 }),
      child('b', { layoutW: 'fill', layoutColumn: 2, layoutRow: 1, layoutColumnSpan: 2 }),
    ],
    tracks
  );
  assert.deepEqual(r.findings, []);
  near(r.boxes[1]!.w, 100);
  near(r.boxes[2]!.x, 100);
  near(r.boxes[2]!.w, 300);
});
test('rotated parent uses its own axes', async () => {
  const r = await good([root({ rot: 90 }), child('a', { rot: 90 }), child('b', { rot: 90 })]);
  assert.deepEqual(r.findings, []);
  near(r.boxes[1]!.x, 230);
  near(r.boxes[1]!.y, -70);
  near(r.boxes[2]!.y, 30);
  near(r.boxes[1]!.rot, 90);
});
test('nested hug/fill and width-dependent text settle through one solver', async () => {
  const measure = async (_r: Record<string, unknown>, width: number) => ({
    width: Math.min(200, width),
    height: width < 150 ? 80 : 40,
  });
  const evalLayout = createDesignLayoutEvaluator(solve, measure);
  const r = await evalLayout([
    root({ layoutDirection: 'column', layoutH: 'hug' }),
    child('card', { layout: 'flex', layoutDirection: 'column', layoutW: 'fill', layoutH: 'hug' }),
    box('label', { layoutOwner: 'card', text: 'Hello', layoutW: 'fill', layoutH: 'hug' }),
    child('footer'),
  ]);
  assert.deepEqual(r.findings, []);
  near(r.boxes[2]!.w, 400);
  near(r.boxes[2]!.h, 40);
  near(r.boxes[3]!.y, 40);
  near(r.boxes[0]!.h, 80);
});
test('source edit retains derived positions and artboard ownership, commits only content intent', async () => {
  const source = [{ ...root(), kind: 'frame' }, child('a'), child('b')];
  const evaluated = (await good(source)).boxes;
  const edited = evaluated.map((r) => (r.id === 'a' ? { ...r, text: 'changed' } : r));
  const next = designLayoutSourceEdit(source, evaluated, edited);
  assert.equal(next[2]!.x, 0);
  assert.equal(next[1]!.frame, undefined);
  assert.equal(next[1]!.text, 'changed');
});
test('ownership cycles created by two valid concurrent edits block after convergence, in either order and after checkpoint', () => {
  const rows = [box('a', { layout: 'flex' }), box('b', { layout: 'flex' })];
  assert.deepEqual(validateDesignLayout([{ ...rows[0], layoutOwner: 'b' }, rows[1]!]), []);
  assert.deepEqual(validateDesignLayout([rows[0]!, { ...rows[1], layoutOwner: 'a' }]), []);
  for (const reverse of [false, true]) {
    const crdt = new ReferenceCanvasDoc();
    for (const [n, row] of rows.entries())
      crdt.apply({
        k: 'add',
        id: row.id,
        row: row as never,
        orderKey: String(n),
        origin: { client: 'seed', clock: 1 },
      });
    const edits = [
      {
        k: 'field',
        id: 'a',
        field: 'layoutOwner',
        value: 'b',
        origin: { client: 'alice', clock: 5 },
      },
      {
        k: 'field',
        id: 'b',
        field: 'layoutOwner',
        value: 'a',
        origin: { client: 'bob', clock: 5 },
      },
    ];
    for (const edit of reverse ? edits.reverse() : edits) crdt.apply(edit as never);
    const restored = new ReferenceCanvasDoc();
    restored.restore(crdt.checkpoint());
    assert.deepEqual(restored.state(), crdt.state());
    assert.ok(
      validateDesignLayout([...crdt.state().boxes.values()]).some(
        (f) => f.code === 'layout.owner-cycle'
      )
    );
  }
});
test('track choices are atomic scalars and invalid values are diagnosed', () => {
  assert.deepEqual(parseLayoutTrack('2fr'), { kind: 'fr', value: 2 });
  assert.throws(() => parseLayoutTrack('{"type":"fr"}'));
  const findings = validateDesignLayout(
    [root({ layout: 'grid' })],
    [{ id: 't', container: 'root', axis: 'column', track: '-3px' }]
  );
  assert.ok(findings.some((f) => f.code === 'layout.track'));
});
test('unrelated content changes reuse solver answers; static documents preserve the exact array', async () => {
  const evaluate = createDesignLayoutEvaluator(solve);
  const rows = [root(), child('a'), box('outside', { x: 700 })];
  await evaluate(rows);
  const r = await evaluate(rows.map((b) => (b.id === 'outside' ? { ...b, text: 'new' } : b)));
  assert.equal(r.solved, 0);
  assert.deepEqual(r.findings, []);
  const staticRows = [box('old')];
  assert.equal((await evaluate(staticRows)).boxes, staticRows);
});

test('intrinsic image dimensions and inherited visibility remain disposable', async () => {
  const source = [
    root({ hidden: true }),
    child('image', {
      kind: 'image',
      layoutW: 'fill',
      layoutH: 'hug',
      image: { width: 800, height: 400 },
    }),
  ];
  const hidden = await good(source);
  assert.deepEqual(hidden.findings, []);
  assert.equal(hidden.boxes[1]!.hidden, true);
  assert.equal(source[1]!.hidden, undefined);
  const visible = await good(source.map((r) => (r.id === 'root' ? { ...r, hidden: false } : r)));
  assert.deepEqual(visible.findings, []);
  near(visible.boxes[1]!.h, 200);
  const restored = designLayoutSourceEdit(source, hidden.boxes, hidden.boxes);
  assert.equal(restored[1]!.hidden, undefined);
});
test('whole projection cache keeps content updates and invalidates resource revisions', async () => {
  let calls = 0;
  const evaluate = createDesignLayoutEvaluator((r) => {
    calls++;
    return solve(r);
  });
  const source = [root(), child('a'), child('b'), box('outside')];
  await evaluate(source, [], 1);
  const first = calls;
  const updated = await evaluate(
    source.map((b) => (b.id === 'outside' ? { ...b, x: 123, text: 'new' } : b)),
    [],
    1
  );
  assert.equal(calls, first);
  assert.equal(updated.boxes[3]!.x, 123);
  assert.equal(updated.boxes[3]!.text, 'new');
  const refreshed = await evaluate(source, [], 2);
  assert.ok(refreshed.passes > 0);
});

test('projection cache tracks visibility, ownership and artboard kind on static ancestors', async () => {
  const evaluate = createDesignLayoutEvaluator(solve);
  const initial = [
    box('page', { kind: 'frame', hidden: true }),
    box('other-page', { kind: 'frame', hidden: true }),
    box('wrapper', { frame: 'page' }),
    root({ frame: 'wrapper' }),
    child('a'),
  ];
  const check = async (source: ReturnType<typeof box>[]) => {
    const before = JSON.stringify(source);
    const cached = await evaluate(source);
    const fresh = await good(source);
    assert.deepEqual(cached.findings, []);
    assert.deepEqual(
      { boxes: cached.boxes, grids: cached.grids },
      { boxes: fresh.boxes, grids: fresh.grids }
    );
    assert.equal(JSON.stringify(source), before);
    assert.deepEqual(designLayoutSourceEdit(source, cached.boxes, cached.boxes), source);
    return cached;
  };
  assert.equal((await check(initial)).boxes[4]!.hidden, true);
  const visible = initial.map((r) => (r.id === 'page' ? { ...r, hidden: false } : r));
  assert.equal((await check(visible)).boxes[4]!.hidden, undefined);
  const artboard = visible.map((r) => (r.id === 'wrapper' ? { ...r, kind: 'frame' } : r));
  assert.equal((await check(artboard)).boxes[4]!.frame, 'wrapper');
  const moved = artboard.map((r) => (r.id === 'wrapper' ? { ...r, frame: 'other-page' } : r));
  assert.equal((await check(moved)).boxes[4]!.hidden, true);
  assert.equal((await check(initial)).boxes[4]!.hidden, true);
});

test('materialized static frame members follow outer layout movement without scaling', async () => {
  for (const rot of [0, 90])
    for (const fill of [false, true]) {
      const evaluate = createDesignLayoutEvaluator(solve);
      const source = [
        root({ h: 200, rot }),
        child('before', { w: 100, h: 100, rot, layoutOrder: 0 }),
        child('nested', {
          kind: 'frame',
          x: 100,
          y: 0,
          w: 100,
          h: 100,
          rot,
          layout: 'none',
          layoutOrder: 1,
          ...(fill ? { layoutW: 'fill', layoutH: 'fill' } : {}),
        }),
        box('leaf', { x: 110, y: 10, w: 20, h: 20, rot: 17, frame: 'nested' }),
      ];
      for (const layoutPadLeft of [0, 50, 100, 50]) {
        const authored = source.map((r) => (r.id === 'root' ? { ...r, layoutPadLeft } : r));
        const before = JSON.stringify(authored);
        const result = await evaluate(authored);
        assert.deepEqual(result.findings, [], `rotation ${rot}, fill ${fill}`);
        const frame = result.boxes[2]!,
          leaf = result.boxes[3]!;
        near(Number(leaf.x) - Number(frame.x), 10);
        near(Number(leaf.y) - Number(frame.y), 10);
        assert.equal(leaf.w, 20);
        assert.equal(leaf.h, 20);
        assert.equal(leaf.rot, 17);
        near(frame.w, fill ? 300 - layoutPadLeft : 100);
        near(frame.h, fill ? 200 : 100);
        assert.deepEqual(result.boxes, (await good(authored)).boxes);
        assert.deepEqual(result.boxes, (await evaluate(authored)).boxes);
        assert.equal(JSON.stringify(authored), before);
        assert.deepEqual(designLayoutSourceEdit(authored, result.boxes, result.boxes), authored);
      }
    }
});
test('two repeating states within a thousandth of a pixel are one layout; a wider swing is refused', async () => {
  // A solver whose answer for the first member depends on the width it was asked about, so the
  // evaluation alternates between two states for ever.
  const swinging = (amount: number) =>
    createDesignLayoutEvaluator((request) => {
      const answer = solve(request);
      const wide = request.items[0]!.bounds[2]! - request.items[0]!.bounds[0]! > 100 + amount / 2;
      const member = [...answer.bounds[1]!];
      const right = member[0]! + 100 + (wide ? 0 : amount);
      member[2] = right;
      member[4] = right;
      return { ...answer, bounds: [answer.bounds[0]!, member, ...answer.bounds.slice(2)] };
    });
  const rows = [root(), child('a'), child('b')];
  const close = await swinging(0.0000001)(rows);
  assert.deepEqual(close.findings, []);
  assert.ok(close.passes < 16, `${close.passes} passes`);
  near(close.boxes[1]!.w, 100);
  const far = await swinging(5)(rows);
  assert.equal(far.findings[0]?.code, 'layout.evaluation');
  assert.match(far.findings[0]!.message, /did not settle within 16 passes/);
});

// A fill member of a container that is not yet wide enough was given a negative
// extent by the solver. Read back as a rectangle, that became a half turn.
const tight = () => [
  box('art', { kind: 'frame', w: 1080, h: 1080, layout: 'flex', layoutDirection: 'column' }),
  box('body', { layoutOwner: 'art', w: 100, h: 100, layout: 'flex', layoutDirection: 'column', layoutW: 'fill', layoutH: 'fill',
    layoutPadTop: 72, layoutPadRight: 72, layoutPadBottom: 36, layoutPadLeft: 72 }),
  box('head', { layoutOwner: 'body', w: 100, h: 100, layout: 'flex', layoutDirection: 'row', layoutJustify: 'space-between', layoutW: 'fill', layoutH: 'hug' }),
  box('mark', { layoutOwner: 'head', w: 380, h: 56 }),
  box('tag', { layoutOwner: 'head', w: 120, h: 40 }),
  box('fill', { layoutOwner: 'body', layoutW: 'fill', layoutH: 'fill' }),
];
test('a fill container stored smaller than its padding keeps its members upright and in order', async () => {
  const r = await good(tight());
  assert.deepEqual(r.findings, []);
  for (const row of r.boxes) assert.equal(row.rot, 0, `${row.id} was turned`);
  const at = (name: string) => r.boxes.find(row => row.id === name)!;
  near(at('body').w, 1080); near(at('body').h, 1080);
  near(at('head').x, 72); near(at('head').w, 936);
  near(at('mark').x, 72);
  near(at('tag').x, 72 + 936 - 120);
  near(at('fill').w, 936); near(at('fill').h, 1080 - 72 - 36 - 56);
  // The stored size plays no part: the same layers stored at full size solve the same.
  const roomy = await good(tight().map(row => row.id === 'body' ? { ...row, w: 1080, h: 1080 } : row.id === 'head' ? { ...row, w: 936, h: 56 } : row));
  for (const row of roomy.boxes) for (const key of ['x', 'y', 'w', 'h']) near(at(String(row.id))[key], Number(row[key]));
});
test('a fill member with no room at all is refused by layer, never drawn turned', async () => {
  const r = await good([
    root({ w: 100, h: 100, layoutDirection: 'column', layoutPadLeft: 72, layoutPadRight: 72 }),
    child('a', { layoutW: 'fill' }),
  ]);
  assert.equal(r.findings.length, 1);
  assert.equal(r.findings[0]!.code, 'layout.no-room');
  assert.equal(r.findings[0]!.id, 'a');
  assert.match(r.findings[0]!.message, /no room/);
});

// The solver treats a resize within a thousandth of the member's size as no resize,
// so a fill member stored a hair off its space kept the stored size.
test('a fill member stored within a thousandth of its space still fills the space', async () => {
  for (const [w, h] of [[794.33, 1122.53], [793.5, 1123.4], [794, 1123]] as const) {
    const r = await good([
      box('art', { kind: 'frame', w: 794, h: 1123, layout: 'flex', layoutDirection: 'column' }),
      box('body', { layoutOwner: 'art', w, h, layout: 'flex', layoutDirection: 'column', layoutW: 'fill', layoutH: 'fill', layoutPadLeft: 60, layoutPadRight: 60 }),
      box('line', { layoutOwner: 'body', w: w - 120, h: 40, layoutW: 'fill' }),
    ]);
    assert.deepEqual(r.findings, []);
    const at = (name: string) => r.boxes.find(row => row.id === name)!;
    near(at('body').w, 794); near(at('body').h, 1123);
    near(at('line').x, 60); near(at('line').w, 674);
  }
});

test('lockup container rearranges and scales co-brand, endorse, versus and strip marks on resize', async () => {
  const coBrand = (w: number, h: number) => [
    box('lock', { layout: 'lockup', layoutLockupKind: 'co-brand', layoutLockupGap: 0.5, x: 40, y: 20, w, h }),
    box('lead', { layoutOwner: 'lock', layoutOrder: 0, w: 200, h: 100, layoutLockupProportion: 2, layoutLockupClearSpace: 0.25 }),
    box('guest', { layoutOwner: 'lock', layoutOrder: 1, w: 100, h: 100, layoutLockupProportion: 1, layoutLockupClearSpace: 0.25 }),
    box('rule', { layoutOwner: 'lock', layoutOrder: 2, layoutLockupRole: 'divider', w: 1, h: 1 }),
  ];
  const wide = await good(coBrand(600, 120));
  assert.deepEqual(wide.findings, []);
  const byId = (rows: Array<Record<string, unknown>>, name: string) => rows.find(r => r.id === name)!;
  // Wide container arranges marks as a horizontal row with the divider between them.
  const wl = byId(wide.boxes, 'lead'), wg = byId(wide.boxes, 'guest'), wr = byId(wide.boxes, 'rule');
  assert.ok(Number(wl.x) + Number(wl.w) < Number(wr.x));
  assert.ok(Number(wr.x) + Number(wr.w) < Number(wg.x));
  near(Number(wl.w) / Number(wl.h), 2);
  near(Number(wg.w) / Number(wg.h), 1);

  // Tall container switches to a vertical stack and turns the divider horizontal.
  const tall = await good(coBrand(160, 480));
  assert.deepEqual(tall.findings, []);
  const tl = byId(tall.boxes, 'lead'), tg = byId(tall.boxes, 'guest'), tr = byId(tall.boxes, 'rule');
  assert.ok(Number(tl.y) + Number(tl.h) < Number(tr.y));
  assert.ok(Number(tr.y) + Number(tr.h) < Number(tg.y));
  assert.ok(Number(tr.w) > Number(tr.h));

  // Endorse preserves relative heights between lead and endorsed mark.
  const endorse = await good([
    box('end', { layout: 'lockup', layoutLockupKind: 'endorse', layoutLockupGap: 0.4, x: 0, y: 0, w: 500, h: 120 }),
    box('primary', { layoutOwner: 'end', layoutOrder: 0, layoutLockupProportion: 2, layoutLockupHeight: 1 }),
    box('secondary', { layoutOwner: 'end', layoutOrder: 1, layoutLockupProportion: 2, layoutLockupHeight: 0.6 }),
  ]);
  assert.deepEqual(endorse.findings, []);
  near(Number(byId(endorse.boxes, 'secondary').h) / Number(byId(endorse.boxes, 'primary').h), 0.6);

  // Versus places divider and both marks inside container bounds.
  const versus = await good([
    box('vs', { layout: 'lockup', layoutLockupKind: 'versus', layoutLockupGap: 0.3, x: 10, y: 10, w: 400, h: 120 }),
    box('home', { layoutOwner: 'vs', layoutOrder: 0, layoutLockupProportion: 1 }),
    box('away', { layoutOwner: 'vs', layoutOrder: 1, layoutLockupProportion: 1 }),
    box('sep', { layoutOwner: 'vs', layoutOrder: 2, layoutLockupRole: 'divider' }),
  ]);
  assert.deepEqual(versus.findings, []);
  assert.ok(Number(byId(versus.boxes, 'home').x) >= 10);
  assert.ok(Number(byId(versus.boxes, 'away').x) + Number(byId(versus.boxes, 'away').w) <= 410 + 0.01);

  // Strip wraps into multiple rows in a square box to draw marks larger.
  const strip = await good([
    box('s', { layout: 'lockup', layoutLockupKind: 'strip', layoutLockupGap: 0.2, x: 0, y: 0, w: 300, h: 300 }),
    box('m1', { layoutOwner: 's', layoutOrder: 0, layoutLockupProportion: 2 }),
    box('m2', { layoutOwner: 's', layoutOrder: 1, layoutLockupProportion: 2 }),
    box('m3', { layoutOwner: 's', layoutOrder: 2, layoutLockupProportion: 2 }),
    box('m4', { layoutOwner: 's', layoutOrder: 3, layoutLockupProportion: 2 }),
  ]);
  assert.deepEqual(strip.findings, []);
  assert.ok(Number(byId(strip.boxes, 'm3').y) > Number(byId(strip.boxes, 'm1').y) + Number(byId(strip.boxes, 'm1').h));

  // Minimum size violation produces a lockup.minimum finding while keeping valid geometry.
  const tiny = await good([
    box('small', { layout: 'lockup', layoutLockupKind: 'co-brand', x: 0, y: 0, w: 60, h: 16 }),
    box('a', { layoutOwner: 'small', layoutOrder: 0, layoutLockupProportion: 2, layoutLockupMinPx: 24 }),
    box('b', { layoutOwner: 'small', layoutOrder: 1, layoutLockupProportion: 2 }),
  ]);
  assert.equal(tiny.findings.length, 1);
  assert.equal(tiny.findings[0]!.code, 'lockup.minimum');
  assert.equal(tiny.findings[0]!.id, 'a');
  assert.ok(Number(byId(tiny.boxes, 'a').h) > 0 && Number(byId(tiny.boxes, 'a').h) <= 16);

  // Validation rejects unknown lockup kind or non-positive relative height.
  assert.ok(validateDesignLayout([box('bad', { layout: 'lockup', layoutLockupKind: 'unknown' })]).some(f => f.code === 'layout.enum'));
  assert.ok(validateDesignLayout([
    box('ok', { layout: 'lockup' }),
    box('m', { layoutOwner: 'ok', layoutLockupHeight: 0 }),
  ]).some(f => f.code === 'layout.positive'));
});

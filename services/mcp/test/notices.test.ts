// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import Ajv from 'ajv';
import sharp from 'sharp';
import { createNodeScanAPI } from '../../../packages/node-shell/src/scan.ts';
import { object } from '../src/negotiation.ts';
import { callTool, TOOL_DEFS } from '../src/tools.ts';
import { renderFeedback, visibleNotices } from '../src/notices.ts';

const url = 'https://example.com';
const weak = { url, color: '#fefefe', background: '#ffffff' };
const ajv = new Ajv({ strict: false });
function check(name: string, result: Awaited<ReturnType<typeof callTool>>) {
  assert.ok(!result.isError, JSON.stringify(result.content[0]).slice(0, 300));
  const schema = TOOL_DEFS.find(t => t.name === name)?.outputSchema;
  assert.ok(schema);
  assert.ok(ajv.validate(schema, result.structuredContent), ajv.errorsText());
  assert.match(JSON.stringify(result.content[0]), /Low contrast/i);
  assert.match(JSON.stringify(result.structuredContent), /Low contrast/i);
}

for (const format of ['png', 'svg']) {
  test('render warns before delivery and clears on a readable ' + format, async () => {
    const render = (color: string) => callTool('lolly_render', { format, toolId: 'qr-code', inputs: { ...weak, color } });
    const bad = await render(weak.color);
    check('lolly_render', bad);
    assert.ok(object(bad.structuredContent));
    assert.match(String(bad.structuredContent.warnings), /Low contrast/);
    const notices = bad.structuredContent.notices;
    assert.ok(Array.isArray(notices));
    assert.equal(notices[0].inputId, 'color');
    assert.equal(notices[0].severity, 'warn');
    assert.match(notices[0].message, /Low contrast/);
    const good = await render('#102030');
    assert.ok(!good.isError);
    assert.doesNotMatch(JSON.stringify(good.structuredContent), /Low contrast/);
    assert.ok(object(good.structuredContent));
    assert.equal(good.structuredContent.notices, undefined);
    const file = good.content.at(-1);
    const bytes = file?.type === 'image' ? Buffer.from(file.data, 'base64')
      : file?.type === 'resource' && typeof file.resource.text === 'string' ? Buffer.from(file.resource.text) : undefined;
    assert.ok(bytes);
    const { data, info } = await sharp(bytes).resize(640, 640).flatten({ background: '#fff' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const hits = await createNodeScanAPI().detect({ data: new Uint8ClampedArray(data), width: info.width, height: info.height });
    assert.equal(hits[0]?.rawValue, url);
  });
}

test('private download links preserve notices when the edit link is omitted', async () => {
  const result = await callTool('lolly_render', {
    toolId: 'qr-code', format: 'svg', link: false,
    inputs: { ...weak, url: url + '/' + 'a'.repeat(1500), moduleShape: 'rounded' },
  }, async () => ({ type: 'resource_link', uri: 'https://example.com/result', name: 'QR' }));
  check('lolly_render', result);
  assert.ok(object(result.structuredContent));
  assert.equal(result.structuredContent.delivered, 'resource_link');
  assert.equal(result.structuredContent.editUrl, undefined);
});

test('compilation and visual inspection keep warnings with the result', async () => {
  for (const name of ['lolly_compile', 'lolly_look', 'lolly_sample_color', 'lolly_trace_edges']) {
    const result = await callTool(name, { toolId: 'qr-code', inputs: weak, ...(name === 'lolly_sample_color' ? { points: [[2, 2]] } : {}) });
    check(name, result);
  }
});

test('a different tool can warn at compile time without a browser', async () => {
  const r = await callTool('lolly_compile', { toolId: 'quote', inputs: { ground: 'surface', accent: '#ffffff', background: '#ffffff' } });
  assert.ok(object(r.structuredContent));
  assert.match(String(r.structuredContent.warnings), /accent.*hard to see/i);
});

test('filter before ranking and capping, preserve other warnings and keep info out of warnings', () => {
  const fields = ['one', 'two', 'three', 'four', 'five', 'six'];
  const result = visibleNotices({
    ...Object.fromEntries(fields.map(k => [k, { tone: 'info', text: k }])),
    stop: { tone: 'error', text: 'Review' }, secret: { tone: 'warning', text: 'Private' },
  }, new Set([...fields, 'stop']));
  assert.equal(result.length, 5);
  assert.equal(result[0]?.severity, 'error');
  assert.doesNotMatch(JSON.stringify(result), /secret|Private/);
  assert.match(JSON.stringify(result), /Another field/);
  const feedback = renderFeedback({ memo: { tone: 'info', text: 'Saved' } }, ['Asset missing']);
  assert.deepEqual(feedback.metadata.warnings, ['Asset missing']);
  assert.match(feedback.text, /Saved/);
});

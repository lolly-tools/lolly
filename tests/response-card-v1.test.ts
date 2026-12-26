// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import {
  RESPONSE_CARD_FORMAT, RESPONSE_CARD_VERSION,
  isCardWorthy, isSafeCardHref, validateResponseCardV1,
  type ResponseCardV1,
} from '../packages/core/src/response-card-v1.ts';

const schema = JSON.parse(readFileSync(fileURLToPath(new URL('../schemas/response-card-v1.schema.json', import.meta.url)), 'utf8'));
const ajv = new Ajv2020({ allErrors: true, strict: false });
const checkSchema = ajv.compile(schema);

const base: ResponseCardV1 = {
  format: RESPONSE_CARD_FORMAT,
  version: RESPONSE_CARD_VERSION,
  status: 'complete',
  voice: 'QR ready (SVG, 4 KB). Open in Lolly to edit.',
  source: { kind: 'chat-edit', id: 'qr-code', revision: 2 },
  blocks: [
    { type: 'preview', alt: 'QR preview', image: 'inline-png' },
    { type: 'controls', items: [{ id: 'color', label: 'Colour', type: 'color', brandOnly: true, palette: [{ name: 'Bunyapine', value: '#008657' }] }] },
    { type: 'actions', items: [{ id: 'open', label: 'Open in Lolly', kind: 'open-link', href: 'https://lolly.tools/#/tool/qr-code', primary: true, enabled: true }] },
  ],
};

test('valid ResponseCardV1 passes runtime validator and JSON Schema', () => {
  assert.deepEqual(validateResponseCardV1(base), []);
  assert.equal(checkSchema(base), true, JSON.stringify(checkSchema.errors));
  assert.equal(isCardWorthy(base), true);
});

test('trivial card with empty blocks is not card-worthy', () => {
  const trivial: ResponseCardV1 = { ...base, voice: 'Disconnected.', blocks: [] };
  assert.deepEqual(validateResponseCardV1(trivial), []);
  assert.equal(isCardWorthy(trivial), false);
});

test('nested blocks, verbose voice, unsafe URLs, and forbidden keys are refused', () => {
  assert.ok(validateResponseCardV1({ ...base, blocks: [{ type: 'facts', rows: [], children: [] }] }).length > 0);
  assert.ok(validateResponseCardV1({ ...base, voice: 'one '.repeat(17).trim() }).length > 0);
  assert.ok(validateResponseCardV1({ ...base, blocks: [{ type: 'actions', items: [{ id: 'x', label: 'Bad', kind: 'open-link', href: 'javascript:alert(1)', enabled: true }] }] }).length > 0);
  assert.equal(isSafeCardHref('https://user:pass@example.com/'), false);
  assert.equal(isSafeCardHref('#/docs/ask?h=privacy'), true);
  assert.ok(validateResponseCardV1({ ...base, ['__proto__']: {} }).length > 0);
  assert.ok(validateResponseCardV1({
    ...base,
    blocks: [
      { type: 'preview', alt: 'a' },
      { type: 'facts', rows: [] },
      { type: 'notices', items: [] },
      { type: 'choices', mode: 'options', items: [{ id: '1', label: 'One' }] },
    ],
  }).length > 0);
});

test('dangling choice actionId and duplicate action IDs are refused', () => {
  assert.ok(validateResponseCardV1({
    ...base,
    blocks: [{ type: 'choices', mode: 'translate', items: [{ id: 'a', label: 'Use 800', actionId: 'missing' }] }],
  }).length > 0);
  assert.ok(validateResponseCardV1({
    ...base,
    blocks: [{
      type: 'actions',
      items: [
        { id: 'dup', label: 'One', kind: 'apply', enabled: true },
        { id: 'dup', label: 'Two', kind: 'undo', enabled: true },
      ],
    }],
  }).length > 0);
});

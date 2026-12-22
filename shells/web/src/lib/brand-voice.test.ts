// SPDX-License-Identifier: MPL-2.0
/** The voice as Batch reads a row: once per wording, block rows included, sample text left out. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadVoiceChecker, voiceFindingsIn, voiceText } from './brand-voice.ts';
import { withBrandVoice } from '../../../../engine/src/brand-voice.ts';

type Host = Parameters<typeof loadVoiceChecker>[0];
const hostOf = (document: unknown): Host => ({ tokens: { snapshot: async () => ({ document }) } }) as unknown as Host;

test('a design system without a voice, or without a readable one, has no checker', async () => {
  assert.equal(await loadVoiceChecker(hostOf({})), null);
  assert.equal(await loadVoiceChecker(hostOf({ $extensions: { 'com.suse.lolly': { voice: { terms: 3 } } } })), null);
  assert.equal(await loadVoiceChecker({} as Host), null);
});

test('a row lists each difference once, in a few words', async () => {
  const checker = await loadVoiceChecker(hostOf(withBrandVoice({}, { terms: [{ use: 'sign in', instead: ['login'] }], avoid: [{ text: 'synergy' }], maxSentenceWords: 5 })));
  assert.ok(checker);
  const inputs = [
    { id: 'title', type: 'text' }, { id: 'link', type: 'url' }, { id: 'sample', type: 'text', default: 'my login' },
    { id: 'rows', type: 'blocks', default: [{ line: 'their login' }], fields: [{ id: 'line' }] },
  ];
  const values = { title: 'your login', link: 'https://a.example/login', sample: 'my login', rows: [{ line: 'their login' }, { line: 'our login needs far more synergy' }] };
  assert.deepEqual(voiceFindingsIn(checker, inputs, values).map(voiceText), ['login → sign in', '6 words, limit 5', 'Avoid “synergy”']);
});

test('a block marked personal is not read, nor is a credential', async () => {
  const checker = await loadVoiceChecker(hostOf(withBrandVoice({}, { avoid: [{ text: 'login' }] })));
  const values = { rows: [{ line: 'my login' }], wifiKey: 'my login' };
  assert.deepEqual(voiceFindingsIn(checker!, [{ id: 'rows', type: 'blocks', sharePrivacy: 'personal', fields: [{ id: 'line' }] }, { id: 'wifiKey', type: 'text' }], values), []);
});

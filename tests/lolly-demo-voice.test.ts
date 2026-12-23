// SPDX-License-Identifier: MPL-2.0
/**
 * Lolly Demo opens on lolly.tools, so everyone's words are checked against its voice. The
 * tools and templates that ship must read clean, and so must ordinary text in other
 * languages: the record does not say which language a rule is for.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { brandVoiceOf, checkBrandVoice, voiceReads } from '../engine/src/brand-voice.ts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = (path: string): unknown => JSON.parse(readFileSync(join(ROOT, path), 'utf8'));
const reading = brandVoiceOf(read('brands/lolly-demo/catalog/assets/lolly/tokens/demo.json'));
const voice = reading.voice!;

test('Lolly Demo has a voice that reads, with a reason on every row', () => {
  assert.equal(reading.state, 'readable', JSON.stringify(reading.problems));
  for (const row of [...voice.terms!, ...voice.avoid!]) assert.ok(row.reason, JSON.stringify(row));
  assert.equal(checkBrandVoice('Log into the seamless new site prior to Friday.', voice).length, 3);
  assert.equal(brandVoiceOf(read('brands/lolly-start/catalog/assets/lolly/tokens/brand.json')).state, 'absent');
});

test('no shipped tool or template breaks the voice of Lolly Demo', () => {
  const found: string[] = [];
  let texts = 0;
  const walk = (value: unknown, at: string): void => {
    if (value && typeof value === 'object') { for (const [key, item] of Object.entries(value)) walk(item, `${at}/${key}`); return; }
    if (!voiceReads({ type: 'longtext' }, value)) return;
    texts++;
    for (const hit of checkBrandVoice(value, voice)) found.push(`${at}: ${hit.found}`);
  };
  for (const tool of readdirSync(join(ROOT, 'community'))) {
    const manifest = `community/${tool}/tool.json`, templates = `community/${tool}/templates`;
    if (!existsSync(join(ROOT, manifest))) continue;
    const { inputs = [], examples } = read(manifest) as { inputs?: Array<{ id: string; default?: unknown }>; examples?: unknown };
    for (const input of inputs) walk(input.default, `${manifest}/${input.id}`);
    walk(examples, manifest);
    if (!existsSync(join(ROOT, templates))) continue;
    for (const file of readdirSync(join(ROOT, templates))) {
      if (file.endsWith('.json')) walk((read(`${templates}/${file}`) as { values?: unknown }).values, `${templates}/${file}`);
    }
  }
  assert.ok(texts > 1000, `${texts} texts read`);
  assert.deepEqual(found, []);
});

test('ordinary words in other languages are left alone', () => {
  for (const text of [
    'Le concert commence à 20h. On utilise l\'entrée du parc.', 'Bitte schicken Sie uns eine E-Mail.',
    'Utilize o código na entrada.', 'Log in om verder te gaan.', 'The World Health Organization color guide',
  ]) assert.deepEqual(checkBrandVoice(text, voice), [], text);
});

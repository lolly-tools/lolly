// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { alignPage } from '../shells/web/src/lib/ask/chunks.ts';
import { prepareRecords, tokenize } from '../shells/web/src/lib/search/docs-rank.ts';
import { loadExtractor, recordsHashOf } from './build-ask-vectors.ts';

const info = fileURLToPath(new URL('../shells/web/public/info/', import.meta.url));
// Load the native model before installing the DOM used to read answer passages.
const extract = process.argv.includes('--semantic') ? await loadExtractor() : null;
const dom = new JSDOM('', { url: 'https://lolly.tools/' });
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
globalThis.DOMParser = dom.window.DOMParser;
globalThis.localStorage = dom.window.localStorage;
const { rankAskLexical, blendHybrid, HYBRID_TOP } = await import('../shells/web/src/lib/ask/retrieve.ts');
const { renderDocSection } = await import('../shells/web/src/lib/ask/doc-section.ts');
const { parseVectorsBin, cosineTopK } = await import('../shells/web/src/lib/ask/vectors.ts');

interface Example { question: string; page: string; anchor: string; facts: string[] }
const english: Example[] = [
  {
    question: 'How do I change the line finish on a diagram?',
    page: 'create/diagrams',
    anchor: 'change-the-look-without-changing-the-story',
    facts: ['Twisted rope', 'Card shading'],
  },
  {
    question: 'How do I connect Brandfolder to Lolly Work?',
    page: 'manage/provider-brandfolder',
    anchor: 'onboarding',
    facts: ['Brandfolder ID', 'API key', 'tenant check'],
  },
  {
    question: 'How do I verify the Brandfolder connection?',
    page: 'manage/provider-brandfolder',
    anchor: 'verify',
    facts: ['lw providers preview', 'health ok - brandfolder', '401'],
  },
  {
    question: 'Who can enable an asset source?',
    page: 'manage/provider-guides',
    anchor: 'who-can-enable-an-asset-source',
    facts: ['owner', 'catalog.provider.credential', 'catalog.provider.manage'],
  },
  {
    question: 'How do I rotate a provider credential?',
    page: 'manage/catalog',
    anchor: 'rotate-a-provider-credential',
    facts: ['lw providers credential', 'lw providers health', 'credentialRef'],
  },
  {
    question: 'How do I restore a Lolly Work backup?',
    page: 'operate/operations',
    anchor: 'backup-and-restore',
    facts: ['empty target', 'S3', 'LW_CREDENTIAL_SECRET'],
  },
  {
    question: 'How do I invite ChatGPT to edit one document?',
    page: 'build/open-document-agents',
    anchor: 'invite-an-agent-from-share',
    facts: ['Invite an agent', 'Can edit', 'Copy agent instructions'],
  },
];
const french: Example[] = [
  {
    question: 'Comment récupérer quelque chose que j’ai supprimé ?',
    page: 'create/find-your-work',
    anchor: 'r-cup-rer-quelque-chose-que-tu-as-supprim',
    facts: ['Trash', 'Restore'],
  },
];

const discovery = readFileSync(join(info, 'llms.txt'), 'utf8');
for (const [lang, examples] of [['en', english], ['fr', french]] as const) {
  const dir = lang === 'en' ? info : join(info, lang);
  const entries = prepareRecords(JSON.parse(readFileSync(join(dir, 'search-index.json'), 'utf8')));
  // English has both Markdown twins and a semantic index. Each other locale serves HTML and lexical search.
  const vectors = extract && lang === 'en' ? parseVectorsBin(Uint8Array.from(readFileSync(join(dir, 'ask-vectors.bin'))).buffer) : null;
  if (vectors) {
    const manifest = JSON.parse(readFileSync(join(dir, 'ask-vectors.json'), 'utf8'));
    if (vectors.count !== entries.length || manifest.recordsHash !== recordsHashOf(entries.map(entry => entry.rec))) {
      throw new Error('Rebuild the Ask vectors for this index.');
    }
  }
  for (const { question, page, anchor, facts } of examples) {
    const scored = rankAskLexical(entries, tokenize(question));
    const ranks = new Map([['lexical', scored.slice(0, 3).map(hit => hit.rec)]]);
    if (vectors && extract) {
      const query = await extract([question], { pooling: 'mean', normalize: true });
      const cosines = cosineTopK(query.data, vectors, HYBRID_TOP);
      const sem = new Map(cosines.map(hit => [hit.index, hit.cos]));
      ranks.set('hybrid', blendHybrid(scored, sem, entries, 3).map(hit => hit.rec));
    }
    const record = entries.find(({ rec }) => rec.p === page && rec.a === anchor)?.rec;
    if (!record) throw new Error(`Missing ${lang} section ${page}#${anchor}`);
    const html = renderDocSection(readFileSync(join(dir, page + '.html'), 'utf8'), record);
    const passages = [new DOMParser().parseFromString(html ?? '', 'text/html').body.textContent ?? ''];
    if (lang === 'en') {
      if (!discovery.includes(`/info/${page}.md)`)) throw new Error(`Missing from llms.txt: ${page}`);
      passages.push(alignPage(readFileSync(join(dir, page + '.md'), 'utf8'), [record])[0] ?? '');
    }
    const missing = facts.filter(fact => passages.some(text => !text.toLowerCase().includes(fact.toLowerCase())));
    for (const [mode, hits] of ranks) {
      const rank = hits.findIndex(rec => rec.p === page && rec.a === anchor) + 1;
      console.log(`${lang} ${mode} | ${question} | ${rank || 'outside top 3'} | ${hits[0]?.p}#${hits[0]?.a}`);
      if (rank !== 1 || missing.length) process.exitCode = 1;
    }
    if (missing.length) console.error(`  Missing from the answer passage: ${missing.join(', ')}`);
  }
}

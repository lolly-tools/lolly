// SPDX-License-Identifier: MPL-2.0
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { DOCS_ROOT, readRegistry, validateRegistry } from '../docs/navigation.ts';
import { publicWorkMarkdown } from '../docs/work-pages.ts';
import { syncDocsNavigation } from '../scripts/sync-docs-navigation.ts';

const registry = readRegistry();
const page = (slug: string) => registry.pages.find(p => p.slug === slug)!;

test('the approved sections share one generated registry and canonical entrance', () => {
  assert.deepEqual(registry.sections.map(s => s.title), ['Start', 'Create', 'Automate', 'Manage', 'Deploy', 'Trust']);
  assert.equal(registry.sectionSubtitles, false);
  assert.equal(registry.canonical, 'https://lolly.tools/info');
  syncDocsNavigation(DOCS_ROOT, true);
  const duplicate = structuredClone(registry);
  duplicate.pages[1]!.aliases.push(registry.pages[0]!.path);
  assert.throws(() => validateRegistry(duplicate), /overwrite/);
  const anchored = structuredClone(registry);
  anchored.pages[1]!.aliasAnchors = { 'not-an-old-path': 'top' };
  assert.throws(() => validateRegistry(anchored), /Section anchor/);
});

test('all imported Work guides and screenshot assets ship tracked in a plain clone', () => {
  const tracked = new Set(execFileSync('git', ['ls-files'], { cwd: DOCS_ROOT, encoding: 'utf8' }).trim().split('\n'));
  const guides = registry.pages.filter(p => p.work);
  assert.equal(guides.length, 79);
  for (const p of guides) assert.ok(tracked.has('docs/' + p.src), 'docs/' + p.src + ' must ship in a plain clone');
  for (const f of readdirSync(join(DOCS_ROOT, 'docs/shots/work'))) {
    if (/\.(svg|pem)$/.test(f)) assert.ok(tracked.has('docs/shots/work/' + f), 'docs/shots/work/' + f + ' must ship in a plain clone');
  }
  for (const f of readdirSync(join(DOCS_ROOT, 'docs/work/img'))) {
    if (f.endsWith('.svg')) assert.ok(tracked.has('docs/work/img/' + f), 'docs/work/img/' + f + ' must ship in a plain clone');
  }
});

test('public Work links resolve relative guides, assets, fragments and instance routes', () => {
  const provider = page('work-provider-gdrive');
  const demo = publicWorkMarkdown('[lolly.work](https://lolly.work)', page('organisation'), registry);
  assert.equal(demo, `[Lolly Work](/info/${page('work-status').path}.html#try-the-demo)`);
  const markdown = '[setup](../install.md?mode=demo#9-connect-a-source)\n![shot](../shots/provider-gdrive-setup.svg)\n[console](/admin#/providers)\n```sh\n[unchanged](../install.md)\n```';
  const publicText = publicWorkMarkdown(markdown, provider, registry);
  assert.ok(publicText.includes(`/info/${page('work-install').path}.html?mode=demo#9-connect-a-source`));
  assert.ok(publicText.includes('/info/shots/work/provider-gdrive-setup.svg'));
  assert.ok(publicText.includes('`/admin#/providers` on your Lolly Work instance'));
  assert.ok(publicText.includes('[unchanged](../install.md)'));
  assert.ok(publicWorkMarkdown('[guide](https://github.com/lolly-tools/lolly-work/blob/main/docs/install.md#first)', page('deployment'), registry).includes(`/info/${page('work-install').path}.html#first`));
});

test('built public pages retain old HTML and Markdown paths and copied Work assets', t => {
  const output = join(DOCS_ROOT, 'shells/web/public/info');
  if (!existsSync(join(output, 'agents.md'))) { t.skip('Run build:info to inspect generated pages.'); return; }
  const renderManifest = JSON.parse(readFileSync(join(output, 'docs-render-manifest.json'), 'utf8'));
  const workShots = readdirSync(join(DOCS_ROOT, 'docs/shots/work'));
  for (const file of workShots) if (file.endsWith('.svg')) {
    const image = '/info/shots/work/' + file;
    assert.equal(renderManifest.credentials[image]?.src, image);
    assert.ok(renderManifest.sizes[image]?.w > 0);
  }
  const llms = readFileSync(join(output, 'llms.txt'), 'utf8');
  const work = `/info/${page('work-status').path}.html`;
  const overview = 'https://lolly.tools' + work;
  assert.ok(llms.includes(overview));
  for (const file of ['llms.txt', 'llms-full.txt', 'agents.md', 'well-known-lolly.json', 'openapi.json', 'index.html', 'index.md', 'sitemap.xml']) {
    assert.doesNotMatch(readFileSync(join(output, file), 'utf8'), /https?:\/\/(?:www\.)?lolly\.work\b/, file);
  }
  const landing = readFileSync(join(output, 'index.html'), 'utf8');
  assert.ok(landing.includes(`href="${work}#try-the-demo"`));
  const article = readFileSync(join(output, page('work-status').path + '.html'), 'utf8');
  assert.ok(article.includes('id="try-the-demo"'));
  assert.match(article, /href="https:\/\/www\.lolly\.work\/\?demo=1"[^>]+nofollow/);
  for (const html of [landing, article]) {
    const data = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1] ?? '{}');
    const subject = data.about ?? data['@graph'].find((entry: { name?: string }) => entry.name === 'Lolly').isRelatedTo;
    assert.equal(subject.name, 'Lolly Work');
    assert.equal(subject.url, overview);
    assert.equal(subject['@id'], overview + '#software');
  }
  for (const p of registry.pages) {
    const html = readFileSync(join(output, p.path + '.html'), 'utf8');
    assert.ok(html.includes(`href="/info/${p.slug}.c2pa"`), p.slug + ' keeps its signed identity');
    if (p.headingId) assert.ok(html.includes(`id="${p.headingId}"`), p.slug + ' keeps its heading anchor');
    assert.ok(existsSync(join(output, p.path + '.md')), p.path + '.md');
    if (!p.isLanding) assert.ok(llms.includes('/' + p.path + '.md'), p.slug);
    for (const alias of p.aliases) {
      assert.ok(readFileSync(join(output, alias + '.html'), 'utf8').includes('/info/' + p.path + '.html'), alias);
      assert.ok(existsSync(join(output, alias + '.md')), alias + '.md');
      assert.ok(existsSync(join(output, 'de', alias + '.html')), 'de/' + alias);
    }
  }
  for (const file of workShots) {
    if (/\.(svg|pem)$/.test(file)) assert.ok(readFileSync(join(output, 'shots/work', file)).equals(readFileSync(join(DOCS_ROOT, 'docs/shots/work', file))), file);
  }
});

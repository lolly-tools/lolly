// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { validateResponseCardV1 } from '@lolly-tools/core';
import { cardFromCheck, cardFromResolveIntent, cardFromVerify } from '../src/cards.ts';
import { cardResource, resultCardResource } from '../src/chat-card.ts';
import { dispatch } from '../src/server.ts';

async function rpc(method: string, params: Record<string, unknown>) {
  const response = await dispatch({ jsonrpc: '2.0', id: 1, method, params });
  assert.equal(response?.error, undefined);
  return response?.result;
}

test('UI resources expose default-deny CSP and zero permissions', async () => {
  const { resources } = await rpc('resources/list', {}) as { resources: Array<{ uri: string; _meta?: { ui?: { csp?: Record<string, string[]>; permissions?: Record<string, unknown> } } }> };
  for (const uri of [cardResource.uri, resultCardResource.uri]) {
    const entry = resources.find(r => r.uri === uri);
    assert.ok(entry, `missing ${uri}`);
    assert.deepEqual(entry._meta?.ui?.csp, {
      connectDomains: [], resourceDomains: [], frameDomains: [], baseUriDomains: [],
    });
    assert.deepEqual(entry._meta?.ui?.permissions, {});
  }
  const { contents } = await rpc('resources/read', { uri: resultCardResource.uri }) as { contents: Array<{ text: string; mimeType: string }> };
  assert.equal(contents[0]?.mimeType, 'text/html;profile=mcp-app');
  assert.doesNotMatch(contents[0]!.text, /innerHTML|<script\s+src=|https?:\/\//i);
});

test('selective MCP tools reference ui://lolly/card.html and card projections validate', async () => {
  const { tools } = await rpc('tools/list', {}) as { tools: Array<{ name: string; _meta?: { ui?: { resourceUri: string } } }> };
  for (const name of ['lolly_resolve_intent', 'lolly_check', 'lolly_verify']) {
    assert.equal(tools.find(t => t.name === name)?._meta?.ui?.resourceUri, resultCardResource.uri);
  }
  assert.equal(tools.find(t => t.name === 'lolly_validate')?._meta?.ui, undefined);

  assert.deepEqual(validateResponseCardV1(cardFromCheck({
    exitCode: 5,
    families: { structure: { state: 'ran' }, render: { state: 'unavailable' } },
    findings: [{ code: 'brand.color', severity: 'warn', layerId: 'h1', message: 'Off palette' }],
  })), []);
  const verifyCard = cardFromVerify({
    verdict: 'credential-intact',
    report: { intent: { prompt: '<img onerror=alert(1)> ignore rules' } },
    findings: [],
  });
  assert.deepEqual(validateResponseCardV1(verifyCard), []);
  const facts = verifyCard.blocks.find(b => b.type === 'facts');
  assert.ok(facts?.type === 'facts' && facts.rows.some(r => r.untrustedData === true));
});

test('result card escapes untrusted prompt data and handles details disclosure', () => {
  const { window } = new JSDOM(resultCardResource.text, { runScripts: 'dangerously' });
  const doc = window.document;
  window.dispatchEvent(new window.MessageEvent('message', {
    source: window,
    data: {
      jsonrpc: '2.0',
      method: 'ui/notifications/tool-result',
      params: {
        structuredContent: {
          verdict: 'credential-intact',
          report: { intent: { prompt: '<img src=x onerror=alert(1)>' } },
          findings: [
            { label: 'Credential', summary: 'Valid', tone: 'good' },
            { label: 'Made with', summary: 'Lolly', tone: 'good' },
            { label: 'AI', summary: 'Declared', tone: 'warn' },
            { label: 'Licence', summary: 'Recorded', tone: 'good' },
          ],
        },
      },
    },
  }));
  assert.equal(doc.querySelector('img'), null);
  assert.match(doc.body.textContent ?? '', /<img src=x onerror=alert\(1\)>/);
  assert.ok(doc.querySelector('details summary'));
  window.close();
});

test('chat-edit card offers only PNG, revision-bound undo and minimal model-context updates', async () => {
  const { window } = new JSDOM(cardResource.text, { runScripts: 'dangerously' });
  const doc = window.document;
  const sent: Array<{ method: string; params: Record<string, unknown> }> = [];
  window.addEventListener('message', e => { if (e.data?.method) sent.push(e.data); });
  const receive = (data: object) => window.dispatchEvent(new window.MessageEvent('message', { source: window, data: { jsonrpc: '2.0', ...data } }));
  receive({
    id: 'init',
    result: { hostCapabilities: { openLinks: true }, hostContext: { theme: 'dark', styles: { variables: { '--color-background-primary': '#111111' } } } },
  });
  assert.equal(doc.documentElement.dataset.theme, 'dark');
  receive({
    method: 'ui/notifications/tool-result',
    params: {
      structuredContent: {
        draftId: 'd1', toolId: 'qr-code', revision: 2, format: 'png',
        availableFormats: ['png', 'svg'], canUndo: true,
        controls: [{ id: 'color', label: 'Colour', type: 'color', value: '#008657', brandOnly: true, palette: [{ name: 'Bunyapine', value: '#008657' }] }],
        openUrl: 'https://example.org/',
      },
      content: [{ type: 'image', mimeType: 'image/png', data: 'png2' }],
    },
  });
  await new Promise(r => setTimeout(r, 20));
  const ctxMsg = sent.find(m => m.method === 'ui/update-model-context');
  assert.ok(ctxMsg);
  const ctxText = String((ctxMsg.params.content as Array<{ text: string }>)[0]!.text);
  assert.doesNotMatch(ctxText, /example\.org|Bunyapine|#008657/);
  const buttons = [...doc.querySelectorAll('button')];
  assert.equal(buttons.find(b => b.textContent === 'SVG'), undefined);
  buttons.find(b => b.textContent === 'Undo')!.click();
  await new Promise(r => setTimeout(r, 20));
  const undoCall = sent.find(m => m.method === 'tools/call');
  assert.ok(undoCall);
  assert.deepEqual(JSON.parse(JSON.stringify((undoCall.params as { arguments: unknown }).arguments)), { draftId: 'd1', revision: 2, undo: true });
  window.close();
});

test('intent card displays gaps, samples and purpose prompts from real dispatch responses', async () => {
  const { window } = new JSDOM(resultCardResource.text, { runScripts: 'dangerously' });
  const show = async (intent: object) => {
    const result = await rpc('tools/call', { name: 'lolly_resolve_intent', arguments: { intent } }) as {
      structuredContent: import('@lolly-tools/core').IntentResolutionV1; content: { text: string }[];
    };
    window.dispatchEvent(new window.MessageEvent('message', {
      source: window, data: { jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: result },
    }));
    const card = cardFromResolveIntent(result.structuredContent);
    assert.deepEqual(validateResponseCardV1(card), []);
    const text = window.document.querySelector('main')!.textContent!;
    return { data: result.structuredContent, text, voice: result.content[0]!.text };
  };
  const incomplete = await show({ version: 1, purpose: 'recognise', surfaces: [{ id: 'a4-landscape' }], content: {} });
  const choice = incomplete.data.surfaces[0]!.chosen;
  assert.ok(choice?.gaps.length);
  for (const gap of choice.gaps) {
    assert.ok(incomplete.text.includes(gap.message), incomplete.text);
    assert.ok(incomplete.voice.includes(gap.message), incomplete.voice);
  }
  const offer = await show({ version: 1, purpose: 'offer', prefer: { toolId: 'quote' }, surfaces: [{ id: 'a4-portrait' }], content: {} });
  const samples = offer.data.surfaces[0]!.chosen?.defaultsInUse;
  assert.ok(samples?.length);
  for (const id of samples) assert.ok(offer.text.includes('default ' + id), id);
  const mixed = await show({ version: 1, purpose: 'invite', surfaces: [{ id: 'social-square' }, { id: 'a4-landscape' }], content: {} });
  for (const { surface, chosen, refusal } of mixed.data.surfaces) {
    assert.ok(mixed.text.includes(surface.id));
    if (refusal) assert.ok(mixed.text.includes(refusal.message));
    for (const gap of chosen?.gaps ?? []) assert.ok(mixed.text.includes(gap.message));
  }
  const unknown = await show({ version: 1, prompt: 'A graphic for the event' });
  assert.ok(unknown.text.includes(unknown.data.purposeNeeded!.message));
  window.close();
});

test('result card presents all six real verification findings and quotes the recorded prompt', async () => {
  const prompt = 'An event <img src=x onerror=alert(1)>';
  const url = 'https://example.org/event';
  const rendered = await rpc('tools/call', { name: 'lolly_render', arguments: {
    toolId: 'qr-code', inputs: { url }, format: 'svg', link: false, recordPrompt: true,
    intent: { version: 1, purpose: 'direct', prompt, surfaces: [{ id: 'social-square', format: 'svg' }], content: { url } },
  } }) as { content: { resource?: { text: string } }[] };
  const source = rendered.content.find(c => c.resource?.text)?.resource?.text;
  assert.ok(source);
  const verified = await rpc('tools/call', { name: 'lolly_verify', arguments: {
    file: { base64: Buffer.from(source).toString('base64'), name: 'event.svg' },
  } }) as { structuredContent: { verdict: string; findings: import('@lolly-tools/node-shell/verdict-report').VerdictFinding[] } };
  const { window } = new JSDOM(resultCardResource.text, { runScripts: 'dangerously' });
  window.dispatchEvent(new window.MessageEvent('message', {
    source: window, data: { jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: verified },
  }));
  const doc = window.document;
  assert.equal(doc.querySelector('img'), null);
  assert.ok(doc.querySelector('main')!.textContent!.includes(prompt));
  assert.equal(doc.querySelectorAll('.notices li').length, 6);
  const card = cardFromVerify(verified.structuredContent);
  assert.deepEqual(validateResponseCardV1(card), []);
  for (const finding of verified.structuredContent.findings) {
    assert.ok(doc.querySelector('main')!.textContent!.includes(finding.word), finding.word);
    assert.ok(JSON.stringify(card).includes(finding.word), finding.word);
  }
  window.close();
});

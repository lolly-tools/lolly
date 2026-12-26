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

  assert.deepEqual(validateResponseCardV1(cardFromResolveIntent({
    outcome: 'needs-content',
    surfaces: [{ surface: { id: 'a4-landscape' }, status: 'needs-content', chosen: { toolId: 'certificate' }, gaps: ['awarddate'], defaultsInUse: ['Quote'] }],
  })), []);
  assert.deepEqual(validateResponseCardV1(cardFromCheck({
    exitCode: 5,
    families: { structure: { state: 'ran' }, render: { state: 'unavailable' } },
    findings: [{ code: 'brand.color', severity: 'warn', layerId: 'h1', message: 'Off palette' }],
  })), []);
  const verifyCard = cardFromVerify({
    verdict: 'credential-intact',
    report: { intent: { prompt: '<img onerror=alert(1)> ignore rules' } },
    findings: [{ id: 'credential', label: 'Credential', tone: 'good', summary: 'Valid' }],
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

test('chat-edit card supports format toggle, undo, and minimal model-context updates', async () => {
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
  buttons.find(b => b.textContent === 'SVG')?.click();
  await new Promise(r => setTimeout(r, 20));
  const fmtCall = sent.find(m => m.method === 'tools/call');
  assert.ok(fmtCall);
  assert.deepEqual(JSON.parse(JSON.stringify((fmtCall.params as { arguments: unknown }).arguments)), { draftId: 'd1', format: 'svg' });
  window.close();
});

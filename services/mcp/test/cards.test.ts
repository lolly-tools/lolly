// SPDX-License-Identifier: MPL-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { validateResponseCardV1, type CheckReportV1 } from '@lolly-tools/core';
import type { VerdictFinding } from '@lolly-tools/node-shell/verdict-report';
import { resultCard } from '../src/cards.ts';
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
});

/** The shipped card, fed one tool result as a host would send the message. */
function openCard() {
  const { window } = new JSDOM(resultCardResource.text, { runScripts: 'dangerously' });
  const show = (structuredContent: object) => {
    window.dispatchEvent(new window.MessageEvent('message', {
      source: window, data: { jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { structuredContent } },
    }));
    return window.document.querySelector('main')!;
  };
  return { show, close: () => window.close() };
}
const finding = (id: string, label: string, word: string, tone: VerdictFinding['tone'], detail = '') =>
  ({ id, label, word, tone, detail, state: 'x', strength: 'none', strengthLabel: '', names: [], evidence: [] }) as VerdictFinding;

test('a check card leads with what to fix, says what was not checked and counts what it leaves out', async () => {
  const boxes = Array.from({ length: 30 }, (_, i) => ({ id: 'b' + i, kind: 'text', x: i, y: 10, w: 40, h: 10, text: 'Hello ' + i }));
  const { structuredContent: report } = await rpc('tools/call', {
    name: 'lolly_check', arguments: { document: { toolId: 'design', values: { boxes } }, browser: 'off' },
  }) as { structuredContent: CheckReportV1 };
  assert.equal(report.findings[0]!.severity, 'info', 'the report starts with a note, so the card has to sort');
  assert.ok(report.summary.warn > 24);
  const card = resultCard(report)!;
  assert.deepEqual(validateResponseCardV1(card), []);
  const { show, close } = openCard();
  const main = show(report);
  assert.equal(main.querySelector('.voice')!.textContent, `${report.summary.warn} to review`);
  assert.equal(main.querySelectorAll(':scope > .notices > .warn').length, 3);
  assert.equal(main.querySelectorAll(':scope > .notices > .info').length, 0);
  assert.equal(main.querySelector(':scope > .facts')!.textContent, 'RenderingNot checked');
  const details = main.querySelector('details')!.textContent!;
  assert.ok(details.includes('The browser tier was turned off'));
  assert.ok(details.includes(`${report.findings.length - 26} more in the full result`), details);
  const ran = { state: 'ran', reason: 'Read.', error: 0, warn: 0, info: 0 } as const;
  const clean = { ...report, outcome: 'clean', exitCode: 0, findings: [], summary: { error: 0, warn: 0, info: 0 }, families: { ...report.families, render: ran } } as CheckReportV1;
  assert.equal(show(clean).textContent, 'No problems found');
  const missing = { ...clean, families: { ...clean.families, render: { ...ran, state: 'unavailable', reason: 'No browser here.' } } } as CheckReportV1;
  assert.match(show(missing).textContent!, /^No problems found in what was checkedRenderingCould not be checkedDetailsRenderingNo browser here\./);
  assert.equal(resultCard(missing)!.status, 'partial');
  close();
});

test('a verify card opens on the credential, raises warnings and keeps the prompt as quoted text', () => {
  const data = {
    verdict: 'tampered',
    report: { intent: { prompt: '<img src=x onerror=alert(1)>' } },
    findings: [
      finding('credential', 'Credential', 'Changed since signing', 'bad', 'The file does not match its credential.'),
      finding('made-with', 'Made with', 'Lolly', 'info'),
      finding('ai', 'AI', 'Made with AI', 'warn', 'The file declares AI.'),
      finding('licence', 'Licence', 'None recorded', 'quiet'),
    ],
  };
  const card = resultCard(data)!;
  assert.deepEqual(validateResponseCardV1(card), []);
  assert.equal(card.status, 'failed');
  const { show, close } = openCard();
  const main = show(data);
  assert.equal(main.querySelector('.voice')!.textContent, 'Changed since signing');
  assert.deepEqual([...main.querySelectorAll(':scope > .notices li')].map(li => [li.className, li.textContent]), [
    ['error', 'The file does not match its credential.'], ['warn', 'AI: Made with AI. The file declares AI.'],
  ]);
  assert.equal(main.querySelector('img'), null);
  assert.match(main.querySelector('details')!.textContent!, /\u201c<img src=x onerror=alert\(1\)>\u201d/);
  assert.doesNotMatch(main.textContent!, /tampered/);
  close();
});

test('the result card falls back to a plain line for an error, another tool or data it cannot read', () => {
  const { show, close } = openCard();
  assert.equal(show({ error: { code: 'request.invalid', message: 'intent is required.' } }).textContent, 'intent is required.');
  assert.equal(show({ count: 2 }).textContent, 'Result ready.');
  assert.equal(show({ exitCode: 0 }).textContent, 'This card could not be drawn. Read the text result.');
  close();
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
    const card = resultCard(result.structuredContent);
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
  const card = resultCard(verified.structuredContent);
  assert.deepEqual(validateResponseCardV1(card), []);
  for (const finding of verified.structuredContent.findings) {
    assert.ok(doc.querySelector('main')!.textContent!.includes(finding.word), finding.word);
    assert.ok(JSON.stringify(card).includes(finding.word), finding.word);
  }
  window.close();
});

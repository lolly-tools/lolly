// SPDX-License-Identifier: MPL-2.0
/**
 * The reserved-param export controls on lolly_render / lolly_build_url.
 *
 * These exist in the URL surface (and so on the CLI and in any share link) long
 * before they existed here: bleed, printer's marks, contact sheets, bit depth,
 * HDR, and the two provenance marks. An agent could not ask for a press-ready
 * PDF or a float-depth render through MCP at all, which is the gap these close.
 *
 * The property under test is agreement, not plumbing: a link built from a set of
 * arguments has to describe the same file a render from those arguments
 * produces. If the two drift, an agent hands a person a link that opens
 * something other than what the agent saw.
 *
 * Browser-free throughout. Nothing here needs Chromium.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dispatch } from '../src/server.ts';
import type { JsonRpcResponse } from '../src/protocol.ts';

let nextId = 1;
async function callTool(name: string, args: Record<string, unknown>): Promise<string> {
  const res = (await dispatch({
    jsonrpc: '2.0', id: nextId++, method: 'tools/call', params: { name, arguments: args },
  })) as JsonRpcResponse;
  assert.ok(!res.error, `${name} errored: ${JSON.stringify(res.error)}`);
  const r = res.result as { content: { type: string; text?: string }[]; isError?: boolean };
  assert.ok(!r.isError, `${name} isError: ${JSON.stringify(r.content)}`);
  return r.content.filter(c => c.type === 'text').map(c => c.text ?? '').join('\n');
}

/** The query of the editable link, which is what a person opens. */
function linkQuery(text: string): URLSearchParams {
  const m = /https?:\/\/\S+/.exec(text);
  assert.ok(m, `no link in:\n${text}`);
  const hash = new URL(m[0]).hash;
  return new URLSearchParams(hash.slice(hash.indexOf('?') + 1));
}

test('lolly_render declares the export controls agents could not reach before', async () => {
  const res = (await dispatch({ jsonrpc: '2.0', id: nextId++, method: 'tools/list' })) as JsonRpcResponse;
  const tools = (res.result as { tools: { name: string; inputSchema: { properties: Record<string, unknown> } }[] }).tools;
  const render = tools.find(t => t.name === 'lolly_render');
  assert.ok(render, 'lolly_render is registered');
  for (const k of ['depth', 'hdr', 'bleed', 'marks', 'cuts', 'imprint', 'durable', 'madeWith']) {
    assert.ok(k in render!.inputSchema.properties, `lolly_render must accept ${k}`);
  }
  // The same controls belong on the link builder: a link that drops the press
  // setup opens a different document than the one the agent rendered.
  const url = tools.find(t => t.name === 'lolly_build_url');
  for (const k of ['depth', 'bleed', 'marks', 'imprint', 'durable', 'madeWith']) {
    assert.ok(k in url!.inputSchema.properties, `lolly_build_url must accept ${k}`);
  }
});

test('the press setup rides the link it hands back', async () => {
  const text = await callTool('lolly_build_url', {
    toolId: 'qr-code',
    inputs: { url: 'https://lolly.tools' },
    format: 'pdf',
    bleed: '3mm',
    marks: 'crop,registration',
    depth: '16',
    durable: true,
  });
  const q = linkQuery(text);
  assert.equal(q.get('bleed'), '3mm');
  assert.equal(q.get('marks'), 'crop,registration');
  assert.equal(q.get('depth'), '16');
  assert.equal(q.get('durable'), '1');
});

test('the two default-on marks only ever write an opt-OUT', async () => {
  // imprint is on by default, so a link that says nothing means "on". Writing
  // imprint=1 on every link would be noise, and worse, would make the absence
  // of the param look like a choice.
  const plain = linkQuery(await callTool('lolly_build_url', {
    toolId: 'qr-code', inputs: { url: 'https://lolly.tools' },
  }));
  assert.equal(plain.get('imprint'), null, 'the default writes nothing');
  assert.equal(plain.get('durable'), null, 'opt-in, so absent means off');

  const off = linkQuery(await callTool('lolly_build_url', {
    toolId: 'qr-code', inputs: { url: 'https://lolly.tools' }, imprint: false,
  }));
  assert.equal(off.get('imprint'), '0', 'an explicit opt-out is recorded');
});

test('a tool that starts without the imprint is the reverse: its link carries the request for the mark', async () => {
  // prompt-card is an on-device tool, so its exports start without the mark
  // (engine/src/provenance-defaults.ts). A tool with render.imprint: false gets the
  // same answer from the same rule.
  const linked = async (args: Record<string, unknown>): Promise<string | null> => linkQuery(await callTool('lolly_build_url', {
    toolId: 'prompt-card', inputs: { text: 'Hello' }, format: 'png', ...args,
  })).get('imprint');
  assert.equal(await linked({}), null);
  assert.equal(await linked({ imprint: false }), null, 'the default writes nothing');
  assert.equal(await linked({ imprint: true }), '1', 'an agent that asks for the mark keeps its request');
});

test('hdr rides the link as a presence flag, and junk dials fall back to the defaults', async () => {
  const q = linkQuery(await callTool('lolly_build_url', {
    toolId: 'qr-code', inputs: { url: 'https://lolly.tools' }, format: 'png',
    // Deliberately partial and partly unusable: an agent that sends one dial, or
    // a string where a number belongs, gets the engine's defaults for the rest
    // rather than four zeroes (which would be a real, very dark, HDR request).
    hdr: { peakNits: 4000, reach: 'bright' as unknown as number },
  }));
  assert.equal(q.get('hdr'), '1');
});

test('spots as process is opt-in: only process asks, and it rides the link as _spots', async () => {
  const res = (await dispatch({ jsonrpc: '2.0', id: nextId++, method: 'tools/list' })) as JsonRpcResponse;
  const tools = (res.result as { tools: { name: string; inputSchema: { properties: Record<string, { enum?: string[] }> } }[] }).tools;
  for (const name of ['lolly_render', 'lolly_build_url']) {
    const spots = tools.find(t => t.name === name)!.inputSchema.properties.spots;
    assert.deepEqual(spots?.enum, ['process'], `${name} declares spots: "process"`);
  }
  const on = linkQuery(await callTool('lolly_build_url', {
    toolId: 'qr-code', inputs: { url: 'https://lolly.tools' }, format: 'pdf-cmyk', spots: 'process',
  }));
  assert.equal(on.get('_spots'), 'process');
  const plain = linkQuery(await callTool('lolly_build_url', {
    toolId: 'qr-code', inputs: { url: 'https://lolly.tools' }, format: 'pdf-cmyk',
  }));
  assert.equal(plain.get('_spots'), null, 'the default writes nothing');
});

test('a depth of auto is not a request, and never dirties the link', async () => {
  const q = linkQuery(await callTool('lolly_build_url', {
    toolId: 'qr-code', inputs: { url: 'https://lolly.tools' }, depth: 'auto',
  }));
  assert.equal(q.get('depth'), null, "'auto' is the default - nothing to override");
});

test('a contact sheet of one frame is the ordinary render, so it writes nothing', async () => {
  const one = linkQuery(await callTool('lolly_build_url', {
    toolId: 'qr-code', inputs: { url: 'https://lolly.tools' }, cuts: 1,
  }));
  assert.equal(one.get('cuts'), null);
  const many = linkQuery(await callTool('lolly_build_url', {
    toolId: 'qr-code', inputs: { url: 'https://lolly.tools' }, cuts: 6,
  }));
  assert.equal(many.get('cuts'), '6');
});

test('a rendered file and the link returned beside it carry the same setup', async () => {
  // The whole point of threading these through ONE reader: the header a render
  // hands back includes the editable link, and that link has to describe the
  // file the agent just received.
  const text = await callTool('lolly_render', {
    toolId: 'qr-code',
    inputs: { url: 'https://lolly.tools' },
    format: 'svg',
    bleed: '5mm',
    marks: 'crop',
    imprint: false,
  });
  const q = linkQuery(text);
  assert.equal(q.get('bleed'), '5mm');
  assert.equal(q.get('marks'), 'crop');
  assert.equal(q.get('imprint'), '0');
});

test('HDR Design refuses browser-free export instead of clipping the scene through resvg',async()=>{
  const {render}=await import('../src/render.ts');
  await assert.rejects(render('design','editingRange=hdr',{format:'png',noBrowser:true,c2pa:{on:false,days:null}}),/HDR Design composition requires the browser/);
});

// The design-system record (plans/319) is approved on the condition that it is
// visible at the moment of export: an MCP render prints the words the delivered
// file carries, read back from its bytes, and `madeWith: false` leaves the record
// out of both the file and the link.

test('the design-system record is default-on, so a link only ever carries its opt-out', async () => {
  const plain = linkQuery(await callTool('lolly_build_url', { toolId: 'qr-code', inputs: { url: 'https://lolly.tools' } }));
  assert.equal(plain.get('_madewith'), null, 'the default writes nothing');
  const off = linkQuery(await callTool('lolly_build_url', { toolId: 'qr-code', inputs: { url: 'https://lolly.tools' }, madeWith: false }));
  assert.equal(off.get('_madewith'), '0');
});

test('a render says what the delivered file records about its design system, and madeWith: false leaves it out', async () => {
  const { render, designRecordText } = await import('../src/render.ts');
  const { readDesignRecordXml } = await import('../../../engine/src/metadata.ts');
  const svg = (bytes: Uint8Array): string => new TextDecoder().decode(bytes);

  const on = await render('qr-code', 'url=https%3A%2F%2Flolly.tools', { format: 'svg', noBrowser: true, c2pa: { on: false, days: null } });
  assert.deepEqual(on.textReport, { textReport: 1, mode: 'outline', hiddenText: false, tagged: false, faces: [] });
  const inFile = readDesignRecordXml(svg(on.bytes));
  assert.ok(inFile?.designSystem, 'the catalog design system is recorded in the SVG metadata');
  assert.deepEqual(on.designRecord, inFile, 'the result names what the file holds, read back from it');
  assert.match(designRecordText(on.designRecord), /^Recorded the design system: .+\. Pass madeWith: false to leave the record out\.$/);

  const off = await render('qr-code', 'url=https%3A%2F%2Flolly.tools', { format: 'svg', noBrowser: true, c2pa: { on: false, days: null }, madeWith: false });
  assert.equal(svg(off.bytes).includes('lolly:'), false, 'no lolly: properties in the file');
  assert.equal(off.designRecord, undefined);
  assert.equal(designRecordText(off.designRecord), '');

  const text = await callTool('lolly_render', { toolId: 'qr-code', inputs: { url: 'https://lolly.tools' }, format: 'svg', c2pa: 'off' });
  assert.match(text, /Recorded the design system: /, 'lolly_render prints the line beside the provenance');
  const quiet = await callTool('lolly_render', { toolId: 'qr-code', inputs: { url: 'https://lolly.tools' }, format: 'svg', c2pa: 'off', madeWith: false });
  assert.doesNotMatch(quiet, /Recorded the design system/);
  assert.equal(linkQuery(quiet).get('_madewith'), '0', 'and the link beside the file says the same');
});

test('a browser-tier GIF keeps its design-system record through the credential this server stamps over it', async () => {
  // The browser tier records the design system in the credential the web shell
  // stamps; a GIF (like a video or an AVIF) has no `lolly:` metadata to read. This
  // server's stamp replaces that credential, so the record must be read off the
  // browser's credential first, or the new credential and the printed line both
  // lose the system the browser recorded.
  const { credentialAndRecord, designRecordText } = await import('../src/render.ts');
  const { embedC2pa, readDesignRecord, readFileDesignRecord, verifyC2pa } = await import('../../../engine/src/index.ts');
  const { buildExportC2paOpts } = await import('../../../packages/node-shell/src/c2pa-opts.ts');
  const manifest = { id: 'chart', name: 'Chart', version: '1.0.0', inputs: [], render: { width: 1, height: 1, formats: ['gif'] } };
  const themes = [{ group: 'colourway', kind: 'colourway' as const, id: 'persimmon', name: 'Persimmon' }];
  const meta = {
    software: 'Lolly', source: 'https://lolly.tools/t/chart', tool: 'Chart', author: '', contact: '',
    description: 'Made with https://lolly.tools : Chart (Persimmon colourway)', designSystem: { id: 'acme', label: 'Acme' }, themes,
  };
  const gif = Uint8Array.from(Buffer.from('R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==', 'base64'));
  // The credential as the web shell stamps it: the same builder, the web surface.
  const browserOpts = buildExportC2paOpts({ surface: 'cli', manifest, model: [], format: 'gif', days: 1, meta });
  const browserGif = await embedC2pa(gif, 'gif', { ...browserOpts, environment: { ...(browserOpts.environment as Record<string, unknown>), surface: 'web' } });
  assert.equal(readFileDesignRecord(browserGif), null, 'the file\'s own metadata holds no record, so the credential is the only place');

  const warnings: string[] = [];
  const out = await credentialAndRecord({ bytes: browserGif, tier: 'B' }, {
    fmt: 'gif', exportFmt: 'gif', deliveredFormat: 'gif', manifest: manifest as never, values: {},
    merged: { c2pa: { on: true, days: 1 } }, placed: [], recorded: null, sampled: false, warnings,
  });
  assert.deepEqual(warnings, []);
  const env = (await verifyC2pa(out.bytes)).environment ?? null;
  assert.equal((env as Record<string, unknown> | null)?.surface, 'mcp', 'the credential read back is the one stamped here');
  const expected = { designSystem: { id: 'acme', label: 'Acme' }, themes };
  assert.deepEqual(readDesignRecord(env), expected, 'the new credential names the system the browser recorded');
  assert.deepEqual(out.designRecord, expected);
  assert.equal(designRecordText(out.designRecord), 'Recorded the design system: Acme · Colourway: Persimmon. Pass madeWith: false to leave the record out.');
});

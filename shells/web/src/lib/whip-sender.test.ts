// SPDX-License-Identifier: MPL-2.0
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildWhipHeaders, resolveWhipResourceUrl, startWhipBroadcast, validateWhipEndpoint } from './whip-sender.ts';

test('validateWhipEndpoint enforces HTTPS or loopback HTTP', () => {
  assert.ok(validateWhipEndpoint('https://live.example.com/whip'));
  assert.ok(validateWhipEndpoint('http://127.0.0.1:8889/lolly/whip'));
  assert.ok(validateWhipEndpoint('http://localhost:8889/lolly/whip'));
  assert.ok(validateWhipEndpoint('http://[::1]:8889/lolly/whip'));
  assert.equal(validateWhipEndpoint('http://example.com/whip'), null);
  assert.equal(validateWhipEndpoint('javascript:alert(1)'), null);
  assert.equal(validateWhipEndpoint('not a url'), null);
});

test('resolveWhipResourceUrl resolves relative Location safely and rejects HTTP downgrade', () => {
  const ep = validateWhipEndpoint('https://live.example.com/app/whip')!;
  assert.equal(resolveWhipResourceUrl(ep, '/sessions/abc')?.href, 'https://live.example.com/sessions/abc');
  assert.equal(resolveWhipResourceUrl(ep, 'http://evil.example.com/x'), null);
  assert.deepEqual(buildWhipHeaders('tok'), {
    'Content-Type': 'application/sdp',
    Authorization: 'Bearer tok',
  });
});

test('startWhipBroadcast posts offer SDP, applies answer, and deletes resource on stop', async () => {
  const requests: Array<{ url: string; method: string; auth?: string }> = [];
  let closed = false;
  let remoteAnswer = '';
  const fakeStream = { getTracks: () => [] } as unknown as MediaStream;
  const fakePc = {
    addTrack() {},
    async createOffer() { return { type: 'offer', sdp: 'v=0\r\no=offer' }; },
    async setLocalDescription() {},
    localDescription: { type: 'offer', sdp: 'v=0\r\no=offer' },
    async setRemoteDescription(desc: { sdp: string }) { remoteAnswer = desc.sdp; },
    close() { closed = true; },
  } as unknown as RTCPeerConnection;

  const session = await startWhipBroadcast(
    fakeStream,
    { endpoint: 'https://ingest.example.com/whip', token: 'secret-token' },
    {
      createPeer: () => fakePc,
      fetchFn: async (input, init) => {
        const headers = (init?.headers ?? {}) as Record<string, string>;
        requests.push({ url: String(input), method: String(init?.method), auth: headers.Authorization });
        if (init?.method === 'POST') {
          return new Response('v=0\r\no=answer', {
            status: 201,
            headers: { Location: '/resource/42' },
          });
        }
        return new Response(null, { status: 200 });
      },
    },
  );

  assert.equal(remoteAnswer, 'v=0\r\no=answer');
  assert.equal(session.resourceUrl, 'https://ingest.example.com/resource/42');
  await session.stop();
  assert.equal(closed, true);
  assert.deepEqual(requests, [
    { url: 'https://ingest.example.com/whip', method: 'POST', auth: 'Bearer secret-token' },
    { url: 'https://ingest.example.com/resource/42', method: 'DELETE', auth: 'Bearer secret-token' },
  ]);
});

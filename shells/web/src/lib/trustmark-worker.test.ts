// SPDX-License-Identifier: MPL-2.0
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLollyDurablePayload } from '@lolly/engine';
import {
  __setTrustmarkDepsForTest,
  detectTrustmark,
  disposeTrustmarkWorker,
  prefetchTrustmarkModels,
} from './trustmark.ts';
import { embedLollyDurable } from './trustmark-embed.ts';
import { installTrustmarkWorker, type TrustmarkWorkerReply, type TrustmarkWorkerRequest } from './trustmark-worker.ts';

afterEach(() => {
  __setTrustmarkDepsForTest(null);
  disposeTrustmarkWorker();
});

test('decoder_P.onnx is lazy-loaded only when decoder_Q.onnx does not yield a valid TrustMark payload', async () => {
  const fetched: string[] = [];
  const validBits = buildLollyDurablePayload(0).map((b) => (b ? 1 : 0));
  const noiseBits = validBits.map((b, i) => (i < 24 ? (b ? 0 : 1) : b));

  // 1. Q succeeds -> decoder_P.onnx is never fetched or instantiated (saves 47.4 MB).
  __setTrustmarkDepsForTest({
    fetchBytes: async (fileName) => {
      fetched.push(fileName);
      return new ArrayBuffer(16);
    },
    decodeVariant: async (variant) => (variant === 'Q' ? validBits : noiseBits),
  });

  const pixels = new Uint8ClampedArray(16 * 16 * 4).fill(128);
  const hitQ = await detectTrustmark(pixels, 16, 16);
  assert.equal(hitQ.status, 'detected');
  assert.equal(hitQ.variant, 'Q');
  assert.ok(hitQ.lolly, 'recognised as a Lolly durable credential');
  assert.deepEqual(fetched, ['decoder_Q.onnx'], 'decoder_P.onnx was not loaded when Q matched');

  // 2. Q fails BCH validation -> decoder_P.onnx is lazy-loaded and recovers a P-variant mark.
  fetched.length = 0;
  __setTrustmarkDepsForTest({
    fetchBytes: async (fileName) => {
      fetched.push(fileName);
      return new ArrayBuffer(16);
    },
    decodeVariant: async (variant) => (variant === 'P' ? validBits : noiseBits),
  });

  const hitP = await detectTrustmark(pixels, 16, 16);
  assert.equal(hitP.status, 'detected');
  assert.equal(hitP.variant, 'P');
  assert.deepEqual(fetched, ['decoder_Q.onnx', 'decoder_P.onnx']);
});

test('prefetchTrustmarkModels skips decoder_P.onnx by default and fetches it only when includeFallbackVariants is true', async () => {
  const fetched: string[] = [];
  __setTrustmarkDepsForTest({
    fetchBytes: async (fileName) => {
      fetched.push(fileName);
      return new ArrayBuffer(32);
    },
  });

  const okDefault = await prefetchTrustmarkModels();
  assert.equal(okDefault, true);
  assert.deepEqual(fetched, ['decoder_Q.onnx', 'resizer.onnx']);

  fetched.length = 0;
  const okFull = await prefetchTrustmarkModels({ includeFallbackVariants: true });
  assert.equal(okFull, true);
  assert.deepEqual(fetched, ['decoder_Q.onnx', 'decoder_P.onnx', 'resizer.onnx']);
});

test('detectTrustmark and embedLollyDurable offload to a dedicated Web Worker when Worker is present and preserve caller buffers', async (t) => {
  const originalWorker = Object.getOwnPropertyDescriptor(globalThis, 'Worker');
  const sentMessages: TrustmarkWorkerRequest[] = [];

  class FakeTrustmarkWorker extends EventTarget {
    onmessage: ((event: MessageEvent<TrustmarkWorkerReply>) => void) | null = null;
    onerror: ((event: Event) => void) | null = null;
    terminate(): void {}
    postMessage(msg: TrustmarkWorkerRequest): void {
      sentMessages.push(msg);
      queueMicrotask(() => {
        const reply: TrustmarkWorkerReply = msg.type === 'detect'
          ? { id: msg.id, detection: { status: 'detected', variant: 'Q', payloadHex: 'deadbeef', schema: 'BCH_5', lolly: null } }
          : { id: msg.id, embedded: new Uint8ClampedArray(msg.rgba.length).fill(200) };
        const evt = new MessageEvent('message', { data: reply });
        this.dispatchEvent(evt);
        this.onmessage?.(evt);
      });
    }
  }

  Object.defineProperty(globalThis, 'Worker', { value: FakeTrustmarkWorker, configurable: true });
  t.after(() => {
    disposeTrustmarkWorker();
    if (originalWorker) Object.defineProperty(globalThis, 'Worker', originalWorker);
    else Reflect.deleteProperty(globalThis, 'Worker');
  });

  const detectPixels = new Uint8ClampedArray(16 * 16 * 4).fill(90);
  const detected = await detectTrustmark(detectPixels, 16, 16, { cacheOnly: true });
  assert.equal(detected.status, 'detected');
  assert.equal(detected.variant, 'Q');
  assert.equal(detectPixels.byteLength, 16 * 16 * 4, 'caller pixel buffer must not be detached');
  assert.equal(sentMessages[0]?.type, 'detect');

  const embedPixels = new Uint8ClampedArray(256 * 256 * 4).fill(110);
  const embedded = await embedLollyDurable(embedPixels, 256, 256, { cacheOnly: true });
  assert.ok(embedded instanceof Uint8ClampedArray);
  assert.equal(embedded[0], 200);
  assert.equal(embedPixels.byteLength, 256 * 256 * 4, 'caller pixel buffer must not be detached on embed');
  assert.equal(sentMessages[1]?.type, 'embed');
});

test('installTrustmarkWorker handles detect requests inside a worker scope', async () => {
  const validBits = buildLollyDurablePayload(0).map((b) => (b ? 1 : 0));
  __setTrustmarkDepsForTest({
    fetchBytes: async () => new ArrayBuffer(16),
    decodeVariant: async () => validBits,
  });

  const replies: TrustmarkWorkerReply[] = [];
  let listener: ((e: MessageEvent<TrustmarkWorkerRequest>) => void) | null = null;
  installTrustmarkWorker({
    postMessage(msg) { replies.push(msg); },
    addEventListener(_type, fn) { listener = fn; },
  });

  assert.ok(listener);
  (listener as (e: MessageEvent<TrustmarkWorkerRequest>) => void)(
    new MessageEvent('message', {
      data: { id: 7, type: 'detect', rgba: new Uint8Array(16 * 16 * 4), width: 16, height: 16, opts: { cacheOnly: true } },
    }),
  );

  for (let i = 0; i < 20 && replies.length === 0; i++) {
    await new Promise((r) => setTimeout(r, 5));
  }
  assert.equal(replies.length, 1);
  assert.equal(replies[0]!.id, 7);
  assert.equal(replies[0]!.detection?.status, 'detected');
});

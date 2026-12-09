// SPDX-License-Identifier: MPL-2.0
import { createStreamingMux, type EncodePick, type EncodeOpts } from './video-encode-core.ts';
import { bppForQuality, codecAdjustedBitrate, videoBitrate, videoFramePlan } from './video-mime.ts';
import type { ExportOpts } from './export-shared.ts';
import { HDR_VF_COLORSPACE, is10bitHdrCodec, pickWebCodecsVideo, pickWebCodecsAudio } from './video-shared.ts';

/** Open both tracks before capture so a recorder-only codec can use buffered replay. */
async function openVideoStream(pick: EncodePick, opts: EncodeOpts,
  audioBed?: (sampleRate: number) => Promise<AudioBuffer | null>) {
  const audio = audioBed ? await pickWebCodecsAudio(pick.container) : null;
  if (audioBed && !audio) return null;
  const bed = audio && audioBed ? await audioBed(audio.sampleRate) : null;
  if (audioBed && !bed) return null;
  const mux = await createStreamingMux(pick, {
    ...opts, audio: audio ? { ...audio, channels: [] } : null,
  });
  let offset = 0;
  return {
    ...mux,
    async frame(src: CanvasImageSource | { data: BufferSource }, index: number) {
      await mux.addFrame(src, index * 1e6 / opts.fps);
      if (!bed) return;
      const end = Math.min(bed.length, Math.ceil((index + 1) * bed.sampleRate / opts.fps));
      if (end <= offset) return;
      await mux.addAudio({
        length: end - offset, numberOfChannels: bed.numberOfChannels,
        getChannelData: channel => bed.getChannelData(channel).subarray(offset, end),
      });
      offset = end;
    },
  };
}

/** Apply the frame buffer budget only when a streaming encoder cannot carry the tracks. */
export async function planVideoCapture(
  opts: ExportOpts, preferred: string, targetW: number, targetH: number, cap: number,
  audioBed: (seconds: number, rate: number) => Promise<AudioBuffer | null>,
  supportsI420P10Frame: () => boolean, softSubs: string | null,
  warn: (message: string) => void, notice: (message: string) => void,
) {
  const durationSec = opts.duration ?? 5, reqFps = opts.fps ?? 24;
  const requested = videoFramePlan(durationSec, reqFps, Infinity);
  const bitrateAt = (rate: number) => videoBitrate(targetW, targetH, rate, bppForQuality(opts.videoQuality ?? 'balanced'));
  const hdrDesired = opts.hdr === true;
  const pickAt = (rate: number) => pickWebCodecsVideo(preferred, targetW, targetH, rate, bitrateAt(rate), opts.videoCodec, hdrDesired);
  let streamingMux = null;
  let pick = null;
  if (requested.frameCount > cap) {
    try {
      pick = await pickAt(requested.fps);
      if (pick) {
        const hdr = hdrDesired && is10bitHdrCodec(pick.codec);
        streamingMux = await openVideoStream(pick, {
          width: targetW, height: targetH, fps: requested.fps, bitrate: codecAdjustedBitrate(bitrateAt(requested.fps), pick.codec),
          bitrateMode: opts.bitrateMode, hardwareAcceleration: opts.hardwareAcceleration,
          ...(hdr ? { colorSpace: HDR_VF_COLORSPACE, frameFormat: supportsI420P10Frame() ? 'I420P10' : 'RGBA' } : {}),
          ...(softSubs ? { subtitlesVtt: softSubs } : {}),
        }, opts.audio?.url ? rate => audioBed(requested.clipSec, rate) : undefined);
      }
    } catch (err) {
      warn(`Video streaming unavailable: ${err instanceof Error ? err.message : err}. Using buffered replay.`);
    }
  }
  const plan = streamingMux ? requested : videoFramePlan(durationSec, reqFps, cap);
  const { fps } = plan;
  const baseBitrate = bitrateAt(fps);
  if (!streamingMux) pick = await pickAt(fps);
  const hdrActive = hdrDesired && !!pick && is10bitHdrCodec(pick.codec);
  const deep10 = hdrActive && supportsI420P10Frame();
  if (fps !== reqFps) {
    warn(`Video frame rate lowered to ${fps}fps from ${reqFps}fps to keep the whole ${durationSec.toFixed(1)}s clip inside the frame buffer.`);
    notice(`Exported at ${fps} fps (lowered from ${reqFps} to fit this length).`);
  }
  if (plan.truncated) {
    const msg = `Video truncated to ${plan.clipSec.toFixed(1)}s of the requested ${durationSec.toFixed(1)}s. The export is the start of the clip and stays in step with its audio.`;
    warn(msg);
    notice(msg);
  }

  return { plan, streamingMux, pick, hdrActive, deep10, baseBitrate };
}

// SPDX-License-Identifier: MPL-2.0
/**
 * Program compositor canvas for casting and streaming the MilkDrop visualiser
 * (or 2D analyser) with a brand logo, track metadata and optional lower third.
 *
 * Pure layout geometry (`compositorOverlayRects`) is separated from DOM canvas
 * capture so every sizing and safe-area decision is unit-tested in Node.
 */

export type LogoCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface CompositorConfig {
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  readonly safeMarginPx?: number;
  readonly logoCorner?: LogoCorner;
  readonly logoMaxWidthFrac?: number;
  readonly logoMaxHeightFrac?: number;
}

export interface CompositorOverlay {
  readonly logo?: CanvasImageSource | null;
  readonly logoNaturalWidth?: number;
  readonly logoNaturalHeight?: number;
  readonly title?: string;
  readonly subtitle?: string;
  readonly attribution?: string;
  readonly lowerVisible?: boolean;
  readonly held?: boolean;
  readonly background?: string;
}

export interface CompositorRects {
  readonly stage: Rect;
  readonly logo: Rect | null;
  readonly lowerThird: Rect;
}

const MAX_STAGE_DIM = 3840;
const MIN_STAGE_DIM = 160;
const MIN_FPS = 1;
const MAX_FPS = 60;

/** Clamp compositor dimensions and frame rate to safe thermal/encoding bounds. */
export function normalizeCompositorConfig(cfg: CompositorConfig): Required<CompositorConfig> {
  const clampDim = (v: number, fallback: number) =>
    Number.isFinite(v) ? Math.max(MIN_STAGE_DIM, Math.min(MAX_STAGE_DIM, Math.round(v))) : fallback;
  const width = clampDim(cfg.width, 1280);
  const height = clampDim(cfg.height, 720);
  const fps = Number.isFinite(cfg.fps) ? Math.max(MIN_FPS, Math.min(MAX_FPS, Math.round(cfg.fps))) : 30;
  const safeMarginPx = Number.isFinite(cfg.safeMarginPx) ? Math.max(0, Math.min(160, Math.round(cfg.safeMarginPx!))) : 32;
  const logoMaxWidthFrac = Number.isFinite(cfg.logoMaxWidthFrac)
    ? Math.max(0.05, Math.min(0.4, cfg.logoMaxWidthFrac!))
    : 0.16;
  const logoMaxHeightFrac = Number.isFinite(cfg.logoMaxHeightFrac)
    ? Math.max(0.04, Math.min(0.3, cfg.logoMaxHeightFrac!))
    : 0.12;
  const logoCorner: LogoCorner = cfg.logoCorner ?? 'top-right';
  return { width, height, fps, safeMarginPx, logoCorner, logoMaxWidthFrac, logoMaxHeightFrac };
}

/** Compute aspect-preserving logo placement and lower-third safe-area bounds. */
export function compositorOverlayRects(
  cfg: CompositorConfig,
  logoNaturalWidth = 0,
  logoNaturalHeight = 0,
): CompositorRects {
  const n = normalizeCompositorConfig(cfg);
  const m = n.safeMarginPx;
  let logo: Rect | null = null;
  if (logoNaturalWidth > 0 && logoNaturalHeight > 0) {
    const maxW = n.width * n.logoMaxWidthFrac;
    const maxH = n.height * n.logoMaxHeightFrac;
    const scale = Math.min(maxW / logoNaturalWidth, maxH / logoNaturalHeight);
    const w = Math.max(1, Math.round(logoNaturalWidth * scale));
    const h = Math.max(1, Math.round(logoNaturalHeight * scale));
    const right = n.logoCorner === 'top-right' || n.logoCorner === 'bottom-right';
    const bottom = n.logoCorner === 'bottom-left' || n.logoCorner === 'bottom-right';
    logo = {
      x: right ? n.width - m - w : m,
      y: bottom ? n.height - m - h : m,
      w,
      h,
    };
  }
  const lowerH = Math.max(64, Math.round(n.height * 0.13));
  const lowerW = Math.max(120, Math.min(n.width - m * 2, Math.round(n.width * 0.62)));
  return {
    stage: { x: 0, y: 0, w: n.width, h: n.height },
    logo,
    lowerThird: { x: m, y: n.height - m - lowerH, w: lowerW, h: lowerH },
  };
}

export interface VizCompositorHandle {
  readonly canvas: HTMLCanvasElement;
  readonly stream: MediaStream;
  updateOverlay(next: CompositorOverlay): void;
  setSource(source: HTMLCanvasElement | null): void;
  /** Attach an optional parallel audio tap without altering the speaker destination. */
  attachAudioNode(node: AudioNode | null, context: AudioContext | null): boolean;
  dispose(): void;
}

/**
 * Create a composited visualiser + logo + lower-third MediaStream suitable for
 * recording, WebRTC/WHIP push, or previewing on an external surface.
 */
export function createVizCompositor(
  initialSource: HTMLCanvasElement | null,
  cfg: CompositorConfig,
  initialOverlay: CompositorOverlay = {},
): VizCompositorHandle {
  const norm = normalizeCompositorConfig(cfg);
  const canvas = document.createElement('canvas');
  canvas.width = norm.width;
  canvas.height = norm.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable for visualiser compositor');
  }

  let source: HTMLCanvasElement | null = initialSource;
  let overlay: CompositorOverlay = { ...initialOverlay };
  let disposed = false;
  let raf = 0;
  let lastDrawMs = 0;
  let audioDest: MediaStreamAudioDestinationNode | null = null;
  let tappedNode: AudioNode | null = null;

  const minFrameMs = 1000 / norm.fps;
  const stream = canvas.captureStream(norm.fps);

  const detachAudio = () => {
    if (tappedNode && audioDest) {
      try { tappedNode.disconnect(audioDest); } catch { /* already disconnected */ }
      for (const track of audioDest.stream.getAudioTracks()) {
        stream.removeTrack(track);
      }
    }
    tappedNode = null;
    audioDest = null;
  };

  const drawFrame = () => {
    if (overlay.held) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, norm.width, norm.height);
      return;
    }
    ctx.fillStyle = overlay.background || '#050811';
    ctx.fillRect(0, 0, norm.width, norm.height);

    if (source && source.width > 0 && source.height > 0) {
      // Cover-fit so MilkDrop fills 16:9 or 9:16 cleanly with no black bars.
      const scale = Math.max(norm.width / source.width, norm.height / source.height);
      const dw = source.width * scale;
      const dh = source.height * scale;
      const dx = (norm.width - dw) / 2;
      const dy = (norm.height - dh) / 2;
      try {
        ctx.drawImage(source, dx, dy, dw, dh);
      } catch {
        /* ignore transient WebGL context loss */
      }
    }

    const rects = compositorOverlayRects(norm, overlay.logoNaturalWidth, overlay.logoNaturalHeight);
    if (overlay.logo && rects.logo) {
      try {
        ctx.drawImage(overlay.logo, rects.logo.x, rects.logo.y, rects.logo.w, rects.logo.h);
      } catch {
        /* ignore detached image */
      }
    }

    if (overlay.lowerVisible && (overlay.title || overlay.subtitle)) {
      const r = rects.lowerThird;
      ctx.save();
      ctx.fillStyle = 'rgba(10, 14, 26, 0.78)';
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 14);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `600 ${Math.round(r.h * 0.34)}px system-ui, -apple-system, sans-serif`;
      ctx.textBaseline = 'top';
      ctx.fillText(overlay.title ?? '', r.x + 20, r.y + Math.round(r.h * 0.18), r.w - 40);
      if (overlay.subtitle) {
        ctx.fillStyle = 'rgba(229, 231, 235, 0.85)';
        ctx.font = `400 ${Math.round(r.h * 0.22)}px system-ui, -apple-system, sans-serif`;
        ctx.fillText(overlay.subtitle, r.x + 20, r.y + Math.round(r.h * 0.58), r.w - 40);
      }
      ctx.restore();
    }

    if (overlay.attribution) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.font = '500 14px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(overlay.attribution, norm.width - norm.safeMarginPx, norm.height - Math.max(12, norm.safeMarginPx / 2));
      ctx.restore();
    }
  };

  const loop = (ts: number) => {
    if (disposed) return;
    if (ts - lastDrawMs >= minFrameMs - 1) {
      lastDrawMs = ts;
      drawFrame();
    }
    raf = requestAnimationFrame(loop);
  };

  drawFrame();
  raf = requestAnimationFrame(loop);

  return {
    canvas,
    stream,
    updateOverlay(next: CompositorOverlay): void {
      overlay = { ...overlay, ...next };
    },
    setSource(next: HTMLCanvasElement | null): void {
      source = next;
    },
    attachAudioNode(node: AudioNode | null, context: AudioContext | null): boolean {
      detachAudio();
      if (!node || !context || typeof context.createMediaStreamDestination !== 'function') return false;
      try {
        const dest = context.createMediaStreamDestination();
        node.connect(dest);
        for (const track of dest.stream.getAudioTracks()) {
          stream.addTrack(track);
        }
        audioDest = dest;
        tappedNode = node;
        return true;
      } catch {
        return false;
      }
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      detachAudio();
      for (const track of stream.getTracks()) track.stop();
    },
  };
}

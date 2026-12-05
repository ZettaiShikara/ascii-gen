import { ArrayBufferTarget as Mp4BufferTarget, Muxer as Mp4Muxer } from 'mp4-muxer';
import { ArrayBufferTarget as WebmBufferTarget, Muxer as WebmMuxer } from 'webm-muxer';
import type { AsciiEngine } from '../engine/AsciiEngine';
import type { RotateAxes } from '../state/types';

export type VideoFormat = 'webm' | 'mp4';

export type VideoQuality = 'balanced' | 'high' | 'ultra' | 'max';

export interface VideoExportOptions {
  format: VideoFormat;
  width: number;
  height: number;
  frames?: number;
  fps?: number;
  axes: RotateAxes;
  direction?: number;
  quality?: VideoQuality;
  onProgress?: (fraction: number) => void;
}

interface CodecPick {
  webcodecs: string;
  muxerCodec: string;
}

async function pickSupportedCodec(
  format: VideoFormat,
  width: number,
  height: number,
  fps: number,
): Promise<CodecPick> {
  if (typeof VideoEncoder === 'undefined') {
    throw new Error('WebCodecs VideoEncoder is not available in this runtime.');
  }

  const candidates: CodecPick[] =
    format === 'webm'
      ? [
          { webcodecs: 'vp09.00.10.08', muxerCodec: 'V_VP9' },
          { webcodecs: 'vp8', muxerCodec: 'V_VP8' },
        ]
      : [
          { webcodecs: 'avc1.42001f', muxerCodec: 'avc' },
          { webcodecs: 'avc1.4d002a', muxerCodec: 'avc' },
          { webcodecs: 'vp09.00.10.08', muxerCodec: 'vp9' },
          { webcodecs: 'av01.0.04M.08', muxerCodec: 'av1' },
        ];

  for (const candidate of candidates) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec: candidate.webcodecs,
        width,
        height,
        bitrate: Math.max(2_000_000, width * height * 4),
        framerate: fps,
      });
      if (support.supported) {
        return candidate;
      }
    } catch {
      // Try next codec candidate
    }
  }

  throw new Error(
    format === 'mp4'
      ? 'MP4 hardware/software encoding is unavailable in this Electron build. Try WebM export instead.'
      : 'No supported WebM video codec found.',
  );
}

/**
 * Renders one seamless 360-degree rotation loop into a WebM or MP4 video buffer using WebCodecs.
 */
export async function exportRotationVideo(
  engine: AsciiEngine,
  options: VideoExportOptions,
): Promise<Uint8Array> {
  const quality = options.quality ?? 'high';
  const qualityCaps: Record<VideoQuality, { maxFrames: number; maxFps: number; bitrateMult: number }> = {
    balanced: { maxFrames: 120, maxFps: 30, bitrateMult: 3.5 },
    high: { maxFrames: 240, maxFps: 60, bitrateMult: 5.5 },
    ultra: { maxFrames: 360, maxFps: 60, bitrateMult: 8.5 },
    max: { maxFrames: 600, maxFps: 60, bitrateMult: 12 },
  };
  const cap = qualityCaps[quality];

  const frames = Math.max(24, Math.min(cap.maxFrames, options.frames ?? 90));
  const fps = Math.max(15, Math.min(cap.maxFps, options.fps ?? 30));
  // Ensure even dimensions for YUV420 encoders
  const w = Math.max(64, Math.round(options.width) & ~1);
  const h = Math.max(64, Math.round(options.height) & ~1);
  const dir = (options.direction ?? 1) >= 0 ? 1 : -1;

  const useX = options.axes.x;
  const useY = options.axes.y || (!options.axes.x && !options.axes.z);
  const useZ = options.axes.z;

  const codecPick = await pickSupportedCodec(options.format, w, h, fps);
  // High bitrates for "tuff" MP4 wallpapers: 8-25 Mbps depending on quality + resolution
  const baseBitrate = w * h * qualityCaps[quality].bitrateMult;
  const bitrate = Math.min(35_000_000, Math.max(6_000_000, Math.round(baseBitrate)));

  const webmTarget = options.format === 'webm' ? new WebmBufferTarget() : null;
  const mp4Target = options.format === 'mp4' ? new Mp4BufferTarget() : null;

  const webmMuxer = webmTarget
    ? new WebmMuxer({
        target: webmTarget,
        video: {
          codec: codecPick.muxerCodec as 'V_VP8' | 'V_VP9',
          width: w,
          height: h,
          frameRate: fps,
        },
        firstTimestampBehavior: 'offset',
      })
    : null;

  const mp4Muxer = mp4Target
    ? new Mp4Muxer({
        target: mp4Target,
        video: {
          codec: codecPick.muxerCodec as 'avc' | 'vp9' | 'av1',
          width: w,
          height: h,
        },
        fastStart: 'in-memory',
      })
    : null;

  let encoderError: Error | null = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => {
      webmMuxer?.addVideoChunk(chunk, meta);
      mp4Muxer?.addVideoChunk(chunk, meta);
    },
    error: (err) => {
      encoderError = err;
    },
  });

  encoder.configure({
    codec: codecPick.webcodecs,
    width: w,
    height: h,
    bitrate,
    framerate: fps,
  });

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    encoder.close();
    throw new Error('Could not create 2D canvas for video export.');
  }

  const originalRot = engine.getSubjectRotation();
  const savedAnimation = engine.getAnimationStateSnapshot();
  const frameDurationUs = Math.round(1_000_000 / fps);

  // Freeze external animation + auto-rotate so we fully control each frame.
  engine.setAnimationPlaying(false);
  engine.setAutoRotateSuppressed(true);

  try {
    for (let i = 0; i < frames; i++) {
      if (encoderError) throw encoderError;

      const phase = i / frames;
      const angle = phase * Math.PI * 2 * dir;
      await engine.seekAnimationPhase(phase);
      engine.setSubjectRotation(
        originalRot.x + (useX ? angle : 0),
        originalRot.y + (useY ? angle : 0),
        originalRot.z + (useZ ? angle : 0),
      );

      const rgba = engine.renderOffscreenRgba(w, h, {
        forceOpaqueBg: true,
        timeSeconds: i / fps,
      });

      ctx.putImageData(new ImageData(new Uint8ClampedArray(rgba), w, h), 0, 0);

      const frame = new VideoFrame(canvas, {
        timestamp: i * frameDurationUs,
        duration: frameDurationUs,
      });
      encoder.encode(frame, { keyFrame: i % 30 === 0 });
      frame.close();

      options.onProgress?.((i + 1) / frames);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    await encoder.flush();
    if (encoderError) throw encoderError;

    if (webmMuxer && webmTarget) {
      webmMuxer.finalize();
      return new Uint8Array(webmTarget.buffer);
    }
    if (mp4Muxer && mp4Target) {
      mp4Muxer.finalize();
      return new Uint8Array(mp4Target.buffer);
    }
    throw new Error('Video muxer was not initialized.');
  } finally {
    engine.restoreAnimationState(savedAnimation);
    engine.setAutoRotateSuppressed(false);
    engine.setSubjectRotation(originalRot.x, originalRot.y, originalRot.z);
    if (encoder.state !== 'closed') {
      encoder.close();
    }
  }
}

import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import type { AsciiEngine } from '../engine/AsciiEngine';
import type { RotateAxes } from '../state/types';

export interface GifExportOptions {
  width: number;
  height: number;
  frames?: number;
  fps?: number;
  axes: RotateAxes;
  direction?: number;
  onProgress?: (fraction: number) => void;
}

/**
 * Exports one seamless 360-degree rotation loop as an animated GIF.
 */
export async function exportRotationGif(
  engine: AsciiEngine,
  options: GifExportOptions,
): Promise<Uint8Array> {
  const frames = Math.max(12, Math.min(180, options.frames ?? 48));
  const fps = Math.max(5, Math.min(30, options.fps ?? 20));
  const delayMs = Math.round(1000 / fps);
  const w = Math.max(64, Math.round(options.width));
  const h = Math.max(64, Math.round(options.height));
  const dir = (options.direction ?? 1) >= 0 ? 1 : -1;

  const useX = options.axes.x;
  const useY = options.axes.y || (!options.axes.x && !options.axes.z);
  const useZ = options.axes.z;

  const originalRot = engine.getSubjectRotation();
  const savedAnimation = engine.getAnimationStateSnapshot();
  const gif = GIFEncoder();

  // Freeze external animation + auto-rotate so we fully control each frame.
  engine.setAnimationPlaying(false);
  engine.setAutoRotateSuppressed(true);

  try {
    for (let i = 0; i < frames; i++) {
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

      const palette = quantize(rgba, 256);
      const indexed = applyPalette(rgba, palette);
      gif.writeFrame(indexed, w, h, {
        palette,
        delay: delayMs,
        repeat: 0,
      });

      options.onProgress?.((i + 1) / frames);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    gif.finish();
    return gif.bytes();
  } finally {
    engine.restoreAnimationState(savedAnimation);
    engine.setAutoRotateSuppressed(false);
    engine.setSubjectRotation(originalRot.x, originalRot.y, originalRot.z);
  }
}

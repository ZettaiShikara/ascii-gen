import type { DitherMode } from '../state/types';

export interface AsciiMapOptions {
  invert?: boolean;
  contrast?: number;
  brightness?: number;
  gamma?: number;
  dithering?: DitherMode;
  ditherStrength?: number;
}

function bayer2(x: number, y: number): number {
  const fx = ((Math.floor(x) % 2) + 2) % 2;
  const fy = ((Math.floor(y) % 2) + 2) % 2;
  const val = fx * 0.5 + fy * fy * 0.75;
  return val - Math.floor(val);
}

/**
 * Returns the normalized ordered Bayer threshold in [0, 1) for 4x4 or 8x8 dithering.
 */
export function getBayerThreshold(x: number, y: number, size: 4 | 8): number {
  const b0 = bayer2(x, y);
  const b1 = bayer2(Math.floor(x / 2), Math.floor(y / 2)) * 0.25;
  if (size === 4) {
    return b0 + b1;
  }
  const b2 = bayer2(Math.floor(x / 4), Math.floor(y / 4)) * 0.0625;
  return b0 + b1 + b2;
}

/**
 * Adjusts normalized luminance [0..1] using brightness, contrast, gamma, and invert.
 */
export function adjustLuminance(value: number, options: AsciiMapOptions = {}): number {
  const {
    invert = false,
    contrast = 1.0,
    brightness = 0.0,
    gamma = 1.0,
  } = options;

  let l = Math.min(1, Math.max(0, value));
  if (gamma !== 1.0 && gamma > 0) {
    l = Math.pow(l, 1.0 / gamma);
  }
  l = (l - 0.5) * contrast + 0.5 + brightness;
  l = Math.min(1, Math.max(0, l));
  if (invert) {
    l = 1.0 - l;
  }
  return l;
}

/**
 * Maps a normalized luminance value [0..1] to a character from the ramp.
 */
export function luminanceToChar(
  luminance: number,
  ramp: string,
  options: AsciiMapOptions = {},
): string {
  const chars = Array.from(ramp);
  if (chars.length === 0) return ' ';
  const adjusted = adjustLuminance(luminance, options);
  const idx = Math.min(
    chars.length - 1,
    Math.max(0, Math.round(adjusted * (chars.length - 1))),
  );
  return chars[idx] ?? ' ';
}

/**
 * Converts an RGBA pixel buffer (bottom-up or top-down) into multiline ASCII text.
 * Used as the CPU fallback for plain-text and clipboard exports.
 */
export function rgbaBufferToAsciiText(
  pixels: Uint8Array,
  width: number,
  height: number,
  ramp: string,
  options: AsciiMapOptions & { flipY?: boolean } = {},
): string {
  const { flipY = false, dithering = 'none', ditherStrength = 1, ...mapOptions } = options;
  const lines: string[] = [];
  // Split into Unicode code points so astral glyphs aren't split across UTF-16 halves.
  const chars = Array.from(ramp.length > 0 ? ramp : ' ');
  const rampLen = Math.max(1, chars.length);
  const spread = 1 / Math.max(1, rampLen - 1);
  const strength = Math.min(1, Math.max(0, ditherStrength));

  for (let y = 0; y < height; y++) {
    const srcY = flipY ? height - 1 - y : y;
    let line = '';
    for (let x = 0; x < width; x++) {
      const offset = (srcY * width + x) * 4;
      const r = pixels[offset] / 255;
      const g = pixels[offset + 1] / 255;
      const b = pixels[offset + 2] / 255;
      const a = pixels[offset + 3] / 255;
      const rawLuma = (0.2126 * r + 0.7152 * g + 0.0722 * b) * a;
      let adjusted = adjustLuminance(rawLuma, mapOptions);

      if (dithering !== 'none') {
        let threshold = 0.5;
        if (dithering === 'bayer4') {
          threshold = getBayerThreshold(x, y, 4) + 0.03125;
        } else if (dithering === 'bayer8') {
          threshold = getBayerThreshold(x, y, 8) + 0.0078125;
        } else {
          const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
          threshold = h - Math.floor(h);
        }
        adjusted = Math.min(1, Math.max(0, adjusted + (threshold - 0.5) * spread * strength));
      }

      const idx = Math.min(
        rampLen - 1,
        Math.max(0, Math.round(adjusted * (rampLen - 1))),
      );
      line += chars[idx] ?? ' ';
    }
    lines.push(line);
  }

  return lines.join('\n');
}

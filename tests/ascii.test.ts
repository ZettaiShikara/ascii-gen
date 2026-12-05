import { describe, expect, it } from 'vitest';
import { resolveCharset } from '../src/renderer/ascii/charsets';
import {
  adjustLuminance,
  getBayerThreshold,
  luminanceToChar,
  rgbaBufferToAsciiText,
} from '../src/renderer/ascii/cpuMapper';

describe('ASCII charsets and CPU mapping', () => {
  it('resolves built-in and custom charsets safely', () => {
    expect(resolveCharset('standard', '')).toBe(' .:-=+*#%@');
    expect(resolveCharset('binary', '')).toBe(' 01');
    expect(resolveCharset('custom', 'abc')).toBe('abc');
    expect(resolveCharset('custom', '')).toBe(' .');
    // unknown id falls back to standard; astral single glyph gets a leading space, not a broken surrogate
    expect(resolveCharset('nope' as never, '')).toBe(' .:-=+*#%@');
    expect(resolveCharset('custom', '🙂')).toBe(' 🙂');
  });

  it('maps normalized luminance to expected ramp characters', () => {
    const ramp = ' .:-=+*#%@';
    expect(luminanceToChar(0, ramp)).toBe(' ');
    expect(luminanceToChar(1, ramp)).toBe('@');
    expect(luminanceToChar(0, ramp, { invert: true })).toBe('@');
    expect(luminanceToChar(1, ramp, { invert: true })).toBe(' ');
  });

  it('clamps brightness, contrast, and gamma adjustments', () => {
    expect(adjustLuminance(0.5, { brightness: 1.0 })).toBe(1);
    expect(adjustLuminance(0.5, { brightness: -1.0 })).toBe(0);
    expect(adjustLuminance(0.25, { gamma: 2.0 })).toBeCloseTo(0.5, 4);
  });

  it('converts a 2x2 RGBA buffer to multiline ASCII text', () => {
    const pixels = new Uint8Array([
      0, 0, 0, 255,       255, 255, 255, 255,
      128, 128, 128, 255, 0, 0, 0, 0,
    ]);
    const text = rgbaBufferToAsciiText(pixels, 2, 2, ' .#');
    expect(text).toBe(' #\n. ');
  });

  it('computes exact Bayer 4x4 and 8x8 ordered dithering thresholds', () => {
    const row0 = [0, 1, 2, 3].map((x) => Math.round(getBayerThreshold(x, 0, 4) * 16));
    expect(row0).toEqual([0, 8, 2, 10]);

    const row0_8 = [0, 1, 2, 3, 4, 5, 6, 7].map((x) =>
      Math.round(getBayerThreshold(x, 0, 8) * 64),
    );
    expect(row0_8).toEqual([0, 32, 8, 40, 2, 34, 10, 42]);
  });
});

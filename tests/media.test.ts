import { describe, expect, it } from 'vitest';
import {
  decodeNetpbm,
  decodeTga,
  guessImageMimeType,
  isSupportedMediaFile,
  isVideoMediaFile,
} from '../src/renderer/shapes/mediaDecoders';

describe('Extended image, GIF, and video media decoders', () => {
  it('recognizes expanded image, animated GIF/WebP/APNG, vector, and video formats', () => {
    expect(isSupportedMediaFile({ name: 'nyan.gif', type: 'image/gif' })).toBe(true);
    expect(isSupportedMediaFile({ name: 'sticker.webp', type: 'image/webp' })).toBe(true);
    expect(isSupportedMediaFile({ name: 'logo.svg', type: '' })).toBe(true);
    expect(isSupportedMediaFile({ name: 'sprite.tga', type: '' })).toBe(true);
    expect(isSupportedMediaFile({ name: 'frame.ppm', type: '' })).toBe(true);
    expect(isSupportedMediaFile({ name: 'clip.mov', type: '' })).toBe(true);
    expect(isSupportedMediaFile({ name: 'movie.mkv', type: '' })).toBe(true);
    expect(isSupportedMediaFile({ name: 'notes.txt', type: 'text/plain' })).toBe(false);

    expect(isVideoMediaFile({ name: 'clip.avi', type: '' })).toBe(true);
    expect(isVideoMediaFile({ name: 'loop.gif', type: 'image/gif' })).toBe(false);
    expect(guessImageMimeType({ name: 'anim.apng', type: '' })).toBe('image/apng');
  });

  it('decodes 24-bit Truevision TGA pixel buffers', () => {
    // 2x1 uncompressed 24-bit top-origin TGA (BGR: red=[0,0,255], blue=[255,0,0])
    const buf = new Uint8Array(18 + 6);
    buf[2] = 2; // uncompressed true-color
    buf[12] = 2; // width = 2
    buf[14] = 1; // height = 1
    buf[16] = 24; // 24bpp
    buf[17] = 0x20; // top-left origin
    buf.set([0, 0, 255, 255, 0, 0], 18);

    const decoded = decodeTga(buf.buffer);
    expect(decoded.width).toBe(2);
    expect(decoded.height).toBe(1);
    expect(Array.from(decoded.rgba)).toEqual([255, 0, 0, 255, 0, 0, 255, 255]);
  });

  it('decodes P3 ASCII and P6 binary PPM images', () => {
    const asciiP3 = new TextEncoder().encode('P3\n# comment\n2 1\n255\n255 128 0  0 255 64\n');
    const p3 = decodeNetpbm(asciiP3.buffer);
    expect(p3.width).toBe(2);
    expect(p3.height).toBe(1);
    expect(Array.from(p3.rgba)).toEqual([255, 128, 0, 255, 0, 255, 64, 255]);

    const header = new TextEncoder().encode('P6\n1 1\n255\n');
    const p6Buf = new Uint8Array(header.length + 3);
    p6Buf.set(header, 0);
    p6Buf.set([10, 20, 30], header.length);
    const p6 = decodeNetpbm(p6Buf.buffer);
    expect(Array.from(p6.rgba)).toEqual([10, 20, 30, 255]);

    // P4 binary bitmap: 2x1 pixels -> first bit 1 (black=0), second bit 0 (white=255) -> 0b10000000 = 0x80
    const p4Header = new TextEncoder().encode('P4\n2 1\n');
    const p4Buf = new Uint8Array(p4Header.length + 1);
    p4Buf.set(p4Header, 0);
    p4Buf[p4Header.length] = 0x80;
    const p4 = decodeNetpbm(p4Buf.buffer);
    expect(Array.from(p4.rgba)).toEqual([0, 0, 0, 255, 255, 255, 255, 255]);
  });
});

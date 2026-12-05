export const IMAGE_EXT_REGEX = /\.(png|jpe?g|jfif|webp|gif|apng|avif|svg|bmp|ico|cur|tga|ppm|pgm|pbm)$/i;
export const VIDEO_EXT_REGEX = /\.(mp4|m4v|webm|mov|mkv|avi|ogv|ogg|3gp|ts)$/i;
export const ANIMATABLE_IMAGE_EXT_REGEX = /\.(gif|webp|apng|png|avif)$/i;

export function isVideoMediaFile(file: Pick<File, 'name' | 'type'>): boolean {
  return file.type.startsWith('video/') || VIDEO_EXT_REGEX.test(file.name);
}

export function isSupportedMediaFile(file: Pick<File, 'name' | 'type'>): boolean {
  return (
    file.type.startsWith('image/') ||
    file.type.startsWith('video/') ||
    IMAGE_EXT_REGEX.test(file.name) ||
    VIDEO_EXT_REGEX.test(file.name)
  );
}

export function guessImageMimeType(file: Pick<File, 'name' | 'type'>): string {
  if (file.type && file.type.startsWith('image/')) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.apng')) return 'image/apng';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.avif')) return 'image/avif';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.bmp')) return 'image/bmp';
  if (lower.endsWith('.ico') || lower.endsWith('.cur')) return 'image/x-icon';
  return 'image/jpeg';
}

export interface DecodedRasterImage {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

/**
 * Decodes uncompressed or RLE-compressed Truevision TGA (24-bit BGR or 32-bit BGRA).
 */
export function decodeTga(buffer: ArrayBuffer): DecodedRasterImage {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 18) throw new Error('Invalid TGA file: header too short.');

  const idLength = bytes[0];
  const colorMapType = bytes[1];
  const imageType = bytes[2];
  const width = bytes[12] | (bytes[13] << 8);
  const height = bytes[14] | (bytes[15] << 8);
  const bpp = bytes[16];
  const descriptor = bytes[17];

  if (colorMapType !== 0 || (imageType !== 2 && imageType !== 10)) {
    throw new Error('Only true-color 24/32-bit TGA images are supported.');
  }
  if (bpp !== 24 && bpp !== 32) {
    throw new Error(`Unsupported TGA bit depth (${bpp}bpp).`);
  }
  if (width <= 0 || height <= 0 || width > 8192 || height > 8192) {
    throw new Error('Invalid TGA dimensions.');
  }

  const pixelBytes = bpp / 8;
  const topOrigin = (descriptor & 0x20) !== 0;
  const totalPixels = width * height;
  const rgba = new Uint8ClampedArray(totalPixels * 4);
  let src = 18 + idLength;

  const writePixel = (pixIndex: number, b: number, g: number, r: number, a: number) => {
    const x = pixIndex % width;
    const row = Math.floor(pixIndex / width);
    const y = topOrigin ? row : height - 1 - row;
    const dst = (y * width + x) * 4;
    rgba[dst] = r;
    rgba[dst + 1] = g;
    rgba[dst + 2] = b;
    rgba[dst + 3] = a;
  };

  if (imageType === 2) {
    for (let i = 0; i < totalPixels; i++) {
      if (src + pixelBytes > bytes.length) break;
      const b = bytes[src];
      const g = bytes[src + 1];
      const r = bytes[src + 2];
      const a = pixelBytes === 4 ? bytes[src + 3] : 255;
      writePixel(i, b, g, r, a);
      src += pixelBytes;
    }
  } else {
    let i = 0;
    while (i < totalPixels && src < bytes.length) {
      const header = bytes[src++];
      const count = (header & 0x7f) + 1;
      if ((header & 0x80) !== 0) {
        if (src + pixelBytes > bytes.length) break;
        const b = bytes[src];
        const g = bytes[src + 1];
        const r = bytes[src + 2];
        const a = pixelBytes === 4 ? bytes[src + 3] : 255;
        src += pixelBytes;
        for (let k = 0; k < count && i < totalPixels; k++, i++) {
          writePixel(i, b, g, r, a);
        }
      } else {
        for (let k = 0; k < count && i < totalPixels; k++, i++) {
          if (src + pixelBytes > bytes.length) break;
          const b = bytes[src];
          const g = bytes[src + 1];
          const r = bytes[src + 2];
          const a = pixelBytes === 4 ? bytes[src + 3] : 255;
          writePixel(i, b, g, r, a);
          src += pixelBytes;
        }
      }
    }
  }

  return { width, height, rgba };
}

/**
 * Decodes ASCII (P1/P2/P3) or Binary (P5/P6) Netpbm PPM/PGM/PBM images.
 */
export function decodeNetpbm(buffer: ArrayBuffer): DecodedRasterImage {
  const bytes = new Uint8Array(buffer);
  let pos = 0;

  const skipWsAndComments = () => {
    while (pos < bytes.length) {
      const c = bytes[pos];
      if (c === 35) {
        while (pos < bytes.length && bytes[pos] !== 10 && bytes[pos] !== 13) pos++;
      } else if (c === 32 || c === 9 || c === 10 || c === 13) {
        pos++;
      } else {
        break;
      }
    }
  };

  const nextToken = (): string => {
    skipWsAndComments();
    const start = pos;
    while (pos < bytes.length) {
      const c = bytes[pos];
      if (c === 32 || c === 9 || c === 10 || c === 13 || c === 35) break;
      pos++;
    }
    return new TextDecoder().decode(bytes.subarray(start, pos));
  };

  const magic = nextToken();
  const width = Number(nextToken());
  const height = Number(nextToken());
  if (!width || !height || width > 8192 || height > 8192) {
    throw new Error('Invalid PPM/PGM/PBM image dimensions.');
  }
  const maxVal = magic === 'P1' || magic === 'P4' ? 1 : Number(nextToken()) || 255;
  const scale = 255 / maxVal;
  const totalPixels = width * height;
  const rgba = new Uint8ClampedArray(totalPixels * 4);

  if (magic === 'P4') {
    if (pos < bytes.length && (bytes[pos] === 32 || bytes[pos] === 10 || bytes[pos] === 13 || bytes[pos] === 9)) {
      pos++;
    }
    const rowBytes = Math.ceil(width / 8);
    for (let y = 0; y < height; y++) {
      const rowOffset = pos + y * rowBytes;
      for (let x = 0; x < width; x++) {
        const byteIdx = rowOffset + (x >> 3);
        const bit = byteIdx < bytes.length ? (bytes[byteIdx] >> (7 - (x & 7))) & 1 : 0;
        const v = bit ? 0 : 255;
        const dst = (y * width + x) * 4;
        rgba[dst] = v;
        rgba[dst + 1] = v;
        rgba[dst + 2] = v;
        rgba[dst + 3] = 255;
      }
    }
    return { width, height, rgba };
  }

  if (magic === 'P6' || magic === 'P5') {
    if (pos < bytes.length && (bytes[pos] === 32 || bytes[pos] === 10 || bytes[pos] === 13 || bytes[pos] === 9)) {
      pos++;
    }
    const isRgb = magic === 'P6';
    for (let i = 0; i < totalPixels; i++) {
      const dst = i * 4;
      if (isRgb) {
        if (pos + 2 >= bytes.length) break;
        rgba[dst] = Math.round(bytes[pos++] * scale);
        rgba[dst + 1] = Math.round(bytes[pos++] * scale);
        rgba[dst + 2] = Math.round(bytes[pos++] * scale);
      } else {
        if (pos >= bytes.length) break;
        const v = Math.round(bytes[pos++] * scale);
        rgba[dst] = v;
        rgba[dst + 1] = v;
        rgba[dst + 2] = v;
      }
      rgba[dst + 3] = 255;
    }
    return { width, height, rgba };
  }

  if (magic === 'P1' || magic === 'P2' || magic === 'P3') {
    for (let i = 0; i < totalPixels; i++) {
      const dst = i * 4;
      if (magic === 'P3') {
        rgba[dst] = Math.round(Number(nextToken()) * scale);
        rgba[dst + 1] = Math.round(Number(nextToken()) * scale);
        rgba[dst + 2] = Math.round(Number(nextToken()) * scale);
      } else {
        const rawVal = Number(nextToken());
        const v = magic === 'P1' ? (rawVal ? 0 : 255) : Math.round(rawVal * scale);
        rgba[dst] = v;
        rgba[dst + 1] = v;
        rgba[dst + 2] = v;
      }
      rgba[dst + 3] = 255;
    }
    return { width, height, rgba };
  }

  throw new Error(`Unsupported Netpbm format "${magic}".`);
}

import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as zlib from 'node:zlib';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter None
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// 11x11 glyph bitmaps for "@#" style emblem
const GLYPH_AT = [
  '00111111000',
  '01100001100',
  '11001100110',
  '11011110110',
  '11010010110',
  '11010010110',
  '11011111100',
  '11001110000',
  '01100000110',
  '00111111000',
  '00000000000',
];

const GLYPH_HASH = [
  '00100010000',
  '00100010000',
  '11111111100',
  '00100010000',
  '00100010000',
  '11111111100',
  '00100010000',
  '00100010000',
  '00000000000',
  '00000000000',
  '00000000000',
];

function sampleGlyph(bitmap, gx, gy) {
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  if (ix < 0 || iy < 0 || iy >= bitmap.length || ix >= bitmap[0].length) return false;
  return bitmap[iy][ix] === '1';
}

function renderIconPng(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const margin = size * 0.06;
  const radius = size * 0.18;
  const borderW = Math.max(1.5, size * 0.035);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const cx = Math.abs(x + 0.5 - size * 0.5);
      const cy = Math.abs(y + 0.5 - size * 0.5);
      const half = size * 0.5 - margin - radius;
      const qx = Math.max(cx - half, 0);
      const qy = Math.max(cy - half, 0);
      const dist = Math.hypot(qx, qy) - radius;

      if (dist > 0.7) {
        rgba[idx + 3] = 0;
        continue;
      }

      const aa = Math.min(1, Math.max(0, 0.7 - dist));
      const t = (x + y) / (2 * size);
      let r = 11;
      let g = 16;
      let b = 22;

      // Subtle dark inner radial glow
      const centerDist = Math.hypot(x / size - 0.5, y / size - 0.5);
      const glow = Math.max(0, 1 - centerDist * 2.1);
      r += Math.round(glow * 12);
      g += Math.round(glow * 40);
      b += Math.round(glow * 30);

      // Border accent gradient (#39ff9e -> #3ee8ff)
      if (dist > -borderW) {
        r = Math.round(57 + t * (62 - 57));
        g = Math.round(255 + t * (232 - 255));
        b = Math.round(158 + t * (255 - 158));
      }

      // Draw "@#" glyphs in the center
      const nx = x / size;
      const ny = y / size;
      const inAt = sampleGlyph(GLYPH_AT, ((nx - 0.18) / 0.30) * 11, ((ny - 0.28) / 0.44) * 11);
      const inHash = sampleGlyph(GLYPH_HASH, ((nx - 0.53) / 0.30) * 11, ((ny - 0.32) / 0.44) * 11);

      if (inAt || inHash) {
        r = inAt ? 57 : 62;
        g = inAt ? 255 : 232;
        b = inAt ? 158 : 255;
      } else if (y % Math.max(2, Math.round(size / 24)) === 0 && dist < -borderW) {
        // Subtle CRT scanline sheen inside the badge
        r = Math.max(0, r - 3);
        g = Math.max(0, g - 5);
        b = Math.max(0, b - 4);
      }

      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = Math.round(aa * 255);
    }
  }

  return encodePng(size, size, rgba);
}

async function main() {
  const sizes = [16, 32, 48, 64, 128, 256];
  const pngs = sizes.map((s) => ({ size: s, data: renderIconPng(s) }));

  const headerSize = 6 + pngs.length * 16;
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(pngs.length, 4);

  let offset = headerSize;
  const buffers = [header];

  pngs.forEach((entry, i) => {
    const pos = 6 + i * 16;
    const dim = entry.size >= 256 ? 0 : entry.size;
    header[pos] = dim;
    header[pos + 1] = dim;
    header[pos + 2] = 0; // color palette
    header[pos + 3] = 0; // reserved
    header.writeUInt16LE(1, pos + 4); // planes
    header.writeUInt16LE(32, pos + 6); // bpp
    header.writeUInt32LE(entry.data.length, pos + 8);
    header.writeUInt32LE(offset, pos + 12);
    offset += entry.data.length;
    buffers.push(entry.data);
  });

  const outPath = path.join(rootDir, 'build', 'icon.ico');
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, Buffer.concat(buffers));
  console.log(`Generated ${outPath} (${offset} bytes, sizes: ${sizes.join(', ')})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

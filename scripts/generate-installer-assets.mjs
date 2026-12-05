// Generate simple 24-bit BMP installer assets (dark + accent sidebars/header).
import * as fs from 'node:fs';

function bmp(width, height, draw) {
  const rowSize = Math.floor((24 * width + 31) / 32) * 4;
  const pixels = Buffer.alloc(rowSize * height, 0);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [r, g, b] = draw(x, y, width, height);
      const dstY = height - 1 - y; // BMP is bottom-up; 24-bit BGR
      const off = dstY * rowSize + x * 3;
      pixels[off] = b & 255;
      pixels[off + 1] = g & 255;
      pixels[off + 2] = r & 255;
    }
  }
  const fileHeader = Buffer.alloc(14);
  const dib = Buffer.alloc(40);
  const fileSize = 14 + 40 + pixels.length;
  fileHeader.write('BM', 0);
  fileHeader.writeUInt32LE(fileSize, 2);
  fileHeader.writeUInt32LE(14 + 40, 10);
  dib.writeUInt32LE(40, 0);
  dib.writeInt32LE(width, 4);
  dib.writeInt32LE(height, 8);
  dib.writeUInt16LE(1, 12);
  dib.writeUInt16LE(24, 14);
  dib.writeUInt32LE(0, 16);
  dib.writeUInt32LE(pixels.length, 20);
  dib.writeInt32LE(2835, 24);
  dib.writeInt32LE(2835, 28);
  return Buffer.concat([fileHeader, dib, pixels]);
}

const ACCENT = [57, 255, 158]; // #39ff9e
const BG = [9, 12, 16]; // #090c10
const PANEL = [16, 21, 28]; // #10151c

function paint(x, y, _w, h) {
  if (y < 4) return ACCENT; // top accent bar
  const t = h > 0 ? y / h : 0;
  const r = Math.round(BG[0] + (PANEL[0] - BG[0]) * t);
  const g = Math.round(BG[1] + (PANEL[1] - BG[1]) * t);
  const b = Math.round(BG[2] + (PANEL[2] - BG[2]) * t);
  if (x < 3) return ACCENT; // left accent stripe
  return [r, g, b];
}

fs.mkdirSync('build', { recursive: true });
fs.writeFileSync('build/installerSidebar.bmp', bmp(164, 314, paint));
fs.writeFileSync('build/uninstallerSidebar.bmp', bmp(164, 314, paint));
fs.writeFileSync('build/installerHeader.bmp', bmp(150, 57, paint));
console.log('generated installer BMP assets');

// Generate 24-bit BMP installer artwork in ASCII Gen's neon studio palette.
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

const COLORS = {
  background: [5, 9, 17],
  panel: [13, 23, 35],
  green: [57, 255, 158],
  mint: [172, 255, 216],
  cyan: [62, 232, 255],
  muted: [67, 102, 119],
  faint: [25, 45, 54],
};

const FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  I: ['111', '010', '010', '010', '010', '010', '111'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
};

function mix(a, b, t) {
  return a.map((channel, index) => Math.round(channel + (b[index] - channel) * t));
}

function drawText(canvas, text, x, y, scale, color) {
  let cursor = x;
  for (const char of text) {
    const glyph = FONT[char];
    if (!glyph) {
      cursor += 4 * scale;
      continue;
    }
    const width = Math.max(...glyph.map((row) => row.length));
    for (let row = 0; row < glyph.length; row++) {
      for (let col = 0; col < glyph[row].length; col++) {
        if (glyph[row][col] !== '1') continue;
        for (let sy = 0; sy < scale; sy++) {
          for (let sx = 0; sx < scale; sx++) {
            canvas.set(cursor + col * scale + sx, y + row * scale + sy, color);
          }
        }
      }
    }
    cursor += (width + 1) * scale;
  }
  return cursor - x;
}

function createCanvas(width, height) {
  const pixels = Array.from({ length: height }, () => Array(width));
  return {
    width,
    height,
    set(x, y, color) {
      if (x >= 0 && x < width && y >= 0 && y < height) pixels[y][x] = color;
    },
    get(x, y) {
      return pixels[y][x];
    },
  };
}

function fillBackground(canvas) {
  const { width, height } = canvas;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const vertical = y / Math.max(1, height - 1);
      let color = mix(COLORS.background, COLORS.panel, vertical * 0.8);
      const glowX = x / width - 0.73;
      const glowY = y / height - 0.22;
      const glow = Math.max(0, 1 - Math.sqrt(glowX * glowX * 1.8 + glowY * glowY) * 2.5);
      if (glow > 0) color = mix(color, [12, 70, 61], glow * 0.62);
      if (y < 2) color = mix(COLORS.green, COLORS.cyan, x / Math.max(1, width - 1));
      else if (x < 2) color = mix(COLORS.green, COLORS.cyan, y / Math.max(1, height - 1));
      else if (x % 16 === 0 || y % 16 === 0) color = mix(color, COLORS.faint, 0.42);
      else if ((x * 17 + y * 31) % 97 === 0) color = mix(color, COLORS.muted, 0.3);
      canvas.set(x, y, color);
    }
  }
}

function drawPanel(canvas, x, y, width, height) {
  for (let py = y; py < y + height; py++) {
    for (let px = x; px < x + width; px++) {
      const edge = px === x || px === x + width - 1 || py === y || py === y + height - 1;
      canvas.set(px, py, edge ? COLORS.muted : COLORS.background);
    }
  }
}

function drawSidebar() {
  const canvas = createCanvas(164, 314);
  fillBackground(canvas);

  drawText(canvas, 'ASCII', 53, 14, 2, COLORS.muted);
  drawPanel(canvas, 29, 48, 106, 92);
  const markWidth = 12 * 4;
  drawText(canvas, 'A/', Math.round((canvas.width - markWidth) / 2), 68, 4, COLORS.green);
  const asciiWidth = 30 * 2;
  drawText(canvas, 'ASCII', Math.round((canvas.width - asciiWidth) / 2), 166, 2, COLORS.mint);
  drawText(canvas, 'GEN', 61, 190, 2, COLORS.cyan);

  for (let x = 30; x < 134; x++) {
    const t = (x - 30) / 104;
    canvas.set(x, 224, mix(COLORS.green, COLORS.cyan, t));
  }

  for (let row = 0; row < 5; row++) {
    const y = 239 + row * 9;
    const barWidth = [32, 54, 43, 69, 49][row];
    for (let x = 34; x < 34 + barWidth; x++) {
      const color = (x + row) % 5 === 0 ? COLORS.cyan : COLORS.muted;
      for (let py = y; py < y + 3; py++) canvas.set(x, py, color);
    }
    for (let x = 34 + barWidth + 4; x < 134; x += 8) {
      canvas.set(x, y + 1, COLORS.faint);
    }
  }

  return bmp(canvas.width, canvas.height, (x, y) => canvas.get(x, y) ?? COLORS.background);
}

function drawHeader() {
  const canvas = createCanvas(150, 57);
  fillBackground(canvas);
  drawPanel(canvas, 8, 8, 40, 40);
  drawText(canvas, 'A/', 13, 18, 3, COLORS.green);
  drawText(canvas, 'ASCII', 59, 12, 2, COLORS.mint);
  drawText(canvas, 'GEN', 60, 33, 1, COLORS.cyan);
  return bmp(canvas.width, canvas.height, (x, y) => canvas.get(x, y) ?? COLORS.background);
}

fs.mkdirSync('build', { recursive: true });
const sidebar = drawSidebar();
fs.writeFileSync('build/installerSidebar.bmp', sidebar);
fs.writeFileSync('build/uninstallerSidebar.bmp', sidebar);
fs.writeFileSync('build/installerHeader.bmp', drawHeader());
console.log('generated installer BMP assets');

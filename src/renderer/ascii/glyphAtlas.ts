import * as THREE from 'three';
import { EDGE_CHARS } from './charsets';

export interface GlyphAtlasData {
  texture: THREE.CanvasTexture;
  atlasCols: number;
  atlasRows: number;
  rampCount: number;
  edgeOffset: number;
  charAspect: number;
  cellWidth: number;
  cellHeight: number;
}

const ATLAS_COLS = 16;
const FONT_SIZE_PX = 48;
const FONT_FAMILY = '"JetBrains Mono", monospace';

/**
 * Builds a GPU texture atlas containing all glyphs in the active ramp
 * plus edge-detection characters.
 */
export function createGlyphAtlas(ramp: string, crisp = false): GlyphAtlasData {
  const chars = Array.from(ramp.length > 0 ? ramp : ' .');
  const allGlyphs = [...chars, ...EDGE_CHARS];

  const measureCanvas = document.createElement('canvas');
  const measureCtx = measureCanvas.getContext('2d');
  if (!measureCtx) {
    throw new Error('Could not create 2D canvas context for glyph atlas.');
  }

  measureCtx.font = `500 ${FONT_SIZE_PX}px ${FONT_FAMILY}`;
  const metrics = measureCtx.measureText('M');
  const measuredWidth = Math.ceil(metrics.width);
  const cellWidth = Math.max(24, measuredWidth + 4);
  const cellHeight = Math.max(40, Math.round(FONT_SIZE_PX * 1.25));
  const charAspect = cellWidth / cellHeight;

  const atlasCols = ATLAS_COLS;
  const atlasRows = Math.max(1, Math.ceil(allGlyphs.length / atlasCols));

  const canvas = document.createElement('canvas');
  canvas.width = atlasCols * cellWidth;
  canvas.height = atlasRows * cellHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D context for glyph atlas texture.');
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = `500 ${FONT_SIZE_PX}px ${FONT_FAMILY}`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  allGlyphs.forEach((glyph, index) => {
    const col = index % atlasCols;
    const row = Math.floor(index / atlasCols);
    const centerX = col * cellWidth + cellWidth * 0.5;
    const centerY = row * cellHeight + cellHeight * 0.52;
    if (glyph !== ' ') {
      ctx.fillText(glyph, centerX, centerY);
    }
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.minFilter = crisp ? THREE.NearestFilter : THREE.LinearFilter;
  texture.magFilter = crisp ? THREE.NearestFilter : THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;

  return {
    texture,
    atlasCols,
    atlasRows,
    rampCount: chars.length,
    edgeOffset: chars.length,
    charAspect,
    cellWidth,
    cellHeight,
  };
}

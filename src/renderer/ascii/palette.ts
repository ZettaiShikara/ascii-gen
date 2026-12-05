import type { DitherMode, PaletteId } from '../state/types';

export const DITHER_INDEX: Record<DitherMode, number> = {
  none: 0,
  bayer4: 1,
  bayer8: 2,
  noise: 3,
};

export interface ResolvedPalette {
  mode: number;
  colorA: string;
  colorB: string;
}

export function resolvePaletteColors(
  palette: PaletteId,
  customA: string,
  customB: string,
): ResolvedPalette {
  switch (palette) {
    case 'matrix':
      return { mode: 0, colorA: '#39ff9e', colorB: '#39ff9e' };
    case 'cyan':
      return { mode: 0, colorA: '#3ee8ff', colorB: '#3ee8ff' };
    case 'amber':
      return { mode: 0, colorA: '#ffb020', colorB: '#ffb020' };
    case 'mono':
      return { mode: 0, colorA: '#f4f7fb', colorB: '#f4f7fb' };
    case 'cyberpunk':
      return { mode: 1, colorA: '#ff2a85', colorB: '#3ee8ff' };
    case 'custom':
      return { mode: 1, colorA: customA, colorB: customB };
    case 'original':
      return { mode: 2, colorA: '#ffffff', colorB: '#ffffff' };
    case 'ocean':
      return { mode: 1, colorA: '#0a3d62', colorB: '#3ee8ff' };
    case 'sunset':
      return { mode: 1, colorA: '#ff5e3a', colorB: '#ffb020' };
    case 'magma':
      return { mode: 1, colorA: '#3b0f2b', colorB: '#ff4d4d' };
    case 'vaporwave':
      return { mode: 1, colorA: '#ff2a85', colorB: '#a87bff' };
    case 'emerald':
      return { mode: 1, colorA: '#06381f', colorB: '#39ff9e' };
    case 'gold':
      return { mode: 1, colorA: '#5a3e00', colorB: '#ffd24a' };
    case 'rose':
      return { mode: 1, colorA: '#4a0d2b', colorB: '#ff4d8d' };
    case 'ice':
      return { mode: 1, colorA: '#1e4a6b', colorB: '#e6f6ff' };
    case 'synthwave':
      return { mode: 1, colorA: '#3ee8ff', colorB: '#ff2a85' };
    case 'grayscale':
      return { mode: 0, colorA: '#f4f7fb', colorB: '#f4f7fb' };
    case 'pastel':
      return { mode: 1, colorA: '#a87bff', colorB: '#ffb3d1' };
    case 'neon':
      return { mode: 1, colorA: '#39ff9e', colorB: '#ff2a85' };
    case 'fire':
      return { mode: 1, colorA: '#ff4d4d', colorB: '#ffb020' };
    case 'forest':
      return { mode: 1, colorA: '#1f5e3a', colorB: '#9bd07a' };
    default:
      // Unknown palette ids (e.g. corrupted persisted state) fall back to matrix green.
      return { mode: 0, colorA: '#39ff9e', colorB: '#39ff9e' };
  }
}

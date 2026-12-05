import { cloneAsciiState, mergeSavedState } from './storage';
import { DEFAULT_ASCII_STATE, type AsciiState, type LightingState } from './types';

export interface AsciiPreset {
  id: string;
  name: string;
  builtIn: boolean;
  state: AsciiState;
}

const USER_PRESETS_KEY = 'ascii-gen:user-presets:v1';

function buildPresetState(
  overrides: Partial<Omit<AsciiState, 'lighting' | 'effects'>> & {
    lighting?: Partial<LightingState>;
    effects?: Partial<AsciiState['effects']>;
  },
): AsciiState {
  return mergeSavedState({
    ...cloneAsciiState(DEFAULT_ASCII_STATE),
    ...overrides,
    // merge partial lighting/effects onto defaults before validation
    lighting: { ...cloneAsciiState(DEFAULT_ASCII_STATE).lighting, ...overrides.lighting },
    effects: { ...cloneAsciiState(DEFAULT_ASCII_STATE).effects, ...overrides.effects },
  });
}

function rot(
  axes: string,
  autoRotateSpeed: number,
  autoRotate = true,
): Pick<AsciiState, 'autoRotate' | 'autoRotateSpeed' | 'rotateAxes'> {
  return {
    autoRotate,
    autoRotateSpeed,
    rotateAxes: {
      x: axes.includes('x'),
      y: axes.includes('y'),
      z: axes.includes('z'),
    },
  };
}

function fx(
  partial: Partial<{
    scanlines: [boolean, number];
    bloom: [boolean, number];
    vignette: [boolean, number];
    chromaticAberration: [boolean, number];
    flicker: [boolean, number];
    grain: [boolean, number];
    pixelate: [boolean, number];
    sepia: [boolean, number];
    posterize: [boolean, number];
    invert: [boolean, number];
    glitch: [boolean, number];
    barrelDistortion: [boolean, number];
    hueRotate: [boolean, number];
    sharpen: [boolean, number];
    extraNoise: [boolean, number];
    crtCurve: [boolean, number];
  }>,
): AsciiState['effects'] {
  return {
    scanlines: {
      enabled: partial.scanlines?.[0] ?? false,
      strength: partial.scanlines?.[1] ?? 0.45,
    },
    bloom: {
      enabled: partial.bloom?.[0] ?? false,
      strength: partial.bloom?.[1] ?? 0.55,
    },
    vignette: {
      enabled: partial.vignette?.[0] ?? false,
      strength: partial.vignette?.[1] ?? 0.5,
    },
    chromaticAberration: {
      enabled: partial.chromaticAberration?.[0] ?? false,
      strength: partial.chromaticAberration?.[1] ?? 0.4,
    },
    flicker: {
      enabled: partial.flicker?.[0] ?? false,
      strength: partial.flicker?.[1] ?? 0.3,
    },
    grain: { enabled: partial.grain?.[0] ?? false, strength: partial.grain?.[1] ?? 0.3 },
    pixelate: { enabled: partial.pixelate?.[0] ?? false, strength: partial.pixelate?.[1] ?? 0.4 },
    sepia: { enabled: partial.sepia?.[0] ?? false, strength: partial.sepia?.[1] ?? 0.8 },
    posterize: { enabled: partial.posterize?.[0] ?? false, strength: partial.posterize?.[1] ?? 0.5 },
    invert: { enabled: partial.invert?.[0] ?? false, strength: partial.invert?.[1] ?? 1 },
    glitch: { enabled: partial.glitch?.[0] ?? false, strength: partial.glitch?.[1] ?? 0.4 },
    barrelDistortion: { enabled: partial.barrelDistortion?.[0] ?? false, strength: partial.barrelDistortion?.[1] ?? 0.4 },
    hueRotate: { enabled: partial.hueRotate?.[0] ?? false, strength: partial.hueRotate?.[1] ?? 0.5 },
    sharpen: { enabled: partial.sharpen?.[0] ?? false, strength: partial.sharpen?.[1] ?? 0.5 },
    extraNoise: { enabled: partial.extraNoise?.[0] ?? false, strength: partial.extraNoise?.[1] ?? 0.4 },
    crtCurve: { enabled: partial.crtCurve?.[0] ?? false, strength: partial.crtCurve?.[1] ?? 0.5 },
  };
}

export const BUILTIN_PRESETS: ReadonlyArray<AsciiPreset> = [
  {
    id: 'builtin-matrix',
    name: 'Matrix Terminal',
    builtIn: true,
    state: buildPresetState({
      shape: 'torusKnot',
      columns: 150,
      charset: 'standard',
      palette: 'matrix',
      backgroundColor: '#040806',
      contrast: 1.25,
      ...rot('xy', 0.55),
      effects: fx({ scanlines: [true, 0.35], bloom: [true, 0.45] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'obsidian' },
    }),
  },
  {
    id: 'builtin-cyberpunk',
    name: 'Cyberpunk Neon',
    builtIn: true,
    state: buildPresetState({
      shape: 'blackHole',
      columns: 200,
      charset: 'detailed',
      palette: 'cyberpunk',
      backgroundColor: '#080510',
      contrast: 1.2,
      ...rot('yz', 0.4),
      effects: fx({ bloom: [true, 0.65], chromaticAberration: [true, 0.45], vignette: [true, 0.55] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d8d', surface: 'midnight' },
    }),
  },
  {
    id: 'builtin-amber-crt',
    name: 'Retro Amber CRT',
    builtIn: true,
    state: buildPresetState({
      shape: 'gear',
      columns: 120,
      charset: 'standard',
      dithering: 'bayer8',
      palette: 'amber',
      backgroundColor: '#0c0702',
      contrast: 1.2,
      ...rot('yz', 0.75),
      effects: fx({ scanlines: [true, 0.55], vignette: [true, 0.6], flicker: [true, 0.25] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ffb020', surface: 'slate' },
    }),
  },
  {
    id: 'builtin-blueprint',
    name: 'Blueprint Edge',
    builtIn: true,
    state: buildPresetState({
      shape: 'icosahedron',
      columns: 160,
      charset: 'standard',
      edgeDetection: true,
      edgeThreshold: 0.2,
      palette: 'cyan',
      backgroundColor: '#04101d',
      material: 'wireframe',
      ...rot('xyz', 0.5),
      effects: fx({ bloom: [true, 0.35] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'midnight' },
    }),
  },
  {
    id: 'builtin-braille-holo',
    name: 'Braille Holo',
    builtIn: true,
    state: buildPresetState({
      shape: 'dna',
      columns: 180,
      charset: 'braille',
      palette: 'cyan',
      backgroundColor: '#050911',
      material: 'chrome',
      contrast: 1.3,
      ...rot('y', 0.7),
      effects: fx({ bloom: [true, 0.5], scanlines: [true, 0.25] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'obsidian' },
    }),
  },
  {
    id: 'builtin-mono-toon',
    name: 'Minimal Mono',
    builtIn: true,
    state: buildPresetState({
      shape: 'mobius',
      columns: 150,
      charset: 'blocks',
      dithering: 'bayer4',
      palette: 'mono',
      backgroundColor: '#0b0c0f',
      material: 'toon',
      contrast: 1.15,
      ...rot('xz', 0.45),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#e6edf3', surface: 'slate' },
    }),
  },
  {
    id: 'builtin-ultra-hd',
    name: 'Ultra HD 600-Col',
    builtIn: true,
    state: buildPresetState({
      shape: 'crystal',
      columns: 600,
      charset: 'detailed',
      crispGlyphs: true,
      palette: 'original',
      backgroundColor: '#04060a',
      contrast: 1.25,
      ...rot('y', 0.28),
      lighting: { keyIntensity: 2.6, lightAngle: 55, ambientLevel: 0.55, rimIntensity: 1.2 },
      effects: fx({ bloom: [true, 0.35] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'pitch' },
    }),
  },
  {
    id: 'builtin-vaporwave',
    name: 'Vaporwave Sunset',
    builtIn: true,
    state: buildPresetState({
      shape: 'sphere',
      columns: 220,
      charset: 'detailed',
      dithering: 'bayer8',
      palette: 'custom',
      customColorA: '#ff4da6',
      customColorB: '#48e5ff',
      backgroundColor: '#0f051c',
      material: 'chrome',
      contrast: 1.25,
      ...rot('xy', 0.35),
      effects: fx({ scanlines: [true, 0.32], bloom: [true, 0.55], chromaticAberration: [true, 0.38] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#a87bff', surface: 'midnight' },
    }),
  },
  {
    id: 'builtin-emerald-sketch',
    name: 'Emerald Sketch',
    builtIn: true,
    state: buildPresetState({
      shape: 'text3d',
      text3d: 'ASCII',
      columns: 180,
      charset: 'standard',
      edgeDetection: true,
      edgeThreshold: 0.18,
      palette: 'matrix',
      backgroundColor: '#060a08',
      material: 'toon',
      contrast: 1.2,
      ...rot('y', 0.4),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'obsidian' },
    }),
  },
  {
    id: 'builtin-binary-glitch',
    name: 'Binary Glitch',
    builtIn: true,
    state: buildPresetState({
      shape: 'cube',
      columns: 160,
      charset: 'binary',
      dithering: 'noise',
      palette: 'custom',
      customColorA: '#00ffa3',
      customColorB: '#ffffff',
      backgroundColor: '#050709',
      contrast: 1.45,
      ...rot('xyz', 1.15),
      effects: fx({ chromaticAberration: [true, 0.65], flicker: [true, 0.35], scanlines: [true, 0.4] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'pitch' },
    }),
  },
  {
    id: 'builtin-katakana-cyber',
    name: 'Katakana Cyber',
    builtIn: true,
    state: buildPresetState({
      shape: 'torusKnot',
      columns: 180,
      charset: 'katakana',
      palette: 'custom',
      customColorA: '#00ff88',
      customColorB: '#00d9ff',
      backgroundColor: '#03080b',
      contrast: 1.25,
      ...rot('xy', -0.65),
      effects: fx({ bloom: [true, 0.5], scanlines: [true, 0.3] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'obsidian' },
    }),
  },
  {
    id: 'builtin-liquid-chrome',
    name: 'Liquid Chrome',
    builtIn: true,
    state: buildPresetState({
      shape: 'mobius',
      columns: 360,
      charset: 'detailed',
      palette: 'mono',
      backgroundColor: '#050608',
      material: 'chrome',
      contrast: 1.3,
      ...rot('xyz', 0.42),
      effects: fx({ vignette: [true, 0.5], bloom: [true, 0.28] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#e6edf3', surface: 'pitch' },
    }),
  },
  {
    id: 'builtin-solar-saturn',
    name: 'Solar Saturn',
    builtIn: true,
    state: buildPresetState({
      shape: 'saturn',
      columns: 240,
      charset: 'detailed',
      palette: 'custom',
      customColorA: '#ff7b00',
      customColorB: '#ffe680',
      backgroundColor: '#0a0502',
      contrast: 1.25,
      ...rot('yz', 0.32),
      effects: fx({ bloom: [true, 0.55], vignette: [true, 0.5] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ffb020', surface: 'obsidian' },
    }),
  },
  {
    id: 'builtin-wormhole-warp',
    name: 'Wormhole Warp',
    builtIn: true,
    state: buildPresetState({
      shape: 'wormhole',
      columns: 220,
      charset: 'braille',
      palette: 'custom',
      customColorA: '#7b2cbf',
      customColorB: '#48bfe3',
      backgroundColor: '#05020d',
      ...rot('xz', 0.85),
      effects: fx({ bloom: [true, 0.65], chromaticAberration: [true, 0.55] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#a87bff', surface: 'midnight' },
    }),
  },
  {
    id: 'builtin-tesseract-matrix',
    name: 'Tesseract Matrix',
    builtIn: true,
    state: buildPresetState({
      shape: 'hyperCube',
      columns: 200,
      charset: 'hex',
      palette: 'matrix',
      backgroundColor: '#020804',
      ...rot('xyz', 0.68),
      effects: fx({ scanlines: [true, 0.42], bloom: [true, 0.5] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'pitch' },
    }),
  },
  {
    id: 'builtin-sakura-lotus',
    name: 'Sakura Blossom',
    builtIn: true,
    state: buildPresetState({
      shape: 'flowerLotus',
      columns: 240,
      charset: 'detailed',
      palette: 'custom',
      customColorA: '#ff4d94',
      customColorB: '#ffd6e7',
      backgroundColor: '#12060d',
      contrast: 1.18,
      ...rot('y', 0.25),
      effects: fx({ bloom: [true, 0.42], vignette: [true, 0.4] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d8d', surface: 'obsidian' },
    }),
  },
  {
    id: 'builtin-synthwave-peaks',
    name: 'Synthwave Peaks',
    builtIn: true,
    state: buildPresetState({
      shape: 'mountainRange',
      columns: 260,
      charset: 'blocks',
      dithering: 'bayer4',
      palette: 'cyberpunk',
      backgroundColor: '#0b0316',
      ...rot('y', 0.22),
      effects: fx({ scanlines: [true, 0.45], bloom: [true, 0.6], vignette: [true, 0.5] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d8d', surface: 'midnight' },
    }),
  },
  {
    id: 'builtin-deep-sea-jelly',
    name: 'Deep Sea Biolume',
    builtIn: true,
    state: buildPresetState({
      shape: 'jellyfish',
      columns: 220,
      charset: 'braille',
      palette: 'custom',
      customColorA: '#00ffa3',
      customColorB: '#3ee8ff',
      backgroundColor: '#020810',
      ...rot('y', 0.3),
      effects: fx({ bloom: [true, 0.7], vignette: [true, 0.55] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'midnight' },
    }),
  },
  {
    id: 'builtin-tesla-arc',
    name: 'Tesla High Voltage',
    builtIn: true,
    state: buildPresetState({
      shape: 'teslaCoil',
      columns: 180,
      charset: 'standard',
      edgeDetection: true,
      edgeThreshold: 0.2,
      palette: 'cyan',
      backgroundColor: '#040a14',
      ...rot('y', -0.55),
      effects: fx({ bloom: [true, 0.65], flicker: [true, 0.4], chromaticAberration: [true, 0.35] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'obsidian' },
    }),
  },
  {
    id: 'builtin-arcade-pixel',
    name: 'Arcade 60-Col',
    builtIn: true,
    state: buildPresetState({
      shape: 'spaceship',
      columns: 60,
      charset: 'blocks',
      crispGlyphs: true,
      palette: 'custom',
      customColorA: '#39ff9e',
      customColorB: '#ffde59',
      backgroundColor: '#06070d',
      contrast: 1.4,
      ...rot('yz', 0.75),
      effects: fx({ scanlines: [true, 0.6] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'pitch' },
    }),
  },
  {
    id: 'builtin-golden-crown',
    name: 'Royal Gold Chrome',
    builtIn: true,
    state: buildPresetState({
      shape: 'crown',
      columns: 280,
      charset: 'detailed',
      palette: 'custom',
      customColorA: '#ff9500',
      customColorB: '#fff099',
      backgroundColor: '#0b0803',
      material: 'chrome',
      ...rot('y', 0.3),
      effects: fx({ bloom: [true, 0.4], vignette: [true, 0.45] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ffb020', surface: 'slate' },
    }),
  },
  {
    id: 'builtin-pagoda-zen',
    name: 'Pagoda Ink',
    builtIn: true,
    state: buildPresetState({
      shape: 'templePagoda',
      columns: 240,
      charset: 'detailed',
      invert: false,
      palette: 'mono',
      backgroundColor: '#090a0d',
      material: 'toon',
      ...rot('y', 0.22),
      effects: fx({ vignette: [true, 0.45] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#e6edf3', surface: 'slate' },
    }),
  },
  {
    id: 'builtin-blueprint-gears',
    name: 'Blueprint Clockwork',
    builtIn: true,
    state: buildPresetState({
      shape: 'planetaryGears',
      columns: 200,
      charset: 'standard',
      edgeDetection: true,
      edgeThreshold: 0.22,
      palette: 'cyan',
      backgroundColor: '#051529',
      ...rot('xy', 0.48),
      effects: fx({ scanlines: [true, 0.22] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'midnight' },
    }),
  },
  {
    id: 'builtin-volcano-magma',
    name: 'Volcano Magma',
    builtIn: true,
    state: buildPresetState({
      shape: 'volcano',
      columns: 180,
      charset: 'blocks',
      dithering: 'noise',
      palette: 'custom',
      customColorA: '#ff3b1f',
      customColorB: '#ffe066',
      backgroundColor: '#120402',
      ...rot('y', 0.26),
      effects: fx({ bloom: [true, 0.6], flicker: [true, 0.28] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ffb020', surface: 'obsidian' },
    }),
  },
  {
    id: 'builtin-snowflake-frost',
    name: 'Arctic Crystal',
    builtIn: true,
    state: buildPresetState({
      shape: 'snowflake',
      columns: 300,
      charset: 'detailed',
      crispGlyphs: true,
      palette: 'custom',
      customColorA: '#6ee7ff',
      customColorB: '#ffffff',
      backgroundColor: '#040c14',
      ...rot('yz', 0.55),
      effects: fx({ bloom: [true, 0.45] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'midnight' },
    }),
  },
  {
    id: 'builtin-galaxy-800',
    name: 'Galaxy 800-Col HD',
    builtIn: true,
    state: buildPresetState({
      shape: 'galaxy',
      columns: 800,
      charset: 'detailed',
      crispGlyphs: true,
      palette: 'original',
      backgroundColor: '#020307',
      contrast: 1.35,
      ...rot('xz', 0.35),
      effects: fx({ bloom: [true, 0.5] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'pitch' },
    }),
  },
  {
    id: 'builtin-quantum-atom',
    name: 'Quantum Katakana',
    builtIn: true,
    state: buildPresetState({
      shape: 'atom',
      columns: 200,
      charset: 'katakana',
      palette: 'cyan',
      backgroundColor: '#030912',
      ...rot('xyz', 0.9),
      effects: fx({ bloom: [true, 0.55], chromaticAberration: [true, 0.42] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'obsidian' },
    }),
  },
  {
    id: 'builtin-cyber-sword',
    name: 'Cyber Blade',
    builtIn: true,
    state: buildPresetState({
      shape: 'sword',
      columns: 220,
      charset: 'standard',
      edgeDetection: true,
      edgeThreshold: 0.19,
      palette: 'custom',
      customColorA: '#39ff9e',
      customColorB: '#3ee8ff',
      backgroundColor: '#05080c',
      material: 'chrome',
      ...rot('xy', 0.62),
      effects: fx({ bloom: [true, 0.48], chromaticAberration: [true, 0.25] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'obsidian' },
    }),
  },
  {
    id: 'builtin-noir-chess',
    name: 'Noir Chess King',
    builtIn: true,
    state: buildPresetState({
      shape: 'chessKing',
      columns: 200,
      charset: 'detailed',
      dithering: 'bayer8',
      palette: 'mono',
      backgroundColor: '#070709',
      contrast: 1.35,
      ...rot('y', -0.25),
      effects: fx({ vignette: [true, 0.72] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#e6edf3', surface: 'pitch' },
    }),
  },
  {
    id: 'builtin-gameboy-bot',
    name: 'Pocket Handheld',
    builtIn: true,
    state: buildPresetState({
      shape: 'robotHead',
      columns: 100,
      charset: 'blocks',
      crispGlyphs: true,
      dithering: 'bayer4',
      palette: 'custom',
      customColorA: '#558b2f',
      customColorB: '#9bbc0f',
      backgroundColor: '#0f240f',
      contrast: 1.25,
      ...rot('y', 0.52),
      effects: fx({ scanlines: [true, 0.4] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'slate' },
    }),
  },
  {
    id: 'builtin-jade-bonsai',
    name: 'Jade Bonsai',
    builtIn: true,
    state: buildPresetState({
      shape: 'bonsai',
      columns: 220,
      charset: 'detailed',
      palette: 'custom',
      customColorA: '#10b981',
      customColorB: '#a7f3d0',
      backgroundColor: '#040c08',
      material: 'toon',
      ...rot('y', 0.2),
      effects: fx({ vignette: [true, 0.4] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'obsidian' },
    }),
  },
  {
    id: 'builtin-obsidian-diamond',
    name: 'Obsidian Diamond',
    builtIn: true,
    state: buildPresetState({
      shape: 'diamondCut',
      columns: 400,
      charset: 'detailed',
      palette: 'custom',
      customColorA: '#a5b4fc',
      customColorB: '#ffffff',
      backgroundColor: '#05060b',
      material: 'chrome',
      ...rot('xy', 0.48),
      effects: fx({ bloom: [true, 0.5], chromaticAberration: [true, 0.3] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#a87bff', surface: 'pitch' },
    }),
  },
  {
    id: 'builtin-steampunk-cog',
    name: 'Steampunk Cogs',
    builtIn: true,
    state: buildPresetState({
      shape: 'doubleGear',
      columns: 180,
      charset: 'detailed',
      dithering: 'bayer4',
      palette: 'amber',
      backgroundColor: '#120b05',
      material: 'chrome',
      ...rot('xz', 0.65),
      effects: fx({ vignette: [true, 0.55], scanlines: [true, 0.25] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ffb020', surface: 'slate' },
    }),
  },
  {
    id: 'builtin-klein-mandala',
    name: 'Klein Topology',
    builtIn: true,
    state: buildPresetState({
      shape: 'kleinBottle',
      columns: 220,
      charset: 'braille',
      palette: 'custom',
      customColorA: '#e879f9',
      customColorB: '#38bdf8',
      backgroundColor: '#070410',
      ...rot('xyz', 0.58),
      effects: fx({ bloom: [true, 0.52] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#a87bff', surface: 'midnight' },
    }),
  },
  {
    id: 'builtin-astro-rocket',
    name: 'Orbit Launch',
    builtIn: true,
    state: buildPresetState({
      shape: 'rocket',
      columns: 180,
      charset: 'detailed',
      palette: 'original',
      backgroundColor: '#050811',
      contrast: 1.25,
      ...rot('xyz', 0.72),
      effects: fx({ bloom: [true, 0.48], scanlines: [true, 0.25] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d8d', surface: 'midnight' },
    }),
  },
  {
    id: 'builtin-neon-infinity',
    name: 'Neon Infinity',
    builtIn: true,
    state: buildPresetState({
      shape: 'infinityLoop',
      columns: 240,
      charset: 'standard',
      palette: 'cyberpunk',
      backgroundColor: '#05030b',
      ...rot('xz', 0.95),
      effects: fx({ bloom: [true, 0.72], chromaticAberration: [true, 0.45] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d8d', surface: 'pitch' },
    }),
  },
  {
    id: 'builtin-anim-sakura-lotus',
    name: 'Sakura Lotus Bloom',
    builtIn: true,
    state: buildPresetState({
      sourceKind: 'animated',
      animatedScene: 'bloomingLotus',
      columns: 165,
      charset: 'detailed',
      crispGlyphs: true,
      contrast: 1.45,
      brightness: 0.14,
      gamma: 0.9,
      ...rot('y', 0.35),
      palette: 'custom',
      customColorA: '#ff4fa3',
      customColorB: '#fff09e',
      backgroundColor: '#05020a',
      lighting: {
        ...DEFAULT_ASCII_STATE.lighting,
        keyIntensity: 1.55,
        ambientLevel: 0.36,
        rimIntensity: 0.85,
      },
      effects: fx({ bloom: [true, 0.72], vignette: [true, 0.3] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d8d', surface: 'midnight' },
    }),
  },
  {
    id: 'builtin-supernova-pulse',
    name: 'Supernova Pulse',
    builtIn: true,
    state: buildPresetState({
      sourceKind: 'animated',
      animatedScene: 'cosmicNova',
      columns: 220,
      charset: 'braille',
      palette: 'custom',
      customColorA: '#ff7b00',
      customColorB: '#70f8ff',
      backgroundColor: '#040308',
      ...rot('xyz', 0.55),
      effects: fx({ bloom: [true, 0.72] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ffb020', surface: 'pitch' },
    }),
  },
  {
    id: 'builtin-cyber-portal',
    name: 'Cyber Iris Portal',
    builtIn: true,
    state: buildPresetState({
      sourceKind: 'animated',
      animatedScene: 'cyberPortal',
      columns: 180,
      charset: 'standard',
      palette: 'cyberpunk',
      backgroundColor: '#04050e',
      ...rot('xz', 0.8),
      effects: fx({ bloom: [true, 0.6], scanlines: [true, 0.25], chromaticAberration: [true, 0.35] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'midnight' },
    }),
  },
  {
    id: 'builtin-abyssal-biolume',
    name: 'Abyssal Biolume',
    builtIn: true,
    state: buildPresetState({
      sourceKind: 'animated',
      animatedScene: 'jellySwim',
      columns: 200,
      charset: 'detailed',
      palette: 'custom',
      customColorA: '#00f5d4',
      customColorB: '#9b5de5',
      backgroundColor: '#020710',
      ...rot('yz', 0.32),
      effects: fx({ bloom: [true, 0.65], vignette: [true, 0.45] }),
      ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'pitch' },
    }),
  },

  // --- Expanded catalog (quality-tuned) ---
  { id: 'builtin-ocean', name: 'Deep Ocean', builtIn: true, state: buildPresetState({ shape: 'kleinBottle', columns: 200, charset: 'blocks', palette: 'ocean', backgroundColor: '#02131f', contrast: 1.3, ...rot('xyz', 0.4), effects: fx({ bloom: [true, 0.4], vignette: [true, 0.45] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'midnight' } }) },
  { id: 'builtin-magma', name: 'Magma Core', builtIn: true, state: buildPresetState({ shape: 'volcano', columns: 200, charset: 'blocks', palette: 'magma', backgroundColor: '#120303', contrast: 1.4, ...rot('y', 0.5), effects: fx({ bloom: [true, 0.6], flicker: [true, 0.2], posterize: [true, 0.4] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d4d', surface: 'pitch' } }) },
  { id: 'builtin-gold-emissive', name: 'Gilded', builtIn: true, state: buildPresetState({ shape: 'crown', columns: 200, charset: 'detailed', palette: 'gold', material: 'emissive', backgroundColor: '#0a0700', contrast: 1.25, ...rot('y', 0.3), effects: fx({ bloom: [true, 0.5], vignette: [true, 0.4] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ffd24a', surface: 'slate' } }) },
  { id: 'builtin-glass', name: 'Glassmorphism', builtIn: true, state: buildPresetState({ shape: 'kleinBottle', columns: 180, charset: 'shades', palette: 'ice', material: 'glass', backgroundColor: '#050912', contrast: 1.2, ...rot('xyz', 0.35), effects: fx({ bloom: [true, 0.35], chromaticAberration: [true, 0.3] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#a5b4fc', surface: 'obsidian' } }) },
  { id: 'builtin-clay', name: 'Soft Clay', builtIn: true, state: buildPresetState({ shape: 'sphere', columns: 150, charset: 'dots', palette: 'pastel', material: 'clay', backgroundColor: '#0e0a10', contrast: 1.1, ...rot('y', 0.4), effects: fx({ vignette: [true, 0.4] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#a87bff', surface: 'slate' } }) },
  { id: 'builtin-flat-poster', name: 'Flat Poster', builtIn: true, state: buildPresetState({ shape: 'gear', columns: 160, charset: 'blocks', palette: 'fire', material: 'flat', backgroundColor: '#050505', contrast: 1.5, ...rot('z', 0.25), effects: fx({ posterize: [true, 0.6] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ffb020', surface: 'pitch' } }) },
  { id: 'builtin-metal', name: 'Brushed Metal', builtIn: true, state: buildPresetState({ shape: 'gyroscope', columns: 180, charset: 'detailed', palette: 'grayscale', material: 'metal', backgroundColor: '#07080a', contrast: 1.25, ...rot('xy', 0.45), effects: fx({ bloom: [true, 0.3], vignette: [true, 0.45] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#e6edf3', surface: 'slate' } }) },
  { id: 'builtin-synthwave', name: 'Synthwave Sun', builtIn: true, state: buildPresetState({ sourceKind: 'animated', animatedScene: 'synthwaveSunGrid', columns: 200, charset: 'blocks', palette: 'synthwave', backgroundColor: '#0a0418', contrast: 1.3, ...rot('y', 0.3), effects: fx({ scanlines: [true, 0.5], bloom: [true, 0.6], chromaticAberration: [true, 0.4], flicker: [true, 0.25] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff2a85', surface: 'midnight' } }) },
  { id: 'builtin-vaporwave-neon', name: 'Vaporwave Neon', builtIn: true, state: buildPresetState({ shape: 'diamondCut', columns: 200, charset: 'shades', palette: 'vaporwave', material: 'chrome', backgroundColor: '#0a0518', contrast: 1.25, ...rot('xy', 0.4), effects: fx({ scanlines: [true, 0.3], bloom: [true, 0.45], chromaticAberration: [true, 0.35] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#a87bff', surface: 'midnight' } }) },
  { id: 'builtin-sepia-film', name: 'Sepia Film', builtIn: true, state: buildPresetState({ shape: 'cube', columns: 150, charset: 'detailed', palette: 'grayscale', backgroundColor: '#0a0703', contrast: 1.15, ...rot('y', 0.45), effects: fx({ sepia: [true, 0.85], grain: [true, 0.35], vignette: [true, 0.5], flicker: [true, 0.15] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ffb020', surface: 'slate' } }) },
  { id: 'builtin-grain', name: 'Film Grain', builtIn: true, state: buildPresetState({ shape: 'sphere', columns: 160, charset: 'detailed', palette: 'mono', backgroundColor: '#060606', contrast: 1.2, ...rot('y', 0.4), effects: fx({ grain: [true, 0.5], vignette: [true, 0.45], scanlines: [true, 0.2] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#e6edf3', surface: 'pitch' } }) },
  { id: 'builtin-poster', name: 'Poster Pop', builtIn: true, state: buildPresetState({ shape: 'sphere', columns: 140, charset: 'blocks', palette: 'neon', material: 'flat', backgroundColor: '#050505', contrast: 1.5, ...rot('y', 0.35), effects: fx({ posterize: [true, 0.7], bloom: [true, 0.3] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'pitch' } }) },
  { id: 'builtin-pixel', name: 'Pixel Arcade', builtIn: true, state: buildPresetState({ shape: 'robotHead', columns: 100, charset: 'blocks', crispGlyphs: true, palette: 'matrix', backgroundColor: '#0f240f', contrast: 1.3, ...rot('y', 0.5), effects: fx({ pixelate: [true, 0.55], scanlines: [true, 0.35] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#9bbc0f', surface: 'slate' } }) },
  { id: 'builtin-invert', name: 'Inverted', builtIn: true, state: buildPresetState({ shape: 'kleinBottle', columns: 180, charset: 'detailed', palette: 'mono', backgroundColor: '#f4f7fb', transparentBg: false, contrast: 1.2, ...rot('xyz', 0.4), effects: fx({ invert: [true, 1] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#070a0e', surface: 'pitch' } }) },
  { id: 'builtin-braille', name: 'Braille Tech', builtIn: true, state: buildPresetState({ shape: 'microchip', columns: 200, charset: 'braille', palette: 'cyan', backgroundColor: '#03090f', contrast: 1.25, ...rot('y', 0.4), effects: fx({ bloom: [true, 0.4], scanlines: [true, 0.25] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'midnight' } }) },
  { id: 'builtin-matrix-rain', name: 'Matrix Rain', builtIn: true, state: buildPresetState({ sourceKind: 'animated', animatedScene: 'matrixRain3D', columns: 200, charset: 'matrix', palette: 'matrix', backgroundColor: '#020804', contrast: 1.4, ...rot('y', 0.3), effects: fx({ scanlines: [true, 0.3], bloom: [true, 0.5], flicker: [true, 0.2], grain: [true, 0.2] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'pitch' } }) },
  { id: 'builtin-box', name: 'Box Drawing', builtIn: true, state: buildPresetState({ shape: 'hyperCube', columns: 180, charset: 'box', palette: 'cyan', material: 'wireframe', backgroundColor: '#030a0d', contrast: 1.25, ...rot('xyz', 0.45), effects: fx({ bloom: [true, 0.35] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'midnight' } }) },
  { id: 'builtin-emerald', name: 'Emerald', builtIn: true, state: buildPresetState({ shape: 'kleinBottle', columns: 200, charset: 'detailed', palette: 'emerald', backgroundColor: '#02100a', contrast: 1.3, ...rot('xyz', 0.4), effects: fx({ bloom: [true, 0.45], vignette: [true, 0.4] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'obsidian' } }) },
  { id: 'builtin-rose', name: 'Rose', builtIn: true, state: buildPresetState({ shape: 'flowerLotus', columns: 200, charset: 'detailed', palette: 'rose', backgroundColor: '#120610', contrast: 1.2, ...rot('y', 0.3), effects: fx({ bloom: [true, 0.5], vignette: [true, 0.4] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d8d', surface: 'obsidian' } }) },
  { id: 'builtin-ice', name: 'Ice', builtIn: true, state: buildPresetState({ shape: 'snowflake', columns: 200, charset: 'detailed', crispGlyphs: true, palette: 'ice', backgroundColor: '#040b14', contrast: 1.25, ...rot('yz', 0.4), effects: fx({ bloom: [true, 0.4], vignette: [true, 0.4] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'midnight' } }) },
  { id: 'builtin-forest', name: 'Forest', builtIn: true, state: buildPresetState({ shape: 'pineTree', columns: 180, charset: 'detailed', palette: 'forest', backgroundColor: '#040c06', contrast: 1.2, ...rot('y', 0.4), effects: fx({ vignette: [true, 0.45], bloom: [true, 0.25] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'obsidian' } }) },
  { id: 'builtin-grayscale-print', name: 'Grayscale Print', builtIn: true, state: buildPresetState({ shape: 'microchip', columns: 170, charset: 'asciiart', palette: 'grayscale', backgroundColor: '#0a0a0a', contrast: 1.35, dithering: 'bayer4', ditherStrength: 0.8, ...rot('y', 0.4), effects: fx({ vignette: [true, 0.4], grain: [true, 0.25] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#e6edf3', surface: 'pitch' } }) },
  { id: 'builtin-dither-magma', name: 'Dither Magma', builtIn: true, state: buildPresetState({ shape: 'volcano', columns: 200, charset: 'shades', palette: 'magma', backgroundColor: '#100303', contrast: 1.4, dithering: 'bayer8', ditherStrength: 1, ...rot('y', 0.4), effects: fx({ bloom: [true, 0.45], posterize: [true, 0.4] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d4d', surface: 'pitch' } }) },

  // --- More animated scene presets ---
  { id: 'builtin-anim-matrix-rain', name: 'Matrix Digital Rain', builtIn: true, state: buildPresetState({ sourceKind: 'animated', animatedScene: 'matrixRain3D', columns: 240, charset: 'matrix', palette: 'matrix', backgroundColor: '#010502', contrast: 1.35, ...rot('y', 0.35), effects: fx({ scanlines: [true, 0.35], bloom: [true, 0.55], flicker: [true, 0.15] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'pitch' } }) },
  { id: 'builtin-anim-cosmic-nova', name: 'Supernova Blast', builtIn: true, state: buildPresetState({ sourceKind: 'animated', animatedScene: 'cosmicNova', columns: 260, charset: 'braille', palette: 'custom', customColorA: '#ff7b00', customColorB: '#70f8ff', backgroundColor: '#030208', contrast: 1.3, ...rot('xyz', 0.5), effects: fx({ bloom: [true, 0.8], chromaticAberration: [true, 0.35] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ffb020', surface: 'pitch' } }) },
  { id: 'builtin-anim-cyber-portal', name: 'Cyber Iris Portal', builtIn: true, state: buildPresetState({ sourceKind: 'animated', animatedScene: 'cyberPortal', columns: 200, charset: 'standard', palette: 'cyberpunk', backgroundColor: '#04050e', contrast: 1.25, ...rot('xz', 0.75), effects: fx({ bloom: [true, 0.65], scanlines: [true, 0.3], chromaticAberration: [true, 0.3] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'midnight' } }) },
  { id: 'builtin-anim-jelly-swim', name: 'Abyss Jellyfish', builtIn: true, state: buildPresetState({ sourceKind: 'animated', animatedScene: 'jellySwim', columns: 220, charset: 'detailed', palette: 'custom', customColorA: '#00f5d4', customColorB: '#9b5de5', backgroundColor: '#020710', contrast: 1.2, ...rot('yz', 0.3), effects: fx({ bloom: [true, 0.7], vignette: [true, 0.5] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'pitch' } }) },
  { id: 'builtin-anim-kinetic-wave', name: 'Kinetic Wave Ribbon', builtIn: true, state: buildPresetState({ sourceKind: 'animated', animatedScene: 'kineticWave', columns: 200, charset: 'blocks', palette: 'synthwave', backgroundColor: '#0b0316', contrast: 1.3, ...rot('y', 0.4), effects: fx({ scanlines: [true, 0.4], bloom: [true, 0.5] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d8d', surface: 'midnight' } }) },
  { id: 'builtin-anim-synthwave-sun', name: 'Synthwave Sun Grid', builtIn: true, state: buildPresetState({ sourceKind: 'animated', animatedScene: 'synthwaveSunGrid', columns: 220, charset: 'blocks', palette: 'vaporwave', backgroundColor: '#0a0418', contrast: 1.3, ...rot('y', 0.35), effects: fx({ scanlines: [true, 0.45], bloom: [true, 0.65], chromaticAberration: [true, 0.35], flicker: [true, 0.2] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#a87bff', surface: 'midnight' } }) },
  { id: 'builtin-anim-crystal-growth', name: 'Crystal Bloom', builtIn: true, state: buildPresetState({ sourceKind: 'animated', animatedScene: 'crystalGrowth', columns: 240, charset: 'detailed', palette: 'ice', backgroundColor: '#040b14', contrast: 1.25, ...rot('xyz', 0.45), effects: fx({ bloom: [true, 0.5], vignette: [true, 0.4] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#e6edf3', surface: 'obsidian' } }) },
  { id: 'builtin-anim-radar-sweep', name: '3D Sonar Radar', builtIn: true, state: buildPresetState({ sourceKind: 'animated', animatedScene: 'radarSweep3D', columns: 180, charset: 'hex', palette: 'custom', customColorA: '#39ff9e', customColorB: '#3ee8ff', backgroundColor: '#02050a', contrast: 1.3, ...rot('y', -0.5), effects: fx({ scanlines: [true, 0.5], bloom: [true, 0.45] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'pitch' } }) },
  { id: 'builtin-anim-data-helix', name: 'Data Conduit', builtIn: true, state: buildPresetState({ sourceKind: 'animated', animatedScene: 'dataStreamHelix', columns: 200, charset: 'binary', palette: 'cyberpunk', backgroundColor: '#05080c', contrast: 1.25, ...rot('xyz', 0.6), effects: fx({ bloom: [true, 0.55], scanlines: [true, 0.25] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff2a85', surface: 'midnight' } }) },
  { id: 'builtin-anim-neural-synapse', name: 'Neural Network', builtIn: true, state: buildPresetState({ sourceKind: 'animated', animatedScene: 'neuralSynapse', columns: 220, charset: 'braille', palette: 'custom', customColorA: '#a87bff', customColorB: '#3ee8ff', backgroundColor: '#040308', contrast: 1.3, ...rot('xyz', 0.55), effects: fx({ bloom: [true, 0.6], chromaticAberration: [true, 0.3] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#a87bff', surface: 'pitch' } }) },
  { id: 'builtin-anim-plasma-arcs', name: 'High Voltage Plasma', builtIn: true, state: buildPresetState({ sourceKind: 'animated', animatedScene: 'plasmaFilament', columns: 180, charset: 'standard', palette: 'fire', backgroundColor: '#0a0300', contrast: 1.4, ...rot('xy', 0.7), effects: fx({ bloom: [true, 0.7], flicker: [true, 0.4], chromaticAberration: [true, 0.4] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d4d', surface: 'pitch' } }) },
  { id: 'builtin-anim-kaleidoscope', name: 'Sacred Mandala', builtIn: true, state: buildPresetState({ sourceKind: 'animated', animatedScene: 'mandalaWheel', columns: 260, charset: 'detailed', palette: 'emerald', backgroundColor: '#02100a', contrast: 1.25, ...rot('z', 0.6), effects: fx({ bloom: [true, 0.45], vignette: [true, 0.45] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'obsidian' } }) },
  { id: 'builtin-anim-aurora', name: 'Aurora Borealis', builtIn: true, state: buildPresetState({ sourceKind: 'animated', animatedScene: 'auroraBorealis', columns: 240, charset: 'blocks', palette: 'custom', customColorA: '#39ff9e', customColorB: '#a87bff', backgroundColor: '#03050a', contrast: 1.2, ...rot('yz', 0.35), effects: fx({ bloom: [true, 0.65], vignette: [true, 0.5] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'midnight' } }) },
  { id: 'builtin-anim-phoenix', name: 'Phoenix Rising', builtIn: true, state: buildPresetState({ sourceKind: 'animated', animatedScene: 'phoenixWings', columns: 220, charset: 'detailed', palette: 'fire', backgroundColor: '#0a0100', contrast: 1.35, ...rot('xyz', 0.55), effects: fx({ bloom: [true, 0.75], flicker: [true, 0.3] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d4d', surface: 'pitch' } }) },
  { id: 'builtin-anim-compass-gimbal', name: '3-Axis Gimbal', builtIn: true, state: buildPresetState({ sourceKind: 'animated', animatedScene: 'gyroscopeGimbal', columns: 200, charset: 'shades', palette: 'mono', backgroundColor: '#070709', contrast: 1.3, ...rot('xyz', 0.45), effects: fx({ vignette: [true, 0.5] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#e6edf3', surface: 'slate' } }) },
  { id: 'builtin-anim-planet-ringed', name: 'Saturn & Moons', builtIn: true, state: buildPresetState({ sourceKind: 'animated', animatedScene: 'saturnMoons', columns: 240, charset: 'detailed', palette: 'custom', customColorA: '#ffb020', customColorB: '#ffe680', backgroundColor: '#0a0502', contrast: 1.25, ...rot('y', 0.3), effects: fx({ bloom: [true, 0.55], vignette: [true, 0.45] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ffb020', surface: 'obsidian' } }) },
  { id: 'builtin-anim-black-hole', name: 'Event Horizon', builtIn: true, state: buildPresetState({ sourceKind: 'animated', animatedScene: 'blackHoleAccretion', columns: 260, charset: 'braille', palette: 'magma', backgroundColor: '#050100', contrast: 1.35, ...rot('xyz', 0.6), effects: fx({ bloom: [true, 0.7], vignette: [true, 0.6] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d4d', surface: 'pitch' } }) },

  // --- More static shape presets ---
  { id: 'builtin-crystal-quartz', name: 'Quartz Cluster', builtIn: true, state: buildPresetState({ shape: 'crystal', columns: 300, charset: 'detailed', crispGlyphs: true, palette: 'ice', material: 'glass', backgroundColor: '#040a12', contrast: 1.2, ...rot('xyz', 0.4), effects: fx({ bloom: [true, 0.35], chromaticAberration: [true, 0.25] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#e6edf3', surface: 'obsidian' } }) },
  { id: 'builtin-atomic-core', name: 'Atom Model', builtIn: true, state: buildPresetState({ shape: 'atom', columns: 200, charset: 'standard', palette: 'cyan', backgroundColor: '#030912', contrast: 1.25, ...rot('xyz', 0.75), effects: fx({ bloom: [true, 0.5], scanlines: [true, 0.2] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'midnight' } }) },
  { id: 'builtin-jet-turbine', name: 'Jet Afterburner', builtIn: true, state: buildPresetState({ shape: 'turbine', columns: 220, charset: 'blocks', palette: 'fire', material: 'chrome', backgroundColor: '#080300', contrast: 1.35, ...rot('x', -0.55), effects: fx({ bloom: [true, 0.7], flicker: [true, 0.35] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d4d', surface: 'pitch' } }) },
  { id: 'builtin-microchip-cpu', name: 'Microchip CPU', builtIn: true, state: buildPresetState({ shape: 'microchip', columns: 240, charset: 'binary', crispGlyphs: true, palette: 'matrix', backgroundColor: '#020406', contrast: 1.3, ...rot('y', 0.45), effects: fx({ scanlines: [true, 0.5], bloom: [true, 0.4] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'pitch' } }) },
  { id: 'builtin-geisha-mask', name: 'Kitsune Mask', builtIn: true, state: buildPresetState({ shape: 'crystal', columns: 200, charset: 'braille', palette: 'custom', customColorA: '#ff4d94', customColorB: '#ffd6e7', backgroundColor: '#0a0208', contrast: 1.25, material: 'toon', ...rot('y', 0.35), effects: fx({ bloom: [true, 0.5], vignette: [true, 0.45] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d8d', surface: 'obsidian' } }) },
  { id: 'builtin-dna-helix', name: 'DNA Double Helix', builtIn: true, state: buildPresetState({ shape: 'dna', columns: 220, charset: 'standard', palette: 'emerald', backgroundColor: '#02100a', contrast: 1.2, ...rot('xyz', 0.65), effects: fx({ bloom: [true, 0.45], scanlines: [true, 0.25] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'obsidian' } }) },
  { id: 'builtin-wormhole-tunnel', name: 'Spacetime Wormhole', builtIn: true, state: buildPresetState({ shape: 'wormhole', columns: 240, charset: 'braille', palette: 'custom', customColorA: '#7b2cbf', customColorB: '#48bfe3', backgroundColor: '#05020d', contrast: 1.3, ...rot('xz', 0.85), effects: fx({ bloom: [true, 0.65], chromaticAberration: [true, 0.5] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#a87bff', surface: 'midnight' } }) },
  { id: 'builtin-rose-gold', name: 'Rose Gold Crown', builtIn: true, state: buildPresetState({ shape: 'crown', columns: 280, charset: 'detailed', palette: 'rose', material: 'chrome', backgroundColor: '#0a0308', contrast: 1.25, ...rot('y', 0.3), effects: fx({ bloom: [true, 0.45], vignette: [true, 0.4] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d8d', surface: 'slate' } }) },
  { id: 'builtin-temple-zen', name: 'Zen Pagoda', builtIn: true, state: buildPresetState({ shape: 'templePagoda', columns: 260, charset: 'detailed', palette: 'mono', material: 'toon', backgroundColor: '#090a0d', contrast: 1.15, ...rot('y', 0.2), effects: fx({ vignette: [true, 0.5] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#e6edf3', surface: 'slate' } }) },
  { id: 'builtin-clockwork-gears', name: 'Planetary Gears', builtIn: true, state: buildPresetState({ shape: 'planetaryGears', columns: 220, charset: 'standard', palette: 'amber', material: 'metal', backgroundColor: '#120b05', contrast: 1.3, ...rot('xyz', 0.5), effects: fx({ scanlines: [true, 0.3], vignette: [true, 0.55] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ffb020', surface: 'slate' } }) },
  { id: 'builtin-ice-queen', name: 'Frost Diamond', builtIn: true, state: buildPresetState({ shape: 'diamondCut', columns: 400, charset: 'detailed', crispGlyphs: true, palette: 'ice', material: 'glass', backgroundColor: '#040c14', contrast: 1.35, ...rot('xy', 0.48), effects: fx({ bloom: [true, 0.5], chromaticAberration: [true, 0.2] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'pitch' } }) },
  { id: 'builtin-robot-sentry', name: 'Cyber Sentry', builtIn: true, state: buildPresetState({ shape: 'robotHead', columns: 140, charset: 'blocks', crispGlyphs: true, palette: 'custom', customColorA: '#558b2f', customColorB: '#39ff9e', backgroundColor: '#0f240f', contrast: 1.3, ...rot('y', 0.52), effects: fx({ scanlines: [true, 0.45], bloom: [true, 0.35] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'slate' } }) },
  { id: 'builtin-galaxy-spiral', name: 'Spiral Galaxy HD', builtIn: true, state: buildPresetState({ shape: 'galaxy', columns: 700, charset: 'detailed', crispGlyphs: true, palette: 'original', backgroundColor: '#020307', contrast: 1.35, ...rot('xz', 0.35), effects: fx({ bloom: [true, 0.55] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'pitch' } }) },
  { id: 'builtin-cyber-sword-neo', name: 'Neon Katana', builtIn: true, state: buildPresetState({ shape: 'sword', columns: 240, charset: 'standard', palette: 'custom', customColorA: '#39ff9e', customColorB: '#3ee8ff', material: 'chrome', backgroundColor: '#05080c', contrast: 1.3, ...rot('xy', 0.62), effects: fx({ bloom: [true, 0.55], chromaticAberration: [true, 0.25] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'obsidian' } }) },
  { id: 'builtin-noir-chess-neo', name: 'Chess King Noir', builtIn: true, state: buildPresetState({ shape: 'chessKing', columns: 200, charset: 'detailed', dithering: 'bayer8', palette: 'mono', backgroundColor: '#070709', contrast: 1.4, ...rot('y', -0.25), effects: fx({ vignette: [true, 0.75] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#e6edf3', surface: 'pitch' } }) },
  { id: 'builtin-jade-bonsai-zen', name: 'Jade Bonsai', builtIn: true, state: buildPresetState({ shape: 'bonsai', columns: 240, charset: 'detailed', palette: 'custom', customColorA: '#10b981', customColorB: '#a7f3d0', material: 'toon', backgroundColor: '#040c08', contrast: 1.15, ...rot('y', 0.2), effects: fx({ vignette: [true, 0.45] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'obsidian' } }) },
  { id: 'builtin-obsidian-prism', name: 'Obsidian Prism', builtIn: true, state: buildPresetState({ shape: 'diamondCut', columns: 420, charset: 'detailed', palette: 'custom', customColorA: '#a5b4fc', customColorB: '#ffffff', material: 'chrome', backgroundColor: '#05060b', contrast: 1.3, ...rot('xy', 0.48), effects: fx({ bloom: [true, 0.5], chromaticAberration: [true, 0.3] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#a87bff', surface: 'pitch' } }) },
  { id: 'builtin-steampunk-cog-neo', name: 'Double Gears', builtIn: true, state: buildPresetState({ shape: 'doubleGear', columns: 200, charset: 'detailed', dithering: 'bayer4', palette: 'amber', material: 'chrome', backgroundColor: '#120b05', contrast: 1.35, ...rot('xz', 0.65), effects: fx({ vignette: [true, 0.55], scanlines: [true, 0.3] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ffb020', surface: 'slate' } }) },
  { id: 'builtin-klein-topology', name: 'Klein Bottle', builtIn: true, state: buildPresetState({ shape: 'kleinBottle', columns: 240, charset: 'braille', palette: 'custom', customColorA: '#e879f9', customColorB: '#38bdf8', backgroundColor: '#070410', contrast: 1.3, ...rot('xyz', 0.58), effects: fx({ bloom: [true, 0.55] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#a87bff', surface: 'midnight' } }) },
  { id: 'builtin-rocket-launch', name: 'Orbital Launch', builtIn: true, state: buildPresetState({ shape: 'rocket', columns: 200, charset: 'detailed', palette: 'original', backgroundColor: '#050811', contrast: 1.3, ...rot('xyz', 0.72), effects: fx({ bloom: [true, 0.5], scanlines: [true, 0.3] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d8d', surface: 'midnight' } }) },
  { id: 'builtin-neon-infinity-neo', name: 'Neon Infinity Loop', builtIn: true, state: buildPresetState({ shape: 'infinityLoop', columns: 260, charset: 'standard', palette: 'cyberpunk', backgroundColor: '#05030b', contrast: 1.3, ...rot('xz', 0.95), effects: fx({ bloom: [true, 0.75], chromaticAberration: [true, 0.45] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d8d', surface: 'pitch' } }) },

  // --- Low-res / retro style presets ---
  { id: 'builtin-retro-terminal', name: 'Retro Terminal 80', builtIn: true, state: buildPresetState({ shape: 'torusKnot', columns: 80, charset: 'standard', palette: 'amber', backgroundColor: '#0c0702', contrast: 1.2, ...rot('xy', 0.55), effects: fx({ scanlines: [true, 0.6], flicker: [true, 0.3] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ffb020', surface: 'slate' } }) },
  { id: 'builtin-pixel-arcade', name: 'Pixel Arcade 60', builtIn: true, state: buildPresetState({ shape: 'spaceship', columns: 60, charset: 'blocks', crispGlyphs: true, palette: 'custom', customColorA: '#39ff9e', customColorB: '#ffde59', backgroundColor: '#06070d', contrast: 1.4, ...rot('yz', 0.75), effects: fx({ scanlines: [true, 0.65] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'pitch' } }) },
  { id: 'builtin-blocky-donut', name: 'Blocky Donut 100', builtIn: true, state: buildPresetState({ shape: 'torus', columns: 100, charset: 'blocks', crispGlyphs: true, palette: 'matrix', backgroundColor: '#040806', contrast: 1.25, ...rot('xyz', 0.65), effects: fx({ scanlines: [true, 0.5], bloom: [true, 0.4] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'pitch' } }) },

  // --- High-detail presets ---
  { id: 'builtin-ultra-crystal', name: 'Ultra Crystal 600', builtIn: true, state: buildPresetState({ shape: 'crystal', columns: 600, charset: 'detailed', crispGlyphs: true, palette: 'original', backgroundColor: '#04060a', contrast: 1.25, lighting: { keyIntensity: 2.6, lightAngle: 55, ambientLevel: 0.55, rimIntensity: 1.2 }, ...rot('y', 0.28), effects: fx({ bloom: [true, 0.35] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'pitch' } }) },
  { id: 'builtin-ultra-galaxy', name: 'Ultra Galaxy 700', builtIn: true, state: buildPresetState({ shape: 'galaxy', columns: 700, charset: 'detailed', crispGlyphs: true, palette: 'custom', customColorA: '#3ee8ff', customColorB: '#e6edf3', backgroundColor: '#020307', contrast: 1.35, ...rot('xz', 0.35), effects: fx({ bloom: [true, 0.5] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'pitch' } }) },

  // --- Anime & Manga style presets ---
  { id: 'builtin-anime-moonlight', name: 'Anime Moonlight', builtIn: true, state: buildPresetState({ shape: 'sphere', columns: 260, charset: 'detailed', crispGlyphs: true, palette: 'custom', customColorA: '#a87bff', customColorB: '#e6f6ff', backgroundColor: '#05030d', contrast: 1.25, material: 'glass', ...rot('xyz', 0.4), effects: fx({ bloom: [true, 0.7], vignette: [true, 0.45], chromaticAberration: [true, 0.25] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#a87bff', surface: 'midnight' } }) },
  { id: 'builtin-anime-neon-girl', name: 'Neon Anime Girl', builtIn: true, state: buildPresetState({ shape: 'torusKnot', columns: 240, charset: 'braille', crispGlyphs: true, palette: 'custom', customColorA: '#ff4da6', customColorB: '#48e5ff', backgroundColor: '#0a0210', contrast: 1.3, material: 'chrome', ...rot('xy', 0.55), effects: fx({ bloom: [true, 0.8], scanlines: [true, 0.35], chromaticAberration: [true, 0.3] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d8d', surface: 'pitch' } }) },
  { id: 'builtin-anime-sakura', name: 'Sakura Anime', builtIn: true, state: buildPresetState({ shape: 'flowerLotus', columns: 260, charset: 'detailed', crispGlyphs: true, palette: 'custom', customColorA: '#ff4d94', customColorB: '#ffd6e7', backgroundColor: '#12060d', contrast: 1.18, ...rot('y', 0.25), effects: fx({ bloom: [true, 0.65], vignette: [true, 0.4] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d8d', surface: 'obsidian' } }) },
  { id: 'builtin-anime-cyber-city', name: 'Cyber Anime City', builtIn: true, state: buildPresetState({ shape: 'hyperCube', columns: 300, charset: 'blocks', crispGlyphs: true, palette: 'cyberpunk', backgroundColor: '#05030b', contrast: 1.35, ...rot('xyz', 0.65), effects: fx({ bloom: [true, 0.7], scanlines: [true, 0.45], chromaticAberration: [true, 0.35], flicker: [true, 0.2] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'midnight' } }) },
  { id: 'builtin-anime-starry-sky', name: 'Starry Anime Sky', builtIn: true, state: buildPresetState({ shape: 'galaxy', columns: 300, charset: 'dots', crispGlyphs: true, palette: 'custom', customColorA: '#39ff9e', customColorB: '#a87bff', backgroundColor: '#020307', contrast: 1.25, ...rot('xz', 0.3), effects: fx({ bloom: [true, 0.55], vignette: [true, 0.5] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'pitch' } }) },
  { id: 'builtin-anime-spirit-fire', name: 'Spirit Fire', builtIn: true, state: buildPresetState({ shape: 'volcano', columns: 220, charset: 'blocks', crispGlyphs: true, palette: 'fire', backgroundColor: '#0a0100', contrast: 1.4, ...rot('y', 0.45), effects: fx({ bloom: [true, 0.75], flicker: [true, 0.35], posterize: [true, 0.3] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d4d', surface: 'pitch' } }) },
  { id: 'builtin-anime-ocean-spirit', name: 'Ocean Spirit', builtIn: true, state: buildPresetState({ shape: 'jellyfish', columns: 240, charset: 'braille', crispGlyphs: true, palette: 'ocean', backgroundColor: '#020810', contrast: 1.2, ...rot('yz', 0.3), effects: fx({ bloom: [true, 0.7], vignette: [true, 0.55], scanlines: [true, 0.2] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#3ee8ff', surface: 'midnight' } }) },
  { id: 'builtin-anime-cherry-blossom', name: 'Cherry Blossom Storm', builtIn: true, state: buildPresetState({ shape: 'snowflake', columns: 280, charset: 'detailed', crispGlyphs: true, palette: 'rose', backgroundColor: '#1a0612', contrast: 1.2, ...rot('xyz', 0.5), effects: fx({ bloom: [true, 0.6], vignette: [true, 0.45] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d8d', surface: 'obsidian' } }) },
  { id: 'builtin-anime-mecha', name: 'Anime Mecha Core', builtIn: true, state: buildPresetState({ shape: 'gyroscope', columns: 220, charset: 'hex', crispGlyphs: true, palette: 'custom', customColorA: '#39ff9e', customColorB: '#3ee8ff', backgroundColor: '#07080a', material: 'metal', contrast: 1.3, ...rot('xyz', 0.7), effects: fx({ bloom: [true, 0.55], scanlines: [true, 0.4], vignette: [true, 0.5] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'slate' } }) },
  { id: 'builtin-anime-dream', name: 'Dreamy Anime', builtIn: true, state: buildPresetState({ shape: 'mobius', columns: 240, charset: 'shades', crispGlyphs: true, palette: 'pastel', backgroundColor: '#0f051c', contrast: 1.15, ...rot('xyz', 0.35), effects: fx({ bloom: [true, 0.65], chromaticAberration: [true, 0.3], vignette: [true, 0.4] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#a87bff', surface: 'midnight' } }) },
  { id: 'builtin-anime-magic-circle', name: 'Magic Circle', builtIn: true, state: buildPresetState({ shape: 'crystal', columns: 260, charset: 'detailed', crispGlyphs: true, palette: 'emerald', material: 'glass', backgroundColor: '#02100a', contrast: 1.3, ...rot('z', 0.8), effects: fx({ bloom: [true, 0.7], vignette: [true, 0.5], chromaticAberration: [true, 0.25] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'obsidian' } }) },
  { id: 'builtin-anime-sunset', name: 'Anime Sunset', builtIn: true, state: buildPresetState({ shape: 'saturn', columns: 240, charset: 'detailed', crispGlyphs: true, palette: 'sunset', backgroundColor: '#0a0502', contrast: 1.25, ...rot('yz', 0.32), effects: fx({ bloom: [true, 0.65], vignette: [true, 0.5] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ffb020', surface: 'obsidian' } }) },
  { id: 'builtin-anime-glitch', name: 'Glitch Anime', builtIn: true, state: buildPresetState({ shape: 'cube', columns: 180, charset: 'binary', crispGlyphs: true, palette: 'custom', customColorA: '#00ffa3', customColorB: '#ffffff', backgroundColor: '#050709', contrast: 1.45, ...rot('xyz', 1.15), effects: fx({ chromaticAberration: [true, 0.65], flicker: [true, 0.35], scanlines: [true, 0.5], posterize: [true, 0.4] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#39ff9e', surface: 'pitch' } }) },
  { id: 'builtin-anime-void', name: 'Anime Void', builtIn: true, state: buildPresetState({ shape: 'blackHole', columns: 260, charset: 'braille', crispGlyphs: true, palette: 'magma', backgroundColor: '#050100', contrast: 1.35, ...rot('xyz', 0.6), effects: fx({ bloom: [true, 0.7], vignette: [true, 0.65], chromaticAberration: [true, 0.3] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff4d4d', surface: 'pitch' } }) },
  { id: 'builtin-anime-neon-lotus', name: 'Neon Lotus', builtIn: true, state: buildPresetState({ shape: 'flowerLotus', columns: 260, charset: 'blocks', crispGlyphs: true, palette: 'neon', backgroundColor: '#020406', contrast: 1.3, ...rot('y', 0.35), effects: fx({ bloom: [true, 0.75], scanlines: [true, 0.3], chromaticAberration: [true, 0.35] }), ui: { ...DEFAULT_ASCII_STATE.ui, accentColor: '#ff2a85', surface: 'midnight' } }) },
];

export function loadUserPresets(): AsciiPreset[] {
  try {
    const raw = localStorage.getItem(USER_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.name === 'string' && item.state)
      .map((item, idx) => ({
        id: typeof item.id === 'string' ? item.id : `user-${Date.now()}-${idx}`,
        name: String(item.name).slice(0, 48),
        builtIn: false,
        state: mergeSavedState(item.state),
      }));
  } catch {
    return [];
  }
}

export function saveUserPresets(presets: AsciiPreset[]): void {
  const userOnly = presets.filter((p) => !p.builtIn);
  try {
    localStorage.setItem(USER_PRESETS_KEY, JSON.stringify(userOnly));
  } catch {
    // Ignore storage errors
  }
}

export function parseImportedPresets(jsonText: string): AsciiPreset[] {
  const parsed = JSON.parse(jsonText) as unknown;
  const list = Array.isArray(parsed) ? parsed : [parsed];
  const valid: AsciiPreset[] = [];

  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.name === 'string' && rec.state && typeof rec.state === 'object') {
      valid.push({
        id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: rec.name.trim().slice(0, 48) || 'Imported Preset',
        builtIn: false,
        state: mergeSavedState(rec.state),
      });
    } else if (typeof rec.columns === 'number' || typeof rec.shape === 'string') {
      valid.push({
        id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: 'Imported Settings',
        builtIn: false,
        state: mergeSavedState(rec),
      });
    }
  }

  if (valid.length === 0) {
    throw new Error('No valid presets found in JSON file.');
  }
  return valid;
}

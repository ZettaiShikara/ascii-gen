import { CHARSET_IDS } from '../ascii/charsets';
import {
  ASCII_STATE_SCHEMA_VERSION,
  ANIMATED_SCENES,
  BUILTIN_SHAPES,
  DEFAULT_ASCII_STATE,
  WALLPAPER_FPS_OPTIONS,
  WALLPAPER_PRESETS,
  WALLPAPER_QUALITIES,
  type AsciiState,
  type CharsetId,
  type ColorChannel,
  type LumaMode,
  type MaterialMode,
  type PaletteId,
  type UiSurfaceId,
  type WallpaperPresetId,
  type WallpaperQuality,
} from './types';

const AUTOSAVE_KEY = 'ascii-gen:autosave:v1';
const WELCOME_KEY = 'ascii-gen:welcome-seen:v1';

export function cloneAsciiState(state: AsciiState): AsciiState {
  return {
    ...state,
    rotateAxes: { ...state.rotateAxes },
    lighting: { ...state.lighting },
    effects: {
      scanlines: { ...state.effects.scanlines },
      bloom: { ...state.effects.bloom },
      vignette: { ...state.effects.vignette },
      chromaticAberration: { ...state.effects.chromaticAberration },
      flicker: { ...state.effects.flicker },
      grain: { ...state.effects.grain },
      pixelate: { ...state.effects.pixelate },
      sepia: { ...state.effects.sepia },
      posterize: { ...state.effects.posterize },
      invert: { ...state.effects.invert },
      glitch: { ...state.effects.glitch },
      barrelDistortion: { ...state.effects.barrelDistortion },
      hueRotate: { ...state.effects.hueRotate },
      sharpen: { ...state.effects.sharpen },
      extraNoise: { ...state.effects.extraNoise },
      crtCurve: { ...state.effects.crtCurve },
    },
    wallpaper: { ...state.wallpaper },
    ui: { ...state.ui },
  };
}

function clampNum(val: unknown, fallback: number, min: number, max: number): number {
  return typeof val === 'number' && Number.isFinite(val)
    ? Math.min(max, Math.max(min, val))
    : fallback;
}

function safeHexColor(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
}

function isValidSurface(v: unknown): v is UiSurfaceId {
  return v === 'obsidian' || v === 'midnight' || v === 'slate' || v === 'pitch';
}

function isAllowedFps(v: unknown): v is number {
  return typeof v === 'number' && WALLPAPER_FPS_VALUES.includes(v);
}

function oneOf<T extends string>(v: unknown, values: readonly T[]): v is T {
  return typeof v === 'string' && (values as readonly string[]).includes(v);
}

const PALETTE_IDS: readonly PaletteId[] = [
  'matrix',
  'cyan',
  'amber',
  'cyberpunk',
  'original',
  'mono',
  'ocean',
  'sunset',
  'magma',
  'vaporwave',
  'emerald',
  'gold',
  'rose',
  'ice',
  'synthwave',
  'grayscale',
  'pastel',
  'neon',
  'fire',
  'forest',
  'custom',
];

const MATERIAL_MODES: readonly MaterialMode[] = [
  'standard',
  'toon',
  'chrome',
  'normals',
  'wireframe',
  'metal',
  'glass',
  'clay',
  'flat',
  'emissive',
];

const WALLPAPER_PRESET_IDS: readonly WallpaperPresetId[] = WALLPAPER_PRESETS.map((p) => p.id);
const WALLPAPER_QUALITY_IDS: readonly WallpaperQuality[] = WALLPAPER_QUALITIES.map((q) => q.id);
const WALLPAPER_FPS_VALUES: readonly number[] = WALLPAPER_FPS_OPTIONS.map((f) => f.value);
const BUILTIN_SHAPE_IDS = new Set(BUILTIN_SHAPES.map((shape) => shape.id));
const ANIMATED_SCENE_IDS = new Set(ANIMATED_SCENES.map((scene) => scene.id));

const LUMA_MODES = [
  'rec709', 'rec601', 'max', 'min', 'alpha', 'red', 'green', 'blue', 'average',
] as const;
const COLOR_CHANNELS = ['luma', 'red', 'green', 'blue', 'alpha', 'saturation'] as const;

/**
 * Safely merges a partial/untrusted saved state object with DEFAULT_ASCII_STATE.
 */
export function mergeSavedState(raw: unknown): AsciiState {
  const def = cloneAsciiState(DEFAULT_ASCII_STATE);
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Record<string, unknown>;

  const merged: AsciiState = {
    ...def,
    // Always emit current schema version; older saved states are merged with defaults above.
    schemaVersion: ASCII_STATE_SCHEMA_VERSION,
    sourceKind: obj.sourceKind === 'animated' ? 'animated' : 'shape',
    shape:
      typeof obj.shape === 'string' && BUILTIN_SHAPE_IDS.has(obj.shape)
        ? obj.shape
        : def.shape,
    animatedScene:
      typeof obj.animatedScene === 'string' && ANIMATED_SCENE_IDS.has(obj.animatedScene)
        ? obj.animatedScene
        : def.animatedScene,
    text3d: typeof obj.text3d === 'string' ? obj.text3d.slice(0, 32) : def.text3d,
    mediaMode: obj.mediaMode === 'relief' ? 'relief' : 'flat',
    reliefDepth: clampNum(obj.reliefDepth, def.reliefDepth, 0.1, 2.0),
    viewMode:
      obj.viewMode === 'raw' || obj.viewMode === 'split' ? obj.viewMode : 'ascii',
    splitPosition: clampNum(obj.splitPosition, def.splitPosition, 0.1, 0.9),
    columns: Math.round(clampNum(obj.columns, def.columns, 20, 800)),
    charset: oneOf<CharsetId>(obj.charset, CHARSET_IDS) ? obj.charset : def.charset,
    customCharset:
      typeof obj.customCharset === 'string' ? obj.customCharset.slice(0, 128) : def.customCharset,
    crispGlyphs: typeof obj.crispGlyphs === 'boolean' ? obj.crispGlyphs : def.crispGlyphs,
    invert: typeof obj.invert === 'boolean' ? obj.invert : def.invert,
    contrast: clampNum(obj.contrast, def.contrast, 0.4, 2.5),
    brightness: clampNum(obj.brightness, def.brightness, -0.6, 0.6),
    gamma: clampNum(obj.gamma, def.gamma, 0.3, 2.5),
    dithering:
      obj.dithering === 'bayer4' || obj.dithering === 'bayer8' || obj.dithering === 'noise'
        ? obj.dithering
        : 'none',
    ditherStrength: clampNum(obj.ditherStrength, def.ditherStrength, 0, 1),
    edgeDetection:
      typeof obj.edgeDetection === 'boolean' ? obj.edgeDetection : def.edgeDetection,
    edgeThreshold: clampNum(obj.edgeThreshold, def.edgeThreshold, 0.06, 0.7),
    edgeStrength: clampNum(obj.edgeStrength, def.edgeStrength, 0, 2),
    edgeColor: safeHexColor(obj.edgeColor, def.edgeColor),
    lumaMode: oneOf<LumaMode>(obj.lumaMode, LUMA_MODES) ? obj.lumaMode : def.lumaMode,
    colorChannel: oneOf<ColorChannel>(obj.colorChannel, COLOR_CHANNELS) ? obj.colorChannel : def.colorChannel,
    glyphScale: clampNum(obj.glyphScale, def.glyphScale, 0.4, 1.6),
    hue: clampNum(obj.hue, def.hue, -1, 1),
    saturation: clampNum(obj.saturation, def.saturation, 0, 3),
    blackPoint: clampNum(obj.blackPoint, def.blackPoint, 0, 0.5),
    whitePoint: clampNum(obj.whitePoint, def.whitePoint, 0.5, 1),
    fov: Math.round(clampNum(obj.fov, def.fov, 25, 75)),
    autoRotate: typeof obj.autoRotate === 'boolean' ? obj.autoRotate : def.autoRotate,
    autoRotateSpeed: clampNum(obj.autoRotateSpeed, def.autoRotateSpeed, -2, 2),
    desktopDrag: typeof obj.desktopDrag === 'boolean' ? obj.desktopDrag : def.desktopDrag,
    animationSpeed: clampNum(obj.animationSpeed, def.animationSpeed, 0.25, 3),
    palette: oneOf(obj.palette, PALETTE_IDS) ? obj.palette : def.palette,
    customColorA: safeHexColor(obj.customColorA, def.customColorA),
    customColorB: safeHexColor(obj.customColorB, def.customColorB),
    backgroundColor: safeHexColor(obj.backgroundColor, def.backgroundColor),
    transparentBg:
      typeof obj.transparentBg === 'boolean' ? obj.transparentBg : def.transparentBg,
    backgroundColorB: safeHexColor(obj.backgroundColorB, def.backgroundColorB),
    backgroundGradient: typeof obj.backgroundGradient === 'boolean' ? obj.backgroundGradient : def.backgroundGradient,
    temperature: clampNum(obj.temperature, def.temperature, -1, 1),
    tint: clampNum(obj.tint, def.tint, -1, 1),
    grayscale: clampNum(obj.grayscale, def.grayscale, 0, 1),
    originalBlend: clampNum(obj.originalBlend, def.originalBlend, 0, 1),
    paletteReverse: typeof obj.paletteReverse === 'boolean' ? obj.paletteReverse : def.paletteReverse,
    colorQuantization: clampNum(obj.colorQuantization, def.colorQuantization, 0, 1),
    colorDithering: typeof obj.colorDithering === 'boolean' ? obj.colorDithering : def.colorDithering,
    material: oneOf(obj.material, MATERIAL_MODES) ? obj.material : def.material,
  };

  if (obj.rotateAxes && typeof obj.rotateAxes === 'object') {
    const ra = obj.rotateAxes as Record<string, unknown>;
    merged.rotateAxes = {
      x: typeof ra.x === 'boolean' ? ra.x : def.rotateAxes.x,
      y: typeof ra.y === 'boolean' ? ra.y : def.rotateAxes.y,
      z: typeof ra.z === 'boolean' ? ra.z : def.rotateAxes.z,
    };
  }

  if (obj.lighting && typeof obj.lighting === 'object') {
    const lt = obj.lighting as Record<string, unknown>;
    merged.lighting = {
      keyIntensity: clampNum(lt.keyIntensity, def.lighting.keyIntensity, 0, 4),
      lightAngle: clampNum(lt.lightAngle, def.lighting.lightAngle, 0, 360),
      ambientLevel: clampNum(lt.ambientLevel, def.lighting.ambientLevel, 0, 1.5),
      rimIntensity: clampNum(lt.rimIntensity, def.lighting.rimIntensity, 0, 2.5),
      keyColor: safeHexColor(lt.keyColor, def.lighting.keyColor),
      ambientColor: safeHexColor(lt.ambientColor, def.lighting.ambientColor),
      rimColor: safeHexColor(lt.rimColor, def.lighting.rimColor),
      lightHeight: clampNum(lt.lightHeight, def.lighting.lightHeight, 0, 12),
    };
  }

  if (obj.effects && typeof obj.effects === 'object') {
    const fx = obj.effects as Record<string, unknown>;
    for (const key of [
      'scanlines',
      'bloom',
      'vignette',
      'chromaticAberration',
      'flicker',
      'grain',
      'pixelate',
      'sepia',
      'posterize',
      'invert',
      'glitch',
      'barrelDistortion',
      'hueRotate',
      'sharpen',
      'extraNoise',
      'crtCurve',
    ] as const) {
      const entry = fx[key];
      if (entry && typeof entry === 'object') {
        const rec = entry as Record<string, unknown>;
        merged.effects[key] = {
          enabled: typeof rec.enabled === 'boolean' ? rec.enabled : def.effects[key].enabled,
          strength: clampNum(rec.strength, def.effects[key].strength, 0, 1),
        };
      }
    }
  }

  if (obj.wallpaper && typeof obj.wallpaper === 'object') {
    const wp = obj.wallpaper as Record<string, unknown>;
    merged.wallpaper = {
      enabled: typeof wp.enabled === 'boolean' ? wp.enabled : def.wallpaper.enabled,
      preset: oneOf(wp.preset, WALLPAPER_PRESET_IDS) ? wp.preset : def.wallpaper.preset,
      width: Math.round(clampNum(wp.width, def.wallpaper.width, 320, 7680)),
      height: Math.round(clampNum(wp.height, def.wallpaper.height, 320, 7680)),
      showSafeZones:
        typeof wp.showSafeZones === 'boolean'
          ? wp.showSafeZones
          : def.wallpaper.showSafeZones,
      offsetX: clampNum(wp.offsetX, def.wallpaper.offsetX, -1, 1),
      offsetY: clampNum(wp.offsetY, def.wallpaper.offsetY, -1, 1),
      quality: oneOf(wp.quality, WALLPAPER_QUALITY_IDS) ? wp.quality : def.wallpaper.quality,
      fpsLimit: isAllowedFps(wp.fpsLimit) ? wp.fpsLimit : def.wallpaper.fpsLimit,
      paused: typeof wp.paused === 'boolean' ? wp.paused : def.wallpaper.paused,
      pauseOnBattery:
        typeof wp.pauseOnBattery === 'boolean'
          ? wp.pauseOnBattery
          : def.wallpaper.pauseOnBattery,
    };
  }

  if (obj.ui && typeof obj.ui === 'object') {
    const ui = obj.ui as Record<string, unknown>;
    merged.ui = {
      accentColor:
        typeof ui.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(ui.accentColor)
          ? ui.accentColor
          : def.ui.accentColor,
      surface: isValidSurface(ui.surface) ? ui.surface : def.ui.surface,
      showHud: typeof ui.showHud === 'boolean' ? ui.showHud : def.ui.showHud,
      showHints: typeof ui.showHints === 'boolean' ? ui.showHints : def.ui.showHints,
    };
  }

  return merged;
}

export function loadAutoSavedState(): AsciiState {
  try {
    const text = localStorage.getItem(AUTOSAVE_KEY);
    if (!text) return cloneAsciiState(DEFAULT_ASCII_STATE);
    return mergeSavedState(JSON.parse(text));
  } catch {
    return cloneAsciiState(DEFAULT_ASCII_STATE);
  }
}

export function saveAutoSavedState(state: AsciiState): void {
  try {
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function hasSeenWelcome(): boolean {
  try {
    return localStorage.getItem(WELCOME_KEY) === '1';
  } catch {
    return true;
  }
}

export function markWelcomeSeen(): void {
  try {
    localStorage.setItem(WELCOME_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createAsciiMaterial } from '../renderer/ascii/asciiShader';
import { resolveCharset } from '../renderer/ascii/charsets';
import { createGlyphAtlas } from '../renderer/ascii/glyphAtlas';
import { DITHER_INDEX, resolvePaletteColors } from '../renderer/ascii/palette';
import { createEffectsMaterial } from '../renderer/effects/effectsShader';
import { MaterialManager } from '../renderer/engine/materialManager';
import {
  createAnimatedScene,
  type AnimatedSceneController,
} from '../renderer/shapes/animatedScenes';
import { createAnimatedCanvasFromBuffer } from '../renderer/shapes/mediaSource';
import { createBuiltInShape } from '../renderer/shapes/shapeFactory';
import type {
  AnimatedSceneId,
  AsciiState,
  BuiltInShapeId,
  WallpaperQuality,
} from '../renderer/state/types';

interface LiveRuntimeSettings {
  quality: WallpaperQuality;
  fpsLimit: number;
  paused: boolean;
  autoRotate: boolean;
  autoRotateSpeed: number;
  rotateAxes: { x: boolean; y: boolean; z: boolean };
}

const QUALITY_SCALES: Record<WallpaperQuality, number> = {
  performance: 0.75,
  balanced: 1,
  high: 1.25,
  ultra: 1.5,
};

function normalizeQuality(value: unknown): WallpaperQuality {
  return value === 'performance' || value === 'balanced' || value === 'high' || value === 'ultra'
    ? value
    : 'balanced';
}

function normalizeFps(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(240, Math.round(value)))
    : 60;
}

interface LivePayload {
  state: AsciiState;
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  subjectRotation: [number, number, number];
  animation?: { playing: boolean; phase: number; speed: number };
  snapshot: {
    sourceKind: AsciiState['sourceKind'];
    shape: BuiltInShapeId;
    animatedScene?: AnimatedSceneId;
    text3d: string;
    customSceneJson?: Record<string, unknown>;
  };
}

declare global {
  interface Window {
    __ASCII_GEN_PAYLOAD__?: LivePayload;
  }
}

async function buildSubject(
  snapshot: LivePayload['snapshot'],
): Promise<{
  object: THREE.Object3D;
  tickMedia?: (dt: number) => void;
  setMediaSpeed?: (s: number) => void;
  seekMedia?: (phase01: number) => void;
}> {
  if (snapshot.sourceKind === 'shape' || !snapshot.customSceneJson) {
    return { object: createBuiltInShape(snapshot.shape, snapshot.text3d) };
  }

  const custom = snapshot.customSceneJson;
  if (typeof custom.imageDataUrl === 'string') {
    let tex: THREE.Texture | null = null;
    let tickMedia: ((dt: number) => void) | undefined;
    let setMediaSpeed: ((s: number) => void) | undefined;
    let seekMedia: ((phase01: number) => void) | undefined;
    let aspect = typeof custom.aspect === 'number' ? custom.aspect : 1;

    if (typeof custom.animatedDataUrl === 'string') {
      const m = /^data:([^;]+);base64,(.+)$/.exec(custom.animatedDataUrl);
      if (m) {
        try {
          const binStr = atob(m[2]);
          const buf = new Uint8Array(binStr.length);
          for (let i = 0; i < binStr.length; i++) buf[i] = binStr.charCodeAt(i);
          const ctrl = await createAnimatedCanvasFromBuffer(buf.buffer, m[1]);
          if (ctrl) {
            tex = ctrl.texture;
            aspect = ctrl.aspect;
            tickMedia = ctrl.update;
            setMediaSpeed = ctrl.setSpeed;
            seekMedia = ctrl.seekPhase;
          }
        } catch {
          // Fallback silently to still frame imageDataUrl
        }
      }
    }

    if (!tex) {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load embedded image.'));
        img.src = custom.imageDataUrl as string;
      });
      tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
    }

    const maxW = 3.2;
    const maxH = 2.4;
    let w = maxW;
    let h = w / Math.max(0.1, aspect);
    if (h > maxH) {
      h = maxH;
      w = h * aspect;
    }

    if (custom.mediaMode === 'relief') {
      const depth = typeof custom.reliefDepth === 'number' ? custom.reliefDepth : 0.75;
      const segX = Math.round(140 * Math.min(1.4, Math.max(0.7, aspect)));
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h, segX, 140),
        new THREE.MeshStandardMaterial({
          map: tex,
          displacementMap: tex,
          displacementScale: depth,
          roughness: 0.45,
          metalness: 0.08,
          side: THREE.DoubleSide,
        }),
      );
      mesh.position.z = -depth * 0.35;
      return { object: mesh, tickMedia, setMediaSpeed, seekMedia };
    }

    return {
      object: new THREE.Mesh(
        new THREE.PlaneGeometry(w, h, 1, 1),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }),
      ),
      tickMedia,
      setMediaSpeed,
      seekMedia,
    };
  }

  const loader = new THREE.ObjectLoader();
  return { object: loader.parse(custom) };
}

async function startLiveWallpaper(): Promise<void> {
  const payload = window.__ASCII_GEN_PAYLOAD__;
  if (!payload) return;

  try {
    await document.fonts.load('500 48px "JetBrains Mono"');
    await document.fonts.ready;
  } catch {
    // Fallback to system monospace if font API is unavailable
  }

  const { state } = payload;
  const width = Math.max(1, window.innerWidth);
  const height = Math.max(1, window.innerHeight);

  const initialAxes = state.rotateAxes ?? { x: false, y: true, z: false };
  let runtime: LiveRuntimeSettings = {
    quality: normalizeQuality(state.wallpaper?.quality),
    fpsLimit: normalizeFps(state.wallpaper?.fpsLimit),
    paused: state.wallpaper?.paused === true,
    autoRotate: state.autoRotate !== false,
    autoRotateSpeed:
      typeof state.autoRotateSpeed === 'number' && Number.isFinite(state.autoRotateSpeed)
        ? state.autoRotateSpeed
        : 0.65,
    rotateAxes: {
      x: initialAxes.x === true,
      y: initialAxes.y === true,
      z: initialAxes.z === true,
    },
  };

  const computePixelRatio = (): number => {
    const base = window.devicePixelRatio || 1;
    const scale = QUALITY_SCALES[runtime.quality] ?? 1;
    return Math.max(0.5, Math.min(2, base * scale));
  };

  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(computePixelRatio());
  renderer.setSize(width, height);
  renderer.setClearColor(0x000000, 0);
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(state.fov || 45, width / height, 0.1, 100);
  camera.position.set(...payload.cameraPosition);

  const ox = state.wallpaper.offsetX;
  const oy = state.wallpaper.offsetY;
  const applyOffset = (aspect: number) => {
    if (Math.abs(ox) > 0.001 || Math.abs(oy) > 0.001) {
      const fullH = 1000;
      const fullW = fullH * Math.max(0.1, aspect);
      camera.setViewOffset(fullW, fullH, -ox * fullW * 0.42, oy * fullH * 0.42, fullW, fullH);
    } else {
      camera.clearViewOffset();
    }
  };
  applyOffset(width / height);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.target.set(...payload.cameraTarget);
  controls.update();

  let dragging = false;
  controls.addEventListener('start', () => (dragging = true));
  controls.addEventListener('end', () => (dragging = false));

  // Desktop drag-to-rotate: the host window sits below the icons and cannot
  // receive mouse events, so the main process forwards drag deltas from a
  // low-level mouse hook. Orbit the camera around the current target.
  let desktopDragging = false;
  let desktopDragTimer = 0;
  const applyDesktopDrag = (dx: number, dy: number) => {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    desktopDragging = true;
    if (desktopDragTimer) window.clearTimeout(desktopDragTimer);
    desktopDragTimer = window.setTimeout(() => {
      desktopDragging = false;
      desktopDragTimer = 0;
    }, 1600);

    const offset = camera.position.clone().sub(controls.target);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    spherical.theta -= (dx / dpr) * 0.006;
    spherical.phi -= (dy / dpr) * 0.006;
    const minPhi = 0.08;
    const maxPhi = Math.PI - 0.08;
    spherical.phi = Math.max(minPhi, Math.min(maxPhi, spherical.phi));
    offset.setFromSpherical(spherical);
    camera.position.copy(controls.target).add(offset);
    camera.lookAt(controls.target);
    controls.update();
  };
  const endDesktopDrag = () => {
    if (desktopDragTimer) {
      window.clearTimeout(desktopDragTimer);
      desktopDragTimer = 0;
    }
    desktopDragging = false;
  };
  const desktopHost = (window as unknown as {
    asciiDesktopHost?: {
      onDrag?: (callback: (dx: number, dy: number) => void) => void;
      onDragEnd?: (callback: () => void) => void;
    };
  }).asciiDesktopHost;
  desktopHost?.onDrag?.(applyDesktopDrag);
  desktopHost?.onDragEnd?.(endDesktopDrag);

  const ambient = new THREE.AmbientLight(state.lighting.ambientColor ?? 0xffffff, state.lighting.ambientLevel);
  const keyLight = new THREE.DirectionalLight(state.lighting.keyColor ?? 0xffffff, state.lighting.keyIntensity);
  const rad = (state.lighting.lightAngle * Math.PI) / 180;
  keyLight.position.set(Math.cos(rad) * 6, state.lighting.lightHeight ?? 4.5, Math.sin(rad) * 6);
  const rimLight = new THREE.DirectionalLight(state.lighting.rimColor ?? 0x88ccff, state.lighting.rimIntensity ?? 0.7);
  rimLight.position.set(-4, -3, -2);
  scene.add(ambient, keyLight, rimLight);

  const subjectGroup = new THREE.Group();
  subjectGroup.rotation.set(...payload.subjectRotation);
  scene.add(subjectGroup);

  let animController: AnimatedSceneController | null = null;
  let tickMedia: ((dt: number) => void) | undefined;
  const animCfg = payload.animation ?? {
    playing: true,
    phase: 0,
    speed: state.animationSpeed ?? 1,
  };
  let animPhase = animCfg.phase;

  if (payload.snapshot.sourceKind === 'animated') {
    animController = createAnimatedScene(payload.snapshot.animatedScene ?? 'bloomingLotus');
    animController.update(animPhase);
    subjectGroup.add(animController.object);
  } else {
    const built = await buildSubject(payload.snapshot);
    built.setMediaSpeed?.(animCfg.speed);
    if (!animCfg.playing) built.seekMedia?.(animCfg.phase);
    tickMedia = built.tickMedia;
    subjectGroup.add(built.object);
  }

  const materialManager = new MaterialManager();
  materialManager.applyMode(subjectGroup, state.material, scene, renderer);

  const dpr = renderer.getPixelRatio();
  const rtW = Math.max(1, Math.floor(width * dpr));
  const rtH = Math.max(1, Math.floor(height * dpr));
  const rtOpts: THREE.RenderTargetOptions = {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: THREE.UnsignedByteType,
  };
  const sceneTarget = new THREE.WebGLRenderTarget(rtW, rtH, rtOpts);
  const asciiTarget = new THREE.WebGLRenderTarget(rtW, rtH, rtOpts);

  const ramp = resolveCharset(state.charset, state.customCharset);
  const atlas = createGlyphAtlas(ramp, Boolean(state.crispGlyphs));
  const postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const asciiMat = createAsciiMaterial();
  const au = asciiMat.uniforms;
  au.tScene.value = sceneTarget.texture;
  au.tAtlas.value = atlas.texture;
  au.uAtlasGrid.value.set(atlas.atlasCols, atlas.atlasRows);
  au.uRampCount.value = atlas.rampCount;
  au.uEdgeOffset.value = atlas.edgeOffset;
  au.uInvert.value = state.invert ? 1 : 0;
  au.uContrast.value = state.contrast;
  au.uBrightness.value = state.brightness;
  au.uGamma.value = state.gamma;
  au.uDitherMode.value = DITHER_INDEX[state.dithering] ?? 0;
  au.uDitherStrength.value = state.ditherStrength ?? 1;
  au.uEdgeDetection.value = state.edgeDetection ? 1 : 0;
  au.uEdgeThreshold.value = state.edgeThreshold;
  const LUMA_MODES = ['rec709','rec601','max','min','alpha','red','green','blue','average'];
  const COLOR_CHANNELS = ['luma','red','green','blue','alpha','saturation'];
  au.uLumaMode.value = Math.max(0, LUMA_MODES.indexOf(state.lumaMode ?? 'rec709'));
  au.uColorChannel.value = Math.max(0, COLOR_CHANNELS.indexOf(state.colorChannel ?? 'luma'));
  au.uEdgeStrength.value = state.edgeStrength ?? 1;
  (au.uEdgeColor.value as THREE.Color).set(state.edgeColor ?? '#ffffff');
  au.uGlyphScale.value = state.glyphScale ?? 1;
  au.uHue.value = state.hue ?? 0;
  au.uSaturation.value = state.saturation ?? 1;
  au.uBlackPoint.value = state.blackPoint ?? 0;
  au.uWhitePoint.value = state.whitePoint ?? 1;
  const pal = resolvePaletteColors(state.palette, state.customColorA, state.customColorB);
  au.uPaletteMode.value = pal.mode;
  (au.uColorA.value as THREE.Color).set(pal.colorA);
  (au.uColorB.value as THREE.Color).set(pal.colorB);
  (au.uBgColor.value as THREE.Color).set(state.backgroundColor);
  (au.uBgColorB.value as THREE.Color).set(state.backgroundColorB ?? state.backgroundColor);
  au.uBgGradient.value = state.backgroundGradient ? 1 : 0;
  au.uTemperature.value = state.temperature ?? 0;
  au.uTint.value = state.tint ?? 0;
  au.uGrayscale.value = state.grayscale ?? 0;
  au.uOriginalBlend.value = state.originalBlend ?? 0;
  au.uPaletteReverse.value = state.paletteReverse ? 1 : 0;
  au.uColorQuantization.value = state.colorQuantization ?? 0;
  au.uBgAlpha.value = state.transparentBg ? 0.0 : 1.0;

  const asciiScene = new THREE.Scene();
  asciiScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), asciiMat));

  const fxMat = createEffectsMaterial();
  const eu = fxMat.uniforms;
  eu.tAscii.value = asciiTarget.texture;
  eu.uResolution.value.set(rtW, rtH);
  eu.uTransparentBg.value = state.transparentBg ? 1 : 0;
  eu.uScanlinesEnabled.value = state.effects.scanlines.enabled ? 1 : 0;
  eu.uScanlinesStrength.value = state.effects.scanlines.strength;
  eu.uBloomEnabled.value = state.effects.bloom.enabled ? 1 : 0;
  eu.uBloomStrength.value = state.effects.bloom.strength;
  eu.uVignetteEnabled.value = state.effects.vignette.enabled ? 1 : 0;
  eu.uVignetteStrength.value = state.effects.vignette.strength;
  eu.uChromaticEnabled.value = state.effects.chromaticAberration.enabled ? 1 : 0;
  eu.uChromaticStrength.value = state.effects.chromaticAberration.strength;
  eu.uFlickerEnabled.value = state.effects.flicker.enabled ? 1 : 0;
  eu.uFlickerStrength.value = state.effects.flicker.strength;
  const fx = state.effects;
  eu.uGrainEnabled.value = fx.grain?.enabled ? 1 : 0;
  eu.uGrainStrength.value = fx.grain?.strength ?? 0.3;
  eu.uPixelateEnabled.value = fx.pixelate?.enabled ? 1 : 0;
  eu.uPixelateStrength.value = fx.pixelate?.strength ?? 0.4;
  eu.uSepiaEnabled.value = fx.sepia?.enabled ? 1 : 0;
  eu.uSepiaStrength.value = fx.sepia?.strength ?? 0.8;
  eu.uPosterizeEnabled.value = fx.posterize?.enabled ? 1 : 0;
  eu.uPosterizeStrength.value = fx.posterize?.strength ?? 0.5;
  eu.uInvertEnabled.value = fx.invert?.enabled ? 1 : 0;
  eu.uInvertStrength.value = fx.invert?.strength ?? 1;
  eu.uGlitchEnabled.value = fx.glitch?.enabled ? 1 : 0;
  eu.uGlitchStrength.value = fx.glitch?.strength ?? 0.4;
  eu.uBarrelEnabled.value = fx.barrelDistortion?.enabled ? 1 : 0;
  eu.uBarrelStrength.value = fx.barrelDistortion?.strength ?? 0.4;
  eu.uHueRotateEnabled.value = fx.hueRotate?.enabled ? 1 : 0;
  eu.uHueRotateStrength.value = fx.hueRotate?.strength ?? 0.5;
  eu.uSharpenEnabled.value = fx.sharpen?.enabled ? 1 : 0;
  eu.uSharpenStrength.value = fx.sharpen?.strength ?? 0.5;
  eu.uExtraNoiseEnabled.value = fx.extraNoise?.enabled ? 1 : 0;
  eu.uExtraNoiseStrength.value = fx.extraNoise?.strength ?? 0.4;
  eu.uCrtCurveEnabled.value = fx.crtCurve?.enabled ? 1 : 0;
  eu.uCrtCurveStrength.value = fx.crtCurve?.strength ?? 0.5;

  const fxScene = new THREE.Scene();
  fxScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fxMat));

  let frameInterval = runtime.fpsLimit > 0 ? 1000 / runtime.fpsLimit : 0;
  let needsRender = true;

  const updateSize = () => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const nextDpr = computePixelRatio();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    applyOffset(w / h);
    renderer.setPixelRatio(nextDpr);
    renderer.setSize(w, h);

    const rw = Math.max(1, Math.floor(w * nextDpr));
    const rh = Math.max(1, Math.floor(h * nextDpr));
    sceneTarget.setSize(rw, rh);
    asciiTarget.setSize(rw, rh);
    eu.uResolution.value.set(rw, rh);

    const cols = Math.min(800, Math.max(20, Math.round(state.columns)));
    const rows = Math.max(1, Math.round(cols * (h / w) * atlas.charAspect));
    au.uGrid.value.set(cols, rows);
    needsRender = true;
  };

  updateSize();
  window.addEventListener('resize', updateSize);

  // Live settings from the main process: quality, FPS cap, pause and motion.
  // The preload queues the last settings until this listener is attached.
  const desktopSettingsHost = (window as unknown as {
    asciiDesktopHost?: {
      onSettings?: (callback: (settings: Partial<LiveRuntimeSettings>) => void) => void;
    };
  }).asciiDesktopHost;
  desktopSettingsHost?.onSettings?.((next) => {
    if (!next || typeof next !== 'object') return;
    const previousQuality = runtime.quality;
    runtime = {
      quality: normalizeQuality(next.quality ?? runtime.quality),
      fpsLimit: normalizeFps(next.fpsLimit ?? runtime.fpsLimit),
      paused: typeof next.paused === 'boolean' ? next.paused : runtime.paused,
      autoRotate:
        typeof next.autoRotate === 'boolean' ? next.autoRotate : runtime.autoRotate,
      autoRotateSpeed:
        typeof next.autoRotateSpeed === 'number' && Number.isFinite(next.autoRotateSpeed)
          ? next.autoRotateSpeed
          : runtime.autoRotateSpeed,
      rotateAxes:
        next.rotateAxes && typeof next.rotateAxes === 'object'
          ? {
              x: next.rotateAxes.x === true,
              y: next.rotateAxes.y === true,
              z: next.rotateAxes.z === true,
            }
          : runtime.rotateAxes,
    };
    frameInterval = runtime.fpsLimit > 0 ? 1000 / runtime.fpsLimit : 0;
    if (runtime.quality !== previousQuality) updateSize();
    needsRender = true;
  });

  const start = performance.now();
  let last = start;
  let lastFrame = start;
  const tick = () => {
    requestAnimationFrame(tick);
    const now = performance.now();

    // Paused: keep the last rendered frame unless a resize/settings change
    // needs one more frame. This drops GPU usage to almost zero.
    if (runtime.paused && !needsRender) {
      last = now;
      return;
    }

    // FPS cap: keep the phase so 60 FPS stays stable on 120/144 Hz displays.
    if (frameInterval > 0) {
      const elapsed = now - lastFrame;
      if (elapsed < frameInterval) return;
      lastFrame = now - (elapsed % frameInterval);
    }
    needsRender = false;

    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;

    eu.uTime.value = (now - start) / 1000;

    if (animController) {
      if (animCfg.playing) {
        animPhase = (animPhase + (dt * animCfg.speed) / 4.5) % 1;
      }
      animController.update(animPhase);
    }
    if (tickMedia && animCfg.playing) {
      tickMedia(dt);
    }

    if (runtime.autoRotate && !dragging && !desktopDragging) {
      const step = dt * runtime.autoRotateSpeed;
      if (runtime.rotateAxes.x) subjectGroup.rotation.x += step;
      if (runtime.rotateAxes.y) subjectGroup.rotation.y += step;
      if (runtime.rotateAxes.z) subjectGroup.rotation.z += step;
    }

    controls.update();

    renderer.setRenderTarget(sceneTarget);
    renderer.clear();
    renderer.render(scene, camera);

    renderer.setRenderTarget(asciiTarget);
    renderer.clear();
    renderer.render(asciiScene, postCamera);

    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(fxScene, postCamera);
  };

  tick();
}

void startLiveWallpaper();

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createAsciiMaterial } from '../ascii/asciiShader';
import { resolveCharset } from '../ascii/charsets';
import { rgbaBufferToAsciiText } from '../ascii/cpuMapper';
import { createGlyphAtlas, type GlyphAtlasData } from '../ascii/glyphAtlas';
import { DITHER_INDEX, resolvePaletteColors } from '../ascii/palette';
import { createEffectsMaterial } from '../effects/effectsShader';
import {
  createAnimatedScene,
  type AnimatedSceneController,
} from '../shapes/animatedScenes';
import { disposeObject3D } from '../shapes/dispose';
import {
  buildMediaMesh,
  createMediaSource,
  createWebcamMediaSource,
  type ActiveMediaSource,
} from '../shapes/mediaSource';
import { isSupportedModelFile, loadModelFromBuffer, loadModelFromFile } from '../shapes/modelLoader';
import { createBuiltInShape } from '../shapes/shapeFactory';
import {
  ANIMATED_SCENES,
  type AnimatedSceneId,
  type AsciiState,
  type BuiltInShapeId,
} from '../state/types';
import { cloneAsciiState } from '../state/storage';
import { MaterialManager } from './materialManager';

export interface HudStats {
  fps: number;
  columns: number;
  rows: number;
  sourceLabel: string;
  animationPhase: number;
  animationPlaying: boolean;
  contextLost: boolean;
}

const VIEW_MODE_INDEX = {
  ascii: 0,
  raw: 1,
  split: 2,
} as const;

const MAX_OFFSCREEN_PIXELS = 35_000_000;

function clampOffscreenDimension(value: number, maxTextureSize: number): number {
  const finiteValue = Number.isFinite(value) ? value : 16;
  return Math.min(maxTextureSize, Math.max(16, Math.round(finiteValue)));
}

export class AsciiEngine {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;

  private readonly ambientLight: THREE.AmbientLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;

  private readonly asciiScene: THREE.Scene;
  private readonly postCamera: THREE.OrthographicCamera;
  private readonly asciiQuad: THREE.Mesh;
  private readonly asciiMaterial: THREE.ShaderMaterial;

  private readonly effectsScene: THREE.Scene;
  private readonly effectsQuad: THREE.Mesh;
  private readonly effectsMaterial: THREE.ShaderMaterial;

  private sceneTarget: THREE.WebGLRenderTarget;
  private asciiTarget: THREE.WebGLRenderTarget;
  private atlas: GlyphAtlasData;
  private subjectGroup: THREE.Group;
  private materialManager: MaterialManager;

  private activeMedia: ActiveMediaSource | null = null;
  private activeAnimated: AnimatedSceneController | null = null;
  private animationPhase = 0;
  private animationPlaying = true;
  private animationSpeed = 1.0;
  private manualAnimationPhase: number | null = null;
  private autoRotateSuppressed = false;
  private currentSourceLabel = 'Torus Knot';
  private isLoadedModel = false;

  private state: AsciiState;
  private isDragging = false;
  private animFrameId = 0;
  private startTime = performance.now();
  private lastTime = performance.now();
  private fpsFrames = 0;
  private fpsLastSample = performance.now();
  private currentGrid = { columns: 140, rows: 60 };
  private resizeObserver: ResizeObserver;
  private onHudUpdate?: (stats: HudStats) => void;
  private contextLost = false;

  private readonly defaultCameraPos = new THREE.Vector3(0, 0.35, 4.4);
  private readonly defaultTarget = new THREE.Vector3(0, 0, 0);

  private readonly handleVisibilityChange = (): void => {
    if (document.hidden) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = 0;
      return;
    }

    this.lastTime = performance.now();
    if (this.animFrameId === 0 && !this.contextLost) this.animate();
  };

  private readonly handleWebglContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
    cancelAnimationFrame(this.animFrameId);
    this.animFrameId = 0;
    this.emitHudNow(0);
  };

  private readonly handleWebglContextRestored = (): void => {
    this.contextLost = false;
    this.lastTime = performance.now();
    if (!document.hidden && this.animFrameId === 0) this.animate();
    this.emitHudNow(0);
  };

  constructor(
    container: HTMLElement,
    initialState: AsciiState,
    onHudUpdate?: (stats: HudStats) => void,
  ) {
    this.container = container;
    this.state = cloneAsciiState(initialState);
    this.animationSpeed = Math.min(3, Math.max(0.25, this.state.animationSpeed ?? 1.0));
    this.onHudUpdate = onHudUpdate;
    this.materialManager = new MaterialManager();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleWebglContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleWebglContextRestored);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.setClearColor(0x000000, 0);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(this.state.fov, width / height, 0.1, 100);
    this.camera.position.copy(this.defaultCameraPos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.copy(this.defaultTarget);

    this.controls.addEventListener('start', () => {
      this.isDragging = true;
    });
    this.controls.addEventListener('end', () => {
      this.isDragging = false;
    });

    this.ambientLight = new THREE.AmbientLight(0xffffff, this.state.lighting.ambientLevel);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xffffff, this.state.lighting.keyIntensity);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x88ccff, this.state.lighting.rimIntensity);
    this.rimLight.position.set(-4, -3, -2);
    this.scene.add(this.rimLight);

    this.subjectGroup = new THREE.Group();
    this.scene.add(this.subjectGroup);
    if (this.state.sourceKind === 'animated') {
      this.setAnimatedScene(this.state.animatedScene);
    } else {
      this.setBuiltInShape(this.state.shape, this.state.text3d);
    }

    const dpr = this.renderer.getPixelRatio();
    const rtWidth = Math.max(1, Math.floor(width * dpr));
    const rtHeight = Math.max(1, Math.floor(height * dpr));

    this.sceneTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
    });

    this.asciiTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
    });

    const ramp = resolveCharset(this.state.charset, this.state.customCharset);
    this.atlas = createGlyphAtlas(ramp, this.state.crispGlyphs);

    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.asciiMaterial = createAsciiMaterial();
    this.asciiMaterial.uniforms.tScene.value = this.sceneTarget.texture;
    this.asciiMaterial.uniforms.tAtlas.value = this.atlas.texture;

    this.asciiScene = new THREE.Scene();
    this.asciiQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.asciiMaterial);
    this.asciiScene.add(this.asciiQuad);

    this.effectsMaterial = createEffectsMaterial();
    this.effectsMaterial.uniforms.tAscii.value = this.asciiTarget.texture;
    this.effectsMaterial.uniforms.uResolution.value.set(rtWidth, rtHeight);

    this.effectsScene = new THREE.Scene();
    this.effectsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.effectsMaterial);
    this.effectsScene.add(this.effectsQuad);

    this.syncUniforms();
    this.updateGridDimensions(width, height);

    this.resizeObserver = new ResizeObserver(() => {
      this.handleResize();
    });
    this.resizeObserver.observe(this.container);

    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.handleVisibilityChange();
  }

  public setBuiltInShape(shape: BuiltInShapeId, text3d = this.state.text3d): void {
    this.teardownMedia();
    this.activeAnimated = null;
    this.manualAnimationPhase = null;
    this.animationPlaying = true;
    this.clearSubject(true);
    this.isLoadedModel = false;
    this.state.sourceKind = 'shape';
    this.state.shape = shape;
    this.state.text3d = text3d;

    const obj = createBuiltInShape(shape, text3d);
    this.subjectGroup.add(obj);
    this.materialManager.applyMode(
      this.subjectGroup,
      this.state.material,
      this.scene,
      this.renderer,
    );
    this.currentSourceLabel = shape === 'text3d' ? `3D Text "${text3d || 'ASCII'}"` : shape;
    this.emitHudNow(0);
  }

  public setAnimatedScene(sceneId: AnimatedSceneId): void {
    this.teardownMedia();
    this.clearSubject(true);
    this.isLoadedModel = false;
    this.state.sourceKind = 'animated';
    this.state.animatedScene = sceneId;
    this.manualAnimationPhase = null;
    this.animationPlaying = true;
    this.animationPhase = 0;

    const ctrl = createAnimatedScene(sceneId);
    this.activeAnimated = ctrl;
    this.subjectGroup.add(ctrl.object);
    this.materialManager.applyMode(
      this.subjectGroup,
      this.state.material,
      this.scene,
      this.renderer,
    );
    const meta = ANIMATED_SCENES.find((s) => s.id === sceneId);
    this.currentSourceLabel = meta ? meta.label : sceneId;
    this.emitHudNow(0);
  }

  public setAnimationPlaying(playing: boolean): void {
    this.animationPlaying = playing;
    if (this.activeMedia?.setPlaying) {
      this.activeMedia.setPlaying(playing);
    }
    if (playing) {
      this.manualAnimationPhase = null;
    }
  }

  public isAnimationPlaying(): boolean {
    if (this.activeMedia?.isAnimated && this.activeMedia.isPlaying) {
      return this.activeMedia.isPlaying() && this.manualAnimationPhase === null;
    }
    return this.animationPlaying && this.manualAnimationPhase === null;
  }

  public setAnimationSpeed(speed: number): void {
    this.animationSpeed = Math.min(3, Math.max(0.25, speed));
    this.state.animationSpeed = this.animationSpeed;
    this.activeMedia?.setSpeed?.(this.animationSpeed);
  }

  public getAnimationPhase(): number {
    if (this.activeMedia?.isAnimated && this.activeMedia.getPhase) {
      return this.activeMedia.getPhase();
    }
    return this.animationPhase;
  }

  public getManualAnimationPhase(): number | null {
    return this.manualAnimationPhase;
  }

  public getAnimationStateSnapshot(): { phase: number; manualPhase: number | null; playing: boolean } {
    return {
      phase: this.animationPhase,
      manualPhase: this.manualAnimationPhase,
      playing: this.animationPlaying,
    };
  }

  public restoreAnimationState(s: { phase: number; manualPhase: number | null; playing: boolean }): void {
    this.animationPhase = ((s.phase % 1) + 1) % 1;
    this.manualAnimationPhase = s.manualPhase;
    this.animationPlaying = s.playing;
    const target = this.manualAnimationPhase ?? this.animationPhase;
    this.activeAnimated?.update(target);
    void this.activeMedia?.seekPhase?.(target);
  }

  public setAutoRotateSuppressed(suppressed: boolean): void {
    this.autoRotateSuppressed = suppressed;
  }

  public getAnimationPlaybackSnapshot(): { playing: boolean; phase: number; speed: number } {
    return {
      playing: this.isAnimationPlaying(),
      phase: this.getAnimationPhase(),
      speed: this.animationSpeed,
    };
  }

  public setAnimationPhase(phase01: number | null): void {
    this.manualAnimationPhase = phase01;
    if (phase01 !== null) {
      this.animationPhase = ((phase01 % 1) + 1) % 1;
      this.activeAnimated?.update(this.animationPhase);
      void this.activeMedia?.seekPhase?.(this.animationPhase);
    }
  }

  public async seekAnimationPhase(phase01: number): Promise<void> {
    this.manualAnimationPhase = phase01;
    this.animationPhase = ((phase01 % 1) + 1) % 1;
    this.activeAnimated?.update(this.animationPhase);
    if (this.activeMedia?.seekPhase) {
      await this.activeMedia.seekPhase(this.animationPhase);
    }
  }

  public hasAnimatedMedia(): boolean {
    return Boolean(this.activeMedia?.isAnimated);
  }

  public async loadModelFile(file: File): Promise<string> {
    if (!isSupportedModelFile(file.name)) {
      throw new Error('Unsupported file. Please choose a .OBJ, .GLB, .GLTF, or .STL file.');
    }
    const result = await loadModelFromFile(file);
    return this.mountLoadedModel(result.object, result.name);
  }

  public async loadModelBuffer(buffer: ArrayBuffer, fileName: string): Promise<string> {
    if (!isSupportedModelFile(fileName)) {
      throw new Error('Unsupported file. Please choose a .OBJ, .GLB, .GLTF, or .STL file.');
    }
    const result = await loadModelFromBuffer(buffer, fileName);
    return this.mountLoadedModel(result.object, result.name);
  }

  private mountLoadedModel(object: THREE.Object3D, name: string): string {
    this.teardownMedia();
    this.activeAnimated = null;
    this.clearSubject(true);
    this.isLoadedModel = true;
    this.state.sourceKind = 'model';
    this.subjectGroup.add(object);
    this.materialManager.applyMode(
      this.subjectGroup,
      this.state.material,
      this.scene,
      this.renderer,
    );
    this.resetView();
    this.currentSourceLabel = name;
    this.emitHudNow(0);
    return name;
  }

  public async loadMediaFile(file: File): Promise<string> {
    const media = await createMediaSource(file);
    media.setSpeed?.(this.animationSpeed);
    this.applyActiveMedia(media);
    return media.label;
  }

  public async toggleWebcam(enable: boolean): Promise<boolean> {
    if (!enable) {
      if (this.activeMedia?.kind === 'webcam') {
        this.setBuiltInShape(this.state.shape, this.state.text3d);
      }
      return false;
    }

    const media = await createWebcamMediaSource();
    this.applyActiveMedia(media);
    return true;
  }

  public isWebcamActive(): boolean {
    return this.activeMedia?.kind === 'webcam';
  }

  private applyActiveMedia(media: ActiveMediaSource): void {
    this.teardownMedia();
    this.activeAnimated = null;
    this.clearSubject(true);
    this.isLoadedModel = false;
    this.activeMedia = media;
    this.state.sourceKind = media.kind;

    this.rebuildMediaMesh();
    this.subjectGroup.rotation.set(0, 0, 0);
    this.camera.position.set(0, 0, 3.6);
    this.controls.target.set(0, 0, 0);
    this.controls.update();

    this.currentSourceLabel = media.label;
    this.emitHudNow(0);
  }

  private rebuildMediaMesh(): void {
    if (!this.activeMedia) return;
    this.clearSubject(false);
    const mesh = buildMediaMesh(
      this.activeMedia,
      this.state.mediaMode,
      this.state.reliefDepth,
    );
    this.subjectGroup.add(mesh);
    this.materialManager.applyMode(
      this.subjectGroup,
      this.state.material,
      this.scene,
      this.renderer,
    );
  }

  private clearSubject(disposeTextures: boolean): void {
    this.materialManager.restoreAndForget(this.subjectGroup);
    for (const child of [...this.subjectGroup.children]) {
      this.subjectGroup.remove(child);
      disposeObject3D(child, disposeTextures);
    }
  }

  private teardownMedia(): void {
    if (this.activeMedia) {
      this.activeMedia.dispose();
      this.activeMedia = null;
    }
  }

  public updateState(next: AsciiState): void {
    const prevCharset = resolveCharset(this.state.charset, this.state.customCharset);
    const prevShape = this.state.shape;
    const prevText = this.state.text3d;
    const prevMediaMode = this.state.mediaMode;
    const prevReliefDepth = this.state.reliefDepth;
    const prevMaterial = this.state.material;
    const prevCrisp = this.state.crispGlyphs;
    const prevFov = this.state.fov;

    this.state = cloneAsciiState(next);
    this.animationSpeed = Math.min(3, Math.max(0.25, this.state.animationSpeed ?? 1.0));
    this.activeMedia?.setSpeed?.(this.animationSpeed);

    const nextCharset = resolveCharset(this.state.charset, this.state.customCharset);
    if (prevCharset !== nextCharset || prevCrisp !== this.state.crispGlyphs) {
      this.atlas.texture.dispose();
      this.atlas = createGlyphAtlas(nextCharset, this.state.crispGlyphs);
      this.asciiMaterial.uniforms.tAtlas.value = this.atlas.texture;
    }

    if (prevFov !== this.state.fov) {
      this.camera.fov = this.state.fov;
      this.camera.updateProjectionMatrix();
      this.applySubjectOffset(this.camera.aspect);
    }

    if (
      this.state.sourceKind === 'shape' &&
      !this.isLoadedModel &&
      !this.activeMedia &&
      (this.state.shape !== prevShape ||
        (this.state.shape === 'text3d' && this.state.text3d !== prevText))
    ) {
      this.setBuiltInShape(this.state.shape, this.state.text3d);
    } else if (
      this.activeMedia &&
      (this.state.mediaMode !== prevMediaMode || this.state.reliefDepth !== prevReliefDepth)
    ) {
      this.rebuildMediaMesh();
    } else if (this.state.material !== prevMaterial) {
      this.materialManager.applyMode(
        this.subjectGroup,
        this.state.material,
        this.scene,
        this.renderer,
      );
    }

    this.syncUniforms();
    this.updateGridDimensions(
      Math.max(1, this.container.clientWidth),
      Math.max(1, this.container.clientHeight),
    );
  }

  public resetView(): void {
    if (this.activeMedia) {
      this.camera.position.set(0, 0, 3.6);
    } else {
      this.camera.position.copy(this.defaultCameraPos);
    }
    this.controls.target.copy(this.defaultTarget);
    this.subjectGroup.rotation.set(0, 0, 0);
    this.controls.update();
  }

  private syncUniforms(): void {
    // Lighting
    const lt = this.state.lighting;
    this.ambientLight.intensity = lt.ambientLevel;
    this.ambientLight.color.set(lt.ambientColor);
    this.keyLight.intensity = lt.keyIntensity;
    this.keyLight.color.set(lt.keyColor);
    this.rimLight.intensity = lt.rimIntensity;
    this.rimLight.color.set(lt.rimColor);
    const rad = (lt.lightAngle * Math.PI) / 180;
    this.keyLight.position.set(Math.cos(rad) * 6, lt.lightHeight, Math.sin(rad) * 6);

    // ASCII shader uniforms
    const au = this.asciiMaterial.uniforms;
    au.uAtlasGrid.value.set(this.atlas.atlasCols, this.atlas.atlasRows);
    au.uRampCount.value = this.atlas.rampCount;
    au.uEdgeOffset.value = this.atlas.edgeOffset;
    au.uInvert.value = this.state.invert ? 1 : 0;
    au.uContrast.value = this.state.contrast;
    au.uBrightness.value = this.state.brightness;
    au.uGamma.value = this.state.gamma;
    au.uDitherMode.value = DITHER_INDEX[this.state.dithering] ?? 0;
    au.uDitherStrength.value = this.state.ditherStrength ?? 1;
    au.uEdgeDetection.value = this.state.edgeDetection ? 1 : 0;
    au.uEdgeThreshold.value = this.state.edgeThreshold;
    const LUMA_MODES = ['rec709','rec601','max','min','alpha','red','green','blue','average'];
    const COLOR_CHANNELS = ['luma','red','green','blue','alpha','saturation'];
    au.uLumaMode.value = Math.max(0, LUMA_MODES.indexOf(this.state.lumaMode ?? 'rec709'));
    au.uColorChannel.value = Math.max(0, COLOR_CHANNELS.indexOf(this.state.colorChannel ?? 'luma'));
    au.uEdgeStrength.value = this.state.edgeStrength ?? 1;
    (au.uEdgeColor.value as THREE.Color).set(this.state.edgeColor ?? '#ffffff');
    au.uGlyphScale.value = this.state.glyphScale ?? 1;
    au.uHue.value = this.state.hue ?? 0;
    au.uSaturation.value = this.state.saturation ?? 1;
    au.uBlackPoint.value = this.state.blackPoint ?? 0;
    au.uWhitePoint.value = this.state.whitePoint ?? 1;

    const pal = resolvePaletteColors(
      this.state.palette,
      this.state.customColorA,
      this.state.customColorB,
    );
    au.uPaletteMode.value = pal.mode;
    (au.uColorA.value as THREE.Color).set(pal.colorA);
    (au.uColorB.value as THREE.Color).set(pal.colorB);
    (au.uBgColor.value as THREE.Color).set(this.state.backgroundColor);
    (au.uBgColorB.value as THREE.Color).set(this.state.backgroundColorB ?? this.state.backgroundColor);
    au.uBgGradient.value = this.state.backgroundGradient ? 1 : 0;
    au.uTemperature.value = this.state.temperature ?? 0;
    au.uTint.value = this.state.tint ?? 0;
    au.uGrayscale.value = this.state.grayscale ?? 0;
    au.uOriginalBlend.value = this.state.originalBlend ?? 0;
    au.uPaletteReverse.value = this.state.paletteReverse ? 1 : 0;
    au.uColorQuantization.value = this.state.colorQuantization ?? 0;
    au.uColorDithering.value = this.state.colorDithering ? 1 : 0;
    au.uBgAlpha.value = this.state.transparentBg ? 0.0 : 1.0;

    au.uViewMode.value = VIEW_MODE_INDEX[this.state.viewMode];
    au.uSplitPos.value = this.state.splitPosition;
    (au.uAccentColor.value as THREE.Color).set(this.state.ui.accentColor);

    this.applySubjectOffset(this.camera.aspect);

    // Effects shader uniforms
    const eu = this.effectsMaterial.uniforms;
    const fx = this.state.effects;
    eu.uTransparentBg.value = this.state.transparentBg ? 1 : 0;
    eu.uScanlinesEnabled.value = fx.scanlines.enabled ? 1 : 0;
    eu.uScanlinesStrength.value = fx.scanlines.strength;
    eu.uBloomEnabled.value = fx.bloom.enabled ? 1 : 0;
    eu.uBloomStrength.value = fx.bloom.strength;
    eu.uVignetteEnabled.value = fx.vignette.enabled ? 1 : 0;
    eu.uVignetteStrength.value = fx.vignette.strength;
    eu.uChromaticEnabled.value = fx.chromaticAberration.enabled ? 1 : 0;
    eu.uChromaticStrength.value = fx.chromaticAberration.strength;
    eu.uFlickerEnabled.value = fx.flicker.enabled ? 1 : 0;
    eu.uFlickerStrength.value = fx.flicker.strength;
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
  }

  private applySubjectOffset(aspect: number): void {
    const ox = this.state.wallpaper.offsetX;
    const oy = this.state.wallpaper.offsetY;
    if (Math.abs(ox) > 0.001 || Math.abs(oy) > 0.001) {
      const fullH = 1000;
      const fullW = fullH * Math.max(0.1, aspect);
      this.camera.setViewOffset(
        fullW,
        fullH,
        -ox * fullW * 0.42,
        oy * fullH * 0.42,
        fullW,
        fullH,
      );
    } else {
      this.camera.clearViewOffset();
    }
  }

  private updateGridDimensions(width: number, height: number): void {
    const columns = Math.min(800, Math.max(20, Math.round(this.state.columns)));
    const rows = Math.max(
      1,
      Math.round(columns * (height / Math.max(1, width)) * this.atlas.charAspect),
    );
    this.currentGrid = { columns, rows };
    this.asciiMaterial.uniforms.uGrid.value.set(columns, rows);
  }

  private handleResize(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.applySubjectOffset(width / height);

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);

    const rtW = Math.max(1, Math.floor(width * dpr));
    const rtH = Math.max(1, Math.floor(height * dpr));
    this.sceneTarget.setSize(rtW, rtH);
    this.asciiTarget.setSize(rtW, rtH);
    this.effectsMaterial.uniforms.uResolution.value.set(rtW, rtH);

    this.updateGridDimensions(width, height);
  }

  private emitHudNow(fps: number): void {
    this.onHudUpdate?.({
      fps,
      columns: this.currentGrid.columns,
      rows: this.currentGrid.rows,
      sourceLabel: this.currentSourceLabel,
      animationPhase: this.getAnimationPhase(),
      animationPlaying: this.isAnimationPlaying(),
      contextLost: this.contextLost,
    });
  }

  private animate = (): void => {
    if (this.contextLost) {
      this.animFrameId = 0;
      return;
    }
    this.animFrameId = requestAnimationFrame(this.animate);

    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.1);
    this.lastTime = now;

    this.effectsMaterial.uniforms.uTime.value = (now - this.startTime) / 1000;

    if (this.activeAnimated && this.manualAnimationPhase === null) {
      if (this.animationPlaying) {
        this.animationPhase = (this.animationPhase + (dt * this.animationSpeed) / 4.5) % 1;
      }
      this.activeAnimated.update(this.animationPhase);
    }

    if (this.activeMedia?.update && this.manualAnimationPhase === null) {
      this.activeMedia.update(dt);
    }

    const allowRotate = !this.activeMedia || this.state.mediaMode === 'relief';
    if (allowRotate && this.state.autoRotate && !this.isDragging && !this.autoRotateSuppressed) {
      const step = dt * this.state.autoRotateSpeed;
      if (this.state.rotateAxes.x) this.subjectGroup.rotation.x += step;
      if (this.state.rotateAxes.y) this.subjectGroup.rotation.y += step;
      if (this.state.rotateAxes.z) this.subjectGroup.rotation.z += step;
    }

    this.controls.update();

    // Pass 1: 3D Scene -> sceneTarget
    this.renderer.setRenderTarget(this.sceneTarget);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);

    // Pass 2: ASCII Shader -> asciiTarget
    this.renderer.setRenderTarget(this.asciiTarget);
    this.renderer.clear();
    this.renderer.render(this.asciiScene, this.postCamera);

    // Pass 3: Post Effects -> Screen
    this.renderer.setRenderTarget(null);
    this.renderer.clear();
    this.renderer.render(this.effectsScene, this.postCamera);

    this.fpsFrames++;
    if (now - this.fpsLastSample >= 350) {
      const fps = Math.round((this.fpsFrames * 1000) / (now - this.fpsLastSample));
      this.fpsFrames = 0;
      this.fpsLastSample = now;
      this.emitHudNow(fps);
    }
  };

  public getGridSize(): { columns: number; rows: number } {
    return { ...this.currentGrid };
  }

  public getSubjectRotation(): { x: number; y: number; z: number } {
    return {
      x: this.subjectGroup.rotation.x,
      y: this.subjectGroup.rotation.y,
      z: this.subjectGroup.rotation.z,
    };
  }

  public getCameraSnapshot(): {
    position: [number, number, number];
    target: [number, number, number];
  } {
    return {
      position: [this.camera.position.x, this.camera.position.y, this.camera.position.z],
      target: [this.controls.target.x, this.controls.target.y, this.controls.target.z],
    };
  }

  public setSubjectRotation(x: number, y: number, z: number): void {
    this.subjectGroup.rotation.set(x, y, z);
  }

  public getSourceSnapshot(): {
    sourceKind: AsciiState['sourceKind'];
    shape: BuiltInShapeId;
    animatedScene: AnimatedSceneId;
    text3d: string;
    customSceneJson?: Record<string, unknown>;
  } {
    if (this.state.sourceKind === 'animated' && this.activeAnimated) {
      return {
        sourceKind: 'animated',
        shape: this.state.shape,
        animatedScene: this.state.animatedScene,
        text3d: this.state.text3d,
      };
    }

    if (this.state.sourceKind === 'shape' && !this.isLoadedModel && !this.activeMedia) {
      return {
        sourceKind: 'shape',
        shape: this.state.shape,
        animatedScene: this.state.animatedScene,
        text3d: this.state.text3d,
      };
    }

    if (this.activeMedia && this.activeMedia.texture.image) {
      const img = this.activeMedia.texture.image as
        | HTMLImageElement
        | HTMLVideoElement
        | HTMLCanvasElement;
      const w =
        'naturalWidth' in img
          ? img.naturalWidth
          : 'videoWidth' in img
            ? img.videoWidth
            : img.width || 512;
      const h =
        'naturalHeight' in img
          ? img.naturalHeight
          : 'videoHeight' in img
            ? img.videoHeight
            : img.height || 512;
      const c = document.createElement('canvas');
      c.width = Math.min(1024, Math.max(1, w));
      c.height = Math.min(1024, Math.max(1, h));
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, c.width, c.height);
        return {
          sourceKind: 'image',
          shape: this.state.shape,
          animatedScene: this.state.animatedScene,
          text3d: this.state.text3d,
          customSceneJson: {
            imageDataUrl: c.toDataURL('image/png'),
            animatedDataUrl: this.activeMedia.animatedDataUrl,
            aspect: this.activeMedia.aspect,
            mediaMode: this.state.mediaMode,
            reliefDepth: this.state.reliefDepth,
          },
        };
      }
    }

    this.materialManager.restoreAndForget(this.subjectGroup);
    const json = this.subjectGroup.toJSON();
    this.materialManager.applyMode(
      this.subjectGroup,
      this.state.material,
      this.scene,
      this.renderer,
    );
    return {
      sourceKind: 'model',
      shape: this.state.shape,
      animatedScene: this.state.animatedScene,
      text3d: this.state.text3d,
      customSceneJson: json as unknown as Record<string, unknown>,
    };
  }

  /**
   * Renders the full 3-pass ASCII+Effects pipeline offscreen at any resolution.
   * Returns top-down RGBA pixel bytes.
   */
  public renderOffscreenRgba(
    width: number,
    height: number,
    options: { forceOpaqueBg?: boolean; timeSeconds?: number } = {},
  ): Uint8Array {
    if (this.contextLost) {
      throw new Error('The graphics context is recovering. Try the export again in a moment.');
    }
    const maxTex = this.renderer.capabilities.maxTextureSize || 8192;
    const w = clampOffscreenDimension(width, maxTex);
    const h = clampOffscreenDimension(height, maxTex);
    if (w * h > MAX_OFFSCREEN_PIXELS) {
      throw new Error(
        `Export resolution ${w.toLocaleString()} × ${h.toLocaleString()} is too large. ` +
          `Reduce it to 35 megapixels or less to protect GPU and system memory.`,
      );
    }

    const prevTarget = this.renderer.getRenderTarget();
    const prevAspect = this.camera.aspect;
    const prevGrid = (this.asciiMaterial.uniforms.uGrid.value as THREE.Vector2).clone();
    const prevRes = (this.effectsMaterial.uniforms.uResolution.value as THREE.Vector2).clone();
    const prevBgAlpha = this.asciiMaterial.uniforms.uBgAlpha.value as number;
    const prevTransBg = this.effectsMaterial.uniforms.uTransparentBg.value as number;
    const prevTime = this.effectsMaterial.uniforms.uTime.value as number;

    const rtOpts: THREE.RenderTargetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
    };
    let offSceneTarget: THREE.WebGLRenderTarget | null = null;
    let offAsciiTarget: THREE.WebGLRenderTarget | null = null;
    let offFinalTarget: THREE.WebGLRenderTarget | null = null;

    try {
      // Allocate under the try/finally so partial GPU allocation failures still
      // dispose any render targets that were created successfully.
      offSceneTarget = new THREE.WebGLRenderTarget(w, h, rtOpts);
      offAsciiTarget = new THREE.WebGLRenderTarget(w, h, rtOpts);
      offFinalTarget = new THREE.WebGLRenderTarget(w, h, rtOpts);

      const columns = Math.min(800, Math.max(20, Math.round(this.state.columns)));
      const rows = Math.max(1, Math.round(columns * (h / w) * this.atlas.charAspect));

      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.applySubjectOffset(w / h);

      this.asciiMaterial.uniforms.tScene.value = offSceneTarget.texture;
      this.asciiMaterial.uniforms.uGrid.value.set(columns, rows);
      if (options.forceOpaqueBg) {
        this.asciiMaterial.uniforms.uBgAlpha.value = 1.0;
        this.effectsMaterial.uniforms.uTransparentBg.value = 0.0;
      }

      this.effectsMaterial.uniforms.tAscii.value = offAsciiTarget.texture;
      this.effectsMaterial.uniforms.uResolution.value.set(w, h);
      if (typeof options.timeSeconds === 'number') {
        this.effectsMaterial.uniforms.uTime.value = options.timeSeconds;
      }

      this.renderer.setRenderTarget(offSceneTarget);
      this.renderer.clear();
      this.renderer.render(this.scene, this.camera);

      this.renderer.setRenderTarget(offAsciiTarget);
      this.renderer.clear();
      this.renderer.render(this.asciiScene, this.postCamera);

      this.renderer.setRenderTarget(offFinalTarget);
      this.renderer.clear();
      this.renderer.render(this.effectsScene, this.postCamera);

      const raw = new Uint8Array(w * h * 4);
      this.renderer.readRenderTargetPixels(offFinalTarget, 0, 0, w, h, raw);

      // Flip in place so large exports need one full RGBA readback buffer, not two.
      const rowBytes = w * 4;
      const rowScratch = new Uint8Array(rowBytes);
      for (let y = 0; y < Math.floor(h / 2); y++) {
        const topStart = y * rowBytes;
        const bottomStart = (h - 1 - y) * rowBytes;
        rowScratch.set(raw.subarray(topStart, topStart + rowBytes));
        raw.copyWithin(topStart, bottomStart, bottomStart + rowBytes);
        raw.set(rowScratch, bottomStart);
      }
      return raw;
    } finally {
      this.camera.aspect = prevAspect;
      this.camera.updateProjectionMatrix();
      this.applySubjectOffset(prevAspect);
      this.asciiMaterial.uniforms.tScene.value = this.sceneTarget.texture;
      (this.asciiMaterial.uniforms.uGrid.value as THREE.Vector2).copy(prevGrid);
      this.asciiMaterial.uniforms.uBgAlpha.value = prevBgAlpha;
      this.effectsMaterial.uniforms.tAscii.value = this.asciiTarget.texture;
      (this.effectsMaterial.uniforms.uResolution.value as THREE.Vector2).copy(prevRes);
      this.effectsMaterial.uniforms.uTransparentBg.value = prevTransBg;
      this.effectsMaterial.uniforms.uTime.value = prevTime;
      this.renderer.setRenderTarget(prevTarget);

      offSceneTarget?.dispose();
      offAsciiTarget?.dispose();
      offFinalTarget?.dispose();
    }
  }

  public async renderOffscreenPngBytes(
    width: number,
    height: number,
    forceOpaqueBg = false,
  ): Promise<Uint8Array> {
    // Match renderOffscreenRgba's clamping/rounding so the buffer length matches w*h*4.
    const maxTex = this.renderer.capabilities.maxTextureSize || 8192;
    const w = clampOffscreenDimension(width, maxTex);
    const h = clampOffscreenDimension(height, maxTex);

    const rgba = this.renderOffscreenRgba(w, h, { forceOpaqueBg });
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not create 2D canvas for PNG export.');

    const imgData = new ImageData(new Uint8ClampedArray(rgba), w, h);
    ctx.putImageData(imgData, 0, 0);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encoding failed.'))), 'image/png');
    });
    return new Uint8Array(await blob.arrayBuffer());
  }

  /**
   * Captures the current scene as plain multiline ASCII text using the CPU mapper.
   */
  public captureAsciiText(): string {
    const { columns, rows } = this.currentGrid;
    const prevTarget = this.renderer.getRenderTarget();
    const target = new THREE.WebGLRenderTarget(columns, rows, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
    });

    try {
      this.renderer.setRenderTarget(target);
      this.renderer.clear();
      this.renderer.render(this.scene, this.camera);

      const pixels = new Uint8Array(columns * rows * 4);
      this.renderer.readRenderTargetPixels(target, 0, 0, columns, rows, pixels);

      const ramp = resolveCharset(this.state.charset, this.state.customCharset);
      return rgbaBufferToAsciiText(pixels, columns, rows, ramp, {
        flipY: true,
        invert: this.state.invert,
        contrast: this.state.contrast,
        brightness: this.state.brightness,
        gamma: this.state.gamma,
        dithering: this.state.dithering,
        ditherStrength: this.state.ditherStrength ?? 1,
      });
    } finally {
      this.renderer.setRenderTarget(prevTarget);
      target.dispose();
    }
  }

  public dispose(): void {
    cancelAnimationFrame(this.animFrameId);
    this.animFrameId = 0;
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleWebglContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleWebglContextRestored);
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.teardownMedia();
    this.clearSubject(true);
    this.materialManager.dispose();
    this.asciiQuad.geometry.dispose();
    this.effectsQuad.geometry.dispose();
    this.asciiMaterial.dispose();
    this.effectsMaterial.dispose();
    this.atlas.texture.dispose();
    this.sceneTarget.dispose();
    this.asciiTarget.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

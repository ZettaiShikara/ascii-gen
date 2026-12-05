import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { MaterialMode } from '../state/types';

function createToonGradientMap(): THREE.DataTexture {
  const colors = new Uint8Array([
    36, 36, 36, 255,
    105, 105, 105, 255,
    185, 185, 185, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(colors, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function getBaseColor(orig: THREE.Material | THREE.Material[]): THREE.Color {
  const first = Array.isArray(orig) ? orig[0] : orig;
  if (first && 'color' in first && first.color instanceof THREE.Color) {
    return first.color.clone();
  }
  return new THREE.Color(0xffffff);
}

function getBaseSide(orig: THREE.Material | THREE.Material[]): THREE.Side {
  const first = Array.isArray(orig) ? orig[0] : orig;
  return first ? first.side : THREE.FrontSide;
}

function getBaseMaps(orig: THREE.Material | THREE.Material[]): {
  map: THREE.Texture | null;
  displacementMap: THREE.Texture | null;
  displacementScale: number;
} {
  const first = Array.isArray(orig) ? orig[0] : orig;
  if (!first) return { map: null, displacementMap: null, displacementScale: 0 };
  const rec = first as unknown as Record<string, unknown>;
  return {
    map: rec.map instanceof THREE.Texture ? rec.map : null,
    displacementMap: rec.displacementMap instanceof THREE.Texture ? rec.displacementMap : null,
    displacementScale: typeof rec.displacementScale === 'number' ? rec.displacementScale : 0,
  };
}

export class MaterialManager {
  private originalMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  private overrideMaterials: THREE.Material[] = [];
  private readonly toonGradient: THREE.DataTexture;
  private chromeEnvTarget: THREE.WebGLRenderTarget | null = null;

  constructor() {
    this.toonGradient = createToonGradientMap();
  }

  public applyMode(
    root: THREE.Object3D,
    mode: MaterialMode,
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
  ): void {
    this.disposeOverrides();

    if (mode === 'chrome') {
      if (!this.chromeEnvTarget) {
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envScene = new RoomEnvironment();
        this.chromeEnvTarget = pmrem.fromScene(envScene, 0.04);
        envScene.dispose();
        pmrem.dispose();
      }
      scene.environment = this.chromeEnvTarget.texture;
    } else {
      scene.environment = null;
    }

    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;

      if (!this.originalMaterials.has(obj)) {
        this.originalMaterials.set(obj, obj.material);
      }
      const orig = this.originalMaterials.get(obj)!;

      if (mode === 'standard') {
        obj.material = orig;
        return;
      }

      const color = getBaseColor(orig);
      const side = getBaseSide(orig);
      const maps = getBaseMaps(orig);
      let next: THREE.Material | undefined;

      switch (mode) {
        case 'toon':
          next = new THREE.MeshToonMaterial({
            color,
            map: maps.map,
            displacementMap: maps.displacementMap,
            displacementScale: maps.displacementScale,
            gradientMap: this.toonGradient,
            side,
          });
          break;
        case 'chrome':
          next = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            displacementMap: maps.displacementMap,
            displacementScale: maps.displacementScale,
            metalness: 0.96,
            roughness: 0.07,
            envMapIntensity: 1.35,
            side,
          });
          break;
        case 'normals':
          next = new THREE.MeshNormalMaterial({
            displacementMap: maps.displacementMap,
            displacementScale: maps.displacementScale,
            side,
          });
          break;
        case 'wireframe':
          next = new THREE.MeshBasicMaterial({
            color,
            wireframe: true,
            side,
          });
          break;
        case 'metal':
          next = new THREE.MeshStandardMaterial({
            color,
            map: maps.map,
            displacementMap: maps.displacementMap,
            displacementScale: maps.displacementScale,
            metalness: 1.0,
            roughness: 0.18,
            side,
          });
          break;
        case 'glass':
          next = new THREE.MeshStandardMaterial({
            color,
            map: maps.map,
            displacementMap: maps.displacementMap,
            displacementScale: maps.displacementScale,
            metalness: 0.1,
            roughness: 0.04,
            transparent: true,
            opacity: 0.55,
            side: THREE.DoubleSide,
          });
          break;
        case 'clay':
          next = new THREE.MeshStandardMaterial({
            color,
            displacementMap: maps.displacementMap,
            displacementScale: maps.displacementScale,
            metalness: 0.0,
            roughness: 1.0,
            side,
          });
          break;
        case 'flat':
          next = new THREE.MeshStandardMaterial({
            color,
            map: maps.map,
            displacementMap: maps.displacementMap,
            displacementScale: maps.displacementScale,
            metalness: 0.0,
            roughness: 0.85,
            flatShading: true,
            side,
          });
          break;
        case 'emissive':
          next = new THREE.MeshStandardMaterial({
            color,
            map: maps.map,
            displacementMap: maps.displacementMap,
            displacementScale: maps.displacementScale,
            metalness: 0.0,
            roughness: 0.6,
            emissive: color,
            emissiveIntensity: 0.6,
            side,
          });
          break;
      }

      // Unknown material modes fall back to the original material.
      if (!next) {
        obj.material = orig;
        return;
      }

      this.overrideMaterials.push(next);
      obj.material = next;
    });
  }

  /**
   * Restores original materials onto meshes so disposeObject3D cleans them up properly.
   */
  public restoreAndForget(root: THREE.Object3D): void {
    this.disposeOverrides();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && this.originalMaterials.has(obj)) {
        obj.material = this.originalMaterials.get(obj)!;
        this.originalMaterials.delete(obj);
      }
    });
  }

  private disposeOverrides(): void {
    for (const mat of this.overrideMaterials) {
      mat.dispose();
    }
    this.overrideMaterials = [];
  }

  public dispose(): void {
    this.disposeOverrides();
    this.originalMaterials.clear();
    this.toonGradient.dispose();
    this.chromeEnvTarget?.dispose();
    this.chromeEnvTarget = null;
  }
}

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { normalizeObject3D } from './dispose';

export interface LoadedModelResult {
  object: THREE.Object3D;
  name: string;
}

const SUPPORTED_EXTENSIONS = new Set(['obj', 'glb', 'gltf', 'stl']);

export function isSupportedModelFile(fileName: string): boolean {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  return SUPPORTED_EXTENSIONS.has(ext);
}

/**
 * Loads an .OBJ, .GLB/.GLTF, or .STL file from an ArrayBuffer,
 * ensures normals/materials exist, and centers + scales it uniformly.
 */
export async function loadModelFromBuffer(
  buffer: ArrayBuffer,
  fileName: string,
): Promise<LoadedModelResult> {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  if (!SUPPORTED_EXTENSIONS.has(ext)) {
    throw new Error(`Unsupported 3D model format ".${ext}". Use .OBJ, .GLB, .GLTF, or .STL.`);
  }

  let root: THREE.Object3D;

  if (ext === 'obj') {
    const text = new TextDecoder().decode(buffer);
    const loader = new OBJLoader();
    root = loader.parse(text);
    root.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        if (!child.geometry.attributes.normal) {
          child.geometry.computeVertexNormals();
        }
        if (!child.material) {
          child.material = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.36,
            metalness: 0.2,
          });
        }
      }
    });
  } else if (ext === 'stl') {
    const loader = new STLLoader();
    const geometry = loader.parse(buffer);
    if (!geometry.attributes.normal) {
      geometry.computeVertexNormals();
    }
    const material = new THREE.MeshStandardMaterial({
      color: 0xeaf2fa,
      roughness: 0.34,
      metalness: 0.24,
    });
    root = new THREE.Mesh(geometry, material);
  } else {
    const loader = new GLTFLoader();
    const gltf = await loader.parseAsync(buffer, '');
    root = gltf.scene || new THREE.Group();
  }

  const normalized = normalizeObject3D(root, 2.6);
  normalized.name = fileName;
  return { object: normalized, name: fileName };
}

export async function loadModelFromFile(file: File): Promise<LoadedModelResult> {
  const buffer = await file.arrayBuffer();
  return loadModelFromBuffer(buffer, file.name);
}

import * as THREE from 'three';

const TEXTURE_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'alphaMap',
  'aoMap',
  'bumpMap',
  'displacementMap',
] as const;

function disposeMaterial(material: THREE.Material, disposeTextures: boolean): void {
  if (disposeTextures) {
    const matRecord = material as unknown as Record<string, unknown>;
    for (const key of TEXTURE_KEYS) {
      const tex = matRecord[key];
      if (tex instanceof THREE.Texture) {
        tex.dispose();
      }
    }
  }
  material.dispose();
}

/**
 * Recursively disposes all geometries, materials, and optionally textures in an Object3D.
 */
export function disposeObject3D(root: THREE.Object3D, disposeTextures = true): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
      obj.geometry?.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => disposeMaterial(m, disposeTextures));
      } else if (mat) {
        disposeMaterial(mat, disposeTextures);
      }
    }
  });
}

/**
 * Centers an Object3D at the origin and uniformly scales it to fit within targetSize.
 */
export function normalizeObject3D(root: THREE.Object3D, targetSize = 2.6): THREE.Object3D {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) {
    return root;
  }

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
  const scale = targetSize / maxDim;

  const wrapper = new THREE.Group();
  root.position.sub(center);
  wrapper.add(root);
  wrapper.scale.setScalar(scale);
  return wrapper;
}

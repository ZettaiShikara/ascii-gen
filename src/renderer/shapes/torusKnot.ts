import * as THREE from 'three';

export function createTorusKnotMesh(): THREE.Mesh {
  const geometry = new THREE.TorusKnotGeometry(1.0, 0.34, 180, 32);
  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.25,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'TorusKnot';
  return mesh;
}

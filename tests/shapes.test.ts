import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createAnimatedScene } from '../src/renderer/shapes/animatedScenes';
import { disposeObject3D, normalizeObject3D } from '../src/renderer/shapes/dispose';
import { isSupportedModelFile } from '../src/renderer/shapes/modelLoader';
import { createBuiltInShape } from '../src/renderer/shapes/shapeFactory';
import {
  ANIMATED_SCENES,
  BUILTIN_SHAPES,
  filterAnimatedScenes,
  filterBuiltInShapes,
} from '../src/renderer/state/types';

describe('3D shapes, search, and model helpers', () => {
  it('detects supported model extensions case-insensitively', () => {
    expect(isSupportedModelFile('robot.obj')).toBe(true);
    expect(isSupportedModelFile('helmet.GLB')).toBe(true);
    expect(isSupportedModelFile('scene.gltf')).toBe(true);
    expect(isSupportedModelFile('part.STL')).toBe(true);
    expect(isSupportedModelFile('photo.png')).toBe(false);
    expect(isSupportedModelFile('readme.txt')).toBe(false);
  });

  it('centers and scales an Object3D uniformly to targetSize', () => {
    const geo = new THREE.BoxGeometry(10, 4, 2);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
    mesh.position.set(12, -6, 8);

    const normalized = normalizeObject3D(mesh, 2.0);
    normalized.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(normalized);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    expect(center.x).toBeCloseTo(0, 4);
    expect(center.y).toBeCloseTo(0, 4);
    expect(center.z).toBeCloseTo(0, 4);
    expect(Math.max(size.x, size.y, size.z)).toBeCloseTo(2.0, 4);
  });

  it('creates and disposes all 116 built-in 3D shapes', () => {
    expect(BUILTIN_SHAPES.length).toBe(116);
    for (const meta of BUILTIN_SHAPES) {
      const obj = createBuiltInShape(meta.id, 'TEST');
      const box = new THREE.Box3().setFromObject(obj);
      expect(box.isEmpty()).toBe(false);
      disposeObject3D(obj);
    }
  });

  it('creates and animates all 112 animated scenes seamlessly', () => {
    expect(ANIMATED_SCENES.length).toBe(112);
    expect(new Set(ANIMATED_SCENES.map((s) => s.id)).size).toBe(112);
    for (const sceneMeta of ANIMATED_SCENES) {
      const controller = createAnimatedScene(sceneMeta.id);
      controller.update(0);
      controller.update(0.35);
      controller.update(0.75);
      controller.update(1);
      const box = new THREE.Box3().setFromObject(controller.object);
      expect(box.isEmpty()).toBe(false);
      disposeObject3D(controller.object);
    }
    expect(filterAnimatedScenes('', 'all').length).toBe(112);
    expect(filterAnimatedScenes('lotus', 'nature').map((s) => s.id)).toContain('bloomingLotus');
    expect(filterAnimatedScenes('pendulum', 'math').map((s) => s.id)).toContain('pendulumWave');
    expect(filterAnimatedScenes('nonexistent-xyz', 'all')).toEqual([]);
  });

  it('filters built-in shapes by search query and category', () => {
    expect(filterBuiltInShapes('', 'all').length).toBe(116);
    expect(filterBuiltInShapes('saturn', 'all').map((s) => s.id)).toEqual(['saturn']);
    expect(filterBuiltInShapes('', 'space').length).toBe(22);
    expect(filterBuiltInShapes('blade', 'art').map((s) => s.id)).toEqual(['sword']);
    expect(filterBuiltInShapes('nonexistent-xyz', 'all')).toEqual([]);
  });
});

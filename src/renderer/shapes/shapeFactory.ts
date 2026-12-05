import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { FontLoader, type FontData } from 'three/examples/jsm/loaders/FontLoader.js';
import helvetikerBoldJson from 'three/examples/fonts/helvetiker_bold.typeface.json';
import type { BuiltInShapeId } from '../state/types';
import { buildGeoSpaceShape } from './catalogGeoSpace';
import { buildTechNatureArtShape } from './catalogTechNatureArt';
import { normalizeObject3D } from './dispose';
import {
  createAtomModel,
  createCrown,
  createCyberSword,
  createGridGlobe,
  createGyroscope,
  createHeart,
  createHourglass,
  createLissajousKnot,
  createPineTree,
  createRobotHead,
  createRocket,
  createSaturn,
  createSciFiFighter,
  createSpiralGalaxy,
  createStar5,
  createUfo,
} from './extraShapes';
import { createTorusKnotMesh } from './torusKnot';

const fontLoader = new FontLoader();
const cachedFont = fontLoader.parse(helvetikerBoldJson as unknown as FontData);

function makeStandardMat(
  color = 0xffffff,
  options: Partial<THREE.MeshStandardMaterialParameters> = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.34,
    metalness: 0.22,
    ...options,
  });
}

function createMobiusStrip(): THREE.Mesh {
  const uSegs = 128;
  const vSegs = 20;
  const radius = 1.05;
  const halfWidth = 0.42;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= uSegs; i++) {
    const u = (i / uSegs) * Math.PI * 2;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    const cosHalf = Math.cos(u * 0.5);
    const sinHalf = Math.sin(u * 0.5);

    for (let j = 0; j <= vSegs; j++) {
      const v = (j / vSegs - 0.5) * 2 * halfWidth;
      const r = radius + v * cosHalf;
      positions.push(r * cosU, r * sinU, v * sinHalf);
      uvs.push(i / uSegs, j / vSegs);
    }
  }

  for (let i = 0; i < uSegs; i++) {
    for (let j = 0; j < vSegs; j++) {
      const a = i * (vSegs + 1) + j;
      const b = (i + 1) * (vSegs + 1) + j;
      const c = (i + 1) * (vSegs + 1) + (j + 1);
      const d = i * (vSegs + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const mesh = new THREE.Mesh(
    geometry,
    makeStandardMat(0xeef6ff, { side: THREE.DoubleSide, roughness: 0.3 }),
  );
  mesh.rotation.x = Math.PI * 0.28;
  return mesh;
}

function createDnaHelix(): THREE.Group {
  const group = new THREE.Group();
  const turns = 1.65;
  const height = 2.8;
  const radius = 0.65;
  const samples = 64;

  const ptsA: THREE.Vector3[] = [];
  const ptsB: THREE.Vector3[] = [];

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const angle = t * Math.PI * 2 * turns;
    const y = (t - 0.5) * height;
    ptsA.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
    ptsB.push(new THREE.Vector3(-Math.cos(angle) * radius, y, -Math.sin(angle) * radius));
  }

  const curveA = new THREE.CatmullRomCurve3(ptsA);
  const curveB = new THREE.CatmullRomCurve3(ptsB);

  const strandMatA = makeStandardMat(0x66e8ff, { roughness: 0.28 });
  const strandMatB = makeStandardMat(0x39ff9e, { roughness: 0.28 });
  const rungMat = makeStandardMat(0xdce7f3, { roughness: 0.42 });

  group.add(new THREE.Mesh(new THREE.TubeGeometry(curveA, 96, 0.085, 14, false), strandMatA));
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curveB, 96, 0.085, 14, false), strandMatB));

  const rungCount = 13;
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 1; i < rungCount; i++) {
    const t = i / rungCount;
    const a = curveA.getPoint(t);
    const b = curveB.getPoint(t);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const rungGeo = new THREE.CylinderGeometry(0.045, 0.045, len, 10);
    const rung = new THREE.Mesh(rungGeo, rungMat.clone());
    rung.position.addVectors(a, b).multiplyScalar(0.5);
    rung.quaternion.setFromUnitVectors(up, dir.normalize());
    group.add(rung);
  }

  group.rotation.z = 0.25;
  return group;
}

function createGear(): THREE.Group {
  const group = new THREE.Group();
  const teeth = 12;
  const outerR = 1.28;
  const rootR = 0.98;
  const holeR = 0.36;

  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const base = i * step;
    const a0 = base;
    const a1 = base + step * 0.18;
    const a2 = base + step * 0.3;
    const a3 = base + step * 0.56;
    const a4 = base + step * 0.68;

    const p0x = Math.cos(a0) * rootR;
    const p0y = Math.sin(a0) * rootR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);

    shape.lineTo(Math.cos(a1) * rootR, Math.sin(a1) * rootR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const gearGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  gearGeo.center();

  const gearMat = makeStandardMat(0xd5e2f0, { roughness: 0.25, metalness: 0.65 });
  group.add(new THREE.Mesh(gearGeo, gearMat));

  const collarGeo = new THREE.TorusGeometry(0.56, 0.06, 14, 48);
  const collarFront = new THREE.Mesh(collarGeo, gearMat.clone());
  collarFront.position.z = 0.2;
  const collarBack = new THREE.Mesh(collarGeo.clone(), gearMat.clone());
  collarBack.position.z = -0.2;
  group.add(collarFront, collarBack);

  return group;
}

function createCrystalCluster(): THREE.Object3D {
  const group = new THREE.Group();
  const specs = [
    { x: 0, z: 0, h: 1.75, r: 0.34, rx: 0.04, rz: 0.06, color: 0x8ef5ff },
    { x: -0.46, z: 0.18, h: 1.35, r: 0.26, rx: 0.22, rz: 0.38, color: 0x5ee6ff },
    { x: 0.44, z: 0.14, h: 1.25, r: 0.24, rx: 0.18, rz: -0.42, color: 0x6bffc6 },
    { x: 0.12, z: -0.44, h: 1.15, r: 0.23, rx: -0.42, rz: -0.1, color: 0x9ad8ff },
    { x: -0.24, z: -0.34, h: 0.95, r: 0.2, rx: -0.35, rz: 0.34, color: 0x72ffe0 },
    { x: 0.38, z: -0.28, h: 0.85, r: 0.18, rx: -0.28, rz: -0.48, color: 0xb8ecff },
    { x: -0.58, z: -0.1, h: 0.72, r: 0.16, rx: 0.05, rz: 0.64, color: 0x5de8c8 },
  ];

  for (const s of specs) {
    const crystal = new THREE.Group();
    const shaftH = s.h * 0.72;
    const tipH = s.h * 0.28;
    const mat = makeStandardMat(s.color, {
      roughness: 0.16,
      metalness: 0.18,
      flatShading: true,
    });

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(s.r * 0.9, s.r * 1.08, shaftH, 6),
      mat,
    );
    shaft.position.y = shaftH * 0.5;

    const tip = new THREE.Mesh(new THREE.ConeGeometry(s.r * 0.9, tipH, 6), mat.clone());
    tip.position.y = shaftH + tipH * 0.5;

    crystal.add(shaft, tip);
    crystal.position.set(s.x, -0.55, s.z);
    crystal.rotation.set(s.rx, 0, s.rz);
    group.add(crystal);
  }

  return normalizeObject3D(group, 2.5);
}

function createBlackHole(): THREE.Group {
  const group = new THREE.Group();

  // Event horizon core (pure dark)
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 48, 32),
    new THREE.MeshStandardMaterial({
      color: 0x030305,
      roughness: 1.0,
      metalness: 0.0,
    }),
  );
  group.add(core);

  // Photon ring around shadow
  const photonRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.66, 0.035, 16, 96),
    new THREE.MeshBasicMaterial({ color: 0xfff3d6 }),
  );
  group.add(photonRing);

  // Accretion disk with radial color falloff
  const diskGeo = new THREE.RingGeometry(0.7, 1.85, 96, 12);
  const pos = diskGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const innerColor = new THREE.Color(0xfff1c9);
  const midColor = new THREE.Color(0xff9436);
  const outerColor = new THREE.Color(0x882214);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i));
    const t = Math.min(1, Math.max(0, (r - 0.7) / (1.85 - 0.7)));
    if (t < 0.4) {
      tmp.lerpColors(innerColor, midColor, t / 0.4);
    } else {
      tmp.lerpColors(midColor, outerColor, (t - 0.4) / 0.6);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  diskGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const diskMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  const disk = new THREE.Mesh(diskGeo, diskMat);
  disk.rotation.x = Math.PI * 0.42;
  group.add(disk);

  // Gravitational lensing upper/lower halo ring
  const lensHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.76, 0.028, 16, 96),
    new THREE.MeshBasicMaterial({ color: 0xffb36b }),
  );
  lensHalo.rotation.y = Math.PI * 0.1;
  group.add(lensHalo);

  group.rotation.z = -0.18;
  group.rotation.x = 0.22;
  return group;
}

function createText3d(text: string): THREE.Object3D {
  const safeText = text.trim().slice(0, 32) || 'ASCII';
  const geometry = new TextGeometry(safeText, {
    font: cachedFont,
    size: 0.8,
    depth: 0.26,
    curveSegments: 8,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 3,
  });
  geometry.center();
  const mesh = new THREE.Mesh(geometry, makeStandardMat(0xffffff));
  return normalizeObject3D(mesh, 2.8);
}

/**
 * Builds a built-in 3D shape (see BUILTIN_SHAPES), centered and ready to add to the scene.
 */
export function createBuiltInShape(shapeId: BuiltInShapeId, text3d = 'ASCII'): THREE.Object3D {
  switch (shapeId) {
    case 'torusKnot':
      return createTorusKnotMesh();
    case 'sphere':
      return new THREE.Mesh(
        new THREE.SphereGeometry(1.28, 48, 32),
        makeStandardMat(0xffffff),
      );
    case 'cube':
      return new THREE.Mesh(
        new RoundedBoxGeometry(1.85, 1.85, 1.85, 4, 0.14),
        makeStandardMat(0xffffff),
      );
    case 'torus':
      return new THREE.Mesh(
        new THREE.TorusGeometry(1.0, 0.42, 32, 80),
        makeStandardMat(0xffffff),
      );
    case 'icosahedron':
      return new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.38, 0),
        makeStandardMat(0xffffff, { flatShading: true }),
      );
    case 'octahedron':
      return new THREE.Mesh(
        new THREE.OctahedronGeometry(1.4, 0),
        makeStandardMat(0xffffff, { flatShading: true }),
      );
    case 'dodecahedron':
      return new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.34, 0),
        makeStandardMat(0xffffff, { flatShading: true }),
      );
    case 'pyramid':
      return new THREE.Mesh(
        new THREE.ConeGeometry(1.35, 1.85, 4),
        makeStandardMat(0xffffff, { flatShading: true }),
      );
    case 'mobius':
      return createMobiusStrip();
    case 'lissajous':
      return createLissajousKnot();
    case 'dna':
      return createDnaHelix();
    case 'gear':
      return createGear();
    case 'crystal':
      return createCrystalCluster();
    case 'blackHole':
      return createBlackHole();
    case 'text3d':
      return createText3d(text3d);
    case 'gyroscope':
      return createGyroscope();
    case 'atom':
      return createAtomModel();
    case 'saturn':
      return createSaturn();
    case 'rocket':
      return createRocket();
    case 'spaceship':
      return createSciFiFighter();
    case 'ufo':
      return createUfo();
    case 'gridGlobe':
      return createGridGlobe();
    case 'hourglass':
      return createHourglass();
    case 'crown':
      return createCrown();
    case 'sword':
      return createCyberSword();
    case 'heart':
      return createHeart();
    case 'star':
      return createStar5();
    case 'galaxy':
      return createSpiralGalaxy();
    case 'pineTree':
      return createPineTree();
    case 'robotHead':
      return createRobotHead();
    default: {
      const fromGeoSpace = buildGeoSpaceShape(shapeId);
      if (fromGeoSpace) return fromGeoSpace;
      const fromTechNatureArt = buildTechNatureArtShape(shapeId);
      if (fromTechNatureArt) return fromTechNatureArt;
      return createTorusKnotMesh();
    }
  }
}

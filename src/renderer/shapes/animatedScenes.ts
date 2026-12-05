import * as THREE from 'three';
import type { AnimatedSceneId } from '../state/types';
import { createCatalogAnimatedScene } from './animatedCatalog';

export interface AnimatedSceneController {
  object: THREE.Group;
  update: (phase01: number) => void;
}

export function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * Math.min(1, Math.max(0, t))) - 1) / 2;
}

export function smoothWindow(phase: number, start: number, end: number): number {
  if (phase <= start) return 0;
  if (phase >= end) return 1;
  return easeInOutSine((phase - start) / (end - start));
}

/**
 * Symmetric bloom envelope: 0 (bud) -> 1 (full bloom) -> 0 (bud) over phase in [0..1].
 */
export function bloomEnvelope(phase: number, stagger = 0): number {
  const p = ((phase % 1) + 1) % 1;
  // Open from 0.05..0.52, hold lushly, close gently 0.62..0.96
  const openStart = 0.04 + stagger * 0.14;
  const openEnd = 0.44 + stagger * 0.14;
  const closeStart = 0.60 + (1 - stagger) * 0.08;
  const closeEnd = 0.96;

  if (p < openStart) return 0;
  if (p < openEnd) return easeInOutSine((p - openStart) / (openEnd - openStart));
  if (p < closeStart) return 1;
  if (p < closeEnd) return 1 - easeInOutSine((p - closeStart) / (closeEnd - closeStart));
  return 0;
}

export function createCurvedPetalGeometry(length: number, width: number, cupDepth: number): THREE.BufferGeometry {
  const segU = 10;
  const segV = 14;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 = base, 1 = tip
    // Tapered organic lotus petal silhouette
    const profile = Math.sin(Math.pow(v, 0.72) * Math.PI);
    const halfW = width * 0.5 * profile;
    const y = v * length;
    const forwardCurve = Math.sin(v * Math.PI) * cupDepth - v * v * cupDepth * 0.45;

    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU - 0.5) * 2; // -1..1
      const x = u * halfW;
      // Cupped cross-section so light catches the petal ridge beautifully
      const cupZ = (1 - u * u) * cupDepth * 0.65 * Math.sin(v * Math.PI);
      positions.push(x, y, forwardCurve + cupZ);
      uvs.push(iu / segU, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createBloomingLotus(): AnimatedSceneController {
  const root = new THREE.Group();
  const flower = new THREE.Group();
  flower.position.y = -0.35;
  root.add(flower);

  // Subtle floating water ripple rings beneath the flower
  const rippleMat = new THREE.MeshStandardMaterial({
    color: 0x3ee8ff,
    roughness: 0.25,
    metalness: 0.3,
  });
  const ripples: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.018, 10, 72),
      rippleMat.clone(),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.22;
    flower.add(ring);
    ripples.push(ring);
  }

  // Stem & receptacle base
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.08, 0.55, 16),
    new THREE.MeshStandardMaterial({ color: 0x3ad98b, roughness: 0.5 }),
  );
  stem.position.y = -0.3;
  flower.add(stem);

  const corePod = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 24, 18),
    new THREE.MeshStandardMaterial({
      color: 0xffe484,
      emissive: 0xffb700,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    }),
  );
  corePod.scale.set(1, 0.72, 1);
  corePod.position.y = 0.08;
  flower.add(corePod);

  // 3 tiers of curved petals (outer sepals -> mid petals -> inner petals)
  interface PetalRef {
    pivot: THREE.Group;
    tier: number;
    closedTilt: number;
    openTilt: number;
    phaseOffset: number;
  }
  const petals: PetalRef[] = [];

  const tierConfigs = [
    { count: 10, radius: 0.22, length: 1.38, width: 0.56, cup: 0.24, closed: 0.28, open: 1.32, color: 0xff4d94 },
    { count: 10, radius: 0.17, length: 1.24, width: 0.48, cup: 0.22, closed: 0.18, open: 0.96, color: 0xff82b8 },
    { count: 8,  radius: 0.12, length: 1.05, width: 0.38, cup: 0.18, closed: 0.08, open: 0.58, color: 0xffcce2 },
  ];

  tierConfigs.forEach((cfg, tierIdx) => {
    const geo = createCurvedPetalGeometry(cfg.length, cfg.width, cfg.cup);
    const mat = new THREE.MeshStandardMaterial({
      color: cfg.color,
      emissive: cfg.color,
      emissiveIntensity: 0.26,
      roughness: 0.24,
      metalness: 0.12,
      side: THREE.DoubleSide,
    });

    for (let i = 0; i < cfg.count; i++) {
      const yaw = (i / cfg.count) * Math.PI * 2 + tierIdx * 0.32;
      const radialWrap = new THREE.Group();
      radialWrap.rotation.y = yaw;

      const pivot = new THREE.Group();
      pivot.position.set(0, 0.02 + tierIdx * 0.03, cfg.radius);

      const mesh = new THREE.Mesh(geo, mat.clone());
      pivot.add(mesh);
      radialWrap.add(pivot);
      flower.add(radialWrap);

      petals.push({
        pivot,
        tier: tierIdx,
        closedTilt: cfg.closed,
        openTilt: cfg.open,
        phaseOffset: tierIdx * 0.26 + (i % 2) * 0.04,
      });
    }
  });

  // Glowing stamen filaments & tips inside the heart
  const stamens: { pivot: THREE.Group; baseTilt: number }[] = [];
  const stamenGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.58, 8);
  stamenGeo.translate(0, 0.29, 0);
  const tipGeo = new THREE.SphereGeometry(0.038, 10, 8);
  const stamenMat = new THREE.MeshStandardMaterial({ color: 0xffe999, emissive: 0x553800 });

  for (let i = 0; i < 14; i++) {
    const yaw = (i / 14) * Math.PI * 2;
    const wrap = new THREE.Group();
    wrap.rotation.y = yaw;
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.08, 0.11);
    const stalk = new THREE.Mesh(stamenGeo, stamenMat.clone());
    const tip = new THREE.Mesh(tipGeo, new THREE.MeshBasicMaterial({ color: 0xfff5bd }));
    tip.position.y = 0.58;
    pivot.add(stalk, tip);
    wrap.add(pivot);
    flower.add(wrap);
    stamens.push({ pivot, baseTilt: 0.12 + (i % 2) * 0.08 });
  }

  // Rising bioluminescent pollen / firefly motes
  interface Mote {
    mesh: THREE.Mesh;
    radius: number;
    angleOffset: number;
    heightOffset: number;
    speed: number;
  }
  const motes: Mote[] = [];
  const moteGeo = new THREE.OctahedronGeometry(0.045, 0);
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(
      moteGeo,
      new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffe484 : 0xff9ad0 }),
    );
    flower.add(m);
    motes.push({
      mesh: m,
      radius: 0.28 + (i % 5) * 0.22,
      angleOffset: (i / 24) * Math.PI * 2,
      heightOffset: i / 24,
      speed: 1 + (i % 3),
    });
  }

  // Set pleasant initial presentation tilt
  root.rotation.x = 0.34;

  const update = (phase01: number) => {
    const p = ((phase01 % 1) + 1) % 1;
    const heartOpen = bloomEnvelope(p, 0.3);

    for (const pt of petals) {
      const env = bloomEnvelope(p, pt.phaseOffset);
      // Slight breathing wave even at peak bloom
      const breathe = Math.sin(p * Math.PI * 4 + pt.tier) * 0.035 * env;
      pt.pivot.rotation.x = pt.closedTilt + (pt.openTilt - pt.closedTilt) * env + breathe;
    }

    for (const st of stamens) {
      st.pivot.rotation.x = st.baseTilt + heartOpen * 0.36;
    }

    corePod.scale.setScalar(0.85 + heartOpen * 0.25);

    ripples.forEach((ring, idx) => {
      const rp = (p * 2 + idx / 3) % 1;
      const sc = 0.45 + rp * 1.15;
      ring.scale.setScalar(sc);
      const opacityFactor = Math.sin(rp * Math.PI);
      const m = ring.material as THREE.MeshStandardMaterial;
      m.opacity = opacityFactor;
      m.transparent = true;
    });

    for (const m of motes) {
      const mp = (p + m.heightOffset) % 1;
      const y = 0.15 + mp * 1.45;
      const ang = m.angleOffset + p * Math.PI * 2 * m.speed;
      const r = m.radius * (0.35 + heartOpen * 0.85) * (0.7 + mp * 0.45);
      m.mesh.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      const pop = Math.sin(mp * Math.PI) * (0.25 + heartOpen * 0.95);
      m.mesh.scale.setScalar(Math.max(0.01, pop));
    }

    // Gentle vertical float
    flower.position.y = -0.35 + Math.sin(p * Math.PI * 2) * 0.06;
  };

  update(0.32);
  return { object: root, update };
}

function createCosmicNova(): AnimatedSceneController {
  const root = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.45, 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  const shockwave = new THREE.Mesh(
    new THREE.TorusGeometry(1.0, 0.06, 16, 72),
    new THREE.MeshBasicMaterial({ color: 0x3ee8ff }),
  );
  shockwave.rotation.x = Math.PI * 0.42;

  const outerRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.2, 0.035, 12, 72),
    new THREE.MeshStandardMaterial({ color: 0xff62b0 }),
  );
  outerRing.rotation.x = -Math.PI * 0.32;
  root.add(core, shockwave, outerRing);

  const shards: { mesh: THREE.Mesh; dir: THREE.Vector3; speed: number }[] = [];
  const shardGeo = new THREE.OctahedronGeometry(0.08, 0);
  for (let i = 0; i < 36; i++) {
    const phi = Math.acos(1 - (2 * (i + 0.5)) / 36);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const dir = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta),
    );
    const m = new THREE.Mesh(
      shardGeo,
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xffa64d : 0x5eeeff }),
    );
    root.add(m);
    shards.push({ mesh: m, dir, speed: 0.7 + (i % 4) * 0.2 });
  }

  const update = (phase01: number) => {
    const p = ((phase01 % 1) + 1) % 1;
    const pulse = Math.sin(p * Math.PI);
    const collapse = 1 - Math.sin(p * Math.PI * 2) * 0.35;
    core.scale.setScalar(0.55 + pulse * 0.85 * collapse);
    core.rotation.y = p * Math.PI * 2;

    const ringScale = 0.25 + p * 1.45;
    shockwave.scale.setScalar(ringScale);
    outerRing.rotation.z = p * Math.PI * 2;

    for (const s of shards) {
      const dist = 0.25 + Math.sin(p * Math.PI) * 1.25 * s.speed;
      s.mesh.position.copy(s.dir).multiplyScalar(dist);
      s.mesh.scale.setScalar(0.4 + Math.sin(p * Math.PI) * 0.9);
    }
  };

  update(0.25);
  return { object: root, update };
}

function createKineticWave(): AnimatedSceneController {
  const root = new THREE.Group();
  const bars: { mesh: THREE.Mesh; ix: number; iz: number }[] = [];
  const boxGeo = new THREE.BoxGeometry(0.18, 0.75, 0.18);
  const grid = 7;

  for (let x = 0; x < grid; x++) {
    for (let z = 0; z < grid; z++) {
      const m = new THREE.Mesh(
        boxGeo,
        new THREE.MeshStandardMaterial({
          color: (x + z) % 2 === 0 ? 0x39ff9e : 0x3ee8ff,
          roughness: 0.28,
        }),
      );
      m.position.set((x - (grid - 1) / 2) * 0.34, 0, (z - (grid - 1) / 2) * 0.34);
      root.add(m);
      bars.push({ mesh: m, ix: x, iz: z });
    }
  }

  root.rotation.x = 0.45;
  root.rotation.y = 0.55;

  const update = (phase01: number) => {
    const a = phase01 * Math.PI * 2;
    for (const b of bars) {
      const dist = Math.hypot(b.ix - 3, b.iz - 3);
      const wave = Math.sin(a - dist * 0.9);
      b.mesh.position.y = wave * 0.42;
      b.mesh.scale.y = 0.45 + (wave * 0.5 + 0.5) * 1.1;
    }
  };

  update(0.2);
  return { object: root, update };
}

function createCyberPortal(): AnimatedSceneController {
  const root = new THREE.Group();
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const r = 1.25 - i * 0.2;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.045, 14, 6),
      new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0x3ee8ff : 0x39ff9e,
        flatShading: true,
        metalness: 0.55,
      }),
    );
    root.add(ring);
    rings.push(ring);
  }

  const iris = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 1),
    new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true }),
  );
  root.add(iris);

  const update = (phase01: number) => {
    const a = phase01 * Math.PI * 2;
    const open = smoothWindow(phase01 < 0.5 ? phase01 * 2 : (1 - phase01) * 2, 0, 1);
    rings.forEach((ring, i) => {
      ring.rotation.z = a * (i % 2 === 0 ? 1 : -1) * (i + 1);
      ring.rotation.x = Math.sin(a + i * 0.6) * 0.35 * (1 - open * 0.6);
      ring.position.z = (i - 2) * 0.16 * open;
    });
    iris.scale.setScalar(0.25 + open * 0.95);
    iris.rotation.y = a * 2;
  };

  update(0.3);
  return { object: root, update };
}

function createCrystalGrowth(): AnimatedSceneController {
  const root = new THREE.Group();
  const spires: { group: THREE.Group; maxScale: number; stagger: number }[] = [];
  const specs = [
    { x: 0, z: 0, h: 1.7, r: 0.32, rx: 0.02, rz: 0.04, col: 0x8ef5ff, st: 0 },
    { x: -0.45, z: 0.2, h: 1.3, r: 0.24, rx: 0.22, rz: 0.38, col: 0x5ee6ff, st: 0.1 },
    { x: 0.45, z: 0.15, h: 1.25, r: 0.23, rx: 0.18, rz: -0.4, col: 0x6bffc6, st: 0.15 },
    { x: 0.1, z: -0.45, h: 1.15, r: 0.22, rx: -0.4, rz: -0.1, col: 0x9ad8ff, st: 0.2 },
    { x: -0.25, z: -0.35, h: 0.95, r: 0.19, rx: -0.35, rz: 0.35, col: 0x72ffe0, st: 0.25 },
  ];

  for (const s of specs) {
    const cg = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: s.col, flatShading: true, roughness: 0.18 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(s.r * 0.88, s.r * 1.08, s.h * 0.72, 6), mat);
    shaft.position.y = s.h * 0.36;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(s.r * 0.88, s.h * 0.28, 6), mat.clone());
    tip.position.y = s.h * 0.86;
    cg.add(shaft, tip);
    cg.position.set(s.x, -0.75, s.z);
    cg.rotation.set(s.rx, 0, s.rz);
    root.add(cg);
    spires.push({ group: cg, maxScale: 1, stagger: s.st });
  }

  const update = (phase01: number) => {
    for (const sp of spires) {
      const env = 0.2 + 0.85 * bloomEnvelope(phase01, sp.stagger);
      sp.group.scale.set(0.65 + env * 0.35, env, 0.65 + env * 0.35);
    }
  };

  update(0.35);
  return { object: root, update };
}

function createJellySwim(): AnimatedSceneController {
  const root = new THREE.Group();
  const bell = new THREE.Mesh(
    new THREE.SphereGeometry(0.82, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0x62f2ff, roughness: 0.2 }),
  );
  root.add(bell);

  const tentacles: { mesh: THREE.Mesh; angle: number; idx: number }[] = [];
  const segGeo = new THREE.CylinderGeometry(0.032, 0.018, 1.4, 8);
  segGeo.translate(0, -0.7, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const t = new THREE.Mesh(segGeo, new THREE.MeshStandardMaterial({ color: 0x39ff9e }));
    t.position.set(Math.cos(a) * 0.42, 0.05, Math.sin(a) * 0.42);
    root.add(t);
    tentacles.push({ mesh: t, angle: a, idx: i });
  }

  const update = (phase01: number) => {
    const a = phase01 * Math.PI * 2;
    const pulse = Math.sin(a);
    bell.scale.set(1 + pulse * 0.14, 1 - pulse * 0.18, 1 + pulse * 0.14);
    root.position.y = Math.cos(a) * 0.22;

    for (const t of tentacles) {
      const sway = Math.sin(a - t.idx * 0.4) * 0.28;
      t.mesh.rotation.z = Math.cos(t.angle) * sway;
      t.mesh.rotation.x = Math.sin(t.angle) * sway;
    }
  };

  update(0.2);
  return { object: root, update };
}

export function createAnimatedScene(id: AnimatedSceneId): AnimatedSceneController {
  switch (id) {
    case 'bloomingLotus':
      return createBloomingLotus();
    case 'cosmicNova':
      return createCosmicNova();
    case 'kineticWave':
      return createKineticWave();
    case 'cyberPortal':
      return createCyberPortal();
    case 'crystalGrowth':
      return createCrystalGrowth();
    case 'jellySwim':
      return createJellySwim();
    default:
      return createCatalogAnimatedScene(id);
  }
}

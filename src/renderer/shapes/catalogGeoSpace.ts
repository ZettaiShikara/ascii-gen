import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { normalizeObject3D } from './dispose';

function mat(
  color = 0xffffff,
  options: Partial<THREE.MeshStandardMaterialParameters> = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.34,
    metalness: 0.24,
    ...options,
  });
}

function makeTube(pts: THREE.Vector3[], radius = 0.12, closed = false, color = 0xffffff): THREE.Object3D {
  const curve = new THREE.CatmullRomCurve3(pts, closed);
  const geo = new THREE.TubeGeometry(curve, Math.max(80, pts.length), radius, 14, closed);
  return normalizeObject3D(new THREE.Mesh(geo, mat(color)), 2.55);
}

export function buildGeoSpaceShape(id: string): THREE.Object3D | null {
  switch (id) {
    case 'tetrahedron':
      return normalizeObject3D(
        new THREE.Mesh(new THREE.TetrahedronGeometry(1.4, 0), mat(0xffffff, { flatShading: true })),
        2.5,
      );
    case 'cone':
      return normalizeObject3D(new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.0, 36), mat()), 2.45);
    case 'cylinder':
      return normalizeObject3D(
        new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 1.9, 36), mat()),
        2.4,
      );
    case 'capsule':
      return normalizeObject3D(
        new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 1.0, 16, 32), mat()),
        2.45,
      );
    case 'hexPrism':
      return normalizeObject3D(
        new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.8, 6), mat(0xffffff, { flatShading: true })),
        2.4,
      );
    case 'octPrism':
      return normalizeObject3D(
        new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.8, 8), mat(0xffffff, { flatShading: true })),
        2.4,
      );
    case 'bipyramid': {
      const g = new THREE.Group();
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.25, 6), mat(0x9eeeff, { flatShading: true }));
      top.position.y = 0.625;
      const bot = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.25, 6), mat(0x39ff9e, { flatShading: true }));
      bot.rotation.x = Math.PI;
      bot.position.y = -0.625;
      g.add(top, bot);
      return normalizeObject3D(g, 2.55);
    }
    case 'doubleCone': {
      const g = new THREE.Group();
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.2, 32), mat());
      c1.rotation.x = Math.PI;
      c1.position.y = 0.6;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.2, 32), mat());
      c2.position.y = -0.6;
      g.add(c1, c2);
      return normalizeObject3D(g, 2.5);
    }
    case 'twistedTower': {
      const g = new THREE.Group();
      const floors = 14;
      for (let i = 0; i < floors; i++) {
        const slab = new THREE.Mesh(
          new RoundedBoxGeometry(1.25 - i * 0.03, 0.16, 1.25 - i * 0.03, 2, 0.03),
          mat(0xdceeff, { roughness: 0.3 }),
        );
        slab.position.y = (i - floors * 0.5) * 0.2;
        slab.rotation.y = i * 0.16;
        g.add(slab);
      }
      return normalizeObject3D(g, 2.65);
    }
    case 'springHelix': {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 180; i++) {
        const t = i / 180;
        const a = t * Math.PI * 10;
        pts.push(new THREE.Vector3(Math.cos(a) * 0.75, (t - 0.5) * 2.4, Math.sin(a) * 0.75));
      }
      return makeTube(pts, 0.11, false, 0xd8ecff);
    }
    case 'doubleTorus': {
      const g = new THREE.Group();
      const t1 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.24, 24, 64), mat(0x3ee8ff));
      const t2 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.24, 24, 64), mat(0x39ff9e));
      t2.rotation.x = Math.PI / 2;
      g.add(t1, t2);
      return normalizeObject3D(g, 2.55);
    }
    case 'tripleRings': {
      const g = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const r = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.14, 20, 64), mat());
        if (i === 1) r.rotation.x = Math.PI / 2;
        if (i === 2) r.rotation.y = Math.PI / 2;
        g.add(r);
      }
      return normalizeObject3D(g, 2.5);
    }
    case 'chainLinks': {
      const g = new THREE.Group();
      for (let i = 0; i < 4; i++) {
        const link = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.12, 16, 40), mat(0xd0ddec, { metalness: 0.6 }));
        link.scale.x = 1.5;
        link.position.x = (i - 1.5) * 0.85;
        link.rotation.x = i % 2 === 0 ? 0.35 : Math.PI / 2 + 0.35;
        g.add(link);
      }
      return normalizeObject3D(g, 2.75);
    }
    case 'olympicRings': {
      const g = new THREE.Group();
      const coords = [
        [-1.1, 0.3],
        [0, 0.3],
        [1.1, 0.3],
        [-0.55, -0.3],
        [0.55, -0.3],
      ];
      coords.forEach(([x, y], i) => {
        const r = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.085, 16, 48), mat());
        r.position.set(x, y, (i % 2) * 0.08);
        g.add(r);
      });
      return normalizeObject3D(g, 2.8);
    }
    case 'geodesicDome': {
      const g = new THREE.Group();
      const solid = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.18, 2),
        mat(0x1f364d, { flatShading: true }),
      );
      const wire = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.22, 2),
        new THREE.MeshBasicMaterial({ color: 0x39ff9e, wireframe: true }),
      );
      g.add(solid, wire);
      return normalizeObject3D(g, 2.55);
    }
    case 'voxelCluster': {
      const g = new THREE.Group();
      const m = mat(0x9eeeff);
      const box = new THREE.BoxGeometry(0.46, 0.46, 0.46);
      for (let x = -1; x <= 1; x++) {
        for (let y = -1; y <= 1; y++) {
          for (let z = -1; z <= 1; z++) {
            if ((Math.abs(x) + Math.abs(y) + Math.abs(z)) % 2 === 0) {
              const c = new THREE.Mesh(box, m);
              c.position.set(x * 0.56, y * 0.56, z * 0.56);
              g.add(c);
            }
          }
        }
      }
      return normalizeObject3D(g, 2.45);
    }
    case 'spiralStairs': {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.6, 16), mat(0x8fa3b8));
      g.add(pole);
      for (let i = 0; i < 18; i++) {
        const angle = i * 0.42;
        const step = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.09, 0.34, 2, 0.02), mat());
        step.position.set(Math.cos(angle) * 0.52, (i - 8.5) * 0.14, Math.sin(angle) * 0.52);
        step.rotation.y = -angle;
        g.add(step);
      }
      return normalizeObject3D(g, 2.65);
    }
    case 'archGate': {
      const g = new THREE.Group();
      const colGeo = new THREE.CylinderGeometry(0.18, 0.22, 1.4, 16);
      const cL = new THREE.Mesh(colGeo, mat());
      cL.position.set(-0.85, -0.35, 0);
      const cR = new THREE.Mesh(colGeo.clone(), mat());
      cR.position.set(0.85, -0.35, 0);
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(0.85, 0.18, 18, 48, Math.PI),
        mat(),
      );
      arch.position.y = 0.35;
      const base = new THREE.Mesh(new RoundedBoxGeometry(2.3, 0.18, 0.65, 2, 0.03), mat());
      base.position.y = -1.1;
      g.add(cL, cR, arch, base);
      return normalizeObject3D(g, 2.6);
    }
    case 'obelisk': {
      const g = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 2.0, 4), mat(0xdce7f3, { flatShading: true }));
      shaft.rotation.y = Math.PI / 4;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.31, 0.45, 4), mat(0xffd36b, { flatShading: true }));
      tip.position.y = 1.225;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.25, 0.9), mat(0x9fb0c3));
      base.position.y = -1.12;
      g.add(shaft, tip, base);
      return normalizeObject3D(g, 2.65);
    }
    case 'hyperCube': {
      const g = new THREE.Group();
      const outer = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 1.6, 1.6),
        new THREE.MeshBasicMaterial({ color: 0x3ee8ff, wireframe: true }),
      );
      const inner = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.8, 0.8),
        mat(0x39ff9e, { roughness: 0.25 }),
      );
      const corners = [-1, 1];
      const strutMat = mat(0xd0e6ff);
      const up = new THREE.Vector3(0, 1, 0);
      for (const sx of corners) {
        for (const sy of corners) {
          for (const sz of corners) {
            const p0 = new THREE.Vector3(sx * 0.4, sy * 0.4, sz * 0.4);
            const p1 = new THREE.Vector3(sx * 0.8, sy * 0.8, sz * 0.8);
            const dir = new THREE.Vector3().subVectors(p1, p0);
            const strut = new THREE.Mesh(
              new THREE.CylinderGeometry(0.03, 0.03, dir.length(), 8),
              strutMat,
            );
            strut.position.addVectors(p0, p1).multiplyScalar(0.5);
            strut.quaternion.setFromUnitVectors(up, dir.normalize());
            g.add(strut);
          }
        }
      }
      g.add(outer, inner);
      return normalizeObject3D(g, 2.55);
    }
    case 'torusKnot23':
      return normalizeObject3D(
        new THREE.Mesh(new THREE.TorusKnotGeometry(0.95, 0.28, 160, 28, 2, 3), mat()),
        2.5,
      );
    case 'torusKnot35':
      return normalizeObject3D(
        new THREE.Mesh(new THREE.TorusKnotGeometry(0.95, 0.24, 180, 28, 3, 5), mat()),
        2.5,
      );
    case 'torusKnot47':
      return normalizeObject3D(
        new THREE.Mesh(new THREE.TorusKnotGeometry(0.95, 0.2, 200, 24, 4, 7), mat()),
        2.5,
      );
    case 'cinquefoilKnot':
      return normalizeObject3D(
        new THREE.Mesh(new THREE.TorusKnotGeometry(0.95, 0.22, 180, 28, 2, 5), mat()),
        2.5,
      );
    case 'figureEightKnot': {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 200; i++) {
        const t = (i / 200) * Math.PI * 2;
        pts.push(
          new THREE.Vector3(
            (2 + Math.cos(2 * t)) * Math.cos(3 * t),
            (2 + Math.cos(2 * t)) * Math.sin(3 * t),
            Math.sin(4 * t),
          ),
        );
      }
      return makeTube(pts, 0.28, true, 0xeef6ff);
    }
    case 'solenoidCoil': {
      const pts: THREE.Vector3[] = [];
      const R = 1.0;
      const r = 0.34;
      for (let i = 0; i <= 360; i++) {
        const t = (i / 360) * Math.PI * 2;
        const u = t * 14;
        pts.push(
          new THREE.Vector3(
            (R + r * Math.cos(u)) * Math.cos(t),
            r * Math.sin(u),
            (R + r * Math.cos(u)) * Math.sin(t),
          ),
        );
      }
      return makeTube(pts, 0.06, true, 0x72f5ff);
    }
    case 'kleinBottle': {
      const uSegs = 64;
      const vSegs = 28;
      const positions: number[] = [];
      const indices: number[] = [];
      for (let i = 0; i <= uSegs; i++) {
        const u = (i / uSegs) * Math.PI * 2;
        const cosU = Math.cos(u);
        const sinU = Math.sin(u);
        for (let j = 0; j <= vSegs; j++) {
          const v = (j / vSegs) * Math.PI * 2;
          const r = 4 * (1 - cosU / 2);
          let x: number;
          let y: number;
          if (u < Math.PI) {
            x = 6 * cosU * (1 + sinU) + r * cosU * Math.cos(v);
            y = 16 * sinU + r * sinU * Math.cos(v);
          } else {
            x = 6 * cosU * (1 + sinU) + r * Math.cos(v + Math.PI);
            y = 16 * sinU;
          }
          const z = r * Math.sin(v);
          positions.push(x, y, z);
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
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return normalizeObject3D(
        new THREE.Mesh(geo, mat(0xb8ecff, { side: THREE.DoubleSide })),
        2.6,
      );
    }
    case 'waveSurface': {
      const geo = new THREE.PlaneGeometry(2.6, 2.6, 56, 56);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const r = Math.hypot(x, y);
        pos.setZ(i, Math.cos(r * 4.2) * 0.36 * Math.exp(-r * 0.45));
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat(0x52f2ff, { side: THREE.DoubleSide }));
      mesh.rotation.x = -Math.PI * 0.35;
      return normalizeObject3D(mesh, 2.6);
    }

    // SPACE & SCI-FI
    case 'binaryStars': {
      const g = new THREE.Group();
      const s1 = new THREE.Mesh(new THREE.SphereGeometry(0.6, 32, 24), new THREE.MeshBasicMaterial({ color: 0xffd07b }));
      s1.position.x = -0.82;
      const s2 = new THREE.Mesh(new THREE.SphereGeometry(0.44, 32, 24), new THREE.MeshBasicMaterial({ color: 0x6ce8ff }));
      s2.position.x = 0.88;
      const bridge = new THREE.Mesh(
        new THREE.TorusGeometry(0.85, 0.04, 12, 64),
        new THREE.MeshBasicMaterial({ color: 0xffaa66 }),
      );
      bridge.rotation.x = Math.PI * 0.45;
      g.add(s1, s2, bridge);
      return normalizeObject3D(g, 2.65);
    }
    case 'pulsar': {
      const g = new THREE.Group();
      const star = new THREE.Mesh(new THREE.SphereGeometry(0.45, 32, 24), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      const jetMat = new THREE.MeshBasicMaterial({ color: 0x5eeeff });
      const j1 = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.55, 20), jetMat);
      j1.rotation.x = Math.PI;
      j1.position.y = 1.05;
      const j2 = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.55, 20), jetMat.clone());
      j2.position.y = -1.05;
      const mag1 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.03, 12, 64), mat(0x39ff9e));
      mag1.rotation.y = Math.PI * 0.25;
      const mag2 = mag1.clone();
      mag2.rotation.y = -Math.PI * 0.25;
      g.add(star, j1, j2, mag1, mag2);
      g.rotation.z = 0.35;
      return normalizeObject3D(g, 2.75);
    }
    case 'spaceStation': {
      const g = new THREE.Group();
      const hull = mat(0xd8e4f0, { metalness: 0.5 });
      const habRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.14, 18, 64), hull);
      habRing.rotation.x = Math.PI / 2;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.4, 20), hull.clone());
      g.add(habRing, hub);
      for (let i = 0; i < 4; i++) {
        const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 10), hull.clone());
        spoke.rotation.z = Math.PI / 2;
        spoke.rotation.y = (i * Math.PI) / 4;
        g.add(spoke);
      }
      g.rotation.x = 0.45;
      return normalizeObject3D(g, 2.7);
    }
    case 'satellite': {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new RoundedBoxGeometry(0.55, 0.55, 0.75, 2, 0.05), mat(0xe2be5a, { metalness: 0.7 }));
      const panelMat = mat(0x2d78c4, { metalness: 0.45 });
      const pL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 0.52), panelMat);
      pL.position.x = -1.05;
      const pR = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 0.52), panelMat.clone());
      pR.position.x = 1.05;
      const dish = new THREE.Mesh(
        new THREE.ConeGeometry(0.36, 0.22, 24, 1, true),
        mat(0xeef6ff, { side: THREE.DoubleSide }),
      );
      dish.rotation.x = -Math.PI / 2;
      dish.position.z = 0.52;
      g.add(body, pL, pR, dish);
      g.rotation.x = 0.35;
      return normalizeObject3D(g, 2.8);
    }
    case 'tieWing': {
      const g = new THREE.Group();
      const hull = mat(0xb5c4d4, { metalness: 0.55 });
      const pod = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 20), hull);
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.75, 12), hull.clone());
      strut.rotation.z = Math.PI / 2;
      const wingGeo = new THREE.CylinderGeometry(1.05, 1.05, 0.06, 6);
      wingGeo.rotateZ(Math.PI / 2);
      const wL = new THREE.Mesh(wingGeo, mat(0x3a4a5e, { flatShading: true }));
      wL.position.x = -0.88;
      const wR = new THREE.Mesh(wingGeo.clone(), mat(0x3a4a5e, { flatShading: true }));
      wR.position.x = 0.88;
      g.add(pod, strut, wL, wR);
      return normalizeObject3D(g, 2.6);
    }
    case 'warpGate': {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.14, 16, 64), mat(0x889cb0, { metalness: 0.65 }));
      const innerGlow = new THREE.Mesh(
        new THREE.CircleGeometry(1.02, 48),
        new THREE.MeshBasicMaterial({ color: 0x3ee8ff, side: THREE.DoubleSide, transparent: true, opacity: 0.4 }),
      );
      g.add(ring, innerGlow);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const chev = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 4), mat(0xffb020));
        chev.position.set(Math.cos(a) * 1.24, Math.sin(a) * 1.24, 0);
        chev.rotation.z = a + Math.PI / 2;
        g.add(chev);
      }
      return normalizeObject3D(g, 2.6);
    }
    case 'comet': {
      const g = new THREE.Group();
      const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), mat(0xbef7ff, { flatShading: true }));
      head.position.x = -0.75;
      const tail = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, 2.0, 24),
        new THREE.MeshBasicMaterial({ color: 0x5eeeff }),
      );
      tail.rotation.z = -Math.PI / 2;
      tail.position.x = 0.3;
      g.add(head, tail);
      g.rotation.z = 0.35;
      return normalizeObject3D(g, 2.7);
    }
    case 'asteroid': {
      const geo = new THREE.IcosahedronGeometry(1.15, 2);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const n = 1 + 0.18 * Math.sin(x * 3.1) * Math.cos(y * 2.7) + 0.12 * Math.sin(z * 4.3);
        pos.setXYZ(i, x * n, y * n * 0.82, z * n);
      }
      geo.computeVertexNormals();
      return normalizeObject3D(new THREE.Mesh(geo, mat(0x9aa4b2, { flatShading: true, roughness: 0.8 })), 2.5);
    }
    case 'wormhole': {
      const pts: THREE.Vector2[] = [];
      for (let i = 0; i <= 32; i++) {
        const t = (i / 32 - 0.5) * 2;
        const r = 0.38 + Math.pow(Math.abs(t), 2.1) * 1.15;
        pts.push(new THREE.Vector2(r, t * 1.1));
      }
      const geo = new THREE.LatheGeometry(pts, 48);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ color: 0x55f0ff, wireframe: true }),
      );
      mesh.rotation.x = 0.45;
      return normalizeObject3D(mesh, 2.65);
    }
    case 'lunarLander': {
      const g = new THREE.Group();
      const cabin = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), mat(0xe6edf3, { flatShading: true }));
      cabin.position.y = 0.45;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 0.35, 8), mat(0xffca4b, { flatShading: true }));
      g.add(cabin, base);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.95, 8), mat(0xc2cedb));
        leg.position.set(Math.cos(a) * 0.75, -0.45, Math.sin(a) * 0.75);
        leg.rotation.z = Math.cos(a) * 0.45;
        leg.rotation.x = -Math.sin(a) * 0.45;
        g.add(leg);
      }
      return normalizeObject3D(g, 2.55);
    }
    case 'monolith2001': {
      const g = new THREE.Group();
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 2.1, 1.0),
        mat(0x28323f, { roughness: 0.15, metalness: 0.7 }),
      );
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 18), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      orb.position.set(0.8, 0.75, 0);
      g.add(slab, orb);
      return normalizeObject3D(g, 2.55);
    }
    case 'dysonSphere': {
      const g = new THREE.Group();
      const sun = new THREE.Mesh(new THREE.SphereGeometry(0.52, 32, 24), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
      g.add(sun);
      for (let i = 0; i < 6; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.045, 12, 64), mat(0x9fb8d1, { metalness: 0.6 }));
        ring.rotation.set(i * 0.52, i * 0.78, 0);
        g.add(ring);
      }
      return normalizeObject3D(g, 2.55);
    }
    case 'nebulaCore': {
      const g = new THREE.Group();
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), new THREE.MeshBasicMaterial({ color: 0xff62b0 }));
      const shell = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.2, 1),
        new THREE.MeshBasicMaterial({ color: 0x3ee8ff, wireframe: true }),
      );
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.04, 12, 64), mat(0xa87bff));
      ring.rotation.x = Math.PI * 0.38;
      g.add(core, shell, ring);
      return normalizeObject3D(g, 2.65);
    }
    case 'planetRingedIce': {
      const g = new THREE.Group();
      const planet = new THREE.Mesh(new THREE.SphereGeometry(0.8, 40, 28), mat(0x7ae8ff, { roughness: 0.25 }));
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.06, 14, 72), mat(0xd8fbff));
      r1.rotation.x = Math.PI * 0.45;
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(1.56, 0.04, 12, 72), mat(0x9eeeff));
      r2.rotation.x = Math.PI * 0.45;
      g.add(planet, r1, r2);
      g.rotation.z = -0.3;
      return normalizeObject3D(g, 2.75);
    }
    case 'orbitingMoons': {
      const g = new THREE.Group();
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.65, 36, 24), mat(0x5ee8ff));
      g.add(center);
      const radii = [1.05, 1.38, 1.65];
      radii.forEach((r, i) => {
        const track = new THREE.Mesh(new THREE.TorusGeometry(r, 0.02, 8, 64), mat(0x526478));
        track.rotation.x = Math.PI / 2;
        const moon = new THREE.Mesh(new THREE.SphereGeometry(0.16 - i * 0.02, 18, 14), mat(0xf4f7fb));
        const a = i * 2.2;
        moon.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        const og = new THREE.Group();
        og.add(track, moon);
        og.rotation.z = (i - 1) * 0.35;
        g.add(og);
      });
      return normalizeObject3D(g, 2.75);
    }
    default:
      return null;
  }
}

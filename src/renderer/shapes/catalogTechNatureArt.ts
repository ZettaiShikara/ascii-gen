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

function makeGearMesh(teeth: number, outerR: number, rootR: number, holeR: number, depth = 0.28): THREE.Mesh {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const base = i * step;
    const p0x = Math.cos(base) * rootR;
    const p0y = Math.sin(base) * rootR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);
    shape.lineTo(Math.cos(base + step * 0.18) * rootR, Math.sin(base + step * 0.18) * rootR);
    shape.lineTo(Math.cos(base + step * 0.3) * outerR, Math.sin(base + step * 0.3) * outerR);
    shape.lineTo(Math.cos(base + step * 0.56) * outerR, Math.sin(base + step * 0.56) * outerR);
    shape.lineTo(Math.cos(base + step * 0.68) * rootR, Math.sin(base + step * 0.68) * rootR);
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 2 });
  geo.center();
  return new THREE.Mesh(geo, mat(0xd5e2f0, { metalness: 0.6 }));
}

export function buildTechNatureArtShape(id: string): THREE.Object3D | null {
  switch (id) {
    // TECH & MECHANICAL
    case 'doubleGear': {
      const g = new THREE.Group();
      const g1 = makeGearMesh(12, 0.92, 0.7, 0.25);
      g1.position.set(-0.62, 0.25, 0);
      const g2 = makeGearMesh(8, 0.65, 0.46, 0.18);
      g2.position.set(0.68, -0.22, 0);
      g2.rotation.z = 0.22;
      g.add(g1, g2);
      return normalizeObject3D(g, 2.7);
    }
    case 'planetaryGears': {
      const g = new THREE.Group();
      const sun = makeGearMesh(10, 0.55, 0.4, 0.15);
      g.add(sun);
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        const planet = makeGearMesh(8, 0.42, 0.3, 0.12);
        planet.position.set(Math.cos(a) * 0.92, Math.sin(a) * 0.92, 0);
        g.add(planet);
      }
      const outer = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.1, 14, 64), mat(0x9eb2c7, { metalness: 0.6 }));
      g.add(outer);
      return normalizeObject3D(g, 2.65);
    }
    case 'turbine': {
      const g = new THREE.Group();
      const hub = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.65, 24), mat(0xe6edf3, { metalness: 0.6 }));
      hub.rotation.x = Math.PI / 2;
      hub.position.z = 0.2;
      const shroud = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.12, 16, 64), mat(0x7c8ea3, { metalness: 0.7 }));
      g.add(hub, shroud);
      const bladeGeo = new THREE.BoxGeometry(0.18, 0.88, 0.04);
      for (let i = 0; i < 12; i++) {
        const pivot = new THREE.Group();
        const b = new THREE.Mesh(bladeGeo, mat(0xd0e2f5, { metalness: 0.65 }));
        b.position.y = 0.65;
        b.rotation.y = 0.45;
        pivot.add(b);
        pivot.rotation.z = (i * Math.PI * 2) / 12;
        g.add(pivot);
      }
      return normalizeObject3D(g, 2.6);
    }
    case 'propeller': {
      const g = new THREE.Group();
      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.5, 24), mat(0xff5277));
      spinner.rotation.x = Math.PI / 2;
      spinner.position.z = 0.18;
      g.add(spinner);
      for (let i = 0; i < 3; i++) {
        const pivot = new THREE.Group();
        const blade = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 14), mat(0xe6edf3, { metalness: 0.45 }));
        blade.scale.set(0.35, 1.25, 0.08);
        blade.position.y = 0.68;
        blade.rotation.y = 0.38;
        pivot.add(blade);
        pivot.rotation.z = (i * Math.PI * 2) / 3;
        g.add(pivot);
      }
      return normalizeObject3D(g, 2.65);
    }
    case 'radarDish': {
      const g = new THREE.Group();
      const dish = new THREE.Mesh(
        new THREE.SphereGeometry(1.1, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.42),
        mat(0xdce8f5, { side: THREE.DoubleSide }),
      );
      dish.rotation.x = Math.PI * 0.72;
      const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.9, 12), mat(0x39ff9e));
      needle.position.set(0, 0.25, 0.4);
      needle.rotation.x = Math.PI * 0.28;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 0.45, 16), mat(0x6e7f91));
      base.position.y = -0.95;
      g.add(dish, needle, base);
      return normalizeObject3D(g, 2.55);
    }
    case 'cyberCube': {
      const g = new THREE.Group();
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), new THREE.MeshBasicMaterial({ color: 0x39ff9e }));
      g.add(core);
      const bGeo = new THREE.BoxGeometry(0.42, 0.42, 0.42);
      const bMat = mat(0xd8e5f3, { metalness: 0.55 });
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const c = new THREE.Mesh(bGeo, bMat);
            c.position.set(sx * 0.65, sy * 0.65, sz * 0.65);
            g.add(c);
          }
        }
      }
      return normalizeObject3D(g, 2.45);
    }
    case 'microchip': {
      const g = new THREE.Group();
      const die = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.24, 1.3, 2, 0.04), mat(0x1f2833));
      const top = new THREE.Mesh(new RoundedBoxGeometry(0.8, 0.08, 0.8, 2, 0.02), mat(0x39ff9e));
      top.position.y = 0.14;
      g.add(die, top);
      const pinGeo = new THREE.BoxGeometry(0.08, 0.08, 0.26);
      const pinMat = mat(0xffca4b, { metalness: 0.8 });
      for (let i = -2; i <= 2; i++) {
        const p1 = new THREE.Mesh(pinGeo, pinMat);
        p1.position.set(i * 0.22, -0.04, 0.78);
        const p2 = p1.clone();
        p2.position.z = -0.78;
        const p3 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.08), pinMat);
        p3.position.set(0.78, -0.04, i * 0.22);
        const p4 = p3.clone();
        p4.position.x = -0.78;
        g.add(p1, p2, p3, p4);
      }
      g.rotation.x = 0.55;
      return normalizeObject3D(g, 2.65);
    }
    case 'serverRack': {
      const g = new THREE.Group();
      const chassis = new THREE.Mesh(new RoundedBoxGeometry(1.15, 2.0, 0.9, 2, 0.04), mat(0x283342));
      g.add(chassis);
      for (let i = 0; i < 6; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.2, 0.08), mat(0x9fb5cc));
        blade.position.set(0, -0.72 + i * 0.29, 0.45);
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.04), new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0x39ff9e : 0x3ee8ff }));
        led.position.set(0.32, -0.72 + i * 0.29, 0.5);
        g.add(blade, led);
      }
      return normalizeObject3D(g, 2.55);
    }
    case 'droneQuad': {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new RoundedBoxGeometry(0.55, 0.18, 0.85, 3, 0.05), mat(0xd8e2ed));
      g.add(body);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 10), mat(0x526478));
        arm.rotation.z = Math.PI / 2;
        arm.rotation.y = a;
        arm.position.set(Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45);
        const guard = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 10, 32), mat(0x3ee8ff));
        guard.rotation.x = Math.PI / 2;
        guard.position.set(Math.cos(a) * 0.9, 0.06, Math.sin(a) * 0.9);
        g.add(arm, guard);
      }
      g.rotation.x = 0.45;
      return normalizeObject3D(g, 2.75);
    }
    case 'cameraLens': {
      const g = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.85, 0.9, 40), mat(0x28323e));
      const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.78, 0.5, 40), mat(0x55667a));
      b2.position.y = 0.6;
      const glass = new THREE.Mesh(new THREE.SphereGeometry(0.62, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.35), mat(0x3ee8ff, { metalness: 0.7, roughness: 0.1 }));
      glass.position.y = 0.58;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.04, 12, 48), mat(0xff4d6d));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.32;
      g.add(b1, b2, glass, ring);
      g.rotation.x = 0.5;
      return normalizeObject3D(g, 2.45);
    }
    case 'headphones': {
      const g = new THREE.Group();
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.09, 14, 48, Math.PI), mat(0xd8e4f0));
      const cupGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.26, 28);
      cupGeo.rotateZ(Math.PI / 2);
      const cL = new THREE.Mesh(cupGeo, mat(0x39ff9e));
      cL.position.set(-0.98, -0.08, 0);
      const cR = new THREE.Mesh(cupGeo.clone(), mat(0x39ff9e));
      cR.position.set(0.98, -0.08, 0);
      g.add(band, cL, cR);
      return normalizeObject3D(g, 2.45);
    }
    case 'gamepad': {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.32, 0.95, 4, 0.12), mat(0x2d3846));
      const gL = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.55, 8, 16), mat(0x2d3846));
      gL.rotation.z = 0.35;
      gL.rotation.x = 0.45;
      gL.position.set(-0.78, -0.2, 0.35);
      const gR = gL.clone();
      gR.rotation.z = -0.35;
      gR.position.x = 0.78;
      const dpad = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.1), mat(0x3ee8ff));
      dpad.position.set(-0.42, 0.18, -0.05);
      const dpad2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.32), mat(0x3ee8ff));
      dpad2.position.set(-0.42, 0.18, -0.05);
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.08, 16), mat(0x39ff9e));
      btn.position.set(0.45, 0.18, -0.05);
      g.add(body, gL, gR, dpad, dpad2, btn);
      g.rotation.x = 0.65;
      return normalizeObject3D(g, 2.65);
    }
    case 'vinylRecord': {
      const g = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.04, 64), mat(0x1f252e, { roughness: 0.25 }));
      const label = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.05, 36), mat(0xff5277));
      const groove = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.015, 8, 64), mat(0x6e7f91));
      groove.rotation.x = Math.PI / 2;
      groove.position.y = 0.025;
      g.add(disc, label, groove);
      g.rotation.x = 0.75;
      return normalizeObject3D(g, 2.6);
    }
    case 'speakerCone': {
      const g = new THREE.Group();
      const box = new THREE.Mesh(new RoundedBoxGeometry(1.35, 1.95, 1.0, 3, 0.08), mat(0x222b36));
      const woofer = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.08, 16, 40), mat(0x39ff9e));
      woofer.position.set(0, -0.32, 0.5);
      const tweeter = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 14, 32), mat(0x3ee8ff));
      tweeter.position.set(0, 0.48, 0.5);
      g.add(box, woofer, tweeter);
      return normalizeObject3D(g, 2.5);
    }
    case 'wrench': {
      const g = new THREE.Group();
      const shaft = new THREE.Mesh(new RoundedBoxGeometry(0.28, 1.7, 0.14, 2, 0.04), mat(0xcfdbe8, { metalness: 0.75 }));
      const head = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.12, 12, 32, Math.PI * 1.5), mat(0xcfdbe8, { metalness: 0.75 }));
      head.position.y = 1.0;
      head.rotation.z = Math.PI * 0.75;
      const tail = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.1, 12, 28), mat(0xcfdbe8, { metalness: 0.75 }));
      tail.position.y = -0.95;
      g.add(shaft, head, tail);
      g.rotation.z = -0.45;
      return normalizeObject3D(g, 2.75);
    }
    case 'boltHex': {
      const g = new THREE.Group();
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.42, 6), mat(0xd0dce8, { metalness: 0.75, flatShading: true }));
      head.position.y = 0.85;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.6, 24), mat(0x9fb0c2, { metalness: 0.7 }));
      shaft.position.y = -0.15;
      g.add(head, shaft);
      for (let i = 0; i < 6; i++) {
        const thread = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.04, 8, 28), mat(0xdce7f3));
        thread.rotation.x = Math.PI / 2;
        thread.position.y = -0.8 + i * 0.2;
        g.add(thread);
      }
      g.rotation.z = -0.35;
      return normalizeObject3D(g, 2.55);
    }
    case 'anvil': {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.34, 0.75, 2, 0.05), mat(0x4b5663, { metalness: 0.65 }));
      base.position.y = -0.55;
      const waist = new THREE.Mesh(new RoundedBoxGeometry(0.85, 0.55, 0.52, 2, 0.05), mat(0x5f6d7d, { metalness: 0.65 }));
      waist.position.y = -0.15;
      const top = new THREE.Mesh(new RoundedBoxGeometry(1.65, 0.38, 0.68, 2, 0.04), mat(0x8898aa, { metalness: 0.75 }));
      top.position.set(0.1, 0.3, 0);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 16), mat(0x8898aa, { metalness: 0.75 }));
      horn.rotation.z = Math.PI / 2;
      horn.position.set(-1.05, 0.3, 0);
      g.add(base, waist, top, horn);
      return normalizeObject3D(g, 2.7);
    }
    case 'teslaCoil': {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.88, 0.36, 24), mat(0x364252));
      base.position.y = -0.95;
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 1.45, 24), mat(0xd98045, { metalness: 0.6 }));
      coil.position.y = -0.05;
      const toroid = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.18, 20, 48), mat(0xe6edf3, { metalness: 0.85, roughness: 0.15 }));
      toroid.rotation.x = Math.PI / 2;
      toroid.position.y = 0.8;
      g.add(base, coil, toroid);
      return normalizeObject3D(g, 2.55);
    }

    // NATURE & ORGANIC
    case 'cactus': {
      const g = new THREE.Group();
      const m = mat(0x3ad97b, { roughness: 0.6 });
      const trunk = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.55, 10, 16), m);
      const aL = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.7, 8, 14), m);
      aL.position.set(-0.48, 0.25, 0);
      const jL = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.35, 8, 12), m);
      jL.rotation.z = Math.PI / 2;
      jL.position.set(-0.26, -0.02, 0);
      const aR = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.6, 8, 14), m);
      aR.position.set(0.48, 0.45, 0);
      const jR = jL.clone();
      jR.position.set(0.26, 0.2, 0);
      g.add(trunk, aL, jL, aR, jR);
      return normalizeObject3D(g, 2.55);
    }
    case 'mushroom': {
      const g = new THREE.Group();
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 1.05, 24), mat(0xf4ead5));
      stem.position.y = -0.45;
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.95, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.55),
        mat(0xff5263, { roughness: 0.38 }),
      );
      cap.position.y = 0.02;
      g.add(stem, cap);
      const spots = [
        [0.45, 0.68, 0.35],
        [-0.4, 0.72, 0.3],
        [0.1, 0.82, -0.45],
        [-0.5, 0.55, -0.4],
      ];
      spots.forEach(([x, y, z]) => {
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), mat(0xffffff));
        s.position.set(x, y, z);
        g.add(s);
      });
      return normalizeObject3D(g, 2.45);
    }
    case 'palmTree': {
      const g = new THREE.Group();
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -1.1, 0),
        new THREE.Vector3(0.18, -0.2, 0),
        new THREE.Vector3(0.08, 0.75, 0),
      ]);
      const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.14, 12, false), mat(0x9b6b43));
      g.add(trunk);
      const leafMat = mat(0x39e58c, { side: THREE.DoubleSide });
      for (let i = 0; i < 6; i++) {
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.25, 5), leafMat);
        leaf.scale.set(1, 1, 0.22);
        const a = (i * Math.PI * 2) / 6;
        leaf.position.set(0.08 + Math.cos(a) * 0.52, 0.85, Math.sin(a) * 0.52);
        leaf.rotation.z = -Math.cos(a) * 1.15;
        leaf.rotation.x = Math.sin(a) * 1.15;
        g.add(leaf);
      }
      return normalizeObject3D(g, 2.65);
    }
    case 'bonsai': {
      const g = new THREE.Group();
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.6, 0.34, 8), mat(0x6b4f3b, { flatShading: true }));
      pot.position.y = -0.95;
      const trunk = new THREE.Mesh(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            new THREE.Vector3(0, -0.8, 0),
            new THREE.Vector3(-0.28, -0.2, 0.1),
            new THREE.Vector3(0.2, 0.45, -0.05),
          ]),
          20,
          0.14,
          10,
          false,
        ),
        mat(0x7c5338),
      );
      const pads = [
        [0.25, 0.72, 0, 0.65],
        [-0.45, 0.25, 0.15, 0.48],
        [0.55, 0.32, -0.2, 0.42],
      ];
      g.add(pot, trunk);
      pads.forEach(([x, y, z, r]) => {
        const foliage = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat(0x39ff9e, { flatShading: true }));
        foliage.scale.y = 0.52;
        foliage.position.set(x, y, z);
        g.add(foliage);
      });
      return normalizeObject3D(g, 2.55);
    }
    case 'flowerLotus': {
      const g = new THREE.Group();
      const petalMat = mat(0xff84c0, { roughness: 0.28 });
      for (let layer = 0; layer < 2; layer++) {
        const count = layer === 0 ? 8 : 6;
        const tilt = layer === 0 ? 0.95 : 0.52;
        const scale = layer === 0 ? 1.0 : 0.75;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + layer * 0.35;
          const p = new THREE.Mesh(new THREE.SphereGeometry(0.45 * scale, 16, 12), petalMat);
          p.scale.set(0.55, 1.4, 0.22);
          p.position.set(Math.cos(a) * 0.52 * scale, 0.15 + layer * 0.15, Math.sin(a) * 0.52 * scale);
          p.rotation.y = -a + Math.PI / 2;
          p.rotation.x = tilt;
          g.add(p);
        }
      }
      const center = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 14), mat(0xffe066));
      center.position.y = 0.22;
      g.add(center);
      g.rotation.x = 0.35;
      return normalizeObject3D(g, 2.55);
    }
    case 'snowflake': {
      const g = new THREE.Group();
      const ice = mat(0xb8f4ff, { roughness: 0.2 });
      for (let i = 0; i < 6; i++) {
        const armGroup = new THREE.Group();
        const main = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.2, 8), ice);
        const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 8), ice);
        b1.position.set(0.18, 0.55, 0);
        b1.rotation.z = -0.75;
        const b2 = b1.clone();
        b2.position.x = -0.18;
        b2.rotation.z = 0.75;
        armGroup.add(main, b1, b2);
        armGroup.rotation.z = (i * Math.PI) / 3;
        g.add(armGroup);
      }
      return normalizeObject3D(g, 2.65);
    }
    case 'mountainRange': {
      const geo = new THREE.PlaneGeometry(2.8, 2.8, 44, 44);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const h =
          Math.abs(Math.sin(x * 1.9 + 0.4) * Math.cos(z * 1.7)) * 1.15 +
          Math.abs(Math.sin(x * 4.3 - z * 3.1)) * 0.32;
        pos.setY(i, h - 0.35);
      }
      geo.computeVertexNormals();
      return normalizeObject3D(
        new THREE.Mesh(geo, mat(0x9ec5e8, { flatShading: true, side: THREE.DoubleSide })),
        2.75,
      );
    }
    case 'volcano': {
      const g = new THREE.Group();
      const cone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 1.35, 1.35, 16),
        mat(0x5e504b, { flatShading: true, roughness: 0.85 }),
      );
      const lava = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.2, 0.14, 16),
        new THREE.MeshBasicMaterial({ color: 0xff5a1f }),
      );
      lava.position.y = 0.64;
      const plume = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), mat(0xffaa44));
      plume.position.y = 1.05;
      g.add(cone, lava, plume);
      return normalizeObject3D(g, 2.6);
    }
    case 'nautilusShell': {
      const g = new THREE.Group();
      const m = mat(0xf6dfbe, { roughness: 0.35 });
      for (let i = 0; i < 28; i++) {
        const t = i / 27;
        const a = t * Math.PI * 3.8;
        const rad = 0.14 + t * 0.92;
        const segR = 0.06 + t * 0.34;
        const seg = new THREE.Mesh(new THREE.SphereGeometry(segR, 16, 12), m);
        seg.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0);
        g.add(seg);
      }
      return normalizeObject3D(g, 2.55);
    }
    case 'butterfly': {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.95, 8, 12), mat(0x28323e));
      body.rotation.x = Math.PI / 2;
      const wShape = new THREE.Shape();
      wShape.moveTo(0, 0);
      wShape.bezierCurveTo(0.6, 0.95, 1.4, 0.85, 1.15, 0.05);
      wShape.bezierCurveTo(1.25, -0.55, 0.5, -0.85, 0, -0.2);
      wShape.closePath();
      const wGeo = new THREE.ExtrudeGeometry(wShape, { depth: 0.04, bevelEnabled: false });
      wGeo.rotateX(-Math.PI / 2);
      const wR = new THREE.Mesh(wGeo, mat(0x52e5ff));
      wR.rotation.z = 0.35;
      const wL = wR.clone();
      wL.scale.x = -1;
      wL.rotation.z = -0.35;
      g.add(body, wR, wL);
      g.rotation.x = 0.45;
      return normalizeObject3D(g, 2.75);
    }
    case 'jellyfish': {
      const g = new THREE.Group();
      const bell = new THREE.Mesh(
        new THREE.SphereGeometry(0.85, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.55),
        mat(0x62f2ff, { roughness: 0.2 }),
      );
      bell.position.y = 0.4;
      g.add(bell);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 12; k++) {
          const t = k / 12;
          pts.push(
            new THREE.Vector3(
              Math.cos(a) * (0.45 + Math.sin(t * 5 + i) * 0.12),
              0.35 - t * 1.65,
              Math.sin(a) * (0.45 + Math.cos(t * 5 + i) * 0.12),
            ),
          );
        }
        const tent = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.035, 8, false),
          mat(0x39ff9e),
        );
        g.add(tent);
      }
      return normalizeObject3D(g, 2.6);
    }
    case 'fishLowPoly': {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.65, 10, 8), mat(0x4fd5ff, { flatShading: true }));
      body.scale.set(1.5, 0.85, 0.52);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.75, 4), mat(0xffa94d, { flatShading: true }));
      tail.rotation.z = Math.PI / 2;
      tail.scale.z = 0.35;
      tail.position.x = -1.05;
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.5, 4), mat(0xffa94d, { flatShading: true }));
      fin.position.set(0, 0.62, 0);
      fin.rotation.z = 0.45;
      g.add(body, tail, fin);
      return normalizeObject3D(g, 2.65);
    }

    // ART, ARCHITECTURE & SYMBOLS
    case 'diamondCut': {
      const g = new THREE.Group();
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.15, 0.42, 8), mat(0xb8f4ff, { flatShading: true, metalness: 0.4 }));
      crown.position.y = 0.21;
      const pav = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.15, 8), mat(0x7ee8ff, { flatShading: true, metalness: 0.4 }));
      pav.rotation.x = Math.PI;
      pav.position.y = -0.575;
      g.add(crown, pav);
      return normalizeObject3D(g, 2.45);
    }
    case 'shield': {
      const s = new THREE.Shape();
      s.moveTo(-0.85, 0.95);
      s.lineTo(0.85, 0.95);
      s.lineTo(0.85, 0.05);
      s.quadraticCurveTo(0.8, -0.75, 0, -1.2);
      s.quadraticCurveTo(-0.8, -0.75, -0.85, 0.05);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 2 });
      geo.center();
      return normalizeObject3D(new THREE.Mesh(geo, mat(0xcfdbe8, { metalness: 0.6 })), 2.45);
    }
    case 'keyVintage': {
      const g = new THREE.Group();
      const m = mat(0xffca4b, { metalness: 0.72 });
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.1, 14, 36), m);
      bow.position.x = -0.95;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.65, 16), m);
      shaft.rotation.z = Math.PI / 2;
      shaft.position.x = 0.25;
      const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.1), m);
      t1.position.set(0.8, -0.18, 0);
      const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.1), m);
      t2.position.set(0.55, -0.14, 0);
      g.add(bow, shaft, t1, t2);
      g.rotation.z = 0.35;
      return normalizeObject3D(g, 2.75);
    }
    case 'trophyCup': {
      const g = new THREE.Group();
      const gold = mat(0xffca4b, { metalness: 0.78, roughness: 0.2 });
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.35, 1.0, 28), gold);
      cup.position.y = 0.55;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.55, 20), gold);
      stem.position.y = -0.2;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.32, 24), mat(0x28323e));
      base.position.y = -0.62;
      const hL = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 10, 24, Math.PI), gold);
      hL.rotation.z = Math.PI / 2;
      hL.position.set(-0.62, 0.62, 0);
      const hR = hL.clone();
      hR.rotation.z = -Math.PI / 2;
      hR.position.x = 0.62;
      g.add(cup, stem, base, hL, hR);
      return normalizeObject3D(g, 2.55);
    }
    case 'chessPawn': {
      const pts = [
        new THREE.Vector2(0.01, -1.0),
        new THREE.Vector2(0.65, -1.0),
        new THREE.Vector2(0.58, -0.78),
        new THREE.Vector2(0.28, -0.58),
        new THREE.Vector2(0.2, 0.2),
        new THREE.Vector2(0.38, 0.32),
        new THREE.Vector2(0.18, 0.45),
        new THREE.Vector2(0.34, 0.78),
        new THREE.Vector2(0.01, 1.05),
      ];
      return normalizeObject3D(new THREE.Mesh(new THREE.LatheGeometry(pts, 32), mat(0xeaf2fa)), 2.45);
    }
    case 'chessRook': {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 0.32, 24), mat());
      base.position.y = -0.85;
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 1.25, 24), mat());
      tower.position.y = -0.08;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.46, 0.3, 24), mat());
      crown.position.y = 0.66;
      g.add(base, tower, crown);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6;
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.22, 0.16), mat());
        merlon.position.set(Math.cos(a) * 0.44, 0.9, Math.sin(a) * 0.44);
        merlon.rotation.y = -a;
        g.add(merlon);
      }
      return normalizeObject3D(g, 2.5);
    }
    case 'chessKing': {
      const g = new THREE.Group();
      const pts = [
        new THREE.Vector2(0.01, -1.1),
        new THREE.Vector2(0.68, -1.1),
        new THREE.Vector2(0.58, -0.85),
        new THREE.Vector2(0.28, -0.55),
        new THREE.Vector2(0.22, 0.3),
        new THREE.Vector2(0.46, 0.65),
        new THREE.Vector2(0.01, 0.75),
      ];
      g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 32), mat(0xeef6ff)));
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.14), mat(0xffca4b));
      crossV.position.y = 1.02;
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.14), mat(0xffca4b));
      crossH.position.y = 1.08;
      g.add(crossV, crossH);
      return normalizeObject3D(g, 2.6);
    }
    case 'diceD6': {
      const g = new THREE.Group();
      const cube = new THREE.Mesh(new RoundedBoxGeometry(1.5, 1.5, 1.5, 5, 0.18), mat(0xf4f7fb));
      g.add(cube);
      const pipMat = mat(0x161c24);
      const pipGeo = new THREE.SphereGeometry(0.11, 14, 12);
      const addPip = (x: number, y: number, z: number) => {
        const p = new THREE.Mesh(pipGeo, pipMat);
        p.position.set(x, y, z);
        g.add(p);
      };
      addPip(0, 0, 0.74);
      addPip(-0.35, 0.35, -0.74);
      addPip(0.35, -0.35, -0.74);
      addPip(0.74, 0.35, 0.35);
      addPip(0.74, 0, 0);
      addPip(0.74, -0.35, -0.35);
      return normalizeObject3D(g, 2.35);
    }
    case 'infinityLoop': {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 180; i++) {
        const t = (i / 180) * Math.PI * 2;
        const denom = 1 + Math.sin(t) * Math.sin(t);
        pts.push(
          new THREE.Vector3(
            (1.35 * Math.cos(t)) / denom,
            (1.35 * Math.sin(t) * Math.cos(t)) / denom,
            Math.sin(t) * 0.24,
          ),
        );
      }
      const curve = new THREE.CatmullRomCurve3(pts, true);
      return normalizeObject3D(
        new THREE.Mesh(new THREE.TubeGeometry(curve, 180, 0.16, 16, true), mat(0x52f2ff)),
        2.7,
      );
    }
    case 'musicNote': {
      const g = new THREE.Group();
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18), mat(0x39ff9e));
      head.scale.set(1.25, 0.9, 0.8);
      head.position.set(-0.28, -0.75, 0);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.75, 14), mat(0x39ff9e));
      stem.position.set(0.14, 0.08, 0);
      const flag = new THREE.Mesh(new RoundedBoxGeometry(0.65, 0.24, 0.16, 2, 0.04), mat(0x3ee8ff));
      flag.position.set(0.44, 0.82, 0);
      flag.rotation.z = -0.35;
      g.add(head, stem, flag);
      return normalizeObject3D(g, 2.55);
    }
    case 'lightningBolt': {
      const s = new THREE.Shape();
      s.moveTo(0.25, 1.25);
      s.lineTo(-0.55, 0.05);
      s.lineTo(0.05, 0.05);
      s.lineTo(-0.32, -1.25);
      s.lineTo(0.58, -0.05);
      s.lineTo(-0.02, -0.05);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2 });
      geo.center();
      return normalizeObject3D(new THREE.Mesh(geo, mat(0xffe047)), 2.65);
    }
    case 'crescentMoon': {
      const s = new THREE.Shape();
      s.absarc(0, 0, 1.15, -Math.PI * 0.42, Math.PI * 0.42, false);
      s.absarc(0.48, 0, 0.88, Math.PI * 0.48, -Math.PI * 0.48, true);
      s.closePath();
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3 });
      geo.center();
      return normalizeObject3D(new THREE.Mesh(geo, mat(0xfff1a8)), 2.5);
    }
    case 'templePagoda': {
      const g = new THREE.Group();
      const roofMat = mat(0xff5263, { flatShading: true });
      const wallMat = mat(0xf0e8da);
      for (let i = 0; i < 3; i++) {
        const s = 1 - i * 0.22;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.95 * s, 0.45, 0.95 * s), wallMat);
        wall.position.y = -0.65 + i * 0.65;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(0.95 * s, 0.34, 4), roofMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = -0.32 + i * 0.65;
        g.add(wall, roof);
      }
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.07, 0.45, 10), mat(0xffca4b));
      spire.position.y = 1.25;
      g.add(spire);
      return normalizeObject3D(g, 2.6);
    }
    default:
      return null;
  }
}

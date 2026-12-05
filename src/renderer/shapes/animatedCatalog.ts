import * as THREE from 'three';
import type { AnimatedSceneId } from '../state/types';
import {
  bloomEnvelope,
  createCurvedPetalGeometry,
  easeInOutSine,
  type AnimatedSceneController,
} from './animatedScenes';

const TAU = Math.PI * 2;

function mat(
  color: number,
  emissive?: number,
  emissiveIntensity = 0.35,
  doubleSide = false,
  wireframe = false,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: emissive ?? color,
    emissiveIntensity,
    roughness: 0.28,
    metalness: 0.18,
    wireframe,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
}

function makeFlowerScene(opts: {
  tiers: Array<{ count: number; radius: number; len: number; width: number; cup: number; closed: number; open: number; color: number }>;
  coreColor: number;
  stemColor: number;
  moteColor: number;
  stamens?: number;
  ripples?: boolean;
  staggerBase?: number;
  tiltX?: number;
  spinRate?: number;
}): AnimatedSceneController {
  const root = new THREE.Group();
  const flower = new THREE.Group();
  flower.position.y = -0.35;
  root.add(flower);
  root.rotation.x = opts.tiltX ?? 0.36;

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.07, 0.65, 12),
    mat(opts.stemColor, opts.stemColor, 0.15),
  );
  stem.position.y = -0.34;
  flower.add(stem);

  const pod = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 20, 14),
    mat(opts.coreColor, opts.coreColor, 0.55),
  );
  pod.scale.set(1, 0.65, 1);
  pod.position.y = 0.06;
  flower.add(pod);

  const ripples: THREE.Mesh[] = [];
  if (opts.ripples) {
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.018, 8, 56), mat(0x56f0ff, 0x3ee8ff, 0.4));
      r.rotation.x = Math.PI / 2;
      r.position.y = -0.25;
      flower.add(r);
      ripples.push(r);
    }
  }

  const petals: Array<{ pivot: THREE.Group; closed: number; open: number; phaseOff: number }> = [];
  opts.tiers.forEach((tier, tIdx) => {
    const geo = createCurvedPetalGeometry(tier.len, tier.width, tier.cup);
    for (let i = 0; i < tier.count; i++) {
      const wrap = new THREE.Group();
      wrap.rotation.y = (i / tier.count) * TAU + tIdx * 0.35;
      const pivot = new THREE.Group();
      pivot.position.set(0, 0.02 + tIdx * 0.025, tier.radius);
      pivot.add(new THREE.Mesh(geo, mat(tier.color, tier.color, 0.25, true)));
      wrap.add(pivot);
      flower.add(wrap);
      petals.push({
        pivot,
        closed: tier.closed,
        open: tier.open,
        phaseOff: (opts.staggerBase ?? 0.24) * tIdx + (i % 2) * 0.05,
      });
    }
  });

  const stCount = opts.stamens ?? 10;
  const stGroup: THREE.Group[] = [];
  const sGeo = new THREE.CylinderGeometry(0.012, 0.014, 0.45, 6);
  sGeo.translate(0, 0.225, 0);
  const tipGeo = new THREE.SphereGeometry(0.036, 8, 6);
  for (let i = 0; i < stCount; i++) {
    const wrap = new THREE.Group();
    wrap.rotation.y = (i / stCount) * TAU;
    const p = new THREE.Group();
    p.position.set(0, 0.08, 0.12);
    const stalk = new THREE.Mesh(sGeo, mat(opts.coreColor, opts.coreColor, 0.5));
    const tip = new THREE.Mesh(tipGeo, mat(0xfff8c4, 0xfff080, 0.85));
    tip.position.y = 0.46;
    p.add(stalk, tip);
    wrap.add(p);
    flower.add(wrap);
    stGroup.push(p);
  }

  const motes: Array<{ mesh: THREE.Mesh; off: number; rad: number }> = [];
  const mGeo = new THREE.OctahedronGeometry(0.04, 0);
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(mGeo, mat(opts.moteColor, opts.moteColor, 0.8));
    flower.add(m);
    motes.push({ mesh: m, off: i / 16, rad: 0.35 + (i % 4) * 0.24 });
  }

  const update = (phase01: number) => {
    const p = ((phase01 % 1) + 1) % 1;
    const heart = bloomEnvelope(p, 0.25);
    flower.position.y = -0.35 + Math.sin(p * TAU) * 0.05;
    if (opts.spinRate) {
      flower.rotation.y = p * TAU * opts.spinRate;
    }
    pod.scale.setScalar(0.82 + heart * 0.26);

    for (const pt of petals) {
      const env = bloomEnvelope(p, pt.phaseOff);
      pt.pivot.rotation.x = THREE.MathUtils.lerp(pt.closed, pt.open, env);
    }
    for (let i = 0; i < stGroup.length; i++) {
      stGroup[i].rotation.x = 0.08 + heart * (0.28 + Math.sin(p * TAU + i) * 0.05);
    }
    for (let i = 0; i < ripples.length; i++) {
      const rp = (p + i / ripples.length) % 1;
      const sc = 0.35 + rp * 1.15;
      ripples[i].scale.setScalar(sc);
    }
    for (const m of motes) {
      const mp = (p + m.off) % 1;
      const a = m.off * TAU + mp * TAU;
      m.mesh.position.set(Math.cos(a) * m.rad * (0.6 + heart * 0.5), 0.15 + mp * 1.45, Math.sin(a) * m.rad * (0.6 + heart * 0.5));
      m.mesh.scale.setScalar(Math.sin(mp * Math.PI) * 1.2 + 0.15);
    }
  };
  update(0.35);
  return { object: root, update };
}

function makeBioSwarmScene(kind: string): AnimatedSceneController {
  const root = new THREE.Group();
  let update: (p: number) => void = () => {};

  if (kind === 'monarchFlutter' || kind === 'dragonflyHover' || kind === 'phoenixWings' || kind === 'owlFlight') {
    const isDragonfly = kind === 'dragonflyHover';
    const isPhoenix = kind === 'phoenixWings';
    const isOwl = kind === 'owlFlight';
    const wingCol = isPhoenix ? 0xff6224 : isOwl ? 0xd9e8ff : isDragonfly ? 0x45f5ff : 0xff8a2b;
    const trimCol = isPhoenix ? 0xffe066 : isDragonfly ? 0x9b5de5 : 0xffe49e;

    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(isPhoenix ? 0.14 : 0.08, isDragonfly ? 1.1 : 0.55, 6, 12),
      mat(trimCol, trimCol, 0.45),
    );
    body.rotation.x = Math.PI / 2;
    root.add(body);

    const wingPivotL: THREE.Group[] = [];
    const wingPivotR: THREE.Group[] = [];
    const pairs = isDragonfly ? 2 : isPhoenix ? 3 : 2;
    const pGeo = createCurvedPetalGeometry(isPhoenix ? 1.25 : 0.95, isPhoenix ? 0.52 : 0.46, 0.14);

    for (let i = 0; i < pairs; i++) {
      const zOff = (i - (pairs - 1) / 2) * 0.34;
      const sc = isPhoenix ? 1.1 - i * 0.18 : i === 0 ? 1.0 : 0.78;
      for (const side of [-1, 1]) {
        const pv = new THREE.Group();
        pv.position.set(side * 0.06, 0.02, zOff);
        const w = new THREE.Mesh(pGeo, mat(wingCol, wingCol, 0.35, true));
        w.rotation.z = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        w.scale.set(sc, sc, 1);
        pv.add(w);
        root.add(pv);
        (side < 0 ? wingPivotL : wingPivotR).push(pv);
      }
    }

    const particles: THREE.Mesh[] = [];
    const pDot = new THREE.OctahedronGeometry(0.04, 0);
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(pDot, mat(trimCol, trimCol, 0.7));
      root.add(m);
      particles.push(m);
    }

    root.rotation.set(0.35, 0.25, 0);
    update = (phase) => {
      const p = ((phase % 1) + 1) % 1;
      const cycles = isDragonfly ? 4 : 2;
      root.position.y = Math.sin(p * TAU * cycles) * 0.18;
      for (let i = 0; i < wingPivotL.length; i++) {
        const flap = Math.sin(p * TAU * cycles - i * 0.45) * 0.78;
        wingPivotL[i].rotation.z = flap;
        wingPivotR[i].rotation.z = -flap;
      }
      for (let i = 0; i < particles.length; i++) {
        const mp = (p + i / particles.length) % 1;
        const a = mp * TAU + i;
        particles[i].position.set(Math.cos(a) * 0.9, -0.7 + mp * 1.4, Math.sin(a) * 0.9);
        particles[i].scale.setScalar(Math.sin(mp * Math.PI) + 0.1);
      }
    };
  } else if (kind === 'koiSwimSpiral' || kind === 'mantaGlide' || kind === 'dragonSerpent') {
    const isKoi = kind === 'koiSwimSpiral';
    const isManta = kind === 'mantaGlide';
    const count = isManta ? 11 : 14;
    const segs: THREE.Mesh[] = [];
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const col = isKoi ? (i % 3 === 0 ? 0xff6224 : 0xfff5ec) : isManta ? 0x3ee8ff : (i === 0 ? 0xff4d6d : 0x39ff9e);
      const geo = isManta
        ? new THREE.BoxGeometry(0.18, 0.08, 1.5 - Math.abs(t - 0.5) * 2.4)
        : new THREE.SphereGeometry(0.22 * (1 - t * 0.72) + 0.04, 14, 10);
      const m = new THREE.Mesh(geo, mat(col, col, 0.35));
      root.add(m);
      segs.push(m);
    }
    update = (phase) => {
      const a = phase * TAU;
      for (let i = 0; i < segs.length; i++) {
        const offset = i * 0.28;
        if (isManta) {
          const x = (i / (count - 1) - 0.5) * 2.1;
          segs[i].position.set(x, Math.sin(a - Math.abs(x) * 1.8) * 0.28, Math.cos(a) * 0.15);
          segs[i].rotation.z = Math.cos(a - Math.abs(x) * 1.8) * 0.35 * Math.sign(x);
        } else {
          const th = a - offset;
          segs[i].position.set(Math.sin(th) * 0.95, Math.sin(th * 2) * 0.25, Math.cos(th) * 0.7);
          segs[i].rotation.y = th;
        }
      }
    };
  } else if (kind === 'venusTrapSnap') {
    const leaves: THREE.Group[] = [];
    const lobeGeo = new THREE.SphereGeometry(0.75, 20, 14, 0, Math.PI, 0, Math.PI * 0.52);
    for (const s of [-1, 1]) {
      const pv = new THREE.Group();
      const m = new THREE.Mesh(lobeGeo, mat(0x2ce67a, 0x1ea355, 0.3, true));
      m.rotation.z = s > 0 ? 0 : Math.PI;
      for (let i = 0; i < 6; i++) {
        const ang = (i / 5 - 0.5) * Math.PI * 0.8;
        const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.26, 4), mat(0xff4d7a, 0xff2a6d, 0.4));
        tooth.position.set(0, Math.cos(ang) * 0.74, Math.sin(ang) * 0.74);
        tooth.rotation.z = s * -0.5;
        pv.add(tooth);
      }
      pv.add(m);
      root.add(pv);
      leaves.push(pv);
    }
    root.rotation.x = 0.4;
    update = (phase) => {
      const p = ((phase % 1) + 1) % 1;
      const open = bloomEnvelope(p, 0);
      const snap = THREE.MathUtils.lerp(0.15, 0.95, open);
      leaves[0].rotation.z = snap;
      leaves[1].rotation.z = -snap;
    };
  } else {
    // fireflyMeadow / coralReefPulse / bambooSway
    const isBamboo = kind === 'bambooSway';
    const isCoral = kind === 'coralReefPulse';
    const stalks: THREE.Group[] = [];
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group();
      const ang = (i / 9) * TAU;
      const r = i === 0 ? 0 : 0.45 + (i % 3) * 0.22;
      g.position.set(Math.cos(ang) * r, -0.75, Math.sin(ang) * r);
      const h = isBamboo ? 1.5 : isCoral ? 0.9 + (i % 3) * 0.25 : 0.85;
      const c = isBamboo ? 0x4be37b : isCoral ? (i % 2 === 0 ? 0xff5eb3 : 0xff9e5e) : 0x2bbf6a;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(isCoral ? 0.07 : 0.04, 0.08, h, 8), mat(c, c, 0.3));
      rod.position.y = h * 0.5;
      g.add(rod);
      root.add(g);
      stalks.push(g);
    }
    const motes: THREE.Mesh[] = [];
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), mat(0xffe66d, 0x39ff9e, 0.85));
      root.add(m);
      motes.push(m);
    }
    update = (phase) => {
      const a = phase * TAU;
      for (let i = 0; i < stalks.length; i++) {
        stalks[i].rotation.z = Math.sin(a + i * 0.7) * 0.22;
        stalks[i].rotation.x = Math.cos(a + i * 0.5) * 0.14;
      }
      for (let i = 0; i < motes.length; i++) {
        const mp = (phase + i / motes.length) % 1;
        const th = mp * TAU + i;
        motes[i].position.set(Math.cos(th) * 0.9, -0.6 + mp * 1.5, Math.sin(th) * 0.9);
        motes[i].scale.setScalar(0.4 + Math.sin(mp * Math.PI) * 0.9);
      }
    };
  }
  update(0.25);
  return { object: root, update };
}

function makeCosmosScene(kind: string): AnimatedSceneController {
  const root = new THREE.Group();
  let update: (p: number) => void = () => {};

  if (kind === 'rocketBoosters') {
    const rocket = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 1.0, 16), mat(0xe6edf3, 0x90b4ff, 0.2));
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 16), mat(0xff4d6d, 0xff2a6d, 0.35));
    nose.position.y = 0.72;
    rocket.add(hull, nose);
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.25), mat(0xff4d6d, 0xff2a6d, 0.3));
      const a = (i / 4) * TAU;
      fin.position.set(Math.cos(a) * 0.25, -0.35, Math.sin(a) * 0.25);
      fin.rotation.y = -a;
      rocket.add(fin);
    }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.65, 12), mat(0xffc300, 0xff6d00, 0.8));
    flame.rotation.x = Math.PI;
    flame.position.y = -0.8;
    rocket.add(flame);
    root.add(rocket);

    const rings: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 8, 28), mat(0x70f8ff, 0x3ee8ff, 0.6));
      r.rotation.x = Math.PI / 2;
      root.add(r);
      rings.push(r);
    }
    update = (phase) => {
      const a = phase * TAU;
      rocket.position.y = 0.18 + Math.sin(a * 2) * 0.08;
      rocket.rotation.z = Math.sin(a) * 0.12;
      flame.scale.set(1 + Math.sin(a * 6) * 0.18, 0.8 + Math.cos(a * 6) * 0.3, 1 + Math.sin(a * 6) * 0.18);
      for (let i = 0; i < rings.length; i++) {
        const rp = (phase + i / rings.length) % 1;
        rings[i].position.y = -0.5 - rp * 0.9;
        rings[i].scale.setScalar(0.5 + rp * 2.2);
      }
    };
  } else if (kind === 'warpDriveGrid' || kind === 'wormholeTunnel' || kind === 'meteorShower') {
    const count = 24;
    const isTunnel = kind === 'wormholeTunnel';
    const items: THREE.Mesh[] = [];
    for (let i = 0; i < count; i++) {
      const geo = isTunnel
        ? new THREE.TorusGeometry(1.0, 0.03, 10, 42)
        : new THREE.CylinderGeometry(0.02, 0.04, 0.45, 6);
      const col = i % 2 === 0 ? 0x3ee8ff : 0xc77dff;
      const m = new THREE.Mesh(geo, mat(col, col, 0.65));
      if (!isTunnel) m.rotation.x = Math.PI / 2;
      root.add(m);
      items.push(m);
    }
    root.rotation.set(0.25, 0.35, 0);
    update = (phase) => {
      for (let i = 0; i < count; i++) {
        const tp = (phase + i / count) % 1;
        if (isTunnel) {
          items[i].position.z = THREE.MathUtils.lerp(-1.4, 1.4, tp);
          items[i].scale.setScalar(0.28 + Math.pow(tp - 0.5, 2) * 3.0);
        } else {
          const ang = (i / count) * TAU * 3;
          const rad = 0.35 + (i % 5) * 0.2;
          items[i].position.set(Math.cos(ang) * rad, Math.sin(ang) * rad, THREE.MathUtils.lerp(-1.3, 1.3, tp));
          items[i].scale.y = 0.5 + tp * 1.4;
        }
      }
    };
  } else {
    // General Orbital / Accretion / Galaxy / Dyson / Pulsar / Eclipse / GravityWell
    const isPulsar = kind === 'pulsarLighthouse';
    const isGalaxy = kind === 'galaxySpiralArms';
    const isEclipse = kind === 'eclipseAlignment';
    const isGravity = kind === 'gravityWellWave';
    const isSaturn = kind === 'saturnMoons';
    const isBinary = kind === 'binaryStarDance';
    const isBlackHole = kind === 'blackHoleAccretion';

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(isEclipse ? 0.55 : isSaturn ? 0.44 : 0.34, 24, 18),
      mat(
        isBlackHole ? 0x030306 : isEclipse || isSaturn ? 0xffd166 : 0x70f8ff,
        isBlackHole ? 0x000000 : isEclipse ? 0xff9e00 : isSaturn ? 0xffa63b : 0x3ee8ff,
        isBlackHole ? 0.0 : 0.75,
      ),
    );
    if (!isBinary) root.add(core);

    if (isSaturn || isBlackHole) {
      const band = new THREE.Mesh(
        new THREE.RingGeometry(isSaturn ? 0.58 : 0.44, isSaturn ? 1.12 : 1.18, 48),
        mat(isBlackHole ? 0xff4d8d : 0xffdf99, isBlackHole ? 0xff2a85 : 0xffb020, 0.55, true),
      );
      band.rotation.x = Math.PI / 2;
      root.add(band);
    }

    const twinStars: THREE.Mesh[] = [];
    const bridgeBar = isBinary
      ? new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 8), mat(0xff80b5, 0xff2a85, 0.75))
      : null;
    if (isBinary) {
      for (let i = 0; i < 2; i++) {
        const st = new THREE.Mesh(
          new THREE.SphereGeometry(0.28 - i * 0.06, 20, 14),
          mat(i === 0 ? 0xffc300 : 0x3ee8ff, i === 0 ? 0xff8000 : 0x3ee8ff, 0.85),
        );
        root.add(st);
        twinStars.push(st);
      }
      if (bridgeBar) {
        bridgeBar.rotation.z = Math.PI / 2;
        root.add(bridgeBar);
      }
    }

    const moon = isEclipse
      ? new THREE.Mesh(new THREE.SphereGeometry(0.52, 22, 16), mat(0x0b0e14, 0x05070a, 0.05))
      : null;
    if (moon) root.add(moon);

    const cones: THREE.Mesh[] = [];
    if (isPulsar) {
      for (const s of [-1, 1]) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.4, 14), mat(0x3ee8ff, 0x3ee8ff, 0.75));
        cone.position.y = s * 0.75;
        cone.rotation.x = s > 0 ? Math.PI : 0;
        core.add(cone);
        cones.push(cone);
      }
    }

    const orbiters: Array<{ mesh: THREE.Mesh; rad: number; speed: number; angle: number; tilt: number }> = [];
    const ringCount = isGalaxy ? 0 : isGravity ? 8 : 4;
    const rings: THREE.Mesh[] = [];
    for (let i = 0; i < ringCount; i++) {
      const r = isGravity ? 0.2 + i * 0.16 : 0.55 + i * 0.25;
      const rg = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 8, 48), mat(0x39ff9e, 0x3ee8ff, 0.45));
      rg.rotation.x = Math.PI / 2 + (isGravity ? 0 : (i % 2 === 0 ? 0.35 : -0.35));
      root.add(rg);
      rings.push(rg);
    }

    const orbCount = isGalaxy ? 40 : 14;
    const oGeo = new THREE.OctahedronGeometry(isGalaxy ? 0.06 : 0.09, 1);
    for (let i = 0; i < orbCount; i++) {
      const col = i % 3 === 0 ? 0xff4d8d : i % 3 === 1 ? 0xffe066 : 0x3ee8ff;
      const m = new THREE.Mesh(oGeo, mat(col, col, 0.55));
      root.add(m);
      const t = i / orbCount;
      orbiters.push({
        mesh: m,
        rad: isGalaxy ? 0.22 + t * 1.05 : 0.5 + (i % 4) * 0.25,
        speed: isGalaxy ? 1 : (i % 3) + 1,
        angle: isGalaxy ? t * TAU * 2 + (i % 2) * Math.PI : (i / orbCount) * TAU,
        tilt: (i % 3 - 1) * 0.35,
      });
    }

    root.rotation.x = 0.45;
    update = (phase) => {
      const a = phase * TAU;
      core.scale.setScalar(0.9 + Math.sin(a * 2) * 0.14);
      if (isPulsar) {
        core.rotation.z = a;
        core.rotation.x = 0.55;
      }
      if (moon) {
        moon.position.set(Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95);
      }
      if (twinStars.length === 2) {
        twinStars[0].position.set(Math.cos(a) * 0.58, 0, Math.sin(a) * 0.58);
        twinStars[1].position.set(-Math.cos(a) * 0.58, 0, -Math.sin(a) * 0.58);
        if (bridgeBar) bridgeBar.rotation.y = -a;
      }
      for (let i = 0; i < rings.length; i++) {
        if (isGravity) {
          rings[i].position.y = -0.3 + Math.sin(a * 2 - i * 0.7) * 0.15;
        } else {
          rings[i].rotation.z = a * (i % 2 === 0 ? 1 : -1);
        }
      }
      for (const o of orbiters) {
        const th = o.angle + a * o.speed;
        o.mesh.position.set(
          Math.cos(th) * o.rad,
          Math.sin(th) * o.rad * o.tilt,
          Math.sin(th) * o.rad,
        );
      }
    };
  }
  update(0.25);
  return { object: root, update };
}

function makeCyberScene(kind: string): AnimatedSceneController {
  const root = new THREE.Group();
  let update: (p: number) => void = () => {};

  if (kind === 'matrixRain3D' || kind === 'dataStreamHelix' || kind === 'serverBladePulse') {
    const isRain = kind === 'matrixRain3D';
    const drops: Array<{ mesh: THREE.Mesh; x: number; z: number; off: number; rad: number }> = [];
    const geo = new THREE.BoxGeometry(0.08, 0.26, 0.08);
    for (let i = 0; i < 36; i++) {
      const col = i % 3 === 0 ? 0xb8ffdf : 0x39ff9e;
      const m = new THREE.Mesh(geo, mat(col, col, 0.65));
      root.add(m);
      const gx = ((i % 6) - 2.5) * 0.36;
      const gz = (Math.floor(i / 6) - 2.5) * 0.36;
      drops.push({ mesh: m, x: gx, z: gz, off: (i * 0.17) % 1, rad: 0.4 + (i % 4) * 0.18 });
    }
    update = (phase) => {
      for (let i = 0; i < drops.length; i++) {
        const d = drops[i];
        const tp = (phase + d.off) % 1;
        if (isRain) {
          d.mesh.position.set(d.x, THREE.MathUtils.lerp(1.1, -1.1, tp), d.z);
        } else {
          const ang = tp * TAU * 2 + (i % 2) * Math.PI;
          d.mesh.position.set(Math.cos(ang) * d.rad, THREE.MathUtils.lerp(-1.0, 1.0, tp), Math.sin(ang) * d.rad);
          d.mesh.rotation.y = ang;
        }
        d.mesh.scale.y = 0.6 + Math.sin(tp * Math.PI) * 0.9;
      }
    };
  } else if (kind === 'synthwaveSunGrid' || kind === 'scannerBeamWall') {
    const sun = new THREE.Mesh(new THREE.SphereGeometry(0.65, 24, 18), mat(0xff2a85, 0xff2a85, 0.7));
    sun.position.y = 0.35;
    root.add(sun);
    const bars: THREE.Mesh[] = [];
    for (let i = 0; i < 10; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.03, 0.04), mat(0x3ee8ff, 0x3ee8ff, 0.65));
      b.position.y = -0.35;
      root.add(b);
      bars.push(b);
    }
    update = (phase) => {
      sun.scale.setScalar(0.92 + Math.sin(phase * TAU) * 0.1);
      for (let i = 0; i < bars.length; i++) {
        const bp = (phase + i / bars.length) % 1;
        bars[i].position.z = THREE.MathUtils.lerp(-1.2, 1.2, bp);
      }
    };
  } else if (kind === 'radarSweep3D') {
    const disc = new THREE.Mesh(new THREE.RingGeometry(0.15, 1.05, 42), mat(0x14533c, 0x39ff9e, 0.25, true, true));
    disc.rotation.x = Math.PI / 2;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.04, 1.05, 8), mat(0x39ff9e, 0x39ff9e, 0.9));
    beam.rotation.z = Math.PI / 2;
    const arm = new THREE.Group();
    beam.position.x = 0.525;
    arm.add(beam);
    root.add(disc, arm);
    const blips: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * TAU + 0.3;
      const r = 0.38 + (i % 3) * 0.24;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), mat(0x39ff9e, 0x39ff9e, 0.9));
      b.position.set(Math.cos(ang) * r, 0.04, Math.sin(ang) * r);
      root.add(b);
      blips.push(b);
    }
    root.rotation.x = 0.65;
    update = (phase) => {
      const a = phase * TAU;
      arm.rotation.y = a;
      for (let i = 0; i < blips.length; i++) {
        blips[i].scale.setScalar(0.65 + 0.65 * Math.pow(Math.max(0, Math.cos(a + i)), 4));
      }
    };
  } else if (kind === 'cyberEyeScan' || kind === 'eyeBlinkOrbit') {
    const isBio = kind === 'eyeBlinkOrbit';
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.58, 24, 18), mat(0xe6edf3, 0x3ee8ff, 0.2));
    const iris = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 10, 32), mat(isBio ? 0x3ee8ff : 0xff2a85, isBio ? 0x3ee8ff : 0xff2a85, 0.85));
    iris.position.z = 0.52;
    const topLid = new THREE.Mesh(new THREE.SphereGeometry(0.64, 24, 14, 0, TAU, 0, Math.PI * 0.48), mat(0x1e293b, 0x3ee8ff, 0.35, true));
    const botLid = new THREE.Mesh(new THREE.SphereGeometry(0.64, 24, 14, 0, TAU, Math.PI * 0.52, Math.PI * 0.48), mat(0x1e293b, 0x3ee8ff, 0.35, true));
    root.add(sclera, iris, topLid, botLid);
    update = (phase) => {
      const a = phase * TAU;
      const blink = Math.exp(-Math.pow((phase - 0.5) * 14, 2));
      topLid.rotation.x = THREE.MathUtils.lerp(-0.65, 0.05, blink);
      botLid.rotation.x = THREE.MathUtils.lerp(0.65, -0.05, blink);
      iris.position.x = Math.sin(a * 2) * 0.14;
      iris.scale.setScalar(0.85 + Math.sin(a * 3) * 0.15);
    };
  } else {
    const isNeural = kind === 'neuralSynapse';
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.32, isNeural ? 1 : 0),
      mat(0x3ee8ff, 0x3ee8ff, 0.7, false, kind === 'hologramGlobe' || kind === 'shieldHexDome'),
    );
    root.add(core);
    const rings: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(0.48 + i * 0.22, 0.025, 8, 40),
        mat(i % 2 === 0 ? 0xff4d8d : 0x39ff9e, i % 2 === 0 ? 0xff2a85 : 0x39ff9e, 0.5),
      );
      root.add(r);
      rings.push(r);
    }
    const blades: THREE.Mesh[] = [];
    for (let i = 0; i < 12; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 0.04), mat(0x70f8ff, 0x3ee8ff, 0.55));
      root.add(b);
      blades.push(b);
    }
    update = (phase) => {
      const a = phase * TAU;
      core.rotation.set(a, a * 2, 0);
      core.scale.setScalar(0.85 + Math.sin(a * 2) * 0.2);
      for (let i = 0; i < rings.length; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        rings[i].rotation.x = a * dir + i * 0.6;
        rings[i].rotation.y = a * (i % 2 === 0 ? 1 : 2) * dir;
      }
      for (let i = 0; i < blades.length; i++) {
        const ang = (i / blades.length) * TAU + a;
        const r = 0.68 + Math.sin(a * 2 + i) * 0.16;
        blades[i].position.set(Math.cos(ang) * r, Math.sin(ang) * r, 0);
        blades[i].rotation.z = ang + bloomEnvelope(phase, (i % 3) * 0.15) * 0.8;
      }
    };
  }
  update(0.25);
  return { object: root, update };
}

function makePhysicsScene(kind: string): AnimatedSceneController {
  const root = new THREE.Group();
  let update: (p: number) => void = () => {};

  if (kind === 'pendulumWave' || kind === 'newtonsCradle' || kind === 'foucaultSwing') {
    const isCradle = kind === 'newtonsCradle';
    const count = isCradle ? 5 : 15;
    const pivots: THREE.Group[] = [];
    const rodGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.95, 6);
    rodGeo.translate(0, -0.475, 0);
    const ballGeo = new THREE.SphereGeometry(isCradle ? 0.15 : 0.09, 14, 12);

    for (let i = 0; i < count; i++) {
      const pv = new THREE.Group();
      pv.position.set((i - (count - 1) / 2) * (isCradle ? 0.31 : 0.15), 0.75, 0);
      const col = isCradle ? 0xdbe7f3 : (i % 2 === 0 ? 0x39ff9e : 0x3ee8ff);
      pv.add(new THREE.Mesh(rodGeo, mat(0x8b98a9, 0x3ee8ff, 0.2)));
      const b = new THREE.Mesh(ballGeo, mat(col, col, 0.55));
      b.position.y = -0.95;
      pv.add(b);
      root.add(pv);
      pivots.push(pv);
    }

    root.rotation.y = isCradle ? 0.25 : 0.65;
    update = (phase) => {
      const a = phase * TAU;
      for (let i = 0; i < count; i++) {
        if (isCradle) {
          const swing = Math.sin(a);
          if (i === 0) pivots[i].rotation.z = Math.min(0, swing * 0.85);
          else if (i === count - 1) pivots[i].rotation.z = Math.max(0, swing * 0.85);
          else pivots[i].rotation.z = swing * 0.03;
        } else {
          // Classic pendulum wave: harmonic cycles per loop (3 + i)
          pivots[i].rotation.x = Math.sin(phase * TAU * (2 + (i % 6))) * 0.55;
        }
      }
    };
  } else if (kind === 'ripplePondGrid' || kind === 'audioSpectrum3D' || kind === 'voxelTowerWave' || kind === 'honeycombCells' || kind === 'voronoiCellsPulse') {
    const size = 7;
    const bars: Array<{ mesh: THREE.Mesh; x: number; z: number; dist: number; ang: number }> = [];
    const geo = new THREE.BoxGeometry(0.2, 1.0, 0.2);
    for (let ix = 0; ix < size; ix++) {
      for (let iz = 0; iz < size; iz++) {
        const x = (ix - 3) * 0.28;
        const z = (iz - 3) * 0.28;
        const dist = Math.hypot(x, z);
        const col = dist < 0.6 ? 0xffe066 : dist < 1.0 ? 0xff4d8d : 0x3ee8ff;
        const m = new THREE.Mesh(geo, mat(col, col, 0.45));
        root.add(m);
        bars.push({ mesh: m, x, z, dist, ang: Math.atan2(z, x) });
      }
    }
    root.rotation.set(0.45, 0.5, 0);
    update = (phase) => {
      const a = phase * TAU;
      for (const b of bars) {
        const w = 0.2 + (Math.sin(a * 2 - b.dist * 4.5) * 0.5 + 0.5) * 1.1;
        if (kind === 'audioSpectrum3D') {
          const eq = 0.2 + (Math.sin(a * 3 + b.ang * 3) * 0.5 + 0.5) * 1.1;
          b.mesh.scale.y = eq;
          b.mesh.position.set(b.x, eq * 0.5 - 0.5, b.z);
        } else {
          b.mesh.scale.y = w * 0.45;
          b.mesh.position.set(b.x, w * 0.25 - 0.3, b.z);
        }
      }
    };
  } else if (kind === 'standingStringHarmonic' || kind === 'magneticFieldLines') {
    const isStrings = kind === 'standingStringHarmonic';
    if (isStrings) {
      const rows: THREE.Mesh[][] = [];
      for (let s = 0; s < 4; s++) {
        const segs: THREE.Mesh[] = [];
        const col = s % 2 === 0 ? 0x39ff9e : 0x3ee8ff;
        for (let i = 0; i < 16; i++) {
          const m = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), mat(col, col, 0.75));
          root.add(m);
          segs.push(m);
        }
        rows.push(segs);
      }
      update = (phase) => {
        const a = phase * TAU;
        for (let s = 0; s < 4; s++) {
          for (let i = 0; i < 16; i++) {
            const xNorm = i / 15;
            const yOff = (s - 1.5) * 0.42 + Math.sin(xNorm * Math.PI * (s + 1)) * Math.sin(a * 2) * 0.24;
            rows[s][i].position.set((xNorm - 0.5) * 2.1, yOff, 0);
          }
        }
      };
    } else {
      const poleN = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 16), mat(0xff4d6d, 0xff2a6d, 0.65));
      poleN.position.y = 0.21;
      const poleS = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 16), mat(0x3ee8ff, 0x3ee8ff, 0.65));
      poleS.position.y = -0.21;
      root.add(poleN, poleS);
      const fluxBeads: Array<{ m: THREE.Mesh; loop: number; off: number }> = [];
      for (let l = 0; l < 6; l++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.015, 8, 36), mat(0x3ee8ff, 0x3ee8ff, 0.25));
        ring.rotation.y = (l / 6) * TAU;
        ring.position.set(Math.cos((l / 6) * TAU) * 0.55, 0, -Math.sin((l / 6) * TAU) * 0.55);
        root.add(ring);
        for (let b = 0; b < 4; b++) {
          const bead = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), mat(0x39ff9e, 0x39ff9e, 0.85));
          root.add(bead);
          fluxBeads.push({ m: bead, loop: (l / 6) * TAU, off: b / 4 });
        }
      }
      update = (phase) => {
        for (const fb of fluxBeads) {
          const th = ((phase + fb.off) % 1) * TAU;
          const r = 0.55 + Math.cos(th) * 0.55;
          fb.m.position.set(Math.cos(fb.loop) * r, Math.sin(th) * 0.55, -Math.sin(fb.loop) * r);
        }
      };
    }
  } else {
    // DNA unzipping, Lissajous beads, Fourier, Gyroscope
    const isGyro = kind === 'gyroscopeGimbal';
    const isDNA = kind === 'dnaDoubleWave' || kind === 'doubleHelixLadder';
    const count = isGyro ? 4 : 32;
    const nodes: THREE.Mesh[] = [];
    for (let i = 0; i < count; i++) {
      const geo = isGyro
        ? new THREE.TorusGeometry(0.35 + i * 0.22, 0.03, 10, 48)
        : new THREE.SphereGeometry(isDNA ? 0.08 : 0.075, 10, 8);
      const col = i % 2 === 0 ? 0x39ff9e : 0x3ee8ff;
      const m = new THREE.Mesh(geo, mat(col, col, 0.55));
      root.add(m);
      nodes.push(m);
    }
    update = (phase) => {
      const a = phase * TAU;
      if (isGyro) {
        for (let i = 0; i < nodes.length; i++) {
          nodes[i].rotation.set(a * (i + 1) * 0.5, a * (i % 2 === 0 ? 1 : -1), a * 0.3);
        }
        return;
      }
      for (let i = 0; i < nodes.length; i++) {
        const t = i / count;
        const ta = t * TAU + a;
        if (isDNA) {
          const strand = i % 2 === 0 ? 1 : -1;
          const spread = 0.45 + bloomEnvelope(phase, 0.1) * 0.35;
          nodes[i].position.set(Math.cos(ta * 2) * spread * strand, (t - 0.5) * 2.0, Math.sin(ta * 2) * spread * strand);
        } else {
          nodes[i].position.set(
            Math.sin(ta * 3) * 0.95,
            Math.sin(ta * 2 + phase * TAU) * 0.75,
            Math.cos(ta * 4) * 0.75,
          );
        }
      }
    };
  }
  update(0.25);
  return { object: root, update };
}

function makeGeoScene(kind: string): AnimatedSceneController {
  const root = new THREE.Group();
  let update: (p: number) => void = () => {};

  if (kind === 'rubiksTwist' || kind === 'mengerPulse') {
    const layers = [new THREE.Group(), new THREE.Group(), new THREE.Group()];
    layers.forEach((l) => root.add(l));
    const cGeo = new THREE.BoxGeometry(0.36, 0.36, 0.36);
    const cols = [0xff4d8d, 0x39ff9e, 0x3ee8ff, 0xffd166, 0xffffff, 0xff7b00];
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          if (kind === 'mengerPulse' && Math.abs(x) + Math.abs(y) + Math.abs(z) <= 1) continue;
          const m = new THREE.Mesh(cGeo, mat(cols[(x + y + z + 6) % cols.length], undefined, 0.25));
          m.position.set(x * 0.42, y * 0.42, z * 0.42);
          layers[y + 1].add(m);
        }
      }
    }
    root.rotation.set(0.45, 0.55, 0);
    update = (phase) => {
      const turn = easeInOutSine(bloomEnvelope(phase, 0)) * (Math.PI / 2);
      layers[0].rotation.y = -turn;
      layers[2].rotation.y = turn;
      layers[1].rotation.y = turn * 0.5;
    };
  } else if (kind === 'clockworkGears' || kind === 'escapementWheel' || kind === 'pistonEngine4') {
    const isPiston = kind === 'pistonEngine4';
    if (isPiston) {
      const pistons: THREE.Group[] = [];
      for (let i = 0; i < 4; i++) {
        const g = new THREE.Group();
        g.position.x = (i - 1.5) * 0.48;
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.3, 14), mat(0x3ee8ff, 0x3ee8ff, 0.45));
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 8), mat(0xffb020, 0xffb020, 0.35));
        rod.position.y = -0.4;
        g.add(head, rod);
        root.add(g);
        pistons.push(g);
      }
      update = (phase) => {
        for (let i = 0; i < 4; i++) {
          pistons[i].position.y = Math.sin(phase * TAU * 2 + (i * Math.PI) / 2) * 0.42;
        }
      };
    } else {
      const gears: THREE.Group[] = [];
      const specs = [
        { x: -0.52, y: 0.2, r: 0.52, dir: 1, col: 0xffb020 },
        { x: 0.48, y: 0.2, r: 0.44, dir: -1, col: 0x3ee8ff },
        { x: 0.0, y: -0.58, r: 0.36, dir: 1, col: 0x39ff9e },
      ];
      for (const sp of specs) {
        const g = new THREE.Group();
        g.position.set(sp.x, sp.y, 0);
        g.add(new THREE.Mesh(new THREE.TorusGeometry(sp.r, 0.08, 10, 24), mat(sp.col, sp.col, 0.35)));
        for (let t = 0; t < 10; t++) {
          const ang = (t / 10) * TAU;
          const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.14), mat(sp.col, sp.col, 0.45));
          tooth.position.set(Math.cos(ang) * (sp.r + 0.09), Math.sin(ang) * (sp.r + 0.09), 0);
          tooth.rotation.z = ang;
          g.add(tooth);
        }
        root.add(g);
        gears.push(g);
      }
      update = (phase) => {
        for (let i = 0; i < gears.length; i++) {
          gears[i].rotation.z = phase * TAU * specs[i].dir;
        }
      };
    }
  } else if (kind === 'spiralStairClimb') {
    const corePillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.0, 14), mat(0x3ee8ff, 0x3ee8ff, 0.45));
    root.add(corePillar);
    const steps: THREE.Group[] = [];
    const sGeo = new THREE.BoxGeometry(0.72, 0.08, 0.26);
    for (let i = 0; i < 18; i++) {
      const piv = new THREE.Group();
      const col = i % 2 === 0 ? 0xff4d8d : 0xffe066;
      const st = new THREE.Mesh(sGeo, mat(col, col, 0.45));
      st.position.x = 0.48;
      piv.add(st);
      root.add(piv);
      steps.push(piv);
    }
    update = (phase) => {
      for (let i = 0; i < steps.length; i++) {
        const sp = (phase + i / steps.length) % 1;
        steps[i].position.y = (sp - 0.5) * 1.9;
        steps[i].rotation.y = sp * TAU * 1.5;
        steps[i].scale.setScalar(0.55 + Math.sin(sp * Math.PI) * 0.6);
      }
    };
  } else {
    // Exploding Icosa / PyramidUnfold / PlatonicMorph / DominoSpiral / Kaleidoscope / Crystal
    const isDomino = kind === 'dominoSpiral';
    const isPyramid = kind === 'pyramidUnfold';
    const count = isPyramid ? 4 : isDomino ? 18 : 20;
    const pieces: THREE.Group[] = [];
    const pGeo = isPyramid
      ? new THREE.ConeGeometry(0.6, 1.0, 3)
      : isDomino
        ? new THREE.BoxGeometry(0.08, 0.58, 0.28)
        : new THREE.OctahedronGeometry(0.22, 0);

    for (let i = 0; i < count; i++) {
      const g = new THREE.Group();
      const ang = (i / count) * TAU;
      const col = i % 2 === 0 ? 0xff4d8d : 0x3ee8ff;
      const m = new THREE.Mesh(pGeo, mat(col, col, 0.42));
      if (isPyramid) {
        g.rotation.y = ang;
        m.position.set(0, 0.45, 0.35);
      } else if (isDomino) {
        g.position.set(Math.cos(ang) * 0.95, 0, Math.sin(ang) * 0.95);
        g.rotation.y = -ang;
      } else {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        g.userData.dir = new THREE.Vector3(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
      }
      g.add(m);
      root.add(g);
      pieces.push(g);
    }

    root.rotation.x = 0.35;
    update = (phase) => {
      const env = bloomEnvelope(phase, 0.05);
      for (let i = 0; i < pieces.length; i++) {
        if (isPyramid) {
          pieces[i].children[0].rotation.x = env * 1.25;
        } else if (isDomino) {
          const wave = Math.max(0, Math.sin(phase * TAU - (i / count) * TAU));
          pieces[i].children[0].rotation.x = wave * 1.05;
        } else {
          const dir = pieces[i].userData.dir as THREE.Vector3;
          const dist = 0.32 + env * 0.85;
          pieces[i].position.copy(dir).multiplyScalar(dist);
          pieces[i].rotation.set(phase * TAU + i, phase * TAU, 0);
        }
      }
    };
  }
  update(0.25);
  return { object: root, update };
}

function makeArtFxScene(kind: string): AnimatedSceneController {
  const root = new THREE.Group();
  let update: (p: number) => void = () => {};

  if (kind === 'beatingHeart3D') {
    const heart = new THREE.Group();
    const hMat = mat(0xff2a6d, 0xff1e56, 0.65);
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.48, 22, 18), hMat);
    l.position.set(-0.32, 0.25, 0);
    const r = new THREE.Mesh(new THREE.SphereGeometry(0.48, 22, 18), hMat.clone());
    r.position.set(0.32, 0.25, 0);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.95, 24), hMat.clone());
    tip.rotation.x = Math.PI;
    tip.position.y = -0.32;
    heart.add(l, r, tip);
    root.add(heart);

    const pulseRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.025, 10, 48), mat(0xff7eb3, 0xff4d8d, 0.8));
    root.add(pulseRing);
    update = (phase) => {
      const p = ((phase % 1) + 1) % 1;
      // Double lub-dub beat per cycle
      const beat1 = Math.exp(-Math.pow((p - 0.15) * 14, 2));
      const beat2 = 0.75 * Math.exp(-Math.pow((p - 0.32) * 14, 2));
      const beat = beat1 + beat2;
      heart.scale.setScalar(0.92 + beat * 0.24);
      pulseRing.scale.setScalar(0.55 + ((p + 0.1) % 1) * 1.15);
    };
  } else if (kind === 'fireworksBurst' || kind === 'fountainSpray' || kind === 'confettiBurst' || kind === 'lanternFestival') {
    const isFirework = kind === 'fireworksBurst';
    const count = 28;
    const sparks: Array<{ mesh: THREE.Mesh; dir: THREE.Vector3; off: number }> = [];
    const geo = new THREE.OctahedronGeometry(kind === 'lanternFestival' ? 0.15 : 0.13, 1);
    for (let i = 0; i < count; i++) {
      const col = i % 3 === 0 ? 0xff4d8d : i % 3 === 1 ? 0xffe066 : 0x3ee8ff;
      const m = new THREE.Mesh(geo, mat(col, col, 0.9));
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      root.add(m);
      sparks.push({
        mesh: m,
        dir: new THREE.Vector3(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)),
        off: i / count,
      });
    }
    update = (phase) => {
      for (let i = 0; i < sparks.length; i++) {
        const sp = sparks[i];
        if (isFirework) {
          const mp = (phase + (i >= 14 ? 0.5 : 0)) % 1;
          if (mp < 0.35) {
            sp.mesh.position.set(0, THREE.MathUtils.lerp(-1.0, 0.35, mp / 0.35), 0);
            sp.mesh.scale.setScalar(0.45);
          } else {
            const bt = (mp - 0.35) / 0.65;
            sp.mesh.position.set(
              sp.dir.x * bt * 1.25,
              0.35 + sp.dir.y * bt * 1.1 - bt * bt * 0.65,
              sp.dir.z * bt * 1.25,
            );
            sp.mesh.scale.setScalar((1 - bt) * 1.2 + 0.05);
          }
        } else {
          const mp = (phase + sp.off) % 1;
          const ang = sp.off * TAU * 3 + mp * TAU;
          const r = 0.25 + mp * 0.9;
          sp.mesh.position.set(Math.cos(ang) * r, -0.8 + mp * 1.8, Math.sin(ang) * r);
          sp.mesh.rotation.set(mp * TAU, ang, 0);
          sp.mesh.scale.setScalar(Math.sin(mp * Math.PI) * 1.1 + 0.2);
        }
      }
    };
  } else if (kind === 'candleFlame' || kind === 'campfireEmbers') {
    const isCandle = kind === 'candleFlame';
    if (isCandle) {
      const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.85, 16), mat(0xfff1e6, 0xffe4c4, 0.15));
      wax.position.y = -0.45;
      root.add(wax);
    } else {
      for (let i = 0; i < 4; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.3, 8), mat(0x6b3e26, 0x3b1e0a, 0.1));
        log.rotation.z = Math.PI / 2 - 0.18;
        log.rotation.y = (i / 4) * Math.PI;
        log.position.y = -0.6;
        root.add(log);
      }
    }
    const flames: THREE.Mesh[] = [];
    for (let i = 0; i < (isCandle ? 2 : 5); i++) {
      const f = new THREE.Mesh(
        new THREE.ConeGeometry(isCandle ? 0.18 - i * 0.05 : 0.22 - i * 0.02, isCandle ? 0.55 - i * 0.1 : 0.72, 12),
        mat(i % 2 === 0 ? 0xff6b00 : 0xffe066, i % 2 === 0 ? 0xff4500 : 0xffcc00, 0.9),
      );
      f.position.set(isCandle ? 0 : (i - 2) * 0.16, isCandle ? 0.22 : -0.15, isCandle ? 0 : ((i % 2) - 0.5) * 0.2);
      root.add(f);
      flames.push(f);
    }
    const sparks: THREE.Mesh[] = [];
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), mat(0xffe066, 0xff9e00, 0.9));
      root.add(s);
      sparks.push(s);
    }
    update = (phase) => {
      const a = phase * TAU;
      for (let i = 0; i < flames.length; i++) {
        flames[i].rotation.z = Math.sin(a * 3 + i) * 0.14;
        flames[i].scale.y = 0.85 + Math.cos(a * 4 + i * 1.3) * 0.22;
      }
      for (let i = 0; i < sparks.length; i++) {
        const sp = (phase + i / sparks.length) % 1;
        sparks[i].position.set(Math.sin(sp * TAU + i) * 0.35 * sp, -0.1 + sp * 1.25, Math.cos(sp * TAU + i) * 0.35 * sp);
        sparks[i].scale.setScalar((1 - sp) * 1.1 + 0.1);
      }
    };
  } else if (kind === 'hourglassFlow') {
    const bulbMat = mat(0x70f8ff, 0x3ee8ff, 0.35, false, true);
    const topCone = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.88, 16), bulbMat);
    topCone.rotation.x = Math.PI;
    topCone.position.y = 0.44;
    const botCone = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.88, 16), bulbMat.clone());
    botCone.position.y = -0.44;
    root.add(topCone, botCone);
    const grains: THREE.Mesh[] = [];
    for (let i = 0; i < 16; i++) {
      const g = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), mat(0xffe066, 0xffb020, 0.85));
      root.add(g);
      grains.push(g);
    }
    update = (phase) => {
      const flip = easeInOutSine(Math.max(0, (phase - 0.8) / 0.2));
      root.rotation.z = flip * Math.PI;
      for (let i = 0; i < grains.length; i++) {
        const gp = (phase * 2 + i / grains.length) % 1;
        grains[i].position.set(Math.sin(i * 2) * 0.04, THREE.MathUtils.lerp(0.35, -0.75, gp), Math.cos(i * 2) * 0.04);
      }
    };
  } else if (kind === 'windmillBlades' || kind === 'carouselSpin') {
    const isWindmill = kind === 'windmillBlades';
    if (isWindmill) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 1.35, 10), mat(0xdbe7f3, 0x3ee8ff, 0.25));
      tower.position.y = -0.3;
      root.add(tower);
      const hub = new THREE.Group();
      hub.position.set(0, 0.3, 0.34);
      for (let i = 0; i < 4; i++) {
        const arm = new THREE.Group();
        arm.rotation.z = (i / 4) * TAU;
        const sail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.85, 0.04), mat(0xffb020, 0xff9e00, 0.55, false, i % 2 === 1));
        sail.position.y = 0.52;
        arm.add(sail);
        hub.add(arm);
      }
      root.add(hub);
      update = (phase) => {
        hub.rotation.z = -phase * TAU;
      };
    } else {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.4, 12), mat(0xffe066, 0xffb020, 0.5));
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.48, 16), mat(0xff4d8d, 0xff2a85, 0.55));
      roof.position.y = 0.65;
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.1, 20), mat(0x3ee8ff, 0x3ee8ff, 0.35));
      deck.position.y = -0.65;
      const car = new THREE.Group();
      car.add(pole, roof, deck);
      const rides: THREE.Mesh[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.15, 6), mat(0xffe066, 0xffe066, 0.4));
        rod.position.set(Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72);
        car.add(rod);
        const seat = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 1), mat(i % 2 === 0 ? 0xff4d8d : 0x39ff9e, undefined, 0.7));
        seat.position.set(Math.cos(a) * 0.72, 0, Math.sin(a) * 0.72);
        car.add(seat);
        rides.push(seat);
      }
      root.add(car);
      root.rotation.x = 0.25;
      update = (phase) => {
        const a = phase * TAU;
        car.rotation.y = a;
        for (let i = 0; i < rides.length; i++) {
          rides[i].position.y = Math.sin(a * 2 + i * 1.05) * 0.32;
        }
      };
    }
  } else {
    // Aurora / Mandala / Bell Chime
    const spokes: THREE.Mesh[] = [];
    for (let i = 0; i < 12; i++) {
      const col = i % 2 === 0 ? 0xffb020 : 0xff4d8d;
      const m = new THREE.Mesh(
        kind === 'auroraBorealis' ? new THREE.BoxGeometry(0.18, 1.35, 0.05) : new THREE.ConeGeometry(0.14, 0.85, 6),
        mat(col, col, 0.6),
      );
      root.add(m);
      spokes.push(m);
    }
    const core = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.05, 10, 40), mat(0x3ee8ff, 0x3ee8ff, 0.55));
    root.add(core);
    update = (phase) => {
      const a = phase * TAU;
      core.rotation.set(a, a * 0.5, 0);
      for (let i = 0; i < spokes.length; i++) {
        const ang = (i / spokes.length) * TAU + a;
        if (kind === 'auroraBorealis') {
          const x = (i - 5.5) * 0.22;
          spokes[i].position.set(x, Math.sin(a + i * 0.6) * 0.22, Math.cos(a + i * 0.5) * 0.35);
          spokes[i].scale.y = 0.7 + Math.sin(a * 2 + i) * 0.35;
        } else {
          spokes[i].position.set(Math.cos(ang) * 0.55, Math.sin(ang) * 0.55, 0);
          spokes[i].rotation.z = ang - Math.PI / 2;
          spokes[i].scale.y = 0.8 + Math.sin(a * 3 + i) * 0.25;
        }
      }
    };
  }
  update(0.25);
  return { object: root, update };
}

const CATALOG_BUILDERS: Record<string, () => AnimatedSceneController> = {
  // Nature Flowers
  sakuraBlossom: () =>
    makeFlowerScene({
      tiers: [
        { count: 5, radius: 0.16, len: 1.25, width: 0.82, cup: 0.22, closed: 0.22, open: 1.22, color: 0xff94c2 },
        { count: 5, radius: 0.12, len: 0.92, width: 0.6, cup: 0.18, closed: 0.1, open: 0.75, color: 0xffd1e6 },
      ],
      coreColor: 0xffe484,
      stemColor: 0x6b4f3a,
      moteColor: 0xffb3d9,
      spinRate: 0.2,
    }),
  sunflowerBloom: () =>
    makeFlowerScene({
      tiers: [
        { count: 16, radius: 0.34, len: 1.15, width: 0.28, cup: 0.1, closed: 0.18, open: 1.45, color: 0xffc300 },
        { count: 12, radius: 0.28, len: 0.95, width: 0.24, cup: 0.1, closed: 0.1, open: 1.15, color: 0xffe066 },
      ],
      coreColor: 0x4a2c0a,
      stemColor: 0x3fa34d,
      moteColor: 0xffe066,
      stamens: 12,
    }),
  roseUnfurl: () =>
    makeFlowerScene({
      tiers: [
        { count: 8, radius: 0.22, len: 1.22, width: 0.72, cup: 0.32, closed: 0.14, open: 1.18, color: 0xd90429 },
        { count: 7, radius: 0.17, len: 1.05, width: 0.62, cup: 0.28, closed: 0.08, open: 0.82, color: 0xef233c },
        { count: 6, radius: 0.12, len: 0.88, width: 0.48, cup: 0.25, closed: 0.02, open: 0.45, color: 0xff758f },
      ],
      coreColor: 0xffb3c1,
      stemColor: 0x2d6a4f,
      moteColor: 0xff758f,
    }),
  orchidBloom: () =>
    makeFlowerScene({
      tiers: [
        { count: 3, radius: 0.16, len: 1.32, width: 0.68, cup: 0.26, closed: 0.15, open: 1.35, color: 0xc77dff },
        { count: 4, radius: 0.14, len: 1.0, width: 0.5, cup: 0.2, closed: 0.1, open: 0.88, color: 0xf7b2ff },
      ],
      coreColor: 0xffe066,
      stemColor: 0x40916c,
      moteColor: 0xe0aaff,
    }),
  waterLilyBloom: () =>
    makeFlowerScene({
      tiers: [
        { count: 10, radius: 0.22, len: 1.25, width: 0.48, cup: 0.2, closed: 0.25, open: 1.38, color: 0xf4f9ff },
        { count: 8, radius: 0.15, len: 1.02, width: 0.4, cup: 0.18, closed: 0.12, open: 0.9, color: 0xffb5d8 },
      ],
      coreColor: 0xffd166,
      stemColor: 0x2a9d8f,
      moteColor: 0x70f8ff,
      ripples: true,
    }),
  dandelionPuff: () =>
    makeFlowerScene({
      tiers: [
        { count: 16, radius: 0.2, len: 1.25, width: 0.12, cup: 0.05, closed: 0.15, open: 1.48, color: 0xf8f9fa },
        { count: 12, radius: 0.15, len: 1.05, width: 0.1, cup: 0.05, closed: 0.08, open: 0.92, color: 0xdbe7f3 },
      ],
      coreColor: 0xffe066,
      stemColor: 0x52b788,
      moteColor: 0xffffff,
      stamens: 18,
    }),
  hibiscusBloom: () =>
    makeFlowerScene({
      tiers: [{ count: 5, radius: 0.18, len: 1.4, width: 0.86, cup: 0.28, closed: 0.18, open: 1.25, color: 0xff4d6d }],
      coreColor: 0xffe066,
      stemColor: 0x40916c,
      moteColor: 0xffa69e,
      stamens: 16,
    }),
  tulipCup: () =>
    makeFlowerScene({
      tiers: [{ count: 6, radius: 0.18, len: 1.28, width: 0.65, cup: 0.34, closed: 0.06, open: 0.82, color: 0xff6b35 }],
      coreColor: 0xffd166,
      stemColor: 0x2d6a4f,
      moteColor: 0xffe066,
    }),
  daisyOpen: () =>
    makeFlowerScene({
      tiers: [
        { count: 14, radius: 0.24, len: 1.18, width: 0.3, cup: 0.12, closed: 0.22, open: 1.42, color: 0xffffff },
      ],
      coreColor: 0xffd166,
      stemColor: 0x40916c,
      moteColor: 0xfff3b0,
    }),
  chrysanthemum: () =>
    makeFlowerScene({
      tiers: [
        { count: 12, radius: 0.24, len: 1.25, width: 0.24, cup: 0.14, closed: 0.22, open: 1.38, color: 0xff5eb3 },
        { count: 12, radius: 0.18, len: 1.05, width: 0.2, cup: 0.14, closed: 0.12, open: 0.96, color: 0xff9ec7 },
        { count: 10, radius: 0.12, len: 0.84, width: 0.18, cup: 0.12, closed: 0.04, open: 0.54, color: 0xffe0f0 },
      ],
      coreColor: 0xffe066,
      stemColor: 0x2a9d8f,
      moteColor: 0xff9ec7,
    }),

  // Bio Swarm & Nature
  monarchFlutter: () => makeBioSwarmScene('monarchFlutter'),
  dragonflyHover: () => makeBioSwarmScene('dragonflyHover'),
  koiSwimSpiral: () => makeBioSwarmScene('koiSwimSpiral'),
  mantaGlide: () => makeBioSwarmScene('mantaGlide'),
  fireflyMeadow: () => makeBioSwarmScene('fireflyMeadow'),
  coralReefPulse: () => makeBioSwarmScene('coralReefPulse'),
  bambooSway: () => makeBioSwarmScene('bambooSway'),
  venusTrapSnap: () => makeBioSwarmScene('venusTrapSnap'),

  // Cosmos & Space
  solarSystemOrbit: () => makeCosmosScene('solarSystemOrbit'),
  saturnMoons: () => makeCosmosScene('saturnMoons'),
  binaryStarDance: () => makeCosmosScene('binaryStarDance'),
  dysonSwarm: () => makeCosmosScene('dysonSwarm'),
  pulsarLighthouse: () => makeCosmosScene('pulsarLighthouse'),
  blackHoleAccretion: () => makeCosmosScene('blackHoleAccretion'),
  wormholeTunnel: () => makeCosmosScene('wormholeTunnel'),
  meteorShower: () => makeCosmosScene('meteorShower'),
  galaxySpiralArms: () => makeCosmosScene('galaxySpiralArms'),
  nebulaCloudMorph: () => makeCosmosScene('nebulaCloudMorph'),
  eclipseAlignment: () => makeCosmosScene('eclipseAlignment'),
  cometTailSweep: () => makeCosmosScene('cometTailSweep'),
  ringStationSpin: () => makeCosmosScene('ringStationSpin'),
  gravityWellWave: () => makeCosmosScene('gravityWellWave'),
  starClusterBirth: () => makeCosmosScene('starClusterBirth'),
  rocketBoosters: () => makeCosmosScene('rocketBoosters'),
  warpDriveGrid: () => makeCosmosScene('warpDriveGrid'),

  // Cyber & Sci-Fi
  arcReactorCore: () => makeCyberScene('arcReactorCore'),
  reactorMeltdown: () => makeCyberScene('reactorMeltdown'),
  radarSweep3D: () => makeCyberScene('radarSweep3D'),
  synthwaveSunGrid: () => makeCyberScene('synthwaveSunGrid'),
  hologramGlobe: () => makeCyberScene('hologramGlobe'),
  matrixRain3D: () => makeCyberScene('matrixRain3D'),
  laserVaultGrid: () => makeCyberScene('laserVaultGrid'),
  hudTargetLock: () => makeCyberScene('hudTargetLock'),
  cyberEyeScan: () => makeCyberScene('cyberEyeScan'),
  shieldHexDome: () => makeCyberScene('shieldHexDome'),
  teleportBeam: () => makeCyberScene('teleportBeam'),
  dataStreamHelix: () => makeCyberScene('dataStreamHelix'),
  glitchTesseract: () => makeCyberScene('glitchTesseract'),
  mechaTurbine: () => makeCyberScene('mechaTurbine'),
  neuralSynapse: () => makeCyberScene('neuralSynapse'),
  serverBladePulse: () => makeCyberScene('serverBladePulse'),
  scannerBeamWall: () => makeCyberScene('scannerBeamWall'),
  quantumGateLock: () => makeCyberScene('quantumGateLock'),

  // Physics & Wave Math
  ripplePondGrid: () => makePhysicsScene('ripplePondGrid'),
  audioSpectrum3D: () => makePhysicsScene('audioSpectrum3D'),
  dnaDoubleWave: () => makePhysicsScene('dnaDoubleWave'),
  pendulumWave: () => makePhysicsScene('pendulumWave'),
  newtonsCradle: () => makePhysicsScene('newtonsCradle'),
  lissajousRibbon: () => makePhysicsScene('lissajousRibbon'),
  morseTorusPulse: () => makePhysicsScene('morseTorusPulse'),
  standingStringHarmonic: () => makePhysicsScene('standingStringHarmonic'),
  breathingMobius: () => makePhysicsScene('breathingMobius'),
  kleinPulseLoop: () => makePhysicsScene('kleinPulseLoop'),
  parametricRose3D: () => makePhysicsScene('parametricRose3D'),
  fourierEpicycles: () => makePhysicsScene('fourierEpicycles'),
  plasmaFilament: () => makePhysicsScene('plasmaFilament'),
  gyroscopeGimbal: () => makePhysicsScene('gyroscopeGimbal'),
  foucaultSwing: () => makePhysicsScene('foucaultSwing'),
  doubleHelixLadder: () => makePhysicsScene('doubleHelixLadder'),
  voronoiCellsPulse: () => makePhysicsScene('voronoiCellsPulse'),
  magneticFieldLines: () => makePhysicsScene('magneticFieldLines'),

  // Crystals & Geo
  rubiksTwist: () => makeGeoScene('rubiksTwist'),
  platonicMorph: () => makeGeoScene('platonicMorph'),
  explodingIcosa: () => makeGeoScene('explodingIcosa'),
  voxelTowerWave: () => makePhysicsScene('voxelTowerWave'),
  pyramidUnfold: () => makeGeoScene('pyramidUnfold'),
  origamiLotusFold: () => makeGeoScene('origamiLotusFold'),
  geodesicPulse: () => makeGeoScene('geodesicPulse'),
  kaleidoscopePrism: () => makeGeoScene('kaleidoscopePrism'),
  clockworkGears: () => makeGeoScene('clockworkGears'),
  escapementWheel: () => makeGeoScene('escapementWheel'),
  sierpinskiBreathe: () => makeGeoScene('sierpinskiBreathe'),
  mengerPulse: () => makeGeoScene('mengerPulse'),
  ribbonCrown: () => makeGeoScene('ribbonCrown'),
  spiralStairClimb: () => makeGeoScene('spiralStairClimb'),
  facetedDiamond: () => makeGeoScene('facetedDiamond'),
  pistonEngine4: () => makeGeoScene('pistonEngine4'),
  dominoSpiral: () => makeGeoScene('dominoSpiral'),
  honeycombCells: () => makePhysicsScene('honeycombCells'),

  // Art & Optical FX
  beatingHeart3D: () => makeArtFxScene('beatingHeart3D'),
  phoenixWings: () => makeBioSwarmScene('phoenixWings'),
  owlFlight: () => makeBioSwarmScene('owlFlight'),
  carouselSpin: () => makeArtFxScene('carouselSpin'),
  auroraBorealis: () => makeArtFxScene('auroraBorealis'),
  fireworksBurst: () => makeArtFxScene('fireworksBurst'),
  fountainSpray: () => makeArtFxScene('fountainSpray'),
  candleFlame: () => makeArtFxScene('candleFlame'),
  campfireEmbers: () => makeArtFxScene('campfireEmbers'),
  lanternFestival: () => makeArtFxScene('lanternFestival'),
  windmillBlades: () => makeArtFxScene('windmillBlades'),
  bellChimeSway: () => makeArtFxScene('bellChimeSway'),
  mandalaWheel: () => makeArtFxScene('mandalaWheel'),
  hourglassFlow: () => makeArtFxScene('hourglassFlow'),
  confettiBurst: () => makeArtFxScene('confettiBurst'),
  dragonSerpent: () => makeBioSwarmScene('dragonSerpent'),
  eyeBlinkOrbit: () => makeCyberScene('eyeBlinkOrbit'),
};

export function createCatalogAnimatedScene(id: AnimatedSceneId): AnimatedSceneController {
  const builder = CATALOG_BUILDERS[id];
  if (builder) return builder();
  return CATALOG_BUILDERS.sakuraBlossom();
}

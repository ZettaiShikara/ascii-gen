import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { normalizeObject3D } from './dispose';

function makeMat(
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

export function createGyroscope(): THREE.Object3D {
  const group = new THREE.Group();
  const ringMat = makeMat(0x9eeeff, { metalness: 0.55, roughness: 0.24 });

  const r1 = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.06, 18, 72), ringMat);
  const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 18, 64), ringMat.clone());
  r2.rotation.x = Math.PI * 0.35;
  r2.rotation.y = Math.PI * 0.2;

  const r3 = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.055, 16, 56), ringMat.clone());
  r3.rotation.y = Math.PI * 0.45;
  r3.rotation.z = Math.PI * 0.25;

  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 32, 24),
    makeMat(0x39ff9e, { emissive: 0x105532, roughness: 0.2 }),
  );
  const axle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 2.5, 12),
    makeMat(0xdce7f3, { metalness: 0.6 }),
  );

  group.add(r1, r2, r3, core, axle);
  return normalizeObject3D(group, 2.55);
}

export function createAtomModel(): THREE.Object3D {
  const group = new THREE.Group();
  const nucleusMatA = makeMat(0x39ff9e, { roughness: 0.25 });
  const nucleusMatB = makeMat(0x3ee8ff, { roughness: 0.25 });

  const offsets = [
    [0.11, 0.08, 0.06],
    [-0.12, -0.06, 0.09],
    [0.04, -0.13, -0.07],
    [-0.08, 0.11, -0.09],
    [0, 0, 0.14],
    [0, 0, -0.14],
  ];
  offsets.forEach(([x, y, z], i) => {
    const p = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 20, 16),
      i % 2 === 0 ? nucleusMatA.clone() : nucleusMatB.clone(),
    );
    p.position.set(x, y, z);
    group.add(p);
  });

  const orbitMat = makeMat(0xd8ecff, { roughness: 0.3, metalness: 0.3 });
  const electronMat = makeMat(0xffc857, { emissive: 0x442200 });

  for (let i = 0; i < 3; i++) {
    const orbitGroup = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.035, 14, 80), orbitMat.clone());
    ring.scale.y = 0.45;
    orbitGroup.add(ring);

    const electron = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 14), electronMat.clone());
    const angle = i * 2.1;
    electron.position.set(Math.cos(angle) * 1.22, Math.sin(angle) * 1.22 * 0.45, 0);
    orbitGroup.add(electron);

    orbitGroup.rotation.z = (i * Math.PI) / 3;
    orbitGroup.rotation.x = 0.45;
    group.add(orbitGroup);
  }

  return normalizeObject3D(group, 2.6);
}

export function createSaturn(): THREE.Object3D {
  const group = new THREE.Group();
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(0.75, 48, 32),
    makeMat(0xf3d49b, { roughness: 0.48 }),
  );
  group.add(planet);

  const ringGeo = new THREE.RingGeometry(0.95, 1.75, 80, 4);
  const pos = ringGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c1 = new THREE.Color(0xffe7ba);
  const c2 = new THREE.Color(0x9a7b56);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const r = Math.hypot(pos.getX(i), pos.getY(i));
    const band = Math.sin((r - 0.95) * 28) * 0.5 + 0.5;
    tmp.lerpColors(c2, c1, band);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  ringGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const rings = new THREE.Mesh(
    ringGeo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.55,
    }),
  );
  rings.rotation.x = Math.PI * 0.48;
  group.add(rings);

  group.rotation.z = 0.32;
  group.rotation.x = 0.25;
  return normalizeObject3D(group, 2.75);
}

export function createRocket(): THREE.Object3D {
  const group = new THREE.Group();
  const bodyMat = makeMat(0xe8eff7, { roughness: 0.28, metalness: 0.35 });
  const accentMat = makeMat(0xff4f6d, { roughness: 0.32 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 1.45, 28), bodyMat);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.72, 28), accentMat);
  nose.position.y = 1.08;

  const porthole = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.035, 12, 24),
    makeMat(0x3ee8ff, { metalness: 0.6 }),
  );
  porthole.position.set(0, 0.24, 0.37);

  const nozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.34, 0.28, 20),
    makeMat(0x566270, { metalness: 0.7 }),
  );
  nozzle.position.y = -0.84;

  const plume = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.55, 18),
    new THREE.MeshBasicMaterial({ color: 0xffb347 }),
  );
  plume.rotation.x = Math.PI;
  plume.position.y = -1.25;

  group.add(body, nose, porthole, nozzle, plume);

  for (let i = 0; i < 4; i++) {
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(0.42, -0.35);
    finShape.lineTo(0.42, -0.68);
    finShape.lineTo(0, -0.46);
    finShape.closePath();

    const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.05, bevelEnabled: false });
    finGeo.translate(0.38, -0.22, -0.025);
    const fin = new THREE.Mesh(finGeo, accentMat.clone());
    fin.rotation.y = (i * Math.PI) / 2;
    group.add(fin);
  }

  group.rotation.z = -0.35;
  return normalizeObject3D(group, 2.65);
}

export function createSciFiFighter(): THREE.Object3D {
  const group = new THREE.Group();
  const hullMat = makeMat(0xc8d6e5, { roughness: 0.28, metalness: 0.5 });
  const trimMat = makeMat(0x3ee8ff, { roughness: 0.25 });

  const fuselage = new THREE.Mesh(new THREE.ConeGeometry(0.34, 2.3, 6), hullMat);
  fuselage.rotation.x = Math.PI / 2;

  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 20, 14),
    makeMat(0x39ff9e, { metalness: 0.7, roughness: 0.12 }),
  );
  canopy.scale.set(0.78, 0.55, 1.85);
  canopy.position.set(0, 0.16, 0.15);

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.55);
  wingShape.lineTo(1.35, -0.65);
  wingShape.lineTo(1.35, -0.95);
  wingShape.lineTo(0.22, -0.75);
  wingShape.lineTo(0, -0.95);
  wingShape.closePath();

  const rightWingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.06, bevelEnabled: false });
  rightWingGeo.rotateX(-Math.PI / 2);
  const rightWing = new THREE.Mesh(rightWingGeo, hullMat.clone());

  const leftWing = rightWing.clone();
  leftWing.scale.x = -1;

  const cannonGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.9, 10);
  cannonGeo.rotateX(Math.PI / 2);
  const cLeft = new THREE.Mesh(cannonGeo, trimMat);
  cLeft.position.set(-1.1, 0, -0.25);
  const cRight = new THREE.Mesh(cannonGeo.clone(), trimMat.clone());
  cRight.position.set(1.1, 0, -0.25);

  group.add(fuselage, canopy, rightWing, leftWing, cLeft, cRight);
  group.rotation.x = 0.28;
  group.rotation.y = -0.35;
  return normalizeObject3D(group, 2.75);
}

export function createUfo(): THREE.Object3D {
  const group = new THREE.Group();
  const metalMat = makeMat(0xbecbd9, { metalness: 0.72, roughness: 0.22 });

  const saucerTop = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.45, 0.26, 48), metalMat);
  saucerTop.position.y = 0.08;
  const saucerBottom = new THREE.Mesh(
    new THREE.CylinderGeometry(1.45, 0.52, 0.24, 48),
    metalMat.clone(),
  );
  saucerBottom.position.y = -0.14;

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.58, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.5),
    makeMat(0x5ef2ff, { roughness: 0.14, metalness: 0.45 }),
  );
  dome.position.y = 0.18;

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(1.44, 0.045, 14, 64),
    makeMat(0x39ff9e, { emissive: 0x0e4428 }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.03;

  const beamRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.36, 0.04, 12, 36),
    makeMat(0x3ee8ff),
  );
  beamRing.rotation.x = Math.PI / 2;
  beamRing.position.y = -0.28;

  group.add(saucerTop, saucerBottom, dome, rim, beamRing);
  group.rotation.x = 0.35;
  group.rotation.z = -0.18;
  return normalizeObject3D(group, 2.75);
}

export function createGridGlobe(): THREE.Object3D {
  const group = new THREE.Group();
  const inner = new THREE.Mesh(
    new THREE.SphereGeometry(1.06, 32, 24),
    makeMat(0x1f4b6e, { roughness: 0.55 }),
  );
  const cage = new THREE.Mesh(
    new THREE.SphereGeometry(1.18, 22, 14),
    new THREE.MeshBasicMaterial({ color: 0x62f5ff, wireframe: true }),
  );
  const equator = new THREE.Mesh(
    new THREE.TorusGeometry(1.36, 0.03, 12, 64),
    makeMat(0x39ff9e),
  );
  equator.rotation.x = Math.PI * 0.42;

  group.add(inner, cage, equator);
  group.rotation.z = 0.28;
  return normalizeObject3D(group, 2.6);
}

export function createHourglass(): THREE.Object3D {
  const group = new THREE.Group();
  const glassMat = makeMat(0xcdefff, { roughness: 0.18, metalness: 0.35 });
  const frameMat = makeMat(0xd4a359, { roughness: 0.35, metalness: 0.6 });

  const topCone = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.05, 32), glassMat);
  topCone.rotation.x = Math.PI;
  topCone.position.y = 0.52;

  const botCone = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.05, 32), glassMat.clone());
  botCone.position.y = -0.52;

  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.14, 32), frameMat);
  topCap.position.y = 1.1;
  const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.14, 32), frameMat.clone());
  botCap.position.y = -1.1;

  group.add(topCone, botCone, topCap, botCap);

  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3;
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 2.2, 12),
      frameMat.clone(),
    );
    pillar.position.set(Math.cos(angle) * 0.78, 0, Math.sin(angle) * 0.78);
    group.add(pillar);
  }

  return normalizeObject3D(group, 2.55);
}

export function createCrown(): THREE.Object3D {
  const group = new THREE.Group();
  const goldMat = makeMat(0xffca4b, { metalness: 0.72, roughness: 0.24 });
  const jewelMat = makeMat(0x3ee8ff, { roughness: 0.15 });

  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.88, 0.42, 36, 1, false), goldMat);
  band.position.y = -0.25;
  group.add(band);

  const spikes = 8;
  for (let i = 0; i < spikes; i++) {
    const angle = (i / spikes) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.85, 6), goldMat.clone());
    spike.position.set(Math.cos(angle) * 0.92, 0.34, Math.sin(angle) * 0.92);
    spike.rotation.z = -Math.cos(angle) * 0.18;
    spike.rotation.x = Math.sin(angle) * 0.18;
    group.add(spike);

    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), jewelMat.clone());
    jewel.position.set(Math.cos(angle) * 1.0, 0.8, Math.sin(angle) * 1.0);
    group.add(jewel);
  }

  group.rotation.x = 0.25;
  return normalizeObject3D(group, 2.5);
}

export function createCyberSword(): THREE.Object3D {
  const group = new THREE.Group();
  const bladeMat = makeMat(0xdbe9f6, { metalness: 0.85, roughness: 0.14 });
  const guardMat = makeMat(0x39ff9e, { metalness: 0.5, roughness: 0.25 });

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.14, 0);
  bladeShape.lineTo(0.14, 0);
  bladeShape.lineTo(0.11, 1.85);
  bladeShape.lineTo(0, 2.28);
  bladeShape.lineTo(-0.11, 1.85);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, -0.35, -0.03);
  const blade = new THREE.Mesh(bladeGeo, bladeMat);

  const guard = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.14, 0.24, 3, 0.04), guardMat);
  guard.position.y = -0.38;

  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.08, 0.65, 16),
    makeMat(0x283240, { roughness: 0.65 }),
  );
  grip.position.y = -0.75;

  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), guardMat.clone());
  pommel.position.y = -1.12;

  group.add(blade, guard, grip, pommel);
  group.rotation.z = -0.45;
  return normalizeObject3D(group, 2.75);
}

export function createHeart(): THREE.Object3D {
  const s = new THREE.Shape();
  s.moveTo(0, 0.35);
  s.bezierCurveTo(0, 0.9, -0.95, 0.95, -0.95, 0.25);
  s.bezierCurveTo(-0.95, -0.35, -0.2, -0.75, 0, -1.05);
  s.bezierCurveTo(0.2, -0.75, 0.95, -0.35, 0.95, 0.25);
  s.bezierCurveTo(0.95, 0.95, 0, 0.9, 0, 0.35);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 5,
    curveSegments: 24,
  });
  geo.center();
  const mesh = new THREE.Mesh(geo, makeMat(0xff5277, { roughness: 0.25 }));
  return normalizeObject3D(mesh, 2.45);
}

export function createStar5(): THREE.Object3D {
  const shape = new THREE.Shape();
  const outerR = 1.25;
  const innerR = 0.54;
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = -Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.26,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  geo.center();
  return normalizeObject3D(new THREE.Mesh(geo, makeMat(0xffe066, { roughness: 0.25 })), 2.5);
}

export function createSpiralGalaxy(): THREE.Object3D {
  const group = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 24, 18),
    new THREE.MeshBasicMaterial({ color: 0xfff3d1 }),
  );
  group.add(core);

  const armStars = 140;
  const starGeo = new THREE.OctahedronGeometry(0.055, 0);
  const innerCol = new THREE.Color(0xfff1c4);
  const outerCol = new THREE.Color(0x4fd5ff);

  for (let arm = 0; arm < 2; arm++) {
    for (let i = 0; i < armStars; i++) {
      const t = i / armStars;
      const radius = 0.22 + t * 1.45;
      const angle = arm * Math.PI + t * Math.PI * 3.2 + Math.sin(i * 1.7) * 0.22;
      const spread = (1 - t * 0.4) * 0.14;
      const c = new THREE.Color().lerpColors(innerCol, outerCol, t);
      const star = new THREE.Mesh(starGeo, new THREE.MeshBasicMaterial({ color: c }));
      star.position.set(
        Math.cos(angle) * radius + Math.cos(i * 3.1) * spread,
        Math.sin(i * 5.3) * 0.08 * (1 - t * 0.5),
        Math.sin(angle) * radius + Math.sin(i * 2.7) * spread,
      );
      star.scale.setScalar(0.55 + (1 - t) * 0.8);
      group.add(star);
    }
  }

  group.rotation.x = 0.55;
  return normalizeObject3D(group, 2.75);
}

export function createLissajousKnot(): THREE.Object3D {
  const pts: THREE.Vector3[] = [];
  const samples = 240;
  for (let i = 0; i <= samples; i++) {
    const t = (i / samples) * Math.PI * 2;
    pts.push(
      new THREE.Vector3(
        Math.sin(2 * t) * 0.95,
        Math.sin(3 * t) * 0.95,
        Math.cos(5 * t) * 0.55,
      ),
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const geo = new THREE.TubeGeometry(curve, 220, 0.14, 16, true);
  return normalizeObject3D(new THREE.Mesh(geo, makeMat(0xa8e8ff, { roughness: 0.25 })), 2.55);
}

export function createPineTree(): THREE.Object3D {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.22, 0.7, 10),
    makeMat(0x7c5338, { roughness: 0.8 }),
  );
  trunk.position.y = -0.85;
  group.add(trunk);

  const leafMat = makeMat(0x39d98a, { flatShading: true, roughness: 0.5 });
  const tiers = [
    { r: 1.05, h: 0.85, y: -0.25 },
    { r: 0.84, h: 0.8, y: 0.22 },
    { r: 0.62, h: 0.75, y: 0.66 },
    { r: 0.4, h: 0.68, y: 1.08 },
  ];
  tiers.forEach((tier, i) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 7), leafMat.clone());
    cone.position.y = tier.y;
    cone.rotation.y = i * 0.45;
    group.add(cone);
  });

  return normalizeObject3D(group, 2.55);
}

export function createRobotHead(): THREE.Object3D {
  const group = new THREE.Group();
  const headMat = makeMat(0xc5d3e3, { metalness: 0.45, roughness: 0.3 });
  const darkMat = makeMat(0x1b2430, { roughness: 0.5 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x39ff9e });

  const cranium = new THREE.Mesh(new RoundedBoxGeometry(1.45, 1.35, 1.25, 4, 0.16), headMat);
  const visor = new THREE.Mesh(new RoundedBoxGeometry(1.16, 0.42, 0.16, 2, 0.05), darkMat);
  visor.position.set(0, 0.14, 0.58);

  const eyeGeo = new THREE.BoxGeometry(0.28, 0.16, 0.08);
  const eyeL = new THREE.Mesh(eyeGeo, glowMat);
  eyeL.position.set(-0.28, 0.14, 0.65);
  const eyeR = new THREE.Mesh(eyeGeo.clone(), glowMat.clone());
  eyeR.position.set(0.28, 0.14, 0.65);

  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 0.1), darkMat.clone());
  mouth.position.set(0, -0.34, 0.6);

  const earGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.16, 16);
  earGeo.rotateZ(Math.PI / 2);
  const earL = new THREE.Mesh(earGeo, headMat.clone());
  earL.position.set(-0.78, 0.08, 0);
  const earR = new THREE.Mesh(earGeo.clone(), headMat.clone());
  earR.position.set(0.78, 0.08, 0);

  const antennaStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.45, 10), headMat.clone());
  antennaStem.position.set(0, 0.85, 0);
  const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), glowMat.clone());
  antennaTip.position.set(0, 1.1, 0);

  group.add(cranium, visor, eyeL, eyeR, mouth, earL, earR, antennaStem, antennaTip);
  return normalizeObject3D(group, 2.45);
}

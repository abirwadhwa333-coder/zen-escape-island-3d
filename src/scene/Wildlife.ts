import * as THREE from 'three';
import type { MaterialSet } from '../utils/materials';
import type { QualityPreset } from '../types';
import { createDriftParticles, type ParticleSystem } from '../utils/particles';
import { mulberry32 } from '../utils/noise';
import { terrainHeight } from '../utils/terrain';

export interface WildlifeSystem {
  group: THREE.Group;
  update: (elapsed: number, night: number, firefly: number) => void;
}

interface BirdRig {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  radius: number;
  height: number;
  speed: number;
  phase: number;
  centerX: number;
  centerZ: number;
  flapSpeed: number;
  flapAmp: number;
  bank: number;
}

interface DeerRig {
  group: THREE.Group;
  head: THREE.Group;
  earLeft: THREE.Mesh;
  earRight: THREE.Mesh;
  tail: THREE.Mesh;
  baseYaw: number;
  phase: number;
  baseX: number;
  baseZ: number;
  baseY: number;
}

interface RabbitRig {
  group: THREE.Group;
  earLeft: THREE.Mesh;
  earRight: THREE.Mesh;
  baseX: number;
  baseZ: number;
  baseY: number;
  phase: number;
}

interface ButterflyRig {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  centerX: number;
  centerZ: number;
  baseY: number;
  phase: number;
  scale: number;
}

interface TurtleRig {
  group: THREE.Group;
  flippers: THREE.Mesh[];
  centerX: number;
  centerZ: number;
  radius: number;
  speed: number;
  phase: number;
  y: number;
}

interface MantaRig {
  group: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  centerX: number;
  centerZ: number;
  radius: number;
  speed: number;
  phase: number;
  y: number;
}

interface FishSchool {
  mesh: THREE.InstancedMesh;
  center: THREE.Vector3;
  radius: number;
  ySpread: number;
  speed: number;
  count: number;
  phases: Float32Array;
  scales: Float32Array;
}

function createWingGeometry(span: number, chord: number, direction: 1 | -1): THREE.BufferGeometry {
  const d = direction;
  const positions = [
    0, 0, chord * 0.5,
    span * d, 0, chord * 0.08,
    span * d * 0.86, 0, -chord * 0.62,
    0, 0, -chord * 0.48,
  ];
  const indices = [0, 1, 2, 0, 2, 3];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createLimb(
  from: THREE.Vector3,
  to: THREE.Vector3,
  radius: number,
  material: THREE.Material,
): THREE.Mesh {
  const direction = new THREE.Vector3().subVectors(to, from);
  const length = direction.length();
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, length, 7),
    material,
  );
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

function createBird(kind: 'macaw' | 'gull', seed: number): BirdRig {
  const random = mulberry32(seed * 811 + 3);
  const group = new THREE.Group();

  const red = new THREE.MeshStandardMaterial({ color: 0xd83a2e, roughness: 0.8 });
  const blue = new THREE.MeshStandardMaterial({
    color: 0x2f68cf,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf2c84a, roughness: 0.75 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf5f3ec, roughness: 0.82 });
  const gray = new THREE.MeshStandardMaterial({
    color: 0x9aa7b5,
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  const charcoal = new THREE.MeshStandardMaterial();
  charcoal.color.setHex(0x232a35);
  charcoal.roughness = 0.8;
  const beak = new THREE.MeshStandardMaterial({ color: 0x2a2520, roughness: 0.55 });

  const bodyMaterial = kind === 'macaw' ? red : white;
  const wingMaterial = kind === 'macaw' ? blue : gray;

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), bodyMaterial);
  body.scale.set(0.48, 0.4, 1.06);
  group.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 8), bodyMaterial);
  head.position.set(0, 0.13, 0.58);
  group.add(head);

  const beakMesh = new THREE.Mesh(
    new THREE.ConeGeometry(kind === 'macaw' ? 0.11 : 0.07, kind === 'macaw' ? 0.3 : 0.2, 8),
    kind === 'macaw' ? beak : yellow,
  );
  beakMesh.rotation.x = Math.PI / 2;
  beakMesh.position.set(0, 0.1, 0.82);
  group.add(beakMesh);

  if (kind === 'gull') {
    const wingTipL = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.03, 0.46),
      charcoal,
    );
    wingTipL.position.set(1.15, 0.03, -0.03);
    wingTipL.visible = false;
    group.add(wingTipL);
  }

  const rightWing = new THREE.Group();
  rightWing.position.set(0.2, 0.09, 0.0);
  const rightWingMesh = new THREE.Mesh(createWingGeometry(1.35, 0.62, 1), wingMaterial);
  rightWing.add(rightWingMesh);
  if (kind === 'macaw') {
    const accent = new THREE.Mesh(createWingGeometry(0.62, 0.42, 1), yellow);
    accent.position.set(0.14, 0.015, 0.02);
    rightWing.add(accent);
  }
  group.add(rightWing);

  const leftWing = new THREE.Group();
  leftWing.position.set(-0.2, 0.09, 0.0);
  const leftWingMesh = new THREE.Mesh(createWingGeometry(1.35, 0.62, -1), wingMaterial);
  leftWing.add(leftWingMesh);
  if (kind === 'macaw') {
    const accent = new THREE.Mesh(createWingGeometry(0.62, 0.42, -1), yellow);
    accent.position.set(-0.14, 0.015, 0.02);
    leftWing.add(accent);
  }
  group.add(leftWing);

  const tailMaterial = kind === 'macaw' ? blue : white;
  const tailCount = kind === 'macaw' ? 3 : 2;
  for (let i = 0; i < tailCount; i += 1) {
    const feather = new THREE.Mesh(
      new THREE.BoxGeometry(kind === 'macaw' ? 0.1 : 0.16, 0.028, kind === 'macaw' ? 1.05 : 0.42),
      i === 1 && kind === 'macaw' ? red : tailMaterial,
    );
    feather.position.set(
      (i - (tailCount - 1) / 2) * 0.07,
      0.01,
      kind === 'macaw' ? -0.98 : -0.66,
    );
    feather.rotation.y = (i - (tailCount - 1) / 2) * 0.08;
    group.add(feather);
  }

  const scale = kind === 'macaw' ? 0.82 + random() * 0.3 : 0.68 + random() * 0.22;
  group.scale.setScalar(scale);

  return {
    group,
    leftWing,
    rightWing,
    radius: kind === 'macaw' ? 23 + random() * 11 : 17 + random() * 18,
    height: kind === 'macaw' ? 23 + random() * 7 : 19 + random() * 12,
    speed: (kind === 'macaw' ? 0.15 + random() * 0.07 : 0.11 + random() * 0.08) * (random() > 0.5 ? 1 : -1),
    phase: random() * Math.PI * 2,
    centerX: (random() - 0.5) * 8,
    centerZ: -3 + (random() - 0.5) * 8,
    flapSpeed: kind === 'macaw' ? 6.2 + random() * 1.4 : 3.1 + random() * 1.0,
    flapAmp: kind === 'macaw' ? 0.48 + random() * 0.1 : 0.24 + random() * 0.1,
    bank: (random() > 0.5 ? 1 : -1) * (kind === 'macaw' ? 0.24 : 0.16),
  };
}

function createDeer(seed: number, hasAntlers: boolean, scale = 1): {
  rig: Omit<DeerRig, 'baseYaw' | 'phase' | 'baseX' | 'baseZ' | 'baseY'>;
  build: (baseX: number, baseZ: number, baseY: number, baseYaw: number, phase: number) => DeerRig;
} {
  const random = mulberry32(seed * 977 + 7);
  const group = new THREE.Group();
  const brown = new THREE.MeshStandardMaterial({ color: 0x9a6b43, roughness: 0.92 });
  const darkBrown = new THREE.MeshStandardMaterial({ color: 0x6f4a2f, roughness: 0.92 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xe8d3b0, roughness: 0.92 });
  const antler = new THREE.MeshStandardMaterial({ color: 0xd8c39a, roughness: 0.85 });
  const hoof = new THREE.MeshStandardMaterial({ color: 0x33251c, roughness: 0.8 });
  const eye = new THREE.MeshStandardMaterial({ color: 0x18120f, roughness: 0.3 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 12), brown);
  body.scale.set(0.95, 0.85, 1.55);
  body.position.set(0, 1.32, 0);
  body.castShadow = true;
  group.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), cream);
  belly.scale.set(0.73, 0.62, 1.22);
  belly.position.set(0, 1.12, 0.04);
  group.add(belly);

  for (const [x, z] of [
    [-0.38, 0.55],
    [0.38, 0.55],
    [-0.38, -0.55],
    [0.38, -0.55],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 1.12, 8), brown);
    leg.position.set(x, 0.58, z);
    leg.castShadow = true;
    group.add(leg);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.12, 8), hoof);
    foot.position.set(x, 0.06, z);
    group.add(foot);
  }

  // Sika-style pale spots across the back.
  for (let i = 0; i < 9; i += 1) {
    const spot = new THREE.Mesh(new THREE.SphereGeometry(0.5, 7, 5), cream);
    spot.scale.set(0.11 + random() * 0.05, 0.035, 0.14 + random() * 0.06);
    spot.position.set(
      (random() - 0.5) * 0.68,
      1.63 + (random() - 0.5) * 0.09,
      (random() - 0.5) * 1.25,
    );
    group.add(spot);
  }

  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), cream);
  tail.scale.set(0.22, 0.28, 0.3);
  tail.position.set(0, 1.5, -0.8);
  group.add(tail);

  const head = new THREE.Group();
  head.position.set(0, 1.55, 0.48);

  const neck = createLimb(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.58, 0.34),
    0.19,
    brown,
  );
  neck.castShadow = true;
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), brown);
  skull.scale.set(0.62, 0.56, 0.95);
  skull.position.set(0, 0.67, 0.5);
  skull.castShadow = true;
  head.add(skull);

  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), brown);
  snout.scale.set(0.43, 0.38, 0.56);
  snout.position.set(0, 0.58, 0.87);
  head.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), hoof);
  nose.position.set(0, 0.61, 1.09);
  head.add(nose);

  for (const side of [-1, 1]) {
    const eyeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), eye);
    eyeMesh.position.set(side * 0.24, 0.76, 0.86);
    head.add(eyeMesh);
  }

  const earLeft = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), darkBrown);
  earLeft.scale.set(0.2, 0.44, 0.13);
  earLeft.position.set(-0.24, 0.96, 0.38);
  earLeft.rotation.z = 0.5;
  head.add(earLeft);

  const earRight = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), darkBrown);
  earRight.scale.set(0.2, 0.44, 0.13);
  earRight.position.set(0.24, 0.96, 0.38);
  earRight.rotation.z = -0.5;
  head.add(earRight);

  if (hasAntlers) {
    for (const side of [-1, 1]) {
      const base = new THREE.Vector3(side * 0.14, 0.9, 0.4);
      const mid = new THREE.Vector3(side * 0.34, 1.26, 0.3);
      const tip = new THREE.Vector3(side * 0.32, 1.7, 0.18);
      head.add(createLimb(base, mid, 0.035, antler));
      head.add(createLimb(mid, tip, 0.026, antler));
      head.add(
        createLimb(
          mid,
          new THREE.Vector3(side * 0.62, 1.46, 0.42),
          0.022,
          antler,
        ),
      );
      head.add(
        createLimb(
          new THREE.Vector3(side * 0.33, 1.42, 0.25),
          new THREE.Vector3(side * 0.54, 1.62, 0.12),
          0.02,
          antler,
        ),
      );
    }
  }

  group.add(head);
  group.scale.setScalar(scale);

  return {
    rig: { group, head, earLeft, earRight, tail },
    build: (baseX, baseZ, baseY, baseYaw, phase) => ({
      group,
      head,
      earLeft,
      earRight,
      tail,
      baseYaw,
      phase,
      baseX,
      baseZ,
      baseY,
    }),
  };
}

function createRabbit(seed: number, color: number): Omit<RabbitRig, 'baseX' | 'baseZ' | 'baseY' | 'phase'> {
  const group = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  const lightFur = new THREE.MeshStandardMaterial({ color: 0xf0e3cf, roughness: 0.95 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a1e18, roughness: 0.4 });
  const pink = new THREE.MeshStandardMaterial({ color: 0xe6a0a0, roughness: 0.7 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), fur);
  body.scale.set(0.58, 0.5, 0.82);
  body.position.set(0, 0.28, 0);
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), fur);
  head.scale.set(0.38, 0.36, 0.42);
  head.position.set(0, 0.52, 0.28);
  head.castShadow = true;
  group.add(head);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), pink);
  nose.position.set(0, 0.5, 0.5);
  group.add(nose);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), dark);
    eye.position.set(side * 0.12, 0.59, 0.44);
    group.add(eye);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), lightFur);
    cheek.position.set(side * 0.12, 0.43, 0.18);
    cheek.scale.set(1, 0.7, 1.2);
    group.add(cheek);

    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), lightFur);
    foot.scale.set(0.26, 0.15, 0.52);
    foot.position.set(side * 0.18, 0.09, 0.16);
    group.add(foot);
  }

  const earGeometry = new THREE.SphereGeometry(0.5, 12, 8);
  const earLeft = new THREE.Mesh(earGeometry, fur);
  earLeft.scale.set(0.14, 0.62, 0.08);
  earLeft.position.set(-0.11, 0.88, 0.18);
  earLeft.rotation.z = 0.16;
  group.add(earLeft);

  const earRight = new THREE.Mesh(earGeometry, fur);
  earRight.scale.set(0.14, 0.62, 0.08);
  earRight.position.set(0.11, 0.88, 0.18);
  earRight.rotation.z = -0.16;
  group.add(earRight);

  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), lightFur);
  tail.position.set(0, 0.34, -0.42);
  group.add(tail);

  const scale = 0.82 + mulberry32(seed * 43 + 1)() * 0.34;
  group.scale.setScalar(scale);

  return { group, earLeft, earRight };
}

function createButterfly(
  seed: number,
  wingColor: number,
): Omit<ButterflyRig, 'centerX' | 'centerZ' | 'baseY' | 'phase' | 'scale'> {
  const group = new THREE.Group();
  const wingMaterial = new THREE.MeshStandardMaterial({
    color: wingColor,
    roughness: 0.65,
    side: THREE.DoubleSide,
    emissive: wingColor,
    emissiveIntensity: 0.12,
  });
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0x241c18, roughness: 0.8 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.18, 4, 6), bodyMaterial);
  body.rotation.x = Math.PI / 2;
  group.add(body);

  const rightWing = new THREE.Group();
  const rightGeometry = new THREE.PlaneGeometry(0.26, 0.19, 1, 1);
  rightGeometry.rotateX(-Math.PI / 2);
  rightGeometry.translate(0.13, 0, 0);
  const rightMesh = new THREE.Mesh(rightGeometry, wingMaterial);
  rightWing.add(rightMesh);
  group.add(rightWing);

  const leftWing = new THREE.Group();
  const leftGeometry = new THREE.PlaneGeometry(0.26, 0.19, 1, 1);
  leftGeometry.rotateX(-Math.PI / 2);
  leftGeometry.translate(-0.13, 0, 0);
  const leftMesh = new THREE.Mesh(leftGeometry, wingMaterial);
  leftWing.add(leftMesh);
  group.add(leftWing);

  const random = mulberry32(seed * 131 + 9);
  group.scale.setScalar(0.8 + random() * 0.55);

  return { group, leftWing, rightWing };
}

function createTurtle(seed: number): Omit<TurtleRig, 'centerX' | 'centerZ' | 'radius' | 'speed' | 'phase' | 'y'> {
  const group = new THREE.Group();
  const shellMaterial = new THREE.MeshStandardMaterial({ color: 0x506b4b, roughness: 0.82 });
  const shellDark = new THREE.MeshStandardMaterial({ color: 0x324334, roughness: 0.84 });
  const bellyMaterial = new THREE.MeshStandardMaterial({ color: 0xd9c78e, roughness: 0.88 });
  const skin = new THREE.MeshStandardMaterial({ color: 0x7d8a58, roughness: 0.84 });

  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 12), shellMaterial);
  shell.scale.set(1.05, 0.42, 1.3);
  group.add(shell);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 10), bellyMaterial);
  belly.scale.set(0.95, 0.25, 1.18);
  belly.position.y = -0.13;
  group.add(belly);

  const random = mulberry32(seed * 59 + 5);
  for (let i = 0; i < 7; i += 1) {
    const plate = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), shellDark);
    const angle = (i / 7) * Math.PI * 2 + random() * 0.4;
    const radius = 0.24 + random() * 0.14;
    plate.scale.set(0.23 + random() * 0.08, 0.06, 0.28 + random() * 0.1);
    plate.position.set(Math.cos(angle) * radius, 0.17, Math.sin(angle) * radius * 1.15);
    plate.rotation.y = random() * Math.PI;
    group.add(plate);
  }

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), skin);
  head.scale.set(0.36, 0.31, 0.48);
  head.position.set(0, 0.02, 0.78);
  group.add(head);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.3 }),
    );
    eye.position.set(side * 0.13, 0.09, 0.96);
    group.add(eye);
  }

  const flippers: THREE.Mesh[] = [];
  const flipperGeometry = new THREE.SphereGeometry(0.5, 12, 8);
  for (const [x, z, sx, sz, front] of [
    [-0.6, 0.42, 0.58, 0.32, 1],
    [0.6, 0.42, 0.58, 0.32, 1],
    [-0.48, -0.52, 0.36, 0.24, 0],
    [0.48, -0.52, 0.36, 0.24, 0],
  ] as Array<[number, number, number, number, number]>) {
    const flipper = new THREE.Mesh(flipperGeometry, skin);
    flipper.scale.set(sx, 0.1, sz);
    flipper.position.set(x, -0.04, z);
    flipper.rotation.y = Math.sign(x) * (front ? -0.35 : -0.5);
    flipper.rotation.z = Math.sign(x) * 0.15;
    group.add(flipper);
    flippers.push(flipper);
  }

  const scale = 0.95 + random() * 0.35;
  group.scale.setScalar(scale);
  return { group, flippers };
}

function createManta(seed: number): Omit<MantaRig, 'centerX' | 'centerZ' | 'radius' | 'speed' | 'phase' | 'y'> {
  const group = new THREE.Group();
  const top = new THREE.MeshStandardMaterial({
    color: 0x2c4656,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0xb9c6c8,
    roughness: 0.86,
    side: THREE.DoubleSide,
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1e303a, roughness: 0.8 });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 10), top);
  body.scale.set(0.95, 0.16, 1.5);
  group.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 8), bellyMat);
  belly.scale.set(0.82, 0.09, 1.3);
  belly.position.y = -0.07;
  group.add(belly);

  const rightWing = new THREE.Group();
  rightWing.position.set(0.38, 0, 0.05);
  const rightWingMesh = new THREE.Mesh(createWingGeometry(1.65, 1.05, 1), top);
  rightWing.add(rightWingMesh);
  const rightBelly = new THREE.Mesh(createWingGeometry(1.58, 0.95, 1), bellyMat);
  rightBelly.position.y = -0.02;
  rightWing.add(rightBelly);
  group.add(rightWing);

  const leftWing = new THREE.Group();
  leftWing.position.set(-0.38, 0, 0.05);
  const leftWingMesh = new THREE.Mesh(createWingGeometry(1.65, 1.05, -1), top);
  leftWing.add(leftWingMesh);
  const leftBelly = new THREE.Mesh(createWingGeometry(1.58, 0.95, -1), bellyMat);
  leftBelly.position.y = -0.02;
  leftWing.add(leftBelly);
  group.add(leftWing);

  for (const side of [-1, 1]) {
    const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 6), dark);
    lobe.scale.set(0.22, 0.1, 0.42);
    lobe.position.set(side * 0.27, 0.02, 0.8);
    lobe.rotation.y = side * 0.3;
    group.add(lobe);
  }

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.012, 2.2, 6), dark);
  tail.rotation.x = Math.PI / 2;
  tail.position.set(0, 0, -1.75);
  group.add(tail);

  const random = mulberry32(seed * 71 + 13);
  group.scale.setScalar(0.78 + random() * 0.22);
  return { group, leftWing, rightWing };
}

function createFishGeometry(): THREE.BufferGeometry {
  const positions = [
    // Body diamond.
    0.62, 0, 0, 0, 0.22, 0, 0, 0, 0.13,
    0.62, 0, 0, 0, 0, -0.13, 0, 0.22, 0,
    0.62, 0, 0, 0, 0, 0.13, 0, -0.22, 0,
    0.62, 0, 0, 0, -0.22, 0, 0, 0, -0.13,
    // Rear body.
    0, 0.22, 0, -0.45, 0, 0, 0, 0, 0.13,
    0, 0.22, 0, 0, 0, -0.13, -0.45, 0, 0,
    -0.45, 0, 0, 0, 0, 0.13, 0, -0.22, 0,
    -0.45, 0, 0, 0, -0.22, 0, 0, 0, -0.13,
    // Tail fin.
    -0.45, 0, 0, -0.86, 0.28, 0, -0.64, 0, 0,
    -0.45, 0, 0, -0.64, 0, 0, -0.86, -0.28, 0,
    -0.45, 0, 0, -0.86, 0.28, 0, -0.86, -0.28, 0,
  ];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function createWildlife(
  materials: MaterialSet,
  quality: QualityPreset,
): WildlifeSystem {
  const group = new THREE.Group();
  group.name = 'wildlife';

  // --- Birds circling in warm thermals ---------------------------------
  const birds: BirdRig[] = [];
  const birdRandom = mulberry32(2025);
  for (let i = 0; i < 6; i += 1) {
    const rig = createBird('macaw', i + 1);
    rig.centerX = (birdRandom() - 0.5) * 10;
    rig.centerZ = -2 + (birdRandom() - 0.5) * 10;
    rig.phase = birdRandom() * Math.PI * 2;
    birds.push(rig);
    group.add(rig.group);
  }
  for (let i = 0; i < 8; i += 1) {
    const rig = createBird('gull', i + 41);
    rig.centerX = (birdRandom() - 0.5) * 12;
    rig.centerZ = 3 + (birdRandom() - 0.5) * 12;
    rig.phase = birdRandom() * Math.PI * 2;
    birds.push(rig);
    group.add(rig.group);
  }

  // --- Deer grazing in the grassy clearing ----------------------------
  const deer: DeerRig[] = [];
  const deerData: Array<[number, number, number, boolean, number, number]> = [
    [2.0, -1.0, 1.08, true, 0.6, 0.2],
    [-3.1, 13.2, 0.96, false, 2.4, 1.7],
    [6.1, -6.8, 0.9, false, 4.4, 2.8],
  ];
  deerData.forEach(([x, z, scale, antlers, yaw, phase], index) => {
    const created = createDeer(700 + index, antlers, scale);
    const y = terrainHeight(x, z);
    const rig = created.build(x, z, y, yaw, phase);
    rig.group.position.set(x, y, z);
    rig.group.rotation.y = yaw;
    rig.group.traverse((child) => {
      child.castShadow = true;
      child.receiveShadow = true;
    });
    deer.push(rig);
    group.add(rig.group);
  });

  // --- Rabbits in the soft grass --------------------------------------
  const rabbits: RabbitRig[] = [];
  const rabbitRandom = mulberry32(1919);
  const rabbitColors = [0xcfae86, 0x8d8172, 0xe7d8bf, 0x9c7658];
  const rabbitSpots: Array<[number, number]> = [
    [4.2, 11.8],
    [6.8, 8.6],
    [-2.8, 6.8],
    [1.2, 3.4],
  ];
  rabbitSpots.forEach(([x, z], index) => {
    const created = createRabbit(900 + index, rabbitColors[index % rabbitColors.length]);
    const y = terrainHeight(x, z);
    created.group.position.set(x, y, z);
    created.group.rotation.y = rabbitRandom() * Math.PI * 2;
    created.group.traverse((child) => {
      child.castShadow = true;
      child.receiveShadow = true;
    });
    rabbits.push({
      ...created,
      baseX: x,
      baseZ: z,
      baseY: y,
      phase: rabbitRandom() * Math.PI * 2,
    });
    group.add(created.group);
  });

  // --- Butterflies around the wildflowers ------------------------------
  const butterflies: ButterflyRig[] = [];
  const butterflyCenters: Array<[number, number]> = [
    [2.7, 10.5],
    [-1.8, 11.2],
    [4.8, 4.5],
    [-3.7, 6.2],
    [9.3, 12.4],
    [13.8, -10.8],
  ];
  const butterflyColors = [0xf6b34a, 0xf78fb0, 0x8ec8ff, 0xf7e27a, 0xd7a4ff, 0xffffff];
  const bflyRandom = mulberry32(3737);
  for (let i = 0; i < 16; i += 1) {
    const [cx, cz] = butterflyCenters[i % butterflyCenters.length];
    const created = createButterfly(1100 + i, butterflyColors[i % butterflyColors.length]);
    const baseY = terrainHeight(cx, cz) + 0.95 + bflyRandom() * 0.55;
    butterflies.push({
      ...created,
      centerX: cx + (bflyRandom() - 0.5) * 1.8,
      centerZ: cz + (bflyRandom() - 0.5) * 1.8,
      baseY,
      phase: bflyRandom() * Math.PI * 2,
      scale: 0.8 + bflyRandom() * 0.6,
    });
    created.group.scale.setScalar(0.8 + bflyRandom() * 0.5);
    group.add(created.group);
  }

  // --- Fireflies at dusk and night -------------------------------------
  const fireflies: ParticleSystem[] = [];
  const lagoonFlies = createDriftParticles({
    origin: new THREE.Vector3(-2, 3.6, -2),
    area: new THREE.Vector3(28, 7, 25),
    count: quality === 'ultra' ? 150 : 90,
    size: 7.5,
    color: 0xd8ff7a,
    rise: 0,
    speed: 0.55,
    intensity: 0,
    seed: 411,
  });
  const treeFlies = createDriftParticles({
    origin: new THREE.Vector3(14, 11.5, -8),
    area: new THREE.Vector3(16, 6, 14),
    count: quality === 'ultra' ? 85 : 50,
    size: 7.5,
    color: 0xe8ff8a,
    rise: 0,
    speed: 0.45,
    intensity: 0,
    seed: 419,
  });
  fireflies.push(lagoonFlies, treeFlies);
  group.add(lagoonFlies.points, treeFlies.points);

  // --- Reef fish schools (InstancedMesh) -------------------------------
  const fishGeometry = createFishGeometry();
  const fishMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.52,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const fishSchools: FishSchool[] = [];
  const schoolDefinitions: Array<{
    center: THREE.Vector3;
    radius: number;
    ySpread: number;
    speed: number;
    count: number;
    palette: number[];
  }> = [
    {
      center: new THREE.Vector3(0, -3.35, 34.5),
      radius: 6.4,
      ySpread: 0.42,
      speed: 0.17,
      count: quality === 'ultra' ? 78 : 54,
      palette: [0xff8b3c, 0xfff1dd, 0xffb04a, 0xf2642a],
    },
    {
      center: new THREE.Vector3(-10.5, -3.95, 33.5),
      radius: 4.8,
      ySpread: 0.34,
      speed: -0.21,
      count: quality === 'ultra' ? 62 : 44,
      palette: [0xffd84a, 0xfff2a8, 0xf2a03a],
    },
    {
      center: new THREE.Vector3(10.5, -4.15, 34.0),
      radius: 5.4,
      ySpread: 0.38,
      speed: 0.2,
      count: quality === 'ultra' ? 68 : 48,
      palette: [0x3a9aff, 0x62d6ff, 0x2a5ae0, 0x8ae8ff],
    },
  ];
  const fishRandom = mulberry32(5150);
  for (const definition of schoolDefinitions) {
    const mesh = new THREE.InstancedMesh(fishGeometry, fishMaterial, definition.count);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    const phases = new Float32Array(definition.count);
    const scales = new Float32Array(definition.count);
    const color = new THREE.Color();
    for (let i = 0; i < definition.count; i += 1) {
      phases[i] = fishRandom() * Math.PI * 2;
      scales[i] = 0.24 + fishRandom() * 0.2;
      color.setHex(definition.palette[Math.floor(fishRandom() * definition.palette.length)]);
      mesh.setColorAt(i, color);
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    const school: FishSchool = {
      mesh,
      center: definition.center,
      radius: definition.radius,
      ySpread: definition.ySpread,
      speed: definition.speed,
      count: definition.count,
      phases,
      scales,
    };
    fishSchools.push(school);
    group.add(mesh);
  }

  // --- Sea turtles ------------------------------------------------------
  const turtles: TurtleRig[] = [];
  const turtleData: Array<[number, number, number, number, number, number, number]> = [
    [3.0, 34.5, 5.2, 0.1, 0.3, -3.1, 1001],
    [-8.0, 33.5, 4.2, -0.13, 2.4, -3.45, 1002],
    [13.0, 34.0, 4.8, 0.1, 4.1, -3.55, 1003],
  ];
  turtleData.forEach(([centerX, centerZ, radius, speed, phase, y, seed]) => {
    const created = createTurtle(seed);
    const rig: TurtleRig = { ...created, centerX, centerZ, radius, speed, phase, y };
    turtles.push(rig);
    group.add(rig.group);
  });

  // --- Manta rays -------------------------------------------------------
  const mantas: MantaRig[] = [];
  const mantaData: Array<[number, number, number, number, number, number, number]> = [
    [0, 35.0, 7.5, 0.085, 0.2, -4.25, 1201],
    [5, 33.5, 4.6, -0.11, 2.7, -4.05, 1202],
  ];
  mantaData.forEach(([centerX, centerZ, radius, speed, phase, y, seed]) => {
    const created = createManta(seed);
    const rig: MantaRig = { ...created, centerX, centerZ, radius, speed, phase, y };
    mantas.push(rig);
    group.add(rig.group);
  });

  const dummy = new THREE.Object3D();

  return {
    group,
    update: (elapsed: number, night: number, firefly: number) => {
      // Birds.
      for (const bird of birds) {
        const angle = elapsed * bird.speed + bird.phase;
        const x = bird.centerX + Math.cos(angle) * bird.radius;
        const z = bird.centerZ + Math.sin(angle) * bird.radius;
        const y = bird.height + Math.sin(elapsed * 0.42 + bird.phase) * 1.25;
        bird.group.position.set(x, y, z);
        const dx = -Math.sin(angle) * bird.radius * bird.speed;
        const dz = Math.cos(angle) * bird.radius * bird.speed;
        bird.group.rotation.set(0, Math.atan2(dx, dz), bird.bank);
        const flap =
          Math.sin(elapsed * bird.flapSpeed + bird.phase) * bird.flapAmp;
        bird.rightWing.rotation.z = flap + 0.08;
        bird.leftWing.rotation.z = -flap - 0.08;
      }

      // Deer: slow grazing cycle with occasional head dips.
      for (const animal of deer) {
        animal.group.rotation.y =
          animal.baseYaw + Math.sin(elapsed * 0.13 + animal.phase) * 0.2;
        const dipCycle = Math.sin(elapsed * 0.28 + animal.phase);
        const graze = Math.pow(Math.max(0, dipCycle), 3.0);
        animal.head.rotation.x = 0.08 + graze * 0.62 + Math.sin(elapsed * 1.4 + animal.phase) * 0.02;
        animal.head.rotation.y = Math.sin(elapsed * 0.45 + animal.phase * 1.7) * 0.12;
        const twitch = Math.sin(elapsed * 3.1 + animal.phase * 2.3) * 0.08;
        animal.earLeft.rotation.z = 0.5 + twitch;
        animal.earRight.rotation.z = -0.5 - twitch;
        animal.tail.rotation.z = Math.sin(elapsed * 2.2 + animal.phase) * 0.2;
      }

      // Rabbits.
      for (const rabbit of rabbits) {
        const t = elapsed * 0.23 + rabbit.phase;
        const x = rabbit.baseX + Math.sin(t) * 0.75;
        const z = rabbit.baseZ + Math.cos(t * 0.8) * 0.55;
        const hop = Math.pow(Math.max(0, Math.sin(elapsed * 1.9 + rabbit.phase)), 2.0);
        rabbit.group.position.set(x, terrainHeight(x, z) + hop * 0.16, z);
        const dx = Math.cos(t) * 0.75;
        const dz = -Math.sin(t * 0.8) * 0.55 * 0.8;
        rabbit.group.rotation.y = Math.atan2(dx, dz);
        rabbit.group.rotation.x = Math.sin(elapsed * 1.9 + rabbit.phase) * 0.06;
        const twitch = Math.sin(elapsed * 4.0 + rabbit.phase * 3.0) * 0.07;
        rabbit.earLeft.rotation.z = 0.16 + twitch;
        rabbit.earRight.rotation.z = -0.16 - twitch;
      }

      // Butterflies on small looping flights.
      for (const butterfly of butterflies) {
        const t = elapsed * 0.52 + butterfly.phase;
        const x =
          butterfly.centerX +
          Math.sin(t) * 1.15 +
          Math.sin(t * 2.3 + butterfly.phase) * 0.24;
        const z =
          butterfly.centerZ +
          Math.cos(t * 0.86) * 1.0 +
          Math.cos(t * 1.8) * 0.18;
        const y = butterfly.baseY + Math.sin(t * 1.7) * 0.38;
        butterfly.group.position.set(x, y, z);
        const dx = Math.cos(t) * 1.15 * 0.52 + Math.cos(t * 2.3 + butterfly.phase) * 0.55;
        const dz = -Math.sin(t * 0.86) * 0.86 - Math.sin(t * 1.8) * 0.32;
        butterfly.group.rotation.y = Math.atan2(dx, dz);
        const flap = 0.22 + Math.abs(Math.sin(elapsed * 15.0 + butterfly.phase * 4.0)) * 0.82;
        butterfly.rightWing.rotation.z = flap;
        butterfly.leftWing.rotation.z = -flap;
      }

      // Fireflies glow up as dusk settles.
      for (const system of fireflies) {
        system.material.uniforms.uTime.value = elapsed;
        system.setIntensity(firefly * (0.85 + 0.15 * Math.sin(elapsed * 0.7 + night)));
      }

      // Fish schools.
      for (const school of fishSchools) {
        for (let i = 0; i < school.count; i += 1) {
          const seed = school.phases[i];
          const angle = elapsed * school.speed + seed;
          const radius = school.radius * (0.74 + 0.26 * Math.sin(seed * 17.0));
          const x = school.center.x + Math.cos(angle) * radius;
          const z = school.center.z + Math.sin(angle) * radius * 0.76;
          const y =
            school.center.y +
            Math.sin(angle * 2.0 + seed * 5.0) * school.ySpread +
            (seed - 3.14) * 0.14;
          const dx = -Math.sin(angle) * radius * school.speed;
          const dz = Math.cos(angle) * radius * 0.76 * school.speed;
          dummy.position.set(x, y, z);
          dummy.rotation.set(
            Math.sin(elapsed * 2.0 + seed * 9.0) * 0.12,
            Math.atan2(dx, dz) + Math.sin(elapsed * 7.0 + seed * 31.0) * 0.22,
            Math.sin(elapsed * 1.6 + seed * 13.0) * 0.08,
          );
          dummy.scale.setScalar(school.scales[i]);
          dummy.updateMatrix();
          school.mesh.setMatrixAt(i, dummy.matrix);
        }
        school.mesh.instanceMatrix.needsUpdate = true;
      }

      // Turtles.
      for (const turtle of turtles) {
        const angle = elapsed * turtle.speed + turtle.phase;
        const x = turtle.centerX + Math.cos(angle) * turtle.radius;
        const z = turtle.centerZ + Math.sin(angle) * turtle.radius * 0.8;
        const y = turtle.y + Math.sin(elapsed * 0.55 + turtle.phase) * 0.38;
        turtle.group.position.set(x, y, z);
        const dx = -Math.sin(angle) * turtle.radius * turtle.speed;
        const dz = Math.cos(angle) * turtle.radius * 0.8 * turtle.speed;
        turtle.group.rotation.set(
          Math.sin(elapsed * 0.5 + turtle.phase) * 0.06,
          Math.atan2(dx, dz),
          Math.sin(elapsed * 0.42 + turtle.phase) * 0.08,
        );
        const stroke = Math.sin(elapsed * 1.25 + turtle.phase);
        turtle.flippers.forEach((flipper, index) => {
          const isFront = index < 2;
          const side = flipper.position.x < 0 ? -1 : 1;
          flipper.rotation.z = side * (isFront ? 0.15 + stroke * 0.42 : 0.08 + stroke * 0.18);
          flipper.rotation.x = Math.cos(elapsed * 1.25 + turtle.phase) * (isFront ? 0.28 : 0.12);
        });
      }

      // Manta rays.
      for (const manta of mantas) {
        const angle = elapsed * manta.speed + manta.phase;
        const x = manta.centerX + Math.cos(angle) * manta.radius;
        const z = manta.centerZ + Math.sin(angle) * manta.radius * 0.72;
        const y = manta.y + Math.sin(elapsed * 0.46 + manta.phase) * 0.48;
        manta.group.position.set(x, y, z);
        const dx = -Math.sin(angle) * manta.radius * manta.speed;
        const dz = Math.cos(angle) * manta.radius * 0.72 * manta.speed;
        manta.group.rotation.set(
          0,
          Math.atan2(dx, dz),
          -Math.sign(manta.speed) * 0.16,
        );
        const flap = Math.sin(elapsed * 0.95 + manta.phase) * 0.42;
        manta.rightWing.rotation.z = flap + 0.08;
        manta.leftWing.rotation.z = -flap - 0.08;
      }
    },
  };
}

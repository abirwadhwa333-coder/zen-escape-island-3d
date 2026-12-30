import * as THREE from 'three';
import type { MaterialSet } from '../utils/materials';
import type { QualityPreset } from '../types';
import { applyShadows, createRockGeometry } from '../utils/geometry';
import { createMistParticles } from '../utils/particles';
import { mulberry32 } from '../utils/noise';
import { BUDDHA } from '../utils/terrain';

export interface BuddhaSystem {
  group: THREE.Group;
  update: (elapsed: number, lantern: number) => void;
}

function createLimb(
  from: THREE.Vector3,
  to: THREE.Vector3,
  radius: number,
  material: THREE.Material,
): THREE.Mesh {
  const direction = new THREE.Vector3().subVectors(to, from);
  const length = direction.length();
  const geometry = new THREE.CapsuleGeometry(
    radius,
    Math.max(0.01, length - radius * 2),
    6,
    12,
  );
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return mesh;
}

function createStoneLantern(materials: MaterialSet, scale = 1): THREE.Group {
  const lantern = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.42, 0.18, 8),
    materials.mossRock,
  );
  base.position.y = 0.09;
  lantern.add(base);

  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.15, 0.72, 8),
    materials.buddhaStone,
  );
  post.position.y = 0.52;
  lantern.add(post);

  const chamber = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.34, 0.4),
    materials.lanternGlow,
  );
  chamber.position.y = 1.05;
  lantern.add(chamber);

  const frameGeometry = new THREE.BoxGeometry(0.055, 0.44, 0.055);
  for (const [x, z] of [
    [-0.22, -0.22],
    [0.22, -0.22],
    [-0.22, 0.22],
    [0.22, 0.22],
  ]) {
    const postFrame = new THREE.Mesh(frameGeometry, materials.mossRock);
    postFrame.position.set(x, 1.05, z);
    lantern.add(postFrame);
  }

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(0.44, 0.26, 4),
    materials.mossRock,
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 1.39;
  lantern.add(roof);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), materials.buddhaStone);
  finial.position.y = 1.56;
  lantern.add(finial);

  lantern.scale.setScalar(scale);
  return lantern;
}

export function createBuddha(materials: MaterialSet, quality: QualityPreset): BuddhaSystem {
  const group = new THREE.Group();
  group.name = 'buddha-sanctuary';
  group.position.set(BUDDHA.x, BUDDHA.groundY, BUDDHA.z);
  // Face the koi lagoon and the open view from the falls, with the alcove
  // wall behind so the seated figure reads clearly from the waypoint camera.
  group.rotation.y = 0.68;

  const stone = materials.buddhaStone;
  const darkStone = new THREE.MeshStandardMaterial({
    color: 0x7e7d70,
    map: stone.map,
    normalMap: stone.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.97,
  });

  // Alcove: three enclosing weathered stone slabs and a mossy lintel.
  const alcove = new THREE.Group();
  const addSlab = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    seed: number,
    material: THREE.Material,
  ) => {
    const slab = new THREE.Mesh(createRockGeometry(1, 2, seed), material);
    slab.position.set(x, y, z);
    slab.scale.set(sx, sy, sz);
    slab.rotation.set(0.035, Math.sin(seed) * 0.08, 0.025);
    alcove.add(slab);
  };
  addSlab(0, 2.95, -2.25, 3.9, 4.35, 1.0, 601, materials.mossRock);
  addSlab(-2.75, 2.25, -1.55, 0.95, 3.65, 1.35, 602, materials.rock);
  addSlab(2.75, 2.25, -1.55, 0.95, 3.65, 1.35, 603, materials.mossRock);
  addSlab(0, 5.85, -1.3, 4.35, 0.7, 1.65, 604, materials.mossRock);
  addSlab(-3.65, 0.85, -0.1, 1.15, 1.35, 1.45, 605, materials.darkRock);
  addSlab(3.65, 0.85, -0.1, 1.15, 1.35, 1.45, 606, materials.darkRock);
  group.add(alcove);

  const statueRoot = new THREE.Group();
  statueRoot.scale.setScalar(1.12);
  group.add(statueRoot);

  // Plinth and lotus throne.
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(2.05, 2.2, 0.36, 24),
    materials.mossRock,
  );
  plinth.position.y = 0.18;
  statueRoot.add(plinth);

  const lotusProfile = [
    new THREE.Vector2(0.0, 0.36),
    new THREE.Vector2(1.75, 0.36),
    new THREE.Vector2(1.82, 0.52),
    new THREE.Vector2(1.5, 0.86),
    new THREE.Vector2(1.18, 1.02),
    new THREE.Vector2(0.0, 1.02),
  ];
  const lotusCore = new THREE.Mesh(new THREE.LatheGeometry(lotusProfile, 32), stone);
  statueRoot.add(lotusCore);

  const petalGeometry = new THREE.SphereGeometry(0.5, 12, 8);
  for (let row = 0; row < 2; row += 1) {
    const count = row === 0 ? 18 : 14;
    const radius = row === 0 ? 1.55 : 1.34;
    const y = row === 0 ? 0.59 : 0.76;
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + row * 0.17;
      const petal = new THREE.Mesh(petalGeometry, row === 0 ? darkStone : stone);
      petal.scale.set(0.31, 0.12, 0.62);
      petal.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      petal.rotation.set(0.38, -angle + Math.PI / 2, 0);
      statueRoot.add(petal);
    }
  }

  // Crossed legs and knees.
  for (const side of [-1, 1]) {
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), stone);
    knee.scale.set(1.28, 0.68, 1.05);
    knee.position.set(side * 0.82, 1.42, 0.22);
    statueRoot.add(knee);
  }
  const shinLeft = createLimb(
    new THREE.Vector3(-0.75, 1.38, 0.55),
    new THREE.Vector3(0.72, 1.46, 0.64),
    0.25,
    stone,
  );
  const shinRight = createLimb(
    new THREE.Vector3(0.75, 1.5, 0.5),
    new THREE.Vector3(-0.72, 1.56, 0.6),
    0.25,
    darkStone,
  );
  statueRoot.add(shinLeft, shinRight);

  // Torso sculpted as a lathed silhouette.
  const torsoProfile = [
    new THREE.Vector2(0.0, 1.25),
    new THREE.Vector2(0.88, 1.25),
    new THREE.Vector2(1.02, 1.55),
    new THREE.Vector2(0.86, 2.0),
    new THREE.Vector2(0.8, 2.36),
    new THREE.Vector2(1.18, 2.78),
    new THREE.Vector2(1.15, 3.0),
    new THREE.Vector2(0.58, 3.17),
    new THREE.Vector2(0.0, 3.22),
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 32), stone);
  torso.scale.z = 0.72;
  statueRoot.add(torso);

  // Folded robe sash.
  const sashCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.82, 2.92, 0.28),
    new THREE.Vector3(-0.26, 2.55, 0.63),
    new THREE.Vector3(0.36, 2.08, 0.66),
    new THREE.Vector3(0.85, 1.62, 0.48),
  ]);
  const sash = new THREE.Mesh(
    new THREE.TubeGeometry(sashCurve, 32, 0.065, 8, false),
    darkStone,
  );
  statueRoot.add(sash);

  // Arms resting into the lap.
  const armPoints: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [
    [new THREE.Vector3(-1.04, 2.86, 0.02), new THREE.Vector3(-1.32, 2.16, 0.2), new THREE.Vector3(-0.48, 1.64, 0.68)],
    [new THREE.Vector3(1.04, 2.86, 0.02), new THREE.Vector3(1.32, 2.16, 0.2), new THREE.Vector3(0.48, 1.64, 0.68)],
  ];
  for (const [shoulder, elbow, wrist] of armPoints) {
    statueRoot.add(createLimb(shoulder, elbow, 0.25, stone));
    statueRoot.add(createLimb(elbow, wrist, 0.21, stone));
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), stone);
    hand.scale.set(0.52, 0.28, 0.62);
    hand.position.set(wrist.x * 0.72, 1.6, 0.78);
    statueRoot.add(hand);
  }
  const lapHands = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 10), stone);
  lapHands.scale.set(0.72, 0.2, 0.52);
  lapHands.position.set(0, 1.62, 0.79);
  statueRoot.add(lapHands);

  // Neck, head, face and ushnisha.
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 0.32, 16), stone);
  neck.position.set(0, 3.28, 0.04);
  statueRoot.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 18), stone);
  head.scale.set(1.14, 1.34, 1.04);
  head.position.set(0, 3.86, 0.08);
  statueRoot.add(head);

  const ushnisha = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 12), darkStone);
  ushnisha.position.set(0, 4.48, 0.03);
  statueRoot.add(ushnisha);
  const topKnot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), darkStone);
  topKnot.position.set(0, 4.69, 0.03);
  statueRoot.add(topKnot);

  // Hair curls across the crown.
  const curlGeometry = new THREE.SphereGeometry(0.075, 7, 5);
  for (let row = 0; row < 4; row += 1) {
    const count = 10 - row;
    const y = 4.1 + row * 0.115;
    const radius = 0.55 - row * 0.095;
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + row * 0.3;
      const curl = new THREE.Mesh(curlGeometry, darkStone);
      curl.position.set(
        Math.cos(angle) * radius,
        y,
        0.02 + Math.sin(angle) * radius * 0.78,
      );
      if (curl.position.z > 0.42) curl.position.z = 0.42;
      statueRoot.add(curl);
    }
  }

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), stone);
  nose.scale.set(0.14, 0.3, 0.18);
  nose.position.set(0, 3.86, 0.62);
  statueRoot.add(nose);

  const lips = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), darkStone);
  lips.scale.set(0.26, 0.065, 0.1);
  lips.position.set(0, 3.68, 0.6);
  statueRoot.add(lips);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.018, 6, 12, Math.PI), darkStone);
    eye.position.set(side * 0.2, 3.92, 0.57);
    eye.rotation.set(0.08, side * -0.1, Math.PI + side * 0.1);
    statueRoot.add(eye);

    const brow = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.02, 6, 12, Math.PI), darkStone);
    brow.position.set(side * 0.2, 4.04, 0.56);
    brow.rotation.set(0.1, side * -0.12, Math.PI + side * 0.16);
    statueRoot.add(brow);

    const ear = createLimb(
      new THREE.Vector3(side * 0.56, 4.08, 0.02),
      new THREE.Vector3(side * 0.62, 3.55, 0.03),
      0.085,
      stone,
    );
    statueRoot.add(ear);
  }

  // Halo rings carved behind the head.
  const haloOuter = new THREE.Mesh(
    new THREE.TorusGeometry(1.06, 0.07, 8, 64),
    materials.gold,
  );
  haloOuter.position.set(0, 4.0, -0.52);
  statueRoot.add(haloOuter);
  const haloInner = new THREE.Mesh(
    new THREE.TorusGeometry(0.76, 0.035, 8, 48),
    darkStone,
  );
  haloInner.position.set(0, 4.0, -0.54);
  statueRoot.add(haloInner);

  // Soft moss growth on shoulders, knees and the crown.
  const mossGeometry = new THREE.SphereGeometry(0.5, 8, 6);
  const mossPatches: Array<[number, number, number, number, number, number]> = [
    [-1.0, 2.93, 0.1, 0.38, 0.08, 0.34],
    [0.82, 1.58, 0.12, 0.55, 0.08, 0.42],
    [-0.52, 4.44, -0.16, 0.34, 0.09, 0.3],
    [0.94, 2.3, 0.28, 0.22, 0.12, 0.24],
    [-0.6, 1.05, -0.45, 0.5, 0.1, 0.36],
    [0.25, 3.12, -0.4, 0.34, 0.09, 0.25],
  ];
  for (const [x, y, z, sx, sy, sz] of mossPatches) {
    const moss = new THREE.Mesh(mossGeometry, materials.moss);
    moss.position.set(x, y, z);
    moss.scale.set(sx, sy, sz);
    statueRoot.add(moss);
  }

  applyShadows(statueRoot, true, true);
  applyShadows(alcove, true, true);

  // Warm stone lanterns around the sanctuary.
  const lanternPositions: Array<[number, number, number]> = [
    [-3.35, 0.05, 1.9],
    [3.35, 0.05, 1.9],
    [-3.55, 0.05, -0.25],
    [3.55, 0.05, -0.25],
  ];
  for (const [x, y, z] of lanternPositions) {
    const lantern = createStoneLantern(materials, 0.86);
    lantern.position.set(x, y, z);
    lantern.rotation.y = Math.atan2(-x, -z);
    group.add(lantern);
  }

  const warmLight = new THREE.PointLight(0xffb05a, 1.1, 17, 2);
  warmLight.position.set(0, 2.55, 2.5);
  group.add(warmLight);

  // Incense holder and drifting smoke.
  const incenseHolder = new THREE.Group();
  const bowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.14, 0.13, 12),
    darkStone,
  );
  bowl.position.y = 0.065;
  incenseHolder.add(bowl);
  const stickGeometry = new THREE.CylinderGeometry(0.012, 0.012, 0.62, 5);
  const emberGeometry = new THREE.SphereGeometry(0.026, 6, 5);
  const emberMaterial = new THREE.MeshStandardMaterial({
    color: 0xff7a3a,
    emissive: 0xff5a1a,
    emissiveIntensity: 2,
  });
  for (const [x, z, tilt] of [
    [-0.06, 0.02, -0.08],
    [0.05, -0.02, 0.09],
    [0.0, 0.06, 0.03],
  ] as Array<[number, number, number]>) {
    const stick = new THREE.Mesh(stickGeometry, materials.darkWood);
    stick.position.set(x, 0.4, z);
    stick.rotation.z = tilt;
    incenseHolder.add(stick);
    const ember = new THREE.Mesh(emberGeometry, emberMaterial);
    ember.position.set(x - Math.sin(tilt) * 0.31, 0.71, z);
    incenseHolder.add(ember);
  }
  incenseHolder.position.set(1.35, 0, 1.55);
  group.add(incenseHolder);

  const incenseSmoke = createMistParticles({
    origin: new THREE.Vector3(1.35, 0.78, 1.55),
    spread: new THREE.Vector3(0.42, 2.3, 0.42),
    count: quality === 'ultra' ? 150 : 90,
    size: 11,
    color: 0xdde3e6,
    opacity: 0.23,
    seed: 88,
  });
  group.add(incenseSmoke.points);

  // Fallen frangipani and cherry blossom petals around the plinth.
  const petalCount = quality === 'ultra' ? 180 : 110;
  const fallenPetalGeometry = new THREE.CircleGeometry(0.075, 5);
  fallenPetalGeometry.rotateX(-Math.PI / 2);
  const fallenPetals = new THREE.InstancedMesh(
    fallenPetalGeometry,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, side: THREE.DoubleSide }),
    petalCount,
  );
  const random = mulberry32(1212);
  const dummy = new THREE.Object3D();
  const petalColor = new THREE.Color();
  let placed = 0;
  let attempts = 0;
  while (placed < petalCount && attempts < petalCount * 6) {
    attempts += 1;
    const angle = random() * Math.PI * 2;
    const radius = 2.2 + Math.sqrt(random()) * 3.4;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const groundLocalY = 0.055 + Math.max(0, 0.1 - radius * 0.02);
    dummy.position.set(x, groundLocalY, z);
    dummy.rotation.set(0, random() * Math.PI * 2, 0);
    const scale = 0.65 + random() * 0.85;
    dummy.scale.set(scale, 1, scale);
    dummy.updateMatrix();
    fallenPetals.setMatrixAt(placed, dummy.matrix);
    if (random() < 0.55) petalColor.setHex(0xffc2d1);
    else petalColor.setHex(0xfff1df);
    fallenPetals.setColorAt(placed, petalColor);
    placed += 1;
  }
  fallenPetals.count = placed;
  fallenPetals.instanceMatrix.needsUpdate = true;
  if (fallenPetals.instanceColor) fallenPetals.instanceColor.needsUpdate = true;
  group.add(fallenPetals);

  return {
    group,
    update: (elapsed: number, lantern: number) => {
      incenseSmoke.material.uniforms.uTime.value = elapsed;
      warmLight.intensity = 0.55 + lantern * 2.7;
      materials.lanternGlow.emissiveIntensity = 0.75 + lantern * 2.4;
    },
  };
}

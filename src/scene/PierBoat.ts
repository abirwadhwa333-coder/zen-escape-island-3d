import * as THREE from 'three';
import type { MaterialSet } from '../utils/materials';
import { applyShadows, createRope } from '../utils/geometry';
import { PIER, terrainHeight } from '../utils/terrain';

export interface PierBoatSystem {
  group: THREE.Group;
  update: (elapsed: number, lantern: number) => void;
}

export function createPierAndBoat(materials: MaterialSet): PierBoatSystem {
  const group = new THREE.Group();
  group.name = 'pier-and-boat';

  const deckY = PIER.deckY;
  const width = 2.5;
  const zStart = PIER.zStart;
  const zEnd = PIER.zEnd;
  const length = zEnd - zStart;
  const plankCount = Math.round(length / 0.44);
  const plankDepth = length / plankCount;

  for (let i = 0; i < plankCount; i += 1) {
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.16, plankDepth - 0.022),
      i % 4 === 0 ? materials.teak : materials.wood,
    );
    plank.position.set(0, deckY - 0.08, zStart + plankDepth * (i + 0.5));
    plank.castShadow = true;
    plank.receiveShadow = true;
    group.add(plank);
  }

  for (const x of [-0.92, 0.92]) {
    const stringer = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.22, length),
      materials.darkWood,
    );
    stringer.position.set(x, deckY - 0.26, zStart + length / 2);
    stringer.castShadow = true;
    group.add(stringer);
  }

  // Shore ramp meeting the flattened beach landing.
  const ramp = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.14, 2.25),
    materials.teak,
  );
  ramp.position.set(0, 0.66, zStart - 0.72);
  ramp.rotation.x = -0.29;
  ramp.castShadow = true;
  ramp.receiveShadow = true;
  group.add(ramp);

  // Pilings dropping to the seabed.
  const supportZ = [zStart + 1.2, zStart + 5.2, zStart + 9.2, zStart + 13.4, zStart + 17.5, zEnd - 0.8];
  for (const z of supportZ) {
    for (const x of [-1.02, 1.02]) {
      const ground = terrainHeight(x, z);
      const bottom = Math.min(ground, -1.5);
      const top = deckY - 0.18;
      const height = top - bottom;
      const piling = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.19, height, 10),
        materials.darkWood,
      );
      piling.position.set(x, bottom + height / 2, z);
      piling.castShadow = true;
      piling.receiveShadow = true;
      group.add(piling);
    }
  }

  // Rail posts and a continuous rope line along both sides.
  const railPosts: number[] = [];
  for (let z = zStart + 1.6; z <= zEnd - 0.6; z += 3.25) {
    railPosts.push(z);
    for (const x of [-1.1, 1.1]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.095, 1.35, 8),
        materials.darkWood,
      );
      post.position.set(x, deckY + 0.55, z);
      post.castShadow = true;
      group.add(post);
    }
  }
  for (const x of [-1.1, 1.1]) {
    const ropePoints: THREE.Vector3[] = [];
    for (let i = 0; i <= 60; i += 1) {
      const t = i / 60;
      const z = zStart + 1.4 + t * (length - 2.0);
      const sag = Math.sin(((t * railPosts.length) % 1) * Math.PI) * 0.11;
      ropePoints.push(new THREE.Vector3(x, deckY + 1.02 - sag, z));
    }
    const rope = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ropePoints), 120, 0.028, 5, false),
      materials.rope,
    );
    rope.castShadow = true;
    group.add(rope);
  }

  // Pier lanterns.
  const lanternZ = [zStart + 4.2, zStart + 10.8, zStart + 17.2];
  for (const z of lanternZ) {
    const lantern = new THREE.Group();
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.105, 2.0, 8),
      materials.darkWood,
    );
    post.position.y = 1.0;
    lantern.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.07), materials.darkWood);
    arm.position.set(-0.2, 1.95, 0);
    lantern.add(arm);
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.3, 5),
      materials.rope,
    );
    cord.position.set(-0.42, 1.8, 0);
    lantern.add(cord);
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 14, 10),
      materials.lanternGlow,
    );
    glow.position.set(-0.42, 1.55, 0);
    lantern.add(glow);
    const hat = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.14, 8),
      materials.darkWood,
    );
    hat.position.set(-0.42, 1.72, 0);
    lantern.add(hat);
    lantern.position.set(1.16, deckY, z);
    lantern.rotation.y = Math.PI;
    group.add(lantern);
  }

  const warmLight = new THREE.PointLight(0xffb86a, 0.65, 13, 2);
  warmLight.position.set(0, deckY + 2.0, zStart + 10.8);
  group.add(warmLight);

  // Gently bobbing rowboat moored to the east side.
  const boat = new THREE.Group();
  const hullGeometry = new THREE.SphereGeometry(
    1,
    28,
    14,
    0,
    Math.PI * 2,
    Math.PI / 2,
    Math.PI / 2,
  );
  const hull = new THREE.Mesh(hullGeometry, materials.boatWood);
  hull.scale.set(0.84, 0.58, 2.1);
  hull.castShadow = true;
  hull.receiveShadow = true;
  boat.add(hull);

  const lining = materials.wood.clone();
  lining.side = THREE.BackSide;
  const innerHull = new THREE.Mesh(hullGeometry, lining);
  innerHull.scale.set(0.78, 0.54, 2.0);
  innerHull.position.y = 0.025;
  boat.add(innerHull);

  const rimPoints: THREE.Vector3[] = [];
  for (let i = 0; i < 48; i += 1) {
    const angle = (i / 48) * Math.PI * 2;
    rimPoints.push(new THREE.Vector3(Math.cos(angle) * 0.84, 0, Math.sin(angle) * 2.1));
  }
  const rim = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPoints, true), 96, 0.045, 6, true),
    materials.darkWood,
  );
  rim.castShadow = true;
  boat.add(rim);

  for (const z of [-0.95, 0.05, 1.02]) {
    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(1.26, 0.065, 0.34),
      materials.teak,
    );
    seat.position.set(0, -0.14, z);
    seat.castShadow = true;
    boat.add(seat);
  }

  const oar = new THREE.Group();
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.032, 2.1, 8),
    materials.teak,
  );
  shaft.rotation.z = Math.PI / 2;
  oar.add(shaft);
  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.028, 0.17),
    materials.teak,
  );
  blade.position.x = 1.15;
  oar.add(blade);
  oar.position.set(0.15, 0.08, 0.35);
  oar.rotation.y = 0.45;
  boat.add(oar);

  boat.position.set(3.15, 0.26, 36.4);
  boat.rotation.y = -0.23;
  group.add(boat);

  const mooring = createRope(
    new THREE.Vector3(2.65, 0.5, 38.25),
    new THREE.Vector3(1.14, deckY + 0.75, 37.9),
    0.42,
    0.026,
    materials.rope,
    24,
  );
  group.add(mooring);

  applyShadows(group, true, true);

  return {
    group,
    update: (elapsed: number, lantern: number) => {
      boat.position.y = 0.24 + Math.sin(elapsed * 1.08) * 0.055;
      boat.rotation.z = Math.sin(elapsed * 0.82) * 0.045;
      boat.rotation.x = Math.cos(elapsed * 0.67) * 0.032;
      boat.rotation.y = -0.23 + Math.sin(elapsed * 0.43) * 0.03;
      warmLight.intensity = 0.2 + lantern * 1.35;
    },
  };
}
